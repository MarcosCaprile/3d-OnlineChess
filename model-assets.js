import {
  AnimationMixer,
  Box3,
  Float32BufferAttribute,
  Matrix4,
  MathUtils,
  EquirectangularReflectionMapping,
  Group,
  LoopOnce,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const exportedClips = new WeakMap();
const heights = { p: 0.94, n: 1.28, b: 1.34, r: 1.12, q: 1.51, k: 1.62 };

export function modelLibrary(onReady) {
  const sources = ROCHADE_MODEL_ASSETS;
  const loader = new GLTFLoader();
  const textureLoader = new TextureLoader();
  const models = new Map();
  const horizons = new Map();

  function request(key) {
    if (!sources[key] || models.has(key)) return;
    models.set(key, null);
    loader
      .loadAsync(sources[key])
      .then(({ scene, animations }) => {
        const name = key.split("/").at(-1);
        const type = name.at(-1);
        const model = name === "arena" ? scene : onSquare(scene, type);
        if (key.startsWith("elements/") && name !== "arena")
          treatElements(model, name[0]);
        if (
          !animations.length &&
          key.startsWith("court/") &&
          ["p", "k"].includes(type)
        )
          addCourtPoses(model, type);
        models.set(key, { model, animations });
        onReady(key);
      })
      .catch((error) => {
        // Keep the playable fallback when a device fails to download or decode an asset.
        console.warn("Rochade model unavailable", key, error);
      });
  }

  return {
    preload(theme, side) {
      if (!theme) return;
      for (const type of Object.keys(heights))
        request(theme + "/" + side + "-" + type);
    },
    preloadArena(theme) {
      if (!theme) return;
      request(theme + "/arena");
      const source = ROCHADE_ARENA_BACKDROPS[theme];
      if (!source || horizons.has(theme)) return;
      horizons.set(theme, null);
      textureLoader
        .loadAsync(source)
        .then((texture) => {
          texture.colorSpace = SRGBColorSpace;
          texture.mapping = EquirectangularReflectionMapping;
          horizons.set(theme, texture);
          onReady(theme + "/horizon");
        })
        .catch((error) =>
          console.warn("Rochade panorama unavailable", theme, error),
        );
    },
    horizon(theme) {
      return horizons.get(theme) ?? null;
    },
    arena(theme) {
      const entry = models.get(theme + "/arena");
      return entry ? clone(entry.model) : null;
    },
    piece(theme, side, type) {
      const entry = models.get(theme + "/" + side + "-" + type);
      if (!entry) return null;
      const model = clone(entry.model);
      // The exported models face +Z. White advances toward -Z.
      model.rotation.y = side === "w" ? Math.PI : 0;
      if (entry.animations.length) exportedClips.set(model, entry.animations);
      return model;
    },
  };
}

export function animateModel(model, name) {
  if (!model) return null;
  const clip = exportedClips
    .get(model)
    ?.find((item) => item.name.toLowerCase() === name);
  if (!clip?.duration) {
    if (name !== "capture" || !hasPose(model, "swing")) return null;
    return (time) => {
      const windup = MathUtils.smoothstep(time, 0.04, 0.34);
      const release = 1 - MathUtils.smoothstep(time, 0.46, 0.91);
      poseModel(model, "swing", windup * release);
    };
  }
  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip).setLoop(LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  return (time) => {
    if (time >= 1) mixer.stopAllAction();
    else mixer.setTime(time * clip.duration);
  };
}

function treatElements(model, side) {
  model.traverse((object) => {
    if (!object.isMesh || !object.geometry.getAttribute("color")) return;
    const surface = object.material;
    if (side === "b") {
      surface.roughness = 0.24;
      if (surface.isMeshPhysicalMaterial) {
        surface.clearcoat = 0.91;
        surface.clearcoatRoughness = 0.12;
        surface.ior = 1.333;
        surface.transmission = 0.16;
        surface.thickness = 0.19;
        surface.attenuationDistance = 1.35;
        surface.attenuationColor.setHex(0x9bdffc);
      }
    } else {
      surface.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
           #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
             vec3 ember = vColor.rgb;
             float heat = smoothstep(0.48, 0.95, ember.r)
               * smoothstep(0.10, 0.42, ember.r - ember.b);
             totalEmissiveRadiance += ember * (heat * 1.28);
           #endif`,
        );
      };
      surface.customProgramCacheKey = () => "rochade fire vertex emission";
    }
  });
}

function hasPose(model, name) {
  let found = false;
  model?.traverse((object) => {
    if (object.morphTargetDictionary?.[name] !== undefined) found = true;
  });
  return found;
}

export function poseModel(model, name, strength) {
  model?.traverse((object) => {
    const index = object.morphTargetDictionary?.[name];
    if (index !== undefined) object.morphTargetInfluences[index] = strength;
  });
}

function addCourtPoses(model, type) {
  model.updateMatrixWorld(true);
  const height = new Box3().setFromObject(model, true).max.y;
  const names = type === "p" ? ["swing"] : ["kneel", "greet"];
  const point = new Vector3();
  const changed = new Vector3();
  const local = new Vector3();
  const inverse = new Matrix4();
  model.traverse((object) => {
    if (!object.isMesh || object.morphTargetInfluences?.length) return;
    const geometry = object.geometry.clone();
    const position = geometry.getAttribute("position");
    inverse.copy(object.matrixWorld).invert();
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = names.map((name) => {
      const deltas = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i++) {
        local.fromBufferAttribute(position, i);
        point.copy(local).applyMatrix4(object.matrixWorld);
        changed.copy(point);
        const vertical = point.y / height;
        const upper = MathUtils.smoothstep(vertical, 0.28, 0.74);
        if (name === "kneel") {
          changed.y -= height * 0.21 * upper;
          changed.z += height * 0.19 * upper;
          changed.x += height * 0.045 * upper;
        } else if (name === "greet") {
          changed.z += height * 0.095 * upper;
          changed.y -= height * 0.055 * upper;
        } else {
          const side = MathUtils.smoothstep(Math.abs(point.x), 0.045, 0.24);
          const shoulder = MathUtils.smoothstep(vertical, 0.42, 0.66);
          const sideWeight = side * shoulder;
          changed.z += height * (upper * 0.045 + sideWeight * 0.21);
          changed.y += height * 0.087 * sideWeight;
          changed.x -= height * 0.105 * sideWeight * Math.sign(point.x);
        }
        changed.applyMatrix4(inverse).sub(local);
        deltas.set([changed.x, changed.y, changed.z], i * 3);
      }
      const attribute = new Float32BufferAttribute(deltas, 3);
      attribute.name = name;
      return attribute;
    });
    object.geometry = geometry;
    object.updateMorphTargets();
  });
}

function onSquare(scene, type) {
  const bounds = new Box3().setFromObject(scene, true);
  const size = bounds.getSize(new Vector3());
  if (
    ![size.x, size.y, size.z].every(Number.isFinite) ||
    size.y <= 0 ||
    size.x <= 0 ||
    size.z <= 0
  )
    throw new Error("Empty piece geometry");
  const center = bounds.getCenter(new Vector3());
  const scale = Math.min(
    heights[type] / size.y,
    0.86 / Math.max(size.x, size.z),
  );
  scene.traverse((object) => {
    if (!object.isMesh || object.geometry.hasAttribute("normal")) return;
    object.geometry.computeVertexNormals();
    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    for (const surface of materials) surface.flatShading = false;
  });
  const result = new Group();
  result.add(scene);
  scene.position.x -= center.x;
  scene.position.z -= center.z;
  scene.position.y -= bounds.min.y;
  result.scale.setScalar(scale);
  return result;
}
