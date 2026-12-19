import { REPLACED_CLOSE_CODE, type ServerMessage } from '@game/protocol';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CODE_PATTERN,
  SHORT_DISCONNECT,
  SHORT_GATE,
  SHORT_MOVE_CLOCK,
  SHORT_TTL,
  STRANGER,
  TOKENS,
  plainRequests,
  refusedFirstMessages,
  wrongModeMessages,
} from '../test/fixtures/room';
import {
  pause,
  quiet,
  startServer,
  until,
  type Client,
  type Server,
} from '../test/harness';

type Named<T extends ServerMessage['type']> = Extract<
  ServerMessage,
  { type: T }
>;
const isType =
  <T extends ServerMessage['type']>(type: T) =>
  (message: ServerMessage): message is Named<T> =>
    message.type === type;
const states = (client: Client) => client.log.filter(isType('state'));
const hello = (token: string) => ({ type: 'hello', token });

async function host(server: Server, token: string = TOKENS[0]) {
  const client = await server.connect('/ws/new');
  client.send(hello(token));
  client.send({ type: 'create', boardSize: '2x2' });
  const room = (await client.waitFor(isType('room'))) as Named<'room'>;
  return { client, code: room.code };
}

async function guest(server: Server, code: string, token: string = TOKENS[1]) {
  const client = await server.connect(`/ws/${code}`);
  client.send(hello(token));
  client.send({ type: 'join', code });
  return client;
}

async function startMatch(server: Server) {
  const first = await host(server);
  const second = await guest(server, first.code);
  await Promise.all(
    [first.client, second].map((c) => c.waitFor(isType('state'))),
  );
  return { host: first.client, guest: second, code: first.code };
}

async function playToEnd(players: Client[], stopAt: 'end' | 'gate' = 'end') {
  const answered = new Map<Client, number>();
  const ready = (client: Client) => {
    const all = states(client);
    const last = all.at(-1);
    const waiting = last?.gate ? !last.gate.ready : last?.view.moves.length;
    return last !== undefined && waiting && answered.get(client) !== all.length
      ? last
      : undefined;
  };
  const over = () =>
    stopAt === 'gate'
      ? players.some((client) => states(client).at(-1)?.gate != null)
      : players.every((client) => client.log.some(isType('ended')));
  for (;;) {
    const mover = await until(
      () =>
        players.find((client) => ready(client) !== undefined) ??
        (over() && players[0]),
    );
    if (over()) {
      return;
    }
    const last = ready(mover);
    answered.set(mover, states(mover).length);
    if (last?.gate) {
      mover.send({ type: 'ready' });
      continue;
    }
    const first = last?.view.moves[0];
    if (first === undefined) {
      throw new Error('A player to move has no legal move');
    }
    mover.send({ type: 'move', pieceId: first.pieceId, cell: first.cell });
  }
}

describe('room server', () => {
  let server: Server;

  beforeAll(async () => {
    server = await startServer();
  }, 30_000);

  afterAll(async () => {
    await server.close();
  });

  it('creates a room with a code and lets a second player join it', async () => {
    const first = await host(server);
    expect(first.code).toMatch(CODE_PATTERN);
    const second = await guest(server, first.code);

    expect(await second.waitFor(isType('room'))).toMatchObject({
      seat: 1,
      status: 'playing',
    });
    expect(await first.client.waitFor(isType('state'))).toMatchObject({
      view: { player: 0 },
    });
    expect(await second.waitFor(isType('state'))).toMatchObject({
      view: { player: 1 },
    });
  });

  it('treats the code in the address as case-insensitive', async () => {
    const first = await host(server, TOKENS[0]);
    const second = await guest(server, first.code.toLowerCase());
    expect(await second.waitFor(isType('room'))).toMatchObject({ seat: 1 });
  });

  it('answers unknown-room, then closes, for a code that does not exist', async () => {
    const client = await guest(server, 'ZZZ222');
    expect(await client.waitFor(isType('error'))).toEqual({
      type: 'error',
      code: 'unknown-room',
    });
    await client.closed;
  });

  it('answers room-full, then closes, for a third player', async () => {
    const { code } = await startMatch(server);
    const third = await guest(server, code, STRANGER);
    expect(await third.waitFor(isType('error'))).toEqual({
      type: 'error',
      code: 'room-full',
    });
    await third.closed;
  });

  it.each(refusedFirstMessages)(
    'refuses %s as a first message and closes',
    async (_name, message) => {
      const client = await server.connect('/ws/new');
      client.send(message);
      expect(await client.waitFor(isType('error'))).toEqual({
        type: 'error',
        code: 'bad-message',
      });
      await client.closed;
    },
  );

  it.each(wrongModeMessages)(
    'refuses %s and closes',
    async (_name, address, message) => {
      const path =
        address === 'new' ? '/ws/new' : `/ws/${(await host(server)).code}`;
      const client = await server.connect(path);
      client.send(hello(TOKENS[1]));
      client.send(message);
      expect(await client.waitFor(isType('error'))).toEqual({
        type: 'error',
        code: 'bad-message',
      });
      await client.closed;
    },
  );

  it('answers a malformed message from a seated player without closing', async () => {
    const { host: first } = await startMatch(server);
    first.send('not json');
    expect(await first.waitFor(isType('error'))).toEqual({
      type: 'error',
      code: 'bad-message',
    });
    expect(first.isClosed()).toBe(false);
  });

  it.each(plainRequests)('answers %s with %s', async (_name, path, status) => {
    expect(await server.request(path)).toBe(status);
  });

  it('plays a whole match between two sockets, each seeing only its own view', async () => {
    const { host: first, guest: second } = await startMatch(server);
    await playToEnd([first, second]);

    const [endedFirst, endedSecond] = [first, second].map((client) =>
      client.log.filter(isType('ended')).at(0),
    );
    expect(endedFirst).toEqual(endedSecond);
    expect(endedFirst).toMatchObject({ reason: 'result' });
    expect(states(first).every((state) => state.view.player === 0)).toBe(true);
    expect(states(second).every((state) => state.view.player === 1)).toBe(true);
  });

  it('ends the match as a forfeit when a player leaves', async () => {
    const { host: first, guest: second } = await startMatch(server);
    first.send({ type: 'leave' });
    for (const client of [first, second]) {
      expect(await client.waitFor(isType('ended'))).toEqual({
        type: 'ended',
        winner: 1,
        reason: 'forfeit',
      });
    }
  });

  it('keeps the seat of a player whose socket closed and gives the current view back', async () => {
    const { host: first, guest: second, code } = await startMatch(server);
    second.close();
    expect(
      await first.waitFor((m) => m.type === 'opponent' && !m.connected),
    ).toBeDefined();

    const mark = first.log.length;
    const back = await guest(server, code, TOKENS[1]);
    expect(await back.waitFor(isType('state'))).toMatchObject({
      view: { player: 1 },
    });
    expect(
      await first.waitFor((m) => m.type === 'opponent' && m.connected, mark),
    ).toBeDefined();
  });

  it('refuses a stranger for the seat of a disconnected player', async () => {
    const { guest: second, code } = await startMatch(server);
    second.close();
    const stranger = await guest(server, code, STRANGER);
    expect(await stranger.waitFor(isType('error'))).toEqual({
      type: 'error',
      code: 'room-full',
    });
  });

  it('lets a second socket with the same token replace the first without a disconnection notice', async () => {
    const { host: first, guest: second, code } = await startMatch(server);
    const mark = first.log.length;
    const replacement = await guest(server, code, TOKENS[1]);
    await replacement.waitFor(isType('state'));
    await second.closed;
    await quiet();
    expect(
      first.log.slice(mark).some((m) => m.type === 'opponent' && !m.connected),
    ).toBe(false);
  });
});

describe('a takeover', () => {
  let server: Server;

  beforeAll(async () => {
    server = await startServer();
  }, 30_000);

  afterAll(async () => {
    await server.close();
  });

  it('closes the replaced socket with the takeover code', async () => {
    const { guest: second, code } = await startMatch(server);
    const replacement = await guest(server, code, TOKENS[1]);
    await replacement.waitFor(isType('state'));
    await second.closed;
    expect(second.closeCode()).toBe(REPLACED_CLOSE_CODE);
  });
});

describe('room lifetime', () => {
  let server: Server;

  beforeAll(async () => {
    server = await startServer(SHORT_TTL);
  }, 30_000);

  afterAll(async () => {
    await server.close();
  });

  it('expires a room that nobody joined', async () => {
    const { client, code } = await host(server);
    await client.closed;
    const late = await guest(server, code);
    expect(await late.waitFor(isType('error'))).toEqual({
      type: 'error',
      code: 'unknown-room',
    });
  });

  it('deletes a finished room after the grace period', async () => {
    const { host: first, guest: second, code } = await startMatch(server);
    await playToEnd([first, second]);
    expect(first.isClosed()).toBe(false);

    await first.closed;
    const late = await guest(server, code, STRANGER);
    expect(await late.waitFor(isType('error'))).toEqual({
      type: 'error',
      code: 'unknown-room',
    });
  });

  it('keeps a match in progress after the waiting period', async () => {
    const { host: first, code } = await startMatch(server);
    const sentinel = await host(server);
    await sentinel.client.closed;
    expect(first.isClosed()).toBe(false);
    const back = await guest(server, code, TOKENS[1]);
    expect(await back.waitFor(isType('room'))).toMatchObject({
      status: 'playing',
    });
  });
});

describe('move timer', () => {
  let server: Server;

  beforeAll(async () => {
    server = await startServer(SHORT_MOVE_CLOCK);
  }, 30_000);

  afterAll(async () => {
    await server.close();
  });

  it('plays for a player who runs out of time and tells both players', async () => {
    const { host: first, guest: second } = await startMatch(server);
    expect(states(first)[0]?.moveMsLeft).toBeGreaterThan(0);
    const automatic = (client: Client) =>
      until(() => states(client).length >= 2);
    await Promise.all([automatic(first), automatic(second)]);
  });

  it('ends the match by forfeit after three consecutive timeouts', async () => {
    const { host: first, guest: second } = await startMatch(server);
    const ended = (await Promise.all(
      [first, second].map((client) => client.waitFor(isType('ended'))),
    )) as Named<'ended'>[];
    expect(ended.map((message) => message.reason)).toEqual([
      'forfeit',
      'forfeit',
    ]);
  });
});

describe('disconnection', () => {
  let server: Server;

  beforeAll(async () => {
    server = await startServer(SHORT_DISCONNECT);
  }, 30_000);

  afterAll(async () => {
    await server.close();
  });

  const opponentAway = (client: Client) =>
    client.waitFor(
      (message) => message.type === 'opponent' && !message.connected,
    );

  it('forfeits a player who stays away past the limit', async () => {
    const { host: first, guest: second } = await startMatch(server);
    second.close();
    await opponentAway(first);
    expect(await first.waitFor(isType('ended'))).toMatchObject({
      winner: 0,
      reason: 'forfeit',
    });
  });

  it('lets a player come back before the limit and keeps the match going', async () => {
    const { host: first, code } = await startMatch(server);
    const second = await guest(server, code);
    await second.waitFor(isType('room'));
    second.close();
    await opponentAway(first);
    const back = await guest(server, code);
    expect(await back.waitFor(isType('room'))).toMatchObject({
      status: 'playing',
    });
    await pause(500);
    expect(first.log.some((message) => message.type === 'ended')).toBe(false);
  });
});

describe('round gate', () => {
  let server: Server;

  beforeAll(async () => {
    server = await startServer(SHORT_GATE);
  }, 30_000);

  afterAll(async () => {
    await server.close();
  });

  it('starts the next round by itself when nobody clicks ready in time', async () => {
    const { host: first, guest: second } = await startMatch(server);
    await playToEnd([first, second], 'gate');
    const opened = (client: Client) =>
      until(() => states(client).find((state) => state.gate !== null));
    await Promise.all([opened(first), opened(second)]);
    const closed = (client: Client) =>
      until(() => states(client).at(-1)?.gate === null);
    await Promise.all([closed(first), closed(second)]);
    expect(states(first).at(-1)?.moveMsLeft).toBeGreaterThan(0);
  });
});
