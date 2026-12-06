import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';

const ENTRY = join(import.meta.dirname, '../src/worker.ts');
const MESSAGE_WAIT_MS = 2000;
const QUIET_WAIT_MS = 200;

export type Client = {
  socket: import('miniflare').WebSocket;
  received: string[];
  next: () => Promise<string>;
  send: (text: string) => void;
};

export type Server = {
  connect: (code: string) => Promise<Client>;
  attempt: (code: string) => Promise<number>;
  close: () => Promise<void>;
};

const upgrade = { headers: { Upgrade: 'websocket' } };

export async function startServer(): Promise<Server> {
  const dir = await mkdtemp(join(tmpdir(), 'room-spike-'));
  const bundle = join(dir, 'worker.mjs');
  await build({
    entryPoints: [ENTRY],
    outfile: bundle,
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    external: ['cloudflare:workers'],
    logLevel: 'silent',
  });
  const miniflare = new Miniflare({
    modules: true,
    modulesRoot: dir,
    scriptPath: bundle,
    compatibilityDate: '2026-01-01',
    durableObjects: { ROOM: { className: 'Room', useSQLite: true } },
  });
  await miniflare.ready;

  return {
    async connect(code) {
      const response = await miniflare.dispatchFetch(
        `http://localhost/ws/${code}`,
        upgrade,
      );
      const socket = response.webSocket;
      if (socket === null) {
        throw new Error(`Connection refused with status ${response.status}`);
      }
      const received: string[] = [];
      const waiting: ((text: string) => void)[] = [];
      socket.addEventListener('message', (event) => {
        const text = String(event.data);
        const waiter = waiting.shift();
        if (waiter === undefined) {
          received.push(text);
        } else {
          waiter(text);
        }
      });
      socket.accept();
      return {
        socket,
        received,
        send: (text) => socket.send(text),
        next: () =>
          new Promise<string>((resolve, reject) => {
            const queued = received.shift();
            if (queued !== undefined) {
              resolve(queued);
              return;
            }
            const timer = setTimeout(
              () => reject(new Error('No message received')),
              MESSAGE_WAIT_MS,
            );
            waiting.push((text) => {
              clearTimeout(timer);
              resolve(text);
            });
          }),
      };
    },
    async attempt(code) {
      const response = await miniflare.dispatchFetch(
        `http://localhost/ws/${code}`,
        upgrade,
      );
      return response.status;
    },
    async close() {
      await miniflare.dispose();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

export const quiet = () =>
  new Promise<void>((resolve) => setTimeout(resolve, QUIET_WAIT_MS));
