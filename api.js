import { replay, outcome, timeout, elo } from "./rules.js";
const random = () => crypto.randomUUID();
const bytes = (s) => new TextEncoder().encode(s);
const hex = (buf) =>
  Array.from(new Uint8Array(buf), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
async function derive(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    bytes(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: bytes(salt),
        iterations: 100000,
      },
      key,
      256,
    ),
  );
}
export async function api(req, db) {
  const now = Date.now(),
    q = (sql, ...args) =>
      args.length ? db.prepare(sql).bind(...args) : db.prepare(sql);
  const send = (data, cookie) =>
    Response.json(
      { ...data, now },
      {
        headers: {
          "Cache-Control": "no-store",
          ...(cookie ? { "Set-Cookie": cookie } : {}),
        },
      },
    );
  const fail = (error) => send({ error });
  if (
    req.method !== "POST" ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail("Ungültige Anfrage");
  const raw = await req.text();
  if (raw.length > 1500) return fail("Anfrage zu groß");
  const { action, name, password, id, revision, move } = JSON.parse(raw);
  const sid =
    req.headers.get("cookie")?.match(/(?:^|; *)rochade=([a-f0-9-]+)/)?.[1] ||
    "";
  const cookie = (s, t) =>
    "rochade=" + s + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + t;
  if (action === "register" || action === "login") {
    if (typeof name !== "string" || !/^[a-zA-Z0-9_]{3,16}$/.test(name))
      return fail("Name mit 3–16 Zeichen aus A–Z, 0–9 oder _");
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    )
      return fail("Passwort mit 8–128 Zeichen wählen");
    const ip = req.headers.get("cf-connecting-ip") || "local";
    const limit = await q(
      "INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET n=CASE WHEN stamp<? THEN 1 ELSE n+1 END, stamp=CASE WHEN stamp<? THEN ? ELSE stamp END RETURNING n",
      ip,
      now,
      now - 60000,
      now - 60000,
      now,
    ).first();
    if (limit.n > 15)
      return fail("Zu viele Versuche. Bitte eine Minute warten.");
    let user = await q("SELECT * FROM players WHERE name=?", name).first();
    const salt = user?.salt || random(),
      hash = await derive(password, salt);
    if (action === "register") {
      user = await q(
        "INSERT OR IGNORE INTO players(name,salt,hash) VALUES(?,?,?) RETURNING name",
        name,
        salt,
        hash,
      ).first();
      if (!user) return fail("Dieser Name ist bereits vergeben.");
    } else if (!user || hash !== user.hash)
      return fail("Name oder Passwort falsch.");
    const token = random() + random();
    await db.batch([
      q("DELETE FROM sessions WHERE expires<? OR token=?", now, sid),
      q(
        "INSERT INTO sessions VALUES(?,?,?)",
        token,
        user.name,
        now + 2592000000,
      ),
    ]);
    return send({ ok: true }, cookie(token, 2592000));
  }
  if (action === "rank")
    return send({
      list: (
        await q(
          "SELECT name,rating,played FROM players WHERE played>0 ORDER BY rating DESC,played DESC LIMIT 50",
        ).all()
      ).results,
    });
  const u = await q(
    "SELECT p.name,rating,played,queued FROM sessions s JOIN players p ON p.name=s.name WHERE token=? AND expires>?",
    sid,
    now,
  ).first();
  if (!u) return send({ user: null });
  const me = u.name;
  if (action === "logout" || action === "cancel") {
    await q("UPDATE players SET queued=0 WHERE name=?", me).run();
    u.queued = 0;
    if (action === "logout") {
      await q("DELETE FROM sessions WHERE token=?", sid).run();
      return send({ user: null }, cookie("", 0));
    }
  }
  const active = "SELECT * FROM games WHERE (w=? OR b=?) AND result IS NULL";
  let g = await q(active, me, me).first();
  if (
    !g &&
    (action === "join" || (action === "poll" && u.queued > now - 15000))
  ) {
    const other = await q(
      "SELECT name FROM players WHERE queued>? AND name<>? ORDER BY abs(rating-?),queued LIMIT 1",
      now - 15000,
      me,
      u.rating,
    ).first();
    const tasks = [
      q(
        "UPDATE players SET queued=? WHERE name=? AND NOT EXISTS (" +
          active +
          ")",
        now,
        me,
        me,
        me,
      ),
    ];
    if (other) {
      const [w, b] = Math.random() < 0.5 ? [me, other.name] : [other.name, me];
      const gid = random();
      tasks.push(
        q(
          "INSERT INTO games(id,w,b,wr,br,stamp) SELECT ?,a.name,b.name,a.rating,b.rating,? FROM players a,players b WHERE a.name=? AND b.name=? AND a.queued>? AND b.queued>?",
          gid,
          now,
          w,
          b,
          now - 15000,
          now - 15000,
        ),
        q(
          "UPDATE players SET queued=0 WHERE name IN (?,?) AND EXISTS(SELECT 1 FROM games WHERE id=?)",
          w,
          b,
          gid,
        ),
      );
    }
    await db.batch(tasks);
    g = await q(active, me, me).first();
    u.queued = now;
  }
  if (!g && id)
    g = await q(
      "SELECT * FROM games WHERE id=? AND (w=? OR b=?)",
      id,
      me,
      me,
    ).first();
  if (g && !g.result) {
    const moves = JSON.parse(g.moves),
      turn = moves.length % 2 ? "b" : "w",
      color = g.w === me ? "w" : "b",
      opp = color === "w" ? "b" : "w",
      key = turn + "t";
    const remaining = g[key] - Math.max(0, now - g.stamp);
    let end,
      changed = false;
    if (remaining <= 0) {
      g[key] = 0;
      end = timeout(replay(moves));
    } else if (g.id === id && g.revision === revision) {
      if (action === "resign") end = [opp, "Aufgabe"];
      if (action === "draw") {
        if (g.offer === opp) end = ["d", "Remis vereinbart"];
        else {
          g.offer = color;
          changed = true;
        }
      }
      if (action === "decline") {
        g.offer = null;
        changed = true;
      }
      if (action === "move") {
        if (
          turn !== color ||
          typeof move !== "string" ||
          !/^([a-h][1-8]){2}[qrbn]?$/.test(move)
        )
          return fail("Ungültiger Zug");
        const c = replay(moves);
        try {
          c.move(move);
        } catch {
          return fail("Ungültiger Zug");
        }
        moves.push(move);
        g.moves = JSON.stringify(moves);
        g[key] = remaining;
        g.stamp = now;
        if (g.offer === opp) g.offer = null;
        end = outcome(c);
        changed = true;
      }
    }
    if (end || changed) {
      const tag = random(),
        delta = end ? elo(g.wr, g.br, end[0]) : null;
      const ops = [
        q(
          "UPDATE games SET wt=?,bt=?,stamp=?,moves=?,offer=?,result=?,reason=?,delta=?,finish=?,revision=revision+1 WHERE id=? AND revision=? AND result IS NULL",
          g.wt,
          g.bt,
          g.stamp,
          g.moves,
          g.offer,
          end?.[0] ?? null,
          end?.[1] ?? null,
          delta,
          tag,
          g.id,
          g.revision,
        ),
      ];
      if (end)
        ops.push(
          q(
            "UPDATE players SET rating=rating+CASE WHEN name=? THEN ? ELSE -? END,played=played+1 WHERE name IN (?,?) AND EXISTS(SELECT 1 FROM games WHERE id=? AND finish=?)",
            g.w,
            delta,
            delta,
            g.w,
            g.b,
            g.id,
            tag,
          ),
        );
      await db.batch(ops);
      g = await q("SELECT * FROM games WHERE id=?", g.id).first();
      Object.assign(
        u,
        await q("SELECT rating,played FROM players WHERE name=?", me).first(),
      );
    }
  }
  if (g) {
    g.moves = JSON.parse(g.moves);
    delete g.finish;
  }
  return send({ user: u, searching: !g && u.queued > now - 15000, game: g });
}
