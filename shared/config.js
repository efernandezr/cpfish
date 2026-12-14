// Every tunable number for the game lives here.
// The game imports it now; the API imports it in Plan 3 to validate runs.

// Sampled from the GDM logo; replace with the official codes when they arrive.
// syngenta: the four Syngenta corporate palette sets, from docs/brand-palette.md.
const BRAND = {
  gdmLogo: '/brand/gdm-logo.png',
  gdmLogoWhite: '/brand/gdm-logo-white.png',
  // The Deep Harvest logo on the title screen (Task 16).
  gameLogo: '/brand/game/logo.png',
  // The How to play images (revision 8a), 900 by 430 JPEG. The
  // mission card shows the old card 2 art until a "puzzle piece opens a video" image exists.
  howToPlayArt: { mission: '/brand/game/how-to-play-2.jpg', win: '/brand/game/how-to-play-3.jpg' },
  colors: { slate: 0x334455, teal: 0x10c0c8, magenta: 0xe0106a },
  syngentaLogo: '/brand/syngenta-logo-white.png',
  lynxLogo: '/brand/lynx-logo.svg',
  // VIRESTINA's mark, shown on the crew radio's brand facts (Plan 2b; the glass sticker's file).
  virestinaMark: '/brand/stickers/virestina.png',
  syngenta: {
    sunOrange: { bright: 0xfce500, coreLight: 0xffaa00, coreDark: 0xeb8200, dark: 0xba2c00 },
    plantGreen: { bright: 0x50e600, coreLight: 0x7fca3f, coreDark: 0x5f7800, dark: 0x264600 },
    airBlue: { bright: 0x00e6be, coreLight: 0x00cfcd, coreDark: 0x00a0be, dark: 0x334c56 },
    energyPink: { bright: 0xff0064, coreLight: 0xfb4593, coreDark: 0xab2e78, dark: 0x6f0055 },
  },
};

// The open barn's longest side after loadModel's scaling, shared by config.models and its zone look.
const OPEN_BARN_LENGTH = 11;

export const config = {
  brand: BRAND,
  // The loading screen (Task 15): the bar runs at least minSec and until the first frame is
  // drawn, holding at holdAt while it waits; then the layer fades out over fadeSec. Back from the
  // team page (net.storageKeys.quickReturn in the tab), no banner and no minimum: a plain layer
  // until the first frame, then a returnFadeSec fade into the title.
  loading: { minSec: 5, fadeSec: 0.6, holdAt: 0.9, returnFadeSec: 0.3 },
  // The player's language (onboarding spec): the rule lives in src/game/language.js, the early
  // lines in index.html keep the same order (tests/ui/index-language.test.js).
  languages: {
    supported: ['en', 'es', 'pt-BR'],
    fallback: 'en',
    aliases: { pt: 'pt-BR' },
    englishOnlyPaths: ['/admin.html'],
    storageKey: 'deep-harvest-lang',
    // A language change redraws in place (Task 11b): the first-run card flips over this long
    // (none under reduced motion).
    flipMs: 250,
    numberLocales: { en: 'en-US', es: 'es', 'pt-BR': 'pt-BR' },
    dateLocales: { en: 'en-GB', es: 'es', 'pt-BR': 'pt-BR' },
  },
  tank: {
    halfWidth: 60,
    halfDepth: 60,
    ceilingY: 32,
    wallMargin: 2,
    floorClearance: 1.2,
    ceilingClearance: 1.5,
  },
  floor: {
    amplitude: 1.2,
    frequency: 0.06,
  },
  sub: {
    spawn: { x: 0, y: 8, z: 42 },
    spawnYaw: 0,
    maxSpeed: 9,
    reverseFactor: 0.5,
    turnRate: 1.3,
    turnResponse: 6,
    verticalSpeed: 5,
    response: 3,
  },
  subModel: {
    // Hull stays a placeholder yellow. Trim and the hull stripe use the GDM colors
    // sampled from public/brand/gdm-logo.png (see docs/brand-palette.md); swap for the official
    // codes when they arrive.
    colors: {
      hull: 0xffc629,
      trim: BRAND.colors.slate,
      metal: 0x9aa7b4,
      glass: 0xcdefff,
      lamp: 0xfff3c4,
      accent: 0xe8412c,
      stripeFrom: BRAND.colors.teal,
      stripeTo: BRAND.colors.magenta,
      logo: 0x111111,
    },
    // The GDM sticker on both sides of the hull (Plan 1). Off for the concept demo
    // (Enrique, 2026-09-30); the brand sign-off turns it on again (Plan 4).
    decal: { enabled: false },
    // The player's team tile on both flanks in the same place (Plan 4 spec 4.9), drawn on a
    // canvas of canvasPx; no team, no sticker.
    teamSticker: { canvasPx: 256 },
    tiltResponse: 4,
    bankGain: 0.25,
    pitchGain: 0.05,
    propellerIdle: 0.5,
    propellerGain: 4,
    shadowFadeHeight: 20,
    shadowMinOpacity: 0.15,
    bobAmplitude: 0.08,
    bobSpeed: 1.6,
    // Surface finish per material (colors above). Roughness, metalness, opacity
    // and darken run 0 to 1; glow values are emissive intensities.
    finish: {
      hull: { roughness: 0.38, metalness: 0.1 },
      trim: { roughness: 0.5, metalness: 0.15 },
      metal: { roughness: 0.3, metalness: 0.45 },
      accent: { roughness: 0.4, metalness: 0.1 },
      face: { roughness: 0.75, metalness: 0 },
      glass: { roughness: 0.05, metalness: 0.1, opacity: 0.36 },
      porthole: { darken: 0.2, glow: 0.07 },
      lens: { glow: 2.2 },
      beam: { opacity: 0.3 },
      shine: { opacity: 0.35 },
      logo: { roughness: 0.55, metalness: 0.05 },
      stripe: { roughness: 0.45, metalness: 0.1 },
    },
    // Mast tip: on for the first half of each period; on and off are glow intensities.
    blink: { period: 1.2, on: 2.4, off: 0.1 },
    trail: {
      max: 60,
      perSecondAtMaxSpeed: 30,
      lifeSec: 2.2,
      riseSpeed: 1.2,
      size: 0.11,
      // Each bubble starts at size * (1 +/- sizeVariance) and shrinks to endScale of that.
      sizeVariance: 0.4,
      endScale: 0.3,
      spread: 0.45,
      wobble: 0.15,
      wobbleRate: 5,
      // Sway widens to full wobble over the first 1 / wobbleRamp of a bubble's life.
      wobbleRamp: 3,
      material: { roughness: 0.1, opacity: 0.55, glow: 0.25 },
    },
    maxTriangles: 30000,
  },
  camera: {
    fov: 60,
    distance: 9,
    height: 3.5,
    lookAhead: 4,
    response: 4,
    orbitSensitivity: 0.005,
    orbitReturn: 2.5,
    floorClearance: 0.6,
    // Vertical drag tilts the camera up or down around the sub; the drag eases back
    // to level with orbitReturn, same as the horizontal orbit.
    pitchSensitivity: 0.004,
    pitchMin: -0.35,
    pitchMax: 0.5,
    wallClearance: 1,
  },
  titleCamera: {
    radius: 14,
    height: 6,
    angularSpeed: 0.06,
    startAngle: 0.9,
    targetLift: 0.5,
  },
  render: {
    maxPixelRatio: 1.5,
    fogColor: 0x0b6a8f,
    fogDensity: 0.012,
    causticScale: 1.2,
    causticStrength: 0.2,
    causticLineWidth: 0.55,
    causticFadeStart: 25,
    causticFadeEnd: 60,
    exposure: 1.1,
    sand: {
      light: 0xd8c690,
      dark: 0xb5a273,
      patchStrength: 0.2,
      grainScale: 1.5,
      grainStrength: 0.08,
    },
  },
  lighting: {
    hemisphereSky: 0xa8e4ff,
    hemisphereGround: 0xcdb98c,
    hemisphereIntensity: 1.3,
    sunColor: 0xffffff,
    sunIntensity: 1.5,
    sunPosition: { x: 20, y: 60, z: 10 },
    // Shared warm tint: the floor's caustic highlight (floor-material.js) and the
    // water's light shafts (water.js) both read this one value.
    warmGlow: 0xfff6e0,
  },
  water: {
    shafts: 7,
    shaftOpacity: 0.1,
    shaftsEnabled: true,
    snow: {
      count: 400,
      size: 0.16,
      opacity: 0.35,
      fallSpeed: 0.25,
      sway: 0.4,
      swaySpeed: 0.3,
      color: 0xdff6ff,
    },
  },
  aquarium: {
    wallBottomY: -3,
    wallBottomColor: 0x063a5c,
    wallTopColor: 0x2d93c4,
    seamColor: 0x021a2b,
    seamWidth: 0.8,
    seamStrength: 0.75,
    shimmerStrength: 0.05,
    shimmerScale: 0.18,
    shimmerSpeed: 0.5,
    wallCausticScale: 0.9,
    wallCausticStrength: 0.22,
    wallCausticLineWidth: 0.55,
    surfaceColor: 0x9fe6ff,
    surfaceEdgeColor: 0x3fa9d8,
    rippleScale: 0.16,
    rippleSpeed: 0.6,
    rippleStrength: 0.6,
    rippleLineWidth: 0.8,
    frame: {
      thickness: 0.7,
      color: 0x0a2233,
      roughness: 0.6,
      metalness: 0.2,
    },
  },
  // Brand stickers stuck on the inside of the glass walls (Task 3h) and, since Task 8b, on
  // landmark surfaces too. `wall` is one of north (z = -halfDepth), south (z = +halfDepth), east
  // (x = +halfWidth), west (x = -halfWidth); `along` runs along the wall from its center (x on
  // north and south, z on east and west); `width` is the logo's width in tank units, its height
  // is width * aspect. A surface sticker gives `pose: { position, rotation }` instead of
  // wall/along/y/tilt: the plane's center and Euler rotation in the tank's frame, its +Z normal
  // pointing off the surface.
  // Die-cut look (Task 20): `border` (tank units) is the cream edge around the logo's silhouette,
  // `rimPx` a thin darker line just outside it, both inside `margin` (the gap from the logo to the
  // plane's edge); `dilation` grows the silhouette with `steps` offsets on each of `rings` circles.
  // Task 8b: every sticker shares one atlas canvas, `atlasSize` square, in a 4 by 4 grid of cells
  // (so up to 16 stickers); each plane gets a cell, with its own aspect contained inside it, so
  // twelve stickers cost one draw call instead of twelve.
  stickers: {
    inset: 0.15,
    margin: 0.3,
    border: 0.22,
    rimPx: 2,
    dilation: { steps: 24, rings: 2 },
    alphaTest: 0.02,
    // Pixels at or above this alpha (0 to 255) belong to the logo's silhouette; below it they
    // count as transparent before the border grows.
    alphaCut: 128,
    paper: '#f7f4ec',
    edge: 'rgba(0,0,0,0.18)',
    atlasSize: 2048,
    items: [
      { id: 'virestina', url: '/brand/stickers/virestina.png', wall: 'east', along: 18, y: 13, width: 6, aspect: 1, tilt: 0.05 },
      // Incipio's glass sticker (Plan 2, Task 3h) retired on 2026-10-03 at Enrique's request; logo-08 took its place.
      // Six times their first area (Enrique, 2026-10-03, Task 8c): width times the square root of 6.
      { id: 'logo-01', url: '/brand/stickers/logo-01.png', wall: 'north', along: -30, y: 11, width: 12.2, aspect: 1, tilt: 0.08 },
      { id: 'logo-02', url: '/brand/stickers/logo-02.png', wall: 'north', along: 26, y: 18, width: 11.0, aspect: 1, tilt: -0.06 },
      { id: 'logo-03', url: '/brand/stickers/logo-03.png', wall: 'south', along: -20, y: 14, width: 12.2, aspect: 1, tilt: 0.04 },
      { id: 'logo-04', url: '/brand/stickers/logo-04.png', wall: 'south', along: 30, y: 9, width: 11.0, aspect: 1, tilt: -0.1 },
      { id: 'logo-05', url: '/brand/stickers/logo-05.png', wall: 'east', along: -24, y: 20, width: 11.0, aspect: 1, tilt: 0.07 },
      { id: 'logo-06', url: '/brand/stickers/logo-06.png', wall: 'west', along: 22, y: 8, width: 12.2, aspect: 1, tilt: -0.05 },
      // Moved from the roofs and the panel to the glass (Enrique, 2026-10-03, Task 8d): logo-08
      // reads badly on the field school roof, logo-07 on the barn roof, logo-10 on the solar
      // panel's back. One surface sticker remains: the billboard's back (zone 5), logo-09.
      { id: 'logo-08', url: '/brand/stickers/logo-08.png', wall: 'west', along: -14, y: 15, width: 7.3, aspect: 1, tilt: -0.04 },
      { id: 'logo-07', url: '/brand/stickers/logo-07.png', wall: 'east', along: -2, y: 10, width: 7.3, aspect: 1, tilt: 0.06 },
      { id: 'logo-10', url: '/brand/stickers/logo-10.png', wall: 'north', along: -4, y: 21, width: 6.1, aspect: 1, tilt: -0.05 },
      // Pose measured in the browser check (2026-10-03) with a raycast onto the billboard's own
      // flat back face, lifted stickers.inset off the surface along its own measured normal.
      { id: 'logo-09', url: '/brand/stickers/logo-09.png', pose: { position: { x: 0, y: 9, z: -46.35 }, rotation: { x: 0, y: Math.PI, z: 0 } }, width: 8.6, aspect: 1 },
    ],
  },
  collision: {
    subSphereOffset: 1.1,
    subSphereRadius: 1.15,
    restitution: 0.25,
    minRockSize: 1.2,
    rockRadiusFactor: 0.85,
    pieceClearance: 1.5,
    rockPieceAvoidRadius: 5,
    jolt: { threshold: 1, roll: 0.25, decay: 6 },
  },
  environment: {
    seed: 20261229,
    rocks: 70,
    kelp: 260,
    kelpPerZone: 30,
    kelpZoneRadius: 11,
    landmarkClearance: 7,
    // Kept clear when scattering props (rocks, kelp, reef, crops): the spawn point and
    // every piece. One source read by environment.js, reef.js and zone-dressing.js.
    spawnAvoidRadius: 6,
    pieceAvoidRadius: 3,
    bubbles: 80,
    rockShade: 0.45,
    landmarkShadow: {
      opacity: 0.55,
      lift: 0.06,
      innerColor: 'rgba(0,20,40,0.55)',
      outerColor: 'rgba(0,20,40,0)',
      footprints: {
        'barn-lighthouse': { x: 1, z: 1, width: 20, depth: 16 },
        'drone-field': { x: 0, z: 0.4, width: 5, depth: 4 },
        'field-school': { x: 2, z: 0, width: 14, depth: 13 },
        'seed-globe': { x: 0, z: 0, width: 12, depth: 12 },
        'logo-field': { x: 0, z: 3, width: 16, depth: 12 },
      },
    },
    crop: {
      height: 1.8,
      stalkRadius: 0.045,
      leafCount: 4,
      leafLength: 0.5,
      tasselHeight: 0.2,
      color: 0x4a9c4a,
      swayAmplitude: 0.12,
      swaySpeed: 1.4,
    },
  },
  kelp: {
    bladesPerClump: 3,
    width: 0.8,
    taper: 0.75,
    segments: 14,
    curve: 0.22,
    curveTurns: 1.5,
    tipRound: 0.18,
    baseShade: 0.55,
    minHeight: 4,
    maxHeight: 11,
    swayX: 0.45,
    swayZ: 0.25,
    colors: [0x2f8f4e, 0x3a9d5d, 0x246b3c],
  },
  reef: {
    clusters: 14,
    perCluster: 6,
    clusterRadius: 3.5,
    starfish: 24,
    baseShade: 0.6,
    coralColors: [0xe98ab0, 0xb57be0, 0xff9f5a, 0x6fd3c7],
    starfishColors: [0xff8a3d, 0xffb347],
  },
  materials: {
    rock: 0x8fa6bd,
    landmark: 0xb4c0cc,
    bubble: 0xffffff,
  },
  schools: [
    { id: 'teal', count: 40, center: { x: 18, y: 7, z: 5 }, colors: [0x3fb6c9, 0x2f9fb5], size: 0.55 },
    { id: 'gold', count: 30, center: { x: -20, y: 9, z: -10 }, colors: [0xffc857, 0xff9f43], size: 0.5 },
  ],
  schooling: {
    minSpeed: 1.5,
    maxSpeed: 4,
    neighborRadius: 4,
    separationRadius: 1.1,
    cohesion: 0.6,
    alignment: 1.0,
    separation: 2.2,
    wander: 0.4,
    homeRadius: 14,
    homePull: 0.5,
    fleeRadius: 6,
    flee: 5,
    wallMargin: 4,
    // Acceleration weight for the soft steer off the walls, the sand and the
    // ceiling once a fish is within wallMargin of one.
    wallSteer: 4,
  },
  fishAnimation: {
    // Tail wiggle: sideways offset sin(uTime * wiggleSpeed + phase) *
    // wiggleAmplitude * max(0, z - tailStart) squared, in the body's own
    // local units (see src/scene/fish-models.js).
    wiggleSpeed: 8,
    wiggleAmplitude: 0.5,
    tailStart: 0.05,
  },
  models: {
    barn: { url: '/models/quaternius/barn.glb', length: 10 },
    fence: { url: '/models/quaternius/fence.glb', length: 2.2 },
    openBarn: { url: '/models/quaternius/open-barn.glb', length: OPEN_BARN_LENGTH },
  },
  zoneDressing: {
    'barn-lighthouse': {
      barn: { x: -2, z: 0, yaw: 0.4 },
      fence: { from: { x: -10, z: 8 }, to: { x: 9, z: 10 } },
      crops: { origin: { x: 2, z: -12 }, rows: 5, perRow: 14, spacing: 0.9, rowGap: 1.4 },
    },
  },
  // Landmarks built in code (Plan 2, Tasks 10 to 13b), one entry per zone type: colors,
  // dimensions and collider sizes. Secondary shape constants live in each builder (ruling P10).
  zoneModels: {
    // Zone 1, Lighthouses. The origin is the zone center (the barn and fence in zoneDressing are
    // placed from it); `at` puts the lighthouse where the silo stood, nudged so its rock base
    // clears the barn's corner.
    'barn-lighthouse': {
      at: { x: 7, z: 4.5 },
      colors: {
        rock: 0x7d8a96,
        tower: 0xf4f1ea,
        band: 0xd8342c,
        trim: 0x2b2f36,
        glass: 0xfff1c4,
        lamp: 0xffd98a,
        light: 0xffc46b,
        beam: 0xffe7a8,
      },
      roughness: 0.6,
      metalness: 0.1,
      glassOpacity: 0.35,
      glassRoughness: 0.1,
      base: { radius: 2.6, height: 1.6, sink: 0.6 },
      tower: { bottomRadius: 1.8, topRadius: 1.15, height: 11, bands: 3, bandHeight: 1.1 },
      gallery: { radius: 1.6, thickness: 0.25, railHeight: 0.7, posts: 12, rail: 0.05 },
      lantern: { radius: 0.95, height: 1.6, roofHeight: 1.1, mullions: 8, finial: 0.3 },
      lamp: { radius: 0.42, glow: 1.2 },
      beam: { length: 26, nearRadius: 0.3, farRadius: 3, opacity: 0.22, periodSec: 8, tilt: 0.06 },
      // The Syngenta white wordmark on the CC0 barn (Plan 4b spec 6, main design 5), attached once the
      // barn loads (src/scene/zone-dressing.js). In the barn's own frame after loadModel's scaling
      // (measured 2026-10-02): its long sides run along z, its front with the doors at +z, and the
      // long wall at +x (wall.x, from wall.bottom to wall.top above its base, wall.halfLength either
      // way along z) faces the tank's middle and the lighthouse. The front gable leaves about 3.9
      // by 1.5 between the hayloft windows and the roof, too small for the mark (the Plan 4b plan's
      // decisions). width: the wordmark's width; aspect: its file's (800 by 225), so the plane is
      // never stretched; margin: the clear space kept inside the wall; yaw turns the plane to +x.
      decal: {
        url: BRAND.syngentaLogo,
        width: 6,
        aspect: 800 / 225,
        margin: 0.5,
        wall: { x: 4.37, bottom: 0.3, top: 3.36, halfLength: 4.85 },
        offset: { x: 4.4, y: 1.85, z: 0 },
        yaw: Math.PI / 2,
        roughness: 0.7,
      },
      // Kept clear of kelp, rocks and reef so the Syngenta mark reads from a natural approach (Stop
      // B1, 2026-10-02): one disc in front of the decal wall, in the zone's frame. The brief's
      // numbers (near x 11.4, z 4.5) assumed the barn sits at this look's `at` (the lighthouse's own
      // spot); the barn that actually carries the decal is placed from zoneDressing.barn ({x:-2,z:0,
      // yaw:0.4}), so the decal plane's real zone-frame center is near x 2.1, z -1.7, facing toward
      // x 6.7, z -3.7 (measured from the running scene, 2026-10-02). The disc below is centered on
      // that approach: it covers the wall and the sub's path in from the Stop B1 spawn, and keeps
      // every piece and egg clear (tests/scene/colliders.test.js, tests/shared/config.test.js's zone
      // model avoid bound).
      avoid: [{ x: 6.7, z: -3.7, radius: 7 }],
    },
    // Zone 2, Lynx Marketing (AI): a sensor mast carrying a solar panel with the Lynx logo in 3D on
    // a cream strip along its bottom (the eye's star glows), and three scanning drones over a wider
    // field. Drones and crops are 1.25 times their first size (Enrique, 2026-09-30, Task 21).
    'drone-field': {
      colors: {
        pad: 0x8a96a3,
        mast: 0xc9d2da,
        body: 0xf2f5f7,
        arm: 0x2b2f36,
        rotor: 0x334c56,
        droneLight: 0x00e6be,
        scan: 0x00cfcd,
      },
      roughness: 0.5,
      metalness: 0.2,
      // The pole ends at the bracket that holds the panel; the panel's middle sits at the
      // bracket's middle, bracket / 2 under the pole top.
      mast: { padRadius: 1.1, padHeight: 0.4, poleRadius: 0.18, height: 7.6, colliderRadius: 1.2 },
      // The solar panel faces +Z (south, where the sub arrives from), its top leaning back by
      // `tilt` (radians from upright) toward the surface. frame: the silver border's width;
      // standoff: the gap from the pole's axis to the panel's back; bracket: the bracket's side.
      panel: {
        width: 4.6,
        height: 2.6,
        tilt: 0.5,
        thickness: 0.08,
        frame: 0.1,
        standoff: 0.35,
        bracket: 0.3,
        cells: { columns: 8, rows: 4, gutter: 0.04 },
        colors: { cell: 0x1b3a6b, gutter: 0x6f8fb8, frame: 0xc9d2da },
        roughness: 0.35,
        metalness: 0.1,
      },
      // The Lynx logo stands on the cream strip along the panel's bottom frame, front face only.
      // inner: the logo's width; depth: how far it stands off the strip.
      logo: {
        url: BRAND.lynxLogo,
        strip: { height: 0.7, color: 0xfff3d6 },
        inner: 1.9,
        depth: 0.05,
        ink: 0x111111,
        star: { color: 0xffaa00, emissive: 0xffaa00, intensity: 1.2, bloomIntensity: 2.4 },
      },
      // scale: the whole drone (body, arms, pods and rotors) is drawn this much larger.
      drone: { scale: 1.25, bodyWidth: 0.9, bodyHeight: 0.32, armLength: 0.75, armRadius: 0.05, rotorRadius: 0.36, rotorSpin: 18, tilt: 0.12, bob: 0.25 },
      drones: [
        { center: { x: 10, z: -2 }, radiusX: 5, radiusZ: 2.5, height: 7.7, periodSec: 14, phase: 0 },
        { center: { x: 9, z: 1 }, radiusX: 4, radiusZ: 3, height: 8.4, periodSec: 18, phase: 2.1 },
        { center: { x: 11, z: 0 }, radiusX: 6, radiusZ: 3.5, height: 9.1, periodSec: 22, phase: 4.2 },
      ],
      scan: { width: 3, length: 1.5, opacity: 0.5, y: 3.1 },
      // plantScale: every plant 1.25 times the shared crop size, spacing and rowGap widened by the
      // same factor (0.9 and 1.4 before), the origin moved east so the west end stays at x 4.4.
      crops: { origin: { x: 19, z: -4.9 }, rows: 6, perRow: 14, spacing: 1.125, rowGap: 1.75, plantScale: 1.25 },
    },
    // Zone 3, Insyders (the in-house agency): the open barn as a classroom with a
    // chalkboard and benches, and three trial plots at three growth stages with signposts.
    // model: the open barn's placement and its size after loadModel's scaling (measured
    // 2026-09-30; eave: the roof's underside where the side walls meet it, 4.05 to 4.13); its
    // own +Z side is the open one, with a post in the middle, so the barn is one solid box.
    'field-school': {
      model: { key: 'openBarn', x: 2, z: 0, yaw: Math.PI / 2, length: OPEN_BARN_LENGTH, width: 10.2, height: 8.4, eave: 4.1, wall: 0.6 },
      colors: {
        wood: 0x8a5a3b,
        board: 0x2f4f3a,
        chalk: 0xf2f5f7,
        bench: 0xa87a4f,
        post: 0x6b4a2f,
        signs: [0x7fca3f, 0xffaa00, 0x00cfcd],
        light: 0x3f9f5f,
      },
      roughness: 0.7,
      metalness: 0,
      // Heights from the landmark's origin: the barn's own floor stands about 0.36 above it, and
      // its ceiling comes down to about 3.95 at the chalkboard.
      chalkboard: { width: 4.4, height: 2.2, bottomY: 1.55, frame: 0.12, depth: 0.1, inset: 0.35, marks: 5 },
      benches: { rows: 2, perRow: 2, width: 2.6, depth: 0.5, seatY: 0.9, plank: 0.1, gapX: 3.4, firstZ: 2.2, rowGap: 1.9 },
      signs: { width: 1.2, height: 0.7, postHeight: 1.6, post: 0.06, x: 14.3 },
      // Kelp, rocks and the reef keep out of this circle: the open side (x 7.5), the plots and the signs.
      avoid: [{ x: 9, z: 0, radius: 6.5 }],
      crops: [
        { origin: { x: 13, z: -5 }, rows: 3, perRow: 4, spacing: 0.9, rowGap: 1.1, growth: 0.3 },
        { origin: { x: 13, z: -1 }, rows: 3, perRow: 4, spacing: 0.9, rowGap: 1.1, growth: 0.55 },
        { origin: { x: 13, z: 3 }, rows: 3, perRow: 4, spacing: 0.9, rowGap: 1.1, growth: 0.8 },
      ],
      // The Insyders sign (Plan 4h's 1960s roadside neon, the logo since 2026-12-11 on Enrique's
      // pick, option A): on the barn's ridge at the zone's center, its face toward +X where
      // players arrive. A dark pole, a dark backing board, one rounded navy panel with a glowing
      // blue border and the Insyders wordmark as a neon tube (glow, blue tube, white core), and a
      // yellow arrow with chasing bulbs hanging under the panel's left end, pointing down at the
      // open door. The panel is painted once into a canvas texture, the logo drawn in once its
      // image loads (the white logo at panel.logo); src/scene/zone-sign.js.
      sign: {
        x: 2,
        z: 0,
        baseY: 8.4,
        faceOffset: 0.08,
        pole: { height: 1.6, size: 0.24, color: 0x2b2f33 },
        backing: { depth: 0.18, color: 0x1b1f23, margin: 0.2 },
        // The panel's height follows its canvas's shape (canvasHeight / canvasWidth of width).
        panel: {
          width: 7.8,
          logo: '/brand/insyders-logo-white.png',
          logoShare: 0.8,
          fill: '#0b2945',
          border: '#4fb4ff',
          borderWidth: 10,
          tube: '#6cc6ff',
          core: '#f4fbff',
          halo: 'rgba(60, 165, 255, 0.95)',
          haloBlur: 30,
          coreInset: 5,
          canvasWidth: 1024,
          canvasHeight: 470,
        },
        arrow: { x: -3.2, length: 2.2, shaft: 0.24, head: 0.8, color: 0xffd23c },
        bulbs: { count: 5, radius: 0.13, on: 0xfff6c8, off: 0x6b5a2a },
        chase: { stepSec: 0.22 },
        flicker: { dim: 0.55, dipSec: 0.1, periodSec: 4.3 },
      },
    },
    // Zone 4, Campaign and Activation Team (global campaigns): a world seed globe turning slowly on a pedestal,
    // with meridian and equator rings and eight sprouts with flags on its land. The land is a
    // fixed pattern of waves over latitude and longitude, not real geography.
    'seed-globe': {
      colors: {
        ocean: 0x00a0be,
        land: 0x7fca3f,
        pedestal: 0xe8edf1,
        trim: 0x334c56,
        ring: 0xffaa00,
        stem: 0x5f7800,
        leaf: 0x7fca3f,
        flags: [0xfb4593, 0xffaa00, 0x00cfcd, 0xfce500],
        light: 0xffaa00,
      },
      roughness: 0.55,
      metalness: 0.1,
      globe: {
        radius: 5,
        centerY: 8.2,
        spinSec: 40,
        tilt: 0.41,
        segments: 64,
        land: {
          threshold: 0.12,
          waves: [
            { lat: 2, lon: 3, phase: 0.4 },
            { lat: 3, lon: 2, phase: 1.7 },
            { lat: 5, lon: 4, phase: 2.9 },
          ],
        },
      },
      rings: { gap: 0.35, tube: 0.1 },
      pedestal: { baseRadius: 2.6, baseHeight: 0.5, columnRadius: 0.6 },
      sprouts: {
        growth: 0.45,
        height: 1.8,
        stem: 0.06,
        leaf: 0.35,
        flagWidth: 0.6,
        flagHeight: 0.4,
        pole: 0.025,
        spots: [
          { lat: 25, lon: 0 },
          { lat: 60, lon: 45 },
          { lat: 20, lon: 100 },
          { lat: -10, lon: 135 },
          { lat: -20, lon: 160 },
          { lat: 55, lon: 225 },
          { lat: 20, lon: 265 },
          { lat: -10, lon: 312 },
        ],
      },
      // Kelp, rocks and the reef keep out of this circle: the corn field (x -3 to -9.3, z 6 to 8.4).
      avoid: [{ x: -6, z: 7, radius: 4 }],
      crops: { origin: { x: -3, z: 6 }, rows: 3, perRow: 8, spacing: 0.9, rowGap: 1.2 },
    },
    // Zone 5, Enablement Team: the billboard on posts facing +Z, its face a projector screen since Plan 4
    // (spec 5.1; the rhythm in config.projector), a projector on the sand in front of it, and rows
    // of logo plants whose fruit are 3D logos (config.martechLogos). screenGap: how far the screen
    // stands in front of the board's face. projector: the box on the sand at local z, its lens
    // (glowing on bloom) toward the screen, two reels on top, and the light cone from the lens to
    // the screen (additive; coneOpacity normally, flickerOpacity while the frame changes, when
    // the screen dims to screenDim).
    'logo-field': {
      colors: {
        post: 0x8a96a3,
        frame: 0xe8edf1,
        face: 0xf2f5f7,
        light: 0xffaa00,
        stalk: 0x5f7800,
        leaf: 0x7fca3f,
        fallback: 0x9aa7b4,
        projector: 0x1d2a33,
        lens: 0xfff3c4,
        reel: 0x2b2f36,
        cone: 0xfff3d6,
        // The title card and the placeholder cards drawn on the screen.
        card: 0x04141f,
        cardText: 0xffffff,
      },
      roughness: 0.6,
      metalness: 0.1,
      board: { width: 12, height: 6, bottomY: 6, thickness: 0.4, frame: 0.25 },
      posts: { x: [-4, 4], radius: 0.3 },
      screenGap: 0.02,
      projector: {
        z: 12,
        lift: 0.3,
        box: { width: 1.2, height: 0.7, depth: 0.9 },
        lens: { radius: 0.16, length: 0.22 },
        reels: { radius: 0.32, thickness: 0.1, gap: 0.12 },
        cone: { nearRadius: 0.12, coneOpacity: 0.05, flickerOpacity: 0.18 },
        screenDim: 0.55,
      },
      // Kelp, rocks and the reef keep out of this circle: the logo rows (x 6 to -6, z 3.5 to 8.5).
      avoid: [{ x: 0, z: 6, radius: 8 }],
      // Enrique, 2026-10-01 (Plan 2b, Task 8): stalks twice as tall (2.2 to 4.4) and logos twice as
      // wide and tall (1.2 to 2.4, four times the area); four plants a row, 3.2 apart, rows 3 apart,
      // so neighbors never touch and the whole field stays inside the avoid circle above.
      logoPlants: {
        origin: { x: 4.8, z: 3.5 },
        rows: 3,
        perRow: 4,
        spacing: 3.2,
        rowGap: 3,
        stalkHeight: 4.4,
        stalkRadius: 0.1,
        leafLength: 0.9,
        logoSize: 2.4,
        logoDepth: 0.25,
        layer: 0.04,
        curveSegments: 8,
        swing: 0.35,
        swingSpeed: 0.6,
      },
    },
  },
  // Zone 5's (Enablement Team) logo plants (Task 13b): one row per logo, extruded from these SVGs. color
  // paints the whole logo one flat color; null keeps each SVG path's own fill.
  martechLogos: [
    { id: 'facebook', file: '/brand/martech/facebook.svg', color: null },
    { id: 'canva', file: '/brand/martech/canva.svg', color: BRAND.syngenta.airBlue.coreLight },
    { id: 'salesforce', file: '/brand/martech/salesforce.svg', color: null },
  ],
  zones: [
    { id: 1, landmark: 'barn-lighthouse', x: -34, z: -28 },
    { id: 2, landmark: 'drone-field', x: 34, z: -28 },
    { id: 3, landmark: 'field-school', x: -38, z: 18 },
    { id: 4, landmark: 'seed-globe', x: 38, z: 18 },
    { id: 5, landmark: 'logo-field', x: 0, z: -46 },
  ],
  pieceTrigger: {
    radius: 2.5,
    rearmFactor: 1.6,
  },
  // Unfound pieces: jigsaw tokens, each in its team color (config.pieces[i].color, the HUD
  // segment color), glowing in the same hue; the halo texture is white and tinted per piece.
  pieceModel: {
    puzzle: { size: 1.1, knob: 0.22, depth: 0.32, bevel: 0.04 },
    emissiveIntensity: 0.6,
    roughness: 0.35,
    haloInnerColor: 'rgba(255,255,255,0.9)',
    haloOuterColor: 'rgba(255,255,255,0)',
    haloScale: 3.2,
    spinSpeed: 1.2,
    bobSpeed: 2,
    bobHeight: 0.25,
    glowSpeed: 3,
    glowBase: 0.7,
    glowRange: 0.2,
  },
  pieces: [
    { id: 1, zone: 1, team: 'Lighthouses', video: '/videos/lighthouses.mp4', durationSec: 8, position: { x: -36, y: 2, z: -38.5 }, color: 0x10c0c8 },
    { id: 2, zone: 2, team: 'Lynx Marketing', video: '/videos/ai.mp4', durationSec: 8, position: { x: 36, y: 2.5, z: -36 }, color: 0xe0106a },
    { id: 3, zone: 3, team: 'Insyders', video: '/videos/Insyders.mp4', durationSec: 8, position: { x: -46, y: 2.2, z: 16 }, color: 0xffb300 },
    { id: 4, zone: 4, team: 'Campaign and Activation Team', video: '/videos/campaigns.mp4', durationSec: 8, position: { x: 48, y: 2, z: 20 }, color: 0x7ed957 },
    { id: 5, zone: 5, team: 'Enablement Team', video: '/videos/enablement.mp4', durationSec: 8, position: { x: 4, y: 2, z: -53 }, color: 0x9b6bff },
  ],
  // Golden Eggs (Plan 2b, Task 5): two bonus pickups in odd, reachable spots (the egg collider tests
  // in tests/scene/colliders.test.js). Egg 1 by the field school's north wall, just under the eave
  // line, on the side the sub does not see on its way in; egg 2 behind the "GDM 2026" billboard,
  // at the height of its board. An egg counts when the sub comes within eggTrigger.radius.
  eggs: [
    { id: 1, zone: 3, position: { x: -36, y: 2.3, z: 9 } },
    { id: 2, zone: 5, position: { x: -3, y: 9.5, z: -50.3 } },
  ],
  eggTrigger: { radius: 2 },
  // How a Golden Egg looks (Plan 2b, Task 6): a sphere of radius, stretched by stretch on y, in
  // metallic gold; its glow pulses between emissiveBase - emissiveRange and emissiveBase +
  // emissiveRange; a gold halo sprite (haloScale across); a slow spin and bob. A found egg's halo
  // swells to sparkleScale times and fades over sparkleSec.
  eggModel: {
    radius: 0.45,
    stretch: 1.3,
    color: 0xffc83d,
    emissive: 0xffa000,
    emissiveBase: 0.35,
    emissiveRange: 0.15,
    pulseSpeed: 2.4,
    metalness: 0.85,
    roughness: 0.25,
    haloInnerColor: 'rgba(255,255,255,0.9)',
    haloOuterColor: 'rgba(255,255,255,0)',
    // Sun Orange bright, the page's --color-egg (Plan 4b spec 6, tests/ui/palette.test.js).
    haloColor: BRAND.syngenta.sunOrange.bright,
    haloScale: 2.4,
    haloOpacity: 0.8,
    spinSpeed: 0.8,
    bobHeight: 0.15,
    bobSpeed: 1.8,
    sparkleSec: 0.6,
    sparkleScale: 3,
  },
  // The manta ray (Plan 2b, Task 7): size across its wings; a figure eight 2a wide and b deep at
  // height over the middle of the tank, one lap every periodSec, rising and dipping bob units
  // bobCycles times a lap (src/game/manta-path.js). Wings flap at flapSpeed (radians a second),
  // flapAmplitude times the squared distance from the body's axis (in the model's one-unit frame),
  // the wave running out to the tips by flapLag. Soft: no collider.
  manta: {
    size: 6,
    height: 14,
    a: 30,
    b: 18,
    periodSec: 60,
    bob: 1,
    bobCycles: 3,
    flapSpeed: 2.2,
    flapAmplitude: 0.6,
    flapLag: 1.5,
    colors: { top: 0x1f4e8c, belly: 0xe8f1f7, eye: 0xffffff, pupil: 0x10202c, smile: 0x10202c, tail: 0x173a68 },
  },
  // The sea turtle (Plan 4b spec 5; src/game/turtle-path.js, src/scene/turtle-model.js): size long,
  // swimming a rectangle of halfWidth by halfDepth around the tank's middle with corners rounded
  // to cornerRadius, one lap every periodSec, `height` above the sand and bobbing `bob` every
  // bobSec. height 5 and halfWidth 18, not the spec's 2.5 and 22: there the loop ran within 0.3 of
  // a rock (the collider test in tests/scene/colliders.test.js; the Plan 4b plan's decisions). The
  // flippers row at flapSpeed (radians a second), flapAmplitude times their reach. Soft: no
  // collider.
  turtle: {
    size: 3,
    height: 5,
    halfWidth: 18,
    halfDepth: 14,
    cornerRadius: 8,
    periodSec: 90,
    bob: 0.4,
    bobSec: 7,
    flapSpeed: 2.4,
    flapAmplitude: 0.5,
    colors: {
      shell: BRAND.syngenta.plantGreen.coreDark,
      plate: BRAND.syngenta.sunOrange.coreDark,
      belly: 0xf3e9cf,
      skin: BRAND.syngenta.plantGreen.coreLight,
      eye: 0xffffff,
      pupil: 0x10202c,
    },
  },
  // The jellyfish (Plan 4b spec 5; src/game/jelly-drift.js, src/scene/jellyfish-models.js): count
  // of them in the back left corner around `center`, homes on a circle of `spread` (the even ones
  // at `inner` times it), each rising and sinking between minY and maxY once every riseSec on its
  // phase and swaying `sway` every swaySec. A jellyfish is `size` across with tentacles of
  // tentacleLength, Energy Pink core light at `opacity`, its bell breathing pulseAmount at
  // pulseSpeed (radians a second). Soft: no collider.
  jellyfish: {
    count: 7,
    center: { x: -46, z: -46 },
    spread: 7,
    inner: 0.5,
    minY: 10,
    maxY: 26,
    riseSec: 40,
    sway: 1.2,
    swaySec: 17,
    phases: [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4],
    size: 1.6,
    tentacleLength: 1.4,
    pulseSpeed: 2.2,
    pulseAmount: 0.12,
    color: BRAND.syngenta.energyPink.coreLight,
    opacity: 0.55,
  },
  bloom: {
    durationSec: 2,
    seedlingGrowth: 0.3,
    lightColor: 0xffe08a,
    lightIntensity: 0.6,
    // The real barn's materials that light up on bloom, by their names in barn.glb (DarkRed, White,
    // LightRed, RoofBlack): the white window frames and trim only, so the walls and the roof keep
    // their colors (Enrique, 2026-10-03, Plan 4c Task 4b).
    barnLightMaterials: ['White'],
  },
  banner: {
    heights: {
      'barn-lighthouse': 18,
      'drone-field': 11.5,
      // Lifted above the university sign (Plan 4h).
      'field-school': 16,
      'seed-globe': 16.5,
      'logo-field': 14.5,
    },
    // Widened from 14 by 1024 so 'Campaign and Activation Team' fits at full size with room to
    // the border; width / height stays canvasWidth / canvasHeight, so the letters keep their size.
    width: 15.75,
    height: 1.75,
    canvasWidth: 1152,
    canvasHeight: 128,
    font: '700 60px ui-monospace, Menlo, Consolas, monospace',
    background: 'rgba(15, 42, 61, 0.85)',
    textColor: '#ffffff',
    borderWidth: 8,
  },
  pieceBeacon: {
    color: 0x3ddc84,
    emissive: 0x1fbf66,
    emissiveIntensity: 0.9,
    haloInnerColor: 'rgba(120,255,170,0.85)',
    haloOuterColor: 'rgba(120,255,170,0)',
    glowOpacity: 0.75,
    ringRadius: 1.1,
    ringTube: 0.07,
    ringSpin: 0.6,
  },
  pests: {
    perSwarm: 5,
    kinds: ['locust', 'aphid', 'weed'],
    seedOffset: 300,
    guardRadius: 6,
    orbitMin: 0.45,
    orbitMax: 0.9,
    hoverHeight: 1.5,
    bobAmplitude: 0.4,
    bobSpeed: 1.6,
    circleSpeed: 0.35,
    alertRadius: 14,
    maxSpeed: 3,
    arrive: 1.5,
    steer: 4,
    leash: 10,
    blockSpread: 2.5,
    blockLift: 1.2,
    radius: 0.5,
    touchCooldown: 1,
    bounceSpeed: 4,
    bumpSpeed: 4,
    regrowSec: 20,
    fadeInSec: 1,
    scatterSec: 2,
    scatterSpeed: 5,
  },
  pestModel: {
    colors: {
      locust: 0x9ccc3c,
      locustWing: 0xd8f59a,
      aphid: 0xa8e063,
      weed: 0x4f8f3a,
      weedLeaf: 0x2f6b2a,
      antenna: 0x2b2f36,
      eye: 0xff3fd0,
    },
    roughness: 0.6,
    wobble: 0.15,
    wobbleSpeed: 6,
    burst: { pool: 60, particles: 10, lifeSec: 0.5, speed: 4, size: 0.12, color: 0xfff3a0 },
    maxTrianglesPerKind: 2500,
  },
  torpedoes: {
    cooldown: 0.35,
    coneHalfAngleDeg: 30,
    range: 18,
    speed: 22,
    turnRate: 6,
    maxDistance: 20,
    hitRadius: 0.9,
    radius: 0.2,
    pool: 8,
    noseOffset: 2.3,
    maxStep: 0.5,
  },
  torpedoModel: {
    colors: { body: BRAND.colors.slate, band: BRAND.colors.teal, nose: BRAND.colors.magenta, trail: 0xcdefff },
    length: 0.9,
    radius: 0.11,
    finSpan: 0.28,
    roughness: 0.45,
    trail: {
      max: 120,
      perSecondAtMaxSpeed: 30,
      lifeSec: 0.8,
      riseSpeed: 0.8,
      size: 0.07,
      sizeVariance: 0.4,
      endScale: 0.3,
      spread: 0.15,
      wobble: 0.08,
      wobbleRate: 6,
      wobbleRamp: 3,
      material: { roughness: 0.1, opacity: 0.55, glow: 0.25 },
      spacing: 0.5,
    },
    maxTriangles: 800,
  },
  scoring: {
    video: 1000,
    pestHit: 50,
    pestTouch: -25,
    goldenEgg: 250,
    // Plan 4b (main design 4.9): a ring is worth `ring`, a chain ring `chainRing` in all.
    ring: 25,
    chainRing: 50,
    // Plan 4d: a right quiz answer; a wrong one costs nothing (spec decision 3).
    quizCorrect: 100,
  },
  // The quiz balloons (Plan 4d): four red balloons high in the tank's corners, each 4 units inside
  // the glass, holding up to maxPerBalloon published questions set by the admin. The sub within
  // triggerRadius of a live balloon opens the quiz card; the balloon arms again only once the sub
  // is further than triggerRadius x rearmFactor (as the pieces do). A question is at most
  // maxQuestionChars long, each of its four options at most maxOptionChars.
  quiz: {
    triggerRadius: 3,
    rearmFactor: 1.5,
    maxPerBalloon: 10,
    maxQuestionChars: 160,
    maxOptionChars: 60,
    balloons: [
      { id: 1, position: { x: -46, y: 24, z: -46 } },
      { id: 2, position: { x: 46, y: 24, z: -46 } },
      { id: 3, position: { x: -46, y: 24, z: 46 } },
      { id: 4, position: { x: 46, y: 24, z: 46 } },
    ],
    // The look (src/scene/quiz-balloons.js, Enrique's reference image of 2026-10-03): a sphere of
    // `radius` stretched taller by `stretch`, in Energy Pink bright (the palette's red), low
    // roughness for a highlight; the question mark in the title yellow painted into the texture
    // and turned to face the tank's center; a knot of knotRadius under it; a string of
    // stringSegments with a sideways bulge of stringSway down to the sand; `bubbles` small bubbles
    // each rising bubbleRise units over bubbleSec on a loop. Everything bobs `bob` units at bobSpeed
    // on the tank's time. An empty balloon deflates over deflateSec to a grey husk of huskRadius
    // (the mark gone, the bubbles stopped); a closed one (the bonus dive) dims to closedDim.
    // radius 2.08 since Plan 4h (1.6 before), 30 percent larger on screen (Enrique, 2026-10-04).
    model: {
      radius: 2.08,
      stretch: 1.15,
      color: BRAND.syngenta.energyPink.bright,
      markColor: BRAND.syngenta.sunOrange.bright,
      roughness: 0.25,
      metalness: 0.05,
      knotRadius: 0.29,
      stringColor: 0xdde6ea,
      stringOpacity: 0.55,
      stringSegments: 12,
      stringSway: 1.2,
      bubbles: 4,
      bubbleRadius: 0.14,
      bubbleRise: 6,
      bubbleSec: 3.2,
      bubbleOpacity: 0.45,
      bob: 0.4,
      bobSpeed: 0.9,
      huskRadius: 0.78,
      huskColor: 0x9a9a9a,
      deflateSec: 0.6,
      closedDim: 0.45,
    },
  },
  // Ring trails (Plan 4b spec 4.1, src/game/rings.js): `trails` trails of perTrail rings, from
  // startAhead in front of the spawn to endShort short of each zone's center (12, not the spec's
  // about 10: at 10 trail 1's last ring came within 3 of the lighthouse; the Plan 4b plan's
  // decisions), bent
  // `bend` to the side, rising and diving between heights.min and max. A ring counts once within
  // passRadius of the sub, and as a chain ring within chainSec of the ring before it. The look
  // (src/scene/rings.js): a torus of model.radius and model.tube in Sun Orange core light with
  // model.bands stripes of Sun Orange bright and a faint glow, spinning spinPerSec turns a second
  // about its own axis; a passed ring shrinks to nothing over shrinkSec.
  rings: {
    trails: 5,
    perTrail: 6,
    passRadius: 2.2,
    chainSec: 3,
    heights: { min: 6, max: 14 },
    startAhead: 8,
    endShort: 12,
    bend: 10,
    spinPerSec: 0.4,
    shrinkSec: 0.4,
    model: {
      radius: 1.6,
      tube: 0.12,
      radialSegments: 10,
      tubularSegments: 40,
      color: BRAND.syngenta.sunOrange.coreLight,
      // `bands` stripes of Sun Orange bright around the tube, so the spin shows.
      stripe: BRAND.syngenta.sunOrange.bright,
      bands: 8,
      emissive: BRAND.syngenta.sunOrange.coreLight,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.1,
    },
  },
  hud: {
    hintSeconds: 20,
    toastMs: 1800,
    maxToasts: 4,
    // The Bridge console's sonar (Plan 4f spec 4.4): a piece rangeUnits away (the tank's half
    // width) sits on the dial's edge, farther clamps there; the blips move at most every refreshMs;
    // the sweep turns once every sweepSec, the ping on the nearest missing piece pulses every
    // pingSec, and a found piece flashes the sweep once for flashMs.
    sonar: { rangeUnits: 60, refreshMs: 100, sweepSec: 4, pingSec: 1.8, flashMs: 400 },
  },
  // Accounts (Plan 4 spec 4.2). A password of passwordMin to passwordMax characters; a session lasts
  // sessionDays (about one call to `me` in sessionCleanupEvery also deletes the expired ones); a
  // wrong password waits failDelayMs before the answer; registration takes an email
  // whose domain is in allowedDomains (the email fields show the first one as a fixed suffix). A lost
  // password: the Log in card links to the first admin address (api/_lib/session.js, supportEmail).
  // ownerEmails (Enrique, 2026-12-10): the accounts that are admins in every copy of the game, on
  // Vercel and on Syngenta's own servers, with no environment setup; ADMIN_EMAILS on each host adds
  // more. An email only, never a password: the owner registers on each database with their own.
  accounts: {
    passwordMin: 8,
    passwordMax: 72,
    sessionDays: 90,
    sessionCleanupEvery: 100,
    failDelayMs: 500,
    allowedDomains: ['syngenta.com'],
    ownerEmails: ['gdmgameadmin@syngenta.com'],
  },
  // Teams (Plan 4 spec 4.3 and 4.4). Made by the admin: a functional name of nameMin to nameMax
  // characters and a nickname of nicknameMin to nicknameMax, one icon (shared/team-icons.js) and one
  // of `colors`, the icon drawn in tileInk on a tile of that color. At most maxMembers players (the
  // admin's settings can lower or raise it); ranked by the sum of its members' best dives; the
  // Pick a team list gets a search box from more than listSearchFrom teams (one page) and shows
  // pageSize teams at a time. titlePanel: the title's docked
  // board shows `teams` teams and `players` players, and hides under minWidthPx of window width.
  teams: {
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
  },
  // The projector screen in zone 5 (Plan 4 spec 5.2, with Enrique's update of 2026-10-02): the
  // title card (frame 0, words in copy.js) and one frame per file in `frames` (under `folder`,
  // frameWidth by frameHeight JPEG from scripts/resize-highlights.sh, each photo fitted on a dark
  // background), secondsPerFrame each, looping; a flicker of flickerMs at each change; the reels
  // turn reelTurnsPerSec. The screen's canvas is frameWidth by frameHeight too, drawn with
  // nearest-pixel filtering, so the low resolution shows as pixels on purpose. The leaf and the
  // images load as the title appears (game.js). A listed file that has not arrived (or fails) shows a "Highlight N" card.
  projector: {
    secondsPerFrame: 4,
    flickerMs: 250,
    reelTurnsPerSec: 0.3,
    frames: [
      '01.jpg', '02.jpg', '03.jpg', '04.jpg', '05.jpg', '06.jpg', '07.jpg', '08.jpg', '09.jpg', '10.jpg',
      '11.jpg', '12.jpg', '13.jpg', '14.jpg', '15.jpg', '16.jpg', '17.jpg', '18.jpg', '19.jpg', '20.jpg',
    ],
    folder: '/highlights/',
    frameWidth: 512,
    frameHeight: 288,
    leafUrl: '/brand/syngenta-leaf-white.png',
  },
  // The organizers' CSV (Plans 3 and 4): the file name GET /api/report.csv sends and the admin
  // page's Download saves (Plan 4b spec 8: one value for both).
  report: { fileName: 'deep-harvest-report.csv' },
  // What the server accepts (api/_lib/limits.js): a name of nameMin to nameMax characters after
  // trimming, a request body of at most maxBodyBytes; the player board lists boardSize players.
  // The caps a finish is checked against (runCaps) stop growing after maxRunSec of play, so a run
  // left open for hours earns no more than a run of maxRunSec.
  server: { nameMin: 1, nameMax: 40, maxBodyBytes: 2048, boardSize: 50, maxRunSec: 1800 },
  // The game's network layer (Plan 3, src/net). Every call gives up after timeoutMs. A ping goes
  // out every pingSec while the tab is visible. Events that did not get through wait in a queue in
  // localStorage and go again after retryDelaysSec (one delay per failed try, the last repeating)
  // and on the next load; the queue keeps at most maxQueue events, dropping the oldest.
  net: {
    timeoutMs: 8000,
    pingSec: 60,
    retryDelaysSec: [5, 15, 30, 60],
    maxQueue: 60,
    // me: the last `me` answer (Plan 4); queue: the events waiting
    // to be sent; invite: a ?join= code not answered yet (team invites, kept in sessionStorage).
    storageKeys: { me: 'deep-harvest-me', queue: 'deep-harvest-queue', checkpoint: 'deep-harvest-checkpoint', invite: 'deep-harvest-invite', firstRun: 'deep-harvest-first-run', quickReturn: 'deep-harvest-quick-return' },
    // Partial dives (2026-12-11, src/net/checkpoint.js): the open dive's counts are kept under
    // storageKeys.checkpoint and refreshed every pingSec; one not refreshed for checkpointStaleSec
    // belongs to a dive that ended with no exit, and goes to the server as its finish.
    checkpointStaleSec: 150,
  },
  // The Bridge console's comms line (Plan 4f spec 4.5 and 4.6): during an online dive the game asks
  // GET /api/team/comms every pollSec; the server reports the team's runs of the last recentMinutes
  // (at most maxRecent events); each event holds the line for holdSec, then the default line.
  comms: { pollSec: 60, holdSec: 6, recentMinutes: 10, maxRecent: 10 },
  // Crew radio dive notes (Plan 2b, Task 1). Timed notes: the first firstDelaySec after Go, then
  // one every intervalSec. At least minGapSec of quiet between two notes, counted from when the
  // last one left the screen. A note stays showSec after its text has typed in at typeCharsPerSec.
  // Alerts: 'swarm' within pests.alertRadius + swarmAlertExtra of an unfound piece's swarm, 'eggs'
  // within eggZoneRadius of a Golden Egg not yet found, 'jellyfish' within jellyRadius of a jellyfish
  // (Plan 4b).
  notes: { firstDelaySec: 12, intervalSec: 25, minGapSec: 8, showSec: 6, typeCharsPerSec: 40, swarmAlertExtra: 4, eggZoneRadius: 16, jellyRadius: 12 },
  // The thank-you board (spec 2026-12-14): a note is one line of at most maxChars characters, a player
  // sends at most perDay in 24 hours, the list loads pageSize notes at a time.
  thanks: { maxChars: 200, perDay: 5, pageSize: 50, wallMaxTiltDeg: 2 },
  // The corkboard in the tank (spec 2026-12-14, look A): two posts, a cork face in a wooden frame,
  // paper slips pinned at small angles and a plank with the word on top. position and faces are floor
  // coordinates; the front turns toward faces. promptRadius is measured on the floor plane and
  // rearmFactor is how far (times promptRadius) the sub must go before the Write pill can show again
  // after a note. size: the overall width and height, the depth, the frame's border, the posts' width and height, the face's
  // bottom edge above the floor, the plank's height and overhang. slips: count, size, tilt (radians) and the seed of their layout.
  thankBoard: {
    position: { x: -9, z: 37 },
    faces: { x: 0, z: 42 },
    promptRadius: 6,
    rearmFactor: 1.5,
    size: { width: 5, height: 4.5, depth: 0.4, frame: 0.22, postWidth: 0.3, postHeight: 2.6, faceBottom: 0.9, plankHeight: 0.8, plankOverhang: 0.2, faceDepth: 0.14 },
    slips: { count: 9, width: 0.7, height: 0.55, maxTilt: 0.14, seed: 20261214, lift: 0.02 },
    plank: { canvasWidth: 512, canvasHeight: 128, fontSize: 84, font: 'Rubik, Arial, sans-serif' },
    colors: {
      frame: 0x8a5a2b,
      plank: 0x7a4e28,
      posts: 0x6b4423,
      cork: 0xc4925a,
      slips: [0xfff3b0, 0xffc4d8, 0xbff3ee, 0xffffff, 0xffd89a, 0xd8f5b8],
      text: '#ffe9b8',
    },
  },
  // Sound (Plan 2b, Task 3; Plan 4i). src/audio/sound.js runs two sources on the same player
  // shell (src/audio/player.js): the song, src/audio/music.js playing src/audio/sea-theme.js, and
  // the water, src/audio/water.js. Gains run 0 to 1: masterGain normally, duckGain while a team
  // video plays, eased over fadeSec. The song's player wakes every lookaheadMs and schedules the
  // notes that start within scheduleAheadSec; the loop's first note waits startDelaySec.
  // modes (Plan 4i, src/game/sound-mode.js): the dial's order, song, water, off; defaultMode in a
  // new browser; storageKey keeps the choice in localStorage; legacyMuteKey is the Plan 2b mute
  // key, read once ('1' means off) and removed. chipMs: how long the button's chip names the mode
  // (the chip shows on narrow screens only, where the pill hides the name). The now playing pill
  // (src/ui/sound-button.js): nudgeMs, how long the first-visit nudge stays; nudgeKey marks it seen
  // in localStorage; playingPollMs, how often the pill asks the sound whether it really plays (its
  // bars move only then).
  audio: {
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
    // The music under the intro video (Plan 4g): silent, eased over fadeSec.
    introGain: 0,
    // The Relaxing Water (Plan 4i spec 3.2, the Tank flavour): brown noise through a lowpass at
    // cutoffHz, its cutoff swung by swingHz and its gain (rumbleGain) by rumbleSwing of itself by a
    // sine LFO at swellHz; white noise through a bandpass at sprayHz (sprayQ) at sprayGain, swung
    // by spraySwing of itself by a second LFO at swellHz times sprayRate; and every bubbleEveryMs,
    // with probability bubbleChance, one sine bubble from bubbleHzMin to bubbleHzMax sliding up
    // bubbleGlide times over bubbleSecMin to bubbleSecMax at bubbleGainMin to bubbleGainMax, with a
    // bubbleAttackSec attack. noiseSec: the length of each looped noise buffer.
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
  },
  // The team video player's celebration (src/ui/video-modal.js): when a video is watched to the
  // end the bar fills, the piece lights up and a one-time confetti burst of confettiCount pieces
  // plays for celebrateMs before the modal fades out (celebrateReducedMs and no confetti under
  // prefers-reduced-motion).
  videoModal: {
    celebrateMs: 1800,
    celebrateReducedMs: 900,
    confettiCount: 40,
  },
  transition: {
    tankStopSec: 0.4,
    dimOpacity: 0.62,
    modalInSec: 0.35,
    modalOutSec: 0.25,
    dimLiftSec: 0.4,
    modalStartScale: 0.96,
  },
  // The intro video (Plan 4g spec 4; src/game/intro.js, src/ui/intro-video.js): on every dive
  // from the title's Start (Enrique, 2026-10-04), ?intro=blue for the deep-blue ending.
  // runLeadSec is video time; the other seconds are wall time from the layer's opening. The layer
  // fades in over fadeInMs, shows the ring after
  // loadingRingSec without playback, gives up quietly after giveUpSec, shows Skip after
  // skipDelaySec. The crossfade ending takes crossfadeMs (skipOutMs after a skip) with
  // bubbles.count bubbles rising over bubbles.riseMs; the blue ending fades to the deep blue and
  // lifts it in two halves of blueFadeMs. The HUD then fades in over hudFadeMs.
  intro: {
    // The 10.4 s cut of 2026-10-04 (Plan 4h; the 7 s cut before).
    src: '/videos/intro/deep-harvest-intro-v2-1080p.mp4',
    poster: '/videos/intro/deep-harvest-intro-v2-poster.jpg',
    fadeInMs: 300,
    loadingRingSec: 1.5,
    giveUpSec: 8,
    skipDelaySec: 0.5,
    skipOutMs: 300,
    runLeadSec: 0.8,
    crossfadeMs: 700,
    hudFadeMs: 300,
    blueFadeMs: 500,
    bubbles: { count: 28, riseMs: 900, maxDelayMs: 300 },
    ending: 'crossfade',
  },
  debug: {
    fpsWindowSec: 1,
  },
  // Low-detail mode (Plan 4b spec 7, main design 6.8; src/game/detail-mode.js): the median frame
  // rate of the first sampleSec of play decides once a session, low under thresholdFps. Low caps the
  // pixel ratio at lowPixelRatio, draws instanceFactor of the fish, the kelp and the marine snow,
  // and hides the light shafts. ?low forces it for one load; the pause card's toggle is
  // remembered in localStorage under storageKey.
  detail: { sampleSec: 6, thresholdFps: 45, lowPixelRatio: 1.0, instanceFactor: 0.5, storageKey: 'dh_detail' },

  // The season (Christmas plan, spec 2026-11-24): 'christmas' or null. src/game/season.js
  // (withSeason) merges the matching block below into this config at boot; ?season=off turns it
  // off for one load. Starting values, tuned by eye. The season adds no falling snow.
  // rockCap: rocks at or above minSize get white vertex color above `from` of their height (-1..1).
  // lighthouseCap, barnCap: the snow on the roofs. lights: the string lights (spacing, radius,
  // glow, twinkle period, minimum brightness, halo). signBulbs: the bulbs on the sign. hat: the sub's
  // Santa hat. tree: the shared look of every Christmas tree (colours, tiers, bauble colours, star;
  // the bauble count is for a 6 high tree and scales with height). trees: each tree's spot, height
  // and base radius. wreath, beam, presents, stockings, snowGlobe, plantHats: the station pieces
  // (Tasks 7c to 7g). audio: the dial with the jingle (bpm).
  season: 'christmas',
  christmas: {
    rockCap: { minSize: 1.6, from: 0.55, color: 0xf4f8ff },
    lighthouseCap: { color: 0xf4f8ff, thickness: 0.18, overhang: 0.12 },
    // eaveShare: where the barn's eaves sit, as a share of its height (the ridge is the top).
    barnCap: { color: 0xf4f8ff, thickness: 0.22, overhang: 0.15, eaveShare: 0.7 },
    // low: the minimum brightness of a twinkling bulb (0 to 1). halo: the additive glow around each
    // bulb (size in world units, opacity, the radial texture's inner and outer colours).
    lights: {
      colors: [0xe8412c, 0x2fa84f, 0xffc629, 0xffffff],
      spacing: 0.9,
      radius: 0.2,
      glow: 2.8,
      twinkleSec: 1.6,
      low: 0.35,
      halo: { size: 1.3, opacity: 0.9, inner: 'rgba(255,255,255,1)', outer: 'rgba(255,255,255,0)' },
    },
    signBulbs: [0xe8412c, 0x2fa84f],
    hat: { color: 0xd0202a, trim: 0xffffff, height: 0.26, tilt: 0.5 },
    tree: {
      tiers: 4,
      color: 0x2f7a4a,
      baubles: 18,
      baubleRadius: 0.16,
      baubleColors: [BRAND.colors.teal, BRAND.colors.magenta, 0xffc629, 0xe8412c],
      star: 0xffd84a,
    },
    // The grove: inside the title camera's orbit (radius 14 around the spawn), clear of the spawn's
    // avoid radius, every piece and every collider, and off the sub's straight path toward -z (x = 0).
    trees: [
      { at: { x: 7, z: 33 }, height: 10, baseRadius: 3.6 },
      { at: { x: -6, z: 30 }, height: 7, baseRadius: 2.6 },
      { at: { x: 12, z: 44 }, height: 7, baseRadius: 2.6 },
    ],
    wreath: { radius: 0.9, tube: 0.22, color: 0x2f7a4a, bow: 0xd0202a, berries: 0xe8412c },
    beam: { colors: [0xe8412c, 0x2fa84f], swapSec: 2 },
    presents: { size: 0.45, drop: 0.8, colors: [0xe8412c, 0x2fa84f, BRAND.colors.teal, BRAND.colors.magenta], ribbon: 0xffc629 },
    stockings: { count: 4, height: 0.7, colors: [0xd0202a, 0x2fa84f, 0xd0202a, 0x2fa84f], cuff: 0xffffff },
    snowGlobe: { radiusFactor: 1.45, glassOpacity: 0.16, flakes: 160, flakeSize: 0.12, swirlSpeed: 0.4, color: 0xffffff },
    plantHats: { scale: 0.35 },
    audio: { modes: ['song', 'jingle', 'water', 'off'], defaultMode: 'jingle', jingle: { bpm: 120 } },
  },
};
