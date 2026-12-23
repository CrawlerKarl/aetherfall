'use strict';
// Every power, fusion and wonder has its own sign. 48 x 48, drawn in currentColor (c) with a pale heart (w).
(() => {
const c = 'currentColor', w = '#fff8e8';
const st = (d, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
const fl = (d, f = c, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
const ci = (x, y, r, f = c, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
const ro = (x, y, r, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="3" ${o}/>`;
const star = (x, y, R, r = R * 0.42, n = 4, f = w) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); } return fl(d + 'Z', f); };
const flame = (x, y, s, f = c) => fl(`M${x} ${y - 13 * s}c${7 * s} ${7 * s} ${9 * s} ${11 * s} ${9 * s} ${16 * s}a${9 * s} ${9 * s} 0 0 1 ${-18 * s} 0c0 ${-4 * s} ${2 * s} ${-6 * s} ${4 * s} ${-8 * s}c${s} ${3 * s} ${2 * s} ${4 * s} ${3 * s} ${4 * s}c${s} ${-4 * s} ${s} ${-8 * s} ${2 * s} ${-12 * s}z`, f);
const zap = 'M27 5L13 27h9l-3 16 16-24h-10z';
const flake = [0, 60, 120].map(a => `<g transform="rotate(${a} 24 24)">${st('M24 7V41M24 13l-4-4M24 13l4-4M24 35l-4 4M24 35l4 4')}</g>`).join('');
const shield = 'M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11z';
const heart = 'M24 41C10 31 6 24 6 17a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 7-4 14-18 24z';
const leaf = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})">${fl('M0 -11C6 -6 6 4 0 10C-6 4 -6 -6 0 -11Z')}</g>`;
const orb = (x, y, r) => ci(x, y, r) + ci(x - r * 0.25, y - r * 0.25, r * 0.42, w);
const I = {
  ember: flame(24, 24, 1.35) + flame(24, 30, 0.62, w),
  gravity: orb(24, 24, 7) + st('M24 8a16 16 0 0 1 16 16M24 40A16 16 0 0 1 8 24M34 40l-1-6M14 8l1 6'),
  meteor: ci(16, 32, 9) + ci(14, 30, 4, w) + st('M24 22L42 6M29 30L41 20M18 19L28 8'),
  twin: star(17, 28, 14, 5, 4, c) + star(17, 28, 7, 3) + star(36, 14, 9, 3.4, 4, w),
  blades: `<g>${[0, 180].map(a => `<g transform="rotate(${a} 24 24)">${fl('M8 20C8 10 18 4 30 7C20 10 15 14 14 22Z')}</g>`).join('')}</g>` + ci(24, 24, 4.5, w),
  split: st('M24 42V28M24 28L10 8M24 28L38 8M24 28V6M10 8l0 7M10 8l7 2M38 8l0 7M38 8l-7 2') ,
  chain: fl(zap) + ci(8, 12, 3.4, w) + ci(40, 36, 3.4, w),
  lance: fl('M21 4h6l3 40H18z') + fl('M23 6h2l1 36h-4z', w) + st('M10 34l4 6M38 34l-4 6'),
  frost: flake + ci(24, 24, 4, w),
  aegis: `<path d="${shield}" fill="none" stroke="${c}" stroke-width="3.4" stroke-linejoin="round"/>` + fl('M24 12l9 4v7c0 6-4 10-9 13z'),
  seeds: leaf(24, 14, 0) + leaf(13, 30, -125) + leaf(35, 30, 125) + ci(24, 25, 4.4, w),
  wisps: orb(15, 18, 7) + orb(34, 24, 6) + st('M15 27c0 7 5 6 4 13M34 32c0 5-4 5-3 10'),
  blacksun: ro(24, 24, 15, 'stroke-width="5"') + ci(24, 24, 11, '#08030f') + st('M24 3v4M24 41v4M3 24h4M41 24h4'),
  cataclysm: ci(15, 33, 10) + ci(13, 31, 4.6, w) + st('M24 23L43 4M30 32L44 20M14 20L26 6') + ci(38, 38, 4),
  starfall: star(12, 34, 9, 3.4) + star(26, 22, 9, 3.4, 4, c) + star(38, 34, 8, 3, 4, w) + st('M12 20V8M26 9V4M38 20V8'),
  orrery: orb(24, 24, 6) + `<ellipse cx="24" cy="24" rx="20" ry="9" fill="none" stroke="${c}" stroke-width="2.6" transform="rotate(-28 24 24)"/>` + ci(7, 32, 4.5, w) + ci(40, 14, 5.4),
  sawstorm: fl([...Array(8)].map((_, i) => { const p = (a, r) => (24 + Math.cos(a) * r).toFixed(1) + ' ' + (24 + Math.sin(a) * r).toFixed(1), a = i * Math.PI / 4; return (i ? 'L' : 'M') + p(a, 20) + 'L' + p(a + 0.5, 13); }).join('') + 'Z') + ci(24, 24, 5.5, '#14100a') + ci(24, 24, 2.4, w),
  dragon: fl('M4 24c8-3 12-8 14-14 3 5 8 7 14 6-3 3-3 5 0 7l12 3-12 3c-3 2-3 5 0 8-6-1-11 1-14 6C16 37 12 28 4 24z') + ci(17, 22, 2.6, w),
  judgement: fl(zap) + st('M8 6v14M40 28v14', 'opacity=".9"') + st('M4 42h16M28 6h14'),
  glacier: fl('M24 44L8 6h32z', c, 'opacity=".45"') + fl('M24 44L18 6h12z') + fl('M24 40L22 8h4z', w),
  mirror: `<path d="M24 4l17 10v20L24 44 7 34V14z" fill="none" stroke="${c}" stroke-width="3.4" stroke-linejoin="round"/>` + fl('M24 12l10 6v12l-10 6z') + st('M14 18l6 4', `stroke="${w}"`),
  worldtree: st('M24 44V24M24 34l-9-7M24 30l9-7') + ci(24, 14, 10) + ci(12, 22, 6) + ci(36, 20, 6) + ci(22, 12, 4, w),
  swarm: [[12, 12], [26, 9], [38, 16], [18, 24], [32, 28], [10, 34], [24, 39], [40, 38]].map(([x, y], i) => ci(x, y, i % 3 ? 3 : 4.4, i % 2 ? c : w)).join(''),
  choir: st('M10 12L38 14L26 38Z', 'stroke-dasharray="5 4"') + orb(10, 12, 6) + orb(38, 14, 6) + orb(26, 38, 6),
  tramp: st('M5 34c8 8 30 8 38 0M9 38v5M39 38v5') + star(24, 15, 10, 4) , echo: fl('M14 8l9 28-9-6-9 6z') + fl('M34 8l9 28-9-6-9 6z', w, 'opacity=".55"'), phoenix: fl(heart) + flame(24, 25, 0.8, w),
  eater: fl('M24 24L42 12A21 21 0 1 0 42 36Z') + ci(24, 13, 3, w) + ci(41, 24, 3.4, w), giant: star(24, 24, 21, 10, 8, c) + ci(24, 24, 8, w), quake: st('M4 40h40M10 32c8-6 20-6 28 0M15 23c5-4 13-4 18 0M20 14c2-2 6-2 8 0'),
  glass: `<path d="M24 4l6 14 14 6-14 6-6 14-6-14-14-6 14-6z" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>` + fl('M24 14l3 7 7 3-7 3-3 7z', w), overheat: flame(24, 25, 1.5) + star(24, 29, 8, 3), novaheart: star(24, 24, 21, 8, 6, c) + `<g transform="translate(13 13) scale(.46)">${fl(heart, w)}</g>`,
  lodestone: st('M12 8v16a12 12 0 0 0 24 0V8', 'style="stroke-width:7"') + fl('M8.5 5h7v7h-7zM32.500 5h7v7h-7z', w), comet: star(15, 33, 12, 5) + st('M24 26L42 6M29 32L42 20M19 21L30 7'), kindled: st('M10 42l28-8M10 34l28 8') + flame(24, 20, 1.05) + flame(24, 24, 0.5, w),
  heal: fl(heart) + fl('M21 14h6v5h5v6h-5v5h-6v-5h-5v-6h5z', w), heart: fl(heart) + ci(17, 18, 3.6, w), shine: star(24, 24, 20, 7, 4, c) + star(24, 24, 10, 4),
};
LS.hex = c => '#' + c.map(v => Math.round(Math.pow(Math.min(1, v), 0.72) * 255).toString(16).padStart(2, '0')).join('');
LS.icon = k => `<svg viewBox="0 0 48 48" aria-hidden="true">${I[k] || I.shine}</svg>`;
})();
