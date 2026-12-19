import { applyMove, createGame, legalMoves, view } from '@game/engine';
import type { GameEvent, GameState } from '@game/engine';
import { describe, expect, it } from 'vitest';
import {
  CODE,
  acceptedGates,
  acceptedMoveMsLeft,
  errorCodes,
  hiddenFields,
  invalidClientMessages,
  invalidServerMessages,
  lowercaseJoin,
  rejectedGates,
  rejectedMoveMsLeft,
  roomCodes,
  validClientMessages,
  validServerMessages,
  withoutTimerKeys,
} from '../test/fixtures/messages';
import {
  normalizeRoomCode,
  parseClientMessage,
  parseServerMessage,
} from './index';

const BAD_MESSAGE = { ok: false, error: { code: 'bad-message' } };

const playRound = () => {
  let state: GameState = createGame({
    seed: '0123456789abcdef0123456789abcdef',
    boardSize: '2x2',
  });
  const events: GameEvent[] = [];
  while (events.length === 0) {
    const move = legalMoves(state)[0];
    if (move === undefined) {
      throw new Error('The game ended before a round event');
    }
    const result = applyMove(state, state.round.currentPlayer ?? 0, move);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
};

describe('normalizeRoomCode', () => {
  it.each(roomCodes)('reads %s', (_name, raw, expected) => {
    expect(normalizeRoomCode(raw)).toBe(expected);
  });
});

describe('parseClientMessage', () => {
  it.each(validClientMessages)('accepts %s', (_name, message) => {
    expect(parseClientMessage(JSON.stringify(message))).toEqual({
      ok: true,
      message,
    });
  });

  it('normalises a room code to upper case', () => {
    expect(parseClientMessage(JSON.stringify(lowercaseJoin))).toEqual({
      ok: true,
      message: { type: 'join', code: CODE },
    });
  });

  it.each(invalidClientMessages)('rejects %s', (_name, raw) => {
    expect(parseClientMessage(raw)).toEqual(BAD_MESSAGE);
  });
});

describe('parseServerMessage', () => {
  it.each(validServerMessages)('accepts %s', (_name, message) => {
    expect(parseServerMessage(JSON.stringify(message))).toEqual({
      ok: true,
      message,
    });
  });

  it.each(errorCodes)('accepts the error code %s', (code) => {
    const message = { type: 'error', code };
    expect(parseServerMessage(JSON.stringify(message))).toEqual({
      ok: true,
      message,
    });
  });

  it.each(invalidServerMessages)('rejects %s', (_name, message) => {
    expect(parseServerMessage(JSON.stringify(message))).toEqual(BAD_MESSAGE);
  });

  it('rejects malformed JSON', () => {
    expect(parseServerMessage('{"type":')).toEqual(BAD_MESSAGE);
  });

  it('reads an opponent message without the return time as null', () => {
    expect(
      parseServerMessage(JSON.stringify(withoutTimerKeys.opponent.sent)),
    ).toEqual({ ok: true, message: withoutTimerKeys.opponent.parsed });
  });

  describe('state', () => {
    it('reads a state without the timer keys as null', () => {
      const { state } = playRound();
      const message = {
        type: 'state',
        view: JSON.parse(JSON.stringify(view(state, 0))),
        events: [],
      };
      expect(parseServerMessage(JSON.stringify(message))).toEqual({
        ok: true,
        message: { ...message, ...withoutTimerKeys.state },
      });
    });

    it('accepts the real view of a player and the events of a round', () => {
      const { state, events } = playRound();
      const message = {
        type: 'state',
        view: JSON.parse(JSON.stringify(view(state, 0))),
        events: JSON.parse(JSON.stringify(events)),
        moveMsLeft: null,
        gate: null,
      };
      expect(parseServerMessage(JSON.stringify(message))).toEqual({
        ok: true,
        message,
      });
    });

    it.each(acceptedMoveMsLeft)('accepts %s as the time left', (moveMsLeft) => {
      const { state } = playRound();
      const message = {
        type: 'state',
        view: JSON.parse(JSON.stringify(view(state, 0))),
        events: [],
        moveMsLeft,
        gate: null,
      };
      expect(parseServerMessage(JSON.stringify(message))).toEqual({
        ok: true,
        message,
      });
    });

    it.each(rejectedMoveMsLeft)(
      'rejects %s as the time left',
      (_name, value) => {
        const { state } = playRound();
        const message = {
          type: 'state',
          view: JSON.parse(JSON.stringify(view(state, 0))),
          events: [],
          moveMsLeft: value,
          gate: null,
        };
        expect(parseServerMessage(JSON.stringify(message))).toEqual(
          BAD_MESSAGE,
        );
      },
    );

    it.each(acceptedGates)('accepts %j as the round gate', (gate) => {
      const { state } = playRound();
      const message = {
        type: 'state',
        view: JSON.parse(JSON.stringify(view(state, 0))),
        events: [],
        moveMsLeft: null,
        gate,
      };
      expect(parseServerMessage(JSON.stringify(message))).toEqual({
        ok: true,
        message,
      });
    });

    it.each(rejectedGates)('rejects %s as the round gate', (_name, gate) => {
      const { state } = playRound();
      const message = {
        type: 'state',
        view: JSON.parse(JSON.stringify(view(state, 0))),
        events: [],
        moveMsLeft: null,
        gate,
      };
      expect(parseServerMessage(JSON.stringify(message))).toEqual(BAD_MESSAGE);
    });

    it.each(hiddenFields)('rejects a view carrying the %s', (_name, extra) => {
      const { state } = playRound();
      const message = {
        type: 'state',
        view: { ...view(state, 0), ...extra },
        events: [],
        moveMsLeft: null,
        gate: null,
      };
      expect(parseServerMessage(JSON.stringify(message))).toEqual(BAD_MESSAGE);
    });
  });
});
