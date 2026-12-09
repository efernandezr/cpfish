import { describe, it, expect } from 'vitest';
import { createGlassStickers } from '../../src/scene/glass-stickers.js';

const TANK = { halfWidth: 60, halfDepth: 60 };

// One item only: the atlas's cell (3, 3) (the grid's last cell) then has no twelfth sticker to
// draw into it, so it stays transparent, the easiest way to prove a cell nothing drew into is
// left alone rather than cleared or stretched over.
// rimPx is wider than production's (2) only so the rim band is a few pixels wide at this test's
// scale, comfortably sampled by one pixel check; it is still in the same fixed-pixel units
// (unscaled by the plane's resolution) as the real config.
const STICKERS = {
  inset: 0.15,
  margin: 0.3,
  border: 0.22,
  rimPx: 12,
  dilation: { steps: 16, rings: 1 },
  alphaTest: 0.02,
  alphaCut: 128,
  paper: '#f7f4ec',
  edge: 'rgba(0,0,0,0.18)',
  atlasSize: 2048,
  items: [{ id: 'logo-a', url: '/a.png', wall: 'east', along: 0, y: 10, width: 6, aspect: 1, tilt: 0 }],
};

// A 64 by 64 fake image, alpha and RGB in one buffer, a solid opaque white square centered in an
// otherwise fully transparent field.
function solidSquareImage(size = 64, insetFraction = 0.25) {
  const data = new Uint8ClampedArray(size * size * 4);
  const inset = Math.round(size * insetFraction);
  for (let y = inset; y < size - inset; y += 1) {
    for (let x = inset; x < size - inset; x += 1) {
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = 255;
    }
  }
  return { width: size, height: size, data };
}

function parseColor(value) {
  if (value.startsWith('#')) {
    const n = parseInt(value.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
  }
  const inside = value.slice(value.indexOf('(') + 1, value.indexOf(')'));
  const [r, g, b, a = 1] = inside.split(',').map((part) => parseFloat(part));
  return [r, g, b, Math.round(a * 255)];
}

// A real (if minimal) 2D canvas: an addressable RGBA pixel buffer, so a test can read back actual
// pixels after the die-cut pipeline has drawn into it, not just the sequence of calls it made.
function makePixelCanvas() {
  let w = 0;
  let h = 0;
  let data = new Uint8ClampedArray(0);
  const canvas = {
    get width() {
      return w;
    },
    set width(value) {
      w = value;
      data = new Uint8ClampedArray(w * h * 4);
    },
    get height() {
      return h;
    },
    set height(value) {
      h = value;
      data = new Uint8ClampedArray(w * h * 4);
    },
    get data() {
      return data;
    },
  };

  function clampedRect(x, y, width, height) {
    return {
      x0: Math.max(0, Math.floor(x)),
      y0: Math.max(0, Math.floor(y)),
      x1: Math.min(w, Math.ceil(x + width)),
      y1: Math.min(h, Math.ceil(y + height)),
    };
  }

  const context = {
    canvas,
    fillStyle: '',
    globalCompositeOperation: 'source-over',
    clearRect(x, y, width, height) {
      const { x0, y0, x1, y1 } = clampedRect(x, y, width, height);
      for (let yy = y0; yy < y1; yy += 1) {
        for (let xx = x0; xx < x1; xx += 1) {
          const i = (yy * w + xx) * 4;
          data[i] = 0;
          data[i + 1] = 0;
          data[i + 2] = 0;
          data[i + 3] = 0;
        }
      }
    },
    fillRect(x, y, width, height) {
      const [r, g, b, a] = parseColor(context.fillStyle);
      const sourceIn = context.globalCompositeOperation === 'source-in';
      const { x0, y0, x1, y1 } = clampedRect(x, y, width, height);
      for (let yy = y0; yy < y1; yy += 1) {
        for (let xx = x0; xx < x1; xx += 1) {
          const i = (yy * w + xx) * 4;
          if (sourceIn && data[i + 3] === 0) continue;
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = a;
        }
      }
    },
    drawImage(source, ...args) {
      const sw = source.width;
      const sh = source.height;
      const sdata = source.data;
      const [dx, dy, dw, dh] = args.length === 2 ? [args[0], args[1], sw, sh] : args;
      const { x0, y0, x1, y1 } = clampedRect(dx, dy, dw, dh);
      for (let yy = y0; yy < y1; yy += 1) {
        for (let xx = x0; xx < x1; xx += 1) {
          const sx = Math.min(sw - 1, Math.max(0, Math.floor(((xx + 0.5 - dx) / dw) * sw)));
          const sy = Math.min(sh - 1, Math.max(0, Math.floor(((yy + 0.5 - dy) / dh) * sh)));
          const si = (sy * sw + sx) * 4;
          if (sdata[si + 3] === 0) continue;
          const di = (yy * w + xx) * 4;
          data[di] = sdata[si];
          data[di + 1] = sdata[si + 1];
          data[di + 2] = sdata[si + 2];
          data[di + 3] = sdata[si + 3];
        }
      }
    },
    getImageData(x, y, width, height) {
      const out = new Uint8ClampedArray(width * height * 4);
      for (let yy = 0; yy < height; yy += 1) {
        for (let xx = 0; xx < width; xx += 1) {
          const si = ((y + yy) * w + (x + xx)) * 4;
          const di = (yy * width + xx) * 4;
          out[di] = data[si];
          out[di + 1] = data[si + 1];
          out[di + 2] = data[si + 2];
          out[di + 3] = data[si + 3];
        }
      }
      return { data: out };
    },
    putImageData(imageData) {
      // Every call in this module writes back the full canvas at (0, 0).
      data.set(imageData.data.subarray(0, data.length));
    },
  };

  canvas.getContext = () => context;
  return canvas;
}

function pixelDoc() {
  const canvases = [];
  return {
    canvases,
    createElement(tag) {
      if (tag !== 'canvas') throw new Error(`Unexpected element: ${tag}`);
      const canvas = makePixelCanvas();
      canvases.push(canvas);
      return canvas;
    },
  };
}

describe('the sticker atlas', () => {
  it('draws each logo into its own cell of one shared, atlasSize square canvas', async () => {
    const doc = pixelDoc();
    const image = solidSquareImage();
    const { group, ready } = createGlassStickers(TANK, STICKERS, { doc, loadImage: () => Promise.resolve(image) });
    await ready;

    const [atlas] = doc.canvases;
    expect(atlas.width).toBe(STICKERS.atlasSize);
    expect(atlas.height).toBe(STICKERS.atlasSize);

    const cellSize = STICKERS.atlasSize / 4;
    const alphaAt = (px, py) => atlas.data[(py * atlas.width + px) * 4 + 3];
    const pixelAt = (px, py) => {
      const i = (py * atlas.width + px) * 4;
      return [atlas.data[i], atlas.data[i + 1], atlas.data[i + 2], atlas.data[i + 3]];
    };

    // Cell (0, 0): the one logo in this fixture drew here. Its center sits inside the grown
    // die-cut silhouette, so it reads opaque.
    const cell00Center = Math.round(cellSize / 2);
    expect(alphaAt(cell00Center, cell00Center)).toBeGreaterThan(0);

    // Cell (3, 3): the grid's last cell, with no twelfth sticker in this fixture to draw into
    // it. Nothing drew there, so it stays fully transparent.
    const cell33Center = 3 * cellSize + Math.round(cellSize / 2);
    expect(alphaAt(cell33Center, cell33Center)).toBe(0);

    // The die-cut border and rim actually draw in the atlas path, not just the logo itself: a
    // point strictly outside the fake logo's known opaque square but inside the border's reach is
    // paper-colored (stickers.paper), and a point just past that, inside the rim's reach, is the
    // edge color (stickers.edge). This fixture's one item is square and fills its cell exactly
    // (aspect 1, margin leaves no padding against the square cell), so its own plane-to-pixel
    // scale is simply cellSize / planeWidth; the fake image's opaque square is the middle 50% of
    // its own 64 by 64 frame (solidSquareImage's default insetFraction of 0.25 on each side).
    const item = STICKERS.items[0];
    const planeWidth = item.width + 2 * STICKERS.margin;
    const scale = cellSize / planeWidth;
    const logoWidthPx = item.width * scale;
    const maskHalfWidthPx = logoWidthPx * 0.25;
    const borderPx = STICKERS.border * scale;

    const paperX = cell00Center + Math.round(maskHalfWidthPx + borderPx / 2);
    expect(pixelAt(paperX, cell00Center)).toEqual([0xf7, 0xf4, 0xec, 255]);

    const rimX = cell00Center + Math.round(maskHalfWidthPx + borderPx + STICKERS.rimPx / 2);
    const rimPixel = pixelAt(rimX, cell00Center);
    expect(rimPixel[0]).toBe(0);
    expect(rimPixel[1]).toBe(0);
    expect(rimPixel[2]).toBe(0);
    expect(rimPixel[3]).toBeCloseTo(Math.round(0.18 * 255), 0);

    const mesh = group.children.find((o) => o.isMesh);
    const uv = mesh.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      expect(uv.getX(i)).toBeGreaterThanOrEqual(0);
      expect(uv.getX(i)).toBeLessThanOrEqual(0.25);
      expect(uv.getY(i)).toBeGreaterThanOrEqual(0.75);
      expect(uv.getY(i)).toBeLessThanOrEqual(1);
    }
  });
});
