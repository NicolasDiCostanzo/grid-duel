import { describe, expect, it } from 'vitest';
import {
  ENDED_AT,
  ENDED_ON,
  OTHER_ENGINE_VERSION,
} from '../test/fixtures/game-record';
import { CLOCK, ENGINE_VERSION, SEED, TOKENS } from '../test/fixtures/room';
import {
  gameOf,
  playToEnd,
  started,
  startedWithClock,
} from '../test/room-helpers';
import { gameRecord, verifyRecord, type StoredGame } from './game-record';
import { expire, step, type Room } from './room-logic';

const finished = (): Room => playToEnd(started()).room;

const forfeited = (): Room =>
  step(started(), TOKENS[1], { type: 'leave' }).room;

const timeOut = (room: Room): Room =>
  expire(room, { ...CLOCK, now: (room.moveDeadline ?? CLOCK.now) + 1 }).room;

const disconnected = (): Room => {
  const room = step(
    startedWithClock(),
    TOKENS[1],
    { type: 'disconnect' },
    CLOCK,
  ).room;
  return expire(room, { ...CLOCK, now: CLOCK.now + CLOCK.disconnectMs }).room;
};

const timedOut = (): Room => {
  let room = startedWithClock();
  while (room.status === 'playing') {
    room = timeOut(room);
  }
  return room;
};

const recordOf = (room: Room): StoredGame => gameRecord(room, ENDED_AT);

describe('gameRecord', () => {
  it('describes a match played to the end, with no token or room code', () => {
    const room = finished();
    expect(recordOf(room)).toStrictEqual({
      seed: SEED,
      boardSize: '2x2',
      engineVersion: ENGINE_VERSION,
      moves: gameOf(room).moves,
      winner: gameOf(room).winner,
      reason: 'result',
      forfeitCause: null,
      autoMoves: [],
      endedOn: ENDED_ON,
    });
  });

  it.each([
    ['left', forfeited],
    ['disconnected', disconnected],
    ['timeouts', timedOut],
  ])('gives the cause of a forfeit: %s', (forfeitCause, build) => {
    const room = build();
    expect(recordOf(room)).toMatchObject({
      winner: room.outcome?.winner,
      reason: 'forfeit',
      forfeitCause,
    });
  });

  it('lists the moves played on timeout', () => {
    const room = playToEnd(timeOut(timeOut(startedWithClock())), CLOCK).room;
    expect(recordOf(room).autoMoves).toEqual([0, 1]);
  });
});

describe('verifyRecord', () => {
  it.each([
    ['a match played to the end', finished],
    ['a forfeit', forfeited],
  ])('accepts the record of %s', (_name, build) => {
    expect(verifyRecord(recordOf(build()), ENGINE_VERSION)).toBe(true);
  });

  it.each([
    [
      'the other winner',
      (): StoredGame => {
        const record = recordOf(finished());
        return { ...record, winner: record.winner === 0 ? 1 : 0 };
      },
    ],
    [
      'a forfeit passed off as a result',
      (): StoredGame => ({ ...recordOf(forfeited()), reason: 'result' }),
    ],
  ])('rejects a record with %s', (_name, build) => {
    expect(verifyRecord(build(), ENGINE_VERSION)).toBe(false);
  });

  it('refuses to replay a record of another engine version', () => {
    expect(() =>
      verifyRecord(recordOf(finished()), OTHER_ENGINE_VERSION),
    ).toThrow(/engine version/);
  });
});
