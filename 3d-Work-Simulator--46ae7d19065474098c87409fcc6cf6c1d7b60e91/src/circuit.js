import { solve } from './solver.js';

export const SUPPLY_VOLTS = 230;
const WIRE_OHMS = 0.005;      // one wire or one closed contact
const ELECTRODE_OHMS = 20;    // house earth rod (assumed value)
const BODY_OHMS = 1500;       // person touching something (assumed value)
const RCD_TRIP_AMPS = 0.03;   // real RCDs may trip anywhere from 15 to 30 mA
const DANGER_VOLTS = 50;

// SIMPLIFIED breaker curve, for gameplay. Not a manufacturer's curve.
const MAGNETIC_MULTIPLE = 10; // instant trip at 10 x rating
const THERMAL_LIMIT = 1.13;   // never trips below 1.13 x rating
export function thermalTripSeconds(amps, rating) {
  const r = amps / rating;
  return r <= THERMAL_LIMIT ? Infinity : 60 / (r * r - THERMAL_LIMIT ** 2);
}

export class Circuit {
  constructor({ earth = true } = {}) {
    this.devices = new Map();
    this.wires = [];
    this.touches = new Set();
    this.events = [];
    // The supply is always live: the utility side cannot be switched off from the house.
    this.add('supply', { type: 'supply' });
    if (earth) this.add('electrode', { type: 'electrode' });
  }

  add(id, device) {
    if (this.devices.has(id)) throw new Error(`Duplicate device: ${id}`);
    const defaults = {
      rcd: { on: false },
      breaker: { on: false, heat: 0 },
      switch: { on: false },
      socket: { load: null },
    }[device.type];
    this.devices.set(id, { ...defaults, ...device });
    return this;
  }

  terminals(id) {
    const { type, size = 4 } = this.devices.get(id);
    const names = {
      supply: ['L', 'N'],
      electrode: ['E'],
      rcd: ['Lin', 'Nin', 'Lout', 'Nout'],
      breaker: ['in', 'out'],
      switch: ['a', 'b'],
      lamp: ['L', 'N'],
      socket: ['L', 'N', 'E'],
      bar: Array.from({ length: size }, (_, i) => String(i + 1)),
    }[type];
    return names.map((t) => `${id}.${t}`);
  }

  // Connect without any safety check (pre-wiring and tests of bad wiring).
  wire(a, b) {
    for (const t of [a, b]) {
      const id = t.split('.')[0];
      if (!this.devices.has(id) || !this.terminals(id).includes(t)) {
        throw new Error(`Unknown terminal: ${t}`);
      }
    }
    this.wires.push([a, b]);
    this.update();
    return this;
  }

  // What the player does: touching a live terminal gives a shock and no wire is added.
  connect(a, b) {
    const live = [a, b].find((t) => Math.abs(this.voltage(t)) > DANGER_VOLTS);
    if (live) {
      this.touch(live);
      return { ok: false, reason: 'shock', terminal: live };
    }
    this.wire(a, b);
    return { ok: true };
  }

  // A person touches a terminal (or an appliance's metal case: "socket1.case").
  touch(point) {
    const volts = Math.abs(this.voltage(point));
    if (volts <= DANGER_VOLTS) return { shocked: false, tripped: false };
    const rcds = () => [...this.devices.values()].filter((d) => d.type === 'rcd' && d.on).length;
    const before = rcds();
    this.events.push({ type: 'shock', at: point, volts: Math.round(volts) });
    this.touches.add(point);
    this.update();
    const tripped = rcds() < before;
    this.touches.delete(point); // the person lets go
    this.update();
    return { shocked: true, tripped };
  }

  set(id, on) {
    const device = this.devices.get(id);
    device.on = on;
    if (on && device.type === 'breaker') device.heat = 0;
    this.update();
    return this;
  }

  plug(id, load) {
    this.devices.get(id).load = load; // { watts, leakOhms? } or null
    this.update();
    return this;
  }

  resistors() {
    const list = [];
    const add = (a, b, ohms, owner) => list.push({ a, b, ohms, owner });
    for (const [a, b] of this.wires) add(a, b, WIRE_OHMS);

    for (const [id, d] of this.devices) {
      const t = (name) => `${id}.${name}`;
      const loadOhms = (watts) => SUPPLY_VOLTS ** 2 / watts;
      if (d.type === 'electrode') add(t('E'), 'ground', ELECTRODE_OHMS);
      if (d.type === 'bar') this.terminals(id).slice(1).forEach((x) => add(t('1'), x, WIRE_OHMS));
      if (d.type === 'switch' && d.on) add(t('a'), t('b'), WIRE_OHMS);
      if (d.type === 'breaker' && d.on) add(t('in'), t('out'), WIRE_OHMS, id);
      if (d.type === 'rcd' && d.on) {
        add(t('Lin'), t('Lout'), WIRE_OHMS, `${id}:L`);
        add(t('Nout'), t('Nin'), WIRE_OHMS, `${id}:N`);
      }
      if (d.type === 'lamp') add(t('L'), t('N'), loadOhms(d.watts));
      if (d.type === 'socket' && d.load) {
        add(t('L'), t('N'), loadOhms(d.load.watts));
        if (d.load.leakOhms) {
          // Faulty appliance: live leaks to the metal case, which is plugged into earth.
          add(t('L'), t('case'), d.load.leakOhms);
          add(t('case'), t('E'), WIRE_OHMS);
        }
      }
    }
    for (const point of this.touches) add(point, 'ground', BODY_OHMS);
    return list;
  }

  solveNow() {
    const resistors = this.resistors();
    const volts = solve(resistors, new Map([
      ['supply.L', SUPPLY_VOLTS],
      ['supply.N', 0],
      ['ground', 0],
    ]));
    const current = new Map(); // signed, from a to b
    for (const r of resistors) {
      if (r.owner) current.set(r.owner, ((volts.get(r.a) ?? 0) - (volts.get(r.b) ?? 0)) / r.ohms);
    }
    return { volts, current };
  }

  // Re-solve until no protective device wants to trip instantly.
  update() {
    for (;;) {
      this.state = this.solveNow();
      const { current } = this.state;
      const devices = [...this.devices];

      const rcd = devices.find(([id, d]) => d.type === 'rcd' && d.on &&
        Math.abs((current.get(`${id}:L`) ?? 0) - (current.get(`${id}:N`) ?? 0)) >= RCD_TRIP_AMPS);
      if (rcd) {
        rcd[1].on = false;
        this.events.push({ type: 'trip', device: rcd[0], cause: 'leak' });
        continue;
      }

      const short = devices.find(([id, d]) => d.type === 'breaker' && d.on &&
        Math.abs(current.get(id) ?? 0) >= MAGNETIC_MULTIPLE * d.rating);
      if (short) {
        short[1].on = false;
        this.events.push({ type: 'trip', device: short[0], cause: 'short' }, { type: 'spark' });
        continue;
      }
      return;
    }
  }

  // Let time pass: overloaded breakers heat up, the others cool down.
  step(seconds) {
    for (const [id, d] of this.devices) {
      if (d.type !== 'breaker' || !d.on) continue;
      const trip = thermalTripSeconds(this.amps(id), d.rating);
      d.heat = trip === Infinity ? Math.max(0, d.heat - seconds / 120) : d.heat + seconds / trip;
      if (d.heat >= 1) {
        d.on = false;
        this.events.push({ type: 'trip', device: id, cause: 'overload' });
        this.update();
      }
    }
    return this;
  }

  voltage(point) {
    if (!this.state) this.update();
    return this.state.volts.get(point) ?? 0;
  }

  amps(breakerId) {
    return Math.abs(this.state.current.get(breakerId) ?? 0);
  }

  lampLit(id) {
    return Math.abs(this.voltage(`${id}.L`) - this.voltage(`${id}.N`)) > SUPPLY_VOLTS / 2;
  }
}
