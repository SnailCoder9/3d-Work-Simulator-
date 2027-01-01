// Ready-made models (Kenney Furniture Kit, CC0, see models/LICENSE.txt). Every room but the hallway.
import * as THREE from 'three';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import { merge } from './merge.js';
import { X, Z, WALL } from './layout.js';

const west = X(142) + WALL, north = Z(88) + WALL, south = Z(778) - WALL, far = X(1118) - WALL; // inside faces
const salonEast = X(612) - WALL, salonNorth = Z(274) + WALL, wcNorth = Z(333) + WALL;
const FRONT = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 }; // where the front looks
// [model, x, z, facing, options]. ax/az: 0 = x/z is the middle, -1 = the low edge, 1 = the high edge
// "turn" corrects models that do not face the same way as the rest; walk: no collision
const ITEMS = [
  // guest room: things pushed to the walls, work still to do
  ['loungeSofa', -5, salonNorth + 0.25, FRONT.south, { az: -1 }],
  ['loungeChairRelax', -4.8, south, FRONT.north, { az: 1 }],
  ['cabinetTelevisionDoors', salonEast, 1.8, FRONT.west, { ax: 1 }],
  ['televisionModern', salonEast - 0.08, 1.8, FRONT.west, { ax: 1, y: 0.68, walk: true }],
  ['bookcaseClosedWide', -2.6, south, FRONT.north, { az: 1 }],
  ['lampRoundFloor', west + 0.2, south - 0.2, FRONT.south, { ax: -1, az: 1 }],
  ['pottedPlant', west + 0.2, salonNorth + 0.2, FRONT.south, { ax: -1, az: -1 }],
  ['cardboard-box', salonEast - 0.1, south - 0.1, FRONT.north, { ax: 1, az: 1, scale: 1.4 }],
  // bathroom
  ['shower', west, salonNorth - 2 * WALL, FRONT.south, { ax: -1, az: 1 }],
  ['toilet', -6.6, north, FRONT.south, { az: -1, scale: 1.9, turn: -Math.PI / 2 }],
  ['bathroomSink', -4.9, north, FRONT.south, { az: -1 }],
  ['bathroomMirror', -4.9, north, FRONT.south, { az: -1, y: 1.35, walk: true }],
  // storage
  ['cardboard-box', -2.1, north, FRONT.south, { ax: -1, az: -1, scale: 1.6 }],
  ['cardboard-box-open', 1.3, north, FRONT.south, { ax: 1, az: -1, scale: 1.4 }],
  // kitchen: one counter run along the back wall
  ...['kitchenCabinet', 'kitchenStove', 'kitchenSink', 'kitchenCabinet', 'kitchenFridgeBuiltIn']
    .map((name, i) => [name, 2.7 + i * 0.95, north, FRONT.south, { ax: -1, az: -1 }]),
  // W.C.
  ['toilet', far, -0.65, FRONT.west, { ax: 1, scale: 1.9, turn: -Math.PI / 2 }],
  ['bathroomSink', 5.3, wcNorth, FRONT.south, { az: -1, scale: 1.7 }],
  // bedroom
  ['bedDouble', far, south, FRONT.north, { ax: 1, az: 1, scale: 1.6 }],
  ['cardboard-box-open', far, wcNorth + 2.05, FRONT.west, { ax: 1, az: -1, scale: 1.3 }],
];
// warm colours in place of the kit's own
const COLORS = { carpet: 0xb5563b, carpetDarker: 0xe3c9a0, wood: 0x8a5a36, woodDark: 0x5a3822, metalDark: 0x17191c, lamp: 0xffe2ad, plant: 0x3f7d4a,
  carpetWhite: 0xf3f3ef, _defaultMat: 0xf3f3ef, metalLight: 0xd3d8dc, metal: 0x9aa1a8, glass: 0xbfe0ee };
const materials = {};
const material = (m) => (materials[m.name] ||= new THREE.MeshLambertMaterial({ color: COLORS[m.name] ?? m.color, transparent: m.name === 'glass', opacity: m.name === 'glass' ? 0.4 : 1 })); // cheap to draw

const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
const g = canvas.getContext('2d'), r = g.createRadialGradient(32, 32, 8, 32, 32, 32);
r.addColorStop(0, '#000000aa'); r.addColorStop(1, '#00000000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
const shadow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false });

// tools left lying about, made from simple shapes
const paintOf = (color) => new THREE.MeshLambertMaterial({ color });
const wood = paintOf(0xb07a43), iron = paintOf(0x6f767d), red = paintOf(0xc0392b), yellow = paintOf(0xe2a61b), blue = paintOf(0x2468b4);
function tools(parent, x, z, turn) {
  const set = new THREE.Group();
  const put = (geometry, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geometry, m);
    mesh.position.set(px, py, pz); mesh.rotation.set(rx, ry, rz); set.add(mesh);
  };
  const rod = (r, length) => new THREE.CylinderGeometry(r, r, length, 12), block = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  put(rod(0.022, 0.34), wood, 0, 0.025, 0, 0, 0, Math.PI / 2); // hammer
  put(block(0.07, 0.055, 0.19), iron, 0.18, 0.03, 0);
  put(rod(0.028, 0.13), yellow, -0.1, 0.03, 0.22, 0, 0, Math.PI / 2); // screwdriver
  put(rod(0.008, 0.17), iron, 0.05, 0.03, 0.22, 0, 0, Math.PI / 2);
  put(new THREE.TorusGeometry(0.15, 0.022, 8, 28), blue, 0.35, 0.025, 0.25, Math.PI / 2); // coil of wire
  put(block(0.42, 0.18, 0.2), red, -0.15, 0.09, -0.25); // tool box
  for (const dx of [-0.09, 0.09]) put(block(0.02, 0.07, 0.02), iron, -0.15 + dx, 0.21, -0.25);
  put(rod(0.012, 0.2), iron, -0.15, 0.245, -0.25, 0, 0, Math.PI / 2);
  set.position.set(x, 0, z); set.rotation.y = turn;
  parent.add(set);
}

// adds the furniture, and the floor it takes up to "blocks"
export function furnish(scene, blocks) {
  const all = new THREE.Group(); // merged once every model has arrived
  tools(all, salonEast - 0.6, south - 0.9, 0.7);
  tools(all, -1.4, north + 1, -0.4);
  tools(all, X(823) + 0.8, south - 0.6, 2.4);
  const loader = new GLTFLoader();
  const loads = ITEMS.map(([name, x, z, facing, { y = 0, scale = 2.2, walk = false, ax = 0, az = 0, turn = 0 } = {}]) =>
    loader.loadAsync(new URL(`../models/${name}.glb`, import.meta.url).href).then(({ scene: model }) => {
      model.traverse((o) => { if (o.isMesh) o.material = material(o.material); });
      model.scale.setScalar(scale);
      model.rotation.y = facing + turn;
      // the kit's models are not centred, so place them by their outline
      let b = new THREE.Box3().setFromObject(model);
      const c = b.getCenter(new THREE.Vector3());
      const size = b.getSize(new THREE.Vector3()), mx = x - ax * size.x / 2, mz = z - az * size.z / 2;
      model.position.set(mx - c.x, y + 0.004 - b.min.y, mz - c.z);
      all.add(model);
      if (walk) return;
      b = new THREE.Box3().setFromObject(model);
      blocks.push([b.min.x, b.min.z, b.max.x, b.max.z]);
      const s = new THREE.Mesh(new THREE.PlaneGeometry((b.max.x - b.min.x) * 1.35, (b.max.z - b.min.z) * 1.35), shadow);
      s.rotation.x = -Math.PI / 2;
      s.position.set(mx, 0.008, mz);
      all.add(s);
    }));
  // one missing model must not hide all the others
  return Promise.allSettled(loads).then((results) => {
    scene.add(merge([all]));
    if (results.some((r) => r.status === 'rejected')) throw new Error('A model did not load.');
  });
}
