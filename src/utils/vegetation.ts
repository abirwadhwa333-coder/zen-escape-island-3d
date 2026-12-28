import * as THREE from 'three';
import { mulberry32 } from './noise';
import type { MaterialSet } from './materials';
import { applyShadows, createTube } from './geometry';

export interface PalmTree {
  group: THREE.Group;
  crown: THREE.Group;
  seed: number;
}

function createFrondGeometry(length: number, width: number): THREE.BufferGeometry {
  const segments = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const x = t * length;
    const y = Math.sin(t * Math.PI) * length * 0.11 - t * t * length * 0.3;
    const halfWidth = Math.max(0.035, Math.sin(t * Math.PI) ** 0.65 * width);
    positions.push(x, y, -halfWidth, x, y + 0.04, halfWidth);
    uvs.push(t, 0, t, 1);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createPalmTree(
  materials: MaterialSet,
  height = 7,
  lean = 0.9,
  seed = 1,
  leanDirection = 1,
): PalmTree {
  const group = new THREE.Group();
  const crown = new THREE.Group();
  const random = mulberry32(seed * 9173 + 17);

  const trunkPoints = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * 0.22 * leanDirection, height * 0.32, lean * 0.12),
    new THREE.Vector3(lean * 0.62 * leanDirection, height * 0.68, lean * 0.26),
    new THREE.Vector3(lean * 0.95 * leanDirection, height, lean * 0.12),
  ];
  const trunk = createTube(trunkPoints, 0.23, materials.darkWood, 16, 8);
  trunk.scale.set(1, 1, 1);
  group.add(trunk);

  const top = trunkPoints[trunkPoints.length - 1];
  crown.position.copy(top);
  group.add(crown);

  const frondCount = 9;
  const frondGeometry = createFrondGeometry(3.4 + height * 0.08, 0.58);
  for (let i = 0; i < frondCount; i += 1) {
    const frond = new THREE.Mesh(frondGeometry, materials.palmLeaf);
    const angle = (i / frondCount) * Math.PI * 2 + random() * 0.3;
    frond.rotation.y = angle;
    frond.rotation.z = 0.18 + (random() - 0.5) * 0.2;
    frond.scale.setScalar(0.82 + random() * 0.3);
    crown.add(frond);
  }

  for (let i = 0; i < 3; i += 1) {
    const coconut = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 10, 8),
      materials.darkWood,
    );
    const angle = (i / 3) * Math.PI * 2 + 0.5;
    coconut.position.set(Math.cos(angle) * 0.22, -0.18, Math.sin(angle) * 0.22);
    crown.add(coconut);
  }

  applyShadows(group, true, true);
  return { group, crown, seed };
}

export function createBambooCluster(
  materials: MaterialSet,
  stalkCount = 9,
  radius = 1.1,
  height = 7,
  seed = 2,
): THREE.Group {
  const group = new THREE.Group();
  const random = mulberry32(seed * 7331 + 5);
  const stalkGeometry = new THREE.CylinderGeometry(0.065, 0.095, 1, 7, 4, true);
  const leafGeometry = new THREE.SphereGeometry(0.22, 5, 4);
  leafGeometry.scale(0.35, 0.1, 1.0);

  for (let i = 0; i < stalkCount; i += 1) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * radius;
    const h = height * (0.66 + random() * 0.55);
    const stalk = new THREE.Mesh(stalkGeometry, materials.bambooGreen);
    stalk.scale.set(0.8 + random() * 0.5, h, 0.8 + random() * 0.5);
    stalk.position.set(Math.cos(angle) * distance, h / 2, Math.sin(angle) * distance);
    stalk.rotation.z = (random() - 0.5) * 0.12;
    stalk.rotation.x = (random() - 0.5) * 0.1;
    group.add(stalk);

    const leaves = 3 + Math.floor(random() * 3);
    for (let j = 0; j < leaves; j += 1) {
      const leaf = new THREE.Mesh(leafGeometry, j % 2 === 0 ? materials.leaf : materials.leafDark);
      leaf.position.set(
        stalk.position.x + (random() - 0.5) * 0.55,
        h * (0.72 + random() * 0.24),
        stalk.position.z + (random() - 0.5) * 0.55,
      );
      leaf.rotation.set(random() * 0.6 - 0.3, random() * Math.PI, random() * 0.7 - 0.35);
      leaf.scale.setScalar(0.8 + random() * 0.6);
      group.add(leaf);
    }
  }

  applyShadows(group, true, true);
  return group;
}

export function createBroadleafTree(
  materials: MaterialSet,
  height = 5.5,
  canopyScale = 1,
  seed = 3,
): THREE.Group {
  const group = new THREE.Group();
  const random = mulberry32(seed * 6131 + 3);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.34, height, 8),
    materials.darkWood,
  );
  trunk.position.y = height / 2;
  trunk.rotation.z = (random() - 0.5) * 0.12;
  group.add(trunk);

  const canopyGeometry = new THREE.IcosahedronGeometry(1, 1);
  const clusterCount = 7;
  for (let i = 0; i < clusterCount; i += 1) {
    const canopy = new THREE.Mesh(
      canopyGeometry,
      i % 3 === 0 ? materials.leafDark : materials.leaf,
    );
    const angle = (i / clusterCount) * Math.PI * 2 + random() * 0.6;
    const radius = (0.4 + random() * 0.55) * canopyScale;
    canopy.position.set(
      Math.cos(angle) * radius,
      height + (random() - 0.25) * 0.8 * canopyScale,
      Math.sin(angle) * radius,
    );
    canopy.scale.set(
      (1.0 + random() * 0.7) * canopyScale,
      (0.62 + random() * 0.35) * canopyScale,
      (1.0 + random() * 0.7) * canopyScale,
    );
    canopy.rotation.set(random(), random() * Math.PI, random());
    group.add(canopy);
  }

  applyShadows(group, true, true);
  return group;
}

export function createBush(materials: MaterialSet, size = 0.8, seed = 4): THREE.Group {
  const group = new THREE.Group();
  const random = mulberry32(seed * 9277 + 11);
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 4; i += 1) {
    const bush = new THREE.Mesh(geometry, i % 2 === 0 ? materials.leaf : materials.leafDark);
    const s = size * (0.55 + random() * 0.35);
    bush.position.set((random() - 0.5) * size * 1.2, s * 0.55, (random() - 0.5) * size * 1.2);
    bush.scale.set(s, s * (0.7 + random() * 0.25), s);
    group.add(bush);
  }
  applyShadows(group, true, true);
  return group;
}
