import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Brand stickers stuck on the inside of the aquarium glass (Task 3h) and, since Task 8b, on
// landmark surfaces too. Every sticker shares one atlas canvas texture and the planes are merged
// into one mesh, so twelve stickers cost one draw call instead of twelve (the budget is already
// over its guideline, rulings P9 and Q2).

// Each wall's inward-facing rotation (a PlaneGeometry's default normal is +Z) and which tank
// axis its position is fixed on. `sign` says which side of that axis the wall sits on.
const WALLS = {
  north: { axis: 'z', sign: -1, rotationY: 0 },
  south: { axis: 'z', sign: 1, rotationY: Math.PI },
  east: { axis: 'x', sign: 1, rotationY: -Math.PI / 2 },
  west: { axis: 'x', sign: -1, rotationY: Math.PI / 2 },
};

const CELLS_PER_SIDE = 4;

const defaultLoadImage = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load image: ${url}`));
    image.src = url;
  });

// tank: { halfWidth, halfDepth }. stickers: config.stickers. One { id, position, rotation,
// planeWidth, planeHeight, cell: { col, row } } per item, in item order; cells are assigned
// row-major in a 4 by 4 grid, so up to 16 stickers share one atlas. A wall item is placed as
// before: inset just inside its wall, at (along, y), rolled by tilt. A pose item is copied as
// given (its plane's center and Euler rotation in the tank's frame, the plane's +Z normal
// pointing off the surface it sits on).
export function stickerPlacements(tank, stickers) {
  const { inset, margin } = stickers;
  return stickers.items.map((item, index) => {
    const planeWidth = item.width + 2 * margin;
    const planeHeight = item.width * item.aspect + 2 * margin;
    const cell = { col: index % CELLS_PER_SIDE, row: Math.floor(index / CELLS_PER_SIDE) };

    if (item.pose) {
      return {
        id: item.id,
        position: { ...item.pose.position },
        rotation: { ...item.pose.rotation },
        planeWidth,
        planeHeight,
        cell,
      };
    }

    const wall = WALLS[item.wall];
    if (!wall) throw new Error(`stickerPlacements: unknown wall "${item.wall}"`);
    const { x, z } = wallPosition(tank, wall, item.along, inset);
    return {
      id: item.id,
      position: { x, y: item.y, z },
      rotation: { x: 0, y: wall.rotationY, z: item.tilt },
      planeWidth,
      planeHeight,
      cell,
    };
  });
}

// tank, stickers as above. Returns { group, ready }: group holds one mesh named `glass-stickers`
// (the merged planes, userData.items the ids in placement order) sharing one MeshStandardMaterial
// whose map is the atlas CanvasTexture. Before any logo loads the atlas is transparent (nothing
// shows); as each logo loads, it is drawn into that item's cell (the die-cut silhouette, grown
// border and rim, then the logo, Task 20) and the texture is flagged needsUpdate; ready resolves
// once every logo has drawn, or failed (a failed one draws nothing and warns; it never rejects
// ready).
export function createGlassStickers(tank, stickers, { doc, loadImage = defaultLoadImage } = {}) {
  const { margin, atlasSize } = stickers;
  const cellSize = atlasSize / CELLS_PER_SIDE;
  const placements = stickerPlacements(tank, stickers);

  const group = new THREE.Group();
  group.name = 'glass-stickers';

  // fog is on by default (MeshStandardMaterial), which is what a wall sticker needs. alphaTest
  // drops the fully clear pixels around the silhouette, so they write no depth.
  const material = new THREE.MeshStandardMaterial({ transparent: true, alphaTest: stickers.alphaTest, roughness: 0.55, metalness: 0 });

  let atlasContext = null;
  let texture = null;
  if (doc) {
    const atlasCanvas = doc.createElement('canvas');
    atlasCanvas.width = atlasSize;
    atlasCanvas.height = atlasSize;
    atlasContext = atlasCanvas.getContext('2d');
    // A fresh canvas is fully transparent: every plane shows nothing until its cell is drawn.
    texture = new THREE.CanvasTexture(atlasCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    material.map = texture;
  }

  const geometries = [];
  const readyList = [];

  for (const placement of placements) {
    const item = stickers.items.find((candidate) => candidate.id === placement.id);
    const { planeWidth, planeHeight, cell } = placement;

    const geometry = new THREE.PlaneGeometry(planeWidth, planeHeight);
    // The plane's own aspect, contained inside its square cell (as the logo is contained inside
    // the plane below), so the UVs below map the plane onto exactly that sub-box: nothing
    // stretches even when the plane's aspect is not square (e.g. the wide incipio sticker).
    const subBox = containBox({ width: planeWidth, height: planeHeight }, { x: 0, y: 0, width: cellSize, height: cellSize });
    applyAtlasUv(geometry, cell, subBox, cellSize, atlasSize);
    bakeTransform(geometry, placement.position, placement.rotation);
    geometries.push(geometry.index ? geometry.toNonIndexed() : geometry);

    if (doc) {
      // Pixels per tank unit at this plane's resolution inside its cell (the same scale the
      // silhouette, border and rim below are drawn at).
      const scale = subBox.width / planeWidth;
      const logoArea = {
        x: subBox.x + margin * scale,
        y: subBox.y + margin * scale,
        width: item.width * scale,
        height: item.width * item.aspect * scale,
      };
      const borderPx = stickers.border * scale;

      const ready = loadImage(item.url)
        .then((image) => {
          // Drawn into a private, cell-sized scratch canvas first (never onto the shared atlas
          // directly): drawDieCut clears its whole canvas before drawing, and the atlas canvas is
          // shared by every sticker, so clearing it would erase sticker cells already drawn.
          const cellCanvas = doc.createElement('canvas');
          cellCanvas.width = cellSize;
          cellCanvas.height = cellSize;
          const cellContext = cellCanvas.getContext('2d');
          drawDieCut(doc, cellContext, image, containBox(image, logoArea), stickers, borderPx);
          atlasContext.drawImage(cellCanvas, cell.col * cellSize, cell.row * cellSize);
          texture.needsUpdate = true;
        })
        .catch((error) => {
          console.warn(`createGlassStickers: could not load the "${item.id}" sticker image; the sticker stays empty.`, error);
        });
      readyList.push(ready);
    }
  }

  const merged = new THREE.Mesh(mergeGeometries(geometries, false), material);
  merged.name = 'glass-stickers';
  merged.userData.items = placements.map((p) => p.id);
  group.add(merged);

  return { group, ready: Promise.all(readyList).then(() => undefined) };
}

// The world x and z of a sticker centered on `along` and inset just inside its wall.
function wallPosition(tank, wall, along, inset) {
  if (wall.axis === 'z') return { x: along, z: wall.sign * (tank.halfDepth - inset) };
  return { x: wall.sign * (tank.halfWidth - inset), z: along };
}

// Bakes `position` and `rotation` ({ x, y, z } each; rotation is an Euler, order 'XYZ', the same
// convention Object3D.rotation.set takes) into `geometry`'s vertices, so many planes can be
// merged into one static mesh at the group's origin.
function bakeTransform(geometry, position, rotation) {
  const object = new THREE.Object3D();
  object.position.set(position.x, position.y, position.z);
  object.rotation.set(rotation.x, rotation.y, rotation.z);
  object.updateMatrix();
  geometry.applyMatrix4(object.matrix);
}

// Remaps `geometry`'s default PlaneGeometry UVs (0 or 1 on each axis, 1 at the plane's local top)
// onto the sub-box of the atlas this plane's cell was given: u runs left to right as the canvas
// does; v is flipped (the canvas' top row, the smaller atlas y, is the plane's local top, v = 1),
// matching how a CanvasTexture already lines up a full canvas with a default-UV plane.
function applyAtlasUv(geometry, cell, subBox, cellSize, atlasSize) {
  const atlasX0 = cell.col * cellSize + subBox.x;
  const atlasX1 = atlasX0 + subBox.width;
  const atlasYTop = cell.row * cellSize + subBox.y;
  const atlasYBottom = atlasYTop + subBox.height;
  const u0 = atlasX0 / atlasSize;
  const u1 = atlasX1 / atlasSize;
  const vTop = 1 - atlasYTop / atlasSize;
  const vBottom = 1 - atlasYBottom / atlasSize;

  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, u0 + u * (u1 - u0), vBottom + v * (vTop - vBottom));
  }
  uv.needsUpdate = true;
}

// Where `image` goes inside `area`, centered and scaled to fit without stretching. `image` need
// only have width and height (a real image, or a plain { width, height } standing in for a
// plane's aspect).
function containBox(image, area) {
  const imageWidth = image.width || image.naturalWidth || area.width;
  const imageHeight = image.height || image.naturalHeight || area.height;
  const scale = Math.min(area.width / imageWidth, area.height / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return { x: area.x + (area.width - width) / 2, y: area.y + (area.height - height) / 2, width, height };
}

// The die-cut look on `context`'s canvas: the silhouette grown by the border plus the rim in the
// edge color, the silhouette grown by the border in paper over it, then the logo on top.
function drawDieCut(doc, context, image, box, stickers, borderPx) {
  const { width, height } = context.canvas;
  const mask = silhouetteMask(doc, image, box, width, height, stickers.alphaCut);
  const rim = grownSilhouette(doc, mask, borderPx + stickers.rimPx, stickers.dilation, stickers.edge, width, height);
  const cut = grownSilhouette(doc, mask, borderPx, stickers.dilation, stickers.paper, width, height);
  context.clearRect(0, 0, width, height);
  context.drawImage(rim, 0, 0);
  context.drawImage(cut, 0, 0);
  context.drawImage(image, box.x, box.y, box.width, box.height);
}

function offscreen(doc, width, height) {
  const canvas = doc.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// The logo drawn at its place with its alpha cut to fully clear or fully solid. Pixels at or
// above alphaCut belong to the silhouette; cutting the alpha first keeps faint fringe pixels
// from piling up into ghost outlines when the silhouette is grown.
function silhouetteMask(doc, image, box, width, height, alphaCut) {
  const canvas = offscreen(doc, width, height);
  const context = canvas.getContext('2d');
  context.drawImage(image, box.x, box.y, box.width, box.height);
  const pixels = context.getImageData(0, 0, width, height);
  const { data } = pixels;
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] >= alphaCut ? 255 : 0;
  context.putImageData(pixels, 0, 0);
  return canvas;
}

// The mask grown by `radius` pixels: drawn once in place and at `steps` offsets on each of
// `rings` circles out to `radius` (inner rings fill in beside thin strokes), then filled with
// `color` wherever it covers ('source-in').
function grownSilhouette(doc, mask, radius, { steps, rings }, color, width, height) {
  const canvas = offscreen(doc, width, height);
  const context = canvas.getContext('2d');
  context.drawImage(mask, 0, 0);
  for (let ring = 1; ring <= rings; ring += 1) {
    const r = (radius * ring) / rings;
    for (let k = 0; k < steps; k += 1) {
      const angle = (k / steps) * Math.PI * 2;
      context.drawImage(mask, Math.cos(angle) * r, Math.sin(angle) * r);
    }
  }
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = color;
  context.fillRect(0, 0, width, height);
  return canvas;
}
