import test from 'node:test';
import assert from 'node:assert';
import { leaks } from '../src/sense.js';

const panel = { L: 'L', N: 'N', E: 'E' };
const nets = (joins) => (k) => joins[k] ?? k;
// a lamp between a and b, behind the différentiel
const on = nets({ a: 'L', b: 'N' }), off = nets({});

test('healthy circuit holds', () => assert.equal(leaks(on, off, panel, [['a', 'b']]), false));
test('neutral taken from elsewhere trips', () => assert.equal(leaks(on, nets({ b: 'N' }), panel, [['a', 'b']]), true));
test('lamp returning through earth trips', () => assert.equal(leaks(nets({ a: 'L', b: 'E' }), off, panel, [['a', 'b']]), true));
test('live touching earth trips', () => assert.equal(leaks(nets({ E: 'L' }), off, panel, []), true));
