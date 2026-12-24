import * as T from "three";
import { poseModel } from "./model-assets.js";

const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
const boardUp = new T.Vector3(0, 1, 0);
function modelFacing(piece) {
  const forward = new T.Vector3(0, 0, 1).applyQuaternion(
    piece.children[0].quaternion,
  );
  return Math.atan2(forward.x, forward.z);
}

function part(parent, geometry, material) {
  const mesh = new T.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}
function cameraAround(camera, focus, angle, distance, height) {
  camera.position.set(
    focus.x + Math.cos(angle) * distance,
    focus.y + height,
    focus.z + Math.sin(angle) * distance,
  );
  camera.lookAt(focus);
  camera.updateMatrixWorld();
}
function arm(parent, material) {
  const sleeve = part(
    parent,
    new T.CylinderGeometry(0.074, 0.1, 1, 12),
    material,
  );
  const glove = part(parent, new T.SphereGeometry(0.085, 12, 8), material);
  return (shoulder, hand) => {
    const reach = hand.clone().sub(shoulder);
    sleeve.position.lerpVectors(shoulder, hand, 0.5);
    sleeve.scale.y = reach.length();
    sleeve.quaternion.setFromUnitVectors(boardUp, reach.normalize());
    glove.position.copy(hand);
  };
}

export function ending(scene, kings, attackers, { result, reason, color }) {
  const matt = reason === "Schachmatt";
  const patt = reason === "Patt";
  const timed = reason === "Zeit abgelaufen";
  const won = result === color;
  const loser = result === "w" ? kings.b : kings.w;
  const focusPiece = patt ? kings.w : loser;
  const saved = new Map(
    Object.values(kings).map((king) => [
      king,
      { point: king.position.clone(), rotation: king.rotation.clone() },
    ]),
  );
  const origin = saved.get(focusPiece).point;
  const group = new T.Group();
  scene.add(group);
  const focus = origin.clone().add(new T.Vector3(0, 0.66, 0));
  const contact = new T.Vector3(0, 0.75, 0);
  const midpoint = contact.clone();
  const sleeves = patt && {
    w: arm(
      group,
      new T.MeshStandardMaterial({ color: 0xf6d9a8, metalness: 0.38 }),
    ),
    b: arm(
      group,
      new T.MeshStandardMaterial({ color: 0x466387, metalness: 0.38 }),
    ),
  };
  const accent = new T.MeshBasicMaterial({
    color: 0xffc971,
    transparent: true,
    opacity: 0,
  });
  const targets = matt
    ? attackers.map((position) => {
        const ring = part(group, new T.RingGeometry(0.37, 0.46, 40), accent);
        ring.rotation.x = -Math.PI / 2;
        ring.position.copy(position).addScaledVector(boardUp, 0.027);
        return position;
      })
    : [];
  const clockParts = [];
  if (timed) {
    const timer = part(
      group,
      new T.CylinderGeometry(0.32, 0.39, 0.13, 30),
      new T.MeshStandardMaterial({
        color: 0x1d1b32,
        metalness: 0.5,
        roughness: 0.3,
      }),
    );
    timer.position.copy(origin).addScaledVector(boardUp, 0.073);
    for (let i = 0; i < 8; i++) {
      const angle = (2 * Math.PI * i) / 8;
      const lamp = part(
        group,
        new T.SphereGeometry(0.049, 10, 8),
        new T.MeshBasicMaterial({ color: 0xff7639 }),
      );
      lamp.position
        .copy(origin)
        .add(
          new T.Vector3(0.36 * Math.cos(angle), 0.11, 0.36 * Math.sin(angle)),
        );
      clockParts.push(lamp);
    }
    clockParts.push(timer);
  }
  const fragments = timed
    ? Array.from({ length: 14 }, (_, i) => {
        const shard = part(
          group,
          new T.IcosahedronGeometry(0.08 + (i % 3) * 0.025, 0),
          new T.MeshBasicMaterial({
            color: i % 2 ? 0xfaa75e : 0xf8e3bf,
            transparent: true,
          }),
        );
        shard.visible = false;
        return shard;
      })
    : [];
  const tears =
    !won && result !== "d"
      ? [-1, 1].map(() =>
          part(
            group,
            new T.SphereGeometry(0.048, 12, 8),
            new T.MeshBasicMaterial({
              color: 0x8feaff,
              transparent: true,
              opacity: 0,
            }),
          ),
        )
      : [];

  function update(time, camera) {
    const end = ease(time, 0.68, 0.85);
    if (patt) {
      const approach = ease(time, 0.06, 0.55);
      const offer = ease(time, 0.43, 0.64);
      const shake =
        Math.sin((time - 0.64) * 53) * 0.08 * (1 - ease(time, 0.69, 0.89));
      contact.set(0, 0.75 + shake * offer, 0);
      for (const [key, sign] of [
        ["w", 1],
        ["b", -1],
      ]) {
        const king = kings[key];
        king.position.lerpVectors(
          saved.get(king).point,
          new T.Vector3(sign * 0.51, 0, 0),
          approach,
        );
        king.position.y = 0.075 * Math.abs(Math.sin(approach * 5 * Math.PI));
        const turn = (-sign * Math.PI) / 2 - modelFacing(king);
        king.rotation.y = Math.atan2(Math.sin(turn), Math.cos(turn)) * approach;
        const shoulder = king.position
          .clone()
          .add(new T.Vector3(-0.2 * sign, 0.76, 0));
        sleeves[key](shoulder, shoulder.clone().lerp(contact, offer));
      }
      cameraAround(camera, midpoint, 0.78 + time * 0.42, 4.7, 2.2);
      return;
    }
    if (matt && time < 0.68) {
      const overview = ease(time, 0.2, 0.36) * (1 - ease(time, 0.47, 0.59));
      const attacker = targets[0] ?? origin;
      const center = focus
        .clone()
        .lerp(attacker.clone().lerp(origin, 0.5), 0.77 * overview);
      const fall = ease(time, 0.52, 0.68);
      const kneel = ease(time, 0.5, 0.6);
      poseModel(loser.children[0], "kneel", kneel);
      loser.scale.y = 1 - 0.25 * kneel;
      loser.rotation.x = 1.53 * fall;
      loser.position.y = 0.19 * fall;
      accent.opacity = 0.95 * overview;
      cameraAround(
        camera,
        center,
        0.38 + time * 1.85,
        3.45 + overview * Math.max(4.8, attacker.distanceTo(origin)),
        1.15 + 3.1 * overview,
      );
      return;
    }
    if (timed && time < 0.68) {
      const seconds = 1 - ease(time, 0.02, 0.4);
      clockParts.forEach((lamp, i) => {
        lamp.visible = i === 8 || i / 8 < seconds;
      });
      const blast = ease(time, 0.4, 0.66);
      loser.scale.setScalar(1 - ease(time, 0.4, 0.45));
      fragments.forEach((shard, i) => {
        shard.visible = blast > 0;
        const angle = i * 2.4;
        shard.position
          .copy(origin)
          .add(
            new T.Vector3(
              Math.cos(angle) * blast * 1.45,
              0.31 + Math.sin(blast * Math.PI * 0.87) * (0.6 + (i % 4) * 0.18),
              Math.sin(angle) * blast * 1.45,
            ),
          );
        shard.scale.setScalar(1 - blast);
        shard.material.opacity = 1 - blast;
      });
      cameraAround(
        camera,
        focus,
        0.85 + time * 0.28,
        4.5 - ease(time, 0, 0.37) * 1.5 + blast * 0.6,
        1.3,
      );
      return;
    }

    clockParts.forEach((part) => {
      part.visible = false;
    });
    fragments.forEach((part) => {
      part.visible = false;
    });
    const hero = kings[color];
    const home = saved.get(hero);
    hero.scale.setScalar(1);
    poseModel(hero.children[0], "kneel", 0);
    hero.position.copy(home.point);
    hero.rotation.copy(home.rotation);
    const portraitAngle = 1.08;
    const facing = Math.PI / 2 - portraitAngle;
    hero.rotation.y = facing - modelFacing(hero);
    const emotion = result === "d" ? 0 : (time - 0.66) * 19;
    if (result !== "d") {
      hero.position.y = won ? Math.abs(Math.sin(emotion)) * 0.54 * end : 0.01;
      hero.rotation.z = Math.sin(emotion * 0.62) * (won ? 0.29 : 0.075) * end;
      hero.position.x += won ? Math.sin(emotion * 0.45) * end * 0.3 : 0;
      tears.forEach((drop, i) => {
        const drip = (Math.max(0, emotion) / 5 + 0.18 * i) % 1;
        drop.position
          .copy(hero.position)
          .add(
            new T.Vector3(
              (i ? -1 : 1) * 0.14,
              1.13 - 0.72 * drip,
              0.25,
            ).applyAxisAngle(boardUp, facing),
          );
        drop.scale.set(0.85, 1.26, 0.85);
        drop.material.opacity = end * (1 - drip);
      });
    }
    cameraAround(
      camera,
      hero.position.clone().add(new T.Vector3(0, 0.56, 0)),
      portraitAngle,
      3.55,
      1.15,
    );
  }

  return {
    duration: patt ? 4200 : matt || timed ? 5100 : 2800,
    update,
    dispose() {
      scene.remove(group);
      const materials = new Set([accent]);
      group.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry.dispose();
        materials.add(object.material);
      });
      materials.forEach((finish) => finish.dispose());
      for (const [king, state] of saved) {
        king.position.copy(state.point);
        king.rotation.copy(state.rotation);
        poseModel(king.children[0], "kneel", 0);
        poseModel(king.children[0], "greet", 0);
        king.scale.set(1, 1, 1);
      }
    },
  };
}

export function studioCamera(camera, focus, type, yaw) {
  if (type !== "board")
    cameraAround(
      camera,
      focus,
      yaw + 0.65,
      type === "ground" ? 5.3 : 2.7,
      type === "ground" ? 0.32 : 1.1,
    );
}
