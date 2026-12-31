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
resize();
scene.add(new THREE.HemisphereLight(0xdde6ff, 0x55443a, 1.6));
const lights = Array.from({ length: 4 }, () => scene.add(new THREE.PointLight(0xffd28a, 0, 7)).children.at(-1));

// ---------- room ----------
function bricks(w, h) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#a39a8e'; g.fillRect(0, 0, 256, 128);
  for (let row = 0; row < 4; row++) for (let i = -1; i < 4; i++) {
    g.fillStyle = `hsl(${14 + Math.random() * 6},55%,${40 + Math.random() * 9}%)`;
    g.fillRect(i * 85 + (row % 2) * 42, row * 32, 80, 28);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(w, h * 2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const mat = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
function box(w, h, d, material, parent = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  parent.add(m);
  return m;
}
// u = distance along the walls, going round the room
const WALLS = [[0, 6, -3, -2.5, 1, 0, 0], [6, 5, 3, -2.5, 0, 1, -Math.PI / 2], [11, 6, 3, 2.5, -1, 0, Math.PI], [17, 5, -3, 2.5, 0, -1, Math.PI / 2]];
function place(obj, u, y, out = 0) {
  u = ((u % 22) + 22) % 22;
  const [start, , x, z, dx, dz, rot] = WALLS.findLast((w) => u >= w[0]);
  obj.position.set(x + dx * (u - start) - dz * out, y, z + dz * (u - start) + dx * out);
  obj.rotation.y = rot;
}
const walls = WALLS.map(([start, len]) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.8), mat(0xffffff, { map: bricks(len, 2.8) }));
  place(m, start + len / 2, 1.4);
  scene.add(m);
  return m;
});
for (const [y, rx, color] of [[0, -1, 0x8d8a84], [2.8, 1, 0xb5b0a8]]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), mat(color));
  m.position.y = y; m.rotation.x = rx * Math.PI / 2;
  if (y > 0) { m.material = new THREE.MeshBasicMaterial({ color: 0xd9d4ca }); m.name = 'ceiling'; }
  scene.add(m);
}
const ceiling = scene.getObjectByName('ceiling');
place(box(1, 2.1, 0.05, mat(0x4d3626)), 14.5, 1.05, 0.03); // door

// ---------- devices ----------
const KINDS = {
  panel: { name: 'Panel', terms: ['L', 'N'] },
  socket: { name: 'Socket', terms: ['L', 'N'] },
  switch: { name: 'Switch', terms: ['1', '2'] },
  light: { name: 'Light', terms: ['L', 'N'] },
  box: { name: 'Boîte', terms: ['L', 'N', 'R1', 'R2'] },
};
let devices = [], wires = [], nextId = 1, main = false, breaker = false;

function addDevice(kind, u, y, c) {
  const d = { id: nextId++, kind, u, y, c, on: false, group: new THREE.Group() };
  const g = d.group;
  if (kind === 'panel') {
    box(0.5, 0.4, 0.1, mat(0xe8e8e2), g);
    d.levers = [-0.1, 0.1].map((x) => { const l = box(0.07, 0.14, 0.06, mat(0x222222), g); l.position.set(x, 0, 0.07); return l; });
  } else if (kind === 'light') {
    box(0.14, 0.14, 0.05, mat(0x333333), g);
    d.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), mat(0xdddddd));
    d.bulb.position.z = 0.1; g.add(d.bulb);
  } else if (kind === 'box') {
    box(0.2, 0.2, 0.04, mat(0xd8d2c4), g);
    ['#d32f2f', '#1e66d0', '#222222', '#222222'].forEach((col, i) => box(0.04, 0.04, 0.02, mat(col), g).position.set(i % 2 ? 0.045 : -0.045, i < 2 ? 0.045 : -0.045, 0.025));
  } else {
    box(0.13, 0.13, 0.04, mat(0xf2f0ea), g);
    if (kind === 'switch') d.lever = box(0.05, 0.08, 0.02, mat(0xcccccc), g);
    else for (const x of [-0.025, 0.025]) box(0.015, 0.015, 0.01, mat(0x111111), g).position.set(x, 0, 0.025);
    if (kind === 'switch') d.lever.position.z = 0.03;
    else { d.led = box(0.02, 0.02, 0.01, mat(0x444444), g); d.led.position.set(0.04, 0.04, 0.025); }
  }
  g.traverse((o) => { o.userData.device = d; });
  if (c) { g.position.set(c.x, 2.74, c.z); g.rotation.x = Math.PI / 2; } else place(g, u, y, 0.06);
  scene.add(g);
  devices.push(d);
  return d;
}
const panel = addDevice('panel', 13, 1.5);

// ---------- wiring in grooves ----------
function segment(group, a, b, size, material) {
  const m = box(size, size, a.distanceTo(b) + size, material, group);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
}
function addWire(a, b, color) {
  const group = new THREE.Group(), material = mat(color);
  const lane = (wires.length % 5) * 0.015, top = 2.45 + lane;
  // a ceiling device reaches the walls by the shortest way
  const nearest = ({ x, z }) => [[x + 3, z + 2.5], [11 + 3 - x, 3 - x], [11 + 3 - x, 2.5 - z], [17 + 2.5 - z, x + 3]]
    .map(([u, dist], i) => ({ u: [x + 3, 6 + z + 2.5, 11 + 3 - x, 17 + 2.5 - z][i], dist: [z + 2.5, 3 - x, 2.5 - z, x + 3][i] }))
    .sort((p, q) => p.dist - q.dist)[0].u;
  const wallU = (e) => (e.d.c ? nearest(e.d.c) : e.d.u) + lane - 0.03;
  const from = wallU(a), to = wallU(b);
  let delta = ((to - from) % 22 + 22) % 22;
  if (delta > 11) delta -= 22;
  const corners = [0, 6, 11, 17].map((c) => ((c - from) * Math.sign(delta) % 22 + 22) % 22).filter((s) => s < Math.abs(delta)).sort((p, q) => p - q);
  const route = (out) => {
    const onWall = (u, y) => { const o = new THREE.Object3D(); place(o, u, y, out); return o.position; };
    const onCeiling = ({ x, z }) => new THREE.Vector3(x + lane, 2.8 - out, z + lane);
    if (a.d.c && b.d.c) return [onCeiling(a.d.c), onCeiling({ x: b.d.c.x, z: a.d.c.z }), onCeiling(b.d.c)];
    const end = (e, u) => (e.d.c ? [onCeiling(e.d.c), onWall(u, 2.8 - out)] : [onWall(u, e.d.y)]);
    return [...end(a, from), onWall(from, top), ...corners.map((s) => onWall(from + s * Math.sign(delta), top)), onWall(from + delta, top), ...end(b, from + delta).reverse()];
  };
  const front = route(0.025);
  for (let i = 1; i < front.length; i++) {
    segment(group, front[i - 1], front[i], 0.012, material);
  }
  scene.add(group);
  wires.push({ a, b, group });
}

// ---------- electricity: only "what is joined to what" ----------
const key = (d, t) => `${d.id}.${t}`;
function nets() {
  const parent = {};
  const find = (k) => (parent[k] && parent[k] !== k ? (parent[k] = find(parent[k])) : k);
  const join = (p, q) => { parent[find(p)] = find(q); };
  for (const w of wires) join(key(w.a.d, w.a.t), key(w.b.d, w.b.t));
  for (const d of devices) if (d.kind === 'switch' && d.on) join(key(d, '1'), key(d, '2'));
  return find;
}
const powered = () => main && breaker;
const isLive = (d, t) => powered() && nets()(key(d, t)) === nets()(key(panel, 'L'));

function update() {
  let find = nets();
  const L = find(key(panel, 'L')), N = find(key(panel, 'N'));
  if (powered() && L === N) {
    breaker = false;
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
      d.bulb.material.color.set(d.works ? 0xfff2b0 : 0xdddddd);
      d.bulb.material.emissive.set(d.works ? 0xffc040 : 0x000000);
      if (d.works && used < 4) { if (d.c) lights[used].position.set(d.c.x, 2.4, d.c.z); else place(lights[used], d.u, d.y, 0.3); lights[used++].intensity = 4; }
    }
  }
  lights.slice(used).forEach((l) => { l.intensity = 0; });
  [main, breaker].forEach((on, i) => { panel.levers[i].position.y = on ? 0.05 : -0.05; });
  for (const d of devices) if (d.lever) d.lever.rotation.x = d.on ? -0.4 : 0.4;
}

// ---------- tools and close-up sheet ----------
const TOOLS = { use: 'Use', wire: 'Wire', socket: '+ Socket', switch: '+ Switch', light: '+ Light', box: '+ Boîte', remove: 'Remove' };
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
}
const row = () => $('sheet').appendChild(document.createElement('div'));
function open(title) {
  $('sheet').replaceChildren(Object.assign(document.createElement('strong'), { textContent: title }));
  $('sheet').hidden = false;
  openedAt = performance.now();
}
const close = () => { $('sheet').hidden = true; };
function shock() { say('Electric shock! Switch the power off before touching wires.'); navigator.vibrate?.([80, 40, 80]); }

function panelSheet() {
  open('Panel by the door');
  button(row(), `Main breaker: ${main ? 'ON' : 'OFF'}`, () => { main = !main; update(); panelSheet(); }, main);
  button(row(), `Room breaker: ${breaker ? 'ON' : 'OFF'}`, () => { breaker = !breaker; update(); panelSheet(); }, breaker);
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
      addWire(start, { d, t }, COLORS[color]);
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

const ray = new THREE.Raycaster();
function tap(x, y) {
  ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
  const hit = ray.intersectObjects([...walls, ceiling, ...devices.map((d) => d.group)])[0];
  if (!hit) return;
  const d = hit.object.userData.device;
  if (KINDS[tool]) {
    if (d) return;
    if (hit.object === ceiling) { addDevice(tool, 0, 2.8, { x: hit.point.x, z: hit.point.z }); return update(); }
    const i = walls.indexOf(hit.object);
    const [s, , wx, wz, dx, dz] = WALLS[i];
    const u = s + (hit.point.x - wx) * dx + (hit.point.z - wz) * dz;
    if (i === 2 && u > 13.9 && u < 15.1 && hit.point.y < 2.2) return say('That is the door.');
    addDevice(tool, u, THREE.MathUtils.clamp(hit.point.y, 0.25, 2.3));
    return update();
  }
  if (!d) return;
  if (tool === 'wire') return wireSheet(d);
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
  if (d.kind === 'switch') { d.on = !d.on; return update(); }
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

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const step = Math.min(clock.getDelta(), 0.05) * 2;
  const side = move.x + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const back = move.y + (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  const a = camera.rotation.y, p = camera.position;
  p.x = THREE.MathUtils.clamp(p.x + (side * Math.cos(a) + back * Math.sin(a)) * step, -2.7, 2.7);
  p.z = THREE.MathUtils.clamp(p.z + (back * Math.cos(a) - side * Math.sin(a)) * step, -2.2, 2.2);
  renderer.render(scene, camera);
});
drawTools();
update();
