import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoom, wireRoom, powerOn } from '../src/house.js';

const room = (options) => powerOn(wireRoom(createRoom(options), options));
const trips = (c) => c.events.filter((e) => e.type === 'trip').map((e) => [e.device, e.cause]);

test('1. switch off: lamp off (and on: lamp on)', () => {
  const c = room();
  assert.equal(c.lampLit('lamp'), false);
  c.set('switch', true);
  assert.equal(c.lampLit('lamp'), true);
});

test('2. live to neutral: breaker trips instantly, with a spark', () => {
  const c = wireRoom(createRoom()).wire('socket1.L', 'socket1.N');
  powerOn(c);
  assert.deepEqual(trips(c), [['socketBreaker', 'short']]);
  assert.ok(c.events.some((e) => e.type === 'spark'));
});

test('3. switch on neutral: lamp works, but stays live when off', () => {
  const c = room({ switchOnNeutral: true });
  c.set('switch', true);
  assert.equal(c.lampLit('lamp'), true);
  c.set('switch', false);
  assert.equal(c.lampLit('lamp'), false);
  assert.ok(c.voltage('lamp.L') > 225);
  assert.ok(c.voltage('lamp.N') > 225);
});

test('4. 3000 W + 2000 W on 16 A: about 21.7 A, delayed trip', () => {
  const c = room();
  c.plug('socket1', { watts: 3000 }).plug('socket2', { watts: 2000 });
  assert.ok(Math.abs(c.amps('socketBreaker') - 21.7) < 0.1, `${c.amps('socketBreaker')} A`);
  assert.deepEqual(trips(c), []);
  c.step(10);
  assert.deepEqual(trips(c), []);
  c.step(600);
  assert.deepEqual(trips(c), [['socketBreaker', 'overload']]);
});

const faulty = { watts: 1000, leakOhms: 500 };

test('faulty appliance with earth: the 30 mA device trips at once', () => {
  const c = room();
  c.plug('socket1', faulty);
  assert.deepEqual(trips(c), [['rcd', 'leak']]);
});

test('faulty appliance without earth: case stays live until someone touches it', () => {
  const c = room({ earth: false });
  c.plug('socket1', faulty);
  assert.deepEqual(trips(c), []);
  assert.ok(c.voltage('socket1.case') > 225);
  assert.deepEqual(c.touch('socket1.case'), { shocked: true, tripped: true });
});

test('working on a live terminal gives a shock; with power off it connects', () => {
  const c = room();
  assert.equal(c.connect('socket1.L', 'socket2.L').reason, 'shock');
  c.set('rcd', false);
  assert.equal(c.connect('socket1.L', 'socket2.L').ok, true);
});

test('the incoming supply stays live with the main switch off', () => {
  const c = createRoom();
  assert.deepEqual(c.touch('rcd.Lin'), { shocked: true, tripped: false });
});
