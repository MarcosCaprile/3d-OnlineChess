import { board } from "./board.js";
import { replay, outcome, timeout } from "./rules.js";
import { choose } from "./bot.js";
import {
  createIcons,
  Trophy,
  UserRound,
  RotateCcw,
  Grid2x2,
  FlipVertical2,
  Clock3,
  Globe2,
  Bot,
  Play,
  X,
  Flag,
  Handshake,
  Crown,
  Minus,
} from "lucide";
const $ = (s) => document.querySelector(s),
  panel = $("aside"),
  dialog = $("dialog");
const icons = () =>
  createIcons({
    icons: {
      Trophy,
      UserRound,
      RotateCcw,
      Grid2x2,
      FlipVertical2,
      Clock3,
      Globe2,
      Bot,
      Play,
      X,
      Flag,
      Handshake,
      Crown,
      Minus,
    },
  });
const icon = (n) => '<i data-lucide="' + n + '"></i>';
const btn = (id, label, style = "", i = "") =>
  '<button id="' +
  id +
  '" class="' +
  style +
  '">' +
  (i ? icon(i) : "") +
  label +
  "</button>";
const click = (id, fn) => ($("#" + id).onclick = fn);
const bots = ["Pico", "Nova", "Atlas"];
let c = replay([]),
  selected,
  last,
  user,
  game,
  mode = "home",
  color = "w",
  difficulty = 0,
  offset = 0,
  busy = false,
  timer,
  toastTimer,
  offline = false;
const display = board(tap);
function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 3200);
}
function modal(title, html) {
  dialog.innerHTML =
    '<div class="row"><h2>' +
    title +
    "</h2>" +
    btn("close", "", "close", "x") +
    "</div>" +
    html;
  click("close", () => dialog.close());
  icons();
  dialog.showModal();
}
function render(html, style = "") {
  panel.className = style;
  panel.innerHTML = html;
  icons();
}
function home() {
  clearTimeout(timer);
  mode = "home";
  game = null;
  selected = last = null;
  c = replay([]);
  color = "w";
  display.draw(c);
  display.view("home", false);
  render(
    '<h1>Partie starten</h1><div class="time">' +
      icon("clock-3") +
      "10 min pro Spieler</div>" +
      btn("online", "Online spielen", "primary large", "globe-2") +
      btn("bots", "Gegen Bots", "large", "bot"),
  );
  click("online", () => (user ? sync("join") : auth(false, true)));
  click("bots", botsMenu);
}
function botsMenu() {
  mode = "bots";
  render(
    "<h1>Gegen Bots</h1><p>10 Minuten · Ohne Elo</p>" +
      bots
        .map((n, i) =>
          btn(
            "bot" + i,
            '<span class="robot" style="--tone:' +
              ["#ff795b", "#ad83ff", "#36e4cf"][i] +
              '"></span><span>' +
              n +
              "<small>" +
              ["Einfach", "Mittel", "Schwer"][i] +
              "</small></span>" +
              icon("play"),
            "bot",
          ),
        )
        .join("") +
      btn("back", "Zurück", "link"),
  );
  bots.forEach((n, i) => click("bot" + i, () => startBot(i)));
  click("back", home);
}
function startBot(i) {
  difficulty = i;
  mode = "training";
  color = "w";
  offset = 0;
  c = replay([]);
  last = selected = null;
  game = {
    w: user?.name || "Du",
    b: bots[i],
    wt: 600000,
    bt: 600000,
    stamp: Date.now(),
    moves: [],
  };
  display.view("reset", false);
  display.draw(c);
  playing();
}
async function request(action, data = {}) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
  });
  if (!r.ok) throw Error("Server nicht erreichbar");
  const d = await r.json();
  if (d.error) throw Error(d.error);
  return d;
}
function account(u) {
  user = u;
  $("#account span").textContent = user
    ? user.name + " · " + user.rating
    : "Anmelden";
}
function auth(register = false, join = false) {
  modal(
    register ? "Konto erstellen" : "Anmelden",
    '<form><label>Spielername<input name="username" autocomplete="username" required minlength="3" maxlength="16" placeholder="3–16 Zeichen"></label><label>Passwort<input type="password" name="password" required minlength="8" maxlength="128" autocomplete="' +
      (register ? "new" : "current") +
      '" placeholder="Mindestens 8 Zeichen"></label><p class="error"></p>' +
      btn("submit", register ? "Registrieren" : "Anmelden", "primary") +
      "</form>" +
      btn(
        "switch",
        register ? "Zur Anmeldung" : "Neues Konto erstellen",
        "link",
      ),
  );
  click("switch", () => auth(!register, join));
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    f.querySelector("button").disabled = true;
    try {
      await request(register ? "register" : "login", {
        name: f.username.value.trim(),
        password: f.password.value,
      });
      dialog.close();
      await sync(join ? "join" : "poll");
    } catch (e) {
      f.querySelector(".error").textContent = e.message;
    } finally {
      f.querySelector("button").disabled = false;
    }
  };
}
click("account", () => {
  if (!user) return auth();
  modal(
    user.name,
    "<h2>" +
      user.rating +
      " Elo</h2><p>" +
      user.played +
      " gewertete Partien</p>" +
      btn("logout", "Abmelden"),
  );
  click("logout", async () => {
    dialog.close();
    await sync("logout");
  });
});
click("rank", async () => {
  modal("Rangliste", '<p id="ranking">Wird geladen …</p>');
  try {
    const { list } = await request("rank");
    if ($("#ranking"))
      $("#ranking").outerHTML =
        list
          .map(
            (u, i) =>
              '<div class="row"><span>' +
              (i + 1) +
              ". " +
              u.name +
              "</span><b>" +
              u.rating +
              " Elo</b></div>",
          )
          .join("") || "<p>Noch keine gewerteten Partien. Spiel die erste!</p>";
  } catch (e) {
    if ($("#ranking")) $("#ranking").textContent = e.message;
  }
});
for (const id of ["reset", "top", "flip"])
  click(id, () => display.view(id, color === "b"));
function search() {
  mode = "search";
  render(
    '<div class="spin"></div><h1>Gegner gesucht</h1><p>10 Minuten · Gewertet</p>' +
      btn("cancel", "Suche abbrechen"),
  );
  click("cancel", () => sync("cancel"));
}
async function sync(action = "poll", move) {
  if (busy) {
    if (action !== "poll") setTimeout(() => sync(action, move), 120);
    return;
  }
  busy = true;
  const before = game,
    started = Date.now();
  if (action === "join") search();
  try {
    const d = await request(action, {
      move,
      id: before?.id,
      revision: before?.revision,
    });
    account(d.user);
    if (mode === "training" || (before !== game && action === "poll")) return;
    if (!user && mode === "search") home();
    offline = false;
    if (action === "logout" || !user) {
      if (["online", "search"].includes(mode)) home();
      return;
    }
    if (d.game) {
      offset = d.now - (started + Date.now()) / 2;
      const g = d.game,
        fresh = g.id !== game?.id;
      if (!fresh && g.revision === game.revision) return;
      const animate = !fresh && g.moves.length === game.moves.length + 1;
      game = g;
      mode = "online";
      color = g.w === user.name ? "w" : "b";
      c = replay(g.moves);
      last = c.history({ verbose: true }).at(-1);
      selected = null;
      if (fresh) {
        dialog.close();
        display.view("reset", color === "b");
      }
      display.draw(c, null, last, animate ? last : null);
      if (g.result) finish(g.result, g.reason);
      else playing();
    } else if (d.searching) {
      if (mode !== "search") search();
    } else if (mode === "search" || mode === "online") home();
  } catch (e) {
    if (action === "join") home();
    if (!offline || action !== "poll")
      toast(
        e.message === "Failed to fetch" ? "Verbindung unterbrochen" : e.message,
      );
    offline = true;
  } finally {
    busy = false;
  }
}
function playing() {
  const opponent = color === "w" ? "b" : "w";
  const player = (s) =>
    '<div class="player"><b>' +
    game[s] +
    "<small>" +
    (s === "w" ? "Weiß" : "Schwarz") +
    " · " +
    (game.id ? game[s + "r"] + " Elo" : s === "w" ? "Training" : "Bot") +
    '</small></b><span class="clock ' +
    (s === c.turn() ? "active" : "") +
    '" id="' +
    s +
    '"></span></div>';
  const offer = game.offer === opponent;
  const history = c.history();
  const status =
    (c.inCheck() ? "Schach! " : "") +
    (c.turn() === color ? "Du bist am Zug" : game[opponent] + " ist am Zug");
  render(
    player(opponent) +
      '<div class="moves"><div class="row"><b>' +
      status +
      '</b></div><div id="log">' +
      (history
        .map(
          (m, i) =>
            (i % 2 ? "" : "<small>" + (1 + i / 2) + ".</small>") +
            "<span>" +
            m +
            "</span>",
        )
        .join("") || "") +
      "</div></div>" +
      player(color) +
      (offer
        ? '<p>Remis angeboten</p><div class="actions">' +
          btn("accept", "Annehmen", "primary") +
          btn("decline", "Ablehnen") +
          "</div>"
        : "") +
      '<div class="actions">' +
      (game.id && !offer
        ? btn("draw", game.offer ? "Angeboten" : "Remis", "", "handshake")
        : "") +
      btn("resign", "Aufgeben", "", "flag") +
      "</div>",
    "play",
  );
  $("#log").scrollTop = 99999;
  if (offer) {
    click("accept", () => sync("draw"));
    click("decline", () => sync("decline"));
  }
  if ($("#draw")) {
    if (game.offer) $("#draw").disabled = true;
    click("draw", () => sync("draw"));
  }
  click("resign", () => {
    modal(
      "Partie aufgeben?",
      "<p>Dein Gegner gewinnt die Partie.</p>" +
        btn("confirm", "Aufgeben") +
        btn("continue", "Weiterspielen", "primary"),
    );
    click("continue", () => dialog.close());
    click("confirm", () => {
      dialog.close();
      if (mode === "training") finish("b", "Aufgabe");
      else sync("resign");
    });
  });
  tick();
}
function left(s) {
  return (
    game[s + "t"] -
    (c.turn() === s ? Math.max(0, Date.now() + offset - game.stamp) : 0)
  );
}
function tick() {
  if (!["training", "online"].includes(mode)) return;
  for (const s of ["w", "b"]) {
    const seconds = Math.max(0, Math.ceil(left(s) / 1000));
    $("#" + s).textContent = [Math.floor(seconds / 60), seconds % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    $("#" + s).classList.toggle("low", seconds <= 30);
  }
  if (left(c.turn()) <= 0 && mode === "training") finish(...timeout(c));
}
function finish(result, reason) {
  dialog.close();
  clearTimeout(timer);
  mode = "result";
  const delta = color === "w" ? game.delta : -game.delta;
  render(
    icon(result === "d" ? "minus" : result === color ? "trophy" : "crown") +
      "<h1>" +
      (result === "d" ? "Remis" : result === color ? "Sieg!" : "Niederlage") +
      "</h1><p>" +
      reason +
      "</p>" +
      (game.id
        ? "<h2>" +
          user.rating +
          " Elo (" +
          (delta > 0 ? "+" : "") +
          delta +
          ")</h2>"
        : "<p>Training · Ohne Elo</p>") +
      btn("again", "Neue Partie", "primary large"),
    "result",
  );
  click("again", home);
}
function tap(s) {
  if (
    !["online", "training"].includes(mode) ||
    c.turn() !== color ||
    left(color) <= 0
  )
    return;
  const options = selected
    ? c.moves({ square: selected, verbose: true }).filter((m) => m.to === s)
    : [];
  if (options.length) {
    const from = selected;
    selected = null;
    const send = (prom) => {
      const move = from + s + prom;
      if (mode === "online") sync("move", move);
      else botMove(move);
    };
    if (options.length > 1) {
      modal(
        "Umwandlung",
        '<div class="actions">' +
          ["Dame", "Turm", "Läufer", "Springer"]
            .map((l, i) => btn("p" + i, l))
            .join("") +
          "</div>",
      );
      [..."qrbn"].forEach((p, i) =>
        click("p" + i, () => {
          dialog.close();
          send(p);
        }),
      );
    } else send("");
  } else {
    selected = c.get(s)?.color === color && s !== selected ? s : null;
    display.draw(c, selected, last);
  }
}
function botMove(m) {
  if (mode !== "training") return;
  const t = c.turn();
  if (left(t) <= 0) return finish(...timeout(c));
  game[t + "t"] = left(t);
  game.stamp = Date.now();
  last = c.move(m);
  display.draw(c, null, last, last);
  const end = outcome(c);
  if (end) return finish(...end);
  playing();
  if (c.turn() === "b" && mode === "training")
    timer = setTimeout(
      () => botMove(choose(c.fen(), difficulty)),
      650 + Math.random() * 400,
    );
}
home();
sync();
setInterval(tick, 200);
setInterval(() => {
  if (mode === "search" || mode === "online") sync();
}, 1100);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && ["search", "online", "home"].includes(mode)) sync();
});
