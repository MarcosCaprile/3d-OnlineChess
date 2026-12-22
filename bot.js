import { Chess } from "chess.js";
const value = { k: 0, q: 900, r: 500, b: 325, n: 310, p: 100 };
export function choose(fen, level) {
  const c = new Chess(fen);
  const moves = c.moves({ verbose: true });
  if (!level) return moves[Math.floor(Math.random() * moves.length)];
  function score(m) {
    const center =
      7 - Math.abs(m.to.charCodeAt(0) - 100.5) - Math.abs(+m.to[1] - 4.5);
    return m.san.includes("#")
      ? 100000
      : (value[m.captured] || 0) +
          (m.promotion ? value[m.promotion] - 100 : 0) +
          center * 5 +
          (m.san.includes("+") ? 30 : 0) +
          (m.isKingsideCastle() ? 60 : 0);
  }
  let best = -Infinity,
    choice;
  for (const m of moves) {
    let s = score(m) + Math.random() * (level === 1 ? 70 : 12);
    if (level === 2) {
      c.move(m);
      const replies = c.moves({ verbose: true });
      if (replies.length) s -= Math.max(...replies.map(score));
      else if (!c.inCheck()) s = 0;
      c.undo();
    }
    if (s > best) {
      best = s;
      choice = m;
    }
  }
  return choice;
}
