import * as T from "three";
import { buildStadium } from "./stadium.js";

const key = (type) => "pnbrqk".indexOf(type);
const heights = [0.83, 1.15, 1.27, 1, 1.47, 1.57];
const arenas = {
  classic: {
    tiles: [0xdad1ba, 0x354c70],
    trim: 0xb89c62,
    base: 0x393126,
    pattern: "wood",
  },
  court: {
    tiles: [0xd3cdb3, 0x7d302b],
    trim: 0xb58342,
    base: 0x542523,
    floor: 0x3f454a,
    pattern: "jade",
  },
  modern: {
    tiles: [0xb4bdc4, 0x303743],
    trim: 0xd98036,
    base: 0x333943,
    floor: 0x33373f,
    pattern: "metal",
  },
  elements: {
    tiles: [0xaeb4bb, 0x333e50],
    trim: 0x4c5569,
    base: 0x282e37,
    floor: 0x1e4863,
    pattern: "stone",
  },
  forest: {
    tiles: [0xc1ac86, 0x554331],
    trim: 0x5d782d,
    base: 0x42321d,
    floor: 0x393e24,
    pattern: "wood",
  },
};

function mesh(group, geometry, material, x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, material);
  part.position.set(x, y, z);
  group.add(part);
  return part;
}
const material = (color, properties = {}) =>
  new T.MeshStandardMaterial({ color, roughness: 0.6, ...properties });
const box = (x, y, z) => new T.BoxGeometry(x, y, z);
const sphere = (r) => new T.SphereGeometry(r, 18, 12);
const cone = (r, h, sides = 18) => new T.ConeGeometry(r, h, sides);
const tube = (r, h, sides = 24, bottom = r) =>
  new T.CylinderGeometry(r, bottom, h, sides);

function branch(group, from, to, radius, finish) {
  const a = new T.Vector3(...from),
    b = new T.Vector3(...to);
  const piece = mesh(
    group,
    tube(radius * 0.55, a.distanceTo(b), 10, radius),
    finish,
  );
  piece.position.lerpVectors(a, b, 0.5);
  piece.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    b.sub(a).normalize(),
  );
  return piece;
}

const round = (radius, thickness) =>
  new T.TorusGeometry(radius, thickness, 9, 48);
const gem = (r) => new T.IcosahedronGeometry(r, 1);
const facets = (r) => new T.OctahedronGeometry(r);
const profile = (pairs, sides = 48) =>
  new T.LatheGeometry(
    pairs.map(([r, y]) => new T.Vector2(r, y)),
    sides,
  );

function silhouette(group, points, finish, depth = 0.11) {
  const shape = new T.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  return mesh(
    group,
    new T.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSize: 0.026,
      bevelThickness: 0.027,
      bevelSegments: 3,
    }),
    finish,
    0,
    0,
    -depth / 2,
  );
}

function band(group, radius, y, finish, thickness = 0.018) {
  const rim = mesh(group, round(radius, thickness), finish, 0, y);
  rim.rotation.x = Math.PI / 2;
}

function carve(group, points, finish, radius = 0.024) {
  const curve = new T.CatmullRomCurve3(
    points.map((point) => new T.Vector3(...point)),
  );
  return mesh(group, new T.TubeGeometry(curve, 17, radius, 6), finish);
}

function blink(part, phase = 0) {
  part.userData.idle = true;
  part.userData.idleY = part.position.y;
  part.userData.restYaw = part.rotation.y;
  part.userData.phase = phase;
}

const horseOutline = [
  [-0.29, 0.17],
  [-0.27, 0.41],
  [-0.16, 0.61],
  [-0.23, 0.93],
  [-0.14, 1.12],
  [0.015, 1.26],
  [0.06, 1.13],
  [0.16, 1.22],
  [0.18, 1.055],
  [0.35, 0.88],
  [0.34, 0.76],
  [0.24, 0.7],
  [0.12, 0.73],
  [0.03, 0.8],
  [0.05, 0.62],
  [0.19, 0.46],
  [0.26, 0.17],
];

function horse(group, base, trim, eye, style) {
  const mount = new T.Group();
  group.add(mount);
  silhouette(mount, horseOutline, base, style === "modern" ? 0.21 : 0.245);
  for (const z of [-0.15, 0.15]) {
    const sign = Math.sign(z);
    if (style === "modern") {
      const rail = [
        [-0.14, 0.99],
        [0.12, 1.12],
        [0.3, 0.88],
        [0.21, 0.79],
        [0.04, 0.84],
        [-0.06, 0.61],
        [0.125, 0.32],
        [-0.19, 0.39],
        [-0.1, 0.63],
      ];
      silhouette(mount, rail, trim, 0.025).position.z = z;
    } else {
      for (let i = 0; i < 4; i++) {
        const shift = i * 0.044;
        const mane = carve(
          mount,
          [
            [0.1, 1.11, z],
            [-0.14 - shift, 1.01 - shift, z],
            [-0.2 - shift / 2, 0.75 - shift, z + (sign * shift) / 2],
            [-0.12 - shift, 0.53 - shift, z],
          ],
          trim,
          0.018 + shift * 0.05,
        );
        if (style === "elements" || style === "forest") blink(mane, shift * 19);
      }
    }
    const bead = mesh(mount, sphere(0.026), eye, 0.16, 0.96, z + 0.013 * sign);
    bead.scale.set(1.35, 0.75, 0.7);
    if (style === "court") {
      carve(
        mount,
        [
          [0.25, 0.77, z],
          [0.07, 0.83, z],
          [-0.04, 1.03, z],
        ],
        trim,
        0.017,
      );
      band(mount, 0.212, 0.34, trim, 0.027);
    }
  }
  mount.rotation.y = Math.PI / 5;
}

const tower = [
  [0.28, 0.16],
  [0.26, 0.3],
  [0.19, 0.53],
  [0.21, 0.73],
  [0.28, 0.79],
  [0.28, 0.94],
  [0.21, 0.94],
];
const body = [
  [0.28, 0.16],
  [0.26, 0.29],
  [0.17, 0.48],
  [0.15, 0.68],
  [0.22, 0.82],
  [0.25, 0.9],
  [0.16, 0.98],
  [0, 0.98],
];

function battlements(group, finish, y, count = 6) {
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count;
    const block = mesh(
      group,
      box(0.15, 0.14, 0.12),
      finish,
      Math.cos(a) * 0.24,
      y,
      Math.sin(a) * 0.24,
    );
    block.rotation.y = -a + Math.PI / 2;
  }
}

function plinth(group, stone, edge, theme) {
  const sides = theme === "modern" ? 8 : theme === "forest" ? 12 : 48;
  mesh(
    group,
    profile(
      [
        [0, 0.008],
        [0.31, 0.008],
        [0.35, 0.038],
        [0.33, 0.106],
        [0.299, 0.154],
        [0.273, 0.166],
        [0, 0.166],
      ],
      sides,
    ),
    stone,
  );
  if (sides === 48) {
    band(group, 0.327, 0.062, edge, 0.009);
    band(group, 0.299, 0.129, edge, 0.012);
  } else {
    mesh(group, tube(0.324, 0.016, sides), edge, 0, 0.065);
  }
  if (theme === "court")
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * i) / 6;
      mesh(
        group,
        facets(0.027),
        edge,
        Math.sin(a) * 0.332,
        0.098,
        Math.cos(a) * 0.332,
      );
    }
}

function courtPiece(group, type, white, robe, gold) {
  const lacquer = material(white ? 0x7e694e : 0x30161b, { metalness: 0.33 });
  if (type === "n") return horse(group, robe, gold, lacquer, "court");
  if (type === "r") {
    const tile = material(white ? 0xa58147 : 0x293d35, { roughness: 0.27 });
    mesh(group, box(0.43, 0.29, 0.43), lacquer, 0, 0.31);
    mesh(group, box(0.115, 0.19, 0.03), robe, 0, 0.29, 0.221);
    for (let i = 0; i < 3; i++) {
      const width = 0.44 - i * 0.091;
      const level = 0.45 + i * 0.22;
      const roof = mesh(
        group,
        profile(
          [
            [width, 0],
            [width * 0.87, 0.032],
            [width * 0.64, 0.072],
            [width * 0.4, 0.165],
            [0, 0.174],
          ],
          4,
        ),
        tile,
        0,
        level,
      );
      roof.rotation.y = Math.PI / 4;
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        carve(
          group,
          [
            [x * width * 0.28, level + 0.15, z * width * 0.28],
            [x * width * 0.55, level + 0.058, z * width * 0.55],
            [x * width * 0.72, level + 0.06, z * width * 0.72],
          ],
          gold,
          0.013,
        );
      }
      if (i < 2)
        mesh(
          group,
          box(width * 0.53, 0.14, width * 0.53),
          robe,
          0,
          level + 0.16,
        );
    }
    mesh(group, gem(0.057), gold, 0, 1.086);
    return;
  }
  const short = type === "p";
  const height = short
    ? 0.94
    : type === "b"
      ? 1.26
      : type === "q"
        ? 1.35
        : 1.43;
  const face = material(white ? 0xcaa385 : 0xbb8b6a);
  const goldThread = material(white ? 0xe7d2a3 : 0x7a513e, { metalness: 0.28 });
  const robeMesh = mesh(
    group,
    profile([
      [0, 0.17],
      [0.276, 0.172],
      [0.25, 0.3],
      [0.175, height - 0.47],
      [0.194, height - 0.38],
      [0.236, height - 0.32],
      [0.219, height - 0.24],
      [0.093, height - 0.16],
      [0, height - 0.14],
    ]),
    robe,
  );
  robeMesh.scale.z = short ? 0.72 : 0.83;
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.065;
    carve(
      group,
      [
        [x * 0.57, height - 0.26, 0.17],
        [x, 0.45, 0.18 + (i % 2) * 0.01],
        [x * 1.16, 0.186, 0.214 - Math.abs(x) * 0.39],
      ],
      goldThread,
      short ? 0.008 : 0.014,
    );
  }
  for (const sign of [-1, 1]) {
    const arm = mesh(
      group,
      sphere(0.129),
      robe,
      sign * 0.18,
      height - 0.3,
      0.07,
    );
    arm.scale.set(1, short ? 1.18 : 1.49, 0.74);
    arm.rotation.z = sign * 0.55;
    mesh(group, sphere(0.053), face, sign * 0.082, height - 0.42, 0.18);
    if (short) {
      for (let row = 0; row < 3; row++)
        mesh(
          group,
          box(0.095, 0.049, 0.036),
          gold,
          sign * 0.048,
          0.42 + row * 0.077,
          0.192,
        );
    }
  }
  mesh(group, sphere(0.112), face, 0, height - 0.095, 0.044).scale.set(
    0.87,
    1.18,
    0.89,
  );
  mesh(group, sphere(0.035), face, 0, height - 0.095, 0.134).scale.y = 0.86;
  for (const x of [-0.037, 0.037])
    mesh(group, sphere(0.011), lacquer, x, height - 0.066, 0.139);
  if (type === "k" || type === "b") {
    const beard = mesh(
      group,
      cone(0.068, 0.14, 15),
      lacquer,
      0,
      height - 0.193,
      0.118,
    );
    beard.rotation.x = Math.PI;
  }
  mesh(
    group,
    tube(type === "q" ? 0.13 : 0.105, 0.115, 24, 0.143),
    lacquer,
    0,
    height + 0.014,
  );
  band(group, 0.127, height + 0.016, gold);
  if (type === "k") {
    for (const x of [-0.2, 0.2])
      mesh(
        group,
        box(0.265, 0.041, 0.088),
        gold,
        x,
        height + 0.055,
      ).rotation.z = 0.15 * Math.sign(x);
  } else if (type === "q") {
    for (let i = -2; i <= 2; i++) {
      const plume = mesh(
        group,
        cone(0.052, 0.145, 8),
        gold,
        i * 0.077,
        height + 0.077 - Math.abs(i) * 0.016,
      );
      plume.rotation.z = i * -0.37;
    }
  } else if (type === "p" || type === "b") {
    branch(
      group,
      [0.23, 0.17, 0.14],
      [0.23, height + 0.06, 0.14],
      0.019,
      lacquer,
    );
    if (type === "b") {
      const seal = mesh(
        group,
        round(0.075, 0.016),
        gold,
        0.23,
        height + 0.101,
        0.14,
      );
      seal.scale.y = 1.16;
    } else mesh(group, cone(0.039, 0.158, 5), gold, 0.23, height + 0.073, 0.14);
  }
}

function modernPiece(group, type, metal, glass) {
  if (type === "n") return horse(group, metal, glass, glass, "modern");
  if (type === "p") {
    mesh(group, facets(0.275), glass, 0, 0.41).scale.set(0.96, 1.07, 0.96);
    mesh(group, tube(0.135, 0.08, 12), metal, 0, 0.665);
    return;
  }
  const height = heights[key(type)];
  const contour = type === "r" ? tower : body;
  const thickness = type === "k" ? 1.12 : 0.96;
  const chassis = mesh(group, profile(contour, 8), metal);
  chassis.scale.set(
    thickness,
    height / (type === "r" ? 1.05 : 1.13),
    thickness,
  );
  mesh(
    group,
    profile(
      [
        [0.18, 0.19],
        [0.16, 0.28],
        [0.18, 0.7],
        [0.12, 0.9],
      ],
      8,
    ),
    glass,
  ).scale.y = height / 1.05;
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const y = height * 0.51;
    const strip = mesh(
      group,
      box(0.085, height * 0.51, 0.032),
      glass,
      Math.sin(a) * 0.182,
      y,
      Math.cos(a) * 0.182,
    );
    strip.rotation.y = a;
  }
  if (type === "b") {
    for (const sign of [-1, 1])
      mesh(
        group,
        cone(0.153, 0.51, 4),
        metal,
        sign * 0.105,
        height * 0.81,
      ).rotation.z = sign * -0.22;
  }
  if (type === "r") battlements(group, metal, 0.953, 4);
  if (type === "q")
    mesh(group, facets(0.195), glass, 0, height - 0.112).scale.y = 1.28;
  if (type === "k") {
    mesh(group, box(0.074, 0.236, 0.09), metal, 0, height - 0.01);
    mesh(group, box(0.37, 0.056, 0.1), metal, 0, height - 0.045);
    mesh(group, box(0.255, 0.02, 0.015), glass, 0, height - 0.045, 0.055);
  }
}

function elementalPiece(group, type, white, core, edge) {
  const i = key(type);
  if (type === "n") return horse(group, core, edge, edge, "elements");
  if (type === "p") {
    mesh(
      group,
      profile(
        [
          [0.095, 0.17],
          [0.215, 0.27],
          [0.194, 0.437],
          [0.095, 0.56],
          [0.021, 0.707],
          [0, 0.76],
        ],
        white ? 9 : 48,
      ),
      core,
    );
  } else if (type === "b") {
    for (const sign of [-1, 1]) {
      const tip = [
        [0, 0.17],
        [sign * 0.23, 0.35],
        [sign * 0.26, 0.69],
        [sign * 0.145, 0.9],
        [sign * 0.098, 1.27],
        [sign * 0.045, 1.04],
        [sign * 0.101, 0.77],
        [sign * 0.117, 0.54],
      ];
      const lobe = silhouette(group, tip, core, 0.21);
      lobe.rotation.y = sign * 0.19;
    }
  } else {
    const outline = type === "r" ? tower : body;
    const height = heights[i] - (type === "r" ? 0 : 0.07);
    const center = mesh(group, profile(outline, white ? 14 : 48), core);
    center.scale.y = height;
    if (type === "r") battlements(group, core, 0.96);
    else
      for (let k = 0; k < (type === "q" ? 5 : 6); k++) {
        const a = k * 2.4;
        const flare = mesh(
          group,
          cone(0.069, 0.23 - (k % 3) * 0.02, white ? 5 : 12),
          core,
          Math.sin(a) * 0.194,
          height * 0.85 + 0.143,
          Math.cos(a) * 0.194,
        );
        flare.rotation.z = Math.cos(a) * 0.33;
      }
  }

  for (let strand = 0; strand < 4; strand++) {
    const h = type === "p" ? 0.48 : heights[i] * 0.75 - 0.1;
    const points = Array.from({ length: 10 }, (_, j) => {
      const t = j / 9;
      const a =
        (strand * Math.PI) / 2 +
        t * (white ? 1.15 : 2.08) +
        (white && j % 2 ? 0.12 : 0);
      const r =
        (0.18 + 0.057 * Math.sin(t * Math.PI)) * (type === "p" ? 0.84 : 1);
      return [r * Math.sin(a), 0.23 + t * h, r * Math.cos(a)];
    });
    const trace = carve(group, points, edge, white ? 0.014 : 0.021);
    blink(trace, strand * 1.48);
  }
  const summit = type === "p" ? 0.69 : heights[i] * 0.93;
  if (type !== "r") {
    const accent = mesh(
      group,
      white ? cone(0.076, 0.212, 6) : gem(0.078),
      edge,
      0,
      summit,
    );
    accent.scale.y = 1.15;
    blink(accent, i);
  }
}

function woodlandPiece(group, type, bark, leaf, flower) {
  if (type === "n") return horse(group, bark, leaf, flower, "forest");
  const i = key(type),
    height = heights[i];
  for (let j = 0; j < 5; j++) {
    const a = j * 2.4;
    carve(
      group,
      [
        [Math.sin(a) * 0.29, 0.16, Math.cos(a) * 0.29],
        [Math.sin(a + 0.4) * 0.18, 0.29, Math.cos(a + 0.4) * 0.18],
        [0, 0.49, 0],
      ],
      bark,
      0.043,
    );
  }
  if (type === "r") {
    mesh(group, profile(tower, 14), bark);
    battlements(group, bark, 0.959);
    for (let i = 0; i < 3; i++)
      mesh(
        group,
        sphere(0.07),
        leaf,
        0.17 + i * 0.024,
        0.28 + i * 0.12,
        0.16,
      ).scale.y = 0.28;
    return;
  }
  const trunk = mesh(
    group,
    tube(
      type === "k" ? 0.115 : 0.065,
      height * 0.63,
      11,
      type === "p" ? 0.105 : 0.207,
    ),
    bark,
    0,
    0.145 + height * 0.315,
  );
  trunk.rotation.z = 0.07;
  if (type === "b") {
    for (const sign of [-1, 1]) {
      const lobe = silhouette(
        group,
        [
          [0, 0.48],
          [sign * 0.22, 0.75],
          [sign * 0.22, 0.98],
          [sign * 0.093, 1.286],
          [sign * 0.036, 0.98],
        ],
        leaf,
        0.065,
      );
      blink(lobe, sign);
    }
    return;
  }
  const number = type === "p" ? 3 : type === "q" ? 6 : 8;
  for (let j = 0; j < number; j++) {
    const a = (j * Math.PI * 2) / number;
    const x = Math.cos(a) * 0.245,
      z = Math.sin(a) * 0.23;
    const y = height - 0.24 + 0.09 * Math.sin(a * 2);
    branch(group, [0, y - 0.28, 0], [x, y, z], 0.044, bark);
    const crown = mesh(
      group,
      sphere(type === "q" ? 0.14 : 0.115),
      type === "q" ? flower : leaf,
      x,
      y,
      z,
    );
    crown.scale.set(1.44, type === "q" ? 0.53 : 0.38, 0.78);
    crown.rotation.y = -a;
    crown.rotation.z = 0.38 * Math.sign(x);
    blink(crown, a);
  }
  if (type === "q") mesh(group, gem(0.104), leaf, 0, height - 0.19);
  if (type === "k") {
    branch(group, [0, 1.12, 0], [0, 1.6, 0], 0.047, bark);
    branch(group, [-0.16, 1.45, 0], [0.18, 1.48, 0], 0.039, bark);
  }
}

export function themedPiece(type, side, skin) {
  const group = new T.Group();
  const white = side === "w";
  const { theme } = skin;
  const base = material(white ? 0x8c816d : 0x231b20, {
    metalness: 0.26,
    roughness: 0.52,
  });
  const gold = material(white ? 0xdabd76 : 0xb58446, {
    metalness: 0.73,
    roughness: 0.31,
  });
  const tint =
    theme === "modern"
      ? white
        ? 0x63dfea
        : 0xf6a440
      : white
        ? 0xff7c39
        : 0x68d5ff;
  const glow = material(tint, {
    emissive: tint,
    emissiveIntensity: theme === "elements" ? 0.82 : 0.33,
    roughness: 0.24,
  });
  plinth(
    group,
    base,
    theme === "modern" || theme === "elements" ? glow : gold,
    theme,
  );
  if (theme === "court")
    courtPiece(
      group,
      type,
      white,
      material(white ? 0xcbb89a : 0x722e2a, { roughness: 0.62 }),
      gold,
    );
  if (theme === "modern")
    modernPiece(
      group,
      type,
      material(white ? 0x9ca6ad : 0x343b46, {
        roughness: 0.31,
        metalness: 0.83,
        flatShading: true,
      }),
      glow,
    );
  if (theme === "elements") {
    const shell = white
      ? material(0x302a2b, { roughness: 0.85, flatShading: true })
      : new T.MeshPhysicalMaterial({
          color: 0x2578aa,
          metalness: 0.16,
          roughness: 0.19,
          clearcoat: 1,
          clearcoatRoughness: 0.12,
          transparent: true,
          opacity: 0.88,
        });
    elementalPiece(group, type, white, shell, glow);
  }
  if (theme === "forest")
    woodlandPiece(
      group,
      type,
      material(white ? 0xb7a58d : 0x4d3023, {
        roughness: 0.9,
        flatShading: true,
      }),
      material(white ? 0x9cae46 : 0x4c773c, { roughness: 0.78 }),
      material(white ? 0xe8dbc4 : 0x80362c, { roughness: 0.55 }),
    );
  if (type === "n") group.rotation.y = (white ? 0.3 : -0.7) * Math.PI;
  else if (white) group.rotation.y = Math.PI;
  return group;
}

const hash = (x, y) => {
  const product = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return product - Math.floor(product);
};

function tileMaps(pattern) {
  const size = 128;
  const samples = new Float32Array(size * size);
  const relief = new Float32Array(size * size);
  const colorData = new Uint8Array(size * size * 4);
  const normalData = new Uint8Array(colorData.length);
  const roughnessData = new Uint8Array(colorData.length);
  const balance = { jade: 0.39, metal: 0.49, stone: 0.87, wood: 0.69 }[pattern];
  const brush = (x, y) => {
    const variation = Math.sin(x / 23) * 1.65 + Math.sin(y / 37) * 1.13;
    if (pattern === "wood")
      return (
        Math.sin(y * 0.66 + variation) * 0.25 +
        Math.sin(y * 0.21 + variation) * 0.18
      );
    if (pattern === "metal")
      return (hash(3, y) - 0.5) * 0.25 + Math.sin(y * 0.9) * 0.06;
    if (pattern === "jade") {
      const vein = Math.abs(
        Math.sin(x * 0.044 + y * 0.06 + variation + 0.28 * Math.sin(y / 7)),
      );
      return (
        0.22 * Math.sin((x + y) / 25 + variation) - 0.17 * Math.exp(-vein * 8)
      );
    }
    return (
      0.21 * Math.sin((x + y) / 8) * Math.sin(y / 8.5 + variation) +
      0.17 * Math.sin(x / 18 + y / 16)
    );
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = x + y * size;
      const grit = hash(x, y) - 0.5;
      const value = brush(x, y);
      samples[p] = 0.86 + value * 0.25 + grit * 0.06;
      relief[p] =
        value * (pattern === "jade" ? 0.17 : 0.63) +
        grit * (pattern === "stone" ? 0.17 : 0.028);
    }
  }
  const valueAt = (x, y) =>
    relief[((x + size) % size) + ((y + size) % size) * size];
  const texel = (value) => Math.round(T.MathUtils.clamp(value, 0, 1) * 255);
  const normal = new T.Vector3();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = x + y * size;
      const shade = texel(samples[p]);
      const rough = texel(balance + (samples[p] - 0.86) * 0.66);
      colorData.set([shade, shade, shade, 255], p * 4);
      roughnessData.set([rough, rough, rough, 255], p * 4);
      normal
        .set(
          valueAt(x - 1, y) - valueAt(x + 1, y),
          valueAt(x, y - 1) - valueAt(x, y + 1),
          1,
        )
        .normalize();
      normalData.set(
        [
          texel(normal.x * 0.5 + 0.5),
          texel(normal.y * 0.5 + 0.5),
          texel(normal.z * 0.5 + 0.5),
          255,
        ],
        p * 4,
      );
    }
  }
  function map(pixels, colorSpace = T.NoColorSpace) {
    const texture = new T.DataTexture(pixels, size, size, T.RGBAFormat);
    texture.colorSpace = colorSpace;
    texture.magFilter = T.LinearFilter;
    texture.minFilter = T.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }
  return {
    map: map(colorData, T.SRGBColorSpace),
    normalMap: map(normalData),
    roughnessMap: map(roughnessData),
  };
}

export function arenaFor(theme = "classic") {
  const style = arenas[theme] ?? arenas.classic;
  const group = buildStadium(theme);
  const lighting = {
    classic: {
      key: 0xffe6cc,
      rim: 0x9bb7df,
      intensity: 1.95,
      exposure: 0.84,
      fog: 0x3b4b60,
    },
    court: {
      key: 0xffd0a4,
      rim: 0x7d9de6,
      intensity: 1.87,
      exposure: 0.88,
      fog: 0x273953,
    },
    modern: {
      key: 0xffe6ce,
      rim: 0x90bfe0,
      intensity: 2.24,
      exposure: 0.93,
      fog: 0x44576e,
    },
    elements: {
      key: 0xffba8b,
      rim: 0x73c1fb,
      intensity: 1.94,
      exposure: 0.83,
      fog: 0x223147,
    },
    forest: {
      key: 0xffeac3,
      rim: 0x9cad85,
      intensity: 2.1,
      exposure: 0.93,
      fog: 0x314837,
    },
  };
  group.userData = {
    tiles: style.tiles,
    trim: style.trim,
    base: style.base,
    ...tileMaps(style.pattern),
    lighting: lighting[theme],
  };
  return group;
}
