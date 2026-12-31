import * as THREE from 'three';
import { fbm2D, lerp, smoothstep } from './noise';

export const LAGOON = {
  x: -7,
  z: -8,
  radius: 5.4,
  waterY: 1.35,
  bedY: -0.75,
};

export const TREEHOUSE = {
  x: 15,
  z: -13,
  groundY: 9.4,
  floorY: 15.65,
};

export const CHESS = {
  x: 9,
  z: 5,
  groundY: 3.4,
  floorY: 3.56,
  tableTopY: 4.36,
};

export const TENNIS = {
  x: -12,
  z: 10,
  groundY: 1.55,
  deckY: 1.75,
  tableTopY: 2.56,
};

export const BUDDHA = {
  x: -12.9,
  z: -11.0,
  groundY: 3.6,
};

export const FIREPIT = {
  x: 8,
  z: 16,
  groundY: 1.0,
};

export const PIER = {
  x: 0,
  zStart: 23.2,
  zEnd: 43.5,
  deckY: 0.95,
};

function flatten(
  height: number,
  x: number,
  z: number,
  cx: number,
  cz: number,
  radius: number,
  target: number,
  blend: number,
): number {
  const distance = Math.hypot(x - cx, z - cz);
  const weight = 1 - smoothstep(radius - blend, radius + blend, distance);
  return lerp(height, target, weight);
}

/**
 * Analytic island height field. Shared by the terrain mesh, vegetation scatter,
 * landmark placement and camera collision so nothing floats or clips.
 */
export function terrainHeight(x: number, z: number): number {
  // A broad, gentle shelf: the island slopes down to the sea over many metres
  // instead of dropping off like a raised platform.
  const radius = Math.hypot(x / 34, z / 29) + (fbm2D(x * 0.115, z * 0.115, 3) - 0.5) * 0.19;
  const island = 1 - smoothstep(0.58, 1.48, radius);

  let height = -8.5 + 12.9 * island;
  height += (fbm2D(x * 0.075 + 11.3, z * 0.075 + 4.7, 4) - 0.5) * 2.4 * island;

  // The great banyan ridge (east / north-east).
  height += 4.8 * Math.exp(-((x - TREEHOUSE.x) ** 2 + (z - TREEHOUSE.z) ** 2) / 70);
  // The waterfall cliff (north).
  height += 5.2 * Math.exp(-((x + 12) ** 2 + (z + 21) ** 2) / 45);
  // A soft central knoll.
  height += 1.1 * Math.exp(-((x - 1) ** 2 + (z + 2) ** 2) / 90);

  // A broad sandy shelf rings the island. The inner slopes blend into it,
  // giving the beach a gentle walkable apron instead of a vertical cliff.
  const shelfBlend = smoothstep(0.46, 0.81, radius);
  const shelfHeight = 1.75 * (1 - smoothstep(0.64, 0.97, radius)) - 0.22;
  height = lerp(height, shelfHeight, shelfBlend);

  // Hand-graded terraces for the landmarks.
  height = flatten(height, x, z, CHESS.x, CHESS.z, 5.2, CHESS.groundY, 0.95);
  height = flatten(height, x, z, TENNIS.x, TENNIS.z, 5.1, TENNIS.groundY, 0.85);
  height = flatten(height, x, z, TREEHOUSE.x, TREEHOUSE.z, 4.9, TREEHOUSE.groundY, 1.05);
  height = flatten(height, x, z, BUDDHA.x, BUDDHA.z, 4.0, BUDDHA.groundY, 0.95);
  height = flatten(height, x, z, FIREPIT.x, FIREPIT.z, 3.3, FIREPIT.groundY, 0.85);
  height = flatten(height, x, z, 0, 22.2, 2.7, 0.32, 0.85);

  // Carve the koi lagoon into the north-west woodland.
  const lagoonDistance = Math.hypot(x - LAGOON.x, z - LAGOON.z);
  const carve = 1 - smoothstep(LAGOON.radius * 0.55, LAGOON.radius * 1.12, lagoonDistance);
  height = lerp(height, LAGOON.bedY, carve);

  // Once past the beach, the shelf drops quickly into deep water. This keeps
  // the reef and dive camera clear of the island's own terrain.
  height -= 10.0 * smoothstep(0.88, 1.0, radius);

  return height;
}

export function terrainNormal(x: number, z: number, epsilon = 0.3): THREE.Vector3 {
  const left = terrainHeight(x - epsilon, z);
  const right = terrainHeight(x + epsilon, z);
  const down = terrainHeight(x, z - epsilon);
  const up = terrainHeight(x, z + epsilon);
  return new THREE.Vector3(left - right, 2 * epsilon, down - up).normalize();
}

export function isInsideLagoon(x: number, z: number, margin = 0): boolean {
  return Math.hypot(x - LAGOON.x, z - LAGOON.z) < LAGOON.radius + margin;
}
