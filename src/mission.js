// The first mission (light one bulb through a switch) and the short guide.
import { show as watch } from './intro.js';

const STEPS = [
  ['Start the tableau', 'Tap “Use”, tap the tableau (the empty box), then “+ Différentiel” in row 1.'],
  ['Add a disjoncteur', 'In the same row of the tableau, tap “+ Disjoncteur”.'],
  ['Join them', 'Tap “Fit peigne”. The comb carries live and neutral across the row.'],
  ['Feed the row', '“Wire”: run the main’s L to the différentiel’s L in, and N to its N in.'],
  ['Place a switch and a lamp', '“+ Add”: a Switch on a wall, then a Light on a glowing spot.'],
  ['Live to the switch', 'Wire the disjoncteur’s L out to one switch terminal.'],
  ['Switch to lamp', 'Wire the other switch terminal to the lamp’s L.'],
  ['Neutral to lamp', 'Wire the disjoncteur’s N out straight to the lamp’s N.'],
  ['Light it up', 'In “Use”, switch on the main, différentiel, disjoncteur and your switch.'],
];

// how many steps are done, taking the best disjoncteur, switch and lamp
function progress({ mods, devices, find, key, panel }) {
  const at = (t) => find(key(panel, t));
  const switches = devices.filter((d) => d.kind === 'switch'), lamps = devices.filter((d) => d.kind === 'light');
  let best = 0;
  const count = (checks) => { let n = 0; while (n < checks.length && checks[n]) n++; best = Math.max(best, n); };
  for (const id of mods.filter((m) => m.type === 'id')) {
    count([true]);
    for (const dj of mods.filter((m) => m.type === 'dj' && m.row === id.row)) {
      const base = [true, true, ['L', 'N'].every((p) => at(`i${p}${dj.m}`) === at(`o${p}${id.m}`)),
        ['L', 'N'].every((p) => at(p) === at(`i${p}${id.m}`))];
      count(base);
      if (!switches.length || !lamps.length) continue;
      count([...base, true]);
      for (const s of switches) for (const l of lamps) for (const [a, b] of [['1', '2'], ['2', '1']]) {
        count([...base, true, at(`oL${dj.m}`) === find(key(s, a)), find(key(s, b)) === find(key(l, 'L')),
          at(`oN${dj.m}`) === find(key(l, 'N')), l.works && s.on]);
      }
    }
  }
  return best;
}

let stored = 'worksim.mission', state = '', shown = -1, last, api;
const remember = (value) => {
  state = value;
  try { localStorage.setItem(stored, value); } catch { /* only forgotten on reload */ }
};
const card = document.createElement('aside');
card.style.cssText = 'position:fixed;left:.5rem;top:calc(3.8rem + env(safe-area-inset-top));width:min(48vw,17rem);padding:.5rem .7rem;border-radius:12px;background:#17191ee6;border:1px solid #ffd34d66;font-size:12.5px;line-height:1.35';
card.hidden = true;

export function startMission(suffix, tools) {
  stored += suffix;
  api = tools;
  try { state = localStorage.getItem(stored) || ''; } catch { /* fresh */ }
  document.getElementById('sheet').before(card);
  const help = Object.assign(document.createElement('button'), { textContent: '?', ariaLabel: 'Guide', onclick: guide });
  help.style.cssText = 'pointer-events:auto;flex:none;min-width:2.6rem;min-height:2.6rem;border-radius:99px';
  document.getElementById('top').append(help);
}

export function checkMission(world) {
  last = world;
  if (state) { card.hidden = true; return; }
  const n = progress(world);
  if (n === shown && !card.hidden) return;
  if (n > shown && shown >= 0) api.ding();
  shown = n;
  const done = n === STEPS.length;
  const [title, text] = done ? ['Mission complete! 💡', 'You wired a real lighting circuit. Next: try a second lamp on the same switch.'] : STEPS[n];
  card.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:.4rem"><b style="color:#ffd34d">${done ? '' : `${n + 1}/${STEPS.length} · `}${title}</b><button aria-label="Close mission" style="padding:.2rem .55rem">✕</button></div>${text}`;
  card.querySelector('button').onclick = () => { card.hidden = true; remember(done ? 'done' : 'off'); };
  card.hidden = false;
}

const GUIDE = [
  ['The path', 'Street → compteur → main → différentiel → disjoncteur → your circuit.'],
  ['Live and neutral', 'Live (L) brings the power, neutral (N) takes it back. A lamp needs both.'],
  ['Switch', 'It cuts the live only. Neutral goes straight to the lamp.'],
  ['Disjoncteur', 'Protects one circuit: it trips if live touches neutral.'],
  ['Différentiel', 'In a real house it protects people from leaks to earth. Here it only switches for now.'],
  ['Safety', 'Switch off before touching wires. Then prove it is dead with the 2-probe tester, not just the screwdriver.'],
];
function guide() {
  api.open('How it works');
  for (const [title, text] of GUIDE) api.row().innerHTML = `<span><b style="color:#ffd34d">${title}.</b> ${text}</span>`;
  api.button(api.row(), 'Watch the animation', () => { api.close(); watch(); });
  api.button(api.row(), 'Show the first mission', () => { api.close(); remember(''); shown = -1; checkMission(last); });
}
