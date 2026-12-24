import { skins } from "./settings.js";
import { arenaFor, themedPiece } from "./themes.js";
import { stadiumRadius } from "./stadium.js";
import { animateModel, modelLibrary } from "./model-assets.js";
import { ending, studioCamera } from "./cinematics.js";
import { emblem } from "./symbols.js";
import { animateMove, captureEffect, impactRing } from "./effects.js";
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
const host = document.querySelector("#board");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const files = "abcdefgh";
const topAngle = 1.28;
const dragThreshold = 7;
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
  if (skins[skin].theme) return themedPiece(type, color, skins[skin]);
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
    g.rotation.y = color === "w" ? Math.PI / 2 : -Math.PI / 2;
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
function applyPieceLighting(model) {
  model.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = !object.material.transparent;
    object.receiveShadow = true;
  });
}
function swapModel(piece, model) {
  applyPieceLighting(model);
  piece.remove(piece.children[0]);
  piece.add(model);
  piece.children.unshift(piece.children.pop());
}

function makeReviewBadge() {
  const badge = document.createElement("span");
  badge.className = "move-grade-badge";
  badge.setAttribute("aria-hidden", "true");
  badge.hidden = true;
  return badge;
}
function styleReviewBadge(badge, mark) {
  badge.hidden = !mark;
  if (!mark) return;
  badge.textContent = mark.symbol;
  badge.style.backgroundColor = mark.color;
}

export function board(onTap, onDragStart, onDrop) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return flat(onTap, onDragStart, onDrop);
  }
  const reviewBadge = makeReviewBadge();
  host.append(renderer.domElement, reviewBadge);
  let moveMark;
  const badgePosition = new T.Vector3();
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.61;
  if (renderer.shadowMap) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(29, 1, 0.1, 80);
  const pmrem = new T.PMREMGenerator(renderer);
  const roomEnvironment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const arenaEnvironments = new Map();
  scene.environment = roomEnvironment;
  scene.environmentIntensity = 0.56;
  const light = new T.DirectionalLight(0xfffaff, 1.65);
  light.position.set(-4, 9, 5);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, {
    left: -5.7,
    right: 5.7,
    top: 5.7,
    bottom: -5.7,
    near: 0.1,
    far: 21,
  });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias = 0.024;
  light.shadow.bias = -0.00012;
  scene.add(light);
  const rim = new T.DirectionalLight(0x9acfff, 2.5);
  rim.position.set(3, 3, -6);
  scene.add(rim);
  const pendingModels = new Set();
  const assetLibrary = modelLibrary((asset) => {
    const [theme, notation] = asset.split("/");
    if (notation === "horizon") {
      paint();
      return;
    }
    for (const [key, template] of Object.entries(models)) {
      if (
        skins[Number(key.slice(2))]?.theme === theme &&
        notation === key[0] + "-" + key[1]
      )
        delete models[key];
    }
    pendingModels.add(asset);
    paint();
  });
  const boardBase = add(
    scene,
    box(8.52, 0.31, 8.52),
    mat(0x122959, 0.25, 0.5),
    0,
    -0.245,
  );
  const boardRim = add(
    scene,
    box(8.46, 0.06, 8.46),
    mat(0x3e68b0, 0.2, 0.6),
    0,
    -0.092,
  );
  const boardTrim = add(scene, box(8.42, 0.06, 8.42), mat(0x193974), 0, -0.06);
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
    tile.userData = { s, base, original: base };
    tile.receiveShadow = true;
    squares[s] = tile;
  }
  let yaw = 0.56,
    angle = 0.66,
    side = 0,
    frame,
    transition,
    animation,
    orbitZoom = 1,
    cameraMode = "game",
    planView = false,
    spectator = false,
    cinematic,
    studio,
    pausedAt;
  const bounds = (radius, bottom = -0.45, top = 1.65) =>
    [-radius, radius].flatMap((x) =>
      [-radius, radius].flatMap((z) =>
        [bottom, top].map((y) => new T.Vector3(x, y, z)),
      ),
    );
  const corners = bounds(4.32);
  const stadiumCorners = bounds(stadiumRadius, -0.85, 3.6);
  const inPlan = () => planView && angle >= topAngle;
  function position() {
    const stands = cameraMode === "stands";
    const stadium = cameraMode === "stadium";
    const blend = T.MathUtils.smoothstep(orbitZoom, 1.23, 2);
    const seatWeight = stands ? 1 - blend : 0;
    // Leave the stands above the roofline before moving outside the stadium.
    const rise = T.MathUtils.smoothstep(orbitZoom, 1, 1.23);
    const elevation = stands
      ? Math.max(angle, 0.56 * rise + 0.23 * blend)
      : angle;
    const fullView = stadium || stands;
    const boardFov =
      29 + 16 * (1 - T.MathUtils.smoothstep(elevation, 0.38, 0.66));
    const seatFov = Math.min(122, 79 + Math.max(0, 1.5 - camera.aspect) * 52);
    const fov = T.MathUtils.lerp(fullView ? 42 : boardFov, seatFov, seatWeight);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const dir = new T.Vector3(
      Math.sin(yaw) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(yaw) * Math.cos(elevation),
    );
    const center = new T.Vector3(
      0,
      fullView ? 0.65 - 0.4 * seatWeight : 0.35,
      0,
    );
    camera.position.copy(dir).multiplyScalar(15).add(center);
    camera.lookAt(center);
    const inverse = camera.quaternion.clone().invert();
    const spread = Math.tan((fov * Math.PI) / 360);
    let distance = 0;
    for (const corner of fullView ? stadiumCorners : corners) {
      const p = corner.clone().sub(center).applyQuaternion(inverse);
      distance = Math.max(
        distance,
        p.z +
          (Math.max(Math.abs(p.x) / camera.aspect, Math.abs(p.y)) * 1.06) /
            spread,
      );
    }
    const seatRadius = Math.min(
      6.72 / Math.max(Math.abs(Math.cos(yaw)), Math.abs(Math.sin(yaw))),
      7.9,
    );
    const seatDistance = seatRadius / Math.cos(elevation);
    const zoom = stands ? Math.min(orbitZoom, 1) : orbitZoom;
    const fitted = T.MathUtils.lerp(distance, seatDistance, seatWeight);
    camera.position
      .copy(dir)
      .multiplyScalar(fitted * zoom)
      .add(center);
    camera.updateMatrixWorld();
  }
  let palette = { w: 0, b: 0 };
  let compactMove = false;
  const arenas = new Map();
  let activeArena;
  let plainTiles;
  let shadowsDirty = true;
  function applyTileMaps(tile, arena) {
    const { map, normalMap, roughnessMap } = arena?.userData ?? {};
    const material = tile.material;
    material.map = plainTiles ? null : (map ?? null);
    material.normalMap = plainTiles ? null : (normalMap ?? null);
    material.roughnessMap = plainTiles ? null : (roughnessMap ?? null);
    material.roughness = roughnessMap && !plainTiles ? 1 : 0.65;
    material.normalScale.set(0.55, 0.55);
    material.needsUpdate = true;
  }
  function paint() {
    cancelAnimationFrame(frame);
    const now = performance.now();
    const updateShadows =
      shadowsDirty ||
      (animation && pausedAt === undefined) ||
      (cinematic &&
        now <= cinematic.start + (cinematic.sequence?.duration ?? 0));
    if (transition) {
      const t = Math.min(1, (now - transition.start) / 480),
        f = t * t * (3 - 2 * t);
      yaw = transition.y + transition.dy * f;
      angle = transition.a + transition.da * f;
      if (t === 1) transition = null;
    }
    if (animation) {
      const t = Math.min(
        1,
        ((pausedAt ?? now) - animation.start) / animation.duration,
      );
      animation.update(t, inPlan());
      if (t === 1) animation = null;
    }
    if (!animation && !cinematic && !drag && pendingModels.size) {
      for (const piece of Object.values(pieces)) {
        const { theme, color, type } = piece.userData;
        if (!pendingModels.has(theme + "/" + color + "-" + type)) continue;
        const shape = assetLibrary.piece(theme, color, type);
        if (!shape) continue;
        piece.userData.modelHeight = new T.Box3().setFromObject(shape).max.y;
        swapModel(piece, shape);
        shadowsDirty = true;
      }
      pendingModels.clear();
    }
    position();
    const inEnding = cinematic && now >= cinematic.start;
    let topDown = inPlan() && !inEnding && (!studio || studio.type === "board");
    if (inEnding) {
      const shot = cinematic;
      shot.sequence ??= ending(scene, shot.kings, shot.attackers, shot.options);
      const t = Math.min(1, (now - shot.start) / shot.sequence.duration);
      shot.sequence.update(t, camera);
      if (t >= 0.69 && !shot.signaled) {
        shot.signaled = true;
        shot.reveal();
      }
      if (spectator && t === 1) {
        shot.sequence.dispose();
        cinematic = null;
        shadowsDirty = true;
        topDown = inPlan();
        position();
      }
    } else if (studio) {
      studioCamera(camera, studio.point, studio.type, yaw);
    }
    if (activeArena) activeArena.visible = !topDown;
    if (plainTiles !== topDown) {
      shadowsDirty = true;
      plainTiles = topDown;
      if (renderer.shadowMap) renderer.shadowMap.enabled = !topDown;
      for (const tile of Object.values(squares))
        applyTileMaps(tile, activeArena);
    }
    if (scene.fog) {
      const offset = camera.position.length();
      scene.fog.near = offset + 1.8;
      scene.fog.far = offset + 10;
    }
    const idle = (object) => {
      if (!object.userData.idle) return;
      const drift = Math.sin(now / 660 + (object.userData.phase ?? 0));
      object.rotation.y = object.userData.restYaw + 0.12 * drift;
      object.position.y = object.userData.idleY + drift * 0.021;
    };
    for (const obj of Object.values(pieces)) {
      obj.children[0].visible = !topDown;
      obj.children[1].visible = !topDown;
      obj.children[2].visible = topDown;
      if (!reduced && !topDown && obj.userData.theme)
        obj.children[0].traverse(idle);
    }
    if (!reduced && !topDown) activeArena?.traverse(idle);
    const haze = scene.fog;
    if (topDown || cameraMode === "stadium") scene.fog = null;
    const theme = skins[palette.w].theme;
    const horizon = assetLibrary.horizon(theme);
    if (horizon && !arenaEnvironments.has(theme))
      arenaEnvironments.set(theme, pmrem.fromEquirectangular(horizon).texture);
    scene.background = topDown ? null : horizon;
    scene.environment = topDown
      ? roomEnvironment
      : (arenaEnvironments.get(theme) ?? roomEnvironment);
    scene.backgroundIntensity = 0.87;
    if (!topDown && renderer.shadowMap && (updateShadows || shadowsDirty)) {
      renderer.shadowMap.needsUpdate = true;
      shadowsDirty = false;
    }
    renderer.render(scene, camera);
    scene.fog = haze;
    if (moveMark && pieces[moveMark.square]) {
      const piece = pieces[moveMark.square];
      badgePosition.copy(piece.position);
      badgePosition.y += topDown ? 0.3 : piece.userData.modelHeight + 0.14;
      badgePosition.project(camera);
      reviewBadge.style.left = (badgePosition.x + 1) * 50 + "%";
      reviewBadge.style.top = (1 - badgePosition.y) * 50 + "%";
      reviewBadge.classList.toggle("grade-top-view", topDown);
    }
    if (
      (animation && pausedAt === undefined) ||
      transition ||
      (cinematic &&
        now < cinematic.start + (cinematic.sequence?.duration ?? 0)) ||
      (!document.hidden &&
        !reduced &&
        !topDown &&
        (palette.w >= 5 || palette.b >= 5))
    )
      frame = requestAnimationFrame(paint);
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
    if (mode !== "flip") {
      orbitZoom = 1;
      planView = mode === "top";
      cameraMode = mode === "stadium" || mode === "stands" ? mode : "game";
    }
    const y =
      mode === "flip"
        ? yaw + Math.PI
        : side +
          ({ stands: -0.17, stadium: 0.54, film: 0.38, home: 0.56 }[mode] ?? 0);
    const a =
      mode === "flip"
        ? angle
        : ({ stands: 0.3, stadium: 1.05, film: 0.34, home: 0.66, top: 1.569 }[
            mode
          ] ?? 1.04);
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
  function zoomBy(factor) {
    orbitZoom = T.MathUtils.clamp(orbitZoom * factor, 0.7, 2);
    paint();
  }
  host.addEventListener(
    "wheel",
    (event) => {
      if (cinematic || planView) return;
      event.preventDefault();
      zoomBy(Math.exp(event.deltaY * 0.001));
    },
    { passive: false },
  );
  host.tabIndex = 0;
  host.onkeydown = (event) => {
    if (cinematic || planView) return;
    const steps = {
      ArrowLeft: [-0.13, 0],
      ArrowRight: [0.13, 0],
      ArrowUp: [0, 0.1],
      ArrowDown: [0, -0.1],
    };
    const step = steps[event.key];
    if (step) {
      event.preventDefault();
      transition = null;
      yaw += step[0];
      angle = T.MathUtils.clamp(angle + step[1], 0.31, 1.569);
      paint();
    } else if (event.key === "+" || event.key === "-") {
      event.preventDefault();
      zoomBy(event.key === "+" ? 0.89 : 1.12);
    }
  };
  const ray = new T.Raycaster();
  const boardPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const cursor = new T.Vector3();
  let drag, pinch;
  function pinchDistance() {
    return Math.hypot(
      pinch.second.x - pinch.first.x,
      pinch.second.y - pinch.first.y,
    );
  }
  function aim(e) {
    const rect = host.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: ((e.clientX - rect.x) * 2) / rect.width - 1,
        y: 1 - ((e.clientY - rect.y) * 2) / rect.height,
      },
      camera,
    );
  }
  function squareAt(e, includePieces = false) {
    aim(e);
    const targets = Object.values(squares);
    if (includePieces)
      for (const piece of Object.values(pieces))
        targets.push(piece.children[inPlan() ? 2 : 0]);
    let obj = ray.intersectObjects(targets, true)[0]?.object;
    while (obj && !obj.userData.s) obj = obj.parent;
    return obj?.userData.s;
  }
  host.onpointerdown = (e) => {
    if (cinematic || e.button !== 0) return;
    if (drag) {
      if (planView || pinch || e.pointerType !== "touch") return;
      host.setPointerCapture(e.pointerId);
      pinch = {
        first: {
          id: drag.id,
          x: drag.currentX ?? drag.x,
          y: drag.currentY ?? drag.y,
        },
        second: { id: e.pointerId, x: e.clientX, y: e.clientY },
      };
      pinch.distance = pinchDistance();
      drag.moved = true;
      return;
    }
    host.setPointerCapture(e.pointerId);
    const topDown = planView;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw,
      angle,
      topDown,
      from: topDown && !spectator ? squareAt(e) : null,
    };
    transition = null;
  };
  host.onpointermove = (e) => {
    if (pinch) {
      const pointer =
        pinch.first.id === e.pointerId
          ? pinch.first
          : pinch.second.id === e.pointerId
            ? pinch.second
            : null;
      if (!pointer) return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      const distance = pinchDistance();
      if (distance > 4 && pinch.distance > 4) zoomBy(pinch.distance / distance);
      pinch.distance = distance;
      return;
    }
    if (drag?.id !== e.pointerId) return;
    drag.currentX = e.clientX;
    drag.currentY = e.clientY;
    const x = e.clientX - drag.x;
    const y = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(x, y) <= dragThreshold) return;
      drag.moved = true;
      if (drag.from && onDragStart(drag.from)) drag.piece = pieces[drag.from];
    }

    if (!drag.topDown) {
      yaw = drag.yaw - x * 0.009;
      angle = T.MathUtils.clamp(drag.angle + y * 0.007, 0.32, 1.569);
      paint();
    } else if (drag.piece && pieces[drag.from] === drag.piece) {
      aim(e);
      if (ray.ray.intersectPlane(boardPlane, cursor)) {
        drag.piece.position.copy(cursor);
        drag.piece.position.y = 0.15;
        paint();
      }
    }
  };
  function endDrag(e) {
    if (
      pinch &&
      (pinch.first.id === e.pointerId || pinch.second.id === e.pointerId)
    ) {
      pinch = null;
      drag = null;
      return;
    }
    if (drag?.id !== e.pointerId) return;
    const gesture = drag;
    drag = null;
    if (gesture.piece && pieces[gesture.from] === gesture.piece) {
      gesture.piece.position.copy(point(gesture.from));
      paint();
    }
    return gesture;
  }
  host.onpointercancel = host.onlostpointercapture = endDrag;
  host.onpointerup = (e) => {
    const gesture = endDrag(e);
    if (!gesture) return;
    if (gesture.piece) {
      const to = squareAt(e);
      if (to) onDrop(gesture.from, to);
    } else if (!gesture.moved) {
      const square = squareAt(e, !gesture.topDown);
      if (square) onTap(square);
    }
  };
  const dot = new T.CircleGeometry(0.15, 36),
    ring = new T.RingGeometry(0.39, 0.46, 40),
    green = new T.MeshBasicMaterial({ color: 0x13ff85 });
  function draw(chess, selected, last, move) {
    shadowsDirty = true;
    if (cinematic) {
      cinematic.sequence?.dispose();
      cinematic = null;
    }
    if (studio && last) studio.point = point(last.to);
    moveMark = null;
    reviewBadge.hidden = true;
    if (animation) {
      animation.update(1);
      animation = null;
    }
    pausedAt = undefined;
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
    let moving;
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
        const shape =
          assetLibrary.piece(skins[skin].theme, p.color, p.type) ??
          model(p.type, p.color, skin);
        applyPieceLighting(shape);
        group.add(shape);
        group.userData.modelHeight = new T.Box3().setFromObject(shape).max.y;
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
      obj.userData.type = p.type;
      obj.userData.theme = skins[skin].theme;
      obj.userData.color = p.color;
      obj.position.copy(point(s));
      scene.add(obj);
      pieces[s] = obj;
      if (chess.inCheck() && p.type === "k" && p.color === chess.turn())
        squares[s].material.color.set(0xff6863);
      if (move && move.to === s) {
        moving = {
          piece: obj,
          from: point(move.from),
          to: point(s),
          type: move.piece,
        };
        motions.push(moving);
      }
      if (
        move &&
        move.piece === "k" &&
        Math.abs(move.to.charCodeAt(0) - move.from.charCodeAt(0)) === 2 &&
        s === (move.to[0] === "g" ? "f" : "d") + move.to[1]
      )
        motions.push({
          piece: obj,
          from: point((move.to[0] === "g" ? "h" : "a") + s[1]),
          to: point(s),
          type: "r",
        });
    }
    if (move && !reduced) {
      const victim =
        move.captured &&
        old[move.flags.includes("e") ? move.to[0] + move.from[1] : move.to];
      const capture =
        victim && moving ? captureEffect(scene, moving, victim) : null;
      const updates = capture
        ? [capture]
        : motions.map((motion) => animateMove(scene, motion));
      const checkedKing =
        chess.inCheck() && !chess.isCheckmate()
          ? Object.values(pieces).find(
              (p) =>
                p.userData.type === "k" && p.userData.color === chess.turn(),
            )
          : null;
      const originalPawn =
        move.promotion && moving && old[move.from]?.children[0].clone();
      let promoted = false;
      const promotedModel = originalPawn && moving.piece.children[0];
      if (originalPawn) swapModel(moving.piece, originalPawn);
      const promotion =
        originalPawn &&
        impactRing(
          scene,
          moving.to,
          new T.Color(skins[palette[move.color]][move.color]),
          0.56,
          0.62,
        );
      const passingMark =
        move.flags.includes("e") && victim
          ? impactRing(scene, victim.position, 0x92e4e6, 0.26, 0.24)
          : null;
      const clips = motions
        .map(({ piece }) =>
          animateModel(piece.children[0], capture ? "capture" : "move"),
        )
        .filter(Boolean);
      if (victim) {
        const defeated = animateModel(victim.children[0], "captured");
        if (defeated)
          clips.push((time) =>
            defeated(T.MathUtils.clamp((time - 0.4) / 0.6, 0, 1)),
          );
      }
      const duration = capture
        ? 810
        : { p: 390, r: 520, b: 530, n: 530, q: 480, k: 530 }[move.piece];
      animation = {
        start: performance.now(),
        duration: compactMove || inPlan() ? Math.min(duration, 285) : duration,
        update(progress, topDown) {
          for (const update of updates) update(progress, topDown);
          for (const clip of clips) clip(progress);
          passingMark?.(progress);
          if (promotion) {
            promotion(progress);
            if (!promoted && progress >= 0.63) {
              promoted = true;
              swapModel(moving.piece, promotedModel);
            }
            if (!topDown)
              moving.piece.scale.setScalar(
                promoted
                  ? 0.35 + 0.65 * T.MathUtils.smoothstep(progress, 0.63, 0.97)
                  : 1 - 0.65 * T.MathUtils.smoothstep(progress, 0.48, 0.63),
              );
          }
          if (checkedKing && !topDown) {
            const startled = T.MathUtils.clamp((progress - 0.63) / 0.37, 0, 1);
            checkedKing.position.y = 0.37 * Math.sin(startled * Math.PI);
            checkedKing.rotation.z = 0.15 * Math.sin(startled * Math.PI * 2);
          }
        },
      };
    }
    paint();
  }
  return {
    draw,
    view,
    spectator(enabled) {
      if (spectator && !enabled && cinematic) {
        cinematic.sequence?.dispose();
        cinematic = null;
        paint();
      }
      spectator = enabled;
      if (!enabled) {
        orbitZoom = 1;
        pinch = null;
        drag = null;
      }
    },
    motion(compact) {
      compactMove = compact;
    },
    pauseMotion(pause) {
      if (!animation) return false;
      const now = performance.now();
      if (pause) pausedAt = now;
      else if (pausedAt !== undefined) {
        animation.start += now - pausedAt;
        pausedAt = undefined;
      }
      paint();
      return true;
    },
    studio(type, square) {
      studio = type === "board" ? null : { type, point: point(square) };
      paint();
    },
    ending(chess, options, reveal) {
      if (reduced) return false;
      const kings = {};
      for (const piece of Object.values(pieces))
        if (piece.userData.type === "k") kings[piece.userData.color] = piece;
      if (!kings.w || !kings.b) return false;
      const target = kings[chess.turn()].userData.s;
      const attackers =
        options.reason === "Schachmatt"
          ? chess.attackers(target, options.result).map(point)
          : [];
      const start = animation
        ? animation.start + animation.duration
        : performance.now();
      cinematic = { start, kings, attackers, options, reveal };
      paint();
      return true;
    },
    supportsStudio: true,
    reviewMark(mark) {
      if (
        moveMark?.square === mark?.square &&
        moveMark?.symbol === mark?.symbol
      )
        return;
      moveMark = mark;
      styleReviewBadge(reviewBadge, mark);
      paint();
    },
    skins(w, b) {
      palette = { w: skins[w] ? w : 0, b: skins[b] ? b : 0 };
      assetLibrary.preload(skins[palette.w].theme, "w");
      assetLibrary.preload(skins[palette.b].theme, "b");
      const theme = skins[palette.w].theme;
      assetLibrary.preloadArena(theme);
      if (!arenas.has(theme)) arenas.set(theme, arenaFor(theme));
      const arena = arenas.get(theme);
      if (activeArena === arena) return;
      if (activeArena) scene.remove(activeArena);
      activeArena = arena;
      host.dataset.arena = theme ?? "classic";
      scene.add(arena);
      const { trim, base, tiles, lighting } = arena.userData;
      boardBase.material.color.set(base ?? 0x122959);
      boardTrim.material.color.set(base ?? 0x193974);
      boardRim.material.color.set(trim ?? 0x3e68b0);
      light.color.set(lighting?.key ?? 0xfffaff);
      light.intensity = lighting?.intensity ?? 1.65;
      rim.color.set(lighting?.rim ?? 0x9acfff);
      renderer.toneMappingExposure = lighting?.exposure ?? 0.61;
      scene.fog = lighting ? new T.Fog(lighting.fog, 15, 30) : null;
      for (const [i, tile] of Object.values(squares).entries()) {
        tile.userData.base =
          tiles?.[((i % 8) + (i >> 3)) % 2] ?? tile.userData.original;
        applyTileMaps(tile, arena);
      }
    },
  };
}
function flat(onTap, onDragStart, onDrop) {
  let reverse = false,
    palette = { w: 0, b: 0 };
  host.classList.add("flat");
  host.innerHTML = "<div></div>";
  const grid = host.firstChild;
  const reviewBadge = makeReviewBadge();
  let drag;
  const squareAt = (e) => {
    const square = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest("[data-square]");
    return grid.contains(square) ? square.dataset.square : undefined;
  };
  host.onpointerdown = (e) => {
    if (drag || e.button !== 0) return;
    const from = squareAt(e);
    if (!from) return;
    host.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, from, x: e.clientX, y: e.clientY };
  };
  host.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= dragThreshold)
        return;
      drag.moved = true;
      if (onDragStart(drag.from)) {
        const square = grid.querySelector('[data-square="' + drag.from + '"]');
        const ghost = document.createElement("span");
        const style = getComputedStyle(square);
        ghost.className = "dragged-piece";
        ghost.textContent = square.textContent;
        ghost.style.color = style.color;
        ghost.style.fontSize = style.fontSize;
        square.classList.add("drag-origin");
        host.append(ghost);
        drag.ghost = ghost;
        drag.square = square;
      }
    }
    if (drag.ghost) {
      drag.ghost.style.left = e.clientX + "px";
      drag.ghost.style.top = e.clientY + "px";
    }
  };
  function endDrag(e) {
    if (drag?.id !== e.pointerId) return;
    const gesture = drag;
    drag = null;
    gesture.ghost?.remove();
    gesture.square?.classList.remove("drag-origin");
    return gesture;
  }
  host.onpointercancel = host.onlostpointercapture = endDrag;
  host.onpointerup = (e) => {
    const gesture = endDrag(e);
    if (!gesture) return;
    const to = squareAt(e);
    if (!to) return;
    if (gesture.ghost) onDrop(gesture.from, to);
    else if (!gesture.moved && gesture.from === to) onTap(to);
  };

  return {
    motion() {},
    spectator() {},
    ending() {
      return false;
    },
    studio() {},
    pauseMotion() {
      return false;
    },
    supportsStudio: false,
    reviewMark(mark) {
      styleReviewBadge(reviewBadge, mark);
      if (mark)
        grid
          .querySelector('[data-square="' + mark.square + '"]')
          ?.append(reviewBadge);
    },
    skins(w, b) {
      palette = { w: skins[w] ? w : 0, b: skins[b] ? b : 0 };
      host.dataset.arena = skins[palette.w].theme ?? "";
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
        b.dataset.square = sq;
        b.onclick = (event) => {
          if (event.detail === 0) onTap(sq);
        };
        grid.append(b);
      }
    },
  };
}
