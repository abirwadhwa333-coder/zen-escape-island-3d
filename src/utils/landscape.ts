import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import type { ProceduralTextures } from './proceduralTextures';

export async function loadLandscape(maps: ProceduralTextures) {
  const loader = new THREE.ImageLoader();
  const surfaces = { rock: maps.rock, rockN: maps.rockNormal, sand: maps.sand, wood: maps.wood, woodN: maps.woodNormal };
  const images = Object.entries(surfaces).map(async ([name, texture]) => {
    const image = await loader.loadAsync(`/maps/${name}.jpg`);
    const canvas = texture.image as HTMLCanvasElement;
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d')!.drawImage(image, 0, 0);
    texture.needsUpdate = true;
  });
  const [sky] = await Promise.all([new RGBELoader().loadAsync('/maps/sky.hdr'), ...images]);
  sky.wrapS = THREE.RepeatWrapping;
  // Calibrate the panorama to the scene's exposure independently of capture EV.
  const { data, width, height } = sky.image;
  let sum = 0, count = 0;
  for (let y = 0; y < height; y += 8) {
    for (let x = 0; x < width; x += 8) {
      sum += Math.log(Math.max(0.0001, THREE.DataUtils.fromHalfFloat(data[(y * width + x) * 4 + 1])));
      count++;
    }
  }
  return { uPanorama: { value: sky }, uSkyScale: { value: 0.48 / Math.exp(sum / count) } };
}
