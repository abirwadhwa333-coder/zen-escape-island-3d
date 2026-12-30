import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import type { TennisStatus } from '../types';
import { TENNIS, terrainHeight } from '../utils/terrain';
import { createTube } from '../utils/geometry';

interface PaddleRig {
  group: THREE.Group;
  blade: THREE.Mesh;
}

function createPaddle(materials: MaterialSet, front: THREE.Material): PaddleRig {
  const group = new THREE.Group();
  const blade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.022, 28),
    materials.wood,
  );
  blade.rotation.x = Math.PI / 2;
  blade.castShadow = true;
  group.add(blade);

  const rubberFront = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.148, 0.008, 28),
    front,
  );
  rubberFront.rotation.x = Math.PI / 2;
  rubberFront.position.z = 0.015;
  group.add(rubberFront);

  const rubberBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.148, 0.008, 28),
    materials.rubberBlack,
  );
  rubberBack.rotation.x = Math.PI / 2;
  rubberBack.position.z = -0.015;
  group.add(rubberBack);

  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.047, 0.25, 0.03),
    materials.darkWood,
  );
  handle.position.y = -0.24;
  handle.castShadow = true;
  group.add(handle);

  return { group, blade };
}

/**
 * A calm, wooden-doll player in a linen robe and woven straw hat. The group is
 * built facing local -Z, with its right hand reaching to the paddle grip, so
 * it can follow the paddle across the table as one piece.
 */
function createPlayerRig(materials: MaterialSet): THREE.Group {
  const group = new THREE.Group();

  const robe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.31, 0.94, 12, 1),
    materials.linen,
  );
  robe.position.set(0, 0.59, 0.02);
  group.add(robe);

  const sash = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.038, 8, 20),
    materials.gold,
  );
  sash.rotation.x = Math.PI / 2;
  sash.position.set(0, 0.93, 0.02);
  group.add(sash);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), materials.wood);
  head.position.set(0, 1.26, 0.03);
  group.add(head);

  const bun = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 8),
    materials.darkWood,
  );
  bun.position.set(0, 1.41, -0.05);
  group.add(bun);

  const hat = new THREE.Mesh(
    new THREE.ConeGeometry(0.34, 0.16, 16, 1, true),
    materials.thatch,
  );
  hat.position.set(0, 1.46, 0.02);
  group.add(hat);
  const brim = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.022, 6, 24),
    materials.thatch,
  );
  brim.rotation.x = Math.PI / 2;
  brim.position.set(0, 1.385, 0.02);
  group.add(brim);

  // Right arm reaches for the paddle handle; left hand rests at the waist.
  const playingArm = createTube(
    [
      new THREE.Vector3(0.21, 1.0, 0.0),
      new THREE.Vector3(0.3, 0.86, -0.26),
      new THREE.Vector3(0.07, 0.88, -0.62),
    ],
    0.052,
    materials.linen,
    14,
    7,
  );
  group.add(playingArm);

  const restingArm = createTube(
    [
      new THREE.Vector3(-0.21, 1.0, 0.0),
      new THREE.Vector3(-0.31, 0.82, -0.08),
      new THREE.Vector3(-0.2, 0.7, -0.24),
    ],
    0.05,
    materials.linen,
    12,
    7,
  );
  group.add(restingArm);

  const gripHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 10, 8),
    materials.wood,
  );
  gripHand.position.set(0, 0.88, -0.64);
  group.add(gripHand);

  const restingHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    materials.wood,
  );
  restingHand.position.set(-0.19, 0.69, -0.25);
  group.add(restingHand);

  for (const side of [-1, 1]) {
    const shoe = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 12, 8),
      materials.darkWood,
    );
    shoe.scale.set(0.16, 0.08, 0.26);
    shoe.position.set(side * 0.14, 0.07, -0.1);
    group.add(shoe);
  }

  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return group;
}

export class TableTennis {
  readonly group = new THREE.Group();

  private readonly materials: MaterialSet;
  private readonly onStatus: (status: TennisStatus) => void;
  private readonly onPop: () => void;
  private readonly ball: THREE.Mesh;
  private readonly playerPaddle: PaddleRig;
  private readonly aiPaddle: PaddleRig;
  private readonly playerRig: THREE.Group;
  private readonly aiRig: THREE.Group;
  private readonly warmLight: THREE.PointLight;
  private readonly playerPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(TENNIS.z + 1.36));

  private ballPosition = new THREE.Vector3(0, TENNIS.tableTopY + 0.44, 1.12);
  private ballVelocity = new THREE.Vector3(0.2, 1.45, -2.3);
  private playerX = 0;
  private playerTargetX = 0;
  private aiX = 0;
  private playing = false;
  private rally = 0;
  private userHit = false;
  private elapsed = 0;
  private trailingServes = 0;

  constructor(materials: MaterialSet, onStatus: (status: TennisStatus) => void, onPop: () => void) {
    this.materials = materials;
    this.onStatus = onStatus;
    this.onPop = onPop;
    this.group.name = 'table-tennis-deck';
    this.group.position.set(TENNIS.x, 0, TENNIS.z);

    this.buildDeck();

    this.playerPaddle = createPaddle(materials, materials.rubberRed);
    this.playerPaddle.group.position.set(0, TENNIS.tableTopY + 0.31, 1.42);
    this.playerPaddle.group.rotation.set(-0.16, 0, 0.1);
    this.group.add(this.playerPaddle.group);

    this.aiPaddle = createPaddle(materials, materials.rubberRed);
    this.aiPaddle.group.position.set(0, TENNIS.tableTopY + 0.31, -1.42);
    this.aiPaddle.group.rotation.set(-0.16, Math.PI, -0.1);
    this.group.add(this.aiPaddle.group);

    this.playerRig = createPlayerRig(materials);
    this.playerRig.position.set(0, TENNIS.deckY, 2.12);
    this.group.add(this.playerRig);

    this.aiRig = createPlayerRig(materials);
    this.aiRig.position.set(0, TENNIS.deckY, -2.12);
    this.aiRig.rotation.y = Math.PI;
    this.group.add(this.aiRig);

    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.024, 18, 12), materials.ball);
    this.ball.castShadow = true;
    this.ball.position.copy(this.ballPosition);
    this.group.add(this.ball);

    this.warmLight = new THREE.PointLight(0xffbe78, 0.55, 11, 2);
    this.warmLight.position.set(-3.5, 3.4, -2.4);
    this.group.add(this.warmLight);

    this.onStatus({ playing: this.playing, rally: this.rally });
  }

  private buildDeck(): void {
    const materials = this.materials;
    const deckTop = TENNIS.deckY;
    const deckWidth = 9.6;
    const deckDepth = 7.4;

    // Teak planks with fine shadow gaps.
    const plankCount = 23;
    const plankDepth = deckDepth / plankCount;
    for (let i = 0; i < plankCount; i += 1) {
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(deckWidth, 0.24, plankDepth - 0.018),
        i % 3 === 0 ? materials.teak : materials.wood,
      );
      plank.position.set(0, deckTop - 0.12, -deckDepth / 2 + plankDepth * (i + 0.5));
      plank.receiveShadow = true;
      plank.castShadow = true;
      this.group.add(plank);
    }

    // A deep teak fascia closes the underside of the deck so it reads as a
    // solid platform from low camera angles.
    for (const z of [-(deckDepth / 2 + 0.05), deckDepth / 2 + 0.05]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(deckWidth + 0.26, 0.48, 0.16),
        materials.darkWood,
      );
      beam.position.set(0, deckTop - 0.27, z);
      beam.castShadow = true;
      beam.receiveShadow = true;
      this.group.add(beam);
    }
    for (const x of [-(deckWidth / 2 + 0.04), deckWidth / 2 + 0.04]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.48, deckDepth + 0.22),
        materials.darkWood,
      );
      beam.position.set(x, deckTop - 0.27, 0);
      beam.castShadow = true;
      beam.receiveShadow = true;
      this.group.add(beam);
    }

    // Cross beams and posts.
    for (const z of [-3.25, 0, 3.25]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(deckWidth + 0.3, 0.24, 0.22),
        materials.darkWood,
      );
      beam.position.set(0, deckTop - 0.36, z);
      beam.castShadow = true;
      this.group.add(beam);
    }
    for (const x of [-4.4, -1.5, 1.5, 4.4]) {
      for (const z of [-3.35, 3.35]) {
        const ground = terrainHeight(TENNIS.x + x, TENNIS.z + z);
        const top = deckTop - 0.25;
        const bottom = Math.min(ground, 0.1) - 0.4;
        const height = Math.max(0.5, top - bottom);
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.17, height, 8),
          materials.darkWood,
        );
        post.position.set(x, bottom + height / 2, z);
        post.castShadow = true;
        this.group.add(post);
      }
    }

    // Back and side railings with lantern caps.
    const railMaterials = materials.teak;
    for (const x of [-4.65, 4.65]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, deckDepth), railMaterials);
      rail.position.set(x, deckTop + 1.0, 0);
      rail.castShadow = true;
      this.group.add(rail);
      for (const z of [-3.5, 3.5]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 1.05, 0.16),
          materials.darkWood,
        );
        post.position.set(x, deckTop + 0.52, z);
        post.castShadow = true;
        this.group.add(post);
      }
    }
    for (let i = 0; i < 5; i += 1) {
      const x = -4.2 + i * 2.1;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), materials.darkWood);
      post.position.set(x, deckTop + 0.52, -3.62);
      post.castShadow = true;
      this.group.add(post);
    }
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(deckWidth, 0.12, 0.12), materials.teak);
    backRail.position.set(0, deckTop + 1.0, -3.62);
    backRail.castShadow = true;
    this.group.add(backRail);

    for (const x of [-4.65, 4.65]) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 8),
        materials.lanternGlow,
      );
      cap.position.set(x, deckTop + 1.18, 3.5);
      this.group.add(cap);
    }

    // Regulation-proportioned table, long axis north-south.
    const tableTop = TENNIS.tableTopY;
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(1.525, 0.055, 2.74),
      materials.tableBlue,
    );
    top.position.set(0, tableTop - 0.0275, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    this.group.add(top);

    const lineThickness = 0.022;
    const lineHeight = 0.006;
    const addLine = (w: number, d: number, x: number, z: number) => {
      const line = new THREE.Mesh(new THREE.BoxGeometry(w, lineHeight, d), materials.white);
      line.position.set(x, tableTop + 0.003, z);
      this.group.add(line);
    };
    addLine(1.525, lineThickness, 0, 2.74 / 2 - 0.025);
    addLine(1.525, lineThickness, 0, -2.74 / 2 + 0.025);
    addLine(lineThickness, 2.74, 1.525 / 2 - 0.025, 0);
    addLine(lineThickness, 2.74, -1.525 / 2 + 0.025, 0);
    addLine(0.012, 2.74, 0, 0);

    // Legs and undercarriage.
    for (const x of [-0.62, 0.62]) {
      for (const z of [-1.14, 1.14]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.052, tableTop - TENNIS.deckY, 8),
          materials.darkWood,
        );
        leg.position.set(x, (tableTop + TENNIS.deckY) / 2 - 0.03, z);
        leg.castShadow = true;
        this.group.add(leg);
      }
    }
    const underBrace = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.07, 0.09),
      materials.darkWood,
    );
    underBrace.position.set(0, tableTop - 0.15, 0);
    this.group.add(underBrace);

    // Net, posts, and top tape.
    const netWidth = 1.83;
    const netHeight = 0.1525;
    const netPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(netWidth, netHeight),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    netPlane.position.set(0, tableTop + netHeight / 2, 0);
    this.group.add(netPlane);

    const netLines: number[] = [];
    for (let i = 0; i <= 24; i += 1) {
      const x = -netWidth / 2 + (i / 24) * netWidth;
      netLines.push(x, 0, 0, x, netHeight, 0);
    }
    for (let j = 0; j <= 4; j += 1) {
      const y = (j / 4) * netHeight;
      netLines.push(-netWidth / 2, y, 0, netWidth / 2, y, 0);
    }
    const netGridGeometry = new THREE.BufferGeometry();
    netGridGeometry.setAttribute('position', new THREE.Float32BufferAttribute(netLines, 3));
    const netGrid = new THREE.LineSegments(
      netGridGeometry,
      new THREE.LineBasicMaterial({ color: 0xfffaf0, transparent: true, opacity: 0.7 }),
    );
    netGrid.position.set(0, tableTop, 0.001);
    this.group.add(netGrid);

    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(netWidth, 0.018, 0.012),
      materials.white,
    );
    tape.position.set(0, tableTop + netHeight, 0);
    this.group.add(tape);

    for (const x of [-netWidth / 2, netWidth / 2]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.022, 0.22, 8),
        materials.darkWood,
      );
      post.position.set(x, tableTop + 0.075, 0);
      this.group.add(post);
    }

    // A small bench for watching the sea.
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.56), materials.teak);
    seat.position.y = 0.46;
    bench.add(seat);
    for (const x of [-0.82, 0.82]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.5), materials.darkWood);
      leg.position.set(x, 0.23, 0);
      bench.add(leg);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 0.1), materials.teak);
    back.position.set(0, 0.86, -0.25);
    back.rotation.x = -0.12;
    bench.add(back);
    bench.position.set(2.95, TENNIS.deckY, -2.2);
    bench.rotation.y = 0.55;
    bench.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    this.group.add(bench);
  }

  setPlaying(playing: boolean): void {
    if (this.playing === playing) return;
    this.playing = playing;
    if (playing && this.trailingServes === 0) {
      this.serve();
    }
    this.onStatus({ playing: this.playing, rally: this.rally });
  }

  togglePlaying(): boolean {
    this.setPlaying(!this.playing);
    return this.playing;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  private serve(): void {
    this.trailingServes += 1;
    this.rally = 0;
    this.userHit = false;
    this.ballPosition.set(0, TENNIS.tableTopY + 0.42, 1.12);
    this.ballVelocity.set(
      Math.sin(this.trailingServes * 1.7) * 0.26,
      1.45,
      -2.35,
    );
    this.playerTargetX = 0;
    this.onStatus({ playing: this.playing, rally: this.rally });
  }

  handlePointerMove(raycaster: THREE.Raycaster): void {
    if (!this.playing) return;
    const point = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(this.playerPlane, point)) {
      this.playerTargetX = THREE.MathUtils.clamp(point.x - TENNIS.x, -0.64, 0.64);
    }
  }

  handlePointerDown(raycaster: THREE.Raycaster): boolean {
    if (!this.playing) return false;
    this.userHit = true;
    this.handlePointerMove(raycaster);
    return false;
  }

  update(dt: number, elapsed: number, lantern: number): void {
    this.elapsed = elapsed;
    if (!this.playing && this.trailingServes > 0) return;
    const step = Math.min(dt, 0.045);
    const tableTop = TENNIS.tableTopY;
    const radius = 0.024;

    // Forgiving player paddle follows the pointer while playing, or drifts
    // gently on its own during the ambient rally.
    if (this.playing) {
      this.playerX += (this.playerTargetX - this.playerX) * Math.min(1, step * 8);
    } else {
      const ambientTarget = THREE.MathUtils.clamp(
        this.ballPosition.x * 0.55 + Math.sin(elapsed * 0.6) * 0.18,
        -0.62,
        0.62,
      );
      this.playerX += (ambientTarget - this.playerX) * Math.min(1, step * 3.4);
    }

    const aiTarget = THREE.MathUtils.clamp(
      this.ballPosition.x + Math.sin(elapsed * 0.8) * 0.08,
      -0.6,
      0.6,
    );
    this.aiX += (aiTarget - this.aiX) * Math.min(1, step * 2.4);

    // Integrate the ball.
    const previousZ = this.ballPosition.z;
    this.ballVelocity.y -= 4.7 * step;
    this.ballPosition.addScaledVector(this.ballVelocity, step);

    // Table bounce.
    if (
      this.ballPosition.y - radius <= tableTop &&
      this.ballPosition.y > tableTop - 0.2 &&
      this.ballVelocity.y < 0 &&
      Math.abs(this.ballPosition.x) <= 0.7625 &&
      Math.abs(this.ballPosition.z) <= 1.37
    ) {
      this.ballPosition.y = tableTop + radius;
      this.ballVelocity.y = -this.ballVelocity.y * 0.77;
      this.ballVelocity.x *= 0.992;
      this.ballVelocity.z *= 0.992;
    }

    // Net collision.
    if (
      Math.sign(previousZ) !== Math.sign(this.ballPosition.z) &&
      Math.abs(this.ballPosition.x) <= 0.93 &&
      this.ballPosition.y <= tableTop + 0.17 &&
      this.ballPosition.y >= tableTop - 0.02
    ) {
      this.ballPosition.z = previousZ + Math.sign(previousZ) * 0.03;
      this.ballVelocity.z *= -0.32;
      this.ballVelocity.x *= 0.6;
    }

    // Peaceful, forgiving AI return.
    if (
      this.ballVelocity.z < 0 &&
      this.ballPosition.z <= -1.32 &&
      this.ballPosition.y > tableTop + 0.04 &&
      this.ballPosition.y < tableTop + 0.62
    ) {
      const spread = Math.sin(elapsed * 1.1 + this.trailingServes) * 0.3;
      const aim = THREE.MathUtils.clamp((this.ballPosition.x - this.aiX) * 1.1 + spread, -0.65, 0.65);
      this.ballPosition.z = -1.3;
      this.ballVelocity.z = Math.max(2.05, Math.abs(this.ballVelocity.z) * 0.94);
      this.ballVelocity.x = aim;
      this.ballVelocity.y = 1.5 + Math.sin(elapsed * 1.4) * 0.1;
      this.rally += 1;
      this.onPop();
      this.onStatus({ playing: this.playing, rally: this.rally });
    }

    // Forgiving player return — a gentle bounce even without a click.
    if (
      this.ballVelocity.z > 0 &&
      this.ballPosition.z >= 1.3 &&
      this.ballPosition.y > tableTop + 0.02 &&
      this.ballPosition.y < tableTop + 0.66
    ) {
      const spread = Math.sin(elapsed * 0.85 + 1.3) * 0.3;
      const aim = THREE.MathUtils.clamp(
        this.playerX * 0.4 + spread + (this.ballPosition.x - this.playerX) * 0.7,
        -0.62,
        0.62,
      );
      this.ballPosition.z = 1.27;
      this.ballVelocity.z = -Math.max(2.05, Math.abs(this.ballVelocity.z) * 0.94);
      this.ballVelocity.x = aim;
      this.ballVelocity.y = 1.45 + (this.userHit ? 0.16 : 0);
      this.rally += 1;
      this.userHit = false;
      this.onPop();
      this.onStatus({ playing: this.playing, rally: this.rally });
    }

    // A missed ball resets into another graceful serve.
    if (
      this.ballPosition.y < TENNIS.deckY + 0.02 ||
      Math.abs(this.ballPosition.x) > 3.2 ||
      Math.abs(this.ballPosition.z) > 4.3
    ) {
      this.ballPosition.set(0, tableTop + 0.42, 1.12);
      this.ballVelocity.set(
        Math.sin(elapsed * 0.6) * 0.24,
        1.45,
        -2.3,
      );
      this.rally = 0;
      this.userHit = false;
      this.onStatus({ playing: this.playing, rally: this.rally });
    }

    this.ball.position.copy(this.ballPosition);
    this.ball.rotation.x += step * 4;
    this.playerPaddle.group.position.x = this.playerX;
    this.aiPaddle.group.position.x = this.aiX;
    this.playerRig.position.x = this.playerX;
    this.aiRig.position.x = this.aiX;
    this.playerPaddle.group.position.y =
      tableTop + 0.3 + Math.sin(elapsed * 1.7) * 0.012;
    this.aiPaddle.group.position.y =
      tableTop + 0.3 + Math.sin(elapsed * 1.4 + 1.2) * 0.012;
    this.playerPaddle.group.rotation.z = 0.1 + (this.ballPosition.x - this.playerX) * 0.2;
    this.aiPaddle.group.rotation.z = -0.1 - (this.ballPosition.x - this.aiX) * 0.2;

    this.warmLight.intensity = 0.16 + lantern * 1.25;
  }
}
