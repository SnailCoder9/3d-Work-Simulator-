import test from 'node:test';
import assert from 'node:assert';
import { sense } from '../src/sense.js';

test('open switch: live on one side, neutral through the lamp on the other', () => {
  assert.equal(sense('out', 'L', 'N', [['out', 'N']]), 'N');
});
test('live comes back through two lamps', () => {
  assert.equal(sense('end', 'L', 'N', [['L', 'mid'], ['mid', 'end']]), 'L');
});
test('no lamp, or power off: nothing', () => {
  assert.equal(sense('out', 'L', 'N', []), null);
  assert.equal(sense('mid', null, 'N', []), null);
});
