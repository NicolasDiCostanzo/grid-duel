import { join } from 'node:path';
import { ENGINE_VERSION } from '@game/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  guest,
  host,
  isType,
  playToEnd,
  startMatch,
  type Named,
} from '../test/clients';
import {
  SHORT_DISCONNECT,
  SHORT_TTL,
  STRANGER,
  TOKENS,
} from '../test/fixtures/room';
import {
  pause,
  quiet,
  startServer,
  until,
  type Client,
  type Server,
} from '../test/harness';
import { toStoredGame } from '../test/stored-games';
import { verifyRecord } from './game-record';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const FAILED_WRITE = 'The game record could not be stored';
const POLL_MS = 50;
const SLOW_STORE_WORKER = join(
  import.meta.dirname,
  '../test/fixtures/slow-store-worker.ts',
);
const STALE_ENGINE_WORKER = join(
  import.meta.dirname,
  '../test/fixtures/stale-engine-worker.ts',
);

async function finishMatch(server: Server) {
  const match = await startMatch(server);
  await playToEnd([match.host, match.guest]);
  return match;
}

const expectRoomGone = async (server: Server, code: string) => {
  const late = await guest(server, code, STRANGER);
  expect(await late.waitFor(isType('error'))).toMatchObject({
    code: 'unknown-room',
  });
};

const retriedRows = async (server: Server) => {
  while ((await server.games()).length === 0) {
    await pause(POLL_MS);
  }
  return server.games();
};

describe('game storage', () => {
  let server: Server;

  beforeEach(async () => {
    server = await startServer({ ...SHORT_TTL, ...SHORT_DISCONNECT });
  }, 30_000);

  afterEach(async () => {
    await server.close();
  });

  it('stores one replayable row as soon as a match is played to the end', async () => {
    await server.migrate();
    const { host: first, code } = await finishMatch(server);
    await quiet();

    const rows = await server.games();
    const ended = (await first.waitFor(isType('ended'))) as Named<'ended'>;
    expect(first.isClosed()).toBe(false);
    expect(rows.map(toStoredGame)).toStrictEqual([
      {
        seed: expect.any(String),
        boardSize: '2x2',
        engineVersion: ENGINE_VERSION,
        moves: expect.any(Array),
        winner: ended.winner,
        reason: 'result',
        forfeitCause: null,
        autoMoves: [],
        endedOn: expect.stringMatching(ISO_DAY),
      },
    ]);
    expect(verifyRecord(toStoredGame(rows[0]), ENGINE_VERSION)).toBe(
      'confirmed',
    );
    expect(JSON.stringify(rows)).not.toMatch(
      new RegExp([...TOKENS, code].join('|')),
    );
  });

  it.each([
    ['left', (player: Client) => player.send({ type: 'leave' })],
    ['disconnected', (player: Client) => player.close()],
  ])('stores one row for a forfeit: %s', async (forfeitCause, quit) => {
    await server.migrate();
    const match = await startMatch(server);
    quit(match.guest);
    await match.host.waitFor(isType('ended'));
    await quiet();

    expect((await server.games()).map(toStoredGame)).toMatchObject([
      { winner: 0, reason: 'forfeit', forfeitCause },
    ]);
  });

  it.each([
    ['left', (player: Client) => player.send({ type: 'leave' })],
    ['expired', () => {}],
  ])('stores nothing for a waiting room that %s', async (_name, quit) => {
    await server.migrate();
    const { client } = await host(server);
    quit(client);
    await client.closed;

    expect(await server.games()).toEqual([]);
  });

  it('keeps the row after the room is deleted', async () => {
    await server.migrate();
    const { host: first, code } = await finishMatch(server);
    await first.closed;

    await expectRoomGone(server, code);
    expect(await server.games()).toHaveLength(1);
  });

  it('writes the row at cleanup when the write at match end failed', async () => {
    const { host: first } = await finishMatch(server);
    await server.logged(FAILED_WRITE);
    await server.migrate();
    expect(await server.games()).toEqual([]);

    await first.closed;
    await quiet();
    expect(await server.games()).toHaveLength(1);
  });

  it('deletes the room on time when both writes fail, and writes the row later', async () => {
    const { host: first, code } = await finishMatch(server);
    await first.closed;
    await expectRoomGone(server, code);

    await server.migrate();
    expect(await retriedRows(server)).toHaveLength(1);
  });

  it('keeps the code taken while a record waits to be written', async () => {
    const { host: first, code } = await finishMatch(server);
    await first.closed;

    expect(await server.claim(code)).toBe(409);
  });
});

describe('game storage with a write that does not answer', () => {
  let server: Server;

  beforeEach(async () => {
    server = await startServer(SHORT_TTL, SLOW_STORE_WORKER);
  }, 30_000);

  afterEach(async () => {
    await server.close();
  });

  it('closes the sockets and deletes the room on time', async () => {
    const { host: first, code } = await finishMatch(server);
    await until(() => first.isClosed());

    await expectRoomGone(server, code);
  });
});

describe('game storage after an engine version change', () => {
  let server: Server;

  beforeEach(async () => {
    server = await startServer(SHORT_TTL, STALE_ENGINE_WORKER);
  }, 30_000);

  afterEach(async () => {
    await server.close();
  });

  it('writes the row before discarding a room whose first write failed', async () => {
    const { code } = await finishMatch(server);
    await server.logged(FAILED_WRITE);
    await server.migrate();
    await server.ageEngineVersion(code);

    await expectRoomGone(server, code);
    expect(await server.games()).toHaveLength(1);
  });

  it('keeps the record of a discarded room until it can be written', async () => {
    const { code } = await finishMatch(server);
    await server.logged(FAILED_WRITE);
    await server.ageEngineVersion(code);
    await expectRoomGone(server, code);

    await server.migrate();
    expect(await retriedRows(server)).toHaveLength(1);
  });
});
