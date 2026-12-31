import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import type { ProceduralTextures } from '../utils/proceduralTextures';
import type { QualityPreset } from '../types';
import {
  SPLASH_FRAGMENT,
  SPLASH_VERTEX,
  STREAM_VERTEX,
  WATERFALL_FRAGMENT,
  WATERFALL_VERTEX,
} from '../shaders/waterfall';
import { createRockGeometry, applyShadows } from '../utils/geometry';
import { createMistParticles, type ParticleSystem } from '../utils/particles';
import { mulberry32 } from '../utils/noise';
import { LAGOON } from '../utils/terrain';

interface KoiData {
  group: THREE.Group;
  tail: THREE.Group;
  radius: number;
  speed: number;
  phase: number;
  centerX: number;
  centerZ: number;
  y: number;
}

export interface WaterfallSystem {
  group: THREE.Group;
  update: (elapsed: number) => void;
}

function createKoiMaterial(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.48,
    metalness: 0.04,
    emissive: color,
    emissiveIntensity: 0.05,
  });
}

function createWaterfallRibbon(
  width: number,
  height: number,
  position: THREE.Vector3,
  rotationX: number,
  deepColor: number,
): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const geometry = new THREE.PlaneGeometry(width, height, 24, 40);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(deepColor) },
      uFoamColor: { value: new THREE.Color(0xe8f5fb) },
      uOpacity: { value: 0.86 },
    },
    vertexShader: WATERFALL_VERTEX,
    fragmentShader: WATERFALL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.rotation.x = rotationX;
  mesh.renderOrder = 4;
  return { mesh, material };
}

export function createWaterfall(
  materials: MaterialSet,
  _textures: ProceduralTextures,
  quality: QualityPreset,
): WaterfallSystem {
  const group = new THREE.Group();
  group.name = 'waterfall';

  const rockGroup = new THREE.Group();
  const addRock = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    seed: number,
    material = materials.mossRock,
  ) => {
    const rock = new THREE.Mesh(createRockGeometry(1, 2, seed), material);
    rock.position.set(x, y, z);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(0.06 * Math.sin(seed), 0.15 * Math.cos(seed), 0.04 * Math.cos(seed));
    rockGroup.add(rock);
  };

  // Main cliff mass and its buttresses.
  addRock(-11.8, 8.0, -22.2, 7.0, 9.5, 3.6, 11);
  addRock(-18.6, 5.6, -21.0, 4.8, 7.6, 4.0, 12, materials.darkRock);
  addRock(-4.6, 5.4, -21.0, 4.8, 7.2, 3.8, 13, materials.rock);
  addRock(-14.8, 2.6, -17.6, 3.8, 3.5, 3.2, 14, materials.darkRock);
  addRock(-1.2, 2.2, -18.4, 2.9, 2.7, 2.8, 15, materials.rock);
  addRock(-22.0, 2.4, -18.6, 3.2, 3.0, 2.8, 16, materials.mossRock);

  // Three stacked shelves stepping toward the lagoon. Each lower shelf sits
  // forward of the one above so the falls read as a proper tiered cascade.
  addRock(-9.6, 12.25, -17.0, 3.5, 0.72, 1.5, 21, materials.mossRock);
  addRock(-9.05, 8.55, -15.2, 3.1, 0.62, 1.5, 22, materials.rock);
  addRock(-8.55, 4.95, -12.6, 2.95, 0.55, 1.45, 23, materials.mossRock);

  // Rocks framing the falls give the water dark edges to spill around.
  addRock(-12.35, 10.6, -15.7, 1.15, 1.45, 1.1, 24, materials.darkRock);
  addRock(-6.9, 10.7, -15.9, 1.1, 1.4, 1.05, 25, materials.rock);
  addRock(-11.9, 6.9, -13.8, 1.05, 1.3, 1.05, 26, materials.rock);
  addRock(-6.35, 6.7, -13.9, 1.1, 1.35, 1.0, 27, materials.mossRock);
  addRock(-10.8, 3.0, -11.3, 0.8, 1.25, 0.8, 28, materials.darkRock);
  addRock(-6.35, 2.85, -11.35, 0.72, 1.05, 0.76, 29, materials.mossRock);
  addRock(-8.72, 1.72, -9.95, 0.62, 0.46, 0.62, 30, materials.rock);
  addRock(-10.05, 1.65, -10.4, 0.58, 0.4, 0.6, 31, materials.mossRock);
  applyShadows(rockGroup, true, true);
  group.add(rockGroup);

  // Two shallow streams running across the shelves, visibly linking each
  // fall to the next drop. They reuse the cascade material so the foam
  // streaks keep moving along the shelf.
  const streamMaterials: THREE.ShaderMaterial[] = [];
  for (const [x, y, z, w, d, deepColor] of [
    [-9.05, 9.2, -14.35, 1.42, 2.15, 0x24788b],
    [-8.6, 5.61, -12.25, 1.92, 2.7, 0x1e6f84],
  ] as Array<[number, number, number, number, number, number]>) {
    const geometry = new THREE.PlaneGeometry(w, d, 10, 16);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(deepColor) },
        uFoamColor: { value: new THREE.Color(0xe8f5fb) },
        uOpacity: { value: 0.72 },
      },
      vertexShader: STREAM_VERTEX,
      fragmentShader: WATERFALL_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const stream = new THREE.Mesh(geometry, material);
    stream.position.set(x, y, z);
    stream.renderOrder = 3;
    streamMaterials.push(material);
    group.add(stream);
  }

  const ribbonDefinitions: Array<{
    width: number;
    height: number;
    position: THREE.Vector3;
    rotationX: number;
    deepColor: number;
  }> = [
    {
      width: 2.05,
      height: 3.85,
      position: new THREE.Vector3(-9.6, 11.02, -15.44),
      rotationX: -0.08,
      deepColor: 0x226b7c,
    },
    {
      width: 2.35,
      height: 3.65,
      position: new THREE.Vector3(-9.05, 7.25, -13.68),
      rotationX: -0.09,
      deepColor: 0x1d6377,
    },
    {
      width: 2.65,
      height: 4.05,
      position: new THREE.Vector3(-8.58, 3.48, -11.08),
      rotationX: -0.07,
      deepColor: 0x185b70,
    },
  ];

  const ribbonMaterials: THREE.ShaderMaterial[] = [];
  for (const definition of ribbonDefinitions) {
    const ribbon = createWaterfallRibbon(
      definition.width,
      definition.height,
      definition.position,
      definition.rotationX,
      definition.deepColor,
    );
    ribbonMaterials.push(ribbon.material);
    group.add(ribbon.mesh);
  }

  // Foam rings where the lowest cascade meets the lagoon.
  const splashMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.55 },
    },
    vertexShader: SPLASH_VERTEX,
    fragmentShader: SPLASH_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const splash = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.7), splashMaterial);
  splash.rotation.x = -Math.PI / 2;
  splash.position.set(-8.58, LAGOON.waterY + 0.045, -11.02);
  splash.renderOrder = 3;
  group.add(splash);

  const mistScale = quality === 'ultra' ? 1 : 0.65;
  const baseMist = createMistParticles({
    origin: new THREE.Vector3(-8.58, 1.55, -11.05),
    spread: new THREE.Vector3(2.7, 1.6, 2.1),
    count: Math.round(150 * mistScale),
    size: 10,
    color: 0xeef8fd,
    opacity: 0.17,
    seed: 71,
  });
  const tierMist = createMistParticles({
    origin: new THREE.Vector3(-9.02, 5.4, -12.3),
    spread: new THREE.Vector3(2.0, 1.1, 1.6),
    count: Math.round(64 * mistScale),
    size: 7,
    color: 0xeef8fd,
    opacity: 0.12,
    seed: 79,
  });
  const crestMist = createMistParticles({
    origin: new THREE.Vector3(-9.58, 9.12, -14.0),
    spread: new THREE.Vector3(1.5, 0.9, 1.4),
    count: Math.round(36 * mistScale),
    size: 6,
    color: 0xeef8fd,
    opacity: 0.09,
    seed: 83,
  });
  group.add(baseMist.points, tierMist.points, crestMist.points);

  // Swimming koi in the clear freshwater lagoon.
  const koiColors = [0xff7a2a, 0xfff0dd, 0xe24a2a, 0xffc24a, 0xf08a3a, 0xf6d7b0];
  const koiMaterials = koiColors.map(createKoiMaterial);
  const patchMaterial = createKoiMaterial(0x2a2420);
  const bodyGeometry = new THREE.SphereGeometry(0.5, 12, 8);
  const tailGeometry = new THREE.ConeGeometry(0.16, 0.3, 4);
  const koiRandom = mulberry32(606);
  const koiData: KoiData[] = [];
  const koiGroup = new THREE.Group();

  for (let i = 0; i < 11; i += 1) {
    const fish = new THREE.Group();
    const material = koiMaterials[i % koiMaterials.length];

    const body = new THREE.Mesh(bodyGeometry, material);
    body.scale.set(0.32, 0.16, 0.8);
    fish.add(body);

    if (i % 3 === 0) {
      const patch = new THREE.Mesh(bodyGeometry, patchMaterial);
      patch.scale.set(0.325, 0.165, 0.28);
      patch.position.z = 0.05 + koiRandom() * 0.1;
      patch.position.x = 0.01;
      fish.add(patch);
    }

    const dorsal = new THREE.Mesh(tailGeometry, material);
    dorsal.scale.set(0.55, 0.55, 0.55);
    dorsal.rotation.x = Math.PI / 2;
    dorsal.position.set(0, 0.09, -0.08);
    fish.add(dorsal);

    const tail = new THREE.Group();
    tail.position.set(0, 0, -0.36);
    const tailMesh = new THREE.Mesh(tailGeometry, material);
    tailMesh.rotation.x = Math.PI / 2;
    tailMesh.scale.set(1.1, 0.8, 0.8);
    tailMesh.position.z = -0.16;
    tail.add(tailMesh);
    fish.add(tail);

    koiGroup.add(fish);
    koiData.push({
      group: fish,
      tail,
      radius: 1.0 + koiRandom() * 3.2,
      speed: (0.16 + koiRandom() * 0.2) * (koiRandom() > 0.5 ? 1 : -1),
      phase: koiRandom() * Math.PI * 2,
      centerX: (koiRandom() - 0.5) * 2.0,
      centerZ: (koiRandom() - 0.5) * 1.5,
      y: 0.48 + koiRandom() * 0.42,
    });
  }
  group.add(koiGroup);

  // Floating lotus pads and blossoms.
  const padCount = 30;
  const padGeometry = new THREE.CircleGeometry(0.42, 14, 0.35, Math.PI * 2 - 0.7);
  padGeometry.rotateX(-Math.PI / 2);
  const pads = new THREE.InstancedMesh(padGeometry, materials.lotusGreen, padCount);
  pads.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const padColor = new THREE.Color();
  const padRandom = mulberry32(909);
  const padPositions: Array<[number, number]> = [];
  let padIndex = 0;
  let attempts = 0;
  while (padIndex < padCount && attempts < padCount * 8) {
    attempts += 1;
    const angle = padRandom() * Math.PI * 2;
    const radius = 1.2 + Math.sqrt(padRandom()) * 3.6;
    const x = LAGOON.x + Math.cos(angle) * radius;
    const z = LAGOON.z + Math.sin(angle) * radius * 0.95;
    if (Math.hypot(x + 8.4, z + 12.8) < 1.5) continue;
    const scale = 0.72 + padRandom() * 0.72;
    dummy.position.set(x, LAGOON.waterY + 0.038, z);
    dummy.rotation.set(0, padRandom() * Math.PI * 2, 0);
    dummy.scale.set(scale, 1, scale);
    dummy.updateMatrix();
    pads.setMatrixAt(padIndex, dummy.matrix);
    const tone = padRandom();
    padColor.setRGB(0.25 + tone * 0.12, 0.43 + tone * 0.14, 0.22 + tone * 0.08);
    pads.setColorAt(padIndex, padColor);
    padPositions.push([x, z]);
    padIndex += 1;
  }
  pads.count = padIndex;
  pads.instanceMatrix.needsUpdate = true;
  if (pads.instanceColor) pads.instanceColor.needsUpdate = true;
  group.add(pads);

  const petalGeometry = new THREE.SphereGeometry(0.5, 8, 6);
  const centerGeometry = new THREE.SphereGeometry(0.085, 8, 6);
  for (let i = 0; i < Math.min(9, padPositions.length); i += 1) {
    const [x, z] = padPositions[i * 3 % padPositions.length];
    const lotus = new THREE.Group();
    lotus.position.set(x, LAGOON.waterY + 0.13, z);
    for (let p = 0; p < 8; p += 1) {
      const angle = (p / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeometry, materials.lotusPetal);
      petal.scale.set(0.17, 0.07, 0.34);
      petal.position.set(Math.sin(angle) * 0.14, 0.02, Math.cos(angle) * 0.14);
      petal.rotation.set(-0.55, angle, 0);
      lotus.add(petal);
    }
    const center = new THREE.Mesh(centerGeometry, materials.gold);
    center.position.y = 0.08;
    lotus.add(center);
    lotus.rotation.y = i * 1.3;
    group.add(lotus);
  }

  return {
    group,
    update: (elapsed: number) => {
      for (const material of ribbonMaterials) {
        material.uniforms.uTime.value = elapsed;
      }
      for (const material of streamMaterials) {
        material.uniforms.uTime.value = elapsed;
      }
      splashMaterial.uniforms.uTime.value = elapsed;
      baseMist.material.uniforms.uTime.value = elapsed;
      tierMist.material.uniforms.uTime.value = elapsed;
      crestMist.material.uniforms.uTime.value = elapsed;

      for (const koi of koiData) {
        const angle = elapsed * koi.speed + koi.phase;
        const x = LAGOON.x + koi.centerX + Math.cos(angle) * koi.radius;
        const z = LAGOON.z + koi.centerZ + Math.sin(angle) * koi.radius;
        const y = koi.y + Math.sin(elapsed * 0.7 + koi.phase) * 0.06;
        koi.group.position.set(x, y, z);
        const tangentX = -Math.sin(angle) * koi.radius * koi.speed;
        const tangentZ = Math.cos(angle) * koi.radius * koi.speed;
        koi.group.rotation.y = Math.atan2(tangentX, tangentZ);
        koi.group.rotation.z = Math.sin(elapsed * 1.1 + koi.phase) * 0.08;
        koi.tail.rotation.y = Math.sin(elapsed * 7.0 + koi.phase) * 0.5;
      }
    },
  };
}
