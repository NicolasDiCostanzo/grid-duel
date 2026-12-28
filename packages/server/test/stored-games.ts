import type { StoredGame } from '../src/game-record';

type GameRow = {
  seed: string;
  board_size: StoredGame['boardSize'];
  engine_version: string;
  moves: string;
  winner: StoredGame['winner'];
  reason: StoredGame['reason'];
  forfeit_cause: StoredGame['forfeitCause'];
  auto_moves: string;
  ended_on: string;
};

export const toStoredGame = (row: unknown): StoredGame => {
  const game = row as GameRow;
  return {
    seed: game.seed,
    boardSize: game.board_size,
    engineVersion: game.engine_version,
    moves: JSON.parse(game.moves),
    winner: game.winner,
    reason: game.reason,
    forfeitCause: game.forfeit_cause,
    autoMoves: JSON.parse(game.auto_moves),
    endedOn: game.ended_on,
  };
};
