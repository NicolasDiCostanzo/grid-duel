import type { StoredGame } from './game-record';

// The seed is unique to a match, so writing the same record twice is harmless.
const INSERT = `INSERT INTO games
  (seed, board_size, engine_version, moves, winner, reason, forfeit_cause, auto_moves, ended_on)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (seed) DO NOTHING`;

export async function storeGame(
  db: D1Database,
  game: StoredGame,
): Promise<void> {
  await db
    .prepare(INSERT)
    .bind(
      game.seed,
      game.boardSize,
      game.engineVersion,
      JSON.stringify(game.moves),
      game.winner,
      game.reason,
      game.forfeitCause,
      JSON.stringify(game.autoMoves),
      game.endedOn,
    )
    .run();
}
