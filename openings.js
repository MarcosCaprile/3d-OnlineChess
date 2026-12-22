// Common starting sequences in standard algebraic notation.
const lines = [
  ["Spanische Partie", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7"],
  ["Italienische Partie", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6"],
  ["Zweispringerspiel", "e4 e5 Nf3 Nc6 Bc4 Nf6"],
  ["Schottische Partie", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4"],
  ["Russische Verteidigung", "e4 e5 Nf3 Nf6"],
  ["Wiener Partie", "e4 e5 Nc3"],
  ["Königsgambit", "e4 e5 f4"],
  ["Sizilianische Verteidigung", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3"],
  ["Sizilianische Verteidigung", "e4 c5 Nf3 Nc6"],
  ["Französische Verteidigung", "e4 e6 d4 d5"],
  ["Caro-Kann", "e4 c6 d4 d5"],
  ["Skandinavische Verteidigung", "e4 d5 exd5 Qxd5"],
  ["Pirc-Verteidigung", "e4 d6 d4 Nf6 Nc3 g6"],
  ["Moderne Verteidigung", "e4 g6"],
  ["Aljechin-Verteidigung", "e4 Nf6"],
  ["Damengambit", "d4 d5 c4 e6 Nc3 Nf6"],
  ["Angenommenes Damengambit", "d4 d5 c4 dxc4"],
  ["Slawische Verteidigung", "d4 d5 c4 c6"],
  ["Londoner System", "d4 d5 Bf4"],
  ["Londoner System", "d4 Nf6 Nf3 d5 Bf4"],
  ["Königsindische Verteidigung", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6"],
  ["Nimzowitsch-Indisch", "d4 Nf6 c4 e6 Nc3 Bb4"],
  ["Englische Eröffnung", "c4 e5"],
  ["Englische Eröffnung", "c4 c5"],
  ["Englische Eröffnung", "c4 Nf6"],
  ["Réti-Eröffnung", "Nf3 d5 c4"],
  ["Réti-Eröffnung", "Nf3 Nf6"],
];
export function opening(history, i) {
  if (i >= 10) return null;
  const seq = history
    .slice(0, i + 1)
    .map((m) => m.san)
    .join(" ");
  const matches = lines.filter(([, line]) =>
    (line + " ").startsWith(seq + " "),
  );
  return matches.length === 1
    ? matches[0][0]
    : matches.length
      ? "Eröffnungstheorie"
      : null;
}
