import {
  GameError,
  PlacementError,
  applyMove,
  createGame,
  view,
  type BoardSize,
  type GameEvent,
  type GameRecord,
  type GameState,
  type PlayerId,
} from '@game/engine';
import type { ClientMessage, ErrorCode, ServerMessage } from '@game/protocol';

type Outcome = { winner: PlayerId; reason: 'result' | 'forfeit' };

export type Room = {
  code: string;
  boardSize: BoardSize;
  seed: string;
  engineVersion: string;
  status: 'waiting' | 'playing' | 'ended' | 'closed';
  tokens: readonly [string, string | null];
  connected: readonly [boolean, boolean];
  game: GameState | null;
  outcome: Outcome | null;
};

export type Output = { to: PlayerId | 'sender'; message: ServerMessage };
export type Input = ClientMessage | { type: 'disconnect' };
type Result = { room: Room; outputs: Output[] };

const SEATS = [0, 1] as const;
const other = (seat: PlayerId): PlayerId => (seat === 0 ? 1 : 0);

const failure = (room: Room, code: ErrorCode): Result => ({
  room,
  outputs: [{ to: 'sender', message: { type: 'error', code } }],
});

const roomMessage = (room: Room, seat: PlayerId): Output => {
  if (room.status === 'closed') {
    throw new Error('A closed room sends no room message');
  }
  return {
    to: seat,
    message: { type: 'room', code: room.code, seat, status: room.status },
  };
};

const stateMessage = (
  game: GameState,
  seat: PlayerId,
  events: GameEvent[],
): Output => ({
  to: seat,
  message: {
    type: 'state',
    view: view(game, seat),
    events,
    moveMsLeft: null,
  },
});

const endedMessages = (room: Room, outcome: Outcome): Output[] =>
  SEATS.flatMap((seat) => [
    roomMessage(room, seat),
    { to: seat, message: { type: 'ended', ...outcome } },
  ]);

const seatOf = (room: Room, token: string): PlayerId | null => {
  const seat = room.tokens.indexOf(token);
  return seat === 0 || seat === 1 ? seat : null;
};

const withConnection = (room: Room, seat: PlayerId, value: boolean): Room => ({
  ...room,
  connected:
    seat === 0 ? [value, room.connected[1]] : [room.connected[0], value],
});

export function createRoom(options: {
  code: string;
  boardSize: BoardSize;
  seed: string;
  token: string;
  engineVersion: string;
}): Result {
  const room: Room = {
    code: options.code,
    boardSize: options.boardSize,
    seed: options.seed,
    engineVersion: options.engineVersion,
    status: 'waiting',
    tokens: [options.token, null],
    connected: [true, false],
    game: null,
    outcome: null,
  };
  return { room, outputs: [roomMessage(room, 0)] };
}

export const closeRoom = (room: Room): Room => ({ ...room, status: 'closed' });

export const roomRecord = (
  room: Room,
): GameRecord & { engineVersion: string } => ({
  seed: room.seed,
  boardSize: room.boardSize,
  moves: room.game?.moves ?? [],
  engineVersion: room.engineVersion,
});

function reconnect(room: Room, seat: PlayerId): Result {
  const next = withConnection(room, seat, true);
  const opponent = other(seat);
  const hasOpponent = next.tokens[opponent] !== null;
  const outputs: Output[] = [roomMessage(next, seat)];
  if (hasOpponent) {
    outputs.push({
      to: seat,
      message: { type: 'opponent', connected: next.connected[opponent] },
    });
  }
  if (next.game !== null) {
    outputs.push(stateMessage(next.game, seat, []));
  }
  if (next.outcome !== null) {
    outputs.push({ to: seat, message: { type: 'ended', ...next.outcome } });
  }
  if (hasOpponent) {
    outputs.push({
      to: opponent,
      message: { type: 'opponent', connected: true },
    });
  }
  return { room: next, outputs };
}

function join(room: Room, token: string): Result {
  if (room.status === 'closed') {
    return failure(room, 'unknown-room');
  }
  const seat = seatOf(room, token);
  if (seat !== null) {
    return reconnect(room, seat);
  }
  if (room.status !== 'waiting') {
    return failure(room, 'room-full');
  }
  const game = createGame({ seed: room.seed, boardSize: room.boardSize });
  const next: Room = {
    ...room,
    status: 'playing',
    tokens: [room.tokens[0], token],
    connected: [room.connected[0], true],
    game,
  };
  return {
    room: next,
    outputs: [
      roomMessage(next, 0),
      { to: 0, message: { type: 'opponent', connected: true } },
      stateMessage(game, 0, []),
      roomMessage(next, 1),
      { to: 1, message: { type: 'opponent', connected: next.connected[0] } },
      stateMessage(game, 1, []),
    ],
  };
}

function placeMove(
  room: Room,
  seat: PlayerId,
  message: Extract<ClientMessage, { type: 'move' }>,
): Result {
  if (room.status !== 'playing' || room.game === null) {
    return failure(room, 'illegal-move');
  }
  let played: { state: GameState; events: GameEvent[] };
  try {
    played = applyMove(room.game, seat, {
      pieceId: message.pieceId,
      cell: message.cell,
    });
  } catch (error) {
    if (error instanceof PlacementError) {
      return failure(
        room,
        error.code === 'wrong-turn' ? 'not-your-turn' : 'illegal-move',
      );
    }
    if (error instanceof GameError) {
      return failure(room, 'illegal-move');
    }
    throw error;
  }
  const { state, events } = played;
  const outputs = SEATS.map((to) => stateMessage(state, to, events));
  if (state.winner === null) {
    return { room: { ...room, game: state }, outputs };
  }
  const outcome: Outcome = { winner: state.winner, reason: 'result' };
  const ended: Room = { ...room, game: state, status: 'ended', outcome };
  return {
    room: ended,
    outputs: [...outputs, ...endedMessages(ended, outcome)],
  };
}

function leave(room: Room, seat: PlayerId): Result {
  if (room.status === 'waiting') {
    return { room: closeRoom(room), outputs: [] };
  }
  if (room.status !== 'playing') {
    return { room, outputs: [] };
  }
  const outcome: Outcome = { winner: other(seat), reason: 'forfeit' };
  const ended: Room = { ...room, status: 'ended', outcome };
  return { room: ended, outputs: endedMessages(ended, outcome) };
}

function disconnect(room: Room, seat: PlayerId): Result {
  const next = withConnection(room, seat, false);
  const opponent = other(seat);
  const outputs: Output[] =
    next.tokens[opponent] === null
      ? []
      : [{ to: opponent, message: { type: 'opponent', connected: false } }];
  return { room: next, outputs };
}

export function step(room: Room, token: string, input: Input): Result {
  if (input.type === 'join') {
    return join(room, token);
  }
  if (input.type === 'hello' || input.type === 'create') {
    return failure(room, 'bad-message');
  }
  const seat = seatOf(room, token);
  if (seat === null) {
    throw new Error('Only a seated token can send this message');
  }
  switch (input.type) {
    case 'move':
      return placeMove(room, seat, input);
    case 'leave':
      return leave(room, seat);
    case 'disconnect':
      return disconnect(room, seat);
  }
}
