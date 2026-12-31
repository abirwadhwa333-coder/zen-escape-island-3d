import * as THREE from 'three';
import {
  LAGOON_FRAGMENT,
  LAGOON_VERTEX,
  OCEAN_FRAGMENT,
  OCEAN_VERTEX,
} from '../shaders/water';
import type { QualityPreset } from '../types';
import type { Environment } from './Environment';
import { LAGOON } from '../utils/terrain';

export class WaterSystem {
  readonly group = new THREE.Group();
  readonly oceanMaterial: THREE.ShaderMaterial;
  readonly lagoonMaterial: THREE.ShaderMaterial;
  readonly ocean: THREE.Mesh;
  readonly lagoon: THREE.Mesh;

  constructor(scene: THREE.Scene, quality: QualityPreset) {
    this.group.name = 'water';

    const segments = quality === 'ultra' ? 200 : 140;
    const oceanGeometry = new THREE.PlaneGeometry(560, 560, segments, segments);
    oceanGeometry.rotateX(-Math.PI / 2);

    const ripples = new THREE.TextureLoader().load('/maps/water.jpg');
    ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
    this.oceanMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uRipples: { value: ripples },
        uTime: { value: 0 },
        uWaveScale: { value: 1 },
        uSunDirection: { value: new THREE.Vector3(0.3, 0.4, -0.6).normalize() },
        uSunColor: { value: new THREE.Color(0xffd29a) },
        uDeepColor: { value: new THREE.Color(0x0a5570) },
        uShallowColor: { value: new THREE.Color(0x35b5a8) },
        uHorizonColor: { value: new THREE.Color(0xffc27a) },
        uTopColor: { value: new THREE.Color(0x3d78b8) },
        uFoamColor: { value: new THREE.Color(0xfff4e4) },
        uFogColor: { value: new THREE.Color(0xffd7a8) },
        uFogDensity: { value: 0.0014 },
        uCameraPos: { value: new THREE.Vector3() },
      },
      vertexShader: OCEAN_VERTEX,
      fragmentShader: OCEAN_FRAGMENT,
      side: THREE.DoubleSide,
    });

    this.ocean = new THREE.Mesh(oceanGeometry, this.oceanMaterial);
    this.ocean.position.y = 0;
    this.ocean.renderOrder = 0;
    this.ocean.frustumCulled = false;
    this.group.add(this.ocean);

    const lagoonGeometry = new THREE.CircleGeometry(LAGOON.radius, 96);
    lagoonGeometry.rotateX(-Math.PI / 2);

    this.lagoonMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDirection: { value: new THREE.Vector3(0.3, 0.4, -0.6).normalize() },
        uSunColor: { value: new THREE.Color(0xffd29a) },
        uDeepColor: { value: new THREE.Color(0x0a5570) },
        uShallowColor: { value: new THREE.Color(0x35b5a8) },
        uHorizonColor: { value: new THREE.Color(0xffc27a) },
        uTopColor: { value: new THREE.Color(0x3d78b8) },
        uCameraPos: { value: new THREE.Vector3() },
      },
      vertexShader: LAGOON_VERTEX,
      fragmentShader: LAGOON_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.lagoon = new THREE.Mesh(lagoonGeometry, this.lagoonMaterial);
    this.lagoon.position.set(LAGOON.x, LAGOON.waterY, LAGOON.z);
    this.lagoon.renderOrder = 2;
    this.group.add(this.lagoon);

    scene.add(this.group);
  }

  update(elapsed: number, camera: THREE.Camera, environment: Environment): void {
    const ocean = this.oceanMaterial.uniforms;
    ocean.uTime.value = elapsed;
    ocean.uWaveScale.value = environment.effectiveWaveScale * (1 - environment.underwaterMix * 0.25);
    ocean.uSunDirection.value.copy(environment.sunDirection);
    ocean.uSunColor.value.copy(environment.effectiveSunColor);
    ocean.uDeepColor.value.copy(environment.palette.waterDeep);
    ocean.uShallowColor.value.copy(environment.palette.waterShallow);
    ocean.uHorizonColor.value.copy(environment.palette.horizon);
    ocean.uTopColor.value.copy(environment.palette.top);
    ocean.uFoamColor.value.copy(environment.palette.foam);
    ocean.uFogColor.value.copy(environment.effectiveFogColor);
    ocean.uFogDensity.value = environment.effectiveFogDensity;
    ocean.uCameraPos.value.copy(camera.position);

    const lagoon = this.lagoonMaterial.uniforms;
    lagoon.uTime.value = elapsed;
    lagoon.uSunDirection.value.copy(environment.sunDirection);
    lagoon.uSunColor.value.copy(environment.effectiveSunColor);
    lagoon.uDeepColor.value.copy(environment.palette.waterDeep);
    lagoon.uShallowColor.value.copy(environment.palette.waterShallow);
    lagoon.uHorizonColor.value.copy(environment.palette.horizon);
    lagoon.uTopColor.value.copy(environment.palette.top);
    lagoon.uCameraPos.value.copy(camera.position);
  }
}
