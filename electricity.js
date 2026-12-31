import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const $ = (id) => document.getElementById(id);
const say = (t) => { $('msg').textContent = t; };
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 50);
camera.position.set(0, 1.6, 0.5);
camera.rotation.order = 'YXZ';
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
scene.add(new THREE.HemisphereLight(0xdde6ff, 0x55443a, 1.25));
const sun = new THREE.DirectionalLight(0xfff0dd, 0.7);
sun.position.set(1, 2, -1);
scene.add(sun);
const lights = Array.from({ length: 8 }, () => scene.add(new THREE.PointLight(0xffd595, 0, 6, 1.5)).children.at(-1));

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
// red hollow bricks with ridges, set in rough grey mortar
const bricks = (w) => paint(512, 512, (g) => {
  plain('#9d958a', 5000)(g);
  for (let row = 0; row < 5; row++) for (let i = -1; i < 3; i++) {
    const x = i * 256 + (row % 2) * 128 + 6, y = row * 102.4 + 6, hue = 13 + Math.random() * 7, light = 42 + Math.random() * 9;
    g.fillStyle = `hsl(${hue},56%,${light}%)`;
    g.fillRect(x, y, 244, 90);
    for (let k = 14; k < 85; k += 18) {
      g.fillStyle = '#00000030'; g.fillRect(x, y + k, 244, 3);
      g.fillStyle = '#ffffff24'; g.fillRect(x, y + k + 3, 244, 2);
    }
  }
  speckle(g, 512, 512, 3500);
}, w / 0.9, 2.8);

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

// ---------- room ----------
// traced from the floor plan (pixels), at 1.3 times its size
const X = (px) => (px - 630) * 0.011, Z = (py) => (py - 432) * 0.0117;
const across = (py, a, b) => [X(a), Z(py), X(b), Z(py)], down = (px, a, b) => [X(px), Z(a), X(px), Z(b)];
const SOLID = [
  across(88, 142, 1118), across(778, 142, 672), across(778, 764, 1118), down(142, 88, 778), down(1118, 88, 778),
  across(274, 142, 628), across(274, 705, 733), across(274, 810, 823),
  down(490, 88, 183), down(490, 258, 274), down(718, 88, 274),
  down(612, 274, 320), down(612, 400, 778),
  down(823, 274, 368), down(823, 436, 486), down(823, 558, 778),
  across(333, 823, 1118), across(453, 823, 1118),
];
const LINTELS = [across(274, 628, 705), across(274, 733, 810), down(490, 183, 258), down(612, 320, 400), down(823, 368, 436), down(823, 486, 558), across(778, 672, 764)];
const wall = ([x1, z1, x2, z2], h, y) => {
  const w = x2 - x1 + 0.14, d = z2 - z1 + 0.14;
  return add(new THREE.BoxGeometry(w, h, d), mat(0x999999, { map: bricks(Math.max(w, d)), roughness: 0.95 }), scene, (x1 + x2) / 2, y, (z1 + z2) / 2);
};
const walls = [...SOLID.map((s) => wall(s, 2.8, 1.4)), ...LINTELS.map((s) => wall(s, 0.6, 2.5))];
const BLOCKS = [...SOLID, across(778, 672, 764)]; // the front door stays shut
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
}, 4.5, 6.7);
const floor = add(new THREE.PlaneGeometry(10.74, 8.07), mat(0xffffff, { map: planks, roughness: 0.45 }));
floor.rotation.x = -Math.PI / 2;
const ceiling = add(new THREE.PlaneGeometry(10.74, 8.07), new THREE.MeshBasicMaterial({ map: paint(512, 512, plain('#45474a', 9000), 5, 4) }), scene, 0, 2.8, 0);
ceiling.rotation.x = Math.PI / 2;

const door = new THREE.Group();
const wood = rough(paint(256, 512, (g) => {
  g.fillStyle = '#6b4428'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 90; i++) { g.fillStyle = i % 2 ? '#0000002a' : '#ffffff14'; g.fillRect(Math.random() * 256, 0, 1 + Math.random() * 3, 512); }
}));
box(1, 2.1, 0.04, wood, door);
for (const y of [0.5, -0.5]) plate(0.68, 0.78, 0.012, 0.02, wood, door, 0, y, 0.026);
for (const x of [-0.54, 0.54]) box(0.08, 2.18, 0.07, mat(0x3f2819), door, x, 0.03, 0);
box(1.16, 0.08, 0.07, mat(0x3f2819), door, 0, 1.09, 0);
box(0.13, 0.025, 0.025, mat(0xc9a44c, { metalness: 0.7, roughness: 0.3 }), door, 0.34, 0, 0.075);
disc(0.03, 0.04, mat(0xc9a44c, { metalness: 0.7, roughness: 0.3 }), door, 0.4, 0, 0.045);
scene.add(door);
door.position.set(X(718), 1.05, Z(778));

// ---------- devices ----------
const KINDS = {
  panel: { name: 'Panel', terms: ['L', 'N'] },
  socket: { name: 'Socket', terms: ['L', 'N'] },
  switch: { name: 'Switch', terms: ['1', '2'] },
  vv: { name: 'Va-et-vient', terms: ['C', '1', '2'] },
  light: { name: 'Light', terms: ['L', 'N'] },
  box: { name: 'Boîte', terms: ['L', 'N', 'R1', 'R2', 'R3'] },
};
let devices = [], wires = [], nextId = 1, main = false, breaker = false;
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
    plate(0.46, 0.5, 0.07, 0.03, white, g);
    plate(0.38, 0.29, 0.01, 0.012, mat(0xd3d6d6), g, 0, -0.01, 0.04);
    box(0.36, 0.035, 0.008, metal, g, 0, -0.01, 0.049);
    label('TABLEAU', 0.2, 0.045, g, 0, 0.195, 0.042);
    d.levers = []; d.flags = [];
    ['MAIN', 'ROOM'].forEach((text, i) => {
      const x = i ? 0.075 : -0.075;
      plate(0.11, 0.22, 0.045, 0.01, mat(0xf7f7f3), g, x, -0.01, 0.066);
      box(0.045, 0.085, 0.004, dark, g, x, -0.02, 0.093);
      const pivot = new THREE.Group();
      pivot.position.set(x, -0.02, 0.09);
      box(0.026, 0.026, 0.05, dark, pivot, 0, 0, 0.025);
      plate(0.046, 0.022, 0.018, 0.006, mat(i ? 0x1f5fbf : 0xc62f25), pivot, 0, 0, 0.055);
      pivot.userData.target = pivot.rotation.x = 0.6;
      pivot.traverse((o) => { o.userData.lever = i; });
      g.add(pivot);
      d.levers.push(pivot);
      d.flags.push(box(0.03, 0.012, 0.004, mat(0x2e9e4f), g, x, 0.042, 0.093));
      label(text, 0.1, 0.028, g, x, 0.075, 0.094);
      for (const sy of [0.11, -0.13]) disc(0.011, 0.006, metal, g, x, sy, 0.091);
    });
  } else if (kind === 'light') {
    disc(0.075, 0.03, white, g, 0, 0, -0.005);
    disc(0.032, 0.05, metal, g, 0, 0, 0.03);
    for (const z of [0.025, 0.04]) add(new THREE.TorusGeometry(0.033, 0.003, 8, 24), metal, g, 0, 0, z);
    d.bulb = add(new THREE.SphereGeometry(0.065, 24, 18), mat(0xe8eef0, { transparent: true, opacity: 0.75, roughness: 0.1 }), g, 0, 0, 0.11);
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
      d.led = disc(0.006, 0.006, mat(0x555555), g, 0.052, 0.052, 0.018);
    }
  }
  g.traverse((o) => { o.userData.device = d; });
  if (c) { g.position.set(c.x, 2.74, c.z); g.rotation.x = Math.PI / 2; } else { g.position.set(u.x, y, u.z); g.rotation.y = u.r; }
  scene.add(g);
  devices.push(d);
  return d;
}
const panel = addDevice('panel', { x: X(612) + 0.13, z: Z(690), r: Math.PI / 2 }, 1.5);

// ---------- wiring in grooves ----------
function segment(group, a, b, size, material) {
  const m = box(size, size, a.distanceTo(b) + size, material, group);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
}
function addWire(a, b, color) {
  const group = new THREE.Group(), material = mat(color, { emissive: color, emissiveIntensity: 0.25 });
  const lane = (wires.length % 5) * 0.015, top = 2.45 + lane;
  const foot = (e) => (e.d.c ? new THREE.Vector3(e.d.c.x, 2.775, e.d.c.z) : new THREE.Vector3(e.d.u.x - Math.sin(e.d.u.r) * 0.035, e.d.y, e.d.u.z - Math.cos(e.d.u.r) * 0.035));
  const p = foot(a), q = foot(b);
  const n = a.d.c || b.d.c ? null : new THREE.Vector3(Math.sin(a.d.u.r), 0, Math.cos(a.d.u.r));
  const sameWall = n && a.d.u.r === b.d.u.r && Math.abs(n.dot(q.clone().sub(p))) < 0.05;
  const h = sameWall ? top : 2.775 - lane / 3;
  const high = (v) => new THREE.Vector3(v.x, h, v.z);
  const route = () => [p, high(p), new THREE.Vector3(q.x + (sameWall ? 0 : lane), h, p.z), high(q), q];
  const front = route();
  for (let i = 1; i < front.length; i++) {
    segment(group, front[i - 1], front[i], 0.012, material);
  }
  scene.add(group);
  wires.push({ a, b, group, color });
}

// ---------- electricity: only "what is joined to what" ----------
const key = (d, t) => `${d.id}.${t}`;
function nets() {
  const parent = {};
  const find = (k) => (parent[k] && parent[k] !== k ? (parent[k] = find(parent[k])) : k);
  const join = (p, q) => { parent[find(p)] = find(q); };
  for (const w of wires) join(key(w.a.d, w.a.t), key(w.b.d, w.b.t));
  for (const d of devices) if (d.kind === 'switch' && d.on) join(key(d, '1'), key(d, '2'));
  for (const d of devices) if (d.kind === 'vv') join(key(d, 'C'), key(d, d.on ? '2' : '1'));
  return find;
}
const powered = () => main && breaker;
function isLive(d, t) {
  if (!powered()) return false;
  const find = nets(), k = find(key(d, t)), L = find(key(panel, 'L'));
  if (k === L) return true;
  if (k === find(key(panel, 'N'))) return false;
  return devices.some((o) => o.kind === 'light' && [['L', 'N'], ['N', 'L']].some(([x, y]) => find(key(o, x)) === k && find(key(o, y)) === L));
}

const SAVE = 'worksim.electricity.v2';
let resetting = false;
function save() {
  if (resetting) return;
  const end = (e) => [e.d.id, e.t];
  const p = camera.position, r = camera.rotation;
  try {
    localStorage.setItem(SAVE, JSON.stringify({
      main, breaker, view: [p.x, p.z, r.x, r.y],
      devices: devices.map((d) => [d.id, d.kind, d.u, d.y, d.c ?? null, d.on]),
      wires: wires.map((w) => [end(w.a), end(w.b), w.color]),
    }));
  } catch { say('Could not save on this phone.'); }
}
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE));
    if (!data) return;
    for (const [id, kind, u, y, c, on] of data.devices) {
      const d = kind === 'panel' ? panel : addDevice(kind, u, y, c);
      d.id = id; d.on = on;
      nextId = Math.max(nextId, id + 1);
    }
    const end = ([id, t]) => ({ d: devices.find((d) => d.id === id), t });
    for (const [a, b, color] of data.wires) addWire(end(a), end(b), color);
    ({ main, breaker } = data);
    const [x, z, rx, ry] = data.view;
    camera.position.set(x, 1.6, z);
    camera.rotation.set(rx, ry, 0);
  } catch { say('The saved game could not be loaded.'); }
}
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', save);

function update() {
  let find = nets();
  const L = find(key(panel, 'L')), N = find(key(panel, 'N'));
  if (powered() && L === N) {
    breaker = false;
    sfx.short();
    say('SPARK! Live met neutral. The breaker switched off.');
    $('flash').style.transition = 'none'; $('flash').style.opacity = 0.9;
    setTimeout(() => { $('flash').style.transition = ''; $('flash').style.opacity = 0; }, 60);
    navigator.vibrate?.(200);
  }
  let used = 0;
  for (const d of devices) {
    if (d.kind !== 'socket' && d.kind !== 'light') continue;
    const a = find(key(d, 'L')), b = find(key(d, 'N'));
    d.works = powered() && ((a === L && b === N) || (a === N && b === L));
    d.led?.material.color.set(d.works ? 0x22ff55 : 0x444444);
    if (d.bulb) {
      d.halo.visible = d.works;
      d.bulb.material.color.set(d.works ? 0xfff2b0 : 0xdddddd);
      d.bulb.material.opacity = d.works ? 1 : 0.75;
      d.bulb.material.emissive.set(d.works ? 0xffc040 : 0x000000);
      if (d.works && used < lights.length) { if (d.c) lights[used].position.set(d.c.x, 2.4, d.c.z); else lights[used].position.set(d.u.x + Math.sin(d.u.r) * 0.3, d.y, d.u.z + Math.cos(d.u.r) * 0.3); lights[used++].intensity = 6; }
    }
  }
  lights.slice(used).forEach((l) => { l.intensity = 0; });
  [main, breaker].forEach((on, i) => {
    panel.levers[i].userData.target = on ? -0.6 : 0.6;
    panel.flags[i].material.color.set(on ? 0xd32f2f : 0x2e9e4f);
  });
  for (const d of devices) if (d.lever) d.lever.userData.target = d.on ? -0.25 : 0.25;
  save();
}

// ---------- tools and close-up sheet ----------
const TOOLS = { use: 'Use', wire: 'Wire', driver: 'Tester screwdriver', probes: '2-probe tester', socket: '+ Socket', switch: '+ Switch', vv: '+ Va-et-vient', light: '+ Light', box: '+ Boîte', remove: 'Remove' };
const COLORS = { Red: 0xd32f2f, Blue: 0x1e66d0, Black: 0x151515 };
let openedAt = -1000, doomed = null, tool = 'use', start = null, color = 'Red';
function button(parent, text, onClick, on) {
  const b = document.createElement('button');
  b.textContent = text; b.onclick = () => { if (performance.now() - openedAt > 400) onClick(); };
  if (on) b.className = 'on';
  parent.append(b);
  return b;
}
function drawTools() {
  $('tools').replaceChildren();
  for (const [k, text] of Object.entries(TOOLS)) button($('tools'), text, () => { tool = k; start = null; doomed = null; $('sheet').hidden = true; drawTools(); }, k === tool);
  let sure = false;
  const reset = button($('tools'), 'Reset', () => {
    if (!sure) { sure = true; reset.textContent = 'Erase all?'; return; }
    resetting = true;
    localStorage.removeItem(SAVE);
    location.reload();
  });
}
const row = () => $('sheet').appendChild(document.createElement('div'));
function open(title) {
  $('sheet').replaceChildren(Object.assign(document.createElement('strong'), { textContent: title }));
  $('sheet').hidden = false;
  openedAt = performance.now();
}
const close = () => { $('sheet').hidden = true; };
function shock() { sfx.shock(); say('Electric shock! Switch the power off before touching wires.'); navigator.vibrate?.([80, 40, 80]); }

function panelSheet() {
  open('Panel by the door');
  button(row(), `Main breaker: ${main ? 'ON' : 'OFF'}`, () => { main = !main; sfx.breaker(); update(); panelSheet(); }, main);
  button(row(), `Room breaker: ${breaker ? 'ON' : 'OFF'}`, () => { breaker = !breaker; sfx.breaker(); update(); panelSheet(); }, breaker);
  button(row(), 'Close', close);
}
function wireSheet(d) {
  const label = (e) => `${KINDS[e.d.kind].name}${e.d === panel ? '' : ' ' + e.d.id} ${e.t}`;
  open(start ? `From ${label(start)}: now pick the other end on ${KINDS[d.kind].name}` : `${KINDS[d.kind].name}: choose a terminal`);
  const colors = row();
  for (const c of Object.keys(COLORS)) button(colors, c, () => { color = c; wireSheet(d); }, c === color);
  for (const t of KINDS[d.kind].terms) {
    const mine = wires.filter((w) => [w.a, w.b].some((e) => e.d === d && e.t === t));
    const r = row();
    const to = mine.map((w) => label(w.a.d === d && w.a.t === t ? w.b : w.a)).join(', ');
    button(r, `Terminal ${t}${to ? ' → ' + to : ''}`, () => {
      close();
      if (isLive(d, t)) return shock();
      if (!start) { start = { d, t }; return say('Now tap the device for the other end.'); }
      if (start.d === d && start.t === t) return;
      if (isLive(start.d, start.t)) return shock();
      addWire(start, { d, t }, COLORS[color]); sfx.connect();
      start = null; say('Wire connected.'); update();
    });
    if (mine.length && !start) {
      let sure = false;
      const off = button(r, 'Disconnect', () => {
      if (!sure) { sure = true; off.textContent = 'Tap again'; return; }
      close();
      if (isLive(d, t)) return shock();
      for (const w of mine) scene.remove(w.group);
      wires = wires.filter((w) => !mine.includes(w)); update();
      });
    }
  }
  button(row(), 'Cancel', () => { start = null; close(); });
}

function testSheet(d, picked = [], lit = null) {
  const two = tool === 'probes';
  open(`${two ? '2-probe tester' : 'Tester screwdriver'} on ${KINDS[d.kind].name}`);
  const lamp = row();
  lamp.style.justifyContent = 'center';
  const glow = lamp.appendChild(document.createElement('span'));
  glow.style.cssText = `width:3rem;height:3rem;border-radius:50%;border:3px solid #aaa;background:${lit ? '#ff7a1a' : '#111'};box-shadow:${lit ? '0 0 1.5rem #ff7a1a' : 'none'}`;
  const result = row();
  result.style.justifyContent = 'center';
  result.textContent = lit === null ? (two && picked.length ? 'Now the second probe' : two ? 'Place the first probe' : 'Touch a point') : lit ? 'LIGHTS UP' : 'Stays dark';
  const points = row();
  points.style.justifyContent = 'center';
  KINDS[d.kind].terms.forEach((t, i) => {
    const text = d.kind === 'socket' ? ['Left hole', 'Right hole'][i] : t;
    button(points, text, () => {
      if (!two) return testSheet(d, [t], isLive(d, t));
      if (picked.length !== 1 || picked[0] === t) return testSheet(d, [t]);
      const find = nets(), ends = [find(key(d, picked[0])), find(key(d, t))];
      const L = find(key(panel, 'L')), N = find(key(panel, 'N'));
      testSheet(d, [picked[0], t], powered() && ends.includes(L) && ends.includes(N));
    }, picked.includes(t));
  });
  button(row(), 'Close', close);
}

const ray = new THREE.Raycaster();
function tap(x, y) {
  ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
  const hit = ray.intersectObjects([...walls, ceiling, ...devices.map((d) => d.group)])[0];
  if (!hit) return;
  const d = hit.object.userData.device;
  const lever = hit.object.userData.lever;
  if (lever !== undefined) {
    if (lever) breaker = !breaker; else main = !main;
    sfx.breaker();
    navigator.vibrate?.(30);
    return update();
  }
  if (KINDS[tool]) {
    if (d) return;
    if (hit.object === ceiling) { sfx.place(); addDevice(tool, 0, 2.8, { x: hit.point.x, z: hit.point.z }); return update(); }
    const n = hit.face.normal, at = hit.point;
    if (Math.abs(n.y) > 0.5) return;
    sfx.place();
    addDevice(tool, { x: at.x + n.x * 0.06, z: at.z + n.z * 0.06, r: Math.atan2(n.x, n.z) }, THREE.MathUtils.clamp(at.y, 0.25, 2.3));
    return update();
  }
  if (!d) return;
  if (tool === 'wire') return wireSheet(d);
  if (tool === 'driver' || tool === 'probes') return testSheet(d);
  if (tool === 'remove') {
    if (d === panel) return say('The panel stays.');
    if (KINDS[d.kind].terms.some((t) => isLive(d, t))) return shock();
    if (doomed !== d) { doomed = d; return say(`Tap again to remove this ${KINDS[d.kind].name}.`); }
    wires = wires.filter((w) => { const gone = w.a.d === d || w.b.d === d; if (gone) scene.remove(w.group); return !gone; });
    devices = devices.filter((o) => o !== d);
    scene.remove(d.group);
    return update();
  }
  if (d === panel) return panelSheet();
  if (d.kind === 'switch' || d.kind === 'vv') { d.on = !d.on; sfx.switch(); return update(); }
  say(`${KINDS[d.kind].name}: ${d.works ? 'working' : 'no electricity'}.`);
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
};
stick.onlostpointercapture = () => { move.x = move.y = 0; };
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
renderer.setAnimationLoop(() => {
  const step = Math.min(clock.getDelta(), 0.05) * 2;
  const side = move.x + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const back = move.y + (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  const a = camera.rotation.y, p = camera.position;
  p.x += (side * Math.cos(a) + back * Math.sin(a)) * step;
  p.z += (back * Math.cos(a) - side * Math.sin(a)) * step;
  for (const [x1, z1, x2, z2] of BLOCKS) {
    const cx = THREE.MathUtils.clamp(p.x, x1, x2), cz = THREE.MathUtils.clamp(p.z, z1, z2), gap = Math.hypot(p.x - cx, p.z - cz);
    if (gap > 0 && gap < 0.27) { p.x = cx + (p.x - cx) * 0.27 / gap; p.z = cz + (p.z - cz) * 0.27 / gap; }
  }
  // no lamp glow through walls
  for (const d of devices) {
    if (!d.halo) continue;
    const { x, z } = d.group.position;
    const side2 = (ax, az, bx, bz, cx, cz) => Math.sign((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
    d.halo.visible = d.works && !SOLID.some(([x1, z1, x2, z2]) => side2(p.x, p.z, x, z, x1, z1) !== side2(p.x, p.z, x, z, x2, z2) && side2(x1, z1, x2, z2, p.x, p.z) !== side2(x1, z1, x2, z2, x, z));
  }
  for (const m of [...panel.levers, ...devices.flatMap((d) => d.lever || [])]) m.rotation.x += (m.userData.target - m.rotation.x) * Math.min(1, step * 9);
  marker.visible = !!start;
  if (start) {
    marker.position.copy(start.d.group.position);
    marker.quaternion.copy(start.d.group.quaternion);
    marker.scale.setScalar(start.d === panel ? 3 : 1);
  }
  renderer.render(scene, camera);
});
camera.position.set(X(718), 1.6, Z(700));
camera.rotation.set(0, 0, 0);
drawTools();
load();
update();
