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
    top: 0x4f7fb8,
    horizon: 0xffb07a,
    bottom: 0x2a3a55,
    sunColor: 0xffc48a,
    cloud: 0xffd6b0,
    fog: 0xffc9a0,
    waterDeep: 0x0b4f6c,
    waterShallow: 0x2fa7a0,
    foam: 0xfff0dc,
    hemiSky: 0xbfd8ff,
    hemiGround: 0x6b5a4a,
    sunElevation: 8,
    sunAzimuth: -108,
    sunIntensity: 2.2,
    hemiIntensity: 0.85,
    ambientIntensity: 0.22,
    fogDensity: 0.0018,
    exposure: 1.05,
    bloom: 0.34,
    bloomThreshold: 0.84,
    lantern: 0.38,
    stars: 0.03,
    firefly: 0,
    night: 0,
    waveScale: 1.0,
  },
  {
    t: 0.35,
    top: 0x3d78b8,
    horizon: 0xffc27a,
    bottom: 0x4a5a6a,
    sunColor: 0xffd29a,
    cloud: 0xffe0b8,
    fog: 0xffd7a8,
    waterDeep: 0x0a5570,
    waterShallow: 0x35b5a8,
    foam: 0xfff4e4,
    hemiSky: 0xcfe4ff,
    hemiGround: 0x7a6248,
    sunElevation: 15,
    sunAzimuth: -118,
    sunIntensity: 3.1,
    hemiIntensity: 0.92,
    ambientIntensity: 0.24,
    fogDensity: 0.0014,
    exposure: 1.12,
    bloom: 0.46,
    bloomThreshold: 0.82,
    lantern: 0.55,
    stars: 0,
    firefly: 0,
    night: 0.05,
    waveScale: 1.0,
  },
  {
    t: 0.68,
    top: 0x1b2a5e,
    horizon: 0xe8796a,
    bottom: 0x1a1f3a,
    sunColor: 0xff8a5c,
    cloud: 0xd88a8a,
    fog: 0x8a6a8a,
    waterDeep: 0x0a2f4a,
    waterShallow: 0x1f6f7a,
    foam: 0xffd8cc,
    hemiSky: 0x6a78b8,
    hemiGround: 0x3a3048,
    sunElevation: -2,
    sunAzimuth: -128,
    sunIntensity: 0.85,
    hemiIntensity: 0.58,
    ambientIntensity: 0.2,
    fogDensity: 0.0022,
    exposure: 1.0,
    bloom: 0.78,
    bloomThreshold: 0.72,
    lantern: 1.0,
    stars: 0.55,
    firefly: 0.82,
    night: 0.66,
    waveScale: 0.85,
  },
  {
    t: 1,
    top: 0x050a1e,
    horizon: 0x16264a,
    bottom: 0x03050f,
    sunColor: 0x9fb8ff,
    cloud: 0x2a3a5a,
    fog: 0x0a1228,
    waterDeep: 0x061a30,
    waterShallow: 0x123a52,
    foam: 0xa8c8d8,
    hemiSky: 0x2a3a6a,
    hemiGround: 0x101828,
    sunElevation: -28,
    sunAzimuth: -142,
    sunIntensity: 0.38,
    hemiIntensity: 0.38,
    ambientIntensity: 0.14,
    fogDensity: 0.0025,
    exposure: 0.96,
    bloom: 0.94,
    bloomThreshold: 0.62,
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
    this.sunLight.intensity = palette.sunIntensity * (1 - mix * 0.45);

    this.hemiLight.color.copy(palette.hemiSky).lerp(UNDERWATER_HEMI_SKY, mix);
    this.hemiLight.groundColor.copy(palette.hemiGround).lerp(UNDERWATER_HEMI_GROUND, mix);
    this.hemiLight.intensity = lerp(palette.hemiIntensity, 1.05, mix);
    this.ambientLight.intensity = lerp(palette.ambientIntensity, 0.28, mix);

    const fog = this.scene.fog as THREE.FogExp2;
    this.effectiveFogColor.copy(palette.fog).lerp(UNDERWATER_FOG, mix);
    this.effectiveFogDensity = lerp(palette.fogDensity, 0.041, mix);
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
  }
}
