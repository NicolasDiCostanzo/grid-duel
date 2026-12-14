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

  it('closes a room that was started under another engine version', () => {
    const stored = snapshot(midMatch());
    const restored = restoreRoom(stored, 'another-version');
    expect(restored.status).toBe('closed');
    expect(step(restored, STRANGER, join).outputs).toEqual([
      { to: 'sender', message: { type: 'error', code: 'unknown-room' } },
    ]);
  });
});
