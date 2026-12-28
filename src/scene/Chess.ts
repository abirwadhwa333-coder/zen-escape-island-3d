import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import type { ChessStatus } from '../types';
import { applyShadows } from '../utils/geometry';
import { CHESS } from '../utils/terrain';

type PieceColor = 'white' | 'black';
type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

interface Piece {
  id: string;
  type: PieceType;
  color: PieceColor;
  file: number;
  rank: number;
  group: THREE.Group;
  hasMoved: boolean;
  captured: boolean;
}

interface MoveTarget {
  file: number;
  rank: number;
}

interface MoveAnimation {
  piece: Piece;
  from: THREE.Vector3;
  to: THREE.Vector3;
  start: number;
  duration: number;
}

interface CurtainData {
  mesh: THREE.Mesh;
  baseY: number;
  baseZ: number;
  phase: number;
}

const SQUARE = 0.16;
const HALF_BOARD = SQUARE * 4;
const BOARD_SURFACE = CHESS.tableTopY + 0.054;
const FLOOR_Y = CHESS.floorY;

function createLathe(points: Array<[number, number]>, segments = 24): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );
}

function createStrut(
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const direction = new THREE.Vector3().subVectors(to, from);
  const length = direction.length();
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, 7),
    material,
  );
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

export class ChessPavilion {
  readonly group = new THREE.Group();
  readonly onStatus: (status: ChessStatus) => void;
  readonly onClack: () => void;

  private readonly materials: MaterialSet;
  private readonly pieceRoot = new THREE.Group();
  private readonly boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_SURFACE);
  private readonly board: Array<Array<Piece | null>> = [];
  private readonly pieceById = new Map<string, Piece>();
  private readonly animations: MoveAnimation[] = [];
  private readonly curtains: CurtainData[] = [];
  private readonly selectionRing: THREE.Mesh;
  private readonly moveDots: THREE.InstancedMesh;
  private readonly dotMaterial: THREE.MeshBasicMaterial;
  private readonly warmLight: THREE.PointLight;
  private readonly geo: {
    pawn: THREE.LatheGeometry;
    rookBase: THREE.LatheGeometry;
    bishop: THREE.LatheGeometry;
    queen: THREE.LatheGeometry;
    king: THREE.LatheGeometry;
    knightBase: THREE.LatheGeometry;
    pawnHead: THREE.SphereGeometry;
    bishopHead: THREE.SphereGeometry;
    bishopTip: THREE.ConeGeometry;
    queenCrown: THREE.TorusGeometry;
    queenPearl: THREE.SphereGeometry;
    queenTop: THREE.SphereGeometry;
    kingCrown: THREE.TorusGeometry;
    crossV: THREE.BoxGeometry;
    crossH: THREE.BoxGeometry;
    rookTower: THREE.CylinderGeometry;
    rookCap: THREE.CylinderGeometry;
    merlon: THREE.BoxGeometry;
    knightNeck: THREE.CapsuleGeometry;
    knightHead: THREE.SphereGeometry;
    knightSnout: THREE.SphereGeometry;
    knightEar: THREE.ConeGeometry;
    knightMane: THREE.BoxGeometry;
  };

  private turn: PieceColor = 'white';
  private selected: Piece | null = null;
  private legalMoves: MoveTarget[] = [];
  private gameOver = false;
  private statusMessage = 'White to move';
  private elapsed = 0;
  private pieceCounter = 0;

  constructor(materials: MaterialSet, onStatus: (status: ChessStatus) => void, onClack: () => void) {
    this.materials = materials;
    this.onStatus = onStatus;
    this.onClack = onClack;
    this.group.name = 'chess-pavilion';
    this.group.position.set(CHESS.x, 0, CHESS.z);

    this.geo = {
      pawn: createLathe([
        [0, 0], [0.052, 0], [0.058, 0.014], [0.048, 0.032], [0.03, 0.05],
        [0.024, 0.085], [0.03, 0.115], [0.02, 0.135], [0.036, 0.155],
        [0.04, 0.175], [0.028, 0.195], [0.014, 0.2], [0, 0.2],
      ]),
      rookBase: createLathe([
        [0, 0], [0.055, 0], [0.06, 0.016], [0.05, 0.036], [0.038, 0.06],
        [0.035, 0.09], [0.035, 0.11], [0, 0.11],
      ]),
      bishop: createLathe([
        [0, 0], [0.052, 0], [0.058, 0.015], [0.047, 0.035], [0.03, 0.06],
        [0.024, 0.12], [0.028, 0.18], [0.02, 0.22], [0.034, 0.24],
        [0.036, 0.26], [0.02, 0.275], [0, 0.275],
      ]),
      queen: createLathe([
        [0, 0], [0.058, 0], [0.064, 0.016], [0.052, 0.038], [0.034, 0.062],
        [0.026, 0.12], [0.034, 0.2], [0.046, 0.245], [0.036, 0.265], [0, 0.265],
      ]),
      king: createLathe([
        [0, 0], [0.06, 0], [0.066, 0.016], [0.054, 0.038], [0.036, 0.062],
        [0.028, 0.12], [0.036, 0.205], [0.05, 0.255], [0.038, 0.275], [0, 0.275],
      ]),
      knightBase: createLathe([
        [0, 0], [0.055, 0], [0.06, 0.016], [0.05, 0.036], [0.036, 0.06],
        [0.032, 0.1], [0, 0.1],
      ], 20),
      pawnHead: new THREE.SphereGeometry(0.043, 14, 10),
      bishopHead: new THREE.SphereGeometry(0.032, 12, 8),
      bishopTip: new THREE.ConeGeometry(0.012, 0.045, 8),
      queenCrown: new THREE.TorusGeometry(0.047, 0.012, 6, 20),
      queenPearl: new THREE.SphereGeometry(0.014, 8, 6),
      queenTop: new THREE.SphereGeometry(0.022, 10, 8),
      kingCrown: new THREE.TorusGeometry(0.05, 0.013, 6, 20),
      crossV: new THREE.BoxGeometry(0.018, 0.075, 0.018),
      crossH: new THREE.BoxGeometry(0.05, 0.018, 0.018),
      rookTower: new THREE.CylinderGeometry(0.038, 0.041, 0.11, 12),
      rookCap: new THREE.CylinderGeometry(0.052, 0.048, 0.035, 12),
      merlon: new THREE.BoxGeometry(0.018, 0.032, 0.018),
      knightNeck: new THREE.CapsuleGeometry(0.032, 0.105, 5, 8),
      knightHead: new THREE.SphereGeometry(0.5, 10, 8),
      knightSnout: new THREE.SphereGeometry(0.5, 10, 8),
      knightEar: new THREE.ConeGeometry(0.018, 0.05, 4),
      knightMane: new THREE.BoxGeometry(0.018, 0.11, 0.055),
    };

    this.buildGazebo();

    // Board frame and 64 inlaid squares.
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.05, 1.45),
      materials.walnut,
    );
    frame.position.set(0, CHESS.tableTopY + 0.025, 0);
    frame.castShadow = true;
    frame.receiveShadow = true;
    this.group.add(frame);

    const squareGeometry = new THREE.BoxGeometry(SQUARE, 0.012, SQUARE);
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) {
        const light = (file + rank) % 2 === 1;
        const square = new THREE.Mesh(
          squareGeometry,
          light ? materials.boardLight : materials.boardDark,
        );
        square.position.set(
          (file - 3.5) * SQUARE,
          CHESS.tableTopY + 0.048,
          (3.5 - rank) * SQUARE,
        );
        square.receiveShadow = true;
        this.group.add(square);
      }
    }

    // Thin brass border inlay.
    for (const [x, z, w, d] of [
      [0, 0.68, 1.36, 0.012],
      [0, -0.68, 1.36, 0.012],
      [0.68, 0, 0.012, 1.36],
      [-0.68, 0, 0.012, 1.36],
    ]) {
      const inlay = new THREE.Mesh(new THREE.BoxGeometry(w, 0.008, d), materials.gold);
      inlay.position.set(x, BOARD_SURFACE - 0.006, z);
      this.group.add(inlay);
    }

    const ringGeometry = new THREE.RingGeometry(SQUARE * 0.34, SQUARE * 0.47, 28);
    this.selectionRing = new THREE.Mesh(
      ringGeometry,
      new THREE.MeshBasicMaterial({
        color: 0xffd88a,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.position.y = BOARD_SURFACE + 0.006;
    this.selectionRing.visible = false;
    this.group.add(this.selectionRing);

    this.dotMaterial = new THREE.MeshBasicMaterial({
      color: 0xffe3a6,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const dotGeometry = new THREE.CircleGeometry(0.038, 16);
    dotGeometry.rotateX(-Math.PI / 2);
    this.moveDots = new THREE.InstancedMesh(dotGeometry, this.dotMaterial, 32);
    this.moveDots.count = 0;
    this.moveDots.frustumCulled = false;
    this.group.add(this.moveDots);

    this.pieceRoot.position.set(0, 0, 0);
    this.group.add(this.pieceRoot);

    this.warmLight = new THREE.PointLight(0xffc078, 0.9, 12, 2);
    this.warmLight.position.set(0, 6.25, 0);
    this.group.add(this.warmLight);

    this.resetBoard();
  }

  private buildGazebo(): void {
    const materials = this.materials;

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(4.35, 4.35, 0.18, 24),
      materials.teak,
    );
    platform.position.set(0, FLOOR_Y - 0.09, 0);
    platform.receiveShadow = true;
    platform.castShadow = true;
    this.group.add(platform);

    const floorRug = new THREE.Mesh(new THREE.CircleGeometry(2.45, 36), materials.rug);
    floorRug.rotation.x = -Math.PI / 2;
    floorRug.position.set(0, FLOOR_Y + 0.012, 0);
    floorRug.receiveShadow = true;
    this.group.add(floorRug);

    const postCount = 8;
    const radius = 3.95;
    for (let i = 0; i < postCount; i += 1) {
      const angle = (i / postCount) * Math.PI * 2;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.135, 3.35, 8),
        materials.bamboo,
      );
      post.position.set(Math.cos(angle) * radius, FLOOR_Y + 1.68, Math.sin(angle) * radius);
      post.castShadow = true;
      post.receiveShadow = true;
      this.group.add(post);

      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.24, 0.12, 8),
        materials.mossRock,
      );
      foot.position.set(Math.cos(angle) * radius, FLOOR_Y + 0.06, Math.sin(angle) * radius);
      this.group.add(foot);

      const apex = new THREE.Vector3(0, FLOOR_Y + 3.3 + 1.72, 0);
      const top = new THREE.Vector3(
        Math.cos(angle) * radius,
        FLOOR_Y + 3.28,
        Math.sin(angle) * radius,
      );
      this.group.add(createStrut(top, apex, 0.045, materials.bamboo));
    }

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.09, 8, 64),
      materials.darkWood,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, FLOOR_Y + 3.27, 0);
    ring.castShadow = true;
    this.group.add(ring);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.95, 2.05, 8, 2), materials.thatch);
    roof.position.set(0, FLOOR_Y + 3.3 + 1.02, 0);
    roof.rotation.y = Math.PI / 8;
    roof.castShadow = true;
    roof.receiveShadow = true;
    this.group.add(roof);

    const finial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.18, 0.72, 8),
      materials.darkWood,
    );
    finial.position.set(0, FLOOR_Y + 6.55, 0);
    this.group.add(finial);

    // Airy sheer curtains with a gentle sculpted drape.
    const curtainGeometry = new THREE.PlaneGeometry(2.82, 2.5, 8, 10);
    const curtainPosition = curtainGeometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < curtainPosition.count; i += 1) {
      const x = curtainPosition.getX(i);
      const y = curtainPosition.getY(i);
      const drape = Math.sin(x * 2.4) * 0.11 * ((1.25 - y) / 2.5);
      curtainPosition.setZ(i, drape);
    }
    curtainPosition.needsUpdate = true;
    curtainGeometry.computeVertexNormals();

    const curtainAngles = [Math.PI / 8, Math.PI * 3 / 8, Math.PI * 5 / 8, Math.PI * 7 / 8, Math.PI * 9 / 8, Math.PI * 13 / 8];
    curtainAngles.forEach((angle, index) => {
      const curtain = new THREE.Mesh(curtainGeometry, materials.curtain);
      const chordRadius = radius * Math.cos(Math.PI / postCount);
      const baseY = -(angle + Math.PI / 2);
      curtain.position.set(
        Math.cos(angle) * chordRadius,
        FLOOR_Y + 1.48,
        Math.sin(angle) * chordRadius,
      );
      curtain.rotation.y = baseY;
      curtain.renderOrder = 2;
      this.group.add(curtain);
      this.curtains.push({ mesh: curtain, baseY, baseZ: 0, phase: index * 1.31 });
    });

    // Table and pedestal.
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 0.12, 1.92),
      materials.walnut,
    );
    tableTop.position.set(0, CHESS.tableTopY - 0.06, 0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    this.group.add(tableTop);

    const tableInlay = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.012, 32),
      materials.marble,
    );
    tableInlay.position.set(0, CHESS.tableTopY + 0.006, 0);
    this.group.add(tableInlay);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.52, 0.72, 16),
      materials.darkWood,
    );
    pedestal.position.set(0, CHESS.tableTopY - 0.12 - 0.36, 0);
    pedestal.castShadow = true;
    this.group.add(pedestal);

    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.74, 0.12, 16),
      materials.darkWood,
    );
    tableBase.position.set(0, FLOOR_Y + 0.06, 0);
    tableBase.castShadow = true;
    this.group.add(tableBase);

    // Floor cushions at the four sides.
    const cushionGeometry = new THREE.CylinderGeometry(0.43, 0.46, 0.18, 18);
    for (let i = 0; i < 4; i += 1) {
      const angle = Math.PI / 4 + (i * Math.PI) / 2;
      const cushion = new THREE.Mesh(cushionGeometry, materials.cushion);
      cushion.position.set(Math.cos(angle) * 1.48, FLOOR_Y + 0.09, Math.sin(angle) * 1.48);
      cushion.castShadow = true;
      cushion.receiveShadow = true;
      this.group.add(cushion);

      const piping = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.035, 6, 24),
        materials.fabric,
      );
      piping.rotation.x = Math.PI / 2;
      piping.position.set(cushion.position.x, FLOOR_Y + 0.185, cushion.position.z);
      this.group.add(piping);
    }

    // A small candle bowl on the table corner.
    const candleBowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.1, 0.07, 14),
      materials.terracotta,
    );
    candleBowl.position.set(0.8, CHESS.tableTopY + 0.035, 0.8);
    this.group.add(candleBowl);
    const candle = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 10, 8),
      materials.lanternGlow,
    );
    candle.position.set(0.8, CHESS.tableTopY + 0.12, 0.8);
    this.group.add(candle);
  }

  private squareToLocal(file: number, rank: number, y = BOARD_SURFACE): THREE.Vector3 {
    return new THREE.Vector3((file - 3.5) * SQUARE, y, (3.5 - rank) * SQUARE);
  }

  private addPiece(type: PieceType, color: PieceColor, file: number, rank: number): void {
    const group = new THREE.Group();
    const piece: Piece = {
      id: `${color}-${type}-${file}-${rank}-${this.pieceCounter++}`,
      type,
      color,
      file,
      rank,
      group,
      hasMoved: false,
      captured: false,
    };
    group.userData.pieceId = piece.id;
    group.position.copy(this.squareToLocal(file, rank));
    group.rotation.y = color === 'white' ? 0 : Math.PI;
    this.buildPieceVisual(piece);
    this.pieceRoot.add(group);
    this.pieceById.set(piece.id, piece);
    this.board[rank][file] = piece;
  }

  private buildPieceVisual(piece: Piece): void {
    while (piece.group.children.length > 0) {
      piece.group.remove(piece.group.children[0]);
    }
    const material = piece.color === 'white' ? this.materials.chessLight : this.materials.chessDark;
    const add = (geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.pieceId = piece.id;
      piece.group.add(mesh);
      return mesh;
    };

    switch (piece.type) {
      case 'p': {
        add(this.geo.pawn);
        add(this.geo.pawnHead, 0, 0.222, 0);
        break;
      }
      case 'r': {
        add(this.geo.rookBase);
        add(this.geo.rookTower, 0, 0.165, 0);
        add(this.geo.rookCap, 0, 0.24, 0);
        for (let i = 0; i < 6; i += 1) {
          const angle = (i / 6) * Math.PI * 2;
          add(this.geo.merlon, Math.cos(angle) * 0.039, 0.273, Math.sin(angle) * 0.039);
        }
        break;
      }
      case 'n': {
        add(this.geo.knightBase);
        const neck = add(this.geo.knightNeck, 0, 0.158, -0.012);
        neck.rotation.x = -0.28;
        const head = add(this.geo.knightHead, 0, 0.238, -0.048);
        head.scale.set(0.074, 0.094, 0.125);
        const snout = add(this.geo.knightSnout, 0, 0.213, -0.115);
        snout.scale.set(0.058, 0.058, 0.09);
        for (const side of [-1, 1]) {
          const ear = add(this.geo.knightEar, side * 0.023, 0.305, -0.03);
          ear.rotation.z = side * -0.14;
        }
        const mane = add(this.geo.knightMane, 0, 0.225, 0.025);
        mane.rotation.x = -0.18;
        break;
      }
      case 'b': {
        add(this.geo.bishop);
        add(this.geo.bishopHead, 0, 0.298, 0);
        add(this.geo.bishopTip, 0, 0.34, 0);
        break;
      }
      case 'q': {
        add(this.geo.queen);
        add(this.geo.queenCrown, 0, 0.282, 0);
        for (let i = 0; i < 6; i += 1) {
          const angle = (i / 6) * Math.PI * 2;
          add(this.geo.queenPearl, Math.cos(angle) * 0.047, 0.304, Math.sin(angle) * 0.047);
        }
        add(this.geo.queenTop, 0, 0.32, 0);
        break;
      }
      case 'k': {
        add(this.geo.king);
        add(this.geo.kingCrown, 0, 0.292, 0);
        add(this.geo.crossV, 0, 0.378, 0);
        add(this.geo.crossH, 0, 0.365, 0);
        break;
      }
      default:
        break;
    }
  }

  private getPieceAt(file: number, rank: number): Piece | null {
    if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
    return this.board[rank][file];
  }

  private resetBoard(): void {
    for (let rank = 0; rank < 8; rank += 1) {
      this.board[rank] = new Array<Piece | null>(8).fill(null);
    }
    while (this.pieceRoot.children.length > 0) {
      this.pieceRoot.remove(this.pieceRoot.children[0]);
    }
    this.pieceById.clear();
    this.animations.length = 0;
    this.pieceCounter = 0;
    this.turn = 'white';
    this.selected = null;
    this.legalMoves = [];
    this.gameOver = false;
    this.selectionRing.visible = false;
    this.moveDots.count = 0;

    const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
    for (let file = 0; file < 8; file += 1) {
      this.addPiece(backRank[file], 'white', file, 0);
      this.addPiece('p', 'white', file, 1);
      this.addPiece('p', 'black', file, 6);
      this.addPiece(backRank[file], 'black', file, 7);
    }
    this.statusMessage = 'White to move';
    this.emitStatus();
  }

  reset(): void {
    this.resetBoard();
  }

  private emitStatus(): void {
    this.onStatus({
      turn: this.turn,
      selected: this.selected ? this.selected.id : null,
      inCheck: !this.gameOver && this.isInCheck(this.turn),
      message: this.statusMessage,
    });
  }

  private isSquareAttacked(file: number, rank: number, byColor: PieceColor): boolean {
    const pawnDirection = byColor === 'white' ? 1 : -1;
    for (const df of [-1, 1]) {
      const pawn = this.getPieceAt(file + df, rank - pawnDirection);
      if (pawn && pawn.color === byColor && pawn.type === 'p') return true;
    }

    const knightOffsets = [
      [1, 2], [2, 1], [-1, 2], [-2, 1],
      [1, -2], [2, -1], [-1, -2], [-2, -1],
    ];
    for (const [df, dr] of knightOffsets) {
      const knight = this.getPieceAt(file + df, rank + dr);
      if (knight && knight.color === byColor && knight.type === 'n') return true;
    }

    for (const df of [-1, 0, 1]) {
      for (const dr of [-1, 0, 1]) {
        if (df === 0 && dr === 0) continue;
        const king = this.getPieceAt(file + df, rank + dr);
        if (king && king.color === byColor && king.type === 'k') return true;
      }
    }

    const diagonals: Array<[number, number]> = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [df, dr] of diagonals) {
      let f = file + df;
      let r = rank + dr;
      while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
        const piece = this.getPieceAt(f, r);
        if (piece) {
          if (piece.color === byColor && (piece.type === 'b' || piece.type === 'q')) return true;
          break;
        }
        f += df;
        r += dr;
      }
    }

    const orthogonals: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [df, dr] of orthogonals) {
      let f = file + df;
      let r = rank + dr;
      while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
        const piece = this.getPieceAt(f, r);
        if (piece) {
          if (piece.color === byColor && (piece.type === 'r' || piece.type === 'q')) return true;
          break;
        }
        f += df;
        r += dr;
      }
    }

    return false;
  }

  private findKing(color: PieceColor): Piece | null {
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) {
        const piece = this.board[rank][file];
        if (piece && piece.color === color && piece.type === 'k') return piece;
      }
    }
    return null;
  }

  private isInCheck(color: PieceColor): boolean {
    const king = this.findKing(color);
    if (!king) return false;
    return this.isSquareAttacked(king.file, king.rank, color === 'white' ? 'black' : 'white');
  }

  private getPseudoMoves(piece: Piece): MoveTarget[] {
    const moves: MoveTarget[] = [];
    const add = (file: number, rank: number) => {
      if (file < 0 || file > 7 || rank < 0 || rank > 7) return;
      const target = this.getPieceAt(file, rank);
      if (!target || target.color !== piece.color) moves.push({ file, rank });
    };

    if (piece.type === 'p') {
      const direction = piece.color === 'white' ? 1 : -1;
      const startRank = piece.color === 'white' ? 1 : 6;
      if (!this.getPieceAt(piece.file, piece.rank + direction)) {
        add(piece.file, piece.rank + direction);
        const twoRank = piece.rank + direction * 2;
        if (piece.rank === startRank && !this.getPieceAt(piece.file, twoRank)) {
          add(piece.file, twoRank);
        }
      }
      for (const df of [-1, 1]) {
        const target = this.getPieceAt(piece.file + df, piece.rank + direction);
        if (target && target.color !== piece.color) add(piece.file + df, piece.rank + direction);
      }
    } else if (piece.type === 'n') {
      for (const [df, dr] of [
        [1, 2], [2, 1], [-1, 2], [-2, 1],
        [1, -2], [2, -1], [-1, -2], [-2, -1],
      ]) {
        add(piece.file + df, piece.rank + dr);
      }
    } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
      const directions: Array<[number, number]> = [];
      if (piece.type === 'b' || piece.type === 'q') {
        directions.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
      }
      if (piece.type === 'r' || piece.type === 'q') {
        directions.push([1, 0], [-1, 0], [0, 1], [0, -1]);
      }
      for (const [df, dr] of directions) {
        let f = piece.file + df;
        let r = piece.rank + dr;
        while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
          const target = this.getPieceAt(f, r);
          if (!target) {
            moves.push({ file: f, rank: r });
          } else {
            if (target.color !== piece.color) moves.push({ file: f, rank: r });
            break;
          }
          f += df;
          r += dr;
        }
      }
    } else if (piece.type === 'k') {
      for (const df of [-1, 0, 1]) {
        for (const dr of [-1, 0, 1]) {
          if (df === 0 && dr === 0) continue;
          add(piece.file + df, piece.rank + dr);
        }
      }
      const enemy: PieceColor = piece.color === 'white' ? 'black' : 'white';
      const homeRank = piece.color === 'white' ? 0 : 7;
      if (
        piece.file === 4 &&
        piece.rank === homeRank &&
        !piece.hasMoved &&
        !this.isInCheck(piece.color)
      ) {
        const rookKingSide = this.getPieceAt(7, homeRank);
        if (
          rookKingSide &&
          rookKingSide.type === 'r' &&
          rookKingSide.color === piece.color &&
          !rookKingSide.hasMoved &&
          !this.getPieceAt(5, homeRank) &&
          !this.getPieceAt(6, homeRank) &&
          !this.isSquareAttacked(5, homeRank, enemy) &&
          !this.isSquareAttacked(6, homeRank, enemy)
        ) {
          moves.push({ file: 6, rank: homeRank });
        }
        const rookQueenSide = this.getPieceAt(0, homeRank);
        if (
          rookQueenSide &&
          rookQueenSide.type === 'r' &&
          rookQueenSide.color === piece.color &&
          !rookQueenSide.hasMoved &&
          !this.getPieceAt(1, homeRank) &&
          !this.getPieceAt(2, homeRank) &&
          !this.getPieceAt(3, homeRank) &&
          !this.isSquareAttacked(3, homeRank, enemy) &&
          !this.isSquareAttacked(2, homeRank, enemy)
        ) {
          moves.push({ file: 2, rank: homeRank });
        }
      }
    }

    return moves;
  }

  private wouldLeaveKingInCheck(piece: Piece, target: MoveTarget): boolean {
    const fromFile = piece.file;
    const fromRank = piece.rank;
    const captured = this.getPieceAt(target.file, target.rank);
    const castling = piece.type === 'k' && Math.abs(target.file - fromFile) === 2;
    const rookFromFile = target.file > fromFile ? 7 : 0;
    const rookToFile = target.file > fromFile ? 5 : 3;
    const rook = castling ? this.getPieceAt(rookFromFile, fromRank) : null;

    this.board[fromRank][fromFile] = null;
    this.board[target.rank][target.file] = piece;
    piece.file = target.file;
    piece.rank = target.rank;
    if (castling && rook) {
      this.board[fromRank][rookFromFile] = null;
      this.board[fromRank][rookToFile] = rook;
      rook.file = rookToFile;
    }

    const inCheck = this.isInCheck(piece.color);

    this.board[target.rank][target.file] = captured;
    this.board[fromRank][fromFile] = piece;
    piece.file = fromFile;
    piece.rank = fromRank;
    if (castling && rook) {
      this.board[fromRank][rookToFile] = null;
      this.board[fromRank][rookFromFile] = rook;
      rook.file = rookFromFile;
    }

    return inCheck;
  }

  private getLegalMoves(piece: Piece): MoveTarget[] {
    return this.getPseudoMoves(piece).filter((move) => !this.wouldLeaveKingInCheck(piece, move));
  }

  private hasAnyLegalMove(color: PieceColor): boolean {
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) {
        const piece = this.board[rank][file];
        if (piece && piece.color === color && this.getLegalMoves(piece).length > 0) {
          return true;
        }
      }
    }
    return false;
  }

  private selectPiece(piece: Piece | null): void {
    this.selected = piece;
    this.legalMoves = piece ? this.getLegalMoves(piece) : [];
    if (piece) {
      this.selectionRing.position.set(
        (piece.file - 3.5) * SQUARE,
        BOARD_SURFACE + 0.006,
        (3.5 - piece.rank) * SQUARE,
      );
      this.selectionRing.visible = true;
    } else {
      this.selectionRing.visible = false;
    }

    const dummy = new THREE.Object3D();
    this.legalMoves.forEach((move, index) => {
      const capture = Boolean(this.getPieceAt(move.file, move.rank));
      dummy.position.set(
        (move.file - 3.5) * SQUARE,
        BOARD_SURFACE + 0.008,
        (3.5 - move.rank) * SQUARE,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(capture ? 1.45 : 1);
      dummy.updateMatrix();
      this.moveDots.setMatrixAt(index, dummy.matrix);
    });
    this.moveDots.count = this.legalMoves.length;
    this.moveDots.instanceMatrix.needsUpdate = true;

    if (piece) {
      this.statusMessage = `${piece.color === 'white' ? 'White' : 'Black'} to move — choose a square`;
    } else {
      this.statusMessage = `${this.turn === 'white' ? 'White' : 'Black'} to move`;
    }
    this.emitStatus();
  }

  private animatePiece(piece: Piece, toFile: number, toRank: number): void {
    const from = piece.group.position.clone();
    const to = this.squareToLocal(toFile, toRank);
    this.animations.push({
      piece,
      from,
      to,
      start: this.elapsed,
      duration: 0.3,
    });
  }

  private performMove(piece: Piece, target: MoveTarget): void {
    const fromFile = piece.file;
    const fromRank = piece.rank;
    const captured = this.getPieceAt(target.file, target.rank);

    this.selected = null;
    this.legalMoves = [];
    this.selectionRing.visible = false;
    this.moveDots.count = 0;

    if (captured) {
      captured.captured = true;
      this.board[captured.rank][captured.file] = null;
      this.pieceRoot.remove(captured.group);
      this.pieceById.delete(captured.id);
    }

    if (piece.type === 'k' && Math.abs(target.file - fromFile) === 2) {
      const rookFromFile = target.file > fromFile ? 7 : 0;
      const rookToFile = target.file > fromFile ? 5 : 3;
      const rook = this.getPieceAt(rookFromFile, fromRank);
      if (rook) {
        this.board[fromRank][rookFromFile] = null;
        this.board[fromRank][rookToFile] = rook;
        rook.file = rookToFile;
        rook.hasMoved = true;
        this.animatePiece(rook, rookToFile, fromRank);
      }
    }

    this.board[fromRank][fromFile] = null;
    this.board[target.rank][target.file] = piece;
    piece.file = target.file;
    piece.rank = target.rank;
    piece.hasMoved = true;

    if (piece.type === 'p' && (piece.color === 'white' ? target.rank === 7 : target.rank === 0)) {
      piece.type = 'q';
      this.buildPieceVisual(piece);
    }

    this.animatePiece(piece, target.file, target.rank);
    this.onClack();

    this.turn = this.turn === 'white' ? 'black' : 'white';
    const inCheck = this.isInCheck(this.turn);
    const hasMoves = this.hasAnyLegalMove(this.turn);
    if (!hasMoves) {
      this.gameOver = true;
      const winner = this.turn === 'white' ? 'Black' : 'White';
      this.statusMessage = inCheck
        ? `Checkmate — ${winner} wins`
        : 'Stalemate — a peaceful draw';
    } else {
      this.statusMessage = inCheck
        ? `Check! ${this.turn === 'white' ? 'White' : 'Black'} to move`
        : `${this.turn === 'white' ? 'White' : 'Black'} to move`;
    }
    this.emitStatus();
  }

  handlePointerDown(raycaster: THREE.Raycaster): boolean {
    const hits = raycaster.intersectObjects(this.pieceRoot.children, true);
    let clickedPiece: Piece | null = null;
    for (const hit of hits) {
      let object: THREE.Object3D | null = hit.object;
      while (object && !object.userData.pieceId) object = object.parent;
      if (object) {
        const piece = this.pieceById.get(object.userData.pieceId as string);
        if (piece && !piece.captured) {
          clickedPiece = piece;
          break;
        }
      }
    }

    const boardPoint = new THREE.Vector3();
    const onBoard = raycaster.ray.intersectPlane(this.boardPlane, boardPoint) !== null;
    let clickedSquare: MoveTarget | null = null;
    if (onBoard) {
      const localX = boardPoint.x - CHESS.x;
      const localZ = boardPoint.z - CHESS.z;
      if (Math.abs(localX) <= HALF_BOARD && Math.abs(localZ) <= HALF_BOARD) {
        const file = Math.floor((localX + HALF_BOARD) / SQUARE);
        const rank = Math.floor((HALF_BOARD - localZ) / SQUARE);
        if (file >= 0 && file <= 7 && rank >= 0 && rank <= 7) {
          clickedSquare = { file, rank };
        }
      }
    }

    if (this.gameOver) {
      if (this.selected) {
        this.selectPiece(null);
        return true;
      }
      return false;
    }

    if (clickedPiece && clickedPiece.color === this.turn) {
      if (this.selected && this.selected.id === clickedPiece.id) {
        this.selectPiece(null);
      } else {
        this.selectPiece(clickedPiece);
      }
      return true;
    }

    if (this.selected) {
      if (
        clickedSquare &&
        this.legalMoves.some(
          (move) => move.file === clickedSquare!.file && move.rank === clickedSquare!.rank,
        )
      ) {
        this.performMove(this.selected, clickedSquare);
        return true;
      }
      if (clickedSquare) {
        this.selectPiece(null);
        return true;
      }
      return false;
    }

    if (clickedSquare) {
      return true;
    }
    return false;
  }

  update(elapsed: number, lantern: number): void {
    this.elapsed = elapsed;

    for (let i = this.animations.length - 1; i >= 0; i -= 1) {
      const animation = this.animations[i];
      const t = Math.min(1, Math.max(0, (elapsed - animation.start) / animation.duration));
      const eased = t * t * (3 - 2 * t);
      animation.piece.group.position.lerpVectors(animation.from, animation.to, eased);
      animation.piece.group.position.y = BOARD_SURFACE + Math.sin(t * Math.PI) * 0.075;
      if (t >= 1) {
        animation.piece.group.position.copy(animation.to);
        this.animations.splice(i, 1);
      }
    }

    for (const curtain of this.curtains) {
      curtain.mesh.rotation.y = curtain.baseY + Math.sin(elapsed * 0.72 + curtain.phase) * 0.07;
      curtain.mesh.rotation.z = Math.sin(elapsed * 0.95 + curtain.phase * 1.4) * 0.035;
    }

    this.warmLight.intensity = 0.22 + lantern * 1.28;
    this.selectionRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.055);
    this.dotMaterial.opacity = 0.68 + Math.sin(elapsed * 4.5) * 0.2;
  }
}
