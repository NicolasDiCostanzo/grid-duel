CREATE TABLE games (
  seed TEXT PRIMARY KEY,
  board_size TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  moves TEXT NOT NULL,
  winner INTEGER NOT NULL,
  reason TEXT NOT NULL,
  forfeit_cause TEXT,
  auto_moves TEXT NOT NULL,
  ended_on TEXT NOT NULL
);
