ALTER TABLE players ADD COLUMN format TEXT NOT NULL DEFAULT 'rapid';
--> statement-breakpoint
ALTER TABLE players ADD COLUMN skin INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN invite TEXT;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN expiry INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE games ADD COLUMN format TEXT NOT NULL DEFAULT 'rapid';
--> statement-breakpoint
ALTER TABLE games ADD COLUMN rated INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE games ADD COLUMN ws INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE games ADD COLUMN bs INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN bullet_rating INTEGER NOT NULL DEFAULT 1200;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN bullet_played INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN blitz_rating INTEGER NOT NULL DEFAULT 1200;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN blitz_played INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN unlimited_rating INTEGER NOT NULL DEFAULT 1200;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN unlimited_played INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE UNIQUE INDEX invitation ON players(invite);
--> statement-breakpoint
CREATE TABLE messages(seq INTEGER PRIMARY KEY, game TEXT NOT NULL, sender TEXT NOT NULL, body TEXT NOT NULL, stamp INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX chat ON messages(game,seq);
