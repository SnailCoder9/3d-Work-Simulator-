import { Circuit } from './circuit.js';

// Version 1: one room. Only the incoming supply and the earth rod are pre-wired.
export function createRoom({ earth = true } = {}) {
  const c = new Circuit({ earth });
  c.add('rcd', { type: 'rcd' })
    .add('lightBreaker', { type: 'breaker', rating: 10 })
    .add('socketBreaker', { type: 'breaker', rating: 16 })
    .add('neutralBar', { type: 'bar', size: 6 })
    .add('earthBar', { type: 'bar', size: 6 })
    .add('switch', { type: 'switch' })
    .add('lamp', { type: 'lamp', watts: 60 })
    .add('socket1', { type: 'socket' })
    .add('socket2', { type: 'socket' })
    .add('socket3', { type: 'socket' });
  c.wire('supply.L', 'rcd.Lin').wire('supply.N', 'rcd.Nin');
  if (earth) c.wire('electrode.E', 'earthBar.1');
  return c;
}

// A correct wiring of the room. switchOnNeutral reproduces a common mistake.
export function wireRoom(c, { switchOnNeutral = false } = {}) {
  const links = [
    ['rcd.Lout', 'lightBreaker.in'],
    ['rcd.Lout', 'socketBreaker.in'],
    ['rcd.Nout', 'neutralBar.1'],
    ...(switchOnNeutral
      ? [['lightBreaker.out', 'lamp.L'], ['lamp.N', 'switch.a'], ['switch.b', 'neutralBar.2']]
      : [['lightBreaker.out', 'switch.a'], ['switch.b', 'lamp.L'], ['lamp.N', 'neutralBar.2']]),
  ];
  [1, 2, 3].forEach((i) => links.push(
    ['socketBreaker.out', `socket${i}.L`],
    ['neutralBar.3', `socket${i}.N`],
    ['earthBar.2', `socket${i}.E`],
  ));
  links.forEach(([a, b]) => c.wire(a, b));
  return c;
}

export function powerOn(c) {
  return c.set('rcd', true).set('lightBreaker', true).set('socketBreaker', true);
}
