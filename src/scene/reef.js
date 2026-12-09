import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { floorHeight } from '../game/tank.js';
import { scatter, cluster } from '../game/scatter.js';

// Branch coral: a trunk plus 5 tapered branches fanning outward, merged once
// into a single geometry so every instance is a free InstancedMesh copy.
function createBranchCoralGeometry(shade) {
  const geometries = [];

  const trunk = new THREE.CylinderGeometry(0.15, 0.22, 0.55, 8);
  trunk.translate(0, 0.275, 0);
  geometries.push(trunk);

  const branchCount = 5;
  for (let i = 0; i < branchCount; i += 1) {
    const height = 0.7 + (i % 3) * 0.2;
    const branch = new THREE.CylinderGeometry(0.03, 0.09, height, 6);
    branch.translate(0, height / 2, 0);
    branch.rotateZ(0.45 + (i % 2) * 0.15);
    branch.rotateY((i / branchCount) * Math.PI * 2);
    branch.translate(0, 0.45, 0);
    geometries.push(branch);
  }

  const geometry = mergeGeometries(geometries, false);
  shadeFromBase(geometry, shade);
  return geometry;
}

// Tube coral: a bouquet of open cylinders of different heights, each capped
// with a thin torus for a rounded rim, merged once.
function createTubeCoralGeometry(shade) {
  const geometries = [];
  const tubeCount = 6;

  for (let i = 0; i < tubeCount; i += 1) {
    const angle = (i / tubeCount) * Math.PI * 2;
    const height = 0.45 + (i % 3) * 0.22;
    const topRadius = 0.11 + (i % 2) * 0.02;
    const x = Math.cos(angle) * 0.16;
    const z = Math.sin(angle) * 0.16;

    const tube = new THREE.CylinderGeometry(topRadius, topRadius * 0.8, height, 10, 1, true);
    tube.translate(x, height / 2, z);
    geometries.push(tube);

    const rim = new THREE.TorusGeometry(topRadius, topRadius * 0.28, 6, 10);
    rim.rotateX(Math.PI / 2);
    rim.translate(x, height, z);
    geometries.push(rim);
  }

  const geometry = mergeGeometries(geometries, false);
  shadeFromBase(geometry, shade);
  return geometry;
}

// A 5-point star, extruded flat with a small bevel, lying on the sand.
function starfishShape() {
  const shape = new THREE.Shape();
  const points = 5;
  const outerRadius = 0.42;
  const innerRadius = 0.17;
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

// Writes a color attribute, grey `shade` at the geometry's base (y 0) rising to full color
// (1) at its top (maxY), so branch coral, tube coral and the starfish all read as grounded.
function shadeFromBase(geometry, shade) {
  const position = geometry.attributes.position;
  let maxY = -Infinity;
  for (let i = 0; i < position.count; i += 1) maxY = Math.max(maxY, position.getY(i));

  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    // Clamped to [shade, 1]: a bevel (the starfish) can dip a hair below its own base, and this
    // keeps that hair from reading darker than the shade every other geometry settles on.
    const value = Math.min(1, Math.max(shade, shade + (1 - shade) * (position.getY(i) / maxY)));
    colors[i * 3] = value;
    colors[i * 3 + 1] = value;
    colors[i * 3 + 2] = value;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function createStarfishGeometry(shade) {
  const geometry = new THREE.ExtrudeGeometry(starfishShape(), {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 6,
  });
  // The shape's XY plane becomes the horizontal XZ plane; the extrude depth
  // (0 to 0.08) becomes the small rise off the sand.
  geometry.rotateX(-Math.PI / 2);
  shadeFromBase(geometry, shade);
  return geometry;
}

// Places `count` instances of `geometry` at `positions`, each with a random
// yaw, a scale between 0.7 and 1.4, sitting on the sand, and a per-instance
// color drawn from `colors`.
function buildInstancedMesh(name, geometry, positions, floor, rng, colors) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true });
  const mesh = new THREE.InstancedMesh(geometry, material, positions.length);
  mesh.name = name;

  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scaleVec = new THREE.Vector3();
  const positionVec = new THREE.Vector3();
  const color = new THREE.Color();

  positions.forEach((spot, i) => {
    rotation.setFromAxisAngle(up, rng() * Math.PI * 2);
    const scale = 0.7 + rng() * 0.7;
    scaleVec.set(scale, scale, scale);
    positionVec.set(spot.x, floorHeight(spot.x, spot.z, floor), spot.z);
    mesh.setMatrixAt(i, matrix.compose(positionVec, rotation, scaleVec));

    color.setHex(colors[Math.floor(rng() * colors.length)]);
    mesh.setColorAt(i, color);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  return mesh;
}

// A coral reef: clusters of branch and tube coral, alternating within each
// cluster, plus scattered starfish. Everything sits on floorHeight and stays
// clear of the spawn, the pieces and every zone's landmark footprint, so the
// reef never blocks a piece or grows into a dressed zone. `extraAvoid` (world
// circles) adds the zone looks' own avoid areas. Soft: reef.js adds no
// colliders (spec 4.3).
export function createReef(rng, config, extraAvoid = []) {
  const { reef, environment, zones, pieces, tank, sub, floor } = config;
  const { baseShade } = reef;
  const group = new THREE.Group();
  group.name = 'reef';

  const avoid = [
    { x: sub.spawn.x, z: sub.spawn.z, radius: environment.spawnAvoidRadius },
    ...pieces.map((piece) => ({ x: piece.position.x, z: piece.position.z, radius: environment.pieceAvoidRadius })),
    ...zones.map((zone) => ({ x: zone.x, z: zone.z, radius: environment.landmarkClearance })),
    ...extraAvoid,
  ];
  const bounds = {
    halfWidth: tank.halfWidth - tank.wallMargin,
    halfDepth: tank.halfDepth - tank.wallMargin,
    avoid,
  };

  const clusterCenters = scatter(reef.clusters, rng, bounds);
  const branchPositions = [];
  const tubePositions = [];
  for (const center of clusterCenters) {
    const spots = cluster(reef.perCluster, rng, { x: center.x, z: center.z, radius: reef.clusterRadius }, avoid);
    spots.forEach((spot, i) => {
      if (i % 2 === 0) branchPositions.push(spot);
      else tubePositions.push(spot);
    });
  }
  const starfishPositions = scatter(reef.starfish, rng, bounds);

  const branchMesh = buildInstancedMesh(
    'branch-coral',
    createBranchCoralGeometry(baseShade),
    branchPositions,
    floor,
    rng,
    reef.coralColors,
  );
  const tubeMesh = buildInstancedMesh(
    'tube-coral',
    createTubeCoralGeometry(baseShade),
    tubePositions,
    floor,
    rng,
    reef.coralColors,
  );
  const starfishMesh = buildInstancedMesh(
    'starfish',
    createStarfishGeometry(baseShade),
    starfishPositions,
    floor,
    rng,
    reef.starfishColors,
  );

  group.add(branchMesh, tubeMesh, starfishMesh);
  return group;
}
