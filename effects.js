import * as T from "three";
export function impact(scene) {
  const group = new T.Group();
  const ring = new T.Mesh(
    new T.RingGeometry(0.9, 1, 64),
    new T.MeshBasicMaterial({
      color: 0x79ffdf,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);
  const geo = new T.OctahedronGeometry(0.075);
  const sparks = Array.from({ length: 32 }, (_, i) => {
    const shard = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        color: [0x9bfff2, 0xffd789, 0xffffff, 0x68beff][i % 4],
        toneMapped: false,
      }),
    );
    group.add(shard);
    return {
      shard,
      angle: i * 2.4,
      speed: 0.48 + Math.random() * 0.92,
      height: 0.3 + Math.random() * 1.25,
    };
  });
  return (victim, t) => {
    if (t >= 1) {
      scene.remove(group, victim);
      return;
    }
    if (t < 0.36) return;
    const u = (t - 0.36) / 0.64;
    if (!group.parent) {
      group.position.copy(victim.position);
      group.position.y = 0.045;
      scene.add(group);
    }
    ring.scale.setScalar(0.14 + 1.15 * (1 - (1 - u) ** 3));
    ring.material.opacity = (1 - u) ** 2;
    victim.rotation.z = u * 2.7;
    victim.scale.setScalar(Math.max(0, 1 - 2 * u));
    victim.position.y = Math.sin(u * Math.PI) * 0.42;
    for (const { shard, angle, speed, height } of sparks) {
      const d = speed * (1 - (1 - u) ** 2);
      shard.position.set(
        d * Math.cos(angle),
        0.28 * (1 - u) + 4 * height * u * (1 - u),
        d * Math.sin(angle),
      );
      shard.rotation.set(angle + u * 7, angle + u * 6, u * 5);
      shard.scale.set(1 - u, 2.4 * (1 - u), 1 - u);
    }
  };
}
