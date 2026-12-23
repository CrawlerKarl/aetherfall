'use strict';
// LAST STAR simulation. No DOM, no drawing: it reads LS.input, writes S and queues events for view + audio.
(() => {
const { TAU, clamp, lerp, smooth, damp, rng, Pool } = LS;
const W = 412;
const S = LS.S = { W, H: 890, mode: 'menu', shake: 0, pw: {}, wn: {}, realm: 0, rally: 0, heat: 0, score: 0, level: 1, xp: 0, hearts: 5, maxH: 5, phase: '', pt: 0, cold: 0 };
let R = rng(1);
const rnd = (a = 1, b) => b === undefined ? R() * a : a + R() * (b - a);
const pick = a => a[(R() * a.length) | 0];

// ---------------------------------------------------------------- events
const EV = Array.from({ length: 400 }, () => ({ k: '', x: 0, y: 0, a: 0, b: 0, c: 0 }));
S.ev = EV; S.evN = 0;
function ev(k, x = 0, y = 0, a = 0, b = 0, c = 0) {
  if (S.evN >= EV.length) return;
  const e = EV[S.evN++]; e.k = k; e.x = x; e.y = y; e.a = a; e.b = b; e.c = c;
}
// ---------------------------------------------------------------- state
const E = S.E = [];                                   // enemies (few, plain objects)
const T = S.T = [];                                   // toys
const bolts = S.bolts = new Pool(260, () => ({ x: 0, y: 0, vx: 0, vy: 0, d: 0, k: 0, t: 0, r: 0, pierce: 0, tg: null, last: null, h: 0 }));
const shots = S.shots = new Pool(320, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, k: 0, t: 0, g: 0 }));
const motes = S.motes = new Pool(260, () => ({ x: 0, y: 0, vx: 0, vy: 0, v: 0, t: 0, k: 0, on: 0 }));
const fires = S.fires = new Pool(110, () => ({ x: 0, y: 0, r: 0, t: 0, life: 0, d: 0, tick: 0, k: 0 }));
const falls = S.falls = new Pool(40, () => ({ x: 0, y: 0, t: 0, r: 0, d: 0, big: 0 }));
const lanes = S.lanes = [];
const forms = S.forms = [];
const stars = S.stars = [];                           // [0] is THE star, the rest are small ones
const flies = S.flies = new Pool(40, () => ({ x: 0, y: 0, vx: 0, vy: 0, cd: 0, ph: 0, tg: null }));
const ship = S.ship = { x: 206, y: 700, px: 206, py: 700, vx: 0, vy: 0, svx: 0, svy: 0, inv: 0, fire: 0, still: 0, bank: 0, kick: 0, r: 5 };
LS.input = LS.input || { x: 206, y: 700, down: false, touch: true, nova: false, moved: false };

const P = k => S.pw[k] || 0;
const wonder = k => !!S.wn[k];
S.need = l => Math.round(42 + Math.min(5, l - 1) * 14 + Math.max(0, l - 6) * 4);
const GAP = () => S.realm ? 16 : 20; // seconds of play a new power gets to itself before the next card

function start(o = {}) {
  const c = o.save;
  R = rng(c ? c.seed + c.realm * 977 : (o.seed || (Math.random() * 1e9) | 0));
  Object.assign(S, {
    mode: 'play', seed: c ? c.seed : (o.seed || (Math.random() * 1e9) | 0), t: 0, rt: 0, realm: c ? c.realm : (o.realm || 0), loop: c ? c.loop : (o.loop || 0),
    vessel: c ? c.vessel : (o.vessel || 0), hearts: c ? Math.max(3, c.hearts) : 5, maxH: c ? c.maxH : 5, level: c ? c.level : 1, xp: c ? c.xp : 0,
    score: c ? c.score : 0, pw: c ? { ...c.pw } : {}, wn: c ? { ...c.wn } : {}, spent: c ? { ...c.spent } : {}, cardAt: c ? c.play : 0, rally: 0, best: c ? c.best : 0, heat: 0, cold: 0, nova: 0, novaT: 0,
    kills: c ? c.kills : 0, play: c ? c.play : 0, tries: c ? c.tries : 0, phase: 'intro', pt: 0, wave: -1, light: 0, freeze: 0, slow: 0, slowK: 1, ts: 1, shake: 0,
    cards: null, cardKind: '', owed: 0, strikes: 0, fireCd: 3, boss: null, dark: 0, wind: 0, swallowed: 0, shield: 0, shieldT: 0, lanceT: 2, beam: 0, sawT: 0, judgeT: 1, ringT: 0, healT: 0, mirrorB: 3,
    glT: 0, glOn: 0, glA: 0, bladeA: 0, fused: c ? c.fused : 0, lastStrike: -9, sway: 0, tramp: 1, mass: 0, landing: 0, first: !!o.first, tut: o.tut ? 1 : 0, mark: null, dropT: 0, burn: 0, wq: [], swarmN: 0, novaUsed: c ? c.novaUsed || 0 : 0,
  });
  if (!c) S.pw[LS.VESSELS[S.vessel].power] = 1;
  if (o.pw) Object.assign(S.pw, o.pw);
  if (o.wn) for (const k of o.wn) S.wn[k] = 1;
  if (o.level) S.level = o.level;
  S.fused = Object.keys(S.pw).filter(k => LS.FUSIONS[k]).length;
  ship.x = ship.px = LS.input.x = W / 2; ship.y = ship.py = LS.input.y = S.H - 150; ship.vx = ship.vy = ship.svx = ship.svy = 0; ship.inv = 1; ship.fire = 0.5;
  stars.length = 0; stars.push(mkStar(true));
  enterRealm(c);
  if (o.boss || c && c.boss) { S.wave = 99; S.phase = 'breath'; S.pt = 0; }
  if (o.wave) S.wave = o.wave - 1;
  if (S.tut) S.phase = 'tut'; // the lesson: tutor.js holds the script, the sim only plays
}
S.start = start;
function mkStar(main) { return { main, x: ship.x, y: ship.y - 26, vx: 0, vy: 0, r: main ? 15 : 8, held: main ? 1 : 0, heldT: 0, smash: 0, lodge: null, lt: 0, tick: 0, dead: 0, cd: 0, life: 1e9, back: 0, charged: 0, fire: 0, up: 0, fake: 0, trailT: 0, pcd: 0, bub: 0, air: 0, home: 0 }; }
function clearField() { E.length = T.length = forms.length = lanes.length = 0; shots.clear(); bolts.clear(); fires.clear(); falls.clear(); }
function enterRealm(c) {
  clearField();
  const D = LS.REALMS[S.realm];
  S.D = D; S.phase = 'intro'; S.pt = 0; S.wave = -1; S.light = 0; S.boss = null; S.dark = 0; S.wq.length = 0; S.fireCd = 2.5; S.wind = 0; S.swallowed = 0;
  stars.length = 1; const s = stars[0]; Object.assign(s, mkStar(true)); S.tramp = 1;
  S.falls_ = c ? c.falls || 0 : 0; S.ease = Math.max(0.6, 1 - 0.1 * S.falls_); // every fall in one realm makes that realm a little kinder
  S.hpMul = [1, 2.1, 3.3, 5, 7.2, 10, 13, 17, 22][S.realm] * Math.pow(9, S.loop) * S.ease;
  ev('realm', 0, 0, S.realm);
  S.saved = snapshot(); if (c && c.boss) S.saved.boss = 1;
}
function snapshot() {
  return { v: 1, seed: S.seed, realm: S.realm, loop: S.loop, vessel: S.vessel, hearts: S.hearts, maxH: S.maxH, level: S.level, xp: S.xp, score: S.score, pw: { ...S.pw }, wn: { ...S.wn }, spent: { ...S.spent },
    best: S.best, kills: S.kills, play: S.play, tries: S.tries, fused: S.fused, novaUsed: S.novaUsed, falls: S.falls_, boss: 0 };
}
S.snapshot = snapshot;

// ---------------------------------------------------------------- damage
const lvl = () => 1 + 0.1 * (S.level - 1);
const heatMul = () => 1 + 0.3 * S.heat;
const starDmg = s => (s.main ? 34 : 28) * lvl() * heatMul() * (wonder('glass') ? 2 : 1) * (s.smash ? 1.8 : 1) * (s.charged ? 1.7 : 1) * (S.cold > 0 ? 0.7 : 1);

const BIG = { arc: 5, beam: 4, blade: 5, fire: 2.2, blast: 5, dart: 4.5 }; // powers bite deep into a sovereign: the build must matter there most
function hurt(e, d, src, x, y) {
  if (e.dead || e.en < 0.35 && !e.boss) return false;
  const isStar = src === 'star';
  if (e.pod && !isStar) { ev('tink', x, y); return false; }
  if (e.linkBy && !e.linkBy.dead && !isStar) { ev('tink', x, y); return false; }
  if (e.shield > 0) {
    if (isStar || src === 'nova') { e.shield = 0; ev('shieldbreak', e.x, e.y, e.r); }
    else if (src === 'bolt') { ev('tink', x, y); return false; }
  }
  if (e.boss) d = LS.bossHurt(S, e, d * (BIG[src] || 1), src);
  if (e.frz > 0) d *= 1.5;
  if (d <= 0) return false;
  e.hp -= d; e.fl = isStar ? 1 : Math.max(e.fl, Math.min(0.42, e.fl + 0.3));
  if (isStar) { e.kx = (e.x - x) * 0.4; e.ky = -6; }
  if (e.hp <= 0) kill(e, src);
  return true;
}
S.hurt = hurt;
function kill(e, src) {
  if (e.dead) return;
  if (e.boss) { bossDown(e); return; }
  e.dead = 1; S.kills++;
  const val = e.big ? 60 : e.pod ? 40 : e.grown ? 18 : 10;
  const pts = Math.round(val * (1 + S.realm * 0.35) * Math.max(1, S.rally));
  S.score += pts;
  if (S.novaT <= 0) S.nova = Math.min(1, S.nova + (e.big ? 0.05 : 0.008) * (wonder('novaheart') ? 2 : 1));
  ev('kill', e.x, e.y, e.r, src === 'star' ? 1 : 0, pts);
  drop(e.x, e.y, e.pod ? 10 : e.big ? 9 : e.loot ? 3 + e.loot * 2 : e.grown ? 2 : 1);
  if (e.big && S.hearts < S.maxH && R() < 0.35 || e.pod && S.hearts < S.maxH && R() < 0.16) heart(e.x, e.y);
  if (e.frz > 0 && P('frost') + P('glacier') + P('mirror')) for (let i = 0, n = 4 + 2 * P('frost'); i < n; i++) dart(e.x, e.y, i / n * TAU, 330, 9 * lvl(), 2, 0);
  if (P('blacksun')) { S.mass++; if (S.mass >= 9 - P('blacksun')) { S.mass = 0; const s = stars[0]; blast(s.x, s.y, 120, 40 * lvl(), 'void'); } }
  if (e.ai === 'bomber' && S.phase !== 'bossDie') { ev('boom', e.x, e.y, 34, 0); ringShot(e.x, e.y, 8, 85, rnd(1)); }
  if (e.ai === 'split') for (let i = -1; i <= 1; i += 2) {
    const m = spawn(e.cell - 1, 'drift', null); m.x = m.sx = e.x + i * 14; m.y = m.sy = e.y; m.hp = m.max = 9 * S.hpMul; m.r = 14; m.en = 1; m.free = 1; m.vx = i * 70; m.vy = 10; m.home = { x: clamp(e.x + i * 60, 40, W - 40), y: clamp(e.y + rnd(-20, 30), 80, 330) };
  }
}
function drop(x, y, n) {
  for (let i = 0; i < n; i++) { const m = motes.add(); if (!m) { gain(1); continue; } const a = R() * TAU, v = 40 + R() * 110; m.x = x; m.y = y; m.vx = Math.cos(a) * v; m.vy = Math.sin(a) * v - 40; m.v = 1; m.t = 0; m.k = 0; m.on = 0; }
}
function heart(x, y) { const m = motes.add(); if (m) { m.x = x; m.y = y; m.vx = 0; m.vy = -60; m.v = 0; m.t = 0; m.k = 1; m.on = 0; } }
function gain(v) {
  S.xp += v * (wonder('lodestone') ? 1.2 : 1); S.score += 2;
  while (S.xp >= S.need(S.level)) { S.xp -= S.need(S.level); S.level++; S.owed++; ev('level', ship.x, ship.y, S.level); }
}
function blast(x, y, r, d, kind) {
  ev('blast', x, y, r, kind === 'void' ? 1 : kind === 'frost' ? 2 : kind === 'bell' ? 3 : kind === 'thorn' ? 4 : 0);
  for (const e of E) if (!e.dead && Math.hypot(e.x - x, e.y - y) < r + e.r * 0.7) { hurt(e, d, 'blast', x, y); if (kind === 'frost') chill(e, 1.6); }
  eatShots(x, y, r * 0.8);
}
S.blast = blast;
function chill(e, t) { if (e.boss || e.pod) return; if (e.frz <= 0) ev('freeze', e.x, e.y, e.r); e.frz = Math.max(e.frz, e.big ? t * 0.4 : t); }
function dart(x, y, a, v, d, k, pierce) {
  const b = bolts.add(); if (!b) return; b.x = x; b.y = y; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.d = d; b.k = k; b.t = 0; b.r = 5; b.pierce = pierce; b.tg = null; b.last = null; b.h = 0; return b;
}
S.dart = dart;
function eatShots(x, y, r) {
  let n = 0;
  for (let i = shots.n - 1; i >= 0; i--) { const b = shots.a[i]; const dx = b.x - x, dy = b.y - y; if (dx * dx + dy * dy < r * r) { ev('eat', b.x, b.y); shots.kill(i); n++; } }
  return n;
}
S.eatShots = eatShots;

// ---------------------------------------------------------------- enemy fire
function shot(x, y, a, v, k = 0, g = 0) {
  const b = shots.add(); if (!b) return; b.x = x; b.y = y; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.k = k; b.r = k === 2 ? 11 : 6.5; b.t = 0; b.g = g; return b;
}
const aim = (x, y) => Math.atan2(ship.y - y, ship.x - x);
function fan(x, y, n, sp, v, a = aim(x, y), k = 1) { for (let i = 0; i < n; i++) shot(x, y, a + (n > 1 ? (i / (n - 1) - 0.5) * sp : 0), v, k); ev('efire', x, y, n); }
function ringShot(x, y, n, v, off = 0, k = 0) { for (let i = 0; i < n; i++) shot(x, y, off + i / n * TAU, v, k); ev('efire', x, y, n); }
function lane(x, w, warn, hold = 0.35) { lanes.push({ x, w, t: 0, warn, hold, hit: 0 }); ev('warn', x, 0); }
Object.assign(S, { shot, aim, fan, ringShot, lane, rnd, pick });

// ---------------------------------------------------------------- creatures + formations
const ROOM = [11, 13, 14, 14, 15, 15, 16, 16, 17]; // a second group waits until the sky has room for it
const BASEHP = { s: 20, g: 46, e: 520 };
function spawn(cell, ai, form, idx = 0) {
  const herald = cell >= 9, grown = !herald && cell % 2 === 0;
  const e = { cell, ai, form, idx, x: 0, y: -60, sx: 0, sy: -60, r: herald ? 40 : grown ? 25 : 18, hp: 1, max: 1, en: 0, delay: idx * 0.075, t: rnd(9), fl: 0, frz: 0, burn: 0, kx: 0, ky: 0, wind: 0, st: 0, stT: 0, dead: 0, big: herald, grown, fcd: rnd(1, 3),
    shield: ai === 'shield' ? 1 : 0, linkBy: null, links: null, hitCd: 0, face: 1, vx: 0, vy: 0, free: 0, home: null, loot: 0, pod: 0, boss: 0, seed: rnd(1), ox: 0, oy: 0, dt: 0 };
  e.hp = e.max = (herald ? BASEHP.e : grown ? BASEHP.g : BASEHP.s) * S.hpMul * (ai === 'bomber' || ai === 'linker' ? 1.5 : ai === 'thief' ? 1.3 : 1);
  E.push(e); return e;
}
S.spawn = spawn;
function formation(f) {
  const used = forms.filter(o => o.n > 0).map(o => o.y0);
  const y0 = f.y != null ? f.y : [150, 225, 290, 185].find(y => !used.includes(y)) || 180;
  const F = { type: f.type, count: f.n, x0: f.x || 0, y0, t: 0, n: 0, dir: R() < 0.5 ? -1 : 1, ph: rnd(TAU), from: (R() * 3) | 0 };
  if (f.type === 'ring') F.rad = clamp(f.n * 46 / TAU, 50, 128);
  forms.push(F);
  if (f.type === 'pincer') F.y0 = 120;
  for (let i = 0; i < f.n; i++) {
    const e = spawn(f.cell, f.ai, F, i); F.n++;
    const side = f.type === 'pincer' ? (i % 2 ? 1 : -1) : F.from === 0 ? -1 : F.from === 1 ? 1 : (i % 2 ? 1 : -1);
    e.sx = W / 2 + side * (F.from === 2 && f.type !== 'pincer' ? 90 : 300); e.sy = f.type === 'pincer' ? 60 : -70 - (i % 3) * 20;
    if (f.ai === 'thief') { e.free = 1; e.home = { x: rnd(60, W - 60), y: rnd(110, 260) }; }
    if (f.type === 'herald') { e.sx = W / 2; e.sy = -110; }
  }
  if (f.ai === 'linker') relink();
  return F;
}
S.formation = formation; S.shot = (...a) => shot(...a);
function relink() {
  for (const l of E) if (l.ai === 'linker' && !l.dead) {
    l.links = E.filter(e => e !== l && !e.dead && e.ai !== 'linker' && !e.linkBy && !e.big && !e.pod && !e.boss).sort((a, b) => a.seed - b.seed).slice(0, 4);
    for (const e of l.links) e.linkBy = l;
  }
}
const tmp = { x: 0, y: 0 };
function slot(F, i) {
  const n = F.count, t = F.t;
  switch (F.type) {
    case 'arc': { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, sp = Math.min(165, n * 27); tmp.x = W / 2 + u * sp + Math.sin(t * 0.8 + F.ph) * (190 - sp) * 0.8; tmp.y = F.y0 + (1 - u * u) * 34 + Math.sin(t * 1.3) * 8 + Math.min(60, t * 2); break; }
    case 'ring': { const a = i / n * TAU + t * 0.7 * F.dir; const q = 1 + 0.16 * Math.sin(t * 1.1); tmp.x = W / 2 + Math.sin(t * 0.55 + F.ph) * (185 - F.rad) * 0.8 + Math.cos(a) * F.rad * q; tmp.y = F.y0 + 40 + Math.sin(a) * F.rad * 0.8 * q; break; }
    case 'pincer': { const s = i % 2 ? 1 : -1, j = i >> 1; tmp.x = W / 2 + s * (150 - 62 * (0.5 - 0.5 * Math.cos(t * 0.9)) + (j % 2) * 16); tmp.y = F.y0 + j * 48 + Math.sin(t * 1.2 + j) * 8; break; }
    case 'snake': { const s = t * 100 * F.dir - i * 41 * F.dir; tmp.x = W / 2 + 166 * Math.sin(s / 118); tmp.y = 195 + 92 * Math.sin(s / 71 + F.ph); break; }
    case 'eight': { const a = i / n * TAU + t * 0.55 * F.dir; tmp.x = W / 2 + 162 * Math.sin(a); tmp.y = 195 + 88 * Math.sin(2 * a); break; }
    case 'vee': { const j = i % 2 ? (i + 1) / 2 : -i / 2; tmp.x = W / 2 + Math.sin(t * 0.85 + F.ph) * (190 - n * 17) + j * 36; tmp.y = F.y0 + 60 - Math.abs(j) * 26 + Math.sin(t * 1.5) * 16; break; }
    case 'march': { const c = 7, col = i % c, row = (i / c) | 0; const w = Math.floor(t / 0.55), k = smooth((t / 0.55 - w) * 2.4); const span = 5; const tri = q => { q = ((q % (span * 2)) + span * 2) % (span * 2); return q < span ? q : span * 2 - q; };
      tmp.x = 58 + col * 44 + lerp(tri(w), tri(w + 1), k) * 10 - 10; tmp.y = 105 + row * 46 + Math.floor(w / span) * 14 * (t < 60 ? 1 : 0); break; }
    case 'wall': { const c = 6, col = i % c, row = (i / c) | 0; tmp.x = W / 2 + (col - 2.5) * 56 + Math.sin(t * 0.9 + row) * 16; tmp.y = 100 + row * 50 + t * 2.2; break; }
    case 'herald': tmp.x = W / 2 + (i - (n - 1) / 2) * 130 + Math.sin(t * 0.7 + i * 2) * (n > 1 ? 22 : 95); tmp.y = 135 + Math.sin(t * 1.1 + i * 1.7) * 26 + (i % 2) * 34; break;
    default: tmp.x = W / 2; tmp.y = 160;
  }
  tmp.x += F.x0; tmp.x = clamp(tmp.x, 24, W - 24); const lid = 112 + (S.top || 0); if (tmp.y < lid + 30) tmp.y = lid + 30 * Math.exp((tmp.y - lid - 30) / 30);
}
function nextWave() {
  S.wave++; S.pt = 0; S.rest = 0; S.phase = 'wave';
  const spec = S.D.waves[S.wave].split(' ');
  for (const s of spec) { const [m, rest] = s.split('@'); const [d, pos] = rest.split('/'); const [type, n, cell, ai] = m.split(':'); const [x, y] = pos ? pos.split(',').map(Number) : [];
    S.wq.push({ at: +d, type, n: Math.round(+n * (S.loop ? 1.2 : 1)), cell: +cell, ai, x: x || 0, y: y > 0 ? y : undefined }); }
  placeToys(); ev('wave', 0, 0, S.wave);
  if (S.wave % 2 === 1) pod();
}
function pod() {
  const e = spawn(0, 'pod', null); e.pod = 1; e.r = 22; e.hp = e.max = 20 * lvl(); e.free = 1; e.en = 1; e.x = R() < 0.5 ? 70 : W - 70; e.y = -30; e.home = { x: rnd(90, W - 90), y: rnd(250, 340) }; e.big = false;
}
// ---------------------------------------------------------------- toys
const TOYR = { bell: 26, bubble: 30, portal: 28, prism: 24, ring: 34, brazier: 22 };
function toy(k, x, y, o = {}) { const t = { k, x, y, bx: x, by: y, r: TOYR[k] || 20, t: rnd(9), cd: 0, amp: 0, hp: 1, on: 0, born: 0, pair: null, hitT: 0, a: 0, ...o }; T.push(t); return t; }
S.toy = toy;
function placeToys(k = S.D.toy) {
  if (k === 'all') { for (const t of T) t.gone = 1; const o = ['bell', 'portal', 'prism', 'ring', 'brick', 'brazier']; k = o[S.wave % o.length]; }
  const have = T.filter(t => t.k === k && !t.gone).length;
  if (k === 'bell' && !have) { toy('bell', 95, 330, { amp: 26 }); toy('bell', W - 95, 330, { amp: -26 }); if (S.wave > 1) toy('bell', W / 2, 260, { amp: 60 }); }
  if (k === 'bubble') for (let i = have; i < 3; i++) toy('bubble', 90 + i * 116 + rnd(-18, 18), S.H * 0.6 + (i % 2) * 54, { rise: 1 });
  if (k === 'brick') { for (const t of T) t.gone = 1; const rows = Math.min(4, 2 + (S.wave >> 1)); const y0 = 262 + (S.wave % 2) * 20; const gap = S.wave % 3;
    for (let r = 0; r < rows; r++) for (let c = 0; c < 8; c++) { if (gap === 1 && (c === 3 || c === 4) && r > 0) continue; if (gap === 2 && (r + c) % 4 === 3) continue; toy('brick', 31 + c * 50, y0 + r * 25, { w: 23, h: 10.5, hp: r === 0 ? 2 : 1, max: r === 0 ? 2 : 1, born: -(r * 0.08 + c * 0.03), loot: R() < 0.3 ? 1 : 0, bh: 5 }); } }
  if (k === 'portal' && !have) { const a = toy('portal', 70, 370, { amp: 18 }), b = toy('portal', W - 70, S.boss ? 270 : 170, { amp: -18 }); a.pair = b; b.pair = a; }
  if (k === 'prism' && !have) { toy('prism', 120, 350, { amp: 40 }); toy('prism', W - 120, 270, { amp: -40 }); }
  if (k === 'ring' && have < 2) { toy('ring', W / 2, 390, { amp: 120 }); if (S.wave > 1) toy('ring', W / 2, 250, { amp: -100 }); }
  if (k === 'brazier' && !have) { toy('brazier', 90, 300, { amp: 10 }); toy('brazier', W - 90, 300, { amp: -10 }); }
}
S.placeToys = placeToys;
function stepToys(dt) {
  for (let i = T.length - 1; i >= 0; i--) {
    const o = T[i]; o.t += dt; o.cd -= dt; o.hitT = Math.max(0, o.hitT - dt * 2.5); o.born += dt * (o.gone ? -2.4 : 1.6); if (o.born > 1) o.born = 1;
    if (o.gone && o.born <= 0 || o.dead) { T.splice(i, 1); continue; }
    if (o.amp) o.x = o.bx + Math.sin(o.t * 0.55) * o.amp;
    if (o.rise) { o.y -= dt * 13; o.x = o.bx + Math.sin(o.t * 0.8) * 24; if (o.y < 200) o.y = 200; }
    if (o.k === 'brazier') o.a += dt * 1.1;
    if (o.boss && !o.boss.dead) { o.x = o.boss.x + Math.cos(o.ba + S.t * o.bs) * o.br; o.y = o.boss.y + Math.sin(o.ba + S.t * o.bs) * o.br * 0.72; }
  }
}
function starToys(s) {
  for (const o of T) {
    if (o.gone || o.born < 0.4) continue;
    if (s.home && (o.boss || o.k === 'bell' || o.k === 'brazier' || s.air > 2.7)) continue;
    if (o.k === 'brick') {
      const dx = s.x - o.x, dy = s.y - o.y, cx = clamp(dx, -o.w, o.w), cy = clamp(dy, -o.h, o.h), ex = dx - cx, ey = dy - cy;
      if (ex * ex + ey * ey > s.r * s.r) continue;
      const pow = s.smash || s.charged ? 9 : S.heat >= 3 ? 2 : 1;
      o.hp -= pow; o.hitT = 1;
      if (!s.smash && !s.charged) { if (Math.abs(ex) > Math.abs(ey)) { s.vx = Math.abs(s.vx) * Math.sign(ex || dx); } else { s.vy = Math.abs(s.vy) * Math.sign(ey || dy); if (Math.abs(s.vy) < 380) s.vy = 380 * Math.sign(s.vy || 1); } }
      if (o.hp <= 0) { breakBrick(o); } else ev('clang', s.x, s.y);
      if (!s.smash) return;
      continue;
    }
    const dx = s.x - o.x, dy = s.y - o.y, d = Math.hypot(dx, dy);
    if (d > o.r + s.r || o.cd > 0) continue;
    if (o.k === 'bell') {
      o.cd = 0.45; o.hitT = 1; const nx = dx / (d || 1), ny = dy / (d || 1), sp = Math.max(620, Math.hypot(s.vx, s.vy)); s.vx = nx * sp; s.vy = ny * sp;
      ev('bell', o.x, o.y, S.realm); blast(o.x, o.y, 135, 24 * lvl() * heatMul(), 'bell');
      if (o.boss) hurt(o.boss, o.boss.max * 0.045, 'bell', o.x, o.y);
    } else if (o.k === 'bubble') {
      if (!s.main) continue; o.dead = 1; s.bub = 0.28; s.x = o.x; s.y = o.y; ev('pop', o.x, o.y, o.r); blast(o.x, o.y, 110, 16 * lvl(), 'frost'); drop(o.x, o.y, 4);
    } else if (o.k === 'portal') {
      if (s.pcd > 0) continue; s.pcd = 0.5; const q = o.pair; ev('portal', o.x, o.y, q.x, q.y); s.x = q.x; s.y = q.y; const sp = Math.max(700, Math.hypot(s.vx, s.vy) * 1.1), a = Math.atan2(s.vy, s.vx); s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; o.hitT = q.hitT = 1; s.smash = Math.max(s.smash, 0.3);
    } else if (o.k === 'prism') {
      if (!s.main) continue; o.cd = 1.4; o.hitT = 1; ev('prism', o.x, o.y); const a = Math.atan2(s.vy, s.vx), sp = Math.max(700, Math.hypot(s.vx, s.vy));
      for (const k of [-0.6, 0.6]) small(o.x, o.y, a + k, sp, 3.2, 11);
    } else if (o.k === 'ring') {
      if (!s.main) continue; o.cd = 1.2; o.hitT = 1; s.charged = 1.6; S.rally += 2; s.vy *= 1.25; ev('ring', o.x, o.y, S.rally); drop(o.x, o.y, 3);
    } else if (o.k === 'brazier') {
      o.cd = 0.8; o.hitT = 1; const nx = dx / (d || 1), ny = dy / (d || 1), sp = Math.max(600, Math.hypot(s.vx, s.vy)); s.vx = nx * sp; s.vy = ny * sp; S.burn = 4; ev('boom', o.x, o.y, 40, 0);
      for (let i = 0; i < 8; i++) dart(o.x, o.y, i / 8 * TAU + o.a, 260, 18 * lvl(), 3, 2);
    }
  }
}
function breakBrick(o) { o.dead = 1; ev('brick', o.x, o.y, o.w); S.score += 5 * Math.max(1, S.rally); if (o.loot) drop(o.x, o.y, 2); if (o.boss) hurt(o.boss, o.boss.max * 0.012, 'bell', o.x, o.y); }
function small(x, y, a, v, life, r = 8) { if (stars.length > 26) return; const s = mkStar(false); s.x = x; s.y = y; s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; s.life = life; s.r = r; s.held = 0; stars.push(s); return s; }

// ---------------------------------------------------------------- the star
const G_UP = 1500, V0 = 1290;
function heatNow() { let h = 0; const top = wonder('overheat') ? 5 : 4; for (let i = 1; i <= top; i++) if (S.rally >= LS.HEATAT[i]) h = i; return h; }
function strike(s, hx, hy, vx, vy, echo) {
  const off = clamp((s.x - hx) / 42, -1, 1);
  const early = hy < S.H * 0.66 && !echo;
  const sm = s.main && (vy < -430 && !(LS.input.fly && -vy < Math.abs(vx)) || // a sideways dash is not a smash
     early && vy < -120 || wonder('comet') && ship.still > 0.45);
  let a = off * 0.9 + clamp(vx, -900, 900) * 0.00042;
  // a light hand on the tiller: bend up to 7 degrees toward the thickest prey on that side
  let bx = 0, bw = 0; for (const e of E) if (!e.dead && e.y < hy - 120) { const q = Math.atan2(e.x - s.x, hy - e.y), w = Math.max(0, 1 - Math.abs(q - a) / 0.35) * (e.big ? 3 : 1); bx += q * w; bw += w; }
  if (bw > 0) a += clamp(bx / bw - a, -0.13, 0.13);
  a = clamp(a, -1.08, 1.08);
  const v = (sm ? 1700 : V0) * (1 + 0.045 * S.heat) * Math.sqrt(S.H / 890);
  s.vx = Math.sin(a) * v; s.vy = -Math.cos(a) * v; s.y = Math.min(s.y, hy - 20); s.smash = sm ? 1 : 0; s.charged = 0; s.lodge = null; s.back = 0; s.up = 1; s.cd = 0.14; s.air = 0; s.home = 0;
  if (!s.main) { ev('strike2', s.x, s.y); return; }
  S.rally++; S.strikes++; if (S.rally > S.best) S.best = S.rally;
  const h = heatNow(); if (h > S.heat) ev('heat', s.x, s.y, h); S.heat = h;
  S.nova = Math.min(1, S.nova + 0.045 * (wonder('novaheart') ? 2 : 1)); S.lastStrike = S.t; ship.kick = 1;
  S.score += 5 * S.rally;
  ev(sm ? 'smash' : 'strike', s.x, s.y, S.rally, h, s.vx);
  S.freeze = Math.max(S.freeze, sm ? 0.035 + h * 0.011 : 0.012); S.shake = Math.max(S.shake, sm ? 6 + h : 1.5);
  LS.bossStrike(S, s);
  if (sm && S.nova >= 1) nova();
  if (S.rally % 10 === 0) { ev('ten', ship.x, ship.y, S.rally); blast(s.x, s.y - 60, 110, 25 * lvl(), 'bell'); }
  onStrike(s, sm);
}
function onStrike(s, sm) {
  const n = S.strikes;
  const m = P('meteor'); if (m && n % (m === 3 ? 2 : 3) === 0) for (let i = 0; i < m; i++) meteor(0);
  const c = P('cataclysm'); if (c) { for (let i = 0; i < 2 + c; i++) meteor(0); if (n % (c === 3 ? 3 : 4) === 0) meteor(1); }
  const t = P('twin'); if (t) { let have = 0; for (const q of stars) if (!q.main && q.life > 1e6) have++; for (let i = have; i < t; i++) small(s.x, s.y, -Math.PI / 2 + (i % 2 ? 0.35 : -0.35) * (1 + i * 0.3), 1100, 1e9); }
  const f = P('starfall'); if (f) for (let i = 0; i < 3 + f * 2; i++) { const q = small(rnd(30, W - 30), -20 - i * 26, Math.PI / 2 + rnd(-0.25, 0.25), 420, 3.4, 7); if (q) q.rain = 1; }
  if (P('judgement')) judge(1 + P('judgement'));
  const dg = P('dragon'); if (dg) for (let i = 0; i < dg; i++) dart(ship.x, ship.y - 24, -Math.PI / 2 + (i - (dg - 1) / 2) * 0.24, 560, 38 * lvl(), 3, 2);
  if (P('blades') || P('orrery')) S.fling = 1;
  if (wonder('quake')) { ev('quake', s.x, s.y); for (const e of E) if (!e.dead && Math.abs(e.x - s.x) < 62) hurt(e, 11 * lvl() * heatMul(), 'blast', e.x, e.y); }
}
function meteor(big) {
  const c = E.filter(e => !e.dead && e.en > 0.5 && !e.pod); const e = c.length ? pick(c) : null;
  const f = falls.add(); if (!f) return; f.x = e ? e.x + rnd(-14, 14) : rnd(50, W - 50); f.y = e ? e.y : rnd(100, 340); f.t = big ? -0.35 : -rnd(0.3); f.r = big ? 125 : 52; f.d = (big ? 72 : P('cataclysm') ? 24 : 30) * lvl() * (1 + S.heat * 0.12); f.big = big;
}
function judge(n) {
  const c = E.filter(e => !e.dead && e.en > 0.5 && !e.pod).sort((a, b) => b.hp - a.hp).slice(0, n);
  for (const e of c) { ev('column', e.x, e.y); hurt(e, 26 * lvl(), 'blast', e.x, e.y); for (const q of E) if (q !== e && !q.dead && Math.hypot(q.x - e.x, q.y - e.y) < 85) { ev('arc', e.x, e.y, q.x, q.y); hurt(q, 9 * lvl(), 'arc', q.x, q.y); } }
}
function chain(e, n, d) {
  let from = e; const seen = [e];
  for (let i = 0; i < n; i++) { let b = null, bd = 150; for (const q of E) if (!q.dead && !q.pod && q.en > 0.4 && !seen.includes(q)) { const k = Math.hypot(q.x - from.x, q.y - from.y); if (k < bd) { bd = k; b = q; } } if (!b) break; ev('arc', from.x, from.y, b.x, b.y); hurt(b, d, 'arc', b.x, b.y); seen.push(b); from = b; }
}
const bs2 = () => P('blacksun');
function onStarHit(s, e) {
  const k = s.main ? 1 : 0.5;
  if (P('chain')) chain(e, [0, 2, 3, 5][P('chain')], 13 * lvl() * k * heatMul());
  if (P('seeds') && (s.main || R() < 0.4)) for (let i = 0, n = 2 + P('seeds'); i < n; i++) dart(s.x, s.y, rnd(TAU), 250, 8 * lvl(), 1, P('seeds') === 3 ? 1 : 0);
  if (P('gravity') && s.main && (S.imT || 0) < S.t) { S.imT = S.t + 0.25; const g = P('gravity'); blast(s.x, s.y, 58 + g * 12, (10 + g * 7) * lvl(), 'void'); }
  if (bs2() && s.main && (S.imT || 0) < S.t) { S.imT = S.t + 0.25; blast(s.x, s.y, 105, (20 + 9 * bs2()) * lvl(), 'void'); }
  if (e.boss && s.main) { // alone in the sky there is nothing to jump to or to freeze, so they turn inward
    if (P('chain')) { ev('arc', s.x, s.y, e.x + rnd(-50, 50), e.y + rnd(-50, 50)); hurt(e, (12 + 7 * P('chain')) * lvl(), 'arc', s.x, s.y); }
    if (P('frost')) for (let i = 0; i < 2 + P('frost'); i++) dart(s.x, s.y + 60, rnd(TAU), 300, 6 * lvl(), 1, 0);
  }
  if (P('frost')) { chill(e, 1.1 + 0.5 * P('frost')); if (P('frost') === 3) for (const q of E) if (q !== e && Math.hypot(q.x - e.x, q.y - e.y) < 70) chill(q, 1); }
}
function drop1(s) { // the star got away
  if (S.tramp > 0 && wonder('tramp')) { S.tramp--; s.vy = -V0; s.y = S.H - 14; ev('tramp', s.x, s.y); return; }
  const lost = S.rally; S.rally = wonder('glass') ? 0 : S.rally >> 1; if (wonder('kindled')) S.rally = Math.max(S.rally, Math.min(10, lost));
  S.heat = heatNow(); S.cold = 2.9; S.tramp = 1; // cold for the way home and two seconds of flight after it
  ev('drop', s.x, S.H - 6, lost);
  s.back = 0.7; s.smash = 0; s.vx = s.vy = 0; S.dropT = S.t;
}
function stepStar(s, dt) {
  s.cd -= dt; s.pcd -= dt; if (s.smash > 0 && s.up && s.vy > -200) s.smash = 0; if (s.charged > 0) s.charged -= dt;
  const heat = S.heat, bs = P('blacksun');
  if (s.main && !s.held && s.back <= 0 && !S.swallowed) { s.air += dt; if (s.air > 2.7) s.home = 1; } // batting it IS the game: it always comes back within a breath or two
  if (s.main) s.r = (15 + heat * 1.5) * (wonder('giant') ? 1.5 : 1);
  s.life -= dt; if (s.life <= 0) { ev('fizz', s.x, s.y); return false; }
  if (s.held) {
    s.heldT += dt; s.x = damp(s.x, ship.x, 30, dt); s.y = damp(s.y, ship.y - 30, 30, dt);
    if (S.phase !== 'intro' || S.pt > 1.1) if ((S.first && S.play < 6 ? LS.input.moved && s.heldT > 0.25 : s.heldT > 0.5)) { s.held = 0; s.x = ship.x; strike(s, ship.x - clamp(ship.svx * 0.02, -14, 14), ship.y, 0, 0); }
    return true;
  }
  if (s.back > 0) { // swinging home after a drop
    s.back -= dt; const k = 1 - s.back / 0.7; s.x = damp(s.x, ship.x + Math.sin(k * 7) * 50 * (1 - k), 9, dt); s.y = lerp(S.H + 40, ship.y - 30, smooth(k));
    if (s.back <= 0) { s.held = 1; s.heldT = 0.2; } return true;
  }
  if (S.swallowed && s.main) { s.x = S.boss ? S.boss.x : s.x; s.y = S.boss ? S.boss.y + 20 : s.y; return true; }
  if (s.bub > 0) { s.bub -= dt; if (s.bub <= 0) { const c = E.filter(e => !e.dead && e.y < s.y + 60); const e = c.length ? pick(c) : null; const a = e ? Math.atan2(e.y - s.y, e.x - s.x) : -Math.PI / 2; s.vx = Math.cos(a) * 1050; s.vy = Math.sin(a) * 1050; s.up = 1; } return true; }
  if (s.lodge) {
    const e = s.lodge; s.lt -= dt; s.tick -= dt;
    if (!e.dead) { s.x = damp(s.x, e.x + s.lx, 30, dt); s.y = damp(s.y, e.y + s.ly, 30, dt); }
    if (s.tick <= 0 && !e.dead) { s.tick = 0.055; s.n = (s.n | 0) + 1; ev('drill', s.x, s.y, s.n); hurt(e, starDmg(s) * 0.42, 'star', s.x, s.y); S.shake = Math.max(S.shake, 2.5); }
    if (s.lt <= 0 || e.dead) { s.lodge = null; s.home = 1; s.n = 0; const a = Math.atan2(ship.y - s.y, ship.x - s.x) + rnd(-0.4, 0.4); s.vx = Math.cos(a) * 560; s.vy = Math.max(260, Math.sin(a) * 560); s.up = 0; s.smash = 0; s.cd = 0.25; ev('kick', s.x, s.y); if (P('chain') + P('seeds') + P('frost')) onStarHit(s, e); }
    return true;
  }
  // flight
  const up = s.vy < 0, term = (s.main ? 560 : 600) * (1 + 0.05 * heat);
  s.vy += (up ? G_UP : 1050) * dt; if (s.vy > term) s.vy = damp(s.vy, term, 5, dt);
  if (!s.rain) s.vx *= Math.exp(-dt * (up ? 0.1 : 0.5));
  s.vx += S.wind * dt;
  if (!up) { s.up = 0; const lo = s.main ? S.H * 0.46 : S.H * 0.4; if (s.y > lo && s.y < ship.y && !s.rain) { let dx = ship.x - s.x; if (wonder('echo') && Math.abs(W - ship.x - s.x) < Math.abs(dx)) dx = W - ship.x - s.x; if (Math.abs(dx) > 16) s.vx += clamp(dx * 9, -760, 760) * dt; else s.vx *= Math.exp(-dt * 3); s.vx = clamp(s.vx, -420, 420); } }
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (s.x < s.r) { s.x = s.r; s.vx = Math.abs(s.vx) * 0.94; if (s.main) ev('wall', 0, s.y, s.vx); }
  if (s.x > W - s.r) { s.x = W - s.r; s.vx = -Math.abs(s.vx) * 0.94; if (s.main) ev('wall', W, s.y, s.vx); }
  if (s.y < s.r + 6 && s.vy < 0) { s.y = s.r + 6; s.vy = Math.abs(s.vy) * 0.6 + 60; s.smash = 0; if (s.main) ev('wall', s.x, 0, s.vy); }
  // shots melt around the star
  if (s.main) { const n = eatShots(s.x, s.y, 42 + heat * 7 + (bs ? 22 : 0)); if (n && wonder('eater')) for (let i = 0; i < n; i++) dart(s.x, s.y, rnd(TAU), 280, 12 * lvl(), 1, 0); }
  else eatShots(s.x, s.y, 20);
  // fire trail
  const em = P('ember') || (S.burn > 0 ? 1 : 0);
  if (s.main && em) { s.trailT -= dt; if (s.trailT <= 0) { s.trailT = 0.035; const f = fires.add(); if (f) { f.x = s.x; f.y = s.y; f.r = 15 + em * 6; f.t = 0; f.life = em === 3 ? 1.9 : 0.95; f.d = 7 * lvl() * (0.7 + em * 0.3); f.tick = 0; f.k = 0; } } }
  // pull
  const gp = bs ? 170 + bs * 25 : P('gravity') ? 80 + 32 * P('gravity') : 0;
  if (s.main && gp) for (const e of E) if (!e.boss && !e.dead && e.en >= 1) { const dx = s.x - e.x, dy = s.y - e.y, d = Math.hypot(dx, dy); if (d < gp && d > 1) { const q = (1 - d / gp) * (e.big ? 90 : 330) * dt * (bs ? 1.6 : 1); e.ox += dx / d * q; e.oy += dy / d * q; if (bs && d < 74) { e.bt = (e.bt || 0) - dt; if (e.bt <= 0) { e.bt = 0.12; hurt(e, 7 * lvl() * (1 + bs * 0.3), 'arc', e.x, e.y); } } } }
  if (s.main && bs && S.boss && !S.boss.dead && Math.hypot(S.boss.x - s.x, S.boss.y - s.y) < 130) { S.boss.bt = (S.boss.bt || 0) - dt; if (S.boss.bt <= 0) { S.boss.bt = 0.12; hurt(S.boss, 6 * lvl(), 'arc', s.x, s.y); } }
  starToys(s);
  // creatures
  if (!s.fake) for (const e of E) {
    if (e.dead || e.hitCd > 0 && s.main || !s.main && e.hc2 > 0) continue;
    const rr = e.r * (e.boss ? 0.86 : 1) + s.r, dx = s.x - e.x, dy = s.y - e.y;
    if (dx * dx + dy * dy > rr * rr) continue;
    if (s.home && (e.big || e.boss)) continue;
    if (e.boss && LS.bossStar(S, e, s)) continue;
    const d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    if (s.main) e.hitCd = 0.16; else e.hc2 = 0.2;
    const wasShield = e.shield > 0 || e.linkBy && !e.linkBy.dead;
    hurt(e, starDmg(s) * (s.rain ? 0.7 : 1) * (!s.main && e.boss ? 3 : 1), 'star', s.x, s.y); onStarHit(s, e);
    ev('starhit', s.x, s.y, s.main ? 1 : 0, e.dead ? 1 : 0, e.r);
    if (e.dead && !e.big) { S.freeze = Math.max(S.freeze, s.main ? 0.008 : 0); if (!wasShield) continue; }
    if (s.main && (e.big || e.boss) && !e.dead) {
      if (s.smash && !e.boss) { hurt(e, starDmg(s) * 0.8, 'star', s.x, s.y); S.freeze = Math.max(S.freeze, 0.04); continue; }
      s.lodge = e; s.lx = dx * 0.7; s.ly = dy * 0.7; s.lt = s.smash ? 0.42 : 0.3; s.tick = 0; s.n = 0; S.freeze = Math.max(S.freeze, 0.03); break;
    }
    if (s.main && (s.smash || s.home)) continue;
    const vn = s.vx * nx + s.vy * ny; if (vn < 0) { s.vx -= 1.75 * vn * nx; s.vy -= 1.75 * vn * ny; }
    const sp = Math.hypot(s.vx, s.vy); if (sp < 430) { const q = 430 / (sp || 1); s.vx *= q; s.vy *= q; }
    ev('bounce', s.x, s.y); break;
  }
  // meet the hull
  if (s.cd <= 0) {
    const catchAt = (hx, hy, vx, vy, echo) => {
      const dy = s.y - hy, reach = 40 + s.r * 0.5;
      if (Math.abs(s.x - hx) < reach && dy > -(22 + s.r) - Math.max(0, -vy * dt) && dy < 20 && (s.vy > -60 || vy < s.vy - 150)) {
        if (s.fake) { s.life = 0; S.rally >>= 1; S.heat = heatNow(); ev('fake', s.x, s.y); return true; }
        strike(s, hx, hy, vx, vy, echo); return true;
      }
      return false;
    };
    if (!catchAt(ship.x, ship.y, ship.svx, ship.svy, 0) && wonder('echo')) catchAt(W - ship.x, ship.y, -ship.svx, ship.svy, 1);
  }
  if (s.y > S.H + 26) { if (s.main) drop1(s); else return false; }
  return true;
}
function nova() {
  if (S.nova < 1 || S.novaT > 0) return;
  S.nova = 0; S.novaT = 1.15; S.novaUsed++; const s = stars[0]; S.nx = clamp(s.held || s.back > 0 ? ship.x : s.x, 90, W - 90); S.ny = clamp(S.H * 0.34, 160, 330); S.novaHit = 0; ev('novain', S.nx, S.ny); S.slow = 0.55; S.slowK = 0.5;
}
S.fireNova = nova;
function stepNova(dt) {
  if (S.novaT <= 0) return;
  S.novaT -= dt; const s = stars[0]; const k = 1 - S.novaT / 1.15;
  if (!S.novaHit) {
    if (!S.swallowed) { s.held = 0; s.back = 0; s.lodge = null; s.bub = 0; s.x = damp(s.x, S.nx, 12, dt); s.y = damp(s.y, S.ny, 12, dt); s.vx = s.vy = 0; }
    for (const e of E) if (!e.boss && !e.dead) { e.ox += (S.nx - e.x) * dt * 5 * k; e.oy += (S.ny - e.y) * dt * 5 * k; }
    for (let i = 0; i < shots.n; i++) { const b = shots.a[i]; b.x = damp(b.x, S.nx, 6 * k, dt); b.y = damp(b.y, S.ny, 6 * k, dt); }
    if (k > 0.62) {
      S.novaHit = 1; ev('nova', S.nx, S.ny); S.shake = 16; S.freeze = 0.09; while (shots.n) shots.kill(0);
      for (const e of [...E]) if (!e.dead) { if (e.boss) hurt(e, e.max * 0.09 + 60 * lvl(), 'nova', e.x, e.y); else hurt(e, 240 * lvl() * (e.big ? 1.3 : 1), e.pod ? 'star' : 'nova', e.x, e.y); }
      s.vx = rnd(-120, 120); s.vy = -300; s.up = 1; lanes.length = 0;
    }
  }
}

// ---------------------------------------------------------------- weapons on the ship
function nearest(x, y, max = 1e9, skip) { let b = null, bd = max * max; for (const e of E) if (!e.dead && !e.pod && e.en > 0.5 && e !== skip && e.y > -10) { const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; b = e; } } return b; }
S.nearest = nearest;
S.wispPos = (i, n, o) => { // where spirit i stands: flanking, or spread through the sky as the choir
  if (P('choir')) { const a = S.t * 0.9 + i / n * TAU; o.x = clamp(ship.x + Math.cos(a) * 128, 18, W - 18); o.y = ship.y - 168 + Math.sin(a) * 105; }
  else { const s = i % 2 ? 1 : -1, j = (i >> 1) + 1; o.x = ship.x + s * (30 + j * 20); o.y = ship.y + 6 + j * 8 + Math.sin(S.t * 3 + i * 2) * 6; }
  return o;
};
const wispN = () => P('choir') ? 3 + Math.min(2, P('choir')) : P('wisps') ? 1 + P('wisps') : 0;
S.wispN = wispN;
S.planets = (cb) => { const p = P('orrery'), fk = Math.sin(Math.PI * (S.fling || 0)), fy = ship.y - fk * (ship.y - 190); // each strike hurls the rings up the sky and back
   if (p) { const rings = p === 3 ? 3 : 2; for (let r = 0; r < rings; r++) { const n = r + 2 + (p > 1 ? 1 : 0), R0 = (62 + r * 46) * (1 + fk * 0.35); for (let i = 0; i < n; i++) { const a = S.bladeA * (r % 2 ? -0.62 : 0.8) / (1 + r * 0.25) + i / n * TAU; cb(ship.x + Math.cos(a) * R0, fy + Math.sin(a) * R0 * 0.92, 9 + r * 3, r, a); } } }
  const b = P('blades'); if (b) { const n = b + 1, R0 = (48 + b * 6) * (1 + fk * 0.5); for (let i = 0; i < n; i++) { const a = S.bladeA + i / n * TAU; cb(ship.x + Math.cos(a) * R0, fy + Math.sin(a) * R0, 11 + b * 2, -1, a); } } };
const wp = { x: 0, y: 0 }, wq = { x: 0, y: 0 };
function stepShip(dt) {
  const I = LS.input;
  const dx = I.x - ship.x, dy = I.y - ship.y, d = Math.hypot(dx, dy); if (d < 5) I.fly = false;
  const mx = (I.fly ? Math.min(3200, 240 + d * 20) : 3200) * dt, k = d > mx ? mx / d : 1; // a tap across the screen: a dash that settles
  const ox = ship.x, oy = ship.y;
  ship.x = clamp(ship.x + dx * k, 22, W - 22); ship.y = clamp(ship.y + dy * k, S.H * 0.42, S.H - 34);
  const vx = (ship.x - ox) / Math.max(dt, 1e-4), vy = (ship.y - oy) / Math.max(dt, 1e-4);
  ship.svx = damp(ship.svx, vx, 24, dt); ship.svy = damp(ship.svy, vy, 24, dt);
  ship.bank = damp(ship.bank, clamp(ship.svx / 700, -1, 1), 10, dt); ship.kick = Math.max(0, ship.kick - dt * 5);
  ship.still = Math.hypot(ship.svx, ship.svy) < 30 ? ship.still + dt : 0;
  if (ship.inv > 0) ship.inv -= dt;
  S.bladeA += dt * 3.6; S.fling = Math.max(0, (S.fling || 0) - dt / 0.95);
  if (S.phase === 'warp' || S.phase === 'relight' || S.phase === 'bossDie') return;
  const L = lvl();
  // bolts
  ship.fire -= dt;
  if (ship.fire <= 0 && S.phase !== 'intro') {
    ship.fire = 0.15; const s = P('split'), n = s ? 2 + s * 2 : 2;
    for (let i = 0; i < n; i++) { const u = i - (n - 1) / 2; dart(ship.x + u * (s ? 5 : 8), ship.y - 20, -Math.PI / 2 + (s ? u * 0.062 : 0), 860, 4.4 * L * (s ? S.boss ? 1.9 : 0.9 : 1), 0, 0); }
    ev('bolt', ship.x, ship.y - 24, n);
  }
  // lance
  const ln = P('lance'); if (ln) { S.lanceT -= dt; if (S.lanceT <= 0) { S.lanceT = [0, 2.6, 1.9, 1.6][ln]; S.beam = 0.22; for (const o of ln === 3 ? [-22, 22] : [0]) { ev('lance', ship.x + o, ship.y - 20, 12 + ln * 4); for (const e of E) if (!e.dead && Math.abs(e.x - ship.x - o) < e.r + 10 + ln * 4 && e.y < ship.y) hurt(e, 36 * L, 'beam', e.x, e.y); for (let i = shots.n - 1; i >= 0; i--) if (Math.abs(shots.a[i].x - ship.x - o) < 16 + ln * 4 && shots.a[i].y < ship.y) { ev('eat', shots.a[i].x, shots.a[i].y); shots.kill(i); } } } }
  // glacier ray: a sweeping beam
  const gl = P('glacier'); if (gl) { S.glT -= dt; if (S.glT <= 0) { S.glOn = S.glOn ? 0 : 1; S.glT = S.glOn ? 1.9 + gl * 0.5 : 1.7; if (S.glOn) ev('glacier', ship.x, ship.y); }
    if (S.glOn) { S.glA = Math.sin(S.t * 2.1) * 0.62; S.gtk = (S.gtk || 0) - dt; const hit = S.gtk <= 0; if (hit) S.gtk = 0.1; if (hit) for (const m of gl === 3 ? [1, -1] : [1]) { const a = -Math.PI / 2 + S.glA * m, cx = Math.cos(a), cy = Math.sin(a); for (const e of E) if (!e.dead) { const ex = e.x - ship.x, ey = e.y - ship.y + 20, al = ex * cx + ey * cy; if (al > 0 && Math.abs(ex * cy - ey * cx) < e.r + 13) { hurt(e, 11 * L, 'beam', e.x, e.y); chill(e, 0.8); } } for (let i = shots.n - 1; i >= 0; i--) { const b = shots.a[i], ex = b.x - ship.x, ey = b.y - ship.y; if (ex * cx + ey * cy > 0 && Math.abs(ex * cy - ey * cx) < 15) { ev('eat', b.x, b.y); shots.kill(i); } } } } }
  // dragon breath
  const dr = P('dragon'); if (dr) { S.dtk = (S.dtk || 0) - dt; if (S.dtk <= 0) { S.dtk = 0.09; const len = 290 + dr * 50; ev('breath', ship.x, ship.y - 22, len, ship.svx); for (const e of E) if (!e.dead) { const ex = e.x - ship.x, ey = ship.y - e.y; if (ey > 0 && ey < len + e.r && Math.abs(ex) < e.r + 14 + ey * 0.34) hurt(e, (6 + dr * 1.6) * L, 'beam', e.x, e.y); } } }
  // saws
  const sw = P('sawstorm'); if (sw) { S.sawT -= dt; if (S.sawT <= 0) { S.sawT = sw > 1 ? 0.34 : 0.5; for (let i = 0; i < (sw === 3 ? 2 : 1); i++) { const b = dart(ship.x, ship.y - 22, -Math.PI / 2 + rnd(-0.5, 0.5), 620, 17 * L, 4, 6); if (b) b.r = 13; } ev('saw', ship.x, ship.y - 20); } }
  if (P('judgement')) { S.judgeT -= dt; if (S.judgeT <= 0) { S.judgeT = [0, 1.9, 1.4, 0.9][P('judgement')]; judge(P('judgement')); } }
  // wisps + choir
  const wn = wispN(); if (wn) { S.wt = (S.wt || 0) - dt; if (S.wt <= 0) { S.wt = P('choir') ? 0.5 : [0, 0.75, 0.65, 0.42][P('wisps')]; for (let i = 0; i < wn; i++) { S.wispPos(i, wn, wp); const e = nearest(wp.x, wp.y, 720); if (e) dart(wp.x, wp.y, Math.atan2(e.y - wp.y, e.x - wp.x), 520, 11 * L, 5, 0); } }
    if (P('choir')) { S.ct = (S.ct || 0) - dt; if (S.ct <= 0) { S.ct = 0.12; for (let i = 0; i < wn; i++) { S.wispPos(i, wn, wp); S.wispPos((i + 1) % wn, wn, wq); link(wp.x, wp.y, wq.x, wq.y, 6.5 * L); if (P('choir') === 3) link(wp.x, wp.y, stars[0].x, stars[0].y, 6 * L); } } } }
  // blades, planets
  S.bt = (S.bt || 0) - dt; const bh = S.bt <= 0; if (bh) S.bt = 0.11;
  if (P('blades') || P('orrery')) S.planets((x, y, r) => { for (let i = shots.n - 1; i >= 0; i--) { const b = shots.a[i]; if ((b.x - x) ** 2 + (b.y - y) ** 2 < (r + 9) ** 2) { ev('eat', b.x, b.y); shots.kill(i); } } if (bh) for (const e of E) if (!e.dead && (e.x - x) ** 2 + (e.y - y) ** 2 < (r + e.r) ** 2) { hurt(e, (P('orrery') ? 16 : 17) * L, 'blade', x, y); ev('cut', x, y); } });
  // shields
  const cap = P('aegis') === 3 ? 2 : P('aegis') || P('mirror') || P('worldtree') ? 1 : 0;
  if (S.shield < cap) { S.shieldT -= dt; if (S.shieldT <= 0) { S.shield++; S.shieldT = [0, 13, 9, 8][Math.max(P('aegis'), P('mirror'), P('worldtree'))]; ev('shieldup', ship.x, ship.y); } }
  const mi = P('mirror'); if (mi) { S.mirrorB = Math.min(3 + mi * 3, S.mirrorB + dt * (2 + mi * 2.5)); for (let i = shots.n - 1; i >= 0 && S.mirrorB >= 1; i--) { const b = shots.a[i]; if ((b.x - ship.x) ** 2 + (b.y - ship.y) ** 2 < 66 * 66) { S.mirrorB--; const e = nearest(b.x, b.y); const q = dart(b.x, b.y, e ? Math.atan2(e.y - b.y, e.x - b.x) : -Math.PI / 2, 640, 30 * L, 2, 1); if (q) q.fz = 1; ev('mirror', b.x, b.y); shots.kill(i); } } }
  const wt = P('worldtree'); if (wt) { S.ringT -= dt; if (S.ringT <= 0) { S.ringT = wt === 3 ? 1.5 : 2.8; for (let i = 0, n = 8 + wt * 3; i < n; i++) dart(ship.x + Math.cos(i / n * TAU) * 40, ship.y + Math.sin(i / n * TAU) * 40, i / n * TAU, 230, 11 * L, 1, 0); ev('bloom', ship.x, ship.y); } if (S.hearts < S.maxH) { S.healT += dt; if (S.healT > 46 - wt * 9) { S.healT = 0; S.hearts++; ev('heal', ship.x, ship.y); } } }
  // fireflies
  const sn = P('swarm') ? 8 + P('swarm') * 6 : 0; while (flies.n < sn) { const f = flies.add(); f.x = ship.x; f.y = ship.y; f.vx = rnd(-200, 200); f.vy = rnd(-200, 200); f.cd = 0; f.ph = rnd(TAU); f.tg = null; } while (flies.n > sn) flies.kill(0);
  for (let i = 0; i < flies.n; i++) { const f = flies.a[i]; f.cd -= dt; f.ph += dt * 5; if (!f.tg || f.tg.dead || R() < dt * 0.6) f.tg = f.cd <= 0 && E.length ? pick(E) : null; if (f.tg && f.tg.pod) f.tg = null; const tx = f.tg ? f.tg.x : ship.x + Math.cos(f.ph * 0.6 + i) * 70, ty = f.tg ? f.tg.y : ship.y - 30 + Math.sin(f.ph * 0.5 + i * 2) * 50; const ex = tx - f.x, ey = ty - f.y, ed = Math.hypot(ex, ey) || 1; const ac = f.tg ? 1900 : 900; f.vx += (ex / ed * ac + Math.cos(f.ph * 1.7 + i) * 500) * dt; f.vy += (ey / ed * ac + Math.sin(f.ph * 1.3 + i) * 500) * dt; const v = Math.hypot(f.vx, f.vy), mv = f.tg ? 470 : 230; if (v > mv) { f.vx *= mv / v; f.vy *= mv / v; } f.x += f.vx * dt; f.y += f.vy * dt; if (f.tg && ed < f.tg.r + 8 && f.cd <= 0) { hurt(f.tg, 7 * L, 'arc', f.x, f.y); ev('cut', f.x, f.y); f.cd = 0.5; f.tg = null; f.vx *= -0.6; f.vy *= -0.6; } }
}
function link(ax, ay, bx, by, d) { const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1; for (const e of E) if (!e.dead) { const t = clamp(((e.x - ax) * dx + (e.y - ay) * dy) / L2, 0, 1), px = ax + dx * t, py = ay + dy * t; if ((e.x - px) ** 2 + (e.y - py) ** 2 < (e.r + 7) ** 2) { hurt(e, d, 'arc', px, py); ev('cut', px, py); } } for (let i = shots.n - 1; i >= 0; i--) { const b = shots.a[i], t = clamp(((b.x - ax) * dx + (b.y - ay) * dy) / L2, 0, 1); if ((b.x - ax - dx * t) ** 2 + (b.y - ay - dy * t) ** 2 < 100) { ev('eat', b.x, b.y); shots.kill(i); } } }

function stepBolts(dt) {
  for (let i = bolts.n - 1; i >= 0; i--) {
    const b = bolts.a[i]; b.t += dt;
    if (b.k === 1) { if (!b.tg || b.tg.dead) b.tg = nearest(b.x, b.y, 420); if (b.tg && b.t > 0.12) { const a = Math.atan2(b.tg.y - b.y, b.tg.x - b.x), c = Math.atan2(b.vy, b.vx); let q = a - c; q = Math.atan2(Math.sin(q), Math.cos(q)); const n = c + clamp(q, -9 * dt, 9 * dt), v = Math.min(520, 250 + b.t * 420); b.vx = Math.cos(n) * v; b.vy = Math.sin(n) * v; } }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.k === 4) { let q = 0; if (b.x < 12 && b.vx < 0 || b.x > W - 12 && b.vx > 0) { b.vx *= -1; q = 1; } if (b.y < 12 && b.vy < 0) { b.vy *= -1; q = 1; } if (q) { b.h++; b.last = null; } if (b.h > 5) b.y = -99; }
    if (b.y < -24 || b.y > S.H + 24 || b.x < -24 || b.x > W + 24 || b.t > (b.k === 1 ? 2.4 : 4)) { bolts.kill(i); continue; }
    let gone = false;
    for (const e of E) {
      if (e.dead || e === b.last || e.y < -20) continue; const dx = b.x - e.x, dy = b.y - e.y, rr = e.r * 0.92 + b.r; if (dx * dx + dy * dy > rr * rr) continue;
      const ok = hurt(e, b.d, b.k === 0 ? 'bolt' : 'dart', b.x, b.y); ev(b.k === 4 ? 'cut' : 'hit', b.x, b.y, b.k); if (b.fz) chill(e, 1.2); if (P('mirror') && b.k === 2) chill(e, 1);
      if (b.k === 4) { b.last = e; b.h += 0.5; const a = Math.atan2(dy, dx); b.vx = Math.cos(a) * 620; b.vy = Math.sin(a) * 620; break; }
      if (ok && b.pierce > 0) { b.pierce--; b.last = e; continue; } gone = true; break;
    }
    if (!gone && b.k === 0) for (const o of T) if (o.k === 'brick' && o.born > 0.4 && !o.dead && Math.abs(b.x - o.x) < o.w && Math.abs(b.y - o.y) < o.h + 4) { gone = true; o.bh--; o.hitT = Math.max(o.hitT, 0.3); if (o.bh <= 0) { o.hp--; o.bh = 5; if (o.hp <= 0) breakBrick(o); } ev('tink', b.x, b.y); break; }
    if (gone) { b.fz = 0; bolts.kill(i); }
  }
}
function stepShots(dt) {
  const inv = ship.inv > 0 || S.phase === 'warp';
  for (let i = shots.n - 1; i >= 0; i--) {
    const b = shots.a[i]; b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y > S.H + 20 || b.y < -40 || b.x < -30 || b.x > W + 30 || b.t > 12) { shots.kill(i); continue; }
    const dx = b.x - ship.x, dy = b.y - ship.y, d2 = dx * dx + dy * dy;
    if (!inv && d2 < (b.r + ship.r) ** 2) { shots.kill(i); wound(); return; }
    if (d2 < 26 * 26 && !b.gz) { b.gz = 1; ev('graze', b.x, b.y); S.nova = Math.min(1, S.nova + 0.006); } else if (d2 > 900) b.gz = 0;
  }
}
function wound() {
  if (ship.inv > 0 || S.god) return;
  if (S.shield > 0) { S.shield--; S.shieldT = Math.max(S.shieldT, 6); ship.inv = 0.9; ev('ward', ship.x, ship.y); blast(ship.x, ship.y, 130, 30 * lvl(), P('mirror') || P('frost') ? 'frost' : 'bell'); return; }
  if (!S.tut || S.hearts > 2) S.hearts--; S.hits = (S.hits || 0) + 1; ship.inv = 1.8; ev('hurt', ship.x, ship.y, S.hearts); S.shake = 12; S.freeze = 0.1; S.slow = 0.6; S.slowK = 0.4; eatShots(ship.x, ship.y, 170);
  if (S.hearts <= 0) {
    if (wonder('phoenix') && !S.spent.phoenix) { S.spent.phoenix = 1; S.hearts = 3; ship.inv = 3; ev('phoenix', ship.x, ship.y); blast(ship.x, ship.y, 420, 120 * lvl(), 'fire'); return; }
    S.phase = 'over'; S.pt = 0; S.slow = 9; S.slowK = 0.25; ev('death', ship.x, ship.y);
  }
}
S.wound = wound;
// ---------------------------------------------------------------- enemies
function stepEnemies(dt) {
  for (const F of forms) { F.t += dt; F.n = 0; }
  for (const e of E) if (e.form && !e.dead) e.form.n++;
  for (let i = forms.length - 1; i >= 0; i--) if (!forms[i].n) forms.splice(i, 1);
  const hunt = S.phase === 'wave' && S.pt > 20;
  for (let i = E.length - 1; i >= 0; i--) {
    const e = E[i]; if (e.dead) { E.splice(i, 1); continue; }
    e.fl = Math.max(0, e.fl - dt * 6); e.kx *= Math.exp(-dt * 12); e.ky *= Math.exp(-dt * 12); e.hitCd -= dt; e.hc2 = (e.hc2 || 0) - dt;
    e.ox *= Math.exp(-dt * 2.2); e.oy *= Math.exp(-dt * 2.2);
    if (e.burn > 0) e.burn -= dt;
    if (e.frz > 0) { e.frz -= dt; if (e.frz <= 0) e.wind = 0; if (!e.boss) { e.y += dt * 6; continue; } }
    e.t += dt; const lx = e.x;
    if (e.boss) { LS.bossStep(S, e, dt); e.x += e.ox * 0.0; }
    else if (e.free) {
      if (e.ai === 'thief') stepThief(e, dt);
      else { e.x = damp(e.x, e.home.x + Math.sin(e.t * 0.9) * 26 + e.ox, 1.6, dt); e.y = damp(e.y, e.home.y + Math.sin(e.t * 1.3) * 10 + e.oy, 1.6, dt); if (e.pod) { e.home.y += dt * 3; if (e.t > 40) e.home.y = -80; } }
    } else if (e.st === 0) {
      if (e.delay > 0) { e.delay -= dt; e.y = -70; continue; }
      slot(e.form, e.idx); const tx = tmp.x, ty = tmp.y;
      if (e.en < 1) { e.en = Math.min(1, e.en + dt / 1.05); const k = smooth(e.en), cx = W - e.sx * 0.5 - 60, cy = 330, a = 1 - k; e.x = a * a * e.sx + 2 * a * k * cx + k * k * tx; e.y = a * a * e.sy + 2 * a * k * cy + k * k * ty; }
      else { e.x = tx + e.ox; e.y = ty + e.oy; }
      if (e.en >= 1) {
        const dv = e.ai === 'diver' ? 0.16 : e.ai === 'elite' ? 0.05 : 0.0;
        if ((R() < (dv + (hunt && !e.big ? 0.22 : 0)) * dt * (1 + S.realm * 0.08)) && S.t > 9) { e.st = 1; e.stT = 0; e.wind = 0; ev('windup', e.x, e.y); }
      }
    } else if (e.st === 1) { e.stT += dt; e.wind = Math.min(1, e.stT / 0.42); slot(e.form, e.idx); e.x = damp(e.x, tmp.x, 6, dt); e.y -= dt * 26; if (e.stT > 0.45) { e.st = 2; e.wind = 0; e.vx = (ship.x - e.x) * 0.5; e.vy = 60; e.cur = R() < 0.5 ? -1 : 1; ev('dive', e.x, e.y); } }
    else if (e.st === 2) { e.vy = Math.min(e.vy + 420 * dt, 300 + S.realm * 10); if (e.y < ship.y - 150) e.vx += clamp((ship.x - e.x) * 2.4, -330, 330) * dt; e.vx = clamp(e.vx, -190, 190); e.x += (e.vx + Math.cos(e.t * 4) * 50 * e.cur) * dt; e.y += e.vy * dt; e.x = clamp(e.x, 14, W - 14); if (e.y > S.H + 50) { e.st = 0; e.en = 0; e.sx = e.x; e.sy = -60; e.y = -60; } }
    e.face = e.x > lx + 0.15 ? -1 : e.x < lx - 0.15 ? 1 : e.face;
    // elites and gunners have their own rhythm
    if (e.en >= 1 && !e.boss && !e.pod) {
      if (e.big) { e.fcd -= dt; e.wind = e.fcd < 0.5 ? 1 - e.fcd / 0.5 : 0; if (e.fcd <= 0) { e.wind = 0; const k = (e.seq = (e.seq || 0) + 1) % 3; if (k === 1) fan(e.x, e.y + 14, 3 + Math.min(4, S.realm >> 1), 0.8, 135); else if (k === 2) ringShot(e.x, e.y, 8 + S.realm, 100, R()); else fan(e.x, e.y + 14, 2, 0.3, 165); e.fcd = 2.6 - S.realm * 0.09; } }
      else if (e.ai === 'gunner' && e.st === 0) { e.fcd -= dt; e.wind = e.fcd < 0.4 ? 1 - e.fcd / 0.4 : 0; if (e.fcd <= 0) { e.wind = 0; if (shots.n < S.D.cap) fan(e.x, e.y + 10, 3, 0.5, 140); e.fcd = rnd(2.8, 4.2); } }
      if (e.ai === 'linker' && e.links) { for (const q of e.links) if (q.dead) { relink(); break; } }
    }
    // touching the hull hurts
    if (ship.inv <= 0 && !e.pod && Math.hypot(e.x - ship.x, e.y - ship.y) < e.r * 0.62 + 9) { wound(); if (!e.boss && !e.big) hurt(e, 60 * lvl(), 'blast', e.x, e.y); }
  }
  // the volley: one clock for the rank and file, so fire is a budget and never a wall
  if (S.phase === 'wave' && S.t > (S.realm === 0 && S.wave <= 0 ? 12 : 1)) {
    S.fireCd -= dt;
    if (S.fireCd <= 0) { S.fireCd = S.D.fire * (S.realm ? 0.5 : 0.8) / S.ease * rnd(0.7, 1.25) / (1 + S.loop * 0.4); if (shots.n < S.D.cap * 1.5) { const c = E.filter(e => !e.dead && e.en >= 1 && !e.big && !e.pod && e.st === 0 && e.frz <= 0 && e.ai !== 'gunner' && e.y < S.H * 0.55); if (c.length) { const e = pick(c); e.wind = 1; const a = S.realm < 1 ? Math.PI / 2 : lerp(Math.PI / 2, aim(e.x, e.y), Math.min(1, 0.45 + S.realm * 0.1)); shot(e.x, e.y + 12, a, 118 + S.realm * 9); const v = 112 + S.realm * 8, q = R(); if (S.realm > 1 && q < 0.2 + S.realm * 0.05) { shot(e.x, e.y + 12, a + 0.2, v); if (S.realm > 3) shot(e.x, e.y + 12, a - 0.2, v); } if (S.realm > 4 && c.length > 5 && q > 0.7) { const e2 = pick(c); shot(e2.x, e2.y + 12, aim(e2.x, e2.y), v + 20, 1); ev('efire', e2.x, e2.y + 10, 1); } ev('efire', e.x, e.y + 10, 1); setTimeoutWind(e); } } }
  }
}
const setTimeoutWind = e => { e.wind = 0; e.kick = 1; };
function stepThief(e, dt) {
  e.en = Math.min(1, e.en + dt); let m = null, bd = 1e9; if (e.loot < 6 && e.t < 14) for (let i = 0; i < motes.n; i++) { const q = motes.a[i]; if (q.k || q.y < 60) continue; const d = Math.hypot(q.x - e.x, q.y - e.y); if (d < bd) { bd = d; m = q; q.i = i; } }
  const flee = e.loot >= 6 || e.t > 23; const tx = flee ? (e.x < W / 2 ? -120 : W + 120) : m ? m.x : e.home.x + Math.sin(e.t * 1.4) * 80, ty = flee ? 60 : m ? m.y : e.home.y; const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1, v = flee ? 150 : m ? 210 : 130;
  e.vx = damp(e.vx, dx / d * v, 4, dt); e.vy = damp(e.vy, dy / d * v, 4, dt); e.x += e.vx * dt + e.ox * dt; e.y = Math.min(e.y + e.vy * dt, S.H * 0.72);
  if (m && bd < 24) { motes.kill(m.i); e.loot++; ev('steal', e.x, e.y, e.loot); }
  if (flee && (e.x < -40 || e.x > W + 40)) { e.dead = 1; ev('escaped', clamp(e.x, 10, W - 10), e.y); }
}
function stepMotes(dt) {
  const all = wonder('lodestone') || S.phase === 'relight' || S.phase === 'bossDie' || S.phase === 'warp', rad = all ? 2000 : 150;
  for (let i = motes.n - 1; i >= 0; i--) {
    const m = motes.a[i]; m.t += dt; const dx = ship.x - m.x, dy = ship.y - m.y, d = Math.hypot(dx, dy) || 1;
    if (m.t > 0.3 && (d < rad || m.on || m.t > 2.4)) { m.on = 1; const v = Math.min(900, 240 + m.t * 420); m.vx = damp(m.vx, dx / d * v, 9, dt); m.vy = damp(m.vy, dy / d * v, 9, dt); } else { m.vx *= Math.exp(-dt * 2.4); m.vy = damp(m.vy, m.k ? 60 : 88, 2.4, dt); }
    m.x = clamp(m.x + m.vx * dt, 5, W - 5); m.y += m.vy * dt;
    if (d < 22) { if (m.k) { S.hearts = Math.min(S.maxH, S.hearts + 1); ev('heal', ship.x, ship.y); } else { gain(m.v); ev('mote', ship.x, ship.y - 10, S.xp / S.need(S.level)); } motes.kill(i); continue; }
    if (m.y > S.H + 20) motes.kill(i);
  }
}
function stepFires(dt) {
  for (let i = fires.n - 1; i >= 0; i--) { const f = fires.a[i]; f.t += dt; f.tick -= dt; if (f.t > f.life) { fires.kill(i); continue; } if (f.tick <= 0) { f.tick = 0.2; for (const e of E) if (!e.dead && Math.abs(e.x - f.x) < f.r + e.r && Math.abs(e.y - f.y) < f.r + e.r) { hurt(e, f.d, 'fire', e.x, e.y); e.burn = 0.5; } } }
  for (let i = falls.n - 1; i >= 0; i--) { const f = falls.a[i]; f.t += dt; if (f.t >= 0.42) { ev(f.big ? 'bigboom' : 'boom', f.x, f.y, f.r, 1); if (f.big) S.shake = Math.max(S.shake, 9); for (const e of E) if (!e.dead && Math.hypot(e.x - f.x, e.y - f.y) < f.r + e.r * 0.6) hurt(e, f.d, 'blast', f.x, f.y); eatShots(f.x, f.y, f.r); falls.kill(i); } }
  for (let i = lanes.length - 1; i >= 0; i--) { const l = lanes[i]; const was = l.t < l.warn; l.t += dt; if (was && l.t >= l.warn) { ev('laneon', l.x, 0, l.w); S.shake = Math.max(S.shake, 4); } if (l.t > l.warn && l.t < l.warn + l.hold && Math.abs(ship.x - l.x) < l.w / 2 + 3) wound(); if (l.t > l.warn + l.hold + 0.25) lanes.splice(i, 1); }
}
// ---------------------------------------------------------------- bosses: start and fall
function startBoss() {
  S.phase = 'boss'; S.pt = 0; const n = S.realm; const e = spawn(9, 'boss', null); e.cell = 0; e.boss = 1; e.big = true; e.r = 74; e.en = 1; e.free = 1; e.x = W / 2; e.y = -140;
  e.hp = e.max = [12000, 35000, 29000, 53000, 74000, 58000, 104000, 185000, 250000][n] * Math.pow(9, S.loop) * S.ease; e.ph = 0; e.cyc = 0; e.p = 0; e.mode = 'in'; e.mt = 0; e.open = 1; e.stun = 0; e.lit = 0;
  S.boss = e; S.bossT = 0; S.saved = snapshot(); S.saved.boss = 1; // fall here, rise here
  for (const t of T) t.gone = 1; ev('bossin', 0, 0, n);
}
function bossDown(e) {
  e.hp = 0; e.dying = 1; if (S.phase === 'bossDie') return; S.phase = 'bossDie'; S.pt = 0; S.slow = 1.2; S.slowK = 0.22; S.freeze = 0.16; S.shake = 14; while (shots.n) { ev('eat', shots.a[0].x, shots.a[0].y); shots.kill(0); } lanes.length = 0; S.swallowed = 0; S.wind = 0; S.dark = 0;
  for (const q of E) if (q !== e) { q.dead = 1; ev('kill', q.x, q.y, q.r, 0, 0); } for (const t of T) t.gone = 1; for (let i = stars.length - 1; i > 0; i--) if (stars[i].fake) stars.splice(i, 1);
  S.score += 2000 * (S.realm + 1) * (1 + S.loop) * Math.max(1, S.rally >> 2); ev('bossdown', e.x, e.y, S.realm); (S.times = S.times || []).push(S.bossT);
}
// ---------------------------------------------------------------- cards
function pairOf(k) { const o = []; for (const f in LS.FUSIONS) { const [a, b] = LS.FUSIONS[f].of; if (a === k) o.push([b, f]); if (b === k) o.push([a, f]); } return o; }
S.pairOf = pairOf;
function dealLevel() {
  const own = Object.keys(S.pw), out = [], used = new Set(); const slots = 5 - own.length;
  const add = (type, key, rank) => { if (out.length < 3 && !used.has(key)) { used.add(key); out.push({ type, key, rank }); } };
  for (const f in LS.FUSIONS) { const [a, b] = LS.FUSIONS[f].of; if (P(a) >= 2 && P(b) >= 2) add('fusion', f, 1); }
  const eaten = new Set(own.filter(k => LS.FUSIONS[k]).flatMap(k => LS.FUSIONS[k].of));
  const cand = [];
  for (const k in LS.POWERS) {
    const r = P(k); if (r >= 3 || eaten.has(k) && !r) continue; if (!r && slots <= 0) continue;
    let w = r ? 1.7 : 1.0; const mates = pairOf(k).filter(([m]) => P(m) > 0);
    if (r === 1) w += 1.4; if (!r && mates.length) w += 2.6; if (r === 1 && mates.length) w += 2.4; if (r === 2) w = mates.some(([m]) => P(m) >= 2) ? 0.2 : 0.8; if (!r && slots === 1 && !mates.length) w *= 0.3;
    cand.push([w, 'power', k, r + 1]);
  }
  for (const k of own) if (LS.FUSIONS[k] && P(k) < 3) cand.push([1.9, 'fusion+', k, P(k) + 1]);
  while (out.length < 3 && cand.length) { let s = 0; for (const c of cand) s += c[0]; let q = R() * s, i = 0; while (i < cand.length - 1 && (q -= cand[i][0]) > 0) i++; const [, t, k, r] = cand.splice(i, 1)[0]; add(t, k, r); }
  if (out.length < 3 && S.hearts < S.maxH) add('heal', 'heal', 0);
  if (out.length < 3) add('heart', 'heart', 0);
  if (out.length < 3) add('shine', 'shine', 0);
  return out;
}
function deal(kind) {
  if (kind === 'wonder') { const pool = Object.keys(LS.WONDERS).filter(k => !S.wn[k]); const o = []; while (o.length < 3 && pool.length) o.push({ type: 'wonder', key: pool.splice((R() * pool.length) | 0, 1)[0], rank: 1 }); if (!o.length) { S.owed++; return; } S.cards = o; }
  else S.cards = dealLevel();
  S.cardKind = kind; S.cardAt = S.play; ev('cards', ship.x, ship.y, kind === 'wonder' ? 1 : 0);
}
S.choose = i => {
  const c = S.cards && S.cards[i]; if (!c) return null;
  S.cards = null;
  if (c.type === 'power' || c.type === 'fusion+') S.pw[c.key] = c.rank;
  else if (c.type === 'fusion') { for (const k of LS.FUSIONS[c.key].of) delete S.pw[k]; S.pw[c.key] = 1; S.fused++; ev('fuse', ship.x, ship.y, S.fused); for (let j = stars.length - 1; j > 0; j--) if (stars[j].life > 1e6) stars.splice(j, 1); }
  else if (c.type === 'wonder') { S.wn[c.key] = 1; }
  else if (c.type === 'heal') S.hearts = Math.min(S.maxH, S.hearts + 2);
  else if (c.type === 'heart') { S.maxH = Math.min(8, S.maxH + 1); S.hearts = Math.min(S.maxH, S.hearts + 1); }
  else if (c.type === 'shine') S.level += 2;
  S.ramp = 0; ship.inv = Math.max(ship.inv, 1.1);
  ev('took', ship.x, ship.y, c.type === 'fusion' ? 1 : 0);
  if (S.phase === 'relight') S.pt = Math.max(S.pt, 2.2);
  return c;
};
// ---------------------------------------------------------------- the clock
function step(dt) {
  S.t += dt; S.pt += dt; if (S.phase !== 'over') S.play += dt; if (S.cold > 0) S.cold -= dt; if (S.burn > 0) S.burn -= dt;
  const alive = E.reduce((n, e) => n + (e.dead || e.pod ? 0 : 1), 0);
  switch (S.phase) {
    case 'intro': if (S.pt > 1.7) nextWave(); break;
    case 'wave': {
      for (let i = 0; i < S.wq.length; i++) { const q = S.wq[i]; if (S.pt >= q.at && (!alive || alive + Math.min(q.n, 8) <= ROOM[S.realm] || S.pt > q.at + 9)) { formation(q); S.wq.splice(i, 1); break; } }
      S.light = Math.min(0.62, (S.wave + Math.min(1, S.pt / 14)) / S.D.waves.length * 0.62);
      if (!S.wq.length && (alive === 0 && S.pt > 1.2 && (S.rest += dt) > 0.9 || alive <= 2 && S.pt > 10 || S.pt > 28)) { if (S.wave + 1 >= S.D.waves.length) { if (alive === 0 || S.pt > 30) { S.phase = 'breath'; S.pt = 0; ev('breath'); for (const t of T) t.gone = 1; } } else nextWave(); }
      break; }
    case 'breath': if (S.pt > 0.5 && alive) for (const e of E) if (e.y < 0 || S.pt > 6) e.dead = 1; if (S.pt > 3.2) startBoss(); break;
    case 'boss': S.bossT += dt; break;
    case 'bossDie': { const b = S.boss; if (b) { b.fl = 0.5 + 0.5 * Math.sin(S.pt * 60); b.x += Math.sin(S.pt * 70) * 1.2; if (R() < dt * 16) ev('boom', b.x + rnd(-70, 70), b.y + rnd(-60, 60), 34, 0); }
      if (S.pt > 1.7) { if (b) { ev('bossburst', b.x, b.y, S.realm); drop(b.x, b.y, 26); if (S.hearts < S.maxH) heart(b.x, b.y); b.dead = 1; } S.boss = null; S.phase = 'relight'; S.pt = 0; S.dealt = 0; S.shake = 18; S.slow = 0.5; S.slowK = 0.35; } break; }
    case 'relight': S.light = Math.min(1, 0.62 + S.pt * 0.45); if (S.pt > 2.0 && !S.dealt) { S.dealt = 1; if (S.realm < 8 || S.loop) deal('wonder'); } if (S.pt > 3.2 && S.dealt) { if (S.realm >= 8) { S.phase = 'win'; S.pt = 0; ev('win'); } else { S.phase = 'warp'; S.pt = 0; ev('warp'); } } break;
    case 'warp': if (S.pt > 2.3) { S.realm++; enterRealm(); } break;
    case 'over': if (S.pt > 0.55 && S.mode === 'play') { S.mode = 'over'; } break;
    case 'win': if (S.pt > 2.5 && S.mode === 'play') S.mode = 'win'; break;
  }
  S.wind = S.D.toy === 'bubble' && S.phase === 'wave' ? Math.sin(S.t * 0.45) * 330 : S.phase === 'boss' ? S.wind : 0;
  stepShip(dt); stepNova(dt);
  if (S.phase !== 'over') for (let i = 0; i < stars.length; i++) if (!(S.novaT > 0 && !S.novaHit && i === 0) && !stepStar(stars[i], dt)) { stars.splice(i, 1); i--; }
  stepToys(dt); stepEnemies(dt); stepBolts(dt); stepShots(dt); stepMotes(dt); stepFires(dt);
  // where the star will come down
  const s = stars[0]; S.landing = !s.held && s.back <= 0 && s.vy > 40 && !s.lodge && !S.swallowed ? Math.min(1, S.landing + dt * 5) : Math.max(0, S.landing - dt * 8);
  S.owed && !S.tut && !S.cards && S.play - S.cardAt > GAP() && S.novaT <= 0 && S.t - S.lastStrike > 0.12 && S.phase !== 'over' && S.phase !== 'bossDie' && S.phase !== 'warp' && S.phase !== 'win' && !(S.phase === 'relight' && !S.dealt) && (S.owed--, deal('level'));
}
S.nextDawn = () => { S.loop++; S.realm = 0; S.mode = 'play'; S.hearts = S.maxH; S.ramp = 0; enterRealm(); };
S.retry = () => { const c = S.saved; c.tries = (c.tries || 0) + 1; c.falls = (c.falls || 0) + 1; c.score = Math.round(c.score * 0.8); c.hearts = c.maxH; start({ save: c }); };
// rdt: real seconds. Returns the sim seconds that passed.
S.update = rdt => {
  if (S.cards) LS.input.wait = 0; if (S.mode !== 'play' || S.cards) return 0;
  rdt = Math.min(rdt, 0.05); S.rt += rdt; S.shake *= Math.exp(-rdt * 9);
  if (S.freeze > 0) { S.freeze -= rdt; return 0; }
  let k = 1; if (S.slow > 0) { S.slow -= rdt; k = S.slowK; }
  S.ramp = Math.min(1, (S.ramp === undefined ? 1 : S.ramp) + rdt * 1.8); k *= 0.15 + 0.85 * S.ramp;
  const I = LS.input, calm = I.touch && !S.tut && !I.down && !I.fly && !(I.wait > 0) && !S.auto && S.phase !== 'over' && S.phase !== 'warp' && S.phase !== 'relight' && S.phase !== 'bossDie' && S.phase !== 'intro' && S.phase !== 'win';
  if (I.wait > 0) I.wait -= rdt;
  S.calm = damp(S.calm || 0, calm ? 1 : 0, calm ? 9 : 16, rdt); k *= 1 - 0.95 * S.calm;
  S.ts = k; const dt = rdt * k, n = Math.max(1, Math.ceil(dt / 0.0105)); for (let i = 0; i < n && S.mode === 'play' && !S.cards; i++) step(dt / n);
  return dt;
};
// ---------------------------------------------------------------- a bot for balance runs and the title screen
LS.bot = (skill = 0.7) => {
  const st = { ex: 0, t: 0, s: 0 };
  return dt => {
    const I = LS.input, s = stars[0]; I.down = true; I.moved = true; st.t -= dt; if (st.t <= 0) { st.t = 0.5; st.ex = (Math.random() - 0.5) * 60 * (1.25 - skill); st.s = Math.random() < skill * 0.5 ? 1 : 0; }
    let tx = ship.x, ty = S.H - 150; const fall = s.vy > 0 && !s.held && s.back <= 0 && !S.swallowed;
    if (fall && s.y > S.H * 0.25) { tx = s.x + s.vx * 0.12 + st.ex; if (st.s && ship.y - s.y < 150 && ship.y - s.y > 0) ty = s.y - 60; } else { const b = E.find(e => !e.dead && !e.pod); if (b) tx = lerp(ship.x, b.x, 0.04) + st.ex * 0.05; else tx = lerp(ship.x, W / 2, 0.03); }
    let ax = 0, ay = 0; for (let i = 0; i < shots.n; i++) { const b = shots.a[i], dx = ship.x - b.x - b.vx * 0.22, dy = ship.y - b.y - b.vy * 0.22, d = Math.hypot(dx, dy); if (d < 74) { ax += (dx || 1) / (d + 1) * (74 - d) * 2.2 * skill; ay += dy / (d + 1) * (74 - d) * 0.8 * skill; } }
    for (const l of lanes) if (Math.abs(l.x - ship.x) < l.w / 2 + 24) ax += (ship.x >= l.x ? 1 : -1) * 90 * skill; for (const e of E) if (!e.pod && Math.hypot(e.x - ship.x, e.y - ship.y) < e.r + 60) ax += (ship.x > e.x ? 1 : -1) * 70 * skill;
    tx += ax; ty += ay; const sp = (500 + skill * 700) * dt, dx = clamp(tx, 24, W - 24) - I.x, dy = clamp(ty, S.H * 0.5, S.H - 40) - I.y, d = Math.hypot(dx, dy) || 1, q = Math.min(1, sp / d); I.x += dx * q; I.y += dy * q; if (S.nova >= 1 && (S.phase === 'boss' ? S.bossT > 4 : E.length > 9)) nova();
  };
};
LS.botPick = c => { let b = 0, bv = -1; c.forEach((q, i) => { let v = q.type === 'fusion' ? 9 : q.type === 'wonder' ? Math.random() : q.type === 'fusion+' ? 3 : 1; if (q.type === 'power') { if (q.rank === 2) v = 4; if (pairOf(q.key).some(([m]) => S.pw[m])) v += 2; } v += Math.random(); if (v > bv) { bv = v; b = i; } }); return b; };
})();
