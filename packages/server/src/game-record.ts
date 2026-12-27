import { replay, type PlayerId } from '@game/engine';
import { roomRecord, type ForfeitCause, type Room } from './room-logic';

export type StoredGame = ReturnType<typeof roomRecord> & {
  winner: PlayerId;
  reason: 'result' | 'forfeit';
  forfeitCause: ForfeitCause | null;
  autoMoves: readonly number[];
  endedOn: string;
};

export function gameRecord(room: Room, endedAt: number): StoredGame {
  if (room.outcome === null) {
    throw new Error('Only an ended room has a game record');
  }
  return {
    ...roomRecord(room),
    ...room.outcome,
    forfeitCause: room.forfeitCause,
    autoMoves: room.autoMoves,
    endedOn: new Date(endedAt).toISOString().slice(0, 10),
  };
}

// A forfeited game stops unfinished, so replay cannot confirm its winner.
export function verifyRecord(
  record: StoredGame,
  runningVersion: string,
): boolean {
  if (record.engineVersion !== runningVersion) {
    throw new Error(
      `Cannot replay engine version ${record.engineVersion} with engine version ${runningVersion}`,
    );
  }
  const { winner } = replay(record).state;
  return winner === (record.reason === 'result' ? record.winner : null);
}
