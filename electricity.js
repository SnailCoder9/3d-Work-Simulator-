import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
import { merge } from './src/merge.js';
import { X, Z, HEIGHT, DOOR_HEIGHT, WALL, BODY, SOLID, LINTELS, DOORS, LEAVES, BLOCKS, moveSave, CEILING_SPOTS } from './src/layout.js';
import { sense, leaks } from './src/sense.js';
import { startMission, checkMission } from './src/mission.js';

const $ = (id) => document.getElementById(id);
const say = (t) => { $('msg').textContent = t; };
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 50);
camera.position.set(0, 1.6, 0.5);
camera.rotation.order = 'YXZ';
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
document.body.prepend(renderer.domElement);
const resize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
addEventListener('resize', resize);

let audio;
addEventListener('pointerdown', () => { audio ||= new AudioContext(); audio.resume(); });
function tone(freq, end, time, type = 'square', volume = 0.15, delay = 0) {
  if (!audio) return;
  const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(end, t + time);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + time);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + time);
}
const sfx = {
  switch: () => { tone(1800, 500, 0.03); tone(900, 200, 0.04, 'square', 0.08, 0.035); },
  breaker: () => { tone(220, 50, 0.12, 'triangle', 0.5); tone(1200, 300, 0.03); },
  short: () => { for (let i = 0; i < 9; i++) tone(2500 - i * 220, 60, 0.07, 'sawtooth', 0.25, i * 0.035); tone(90, 35, 0.4, 'triangle', 0.5, 0.05); },
  shock: () => { tone(110, 100, 0.35, 'sawtooth', 0.25); tone(117, 108, 0.35, 'sawtooth', 0.25); },
  connect: () => { tone(600, 900, 0.07, 'sine', 0.2); },
  place: () => { tone(300, 150, 0.08, 'triangle', 0.35); },
};
resize();
scene.add(new THREE.HemisphereLight(0xe6edff, 0x61503f, 1.25));
let evening = false;
// two soft lights from different sides, so that walls meeting at a corner differ in shade
for (const [color, strength, x, y, z] of [[0xfff0dd, 0.75, 1, 1.6, -0.6], [0xcfdcff, 0.22, -0.7, 1, 1]]) {
  const light = new THREE.DirectionalLight(color, strength);
  light.position.set(x, y, z);
  scene.add(light);
}
const lights = Array.from({ length: 8 }, () => scene.add(new THREE.PointLight(0xffd595, 0, 9, 1.5)).children.at(-1));
lights.forEach((l) => { l.visible = false; }); // unused lamps cost nothing

// ---------- look ----------
function paint(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function speckle(g, w, h, n, size = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < 0.5 ? '#0000001c' : '#ffffff16';
    g.fillRect(Math.random() * w, Math.random() * h, Math.random() * size + 1, Math.random() * size + 1);
  }
}
const plain = (base, n) => (g) => { g.fillStyle = base; g.fillRect(0, 0, 512, 512); speckle(g, 512, 512, n, 3); };
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
const rough = (map) => new THREE.MeshLambertMaterial({ map });
function add(geometry, material, parent = scene, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const box = (w, h, d, material, parent, x, y, z) => add(new THREE.BoxGeometry(w, h, d), material, parent, x, y, z);
function plate(w, h, depth, r, material, parent, x = 0, y = 0, z = 0) {
  const s = new THREE.Shape(), a = w / 2, b = h / 2;
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const geometry = new THREE.ExtrudeGeometry(s, { depth, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });
  return add(geometry, material, parent, x, y, z - depth / 2);
}
function disc(r, depth, material, parent, x = 0, y = 0, z = 0) {
  const m = add(new THREE.CylinderGeometry(r, r, depth, 28), material, parent, x, y, z);
  m.rotation.x = Math.PI / 2;
  return m;
}
function label(text, w, h, parent, x, y, z) {
  const map = paint(256, Math.round(256 * h / w), (g) => {
    g.fillStyle = '#20262b'; g.font = 'bold 48px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 128 * h / w);
  });
  add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true }), parent, x, y, z);
}

// ---------- house ----------
// red hollow bricks with ridges, set in rough grey mortar; the second canvas gives them relief
const brickColor = paint(512, 512, (g) => {
  plain('#a19990', 5000)(g);
  for (let row = 0; row < 5; row++) for (let i = -1; i < 3; i++) {
    const x = i * 256 + (row % 2) * 128 + 6, y = row * 102.4 + 6, hue = 13 + Math.random() * 7, light = 43 + Math.random() * 9;
    const shade = g.createLinearGradient(0, y, 0, y + 90);
    shade.addColorStop(0, `hsl(${hue},57%,${light + 4}%)`); shade.addColorStop(1, `hsl(${hue},55%,${light - 4}%)`);
    g.fillStyle = shade;
    g.fillRect(x, y, 244, 90);
    for (let k = 14; k < 85; k += 18) {
      g.fillStyle = '#00000030'; g.fillRect(x, y + k, 244, 3);
      g.fillStyle = '#ffffff2a'; g.fillRect(x, y + k + 3, 244, 2);
    }
    g.fillStyle = '#ffffff30'; g.fillRect(x, y, 244, 3);
    g.fillStyle = '#00000045'; g.fillRect(x, y + 90, 244, 4);
  }
  speckle(g, 512, 512, 3500);
});
const brickRelief = paint(512, 512, (g) => {
  g.fillStyle = '#404040'; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 5; row++) for (let i = -1; i < 3; i++) {
    const x = i * 256 + (row % 2) * 128 + 6, y = row * 102.4 + 6;
    g.fillStyle = '#c0c0c0'; g.fillRect(x, y, 244, 90);
    for (let k = 14; k < 85; k += 18) { g.fillStyle = '#909090'; g.fillRect(x, y + k, 244, 4); }
  }
  speckle(g, 512, 512, 2500, 3);
});
brickRelief.colorSpace = THREE.NoColorSpace;

// bricks keep their real size whatever the piece of wall
function wall([x1, z1, x2, z2], h, y) {
  const w = x2 - x1 + 2 * WALL, d = z2 - z1 + 2 * WALL;
  const [map, bumpMap] = [brickColor, brickRelief].map((source) => {
    const t = source.clone();
    t.repeat.set(Math.max(w, d) / 0.9, h);
    t.offset.y = (y - h / 2) % 1;
    return t;
  });
  return add(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: 0xa3a3a3, map }), scene, (x1 + x2) / 2, y, (z1 + z2) / 2);
}
const walls = [
  ...SOLID.map((s) => wall(s, HEIGHT, HEIGHT / 2)),
  ...LINTELS.map((s) => wall(s, HEIGHT - DOOR_HEIGHT, (HEIGHT + DOOR_HEIGHT) / 2)),
];

// soft shadows where surfaces meet
const fade = paint(8, 64, (g) => {
  const r = g.createLinearGradient(0, 0, 0, 64);
  r.addColorStop(0, '#000000'); r.addColorStop(0.35, '#00000066'); r.addColorStop(1, '#00000000');
  g.fillStyle = r; g.fillRect(0, 0, 8, 64);
});
const shade = (opacity) => new THREE.MeshBasicMaterial({ map: fade, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const floorShade = shade(0.55), footShade = shade(0.3), topShade = shade(0.5);
function strip(length, width, material, x, y, z) {
  return add(new THREE.PlaneGeometry(length, width), material, scene, x, y, z);
}
const trim = mat(0x2a2d31, { roughness: 0.4 });
for (const [x1, z1, x2, z2] of [...SOLID, ...LINTELS]) {
  const low = SOLID.some((s) => s[0] === x1 && s[1] === z1 && s[2] === x2 && s[3] === z2);
  const alongX = z1 === z2, length = (alongX ? x2 - x1 : z2 - z1) + 2 * WALL, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  if (low) box(alongX ? length : 2 * WALL + 0.03, 0.11, alongX ? 2 * WALL + 0.03 : length, trim, scene, cx, 0.055, cz);
  for (const side of [-1, 1]) {
    const angle = alongX ? (side > 0 ? 0 : Math.PI) : side * Math.PI / 2, nx = alongX ? 0 : side, nz = alongX ? side : 0;
    const top = strip(length, 0.5, topShade, cx + nx * (WALL + 0.002), HEIGHT - 0.25, cz + nz * (WALL + 0.002));
    top.rotation.y = angle;
    if (!low) continue;
    const floorStrip = strip(length, 0.5, floorShade, cx + nx * (WALL + 0.25), 0.003, cz + nz * (WALL + 0.25));
    floorStrip.rotation.set(-Math.PI / 2, 0, angle);
    const foot = strip(length, 0.35, footShade, cx + nx * (WALL + 0.002), 0.285, cz + nz * (WALL + 0.002));
    foot.rotation.set(0, angle, Math.PI, 'YXZ');
  }
}

// wooden planks, 20 x 120 cm, each row shifted
const planks = paint(1024, 512, (g) => {
  const tones = ['#8a6640', '#755333', '#96724a', '#805c39', '#6b4b2f'];
  for (let row = 0; row < 6; row++) {
    const y = row * 512 / 6, h = 512 / 6;
    for (let k = 0; k < 2; k++) {
      const x = (row * 190 + k * 512) % 1024, color = tones[(row * 2 + k * 3) % 5];
      const grain = Array.from({ length: 14 }, () => [y + 4 + Math.random() * (h - 8), Math.random() * 8 - 4]);
      for (const left of [x, x - 1024]) {
        g.save(); g.beginPath(); g.rect(left, y, 512, h); g.clip();
        g.fillStyle = color; g.fillRect(left, y, 512, h);
        g.strokeStyle = 'rgba(45,26,12,0.25)'; g.lineWidth = 1.5;
        for (const [gy, bend] of grain) {
          g.beginPath(); g.moveTo(left, gy);
          g.bezierCurveTo(left + 170, gy + bend, left + 340, gy - bend, left + 512, gy); g.stroke();
        }
        g.fillStyle = '#3a2718'; g.fillRect(left, y, 2, h); g.fillRect(left, y, 512, 2);
        g.restore();
      }
    }
  }
});
const FLOOR_W = X(1118) - X(142), FLOOR_D = Z(778) - Z(88);
planks.repeat.set(FLOOR_W / 2.4, FLOOR_D / 1.2);
const floor = add(new THREE.PlaneGeometry(FLOOR_W, FLOOR_D), rough(planks));
floor.rotation.x = -Math.PI / 2;
const ceiling = add(new THREE.PlaneGeometry(FLOOR_W, FLOOR_D), new THREE.MeshBasicMaterial({ map: paint(512, 512, plain('#64666b', 9000), 7, 6) }), scene, 0, HEIGHT, 0);
ceiling.rotation.x = Math.PI / 2;

// ---------- doors ----------
const lacquer = mat(0xffffff, { roughness: 0.35, map: paint(256, 512, (g) => {
  const r = g.createLinearGradient(0, 0, 256, 512);
  r.addColorStop(0, '#f4f1ea'); r.addColorStop(1, '#d9d4ca');
  g.fillStyle = r; g.fillRect(0, 0, 256, 512);
  speckle(g, 256, 512, 1200);
}) });
const black = mat(0x1c1e21, { roughness: 0.35, metalness: 0.4 });
const steel = mat(0xc4c8cc, { metalness: 0.8, roughness: 0.25 });
const glass = mat(0xbfd8e6, { emissive: 0x7fa8c0, emissiveIntensity: 0.5, roughness: 0.15 });
const doorParts = [];
// a group in which x runs across the doorway and z out of the wall
function doorway(d) {
  const g = new THREE.Group();
  g.position.set(d.axis === 'x' ? d.middle : d.at, 0, d.axis === 'x' ? d.at : d.middle);
  if (d.axis === 'z') g.rotation.y = -Math.PI / 2;
  scene.add(g);
  doorParts.push(g);
  return g;
}
for (const d of DOORS) {
  const g = doorway(d), half = d.width / 2;
  for (const side of [-1, 1]) box(0.07, DOOR_HEIGHT, 2 * WALL + 0.06, black, g, side * (half + 0.015), DOOR_HEIGHT / 2, 0);
  box(d.width + 0.1, 0.07, 2 * WALL + 0.06, black, g, 0, DOOR_HEIGHT + 0.015, 0);
  box(d.width, 0.012, 2 * WALL + 0.02, steel, g, 0, 0.006, 0); // threshold
  if (d.front) {
    const h = DOOR_HEIGHT - 0.04, panelMat = mat(0x353b42, { roughness: 0.4, metalness: 0.3 });
    box(d.width - 0.04, h, 0.06, panelMat, g, 0, h / 2, 0);
    for (const face of [-1, 1]) {
      box(0.16, 1.7, 0.012, glass, g, -0.32, 1.25, face * 0.033);
      for (const x of [-0.42, -0.22]) box(0.02, 1.74, 0.02, steel, g, x, 1.25, face * 0.035);
      for (const y of [0.55, 1.1, 1.65]) box(0.62, 0.012, 0.008, black, g, 0.2, y, face * 0.032);
      box(0.035, 1.1, 0.035, steel, g, 0.5, 1.15, face * 0.085);
      for (const y of [0.68, 1.62]) box(0.025, 0.025, 0.06, steel, g, 0.5, y, face * 0.055);
    }
  }
}
// inside doors stand open: flat white leaf, thin black inlays, black lever handle
const blot = new THREE.MeshBasicMaterial({ map: softSpot(), transparent: true, depthWrite: false });
for (const { door: d, line: [x1, z1, x2, z2] } of LEAVES) {
  const width = d.width - 0.06, h = DOOR_HEIGHT - 0.04;
  const g = new THREE.Group();
  g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
  if (d.axis === 'z') g.rotation.y = -Math.PI / 2;
  // in this group z runs along the leaf, from the wall outwards
  const out = d.axis === 'x' ? d.swing : -d.swing;
  box(0.045, h, width, lacquer, g, 0, h / 2 + 0.012, 0);
  for (const face of [-1, 1]) {
    for (const y of [0.55, 1.75]) box(0.006, 0.014, width - 0.04, black, g, face * 0.024, y, 0);
    const end = out * (width / 2 - 0.11);
    box(0.012, 0.07, 0.07, black, g, face * 0.028, 1.05, end);
    box(0.03, 0.024, 0.024, black, g, face * 0.045, 1.05, end);
    box(0.02, 0.022, 0.16, black, g, face * 0.066, 1.05, end - out * 0.07);
  }
  for (const y of [0.25, 1.2, 2.15]) box(0.06, 0.1, 0.025, steel, g, 0, y, -out * width / 2);
  const shadow = add(new THREE.PlaneGeometry(0.5, width + 0.25), blot, g, 0, 0.005, 0);
  shadow.rotation.x = -Math.PI / 2;
  scene.add(g);
  doorParts.push(g);
}
function softSpot() {
  return paint(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, '#000000aa'); r.addColorStop(1, '#00000000');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
}

// everything built so far stays put; walls, floor and ceiling stay separate for tapping
const separate = new Set([...walls, floor, ceiling, ...doorParts]);
scene.add(merge(scene.children.filter((o) => !o.isLight && !separate.has(o))));
const doorMesh = merge(doorParts);
scene.add(doorMesh);
doorParts.splice(0, doorParts.length, doorMesh);

// ---------- devices ----------
// the tableau: rails of 13 modules. The différentiel takes 2, each disjoncteur 1.
const ROWS = 3, SLOTS = 13, MAIN_X = -0.47;
const slotX = (slot) => -0.33 + (slot + 0.5) * 0.055;
const rowY = (row) => (1 - row) * 0.24;
let mods = [], combs = [false, false, false], nextM = 1;
const modX = (m) => (m.type === 'id' ? (slotX(0) + slotX(1)) / 2 : slotX(m.slot));
const modName = (m) => (m.type === 'id' ? `Différentiel ${m.row + 1}` : `Disjoncteur ${m.row + 1}.${m.slot - 1}`);
// iL/iN are the top (input) terminals, oL/oN the bottom (output) ones
const modTerms = (m) => ['iL', 'iN', 'oL', 'oN'].map((t) => t + m.m);
const modOf = (t) => mods.find((m) => m.m === Number(t.slice(2)));
const termsOf = (d, mod) => (d.kind !== 'panel' ? KINDS[d.kind].terms : mod ? modTerms(mod) : ['L', 'N', 'E']);
const termName = (d, t) => {
  if (d.kind !== 'panel') return `${KINDS[d.kind].name} ${d.id} ${t}`;
  const m = t.length > 1 && modOf(t);
  return m ? `${modName(m)} ${t[1]} (${t[0] === 'i' ? 'in' : 'out'})` : `Main ${t}`;
};
const KINDS = {
  panel: { name: 'Tableau', terms: ['L', 'N', 'E'] },
  socket: { name: 'Socket', terms: ['L', 'N', 'E'] },
  switch: { name: 'Switch', terms: ['1', '2'] },
  vv: { name: 'Va-et-vient', terms: ['C', '1', '2'] },
  light: { name: 'Light', terms: ['L', 'N'] },
  box: { name: 'Boîte', terms: ['L', 'N', 'R1', 'R2', 'R3'] },
};
let devices = [], wires = [], nextId = 1, main = false;
const white = mat(0xf1eee6, { roughness: 0.3 }), dark = mat(0x17191b), metal = mat(0xb9bcc0, { metalness: 0.8, roughness: 0.3 });
const halo = paint(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, '#ffe9a8ee'); r.addColorStop(1, '#ffb84000');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});

function addDevice(kind, u, y, c) {
  const d = { id: nextId++, kind, u, y, c, on: false, group: new THREE.Group() };
  const g = d.group;
  if (kind === 'panel') {
    // built by buildPanel()
  } else if (kind === 'light') {
    // the fitting depends on the room: tube in the kitchen, sealed lamps where there is water
    const glass = mat(0xe8eef0, { transparent: true, opacity: 0.75, roughness: 0.1 });
    const at = c || u, northRow = at.z < Z(274), kitchen = northRow && at.x > X(718), bathroom = northRow && at.x < X(490);
    if (kitchen) { // long fluorescent tube
      box(0.98, 0.1, 0.035, white, g, 0, 0, 0.005);
      for (const x of [-0.47, 0.47]) box(0.04, 0.07, 0.07, metal, g, x, 0, 0.05);
      d.bulb = add(new THREE.CylinderGeometry(0.028, 0.028, 0.9, 16), glass, g, 0, 0, 0.065);
      d.bulb.rotation.z = Math.PI / 2;
    } else if (bathroom) { // round sealed lamp; a smaller caged one by the shower
      const shower = at.x < X(142) + 1.8, r = shower ? 0.09 : 0.16;
      disc(r + 0.025, 0.035, shower ? metal : white, g, 0, 0, 0);
      d.bulb = add(new THREE.SphereGeometry(r, 24, 12), glass, g, 0, 0, 0.018);
      d.bulb.scale.z = 0.45;
      add(new THREE.TorusGeometry(r, 0.012, 8, 32), metal, g, 0, 0, 0.022);
      if (shower) for (const [w, h] of [[2 * r, 0.012], [0.012, 2 * r]]) box(w, h, 0.012, metal, g, 0, 0, 0.066);
    } else {
      disc(0.075, 0.03, white, g, 0, 0, -0.005);
      disc(0.032, 0.05, metal, g, 0, 0, 0.03);
      for (const z of [0.025, 0.04]) add(new THREE.TorusGeometry(0.033, 0.003, 8, 24), metal, g, 0, 0, z);
      d.bulb = add(new THREE.SphereGeometry(0.065, 24, 18), glass, g, 0, 0, 0.11);
    }
    d.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
    d.halo.scale.set(0.7, 0.7, 1); d.halo.position.z = 0.12; d.halo.visible = false; d.halo.raycast = () => {};
    g.add(d.halo);
  } else if (kind === 'box') {
    plate(0.22, 0.22, 0.04, 0.025, mat(0x8d98a3), g);
    plate(0.18, 0.18, 0.006, 0.015, mat(0x2d343b), g, 0, 0, 0.022);
    [0xd32f2f, 0x1e66d0, 0xe0a100, 0x2f9a57, 0x7b4fb3].forEach((col, i) => {
      const x = i === 4 ? 0 : i % 2 ? 0.05 : -0.05, cy = i === 4 ? 0 : i < 2 ? 0.05 : -0.05;
      plate(0.052, 0.036, 0.02, 0.008, mat(col), g, x, cy, 0.038);
      for (const sx of [-0.016, 0.016]) disc(0.008, 0.006, metal, g, x + sx, cy, 0.053);
    });
  } else {
    plate(0.14, 0.14, 0.022, 0.016, white, g);
    if (kind === 'switch' || kind === 'vv') {
      plate(0.092, 0.092, 0.004, 0.008, mat(0xd8d5cd), g, 0, 0, 0.015);
      d.lever = new THREE.Group();
      d.lever.position.z = 0.025;
      plate(0.078, 0.082, 0.012, 0.01, white, d.lever);
      d.lever.userData.target = d.lever.rotation.x = 0.25;
      g.add(d.lever);
      if (kind === 'vv') label('\u21C5', 0.04, 0.05, d.lever, 0, 0, 0.012);
    } else {
      add(new THREE.TorusGeometry(0.047, 0.006, 10, 32), white, g, 0, 0, 0.017);
      disc(0.043, 0.004, mat(0xc9c6bd), g, 0, 0, 0.016);
      for (const x of [-0.02, 0.02]) disc(0.008, 0.006, dark, g, x, 0, 0.018);
      for (const y of [-0.037, 0.037]) box(0.012, 0.012, 0.007, metal, g, 0, y, 0.019); // earth clips
      d.led = disc(0.006, 0.006, mat(0x555555), g, 0.052, 0.052, 0.018);
    }
  }
  if (!c && kind !== 'panel') add(new THREE.PlaneGeometry(0.26, 0.26), blot, g, 0, -0.012, -0.009).raycast = () => {};
  if (kind === 'box') ['L', 'N', 'R1', 'R2', 'R3'].forEach((t, i) => label(t, 0.045, 0.022, g, i === 4 ? 0 : i % 2 ? 0.05 : -0.05, i === 4 ? -0.032 : i < 2 ? 0.082 : -0.082, 0.04));
  g.traverse((o) => { o.userData.device = d; });
  if (c) { g.position.set(c.x, HEIGHT - 0.06, c.z); g.rotation.x = Math.PI / 2; } else { g.position.set(u.x, y, u.z); g.rotation.y = u.r; }
  scene.add(g);
  devices.push(d);
  return d;
}
const panel = addDevice('panel', { x: X(612) + 0.13, z: Z(690), r: Math.PI / 2 }, 1.5);

const texts = {};
function tag(text, w, h, parent, x, y, z) {
  const made = texts[text + w];
  if (made) return add(new THREE.PlaneGeometry(w, h), made, parent, x, y, z);
  label(text, w, h, parent, x, y, z);
  texts[text + w] = parent.children.at(-1).material;
}
const faces = {};
function face(id, isMain) {
  return (faces[`${id}${isMain}`] ||= new THREE.MeshLambertMaterial({ map: paint(id || isMain ? 272 : 128, 436, (g) => {
    const { width: w, height: h } = g.canvas, cols = [w * 0.25, w * 0.75];
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b9b6ae'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    cols.forEach((x, i) => {
      for (const y of [26, h - 26]) {
        g.fillStyle = '#9a9da1'; g.beginPath(); g.arc(x, y, 19, 0, 7); g.fill();
        g.fillStyle = '#45484c'; g.fillRect(x - 13, y - 3, 26, 6); g.fillRect(x - 3, y - 13, 6, 26);
      }
      g.fillStyle = i ? '#1e66d0' : '#c62828'; g.font = 'bold 30px sans-serif';
      for (const y of [62, h - 62]) g.fillText(i ? 'N' : 'L', x, y);
    });
    g.fillStyle = '#222'; g.font = 'bold 30px sans-serif';
    g.fillText(isMain ? '2P 230V~' : id ? '40A  30mA' : 'C16', w / 2, h - 112);
    g.font = '20px sans-serif';
    g.fillText(isMain ? 'SECTIONNEUR' : id ? 'DIFFÉRENTIEL' : '230V~', w / 2, h - 140);
  }) }));
}
const sky = scene.children.filter((o) => o.isHemisphereLight || o.isDirectionalLight).map((l) => [l, l.intensity]);
const dusk = Object.assign(document.createElement('button'), { textContent: '🌙', ariaLabel: 'Day or evening' });
dusk.style.cssText = 'pointer-events:auto;flex:none;min-width:2.6rem;min-height:2.6rem;border-radius:99px';
dusk.onclick = () => {
  evening = !evening;
  dusk.textContent = evening ? '☀️' : '🌙';
  for (const [light, full] of sky) light.intensity = full * (evening ? 0.16 : 1);
  ceiling.material.color.setScalar(evening ? 0.22 : 1);
  update();
};
$('top').append(dusk);
function buildPanel() {
  const g = panel.group;
  g.traverse((o) => o.geometry?.dispose());
  g.clear();
  panel.levers = []; panel.flags = [];
  // one lever, its flag and its name; "lever" is 0 for the main, else the module number
  const device = (lever, on, w, x, y, color, text) => {
    const body = plate(w, 0.17, 0.045, 0.005, white, g, x, y, 0.066);
    add(new THREE.PlaneGeometry(w * 0.94, 0.166), face(lever && w > 0.1, !lever), g, x, y, 0.0892).userData.lever = lever;
    const pivot = new THREE.Group();
    pivot.position.set(x, y - 0.015, 0.09);
    box(w * 0.4, 0.022, 0.04, dark, pivot, 0, 0, 0.02);
    plate(w * 0.65, 0.018, 0.015, 0.003, mat(color), pivot, 0, 0, 0.044);
    pivot.userData.target = pivot.rotation.x = on ? -0.6 : 0.6;
    g.add(pivot);
    const flag = box(w * 0.5, 0.01, 0.004, mat(on ? 0xd32f2f : 0x2e9e4f), g, x, y + 0.03, 0.093);
    tag(text, Math.min(w, 0.1) * 0.95, 0.03, g, x, y + 0.058, 0.096);
    for (const o of [body, pivot, flag]) o.traverse((p) => { p.userData.lever = lever; });
    panel.levers.push(pivot);
  };
  plate(0.76, 0.76, 0.07, 0.03, white, g, 0.028, 0, 0);
  tag('TABLEAU', 0.2, 0.04, g, 0.028, 0.35, 0.042);
  for (let r = 0; r < ROWS; r++) box(0.72, 0.035, 0.008, metal, g, 0.028, rowY(r), 0.045);
  plate(0.15, 0.3, 0.07, 0.015, white, g, MAIN_X, 0, 0);
  device(0, main, 0.12, MAIN_X, 0, 0xc62f25, 'MAIN');
  // the supply from the street: down from above into the meter, then on to the main
  const METER_X = MAIN_X - 0.23, top = HEIGHT - panel.y;
  plate(0.2, 0.3, 0.08, 0.02, white, g, METER_X, 0, 0.005);
  plate(0.13, 0.06, 0.005, 0.006, dark, g, METER_X, 0.03, 0.05);
  tag('SONELGAZ', 0.17, 0.035, g, METER_X, 0.11, 0.052);
  tag('kWh', 0.06, 0.03, g, METER_X, -0.05, 0.052);
  box(0.035, top - 0.14, 0.035, dark, g, METER_X, (top + 0.14) / 2, 0.01);
  for (const x of [METER_X + 0.06, MAIN_X]) box(0.025, 0.08, 0.025, dark, g, x, -0.18, 0.01);
  box(MAIN_X - METER_X - 0.035, 0.025, 0.025, dark, g, (MAIN_X + METER_X + 0.06) / 2, -0.22, 0.01);
  for (const m of mods) {
    const id = m.type === 'id';
    device(m.m, m.on, id ? 0.105 : 0.05, modX(m), rowY(m.row), id ? 0x222222 : 0x1f5fbf, id ? '30mA' : `${m.row + 1}.${m.slot - 1}`);
  }
  combs.forEach((fitted, r) => {
    const inRow = mods.filter((m) => m.row === r);
    if (!fitted || !inRow.length) return;
    const xs = inRow.map(modX), a = Math.min(...xs) - 0.02, b = Math.max(...xs) + 0.02;
    for (const [color, dy] of [[0xd32f2f, 0.108], [0x1e66d0, 0.092]]) {
      box(b - a, 0.012, 0.012, mat(color), g, (a + b) / 2, rowY(r) + dy, 0.092);
      // teeth down into each module
      for (const x of xs) box(0.007, 0.03, 0.007, metal, g, x + (dy > 0.1 ? -0.01 : 0.01), rowY(r) + dy - 0.018, 0.092);
    }
  });
  g.traverse((o) => { o.userData.device = panel; });
}

// ---------- wiring in grooves ----------
function segment(group, a, b, size, material) {
  const m = box(size, size, a.distanceTo(b) + size, material, group);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
}
function addWire(a, b, color) {
  const group = new THREE.Group(), material = mat(color, { emissive: color, emissiveIntensity: 0.25 });
  const o = (Object.values(COLORS).indexOf(color) - 1) * 0.028; // gap between colours
  const foot = (e) => (e.d.c ? new THREE.Vector3(e.d.c.x, HEIGHT - 0.025, e.d.c.z)
    : new THREE.Vector3(e.d.u.x - Math.sin(e.d.u.r) * 0.035 + o * Math.abs(Math.cos(e.d.u.r)), e.d.y, e.d.u.z - Math.cos(e.d.u.r) * 0.035 + o * Math.abs(Math.sin(e.d.u.r))));
  const p = foot(a), q = foot(b);
  for (const [e, v] of [[a, p], [b, q]]) {
    if (e.d !== panel) continue;
    const m = e.t.length > 1 ? modOf(e.t) : null;
    const across = (m ? modX(m) : MAIN_X) + (e.t === 'E' ? 0 : e.t.includes('N') ? 0.012 : -0.012);
    const { x, z, r } = panel.u;
    v.set(x + Math.cos(r) * across + Math.sin(r) * 0.1, panel.y + (m ? rowY(m.row) + (e.t[0] === 'i' ? 0.08 : -0.08) : -0.09),
      z - Math.sin(r) * across + Math.cos(r) * 0.1);
  }
  if (a.d === panel && b.d === panel) { // stays inside the tableau
    const h = (p.y + q.y) / 2 + (Math.abs(p.y - q.y) < 0.01 ? 0.04 * Math.sign(p.y - panel.y || 1) : 0);
    const path = [p, new THREE.Vector3(p.x, h, p.z), new THREE.Vector3(q.x, h, q.z), q];
    for (let i = 1; i < path.length; i++) segment(group, path[i - 1], path[i], 0.007, material);
    scene.add(group);
    wires.push({ a, b, group, color });
    return;
  }
  const n = a.d.c || b.d.c ? null : new THREE.Vector3(Math.sin(a.d.u.r), 0, Math.cos(a.d.u.r));
  const sameWall = n && a.d.u.r === b.d.u.r && Math.abs(n.x * (b.d.u.x - a.d.u.x) + n.z * (b.d.u.z - a.d.u.z)) < 0.05;
  const h = sameWall ? HEIGHT - 0.35 + o : HEIGHT - 0.025;
  const high = (v, k = 0) => new THREE.Vector3(v.x + k, h, v.z + k);
  const front = sameWall ? [p, high(p), high(q), q]
    : [p, high(p), high(p, o), new THREE.Vector3(q.x + o, h, p.z + o), high(q, o), high(q), q];
  for (let i = 1; i < front.length; i++) segment(group, front[i - 1], front[i], 0.012, material);
  scene.add(group);
  wires.push({ a, b, group, color });
}

// ---------- highlighted places to install things ----------
const spotMaterial = new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.4, depthWrite: false });
const spots = new THREE.Group();
scene.add(spots);
function showSpots() {
  spots.clear();
  if (tool !== 'light') return;
  const light = true;
  const geometry = new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32);
  for (const s of CEILING_SPOTS) {
    if (devices.some((d) => d.c && Math.hypot(d.c.x - s.x, d.c.z - s.z) < 0.25)) continue;
    const m = new THREE.Mesh(geometry, spotMaterial);
    m.position.set(s.x, HEIGHT - 0.02, s.z);
    m.userData.spot = s;
    spots.add(m);
  }
}

// ---------- electricity: only "what is joined to what" ----------
const key = (d, t) => `${d.id}.${t}`;
function nets(skip, closed) { // skip: a disjoncteur treated as off. closed: every switch shut
  const parent = {};
  const find = (k) => (parent[k] && parent[k] !== k ? (parent[k] = find(parent[k])) : k);
  const join = (p, q) => { parent[find(p)] = find(q); };
  for (const w of wires) join(key(w.a.d, w.a.t), key(w.b.d, w.b.t));
  for (const d of devices) if (d.kind === 'switch' && (d.on || closed)) join(key(d, '1'), key(d, '2'));
  for (const d of devices) {
    if (d.kind !== 'vv') continue;
    join(key(d, 'C'), key(d, d.on ? '2' : '1'));
    if (closed) join(key(d, 'C'), key(d, d.on ? '1' : '2'));
  }
  const at = (t) => key(panel, t);
  for (const m of mods) if (m.on && m !== skip && !closed) for (const p of ['L', 'N']) join(at(`i${p}${m.m}`), at(`o${p}${m.m}`));
  // the peigne: feeds every disjoncteur of its row from the différentiel's outputs
  combs.forEach((fitted, r) => {
    if (!fitted) return;
    const inRow = mods.filter((m) => m.row === r);
    for (const p of ['L', 'N']) {
      const points = inRow.map((m) => at(`${m.type === 'id' ? 'o' : 'i'}${p}${m.m}`));
      points.forEach((x) => join(points[0], x));
    }
  });
  return find;
}
// the net that carries the phase, if the main is on
const liveNet = (find) => (main ? find(key(panel, 'L')) : null);
function senses(d, t) {
  const find = nets();
  const lamps = devices.filter((o) => o.kind === 'light').map((o) => [find(key(o, 'L')), find(key(o, 'N'))]);
  const N = find(key(panel, 'N')), E = find(key(panel, 'E')), at0 = (net) => (net === E ? N : net);
  return sense(at0(find(key(d, t))), liveNet(find), N, lamps.map((pair) => pair.map(at0)));
}
const isLive = (d, t) => senses(d, t) === 'L';
// would taking these wires out leave one of their ends live? (a broken neutral under load does)
function leavesLive(gone) {
  const all = wires;
  wires = all.filter((w) => !gone.includes(w));
  const hot = gone.some((w) => isLive(w.a.d, w.a.t) || isLive(w.b.d, w.b.t));
  wires = all;
  return hot;
}
// what is wired after a disjoncteur, counting every switch as if it were closed
function feeds(m) {
  const find = nets(null, true), ends = [find(key(panel, `oL${m.m}`)), find(key(panel, `oN${m.m}`))];
  const count = (kind, word) => {
    const n = devices.filter((d) => d.kind === kind && ['L', 'N'].some((t) => ends.includes(find(key(d, t))))).length;
    return n ? `${n} ${word}${n > 1 ? 's' : ''}` : null;
  };
  return [count('socket', 'socket'), count('light', 'light')].filter(Boolean).join(', ') || 'nothing yet';
}

// several games: game 1 keeps the original key, so a house saved before this stays where it was
const GAME = 'worksim.game', GAMES = 'worksim.games';
const number = (k) => { try { return Number(localStorage.getItem(k)) || 1; } catch { return 1; } };
const game = number(GAME), games = Math.max(number(GAMES), game);
const slot = game === 1 ? '' : `.${game}`;
const SAVE = 'worksim.electricity.v3' + slot, OLD_SAVE = 'worksim.electricity.v2'; // v2: the smaller house
let resetting = false;
function save() {
  if (resetting) return;
  const end = (e) => [e.d.id, e.t];
  const p = camera.position, r = camera.rotation;
  try {
    localStorage.setItem(SAVE, JSON.stringify({
      main, tableau: { mods, combs, nextM }, view: [p.x, p.z, r.x, r.y],
      devices: devices.map((d) => [d.id, d.kind, d.u, d.y, d.c ?? null, d.on]),
      wires: wires.map((w) => [end(w.a), end(w.b), w.color]),
    }));
  } catch { say('Could not save on this phone.'); }
}
function load() {
  try {
    let data = JSON.parse(localStorage.getItem(SAVE));
    if (!data && game === 1) {
      const old = JSON.parse(localStorage.getItem(OLD_SAVE));
      if (!old) return;
      data = moveSave(old);
    }
    if (!data) return; // a new game
    for (const [id, kind, u, y, c, on] of data.devices) {
      const d = kind === 'panel' ? panel : addDevice(kind, u, y, c);
      d.id = id; d.on = on;
      nextId = Math.max(nextId, id + 1);
    }
    const end = ([id, t]) => ({ d: devices.find((d) => d.id === id), t });
    main = data.main;
    if (data.tableau) ({ mods, combs, nextM } = data.tableau);
    buildPanel(); // wires need to know where the modules are
    // older saves had a ready-made tableau: its wires are left out
    for (const [a, b, color] of data.wires) {
      if (!data.tableau && [a, b].some(([id]) => id === panel.id)) continue;
      addWire(end(a), end(b), color);
    }
    const [x, z, rx, ry] = data.view;
    camera.position.set(x, 1.6, z);
    camera.rotation.set(rx, ry, 0);
  } catch { say('The saved game could not be loaded.'); }
}
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', save);

function update() {
  let find = nets();
  const shorted = () => { const f = nets(); return f(key(panel, 'L')) === f(key(panel, 'N')); };
  while (main && shorted()) {
    // the disjoncteur that cuts the fault off trips; if none does, the main does
    const culprit = mods.find((m) => { const f = nets(m); return m.type === 'dj' && m.on && f(key(panel, 'L')) !== f(key(panel, 'N')); });
    if (culprit) culprit.on = false; else main = false;
    sfx.short();
    say(`SPARK! Live met neutral. ${culprit ? modName(culprit) : 'The main'} switched off.`);
    $('flash').style.transition = 'none'; $('flash').style.opacity = 0.9;
    setTimeout(() => { $('flash').style.transition = ''; $('flash').style.opacity = 0; }, 60);
    navigator.vibrate?.(200);
    find = nets();
  }
  // earth faults and borrowed neutrals
  while (main) {
    const ends = { L: key(panel, 'L'), N: key(panel, 'N'), E: key(panel, 'E') };
    const lamps = devices.filter((d) => d.kind === 'light').map((d) => [key(d, 'L'), key(d, 'N')]);
    const culprit = mods.find((m) => m.type === 'id' && m.on && leaks(find, nets(m), ends, lamps));
    if (culprit) culprit.on = false;
    else if (find(ends.L) === find(ends.E)) main = false;
    else break;
    sfx.short();
    say(`TRIP! Current is leaking to earth or returning the wrong way. ${culprit ? modName(culprit) : 'The main'} switched off.`);
    find = nets();
  }
  const live = liveNet(find), N = find(key(panel, 'N'));
  let used = 0;
  for (const d of devices) {
    if (d.kind !== 'socket' && d.kind !== 'light') continue;
    const a = find(key(d, 'L')), b = find(key(d, 'N'));
    const E = find(key(panel, 'E')), back = (net) => net === N || (d.kind === 'light' && net === E);
    d.works = (a === live && back(b)) || (b === live && back(a));
    d.led?.material.color.set(d.works ? 0x22ff55 : 0x444444);
    if (d.bulb) {
      d.halo.visible = d.works;
      d.bulb.material.color.set(d.works ? 0xfff2b0 : 0xdddddd);
      d.bulb.material.opacity = d.works ? 1 : 0.75;
      d.bulb.material.emissive.set(d.works ? 0xffc040 : 0x000000);
      if (d.works && used < lights.length) { if (d.c) lights[used].position.set(d.c.x, HEIGHT - 0.4, d.c.z); else lights[used].position.set(d.u.x + Math.sin(d.u.r) * 0.3, d.y, d.u.z + Math.cos(d.u.r) * 0.3); lights[used].visible = true; lights[used++].intensity = evening ? 13 : 10; }
    }
  }
  lights.slice(used).forEach((l) => { l.visible = false; });
  [main, ...mods.map((m) => m.on)].forEach((on, i) => {
    panel.levers[i].userData.target = on ? -0.6 : 0.6;
    panel.group.children.filter((o) => o.geometry?.parameters?.height === 0.01 && o.userData.lever === (i ? mods[i - 1].m : 0))
      .forEach((flag) => flag.material.color.set(on ? 0xd32f2f : 0x2e9e4f));
  });
  for (const d of devices) if (d.lever) d.lever.userData.target = d.on ? -0.25 : 0.25;
  showSpots();
  save();
  checkMission({ mods, devices, find: nets(), key, panel });
}

// ---------- tools and close-up sheet ----------
const TOOLS = { use: 'Use', wire: 'Wire', driver: 'Tester screwdriver', probes: '2-probe tester', socket: '+ Socket', switch: '+ Switch', vv: '+ Va-et-vient', light: '+ Light', box: '+ Boîte', remove: 'Remove' };
// small line drawings for the tool buttons (24 x 24)
const ICONS = {
  use: 'M9 11V4a2 2 0 0 1 4 0v7l5 1.5a2 2 0 0 1 1.4 2.2L18.5 21H11l-5-6a1.8 1.8 0 0 1 3-2z',
  wire: 'M4 20c8 0 2-16 10-16h6M17 1v6',
  driver: 'M3 21l8-8M10 10l4 4 7-7-4-4z',
  probes: 'M5 3v11l2 7M19 3v11l-2 7M5 3h3M19 3h-3',
  socket: 'M4 4h16v16H4zM9 12h.01M15 12h.01',
  switch: 'M5 3h14v18H5zM9 7h6v10H9zM9 12h6',
  vv: 'M7 20V5M3 9l4-4 4 4M17 4v15M13 15l4 4 4-4',
  light: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v2h6v-2a6 6 0 0 0-3-11z',
  box: 'M4 4h16v16H4zM8 8h.01M16 8h.01M8 16h.01M16 16h.01M12 12h.01',
  remove: 'M5 7h14M9 7V4h6v3M7 7l1 14h8l1-14',
};
const COLORS = { Red: 0xd32f2f, Blue: 0x1e66d0, Black: 0x151515, 'Green/yellow': 0x8bc34a };
let openedAt = -1000, doomed = null, tool = 'use', start = null, color = 'Red';
function button(parent, text, onClick, on) {
  const b = document.createElement('button');
  b.textContent = text; b.onclick = () => { if (performance.now() - openedAt > 400) onClick(); };
  if (on) b.className = 'on';
  parent.append(b);
  return b;
}
function pick(k) { tool = k; start = null; doomed = null; close(); drawTools(); showSpots(); }
function toolButton(parent, k, text, onClick, on) {
  const b = button(parent, text, onClick, on);
  b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`);
  return b;
}
const ADD = ['socket', 'switch', 'vv', 'light', 'box'], CHECK = ['driver', 'probes', 'remove'];
function menu(title, kinds) {
  open(title);
  for (const k of kinds) toolButton(row(), k, TOOLS[k].replace('+ ', ''), () => pick(k), k === tool);
  if (kinds === CHECK) {
    if (stored(BACKUP)) button(row(), 'Restore the erased house', restoreSheet);
    button(row(), 'Reset the house…', resetSheet);
  }
  button(row(), 'Close', close);
}
const BACKUP = 'worksim.electricity.backup' + slot;
const stored = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
// make the saved house "house", keeping the present one as the backup if anything was built
function swapHouse(house) {
  save();
  try {
    const now = stored(SAVE);
    if (now && JSON.parse(now).devices.length > 1) localStorage.setItem(BACKUP, now);
    if (house) localStorage.setItem(SAVE, house); else localStorage.removeItem(SAVE);
    if (game === 1) localStorage.removeItem(OLD_SAVE);
  } catch { return say('Could not make a backup, so nothing was changed.'); }
  resetting = true; // stop the page from saving over it while reloading
  location.reload();
}
function resetSheet() {
  open('Erase the whole house?');
  button(row(), 'No, keep my house', close, true);
  const hold = button(row(), 'Hold for 3 seconds to erase', () => {});
  hold.style.touchAction = 'none';
  let timer;
  const stop = () => { clearTimeout(timer); hold.textContent = 'Hold for 3 seconds to erase'; };
  hold.onpointerdown = () => { hold.textContent = 'Keep holding…'; timer = setTimeout(() => { if (hold.isConnected && !$('sheet').hidden) swapHouse(null); }, 3000); };
  hold.onpointerup = hold.onpointerleave = hold.onpointercancel = stop;
  hold.oncontextmenu = (e) => e.preventDefault();
}
function restoreSheet() {
  open('Bring back the erased house? The present one becomes the backup.');
  button(row(), 'Restore', () => swapHouse(stored(BACKUP)));
  button(row(), 'Cancel', close);
}
function drawTools() {
  $('tools').replaceChildren();
  const adding = ADD.includes(tool), checking = CHECK.includes(tool);
  toolButton($('tools'), 'use', 'Use', () => pick('use'), tool === 'use');
  toolButton($('tools'), 'wire', 'Wire', () => pick('wire'), tool === 'wire');
  toolButton($('tools'), adding ? tool : 'socket', adding ? TOOLS[tool] : '+ Add', () => menu('Add to the house', ADD), adding);
  const name = { driver: 'Screwdriver', probes: '2 probes', remove: 'Remove' }[tool];
  toolButton($('tools'), checking ? tool : 'driver', name ?? 'Tools', () => menu(`Tools · ${fps} fps`, CHECK), checking);
}
const row = () => $('sheet').appendChild(document.createElement('div'));
function open(title) {
  // the title and a way out stay at the top, however long the menu is
  const head = document.createElement('header');
  const x = Object.assign(document.createElement('button'), { textContent: '✕', ariaLabel: 'Close menu', onclick: () => { start = null; close(); } });
  head.append(Object.assign(document.createElement('strong'), { textContent: title }), x);
  $('sheet').replaceChildren(head);
  $('sheet').hidden = false;
  openedAt = performance.now();
}
const close = () => { $('sheet').hidden = true; };
function shock() { sfx.shock(); say('Electric shock! Switch the power off before touching wires.'); navigator.vibrate?.([80, 40, 80]); }

function toggle(lever) { // 0 is the main, else a module number
  const m = mods.find((o) => o.m === lever);
  if (m) m.on = !m.on; else main = !main;
  sfx.breaker();
  navigator.vibrate?.(30);
  update();
}
const rowLive = (r) => mods.some((m) => m.row === r && modTerms(m).some((t) => isLive(panel, t)));
function rebuild() { sfx.place(); buildPanel(); update(); panelSheet(); }
function fit(type, r) {
  if (rowLive(r) && combs[r]) return shock();
  const taken = mods.filter((m) => m.row === r);
  let slot = type === 'id' ? 0 : 2;
  while (type === 'dj' && taken.some((m) => m.slot === slot)) slot++;
  if (slot >= SLOTS) return;
  mods.push({ m: nextM++, type, row: r, slot, on: false });
  rebuild();
}
function panelSheet() {
  open('Tableau: build it and switch it');
  button(row(), `Main: ${main ? 'ON' : 'OFF'}`, () => { toggle(0); panelSheet(); }, main);
  for (let r = 0; r < ROWS; r++) {
    const inRow = mods.filter((m) => m.row === r).sort((a, b) => a.slot - b.slot);
    row().textContent = `Row ${r + 1}`;
    const list = row();
    for (const m of inRow) button(list, `${modName(m)}: ${m.on ? 'ON' : 'OFF'}${m.type === 'dj' ? ` (${feeds(m)})` : ''}`, () => { toggle(m.m); panelSheet(); }, m.on);
    const adds = row();
    if (inRow.filter((m) => m.type === 'dj').length < SLOTS - 2) button(adds, '+ Disjoncteur', () => fit('dj', r));
    if (!inRow.some((m) => m.type === 'id')) button(adds, '+ Différentiel', () => fit('id', r));
    if (inRow.length) button(adds, combs[r] ? 'Take off peigne' : 'Fit peigne', () => {
      if (rowLive(r)) return shock();
      combs[r] = !combs[r];
      rebuild();
    }, combs[r]);
  }
  button(row(), 'Close', close);
}
function wireSheet(d, mod) {
  const title = mod ? modName(mod) : d === panel ? 'Main' : KINDS[d.kind].name;
  open(start ? `From ${termName(start.d, start.t)}: now pick the other end on ${title}` : `${title}: choose a terminal`);
  const colors = row();
  for (const c of Object.keys(COLORS)) button(colors, c, () => { color = c; wireSheet(d, mod); }, c === color);
  for (const t of termsOf(d, mod)) {
    const mine = wires.filter((w) => [w.a, w.b].some((e) => e.d === d && e.t === t));
    const r = row();
    const to = mine.map((w) => { const e = w.a.d === d && w.a.t === t ? w.b : w.a; return termName(e.d, e.t); }).join(', ');
    const name = mod ? `${t[1]} ${t[0] === 'i' ? 'in (top)' : 'out (bottom)'}` : `Terminal ${t}`;
    button(r, `${name}${to ? ' → ' + to : ''}`, () => {
      close();
      if (isLive(d, t)) return shock();
      if (!start) { start = { d, t }; return say('Now tap the device for the other end.'); }
      if (start.d === d && start.t === t) return;
      if (isLive(start.d, start.t)) return shock();
      const ends = [start, { d, t }];
      const full = ends.some((e) => e.d.kind !== 'box' && !(e.d === panel && e.t === 'E')
        && wires.filter((w) => [w.a, w.b].some((x) => x.d === e.d && x.t === e.t)).length >= 2);
      if (full) { start = null; return say('Only 2 wires fit in a terminal. Use a boîte to join more.'); }
      const green = color === 'Green/yellow';
      const wrong = ends.some((e) => e.t === 'E') ? !green : green && ends.some((e) => e.d.kind !== 'box');
      addWire(start, { d, t }, COLORS[color]); sfx.connect();
      start = null; say(wrong ? 'Connected, but green/yellow is for earth, and only for earth.' : 'Wire connected.'); update();
    });
    if (mine.length && !start) {
      let sure = false;
      const off = button(r, 'Disconnect', () => {
        if (!sure) { sure = true; off.textContent = 'Tap again'; return; }
        close();
        if (isLive(d, t) || leavesLive(mine)) return shock();
        for (const w of mine) scene.remove(w.group);
        wires = wires.filter((w) => !mine.includes(w)); update();
      });
    }
  }
  button(row(), 'Cancel', () => { start = null; close(); });
}

function testSheet(d, mod, picked = [], lit = null) {
  const two = tool === 'probes';
  open(`${two ? '2-probe tester' : 'Tester screwdriver'} on ${mod ? modName(mod) : d === panel ? 'Main' : KINDS[d.kind].name}`);
  const lamp = row();
  lamp.style.justifyContent = 'center';
  const glow = lamp.appendChild(document.createElement('span'));
  glow.style.cssText = `width:3rem;height:3rem;border-radius:50%;border:3px solid #aaa;background:${lit ? '#ff7a1a' : '#111'};box-shadow:${lit ? '0 0 1.5rem #ff7a1a' : 'none'}`;
  const result = row();
  result.style.justifyContent = 'center';
  result.textContent = lit === null ? (two && picked.length ? 'Now the second probe' : two ? 'Place the first probe' : 'Touch a point') : lit ? 'LIGHTS UP' : 'Stays dark';
  const points = row();
  points.style.justifyContent = 'center';
  termsOf(d, mod).forEach((t, i) => {
    const text = d.kind === 'socket' ? ['Left hole', 'Right hole'][i] : mod ? `${t[1]} ${t[0] === 'i' ? 'in' : 'out'}` : t;
    button(points, text, () => {
      if (!two) return testSheet(d, mod, [t], isLive(d, t));
      if (picked.length !== 1 || picked[0] === t) return testSheet(d, mod, [t]);
      const ends = [senses(d, picked[0]), senses(d, t)];
      testSheet(d, mod, [picked[0], t], ends.includes('L') && ends.includes('N'));
    }, picked.includes(t));
  });
  button(row(), 'Close', close);
}

const ray = new THREE.Raycaster();

// where the thing would go: the wall in the middle of the screen
const ghost = add(new THREE.BoxGeometry(1, 1, 0.03), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.45, depthWrite: false }));
ghost.visible = false;
function aim() {
  ray.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hit = ray.intersectObjects([...walls, ceiling, ...doorParts])[0];
  if (!hit || !walls.includes(hit.object) || Math.abs(hit.face.normal.y) > 0.5) return null;
  const n = hit.face.normal, at = hit.point;
  const u = { x: at.x + n.x * 0.06, z: at.z + n.z * 0.06, r: Math.atan2(n.x, n.z) };
  const top = HEIGHT - 0.12; // a boîte can sit right under the ceiling
  let y = THREE.MathUtils.clamp(at.y, 0.25, tool === 'box' ? top : HEIGHT - 0.5);
  if (tool === 'box' && y > top - 0.25) y = top;
  const free = !devices.some((d) => d.u && Math.hypot(d.u.x - u.x, d.u.z - u.z, d.y - y) < (d === panel ? 0.85 : 0.16));
  return { u, y, free };
}
function showGhost() {
  const at = KINDS[tool] && tool !== 'light' && $('sheet').hidden ? aim() : null;
  ghost.visible = !!at;
  if (!at) return;
  const size = tool === 'box' ? 0.22 : 0.14;
  ghost.scale.set(size, size, 1);
  ghost.position.set(at.u.x, at.y, at.u.z);
  ghost.rotation.y = at.u.r;
  ghost.material.color.set(at.free ? 0xffd34d : 0xe53935);
}
function tap(x, y) {
  if (!$('sheet').hidden) { start = null; return close(); } // tapping outside a menu closes it
  ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
  const hit = ray.intersectObjects([...spots.children, ...walls, ceiling, ...doorParts, ...devices.map((d) => d.group)])[0];
  const spot = hit?.object.userData.spot;
  if (spot) {
    sfx.place();
    addDevice('light', 0, HEIGHT, { x: spot.x, z: spot.z });
    return update();
  }
  if (!hit || (!hit.object.userData.device && !walls.includes(hit.object) && hit.object !== ceiling)) return; // a door is in the way
  const d = hit.object.userData.device;
  const lever = hit.object.userData.lever;
  const mod = mods.find((m) => m.m === lever);
  if (lever !== undefined && tool === 'use') return toggle(lever);
  if (tool === 'light') {
    if (!d) say('Tap a yellow highlight to install it.');
    return;
  }
  if (KINDS[tool]) {
    const at = aim();
    if (!at) return say('Look at a wall first.');
    if (!at.free) return say('Something is already there.');
    sfx.place();
    addDevice(tool, at.u, at.y);
    return update();
  }
  if (!d) return;
  if (tool === 'wire') return wireSheet(d, mod);
  if (tool === 'driver' || tool === 'probes') return testSheet(d, mod);
  if (tool === 'remove') {
    if (mod) {
      if (modTerms(mod).some((t) => isLive(panel, t))) return shock();
      if (doomed !== mod) { doomed = mod; return say(`Tap again to remove ${modName(mod)}.`); }
      const mine = new Set(modTerms(mod));
      if (leavesLive(wires.filter((w) => [w.a, w.b].some((e) => e.d === panel && mine.has(e.t))))) return shock();
      wires = wires.filter((w) => { const gone = [w.a, w.b].some((e) => e.d === panel && mine.has(e.t)); if (gone) scene.remove(w.group); return !gone; });
      mods = mods.filter((m) => m !== mod);
      buildPanel();
      return update();
    }
    if (d === panel) return say('The tableau stays.');
    if (KINDS[d.kind].terms.some((t) => isLive(d, t))) return shock();
    if (leavesLive(wires.filter((w) => w.a.d === d || w.b.d === d))) return shock();
    if (doomed !== d) { doomed = d; return say(`Tap again to remove this ${KINDS[d.kind].name}.`); }
    wires = wires.filter((w) => { const gone = w.a.d === d || w.b.d === d; if (gone) scene.remove(w.group); return !gone; });
    devices = devices.filter((o) => o !== d);
    scene.remove(d.group);
    return update();
  }
  if (d === panel) return panelSheet();
  if (d.kind === 'switch' || d.kind === 'vv') { d.on = !d.on; sfx.switch(); return update(); }
  const find = nets(), earth = d.kind !== 'socket' ? '' : find(key(d, 'E')) === find(key(panel, 'E')) ? ', earthed' : ', NOT earthed';
  say(`${KINDS[d.kind].name}: ${d.works ? 'working' : 'no electricity'}${earth}.`);
}

// ---------- movement ----------
const keys = {}, move = { x: 0, y: 0 };
addEventListener('keydown', (e) => { keys[e.code] = true; });
addEventListener('keyup', (e) => { keys[e.code] = false; });
const stick = $('stick');
stick.onpointerdown = (e) => stick.setPointerCapture(e.pointerId);
stick.onpointermove = (e) => {
  if (!stick.hasPointerCapture(e.pointerId)) return;
  const r = stick.getBoundingClientRect();
  move.x = THREE.MathUtils.clamp((e.clientX - r.x) / r.width * 2 - 1, -1, 1);
  move.y = THREE.MathUtils.clamp((e.clientY - r.y) / r.height * 2 - 1, -1, 1);
  drawKnob();
};
stick.onlostpointercapture = () => { move.x = move.y = 0; drawKnob(); };
function drawKnob() {
  const length = Math.max(1, Math.hypot(move.x, move.y));
  stick.firstElementChild.style.transform = `translate(${move.x / length * 34}px, ${move.y / length * 34}px)`;
}
const view = renderer.domElement, drags = new Map();
view.onpointerdown = (e) => { view.setPointerCapture(e.pointerId); drags.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 }); };
view.onpointermove = (e) => {
  const p = drags.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
  camera.rotation.y -= dx * 0.005;
  camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - dy * 0.005, -1.3, 1.3);
};
view.onpointerup = (e) => { if (drags.get(e.pointerId)?.moved < 10) tap(e.clientX, e.clientY); drags.delete(e.pointerId); };
view.onpointercancel = (e) => drags.delete(e.pointerId);

const marker = add(new THREE.TorusGeometry(0.12, 0.008, 8, 40), new THREE.MeshBasicMaterial({ color: 0xf2b705 }));
const clock = new THREE.Clock();
// count frames; if the phone cannot keep up, draw at a slightly lower resolution
let fps = 0, frames = 0, since = performance.now();
function measure() {
  frames++;
  const now = performance.now(), time = now - since;
  if (time < 2000) return;
  fps = Math.round(frames * 1000 / time);
  const ratio = renderer.getPixelRatio();
  if (time < 2500 && fps < 55 && ratio > 0.85) { renderer.setPixelRatio(Math.max(0.85, ratio - 0.15)); resize(); }
  frames = 0; since = now;
}
renderer.setAnimationLoop(() => {
  const step = Math.min(clock.getDelta(), 0.05) * 2.6;
  const side = move.x + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const back = move.y + (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  const a = camera.rotation.y, p = camera.position;
  p.x += (side * Math.cos(a) + back * Math.sin(a)) * step;
  p.z += (back * Math.cos(a) - side * Math.sin(a)) * step;
  for (const [x1, z1, x2, z2] of [...BLOCKS, ...furniture]) {
    const cx = THREE.MathUtils.clamp(p.x, x1, x2), cz = THREE.MathUtils.clamp(p.z, z1, z2), gap = Math.hypot(p.x - cx, p.z - cz);
    if (gap > 0 && gap < BODY) { p.x = cx + (p.x - cx) * BODY / gap; p.z = cz + (p.z - cz) * BODY / gap; }
  }
  // no lamp glow through walls
  for (const d of devices) {
    if (!d.halo) continue;
    const { x, z } = d.group.position;
    const side2 = (ax, az, bx, bz, cx, cz) => Math.sign((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
    d.halo.visible = d.works && !SOLID.some(([x1, z1, x2, z2]) => side2(p.x, p.z, x, z, x1, z1) !== side2(p.x, p.z, x, z, x2, z2) && side2(x1, z1, x2, z2, p.x, p.z) !== side2(x1, z1, x2, z2, x, z));
  }
  for (const m of [...panel.levers, ...devices.flatMap((d) => d.lever || [])]) m.rotation.x += (m.userData.target - m.rotation.x) * Math.min(1, step * 9);
  spotMaterial.opacity = 0.35 + 0.15 * Math.sin(clock.elapsedTime * 4);
  marker.visible = !!start;
  if (start) {
    marker.position.copy(start.d.group.position);
    marker.quaternion.copy(start.d.group.quaternion);
    marker.scale.setScalar(start.d === panel ? 3 : 1);
  }
  measure();
  showGhost();
  renderer.render(scene, camera);
});
camera.position.set(X(718), 1.6, Z(700));
camera.rotation.set(0, 0, 0);
const furniture = [];
import('./src/furniture.js').then((m) => m.furnish(scene, furniture)).catch(() => say('The furniture could not be loaded.'));
drawTools();
buildPanel();
load();
startMission(slot, { open, row, button, close, ding: () => sfx.connect() });
update();
