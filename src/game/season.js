// The season switch (Christmas plan, Task 1). Pure: no Three.js, no DOM.
// seasonFromUrl reads ?season=; withSeason returns a config with the season's blocks merged in,
// copying only the blocks it changes (audio, subModel).

export function seasonFromUrl(search, configured) {
  const value = new URLSearchParams(search).get('season');
  if (value === 'off') return null;
  if (value === 'christmas') return 'christmas';
  return configured;
}

export function withSeason(config, season) {
  if (season !== 'christmas') return { ...config, seasonal: null };
  const c = config.christmas;
  return {
    ...config,
    audio: {
      ...config.audio,
      modes: c.audio.modes,
      defaultMode: c.audio.defaultMode,
      jingle: c.audio.jingle,
    },
    subModel: { ...config.subModel, hat: c.hat },
    seasonal: {
      name: 'christmas',
      rockCap: c.rockCap,
      lighthouseCap: c.lighthouseCap,
      barnCap: c.barnCap,
      lights: c.lights,
      signBulbs: c.signBulbs,
      tree: c.tree,
      trees: c.trees,
      wreath: c.wreath,
      beam: c.beam,
      presents: c.presents,
      stockings: c.stockings,
      snowGlobe: c.snowGlobe,
      plantHats: c.plantHats,
      stationLights: true,
    },
  };
}
