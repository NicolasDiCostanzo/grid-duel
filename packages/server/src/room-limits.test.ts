import type { ServerMessage } from '@game/protocol';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  AFTER_SHORT_WINDOW_MS,
  REAL_LIMITS,
  RETURNS,
  SHORT_WINDOW,
  UNKNOWN_CODE,
  address,
  limits,
  token,
} from '../test/fixtures/limits';
import { pause, startServer, type Server } from '../test/harness';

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
});

describe('rate limit window', () => {
  let server: Server;
  beforeAll(async () => {
    server = await startServer(SHORT_WINDOW);
  });
  afterAll(() => server.close());

  it('accepts again once the window has passed', async () => {
    const next = () => attempt(server, create, token(1), address(0, 1));
    for (let n = 0; n < 5; n++) {
      await next();
    }
    expect((await next()).answer).toEqual(rateLimited);

    await pause(AFTER_SHORT_WINDOW_MS);

    expect((await next()).answer.type).toBe('room');
  }, 10_000);
});
