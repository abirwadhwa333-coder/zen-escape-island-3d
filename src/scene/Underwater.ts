import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import type { ProceduralTextures } from '../utils/proceduralTextures';
import type { QualityPreset } from '../types';
import { GODRAY_FRAGMENT, GODRAY_VERTEX } from '../shaders/underwater';
import {
  createBubbles,
  createDriftParticles,
  type ParticleSystem,
} from '../utils/particles';
import { createRockGeometry } from '../utils/geometry';
import { fbm2D, mulberry32 } from '../utils/noise';

export interface UnderwaterSystem {
  group: THREE.Group;
  update: (elapsed: number, mix: number) => void;
}

function seabedHeight(x: number, z: number): number {
  const dunes = 0.42 * Math.sin(x * 0.17) * Math.cos(z * 0.14);
  const noise = 0.34 * fbm2D(x * 0.075 + 3.2, z * 0.075 + 7.4, 3);
  const mainReef = 1.35 * Math.exp(-(x * x + (z - 33) ** 2) / 150);
  const leftReef = 0.75 * Math.exp(-((x + 11) ** 2 + (z - 32) ** 2) / 48);
  const rightReef = 0.75 * Math.exp(-((x - 11) ** 2 + (z - 33) ** 2) / 48);
  return -9.65 + dunes + noise + mainReef + leftReef + rightReef;
}

export function createUnderwaterWorld(
  materials: MaterialSet,
  textures: ProceduralTextures,
  quality: QualityPreset,
): UnderwaterSystem {
  const group = new THREE.Group();
  group.name = 'underwater-world';
  group.visible = false;

  // --- Sandy seabed with animated projected caustics --------------------
  const seabedSegments = quality === 'ultra' ? 128 : 96;
  const seabedGeometry = new THREE.PlaneGeometry(150, 150, seabedSegments, seabedSegments);
  seabedGeometry.rotateX(-Math.PI / 2);
  const seabedPositions = seabedGeometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < seabedPositions.count; i += 1) {
    const x = seabedPositions.getX(i);
    const z = seabedPositions.getZ(i);
    seabedPositions.setY(i, seabedHeight(x, z));
  }
  seabedPositions.needsUpdate = true;
  seabedGeometry.computeVertexNormals();

  const sandMap = textures.sand.clone();
  sandMap.repeat.set(18, 18);
  sandMap.needsUpdate = true;
  const sandNormal = textures.sandNormal.clone();
  sandNormal.repeat.set(18, 18);
  sandNormal.needsUpdate = true;
  const causticsMap = textures.caustics.clone();
  causticsMap.repeat.set(13, 13);
  causticsMap.needsUpdate = true;

  const seabedMaterial = new THREE.MeshStandardMaterial({
    color: 0xb2cbc4,
    map: sandMap,
    normalMap: sandNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.95,
    metalness: 0.0,
    emissive: new THREE.Color(0x57d8d0),
    emissiveMap: causticsMap,
    emissiveIntensity: 0.85,
  });
  const seabed = new THREE.Mesh(seabedGeometry, seabedMaterial);
  seabed.receiveShadow = false;
  group.add(seabed);

  // Dark reef rocks and outcrops.
  const rockRandom = mulberry32(4141);
  const rockPositions: Array<[number, number, number, number, number]> = [
    [0, 30, 2.3, 1.4, 1.9],
    [-11, 27.5, 1.9, 1.2, 1.6],
    [11.5, 28.5, 2.0, 1.25, 1.7],
    [-5, 24, 1.5, 1.0, 1.3],
    [5.5, 24.5, 1.6, 1.05, 1.4],
    [0, 22, 1.2, 0.9, 1.2],
    [-16, 30, 1.7, 1.1, 1.4],
    [16.5, 31, 1.8, 1.15, 1.5],
    [-7, 34, 1.4, 0.9, 1.2],
    [7, 35, 1.5, 1.0, 1.3],
  ];
  for (let i = 0; i < rockPositions.length; i += 1) {
    const [x, z, sx, sy, sz] = rockPositions[i];
    const rock = new THREE.Mesh(
      createRockGeometry(1, 2, 900 + i),
      i % 3 === 0 ? materials.mossRock : materials.darkRock,
    );
    rock.position.set(x, seabedHeight(x, z) + sy * 0.35, z);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(rockRandom() * 0.5, rockRandom() * Math.PI * 2, rockRandom() * 0.3);
    group.add(rock);
  }

  // --- Coral ecosystem (all instanced) ----------------------------------
  const brainGeometry = new THREE.IcosahedronGeometry(1, 2);
  const brainMap = textures.rock.clone();
  brainMap.repeat.set(3, 3);
  brainMap.needsUpdate = true;
  const brainNormal = textures.rockNormal.clone();
  brainNormal.repeat.set(3, 3);
  brainNormal.needsUpdate = true;
  const brainMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brainMap,
    normalMap: brainNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.86,
  });
  const brainCount = quality === 'ultra' ? 66 : 46;
  const brainCorals = new THREE.InstancedMesh(brainGeometry, brainMaterial, brainCount);
  brainCorals.frustumCulled = false;

  const staghornGeometry = new THREE.CylinderGeometry(0.055, 0.12, 1, 6, 1);
  staghornGeometry.translate(0, 0.5, 0);
  const staghornMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.02,
  });
  const staghornCount = quality === 'ultra' ? 440 : 290;
  const staghornCorals = new THREE.InstancedMesh(staghornGeometry, staghornMaterial, staghornCount);
  staghornCorals.frustumCulled = false;

  const fanGeometry = new THREE.CircleGeometry(1, 14, 0, Math.PI);
  const fanMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.86,
  });
  const fanCount = quality === 'ultra' ? 44 : 30;
  const seaFans = new THREE.InstancedMesh(fanGeometry, fanMaterial, fanCount);
  seaFans.frustumCulled = false;

  const tubeGeometry = new THREE.CylinderGeometry(0.11, 0.17, 1, 8, 1);
  tubeGeometry.translate(0, 0.5, 0);
  const tubeMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const tubeCount = quality === 'ultra' ? 136 : 88;
  const tubeCorals = new THREE.InstancedMesh(tubeGeometry, tubeMaterial, tubeCount);
  tubeCorals.frustumCulled = false;

  const coralPalette = [
    0xf2798c, 0xf59b54, 0xf2c45c, 0xb685df, 0x6fc9c0, 0xe36a52, 0x8fd0e8, 0xf0a8b8,
  ];
  const staghornPalette = [0xf08a6a, 0xf5b45e, 0xe4627c, 0xca8be0, 0xf2d06b, 0x67c7c4];
  const tubePalette = [0xf2c14e, 0xf07a5a, 0x8c7ae6, 0x5fd0c8, 0xf08fb0];

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const coralRandom = mulberry32(6262);

  const reefCenters: Array<[number, number, number]> = [
    [0, 33.2, 7.6],
    [-11, 32.5, 5.4],
    [11, 33.0, 5.6],
    [-5, 36.0, 4.2],
    [6, 35.5, 4.4],
    [0, 40.0, 5.0],
    [-17, 36.0, 4.2],
    [17, 37.0, 4.2],
  ];

  const pickReefPoint = (): [number, number] => {
    const [cx, cz, radius] = reefCenters[Math.floor(coralRandom() * reefCenters.length)];
    const angle = coralRandom() * Math.PI * 2;
    const distance = Math.sqrt(coralRandom()) * radius;
    return [cx + Math.cos(angle) * distance, cz + Math.sin(angle) * distance];
  };

  // Brain corals.
  for (let i = 0; i < brainCount; i += 1) {
    const [x, z] = pickReefPoint();
    const sx = 0.78 + coralRandom() * 1.15;
    const sy = 0.58 + coralRandom() * 0.68;
    const sz = 0.78 + coralRandom() * 1.15;
    dummy.position.set(x, seabedHeight(x, z) + sy * 0.4, z);
    dummy.rotation.set(coralRandom() * 0.4, coralRandom() * Math.PI * 2, coralRandom() * 0.3);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    brainCorals.setMatrixAt(i, dummy.matrix);
    color.setHex(coralPalette[Math.floor(coralRandom() * coralPalette.length)]);
    brainCorals.setColorAt(i, color);
  }
  brainCorals.instanceMatrix.needsUpdate = true;
  if (brainCorals.instanceColor) brainCorals.instanceColor.needsUpdate = true;
  group.add(brainCorals);

  // Staghorn thickets.
  let branchIndex = 0;
  let clusterAttempts = 0;
  while (branchIndex < staghornCount && clusterAttempts < staghornCount) {
    clusterAttempts += 1;
    const [x, z] = pickReefPoint();
    const baseY = seabedHeight(x, z);
    const branches = 5 + Math.floor(coralRandom() * 4);
    const hue = staghornPalette[Math.floor(coralRandom() * staghornPalette.length)];
    for (let b = 0; b < branches && branchIndex < staghornCount; b += 1) {
      const angle = (b / branches) * Math.PI * 2 + coralRandom() * 0.8;
      const spread = b === 0 ? 0 : 0.2 + coralRandom() * 0.34;
      const height = 1.35 + coralRandom() * 1.6;
      dummy.position.set(x + Math.cos(angle) * 0.12, baseY, z + Math.sin(angle) * 0.12);
      dummy.rotation.set(
        Math.cos(angle) * spread + (coralRandom() - 0.5) * 0.2,
        0,
        Math.sin(angle) * spread + (coralRandom() - 0.5) * 0.2,
      );
      dummy.scale.set(1.0 + coralRandom() * 0.6, height, 1.0 + coralRandom() * 0.6);
      dummy.updateMatrix();
      staghornCorals.setMatrixAt(branchIndex, dummy.matrix);
      color.setHex(hue);
      color.offsetHSL((coralRandom() - 0.5) * 0.04, 0, (coralRandom() - 0.5) * 0.08);
      staghornCorals.setColorAt(branchIndex, color);
      branchIndex += 1;
    }
  }
  staghornCorals.count = branchIndex;
  staghornCorals.instanceMatrix.needsUpdate = true;
  if (staghornCorals.instanceColor) staghornCorals.instanceColor.needsUpdate = true;
  group.add(staghornCorals);

  // Delicate sea fans.
  for (let i = 0; i < fanCount; i += 1) {
    const [x, z] = pickReefPoint();
    const scale = 1.05 + coralRandom() * 0.95;
    dummy.position.set(x, seabedHeight(x, z) + 0.05, z);
    dummy.rotation.set((coralRandom() - 0.5) * 0.24, coralRandom() * Math.PI * 2, (coralRandom() - 0.5) * 0.2);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    seaFans.setMatrixAt(i, dummy.matrix);
    color.setHex(coralPalette[Math.floor(coralRandom() * coralPalette.length)]);
    seaFans.setColorAt(i, color);
  }
  seaFans.instanceMatrix.needsUpdate = true;
  if (seaFans.instanceColor) seaFans.instanceColor.needsUpdate = true;
  group.add(seaFans);

  // Tube sponges and anemone-like clusters.
  let tubeIndex = 0;
  clusterAttempts = 0;
  while (tubeIndex < tubeCount && clusterAttempts < tubeCount) {
    clusterAttempts += 1;
    const [x, z] = pickReefPoint();
    const baseY = seabedHeight(x, z);
    const tubes = 4 + Math.floor(coralRandom() * 4);
    const hue = tubePalette[Math.floor(coralRandom() * tubePalette.length)];
    for (let t = 0; t < tubes && tubeIndex < tubeCount; t += 1) {
      const angle = coralRandom() * Math.PI * 2;
      const distance = coralRandom() * 0.34;
      const height = 0.65 + coralRandom() * 1.1;
      dummy.position.set(x + Math.cos(angle) * distance, baseY, z + Math.sin(angle) * distance);
      dummy.rotation.set((coralRandom() - 0.5) * 0.26, coralRandom() * Math.PI * 2, (coralRandom() - 0.5) * 0.26);
      dummy.scale.set(0.88 + coralRandom() * 0.6, height, 0.88 + coralRandom() * 0.6);
      dummy.updateMatrix();
      tubeCorals.setMatrixAt(tubeIndex, dummy.matrix);
      color.setHex(hue);
      color.offsetHSL((coralRandom() - 0.5) * 0.05, 0, (coralRandom() - 0.5) * 0.07);
      tubeCorals.setColorAt(tubeIndex, color);
      tubeIndex += 1;
    }
  }
  tubeCorals.count = tubeIndex;
  tubeCorals.instanceMatrix.needsUpdate = true;
  if (tubeCorals.instanceColor) tubeCorals.instanceColor.needsUpdate = true;
  group.add(tubeCorals);

  // --- Swaying kelp forest (vertex shader wind) -------------------------
  const kelpGeometry = new THREE.PlaneGeometry(0.36, 4.4, 2, 14);
  {
    const kelpPosition = kelpGeometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < kelpPosition.count; i += 1) {
      const t = kelpPosition.getY(i) / 4.4 + 0.5;
      kelpPosition.setX(i, kelpPosition.getX(i) * (1.0 - t * 0.52));
      kelpPosition.setZ(i, t * t * 0.3);
    }
    kelpPosition.needsUpdate = true;
    kelpGeometry.computeVertexNormals();
  }
  kelpGeometry.translate(0, 2.2, 0);
  const kelpMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const kelpTime = { value: 0 };
  kelpMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uKelpTime = kelpTime;
    shader.vertexShader =
      `uniform float uKelpTime;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        /* glsl */ `
          #include <begin_vertex>
          float kelpPhase = 0.0;
          #ifdef USE_INSTANCING
            kelpPhase = instanceMatrix[3].x * 0.42 + instanceMatrix[3].z * 0.31;
          #endif
          float kelpFactor = clamp(position.y / 4.2, 0.0, 1.0);
          float swayX = sin(uKelpTime * 0.95 + kelpPhase + position.y * 0.62) * 0.32 * kelpFactor;
          float swayZ = cos(uKelpTime * 0.78 + kelpPhase * 1.3 + position.y * 0.48) * 0.2 * kelpFactor;
          transformed.x += swayX;
          transformed.z += swayZ;
        `,
      );
  };
  kelpMaterial.customProgramCacheKey = () => 'zen-kelp-wind-v1';

  const kelpCount = quality === 'ultra' ? 112 : 72;
  const kelp = new THREE.InstancedMesh(kelpGeometry, kelpMaterial, kelpCount);
  kelp.frustumCulled = false;
  const kelpRandom = mulberry32(7272);
  const kelpPalette = [0x3f8f6a, 0x4ea56e, 0x2f7a62, 0x62ad5a, 0x3b8a7c];
  let kelpIndex = 0;
  let kelpAttempts = 0;
  while (kelpIndex < kelpCount && kelpAttempts < kelpCount * 6) {
    kelpAttempts += 1;
    const angle = kelpRandom() * Math.PI * 2;
    const radius = 6 + kelpRandom() * 15;
    const x = Math.cos(angle) * radius;
    const z = 34 + Math.sin(angle) * radius * 0.75;
    if (Math.hypot(x, z - 34) < 7 && kelpRandom() < 0.5) continue;
    const baseY = seabedHeight(x, z);
    const heightScale = 0.65 + kelpRandom() * 0.75;
    dummy.position.set(x, baseY, z);
    dummy.rotation.set(0, kelpRandom() * Math.PI * 2, (kelpRandom() - 0.5) * 0.08);
    dummy.scale.set(0.8 + kelpRandom() * 0.6, heightScale, 0.9 + kelpRandom() * 0.5);
    dummy.updateMatrix();
    kelp.setMatrixAt(kelpIndex, dummy.matrix);
    color.setHex(kelpPalette[Math.floor(kelpRandom() * kelpPalette.length)]);
    kelp.setColorAt(kelpIndex, color);
    kelpIndex += 1;
  }
  kelp.count = kelpIndex;
  kelp.instanceMatrix.needsUpdate = true;
  if (kelp.instanceColor) kelp.instanceColor.needsUpdate = true;
  group.add(kelp);

  // --- Crepuscular god rays ---------------------------------------------
  const godRayMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uColor: { value: new THREE.Color(0x8cdcff) },
    },
    vertexShader: GODRAY_VERTEX,
    fragmentShader: GODRAY_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const rayRandom = mulberry32(8181);
  const godRays: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i += 1) {
    const width = 2.2 + rayRandom() * 3.2;
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(width, 18, 1, 1), godRayMaterial);
    ray.position.set(-21 + i * 4.6 + (rayRandom() - 0.5) * 1.6, -4.2, 28 + rayRandom() * 19);
    ray.rotation.z = -0.34 + rayRandom() * 0.16;
    ray.rotation.y = (rayRandom() - 0.5) * 0.22;
    ray.userData.baseZ = ray.rotation.z;
    ray.renderOrder = 3;
    ray.frustumCulled = false;
    godRays.push(ray);
    group.add(ray);
  }

  // --- Plankton and bubbles ---------------------------------------------
  const plankton = createDriftParticles({
    origin: new THREE.Vector3(0, -4.3, 34),
    area: new THREE.Vector3(44, 7.5, 28),
    count: quality === 'ultra' ? 560 : 340,
    size: 3.4,
    color: 0x9ff5e8,
    rise: 0.018,
    speed: 0.42,
    intensity: 0,
    seed: 501,
  });
  const bubbles = createBubbles({
    origin: new THREE.Vector3(0, -4.6, 34),
    area: new THREE.Vector3(30, 8.0, 22),
    count: quality === 'ultra' ? 130 : 78,
    size: 14,
    color: 0xaaf5ff,
    intensity: 0,
    seed: 509,
  });
  group.add(plankton.points, bubbles.points);

  const reefLight = new THREE.PointLight(0x86e8e0, 0, 46, 2);
  reefLight.position.set(-2, -2.2, 34);
  group.add(reefLight);

  return {
    group,
    update: (elapsed: number, mix: number) => {
      group.visible = mix > 0.004;
      if (!group.visible) return;

      causticsMap.offset.set(elapsed * 0.012, elapsed * 0.007);
      seabedMaterial.emissiveIntensity = 0.15 + mix * 0.85;
      kelpTime.value = elapsed;

      godRayMaterial.uniforms.uTime.value = elapsed;
      godRayMaterial.uniforms.uIntensity.value = mix * 0.58;
      plankton.material.uniforms.uTime.value = elapsed;
      plankton.setIntensity(mix * 0.78);
      bubbles.material.uniforms.uTime.value = elapsed;
      bubbles.setIntensity(mix * 0.7);
      reefLight.intensity = mix * 1.85;

      // Calm, barely perceptible shimmer of the light shafts.
      godRays.forEach((ray, index) => {
        ray.rotation.z =
          (ray.userData.baseZ as number) + Math.sin(elapsed * 0.22 + index * 1.7) * 0.012;
      });
    },
  };
}
