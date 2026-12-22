CREATE TABLE high_scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 16),
  score INTEGER NOT NULL CHECK(score BETWEEN 10 AND 999999990 AND score % 10 = 0),
  posted TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
--> statement-breakpoint
CREATE INDEX scoreboard_order ON high_scores(score DESC, id ASC);
