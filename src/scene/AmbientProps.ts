import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import type { QualityPreset } from '../types';
import { FLAME_FRAGMENT, FLAME_VERTEX } from '../shaders/fire';
import { createRope, createRockGeometry } from '../utils/geometry';
import { createEmbers, type ParticleSystem } from '../utils/particles';
import { mulberry32 } from '../utils/noise';
import {
  FIREPIT,
  isInsideLagoon,
  LAGOON,
  terrainHeight,
} from '../utils/terrain';
import { HAMMOCK_PALMS } from './Terrain';

export interface AmbientPropsSystem {
  group: THREE.Group;
  update: (elapsed: number, night: number) => void;
}

function createTorii(materials: MaterialSet, scale = 1): THREE.Group {
  const gate = new THREE.Group();

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.21, 3.45, 12),
      materials.redLacquer,
    );
    pillar.position.set(side * 1.5, 1.78, 0);
    pillar.rotation.z = -side * 0.035;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    gate.add(pillar);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.39, 0.34, 10),
      materials.mossRock,
    );
    base.position.set(side * 1.5, 0.17, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    gate.add(base);
  }

  const lowerBeam = new THREE.Mesh(
    new THREE.BoxGeometry(3.75, 0.18, 0.22),
    materials.redLacquer,
  );
  lowerBeam.position.y = 2.95;
  lowerBeam.castShadow = true;
  gate.add(lowerBeam);

  const upperBeam = new THREE.Mesh(
    new THREE.BoxGeometry(4.45, 0.24, 0.36),
    materials.redLacquer,
  );
  upperBeam.position.y = 3.58;
  upperBeam.castShadow = true;
  gate.add(upperBeam);

  const topCap = new THREE.Mesh(
    new THREE.BoxGeometry(4.72, 0.12, 0.46),
    materials.black,
  );
  topCap.position.y = 3.76;
  topCap.castShadow = true;
  gate.add(topCap);

  for (const side of [-1, 1]) {
    const endCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.38, 0.48),
      materials.black,
    );
    endCap.position.set(side * 2.32, 3.64, 0);
    endCap.rotation.z = side * 0.08;
    endCap.castShadow = true;
    gate.add(endCap);
  }

  const tablet = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.55, 0.14),
    materials.darkWood,
  );
  tablet.position.y = 3.27;
  gate.add(tablet);
  const inlay = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.39, 0.15),
    materials.gold,
  );
  inlay.position.y = 3.27;
  gate.add(inlay);

  gate.scale.setScalar(scale);
  return gate;
}

function createPathLantern(materials: MaterialSet): THREE.Group {
  const lantern = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.16, 8),
    materials.mossRock,
  );
  base.position.y = 0.08;
  lantern.add(base);
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.115, 0.88, 8),
    materials.buddhaStone,
  );
  post.position.y = 0.6;
  lantern.add(post);
  const light = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.28, 0.3),
    materials.lanternGlow,
  );
  light.position.y = 1.16;
  lantern.add(light);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(0.34, 0.22, 6),
    materials.mossRock,
  );
  roof.position.y = 1.41;
  lantern.add(roof);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), materials.buddhaStone);
  finial.position.y = 1.55;
  lantern.add(finial);
  lantern.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return lantern;
}

function createHammockGeometry(length: number, width: number): THREE.BufferGeometry {
  const segmentsX = 26;
  const segmentsZ = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segmentsZ; iz += 1) {
    const v = iz / segmentsZ;
    for (let ix = 0; ix <= segmentsX; ix += 1) {
      const u = ix / segmentsX;
      const x = (u - 0.5) * length;
      const taper = 0.28 + 0.72 * Math.sin(Math.PI * u);
      const z = (v - 0.5) * width * taper;
      const y = -0.72 * Math.sin(Math.PI * u) - 0.035 * Math.cos((v - 0.5) * Math.PI * 3);
      positions.push(x, y, z);
      uvs.push(u, v);
      if (ix < segmentsX && iz < segmentsZ) {
        const a = iz * (segmentsX + 1) + ix;
        const b = a + 1;
        const c = a + segmentsX + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createAmbientProps(
  materials: MaterialSet,
  quality: QualityPreset,
): AmbientPropsSystem {
  const group = new THREE.Group();
  group.name = 'ambient-props';

  // Torii gates.
  const toriiMain = createTorii(materials, 1.0);
  toriiMain.position.set(0, terrainHeight(0, 17.8) + 0.02, 17.8);
  group.add(toriiMain);

  const toriiChess = createTorii(materials, 0.86);
  toriiChess.position.set(3.9, terrainHeight(3.9, 7.6) + 0.02, 7.6);
  toriiChess.rotation.y = -1.09;
  group.add(toriiChess);

  // Stepping-stone paths connecting every zone.
  const placeStones = (
    waypoints: Array<[number, number]>,
    spacing: number,
    seed: number,
  ) => {
    const curve = new THREE.CatmullRomCurve3(
      waypoints.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    );
    const length = curve.getLength();
    const count = Math.max(2, Math.round(length / spacing));
    const points = curve.getSpacedPoints(count);
    const random = mulberry32(seed);
    points.forEach((point, index) => {
      let x = point.x;
      let z = point.z;
      if (index > 0 && index < points.length - 1) {
        const previous = points[index - 1];
        const next = points[index + 1];
        const dx = next.x - previous.x;
        const dz = next.z - previous.z;
        const len = Math.hypot(dx, dz) || 1;
        const side = (index % 2 === 0 ? 1 : -1) * (0.12 + random() * 0.1);
        x += (-dz / len) * side;
        z += (dx / len) * side;
      }
      const h = terrainHeight(x, z);
      const inLagoon = isInsideLagoon(x, z, 0);
      const y = inLagoon ? Math.max(h, LAGOON.waterY) + 0.045 : h + 0.06;
      const radiusTop = 0.4 + random() * 0.12;
      const radiusBottom = 0.48 + random() * 0.12;
      const stone = new THREE.Mesh(
        new THREE.CylinderGeometry(radiusTop, radiusBottom, 0.14, 7, 1),
        index % 3 === 0 ? materials.mossRock : index % 2 === 0 ? materials.rock : materials.darkRock,
      );
      stone.position.set(x, y, z);
      stone.rotation.y = random() * Math.PI;
      stone.scale.set(1, 0.82 + random() * 0.32, 0.78 + random() * 0.34);
      stone.castShadow = true;
      stone.receiveShadow = true;
      group.add(stone);
    });
  };

  placeStones([[0, 21.4], [0, 16.0], [0, 10.0]], 1.1, 61);
  placeStones([[0, 9.6], [2.6, 8.4], [4.72, 7.3]], 1.0, 62);
  placeStones([[0, 9.6], [-3.2, 9.6], [-6.3, 9.8]], 1.1, 63);
  placeStones(
    [[0, 9.6], [-3.5, 2.5], [-6.0, -4.5], [-8.1, -10.3], [-10.9, -10.7], [-12.5, -11.0]],
    1.2,
    64,
  );
  placeStones(
    [[0, 9.6], [3.0, 3.0], [7.5, -2.5], [12.4, -8.8], [13.6, -11.0]],
    1.25,
    65,
  );
  placeStones([[0, 9.6], [3.2, 11.6], [6.3, 13.7]], 1.05, 66);

  const pathLanterns: Array<[number, number]> = [
    [1.45, 14.4],
    [-1.45, 12.0],
    [2.55, 8.75],
    [-4.25, 8.35],
    [7.35, 12.55],
    [-5.65, 3.6],
  ];
  pathLanterns.forEach(([x, z]) => {
    const lantern = createPathLantern(materials);
    lantern.position.set(x, terrainHeight(x, z) + 0.02, z);
    group.add(lantern);
  });

  // Beach fire pit.
  const fireGroup = new THREE.Group();
  const fireX = FIREPIT.x;
  const fireZ = FIREPIT.z;
  const fireGround = Math.max(FIREPIT.groundY, terrainHeight(fireX, fireZ));

  const stoneRandom = mulberry32(8081);
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2 + stoneRandom() * 0.12;
    const rock = new THREE.Mesh(
      createRockGeometry(1, 1, 700 + i),
      i % 2 === 0 ? materials.rock : materials.darkRock,
    );
    rock.position.set(
      fireX + Math.cos(angle) * 1.06,
      fireGround + 0.12,
      fireZ + Math.sin(angle) * 1.06,
    );
    rock.scale.set(0.34 + stoneRandom() * 0.1, 0.25 + stoneRandom() * 0.08, 0.3 + stoneRandom() * 0.1);
    rock.rotation.set(stoneRandom() * 2, stoneRandom() * 6, stoneRandom() * 2);
    rock.castShadow = true;
    rock.receiveShadow = true;
    fireGroup.add(rock);
  }

  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 + 0.4;
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.1, 1.35, 8),
      i % 2 === 0 ? materials.darkWood : materials.teak,
    );
    log.position.set(
      fireX + Math.cos(angle) * 0.28,
      fireGround + 0.22,
      fireZ + Math.sin(angle) * 0.28,
    );
    log.rotation.z = Math.PI / 2;
    log.rotation.y = -angle + 0.3;
    log.rotation.x = 0.3;
    log.castShadow = true;
    fireGroup.add(log);
  }

  // Driftwood seats around the fire.
  for (const angle of [0.6, 2.6, 4.5]) {
    const seat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.27, 2.05, 10),
      materials.teak,
    );
    seat.position.set(
      fireX + Math.cos(angle) * 2.35,
      fireGround + 0.25,
      fireZ + Math.sin(angle) * 2.35,
    );
    seat.rotation.z = Math.PI / 2;
    seat.rotation.y = -(angle + Math.PI / 2);
    seat.castShadow = true;
    seat.receiveShadow = true;
    fireGroup.add(seat);
  }

  const flameMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.65 },
    },
    vertexShader: FLAME_VERTEX,
    fragmentShader: FLAME_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const flameGeometry = new THREE.PlaneGeometry(1.18, 1.72, 8, 16);
  for (const [rotationY, offsetZ] of [
    [0, 0],
    [Math.PI / 2, 0],
    [Math.PI / 4, 0.12],
  ] as Array<[number, number]>) {
    const flame = new THREE.Mesh(flameGeometry, flameMaterial);
    flame.position.set(fireX, fireGround + 0.92, fireZ + offsetZ);
    flame.rotation.y = rotationY;
    flame.renderOrder = 6;
    fireGroup.add(flame);
  }

  const embers = createEmbers({
    origin: new THREE.Vector3(fireX, fireGround + 0.35, fireZ),
    spread: new THREE.Vector3(0.95, 2.8, 0.95),
    count: quality === 'ultra' ? 190 : 110,
    size: 10,
    color: 0xff9a3a,
    intensity: 0.8,
    seed: 311,
  });
  fireGroup.add(embers.points);

  const fireLight = new THREE.PointLight(0xff8c3c, 1.2, 15, 2);
  fireLight.position.set(fireX, fireGround + 1.05, fireZ);
  fireGroup.add(fireLight);
  group.add(fireGroup);

  // Hammock slung between two leaning palms.
  const palmA = HAMMOCK_PALMS[0];
  const palmB = HAMMOCK_PALMS[1];
  const anchorA = new THREE.Vector3(
    palmA.x + palmA.lean * palmA.leanDirection * 0.62,
    terrainHeight(palmA.x, palmA.z) + 4.35,
    palmA.z + palmA.lean * 0.3,
  );
  const anchorB = new THREE.Vector3(
    palmB.x + palmB.lean * palmB.leanDirection * 0.62,
    terrainHeight(palmB.x, palmB.z) + 4.25,
    palmB.z + palmB.lean * 0.3,
  );
  const hammockLength = anchorA.distanceTo(anchorB);
  const hammockGroup = new THREE.Group();
  const midpoint = new THREE.Vector3().addVectors(anchorA, anchorB).multiplyScalar(0.5);
  hammockGroup.position.copy(midpoint);
  const hdx = anchorB.x - anchorA.x;
  const hdz = anchorB.z - anchorA.z;
  const hdy = anchorB.y - anchorA.y;
  const baseYaw = Math.atan2(-hdz, hdx);
  const baseRoll = Math.atan2(hdy, Math.hypot(hdx, hdz));
  hammockGroup.rotation.order = 'YXZ';
  hammockGroup.rotation.y = baseYaw;
  hammockGroup.rotation.z = baseRoll;

  const hammockCloth = new THREE.Mesh(
    createHammockGeometry(hammockLength, 1.28),
    materials.linen,
  );
  hammockCloth.castShadow = true;
  hammockCloth.receiveShadow = true;
  hammockGroup.add(hammockCloth);

  const hammockPillow = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 12, 8),
    materials.fabric,
  );
  hammockPillow.scale.set(0.62, 0.24, 0.92);
  hammockPillow.position.set(-hammockLength * 0.22, -0.42, 0);
  hammockPillow.rotation.z = 0.25;
  hammockPillow.castShadow = true;
  hammockGroup.add(hammockPillow);

  for (const sign of [-1, 1]) {
    for (const sideZ of [-0.5, 0.5]) {
      const rope = createRope(
        new THREE.Vector3(sign * hammockLength * 0.5, 0, 0),
        new THREE.Vector3(sign * (hammockLength * 0.5 + 0.42), 0.12, sideZ),
        0.08,
        0.028,
        materials.rope,
        12,
      );
      hammockGroup.add(rope);
    }
  }
  group.add(hammockGroup);

  return {
    group,
    update: (elapsed: number, night: number) => {
      flameMaterial.uniforms.uTime.value = elapsed;
      flameMaterial.uniforms.uIntensity.value = 0.25 + night * 0.75;
      embers.material.uniforms.uTime.value = elapsed;
      embers.setIntensity(0.42 + night * 0.58);
      fireLight.intensity = 0.22 + night * 3.1 + Math.sin(elapsed * 8.5) * 0.06 * night;

      hammockGroup.rotation.z = baseRoll + Math.sin(elapsed * 0.72) * 0.022;
      hammockGroup.rotation.x = Math.sin(elapsed * 0.55 + 0.7) * 0.018;
    },
  };
}
