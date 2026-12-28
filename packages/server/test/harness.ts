import { glob, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { parseServerMessage, type ServerMessage } from '@game/protocol';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';

const ENTRY = join(import.meta.dirname, '../src/worker.ts');
const MIGRATIONS = join(import.meta.dirname, '../migrations');
const WAIT_MS = 2000;
const POLL_MS = 10;
const QUIET_WAIT_MS = 200;
const DEFAULT_ADDRESS = '10.255.0.1';

export type Client = {
  log: ServerMessage[];
  send: (message: unknown) => void;
  waitFor: (
    predicate: (message: ServerMessage) => boolean,
    from?: number,
  ) => Promise<ServerMessage>;
  closed: Promise<void>;
  closeCode: () => number | null;
  isClosed: () => boolean;
  close: () => void;
};

export type Server = {
  connect: (path: string, address?: string) => Promise<Client>;
  request: (path: string) => Promise<number>;
  limiterCounter: (name: string) => Promise<unknown>;
  logged: (text: string) => Promise<void>;
  ageEngineVersion: (code: string) => Promise<void>;
  migrate: () => Promise<void>;
  games: () => Promise<unknown[]>;
  claim: (code: string) => Promise<number>;
  close: () => Promise<void>;
};

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export const quiet = () => sleep(QUIET_WAIT_MS);
export const pause = sleep;

export async function until<T>(find: () => T | undefined | false): Promise<T> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const found = find();
    if (found !== undefined && found !== false) {
      return found;
    }
    if (Date.now() > deadline) {
      throw new Error('Timed out waiting for a condition');
    }
    await sleep(POLL_MS);
  }
}

const upgrade = { headers: { Upgrade: 'websocket' } };

export async function startServer(
  bindings: Record<string, string> = {},
  entry = ENTRY,
): Promise<Server> {
  const dir = await mkdtemp(join(tmpdir(), 'room-server-'));
  const bundle = join(dir, 'worker.mjs');
  await build({
    entryPoints: [entry],
    outfile: bundle,
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    mainFields: ['module', 'main'],
    external: ['cloudflare:workers'],
    logLevel: 'silent',
  });
  let output = '';
  const miniflare = new Miniflare({
    handleRuntimeStdio: (stdout: Readable, stderr: Readable) => {
      for (const stream of [stdout, stderr]) {
        stream.on('data', (chunk: Buffer) => {
          output += chunk;
          process.stderr.write(chunk);
        });
      }
    },
    modules: true,
    modulesRoot: dir,
    scriptPath: bundle,
    compatibilityDate: '2026-01-01',
    compatibilityFlags: ['web_socket_auto_reply_to_close'],
    bindings: { RATE_LIMIT_SCALE: '1000', ...bindings },
    durableObjects: {
      ROOM: { className: 'Room', useSQLite: true },
      LIMITER: { className: 'Limiter', useSQLite: true },
    },
    d1Databases: { GAMES: 'games' },
  });
  await miniflare.ready;

  return {
    async connect(path, address = DEFAULT_ADDRESS) {
      const response = await miniflare.dispatchFetch(
        `http://localhost${path}`,
        { headers: { ...upgrade.headers, 'CF-Connecting-IP': address } },
      );
      const socket = response.webSocket;
      if (socket === null) {
        throw new Error(`Connection refused with status ${response.status}`);
      }
      const log: ServerMessage[] = [];
      let closedNow = false;
      let code: number | null = null;
      const closed = new Promise<void>((resolve) => {
        socket.addEventListener('close', (event) => {
          closedNow = true;
          code = event.code;
          resolve();
        });
      });
      socket.addEventListener('message', (event) => {
        const parsed = parseServerMessage(String(event.data));
        if (!parsed.ok) {
          throw new Error(`The server sent an invalid message: ${event.data}`);
        }
        log.push(parsed.message);
      });
      socket.accept();
      return {
        log,
        closed,
        closeCode: () => code,
        isClosed: () => closedNow,
        send: (message) =>
          socket.send(
            typeof message === 'string' ? message : JSON.stringify(message),
          ),
        waitFor: (predicate, from = 0) =>
          until(() => log.slice(from).find(predicate)),
        close: () => socket.close(),
      };
    },
    async request(path) {
      const response = await miniflare.dispatchFetch(`http://localhost${path}`);
      return response.status;
    },
    async limiterCounter(name) {
      const limiters = await miniflare.getDurableObjectNamespace('LIMITER');
      const limiter = limiters.get(limiters.idFromName(name));
      return (
        limiter as unknown as { stored: () => Promise<unknown> }
      ).stored();
    },
    async logged(text) {
      await until(() => output.includes(text));
    },
    async ageEngineVersion(code) {
      const rooms = await miniflare.getDurableObjectNamespace('ROOM');
      const room = rooms.get(rooms.idFromName(code));
      await (
        room as unknown as { ageEngineVersion: () => Promise<void> }
      ).ageEngineVersion();
    },
    async migrate() {
      const db = await miniflare.getD1Database('GAMES');
      const files: string[] = [];
      for await (const file of glob('*.sql', { cwd: MIGRATIONS })) {
        files.push(file);
      }
      for (const file of files.sort()) {
        const sql = await readFile(join(MIGRATIONS, file), 'utf8');
        for (const statement of sql.split(';').filter((part) => part.trim())) {
          await db.prepare(statement).run();
        }
      }
    },
    async games() {
      const db = await miniflare.getD1Database('GAMES');
      return (await db.prepare('SELECT * FROM games').all()).results;
    },
    async claim(code) {
      const rooms = await miniflare.getDurableObjectNamespace('ROOM');
      const response = await rooms
        .get(rooms.idFromName(code))
        .fetch('http://room/', {
          headers: {
            ...upgrade.headers,
            'x-room-code': code,
            'x-room-mode': 'create',
            'x-address-allowed': 'true',
          },
        });
      return response.status;
    },
    async close() {
      await miniflare.dispose();
      await rm(dir, { recursive: true, force: true });
    },
  };
}
