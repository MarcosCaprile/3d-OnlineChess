import { formats, skins, spectatorReactions } from "./settings.js";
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
  const {
    action,
    name,
    password,
    id,
    revision,
    move,
    format = "rapid",
    skin = 0,
    invite,
    body,
    reaction,
    visitor,
  } = JSON.parse(raw);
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

  if (
    typeof format !== "string" ||
    !Object.hasOwn(formats, format) ||
    !Number.isInteger(skin) ||
    !skins[skin]
  )
    return fail("Ungültige Spielauswahl");
  const prefix = (f) => (f === "rapid" ? "" : f + "_");
  if (action === "rank") {
    const col = prefix(format);
    return send({
      list: (
        await q(
          "SELECT name," +
            col +
            "rating AS rating," +
            col +
            "played AS played FROM players WHERE " +
            col +
            "played>0 ORDER BY rating DESC,played DESC LIMIT 50",
        ).all()
      ).results,
    });
  }
  if (action === "liveGames") {
    const { results } = await q(
      "SELECT id,w,b,format,wr,br,ws,bs FROM games WHERE rated=1 AND result IS NULL " +
        "AND (format='unlimited' OR stamp + CASE WHEN json_array_length(moves)%2=0 THEN wt ELSE bt END > ?) " +
        "ORDER BY stamp DESC,id",
      now,
    ).all();
    return send({ list: results });
  }
  if (action === "spectatorReaction") {
    if (
      typeof id !== "string" ||
      !/^[0-9a-f-]{36}$/.test(id) ||
      typeof visitor !== "string" ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(visitor) ||
      typeof reaction !== "string" ||
      !Object.hasOwn(spectatorReactions, reaction)
    )
      return fail("Ungültige Reaktion.");
    const [, inserted] = await db.batch([
      q("DELETE FROM spectator_reactions WHERE stamp<=?", now - 12000),
      q(
        "INSERT INTO spectator_reactions(game,visitor,reaction,stamp) " +
          "SELECT id,?,?,? FROM games WHERE id=? AND rated=1 AND result IS NULL " +
          "AND (format='unlimited' OR stamp + CASE WHEN json_array_length(moves)%2=0 THEN wt ELSE bt END > ?) " +
          "AND NOT EXISTS (SELECT 1 FROM spectator_reactions WHERE game=games.id AND visitor=? AND stamp>?) " +
          "AND (SELECT count(*) FROM spectator_reactions WHERE game=games.id AND stamp>?) < 12",
        visitor,
        reaction,
        now,
        id,
        now,
        visitor,
        now - 1700,
        now - 8000,
      ),
    ]);
    return send({
      accepted: Boolean(inserted.meta?.changes ?? inserted.changes),
    });
  }
  if (action === "watchGame") {
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id))
      return fail("Partie nicht verfügbar.");
    const game = await q(
      "SELECT id,w,b,format,wr,br,ws,bs,wt,bt,stamp,moves,result,reason,revision FROM games WHERE id=? AND rated=1",
      id,
    ).first();
    if (!game) return fail("Partie nicht verfügbar.");
    game.moves = JSON.parse(game.moves);
    const clock = game.moves.length % 2 ? "bt" : "wt";
    if (
      !game.result &&
      game.format !== "unlimited" &&
      game.stamp + game[clock] <= now
    ) {
      [game.result, game.reason] = timeout(replay(game.moves));
      game[clock] = 0;
    }
    const { results: reactions } = await q(
      "SELECT seq,reaction FROM spectator_reactions WHERE game=? AND stamp>? ORDER BY seq",
      id,
      now - 8000,
    ).all();
    return send({ game, reactions });
  }
  if (action === "preview") {
    const host =
      typeof invite === "string" &&
      (await q(
        "SELECT name,format FROM players WHERE invite=? AND expiry>?",
        invite,
        now,
      ).first());
    return host
      ? send({ host })
      : fail("Einladung abgelaufen oder bereits verwendet.");
  }
  const u = await q(
    "SELECT p.* FROM sessions s JOIN players p ON p.name=s.name WHERE token=? AND expires>?",
    sid,
    now,
  ).first();
  if (!u) return send({ user: null });
  const me = u.name;
  const active = "SELECT * FROM games WHERE (w=? OR b=?) AND result IS NULL";
  if (action === "logout" || action === "cancel") {
    await q("UPDATE players SET queued=0,invite=NULL WHERE name=?", me).run();
    u.queued = 0;
    u.invite = null;
    if (action === "logout") {
      await q("DELETE FROM sessions WHERE token=?", sid).run();
      return send({ user: null }, cookie("", 0));
    }
  }
  let g = await q(active, me, me).first();
  if (!g && action === "invite") {
    const code = random();
    await q(
      "UPDATE players SET queued=0,format=?,skin=?,invite=?,expiry=? WHERE name=? AND NOT EXISTS (" +
        active +
        ")",
      format,
      skin,
      code,
      now + 1800000,
      me,
      me,
      me,
    ).run();
    Object.assign(u, await q("SELECT * FROM players WHERE name=?", me).first());
  }
  const direct = action === "acceptInvite";
  if (
    !g &&
    (direct ||
      action === "join" ||
      (action === "poll" && u.queued > now - 15000))
  ) {
    let f = action === "poll" ? u.format : format;
    let other;
    if (direct) {
      if (typeof invite !== "string") return fail("Einladung fehlt.");
      other = await q(
        "SELECT name,format FROM players WHERE invite=? AND expiry>?",
        invite,
        now,
      ).first();
      if (!other) return fail("Diese Einladung ist nicht mehr gültig.");
      if (other.name === me)
        return fail("Öffne diesen Link mit einem anderen Konto.");
      f = other.format;
    }
    const col = prefix(f),
      ms = formats[f].time;
    if (!direct)
      other = await q(
        "SELECT name FROM players WHERE queued>? AND name<>? AND format=? ORDER BY abs(" +
          col +
          "rating-?),queued LIMIT 1",
        now - 15000,
        me,
        f,
        u[col + "rating"],
      ).first();
    const tasks = [];
    if (!direct)
      tasks.push(
        action === "poll"
          ? q(
              "UPDATE players SET queued=? WHERE name=? AND queued=? AND format=?",
              now,
              me,
              u.queued,
              f,
            )
          : q(
              "UPDATE players SET queued=?,invite=NULL,format=?,skin=? WHERE name=? AND NOT EXISTS (" +
                active +
                ")",
              now,
              f,
              skin,
              me,
              me,
              me,
            ),
      );
    if (other) {
      const [w, b] = Math.random() < 0.5 ? [me, other.name] : [other.name, me];
      const gid = random();
      const guard = direct
        ? "EXISTS (SELECT 1 FROM players WHERE name=? AND invite=? AND expiry>?) AND NOT EXISTS (" +
          active +
          ") AND NOT EXISTS (" +
          active +
          ")"
        : "a.queued>? AND b.queued>? AND a.format=? AND b.format=?";
      const args = direct
        ? [other.name, invite, now, w, w, b, b]
        : [now - 15000, now - 15000, f, f];
      tasks.push(
        q(
          "INSERT INTO games(id,w,b,wr,br,stamp,wt,bt,format,rated,ws,bs) SELECT ?,a.name,b.name,a." +
            col +
            "rating,b." +
            col +
            "rating,?,?,?,?,?,CASE WHEN a.name=? THEN ? ELSE a.skin END,CASE WHEN b.name=? THEN ? ELSE b.skin END FROM players a,players b WHERE a.name=? AND b.name=? AND " +
            guard,
          gid,
          now,
          ms,
          ms,
          f,
          direct ? 0 : 1,
          direct ? me : "",
          skin,
          direct ? me : "",
          skin,
          w,
          b,
          ...args,
        ),
        q(
          "UPDATE players SET queued=0,invite=NULL WHERE name IN (?,?) AND EXISTS(SELECT 1 FROM games WHERE id=?)",
          w,
          b,
          gid,
        ),
      );
    }
    await db.batch(tasks);
    g = await q(active, me, me).first();
    if (direct && !g) return fail("Die Einladung ist nicht mehr verfügbar.");
    if (!g)
      Object.assign(
        u,
        await q("SELECT * FROM players WHERE name=?", me).first(),
      );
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
    if (g.format !== "unlimited" && remaining <= 0) {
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
        if (g.format !== "unlimited") g[key] = remaining;
        g.stamp = now;
        if (g.offer === opp) g.offer = null;
        end = outcome(c);
        changed = true;
      }
    }
    if (end || changed) {
      const tag = random(),
        delta = end && g.rated ? elo(g.wr, g.br, end[0]) : null;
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
      const col = prefix(g.format);
      if (end) ops.push(q("DELETE FROM messages WHERE game=?", g.id));
      if (end && g.rated)
        ops.push(
          q(
            "UPDATE players SET " +
              col +
              "rating=" +
              col +
              "rating+CASE WHEN name=? THEN ? ELSE -? END," +
              col +
              "played=" +
              col +
              "played+1 WHERE name IN (?,?) AND EXISTS(SELECT 1 FROM games WHERE id=? AND finish=?)",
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
        await q("SELECT * FROM players WHERE name=?", me).first(),
      );
    }
  }

  if (g) {
    g.moves = JSON.parse(g.moves);
    delete g.finish;
    if (!g.result) {
      if (action === "chat" && g.id === id) {
        if (typeof body !== "string" || !body.trim() || body.length > 200)
          return fail("Bitte 1 bis 200 Zeichen eingeben.");
        const sent = await q(
          "INSERT INTO messages(game,sender,body,stamp) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM games WHERE id=? AND result IS NULL) AND NOT EXISTS(SELECT 1 FROM messages WHERE game=? AND sender=? AND stamp>?) RETURNING seq",
          g.id,
          me,
          body.trim(),
          now,
          g.id,
          g.id,
          me,
          now - 900,
        ).first();
        if (!sent) return fail("Bitte kurz warten.");
        await q(
          "DELETE FROM messages WHERE game=? AND seq < ?",
          g.id,
          sent.seq - 100,
        ).run();
      }
      g.chat = (
        await q(
          "SELECT seq,sender,body FROM messages WHERE game=? ORDER BY seq DESC LIMIT 50",
          g.id,
        ).all()
      ).results.reverse();
    }
  }
  const ratings = Object.fromEntries(
    Object.keys(formats).map((f) => [
      f,
      { rating: u[prefix(f) + "rating"], played: u[prefix(f) + "played"] },
    ]),
  );
  return send({
    user: { name: me, rating: u.rating, played: u.played, ratings },
    searching: !g && u.queued > now - 15000,
    format: u.format,
    invitation: !g && u.expiry > now ? u.invite : null,
    game: g,
  });
}
