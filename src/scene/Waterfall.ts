import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import type { ProceduralTextures } from '../utils/proceduralTextures';
import type { QualityPreset } from '../types';
import {
  SPLASH_FRAGMENT,
  SPLASH_VERTEX,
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
      uFoamColor: { value: new THREE.Color(0xf4fbff) },
      uOpacity: { value: 0.96 },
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
    rock.rotation.set(seed * 0.13, seed * 0.77, seed * 0.21);
    rockGroup.add(rock);
  };

  // Backdrop and buttresses of the north cliff.
  addRock(-11.6, 8.8, -21.8, 8.8, 11.2, 5.6, 11);
  addRock(-18.2, 6.0, -20.2, 5.6, 8.6, 4.8, 12, materials.darkRock);
  addRock(-4.6, 5.8, -20.0, 6.4, 8.2, 4.8, 13, materials.rock);
  addRock(-15.2, 3.2, -17.8, 4.2, 4.0, 3.6, 14, materials.darkRock);
  addRock(-4.4, 2.8, -17.2, 3.9, 3.6, 3.4, 15, materials.rock);
  addRock(-21.8, 2.4, -18.2, 3.4, 3.0, 3.2, 16, materials.mossRock);
  addRock(0.2, 2.2, -18.8, 3.2, 2.8, 3.0, 17, materials.darkRock);

  // Tiered ledges for the three falling ribbons.
  addRock(-10.2, 12.8, -19.4, 4.4, 1.2, 2.8, 21);
  addRock(-9.4, 8.85, -17.2, 3.9, 0.95, 2.3, 22, materials.rock);
  addRock(-8.6, 5.0, -15.1, 3.7, 0.8, 2.0, 23);
  addRock(-10.6, 6.0, -15.4, 1.3, 1.5, 1.4, 24, materials.rock);
  addRock(-6.3, 4.6, -15.2, 1.25, 1.45, 1.3, 25, materials.darkRock);
  addRock(-7.2, 1.9, -13.7, 0.8, 0.62, 0.72, 26);
  addRock(-10.2, 1.75, -13.5, 0.85, 0.55, 0.7, 27, materials.rock);
  applyShadows(rockGroup, true, true);
  group.add(rockGroup);

  const ribbonDefinitions: Array<{
    width: number;
    height: number;
    position: THREE.Vector3;
    rotationX: number;
    deepColor: number;
  }> = [
    {
      width: 3.0,
      height: 4.4,
      position: new THREE.Vector3(-10.2, 10.75, -18.95),
      rotationX: -0.15,
      deepColor: 0x1f6f82,
    },
    {
      width: 3.5,
      height: 4.0,
      position: new THREE.Vector3(-9.4, 6.9, -16.95),
      rotationX: -0.25,
      deepColor: 0x1b677b,
    },
    {
      width: 4.1,
      height: 3.8,
      position: new THREE.Vector3(-8.6, 3.15, -14.25),
      rotationX: -0.35,
      deepColor: 0x176074,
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
  const splash = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.5), splashMaterial);
  splash.rotation.x = -Math.PI / 2;
  splash.position.set(-8.4, LAGOON.waterY + 0.045, -12.7);
  splash.renderOrder = 3;
  group.add(splash);

  const mistScale = quality === 'ultra' ? 1 : 0.65;
  const baseMist = createMistParticles({
    origin: new THREE.Vector3(-8.5, 1.5, -12.9),
    spread: new THREE.Vector3(4.6, 3.8, 3.8),
    count: Math.round(360 * mistScale),
    size: 24,
    color: 0xf3fbff,
    opacity: 0.34,
    seed: 71,
  });
  const tierMist = createMistParticles({
    origin: new THREE.Vector3(-9.4, 5.2, -16.2),
    spread: new THREE.Vector3(3.2, 2.2, 2.6),
    count: Math.round(140 * mistScale),
    size: 15,
    color: 0xf3fbff,
    opacity: 0.22,
    seed: 79,
  });
  group.add(baseMist.points, tierMist.points);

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
      splashMaterial.uniforms.uTime.value = elapsed;
      baseMist.material.uniforms.uTime.value = elapsed;
      tierMist.material.uniforms.uTime.value = elapsed;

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
