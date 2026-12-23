'use strict';
// LAST STAR sovereigns. Each has one rule about the STAR; the bullets are the accompaniment.
(() => {
const { TAU, clamp, damp, lerp } = LS;
const S = LS.S, W = 412;
const ev = (k, x = 0, y = 0, a = 0, b = 0, c = 0) => { if (S.evN < S.ev.length) { const e = S.ev[S.evN++]; e.k = k; e.x = x; e.y = y; e.a = a; e.b = b; e.c = c; } };
const R = () => S.rnd(1);
const every = (e, key, gap, dt) => { e[key] = (e[key] === undefined ? gap * 0.6 : e[key]) - dt; if (e[key] <= 0) { e[key] += gap; return true; } return false; };

// ---- bullet phrases. q = tempo (smaller is faster), p = phase 0..2
const PAT = {
  fan(e, dt, q, p) { if (e.pt < 0.45) return; if (every(e, 'a1', 1.05 * q, dt)) S.fan(e.x, e.y + 40, 5 + p, 0.95, 150); },
  ring(e, dt, q, p) { if (every(e, 'a2', 1.25 * q, dt)) { e.ro = (e.ro || 0) + 0.21; S.ringShot(e.x, e.y + 10, 11 + p * 3 + (S.realm >> 1), 105, e.ro); } },
  spiral(e, dt, q, p) { if (every(e, 'a3', 0.13 * q, dt)) { e.sa = (e.sa || 0) + 0.29; const arms = 2 + (p > 1 ? 1 : 0); for (let i = 0; i < arms; i++) S.shot(e.x, e.y + 14, e.sa + i / arms * TAU, 112, 0); ev('espit', e.x, e.y); } },
  rain(e, dt, q) { if (every(e, 'a4', 0.2 * q, dt)) { S.shot(S.rnd(14, W - 14), -12, Math.PI / 2, S.rnd(105, 150), 0); } },
  aim(e, dt, q, p) { if (e.pt < 0.4) return; if (every(e, 'a5', 1.5 * q, dt)) { e.bur = 4 + p; e.ba = S.aim(e.x, e.y + 30); } if (e.bur > 0 && every(e, 'a6', 0.09, dt)) { e.bur--; S.shot(e.x + (e.bur % 2 ? 26 : -26), e.y + 34, e.ba, 215, 1); ev('espit', e.x, e.y); } },
  wall(e, dt, q) { if (every(e, 'a7', 2.3 * q, dt)) { const g = clamp(S.ship.x + S.rnd(-90, 90), 62, W - 62); for (let x = 12; x < W; x += 25) if (Math.abs(x - g) > 50) S.shot(x, e.y + 40 - Math.abs(x - e.x) * 0.12, Math.PI / 2, 118, 0); ev('efire', e.x, e.y, 9); } },
  cross(e, dt, q, p) { if (every(e, 'a8', 0.17 * q, dt)) { e.ca = (e.ca || 0) + 0.075; for (let i = 0; i < 4; i++) S.shot(e.x, e.y + 10, e.ca + i * TAU / 4, 122, 0); ev('espit', e.x, e.y); } },
  lanes(e, dt, q, p) { if (every(e, 'a9', 1.9 * q, dt)) { S.lane(S.ship.x, 44, 0.85); if (p) S.lane(clamp(S.ship.x + (R() < 0.5 ? -1 : 1) * S.rnd(80, 130), 24, W - 24), 44, 1.1); if (p > 1) S.lane(S.rnd(24, W - 24), 44, 1.3); } },
  heavy(e, dt, q, p) { if (every(e, 'a0', 1.6 * q, dt)) { for (let i = 0; i < 2 + p; i++) S.shot(e.x + S.rnd(-50, 50), e.y + 30, S.aim(e.x, e.y) + S.rnd(-0.5, 0.5), 92, 2); ev('efire', e.x, e.y, 5); } },
};
// phrase books: [phase 0, 1, 2], each phrase may be two patterns together
const BOOK = [
  [['fan'], ['ring']], [['rain'], ['fan']], [['ring'], ['heavy'], ['fan']], [['aim'], ['ring'], ['lanes']], [['cross'], ['aim'], ['wall']],
  [['spiral'], ['fan'], ['lanes']], [['ring'], ['spiral'], ['wall']], [['cross'], ['aim', 'rain'], ['lanes']], [['spiral'], ['wall'], ['lanes', 'fan'], ['cross']]];
const BOOK3 = [['ring', 'fan'], ['rain', 'fan'], ['ring', 'heavy'], ['lanes', 'ring'], ['cross', 'aim'], ['spiral', 'lanes'], ['spiral', 'fan'], ['cross', 'lanes'], ['cross', 'fan']];

function stun(e, t) { e.stun = Math.max(e.stun, t); e.pt = 0; ev('stun', e.x, e.y); S.shake = 10; }
function attach(e, k, n, rad, spd, skip = 0, o = {}) { for (let i = 0; i < n - skip; i++) S.toy(k, e.x, e.y, { boss: e, ba: i / n * TAU, br: rad, bs: spd, born: -i * 0.05, ...o }); }
function enterPhase(e, n) {
  if (n === 1) attach(e, 'bell', 4, 128, 0.7);
  if (n === 3) attach(e, 'brick', 13, 112, 0.5, 3, { w: 21, h: 12, hp: 2, max: 2, bh: 8 });
}
LS.bossHurt = (S, e, d, src) => {
  if (e.mode === 'in' || e.dying) return 0;
  const n = S.realm;
  if (e.stun > 0) d *= 1.6;
  if (n === 0 && e.close > 0.5 && src !== 'nova') d *= 0.15;
  if (n === 6 && e.lit <= 0 && src !== 'nova' && src !== 'star') d *= 0.12;
  if (n === 2 && S.swallowed && src !== 'star') { d *= 2; e.belly -= d; }
  if (n === 8 && S.swallowed) { d *= 1.7; e.belly -= d; }
  const gate = e.ph === 0 ? 0.66 : e.ph === 1 ? 0.33 : -1;
  if (gate > 0 && e.hp - d <= e.max * gate) { // a phase always gets its own beat
    d = Math.max(0, e.hp - e.max * gate); e.ph++; stun(e, 1.5); S.eatShots(e.x, e.y, 900); S.lanes.length = 0; S.freeze = 0.08; S.slow = 0.7; S.slowK = 0.35; ev('phase', e.x, e.y, e.ph);
    for (const t of S.T) if (t.boss === e) t.gone = 1; if (n === 8 && e.ph === 1) e.wantSteal = 1; e.needPhase = 1;
    if (n < 8) S.formation({ type: e.ph === 1 ? 'pincer' : 'arc', n: 5 + (n >> 1), cell: e.ph === 1 ? 3 : 7, ai: 'diver', y: 260 });
  }
  return d;
};
// true: the boss answered the star himself
LS.bossStar = (S, e, s) => {
  if (e.mode === 'in' || e.dying) return true;
  const n = S.realm, away = v => { const a = Math.atan2(s.y - e.y, s.x - e.x); s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; s.up = 0; };
  if (n === 0 && e.close > 0.5) {
    e.hitCd = 0.2;
    if (s.main && s.smash) { e.close = 0; e.cT = 0; e.hp -= e.max * 0.03; stun(e, 3.2); ev('crack', e.x, e.y); S.freeze = 0.1; return false; }
    away(560); e.fl = 0.5; ev('clang', s.x, s.y); return true;
  }
  if (n === 2 && s.main && e.maw > 0 && !S.swallowed) { S.swallowed = 1; e.swT = 3.4; e.belly = e.max * 0.045; e.maw = 0; s.smash = 0; s.lodge = null; ev('swallow', e.x, e.y); return true; }
  if (n === 4 && s.main && e.racket <= 0 && e.stun <= 0) { e.racket = 5.5; s.volley = 1; const a = S.aim(e.x, e.y); s.vx = Math.cos(a) * 380; s.vy = 620; s.y = e.y + e.r; s.smash = 0; s.up = 0; e.hitCd = 0.5; ev('volley', s.x, s.y); return true; }
  if (n === 6) e.lit = 3;
  return false;
};
LS.bossStrike = (S, s) => { // the player bats the star
  const e = S.boss; if (!e) return;
  if (s.volley) { s.volley = 0; S.rally += 3; s.smash = 1; s.vy = -1700; s.vx = (e.x - s.x) * 1.5; stun(e, 2.6); ev('return', s.x, s.y); }
  if (S.realm === 8 && e.ph === 2) { S.hurt(e, e.max * 0.012, 'rule', e.x, e.y); ev('column', e.x, e.y); }
};
LS.bossStep = (S, e, dt) => {
  const n = S.realm, q = (1.0 - n * 0.048) * (1 - e.ph * 0.1) / (1 + S.loop * 0.3) / Math.sqrt(S.ease), s = S.stars[0];
  e.mt += dt; if (e.dying) return;
  if (e.mode === 'in') { e.y = lerp(-150, 170, LS.smooth(e.mt / 2.1)); e.x = W / 2; if (e.mt > 2.3) { e.mode = 'go'; e.cT = 0; e.pi = 0; e.pt = 0; e.close = 0; e.racket = 3; e.mawT = 3; e.fakeT = 4; e.gust = 2; e.maw = 0; enterPhase(e, n); if (n === 4 || n === 8) S.placeToys('portal'); ev('bossgo', e.x, e.y); } return; }
  // drift
  const wob = 1 + e.ph * 0.25; const hx = W / 2 + Math.sin(e.mt * 0.55 * wob) * (n === 3 ? 34 : n === 1 ? 24 : 92), hy = 168 + Math.sin(e.mt * 0.9) * 16;
  if (e.stun > 0) { e.stun -= dt; e.wind = 0; e.x += Math.sin(e.mt * 50) * 0.5; if (e.needPhase && e.stun <= 0) { e.needPhase = 0; enterPhase(e, n); } }
  else {
    e.x = damp(e.x, hx, 2.2, dt); e.y = damp(e.y, hy, 2.2, dt);
    if (!S.swallowed || n === 8) {
      const book = BOOK[n], list = e.ph === 2 && e.pi % 2 ? BOOK3[n] : book[e.pi % book.length]; e.pt += dt; e.wind = e.pt < 0.45 ? e.pt / 0.45 : 0;
      const len = 3.6; if (e.pt < len) { if (S.shots.n < 36 + n * 10) for (const k of list) PAT[k](e, dt, q * (list.length > 1 ? 1.35 : 1), e.ph); } else if (e.pt > len + 0.8) { e.pt = 0; e.pi++; }
    }
  }
  // the rule
  if (n === 0) { if (e.stun <= 0) e.cT += dt; const c = e.cT % 11 > 6; e.close = damp(e.close, c && e.stun <= 0 ? 1 : 0, 7, dt); }
  if (n === 1) { e.gust -= dt; if (e.gust <= 0) { e.gust = 4.4; e.gd = R() < 0.5 ? -1 : 1; ev('gust', 0, 0, e.gd); } S.wind = e.gust > 2.2 && e.stun <= 0 ? e.gd * 620 : 0; }
  if (n === 2) {
    if (S.swallowed) { e.swT -= dt; if (e.belly <= 0) { S.swallowed = 0; s.x = e.x; s.y = e.y + 60; s.vx = 0; s.vy = 300; s.charged = 2; s.up = 0; S.hurt(e, e.max * 0.05, 'rule', e.x, e.y); stun(e, 2.4); ev('crack', e.x, e.y); } else if (e.swT <= 0) { S.swallowed = 0; s.x = e.x; s.y = e.y + 70; s.vx = 0; s.vy = 420; for (let i = -1; i <= 1; i++) S.shot(e.x, e.y + 50, Math.PI / 2 + i * 0.45, 170, 2); ev('spit', e.x, e.y); e.mawT = 6; } }
    else { e.mawT -= dt; if (e.maw > 0) { e.maw -= dt; if (!s.held && s.back <= 0 && s.y < S.H * 0.6) { s.vx += clamp((e.x - s.x) * 14, -1500, 1500) * dt; s.vy += clamp((e.y - s.y) * 14, -2600, 900) * dt; } if (e.maw <= 0) e.mawT = 5; } else if (e.mawT <= 0 && e.stun <= 0) { e.maw = 2.8; ev('maw', e.x, e.y); } }
  }
  if (n === 4) e.racket -= dt;
  if (n === 5) { e.fakeT -= dt; if (e.fakeT <= 0 && !s.held && s.back <= 0 && s.vy > 0 && s.y < S.H * 0.45) { e.fakeT = 7; for (const k of [-1, 1]) { const f = { ...s, main: false, fake: 1, life: 5, lodge: null, held: 0, vx: k * 210, vy: 120, r: s.r, cd: 0, smash: 0 }; S.stars.push(f); } ev('mimic', s.x, s.y); } }
  if (n === 6) { if (!s.held && Math.hypot(s.x - e.x, s.y - e.y) < 150) e.lit = Math.max(e.lit, 0.5); e.lit -= dt; S.dark = damp(S.dark, e.lit > 0 ? 0.45 : 0.86, 4, dt); }
  if (n === 7) {
    let r = S.rival; if (!r || r.b !== e) r = S.rival = { b: e, x: e.x, y: e.y, vx: 160, vy: 200, on: 0, cd: 2, fly: 0 };
    if (!r.on) { r.cd -= dt; if (r.cd <= 0 && e.stun <= 0) { r.on = 1; r.fly = 0; r.x = e.x; r.y = e.y + 60; const a = S.aim(e.x, e.y); r.vx = Math.cos(a) * 250; r.vy = Math.sin(a) * 250; ev('rival', r.x, r.y); } }
    else if (r.fly) { const dx = e.x - r.x, dy = e.y - r.y, d = Math.hypot(dx, dy); r.x += dx / d * 1100 * dt; r.y += dy / d * 1100 * dt; if (d < 50) { r.on = 0; r.cd = 3.2; S.hurt(e, e.max * 0.055, 'rule', e.x, e.y); stun(e, 1.6); ev('bigboom', e.x, e.y, 90, 1); } }
    else {
      r.x += r.vx * dt; r.y += r.vy * dt; if (r.x < 18 && r.vx < 0 || r.x > W - 18 && r.vx > 0) r.vx *= -1; if (r.y < 40 && r.vy < 0 || r.y > S.H - 30 && r.vy > 0) { r.vy *= -1; if (r.vy > 0) { const a = S.aim(r.x, r.y); r.vx = Math.cos(a) * 260; r.vy = Math.sin(a) * 260; } }
      if (Math.hypot(r.x - S.ship.x, r.y - S.ship.y) < 22) S.wound();
      for (const q2 of S.stars) if (!q2.held && q2.back <= 0 && Math.hypot(q2.x - r.x, q2.y - r.y) < q2.r + 24) { if (q2.main) { r.fly = 1; S.freeze = 0.07; ev('clash', r.x, r.y); q2.vy = Math.abs(q2.vy) * 0.4 + 200; } break; }
    }
  } else S.rival = null;
  if (n === 8) {
    if (e.wantSteal && e.stun <= 0 && !s.held) { e.wantSteal = 0; S.swallowed = 1; e.swT = 11; e.belly = e.max * 0.1; ev('swallow', e.x, e.y); }
    if (S.swallowed) { e.swT -= dt; if (e.belly <= 0 || e.swT <= 0) { S.swallowed = 0; s.x = e.x; s.y = e.y + 60; s.vx = 0; s.vy = 260; s.charged = 3; s.lodge = null; S.rally += 5; stun(e, 2.6); ev('crack', e.x, e.y); } }
    if (every(e, 'toyT', 15, dt)) { for (const t of S.T) t.gone = 1; S.placeToys(['ring', 'prism', 'bell', 'portal'][(e.tk = (e.tk || 0) + 1) % 4]); }
  }
};
})();
