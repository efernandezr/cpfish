// What a zone's bloom changes in the scene: the crop field's growth uniform, the landmark's
// light materials, and extra growth fields (uniforms with their own starting value, such as a
// trial plot or the globe's sprouts). environment.js makes one target per zone; landmarks,
// zone-dressing.js and the zone builders fill it.

export function createBloomTarget(bloom) {
  return { growth: { value: bloom.seedlingGrowth }, lights: [], fields: [] };
}

// Adds materials that light up on bloom. Materials without an emissive channel are skipped;
// dark ones take the bloom light color; all start unlit, except a light that carries its own
// userData.bloomRange ({ base, peak }, such as the Lynx star): it glows at base and the bloom
// takes it to peak.
export function registerLights(target, materials, bloom) {
  for (const material of materials) {
    if (!material.emissive || target.lights.includes(material)) continue;
    if (material.emissive.getHex() === 0) material.emissive.setHex(bloom.lightColor);
    material.emissiveIntensity = material.userData.bloomRange?.base ?? 0;
    target.lights.push(material);
  }
}

// Adds a growth uniform with its own starting value (a trial plot, the globe's sprouts). The
// bloom takes it from `base` to 1, like the zone's own crop growth.
export function registerGrowth(target, uniform, base) {
  if (!target.fields.some((field) => field.uniform === uniform)) target.fields.push({ uniform, base });
  uniform.value = base;
}

// amount runs 0 (seedlings, unlit) to 1 (full height, lit).
export function applyBloom(target, amount, bloom) {
  target.growth.value = bloom.seedlingGrowth + (1 - bloom.seedlingGrowth) * amount;
  for (const { uniform, base } of target.fields) uniform.value = base + (1 - base) * amount;
  for (const material of target.lights) {
    const { base = 0, peak = bloom.lightIntensity } = material.userData.bloomRange ?? {};
    material.emissiveIntensity = base + (peak - base) * amount;
  }
}
