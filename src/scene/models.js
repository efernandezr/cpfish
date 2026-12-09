import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Loads a GLTF model once per key, scales it to the target size given in
// config.models, and caches the scaled template so later calls are a cheap
// clone instead of a new network load.

const defaultLoader = new GLTFLoader();
const templates = new Map();

function measure(object) {
  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  box.getSize(size);
  return size;
}

// `length` scales from the model's longest horizontal side (x or z),
// `height` scales from its vertical extent (y).
function scaleFactor(size, spec) {
  if (spec.height != null) return spec.height / size.y;
  return spec.length / Math.max(size.x, size.z);
}

export function loadModel(key, models, loader = defaultLoader) {
  if (!templates.has(key)) {
    const spec = models[key];
    const template = new Promise((resolve, reject) => {
      loader.load(
        spec.url,
        (gltf) => {
          const object = gltf.scene;
          object.scale.setScalar(scaleFactor(measure(object), spec));
          resolve(object);
        },
        undefined,
        reject,
      );
    });
    templates.set(key, template);
  }
  return templates.get(key).then((template) => template.clone());
}
