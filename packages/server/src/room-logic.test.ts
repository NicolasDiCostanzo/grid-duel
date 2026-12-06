import {
  applyMove,
  legalMoves,
  replay,
  view,
  type GameState,
  type Move,
  type PlayerId,
} from '@game/engine';
import { parseServerMessage, type ClientMessage } from '@game/protocol';
import { describe, expect, it } from 'vitest';
import {
  CODE,
  ENGINE_VERSION,
  SEED,
  STRANGER,
  TOKENS,
  forfeits,
  messageTypesAtJoin,
  rejectedMoves,
} from '../test/fixtures/room';
import {
  closeRoom,
  createRoom,
  roomRecord,
  step,
  type Output,
  type Room,
} from './room-logic';

const join: ClientMessage = { type: 'join', code: CODE };
const move = (candidate: Move): ClientMessage => ({
  type: 'move',
  pieceId: candidate.pieceId,
  cell: candidate.cell,
});

const create = () =>
  createRoom({
    code: CODE,
    boardSize: '2x2',
    seed: SEED,
    token: TOKENS[0],
    engineVersion: ENGINE_VERSION,
  });

const started = (): Room => step(create().room, TOKENS[1], join).room;

const gameOf = (room: Room): GameState => {
  if (room.game === null) {
    throw new Error('The game has not started');
  }
  return room.game;
};

const turnOf = (room: Room): PlayerId => {
  const player = gameOf(room).round.currentPlayer;
  if (player === null) {
    throw new Error('No player to move');
  }
  return player;
};

const nextMove = (room: Room): Move => {
  const first = legalMoves(gameOf(room))[0];
  if (first === undefined) {
    throw new Error('No legal move');
  }
  return first;
};

const to = (outputs: Output[], seat: Output['to']) =>
  outputs.filter((output) => output.to === seat).map((o) => o.message);

const typesTo = (outputs: Output[], seat: Output['to']) =>
  to(outputs, seat).map((message) => message.type);

const playToEnd = (room: Room) => {
  let current = room;
  const outputs: Output[] = [];
  while (current.status === 'playing') {
    const result = step(
      current,
      TOKENS[turnOf(current)],
      move(nextMove(current)),
    );
    current = result.room;
    outputs.push(...result.outputs);
  }
  return { room: current, outputs };
};

describe('createRoom', () => {
  it('seats the creator at 0 and waits for a second player', () => {
    const { room, outputs } = create();
    expect(room.status).toBe('waiting');
    expect(room.engineVersion).toBe(ENGINE_VERSION);
    expect(outputs).toEqual([
      {
        to: 0,
        message: { type: 'room', code: CODE, seat: 0, status: 'waiting' },
      },
    ]);
  });
});

describe('join', () => {
  it.each(messageTypesAtJoin)(
    'tells seat %s what it needs when the second player joins',
    (seat, types) => {
      const { room, outputs } = step(create().room, TOKENS[1], join);
      expect(room.status).toBe('playing');
      expect(typesTo(outputs, seat)).toEqual(types);
    },
  );

  it('gives each player the room, their seat and only their own view', () => {
    const { room, outputs } = step(create().room, TOKENS[1], join);
    for (const seat of [0, 1] as const) {
      expect(to(outputs, seat)).toContainEqual({
        type: 'state',
        view: view(gameOf(room), seat),
        events: [],
      });
    }
    expect(to(outputs, 1)[0]).toEqual({
      type: 'room',
      code: CODE,
      seat: 1,
      status: 'playing',
    });
  });

  it('refuses a third player with room-full and changes nothing', () => {
    const before = started();
    const { room, outputs } = step(before, STRANGER, join);
    expect(room).toEqual(before);
    expect(outputs).toEqual([
      { to: 'sender', message: { type: 'error', code: 'room-full' } },
    ]);
  });

  it.each([
    ['a waiting room that expired', () => closeRoom(create().room)],
    [
      'a waiting room whose creator left',
      () => step(create().room, TOKENS[0], { type: 'leave' }).room,
    ],
  ])('answers unknown-room for %s', (_name, build) => {
    const { outputs } = step(build(), TOKENS[1], join);
    expect(outputs).toEqual([
      { to: 'sender', message: { type: 'error', code: 'unknown-room' } },
    ]);
  });
});

describe('move', () => {
  it('sends each player their own view and the same events after a move', () => {
    const before = started();
    const player = turnOf(before);
    const chosen = nextMove(before);
    const { room, outputs } = step(before, TOKENS[player], move(chosen));
    const expected = applyMove(gameOf(before), player, chosen);
    for (const seat of [0, 1] as const) {
      expect(to(outputs, seat)).toEqual([
        {
          type: 'state',
          view: view(expected.state, seat),
          events: expected.events,
        },
      ]);
    }
    expect(gameOf(room).moves).toHaveLength(1);
  });

  it.each(rejectedMoves)(
    'rejects %s and leaves the state unchanged',
    (_name, who, what, code) => {
      const before = started();
      const turn = turnOf(before);
      const legal = nextMove(before);
      const sender = who === 'current' ? turn : ((1 - turn) as PlayerId);
      const attempt = {
        'not-offered': { ...legal, pieceId: 'not-a-piece' },
        'bad-cell': { ...legal, cell: { column: 0 as const, row: 9 } },
        legal,
      }[what];
      const { room, outputs } = step(before, TOKENS[sender], move(attempt));
      expect(room).toEqual(before);
      expect(outputs).toEqual([
        { to: 'sender', message: { type: 'error', code } },
      ]);
    },
  );

  it('rejects a move before the second player has joined', () => {
    const before = create().room;
    const { room, outputs } = step(before, TOKENS[0], {
      type: 'move',
      pieceId: 'any',
      cell: { column: 0, row: 0 },
    });
    expect(room).toEqual(before);
    expect(outputs).toEqual([
      { to: 'sender', message: { type: 'error', code: 'illegal-move' } },
    ]);
  });

  it('plays a whole match, ends it and tells both players the winner', () => {
    const { room, outputs } = playToEnd(started());
    const winner = gameOf(room).winner;
    expect(room.status).toBe('ended');
    for (const seat of [0, 1] as const) {
      expect(to(outputs, seat).at(-1)).toEqual({
        type: 'ended',
        winner,
        reason: 'result',
      });
    }
  });

  it('rejects a move once the match has ended', () => {
    const { room } = playToEnd(started());
    const { outputs } = step(room, TOKENS[0], {
      type: 'move',
      pieceId: 'any',
      cell: { column: 0, row: 0 },
    });
    expect(outputs).toEqual([
      { to: 'sender', message: { type: 'error', code: 'illegal-move' } },
    ]);
  });

  it('sends every client a message the protocol accepts, with no hidden data', () => {
    const { outputs } = playToEnd(started());
    expect(outputs.length).toBeGreaterThan(0);
    for (const { message } of outputs) {
      expect(parseServerMessage(JSON.stringify(message)).ok).toBe(true);
    }
  });
});

describe('leave and disconnect', () => {
  it.each(forfeits)(
    'a player at seat %s who leaves a running match forfeits to seat %s',
    (leaver, winner) => {
      const { room, outputs } = step(started(), TOKENS[leaver], {
        type: 'leave',
      });
      expect(room.status).toBe('ended');
      for (const seat of [0, 1] as const) {
        expect(to(outputs, seat).at(-1)).toEqual({
          type: 'ended',
          winner,
          reason: 'forfeit',
        });
      }
    },
  );

  it('ignores a leave once the match has ended', () => {
    const { room } = playToEnd(started());
    expect(step(room, TOKENS[0], { type: 'leave' }).outputs).toEqual([]);
  });

  it('tells the opponent about a disconnection and keeps the match going', () => {
    const before = started();
    const { room, outputs } = step(before, TOKENS[0], { type: 'disconnect' });
    expect(room.status).toBe('playing');
    expect(room.game).toEqual(before.game);
    expect(outputs).toEqual([
      { to: 1, message: { type: 'opponent', connected: false } },
    ]);
  });

  it('gives a disconnected seat back to the same token, with the current view', () => {
    const disconnected = step(started(), TOKENS[0], { type: 'disconnect' });
    const { room, outputs } = step(disconnected.room, TOKENS[0], join);
    expect(typesTo(outputs, 0)).toEqual(['room', 'opponent', 'state']);
    expect(to(outputs, 0)).toContainEqual({
      type: 'state',
      view: view(gameOf(room), 0),
      events: [],
    });
    expect(to(outputs, 1)).toEqual([{ type: 'opponent', connected: true }]);
  });

  it('refuses another token for a disconnected seat', () => {
    const disconnected = step(started(), TOKENS[0], { type: 'disconnect' });
    const { room, outputs } = step(disconnected.room, STRANGER, join);
    expect(room).toEqual(disconnected.room);
    expect(outputs).toEqual([
      { to: 'sender', message: { type: 'error', code: 'room-full' } },
    ]);
  });

  it('shows the result to a player who returns after the match ended', () => {
    const { room } = playToEnd(started());
    const gone = step(room, TOKENS[1], { type: 'disconnect' }).room;
    const { outputs } = step(gone, TOKENS[1], join);
    expect(to(outputs, 1).at(-1)).toEqual({
      type: 'ended',
      winner: gameOf(room).winner,
      reason: 'result',
    });
  });
});

describe('record', () => {
  it('keeps the seed, board size, moves and engine version, and replays to the same result', () => {
    const { room } = playToEnd(started());
    const record = roomRecord(room);
    expect(record).toMatchObject({
      seed: SEED,
      boardSize: '2x2',
      engineVersion: ENGINE_VERSION,
    });
    expect(record.moves).toEqual(gameOf(room).moves);
    expect(replay(record).state).toEqual(gameOf(room));
  });
});
