import {
  GameError,
  PlacementError,
  applyMove,
  createGame,
  createRng,
  legalMoves,
  replay,
  view,
  type BoardSize,
  type GameEvent,
  type GameRecord,
  type GameState,
  type Move,
  type PlayerId,
} from '@game/engine';
import type {
  ClientMessage,
  ErrorCode,
  RoundGate,
  ServerMessage,
} from '@game/protocol';

type Outcome = { winner: PlayerId; reason: 'result' | 'forfeit' };
export type ForfeitCause = 'left' | 'disconnected' | 'timeouts';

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
  forfeitCause: ForfeitCause | null;
  endedAt: number | null;
  moveDeadline: number | null;
  timeouts: readonly [number, number];
  autoMoves: readonly number[];
  disconnectDeadlines: readonly [number | null, number | null];
  gate: { ready: readonly [boolean, boolean]; deadline: number } | null;
};

export type Clock = {
  now: number;
  moveMs: number;
  disconnectMs: number;
  gateMs: number;
};

export type Output = { to: PlayerId | 'sender'; message: ServerMessage };
export type Input = ClientMessage | { type: 'disconnect' };
type Result = { room: Room; outputs: Output[] };

const SEATS = [0, 1] as const;
const MAX_TIMEOUTS = 3;
export const DEFAULT_MOVE_MS = 30 * 1000;
export const DEFAULT_DISCONNECT_MS = 60 * 1000;
export const DEFAULT_GATE_MS = 30 * 1000;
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

const deadlineFrom = (clock?: Clock): number | null =>
  clock === undefined ? null : clock.now + clock.moveMs;

const msLeft = (room: Room, clock?: Clock): number | null =>
  room.moveDeadline === null || clock === undefined
    ? null
    : Math.max(0, room.moveDeadline - clock.now);

const gateFor = (
  room: Room,
  seat: PlayerId,
  clock?: Clock,
): RoundGate | null =>
  room.gate === null || clock === undefined
    ? null
    : {
        ready: room.gate.ready[seat],
        opponentReady: room.gate.ready[other(seat)],
        msLeft: Math.max(0, room.gate.deadline - clock.now),
      };

const stateMessage = (
  room: Room,
  game: GameState,
  seat: PlayerId,
  events: GameEvent[],
  clock?: Clock,
): Output => ({
  to: seat,
  message: {
    type: 'state',
    view: view(game, seat),
    events,
    moveMsLeft: msLeft(room, clock),
    gate: gateFor(room, seat, clock),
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
    forfeitCause: null,
    endedAt: null,
    moveDeadline: null,
    timeouts: [0, 0],
    autoMoves: [],
    disconnectDeadlines: [null, null],
    gate: null,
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

const opponentOutput = (room: Room, to: PlayerId, clock?: Clock): Output => {
  const seat = other(to);
  const deadline = room.disconnectDeadlines[seat];
  return {
    to,
    message: {
      type: 'opponent',
      connected: room.connected[seat],
      returnMsLeft:
        clock === undefined || deadline === null
          ? null
          : Math.max(0, deadline - clock.now),
    },
  };
};

const lastRoundEnd = (room: Room): GameEvent[] =>
  room.gate === null
    ? []
    : replay(roomRecord(room))
        .events.filter((event) => event.type === 'round-ended')
        .slice(-1);

function reconnect(room: Room, seat: PlayerId, clock?: Clock): Result {
  const next: Room = {
    ...withConnection(room, seat, true),
    disconnectDeadlines: withDeadline(room, seat, null),
  };
  const opponent = other(seat);
  const hasOpponent = next.tokens[opponent] !== null;
  const outputs: Output[] = [roomMessage(next, seat)];
  if (hasOpponent) {
    outputs.push(opponentOutput(next, seat, clock));
  }
  if (next.game !== null) {
    outputs.push(
      stateMessage(next, next.game, seat, lastRoundEnd(next), clock),
    );
  }
  if (next.outcome !== null) {
    outputs.push({ to: seat, message: { type: 'ended', ...next.outcome } });
  }
  if (hasOpponent) {
    outputs.push(opponentOutput(next, opponent, clock));
  }
  return { room: next, outputs };
}

function join(room: Room, token: string, clock?: Clock): Result {
  if (room.status === 'closed') {
    return failure(room, 'unknown-room');
  }
  const seat = seatOf(room, token);
  if (seat !== null) {
    const absent = clock === undefined ? null : dueAbsentSeat(room, clock);
    if (absent !== null) {
      const settled = forfeit(room, absent, 'disconnected', clock);
      const back = reconnect(settled.room, seat, clock);
      return {
        room: back.room,
        outputs: [
          ...back.outputs,
          ...settled.outputs.filter((output) => output.to !== seat),
        ],
      };
    }
    return reconnect(room, seat, clock);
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
    moveDeadline: deadlineFrom(clock),
    disconnectDeadlines:
      clock !== undefined && !room.connected[0]
        ? [clock.now + clock.disconnectMs, null]
        : room.disconnectDeadlines,
  };
  return {
    room: next,
    outputs: [
      roomMessage(next, 0),
      opponentOutput(next, 0, clock),
      stateMessage(next, game, 0, [], clock),
      roomMessage(next, 1),
      opponentOutput(next, 1, clock),
      stateMessage(next, game, 1, [], clock),
    ],
  };
}

function advance(
  room: Room,
  played: { state: GameState; events: GameEvent[] },
  clock?: Clock,
): Result {
  const { state, events } = played;
  if (state.winner === null) {
    const gate =
      clock !== undefined &&
      events.some((event) => event.type === 'round-ended')
        ? { ready: [false, false] as const, deadline: clock.now + clock.gateMs }
        : null;
    const next: Room = {
      ...room,
      game: state,
      moveDeadline: gate === null ? deadlineFrom(clock) : null,
      gate,
    };
    return {
      room: next,
      outputs: SEATS.map((to) => stateMessage(next, state, to, events, clock)),
    };
  }
  const outcome: Outcome = { winner: state.winner, reason: 'result' };
  const ended: Room = {
    ...room,
    game: state,
    status: 'ended',
    outcome,
    endedAt: clock?.now ?? null,
    moveDeadline: null,
    disconnectDeadlines: [null, null],
    gate: null,
  };
  return {
    room: ended,
    outputs: [
      ...SEATS.map((to) => stateMessage(ended, state, to, events, clock)),
      ...endedMessages(ended, outcome),
    ],
  };
}

const withTimeouts = (
  room: Room,
  seat: PlayerId,
  count: number,
): readonly [number, number] =>
  seat === 0 ? [count, room.timeouts[1]] : [room.timeouts[0], count];

const withDeadline = (
  room: Room,
  seat: PlayerId,
  deadline: number | null,
): readonly [number | null, number | null] =>
  seat === 0
    ? [deadline, room.disconnectDeadlines[1]]
    : [room.disconnectDeadlines[0], deadline];

export function nextDeadline(room: Room): number | null {
  const pending = [
    room.moveDeadline,
    room.gate?.deadline ?? null,
    ...room.disconnectDeadlines,
  ].filter((deadline) => deadline !== null);
  return pending.length === 0 ? null : Math.min(...pending);
}

const forfeit = (
  room: Room,
  seat: PlayerId,
  cause: ForfeitCause,
  clock: Clock | undefined,
): Result => {
  const outcome: Outcome = { winner: other(seat), reason: 'forfeit' };
  const ended: Room = {
    ...room,
    status: 'ended',
    outcome,
    forfeitCause: cause,
    endedAt: clock?.now ?? null,
    moveDeadline: null,
    disconnectDeadlines: [null, null],
    gate: null,
  };
  return { room: ended, outputs: endedMessages(ended, outcome) };
};

const dueAbsentSeat = (room: Room, clock: Clock): PlayerId | null => {
  const due = SEATS.flatMap((seat) => {
    const deadline = room.disconnectDeadlines[seat];
    return deadline !== null && clock.now >= deadline
      ? [{ seat, deadline }]
      : [];
  });
  return due.sort((a, b) => a.deadline - b.deadline)[0]?.seat ?? null;
};

function placeMove(
  room: Room,
  seat: PlayerId,
  message: Extract<ClientMessage, { type: 'move' }>,
  clock?: Clock,
): Result {
  if (room.status !== 'playing' || room.game === null) {
    return failure(room, 'illegal-move');
  }
  if (room.gate !== null) {
    return failure(room, 'round-pending');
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
  return advance(
    { ...room, timeouts: withTimeouts(room, seat, 0) },
    played,
    clock,
  );
}

const autoMove = (game: GameState): Move => {
  const choices = legalMoves(game);
  const rng = createRng(game.seed);
  game.moves.forEach(() => rng.nextFloat());
  const chosen = choices[rng.nextInt(choices.length)];
  if (chosen === undefined) {
    throw new Error('No legal move to play');
  }
  return chosen;
};

function startRound(room: Room, game: GameState, clock?: Clock): Result {
  const next: Room = {
    ...room,
    game,
    gate: null,
    moveDeadline: deadlineFrom(clock),
  };
  return {
    room: next,
    outputs: SEATS.map((to) => stateMessage(next, game, to, [], clock)),
  };
}

function markReady(room: Room, seat: PlayerId, clock?: Clock): Result {
  const { game, gate } = room;
  if (room.status !== 'playing' || game === null || gate === null) {
    return { room, outputs: [] };
  }
  if (gate.ready[seat]) {
    return { room, outputs: [] };
  }
  const flags: readonly [boolean, boolean] =
    seat === 0 ? [true, gate.ready[1]] : [gate.ready[0], true];
  if (flags[0] && flags[1]) {
    return startRound(room, game, clock);
  }
  const next: Room = { ...room, gate: { ...gate, ready: flags } };
  return {
    room: next,
    outputs: SEATS.map((to) => stateMessage(next, game, to, [], clock)),
  };
}

export function expire(room: Room, clock: Clock): Result {
  if (room.status !== 'playing' || room.game === null) {
    return { room, outputs: [] };
  }
  const absent = dueAbsentSeat(room, clock);
  if (absent !== null) {
    return forfeit(room, absent, 'disconnected', clock);
  }
  if (room.gate !== null) {
    return clock.now >= room.gate.deadline
      ? startRound(room, room.game, clock)
      : { room, outputs: [] };
  }
  const seat = room.game.round.currentPlayer;
  if (seat === null) {
    return { room, outputs: [] };
  }
  if (room.moveDeadline === null) {
    return {
      room: { ...room, moveDeadline: deadlineFrom(clock) },
      outputs: [],
    };
  }
  if (clock.now < room.moveDeadline) {
    return { room, outputs: [] };
  }
  const timeouts = withTimeouts(room, seat, room.timeouts[seat] + 1);
  if (timeouts[seat] >= MAX_TIMEOUTS) {
    return forfeit({ ...room, timeouts }, seat, 'timeouts', clock);
  }
  const played = applyMove(room.game, seat, autoMove(room.game));
  const autoMoves = [...room.autoMoves, room.game.moves.length];
  return advance({ ...room, timeouts, autoMoves }, played, clock);
}

function leave(room: Room, seat: PlayerId, clock?: Clock): Result {
  if (room.status === 'waiting') {
    return { room: closeRoom(room), outputs: [] };
  }
  if (room.status !== 'playing') {
    return { room, outputs: [] };
  }
  return forfeit(room, seat, 'left', clock);
}

function disconnect(room: Room, seat: PlayerId, clock?: Clock): Result {
  const limit =
    room.status === 'playing' && clock !== undefined
      ? clock.now + clock.disconnectMs
      : null;
  const next: Room = {
    ...withConnection(room, seat, false),
    disconnectDeadlines: withDeadline(room, seat, limit),
  };
  const opponent = other(seat);
  const outputs: Output[] =
    next.tokens[opponent] === null
      ? []
      : [opponentOutput(next, opponent, clock)];
  return { room: next, outputs };
}

export function step(
  room: Room,
  token: string,
  input: Input,
  clock?: Clock,
): Result {
  if (input.type === 'join') {
    return join(room, token, clock);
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
      return placeMove(room, seat, input, clock);
    case 'leave':
      return leave(room, seat, clock);
    case 'ready':
      return markReady(room, seat, clock);
    case 'disconnect':
      return disconnect(room, seat, clock);
  }
}
