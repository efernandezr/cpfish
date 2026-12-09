// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { logoGeometryFromSvg, fallbackLogoGeometry, loadLogoGeometry, createLogoPlants } from '../../src/scene/logo-plants.js';

const look = config.zoneModels['logo-field'];
const plants = look.logoPlants;
const zone = config.zones.find((candidate) => candidate.landmark === 'logo-field');
const logo = (id) => config.martechLogos.find((entry) => entry.id === id);
const svg = (id) => readFileSync(`public${logo(id).file}`, 'utf8');
const fetchText = async (url) => readFileSync(`public${url}`, 'utf8');
const options = { size: plants.logoSize, depth: plants.logoDepth, layer: plants.layer, curveSegments: plants.curveSegments };
const hex = (hexColor) => new THREE.Color(hexColor).getHex();

// The set of colors painted on a geometry, as hex numbers.
function colorsOf(geometry) {
  const { color } = geometry.attributes;
  const found = new Set();
  for (let i = 0; i < color.count; i += 1) found.add(new THREE.Color(color.getX(i), color.getY(i), color.getZ(i)).getHex());
  return found;
}

describe('logoGeometryFromSvg', () => {
  it('builds a logo logoSize across, centered, logoDepth deep, in its own color', () => {
    const geometry = logoGeometryFromSvg(svg('facebook'), { ...options, color: logo('facebook').color });
    geometry.computeBoundingBox();
    const size = geometry.boundingBox.getSize(new THREE.Vector3());
    const center = geometry.boundingBox.getCenter(new THREE.Vector3());
    expect(Math.max(size.x, size.y)).toBeCloseTo(plants.logoSize, 2);
    expect(size.z).toBeCloseTo(plants.logoDepth, 2);
    expect(center.length()).toBeLessThan(1e-3);
    expect([...colorsOf(geometry)]).toEqual([hex(0x0866ff)]);
  });

  it('keeps each path its own color, skips masks, and stands the lettering proud (Salesforce)', () => {
    const geometry = logoGeometryFromSvg(svg('salesforce'), { ...options, color: logo('salesforce').color });
    const colors = colorsOf(geometry);
    expect(colors.has(hex(0x00a1e0))).toBe(true);
    expect(colors.has(hex(0xfffffe))).toBe(true);
    expect(colors.has(hex(0x000000))).toBe(false);
    const { position, color } = geometry.attributes;
    let blueFront = -Infinity;
    let whiteFront = -Infinity;
    const white = new THREE.Color(0xfffffe);
    for (let i = 0; i < position.count; i += 1) {
      const isWhite = Math.abs(color.getX(i) - white.r) < 1e-6;
      if (isWhite) whiteFront = Math.max(whiteFront, position.getZ(i));
      else blueFront = Math.max(blueFront, position.getZ(i));
    }
    expect(whiteFront).toBeGreaterThan(blueFront);
  });

  it('paints a whole logo one flat color when its entry has one (Canva)', () => {
    const geometry = logoGeometryFromSvg(svg('canva'), { ...options, color: logo('canva').color });
    expect([...colorsOf(geometry)]).toEqual([hex(logo('canva').color)]);
  });

  it('throws on an SVG with nothing to draw', () => {
    expect(() => logoGeometryFromSvg('<svg xmlns="http://www.w3.org/2000/svg"></svg>', { ...options, color: 0xffffff })).toThrow();
  });
});

describe('loadLogoGeometry', () => {
  it('falls back to the generic icon, with one warning, when the file is missing or unusable', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fallback = fallbackLogoGeometry({ ...options, color: look.colors.fallback });
    fallback.computeBoundingBox();
    for (const fetcher of [() => Promise.reject(new Error('404')), async () => '<svg xmlns="http://www.w3.org/2000/svg"></svg>']) {
      const geometry = await loadLogoGeometry(logo('salesforce'), options, { fetchText: fetcher, fallbackColor: look.colors.fallback });
      geometry.computeBoundingBox();
      expect(geometry.boundingBox.equals(fallback.boundingBox)).toBe(true);
      expect([...colorsOf(geometry)]).toEqual([hex(look.colors.fallback)]);
    }
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

describe('createLogoPlants', () => {
  const uGrowth = { value: config.bloom.seedlingGrowth };

  it('plants one stalk per spot on the sand and one row per logo', async () => {
    const { group, ready } = createLogoPlants(zone, look, config.martechLogos, config, { uGrowth, fetchText });
    expect(group.name).toBe('logo-plants:logo-field');
    const stalks = group.getObjectByName('logo-stalks');
    expect(stalks.count).toBe(plants.rows * plants.perRow);
    await ready;
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    config.martechLogos.forEach((entry, row) => {
      const fruit = group.getObjectByName(`logo-fruit:${entry.id}`);
      expect(fruit.count).toBe(plants.perRow);
      for (let i = 0; i < fruit.count; i += 1) {
        fruit.getMatrixAt(i, matrix);
        position.setFromMatrixPosition(matrix);
        expect(position.z).toBeCloseTo(zone.z + plants.origin.z + row * plants.rowGap);
        expect(position.y).toBeCloseTo(floorHeight(position.x, position.z, config.floor) - 0.1);
      }
    });
  });

  it('grows the stalks and the logos with the zone bloom', async () => {
    const { group, ready } = createLogoPlants(zone, look, config.martechLogos, config, { uGrowth, fetchText });
    await ready;
    for (const name of ['logo-stalks', ...config.martechLogos.map((entry) => `logo-fruit:${entry.id}`)]) {
      const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>' };
      group.getObjectByName(name).material.onBeforeCompile(shader);
      expect(shader.uniforms.uGrowth, name).toBe(uGrowth);
    }
  });

  it('swings the logos with the tank time only', async () => {
    const { group, ready, update } = createLogoPlants(zone, look, config.martechLogos, config, { uGrowth, fetchText });
    await ready;
    const fruit = group.getObjectByName('logo-fruit:facebook');
    update(1);
    const held = Array.from(fruit.instanceMatrix.array);
    update(1);
    expect(Array.from(fruit.instanceMatrix.array)).toEqual(held);
    update(2);
    expect(Array.from(fruit.instanceMatrix.array)).not.toEqual(held);
  });

  describe('Christmas hats', () => {
    const season = { ...config, seasonal: { plantHats: config.christmas.plantHats }, subModel: { ...config.subModel, hat: config.christmas.hat } };

    it('puts no hat on a plant with the season off', () => {
      const { group } = createLogoPlants(zone, look, config.martechLogos, config, { uGrowth, fetchText });
      expect(group.getObjectByName('christmas-plant-hats')).toBeUndefined();
    });

    it('puts one hat on each plant, on its top, growing with the bloom', () => {
      const { group } = createLogoPlants(zone, look, config.martechLogos, season, { uGrowth, fetchText });
      const hats = group.getObjectByName('christmas-plant-hats');
      expect(hats.count).toBe(plants.rows * plants.perRow);
      hats.geometry.computeBoundingBox();
      const box = hats.geometry.boundingBox;
      expect(box.min.y).toBeGreaterThan(plants.stalkHeight + plants.logoSize * 0.5);
      expect(box.max.x - box.min.x).toBeLessThan(plants.logoSize);
      const colors = new Set();
      const { color } = hats.geometry.attributes;
      for (let i = 0; i < color.count; i += 1) colors.add(new THREE.Color(color.getX(i), color.getY(i), color.getZ(i)).getHex());
      expect(colors).toEqual(new Set([hex(config.christmas.hat.color), hex(config.christmas.hat.trim)]));
      const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>' };
      hats.material.onBeforeCompile(shader);
      expect(shader.uniforms.uGrowth).toBe(uGrowth);
    });
  });
});
