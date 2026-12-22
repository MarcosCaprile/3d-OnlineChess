import { Chess } from "chess.js";
export function replay(moves) {
  const chess = new Chess();
  for (const move of moves) chess.move(move);
  return chess;
}
export function outcome(c) {
  if (c.isCheckmate()) return [c.turn() === "w" ? "b" : "w", "Schachmatt"];
  if (c.isStalemate()) return ["d", "Patt"];
  if (c.isInsufficientMaterial()) return ["d", "Zu wenig Material"];
  if (c.isThreefoldRepetition()) return ["d", "Stellungswiederholung"];
  if (c.isDrawByFiftyMoves()) return ["d", "50-Züge-Regel"];
}
export function timeout(c) {
  const winner = c.turn() === "w" ? "b" : "w";
  const pieces = c
    .board()
    .flat()
    .filter((p) => p && p.type !== "k");
  const own = pieces.filter((p) => p.color === winner);
  const possible =
    own.length > 0 && (pieces.length > 1 || "prq".includes(own[0].type));
  return [
    possible ? winner : "d",
    possible ? "Zeit abgelaufen" : "Zeit abgelaufen · kein Mattmaterial",
  ];
}
export function elo(w, b, result) {
  return Math.round(
    32 *
      ((result === "w" ? 1 : result === "b" ? 0 : 0.5) -
        1 / (1 + 10 ** ((b - w) / 400))),
  );
}
