import type { BoardSize, GameView, Move } from '@game/engine';
import {
  parseServerMessage,
  type ErrorCode,
  type ServerMessage,
} from '@game/protocol';
import { computed, shallowRef } from 'vue';
import { orient, roundSummary, type RoundSummary } from '../match/summary';
import type { MatchResult } from '../solo/useSoloMatch';
import { webSocketUrl } from './links';

export type RoomSocket = {
  send(data: string): void;
  close(): void;
  addEventListener(
    type: 'open' | 'message' | 'close' | 'error',
    listener: (event: { data?: unknown }) => void,
  ): void;
};

export type RoomError = {
  code: ErrorCode | 'invalid-message' | 'connection-lost' | 'unreachable';
};

export type RoomResult = MatchResult & { reason: 'result' | 'forfeit' };

export type RoomMatchOptions = {
  serverUrl: string;
  token: string;
  createSocket?: (url: string) => RoomSocket;
  now?: () => number;
};

type Connection = 'idle' | 'connecting' | 'waiting' | 'playing' | 'error';

const TRANSIENT_ERRORS: readonly ErrorCode[] = [
  'illegal-move',
  'not-your-turn',
];

export function useRoomMatch(options: RoomMatchOptions) {
  const {
    serverUrl,
    token,
    createSocket = (url) => new WebSocket(url),
    now = Date.now,
  } = options;

  const connection = shallowRef<Connection>('idle');
  const code = shallowRef<string | null>(null);
  const seat = shallowRef<0 | 1 | null>(null);
  const view = shallowRef<GameView | null>(null);
  const opponentConnected = shallowRef<boolean | null>(null);
  const moveEndsAt = shallowRef<number | null>(null);
  const summary = shallowRef<RoundSummary | null>(null);
  const result = shallowRef<RoomResult | null>(null);
  const error = shallowRef<RoomError | null>(null);
  let socket: RoomSocket | null = null;

  const phase = computed(() => {
    if (result.value !== null && summary.value === null) return 'over';
    if (connection.value === 'error') return 'error';
    if (summary.value !== null) return 'round-end';
    return connection.value;
  });

  function fail(failure: RoomError): void {
    connection.value = 'error';
    error.value = failure;
    socket?.close();
  }

  function handle(message: ServerMessage): void {
    switch (message.type) {
      case 'room':
        code.value = message.code;
        seat.value = message.seat;
        if (message.status === 'waiting' || message.status === 'playing') {
          connection.value = message.status;
        }
        break;
      case 'state': {
        view.value = message.view;
        moveEndsAt.value =
          message.moveMsLeft === null ? null : now() + message.moveMsLeft;
        error.value = null;
        connection.value = 'playing';
        const ended = message.events.find(
          (event) => event.type === 'round-ended',
        );
        if (ended?.type === 'round-ended') {
          summary.value = roundSummary(
            ended,
            message.view.player,
            message.view.results.length,
          );
        }
        break;
      }
      case 'opponent':
        opponentConnected.value = message.connected;
        break;
      case 'ended':
        if (view.value === null) {
          fail({ code: 'invalid-message' });
          break;
        }
        result.value = {
          outcome: message.winner === view.value.player ? 'won' : 'lost',
          wins: orient(view.value.wins, view.value.player),
          reason: message.reason,
        };
        break;
      case 'error':
        error.value = { code: message.code };
        if (!TRANSIENT_ERRORS.includes(message.code)) {
          connection.value = 'error';
        }
        break;
    }
  }

  function connect(path: string, first: object): void {
    reset();
    const mine = createSocket(webSocketUrl(serverUrl, path));
    socket = mine;
    connection.value = 'connecting';
    let opened = false;
    const current = () => socket === mine && connection.value !== 'error';

    mine.addEventListener('open', () => {
      opened = true;
      mine.send(JSON.stringify({ type: 'hello', token }));
      mine.send(JSON.stringify(first));
    });
    mine.addEventListener('message', (event) => {
      if (!current()) return;
      const parsed = parseServerMessage(
        typeof event.data === 'string' ? event.data : '',
      );
      if (parsed.ok) {
        handle(parsed.message);
      } else {
        fail({ code: 'invalid-message' });
      }
    });
    mine.addEventListener('close', () => {
      if (current() && result.value === null) {
        fail({ code: opened ? 'connection-lost' : 'unreachable' });
      }
    });
  }

  function reset(): void {
    const old = socket;
    socket = null;
    old?.close();
    connection.value = 'idle';
    code.value = null;
    seat.value = null;
    view.value = null;
    opponentConnected.value = null;
    moveEndsAt.value = null;
    summary.value = null;
    result.value = null;
    error.value = null;
  }

  function leaveRoom(): void {
    if (
      socket !== null &&
      seat.value !== null &&
      result.value === null &&
      connection.value !== 'error'
    ) {
      socket.send(JSON.stringify({ type: 'leave' }));
    }
    reset();
  }

  function play(move: Move): void {
    if (socket === null || phase.value !== 'playing') {
      throw new Error('The match is not running');
    }
    socket.send(
      JSON.stringify({ type: 'move', pieceId: move.pieceId, cell: move.cell }),
    );
  }

  function nextRound(): void {
    if (summary.value === null) {
      throw new Error('The round is not over');
    }
    summary.value = null;
  }

  return {
    phase,
    code,
    seat,
    view,
    opponentConnected,
    moveEndsAt,
    summary,
    result,
    error,
    create: (boardSize: BoardSize) =>
      connect('/ws/new', { type: 'create', boardSize }),
    join: (roomCode: string) =>
      connect(`/ws/${roomCode}`, { type: 'join', code: roomCode }),
    play,
    nextRound,
    leaveRoom,
    reset,
  };
}
