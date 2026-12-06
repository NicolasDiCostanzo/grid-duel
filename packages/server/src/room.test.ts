import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { quiet, startServer, type Server } from '../test/harness';

const CODE = 'ABC234';
const REFUSED = 409;
const SWITCHING_PROTOCOLS = 101;

describe('room spike', () => {
  let server: Server;

  beforeAll(async () => {
    server = await startServer();
  }, 30_000);

  afterAll(async () => {
    await server.close();
  });

  it('relays a message from each connection to the other', async () => {
    const first = await server.connect(CODE);
    const second = await server.connect(CODE);

    first.send('from first');
    expect(await second.next()).toBe('from first');
    second.send('from second');
    expect(await first.next()).toBe('from second');
  });

  it('does not send a message back to its sender', async () => {
    const first = await server.connect('BBB222');
    const second = await server.connect('BBB222');

    first.send('ping');
    await second.next();
    await quiet();
    expect(first.received).toEqual([]);
  });

  it('refuses a third connection and keeps the first two working', async () => {
    const first = await server.connect('CCC333');
    const second = await server.connect('CCC333');

    expect(await server.attempt('CCC333')).toBe(REFUSED);
    first.send('still here');
    expect(await second.next()).toBe('still here');
  });

  it('accepts the first connection of a new room', async () => {
    expect(await server.attempt('DDD444')).toBe(SWITCHING_PROTOCOLS);
  });
});
