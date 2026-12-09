import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// jsdom has no network or file loader, so tests/scene/colliders.test.js only ever sees the
// grey-box stand-ins (dressZone()'s GLB fetch fails there and it warns, on purpose). This helper
// reads the real GLBs straight off disk and parses them with GLTFLoader.parseAsync, so the
// collider math in the tests runs against the actual models.
export function fileLoader() {
  const gltfLoader = new GLTFLoader();
  return {
    load(url, onLoad, _onProgress, onError) {
      try {
        const bytes = readFileSync(`public${url}`);
        const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        gltfLoader.parseAsync(arrayBuffer, '').then(onLoad, onError);
      } catch (error) {
        onError(error);
      }
    },
  };
}
