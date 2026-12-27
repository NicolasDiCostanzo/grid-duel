import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION, STRANGER } from '../test/fixtures/room';
import {
  create,
  playToRoundEnd,
  gameOf,
  join,
  nextMove,
  move,
  playToEnd,
  started,
  startedWithClock,
  turnOf,
} from '../test/room-helpers';
import { CLOCK, TOKENS } from '../test/fixtures/room';
import { expire, nextDeadline, step, type Room } from './room-logic';
import { restoreRoom, snapshot } from './room-storage';

const midMatch = (): Room => {
  const first = started();
  return step(first, TOKENS[turnOf(first)], move(nextMove(first))).room;
};

const afterTimeout = (): Room => {
  const room = startedWithClock();
  return expire(room, { ...CLOCK, now: (room.moveDeadline ?? CLOCK.now) + 1 })
    .room;
};

const afterDisconnection = (): Room =>
  step(startedWithClock(), TOKENS[1], { type: 'disconnect' }, CLOCK).room;

const betweenRounds = (): Room =>
  playToRoundEnd(startedWithClock(), CLOCK).room;

const rooms = [
  ['a waiting room', () => create().room],
  ['a match in progress', midMatch],
  ['a match after a timeout', afterTimeout],
  ['a match with a disconnected player', afterDisconnection],
  ['a match between two rounds', betweenRounds],
  ['a finished match', () => playToEnd(started()).room],
] as const;

const withClocks = (): Room => {
  const room = step(
    afterTimeout(),
    TOKENS[1],
    { type: 'disconnect' },
    CLOCK,
  ).room;
  if (room.moveDeadline === null || room.disconnectDeadlines[1] === null) {
    throw new Error('The fixture needs both clocks');
  }
  return room;
};

const storedByOlderWriter = (room: Room) => {
  const stored = JSON.parse(JSON.stringify(snapshot(room)));
  const advanced = step(room, TOKENS[turnOf(room)], move(nextMove(room))).room;
  stored.moves = JSON.parse(JSON.stringify(snapshot(advanced).moves));
  return stored;
};

describe('snapshot and restoreRoom', () => {
  it.each(rooms)('rebuilds %s from its stored form', (_name, build) => {
    const room = build();
    const stored = JSON.parse(JSON.stringify(snapshot(room)));
    expect(restoreRoom(stored, ENGINE_VERSION)).toEqual({
      ...room,
      connected: [false, false],
    });
  });

  it('gives the clock fields their defaults for a room stored before they existed', () => {
    const stored = JSON.parse(JSON.stringify(snapshot(midMatch())));
    for (const field of [
      'moveDeadline',
      'timeouts',
      'autoMoves',
      'disconnectDeadlines',
      'gate',
      'endedAt',
    ]) {
      delete stored[field];
    }
    const restored = restoreRoom(stored, ENGINE_VERSION);
    expect(restored).toMatchObject({
      moveDeadline: null,
      timeouts: [0, 0],
      autoMoves: [],
      disconnectDeadlines: [null, null],
      gate: null,
      endedAt: null,
    });
    expect(nextDeadline(restored)).toBeNull();
  });

  it('keeps the seed, the moves and the engine version in the stored form', () => {
    const room = midMatch();
    expect(snapshot(room)).toMatchObject({
      seed: room.seed,
      engineVersion: ENGINE_VERSION,
      moves: gameOf(room).moves,
    });
  });

  it('records how many moves the clocks belong to', () => {
    const room = withClocks();
    expect(snapshot(room).clockMoves).toBe(gameOf(room).moves.length);
  });

  it.each([
    ['a move the clocks do not know about', storedByOlderWriter],
    [
      'no record of the moves the clocks belong to',
      (room: Room) => {
        const stored = JSON.parse(JSON.stringify(snapshot(room)));
        delete stored.clockMoves;
        return stored;
      },
    ],
  ])('drops the turn clocks of a room stored with %s', (_name, store) => {
    const room = withClocks();
    expect(restoreRoom(store(room), ENGINE_VERSION)).toMatchObject({
      moveDeadline: null,
      gate: null,
      timeouts: [0, 0],
      disconnectDeadlines: room.disconnectDeadlines,
    });
  });

  it('drops the round gate of a room advanced by an older writer', () => {
    const room = betweenRounds();
    const stored = JSON.parse(JSON.stringify(snapshot(room)));
    stored.clockMoves -= 1;
    expect(restoreRoom(stored, ENGINE_VERSION).gate).toBeNull();
  });

  it('does not play for the new player to move after an older writer advanced the room', () => {
    const room = withClocks();
    const restored = restoreRoom(storedByOlderWriter(room), ENGINE_VERSION);
    const late = { ...CLOCK, now: CLOCK.now + CLOCK.moveMs + 1 };
    const result = expire(restored, late);
    expect(result.outputs).toEqual([]);
    expect(result.room.status).toBe('playing');
    expect(gameOf(result.room).moves).toEqual(gameOf(restored).moves);
    expect(result.room.moveDeadline).toBe(late.now + CLOCK.moveMs);
  });

  it('closes a room that was started under another engine version', () => {
    const stored = snapshot(midMatch());
    const restored = restoreRoom(stored, 'another-version');
    expect(restored.status).toBe('closed');
    expect(step(restored, STRANGER, join).outputs).toEqual([
      { to: 'sender', message: { type: 'error', code: 'unknown-room' } },
    ]);
  });
});
