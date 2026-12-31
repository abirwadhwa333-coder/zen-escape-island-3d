import { loadLandscape } from '../utils/landscape';

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import type {
  CameraWaypoint,
  InteractionMode,
  QualityPreset,
  SceneCallbacks,
} from '../types';
import { Environment } from './Environment';
import { createMaterials, type MaterialSet } from '../utils/materials';
import {
  createProceduralTextures,
  type ProceduralTextures,
} from '../utils/proceduralTextures';
import { createTerrain, type Terrain } from './Terrain';
import { WaterSystem } from './Water';
import { createWaterfall, type WaterfallSystem } from './Waterfall';
import { createBuddha, type BuddhaSystem } from './Buddha';
import { createTreehouse, type TreehouseSystem } from './Treehouse';
import { ChessPavilion } from './Chess';
import { TableTennis } from './TableTennis';
import { createPierAndBoat, type PierBoatSystem } from './PierBoat';
import { createAmbientProps, type AmbientPropsSystem } from './AmbientProps';
import { createWildlife, type WildlifeSystem } from './Wildlife';
import { createUnderwaterWorld, type UnderwaterSystem } from './Underwater';
import { FXAA_SHADER, GRADE_SHADER } from '../shaders/post';
import { disposeObject } from '../utils/geometry';
import { clamp } from '../utils/noise';
import { TREEHOUSE, terrainHeight } from '../utils/terrain';

interface WaypointDefinition {
  position: THREE.Vector3;
  target: THREE.Vector3;
  minDistance: number;
  maxDistance: number;
}

interface CameraTransition {
  fromPosition: THREE.Vector3;
  toPosition: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  start: number;
  duration: number;
}

const BASE_WAYPOINTS: Record<CameraWaypoint, WaypointDefinition> = {
  overview: {
    position: new THREE.Vector3(13, 10.5, 55),
    target: new THREE.Vector3(0, 8, -2),
    minDistance: 4.5,
    maxDistance: 96,
  },
  waterfall: {
    position: new THREE.Vector3(-1.6, 9.0, 1.2),
    target: new THREE.Vector3(-10.8, 5.4, -12.2),
    minDistance: 3,
    maxDistance: 42,
  },
  treehouse: {
    position: new THREE.Vector3(12.75, 17.1, -10.15),
    target: new THREE.Vector3(15.45, 16.5, -13.15),
    minDistance: 1.35,
    maxDistance: 3.85,
  },
  tennis: {
    position: new THREE.Vector3(-10.15, 4.55, 15.4),
    target: new THREE.Vector3(-11.9, 2.7, 10.0),
    minDistance: 2.2,
    maxDistance: 13,
  },
  chess: {
    position: new THREE.Vector3(9.0, 6.0, 8.55),
    target: new THREE.Vector3(9.0, 4.45, 4.98),
    minDistance: 1.6,
    maxDistance: 10.5,
  },
  pier: {
    position: new THREE.Vector3(7.6, 4.8, 35.5),
    target: new THREE.Vector3(0.0, 1.6, 27.0),
    minDistance: 3.2,
    maxDistance: 34,
  },
  underwater: {
    position: new THREE.Vector3(-12.0, -3.4, 42.0),
    target: new THREE.Vector3(-14, -4.9, 33.0),
    minDistance: 2.4,
    maxDistance: 22,
  },
};

export class IslandScene {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: SceneCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly clock = new THREE.Clock();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();

  private composer!: EffectComposer;
  private bloomPass!: UnrealBloomPass;
  private gradePass!: ShaderPass;
  private fxaaPass!: ShaderPass;
  private environment!: Environment;
  private textures!: ProceduralTextures;
  private materials!: MaterialSet;
  private terrain!: Terrain;
  private water!: WaterSystem;
  private waterfall!: WaterfallSystem;
  private buddha!: BuddhaSystem;
  private treehouse!: TreehouseSystem;
  private chess!: ChessPavilion;
  private tennis!: TableTennis;
  private pier!: PierBoatSystem;
  private props!: AmbientPropsSystem;
  private wildlife!: WildlifeSystem;
  private underwater!: UnderwaterSystem;

  private quality: QualityPreset = 'balanced';
  private timeOfDay = 0.35;
  private elapsed = 0;
  private frame = 0;
  private started = false;
  private disposed = false;
  private activeWaypoint: CameraWaypoint = 'overview';
  private lastSurfaceWaypoint: CameraWaypoint = 'overview';
  private interactionMode: InteractionMode = 'none';
  private underwaterMix = 0;
  private underwaterTarget = 0;
  private transition: CameraTransition | null = null;
  private bloomResolution = new THREE.Vector2(1, 1);
  private readonly shaderErrors: string[] = [];
  private stage = 'startup';

  constructor(canvas: HTMLCanvasElement, callbacks: SceneCallbacks, initialQuality: QualityPreset = 'balanced') {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.quality = initialQuality;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x0a4a5e, 1);
    this.renderer.debug.onShaderError = (gl, program, vertexShader, fragmentShader) => {
      const message = [
        gl.getProgramInfoLog(program),
        gl.getShaderInfoLog(vertexShader),
        gl.getShaderInfoLog(fragmentShader),
      ]
        .filter(Boolean)
        .join(' | ');
      this.shaderErrors.push(message);
      console.error('Zen Escape shader error:', message);
    };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a4a5e);

    const { width, height } = this.getViewportSize();
    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 650);
    this.camera.position.copy(BASE_WAYPOINTS.overview.position);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.72;
    this.controls.panSpeed = 0.6;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 96;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.492;
    this.controls.target.copy(BASE_WAYPOINTS.overview.target);
    this.controls.update();

    this.renderer.setPixelRatio(this.pixelRatioForQuality());
    this.renderer.setSize(width, height, false);

    this.handleResize = this.handleResize.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.animate = this.animate.bind(this);

    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown, true);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
  }

  private getViewportSize(): { width: number; height: number } {
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    return { width, height };
  }

  private pixelRatioForQuality(): number {
    const device = window.devicePixelRatio || 1;
    return Math.min(device, this.quality === 'ultra' ? 2 : 1.35);
  }

  private yieldToBrowser(): Promise<void> {
    return new Promise((resolve) => {
      window.setTimeout(resolve, 14);
    });
  }

  private async progress(value: number, label: string): Promise<void> {
    this.callbacks.onProgress(value, label);
    await this.yieldToBrowser();
  }

  async init(): Promise<void> {
    if (this.started) return;

    this.stage = 'procedural textures and environment';
    await this.progress(4, 'Mixing pigments and procedural textures');
    this.textures = createProceduralTextures(this.renderer);
    await this.progress(8, 'Loading the sky panorama and natural surfaces');
    const lighting = await loadLandscape(this.textures);
    this.materials = createMaterials(this.textures);
    this.environment = new Environment(this.scene, this.renderer);
    Object.assign(this.environment.skyMaterial.uniforms, lighting);
    this.environment.setQuality(this.quality);

    this.stage = 'terrain';
    await this.progress(12, 'Sculpting the island and its terraces');
    this.terrain = createTerrain(this.materials, this.textures, this.quality);
    this.scene.add(this.terrain.group);

    this.stage = 'water';
    await this.progress(23, 'Pouring the turquoise ocean and koi lagoon');
    this.water = new WaterSystem(this.scene, this.quality);
    Object.assign(this.water.oceanMaterial.uniforms, lighting);

    this.stage = 'waterfall';
    await this.progress(33, 'Letting the three-tier waterfall flow');
    this.waterfall = createWaterfall(this.materials, this.textures, this.quality);
    this.scene.add(this.waterfall.group);

    this.stage = 'buddha';
    await this.progress(43, 'Carving the serene Buddha sanctuary');
    this.buddha = createBuddha(this.materials, this.quality);
    this.scene.add(this.buddha.group);

    this.stage = 'treehouse';
    await this.progress(53, 'Building the banyan treehouse and its interior');
    this.treehouse = createTreehouse(this.materials, this.quality);
    this.scene.add(this.treehouse.group);

    this.stage = 'chess';
    await this.progress(63, 'Turning the chess pieces on the lathe');
    this.chess = new ChessPavilion(
      this.materials,
      (status) => this.callbacks.onChessUpdate(status),
      () => this.callbacks.onAudioCue('clack'),
    );
    this.scene.add(this.chess.group);

    this.stage = 'table tennis and pier';
    await this.progress(71, 'Setting the teak table-tennis deck');
    this.tennis = new TableTennis(
      this.materials,
      (status) => this.callbacks.onTennisUpdate(status),
      () => this.callbacks.onAudioCue('pop'),
    );
    this.scene.add(this.tennis.group);
    this.pier = createPierAndBoat(this.materials);
    this.scene.add(this.pier.group);

    this.stage = 'ambient props';
    await this.progress(79, 'Planting torii paths, fire pit and hammock');
    this.props = createAmbientProps(this.materials, this.quality);
    this.scene.add(this.props.group);

    this.stage = 'wildlife';
    await this.progress(85, 'Welcoming birds, deer, turtles and reef fish');
    this.wildlife = createWildlife(this.materials, this.quality);
    this.scene.add(this.wildlife.group);

    this.stage = 'underwater world';
    await this.progress(91, 'Growing the coral reef and crepuscular light shafts');
    this.underwater = createUnderwaterWorld(this.materials, this.textures, this.quality);
    this.scene.add(this.underwater.group);

    this.stage = 'post-processing';
    await this.progress(96, 'Balancing bloom, film grade and soft anti-aliasing');
    this.setupPostprocessing();
    this.setQuality(this.quality);
    this.setTimeOfDay(this.timeOfDay);
    this.resize();

    this.stage = 'first frame';
    this.started = true;
    this.clock.start();
    this.camera.position.copy(this.getWaypoint('overview').position);
    this.update(0.016, 0);

    this.stage = 'ready';
    this.callbacks.onProgress(100, 'Your island is ready');
    this.frame = requestAnimationFrame(this.animate);
    this.callbacks.onReady();
  }

  getDebugInfo(): string {
    const errors = this.shaderErrors;
    return [`stage=${this.stage}`, ...errors.slice(-6)].join(' | ');
  }

  private setupPostprocessing(): void {
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());

    const renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.getViewportSize().width, this.getViewportSize().height),
      0.3,
      0.52,
      0.88,
    );
    this.gradePass = new ShaderPass(GRADE_SHADER);
    const outputPass = new OutputPass();
    this.fxaaPass = new ShaderPass(FXAA_SHADER);

    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(outputPass);
    this.composer.addPass(this.fxaaPass);

    this.gradePass.uniforms.uResolution.value = new THREE.Vector2(1, 1);
    this.fxaaPass.uniforms.uResolution.value = new THREE.Vector2(1, 1);
  }

  private getWaypoint(name: CameraWaypoint): WaypointDefinition {
    const base = BASE_WAYPOINTS[name];
    const aspect = this.camera.aspect || 1;
    let distanceFactor = 1;
    if (name === 'overview') {
      distanceFactor = 1 + Math.min(0.42, Math.max(0, (1.05 - aspect) * 0.5));
    } else if (name === 'waterfall' || name === 'pier') {
      distanceFactor = 1 + Math.min(0.16, Math.max(0, (1 - aspect) * 0.24));
    }
    const offset = base.position.clone().sub(base.target).multiplyScalar(distanceFactor);
    return {
      position: base.target.clone().add(offset),
      target: base.target.clone(),
      minDistance: base.minDistance,
      maxDistance: base.maxDistance,
    };
  }

  private configureControls(waypoint: CameraWaypoint): void {
    const definition = this.getWaypoint(waypoint);
    this.controls.minDistance = definition.minDistance;
    this.controls.maxDistance = definition.maxDistance;
    this.controls.enablePan = waypoint !== 'treehouse';
    if (waypoint === 'underwater') {
      this.controls.minPolarAngle = 0.08;
      this.controls.maxPolarAngle = Math.PI * 0.86;
    } else if (waypoint === 'treehouse') {
      this.controls.minPolarAngle = Math.PI * 0.33;
      this.controls.maxPolarAngle = Math.PI * 0.58;
    } else {
      this.controls.minPolarAngle = 0.12;
      this.controls.maxPolarAngle = Math.PI * 0.492;
    }
  }

  goTo(waypoint: CameraWaypoint): void {
    if (!this.started) return;
    const definition = this.getWaypoint(waypoint);
    const previous = this.activeWaypoint;
    this.activeWaypoint = waypoint;
    if (waypoint !== 'underwater') {
      this.lastSurfaceWaypoint = waypoint;
      this.underwaterTarget = 0;
    } else {
      this.underwaterTarget = 1;
    }

    if (waypoint === 'chess') {
      this.interactionMode = 'chess';
    } else if (waypoint === 'tennis') {
      this.interactionMode = 'tennis';
    } else {
      this.interactionMode = 'none';
    }

    if (waypoint === 'tennis') {
      this.tennis.setPlaying(true);
    } else if (previous === 'tennis') {
      this.tennis.setPlaying(false);
    }

    this.configureControls(waypoint);
    const distance = this.camera.position.distanceTo(definition.position);
    const duration =
      waypoint === 'underwater' || previous === 'underwater'
        ? 2.45
        : clamp(distance / 16, 1.15, 2.35);

    this.transition = {
      fromPosition: this.camera.position.clone(),
      toPosition: definition.position,
      fromTarget: this.controls.target.clone(),
      toTarget: definition.target,
      start: this.elapsed,
      duration,
    };
    this.controls.enabled = false;
  }

  setTimeOfDay(value: number): void {
    this.timeOfDay = clamp(value, 0, 1);
    if (this.environment) {
      this.environment.setTimeOfDay(this.timeOfDay);
    }
  }

  setQuality(quality: QualityPreset): void {
    this.quality = quality;
    const ratio = this.pixelRatioForQuality();
    this.renderer.setPixelRatio(ratio);
    if (this.environment) this.environment.setQuality(quality);
    if (this.composer) {
      this.composer.setPixelRatio(ratio);
      this.resize();
    }
  }

  resetChess(): void {
    this.chess?.reset();
  }

  toggleTennis(): boolean {
    if (!this.tennis) return false;
    if (!this.tennis.isPlaying() && this.activeWaypoint !== 'tennis') {
      this.goTo('tennis');
      return true;
    }
    return this.tennis.togglePlaying();
  }

  setTennisPlaying(playing: boolean): void {
    if (!this.tennis) return;
    if (playing && this.activeWaypoint !== 'tennis') {
      this.goTo('tennis');
      return;
    }
    this.tennis.setPlaying(playing);
  }

  getActiveWaypoint(): CameraWaypoint {
    return this.activeWaypoint;
  }

  private clampCamera(): void {
    const position = this.camera.position;
    if (this.activeWaypoint === 'underwater' || this.underwaterTarget > 0.5) {
      position.x = clamp(position.x, -44, 44);
      position.z = clamp(position.z, 30, 60);
      const ellipse = Math.hypot(position.x / 34, position.z / 29);
      const minEllipse = 1.08;
      if (ellipse < minEllipse) {
        if (ellipse < 0.05) {
          position.x = -8;
          position.z = 33;
        } else {
          const push = minEllipse / ellipse;
          position.x = clamp(position.x * push, -44, 44);
          position.z = clamp(position.z * push, 30, 60);
        }
      }
      position.y = Math.min(-0.78, Math.max(-7.7, position.y));
      return;
    }

    position.x = clamp(position.x, -74, 74);
    position.z = clamp(position.z, -62, 68);
    const terrainFloor = Math.max(terrainHeight(position.x, position.z) + 1.35, 0.9);
    if (position.y < terrainFloor) position.y = terrainFloor;

    if (this.activeWaypoint === 'treehouse') {
      position.y = Math.max(position.y, TREEHOUSE.floorY + 0.72);
      position.y = Math.min(position.y, TREEHOUSE.floorY + 6.2);
    }
  }

  private update(dt: number, elapsed: number): void {
    if (this.transition) {
      const transition = this.transition;
      const t = clamp((elapsed - transition.start) / transition.duration, 0, 1);
      const eased = t * t * t * (t * (t * 6 - 15) + 10);
      this.camera.position.lerpVectors(transition.fromPosition, transition.toPosition, eased);
      this.controls.target.lerpVectors(transition.fromTarget, transition.toTarget, eased);
      this.camera.lookAt(this.controls.target);
      if (t >= 1) {
        this.camera.position.copy(transition.toPosition);
        this.controls.target.copy(transition.toTarget);
        this.transition = null;
        this.controls.enabled = true;
        this.controls.update();
      }
    } else {
      this.controls.update();
      this.clampCamera();
    }

    const previousMix = this.underwaterMix;
    let mixTarget = this.underwaterTarget;
    if (this.underwaterTarget > 0.5 && this.transition) {
      mixTarget = clamp((0.95 - this.camera.position.y) / 3.2, 0, 1);
    }
    const mixRate = 1 - Math.exp(-dt * 2.6);
    this.underwaterMix += (mixTarget - this.underwaterMix) * mixRate;
    if (Math.abs(mixTarget - this.underwaterMix) < 0.0015) {
      this.underwaterMix = mixTarget;
    }
    if (
      (previousMix < 0.5 && this.underwaterMix >= 0.5) ||
      (previousMix >= 0.5 && this.underwaterMix < 0.5)
    ) {
      this.callbacks.onUnderwaterChange(this.underwaterMix >= 0.5);
    }

    this.environment.setUnderwaterMix(this.underwaterMix);
    this.environment.update(elapsed, this.camera);
    this.environment.sky.visible = this.underwaterMix < 0.985;

    const palette = this.environment.palette;
    this.terrain.update(elapsed);
    this.water.update(elapsed, this.camera, this.environment);
    this.waterfall.update(elapsed);
    this.buddha.update(elapsed, palette.lantern);
    this.treehouse.update(elapsed, palette.lantern);
    this.chess.update(elapsed, palette.lantern);
    this.tennis.update(dt, elapsed, palette.lantern);
    this.pier.update(elapsed, palette.lantern);
    this.props.update(elapsed, palette.night);
    this.wildlife.update(elapsed, palette.night, palette.firefly);
    this.underwater.update(elapsed, this.underwaterMix);

    this.bloomPass.strength = palette.bloom * (1 + this.underwaterMix * 0.08);
    this.bloomPass.threshold = palette.bloomThreshold;
    this.bloomPass.radius = this.quality === 'ultra' ? 0.6 : 0.5;

    this.gradePass.uniforms.uTime.value = elapsed;
    this.gradePass.uniforms.uUnderwater.value = this.underwaterMix;
    this.gradePass.uniforms.uVignette.value = 0.33 + (this.quality === 'ultra' ? 0.025 : 0);

    this.composer.render();
  }

  private animate(): void {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;
    this.update(dt, this.elapsed);
  }

  private updatePointer(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  private handlePointerDown(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    this.updatePointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.interactionMode === 'chess') {
      const handled = this.chess.handlePointerDown(this.raycaster);
      if (handled) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    } else if (this.interactionMode === 'tennis') {
      this.tennis.handlePointerDown(this.raycaster);
    }
  }

  private handlePointerMove(event: PointerEvent): void {
    if (this.interactionMode !== 'tennis' || !this.tennis.isPlaying()) return;
    this.updatePointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    this.tennis.handlePointerMove(this.raycaster);
  }

  private handleResize(): void {
    this.resize();
  }

  private resize(): void {
    const { width, height } = this.getViewportSize();
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.8 ? 62 : 50;
    this.camera.updateProjectionMatrix();

    const ratio = this.renderer.getPixelRatio();
    this.renderer.setSize(width, height, false);
    if (!this.composer) return;

    this.composer.setSize(width, height);
    this.bloomResolution.set(width, height);
    if (this.gradePass) {
      this.gradePass.uniforms.uResolution.value.set(width, height);
    }
    if (this.fxaaPass) {
      this.fxaaPass.uniforms.uResolution.value.set(width * ratio, height * ratio);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown, true);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.controls.dispose();
    if (this.composer) {
      this.composer.passes.forEach((pass) => pass.dispose());
      this.composer.dispose();
    }
    this.environment?.skyMaterial.uniforms.uPanorama?.value.dispose();
    this.water?.oceanMaterial.uniforms.uRipples.value.dispose();
    this.environment?.dispose();
    disposeObject(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
