import { formats, skins, spectatorReactions } from "./settings.js";
import { chat } from "./chat.js";
import { review } from "./review.js";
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
  Link2,
  Palette,
  Eye,
  Armchair,
  Expand,
  Camera,
  MessageCircle,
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
      Link2,
      Palette,
      Eye,
      Armchair,
      Expand,
      Camera,
      MessageCircle,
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
const display = board(tap, startDrag, drop);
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
  $("#boardSkin").hidden = !["home", "bots"].includes(mode);
  $("#stands").hidden = mode !== "watch" || !display.supportsStudio;
  panel.innerHTML = html;
  icons();
}
let format = localStorage.format;
if (!Object.hasOwn(formats, format)) format = "rapid";
const entry = new URLSearchParams(location.search);
const previewSet = entry.get("set");
const previewSkin =
  previewSet === "classic"
    ? 0
    : skins.findIndex((candidate) => candidate.theme === previewSet);
let skin = previewSkin >= 0 ? previewSkin : Number(localStorage.skin) || 0;
let shortMotion = localStorage.motion === "short";
if (!skins[skin]) skin = 0;
let code = entry.get("invite"),
  waitingCode = null;
const talk = chat(async (body) => {
  try {
    await request("chat", { id: game.id, body });
    sync();
    return true;
  } catch (e) {
    toast(e.message);
    return false;
  }
});
function selectModes(current) {
  return (
    '<div class="formats">' +
    Object.entries(formats)
      .map(
        ([k, f]) =>
          '<button data-format="' +
          k +
          '" aria-pressed="' +
          (k === current) +
          '"><span>' +
          f.label +
          "</span><b>" +
          f.short +
          "</b></button>",
      )
      .join("") +
    "</div>"
  );
}
function bindModes(root, change) {
  root
    .querySelectorAll("[data-format]")
    .forEach((b) => (b.onclick = () => change(b.dataset.format)));
}
function formatLabel(f = format) {
  return formats[f].label + " · " + formats[f].short;
}
function clearCode() {
  code = null;
  window.history.replaceState(null, "", "/");
}
function authorize(action) {
  if (user) sync(action);
  else auth(false, action);
}
function chooseSkin() {
  modal(
    "Figuren wählen",
    skins
      .map((s, i) =>
        btn(
          "skin" + i,
          '<span style="color:' +
            s.w +
            '">♞</span><span style="color:' +
            s.b +
            '">♞</span>' +
            s.name +
            (i === skin ? " ✓" : ""),
          "skin",
        ),
      )
      .join("") +
      "<p>Jedes Set hat eine Variante für Weiß und Schwarz.</p>" +
      '<label>Animationen <select id="motionStyle"><option value="film">Filmisch</option><option value="short">Kurz</option></select></label>',
  );
  $("#motionStyle").value = shortMotion ? "short" : "film";
  $("#motionStyle").onchange = ({ target }) => {
    shortMotion = target.value === "short";
    localStorage.motion = target.value;
    display.motion(shortMotion);
  };
  skins.forEach((s, i) =>
    click("skin" + i, () => {
      skin = i;
      localStorage.skin = i;
      dialog.close();
      home();
    }),
  );
}
function home(view = "home") {
  clearTimeout(timer);
  talk.close();
  mode = "home";
  clearWatchEffects();
  game = null;
  selected = last = null;
  c = replay([]);
  color = "w";
  waitingCode = null;
  watching = null;
  display.spectator(false);
  display.skins(skin, skin);
  display.motion(shortMotion);
  $("#endingBanner").hidden = true;
  display.draw(c);
  display.view(
    ["film", "stadium", "stands", "top"].includes(view) ? view : "home",
    false,
  );
  if (code) return preview();
  render(
    "<h1>Partie starten</h1>" +
      selectModes(format) +
      btn("online", "Online spielen", "primary large", "globe-2") +
      btn("invite", "Freunde einladen", "", "link-2") +
      btn("bots", "Gegen Bots", "", "bot") +
      btn("watch", "Zuschauen", "", "eye") +
      btn("skins", "Figuren · " + skins[skin].name, "link", "palette"),
  );
  bindModes(panel, (f) => {
    format = f;
    localStorage.format = f;
    account(user);
    panel
      .querySelectorAll("[data-format]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.format === f)),
      );
  });
  click("skins", chooseSkin);
  click("online", () => authorize("join"));
  click("invite", () => authorize("invite"));
  click("bots", botsMenu);
  click("watch", watchList);
}
async function preview() {
  const original = code;
  render("<h2>Einladung laden …</h2>");
  try {
    const { host } = await request("preview", { invite: code });
    if (code !== original || mode !== "home") return;
    format = host.format;
    account(user);
    render(
      "<h1>Herausforderung</h1><h2>" +
        host.name +
        "</h2><p>" +
        formatLabel() +
        " · Ohne Elo</p>" +
        btn("acceptInvite", "Einladung annehmen", "primary") +
        btn("skins", "Figuren · " + skins[skin].name, "link", "palette") +
        btn("dismiss", "Zurück", "link"),
    );
    click("skins", chooseSkin);
    click("acceptInvite", () => authorize("acceptInvite"));
  } catch (e) {
    if (mode !== "home") return;
    render("<p>" + e.message + "</p>" + btn("dismiss", "Zurück"));
  }
  click("dismiss", () => {
    clearCode();
    home();
  });
}
function waiting(token) {
  mode = "waiting";
  waitingCode = token;
  const url = location.origin + "/?invite=" + token;
  render(
    "<h2>Freunde einladen</h2><p>" +
      formatLabel() +
      ' · Ohne Elo</p><p>Die Partie startet, sobald jemand den Link annimmt. Der Link gilt 30 Minuten.</p><input readonly id="url" aria-label="Einladungslink">' +
      btn("copy", "Link kopieren", "primary", "link-2") +
      (navigator.share ? btn("share", "Teilen") : "") +
      btn("cancel", "Einladung zurückziehen", "link"),
  );
  $("#url").value = url;
  click("copy", async () => {
    try {
      await navigator.clipboard.writeText(url);
      $("#copy").textContent = "Link kopiert";
    } catch {
      $("#url").select();
      toast("Link zum Kopieren markiert");
    }
  });
  if ($("#share"))
    click("share", () =>
      navigator.share({ title: "Rochade", url }).catch(() => {}),
    );
  click("cancel", () => sync("cancel"));
}
function botsMenu() {
  mode = "bots";
  render(
    "<h1>Gegen Bots</h1><p>" +
      formatLabel() +
      " · Ohne Elo</p>" +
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
    ws: skin,
    bs:
      (skin + 1 + Math.floor(Math.random() * (skins.length - 1))) %
      skins.length,
    format,
    wt: formats[format].time,
    bt: formats[format].time,
    stamp: Date.now(),
    moves: [],
  };
  display.skins(game.ws, game.bs);
  display.motion(shortMotion || game.format === "bullet");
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
    ? user.name + " · " + user.ratings[format].rating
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
  dialog.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    f.querySelector("button").disabled = true;
    try {
      await request(register ? "register" : "login", {
        name: f.username.value.trim(),
        password: f.password.value,
      });
      dialog.close();
      await sync(join || "poll");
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
    Object.entries(user.ratings)
      .map(
        ([k, v]) =>
          '<div class="row"><span>' +
          formats[k].label +
          "<small> · " +
          v.played +
          " Partien</small></span><b>" +
          v.rating +
          " Elo</b></div>",
      )
      .join("") + btn("logout", "Abmelden"),
  );
  click("logout", async () => {
    dialog.close();
    await sync("logout");
  });
});
click("rank", () => ranking(format));
async function ranking(f) {
  modal(
    "Rangliste",
    selectModes(f) + '<div class="stack" id="ranking">Wird geladen …</div>',
  );
  bindModes(dialog, ranking);
  const target = $("#ranking");
  try {
    const { list } = await request("rank", { format: f });
    target.innerHTML =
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
        .join("") || "<p>Noch keine gewerteten Partien in diesem Modus.</p>";
  } catch (e) {
    target.textContent = e.message;
  }
}
for (const id of ["reset", "top", "flip", "film", "stadium"])
  click(id, () => display.view(id, color === "b"));
click("boardSkin", chooseSkin);
click("stands", () => display.view("stands"));

let watching;
const visitor = crypto.randomUUID();
function clearWatchEffects() {
  $("#tribuneReactions").replaceChildren();
  $("#endingBanner").hidden = true;
  $("#endingBanner").classList.remove("raised");
}
function watchList() {
  watching = { busy: false };
  mode = "watchlist";
  clearWatchEffects();
  display.spectator(false);
  render(
    '<h1>Live-Partien</h1><p role="status">Partien werden geladen …</p>' +
      btn("watchExit", "Zurück", "link"),
  );
  click("watchExit", home);
  refreshWatch();
}
function watchGame(id) {
  watching = { id, busy: false };
  mode = "watch";
  clearWatchEffects();
  display.spectator(true);
  render(
    "<h1>Tribüne</h1><p>Partie wird geladen …</p>" +
      btn("watchExit", "Zur Live-Liste", "link"),
  );
  click("watchExit", watchList);
  refreshWatch();
}
function renderWatchList(list) {
  const match = list
    .map((game, i) =>
      btn(
        "match" + i,
        "<span>" +
          game.w +
          " <small>gegen</small> " +
          game.b +
          "</span><small>" +
          formatLabel(game.format) +
          "</small>",
        "watch-match",
      ),
    )
    .join("");
  render(
    '<h1>Live-Partien</h1><div class="watch-list">' +
      (match || "<p>Momentan läuft keine öffentliche Online-Partie.</p>") +
      "</div>" +
      btn("watchExit", "Zurück", "link"),
  );
  click("watchExit", home);
  list.forEach(({ id }, i) => click("match" + i, () => watchGame(id)));
}
function renderWatchGame(state) {
  const g = state.game;
  const player = (side, label) =>
    '<div class="player"><b>' +
    g[side] +
    "<small>" +
    label +
    " · " +
    g[side + "r"] +
    ' Elo</small></b><span id="watch-' +
    side +
    '" class="clock"></span></div>';
  const final =
    g.result === "d" ? "Remis" : g.result ? g[g.result] + " gewinnt" : "";
  render(
    '<div class="row"><h2>Tribüne</h2><small>' +
      (g.result ? "Beendet" : "Live") +
      "</small></div>" +
      "<p>" +
      formatLabel(g.format) +
      "</p>" +
      player("b", "Schwarz") +
      player("w", "Weiß") +
      "<p>" +
      (g.result
        ? final + " · " + g.reason
        : (state.position.inCheck() ? "Schach · " : "") +
          g[state.position.turn()] +
          " ist am Zug") +
      "</p>" +
      (g.result
        ? ""
        : '<div class="tribune-menu" role="group" aria-label="Tribünenreaktionen">' +
          Object.entries(spectatorReactions)
            .map(
              ([key, { icon, label }]) =>
                '<button type="button" class="reaction-button" id="react-' +
                key +
                '" aria-label="' +
                label +
                '" title="' +
                label +
                '">' +
                icon +
                "</button>",
            )
            .join("") +
          "</div>") +
      btn("watchExit", "Zur Live-Liste", "link"),
  );
  click("watchExit", watchList);
  if (!g.result)
    for (const reaction of Object.keys(spectatorReactions))
      click("react-" + reaction, () => sendReaction(state, reaction));
  tickWatch();
}
async function sendReaction(state, reaction) {
  if (watching !== state || state.game?.result || state.sendingReaction) return;
  if (Date.now() < (state.reactionAfter ?? 0)) return;
  state.sendingReaction = true;
  state.reactionAfter = Date.now() + 1800;
  try {
    const { accepted } = await request("spectatorReaction", {
      id: state.id,
      reaction,
      visitor,
    });
    if (watching !== state) return;
    if (!accepted) toast("Reaktion gerade nicht verfügbar.");
    refreshWatch();
  } catch {
    if (watching === state) toast("Reaktion konnte nicht gesendet werden.");
  } finally {
    state.sendingReaction = false;
  }
}
function showWatchReactions(state, reactions) {
  const previous = state.reactionCursor;
  const layer = $("#tribuneReactions");
  for (const { seq, reaction } of reactions) {
    if (seq <= (state.reactionCursor ?? 0)) continue;
    state.reactionCursor = seq;
    const emote = spectatorReactions[reaction];
    if (previous === undefined || !emote) continue;
    if (layer.childElementCount >= 3) layer.firstElementChild.remove();
    const bubble = document.createElement("span");
    bubble.className = "tribune-reaction";
    bubble.textContent = emote.icon;
    layer.append(bubble);
    setTimeout(() => bubble.remove(), 2200);
  }
  state.reactionCursor ??= 0;
}
function showWatchMate(state, game) {
  if (game.reason !== "Schachmatt" || !state.position.isCheckmate()) return;
  display.ending(
    state.position,
    {
      result: game.result,
      reason: game.reason,
      color: game.result,
    },
    () => {
      if (watching !== state) return;
      const banner = $("#endingBanner");
      banner.textContent = game[game.result] + " gewinnt";
      banner.hidden = false;
      requestAnimationFrame(() => {
        if (watching === state) banner.classList.add("raised");
      });
    },
  );
}
async function refreshWatch() {
  const state = watching;
  if (!state || state.busy || state.game?.result) return;
  state.busy = true;
  const started = Date.now();
  try {
    const data = await (state.id
      ? request("watchGame", { id: state.id })
      : request("liveGames"));
    if (watching !== state) return;
    if (!state.id) {
      state.error = false;
      const key = JSON.stringify(data.list);
      if (key !== state.key) {
        state.key = key;
        renderWatchList(data.list);
      }
      return;
    }
    const before = state.game;
    const g = data.game;
    state.offset = data.now - (started + Date.now()) / 2;
    showWatchReactions(state, data.reactions ?? []);
    if (
      before?.revision === g.revision &&
      before.result === g.result &&
      !state.error
    )
      return;
    state.error = false;
    state.game = g;
    state.position = replay(g.moves);
    const move = state.position.history({ verbose: true }).at(-1);
    // Keep an active camera angle when updates arrive, including after a reconnect.
    if (!before) {
      display.skins(g.ws, g.bs);
      display.motion(shortMotion || g.format === "bullet");
      display.view("stands");
    }
    display.draw(
      state.position,
      null,
      move,
      g.moves.length === before?.moves.length + 1 ? move : null,
    );
    renderWatchGame(state);
    if (g.result && !before?.result) showWatchMate(state, g);
  } catch (error) {
    if (watching !== state) return;
    if (state.id && error.message === "Partie nicht verfügbar.") {
      render(
        "<h2>Partie nicht verfügbar</h2>" +
          btn("watchExit", "Zur Live-Liste", "link"),
      );
      click("watchExit", watchList);
      state.game = { result: true };
    } else {
      state.key = undefined;
      if (!state.error)
        toast("Live-Verbindung unterbrochen. Erneuter Versuch …");
      state.error = true;
    }
  } finally {
    state.busy = false;
  }
}
function tickWatch() {
  const g = watching?.game;
  if (mode !== "watch" || !g?.format) return;
  for (const side of ["w", "b"]) {
    const clock = $("#watch-" + side);
    const running = !g.result && watching.position.turn() === side;
    const elapsed = running
      ? Math.max(0, Date.now() + watching.offset - g.stamp)
      : 0;
    const seconds = Math.max(0, Math.ceil((g[side + "t"] - elapsed) / 1000));
    clock.textContent =
      g.format === "unlimited"
        ? "∞"
        : Math.floor(seconds / 60) +
          ":" +
          String(seconds % 60).padStart(2, "0");
    clock.classList.toggle("active", running);
  }
}
function search() {
  mode = "search";
  render(
    '<div class="spin"></div><h1>Gegner gesucht</h1><p>' +
      formatLabel() +
      " · Gewertet</p>" +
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
      format,
      skin,
      invite: code,
      move,
      id: before?.id,
      revision: before?.revision,
    });
    if (d.game || d.searching || (d.invitation && !code))
      format = d.game?.format || d.format;
    account(d.user);
    if (
      ["training", "watchlist", "watch"].includes(mode) ||
      (before !== game && action === "poll")
    )
      return;
    if (!user && mode === "search") home();
    offline = false;
    if (action === "logout" || !user) {
      if (["online", "waiting", "search"].includes(mode)) home();
      return;
    }
    if (d.game) {
      if (code) clearCode();
      talk.update(d.game, user.name);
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
      display.skins(game.ws, game.bs);
      display.motion(shortMotion || game.format === "bullet");
      display.draw(c, null, last, animate ? last : null);
      if (g.result) finish(g.result, g.reason);
      else playing();
    } else if (d.invitation && (!code || code === d.invitation)) {
      if (code) clearCode();
      if (mode !== "waiting" || waitingCode !== d.invitation)
        waiting(d.invitation);
    } else if (d.searching) {
      if (mode !== "search") search();
    } else if (mode === "search" || mode === "waiting" || mode === "online")
      home();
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
    '<div class="row"><b>' +
      formatLabel() +
      "</b><small>" +
      (game.rated ? "Gewertet" : "Ohne Elo") +
      "</small></div>" +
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
      (game.id ? btn("chat", "Chat", "", "message-circle") : "") +
      (game.id && !offer
        ? btn("draw", game.offer ? "Angeboten" : "Remis", "", "handshake")
        : "") +
      btn("resign", "Aufgeben", "", "flag") +
      "</div>",
    "play",
  );
  if (game.id) talk.update(game, user.name);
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
  if (game.format === "unlimited") return Infinity;
  return (
    game[s + "t"] -
    (c.turn() === s ? Math.max(0, Date.now() + offset - game.stamp) : 0)
  );
}
function tick() {
  if (!["training", "online"].includes(mode)) return;
  for (const s of ["w", "b"]) {
    if (game.format === "unlimited") {
      $("#" + s).textContent = "∞";
      continue;
    }
    const seconds = Math.max(0, Math.ceil(left(s) / 1000));
    $("#" + s).textContent = [Math.floor(seconds / 60), seconds % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    $("#" + s).classList.toggle("low", seconds <= 30);
  }
  if (left(c.turn()) <= 0 && mode === "training") finish(...timeout(c));
}
function finish(result, reason, cinematic = true) {
  talk.close();
  dialog.close();
  clearTimeout(timer);
  mode = "result";
  const delta = color === "w" ? game.delta : -game.delta;
  const banner = $("#endingBanner");
  banner.hidden = true;
  banner.classList.remove("raised");
  const title =
    result === "d"
      ? "Remis"
      : reason === "Zeit abgelaufen"
        ? color === result
          ? "Gewonnen auf Zeit"
          : "Verloren auf Zeit"
        : color === result
          ? "Gewonnen"
          : "Verloren";
  const present = () => {
    if (mode !== "result") return;
    if (cinematic) {
      banner.textContent = reason === "Patt" ? "Remis durch Patt" : title;
      banner.hidden = false;
      requestAnimationFrame(() => {
        if (!banner.hidden) banner.classList.add("raised");
      });
    }
    render(
      icon(result === "d" ? "minus" : result === color ? "trophy" : "crown") +
        "<h1>" +
        title +
        "</h1><p>" +
        reason +
        "</p>" +
        (game.rated
          ? "<h2>" +
            user.ratings[game.format].rating +
            " Elo (" +
            (delta > 0 ? "+" : "") +
            delta +
            ")</h2>"
          : "<p>" + formatLabel() + " · Ohne Elo</p>") +
        (last
          ? btn("review", "Partieanalyse", "primary large")
          : "<p>Keine Züge zur Analyse.</p>") +
        btn("again", "Neue Partie", last ? "" : "primary large"),
      "result",
    );
    if (last)
      click("review", () => {
        mode = "review";
        banner.hidden = true;
        review(panel, display, c.history({ verbose: true }), () => {
          display.draw(c, null, last);
          finish(result, reason, false);
        });
      });
    click("again", home);
  };
  if (cinematic && display.ending(c, { result, reason, color }, present)) {
    render("<p>" + reason + "</p>", "result-pending");
  } else {
    present();
  }
}
function canMove() {
  return (
    ["online", "training"].includes(mode) &&
    c.turn() === color &&
    left(color) > 0
  );
}
function movesTo(from, to) {
  return from
    ? c.moves({ square: from, verbose: true }).filter((move) => move.to === to)
    : [];
}
function startDrag(from) {
  if (
    !canMove() ||
    c.get(from)?.color !== color ||
    !c.moves({ square: from }).length
  )
    return false;
  selected = from;
  display.draw(c, selected, last);
  return true;
}
function drop(from, to) {
  if (selected === from && movesTo(from, to).length) tap(to);
}
function tap(s) {
  if (!canMove()) return;
  const options = movesTo(selected, s);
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
      (last.captured && game.format !== "bullet" ? 850 : 650) +
        Math.random() * 400,
    );
}
home(entry.get("view"));
sync();
setInterval(() => {
  tick();
  tickWatch();
}, 200);
setInterval(() => {
  if (!document.hidden && watching) refreshWatch();
}, 900);
setInterval(() => {
  if (
    (mode === "search" || mode === "waiting" || mode === "online") &&
    !document.hidden
  )
    sync();
}, 700);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && watching) refreshWatch();
  if (
    !document.hidden &&
    ["search", "online", "waiting", "home"].includes(mode)
  )
    sync();
});
