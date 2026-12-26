import { join as joinPath } from 'node:path';
import type { ServerMessage } from '@game/protocol';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  AFTER_SHORT_WINDOW_MS,
  CONNECT_LIMIT,
  CREATE_ADDRESS_LIMIT,
  CREATE_IDENTIFIER_LIMIT,
  FAILING_DELETIONS,
  JOIN_ADDRESS_LIMIT,
  JOIN_IDENTIFIER_LIMIT,
  MESSAGE_LIMIT,
  REAL_LIMITS,
  RETURN_LIMIT,
  RETURNS,
  SHORT_WINDOW,
  LOST_ALARMS,
  RATE_LIMITED_CLOSE,
  UNSEATED_CAP,
  UNKNOWN_CODE,
  address,
  limits,
  token,
} from '../test/fixtures/limits';
import {
  pause,
  quiet,
  startServer,
  type Client,
  type Server,
} from '../test/harness';

const isAnswer = (message: ServerMessage) =>
  message.type === 'room' || message.type === 'error';

async function attempt(
  server: Server,
  first: { type: 'create' } | { type: 'join'; code: string },
  identifier: string,
  from: string,
) {
  const path = first.type === 'create' ? 'new' : first.code;
  const client = await server.connect(`/ws/${path}`, from);
  client.send({ type: 'hello', token: identifier });
  client.send(first.type === 'create' ? { ...first, boardSize: '2x2' } : first);
  return { client, answer: await client.waitFor(isAnswer) };
}

type State = Extract<ServerMessage, { type: 'state' }>;
const isState = (message: ServerMessage): message is State =>
  message.type === 'state';
const isError = (message: ServerMessage) => message.type === 'error';

async function exhaustedMover(server: Server) {
  const host = await attempt(server, create, token(910), address(9, 10));
  if (host.answer.type !== 'room') {
    throw new Error('The room was not created');
  }
  const join = { type: 'join', code: host.answer.code } as const;
  const guest = await attempt(server, join, token(911), address(9, 11));
  const players: [Client, Client] = [host.client, guest.client];
  const states = (await Promise.all(
    players.map((player) => player.waitFor(isState)),
  )) as [State, State];
  const turn = states[0].view.moves.length > 0 ? 0 : 1;
  const mover = players[turn];
  const opponent = players[turn === 0 ? 1 : 0];
  const move = { type: 'move', ...states[turn].view.moves[0] };

  for (let n = 0; n < MESSAGE_LIMIT; n++) {
    mover.send({ type: 'ready' });
  }
  mover.send(move);
  await mover.waitFor(isError);
  return { join, mover, opponent, move, turn };
}

async function room(server: Server, group: number) {
  const host = await attempt(server, create, token(group), address(group, 1));
  if (host.answer.type !== 'room') {
    throw new Error('The room was not created');
  }
  const join = { type: 'join', code: host.answer.code } as const;
  const guest = () =>
    attempt(server, join, token(group + 1), address(group, 2));
  return { host: host.client, join, guest };
}

async function silent(
  server: Server,
  path: string,
  from: string,
  count: number,
) {
  for (let n = 0; n < count; n++) {
    await server.connect(path, from);
  }
}

const BROKEN_WORKER = joinPath(
  import.meta.dirname,
  '../test/fixtures/broken-limiter-worker.ts',
);
const create = { type: 'create' } as const;
const rateLimited = { type: 'error', code: 'rate-limited' };

describe('rate limits', () => {
  let server: Server;
  beforeAll(async () => {
    server = await startServer(REAL_LIMITS);
  });
  afterAll(() => server.close());

  it.each(limits)(
    'limits %s',
    async (_name, type, by, limit) => {
      const group = limits.findIndex((row) => row[1] === type && row[2] === by);
      const first = type === 'create' ? create : { type, code: UNKNOWN_CODE };
      const nth = (n: number) =>
        attempt(
          server,
          first,
          token(by === 'identifier' ? group : group * 100 + n),
          address(group, by === 'address' ? 0 : n),
        );

      for (let n = 1; n <= limit; n++) {
        expect((await nth(n)).answer).not.toEqual(rateLimited);
      }
      const refused = await nth(limit + 1);
      await refused.client.closed;
      expect(refused.client.log).toEqual([rateLimited]);

      const other = await attempt(
        server,
        first,
        token(group * 100 + 99),
        address(group, 99),
      );
      expect(other.answer).not.toEqual(rateLimited);
    },
    20_000,
  );

  it('refuses the 21st message of a connection and changes nothing', async () => {
    const { mover, opponent } = await exhaustedMover(server);
    await quiet();

    expect(mover.log.filter(isError)).toEqual([rateLimited]);
    expect(mover.log.filter(isState)).toHaveLength(1);
    expect(opponent.log.filter(isState)).toHaveLength(1);
    expect(mover.isClosed()).toBe(false);
  });

  it('does not count a player returning to their own seat', async () => {
    const host = await attempt(server, create, token(900), address(9, 0));
    if (host.answer.type !== 'room') {
      throw new Error('The room was not created');
    }
    const join = { type: 'join', code: host.answer.code } as const;

    for (let n = 0; n <= RETURNS; n++) {
      const { answer } = await attempt(server, join, token(901), address(9, 1));
      expect(answer.type).toBe('room');
    }
  }, 20_000);

  it('lets a player over the message limit leave at once', async () => {
    const { mover, opponent } = await exhaustedMover(server);

    mover.send({ type: 'leave' });

    await opponent.waitFor((message) => message.type === 'ended');
  });

  it('ignores every message that follows a leave', async () => {
    const { host, guest } = await room(server, 20);
    await guest();

    host.send({ type: 'leave' });
    host.send({ type: 'create', boardSize: '2x2' });
    await quiet();

    expect(host.log.filter(isError)).toEqual([]);
  });

  it('counts a connection that stays silent against its address', async () => {
    const from = address(30, 0);
    await silent(server, '/ws/new', from, CREATE_ADDRESS_LIMIT);

    const { answer } = await attempt(server, create, token(30), from);

    expect(answer).toEqual(rateLimited);
  });

  it('spares the identifier counter when the address is over', async () => {
    const from = address(31, 0);
    await silent(server, '/ws/new', from, CREATE_ADDRESS_LIMIT);
    for (let n = 0; n < CREATE_IDENTIFIER_LIMIT; n++) {
      await attempt(server, create, token(31), from);
    }

    const { answer } = await attempt(server, create, token(31), address(31, 1));

    expect(answer.type).toBe('room');
  });

  it('lets a player return from an address over its join limit', async () => {
    const { guest } = await room(server, 32);
    await guest();
    await silent(
      server,
      `/ws/${UNKNOWN_CODE}`,
      address(32, 2),
      JOIN_ADDRESS_LIMIT,
    );

    expect((await guest()).answer.type).toBe('room');
  }, 20_000);

  it('closes the connection of an address that opens too many', async () => {
    const from = address(33, 0);
    await silent(server, `/ws/${UNKNOWN_CODE}`, from, CONNECT_LIMIT);

    const refused = await server.connect('/ws/new', from);
    await refused.closed;

    expect(refused.closeCode()).toBe(RATE_LIMITED_CLOSE);
  }, 20_000);

  it('does not count what a refused connection keeps sending', async () => {
    const join = { type: 'join', code: UNKNOWN_CODE };
    const flood = await server.connect(`/ws/${UNKNOWN_CODE}`, address(36, 0));
    flood.send({ type: 'hello', token: token(36) });
    for (let n = 0; n < JOIN_IDENTIFIER_LIMIT; n++) {
      flood.send(join);
    }
    await flood.closed;
    await quiet();

    const { answer } = await attempt(
      server,
      { type: 'join', code: UNKNOWN_CODE },
      token(36),
      address(36, 1),
    );

    expect(answer).toEqual({ type: 'error', code: 'unknown-room' });
  });

  it('closes the oldest silent connection of a full room', async () => {
    const path = '/ws/ZZZ333';
    const oldest = await server.connect(path, address(37, 0));
    const second = await server.connect(path, address(37, 0));
    oldest.send({ type: 'hello', token: token(37) });
    second.send({ type: 'hello', token: token(137) });
    await silent(server, path, address(37, 0), UNSEATED_CAP - 1);
    await oldest.closed;

    expect(oldest.closeCode()).toBe(RATE_LIMITED_CLOSE);
    expect(second.isClosed()).toBe(false);
  });

  it('never closes a seated player to make room', async () => {
    const { host, join, guest } = await room(server, 38);
    const seated = await guest();

    await silent(server, `/ws/${join.code}`, address(38, 3), UNSEATED_CAP + 1);
    await quiet();

    expect(host.isClosed()).toBe(false);
    expect(seated.client.isClosed()).toBe(false);
  });

  it('counts two IPv6 addresses of one /64 together', async () => {
    await silent(server, '/ws/new', '2001:db8:1:1::1', CREATE_ADDRESS_LIMIT);

    const { answer } = await attempt(
      server,
      create,
      token(34),
      '2001:db8:1:1:ffff::2',
    );

    expect(answer).toEqual(rateLimited);
  });

  it.each([
    ['a connection it replaces', false],
    ['a connection that closed', true],
  ])('still counts the messages sent from %s', async (_name, closes) => {
    const { join, mover, opponent, move, turn } = await exhaustedMover(server);
    if (closes) {
      mover.close();
      await opponent.waitFor(
        (message) => message.type === 'opponent' && !message.connected,
      );
    }

    const back =
      turn === 0
        ? await attempt(server, join, token(910), address(9, 10))
        : await attempt(server, join, token(911), address(9, 11));
    back.client.send(move);

    expect(await back.client.waitFor(isError)).toEqual(rateLimited);
  });

  it('refuses a seat that returns too many times', async () => {
    const { join } = await room(server, 35);
    const back = () => attempt(server, join, token(35), address(35, 3));

    for (let n = 0; n < RETURN_LIMIT; n++) {
      expect((await back()).answer.type).toBe('room');
    }

    expect((await back()).answer).toEqual(rateLimited);
  }, 20_000);
});

describe('unavailable limiter', () => {
  const BROKEN = token(42);
  const SILENT = token(43);
  let server: Server;
  beforeAll(async () => {
    server = await startServer(
      {
        ...REAL_LIMITS,
        BROKEN_LIMITERS: [
          `join:identifier:${BROKEN}`,
          `join:address:${address(50, 2)}`,
        ].join(','),
        SILENT_LIMITERS: `join:identifier:${SILENT}`,
      },
      BROKEN_WORKER,
    );
  });
  afterAll(() => server.close());

  it.each([
    ['fails', BROKEN, 40],
    ['does not answer', SILENT, 44],
  ])('refuses the new player when it %s', async (_name, stranger, group) => {
    const { host, join, guest } = await room(server, group);
    const seated = await guest();

    const { answer } = await attempt(server, join, stranger, address(group, 3));
    await quiet();

    expect(answer).toEqual(rateLimited);
    expect(host.isClosed()).toBe(false);
    expect(seated.client.isClosed()).toBe(false);
  });

  it('lets a seated player return', async () => {
    const { join } = await room(server, 50);
    const guest = (from: string) => attempt(server, join, token(51), from);
    await guest(address(50, 1));

    const { answer } = await guest(address(50, 2));

    expect(answer.type).toBe('room');
  });
});

describe.each([
  ['', SHORT_WINDOW, undefined],
  [' when its alarm is lost', LOST_ALARMS, BROKEN_WORKER],
])('rate limit window%s', (_name, bindings, entry) => {
  let server: Server;
  beforeAll(async () => {
    server = await startServer(bindings, entry);
  });
  afterAll(() => server.close());

  it('accepts again once the window has passed', async () => {
    const next = () => attempt(server, create, token(1), address(0, 1));
    for (let n = 0; n < CREATE_IDENTIFIER_LIMIT; n++) {
      await next();
    }
    expect((await next()).answer).toEqual(rateLimited);

    await pause(AFTER_SHORT_WINDOW_MS);

    expect((await next()).answer.type).toBe('room');
  }, 10_000);
});

describe('message window', () => {
  let server: Server;
  beforeAll(async () => {
    server = await startServer(SHORT_WINDOW);
  });
  afterAll(() => server.close());

  it('accepts messages again once the window has passed', async () => {
    const { mover, move } = await exhaustedMover(server);

    await pause(AFTER_SHORT_WINDOW_MS);
    mover.send(move);

    await mover.waitFor(isState, mover.log.length);
  }, 10_000);
});

describe('failing counter deletion', () => {
  let server: Server;
  beforeAll(async () => {
    server = await startServer(FAILING_DELETIONS, BROKEN_WORKER);
  });
  afterAll(() => server.close());

  it('deletes the counter in the end', async () => {
    const name = `create:identifier:${token(2)}`;
    await attempt(server, create, token(2), address(0, 2));
    expect(await server.limiterCounter(name)).toBeDefined();

    await pause(1500);

    expect(await server.limiterCounter(name)).toBeUndefined();
  }, 10_000);
});
