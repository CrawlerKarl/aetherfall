'use strict';
// LAST STAR view: turns simulation state and events into light. Reads S, never writes the rules.
(() => {
// Pink means danger: every hostile shot is pink-red, and nothing of the player's ever is.
const { TAU, clamp, lerp, damp, smooth, EL } = LS, S = LS.S, G = LS.G, W = 412;
const V = LS.V = { t: 0, hurt: 0, flash: 0, flashC: [1, 1, 1], ca: 0, light: 0, dark: 0, warp: 0, rallyPop: 0, hudA: 0, safeT: 0, safeB: 0, sat: 1, novaPop: 0, xp: 0, bossHp: 1, bossLag: 1, reduce: false, zoom: 1.06, hint: 0, load: 0 };
const room = (least = 0.35) => 1 - (1 - least) * V.load; // the fuller the sky, the quieter each new effect. The star, the ship and hostile fire never fade
// THREE VOICES. Loud: the star, the ship, hostile fire and the few events that change your plan. Middle: batting the star.
// Quiet: every other hit, kill and power. `Q` is the voice of the event being drawn; quiet ones get no ripple, no small ring.
const LOUD = new Set(['hurt', 'ward', 'heal', 'shieldup', 'phoenix', 'death', 'level', 'took', 'fuse', 'novain', 'nova', 'windup', 'laneon', 'phase', 'stun', 'swallow', 'spit', 'fake', 'mimic', 'rival', 'maw', 'gust', 'bossgo', 'bossdown', 'bossburst', 'win', 'return', 'drop']);
const MIDDLE = new Set(['strike', 'smash', 'heat', 'tramp', 'ring', 'volley', 'clash', 'bigboom', 'crack', 'portal']); let Q = 1;
const gp = (...a) => { if (Q === 1 || Math.random() < Q) G.p(...a); }, gd = (x, y, r, c, k) => { if (Q > 0.5) G.dye(x, y, r, c, k * Q); };
const WHITE = [1, 1, 1], HOT = [1, 0.86, 0.62], FOE = [1.0, 0.16, 0.46], FOE2 = [1.0, 0.2, 0.32], GATE = [0.42, 0.62, 1], GOLD = [1, 0.76, 0.32], BLACK = [0, 0, 0], ICE = [0.5, 0.86, 1];
const rn = Math.random, fx = (...a) => G.fx(...a);
const rings = new LS.Pool(48, () => ({ x: 0, y: 0, r0: 0, r1: 0, t: 0, L: 1, c: WHITE, a: 1, w: 0.1, k: 1 }));
const arcs = new LS.Pool(60, () => ({ x: 0, y: 0, x2: 0, y2: 0, t: 0, L: 0.2, c: WHITE, w: 5, seed: 0, k: 0 }));
const lights = new LS.Pool(6, () => ({ x: 0, y: 0, r: 0, t: 0, L: 1, c: WHITE, i: 1 }));
const waves = new LS.Pool(6, () => ({ x: 0, y: 0, r: 0, v: 0, t: 0, L: 1, a: 1 }));
const pops = new LS.Pool(14, () => ({ x: 0, y: 0, t: 0, n: 0, c: WHITE, s: 1, pre: '' }));
const trail = Array.from({ length: 26 }, () => ({ x: 0, y: 0, a: 0 })); let trailT = 0;
const ring = (x, y, r0, r1, L, c, a = 1, w = 0.12, k = 1) => { if (Q < 0.5 && r1 < 70) return; const o = rings.add(); if (!o) return; o.x = x; o.y = y; o.r0 = r0; o.r1 = r1; o.t = 0; o.L = L; o.c = c; o.a = a * 0.8 * room() * Q; o.w = w; o.k = k; };
const arc = (x, y, x2, y2, c, L = 0.2, w = 5, k = 0) => { const o = arcs.add(); if (!o) return; o.x = x; o.y = y; o.x2 = x2; o.y2 = y2; o.t = 0; o.L = L; o.c = c; o.w = w; o.seed = rn() * 99; o.k = k; };
const light = (x, y, r, L, c, i) => { i *= Q; let o = lights.add(); if (!o) { o = lights.a[0]; for (let j = 1; j < lights.n; j++) if (lights.a[j].i * (1 - lights.a[j].t / lights.a[j].L) < o.i * (1 - o.t / o.L)) o = lights.a[j]; } o.x = x; o.y = y; o.r = r; o.t = 0; o.L = L; o.c = c; o.i = i; };
const wave = (x, y, v, L, a) => { if (Q < 1 && a < 0.85) return; const o = waves.add(); if (!o || V.reduce && a > 0.5) { if (o) o.L = 0.01; return; } o.x = x; o.y = y; o.r = 8; o.v = v; o.t = 0; o.L = L; o.a = a; };
const burst = (x, y, n, sp, c, size, life, br = 1.4, kind = 0, grav = 0, drag = 3) => { n = Math.ceil(n * (G.q > 1 ? 0.35 : G.q ? 0.5 : 0.62) * room(0.3) * Q); if (kind === 1) { br *= 0.75; life *= 0.8; } for (let i = 0; i < n; i++) { const a = rn() * TAU, v = sp * (0.25 + rn() * 0.9); G.p(x, y, Math.cos(a) * v, Math.sin(a) * v, life * (0.5 + rn() * 0.7), size * (0.6 + rn() * 0.8), c, br, drag, grav, 0.014, kind); } };
const pop = (x, y, n, c, s = 1, pre = '+') => { for (let i = 0; i < pops.n; i++) { const p = pops.a[i]; if (p.pre === pre && p.t < 0.35 && Math.hypot(p.x - x, p.y - y) < 60) { p.n += n; p.t = 0; return; } } const o = pops.add(); if (o) { o.x = x; o.y = y; o.t = 0; o.n = n; o.c = c; o.s = s; o.pre = pre; } };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const ASH = [0.5, 0.6, 0.78], heatC = () => S.cold > 0 ? ASH : LS.HEAT[S.heat]; // a dropped star is cold ash until its light returns
let D = LS.REALMS[0]; let killLight = 0;

// ---------------------------------------------------------------- events
const ON = {
  strike(e) { const c = heatC(); ring(e.x, e.y + 10, 14, 58 + S.heat * 5, 0.28, c, 1.2, 0.16); burst(e.x, e.y + 12, 12 + S.heat * 3, 330, c, 3, 0.4, 1.8); light(e.x, e.y, 150, 0.22, c, 0.7); G.vel(e.x, e.y, 60, e.c * 0.35, -520, 90); gd(e.x, e.y, 42, c, 0.3); V.rallyPop = 1; },
  smash(e) { const c = heatC(); ring(e.x, e.y + 10, 20, 130, 0.4, c, 1.1, 0.1); for (let i = 0; i < 22; i++) { const a = -Math.PI / 2 + (rn() - 0.5) * 2.4, v = 260 + rn() * 620; gp(e.x, e.y, Math.cos(a) * v, Math.sin(a) * v, 0.3 + rn() * 0.3, 3, c, 1.7, 2.6, 0, 0.02); } wave(e.x, e.y, 720, 0.55, 0.9); light(e.x, e.y, 260, 0.35, c, 1.4); G.vel(e.x, e.y - 20, 95, e.c * 0.4, -900, 260); gd(e.x, e.y, 75, c, 0.5); V.rallyPop = 1.6; V.ca = Math.max(V.ca, 0.8); },
  strike2(e) { ring(e.x, e.y, 6, 26, 0.2, HOT, 0.8, 0.2); },
  heat(e) { const c = LS.HEAT[e.a]; ring(e.x, e.y, 20, 220, 0.6, c, 1.2, 0.08); wave(e.x, e.y, 560, 0.7, 0.8); burst(e.x, e.y, 34, 560, c, 3, 0.6, 1.5); light(e.x, e.y, 300, 0.5, c, 1); gd(e.x, e.y, 110, c, 0.5); G.vel(e.x, e.y, 130, 0, 0, 420); },
  ten(e) { V.rallyPop = 2; },
  drop(e) { ring(clamp(e.x, 10, W - 10), S.H, 20, 190, 0.7, ASH, 1.5, 0.1); burst(clamp(e.x, 10, W - 10), S.H - 4, 18, 300, ASH, 3, 0.6, 1.4, 0, 300); G.vel(e.x, S.H - 10, 70, 0, -260, 60); V.sat = 0.2; },
  tramp(e) { ring(e.x, S.H - 6, 20, 140, 0.4, [0.4, 1, 0.8], 1.4, 0.12); burst(e.x, S.H - 6, 18, 420, [0.4, 1, 0.8], 3, 0.5, 2); },
  wall(e) { burst(e.x, e.y, 5, 210, heatC(), 2.6, 0.3, 1.5); G.vel(e.x, e.y, 46, e.x < 9 ? 260 : e.x > W - 9 ? -260 : 0, e.y < 9 ? 260 : 0, 60); ring(e.x, e.y, 4, 34, 0.22, heatC(), 0.8, 0.2); },
  starhit(e) { const c = heatC(), m = e.a; burst(e.x, e.y, m ? 14 : 6, 380, c, 3, 0.35, 2.2); if (m) { ring(e.x, e.y, 8, 46 + e.c, 0.22, HOT, 1.1, 0.2); light(e.x, e.y, 170, 0.2, c, 1.5); G.vel(e.x, e.y, 60, 0, 0, 260); } },
  drill(e) { for (let i = 0; i < 7; i++) { const a = rn() * TAU, v = 260 + rn() * 420; gp(e.x, e.y, Math.cos(a) * v, Math.sin(a) * v, 0.28, 3.2, HOT, 2.6, 2, 500, 0.02); } ring(e.x, e.y, 10, 52, 0.18, heatC(), 1.2, 0.2); light(e.x, e.y, 210, 0.12, heatC(), 2); V.ca = Math.max(V.ca, 0.35); gd(e.x, e.y, 34, heatC(), 0.35); },
  kick(e) { ring(e.x, e.y, 10, 70, 0.3, heatC(), 1, 0.14); G.vel(e.x, e.y, 80, 0, 200, 260); },
  bounce(e) { burst(e.x, e.y, 6, 260, HOT, 2.6, 0.25, 1.8); },
  hit(e) { const c = e.a === 1 ? EL.grove : e.a === 2 ? ICE : e.a === 3 ? EL.ember : e.a === 5 ? EL.grove : LS.shipC; for (let i = 0; i < 2; i++) gp(e.x, e.y, (rn() - 0.5) * 260, (rn() - 0.8) * 200, 0.2, 2.4, c, 1.5, 3); },
  tink(e) { for (let i = 0; i < 2; i++) gp(e.x, e.y, (rn() - 0.5) * 300, rn() * 160, 0.22, 2, [0.8, 0.86, 1], 1.1, 3); },
  cut(e) { burst(e.x, e.y, 3, 240, EL.steel, 2.6, 0.22, 1.6); },
  kill(e) {
    const c = e.b ? heatC() : D.glow, big = e.a > 30;
    burst(e.x, e.y, big ? 60 : 13, big ? 520 : 300, c, big ? 4 : 3, big ? 0.8 : 0.45, 2); burst(e.x, e.y, big ? 22 : 6, big ? 330 : 190, D.accent, big ? 6 : 4.2, 0.7, 0.9, 1, 260, 2); for (let i = 0; i < (big ? 9 : 2); i++) gp(e.x + (rn() - 0.5) * e.a, e.y + (rn() - 0.5) * e.a, (rn() - 0.5) * 60, -30 - rn() * 50, 0.6 + rn() * 0.4, e.a * (0.8 + rn() * 0.5), mul(c, 0.5), 0.35, 1.4, 0, 0, 2);
    ring(e.x, e.y, e.a * 0.5, e.a * (big ? 4 : 2.3), big ? 0.5 : 0.28, c, 1, 0.14); gd(e.x, e.y, e.a * 1.5, c, (big ? 0.9 : 0.26) * room()); G.vel(e.x, e.y, e.a * 2.4, 0, 0, big ? 620 : 300);
    if (big || killLight <= 0) { killLight = 0.05; light(e.x, e.y, big ? 340 : 170, big ? 0.5 : 0.25, c, big ? 2.6 : 1.3); } if (big) { wave(e.x, e.y, 520, 0.6, 1); pop(e.x, e.y, e.c, GOLD, 1.5); }
  },
  shieldbreak(e) { for (let i = 0; i < 14; i++) { const a = rn() * TAU; gp(e.x + Math.cos(a) * e.a, e.y + Math.sin(a) * e.a, Math.cos(a) * 240, Math.sin(a) * 240, 0.6, 4.5, EL.ward, 1.3, 2, 300, 0.004, 1); } ring(e.x, e.y, e.a, e.a * 2, 0.3, EL.ward, 1.2); },
  freeze(e) { for (let i = 0; i < 7; i++) gp(e.x + (rn() - 0.5) * e.a * 2, e.y + (rn() - 0.5) * e.a * 2, 0, -30, 0.7, 3.4, ICE, 1.4, 1, 40, 0, 1); ring(e.x, e.y, e.a * 1.6, e.a * 0.8, 0.25, ICE, 1); },
  arc(e) { arc(e.x, e.y, e.a, e.b, EL.storm, 0.2, 6); light(e.a, e.b, 110, 0.15, EL.storm, 1.1); },
  column(e) { arc(e.x + (rn() - 0.5) * 60, -30, e.x, e.y, EL.storm, 0.32, 15, 1); light(e.x, e.y, 260, 0.3, EL.storm, 2.4); burst(e.x, e.y, 14, 400, EL.storm, 3, 0.4, 2.2); ring(e.x, e.y, 10, 72, 0.3, EL.storm, 1.3); G.vel(e.x, e.y, 80, 0, 260, 380); gd(e.x, e.y, 60, EL.storm, 0.7); V.ca = Math.max(V.ca, 0.4); },
  blast(e) { const c = [HOT, EL.void, ICE, GOLD, EL.grove][e.b]; ring(e.x, e.y, 10, e.a, 0.38, c, 1.4, 0.12); light(e.x, e.y, e.a * 1.7, 0.35, c, 1.8); G.vel(e.x, e.y, e.a * 0.9, 0, 0, 460); gd(e.x, e.y, e.a * 0.5, c, 0.4 * room()); if (e.a > 100) wave(e.x, e.y, e.a * 2.4, 0.42, 0.4); burst(e.x, e.y, 14, e.a * 3, c, 3, 0.4, 1.8); },
  boom(e) { burst(e.x, e.y, 18, 330, EL.ember, 3.6, 0.5, 2.2); for (let i = 0; i < 4; i++) gp(e.x + (rn() - 0.5) * e.a, e.y + (rn() - 0.5) * e.a, (rn() - 0.5) * 70, -40, 0.55, e.a * 0.9, EL.ember, 0.8, 1.4, 0, 0, 2); ring(e.x, e.y, 6, e.a * 1.3, 0.3, GOLD, 1.2); light(e.x, e.y, e.a * 4, 0.3, EL.ember, 1.8); gd(e.x, e.y, e.a, EL.ember, 0.9); G.vel(e.x, e.y, e.a * 1.6, 0, 0, 420); },
  bigboom(e) { ON.boom(e); burst(e.x, e.y, 60, 700, HOT, 4.4, 0.8, 2.8); wave(e.x, e.y, 700, 0.7, 1.2); ring(e.x, e.y, 20, e.a * 1.7, 0.55, EL.ember, 1.8, 0.1); light(e.x, e.y, 520, 0.6, EL.ember, 3); V.ca = 1.2; G.vel(e.x, e.y, 190, 0, 0, 900); },
  eat(e) { gp(e.x, e.y, (rn() - 0.5) * 80, (rn() - 0.5) * 80, 0.3, 5, FOE, 1.6, 3, 0, 0); gp(e.x, e.y, 0, 0, 0.18, 13, HOT, 0.8, 1, 0, 0, 2); },
  graze(e) { for (let i = 0; i < 3; i++) gp(e.x, e.y, (rn() - 0.5) * 220, (rn() - 0.5) * 220, 0.25, 2.2, WHITE, 1.6, 3); },
  efire(e) { fx1(e.x, e.y + 8, 22, FOE, 0.14); }, espit() {},
  hurt(e) { V.hurt = 1; V.ca = 2; burst(e.x, e.y, 50, 520, [1, 0.2, 0.25], 4, 0.7, 2.4); ring(e.x, e.y, 10, 210, 0.5, [1, 0.25, 0.3], 1.8, 0.1); wave(e.x, e.y, 620, 0.6, 1.1); light(e.x, e.y, 360, 0.5, [1, 0.2, 0.2], 2.4); },
  ward(e) { ring(e.x, e.y, 20, 160, 0.45, EL.ward, 1.8, 0.1); wave(e.x, e.y, 520, 0.5, 0.8); flash(EL.ward, 0.2); burst(e.x, e.y, 30, 420, EL.ward, 3.4, 0.6, 2); },
  shieldup(e) { ring(e.x, e.y, 70, 34, 0.35, EL.ward, 1.3); }, heal(e) { for (let i = 0; i < 16; i++) gp(e.x + (rn() - 0.5) * 50, e.y + (rn() - 0.5) * 30, 0, -70 - rn() * 90, 0.8, 3.6, [1, 0.35, 0.5], 1.8, 1, 0, 0, 0, 6); ring(e.x, e.y, 50, 24, 0.4, [1, 0.35, 0.5], 1.4); },
  phoenix(e) { flash([1, 0.6, 0.2], 0.7); bossburst(e.x, e.y, EL.ember); }, death(e) { flash([1, 0.3, 0.3], 0.4); bossburst(e.x, e.y, heatC()); V.sat = 0.1; },
  mirror(e) { ring(e.x, e.y, 4, 24, 0.22, ICE, 1.4, 0.2); arc(e.x, e.y, S.ship.x, S.ship.y, ICE, 0.1, 3); }, bloom(e) { ring(e.x, e.y, 20, 80, 0.4, EL.grove, 1.2, 0.14); burst(e.x, e.y, 14, 220, EL.grove, 3.4, 0.6, 1.4, 1); },
  mote() { V.xpPop = 1; }, level(e) { ring(e.x, e.y, 14, 130, 0.5, GOLD, 1.5, 0.1); burst(e.x, e.y, 34, 380, GOLD, 3.4, 0.8, 2); light(e.x, e.y, 300, 0.5, GOLD, 2); },
  took(e) { const c = LS.lastC || GOLD; ring(e.x, e.y, 180, 20, 0.35, c, 1.2, 0.1); burst(e.x, e.y, 26, 340, c, 3.4, 0.7, 2); gd(e.x, e.y, 90, c, 0.9); }, fuse(e) { flash(WHITE, 0.5); bossburst(e.x, e.y, LS.lastC || GOLD); },
  novain(e) { ring(e.x, e.y, 520, 20, 0.7, heatC(), 1.6, 0.06); ring(e.x, e.y, 340, 10, 0.55, WHITE, 1, 0.06); for (let i = 0; i < 90; i++) { const a = rn() * TAU, r = 200 + rn() * 260; gp(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, -Math.cos(a) * r * 1.9, -Math.sin(a) * r * 1.9, 0.8, 3, heatC(), 1.6, 0.4, 0, 0.02); } V.sat = 0.35; },
  nova(e) { const c = heatC(); flash(WHITE, 0.85); bossburst(e.x, e.y, c); for (let i = 0; i < 3; i++) ring(e.x, e.y, 20, 420 + i * 120, 0.6 + i * 0.18, i % 2 ? WHITE : c, 1.8, 0.05); wave(e.x, e.y, 1100, 0.8, 2); V.ca = 2.4; },
  bell(e) { ring(e.x, e.y, 26, 150, 0.6, GOLD, 1.4, 0.05); ring(e.x, e.y, 20, 105, 0.5, D.accent, 1.2, 0.06); }, pop(e) { for (let i = 0; i < 22; i++) { const a = rn() * TAU; gp(e.x + Math.cos(a) * e.a, e.y + Math.sin(a) * e.a, Math.cos(a) * 160, Math.sin(a) * 160 - 40, 0.7, 3.4, ICE, 1.4, 2, 200); } },
  portal(e) { for (const [x, y] of [[e.x, e.y], [e.a, e.b]]) { ring(x, y, 30, 74, 0.35, GATE, 1.6, 0.14); burst(x, y, 20, 420, GATE, 3.2, 0.5, 2.2); light(x, y, 240, 0.3, GATE, 1.8); gd(x, y, 60, GATE, 0.8); } arc(e.x, e.y, e.a, e.b, GATE, 0.25, 7); },
  prism(e) { [[1, 0.3, 0.3], [0.3, 1, 0.5], [0.4, 0.5, 1]].forEach((c, i) => { ring(e.x, e.y, 10 + i * 8, 80 + i * 16, 0.4, c, 1.4, 0.1); burst(e.x, e.y, 12, 480, c, 3, 0.5, 2.2); gd(e.x + (i - 1) * 24, e.y, 50, c, 0.8); }); }, ring(e) { ring(e.x, e.y, 34, 130, 0.45, GOLD, 1.8, 0.1); burst(e.x, e.y, 30, 520, GOLD, 3.4, 0.6, 2.4); light(e.x, e.y, 300, 0.4, GOLD, 2); wave(e.x, e.y, 520, 0.5, 0.7); },
  brick(e) { burst(e.x, e.y, 9, 280, EL.ember, 3, 0.5, 2.2, 0, 500); burst(e.x, e.y, 9, 220, [0.35, 0.18, 0.13], 5, 0.8, 1, 1, 700, 1.2); light(e.x, e.y, 130, 0.2, EL.ember, 1.3); gd(e.x, e.y, 34, EL.ember, 0.6); },
  clang(e) { burst(e.x, e.y, 9, 340, HOT, 2.6, 0.3, 2.2); }, steal(e) { burst(e.x, e.y, 5, 160, GOLD, 2.4, 0.3, 1.4); }, escaped() {},
  lance(e) { arc(e.x, e.y, e.x, -40, EL.storm, 0.26, e.a * 1.5, 2); light(e.x, e.y - 200, 260, 0.25, EL.storm, 1.6); burst(e.x, e.y, 10, 300, EL.storm, 3, 0.3, 2); for (let y = e.y; y > 0; y -= 90) G.vel(e.x, y, 50, 0, -500, 30); }, glacier() {},
  breath(e) { for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (rn() - 0.5) * 0.62, v = e.a * (2.6 + rn() * 1.2); gp(e.x + (rn() - 0.5) * 8, e.y, Math.cos(a) * v + e.b * 0.12, Math.sin(a) * v, 0.38 + rn() * 0.14, 15 + rn() * 15, i % 3 ? EL.ember : GOLD, 0.62, 1.4, -120, 0, 2); } gp(e.x, e.y, (rn() - 0.5) * 240, -700 - rn() * 300, 0.4, 3, GOLD, 2.4, 1.5); gd(e.x, e.y - 90, 46, EL.ember, 0.16); G.vel(e.x, e.y - 60, 60, 0, -300, 0); },
  saw(e) { burst(e.x, e.y, 5, 240, EL.steel, 2.4, 0.2, 1.6); }, quake(e) { arc(e.x, e.y, e.x, -20, GOLD, 0.34, 46, 2); }, laneon(e) { arc(e.x, -30, e.x, S.H + 30, FOE, 0.42, e.a * 0.62, 2); light(e.x, S.H * 0.5, 420, 0.4, FOE, 2); V.ca = Math.max(V.ca, 0.6); }, warn() {},
  windup(e) { ring(e.x, e.y, 40, 20, 0.35, FOE2, 0.9, 0.12); }, dive() {},
  phase(e) { flash(D.accent, 0.3); burst(e.x, e.y, 60, 800, D.accent, 4, 0.9, 2); ring(e.x, e.y, 60, 420, 0.8, D.accent, 1.8, 0.06); G.vel(e.x, e.y, 240, 0, 0, 1100); gd(e.x, e.y, 170, D.accent, 0.7); light(e.x, e.y, 520, 0.7, D.accent, 1.6); }, stun(e) { ring(e.x, e.y, 60, 190, 0.5, GOLD, 1.6, 0.07); burst(e.x, e.y, 40, 520, GOLD, 4, 0.8, 2.2); }, crack(e) { flash(WHITE, 0.3); wave(e.x, e.y, 760, 0.7, 1.4); burst(e.x, e.y, 50, 640, D.accent, 6, 0.9, 1.6, 1, 300); light(e.x, e.y, 460, 0.5, WHITE, 2.6); },
  volley(e) { ring(e.x, e.y, 10, 110, 0.35, D.accent, 1.8); burst(e.x, e.y, 24, 480, D.accent, 3.4, 0.5, 2.4); light(e.x, e.y, 280, 0.3, D.accent, 2); }, return(e) { flash(D.accent, 0.35); ON.smash({ x: e.x, y: e.y, a: 0, b: 0, c: 0 }); }, clash(e) { flash(WHITE, 0.35); ON.bigboom({ x: e.x, y: e.y, a: 70 }); }, swallow(e) { ring(e.x, e.y, 190, 20, 0.5, D.accent, 1.6, 0.08); V.sat = 0.3; }, spit(e) { ring(e.x, e.y + 40, 20, 120, 0.4, FOE, 1.4); }, mimic(e) { ring(e.x, e.y, 10, 120, 0.4, EL.void, 1.6); }, fake(e) { burst(e.x, e.y, 30, 380, EL.void, 4, 0.7, 1.8); V.sat = 0.4; }, rival(e) { ring(e.x, e.y, 90, 20, 0.5, FOE, 1.6); }, gust(e) { for (let i = 0; i < 12; i++) G.vel(e.a > 0 ? 20 : W - 20, i * 70 + 30, 90, e.a * 800, 0, 0); for (let i = 0; i < 40; i++) gp(e.a > 0 ? -10 : W + 10, rn() * S.H, e.a * (500 + rn() * 500), 0, 1, 2.4, [0.8, 0.8, 1], 0.9, 0.5, 0, 0.04); }, maw(e) { ring(e.x, e.y, 200, 40, 0.7, D.accent, 1.4, 0.06); },
  bossin() {}, bossgo(e) { wave(e.x, e.y, 620, 0.8, 1.3); ring(e.x, e.y, 30, 330, 0.7, D.accent, 1.5, 0.06); G.vel(e.x, e.y, 220, 0, 0, 700); gd(e.x, e.y, 150, D.accent, 0.8); },
  bossdown(e) { flash(WHITE, 0.6); wave(e.x, e.y, 460, 1, 1.4); V.sat = 0.5; }, bossburst(e) { flash(WHITE, 1); bossburst(e.x, e.y, D.glow); bossburst(e.x, e.y, D.accent); wave(e.x, e.y, 900, 1.1, 2.4); V.ca = 3; }, realm(e) { trail.forEach(t => { t.a = 0; }); }, warp() {}, win() { flash(GOLD, 0.8); },
};
function fx1(x, y, r, c, L) { ring(x, y, r, r * 1.5, L, c, 0.7, 0.5, 0); }
function flash(c, a) { if (V.reduce) a *= 0.25; if (a >= V.flash) { V.flash = a; V.flashC = c; } }
function bossburst(x, y, c) { burst(x, y, 150, 900, c, 5, 1.3, 2.8, 0, 0, 1.8); burst(x, y, 40, 480, c, 7, 1.5, 1.2, 1, 200, 1.2); for (let i = 0; i < 14; i++) gp(x + (rn() - 0.5) * 80, y + (rn() - 0.5) * 80, (rn() - 0.5) * 300, (rn() - 0.5) * 300, 1 + rn() * 0.5, 60 + rn() * 50, c, 0.5, 1.8, 0, 0, 2); ring(x, y, 20, 460, 0.9, c, 2, 0.06); light(x, y, 700, 1, c, 3.2); G.vel(x, y, 260, 0, 0, 1300); gd(x, y, 190, c, 2); }
LS.shipC = GOLD;

// ---------------------------------------------------------------- glyphs (digits only; words are DOM)
const GLY = '0123456789+×.', gw = {}, ico = {};
LS.bakeGlyphs = async () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const q = c.getContext('2d'); q.font = '700 92px Philosopher, Georgia, serif'; q.textBaseline = 'middle'; q.textAlign = 'center'; q.lineJoin = 'round'; [...GLY].forEach((g, i) => { const x = i * 78 + 39; q.strokeStyle = 'rgba(0,0,0,.55)'; q.fillStyle = '#fff'; q.fillText(g, x, 66); gw[g] = [i * 78 / 1024, (i * 78 + 78) / 1024, q.measureText(g).width / 92]; }); await Promise.all([...Object.keys(LS.POWERS), ...Object.keys(LS.FUSIONS)].map((k, i) => new Promise(ok => { const d = LS.POWERS[k] || LS.FUSIONS[k], m = new Image(), x = (i % 12) * 84, y = 132 + (i / 12 | 0) * 84; m.onload = () => { q.drawImage(m, x + 4, y + 4, 76, 76); ico[k] = [x / 1024, y / 384, (x + 84) / 1024, (y + 84) / 384]; ok(); }; m.onerror = ok; m.src = 'data:image/svg+xml,' + encodeURIComponent(LS.icon(k).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="76" height="76" color="${LS.hex(EL[d.el])}" `)); }))); G.texture('glyph', c); };
const F2 = (fl, a, fr) => G.pack(fl, a, fr, 2 / 3);
function num(str, x, y, size, c, a, br = 0.35, align = 0) { str = '' + str; let w = 0; for (const ch of str) w += (gw[ch] ? gw[ch][2] : 0.4) * size; let X = x - (align === 0 ? w / 2 : align > 0 ? w : 0); const t = G.pack(c[0], c[1], c[2], br), f = F2(0, a, 0); for (const ch of str) { const g = gw[ch]; if (!g) { X += size * 0.4; continue; } const k = g[2] * size; G.quad(2, X + k / 2, y, 39 / 92 * size, 64 / 92 * size, g[0], 0, g[1], 1 / 3, t, f); X += k; } return w; }
const fmt = n => n < 1e6 ? '' + n : (n / 1e6).toFixed(2) + '';

// ---------------------------------------------------------------- one frame
const wp = { x: 0, y: 0 }, wq = { x: 0, y: 0 }, dyn = { ph: 0, gain: 1, dx: 0, dy: 0, wind: 0, sx: 1, sy: 1, rot: 0 };
const M = LS.mood = { time: 0, plate: 'plate', light: 0, dark: 0, fly: 1, deep: [0, 0, 0], glow: [1, 1, 1], acc: [1, 1, 1], parX: 0, parY: 0, zoom: 1.06, warp: 0, ca: 0, calm: 0, sat: 1, flash: 0, flashC: WHITE, hurt: 0, bloom: 0.8, shx: 0, shy: 0, sx: 206, sy: 400, rays: 1, wind: 0 };
function bolt(x1, y1, x2, y2, w, c, a, seed, jag) { // jagged lightning from a to b
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), n = clamp(Math.round(L / 26), 2, 26); let px = x1, py = y1; const nx = -dy / (L || 1), ny = dx / (L || 1);
  for (let i = 1; i <= n; i++) { const k = i / n, o = i === n ? 0 : (Math.sin(seed * 7.3 + i * 12.9 + Math.floor(V.t * 30) * 4.7) * jag), qx = x1 + dx * k + nx * o, qy = y1 + dy * k + ny * o, l = Math.hypot(qx - px, qy - py); fx(2, (px + qx) / 2, (py + qy) / 2, w, l / 2 + w * 0.7, Math.atan2(qx - px, -(qy - py)), c, a, 1); px = qx; py = qy; }
}
LS.render = (rdt, gdt) => {
  V.t += rdt; G.now += gdt; M.time = V.t; D = LS.REALMS[S.realm || 0]; const play = S.mode !== 'menu'; const ship = S.ship, hc = heatC(), el = EL[LS.VESSELS[S.vessel || 0].el]; LS.shipC = el; killLight -= rdt;
  for (let i = 0; i < S.evN; i++) { const e = S.ev[i], f = ON[e.k]; if (f) { const ca = V.ca; Q = LOUD.has(e.k) || e.k === 'kill' && e.a > 60 ? 1 : MIDDLE.has(e.k) ? 0.6 : 0.34; f(e); if (Q < 0.5) V.ca = ca; Q = 1; } } 
  // moods
  const dk = (a, b, k) => damp(a, b, k, rdt);
  V.load = dk(V.load, clamp((S.E.length - 5) / 13 * 0.4 + S.bolts.n / 60 * 0.3 + S.shots.n / 26 * 0.35 + rings.n / 24 * 0.25, 0, 1), 3);
  V.hurt = dk(V.hurt, S.hearts === 1 && play && S.mode === 'play' ? 0.22 + 0.1 * Math.sin(V.t * 5) : 0, 4); V.flash = Math.max(0, V.flash - rdt * 2.6); V.ca = dk(V.ca, 0, 7); V.sat = dk(V.sat, S.cold > 0 && play ? 0.42 : 1, S.cold > 0 ? 6 : 3); V.light = dk(V.light, play ? S.light : 0.5, 2.4); V.dark = dk(V.dark, play ? S.dark : 0, 5); V.rallyPop = dk(V.rallyPop, 0, 9); V.xpPop = dk(V.xpPop || 0, 0, 10);
  V.warp = dk(V.warp, S.phase === 'warp' && S.pt > 0.15 || S.phase === 'intro' && S.pt < 0.25 && S.realm > 0 ? 1 : 0, S.phase === 'warp' ? 5 : 3.4);
  M.light = V.light; M.dark = V.dark; M.deep = D.deep; M.glow = D.glow; M.acc = D.accent; M.warp = V.warp; M.ca = V.ca * (V.reduce ? 0.2 : 1); M.calm = S.calm && S.mode === 'play' ? S.calm : 0; M.sat = V.sat * (1 - M.calm * 0.35); if (M.sat > 0.985) M.sat = 1; M.flash = V.flash * V.flash; M.flashC = V.flashC; M.hurt = V.hurt; M.plate = 'plate'; M.wind = (S.wind || 0) * 0.12; M.fly = 1; M.bloom = 0.75;
  M.hush = V.hush = dk(V.hush || 0, play && (S.phase === 'wave' || S.phase === 'tut' || S.phase === 'boss' || S.phase === 'breath' || S.phase === 'intro') ? 1 : 0, 2.5);
  M.parX = dk(M.parX, -(ship.x - 206) * 0.00009, 6); M.parY = dk(M.parY, -(ship.y - S.H * 0.8) * 0.00004, 6); M.zoom = 1.07 + 0.012 * Math.sin(V.t * 0.21);
  const sk = V.reduce ? S.shake * 0.3 : S.shake; M.shx = sk * Math.sin(V.t * 71) * 0.8; M.shy = sk * Math.cos(V.t * 83) * 0.8;
  const s = S.stars[0]; const starOn = play && s && !S.swallowed && S.phase !== 'over';
  // lights
  const LP = G.lights, LC = G.lightCol; LP.fill(0); const setL = (i, x, y, r, k, c) => { LP[i * 4] = x; LP[i * 4 + 1] = y; LP[i * 4 + 2] = r; LP[i * 4 + 3] = k; LC[i * 4] = c[0] * c[0]; LC[i * 4 + 1] = c[1] * c[1]; LC[i * 4 + 2] = c[2] * c[2]; };
  if (starOn) { setL(0, s.x, s.y, 128 + S.heat * 13 + (s.smash ? 40 : 0), (S.cold > 0 ? 0.3 : 1) * ((s.held || s.back > 0 ? 0.6 : 1.15) + S.heat * 0.1 + V.rallyPop * 0.3) * 1.75 / (1 + (hc[0] + hc[1] * hc[1] + hc[2] * hc[2]) * 0.5), hc); M.sx = s.x; M.sy = s.y; M.rays = 0.75 + S.heat * 0.14; } else M.rays = 0;
  if (play) setL(1, ship.x, ship.y - 10, 74, 0.55, el);
  for (let i = lights.n - 1; i >= 0; i--) { const l = lights.a[i]; l.t += gdt || rdt * 0.2; if (l.t > l.L) { lights.kill(i); continue; } const k = 1 - l.t / l.L; setL(2 + i, l.x, l.y, l.r * 0.5, l.i * k * k, l.c); }
  // refraction waves
  for (let i = waves.n - 1; i >= 0; i--) { const w = waves.a[i]; w.t += rdt; if (w.t > w.L) { waves.kill(i); continue; } w.r += w.v * rdt; w.v *= Math.exp(-rdt * 1.2); } G.nWaves = waves.n; for (let i = 0; i < waves.n; i++) { const w = waves.a[i], o = i * 4; G.waves[o] = w.x; G.waves[o + 1] = w.y; G.waves[o + 2] = w.r; G.waves[o + 3] = w.a * (1 - w.t / w.L) * Math.min(1, w.t * 14); }
  if (play && gdt > 0) ambient(gdt, s, starOn, hc, el);
  G.frame(gdt || rdt * 0.15, M, () => { if (play) { under(s, starOn, hc, el, gdt, rdt); creatures(gdt, rdt); } else if (LS.menuDraw) LS.menuDraw(rdt); G.flushParticles(); if (play) over(s, starOn, hc, el, gdt, rdt); else { G.flushFx(); G.flushSprites('sheet', M); } });
  S.evN = 0;
};
function ambient(dt, s, on, hc, el) {
  if (on && s.back <= 0) { // the star stirs the aether
    const v = Math.hypot(s.vx, s.vy); G.vel(s.x, s.y, 34 + S.heat * 4, s.vx * 0.55, s.vy * 0.55, s.held ? 0 : 20); G.dye(s.x, s.y, 22 + S.heat * 3.5, hc, Math.min(1, v / 900 + 0.12) * dt * (3.2 + S.heat * 0.7) * room(0.4));
    if (!s.held && rn() < dt * (10 + S.heat * 4) * room()) G.p(s.x + (rn() - 0.5) * 14, s.y + (rn() - 0.5) * 14, -s.vx * 0.12 + (rn() - 0.5) * 90, -s.vy * 0.12 + (rn() - 0.5) * 90, 0.5 + rn() * 0.4, 2.6 + rn() * 1.6, hc, 1.7, 1.5, 0, 0.01);
  }
  G.vel(S.ship.x, S.ship.y + 26, 28, S.ship.svx * 0.35, 210, 0); G.dye(S.ship.x, S.ship.y + 28, 15, el, dt * 1.1);
  if (rn() < dt * 1.6) G.p(rn() * W, -10, (rn() - 0.5) * 14, 40 + rn() * 90, 9, 1 + rn() * 1.1, rn() < 0.5 ? D.glow : D.accent, 0.3 + rn() * 0.3, 0.02, 0, 0.02, 0, 8);
  if (S.phase === 'warp') for (let i = 0; i < 6; i++) G.p(rn() * W, -20, 0, 900 + rn() * 1300, 0.9, 2, rn() < 0.5 ? D.glow : WHITE, 1.2, 0.05, 0, 0.03);
  if (S.phase === 'relight' && rn() < dt * 90) G.p(rn() * W, S.H + 10, (rn() - 0.5) * 30, -160 - rn() * 260, 2.6, 2.5 + rn() * 2, rn() < 0.6 ? D.glow : D.accent, 1.8, 0.4, 0, 0.01, 0, 14);
}
const BLADE = EL.steel;
function under(s, on, hc, el, gdt, rdt) {
  const H = S.H, t = V.t;
  // where the star will land
  if (on && S.landing > 0.01) { fx(17, s.x, H * 0.5 + s.y * 0.5, 26, (H - s.y) * 0.5, 0, hc, 0.13 * S.landing, 1); fx(1, s.x, S.ship.y + 10, 24, 7, 0, hc, 0.5 * S.landing, 1, 0.25); }
  for (const l of S.lanes) if (l.t < l.warn) { const k = l.t / l.warn, fl = 0.5 + 0.5 * Math.sin(l.t * 26); fx(20, l.x, H / 2, l.w / 2, H / 2 + 20, 0, FOE, 0.0, 1, 1); fx(0, l.x, H / 2, l.w * 0.8, H * 0.8, 0, FOE, 0.18 + 0.2 * k * fl, 1); fx(2, l.x - l.w / 2 * (1.6 - 0.6 * k), H / 2, 1.6, H / 2, 0, FOE, 0.9, 1); fx(2, l.x + l.w / 2 * (1.6 - 0.6 * k), H / 2, 1.6, H / 2, 0, FOE, 0.9, 1); }
  if (S.mark) { const p = 0.5 + 0.5 * Math.sin(t * 5), m = S.mark; fx(0, m.x, m.y, 74, 74, 0, GOLD, 0.25, 1); fx(1, m.x, m.y, 40 + p * 6, 40 + p * 6, 0, GOLD, 1, 1, 0.12); }
  for (const o of S.T) toy(o, t);
  for (let i = 0; i < S.fires.n; i++) { const f = S.fires.a[i], k = 1 - f.t / f.life; const q = f.r * (0.55 + 0.45 * k), w = Math.sin(f.y * 0.31 + f.x) * 3; fx(0, f.x, f.y, q * 1.7, q * 1.7, 0, EL.ember, 0.1 * k, 1); fx(0, f.x + w, f.y - (1 - k) * 12, q * 0.95, q * 1.25, 0, k > 0.6 ? GOLD : EL.ember, 0.2 * k * k, 1); if (i % 4 === 0) fx(16, f.x + w, f.y - f.r * 0.5, f.r * 0.5, f.r * 0.9, 0, EL.ember, k * 0.22, 1, 0, f.x); }
  for (let i = 0; i < S.falls.n; i++) { const f = S.falls.a[i]; if (f.t < 0) { if (f.big) fx(1, f.x, f.y, f.r * (1 - f.t), f.r * (1 - f.t), 0, EL.ember, 0.5, 1, 0.05); continue; } const k = f.t / 0.42, R = f.big ? 38 : 13, x = f.x + (1 - k) * 150, y = f.y - (1 - k) * 460; fx(1, f.x, f.y, f.r * (1.4 - 0.5 * k), f.r * (1.4 - 0.5 * k), 0, EL.ember, 0.6 * k, 1, 0.08); fx(2, x + 26 * (f.big ? 2 : 1), y - 80 * (f.big ? 2 : 1), R * 0.9, 100 * (f.big ? 2 : 1), Math.atan2(-150, 460) + Math.PI, EL.ember, 0.8, 1); fx(5, x, y, R * 2.6, R * 2.6, 0, EL.ember, 1, 1, 0, 3); }
  for (const e of S.E) if (e.links && !e.dead) for (const q of e.links) if (!q.dead && q.en > 0.5 && e.en > 0.5) { bolt(e.x, e.y, q.x, q.y, 2, [0.7, 0.8, 1], 0.55, q.seed * 9, 5); fx(11, q.x, q.y, q.r * 1.45, q.r * 1.45, 0, [0.7, 0.8, 1], 0.7, 0.6); }
  // soft shadows seat the creatures in the air
  for (const e of S.E) if (!e.dead && e.y > -50 && !e.pod) { const R = e.r * (e.boss ? 1.5 : 1.35); fx(0, e.x + 9, e.y + 16, R * 1.2, R * 1.1, 0, BLACK, 0.5, 0); if (!e.boss) fx(0, e.x, e.y, R * 1.35, R * 1.35, 0, D.accent, 0.13 + 0.25 * (e.wind || 0), 1); else fx(0, e.x, e.y, 200, 190, 0, e.stun > 0 ? GOLD : D.accent, (0.2 + 0.25 * (e.wind || 0)) * (1 - S.dark * 0.8), 1); }
  // motes: gems of light
  for (let i = 0; i < S.motes.n; i++) { const m = S.motes.a[i]; if (m.k) { fx(18, m.x, m.y, 13, 13, Math.sin(t * 3) * 0.15, [1, 0.25, 0.4], 1, 0); fx(0, m.x, m.y, 30, 30, 0, [1, 0.3, 0.45], 0.4, 1); } else { const tw = 0.75 + 0.25 * Math.sin(t * 9 + i * 2.1); fx(23, m.x, m.y, 2.3, 3.5, t * 2 + i, GOLD, 0.7 * tw, 0); } }
  G.flushFx();
}
function toy(o, t) {
  const k = smooth(clamp(o.born, 0, 1)), h = o.hitT, a = k; if (k <= 0) return; const sc = 0.5 + 0.5 * k;
  if (o.k === 'bell') { const sw = Math.sin(t * 13) * h * 0.4; fx(0, o.x, o.y, 58, 58, 0, GOLD, (0.16 + h * 0.6) * a, 1); fx(24, o.x + sw * 10, o.y, 25 * sc, 27 * sc, sw, [1, 0.72, 0.3], a, 0, sw * 4); if (h > 0) fx(1, o.x, o.y, 40 + (1 - h) * 30, 40 + (1 - h) * 30, 0, GOLD, h, 1, 0.1); }
  else if (o.k === 'bubble') { const w = 1 + Math.sin(t * 2 + o.t) * 0.05; fx(12, o.x, o.y, 33 * w * sc, 33 / w * sc, 0, [0.5, 0.95, 1], a, 1); fx(23, o.x, o.y, 6, 9, t, GOLD, a, 0); fx(0, o.x, o.y, 24, 24, 0, GOLD, 0.35 * a, 1); }
  else if (o.k === 'portal') { fx(0, o.x, o.y, 66, 66, 0, GATE, 0.25 + h * 0.5, 1); fx(14, o.x, o.y, 37 * sc, 37 * sc, o.t, o.y > S.H * 0.3 ? GATE : ICE, a, 0.3); }
  else if (o.k === 'prism') { fx(0, o.x, o.y, 54, 54, 0, [0.8, 0.8, 1], 0.22 + h * 0.6, 1); fx(15, o.x, o.y, 42 * sc, 42 * sc, Math.sin(t * 0.7 + o.t) * 0.5, WHITE, a, 0.4); }
  else if (o.k === 'ring') { const w = 0.35 + 0.1 * Math.sin(t * 1.3 + o.t); const c = o.cd > 0 ? mul(GOLD, 0.35) : GOLD; fx(0, o.x, o.y, 62, 34, 0, GOLD, 0.2 + h, 1); fx(22, o.x, o.y, 47 * sc, 47 * w * sc, 0, c, a, 1, 0, 2); fx(22, o.x, o.y, 40 * sc, 40 * w * sc, 0, WHITE, a * 0.35 * (o.cd > 0 ? 0.2 : 1), 1, 0, 5); }
  else if (o.k === 'brazier') { fx(0, o.x, o.y, 84, 84, 0, EL.ember, 0.3 + h * 0.5, 1); fx(13, o.x, o.y + 16, 23, 9, 0, EL.ember, a, 0, h, 2.4); for (let i = 0; i < 3; i++) fx(16, o.x + (i - 1) * 11, o.y - 12 - (i === 1 ? 7 : 0), 14, 27 + h * 14, 0, EL.ember, a * 0.9, 1, 0, i * 3 + o.t); for (let i = 0; i < 4; i++) { const q = o.a + i / 4 * TAU; fx(5, o.x + Math.cos(q) * 36, o.y + Math.sin(q) * 36, 11, 11, 0, EL.ember, a, 1, 0, i); } }
  else if (o.k === 'brick') { const w = o.w * sc, y = o.y - (1 - k) * 40; fx(13, o.x, y, w, o.h, 0, o.boss ? D.accent : o.hp > 1 ? [1, 0.62, 0.25] : EL.ember, a, 0, h, (o.bx * 0.37 + o.by * 0.71 + (o.ba || 0) * 9) % 40); if (o.loot) fx(23, o.x, y, 4, 6, t * 2, GOLD, a, 0); }
}
const T0 = G.pack ? 0 : 0;
function creatures(gdt, rdt) {
  const tint = G.pack(1, 1, 1, 0); const list = S.E; const order = list.length > 1 ? list.slice().sort((a, b) => a.r - b.r) : list; // small ones in front of nothing, big ones last
  for (let i = order.length - 1; i >= 0; i--) {
    const e = order[i]; if (e.dead || e.y < -150) continue;
    if (e.pod) { continue; }
    const v = e.v || (e.v = { px: e.x, py: e.y, dx: 0, dy: 0, vx: 0, vy: 0, ph: rn() * 9, face: 1, sq: 0 });
    if (gdt > 0) { const vx = (e.x - v.px) / gdt, vy = (e.y - v.py) / gdt; v.px = e.x; v.py = e.y; if (Math.abs(vx) < 1500) { v.vx = damp(v.vx, vx, 10, gdt); v.vy = damp(v.vy, vy, 10, gdt); } const sz = e.r * 3.2; v.dx = damp(v.dx, clamp(-v.vx / sz * 0.2, -0.9, 0.9), 7, gdt); v.dy = damp(v.dy, clamp(-v.vy / sz * 0.2, -0.9, 0.9), 7, gdt); if (e.frz <= 0) v.ph += gdt * (e.boss ? 0.85 : 1.05 + clamp(-v.vy / 160, -0.3, 0.9) + Math.hypot(v.vx, v.vy) / 700); v.face = damp(v.face, Math.abs(v.vx) > 26 ? (v.vx > 0 ? -1 : 1) : Math.sign(v.face) || 1, 9, gdt); v.sq = damp(v.sq, 0, 9, gdt); }
    const size = e.boss ? 262 : e.big ? 134 : e.grown ? 86 : 62; dyn.ph = v.ph; dyn.gain = e.frz > 0 ? 0 : e.st === 2 ? 0.55 : 1; dyn.dx = v.dx; dyn.dy = v.dy; dyn.wind = e.wind || 0; const w = e.wind || 0, f = e.fl; dyn.sx = 1 + w * 0.08 - (e.boss ? 0 : f * 0.09); dyn.sy = 1 - w * 0.07 + (e.boss ? 0 : f * 0.1); dyn.rot = e.st === 2 ? clamp(v.vx / 500, -0.4, 0.4) : clamp(v.vx / 2600, -0.09, 0.09); if (e.dying) dyn.rot += Math.sin(V.t * 40) * 0.05;
    const fc = e.boss ? 1 : Math.abs(v.face) < 0.72 ? 0.72 * (Math.sign(v.face) || 1) : v.face;
    /* never seen edge-on: paint has no thickness */ const alpha = e.boss && S.realm === 6 ? 0.35 + 0.65 * clamp(e.lit * 2, 0, 1) : 1;
    LS.drawCreature(S.realm, e.cell, e.x + e.kx, e.y + e.ky, size, fc, dyn, e.wind > 0.05 ? G.pack(1, 0.55, 0.45, e.wind * 0.5) : tint, G.pack(clamp(f * (e.boss ? 0.2 : 0.8), 0, 1), alpha, e.frz > 0 ? clamp(e.frz * 3, 0, 1) : 0, 0));
  }
  G.flushSprites('sheet', M);
}
function over(s, on, hc, el, gdt, rdt) {
  const ship = S.ship, t = V.t, H = S.H;
  for (const e of S.E) if (!e.dead) {
    if (e.pod) { const p = 1 + 0.06 * Math.sin(t * 4); fx(0, e.x, e.y, 60, 60, 0, GOLD, 0.35 + 0.15 * Math.sin(t * 5), 1); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.5; fx(4, e.x + Math.cos(a) * 15 * p, e.y + Math.sin(a) * 15 * p, 6.5, 13, a + Math.PI / 2, [0.45, 0.8, 0.4], 1, 0); } fx(5, e.x, e.y, 25 * p, 25 * p, 0, GOLD, 1, 1, 0, 7); continue; }
    if (e.shield > 0 && e.en > 0.3) { fx(11, e.x, e.y + 2, e.r * 1.6, e.r * 1.6, 0.26, EL.ward, 0.85, 0.7); }
    if (e.burn > 0 && rn() < 0.4) G.p(e.x + (rn() - 0.5) * e.r, e.y, 0, -80, 0.4, 5, EL.ember, 1.4, 1, 0, 0);
    if (e.big && !e.boss) { const k = e.hp / e.max; fx(20, e.x, e.y - e.r * 1.5, 28, 2.6, 0, D.accent, 0.9, 0, k); }
    if (e.ai === 'thief' && e.loot) for (let i = 0; i < e.loot; i++) fx(23, e.x + Math.cos(t * 3 + i) * 20, e.y + Math.sin(t * 3 + i) * 14, 3, 4.5, t, GOLD, 1, 0);
    if (e.boss) bossFx(e, t);
  }
  // bolts
  for (let i = 0; i < S.bolts.n; i++) { const b = S.bolts.a[i], a = Math.atan2(b.vx, -b.vy);
    if (b.k === 0) { fx(2, b.x, b.y, 3.4, 13, a, el, 0.36 * room(0.6), 1); }
    else if (b.k === 1 || b.k === 5) { const c = EL.grove; fx(4, b.x, b.y, 3.2, 8.5, a, c, 0.6, 0); }
    else if (b.k === 2) { fx(4, b.x, b.y, 3.6, 10.5, a, ICE, 0.6, 0); }
    else if (b.k === 3) { fx(5, b.x, b.y, 12, 12, 0, EL.ember, 0.6, 1, 0, i); fx(2, b.x - b.vx * 0.03, b.y - b.vy * 0.03, 5, 14, a, EL.ember, 0.6, 1); }
    else if (b.k === 4) { fx(9, b.x, b.y, 16, 16, t * 22, BLADE, 0.7, 0); } }
  // ship and its tools
  if (S.phase !== 'over') shipDraw(ship, el, t, gdt);
  G.flushFx(); G.flushSprites('sheet', M);
  tools(ship, el, t);
  // the star
  if (gdt > 0 && on) { trailT -= gdt; if (trailT <= 0) { trailT = 0.011; const q = trail.pop(); q.x = s.x; q.y = s.y; q.a = s.held || s.back > 0 ? 0.2 : 1; trail.unshift(q); } }
  if (on) {
    const bs = S.pw.blacksun, R = s.r * (S.cold > 0 ? 0.92 : 1); for (let i = trail.length - 1; i > 0; i--) { const q = trail[i], k = 1 - i / trail.length; if (q.a > 0.3) fx(0, q.x, q.y, R * (0.5 + 1.35 * k), R * (0.5 + 1.35 * k), 0, bs ? EL.void : hc, 0.13 / (0.5 + hc[1] * hc[1]) * k * q.a, 1); }
    const nova = S.novaT > 0 && !S.novaHit ? 1 + (1.15 - S.novaT) * 2.6 : 1, pulse = 1 + 0.05 * Math.sin(t * 11), st = clamp(Math.hypot(s.vx, s.vy) / 2600, 0, 0.35), an = Math.atan2(s.vx, -s.vy);
    const lum = hc[0] * hc[0] * 0.35 + hc[1] * hc[1] * 0.5 + hc[2] * hc[2] * 0.15; fx(0, s.x, s.y, (44 + S.heat * 6) * nova, (44 + S.heat * 6) * nova, 0, bs ? EL.void : hc, (S.cold > 0 ? 0.1 : 0.3) / (0.45 + lum), 1); if (S.nova >= 1) fx(1, s.x, s.y, R * 2.5 + Math.sin(t * 8) * 3, R * 2.5 + Math.sin(t * 8) * 3, 0, WHITE, 0.8, 1, 0.12);
    if (s.charged > 0) fx(22, s.x, s.y, R * 2.7, R * 2.7, t * 4, GOLD, 1, 1, 0, 3);
    if (bs) fx(6, s.x, s.y, R * 3.6 * nova, R * 3.6 * nova, 0, EL.void, 1, 0); else fx(5, s.x, s.y, R * 2.75 * nova * pulse * (1 - st * 0.5), R * 2.75 * nova * pulse * (1 + st), an, hc, S.cold > 0 ? 0.5 : 1, 1, S.cold > 0 ? 0 : S.heat, 1);
    if (s.volley) fx(1, s.x, s.y, 34, 34, 0, D.accent, 1, 1, 0.15);
  }
  const few = S.stars.length < 5 ? 1 : 0.6; // helpers never look like the star itself
  for (let i = 1; i < S.stars.length; i++) { const q = S.stars[i], c = q.fake ? [0.55, 0.12, 0.75] : q.rain ? GOLD : HOT; fx(0, q.x, q.y, q.r * 2, q.r * 2, 0, c, 0.16 * few, 1); fx(2, q.x - q.vx * 0.018, q.y - q.vy * 0.018, q.r * 0.8, 10 + Math.hypot(q.vx, q.vy) * 0.018, Math.atan2(q.vx, -q.vy), c, 0.24 * few, 1); fx(5, q.x, q.y, q.r * (q.fake ? 2.2 : 1.7), q.r * (q.fake ? 2.2 : 1.7), 0, c, q.fake ? 1 : 0.62 * few, 1, 0, i * 7); if (q.fake) fx(0, q.x, q.y, q.r * 0.8, q.r * 0.8, 0, BLACK, 0.9, 0); }
  const rv = S.rival; if (rv && rv.on) { fx(0, rv.x, rv.y, 60, 60, 0, FOE, 0.5, 1); fx(6, rv.x, rv.y, 48, 48, 0, FOE, 1, 0); }
  // rings, arcs
  for (let i = rings.n - 1; i >= 0; i--) { const o = rings.a[i]; o.t += gdt || rdt * 0.1; const k = o.t / o.L; if (k >= 1) { rings.kill(i); continue; } const r = lerp(o.r0, o.r1, 1 - (1 - k) * (1 - k)); fx(o.k, o.x, o.y, r, r, 0, o.c, o.a * (1 - k), 1, o.w * (1 - k * 0.5) + 2 / Math.max(r, 1)); }
  for (let i = arcs.n - 1; i >= 0; i--) { const o = arcs.a[i]; o.t += gdt || rdt * 0.1; const k = 1 - o.t / o.L; if (k <= 0) { arcs.kill(i); continue; } if (o.k === 2) { const dx = o.x2 - o.x, dy = o.y2 - o.y, L = Math.hypot(dx, dy); fx(7, (o.x + o.x2) / 2, (o.y + o.y2) / 2, o.w * (0.4 + k * 0.8), L / 2, Math.atan2(dx, -dy), o.c, Math.min(1, k * 1.6), 1, 0, o.seed); } else { bolt(o.x, o.y, o.x2, o.y2, o.w * (0.4 + 0.6 * k), o.c, k, o.seed, o.k ? 20 : 11); if (o.k) bolt(o.x, o.y, o.x2, o.y2, o.w * 0.35, WHITE, k, o.seed + 3, 26); } }
  // hostile fire always sits on top, each shot on its own dark seat, so it reads over any light
  for (let i = 0; i < S.shots.n; i++) { const b = S.shots.a[i]; fx(0, b.x, b.y, 24, 24, 0, BLACK, 0.8, 0); }
  for (let i = 0; i < S.shots.n; i++) { const b = S.shots.a[i], g = Math.min(1, b.t * 8); if (b.k === 1) { const a = Math.atan2(b.vx, -b.vy); fx(0, b.x, b.y, 17, 17, 0, FOE2, 0.4, 1); fx(4, b.x, b.y, 7.6 * g, 16 * g, a, BLACK, 0.8, 0); fx(4, b.x, b.y, 5.8 * g, 13.5 * g, a, FOE2, 1, 0); } else fx(3, b.x, b.y, b.r * 2.3 * g, b.r * 2.3 * g, 0, b.k === 2 ? FOE2 : FOE, 1, 0); }
  hud(ship, hc, t, rdt);
}
function shipDraw(ship, el, t, gdt) {
  const form = S.fused >= 3 ? 2 : S.fused >= 1 ? 1 : 0, v = LS.VESSELS[S.vessel], size = 78 + form * 9, blink = ship.inv > 0 && S.hearts > 0 && Math.sin(t * 30) > 0.3 && S.phase !== 'intro' ? 0.62 : 1; const ent = S.phase === 'intro' && S.realm === 0 && S.pt < 1 ? (1 - smooth(S.pt)) * 260 : 0;
  const draw = (x, a, b) => {
    const y = ship.y + ent + ship.kick * -5; const dim = S.vessel === 5; if (dim) fx(0, x, y, 62, 62, 0, [0.78, 0.6, 1], 0.55 * a, 0.4); else { fx(0, x, y + 5, 60, 60, 0, BLACK, 0.62 * a, 0); fx(0, x, y, 46, 46, 0, el, 0.3 * a, 1); } // a pocket of dusk, so the ship reads on snow as well as on night
    const th = 1 + clamp(-ship.svy / 900, -0.4, 0.8);
    for (const o of form ? [-12, 0, 12] : [-9, 9]) { const X = x + o * (1 - Math.abs(b) * 0.3); fx(16, X, y + size * 0.36 + 12 * th, 6 + form, 17 * th, Math.PI, el, a, 1, 0, o); fx(0, X, y + size * 0.34, 9, 9, 0, WHITE, 0.7 * a, 1); }
    const c = v.col, u = c / 6, w = 1 / 6, vv = form / 3; G.quad(1, x, y, size / 2 * (1 - Math.abs(b) * 0.24), size / 2, u + 0.001, vv + 0.002, u + w - 0.001, vv + 1 / 3 - 0.002, G.pack(1, 1, 1, 0), G.pack(Math.min(1, V.shipFl || 0), a * blink, 0, 1 / 3), b * 0.2, b * -5);
  };
  draw(ship.x, 1, ship.bank); if (S.wn.echo) draw(W - ship.x, 0.5, -ship.bank);
  if (S.shield > 0) for (let i = 0; i < S.shield; i++) fx(8, ship.x, ship.y, 45 + i * 7, 45 + i * 7, t * (i ? -0.5 : 0.5), S.pw.worldtree ? EL.grove : S.pw.mirror ? ICE : EL.ward, 0.8, 1);
  if (S.pw.worldtree) for (let i = 0; i < 12; i++) { const a = t * 0.7 + i / 12 * TAU, r = 52 + Math.sin(t * 2 + i) * 3; fx(4, ship.x + Math.cos(a) * r, ship.y + Math.sin(a) * r, 4.5, 11, a + Math.PI / 2 + 0.5, EL.grove, 0.95, 0); }
  if (S.pw.mirror) fx(11, ship.x, ship.y, 66, 66, t * 0.4, ICE, 0.1 + 0.09 * S.mirrorB, 1);
}
function tools(ship, el, t) {
  S.planets((x, y, r, kind, a) => { if (kind < 0) { fx(10, x, y, r * 1.05, r * 1.7, a, BLADE, 0.7, 0); } else { const c = [EL.ember, EL.frost, EL.void][kind]; fx(5, x, y, r * 2.2, r * 2.2, 0, c, 0.62, 1, 0, a * 0.01 + kind * 9); if (kind) fx(1, x, y, r * 1.9, r * 0.7, 0.5, GOLD, 0.4, 1, 0.2); } });
  if (S.pw.orrery) for (let r = 0; r < (S.pw.orrery === 3 ? 3 : 2); r++) if (!S.fling) fx(1, ship.x, ship.y, 62 + r * 46, (62 + r * 46) * 0.92, 0, GOLD, 0.16, 1, 0.02);
  const n = S.wispN(); for (let i = 0; i < n; i++) { S.wispPos(i, n, wp); const c = S.pw.choir ? EL.storm : EL.grove; if (S.pw.choir) { S.wispPos((i + 1) % n, n, wq); bolt(wp.x, wp.y, wq.x, wq.y, 4.2, c, 0.8, i * 3 + 1, 8); if (S.pw.choir === 3) bolt(wp.x, wp.y, S.stars[0].x, S.stars[0].y, 3, c, 0.6, i * 5, 10); } fx(0, wp.x, wp.y, 18, 18, 0, c, 0.26, 1); fx(21, wp.x, wp.y, 9, 9, t * 2 + i, c, 0.85, 0, 0); }
  if (S.pw.glacier && S.glOn && S.phase !== 'warp') for (const m of S.pw.glacier === 3 ? [1, -1] : [1]) { const a = S.glA * m, L = 900, x = ship.x + Math.sin(a) * L / 2, y = ship.y - 20 - Math.cos(a) * L / 2; fx(7, x, y, 22, L / 2, a, ICE, 1, 1, 0, 4); fx(0, ship.x, ship.y - 24, 34, 34, 0, ICE, 0.8, 1); if (rn() < 0.7) { const d = rn() * 600; G.p(ship.x + Math.sin(a) * d, ship.y - 20 - Math.cos(a) * d, (rn() - 0.5) * 60, (rn() - 0.5) * 60, 0.6, 3, ICE, 1.6, 1, 60, 0, 1); } }
  for (let i = 0; i < S.flies.n; i++) { const f = S.flies.a[i]; fx(2, f.x, f.y, 2.2, 6.5, Math.atan2(f.vx, -f.vy), EL.grove, 0.5, 1); }
}
function bossFx(e, t) {
  const n = S.realm, c = D.accent;
  if (n === 0) { const q = e.close || 0; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t * (0.4 + q * 0.5), r = lerp(142, 66, q); fx(4, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.95, 15 + q * 11, 46 + q * 12, a + Math.PI / 2 + lerp(0.7, 0, q), [0.72, 0.55, 1], 0.55 + q * 0.4, 0.2); } if (q > 0.4) fx(8, e.x, e.y, 112, 108, t, [0.8, 0.6, 1], q * 0.7, 1); }
  if (n === 2 && (e.maw > 0 || S.swallowed)) { const p = 0.5 + 0.5 * Math.sin(t * 14); fx(6, e.x, e.y + 14, S.swallowed ? 48 : 78, S.swallowed ? 48 : 78, 0, c, 1, 0); if (S.swallowed) { fx(0, e.x, e.y + 14, 90 + p * 16, 90 + p * 16, 0, GOLD, 0.8, 1); fx(19, e.x, e.y + 14, 62, 62, 0, GOLD, 1, 0, clamp(1 - e.belly / (e.max * 0.045), 0, 1)); } }
  if (n === 4) { const k = clamp(1 - e.racket / 5.5, 0, 1); fx(19, e.x, e.y + 6, 108, 108, 0, c, 0.35 + 0.5 * (k >= 1 ? 0.5 + 0.5 * Math.sin(t * 12) : 0), 0.8, k); }
  if (n === 8 && S.swallowed) { fx(5, e.x, e.y - 8, 80, 80, 0, GOLD, 0.9, 1, 0, 3); fx(19, e.x, e.y - 8, 74, 74, 0, GOLD, 1, 0, clamp(1 - e.belly / (e.max * 0.1), 0, 1)); }
  if (e.stun > 0 && !e.dying) for (let i = 0; i < 5; i++) { const a = t * 3 + i / 5 * TAU; fx(21, e.x + Math.cos(a) * 80, e.y - 66 + Math.sin(a) * 16, 9, 9, t * 4, GOLD, 1, 0, 0); }
}
// ---------------------------------------------------------------- HUD: hearts, light, rally, nova
function hud(ship, hc, t, rdt) {
  const top = 13 + V.safeT, a = V.hudA = damp(V.hudA, S.phase === 'warp' || S.phase === 'win' || S.phase === 'over' ? 0 : 1, 5, rdt); if (a < 0.02) { G.flushFx(); return; }
  V.xp = damp(V.xp, S.xp / S.need(S.level), 12, rdt); fx(20, W / 2, top - 5, W / 2 - 10, 2.6 + V.xpPop * 0.9, 0, GOLD, 0.95 * a, 0, V.xp); if (V.xp > 0.02) fx(0, 10 + (W - 20) * V.xp, top - 5, 13, 13, 0, GOLD, 0.6 * a, 1);
  for (let i = 0; i < S.maxH; i++) { const full = i < S.hearts, b = full && S.hearts === 1 ? 1 + 0.15 * Math.sin(t * 8) : 1; fx(18, 20 + i * 20, top + 14, 11 * b, 11 * b, 0, full ? [1, 0.3, 0.42] : [0.16, 0.15, 0.24], full ? a : a * 0.85, 0); }
  num(fmt(Math.round(V.sc = damp(V.sc || 0, S.score, 9, rdt))), W - 50, top + 15, 19, WHITE, a, 0.36, 1);
  // power strip under the hearts is DOM-free: tiny element gems, one per owned power
  let k = 0; for (const p in S.pw) { const f = LS.FUSIONS[p], c = EL[(f || LS.POWERS[p]).el], g = ico[p], z = f ? 13 : 10.5, x = 21 + k * 27, y = top + 40; fx(0, x, y, 19, 19, 0, c, 0.4 * a, 1); fx(0, x, y, 17, 17, 0, BLACK, 0.75 * a, 0); if (g) G.quad(2, x, y, z, z, g[0], g[1], g[2], g[3], 0xffffffff, G.pack(0, a, 1, 2 / 3)); for (let i = 0; i < 3; i++) fx(20, x + (i - 1) * 6.4, y + 17, 2.5, 1.5, 0, i < S.pw[p] ? c : [0.3, 0.3, 0.42], a, 0, 1); k++; }
  // rally
  if (S.rally > 0) { const B = S.boss ? 1 : 0, X = B ? W - 40 : W / 2, z = (B ? 34 : 40) * (1 + V.rallyPop * 0.28) * (1 + S.heat * 0.05), y = top + (B ? 78 : 46); num(S.rally, X, y, z, hc, a * 0.85, 0.3 + V.rallyPop * 0.2); const top5 = S.wn.overheat ? 5 : 4, next = LS.HEATAT[S.heat + 1]; if (S.heat < top5) fx(20, X, y + 24, 22, 1.8, 0, LS.HEAT[S.heat + 1], a * 0.9, 0, (S.rally - LS.HEATAT[S.heat]) / (next - LS.HEATAT[S.heat])); }
  // sovereign
  const b = S.boss; if (b && b.mode !== 'in') { V.bossHp = damp(V.bossHp, b.hp / b.max, 14, rdt); V.bossLag = damp(V.bossLag, V.bossHp, 2.2, rdt); const y = top + 34; fx(20, W / 2 + 40, y, 128, 5.4, 0, [1, 0.95, 0.85], a, 0, V.bossLag); fx(20, W / 2 + 40, y, 128, 5.4, 0, b.stun > 0 ? GOLD : D.accent, a, 0.55, V.bossHp); for (const m of [0.33, 0.66]) fx(23, W / 2 + 40 - 128 + 256 * m, y, 3.4, 6, 0, WHITE, a, 0); } else V.bossHp = V.bossLag = 1;
  // nova orb: a button too
  const N = LS.novaBtn = { x: W - 42, y: S.H - 46 - V.safeB, r: 29 }, full = S.nova >= 1; V.novaPop = damp(V.novaPop, full ? 1 : 0, 6, rdt); const near = Math.hypot(ship.x - N.x, ship.y - N.y) < 80 ? 0.35 : 1; fx(0, N.x, N.y, 48 + V.novaPop * 14 * Math.sin(t * 6), 48 + V.novaPop * 14 * Math.sin(t * 6), 0, full ? WHITE : hc, (0.12 + V.novaPop * 0.4) * a * near, 1); fx(19, N.x, N.y, N.r, N.r, 0, full ? [1, 0.95, 0.85] : hc, a * near, 0, S.nova); fx(5, N.x, N.y, (17 + 12 * S.nova + V.novaPop * 9), (17 + 12 * S.nova + V.novaPop * 9), 0, hc, (0.25 + 0.75 * S.nova) * a * near, 1, 0, 5);
  for (let i = pops.n - 1; i >= 0; i--) { const p = pops.a[i]; p.t += rdt; if (p.t > 0.9) { pops.kill(i); continue; } const q = p.t / 0.9; num(p.pre + p.n, p.x, p.y - 20 - q * 30, 20 * p.s * (1 + 0.4 * Math.max(0, 1 - p.t * 8)), p.c, 1 - q * q, 0.4); }
  G.flushFx(); G.flushSprites('sheet', M);
}
})();
