import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import type { QualityPreset } from '../types';
import { applyShadows, createRope, createTube } from '../utils/geometry';
import { mulberry32 } from '../utils/noise';
import { createLeafCardCloud } from '../utils/vegetation';
import { TREEHOUSE, terrainHeight } from '../utils/terrain';

export interface TreehouseSystem {
  group: THREE.Group;
  update: (elapsed: number, lantern: number) => void;
}

function createPottedPlant(materials: MaterialSet, scale = 1): THREE.Group {
  const plant = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.2, 0.44, 12),
    materials.terracotta,
  );
  pot.position.y = 0.22;
  plant.add(pot);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.045, 8, 16),
    materials.terracotta,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.44;
  plant.add(rim);
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.04, 12),
    materials.darkWood,
  );
  soil.position.y = 0.45;
  plant.add(soil);

  const leafGeometry = new THREE.SphereGeometry(0.5, 8, 6);
  const random = mulberry32(778);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + random() * 0.4;
    const height = 0.75 + random() * 0.5;
    const reach = 0.28 + random() * 0.22;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.022, height, 5),
      materials.leafDark,
    );
    stem.position.set(Math.cos(angle) * 0.1, 0.44 + height / 2, Math.sin(angle) * 0.1);
    stem.rotation.z = Math.cos(angle) * 0.28;
    stem.rotation.x = -Math.sin(angle) * 0.28;
    plant.add(stem);

    const leaf = new THREE.Mesh(leafGeometry, i % 2 === 0 ? materials.leaf : materials.leafDark);
    leaf.scale.set(0.18, 0.045, 0.42);
    leaf.position.set(
      Math.cos(angle) * (0.1 + reach),
      0.44 + height,
      Math.sin(angle) * (0.1 + reach),
    );
    leaf.rotation.set(random() * 0.5 - 0.25, -angle, 0.35 + random() * 0.3);
    plant.add(leaf);
  }
  plant.scale.setScalar(scale);
  return plant;
}

export function createTreehouse(
  materials: MaterialSet,
  quality: QualityPreset,
): TreehouseSystem {
  const group = new THREE.Group();
  group.name = 'treehouse';

  const floorY = TREEHOUSE.floorY;
  const cx = TREEHOUSE.x + 0.2;
  const cz = TREEHOUSE.z + 0.2;
  const trunkX = 13.1;
  const trunkZ = -14.3;
  const trunkGround = terrainHeight(trunkX, trunkZ);

  // --- The ancient banyan trunk, roots and branches ----------------------
  const treeGroup = new THREE.Group();
  treeGroup.position.set(trunkX, trunkGround, trunkZ);

  const lowerTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 2.15, 8.6, 14, 5),
    materials.darkWood,
  );
  lowerTrunk.position.y = 4.3;
  lowerTrunk.rotation.z = 0.035;
  treeGroup.add(lowerTrunk);

  const upperTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.52, 9.2, 12, 4),
    materials.darkWood,
  );
  upperTrunk.position.set(0.25, 13.0, -0.12);
  upperTrunk.rotation.z = -0.04;
  upperTrunk.rotation.x = 0.035;
  treeGroup.add(upperTrunk);

  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2 + 0.3;
    const reach = 2.7 + (i % 3) * 0.55;
    const root = createTube(
      [
        new THREE.Vector3(Math.cos(angle) * 0.8, 1.7, Math.sin(angle) * 0.8),
        new THREE.Vector3(Math.cos(angle) * 1.7, 0.65, Math.sin(angle) * 1.7),
        new THREE.Vector3(Math.cos(angle) * reach, -0.25, Math.sin(angle) * reach),
      ],
      0.34,
      materials.darkWood,
      14,
      7,
    );
    treeGroup.add(root);
  }

  const branchEnds: THREE.Vector3[] = [];
  const branchData: Array<[number, number, number, number, number]> = [
    [0.9, -2.4, 1.0, 12.2, 0.62],
    [-2.1, -1.2, 1.2, 13.0, 0.58],
    [1.9, 1.6, 0.9, 13.8, 0.54],
    [-1.1, 2.2, 1.1, 12.6, 0.5],
    [0.4, 2.8, 2.0, 14.6, 0.48],
    [2.6, -0.8, 1.4, 14.2, 0.52],
  ];
  branchData.forEach(([x, z, y, length, radius], index) => {
    const end = new THREE.Vector3(x, y + length * 0.25, z);
    const mid = new THREE.Vector3(x * 0.45, y + length * 0.1, z * 0.45);
    const branch = createTube(
      [new THREE.Vector3(0, y, 0), mid, end],
      radius,
      materials.darkWood,
      14,
      8,
    );
    treeGroup.add(branch);
    branchEnds.push(end.clone());
    if (index % 2 === 0) {
      const twigEnd = end.clone().add(new THREE.Vector3(x * 0.35, 1.0, z * 0.35));
      const twig = createTube([end, twigEnd], radius * 0.55, materials.darkWood, 10, 6);
      treeGroup.add(twig);
      branchEnds.push(twigEnd);
    }
  });

  const canopyGeometry = new THREE.IcosahedronGeometry(1, 2);
  const canopyRandom = mulberry32(616);
  const canopyPositions: Array<[number, number, number, number]> = [
    [-4.2, 18.2, -1.0, 3.2],
    [-2.6, 20.6, 2.8, 3.6],
    [0.6, 22.2, 1.2, 4.0],
    [3.8, 20.8, -1.8, 3.7],
    [4.8, 18.6, 1.6, 3.1],
    [-0.6, 19.4, -4.2, 3.4],
    [2.2, 21.4, -4.4, 3.0],
    [-3.8, 17.2, 2.4, 2.8],
    [5.8, 16.8, -3.0, 2.6],
    [-5.6, 16.0, -3.6, 2.5],
    [1.4, 23.6, -1.8, 3.2],
    [-2.6, 16.4, 4.8, 2.7],
  ];
  canopyPositions.forEach(([x, y, z, scale], index) => {
    const canopy = new THREE.Mesh(
      canopyGeometry,
      index % 3 === 0 ? materials.leafDark : materials.leaf,
    );
    canopy.position.set(x, y, z);
    canopy.scale.set(
      scale * (0.76 + canopyRandom() * 0.24),
      scale * 0.58,
      scale * 0.8,
    );
    canopy.rotation.set(canopyRandom() * 2, canopyRandom() * 6, canopyRandom() * 2);
    canopy.scale.multiplyScalar(0.54);
    treeGroup.add(canopy);
    const fork = createTube([
      new THREE.Vector3(0, 12.9, 0),
      new THREE.Vector3(x * 0.5, y - 2.5, z * 0.43),
      canopy.position.clone(),
    ], 0.19 + scale * 0.04, materials.darkWood, 12, 7);
    treeGroup.add(fork);
  });
  treeGroup.add(
    createLeafCardCloud(
      materials.leafCard,
      canopyPositions,
      quality === 'ultra' ? 1800 : 1250,
      913,
    ),
  );

  // Hanging vines and small tree lanterns.
  for (let i = 0; i < 9; i += 1) {
    const angle = canopyRandom() * Math.PI * 2;
    const radius = 2.0 + canopyRandom() * 3.6;
    const top = 19.5 + canopyRandom() * 1.2;
    const drop = 2.4 + canopyRandom() * 2.8;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const vine = createTube(
      [
        new THREE.Vector3(x, top, z),
        new THREE.Vector3(x + Math.sin(i) * 0.35, top - drop * 0.5, z + Math.cos(i) * 0.3),
        new THREE.Vector3(x + Math.sin(i * 2.0) * 0.25, top - drop, z + Math.cos(i * 1.7) * 0.35),
      ],
      0.028,
      materials.leafDark,
      12,
      5,
    );
    treeGroup.add(vine);
  }
  applyShadows(treeGroup, true, true);
  group.add(treeGroup);

  // --- Platform, spiral stairs and rope rails ---------------------------
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(4.75, 4.75, 0.34, 12),
    materials.teak,
  );
  platform.position.set(cx, floorY - 0.18, cz);
  platform.castShadow = true;
  platform.receiveShadow = true;
  group.add(platform);

  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.2;
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(4.1, 0.22, 0.26),
      materials.darkWood,
    );
    beam.position.set(
      trunkX + Math.cos(angle) * 2.1,
      floorY - 0.46,
      trunkZ + Math.sin(angle) * 2.1,
    );
    beam.rotation.y = -angle;
    beam.rotation.z = -0.06;
    beam.castShadow = true;
    beam.receiveShadow = true;
    group.add(beam);
  }

  const stairCount = 30;
  const stairStart = 0.62;
  const stairSpan = Math.PI * 2;
  const stairRadius = 2.32;
  const stairBottom = trunkGround + 0.18;
  const stairTop = floorY - 0.08;
  const railPointsOuter: THREE.Vector3[] = [];
  const railPointsInner: THREE.Vector3[] = [];
  for (let i = 0; i < stairCount; i += 1) {
    const t = i / (stairCount - 1);
    const angle = stairStart + stairSpan * t;
    const y = stairBottom + (stairTop - stairBottom) * t;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.11, 0.56),
      i % 2 === 0 ? materials.wood : materials.teak,
    );
    step.position.set(
      trunkX + Math.cos(angle) * stairRadius,
      y,
      trunkZ + Math.sin(angle) * stairRadius,
    );
    step.rotation.y = -angle;
    step.rotation.z = Math.sin(t * Math.PI * 2) * 0.015;
    step.castShadow = true;
    step.receiveShadow = true;
    group.add(step);

    if (i % 5 === 0 || i === stairCount - 1) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.07, 1.08, 6),
        materials.darkWood,
      );
      const postAngle = angle + 0.13;
      post.position.set(
        trunkX + Math.cos(postAngle) * (stairRadius + 0.72),
        y + 0.5,
        trunkZ + Math.sin(postAngle) * (stairRadius + 0.72),
      );
      post.castShadow = true;
      group.add(post);
    }

    if (i % 2 === 0) {
      const a = angle;
      const rOuter = stairRadius + 0.74;
      const rInner = stairRadius - 0.76;
      railPointsOuter.push(
        new THREE.Vector3(trunkX + Math.cos(a) * rOuter, y + 1.0, trunkZ + Math.sin(a) * rOuter),
      );
      railPointsInner.push(
        new THREE.Vector3(trunkX + Math.cos(a) * rInner, y + 0.94, trunkZ + Math.sin(a) * rInner),
      );
    }
  }
  const outerRail = createTube(railPointsOuter, 0.035, materials.rope, 96, 5);
  const innerRail = createTube(railPointsInner, 0.03, materials.rope, 96, 5);
  outerRail.castShadow = true;
  group.add(outerRail, innerRail);

  // --- Gazebo-like open treehouse shell ---------------------------------
  const postCount = 8;
  const shellRadius = 4.18;
  for (let i = 0; i < postCount; i += 1) {
    const angle = (i / postCount) * Math.PI * 2 + Math.PI / 8;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.13, 3.45, 8),
      materials.bamboo,
    );
    post.position.set(
      cx + Math.cos(angle) * shellRadius,
      floorY + 1.72,
      cz + Math.sin(angle) * shellRadius,
    );
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);
  }

  const topRing = new THREE.Mesh(
    new THREE.TorusGeometry(shellRadius, 0.09, 8, 64),
    materials.darkWood,
  );
  topRing.rotation.x = Math.PI / 2;
  topRing.position.set(cx, floorY + 3.34, cz);
  topRing.castShadow = true;
  group.add(topRing);

  const chordRadius = shellRadius * Math.cos(Math.PI / postCount);
  const chordLength = 2 * shellRadius * Math.sin(Math.PI / postCount);
  for (let i = 0; i < postCount; i += 1) {
    const mid = (i / postCount) * Math.PI * 2 + Math.PI / 4;
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(chordLength, 0.82, 0.13),
      materials.wood,
    );
    rail.position.set(cx + Math.cos(mid) * chordRadius, floorY + 0.43, cz + Math.sin(mid) * chordRadius);
    rail.rotation.y = -mid - Math.PI / 2;
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(chordLength + 0.08, 0.09, 0.2),
      materials.darkWood,
    );
    cap.position.set(cx + Math.cos(mid) * chordRadius, floorY + 0.88, cz + Math.sin(mid) * chordRadius);
    cap.rotation.y = -mid - Math.PI / 2;
    cap.castShadow = true;
    group.add(cap);
  }

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(5.7, 2.9, 8, 2),
    materials.thatch,
  );
  roof.position.set(cx, floorY + 3.4 + 1.45, cz);
  roof.rotation.y = Math.PI / 8;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const roofFinial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.2, 0.7, 8),
    materials.darkWood,
  );
  roofFinial.position.set(cx, floorY + 6.5, cz);
  group.add(roofFinial);

  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(4.36, 4.36, 0.09, 40),
    materials.teak,
  );
  floor.position.set(cx, floorY + 0.045, cz);
  floor.receiveShadow = true;
  group.add(floor);

  // Sheer curtains that breathe in the sea breeze.
  const curtainPanels: Array<{ mesh: THREE.Mesh; baseRotation: number; phase: number }> = [];
  const curtainGeometry = new THREE.PlaneGeometry(1.15, 2.3, 4, 8);
  const curtainAngles = [-2.36, -1.57, -0.79, 0.0, 0.79];
  curtainAngles.forEach((angle, index) => {
    const curtain = new THREE.Mesh(curtainGeometry, materials.curtain);
    const radius = shellRadius - 0.14;
    curtain.position.set(
      cx + Math.cos(angle) * radius,
      floorY + 2.05,
      cz + Math.sin(angle) * radius,
    );
    const baseRotation = Math.PI / 2 - angle;
    curtain.rotation.y = baseRotation;
    curtain.renderOrder = 2;
    group.add(curtain);
    curtainPanels.push({ mesh: curtain, baseRotation, phase: index * 1.7 });
  });

  // --- Interior: woven rug, bed, bookshelf, desk, plants, lights --------
  const interior = new THREE.Group();
  group.add(interior);

  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.72, 40), materials.rug);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(cx + 0.15, floorY + 0.1, cz + 0.55);
  rug.receiveShadow = true;
  interior.add(rug);

  for (const [radius, tube, material] of [
    [1.48, 0.045, materials.linen],
    [1.12, 0.03, materials.gold],
    [0.72, 0.03, materials.linen],
  ] as Array<[number, number, THREE.Material]>) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 6, 48), material);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx + 0.15, floorY + 0.12, cz + 0.55);
    interior.add(ring);
  }

  // Bed.
  const bed = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.28, 2.3), materials.walnut);
  frame.position.y = 0.22;
  bed.add(frame);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.22, 2.16), materials.fabric);
  mattress.position.y = 0.46;
  bed.add(mattress);
  const blanketMaterial = materials.linen.clone();
  blanketMaterial.color.setHex(0xc66f50);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.11, 1.32), blanketMaterial);
  blanket.position.set(0, 0.61, 0.38);
  bed.add(blanket);
  const foldedThrow = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.3), materials.fabric);
  foldedThrow.position.set(0, 0.68, 0.86);
  bed.add(foldedThrow);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.95, 0.12), materials.walnut);
  headboard.position.set(0, 0.72, -1.16);
  bed.add(headboard);
  for (const x of [-0.4, 0.4]) {
    const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), materials.fabric);
    pillow.scale.set(0.72, 0.28, 0.5);
    pillow.position.set(x, 0.69, -0.82);
    bed.add(pillow);
  }
  bed.position.set(13.56, floorY + 0.09, -12.18);
  bed.rotation.y = 0.08;
  applyShadows(bed, true, true);
  interior.add(bed);

  const bedside = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.36, 0.52, 12),
    materials.walnut,
  );
  bedside.position.set(12.48, floorY + 0.35, -13.05);
  bedside.castShadow = true;
  interior.add(bedside);
  const bedsideLampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.1, 0.16, 8),
    materials.gold,
  );
  bedsideLampBase.position.set(12.48, floorY + 0.68, -13.05);
  interior.add(bedsideLampBase);
  const bedsideBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 8),
    materials.lanternGlow,
  );
  bedsideBulb.position.set(12.48, floorY + 0.87, -13.05);
  interior.add(bedsideBulb);

  // Bookshelf with individually coloured instanced books.
  const shelf = new THREE.Group();
  const shelfWidth = 1.85;
  const shelfHeight = 2.18;
  const shelfDepth = 0.42;
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(shelfWidth, shelfHeight, 0.07),
    materials.walnut,
  );
  back.position.set(0, shelfHeight / 2, -shelfDepth / 2);
  shelf.add(back);
  for (const x of [-shelfWidth / 2, shelfWidth / 2]) {
    const side = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, shelfHeight, shelfDepth),
      materials.walnut,
    );
    side.position.set(x, shelfHeight / 2, 0);
    shelf.add(side);
  }
  const shelfLevels = 5;
  for (let i = 0; i < shelfLevels; i += 1) {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(shelfWidth, 0.075, shelfDepth),
      materials.walnut,
    );
    plank.position.set(0, 0.08 + (i * (shelfHeight - 0.16)) / (shelfLevels - 1), 0);
    shelf.add(plank);
  }

  const bookCount = quality === 'ultra' ? 62 : 46;
  const bookGeometry = new THREE.BoxGeometry(1, 1, 1);
  const bookMaterial = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  const books = new THREE.InstancedMesh(bookGeometry, bookMaterial, bookCount);
  books.castShadow = true;
  const bookRandom = mulberry32(373);
  const bookPalette = [
    0x9d4b3d, 0x3f6a7d, 0xd0a24a, 0x4e7554, 0x754d70, 0xe4d6b8, 0x2f4858, 0xb76a4a,
  ];
  const bookDummy = new THREE.Object3D();
  const bookColor = new THREE.Color();
  let bookIndex = 0;
  for (let row = 0; row < shelfLevels - 1 && bookIndex < bookCount; row += 1) {
    const baseY = 0.14 + (row * (shelfHeight - 0.16)) / (shelfLevels - 1);
    let cursor = -shelfWidth / 2 + 0.14;
    while (cursor < shelfWidth / 2 - 0.2 && bookIndex < bookCount) {
      const width = 0.06 + bookRandom() * 0.065;
      const height = 0.28 + bookRandom() * 0.17;
      const depth = 0.22 + bookRandom() * 0.07;
      bookDummy.position.set(cursor + width / 2, baseY + height / 2, 0.045);
      bookDummy.rotation.set(0, 0, bookRandom() < 0.14 ? 0.12 : 0);
      bookDummy.scale.set(width, height, depth);
      bookDummy.updateMatrix();
      books.setMatrixAt(bookIndex, bookDummy.matrix);
      bookColor.setHex(bookPalette[Math.floor(bookRandom() * bookPalette.length)]);
      books.setColorAt(bookIndex, bookColor);
      cursor += width + 0.014 + (bookRandom() < 0.18 ? 0.08 : 0);
      bookIndex += 1;
    }
  }
  books.count = bookIndex;
  books.instanceMatrix.needsUpdate = true;
  if (books.instanceColor) books.instanceColor.needsUpdate = true;
  shelf.add(books);
  shelf.position.set(17.05, floorY + 0.09, -14.75);
  shelf.rotation.y = -0.18;
  interior.add(shelf);

  // Desk with glowing laptop and a journal.
  const desk = new THREE.Group();
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 1.72), materials.walnut);
  deskTop.position.y = 0.76;
  desk.add(deskTop);
  for (const [x, z] of [
    [-0.28, -0.74],
    [0.28, -0.74],
    [-0.28, 0.74],
    [0.28, 0.74],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), materials.darkWood);
    leg.position.set(x, 0.37, z);
    desk.add(leg);
  }
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, 0.48), materials.teak);
  drawer.position.set(0, 0.5, 0.48);
  desk.add(drawer);
  const drawerKnob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), materials.gold);
  drawerKnob.position.set(-0.3, 0.5, 0.48);
  desk.add(drawerKnob);
  desk.position.set(17.38, floorY + 0.09, -11.2);
  desk.rotation.y = 0.1;
  applyShadows(desk, true, true);
  interior.add(desk);

  const laptop = new THREE.Group();
  const laptopBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.028, 0.5),
    materials.darkWood,
  );
  laptop.add(laptopBase);
  const screenPivot = new THREE.Group();
  screenPivot.position.set(0, 0.014, -0.24);
  screenPivot.rotation.x = -0.28;
  const screenBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.26, 0.024),
    materials.darkWood,
  );
  screenBack.position.set(0, 0.12, 0);
  screenPivot.add(screenBack);
  const screenGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.33, 0.21),
    materials.laptopGlow,
  );
  screenGlow.position.set(0, 0.12, 0.014);
  screenPivot.add(screenGlow);
  laptop.add(screenPivot);
  laptop.position.set(17.35, floorY + 0.915, -11.4);
  laptop.rotation.y = -Math.PI / 2;
  interior.add(laptop);

  const journal = new THREE.Group();
  const cover = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.035, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x7a4a32, roughness: 0.8 }),
  );
  journal.add(cover);
  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.026, 0.35),
    materials.white,
  );
  pages.position.y = 0.011;
  journal.add(pages);
  journal.position.set(17.36, floorY + 0.925, -10.82);
  journal.rotation.y = 0.5;
  interior.add(journal);

  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.055, 0.12, 12),
    materials.terracotta,
  );
  mug.position.set(17.45, floorY + 0.98, -12.12);
  interior.add(mug);
  const mugHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.016, 6, 12, Math.PI),
    materials.terracotta,
  );
  mugHandle.position.set(17.45, floorY + 0.98, -12.18);
  mugHandle.rotation.y = Math.PI / 2;
  interior.add(mugHandle);

  const stool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.34, 0.24, 16),
    materials.cushion,
  );
  stool.position.set(16.42, floorY + 0.34, -11.15);
  stool.castShadow = true;
  interior.add(stool);

  // Plants at the corners of the room.
  const plantData: Array<[number, number, number]> = [
    [11.25, -15.15, 1.15],
    [18.15, -10.05, 1.0],
    [12.3, -10.2, 0.78],
  ];
  for (const [x, z, scale] of plantData) {
    const plant = createPottedPlant(materials, scale);
    plant.position.set(x, floorY + 0.09, z);
    applyShadows(plant, true, true);
    interior.add(plant);
  }

  // Pendant lamps with warm glowing bulbs.
  const pendantLights: THREE.PointLight[] = [];
  const pendantData: Array<[number, number, number, number]> = [
    [cx - 1.45, cz + 1.25, 17.62, 0.75],
    [cx + 1.1, cz - 0.65, 17.82, 0.6],
    [cx - 0.1, cz - 0.1, 18.05, 0.55],
  ];
  pendantData.forEach(([x, z, y, intensity], index) => {
    const pendant = new THREE.Group();
    const cordHeight = floorY + 3.38 - y;
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, cordHeight, 5),
      materials.darkWood,
    );
    cord.position.y = y + cordHeight / 2;
    pendant.add(cord);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.24, 16, 1, true),
      materials.gold,
    );
    shade.position.y = y;
    pendant.add(shade);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.022, 6, 20),
      materials.gold,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y - 0.12;
    pendant.add(rim);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 8),
      materials.lanternGlow,
    );
    bulb.position.y = y - 0.03;
    pendant.add(bulb);
    pendant.position.set(x, 0, z);
    interior.add(pendant);

    if (index < 2) {
      const light = new THREE.PointLight(0xffc07a, intensity, 7.5, 2);
      light.position.set(x, y - 0.15, z);
      interior.add(light);
      pendantLights.push(light);
    }
  });

  const laptopLight = new THREE.PointLight(0x86dfff, 0.75, 4.2, 2);
  laptopLight.position.set(16.95, floorY + 1.24, -11.4);
  interior.add(laptopLight);

  return {
    group,
    update: (elapsed: number, lantern: number) => {
      for (const panel of curtainPanels) {
        panel.mesh.rotation.y =
          panel.baseRotation + Math.sin(elapsed * 0.65 + panel.phase) * 0.055;
        panel.mesh.rotation.z = Math.sin(elapsed * 0.9 + panel.phase * 1.4) * 0.018;
      }
      for (let i = 0; i < pendantLights.length; i += 1) {
        const base = i === 0 ? 0.75 : 0.6;
        pendantLights[i].intensity = (0.28 + lantern * 1.35) * base;
      }
      laptopLight.intensity = 0.45 + Math.sin(elapsed * 2.1) * 0.06;
    },
  };
}
