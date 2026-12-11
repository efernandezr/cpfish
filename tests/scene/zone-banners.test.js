import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { createZoneBanners } from '../../src/scene/zone-banners.js';
import { fakeDocument } from '../helpers/fake-canvas.js';

describe('createZoneBanners', () => {
  it('makes one hidden banner per zone, above its landmark, with its team name', () => {
    const { doc, calls } = fakeDocument();
    const { group } = createZoneBanners(config, { doc });
    for (const zone of config.zones) {
      const banner = group.getObjectByName(`banner-zone-${zone.id}`);
      expect(banner.isSprite).toBe(true);
      expect(banner.visible).toBe(false);
      expect(banner.position.x).toBeCloseTo(zone.x);
      expect(banner.position.y).toBeCloseTo(floorHeight(zone.x, zone.z, config.floor) + config.banner.heights[zone.landmark]);
    }
    expect(calls.fillText.map((call) => call.text).sort()).toEqual(config.pieces.map((piece) => piece.team).sort());
  });

  it('fades a banner in with its zone bloom and hides it again at 0', () => {
    const banners = createZoneBanners(config, { doc: fakeDocument().doc });
    const banner = banners.group.getObjectByName('banner-zone-3');
    banners.setBloom(3, 0.5);
    expect(banner.visible).toBe(true);
    expect(banner.material.opacity).toBeCloseTo(0.5);
    banners.setBloom(3, 0);
    expect(banner.visible).toBe(false);
    expect(() => banners.setBloom(99, 1)).not.toThrow();
  });

  it('fits every team name on its banner', () => {
    const widths = [];
    const doc = {
      createElement() {
        const context = { fillRect() {}, strokeRect() {}, fillText: (text, x, y, maxWidth) => widths.push(maxWidth) };
        return { width: 0, height: 0, getContext: () => context };
      },
    };
    createZoneBanners(config, { doc });
    expect(widths).toHaveLength(config.zones.length);
    for (const width of widths) expect(width).toBeLessThanOrEqual(config.banner.canvasWidth - 2 * config.banner.borderWidth);
  });

  it('leaves room for the longest team name at full size, so the canvas never squeezes it', () => {
    // The banner font is monospace (Menlo's advance is 0.602 em); 0.61 em per character is a safe
    // estimate of the drawn width without a real canvas.
    const fontSize = Number(config.banner.font.match(/(\d+)px/)[1]);
    const room = config.banner.canvasWidth - 4 * config.banner.borderWidth;
    for (const piece of config.pieces) expect(piece.team.length * 0.61 * fontSize).toBeLessThanOrEqual(room);
  });
});
