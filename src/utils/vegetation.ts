import * as THREE from 'three';
import { hash3, mulberry32 } from './noise';
import type { MaterialSet } from './materials';
import { applyShadows, createTube } from './geometry';

export interface PalmTree {
  group: THREE.Group;
  crown: THREE.Group;
  seed: number;
}

export type LeafCardCenter = [number, number, number, number];

/**
 * Feathery palm frond: a curved central rib with paired tapering leaflets
 * sweeping forward and drooping under their own weight. Built as raw triangles
 * so each frond stays cheap enough to reuse a dozen times per palm.
 */
function createFrondGeometry(length: number, width: number): THREE.BufferGeometry {
  const segments = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rachisY = (t: number) =>
    Math.sin(t * Math.PI) * length * 0.085 - t * t * length * 0.25;

  // Central rib ribbon.
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const x = t * length;
    const y = rachisY(t);
    const half = 0.034 * (1 - t * 0.72) + 0.009;
    positions.push(x, y, -half, x, y, half);
    uvs.push(t, 0, t, 1);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  // Paired leaflets.
  for (let i = 1; i < segments; i += 1) {
    const t = i / segments;
    const x = t * length;
    const y = rachisY(t);
    const envelope = Math.pow(Math.sin(Math.PI * t), 0.58) * (1 - 0.25 * t);
    const leafletLength = width * envelope + 0.025;
    const forward = length * 0.08 * envelope;
    const droop = leafletLength * (0.34 + 0.3 * t);

    for (const side of [-1, 1]) {
      const base = positions.length / 3;
      positions.push(
        x - 0.045, y, side * 0.018,
        x + 0.04, y, side * 0.018,
        x + forward * 0.8, y - droop, side * leafletLength * 0.82,
        x + forward, y - droop * 1.14, side * leafletLength,
      );
      uvs.push(t, 0, t, 0.12, t, 0.86, t, 1);
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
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
    new THREE.Vector3(lean * 0.2 * leanDirection, height * 0.3, lean * 0.1),
    new THREE.Vector3(lean * 0.58 * leanDirection, height * 0.68, lean * 0.22),
    new THREE.Vector3(lean * 0.94 * leanDirection, height, lean * 0.12),
  ];
  const trunk = createTube(trunkPoints, 0.24, materials.darkWood, 20, 9);
  group.add(trunk);

  // A flared base anchors the palm into the sand.
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.48, 0.55, 10),
    materials.darkWood,
  );
  base.position.y = 0.2;
  group.add(base);

  const top = trunkPoints[trunkPoints.length - 1];
  crown.position.copy(top);
  group.add(crown);

  const frondGeometry = createFrondGeometry(3.45 + height * 0.075, 0.84);
  const frondCount = 12;
  for (let i = 0; i < frondCount; i += 1) {
    const frond = new THREE.Mesh(frondGeometry, materials.palmLeaf);
    const angle = (i / frondCount) * Math.PI * 2 + random() * 0.38;
    const tilt = -0.2 + (random() - 0.25) * 0.36;
    frond.rotation.order = 'YXZ';
    frond.rotation.y = angle;
    frond.rotation.z = tilt;
    frond.scale.setScalar(0.85 + random() * 0.28);
    crown.add(frond);
  }

  // Two young fronds stand up from the heart of the crown.
  for (let i = 0; i < 2; i += 1) {
    const frond = new THREE.Mesh(frondGeometry, materials.palmLeaf);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = random() * Math.PI * 2;
    frond.rotation.z = 0.52 + random() * 0.22;
    frond.scale.set(0.6, 0.56, 0.6);
    crown.add(frond);
  }

  const coconutGeometry = new THREE.SphereGeometry(0.2, 10, 8);
  for (let i = 0; i < 4; i += 1) {
    const coconut = new THREE.Mesh(coconutGeometry, materials.darkWood);
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    coconut.position.set(Math.cos(angle) * 0.23, -0.2 - (i % 2) * 0.08, Math.sin(angle) * 0.23);
    coconut.scale.y = 1.16;
    crown.add(coconut);
  }

  applyShadows(group, true, true);
  return { group, crown, seed };
}

function createBambooLeafGeometry(length: number, width: number): THREE.BufferGeometry {
  const positions = [
    0, 0, 0,
    length * 0.34, 0.035, width * 0.5,
    length, -0.04, 0,
    length * 0.34, 0.035, -width * 0.5,
  ];
  const uvs = [0, 0.5, 0.34, 1, 1, 0.5, 0.34, 0];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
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
  const stalkGeometry = new THREE.CylinderGeometry(0.065, 0.095, 1, 8, 5, true);
  const leafGeometry = createBambooLeafGeometry(0.5, 0.15);

  for (let i = 0; i < stalkCount; i += 1) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * radius;
    const h = height * (0.66 + random() * 0.55);
    const bx = Math.cos(angle) * distance;
    const bz = Math.sin(angle) * distance;
    const stalk = new THREE.Mesh(stalkGeometry, materials.bambooGreen);
    stalk.position.set(bx, h / 2, bz);
    stalk.scale.set(0.8 + random() * 0.5, h, 0.8 + random() * 0.5);
    stalk.rotation.z = (random() - 0.5) * 0.12;
    stalk.rotation.x = (random() - 0.5) * 0.1;
    group.add(stalk);

    const leaves = 6 + Math.floor(random() * 4);
    for (let j = 0; j < leaves; j += 1) {
      const leaf = new THREE.Mesh(leafGeometry, j % 2 === 0 ? materials.leaf : materials.leafDark);
      leaf.position.set(
        bx + (random() - 0.5) * 0.5,
        h * (0.68 + random() * 0.3),
        bz + (random() - 0.5) * 0.5,
      );
      leaf.rotation.set(random() * 0.8 - 0.4, random() * Math.PI * 2, random() * 0.9 - 0.45);
      leaf.scale.setScalar(0.75 + random() * 0.75);
      group.add(leaf);
    }
  }

  applyShadows(group, true, true);
  return group;
}

/** Organic, softly displaced blob used as the dense inner mass of a canopy. */
function createFoliageBlobGeometry(seed: number): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const noise = hash3(x * 2.1 + seed, y * 2.4 + seed * 0.7, z * 2.0 + seed * 1.3);
    const scale = 0.82 + noise * 0.34;
    position.setXYZ(
      i,
      x * scale,
      y * scale * (y < 0 ? 0.7 : 0.92),
      z * scale,
    );
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Builds a single mesh of alpha-tested leaf-cluster cards scattered around the
 * outer shell of each canopy cluster. One draw call per tree, far more organic
 * silhouette than smooth spheres alone.
 */
export function createLeafCardCloud(
  material: THREE.Material,
  centers: LeafCardCenter[],
  cardCount: number,
  seed: number,
): THREE.Mesh {
  const random = mulberry32(seed * 4729 + 31);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const corners = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ];
  const cornerUvs = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const zAxis = new THREE.Vector3(0, 0, 1);
  const direction = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  const jitter = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const roll = new THREE.Quaternion();

  for (let c = 0; c < cardCount; c += 1) {
    const [cx, cy, cz, radius] =
      centers[Math.floor(random() * centers.length) % centers.length];

    const theta = random() * Math.PI * 2;
    const yDir = random() * 2 - 1;
    const radial = Math.sqrt(Math.max(0, 1 - yDir * yDir));
    direction
      .set(Math.cos(theta) * radial, yDir * 0.88 + 0.08, Math.sin(theta) * radial)
      .normalize();

    const reach = radius * (0.72 + random() * 0.64);
    const px = cx + direction.x * reach;
    const py = cy + direction.y * reach;
    const pz = cz + direction.z * reach;

    jitter.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.85);
    faceNormal.copy(direction).add(jitter).normalize();
    q.setFromUnitVectors(zAxis, faceNormal);
    roll.setFromAxisAngle(zAxis, random() * Math.PI * 2);
    q.multiply(roll);

    const size = radius * (0.72 + random() * 0.52);
    const scaleX = size * (0.88 + random() * 0.3);
    const scaleY = size * (0.74 + random() * 0.32);
    const tone = 0.72 + random() * 0.3;
    const warm = random();
    const transformedNormal = faceNormal.clone().applyQuaternion(q).normalize();
    const base = positions.length / 3;

    for (let k = 0; k < 4; k += 1) {
      vertex.set(corners[k][0] * scaleX, corners[k][1] * scaleY, 0).applyQuaternion(q);
      positions.push(px + vertex.x, py + vertex.y, pz + vertex.z);
      normals.push(transformedNormal.x, transformedNormal.y, transformedNormal.z);
      uvs.push(cornerUvs[k][0], cornerUvs[k][1]);
      colors.push(
        tone * (0.94 + warm * 0.16),
        tone * (1.02 + warm * 0.05),
        tone * (0.86 - warm * 0.08),
      );
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createBroadleafTree(
  materials: MaterialSet,
  height = 5.5,
  canopyScale = 1,
  seed = 3,
): THREE.Group {
  const group = new THREE.Group();
  const random = mulberry32(seed * 6131 + 3);

  const trunkHeight = height * 0.8;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15 * canopyScale, 0.33 * canopyScale, trunkHeight, 9, 3),
    materials.darkWood,
  );
  trunk.position.y = trunkHeight / 2;
  trunk.rotation.z = (random() - 0.5) * 0.1;
  group.add(trunk);

  const rootFlare = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3 * canopyScale, 0.5 * canopyScale, 0.52, 9),
    materials.darkWood,
  );
  rootFlare.position.y = 0.2;
  group.add(rootFlare);

  const centers: LeafCardCenter[] = [];

  // Visible boughs reaching into the canopy.
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + random() * 0.8;
    const reach = (0.8 + random() * 0.45) * canopyScale;
    const branch = createTube(
      [
        new THREE.Vector3(0, trunkHeight * 0.58, 0),
        new THREE.Vector3(Math.cos(angle) * reach * 0.52, trunkHeight * 0.86, Math.sin(angle) * reach * 0.52),
        new THREE.Vector3(Math.cos(angle) * reach, height + 0.25 * canopyScale, Math.sin(angle) * reach),
      ],
      0.085 * canopyScale,
      materials.darkWood,
      12,
      6,
    );
    group.add(branch);
  }

  const blobGeometry = createFoliageBlobGeometry(seed);
  const clusterCount = 9;
  for (let i = 0; i < clusterCount; i += 1) {
    const angle = (i / clusterCount) * Math.PI * 2 + random() * 0.7;
    const distance = (i === 0 ? 0.12 : 0.42 + random() * 0.72) * canopyScale;
    const radius = (0.78 + random() * 0.38) * canopyScale;
    const cx = Math.cos(angle) * distance;
    const cy = height + (random() * 0.8 - 0.16) * canopyScale;
    const cz = Math.sin(angle) * distance;
    centers.push([cx, cy, cz, radius]);

    const canopy = new THREE.Mesh(
      blobGeometry,
      i % 3 === 0 ? materials.leafDark : materials.leaf,
    );
    canopy.position.set(cx, cy, cz);
    canopy.scale.set(radius * 0.84, radius * 0.64, radius * 0.84);
    canopy.rotation.set(random() * 1.6, random() * Math.PI * 2, random() * 1.3);
    group.add(canopy);
  }
  centers.push([0, height + 0.72 * canopyScale, 0, 0.9 * canopyScale]);

  group.add(
    createLeafCardCloud(materials.leafCard, centers, 36 + Math.round(canopyScale * 10), seed + 600),
  );

  applyShadows(group, true, true);
  return group;
}

export function createBush(materials: MaterialSet, size = 0.8, seed = 4): THREE.Group {
  const group = new THREE.Group();
  const random = mulberry32(seed * 9277 + 11);
  const geometry = createFoliageBlobGeometry(seed);
  const centers: LeafCardCenter[] = [];

  for (let i = 0; i < 4; i += 1) {
    const s = size * (0.52 + random() * 0.32);
    const cx = (random() - 0.5) * size * 1.1;
    const cz = (random() - 0.5) * size * 1.1;
    const cy = s * 0.58;
    const bush = new THREE.Mesh(geometry, i % 2 === 0 ? materials.leaf : materials.leafDark);
    bush.position.set(cx, cy, cz);
    bush.scale.set(s, s * (0.72 + random() * 0.22), s);
    bush.rotation.y = random() * Math.PI * 2;
    group.add(bush);
    centers.push([cx, cy + s * 0.2, cz, s * 0.9]);
  }

  group.add(createLeafCardCloud(materials.leafCard, centers, 12, seed + 300));
  applyShadows(group, true, true);
  return group;
}
