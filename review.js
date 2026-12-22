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
  return { grade, loss, best: prev.san };
}
export function review(panel, display, history, exit) {
  let cursor = 0,
    worker,
    watchdog;
  const rows = [];
  panel.className = "review";
  panel.innerHTML =
    '<div class="row"><h2>Partieanalyse</h2><small id="progress"></small></div><div id="quality"></div><div id="details"></div><div id="steps"></div><div class="actions"><button id="prev">Zurück</button><button id="next">Weiter</button></div><button id="endReview" class="primary">Zum Ergebnis</button><small>Stockfish 10 · Kurzanalyse · <a href="/stockfish-license" target="_blank">GPLv3</a> · <a href="https://github.com/niklasf/stockfish.js" target="_blank">Quellcode</a></small>';
  const $ = (s) => panel.querySelector("#" + s);
  const stop = () => {
    clearTimeout(watchdog);
    worker?.terminate();
  };
  $("endReview").onclick = () => {
    stop();
    exit();
  };
  function detail() {
    const move = history[cursor],
      r = rows[cursor];
    $("details").innerHTML =
      "<b>" +
      (cursor % 2 ? "Schwarz" : "Weiß") +
      " · " +
      move.san +
      "</b>" +
      (r
        ? '<strong style="color:' +
          colors[r.grade] +
          '">' +
          (r.book ? "Buchzug" : grades[r.grade]) +
          "</strong><p>" +
          (r.book ||
            (r.grade
              ? "Beste Alternative · " + r.best
              : "Beste Wahl der Engine") +
              " · " +
              (r.loss >= 9000
                ? "Mattfolge"
                : (r.loss / 100).toFixed(2).replace(".", ",") +
                  " Bauern Verlust")) +
          "</p>"
        : "<p>Bewertung steht aus</p>");
  }
  function show(i, animate = false) {
    const m = history[i];
    if (!m) return;
    $("steps").children[cursor]?.classList.remove("current");
    cursor = i;
    const row = $("steps").children[i];
    row.classList.add("current");
    $("steps").scrollTop =
      row.offsetTop - $("steps").clientHeight / 2 + row.clientHeight / 2;
    $("prev").disabled = !i;
    $("next").disabled = i === history.length - 1;
    display.draw(new Chess(m.after), null, m, animate ? m : null);
    detail();
  }
  history.forEach((m, i) => {
    const b = document.createElement("button");
    b.innerHTML =
      "<b>" +
      (1 + (i >> 1)) +
      (i % 2 ? "… " : ". ") +
      m.san +
      "</b><span>…</span>";
    b.onclick = () => show(i, i === cursor + 1);
    $("steps").append(b);
  });
  $("prev").onclick = () => show(cursor - 1);
  $("next").onclick = () => show(cursor + 1, true);
  show(0);
  const fail = () => {
    stop();
    $("progress").textContent = "Analyse gestoppt";
    $("details").innerHTML =
      "<p>Engine nicht verfügbar. Du kannst die Züge nachspielen.</p>";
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
      const cell = $("steps").children[j].lastChild;
      cell.textContent = r.book ? "Buchzug" : grades[r.grade];
      cell.style.color = colors[r.grade];
      if (cursor === j) detail();
      $("quality").textContent = ["Weiß", "Schwarz"]
        .map((name, col) => {
          const results = rows.filter((_, k) => k % 2 === col);
          const accuracy =
            results.reduce((a, x) => a + 100 * Math.exp(-x.loss / 230), 0) /
            results.length;
          return (
            name + " " + (results.length ? Math.round(accuracy) + " %" : "–")
          );
        })
        .join("   ·   ");
    }
    $("progress").textContent = rows.length + " / " + history.length;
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
