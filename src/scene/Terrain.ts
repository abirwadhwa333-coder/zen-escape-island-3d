import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import type { ProceduralTextures } from '../utils/proceduralTextures';
import type { QualityPreset } from '../types';
import { clamp, fbm2D, mulberry32, smoothstep } from '../utils/noise';
import {
  BUDDHA,
  CHESS,
  FIREPIT,
  isInsideLagoon,
  LAGOON,
  TENNIS,
  TREEHOUSE,
  terrainHeight,
} from '../utils/terrain';
import { createRockGeometry } from '../utils/geometry';
import {
  createLeafCardCloud,
  createBambooCluster,
  createBroadleafTree,
  createBush,
  createPalmTree,
  type PalmTree,
} from '../utils/vegetation';

export const HAMMOCK_PALMS = [
  { x: -21.2, z: 1.0, height: 7.6, lean: 0.95, leanDirection: 1, seed: 41 },
  { x: -16.8, z: 4.0, height: 7.3, lean: 0.95, leanDirection: -1, seed: 42 },
];

interface ReservedZone {
  x: number;
  z: number;
  radius: number;
}

const RESERVED: ReservedZone[] = [
  { x: CHESS.x, z: CHESS.z, radius: 5.2 },
  { x: TENNIS.x, z: TENNIS.z, radius: 5.2 },
  { x: TREEHOUSE.x, z: TREEHOUSE.z, radius: 5.4 },
  { x: BUDDHA.x, z: BUDDHA.z, radius: 4.3 },
  { x: FIREPIT.x, z: FIREPIT.z, radius: 3.1 },
  { x: LAGOON.x, z: LAGOON.z, radius: LAGOON.radius + 0.55 },
  { x: 0, z: 22.2, radius: 2.8 },
  { x: 0, z: 15, radius: 1.8 },
  { x: 0, z: 9, radius: 1.8 },
];

const PATHS: Array<[number, number, number, number]> = [
  [0, 22, 0, 9],
  [0, 9, 8.5, 5],
  [0, 9, -11.5, 10],
  [0, 9, 14.5, -12.5],
  [0, 15, -7, -6],
];

function distanceToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

function isReserved(x: number, z: number, padding = 0): boolean {
  for (const zone of RESERVED) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  for (const [ax, az, bx, bz] of PATHS) {
    if (distanceToSegment(x, z, ax, az, bx, bz) < 1.15 + padding) return true;
  }
  return false;
}

function mixColor(a: THREE.Color, b: THREE.Color, t: number): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k];
}

export interface Terrain {
  group: THREE.Group;
  palms: PalmTree[];
  update: (elapsed: number) => void;
}

export function createTerrain(
  materials: MaterialSet,
  textures: ProceduralTextures,
  quality: QualityPreset,
): Terrain {
  const group = new THREE.Group();
  group.name = 'terrain';
  const segments = quality === 'ultra' ? 184 : 144;
  const geometry = new THREE.PlaneGeometry(116, 116, segments, segments);
  geometry.rotateX(-Math.PI / 2);

  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, terrainHeight(x, z));
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();

  const normal = geometry.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(position.count * 3);
  const biomes = new Float32Array(position.count * 3);

  const sand = new THREE.Color(0xd8c190);
  const wetSand = new THREE.Color(0x8f9685);
  const seabed = new THREE.Color(0x3e6062);
  const grassTone = new THREE.Color(0x7b9a52);
  const deepGrass = new THREE.Color(0x486e3c);
  const moss = new THREE.Color(0x5c7d45);
  const rock = new THREE.Color(0x8d897d);

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const y = position.getY(i);
    const slope = normal.getY(i);
    const variation = fbm2D(x * 0.16 + 3.1, z * 0.16 + 7.4, 3);

    let color: [number, number, number];
    let grassWeight = 0;
    let rockWeight = 0;
    let wetWeight = 0;

    if (y < -0.15) {
      color = mixColor(wetSand, seabed, Math.min(1, (-y - 0.15) / 7.2));
      wetWeight = 1;
    } else if (y < 1.05) {
      color = mixColor(wetSand, sand, clamp((y + 0.15) / 1.0, 0, 1));
      wetWeight = 1 - smoothstep(0.15, 1.05, y + (variation - 0.5) * 0.35);
    } else if (y < 3.1) {
      const t = clamp((y - 1.05) / 2.05 + (variation - 0.5) * 0.75, 0, 1);
      color = mixColor(sand, grassTone, smoothstep(0.08, 0.88, t));
      grassWeight = smoothstep(0.12, 0.92, t);
    } else {
      color = mixColor(
        grassTone,
        deepGrass,
        clamp((y - 3.1) / 5.5 + (variation - 0.5) * 0.45, 0, 1),
      );
      grassWeight = 1;
    }

    if (Math.hypot(x - TREEHOUSE.x, z - TREEHOUSE.z) < 5.6) {
      color = mixColor(new THREE.Color(color[0], color[1], color[2]), moss, 0.4);
      grassWeight = Math.max(grassWeight, 0.65);
    }

    if (isInsideLagoon(x, z, 0.6)) {
      color = mixColor(seabed, new THREE.Color(0x31575a), 0.4);
      grassWeight = 0;
      wetWeight = 0.72;
    }

    // Exposed rock on steep faces and a little on the highest crags.
    if (slope < 0.86) {
      const t = clamp((0.86 - slope) / 0.3, 0, 1);
      color = mixColor(new THREE.Color(color[0], color[1], color[2]), rock, t * 0.78);
      rockWeight = smoothstep(0.08, 0.9, t);
      grassWeight *= 1 - rockWeight;
      wetWeight *= 1 - rockWeight * 0.5;
    } else if (y > 8.2 && variation > 0.58) {
      rockWeight = smoothstep(0.58, 0.78, variation) * 0.45;
    }

    colors[i * 3] = color[0];
    colors[i * 3 + 1] = color[1];
    colors[i * 3 + 2] = color[2];
    biomes[i * 3] = grassWeight;
    biomes[i * 3 + 1] = rockWeight;
    biomes[i * 3 + 2] = wetWeight;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aBiome', new THREE.BufferAttribute(biomes, 3));

  const detailNormal = textures.detailNormal.clone();
  detailNormal.repeat.set(30, 30);
  detailNormal.needsUpdate = true;
  const roughnessMap = textures.roughness.clone();
  roughnessMap.repeat.set(18, 18);
  roughnessMap.needsUpdate = true;

  // Height, slope and wetness are precomputed per vertex as a biome mask, then
  // blended in world space with the sand, grass and rock textures so cliffs
  // stretch their grain vertically instead of looking painted on.
  const biomeUniforms = {
    uSandMap: { value: textures.sand },
    uGrassMap: { value: textures.grass },
    uRockMap: { value: textures.rock },
  };
  const terrainMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: detailNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap,
    roughness: 0.95,
    metalness: 0.0,
  });
  terrainMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uSandMap = biomeUniforms.uSandMap;
    shader.uniforms.uGrassMap = biomeUniforms.uGrassMap;
    shader.uniforms.uRockMap = biomeUniforms.uRockMap;

    shader.vertexShader =
      /* glsl */ `
        attribute vec3 aBiome;
        varying vec3 vBiome;
        varying vec3 vTerrainWorld;
        varying vec3 vTerrainNormal;
      ` + shader.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `
          #include <begin_vertex>
          vBiome = aBiome;
          vTerrainWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vTerrainNormal = normalize(mat3(modelMatrix) * objectNormal);
        `,
      );

    shader.fragmentShader =
      /* glsl */ `
        uniform sampler2D uSandMap;
        uniform sampler2D uGrassMap;
        uniform sampler2D uRockMap;
        varying vec3 vBiome;
        varying vec3 vTerrainWorld;
        varying vec3 vTerrainNormal;
      ` + shader.fragmentShader.replace(
        '#include <map_fragment>',
        /* glsl */ `
          vec3 terrainWorld = vTerrainWorld;
          vec3 terrainNormal = normalize(vTerrainNormal);
          vec3 sandTex = texture2D(uSandMap, terrainWorld.xz * 0.105).rgb * 1.32;
          vec3 grassTex = texture2D(uGrassMap, terrainWorld.xz * 0.155).rgb * 1.46;
          vec2 rockUv = vec2(
            terrainWorld.x + terrainWorld.y * 0.72,
            terrainWorld.z + terrainWorld.y * 0.52
          );
          vec3 rockTex = texture2D(uRockMap, rockUv * 0.11).rgb * 1.62;

          float grassMask = clamp(vBiome.x, 0.0, 1.0);
          float rockMask = clamp(vBiome.y, 0.0, 1.0);
          float wetMask = clamp(vBiome.z, 0.0, 1.0);
          float steepness = 1.0 - clamp(terrainNormal.y, 0.0, 1.0);
          rockMask = clamp(rockMask + steepness * 0.35, 0.0, 1.0);

          vec3 surface = mix(sandTex, grassTex, grassMask);
          surface = mix(surface, rockTex, rockMask);
          surface *= mix(0.86, 1.08, clamp(vColor.g, 0.0, 1.0));
          surface *= mix(1.0, 0.7, wetMask * (1.0 - rockMask * 0.45));
          diffuseColor.rgb *= surface;
        `,
      );
  };
  terrainMaterial.customProgramCacheKey = () => 'zen-terrain-biome-v1';

  const terrainMesh = new THREE.Mesh(geometry, terrainMaterial);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  const palms: PalmTree[] = [];

  // The two companion palms that carry the hammock.
  for (const palmDef of HAMMOCK_PALMS) {
    const palm = createPalmTree(
      materials,
      palmDef.height,
      palmDef.lean,
      palmDef.seed,
      palmDef.leanDirection,
    );
    palm.group.position.set(palmDef.x, terrainHeight(palmDef.x, palmDef.z) - 0.05, palmDef.z);
    palm.group.rotation.y = palmDef.seed * 0.7;
    group.add(palm.group);
    palms.push(palm);
  }

  const palmPositions: Array<[number, number, number]> = [
    [-24.5, -6.5, 7.2],
    [-25, 9, 6.8],
    [23.5, 11, 7.6],
    [25.5, -2.5, 6.9],
    [-4.5, 19, 7.0],
    [15, 20, 7.4],
    [-18, 18.5, 6.6],
    [21, -20, 7.8],
    [3.5, -22.5, 7.2],
    [27, -10, 7.0],
    [11, 17, 6.7],
    [-26.5, -13, 6.6],
    [19.5, 5.5, 7.0],
    [-23.5, 14, 6.8],
  ];

  palmPositions.forEach(([x, z, height], index) => {
    const y = terrainHeight(x, z);
    if (y < 0.45 || isReserved(x, z, 0.3)) return;
    const seed = 100 + index * 7;
    const direction = index % 2 === 0 ? 1 : -1;
    const palm = createPalmTree(materials, height, 0.55 + (index % 3) * 0.2, seed, direction);
    palm.group.position.set(x, y - 0.05, z);
    palm.group.rotation.y = index * 1.37;
    group.add(palm.group);
    palms.push(palm);
  });

  const treePositions: Array<[number, number, number]> = [
    [20, -21, 1.25],
    [8, -23, 1.1],
    [-2, -25, 1.05],
    [24, -8, 1.0],
    [17, 1, 0.95],
    [-22, -17, 1.1],
    [-5, 16, 0.85],
    [16, 12.5, 0.95],
    [26, 4, 0.9],
    [-9, 5, 0.7],
  ];
  treePositions.forEach(([x, z, scale], index) => {
    const y = terrainHeight(x, z);
    if (y < 1.1 || isReserved(x, z, 0.2)) return;
    const tree = createBroadleafTree(materials, 4.5 + (index % 3), scale, 200 + index);
    tree.position.set(x, y - 0.1, z);
    tree.rotation.y = index * 2.1;
    group.add(tree);
  });

  const bambooPositions: Array<[number, number, number, number]> = [
    [-15.8, -18.4, 1.0, 7.6],
    [-11.4, -20.8, 1.1, 8.4],
    [-7.6, -20.4, 0.95, 7.2],
    [-17.8, -13.6, 1.05, 7.8],
    [-17.0, -8.2, 0.95, 6.8],
    [-5.0, -18.2, 0.9, 7.0],
    [-20.2, -10.4, 1.0, 7.4],
    [-6.0, -16.2, 0.85, 6.6],
    [-19.4, -20.2, 1.05, 8.0],
  ];
  bambooPositions.forEach(([x, z, radius, height], index) => {
    const y = terrainHeight(x, z);
    const cluster = createBambooCluster(materials, 10, radius, height, 300 + index);
    cluster.position.set(x, y - 0.05, z);
    cluster.rotation.y = index * 1.9;
    group.add(cluster);
  });

  // Bushes soften the edges of clearings and terraces.
  const bushRandom = mulberry32(808);
  for (let i = 0; i < 26; i += 1) {
    const angle = bushRandom() * Math.PI * 2;
    const radius = 11 + bushRandom() * 17;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius * 0.84;
    const y = terrainHeight(x, z);
    if (y < 0.9 || isReserved(x, z, 0.5)) continue;
    const bush = createBush(materials, 0.65 + bushRandom() * 0.55, 400 + i);
    bush.position.set(x, y - 0.05, z);
    bush.rotation.y = bushRandom() * Math.PI * 2;
    group.add(bush);
  }

  // Layer the understory along the ridge and the outer beach pockets.
  const scatter = mulberry32(958);
  const sprays: [number, number, number, number][] = [];
  for (let i = 0; i < 320; i++) {
    const x = scatter() * 54 - 27;
    const z = scatter() * 39 - 22;
    const y = terrainHeight(x, z);
    if (y < 1.1 || isReserved(x, z, 0.5) || (z > -5 && Math.abs(x) < 15)) continue;
    const r = 0.6 + scatter() * 1.4;
    sprays.push([x, y + r * 0.35, z, r]);
    if (scatter() < 0.2) {
      const palm = createPalmTree(materials, 5 + scatter() * 8, 1 + scatter() * 2, 780 + i);
      palm.group.position.set(x, y - 0.25, z);
      palm.group.rotation.y = scatter() * 6.28;
      group.add(palm.group);
      palms.push(palm);
    }
  }
  if (sprays.length) group.add(createLeafCardCloud(materials.leafCard, sprays, sprays.length * 26, 384));

  // Boulders scattered along ridges and coves.
  const rockPositions: Array<[number, number, number, number]> = [
    [-17, -4, 1.25, 1.15],
    [22, -3.5, 1.05, 0.9],
    [4.5, -20, 1.45, 1.25],
    [-24.5, 5.5, 1.1, 0.85],
    [15, 18.2, 0.95, 0.75],
    [3.5, -11.8, 0.85, 0.72],
    [-28, -2, 1.35, 1.0],
    [28, -14, 1.3, 1.05],
    [-14, 15, 0.95, 0.8],
    [21, 15, 0.85, 0.7],
  ];
  rockPositions.forEach(([x, z, sx, sy], index) => {
    const y = terrainHeight(x, z);
    if (isReserved(x, z, -1.0)) return;
    const rock = new THREE.Mesh(
      createRockGeometry(1, 2, 500 + index),
      index % 3 === 0 ? materials.mossRock : index % 2 === 0 ? materials.rock : materials.darkRock,
    );
    rock.position.set(x, Math.max(y, 0) + sy * 0.32, z);
    rock.scale.set(sx, sy, sx * (0.8 + (index % 3) * 0.15));
    rock.rotation.set(index * 0.5, index * 1.3, index * 0.21);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  });

  // Wind-swept instanced grass with tapered, curved blades.
  const grassCount = quality === 'ultra' ? 14000 : 7600;
  const grassGeometry = new THREE.PlaneGeometry(0.082, 0.68, 1, 4);
  {
    const bladePosition = grassGeometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bladePosition.count; i += 1) {
      const t = clamp(bladePosition.getY(i) / 0.68 + 0.5, 0, 1);
      bladePosition.setX(i, bladePosition.getX(i) * (1.0 - t * 0.86));
      bladePosition.setZ(i, t * t * 0.095);
      bladePosition.setY(i, bladePosition.getY(i) + 0.34);
    }
    bladePosition.needsUpdate = true;
    grassGeometry.computeVertexNormals();
  }
  grassGeometry.translate(0, 0.0, 0.0);
  const grassMaterial = materials.grassBlade.clone();
  const windUniform = { value: 0 };
  grassMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader =
      `uniform float uWindTime;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        /* glsl */ `
          #include <begin_vertex>
          float windPhase = 0.0;
          #ifdef USE_INSTANCING
            windPhase = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27;
          #endif
          float windBend =
            sin(uWindTime * 1.8 + windPhase) * 0.16 +
            sin(uWindTime * 3.1 + windPhase * 2.1) * 0.05;
          float grassFactor = clamp(position.y / 0.68, 0.0, 1.0);
          transformed.x += windBend * grassFactor;
          transformed.x += sin(uWindTime * 2.4 + windPhase * 1.7) * 0.035 * grassFactor * grassFactor;
        `,
      );
  };
  grassMaterial.customProgramCacheKey = () => 'zen-grass-wind-v3';

  const grass = new THREE.InstancedMesh(grassGeometry, grassMaterial, grassCount);
  grass.castShadow = false;
  grass.receiveShadow = true;
  grass.frustumCulled = false;
  const grassRandom = mulberry32(1771);
  const dummy = new THREE.Object3D();
  const grassColor = new THREE.Color();
  let grassIndex = 0;
  let attempts = 0;
  while (grassIndex < grassCount && attempts < grassCount * 8) {
    attempts += 1;
    const angle = grassRandom() * Math.PI * 2;
    const radius = Math.sqrt(grassRandom()) * 30;
    const x = Math.cos(angle) * radius * 1.08;
    const z = Math.sin(angle) * radius * 0.92;
    const y = terrainHeight(x, z);
    if (y < 1.12 || y > 7.6) continue;
    if (isReserved(x, z, 0.25)) continue;
    if (fbm2D(x * 0.18 + 21, z * 0.18 + 4, 2) < 0.33) continue;

    const scale = 0.5 + grassRandom() * 0.82;
    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.set(0, grassRandom() * Math.PI * 2, 0);
    dummy.scale.set(scale * (0.9 + grassRandom() * 0.35), scale * (0.8 + grassRandom() * 0.45), scale);
    dummy.updateMatrix();
    grass.setMatrixAt(grassIndex, dummy.matrix);
    const tone = grassRandom();
    grassColor.setRGB(0.4 + tone * 0.22, 0.52 + tone * 0.22, 0.3 + tone * 0.15);
    grass.setColorAt(grassIndex, grassColor);
    grassIndex += 1;
  }
  grass.count = grassIndex;
  grass.instanceMatrix.needsUpdate = true;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  group.add(grass);

  // Tiny wildflowers in the clearings.
  const flowerCount = quality === 'ultra' ? 260 : 160;
  const stemGeometry = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 4);
  stemGeometry.translate(0, 0.17, 0);
  const bloomGeometry = new THREE.IcosahedronGeometry(0.085, 0);
  bloomGeometry.scale(1, 0.55, 1);
  const stems = new THREE.InstancedMesh(stemGeometry, materials.leafDark, flowerCount);
  const blooms = new THREE.InstancedMesh(
    bloomGeometry,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
    flowerCount,
  );
  stems.castShadow = false;
  blooms.castShadow = false;
  const flowerRandom = mulberry32(4242);
  const flowerColor = new THREE.Color();
  let flowerIndex = 0;
  attempts = 0;
  while (flowerIndex < flowerCount && attempts < flowerCount * 10) {
    attempts += 1;
    const x = (flowerRandom() - 0.5) * 52;
    const z = (flowerRandom() - 0.5) * 44;
    const y = terrainHeight(x, z);
    if (y < 1.3 || y > 6.5 || isReserved(x, z, 0.1)) continue;
    const scale = 0.75 + flowerRandom() * 0.65;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, flowerRandom() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    stems.setMatrixAt(flowerIndex, dummy.matrix);
    dummy.position.y = y + 0.34 * scale;
    dummy.updateMatrix();
    blooms.setMatrixAt(flowerIndex, dummy.matrix);
    const choice = flowerRandom();
    if (choice < 0.42) flowerColor.setHex(0xf4a8ba);
    else if (choice < 0.8) flowerColor.setHex(0xf6d46b);
    else flowerColor.setHex(0xfff3dd);
    blooms.setColorAt(flowerIndex, flowerColor);
    flowerIndex += 1;
  }
  stems.count = flowerIndex;
  blooms.count = flowerIndex;
  stems.instanceMatrix.needsUpdate = true;
  blooms.instanceMatrix.needsUpdate = true;
  if (blooms.instanceColor) blooms.instanceColor.needsUpdate = true;
  group.add(stems, blooms);

  // Smooth pebbles along the beach and stepping-stone corridors.
  const pebbleCount = quality === 'ultra' ? 520 : 300;
  const pebbleGeometry = new THREE.IcosahedronGeometry(0.16, 0);
  const pebbles = new THREE.InstancedMesh(pebbleGeometry, materials.rock, pebbleCount);
  pebbles.receiveShadow = true;
  const pebbleRandom = mulberry32(9393);
  const pebbleColor = new THREE.Color();
  let pebbleIndex = 0;
  attempts = 0;
  while (pebbleIndex < pebbleCount && attempts < pebbleCount * 8) {
    attempts += 1;
    const angle = pebbleRandom() * Math.PI * 2;
    const radius = 17 + pebbleRandom() * 13;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius * 0.85;
    const y = terrainHeight(x, z);
    if (y < -0.15 || y > 1.3 || isInsideLagoon(x, z, 0.2)) continue;
    const scale = 0.35 + pebbleRandom() * 0.85;
    dummy.position.set(x, Math.max(y, 0.02) + 0.04, z);
    dummy.rotation.set(pebbleRandom() * 2, pebbleRandom() * 6, pebbleRandom() * 2);
    dummy.scale.set(scale, scale * 0.55, scale * (0.7 + pebbleRandom() * 0.6));
    dummy.updateMatrix();
    pebbles.setMatrixAt(pebbleIndex, dummy.matrix);
    const tone = pebbleRandom();
    pebbleColor.setRGB(0.6 + tone * 0.25, 0.58 + tone * 0.22, 0.52 + tone * 0.2);
    pebbles.setColorAt(pebbleIndex, pebbleColor);
    pebbleIndex += 1;
  }
  pebbles.count = pebbleIndex;
  pebbles.instanceMatrix.needsUpdate = true;
  if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
  group.add(pebbles);

  // Scattered blossom leaves and petals.
  const leafCount = quality === 'ultra' ? 620 : 360;
  const fallenLeafGeometry = new THREE.CircleGeometry(0.085, 5);
  fallenLeafGeometry.rotateX(-Math.PI / 2);
  const fallenLeaves = new THREE.InstancedMesh(fallenLeafGeometry, materials.leaf, leafCount);
  const leafRandom = mulberry32(5151);
  const leafColor = new THREE.Color();
  let leafIndex = 0;
  attempts = 0;
  while (leafIndex < leafCount && attempts < leafCount * 8) {
    attempts += 1;
    const x = (leafRandom() - 0.5) * 50;
    const z = (leafRandom() - 0.5) * 44;
    const y = terrainHeight(x, z);
    if (y < 0.8 || y > 11) continue;
    if (isInsideLagoon(x, z, 0.2)) continue;
    dummy.position.set(x, y + 0.035, z);
    dummy.rotation.set(0, leafRandom() * Math.PI * 2, 0);
    const scale = 0.65 + leafRandom() * 0.9;
    dummy.scale.set(scale, 1, scale);
    dummy.updateMatrix();
    fallenLeaves.setMatrixAt(leafIndex, dummy.matrix);
    const pick = leafRandom();
    if (pick < 0.22) leafColor.setHex(0xf3b3c2);
    else if (pick < 0.48) leafColor.setHex(0xd9b356);
    else if (pick < 0.76) leafColor.setHex(0x6f9a4c);
    else leafColor.setHex(0x4a7a3e);
    fallenLeaves.setColorAt(leafIndex, leafColor);
    leafIndex += 1;
  }
  fallenLeaves.count = leafIndex;
  fallenLeaves.instanceMatrix.needsUpdate = true;
  if (fallenLeaves.instanceColor) fallenLeaves.instanceColor.needsUpdate = true;
  group.add(fallenLeaves);

  terrainMesh.receiveShadow = true;

  return {
    group,
    palms,
    update: (elapsed: number) => {
      windUniform.value = elapsed;
      for (const palm of palms) {
        palm.crown.rotation.z = Math.sin(elapsed * 0.85 + palm.seed) * 0.025;
        palm.crown.rotation.x = Math.cos(elapsed * 0.7 + palm.seed * 1.3) * 0.02;
      }
    },
  };
}
