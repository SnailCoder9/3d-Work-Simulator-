// The hook: a short looping picture of a lamp being wired up. Shown on the first visit, and again from "?".
const SEEN = 'worksim.intro', LOOP = 10; // seconds

// [path, colour, from %, to %] in the order a newcomer should wire them
const WIRES = [
  ['M80 48H120', '#e5484d', 4, 12], ['M80 72H120', '#3b82f6', 4, 12],
  ['M180 48H230', '#e5484d', 14, 22], ['M180 72H230', '#3b82f6', 14, 22],
  ['M240 90V140H55V182', '#e5484d', 26, 40],
  ['M75 182V162H225V204', '#f59e0b', 42, 54],
  ['M255 90V204', '#3b82f6', 56, 66],
];
const CAPTIONS = [['1. Main → différentiel → disjoncteur', 0, 24], ['2. Live goes to the switch', 24, 41], ['3. From the switch to the bulb', 41, 55],
  ['4. Neutral goes straight to the bulb', 55, 70], ['5. Switch on… light!', 70, 100]];
const LEVERS = [[55, 66], [150, 68], [247, 70], [65, 74]]; // x of each switch, and when it flips

const frames = (name, steps) => `@keyframes ${name}{${steps}}`;
// hidden, then shown between two moments of the loop
const during = (name, a, b, off, on) => frames(name, `0%,${a}%{${off}}${a + 1}%,${b}%{${on}}${b + 1}%,100%{${off}}`);
const css = [
  ...WIRES.map(([, , a, b], i) => frames(`w${i}`, `0%,${a}%{stroke-dashoffset:1}${b}%,96%{stroke-dashoffset:0}97%,100%{stroke-dashoffset:1}`)),
  ...CAPTIONS.map(([, a, b], i) => during(`c${i}`, a, b - 2, 'opacity:0', 'opacity:1')),
  ...LEVERS.map(([, at], i) => during(`l${i}`, at, 95, 'transform:translateY(0)', 'transform:translateY(-14px)')),
  during('lit', 75, 95, 'opacity:0', 'opacity:1'),
].join('');

const box = (x, y, w, h, label) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#f4f4ef"/><text x="${x + w / 2}" y="${y - 5}">${label}</text>`;
const lever = (i, y, color) => `<rect x="${LEVERS[i][0] - 7}" y="${y}" width="14" height="14" rx="3" fill="${color}" style="animation:l${i} ${LOOP}s infinite"/>`;
const anim = (name) => `style="animation:${name} ${LOOP}s infinite"`;

const svg = `<svg viewBox="0 0 320 290" role="img" aria-label="A switch and a bulb being wired to the tableau">
  <rect x="8" y="6" width="304" height="100" rx="10" fill="#ffffff14"/>
  ${box(30, 32, 50, 58, 'Main')}${box(120, 32, 60, 58, 'Différentiel')}${box(230, 32, 34, 58, 'Disj.')}${box(38, 182, 54, 60, '')}
  <text x="65" y="260">Switch</text><text x="240" y="274">Bulb</text>
  <circle cx="240" cy="225" r="55" fill="#ffd34d55" opacity="0" ${anim('lit')}/>
  <circle cx="240" cy="225" r="28" fill="#c9d1d6"/><circle cx="240" cy="225" r="28" fill="#ffd34d" opacity="0" ${anim('lit')}/>
  <rect x="228" y="250" width="24" height="12" rx="3" fill="#8b939b"/>
  ${WIRES.map(([d, color], i) => `<path d="${d}" pathLength="1" fill="none" stroke="${color}" stroke-width="5" stroke-linejoin="round" stroke-dasharray="1 1" ${anim(`w${i}`)}/>`).join('')}
  ${lever(0, 62, '#c62f25')}${lever(1, 62, '#222')}${lever(2, 62, '#1f5fbf')}${lever(3, 218, '#555')}
</svg>`;

const card = document.createElement('div');
card.id = 'intro';
card.hidden = true;
const show = () => {
  card.innerHTML = `<style>${css}
#intro{position:fixed;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;background:#000a}
#intro[hidden]{display:none}
#intro section{box-sizing:border-box;width:min(94vw,24rem);max-height:94vh;overflow:auto;padding:1rem;border-radius:18px;background:#1c1f25;text-align:center}
#intro svg{width:100%;max-height:52vh}
#intro text{fill:#f6f2ea;font:600 11px system-ui,sans-serif;text-anchor:middle}
#intro p{position:relative;height:2.8em;margin:.4rem 0}
#intro p span{position:absolute;inset:0;opacity:0}
#intro button{width:100%;min-height:3rem;font-weight:700}
@media (prefers-reduced-motion:reduce){#intro *{animation-delay:-${LOOP * 0.85}s!important;animation-play-state:paused!important}}
</style><section><h2 style="margin:0 0 .6rem">Can you light the bulb?</h2>${svg}
<p>${CAPTIONS.map(([text], i) => `<span ${anim(`c${i}`)}>${text}</span>`).join('')}</p>
<button class="on">Try it</button></section>`;
  card.querySelector('button').onclick = () => {
    card.hidden = true;
    card.innerHTML = '';
    try { localStorage.setItem(SEEN, '1'); } catch { /* it will simply show again */ }
  };
  card.hidden = false;
};
document.body.append(card);

const help = Object.assign(document.createElement('button'), { textContent: '?', ariaLabel: 'Show how to light a bulb', onclick: show });
help.style.cssText = 'pointer-events:auto;flex:none;min-width:2.6rem;min-height:2.6rem;border-radius:99px';
document.getElementById('top').append(help);

let seen = false;
try { seen = !!localStorage.getItem(SEEN); } catch { /* show it */ }
if (!seen) show();
