// The floor plan: sizes, walls and doors. No drawing here, so it can be tested.
export const SCALE = 1.45;          // size compared with the first version of the house
export const HEIGHT = 3.1;          // ceiling
export const DOOR_HEIGHT = 2.4;
export const DOOR_WIDTH = 1.2;      // clear width of an inside doorway
export const WALL = 0.07;           // half the wall thickness
export const BODY = 0.27;           // how close the player gets to the middle of a wall

// traced from the floor plan (pixels)
export const X = (px) => (px - 630) * 0.011 * SCALE;
export const Z = (py) => (py - 432) * 0.0117 * SCALE;

// Each line runs along x (at a fixed y) or along z (at a fixed x). Doors: [middle, options].
// hinge: which end of the doorway (-1 or 1). swing: which side of the wall the leaf opens to.
const LINES = [
  { axis: 'x', at: 88, from: 142, to: 1118 },
  { axis: 'x', at: 778, from: 142, to: 1118, doors: [[718, { front: true, width: 1.4 }]] },
  { axis: 'z', at: 142, from: 88, to: 778 },
  { axis: 'z', at: 1118, from: 88, to: 778 },
  { axis: 'x', at: 274, from: 142, to: 823, doors: [[666, { hinge: 1, swing: -1 }], [771, { hinge: -1, swing: -1 }]] },
  { axis: 'z', at: 490, from: 88, to: 274, doors: [[220.5, { hinge: 1, swing: -1 }]] },
  { axis: 'z', at: 718, from: 88, to: 274 },
  { axis: 'z', at: 612, from: 274, to: 778, doors: [[360, { hinge: -1, swing: -1 }]] },
  { axis: 'z', at: 823, from: 274, to: 778, doors: [[402, { hinge: 1, swing: 1 }], [522, { hinge: -1, swing: 1 }]] },
  { axis: 'x', at: 333, from: 823, to: 1118 },
  { axis: 'x', at: 453, from: 823, to: 1118 },
];

// A piece of wall as [x1, z1, x2, z2]; its ends stick out by WALL when drawn.
const piece = (axis, at, a, b) => (axis === 'x' ? [a, at, b, at] : [at, a, at, b]);

export const SOLID = [], LINTELS = [], DOORS = [];
for (const { axis, at, from, to, doors = [] } of LINES) {
  const along = axis === 'x' ? X : Z, fixed = axis === 'x' ? Z(at) : X(at);
  let start = along(from);
  for (const [middle, options] of doors) {
    const door = { axis, at: fixed, middle: along(middle), width: DOOR_WIDTH, ...options };
    DOORS.push(door);
    SOLID.push(piece(axis, fixed, start, door.middle - door.width / 2 - WALL));
    LINTELS.push(piece(axis, fixed, door.middle - door.width / 2 + WALL, door.middle + door.width / 2 - WALL));
    start = door.middle + door.width / 2 + WALL;
  }
  SOLID.push(piece(axis, fixed, start, along(to)));
}

// Where an open leaf stands: from the hinge, straight out from the wall.
export const LEAVES = DOORS.filter((d) => !d.front).map((d) => {
  const a = d.middle + d.hinge * (d.width / 2 - 0.03);
  const b0 = d.at + d.swing * WALL, b1 = b0 + d.swing * (d.width - 0.06);
  return d.axis === 'x' ? { door: d, line: [a, Math.min(b0, b1), a, Math.max(b0, b1)] }
    : { door: d, line: [Math.min(b0, b1), a, Math.max(b0, b1), a] };
});

const shut = DOORS.filter((d) => d.front).map((d) => piece(d.axis, d.at, d.middle - d.width / 2, d.middle + d.width / 2));
export const BLOCKS = [...SOLID, ...shut, ...LEAVES.map((l) => l.line)];

// ---------- games saved in the smaller house ----------
const OFF = 0.13; // a device sits this far from the middle of its wall

export function moveDevice(u, y) {
  const nx = Math.round(Math.sin(u.r)), nz = Math.round(Math.cos(u.r));
  const p = { x: (u.x - nx * OFF) * SCALE, z: (u.z - nz * OFF) * SCALE };
  // the doorways are wider now: slide anything left hanging in one onto the wall beside it
  for (const d of DOORS) {
    const [along, across] = d.axis === 'x' ? ['x', 'z'] : ['z', 'x'];
    const from = p[along] - d.middle;
    if (y < DOOR_HEIGHT + 0.07 && Math.abs(p[across] - d.at) < 0.05 && Math.abs(from) < d.width / 2 + WALL) {
      p[along] = d.middle + (from < 0 ? -1 : 1) * (d.width / 2 + 0.15);
    }
  }
  return { x: p.x + nx * OFF, z: p.z + nz * OFF, r: u.r };
}

export function moveSave(old) {
  const [x, z, rx, ry] = old.view;
  return {
    ...old,
    view: [x * SCALE, z * SCALE, rx, ry],
    devices: old.devices.map(([id, kind, u, y, c, on]) => (c
      ? [id, kind, u, y, { x: c.x * SCALE, z: c.z * SCALE }, on]
      : [id, kind, kind === 'panel' ? u : moveDevice(u, y), y, c, on])),
  };
}

// ---------- where things can be installed ----------
const ROOMS = [[142, 88, 490, 274], [490, 88, 718, 274], [718, 88, 1118, 274], [142, 274, 612, 778],
  [612, 274, 823, 778], [823, 274, 1118, 333], [823, 333, 1118, 453], [823, 453, 1118, 778]];
const parts = (length) => (length > 3.2 ? [0.25, 0.5, 0.75] : [0.5]);
// the middle of each room; a long side also gets the middle of each half
export const CEILING_SPOTS = ROOMS.flatMap(([a, b, c, d]) => {
  const xs = parts(X(c) - X(a)), zs = parts(Z(d) - Z(b));
  const at = (fx, fz) => ({ x: X(a + (c - a) * fx), z: Z(b + (d - b) * fz) });
  const halves = (list) => (list.length > 1 ? [list[0], list[2]] : list);
  const split = xs.length > 1 || zs.length > 1;
  return [at(0.5, 0.5), ...(split ? halves(xs).flatMap((x) => halves(zs).map((z) => at(x, z))) : [])];
});

const near = ([x1, z1, x2, z2], x, z) => Math.hypot(x - Math.min(Math.max(x, x1), x2), z - Math.min(Math.max(z, z1), z2));
export const WALL_SPOTS = SOLID.flatMap((wall) => {
  const [x1, z1, x2, z2] = wall, alongX = z1 === z2, length = alongX ? x2 - x1 : z2 - z1;
  const count = Math.floor(length / 0.8);
  return Array.from({ length: count }, (_, i) => (i + 0.5) / count).flatMap((f) => [-1, 1].map((side) => ({
    x: x1 + (x2 - x1) * f + (alongX ? 0 : side * OFF),
    z: z1 + (z2 - z1) * f + (alongX ? side * OFF : 0),
    r: alongX ? (side > 0 ? 0 : Math.PI) : side * Math.PI / 2,
  })));
}).filter((s) => s.x > X(142) && s.x < X(1118) && s.z > Z(88) && s.z < Z(778)
  && BLOCKS.every((wall) => near(wall, s.x, s.z) > 0.12));
