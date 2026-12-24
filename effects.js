import * as T from "three";

const up = new T.Vector3(0, 1, 0);
const ramp = (time, from, to) => T.MathUtils.smoothstep(time, from, to);

const beat = (time, start, peak, end) =>
  ramp(time, start, peak) * (1 - ramp(time, peak, end));
const arcLift = (progress) => 4 * progress * (1 - progress);

const motions = {
  p(time) {
    const travel = ramp(time, 0.13, 0.77);
    return {
      travel,
      lift: 0.16 * arcLift(travel),
      pitch:
        -0.22 * beat(time, 0, 0.12, 0.31) + 0.2 * beat(time, 0.32, 0.65, 0.98),
    };
  },
  r(time) {
    const charge = T.MathUtils.clamp((time - 0.28) / 0.5, 0, 1);
    return {
      travel: charge ** 1.65,
      lift: 0.23 * beat(time, 0, 0.14, 0.28),
      pitch:
        0.25 * beat(time, 0.28, 0.42, 0.65) - 0.14 * beat(time, 0.72, 0.8, 1),
      scaleY: 1 - 0.15 * beat(time, 0.73, 0.8, 1),
    };
  },
  b(time) {
    const travel = ramp(time, 0.38, 0.82);
    return {
      travel,
      lift: 0.33 * arcLift(travel),
      pitch:
        -0.17 * beat(time, 0.05, 0.2, 0.38) +
        0.35 * beat(time, 0.38, 0.58, 0.98),
    };
  },
  n(time) {
    const travel = ramp(time, 0.16, 0.88);
    return {
      travel,
      lift: 1.15 * arcLift(travel),
      pitch:
        -0.4 * beat(time, 0, 0.27, 0.52) + 0.42 * beat(time, 0.52, 0.78, 1),
      scaleY: 1 - 0.13 * beat(time, 0.82, 0.9, 1),
    };
  },
  q(time) {
    const travel = ramp(time, 0, 0.96);
    return {
      travel,
      lift: 0.22 * arcLift(travel),
      sideways: 0.14 * arcLift(travel),
    };
  },
  k(time) {
    const first = ramp(time, 0.04, 0.43);
    const second = ramp(time, 0.55, 0.92);
    return {
      travel: 0.52 * first + 0.48 * second,
      lift: 0.09 * (arcLift(first) + arcLift(second)),
      yaw:
        0.27 * beat(time, 0.04, 0.3, 0.55) - 0.19 * beat(time, 0.55, 0.75, 1),
    };
  },
};

const styles = {
  court: { warm: 0xffc473, cool: 0xf3b480, width: 0.079, blossom: "gold" },
  modern: { warm: 0x8eebff, cool: 0xffbd63, width: 0.052, blossom: "prism" },
  elements: {
    warm: 0xff6423,
    cool: 0x63d7ff,
    width: 0.145,
    blossom: "element",
  },
  forest: { warm: 0xc6f28b, cool: 0x99db70, width: 0.11, blossom: "leaf" },
};

function styleFor(piece) {
  const style = styles[piece.userData.theme];
  const white = piece.userData.color !== "b";
  return style
    ? {
        ...style,
        color: white ? style.warm : style.cool,
        water: style.blossom === "element" && !white,
      }
    : { color: 0x9be2ff, width: 0.09, blossom: "prism", water: false };
}

export function animateMove(scene, { piece, from, to, type }) {
  const direction = to.clone().sub(from).normalize();
  const axis = new T.Vector3().crossVectors(up, direction);
  const style = styleFor(piece);
  const effect =
    type === "r"
      ? rookImpact(scene, from, style)
      : type === "b"
        ? bishopPulse(scene, from, to, style)
        : null;
  let finished = false;
  return (time, topDown) => {
    if (finished) return;
    const {
      travel,
      lift,
      pitch = 0,
      sideways = 0,
      yaw = 0,
      scaleY = 1,
    } = motions[type](time);
    if (time >= 1) {
      finished = true;
      piece.position.copy(to);
      piece.rotation.set(0, 0, 0);
      piece.scale.set(1, 1, 1);
    } else {
      piece.position
        .lerpVectors(from, to, travel)
        .addScaledVector(axis, sideways);
      piece.position.y = topDown ? 0 : lift;
      piece.setRotationFromAxisAngle(axis, topDown ? 0 : pitch);
      if (!topDown) piece.rotateY(yaw);
      piece.scale.y = topDown ? 1 : scaleY;
    }
    effect?.(time, topDown);
  };
}

// Each entry sets the defender's retreat, lift, and turn for this pairing.
const reactions = {
  p: {
    p: [0.25, 0.18, 0.34],
    n: [0.39, 0.28, -0.5],
    b: [0.29, 0.11, 0.8],
    r: [0.15, 0.04, 0.16],
    q: [0.28, 0.16, -0.9],
  },
  n: {
    p: [0.47, 0.45, 0.82],
    n: [0.33, 0.31, -1.05],
    b: [0.37, 0.3, 0.68],
    r: [0.28, 0.12, -0.45],
    q: [0.42, 0.36, 1.2],
  },
  b: {
    p: [0.42, 0.11, -0.65],
    n: [0.46, 0.22, 1.05],
    b: [0.41, 0.26, 1.56],
    r: [0.27, 0.07, 0.21],
    q: [0.52, 0.19, -1.35],
  },
  r: {
    p: [0.73, 0.39, 1.18],
    n: [0.57, 0.34, -0.72],
    b: [0.59, 0.26, 0.46],
    r: [0.37, 0.04, -0.18],
    q: [0.66, 0.26, 1.39],
  },
  q: {
    p: [0.25, 0.49, -1.05],
    n: [0.34, 0.62, 1.25],
    b: [0.38, 0.48, -1.7],
    r: [0.27, 0.25, 0.5],
    q: [0.4, 0.67, -1.4],
  },
  k: {
    p: [0.39, 0.13, 0.24],
    n: [0.31, 0.2, -0.74],
    b: [0.31, 0.13, 0.45],
    r: [0.22, 0.03, -0.32],
    q: [0.33, 0.19, 0.97],
  },
};
const attacks = {
  p: {
    contact: 0.46,
    color: 0xffc787,
    path: (t) => 0.62 * ramp(t, 0.05, 0.28) + 0.38 * ramp(t, 0.39, 0.56),
  },
  n: { contact: 0.55, color: 0x9be2ff, path: (t) => ramp(t, 0.12, 0.6) },
  b: { contact: 0.37, color: 0x83dcff, path: (t) => ramp(t, 0.35, 0.69) },
  r: {
    contact: 0.5,
    color: 0xffad74,
    path: (t) => T.MathUtils.clamp((t - 0.22) / 0.31, 0, 1) ** 1.6,
  },
  q: { contact: 0.55, color: 0xd5a9ff, path: (t) => ramp(t, 0.03, 0.62) },
  k: {
    contact: 0.59,
    color: 0xffe6a3,
    path: (t) => 0.67 * ramp(t, 0.08, 0.4) + 0.33 * ramp(t, 0.51, 0.64),
  },
};

export function captureEffect(scene, { piece, from, to, type }, victim) {
  const defender = victim.userData.type ?? "p";
  const [retreat, loft, twist] = reactions[type][defender];
  const attack = attacks[type];
  const direction = to.clone().sub(from).normalize();
  const axis = new T.Vector3().crossVectors(up, direction);
  const target = victim.position.clone();
  const style = styleFor(piece);
  const defenderStyle = styleFor(victim);
  const effects = [
    strikeVeil(
      scene,
      target,
      direction,
      style,
      defenderStyle,
      attack.contact,
      retreat,
    ),
  ];
  if (type === "p") effects.push(pawnStrike(scene, piece, direction, style));
  if (type === "b") effects.push(bishopPulse(scene, from, target, style));
  if (type === "r")
    effects.push(
      rookImpact(scene, from, style),
      travelWake(scene, from, to, style, 0.23, 0.54),
    );
  if (type === "n")
    effects.push(travelWake(scene, from, to, style, 0.18, 0.63, 1));
  if (type === "q")
    effects.push(travelWake(scene, from, to, style, 0.14, 0.64, 0.35));
  scene.add(victim);

  return (time, topDown) => {
    if (time >= 1) {
      for (const effect of effects) effect(1);

      piece.position.copy(to);
      piece.rotation.set(0, 0, 0);
      piece.scale.set(1, 1, 1);
      scene.remove(victim);
      return;
    }
    const castleClash = type === "r" && defender === "r";
    const progress = castleClash
      ? 0.85 * attack.path(time) + 0.15 * ramp(time, 0.56, 0.68)
      : attack.path(time);
    const windup = beat(time, 0.01, attack.contact - 0.16, attack.contact);
    const contact = beat(
      time,
      attack.contact - 0.06,
      attack.contact + 0.02,
      attack.contact + 0.19,
    );
    piece.position.lerpVectors(from, to, progress);
    if (type === "n") piece.position.y = 1.64 * arcLift(progress);
    if (type === "q") piece.position.y = 0.57 * beat(time, 0.11, 0.39, 0.6);
    if (type === "r") piece.position.y = 0.34 * beat(time, 0, 0.11, 0.24);
    if (type === "b") piece.position.y = 0.34 * arcLift(progress);
    if (type === "p")
      piece.position.addScaledVector(axis, 0.19 * windup - 0.12 * contact);
    if (topDown) piece.position.y = 0;
    piece.setRotationFromAxisAngle(
      axis,
      topDown ? 0 : -0.24 * windup + 0.36 * contact,
    );
    if (!topDown && type === "p") piece.rotateY(0.7 * windup - 0.65 * contact);
    if (!topDown && type === "r") piece.scale.y = 1 - 0.15 * contact;

    if (type === "b" && !topDown) piece.rotateY(0.13 * windup - 0.16 * contact);
    if (castleClash && !topDown)
      piece.position.addScaledVector(
        direction,
        -0.07 * beat(time, 0.51, 0.565, 0.66),
      );
    for (const effect of effects) effect(time, topDown);

    const fall = ramp(time, attack.contact + (castleClash ? 0.07 : 0), 0.86);
    const clear = ramp(time, 0.81, 1);
    victim.position.copy(target).addScaledVector(direction, retreat * fall);
    victim.position.addScaledVector(axis, 0.11 * twist * fall);
    victim.position.y = topDown
      ? 0
      : loft * arcLift(fall) +
        0.14 * fall +
        (castleClash ? 0.035 * contact : 0);
    victim.setRotationFromAxisAngle(axis, topDown ? 0 : 1.57 * fall);
    victim.rotateY(twist * fall);
    victim.scale.setScalar(1 - clear);
    victim.children[0].visible = !topDown;
    victim.children[1].visible = !topDown && fall === 0;
    victim.children[2].visible = topDown;
  };
}

export function impactRing(scene, position, color, contact, reach = 0.45) {
  const group = new T.Group();
  group.position.copy(position);
  group.position.y = 0.035;
  const ring = new T.Mesh(
    new T.RingGeometry(0.87, 1, 54),
    effectMaterial(color),
  );
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);
  scene.add(group);
  return (time, topDown) => {
    if (time >= 1) return disposeEffect(scene, group);
    group.visible = !topDown;
    const bloom = ramp(time, contact, contact + 0.31);
    ring.scale.setScalar(0.08 + (0.62 + reach) * bloom);
    ring.material.opacity =
      0.76 * beat(time, contact, contact + 0.055, contact + 0.31);
  };
}

function effectMaterial(color) {
  return new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
}
function disposeEffect(scene, group) {
  scene.remove(group);
  group.traverse((object) => {
    if (!object.isMesh) return;
    object.geometry.dispose();
    object.material.dispose();
  });
}

function pathRibbon(points, width, finish) {
  const positions = [],
    uv = [],
    indices = [];
  for (const [i, point] of points.entries()) {
    const t = i / (points.length - 1);
    const tangent = points[Math.min(i + 1, points.length - 1)]
      .clone()
      .sub(points[Math.max(0, i - 1)])
      .normalize();
    const perpendicular = new T.Vector3().crossVectors(up, tangent).normalize();
    const margin = width * (0.25 + 0.75 * Math.sin(t * Math.PI));
    for (const side of [-1, 1]) {
      positions.push(
        ...point.clone().addScaledVector(perpendicular, margin * side),
      );
      uv.push(t, side > 0 ? 1 : 0);
    }
    const a = i * 2;
    if (i < points.length - 1)
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  return new T.Mesh(geo, finish);
}

function rookImpact(scene, origin, style) {
  const cracks = new T.Group();
  cracks.position.copy(origin);
  const fractures = [0.57, 0.36, 0.66, 0.5, 0.45].flatMap(
    (length, i, lengths) => {
      const a = (i / lengths.length) * Math.PI * 2;
      const points = [0.15, 0.28, 0.48, 0.76, 1].map((t, j) => {
        const turn = a + (j % 2 ? 0.17 : -0.045);
        return new T.Vector3(
          length * t * Math.cos(turn),
          0.021,
          length * t * Math.sin(turn),
        );
      });
      const shadow = pathRibbon(points, 0.049, effectMaterial(0x26161a));
      const lit = pathRibbon(
        points.map((p) => p.clone().addScaledVector(up, 0.006)),
        0.021,
        effectMaterial(style.color),
      );
      if (style.water) shadow.material.color.setHex(0x285e78);
      return [shadow, lit];
    },
  );
  cracks.add(...fractures);
  scene.add(cracks);
  return (time, topDown) => {
    if (time >= 1) return disposeEffect(scene, cracks);
    cracks.visible = !topDown;
    const glow = beat(time, 0.16, 0.28, 0.75);
    cracks.scale.setScalar(0.62 + 0.58 * ramp(time, 0.14, 0.47));
    for (const [i, crack] of fractures.entries())
      crack.material.opacity = glow * (i % 2 ? 0.99 : 0.8);
  };
}

function travelWake(scene, from, to, style, begins, ends, loft = 0) {
  const group = new T.Group();
  group.position.copy(from);
  const direction = to.clone().sub(from).normalize();
  const axis = new T.Vector3().crossVectors(up, direction);
  const length = from.distanceTo(to);
  const traces = [-1, 0, 1].map((side) => {
    const points = Array.from({ length: 19 }, (_, i) => {
      const t = i / 18;
      return direction
        .clone()
        .multiplyScalar(t * length)
        .addScaledVector(
          axis,
          side *
            (0.1 + (style.water ? 0.1 : 0.038) * Math.sin(t * Math.PI * 5)),
        )
        .addScaledVector(
          up,
          0.035 + loft * Math.sin(Math.PI * t) + 0.045 * (side + 1),
        );
    });
    const trace = pathRibbon(
      points,
      side ? style.width / 2 : style.width,
      effectMaterial(side ? style.color : 0xfff0cc),
    );
    trace.geometry.setDrawRange(0, 0);
    group.add(trace);
    return trace;
  });
  scene.add(group);
  return (time, topDown) => {
    if (time >= 1) return disposeEffect(scene, group);
    group.visible = !topDown;
    const travel = ramp(time, begins, ends);
    const front = Math.ceil(travel * 18);
    const back = Math.max(0, front - 7);
    for (const trace of traces) {
      trace.geometry.setDrawRange(back * 6, (front - back) * 6);
      trace.material.opacity =
        0.62 * beat(time, begins, (begins + ends) / 2, ends + 0.24);
    }
  };
}

function strikeVeil(scene, target, axis, offense, defender, impact, magnitude) {
  const group = new T.Group();
  group.position.copy(target);
  group.rotation.y = Math.atan2(axis.x, axis.z);
  const water = defender.water || offense.water;
  const fans = [-0.86, -0.4, 0, 0.4, 0.86].map((offset, i) => {
    const points = Array.from({ length: 13 }, (_, j) => {
      const t = j / 12;
      return new T.Vector3(
        t * offset * (0.4 + magnitude),
        0.05 + Math.sin(t * Math.PI * 0.76) * (water ? 0.66 : 0.29),
        0.07 + 0.78 * t,
      );
    });
    const ribbon = pathRibbon(
      points,
      water ? 0.095 : 0.028,
      effectMaterial(i % 2 ? defender.color : offense.color),
    );
    group.add(ribbon);
    return ribbon;
  });
  scene.add(group);
  return (time, topDown) => {
    if (time >= 1) return disposeEffect(scene, group);
    group.visible = !topDown;
    const swell = ramp(time, impact - 0.03, impact + 0.29);
    group.scale.set(0.28 + swell, 0.3 + swell, 0.26 + 0.82 * swell);
    for (const fan of fans)
      fan.material.opacity =
        beat(time, impact, impact + 0.064, impact + 0.27) * 0.68;
  };
}

function bishopPulse(scene, from, to, style) {
  const group = new T.Group();
  const leading = new T.Vector3(),
    trailing = new T.Vector3();
  const heads = [0xfffaff, style.color, style.color].map((color, i) => {
    const glow = effectMaterial(color);
    glow.blending = T.AdditiveBlending;
    const head = new T.Mesh(new T.SphereGeometry(1, 18, 10), glow);
    head.renderOrder = 4;
    group.add(head);
    return head;
  });
  const arrival = impactRing(scene, to, style.color, 0.32, 0.24);
  const pull = travelWake(scene, from, to, style, 0.34, 0.76, 0.19);
  scene.add(group);
  return (time, topDown) => {
    arrival(time, topDown);
    pull(time, topDown);
    if (time >= 1) return disposeEffect(scene, group);
    group.visible = !topDown;
    const progress = ramp(time, 0.1, 0.34);
    leading.lerpVectors(from, to, progress).addScaledVector(up, 0.62);
    trailing
      .lerpVectors(from, to, Math.max(0, progress - 0.31))
      .addScaledVector(up, 0.62);
    const opacity = beat(time, 0.09, 0.23, 0.46);
    heads.forEach((head, i) => {
      head.position.lerpVectors(leading, trailing, 0.32 + i * 0.07);
      if (leading.distanceToSquared(trailing) > 0.001) head.lookAt(leading);
      const width = 0.055 + 0.058 * i;
      head.scale.set(
        width,
        width,
        Math.min(0.86, leading.distanceTo(trailing) * 0.55 + width),
      );
      head.material.opacity = opacity * [1, 0.35, 0.16][i];
    });
  };
}

function pawnStrike(scene, piece, direction, style) {
  const strike = new T.Group();
  strike.rotation.y = Math.atan2(direction.x, direction.z);

  const swing = new T.Group();
  swing.rotation.z = -0.46;
  strike.add(swing);

  const arc = new T.Mesh(
    new T.RingGeometry(0.39, 0.63 + style.width, 40, 1, 0, Math.PI * 0.74),
    effectMaterial(style.color),
  );
  arc.rotation.x = -Math.PI / 2;
  const blade = pawnBlade();
  swing.add(arc, blade);
  scene.add(strike);
  return (time, topDown) => {
    if (time >= 1) return disposeEffect(scene, strike);
    strike.visible = !topDown;
    strike.position.copy(piece.position).addScaledVector(direction, 0.31);
    strike.position.y += 0.68;
    const flash = beat(time, 0.32, 0.45, 0.65);
    swing.rotation.y = T.MathUtils.lerp(1.3, -1.6, ramp(time, 0.32, 0.61));
    arc.material.opacity = 0.75 * flash;
    blade.material.opacity = flash;
  };
}

function pawnBlade() {
  const shape = new T.Shape();
  shape.moveTo(0.05, -0.035);
  shape.lineTo(0.39, -0.035);
  shape.lineTo(0.59, 0);
  shape.lineTo(0.39, 0.035);
  shape.lineTo(0.05, 0.035);
  shape.closePath();
  const blade = new T.Mesh(
    new T.ShapeGeometry(shape),
    effectMaterial(0xfff0cc),
  );
  blade.rotation.x = -Math.PI / 2;
  return blade;
}
