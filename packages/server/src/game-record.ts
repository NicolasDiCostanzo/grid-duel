import { replay, type PlayerId } from '@game/engine';
import type { ForfeitCause, roomRecord } from './room-logic';
import type { StoredRoom } from './room-storage';

export type StoredGame = ReturnType<typeof roomRecord> & {
  winner: PlayerId;
  reason: 'result' | 'forfeit';
  forfeitCause: ForfeitCause | null;
  autoMoves: readonly number[];
  endedOn: string;
};

// Takes the stored form, so a room of another engine version can be recorded without a replay.
export function gameRecord(room: StoredRoom): StoredGame {
  if (room.outcome === null || room.endedAt === null) {
    throw new Error('Only an ended room has a game record');
  }
  return {
    seed: room.seed,
    boardSize: room.boardSize,
    moves: room.moves,
    engineVersion: room.engineVersion,
    ...room.outcome,
    forfeitCause: room.forfeitCause,
    autoMoves: room.autoMoves,
    endedOn: new Date(room.endedAt).toISOString().slice(0, 10),
  };
}

// A forfeited game stops unfinished, so 'moves-only' leaves its winner and cause unverified.
export type Verdict = 'confirmed' | 'moves-only' | 'rejected';

export function verifyRecord(
  record: StoredGame,
  runningVersion: string,
): Verdict {
  if (record.engineVersion !== runningVersion) {
    throw new Error(
      `Cannot replay engine version ${record.engineVersion} with engine version ${runningVersion}`,
    );
  }
  const { winner } = replay(record).state;
  if (record.reason === 'result') {
    return winner === record.winner ? 'confirmed' : 'rejected';
  }
  return winner === null ? 'moves-only' : 'rejected';
}
