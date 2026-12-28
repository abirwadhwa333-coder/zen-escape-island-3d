import * as THREE from 'three';
import {
  PARTICLE_BUBBLE_FRAGMENT,
  PARTICLE_BUBBLE_VERTEX,
  PARTICLE_DRIFT_FRAGMENT,
  PARTICLE_DRIFT_VERTEX,
  PARTICLE_EMBER_FRAGMENT,
  PARTICLE_EMBER_VERTEX,
  PARTICLE_MIST_FRAGMENT,
  PARTICLE_MIST_VERTEX,
} from '../shaders/particles';
import { mulberry32 } from './noise';

export interface ParticleSystem {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  setIntensity: (value: number) => void;
}

function createSeeds(count: number, seed: number): Float32Array {
  const random = mulberry32(seed);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    seeds[i] = random();
  }
  return seeds;
}

function createPointsGeometry(count: number, seed: number): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(createSeeds(count, seed), 1));
  return geometry;
}

export function createMistParticles(options: {
  origin: THREE.Vector3;
  spread: THREE.Vector3;
  count: number;
  size: number;
  color: number;
  opacity: number;
  seed?: number;
  blending?: THREE.Blending;
}): ParticleSystem {
  const count = options.count;
  const geometry = createPointsGeometry(count, options.seed ?? 11);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOrigin: { value: options.origin.clone() },
      uSpread: { value: options.spread.clone() },
      uSize: { value: options.size },
      uColor: { value: new THREE.Color(options.color) },
      uOpacity: { value: options.opacity },
    },
    vertexShader: PARTICLE_MIST_VERTEX,
    fragmentShader: PARTICLE_MIST_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: options.blending ?? THREE.NormalBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 3;
  return {
    points,
    material,
    setIntensity: (value: number) => {
      material.uniforms.uOpacity.value = value;
    },
  };
}

export function createDriftParticles(options: {
  origin: THREE.Vector3;
  area: THREE.Vector3;
  count: number;
  size: number;
  color: number;
  rise?: number;
  speed?: number;
  intensity?: number;
  seed?: number;
}): ParticleSystem {
  const count = options.count;
  const geometry = createPointsGeometry(count, options.seed ?? 23);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOrigin: { value: options.origin.clone() },
      uArea: { value: options.area.clone() },
      uRise: { value: options.rise ?? 0 },
      uSpeed: { value: options.speed ?? 0.5 },
      uSize: { value: options.size },
      uColor: { value: new THREE.Color(options.color) },
      uIntensity: { value: options.intensity ?? 1 },
    },
    vertexShader: PARTICLE_DRIFT_VERTEX,
    fragmentShader: PARTICLE_DRIFT_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return {
    points,
    material,
    setIntensity: (value: number) => {
      material.uniforms.uIntensity.value = value;
    },
  };
}

export function createBubbles(options: {
  origin: THREE.Vector3;
  area: THREE.Vector3;
  count: number;
  size: number;
  color?: number;
  intensity?: number;
  seed?: number;
}): ParticleSystem {
  const count = options.count;
  const geometry = createPointsGeometry(count, options.seed ?? 37);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOrigin: { value: options.origin.clone() },
      uArea: { value: options.area.clone() },
      uSize: { value: options.size },
      uColor: { value: new THREE.Color(options.color ?? 0xaaf5ff) },
      uIntensity: { value: options.intensity ?? 1 },
    },
    vertexShader: PARTICLE_BUBBLE_VERTEX,
    fragmentShader: PARTICLE_BUBBLE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return {
    points,
    material,
    setIntensity: (value: number) => {
      material.uniforms.uIntensity.value = value;
    },
  };
}

export function createEmbers(options: {
  origin: THREE.Vector3;
  spread: THREE.Vector3;
  count: number;
  size: number;
  color?: number;
  intensity?: number;
  seed?: number;
}): ParticleSystem {
  const count = options.count;
  const geometry = createPointsGeometry(count, options.seed ?? 51);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOrigin: { value: options.origin.clone() },
      uSpread: { value: options.spread.clone() },
      uSize: { value: options.size },
      uColor: { value: new THREE.Color(options.color ?? 0xffa040) },
      uIntensity: { value: options.intensity ?? 1 },
    },
    vertexShader: PARTICLE_EMBER_VERTEX,
    fragmentShader: PARTICLE_EMBER_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return {
    points,
    material,
    setIntensity: (value: number) => {
      material.uniforms.uIntensity.value = value;
    },
  };
}
