import { skins } from "./settings.js";
import { emblem } from "./symbols.js";
import { impact } from "./effects.js";
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
const host = document.querySelector("#board");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const files = "abcdefgh";
const point = (s) =>
  new T.Vector3(files.indexOf(s[0]) - 3.5, 0, 4.5 - Number(s[1]));
const mat = (color, roughness = 0.32, metalness = 0.16) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
const ivory = mat(0xecdac4, 0.24),
  ink = mat(0x142140, 0.23, 0.38);
function add(parent, geo, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
const box = (x, y, z) => new T.BoxGeometry(x, y, z);
function model(type, color, skin) {
  const g = new T.Group(),
    m = skin
      ? mat(
          skins[skin][color],
          skin === 3 ? 0.16 : 0.26,
          skin === 2 ? 0.55 : 0.22,
        )
      : color === "w"
        ? ivory
        : ink;
  if (skin === 1 || skin === 3) m.flatShading = true;
  function lathe(profile) {
    add(
      g,
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        skins[skin].sides,
      ),
      m,
    );
  }
  const ball = (r, y, x = 0, z = 0) =>
    add(g, new T.SphereGeometry(r, 28, 18), m, x, y, z);
  lathe([
    [0, 0],
    [0.32, 0],
    [0.36, 0.035],
    [0.365, 0.09],
    [0.35, 0.13],
    [0.3, 0.15],
    [0.3, 0.17],
    [0.32, 0.19],
    [0.31, 0.22],
    [0.24, 0.26],
    [0, 0.26],
  ]);
  if (type === "n") {
    const shape = new T.Shape();
    const pts = [
      [-0.28, 0.25],
      [-0.32, 0.49],
      [-0.28, 0.75],
      [-0.18, 0.97],
      [-0.04, 1.1],
      [0.05, 1.22],
      [0.09, 1.07],
      [0.19, 1],
      [0.35, 0.77],
      [0.33, 0.68],
      [0.24, 0.66],
      [0.09, 0.75],
      [0.01, 0.76],
      [0.06, 0.62],
      [0.21, 0.43],
      [0.24, 0.25],
    ];
    pts.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    shape.closePath();
    add(
      g,
      new T.ExtrudeGeometry(shape, {
        depth: 0.15,
        bevelSegments: 5,
        bevelSize: 0.038,
        bevelThickness: 0.062,
      }),
      m,
      0,
      0,
      -0.075,
    );
    for (const z of [-0.14, 0.14]) ball(0.029, 0.96, 0.104, z);
    g.rotation.y = color === "w" ? 0.54 : Math.PI + 0.54;
  } else if (type === "r") {
    lathe([
      [0.26, 0.24],
      [0.24, 0.35],
      [0.22, 0.71],
      [0.29, 0.76],
      [0.31, 0.8],
      [0.31, 0.91],
      [0, 0.91],
    ]);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      add(
        g,
        box(0.145, 0.15, 0.13),
        m,
        0.24 * Math.sin(a),
        0.97,
        0.24 * Math.cos(a),
      ).rotation.y = a;
    }
  } else {
    const h = { p: 0.53, b: 0.73, q: 0.88, k: 0.95 }[type];
    lathe([
      [0.25, 0.25],
      [0.21, 0.29],
      [0.16, 0.37],
      [0.125, h - 0.12],
      [0.14, h - 0.06],
      [0.24, h],
      [0.25, h + 0.035],
      [0.22, h + 0.07],
      [0.16, h + 0.08],
      [0, h + 0.08],
    ]);
    if (type === "p") ball(0.222, h + 0.26);
    if (type === "b") {
      lathe([
        [0.13, 0.8],
        [0.21, 0.88],
        [0.22, 0.98],
        [0.18, 1.08],
        [0, 1.32],
      ]);
      ball(0.065, 1.3);
    }
    if (type === "q") {
      lathe([
        [0.14, 0.94],
        [0.17, 1.06],
        [0.28, 1.27],
        [0.26, 1.29],
        [0, 1.25],
      ]);
      for (let i = 0; i < 9; i++)
        ball(
          0.039,
          1.3,
          0.253 * Math.sin((i * 6.283) / 9),
          0.253 * Math.cos((i * 6.283) / 9),
        );
      ball(0.11, 1.3);
    }
    if (type === "k") {
      lathe([
        [0.15, 1],
        [0.22, 1.08],
        [0.26, 1.25],
        [0.24, 1.31],
        [0, 1.34],
      ]);
      add(g, box(0.087, 0.36, 0.09), m, 0, 1.47);
      add(g, box(0.275, 0.083, 0.09), m, 0, 1.51);
    }
  }
  if (type === "p") g.scale.setScalar(0.85);
  if (skin === 2 || skin === 4) {
    const trim = mat(skin === 2 ? 0xffba39 : 0xbd84ff, 0.18, 0.52);
    for (const y of [0.14, 0.21]) {
      add(
        g,
        new T.TorusGeometry(y === 0.14 ? 0.319 : 0.307, 0.021, 8, 36),
        trim,
        0,
        y,
      ).rotation.x = Math.PI / 2;
    }
  }
  return g;
}
export function board(onTap) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return flat(onTap);
  }
  host.append(renderer.domElement);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.61;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(29, 1, 0.1, 80);
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.56;
  const light = new T.DirectionalLight(0xfffaff, 1.65);
  light.position.set(-4, 9, 5);
  scene.add(light);
  const rim = new T.DirectionalLight(0x9acfff, 2.5);
  rim.position.set(3, 3, -6);
  scene.add(rim);
  add(scene, box(8.52, 0.31, 8.52), mat(0x122959, 0.25, 0.5), 0, -0.245);
  add(scene, box(8.46, 0.06, 8.46), mat(0x3e68b0, 0.2, 0.6), 0, -0.092);
  add(scene, box(8.42, 0.06, 8.42), mat(0x193974), 0, -0.06);
  const squares = {},
    models = {},
    pieces = {},
    marks = new T.Group();
  scene.add(marks);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d"),
    gradient = ctx.createRadialGradient(64, 64, 15, 64, 64, 64);
  gradient.addColorStop(0, "#000b");
  gradient.addColorStop(0.55, "#00112c55");
  gradient.addColorStop(1, "#0000");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  });
  for (let i = 0; i < 64; i++) {
    const s = files[i % 8] + (1 + (i >> 3)),
      p = point(s);
    const base = ((i % 8) + (i >> 3)) % 2 ? 0x91a7be : 0x244475;
    const tile = add(
      scene,
      box(1, 0.04, 1),
      mat(base, 0.65, 0.03),
      p.x,
      -0.02,
      p.z,
    );
    tile.userData = { s, base };
    squares[s] = tile;
  }
  let yaw = 0.56,
    angle = 0.66,
    side = 0,
    frame,
    transition,
    animation;
  const corners = [-4.32, 4.32].flatMap((x) =>
    [-4.32, 4.32].flatMap((z) =>
      [-0.45, 1.18].map((y) => new T.Vector3(x, y, z)),
    ),
  );
  function position() {
    const dir = new T.Vector3(
      Math.sin(yaw) * Math.cos(angle),
      Math.sin(angle),
      Math.cos(yaw) * Math.cos(angle),
    );
    const center = new T.Vector3(0, 0.35, 0);
    camera.position.copy(dir).multiplyScalar(15).add(center);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    let distance = 0;
    for (const corner of corners) {
      const p = corner
        .clone()
        .sub(center)
        .applyQuaternion(camera.quaternion.clone().invert());
      distance = Math.max(
        distance,
        p.z +
          (Math.max(Math.abs(p.x) / camera.aspect, Math.abs(p.y)) /
            Math.tan((camera.fov * Math.PI) / 360)) *
            1.02,
      );
    }
    camera.position.copy(dir).multiplyScalar(distance).add(center);
    camera.updateMatrixWorld();
  }
  const burst = impact(scene);
  let palette = { w: 0, b: 0 };
  function paint() {
    cancelAnimationFrame(frame);
    const now = performance.now();
    if (transition) {
      const t = Math.min(1, (now - transition.start) / 480),
        f = t * t * (3 - 2 * t);
      yaw = transition.y + transition.dy * f;
      angle = transition.a + transition.da * f;
      if (t === 1) transition = null;
    }
    if (animation) {
      const t = Math.min(1, (now - animation.start) / animation.duration);
      animation.update(t);
      if (t === 1) animation = null;
    }
    position();
    for (const obj of Object.values(pieces)) {
      obj.children[0].visible = angle < 1.28;
      obj.children[1].visible = angle < 1.28;
      obj.children[2].visible = angle >= 1.28;
    }
    renderer.render(scene, camera);
    if (animation || transition) frame = requestAnimationFrame(paint);
  }
  new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    paint();
  }).observe(host);
  function view(mode, black) {
    if (black !== undefined) side = black ? Math.PI : 0;
    const y = mode === "home" ? 0.56 : mode === "flip" ? yaw + Math.PI : side;
    const a =
      mode === "home"
        ? 0.66
        : mode === "top"
          ? 1.569
          : mode === "flip"
            ? angle
            : 1.04;
    if (reduced) {
      yaw = y;
      angle = a;
    } else
      transition = {
        start: performance.now(),
        y: yaw,
        a: angle,
        dy: Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)),
        da: a - angle,
      };
    paint();
  }
  const ray = new T.Raycaster();
  let drag;
  host.onpointerdown = (e) => {
    host.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw, angle };
    transition = null;
  };
  host.onpointermove = (e) => {
    if (!drag) return;
    const x = e.clientX - drag.x,
      y = e.clientY - drag.y;
    if (Math.hypot(x, y) > 7 || drag.moved) {
      drag.moved = true;
      yaw = drag.yaw - x * 0.009;
      angle = T.MathUtils.clamp(drag.angle + y * 0.007, 0.32, 1.569);
      paint();
    }
  };
  host.onpointercancel = () => (drag = null);
  host.onpointerup = (e) => {
    const tap = drag && !drag.moved;
    drag = null;
    if (!tap) return;
    const rect = host.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: ((e.clientX - rect.x) * 2) / rect.width - 1,
        y: 1 - ((e.clientY - rect.y) * 2) / rect.height,
      },
      camera,
    );
    const hit = ray.intersectObjects(
      [
        ...Object.values(pieces).flatMap((p) =>
          p.children.filter((x) => x.visible && x !== p.children[1]),
        ),
        ...Object.values(squares),
      ],
      true,
    )[0];
    if (hit) {
      let obj = hit.object;
      while (obj && !obj.userData.s) obj = obj.parent;
      if (obj) onTap(obj.userData.s);
    }
  };
  const dot = new T.CircleGeometry(0.15, 36),
    ring = new T.RingGeometry(0.39, 0.46, 40),
    green = new T.MeshBasicMaterial({ color: 0x13ff85 });
  function draw(chess, selected, last, move) {
    if (animation) {
      animation.update(1);
      animation = null;
    }
    marks.clear();
    for (const s in squares)
      squares[s].material.color.set(
        s === selected
          ? 0x4adeae
          : last && [last.from, last.to].includes(s)
            ? 0x63ac9c
            : squares[s].userData.base,
      );
    if (selected)
      for (const m of chess.moves({ square: selected, verbose: true })) {
        const p = point(m.to);
        add(marks, m.captured ? ring : dot, green, p.x, 0.012, p.z).rotation.x =
          -Math.PI / 2;
      }
    const old = { ...pieces },
      motions = [];
    for (const s in pieces) {
      scene.remove(pieces[s]);
      delete pieces[s];
    }
    for (const p of chess.board().flat().filter(Boolean)) {
      const s = p.square,
        skin = palette[p.color],
        k = p.color + p.type + skin;
      if (!models[k]) {
        const group = new T.Group();
        group.add(model(p.type, p.color, skin));
        add(
          group,
          new T.PlaneGeometry(1.23, 1.23),
          shadow,
          0,
          0.005,
        ).rotation.x = -Math.PI / 2;
        const symbol = emblem(p.type, p.color, skins[skin][p.color]);
        symbol.position.y = 0.12;
        symbol.scale.setScalar(0.98);
        group.add(symbol);
        models[k] = group;
      }
      const obj = models[k].clone();
      obj.userData.s = s;
      obj.position.copy(point(s));
      scene.add(obj);
      pieces[s] = obj;
      if (chess.inCheck() && p.type === "k" && p.color === chess.turn())
        squares[s].material.color.set(0xff6863);
      if (move && move.to === s)
        motions.push([
          obj,
          point(move.from),
          point(s),
          move.piece === "n" ? 1.26 : 0.32,
        ]);
      if (
        move &&
        move.piece === "k" &&
        Math.abs(move.to.charCodeAt(0) - move.from.charCodeAt(0)) === 2 &&
        s === (move.to[0] === "g" ? "f" : "d") + move.to[1]
      )
        motions.push([
          obj,
          point((move.to[0] === "g" ? "h" : "a") + s[1]),
          point(s),
          0.15,
        ]);
    }
    if (move && !reduced) {
      const victim =
        move.captured &&
        old[move.flags.includes("e") ? move.to[0] + move.from[1] : move.to];
      if (victim) scene.add(victim);
      animation = {
        start: performance.now(),
        duration: victim ? 660 : move.piece === "n" ? 510 : 365,
        update(progress) {
          const t = victim ? Math.min(1, progress * 1.65) : progress;
          for (const [obj, a, b, h] of motions) {
            obj.position.lerpVectors(a, b, t * t * (3 - 2 * t));
            obj.position.y = h * Math.sin(t * Math.PI);
            obj.rotation.z = (b.x - a.x) * 0.036 * Math.sin(2 * t * Math.PI);
          }
          if (victim) burst(victim, progress);
        },
      };
    }
    paint();
  }
  return {
    draw,
    view,
    skins(w, b) {
      palette = { w, b };
    },
  };
}
function flat(onTap) {
  let reverse = false,
    palette = { w: 0, b: 0 };
  host.classList.add("flat");
  host.innerHTML = "<div></div>";
  const grid = host.firstChild;
  return {
    skins(w, b) {
      palette = { w, b };
    },
    view(mode, black) {
      reverse = mode === "flip" ? !reverse : (black ?? reverse);
      grid.style.transform = reverse ? "rotate(180deg)" : "";
      for (const b of grid.children) b.style.transform = grid.style.transform;
    },
    draw(c, s, last) {
      const targets = s
        ? c.moves({ square: s, verbose: true }).map((m) => m.to)
        : [];
      grid.innerHTML = "";
      for (let i = 0; i < 64; i++) {
        const sq = files[i % 8] + (8 - (i >> 3)),
          p = c.get(sq),
          b = document.createElement("button");
        b.style.transform = grid.style.transform;
        b.style.background =
          s === sq
            ? "#58dbb0"
            : targets.includes(sq)
              ? "#49bf96"
              : [last?.from, last?.to].includes(sq)
                ? "#82b9b1"
                : ((i % 8) + (i >> 3)) % 2
                  ? "#5374a3"
                  : "#d6e5f2";
        b.style.color = p ? skins[palette[p.color]][p.color] : "";
        b.textContent = p ? "♚♛♜♝♞♟"["kqrbnp".indexOf(p.type)] : "";
        b.onclick = () => onTap(sq);
        grid.append(b);
      }
    },
  };
}
