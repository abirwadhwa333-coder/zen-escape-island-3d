import * as THREE from 'three';
import { clamp, hash2, mulberry32, tileFbm } from './noise';

type ColorFn = (u: number, v: number) => [number, number, number];
type HeightFn = (u: number, v: number) => number;

export interface ProceduralTextures {
  sand: THREE.CanvasTexture;
  sandNormal: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  rock: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  bamboo: THREE.CanvasTexture;
  bambooNormal: THREE.CanvasTexture;
  marble: THREE.CanvasTexture;
  marbleNormal: THREE.CanvasTexture;
  fabric: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  detail: THREE.CanvasTexture;
  detailNormal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  caustics: THREE.CanvasTexture;
  leafSpray: THREE.CanvasTexture;
}

function createCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire a 2D canvas context for procedural textures.');
  }
  return { canvas, ctx };
}

function createDataTexture(
  size: number,
  colorSpace: THREE.ColorSpace,
  anisotropy: number,
  fn: ColorFn,
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(size);
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const [r, g, b] = fn(u, v);
      const index = (y * size + x) * 4;
      image.data[index] = clamp(Math.round(r), 0, 255);
      image.data[index + 1] = clamp(Math.round(g), 0, 255);
      image.data[index + 2] = clamp(Math.round(b), 0, 255);
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = colorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createNormalMap(
  size: number,
  anisotropy: number,
  heightFn: HeightFn,
  strength: number,
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(size);
  const image = ctx.createImageData(size, size);
  const step = 1 / size;
  const wrap = (value: number) => ((value % 1) + 1) % 1;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const left = heightFn(wrap(u - step), v);
      const right = heightFn(wrap(u + step), v);
      const down = heightFn(u, wrap(v - step));
      const up = heightFn(u, wrap(v + step));
      const dx = (right - left) * strength;
      const dy = (up - down) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1;
      const length = Math.hypot(nx, ny, nz) || 1;
      nx /= length;
      ny /= length;
      nz /= length;
      const index = (y * size + x) * 4;
      image.data[index] = clamp(Math.round((nx * 0.5 + 0.5) * 255), 0, 255);
      image.data[index + 1] = clamp(Math.round((ny * 0.5 + 0.5) * 255), 0, 255);
      image.data[index + 2] = clamp(Math.round((nz * 0.5 + 0.5) * 255), 0, 255);
      image.data[index + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createLeafSprayTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas(size);
  const random = mulberry32(8472);

  ctx.clearRect(0, 0, size, size);
  ctx.lineJoin = 'round';

  const leaf = (x: number, y: number, angle: number, length: number, width: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const hue = 86 + random() * 28;
    const saturation = 30 + random() * 22;
    const lightness = 23 + random() * 24;
    ctx.fillStyle = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    ctx.beginPath();
    ctx.moveTo(-length * 0.5, 0);
    ctx.bezierCurveTo(-length * 0.22, -width * 0.55, length * 0.24, -width * 0.5, length * 0.5, 0);
    ctx.bezierCurveTo(length * 0.22, width * 0.5, -length * 0.22, width * 0.55, -length * 0.5, 0);
    ctx.closePath();
    ctx.fill();

    // A soft sunlit half and a thin midrib give each leaf some depth.
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = 'hsl(72, 55%, 68%)';
    ctx.beginPath();
    ctx.moveTo(-length * 0.48, 0);
    ctx.bezierCurveTo(-length * 0.2, -width * 0.48, length * 0.22, -width * 0.44, length * 0.48, 0);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = 'hsl(72, 35%, 62%)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-length * 0.46, 0);
    ctx.lineTo(length * 0.46, 0);
    ctx.stroke();
    ctx.restore();
  };

  // A layered spray of overlapping leaves, kept inside the square so cards
  // never show a hard clipped edge.
  for (let i = 0; i < 48; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 0.33 * size;
    leaf(
      size * 0.5 + Math.cos(angle) * radius,
      size * 0.5 + Math.sin(angle) * radius,
      random() * Math.PI * 2,
      0.2 * size + random() * 0.12 * size,
      0.1 * size + random() * 0.06 * size,
    );
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const size = 256;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const sandHeight: HeightFn = (u, v) =>
    0.5 +
    0.22 *
      Math.sin((v * 14 + tileFbm(u * 5, v * 5, 5, 3) * 2.5) * Math.PI * 2) +
    0.08 * tileFbm(u * 18, v * 18, 18, 3);

  const grassHeight: HeightFn = (u, v) =>
    0.55 * tileFbm(u * 8, v * 8, 8, 4) + 0.25 * tileFbm(u * 24, v * 24, 24, 3);

  const rockHeight: HeightFn = (u, v) =>
    0.45 * tileFbm(u * 6, v * 6, 6, 4) +
    0.35 *
      Math.abs(Math.sin((v * 7 + tileFbm(u * 4, v * 4, 4, 3) * 3) * Math.PI * 2)) +
    0.1 * tileFbm(u * 20, v * 20, 20, 3);

  const woodHeight: HeightFn = (u, v) =>
    0.5 +
    0.28 * Math.sin((v * 22 + tileFbm(u * 3, v * 3, 3, 3) * 3) * Math.PI * 2) +
    0.12 * tileFbm(u * 30, v * 30, 30, 3);

  const bambooNode = (v: number) => {
    const r = ((v * 4) % 1 + 1) % 1;
    return Math.exp(-((Math.min(r, 1 - r) / 0.055) ** 2));
  };

  const bambooHeight: HeightFn = (u, v) =>
    0.5 +
    0.25 * Math.sin((u * 33 + tileFbm(u * 4, v * 4, 4, 3) * 2) * Math.PI * 2) -
    bambooNode(v) * 0.45 +
    0.08 * tileFbm(u * 22, v * 22, 22, 2);

  const marbleHeight: HeightFn = (u, v) =>
    0.5 +
    0.18 * tileFbm(u * 4, v * 4, 4, 4) +
    0.12 * Math.sin((u + v) * Math.PI * 2 * 3 + tileFbm(u * 3, v * 3, 3, 3) * 2);

  const fabricHeight: HeightFn = (u, v) =>
    0.5 +
    0.25 * Math.sin(u * Math.PI * 2 * 32) * Math.sin(v * Math.PI * 2 * 32) +
    0.1 * tileFbm(u * 12, v * 12, 12, 2);

  const sand = createDataTexture(size, THREE.SRGBColorSpace, anisotropy, (u, v) => {
    const n = tileFbm(u * 10, v * 10, 10, 4);
    const ripple = Math.sin((v * 16 + tileFbm(u * 5, v * 5, 5, 3) * 2.2) * Math.PI * 2);
    const speck = (hash2(Math.floor(u * 256), Math.floor(v * 256)) - 0.5) * 14;
    const base = 202 + n * 30 + ripple * 7 + speck;
    return [base + 10, base - 12, base - 42];
  });

  const sandNormal = createNormalMap(size, anisotropy, sandHeight, 1.8);

  const grass = createDataTexture(size, THREE.SRGBColorSpace, anisotropy, (u, v) => {
    const n = tileFbm(u * 8, v * 8, 8, 4);
    const m = tileFbm(u * 22, v * 22, 22, 3);
    const dry = tileFbm(u * 3 + 7.4, v * 3 + 2.1, 3, 2);
    return [
      58 + n * 42 + m * 18 + dry * 22,
      86 + n * 48 + m * 24 + dry * 10,
      36 + n * 24 + m * 12,
    ];
  });

  const grassNormal = createNormalMap(size, anisotropy, grassHeight, 2.4);

  const rock = createDataTexture(size, THREE.SRGBColorSpace, anisotropy, (u, v) => {
    const n = tileFbm(u * 6, v * 6, 6, 4);
    const strata = Math.sin((v * 8 + n * 2.5) * Math.PI * 2);
    const base = 88 + n * 50 + strata * 14;
    return [base + 8, base + 2, base - 10];
  });

  const rockNormal = createNormalMap(size, anisotropy, rockHeight, 2.8);

  const wood = createDataTexture(size, THREE.SRGBColorSpace, anisotropy, (u, v) => {
    const n = tileFbm(u * 3, v * 3, 3, 3);
    const grain = Math.sin((v * 20 + n * 3) * Math.PI * 2);
    const base = 98 + grain * 26 + n * 34;
    return [base + 34, base + 4, base - 26];
  });

  const woodNormal = createNormalMap(size, anisotropy, woodHeight, 2.2);

  const bamboo = createDataTexture(size, THREE.SRGBColorSpace, anisotropy, (u, v) => {
    const n = tileFbm(u * 4, v * 4, 4, 3);
    const fiber = Math.sin((u * 30 + n * 1.5) * Math.PI * 2);
    const node = bambooNode(v);
    const base = 126 + fiber * 18 + n * 28 - node * 62;
    return [base + 8, base + 12, base - 54];
  });

  const bambooNormal = createNormalMap(size, anisotropy, bambooHeight, 2.6);

  const marble = createDataTexture(size, THREE.SRGBColorSpace, anisotropy, (u, v) => {
    const n = tileFbm(u * 4, v * 4, 4, 4);
    const vein = Math.pow(
      1 - Math.abs(Math.sin((u * 2 + v * 3 + n * 1.8) * Math.PI * 2)),
      10,
    );
    const base = 222 + n * 20 - vein * 52;
    return [base + 4, base + 2, base];
  });

  const marbleNormal = createNormalMap(size, anisotropy, marbleHeight, 1.2);

  const fabric = createDataTexture(size, THREE.SRGBColorSpace, anisotropy, (u, v) => {
    const weave = Math.sin(u * Math.PI * 2 * 40) * Math.sin(v * Math.PI * 2 * 40);
    const n = tileFbm(u * 8, v * 8, 8, 2);
    const base = 214 + n * 18 + weave * 10;
    return [base + 12, base, base - 22];
  });

  const fabricNormal = createNormalMap(size, anisotropy, fabricHeight, 1.6);

  const detail = createDataTexture(size, THREE.SRGBColorSpace, anisotropy, (u, v) => {
    const n = tileFbm(u * 8, v * 8, 8, 4);
    const fine = tileFbm(u * 32, v * 32, 32, 2);
    const value = 182 + n * 52 + fine * 16;
    return [value, value, value];
  });

  const detailNormal = createNormalMap(
    size,
    anisotropy,
    (u, v) => 0.65 * tileFbm(u * 8, v * 8, 8, 4) + 0.35 * tileFbm(u * 28, v * 28, 28, 3),
    3.0,
  );

  const roughness = createDataTexture(size, THREE.NoColorSpace, anisotropy, (u, v) => {
    const n = tileFbm(u * 8, v * 8, 8, 4);
    const value = 150 + n * 82;
    return [value, value, value];
  });

  const caustics = createDataTexture(size, THREE.NoColorSpace, anisotropy, (u, v) => {
    const n = tileFbm(u * 3, v * 3, 3, 3);
    const a = Math.sin(
      u * Math.PI * 2 * 4 + Math.sin(v * Math.PI * 2 * 3 + n * 2) * 1.8,
    );
    const b = Math.sin(
      v * Math.PI * 2 * 4 + Math.sin(u * Math.PI * 2 * 3 + n * 2) * 1.8,
    );
    const c = Math.pow(Math.abs(a * b), 2.2) * 1.8;
    const d = Math.pow(Math.abs(Math.sin((u + v) * Math.PI * 2 * 5 + n * 2)), 6) * 0.5;
    const value = clamp((c + d) * 180, 0, 255);
    return [value, value, value];
  });

  const leafSpray = createLeafSprayTexture(anisotropy);

  return {
    sand,
    sandNormal,
    grass,
    grassNormal,
    rock,
    rockNormal,
    wood,
    woodNormal,
    bamboo,
    bambooNormal,
    marble,
    marbleNormal,
    fabric,
    fabricNormal,
    detail,
    detailNormal,
    roughness,
    caustics,
    leafSpray,
  };
}
