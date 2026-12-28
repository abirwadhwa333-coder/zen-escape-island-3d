import * as THREE from 'three';
import { hash3 } from './noise';

export function createRockGeometry(radius = 1, detail = 2, seed = 1): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(radius, detail);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const noise = 0.82 + 0.32 * hash3(x * 2.7 + seed, y * 3.1 + seed * 0.7, z * 2.3 + seed * 1.3);
    const flatten = y < 0 ? 0.72 : 1;
    position.setXYZ(i, x * noise, y * noise * flatten, z * noise);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function applyShadows(object: THREE.Object3D, cast = true, receive = true): void {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export function createTube(
  points: THREE.Vector3[],
  radius: number,
  material: THREE.Material,
  tubularSegments = 48,
  radialSegments = 8,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  return new THREE.Mesh(geometry, material);
}

export function createRope(
  from: THREE.Vector3,
  to: THREE.Vector3,
  sag: number,
  radius: number,
  material: THREE.Material,
  segments = 18,
): THREE.Mesh {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i += 1) {
    const t = i / 6;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    points.push(p);
  }
  return createTube(points, radius, material, segments, 6);
}

export function disposeObject(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh) && !(child instanceof THREE.Points)) return;
    const geometry = child.geometry;
    geometry?.dispose();
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (!material) continue;
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) {
          value.dispose();
        }
      }
      material.dispose();
    }
  });
}
