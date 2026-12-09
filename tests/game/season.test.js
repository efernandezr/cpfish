import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { seasonFromUrl, withSeason } from '../../src/game/season.js';

describe('seasonFromUrl', () => {
  it('lets the URL switch the season off or on, else keeps the configured one', () => {
    expect(seasonFromUrl('?season=off', 'christmas')).toBeNull();
    expect(seasonFromUrl('?season=christmas', null)).toBe('christmas');
    expect(seasonFromUrl('', 'christmas')).toBe('christmas');
    expect(seasonFromUrl('?season=easter', null)).toBeNull();
  });
});

describe('withSeason', () => {
  it('leaves the water, and so the falling snow, as it is', () => {
    const out = withSeason(config, 'christmas');
    expect(out.water).toEqual(config.water);
  });

  it('puts the jingle in the sound dial', () => {
    const out = withSeason(config, 'christmas');
    expect(out.audio.modes).toEqual(['song', 'jingle', 'water', 'off']);
    expect(out.audio.defaultMode).toBe('jingle');
    expect(out.audio.jingle).toEqual(config.christmas.audio.jingle);
  });

  it('adds the hat to the sub model and keeps its colors', () => {
    const out = withSeason(config, 'christmas');
    expect(out.subModel.hat).toEqual(config.christmas.hat);
    expect(out.subModel.colors).toEqual(config.subModel.colors);
  });

  it('carries the scene settings in seasonal', () => {
    const out = withSeason(config, 'christmas');
    expect(out.seasonal).toEqual({
      name: 'christmas',
      rockCap: config.christmas.rockCap,
      lighthouseCap: config.christmas.lighthouseCap,
      barnCap: config.christmas.barnCap,
      lights: config.christmas.lights,
      signBulbs: config.christmas.signBulbs,
      tree: config.christmas.tree,
      trees: config.christmas.trees,
      wreath: config.christmas.wreath,
      beam: config.christmas.beam,
      presents: config.christmas.presents,
      stockings: config.christmas.stockings,
      snowGlobe: config.christmas.snowGlobe,
      plantHats: config.christmas.plantHats,
      stationLights: true,
    });
  });

  it('with no season changes nothing but seasonal', () => {
    const out = withSeason(config, null);
    expect(out.seasonal).toBeNull();
    expect(out.subModel.hat).toBeUndefined();
    expect(out.audio.modes).toEqual(['song', 'water', 'off']);
  });

  it('never mutates the input', () => {
    withSeason(config, 'christmas');
    expect(config.water.snow.count).toBe(400);
    expect(config.audio.modes).toEqual(['song', 'water', 'off']);
    expect(config.subModel.hat).toBeUndefined();
    expect(config.seasonal).toBeUndefined();
  });
});
