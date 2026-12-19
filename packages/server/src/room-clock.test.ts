import { legalMoves } from '@game/engine';
import { describe, expect, it } from 'vitest';
import { CLOCK, MOVE_MS, TOKENS } from '../test/fixtures/room';
import {
  create,
  gameOf,
  join,
  move,
  nextMove,
  startedWithClock,
  to,
  turnOf,
  typesTo,
} from '../test/room-helpers';
import { expire, step, type Room } from './room-logic';

const deadlineOf = (room: Room): number => {
  if (room.moveDeadline === null) {
    throw new Error('No clock is running');
  }
  return room.moveDeadline;
};

const timeOut = (room: Room) =>
  expire(room, { ...CLOCK, now: deadlineOf(room) });

const timeLeft = (outputs: ReturnType<typeof step>['outputs'], seat: 0 | 1) =>
  to(outputs, seat).flatMap((message) =>
    message.type === 'state' ? [message.moveMsLeft] : [],
  );

describe('the move clock', () => {
  it('starts when the second player joins and shows the full time to both', () => {
    const { room, outputs } = step(create().room, TOKENS[1], join, CLOCK);
    expect(room.moveDeadline).toBe(CLOCK.now + MOVE_MS);
    expect(timeLeft(outputs, 0)).toEqual([MOVE_MS]);
    expect(timeLeft(outputs, 1)).toEqual([MOVE_MS]);
  });

  it('starts a fresh clock for a room in play that has none, without playing a move', () => {
    const room = { ...startedWithClock(), moveDeadline: null };
    const result = expire(room, CLOCK);
    expect(result.room.moveDeadline).toBe(CLOCK.now + MOVE_MS);
    expect(gameOf(result.room).moves).toEqual(gameOf(room).moves);
    expect(result.outputs).toEqual([]);
  });

  it('restarts after an accepted move', () => {
    const room = startedWithClock();
    const later = { ...CLOCK, now: CLOCK.now + 10_000 };
    const result = step(
      room,
      TOKENS[turnOf(room)],
      move(nextMove(room)),
      later,
    );
    expect(result.room.moveDeadline).toBe(later.now + MOVE_MS);
    expect(timeLeft(result.outputs, 0)).toEqual([MOVE_MS]);
  });

  it('tells a returning player how much time is left', () => {
    const away = step(
      startedWithClock(),
      TOKENS[0],
      { type: 'disconnect' },
      CLOCK,
    );
    const back = step(away.room, TOKENS[0], join, {
      ...CLOCK,
      now: CLOCK.now + 12_000,
    });
    expect(timeLeft(back.outputs, 0)).toEqual([MOVE_MS - 12_000]);
  });
});

describe('a timeout', () => {
  it('does nothing before the deadline', () => {
    const room = startedWithClock();
    const result = expire(room, { ...CLOCK, now: deadlineOf(room) - 1 });
    expect(result).toEqual({ room, outputs: [] });
  });

  it('does nothing in a room that is not being played', () => {
    const room = step(
      startedWithClock(),
      TOKENS[0],
      { type: 'leave' },
      CLOCK,
    ).room;
    expect(timeOut({ ...room, moveDeadline: CLOCK.now }).outputs).toEqual([]);
  });

  it('plays a legal move for the player to move, flagged as automatic', () => {
    const before = startedWithClock();
    const legal = legalMoves(gameOf(before));
    const { room, outputs } = timeOut(before);
    const { player, ...played } = gameOf(room).moves.at(-1) ?? {
      player: null,
    };
    expect(player).toBe(turnOf(before));
    expect(legal).toContainEqual(played);
    expect(room.autoMoves).toEqual([0]);
    expect(typesTo(outputs, 0)).toEqual(['state']);
    expect(typesTo(outputs, 1)).toEqual(['state']);
  });

  it('plays the same move again for the same room', () => {
    const room = startedWithClock();
    expect(gameOf(timeOut(room).room).moves).toEqual(
      gameOf(timeOut(room).room).moves,
    );
  });

  it('restarts the clock for the next player', () => {
    const before = startedWithClock();
    const { room, outputs } = timeOut(before);
    expect(room.moveDeadline).toBe(deadlineOf(before) + MOVE_MS);
    expect(timeLeft(outputs, 0)).toEqual([MOVE_MS]);
  });

  it('counts against the player who timed out', () => {
    const before = startedWithClock();
    const seat = turnOf(before);
    const { room } = timeOut(before);
    expect(room.timeouts[seat]).toBe(1);
    expect(room.timeouts[seat === 0 ? 1 : 0]).toBe(0);
  });

  it('is forgotten once the player makes a move', () => {
    const before = startedWithClock();
    const seat = turnOf(before);
    let room = timeOut(before).room;
    room = step(room, TOKENS[turnOf(room)], move(nextMove(room)), CLOCK).room;
    room = step(room, TOKENS[turnOf(room)], move(nextMove(room)), CLOCK).room;
    expect(room.timeouts[seat]).toBe(0);
  });

  it('forfeits the player at their third consecutive timeout, without a move', () => {
    const first = turnOf(startedWithClock());
    let room = startedWithClock();
    const outputs = [];
    for (let timeouts = 0; timeouts < 5; timeouts++) {
      const result = timeOut(room);
      room = result.room;
      outputs.push(...result.outputs);
    }
    expect(room.status).toBe('ended');
    expect(room.outcome).toEqual({
      winner: first === 0 ? 1 : 0,
      reason: 'forfeit',
    });
    expect(gameOf(room).moves).toHaveLength(4);
    expect(room.moveDeadline).toBeNull();
    expect(
      to(outputs, 0).filter((message) => message.type === 'ended'),
    ).toHaveLength(1);
  });
});
