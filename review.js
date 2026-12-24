import { opening } from "./openings.js";
import { Chess } from "chess.js";
const grades = [
  "Bester Zug",
  "Sehr gut",
  "Gut",
  "Ungenauigkeit",
  "Fehler",
  "Grober Fehler",
];
const marks = ["★", "!", "+", "?!", "?", "×"];
const colors = [
  "#76f8cb",
  "#aff9ad",
  "#8bdcfc",
  "#ffda7e",
  "#ffa370",
  "#ff848a",
];
function classify(move, prev, next) {
  const best = move.lan === prev.best;
  const loss = best ? 0 : Math.max(0, prev.value + next.value);
  const grade = best
    ? 0
    : loss <= 20
      ? 1
      : loss <= 55
        ? 2
        : loss <= 110
          ? 3
          : loss <= 220
            ? 4
            : 5;
  return { grade, loss, best: prev.san, bestMove: prev.best };
}
export function review(panel, display, history, exit) {
  let cameraMode = "board";
  let paused = false;
  let cursor = 0,
    worker,
    watchdog,
    failed = false,
    preview = false;
  const rows = [],
    evaluations = [],
    steps = [];
  panel.className = "review";
  panel.innerHTML = `
    <div class="row"><h2>Partieanalyse</h2><small id="progress" role="status"></small></div>
    <div class="review-timeline">
      <div class="row"><b>Partieverlauf</b><output id="evaluation"></output></div>
      <canvas id="evalChart" width="640" height="96" aria-hidden="true"></canvas>
      <input id="position" type="range" min="0" max="${history.length - 1}" aria-label="Zug im Partieverlauf">
    </div>
    <div id="quality" role="group" aria-labelledby="accuracyLabel">
      <small id="accuracyLabel">Zuggenauigkeit</small>
      <div>Weiß <b id="whiteQuality">–</b></div>
      <div>Schwarz <b id="blackQuality">–</b></div>
    </div>
    <div id="details" class="review-detail">
      <div id="moveLabel"></div><strong id="grade"></strong><p id="moveNote"></p>
      <button id="alternative" type="button" class="link" hidden></button>
    </div>
    <div id="steps" aria-label="Zugliste"></div>
    <div class="actions">
      <button id="prev" type="button">Zurück</button>
      <button id="next" type="button">Weiter</button>
    </div>
    ${display.supportsStudio ? '<label class="studio-control">Kamera <select id="studio"><option value="board">Brett</option><option value="ground">Bodennähe</option><option value="focus">An der Figur</option><option value="top">Draufsicht</option></select></label>' : ""}
    ${display.supportsStudio ? '<div class="actions"><button id="replayMove" type="button">Zug abspielen</button><button id="freezeMove" type="button" disabled>Anhalten</button></div>' : ""}
    <button id="endReview" type="button" class="primary">Zum Ergebnis</button>
    <small>Stockfish 10 · Kurzanalyse · <a href="/stockfish-license" target="_blank" rel="noopener">GPLv3</a> · <a href="https://github.com/niklasf/stockfish.js" target="_blank" rel="noopener">Quellcode</a></small>`;
  const $ = (s) => panel.querySelector("#" + s);
  const number = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
  const canvas = $("evalChart");
  const ctx = canvas.getContext("2d");
  const stop = () => {
    clearTimeout(watchdog);
    worker?.terminate();
    worker = null;
  };
  $("endReview").onclick = () => {
    stop();
    display.studio("board", history[cursor].to);
    if (cameraMode !== "board") display.view("home");
    exit();
  };
  function plot() {
    if (!ctx) return;
    const { width, height } = canvas;
    const middle = height / 2;
    const x = (index) => 4 + ((width - 8) * index) / history.length;
    const y = (value) => middle - (middle - 5) * Math.tanh(value / 380);
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = "#425d84";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, middle);
    ctx.lineTo(width, middle);
    ctx.stroke();
    if (evaluations.length > 1) {
      ctx.strokeStyle = "#71e7d4";
      ctx.lineWidth = 4;
      ctx.lineJoin = "round";
      ctx.beginPath();
      evaluations.forEach((value, i) => {
        if (i === 0) ctx.moveTo(x(i), y(value));
        else ctx.lineTo(x(i), y(value));
      });
      ctx.stroke();
    }
    const selectedX = x(cursor + 1);
    ctx.strokeStyle = "#f4d396";
    ctx.beginPath();
    ctx.moveTo(selectedX, 0);
    ctx.lineTo(selectedX, height);
    ctx.stroke();
  }
  function detail() {
    const move = history[cursor],
      r = rows[cursor],
      turn = move.color === "w" ? "Weiß" : "Schwarz";
    $("moveLabel").textContent = move.san + " · " + turn;
    $("grade").textContent = r ? (r.book ? "Buchzug" : grades[r.grade]) : "";
    $("grade").style.color = r ? colors[r.grade] : "";
    display.reviewMark(
      !r || preview
        ? null
        : {
            square: move.to,
            symbol: r.book ? "◇" : marks[r.grade],
            color: colors[r.grade],
          },
    );
    $("moveNote").textContent = r
      ? (r.book ??
        (r.loss >= 9000
          ? "Die Engine sieht eine erzwungene Mattfolge."
          : r.grade === 0
            ? "Beste Wahl der Engine."
            : "Stellungsverlust: " +
              number.format(r.loss / 100) +
              " Bauerneinheiten."))
      : failed
        ? "Die Engine konnte diesen Zug nicht bewerten."
        : "Bewertung läuft …";

    const value = preview ? evaluations[cursor] : evaluations[cursor + 1];
    const favored = value > 0 ? "Weiß" : "Schwarz";
    $("evaluation").textContent =
      value === undefined
        ? ""
        : value === 0
          ? "Ausgeglichen"
          : favored +
            (Math.abs(value) >= 9000
              ? " hat Matt"
              : " +" + number.format(Math.abs(value) / 100));
    const alternative = $("alternative");
    alternative.hidden = !r?.bestMove || r.bestMove === move.lan;
    alternative.textContent = preview
      ? "Partiezug ansehen"
      : "Alternative: " + (r?.best ?? "");
  }
  function setCamera(square) {
    display.studio(cameraMode === "top" ? "board" : cameraMode, square);
    if (cameraMode === "top") display.view("top");
  }
  if (display.supportsStudio)
    $("studio").onchange = ({ target }) => {
      cameraMode = target.value;
      if (cameraMode === "board") display.view("home");
      setCamera(history[cursor].to);
    };
  function setFreeze(active) {
    paused = false;
    const button = $("freezeMove");
    if (button) {
      button.disabled = !active;
      button.textContent = "Anhalten";
    }
  }
  if (display.supportsStudio) {
    $("replayMove").onclick = () => {
      const move = history[cursor];
      display.draw(new Chess(move.before));
      show(cursor, true);
    };
    $("freezeMove").onclick = () => {
      if (!display.pauseMotion(!paused)) return setFreeze(false);
      paused = !paused;
      $("freezeMove").textContent = paused ? "Fortsetzen" : "Anhalten";
    };
  }
  function show(i, animate = false) {
    const m = history[i];
    if (!m) return;
    steps[cursor]?.removeAttribute("aria-current");
    cursor = i;
    preview = false;
    setFreeze(animate);
    const button = steps[i];
    button.setAttribute("aria-current", "step");
    const list = $("steps");
    const row = button.parentElement;
    if (
      row.offsetTop < list.scrollTop ||
      row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight
    )
      list.scrollTop =
        row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
    $("position").value = i;
    $("position").setAttribute(
      "aria-valuetext",
      button.getAttribute("aria-label"),
    );
    $("prev").disabled = !i;
    $("next").disabled = i === history.length - 1;
    display.draw(new Chess(m.after), null, m, animate ? m : null);
    if (cameraMode !== "board" && cameraMode !== "top") setCamera(m.to);
    detail();
    plot();
  }
  let pair;
  history.forEach((m, i) => {
    if (!(i % 2)) {
      pair = document.createElement("div");
      pair.className = "review-move-pair";
      const moveNumber = document.createElement("small");
      moveNumber.textContent = 1 + (i >> 1);
      pair.append(moveNumber);
      $("steps").append(pair);
    }
    const b = document.createElement("button");
    const notation = document.createElement("b");
    const indicator = document.createElement("span");
    notation.textContent = m.san;
    b.setAttribute(
      "aria-label",
      1 + (i >> 1) + (i % 2 ? " Schwarz " : " Weiß ") + m.san,
    );
    b.append(notation, indicator);
    b.onclick = () => show(i, !preview && i === cursor + 1);
    pair.append(b);
    steps.push(b);
  });
  $("prev").onclick = () => show(cursor - 1);
  $("next").onclick = () => show(cursor + 1, !preview);
  $("position").oninput = (e) => show(Number(e.target.value));
  canvas.onclick = (e) => {
    const rect = canvas.getBoundingClientRect();
    const fraction = (e.clientX - rect.left) / rect.width;
    show(
      Math.max(
        0,
        Math.min(history.length - 1, Math.round(fraction * history.length) - 1),
      ),
    );
  };
  $("alternative").onclick = () => {
    if (preview) return show(cursor);
    const position = new Chess(history[cursor].before);
    display.draw(position);
    const move = position.move(rows[cursor].bestMove);
    display.draw(position, null, move, move);
    preview = true;
    setFreeze(true);
    detail();
  };
  show(0);
  const fail = () => {
    stop();
    failed = true;
    $("progress").textContent = rows.length
      ? "Teilweise bewertet"
      : "Bewertung nicht verfügbar";
    detail();
  };
  try {
    worker = new Worker("/stockfish.wasm.js");
  } catch {
    fail();
    return stop;
  }
  let prev,
    score = 0,
    i = 0;
  function record(next) {
    if (prev) {
      const j = i - 1,
        r = classify(history[j], prev, next);
      r.book = opening(history, j);
      if (r.book) {
        r.grade = 0;
        r.loss = 0;
      }
      rows.push(r);
      const cell = steps[j].lastChild;
      const label = r.book ? "Buchzug" : grades[r.grade];
      cell.title = label;
      cell.style.backgroundColor = colors[r.grade];
      steps[j].setAttribute(
        "aria-label",
        steps[j].getAttribute("aria-label") + " · " + label,
      );
      for (const [col, name] of ["whiteQuality", "blackQuality"].entries()) {
        const results = rows.filter((_, k) => k % 2 === col);
        if (!results.length) continue;
        const accuracy =
          results.reduce(
            (sum, row) => sum + 100 * Math.exp(-row.loss / 230),
            0,
          ) / results.length;
        $(name).textContent = Math.round(accuracy) + " %";
      }
    }
    evaluations.push(next.value * (i % 2 ? -1 : 1));
    $("progress").textContent = rows.length + " / " + history.length + " Züge";
    detail();
    plot();
    prev = next;
    i++;
    if (i > history.length) {
      stop();
      return;
    }
    const pos = new Chess(history[i - 1].after);
    if (
      pos.isGameOver() ||
      (i === history.length &&
        history.filter(
          (m) =>
            m.after.split(" ").slice(0, 4).join(" ") ===
            pos.fen().split(" ").slice(0, 4).join(" "),
        ).length >= 3)
    )
      record({ value: pos.isCheckmate() ? -10000 : 0 });
    else search();
  }
  function search() {
    clearTimeout(watchdog);
    watchdog = setTimeout(fail, 25000);
    score = 0;
    worker.postMessage(
      "position startpos moves " +
        history
          .slice(0, i)
          .map((m) => m.lan)
          .join(" "),
    );
    worker.postMessage("go depth 12 nodes 65000");
  }
  worker.onerror = fail;
  worker.onmessage = ({ data }) => {
    const line = String(data);
    if (line === "uciok") {
      worker.postMessage("isready");
      return;
    }
    if (line === "readyok") {
      search();
      return;
    }
    const evalInfo = line.match(/score (cp|mate) (-?\d+)/);
    if (evalInfo)
      score =
        evalInfo[1] === "mate" ? Math.sign(+evalInfo[2]) * 10000 : +evalInfo[2];
    if (line.startsWith("bestmove ")) {
      const best = line.split(" ")[1];
      try {
        const pos = new Chess(i ? history[i - 1].after : history[0].before);
        record({ best, san: pos.move(best).san, value: score });
      } catch {
        fail();
      }
    }
  };
  watchdog = setTimeout(fail, 25000);
  worker.postMessage("uci");
  return stop;
}
