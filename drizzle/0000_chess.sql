CREATE TABLE players(name TEXT PRIMARY KEY COLLATE NOCASE, salt TEXT, hash TEXT, rating INTEGER DEFAULT 1200, played INTEGER DEFAULT 0, queued INTEGER DEFAULT 0);
--> statement-breakpoint
CREATE TABLE sessions(token TEXT PRIMARY KEY, name TEXT, expires INTEGER);
--> statement-breakpoint
CREATE TABLE games(id TEXT PRIMARY KEY, w TEXT, b TEXT, wr INTEGER, br INTEGER, moves TEXT DEFAULT '[]', wt INTEGER DEFAULT 600000, bt INTEGER DEFAULT 600000, stamp INTEGER, offer TEXT, result TEXT, reason TEXT, delta INTEGER, revision INTEGER DEFAULT 0, finish TEXT);
--> statement-breakpoint
CREATE INDEX white_games ON games(w,result);
--> statement-breakpoint
CREATE INDEX black_games ON games(b,result);
--> statement-breakpoint
CREATE TABLE attempts(ip TEXT PRIMARY KEY, stamp INTEGER, n INTEGER);
