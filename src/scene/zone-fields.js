import { cropPositions } from '../game/zone-layout.js';
import { createCropField } from './crop-field.js';
import { registerGrowth } from './bloom-targets.js';

// Plants a code-built zone's crop fields from look.crops: one field ({ origin, rows, perRow,
// spacing, rowGap, avoid?, growth?, plantScale? }) or a list of them (the field school's trial
// plots). A field grows on the zone's own growth uniform (seedlings until the bloom), unless it
// names its own starting `growth`: then it gets its own uniform, registered so the bloom still
// takes it to full height. `avoid` circles are local to the zone; the zone's piece is always
// avoided. Zone 1 plants its field in zone-dressing.js instead, so its look has no crops.
export function plantZoneFields(zone, look, config, { uTime, target }) {
  const fields = [].concat(look?.crops ?? []);
  const pieceAvoid = config.pieces
    .filter((piece) => piece.zone === zone.id)
    .map((piece) => ({ x: piece.position.x, z: piece.position.z, radius: config.environment.pieceAvoidRadius }));
  return fields.map((field, index) => {
    const avoid = [...pieceAvoid, ...(field.avoid ?? []).map((circle) => ({ x: zone.x + circle.x, z: zone.z + circle.z, radius: circle.radius }))];
    let uGrowth = target.growth;
    if (field.growth !== undefined) {
      uGrowth = { value: field.growth };
      registerGrowth(target, uGrowth, field.growth);
    }
    const name = fields.length === 1 ? `crop-field:${zone.landmark}` : `crop-field:${zone.landmark}:${index + 1}`;
    // plantScale: this field's plants drawn that much larger than the shared crop size.
    const crop = { ...config.environment.crop, height: config.environment.crop.height * (field.plantScale ?? 1) };
    return createCropField(
      cropPositions(field, zone, avoid),
      crop,
      config.floor,
      config.environment.seed + zone.id * 10 + index,
      { uTime, uGrowth },
      name,
    );
  });
}
