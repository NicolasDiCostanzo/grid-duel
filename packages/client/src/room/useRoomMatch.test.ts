import { describe, expect, it } from 'vitest';
import {
  CODE,
  SERVER,
  TOKEN,
  endings,
  fatalErrors,
  roomMessage,
  roundEndedEvent,
  stateMessage,
  transientErrors,
} from '../../test/fixtures/roomMatch';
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
  return { match, urls, socket };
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
    socket().receive({ type: 'opponent', connected: true });
    expect(match.opponentConnected.value).toBe(true);
    socket().receive({ type: 'opponent', connected: false });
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

  it('stops on a server message that fails validation', () => {
    const { match, socket } = playing();
    socket().receive({ type: 'cheat' });
    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'invalid-message' });
  });

  it('reports a connection that closes during the match', () => {
    const { match, socket } = playing();
    socket().drop();
    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'connection-lost' });
  });

  it('reports a lost connection even while the round summary is showing', () => {
    const { match, socket } = playing();
    socket().receive(stateMessage(0, { events: [roundEndedEvent] }));
    expect(match.phase.value).toBe('round-end');
    socket().drop();
    expect(match.phase.value).toBe('error');
    expect(match.error.value).toEqual({ code: 'connection-lost' });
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
