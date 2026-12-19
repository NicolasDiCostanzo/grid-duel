import { describe, expect, it } from 'vitest';
import { CLOCK, GATE_MS, MOVE_MS, TOKENS } from '../test/fixtures/room';
import {
  gameOf,
  move,
  nextMove,
  playToEnd,
  playToRoundEnd,
  ready,
  startedWithClock,
  join,
  to,
  turnOf,
} from '../test/room-helpers';
import {
  expire,
  nextDeadline,
  step,
  type Output,
  type Room,
} from './room-logic';

const at = (now: number) => ({ ...CLOCK, now });
const gated = () => playToRoundEnd(startedWithClock(), CLOCK);
const DEADLINE = CLOCK.now + GATE_MS;

const gateSeenBy = (outputs: Output[], seat: 0 | 1) =>
  to(outputs, seat).flatMap((message) =>
    message.type === 'state' ? [message.gate] : [],
  );

const eventsSeenBy = (outputs: Output[], seat: 0 | 1) =>
  to(outputs, seat).flatMap((message) =>
    message.type === 'state' ? message.events : [],
  );

const comeBack = (room: Room, seat: 0 | 1) =>
  step(
    step(room, TOKENS[seat], { type: 'disconnect' }, CLOCK).room,
    TOKENS[seat],
    join,
    CLOCK,
  ).outputs;

describe('a player who comes back while the gate is open', () => {
  it('gets the round-ended event again, to rebuild the summary', () => {
    const { room, outputs } = gated();
    const ended = eventsSeenBy(outputs, 0).filter(
      (event) => event.type === 'round-ended',
    );
    expect(ended).toHaveLength(1);
    expect(eventsSeenBy(comeBack(room, 0), 0)).toEqual(ended);
  });

  it('gets no event when no gate is open', () => {
    expect(eventsSeenBy(comeBack(startedWithClock(), 0), 0)).toEqual([]);
  });
});

describe('the round gate', () => {
  it('opens when a round ends and the match goes on, without a move clock', () => {
    const { room, outputs } = gated();
    expect(room.gate).toEqual({ ready: [false, false], deadline: DEADLINE });
    expect(room.moveDeadline).toBeNull();
    for (const seat of [0, 1] as const) {
      expect(gateSeenBy(outputs, seat)).toEqual([
        { ready: false, opponentReady: false, msLeft: GATE_MS },
      ]);
    }
  });

  it('does not open when the round ends the match', () => {
    const { room } = playToEnd(startedWithClock(), CLOCK);
    expect(room.status).toBe('ended');
    expect(room.gate).toBeNull();
  });

  it('refuses a move while it is open', () => {
    const { room } = gated();
    const result = step(
      room,
      TOKENS[turnOf(room)],
      move(nextMove(room)),
      CLOCK,
    );
    expect(result.room).toBe(room);
    expect(result.outputs).toEqual([
      { to: 'sender', message: { type: 'error', code: 'round-pending' } },
    ]);
  });

  it('records a ready and tells each player their own and their opponent state', () => {
    const { room } = gated();
    const result = step(room, TOKENS[0], ready, at(CLOCK.now + 5_000));
    expect(result.room.gate?.ready).toEqual([true, false]);
    expect(gateSeenBy(result.outputs, 0)).toEqual([
      { ready: true, opponentReady: false, msLeft: GATE_MS - 5_000 },
    ]);
    expect(gateSeenBy(result.outputs, 1)).toEqual([
      { ready: false, opponentReady: true, msLeft: GATE_MS - 5_000 },
    ]);
  });

  it('ignores a second ready of the same player', () => {
    const once = step(gated().room, TOKENS[0], ready, CLOCK).room;
    expect(step(once, TOKENS[0], ready, CLOCK).room.gate).toEqual(once.gate);
  });

  it('closes when both players are ready and starts the move clock', () => {
    const once = step(gated().room, TOKENS[0], ready, CLOCK).room;
    const later = at(CLOCK.now + 8_000);
    const { room, outputs } = step(once, TOKENS[1], ready, later);
    expect(room.gate).toBeNull();
    expect(room.moveDeadline).toBe(later.now + MOVE_MS);
    for (const seat of [0, 1] as const) {
      expect(gateSeenBy(outputs, seat)).toEqual([null]);
    }
  });

  it('closes after 30 seconds without penalty or move when nobody clicked', () => {
    const before = gated().room;
    const { room, outputs } = expire(before, at(DEADLINE));
    expect(room.gate).toBeNull();
    expect(room.moveDeadline).toBe(DEADLINE + MOVE_MS);
    expect(room.timeouts).toEqual(before.timeouts);
    expect(gameOf(room).moves).toEqual(gameOf(before).moves);
    expect(gateSeenBy(outputs, 0)).toEqual([null]);
  });

  it('stays open before its deadline', () => {
    const before = gated().room;
    expect(expire(before, at(DEADLINE - 1))).toEqual({
      room: before,
      outputs: [],
    });
  });

  it('is ignored when no gate is open', () => {
    const room = startedWithClock();
    expect(step(room, TOKENS[0], ready, CLOCK)).toEqual({ room, outputs: [] });
  });

  it('is shown to a player who comes back, with the time left', () => {
    const away = step(
      gated().room,
      TOKENS[1],
      { type: 'disconnect' },
      CLOCK,
    ).room;
    const { outputs } = step(away, TOKENS[1], join, at(CLOCK.now + 10_000));
    expect(gateSeenBy(outputs, 1)).toEqual([
      { ready: false, opponentReady: false, msLeft: GATE_MS - 10_000 },
    ]);
  });

  it('does not stop the disconnection limit', () => {
    const away = step(
      gated().room,
      TOKENS[1],
      { type: 'disconnect' },
      CLOCK,
    ).room;
    const { room } = expire(away, at(CLOCK.now + CLOCK.disconnectMs));
    expect(room.status).toBe('ended');
    expect(room.gate).toBeNull();
  });

  it('is the next deadline when it is the earliest', () => {
    expect(nextDeadline(gated().room)).toBe(DEADLINE);
  });
});
