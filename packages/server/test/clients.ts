import type { ServerMessage } from '@game/protocol';
import { TOKENS } from './fixtures/room';
import { until, type Client, type Server } from './harness';

export type Named<T extends ServerMessage['type']> = Extract<
  ServerMessage,
  { type: T }
>;
export const isType =
  <T extends ServerMessage['type']>(type: T) =>
  (message: ServerMessage): message is Named<T> =>
    message.type === type;
export const states = (client: Client) => client.log.filter(isType('state'));
export const hello = (token: string) => ({ type: 'hello', token });

export async function host(server: Server, token: string = TOKENS[0]) {
  const client = await server.connect('/ws/new');
  client.send(hello(token));
  client.send({ type: 'create', boardSize: '2x2' });
  const room = (await client.waitFor(isType('room'))) as Named<'room'>;
  return { client, code: room.code };
}

export async function guest(
  server: Server,
  code: string,
  token: string = TOKENS[1],
) {
  const client = await server.connect(`/ws/${code}`);
  client.send(hello(token));
  client.send({ type: 'join', code });
  return client;
}

export async function startMatch(server: Server) {
  const first = await host(server);
  const second = await guest(server, first.code);
  await Promise.all(
    [first.client, second].map((c) => c.waitFor(isType('state'))),
  );
  return { host: first.client, guest: second, code: first.code };
}

export async function playToEnd(
  players: Client[],
  stopAt: 'end' | 'gate' = 'end',
) {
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
