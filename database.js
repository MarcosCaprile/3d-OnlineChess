import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
export function database(path = ":memory:") {
  const db = new DatabaseSync(path);
  if (!db.prepare("SELECT name FROM sqlite_master WHERE name='players'").get())
    db.exec(readFileSync("drizzle/0000_chess.sql", "utf8"));
  if (!db.prepare("SELECT name FROM sqlite_master WHERE name='messages'").get())
    db.exec(readFileSync("drizzle/0001_modes.sql", "utf8"));
  if (
    !db
      .prepare(
        "SELECT name FROM sqlite_master WHERE name='spectator_reactions'",
      )
      .get()
  )
    db.exec(readFileSync("drizzle/0002_spectator_reactions.sql", "utf8"));
  return {
    prepare(sql) {
      const stmt = db.prepare(sql);
      let args = [];
      return {
        bind(...values) {
          args = values;
          return this;
        },
        first: () => stmt.get(...args),
        all: () => ({ results: stmt.all(...args) }),
        run: () => stmt.run(...args),
      };
    },
    batch(ops) {
      db.exec("BEGIN");
      try {
        const results = ops.map((op) => op.run());
        db.exec("COMMIT");
        return results;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    db,
  };
}
