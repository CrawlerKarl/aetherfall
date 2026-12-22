'use strict';
// ============================================================
//  MERGES — two families at RANK II become one weapon (AETHERFALL flight)
// ============================================================
// Owner, 2026-12-22: worlds two and three were "more of the same in the
// upgrades" next to Ball x Pit; "keep pushing the visuals to make it look
// spectacular while still being super smooth on mobile". Recipes, gates and
// copy live in data.js (WEB_MERGES); the dealing in update.js. This file is
// the three weapons and everything they draw.
//
// SIM (top half): deterministic, player-weapon clock, never gameRand; proc
// damage is noMega and flagged `sub`, so it feeds no hit counter or meter.
// PRESENTATION (bottom half): the MFX store lives outside G, is written by
// the sim and read only by render. Everything repeated is BAKED once in
// fxCache and blitted: no per-frame gradients, no shadowBlur, capped lists,
// and each effects rung sheds glow first and keeps the readable core.

// ---- SCATTER CANNON -------------------------------------------------------
const SCATTER_NEAR = 0.5, SCATTER_FAR = 0.3; // a pellet's share of a plain bolt
const SCATTER_D0 = 150, SCATTER_D1 = 430;      // full power inside D0, falling to D1
const SCATTER_OPEN = 340; // the cone stops widening here, so a distant Sovereign still takes most of it
function scatterShare(L) {
  const k = Math.max(0, Math.min(1, ((L.y0 - L.y) - SCATTER_D0) / (SCATTER_D1 - SCATTER_D0)));
  return SCATTER_NEAR + (SCATTER_FAR - SCATTER_NEAR) * k;
}
// `base` is the plain volley's bolt (same flags, same element): the cone
// replaces the straight bolts. Only the centre pellet is the "real" bolt.
function scatterVolley(base) {
  const n = upgN('twin') ? 7 : 5, mid = (n - 1) / 2, spread = n > 5 ? 50 : 64;
  for (let i = 0; i < n; i++) {
    const o = i - mid;
    G.lasers.push({ ...base, x: base.x + o * 3, y: base.y + Math.abs(o) * 5 - (i % 2) * 9, // a ragged front: a blast, not a comb
      y0: base.y,
      powerMul: 1, pel: true, fan: o * spread, sub: o !== 0, thin: Math.abs(o) > 1 });
  }
  buildPulse('scatter', 900);
  mfxMuzzle(base.element);
}

// ---- CHAIN BOLT -----------------------------------------------------------
const CHAIN_FALL = [0.6, 0.45, 0.3], CHAIN_ALONE = 0.28;
function chainReach() { return W < 560 ? 132 : 165; }
// actors whose rules COUNT hits or ask for a deliberate strike never take a
// spark: the arc is crowd damage, not a key to somebody else's puzzle
function mergeHittable(b) {
  return !(b.dead || b.dormant || b.phaseT > 0 || b.friendly || b.crosser || b.barrier || b.shellArmor ||
    b.vesselSealed || (b.vessel && !b.vesselRoute) || b.raidBound || b.stoodDown || b.totem || b.sibyl ||
    b.umbrix || b.gridTerminal || (b.paladin && !b.paladinDuel) || b.hourOut);
}
function chainBolt(L, src, dmg) {
  if (!mergeHittable(src) && !src.dead) return;
  const max = pathLvl('prism') >= 4 ? 3 : 2, reach = chainReach();
  const used = [src];
  let x = src.bx + G.fx, y = src.by + G.fy, jumps = 0;
  for (; jumps < max; jumps++) {
    let best = null, bd = 0; // the FARTHEST body in reach: the spark crosses the flock
    for (const b of G.bricks) {
      if (used.includes(b) || !mergeHittable(b)) continue;
      const by = b.by + G.fy;
      if (by < 0) continue; // still arriving
      const d = Math.hypot(b.bx + G.fx - x, by - y) - b.w * 0.3; // to the body, not its centre
      if (d < reach && d > bd) { bd = d; best = b; }
    }
    if (!best) break;
    used.push(best);
    const nx = best.bx + G.fx, ny = best.by + G.fy;
    mfxArc(x, y, nx, ny, jumps);
    x = nx; y = ny;
    damageBrick(best, dmg * CHAIN_FALL[jumps], nx, ny, L.element, { source: 'chain', sub: true, noMega: true });
  }
  if (!jumps && !src.dead) { // alone: the spark leaps out and snaps back
    mfxArc(x - src.w * 0.55, y - src.h * 0.5, x + src.w * 0.5, y + src.h * 0.35, 0);
    damageBrick(src, dmg * CHAIN_ALONE, x, y, L.element, { source: 'chain', sub: true, noMega: true });
  }
  buildPulse('chainbolt', 520);
  if (jumps) SFX.chain(jumps);
}

// ---- BLADE RING -----------------------------------------------------------
const RING_RECHARGE = 2.2, RING_STRIKE = 8, RING_TRICKLE = 0.4;
function ringBlades() { return upgN('fortune') ? 4 : 3; }
function ringRadius() { return pilotRigSize(G.starterLvl) * 0.5 + 25; }
function resetBladeRing() { G.bladeRing = { a: 0, cd: [0, 0, 0, 0], charge: 0 }; mfxReset(); }
function ringPos(i) {
  const a = G.bladeRing.a + i * Math.PI * 2 / ringBlades(), r = ringRadius();
  return { x: G.paddle.x + Math.cos(a) * r, y: shipY() + Math.sin(a) * r * 0.92, a };
}
// the closest READY blade to a point, or -1
function ringReady(x, y) {
  let best = -1, bd = 1e9;
  for (let i = 0; i < ringBlades(); i++) {
    if (G.bladeRing.cd[i] > 0) continue;
    const p = ringPos(i), d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
function ringCut(i, x, y, element) {
  const R = G.bladeRing;
  mfxCut(i, x, y, element);
  R.cd[i] = RING_RECHARGE; R.charge++;
  buildPulse('bladering', 260);
  SFX.bladeCut();
}
function updateMerges(dt) {
  if (!upgN('bladering') || !mergesOn() || G.state !== 'play') return;
  const R = G.bladeRing, w = dt * weaponScale();
  R.a = (R.a + w * (G.megaT > 0 ? 4.2 : 2.7)) % (Math.PI * 2);
  for (let i = 0; i < 4; i++) if (R.cd[i] > 0) R.cd[i] = Math.max(0, R.cd[i] - w);
  const px = G.paddle.x, py = shipY(), rr = ringRadius() + 14;
  for (const s of G.enemyShots) {
    if (s.dead || s.orbit) continue; // authored anchors are the player's to shoot
    if (Math.hypot(s.x - px, s.y - py) > rr + (s.hitR || 8)) continue;
    if (s.bladeT > G.time) continue; // one blade at a time on a heavy shot
    const i = ringReady(s.x, s.y);
    if (i < 0) break;
    s.bladeT = G.time + 0.12;
    s.interceptHP = Math.max(0, (s.interceptHP || 1) - 2);
    if (s.interceptHP <= 0) { s.dead = true; statsIntercept(); G.score += 25; webRelicProcs('intercept'); }
    ringCut(i, s.x, s.y, s.type);
  }
  for (const b of G.bricks) { // a diver that comes too close meets a blade
    if (b.isBoss || b.subBoss || b.mythic || !mergeHittable(b)) continue;
    const bx = b.bx + G.fx, by = b.by + G.fy;
    if (Math.hypot(bx - px, by - py) > rr + b.w * 0.35) continue;
    if (b.bladeT > G.time) continue;
    const i = ringReady(bx, by);
    if (i < 0) break;
    b.bladeT = G.time + 0.5;
    ringCut(i, bx, by, b.poke.t);
    damageBrick(b, relicPower(false), bx, by, attackElement(), { source: 'relic', sub: true, noMega: true });
  }
  R.charge = Math.min(RING_STRIKE, R.charge + w * RING_TRICKLE);
  if (R.charge >= RING_STRIKE && G.bricks.some(b => mergeHittable(b) && b.by + G.fy > 0)) {
    // THE RING STRIKES: every blade leaves its orbit and flies the crown fan
    R.charge = 0;
    const n = ringBlades();
    for (let i = 0; i < n; i++) { launchRelic(true, i, n); R.cd[i] = Math.max(R.cd[i], 1.1); }
    procName('ringStrike', px, py - 62, 'RING STRIKE!', '#ff7fbf', 14);
    MFX.strikeT = G.time;
    SFX.ringStrike();
  }
}

// ============================================================
//  PRESENTATION
// ============================================================
const MFX = { arcs: [], hits: [], cuts: [null, null, null, null], muzT: -9, muzEl: null, strikeT: -9 };
function mfxReset() {
  MFX.arcs.length = 0; MFX.hits.length = 0; MFX.cuts.fill(null); MFX.muzT = MFX.strikeT = -9;
}
function mfxCol(element) { return TYPE_COLORS[element] || '#ffb35c'; }
function mfxMuzzle(element) { MFX.muzT = G.time; MFX.muzEl = element; }
const SPARK = '#6fe4ff'; // the chain is always lightning-cyan, whatever element throws it
function mfxArc(x0, y0, x1, y1, order) {
  if (MFX.arcs.length >= 18) MFX.arcs.shift();
  MFX.arcs.push({ x0, y0, x1, y1, col: SPARK, t: G.time + order * 0.035, v: Math.floor(Math.random() * 4) });
}
function mfxPelletHit(L) {
  if (MFX.hits.length >= 14) MFX.hits.shift();
  MFX.hits.push({ x: L.x, y: L.y, col: mfxCol(L.element), t: G.time, near: scatterShare(L) > 0.36, a: Math.random() * 3 });
}
function mfxCut(i, x, y, element) { MFX.cuts[i] = { x, y, t: G.time, col: mfxCol(element) }; }

function mfxBake(key, w, h, paint) {
  const k = 'mfx_' + key;
  if (fxCache[k]) return fxCache[k];
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
  const g = c.getContext('2d'); g.scale(2, 2);
  paint(g, w, h);
  return (fxCache[k] = c);
}
// a hot pellet, baked at five lean angles so a cone costs one blit each
function pelletSprite(col, lean, big) {
  return mfxBake('pel' + col + lean + (big ? 'B' : ''), 34, 54, (g, w, h) => {
    g.translate(w / 2, 17); g.rotate(lean * 0.05);
    const r = big ? 5.6 : 4.3;
    const t = g.createLinearGradient(0, 0, 0, 34); // the ember tail
    t.addColorStop(0, '#fff3d0'); t.addColorStop(0.25, '#ffb35c'); t.addColorStop(1, col + '00');
    g.globalAlpha = 0.85; g.fillStyle = t;
    g.beginPath(); g.moveTo(-r * 0.9, 0); g.quadraticCurveTo(-r * 0.5, 16, 0, 34); g.quadraticCurveTo(r * 0.5, 16, r * 0.9, 0); g.fill();
    g.globalAlpha = 1;
    const a = g.createRadialGradient(0, 0, 1, 0, 0, 15);
    a.addColorStop(0, col + 'cc'); a.addColorStop(0.45, col + '55'); a.addColorStop(1, col + '00');
    g.fillStyle = a; g.fillRect(-16, -16, 32, 32);
    g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, -r * 0.2, r * 0.55, r * 0.68, 0, 0, Math.PI * 2); g.fill();
  });
}
function drawPellet(L) {
  const lean = Math.max(-2, Math.min(2, Math.round((L.fan || 0) / 62)));
  const s = pelletSprite(mfxCol(L.element), lean, !!(L.pulse || L.heavy || L.mega));
  const k = 0.78 + 0.6 * (scatterShare(L) - SCATTER_FAR); // it cools and shrinks with distance
  const w = 34 * k * (L.pulse ? 1.3 : 1), h = 54 * k * (L.pulse ? 1.3 : 1);
  ctx.drawImage(s, L.x - w / 2, L.y - h * 0.32, w, h);
}
// the blast leaving the bore: a cone of light, wide and gone in a tenth
function muzzleSprite(col) {
  return mfxBake('muz' + col, 150, 130, (g, w, h) => {
    g.translate(w / 2, h);
    for (let i = -3; i <= 3; i++) {
      const L = 118 - Math.abs(i) * 13, a = i * 0.155;
      g.save(); g.rotate(a);
      const q = g.createLinearGradient(0, 0, 0, -L);
      q.addColorStop(0, '#ffffff'); q.addColorStop(0.28, '#ffd59a'); q.addColorStop(0.6, col + 'aa'); q.addColorStop(1, col + '00');
      g.fillStyle = q; g.globalAlpha = 0.72;
      g.beginPath(); g.moveTo(-3, 0); g.lineTo(-7.5, -L * 0.62); g.lineTo(0, -L); g.lineTo(7.5, -L * 0.62); g.lineTo(3, 0); g.fill();
      g.restore();
    }
    const c = g.createRadialGradient(0, -4, 1, 0, -4, 40);
    c.addColorStop(0, '#ffffff'); c.addColorStop(0.35, '#ffcf8acc'); c.addColorStop(1, col + '00');
    g.fillStyle = c; g.globalAlpha = 1; g.fillRect(-42, -46, 84, 46);
  });
}
function sparkSprite(col) {
  return mfxBake('spk' + col, 72, 72, (g, w) => {
    g.translate(w / 2, w / 2);
    const a = g.createRadialGradient(0, 0, 1, 0, 0, 22);
    a.addColorStop(0, '#ffffff'); a.addColorStop(0.4, col + 'aa'); a.addColorStop(1, col + '00');
    g.fillStyle = a; g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 9; i++) {
      g.save(); g.rotate(i * Math.PI * 2 / 9 + (i % 2) * 0.2);
      const l = 22 + (i * 7 % 13);
      g.fillStyle = i % 3 ? '#ffd9a0' : '#ffffff';
      g.beginPath(); g.moveTo(9, -1.7); g.lineTo(l, 0); g.lineTo(9, 1.7); g.fill();
      g.restore();
    }
  });
}
// four different forks of lightning, stretched between two points
function boltStrip(col, v) {
  return mfxBake('arc' + col + v, 170, 56, (g, w, h) => {
    const rnd = i => { const s = Math.sin(i * 91.7 + v * 37.3) * 43758.5; return s - Math.floor(s); };
    const pts = [[8, h / 2]];
    for (let i = 1; i < 9; i++) pts.push([8 + i * (w - 16) / 9, h / 2 + (rnd(i) - 0.5) * 25 * Math.sin(i / 9 * Math.PI)]);
    pts.push([w - 8, h / 2]);
    const line = p => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
    g.lineJoin = g.lineCap = 'round';
    g.shadowColor = col; g.shadowBlur = 20;
    g.strokeStyle = col; g.lineWidth = 6; g.globalAlpha = 0.75; line(pts);
    for (const f of [3, 6]) { // side forks
      const [x, y] = pts[f], d = rnd(f + 20) > 0.5 ? 1 : -1;
      g.lineWidth = 2.4; line([[x, y], [x + 11, y + d * 9], [x + 17, y + d * 8], [x + 26, y + d * 17]]);
    }
    g.shadowBlur = 5; g.globalAlpha = 1; g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; line(pts);
  });
}
function drawArcStrip(x0, y0, x1, y1, col, v, thick) {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1;
  ctx.save();
  ctx.translate(x0, y0); ctx.transform(dx / d, dy / d, -dy / d, dx / d, 0, 0);
  const h = 56 * thick;
  ctx.drawImage(boltStrip(col, v & 3), -d * 0.05, -h / 2, d * 1.1, h);
  ctx.restore();
}
// the glaive as an orbiting BLADE, and the light it drags round the hull
function bladeSprite(col) {
  return mfxBake('bld' + col, 48, 48, (g, w) => {
    g.translate(w / 2, w / 2);
    const a = g.createRadialGradient(0, 0, 3, 0, 0, 23);
    a.addColorStop(0, col + '77'); a.addColorStop(1, col + '00');
    g.fillStyle = a; g.fillRect(-24, -24, 48, 48);
    g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(14, -6, 5, 17); g.quadraticCurveTo(3, 4, -7, 1); g.quadraticCurveTo(0, -7, 0, -20); g.closePath();
    const m = g.createLinearGradient(-6, -14, 10, 12);
    m.addColorStop(0, '#ffffff'); m.addColorStop(0.5, '#dfe6fa'); m.addColorStop(1, '#8f9cc4');
    g.fillStyle = m; g.fill();
    g.lineWidth = 1.6; g.strokeStyle = '#0a0f22'; g.stroke();
    g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(14, -6, 5, 17);
    g.lineWidth = 2.8; g.lineCap = 'round'; g.strokeStyle = col; g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(-1, 0, 2.6, 0, Math.PI * 2); g.fill();
  });
}
function swooshSprite(col) { // one blade's trail: a tapering crescent of light behind it
  return mfxBake('swo' + col, 160, 160, (g, w) => {
    g.translate(w / 2, w / 2);
    const N = 40, span = 1.45, R0 = 66;
    for (const [c, wide, a] of [[col, 11, 0.55], [col, 6.5, 0.6], ['#ffffff', 2.6, 0.9]]) {
      // one filled crescent per layer (no segment seams), faded by a cut along the arc
      g.save(); g.globalAlpha = a; g.fillStyle = c; g.beginPath();
      for (let i = 0; i <= N; i++) { const k = i / N, an = -k * span, r = R0 + wide / 2 * (1 - k); g.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
      for (let i = N; i >= 0; i--) { const k = i / N, an = -k * span, r = R0 - wide / 2 * (1 - k); g.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
      g.fill(); g.restore();
    }
    const f = g.createLinearGradient(R0, 0, Math.cos(span) * R0, -Math.sin(span) * R0);
    f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,0.95)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = f; g.fillRect(-80, -80, 160, 160);
  });
}
// `R` = { x, y, r, n, at(i) → { a, ready 0..1 } } — play and the proving shot
function drawRing(R, col, glow) {
  const own = skinArt('blade'), b = own ? own(col) : bladeSprite(col);
  if (glow && !own) {
    const s = swooshSprite(col), d = R.r * 160 / 66;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < R.n; i++) {
      const p = R.at(i);
      if (p.ready < 0.98) continue; // only a live blade drags light
      ctx.save(); ctx.translate(R.x, R.y); ctx.scale(1, 0.92); ctx.rotate(p.a);
      ctx.globalAlpha = R.alpha * 0.85; ctx.drawImage(s, -d / 2, -d / 2, d, d); ctx.restore();
    }
    ctx.restore();
  }
  for (let i = 0; i < R.n; i++) {
    const p = R.at(i);
    const k = p.ready, z = 56 * (0.3 + 0.7 * k);
    ctx.save();
    ctx.translate(R.x + Math.cos(p.a) * R.r, R.y + Math.sin(p.a) * R.r * 0.92);
    ctx.rotate(p.a + Math.PI); // the edge leads along the orbit
    ctx.globalAlpha = R.alpha * (k < 0.98 ? 0.22 + 0.3 * k : 1);
    ctx.drawImage(b, -z / 2, -z / 2, z, z);
    ctx.restore();
  }
}
// everything the merges draw over the field (under the ship)
function drawMergeFx() {
  if (!mergesOn()) return;
  const calm = SETTINGS.reduceFlash, rung = effectsLevel(), now = G.time;
  const px = G.paddle.x, py = shipY();
  ctx.save();
  // SCATTER: the cone of light, then sparks where pellets land
  const mu = (now - MFX.muzT) / 0.17;
  if (mu >= 0 && mu < 1 && !calm) {
    const s = 0.72 + 0.5 * mu;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (1 - mu) * (rung >= 2 ? 0.5 : 0.85);
    ctx.drawImage(muzzleSprite(mfxCol(MFX.muzEl)), px - 75 * s, py - 22 - 130 * s, 150 * s, 130 * s);
  }
  if (rung < 3) for (const h of MFX.hits) {
    const k = (now - h.t) / 0.17;
    if (k < 0 || k >= 1) continue;
    const z = (h.near ? 66 : 38) * (0.55 + 0.6 * k) * (calm ? 0.7 : 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k) * (calm ? 0.4 : 0.9);
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a);
    ctx.drawImage(sparkSprite(h.col), -z / 2, -z / 2, z, z); ctx.restore();
  }
  // CHAIN: live forks — the shape flickers, the path never moves
  for (const a of MFX.arcs) {
    const k = (now - a.t) / 0.24;
    if (k < 0 || k >= 1) continue;
    const e = 1 - k * k;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e * (calm ? 0.55 : 1);
    drawArcStrip(a.x0, a.y0, a.x1, a.y1, a.col, a.v + (calm ? 0 : Math.floor(k * 5)), 0.62 + 0.4 * e);
    if (rung < 2) {
      const r = 20 + 16 * k;
      ctx.globalAlpha = e * (calm ? 0.35 : 0.65);
      ctx.drawImage(glowDisc(a.col), a.x1 - r, a.y1 - r, r * 2, r * 2);
      ctx.globalAlpha = e * (calm ? 0 : 0.6);
      ctx.drawImage(glintSprite(), a.x1 - r * 0.55, a.y1 - r * 0.55, r * 1.1, r * 1.1);
    }
  }
  // BLADE RING: the slash at the cut
  if (upgN('bladering')) for (const c of MFX.cuts) {
    const k = c ? (now - c.t) / 0.22 : 1;
    if (k < 0 || k >= 1) continue;
    const an = Math.atan2(c.y - py, c.x - px) + Math.PI / 2, l = 34 + 34 * k;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k) * (calm ? 0.5 : 1);
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(an - 0.5 + k);
    ctx.drawImage(slashSprite(), -l, -9, l * 2, 18); ctx.restore();
    if (rung < 2) { const r = 14 + 22 * k; ctx.drawImage(glowDisc('#ff7fbf'), c.x - r, c.y - r, r * 2, r * 2); }
  }
  const st = (now - MFX.strikeT) / 0.5;
  if (st >= 0 && st < 1) { // the ring opens outward as it strikes
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ff9fd0'; ctx.globalAlpha = (1 - st) * 0.8; ctx.lineWidth = 5 * (1 - st) + 1;
    ctx.beginPath(); ctx.arc(px, py, ringRadius() * (1 + st * 1.9), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  if (MFX.arcs.length && now - MFX.arcs[0].t > 0.4) MFX.arcs.shift();
  if (MFX.hits.length && now - MFX.hits[0].t > 0.3) MFX.hits.shift();
}
function slashSprite() {
  return mfxBake('slash', 120, 18, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, w, 0);
    q.addColorStop(0, '#ff7fbf00'); q.addColorStop(0.5, '#ffd2ea'); q.addColorStop(1, '#ff7fbf00');
    g.fillStyle = q;
    g.beginPath(); g.moveTo(0, h / 2); g.quadraticCurveTo(w / 2, 0, w, h / 2); g.quadraticCurveTo(w / 2, h, 0, h / 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(w * 0.15, h / 2); g.quadraticCurveTo(w / 2, h * 0.3, w * 0.85, h / 2); g.quadraticCurveTo(w / 2, h * 0.7, w * 0.15, h / 2); g.fill();
  });
}
// the hull WEARS its merges: a flared bronze bore, two live coils, the ring
function mountSprite(kind) {
  return mfxBake('mnt_' + kind, 120, 100, (g, w, h) => {
    g.translate(w / 2, h / 2); g.lineJoin = 'round';
    const metal = (x0, x1, a, b, c) => { const m = g.createLinearGradient(x0, 0, x1, 0); m.addColorStop(0, a); m.addColorStop(0.4, b); m.addColorStop(1, c); return m; };
    if (kind === 'scatter') {
      g.fillStyle = metal(-15, 15, '#7a4319', '#ffcf8f', '#6b3812'); g.strokeStyle = '#1a0f0a'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-7, -8); g.lineTo(-8, -26); g.lineTo(-17, -45); g.lineTo(17, -45); g.lineTo(8, -26); g.lineTo(7, -8); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#2a1208'; g.beginPath(); g.ellipse(0, -45, 16, 4.6, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffd9a0'; g.lineWidth = 2.2; g.stroke();
      g.fillStyle = '#ff9a3c'; g.beginPath(); g.ellipse(0, -44.6, 9.5, 2.4, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffb35c'; g.lineWidth = 2; for (const y of [-14, -21]) { g.beginPath(); g.moveTo(-7.5, y); g.lineTo(7.5, y); g.stroke(); }
    } else {
      for (const s of [-1, 1]) {
        g.save(); g.translate(s * 45, -10);
        g.fillStyle = metal(-7, 7, '#28456e', '#cfeeff', '#1d3357'); g.strokeStyle = '#07101f'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(-5, 16); g.lineTo(-4, -8); g.lineTo(4, -8); g.lineTo(5, 16); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = '#7de8ff'; g.lineWidth = 2.2; for (const y of [-3, 3, 9]) { g.beginPath(); g.ellipse(0, y, 8, 2.6, 0, 0, Math.PI * 2); g.stroke(); }
        g.fillStyle = '#eafcff'; g.beginPath(); g.arc(0, -13, 5.2, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#7de8ff'; g.lineWidth = 2; g.stroke();
        g.restore();
      }
    }
  });
}
function drawMergeMounts(x, y, s, tilt, show) {
  if (!mergesOn()) return;
  const on = k => show ? show === k : !!upgN(k);
  if (!on('scatter') && !on('chainbolt')) return;
  const kick = Math.max(0, 1 - (G.time - MFX.muzT) / 0.16);
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s / 100, s / 100);
  if (on('scatter')) ctx.drawImage(mountSprite('scatter'), -60, -50 + 9 * kick, 120, 100);
  if (on('chainbolt')) {
    ctx.drawImage(mountSprite('coil'), -60, -50, 120, 100);
    if (!SETTINGS.reduceFlash && effectsLevel() < 3) { // the coils talk to each other over the hull
      const f = Math.floor(G.time * 14), beat = (G.time * 1.7) % 1;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = beat < 0.45 ? 0.95 : 0.35;
      drawArcStrip(-45, -23, 0, -42, '#7de8ff', f, 0.5); drawArcStrip(0, -42, 45, -23, '#7de8ff', f + 1, 0.5);
    }
  }
  ctx.restore();
}
function drawBladeRing() {
  if (!mergesOn() || !upgN('bladering') || !G.bladeRing || G.prove || (G.state !== 'play' && G.state !== 'serve' && G.state !== 'resolve')) return;
  const B = G.bladeRing, n = ringBlades();
  drawRing({ x: G.paddle.x, y: shipY(), r: ringRadius(), n, alpha: 1,
    at: i => ({ a: B.a + i * Math.PI * 2 / n, ready: 1 - Math.min(1, B.cd[i] / RING_RECHARGE) }) }, '#ff7fbf', effectsLevel() < 3);
}

// ---- THE MERGE, performed (drawProve hands over when o.kind === 'merge') ---
// Two family badges spiral in over the vessel, collide, and the weapon they
// became opens up on ghost targets. Same baked pieces as play.
const MERGE_PROVE_DUR = 3.3, MERGE_HIT = 0.92;
function drawMergeProve(o, u, fade, sx, sy, my, D, target) {
  const m = webMerge(o.key), cy = my - D * 0.52, col = m.color;
  const cols = m.paths.map(pk => PATHS[pk].color);
  const lighter = a => { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade * Math.max(0, Math.min(1, a)); };
  const plain = a => { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fade * Math.max(0, Math.min(1, a)); };
  const disc = (c, x, y, r) => ctx.drawImage(glowDisc(c), x - r, y - r, r * 2, r * 2);
  if (u < MERGE_HIT) { // the two families circle in, faster and closer
    const k = u / MERGE_HIT, e = k * k, r = 74 * (1 - e) + 5, a = -0.5 + e * 9;
    for (let i = 0; i < 2; i++) {
      const pk = m.paths[i], tier = PATHS[pk].tiers[1];
      for (let q = 5; q >= 0; q--) { // the comet tail
        const b = a - q * 0.17 + i * Math.PI, rr = r + q * 2.2;
        const x = sx + Math.cos(b) * rr, y = cy + Math.sin(b) * rr * 0.62;
        if (q) { lighter(0.55 * (1 - q / 6)); disc(cols[i], x, y, 20 - q * 2); }
        else {
          lighter(0.9); disc(cols[i], x, y, 32 + 10 * e);
          plain(1); const bd = iconBadge(tier.icon, cols[i], 15, 'lit'); ctx.drawImage(bd, x - bd.width / 2, y - bd.height / 2);
        }
      }
    }
    lighter(e * 0.8); disc('#ffffff', sx, cy, 10 + 26 * e);
  } else {
    const k = (u - MERGE_HIT) / 0.62;
    if (k < 1) { // the collision: one white beat, then light in every direction
      const e = 1 - Math.pow(1 - k, 3);
      lighter(1.15 - k * 1.3); disc('#ffffff', sx, cy, 40 + 100 * e);
      lighter(1 - k); disc(col, sx, cy, 70 + 130 * e);
      ctx.save(); ctx.translate(sx, cy); ctx.rotate(0.3 + e * 0.5);
      const z = 120 + 210 * e; ctx.drawImage(sparkSprite(col), -z / 2, -z / 2, z, z); ctx.restore();
      for (let i = 0; i < 3; i++) {
        const q = Math.max(0, k - i * 0.1);
        lighter((1 - q) * 0.95); ctx.strokeStyle = i === 2 ? '#ffffff' : cols[i]; ctx.lineWidth = 6 * (1 - q) + 1;
        ctx.beginPath(); ctx.ellipse(sx, cy, 24 + 150 * q, (24 + 150 * q) * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    const h = Math.min(1, (u - MERGE_HIT) / 0.62), into = Math.max(0, Math.min(1, (u - MERGE_HIT - 0.42) / 0.26));
    if (into < 1) { // the new weapon's badge, then down into the hull
      const s = (1 + 0.9 * Math.pow(1 - h, 3)) * (1 - 0.75 * into), y = cy + (sy - cy) * into * into;
      plain(1 - into * 0.6); const bd = iconBadge(m.icon, col, 78, 'lit'), z = s / 3; // baked at 3×: it is drawn huge at the hit
      ctx.drawImage(bd, sx - bd.width * z / 2, y - bd.height * z / 2, bd.width * z, bd.height * z);
    }
    const d = (u - MERGE_HIT - 0.68) / (MERGE_PROVE_DUR - MERGE_HIT - 0.68);
    if (d > 0) drawMergeDemo(o.key, d, u, sx, sy, my, D, target, lighter, plain);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fade;
}
function drawMergeDemo(key, d, u, sx, sy, my, D, target, lighter, plain) {
  const el = attackElement(), col = mfxCol(el);
  if (key === 'scatter') {
    const ts = [[-62, 0.8], [-33, 0.94], [0, 0.84], [33, 0.94], [62, 0.8]];
    const shot = (d * 2.4) % 1, n = Math.floor(d * 2.4), mu = shot / 0.22;
    if (mu < 1) { lighter(1 - mu); const s = 0.8 + 0.5 * mu; ctx.drawImage(muzzleSprite(col), sx - 75 * s, my + 8 - 130 * s, 150 * s, 130 * s); }
    const f = Math.min(1, shot / 0.62);
    ts.forEach(([ox, k], i) => {
      const hit = f >= k, tx = sx + ox * 1.0, ty = my - D * k;
      plain(1); target(tx, ty, n >= 1 && !hit ? 0 : hit ? (shot - k * 0.62) * 3 : 0, 12);
      if (!hit) { plain(1); const s = pelletSprite(col, i - 2, true); ctx.drawImage(s, sx + ox * f / k - 17, my - D * f - 17, 34, 54); }
      else { const h = (shot - k * 0.62) / 0.3; if (h < 1) { lighter(1 - h); const z = 60 * (0.6 + 0.6 * h); ctx.drawImage(sparkSprite(col), tx - z / 2, ty - z / 2, z, z); } }
    });
  } else if (key === 'chainbolt') {
    const ts = [[0, 0.62], [-58, 0.86], [34, 1.0], [84, 0.72]].map(([x, k]) => [sx + x, my - D * k]);
    const c = (d * 2) % 1, f = c / 0.3;
    if (f < 1) { plain(1); ctx.fillStyle = col; roundRect(sx - 4, my - D * 0.62 * f - 12, 8, 24, 4); ctx.fill(); ctx.fillStyle = '#ffffff'; roundRect(sx - 1.8, my - D * 0.62 * f - 8, 3.6, 15, 2); ctx.fill(); }
    ts.forEach(([x, y], i) => {
      const at = 0.3 + i * 0.07, h = (c - at) / 0.4;
      target(x, y, h > 0 ? Math.min(1, h) * 0.8 : 0, 14);
      if (h > 0 && h < 1) {
        if (i) { lighter(1 - h * h); drawArcStrip(ts[i - 1][0], ts[i - 1][1], x, y, '#7de8ff', i + Math.floor(h * 6), 1.15 - 0.4 * h); }
        lighter(1 - h); ctx.drawImage(glowDisc('#7de8ff'), x - 30, y - 30, 60, 60); ctx.drawImage(glintSprite(), x - 26, y - 26, 52, 52);
      }
    });
  } else {
    const fly = Math.max(0, (d - 0.66) / 0.34), a = u * 4.4;
    const shots = [[0.12, -0.7], [0.3, 0.5], [0.48, -0.1]]; // [cut time, side]
    for (const [t, s] of shots) {
      const an = -Math.PI / 2 + s, k = d / t, r = k < 1 ? 58 + 90 * (1 - k) : 58;
      const x = sx + Math.cos(an) * r, y = sy + Math.sin(an) * r;
      if (k < 1) { plain(1); ctx.fillStyle = '#ff5f6d'; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.stroke(); }
      else { const h = (d - t) / 0.16; if (h < 1) { lighter(1 - h); ctx.save(); ctx.translate(x, y); ctx.rotate(an + Math.PI / 2 - 0.4 + h); const l = 36 + 30 * h; ctx.drawImage(slashSprite(), -l, -10, l * 2, 20); ctx.restore(); ctx.drawImage(glowDisc('#ff7fbf'), x - 26, y - 26, 52, 52); } }
    }
    if (!fly) { ctx.globalCompositeOperation = 'source-over'; drawRing({ x: sx, y: sy, r: 48, n: 3, alpha: Math.min(1, d * 6), at: i => ({ a: a + i * Math.PI * 2 / 3, ready: 1 }) }, '#ff7fbf', true); }
    else for (let i = 0; i < 3; i++) { // the ring strikes
      const e = Math.min(1, fly * 1.25), tx = sx + (i - 1) * 62, ty = my - D * (i === 1 ? 0.92 : 0.78);
      plain(1); target(tx, ty, e >= 1 ? (fly - 0.8) * 4 : 0, 14);
      const x = sx + (tx - sx) * e, y = sy - 30 + (ty - sy + 30) * e;
      lighter(0.7); drawArcTrail(sx, sy - 30, x, y);
      plain(1); const b = bladeSprite('#ff7fbf'); ctx.save(); ctx.translate(x, y); ctx.rotate(e * 13); ctx.drawImage(b, -26, -26, 52, 52); ctx.restore();
    }
  }
}
function drawArcTrail(x0, y0, x1, y1) {
  ctx.strokeStyle = '#ff7fbf'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x1 + (x0 - x1) * 0.4, y1 + (y0 - y1) * 0.4); ctx.lineTo(x1, y1); ctx.stroke();
}
