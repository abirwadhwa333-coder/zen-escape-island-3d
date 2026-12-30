import * as THREE from 'three';
import type { ProceduralTextures } from './proceduralTextures';

function rep(texture: THREE.Texture, x: number, y: number): THREE.Texture {
  const clone = texture.clone();
  clone.repeat.set(x, y);
  clone.needsUpdate = true;
  return clone;
}

export interface MaterialSet {
  rock: THREE.MeshStandardMaterial;
  mossRock: THREE.MeshStandardMaterial;
  darkRock: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  teak: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  bamboo: THREE.MeshStandardMaterial;
  bambooGreen: THREE.MeshStandardMaterial;
  marble: THREE.MeshPhysicalMaterial;
  walnut: THREE.MeshPhysicalMaterial;
  fabric: THREE.MeshStandardMaterial;
  linen: THREE.MeshStandardMaterial;
  rug: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  leafDark: THREE.MeshStandardMaterial;
  leafCard: THREE.MeshStandardMaterial;
  palmLeaf: THREE.MeshStandardMaterial;
  moss: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
  redLacquer: THREE.MeshStandardMaterial;
  cushion: THREE.MeshStandardMaterial;
  chessLight: THREE.MeshPhysicalMaterial;
  chessDark: THREE.MeshPhysicalMaterial;
  boardLight: THREE.MeshPhysicalMaterial;
  boardDark: THREE.MeshPhysicalMaterial;
  tableBlue: THREE.MeshStandardMaterial;
  net: THREE.MeshStandardMaterial;
  rubberRed: THREE.MeshStandardMaterial;
  rubberBlack: THREE.MeshStandardMaterial;
  ball: THREE.MeshStandardMaterial;
  buddhaStone: THREE.MeshStandardMaterial;
  boatWood: THREE.MeshStandardMaterial;
  rope: THREE.MeshStandardMaterial;
  curtain: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  grassBlade: THREE.MeshStandardMaterial;
  flowerPink: THREE.MeshStandardMaterial;
  flowerYellow: THREE.MeshStandardMaterial;
  lotusGreen: THREE.MeshStandardMaterial;
  lotusPetal: THREE.MeshStandardMaterial;
  laptopGlow: THREE.MeshStandardMaterial;
}

export function createMaterials(textures: ProceduralTextures): MaterialSet {
  const rockMap = rep(textures.rock, 2, 2);
  const rockNormal = rep(textures.rockNormal, 2, 2);
  const woodMap = rep(textures.wood, 2, 2);
  const woodNormal = rep(textures.woodNormal, 2, 2);
  const bambooMap = rep(textures.bamboo, 1.5, 2);
  const bambooNormal = rep(textures.bambooNormal, 1.5, 2);
  const marbleMap = rep(textures.marble, 2, 2);
  const marbleNormal = rep(textures.marbleNormal, 2, 2);
  const fabricMap = rep(textures.fabric, 2, 2);
  const fabricNormal = rep(textures.fabricNormal, 2, 2);

  const rock = new THREE.MeshStandardMaterial({
    color: 0xb9b1a2,
    map: rockMap,
    normalMap: rockNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.92,
    metalness: 0.02,
  });

  const mossRock = new THREE.MeshStandardMaterial({
    color: 0x9aa886,
    map: rockMap,
    normalMap: rockNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.96,
  });

  const darkRock = new THREE.MeshStandardMaterial({
    color: 0x777268,
    map: rockMap,
    normalMap: rockNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.95,
  });

  const wood = new THREE.MeshStandardMaterial({
    color: 0xc18a5a,
    map: woodMap,
    normalMap: woodNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.72,
  });

  const teak = new THREE.MeshStandardMaterial({
    color: 0xa06b42,
    map: woodMap,
    normalMap: woodNormal,
    roughness: 0.68,
  });

  const darkWood = new THREE.MeshStandardMaterial({
    color: 0x63412a,
    map: woodMap,
    normalMap: woodNormal,
    roughness: 0.66,
  });

  const bamboo = new THREE.MeshStandardMaterial({
    color: 0xcfc985,
    map: bambooMap,
    normalMap: bambooNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.6,
  });

  const bambooGreen = new THREE.MeshStandardMaterial({
    color: 0x88a559,
    map: bambooMap,
    normalMap: bambooNormal,
    roughness: 0.64,
  });

  const marble = new THREE.MeshPhysicalMaterial({
    color: 0xf2eee4,
    map: marbleMap,
    normalMap: marbleNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.26,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  });

  const walnut = new THREE.MeshPhysicalMaterial({
    color: 0x6b4028,
    map: woodMap,
    normalMap: woodNormal,
    roughness: 0.34,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
  });

  const fabric = new THREE.MeshStandardMaterial({
    color: 0xf1e3ca,
    map: fabricMap,
    normalMap: fabricNormal,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  const linen = new THREE.MeshStandardMaterial({
    color: 0xead6b2,
    map: fabricMap,
    normalMap: fabricNormal,
    roughness: 0.96,
    side: THREE.DoubleSide,
  });

  const rug = new THREE.MeshStandardMaterial({
    color: 0xb96552,
    map: fabricMap,
    normalMap: fabricNormal,
    roughness: 0.98,
    side: THREE.DoubleSide,
  });

  const thatch = new THREE.MeshStandardMaterial({
    color: 0x9d7d4d,
    map: fabricMap,
    normalMap: fabricNormal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.97,
    side: THREE.DoubleSide,
  });

  const leaf = new THREE.MeshStandardMaterial({
    color: 0x4a8142,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });

  const leafDark = new THREE.MeshStandardMaterial({
    color: 0x2d5f35,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });

  const leafCard = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.leafSpray,
    alphaTest: 0.38,
    roughness: 0.8,
    metalness: 0.0,
    side: THREE.DoubleSide,
    vertexColors: true,
  });

  const palmLeaf = new THREE.MeshStandardMaterial({
    color: 0x578e3e,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  const moss = new THREE.MeshStandardMaterial({
    color: 0x647f45,
    roughness: 0.98,
  });

  const terracotta = new THREE.MeshStandardMaterial({
    color: 0xb86d4b,
    map: rockMap,
    normalMap: rockNormal,
    roughness: 0.87,
  });

  const gold = new THREE.MeshStandardMaterial({
    color: 0xd9aa55,
    roughness: 0.3,
    metalness: 0.8,
  });

  const lanternGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4b2,
    emissive: 0xffb15a,
    emissiveIntensity: 1.2,
    roughness: 0.52,
  });

  const white = new THREE.MeshStandardMaterial({
    color: 0xf6f1e6,
    roughness: 0.8,
  });

  const black = new THREE.MeshStandardMaterial({
    color: 0x1b1b1b,
    roughness: 0.72,
  });

  const redLacquer = new THREE.MeshStandardMaterial({
    color: 0xb63a2c,
    map: woodMap,
    normalMap: woodNormal,
    roughness: 0.42,
  });

  const cushion = new THREE.MeshStandardMaterial({
    color: 0x8d5d6c,
    map: fabricMap,
    normalMap: fabricNormal,
    roughness: 0.96,
  });

  const chessLight = new THREE.MeshPhysicalMaterial({
    color: 0xe4c696,
    map: woodMap,
    normalMap: woodNormal,
    roughness: 0.38,
    clearcoat: 0.38,
    clearcoatRoughness: 0.34,
  });

  const chessDark = new THREE.MeshPhysicalMaterial({
    color: 0x4e2d1b,
    map: woodMap,
    normalMap: woodNormal,
    roughness: 0.34,
    clearcoat: 0.48,
    clearcoatRoughness: 0.32,
  });

  const boardLight = new THREE.MeshPhysicalMaterial({
    color: 0xece4d4,
    map: marbleMap,
    normalMap: marbleNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.22,
    clearcoat: 0.6,
    clearcoatRoughness: 0.18,
  });

  const boardDark = new THREE.MeshPhysicalMaterial({
    color: 0x52321f,
    map: woodMap,
    normalMap: woodNormal,
    roughness: 0.3,
    clearcoat: 0.45,
    clearcoatRoughness: 0.26,
  });

  const tableBlue = new THREE.MeshStandardMaterial({
    color: 0x1f6a78,
    roughness: 0.52,
    metalness: 0.04,
  });

  const net = new THREE.MeshStandardMaterial({
    color: 0xf2f1e8,
    roughness: 0.82,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
  });

  const rubberRed = new THREE.MeshStandardMaterial({
    color: 0xc73b2c,
    roughness: 0.86,
  });

  const rubberBlack = new THREE.MeshStandardMaterial({
    color: 0x1a1a1a,
    roughness: 0.88,
  });

  const ball = new THREE.MeshStandardMaterial({
    color: 0xfff3dd,
    emissive: 0xffd7a0,
    emissiveIntensity: 0.16,
    roughness: 0.42,
  });

  const buddhaStone = new THREE.MeshStandardMaterial({
    color: 0xb8b3a0,
    map: rockMap,
    normalMap: rockNormal,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughness: 0.94,
  });

  const boatWood = new THREE.MeshStandardMaterial({
    color: 0x8f5f3c,
    map: woodMap,
    normalMap: woodNormal,
    roughness: 0.7,
  });

  const rope = new THREE.MeshStandardMaterial({
    color: 0xc8b184,
    roughness: 0.98,
  });

  const curtain = new THREE.MeshStandardMaterial({
    color: 0xfff3dd,
    map: fabricMap,
    normalMap: fabricNormal,
    roughness: 0.94,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const glass = new THREE.MeshStandardMaterial({
    color: 0xbfe8ff,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const grassBlade = new THREE.MeshStandardMaterial({
    color: 0x5f8f43,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });

  const flowerPink = new THREE.MeshStandardMaterial({
    color: 0xf3a7b8,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  const flowerYellow = new THREE.MeshStandardMaterial({
    color: 0xf4ce62,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  const lotusGreen = new THREE.MeshStandardMaterial({
    color: 0x5b8d4e,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const lotusPetal = new THREE.MeshStandardMaterial({
    color: 0xffd3de,
    emissive: 0xff8a9f,
    emissiveIntensity: 0.08,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });

  const laptopGlow = new THREE.MeshStandardMaterial({
    color: 0x9fe8ff,
    emissive: 0x4fc7e8,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });

  return {
    rock,
    mossRock,
    darkRock,
    wood,
    teak,
    darkWood,
    bamboo,
    bambooGreen,
    marble,
    walnut,
    fabric,
    linen,
    rug,
    thatch,
    leaf,
    leafDark,
    leafCard,
    palmLeaf,
    moss,
    terracotta,
    gold,
    lanternGlow,
    white,
    black,
    redLacquer,
    cushion,
    chessLight,
    chessDark,
    boardLight,
    boardDark,
    tableBlue,
    net,
    rubberRed,
    rubberBlack,
    ball,
    buddhaStone,
    boatWood,
    rope,
    curtain,
    glass,
    grassBlade,
    flowerPink,
    flowerYellow,
    lotusGreen,
    lotusPetal,
    laptopGlow,
  };
}
