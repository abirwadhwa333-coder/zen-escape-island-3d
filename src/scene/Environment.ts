import * as THREE from 'three';
import { SKY_FRAGMENT, SKY_VERTEX } from '../shaders/sky';
import { clamp, lerp } from '../utils/noise';
import type { QualityPreset } from '../types';

interface PaletteKey {
  t: number;
  top: number;
  horizon: number;
  bottom: number;
  sunColor: number;
  cloud: number;
  fog: number;
  waterDeep: number;
  waterShallow: number;
  foam: number;
  hemiSky: number;
  hemiGround: number;
  sunElevation: number;
  sunAzimuth: number;
  sunIntensity: number;
  hemiIntensity: number;
  ambientIntensity: number;
  fogDensity: number;
  exposure: number;
  bloom: number;
  bloomThreshold: number;
  lantern: number;
  stars: number;
  firefly: number;
  night: number;
  waveScale: number;
}

export interface TimePalette {
  top: THREE.Color;
  horizon: THREE.Color;
  bottom: THREE.Color;
  sunColor: THREE.Color;
  cloud: THREE.Color;
  fog: THREE.Color;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  foam: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  sunElevation: number;
  sunAzimuth: number;
  sunIntensity: number;
  hemiIntensity: number;
  ambientIntensity: number;
  fogDensity: number;
  exposure: number;
  bloom: number;
  bloomThreshold: number;
  lantern: number;
  stars: number;
  firefly: number;
  night: number;
  waveScale: number;
}

const PALETTE_KEYS: PaletteKey[] = [
  {
    t: 0,
    top: 0x35689e,
    horizon: 0xff9f70,
    bottom: 0x1d2c44,
    sunColor: 0xffbd84,
    cloud: 0xffd2ae,
    fog: 0xf2bd96,
    waterDeep: 0x062c4a,
    waterShallow: 0x269694,
    foam: 0xf5efe5,
    hemiSky: 0xb4d0fb,
    hemiGround: 0x534738,
    sunElevation: 7,
    sunAzimuth: -108,
    sunIntensity: 2.35,
    hemiIntensity: 0.72,
    ambientIntensity: 0.16,
    fogDensity: 0.0016,
    exposure: 1.02,
    bloom: 0.27,
    bloomThreshold: 0.89,
    lantern: 0.36,
    stars: 0.03,
    firefly: 0,
    night: 0,
    waveScale: 1.0,
  },
  {
    t: 0.35,
    top: 0x2d659f,
    horizon: 0xffb576,
    bottom: 0x2d4257,
    sunColor: 0xffd0a0,
    cloud: 0xffe0bd,
    fog: 0xe4c19c,
    waterDeep: 0x05294a,
    waterShallow: 0x279997,
    foam: 0xf6efe1,
    hemiSky: 0xb9d7ff,
    hemiGround: 0x63523e,
    sunElevation: 13,
    sunAzimuth: -116,
    sunIntensity: 3.15,
    hemiIntensity: 0.78,
    ambientIntensity: 0.17,
    fogDensity: 0.0013,
    exposure: 1.04,
    bloom: 0.28,
    bloomThreshold: 0.9,
    lantern: 0.52,
    stars: 0,
    firefly: 0,
    night: 0.04,
    waveScale: 1.0,
  },
  {
    t: 0.68,
    top: 0x172348,
    horizon: 0xe67562,
    bottom: 0x101528,
    sunColor: 0xff8d5e,
    cloud: 0xc47b80,
    fog: 0x765a76,
    waterDeep: 0x071c33,
    waterShallow: 0x1a6470,
    foam: 0xf0d5c8,
    hemiSky: 0x5a69a4,
    hemiGround: 0x2b2636,
    sunElevation: -2,
    sunAzimuth: -128,
    sunIntensity: 0.8,
    hemiIntensity: 0.5,
    ambientIntensity: 0.16,
    fogDensity: 0.0019,
    exposure: 0.98,
    bloom: 0.6,
    bloomThreshold: 0.78,
    lantern: 1.0,
    stars: 0.58,
    firefly: 0.84,
    night: 0.68,
    waveScale: 0.85,
  },
  {
    t: 1,
    top: 0x040817,
    horizon: 0x132144,
    bottom: 0x02040c,
    sunColor: 0x9bb6ff,
    cloud: 0x26324f,
    fog: 0x081124,
    waterDeep: 0x031428,
    waterShallow: 0x0c2b3d,
    foam: 0x97b7cb,
    hemiSky: 0x24345e,
    hemiGround: 0x0c1320,
    sunElevation: -27,
    sunAzimuth: -142,
    sunIntensity: 0.36,
    hemiIntensity: 0.3,
    ambientIntensity: 0.1,
    fogDensity: 0.0023,
    exposure: 0.92,
    bloom: 0.76,
    bloomThreshold: 0.7,
    lantern: 1.0,
    stars: 1.0,
    firefly: 1.0,
    night: 1.0,
    waveScale: 0.72,
  },
];

const UNDERWATER_FOG = new THREE.Color(0x0a4a5e);
const UNDERWATER_HEMI_SKY = new THREE.Color(0x2a8a9a);
const UNDERWATER_HEMI_GROUND = new THREE.Color(0x0a2a3a);
const MOON_DIRECTION = new THREE.Vector3(-0.35, 0.75, -0.55).normalize();

function resolvePalette(t: number): TimePalette {
  const value = clamp(t, 0, 1);
  let a = PALETTE_KEYS[0];
  let b = PALETTE_KEYS[PALETTE_KEYS.length - 1];
  for (let i = 0; i < PALETTE_KEYS.length - 1; i += 1) {
    if (value >= PALETTE_KEYS[i].t && value <= PALETTE_KEYS[i + 1].t) {
      a = PALETTE_KEYS[i];
      b = PALETTE_KEYS[i + 1];
      break;
    }
  }
  const span = b.t - a.t || 1;
  const k = clamp((value - a.t) / span, 0, 1);
  const mix = (x: number, y: number) => lerp(x, y, k);
  const color = (x: number, y: number) => new THREE.Color(x).lerp(new THREE.Color(y), k);

  return {
    top: color(a.top, b.top),
    horizon: color(a.horizon, b.horizon),
    bottom: color(a.bottom, b.bottom),
    sunColor: color(a.sunColor, b.sunColor),
    cloud: color(a.cloud, b.cloud),
    fog: color(a.fog, b.fog),
    waterDeep: color(a.waterDeep, b.waterDeep),
    waterShallow: color(a.waterShallow, b.waterShallow),
    foam: color(a.foam, b.foam),
    hemiSky: color(a.hemiSky, b.hemiSky),
    hemiGround: color(a.hemiGround, b.hemiGround),
    sunElevation: mix(a.sunElevation, b.sunElevation),
    sunAzimuth: mix(a.sunAzimuth, b.sunAzimuth),
    sunIntensity: mix(a.sunIntensity, b.sunIntensity),
    hemiIntensity: mix(a.hemiIntensity, b.hemiIntensity),
    ambientIntensity: mix(a.ambientIntensity, b.ambientIntensity),
    fogDensity: mix(a.fogDensity, b.fogDensity),
    exposure: mix(a.exposure, b.exposure),
    bloom: mix(a.bloom, b.bloom),
    bloomThreshold: mix(a.bloomThreshold, b.bloomThreshold),
    lantern: mix(a.lantern, b.lantern),
    stars: mix(a.stars, b.stars),
    firefly: mix(a.firefly, b.firefly),
    night: mix(a.night, b.night),
    waveScale: mix(a.waveScale, b.waveScale),
  };
}

export class Environment {
  readonly scene: THREE.Scene;
  readonly sky: THREE.Mesh;
  readonly skyMaterial: THREE.ShaderMaterial;
  readonly sunLight: THREE.DirectionalLight;
  readonly bounceLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly ambientLight: THREE.AmbientLight;
  readonly sunDirection = new THREE.Vector3();
  readonly effectiveFogColor = new THREE.Color();
  readonly effectiveSunColor = new THREE.Color();
  readonly background = new THREE.Color();

  palette: TimePalette;
  timeOfDay = 0.35;
  underwaterMix = 0;
  effectiveFogDensity = 0.0014;
  effectiveWaveScale = 1;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly envScene: THREE.Scene;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private envRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private dirty = true;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    this.renderer = renderer;

    const skyGeometry = new THREE.SphereGeometry(260, 48, 24);
    this.skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color() },
        uHorizonColor: { value: new THREE.Color() },
        uBottomColor: { value: new THREE.Color() },
        uSunColor: { value: new THREE.Color() },
        uCloudColor: { value: new THREE.Color() },
        uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
        uStarIntensity: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });

    this.sky = new THREE.Mesh(skyGeometry, this.skyMaterial);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);

    this.sunLight = new THREE.DirectionalLight(0xffd29a, 3);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -46;
    this.sunLight.shadow.camera.right = 46;
    this.sunLight.shadow.camera.top = 46;
    this.sunLight.shadow.camera.bottom = -46;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 180;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);
    this.sunLight.target.position.set(0, 3, 0);

    // Cool sky-bounce fill from the opposite side keeps shaded faces readable
    // without flattening the warm key light.
    this.bounceLight = new THREE.DirectionalLight(0x9cc6ff, 0.52);
    this.bounceLight.position.set(-42, 28, 38);
    this.bounceLight.target.position.set(0, 3, 0);
    scene.add(this.bounceLight);
    scene.add(this.bounceLight.target);

    this.hemiLight = new THREE.HemisphereLight(0xcfe4ff, 0x7a6248, 0.92);
    scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.24);
    scene.add(this.ambientLight);

    this.scene.fog = new THREE.FogExp2(0xffd7a8, 0.0014);
    this.palette = resolvePalette(this.timeOfDay);

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    const envSphere = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), this.skyMaterial);
    envSphere.frustumCulled = false;
    this.envScene.add(envSphere);

    this.apply();
    this.scheduleEnvironmentRefresh(0);
  }

  setTimeOfDay(t: number): void {
    this.timeOfDay = clamp(t, 0, 1);
    this.palette = resolvePalette(this.timeOfDay);
    this.dirty = true;
    this.apply();
    this.scheduleEnvironmentRefresh(180);
  }

  setUnderwaterMix(mix: number): void {
    this.underwaterMix = clamp(mix, 0, 1);
    this.dirty = true;
    this.apply();
  }

  setQuality(quality: QualityPreset): void {
    const size = quality === 'ultra' ? 4096 : 2048;
    if (this.sunLight.shadow.mapSize.x !== size) {
      this.sunLight.shadow.mapSize.set(size, size);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  update(elapsed: number, camera: THREE.Camera): void {
    this.sky.position.copy(camera.position);
    this.skyMaterial.uniforms.uTime.value = elapsed;
    if (this.dirty) {
      this.dirty = false;
      this.apply();
    }
  }

  private apply(): void {
    const palette = this.palette;
    const mix = this.underwaterMix;
    const u = this.skyMaterial.uniforms;

    u.uTopColor.value.copy(palette.top);
    u.uHorizonColor.value.copy(palette.horizon);
    u.uBottomColor.value.copy(palette.bottom);
    u.uSunColor.value.copy(palette.sunColor);
    u.uCloudColor.value.copy(palette.cloud);
    u.uStarIntensity.value = palette.stars;

    const elevation = THREE.MathUtils.degToRad(palette.sunElevation);
    const azimuth = THREE.MathUtils.degToRad(palette.sunAzimuth);
    this.sunDirection.set(
      Math.cos(elevation) * Math.sin(azimuth),
      Math.sin(elevation),
      Math.cos(elevation) * Math.cos(azimuth),
    );
    u.uSunDirection.value.copy(this.sunDirection);

    const lightDirection =
      this.sunDirection.y > 0.02 ? this.sunDirection : MOON_DIRECTION;
    this.sunLight.position.copy(lightDirection).multiplyScalar(95);
    this.effectiveSunColor.copy(palette.sunColor);
    this.sunLight.color.copy(this.effectiveSunColor);
    this.sunLight.intensity = palette.sunIntensity * (1 - mix * 0.68);

    this.hemiLight.color.copy(palette.hemiSky).lerp(UNDERWATER_HEMI_SKY, mix);
    this.hemiLight.groundColor.copy(palette.hemiGround).lerp(UNDERWATER_HEMI_GROUND, mix);
    this.hemiLight.intensity = lerp(palette.hemiIntensity, 0.72, mix);
    this.ambientLight.intensity = lerp(palette.ambientIntensity, 0.16, mix);

    this.bounceLight.color.copy(palette.hemiSky).lerp(UNDERWATER_HEMI_SKY, mix);
    this.bounceLight.intensity = lerp(0.34 + palette.hemiIntensity * 0.24, 0.2, mix);

    const fog = this.scene.fog as THREE.FogExp2;
    this.effectiveFogColor.copy(palette.fog).lerp(UNDERWATER_FOG, mix);
    this.effectiveFogDensity = lerp(palette.fogDensity, 0.034, mix);
    fog.color.copy(this.effectiveFogColor);
    fog.density = this.effectiveFogDensity;
    this.effectiveWaveScale = palette.waveScale;

    this.background.copy(palette.bottom).lerp(UNDERWATER_FOG, mix);
    this.scene.background = this.background;

    this.renderer.toneMappingExposure = lerp(palette.exposure, palette.exposure * 0.82, mix);
  }

  private scheduleEnvironmentRefresh(delay: number): void {
    if (this.envRefreshTimer) clearTimeout(this.envRefreshTimer);
    this.envRefreshTimer = setTimeout(() => {
      this.envRefreshTimer = null;
      this.refreshEnvironment();
    }, delay);
  }

  private refreshEnvironment(): void {
    const previous = this.envTarget;
    const target = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100);
    this.envTarget = target;
    this.scene.environment = target.texture;
    this.scene.environmentIntensity = 0.58;
    previous?.dispose();
  }

  dispose(): void {
    if (this.envRefreshTimer) clearTimeout(this.envRefreshTimer);
    this.envTarget?.dispose();
    this.pmrem.dispose();
    this.sky.geometry.dispose();
    this.skyMaterial.dispose();
    this.hemiLight.dispose();
    this.ambientLight.dispose();
    this.sunLight.dispose();
    this.bounceLight.dispose();
  }
}
