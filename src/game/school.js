// Fish school boids: cohesion, alignment, separation, a pull home, seeded
// wander, flight from a threat, and a soft steer off the tank's walls, sand
// and ceiling. Pure: takes a school, returns a new one. O(n squared) per
// school is fine at the counts config.schools uses (40 and 30).
import { clamp, clampToTank, floorHeight } from './tank.js';

// How far a fish starts from its school's center, and how fast, before the
// first step's speed clamp settles it into [minSpeed, maxSpeed].
const SPAWN_SPREAD_XZ = 3;
const SPAWN_SPREAD_Y = 1.5;
const SPAWN_SPEED = 2;

export function createSchool(schoolConfig, rng) {
  const { id, count, center } = schoolConfig;
  const home = { x: center.x, y: center.y, z: center.z };
  const fish = [];
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const radius = rng() * SPAWN_SPREAD_XZ;
    const heading = rng() * Math.PI * 2;
    fish.push({
      position: {
        x: center.x + Math.cos(angle) * radius,
        y: center.y + (rng() * 2 - 1) * SPAWN_SPREAD_Y,
        z: center.z + Math.sin(angle) * radius,
      },
      velocity: {
        x: Math.cos(heading) * SPAWN_SPEED,
        y: 0,
        z: Math.sin(heading) * SPAWN_SPEED,
      },
    });
  }
  return { id, home, fish };
}

// Strength of the soft steer once `distanceToEdge` (how far the fish still
// has, toward some edge) is closer than `margin`: 0 at margin, 1 right at
// the edge. Negative distances (already past the edge) count as 0, since
// clampToTank is the hard backstop for that case, not this steer.
function edgeStrength(distanceToEdge, margin) {
  const clamped = Math.max(0, distanceToEdge);
  if (clamped >= margin) return 0;
  return (margin - clamped) / margin;
}

export function stepSchool(school, dt, schooling, { tank, floor, threat = null, rng }) {
  const { fish, home } = school;
  const {
    minSpeed,
    maxSpeed,
    neighborRadius,
    separationRadius,
    cohesion,
    alignment,
    separation,
    wander,
    homeRadius,
    homePull,
    fleeRadius,
    flee,
    wallMargin,
    wallSteer,
  } = schooling;

  const maxX = tank.halfWidth - tank.wallMargin;
  const maxZ = tank.halfDepth - tank.wallMargin;
  const maxY = tank.ceilingY - tank.ceilingClearance;

  const nextFish = fish.map((self) => {
    let cohesionX = 0;
    let cohesionY = 0;
    let cohesionZ = 0;
    let neighborCount = 0;
    let alignX = 0;
    let alignY = 0;
    let alignZ = 0;
    let sepX = 0;
    let sepY = 0;
    let sepZ = 0;

    for (const other of fish) {
      if (other === self) continue;
      const dx = other.position.x - self.position.x;
      const dy = other.position.y - self.position.y;
      const dz = other.position.z - self.position.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance < neighborRadius) {
        cohesionX += other.position.x;
        cohesionY += other.position.y;
        cohesionZ += other.position.z;
        alignX += other.velocity.x;
        alignY += other.velocity.y;
        alignZ += other.velocity.z;
        neighborCount += 1;
      }
      if (distance > 1e-6 && distance < separationRadius) {
        const push = (separationRadius - distance) / distance;
        sepX -= dx * push;
        sepY -= dy * push;
        sepZ -= dz * push;
      }
    }

    let ax = 0;
    let ay = 0;
    let az = 0;

    if (neighborCount > 0) {
      ax += (cohesionX / neighborCount - self.position.x) * cohesion;
      ay += (cohesionY / neighborCount - self.position.y) * cohesion;
      az += (cohesionZ / neighborCount - self.position.z) * cohesion;

      ax += (alignX / neighborCount - self.velocity.x) * alignment;
      ay += (alignY / neighborCount - self.velocity.y) * alignment;
      az += (alignZ / neighborCount - self.velocity.z) * alignment;
    }

    ax += sepX * separation;
    ay += sepY * separation;
    az += sepZ * separation;

    // A spring back to home once past homeRadius: the pull grows with how far
    // past it the fish is, not just a flat nudge, so the whole school (which
    // moves together, cohesion and alignment coupling every fish's wander
    // into a shared drift) cannot wander indefinitely before it corrects.
    const hx = home.x - self.position.x;
    const hy = home.y - self.position.y;
    const hz = home.z - self.position.z;
    const homeDistance = Math.hypot(hx, hy, hz);
    if (homeDistance > homeRadius) {
      const pull = homePull * (homeDistance - homeRadius);
      ax += (hx / homeDistance) * pull;
      ay += (hy / homeDistance) * pull;
      az += (hz / homeDistance) * pull;
    }

    const wanderAngle = (rng() * 2 - 1) * Math.PI;
    const wanderTilt = (rng() * 2 - 1) * Math.PI;
    ax += Math.cos(wanderAngle) * wander;
    az += Math.sin(wanderAngle) * wander;
    ay += Math.sin(wanderTilt) * wander * 0.3;

    if (threat) {
      const tx = self.position.x - threat.x;
      const ty = self.position.y - threat.y;
      const tz = self.position.z - threat.z;
      const threatDistance = Math.hypot(tx, ty, tz);
      if (threatDistance > 1e-6 && threatDistance < fleeRadius) {
        const strength = flee * (1 - threatDistance / fleeRadius);
        ax += (tx / threatDistance) * strength;
        ay += (ty / threatDistance) * strength;
        az += (tz / threatDistance) * strength;
      }
    }

    ax -= edgeStrength(maxX - self.position.x, wallMargin) * wallSteer;
    ax += edgeStrength(self.position.x + maxX, wallMargin) * wallSteer;
    az -= edgeStrength(maxZ - self.position.z, wallMargin) * wallSteer;
    az += edgeStrength(self.position.z + maxZ, wallMargin) * wallSteer;
    const minY = floorHeight(self.position.x, self.position.z, floor) + tank.floorClearance;
    ay += edgeStrength(self.position.y - minY, wallMargin) * wallSteer;
    ay -= edgeStrength(maxY - self.position.y, wallMargin) * wallSteer;

    let vx = self.velocity.x + ax * dt;
    let vy = self.velocity.y + ay * dt;
    let vz = self.velocity.z + az * dt;

    const speed = Math.hypot(vx, vy, vz);
    if (speed > 1e-6) {
      const clampedSpeed = clamp(speed, minSpeed, maxSpeed);
      const scale = clampedSpeed / speed;
      vx *= scale;
      vy *= scale;
      vz *= scale;
    }

    const moved = {
      x: self.position.x + vx * dt,
      y: self.position.y + vy * dt,
      z: self.position.z + vz * dt,
    };
    const position = clampToTank(moved, tank, floor);

    return { position, velocity: { x: vx, y: vy, z: vz } };
  });

  return { id: school.id, home, fish: nextFish };
}
