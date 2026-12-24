import * as T from "three";

export const stadiumRadius = 9.5;

const walls = [
  [-3.55, -4.92],
  [3.55, -4.92],
  [4.92, -3.55],
  [4.92, 3.55],
  [3.55, 4.92],
  [-3.55, 4.92],
  [-4.92, 3.55],
  [-4.92, -3.55],
].map(([x, z]) => new T.Vector2(x, z));

const box = new T.BoxGeometry(1, 1, 1);
const column = new T.CylinderGeometry(0.5, 0.54, 1, 16);
const lantern = new T.SphereGeometry(0.5, 16, 10);
const rock = new T.DodecahedronGeometry(0.5, 0);
const euler = new T.Euler();
const floor = -0.06;
const rise = 0.295;

const finishes = {
  classic: [0xb8a282, 0x3c2a22, 0x273b58, 0xb69b58, 0x4c4947, 0xffc780],
  court: [0x969187, 0x6d251b, 0x244643, 0xc49953, 0x484952, 0xffb360],
  modern: [0x59595b, 0x333a43, 0x242b34, 0xd7b092, 0x4b5057, 0xffac54],
  elements: [0x424652, 0x343043, 0x47566c, 0x756575, 0x424754, 0xfa7044],
  forest: [0x6f5842, 0x48351f, 0x4b552f, 0x9d8c65, 0x6a644f, 0xd6aa65],
};

function slabPath(points) {
  return points.map((p) => new T.Vector2(p.x, -p.y));
}

function enclosure(radius, opening = 0) {
  const shape = new T.Shape(
    slabPath(walls.map((p) => p.clone().multiplyScalar(radius / 4.92))),
  );
  if (opening > 0)
    shape.holes.push(
      new T.Path(
        slabPath(walls.map((p) => p.clone().multiplyScalar(opening / 4.92))),
      ),
    );
  return shape;
}

function chamferedSlab(group, radius, opening, top, depth, material) {
  const geometry = new T.ExtrudeGeometry(enclosure(radius, opening), {
    depth,
    bevelEnabled: false,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = top - depth;
  mesh.receiveShadow = true;
  group.add(mesh);
}

function portalMesh(material) {
  const arch = new T.Shape();
  arch.moveTo(-0.88, 0);
  arch.lineTo(-0.88, 0.94);
  arch.absarc(0, 0.94, 0.88, Math.PI, 0, true);
  arch.lineTo(0.88, 0);
  arch.lineTo(0.63, 0);
  arch.lineTo(0.63, 0.94);
  arch.absarc(0, 0.94, 0.63, 0, Math.PI, false);
  arch.lineTo(-0.63, 0);
  arch.closePath();
  const geometry = new T.ExtrudeGeometry(arch, {
    depth: 0.36,
    bevelEnabled: true,
    bevelSize: 0.035,
    bevelThickness: 0.027,
    bevelSegments: 2,
  });
  return new T.Mesh(geometry, material);
}

function batches(group) {
  const types = new Map(),
    tmp = new T.Object3D();
  return {
    add(geometry, material, x, y, z, width, height, depth, yaw = 0, pitch = 0) {
      if (!types.has(geometry)) types.set(geometry, new Map());
      const materials = types.get(geometry);
      if (!materials.has(material)) materials.set(material, []);
      tmp.position.set(x, y, z);
      tmp.rotation.copy(euler.set(pitch, yaw, 0));
      tmp.scale.set(width, height, depth);
      tmp.updateMatrix();
      materials.get(material).push(tmp.matrix.clone());
    },
    finish() {
      for (const [geometry, materials] of types) {
        for (const [material, matrices] of materials) {
          const mesh = new T.InstancedMesh(geometry, material, matrices.length);
          matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
          mesh.computeBoundingSphere();
          mesh.receiveShadow = true;
          group.add(mesh);
        }
      }
    },
  };
}

export function buildStadium(theme) {
  const group = new T.Group();
  group.name = "stadium";
  const [stone, seat, upper, metal, walk, bulb] = finishes[theme];
  const material = (color, roughness = 0.69, additions = {}) =>
    new T.MeshStandardMaterial({ color, roughness, ...additions });
  const wall = material(stone, theme === "court" ? 0.44 : 0.76);
  const benches = material(seat, theme === "court" ? 0.27 : 0.56);
  const fascia = material(upper, 0.48);
  const rim = material(metal, 0.37, { metalness: 0.54 });
  const aisle = material(walk, theme === "court" ? 0.28 : 0.76);
  const glow = material(bulb, 0.29, {
    emissive: bulb,
    emissiveIntensity: theme === "modern" ? 1.1 : 0.49,
  });
  const shadow = material(0x171816, 0.7);
  const coldStone = material(0x435f73, 0.51);
  const coldWater = material(0x487d9a, 0.22, { metalness: 0.25 });
  const warmStone = material(0x412e30, 0.78);
  const leaf = material(0x53643b, 0.85);
  const add = batches(group);
  const archGeometry = theme === "classic" ? portalMesh(wall).geometry : null;
  const plank = (...args) => add.add(box, ...args);
  const pillar = (...args) => add.add(column, ...args);

  // The circulation floor runs directly into the edge of the playing surface.
  chamferedSlab(group, 8.97, 0, -0.43, 0.28, wall);
  chamferedSlab(group, 7.83, 0, floor, 0.36, aisle);
  chamferedSlab(
    group,
    5.08,
    4.24,
    -0.047,
    0.035,
    theme === "elements" ? wall : aisle,
  );

  for (const [i, a] of walls.entries()) {
    const b = walls[(i + 1) % walls.length];
    const axis = b.clone().sub(a).normalize();
    const length = a.distanceTo(b);
    const outward = a.clone().add(b).normalize();
    const yaw = -Math.atan2(axis.y, axis.x);
    const straight = i % 2 === 0;
    const midpoint = a.clone().lerp(b, 0.5);
    const at = (u, radius) =>
      midpoint
        .clone()
        .addScaledVector(axis, u)
        .addScaledVector(outward, radius);
    const block = (
      finish,
      along,
      distance,
      height,
      width,
      thickness,
      depth = 1,
    ) => {
      const p = at(along, distance);
      plank(finish, p.x, height, p.y, width, thickness, depth, yaw);
    };
    const upright = (finish, along, distance, height, width, tall) => {
      const p = at(along, distance);
      pillar(finish, p.x, height, p.y, width, tall, width, yaw);
    };
    const seatGroup =
      theme === "elements" ? (i < 4 ? warmStone : coldStone) : benches;
    const visitorWidth = straight ? 1.23 : 0;
    // Each level has a structural riser and a continuous tread, with real gaps at the access stairs.
    for (let tier = 0; tier < 4; tier++) {
      const radius = 0.36 + tier * 0.56;
      const top = floor + (tier + 1) * rise;
      const span = length + (straight ? 0.75 : 0.93) * radius;
      const wings = straight ? [-1, 1] : [0];
      const width = straight ? (span - visitorWidth) / 2 : span + 0.22;
      for (const sign of wings) {
        const center = sign * (visitorWidth / 2 + width / 2);
        block(
          wall,
          center,
          radius,
          (top + floor) / 2,
          width,
          top - floor,
          0.57,
        );
        block(
          seatGroup,
          center,
          radius + 0.033,
          top + 0.026,
          width - 0.036,
          0.066,
          0.345,
        );
        block(
          fascia,
          center,
          radius + 0.17,
          top + 0.075,
          width - 0.035,
          0.106,
          0.09,
        );
        block(
          theme === "modern" ? glow : rim,
          center,
          radius - 0.249,
          top - 0.034,
          width - 0.025,
          0.023,
          0.026,
        );
      }
    }

    if (straight) {
      for (let step = 0; step < 8; step++) {
        const top = floor + ((step + 1) * rise) / 2;
        block(
          aisle,
          0,
          0.12 + step * 0.285,
          (top + floor) / 2,
          visitorWidth,
          top - floor,
          0.296,
        );
        block(
          theme === "modern" ? glow : rim,
          0,
          -0.025 + step * 0.285,
          top - 0.018,
          visitorWidth,
          0.03,
          0.024,
        );
      }
      for (const sign of [-1, 1]) {
        for (let i = 0; i < 4; i++)
          upright(
            rim,
            sign * 0.65,
            0.26 + 0.57 * i,
            0.22 + 0.295 * i,
            0.065,
            0.5,
          );
        const point = at(sign * 0.65, 1.11);
        const rail = new T.Vector3(point.x, 0.71, point.y);
        const length = Math.hypot(1.72, 0.88);
        const railYaw = Math.atan2(outward.x, outward.y);
        plank(rim, rail.x, rail.y, rail.z, 0.07, 0.066, length, railYaw, -0.48);
      }
    }

    // Retaining facade and continuous rear concourse; gate bays connect the field and outside stairs.
    const wallDistance = 2.65;
    const extent = length + (straight ? 2.25 : 3.07);
    const exteriorGate = straight ? 1.85 : 0;
    for (const sign of straight ? [-1, 1] : [0]) {
      const width = straight ? (extent - exteriorGate) / 2 : extent;
      const center = sign * (exteriorGate / 2 + width / 2);
      block(wall, center, wallDistance, 0.57, width, 2.15, 0.38);
      block(fascia, center, wallDistance + 0.193, 1.15, width, 0.22, 0.041);
      block(rim, center, wallDistance, 1.64, width + 0.06, 0.082, 0.58);
      block(seatGroup, center, wallDistance - 0.22, 1.17, width, 0.18, 0.56);
      block(fascia, center, wallDistance + 0.23, -0.34, width, 0.18, 0.42);
    }
    if (straight) {
      const portal = portalMesh(theme === "modern" ? rim : wall);
      const point = at(0, wallDistance + 0.23);
      portal.position.set(point.x, 0.99, point.y);
      portal.rotation.y = yaw;
      portal.scale.y = theme === "modern" ? 0.69 : 0.78;
      group.add(portal);
      for (let step = 0; step < 6; step++) {
        const top = 1.01 - step * 0.233;
        block(
          wall,
          0,
          wallDistance + 0.33 + step * 0.23,
          (top - 0.43) / 2,
          1.52,
          top + 0.43,
          0.235,
        );
      }
    }

    for (const x of straight
      ? [-extent * 0.43, -1.35, 1.35, extent * 0.43]
      : [-extent * 0.24, extent * 0.24]) {
      if (theme === "court") {
        upright(benches, x, 2.48, 1.72, 0.21, 1.49);
        upright(rim, x, 2.48, 2.37, 0.27, 0.12);
        const p = at(x, 2.18);
        add.add(lantern, glow, p.x, 1.91, p.y, 0.26, 0.35, 0.26);
      } else if (theme === "forest" || theme === "elements") {
        const p = at(x, 2.65);
        add.add(
          rock,
          theme === "forest" ? benches : seatGroup,
          p.x,
          0.98,
          p.y,
          0.82,
          2.54,
          0.76,
          yaw + x * 0.15,
        );
        const g = at(x * 0.97, 2.79);
        if (theme === "forest")
          add.add(rock, leaf, g.x, 1.89, g.y, 1.1, 0.62, 1.04, yaw + 0.36);
        else
          block(i < 4 ? glow : coldWater, x, 2.855, 1.23, 0.045, 0.63, 0.035);
      } else {
        block(
          theme === "classic" ? wall : fascia,
          x,
          2.87,
          0.78,
          0.24,
          2.55,
          0.4,
        );
        block(
          theme === "modern" ? glow : rim,
          x,
          3.08,
          1.12,
          0.061,
          1.13,
          0.03,
        );
        if (theme === "classic") {
          const p = at(x, 2.48);
          add.add(lantern, glow, p.x, 1.68, p.y, 0.16, 0.23, 0.16);
        }
      }
    }

    if (theme === "classic") {
      const bays = straight ? [-3.6, -1.8, 0, 1.8, 3.6] : [-1.25, 1.25];
      for (const along of bays) {
        const p = at(along, 2.69);
        add.add(archGeometry, wall, p.x, 1.64, p.y, 0.96, 0.45, 0.8, yaw);
        for (const sign of [-1, 1]) {
          const pier = along + sign * 0.86;
          upright(wall, pier, 2.69, 2.01, 0.16, 0.72);
          block(wall, pier, 2.69, 1.68, 0.22, 0.1, 0.27);
          block(wall, pier, 2.69, 2.33, 0.22, 0.105, 0.27);
        }
      }
      block(wall, 0, 2.68, 2.51, extent + 0.1, 0.11, 0.6);
    }

    // A continuous visual crown outlines the stadium, while the central roof remains open.
    if (theme === "court" || theme === "classic" || theme === "modern") {
      const roof =
        theme === "court" ? fascia : theme === "classic" ? rim : fascia;
      for (let strip = 0; strip < 4; strip++) {
        const width = extent + 0.12 + strip * 0.14;
        block(
          roof,
          0,
          2.62 + strip * 0.095,
          2.49 + strip * 0.1,
          width,
          0.115,
          0.44,
        );
      }
      block(
        theme === "modern" ? glow : rim,
        0,
        2.415,
        2.47,
        extent,
        0.031,
        0.051,
      );
      if (theme === "court")
        for (let rafter = -4; rafter <= 4; rafter++)
          block(roof, (rafter * extent) / 10, 2.85, 2.62, 0.12, 0.115, 0.82);
    }

    if (theme === "elements") {
      const channel = i < 4 ? warmStone : coldStone;
      const highlight = i < 4 ? glow : coldWater;
      for (const side of straight ? [-1, 1] : [0]) {
        const width = (length - (straight ? 1.35 : 0)) / (straight ? 2 : 1);
        block(
          channel,
          side * (0.67 + width / 2),
          -0.28,
          -0.035,
          width,
          0.04,
          0.32,
        );
        block(
          highlight,
          side * (0.67 + width / 2),
          -0.28,
          -0.014,
          width - 0.09,
          0.022,
          0.16,
        );
      }
    } else {
      block(
        theme === "forest" ? leaf : rim,
        0,
        -0.57,
        -0.039,
        length,
        0.027,
        0.07,
      );
    }
    block(shadow, 0, 2.96, -0.4, extent, 0.105, 0.23);
  }
  add.finish();
  return group;
}
