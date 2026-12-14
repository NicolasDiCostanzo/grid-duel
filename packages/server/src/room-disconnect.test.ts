import { describe, expect, it } from 'vitest';
import {
  CLOCK,
  DISCONNECT_MS,
  forfeits,
  nextDeadlines,
  TOKENS,
} from '../test/fixtures/room';
import {
  create,
  join,
  startedWithClock,
  to,
  typesTo,
} from '../test/room-helpers';
import { expire, nextDeadline, step } from './room-logic';

const LIMIT = CLOCK.now + DISCONNECT_MS;
const at = (now: number) => ({ ...CLOCK, now });

const away = (seat: 0 | 1) =>
  step(startedWithClock(), TOKENS[seat], { type: 'disconnect' }, CLOCK);

describe('a disconnection', () => {
  it.each(forfeits)('starts the limit of seat %s', (seat) => {
    expect(away(seat).room.disconnectDeadlines[seat]).toBe(LIMIT);
  });

  it('starts no limit in a room still waiting for a player', () => {
    const { room } = step(
      create().room,
      TOKENS[0],
      { type: 'disconnect' },
      CLOCK,
    );
    expect(room.disconnectDeadlines).toEqual([null, null]);
  });

  it('is forgotten when the player comes back before the limit', () => {
    const { room, outputs } = step(
      away(1).room,
      TOKENS[1],
      join,
      at(LIMIT - 1_000),
    );
    expect(room.disconnectDeadlines).toEqual([null, null]);
    expect(room.status).toBe('playing');
    expect(typesTo(outputs, 1)).toEqual(['room', 'opponent', 'state']);
    expect(to(outputs, 0)).toEqual([{ type: 'opponent', connected: true }]);
  });

  it('is not a forfeit before the limit', () => {
    const { room } = expire(away(1).room, at(LIMIT - 1));
    expect(room.status).toBe('playing');
    expect(room.outcome).toBeNull();
  });

  it.each(forfeits)('forfeits seat %s at the limit', (seat, winner) => {
    const { room, outputs } = expire(away(seat).room, at(LIMIT));
    expect(room.status).toBe('ended');
    expect(room.outcome).toEqual({ winner, reason: 'forfeit' });
    expect(room.moveDeadline).toBeNull();
    expect(to(outputs, winner)).toContainEqual({
      type: 'ended',
      winner,
      reason: 'forfeit',
    });
  });

  it('settles the forfeit when the player comes back too late', () => {
    const { room, outputs } = step(
      away(1).room,
      TOKENS[1],
      join,
      at(LIMIT + 1),
    );
    expect(room.outcome).toEqual({ winner: 0, reason: 'forfeit' });
    expect(to(outputs, 1)).toContainEqual({
      type: 'ended',
      winner: 0,
      reason: 'forfeit',
    });
    expect(to(outputs, 0)).toContainEqual({
      type: 'ended',
      winner: 0,
      reason: 'forfeit',
    });
  });
});

describe('nextDeadline', () => {
  it.each(nextDeadlines)(
    'is the earliest of the clocks with %s',
    (_name, moveDeadline, first, second, expected) => {
      const room = {
        ...startedWithClock(),
        moveDeadline,
        disconnectDeadlines: [first, second] as const,
      };
      expect(nextDeadline(room)).toBe(expected);
    },
  );
});
