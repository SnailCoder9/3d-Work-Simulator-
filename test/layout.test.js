import test from 'node:test';
import assert from 'node:assert/strict';
import { X, Z, BLOCKS, BODY, DOORS, moveSave } from '../src/layout.js';

const distance = (x, z, [x1, z1, x2, z2]) => Math.hypot(x - Math.min(Math.max(x, x1), x2), z - Math.min(Math.max(z, z1), z2));

test('every room can be walked to from the front door', () => {
  const step = 0.08, key = (i, j) => `${i},${j}`, seen = new Set();
  const todo = [[Math.round(X(718) / step), Math.round(Z(700) / step)]];
  while (todo.length) {
    const [i, j] = todo.pop();
    if (seen.has(key(i, j)) || Math.abs(i * step) > 12 || Math.abs(j * step) > 12) continue;
    if (BLOCKS.some((b) => distance(i * step, j * step, b) < BODY)) continue;
    seen.add(key(i, j));
    todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  const rooms = [[300, 180], [600, 180], [900, 180], [370, 550], [720, 550], [1000, 393], [1000, 620]];
  for (const [px, py] of rooms) assert.ok(seen.has(key(Math.round(X(px) / step), Math.round(Z(py) / step))), `room at ${px},${py}`);
  assert.ok(Math.max(...[...seen].map((k) => Math.abs(k.split(',')[0] * step))) < X(1118), 'stays inside');
});

test('a saved game moves with its walls and out of the wider doorways', () => {
  const door = DOORS.find((d) => d.axis === 'z' && !d.front);
  const old = { view: [1, 2, 0, 0], devices: [
    [2, 'socket', { x: (612 - 630) * 0.011 + 0.13, z: (500 - 432) * 0.0117, r: Math.PI / 2 }, 0.4, null, false],
    [3, 'light', 0, 2.8, { x: 1, z: 1 }, false],
    [4, 'switch', { x: door.at / 1.45 + 0.13, z: door.middle / 1.45, r: Math.PI / 2 }, 1.2, null, false],
  ] };
  const [socket, light, inDoorway] = moveSave(old).devices;
  assert.ok(Math.abs(socket[2].x - (X(612) + 0.13)) < 1e-9);
  assert.ok(Math.abs(socket[2].z - Z(500)) < 1e-9);
  assert.equal(light[4].x, 1.45);
  assert.ok(Math.abs(inDoorway[2].z - door.middle) > door.width / 2);
});
