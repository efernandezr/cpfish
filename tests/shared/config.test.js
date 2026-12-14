import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { config } from '../../shared/config.js';

describe('config', () => {
  it('has 5 pieces with unique ids', () => {
    const ids = config.pieces.map((piece) => piece.id);
    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(5);
  });

  it('has 5 zones with unique ids and known landmarks', () => {
    const landmarks = ['barn-lighthouse', 'drone-field', 'field-school', 'seed-globe', 'logo-field'];
    expect(config.zones).toHaveLength(5);
    expect(new Set(config.zones.map((zone) => zone.id)).size).toBe(5);
    for (const zone of config.zones) expect(landmarks).toContain(zone.landmark);
  });

  it('maps every piece to an existing zone, one piece per zone', () => {
    const zoneIds = config.zones.map((zone) => zone.id);
    const used = config.pieces.map((piece) => piece.zone);
    for (const zone of used) expect(zoneIds).toContain(zone);
    expect(new Set(used).size).toBe(5);
  });

  it('gives every piece a team name, a video path and a positive duration', () => {
    for (const piece of config.pieces) {
      expect(piece.team.length).toBeGreaterThan(0);
      expect(piece.video).toMatch(/^\/videos\/.+\.mp4$/);
      expect(piece.durationSec).toBeGreaterThan(0);
    }
  });

  it('has a piece model block with positive numbers', () => {
    const { haloInnerColor, haloOuterColor, puzzle, ...numeric } = config.pieceModel;
    expect(haloInnerColor.length).toBeGreaterThan(0);
    expect(haloOuterColor.length).toBeGreaterThan(0);
    for (const value of Object.values(numeric)) expect(value).toBeGreaterThan(0);
    for (const value of Object.values(puzzle)) expect(value).toBeGreaterThan(0);
    // A knob and the socket opposite it fit on one edge without touching; the bevel fits the depth.
    expect(puzzle.knob).toBeLessThan(puzzle.size / 4);
    expect(puzzle.bevel).toBeLessThan(puzzle.depth / 2);
    expect(config.pieceModel).not.toHaveProperty('gemColor');
  });

  it('gives every piece its own color, so each token glows in its team color', () => {
    const colors = config.pieces.map((piece) => piece.color);
    expect(new Set(colors).size).toBe(colors.length);
    for (const color of colors) expect(color).not.toBe(config.pieceBeacon.color);
  });

  it('spawns the sub inside the tank walls and below the ceiling', () => {
    const { spawn } = config.sub;
    const { halfWidth, halfDepth, wallMargin, ceilingY, ceilingClearance } = config.tank;
    expect(Math.abs(spawn.x)).toBeLessThanOrEqual(halfWidth - wallMargin);
    expect(Math.abs(spawn.z)).toBeLessThanOrEqual(halfDepth - wallMargin);
    expect(spawn.y).toBeLessThanOrEqual(ceilingY - ceilingClearance);
  });

  it('slows the turn rate and eases it with a response time', () => {
    expect(config.sub.turnRate).toBe(1.3);
    expect(config.sub.turnResponse).toBeGreaterThan(0);
  });

  it('has camera pitch settings that bracket zero', () => {
    const { pitchSensitivity, pitchMin, pitchMax } = config.camera;
    expect(pitchSensitivity).toBeGreaterThan(0);
    expect(pitchMin).toBeLessThan(0);
    expect(pitchMax).toBeGreaterThan(0);
  });

  it('caps the pixel ratio at 1.5', () => {
    expect(config.render.maxPixelRatio).toBeLessThanOrEqual(1.5);
  });

  it('has lighting and water settings', () => {
    const { sunPosition, hemisphereIntensity, sunIntensity } = config.lighting;
    expect(sunPosition).toHaveProperty('x');
    expect(sunPosition).toHaveProperty('y');
    expect(sunPosition).toHaveProperty('z');
    expect(hemisphereIntensity).toBeGreaterThan(0);
    expect(sunIntensity).toBeGreaterThan(0);

    const { shafts, shaftOpacity } = config.water;
    expect(Number.isInteger(shafts)).toBe(true);
    expect(shafts).toBeGreaterThan(0);
    expect(shaftOpacity).toBeGreaterThan(0);
    expect(shaftOpacity).toBeLessThanOrEqual(1);

    expect(config.render.exposure).toBeGreaterThan(0);
    expect(config.render.causticStrength).toBe(0.2);
    expect(config.render.causticFadeStart).toBeLessThan(config.render.causticFadeEnd);
  });

  it('has collision settings', () => {
    const { restitution, jolt, ...rest } = config.collision;
    for (const value of Object.values(rest)) expect(value).toBeGreaterThan(0);
    expect(restitution).toBeGreaterThanOrEqual(0);
    expect(restitution).toBeLessThan(1);
    expect(jolt).toHaveProperty('threshold');
    expect(jolt).toHaveProperty('roll');
    expect(jolt).toHaveProperty('decay');
    for (const value of Object.values(jolt)) expect(value).toBeGreaterThan(0);
    // Wide enough that a rock's own avoidance radius, minus its largest possible collider
    // radius, still clears a piece by at least pieceClearance.
    expect(config.collision.rockPieceAvoidRadius).toBeGreaterThan(config.collision.pieceClearance);
  });

  it('has kelp and reef settings', () => {
    const { kelp, reef, environment } = config;
    const numbers = [];
    const collect = (value, skip = []) => {
      for (const [key, val] of Object.entries(value)) {
        if (skip.includes(key)) continue;
        if (typeof val === 'number') numbers.push(val);
      }
    };
    collect(kelp, ['taper']);
    collect(reef);
    for (const value of numbers) expect(value).toBeGreaterThan(0);

    expect(kelp.taper).toBeGreaterThan(0);
    expect(kelp.taper).toBeLessThan(1);
    expect(kelp.colors.length).toBeGreaterThan(0);
    expect(reef.coralColors.length).toBeGreaterThan(0);
    expect(reef.starfishColors.length).toBeGreaterThan(0);
    expect(environment.landmarkClearance).toBeGreaterThan(0);
  });

  it('has the look pass 1 shading and landmark shadow settings', () => {
    const { kelp, reef, environment, zones } = config;
    const unit = (value) => {
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThan(1);
    };

    expect(kelp.segments).toBeGreaterThan(0);
    expect(kelp.curve).toBeGreaterThan(0);
    expect(kelp.curveTurns).toBeGreaterThan(0);
    expect(kelp.tipRound).toBeGreaterThan(0);
    unit(kelp.baseShade);

    unit(environment.rockShade);
    unit(reef.baseShade);

    const { landmarkShadow } = environment;
    expect(landmarkShadow.opacity).toBeGreaterThan(0);
    expect(landmarkShadow.opacity).toBeLessThanOrEqual(1);
    expect(landmarkShadow.lift).toBeGreaterThan(0);
    expect(landmarkShadow.innerColor.length).toBeGreaterThan(0);
    expect(landmarkShadow.outerColor.length).toBeGreaterThan(0);

    for (const zone of zones) {
      const footprint = landmarkShadow.footprints[zone.landmark];
      expect(footprint).toBeDefined();
      expect(footprint.width).toBeGreaterThan(0);
      expect(footprint.depth).toBeGreaterThan(0);
    }
  });

  it('has material settings', () => {
    expect(config.materials).toHaveProperty('rock');
    expect(config.materials).toHaveProperty('landmark');
    expect(config.materials).toHaveProperty('bubble');
  });

  it('has schools and schooling settings', () => {
    const { schools, schooling, tank } = config;
    const ids = schools.map((school) => school.id);
    expect(new Set(ids).size).toBe(schools.length);
    expect(schools.length).toBeGreaterThan(0);

    const maxX = tank.halfWidth - tank.wallMargin;
    const maxZ = tank.halfDepth - tank.wallMargin;
    for (const school of schools) {
      expect(school.count).toBeGreaterThan(0);
      expect(Math.abs(school.center.x)).toBeLessThanOrEqual(maxX);
      expect(Math.abs(school.center.z)).toBeLessThanOrEqual(maxZ);
      expect(school.colors.length).toBeGreaterThan(0);
      expect(school.size).toBeGreaterThan(0);
    }

    expect(schooling.minSpeed).toBeLessThan(schooling.maxSpeed);
    expect(schooling.wallSteer).toBeGreaterThan(0);
  });

  it('has fish animation settings', () => {
    const { wiggleSpeed, wiggleAmplitude, tailStart } = config.fishAnimation;
    expect(wiggleSpeed).toBeGreaterThan(0);
    expect(wiggleAmplitude).toBeGreaterThan(0);
    expect(tailStart).toBeGreaterThan(0);
  });

  it('has models and zone dressing', () => {
    for (const spec of Object.values(config.models)) {
      expect(spec.url.startsWith('/models/')).toBe(true);
      const size = spec.length ?? spec.height;
      expect(size).toBeGreaterThan(0);
    }
    expect(config.zoneDressing['barn-lighthouse']).toBeDefined();
  });

  it('has brand settings', () => {
    const { brand } = config;
    expect(brand.gdmLogo.startsWith('/brand/')).toBe(true);
    expect(brand.gdmLogoWhite).toMatch(/^\/brand\/.+\.png$/);
    expect(brand.gdmLogoWhite).not.toBe(brand.gdmLogo);
    expect(brand.colors).toHaveProperty('slate');
    expect(brand.colors).toHaveProperty('teal');
    expect(brand.colors).toHaveProperty('magenta');
    expect(brand.syngentaLogo).toMatch(/^\/brand\/.+\.png$/);
    const tones = ['bright', 'coreLight', 'coreDark', 'dark'];
    for (const set of ['sunOrange', 'plantGreen', 'airBlue', 'energyPink']) {
      expect(brand.syngenta).toHaveProperty(set);
      for (const tone of tones) {
        const value = brand.syngenta[set][tone];
        expect(typeof value).toBe('number');
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(0xffffff);
      }
    }
    expect(brand.syngenta.airBlue.dark).toBe(0x334c56);

    const { colors } = config.subModel;
    expect(colors.trim).toBe(brand.colors.slate);
    expect(colors.stripeFrom).toBe(brand.colors.teal);
    expect(colors.stripeTo).toBe(brand.colors.magenta);
    expect(colors.logo).toBeDefined();
    expect(colors.plate).toBeUndefined();
    expect(config.subModel.finish.logo).toBeDefined();
    expect(config.subModel.finish.plate).toBeUndefined();
  });

  it('has aquarium settings, a camera wall clearance and a lowered fog', () => {
    const { wallBottomY, seamStrength, frame, ...rest } = config.aquarium;
    for (const value of Object.values(rest)) expect(value).toBeGreaterThan(0);
    expect(wallBottomY).toBeLessThan(-config.floor.amplitude * 1.5);
    expect(seamStrength).toBeGreaterThan(0);
    expect(seamStrength).toBeLessThanOrEqual(1);
    expect(config.camera.wallClearance).toBeGreaterThan(0);
    expect(config.render.fogDensity).toBeLessThan(0.016);
    expect(config.water).not.toHaveProperty('backdropRadius');
    expect(config.water).not.toHaveProperty('surfaceColor');
  });

  it('has subModel settings', () => {
    // Finish values may be 0 (a metalness), so they get their own range check below.
    const { finish, ...rest } = config.subModel;
    const numbers = [];
    const collect = (value) => {
      if (typeof value === 'number') numbers.push(value);
      else if (value && typeof value === 'object') Object.values(value).forEach(collect);
    };
    collect(rest);
    expect(numbers.length).toBeGreaterThan(0);
    for (const value of numbers) expect(value).toBeGreaterThan(0);

    for (const key of ['hull', 'trim', 'metal', 'glass', 'lamp', 'accent']) {
      expect(config.subModel.colors).toHaveProperty(key);
    }
    expect(Number.isInteger(config.subModel.trail.max)).toBe(true);
    expect(config.subModel.trail.max).toBeGreaterThan(0);
  });

  it('keeps the GDM sticker off the sub for the demo', () => {
    expect(config.subModel.decal.enabled).toBe(false);
  });

  it('has sub finish, blink and trail material settings in range', () => {
    const { finish, blink, trail } = config.subModel;
    const unit = (value) => {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    };
    for (const part of ['hull', 'trim', 'metal', 'accent', 'face', 'glass', 'logo']) {
      unit(finish[part].roughness);
      unit(finish[part].metalness);
    }
    unit(finish.glass.opacity);
    unit(finish.beam.opacity);
    unit(finish.shine.opacity);
    unit(finish.porthole.darken);
    expect(finish.porthole.glow).toBeGreaterThan(0);
    expect(finish.lens.glow).toBeGreaterThan(0);

    expect(blink.period).toBeGreaterThan(0);
    expect(blink.on).toBeGreaterThan(blink.off);
    expect(blink.off).toBeGreaterThanOrEqual(0);

    unit(trail.material.roughness);
    unit(trail.material.opacity);
    expect(trail.material.glow).toBeGreaterThanOrEqual(0);
    expect(trail.sizeVariance).toBeGreaterThanOrEqual(0);
    expect(trail.sizeVariance).toBeLessThan(1);
    unit(trail.endScale);
    expect(trail.wobbleRamp).toBeGreaterThan(0);
  });

  it('has look pass 2 sand grain, wall light-line, glass frame and marine snow settings', () => {
    const { render, aquarium, water, camera } = config;
    const unit = (value) => {
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThan(1);
    };

    expect(typeof render.sand.light).toBe('number');
    expect(typeof render.sand.dark).toBe('number');
    unit(render.sand.patchStrength);
    unit(render.sand.grainStrength);
    expect(render.sand.grainScale).toBeGreaterThan(0);

    expect(aquarium.wallCausticScale).toBeGreaterThan(0);
    expect(aquarium.wallCausticStrength).toBeGreaterThan(0);
    expect(aquarium.wallCausticLineWidth).toBeGreaterThan(0);
    expect(aquarium.rippleLineWidth).toBeGreaterThan(0);
    expect(aquarium.rippleStrength).toBe(0.6);

    expect(aquarium.frame.thickness).toBeGreaterThan(0);
    expect(aquarium.frame.thickness).toBeLessThan(camera.wallClearance);
    expect(typeof aquarium.frame.color).toBe('number');
    unit(aquarium.frame.roughness);
    unit(aquarium.frame.metalness);

    const { snow } = water;
    expect(snow.count).toBeGreaterThan(0);
    expect(snow.size).toBeGreaterThan(0);
    expect(snow.fallSpeed).toBeGreaterThan(0);
    expect(snow.sway).toBeGreaterThan(0);
    expect(snow.swaySpeed).toBeGreaterThan(0);
    expect(snow.opacity).toBeGreaterThan(0);
    expect(snow.opacity).toBeLessThanOrEqual(1);
    expect(typeof snow.color).toBe('number');
  });

  it('has pest settings that keep a hovering swarm inside its guard radius', () => {
    const { kinds, perSwarm, ...rest } = config.pests;
    for (const value of Object.values(rest)) expect(value).toBeGreaterThan(0);
    expect(perSwarm).toBe(5);
    expect(kinds).toEqual(['locust', 'aphid', 'weed']);
    expect(rest.alertRadius).toBe(14);
    expect(rest.maxSpeed).toBe(3);
    expect(rest.maxSpeed).toBeLessThan(config.sub.maxSpeed);
    expect(rest.leash).toBe(10);
    expect(rest.touchCooldown).toBe(1);
    expect(rest.regrowSec).toBe(20);
    expect(rest.scatterSec).toBe(2);
    expect(rest.orbitMin).toBeLessThan(rest.orbitMax);
    expect(Math.hypot(rest.orbitMax * rest.guardRadius, rest.hoverHeight + rest.bobAmplitude)).toBeLessThanOrEqual(rest.guardRadius);
  });

  it('has title camera settings', () => {
    const { radius, height, angularSpeed, targetLift } = config.titleCamera;
    expect(radius).toBe(14);
    expect(height).toBe(6);
    expect(angularSpeed).toBeGreaterThan(0);
    expect(targetLift).toBeGreaterThanOrEqual(0);
    expect(typeof config.titleCamera.startAngle).toBe('number');
  });

  it('has the demo scoring values', () => {
    expect(config.scoring).toEqual({ video: 1000, pestHit: 50, pestTouch: -25, goldenEgg: 250, ring: 25, chainRing: 50, quizCorrect: 100 });
  });

  it('hangs four quiz balloons high in the corners, 4 units inside the glass and above the rings and jellyfish (Plan 4d)', () => {
    const { quiz, tank } = config;
    expect(quiz.balloons.map((balloon) => balloon.id)).toEqual([1, 2, 3, 4]);
    for (const balloon of quiz.balloons) {
      expect(Math.abs(balloon.position.x)).toBe(tank.halfWidth - 14);
      expect(Math.abs(balloon.position.z)).toBe(tank.halfDepth - 14);
      expect(balloon.position.y).toBe(24);
      expect(balloon.position.y).toBeGreaterThan(config.rings.heights.max);
      expect(balloon.position.y).toBeLessThan(tank.ceilingY - tank.ceilingClearance);
    }
    expect(quiz).toMatchObject({ triggerRadius: 3, rearmFactor: 1.5, maxPerBalloon: 10, maxQuestionChars: 160, maxOptionChars: 60 });
    expect(quiz.model.color).toBe(config.brand.syngenta.energyPink.bright);
    expect(quiz.model.markColor).toBe(config.brand.syngenta.sunOrange.bright);
    expect(quiz.model.huskRadius).toBeLessThan(quiz.model.radius);
    expect(quiz.model.radius).toBe(2.08);
    expect(quiz.model.knotRadius).toBeCloseTo(quiz.model.radius * 0.14, 2);
    expect(quiz.model.huskRadius).toBeCloseTo(quiz.model.radius * 0.375, 2);
  });

  it('hides two Golden Eggs, one by the field school and one by the logo field, away from the pieces', () => {
    expect(config.eggs.map((egg) => [egg.id, egg.zone])).toEqual([
      [1, 3],
      [2, 5],
    ]);
    expect(config.eggTrigger).toEqual({ radius: 2 });
    const { tank } = config;
    for (const egg of config.eggs) {
      const zone = config.zones.find((candidate) => candidate.id === egg.zone);
      expect(Math.hypot(egg.position.x - zone.x, egg.position.z - zone.z), `egg ${egg.id}`).toBeLessThan(12);
      expect(Math.abs(egg.position.x)).toBeLessThan(tank.halfWidth - tank.wallMargin);
      expect(Math.abs(egg.position.z)).toBeLessThan(tank.halfDepth - tank.wallMargin);
      expect(egg.position.y).toBeLessThan(tank.ceilingY - tank.ceilingClearance);
      for (const piece of config.pieces) {
        const apart = Math.hypot(egg.position.x - piece.position.x, egg.position.y - piece.position.y, egg.position.z - piece.position.z);
        expect(apart, `egg ${egg.id} and piece ${piece.id}`).toBeGreaterThan(config.pieceTrigger.radius * config.pieceTrigger.rearmFactor + config.eggTrigger.radius);
      }
    }
  });

  it('has pest model settings', () => {
    const { colors, burst, ...rest } = config.pestModel;
    for (const value of Object.values(rest)) expect(value).toBeGreaterThan(0);
    for (const value of Object.values(burst)) expect(value).toBeGreaterThan(0);
    for (const key of ['locust', 'aphid', 'weed', 'eye']) expect(colors).toHaveProperty(key);
    expect(Number.isInteger(burst.pool)).toBe(true);
    expect(burst.particles).toBeLessThanOrEqual(burst.pool);
  });

  it('has torpedo and torpedo model settings', () => {
    const T = config.torpedoes;
    expect([T.cooldown, T.coneHalfAngleDeg, T.range, T.speed, T.maxDistance, T.pool]).toEqual([0.35, 30, 18, 22, 20, 8]);
    for (const value of Object.values(T)) expect(value).toBeGreaterThan(0);
    expect(T.maxStep).toBeLessThan(T.hitRadius * 2);
    const { colors, trail, ...rest } = config.torpedoModel;
    for (const value of Object.values(rest)) expect(value).toBeGreaterThan(0);
    for (const key of ['body', 'band', 'nose', 'trail']) expect(colors).toHaveProperty(key);
    expect(trail.spacing).toBeGreaterThan(0);
    expect(Number.isInteger(trail.max)).toBe(true);
  });

  it('has bloom, banner and beacon settings, and one color per team', () => {
    const { bloom, banner, pieceBeacon } = config;
    expect(bloom.durationSec).toBe(2);
    expect(bloom.seedlingGrowth).toBeGreaterThan(0);
    expect(bloom.seedlingGrowth).toBeLessThan(1);
    expect(bloom.lightIntensity).toBeGreaterThan(0);
    for (const zone of config.zones) expect(banner.heights[zone.landmark]).toBeGreaterThan(0);
    for (const key of ['width', 'height', 'canvasWidth', 'canvasHeight', 'borderWidth']) expect(banner[key]).toBeGreaterThan(0);
    for (const key of ['emissiveIntensity', 'glowOpacity', 'ringRadius', 'ringTube', 'ringSpin']) {
      expect(pieceBeacon[key]).toBeGreaterThan(0);
    }
    const colors = config.pieces.map((piece) => piece.color);
    expect(colors.every((color) => Number.isInteger(color))).toBe(true);
    expect(new Set(colors).size).toBe(config.pieces.length);
    expect(config.hud.maxToasts).toBeGreaterThan(0);
    expect(config.zoneDressing['barn-lighthouse'].crops).not.toHaveProperty('growth');
  });

  it('has the video transition timings from the demo design', () => {
    expect(config.transition).toEqual({
      tankStopSec: 0.4,
      dimOpacity: 0.62,
      modalInSec: 0.35,
      modalOutSec: 0.25,
      dimLiftSec: 0.4,
      modalStartScale: 0.96,
    });
  });

  it('has the video player celebration timings', () => {
    expect(config.videoModal).toEqual({ celebrateMs: 1800, celebrateReducedMs: 900, confettiCount: 40 });
  });

  it('names the five teams on their zones', () => {
    const byZone = Object.fromEntries(config.pieces.map((piece) => [piece.zone, piece.team]));
    expect(byZone).toEqual({
      1: 'Lighthouses',
      2: 'Lynx Marketing',
      3: 'Insyders',
      4: 'Campaign and Activation Team',
      5: 'Enablement Team',
    });
    const { banner } = config;
    expect(banner.width / banner.height).toBeCloseTo(banner.canvasWidth / banner.canvasHeight);
  });

  it('has the lighthouse settings, and no silo any more', () => {
    const lighthouse = config.zoneModels['barn-lighthouse'];
    for (const key of ['rock', 'tower', 'band', 'trim', 'glass', 'lamp', 'light', 'beam']) expect(lighthouse.colors).toHaveProperty(key);
    expect(lighthouse.tower.topRadius).toBeLessThan(lighthouse.tower.bottomRadius);
    expect(lighthouse.gallery.radius).toBeGreaterThan(lighthouse.tower.topRadius);
    expect(lighthouse.gallery.radius).toBeLessThanOrEqual(lighthouse.tower.bottomRadius);
    expect(lighthouse.base.radius).toBeGreaterThan(lighthouse.tower.bottomRadius);
    expect(lighthouse.beam.periodSec).toBe(8);
    expect(lighthouse).not.toHaveProperty('crops');
    expect(config.models).not.toHaveProperty('silo');
    expect(config.zoneDressing['barn-lighthouse']).not.toHaveProperty('silo');
  });

  it('has the drone field settings, with the drones well above the crops and inside the tank', () => {
    const field = config.zoneModels['drone-field'];
    const zone = config.zones.find((candidate) => candidate.landmark === 'drone-field');
    const { crop } = config.environment;
    // The tallest plant's tip: the stalk plus its tassel, at this field's plant scale.
    const cropTop = crop.height * field.crops.plantScale * (1 + crop.tasselHeight);
    expect(field.drones).toHaveLength(3);
    for (const drone of field.drones) {
      expect(drone.height - field.drone.bob - cropTop).toBeGreaterThanOrEqual(4);
      expect(Math.abs(zone.x + drone.center.x) + drone.radiusX).toBeLessThan(config.tank.halfWidth - config.tank.wallMargin);
      expect(drone.periodSec).toBeGreaterThan(0);
    }
    expect(field.scan.y).toBeGreaterThan(cropTop);
    expect(field.mast.colliderRadius).toBeGreaterThanOrEqual(field.mast.padRadius);
    expect(field.logo.url).toBe(config.brand.lynxLogo);
  });

  it('draws zone 2 drones and plants 1.25 times larger, the field widened by the same factor', () => {
    const field = config.zoneModels['drone-field'];
    expect(field.drone.scale).toBe(1.25);
    expect(field.crops.plantScale).toBe(1.25);
    expect(field.crops.spacing).toBeCloseTo(0.9 * 1.25);
    expect(field.crops.rowGap).toBeCloseTo(1.4 * 1.25);
  });

  it('keeps the widened zone 2 field inside the tank, clear of piece 2 and of the mast', () => {
    const { crops, mast, panel } = config.zoneModels['drone-field'];
    const zone = config.zones.find((candidate) => candidate.landmark === 'drone-field');
    const piece = config.pieces.find((candidate) => candidate.zone === zone.id);
    const west = crops.origin.x - (crops.perRow - 1) * crops.spacing;
    const east = crops.origin.x;
    const north = crops.origin.z;
    const south = crops.origin.z + (crops.rows - 1) * crops.rowGap;
    expect(zone.x + east).toBeLessThan(config.tank.halfWidth - config.tank.wallMargin);
    // West of the rows stands the mast and its panel (half its width either side of the pole).
    expect(west).toBeGreaterThan(Math.max(mast.colliderRadius, panel.width / 2) + 1);
    // The nearest planting spot to piece 2 is farther than the piece's own avoid radius.
    const px = piece.position.x - zone.x;
    const pz = piece.position.z - zone.z;
    const dx = Math.max(west - px, px - east, 0);
    const dz = Math.max(north - pz, pz - south, 0);
    expect(Math.hypot(dx, dz)).toBeGreaterThan(config.environment.pieceAvoidRadius);
  });

  it('seats the solar panel on its bracket at the pole top, facing +Z and tilted back toward the surface', () => {
    const { mast, panel, logo } = config.zoneModels['drone-field'];
    expect(config.brand.lynxLogo).toBe('/brand/lynx-logo.svg');
    expect(panel.tilt).toBeGreaterThan(0);
    expect(panel.tilt).toBeLessThan(Math.PI / 2);
    // The panel's back stays in front of the pole, so the pole never pierces it.
    expect(panel.standoff).toBeGreaterThan(mast.poleRadius);
    // The logo (173 by 48 SVG units) fits on the strip; the cells keep a positive height.
    expect(logo.inner).toBeLessThan(panel.width - 2 * panel.frame);
    expect(logo.inner * (48 / 173)).toBeLessThan(logo.strip.height);
    expect(panel.height - 3 * panel.frame - logo.strip.height).toBeGreaterThan(0);
    expect(logo.star.bloomIntensity).toBeGreaterThan(logo.star.intensity);
  });

  it('keeps the glass stickers well clear of the camera and sub, each inside its wall or on a measured pose', () => {
    const { stickers } = config;
    expect(stickers.inset).toBeLessThan(config.camera.wallClearance);
    expect(stickers.inset).toBeLessThan(config.tank.wallMargin);
    expect(stickers.items.length).toBeGreaterThan(0);
    const cellSize = stickers.atlasSize / 4;
    for (const item of stickers.items) {
      expect(item.width).toBeGreaterThan(0);
      expect(item.aspect).toBeGreaterThan(0);
      const planeWidth = item.width + 2 * stickers.margin;
      const planeHeight = item.width * item.aspect + 2 * stickers.margin;
      // The plane's own aspect, contained inside its atlas cell: the border and its rim fit
      // inside the margin at that cell's resolution (the smaller of the two scales binds).
      const scale = Math.min(cellSize / planeWidth, cellSize / planeHeight);
      expect(stickers.border * scale + stickers.rimPx + 1).toBeLessThan(stickers.margin * scale);
      if (item.wall) {
        expect(['north', 'south', 'east', 'west']).toContain(item.wall);
        const halfLength = item.wall === 'east' || item.wall === 'west' ? config.tank.halfDepth : config.tank.halfWidth;
        expect(Math.abs(item.along) + item.width / 2 + stickers.margin).toBeLessThan(halfLength);
      } else {
        expect(Object.values(item.pose.position).every(Number.isFinite)).toBe(true);
        expect(Object.values(item.pose.rotation).every(Number.isFinite)).toBe(true);
      }
    }
    expect(stickers.border).toBeGreaterThan(0);
    expect(stickers.dilation.steps).toBeGreaterThanOrEqual(16);
    expect(stickers.dilation.rings).toBeGreaterThanOrEqual(1);
    expect(stickers.alphaCut).toBeGreaterThan(0);
    expect(stickers.alphaCut).toBeLessThan(255);
    expect(stickers).not.toHaveProperty('cornerRadius');
    expect(stickers).not.toHaveProperty('canvasSize');
  });

  it('ships eleven unique brand stickers, each a wall item or a pose item, on one shared atlas', () => {
    const { stickers } = config;
    expect(stickers.items).toHaveLength(11);
    expect(new Set(stickers.items.map((item) => item.id)).size).toBe(11);
    for (const item of stickers.items) {
      expect(item.url.startsWith('/brand/stickers/')).toBe(true);
      if (item.wall) {
        expect(['north', 'south', 'east', 'west']).toContain(item.wall);
      } else {
        expect(Object.keys(item.pose.position).sort()).toEqual(['x', 'y', 'z']);
        expect(Object.values(item.pose.position).every(Number.isFinite)).toBe(true);
        expect(Object.keys(item.pose.rotation).sort()).toEqual(['x', 'y', 'z']);
        expect(Object.values(item.pose.rotation).every(Number.isFinite)).toBe(true);
      }
    }
    expect(stickers.atlasSize).toBe(2048);
  });

  it('places logo-08, logo-07 and logo-10 on the glass (logo-08 where the Incipio sticker was) and ships no Incipio sticker (Task 8d)', () => {
    const ids = config.stickers.items.map((item) => item.id);
    expect(ids).not.toContain('incipio');
    const orbit = config.stickers.items.find((item) => item.id === 'logo-08');
    expect(orbit.pose).toBeUndefined();
    expect(orbit).toMatchObject({ wall: 'west', along: -14, y: 15, width: 7.3, aspect: 1, tilt: -0.04 });
    const drops = config.stickers.items.find((item) => item.id === 'logo-07');
    expect(drops.pose).toBeUndefined();
    expect(drops).toMatchObject({ wall: 'east', along: -2, y: 10, width: 7.3, aspect: 1, tilt: 0.06 });
    const ring = config.stickers.items.find((item) => item.id === 'logo-10');
    expect(ring.pose).toBeUndefined();
    expect(ring).toMatchObject({ wall: 'north', along: -4, y: 21, width: 6.1, aspect: 1, tilt: -0.05 });
    expect(existsSync(new URL('../../public/brand/stickers/incipio.png', import.meta.url))).toBe(false);
  });

  it('draws the ten 2026-10-03 logos six times larger in area than their first sizes (Task 8c)', () => {
    const first = { 'logo-01': 5, 'logo-02': 4.5, 'logo-03': 5, 'logo-04': 4.5, 'logo-05': 4.5, 'logo-06': 5, 'logo-07': 3, 'logo-08': 3, 'logo-09': 3.5, 'logo-10': 2.5 };
    for (const [id, width] of Object.entries(first)) {
      const item = config.stickers.items.find((entry) => entry.id === id);
      expect(item.width).toBeCloseTo(width * Math.sqrt(6), 1);
    }
  });

  it('has the field school settings: the open barn from the pack and three trial plots at three stages', () => {
    const school = config.zoneModels['field-school'];
    expect(config.models[school.model.key].url).toBe('/models/quaternius/open-barn.glb');
    expect(config.models[school.model.key].length).toBe(school.model.length);
    expect(school.model.eave).toBeLessThan(school.model.height);
    expect(school.model.eave).toBeGreaterThan(2 * config.collision.subSphereRadius + 1);
    expect(school.crops).toHaveLength(3);
    const stages = school.crops.map((plot) => plot.growth);
    expect([...stages].sort((a, b) => a - b)).toEqual(stages);
    expect(stages[0]).toBeGreaterThan(0);
    expect(stages[2]).toBeLessThan(1);
    expect(school.colors.signs).toHaveLength(3);
  });

  it('stands the Insyders sign on the barn s ridge, under the zone banner (Plan 4h)', () => {
    const school = config.zoneModels['field-school'];
    const { sign } = school;
    expect(sign.baseY).toBe(school.model.height);
    const top = sign.baseY + sign.pole.height + (sign.panel.width * sign.panel.canvasHeight) / sign.panel.canvasWidth;
    expect(top).toBeLessThan(config.banner.heights['field-school'] - config.banner.height / 2);
    expect(sign.flicker.dipSec).toBeLessThan(sign.flicker.periodSec);
    expect(sign.panel.logo).toBe('/brand/insyders-logo-white.png');
    expect(sign.panel.logoShare).toBeGreaterThan(0);
    expect(sign.panel.logoShare).toBeLessThan(1);
    // The arrow hangs under the panel, not past its edge.
    expect(Math.abs(sign.arrow.x)).toBeLessThan(sign.panel.width / 2);
    expect(sign.bulbs.count).toBeGreaterThanOrEqual(3);
  });

  it('keeps every zone model avoid area near its zone, with a positive radius', () => {
    expect(config.zoneModels['field-school'].avoid.length).toBeGreaterThan(0);
    for (const look of Object.values(config.zoneModels)) {
      for (const area of look.avoid ?? []) {
        expect(area.radius).toBeGreaterThan(0);
        expect(Math.hypot(area.x, area.z)).toBeLessThanOrEqual(config.environment.kelpZoneRadius + area.radius);
      }
    }
  });

  it('has the seed globe settings, with the globe above its pedestal and piece 4 kept free', () => {
    const globe = config.zoneModels['seed-globe'];
    const outer = globe.globe.radius + globe.rings.gap + globe.rings.tube;
    expect(globe.globe.centerY - outer).toBeGreaterThan(globe.pedestal.baseHeight);
    expect(globe.sprouts.spots).toHaveLength(8);
    expect(globe.globe.spinSec).toBeGreaterThan(0);
    const zone = config.zones.find((candidate) => candidate.landmark === 'seed-globe');
    const piece = config.pieces.find((candidate) => candidate.zone === zone.id);
    const toPiece = Math.hypot(piece.position.x - zone.x, piece.position.z - zone.z);
    expect(toPiece - outer - config.collision.subSphereRadius).toBeGreaterThan(config.collision.pieceClearance);
  });

  it('has the zone 5 logo field settings, a 16:9-ish screen with the projector in front, and one logo per row', () => {
    const field = config.zoneModels['logo-field'];
    expect(field.board).toEqual({ width: 12, height: 6, bottomY: 6, thickness: 0.4, frame: 0.25 });
    expect(field.projector.z).toBeGreaterThan(field.logoPlants.origin.z + (field.logoPlants.rows - 1) * field.logoPlants.rowGap);
    expect(field.projector.cone.flickerOpacity).toBeGreaterThan(field.projector.cone.coneOpacity);
    expect(config.martechLogos.map((logo) => logo.id)).toEqual(['facebook', 'canva', 'salesforce']);
    for (const logo of config.martechLogos) {
      expect(logo.file).toMatch(/^\/brand\/martech\/.+\.svg$/);
      expect(existsSync(`public${logo.file}`), logo.file).toBe(true);
    }
    expect(field.logoPlants.rows).toBe(config.martechLogos.length);
    expect(field.logoPlants.origin.z).toBeGreaterThan(field.board.thickness / 2 + field.screenGap + 1);
  });

  it('has the thank-you board numbers', () => {
    expect(config.thanks).toEqual({ maxChars: 200, perDay: 5, pageSize: 50, wallMaxTiltDeg: 2 });
  });

  it('has the dive note timings from the design', () => {
    expect(config.notes).toEqual({
      firstDelaySec: 12,
      intervalSec: 25,
      minGapSec: 8,
      showSec: 6,
      typeCharsPerSec: 40,
      swarmAlertExtra: 4,
      eggZoneRadius: 16,
      jellyRadius: 12,
    });
  });

  it('has the sound settings from the design, with the duck quieter than the music (Plan 4i: the modes and the water)', () => {
    expect(config.audio).toEqual({
      bpm: 92,
      masterGain: 0.3,
      duckGain: 0.12,
      fadeSec: 0.6,
      modes: ['song', 'water', 'off'],
      defaultMode: 'song',
      storageKey: 'deep-harvest-sound',
      legacyMuteKey: 'deep-harvest-muted',
      chipMs: 2000,
      nudgeMs: 5000,
      nudgeKey: 'deep-harvest-sound-nudge',
      playingPollMs: 500,
      lookaheadMs: 25,
      scheduleAheadSec: 0.12,
      startDelaySec: 0.05,
      introGain: 0,
      water: {
        noiseSec: 4,
        cutoffHz: 240,
        cutoffQ: 0.7,
        swingHz: 120,
        swellHz: 0.05,
        rumbleGain: 0.7,
        rumbleSwing: 0.45,
        sprayHz: 2800,
        sprayQ: 0.9,
        sprayGain: 0.015,
        spraySwing: 0.8,
        sprayRate: 1.37,
        bubbleEveryMs: 220,
        bubbleChance: 0.55,
        bubbleHzMin: 300,
        bubbleHzMax: 1000,
        bubbleGlide: 2.4,
        bubbleSecMin: 0.06,
        bubbleSecMax: 0.14,
        bubbleGainMin: 0.05,
        bubbleGainMax: 0.1,
        bubbleAttackSec: 0.01,
      },
    });
    expect(config.audio.duckGain).toBeLessThan(config.audio.masterGain);
    expect(config.audio.scheduleAheadSec * 1000).toBeGreaterThan(config.audio.lookaheadMs);
    expect(config.audio.modes).toContain(config.audio.defaultMode);
    expect(config.audio.water.cutoffHz - config.audio.water.swingHz).toBeGreaterThan(0);
  });

  it('draws the zone 5 logo plants larger without overlaps, inside the avoid area and clear of piece 5', () => {
    const look = config.zoneModels['logo-field'];
    const plants = look.logoPlants;
    const zone = config.zones.find((candidate) => candidate.landmark === 'logo-field');
    const piece = config.pieces.find((candidate) => candidate.zone === zone.id);
    expect(plants.stalkHeight).toBeGreaterThanOrEqual(4.4);
    expect(plants.logoSize).toBe(2.4);
    // Neighbors in a row never touch, even swung: each logo turns about its own stalk.
    expect(plants.spacing).toBeGreaterThan(plants.logoSize + 0.5);
    expect(plants.rowGap).toBeGreaterThan(plants.leafLength * 2);
    const [area] = look.avoid;
    const piecePlace = { x: piece.position.x - zone.x, z: piece.position.z - zone.z };
    for (let row = 0; row < plants.rows; row += 1) {
      for (let col = 0; col < plants.perRow; col += 1) {
        const x = plants.origin.x - col * plants.spacing;
        const z = plants.origin.z + row * plants.rowGap;
        // The whole logo, half its width either side of the stalk, stays inside the avoid circle.
        expect(Math.hypot(x - area.x, z - area.z) + plants.logoSize / 2, `plant ${row}, ${col}`).toBeLessThanOrEqual(area.radius);
        expect(Math.hypot(x - piecePlace.x, z - piecePlace.z) - plants.logoSize / 2).toBeGreaterThan(config.environment.pieceAvoidRadius + config.collision.pieceClearance);
      }
    }
    // The front row stands clear in front of the billboard.
    expect(plants.origin.z - plants.logoSize / 2).toBeGreaterThan(look.board.thickness / 2 + look.screenGap + 1);
  });

  it('has no Plan 3 team list or headcounts: teams live in the database', () => {
    expect(config.registerTeams).toBeUndefined();
    expect(config.teamHeadcounts).toBeUndefined();
  });

  it('has the account settings of the Plan 4 spec', () => {
    expect(config.accounts).toEqual({
      passwordMin: 8,
      passwordMax: 72,
      sessionDays: 90,
      sessionCleanupEvery: 100,
      failDelayMs: 500,
      allowedDomains: ['syngenta.com'],
      ownerEmails: ['gdmgameadmin@syngenta.com'],
    });
  });

  it('keeps every owner email lowercased and inside an allowed domain, so the owner can register', () => {
    for (const owner of config.accounts.ownerEmails) {
      expect(owner).toBe(owner.trim().toLowerCase());
      expect(config.accounts.allowedDomains).toContain(owner.split('@')[1]);
    }
  });

  it('has the team settings of the Plan 4 spec: sizes, ranking, the 8 colors and the title panel', () => {
    expect(config.teams).toEqual({
      nameMin: 2,
      nameMax: 40,
      nicknameMin: 2,
      nicknameMax: 24,
      maxMembers: 20,
      listSearchFrom: 5,
      pageSize: 5,
      colors: ['#00a0be', '#00cfcd', '#7fca3f', '#ffaa00', '#eb8200', '#fb4593', '#ab2e78', '#9aa7b4'],
      tileInk: '#04141f',
      titlePanel: { teams: 5, players: 5, minWidthPx: 1200 },
    });
    expect(new Set(config.teams.colors).size).toBe(8);
  });

  it('has no fixed share link and no news setting', () => {
    expect(config.share).toBeUndefined();
    expect(config.news).toBeUndefined();
  });

  it('has the server limits of the Plan 3 note', () => {
    expect(config.server).toEqual({ nameMin: 1, nameMax: 40, maxBodyBytes: 2048, boardSize: 50, maxRunSec: 1800 });
  });

  it('has the network settings of the Plan 3 note', () => {
    expect(config.net).toEqual({
      timeoutMs: 8000,
      pingSec: 60,
      retryDelaysSec: [5, 15, 30, 60],
      maxQueue: 60,
      storageKeys: { me: 'deep-harvest-me', queue: 'deep-harvest-queue', checkpoint: 'deep-harvest-checkpoint', invite: 'deep-harvest-invite', firstRun: 'deep-harvest-first-run', quickReturn: 'deep-harvest-quick-return' },
      // Partial dives (2026-12-11): over two missed heartbeats of pingSec.
      checkpointStaleSec: 150,
    });
    expect(config.net.checkpointStaleSec).toBeGreaterThan(2 * config.net.pingSec);
  });

  it('has the projector rhythm of the Plan 4 spec, the twenty highlight frames at 512 by 288', () => {
    expect(config.projector).toEqual({
      secondsPerFrame: 4,
      flickerMs: 250,
      reelTurnsPerSec: 0.3,
      frames: Array.from({ length: 20 }, (_, i) => `${String(i + 1).padStart(2, '0')}.jpg`),
      folder: '/highlights/',
      frameWidth: 512,
      frameHeight: 288,
      leafUrl: '/brand/syngenta-leaf-white.png',
    });
    expect(config.projector.frameWidth / config.projector.frameHeight).toBeCloseTo(16 / 9, 5);
    expect(existsSync(`public${config.projector.leafUrl}`)).toBe(true);
    for (const file of config.projector.frames) expect(existsSync(`public${config.projector.folder}${file}`), file).toBe(true);
  });
});

describe('config: the report (Plan 4b)', () => {
  it('names the report file once, for the function and the admin page', () => {
    expect(config.report).toEqual({ fileName: 'deep-harvest-report.csv' });
  });
});

describe('config: the rings (Plan 4b)', () => {
  it('has the rings rule of the main design: 30 rings, 25 points, 50 as a chain ring within 3 s', () => {
    const { rings, scoring } = config;
    expect(rings.trails * rings.perTrail).toBe(30);
    expect(rings.trails).toBe(config.zones.length);
    expect([scoring.ring, scoring.chainRing, rings.chainSec, rings.passRadius]).toEqual([25, 50, 3, 2.2]);
    // The main design's ceiling (30 x 50) and the real maximum (the first ring is never a chain).
    expect(30 * scoring.chainRing).toBe(1500);
    expect(scoring.ring + 29 * scoring.chainRing).toBe(1475);
    expect(rings.heights).toEqual({ min: 6, max: 14 });
    expect([rings.startAhead, rings.endShort, rings.bend]).toEqual([8, 12, 10]);
  });

  it('draws a ring in Sun Orange core light, 1.6 across its middle', () => {
    expect(config.rings.model).toMatchObject({ radius: 1.6, tube: 0.12, color: 0xffaa00, emissive: 0xffaa00 });
    expect(config.rings.spinPerSec).toBeGreaterThan(0);
    expect(config.rings.shrinkSec).toBe(0.4);
  });
});

describe('config: the hero creatures (Plan 4b)', () => {
  it('has the turtle loop: 3 long, 5 above the sand, 18 by 14 around the middle, a lap in 90 s', () => {
    expect(config.turtle).toMatchObject({ size: 3, height: 5, halfWidth: 18, halfDepth: 14, cornerRadius: 8, periodSec: 90, bob: 0.4 });
    expect(config.turtle.cornerRadius).toBeLessThanOrEqual(Math.min(config.turtle.halfWidth, config.turtle.halfDepth));
  });

  it('has seven jellyfish in the back left corner, 10 to 26 high, one phase each', () => {
    expect(config.jellyfish).toMatchObject({ count: 7, center: { x: -46, z: -46 }, spread: 7, minY: 10, maxY: 26, riseSec: 40 });
    expect(config.jellyfish.phases).toHaveLength(config.jellyfish.count);
    expect(config.jellyfish.color).toBe(config.brand.syngenta.energyPink.coreLight);
  });
});

describe('config: the branding remainder (Plan 4b)', () => {
  it('puts a 6 wide Syngenta wordmark on the barn, 1.69 high from its file, with clear space', () => {
    const { decal } = config.zoneModels['barn-lighthouse'];
    expect(decal).toMatchObject({ url: config.brand.syngentaLogo, width: 6, margin: 0.5 });
    expect(decal.width / decal.aspect).toBeCloseTo(1.6875, 6);
  });

  it('gives the Golden Egg glow the page token color, Sun Orange bright', () => {
    expect(config.eggModel.haloColor).toBe(config.brand.syngenta.sunOrange.bright);
  });
});

describe('config: low detail (Plan 4b)', () => {
  it('has the low-detail settings of the spec', () => {
    expect(config.detail).toEqual({ sampleSec: 6, thresholdFps: 45, lowPixelRatio: 1.0, instanceFactor: 0.5, storageKey: 'dh_detail' });
    expect(config.detail.lowPixelRatio).toBeLessThan(config.render.maxPixelRatio);
  });
});

describe('config: the Bridge console (Plan 4f)', () => {
  it('ranges the sonar over the tank\'s half width and moves the blips ten times a second', () => {
    expect(config.hud.sonar).toEqual({ rangeUnits: 60, refreshMs: 100, sweepSec: 4, pingSec: 1.8, flashMs: 400 });
    expect(config.hud.sonar.rangeUnits).toBe(config.tank.halfWidth);
  });

  it('polls the comms every minute, holds each event 6 s and reports the last 10 minutes', () => {
    expect(config.comms).toEqual({ pollSec: 60, holdSec: 6, recentMinutes: 10, maxRecent: 10 });
    expect(config.comms.pollSec).toBe(config.net.pingSec);
  });
});

describe('config languages', () => {
  it('lists the three languages with English as the fallback', () => {
    const { languages } = config;
    expect(languages.supported).toEqual(['en', 'es', 'pt-BR']);
    expect(languages.fallback).toBe('en');
    expect(Object.keys(languages.numberLocales).sort()).toEqual([...languages.supported].sort());
    expect(Object.keys(languages.dateLocales).sort()).toEqual([...languages.supported].sort());
  });
});

describe('config thankBoard', () => {
  it('stands at least 9 from the spawn on the floor and its prompt circle misses the spawn', () => {
    const { position, promptRadius, rearmFactor } = config.thankBoard;
    const { spawn } = config.sub;
    const distance = Math.hypot(position.x - spawn.x, position.z - spawn.z);
    expect(distance).toBeGreaterThanOrEqual(9);
    expect(distance).toBeGreaterThan(promptRadius);
    expect(rearmFactor).toBeGreaterThan(1);
  });
});
