import * as T from "three";
// Silhouettes in board space, with contrasting engraved details.
const paths = {
  p: [
    "M25 81Q24 71 33 67Q43 58 38 47A19 19 0 1 1 62 47Q57 58 67 67Q76 71 75 81Z",
    "M32 69H68",
  ],
  k: [
    "M22 82L26 69Q-3 31 32 35L42 39L46 29V21H36V13H46V5H54V13H64V21H54V29L58 39L68 35Q103 31 74 69L78 82Z",
    "M25 68Q50 60 75 68 M50 62Q44 41 36 38 M50 62Q56 41 64 38",
  ],
  q: [
    "M20 82L26 68L10 28L33 48L29 20L45 44L50 12L55 44L71 20L67 48L90 28L74 68L80 82Z",
    "M26 68Q50 59 74 68 M25 60Q50 50 75 60",
  ],
  r: [
    "M19 82V73L27 66V40L18 33V14H32V24H43V14H57V24H68V14H82V33L73 40V66L81 73V82Z",
    "M27 40H73 M27 66H73 M20 74H80",
  ],
  b: [
    "M18 82Q21 71 32 69L39 61Q7 42 46 20A7 7 0 1 1 54 20Q93 42 61 61L68 69Q79 71 82 82Z",
    "M38 61H62 M31 70H69 M50 43L63 27",
  ],
  n: [
    "M19 82Q18 60 43 48L39 40L23 52L10 43L19 28L35 17L35 6L48 14L60 9L59 19Q86 26 81 82Z",
    "M34 30L37 29 M54 26Q71 39 69 67 M23 73H77",
  ],
};
export function emblem(type, col, fill) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.scale(2.56, 2.56);
  ctx.translate(0, 4);
  ctx.lineJoin = ctx.lineCap = "round";
  const path = new Path2D(paths[type][0]);
  if (type === "q")
    for (const [x, y] of [
      [10, 28],
      [29, 20],
      [50, 12],
      [71, 20],
      [90, 28],
    ]) {
      path.moveTo(x + 4, y);
      path.arc(x, y, 4, 0, Math.PI * 2);
    }
  ctx.strokeStyle = col === "w" ? "#12223e" : "#f1f7ff";
  ctx.lineWidth = 7;
  ctx.stroke(path);
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.lineWidth = 3.5;
  ctx.stroke(new Path2D(paths[type][1]));
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return new T.Sprite(
    new T.SpriteMaterial({
      map: texture,
      toneMapped: false,
      transparent: true,
      depthWrite: false,
    }),
  );
}
