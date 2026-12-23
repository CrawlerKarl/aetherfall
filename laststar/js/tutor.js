'use strict';
// LAST STAR tutor: a lesson you play. One line at a time, and each one waits for you to do it.
(() => {
const S = LS.S, $ = s => document.querySelector(s), W = 412;
let step = -1, t = 0, n = 0, won = 0, end = null, spots = [], seen = {};
const star = () => S.stars[0], hold = () => { const s = star(); if (s && s.held) s.heldT = 0; };
const flock = (count, y) => { for (const e of S.E) e.dead = 1; S.formation({ type: 'arc', n: count, cell: 1, ai: '', y }); };
// say: big line, sub: small line, need: dots to fill. on(): once. run(dt): every frame. hit(event): counts. max: move on anyway.
const LESSON = [
  { say: () => LS.input.touch ? 'Tap where you want to fly' : 'Move the mouse to fly', sub: 'Your ship flies just above your finger. Hold to steer.', mouse: 'Your ship follows it.', need: 3,
    on() { spots = [[90, 0.62], [322, 0.72], [206, 0.66]]; }, run() { hold(); const p = spots[n]; S.mark = p ? { x: p[0], y: S.H * p[1] } : null; if (p && Math.hypot(S.ship.x - p[0], S.ship.y - S.H * p[1]) < 46) n++; } },
  { say: 'Fly under the star to hit it', sub: 'Every hit in a row builds your rally. A long rally makes the star hotter and stronger.', need: 3, hit: e => e.k === 'strike' || e.k === 'smash' ? S.stars[0].served ? 1 : (S.stars[0].served = 1, 0) : 0 },
  { say: 'Now let it fall', sub: 'Move out of its way, just this once.', need: 0, max: 14, hit: e => e.k === 'drop' ? (seen.was = e.a, 9) : 0 },
  { say: 'The star went cold', sub: () => `Your rally fell from ${seen.was} to ${S.rally}. Every drop costs half of it, and the star is weak until its color returns.`, need: 0, wait: 5.5 },
  { say: 'Hit the star into them', sub: 'It smashes through a whole group.', need: 0, max: 40, on() { flock(6, 300); }, run() { if (t > 1 && !S.E.some(e => !e.dead)) won = won || 0.01; } },
  { say: 'Pink is danger', sub: 'A pink shot costs one of your five hearts. Fly around them.', need: 0, wait: 8,
    on() { seen.shot = 0; }, run(dt) { seen.shot -= dt; if (seen.shot <= 0 && t < 5.5) { seen.shot = 1.1; const x = 60 + Math.random() * (W - 120); S.shot(x, 270, Math.atan2(S.ship.y - 270, S.ship.x - x), 190); } } },
  { say: 'The ring is full: tap it', sub: 'Your star swallows the whole sky. Hits fill the ring again.', mouseSay: 'The ring is full: click', need: 0, max: 30, on() { flock(8, 300); }, run() { if (!won && !(S.novaT > 0)) S.nova = 1; }, hit: e => e.k === 'nova' ? 9 : 0, after: 1.6 },
  { say: 'You are ready', sub: 'Lift your finger any time to slow the world down.', mouse: 'Keep the star alive.', need: 0, wait: 3 },
];
const paint = L => { const m = !LS.input.touch, b = $('#tut'); b.querySelector('b').textContent = m && L.mouseSay || (typeof L.say === 'function' ? L.say() : L.say); b.querySelector('span').textContent = m && L.mouse || (typeof L.sub === 'function' ? L.sub() : L.sub); dots(L); b.className = ''; void b.offsetWidth; b.className = 'in'; };
const dots = L => { $('#tut i').innerHTML = Array.from({ length: L.need }, (_, i) => `<u class="${i < n ? 'on' : ''}"></u>`).join(''); };
function go(i) { step = i; t = 0; n = 0; won = 0; S.mark = null; const L = LESSON[i]; if (L.on) L.on(); paint(L); }
LS.tutor = {
  open(then) { end = then; step = -1; seen = {}; }, step: () => step,
  done() { if (!end) return; const f = end; end = null; step = -1; S.mark = null; f(); },
  frame(events) {
    const on = !!S.tut && S.mode === 'play' && !!end, b = $('#tut'); if (b.hidden === on) { b.hidden = !on; $('#skip').hidden = !on; $('#hud').classList.toggle('lesson', on); }
    if (!on || LS.paused || LS.loading) return; const dt = LS.tutor.dt || 0; if (step < 0) go(0);
    const L = LESSON[step], was = n; t += dt; if (L.run) L.run(dt);
    if (L.hit && !won) for (let i = 0; i < events; i++) n += L.hit(S.ev[i]);
    if (n !== was && L.need) { dots(L); LS.audio.sfx('tap'); }
    if (!won && (L.need ? n >= L.need : n > 0 || t > (L.wait || L.max || 99))) { won = 0.01; if (!L.wait) LS.audio.sfx('take'); }
    if (won) { won += dt; if (won > (L.wait ? 0.02 : L.after || 0.6)) { if (step === 2 && !n) return go(4); if (step + 1 < LESSON.length) go(step + 1); else LS.tutor.done(); } }
  },
};
})();
