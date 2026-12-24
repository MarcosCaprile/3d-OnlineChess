CREATE TABLE spectator_reactions (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  game TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  visitor TEXT NOT NULL,
  reaction TEXT NOT NULL,
  stamp INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX spectator_reactions_game_time ON spectator_reactions(game, stamp);
--> statement-breakpoint
CREATE INDEX spectator_reactions_expiry ON spectator_reactions(stamp);
