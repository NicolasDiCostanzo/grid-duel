import { replay, type RecordedMove } from '@game/engine';
import type { Room } from './room-logic';

export type StoredRoom = Omit<Room, 'game' | 'connected'> & {
  moves: readonly RecordedMove[];
  clockMoves: number;
};

export const snapshot = (room: Room): StoredRoom => {
  const { game, connected, ...rest } = room;
  void connected;
  const moves = game?.moves ?? [];
  return { ...rest, moves, clockMoves: moves.length };
};

const STORED_DEFAULTS = {
  moveDeadline: null,
  timeouts: [0, 0],
  autoMoves: [],
  disconnectDeadlines: [null, null],
  gate: null,
  forfeitCause: null,
  endedAt: null,
} as const;

export function restoreRoom(stored: StoredRoom, runningVersion: string): Room {
  const { moves, clockMoves, ...rest } = stored;
  const stale = clockMoves !== moves.length;
  const base = {
    ...STORED_DEFAULTS,
    ...rest,
    ...(stale && { moveDeadline: null, gate: null, timeouts: [0, 0] as const }),
    connected: [false, false] as const,
  };
  if (stored.engineVersion !== runningVersion) {
    return { ...base, status: 'closed', game: null };
  }
  const started = stored.status === 'playing' || stored.status === 'ended';
  const game = started
    ? replay({ seed: stored.seed, boardSize: stored.boardSize, moves }).state
    : null;
  return { ...base, game };
}
