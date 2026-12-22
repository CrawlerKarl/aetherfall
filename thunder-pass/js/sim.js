'use strict';
// The rules, with no drawing in them, so a script can play the whole climb. Distances are metres along the road.
(() => {
const { clamp, lerp } = MR, sgn = x => x < 0 ? -1 : 1;
const REACH = 1.55; MR.HPK = 2.5; MR.DMGK = 1.7;
MR.newRun = () => ({ ch: 0, tech: {}, fuse: [], falls: 0 });
MR.stats = (tech = {}, fuse = [], forge = {}, extra = 1) => { const r = id => tech[id] || 0, f = id => fuse.includes(id), g = id => forge[id] || 0; return { r, f, dmg: (1 + .08 * g('pow')) * extra, punch: [1, 1.25, 1.5, 1.8][r('knuckle')], blast: [1, 1.25, 1.5, 1.8][r('bore')] * (1 + .1 * g('vol')), hp: Math.round(100 * (1 + .08 * g('vit')) * [1, 1.2, 1.4, 1.65][r('coat')]), sta: 100 * (1 + .08 * g('sta')), regen: 24 * [1, 1.35, 1.7, 2][r('lungs')], string: 3 + r('quick'), chase: 2 + r('chase') }; };

class Duel {
  constructor(o) {
    const F = this.F = MR.FOES[o.foe], S = this.S = o.stats; this.rnd = MR.rng(o.seed || 1); this.ev = []; this.t = 0; this.stop = 0; this.slow = 1; this.slowT = 0; this.dif = o.dif ?? 1;
    const mul = o.mul || 1; this.heart = !!o.heart; // Stormheart unlocked
    this.wake = !!o.wake;
    this.P = { x: -2.6, y: 0, z: 0, vx: 0, f: 1, hp: o.hp ?? S.hp, max: S.hp, sta: S.sta, staMax: S.sta, st: 'idle', t: 0, spark: o.spark || 0, charge: 0, rage: 0, sup: 0, side: 0, sprint: 0, buf: 0, lock: 0, inv: 0, wind: 0, combo: 0, comboT: 0, decoy: S.r('glow') ? 1 : 0, flask: [0, 1, 1, 2][S.r('flask')], rise: S.f('storm') ? 1 : 0 };
    this.E = { x: 2.6, y: 0, z: 0, f: -1, hp: Math.round(F.hp * mul * MR.HPK * (o.start || 1)), max: Math.round(F.hp * mul * MR.HPK), pips: F.pips, pm: F.pips, pipT: 0, st: 'idle', t: 0, think: 1.6, ph: 0, atk: null, bi: 0, bt: 0, open: 0, inv: 0, bar: 0, still: 0, cl: 0 };
    if (o.phase) { this.E.ph = o.phase; this.E.hp = this.E.max * (1 - o.phase / 3); }
    this.shots = []; this.chase = null; this.str = null; this.string = 0; this.over = 0; this.maxCombo = 0; this.hitsTaken = 0; this.stat = { land: 0, clash: 0, vanish: 0, chase: 0, blast: 0 };
  }
  emit(n, d) { this.ev.push([n, d || {}]); }
  set(o, st) { o.st = st; o.t = 0; }
  get dist() { return Math.abs(this.P.x - this.E.x); }
  hold(s, k, t) { this.stop = Math.max(this.stop, s); if (k) { this.slow = k; this.slowT = t; } }
  // seconds until the next blow of her attack lands
  tc() { const E = this.E; return E.st === 'atk' && E.atk.kind !== 'shot' && E.atk.kind !== 'barrier' ? E.bt : 9; }
  gainRage(n) { const P = this.P; if (!this.heart || P.sup > 0) return; P.rage = Math.min(100, P.rage + n * [1, 1.35, 1.7, 2][this.S.r('temper')]); }
  mult() { const P = this.P, l = this.S.r('last'); return this.S.dmg * (P.sup > 0 ? 1.4 : 1) * (1 + [0, .4, .7, 1.1][l] * (1 - P.hp / P.max)); }
  hurtE(n, kind) {
    const E = this.E; if (E.inv > 0 || this.over) return 0; n = Math.max(1, Math.round(n)); const floor = E.ph < 2 ? E.max * (1 - (E.ph + 1) / 3) : 0; E.hp -= n; E.still = 0; this.P.combo++; this.P.comboT = 2.6; this.maxCombo = Math.max(this.maxCombo, this.P.combo); this.gainRage(n * .16);
    this.emit('dmg', { n, kind, x: E.x, y: E.y });
    if (E.hp <= floor) { if (E.ph < 2) { E.hp = floor; this.turn = 1; } else { E.hp = 0; this.win(kind); } } return n;
  }
  win(kind) { this.over = 1; this.chase = null; this.str = null; this.shots.length = 0; const E = this.E; this.set(E, 'ko'); E.dir = this.P.f; this.set(this.P, 'win'); this.emit('ko', { kind }); this.hold(.16, .18, 1.1); }
  phase() { // she backs off, says something, and changes
    const E = this.E, P = this.P; this.turn = 0; E.ph++; E.inv = 1.5; this.chase = null; this.str = null; this.shots.length = 0; E.pm = this.F.pips + (this.F.last && E.ph > 1 ? 1 : 0); E.pips = E.pm; E.y = 0; E.z = 0; P.y = 0; P.z = 0; this.set(E, 'turn'); this.set(P, 'idle'); this.string = 0; E.think = .8; E.bar = 0; P.hp = Math.min(P.max, P.hp + P.max * .15);
    if (this.wake && E.ph === 1) { this.heart = true; P.rage = 100; this.emit('wake'); } this.emit('phase', { ph: E.ph });
  }
  hurtP(n, o = {}) {
    const P = this.P, E = this.E; if (P.inv > 0 || this.over) return false;
    if (P.decoy > 0) { P.decoy = 0; P.dcT = [0, 14, 10, 6][this.S.r('glow')]; P.inv = .5; this.emit('decoy', { x: P.x }); if (this.S.r('glow') > 2) this.hurtE(14 * this.mult(), 'burst'); P.x -= P.f * 1.6; return false; }
    n = Math.round(n * MR.DMGK * this.dif * (P.sup > 0 ? .7 : 1)); P.hp -= n; this.hitsTaken++; P.combo = 0; this.gainRage(n * 1.1); P.charge = 0; P.inv = .32; this.set(P, 'hurt'); P.kx = -sgn(E.x - P.x) * (o.kb || 5); P.heavy = n > 13 * MR.DMGK; this.emit('ouch', { n, heavy: P.heavy, kind: o.kind }); this.hold(P.heavy ? .1 : .06); if (o.drain) { E.hp = Math.min(E.max * (1 - E.ph / 3), E.hp + 12); P.sta *= .4; }
    if (P.hp <= P.max * .3 && P.flask > 0 && P.hp > 0) { P.flask--; P.hp += P.max * [0, .3, .45, .45][this.S.r('flask')]; this.emit('flask'); }
    if (P.hp <= 0) { if (P.rise) { P.rise = 0; P.hp = P.max * .4; this.goSuper(); this.emit('rise'); } else { P.hp = 0; this.over = 2; this.set(P, 'ko'); this.set(E, 'gloat'); E.atk = null; this.emit('lose'); this.hold(.2, .25, 1.2); } } return true;
  }
  goSuper() { const P = this.P, E = this.E; P.rage = 0; P.sup = 12 + 4 * this.S.r('long'); P.inv = 1.4; P.sta = P.staMax; this.set(P, 'super'); E.atk = null; this.set(E, 'shove'); E.pips = Math.max(1, E.pm - 1); this.shots.length = 0; this.emit('super'); this.hold(.05); }
  land(n, kind) {
    const E = this.E, P = this.P; this.string++; this.stat.land++; P.spark = Math.min(4, P.spark + 1); if (P.spark === 4 && !P.full) { P.full = 1; this.emit('full'); }
    const last = this.string >= this.S.string, nine = last && this.S.f('nine');
    E.atk = null; E.pips = 0; this.set(E, 'open'); E.open = .8; this.emit('hit', { x: E.x, y: E.y, last, n: this.string, kind }); this.hold(last ? .1 : .05);
    this.hurtE(n * (last ? 1.6 : 1) * (nine ? 2.4 : 1), 'punch'); if (nine) this.emit('nine');
    if (this.over || this.turn) return;
    if (this.string === 1 && this.S.r('hail')) { const m = this.S.f('monsoon'), c = [0, 3, 5, 8][this.S.r('hail')]; this.vol = { n: m ? c + 4 : c, t: .1, m }; }
    if (last || kind === 'comet') this.send();
  }
  send() { const E = this.E, P = this.P; this.string = 0; E.atk = null; this.set(E, 'fly'); E.dir = P.f; this.chase = { n: 0, t: 0, T: .74, on: false, ex: E.x, ey: E.y, ez: 0, px: P.x, py: P.y, pz: 0, ...this.way(0) }; this.emit('send', { dir: P.f }); }
  way(n) { const f = this.P.f; const W = [[8, 2.6, -1.2], [7, 1.1, .8], [8, 4.4, -1.6], [7, 1.6, 1], [9, 5, -1], [7, 2, .5]][n % 6]; return { tx: this.E.x + f * W[0], ty: W[1], tz: W[2] }; }
  strike() { // the fist arrives
    const P = this.P, E = this.E, d = this.dist; if (d > REACH + .15) { this.emit('whiff'); return; }
    if (E.inv > 0 || ['turn', 'ko', 'fly', 'down', 'shove'].includes(E.st)) return;
    const ram = P.ram, base = 6.2 * this.S.punch * this.mult() * (ram ? 1.5 : 1);
    if (E.bar > 0) { if (ram) { E.bar = 0; E.pips = 0; this.emit('crack'); this.hold(.12); this.gainRage(8); } else { this.emit('bounce'); P.kx = -P.f * 7; this.set(P, 'hurt'); P.heavy = false; P.lock = .35; return; } }
    if (E.st !== 'open' && E.pips > 0) { const k = 1 + (ram ? 1 + this.S.r('ram') + (this.S.r('ram') > 2 ? 9 : 0) : 0); E.pips -= k; if (P.sup > 0) E.pips = Math.min(E.pips, 0); if (E.pips < 0 || ram && E.pips <= 0 && this.S.r('ram')) { E.pips = 0; this.string = 0; if (ram && this.S.f('comet')) { this.land(base, 'comet'); return; } this.land(base, 'ram'); return; } E.pipT = 1.7; if (E.st !== 'atk') this.set(E, 'block'); P.sta = Math.min(P.staMax, P.sta + 2); E.think -= .22; this.emit('block', { left: E.pips, x: E.x }); this.hold(.035); E.x += P.f * .06; return; }
    if (E.st !== 'open') this.string = 0; this.land(base, ram ? 'ram' : 'punch');
  }
  clash() {
    const E = this.E, P = this.P, r = this.S.r('front'); this.stat.clash++; E.cl++; E.pips = Math.max(0, E.pips - (r > 1 ? 9 : 1)); E.pipT = 1.8; this.gainRage(9); P.sta = Math.min(P.staMax, P.sta + 8); this.emit('clash', { x: (P.x + E.x) / 2 }); this.hold(.11); P.inv = .15; P.clT = .2;
    if (r) this.hurtE([0, 9, 15, 24][r] * this.mult(), 'burst'); if (!this.over && !this.turn && this.S.f('aval')) { this.emit('aval', { x: E.x }); this.hurtE(20 * this.mult(), 'burst'); }
  }
  vanish() { const P = this.P, E = this.E; this.stat.vanish++; const s = sgn(E.x - P.x); this.emit('vanish', { x: P.x, to: E.x + s * 1.15 }); P.x = E.x + s * 1.15; P.f = -s; E.atk = null; this.set(E, 'open'); E.open = 1.25; E.pips = 0; this.string = 0; this.set(P, 'idle'); P.inv = .5; P.sta = Math.min(P.staMax, P.sta + 24); P.vT = .5; this.gainRage(10); this.hold(.05, .3, .42); }
  blow(a) { // one blow of a melee, quake or beam attack arrives
    const P = this.P, E = this.E; const inR = a.kind === 'melee' ? this.dist < 2.3 : a.kind === 'quake' ? this.dist < 7 : true; this.emit('swing', { a, i: E.bi, hit: inR }); if (!inR) return;
    if (P.st === 'dodge' && P.t < .3) { if (P.t < .24 && a.kind !== 'beam') { this.vanish(); return 'v'; } this.emit('dodged'); return; }
    if (!a.red && P.tap !== undefined && this.t - P.tap < (P.sup > 0 ? .24 : .17)) { this.clash(); return; }
    this.hurtP(a.dmg, { kb: a.kind === 'beam' ? 12 : 6, drain: a.drain, kind: a.kind });
  }
  punch() {
    const P = this.P, E = this.E; P.tap = this.t;
    if (this.str) { this.str.v += (P.sup > 0 ? .062 : .05); this.emit('mash'); return; }
    if (this.chase && this.chase.on) return this.meet();
    if (P.lock > 0 || ['hurt', 'fire', 'super', 'win', 'ko', 'dodge'].includes(P.st)) { P.buf = .16; return; }
    if (P.st === 'punch' && P.t < P.pd) { P.buf = .2; return; }
    if (P.charge >= .45) return this.fire();
    const tc = this.tc(); if (tc < .17 && !E.atk.red) { this.set(P, 'punch'); P.pd = .2; P.hitAt = 9; P.ram = false; P.side ^= 1; this.emit('jab', { side: P.side }); return; } // held for the clash
    if (tc < .42 && this.dist < 2.4) { this.set(P, 'punch'); P.pd = tc + .05; P.hitAt = .08; P.ram = false; P.side ^= 1; this.emit('jab', { side: P.side }); return; } // too early: committed
    if (P.sta < 3) { this.emit('empty'); return; }
    const d = this.dist; if (d > 3.6 && P.sprint < .15) { P.sta -= 4; this.set(P, 'punch'); P.pd = .24; P.hitAt = 9; P.ram = false; this.shots.push({ own: 1, x: P.x + P.f * .7, y: 1.2, vx: P.f * 24, dmg: 2.2 * this.mult(), k: 'spark' }); P.side ^= 1; this.emit('bolt', { side: P.side }); return; }
    P.sta -= 2.6; P.ram = P.sprint > .16; P.side ^= 1; this.set(P, 'punch'); P.pd = (P.wind > 0 ? .34 : this.S.r('quick') > 2 ? .15 : .19); P.hitAt = .075; if (d > 1.25) P.lunge = Math.min(d - 1.1, 2.4); this.emit(P.ram ? 'ram' : 'jab', { side: P.side, n: this.string }); P.sprint = 0;
  }
  dodge(dir) {
    const P = this.P; if (this.chase || this.str || P.lock > 0 || ['hurt', 'fire', 'super', 'win', 'ko', 'dodge'].includes(P.st)) return; if (P.sta < 8) { this.emit('empty'); return; } P.sta -= 13; this.set(P, 'dodge'); P.dd = dir || -1; P.sprint = 0; this.emit('dodge', { dir: P.dd });
  }
  meet() {
    const c = this.chase, e = c.t - c.T, late = this.S.f('every'); if (c.done) return; if (Math.abs(e) > .17 && !(late && e > -.3)) { if (e < 0) { c.done = 1; this.emit('miss'); } return; }
    const perf = Math.abs(e) < .075; c.n++; this.stat.chase++; const fin = c.n >= this.S.chase, E = this.E, P = this.P; this.emit('meet', { n: c.n, perf, fin, x: E.x, y: E.y, z: E.z }); this.hold(fin ? .15 : .09);
    if (P.spark < 4) { P.spark = Math.min(4, P.spark + (perf ? 1 : .5)); if (P.spark === 4) this.emit('full'); }
    const every = this.S.f('every') ? 1.5 : 1; this.hurtE(11 * this.S.punch * this.mult() * (perf ? 1.4 : 1) * every * (fin ? 1.5 : 1), 'chase'); if (this.over || this.turn) return;
    if (fin) this.slam(); else Object.assign(c, { t: 0, T: Math.max(.46, c.T * .9), ex: E.x, ey: E.y, ez: E.z, px: P.x, py: P.y, pz: P.z, done: 0 }, this.way(c.n));
  }
  slam() { const E = this.E, P = this.P, h = this.S.r('heel'); this.chase = null; this.set(E, 'fall'); E.fy = E.y; E.fz = E.z; E.vx = P.f * 9; E.crash = 1; this.set(P, 'land'); P.fy = P.y; P.fz = P.z; this.pend = h ? [0, 16, 26, 42][h] * this.mult() : 0; }
  fire() {
    const P = this.P, S = this.S, c = P.charge, lv = c >= 1.7 ? 3 : c >= 1 ? 2 : 1; this.set(P, 'fire'); P.lv = lv; P.spark = 0; P.full = 0; P.charge = 0; P.shotAt = .28; this.stat.blast++; this.emit('fire', { lv }); void S;
  }
  blastDmg(lv) { return [0, 36, 60, 96][lv] * this.S.blast * this.mult() * (lv === 3 ? [1, 1.4, 1.8, 2][this.S.r('sky')] : 1); }
  blastHit() {
    const P = this.P, E = this.E, F = this.F, lv = P.lv, n = this.blastDmg(lv); if (E.inv > 0) { this.emit('beamOut', { r: 'miss' }); return; }
    const free = ['open', 'fly', 'fall', 'down', 'atk', 'shove'].includes(E.st) && !(E.st === 'atk' && E.atk.kind === 'beam');
    if (E.st === 'atk' && E.atk.kind === 'beam' || F.beam && !free && lv >= 2 && this.rnd() < .45) { this.str = { v: .5, t: 0, n, push: .2 + .035 * E.ph + (F.last ? .05 : 0) }; E.atk = null; this.set(E, 'struggle'); this.set(P, 'struggle'); this.emit('struggle', { lv }); return; }
    if (F.eat && !free) { E.hp = Math.min(E.max * (1 - E.ph / 3), E.hp + n * .5); this.set(E, 'eat'); this.emit('eat', { lv }); return; }
    if (E.bar > 0) { E.bar = 0; this.emit('crack'); }
    if (!free && lv === 1 && this.rnd() < .3) { this.set(E, 'hop'); this.emit('beamOut', { r: 'dodge' }); return; }
    if (!free && !this.S.r('burst')) { this.emit('beamOut', { r: 'guard' }); this.set(E, 'block'); E.pips = Math.max(0, E.pips - 1); E.x += P.f * 1.2; this.hurtE(n * .55, 'blast'); return; }
    this.emit('beamOut', { r: 'hit', lv }); this.crush(n * (1 + .15 * this.S.r('burst')));
  }
  crush(n) { const E = this.E, P = this.P; E.atk = null; this.string = 0; this.hurtE(n, 'blast'); if (this.over || this.turn) return; E.pips = 0; this.chase = null; this.set(E, 'fall'); E.fy = Math.max(E.y, 1.2); E.fz = E.z; E.vx = P.f * 13; E.crash = 1; E.daze = this.S.r('burst') > 2; this.hold(.12, .4, .3); }

  step(dt, I) {
    if (this.stop > 0) { this.stop -= dt; if (I.punch) this.P.buf = .16; return; }
    if (this.slowT > 0) { this.slowT -= dt; dt *= this.slow; } this.t += dt;
    const P = this.P, E = this.E, S = this.S, F = this.F; P.t += dt; E.t += dt; for (const k of ['buf', 'lock', 'inv', 'wind', 'sup', 'clT', 'vT']) if (P[k] > 0) P[k] -= dt; if (E.inv > 0) E.inv -= dt; if (P.supOn && P.sup <= 0) this.emit('supEnd'); P.supOn = P.sup > 0; if ((P.comboT -= dt) <= 0) P.combo = 0; if (P.dcT > 0 && (P.dcT -= dt) <= 0) { P.decoy = 1; this.emit('decoyUp'); }
    if (this.over) { this.after(dt); return; } if (this.turn) this.phase();
    if (I.super && P.rage >= 100 && this.heart && !this.str && !['fire', 'super'].includes(P.st)) { this.chase = null; P.y = 0; E.y = 0; this.goSuper(); }
    for (let i = 0; i < (I.punch || 0); i++) this.punch(); if (P.buf > 0 && !I.punch && !(P.st === 'punch' && P.t < P.pd) && !['hurt', 'fire', 'super', 'dodge'].includes(P.st) && P.lock <= 0 && !this.str && !this.chase) { P.buf = 0; const o = P.tap; this.punch(); P.tap = o; } if (I.dodge) this.dodge(I.dodge);
    // stamina
    const busy = P.st === 'rush' || P.st === 'dodge' || this.chase && this.chase.on; if (P.sup > 0) P.sta = P.staMax; else if (!busy) P.sta = Math.min(P.staMax, P.sta + S.regen * dt * (P.st === 'charge' ? .3 : 1)); if (P.sta <= 0) { P.sta = 1; P.wind = 1.1; this.emit('winded'); }
    const dir = sgn(E.x - P.x);
    // the hero
    if (this.str) this.tug(dt); else if (this.chase) this.runChase(dt, I); else {
      const canF = ['idle', 'rush', 'charge'].includes(P.st); if (canF) P.f = dir;
      if (canF) { if (I.rush && P.spark >= 4) { if (P.st !== 'charge') this.set(P, 'charge'); const o = P.charge; P.charge = Math.min(2.2, P.charge + dt * [1, 1.3, 1.6, 4][S.r('coil')] * (P.sup > 0 ? 1.4 : 1)); for (const [i, v] of [[1, .45], [2, 1], [3, 1.7]]) if (o < v && P.charge >= v) this.emit('level', { lv: i }); P.sprint = 0; }
        else if (I.rush && P.wind <= 0 && this.dist > 1.2) { if (P.st !== 'rush') { this.set(P, 'rush'); this.emit('rush'); } P.sprint += dt; P.x += dir * Math.min(13 * dt, this.dist - 1.15); if (P.sup <= 0) P.sta -= 17 * dt; }
        else { if (P.st !== 'idle') this.set(P, 'idle'); if (!I.rush) P.sprint = Math.max(0, P.sprint - dt * 3); else P.sprint = Math.min(P.sprint, .5); if (P.charge > 0) P.charge = Math.max(0, P.charge - dt * .35); } }
      if (P.st === 'punch') { if (P.lunge > 0) { const m = Math.min(P.lunge, dt * 26); P.x += P.f * m; P.lunge -= m; } if (P.hitAt !== undefined && P.t >= P.hitAt && P.hitAt < 5) { P.hitAt = 9; this.strike(); } if (P.st === 'punch' && P.t >= P.pd + .1) this.set(P, 'idle'); }
      if (P.st === 'dodge') { P.x += (P.dd < 0 ? -P.f : P.f) * dt * 7 * (P.t < .22 ? 1 : .2) * (P.dd < 0 ? 1 : this.dist > 1.3 ? 1 : 0); if (P.t > .36) this.set(P, 'idle'); }
      if (P.st === 'hurt') { P.x += P.kx * dt; P.kx *= Math.exp(-7 * dt); if (P.t > (P.heavy ? .5 : .3)) this.set(P, 'idle'); }
      if (P.st === 'super' && P.t > 1.25) this.set(P, 'idle');
      if (P.st === 'fire') { if (P.shotAt && P.t >= P.shotAt) { P.shotAt = 0; this.blastHit(); } if (P.st === 'fire' && P.t > [0, .75, .95, 1.25][P.lv]) this.set(P, 'idle'); }
      if (P.st === 'land') { const k = clamp(P.t / .3); P.y = lerp(P.fy, 0, k * k); P.z = lerp(P.fz, 0, k); if (k >= 1) { P.y = 0; P.z = 0; this.set(P, 'idle'); } }
    }
    if (this.vol && !this.over) { const v = this.vol; if ((v.t -= dt) <= 0) { v.t = .055; v.n--; this.shots.push({ own: 1, x: P.x + P.f * .5, y: 1 + this.rnd() * 1.2, z: this.rnd() - .5, vx: P.f * 26, dmg: (v.m ? 4.4 : 2.4) * this.mult(), k: v.m ? 'mini' : 'spark' }); if (v.n <= 0) this.vol = null; } }
    this.foe(dt); this.fly(dt);
    // keep them apart
    if (!this.chase && !['fly', 'fall'].includes(E.st)) { const d = P.x - E.x, m = .95; if (Math.abs(d) < m) { const s = sgn(d) || -P.f; P.x = E.x + s * m; } }
    void F;
  }
  tug(dt) { const s = this.str, P = this.P, E = this.E; s.t += dt; s.v -= s.push * dt * (1 + s.t * .12); if (s.v >= 1 || s.t > 5 && s.v > .5) { this.str = null; this.set(P, 'fire'); P.lv = 3; P.shotAt = 0; this.emit('beamOut', { r: 'win', lv: 3 }); this.crush(s.n * 1.7); } else if (s.v <= 0 || s.t > 5) { this.str = null; this.set(P, 'idle'); this.set(E, 'idle'); E.think = 1.2; this.emit('beamOut', { r: 'lose' }); this.hurtP(22, { kb: 13 }); } }
  runChase(dt, I) {
    const c = this.chase, E = this.E, P = this.P; c.t += dt; const k = clamp(c.t / c.T), e = 1 - (1 - k) ** 1.7; E.x = lerp(c.ex, c.tx, e); E.y = lerp(c.ey, c.ty, e); E.z = lerp(c.ez, c.tz, e);
    if (!c.on) { if (I.rush && P.sta > 6) { c.on = true; P.sta -= 7; this.set(P, 'chase'); this.emit('chase'); c.px = P.x; c.py = P.y; c.pz = P.z; c.t0 = c.t; } else { if (!['idle', 'punch'].includes(P.st)) this.set(P, 'idle'); if (P.st === 'punch' && P.t > P.pd) this.set(P, 'idle'); if (c.t > .5) { this.chase = null; this.set(E, 'fall'); E.fy = E.y; E.fz = E.z; E.vx = P.f * 6; E.crash = 0; } return; } }
    const u = clamp((c.t - (c.t0 || 0)) / Math.max(.05, c.T - (c.t0 || 0))), q = u * u * (1.6 - .6 * u); P.x = lerp(c.px, c.tx - P.f * .95, q); P.y = lerp(c.py, c.ty, q); P.z = lerp(c.pz, c.tz, q); if (P.x * P.f > E.x * P.f - .8) P.x = E.x - P.f * .8; if (c.t > .02) c.t0 = c.n ? 0 : c.t0;
    if (c.t > c.T + (this.S.f('every') ? .4 : .2)) { this.chase = null; this.set(E, 'fall'); E.fy = E.y; E.fz = E.z; E.vx = P.f * 5; E.crash = 0; this.set(P, 'land'); P.fy = P.y; P.fz = P.z; if (!c.done) this.emit('miss'); }
  }
  pick() { const E = this.E, F = this.F, d = this.dist, L = F.atk.filter(a => a.ph <= E.ph && !(a.kind === 'barrier' && E.bar > 0) && (a.far ? d > 2.4 : true)); let s = 0; for (const a of L) s += a.w * (a === E.lastA ? .35 : 1) * (a.far && d > 4 ? 1.6 : 1); let r = this.rnd() * s; for (const a of L) if ((r -= a.w * (a === E.lastA ? .35 : 1) * (a.far && d > 4 ? 1.6 : 1)) <= 0) return a; return L[0]; }
  foe(dt) {
    const E = this.E, P = this.P, F = this.F, dir = sgn(P.x - E.x), d = this.dist, hard = 1 + E.ph * .1; if (['idle', 'atk', 'block', 'recover', 'turn', 'hop'].includes(E.st)) E.f = dir;
    if (E.bar > 0 && (E.bar -= dt) <= 0) this.emit('barEnd'); if (E.pips < E.pm && E.st !== 'open' && (E.pipT -= dt) <= 0) { E.pips = E.pm; this.emit('guardUp'); }
    if (F.heal) { E.still += dt; if (E.still > 3.2 && E.st !== 'open') { const cap = E.max * (1 - E.ph / 3); if (E.hp < cap) { E.hp = Math.min(cap, E.hp + E.max * .018 * dt); E.healing = 1; } } else E.healing = 0; }
    if (E.st === 'atk' && !E.atk) this.set(E, 'idle');
    switch (E.st) {
      case 'idle': case 'block': {
        if (E.st === 'block' && E.t > .28) this.set(E, 'idle'); const want = F.pref; if (E.st === 'idle') { if (d < want - .5 && P.st !== 'punch' && this.t - (P.tap || -9) > .9) E.x -= dir * dt * 1.5; else if (d > want + 1.2) E.x += dir * dt * 3.4; }
        const eager = P.st === 'charge' ? 2 : 1; E.think -= dt * hard * eager; if (E.think <= 0 && P.st !== 'super') { const a = this.pick(); E.lastA = a; E.atk = a; E.bi = 0; E.cl = 0; E.bt = a.tell / Math.sqrt(hard); E.bt0 = E.bt; E.pips = Math.max(E.pips, E.pm - (P.sup > 0 ? 1 : 0)); this.set(E, 'atk'); this.emit('tell', { a, i: 0, t: E.bt }); } break;
      }
      case 'atk': {
        const a = E.atk; E.bt -= dt; if (a.kind === 'melee' && E.bt < .24 && d > 1.35) E.x += dir * Math.min(d - 1.3, dt * 30); else if (a.kind === 'quake' && d > 5) E.x += dir * dt * 6;
        if (E.bt <= 0) {
          if (a.kind === 'barrier') { E.bar = 4.5; E.pips = E.pm; this.emit('barrier'); E.atk = null; this.set(E, 'idle'); E.think = F.think * .8; break; }
          if (a.kind === 'shot') { this.shots.push({ x: E.x + dir * .8, y: a.big ? 1.1 : 1.25, vx: dir * (a.slow ? 11 : 16.5), dmg: a.dmg, k: a.n, big: a.big, el: F.el }); this.emit('shoot', { a, i: E.bi }); }
          else if (this.blow(a) === 'v') break; if (this.over || E.st !== 'atk') break; E.bi++;
          if (E.bi < a.blows.length) { E.bt = E.bt0 = a.blows[E.bi]; this.emit('tell', { a, i: E.bi, t: E.bt }); }
          else { const all = a.kind === 'melee' && !a.red && E.cl >= a.blows.length; E.atk = null; if (all) { this.set(E, 'open'); E.open = 1; E.pips = 0; this.string = 0; this.emit('outplay'); } else { this.set(E, 'recover'); E.rec = a.red ? .62 : .4; } }
        } break;
      }
      case 'recover': if (E.t > E.rec) { this.set(E, a2(this.rnd() < .5 && d < 2.4) ? 'hop' : 'idle'); E.think = F.think * (.7 + this.rnd() * .6); } break;
      case 'hop': E.x -= dir * dt * 9 * Math.max(0, 1 - E.t / .34); if (E.t > .4) { this.set(E, 'idle'); E.think = Math.min(E.think, F.think * .7); } break;
      case 'eat': if (E.t > 1.1) { this.set(E, 'idle'); E.think = .8; } break;
      case 'shove': E.x -= dir * dt * 14 * Math.max(0, 1 - E.t / .5); if (E.t > 1.25) { this.set(E, 'idle'); E.think = 1; } break;
      case 'open': if (E.t > E.open) { E.pips = E.pm; this.string = 0; this.set(E, 'hop'); E.think = F.think * .45; this.emit('guardUp'); } break;
      case 'fall': { const k = clamp(E.t / .34); E.y = lerp(E.fy, 0, k * k); E.z = lerp(E.fz, 0, k); E.x += E.vx * dt; if (k >= 1) { E.y = 0; E.z = 0; this.set(E, 'down'); this.emit('slam', { x: E.x, big: E.crash, heel: this.pend > 0 }); if (this.pend) { const n = this.pend; this.pend = 0; this.hurtE(n, 'burst'); } } break; }
      case 'down': E.x += E.vx * dt * Math.max(0, 1 - E.t * 3); if (E.t > (E.daze ? 1.6 : .75)) { if (E.daze) { E.daze = 0; this.set(E, 'open'); E.open = .9; E.pips = 0; } else { E.pips = E.pm; this.set(E, 'idle'); E.think = F.think * .3; this.emit('up'); } } break;
      case 'turn': E.x -= dir * dt * 9 * Math.max(0, 1 - E.t / .5); if (E.t > 1.3) this.set(E, 'idle'); break;
    }
  }
  fly(dt) { // things in the air
    const P = this.P, E = this.E; for (const s of this.shots) { s.x += s.vx * dt; s.age = (s.age || 0) + dt; if (s.own) { if ((s.x - E.x) * Math.sign(s.vx) > -.4) { s.dead = 1; if (E.st === 'fly' || E.st === 'fall') continue; if (s.back) { this.emit('returned', { x: E.x }); if (E.st !== 'open') E.pips = Math.max(0, E.pips - (s.big ? 9 : 1)); E.pipT = 1.6; this.hurtE(s.dmg, 'burst'); if (s.big && !this.over && !this.turn) { E.atk = null; this.set(E, 'open'); E.open = 1.1; E.pips = 0; this.string = 0; } } else { this.emit('spark', { x: E.x, y: s.y }); if (E.st === 'open' || s.k === 'mini' || this.rnd() < .5) this.hurtE(s.dmg, 'spark'); } } }
      else if ((s.x - P.x) * Math.sign(s.vx) > -.55) { const past = (s.x - P.x) * Math.sign(s.vx) > .2; if (P.st === 'dodge' && P.t < .3 || P.inv > 0 || this.chase) { if (!s.dg && P.st === 'dodge') { s.dg = 1; this.emit('dodged'); this.gainRage(3); } if (past && Math.abs(s.x - P.x) > 14) s.dead = 1; } else if (P.tap !== undefined && this.t - P.tap < .2 && ['punch', 'idle', 'rush'].includes(P.st)) { s.own = 1; s.back = 1; s.vx *= -1.9; s.dmg = s.dmg * 1.1 * this.mult(); this.emit('deflect', { x: s.x }); this.hold(.05); this.gainRage(5); } else if (!s.dg) { s.dead = 1; this.hurtP(s.dmg, { kind: 'shot', kb: 4 }); this.emit('pop', { x: s.x, y: s.y }); } else if (Math.abs(s.x - P.x) > 14) s.dead = 1; } if (s.age > 4) s.dead = 1; }
    this.shots = this.shots.filter(s => !s.dead);
  }
  after(dt) { const E = this.E, P = this.P; if (this.over === 1) { E.x += E.dir * dt * 16 * Math.max(0, 1 - E.t / .9); E.y = Math.max(0, Math.sin(Math.min(1, E.t / .9) * Math.PI) * 1.8); if (E.y === 0 && !E.done && E.t > .5) { E.done = 1; this.emit('slam', { x: E.x, big: 1, last: 1 }); } P.y = Math.max(0, P.y - dt * 5); P.z *= .9; } else { P.x += (P.kx || 0) * dt; P.kx = (P.kx || 0) * .93; P.y = 0; E.y = Math.max(0, E.y - dt * 5); } }
}
const a2 = x => x; MR.Duel = Duel;

// ---------- the road: three lanes, very fast
const LZ = 2; MR.LZ = LZ;
class Road {
  constructor(o) {
    const r = this.rnd = MR.rng(o.seed || 7), S = this.S = o.stats, lv = o.lv || 0; this.ev = []; this.s = 0; this.sp = 17; this.lane = 0; this.z = 0; this.y = 0; this.vy = 0; this.hp = o.hp ?? S.hp; this.max = S.hp; this.sta = S.sta; this.staMax = S.sta; this.boost = false; this.pt = 9; this.inv = 0; this.orbs = 0; this.hits = 0; this.smash = 0; this.ret = 0; this.t = 0; this.items = []; this.shots = []; this.picks = o.picks || []; this.len = o.len || 620; this.stop = 0; this.dif = o.dif ?? 1; this.foeT = 3; this.lv = lv; this.done = 0; this.endless = o.endless; this.next = 34; this.row = 0; this.gi = 0; this.gen(260);
  }
  emit(n, d) { this.ev.push([n, d || {}]); }
  add(k, s, l, o) { this.items.push({ k, s, l, z: l * LZ, ...o }); }
  gen(to) {
    const r = this.rnd, end = this.endless ? 1e9 : this.len - 40; while (this.next < Math.min(to, end)) {
      const s = this.next, n = ++this.row, h = Math.min(1, this.lv / 8 + (this.endless ? s / 4000 : 0)), l = Math.floor(r() * 3) - 1, l2 = [-1, 0, 1].filter(x => x !== l)[Math.floor(r() * 2)], free = -l - l2;
      if (this.picks.length > this.gi && s > this.len * (this.gi + 1) / (this.picks.length + 1)) { this.picks[this.gi].forEach((c, i) => this.add('gate', s + 10, i - 1, { c, g: this.gi })); this.gi++; this.next += 42; continue; }
      const orbL = (a, b, ln, up) => { for (let x = a; x < b; x += 2.6) this.add('orb', x, ln, { y: up ? .9 + Math.sin((x - a) / (b - a) * Math.PI) * 1.7 : .9 }); };
      const u = r(); let gap = lerp(27, 21, h);
      if (n < 3) { this.add('rock', s, l); orbL(s - 8, s + 8, free); }
      else if (u < .22) { this.add('rock', s, l); this.add('rock', s + (h > .4 ? 0 : 6), l2); orbL(s - 6, s + 10, free); }
      else if (u < .38) { this.add('cart', s, l, { v: -4 }); if (h > .25) this.add('rock', s + 4, l2); orbL(s - 8, s + 6, free); }
      else if (u < .53) { this.add('gap', s, 0, { w: 5.4 }); orbL(s - 6, s + 6, l, 1); gap += 4; }
      else if (u < .7) { this.add('wall', s, 0); orbL(s + 4, s + 18, l); gap += 6; }
      else if (u < .84) { for (const x of [-1, 0, 1]) this.add(x === free ? 'rock' : 'cart', s, x, { v: 0 }); orbL(s + 3, s + 14, free); gap += 2; }
      else { for (let i = 0; i < 3; i++) this.add('rock', s + i * 9, [-1, 0, 1][(i + (l + 1)) % 3]); gap += 16; }
      this.next += gap;
    }
  }
  move(d) { const o = this.lane; this.lane = clamp(this.lane + d, -1, 1); if (o !== this.lane) this.emit('lane', { d }); }
  jump() { if (this.y <= .01) { this.vy = 7.6; this.y = .02; this.emit('jump'); } }
  punch() { this.pt = 0; this.emit('punch'); }
  ouch(n, kind) { if (this.inv > 0) return; n = Math.round(n * this.dif); this.hp = Math.max(this.max * .12, this.hp - n); if (this.endless) { this.life = (this.life ?? 3) - 1; if (this.life <= 0) this.done = 2; } this.hits++; this.inv = 1.1; this.sp *= .55; this.stop = .08; this.emit('ouch', { n, kind }); }
  step(dt, I) {
    if (this.stop > 0) { this.stop -= dt; return; } this.t += dt; if (I.lane) this.move(I.lane); if (I.jump) this.jump(); for (let i = 0; i < (I.punch || 0); i++) this.punch(); this.pt += dt; if (this.inv > 0) this.inv -= dt; if (this.wind > 0) this.wind -= dt;
    const b = I.rush && !(this.wind > 0) && this.sta > 1; if (b && !this.boost) this.emit('boost'); this.boost = b; if (b) { this.sta -= 24 * dt; if (this.sta <= 1) { this.wind = .8; this.emit('winded'); } } else this.sta = Math.min(this.staMax, this.sta + this.S.regen * dt);
    const base = 18 + this.lv * .55 + (this.endless ? Math.min(8, this.s / 500) : 0); this.sp = MR.damp(this.sp, b ? base * 1.62 : base, 4, dt); this.s += this.sp * dt; this.z = MR.damp(this.z, this.lane * LZ, 16, dt); if (this.y > 0 || this.vy > 0) { this.vy -= 20 * dt; this.y += this.vy * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; this.emit('landed'); } }
    this.gen(this.s + 260);
    const fist = this.pt < .24; for (const e of this.items) { if (e.v) e.s += e.v * dt; const d = e.s - this.s; if (e.dead || d > 9) continue; const same = Math.abs(e.z - this.z) < 1.15;
      if (e.k === 'orb') { if (d < 1.2 && Math.abs(e.z - this.z) < 1.3 && Math.abs(e.y - .9 - this.y) < 1.5) { e.dead = 1; this.orbs++; this.emit('orb', { s: e.s, z: e.z, y: e.y }); } }
      else if (e.k === 'gate') { if (d < 0) { e.dead = 1; if (same) { for (const g of this.items) if (g.k === 'gate' && g.g === e.g) g.dead = 1; this.emit('gate', { c: e.c }); } } }
      else if (e.k === 'gap') { if (d < e.w / 2 && d > -e.w / 2 && this.y < .15 && !e.hit) { e.hit = 1; this.vy = 9; this.y = .1; this.ouch(9, 'gap'); } }
      else if ((e.k === 'rock' || e.k === 'wall') && (e.k === 'wall' || same)) { const reach = 4.2 + this.sp * .05; if (fist && d < reach && d > -.5 || this.boost && d < 1.6 && d > -.5) { e.dead = 1; this.smash++; if (this.S && e.k === 'wall') this.stop = .06; this.orbs += e.k === 'wall' ? 3 : 1; this.emit('smash', { k: e.k, s: e.s, z: e.k === 'wall' ? 0 : e.z }); } else if (d < .7 && d > -.6 && this.y < (e.k === 'wall' ? 3.4 : 1.5)) { e.dead = 1; this.emit('smash', { k: e.k, s: e.s, z: e.k === 'wall' ? 0 : e.z, hurt: 1 }); this.ouch(e.k === 'wall' ? 11 : 8, e.k); } }
      else if (e.k === 'cart' && same && d < 1.4 && d > -1.6 && this.y < 1.15 && !e.hit) { e.hit = 1; this.ouch(8, 'cart'); } }
    this.items = this.items.filter(e => !e.dead && e.s > this.s - 12);
    // the rival up ahead throws things back
    if ((this.foeT -= dt) <= 0 && this.s < this.len - 90) { this.foeT = lerp(3.2, 1.7, Math.min(1, this.lv / 7)) * (.8 + this.rnd() * .4); this.shots.push({ s: this.s + 46, l: this.lane, z: this.lane * LZ, v: -13 }); this.emit('throw', { l: this.lane }); }
    for (const q of this.shots) { q.s += q.v * dt; const d = q.s - this.s; if (q.back) { if (d > 50) { q.dead = 1; this.ret++; this.emit('returned'); } continue; } if (d < 4.6 && d > -.4 && fist && Math.abs(q.z - this.z) < 1.3) { q.back = 1; q.v = 80; this.stop = .05; this.emit('deflect', { s: q.s, z: q.z }); } else if (d < .6 && d > -.8 && Math.abs(q.z - this.z) < .95 && this.y < 1.3) { q.dead = 1; this.emit('pop', { s: q.s, z: q.z }); this.ouch(8, 'shot'); } else if (d < -8) q.dead = 1; } this.shots = this.shots.filter(q => !q.dead);
    if (!this.endless && this.s >= this.len) this.done = 1;
  }
}
MR.Road = Road;

// ---------- choices
// the fusion this technique is one half of, once the other half is known
MR.leadsTo = (run, id) => { const f = MR.FUSE.find(f => f.of.includes(id) && !run.fuse.includes(f.id) && f.of.some(x => x !== id && run.tech[x])); return f ? f.name : ''; };
MR.offer = (run, rnd, n = 3) => {
  const out = [], T = run.tech, own = id => T[id] || 0; for (const f of MR.FUSE) if (!run.fuse.includes(f.id) && f.of.every(own) && own(f.of[0]) + own(f.of[1]) >= 3) out.push({ fuse: 1, ...f }); out.splice(1); const pool = MR.TECH.filter(t => own(t.id) < 3 && !(t.fam === 'heart' && run.ch < 1)), w = t => 1 + own(t.id) * 1.1 + (MR.FUSE.some(f => f.of.includes(t.id) && f.of.some(x => x !== t.id && own(x) > 0)) ? 1 : 0);
  while (out.length < n && pool.length) { let s = pool.reduce((a, t) => a + w(t), 0), r = rnd() * s, i = 0; for (; i < pool.length - 1; i++) if ((r -= w(pool[i])) <= 0) break; const t = pool.splice(i, 1)[0]; out.push({ id: t.id, name: t.name, ic: t.ic, fam: t.fam, rank: own(t.id) + 1, txt: t.txt[own(t.id)], to: MR.leadsTo(run, t.id) }); } return out;
};
MR.take = (run, c) => { if (c.fuse) run.fuse.push(c.id); else run.tech[c.id] = (run.tech[c.id] || 0) + 1; };

// ---------- a player made of arithmetic, for balance
MR.duelBot = (skill, rnd) => { let next = 0, dec = null; return D => { if (next > D.t + 2) next = 0; const I = { rush: false, punch: 0, dodge: 0, super: false }, P = D.P, E = D.E; if (P.rage >= 100 && D.heart) I.super = true; if (D.str) { if (D.t >= next) { I.punch = 1; next = D.t + .12 + (1 - skill) * .09; } return I; }
  if (D.chase) { I.rush = rnd() < .5 + skill || D.chase.on; if (D.chase.on && !D.chase.done && D.chase.t > D.chase.T + (dec?.e ?? 0)) { I.punch = 1; dec = { e: (rnd() - .5) * (.5 - .35 * skill) }; } return I; }
  const tc = D.tc(); if (tc < 1.5) { if (!dec || dec.id !== E.atk || dec.bi !== E.bi) dec = { id: E.atk, bi: E.bi, ok: rnd() < .35 + .6 * skill, e: .04 + rnd() * (.22 - .12 * skill) }; if (dec.ok && tc < .5) { if (tc < dec.e + .02 && !dec.used) { dec.used = 1; if (E.atk.red || rnd() < .4) I.dodge = -1; else I.punch = 1; } return I; } }
  const s = D.shots.find(s => !s.own && Math.abs(s.x - P.x) < 1.9 && !s.seen); if (s) { s.seen = 1; if (rnd() < .3 + .6 * skill) { if (rnd() < .5) I.punch = 1; else I.dodge = -1; return I; } }
  if (P.spark >= 4) { if (D.F.eat && E.st !== 'open') { if (P.charge < .5) { I.rush = true; return I; } } else { I.rush = true; if (P.charge >= (skill > .5 ? 1.05 : .5) && D.t >= next) { I.punch = 1; next = D.t + .2; } return I; } if (E.st === 'open' && P.charge >= .45) { I.punch = 1; return I; } }
  if (D.dist > 1.5) { if (P.sta > 15 || P.st === 'rush' && P.sta > 4) I.rush = true; if (D.dist < 2.2 && P.sprint > .16) { I.punch = 1; } return I; } if (D.t >= next && P.sta > 5) { I.punch = 1; next = D.t + .19 + (1 - skill) * .14; } return I; }; };
MR.roadBot = (skill, rnd) => R => { const I = { rush: false, punch: 0, lane: 0, jump: false }; const ah = R.items.filter(e => e.s > R.s && e.s < R.s + R.sp * .75 && !['orb', 'gate'].includes(e.k)); const mine = ah.filter(e => e.k === 'gap' || e.k === 'wall' || Math.abs(e.z - R.lane * 2) < 1); const n = mine[0]; if (R.shots.some(q => !q.back && Math.abs(q.z - R.z) < 1 && q.s - R.s < 4.4 && q.s > R.s) && rnd() < .25 + skill * .5) I.punch = 1; if (!n || rnd() > skill * .35 + .1) return I; const d = n.s - R.s; if (n.k === 'gap') { if (d < R.sp * .22 + 2) I.jump = true; } else if (n.k === 'wall' || n.k === 'rock') { if (d < 4.2) I.punch = 1; } else { const f = [-1, 0, 1].filter(l => Math.abs(l - R.lane) === 1 && !ah.some(e => Math.abs(e.z - l * 2) < 1)); if (f.length) I.lane = f[0] - R.lane; else if (d < 5) I.jump = true; } return I; };
})();
