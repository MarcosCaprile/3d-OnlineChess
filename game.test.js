import test from "node:test";
import assert from "node:assert/strict";
import { api } from "./api.js";
import { database } from "./database.js";
import { outcome, replay, elo, timeout } from "./rules.js";
test("rules", () => {
  assert.equal(elo(1200, 1200, "w"), 16);
  assert.equal(
    outcome(replay("Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8".split(" ")))[0],
    "d",
  );
  assert.equal(
    replay("e4 e5 Nf3 Nc6 Bc4 Bc5 e1g1".split(" ")).get("f1").type,
    "r",
  );
  assert.equal(replay("e4 a6 e5 d5 e5d6".split(" ")).get("d5"), undefined);
  assert.equal(
    replay("a4 h5 a5 h4 a6 h3 axb7 hxg2 b7a8n".split(" ")).get("a8").type,
    "n",
  );
});
test("paired accounts, validation, concurrency, timeout, login, draws", async () => {
  const db = database(),
    password = "test12345";
  function client(name) {
    let cookie = "";
    return async (action, g = {}, move) => {
      const r = await api(
        new Request("https://test/api", {
          method: "POST",
          headers: { cookie, "content-type": "application/json" },
          body: JSON.stringify({
            name,
            password,
            action,
            id: g.id,
            revision: g.revision,
            move,
          }),
        }),
        db,
      );
      cookie = r.headers.get("set-cookie")?.split(";")[0] ?? cookie;
      return r.json();
    };
  }
  const a = client("Alpha"),
    b = client("Bravo");
  for (const user of [a, b]) assert.ok((await user("register")).ok);
  assert.ok((await a("join")).searching);
  let g = (await b("join")).game;
  const [w, k] = g.w === "Alpha" ? [a, b] : [b, a];
  assert.ok((await k("move", g, "e7e5")).error);
  assert.ok((await w("move", g, "e2e5")).error);
  for (const move of ["f2f3", "e7e5", "g2g4"])
    g = (await (g.moves.length % 2 ? k : w)("move", g, move)).game;
  await Promise.all([k("move", g, "d8h4"), k("move", g, "d8h4")]);
  assert.equal((await w("poll", g)).game.result, "b");
  assert.equal((await k("poll")).user.rating, 1216);
  await w("logout");
  assert.equal((await w("poll")).user, null);
  await w("login");
  assert.equal((await w("poll")).user.rating, 1184);
  await a("join");
  g = (await b("join")).game;
  db.db.exec("UPDATE games SET stamp=0 WHERE result IS NULL");
  assert.equal((await a("poll", g)).game.result, "b");
  await a("join");
  g = (await b("join")).game;
  g = (await a("draw", g)).game;
  assert.equal((await b("draw", g)).game.result, "d");
  assert.equal((await a("poll")).user.played, 3);
});

import { choose } from "./bot.js";
test("all bots reply legally and cannot change Elo", () => {
  const db = database();
  for (const level of [0, 1, 2]) {
    const c = replay(["e2e4"]);
    const m = choose(c.fen(), level);
    assert.ok(c.move(m));
  }
  assert.equal(db.db.prepare("select count(*) as n from games").get().n, 0);
});
test("private links, chat, skin, matchmaking and independent ratings", async () => {
  const db = database();
  function player(name) {
    let cookie = "";
    return async (action, data = {}) => {
      const r = await api(
        new Request("https://test/api", {
          method: "POST",
          headers: { cookie, "content-type": "application/json" },
          body: JSON.stringify({
            name,
            password: "test-password",
            action,
            ...data,
          }),
        }),
        db,
      );
      cookie = r.headers.get("set-cookie")?.split(";")[0] ?? cookie;
      return r.json();
    };
  }
  const a = player("TestA"),
    b = player("TestB"),
    c = player("TestC");
  for (const p of [a, b, c]) await p("register");
  const { invitation: invite } = await a("invite", {
    format: "unlimited",
    skin: 2,
  });
  assert.ok(invite);
  assert.ok((await a("acceptInvite", { invite })).error);
  assert.equal((await b("preview", { invite })).host.format, "unlimited");
  assert.ok((await c("join", { format: "unlimited" })).searching);
  const { game } = await b("acceptInvite", { invite, skin: 2 });
  assert.equal(game.ws, 2);
  assert.equal(game.bs, 2);
  assert.equal(game.rated, 0);
  assert.ok((await c("acceptInvite", { invite })).error);
  const { id, revision } = game;
  await b("chat", { id, body: "<script>Hallo</script>" });
  assert.equal(
    (await a("poll", { id })).game.chat[0].body,
    "<script>Hallo</script>",
  );
  assert.ok(!(await c("poll", { id })).game);
  db.db.exec("UPDATE games SET stamp=0");
  assert.equal((await a("poll", { id })).game.result, null);
  await b("resign", { id, revision });
  assert.equal((await a("poll")).user.ratings.unlimited.played, 0);
  assert.equal(db.db.prepare("select count(*) n from messages").get().n, 0);
  await c("cancel");
  for (const [format, ms] of [
    ["bullet", 60000],
    ["blitz", 300000],
    ["unlimited", 0],
  ]) {
    await a("join", { format });
    assert.ok((await b("join", { format: "rapid" })).searching);
    const g = (await b("join", { format })).game;
    assert.equal(g.wt, ms);
    await b("resign", { id: g.id, revision: g.revision });
    assert.equal((await a("rank", { format })).list[0].rating, 1216);
    assert.equal((await a("poll")).user.ratings.rapid.rating, 1200);
  }
  const token = (await a("invite")).invitation;
  await a("cancel");
  assert.ok((await b("acceptInvite", { invite: token })).error);
});

test("guests can follow only public games without changing game state", async () => {
  const { db: storage, ...db } = database();
  const live = "00000000-0000-4000-8000-000000000001";
  const privateGame = "00000000-0000-4000-8000-000000000002";
  const expired = "00000000-0000-4000-8000-000000000003";
  const add = storage.prepare(
    "INSERT INTO games(id,w,b,format,rated,stamp,ws,bs,moves,wt,bt,offer,finish) " +
      "VALUES(?,?,?,'rapid',?,?,?,?,?,120000,120000,'w','internal')",
  );
  for (const [id, rated, age] of [
    [live, 1, 1500],
    [privateGame, 0, 1500],
    [expired, 1, 180000],
  ])
    add.run(
      id,
      "Whiteside",
      "Blackside",
      rated,
      Date.now() - age,
      5,
      7,
      '["e2e4"]',
    );

  const guest = async (action, id, fields) => {
    const response = await api(
      new Request("https://test/api", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, id, ...fields }),
      }),
      db,
    );
    return response.json();
  };
  const { list } = await guest("liveGames");
  assert.deepEqual(
    list.map(({ id }) => id),
    [live],
  );
  assert.deepEqual([list[0].w, list[0].b], ["Whiteside", "Blackside"]);
  const { game } = await guest("watchGame", live);
  assert.deepEqual(game.moves, ["e2e4"]);
  assert.deepEqual([game.ws, game.bs], [5, 7]);
  for (const field of ["offer", "finish", "delta", "messages"])
    assert.equal(Object.hasOwn(game, field), false);
  assert.ok((await guest("watchGame", privateGame)).error);
  assert.ok((await guest("watchGame", "invalid")).error);
  const viewer = { visitor: crypto.randomUUID(), reaction: "applause" };
  assert.equal(
    (await guest("spectatorReaction", privateGame, viewer)).accepted,
    false,
  );
  assert.equal(
    (await guest("spectatorReaction", expired, viewer)).accepted,
    false,
  );
  assert.ok(
    (
      await guest("spectatorReaction", live, {
        ...viewer,
        reaction: "invented",
      })
    ).error,
  );
  assert.equal((await guest("spectatorReaction", live, viewer)).accepted, true);
  assert.equal(
    (await guest("spectatorReaction", live, viewer)).accepted,
    false,
  );
  const updated = await guest("watchGame", live);
  assert.deepEqual(updated.game, game);
  assert.deepEqual(updated.reactions, [{ seq: 1, reaction: "applause" }]);
  assert.equal(
    (
      await guest("spectatorReaction", live, {
        visitor: crypto.randomUUID(),
        reaction: "cheer",
      })
    ).accepted,
    true,
  );
  storage
    .prepare(
      "UPDATE games SET result='b',reason='Schachmatt',moves=? WHERE id=?",
    )
    .run('["f2f3","e7e5","g2g4","d8h4"]', live);
  const mated = await guest("watchGame", live);
  assert.equal(mated.game.reason, "Schachmatt");
  assert.ok(replay(mated.game.moves).isCheckmate());
  assert.equal(mated.game.result, "b");
  assert.equal(
    (
      await guest("spectatorReaction", live, {
        ...viewer,
        visitor: crypto.randomUUID(),
      })
    ).accepted,
    false,
  );
  const timed = (await guest("watchGame", expired)).game;
  assert.equal(timed.result, "w");
  assert.equal(timed.bt, 0);
  assert.equal(
    storage.prepare("SELECT result FROM games WHERE id=?").get(expired).result,
    null,
  );
});
