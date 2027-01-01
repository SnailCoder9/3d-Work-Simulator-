// Ready-made models (Kenney Furniture Kit, CC0, see models/LICENSE.txt). The salon only, for now.
import * as THREE from 'three';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import { X, Z } from './layout.js';

const west = X(142), east = X(612), north = Z(274), south = Z(778);
const FRONT = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 }; // where the front looks
// [model, x, z, facing, { y, scale, walk: you can walk over it }]
const SALON = [
  ['rugRectangle', west + 2.5, 1.8, FRONT.east, { scale: 2.4, walk: true }],
  ['loungeSofa', west + 0.85, 1.8, FRONT.east], // a gap behind it keeps the sockets in sight
  ['tableCoffee', west + 2.5, 1.8, FRONT.east],
  ['loungeChairRelax', west + 2.4, south - 1.5, FRONT.north],
  ['cabinetTelevisionDoors', east - 0.4, 1.8, FRONT.west],
  ['televisionModern', east - 0.4, 1.8, FRONT.west, { y: 0.68, walk: true }],
  ['bookcaseClosedWide', east - 2.6, south - 0.4, FRONT.north],
  ['lampRoundFloor', west + 0.55, south - 0.55, FRONT.south],
  ['pottedPlant', west + 0.6, north + 0.6, FRONT.south],
];
// warm colours in place of the kit's own
const COLORS = { carpet: 0xb5563b, carpetDarker: 0xe3c9a0, wood: 0x8a5a36, woodDark: 0x5a3822, metalDark: 0x17191c, lamp: 0xffe2ad, plant: 0x3f7d4a };
const materials = {};
const material = (m) => (materials[m.name] ||= new THREE.MeshLambertMaterial({ color: COLORS[m.name] ?? m.color })); // cheap to draw

const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
const g = canvas.getContext('2d'), r = g.createRadialGradient(32, 32, 8, 32, 32, 32);
r.addColorStop(0, '#000000aa'); r.addColorStop(1, '#00000000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
const shadow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false });

// adds the furniture, and the floor it takes up to "blocks"
export function furnish(scene, blocks) {
  const loader = new GLTFLoader();
  for (const [name, x, z, facing, { y = 0, scale = 2.2, walk = false } = {}] of SALON) {
    loader.load(new URL(`../models/${name}.glb`, import.meta.url).href, ({ scene: model }) => {
      model.traverse((o) => { if (o.isMesh) o.material = material(o.material); });
      model.scale.setScalar(scale);
      model.rotation.y = facing;
      // the kit's models are not centred, so place them by their outline
      let b = new THREE.Box3().setFromObject(model);
      const c = b.getCenter(new THREE.Vector3());
      model.position.set(x - c.x, y + 0.004 - b.min.y, z - c.z);
      scene.add(model);
      if (walk) return;
      b = new THREE.Box3().setFromObject(model);
      blocks.push([b.min.x, b.min.z, b.max.x, b.max.z]);
      const s = new THREE.Mesh(new THREE.PlaneGeometry((b.max.x - b.min.x) * 1.35, (b.max.z - b.min.z) * 1.35), shadow);
      s.rotation.x = -Math.PI / 2;
      s.position.set(x, 0.008, z);
      scene.add(s);
    });
  }
}
