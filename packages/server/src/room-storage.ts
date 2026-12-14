import { replay, type RecordedMove } from '@game/engine';
import type { Room } from './room-logic';

export type StoredRoom = Omit<Room, 'game' | 'connected'> & {
  moves: readonly RecordedMove[];
};

export const snapshot = (room: Room): StoredRoom => {
  const { game, connected, ...rest } = room;
  void connected;
  return { ...rest, moves: game?.moves ?? [] };
};

const CLOCK_DEFAULTS = {
  moveDeadline: null,
  timeouts: [0, 0],
  autoMoves: [],
  disconnectDeadlines: [null, null],
  gate: null,
} as const;

export function restoreRoom(stored: StoredRoom, runningVersion: string): Room {
  const { moves, ...rest } = stored;
  const base = {
    ...CLOCK_DEFAULTS,
    ...rest,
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
