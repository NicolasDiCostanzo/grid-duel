import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CODE,
  SERVER,
  TOKEN,
  endings,
  fatalErrors,
  roomMessage,
  roundEndedEvent,
  openGate,
  stateMessage,
  transientErrors,
} from '../../test/fixtures/roomMatch';
import { RATE_LIMITED_CLOSE_CODE, REPLACED_CLOSE_CODE } from '@game/protocol';
import { FakeSocket } from '../../test/helpers/socket';
import { useRoomMatch } from './useRoomMatch';

const setup = (now?: () => number) => {
  const sockets: FakeSocket[] = [];
  const urls: string[] = [];
  const match = useRoomMatch({
    serverUrl: SERVER,
    token: TOKEN,
    now,
    createSocket: (url) => {
      urls.push(url);
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    },
  });
  const socket = () => {
    const first = sockets[0];
    if (first === undefined) {
      throw new Error('No socket was created');
    }
    return first;
  };
  return { match, urls, sockets, socket };
};

const playing = (seat: 0 | 1 = 0) => {
  const context = setup();
  context.match.join(CODE);
  context.socket().open();
  context.socket().receive(roomMessage(seat, 'playing'));
  context.socket().receive(stateMessage(seat));
  return context;
};

const connecting = () => {
  const context = setup();
  context.match.create('2x2');
  context.socket().open();
  return context;
};

const waiting = () => {
  const context = connecting();
  context.socket().receive(roomMessage(0));
  return context;
};

const over = () => {
  const context = playing();
  context.socket().receive({ type: 'ended', winner: 0, reason: 'result' });
  return context;
};

const disconnected = () => {
  const context = playing();
  context.socket().drop();
  return context;
};

describe('useRoomMatch', () => {
  it('creates a room: hello then create, and the code appears once it is waiting', () => {
    const { match, urls, socket } = setup();
    match.create('2x3');
    expect(match.phase.value).toBe('connecting');
    expect(urls).toEqual([`ws://localhost:8787/ws/new`]);

    socket().open();
    expect(socket().sentMessages()).toEqual([
      { type: 'hello', token: TOKEN },
      { type: 'create', boardSize: '2x3' },
    ]);
    socket().receive(roomMessage(0));
    expect(match.phase.value).toBe('waiting');
    expect(match.code.value).toBe(CODE);
    expect(match.seat.value).toBe(0);
  });

  it('joins a room: hello then join, and the match starts on the first state', () => {
    const { match, urls, socket } = setup();
    match.join(CODE);
    expect(urls).toEqual([`ws://localhost:8787/ws/${CODE}`]);

    socket().open();
    expect(socket().sentMessages()).toEqual([
      { type: 'hello', token: TOKEN },
      { type: 'join', code: CODE },
    ]);
    socket().receive(roomMessage(1, 'playing'));
    socket().receive(stateMessage(1));
    expect(match.phase.value).toBe('playing');
    expect(match.seat.value).toBe(1);
    expect(match.view.value?.player).toBe(1);
  });

  it('shows each new state and sends the moves the player plays', () => {
    const { match, socket } = playing();
    socket().receive(stateMessage(0, { results: [1] }));
    expect(match.view.value?.results).toEqual([1]);

    const move = { pieceId: 'r1', cell: { column: 1, row: 0 } } as const;
    match.play(move);
    expect(socket().sentMessages().at(-1)).toEqual({ type: 'move', ...move });
  });

  it('turns the end of a round into a summary seen from the seat, until the next round', () => {
    const { match, socket } = playing(1);
    socket().receive(
      stateMessage(1, { results: [1], events: [roundEndedEvent] }),
    );
    expect(match.phase.value).toBe('round-end');
    expect(match.summary.value).toEqual({
      round: 1,
      outcome: 'won',
      points: [3, 1],
    });

    match.nextRound();
    expect(match.phase.value).toBe('playing');
    expect(match.summary.value).toBeNull();
  });

  it('follows the connection state of the opponent', () => {
    const { match, socket } = playing();
    expect(match.opponentConnected.value).toBeNull();
    socket().receive({ type: 'opponent', connected: true, returnMsLeft: null });
    expect(match.opponentConnected.value).toBe(true);
    socket().receive({
      type: 'opponent',
      connected: false,
      returnMsLeft: 40_000,
    });
    expect(match.opponentConnected.value).toBe(false);
  });

  it.each(endings)(
    'ends the match when %s',
    (_name, winner, reason, outcome) => {
      const { match, socket } = playing();
      socket().receive(
        stateMessage(0, { wins: [2, 1], events: [roundEndedEvent] }),
      );
      socket().receive({ type: 'ended', winner, reason });
      expect(match.phase.value).toBe('round-end');
      match.nextRound();
      expect(match.phase.value).toBe('over');
      expect(match.result.value).toEqual({ outcome, wins: [2, 1], reason });
    },
  );

  it('ends the match at once when no round summary is waiting', () => {
    const { match, socket } = playing();
    socket().receive({ type: 'ended', winner: 1, reason: 'forfeit' });
    expect(match.phase.value).toBe('over');
  });

  it.each(fatalErrors)(
    'stops on the server error %s, even when the server then closes',
    (code) => {
      const { match, socket } = setup();
      match.join(CODE);
      socket().open();
      socket().receive({ type: 'error', code });
      socket().drop();
      expect(match.phase.value).toBe('error');
      expect(match.error.value).toEqual({ code });
    },
  );

  it.each(transientErrors)(
    'shows the server error %s and lets the game continue',
    (code) => {
      const { match, socket } = playing();
      socket().receive({ type: 'error', code });
      expect(match.error.value).toEqual({ code });
      expect(match.phase.value).toBe('playing');
    },
  );

  it('stops retrying when a returning player is rate-limited', () => {
    vi.useFakeTimers();
    const { match, sockets } = disconnected();
    vi.advanceTimersByTime(1_000);
    sockets[1]?.open();
    sockets[1]?.receive({ type: 'error', code: 'rate-limited' });
    sockets[1]?.drop();
    vi.advanceTimersByTime(5_000);

    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'rate-limited' });
    expect(sockets).toHaveLength(2);
    vi.useRealTimers();
  });

  it('stops on a server message that fails validation', () => {
    const { match, socket } = playing();
    socket().receive({ type: 'cheat' });
    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'invalid-message' });
  });

  it.each([
    [12_000, 17_000],
    [null, null],
  ] as const)(
    'turns %s ms left into the clock end %s on the player clock',
    (moveMsLeft, expected) => {
      const { match, socket } = setup(() => 5_000);
      match.join(CODE);
      socket().open();
      socket().receive(roomMessage(0, 'playing'));
      socket().receive(stateMessage(0, { moveMsLeft }));
      expect(match.moveEndsAt.value).toBe(expected);
    },
  );

  it('reports a server that cannot be reached', () => {
    const { match, socket } = setup();
    match.create('2x2');
    socket().fail();
    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'unreachable' });
  });

  it('says why a connection is refused for opening too many', () => {
    const { match, socket } = setup();
    match.create('2x2');
    socket().open();
    socket().drop(RATE_LIMITED_CLOSE_CODE);
    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'rate-limited' });
  });

  it.each([
    ['waiting for a friend', true, () => waiting()],
    ['playing', true, () => playing()],
    ['still connecting', false, () => connecting()],
    ['over', false, () => over()],
    ['disconnected', false, () => disconnected()],
  ] as const)(
    'when leaving while %s, sends leave: %s',
    (_name, sendsLeave, prepare) => {
      const { match, socket } = prepare();
      match.leaveRoom();
      const types = socket()
        .sentMessages()
        .map((message) => (message as { type: string }).type);
      expect(types.includes('leave')).toBe(sendsLeave);
      expect(socket().closed).toBe(true);
      expect(match.phase.value).toBe('idle');
    },
  );

  it('closes the connection and goes back to the start when reset', () => {
    const { match, socket } = setup();
    match.create('2x2');
    socket().open();
    socket().receive(roomMessage(0));
    match.reset();
    expect(socket().closed).toBe(true);
    expect(match.phase.value).toBe('idle');
    expect(match.code.value).toBeNull();
  });
});

describe('reconnection', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const dropped = () => {
    const context = playing();
    context.socket().drop();
    return context;
  };

  const withSummary = () => {
    const context = playing();
    context.socket().receive(stateMessage(0, { events: [roundEndedEvent] }));
    context.socket().drop();
    return context;
  };

  it('keeps the match on screen and asks to rejoin after the connection drops', () => {
    const { match, sockets, urls } = dropped();
    expect(match.phase.value).toBe('playing');
    expect(match.reconnecting.value).toBe(true);
    vi.advanceTimersByTime(1_000);
    expect(urls[1]).toBe(`ws://localhost:8787/ws/${CODE}`);
    sockets[1]?.open();
    expect(sockets[1]?.sentMessages()).toEqual([
      { type: 'hello', token: TOKEN },
      { type: 'join', code: CODE },
    ]);
  });

  it('resumes with the current view once the server answers', () => {
    const { match, sockets } = dropped();
    vi.advanceTimersByTime(1_000);
    sockets[1]?.open();
    sockets[1]?.receive(roomMessage(0, 'playing'));
    sockets[1]?.receive(stateMessage(0, { results: [1], wins: [1, 0] }));
    expect(match.reconnecting.value).toBe(false);
    expect(match.view.value?.wins).toEqual([1, 0]);
  });

  it('keeps trying after a close that is not a takeover', () => {
    const { match, sockets } = playing();
    sockets[0]?.drop(1006);
    vi.advanceTimersByTime(1_000);
    expect(sockets).toHaveLength(2);
    expect(match.reconnecting.value).toBe(true);
  });

  it('keeps trying when a retry is refused for opening too many', () => {
    const { match, sockets } = dropped();
    vi.advanceTimersByTime(1_000);
    sockets[1]?.open();
    sockets[1]?.drop(RATE_LIMITED_CLOSE_CODE);
    vi.advanceTimersByTime(1_000);
    expect(sockets).toHaveLength(3);
    expect(match.reconnecting.value).toBe(true);
  });

  it('stops at once, without retrying, when another tab took the seat', () => {
    const { match, sockets } = playing();
    sockets[0]?.drop(REPLACED_CLOSE_CODE);
    vi.advanceTimersByTime(5_000);
    expect(sockets).toHaveLength(1);
    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'replaced' });
    expect(match.reconnecting.value).toBe(false);
  });

  it('keeps trying while the server stays down', () => {
    const { sockets } = dropped();
    vi.advanceTimersByTime(1_000);
    sockets[1]?.fail();
    vi.advanceTimersByTime(1_000);
    expect(sockets).toHaveLength(3);
  });

  it.each([
    ['a running match', dropped],
    ['a round summary', withSummary],
  ] as const)('gives up after 60 seconds, with %s', (_name, prepare) => {
    const { match, sockets } = prepare();
    for (let second = 0; second < 62; second++) {
      vi.advanceTimersByTime(1_000);
      sockets.at(-1)?.fail();
    }
    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'connection-lost' });
    expect(match.reconnecting.value).toBe(false);
  });

  it('gives up after 60 seconds even when a retry socket never answers or closes', () => {
    const { match, sockets } = dropped();
    vi.advanceTimersByTime(1_000);
    expect(sockets).toHaveLength(2);
    vi.advanceTimersByTime(60_000);
    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'connection-lost' });
    expect(match.reconnecting.value).toBe(false);
  });

  it('stops at once when the server refuses the seat', () => {
    const { match, sockets } = dropped();
    vi.advanceTimersByTime(1_000);
    sockets[1]?.open();
    sockets[1]?.receive({ type: 'error', code: 'unknown-room' });
    sockets[1]?.drop();
    vi.advanceTimersByTime(5_000);
    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'unknown-room' });
    expect(sockets).toHaveLength(2);
  });

  it('stops trying when the player leaves', () => {
    const { match, sockets } = dropped();
    match.leaveRoom();
    vi.advanceTimersByTime(5_000);
    expect(match.phase.value).toBe('idle');
    expect(match.reconnecting.value).toBe(false);
    expect(sockets).toHaveLength(1);
  });
});

describe('the opponent connection', () => {
  it.each([
    ['disconnects with 40 s left', false, 40_000, 45_000],
    ['is back', true, null, null],
  ] as const)(
    'when the opponent %s, they return by %s',
    (_name, connected, returnMsLeft, by) => {
      const { match, socket } = setup(() => 5_000);
      match.join(CODE);
      socket().open();
      socket().receive(roomMessage(0, 'playing'));
      socket().receive(stateMessage(0));
      socket().receive({ type: 'opponent', connected, returnMsLeft });
      expect(match.opponentReturnBy.value).toBe(by);
    },
  );
});

describe('the round gate', () => {
  const atSummary = (gate: typeof openGate | null) => {
    const context = setup(() => 5_000);
    context.match.join(CODE);
    context.socket().open();
    context.socket().receive(roomMessage(0, 'playing'));
    context
      .socket()
      .receive(
        stateMessage(0, { results: [1], events: [roundEndedEvent], gate }),
      );
    return context;
  };

  it.each([
    [openGate, 25_000],
    [null, null],
  ] as const)('with %j, the next round starts by %s', (gate, endsAt) => {
    const { match } = atSummary(gate);
    expect(match.gate.value).toEqual(gate);
    expect(match.gateEndsAt.value).toBe(endsAt);
  });

  it('says ready on "next round" and keeps the summary while the gate is open', () => {
    const { match, socket } = atSummary(openGate);
    match.nextRound();
    expect(socket().sentMessages().at(-1)).toEqual({ type: 'ready' });
    expect(match.phase.value).toBe('round-end');
  });

  it('closes the summary when the server closes the gate', () => {
    const { match, socket } = atSummary(openGate);
    match.nextRound();
    socket().receive(stateMessage(0, { results: [1] }));
    expect(match.phase.value).toBe('playing');
    expect(match.summary.value).toBeNull();
  });

  it('dismisses the summary of the last round on its own, without saying ready', () => {
    const { match, socket } = atSummary(null);
    match.nextRound();
    expect(match.summary.value).toBeNull();
    expect(socket().sentMessages()).not.toContainEqual({ type: 'ready' });
  });
});
