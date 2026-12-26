import type { BoardSize, GameView, Move } from '@game/engine';
import {
  parseServerMessage,
  RATE_LIMITED_CLOSE_CODE,
  REPLACED_CLOSE_CODE,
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
    listener: (event: { data?: unknown; code?: number }) => void,
  ): void;
};

export type RoomError = {
  code:
    | ErrorCode
    | 'invalid-message'
    | 'connection-lost'
    | 'unreachable'
    | 'replaced';
};

export type RoomResult = MatchResult & { reason: 'result' | 'forfeit' };

export type RoomMatchOptions = {
  serverUrl: string;
  token: string;
  createSocket?: (url: string) => RoomSocket;
  now?: () => number;
};

type Connection = 'idle' | 'connecting' | 'waiting' | 'playing' | 'error';

const RETRY_MS = 1000;
const RECONNECT_LIMIT_MS = 60_000;

const TRANSIENT_ERRORS: readonly ErrorCode[] = [
  'illegal-move',
  'not-your-turn',
  'round-pending',
  'rate-limited',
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
  const gate =
    shallowRef<Extract<ServerMessage, { type: 'state' }>['gate']>(null);
  const gateEndsAt = shallowRef<number | null>(null);
  const opponentReturnBy = shallowRef<number | null>(null);
  const reconnecting = shallowRef(false);
  const summary = shallowRef<RoundSummary | null>(null);
  const result = shallowRef<RoomResult | null>(null);
  const error = shallowRef<RoomError | null>(null);
  let socket: RoomSocket | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let giveUpTimer: ReturnType<typeof setTimeout> | undefined;

  const phase = computed(() => {
    if (result.value !== null && summary.value === null) return 'over';
    if (connection.value === 'error') return 'error';
    if (summary.value !== null) return 'round-end';
    return connection.value;
  });

  function stopRetrying(): void {
    clearTimeout(retryTimer);
    clearTimeout(giveUpTimer);
    giveUpTimer = undefined;
    reconnecting.value = false;
  }

  function fail(failure: RoomError): void {
    stopRetrying();
    connection.value = 'error';
    error.value = failure;
    socket?.close();
  }

  function handle(message: ServerMessage, returning: boolean): void {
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
        gate.value = message.gate;
        gateEndsAt.value =
          message.gate === null ? null : now() + message.gate.msLeft;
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
        } else if (message.gate === null) {
          summary.value = null;
        }
        break;
      }
      case 'opponent':
        opponentConnected.value = message.connected;
        opponentReturnBy.value =
          message.returnMsLeft === null ? null : now() + message.returnMsLeft;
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
        if (
          returning ||
          seat.value === null ||
          !TRANSIENT_ERRORS.includes(message.code)
        ) {
          connection.value = 'error';
        }
        break;
    }
  }

  function lose(): void {
    giveUpTimer ??= setTimeout(
      () => fail({ code: 'connection-lost' }),
      RECONNECT_LIMIT_MS,
    );
    reconnecting.value = true;
    retryTimer = setTimeout(retry, RETRY_MS);
  }

  function retry(): void {
    open(`/ws/${code.value}`, { type: 'join', code: code.value });
  }

  function open(path: string, first: object): void {
    const mine = createSocket(webSocketUrl(serverUrl, path));
    socket = mine;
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
        const returning = reconnecting.value;
        stopRetrying();
        handle(parsed.message, returning);
      } else {
        fail({ code: 'invalid-message' });
      }
    });
    mine.addEventListener('close', (event) => {
      if (!current() || result.value !== null) return;
      if (event.code === REPLACED_CLOSE_CODE) {
        fail({ code: 'replaced' });
      } else if (code.value !== null) {
        lose();
      } else if (event.code === RATE_LIMITED_CLOSE_CODE) {
        fail({ code: 'rate-limited' });
      } else {
        fail({ code: opened ? 'connection-lost' : 'unreachable' });
      }
    });
  }

  function connect(path: string, first: object): void {
    reset();
    connection.value = 'connecting';
    open(path, first);
  }

  function reset(): void {
    stopRetrying();
    const old = socket;
    socket = null;
    old?.close();
    connection.value = 'idle';
    code.value = null;
    seat.value = null;
    view.value = null;
    opponentConnected.value = null;
    moveEndsAt.value = null;
    gate.value = null;
    gateEndsAt.value = null;
    opponentReturnBy.value = null;
    summary.value = null;
    result.value = null;
    error.value = null;
  }

  function leaveRoom(): void {
    if (
      socket !== null &&
      seat.value !== null &&
      result.value === null &&
      !reconnecting.value &&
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
    if (gate.value === null) {
      summary.value = null;
    } else {
      socket?.send(JSON.stringify({ type: 'ready' }));
    }
  }

  return {
    phase,
    code,
    seat,
    view,
    opponentConnected,
    moveEndsAt,
    gate,
    gateEndsAt,
    opponentReturnBy,
    reconnecting,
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
