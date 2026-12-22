'use strict';
// ============================================================
//  UPDATE
// ============================================================
function paddleW() {
  // classic VOLLEY capstone (HYPER / WIDE ARRAY) widens the paddle to cover more lanes
  const hyperWide = G.mode === 'classic' ? 0.15 * upgN('hyper') : 0;
  return G.paddle.w * (1 + 0.18 * upgN('wide') + hyperWide) * (G.fx_wide ? (1 + 0.35 * G.fx_wide.tier) : 1)
    * starterMod('paddle', 1);
}
// CLASSIC's answer to the junkie "upgrades never widen the hurtbox" rule:
// enemy fire only DAMAGES a fixed core around the paddle's center — width
// mods (WIDE power, the wide tier, Tailwind) grow the VISUAL paddle and its
// ball/catch reach, never the kill zone. The wings beyond the core DEFLECT
// shots (armor, not a target), so widening is always a pure upgrade.
// 0.42 × base width ≈ a 55 px half-core on the 130 px paddle — wide enough
// to feel honest at the center, small enough that an elite's 3-shot fan
// can no longer clip you with every prong at once.
function classicCoreHalf() {
  return Math.min(paddleW(), G.paddle.w * 0.84) / 2;
}
// ── AFT-021 P4: NAMED TIME DOMAINS ─────────────────────────────────────────
// The same gesture must produce the same weapon timing, always. Four named
// clocks, each with one job:
//   settingsScale — the player's explicit global speed choice (Chill/Turbo).
//     The one domain the WEAPON shares with the world, so charge fill and
//     bolt travel keep the same ratio at every setting.
//   hostileScale  — Slow-Mo drops and starter Chill. ENEMIES ONLY: a slow
//     you earned must never secretly slow your own bolts (the audit's
//     "charged shots lurch between speeds" finding).
//   cinematicScale — boss-defeat drama. Visual only; player projectiles
//     stay unscaled through the beat.
//   inputNow()    — wall time for tap-vs-hold intent (input.js).
// timeScale() (world/hostiles) composes all three; weaponScale() is the
// player weapon clock: charge fill, resonance, overcharge, heat, cadence,
// and projectile travel all ride it together.
function settingsScale() { return SETTINGS.speed; }
function hostileScale() { return (G.fx_slow ? 0.5 : 1) * (G.starterChillT > 0 ? 0.7 : 1); }
function cinematicScale() { return G.dramaticT > 0 ? 0.3 : 1; }
function timeScale() { return hostileScale() * settingsScale() * cinematicScale(); }
function weaponScale() { return settingsScale(); }
// Heavy Bolt's fast fill is an IDENTITY, cued on the pad. AFT-010's EASIER
// CHARGE TIMING assist multiplies here — its own knob, never folded into
// weaponScale (the one-weapon-clock invariant: charge fill and bolt travel
// must keep their ratio at every Game Speed).
// Owner playtest 2026-12-16 ("takes too long to charge for what it is worth"):
// the FLIGHT game's base fill 1.1 → 0.85s. HEAVY stays 0.8s and BLASTER keeps
// 1.1s — faster fills there put the J14 seed under its 19s floor and the
// L24/L27 BLASTER finale cells under 40s on the balance matrix.
function chargeFillTime() { return (SETTINGS.easyCharge ? 0.78 : 1) * (upgN('heavy') ? 0.8 : G.mode === 'junkie' ? 0.85 : 1.1); }
// Dialga's Roar of Time slows only the balls, not the player
function ballTimeScale() { return G.timeWarpT > 0 ? 0.55 : 1; }
// Dialga's TIME DILATION (Milestone 4): ONE shared metronome period drives both
// the enemy-shot lurch and the chrono-gear drip, so the whole board pulses in
// sync — a rhythm the pilot dodges ON, never a hidden speedup.
const TICK_PERIOD = 0.45;
// TIME DILATION scales enemy-shot DISPLACEMENT at integration time only — never
// the stored vx/vy. Lugia's TAILWIND mutates vx at the very same block (a real
// push); scaling displacement here keeps the two independent and stops shots
// desyncing on expiry. Shooter modes only; ball modes keep the ball-slow. First
// half of each period ×1.7, second half ×0.15 (avg ≈ 0.93 — no net speedup).
function enemyShotTimeScale() {
  if (G.timeWarpT <= 0 || G.mode === 'classic') return 1;
  return ((G.timeWarpClock || 0) % TICK_PERIOD) < TICK_PERIOD / 2 ? 1.7 : 0.15;
}
function scoreMult() {
  // RALLY MASTER's shooter translation: no ball rallies there, so the kill
  // combo carries its +50% score identity instead
  const comboAmp = (G.mode !== 'classic' && upgN('rally')) ? 1.5 : 1;
  return (G.fx_score ? 2 * G.fx_score.tier : 1)
    * (1 + Math.min(G.combo, 20) * 0.1 * comboAmp)
    * (G.modifier?.key === 'bounty' ? 2 : 1)
    * (1 + G.catchBonus) // legacy TRAINER'S BOND stacks stay honored forever
    * (1 + (G.medalScoreBonus || 0)) // AFT-007: mastery medals carry the score identity
    * starterMod('score', 1)
    * (1 + Math.min(G.combo, 20) * starterMod('comboScore', 0))
    * (1 + 0.06 * ((G.stacks && G.stacks.bell) || 0)) // SOOTHE BELL stacks
    * (1 - Math.min(0.3, 0.03 * stackN('fang'))); // VOID FANG's price
}

function tickEffects(dt) {
  G.livesMax = Math.max(G.livesMax || G.lives, G.lives); // health ring denominator tracks the peak
  // item clocks only BURN while the fight actually runs (owner request,
  // 2026-07-23): remaining duration survives the results screen, the draft
  // and the next serve, so a drop caught at the kill shot carries over
  const fighting = G.state === 'play';
  if (fighting) for (const k of ['fx_fire', 'fx_laser', 'fx_wide', 'fx_slow', 'fx_magnet', 'fx_score', 'fx_draco']) {
    if (G[k]) { G[k].t -= dt; if (G[k].t <= 0) G[k] = null; }
  }
  if (G.megaT > 0) {
    G.megaT = Math.max(0, G.megaT - dt);
    // AFT-021 P6: SURGE AFTERGLOW — a rank-2+ SURGE build keeps +30% bolt
    // damage for six seconds after every window closes (the path's bounded
    // damage conversion: intentional Surge timing extends its own payoff;
    // the L15 surge probe ran 130s vs the 66s median)
    if (G.megaT <= 0 && pathLvl('surge') >= 2) {
      G.afterglowT = 6;
      procName('afterglow', G.paddle.x, shipY() - 64, lex('MEGA AFTERGLOW'), '#ffd54f', 13);
    }
  }
  else if (G.state === 'play') gainMega(dt * starterMod('megaPassive', 0), 'passive');
  G.afterglowT = Math.max(0, (G.afterglowT || 0) - dt);
  G.starterChillT = Math.max(0, (G.starterChillT || 0) - dt);
  if (G.ballElement && fighting) {
    G.ballElementT -= dt;
    if (G.ballElementT <= 0) {
      G.ballElement = null;
      // SPACE JUNKIE: a temporary type change reverts to the pilot's base type
      if (G.mode === 'junkie' && G.state === 'play') {
        addFloater(G.paddle.x, shipY() - 52, 'BACK TO ' + typeLabel(pilotInfo().t) + (elementFams() ? '' : ' ' + typeWord()), TYPE_COLORS[pilotInfo().t], 12);
        tone(340, 0.14, 'sine', 0.04, -80);
      }
    }
  }
  // blaster heat cools slowly on its own, faster once fully overheated.
  // AFT-021 P4: heat rides the WEAPON clock so build (per shot, cadence-
  // driven) and cool keep their ratio at every speed setting.
  if (G.overheat > 0) {
    G.overheat -= dt * weaponScale();
    statsCoolTick(dt); // balance report: seconds of weapons-locked downtime
    if (G.overheat <= 0) { G.overheat = 0; G.heat = 0.3; }
  } else {
    // vents on a pause — but slower than sustained fire builds, so holding the
    // trigger (or spamming the charge shot) really can cook the barrel.
    // AFT-022 F1: while the auto-fire assist is VENTING it cools at double
    // rate — an active vent, not a passive pause — so the breathing cycle
    // (and the cool-barrel charge windows the matrix calibrated against)
    // matches the old overheat rhythm without the lockout.
    const ventBoost = G.autoVent ? autofireVentCool() : 1;
    G.heat = Math.max(0, G.heat - dt * weaponScale() * ventBoost * (G.mode === 'junkie' ? (preset().heatCool || 0.28) : 0.22));
  }
  G.gustT = Math.max(0, G.gustT - dt);
  // TIME DILATION metronome (Dialga): a dedicated, deterministic accumulator so
  // every enemy shot lurches on ONE square wave and an audible tick lands at
  // each period start. Resets when the warp lapses, so a fresh cast always
  // opens on the fast downbeat (phase 0).
  if (G.timeWarpT > 0) {
    const prevClock = G.timeWarpClock || 0;
    G.timeWarpClock = prevClock + dt;
    if (G.mode !== 'classic' && Math.floor(G.timeWarpClock / TICK_PERIOD) !== Math.floor(prevClock / TICK_PERIOD))
      tone(1500, 0.03, 'square', 0.03); // metronome click — base tone bus, no new SFX machinery
  } else G.timeWarpClock = 0;
  G.timeWarpT = Math.max(0, G.timeWarpT - dt);
  G.reactiveCD = Math.max(0, (G.reactiveCD || 0) - dt); // REACTIVE OVERDRIVE regrow clock
  // ---- FUSION / APEX clocks ----
  G.wallCD = Math.max(0, (G.wallCD || 0) - dt);         // BULWARK rebuild floor
  G.cataCD = Math.max(0, (G.cataCD || 0) - dt);         // CATACLYSM cooldown
  G.regenLockT = Math.max(0, (G.regenLockT || 0) - dt); // IMMORTAL regen stall
  G.lanceT = Math.max(0, (G.lanceT || 0) - dt);         // classic lance window
  if (G.novaStage || G.novaT > 0) {                     // HYPERNOVA stream break
    G.novaT -= dt;
    if (G.novaT <= 0 || G.megaT <= 0) { G.novaT = 0; G.novaStage = 0; G.novaN = 0; }
  }
  if (upgN('warmachine')) G.railPressure = Math.max(0, G.railPressure - dt * 0.02);
  // VICTORY FORMATION: while the squadron flies, wingmates attack every second
  if (G.squadT > 0 && G.state === 'play') {
    G.squadT -= dt;
    G.squadCD -= dt;
    if (G.squadCD <= 0) {
      G.squadCD = 1;
      const el = attackElement();
      for (const dir of [-1, 1]) {
        G.missiles.push({ x: G.paddle.x + dir * 42, y: shipY() + 4,
          vx: dir * 170, vy: -250, tier: 1, drone: true, element: el });
      }
      tone(700, 0.05, 'sine', 0.03, 140);
    }
  }
  // ELEMENTAL ASCENSION (superskill): during Mega the live element retunes
  // every 1.5s to counter the most common enemy type on screen. The retune is
  // a normal timed override, so Mega's end lets it lapse back naturally.
  if (upgN('ascension') && G.megaT > 0 && G.state === 'play') {
    G.ascendT -= dt;
    if (G.ascendT <= 0) {
      G.ascendT = 1.5;
      const counts = {};
      for (const br of G.bricks) if (!br.dead && !br.dormant && !br.barrier) counts[br.poke.t] = (counts[br.poke.t] || 0) + 1;
      const dom = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
      const counter = dom && typeCounters(dom)[0];
      if (counter) {
        if (counter !== attackElement()) {
          procName('ascension', G.paddle.x, shipY() - 66, 'ASCENSION · ' + typeLabel(counter), TYPE_COLORS[counter], 12);
          shimmerFx(G.paddle.x, shipY(), TYPE_COLORS[counter], 26);
          sparkle(G.paddle.x, shipY() - 20, 4, false);
        }
        G.ballElement = counter;
        G.ballElementT = Math.max(G.ballElementT, 2.2);
        G.resistStreak = 0;
      }
    }
  } else if (G.megaT <= 0) G.ascendT = 0;
  G.veilHintCD = Math.max(0, (G.veilHintCD || 0) - dt);
  G.chargeHintCD = Math.max(0, (G.chargeHintCD || 0) - dt);
}

// ball-only power-ups make no sense in the no-ball shooter modes — swap them
// for shooter-useful equivalents at drop time. Multiball's stand-in is DRACO
// MISSILES, but homing missiles trivialise region 1's small 1-hp flocks (the
// two hinted "CATCH!" drops made them near-guaranteed) — so the first region
// swaps to a score star instead and draco waits for tankier waves.
// (modePowerRaw is the pure remap; modePower also records the drop)
function modePower(p) {
  if (!p || !p.key) return p;
  const out = modePowerRaw(p);
  // AFT-008: every type-keyed drop routes through here — record the POST-remap
  // key so the matrix can audit which power families flood a mode
  if (out && out.key) statsDrop(out.key);
  return out;
}
function modePowerRaw(p) {
  if (!p || !p.key) return p;
  // classic no longer has a paddle gun, so a LASER drop would be dead — hand out
  // a MULTIBALL instead (fun, calm, and on-theme for the ball-first game).
  const out = (() => {
    if (G.mode === 'classic') return p.key === 'laser' ? POWERS.multi : p;
    // §9.9 drop audit: ghost/dark/poison ALL feed `multi`, and multi→draco
  // alone flooded whole acts (57% of Act II drops in the closeout matrix).
  // Alternating the remap by region halves the family's share.
  const swap = { multi: regionIdx(G.level) >= 1 ? (regionIdx(G.level) % 2 ? 'draco' : 'star') : 'star', magnet: 'shield', warp: 'star' };
    return swap[p.key] ? POWERS[swap[p.key]] : p;
  })();
  return out;
}

// ---- ENEMY FIRE DIRECTOR -------------------------------------------------
// Every spawned attack is an authored VOLLEY with a visual kind and a threat
// class. This is the balance boundary between "a ton of little shots" and "one
// huge shot": spectacle may change radically while the active danger remains
// budgeted. The sequence id also stops micro swarms from feeding defensive
// Fusion powers once per pellet.
let ENEMY_VOLLEY_SEQ = 1;
function nextEnemyVolley() {
  ENEMY_VOLLEY_SEQ = (ENEMY_VOLLEY_SEQ + 1) % 1000000000;
  return ENEMY_VOLLEY_SEQ;
}
function enemyShotClass(key) { return SHOT_CLASSES[key] || SHOT_CLASSES.standard; }
function spawnEnemyShot(opts = {}) {
  if (G.mode === 'classic') return null; // BREAKER is calm — no enemy fire ever
  if (!combatIsLive()) return null; // AFT-021 P1: hostile fire exists only in live combat
  if (G.enemyShots.length >= 140) return null; // mobile-safe hard ceiling
  const classKey = opts.classKey || (opts.heavy ? 'heavy' : 'standard');
  const C = enemyShotClass(classKey);
  const s = Object.assign({
    x: 0, y: 0, vx: 0, vy: 0, age: 0,
    classKey, kind: opts.kind || projectileKindFor(opts.species, opts.type),
    visualR: C.visualR, hitR: C.hitR, r: C.visualR,
    threat: C.threat, interceptHP: C.interceptHP, interceptMax: C.interceptHP,
    tail: C.tail, heavy: !!C.heavy,
    volleyId: opts.volleyId == null ? nextEnemyVolley() : opts.volleyId,
  }, opts);
  // Class safety fields win over legacy r/heavy values unless an authored
  // pattern explicitly supplies the new visualR/hitR properties.
  s.visualR = opts.visualR == null ? C.visualR : opts.visualR;
  s.hitR = opts.hitR == null ? C.hitR : opts.hitR;
  s.r = s.visualR;
  s.threat = opts.threat == null ? C.threat : opts.threat;
  s.interceptHP = opts.interceptHP == null ? C.interceptHP : opts.interceptHP;
  s.interceptMax = s.interceptHP;
  s.heavy = opts.heavy == null ? !!C.heavy : !!opts.heavy;
  G.enemyShots.push(s);
  if (classKey === 'massive') {
    tone(105, 0.18, 'sawtooth', 0.045, 45);
  }
  return s;
}
function activeEnemyThreat() {
  let n = 0;
  for (const s of G.enemyShots) if (!s.dead) n += s.threat || 1;
  for (const t of G.telegraphs) if (!t.boss) n += t.threat || 0;
  return n;
}

function starEnemyPattern(src) {
  const ri = regionIdx(G.level);
  const rank = Math.max(0, src.attackRank == null ? (src.elite || 0) : src.attackRank);
  const kind = projectileKindFor(src.poke.id, src.poke.t);
  const roll = gameRand();
  // Explicit elites own heavy fire. HP is intentionally absent from this
  // decision: a tanky rank-and-file enemy remains a readable rank-and-file.
  if (rank >= 3) return { classKey: 'heavy', kind, count: 3, spread: 0.28, aimed: true, speedMul: 0.68 };
  if (rank >= 2) return { classKey: 'heavy', kind, count: 1, spread: 0, aimed: true, speedMul: 0.72 };
  // AFT-023: ACE pressure is PATTERN COMBINATIONS, never extra health — a
  // heavy spearhead rides in with two micro escorts (threat 3.0, inside
  // Ace's ×1.245 concurrency headroom), so higher difficulty reads as
  // denser formations to weave, not spongier targets.
  const ace = SETTINGS.preset === 'hard';
  if (ace && ri >= 3 && roll >= 0.68 && roll < 0.82) {
    return { classKey: 'heavy', kind, count: 1, spread: 0, aimed: true, speedMul: 0.66,
      escorts: { classKey: 'micro', count: 2, spread: 0.3, speedMul: 0.78 } };
  }
  // The late game alternates swarm and siege instead of stacking both. One
  // massive shot costs about the same as a twelve-pellet micro formation.
  // AFT-023: the massive siege shot now ENTERS a region earlier with a
  // longer telegraph, then tightens — the old r7 cliff went from zero
  // massive fire to 24% in one stage (the "sudden lethal burst" report).
  if (ri >= 6 && roll < (ri >= 7 ? 0.24 : 0.12)) {
    return { classKey: 'massive', kind, count: 1, spread: 0, aimed: ri >= 8, speedMul: 0.44,
      warn: ri >= 7 ? 0.9 : 1.15 };
  }
  if (ri >= 5 && roll < 0.68) {
    return { classKey: 'micro', kind, count: Math.min(12, 4 + ri + (ace ? 2 : 0)), spread: 0.13,
      aimed: ri >= 6, speedMul: 0.72 };
  }
  if (ri >= 2) {
    return { classKey: roll < 0.24 ? 'heavy' : 'standard', kind,
      count: roll < 0.24 ? 1 : (ri >= 4 ? 3 : 2), spread: 0.18,
      aimed: ri >= 3, speedMul: roll < 0.24 ? 0.62 : 0.9 };
  }
  return { classKey: 'micro', kind, count: ri === 0 ? 1 : 2, spread: 0.2,
    aimed: false, speedMul: 0.72 };
}
function patternThreat(P) {
  let t = enemyShotClass(P.classKey).threat * P.count;
  if (P.escorts) t += enemyShotClass(P.escorts.classKey || 'micro').threat * P.escorts.count; // AFT-023: combo volleys price their escorts
  return t;
}
function spawnStarEnemyPattern(src, P, bx, by, d, volleyId) {
  // PROTECT OBJECTIVES: while an escort/relay friendly is alive, every 2nd
  // AIMED MICRO volley redirects its aim onto the friendly instead of the
  // pilot — the swarm splits its attention. This REDIRECTS aim only (never
  // adds shots — the threat budget is untouched); heavy fire keeps hunting
  // the player, so interception is the friendly's counterplay and dodging
  // stays yours.
  let aimX = G.paddle.x, aimY = shipY();
  const fr = (G.objective && G.objective.friendly)
    || (G.friendlyList && G.friendlyList[0]) || null; // woken clocks draw fire too
  if (fr && !fr.dead && fr.fhp > 0 && P.aimed && P.classKey === 'micro') {
    G.redirN = (G.redirN || 0) + 1; // G-scoped: friendlies exist outside objectives now
    if (G.redirN % 2 === 0) { aimX = fr.bx + G.fx; aimY = fr.by + G.fy; }
  }
  const base = P.aimed ? Math.atan2(aimY - by, aimX - bx) : Math.PI / 2;
  const sp = (225 + d.lv * 14) * d.shotSpeed * P.speedMul;
  for (let i = 0; i < P.count; i++) {
    const off = (i - (P.count - 1) / 2) * P.spread;
    spawnEnemyShot({ x: bx, y: by, vx: Math.cos(base + off) * sp, vy: Math.sin(base + off) * sp,
      type: src.poke.t, species: src.poke.id, kind: P.kind, classKey: P.classKey, volleyId,
      wave: P.classKey === 'micro' && regionIdx(G.level) >= 4 ? 10 + regionIdx(G.level) * 2 : 0,
      wavePhase: i * 0.8 });
  }
  // AFT-023 ACE combo volleys: the spearhead's escorts fly the same volley
  // (one budget entry — patternThreat prices them together), flanking wide
  // so the weave is a formation to read, never a pincer ambush
  if (P.escorts) {
    const E = P.escorts;
    const esp = (225 + d.lv * 14) * d.shotSpeed * (E.speedMul || 0.78);
    for (let i = 0; i < E.count; i++) {
      const off = (i === 0 ? -1 : 1) * (E.spread || 0.3);
      spawnEnemyShot({ x: bx, y: by, vx: Math.cos(base + off) * esp, vy: Math.sin(base + off) * esp,
        type: src.poke.t, species: src.poke.id, kind: P.kind, classKey: E.classKey || 'micro', volleyId,
        wave: 0, wavePhase: i * 0.8 });
    }
  }
}

function spawnBossAngles(br, bx, by, d, spec) {
  if (spec.classKey === 'massive' && G.enemyShots.some(s => !s.dead && s.classKey === 'massive')) {
    spec = Object.assign({}, spec, { classKey: 'micro', count: Math.min(3, spec.count || 1), speedMul: 0.82 });
  }
  const volleyId = nextEnemyVolley();
  const aim = spec.base == null ? Math.atan2(shipY() - by, G.paddle.x - bx) : spec.base;
  const count = spec.count || 1, spread = spec.spread || 0;
  const sp = (spec.speed || (195 + d.lv * 9)) * d.shotSpeed * (spec.speedMul || 1);
  for (let i = 0; i < count; i++) {
    const a = aim + (i - (count - 1) / 2) * spread;
    spawnEnemyShot({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      boss: true, type: br.poke.t, species: br.poke.id,
      kind: spec.kind || projectileKindFor(br.poke.id, br.poke.t),
      classKey: spec.classKey || 'standard', volleyId,
      turn: spec.turn || 0, wave: spec.wave || 0, wavePhase: i * 0.9 });
  }
}

// CHANNEL PUNISH (Milestone 4): an uninterrupted desperation channel resolves
// into a warned column pattern. ALL patterns reuse G.columnStrikes (the single
// lane-danger primitive) with the standard warn→strike lifecycle; only the
// original five-simultaneous behaviour (BIT-IDENTICAL), `sweep` is Lugia's
// traveling wall, `clock` is Dialga's rotating safe lane (Part 2).
function spawnChannelPunish(boss, pattern, params) {
  // Optional per-boss data (SKIN.bossChannels[].params) tunes shared geometry —
  // count / width / gap / warn multiplier / bounce / column color. Absent
  // Lugia / Dialga) stay BIT-IDENTICAL.
  const P = params || {};
  const color = P.color || '#ff5cf0';
  if (pattern === 'sweep') {
    // AEROBLAST (Lugia): 5 columns fired SEQUENTIALLY as a traveling wall the
    // pilot races. Direction mirrors which half the boss occupies — it sweeps
    // AWAY from the boss's side so the far lane opens first. Same total danger
    // as `columns`, staggered warn times encode the left→right (or →left) read.
    // `count`/`gap`/`w`/`warnMul` are data; `bounce` fires a second reverse pass
    // (Koraidon's stampede that charges back — 2×count strikes, same lanes).
    const n = P.count || 5, span = W / n, gap = P.gap || 0.28, warnMul = P.warnMul || 1;
    const w = P.w != null ? P.w : Math.min(64, span * 0.42);
    const leftToRight = (boss.bx + G.fx) < W / 2;
    for (let i = 0; i < n; i++) {
      const idx = leftToRight ? i : (n - 1 - i);
      G.columnStrikes.push({ x: span * (idx + 0.5), w,
        warn: (1.05 + i * gap) * warnMul, strike: 0.42, color });
    }
    if (P.bounce) for (let i = 0; i < n; i++) {
      const idx = leftToRight ? (n - 1 - i) : i; // reverse lane order on the return
      G.columnStrikes.push({ x: span * (idx + 0.5), w,
        warn: (1.05 + (n + i) * gap) * warnMul, strike: 0.42, color });
    }
    return;
  }
  if (pattern === 'rain') {
    // FUSION BOLT (Zekrom): a thunderstorm — `count` NARROW columns in DISTINCT
    // lanes firing in quick sequence. Each lane warns before its own strike and
    // no lane repeats, so it reads despite the short individual warns. Lanes are
    // drawn by precomputing a random key per lane then SORTING by that key —
    // gameRand() is never called inside the comparator (sim-determinism invariant).
    const count = P.count || 7, gap = P.gap || 0.16;
    const lanes = Math.max(count, Math.floor(W / 64)), span = W / lanes;
    const w = P.w != null ? P.w : Math.min(40, span * 0.6);
    const keyed = [];
    for (let i = 0; i < lanes; i++) keyed.push({ i, k: gameRand() });
    keyed.sort((a, b) => a.k - b.k);
    for (let j = 0; j < count; j++) G.columnStrikes.push({
      x: span * (keyed[j].i + 0.5), w, warn: 0.7 + j * gap, strike: 0.3, color });
    return;
  }
  if (pattern === 'pincer') {
    // (Yveltal) the wings close: `count` (even) columns fire in PAIRS from the
    // outer edges inward, the center pair LAST behind a wider warn (warnMul on
    // the final pair). Escape is through the recently-struck outer lanes.
    const n = P.count || 6, span = W / n, warnMul = P.warnMul || 1.35;
    const w = P.w != null ? P.w : Math.min(64, span * 0.42);
    const pairs = Math.floor(n / 2);
    for (let p = 0; p < pairs; p++) {
      const last = p === pairs - 1, warn = (0.9 + p * 0.26) * (last ? warnMul : 1);
      G.columnStrikes.push({ x: span * (p + 0.5), w, warn, strike: 0.42, color });
      G.columnStrikes.push({ x: span * (n - 1 - p + 0.5), w, warn, strike: 0.42, color });
    }
    return;
  }
  if (pattern === 'clock') {
    // ROAR OF TIME (Dialga): six lanes around the arena strike CLOCKWISE in
    // sequence — exactly one lane fires per beat, so the pilot always has a
    // single readable safe slot that ROTATES one lane per strike (the same
    // escape-spoke read as a phase shockwave). The clock hand starts just past
    // the pilot and sweeps around, hitting the pilot's OWN lane LAST — so the
    // safe lane "starts at the pilot's current column."
    const n = 6, span = W / n;
    const p = Math.max(0, Math.min(n - 1, Math.floor(G.paddle.x / span)));
    for (let i = 0; i < n; i++) {
      const lane = (p + 1 + i) % n; // clockwise from past the pilot; pilot's lane is i === n-1
      G.columnStrikes.push({ x: span * (lane + 0.5), w: Math.min(60, span * 0.4),
        warn: 1.05 + i * 0.26, strike: 0.4, color });
    }
    return;
  }
  // it also serves WIDE-beam variants (Lunala: fewer, wider, longer-warned).
  const n = P.count || 5, span = W / n, warnMul = P.warnMul || 1;
  const w = P.w != null ? P.w : Math.min(64, span * 0.42);
  for (let i = 0; i < n; i++) G.columnStrikes.push({
    x: span * (i + 0.5), w, warn: 1.05 * warnMul, strike: 0.42, color });
}

// Regular boss fire is species-authored. Signature abilities still interrupt
// identity instead of falling back to one magenta spiked ball.
function spawnBossFire(br, bx, by, d, tg) {
  const id = br.poke.id, phase = br.phase || 1, last = bossLastStand(br);
  if (br.secretBoss) {
    spawnBossAngles(br, bx, by, d, phase >= 3
      ? { kind: 'mirage', classKey: 'massive', count: 1, speedMul: 0.44, turn: 0.14 }
      : { kind: 'mirage', classKey: 'standard', count: phase >= 2 ? 5 : 3, spread: 0.26, speedMul: 0.68 });
    return;
  }
  if (tg.fan) {
    spawnBossAngles(br, bx, by, d, { count: 5, spread: 0.24, classKey: 'standard' });
    return;
  }
  // THE FIRST DREAM (realm-1 coda): the mythic MIRRORS the player's weapon
  // — a slow, readable dream version of whatever you've been firing. A
  // recent charge is answered by one heavy dream orb; sustained fire by a
  // gentle three-bolt fan in your own spread. Abilities/channels untouched.
  if (br.mythic && G.finale && G.finale.format === 'ladder' && G.finale.realm === 0 && !br.secretBoss) {
    const base = Math.atan2(shipY() - by, G.paddle.x - bx);
    const sp = (170 + d.lv * 8) * d.shotSpeed * 0.8;
    const kind = projectileKindFor(id, br.poke.t);
    const vid = nextEnemyVolley();
    const charged = (G.time - (G.lastChargeT ?? -99)) < 4 && G.lastChargeT != null;
    if (charged) {
      spawnEnemyShot({ x: bx, y: by, vx: Math.cos(base) * sp * 0.72, vy: Math.sin(base) * sp * 0.72,
        boss: true, type: br.poke.t, species: id, kind, classKey: 'heavy', volleyId: vid });
    } else {
      for (let i = -1; i <= 1; i++) {
        const a = base + i * 0.2;
        spawnEnemyShot({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          boss: true, type: br.poke.t, species: id, kind, classKey: 'micro', volleyId: vid });
      }
    }
    return;
  }
  switch (id) {
    case 150:
      spawnBossAngles(br, bx, by, d, phase >= 2
        ? { kind: 'prism', classKey: 'heavy', count: 1, speedMul: 0.68 }
        : { kind: 'prism', classKey: 'micro', count: 3, spread: 0.2, speedMul: 1.05 }); break;
    case 249: // Lugia: hollow Aeroblast rings
      spawnBossAngles(br, bx, by, d, { kind: 'aeroring', classKey: phase >= 2 ? 'heavy' : 'standard',
        count: phase >= 2 ? 2 : 1, spread: 0.42, speedMul: 0.62, wave: 18 }); break;
    case 384: // Rayquaza: scale stream → emerald comet
      spawnBossAngles(br, bx, by, d, phase >= 2
        ? { kind: 'comet', classKey: 'heavy', count: 1, speedMul: 0.74 }
        : { kind: 'comet', classKey: 'micro', count: 5, spread: 0.11, speedMul: 1.08 }); break;
    case 483: // Dialga: rotating clock hands and suspended crystals
      spawnBossAngles(br, bx, by, d, { kind: 'time', classKey: phase >= 2 ? 'heavy' : 'standard',
        count: phase >= 2 ? 3 : 2, spread: Math.PI * 2 / (phase >= 2 ? 3 : 2),
        base: G.swayT * (phase >= 2 ? -0.62 : 0.55), speedMul: 0.55, turn: phase >= 2 ? -0.22 : 0.18 }); break;
    case 644: // Zekrom: needle tell → huge plasma bolt
      spawnBossAngles(br, bx, by, d, phase >= 2
        ? { kind: 'plasma', classKey: 'massive', count: 1, speedMul: 0.48 }
        : { kind: 'needle', classKey: 'micro', count: 5, spread: 0.09, speedMul: 1.35 }); break;
    case 717: // Yveltal: black feathers close around an Oblivion crescent
      spawnBossAngles(br, bx, by, d, phase >= 2
        ? { kind: 'crescent', classKey: 'heavy', count: 3, spread: 0.34, speedMul: 0.72 }
        : { kind: 'feather', classKey: 'micro', count: 5, spread: 0.18 }); break;
    case 792: // Lunala: moon phases and an eclipse disc
      spawnBossAngles(br, bx, by, d, phase >= 2
        ? { kind: 'eclipse', classKey: 'massive', count: 1, speedMul: 0.42, turn: 0.18 }
        : { kind: 'crescent', classKey: 'standard', count: 3, spread: 0.3, speedMul: 0.75 }); break;
    case 890: // Eternatus: toxic perimeter rain OR the cannon, never both.
      // VENOM CYSTS thicken the rain: while any cyst lives it fires 9 not 7
      // (mirrors Zekrom's BOLT STRIKE reading live conduits, case 644).
      spawnBossAngles(br, bx, by, d, phase >= 2
        ? { kind: 'cannon', classKey: 'massive', count: 1, base: Math.PI / 2, speedMul: 0.48 }
        : { kind: 'toxic', classKey: 'micro', count: G.enemyShots.some(s => s.cyst && !s.dead) ? 9 : 7,
            spread: 0.11, base: Math.PI / 2, speedMul: 0.86 }); break;
    case 1007: // Koraidon: dash rubble → sun wheel
      spawnBossAngles(br, bx, by, d, phase >= 2
        ? { kind: 'sunwheel', classKey: 'massive', count: 1, speedMul: 0.46 }
        : { kind: 'shock', classKey: 'standard', count: 3, spread: 0.25, speedMul: 0.78 }); break;
    case 151:
      spawnBossAngles(br, bx, by, d, { kind: 'bubble', classKey: 'micro', count: last ? 7 : 5,
        spread: 0.23, speedMul: 0.72, turn: last ? 0.24 : 0.12 }); break;
    case 251: // Celebi: seed pods bloom through a slow spiral
      spawnBossAngles(br, bx, by, d, { kind: 'seed', classKey: phase >= 3 ? 'heavy' : 'standard',
        count: phase >= 3 ? 3 : 2, spread: 0.42, speedMul: 0.58, turn: 0.28 }); break;
    case 385: // Jirachi: falling stars between Doom Desire lanes
      spawnBossAngles(br, bx, by, d, { kind: 'star', classKey: 'micro', count: last ? 8 : 5,
        spread: 0.12, speedMul: 0.9 }); break;
    case 491: // Darkrai: sleep wisps curve toward your previous lane
      spawnBossAngles(br, bx, by, d, { kind: 'wisp', classKey: phase >= 3 ? 'heavy' : 'standard',
        count: phase >= 3 ? 3 : 2, spread: 0.32, speedMul: 0.62, turn: -0.2 }); break;
    case 494: // Victini: V-shaped flame wake
      spawnBossAngles(br, bx, by, d, { kind: 'ember', classKey: phase >= 3 ? 'heavy' : 'micro',
        count: phase >= 3 ? 3 : 5, spread: 0.24, speedMul: 0.95 }); break;
    case 719: // Diancie: large facets flanked by small shards
      spawnBossAngles(br, bx, by, d, { kind: 'crystal', classKey: phase >= 3 ? 'heavy' : 'standard',
        count: phase >= 3 ? 3 : 2, spread: 0.34, speedMul: 0.64 }); break;
    case 802: // Marshadow: rhythmic punch combo
      spawnBossAngles(br, bx, by, d, { kind: 'fist', classKey: last ? 'heavy' : 'standard',
        count: last ? 1 : 4, spread: last ? 0 : 0.1, speedMul: last ? 0.7 : 1.25 }); break;
    case 893: // Zarude: curved vine lashes
      spawnBossAngles(br, bx, by, d, { kind: 'vine', classKey: phase >= 3 ? 'heavy' : 'standard',
        count: phase >= 3 ? 3 : 2, spread: 0.44, speedMul: 0.62, turn: 0.22 }); break;
    case 1025: // Pecharunt: one mochi with puppet droplets
      spawnBossAngles(br, bx, by, d, phase >= 3
        ? { kind: 'mochi', classKey: 'heavy', count: 1, speedMul: 0.56, wave: 18 }
        : { kind: 'toxic', classKey: 'micro', count: 6, spread: 0.2, speedMul: 0.78 }); break;
    default:
      spawnBossAngles(br, bx, by, d, { classKey: last ? 'heavy' : 'standard',
        count: last ? 3 : phase >= 2 ? 2 : 1, spread: 0.3, speedMul: last ? 0.72 : 0.9 });
  }
}

function shieldGeneratorFor(br) {
  if (!br || br.behavior === 'shield') return null;
  return G.bricks.find(g => !g.dead && g.behavior === 'shield' &&
    Math.abs(g.row - br.row) <= 1 && Math.abs(g.col - br.col) <= 1);
}
function behaviorDrop(br) {
  const ks = Object.keys(POWERS).filter(k => k !== 'pokeball');
  const p = modePower(POWERS[ks[Math.floor(gameRand() * ks.length)]] || POWERS.star);
  G.powerups.push({ x: br.bx + G.fx, y: br.by + G.fy, vy: 105, p, srcType: br.poke.t, rot: 0, hint: true });
}
function triggerBrickBehavior(br) {
  if (br.behavior === 'treasure') behaviorDrop(br);
  if (br.behavior === 'split') {
    for (const side of [-1, 1]) {
      G.bricks.push({
        bx: br.bx + side * br.w * 0.23, by: br.by, hx: br.hx + side * br.w * 0.23, hy: br.hy,
        row: br.row, col: br.col + side * 0.2, w: br.w * 0.45, h: br.h * 0.72,
        hp: 1, maxHp: 1, miniBrick: true, armored: false,
        poke: { ...br.poke }, flash: 0, wobble: br.wobble + side,
      });
    }
    setAnnounce('multi', '#90caf9', 'BRICK SPLIT!', 'TWO SMALL TARGETS ENTERED THE WALL', 1.5);
  }
  if (['bomb', 'volatile', 'reactor'].includes(br.behavior)) {
    const radius = br.behavior === 'reactor' ? 150 : 105;
    const bx = br.bx + G.fx, by = br.by + G.fy;
    burst(bx, by, br.behavior === 'reactor' ? '#ffd740' : '#ff7043', 32, 360, 0.75);
    ringFx(bx, by, '#fff3e0', 8, radius, 4, 0.45);
    if (br.behavior === 'reactor') behaviorDrop(br);
    for (const other of G.bricks.slice()) {
      if (other.dead || other === br || other.isBoss) continue;
      const ox = other.bx + G.fx, oy = other.by + G.fy;
      if (Math.hypot(ox - bx, oy - by) <= radius) damageBrick(other, 1, ox, oy, 'fire', { behavior: true, ignoreShield: true });
    }
  }
}

// Starter follow-up attacks pick nearby live targets and are marked so they
// cannot recursively trigger another chain, quake, crit, or corrosion hit.
function starterStrikeTargets(source, count, dmg, element, color, label) {
  const sx = source.bx + G.fx, sy = source.by + G.fy;
  const targets = G.bricks.filter(b => !b.dead && b !== source && !b.barrier)
    .sort((a, b) => Math.hypot(a.bx + G.fx - sx, a.by + G.fy - sy) - Math.hypot(b.bx + G.fx - sx, b.by + G.fy - sy))
    .slice(0, count);
  if (!targets.length) return;
  ringFx(sx, sy, color, 5, 74, 3, 0.34);
  procName('strike:' + label, sx, sy - source.h / 2 - 12, label, color, 12);
  for (const target of targets) {
    const tx = target.bx + G.fx, ty = target.by + G.fy;
    ringFx(tx, ty, color, 3, 30, 2, 0.25);
    damageBrick(target, dmg, tx, ty, element, { starterChain: true });
  }
}

function damageBrick(br, dmg, sx, sy, element, meta = {}) {
  if (!br || br.dead) return;
  if (br.friendly) return; // PROTECT-objective allies take no player damage (any path)
  if (br.isBoss || br.subBoss) bossLogEngage(br); // AFT-013: first engagement = MET (passive observer)
  if (br.isBoss && br.phaseT > 0 && !meta.ignorePhaseGate) return;
  const generator = !meta.ignoreShield && shieldGeneratorFor(br);
  if (generator) {
    br.flash = 0.65; generator.flash = 0.8;
    CinemaFX.emit(sx,sy,element,'shield');
    if (!br.shieldHintT || G.time > br.shieldHintT) {
      br.shieldHintT = G.time + 1.2;
      glanceFx(sx, sy, cbSafeColor('shieldGood')); // the shot glances off the generator's ward
      ringFx(sx, sy, cbSafeColor('shieldGood'), 4, 32, 2, 0.25);
      cueActor(br, cbSafeColor('shieldGood'), 0.3);
    }
    return;
  }
  // ditto was disguised all along — first hit reveals it instead of damaging
  if (SKIN.id === 'pokemon' && br.isDitto && !br.revealed) {
    br.revealed = true;
    br.poke = { id: 132, t: 'normal' };
    br.hp = br.maxHp = 1;
    br.flash = 1;
    addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 8, "IT'S DITTO!", '#c79bff', 15);
    tone(300, 0.2, 'sine', 0.06, 200);
    getSprite(132);
    return;
  }
  // Late-run mastery remains useful in every mode (ball, bolts, missiles,
  // explosions) without recreating the old giant weapon-capstone spike.
  // AFT-008: dPre* checkpoints attribute the damage each multiplier CATEGORY
  // adds (or removes) — the ledger's per-category breakdown rides the deltas.
  const dPreStacks = dmg;
  if (dmg < 90 && G.stacks && G.stacks.orb) dmg *= 1 + 0.06 * effStacks(G.stacks.orb);
  if (dmg < 90 && stackN('fang')) dmg *= 1 + 0.07 * effStacks(stackN('fang')); // VOID FANG (dark affinity)
  if (dmg < 90 && meta.source === 'charge' && stackN('hex')) dmg *= 1 + 0.09 * effStacks(stackN('hex')); // UMBRAL HEX
  if (dmg < 90 && G.secretUpg.lens) dmg *= 1.15;
  statsDmgCat('stacks', dmg - dPreStacks);
  const dPreWindow = dmg;
  if (br.staggerT > 0 && dmg < 90) dmg *= 1.35; // Psystrike stagger: the interrupt's reward window
  statsDmgCat('window', dmg - dPreWindow);
  const dPreVessel = dmg;
  const starterDirect = dmg < 90 && !meta.starterChain && !meta.behavior && !meta.linked;
  if (starterDirect && G.starter) {
    if (!meta.sub) G.starterHits = (G.starterHits || 0) + 1; // a merge's extra pellets and sparks never advance a hit counter
    dmg *= starterMod('damage', 1);
    // Perk gates key on the STARTER TYPE, never the skin's ability NAME —
    // gating on it silently disabled these four perks under any other skin
    // (a rules divergence; skins may differ in words and art only). The
    // starterMod keys themselves are already type-line data, so the type
    if (G.starter === 'fighting') { // GUTS / BERSERK PROTOCOL
      const missing = Math.max(0, (G.livesMax || G.lives) - G.lives);
      dmg *= 1 + missing * starterMod('guts', 0);
      if (br.isBoss) dmg *= starterMod('bossDamage', 1);
    }
    if (G.starter === 'ground' && (br.armored || br.shellArmor || br.barrier || br.isBoss)) { // SAND FORCE / SEISMIC RIG
      dmg *= starterMod('armorDamage', 1);
    }
    if (G.starter === 'dark') {
      dmg *= 1 + Math.min(G.combo, 20) * starterMod('comboDamage', 0); // MOXIE / BLOODLUST
      // AFT-023: the FINISHER half of the dark identity — combos are
      // structurally dead in a boss-dominated finale (kills reset on any
      // hit taken), so dark now also executes weakened targets. Distinct
      // from ground (armor) and poison (attrition): dark closes kills.
      if (br.maxHp > 0 && br.hp / br.maxHp < 0.35) dmg *= starterMod('execute', 1);
    }
    if (G.starter === 'poison') {
      if (!meta.sub || !br.starterCorrosion) br.starterCorrosion = Math.min(5, (br.starterCorrosion || 0) + 1);
      dmg *= 1 + (br.starterCorrosion - 1) * starterMod('corrosion', 0);
    }
    const critEvery = starterMod('critEvery', 0);
    if (critEvery && !meta.sub && G.starterHits % critEvery === 0) {
      dmg *= starterMod('critMul', 1);
      setCombatNotice('FORESIGHT · PRECISION CRIT', '#ec407a');
      ringFx(sx, sy, '#ec407a', 4, 46, 3, 0.3);
    }
  }
  statsDmgCat('vessel', dmg - dPreVessel);
  const dPreMatch = dmg;
  // type effectiveness: super effective ×2 (PRISM AMPLIFY pushes it further),
  // resisted ×¼ — unless the OMNI LENS capstone ignores resistances outright
  if (element && dmg < 90) {
    if (typeBeats(element, br.poke.t)) {
      dmg *= 2 * (upgN('amplify') ? 1.3 : 1);
      if (upgN('amplify')) buildPulse('amplify', 700);
      // AURORA DRIVE: super-effective hits feed the Mega ring (gold motes)
      if (upgN('aurora') && G.megaT <= 0) {
        gainMega(0.015, 'aurora');
        G.surgeFlash = Math.max(G.surgeFlash || 0, 0.4);
      }
      if (element === G.ballElement) G.resistStreak = 0;
      // the hit SHOWS it on the creature every time (owner, 2026-12-12: make
      // super effective / weak obvious) — the words only teach, once a realm
      effMark(br, 'super', TYPE_COLORS[element] || '#ffd54f', sx, sy);
      if (G.seCD <= 0) {
        // PRISM AMPLIFY proc: the notice itself reports the boosted multiplier
        if (effTeach(upgN('amplify') ? 'amp' : 'super') && !(elementFams() ? (elementsShown() && fieldTip('elements', elementsLesson(br)))
          : fieldTip('super', { icon: element, color: '#ffd54f',
          name: 'SUPER EFFECTIVE', desc: 'YOUR ' + typeWord() + ' BEATS ITS ' + typeWord() + ' — DOUBLE DAMAGE',
          sub: 'GOLD ARROWS OVER A CREATURE MEAN YOUR HITS LAND HARD', subject: br }))) {
          setCombatNotice(upgN('amplify') ? 'SUPER EFFECTIVE · AMPLIFIED 2.6×' : 'SUPER EFFECTIVE · 2× DAMAGE',
            upgN('amplify') ? '#80e8ff' : '#ffd54f');
        }
        SFX.superFx();
        G.seCD = 0.45;
      }
    } else if (typeResists(element, br.poke.t) && (upgN('prismX') || G.secretUpg.lens)) {
      // OMNI LENS proc: this hit WOULD have been resisted — say the capstone
      // just pierced it, so the upgrade never feels like a silent no-op
      effMark(br, 'pierce', '#b39ddb', sx, sy);
      if (upgN('prismX')) buildPulse('prismX', 700);
      if (G.seCD <= 0) {
        if (effTeach('lens')) setCombatNotice('OMNI LENS · RESIST PIERCED', '#b39ddb', 1.1);
        G.seCD = 0.45;
      }
    } else if (typeResists(element, br.poke.t)) {
      // resisted hits barely scratch — gentler on Easy, brutal beyond
      dmg *= SETTINGS.preset === 'easy' ? 0.5 : 0.25;
      effMark(br, 'weak', '#c9d6e6', sx, sy);
      if (G.seCD <= 0) {
        // AFT-023: the advice must be actionable IN THIS MODE — the shooter
        // modes have no ball; their answer is an element pickup
        if (effTeach('weak') && !(elementFams() ? (elementsShown() && fieldTip('elements', elementsLesson(br)))
          : fieldTip('weak', { icon: 'shield', color: '#b0bec5',
          name: 'RESISTED', desc: 'IT SHRUGS OFF YOUR ' + typeWord() + ' — A QUARTER DAMAGE',
          sub: 'CATCH A FALLING ' + ((SKIN.strings && SKIN.strings.orbWord) || 'ORB') + ' TO CHANGE ' + (G.mode === 'classic' ? 'YOUR BALL' : 'YOUR ATTACK'),
          subject: br }))) setCombatNotice(G.mode === 'classic' ? lex('RESISTED · CHANGE BALL TYPE')
          : elementFams() ? 'RESISTED · AIM FOR THE GOLD RINGS' : 'RESISTED · CATCH AN ELEMENT PICKUP', '#b0bec5');
        tone(180, 0.1, 'sine', 0.04, -60);
        G.seCD = 0.45;
      }
      // a badly-matched element eventually wears off — punishing, never a
      // soft-lock. PRISM TRANSFUSE keeps your element lit no matter what.
      if (upgN('transfuse') && element === G.ballElement) buildPulse('transfuse', 1500); // the element holds where it would have burned off
      if (!upgN('transfuse') && element === G.ballElement && ++G.resistStreak >= 4) {
        G.ballElement = null; G.resistStreak = 0;
        setCombatNotice(G.mode === 'classic' ? 'ELEMENT WORE OFF · NEUTRAL BALL RESTORED'
          : 'ELEMENT WORE OFF · YOUR OWN ' + typeWord() + ' RESTORED', '#cfd8dc', 1.4);
      }
    } else if (element === G.ballElement) G.resistStreak = 0;
  }
  statsDmgCat('matchup', dmg - dPreMatch);
  const dPreGuard = dmg;
  // LUCERNA'S PRISM: the freed mythic holds the final window open
  if (br.prismMark && dmg < 90) dmg *= 1.35;
  // SENTINEL GUARD / OPENING (round-1 gauntlet). Sentinels hold a guard that
  // halves incoming damage until they commit to their OWN special; the opening
  // it leaves (br.openT, set in subAbility, decayed in updateSentinels) takes
  // full damage, and the FIRST hit landed in that window bites ×1.2. Scales
  // like SHELL ARMOR — inside damageBrick, so the combat ledger stays honest
  // (no new loseLife path). STRICTLY gated on subBoss: it never touches
  // legendaries or mythics.
  // THE FIRST FUSION: the first Vessel struck opens the route; sealed
  // roads shrug hits off; the linked pair SHARES every wound
  if (br.vessel && !br.vesselRoute && !br.vesselSealed && chaseState()
    && !chaseState().chosen && G.finale.beat === 0) {
    chaseChooseRoute(br);
  }
  if (br.vesselSealed) {
    br.flash = 1;
    const C3 = chaseState();
    if (C3 && (C3.sealCD || 0) <= 0) {
      C3.sealCD = 1.1;
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12, chaseWord('sealWord', 'SEALED'), '#b0bec5', 10);
    }
    return;
  }
  // THE ECLIPSE RITE: a totem answers only its OWN rite — qualified hits
  // ARE the rite (no wound), unqualified ones trickle ×0.25 attrition
  if (br.totem && riteState() && G.finale.beat === 0 && dmg < 90) {
    const R = G.finale.rite;
    // AFT-011 targeted finale pacing: the three authored rites now wake in
    // sequence. A sleeping Totem is ceremonial scenery — it cannot be
    // chain-cleared by the same auto-fire burst that answers another rite.
    if (!br.riteArmed) {
      br.flash = 0.45;
      if ((R.failCD || 0) <= 0) {
        R.failCD = 1.1;
        addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12, 'THE NEXT RITE WAITS', '#90a4ae', 10);
      }
      return;
    }
    let qualified = false;
    if (br.riteKind === 'opening') {
      const gapA = (G.time * 0.9) % (Math.PI * 2);
      const toPlayer = Math.atan2(shipY() - (br.by + G.fy), G.paddle.x - (br.bx + G.fx));
      let dd2 = gapA - toPlayer;
      while (dd2 > Math.PI) dd2 -= Math.PI * 2;
      while (dd2 < -Math.PI) dd2 += Math.PI * 2;
      qualified = Math.abs(dd2) < 0.55;
    } else if (br.riteKind === 'pulse') {
      qualified = ((G.finale.beatT + (br.subIdx || 0)) % 1.4) < 0.38;
    } else qualified = br.riteRoot < 1;
    if (qualified) {
      br.riteHits = (br.riteHits || 0) + 1;
      br.flash = 1;
      // AFT-021 P5: the rite IS the encounter's work — shooter modes (whose
      // fire can play the windows deliberately) answer more strikes per
      // totem; classic keeps the short count (a ball cannot time windows)
      const need = (br.riteKind === 'root' ? 3 : 2) + (G.mode !== 'classic' ? 5 : 0);
      if (br.riteHits >= need) { riteMark(br); return; }
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12,
        'RITE ' + br.riteHits + '/' + need, '#5affc3', 11);
      return; // the qualified strike IS the rite, never the wound
    }
    dmg *= 0.25;
    if ((R.failCD || 0) <= 0) {
      R.failCD = 1.1;
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12, riteWord('failWord', 'THE RITE RESISTS'), '#b0bec5', 10);
    }
  }
  // UMBRIX holds your power — hits TAG it (three take everything back)
  if (br.umbrix && riteState()) {
    br.flash = 1;
    const R = G.finale.rite;
    if ((R.tagCD || 0) <= 0) {
      R.tagCD = 0.4;
      R.tags++;
      G.finale.mastery.counters.tags = R.tags;
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12,
        riteWord('tagWord', 'TAGGED') + ' ' + Math.min(3, R.tags) + '/3', '#5affc3', 12);
      if (R.tags >= 3 && !R.reclaimed) riteReclaim();
    }
    return;
  }
  if (br.subBoss && !br.relayVow && !br.raidCaptain && !br.totem) { // relay Vows / raid captains / totems own ONE rule each — never the guard too
    if ((br.openT || 0) > 0) {
      if (!br.openHit) { br.openHit = true; dmg *= 1.2; } // window's first strike rewarded
      // THE FRACTURED HOUR: open-window strikes AWAKEN a Sibyl instead of
      // wearing it down — the third one turns it to your side unharmed
      if (br.sibyl && G.finale && G.finale.hourglass && !br.sibylAwake) {
        br.sibylHits = (br.sibylHits || 0) + 1;
        br.flash = 1;
        if (br.sibylHits >= 3) { sibylAwakens(br); return; }
        addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12,
          'WAKING ' + br.sibylHits + '/3', '#a5d6a7', 11);
        return; // the waking blow rings the clock, it doesn't wound it
      }
    } else {
      dmg *= wardGuardMul(); // guarded — the realm-1 ward WEAKENS as Heralds fall
      if (!G.sentinelGuardTaught) {
        G.sentinelGuardTaught = true; // once per wave — announce STRIP, never a center card
        setAnnounce('alert', '#80d8ff', 'SENTINELS GUARD', 'STRIKE AFTER THEY ATTACK!', 2.6);
      }
    }
  }
  // THE SERAPH RAID: the crown is the Sovereign's ONE defensive rule —
  // ×0.25 while it stands (with an honest cue), ×1.35 in the failure
  // window, plain ×1.0 after the window closes. Captains keep full-damage
  // HP; their meter credit rides in raidCaptainHit below.
  if (br.raidSeraph && G.finale && G.finale.raid && dmg < 90) {
    const RD = G.finale.raid;
    if (!RD.window) {
      dmg *= 0.25;
      if ((RD.shieldCD || 0) <= 0) {
        RD.shieldCD = 1.1;
        const word = (G.finale.profile && G.finale.profile.raid && G.finale.profile.raid.seraphShieldWord) || 'SHIELDED';
        addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 14, word, '#b0bec5', 11);
      }
    } else if (RD.windowT > 0) dmg *= 1.35;
  }
  // SIEGE: the pressure seal is the Sovereign's ONE rule — near-immune
  // while any Colossus stands (with an honest cue), plain damage after
  if (br.siegeSov && G.finale && G.finale.siege && G.finale.beat === 0 && dmg < 90) {
    const S = G.finale.siege;
    dmg *= 0.12;
    if ((S.sealCD || 0) <= 0) {
      S.sealCD = 1.2;
      const word = (G.finale.profile && G.finale.profile.siege && G.finale.profile.siege.sealWord) || 'SEALED';
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 14, word, '#b0bec5', 11);
    }
  }
  statsDmgCat('guard', dmg - dPreGuard);
  // THE LIVE GRID: the first Paladin struck becomes THE DUEL (its siblings
  // stand down as neutral terminals in the same breath)
  if (br.paladin && !br.paladinDuel && !br.gridTerminal && circuitState()
    && !circuitState().chosen && G.finale.beat === 0) {
    circuitChooseDuel(br);
  }
  // neutral terminals: hits only matter on the CHARGED node mid-illumination
  if (br.gridTerminal) {
    br.flash = 1;
    const C2 = circuitState();
    if (C2 && C2.active && C2.active.node === br && !C2.active.fired) {
      C2.active.hits = (C2.active.hits || 0) + 1;
      burst(sx, sy, '#ffd166', 8, 180, 0.4);
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12,
        'CHARGE ' + C2.active.hits + '/' + C2.active.need, '#ffd166', 11);
      if (C2.active.hits >= C2.active.need) circuitRedirect();
    } else if (C2 && (C2.termCD || 0) <= 0) {
      C2.termCD = 1.1;
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12, 'A NEUTRAL TERMINAL', '#b0bec5', 10);
    }
    return;
  }
  // THE FRACTURED HOUR: the out-of-hour actor is a pale past — untouchable
  // until the hours trade back (its ONE defensive rule)
  if (br.hourOut) {
    br.flash = 1;
    const HG = hourglassState();
    if (HG && HG.outCD <= 0) {
      HG.outCD = 1.2;
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 14, hourglassWord('outWord', 'OUT OF HOUR'), '#b0bec5', 11);
    }
    return;
  }
  // …and the Regent yields only while a woken clock RINGS (with an honest
  // fallback: no clocks woken at all = a plain ×0.75 attrition)
  if (br.isBoss && !br.mythic && !br.secretBoss && dmg < 90
    && hourglassState() && G.finale.beat >= 1) {
    const HG = G.finale.hourglass;
    if (HG.awakened > 0) {
      if (!hourglassRinging()) {
        // AFT-021 P5: the blind-play floor rises 0.15 → 0.32 — un-synced
        // fire shows honest progress while a rung window stays ≈3× better
        // (the measured 60-second silent tail on the lone Regent). The BALL
        // cannot time windows at all, so classic's floor sits higher.
        dmg *= G.mode === 'classic' ? 0.5 : 0.32;
        if (HG.silentCD <= 0) {
          HG.silentCD = 1.2;
          addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 14,
            hourglassWord('silentWord', 'THE HOURS ARE SILENT'), '#b0bec5', 11);
        }
      }
    } else dmg *= 0.75;
  }
  // the raid mythic is a PRESENCE (bound) or a menace (freed) — never a
  // required target, never a damage sink. Bound hits point at the vines.
  if (br.raidBound) {
    br.flash = 1;
    if (!br.raidFreed && G.finale && G.finale.raid && (G.finale.raid.boundCD || 0) <= 0) {
      G.finale.raid.boundCD = 1.2;
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 14, 'BREAK THE VINES', '#b9f6ca', 11);
    }
    return;
  }
  // LIVE LANES: the marked target only yields to a player standing INSIDE
  // the lane — an outside hit is turned aside with an honest cue
  if (br.laneMark && G.objective && G.objective.type === 'lanes'
    && !G.objective.done && !G.objective.failed && G.objective.laneX != null
    && Math.abs(G.paddle.x - G.objective.laneX) > (G.objective.laneW || 140) / 2) {
    br.flash = 1;
    const O = G.objective;
    if ((O.deflectCD || 0) <= 0) {
      O.deflectCD = 0.9;
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12, 'ENTER THE LANE', '#ffd54f', 11);
    }
    return;
  }
  // THE GALE RELAY (AFT-020): Vows never lose HP to damage — a carrier hit
  // feeds the pass meter (real, ledgered work); a non-carrier hit is turned
  // by the wind (a readable deflect cue, no hidden progress). Direct kills
  // (practice jumps, tests) still work: they bypass damageBrick entirely.
  if (br.relayVow && G.finale && G.finale.relay && G.finale.beat === 0) {
    relayVowHit(br, dmg, sx, sy, meta);
    return;
  }
  statsDmgOut(meta.source || 'other', Math.min(Math.max(0, br.hp), dmg));
  resBossDamage(br, Math.min(Math.max(0, br.hp), dmg)); // AFT-009R P2: boss work pays resonance by deciles
  br.hp -= dmg;
  // THE FIRST FUSION: the chained pair SHARES every wound — half of any
  // hit mirrors to the partner (one linked work budget, never two bars)
  if (br.chaseLinked && !meta.chaseMirror && chaseState() && dmg < 90) {
    const partner = G.bricks.find(b => b.chaseLinked && !b.dead && b !== br);
    if (partner) damageBrick(partner, dmg * 0.5, partner.bx + G.fx, partner.by + G.fy, null,
      { source: 'other', noMega: true, chaseMirror: true });
  }
  // RAID captains: real HP damage AND Break-meter credit — the segment's
  // own captain credits in full, the others at 35% (target order is an
  // advantage, never a mandate)
  if (br.raidCaptain && G.finale && G.finale.raid) raidCaptainHit(br, dmg);
  if (dmg < 90 && G.secretUpg.echo && !meta.secretEcho && !meta.sub) {
    G.secretHit = (G.secretHit || 0) + 1;
    if (G.secretHit % 7 === 0) {
      const ex = br.bx + G.fx, ey = br.by + G.fy;
      const echoes = G.bricks.filter(b => !b.dead && b !== br && !b.barrier && !b.dormant)
        .sort((a, b) => Math.hypot(a.bx + G.fx - ex, a.by + G.fy - ey) -
          Math.hypot(b.bx + G.fx - ex, b.by + G.fy - ey)).slice(0, 2);
      if (echoes.length) {
        setCombatNotice('ECHO RELAY · CHAIN HIT', '#d780ff');
        ringFx(ex, ey, '#d780ff', 6, 74, 3, 0.4);
        for (const target of echoes) {
          const tx = target.bx + G.fx, ty = target.by + G.fy;
          ringFx(tx, ty, '#80d8ff', 4, 34, 2, 0.3);
          damageBrick(target, Math.max(0.75, dmg * 0.4), tx, ty, null,
            { secretEcho: true, ignoreShield: true });
        }
      }
    }
  }
  br.flash = 1;
  CinemaFX.emit(br.bx+G.fx,br.by+G.fy,element || attackElement(),br.hp<=0?'break':'hit',br.effFxK==='super'?1.32:1);
  { // HIT KICK (presentation only — render reads kx/ky, the sim never does):
    // the direction the blow came from, so the sprite recoils AWAY from it
    const kdx = br.bx + G.fx - sx, kdy = br.by + G.fy - sy, kd = Math.hypot(kdx, kdy);
    const km = Math.min(7, 3.5 + dmg * 0.6);
    if (kd > 1 && kd < 400) { br.kx = kdx / kd * km; br.ky = kdy / kd * km; }
    else { br.kx = 0; br.ky = -km; }
  }
  if (starterDirect && !meta.sub) {
    const chainEvery = starterMod('chainEvery', 0);
    if (chainEvery && G.starterHits % chainEvery === 0) {
      starterStrikeTargets(br, starterMod('chainTargets', 1), Math.max(0.75, dmg * 0.45), 'electric', '#ffd740', 'OVERDRIVE CHAIN!');
    }
    const quakeEvery = starterMod('quakeEvery', 0);
    if (quakeEvery && G.starterHits % quakeEvery === 0) {
      starterStrikeTargets(br, Math.min(4, 1 + G.starterLvl), 1, 'ground', '#d4a373', 'SAND FORCE QUAKE!');
      G.shake = Math.min(12, G.shake + 6);
    }
  }
  if (br.behavior === 'link' && !meta.linked) {
    const mate = G.bricks.find(b => !b.dead && b !== br && b.behavior === 'link' && b.linkGroup === br.linkGroup);
    if (mate) {
      ringFx(mate.bx + G.fx, mate.by + G.fy, '#ce93d8', 4, 30, 2, 0.3);
      damageBrick(mate, Math.max(0.5, dmg * (meta.precise ? .85 : .35)), mate.bx + G.fx, mate.by + G.fy, null,
        { linked: true, ignoreShield: true });
    }
  }
  const col = TYPE_COLORS[br.poke.t];
  if (br.isBoss && br.hp > 0) {
    if (br.phaseClockT == null) br.phaseClockT = G.time; // phase timing starts on engagement
    if (!meta.sub) SFX.bossHit();
    // meta.noMega: fusion/apex area damage can never rebuild the meter it
    // spent (Cataclysm's declared guard) or quietly farm the boss for Mega
    if (!meta.noMega) gainMega(0.004, 'bossHits');
    // Phase count belongs to the encounter tier. STARFIGHTER legendaries
    // split at 50% (two phases), mythicals split at ⅔/⅓ (three), and the
    // sentinels never enter this boss-only transition path.
    const phaseCount = bossPhaseCount(br);
    const fracLeft = Math.max(0, br.hp / br.maxHp);
    const newPhase = Math.min(phaseCount, 1 + Math.floor((1 - fracLeft) * phaseCount));
    if (newPhase > br.phase) {
      statsBossPhaseMark(br, br.phase);
      resEvent('phase'); // AFT-009R P2: turning a boss phase is resonance
      // PHASE MORPH stamps (presentation only — render reads them, nothing in
      // the sim does): when the turn began, which form it left, and whether
      // the body was ALREADY phased out (Lunala's veil) so the morph knows the
      // gate below is its own and not an ability.
      br.morphAt = G.time; br.morphFrom = br.phase || 1; br.morphGhost = (br.phaseT || 0) > 0;
      br.phase = newPhase;
      // The hit that ended one phase cannot spill straight through the next.
      // This short gate protects boss choreography without creating a long
      // invulnerable stall.
      br.phaseT = Math.max(br.phaseT || 0, 0.78);
      CinemaFX.emit(br.bx+G.fx,br.by+G.fy,br.poke.t,'phase');
      br.enrageAnimT = 0.9; // render garnish: scale-pulse + speed-lines (decays in update)
      const lastStand = newPhase === phaseCount;
      SFX.enrage();
      G.shake = 14; flashFx(0.18, hexToRgbTriple(TYPE_COLORS[br.poke.t])); // AFT-027: the boss's own colour, never hurt-red
      G.freeze = Math.max(G.freeze, 0.18);
      const bx3 = br.bx + G.fx, by3 = br.by + G.fy;
      burst(bx3, by3, lastStand ? '#ff5252' : '#ff8a65', 40, 420, 0.9);
      ringFx(bx3, by3, lastStand ? '#ff1744' : '#ff8a65', 10, 160, 4, 0.55);
      // shockwave ring — slow enough to weave through
      const nRing = lastStand ? 12 : 8;
      const spR = (170 + diff().lv * 10) * diff().shotSpeed;
      const aimGap = Math.atan2(shipY() - by3, G.paddle.x - bx3);
      const phaseVolley = nextEnemyVolley();
      for (let i = 0; i < nRing; i++) {
        const a = (i / nRing) * Math.PI * 2 + (lastStand ? 0.26 : 0);
        let gap = Math.abs(a - aimGap) % (Math.PI * 2);
        if (gap > Math.PI) gap = Math.PI * 2 - gap;
        if (gap < Math.PI / nRing * 0.72) continue; // one readable escape spoke
        spawnEnemyShot({ x: bx3, y: by3, vx: Math.cos(a) * spR, vy: Math.sin(a) * spR,
          boss: true, type: br.poke.t, species: br.poke.id,
          kind: projectileKindFor(br.poke.id, br.poke.t), classKey: 'micro', volleyId: phaseVolley });
      }
      if (lastStand && !br.addsCalled) {
        br.addsCalled = true; // the last stand summons a guard ring
        const gen2 = genFor(G.level);
        const pool4 = gen2.tiers[1];
        const nAdd = 5;
        const [idA, tA] = pool4[Math.floor(gameRand() * pool4.length)];
        for (let i = 0; i < nAdd; i++) {
          const add = {
            bx: bx3 - G.fx, by: by3 - G.fy, hx: bx3 - G.fx, hy: by3 - G.fy, row: 0, col: i,
            w: Math.min(48, Math.max(34, G.brickW * 0.5)), h: Math.min(42, Math.max(30, G.brickH * 0.7)),
            hp: 2, maxHp: 2, poke: { id: idA, t: tA },
            flash: 0, wobble: gameRand() * Math.PI * 2,
          };
          if (G.mode === 'junkie') {
            // last-stand adds are the INNER counter-rotating ring — anchored
            // to the boss every update, so a teleport carries them with it
            add.bare = true;
            add.guard = { side: 1, sideF: 1, targetSide: 1, idx: i, n: nAdd, ring: 1 };
          } else {
            // Brick Breaker keeps even the boss's moving last-stand guards in
            // their frames. They orbit as dangerous bricks, never bare mons.
            if (G.mode === 'classic') add.brickOnly = true;
            add.flight = {
              kind: 'ring', state: 2, launch: 0, sq: null,
              cx: bx3, cy: Math.min(by3 + 60, H * 0.42), rx: Math.min(150, W * 0.16), ry: 90,
              spd: 1.4, phase: i / nAdd, dir: 1, strand: i % 2,
            };
          }
          G.bricks.push(add);
        }
      }
      setAnnounce('alert', lastStand ? '#ff1744' : '#ff5252',
        br.poke.n.toUpperCase() + (lastStand ? ' — LAST STAND!' : ' IS ENRAGED!'),
        lastStand ? 'RELENTLESS FIRE · GUARDS INBOUND — FINISH IT' : 'FASTER, SPREADING ATTACKS', 2.4,
        null, null, false, false, 'boss');
      haptic('warning');
    }
  }
  if (br.hp <= 0) {
    br.dead = true;
    if (br.marked) payHunt(br);
    fieldSound('break',element || br.poke.t);
    statsKill();
    resKill(br); // AFT-009R P2: a non-renewable kill is resonance
    if (br.reinf) statsKillRenew(); // renewable-population kill (AFT-008 farm audit)
    // RAID: the last vine down frees the bound mythic (optional risk/reward)
    if (br.raidVine && raidState() && !G.bricks.some(b => b.raidVine && !b.dead && b !== br)) raidFreeBound();
    // SIEGE: a fallen Colossus is the player's ORDER choice landing
    if (br.siegeColossus && siegeState()) siegeColossusDown(br);
    // THE HUNT: real cells count, reflections shatter like lies; the
    // prison's fall frees the imprisoned mythic
    if (br.glassCell && huntState()) {
      const HT = G.finale.hunt;
      if (br.reflection) {
        G.score += Math.round(50 * scoreMult());
        setCombatNotice(huntWord('falseWord', 'ONLY A REFLECTION'), '#b0bec5', 1.2);
      } else {
        HT.realBroken++;
        G.finale.mastery.counters.cells = HT.realBroken;
        setCombatNotice(huntWord('realWord', 'A TRUE CELL BREAKS') + ' — ' + HT.realBroken + '/2', '#9CFF57', 1.6);
        if (HT.realBroken >= 2 && !HT.fled) huntSerpentFlees();
      }
    }
    if (br.lucPrison && huntState()) huntFreeMythic();
    // THE TRIUNE WARD: a fallen Herald leaves a PERMANENT gap
    if (br.subBoss && G.finale && G.finale.ward) {
      G.finale.ward.fallen++;
      if (G.finale.ward.fallen < 3) setCombatNotice('THE WARD BREAKS — THEIR GUARD WEAKENS', '#9CFF57', 1.8);
    }
    // AFT-020 non-attrition objectives: source and marked-target kills
    if (br.wardSrc && G.objective && G.objective.type === 'wardbreak' && !G.objective.done) {
      const O = G.objective;
      O.left = Math.max(0, (O.left || 0) - 1);
      O.progress = O.total ? 1 - O.left / O.total : 0;
      if (O.left > 0) setCombatNotice('WARD SOURCE DOWN — ' + O.left + ' LEFT', '#9CFF57', 1.4);
      else completeNonAttrition(O, O.name || 'WARD CLEANSED');
    }
    if (G.objective && G.objective.type === 'undercard' && !G.objective.done && !br.crosser && !br.friendly) {
      const O2 = G.objective;
      // AFT-021 P5: the crowd wants a SHOW, not a speedrun — smaller per-kill
      // AFT-011 targeted late-stage cleanup: the War Cradle undercard owns a
      // 33s authored crowd clock. The former 0.05/s ceiling made every one
      // of five seeds finish in 23-29s, below the 34-65s late-act band.
      if (O2.t0 == null) O2.t0 = G.time;
      const crowdCeil = 0.03 * Math.max(0.5, G.time - O2.t0);
      O2.crowd = Math.min(1, Math.min((O2.crowd || 0) + 0.03 + (G.combo >= 5 ? 0.012 : 0), crowdCeil));
      O2.progress = O2.crowd;
      if (O2.crowd >= 1) completeNonAttrition(O2, O2.name || 'THE CROWD ROARS');
    }
    if (br.laneMark && G.objective && G.objective.type === 'lanes' && !G.objective.done && !G.objective.failed) {
      const O = G.objective;
      O.hits = (O.hits || 0) + 1;
      O.progress = O.hits / O.count;
      if (O.hits < O.count) setCombatNotice('MARK DOWN — ' + O.hits + '/' + O.count, '#ffd54f', 1.4);
      else completeNonAttrition(O, O.name || 'LANES RUN');
    }
    if (br.isBoss) statsBossPhaseMark(br, br.phase); // close the final phase clock
    if (br.isBoss || br.subBoss) bossLogFall(br); // AFT-013: the boss log's WIN (passive)
    if (G.runStats) {
      G.runStats.bricksBroken++;
      if (br.isBoss) G.runStats.bossesDefeated++;
    }
    if (br.isBoss) haptic('success');
    G.combo++;
    G.maxCombo = Math.max(G.maxCombo, G.combo);
    // RIFT COURIER down: the earned shard drops — the falling pickup keeps the
    // legacy generous homing (the skill test was the shoot-down, not the catch)
    if (br.courier) {
      G.powerups.push({
        x: br.bx + G.fx, y: br.by + G.fy, vy: 72, p: RIFT_SHARD, rot: br.courier.shardIndex * 1.7,
        secretShard: true, shardIndex: br.courier.shardIndex, secretT: 9.5, hint: true,
      });
      addFloater(br.bx + G.fx, br.by + G.fy - 24, 'COURIER DOWN — CATCH THE SHARD!', '#d780ff', 14);
      burst(br.bx + G.fx, br.by + G.fy, '#d780ff', 26, 300, 0.7);
      SFX.mega();
    } else if (br.crosser) {
      // BONUS FLOCK reward: chaining the harmless crossers pays score + Mega
      G.score += 150;
      addFloater(br.bx + G.fx, br.by + G.fy - 20, '+150 BONUS', '#80d8ff', 13);
      if (G.megaT <= 0) gainMega(0.03, 'kills');
    }
    if (G.starter) {
      G.starterKOs = (G.starterKOs || 0) + 1;
      const chillEvery = starterMod('chillEvery', 0);
      if (chillEvery && G.starterKOs % chillEvery === 0) {
        G.starterChillT = Math.max(G.starterChillT, starterMod('chillDur', 3));
        // AFT-021 P4: the slow is a buff on ENEMIES — say so, so the weapon
        // keeping its speed never reads as a bug
        setAnnounce('ice', '#4dd0e1', 'SNOW WARNING!', 'ENEMIES SLOWED — YOUR WEAPON HOLDS SPEED', 1.8);
      }
      const swarmEvery = starterMod('swarmEvery', 0);
      if (swarmEvery && G.starterKOs % swarmEvery === 0) {
        starterStrikeTargets(br, starterMod('swarmTargets', 1), 1, 'bug', '#9ccc65', 'SWARM STRIKE!');
      }
    }
    // tuned so Mega comes online roughly once per region (3 waves)
    // a squad falls briefly SILENT when its elite falls — the Galaga nod
    if (G.mode === 'junkie' && G.encounter && br.flight && br.flight.sq != null && (br.elite || 0) >= 2) {
      const Sq = G.encounter.squads[br.flight.sq];
      if (Sq) Sq.silenceT = 1.5;
    }
    // RALLY MASTER's shooter translation: kills are the only tempo there, so
    // they charge much harder (×2.5 total) — mega lands roughly every 2 waves
    if (upgN('rally') && G.megaT <= 0) buildPulse('rally', 600);
    const rallyKill = upgN('rally') ? (br.isBoss ? 0.04 : (G.mode !== 'classic' ? 0.012 : 0.004)) : 0;
    // §9.6: an endlessly-renewed add (objective reinforcements) feeds NO
    // kill economy — budgeted kills keep paying as before
    const renewableKill = br.reinf && G.objective && !G.objective.done && !G.objective.failed;
    if (G.megaT <= 0 && !renewableKill) {
      gainMega((br.isBoss ? 0.12 : 0.008) + rallyKill, 'kills');
      gainMega(0.009 * stackN('tithe'), 'tithe'); // BLOOD TITHE (dark affinity)
    }
    // HALO WARD (light affinity): a kill-count rhythm that raises a shield
    if (stackN('halo') && !renewableKill) {
      G.haloKills = (G.haloKills || 0) + 1;
      const need = Math.max(9, 25 - 4 * (stackN('halo') - 1));
      if (G.haloKills >= need) {
        G.haloKills = 0;
        if (tryShieldGain('halo')) {
          procName('halo', G.paddle.x, shipY() - 30, 'HALO WARD +1', '#fff59d', 12);
          shimmerFx(G.paddle.x, shipY(), '#fff59d');
          SFX.power();
        }
      }
    }
    // RALLY proc: the surge ring on the rig flashes as the kill banks Mega
    if (rallyKill && G.megaT <= 0) G.surgeFlash = Math.max(G.surgeFlash || 0, 0.5);
    // SINGULARITY LENS (classic): every 5th break implodes for typed splash.
    // The counter resets FIRST, so a cascade needs five fresh kills per layer.
    if (G.mode === 'classic' && upgN('singularity') && dmg < 90 && ++G.lensKills >= 5) {
      G.lensKills = 0;
      const lensEl = G.ballElement || ((G.starter && G.starter !== 'none') ? G.starter : null);
      chargeSplash(br.bx + G.fx, br.by + G.fy, lensEl, upgN('horizon') ? 1 : 0.5);
    }
    if (SKIN.id === 'pokemon' && br.poke.id === 25) { tone(990, 0.08, 'square', 0.06); setTimeout(() => tone(1320, 0.12, 'square', 0.05), 70); } // pika!
    if (SKIN.id === 'pokemon' && br.poke.id === -1) { // MISSINGNO. — the item duplication glitch lives on
      setAnnounce('▒', '#b0bec5', 'MISSINGNO.', 'ITEM DUPLICATION! ×3 POWER-UPS', 2.2);
      G.score += 999;
      const ks = Object.keys(POWERS);
      for (let i = 0; i < 3; i++) {
        const p = modePower(POWERS[ks[Math.floor(gameRand() * ks.length)]]);
        G.powerups.push({ x: br.bx + G.fx + (i - 1) * 44, y: br.by + G.fy, vy: 130, p, rot: 0 });
      }
      noiseBurst(0.3, 0.1);
    }
    if (br.shiny) { // shiny: jackpot + guaranteed catch
      G.score += 500;
      setAnnounce('fairy', '#ffd700', SKIN.strings.shinyBang, SKIN.strings.shinyDrop, 2.2);
      G.powerups.push({ x: br.bx + G.fx, y: br.by + G.fy - 36, vy: 115, p: { key: 'pokeball' }, dexId: br.poke.id, shiny: true, rot: 0 });
      burst(br.bx + G.fx, br.by + G.fy, '#ffd700', 30, 320, 0.9);
      sparkle(br.bx + G.fx, br.by + G.fy, 10, true);
      SFX.gotcha();
    }
    const base = br.isBoss ? 1000 : br.maxHp * 25;
    const pts = Math.round(base * scoreMult());
    G.score += pts;
    // only surface the noteworthy numbers — constant +NN spam reads as noise
    // AFT-027: a local burst of kills SUMS into one growing number
    if (br.isBoss || pts >= 150) addScoreFloater(br.bx + G.fx, br.by + G.fy, pts, br.isBoss);
    // AFT-027: the combo is called out at its TIER thresholds (10/25/50/100…)
    // — a moment with its own chime and ring — not as a floater every fifth
    // kill repeating what the HUD label already says
    if (!br.isBoss && comboMilestone(G.combo)) {
      const cc = comboColor(G.combo);
      if (!SKIN.quietStages) addFloater(br.bx + G.fx, br.by + G.fy - 30, 'COMBO x' + G.combo, cc, 20 + comboTierIdx(G.combo));
      ringFx(br.bx + G.fx, br.by + G.fy, cc, 10, 78, 3, 0.42);
      SFX.comboUp(comboTierIdx(G.combo));
      G.comboTierT = 1; // HUD label flare (decays in update)
    }
    // AFT-027: an ELITE going down is its own beat — evolved/rank-2 foes and
    // tanky bricks get a second ring, a deeper report, and a longer hit-stop
    const eliteKill = !br.isBoss && (br.elite >= 2 || br.maxHp >= 3);
    burst(sx, sy, col, br.isBoss ? 70 : 22, br.isBoss ? 420 : 300, br.isBoss ? 1.1 : 0.7);
    // a twinkle of glints tops off every kill — more (and gold) for elites/bosses
    sparkle(sx, sy, br.isBoss ? 16 : br.maxHp >= 3 ? 6 : 3, br.isBoss || br.maxHp >= 3);
    // Shooter bosses faint as bare legendaries; Brick Breaker boss bricks
    // fracture like the oversized blocks they are.
    if (!(br.flight && br.flight.free)) shatterBrick(br, br.bx + G.fx, br.by + G.fy,
      br.secretBoss || bareMon(br) || (br.isBoss && G.mode !== 'classic'));
    // shockwave pop on every kill — bigger for elites, arena-wide for a boss
    ringFx(br.bx + G.fx, br.by + G.fy, col, 6,
      br.isBoss ? Math.min(W * 0.3, 240) : br.maxHp >= 3 ? 64 : 36,
      br.isBoss ? 5 : 3, br.isBoss ? 0.7 : 0.38);
    if (br.isBoss) ringFx(br.bx + G.fx, br.by + G.fy, '#ffffff', 6, 130, 3, 0.5);
    else if (eliteKill) ringFx(br.bx + G.fx, br.by + G.fy, '#fff3b0', 14, 96, 2, 0.5);
    G.comboPop = 1;
    G.shake = Math.min(G.shake + (br.isBoss ? 14 : eliteKill ? 7 : 4), 16);
    G.freeze = Math.max(G.freeze, br.isBoss ? 0.14 : eliteKill ? 0.05 : 0.025); // hit-stop
    if (br.isBoss) {
      SFX.bossDown(); addFloater(W / 2, H * 0.3, br.poke.n.toUpperCase() + ' DEFEATED!', col, 30);
      // brief slow-mo even mid-gauntlet (the next round's entrance pause absorbs
      // it; dramaticT only scales timescale, so the condition-driven wake survives)
      G.dramaticT = Math.max(G.dramaticT || 0, 0.45);
      // triple type-colored expanding ring echo — staggered start radii read as
      // three chasing shockwaves in the boss's own element
      const dc = TYPE_COLORS[br.poke.t] || '#80d8ff';
      const dbx = br.bx + G.fx, dby = br.by + G.fy;
      ringFx(dbx, dby, dc, 8, Math.min(W * 0.22, 180), 5, 0.55);
      ringFx(dbx, dby, dc, 34, Math.min(W * 0.34, 270), 4, 0.68);
      ringFx(dbx, dby, dc, 64, Math.min(W * 0.46, 360), 3, 0.82);
    }
    else if (eliteKill) SFX.eliteDown();
    else SFX.brick();
    triggerBrickBehavior(br);
    // every region's arrival wave seeds a Sky Warp on the first kill —
    // an early invitation up to the high ground
    if (!G.waveFirstKill) {
      G.waveFirstKill = true;
      // Sky Warp is a ball mechanic — only seed it in classic mode
      if (stageIdx(G.level) === 0 && !br.isBoss && G.mode === 'classic') {
        G.powerups.push({ x: br.bx + G.fx, y: br.by + G.fy, vy: 95, p: POWERS.warp, rot: 0, hint: G.level === 1 });
      }
    }
    // Drops: when the player is hurt, recovery gets first priority. A small
    // pity counter guarantees a potion after a run of eligible kills, so the
    // healing loop is dependable without flooding a healthy board with items.
    const d = diff();
    if (br.isBoss && !br.secretBoss) {
      const p = modePower(POWERS[POWER_BY_TYPE[br.poke.t] || 'star']);
      G.powerups.push({ x: br.bx + G.fx, y: br.by + G.fy, vy: 130, p, srcType: br.poke.t, rot: 0 });
      G.powerups.push({ x: br.bx + G.fx, y: br.by + G.fy - 40, vy: 110, p: { key: 'pokeball' }, dexId: br.poke.id, rot: 0 });
    } else if (!br.isBoss && br.poke.id > 0 && !br.barrier) {
      const missingHp = Math.max(0, (G.livesMax || preset().lives) - G.lives);
      if (missingHp > 0) G.healthDropPity = (G.healthDropPity || 0) + 1;
      else G.healthDropPity = 0;
      const healChance = Math.min(0.42,
        (0.055 + missingHp * 0.025) * (G.daily ? 1 : SETTINGS.drops) * (br.maxHp >= 3 ? 1.35 : 1)
        * starterMod('healChance', 1));
      if (missingHp > 0 && (G.healthDropPity >= starterMod('healPity', 10) || gameRand() < healChance)) {
        G.healthDropPity = 0;
        statsDrop('heal');
        G.powerups.push({ x: br.bx + G.fx, y: br.by + G.fy, vy: 112, p: POWERS.heal, rot: 0, hint: true });
      } else if (gameRand() < d.dropChance) {
        // INTRODUCTION SCHEDULE: the roll above is always spent; a pickup
        // kind the flight game has not introduced yet simply does not drop
        const rawP = POWERS[POWER_BY_TYPE[br.poke.t] || 'star'];
        if (introOpen('drop:' + modePowerRaw(rawP).key)) {
        const p = modePower(rawP);
        const pu = { x: br.bx + G.fx, y: br.by + G.fy, vy: 130, p, srcType: br.poke.t, rot: 0 };
        if (G.level === 1 && G.dropHint < 2) { pu.hint = true; G.dropHint++; } // first drops get a CATCH! tag
        G.powerups.push(pu);
        // BOND FORTUNE proc: the blessed drop rate shows itself — every drop
        // born under Fortune arrives with a gold blessing ring
        if (upgN('fortune')) { ringFx(pu.x, pu.y, '#ffd54f', 4, 26, 2, 0.32); sparkle(pu.x, pu.y, 4); }
        }
      } else if (gameRand() < d.catchChance && (G.daily || !DEX.has(br.poke.id))) {
        if (introOpen('catch')) // (draw spent either way)
          G.powerups.push({ x: br.bx + G.fx, y: br.by + G.fy, vy: 120, p: { key: 'pokeball' }, dexId: br.poke.id, rot: 0 });
      }
    }
    // last brick → dramatic slow-mo (harmless bonus crossers / protect allies don't hold it)
    if (!G.bricks.some(b => !b.dead && !b.barrier && !b.crosser && !b.friendly)) {
      G.dramaticT = 0.9;
      CinemaFX.emit(br.bx+G.fx,br.by+G.fy,element || attackElement(),'finish');
    }
  } else {
    burst(sx, sy, col, 8, 180, 0.4);
    SFX.hit(G.combo);
  }
}

function fireballExplosion(x, y, tier) {
  const radius = (70 + tier * 30) * (1 + 0.35 * upgN('blaze'));
  burst(x, y, '#ff7043', 30, 380, 0.8);
  burst(x, y, '#ffd54f', 16, 250, 0.6);
  G.shake = Math.min(G.shake + 6, 12);
  noiseBurst(0.25, 0.1);
  for (const br of G.bricks) {
    if (br.dead || br.veil) continue; // veils shrug off explosions too
    const bx = br.bx + G.fx, by = br.by + G.fy;
    if (Math.hypot(bx - x, by - y) < radius + br.w / 2) {
      damageBrick(br, br.isBoss ? 0.35 : 1, bx, by, 'fire', br.isBoss ? { noMega: true } : {});
    }
  }
}

// SPLASH CHARGE (IMPACT path): a charged shot detonates, damaging every brick
// in a radius. Typed by the pilot's element so matchups still apply; NOVA ROUND
// (impactX) enlarges the blast and doubles its bite (dmg 1 → 2).
function chargeSplash(x, y, element, dmg) {
  if (upgN('demo')) buildPulse(upgN('impactX') ? 'impactX' : 'demo');
  const radius = (78 + 34 * dmg) * (1 + 0.2 * upgN('blaze'));
  const col = element ? TYPE_COLORS[element] : '#ffab40';
  burst(x, y, col, 26, 340, 0.7);
  burst(x, y, '#fff3e0', 12, 200, 0.5);
  ringFx(x, y, col, 8, radius, 4, 0.4);
  G.shake = Math.min(G.shake + 5, 12);
  noiseBurst(0.22, 0.09);
  for (const br of G.bricks) {
    if (br.dead) continue;
    const bx = br.bx + G.fx, by = br.by + G.fy;
    if (Math.hypot(bx - x, by - y) < radius + br.w / 2) {
      damageBrick(br, dmg * (br.isBoss ? 0.65 : 1), bx, by, element,
        br.isBoss ? { noMega: true, source: 'splash' } : { source: 'splash' });
    }
  }
  // SINGULARITY LENS: the detonation leaves a typed implosion that keeps
  // burning; EVENT HORIZON grows it into a gravity well that eats enemy fire
  if (upgN('singularity') && G.vortexes.length < 6) {
    const horizon = !!upgN('horizon');
    G.vortexes.push({ x, y, element, t: 0, dur: horizon ? 1.5 : 0.9, tick: 0.24,
      r: radius * (horizon ? 1.15 : 0.75), dmg: horizon ? 0.5 : 0.4, horizon });
  }
}
// is this block out of its box and flying a pattern?
function flying(br) { return !!(br.flight && br.flight.state >= 1); }
// bare mons faint when killed instead of shattering a card.
function bareMon(br) {
  if (G.mode === 'classic' || br.brickOnly) return false;
  return !br.isBoss && !!(br.bare || br.dive || (br.flight && br.flight.state >= 1));
}

// ---- the flight pattern library: ~30 curves & formations the free-flying
// families: FORMATION-HOLDERS (ring/oval/lane/chevron/arc/cross/carousel/
// phalanx/…) keep a crisp silhouette while the whole body drifts or rotates —
// riders never cross; and BUSY CURVES (inf/liss/rose/star/vortex/spiral/clover/
// butterfly/…) that pass through a shared center — the separation solver packs
// those so they stay distinct. Early regions unlock the clean formation set;
// the busy showpieces come later (see the `kinds` list in state.js). ----
// change a rider's pattern speed WITHOUT teleporting it: flightPos scales
// ABSOLUTE time by spd, so an instant spd change would jump the rider to a
// different point on its curve — re-base the phase to keep it continuous
function setFlightSpd(F, newSpd) {
  const tAbs = G.swayT * G.pathSpeed;
  F.phase += tAbs * (F.dir || 1) * ((F.spd || 1) - newSpd);
  F.spd = newSpd;
}

function flightPos(F, tAbs) {
  const t = tAbs * (F.spd || 1) * (F.dir || 1); // streams ride faster curves
  const th = (F.phase + t) * Math.PI * 2;
  const c = Math.cos(th), s = Math.sin(th);
  switch (F.kind) {
    case 'skin': return SKIN.flightPath(F);
    case 'inf': // horizontal figure-eight
      return { x: F.cx + s * F.rx, y: F.cy + s * c * F.ry * 1.9 };
    case 'falls': // vertical figure-eight
      return { x: F.cx + s * c * F.rx * 1.9, y: F.cy + s * F.ry * 0.9 };
    case 'liss': // 3:2 Lissajous pretzel
      return { x: F.cx + Math.sin(th * 3) * F.rx * 0.85, y: F.cy + Math.sin(th * 2) * F.ry * 0.9 };
    case 'rose': // four-petal flower
      return { x: F.cx + Math.cos(th * 2) * c * F.rx, y: F.cy + Math.cos(th * 2) * s * F.ry };
    case 'diamond': // diamond circuit
      return { x: F.cx + Math.sign(c) * c * c * F.rx, y: F.cy + Math.sign(s) * s * s * F.ry };
    case 'pulsar': { // breathing ring — swells and shrinks while turning
      const rr = 0.55 + 0.45 * Math.sin(tAbs * Math.PI * 4);
      return { x: F.cx + c * F.rx * rr, y: F.cy + s * F.ry * rr };
    }
    case 'helix': { // two-strand conveyor weave, wrapping across the field
      const u = ((F.phase + t) % 1 + 1) % 1;
      const x = F.cx - F.rx + u * F.rx * 2;
      return { x, y: F.cy + Math.sin(x * 0.02 + F.strand * Math.PI) * F.ry * 0.7 };
    }
    case 'swoop': { // wrapping dive-run: off one edge, back in the other,
      // plunging through a deep valley mid-crossing
      const u = ((F.phase + t) % 1 + 1) % 1;
      return { x: F.cx - F.rx + u * F.rx * 2, y: F.cy + Math.sin(u * Math.PI * 2) * F.ry };
    }
    case 'rank': { // a RIGID lattice (reinforcements): every rider holds its
      // own slot (gx, gy) while the whole block glides side to side —
      // settling at each end, brisk through the middle — on a shallow smile
      const g = s * (1.5 - 0.5 * s * s);
      return { x: F.cx + F.gx + g * F.rx, y: F.cy + F.gy - Math.cos(th * 2) * F.ry };
    }
    case 'lane': // each rider bobs in its own vertical lane; the phase
      // offsets make a wave travel across the rank of lanes
      return { x: F.cx + (F.phase - 0.5) * F.rx * 2, y: F.cy + Math.sin(th) * F.ry };
    case 'pend': { // swinging pendulum chain
      const a = Math.sin(th) * 1.15;
      return { x: F.cx + Math.sin(a) * F.rx, y: F.cy - F.ry * 0.9 + Math.cos(a) * F.ry * 1.4 };
    }
    case 'epi': // loop-the-loop riding a great circle
      return {
        x: F.cx + c * F.rx + Math.cos(th * 5) * F.rx * 0.22,
        y: F.cy + s * F.ry + Math.sin(th * 5) * F.ry * 0.3,
      };
    case 'snake': { // serpentine sweep, wrapping like a conveyor
      const u = ((F.phase + t) % 1 + 1) % 1;
      const x = F.cx - F.rx + u * F.rx * 2;
      return { x, y: F.cy + (F.strand ? 30 : -30) + Math.sin(u * Math.PI * 6) * F.ry * 0.45 };
    }
    case 'square': { // a marching loop traced AROUND the static grid, corner
      // to corner — the "squares around bricks" pattern
      const u = ((F.phase + t) % 1 + 1) % 1;
      const hw = F.rx, hh = F.ry, perim = 4 * (hw + hh);
      let dd = u * perim;
      if (dd < 2 * hh) return { x: F.cx + hw, y: F.cy - hh + dd };       // right edge ↓
      dd -= 2 * hh;
      if (dd < 2 * hw) return { x: F.cx + hw - dd, y: F.cy + hh };       // bottom ←
      dd -= 2 * hw;
      if (dd < 2 * hh) return { x: F.cx - hw, y: F.cy + hh - dd };       // left edge ↑
      dd -= 2 * hh;
      return { x: F.cx - hw + dd, y: F.cy - hh };                        // top →
    }
    case 'star': { // five-point star circuit — dips toward the center between points
      const r01 = 0.55 + 0.45 * Math.cos(th * 5);
      return { x: F.cx + c * F.rx * r01, y: F.cy + s * F.ry * r01 };
    }
    case 'binary': { // twin counter-rotating rings, one per strand — a binary star
      const d2 = F.strand ? -1 : 1;
      return { x: F.cx + d2 * F.rx * 0.5 + Math.cos(th * d2) * F.rx * 0.45,
        y: F.cy + Math.sin(th * d2) * F.ry * 0.8 };
    }
    case 'atom': { // three crossed orbitals — riders split across tilted ellipses
      const band = Math.floor(((F.phase * 3) % 3 + 3) % 3);
      const A = band * Math.PI / 3;
      const ex = c * Math.min(F.rx, F.ry * 1.1), ey = s * F.ry * 0.35;
      return { x: F.cx + ex * Math.cos(A) - ey * Math.sin(A),
        y: F.cy + ex * Math.sin(A) + ey * Math.cos(A) };
    }
    case 'fountain': { // rise-and-fall columns — a pumping curtain of risers
      // and fallers, each rider sweeping its own lane top to bottom and back
      const u = ((F.phase + t) % 1 + 1) % 1;
      const tri = 1 - Math.abs(2 * u - 1) * 2;
      return { x: F.cx + (F.phase - 0.5) * F.rx * 1.7 + Math.sin(th * 0.5) * F.rx * 0.15,
        y: F.cy + tri * F.ry };
    }
    case 'zigzag': { // hard-cornered lightning path — sharp switchbacks, no curves
      const v = ((F.phase + t) % 1 + 1) % 1;
      const tri = f => 1 - Math.abs(2 * ((f % 1 + 1) % 1) - 1) * 2;
      return { x: F.cx + tri(v) * F.rx, y: F.cy + tri(v * 3 + 0.25) * F.ry * 0.85 };
    }
    case 'vortex': { // swirling galaxy — the ring breathes per-rider, smearing
      // the squad into rotating spiral arms
      const rr = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(th * 0.7 + tAbs * 1.5));
      return { x: F.cx + c * F.rx * rr, y: F.cy + s * F.ry * rr };
    }
    case 'weave': // threads left↔right across the open lane, bobbing as it goes
      return { x: F.cx + s * F.rx, y: F.cy + Math.sin(th * 3) * F.ry };
    // ---- formation-holding shapes (Galaga/Galaxian canon): the flock keeps a
    // crisp silhouette and the WHOLE body drifts/rotates, so riders never cross
    case 'chevron': { // a V / arrowhead of wings (geese) that sways side to side
      const u = F.phase - 0.5; // -0.5..0.5 across the two wings
      const sway = Math.sin(t * Math.PI * 2) * F.rx * 0.22;
      return { x: F.cx + u * F.rx * 2 + sway,
        y: F.cy - F.ry * 0.7 + Math.abs(u) * F.ry * 1.8 + Math.cos(t * Math.PI * 2) * F.ry * 0.12 };
    }
    case 'arc': { // a shallow dome / rainbow that slides across the airspace —
      // riders spaced EVENLY across the full span (a parabola holds the dome)
      const u = F.phase - 0.5;
      const drift = Math.sin(t * Math.PI * 2) * F.rx * 0.22;
      return { x: F.cx + u * F.rx * 2 + drift, y: F.cy - (1 - 4 * u * u) * F.ry };
    }
    case 'cross': { // a rigid plus/cross of four arms, turning slowly
      const arm = Math.floor(((F.phase * 4) % 4 + 4) % 4);
      const along = 0.28 + 0.72 * ((F.phase * 4) % 1); // center → tip
      const A = arm * Math.PI / 2 + t * Math.PI * 2 * 0.35;
      return { x: F.cx + Math.cos(A) * along * F.rx, y: F.cy + Math.sin(A) * along * F.ry };
    }
    case 'carousel': { // two concentric rings turning together — a wheel-in-wheel
      const rr = F.strand ? 0.52 : 1; // odd riders take the inner ring
      return { x: F.cx + c * F.rx * rr, y: F.cy + s * F.ry * rr };
    }
    case 'phalanx': { // a rigid rectangular block that slides side-to-side and
      // gently bobs — Space Invaders' marching grid, as a flock
      const n = F.n || 8, cols = Math.max(3, Math.round(Math.sqrt(n * 2)));
      const idx = Math.round(F.phase * (n - 1));
      const rows = Math.max(1, Math.ceil(n / cols));
      const gx = (idx % cols) - (cols - 1) / 2, gy = Math.floor(idx / cols) - (rows - 1) / 2;
      // F.cell (tall phones): a floor on the block's slot spacing — a phone
      // squad's rx is too small for rx·0.42 to clear a sprite
      return { x: F.cx + gx * Math.max(F.rx * 0.42, F.cell || 0) + Math.sin(t * Math.PI * 2) * F.rx * 0.4,
        y: F.cy + gy * Math.max(F.ry * 0.5, F.cell || 0) + Math.abs(Math.cos(t * Math.PI * 2)) * F.ry * 0.12 };
    }
    // ---- busy showpieces (later regions): riders cross a shared center, the
    // separation solver packs them so they stay distinct
    case 'spiral': { // an Archimedean spiral arm turning like a pinwheel galaxy
      const rr = 0.25 + 0.75 * F.phase;
      const ang = F.phase * Math.PI * 2 * 2.2 + t * Math.PI * 2;
      return { x: F.cx + Math.cos(ang) * F.rx * rr, y: F.cy + Math.sin(ang) * F.ry * rr };
    }
    case 'clover': // three-petal rose (trefoil)
      return { x: F.cx + Math.cos(th * 3) * c * F.rx, y: F.cy + Math.cos(th * 3) * s * F.ry };
    case 'butterfly': { // the butterfly curve — a slow, gorgeous, busy bloom
      const rr = Math.exp(Math.cos(th)) - 2 * Math.cos(4 * th) + Math.pow(Math.sin(th / 12), 5);
      return { x: F.cx + Math.sin(th) * rr * F.rx * 0.28, y: F.cy - Math.cos(th) * rr * F.ry * 0.28 };
    }
    default: // 'ring' / 'oval' / 'olympic': the smooth circle or ellipse
      return { x: F.cx + c * F.rx, y: F.cy + s * F.ry };
  }
}

// reward keeping the ball alive up top — the classic breakout thrill.
// rally = brick contacts since this ball last touched the paddle; it resets
// on a paddle return, so long rallies mean skilful top-of-screen play.
function awardRally(b, x, y) {
  b.rally = (b.rally || 0) + 1;
  G.bestRally = Math.max(G.bestRally, b.rally);
  relicOnRally(); // AFT-007 BREAKER adapter: rally hits bank the relic arcs
  if (b.rally < 3) return;
  const bonus = Math.round(b.rally * 15 * scoreMult() * (upgN('rally') ? 1.5 : 1));
  G.score += bonus;
  if (G.megaT <= 0) gainMega(0.0035, 'rally'); // rallies feed Mega
  if (b.rally === 3 || b.rally % 3 === 0) {
    const hot = b.rally >= 9;
    addFloater(x, y - 22, 'RALLY ×' + b.rally + '  +' + bonus, hot ? '#ff7043' : '#ffd54f', 13 + Math.min(9, b.rally));
    tone(480 + Math.min(b.rally, 18) * 45, 0.08, 'square', 0.05);
    if (b.rally >= 6 && !SETTINGS.reduceShake) G.shake = Math.min(G.shake + 2, 8);
  }
  if (!G.rallyHintDone) { // teach the mechanic the first time it triggers
    G.rallyHintDone = true;
    setAnnounce('star', '#ffd54f', 'RALLY x3!', lex('ESCALATING POINTS · EVERY RALLY HIT CHARGES YOUR MEGA METER'), 3);
  }
}

// The Rift shards are EARNED, not handed over (2026-07-20: the old homing
// one-shot skill test with a real miss:
//  - SHOOTER modes: a RIFT COURIER — a swift bare crosser carrying the piece —
//    streaks across the cleared field ONCE. Shoot it down and the shard drops
//    (that falling pickup keeps the old generous homing — the test was the
//    shoot-down); let it reach the far edge and the rift closes.
//  - CLASSIC (calm, brick-only — no gun, crossers forbidden): the shard itself
//    falls FAST on a swaying line at a random column, one pass top-to-floor.
//    Catch it with the paddle or it is gone.
// Returns the courier brick (shooters) or the pickup (classic).
function spawnRiftShard(index, x = W / 2, y = Math.max(105, H * 0.22)) {
  if (!secretEligible() || index < 0 || index > 2 || G.secret.shards[index] ||
      G.secret.offered[index] || G.secret.pendingShard != null) return null;
  G.secret.offered[index] = true;
  G.secret.pendingShard = index;
  // The chase beat is fair: no leftover volley steals a life mid-pursuit.
  G.enemyShots = []; G.telegraphs = []; G.columnStrikes = [];
  const found = secretShardCount();
  SFX.mega();
  if (G.mode !== 'classic') {
    const cs = SKIN.secret.courier || { id: SKIN.bonusFlock.id, t: 'psychic', name: 'RIFT COURIER' };
    const fromLeft = gameRand() < 0.5;
    const cy = Math.max(120, H * (0.26 + gameRand() * 0.08));
    const courier = {
      bx: fromLeft ? -60 : W + 60, by: cy, hx: 0, hy: 0, row: 0, col: 0,
      w: 42, h: 38, hp: 2, maxHp: 2,
      poke: { id: cs.id, t: cs.t }, flash: 0, wobble: gameRand() * Math.PI * 2,
      bare: true, shiny: true, // the rift glimmer — reuse the shiny sparkle tell
      // ~4.2s on screen at any width: swift, but honest to track and hit
      crosser: { vx: (fromLeft ? 1 : -1) * Math.max(210, W * 0.26), bobPh: gameRand() * 6 },
      courier: { shardIndex: index },
    };
    // each courier flies its OWN pattern (owner request, 2026-07-23): never
    // the same twice in one run, and the pick rides gameRand so different
    // seeds meet different escorts. Old checkpoints lack the list — lazy-init.
    {
      const pool = ['sway', 'weave', 'dash', 'dive'];
      const used = G.secret.courierPats || (G.secret.courierPats = []);
      const avail = pool.filter(p => !used.includes(p));
      const pick = avail.length ? avail : pool;
      const pat = pick[Math.min(pick.length - 1, Math.floor(gameRand() * pick.length))];
      used.push(pat);
      courier.crosser.pat = pat;
    }
    G.bricks.push(courier);
    getSprite(cs.id);
    // strip, not a hero card — the player must SEE the courier to track it
    setAnnounce('fairy', '#d780ff', 'A RIFT COURIER!',
      'SHOOT IT DOWN — IT CARRIES PIECE ' + (index + 1) + '/3 · MISS IT AND THE RIFT CLOSES', 3,
      found ? 'RIFT KEY · ' + found + '/3 PIECES HELD' : 'THE FIRST ARC IS HIDING SOMETHING');
    ringFx(courier.bx + G.fx, cy + G.fy, '#d780ff', 10, 150, 4, 0.65);
    return courier;
  }
  // classic: a fast, swaying, NON-homing fall at a random column — one pass
  const cx = 70 + gameRand() * Math.max(120, W - 140);
  const pu = {
    x: cx, y: -24, vy: 205, p: RIFT_SHARD, rot: index * 1.7,
    secretShard: true, swift: true, shardIndex: index, secretT: 9.5, hint: true,
  };
  G.powerups.push(pu);
  setAnnounce('fairy', '#d780ff', 'A RIFT SHARD FALLS',
    'CATCH PIECE ' + (index + 1) + '/3 BEFORE IT DROPS PAST — ONE CHANCE', 3,
    found ? 'RIFT KEY · ' + found + '/3 PIECES HELD' : 'THE FIRST ARC IS HIDING SOMETHING');
  ringFx(cx, 40, '#d780ff', 10, 150, 4, 0.65);
  return pu;
}
function collectPickup(pu) {
  if (G.runStats) G.runStats.itemsCaught++;
  // AFT-007: the bond web keys off the RELIC loop now (webRelicProcs) —
  // pickups only feed the aegis-side guardian source (potions)
  if (pu.p && pu.p.key === 'heal') webGuardianCharge();
  // GRACE LIGHT (light affinity): mending also banks Mega
  if (pu.p && pu.p.key === 'heal' && stackN('grace') && G.megaT <= 0) {
    gainMega(Math.min(0.4, 0.15 * effStacks(stackN('grace'))), 'grace'); // §9.9: one potion banks ≤40% Surge
  }
  if (pu.secretShard || pu.p.key === 'riftShard') {
    const i = Math.max(0, Math.min(2, pu.shardIndex || 0));
    G.secret.shards[i] = true;
    G.secret.pendingShard = null;
    const held = secretShardCount();
    G.score += [400, 600, 1000][i];
    burst(pu.x, pu.y, '#d780ff', 34, 340, 0.9);
    ringFx(pu.x, pu.y, '#80d8ff', 12, 210, 5, 0.75);
    sparkle(pu.x, pu.y, 12, true);
    G.freeze = Math.max(G.freeze, 0.12);
    G.shake = Math.max(G.shake, 9);
    SFX.mega();
    if (held === 3) {
      setAnnounce('fairy', '#ffffff', 'RIFT KEY COMPLETE!',
        SKIN.secret.replaced, 3.5,
        SKIN.secret.breaking);
    } else {
      setAnnounce('fairy', '#d780ff', 'RIFT SHARD ' + held + '/3 SECURED',
        i === 0 ? SKIN.secret.hint1 : SKIN.secret.hint2, 2.8,
        '+' + [400, 600, 1000][i] + ' · KEEP THE SET INTACT');
    }
  } else if (pu.p.key === 'element') {
    // pure element swap — no other effect, just fixes your matchup.
    // SPACE JUNKIE type changes are shorter-lived: they revert to the
    // pilot's base type on a visible timer
    G.ballElement = pu.p.t;
    G.ballElementT = (G.mode === 'junkie' ? 20 : 30) * (1 + 0.5 * upgN('attune')); // PRISM: ATTUNE
    G.resistStreak = 0;
    SFX.power();
    burst(pu.x, pu.y, TYPE_COLORS[pu.p.t], 16, 200);
    // PRISM SCALE proc: the extended clock is announced AT the pickup — the
    // tier stops being an invisible multiplier on a timer nobody reads
    if (upgN('attune')) procName('attune', pu.x, pu.y - 22, 'ATTUNED · +50% DURATION', '#4dd0e1', 11);
    celestialSector('t');   // CELESTIAL GUARDIAN: a type event
    const strong = typeBeatsList(pu.p.t).slice(0, 3).map(typeLabel).join(', ');
    setAnnounce(pu.p.t, TYPE_COLORS[pu.p.t], typeLabel(pu.p.t) + ' ' + ((SKIN.strings && SKIN.strings.orbWord) || 'BALL'),
      strong ? '2× vs ' + strong : 'ELEMENT CHANGED', 1.8);
  } else if (pu.p.key === 'pokeball') {
    const isNew = !G.trial && !G.daily && addToDex(pu.dexId, pu.shiny);
    G.caughtRun++;
    SFX.gotcha();
    burst(pu.x, pu.y, pu.shiny ? '#ffd700' : '#ef5350', 18, 220);
    sparkle(pu.x, pu.y, pu.shiny ? 12 : 6, pu.shiny);
    // AFT-007: the old catch score bonus lives on mastery medals now
    // (G.medalScoreBonus in scoreMult); saved G.catchBonus is honored forever
    const nm = (SKIN.names[pu.dexId] || SKIN.strings.creature).toUpperCase();
    const research = isNew ? dexRewardAt(DEX.size) : null;
    if (research) {
      setAnnounce(research.icon, research.color, research.name + ' UNLOCKED!',
        research.desc, 3.1, DEX.size + SKIN.strings.researched, pu.dexId, pu.shiny);
      SFX.mega();
    } else {
      setAnnounce(null, pu.shiny ? '#ffd700' : isNew ? '#66bb6a' : '#ef5350',
        (pu.shiny ? SKIN.strings.shinyTag + ' ' : '') + nm + ' CAUGHT!',
        (G.trial || G.daily) ? (G.daily ? 'DAILY — CATCH NOT REGISTERED · +250 PTS' : 'TRIAL — CATCH NOT REGISTERED · +250 PTS')
          : isNew ? SKIN.strings.newEntry : SKIN.strings.dupEntry,
        2.2, null, pu.dexId, pu.shiny);
    }
    G.score += isNew ? 100 : 250;
  } else {
    applyPower(pu.p, pu.srcType);
    burst(pu.x, pu.y, pu.p.color, 16, 200);
  }
}

// signature legendary mechanics — each region's boss fights differently
function bossAbility(boss) {
  const id = boss.poke.id;
  const ab = boss.secretBoss ? { name: 'MAX MIRAGE', cd: 5.4 }
    : boss.mythic ? (SKIN.mythicAbilities[id] || { name: 'MYTHIC BLINK', cd: 5 })
      : SKIN.bossAbilities[id] || null;
  if (!ab) return;
  // Signature attacks own the arena briefly. Pausing the baseline gun before
  // and after the ability prevents two unrelated patterns from forming an
  // accidental, unreadable wall.
  boss.fireQuietT = Math.max(boss.fireQuietT || 0, 1.0);
  G.bossShotCD = Math.max(G.bossShotCD, 1.35);
  const bx = boss.bx + G.fx, by = boss.by + G.fy;
  if (boss.secretBoss) {
    // A readable VMAX pattern: blink, then a seven-shot psychic halo with a
    // conspicuous safe lane aimed at the player. It asks for movement without
    // turning the secret reward into a bullet-hell tax.
    burst(bx, by, '#d780ff', 34, 360, 0.75);
    const lim = Math.min(W * 0.28, boss.w / 2 + 28);
    boss.hx = lim + gameRand() * Math.max(1, W - lim * 2) - G.fx;
    boss.bx = boss.hx; boss.flash = 1;
    const nx = boss.bx + G.fx;
    burst(nx, by, '#80d8ff', 34, 360, 0.75);
    const aim = Math.atan2(shipY() - by, G.paddle.x - nx);
    const sp = (185 + diff().lv * 9) * diff().shotSpeed;
    const mirageVolley = nextEnemyVolley();
    for (let i = 0; i < 8; i++) {
      if (i === 4) continue; // open lane through the center of the fan
      const a = aim + (i - 4) * Math.PI * 2 / 8;
      spawnEnemyShot({ x: nx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        boss: true, type: 'psychic', species: 151, kind: 'mirage', classKey: 'standard', volleyId: mirageVolley });
    }
    ringFx(nx, by, '#ffffff', 10, 170, 4, 0.55);
    tone(980, 0.2, 'sine', 0.07, -480);
  } else switch (id) {
    case 151: {
      // Phase 1 alternates ECHO BUBBLES (the normal-fire answer) with the halo.
      // Three wobbly bubbles ride the FEATHER lifecycle with HIGH sway + a slow
      // fall, bursting into a 4-way radial micro POP at the ship band — cheap for
      // Cap 3; skip the turn if any survive (focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1
        && (boss.bubbleTurn = !boss.bubbleTurn) && !G.enemyShots.some(s => s.feather)) {
        const bVolley = nextEnemyVolley();
        for (let i = 0; i < 3; i++) {
          spawnEnemyShot({ x: bx + (i - 1) * 44, y: by + 10, vx: 0, vy: 0, boss: true,
            type: 'psychic', species: 151, kind: 'bubble', classKey: 'heavy',
            visualR: 12, hitR: 10, volleyId: bVolley,
            feather: { t: 0, burstAt: shipY() - 40, sway: 1.4 + i * 0.5 + gameRand() * 0.3, fan: 4, src: boss } });
        }
        setCombatNotice('ECHO BUBBLES — SHOOT THEM DOWN!', '#b3e5fc', 1.8);
        ringFx(bx, by, '#b3e5fc', 6, 120, 3, 0.4);
        tone(760, 0.2, 'sine', 0.05, 240);
        break;
      }
      // GENESIS HALO: a rotating halo with one generous missing spoke
      const lim = boss.w / 2 + 24;
      boss.hx = lim + gameRand() * Math.max(1, W - lim * 2) - G.fx; boss.bx = boss.hx;
      const sp = (190 + diff().lv * 8) * diff().shotSpeed, rot = G.time * 0.7;
      for (let i = 0; i < 8; i++) if (i !== 5) {
        const a = rot + i * Math.PI / 4;
        spawnEnemyShot({ x: boss.bx + G.fx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          boss: true, type: 'psychic', species: 151, kind: 'bubble', classKey: 'standard', turn: 0.13 });
      }
      ringFx(boss.bx + G.fx, by, '#ff80ab', 8, 145, 4, 0.5); break;
    }
    case 251: { // Celebi: MYTHIC DUEL (Milestone 4 Round C).
      // Phase 1 alternates BLOOM PODS (the normal-fire answer) with the seed
      // bloom. Two pods orbit FIXED anchors flanking the boss in ANTI-PHASE on
      // the GEAR lifecycle, each dripping one aimed seed micro per metronome beat
      // — a drip that stacks up if ignored. Two basic hits deny a pod (heavy,
      // interceptHP 2); pods fizzle after 9s or if Celebi falls. Pairing rule:
      // Celebi must NOT feel like Lugia's feathers — it borrows Dialga's gear.
      // Cap 2; skip the turn if any survive (focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1
        && (boss.podTurn = !boss.podTurn) && !G.enemyShots.some(s => s.gear)) {
        const pVolley = nextEnemyVolley();
        const gr = Math.max(58, boss.w * 0.55), flank = Math.max(70, boss.w * 0.85);
        for (let i = 0; i < 2; i++) {
          spawnEnemyShot({ x: bx, y: by, vx: 0, vy: 0, boss: true, type: 'grass',
            species: 251, kind: 'seed', classKey: 'heavy', visualR: 12, hitR: 10, volleyId: pVolley,
            gear: { t: 0, life: 9, ang: i * Math.PI, r: gr, ox: (i ? 1 : -1) * flank, beat: 0, src: boss } });
        }
        setCombatNotice('BLOOM PODS — SHOOT THEM DOWN!', '#9ccc65', 1.8);
        ringFx(bx, by, '#9ccc65', 6, 120, 3, 0.4);
        tone(560, 0.2, 'triangle', 0.05, 140);
        break;
      }
      // TIME BLOOM: slows time, then plants a slow spiralling seed bloom
      G.timeWarpT = 2.4;
      const sp = 145 * diff().shotSpeed;
      const seedVolley = nextEnemyVolley();
      for (let i = 0; i < 5; i++) { const a = G.time + i * Math.PI * 2 / 5; spawnEnemyShot({ x: bx, y: by,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, boss: true, type: 'grass', species: 251,
        kind: 'seed', classKey: 'standard', volleyId: seedVolley, turn: 0.2 }); }
      ringFx(bx, by, '#9ccc65', 10, 180, 4, 0.7); break;
    }
    case 385: { // Jirachi: MYTHIC DUEL (Milestone 4 Round C).
      // Phase 1 alternates WISH STARS (the normal-fire answer) with the falling-
      // star lanes. Three star anchors park near the boss's flanks on the ORBIT
      // lifecycle (stationary, ghosted, drawn small) and — after launchAt 4.0 —
      // an ignored wish comes due as a Doom Desire COLUMN at its lane (orbit
      // launchType:'column'), not an aimed shot. Two basic hits deny one (heavy,
      // interceptHP 2); orphan-fizzle if Jirachi falls. Cap 3; skip the turn if
      // any survive (focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1
        && (boss.wishTurn = !boss.wishTurn) && !G.enemyShots.some(s => s.orbit)) {
        const wVolley = nextEnemyVolley();
        const flank = Math.max(80, boss.w * 0.7);
        for (let i = 0; i < 3; i++) {
          const sx = Math.max(30, Math.min(W - 30, bx + (i - 1) * flank));
          spawnEnemyShot({ x: sx, y: by + 20, vx: 0, vy: 0, boss: true, type: boss.poke.t,
            species: 385, kind: 'star', classKey: 'heavy', visualR: 11, hitR: 9, ghost: 0.5, volleyId: wVolley,
            orbit: { t: 0, launchAt: 4.0, stationary: true, launchType: 'column', color: '#ffd54f', src: boss } });
        }
        setCombatNotice('WISH STARS — SHOOT THEM DOWN!', '#ffd54f', 1.8);
        ringFx(bx, by, '#ffd54f', 6, 120, 3, 0.4);
        tone(880, 0.22, 'sine', 0.05, 200);
        break;
      }
      // DOOM DESIRE: three readable falling-star lanes
      const gap = Math.min(120, W * 0.16);
      for (const off of [-gap, 0, gap]) G.columnStrikes.push({ x: Math.max(28, Math.min(W - 28, G.paddle.x + off)), w: 34, warn: 1.15, strike: 0.26, color: '#ffd54f' });
      break;
    }
    case 491: { // Darkrai: MYTHIC DUEL (Milestone 4 Round C).
      // Phase 1 alternates HAUNTING WISPS (the normal-fire answer) with the dark
      // fan. Three wisps ride the FEATHER lifecycle with `home` — they STALK the
      // pilot's lane (~40 px/s drift toward the ship's x) and burst into a 3-way
      // fan at the ship band. The stalk makes camping one lane fatal; normal fire
      // clears them cheaply. Two basic hits deny one (heavy, interceptHP 2);
      // orphan-fizzle if Darkrai falls. Cap 3; skip the turn if any survive.
      if (G.mode === 'junkie' && boss.phase === 1
        && (boss.hauntTurn = !boss.hauntTurn) && !G.enemyShots.some(s => s.feather)) {
        const hVolley = nextEnemyVolley();
        for (let i = 0; i < 3; i++) {
          spawnEnemyShot({ x: bx + (i - 1) * 46, y: by + 10, vx: 0, vy: 0, boss: true,
            type: boss.poke.t, species: 491, kind: 'wisp', classKey: 'heavy',
            visualR: 11, hitR: 9, volleyId: hVolley,
            feather: { t: 0, burstAt: shipY() - 40, sway: (i - 1) * 0.6 + gameRand() * 0.4, fan: 3, home: true, src: boss } });
        }
        setCombatNotice('HAUNTING WISPS — SHOOT THEM DOWN!', '#9575cd', 1.8);
        ringFx(bx, by, '#9575cd', 6, 120, 3, 0.4);
        tone(300, 0.22, 'sine', 0.05, -120);
        break;
      }
      // NIGHT TERROR: vanishes, crosses behind you, returns with a dark fan
      boss.phaseT = 1.5;
      boss.hx = Math.max(boss.w / 2, Math.min(W - boss.w / 2, W - G.paddle.x)) - G.fx; boss.bx = boss.hx;
      G.telegraphs.push({ br: boss, boss: true, fan: true, t: 0.85, max: 0.85 });
      burst(boss.bx + G.fx, by, '#5c4b8a', 28, 280, 0.7); break;
    }
    case 494: { // Victini: MYTHIC DUEL (Milestone 4 Round C).
      // Phase 1 alternates V-SPARKS (the normal-fire answer) with the victory
      // lap. Three sparks orbit Victini on the ORBIT lifecycle and — after
      // launchAt 3.5 — each launches as an aimed HEAVY ember. Two basic hits deny
      // one before it fires (heavy, interceptHP 2); orphan-fizzle if Victini
      // falls. Cap 3; skip the turn if any survive (focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1
        && (boss.sparkTurn = !boss.sparkTurn) && !G.enemyShots.some(s => s.orbit)) {
        const sVolley = nextEnemyVolley();
        for (let i = 0; i < 3; i++) {
          spawnEnemyShot({ x: bx, y: by, vx: 0, vy: 0, boss: true, type: 'fire',
            species: 494, kind: 'ember', classKey: 'heavy', visualR: 12, hitR: 10, volleyId: sVolley,
            orbit: { t: 0, launchAt: 3.5, ang: i * Math.PI * 2 / 3, r: Math.max(72, boss.w * 0.8), src: boss } });
        }
        setCombatNotice('V-SPARKS — SHOOT THEM DOWN!', '#ffb74d', 1.8);
        ringFx(bx, by, '#ffb74d', 6, 120, 3, 0.4);
        tone(660, 0.22, 'sine', 0.06, 220);
        break;
      }
      // VICTORY BURN: a fast victory lap leaves a five-way flame wake
      boss.sweep = { dir: G.paddle.x > bx ? 1 : -1, t: 1.8, fast: true };
      const aim = Math.atan2(shipY() - by, G.paddle.x - bx), sp = 225 * diff().shotSpeed;
      const vVolley = nextEnemyVolley();
      for (const off of [-0.5, -0.25, 0, 0.25, 0.5]) spawnEnemyShot({ x: bx, y: by,
        vx: Math.cos(aim + off) * sp, vy: Math.sin(aim + off) * sp, boss: true, type: 'fire', species: 494,
        kind: 'ember', classKey: 'standard', volleyId: vVolley });
      break;
    }
    case 719: { // Diancie: MYTHIC DUEL (Milestone 4 Round C).
      // Phase 1 alternates JEWEL TURRETS (the normal-fire answer) with DIAMOND
      // STORM. Two crystal nodes descend to fixed arena flanks and HOLD on the
      // CONDUIT lifecycle (no drip, 10s self-expiry). While a node lives, every
      // DIAMOND STORM adds +1 flanking column at that node's x — Zekrom's buff-
      // read (cross-gauntlet reuse). Pairing rule: Diancie must NOT feel like
      // Yveltal's drain wisps — it borrows Zekrom's conduit. Two basic hits
      // shatter one (heavy, interceptHP 2); orphan-fizzle if Diancie falls.
      // Cap 2; skip the turn if any survive (focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1
        && (boss.jewelTurn = !boss.jewelTurn) && !G.enemyShots.some(s => s.conduit)) {
        const jVolley = nextEnemyVolley();
        const holdY = shipY() - 210;
        for (let i = 0; i < 2; i++) {
          spawnEnemyShot({ x: W * (i ? 0.72 : 0.28), y: by, vx: 0, vy: 0, boss: true,
            type: boss.poke.t, species: 719, kind: 'crystal', classKey: 'heavy',
            visualR: 12, hitR: 10, volleyId: jVolley,
            conduit: { t: 0, life: 10, holdY, src: boss } });
        }
        setCombatNotice('JEWEL TURRETS — SHOOT THEM DOWN!', '#f8bbd0', 1.8);
        ringFx(bx, by, '#f8bbd0', 6, 120, 3, 0.4);
        tone(820, 0.2, 'sine', 0.05, 180);
        break;
      }
      // DIAMOND STORM: two facets close around the pilot's lane + a center gleam,
      // plus +1 column at each live JEWEL TURRET's x (so 1–2 extra facets).
      const gap = Math.min(105, W * 0.14);
      for (const off of [-gap, gap]) G.columnStrikes.push({ x: Math.max(30, Math.min(W - 30, G.paddle.x + off)), w: 48, warn: 1.2, strike: 0.42, color: '#f8bbd0' });
      G.columnStrikes.push({ x: G.paddle.x, w: 26, warn: 1.65, strike: 0.28, color: '#80d8ff' });
      for (const s of G.enemyShots) if (s.conduit && !s.dead)
        G.columnStrikes.push({ x: s.x, w: 46, warn: 1.35, strike: 0.42, color: '#f8bbd0' });
      break;
    }
    case 802: { // Marshadow: MYTHIC DUEL (Milestone 4 Round C).
      // SHADOW SNEAK — the short, direct rush now leaves 2 shadow afterimages
      // along its path (Koraidon's imageDrops rider, parameterized: kind 'fist',
      // species 802, launchAt 3.0 → each fires an aimed heavy fist). Pairing rule:
      // Marshadow must NOT feel like Lunala's motes — it borrows Koraidon's dash
      // wake (cross-gauntlet reuse). Two basic hits disperse one; cap: no drops
      // if 2 afterimages already live (the rush's own skip-if-alive guard).
      boss.sweep = { dir: G.paddle.x > bx ? 1 : -1, t: 1.15, fast: true };
      if (G.mode === 'junkie' && boss.phase === 1) {
        const live = G.enemyShots.reduce((n, s) => n + (s.afterimage && !s.dead ? 1 : 0), 0);
        if (live < 2) {
          boss.sweep.imageDrops = 2; boss.sweep.imageGap = 1.15 / 3; boss.sweep.imageT = 1.15 / 3;
          boss.sweep.imageKind = 'fist'; boss.sweep.imageSpecies = 802; boss.sweep.imageLaunchAt = 3.0;
          boss.sweep.imageNotice = 'SHADOW SNEAK — SHOOT THEM DOWN!';
        }
      }
      G.telegraphs.push({ br: boss, boss: true, fan: true, t: 0.48, max: 0.48 }); break;
    }
    case 893: { // Zarude: MYTHIC DUEL (Milestone 4 Round C).
      // Phase 1 alternates BINDING VINES (the normal-fire answer) with the vine
      // fan. Two vine anchors orbit FIXED points flanking the boss in ANTI-PHASE
      // on the GEAR lifecycle, each lashing one aimed 'vine' micro every OTHER
      // metronome beat (`dripEvery 2` — a slower drip than Celebi's pods that
      // still stacks up if ignored). Pairing rule: Zarude must NOT feel like
      // Eternatus's cysts — it borrows Dialga's gear. Two basic hits sever one
      // (heavy, interceptHP 2); anchors fizzle after 9s or if Zarude falls. Cap 2;
      // skip the turn if any survive (focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1
        && (boss.vineTurn = !boss.vineTurn) && !G.enemyShots.some(s => s.gear)) {
        const vVolley = nextEnemyVolley();
        const gr = Math.max(58, boss.w * 0.55), flank = Math.max(70, boss.w * 0.85);
        for (let i = 0; i < 2; i++) {
          spawnEnemyShot({ x: bx, y: by, vx: 0, vy: 0, boss: true, type: 'grass',
            species: 893, kind: 'vine', classKey: 'heavy', visualR: 12, hitR: 10, volleyId: vVolley,
            gear: { t: 0, life: 9, ang: i * Math.PI, r: gr, ox: (i ? 1 : -1) * flank, beat: 0, dripEvery: 2, src: boss } });
        }
        setCombatNotice('BINDING VINES — SHOOT THEM DOWN!', '#66bb6a', 1.8);
        ringFx(bx, by, '#66bb6a', 6, 120, 3, 0.4);
        tone(240, 0.2, 'triangle', 0.05, 120);
        break;
      }
      // POWER WHIP: a heavy vine fan from an alternating arena flank.
      boss.hx = (boss.hx < W / 2 ? W * 0.74 : W * 0.26) - G.fx; boss.bx = boss.hx;
      const aim = Math.atan2(shipY() - by, G.paddle.x - (boss.bx + G.fx)), sp = 165 * diff().shotSpeed;
      const vineVolley = nextEnemyVolley();
      for (const off of [-0.7, -0.35, 0, 0.35, 0.7]) spawnEnemyShot({ x: boss.bx + G.fx, y: by,
        vx: Math.cos(aim + off) * sp, vy: Math.sin(aim + off) * sp, boss: true, type: 'grass', species: 893,
        kind: 'vine', classKey: 'standard', volleyId: vineVolley, turn: 0.2 });
      break;
    }
    case 1025: { // Pecharunt: MYTHIC DUEL (Milestone 4 Round C).
      // Phase 1 alternates MOCHI PUPPETS (the normal-fire answer) with the poison
      // wheel. Three mochi ride the FEATHER lifecycle with a HEAVY sway (55px
      // fan of 3 toxic micros at the ship band. Pairing rule: Pecharunt must NOT
      // basic hits pop one (heavy, interceptHP 2); orphan-fizzle if Pecharunt
      // falls. Cap 3; skip the turn if any survive (focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1
        && (boss.mochiTurn = !boss.mochiTurn) && !G.enemyShots.some(s => s.feather)) {
        const mVolley = nextEnemyVolley();
        for (let i = 0; i < 3; i++) {
          spawnEnemyShot({ x: bx + (i - 1) * 46, y: by + 10, vx: 0, vy: 0, boss: true,
            type: 'poison', species: 1025, kind: 'toxic', classKey: 'heavy',
            visualR: 12, hitR: 10, volleyId: mVolley,
            feather: { t: 0, burstAt: shipY() - 40, sway: 2.2 + i * 0.6 + gameRand() * 0.4, swayAmp: 55, fan: 3, src: boss } });
        }
        setCombatNotice('MOCHI PUPPETS — SHOOT THEM DOWN!', '#ce93d8', 1.8);
        ringFx(bx, by, '#ce93d8', 6, 120, 3, 0.4);
        tone(360, 0.2, 'triangle', 0.05, -120);
        break;
      }
      // POISON WHEEL: mirror-steps and hangs a crooked toxic wheel.
      boss.hx = Math.max(boss.w / 2, Math.min(W - boss.w / 2, W - G.paddle.x)) - G.fx; boss.bx = boss.hx;
      const sp = 180 * diff().shotSpeed;
      const mochiVolley = nextEnemyVolley();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + (i % 2 ? 0.2 : -0.2); spawnEnemyShot({
        x: boss.bx + G.fx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, boss: true,
        type: 'poison', species: 1025, kind: 'toxic', classKey: 'standard', volleyId: mochiVolley, wave: 16 }); }
      break;
    }
    case 150: {
      // STARFIGHTER phase 1 alternates TELEPORT with FOCUS ORBS — three
      // slow psychic charges that orbit him. Two basic hits deny an orb;
      // ignored ~4s, each launches as an aimed HEAVY shot. This is normal
      // fire's showcase move — charge is wasted on 2-HP targets.
      if (G.mode === 'junkie' && boss.phase === 1 && !boss.mythic && (boss.orbTurn = !boss.orbTurn)
        && !G.enemyShots.some(s => s.orbit)) {
        const orbVolley = nextEnemyVolley();
        for (let i = 0; i < 3; i++) {
          spawnEnemyShot({ x: bx, y: by, vx: 0, vy: 0, boss: true, type: 'psychic',
            species: 150, kind: 'prism', classKey: 'heavy', volleyId: orbVolley,
            orbit: { t: 0, launchAt: 4, ang: i * Math.PI * 2 / 3, r: Math.max(72, boss.w * 0.8), src: boss } });
        }
        setCombatNotice('FOCUS ORBS — SHOOT THEM DOWN!', '#c06cff', 1.8);
        ringFx(bx, by, '#c06cff', 6, 120, 3, 0.4);
        tone(660, 0.22, 'sine', 0.06, 220);
        break;
      }
      // teleport — a 0.5s anticipation (guards compress, psychic flash)
      // THEN the jump, so the wings vanish and reform WITH it
      burst(bx, by, '#ec407a', 20, 260, 0.5);
      const lim = boss.w / 2 + 20;
      boss.tpX = lim + gameRand() * (W - lim * 2) - G.fx;
      boss.teleportAt = 0.5;
      boss.reformT = 1.0; // compress now, reform after the jump
      tone(880, 0.18, 'sine', 0.06, -400);
      break;
    }
    case 249: { // Lugia: THE STORM THAT HUNTS (Milestone 4).
      // Phase 1 alternates STORM FEATHERS (the normal-fire answer) with
      // TAILWIND; phase 2+ is all TAILWIND (feathers are a phase-1 move). Each
      // feather is a 2-HP heavy shot that drifts DOWN on a sine path (pushed by
      // the active wind) and bursts into an aimed micro FAN at the ship band —
      // cheap for normal fire, wasteful for a charge line. Cap 3, skip the turn
      if (G.mode === 'junkie' && boss.phase === 1 && !boss.mythic
        && (boss.featherTurn = !boss.featherTurn) && !G.enemyShots.some(s => s.feather)) {
        const fVolley = nextEnemyVolley();
        for (let i = 0; i < 3; i++) {
          spawnEnemyShot({ x: bx + (i - 1) * 42, y: by + 10, vx: 0, vy: 0, boss: true,
            type: 'flying', species: 249, kind: 'aeroring', classKey: 'heavy',
            visualR: 13, hitR: 10, volleyId: fVolley,
            feather: { t: 0, burstAt: shipY() - 40, sway: (i - 1) * 0.7 + gameRand() * 0.5, src: boss } });
        }
        setCombatNotice('STORM FEATHERS — SHOOT THEM DOWN!', '#b3e5fc', 1.8);
        ringFx(bx, by, '#b3e5fc', 6, 120, 3, 0.4);
        tone(720, 0.2, 'sine', 0.05, 180);
        break;
      }
      // TAILWIND CURRENT: a lane push toward whichever side has more open space,
      // so it off-centers the pilot's aim. In shooter modes it drifts the
      // pilot's bolts AND enemy micro shots alike (fair both ways); the ball
      // modes keep the untouched gust ball-curve. It NEVER moves the ship.
      G.gustT = 4;
      G.gustDir = (G.paddle.x < W / 2) ? 1 : -1;
      setCombatNotice(G.gustDir > 0 ? 'TAILWIND →' : '← TAILWIND', '#b3e5fc', 2);
      tone(180, 0.6, 'sawtooth', 0.06, 220);
      break;
    }
    case 384: { // Rayquaza: THE SKY SERPENT (Milestone 4 Round B).
      // Phase 1 alternates METEOR SHARDS (the normal-fire answer) with SKY
      // SWEEP. Each shard is a 2-HP heavy comet on the feather lifecycle with
      // sway:0 and a downward ACCELERATION (~60 px/s²) instead of wind coupling
      // — it starts slow and commits, then bursts into 4 aimed comet micros at
      // the ship band. Cap 3; skip the turn if any survive (focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1 && !boss.mythic
        && (boss.shardTurn = !boss.shardTurn) && !G.enemyShots.some(s => s.feather)) {
        const shVolley = nextEnemyVolley();
        for (let i = 0; i < 3; i++) {
          spawnEnemyShot({ x: bx + (i - 1) * 46, y: by + 10, vx: 0, vy: 0, boss: true,
            type: boss.poke.t, species: 384, kind: 'comet', classKey: 'heavy',
            visualR: 12, hitR: 10, volleyId: shVolley,
            feather: { t: 0, burstAt: shipY() - 40, sway: 0, accel: 60, vy0: 20, fan: 4, src: boss } });
        }
        setCombatNotice('METEOR SHARDS — SHOOT THEM DOWN!', '#ffcc80', 1.8);
        ringFx(bx, by, '#ffcc80', 6, 120, 3, 0.4);
        tone(300, 0.24, 'sawtooth', 0.06, 120);
        break;
      }
      // SKY SWEEP: the serpent crosses the whole width. Phase 2+ leaves a
      // 3-comet micro WAKE evenly along the traveled path (dropped in the sweep
      // mover) — the serpent's body itself becomes the hazard.
      boss.sweep = { dir: gameRand() < 0.5 ? -1 : 1, t: 2.6 };
      if (boss.phase >= 2) { boss.sweep.wake = 3; boss.sweep.wakeGap = 2.6 / 4; boss.sweep.wakeT = 2.6 / 4; }
      SFX.roar();
      break;
    }
    case 483: { // Dialga: THE CLOCKWORK BASTION (Milestone 4).
      // Phase 1 alternates CHRONO GEARS (the normal-fire answer) with TIME
      // DILATION. Two gear nodes orbit FIXED anchors flanking the boss in
      // ANTI-PHASE (180°) — one charged line can't skewer both. Each metronome
      // beat a live gear drips one aimed micro 'time' shot (a drip that stacks
      // up if ignored); two basic hits deny a gear (interceptHP 2, heavy class).
      // Gears fizzle after 9s (no burst) or if Dialga falls; skip the turn if
      // any gear lives (mirrors the focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1 && !boss.mythic
        && (boss.gearTurn = !boss.gearTurn) && !G.enemyShots.some(s => s.gear)) {
        const gVolley = nextEnemyVolley();
        const gr = Math.max(58, boss.w * 0.55), flank = Math.max(70, boss.w * 0.85);
        for (let i = 0; i < 2; i++) {
          spawnEnemyShot({ x: bx, y: by, vx: 0, vy: 0, boss: true, type: boss.poke.t,
            species: 483, kind: 'time', classKey: 'heavy', volleyId: gVolley,
            gear: { t: 0, life: 9, ang: i * Math.PI, r: gr, ox: (i ? 1 : -1) * flank, beat: 0, src: boss } });
        }
        setCombatNotice('CHRONO GEARS — SHOOT THEM DOWN!', '#8ecae6', 1.8);
        ringFx(bx, by, '#8ecae6', 6, 120, 3, 0.4);
        tone(680, 0.2, 'square', 0.05, 120);
        break;
      }
      // TIME DILATION: warps the arena clock. Ball modes keep the untouched
      // ball-slow; in shooter modes every enemy shot lurches on the metronome
      // square wave (enemyShotTimeScale) — the lurch IS the tell, so the cast
      // flash is reduceFlash-gated. Announced on the compact strip only.
      G.timeWarpT = 3.2;
      G.timeWarpClock = 0; // open on the fast downbeat
      setCombatNotice('TIME DILATION', '#8ecae6', 2);
      tone(70, 0.8, 'sawtooth', 0.1, -20);
      if (!SETTINGS.reduceFlash) flashFx(0.12, '142,202,230');
      break;
    }
    case 644: { // Zekrom: THE STORM ENGINE (Milestone 4 Round B).
      // Phase 1 alternates CHARGE CONDUITS (the normal-fire answer) with BOLT
      // STRIKE. Two conduit nodes descend to fixed mid-field lanes and hold for
      // 10s (no drip). While a conduit lives, every BOLT STRIKE adds +1 column
      // anchored at its x — thin the storm before it multiplies. Two basic hits
      // ground one; cap 2; skip the turn if any survive (focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1 && !boss.mythic
        && (boss.conduitTurn = !boss.conduitTurn) && !G.enemyShots.some(s => s.conduit)) {
        const cVolley = nextEnemyVolley();
        const holdY = shipY() - 210;
        for (let i = 0; i < 2; i++) {
          spawnEnemyShot({ x: W * (i ? 0.68 : 0.32), y: by, vx: 0, vy: 0, boss: true,
            type: boss.poke.t, species: 644, kind: 'plasma', classKey: 'heavy',
            visualR: 12, hitR: 10, volleyId: cVolley,
            conduit: { t: 0, life: 10, holdY, src: boss } });
        }
        setCombatNotice('CHARGE CONDUITS — SHOOT THEM DOWN!', '#80d8ff', 1.8);
        ringFx(bx, by, '#80d8ff', 6, 120, 3, 0.4);
        tone(400, 0.22, 'square', 0.05, 160);
        break;
      }
      // BOLT STRIKE: a lightning column at the pilot's lane, plus +1 column at
      // each live conduit's x (so 1–2 extra lightning lanes per cast).
      G.columnStrikes.push({ x: G.paddle.x, w: 52, warn: 1.0, strike: 0.32, color: '#80d8ff' });
      for (const s of G.enemyShots) if (s.conduit && !s.dead)
        G.columnStrikes.push({ x: s.x, w: 46, warn: 1.15, strike: 0.32, color: '#80d8ff' });
      tone(1200, 0.3, 'square', 0.04, -800);
      break;
    }
    case 717: { // Yveltal: THE LIFE THIEF (Milestone 4 Round B).
      // Phase 1 alternates DRAIN WISPS (the normal-fire answer) with OBLIVION
      // WING. Three 2-HP heavy wisps are exhaled BELOW him and spiral slowly
      // BACK UP toward him (inverted feathers on the wisp lifecycle); a wisp
      // that reaches him HEALS +3% maxHp, clamped so it can never re-cross the
      // current phase's entry threshold. Two basic hits pop one — the first boss
      // drain: ignoring it costs damage you already dealt. Cap 3; skip the turn
      // if any survive (mirrors the focus-orb guard).
      if (G.mode === 'junkie' && boss.phase === 1 && !boss.mythic
        && (boss.wispTurn = !boss.wispTurn) && !G.enemyShots.some(s => s.wisp)) {
        const wVolley = nextEnemyVolley();
        for (let i = 0; i < 3; i++) {
          spawnEnemyShot({ x: bx + (i - 1) * 48, y: by + 96, vx: 0, vy: 0, boss: true,
            type: boss.poke.t, species: 717, kind: 'feather', classKey: 'heavy',
            visualR: 11, hitR: 9, volleyId: wVolley,
            wisp: { t: 0, ang: i * Math.PI * 2 / 3, src: boss } });
        }
        ringFx(bx, by, '#ef5350', 6, 120, 3, 0.4);
        tone(240, 0.24, 'sine', 0.05, -140);
        break;
      }
      // OBLIVION WING: the five-shot fan telegraph.
      G.telegraphs.push({ br: boss, boss: true, fan: true, t: 0.6, max: 0.6 });
      break;
    }
    case 792: { // Lunala: THE MOON'S VEIL (Milestone 4 Round B).
      // PHANTOM PHASE turns her intangible (boss.phaseT) — but now the veil has
      // counterplay. Each cast also manifests 3 LUNAR MOTES: gear-style fixed
      // anchors (kind 'eclipse', drawn small) ringed around her cast position.
      // Destroying 2 SNAPS the phase early (phaseT 0); if the phase runs its full
      // duration, each survivor converts to one aimed crescent. Motes exist ONLY
      // during the phase (they fizzle the instant phaseT hits 0, for any reason).
      // Phase-2 garnish (tighter cadence) comes free from the generic lastStand
      // abilityCD multiplier (×0.62 in phase 2 — a 2-phase legendary's phase 2 IS
      // its last stand), which already beats the ×0.8 design target.
      boss.phaseT = 2.6;
      tone(520, 0.5, 'sine', 0.05, 300);
      if (G.mode === 'junkie' && !boss.mythic) {
        const mVolley = nextEnemyVolley();
        const mr = Math.max(64, boss.w * 0.9);
        boss.moteSpawn = 3;
        for (let i = 0; i < 3; i++) {
          const a = i * Math.PI * 2 / 3 - Math.PI / 2;
          spawnEnemyShot({ x: bx, y: by, vx: 0, vy: 0, boss: true,
            type: boss.poke.t, species: 792, kind: 'eclipse', classKey: 'heavy',
            visualR: 12, hitR: 10, volleyId: mVolley,
            mote: { t: 0, ox: Math.cos(a) * mr, oy: Math.sin(a) * mr * 0.7, src: boss } });
        }
        setCombatNotice('LUNAR MOTES — SHOOT THEM DOWN!', '#b39ddb', 1.8);
        ringFx(bx, by, '#b39ddb', 6, 120, 3, 0.4);
      }
      break;
    }
    case 890: { // Eternatus: THE ETERNAL CANNON (Milestone 4 Round B).
      // Phase 1 alternates VENOM CYSTS (the normal-fire answer) with DYNAMAX
      // CANNON. Two cysts drift down on the FEATHER lifecycle (slow fall + gentle
      // sway) and burst into 3 toxic micros at the ship band. WHILE ANY CYST LIVES
      // the toxic perimeter rain thickens 7→9 (spawnBossFire case 890 reads the
      // s.cyst flag, mirroring Zekrom's conduit read). Two basic hits lance one;
      // dense — the buff is the threat, not clutter.
      if (G.mode === 'junkie' && boss.phase === 1 && !boss.mythic
        && (boss.cystTurn = !boss.cystTurn) && !G.enemyShots.some(s => s.cyst)) {
        const cyVolley = nextEnemyVolley();
        for (let i = 0; i < 2; i++) {
          spawnEnemyShot({ x: bx + (i ? 44 : -44), y: by + 10, vx: 0, vy: 0, boss: true,
            type: boss.poke.t, species: 890, kind: 'toxic', classKey: 'heavy',
            visualR: 11, hitR: 9, cyst: true, volleyId: cyVolley,
            feather: { t: 0, burstAt: shipY() - 40, sway: (i ? 0.6 : -0.6) + gameRand() * 0.4, fan: 3, src: boss } });
        }
        setCombatNotice('VENOM CYSTS — SHOOT THEM DOWN!', '#b388ff', 1.8);
        ringFx(bx, by, '#b388ff', 6, 120, 3, 0.4);
        tone(140, 0.24, 'sawtooth', 0.06, 60);
        break;
      }
      // DYNAMAX CANNON: wide warned beam under itself.
      G.columnStrikes.push({ x: bx, w: Math.max(90, boss.w * 0.6), warn: 1.2, strike: 0.5, color: '#b388ff' });
      tone(90, 0.7, 'sawtooth', 0.08, 40);
      break;
    }
    case 1007: { // Koraidon: THE PARADOX CHARGER (Milestone 4 Round B).
      // WILD CHARGE is a fast homing dash. Each dash drops 3 AFTERIMAGES evenly
      // along the traveled path — orbit-lifecycle STATIONARY launchers (kind
      // 'shock', drawn small + ghosted) that, after 3.5s, each fire one aimed
      // Cap: if 3 afterimages already live, the dash drops none. Two basic hits
      // disperse one. Phase-2 garnish (more dashes) comes free from the generic
      // lastStand abilityCD multiplier (×0.62 in phase 2 — a 2-phase legendary's
      // phase 2 IS its last stand), which already beats the spec's ×0.8 target;
      // do NOT stack another multiplier (Lunala-style inheritance).
      boss.sweep = { dir: G.paddle.x > bx ? 1 : -1, t: 1.5, fast: true };
      if (G.mode === 'junkie' && !boss.mythic) {
        const live = G.enemyShots.reduce((n, s) => n + (s.afterimage && !s.dead ? 1 : 0), 0);
        if (live < 3) { boss.sweep.imageDrops = 3; boss.sweep.imageGap = 1.5 / 4; boss.sweep.imageT = 1.5 / 4; }
      }
      SFX.enrage();
      break;
    }
    default:
      if (boss.mythic) { // MYTHIC BLINK: vanish, reappear, radial burst
        burst(bx, by, '#ff80ab', 26, 300, 0.6);
        const lim2 = boss.w / 2 + 24;
        boss.hx = lim2 + gameRand() * (W - lim2 * 2) - G.fx;
        boss.bx = boss.hx;
        boss.flash = 1;
        burst(boss.bx + G.fx, by, '#ff80ab', 26, 300, 0.6);
        const nR = 6, spR2 = (200 + diff().lv * 10) * diff().shotSpeed;
        for (let i2 = 0; i2 < nR; i2++) {
          const a2 = (i2 / nR) * Math.PI * 2 + gameRand() * 0.4;
          spawnEnemyShot({ x: boss.bx + G.fx, y: by, vx: Math.cos(a2) * spR2, vy: Math.sin(a2) * spR2,
            boss: true, type: boss.poke.t, species: boss.poke.id, classKey: 'standard' });
        }
        tone(920, 0.16, 'sine', 0.06, -420);
      }
      break;
  }
  addFloater(boss.bx + G.fx, by - boss.h / 2 - 44, ab.name + '!', TYPE_COLORS[boss.poke.t], 16);
}

// Deal (or re-deal) the between-wave draft on the UPGRADE WEB. The hand
// follows a COMMIT / ADAPT / EXPLORE shape:
//  • COMMIT — continue the most-invested eligible path (build bias).
//  • ADAPT — survival/utility, force-weighted at low health.
//  • EXPLORE — an eligible SUPERSKILL takes the slot with priority, then a
//    Form II bridge, then an uninvested constellation.
// Guarantees: offense + non-offense while both groups remain; a fresh
// evolution surfaces a newly unlocked ring node; a reroll never re-deals the
// hand it replaced (when alternatives exist); reachable nodes unseen for 4+
// drafts gain pity weight; mastery satellites only fill EMPTY slots — never
// crowding out an authored node — capped-wedge satellites first.
function rollUpgradeChoices() {
  // AFT-020 VICTORY DRAFT: a finale clear deals a wider hand — FOUR offers
  // base, FIVE once the signature answer was COUNTERED. Mastery changes
  // VISIBILITY and reroll control only, never rank count, and the
  // one-fusion/apex-per-hand rule holds at every hand size (only the
  // EXPLORE slot ever deals a web special).
  // AFT-024: the STAGE DIVIDEND's banked resonance widens the hand (cap 5),
  // the same currency the finale mastery bonus spends
  const handN = Math.min(5, ((G.clearedStage === 2 && G.finale && G.finale.mastery && G.finale.mastery.clear)
    ? (G.finale.mastery.countered ? 5 : 4) : 3) + (G.dividendBonus || 0));
  const rerolledFrom = G.rerolled ? (G.lastOfferKeys || []) : [];
  const bridges = WEB_BRIDGES.filter(bridgeEligible);
  const fusions = WEB_FUSIONS.filter(fusionEligible);
  const apexes = WEB_APEXES.filter(apexEligible);
  const merges = activeMerges().filter(mergeEligible);
  const needDefense = G.lives < Math.max(2, Math.ceil((G.livesMax || preset().lives) * 0.6));
  // AFT-020: a caught siege WISH leans the hand's SHAPE (never its size or
  // rank count) — commit deepens the invested route, adapt guarantees the
  // survival slot, explore favors the web specials
  const wish = (G.clearedStage === 2 && G.finale && G.finale.wish) || null;
  const maxInv = Math.max(0, ...PATH_KEYS.map(k => pathLvl(k)));
  const seen = G.webSeen || (G.webSeen = {});
  const pity = key => Math.min(3, Math.max(0, (seen[key] || 0) - 3));
  const avoid = key => rerolledFrom.includes(key) ? 9 : 0;
  const contKey = k => 'path:' + k + ':' + pathLvl(k);
  const scoreCont = k =>
    pathLvl(k) * 4 + gameRand() * 2 + pity(contKey(k)) - avoid(contKey(k)) +
    (needDefense && ['defense', 'utility'].includes(PATHS[k].family) ? 5 : 0) +
    (wish === 'commit' && pathLvl(k) > 0 && pathLvl(k) === maxInv ? 6 : 0) +
    recipePull(k) +
    (G.mode === 'classic' && PATHS[k].family === 'offense' && pathLvl(k) === 2 ? 4 : 0);
  // AFT-009R P2: THE FOUR-PATH CAP — an ordinary journey runs at most four
  // active paths. Once the slots are full, hands only strengthen owned
  // paths (mastery stacks and transformations still flow); a checkpoint
  // grandfathered past four keeps every owned path playable.
  // A MERGED pair counts as one family: every merge opens a slot.
  const ownedPathN = familySlotsUsed();
  const rankedCont = PATH_KEYS.filter(k => pathLvl(k) < 4 && (pathLvl(k) > 0 || ownedPathN < 4))
    .map(k => ({ k, s: scoreCont(k) })).sort((a, b) => b.s - a.s).map(x => x.k);
  const picked = [], webPicked = [], used = new Set();
  const takeCont = pred => {
    const k = rankedCont.find(kk => !used.has(kk) && (!pred || pred(kk)));
    if (!k) return false;
    used.add(k); picked.push(k); return true;
  };
  // EXPLORE — apexes outrank fusions outrank bridges outrank fresh
  // constellations, and ONLY ONE fusion/apex may sit in a hand. A fresh
  // evolution (Form II/III just reached) hard-guarantees the new ring here.
  const freshForm = webForm() > (G.lastDraftForm || 1);
  // a MERGE that is ready is always in the hand — it is the reward the last
  // few picks were building toward, so it never waits on a roll
  if (merges.length) {
    const m = merges.length === 1 ? merges[0] : merges.map(d => ({ d, s: pity(d.key) - avoid(d.key) + gameRand() * 2 }))
      .sort((a, b) => b.s - a.s)[0].d;
    webPicked.push({ def: m, kind: 'merge' });
  }
  if (apexes.length) {
    const x = apexes.map(d => ({ d, s: 10 + pity(d.key) - avoid(d.key) + gameRand() * 2 }))
      .sort((a, b) => b.s - a.s)[0].d;
    webPicked.push({ def: x, kind: 'apex' });
  } else if (fusions.length) {
    const f = fusions.map(d => ({ d, s: 8 + pity(d.key) - avoid(d.key) + gameRand() * 2 }))
      .sort((a, b) => b.s - a.s)[0].d;
    webPicked.push({ def: f, kind: 'fusion' });
  } else if (merges.length) {
    // the merge IS this hand's exploration
  } else if (bridges.length && (freshForm || wish === 'explore' || !rankedCont.length || gameRand() < 0.75)) {
    const b = bridges.map(d => ({ d, s: 6 + pity(d.key) - avoid(d.key) + gameRand() * 2 }))
      .sort((a, b) => b.s - a.s)[0].d;
    webPicked.push({ def: b, kind: 'bridge' });
  } else {
    takeCont(k => pathLvl(k) === 0) || takeCont();
  }
  // COMMIT — deepen an invested route; ADAPT — survival/utility, but only
  // FORCED when health is low (otherwise the top-ranked option keeps reroll
  // hands honestly fresh — scoring already leans defensive at low health)
  takeCont(k => pathLvl(k) >= 1) || takeCont();
  if (needDefense || wish === 'adapt') takeCont(k => ['defense', 'utility'].includes(PATHS[k].family)) || takeCont();
  else if (picked.length + webPicked.length < handN) takeCont();
  // offense/non-offense guard while both groups remain among continuations
  for (const wantOffense of [true, false]) {
    const has = picked.some(k => (PATHS[k].family === 'offense') === wantOffense);
    const avail = rankedCont.some(k => !used.has(k) && (PATHS[k].family === 'offense') === wantOffense);
    if (!has && avail) {
      if (picked.length + webPicked.length >= handN && picked.length) { used.delete(picked[picked.length - 1]); picked.pop(); }
      takeCont(k => (PATHS[k].family === 'offense') === wantOffense);
    }
  }
  // top up: remaining continuations, then bridges — never a SECOND fusion or
  // apex in the same hand (the plan's one-per-hand rule)
  while (picked.length + webPicked.length < handN) {
    if (takeCont()) continue;
    const b2 = bridges.find(b => !webPicked.some(w => w.def.key === b.key));
    if (b2) { webPicked.push({ def: b2, kind: 'bridge' }); continue; }
    const hasBig = webPicked.some(w => w.kind === 'fusion' || w.kind === 'apex');
    const f2 = !hasBig && (apexes[0] || fusions[0]);
    if (f2) webPicked.push({ def: f2, kind: apexes[0] ? 'apex' : 'fusion' });
    else break;
  }
  const choices = [
    ...picked.map(k => {
      const tierIdx = pathLvl(k);
      return { pathKey: k, path: PATHS[k], tier: PATHS[k].tiers[tierIdx], tierIdx,
        tags: tierTags(k, tierIdx), synergy: tierSynergy(k, tierIdx), comparison: tierComparison(k, tierIdx) };
    }),
    ...webPicked.map(w => forgeWebChoice(w.def, w.kind)),
  ];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(gameRand() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  // mastery satellites fill EMPTY slots only — capped home wedges first, so
  // the late run always has a useful pick without burying authored content
  if (choices.length < handN) {
    // one seeded draw per satellite, THEN sort by the precomputed key —
    // gameRand() inside a comparator consumes an engine-defined number of
    // draws and desyncs seeded runs across browsers
    const sats = activeSatellites().map(sat => ({ sat, item: stackItem(sat.stackKey), r: gameRand() }))
      .sort((a, b) => ((pathLvl(b.sat.path) >= 4 ? 1 : 0) - (pathLvl(a.sat.path) >= 4 ? 1 : 0)) || (a.r - b.r));
    for (const { item } of sats) if (choices.length < handN) choices.push({ stack: item });
  }
  // pity + reroll memory: every eligible node not in this hand ages a draft
  const handKeys = choices.map(c => c.pathKey ? contKey(c.pathKey) : c.web ? c.web.key : 'stack:' + c.stack.key);
  for (const key of [
    ...rankedCont.map(contKey),
    ...merges.map(m => m.key), ...bridges.map(b => b.key), ...fusions.map(f => f.key), ...apexes.map(x => x.key),
  ]) seen[key] = handKeys.includes(key) ? 0 : (seen[key] || 0) + 1;
  G.lastOfferKeys = handKeys;
  G.lastDraftForm = webForm();
  G.upgradeChoices = choices.length ? choices : null;
  // AFT-008: record every dealt hand so offer frequency can normalize pick rates
  if (choices.length) statsOffer(choices.map(c =>
    c.web ? c.web.key : c.stack ? 'stack:' + c.stack.key : c.pathKey || '?'));
}

// AFT-009R P3: THE AETHER FORGE — the realm-finale decision. Step one is
// up to three simple ACTIONS (unavailable ones are OMITTED, never shown
// disabled): REFINE (a rank or mastery — the mastery-sized hand keeps
// AFT-020's wider-draft reward), LINK (an eligible Form II bridge), and
// EVOLVE (an eligible Fusion or Apex). Choosing Link/Evolve opens a
// focused second step of at most three recipes. Engine eligibility
// (Form II / Final Form / stage 24+, the 2-fusion and 1-apex caps) is the
// complexity schedule — the Forge never shows what the run cannot install.
function forgeWebChoice(def, kind) {
  if (kind === 'merge') {
    const pair = def.paths.map(pk => skinPathName(pk)).join(' + ');
    return { web: def, webKind: kind, tags: ['MERGE', ...def.paths.map(pk => skinPathName(pk))],
      synergy: pair + ' BECOME ONE FAMILY — A SLOT OPENS FOR A NEW ONE',
      comparison: 'BOTH FAMILIES KEEP THEIR RANKS · +1 SLOT' };
  }
  return {
    web: def, webKind: kind,
    tags: kind === 'apex' ? ['APEX', ...def.paths.map(pk => skinPathName(pk))]
      : kind === 'fusion' ? ['FUSION', ...def.paths.map(pk => skinPathName(pk))]
        : [PATHS[def.paths[0]].name, PATHS[def.paths[1]].name],
    synergy: kind === 'apex'
      ? 'APEX: TWO OF ITS FUSIONS INSTALLED + NINE RANKS ACROSS ' + def.paths.map(pk => skinPathName(pk)).join(' / ')
      : kind === 'fusion'
        ? 'FUSION: ' + def.paths.map(pk => skinPathName(pk)).join(' × ') +
          (def.bridge ? ' · VIA ' + webBridge(def.bridge).name : ' · CROSS-WEB') +
          ' · SLOT ' + (fusionsOwnedCount() + 1) + '/2'
        : 'BRIDGES ' + PATHS[def.paths[0]].name + ' AND ' + PATHS[def.paths[1]].name,
    comparison: kind === 'apex' ? '★★ APEX TRANSFORMATION · STAGE 24+'
      : kind === 'fusion' ? '★ RULE CHANGE · FUSION POWER' : 'NEW SYSTEM · FORM II BRIDGE',
  };
}
function forgeActions() {
  const bridges = WEB_BRIDGES.filter(bridgeEligible);
  const fusions = WEB_FUSIONS.filter(fusionEligible);
  const apexes = WEB_APEXES.filter(apexEligible);
  const merges = activeMerges().filter(mergeEligible);
  const anyBridgeOwned = WEB_BRIDGES.some(b => upgN(b.key));
  const acts = [{ key: 'refine', name: 'REFINE', color: '#80d8ff', icon: 'target',
    desc: 'ADD A RANK TO AN ACTIVE PATH — OR TAKE A MASTERY' }];
  if (bridges.length) acts.push({ key: 'link', name: 'LINK', color: '#ffd54f', icon: 'multi',
    desc: 'INSTALL A FORM II BRIDGE — TWO PATHS LEARN TO WORK AS ONE',
    first: !anyBridgeOwned && regionIdx(Math.max(1, G.level - 1)) >= 2 });
  if (merges.length || fusions.length || apexes.length) acts.push({ key: 'evolve', name: merges.length ? 'MERGE' : 'EVOLVE', color: '#d780ff', icon: 'mega',
    desc: merges.length ? 'TWO FAMILIES BECOME ONE NEW WEAPON' + (fusions.length ? ' — OR TAKE A FUSION' : '')
      : apexes.length ? 'AN APEX TRANSFORMATION IS WITHIN REACH' : 'FORGE A FUSION — A RULE OF YOUR BUILD CHANGES' });
  // AFT-009R P5: one REFORGE per realm — refund a legal rank, bank a level.
  // Only ranks whose removal keeps every installed transformation legal are
  // offered (webRegressibleLeaves simulates each), so a Fusion or Apex can
  // never be invalidated; blocked ranks simply do not appear.
  if (!G.reforgeUsed && webRegressibleLeaves().some(l => l.kind === 'tier')) {
    acts.push({ key: 'reforge', name: 'REFORGE', color: '#ff8a65', icon: 'warp',
      desc: 'REFUND A RANK — ITS POWER RETURNS AS A BANKED ATTUNEMENT CHOICE' });
  }
  return acts;
}
function forgeChoose(action) {
  const F = G.forge; if (!F) return;
  if (action === 'refine') {
    rollUpgradeChoices();
    if (G.upgradeChoices) {
      const pure = G.upgradeChoices.filter(c => !c.web); // a rank or a mastery — transformations live behind LINK/EVOLVE
      if (pure.length >= 2) G.upgradeChoices = pure;
    }
  } else if (action === 'link') {
    G.upgradeChoices = WEB_BRIDGES.filter(bridgeEligible).slice(0, 3).map(d => forgeWebChoice(d, 'bridge'));
  } else if (action === 'reforge') {
    G.upgradeChoices = webRegressibleLeaves().filter(l => l.kind === 'tier').slice(0, 3)
      .map(l => ({ reforge: { pathKey: l.pathKey, tierIdx: pathLvl(l.pathKey) - 1 } }));
  } else {
    const apexes = WEB_APEXES.filter(apexEligible).map(d => forgeWebChoice(d, 'apex'));
    const fusions = WEB_FUSIONS.filter(fusionEligible).map(d => forgeWebChoice(d, 'fusion'));
    const merges = activeMerges().filter(mergeEligible).map(d => forgeWebChoice(d, 'merge'));
    G.upgradeChoices = [...merges.slice(0, 2), ...apexes, ...fusions].slice(0, 3);
  }
  if (!G.upgradeChoices || !G.upgradeChoices.length) { G.upgradeChoices = null; F.step = 'menu'; return; }
  F.step = 'hand'; F.action = action;
  if (typeof draftSel !== 'undefined') draftSel = null;
  G.stateT = Math.max(G.stateT, 0.85); // the hand is immediately readable — no re-fade
  SFX.wall();
}
function forgeBack() {
  const F = G.forge; if (!F || F.step !== 'hand') return;
  F.step = 'menu'; F.action = null;
  G.upgradeChoices = null;
  if (typeof draftSel !== 'undefined') draftSel = null;
  SFX.wall();
}

// AFT-009R P2: the attunement hand. The OPENING is curated so complexity
// arrives gradually — hand 1 offers the weapon trio (VOLLEY / IMPACT /
// RELIC), hand 2 the support trio (PRISM / AEGIS / SURGE), hand 3 deepens
// an owned path or branches once; every later hand reuses the
// strengthen/adapt/synergize roller under the four-path cap. Selecting a
// NEW path installs its first tier (the normal tier-0 pick).
function attuneTierChoice(k) {
  const tierIdx = pathLvl(k);
  if (tierIdx >= 4) return null;
  return { pathKey: k, path: PATHS[k], tier: PATHS[k].tiers[tierIdx], tierIdx,
    tags: tierTags(k, tierIdx), synergy: tierSynergy(k, tierIdx), comparison: tierComparison(k, tierIdx) };
}
// how strongly the roller leans toward the family that would complete a merge
function recipePull(k) {
  if (!mergesOn() || pathLvl(k) >= MERGE_RANK) return 0;
  let pull = 0;
  for (const m of WEB_MERGES) {
    if (!m.paths.includes(k) || !mergeOpen(m)) continue;
    const other = pathLvl(m.paths[0] === k ? m.paths[1] : m.paths[0]);
    if (other) pull = Math.max(pull, other >= MERGE_RANK ? 6 : 4);
  }
  return pull;
}
// THE MERGE OPENING (stage 2 of realm 1, flight game): the hand that makes a
// first merge possible by the start of realm 2. Two families that can merge →
// deepen either, or start something new; otherwise → the family that would
// complete a pair, a deeper rank, and one more way in.
function mergeOpeningHand() {
  const open = WEB_MERGES.filter(mergeOpen);
  const pair = open.find(m => m.paths.every(pk => pathLvl(pk) > 0));
  const keys = [];
  const add = k => { if (k && keys.length < 3 && !keys.includes(k) && pathLvl(k) < 4) keys.push(k); };
  if (pair) pair.paths.forEach(add);
  else {
    const half = open.filter(m => m.paths.some(pk => pathLvl(pk) > 0));
    for (const m of half.slice(0, 2)) add(m.paths.find(pk => !pathLvl(pk)));
    add(PATH_KEYS.find(k => pathLvl(k) > 0));
  }
  for (const k of ['prism', 'aegis', 'surge', 'bond', 'arsenal', 'impact']) if (!pathLvl(k)) add(k);
  return keys.map(attuneTierChoice).filter(Boolean);
}
function rollAttunementHand() {
  const A = G.attune;
  let hand = A ? A.presented : 99;
  // THE QUICK PICK opened this journey (two of the weapon trio, already
  // shown): the curated opening continues from there — the stage-1 hand
  // offers the weapon ranks NOT yet owned plus the first shield, then the
  // support trio, then deepen-or-branch. (The plan's first draft put the
  // support trio straight after the quick pick; measured, that kept VOLLEY —
  // the main gun — out of every curated hand and the continuous runs' builds
  // came out weaker: more late knockouts on all three seeds.)
  if (A && G.qpFirst) {
    if (hand === 2) {
      const picks = ['arsenal', 'impact', 'bond'].filter(k => pathLvl(k) === 0);
      for (const k of ['aegis', 'surge', 'prism']) if (picks.length < 3 && pathLvl(k) === 0) picks.push(k);
      const choices = picks.slice(0, 3).map(attuneTierChoice).filter(Boolean);
      if (choices.length >= 2) {
        G.upgradeChoices = choices;
        G.lastOfferKeys = choices.map(c => 'path:' + c.pathKey + ':' + c.tierIdx);
        statsOffer(choices.map(c => c.pathKey));
        return;
      }
    }
    if (hand === 3 && mergesOn()) {
      const choices = mergeOpeningHand();
      if (choices.length >= 2) {
        G.upgradeChoices = choices;
        G.lastOfferKeys = choices.map(c => 'path:' + c.pathKey + ':' + c.tierIdx);
        statsOffer(choices.map(c => c.pathKey));
        return;
      }
    }
    if (mergesOn()) hand = 99; // from here the roller steers toward the open recipe
    if (hand >= 3 && hand <= 4) hand--; // support trio, then deepen-or-branch
  }
  if (hand === 1 || hand === 2) {
    const trio = hand === 1 ? ['arsenal', 'impact', 'bond'] : ['prism', 'aegis', 'surge'];
    const backup = hand === 1 ? ['prism', 'aegis', 'surge'] : ['arsenal', 'impact', 'bond'];
    const picks = trio.filter(k => pathLvl(k) === 0);
    for (const k of backup) if (picks.length < 3 && pathLvl(k) === 0) picks.push(k);
    const choices = picks.slice(0, 3).map(attuneTierChoice).filter(Boolean);
    if (choices.length >= 2) {
      G.upgradeChoices = choices;
      G.lastOfferKeys = choices.map(c => 'path:' + c.pathKey + ':' + c.tierIdx);
      statsOffer(choices.map(c => c.pathKey));
      return;
    } // dev grants already filled the trios — fall through to the roller
  }
  if (hand === 3) {
    const owned = PATH_KEYS.filter(k => pathLvl(k) > 0 && pathLvl(k) < 4);
    const unowned = ['aegis', 'prism', 'surge', 'bond', 'arsenal', 'impact'].filter(k => pathLvl(k) === 0);
    const choices = [
      ...owned.slice(0, 2).map(attuneTierChoice),
      ...(unowned.length ? [attuneTierChoice(unowned[0])] : []),
    ].filter(Boolean).slice(0, 3);
    if (choices.length >= 2) {
      G.upgradeChoices = choices;
      G.lastOfferKeys = choices.map(c => 'path:' + c.pathKey + ':' + c.tierIdx);
      statsOffer(choices.map(c => c.pathKey));
      return;
    }
  }
  rollUpgradeChoices();
}

// AFT-009R P1: ONE card anatomy for every draft offer — icon, name, a KIND
// tag from the fixed five (NEW / UPGRADE / CAPSTONE / MASTERY / EVOLVE),
// one plain-language effect sentence, a current → new value where one
// exists, and a short synergy hint. Render draws THIS model; it never
// reaches into the choice payload's internals, so the level-up screen and
// the Forge (P3) present identically shaped cards.
function draftCardModel(c) {
  if (c.reforge) {
    const k = c.reforge.pathKey, n = pathLvl(k);
    const tierName = G.mode === 'junkie' ? junkieTierName(k, n - 1) : PATHS[k].tiers[n - 1].name;
    return { icon: PATHS[k].tiers[n - 1].icon, color: '#ff8a65', name: tierName,
      tag: 'REFORGE', head: skinPathName(k) + ' · REFUND RANK ' + n + '/4',
      sentence: 'REFUND THIS RANK — ITS POWER RETURNS AS A BANKED ATTUNEMENT CHOICE',
      delta: 'RANK ' + n + ' → ' + (n - 1), hint: 'ONE REFORGE PER REALM · TRANSFORMATIONS ARE NEVER BROKEN' };
  }
  if (c.secret) {
    return { icon: c.secret.icon, color: c.secret.color, name: c.secret.name,
      tag: 'EVOLVE', head: 'SECRET · RIFT EXCLUSIVE',
      sentence: c.secret.desc, delta: null, hint: 'ONE-TIME RIFT REWARD' };
  }
  if (c.web) {
    const head = c.webKind === 'merge' ? c.web.paths.map(pk => skinPathName(pk)).join(' + ')
      : c.webKind === 'apex' ? '★★ APEX · STAGE 24+'
      : c.webKind === 'fusion' ? '★ FUSION · ' + fusionFormWord() : 'BRIDGE · FORM II';
    return { icon: c.web.icon, color: c.web.color, name: c.web.name,
      tag: c.webKind === 'merge' ? 'MERGE' : 'EVOLVE', head,
      sentence: webNodeDesc(c.web), delta: c.comparison || null, hint: c.synergy || null, see: upgradeSeeLine(c) };
  }
  if (c.stack) {
    const owned = (G.stacks && G.stacks[c.stack.key]) || 0;
    return { icon: c.stack.icon, color: c.stack.color, name: c.stack.name,
      tag: 'MASTERY', head: 'MASTERY STACK',
      sentence: (G.mode !== 'classic' && c.stack.sdesc) ? c.stack.sdesc : c.stack.desc,
      delta: '×' + owned + ' → ×' + (owned + 1), hint: c.stack.hint || null };
  }
  const tag = c.tierIdx === 0 ? 'NEW' : c.tierIdx === 3 ? 'CAPSTONE' : 'UPGRADE';
  const tierName = G.mode === 'junkie' ? junkieTierName(c.pathKey, c.tierIdx) : c.tier.name;
  return { icon: c.tier.icon, color: c.path.color, name: tierName,
    tag, head: skinPathName(c.pathKey) + ' · RANK ' + (c.tierIdx + 1) + '/4',
    sentence: tierDesc(c.pathKey, c.tierIdx), delta: c.comparison || null, hint: c.synergy || null,
    // WHAT YOU WILL SEE: a NEW path's first rank says what changes on screen
    see: tag === 'NEW' ? upgradeSeeLine(c) : null };
}

// A shield charge absorbs one lethal hit on the player (enemy shot or column
// strike) — consumed at impact, with a moment of grace so a shot cluster can't
// strip the whole bank in one frame. Returns true if the hit was eaten.
// (Shields used to burn at the FLOOR line, below the player — every shot they
// "blocked" had already missed, so AEGIS did nothing in the shooter modes.)
// AFT-023 LIGHT oath — RADIANT WARD: every EARNED ward answers with a
// cleansing pulse. Ordinary enemy fire near the vessel dissolves (boss
// shots hold); pure utility — light never copies dark's damage identity.
// Bounded by the shield income budget that triggers it.
function radiantPulse() {
  const px = G.paddle.x, py = shipY();
  let cleared = 0;
  for (const s of G.enemyShots) {
    if (s.dead || s.boss) continue;
    if (Math.hypot(s.x - px, s.y - py) < 170) { s.dead = true; cleared++; }
  }
  ringFx(px, py, '#fff59d', 6, 150, 4, 0.45);
  if (cleared) procName('radiantWard', px, py - 58, 'RADIANT WARD!', '#fff59d', 12);
  SFX.shield();
}
function absorbHit(x, y, shotType = null, volleyId = null) {
  if (G.shieldCharges <= 0) return false;
  G.shieldCharges--;
  statsAbsorb();
  buildPulse(upgN('bulwark') && G.shieldCharges >= 2 ? 'bulwark' : 'guard', 200);
  G.invuln = 1.2;
  G.shieldFlash = 1; // render: the bubble flares where it ate the hit
  G.hurtHud = 2.2;   // flash the health readout around the player
  // MIRROR SPECTRUM: the absorbed shot's type joins the facet bank
  const facetVolley = volleyId == null ? nextEnemyVolley() : volleyId;
  if (upgN('mirror') && shotType && G.facets.length < 3 && G.lastFacetVolley !== facetVolley) {
    G.lastFacetVolley = facetVolley;
    G.facets.push(shotType);
    tickFx(G.paddle.x, y - 40, '#80cbc4'); // a facet banks: one pip in the mirror's colour
  }
  celestialSector('s'); // CELESTIAL GUARDIAN: shield events fill a sector
  shimmerFx(G.paddle.x, y, cbSafeColor('shieldGood'), 32); // the ward shimmers where it ate the hit
  burst(x, y, cbSafeColor('shieldGood'), 18, 240, 0.5);
  ringFx(G.paddle.x, y, cbSafeColor('shieldSoft'), 6, 64, 3, 0.4);
  // AFT-027: a ward eating a hit is a SAVE — glassy crack, a small kick and
  // a cool flash, so it can never be mistaken for the red hurt beat
  SFX.wardBreak();
  G.shake = Math.min(G.shake + 6, 14);
  flashFx(0.1, '128,216,255');
  // REACTIVE OVERDRIVE: the break feeds the Mega ring — gold surge on the rig
  if (upgN('reactive') && G.megaT <= 0) {
    gainMega(0.15, 'reactive');
    G.surgeFlash = 1;
    glintFx(G.paddle.x, y - 20, '#ffd54f', 3, 22); // the break feeds the Surge: gold glints on the rig
  }
  webGuardianCharge(); // GUARDIAN ANGEL counts shield saves
  return true;
}

// ============================================================
// AFT-007 — THE ORBITAL RELIC: the bond path is a WEAPON now. A returning
// glaive launches off your normal attack cadence, flies an OUT arc to a
// high lane point, then RETURNS to the ship's live position. All geometry
// is deterministic (never gameRand — same seed, same passes); cosmetics
// ride Math.random through sparkle/ringFx only.
function relicAllowed() { return upgN('fortune') ? 2 : 1; } // TWIN ORBIT
function relicCadence() { // VOLLEY synergy: a deep arsenal speeds the loop
  // AFT-021 P6: the returning-relic identity keeps its rhythm but the proc
  // cadence eases one notch (measured 40% tempo dominance over the median
  // path at L15) — every 5th attack, every 4th with a deep arsenal
  return G.mode === 'classic' ? 6 : (pathLvl('arsenal') >= 3 ? 4 : 5);
}
function relicPower(back) {
  let d = 1.6 * (1 + 0.15 * pathLvl('impact')) * starterMod('power', 1); // IMPACT: heavier outward hit
  if (back && upgN('bond')) { d *= 2; buildPulse('bond', 600); } // RECALL EDGE
  if (G.megaT > 0) d *= 1.5;
  return d;
}
function launchRelic(crown, fi, nFan) {
  if (!upgN('magnetize')) return;
  if (!crown && G.relics.length >= relicAllowed()) {
    G.relicBank = Math.min(3, G.relicBank + 1); // CROWNED RELIC spends this
    return;
  }
  G.relicLane = -(G.relicLane || 1); // lanes alternate deterministically
  const sx = G.paddle.x, sy = shipY() - 10;
  const laneW = W * (upgN('hyper') ? 0.30 : 0.22); // WIDE ARRAY widens coverage
  let dx = G.relicLane * laneW;
  if (crown && nFan > 1) dx = ((fi / (nFan - 1)) - 0.5) * 2 * laneW * 1.25;
  const apexY = Math.max(80, H * (G.mode === 'classic' ? 0.16 : 0.16 + 0.05 * ((fi || 0) % 2)));
  // PRISM synergy: with lens ranks the relic launches retuned to counter
  // the living wave; otherwise it carries your own attack element
  const el = pathLvl('prism') > 0 ? (counterElements(1)[0] || attackElement()) : attackElement();
  G.relics.push({
    x: sx, y: sy, px: sx, py: sy, x0: sx, y0: sy,
    ax: Math.max(30, Math.min(W - 30, sx + dx)), ay: apexY,
    cx: Math.max(20, Math.min(W - 20, sx + dx * 0.55)), cy: sy - (sy - apexY) * 0.9,
    t: 0, dur: 0.85, phase: 'out', element: el, spin: 0, crown: !!crown,
    hits: new Set(), struck: 0, lastHX: sx, lastHY: sy,
    icptN: upgN('bond') ? 1 + (pathLvl('aegis') >= 2 ? 1 : 0) : 0, // AEGIS: +1 intercept
  });
  webRelicProcs('launch');
  buildPulse(crown ? 'revive' : (G.relics.length > 1 && upgN('fortune')) ? 'fortune' : 'magnetize', 300);
  SFX.relic();
}
function relicOnShot() { // shooter modes: every Nth attack also throws
  if (!upgN('magnetize') || G.mode === 'classic') return;
  if (++G.relicCount >= relicCadence()) { G.relicCount = 0; launchRelic(); }
}
function relicOnRally() { // BREAKER: rally hits bank the arcs — ball-adjacent, never a gun
  if (!upgN('magnetize') || G.mode !== 'classic') return;
  if (++G.relicCount >= relicCadence()) { G.relicCount = 0; launchRelic(); }
}
function crownRelease() { // CROWNED RELIC: a full charge / Mega ignition fans the bank
  if (!upgN('revive')) return;
  const n = 1 + G.relicBank;
  G.relicBank = 0;
  for (let i = 0; i < n; i++) launchRelic(true, i, n);
  procName('relicCrown', G.paddle.x, shipY() - 58, 'RELIC CROWN ×' + n, '#ec407a', 14);
}
function updateRelics(dt) {
  if (!G.relics.length) return;
  const ts = G.megaT > 0 ? 1.5 : 1; // SURGE synergy: overdrive spins the orbit faster
  for (const R of G.relics) {
    R.t += dt * weaponScale(); // AFT-021 P4: the relic is a player weapon — weapon clock
    R.spin += dt * weaponScale() * 9;
    const k = Math.min(1, R.t / R.dur);
    const e = k * k * (3 - 2 * k);
    R.px = R.x; R.py = R.y;
    if (R.phase === 'out') {
      const ix0 = R.x0 + (R.cx - R.x0) * e, iy0 = R.y0 + (R.cy - R.y0) * e;
      const ix1 = R.cx + (R.ax - R.cx) * e, iy1 = R.cy + (R.ay - R.cy) * e;
      R.x = ix0 + (ix1 - ix0) * e; R.y = iy0 + (iy1 - iy0) * e;
      if (k >= 1) { R.phase = 'back'; R.t = 0; R.dur = 0.9; R.hits.clear(); R.x0 = R.x; R.y0 = R.y; }
    } else {
      // the return leg homes on the ship's LIVE position (shipY, never PADDLE_Y)
      const tx = G.paddle.x, ty = shipY() - 8;
      const cx2 = (R.x0 + tx) / 2 + (R.x0 < W / 2 ? -60 : 60), cy2 = Math.min(R.y0, ty) - 40;
      const ix0 = R.x0 + (cx2 - R.x0) * e, iy0 = R.y0 + (cy2 - R.y0) * e;
      const ix1 = cx2 + (tx - cx2) * e, iy1 = cy2 + (ty - cy2) * e;
      R.x = ix0 + (ix1 - ix0) * e; R.y = iy0 + (iy1 - iy0) * e;
      // RECALL EDGE interception: the returning edge eats hostile fire —
      // same filter as the salvage drones (never a boss shot)
      if (R.icptN > 0) for (const s of G.enemyShots) {
        if (R.icptN <= 0) break;
        if (s.dead || s.boss) continue;
        if (Math.hypot(s.x - R.x, s.y - R.y) < 26) {
          s.dead = true; R.icptN--;
          ringFx(R.x, R.y, '#ec407a', 4, 30, 3, 0.3);
          tone(880, 0.07, 'square', 0.04, -160);
          webRelicProcs('intercept');
        }
      }
      if (k >= 1) {
        R.dead = true;
        // IMPACT synergy: SPLASH CHARGE detonates the recall at the last strike
        if (R.struck && upgN('demo')) chargeSplash(R.lastHX, R.lastHY, R.element, relicPower(true) * 0.6);
        webRelicProcs('return');
        SFX.relicBack();
      }
    }
    // damage pass: one hit per target per leg; friendlies/crossers excluded
    if (!R.dead) for (const br of G.bricks) {
      if (br.dead || br.dormant || br.phaseT > 0 || br.friendly || br.crosser || R.hits.has(br)) continue;
      const bx = br.bx + G.fx, by = br.by + G.fy;
      if (Math.abs(R.x - bx) < br.w / 2 + 16 && Math.abs(R.y - by) < br.h / 2 + 16) {
        R.hits.add(br);
        R.struck++; R.lastHX = R.x; R.lastHY = R.y;
        let dmg = relicPower(R.phase === 'back');
        if (br.isBoss) dmg *= R.crown ? 0.35 : 0.65; // crown fans are crowd tools — boss cap is separate
        damageBrick(br, dmg, R.x, R.y, R.element, { source: 'relic', noMega: true });
        if (upgN('chorus') && !br.dead) chorusRecord(br.poke.t); // the BESTIARY hears each struck type
        ringFx(R.x, R.y, TYPE_COLORS[R.element] || '#ec407a', 3, 22, 2, 0.22);
      }
    }
  }
  compactInPlace(G.relics, r => !r.dead);
}
// ---- relic-economy web procs: the bond web keys off the relic loop.
// LAUNCHES send escorts + bank squadron sync; RETURNS restore shields, bank
// comet seeds and count as the celestial ward's bond events; INTERCEPTS
// charge the guardian. One shared hook so every event counts exactly once
// (and the suite can pump it directly).
function webRelicProcs(ev) {
  if (ev === 'launch') {
    if (upgN('salvage') && ++G.salvageCount >= 3) {
      G.salvageCount = 0;
      launchSalvageDrones();
    }
    if (upgN('formation') && G.syncMeter < 8) G.syncMeter++;
  } else if (ev === 'return') {
    if (upgN('rescue') && ++G.rescueN >= 6) {
      G.rescueN = 0;
      if (tryShieldGain('rescue')) {
        ringFx(G.paddle.x, shipY(), '#ff8a80', 5, 54, 3, 0.4);
        procName('wardingOrbit', G.paddle.x, shipY() - 34, 'WARDING ORBIT!', '#ff8a80', 12);
        SFX.shield();
      }
    }
    if (upgN('shepherd') && G.cometSeeds < 3) {
      G.cometSeeds++;
      tickFx(G.paddle.x, shipY() - 22, '#ffab91'); // a comet seed banks
    }
    celestialSector('e');
  } else if (ev === 'intercept') {
    webGuardianCharge();
  }
}
function launchSalvageDrones() {
  if (G.mode === 'classic') {
    // classic stays ball-first: drones bank up to two stored INTERCEPTS that
    // eat the next enemy shots aimed at you — never a free blaster
    if (G.salvageStored < 2) {
      G.salvageStored++;
      tickFx(G.paddle.x, shipY() - 30, '#ea80fc'); // a drone takes station
      tone(720, 0.1, 'sine', 0.05, 140);
    }
    return;
  }
  const el = attackElement();
  for (const dir of [-1, 1]) {
    G.missiles.push({ x: G.paddle.x + dir * 26, y: shipY() - 8, vx: dir * 200, vy: -260, tier: 1, drone: true, element: el });
  }
  procName('salvage', G.paddle.x, shipY() - 46, 'SALVAGE VOLLEY!', '#ea80fc', 12);
  SFX.missile();
}
// GUARDIAN ANGEL (fusion): potions, relic INTERCEPTS, and shield saves each
// add a charge; at eight the guardian pulse sweeps the sky clear and heals
// one life — AT MOST ONCE PER WAVE (the plan's recovery limiter).
function webGuardianCharge() {
  if (!upgN('guardian') || G.guardPulsedWave) return;
  G.guardCharge = (G.guardCharge || 0) + 1;
  if (G.guardCharge >= 8) {
    G.guardCharge = 0;
    G.guardPulsedWave = true;
    for (const s of G.enemyShots) if (!s.boss) s.dead = true;
    if (G.lives < Math.max(1, G.livesMax)) { G.lives++; G.hurtHud = 2.6; statsLifeGain('fusion'); }
    ringFx(G.paddle.x, shipY(), '#b9f6ca', 12, 230, 6, 0.7);
    ringFx(G.paddle.x, shipY(), '#f8bbd0', 8, 160, 4, 0.55);
    sparkle(G.paddle.x, shipY() - 30, 10, true);
    procName('guardianAngel', G.paddle.x, shipY() - 70, 'GUARDIAN ANGEL!', '#b9f6ca', 16);
    SFX.mega();
  } else {
    tickFx(G.paddle.x, shipY() - 30, '#b9f6ca'); // one step toward the angel
  }
}
// METEOR MATRIX (fusion): a delayed rain of six typed strikes across the
// living wave. GATED on a full matrix built from lined-up hits — the rain is
// a build achievement, never a free rider on every charge.
function beginMeteorRain() {
  G.meteorRain = { n: 6, t: 0.15, element: attackElement() };
  procName('meteor', G.paddle.x, shipY() - 74, 'METEOR MATRIX!', '#40c4ff', 14);
}
// the wave's most useful attacking elements: up to n types that are super-
// THE ONE ELEMENTS LESSON (family skins): the ring, drawn as a ring, taught
// once — whichever matchup hit comes first, strong or resisted, opens it.
function elementsLesson(br) {
  return { ring: true, icon: 'target', color: '#ffd54f', name: 'THE FIVE ELEMENTS',
    desc: 'EACH ELEMENT BEATS THE NEXT ONE ALONG — DOUBLE DAMAGE',
    sub: 'A GOLD RING ON AN ENEMY BADGE MEANS YOUR ATTACK BEATS IT. GREY MEANS IT RESISTS YOU.', subject: br };
}
// effective against the most common living enemy types (ascension,
// prismstorm, chorus and the celestial ward all tune with this)
function counterElements(n = 1) {
  const counts = {};
  for (const br of G.bricks) if (!br.dead && !br.dormant && !br.barrier) counts[br.poke.t] = (counts[br.poke.t] || 0) + 1;
  const doms = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, n);
  const out = [];
  for (const dom of doms) {
    const counter = typeCounters(dom)[0];
    if (counter && !out.includes(counter)) out.push(counter);
  }
  return out;
}
// ---- FUSION charge releases: shared by fireCharge (shooter modes, real
// charge strength c) and Mega activation (classic adapter, c = 1). Each is
// gated on its own banked resource, so nothing here fires "every charge".
function fusionChargeReleases(c) {
  if (upgN('meteor') && c >= 0.75 && G.matrixCharge >= 1) {
    G.matrixCharge = 0;
    beginMeteorRain();
  }
  if (upgN('cataclysm') && c >= 0.9 && G.megaT <= 0 && G.mega >= 0.5 && G.cataCD <= 0) cataclysmNova();
  if (upgN('shepherd') && c >= 0.75 && G.cometSeeds > 0) releaseComets();
  if (upgN('mirror') && c >= 0.5 && G.facets.length) releaseFacets();
  if (upgN('battery') && c >= 0.75 && G.wallSeg >= 3) releaseBatteryBeam();
}
function classicFusionReleases() {
  // AEGIS LANCE (classic): Mega + a spent shield turns the BALL into the
  // lance for the whole window — the ball stays THE weapon
  if (upgN('lance') && G.shieldCharges > 0) {
    G.shieldCharges--;
    G.lanceT = megaDur();
    procName('lance', G.paddle.x, shipY() - 72, 'AEGIS LANCE!', '#d4e157', 14);
    SFX.shield();
  }
  fusionChargeReleases(1);
}
// CATACLYSM CORE: consume 50% banked Mega for a screen-sweeping typed nova.
// Its own damage can never rebuild the meter it spent (meta.noMega), and
// bosses only lose a sliver of their current health — never a phase.
function cataclysmNova() {
  G.mega = Math.max(0, G.mega - 0.5);
  G.cataCD = 20;
  const el = attackElement();
  const col = TYPE_COLORS[el] || '#ffab40';
  for (const br of G.bricks) {
    if (br.dead || br.dormant || br.barrier) continue;
    const bx = br.bx + G.fx, by = br.by + G.fy;
    // AFT-023: the boss sliver rose 3% → 6% (cap 9) — a WAR MACHINE finale
    // fusion has to matter against the one target a finale is about
    const dmg = br.isBoss ? Math.min(9, br.maxHp * 0.06) : 2.5;
    damageBrick(br, dmg, bx, by, el, { noMega: true });
  }
  for (const s of G.enemyShots) if (!s.boss) s.dead = true;
  G.freeze = Math.max(G.freeze, 0.1);
  G.shake = Math.min(G.shake + 9, 15);
  ringFx(G.paddle.x, shipY(), col, 14, Math.max(W, H) * 0.75, 7, 0.9);
  ringFx(G.paddle.x, shipY(), '#fff3e0', 8, Math.max(W, H) * 0.5, 5, 0.7);
  procName('cataclysm', G.paddle.x, shipY() - 80, 'CATACLYSM CORE!', '#ffab40', 17);
  SFX.mega();
  noiseBurst(0.35, 0.12);
}
// COMET SHEPHERD: the banked seeds peel away as typed homing comets — full
// damage to fodder, softly against elites and bosses (their limiter)
function releaseComets() {
  const el = attackElement();
  for (let i = 0; i < G.cometSeeds; i++) {
    G.missiles.push({ x: G.paddle.x + (i - 1) * 20, y: shipY() - 6,
      vx: (i - 1) * 190, vy: -230, tier: 1, drone: true, comet: true, element: el });
  }
  procName('shepherd', G.paddle.x, shipY() - 58, 'COMET SHEPHERD ×' + G.cometSeeds, '#ffab91', 13);
  G.cometSeeds = 0;
  SFX.missile();
}
// MIRROR SPECTRUM: fire the captured shot types back as a typed fan.
// Outgoing reflections are OUR lasers — they can never re-charge the mirror.
function releaseFacets() {
  const n = G.facets.length;
  for (let i = 0; i < n; i++) {
    G.lasers.push({ x: G.paddle.x + (i - (n - 1) / 2) * 26, y: shipY() - 14,
      basic: true, facet: true, powerMul: 1.5, element: G.facets[i],
      shape: G.mode === 'junkie' ? pilotInfo().shape : null,
      tier: G.mode === 'junkie' ? G.starterLvl : 1 });
  }
  procName('mirror', G.paddle.x, shipY() - 58, 'MIRROR SPECTRUM ×' + n, '#80cbc4', 13);
  G.facets = [];
  SFX.laser();
}
// BULWARK BATTERY: a full wall folds into a horizontal rail and fires one
// piercing counterbeam; the wall needs a 12s floor before it can rebuild
function releaseBatteryBeam() {
  G.wallSeg = 0;
  G.wallCD = 12;
  G.lasers.push({ x: G.paddle.x, y: shipY() - 20, basic: true, charged: true, beam: true,
    power: 4, pierce: 99, r: 24,
    element: G.mode === 'junkie' ? attackElement() : null,
    shape: G.mode === 'junkie' ? pilotInfo().shape : null,
    tier: G.mode === 'junkie' ? G.starterLvl : 1 });
  procName('counterbeam', G.paddle.x, shipY() - 58, 'BULWARK COUNTERBEAM!', '#a5d6a7', 13);
  ringFx(G.paddle.x, shipY() - 40, '#a5d6a7', 6, 70, 4, 0.4);
  SFX.laser();
  tone(140, 0.2, 'sawtooth', 0.07, 90);
}
// BESTIARY CHORUS: recording three DIFFERENT types answers with one
// favorable-type companion strike on the strongest targets — once per wave
function chorusRecord(t) {
  if (!upgN('chorus') || G.chorusUsed || !t) return;
  t = typeFamily(t) || t; // family skins: three different ELEMENTS, as the card says
  if (!G.chorusTypes.includes(t)) G.chorusTypes.push(t);
  if (G.chorusTypes.length < 3) return;
  G.chorusUsed = true;
  G.chorusTypes = [];
  const el = counterElements(1)[0] || attackElement();
  const col = TYPE_COLORS[el] || '#f48fb1';
  const targets = G.bricks.filter(b => !b.dead && !b.dormant && !b.barrier)
    .sort((a, b) => b.hp - a.hp).slice(0, 3);
  for (const br of targets) {
    const bx = br.bx + G.fx, by = br.by + G.fy;
    ringFx(bx, by, col, 5, 46, 3, 0.35);
    sparkle(bx, by, 4, false);
    damageBrick(br, 2, bx, by, el);
  }
  procName('chorus', G.paddle.x, shipY() - 66, 'BESTIARY CHORUS!', '#f48fb1', 14);
  SFX.gotcha();
}
// CELESTIAL GUARDIAN (apex): three halo sectors — type (T), shield (S) and
// bond (E) events. All three full → a typed ward: clears ordinary fire,
// cracks armor, restores ONE shield or ONE HP (never both), opens a short
// favorable-type window. Ward healing never recharges the guardian pulse.
function celestialSector(k) {
  if (!upgN('celestial')) return;
  if (k === 't') G.celT = true;
  else if (k === 's') G.celS = true;
  else G.celE = true;
  if (!(G.celT && G.celS && G.celE)) return;
  // AFT-023: the ward re-arms on a COOLDOWN now (14s). With no floor it
  // re-fired as fast as the three feeds cycled — the measured L24 probe
  // read 0 damage taken at the highest damage rate in the game, i.e. the
  // "safe" apex was dominating both identities at once. Full sectors WAIT
  // (the poll in update() releases them the moment the halo cools).
  if ((G.celCD || 0) > 0) return;
  G.celCD = 14;
  G.celT = G.celS = G.celE = false;
  const el = counterElements(1)[0] || attackElement();
  const col = TYPE_COLORS[el] || '#b388ff';
  for (const s of G.enemyShots) if (!s.boss) s.dead = true;
  for (const br of G.bricks) {
    if (br.dead) continue;
    if (br.shellArmor) {
      br.shellArmor = false;
      crackFx(br, br.bx + G.fx, br.by + G.fy);
    } else if (br.armored) {
      damageBrick(br, 1, br.bx + G.fx, br.by + G.fy, el, { noMega: true });
    }
  }
  if (!tryShieldGain('fusion') && G.lives < Math.max(1, G.livesMax)) { G.lives++; G.hurtHud = 2.6; statsLifeGain('fusion'); }
  G.ballElement = el;
  G.ballElementT = Math.max(G.ballElementT, 4);
  G.resistStreak = 0;
  ringFx(G.paddle.x, shipY(), col, 12, 240, 6, 0.75);
  ringFx(G.paddle.x, shipY(), '#e1bee7', 8, 170, 4, 0.6);
  procName('celestial', G.paddle.x, shipY() - 80, 'CELESTIAL GUARDIAN!', '#b388ff', 16);
  SFX.mega();
}

function favoriteRunPath() {
  const ranked = PATH_KEYS.map(k => ({ k, n: pathLvl(k) })).sort((a, b) => b.n - a.n);
  return ranked[0] && ranked[0].n ? PATHS[ranked[0].k].name + ' · TIER ' + ranked[0].n : 'NO PATH YET';
}
function finalizeRun() {
  const oldBest = G.daily ? dailyBest() : G.best;
  let newRecord = false;
  if (G.daily && !G.cheated) newRecord = recordDailyScore(G.score);
  else if (!G.trial && !G.cheated && G.score > G.best) {
    G.best = G.score; saveStore(storeKey('best'), G.best); newRecord = true;
  }
  const rs = G.runStats || {};
  G.runSummary = {
    region: genFor(G.level).name, stage: stageIdx(G.level) + 1, level: G.level,
    score: G.score, newRecord, priorBest: oldBest,
    bestRally: G.bestRally, maxCombo: G.maxCombo, catches: G.caughtRun,
    bricks: rs.bricksBroken || 0, bosses: rs.bossesDefeated || 0,
    items: rs.itemsCaught || 0, hits: rs.damageTaken || 0,
    path: favoriteRunPath(), cause: G.lastDamageCause || 'RUN ENDED', mode: G.mode,
  };
}

// shot: the enemy-shot object that landed (when one did) — carries the
// kind/class/type/species family data the balance report attributes hits to
function loseLife(cause = 'MISSED BALL', shot = null) {
  // AFT-021 P1 — the combat-state safety contract: NOTHING can cost a life
  // outside live combat. A stray projectile surviving into the resolution
  // beat, a strike landing behind a results panel, a collision branch missed
  // by a state check — all dead-end here. This is the one gate the property
  // test drives through every non-combat state.
  if (!combatIsLive()) return;
  const dodge = starterMod('dodge', 0);
  if (dodge && gameRand() < dodge) {
    G.invuln = Math.max(G.invuln, 1.1);
    procName('phaseShift', G.paddle.x, shipY() - 42, 'PHASE SHIFT!', '#b388ff', 16);
    ringFx(G.paddle.x, shipY(), '#b388ff', 6, 78, 3, 0.45);
    tone(540, 0.18, 'sine', 0.06, 220);
    return;
  }
  // IMMORTAL REACTOR (superskill): once per wave, the reactor eats a lethal
  // hit by draining the Mega meter (needs 25%+ banked) — the armored core
  // cracks, flares, and a counterburst clears ordinary enemy fire.
  if (upgN('immortal') && !G.reactorUsed && G.megaT <= 0 && G.mega >= 0.25 && G.state === 'play') {
    G.reactorUsed = true;
    G.mega = 0;
    G.regenLockT = 6; // limiter: shield regrowth stalls after the save
    G.invuln = Math.max(G.invuln, 1.6);
    for (const s of G.enemyShots) if (!s.boss) s.dead = true;
    ringFx(G.paddle.x, shipY(), '#ffea00', 10, 190, 6, 0.6);
    ringFx(G.paddle.x, shipY(), '#69f0ae', 6, 120, 4, 0.5);
    burst(G.paddle.x, shipY(), '#ffea00', 30, 360, 0.7);
    procName('reactor', G.paddle.x, shipY() - 58, 'IMMORTAL REACTOR!', '#ffea00', 16);
    G.shake = Math.min(G.shake + 8, 14);
    SFX.mega();
    return;
  }
  G.lastDamageCause = cause;
  a11yAnnounce('Hit — ' + Math.max(0, G.lives - 1) + ' of ' + Math.max(1, G.livesMax) + ' health left', true); // AFT-021 P8
  if (G.runStats) G.runStats.damageTaken++;
  statsDamageIn(cause, shot);
  haptic('damage');
  ringFx(G.paddle.x, shipY(), '#ff5252', 8, 90, 4, 0.5);
  G.lives--;
  // AFT-027: losing a real streak is named, once, at the ship
  if (G.combo >= 10) addFloater(G.paddle.x, shipY() - 46, 'COMBO x' + G.combo + ' BROKEN', '#b0bec5', 13);
  G.combo = 0;
  G.deathsThisWave++;
  G.adapt = Math.max(0.78, G.adapt * 0.94); // quiet rubber-band: ease off
  G.ballElement = null;
  G.megaT = 0;
  SFX.lifeLost();
  G.shake = 16; G.flashT = 0.35; G.flashCol = FLASH_HURT;
  G.fx_fire = G.fx_laser = G.fx_draco = null;
  if (G.lives <= 0) {
    bossLogKnockout(); // AFT-013: a KO to the boss that owned the fight (passive)
    // KNOCKOUT: the build absorbs the defeat — refill lives and retry. The
    // run only truly ends once there is no build at all to carry it.
    if (totalBuildLevels() > 0 || (G.attune && G.attune.level > 0)) {
      statsKnockout(); // mark the failed attempt before the retry record opens
      if (G.rush) { G.rush.kos++; G.rush.penalty += RUSH_KO_PENALTY; } // BOSS RUSH: fixed time penalty
      // AFT-009R P5: DELIBERATE CHOICES STAY OWNED — a defeat never
      // uninstalls an upgrade. The cost is the UNSPENT progress: current
      // resonance, banked (unpresented) attunement levels, and one Focus
      // Charge evaporate; every rank and transformation survives the retry.
      const A = G.attune;
      // AFT-024 THE RECOVERY HAND: with drafts pinned to stage clears, a
      // player stuck on a finale would otherwise earn NOTHING while they
      // learn it. Resonance banked during the failed attempt cashes in as a
      // real hand on the retry — the same currency, spendable when it
      // matters most. Dying never CREATES resonance and still costs half
      // the loose bank plus a Focus Charge, so it cannot be farmed for
      // value — but it IS capped at TWO per stage so a long grind tops up
      // a struggling build without quietly out-earning a clean clear
      // (measured: an unbounded rule paid a 22-knockout seed 8 hands in
      // one realm, against the designed 3).
      if (G.recoverStageLvl !== G.level) { G.recoverStageLvl = G.level; G.recoverN = 0; }
      const recover = !!(A && A.pending > 0) && (G.recoverN || 0) < 2;
      if (recover) G.recoverN = (G.recoverN || 0) + 1;
      // AFT-023: keep HALF the loose resonance — a build that keeps dying
      // must still be able to LEVEL ITS WAY OUT (full confiscation made a
      // weak build permanently weak: measured 15-16 KO grindouts on the
      // L24 raid once the bank zeroed every death).
      if (A) { A.res = Math.floor(A.res * 0.5); }
      const lostFocus = G.focus > 0;
      if (lostFocus) G.focus--;
      G.lives = preset().lives + starterMod('bonusHp', 0);
      G.livesMax = Math.max(G.livesMax, G.lives);
      G.shieldCharges = Math.min(G.shieldCharges, shieldCap());
      SFX.gameOver();
      // AFT-023: count knockouts on THIS finale (feeds the sovereign mercy
      // in buildLevel — 8%/KO past the 2nd, floor −25%)
      if (stageIdx(G.level) === 2) {
        if (G.finaleCkpt && G.finaleCkpt.lvl === G.level) G.finaleCkpt.kos = (G.finaleCkpt.kos || 0) + 1;
        else G.finaleCkpt = { lvl: G.level, beat: 0, kos: 1 };
      }
      // Once the raid is assembled, keep earned damage on repeated KOs.
      const raidSave=G.finaleCkpt?.raid;
      if (raidSave && G.finale?.raid?.window && G.finaleCkpt.kos>=2 && journeyRewards()) {
        const target=G.bricks.find(b=>b.raidSeraph && !b.dead);
        if(target) raidSave.frac=Math.min(raidSave.frac,Math.max(.05,target.hp/target.maxHp));
      }
      const roundKO = G.roundCkpt; // (buildLevel keeps it for the same stage; read first for clarity)
      buildLevel(G.level);
      serve();
      // AFT-023 KNOCKOUT CHECKPOINT: a finale knockout resumes at the
      // furthest ROUND / BEAT / SEGMENT reached — never replays the whole
      // finale (measured worst case before this: 424.9s, four full-finale
      // replays on one L27 seed). Earlier rounds stay won; the current
      // round restarts from its own entry. The confiscated bank above is
      // the price; beat resonance is never re-paid (G.finaleResume).
      const CK = G.finaleCkpt;
      let resumeLine = null;
      // PACING STEP 5: a late ordinary stage resumes at its reached ROUND
      if (stageIdx(G.level) !== 2 && roundKO && roundKO.lvl === G.level && G.round
        && resumeStageRound(roundKO.n)) {
        G.roundCkpt = roundKO;
        resumeLine = 'RESUMING AT ROUND ' + roundKO.n + '/' + G.round.plan.length;
      }
      if (stageIdx(G.level) === 2 && CK && CK.lvl === G.level && (CK.beat > 0 || CK.raid)) {
        G.finaleResume = true;
        try {
          if (G.finale && G.finale.format === 'raid') {
            if (CK.raid) resumeRaidCheckpoint(CK.raid);
          } else if (CK.beat > 0) jumpToGauntletRound(Math.min(2, CK.beat));
        } finally { G.finaleResume = false; }
        const F = G.finale;
        const bLabel = F && F.profile && F.profile.beats && F.profile.beats[F.beat] && F.profile.beats[F.beat].label;
        resumeLine = 'RESUMING AT ' + (bLabel || ('BEAT ' + ((F ? F.beat : 0) + 1)) ).toUpperCase();
      }
      // SOVEREIGN MERCY, the second half (pacing step 5): from the THIRD
      // knockout on one finale the retry also opens under a seeded ward —
      // one per knockout past the second, at most two. The pool easing alone
      // never broke the measured spiral: a build with no shield path died to
      // the same three or four hits every attempt (16-27 knockouts on the
      // L24 raid, in the control build as well). A start-of-attempt SEED
      // like AEGIS Guard — outside the shield income budget, deterministic,
      // never persisted, gone when the finale is cleared or left.
      if (stageIdx(G.level) === 2 && CK && CK.lvl === G.level) {
        const wards = Math.min(2, Math.max(0, (CK.kos || 0) - 2));
        for (let i = 0; i < wards; i++) tryShieldGain('mercy');
      }
      // post-knockout grace: the retry never opens under immediate fire
      G.invuln = Math.max(G.invuln, 2.5);
      G.enemyShotCD = Math.max(G.enemyShotCD || 0, 2.2);
      G.bossShotCD = Math.max(G.bossShotCD || 0, 2.2);
      setAnnounce('alert', '#ff8a65', 'KNOCKED OUT!',
        'BUILD SAFE — HALF YOUR LOOSE RESONANCE LOST'
        + (lostFocus ? ' · 1 FOCUS' : '') + (G.rush ? ' · +' + RUSH_KO_PENALTY + 'S' : ''), 3.6,
        recover ? 'YOUR BANKED RESONANCE ANSWERS — CHOOSE AN UPGRADE'
          : (resumeLine || 'RETRYING THE WAVE WITH FULL LIVES'));
      // the recovery hand rides the ordinary dividend path (banked width
      // included) and presents over the rebuilt, frozen retry
      if (recover) {
        G.upgradeChoices = null;
        dealStageDividend();
        if (G.upgradeChoices) {
          // A DRAFT FREEZES update(), so an armed entrance could never play
          // out behind it — the hand would sit forever waiting on a
          // cinematic that cannot advance (measured as an unbounded stall).
          // The retry is a CONTINUATION anyway: you met this boss seconds
          // ago, so the entrance is dropped rather than deferred.
          G.reveal = null; G.revealDock = null;
          // the retry is ALREADY built (and, on a finale, already
          // fast-forwarded to its checkpoint round) — the pick must RESUME
          // it, never rebuild it, or the resume would be undone
          G.recoveryDraft = { back: G.state };
          G.state = 'upgrade'; G.stateT = 0; draftSel = null;
        }
      }
      return;
    }
    G.state = 'gameover'; G.stateT = 0;
    SFX.gameOver();
    finalizeRun();
  } else {
    G.hurtHud = 2.4; // show the remaining health around the player on respawn
    // AFT-023: post-hit protection — a landed hit buys a short fire pause on
    // top of the caller's i-frames, so a survived hit can never chain
    // straight into the next heavy volley
    G.enemyShotCD = Math.max(G.enemyShotCD || 0, 1.6);
    G.bossShotCD = Math.max(G.bossShotCD || 0, 1.6);
    serve();
  }
}

// ---- sprite kinematics: velocity, facing, bank and gait phase live HERE,
// dt-smoothed (identical at 60 Hz and 120 Hz) — render only READS them.
// (They used to be derived in render from position-delta × 60, which tied
// banking and animation speed to the display's refresh rate.)
// ---- SENTINEL specials (top-level: shared by update + trial jumps): each sub-legendary attacks BY ITS TYPE ----
const SUB_ABILITY_NAMES = {
  ice: 'FROST FAN', electric: 'BOLT STRIKE', fire: 'EMBER RAIN',
  water: 'TIDAL LINE', rock: 'BOULDER TOSS', steel: 'FLASH CANNON',
  psychic: 'WARP PULSE', grass: 'SPORE BURST', dragon: 'DRAGON PULSE',
  ground: 'FISSURE', fairy: 'DAZZLE', fighting: 'AURA SPHERE',
};
function subAbility(br2) {
  const t3 = br2.poke.t;
  const bx2 = br2.bx + G.fx, by2 = br2.by + G.fy + br2.h / 2;
  const dd = diff();
  const sp4 = (230 + dd.lv * 14) * dd.shotSpeed;
  const aim = Math.atan2(shipY() - by2, G.paddle.x - bx2);
  const volleyId = nextEnemyVolley();
  const push = (a3, m2, extra = {}) => spawnEnemyShot(Object.assign(
    { x: bx2, y: by2, vx: Math.cos(a3) * sp4 * m2, vy: Math.sin(a3) * sp4 * m2,
      type: t3, species: br2.poke.id, kind: projectileKindFor(br2.poke.id, t3), classKey: 'standard', volleyId }, extra));
  switch (t3) {
    case 'ice': // a wide, slow wall of frost
      for (const off of [-0.45, -0.15, 0.15, 0.45]) push(aim + off, 0.62, { classKey: 'heavy' });
      break;
    case 'electric': // column lightning at your position (Zekrom's trick)
      G.columnStrikes.push({ x: G.paddle.x, w: 46, warn: 0.9, strike: 0.3, color: '#80d8ff' });
      tone(1200, 0.25, 'square', 0.04, -800);
      break;
    case 'fire': { // ember rain: a curtain of fireballs beneath its wings
      for (const k2 of [-1.5, -0.5, 0.5, 1.5]) {
        spawnEnemyShot({ x: bx2 + k2 * 48, y: by2, vy: sp4 * 0.78, type: t3,
          species: br2.poke.id, kind: projectileKindFor(br2.poke.id, t3), classKey: 'standard', volleyId });
      }
      break;
    }
    case 'water': // a low, fast three-shot wave
      for (const off of [-0.18, 0, 0.18]) push(aim + off, 1.05);
      break;
    case 'rock': case 'ground': // two heavy, slow, splashing boulders
      for (const off of [-0.14, 0.14]) push(aim + off, 0.55, { classKey: 'heavy' });
      break;
    case 'steel': // one precise, very fast shot
      push(aim, 1.6, { classKey: 'standard' });
      break;
    case 'psychic': case 'fairy': { // warp pulse: blink + a 4-shot ring
      burst(bx2, by2 - br2.h / 2, '#ec407a', 20, 260, 0.5);
      br2.bx = 90 + gameRand() * (W - 180) - G.fx;
      br2.flash = 1;
      for (let k2 = 0; k2 < 4; k2++) push((k2 / 4) * Math.PI * 2 + 0.4, 0.8);
      break;
    }
    case 'grass': // spore burst: a slow five-shot bloom
      for (let k2 = 0; k2 < 5; k2++) push((k2 / 5) * Math.PI * 2, 0.55, { classKey: 'standard', turn: 0.18 });
      break;
    default: // dragon/fighting/others: a hard three-shot pulse
      for (const off of [-0.2, 0, 0.2]) push(aim + off, 1.2);
  }
  addFloater(br2.bx + G.fx, br2.by + G.fy - br2.h / 2 - 26,
    (SUB_ABILITY_NAMES[t3] || 'ONSLAUGHT') + '!', TYPE_COLORS[t3], 14);
  SFX.enemyShot();
  // committing to its attack drops the guard: a 2.4s OPENING window (full
  // damage, first hit ×1.2). Per-sentinel state, decayed in updateSentinels.
  br2.openT = 2.4;
  br2.openHit = false; // fresh ×1.2 flag for this window
  ringFx(br2.bx + G.fx, br2.by + G.fy, '#ffd54f', 6, 58, 3, 0.4); // guard ring shatters outward
  cueActor(br2, '#ffd54f', 0.7); // the guard drops: the sentinel's own silhouette flares gold
}
// ---- SENTINEL choreography: the trio cycles through THREE formations on
// one clock — a rotating triangle, a sweeping battle line, and spread
// sentry posts — never parked, each bird springing between eased slots.
// Called from update() each frame.
function updateSentinels(dt, ts) {
  if (!G.gauntlet || G.gauntlet.phase !== 0 || (G.state !== 'play' && G.state !== 'serve')) return;
  if (G.gauntlet.entry?.role === 'sentinel') return;
  const gj2 = G.gauntlet;
  gj2.subT += dt * ts;
  const t4 = gj2.subT;
  const formIdx = Math.floor(t4 / 8) % 3;
  for (const br2 of G.bricks) {
    if (br2.dead || !br2.subBoss) continue;
    const k2 = br2.subIdx || 0, n2 = Math.max(1, br2.subN || 1);
    let tx2, ty2;
    if (formIdx === 0) { // rotating triangle / ring around the arena heart
      const a3 = (k2 / n2) * Math.PI * 2 + t4 * 0.55;
      tx2 = W / 2 + Math.cos(a3) * W * 0.22;
      ty2 = 176 + Math.sin(a3) * 66;
    } else if (formIdx === 1) { // battle line sweeping the full width
      // (the line is spaced to FIT: at a fixed 118px a phone's outer
      // sentinels patrolled past both screen edges — the sweep takes only
      // the room the line leaves)
      const lineGap = Math.min(118, (W - 40 - br2.w) / Math.max(1, n2 - 1));
      const lineSway = Math.max(0, Math.min(W * 0.28, W / 2 - 20 - br2.w / 2 - lineGap * (n2 - 1) / 2));
      tx2 = W / 2 + Math.sin(t4 * 0.7) * lineSway + (k2 - (n2 - 1) / 2) * lineGap;
      ty2 = 150 + (k2 % 2) * 36;
    } else { // spread sentry posts, each weaving its own watch
      tx2 = W * (0.5 + (k2 - (n2 - 1) / 2) * 0.3) + Math.sin(t4 * 0.9 + k2 * 2.1) * 44;
      ty2 = 168 + Math.sin(t4 * 0.6 + k2 * 1.7) * 52;
    }
    const kk2 = Math.min(1, dt * ts * 3);
    br2.bx += (tx2 - G.fx - br2.bx) * kk2;
    br2.by += (ty2 - G.fy - br2.by) * kk2;
    br2.hx = br2.bx; br2.hy = br2.by;
    if (br2.openT > 0) br2.openT = Math.max(0, br2.openT - dt * ts); // OPENING window decays on the sentinel clock
  }
  if (G.mode === 'junkie') separateBossBodies(G.bricks.filter(b => !b.dead && !b.dormant && b.subBoss));
  // typed specials on a shared cadence — round 1 presses the attack
  if (G.state === 'play') {
    gj2.subAbilityCD -= dt * ts;
    if (gj2.subAbilityCD <= 0) {
      const living = G.bricks.filter(b => !b.dead && b.subBoss);
      if (living.length) {
        gj2.subAbilityCD = 4.8 + gameRand() * 2.6;
        subAbility(living[Math.floor(gameRand() * living.length)]);
      }
    }
  }
}

function gauntletEntryPoint(style, k = 0, n = 1, target = false) {
  const mid = (n - 1) / 2, spread = Math.min(130, W * 0.15);
  if (target) {
    switch (style) {
      case 'prism': return { x: W / 2 + (k - mid) * spread, y: 150 + Math.abs(k - mid) * 42 };
      case 'stampede': return { x: W / 2 + (k - mid) * spread * 1.08, y: 155 + (k % 2) * 42 };
      case 'monolith': return { x: W / 2 + (k - mid) * spread * 0.9, y: 128 + k * 48 };
      case 'orbit': { const a = k / n * Math.PI * 2 - Math.PI / 2; return { x: W / 2 + Math.cos(a) * W * 0.2, y: 180 + Math.sin(a) * 64 }; }
      case 'swords': return { x: W / 2 + (k - mid) * spread, y: 140 + Math.abs(k - mid) * 58 };
      case 'cocoon': { const a = (k - mid) * 0.9; return { x: W / 2 + Math.sin(a) * W * 0.22, y: 176 + Math.cos(a) * 56 }; }
      case 'totem': return { x: W / 2 + (k - mid) * spread * 0.78, y: 126 + (k % 3) * 54 };
      case 'stormfront': return { x: W / 2 + (k - mid) * spread * 1.1, y: 138 + (k % 2) * 70 };
      case 'shrine': return { x: W / 2 + (k - mid) * spread, y: 168 + Math.abs(k - mid) * 28 };
      default: return { x: W / 2 + (k - mid) * spread, y: 165 };
    }
  }
  switch (style) {
    case 'prism': return { x: k % 2 ? -100 : W + 100, y: 30 + k * 36 };
    case 'stampede': return { x: -140 - k * 50, y: 155 + (k % 2) * 42 };
    case 'monolith': return { x: W / 2 + (k - mid) * spread * 0.9, y: H + 110 + k * 35 };
    case 'orbit': { const a = k / n * Math.PI * 2 + Math.PI; return { x: W / 2 + Math.cos(a) * W * 0.48, y: 180 + Math.sin(a) * H * 0.32 }; }
    case 'swords': return { x: k < n / 2 ? -120 : W + 120, y: -90 - k * 25 };
    case 'cocoon': { const a = k / n * Math.PI * 2; return { x: W / 2 + Math.cos(a) * 34, y: 176 + Math.sin(a) * 34 }; }
    case 'totem': return { x: W / 2 + (k - mid) * 30, y: -110 - k * 90 };
    case 'stormfront': return { x: W * (0.18 + k / Math.max(1, n - 1) * 0.64), y: -130 - k * 45 };
    case 'shrine': return { x: -110 - k * 75, y: 118 + k * 42 };
    default: return { x: -100, y: 150 };
  }
}

function beginGauntletEntry(role, round, style, boss, color, dur = 2.8) {
  if (!G.gauntlet || G.mode !== 'junkie') return;
  const e = { role, round, style, t: 0, dur, color, boss,
    targetX: boss?.hx ?? W / 2, targetY: boss?.hy ?? 150 };
  G.gauntlet.entry = e;
  if (boss) {
    boss.gauntletEntering = true;
    boss.introAlpha = 0; boss.introScale = 0.55; boss.introRot = 0;
  }
  G.enemyShots = []; G.telegraphs = []; G.columnStrikes = [];
  G.bossIntro = dur;
}

function updateGauntletEntrance(dt) {
  const e = G.gauntlet?.entry;
  if (!e || (G.state !== 'play' && G.state !== 'serve')) return;
  e.t += dt;
  const p = Math.min(1, e.t / e.dur), q = p * p * (3 - 2 * p);
  const pulse = Math.sin(p * Math.PI), style = e.style;
  G.bossIntro = Math.max(G.bossIntro, Math.max(0, e.dur - e.t));
  if (e.role === 'sentinel') {
    const living = G.bricks.filter(b => !b.dead && b.subBoss);
    for (let i = 0; i < living.length; i++) {
      const br = living[i], k = br.subIdx || i, n = Math.max(1, br.subN || living.length);
      const a = gauntletEntryPoint(style, k, n, false), z = gauntletEntryPoint(style, k, n, true);
      let bendX = 0, bendY = 0;
      if (style === 'prism') bendY = -90 * pulse;
      else if (style === 'stampede') bendX = 90 * pulse;
      else if (style === 'orbit') { bendX = Math.sin(p * Math.PI * 2 + k) * 85 * pulse; bendY = Math.cos(p * Math.PI * 2 + k) * 55 * pulse; }
      else if (style === 'swords') bendX = (k - (n - 1) / 2) * -65 * pulse;
      else if (style === 'cocoon') { bendX = Math.cos(p * Math.PI * 4 + k) * 105 * pulse; bendY = Math.sin(p * Math.PI * 4 + k) * 70 * pulse; }
      else if (style === 'stormfront') bendX = Math.sin(p * Math.PI * 7 + k) * 46 * pulse;
      else if (style === 'shrine') bendY = -38 * Math.sin(p * Math.PI * 3 + k);
      br.bx = a.x + (z.x - a.x) * q + bendX - G.fx;
      br.by = a.y + (z.y - a.y) * q + bendY - G.fy;
      br.hx = br.bx; br.hy = br.by;
      br.introAlpha = Math.min(1, p * 2.8);
      br.introScale = 0.7 + q * 0.3;
      br.introRot = style === 'swords' ? (k - (n - 1) / 2) * (1 - q) * 0.42 : 0;
    }
  } else if (!e.fxOnly) { // a reveal-docked boss already sits at its spot
    const br = e.boss && !e.boss.dead ? e.boss : G.bricks.find(b => b.isBoss && !b.dead && !b.dormant);
    if (br) {
      const tx = e.targetX, ty = e.targetY;
      let sx = tx, sy = -Math.max(150, br.h), bendX = 0, bendY = 0, scale = 0.55 + q * 0.45, rot = 0;
      if (['maelstrom', 'moonrise', 'timebloom', 'junglecall'].includes(style)) sy = H + br.h;
      if (['skycoil', 'suncharge', 'shadowstep', 'victorflare'].includes(style)) { sx = style === 'shadowstep' ? W + br.w : -br.w; sy = ty; }
      if (['psybreak', 'timesplit', 'blackwing', 'voidcrown', 'nightmare', 'diamondbirth', 'toxicmask', 'maxrift'].includes(style)) { sx = tx; sy = ty; }
      switch (style) {
        case 'psybreak': bendX = Math.sin(p * Math.PI * 8) * W * 0.16 * (1 - q); scale = 1.25 - q * 0.25; break;
        case 'maelstrom': bendX = Math.sin(p * Math.PI * 4) * W * 0.18 * pulse; rot = pulse * 0.55; break;
        case 'skycoil': bendY = Math.sin(p * Math.PI * 3) * 115 * pulse; rot = -0.35 * (1 - q); break;
        case 'timesplit': scale = 0.12 + q * 0.88; rot = (1 - q) * Math.PI; break;
        case 'thunderhead': bendX = Math.sin(p * Math.PI * 9) * 75 * (1 - q); break;
        case 'blackwing': scale = 1.7 - q * 0.7; rot = Math.sin(p * Math.PI * 2) * 0.22; break;
        case 'moonrise': bendY = -110 * pulse; scale = 0.75 + q * 0.25; break;
        case 'voidcrown': scale = 2.2 - q * 1.2; rot = -(1 - q) * 0.7; break;
        case 'suncharge': bendX = 120 * pulse; scale = 0.72 + q * 0.28; break;
        case 'wishgate': scale = 0.05 + q * 0.95; rot = (1 - q) * -1.2; break;
        case 'timebloom': bendX = Math.sin(p * Math.PI * 3) * 90 * pulse; scale = 0.4 + q * 0.6; break;
        case 'starfall': bendX = Math.sin(p * Math.PI * 5) * 48 * pulse; rot = (1 - q) * 0.8; break;
        case 'nightmare': bendX = Math.cos(p * Math.PI * 6) * 160 * (1 - q); scale = 1.45 - q * 0.45; break;
        case 'victorflare': bendY = -95 * pulse; rot = pulse * -0.35; break;
        case 'diamondbirth': scale = 0.08 + q * 0.92; rot = (1 - q) * Math.PI * 1.5; break;
        case 'shadowstep': bendX = -Math.sin(p * Math.PI * 4) * 110 * pulse; break;
        case 'junglecall': bendX = Math.sin(p * Math.PI * 2) * W * 0.2 * pulse; break;
        case 'toxicmask': scale = 1.8 - q * 0.8; rot = Math.sin(p * Math.PI * 5) * 0.3 * (1 - q); break;
        case 'maxrift': scale = 0.04 + q * 0.96; rot = (1 - q) * Math.PI * 2; break;
      }
      br.bx = sx + (tx - sx) * q + bendX - G.fx;
      br.by = sy + (ty - sy) * q + bendY - G.fy;
      br.introAlpha = Math.min(1, style === 'nightmare' ? p * 1.6 : p * 2.5);
      br.introScale = scale; br.introRot = rot;
    }
  }
  if (p >= 1) {
    for (const br of G.bricks) if (br.gauntletEntering || (e.role === 'sentinel' && br.subBoss)) {
      br.gauntletEntering = false; br.introAlpha = 1; br.introScale = 1; br.introRot = 0;
    }
    G.gauntlet.entry = null;
    G.bossIntro = 0.45;
  }
}

// ============================================================
// ENCOUNTER DIRECTOR (Milestone 3) — walks the stage's authored beat script
// (encounterScript / REGION_GRAMMAR, data.js), firing each beat once when its
// trigger is met and running its typed action. Junkie non-boss stages only.
// The director's threat multiplier eases/raises the active fire budget so a
// recovery beat is a real breather and an escalation is a real spike — the
// "limit simultaneous threat" contract, not blind stacking.
// flight slot: outside the separation solver, the overlap invariants, the
// shooter pool, and the clear condition — chaining them pays score + Mega.
// ============================================================
function directorThreatMul() { return (G.mode === 'junkie' && G.director) ? G.director.threatMul : 1; }
// pick the frontmost live settled squad for a maneuver beat
function directorPickSquad() {
  const sqs = [...new Set(G.bricks.filter(b => !b.dead && b.flight && b.flight.state === 2 && b.flight.sq != null)
    .map(b => b.flight.sq))];
  return sqs.length ? sqs[0] : null;
}
function directorRaid() {
  const sq = directorPickSquad();
  if (sq == null || G.maneuver) return;
  const m0 = G.bricks.find(b => !b.dead && b.flight && b.flight.sq === sq);
  const allowed = m0 ? (PADDLE_Y() - 160) - (m0.flight.cy + m0.flight.ry) : 0;
  const dy = Math.max(0, Math.min(130, allowed)); // never crowd the ship band
  G.maneuver = dy >= 30 ? { sq, kind: 'raid', t: 0, dy, dur: 4.2 } : { sq, kind: 'scatter', t: 0, dur: 2.6 };
  G.maneuverCD = 14;
}
function directorSurge() {
  const sq = directorPickSquad();
  if (sq == null || G.maneuver) return;
  for (const br of G.bricks) if (!br.dead && br.flight && br.flight.sq === sq) {
    br.flight.spd0 = br.flight.spd; setFlightSpd(br.flight, br.flight.spd * 1.8); // phase-preserving
  }
  G.maneuver = { sq, kind: 'surge', t: 0, dur: 3 };
  G.maneuverCD = 14;
}
function runBeat(beat) {
  const D = G.director;
  switch (beat.type) {
    case 'bonusFlock':
      spawnBonusFlock();
      break;
    case 'raid':
      directorRaid();
      setAnnounce('alert', '#ff8a65', 'THE FLOCK STIRS!', 'A RAID IS COMING — HOLD YOUR LANE AND DODGE', 2.2);
      tone(240, 0.18, 'triangle', 0.045, -120);
      break;
    case 'surge':
      directorSurge();
      D.threatMul = 1.25; D.threatT = 4;
      setAnnounce('swift', '#ffd54f', 'THEY BOLT!', 'THE FLOCK SURGES — KEEP YOUR AIM AHEAD OF IT', 2.2);
      tone(620, 0.16, 'sawtooth', 0.04, 260);
      break;
    case 'recovery':
      G.enemyShotCD = Math.max(G.enemyShotCD, 3.4);
      if (G.lives < G.livesMax) G.healthDropPity = Math.max(G.healthDropPity, 9);
      D.threatMul = 0.35; D.threatT = 4; // the breather EASES the fire budget
      setAnnounce('heart', '#66bb6a', 'RECOVERY', 'THE SKY CLEARS FOR A MOMENT — PRESS THE ATTACK', 2.0);
      break;
    case 'finalPush':
      G.enemyShotCD = Math.min(G.enemyShotCD, 0.55);
      D.threatMul = 1.4; D.threatT = 6; // the last stand RAISES it
      setAnnounce('swift', '#ff7043', 'FINAL PUSH!', 'THE LAST OF THEM MAKE A STAND — FINISH IT', 2.2);
      tone(180, 0.2, 'sawtooth', 0.05, -60);
      break;
  }
}
// OBJECTIVE FAMILIES (Milestone 3 Round B) — a live in-wave objective that
// changes the win condition. `survive`: the migration swarm keeps coming
// (periodic reinforcements), you cannot clear by attrition — outlast the
// timer and the flock DISPERSES (remaining flyers become fleeing crossers,
// which the crosser-exempt clear logic then clears). The clear guard below
// holds the wave open until the timer completes.
// PROTECT-objective helpers (escort/defend). The DISPERSE + reinforcement
// drip mirror the SURVIVE machinery so a protect wave can't be trivialized by
// pre-clearing, and completing it ENDS the stage instead of spawning a grind
// wave.
function objectiveDrip(O, dt) {
  O.spawnT -= dt;
  const aliveFlyers = G.bricks.filter(b => !b.dead && b.flight && !b.crosser).length;
  if (O.spawnT <= 0 && aliveFlyers < 14) { spawnReinforcement(); O.spawnT = 5.5; }
}
function disperseSwarm() {
  // remaining flyers migrate away as fleeing crossers (no flight slot → the
  // crosser-exempt clear takes the wave); the swarm's fire scatters too.
  for (const b of G.bricks) {
    if (b.dead || b.isBoss || b.crosser || b.friendly) continue;
    if (b.flight || b.dive || b.bare) {
      b.flight = null; b.dive = null; b.bare = true;
      b.crosser = { vx: ((b.bx + G.fx) < W / 2 ? -1 : 1) * Math.max(150, W * 0.2), bobPh: gameRand() * 6 };
    }
  }
  G.enemyShots = G.enemyShots.filter(s => s.boss);
  G.reinforce = 0; // completing the objective ENDS the stage — no grind wave after
}
// the friendly reached safety / held the line: award, drop a potion at it,
// disperse the swarm and let the crosser-exempt clear take the wave.
function completeProtect(O, name) {
  O.done = true;
  resEvent('objective'); // AFT-009R P2: a protected life is resonance
  const fr = O.friendly;
  const px = fr ? fr.bx + G.fx : W / 2, py = fr ? fr.by + G.fy : H * 0.3;
  G.score += 600;
  addFloater(px, py - 24, '+600', '#ffd54f', 14);
  G.powerups.push({ x: px, y: py, vy: 112, p: POWERS.heal, rot: 0 });
  ringFx(px, py, '#ff80ab', 6, 60, 3, 0.5);
  if (fr) fr.dead = true; // it flies clear of the zone
  disperseSwarm();
  statsObjective(O.type, true);
  setAnnounce('star', '#ffd54f', name, 'THE FLOCK SCATTERS — THE SKY IS YOURS', 2.8,
    null, null, false, true, 'objective');
  SFX.levelUp(); haptic('success');
}
// the traveler / relay fell: the objective FAILS (the first fail state). No
// extra punishment — the wave reverts to a normal attrition clear (the clear
// guard ignores failed objectives) and the banner disappears.
function friendlyFaints(fr) {
  fr.dead = true;
  shatterBrick(fr, fr.bx + G.fx, fr.by + G.fy, true); // bare faint
  // an awakened SIBYL clock falling silent is a loss of tempo, never an
  // objective fail — the finale's ring windows just thin out
  if (fr.sibyl) {
    setAnnounce('star', '#ff80ab', 'A CLOCK FALLS SILENT', 'THE RING WINDOWS THIN', 2.2,
      null, null, false, false, 'objective');
    SFX.hit(0); haptic('warning');
    return;
  }
  const O = G.objective;
  if (O) { O.failed = true; statsObjective(O.type, false); }
  setAnnounce('star', '#ff80ab', 'THE TRAVELER FELL — CLEAR THE WAVE!', '', 2.4,
    null, null, false, false, 'objective');
  SFX.hit(0); haptic('warning');
}
// AFT-020: complete a non-attrition objective — the remaining ordinary
// population stands down. Shooter modes disperse the flock into fleeing
// crossers; classic's warded wall collapses (a card-shatter cascade).
function completeNonAttrition(O, name) {
  O.done = true;
  O.progress = 1;
  resEvent('objective'); // AFT-009R P2: an authored win is resonance
  statsObjective(O.type, true);
  G.score += Math.round(600 * scoreMult());
  // (read BEFORE the dispersal below — disperseSwarm zeroes G.reinforce)
  const stageT = (statsCur() && statsCur().t) || 0;
  const reserves = G.mode !== 'classic' && stageT < 15 && G.reinforce > 0;
  if (G.mode === 'classic') {
    for (const b of G.bricks) {
      if (b.dead || b.barrier || b.isBoss || b.subBoss || b.crosser || b.friendly) continue;
      shatterBrick(b, b.bx + G.fx, b.by + G.fy, bareMon(b));
      b.dead = true;
    }
  } else disperseSwarm();
  // outsmarting the wave ENDS it — never a grind epilogue. One exception:
  // an objective solved inside the stage's first seconds (a pilot who
  // beelines the three ward sources finished level 2 in FIVE seconds on a
  // phone, nine after the roster fix) has only met a third of the stage —
  // their reserves still commit, ONE flight, and then it is over.
  G.reinforce = reserves ? 1 : 0;
  setAnnounce('star', '#9CFF57', name, reserves ? '+600 — THEIR RESERVES COMMIT' : '+600 — THE WAVE STANDS DOWN', 2.6);
  SFX.stageClear();
}
function updateObjective(dt) {
  const O = G.objective;
  if (!O || G.state !== 'play' || O.done || O.failed) return;
  // wardbreak/lanes/bells run in EVERY mode; the older families stay junkie-only
  const crossMode = ['wardbreak', 'lanes', 'bells', 'undercard'].includes(O.type);
  if (G.mode !== 'junkie' && !crossMode) return;
  // WARDBREAK: the kill hook counts sources; attrition still resolves it
  // (every source death decrements, however it happened)
  if (O.type === 'undercard'
    && !G.bricks.some(b => !b.dead && !b.barrier && !b.crosser && !b.friendly)) {
    // no crowd left to please — revert to the ordinary clear
    O.failed = true;
    statsObjective(O.type, false);
    return;
  }
  if (O.type === 'wardbreak' || O.type === 'undercard') return; // kill hooks own their progress
  // BELLS: cross the three zones IN ORDER, holding each until it rings —
  // pure positioning, works identically in every mode
  if (O.type === 'bells') {
    // an EMPTIED board never waits forever: ten seconds of victory-lap
    // grace to ring the rest, then the objective stands down and the
    // ordinary clear proceeds (the no-hostage contract)
    if (!G.bricks.some(b => !b.dead && !b.barrier && !b.crosser && !b.friendly)) {
      O.graceT = (O.graceT || 0) + dt;
      if (O.graceT >= 10) {
        O.failed = true;
        statsObjective(O.type, false);
        setCombatNotice('THE BELLS FALL SILENT — MOVE ON', '#b0bec5', 1.8);
        return;
      }
    }
    const zx = O.zones[Math.min(O.rung, O.zones.length - 1)];
    if (Math.abs(G.paddle.x - zx) < O.zoneW / 2) {
      O.dwellT += dt;
      if (O.dwellT >= O.dwell) {
        O.dwellT = 0;
        O.rung++;
        tone(560 + O.rung * 140, 0.35, 'sine', 0.09);
        ringFx(zx, G.mode === 'junkie' ? shipY() : PADDLE_Y() - 30, '#ffd54f', 10, 110, 4, 0.55);
        if (O.rung >= O.count) completeNonAttrition(O, O.name || 'BELLS RUNG');
        else setCombatNotice('BELL ' + O.rung + '/' + O.count + ' RINGS!', '#ffd54f', 1.4);
      }
    } else O.dwellT = Math.max(0, O.dwellT - dt * 2);
    O.progress = Math.min(1, (O.rung + O.dwellT / O.dwell) / O.count);
    return;
  }
  // LANES: the safe lane cycles between three slots; ONE marked target at a
  // time is vulnerable only from inside the lane
  if (O.type === 'lanes') {
    if (O.deflectCD > 0) O.deflectCD -= dt;
    O.laneT = (O.laneT || 0) + dt;
    if (O.laneT >= 7) { O.laneT = 0; O.laneSlot = ((O.laneSlot || 0) + 1) % 3; }
    const slots = [W * 0.26, W * 0.5, W * 0.74];
    const targetX = slots[O.laneSlot || 0];
    O.laneX = (O.laneX == null ? W / 2 : O.laneX) + (targetX - O.laneX) * Math.min(1, dt * 3);
    if (!G.bricks.some(b => !b.dead && b.laneMark)) {
      const pool = G.bricks.filter(b => !b.dead && !b.barrier && !b.crosser && !b.friendly
        && !b.isBoss && !b.subBoss && !b.entry);
      if (pool.length) {
        let best = pool[0], bd = Infinity;
        for (const b of pool) {
          const d2 = Math.abs(b.bx + G.fx - O.laneX);
          if (d2 < bd) { bd = d2; best = b; }
        }
        best.laneMark = true;
      } else {
        // nothing left to mark — the circuit can't finish: revert to attrition
        O.failed = true;
        statsObjective(O.type, false);
      }
    }
    O.progress = (O.hits || 0) / O.count;
    return;
  }
  // PROTECT: while the friendly lives, hold the swarm's pressure and read out
  // its progress. Its faint (fhp→0) is handled at the enemy-shot collision.
  if (O.type === 'escort' || O.type === 'defend') {
    const fr = O.friendly;
    if (!fr || fr.dead) return; // already failed (faint handles the fail)
    O.t += dt;
    objectiveDrip(O, dt);
    if (O.type === 'escort') {
      // the traveler drifts bottom→top; progress = fraction of the path crossed
      O.progress = Math.max(0, Math.min(1, (fr.f0y - fr.by) / (fr.f0y - fr.fexitY)));
      if (fr.by <= fr.fexitY) completeProtect(O, 'TRAVELER ESCORTED!');
    } else { // defend: hold the relay for the timer
      O.progress = Math.min(1, O.t / O.dur);
      if (O.t >= O.dur) completeProtect(O, 'RELAY DEFENDED!');
    }
    return;
  }
  if (O.type === 'survive') {
    O.t += dt;
    O.progress = Math.min(1, O.t / O.dur);
    // keep the migration coming — periodic reinforcements, capped by budget
    O.spawnT -= dt;
    const aliveFlyers = G.bricks.filter(b => !b.dead && b.flight && !b.crosser).length;
    if (O.spawnT <= 0 && aliveFlyers < 14) { spawnReinforcement(); O.spawnT = 5.5; }
    if (O.t >= O.dur) {
      O.done = true;
      resEvent('objective'); // AFT-009R P2: outlasting the swarm is resonance
      // the swarm DISPERSES: remaining flyers migrate away as fleeing
      // crossers (no flight slot → crosser-exempt clear takes the wave)
      for (const b of G.bricks) {
        if (b.dead || b.isBoss || b.crosser) continue;
        if (b.flight || b.dive || b.bare) {
          b.flight = null; b.dive = null; b.bare = true;
          b.crosser = { vx: ((b.bx + G.fx) < W / 2 ? -1 : 1) * Math.max(150, W * 0.2), bobPh: gameRand() * 6 };
        }
      }
      G.enemyShots = G.enemyShots.filter(s => s.boss); // the swarm's fire scatters too
      G.reinforce = 0; // outlasting the swarm ENDS the stage — no grind wave after
      setAnnounce('star', '#ffd54f', 'MIGRATION SURVIVED!', 'THE FLOCK PASSES — THE SKY IS YOURS', 2.8,
        null, null, false, true, 'objective');
      SFX.levelUp(); haptic('success');
    }
  }
}
function updateDirector(dt) {
  const D = G.director;
  if (!D || G.mode !== 'junkie' || G.state !== 'play') return;
  D.t += dt;
  if (D.threatT > 0) { D.threatT -= dt; if (D.threatT <= 0) D.threatMul = 1; }
  const next = D.beats.find(b => !b.fired);
  if (!next) return;
  const aliveNow = G.bricks.filter(b => !b.dead && !b.barrier && !b.crosser && !b.friendly).length;
  const prog = D.baseline > 0 ? aliveNow / D.baseline : 0;
  const trig = next.p != null ? (prog <= next.p && aliveNow > 0)
    : next.afterPrev != null ? (D.t - D.lastFireT >= next.afterPrev)
      : true; // no trigger → fires at wave start
  if (trig) { next.fired = true; D.lastFireT = D.t; runBeat(next); }
}
function spawnBonusFlock() {
  const fromLeft = gameRand() < 0.5;
  const y0 = H * (0.3 + gameRand() * 0.1);
  const bf = SKIN.bonusFlock;
  for (let i = 0; i < 6; i++) {
    G.bricks.push({
      bx: fromLeft ? -50 - i * 48 : W + 50 + i * 48, by: y0,
      hx: 0, hy: 0, row: 0, col: i, w: 34, h: 30, hp: 1, maxHp: 1,
      poke: { id: bf.id, t: bf.t }, flash: 0, wobble: gameRand() * Math.PI * 2,
      bare: true,
      // viewport-proportional speed: the fly-by lasts ~5s on every device
      crosser: { vx: (fromLeft ? 1 : -1) * Math.max(150, W * 0.2), bobPh: i * 0.9 },
    });
    getSprite(bf.id);
  }
  setAnnounce('swift', '#80d8ff', bf.name, bf.sub, 2.4);
  SFX.power();
}
// ---- AFT-018: THE ADAPTIVE EFFECTS BUDGET ------------------------------
// One WEIGHTED visual load number replaces judging by raw counts — a large
// blurred ring costs far more than a cached spark. The ladder degrades
// DECORATIVE work only, in the criteria's order (bloom → emission/lifetime →
// deeper culls); hostile projectiles, telegraphs, hit feedback, objective
// state, the vessel, boss health, and touch controls are NEVER culled, and
// simulation/hitboxes/timers are identical at every level (only cosmetic
// spawn counts change, and cosmetics ride Math.random — seeds unaffected).
function fxLoad() {
  return (G.particles.length * 1 + G.rings.length * 8 + G.fragments.length * 3
    + G.ghosts.length * 4 + G.floaters.length * 2 + G.enemyShots.length * 2
    + G.lasers.length * 2) / 900; // 1.0 ≈ the tuned full-load budget
}
// The ladder is STICKY (owner report, 2026-07-23: "the screen gets a shade
// darker for a second, then back — over and over"). A device hovering at a
// threshold used to flap rung 1 on/off, and rung 1 drops the full-frame
// bloom — a visible 1s darkening each flip. Escalation still lands the same
// frame (protect the frame rate first), but dropping BACK a rung now needs
// a minimum dwell AND a sustained recovery, so marginal devices settle at
// one steady look instead of flickering between two.
const FX_LADDER = { level: 0, changedAt: 0, belowSince: 0 };
function effectsLevel() {
  if (SETTINGS.fx === 'full') return 0;
  if (SETTINGS.fx === 'reduced') return 2;
  if (SETTINGS.fx === 'minimal') return 3; // AFT-025: pin the deepest rung
  // AUTO: ESCALATE on the fast 30-frame window (~0.5s — a boss entrance
  // spike degrades before the drop is felt), DE-ESCALATE only when the slow
  // 120-frame average also recovers — hysteresis in the right direction.
  // Work time alone misses GPU/compositor stalls on phones, so actual rAF
  // cadence is an equal input: >20ms is below 50 FPS; >26ms is below 39 FPS;
  // >34ms (below ~29 FPS, sustained) is the rung-3 line — the phone is
  // losing the fight and the frame gets flattened to its cheapest honest form.
  const workHot = Math.max(PERF.recent(30), PERF.avg());
  const cadenceHot = Math.max(PERF.cadenceRecent(30), PERF.cadenceAvg());
  const raw = (workHot > 30 || cadenceHot > 34 || fxLoad() > 2.2) ? 3   // background plate + deep trims
    : (workHot > 22 || cadenceHot > 26 || fxLoad() > 1.6) ? 2 // emission + resolution
    : (workHot > 15 || cadenceHot > 20 || fxLoad() > 1.15) ? 1 : 0;   // bloom + big glows first
  const L = FX_LADDER, t = performance.now();
  if (raw > L.level) { L.level = raw; L.changedAt = t; L.belowSince = 0; }
  else if (raw < L.level) {
    if (!L.belowSince) L.belowSince = t;
    if (t - L.changedAt > 4000 && t - L.belowSince > 2500) {
      L.level--; L.changedAt = t; L.belowSince = raw < L.level ? t : 0;
    }
  } else L.belowSince = 0;
  return L.level;
}
// Rung 3 drops the backing store further ONLY where density headroom exists:
// at DPR 2 (retina phones) 0.62 still renders above 1.2 device-px per CSS px,
// while a DPR-1 device is already sub-native at 0.75 — going lower there
// would visibly soften the HUD text the ladder exists to protect.
function fxWantedScale() {
  const lvl = effectsLevel();
  return lvl >= 3 ? (DPR >= 2 ? 0.62 : 0.75) : lvl >= 2 ? 0.75 : 1;
}

// ---- AFT-002: THE BOSS REVEAL — a separate scene, not a combat layer ----
// Freeze combat, show the full-resolution portrait with a dedicated info
// panel (name/round/realm/phases/one counterplay cue), hold skippably, then
// fly the art into the boss's combat rectangle and dock the name/health to a
// HUD lane. Hostile simulation resumes only after docking, with a fire grace
// so a skip can never land the player inside an undodgeable attack. ONE
// contract for sentinels, legendaries, mythicals and the secret boss.
function beginBossReveal(kind, brs) {
  brs = (brs || []).filter(Boolean);
  if (!brs.length) return;
  // the invariant suite drives update() headless — reveals arm only for real
  // sessions (or the dedicated reveal test, which opts back in)
  if (typeof window !== 'undefined' && window.__SUITE && !window.__SUITE_REVEALS) return;
  // AFT-024: a KNOCKOUT CHECKPOINT RESUME never replays the entrance — you
  // have already met this boss, and the recovery hand opens over the retry.
  // (A draft freezes update(), so an armed reveal could never finish: the
  // hand sat behind a cinematic that never played out — measured as an
  // unbounded stall in the campaign bot.)
  if (G.finaleResume) return;
  const reduced = !!SETTINGS.reduceFlash; // reduced-effects: dissolve, no sweep
  const gen = genFor(G.level);
  const primary = brs[0];
  const cue = bossRevealCue(kind, blasterArmed()); // AFT-013: one source with the codex dossier
  const roleLine = kind === 'sentinels' ? 'ROUND 1 — THE SENTINELS'
    : kind === 'legendary' ? 'ROUND 2 — THE LEGENDARY'
    : kind === 'secret' ? 'MAX RIFT — THE SECRET BOSS' : 'FINAL ROUND — THE MYTHICAL';
  G.reveal = {
    kind, brs, ids: brs.map(b => b.poke.id), t: 0, phase: 'hold',
    holdDur: reduced ? 1.5 : 2.4, flyDur: reduced ? 0.28 : 0.65, reduced,
    title: brs.map(b => b.poke.n.toUpperCase()).join(' · '),
    sub: lex(roleLine) + ' · ' + gen.name + ' · ' + bossPhaseCount(primary) + (bossPhaseCount(primary) > 1 ? ' PHASES' : ' PHASE')
      + (SKIN.revealTag ? ' · ' + SKIN.revealTag(G.level, kind) : ''),
    cue,
  };
  // CONTINUITY: a revealed boss ENTERS where the portrait lands. The junkie
  // entrance keeps its motif FX but must not replay a position flight — the
  // old off-screen re-park made the boss visibly re-enter from the bottom or
  // a side edge AFTER the portrait had already shrunk onto its combat spot.
  if (kind !== 'sentinels' && G.gauntlet && G.gauntlet.entry && G.gauntlet.entry.boss) {
    G.gauntlet.entry.viaReveal = true;
  }
}
function revealSkip() { // tap: skip the hold, never the information
  const r = G.reveal;
  if (r && r.phase === 'hold' && r.t > 0.35) { r.phase = 'fly'; r.t = 0; }
}
function updateReveal(dt) {
  const r = G.reveal;
  r.t += dt;
  if (r.phase === 'hold') {
    if (r.t >= r.holdDur) { r.phase = 'fly'; r.t = 0; }
    return;
  }
  // the live boss materializes UNDER the shrinking portrait — the entrance
  // flight is frozen while the reveal runs, so the cross-fade needs the
  // entity visible at full scale exactly where the art is landing
  const en = G.gauntlet && G.gauntlet.entry;
  if (en && en.viaReveal && en.boss && !en.boss.dead) {
    en.boss.introAlpha = Math.max(en.boss.introAlpha || 0,
      Math.max(0, Math.min(1, (r.t / r.flyDur - 0.62) / 0.38)));
    en.boss.introScale = 1; en.boss.introRot = 0;
  }
  if (r.t < r.flyDur) return;
  // the transform is complete: dock the lane, free the announce lane (the
  // reveal DELIVERED the boss card's content), arm the restart grace
  G.reveal = null;
  if (r.kind !== 'sentinels') {
    // a coda presence is not a fight — no HP lane docks for it
    if (!(G.finale && G.finale.codaHold)) G.revealDock = r.ids[0];
    // the DOCK BEAT: one readable impact pop where the portrait landed —
    // strokes + glints only (ringFx/sparkle honor the effects ladder), so
    // the moment reads on every rung and reduced-effects stays calm
    for (const b of r.brs) {
      if (!b || b.dead) continue;
      const bx = b.bx + G.fx, by = b.by + G.fy;
      const col = TYPE_COLORS[b.poke.t] || '#d780ff';
      ringFx(bx, by, '#ffffff', 8, Math.max(46, b.w * 0.6), 3, 0.28);
      ringFx(bx, by, col, 10, Math.max(80, b.w * 1.05), 4, 0.42);
      sparkle(bx, by, 10);
    }
    SFX.roar();
  }
  if (en && en.viaReveal) {
    // the portrait IS the arrival: the pending entrance plays its motif FX
    // at the docked spot but never touches position/scale again
    en.fxOnly = true;
    if (en.boss) { en.boss.gauntletEntering = false; en.boss.introAlpha = 1; en.boss.introScale = 1; en.boss.introRot = 0; }
  }
  if (G.announce && G.announce.kind === 'boss') G.announce = null;
  G.announceQueue = G.announceQueue.filter(a => a.kind !== 'boss');
  if (!G.announce && G.announceQueue.length) G.announce = G.announceQueue.shift();
  G.enemyShotCD = Math.max(G.enemyShotCD || 0, 1.2);
  for (const b of r.brs) if (b && !b.dead) b.abilityCD = Math.max(b.abilityCD || 0, 1.6);
}
// ---- gauntlet round transitions — used by the controller AND trial jumps
// Jump a freshly built legendary stage straight to a later gauntlet round:
// Shared by the trial picker, the dev launcher, and the boss test harness.
function jumpToGauntletRound(round, phase) {
  if (!(round > 0) || !G.gauntlet) return;
  // a RAID is one continuous encounter — there is no round to jump to
  if (G.finale && G.finale.format === 'raid') return;
  // AFT-004: banners/entrances/story cards from earlier rounds do not follow
  // a jump — only the run-level trial notice survives; the wake/summon below
  // queues exactly ONE boss reveal for the selected round.
  clearAnnouncements(['trial']);
  G.telegraphs = []; G.enemyShots = []; G.columnStrikes = [];
  for (const b of G.bricks) if (b.subBoss) b.dead = true;
  gauntletWake();
  if (round >= 2) {
    for (const b of G.bricks) if (!b.dead && (b.isBoss || b.guard)) b.dead = true;
    gauntletSummonMythic(round === 3);
  }
  if (phase != null) jumpToBossPhase(round, phase);
}
// PRACTICE ONLY: drop the just-summoned boss straight into a chosen phase,
// with HP parked in the MIDDLE of that phase's band. No retroactive shockwave
// or adds fire — a documented practice caveat. Used by the trial picker + dev.
function jumpToBossPhase(round, phase) {
  const boss = round >= 2
    ? G.bricks.find(b => !b.dead && b.isBoss && (b.mythic || b.secretBoss))
    : G.bricks.find(b => !b.dead && b.isBoss && !b.mythic && !b.secretBoss);
  if (!boss) return;
  const pc = bossPhaseCount(boss);
  const ph = Math.max(1, Math.min(pc, Math.round(phase))); // clamp to this boss's phaseCount
  boss.phase = ph;
  boss.hp = Math.max(1, Math.round(boss.maxHp * ((pc - ph + 0.5) / pc)));
}
// ---- AFT-020 finale director (Phase 1: an adapter over the gauntlet — the
// gauntlet still drives combat; the director records format/beat/clock/
// mastery state so Trial, presentation and the ledger read one contract).
// Phase 2 flips the drive direction for the first non-ladder formats.
function startFinaleBeat(i) {
  const F = G.finale; if (!F || i === F.beat) return;
  if (i > F.beat && typeof roundCue === 'function') roundCue(i + 1, 3, true, false); // pacing step 5: BOSS ROUND pips
  if (i > F.beat && !G.finaleResume) resEvent('beat'); // AFT-009R P2: an earned beat is resonance (never re-paid on a knockout resume)
  F.beatClocks[F.beatKey] = +(((F.beatClocks[F.beatKey] || 0) + F.beatT)).toFixed(1);
  if (i>F.beat && !G.finaleResume) {
    CinemaFX.emit(W/2,H*.32,genFor(G.level).type,'phase',1.25);
    fieldSound('phase');
  }
  F.beat = i; F.beatT = 0;
  const fmt = FINALE_FORMATS[F.format] || FINALE_FORMATS.ladder;
  F.beatKey = fmt.beats[i] || ('beat' + i);
  // AFT-023 KNOCKOUT CHECKPOINT: every run remembers the furthest beat this
  // finale reached — a knockout resumes the fight here instead of replaying
  // the whole finale. Trials and dailies keep the same recovery contract as
  // a real journey (and the balance probes measure what players get).
  if (i > 0 && stageIdx(G.level) === 2) {
    const same = G.finaleCkpt && G.finaleCkpt.lvl === G.level;
    const prev = same ? G.finaleCkpt.beat : 0;
    // A beat change used to discard the very segment that opened it.
    G.finaleCkpt = { ...(same ? G.finaleCkpt : {}), lvl: G.level, beat: Math.min(2, Math.max(prev, i)), kos: same ? G.finaleCkpt.kos || 0 : 0 };
  }
}
function completeFinale() {
  const F = G.finale; if (!F || F.mastery.clear) return;
  F.beatClocks[F.beatKey] = +(((F.beatClocks[F.beatKey] || 0) + F.beatT)).toFixed(1);
  F.beatT = 0;
  F.mastery.clear = true;
  // per-format mastery resolution — 'countered' is the signature answer done
  // once; 'mastered' is every authored major-beat counter
  if (F.format === 'relay' && F.relay) {
    F.mastery.countered = F.mastery.countered || (F.relay.cleanPasses >= 1);
    F.mastery.mastered = F.relay.cleanPasses >= F.relay.need
      && (F.mastery.counters.blooms || 0) >= 4;
  }
  if (F.format === 'raid' && F.raid) {
    F.mastery.countered = (F.mastery.counters.segmentsBroken || 0) >= 1;
    F.mastery.mastered = (F.mastery.counters.segmentsBroken || 0) >= 3;
  }
  if (F.format === 'siege' && F.siege) {
    // countered = the seal fell to a chosen order (set at station 3);
    // mastered = the trail's lesson learned — not one current hit taken
    F.mastery.mastered = F.mastery.countered && (F.mastery.counters.trailHits || 0) === 0;
  }
  if (F.format === 'ladder' && F.ward) {
    // countered = the memory broken at least once (two anchors denied);
    // mastered = countered AND every memory echo escaped
    F.mastery.mastered = F.mastery.countered && !(F.mastery.counters.echoHits > 0);
  }
  if (F.format === 'hourglass' && F.hourglass) {
    // countered = at least one Sibyl woken; mastered = all three woken AND
    // all three clocks still standing at the end
    F.mastery.mastered = (F.mastery.counters.sibyls || 0) >= 3
      && G.bricks.filter(b => b.sibylAwake && !b.dead).length >= 3;
  }
  if (F.format === 'circuit' && F.circuit) {
    // countered = one redirect turned home; mastered = three, plus glory
    // (the flame's wake ridden long enough to matter)
    F.mastery.mastered = (F.circuit.redirects || 0) >= 3 && (F.circuit.flameT || 0) >= 5;
  }
  if (F.format === 'hunt' && F.hunt) {
    // countered = the prisoner freed; mastered = freed with not one shadow
    // sector ever closing on the vessel
    F.mastery.mastered = !!F.hunt.freed && (F.hunt.sectorHits || 0) === 0;
  }
  if (F.format === 'rite' && F.rite) {
    // countered = the stolen power reclaimed; mastered = reclaimed with
    // every totem's mark earned
    F.mastery.mastered = !!F.rite.reclaimed && (F.rite.marks || 0) >= 3;
  }
  if (F.format === 'chase' && F.chase) {
    // countered = one chain baited apart; mastered = every chain AND every lock
    F.mastery.mastered = (F.chase.chains || 0) >= 3 && (F.chase.locks || 0) >= 3;
  }
  const L = statsCur();
  const result = F.mastery.mastered ? 'mastered' : F.mastery.countered ? 'countered' : 'clear';
  if (L) {
    L.finaleFormat = F.format;
    L.finaleBeatT = { ...F.beatClocks };
    L.finaleCounters = { ...F.mastery.counters };
    L.finaleMastery = result;
  }
  awardCrest(F.realm, result); // durable recognition, never power (real journeys only)
  bossLogFinaleComplete(F.realm); // AFT-013: the whole cast is met; coda presences take the win
}
// ---- THE GALE RELAY (AFT-020 Phase 2 — the first non-ladder format) ----
// Beat 0: the three Vows pass ONE storm core. Only the carrier takes real
// damage (it feeds the PASS METER — 3 × 0.14 BE); the other two turn hits
// aside and the wind holds a TRUE-AIM CORRIDOR over the carrier's lane —
// bolts (and the classic ball's calm air) fly straight inside it, drift
// outside it. Beat 1: the Sovereign descends with its own storm kit.
// Beat 2: the coda REWINDS the storm into blooms — a reward event.
function relayAliveVows() {
  const out = [];
  for (const b of G.bricks) if (b.relayVow && !b.dead && !b.crosser) out.push(b);
  return out;
}
function relayCarrierBrick() {
  const R = G.finale && G.finale.relay;
  if (!R) return null;
  const vows = relayAliveVows();
  return vows.find(v => v.subIdx === R.carrier) || vows[0] || null;
}
// the corridor: live during the relay beat only — {x, w, dir}
function relayLane() {
  const F = G.finale;
  if (!F || !F.relay || F.beat !== 0 || F.mastery.clear || G.state !== 'play') return null;
  const R = F.relay;
  if (R.laneX == null) R.laneX = W / 2;
  return { x: R.laneX, w: R.laneW, dir: (Math.floor(F.beatT / 6) % 2) ? 1 : -1 };
}
function relayVowHit(br, dmg, sx, sy, meta) {
  const F = G.finale, R = F.relay;
  br.flash = 1; // keeps the pierce i-frame honest
  if (br !== relayCarrierBrick()) {
    // BREAKER adapter (AFT-021 P5): the ball cannot CHOOSE its target the
    // way a gun can — a non-carrier ball hit is carried on the wind into the
    // pass at 40% credit instead of vanishing (the measured 10-minute relay).
    // Aiming rallies at the carrier is still the efficient line; the rule
    // itself is unchanged in the shooter modes.
    if (G.mode === 'classic') {
      const carried = dmg * 0.55;
      statsDmgOut(meta.source || 'other', carried);
      R.dealt += carried;
      F.meter.value = R.passes + Math.min(1, R.dealt / R.passHp);
      if ((R.deflectCD || 0) <= 0) {
        R.deflectCD = 0.8;
        addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12, 'CARRIED ON THE WIND', '#80d8ff', 11);
      }
      if (R.dealt >= R.passHp) relayCompletePass();
      return;
    }
    // turned by the wind — a readable "not the target" cue, throttled
    if ((R.deflectCD || 0) <= 0) {
      R.deflectCD = 0.8;
      const word = (F.profile && F.profile.relay && F.profile.relay.deflectWord) || 'DEFLECTED';
      addFloater(br.bx + G.fx, br.by + G.fy - br.h / 2 - 12, word, '#b0bec5', 11);
      ringFx(br.bx + G.fx, br.by + G.fy, '#b0bec5', 4, 40, 2, 0.3);
    }
    return;
  }
  statsDmgOut(meta.source || 'other', dmg); // carrier work is REAL work
  R.dealt += dmg;
  R.carrierHits = (R.carrierHits || 0) + 1;
  F.meter.value = R.passes + Math.min(1, R.dealt / R.passHp);
  burst(sx, sy, '#80d8ff', 6, 160, 0.35);
  if (R.dealt >= R.passHp) relayCompletePass();
}
function relayCompletePass() {
  const F = G.finale, R = F.relay;
  const from = relayCarrierBrick();
  R.passes++;
  const clean = !R.rotSincePass;
  if (clean) R.cleanPasses++;
  F.mastery.counters.cleanPasses = R.cleanPasses;
  R.dealt = 0; R.carryT = 0; R.rotSincePass = false;
  F.meter.value = R.passes;
  if (from) {
    addFloater(from.bx + G.fx, from.by + G.fy - from.h / 2 - 18,
      'PASS ' + Math.min(R.passes, R.need) + '/' + R.need + (clean ? ' · CLEAN!' : ''),
      clean ? '#ffd54f' : '#80d8ff', 15);
    ringFx(from.bx + G.fx, from.by + G.fy, '#80d8ff', 8, 120, 4, 0.5);
  }
  SFX.wall();
  if (R.passes >= R.need) {
    F.mastery.countered = R.cleanPasses >= 1; // the signature answer, done at least once
    relayDisperseVows();
    gauntletWake(); // the Sovereign descends into the STILL-RUNNING encounter
    return;
  }
  relayRotateCarrier();
}
function relayRotateCarrier() {
  const R = G.finale.relay;
  const vows = relayAliveVows();
  if (vows.length <= 1) return;
  const cur = relayCarrierBrick();
  const next = vows[(vows.indexOf(cur) + 1) % vows.length];
  R.carrier = next.subIdx;
  if (cur && next) {
    ringFx(cur.bx + G.fx, cur.by + G.fy, '#40c4ff', 6, 70, 3, 0.4);
    ringFx(next.bx + G.fx, next.by + G.fy, '#40c4ff', 10, 90, 4, 0.5);
    sparkle(next.bx + G.fx, next.by + G.fy, 6);
  }
}
function relayDisperseVows() {
  // the Vows flee as crossers — outside every formation/clear system
  for (const b of G.bricks) {
    if (!b.relayVow || b.dead) continue;
    b.subBoss = false; b.relayVow = false; b.bare = true;
    b.hp = b.maxHp = 1;
    b.crosser = { vx: (b.bx < W / 2 ? -1 : 1) * 300, bobPh: (b.subIdx || 0) * 2.1 };
  }
}
function relayBeginCoda(gen2) {
  const F = G.finale;
  const fp = F.profile;
  const mid = gen2.gauntlet && gen2.gauntlet.myth;
  F.coda = { t: 0, dur: 14, spawned: 0, blooms: 6 };
  F.codaHold = true;
  // AFT-026: the Sovereign's fall gets its OWN beat before anything new
  // takes the screen. The Hourseed's reveal used to open on the same breath
  // as the kill, so the finale's one real victory never landed — the owner
  // read the whole sequence as "cleared while the boss still had half
  // health" (the 50% LAST STAND flash was the last thing that registered).
  // Slow-mo + fireworks + a named fall card now; the reveal and the coda
  // card follow once the fall has been seen.
  const fallen = G.bricks.find(b => b.isBoss && b.dead);
  if (fallen && fallen.poke) {
    G.dramaticT = Math.max(G.dramaticT || 0, 0.9);
    const fx2 = fallen.bx + G.fx, fy2 = fallen.by + G.fy;
    burst(fx2, fy2, '#ffffff', 34, 380, 0.9);
    burst(fx2, fy2, TYPE_COLORS[fallen.poke.t] || '#80d8ff', 26, 300, 0.8);
    ringFx(fx2, fy2, '#ffffff', 10, Math.min(W, H) * 0.4, 5, 0.7);
    sparkle(fx2, fy2, 10, true);
    // the fall PREEMPTS whatever toast is up — a catch notice must never
    // outrank the finale's central kill (announce hygiene via the kinded
    // clear, per the AFT-004 contract)
    clearAnnouncements([]);
    setAnnounce('star', '#ffd54f', (fallen.poke.n || '').toUpperCase() + ' FALLS',
      'THE STORM BREAKS', 2.4, null, null, false, false, 'boss');
  }
  // AFT-021 P5: the coda is a REWARD LAP — any ordinary leftovers stand
  // down with the storm (a classic wall fragment once marched off-screen
  // and held the finale hostage for ten minutes)
  for (const b of G.bricks) {
    if (b.dead || b.isBoss || b.subBoss || b.crosser || b.friendly || b.barrier) continue;
    if (G.mode === 'classic') { shatterBrick(b, b.bx + G.fx, b.by + G.fy, bareMon(b)); b.dead = true; }
    else if (b.flight || b.dive || b.bare) {
      b.flight = null; b.dive = null; b.bare = true;
      b.crosser = { vx: ((b.bx + G.fx) < W / 2 ? -1 : 1) * Math.max(150, W * 0.2), bobPh: Math.random() * 6 };
    }
  }
  if (mid) {
    // the Hourseed drifts serenely across the healed sky — present, never hostile
    const vw2 = Math.min(120, W * 0.16);
    const verd = {
      bx: -vw2, by: Math.max(140, H * 0.24), hx: -vw2, hy: Math.max(140, H * 0.24),
      row: -3, col: 0, w: vw2, h: vw2 * 0.9, hp: 1, maxHp: 1,
      bare: true, poke: { id: mid[0], t: mid[1], n: SKIN.names[mid[0]] },
      crosser: { vx: Math.max(46, W / 13), bobPh: 0 }, flash: 0, wobble: 0,
    };
    G.bricks.push(verd);
    getSprite(mid[0]);
    // her portrait deserves the scene — but only AFTER the fall has read
    // (AFT-026); updateRelayCoda opens it at the 1.5s mark
    F.coda.revealActor = verd;
  }
  F.meter = { value: 0, max: F.coda.blooms, label: (fp && fp.relay && fp.relay.bloomName) || 'BLOOM' };
}
function updateRelayCoda(dt) {
  const F = G.finale, C = F.coda;
  if (!C) return;
  C.t += dt;
  // AFT-026: the Hourseed's reveal + the coda card wait out the fall beat
  if (!C.opened && C.t >= 1.5) {
    C.opened = true;
    if (C.revealActor) { beginBossReveal('mythic', [C.revealActor]); C.revealActor = null; }
    const fp = F.profile;
    const label = (fp && fp.beats[2] && fp.beats[2].label) || 'THE REWIND';
    const tip = (fp && fp.beats[2] && fp.beats[2].tip) || 'GATHER THE BLOOMS';
    setAnnounce('leaf', '#b9f6ca', label, tip, 3.4, null, null, false, true, 'boss');
  }
  const due = Math.min(C.blooms, Math.floor(C.t / (C.dur / C.blooms)) + 1);
  while (C.spawned < due) {
    C.spawned++;
    const margin = Math.max(60, W * 0.14);
    G.powerups.push({
      x: margin + gameRand() * (W - margin * 2), y: -18, vy: 66,
      p: { key: 'bloom', name: (F.profile && F.profile.relay && F.profile.relay.bloomName) || 'BLOOM' },
      rot: 0, hint: C.spawned === 1,
    });
  }
  if (C.t >= C.dur && C.spawned >= C.blooms) F.codaHold = false; // falling pickups still hold the clear
}
// ---- THE SERAPH RAID (AFT-020 Phase 2 — the simultaneous format) ----
// No rounds: the Sovereign, the captains, and the bound mythic all matter
// from the first second. Each crown segment ASSEMBLES on a visible clock
// (teach: segment 1 is slow and announced); damaging its owner captain
// fills the BREAK meter (full credit; other captains 35%). A broken
// segment leaves temporary cover; a completed one fires ONE telegraphed
// lane punish and moves on; a dead owner fizzles its segment. Freeing the
// bound mythic tears the current segment open — and turns it loose. When
// all three resolve, the weapon fails: a 6s coordinated window (×1.35),
// then a plain fight to the finish.
function raidState() { return (G.finale && G.finale.format === 'raid' && G.finale.raid) || null; }
function raidCaptainHit(br, dmg) {
  const F = G.finale, RD = F.raid;
  const S = RD.segments[RD.seg];
  if (!S || S.state !== 'assembling' || RD.window) return;
  const credit = dmg * (br.subIdx === S.owner ? 1 : 0.35);
  S.broken += credit;
  F.meter.value = Math.min(1, S.broken / RD.segNeed);
  if (S.broken >= RD.segNeed) raidResolveSegment('broken');
}
function raidResolveSegment(how) {
  const F = G.finale, RD = F.raid;
  const S = RD.segments[RD.seg];
  if (!S || S.state !== 'assembling') return;
  S.state = how;
  const word = (F.profile && F.profile.raid && F.profile.raid.segmentWord) || 'SEGMENT';
  if (how === 'broken' || how === 'torn') {
    if (how === 'broken') F.mastery.counters.segmentsBroken = (F.mastery.counters.segmentsBroken || 0) + 1;
    setCombatNotice(word + ' ' + (RD.seg + 1) + (how === 'torn' ? ' TORN OPEN!' : ' SHATTERED!'), '#80d8ff', 1.6);
    const seraph = G.bricks.find(b => b.raidSeraph && !b.dead);
    if (seraph) {
      burst(seraph.bx + G.fx, seraph.by + G.fy - seraph.h * 0.7, '#80d8ff', 26, 320, 0.6);
      ringFx(seraph.bx + G.fx, seraph.by + G.fy, '#80d8ff', 8, 160, 4, 0.5);
    }
    // the shattered piece falls as temporary cover (shooter modes — it
    // intercepts enemy fire like any barrier; classic has no fire to stop)
    if (how === 'broken' && G.mode !== 'classic') {
      G.bricks.push({
        bx: W / 2 + (RD.seg - 1) * Math.min(140, W * 0.18), by: H * 0.5,
        hx: W / 2 + (RD.seg - 1) * Math.min(140, W * 0.18), hy: H * 0.5,
        row: -5, col: RD.seg, w: 54, h: 22, hp: 3, maxHp: 3,
        bare: true, barrier: true, raidCover: true,
        poke: { id: 0, t: 'steel', n: word },
        flash: 0, wobble: RD.seg * 1.7,
      });
    }
    SFX.wall();
  } else if (how === 'fired') {
    setCombatNotice(word + ' ' + (RD.seg + 1) + ' DISCHARGES!', '#ff8a80', 1.6);
  } else if (how === 'fizzled') {
    setCombatNotice(word + ' ' + (RD.seg + 1) + ' — ITS CAPTAIN IS DOWN', '#b0bec5', 1.6);
  }
  RD.seg++;
  if (RD.seg === 1 && F.beat === 0) startFinaleBeat(1);
  // AFT-023 KNOCKOUT CHECKPOINT (raid flavor): each resolved segment is the
  // raid's "round boundary" — a knockout resumes at this segment with the
  // Seraph's damage kept, instead of replaying the whole assembly.
  if (stageIdx(G.level) === 2) {
    const seraph = G.bricks.find(b => b.raidSeraph && !b.dead);
    const sameCk = G.finaleCkpt && G.finaleCkpt.lvl === G.level;
    G.finaleCkpt = {
      lvl: G.level, beat: F.beat, kos: sameCk ? G.finaleCkpt.kos || 0 : 0,
      raid: {
        seg: RD.seg, states: RD.segments.map(s => s.state),
        frac: seraph ? Math.max(0.05, seraph.hp / seraph.maxHp) : 1,
      },
    };
  }
  if (RD.seg >= RD.segments.length) { raidWeaponFails(); return; }
  const next = RD.segments[RD.seg];
  next.state = 'assembling'; next.t = 0;
  F.meter.value = 0;
}
// AFT-023: rebuild-then-fast-forward for a knocked-out raid — segment states
// are restored WITHOUT side effects (no mastery credit, no cover debris, no
// beat resonance), the current segment re-assembles from zero, and the
// Seraph carries the damage it had when the segment opened.
function resumeRaidCheckpoint(rk) {
  const F = G.finale, RD = F && F.raid;
  if (!F || !RD || !rk) return;
  const n = Math.min(rk.seg || 0, RD.segments.length);
  for (let i = 0; i < n; i++) RD.segments[i].state = (rk.states && rk.states[i]) || 'fired';
  RD.seg = n;
  if (n >= 1 && F.beat === 0) startFinaleBeat(1);
  const seraph = G.bricks.find(b => b.raidSeraph && !b.dead);
  if (seraph && rk.frac != null) seraph.hp = Math.max(1, Math.round(seraph.maxHp * Math.min(1, rk.frac)));
  if (n >= RD.segments.length) { raidWeaponFails(); return; }
  const cur = RD.segments[RD.seg];
  cur.state = 'assembling'; cur.t = 0;
  if (F.meter) F.meter.value = 0;
}
function raidSegmentFires(S) {
  // ONE heavy telegraphed lane punish through the shared lane primitive —
  // never in classic (the calm contract routes it through spawnEnemyShot,
  // but a lane strike is authored danger, so it simply doesn't fire there)
  if (G.mode === 'classic') return;
  const px = Math.max(60, Math.min(W - 60, G.paddle.x));
  G.columnStrikes.push({ x: px, w: 96, warn: 1.6, strike: 0.5, color: '#ff8a80' });
  SFX.enrage();
}
function raidFreeBound() {
  const F = G.finale, RD = F.raid;
  if (RD.freed) return;
  RD.freed = true;
  F.mastery.counters.freed = 1;
  const bnd = G.bricks.find(b => b.raidBound && !b.dead);
  const word = (F.profile && F.profile.raid && F.profile.raid.freeWord) || 'UNBOUND!';
  setAnnounce('alert', '#b9f6ca', word, null, 2.6);
  if (bnd) {
    bnd.raidFreed = true;
    burst(bnd.bx + G.fx, bnd.by + G.fy, '#b9f6ca', 30, 300, 0.7);
    ringFx(bnd.bx + G.fx, bnd.by + G.fy, '#b9f6ca', 8, 140, 4, 0.6);
    if (G.mode === 'classic') {
      // calm contract: she tears the crown and leaves — never a threat
      bnd.crosser = { vx: (bnd.bx < W / 2 ? -1 : 1) * 280, bobPh: 0 };
    }
  }
  const S = RD.segments[RD.seg];
  if (S && S.state === 'assembling') raidResolveSegment('torn');
  SFX.roar();
}
function raidDisperse() {
  // the Sovereign has fallen — the arena empties. Surviving captains stand
  // down and flee with the freed (or still-bound) mythic; nothing optional
  // may hold the wave hostage, and there is NO cleanup round.
  const RD = G.finale && G.finale.raid;
  if (!RD || RD.dispersed) return;
  RD.dispersed = true;
  for (const b of G.bricks) {
    if (b.dead) continue;
    if (b.raidVine) { b.dead = true; continue; }
    if (b.raidBound || b.raidCaptain) {
      b.subBoss = false; b.raidCaptain = false;
      if (!b.crosser) b.crosser = { vx: (b.bx < W / 2 ? -1 : 1) * 280, bobPh: (b.subIdx || 0) * 1.7 };
    }
  }
}
function updateRaid(dt) {
  const F = G.finale, RD = F.raid;
  if (RD.shieldCD > 0) RD.shieldCD -= dt;
  if (RD.boundCD > 0) RD.boundCD -= dt;
  const seraph = G.bricks.find(b => b.raidSeraph);
  if (!seraph || seraph.dead) { raidDisperse(); return; }
  if (RD.window) { RD.windowT = Math.max(0, RD.windowT - dt); return; }
  const S = RD.segments[RD.seg];
  if (!S) return;
  const owner = G.bricks.find(b => b.raidCaptain && !b.dead && b.subIdx === S.owner);
  if (!owner) { raidResolveSegment('fizzled'); return; }
  if (S.state === 'assembling') {
    S.t += dt;
    if (S.t >= RD.assembleDur * spiralTellMul()) {
      raidSegmentFires(S);
      raidResolveSegment('fired');
    }
  }
}
function raidWeaponFails() {
  const F = G.finale, RD = F.raid;
  if (RD.window) return;
  RD.window = true; RD.windowT = 6;
  startFinaleBeat(2);
  F.meter = null; // beat 2 is a plain fight — the HUD dock owns the read
  const tip = (F.profile && F.profile.beats[2] && F.profile.beats[2].tip) || 'STRIKE NOW';
  const label = (F.profile && F.profile.beats[2] && F.profile.beats[2].label) || 'THE WEAPON FAILS';
  setAnnounce('alert', '#ffd54f', label, tip, 3, null, null, false, true, 'boss');
  // the recovery contract between beats: clear hostile lanes + vent heat
  for (const s of G.enemyShots) if (!s.boss) s.dead = true;
  G.columnStrikes.length = 0;
  G.heat = Math.max(0, G.heat - 0.5);
  G.shake = 10; SFX.mega();
}
function updateFinaleDirector(dt) {
  const F = G.finale;
  if (!F || G.state !== 'play' || G.reveal) return;
  if (F.format === 'raid' && F.raid) updateRaid(dt);
  if (F.format === 'siege' && F.siege) updateSiege(dt);
  if (F.format === 'hourglass' && F.hourglass) updateHourglass(dt);
  if (F.format === 'hunt' && F.hunt) updateHunt(dt);
  if (F.format === 'rite' && F.rite) updateRite(dt);
  if (F.format === 'chase' && F.chase) {
    if (F.chase.sealCD > 0) F.chase.sealCD -= dt;
    updateChase(dt);
  }
  if (F.format === 'circuit' && F.circuit) {
    const C = F.circuit;
    if (C.termCD > 0) C.termCD -= dt;
    // the duel meter reads the chosen Paladin's remaining fight
    if (F.beat === 0 && C.chosen != null && F.meter) {
      const duel = G.bricks.find(b => b.paladinDuel && !b.dead);
      if (duel) F.meter.value = 1 - duel.hp / duel.maxHp;
    }
    updateCircuit(dt);
  }
  if (F.format === 'ladder' && F.memory) updateLadderMemory(dt);
  if (F.format === 'relay' && F.relay) {
    const R = F.relay;
    if (R.deflectCD > 0) R.deflectCD -= dt;
    if (F.beat === 0) {
      const car = relayCarrierBrick();
      if (car) {
        // the corridor eases onto the carrier's live lane
        if (R.laneX == null) R.laneX = W / 2;
        R.laneX += ((car.bx + G.fx) - R.laneX) * Math.min(1, dt * 2.2);
        R.carryT += dt;
        if (R.carryT >= R.carryDur * spiralTellMul()) { // the core moves on — unfinished work carries over
          R.carryT = 0; R.rotSincePass = true;
          relayRotateCarrier();
        }
      }
    }
    if (F.beat === 2) updateRelayCoda(dt);
  }
}
// ---- THE FIRST COVENANT's authored rules (AFT-020 Phase 4, realm 1) ----
// The TRIUNE WARD: the Heralds are one mechanism — each fallen Herald
// permanently weakens the survivors' guard. VELMORA REMEMBERS: blink steps
// record the player's position and echo back as delayed lane strikes;
// denying two of the Sovereign's focus ANCHORS breaks the memory open.
function wardGuardMul() {
  const F = G.finale;
  if (!F || !F.ward) return 0.55; // the classic sentinel guard everywhere else
  return [0.55, 0.75, 0.9][Math.min(2, F.ward.fallen)] || 0.9;
}
function finaleAnchorDenied() {
  const F = G.finale;
  if (!F || !F.ward || F.beat !== 1) return;
  F.ward.anchorsDown = (F.ward.anchorsDown || 0) + 1;
  if (F.ward.anchorsDown < 2) return;
  F.ward.anchorsDown = 0;
  const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic && !b.secretBoss);
  if (!boss) return;
  boss.staggerT = Math.max(boss.staggerT || 0, 1.8);
  F.mastery.counters.memoryBreaks = (F.mastery.counters.memoryBreaks || 0) + 1;
  F.mastery.countered = true;
  setCombatNotice('THE MEMORY BREAKS — STRIKE!', '#80d8ff', 1.8);
  ringFx(boss.bx + G.fx, boss.by + G.fy, '#80d8ff', 8, 130, 4, 0.5);
  SFX.wall();
}
function updateLadderMemory(dt) {
  const F = G.finale;
  if (!F || !F.memory || !F.memory.length) return;
  for (let i = F.memory.length - 1; i >= 0; i--) {
    const m = F.memory[i];
    m.t += dt;
    if (m.t < 1.4) continue;
    F.memory.splice(i, 1);
    if (m.taught || G.mode === 'classic') {
      // the harmless demonstration (and classic's whole calm treatment):
      // a ghost ring where the memory would have struck
      ringFx(m.x, G.mode === 'junkie' ? shipY() : PADDLE_Y() - 40, '#ec407a', 6, 64, 3, 0.4);
      continue;
    }
    G.columnStrikes.push({ x: m.x, w: 74, warn: 1.2, strike: 0.45, color: '#ec407a', echo: true });
  }
}
// ---- THE FIRST FUSION (AFT-020 Phase 6, realm 9) ----
function chaseState() { return (G.finale && G.finale.format === 'chase' && G.finale.chase) || null; }
function chaseWord(k, fallback) {
  const F = G.finale;
  return (F && F.profile && F.profile.chase && F.profile.chase[k]) || fallback;
}
function chaseChooseRoute(br) {
  const F = G.finale, C = F.chase;
  C.chosen = br.subIdx || 0;
  br.vesselRoute = true;
  // AFT-021 P5: the walled modes shoot the RUNNING vessel from the floor —
  // their hit windows are a fraction of the flying pilot's, so the road is
  // proportionally shorter (measured: a 580s blaster route stall)
  const routeMul = G.mode === 'junkie' ? 0.3 : G.mode === 'blaster' ? 0.10 : 0.26;
  br.hp = br.maxHp = Math.max(3, Math.round((G.gauntlet ? G.gauntlet.legendHp : 20) * routeMul));
  F.meter = { value: 0, max: 1, label: (br.poke.n || 'THE ROUTE').toUpperCase() };
  for (const b of G.bricks) {
    if (!b.vessel || b === br || b.dead) continue;
    b.subBoss = false; b.vesselSealed = true;
    b.hp = b.maxHp = 999;
    b.openT = 0;
  }
  setCombatNotice(chaseWord('routeWord', 'YOUR ROAD OPENS') + ' · '
    + chaseWord('sealWord', 'THE OTHERS SEAL'), '#ffcf5e', 2.4);
  ringFx(br.bx + G.fx, br.by + G.fy, '#ffcf5e', 8, 120, 4, 0.5);
  SFX.roar();
}
function chaseBeginRush(boss) {
  const F = G.finale, C = F.chase;
  C.rush = {
    t: 0, warn: 1.4 * spiralTellMul(), run: 0.8, fired: false,
    y: G.mode === 'junkie' ? shipY() : PADDLE_Y() - 60,
    dir: boss.bx + G.fx < W / 2 ? 1 : -1, hit: false,
  };
  setCombatNotice('THE CHARGE COMES — MOVE!', '#ff8a80', 1.2);
  SFX.enrage();
}
function chaseResolveRush(boss) {
  const F = G.finale, C = F.chase, R = C.rush;
  C.rush = null;
  if (R.hit) return; // a landed charge shatters nothing
  if (F.beat === 1) {
    C.locks = Math.min(3, C.locks + 1);
    F.mastery.counters.locks = C.locks;
    setCombatNotice(chaseWord('lockWord', 'A LOCK SHATTERS') + ' — ' + C.locks + '/3', '#ffcf5e', 1.8);
    G.shake = 8;
    if (C.locks >= 3) chaseLink(boss);
    return;
  }
  // the CLIMAX: a missed charge that passed OVER the puppeteer breaks a chain
  const mar = G.bricks.find(b => b.chaseLinked && b.mythic && !b.dead);
  if (mar && Math.abs((mar.by + G.fy) - R.y) < 90) {
    C.chains = Math.min(3, C.chains + 1);
    F.mastery.counters.chains = C.chains;
    F.mastery.countered = true;
    const jolt = b2 => {
      if (!b2 || b2.dead) return;
      damageBrick(b2, Math.max(1, b2.maxHp * 0.08), b2.bx + G.fx, b2.by + G.fy, null,
        { source: 'other', noMega: true });
      ringFx(b2.bx + G.fx, b2.by + G.fy, '#ffcf5e', 8, 130, 4, 0.55);
    };
    jolt(boss); jolt(mar);
    setCombatNotice(chaseWord('chainWord', 'A CHAIN BREAKS') + ' — ' + C.chains + '/3', '#9CFF57', 1.8);
    if (C.chains >= 3 && !C.exposed) {
      C.exposed = true;
      for (const b2 of G.bricks) if (b2.chaseLinked && !b2.dead) b2.prismMark = true; // the exposure window
      setAnnounce('alert', '#ffcf5e', chaseWord('exposedWord', 'THE PAIR IS EXPOSED'), null, 2.6);
      SFX.mega();
    }
  }
}
function chaseLink(boss) {
  const F = G.finale, C = F.chase;
  if (C.linked) return;
  C.linked = true;
  if (G.gauntlet) G.gauntlet.phase = 2;
  startFinaleBeat(2);
  const gen2 = genFor(G.level);
  const mid = gen2.gauntlet && gen2.gauntlet.myth;
  if (boss) boss.chaseLinked = true;
  if (mid) {
    const mw = Math.min(140, Math.max(92, W * 0.15)) * bossScale();
    const mar = {
      bx: W * 0.3, by: Math.max(170, H * 0.3), hx: W * 0.3, hy: Math.max(170, H * 0.3),
      row: -1, col: 1, w: mw, h: mw * 0.92,
      hp: Math.max(6, Math.round(G.gauntlet.legendHp * 0.45)),
      maxHp: Math.max(6, Math.round(G.gauntlet.legendHp * 0.45)),
      phase: 1, phaseCount: 1, isBoss: true, mythic: true, chaseLinked: true,
      poke: { id: mid[0], t: mid[1], n: SKIN.names[mid[0]] },
      flash: 0, wobble: 1.8,
      abilityCD: (SKIN.mythicAbilities[mid[0]]?.cd || 5) * 0.9,
    };
    G.bricks.push(mar);
    getSprite(mid[0]);
    beginBossReveal('mythic', [mar]);
  }
  // the puppets drop with their strings cut — the stage belongs to the pair
  for (const b of G.bricks) {
    if (b.vesselSealed && !b.dead) {
      b.vesselSealed = false;
      b.crosser = { vx: (b.bx < W / 2 ? -1 : 1) * 300, bobPh: (b.subIdx || 0) * 1.7 };
    }
  }
  setAnnounce('alert', '#ffcf5e',
    (F.profile && F.profile.beats[2] && F.profile.beats[2].label) || 'THE CHAINED CROWN',
    (F.profile && F.profile.beats[2] && F.profile.beats[2].tip) || '', 3,
    null, null, false, true, 'boss');
}
function updateChase(dt) {
  // AFT-021 P5: the WALLED modes cannot chase — if the floor turret/paddle
  // has not run the road down in 40s, the road YIELDS (the no-hostage rule;
  // the beat advances with no mastery credit). The flying pilot keeps the
  // full pursuit — but AFT-022 gives even the pilot a LONG fuse: a healthy
  // pursuit ends in 20–60s, and one measured seed held the road for 7+
  // minutes (the route vessel's pattern parked it in a barely-hittable
  // groove). Positional beats may never hold the stage hostage in ANY mode;
  // at 120s the road yields with no mastery credit, exactly like the walled
  // rule — pathology relief, never part of ordinary pursuit pacing.
  {
    const F0 = G.finale, C0 = F0 && F0.chase;
    if (C0 && F0.beat === 0 && C0.chosen != null && F0.beatT > (G.mode !== 'junkie' ? 40 : 120)) {
      const duel = G.bricks.find(b => b.vesselRoute && !b.dead);
      if (duel) {
        setCombatNotice(chaseWord('routeWord', 'THE ROAD YIELDS'), '#ffcf5e', 2);
        duel.hp = 0.5;
        damageBrick(duel, 2, duel.bx + G.fx, duel.by + G.fy, null, { source: 'other', noMega: true });
      }
    }
  }
  const F = G.finale, C = F.chase;
  if (F.beat === 0 && C.chosen != null && F.meter) {
    const duel = G.bricks.find(b => b.vesselRoute && !b.dead);
    if (duel) F.meter.value = 1 - duel.hp / duel.maxHp;
  }
  if (F.beat !== 1 && F.beat !== 2) return;
  if (F.meter) F.meter = null;
  const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic);
  if (!boss) return;
  // the sealed Vessels dance as MARIONETTES through the pursuit — a slow
  // puppet bob on invisible strings (their volleys stay in the fire pool)
  for (const b of G.bricks) {
    if (b.dead || !b.vesselSealed) continue;
    b.by = b.hy + Math.sin(G.time * 1.3 + (b.subIdx || 0) * 2) * 22;
    b.bx = b.hx + Math.sin(G.time * 0.8 + (b.subIdx || 0)) * 30;
  }
  // THE CHARGE: a warned horizontal rush through the vessel's own band —
  // classic keeps its calm (the rush passes high, a pacing beat only)
  if (C.rush) {
    const R = C.rush;
    R.t += dt;
    if (!R.fired && R.t >= R.warn) {
      R.fired = true;
      R.x = R.dir > 0 ? -60 : W + 60;
    }
    if (R.fired) {
      R.x += R.dir * (W + 120) / R.run * dt;
      if (G.mode !== 'classic' && !R.hit && G.invuln <= 0
        && Math.abs(R.x - G.paddle.x) < 46 && Math.abs(R.y - shipY()) < 40) {
        R.hit = true;
        if (!absorbHit(G.paddle.x, shipY())) {
          G.invuln = 2;
          loseLife('THE CHARGE');
        }
      }
      if ((R.dir > 0 && R.x > W + 80) || (R.dir < 0 && R.x < -80)) chaseResolveRush(boss);
    }
    return;
  }
  C.rushCD -= dt;
  if (C.rushCD <= 0) {
    C.rushCD = F.beat === 2 ? 8 : 9;
    chaseBeginRush(boss);
  }
}
// ---- THE ECLIPSE RITE (AFT-020 Phase 6, realm 7) ----
function riteState() { return (G.finale && G.finale.format === 'rite' && G.finale.rite) || null; }
function riteWord(k, fallback) {
  const F = G.finale;
  return (F && F.profile && F.profile.rite && F.profile.rite[k]) || fallback;
}
function riteMark(br) {
  const F = G.finale, R = F.rite;
  R.marks++;
  F.mastery.counters.marks = R.marks;
  if (F.meter) F.meter.value = R.marks;
  br.subBoss = false; br.totem = false;
  br.crosser = { vx: (br.bx < W / 2 ? -1 : 1) * 300, bobPh: (br.subIdx || 0) * 1.9 };
  setCombatNotice(riteWord('markWord', 'A MARK IS YOURS') + ' — ' + R.marks + '/3', '#5affc3', 2);
  ringFx(br.bx + G.fx, br.by + G.fy, '#5affc3', 8, 120, 4, 0.55);
  sparkle(br.bx + G.fx, br.by + G.fy, 10, true);
  SFX.mega();
}
function riteUmbrixSteal() {
  const F = G.finale, R = F.rite;
  const gen2 = genFor(G.level);
  const mid = gen2.gauntlet && gen2.gauntlet.myth;
  if (!mid || R.reclaimed) return;
  const amt = Math.min(G.mega, 0.25);
  if (amt < 0.1) return; // nothing worth drinking
  G.mega -= amt;
  R.stolen += amt;
  if (F.beat === 1) startFinaleBeat(2);
  let u = G.bricks.find(b => b.umbrix && !b.dead);
  if (!u) {
    const uw = Math.min(84, W * 0.12);
    u = {
      bx: W * 0.5, by: Math.max(160, H * 0.28), hx: W * 0.5, hy: Math.max(160, H * 0.28),
      row: -7, col: 0, w: uw, h: uw * 0.95, hp: 999, maxHp: 999,
      bare: true, umbrix: true, poke: { id: mid[0], t: mid[1], n: SKIN.names[mid[0]] },
      flash: 0, wobble: 0.9,
    };
    G.bricks.push(u);
    getSprite(mid[0]);
  }
  setCombatNotice(riteWord('stealWord', 'IT DRINKS YOUR POWER'), '#b388ff', 2.2);
  burst(G.paddle.x, shipY(), '#b388ff', 24, 300, 0.6);
  SFX.hit(0);
}
function riteReclaim() {
  const F = G.finale, R = F.rite;
  R.reclaimed = true;
  F.mastery.counters.reclaimed = 1;
  F.mastery.countered = true;
  gainMega(R.stolen, 'reclaim');
  R.stolen = 0;
  const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic);
  if (boss) {
    damageBrick(boss, Math.max(1, boss.maxHp * 0.08), boss.bx + G.fx, boss.by + G.fy, null,
      { source: 'other', noMega: true });
    ringFx(boss.bx + G.fx, boss.by + G.fy, '#5affc3', 10, 170, 5, 0.65);
  }
  const u = G.bricks.find(b => b.umbrix && !b.dead);
  if (u) { u.umbrix = false; u.crosser = { vx: (u.bx < W / 2 ? -1 : 1) * 340, bobPh: 0 }; }
  setAnnounce('star', '#5affc3', riteWord('reclaimWord', 'YOUR POWER RETURNS'), null, 2.8);
  SFX.mega();
}
function updateRite(dt) {
  const F = G.finale, R = F.rite;
  if (R.failCD > 0) R.failCD -= dt;
  if (R.tagCD > 0) R.tagCD -= dt;
  if (F.beat === 0) {
    if ((R.activeRite || 0) < 3 && F.beatT >= R.armAt) {
      const active = G.bricks.find(b => !b.dead && b.totem && b.riteOrder === R.activeRite);
      // A burst can remove a sleeping totem before its turn. Advance past
      // an empty slot without awarding a mark or postponing the next rite.
      if (!active) R.activeRite=(R.activeRite||0)+1;
      else if (!active.riteArmed) {
        active.riteArmed = true;
        R.activeRite++;
        R.armAt += R.interlude;
        setCombatNotice('RITE ' + ((active.riteOrder || 0) + 1) + '/3 AWAKENS · '
          + String(active.riteKind || '').toUpperCase(), '#5affc3', 2.1);
        ringFx(active.bx + G.fx, active.by + G.fy, '#5affc3', 8, 110, 4, 0.5);
        SFX.power();
      }
    }
    // the growing roots: closing resets that rite's progress, loudly
    for (const b of G.bricks) {
      if (b.dead || !b.totem || !b.riteArmed || b.riteKind !== 'root') continue;
      b.riteRoot += dt / 9;
      if (b.riteRoot >= 1) {
        b.riteRoot = 0;
        if (b.riteHits > 0) {
          b.riteHits = 0;
          setCombatNotice(riteWord('failWord', 'THE RITE RESISTS'), '#b0bec5', 1.4);
        }
      }
    }
    return;
  }
  const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic);
  if (!boss || boss.dead) {
    // the moon has set — the saboteur keeps nothing and holds nothing
    const u = G.bricks.find(b => b.umbrix && !b.dead);
    if (u) { u.umbrix = false; u.crosser = { vx: (u.bx < W / 2 ? -1 : 1) * 340, bobPh: 0 }; }
    return;
  }
  // the MOON STATE: bright and dark crescents trade rule on a slow clock
  R.moonT += dt;
  if (R.moonT >= R.moonEvery * spiralTellMul()) {
    R.moonT = 0;
    R.moon = R.moon === 'bright' ? 'dark' : 'bright';
    setCombatNotice(R.moon === 'bright'
      ? riteWord('brightWord', 'THE BRIGHT CRESCENT RULES')
      : riteWord('darkWord', 'THE DARK CRESCENT RULES'),
    R.moon === 'bright' ? '#ffe082' : '#b388ff', 1.6);
  }
  // the umbrix patrol weaves while it holds your power
  const u = G.bricks.find(b => b.umbrix && !b.dead);
  if (u) {
    u.bx = W / 2 + Math.sin(G.time * 0.9) * W * 0.3;
    u.by = Math.max(150, H * 0.26) + Math.sin(G.time * 1.7) * 30;
    u.hx = u.bx; u.hy = u.by;
  }
  // crescent GATES: the active moon's set fires — bright is two WIDE slow
  // lanes, dark is three NARROW quick ones (shape, never color alone), and
  // every totem MARK keeps one lane dark (the safe stars)
  if (G.mode !== 'classic') {
    R.gateCD -= dt;
    if (R.gateCD <= 0) {
      R.gateCD = R.moon === 'bright' ? 8 : 6;
      const lanes = R.moon === 'bright' ? [0.3, 0.7] : [0.22, 0.5, 0.78];
      const wCol = R.moon === 'bright' ? 110 : 62;
      const warn = R.moon === 'bright' ? 1.5 : 1.1;
      const fireN = Math.max(1, lanes.length - R.marks);
      for (let i = 0; i < fireN; i++) {
        G.columnStrikes.push({ x: W * lanes[i], w: wCol, warn: warn + i * 0.2, strike: 0.4,
          color: R.moon === 'bright' ? '#ffe082' : '#b388ff' });
      }
    }
    // the FULL ECLIPSE: the saboteur drinks on its own slow clock
    R.stealCD -= dt;
    if (R.stealCD <= 0) {
      R.stealCD = 20;
      if (G.megaT <= 0 && !R.reclaimed) riteUmbrixSteal();
    }
  }
}
// ---- THE FALSE FOUNDATION (AFT-020 Phase 5, realm 6) ----
function huntState() { return (G.finale && G.finale.format === 'hunt' && G.finale.hunt) || null; }
function huntWord(k, fallback) {
  const F = G.finale;
  return (F && F.profile && F.profile.hunt && F.profile.hunt[k]) || fallback;
}
function huntSerpentFlees() {
  const F = G.finale, HT = F.hunt;
  for (const b of G.bricks) {
    if (b.dead) continue;
    if (b.serpent && b.subBoss) {
      // the hunt ends with the Serpent UNBEATEN — it slips away as a
      // crosser and the round controller wakes the shadow
      b.subBoss = false; b.serpent = false;
      b.crosser = { vx: (b.bx < W / 2 ? -1 : 1) * 340, bobPh: 0 };
    }
    if (b.glassCell && !b.dead) { b.dead = true; shatterBrick(b, b.bx + G.fx, b.by + G.fy, true); }
  }
  HT.fled = true;
  setCombatNotice(huntWord('fleeWord', 'THE SERPENT FLEES'), '#ff9ecb', 2.2);
  SFX.roar();
}
function huntFreeMythic() {
  const F = G.finale, HT = F.hunt;
  if (HT.freed) return;
  HT.freed = true;
  F.mastery.counters.freed = 1;
  F.mastery.countered = true;
  const gen2 = genFor(G.level);
  const mid = gen2.gauntlet && gen2.gauntlet.myth;
  if (mid) {
    const vw2 = Math.min(100, W * 0.14);
    G.bricks.push({
      bx: W * 0.85, by: Math.max(160, H * 0.26), hx: W * 0.85, hy: Math.max(160, H * 0.26),
      row: -3, col: 0, w: vw2, h: vw2 * 0.9, hp: 1, maxHp: 1,
      bare: true, poke: { id: mid[0], t: mid[1], n: SKIN.names[mid[0]] },
      crosser: { vx: -Math.max(30, W / 22), bobPh: 0 }, flash: 0, wobble: 0,
    });
    getSprite(mid[0]);
  }
  const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic);
  if (boss) {
    boss.prismMark = true; // her prism holds the final window open
    ringFx(boss.bx + G.fx, boss.by + G.fy, '#ff9ecb', 10, 170, 5, 0.65);
  }
  setAnnounce('star', '#ff9ecb', huntWord('freeWord', 'THE PRISONER IS FREE'), null, 3, null, null, false, true, 'boss');
  sparkle(W * 0.85, Math.max(160, H * 0.26), 12, true);
  SFX.mega();
}
function updateHunt(dt) {
  const F = G.finale, HT = F.hunt;
  if (F.meter && F.beat === 0) F.meter.value = HT.realBroken;
  if (F.beat !== 1 && F.beat !== 2) return;
  if (F.meter) F.meter = null; // the shadow beats read from the HUD dock
  const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic);
  if (!boss) return;
  // deep in the shadow fight the prison APPEARS — the rescue beat
  if (!HT.prison && bossLastStand(boss)) {
    HT.prison = true;
    startFinaleBeat(2);
    G.bricks.push({
      bx: W * 0.85, by: Math.max(170, H * 0.3), hx: W * 0.85, hy: Math.max(170, H * 0.3),
      row: -6, col: 9, w: 40, h: 52, hp: 3, maxHp: 3,
      bare: true, barrier: true, lucPrison: true,
      poke: { id: 0, t: 'fairy', n: 'THE PRISON' },
      flash: 0, wobble: 0.7,
    });
    setCombatNotice((F.profile && F.profile.beats[2] && F.profile.beats[2].tip) || 'SHATTER THE PRISON', '#ff9ecb', 2.4);
  }
  // WING-SHAPED SHADOW SECTORS: cast toward the player, closing on a clock.
  // Caught at the close: Surge drains and the shadow FEEDS (clamped at the
  // phase's entry line — progress is never stolen back). Freed = no more.
  if (G.mode === 'classic' || HT.freed) return;
  if (HT.sector) {
    const S = HT.sector;
    S.t += dt;
    if (S.t >= S.dur) {
      HT.sector = null;
      const px = G.paddle.x, py = shipY();
      const ang = Math.atan2(py - S.cy, px - S.cx);
      const d2 = Math.hypot(px - S.cx, py - S.cy);
      let dd = ang - S.ang;
      while (dd > Math.PI) dd -= Math.PI * 2;
      while (dd < -Math.PI) dd += Math.PI * 2;
      if (Math.abs(dd) < S.spread && d2 <= S.rad + 30) {
        HT.sectorHits++;
        F.mastery.counters.sectorHits = HT.sectorHits;
        G.mega = Math.max(0, G.mega - 0.25);
        const cap = boss.maxHp * (bossLastStand(boss) ? 0.5 : 1);
        boss.hp = Math.min(cap, boss.hp + boss.maxHp * 0.04);
        setCombatNotice(huntWord('sectorWord', 'THE SHADOW DRINKS'), '#b388ff', 1.8);
        burst(px, py, '#b388ff', 22, 300, 0.6);
        SFX.hit(0);
      }
    }
  } else {
    HT.sectorCD -= dt;
    if (HT.sectorCD <= 0) {
      HT.sectorCD = bossLastStand(boss) ? 6.5 : 8;
      HT.sectors++;
      const cx2 = boss.bx + G.fx, cy2 = boss.by + G.fy;
      HT.sector = {
        cx: cx2, cy: cy2, t: 0, dur: 2.2,
        ang: Math.atan2(shipY() - cy2, G.paddle.x - cx2),
        spread: 0.45, rad: Math.hypot(shipY() - cy2, G.paddle.x - cx2) + 60,
      };
    }
  }
}
// ---- TRIAL OF THE LIVE GRID (AFT-020 Phase 5, realm 5) ----
function circuitState() { return (G.finale && G.finale.format === 'circuit' && G.finale.circuit) || null; }
function circuitWord(k, fallback) {
  const F = G.finale;
  return (F && F.profile && F.profile.circuit && F.profile.circuit[k]) || fallback;
}
// the FIRST Paladin struck becomes the duel; the others stand down into
// neutral terminals (excluded from fire, clear, and the hostile systems)
function circuitChooseDuel(br) {
  const F = G.finale, C = F.circuit;
  C.chosen = br.subIdx || 0;
  C.grammar = C.chosen; // 0 fast · 1 heavy · 2 growing — all sidegrades
  br.paladinDuel = true;
  br.hp = br.maxHp = Math.max(3, Math.round((G.gauntlet ? G.gauntlet.legendHp : 20) * 0.3));
  F.meter = { value: 0, max: 1, label: (br.poke.n || 'THE DUEL').toUpperCase() };
  for (const b of G.bricks) {
    if (!b.paladin || b === br || b.dead) continue;
    b.subBoss = false; b.gridTerminal = true;
    b.hp = b.maxHp = 999;
    b.openT = 0;
  }
  setCombatNotice(circuitWord('duelWord', 'THE DUEL IS CHOSEN') + ' · '
    + circuitWord('standWord', 'THE OTHERS STAND DOWN'), '#ffd166', 2.4);
  ringFx(br.bx + G.fx, br.by + G.fy, '#ffd166', 8, 120, 4, 0.5);
  SFX.roar();
}
function circuitArm() {
  const F = G.finale, C = F.circuit;
  const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic);
  const terms = G.bricks.filter(b => b.gridTerminal && !b.dead);
  if (!boss || !terms.length) return;
  // deterministic terminal pick: alternate; the LATER grid includes the
  // player's position as the final node — bait and move
  C.armN = (C.armN || 0) + 1;
  const term = terms[C.armN % terms.length];
  const late = bossLastStand(boss);
  const grammarIllum = ([1.4, 2.2, 1.7][C.grammar] || 1.7) * spiralTellMul();
  C.active = {
    t: 0, illum: grammarIllum, fired: false, hits: 0, need: 3,
    from: { x: boss.bx + G.fx, y: boss.by + G.fy },
    node: term,
    endX: late ? G.paddle.x : term.bx + G.fx, // late circuits hunt where you STOOD
    w: C.grammar === 1 ? 130 : 90,
  };
  setCombatNotice(circuitWord('tipWord', 'THE ROUTE LIGHTS — BREAK THE CHARGED TERMINAL'), '#ffd166', 1.4);
}
function circuitRedirect() {
  const F = G.finale, C = F.circuit;
  const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic);
  C.active = null;
  C.redirects++;
  C.relit++;
  F.mastery.counters.redirects = C.redirects;
  F.mastery.countered = true;
  if (boss) {
    // the jolt turns home: a scripted 6% proc under its own boss coefficient
    damageBrick(boss, Math.max(1, boss.maxHp * 0.06), boss.bx + G.fx, boss.by + G.fy, null,
      { source: 'other', noMega: true });
    boss.flash = 1;
    ringFx(boss.bx + G.fx, boss.by + G.fy, '#ffd166', 10, 150, 5, 0.6);
  }
  setCombatNotice(circuitWord('redirectWord', 'REDIRECTED!') + ' · '
    + circuitWord('relitWord', 'A DISTRICT RELIGHTS'), '#9CFF57', 1.8);
  SFX.mega();
}
function circuitBeginCoda(gen2) {
  const F = G.finale;
  const mid = gen2.gauntlet && gen2.gauntlet.myth;
  F.coda = { t: 0, dur: 16, passes: 0 };
  F.codaHold = true;
  if (mid) {
    const vw2 = Math.min(110, W * 0.15);
    const flame = {
      bx: -vw2, by: Math.max(170, H * 0.3), hx: -vw2, hy: Math.max(170, H * 0.3),
      row: -3, col: 0, w: vw2, h: vw2 * 0.9, hp: 1, maxHp: 1,
      bare: true, victoryFlame: true, poke: { id: mid[0], t: mid[1], n: SKIN.names[mid[0]] },
      crosser: { vx: Math.max(120, W / 6), bobPh: 0 }, flash: 0, wobble: 0,
    };
    G.bricks.push(flame);
    getSprite(mid[0]);
    beginBossReveal('mythic', [flame]);
  }
  const label = (F.profile && F.profile.beats[2] && F.profile.beats[2].label) || 'THE VICTORY FLAME';
  const tip = (F.profile && F.profile.beats[2] && F.profile.beats[2].tip) || 'RIDE THE WAKE';
  setAnnounce('fire', '#ffd166', label, tip, 3.2, null, null, false, true, 'boss');
  F.meter = { value: 0, max: 5, label: circuitWord('flameWord', 'RIDE THE WAKE') };
}
function updateCircuit(dt) {
  const F = G.finale, C = F.circuit;
  if (F.beat === 2 && F.coda) {
    F.coda.t += dt;
    // the flame sweeps back and forth; riding its wake pays score + mastery
    const flame = G.bricks.find(b => b.victoryFlame && !b.dead);
    if (flame) {
      // relaunch the crosser for three total passes
      if (flame.crosser && ((flame.crosser.vx > 0 && flame.bx > W + flame.w) || (flame.crosser.vx < 0 && flame.bx < -flame.w))) {
        F.coda.passes++;
        if (F.coda.passes < 3) {
          flame.crosser.vx *= -1;
          flame.bx = flame.crosser.vx > 0 ? -flame.w : W + flame.w;
          flame.dead = false;
        }
      }
      if (Math.abs(G.paddle.x - (flame.bx + G.fx)) < Math.max(120, W * 0.14)) {
        C.flameT += dt;
        F.mastery.counters.flameT = +C.flameT.toFixed(1);
        if (F.meter) F.meter.value = Math.min(5, C.flameT);
        if ((C.scoreCD || 0) <= 0) {
          C.scoreCD = 0.5;
          G.score += Math.round(60 * scoreMult());
          addFloater(G.paddle.x, shipY() - 40, '+60 GLORY', '#ffd166', 11);
        }
      }
      if (C.scoreCD > 0) C.scoreCD -= dt;
    }
    if ((F.coda.passes >= 3 || F.coda.t >= F.coda.dur) && F.codaHold) {
      F.codaHold = false;
      if (C.flameT >= 5 && !F.wish) F.wish = 'commit'; // glory leans the draft
    }
    return;
  }
  if (F.beat !== 1) return;
  const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic);
  if (!boss) return;
  if (!C.active) {
    C.armT -= dt;
    if (C.armT <= 0) {
      C.armT = [7, 11, 9][C.grammar] || 9;
      circuitArm();
    }
    return;
  }
  const A = C.active;
  A.t += dt;
  if (A.node && A.node.dead) { C.active = null; return; } // its terminal fell — the route dies
  if (!A.fired && A.t >= A.illum) {
    A.fired = true;
    // the electricity moves: ONE warned lane at the illuminated endpoint —
    // never in classic (the calm contract clears lane strikes there anyway)
    if (G.mode !== 'classic') {
      G.columnStrikes.push({ x: Math.max(50, Math.min(W - 50, A.endX)), w: A.w, warn: 0.9, strike: 0.45, color: '#ffd166' });
    }
    // the VERDANT grammar grows: a second, narrower echo lane late
    if (C.grammar === 2 && bossLastStand(boss) && G.mode !== 'classic') {
      G.columnStrikes.push({ x: Math.max(50, Math.min(W - 50, W - A.endX)), w: 60, warn: 1.3, strike: 0.4, color: '#ffd166' });
    }
    C.active = null;
  }
}
// ---- THE FRACTURED HOUR (AFT-020 Phase 5, realm 4) ----
function hourglassState() { return (G.finale && G.finale.format === 'hourglass' && G.finale.hourglass) || null; }
function hourglassWord(k, fallback) {
  const F = G.finale;
  return (F && F.profile && F.profile.hourglass && F.profile.hourglass[k]) || fallback;
}
function sibylAwakens(br) {
  const F = G.finale, HG = F.hourglass;
  br.subBoss = false;
  br.sibylAwake = true;
  br.friendly = true; br.fhp = 3; br.fpath = 'hold';
  br.hp = br.maxHp = 999;
  br.openT = 0; br.flash = 1;
  br.fbx0 = br.bx; br.f0y = br.by;
  br.slotX = W * (0.22 + 0.28 * (br.subIdx || 0)); // its forge-line station
  br.slotY = Math.max(130, H * 0.2);
  HG.awakened++;
  F.mastery.counters.sibyls = HG.awakened;
  F.mastery.countered = true;
  if (F.meter) F.meter.value = HG.awakened;
  // the FIRST woken Sibyl leans the Victory Draft by its own discipline —
  // anvil/piston/furnace → commit/adapt/explore. Selection control only.
  if (!F.wish) F.wish = ['commit', 'adapt', 'explore'][br.subIdx || 0];
  setCombatNotice(hourglassWord('wakeWord', 'IT WAKES') + ' — IT RINGS FOR YOU', '#a5d6a7', 2.2);
  ringFx(br.bx + G.fx, br.by + G.fy, '#a5d6a7', 8, 110, 4, 0.55);
  sparkle(br.bx + G.fx, br.by + G.fy, 10, true);
  SFX.mega();
}
// is any woken clock RINGING right now? (staggered 3s-on / 2s-off windows)
function hourglassRinging() {
  const F = G.finale;
  if (!F || !F.hourglass) return false;
  let i = 0;
  for (const b of G.bricks) {
    if (b.dead || !b.sibylAwake) continue;
    if (((F.beatT + i * 2.5) % 5) < 3) return true;
    i++;
  }
  return false;
}
function hourglassInvade() {
  const F = G.finale, HG = F.hourglass;
  if (HG.invaded) return;
  HG.invaded = true;
  if (G.gauntlet) G.gauntlet.phase = 2;
  startFinaleBeat(2);
  const gen2 = genFor(G.level);
  const mid = gen2.gauntlet && gen2.gauntlet.myth;
  const regent = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic && !b.secretBoss);
  if (regent) regent.hourActor = 'regent';
  if (mid) {
    const mw = Math.min(150, Math.max(96, W * 0.16)) * bossScale(), mh2 = mw * 0.92;
    const noct = {
      bx: W * 0.75, by: Math.max(150, H * 0.24), hx: W * 0.75, hy: Math.max(150, H * 0.24),
      row: -1, col: 1, w: mw, h: mh2,
      hp: Math.max(6, Math.round(G.gauntlet.legendHp * 0.45)),
      maxHp: Math.max(6, Math.round(G.gauntlet.legendHp * 0.45)),
      phase: 1, phaseCount: 1, isBoss: true, mythic: true, hourActor: 'noct',
      poke: { id: mid[0], t: mid[1], n: SKIN.names[mid[0]] },
      flash: 0, wobble: 2.2,
      abilityCD: (SKIN.mythicAbilities[mid[0]]?.cd || 5) * 0.8,
    };
    G.bricks.push(noct);
    getSprite(mid[0]);
    beginBossReveal('mythic', [noct]);
  }
  // the thief takes the first hour — the Regent phases OUT
  HG.hour = 'still'; HG.hourT = 0;
  setAnnounce('alert', '#b388ff',
    (F.profile && F.profile.beats[2] && F.profile.beats[2].label) || 'THE STOLEN HOUR',
    (F.profile && F.profile.beats[2] && F.profile.beats[2].tip) || '', 3,
    null, null, false, true, 'boss');
  G.shake = 10; SFX.roar();
}
function updateHourglass(dt) {
  const F = G.finale, HG = F.hourglass;
  if (HG.silentCD > 0) HG.silentCD -= dt;
  if (HG.outCD > 0) HG.outCD -= dt;
  // awakened clocks glide to their forge-line stations
  for (const b of G.bricks) {
    if (b.dead || !b.sibylAwake || b.slotX == null) continue;
    b.fbx0 += (b.slotX - b.fbx0) * Math.min(1, dt * 1.6);
    b.f0y += (b.slotY - b.f0y) * Math.min(1, dt * 1.6);
  }
  const regent = G.bricks.find(b => b.hourActor === 'regent' && !b.dead)
    || G.bricks.find(b => b.isBoss && !b.dead && !b.mythic && !b.secretBoss);
  // the midpoint theft: the Regent's second phase invites the invader
  if (F.beat === 1 && regent && (regent.phase || 1) >= 2) hourglassInvade();
  // the REPLAY queue: recorded volleys echo back pale and slower
  for (let i = HG.replayQ.length - 1; i >= 0; i--) {
    const r = HG.replayQ[i];
    if (F.beatT < r.due) continue;
    HG.replayQ.splice(i, 1);
    if (G.mode === 'classic') continue; // the calm contract
    const base = Math.atan2(shipY() - r.y, G.paddle.x - r.x);
    const sp = 150 * diff().shotSpeed;
    const vid = nextEnemyVolley();
    for (let k = -1; k <= 1; k++) {
      const a = base + k * 0.22;
      spawnEnemyShot({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        boss: true, replay: true, type: r.type, species: r.species,
        kind: r.kind, classKey: 'micro', volleyId: vid });
    }
    if (HG.outCD <= 0) {
      HG.outCD = 1.4;
      setCombatNotice(hourglassWord('replayWord', 'THE HOUR REPEATS'), '#b0bec5', 1.2);
    }
  }
  if (F.beat === 2 && HG.invaded) {
    const noct = G.bricks.find(b => b.hourActor === 'noct' && !b.dead);
    if (regent && noct) {
      HG.hourT += dt;
      if (HG.hourT >= HG.hourEvery * spiralTellMul()) {
        HG.hourT = 0;
        HG.hour = HG.hour === 'forge' ? 'still' : 'forge';
        setCombatNotice(HG.hour === 'forge'
          ? hourglassWord('forgeWord', 'FORGE HOUR')
          : hourglassWord('stillWord', 'STILL HOUR'),
        HG.hour === 'forge' ? '#ffab6b' : '#b388ff', 1.6);
      }
      regent.hourOut = HG.hour === 'still';
      noct.hourOut = HG.hour === 'forge';
    } else {
      // one actor has fallen — the survivor holds every hour
      for (const b of G.bricks) if (b.hourActor && !b.dead) b.hourOut = false;
    }
  }
}
// ---- SIEGE OF THE DEEP CURRENT (AFT-020 Phase 4) ----
function siegeState() { return (G.finale && G.finale.format === 'siege' && G.finale.siege) || null; }
function siegeColossusDown(br) {
  const F = G.finale, S = F.siege;
  const idx = br.subIdx || 0;
  if (S.broken.includes(idx)) return;
  S.broken.push(idx);
  F.mastery.counters.stations = S.broken.length;
  if (F.meter) F.meter.value = S.broken.length;
  // each station strengthens ONE property of the coming weather — the
  // ORDER is the player's play-style choice, never a hidden right answer
  const prop = ['quicken', 'widen', 'arm'][idx] || 'quicken';
  S.weather[prop]++;
  const words = (F.profile && F.profile.siege && F.profile.siege.weatherWords) || [];
  setCombatNotice(words[idx] || 'THE WEATHER SHIFTS', '#5ad7d2', 2);
  if (S.broken.length >= 3) {
    // THE SEAL FALLS — the round controller's no-subBoss check calls
    // gauntletWake right after this kill resolves; the calm between beats
    // arrives there
    F.mastery.countered = true; // the station order was the signature answer
  }
}
function siegeBeginCoda(gen2) {
  const F = G.finale;
  const fp = F.profile;
  const mid = gen2.gauntlet && gen2.gauntlet.myth;
  F.coda = { t: 0, dur: 12, spawned: 0, wishes: 3 };
  F.codaHold = true;
  if (mid) {
    const vw2 = Math.min(110, W * 0.15);
    const star = {
      bx: -vw2, by: Math.max(140, H * 0.22), hx: -vw2, hy: Math.max(140, H * 0.22),
      row: -3, col: 0, w: vw2, h: vw2 * 0.9, hp: 1, maxHp: 1,
      bare: true, poke: { id: mid[0], t: mid[1], n: SKIN.names[mid[0]] },
      crosser: { vx: Math.max(44, W / 14), bobPh: 0 }, flash: 0, wobble: 0,
    };
    G.bricks.push(star);
    getSprite(mid[0]);
    beginBossReveal('mythic', [star]);
  }
  const label = (fp && fp.beats[2] && fp.beats[2].label) || 'THREE WISHES';
  const tip = (fp && fp.beats[2] && fp.beats[2].tip) || 'CATCH ONE';
  setAnnounce('star', '#ffd54f', label, tip, 3.4, null, null, false, true, 'boss');
  F.meter = null; // three falling stars need no meter — the sky is the read
}
function updateSiegeCoda(dt) {
  const F = G.finale, C = F.coda;
  if (!C) return;
  C.t += dt;
  const names = (F.profile && F.profile.siege && F.profile.siege.wishNames) || ['COMMIT', 'ADAPT', 'EXPLORE'];
  const due = Math.min(C.wishes, Math.floor(C.t / 1.6) + 1);
  while (C.spawned < due) {
    const i = C.spawned++;
    G.powerups.push({
      x: W * (0.3 + 0.2 * i), y: -18, vy: 58,
      p: { key: 'wish', name: names[i] + ' WISH', wishIdx: i },
      rot: 0, hint: true,
    });
  }
  if (C.t >= C.dur && C.spawned >= C.wishes) F.codaHold = false;
}
function updateSiege(dt) {
  const F = G.finale, S = F.siege;
  if (S.sealCD > 0) S.sealCD -= dt;
  if (S.hitCD > 0) S.hitCD -= dt;
  if (F.beat === 2) { updateSiegeCoda(dt); return; }
  const sov = G.bricks.find(b => b.siegeSov && !b.dead);
  if (!sov) return;
  if (F.beat === 1) {
    // THE CURRENT TRAIL: the body's path becomes the hazard. Records every
    // 0.22s; safety ALTERNATES (burns ↔ safe) on a readable clock; the
    // first taughtT seconds are a harmless shimmer with the rule named.
    S.trailT += dt;
    if (S.trailT >= 0.22) {
      S.trailT = 0;
      S.trail.push({ x: sov.bx + G.fx, y: sov.by + G.fy, t: 0 });
      if (S.trail.length > 26) S.trail.shift();
    }
    for (const p2 of S.trail) p2.t += dt;
    if (S.taughtT > 0) {
      S.taughtT -= dt;
      if (S.taughtT <= 0) setCombatNotice(
        (F.profile && F.profile.siege && F.profile.siege.trailWord) || 'THE TRAIL BURNS', '#ff8a80', 2);
    } else {
      S.flipT += dt;
      const flipEvery = S.flipEvery * (bossLastStand(sov) ? 0.72 : 1) * spiralTellMul(); // remix + spiral: faster turns
      if (S.flipT >= flipEvery) {
        S.flipT = 0;
        S.burns = !S.burns;
        setCombatNotice(S.burns
          ? ((F.profile && F.profile.siege && F.profile.siege.trailWord) || 'THE TRAIL BURNS')
          : 'THE CURRENT CALMS — THE OPEN WATER STIRS', S.burns ? '#ff8a80' : '#80d8ff', 1.6);
      }
      // contact: one life, standard grace — never in classic (the calm
      // contract: there the current only drags the BALL, in the ball loop)
      if (S.burns && G.mode !== 'classic' && G.invuln <= 0 && S.hitCD <= 0) {
        const px = G.paddle.x, py = shipY();
        const rr2 = (S.trailR + S.weather.widen * 9);
        for (const p2 of S.trail) {
          if (p2.t < 0.35) continue; // the newest links shimmer in first — honest
          const dx2 = px - p2.x, dy2 = py - p2.y;
          if (dx2 * dx2 + dy2 * dy2 < rr2 * rr2) {
            S.hitCD = 1.4;
            // AEGIS answers environmental danger too — never regress the
            // "a shield absorbs a lethal hit in every mode" contract
            if (!absorbHit(px, py)) {
              F.mastery.counters.trailHits = (F.mastery.counters.trailHits || 0) + 1;
              loseLife((F.profile && F.profile.siege && F.profile.siege.trailWord) || 'THE CURRENT TRAIL');
            }
            break;
          }
        }
      }
      // ARMED DEEP (hull station survived to power it): the newest trail
      // link drips one straight bubble micro every 3s — budgeted fire
      if (S.weather.arm > 0 && G.mode !== 'classic') {
        S.armT += dt;
        if (S.armT >= 3 && S.trail.length) {
          S.armT = 0;
          const p2 = S.trail[S.trail.length - 1];
          spawnEnemyShot({ x: p2.x, y: p2.y, vx: 0, vy: 150, boss: true,
            type: sov.poke.t, species: sov.poke.id, kind: 'aqua', classKey: 'micro',
            volleyId: nextEnemyVolley() });
        }
      }
    }
  }
}
function gauntletWake() {
  const gj = G.gauntlet;
  if (!gj) return;
  gj.phase = 1;
  startFinaleBeat(1);
  // SIEGE: the Sovereign was never parked — the seal FALLING is the wake.
  // Its wings still join here; the between-beats calm clears the lanes.
  if (G.finale && G.finale.format === 'siege') {
    const F = G.finale;
    for (const b of G.bricks) if (b.dormant) b.dormant = false; // wings join the weather
    for (const s of G.enemyShots) if (!s.boss) s.dead = true;
    G.heat = Math.max(0, G.heat - 0.5);
    G.enemyShotCD = Math.max(G.enemyShotCD, 2.2);
    F.meter = null; // the weather beat reads from the HUD dock + the trail
    const tip = (F.profile && F.profile.beats[1] && F.profile.beats[1].tip) || '';
    setAnnounce('alert', '#5ad7d2',
      (F.profile && F.profile.beats[1] && F.profile.beats[1].label) || 'THE SEAL FALLS',
      tip, 3, null, null, false, true, 'boss');
    G.shake = 10; SFX.roar();
    return;
  }
  let legend = null;
  for (const b of G.bricks) {
    if (!b.dormant) continue;
    b.dormant = false;
    if (b.isBoss) {
      b.bx = b.hx = gj.origX;
      legend = b;
      burst(b.bx + G.fx, b.by + G.fy, TYPE_COLORS[b.poke.t], 44, 400, 0.9);
      ringFx(b.bx + G.fx, b.by + G.fy, TYPE_COLORS[b.poke.t], 8, 180, 5, 0.6);
    }
  }
  if (G.mode === 'junkie' && legend) {
    const style = SKIN.legendaryEntranceStyles[legend.poke.id] || 'psybreak';
    beginGauntletEntry('legendary', 2, style, legend, TYPE_COLORS[legend.poke.t], 2.8);
  } else G.bossIntro = 1.4;
  G.shake = 12; G.freeze = Math.max(G.freeze, 0.12);
  SFX.roar();
  const gen2 = genFor(G.level);
  const legendStyle = SKIN.legendaryEntranceStyles[gen2.boss.id] || 'psybreak';
  setAnnounce('alert', TYPE_COLORS[gen2.boss.t], gen2.boss.n.toUpperCase() + ' DESCENDS!',
    lex('ROUND 2 — THE LEGENDARY') + (G.mode === 'junkie' ? ' · 2 PHASES' : ''), 3,
    G.mode === 'junkie' ? gauntletEntranceName(legendStyle) : null, null, false, true);
  beginBossReveal('legendary', [legend]); // AFT-002
}
function gauntletSummonMythic(forceSecret = false) {
  const gj = G.gauntlet;
  if (!gj) return;
  gj.phase = 2;
  startFinaleBeat(2); // covers both the mythic and the secret replacement
  const gen2 = genFor(G.level);
  // THE GALE RELAY's coda is a REWARD EVENT, not another health bar — the
  // storm rewinds into blooms and the Hourseed drifts through, unfought.
  if (G.finale && G.finale.format === 'relay') {
    relayBeginCoda(gen2);
    return;
  }
  // the SIEGE's coda: three falling wishes shape the Victory Draft
  if (G.finale && G.finale.format === 'siege') {
    siegeBeginCoda(gen2);
    return;
  }
  // the LIVE GRID's coda: a ridden Victory Flame, never a fight
  if (G.finale && G.finale.format === 'circuit') {
    circuitBeginCoda(gen2);
    return;
  }
  // the HUNT has no third round at all — the rescue happened (or was
  // missed) INSIDE the shadow fight; the fall of the Sovereign is the end
  if (G.finale && G.finale.format === 'hunt') return;
  // the RITE's saboteur lives INSIDE the Sovereign fight — no round 3
  if (G.finale && G.finale.format === 'rite') return;
  // the CHASE: a Sovereign felled before the linkage still summons the
  // puppeteer — alone, chainless, already exposed
  if (G.finale && G.finale.format === 'chase') {
    const C4 = G.finale.chase;
    if (!C4.linked) {
      const liveBoss = G.bricks.find(b => b.isBoss && !b.dead && !b.mythic);
      chaseLink(liveBoss || null);
      const mar2 = G.bricks.find(b => b.chaseLinked && b.mythic && !b.dead);
      if (mar2) { C4.exposed = true; mar2.prismMark = true; }
    }
    return;
  }
  const riftOpen = forceSecret || (secretEligible() && secretShardCount() === 3);
  if (riftOpen) {
    const vw = Math.min(300, Math.max(170, W * 0.38));
    const vh = Math.min(230, vw * 0.82);
    const vHp = Math.max(18, Math.round(gj.legendHp * 1.05));
    G.secret.vmax = true;
    G.bricks.push({
      bx: W / 2, by: Math.max(145, H * 0.2), hx: W / 2, hy: Math.max(145, H * 0.2),
      row: -1, col: -1, w: vw, h: vh,
      hp: vHp, maxHp: vHp, phase: 1, phaseCount: 3, roundRole: 'secret', mythic: true, secretBoss: true, mewVmax: true,
      poke: { id: SKIN.secret.id, t: SKIN.secret.t, n: SKIN.secret.name },
      isBoss: true, flash: 0, wobble: gameRand() * Math.PI * 2,
      abilityCD: 4.4,
    });
    burst(W / 2, H * 0.22, '#d780ff', 70, 480, 1.1);
    ringFx(W / 2, H * 0.22, '#80d8ff', 14, Math.min(W * 0.42, 300), 6, 0.8);
    const vmax = G.bricks[G.bricks.length - 1];
    if (G.mode === 'junkie') beginGauntletEntry('secret', 3, 'maxrift', vmax, '#d780ff', 3.1);
    else { G.enemyShots = []; G.telegraphs = []; G.columnStrikes = []; G.bossIntro = 1.8; }
    G.shake = 16; G.freeze = Math.max(G.freeze, 0.18); flashFx(0.2, '215,128,255');
    SFX.roar();
    clearAnnouncements(['trial']);
    beginBossReveal('secret', [vmax]); // AFT-002
    setAnnounce('fairy', '#d780ff', SKIN.secret.announce,
      SKIN.secret.announceSub, 4,
      'MAX RIFT · DODGE MAX MIRAGE · WIN A FORBIDDEN UPGRADE', null, false, true);
    return;
  }
  const [mid, mt2] = gen2.gauntlet.myth;
  // The final round used to be only 60% of the legendary and often vanished
  // to one charged splash. STARFIGHTER's three authored mythical phases need
  // enough runway to teach, transform and remix their signature pattern.
  // the realm-1 coda is a SHORT mastery mirror — roughly 40% of the
  // Sovereign's combat time, per the plan's 35–45% bracket
  const codaTrim = !!(G.finale && G.finale.format === 'ladder' && G.finale.realm === 0);
  const mHp = Math.max(6, Math.round(gj.legendHp
    * (G.mode === 'junkie' ? (codaTrim ? 0.5 : 0.82) : (codaTrim ? 0.45 : 0.6))));
  G.bricks.push({
    bx: W / 2, by: 150, hx: W / 2, hy: 150, row: -1, col: -1,
    w: Math.min(G.brickW * 1.6, W * 0.3) * bossScale(), h: G.brickH * 1.4 * bossScale(),
    hp: mHp, maxHp: mHp, phase: 1, phaseCount: 3, roundRole: 'mythical', mythic: true,
    poke: { id: mid, t: mt2, n: SKIN.names[mid] },
    isBoss: true, flash: 0, wobble: gameRand() * Math.PI * 2,
    abilityCD: 3.5,
  });
  getSprite(mid);
  burst(W / 2, 150, '#ff80ab', 40, 380, 0.9);
  ringFx(W / 2, 150, '#ff80ab', 8, 170, 5, 0.6);
  const myth = G.bricks[G.bricks.length - 1];
  const mythStyle = SKIN.mythicEntranceStyles[mid] || 'wishgate';
  if (G.mode === 'junkie') beginGauntletEntry('mythical', 3, mythStyle, myth, '#ff80ab', 2.8);
  else G.bossIntro = 1.4;
  G.shake = 12; G.freeze = Math.max(G.freeze, 0.12);
  SFX.roar();
  setAnnounce('fairy', '#ff80ab', SKIN.names[mid].toUpperCase() + ' — THE MYTHICAL!',
    'FINAL ROUND · 3 PHASES — A NEW KIND OF FIGHT', 3.2,
    G.mode === 'junkie' ? gauntletEntranceName(mythStyle) : null, null, false, true);
  beginBossReveal('mythic', [myth]); // AFT-002
}

function updateSpriteKinematics(dt) {
  if (dt <= 0) return;
  for (const br of G.bricks) {
    if (br.dead || br.isBoss || br.dormant) continue;
    if (!bareMon(br) && !br.guard) { br.pbx = br.bx; br.pby = br.by; continue; }
    const ivx = (br.bx - (br.pbx ?? br.bx)) / dt, ivy = (br.by - (br.pby ?? br.by)) / dt;
    br.pbx = br.bx; br.pby = br.by;
    const k = Math.min(1, dt * 9);
    br.vvx = (br.vvx ?? 0) + (ivx - (br.vvx ?? 0)) * k;
    br.vvy = (br.vvy ?? 0) + (ivy - (br.vvy ?? 0)) * k;
    br.vspd = Math.hypot(br.vvx, br.vvy);
    // gait phase integrates distance travelled plus a slow idle breath —
    // stride quickens with real speed, and a parked mon still breathes
    // A rider HOLDING FORMATION animates on its squad's clock (a wave
    // travelling down the rank); only a mon actually going somewhere — a
    // diver, a crosser, a rider still flying in — strides with its own speed.
    // Per-rider integration let every sprite drift to its own phase, and a
    // rank of out-of-step bobbing read as a stagger, not a formation.
    const F0 = br.flight;
    if (F0 && F0.state >= 2 && !br.dive && !br.entry && !F0.entering && !br.crosser) {
      br.animPh = G.time * 2.6 + (F0.sq || 0) * 1.3 - (br.col || 0) * 0.45;
    } else br.animPh = (br.animPh ?? br.wobble) + br.vspd * dt * 0.045 + dt * 1.6;
    // facing flips only after the direction HOLDS ~150ms — no apex flicker
    const want = br.vvx > 22 ? -1 : br.vvx < -22 ? 1 : (br.face || 1);
    if (want !== (br.face || 1)) {
      br.faceT = (br.faceT || 0) + dt;
      if (br.faceT >= 0.15) { br.face = want; br.faceT = 0; }
    } else br.faceT = 0;
    // BANK is a statement of intent, not a symptom of drift: a formation's
    // slow patrol sits inside the deadzone (riders stay upright and crisp),
    // and only a committed move — a dive, a fly-by, an entrance — leans in.
    // (Was ±17° off raw velocity plus a pitch term: every rider tilted one
    // way and then the other as its squad swayed.)
    const committed = br.dive || br.crosser || br.entry || (F0 && F0.entering);
    const cap = committed ? 0.2 : 0.07;
    const over = Math.max(0, Math.abs(br.vvx) - (committed ? 30 : 70));
    const bankTgt = Math.sign(br.vvx) * Math.min(cap, over * 0.0011);
    br.bank = (br.bank ?? 0) + (bankTgt - (br.bank ?? 0)) * Math.min(1, dt * 9);
  }
}

// ---- SOFT SEPARATION for boss-wave bodies that FOLLOW a target (wing
// guards, ladder sentinels) or stand frozen (sealed stations): a few
// projection passes over their CURRENT positions. Their controllers ease
// toward their slots from wherever they are, so the correction persists
// from frame to frame on its own — no offset bookkeeping, no jostle. Never
// used on actors whose controller writes an absolute position.
function separateBossBodies(list) {
  if (list.length < 2) return;
  for (let it = 0; it < 6; it++) {
    let moved = false;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const minD = (Math.min(a.w, a.h) + Math.min(b.w, b.h)) * 0.7;
        let dx = b.bx - a.bx, dy = b.by - a.by, d = Math.hypot(dx, dy);
        if (d < minD) {
          if (d < 0.01) { dx = Math.cos(i * 2.4 + j); dy = Math.sin(i * 2.4 + j); d = 1; }
          const push = (minD - d) / 2;
          a.bx -= dx / d * push; a.by -= dy / d * push;
          b.bx += dx / d * push; b.by += dy / d * push;
          moved = true;
        }
      }
    }
    for (const b of list) {
      const lo = b.w / 2 + 3 - G.fx, hi = W - b.w / 2 - 3 - G.fx;
      if (b.bx < lo) { b.bx = lo; moved = true; } else if (b.bx > hi) { b.bx = hi; moved = true; }
      if (b.by + G.fy < 50) { b.by = 50 - G.fy; moved = true; }
    }
    if (!moved) break;
  }
  for (const b of list) { b.hx = b.bx; b.hy = b.by; }
}

function nearestBrick(x, y) {
  let best = null, bd = Infinity;
  for (const br of G.bricks) {
    if (br.dead || br.entry || br.barrier || br.dormant) continue; // barriers are cover, not targets
    const bx = br.bx + G.fx;
    let d = Math.hypot(bx - x, br.by + G.fy - y);
    if (bx < -10 || bx > W + 10) d += 600; // off-screen flyers are poor targets
    if (d < bd) { bd = d; best = br; }
  }
  return best;
}

function update(dt) {
  // THE VOYAGE (state.js): the next realm is already built and checkpointed;
  // nothing simulates or ticks while the map plays — not even G.time
  if (G.state === 'voyage') { updateVoyage(dt); return; }
  // THE PROVING SHOT (state.js): the stage is built; nothing simulates while
  // the fresh pick performs once — exactly the voyage's contract
  if (G.prove && !G.tip) { updateProve(dt); return; }
  // THE FIELD GUIDE (state.js): a lesson page freezes the frame like a pause
  if (fieldGuideFrame(dt)) { musicTick(); return; }
  G.time += dt;
  const ts = timeScale();
  const d = diff();
  G.shake = Math.max(0, G.shake - dt * 30);
  G.flashT = Math.max(0, G.flashT - dt);
  G.stateT += dt;
  G.seCD = Math.max(0, G.seCD - dt);
  G.dramaticT = Math.max(0, G.dramaticT - dt);
  G.bossIntro = Math.max(0, G.bossIntro - dt);
  G.paddle.squash = Math.max(0, G.paddle.squash - dt * 5);
  if (G.announce) {
    G.announce.t -= dt;
    if (G.announce.t <= 0) G.announce = G.announceQueue.length ? G.announceQueue.shift() : null;
  }
  musicTick();
  // AFT-018b: the adaptive-resolution controller — debounced so the canvas
  // resize (which blanks one frame) only happens under SUSTAINED pressure,
  // and never under the headless suite (render-only concern; the suite pins
  // its own viewport).
  G.fxScaleCD = Math.max(0, (G.fxScaleCD || 0) - dt);
  if (!(typeof window !== 'undefined' && window.__SUITE) && G.fxScaleCD <= 0) {
    const want = fxWantedScale();
    if (want !== RENDER_SCALE) { applyRenderScale(want); G.fxScaleCD = 1.5; }
  }
  // AFT-006: blocked storage is said OUT LOUD, once — never silent loss
  if (!STORAGE_HEALTH.writable && !STORAGE_HEALTH.noticed) {
    STORAGE_HEALTH.noticed = true;
    setAnnounce('alert', '#ff8a65', 'RUNNING UNSAVED',
      'STORAGE IS BLOCKED — PROGRESS WILL NOT SURVIVE THIS SESSION', 4.5);
  }
  // AFT-002: the reveal scene owns the frame — combat is frozen until the
  // portrait lands and the HUD lane docks (update returns; render draws it)
  if (G.reveal && (G.state === 'play' || G.state === 'serve')) { updateReveal(dt); return; }

  // STARFIGHTER's edge clamp is the ship's RENDERED footprint (AFT-022 F4:
  // sprite + oath halo + hardpoint rack — a Form III build used to travel
  // ~25% offscreen), never paddleW(): Tailwind/WIDE inflate the paddle stat
  // to ~300px, which walled off half a phone screen (owner-reported,
  // 2026-07-21). The paddle modes keep their classic 8px wall gap; the
  // ship keeps a 14px visual margin beyond its widest fitting.
  const clampHalf = G.mode === 'junkie' ? shipFootprintHalf() : paddleW() / 2;
  const clampGap = G.mode === 'junkie' ? 14 : 8;
  const target = Math.max(clampHalf + clampGap, Math.min(W - clampHalf - clampGap, mouseX));
  G.paddle.speed = (target - G.paddle.x) / Math.max(dt, 0.001);
  const follow = (IS_TOUCH ? SETTINGS.touchFollow : 1) * starterMod('follow', 1);
  G.paddle.x += (target - G.paddle.x) * Math.min(1, dt * 18 * follow);
  // SPACE JUNKIE: the ship also flies vertically — mouse/finger Y steers it
  // within a band above the old paddle line. On touch the ship rides ~85px
  if (G.mode === 'junkie') {
    const bot = PADDLE_Y() + 8, top = PADDLE_Y() - SHIP_BAND;
    const ty = SKIN.fixedShip && !G.finale && !G.gauntlet ? bot - (IS_TOUCH ? 30 : 0) : Math.max(top, Math.min(bot, lastMouseY - (IS_TOUCH ? 85 : 0)));
    G.shipYv += (ty - G.shipYv) * Math.min(1, dt * 14 * follow);
  } else G.shipYv = PADDLE_Y();
  G.invuln = Math.max(0, G.invuln - dt);
  G.emberFloatT = Math.max(0, (G.emberFloatT || 0) - dt); // AFT-023 fire-vessel kindle floater throttle
  // AFT-023: the CELESTIAL ward cools here; sectors that filled during the
  // cooldown release the moment the halo is ready again
  if ((G.celCD || 0) > 0) {
    G.celCD = Math.max(0, G.celCD - dt);
    if (G.celCD <= 0 && G.celT && G.celS && G.celE && upgN('celestial')) celestialSector('t');
  }
  G.blasterCD = Math.max(0, G.blasterCD - dt * weaponScale()); // AFT-021 P4: fire cadence rides the weapon clock
  // AFT-023c: a buffered manual tap releases the instant the barrel is ready
  // — three quick taps are three shots, never two (the buffer holds one tap
  // for 0.35s — longer than any barrel cooldown; releasing rides the auto
  // flag so there is no denial beep)
  if ((G.fireBufT || 0) > 0) {
    G.fireBufT = Math.max(0, G.fireBufT - dt);
    if (G.fireBufT > 0 && G.blasterCD <= 0 && G.overheat <= 0 && G.state === 'play') {
      G.fireBufT = 0;
      fireAction(true);
    }
  }
  G.muzzle = Math.max(0, G.muzzle - dt);
  G.wingFloatT = Math.max(0, (G.wingFloatT || 0) - dt); // wing-deflect floater throttle
  G.shieldFlash = Math.max(0, (G.shieldFlash || 0) - dt * 3); // shield-bubble flare after an absorb
  G.surgeFlash = Math.max(0, (G.surgeFlash || 0) - dt * 2.4); // surge-ring flare after a Rally bank
  G.hurtHud = Math.max(0, (G.hurtHud || 0) - dt); // on-hit health readout at the player
  G.attackAnim = Math.max(0, G.attackAnim - dt * 4.5); // pilot lunge decays fast
  if (G.upgradeFx) { G.upgradeFx.t -= dt; if (G.upgradeFx.t <= 0) G.upgradeFx = null; }
  if (G.uiTouchPulse) { G.uiTouchPulse.t -= dt; if (G.uiTouchPulse.t <= 0) G.uiTouchPulse = null; }
  G.shareToast = Math.max(0, (G.shareToast || 0) - dt);
  if (G.combatNotice) {
    // AFT-021 P2: the notice's clock pauses while an announcement owns the
    // transient lane — it shows AFTER, never stacked on top
    if (!G.announce) {
      G.combatNotice.t -= dt;
      if (G.combatNotice.t <= 0) G.combatNotice = null;
    } else if (G.combatNotice.t > 2.2) G.combatNotice.t = 2.2; // never hoard a stale queue
  }
  // AFT-024: the mid-combat presentation is RETIRED. Banked attunement
  // levels no longer interrupt a live wave at all — they widen the next
  // STAGE-CLEAR hand (dealStageDividend, state.js). A fight is never
  // paused by a draft; the choice always waits for the stage boundary.
  updateAmbient(dt, G.state === 'menu' || G.state === 'dex' ? 0 : regionIdx(G.level));

  for (const p of G.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= (1 - dt * 2); p.vy = p.vy * (1 - dt * 2) + 320 * dt;
  }
  compactInPlace(G.particles, p => p.life > 0);
  for (const f of G.floaters) { f.life -= dt; f.y -= 40 * dt; f.age = (f.age || 0) + dt; if (f.pop > 0) f.pop = Math.max(0, f.pop - dt * 7); }
  compactInPlace(G.floaters, f => f.life > 0);
  for (const f of G.fragments) {
    f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt;
    f.vy += 900 * dt; f.rot += f.vr * dt;
  }
  compactInPlace(G.fragments, f => f.life > 0);
  for (const gh of G.ghosts) {
    gh.life -= dt; gh.s += dt * (gh.faint ? 26 : 60); gh.rot += gh.vr * dt;
    if (gh.faint) { gh.y += gh.vy * dt; gh.vy += 520 * dt; } // faint = arc up then fall
  }
  compactInPlace(G.ghosts, g => g.life > 0);
  for (const r of G.rings) r.life -= dt;
  compactInPlace(G.rings, r => r.life > 0);
  // brick HIT FLASH decays here (dt-scaled), NOT in render: it gates the
  // piercing Fireball/Mega i-frame (`br.flash <= 0.5` in the ball loop), so a
  // fixed per-render-frame decay coupled that DPS to the display's refresh
  // rate and desynced during hit-stop. 4.8/s ≈ the old 0.08/frame at 60fps.
  for (const br of G.bricks) {
    if (br.flash > 0) br.flash = Math.max(0, br.flash - dt * 4.8);
    // enrage garnish timer (phase transition) — render only READS it, like flash
    if (br.enrageAnimT > 0) br.enrageAnimT = Math.max(0, br.enrageAnimT - dt * 1.1);
    // after an entry lands, its idle bob eases in instead of popping on
    if (br.settleT != null && br.settleT < 1) br.settleT = Math.min(1, br.settleT + dt * 1.4);
    if (!paused && (G.state === 'play' || G.state === 'serve') && !br.dead && br.behavior === 'regen' && br.hp < br.maxHp) {
      br.regenT = (br.regenT || 4) - dt;
      if (br.regenT <= 0) {
        br.hp = Math.min(br.maxHp, br.hp + 1); br.regenT = 4.5;
        ringFx(br.bx + G.fx, br.by + G.fy, '#81c784', 4, 28, 2, 0.3);
        addFloater(br.bx + G.fx, br.by + G.fy - 20, '+1 REPAIR', '#81c784', 10);
      }
    }
  }
  // HUD juice: the score COUNTS up instead of teleporting; combo pops on kills
  G.scoreShown += (G.score - G.scoreShown) * Math.min(1, dt * 9);
  if (Math.abs(G.score - G.scoreShown) < 1) G.scoreShown = G.score;
  G.comboPop = Math.max(0, G.comboPop - dt * 3.2);
  if (G.comboTierT > 0) G.comboTierT = Math.max(0, G.comboTierT - dt * 1.4); // AFT-027 tier flare

  if (G.state === 'ending') {
    // the ending owns its own clock: no combat sim, no timers, just beats.
    // Taps (input.js) advance a beat after a grace period; veterans who have
    // seen the dawn before jump straight to the completion card.
    const E = G.ending;
    if (E) {
      E.t += dt;
      while (E.beat < 5 && E.t >= ENDING_BEATS[E.beat - 1]) E.beat++;
      if (E.beat >= 5 && E.t >= ENDING_BEATS[4] + 1.5) E.done = true; // choices go live
    }
    G.scoreShown = G.score;
    return;
  }
  if (G.state === 'menu' || G.state === 'gameover' || G.state === 'dex') return;
  if (paused) return;
  if (G.state === 'resolve') { updateResolve(dt); return; } // AFT-021 P1: the harmless post-win beat
  if (G.state === 'results') return; // static interstitial: no simulation
  if (G.state === 'upgrade') {
    // no draftable upgrades left → brief breather, then straight on.
    // NEVER while the AETHER FORGE is open: its action MENU is a decision
    // surface with no dealt hand, so `!G.upgradeChoices` is true there and
    // this breather was silently eating the realm's one Forge decision 2.2s
    // after it appeared (owner report, 2026-09-01 — "only stays on for a
    // second"). A decision surface waits for the player, always.
    if (!G.upgradeChoices && !G.forge && !G.quickPick && G.stateT > 2.2) { if (rushArmoryNext()) return; enterNextStage(); }
    return;
  }
  if (G.state === 'ceremony') {
    // act-boundary evolution ceremony: a scripted beat sheet. The radiant flash
    // burst and the reveal shower fire exactly once each; render only reads.
    const c = G.ceremony;
    if (!c) { G.state = 'upgrade'; G.stateT = 0; return; }
    c.t += dt;
    const cx = W / 2, cy = H * 0.36;
    if (c.evo) {
      if (!c.burst1 && c.t >= 1.9) { // radiant flash: the change begins
        c.burst1 = true;
        flashFx(0.25, '255,255,255'); // AFT-027: an evolution is radiant, not a wound
        ringFx(cx, cy, '#ffffff', 8, Math.min(W, H) * 0.34, 4, 0.6);
        SFX.mega();
      }
      if (!c.burst2 && c.t >= 2.45) { // the reveal — congratulations!
        c.burst2 = true;
        burst(cx, cy, '#ffffff', 40, 420, 1);
        burst(cx, cy, SKIN.acts[c.act].color, 30, 340, 0.9);
        sparkle(cx, cy, 14, true);
        ringFx(cx, cy, SKIN.acts[c.act].color, 10, Math.min(W, H) * 0.42, 5, 0.7);
        G.shake = 10;
        SFX.gotcha();
      }
    } else if (!c.burst1 && c.t >= 0.5) { // no partner: the act card itself lands
      c.burst1 = true;
      ringFx(cx, H * 0.4, SKIN.acts[c.act].color, 8, Math.min(W, H) * 0.4, 4, 0.7);
      SFX.mega();
    }
    return;
  }

  tickEffects(dt);
  if (G.state === 'play') { G.playT += dt; statsPlayTick(dt); }
  // BOSS RUSH clock: sim dt in LIVE combat only — reveals returned above,
  // pause/results/drafts/ceremonies never reach this line
  if (G.rush && !G.rush.done && (G.state === 'play' || G.state === 'serve')) G.rush.t += dt;
  // AFT-021 P2: the trial/daily BRIEFING HOLD — while it runs, every hostile
  // clock is floored (no fire, no dives, no maneuvers; formations still fly)
  // and when it ends the trial notice retires so copy never sits over live
  // combat. Cooldown clamps only: the seeded RNG stream is untouched.
  if (G.engageHold > 0 && G.state === 'play') {
    G.engageHold -= dt;
    G.enemyShotCD = Math.max(G.enemyShotCD, 0.9);
    G.bossShotCD = Math.max(G.bossShotCD, 0.9);
    G.diveCD = Math.max(G.diveCD, 0.9);
    G.maneuverCD = Math.max(G.maneuverCD, 0.9);
    if (G.engageHold <= 0 && G.announce && G.announce.kind === 'trial') {
      G.announce.t = Math.min(G.announce.t, 0.01); // retire — combat begins
    }
  }
  // AFT-008 clock classifier: one cheap pass per frame — does a damageable
  // target or live objective exist (MEANINGFUL PROGRESS), and is hostile
  // threat live (ACTIVE THREAT)? Reveals freeze combat, so neither clock
  // runs under one. Classic takes no enemy fire — its "active threat" is a
  // live ball to keep. Phase-gated / dormant targets don't count as progress.
  // one cached list serves every friendly rule (traveler + woken Sibyls)
  G.friendlyList = G.bricks.some(b => b.friendly && !b.dead)
    ? G.bricks.filter(b => b.friendly && !b.dead) : null;
  if (G.state === 'play' && !G.reveal && G.runStats && G.runStats.cur) {
    let dmgable = false, hostileAlive = false;
    for (const b of G.bricks) {
      if (b.dead || b.barrier || b.crosser || b.friendly || b.dormant) continue;
      hostileAlive = true;
      if (!(b.phaseT > 0)) { dmgable = true; break; }
    }
    const prog = dmgable || !!(G.objective && !G.objective.done && !G.objective.failed);
    const active = G.mode === 'classic'
      ? G.balls.length > 0
      : (hostileAlive || G.enemyShots.length > 0);
    G.threatActive = active; // §9.6: survival clocks advance on THREAT time
    statsClockTick(dt, prog, active);
  } else G.threatActive = false;
  // ---- shooter modes (BLASTER / SPACE JUNKIE): hold FIRE to build a heavy
  // shot, release to fire. While a hold is pending or charging, normal fire
  // pauses so no stray bolt leaks out before the charged shot.
  G.chargeCD = Math.max(0, G.chargeCD - dt * weaponScale()); // AFT-021 P4: weapon clock
  let charging = false, chargedThisFrame = false;
  // CLASSIC joins the charge arc whenever its blaster is ARMED (laser
  // window, Mega, or an offense capstone) — the full Starfighter grammar:
  // hold to charge, resonance sweet-spot, overcharge cost, shell-cracking.
  if ((G.mode !== 'classic' || blasterArmed()) && G.state === 'play') {
    // A FIRE touch still down past the intent threshold promotes into a charge;
    // a quicker release is dispatched as one normal shot by input.js.
    if (touchFirePendingId !== null && inputNow() - touchFirePendingT >= TOUCH_CHARGE_HOLD_MS) {
      const heldMs = inputNow() - touchFirePendingT;
      chargeHeld = true; chargeTouchId = touchFirePendingId; touchFirePendingId = null;
      // AFT-021 P4: the charge arc measures from the PRESS — the promoted
      // hold credits its elapsed intent window instead of starting at zero,
      // so touch and desktop reach full charge in the same time.
      G.charge = Math.max(G.charge, Math.min(1, (heldMs / 1000) * weaponScale() / chargeFillTime()));
      G.chargeCur = { pressMs: +heldMs.toFixed(1), t0: G.time, fullS: null };
    }
    if (chargeHeld && G.overheat <= 0 && G.chargeCD <= 0) {
      charging = true;
      // COOLANT's shooter translation: a cooler barrel also charges faster.
      // AFT-021 P4: fill rides the WEAPON clock — the ratio between charge
      // time and bolt travel is constant at every speed setting.
      G.charge = Math.min(1, G.charge + dt * weaponScale() / chargeFillTime()); // ~1.1s to full (0.8 w/ Heavy Bolt — IMPACT owns charge)
      if (G.charge >= 1 && G.chargeCur && G.chargeCur.fullS == null) {
        G.chargeCur.fullS = +(((G.chargeCur.pressMs || 0) / 1000) + (G.time - G.chargeCur.t0)).toFixed(3);
        haptic('charge'); // one timing cue per hold: the shot is ready to release
        SFX.chargeFull(); // AFT-027: …and the same cue by ear
        if (SETTINGS.visualCues) shimmerFx(G.paddle.x, shipY() - 14, '#80ffea', 24); // the barrel tops out: a cyan ring
      }
      // RESONANCE (Milestone 2): the instant the charge tops out, a short
      // sweet-spot window opens (RESONANCE_WINDOW) — release inside it for
      // the resonant shot. Sitting on a full charge past ~1.4s OVERCHARGES:
      // the barrel slowly cooks, so hoarding the big shot has a real cost.
      if (G.charge >= 1) {
        G.chargeFullT += dt * weaponScale();
        // must OUTPACE passive cooling (~0.28/s) or hoarding is free —
        // net ≈ +0.12 heat/s: gentle, but a hot barrel will tip over
        if (G.chargeFullT > 1.4) addWeaponHeat(dt * weaponScale() * 0.4);
      }
    } else if (G.charge > 0) {
      fireCharge(G.charge, G.chargeFullT > 0 && G.chargeFullT <= resonanceWindow());
      chargedThisFrame = true;
      G.charge = 0; G.chargeCD = 0.25; G.chargeFullT = 0;
    }
  } else if (G.charge > 0) { G.charge = 0; G.chargeFullT = 0; }
  // Held desktop/CLASSIC fire keeps shooting. The optional shooter auto-fire
  // setting does the same without a held pointer, but yields immediately when
  // a FIRE-pad touch may be turning into (or is already) a charged shot.
  const autoFiring = G.mode !== 'classic' && !!SETTINGS.autoFire;
  // AFT-022 F1: the assist VENTS instead of overheating itself — a portrait
  // playtest logged seven lockouts in one hands-off Easy stage. Hysteresis:
  // lift off at AUTOFIRE_VENT_HEAT, resume at AUTOFIRE_RESUME_HEAT. Only the
  // assist's trigger is gated — held desktop fire, taps and charges remain
  // free to ride the barrel over the line on purpose.
  if (autoFiring) {
    if (G.autoVent) { if (G.heat <= AUTOFIRE_RESUME_HEAT) G.autoVent = false; }
    else if (G.heat >= AUTOFIRE_VENT_HEAT) G.autoVent = true;
  } else G.autoVent = false;
  const touchChargeIntent = touchFirePendingId !== null || chargeTouchId !== null;
  if (fireHeld && !charging && G.state === 'play') fireAction(true); // preserve desktop/CLASSIC held fire
  else if (autoFiring && !G.autoVent && !charging && !chargedThisFrame && !touchChargeIntent && G.state === 'play') fireAction(true);
  // SUPER SHIELD capstone: a floor-shield charge regrows on a timer.
  // IMMORTAL REACTOR's counterburst stalls regrowth briefly (its limiter).
  // AFT-008 §9.7: the capstone regen counts ACTIVE-THREAT seconds only and
  // regrows at most three charges per stage — reveal freezes, route choices
  // and cleared boards no longer manufacture shields
  if (G.state === 'play' && upgN('aegisX') && G.regenLockT <= 0
    && G.threatActive && (G.shieldRegenN || 0) < 3) {
    if (G.shieldCharges < shieldCap()) {
      G.shieldRegenT -= dt;
      if (G.shieldRegenT <= 0) {
        G.shieldRegenT = 10;
        G.shieldRegenN = (G.shieldRegenN || 0) + 1;
        if (tryShieldGain('regen')) { // AFT-021 P7: even the capstone rides the income budget
          SFX.shield();
          // capstone proc reads on the SHIP, not just as text: the bubble
          // flares green and a ring blooms outward as the charge regrows
          G.shieldFlash = Math.max(G.shieldFlash || 0, 0.8);
          buildPulse('aegisX');
          ringFx(G.paddle.x, shipY(), cbSafeColor('shieldGood'), 6, 52, 3, 0.4);
          shimmerFx(G.paddle.x, shipY(), cbSafeColor('shieldGood'));
        }
      }
    } else G.shieldRegenT = 10;
  }

  // one-time callout the first time the mega meter fills
  if (G.mega >= 1 && G.megaT <= 0 && !G.megaCalloutDone && G.state === 'play') {
    G.megaCalloutDone = true;
    setAnnounce('mega', '#ffd54f', lex('MEGA READY!'), lex(IS_TOUCH ? 'TAP THE GLOWING MEGA BUTTON TO UNLEASH' : 'PRESS E TO UNLEASH'), 2.6);
  }
  // EVERY time the meter fills: a restrained haptic + a ring pulse on the MEGA
  // button itself, so readiness registers without reading the corner meter
  {
    const megaReadyNow = G.mega >= 1 && G.megaT <= 0;
    if (megaReadyNow && !G.megaWasReady && G.state === 'play') {
      haptic('ready');
      if (IS_TOUCH) {
        const B = touchButtons();
        G.uiTouchPulse = { x: B.mega.x, y: B.mega.y, label: 'MEGA READY', t: 0.9, max: 0.9 };
      }
    }
    G.megaWasReady = megaReadyNow;
  }
  // ---- STARFIGHTER first-flight coach: each step completes on the action it
  // teaches. Steps 4 (orb) and 5 (mega) are contextual — they only surface
  // when their moment exists, and the coach retires quietly with the region
  // if that moment never comes. State mutates HERE; render only reads.
  {
    const jc = G.jCoach;
    if (jc && G.mode === 'junkie' && G.state === 'play' && !paused) {
      if (jc.doneT > 0) {
        jc.doneT -= dt;
        if (jc.doneT <= 0) { jc.step++; jc.doneT = 0; }
      } else {
        // horizontal only, above a per-frame dead-band: neither the ship's
        // settle into its band nor its idle sway may complete "drag to fly" —
        // only a real steer moves the ship more than a pixel a frame
        if (jc.lastX != null) {
          const dx = Math.abs(G.paddle.x - jc.lastX);
          // deliberate steering only: above walking pace, and not the fast
          // re-centering glide right after a hit (hurtHud = respawn window)
          if (dx > 2.5 && G.hurtHud <= 0) jc.moved += dx;
        }
        jc.lastX = G.paddle.x;
        const orbNow = !!(G.ballElement && G.ballElementT < 1000); // item override = orb collected
        const done =
          jc.step === 1 ? jc.moved > 150 :
          jc.step === 2 ? G.shotsFired >= 3 :
          jc.step === 3 ? (introOpen('coachCharge') && G.chargedEver) : // stage 1 teaches fly + fire only
          jc.step === 4 ? orbNow :
          jc.step === 5 ? G.megaT > 0 : true;
        if (done) jc.doneT = 0.9;
      }
    }
    // course complete — or the player has flown far enough without the
    // contextual moments — either way it never shows again
    if (jc && (jc.step > 5 || G.level >= 3)) {
      G.jCoach = null;
      saveStore(storeKey('jcoach'), 1);
    }
  }
  // every skin so seeded rand streams stay aligned across skins)
  G.splashCD -= dt;
  if (G.splashCD <= 0) {
    G.splashCD = 9 + gameRand() * 8;
    const karp = SKIN.id === 'pokemon' ? G.bricks.find(b => !b.dead && b.poke.id === 129) : null;
    if (karp && G.state === 'play') {
      karp.flash = 0.5;
      addFloater(karp.bx + G.fx, karp.by + G.fy - karp.h / 2 - 6, 'SPLASH! ...NOTHING HAPPENED', '#90a4ae', 11);
    }
  }

  // ---- element orbs: a calm, reliable way to fix a bad type matchup ----
  // they drift down slowly and only change your ball's element. When most of
  // the field resists your current element, one arrives quickly; otherwise
  // they show up now and then with something useful.
  G.elementOrbCD -= dt;
  // SPACE JUNKIE is BUILT on type-switching, so orbs flow much more freely
  // there (and two can be falling at once); elsewhere they stay a rescue
  const jkOrbs = G.mode === 'junkie';
  const orbsFalling = G.powerups.reduce((n, p) => n + (p.p.key === 'element' ? 1 : 0), 0);
  if (G.elementOrbCD <= 0 && G.state === 'play' && orbsFalling < (jkOrbs ? 2 : 1)) {
    const alive = G.bricks.filter(b => !b.dead && b.poke.id > 0);
    if (alive.length >= 4) {
      // in junkie the CURRENT attack type is what matters — walled off means
      // most of the field resists what you're firing right now
      const curEl = jkOrbs ? attackElement() : G.ballElement;
      const resisted = curEl ? alive.filter(b => typeResists(curEl, b.poke.t)).length : 0;
      const struggling = curEl && resisted >= alive.length * (jkOrbs ? 0.35 : 0.5);
      // orbs are a rescue mechanic, not a scheduled shower: quick when you're
      // genuinely walled off, otherwise scarce
      G.elementOrbCD = (struggling ? (jkOrbs ? 4 : 8) : jkOrbs ? 10 + gameRand() * 8 : 34 + gameRand() * 20)
        * (upgN('transfuse') ? 0.6 : 1); // PRISM: orbs flow faster
      if (struggling || gameRand() < (jkOrbs ? 0.7 : 0.22)) {
        // offer an element that's super effective against the dominant type
        const counts = {};
        for (const b of alive) counts[b.poke.t] = (counts[b.poke.t] || 0) + 1;
        const domType = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
        let cands = typeCounters(domType).filter(el => el !== curEl);
        let el;
        if (elementFams()) {
          // FAMILY skins: answer the biggest family on screen that the live
          // attack does not already beat — and offer nothing at all when the
          // player is already holding the right element (no filler orbs)
          const fc = {}, curF = typeFamily(curEl);
          for (const b of alive) { const f = typeFamily(b.poke.t); if (f) fc[f] = (fc[f] || 0) + 1; }
          const tgt = Object.entries(fc).sort((a, b) => b[1] - a[1]).map(e => e[0]).find(f => famBeats(curF) !== f);
          const w = tgt ? famWeakTo(tgt) : null;
          el = w && w !== curF ? famInfo(w).rep : null;
        } else el = cands.length ? cands[Math.floor(gameRand() * cands.length)] : 'normal';
        const orbX = 50 + gameRand() * (W - 100), orbRot = gameRand() * 6; // draws spent before the schedule gate
        if (el && introOpen('orbs')) G.powerups.push({ x: orbX, y: -20, vy: 62, p: { key: 'element', t: el }, rot: orbRot, orb: true });
      }
    } else {
      G.elementOrbCD = 8;
    }
  }

  updateDirector(dt);
  updateObjective(dt);
  // bonus crossers: straight harmless fly-bys — no formation slot, so the
  // separation solver and the overlap invariants never see them; escaping
  // off-screen retires them quietly (no faint, no reward)
  for (const br of G.bricks) {
    if (br.dead || !br.crosser) continue;
    const C = br.crosser;
    // COURIER flight patterns (owner request): sway = the calm classic,
    // weave = deep serpentine, dash = surge-and-stall, dive = a long swoop.
    // Dash's speed modulation averages ×1.0, so every pattern keeps the
    // same honest ~4.2s crossing. Plain crossers keep the original bob.
    const hx = C.pat === 'dash' ? 0.45 + 1.1 * (0.5 + 0.5 * Math.sin(G.time * 5.2 + C.bobPh)) : 1;
    br.bx += C.vx * hx * dt * ts;
    if (C.pat === 'weave') br.by += Math.sin(G.time * 2.4 + C.bobPh) * 210 * dt * ts;
    else if (C.pat === 'dive') br.by += Math.cos(G.time * 1.8 + C.bobPh) * 170 * dt * ts;
    else if (C.pat === 'sway') br.by += Math.sin(G.time * 3.2 + C.bobPh) * 60 * dt * ts;
    else br.by += Math.sin(G.time * 4 + C.bobPh) * 22 * dt * ts;
    // a courier never leaves the high band — the low band is the ship's
    if (br.courier) br.by = Math.max(86, Math.min(H * 0.5, br.by));
    if ((br.crosser.vx > 0 && br.bx > W + 80) || (br.crosser.vx < 0 && br.bx < -80)) {
      br.dead = true;
      // a RIFT COURIER that makes the far edge takes its shard with it
      if (br.courier) {
        if (G.secret.pendingShard === br.courier.shardIndex) G.secret.pendingShard = null;
        setAnnounce('alert', '#78909c', 'THE COURIER ESCAPED',
          'SHARD ' + (br.courier.shardIndex + 1) + '/3 IS GONE', 2.5,
          SKIN.secret.missWarn || 'MISS ANY PIECE AND THE NORMAL FINALE REMAINS');
        SFX.wall();
      }
    }
  }
  // PROTECT-objective FRIENDLY: its own gentle path beside the crosser fly-by —
  // never a formation slot, never the solver. 'cross' drifts bottom→top at
  // ~34 px/s (the escort must feel like a JOURNEY — ~17-20s across the band)
  // with a lateral bob (escort); 'hold' parks at W/2 (defend). The
  // escort's arrival + the defend's timer are resolved in updateObjective.
  for (const br of G.bricks) {
    if (br.dead || !br.friendly) continue;
    if (br.fpath === 'cross') {
      br.by -= 34 * dt * ts;
      br.bx = br.fbx0 + Math.sin(G.time * 1.4 + br.wobble) * 26;
    } else { // 'hold' — sits at station with a small breathing bob
      br.bx = br.fbx0 + Math.sin(G.time * 1.1 + br.wobble) * 8;
      br.by = br.f0y + Math.sin(G.time * 1.8 + br.wobble) * 6;
    }
  }
  // ---- SPACE JUNKIE squad maneuvers: every so often one flock does
  // something unexpected — startle-SCATTERS (the knot swells then contracts),
  // SURGES (rides its pattern nearly double-speed), or, deeper in, dips into
  // a RAID toward the ship band — then knits itself back into formation.
  if (G.mode === 'junkie' && G.state === 'play') {
    const regionsIn3 = Math.floor((G.level - 1) / STAGES);
    if (G.maneuver) {
      G.maneuver.t += dt * ts;
      if (G.maneuver.t >= G.maneuver.dur) {
        if (G.maneuver.kind === 'surge') {
          for (const br of G.bricks) if (br.flight && br.flight.sq === G.maneuver.sq && br.flight.spd0) {
            setFlightSpd(br.flight, br.flight.spd0); br.flight.spd0 = null; // ease back, no jump
          }
        }
        G.maneuver = null;
      }
    } else if (regionsIn3 >= 1 && (!G.encounter || G.encounter.t > 3)) {
      G.maneuverCD -= dt * ts;
      if (G.maneuverCD <= 0) {
        G.maneuverCD = 7 + gameRand() * 6;
        const sqs = [...new Set(G.bricks.filter(b => !b.dead && b.flight && b.flight.state === 2 && b.flight.sq != null)
          .map(b => b.flight.sq))];
        if (sqs.length) {
          const sq = sqs[Math.floor(gameRand() * sqs.length)];
          // a rigid RANK (sq 99) never scatters — ×1.8 about its centre
          // would throw its outer files off-screen; it SURGES its patrol
          const opts = ((G.encounter && G.encounter.rotary) || sq === 99) ? ['surge'] : ['scatter'];
          if (regionsIn3 >= 2) opts.push('raid');
          const mv = { sq, kind: opts[Math.floor(gameRand() * opts.length)], t: 0 };
          if (mv.kind === 'raid') {
            // dip the whole flock toward the ship band — capped so it never
            // crowds the ship's airspace
            const m0 = G.bricks.find(b => !b.dead && b.flight && b.flight.sq === sq);
            const allowed = m0 ? (PADDLE_Y() - 160) - (m0.flight.cy + m0.flight.ry) : 0;
            mv.dy = Math.max(0, Math.min(130, allowed));
            if (mv.dy < 30) mv.kind = 'scatter'; // no room below — startle instead
          }
          mv.dur = mv.kind === 'raid' ? 4.2 : mv.kind === 'scatter' ? 2.6 : 3;
          if (mv.kind === 'surge') {
            for (const br of G.bricks) if (!br.dead && br.flight && br.flight.sq === sq) {
              br.flight.spd0 = br.flight.spd;
              setFlightSpd(br.flight, br.flight.spd * 1.8); // phase-preserving — no teleport
            }
            tone(620, 0.16, 'sawtooth', 0.04, 260);
          } else {
            tone(mv.kind === 'raid' ? 240 : 460, 0.18, 'triangle', 0.045, mv.kind === 'raid' ? -120 : 180);
          }
          G.maneuver = mv;
        }
      }
    }
  }
  // ---- formation drift ----
  // ---- Space Junkie entrances: ranks pour in from off-screen, swooping on a
  // curve into their formation slot. They animate even during the serve, and
  // they're fair game to shoot mid-flight.
  // dozen patterns, each following the one ahead of it. Their moving slot
  // means divers rejoin the train wherever it's cycled to.
  // ---- SPACE JUNKIE encounter controller: the wave's ONE shared clock.
  // Formation-level morphs (breathe/relay/bloom/eclipse/orbit/blend) mutate
  // every squad's anchor/radii together, so multi-squad waves act as one
  // choreographed body instead of overlaid random patterns.
  if (G.mode === 'junkie' && G.encounter && (G.state === 'play' || G.state === 'serve')) {
    const E = G.encounter;
    E.t += dt * ts;
    const et = E.t;
    if (E.rotateAttack) { // late-act families ROTATE which role attacks
      const nSq = E.squads.length;
      if (nSq) E.attackSq = (Math.max(0, E.squads.findIndex(q => q.role === 'attacker')) + Math.floor(et / E.rotateAttack)) % nSq;
    }
    for (let s = 0; s < E.squads.length; s++) {
      const S = E.squads[s];
      let cx = S.cx0, cy = S.cy0, rx = S.rx0, ry = S.ry0, blend = 0;
      switch (E.morph) {
        case 'breathe': { // pincer: wings open wide, warn, close on the gap
          if (S.role !== 'core') {
            const b2 = 0.5 + 0.5 * Math.sin(et * 0.55);
            cx = W / 2 + (S.cx0 - W / 2) * (0.55 + 0.65 * b2);
            rx = S.rx0 * (0.8 + 0.4 * b2);
          }
          break;
        }
        case 'swapCy': { // relay: the two bodies exchange layers — and slide
          // AROUND each other laterally while crossing, never through
          if (E.squads.length >= 2) {
            const other = E.squads[s === 0 ? 1 : 0];
            const sw = 0.5 - 0.5 * Math.cos(et * Math.PI / 7); // full exchange every 7s
            cy = S.cy0 + (other.cy0 - S.cy0) * sw;
            cx += Math.sin(sw * Math.PI) * W * 0.13 * (s === 0 ? -1 : 1);
          }
          break;
        }
        case 'bloom': { // ring smoothly opens into petals and closes again —
          // contraction is capped so slots never pack tighter than daylight
          const b2 = 0.5 + 0.5 * Math.sin(et * 0.4);
          ry = S.ry0 * (0.72 + 0.45 * b2);
          rx = S.rx0 * (1.08 - 0.24 * b2);
          break;
        }
        case 'eclipse': { // rings align (radii converge), darken, separate
          // (a narrow phone has no radial room to spare — the rings there
          // lean toward each other instead of meeting)
          const e2 = Math.pow(Math.max(0, Math.sin(et * 0.3)), 2) * (W < 560 ? 0.3 : 1);
          if (S.role === 'wing') rx = S.rx0 * (1 - 0.28 * e2), ry = S.ry0 * (1 - 0.28 * e2);
          else if (S.role === 'core') rx = S.rx0 * (1 + 0.3 * e2), ry = S.ry0 * (1 + 0.3 * e2);
          break;
        }
        case 'orbit': { // the whole set of anchors slowly wheels as one vortex
          const midY = (E.openTop + E.floorY) / 2;
          const dx = S.cx0 - W / 2, dy = S.cy0 - midY;
          const a2 = et * 0.22, ca = Math.cos(a2), sa = Math.sin(a2);
          cx = W / 2 + dx * ca - dy * sa;
          cy = midY + dx * sa + dy * ca;
          break;
        }
        case 'blend': // mastery: the silhouette ITSELF morphs between kinds
          blend = 0.5 - 0.5 * Math.cos(et * Math.PI / 8); // full morph every 16s
          break;
      }
      // the RIGID body is what moves: a slow patrol glide (eased sine,
      // ~8s period, ~14% of the screen) plus the Galaga THROB — the whole
      // slot frame breathes ±5% on one squad-synced clock
      // ONE body: every squad shares the same patrol phase — concentric
      // families (carousel rings, eclipse, moons) must never drift apart
      // ONE motion per body (the "drunk" fix): the patrol is a single
      // lateral GLIDE that settles at each end — sin shaped through
      // u(1.5−u²/2), flat at the turnarounds, brisk through the middle —
      // and the throb rides the same clock at exactly 2:1, in phase for
      // every squad. It used to be three unrelated sines (x 0.75, y 0.5,
      // per-squad breath 1.4 + s·0.9): no beat ever repeated, so the
      // formation wandered a slow Lissajous instead of patrolling. A ROTARY
      // family's rotation IS its motion, so its patrol is halved.
      // THE SWING (owner: "expected a more drastic change"): a lattice body
      // sweeps as far as its airspace allows — out to ~11% of the screen,
      // not the old timid 7% — and SWOOPS as it crosses the middle, dipping
      // toward the pilot and rising to settle at each end: a pendulum, not
      // a drift. The reach is measured once per wave from the widest /
      // lowest squad so the whole encounter still moves as one body and can
      // never leave the screen or its floor.
      if (E.swingX == null) {
        let roomX = Infinity, roomY = Infinity;
        for (const q of E.squads) {
          roomX = Math.min(roomX, W / 2 - 24 - (Math.abs(q.cx0 - W / 2) + q.rx0 * 1.08));
          roomY = Math.min(roomY, E.floorY - (q.cy0 + q.ry0 * 1.08 + (q.rowDy || 0)));
        }
        E.swingX = Math.max(0, Math.min(W * 0.11, roomX)); // a body that already spans the screen holds still
        E.swingY = Math.max(0, Math.min(26, H * 0.035, roomY * 0.8));
      }
      const pu = Math.sin(et * 0.9);
      cx += pu * (1.5 - 0.5 * pu * pu) * (E.rotary ? W * 0.035 : E.swingX);
      if (!E.rotary) cy += (1 - pu * pu) * E.swingY;
      const breath = 1 + 0.04 * Math.cos(et * 1.8);
      rx *= breath; ry *= breath;
      if (S.silenceT > 0) S.silenceT = Math.max(0, S.silenceT - dt * ts);
      S.cx = cx; S.cy = cy; S.rx = rx; S.ry = ry; S.blend = blend;
    }
    // write the controller's frame into every member — one clock, one body
    for (const br of G.bricks) {
      if (br.dead || !br.flight) continue;
      const S = E.squads[br.flight.sq];
      if (!S) continue;
      const F = br.flight;
      F.cx = S.cx; F.cy = S.cy + (F.rowDy || 0); F.rx = S.rx; F.ry = S.ry; // rowDy: a phone squad's second rank
      F.kind2 = S.kind2; F.blend = S.blend || 0;
    }
  }
  // turning at the walls — living cover the flocks hide behind
  if (G.mode === 'junkie' && (G.state === 'play' || G.state === 'serve')) {
    for (const br of G.bricks) {
      if (br.dead || !br.barrier) continue;
      br.bx += br.barrier.vx * ts * dt;
      if (br.bx < 60) { br.bx = 60; br.barrier.vx = Math.abs(br.barrier.vx); }
      if (br.bx > W - 60) { br.bx = W - 60; br.barrier.vx = -Math.abs(br.barrier.vx); }
      br.hx = br.bx; br.hy = br.by;
    }
  }
  updateGauntletEntrance(dt);
  updateSentinels(dt, ts);
  // ---- THE GAUNTLET: three rounds per finale. Round 1 the sentinels hold
  // the arena; felling them wakes the LEGENDARY (and its wings); felling
  // the legendary summons the MYTHICAL — smaller, faster, wilder.
  // the finale beat clock excludes reveal freezes — beat time is combat time
  if (G.finale && G.state === 'play' && !G.reveal) G.finale.beatT += dt;
  updateFinaleDirector(dt);
  // the RAID owns its own progression — the round controller's dead-actor
  // checks would misread a format with no rounds at all
  if (G.gauntlet && G.state === 'play' && !(G.finale && G.finale.format === 'raid')) {
    const gj = G.gauntlet;
    if (gj.phase === 0 && !G.bricks.some(b => !b.dead && b.subBoss)) {
      gauntletWake();
    } else if (gj.phase === 1 && !G.bricks.some(b => !b.dead && b.isBoss)) {
      if (secretEligible() && !G.secret.shards[2] && !G.secret.offered[2]) {
        spawnRiftShard(2, W / 2, Math.max(120, H * 0.25));
      } else if (G.secret.pendingShard == null) gauntletSummonMythic();
    }
  }
  // ---- SPACE JUNKIE boss guards: two mirrored wing arcs TETHERED to the
  // legendary. They trail its sweeps, compress + reform through teleports,
  // exchange sides in phase 2, and become counter-rotating orbits in the
  // last stand — never an unrelated marching grid.
  if (G.mode === 'junkie' && (G.state === 'play' || G.state === 'serve')) {
    const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.dormant);
    if (boss) {
      if (boss.reformT > 0) boss.reformT = Math.max(0, boss.reformT - dt * ts);
      // phase 2+: wings periodically EXCHANGE sides along split verticals
      if ((boss.phase || 1) >= 2 && G.state === 'play') {
        G.guardSwapCD -= dt * ts;
        if (G.guardSwapCD <= 0) {
          G.guardSwapCD = 8;
          for (const br of G.bricks) {
            if (!br.dead && br.guard && br.guard.ring == null) br.guard.targetSide = -br.guard.targetSide;
          }
        }
      }
      for (const br of G.bricks) {
        if (br.dead || !br.guard) continue;
        const g2 = br.guard;
        // last stand: surviving wing guards become the OUTER orbit
        if (bossLastStand(boss) && g2.ring == null) g2.ring = 0;
        let tx, ty;
        if (g2.ring != null) {
          // counter-rotating orbits, centered on the boss EVERY update
          const a2 = (g2.idx / Math.max(1, g2.n)) * Math.PI * 2
            + (g2.side > 0 ? 0 : Math.PI)
            + G.time * (g2.ring ? 0.9 : -0.5);
          const R = g2.ring ? boss.w * 0.7 + 26 : boss.w * 0.95 + 64;
          tx = boss.bx + Math.cos(a2) * R;
          ty = boss.by + Math.sin(a2) * R * 0.7;
        } else {
          // mirrored wing arc slots relative to the boss anchor
          g2.sideF += (g2.targetSide - g2.sideF) * Math.min(1, dt * ts * 1.7);
          const u = (g2.idx + 0.5) / Math.max(1, g2.n);
          const spanX = Math.min(W * 0.07, 66) + u * Math.min(W * 0.11, 100);
          tx = boss.bx + g2.sideF * (boss.w * 0.55 + spanX);
          ty = Math.max(56, boss.by - 20 - Math.sin(u * Math.PI * 0.85) * (64 + u * 44))
            // crossing guards split into over/under lanes — never one center
            + (1 - Math.abs(g2.sideF)) * 96 * (g2.idx % 2 ? -1 : 1);
        }
        if (boss.reformT > 0) { // teleport: compress INTO the boss, then reform
          tx = boss.bx + (tx - boss.bx) * 0.12;
          ty = boss.by + (ty - boss.by) * 0.12;
        }
        // wing slots stay ON the battlefield: a boss hugging a screen edge
        // would otherwise park its outer wing past the edge, out of reach of
        // every upward bolt (bolts fire from inside the screen)
        tx = Math.max(28, Math.min(W - 28, tx));
        ty = Math.max(44, Math.min(H * 0.8, ty));
        const kk = Math.min(1, dt * ts * (boss.reformT > 0 ? 10 : 5));
        br.bx += (tx - br.bx) * kk;
        br.by += (ty - br.by) * kk;
        br.hx = br.bx; br.hy = br.by;
      }
      // the wings' slots are spaced by screen width — on a phone a whole
      // wing shares ~45px — so the guards themselves keep their distance
      // (measured: thousands of overlapping guard pair-frames per boss
      // fight). Not while they are compressing INTO a teleporting boss.
      if (!(boss.reformT > 0)) separateBossBodies(G.bricks.filter(b => !b.dead && !b.dormant && b.guard));
    } else {
      // ORPHANED WINGS fall with their legendary. Their anchor is gone (the
      // round's final boss felled mid-sweep), and an untethered guard simply
      // froze wherever its slot last was — which could be past the screen
      // edge, unhittable, silently blocking the every-brick-dead wave-clear
      // check: an empty-looking arena that never advances. Round transitions
      // are safe: the controller summons the next round's boss before this
      // block runs, so a live anchor exists on every mid-gauntlet frame.
      // (dormant wings are round-1 sleepers parked with their legendary —
      // they haven't entered the fight, so they're not orphans)
      for (const br of G.bricks) {
        if (!br.dead && br.guard && !br.dormant) damageBrick(br, 9999, br.bx + G.fx, br.by + G.fy);
      }
    }
  }
  if (G.state === 'play' || G.state === 'serve') {
    const tAbs = G.swayT * G.pathSpeed;
    for (const br of G.bricks) {
      if (br.dead || !br.flight) continue;
      const F = br.flight;
      if (F.state === 0) { // still boxed in the formation, waiting
        if (G.state === 'play' && G.swayT >= F.launch) {
          F.state = 1; F.t = 0;
          F.sx = br.bx + G.fx; F.sy = br.by + G.fy; // capture SCREEN pos at breakout
          shatterBox(br, br.bx + G.fx, br.by + G.fy); // the box VISIBLY shatters
          burst(br.bx + G.fx, br.by + G.fy, TYPE_COLORS[br.poke.t], 14, 200, 0.5);
          tone(560, 0.12, 'triangle', 0.04, 260);
        }
        continue;
      }
      // flightPos is absolute SCREEN space; strip the formation transform back
      // out so flyers ride their pattern in screen coords — immune to the
      // march's downward creep, so the breathing-room floor actually holds
      const pos = flightPos(F, tAbs);
      // masteryMorph: the formation SILHOUETTE itself eases between two
      // kinds (chevron→ring→phalanx) — blend the two paths per member
      if (F.kind2 && F.blend > 0.001) {
        const k0 = F.kind;
        F.kind = F.kind2;
        const p2 = flightPos(F, tAbs);
        F.kind = k0;
        pos.x += (p2.x - pos.x) * F.blend;
        pos.y += (p2.y - pos.y) * F.blend;
      }
      // squad maneuver post-transform: a startle-scatter swells the knot
      // around its own center; a raid eases the whole flock down and back
      const mv = G.maneuver;
      if (mv && F.sq === mv.sq) {
        // 0→1→0: the half-sine, FEATHERED over its first and last 15% so
        // the squad leaves and rejoins formation from rest. (The bare
        // half-sine started and ended at full speed — a velocity snap at
        // both ends of every scatter and raid.)
        const mu = Math.min(1, mv.t / mv.dur);
        const fe = q => { const x = Math.max(0, Math.min(1, q / 0.15)); return x * x * (3 - 2 * x); };
        const pr = Math.sin(Math.PI * mu) * fe(mu) * fe(1 - mu);
        if (mv.kind === 'scatter') {
          pos.x = F.cx + (pos.x - F.cx) * (1 + 0.8 * pr);
          pos.y = F.cy + (pos.y - F.cy) * (1 + 0.8 * pr);
        } else if (mv.kind === 'raid') pos.y += mv.dy * pr;
      }
      // SPACE JUNKIE entrance TRAIN: riders follow the squad's swooping
      // spline nose-to-tail (firing on the way), then PEEL into their slot
      // with a spring settle — the formation visibly assembles itself
      if (F.inDelay != null && G.encounter) {
        const S2 = G.encounter.squads[F.sq];
        const pIn = (G.encounter.t - F.inDelay) / (F.inDur || 2.8);
        if (S2 && pIn < 1) {
          if (pIn <= 0) { // waiting off-screen at the spline's mouth
            pos.x = S2.e0x + S2.inSide * 40; pos.y = S2.e0y;
          } else if (pIn < 0.72) { // the swoop: corner → across → up
            const q2 = pIn / 0.72, u2 = 1 - q2;
            pos.x = u2 * u2 * S2.e0x + 2 * u2 * q2 * S2.e1x + q2 * q2 * S2.e2x;
            pos.y = u2 * u2 * S2.e0y + 2 * u2 * q2 * S2.e1y + q2 * q2 * S2.e2y;
          } else { // peel: formation edge → slot, slight overshoot, settle
            const u = (pIn - 0.72) / 0.28;
            const eb = 1 + 2.3 * Math.pow(u - 1, 3) + 1.3 * Math.pow(u - 1, 2);
            pos.x = S2.e2x + (pos.x - S2.e2x) * eb;
            pos.y = S2.e2y + (pos.y - S2.e2y) * eb;
          }
        } else { F.inDelay = null; F.entering = false; }
      }
      if (F.state === 1) { // breaking out: glide from the wall onto the pattern
        F.t += dt * ts;
        // negative t = a stream rider still holding off-screen for its turn
        const p = Math.max(0, Math.min(1, F.t / 1.35));
        const q = 1 - Math.pow(1 - p, 2);
        br.hx = (F.sx + (pos.x - F.sx) * q) - G.fx;
        br.hy = (F.sy + (pos.y - F.sy) * q) - G.fy;
        if (p >= 1) F.state = 2;
      } else {
        br.hx = pos.x - G.fx; br.hy = pos.y - G.fy;
      }
      if (!br.entry && !br.dive) { br.bx = br.hx; br.by = br.hy; }
    }
    // ---- flyers NEVER overlap. A proper little constraint solver: several
    // full-projection passes push any two sprites out to a minimum spacing.
    // When a pattern tries to converge (vortex contracting, star pinching
    // through its center), the flock packs into a crisp, non-overlapping knot
    // instead of a blob. Runs in EVERY mode now — so classic/blaster flyers no
    // longer bump each other either. In the walled modes it clamps to the open
    // band below the wall so a push can't shove a flyer into the static bricks.
    {
      const fl = [];
      for (const br of G.bricks) {
        // state 1 (still gliding in) is EXCLUDED: entering riders trail
        // nose-to-tail from one edge point, so the solver shoved them apart
        // every frame while the glide lerp snapped them back — a visible
        // jitter on every wave entrance. Entries are transient; the overlap
        // invariant (and its test) covers settled flyers (state 2).
        // (Authored choreography used to be EXEMPT here on the theory that it
        // "holds its own clean slots". Measured across the campaign (AFT-029)
        // it does not — nested and neighbouring squads stood up to 79px inside
        // each other on most stages, on every screen size; only the one
        // family the suite happened to fly was clean. Every settled flyer is
        // solved now. The warm-started, eased solve keeps rigid bodies rigid:
        // a static clash settles into a static offset, not a jostle.)
        if (!br.dead && br.flight && br.flight.free) continue; // skin-authored spacing
        if (!br.dead && br.flight && br.flight.state >= 2 && !br.dive && !br.entry && !br.flight.entering) fl.push(br);
        // A rider that just LEFT the solver (its squad's maneuver ended)
        // still carries the offset the solver built. It used to be dropped
        // in one frame — every rider in the squad snapped ~10px back onto
        // its slot the instant a scatter/raid finished. Drain it instead.
        else if (!br.dead && br.flight && br.flight.state >= 2 && !br.dive && !br.entry && (br.sepX || br.sepY)) {
          const kd = 1 - Math.min(1, dt * ts * 5);
          br.sepX *= kd; br.sepY *= kd;
          if (Math.abs(br.sepX) + Math.abs(br.sepY) < 0.05) { br.sepX = 0; br.sepY = 0; }
          br.bx += br.sepX; br.by += br.sepY;
        }
      }
      const gr = G.mode !== 'junkie' ? G.gridRect : null;
      // SPACE JUNKIE separation is SMOOTHED: pushes build into a per-rider
      // offset that eases in AND out — so when a neighbour dies, the released
      // pressure drains over ~0.4s instead of snapping the survivor sideways
      // (EVERY mode is WARM-STARTED since the motion pass: BLASTER ran the
      // solver cold from the raw slots each frame, and wherever a late
      // pattern crowded its riders the push order flipped from frame to
      // frame — measured as riders vibrating between five or six positions
      // ~15px apart. Starting from last frame's answer keeps the solution
      // coherent. The walled modes still take the solver's output EXACTLY
      // (k2 = 1 below): easing it let patterns blob, and the wall rule is
      // re-applied after the blend, so flyer↔wall stays a strict zero.)
      const eased = true;
      if (eased) {
        for (const br of fl) {
          br.sepPX = br.sepX || 0; br.sepPY = br.sepY || 0; // last frame's offset, before the decay probe
          br.sepX = br.sepPX * (1 - Math.min(1, dt * ts * 2.5));
          br.sepY = br.sepPY * (1 - Math.min(1, dt * ts * 2.5));
          br.slotX = br.bx; br.slotY = br.by;
          br.bx += br.sepX; br.by += br.sepY;
        }
      }
      if (fl.length > 1) {
        for (let it = 0; it < 12; it++) {
          let moved = false;
          for (let i = 0; i < fl.length; i++) {
            for (let j = i + 1; j < fl.length; j++) {
              const a = fl[i], b2 = fl[j];
              // 0.7: sprites draw at ~1.25× their hitbox, so anything tighter
              // than 1.4× min-dimension still LOOKS like an overlap
              const minD = (Math.min(a.w, a.h) + Math.min(b2.w, b2.h)) * 0.7;
              let dx = b2.bx - a.bx, dy = b2.by - a.by;
              let d = Math.hypot(dx, dy);
              if (d < minD) {
                if (d < 0.01) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; }
                const push = (minD - d) / 2;
                a.bx -= dx / d * push; a.by -= dy / d * push;
                b2.bx += dx / d * push; b2.by += dy / d * push;
                moved = true;
              }
            }
          }
          // keep any flyer a push nudged INTO the static wall below it — done
          // INSIDE the loop so the NEXT pass re-spreads them along the wall's
          // underside instead of stacking on one line. 'square' loops around
          // the wall legitimately, so it's never inside the rect.
          // no push may shove a rider off the screen edge
          if (G.mode === 'junkie') {
            for (const br of fl) {
              const lo = br.w / 2 + 3 - G.fx, hi = W - br.w / 2 - 3 - G.fx;
              if (br.bx < lo) { br.bx = lo; moved = true; } else if (br.bx > hi) { br.bx = hi; moved = true; }
            }
          }
          if (gr) {
            for (const br of fl) {
              if (Math.abs(br.bx - gr.cx) < gr.hw + br.w / 2 &&
                  br.by + br.h / 2 > gr.top && br.by - br.h / 2 < gr.bottom) {
                br.by = gr.bottom + br.h / 2 + 4; moved = true;
              }
            }
          }
          if (!moved) break;
        }
      }
      if (eased) { // blend the raw pushes into the persistent offset
        // the build rate RAMPS over a maneuver's first 0.35s: choreographed
        // squads only enter the solver when a maneuver begins, and at full
        // rate that admission was itself a ~3px kick across the whole wave
        const mvRamp = G.maneuver ? Math.min(1, 0.15 + G.maneuver.t / 0.35) : 1;
        const k2 = G.mode !== 'junkie' ? 1 : Math.min(1, dt * ts * 14) * mvRamp;
        for (const br of fl) {
          const wantX = br.bx - br.slotX, wantY = br.by - br.slotY;
          // The solve started from a slightly DECAYED copy of last frame's
          // offset (the release probe). If the answer is no larger than
          // what the rider already held, take it exactly: a standing clash
          // holds its full separation (the old blend-from-the-decayed-value
          // settled at ~88% of it — every persistent neighbour sat a few px
          // inside the other, forever), and a released one drains at the
          // probe's rate. Only GROWTH is eased.
          if (Math.hypot(wantX, wantY) <= Math.hypot(br.sepPX || 0, br.sepPY || 0) + 0.01) {
            br.sepX = wantX; br.sepY = wantY;
          } else {
            br.sepX = (br.sepPX || 0) + (wantX - (br.sepPX || 0)) * k2;
            br.sepY = (br.sepPY || 0) + (wantY - (br.sepPY || 0)) * k2;
          }
          br.bx = br.slotX + br.sepX;
          br.by = br.slotY + br.sepY;
          // the blend may leave a rider a hair inside the static wall the raw
          // pass had just cleared it from — the wall wins, immediately
          if (gr && Math.abs(br.bx - gr.cx) < gr.hw + br.w / 2 &&
              br.by + br.h / 2 > gr.top && br.by - br.h / 2 < gr.bottom) {
            br.by = gr.bottom + br.h / 2 + 4; br.sepY = br.by - br.slotY;
          }
          // …and STARFIGHTER never leaves a rider past the screen edge (an
          // authored phase offset or a push can seat a slot out there)
          if (G.mode === 'junkie') {
            const lo = br.w / 2 + 3 - G.fx, hi = W - br.w / 2 - 3 - G.fx;
            if (br.bx < lo) { br.bx = lo; br.sepX = br.bx - br.slotX; } else if (br.bx > hi) { br.bx = hi; br.sepX = br.bx - br.slotX; }
          }
        }
      }
    }
  }
  // sealed stations (the duel's stood-down paladins, the chase's sealed
  // vessels) freeze wherever their patrol left them — often on each other
  if (G.mode === 'junkie' && G.finale && (G.state === 'play' || G.state === 'serve')) {
    separateBossBodies(G.bricks.filter(b => !b.dead && !b.dormant && (b.gridTerminal || b.vesselSealed)));
  }
  if (G.state === 'play' || G.state === 'serve') {
    for (const br of G.bricks) {
      if (br.dead || !br.entry) continue;
      const e = br.entry;
      e.t -= dt * ts;
      if (e.t > 0) { br.bx = e.sx; br.by = e.sy; continue; }
      const p = Math.min(1, -e.t / e.dur);
      const q = 1 - Math.pow(1 - p, 2.2); // ease out into the slot
      // straight eased glide from above — the old 150px swoop-over-the-top,
      // layered with the render bob, read as fast/stuttery on wave 1
      br.bx = e.sx + (br.hx - e.sx) * q;
      br.by = e.sy + (br.hy - e.sy) * q;
      if (p >= 1) { br.entry = null; br.settleT = 0; } // bob fades IN after landing
    }
  }
  if (G.state === 'play' && G.bossIntro <= 0) {
    G.swayT += dt * ts;
    const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.dormant);
    const mt = G.motionTier;
    const style = G.motionStyle;
    const alive = G.bricks.filter(b => !b.dead).length;
    const total = G.bricks.length;
    const thin = total > 0 ? 1 + (1 - alive / total) * 2.2 * preset().descent : 1;
    // ---- GALAXIAN MARCH — only on boss waves now. Everywhere else the boxed
    // motion in their own patterns; the wall never marches or descends, so a
    // flyer's pattern can never drift into it.
    if (!G.blocksStatic) {
      let minX = Infinity, maxX = -Infinity;
      for (const br of G.bricks) {
        if (br.dead || br.isBoss || br.dive || br.entry || br.dormant || br.guard || br.barrier || br.subBoss || flying(br)) continue;
        minX = Math.min(minX, br.hx - br.w / 2);
        maxX = Math.max(maxX, br.hx + br.w / 2);
      }
      if (minX < Infinity) {
        const lo = 8 - minX, hi = W - 8 - maxX;
        // capped so late-game never turns into a blur
        const marchV = Math.min(105, (24 + d.descent * 4.5) * Math.min(thin, 2));
        G.fx += G.marchDir * marchV * ts * dt;
        // gentle steps: pressure builds over minutes, not seconds
        const stepDown = Math.min(G.brickH * 0.35, 6 + d.descent * 0.6);
        if (G.fx >= hi && G.marchDir > 0) { G.fx = hi; G.marchDir = -1; G.fy += stepDown; tone(70, 0.1, 'sine', 0.045); }
        else if (G.fx <= lo && G.marchDir < 0) { G.fx = lo; G.marchDir = 1; G.fy += stepDown; tone(70, 0.1, 'sine', 0.045); }
      }
      G.fy += d.descent * 0.07 * thin * ts * dt; // whisper of constant pressure
      // THE FLIGHT GAME HAS NO DANGER LINE for its station-keeping finale
      // actors (AFT-021 P9 exempted row<0 from it), so nothing ever pushed
      // this drift back there: a long finale sank its bosses a few px every
      // second until they passed BELOW the ship, where no shot can reach —
      // the stage then never ended. Measured (pacing step 5 attribution):
      // the chase's linked pair at y=2500-5000 on a 900px screen, in the
      // pre-change control too. The drift is now BOUNDED in the flight game:
      // the whisper of pressure stays, the unwinnable sink is gone.
      if (G.mode === 'junkie' && G.fy > H * 0.16) G.fy = H * 0.16;
    }
    // ---- choreography rides ON TOP of the march. Boss guards instead
    // ripple in rings around their legendary, who patrols its arena.
    if (boss) {
      // every legendary OWNS its arena differently (SKIN.bossStyle, data.js) —
      // the patrol widens and quickens with each phase either way
      const bp = boss.phase || 1;
      const t2 = G.swayT, sp2 = 0.45 + bp * 0.22;
      const jk3 = G.mode === 'junkie';
      const yAmp = jk3 ? 1 : 0.45; // classic keeps clear of its guard wall
      const style = boss.secretBoss ? 'maxrift' : boss.mythic
        ? (SKIN.mythicBattleStyles[boss.poke.id] || 'mythic') : (SKIN.bossStyle[boss.poke.id] || 'anchor');
      switch (style) {
        case 'infinity': // a wide figure-eight through mid-air
          // THE HUNT (Lugia, phase 2+): tighten the patrol by chasing the
          // pilot's x with a soft lerp of the pattern center — the pilot can no
          // longer camp one lane. Guard wings re-tether automatically.
          if (jk3 && bp >= 2) {
            const hlim = boss.w / 2 + 30;
            boss.hx += (G.paddle.x - G.fx - boss.hx) * 0.4 * dt;
            boss.hx = Math.max(hlim, Math.min(W - hlim, boss.hx));
          }
          boss.bx = boss.hx + Math.sin(t2 * sp2) * W * (0.16 + bp * 0.02);
          boss.by = boss.hy + (30 + Math.sin(t2 * sp2 * 2) * 52) * yAmp;
          break;
        case 'serpent': // threads a long slow wave across the whole width
          boss.bx = boss.hx + Math.sin(t2 * (0.3 + bp * 0.14)) * W * 0.3;
          boss.by = boss.hy + Math.sin(t2 * (0.9 + bp * 0.2)) * 40 * yAmp;
          break;
        case 'bastion': // locked mid-arena — the fight comes to YOU
          boss.bx = boss.hx + Math.sin(t2 * 0.2) * 30;
          boss.by = boss.hy + (jk3 ? 64 : 22) + Math.sin(t2 * 0.35) * 12 * yAmp;
          break;
        case 'flank': // slams flank to flank, hanging low at each turn
          boss.bx = boss.hx + Math.tanh(Math.sin(t2 * 0.35) * 2.4) * W * (0.24 + bp * 0.03);
          boss.by = boss.hy + Math.abs(Math.cos(t2 * 0.35)) * 46 * yAmp;
          break;
        case 'swoop': // predator dives along a deep V, corner to corner
          boss.bx = boss.hx + Math.sin(t2 * sp2) * W * 0.26;
          boss.by = boss.hy + Math.abs(Math.sin(t2 * sp2)) * (jk3 ? 92 : 52);
          break;
        case 'phase': // dreamlike lissajous glide between moon stations
          boss.bx = boss.hx + Math.sin(t2 * 0.3) * W * 0.24;
          boss.by = boss.hy + (Math.cos(t2 * 0.6) * 36 + 16) * yAmp;
          break;
        case 'perimeter': // rides the top rim end to end
          boss.bx = W / 2 - G.fx + Math.sin(t2 * (0.3 + bp * 0.06)) * W * 0.38;
          boss.by = boss.hy - 16;
          break;
        case 'charge': // tears back and forth at full sprint
          boss.bx = boss.hx + Math.sin(t2 * (0.75 + bp * 0.25)) * W * 0.3;
          boss.by = boss.hy + Math.abs(Math.sin(t2 * 1.5)) * 26 * yAmp;
          break;
        case 'mythic': // erratic, dreamlike — never where you left it
          boss.bx = boss.hx + Math.sin(t2 * 1.1) * W * 0.2 + Math.sin(t2 * 2.3) * 40;
          boss.by = boss.hy + (Math.sin(t2 * 1.7) * 36 + Math.sin(t2 * 0.6) * 16) * yAmp;
          break;
        case 'orbit':
          boss.bx = boss.hx + Math.cos(t2 * (0.75 + bp * 0.12)) * W * 0.2;
          boss.by = boss.hy + Math.sin(t2 * (0.75 + bp * 0.12)) * 70; break;
        case 'flutter':
          boss.bx = boss.hx + Math.sin(t2 * 1.7) * W * 0.16;
          boss.by = boss.hy + Math.sin(t2 * 3.4) * 42 + Math.cos(t2 * 0.5) * 24; break;
        case 'starfall':
          boss.bx = boss.hx + Math.sin(t2 * 0.8) * W * 0.27;
          boss.by = boss.hy + Math.abs(Math.sin(t2 * 1.6)) * 82; break;
        case 'ambush':
          boss.bx = boss.hx + Math.tanh(Math.sin(t2 * 0.72) * 3.2) * W * 0.3;
          boss.by = boss.hy + Math.cos(t2 * 1.44) * 28; break;
        case 'burst':
          boss.bx = boss.hx + Math.sin(t2 * (1.3 + bp * 0.18)) * W * 0.3;
          boss.by = boss.hy + Math.abs(Math.cos(t2 * 2.6)) * 48; break;
        case 'crystal':
          boss.bx = boss.hx + Math.round(Math.sin(t2 * 0.55) * 2) * W * 0.13;
          boss.by = boss.hy + Math.sin(t2 * 1.1) * 24; break;
        case 'brawler':
          boss.bx = boss.hx + Math.tanh(Math.sin(t2 * 1.25) * 2.5) * W * 0.25;
          boss.by = boss.hy + Math.abs(Math.sin(t2 * 2.5)) * 96; break;
        case 'vine':
          boss.bx = boss.hx + Math.sin(t2 * 0.55) * W * 0.28;
          boss.by = boss.hy + Math.sin(t2 * 1.1 + Math.sin(t2 * 0.4)) * 58; break;
        case 'trick':
          boss.bx = boss.hx + Math.sin(t2 * 1.9) * Math.cos(t2 * 0.37) * W * 0.28;
          boss.by = boss.hy + Math.sin(t2 * 2.3) * 50; break;
        case 'maxrift':
          boss.bx = boss.hx + Math.sin(t2 * 0.65) * W * 0.18;
          boss.by = boss.hy + Math.sin(t2 * 1.3) * 38 + Math.cos(t2 * 0.43) * 20; break;
        default: // 'anchor' — the classic high, imperious patrol
          boss.bx = boss.hx + (mt >= 1 || bp >= 2
            ? Math.sin(t2 * sp2) * Math.min(90 + bp * 26, W * (0.07 + bp * 0.02))
            // classic drops boss fire/abilities, so keep an anchor boss alive with a calm phase-1 drift
            : (G.mode === 'classic' ? Math.sin(t2 * 0.55) * Math.min(70, W * 0.05) : 0));
      }
    }
    for (const br of G.bricks) {
      if (br.dead || br.isBoss || br.entry || br.guard || br.barrier || br.subBoss) continue; // guards/barriers/sentinels have their own controllers
      // GALAGA DIVE: peel off, swoop at the paddle, fire, loop back home
      if (br.dive) {
        const dv = br.dive;
        dv.t += dt * ts;
        // butterfly veer: the descent tracks the player's CURRENT position
        if (dv.t / dv.dur < 0.5) dv.tx += ((G.paddle.x - G.fx) - dv.tx) * Math.min(1, dt * ts * 0.9);
        const p = Math.min(1, dv.t / dv.dur);
        const lowY = PADDLE_Y() - 130 - G.fy;
        // ONE committed move in three beats, each starting and ending at
        // rest (smoothstep), so there is no velocity snap anywhere:
        //   WIND-UP + DIVE — peels out of its slot and swoops down a cubic;
        //   HANG — holds the low line for a beat, drifting across the target
        //          while it fires (the tell you aim at);
        //   CLIMB — curls away and decelerates back into its slot.
        // (Was two quadratics meeting in a hard V at the bottom, leaving the
        // slot at full speed and stopping dead on return — three velocity
        // snaps per dive.) Both low handles sit ON lowY, so the curve's hull —
        // and therefore the diver — can never dip below the cap.
        const ss = q => q * q * (3 - 2 * q);
        const bez = (a, b, c2, d2, q) => { const u = 1 - q; return u * u * u * a + 3 * u * u * q * b + 3 * u * q * q * c2 + q * q * q * d2; };
        const hang = Math.min(40, W * 0.09) * dv.dir, lead = 70 * dv.dir;
        if (p < 0.42) {
          const q = ss(p / 0.42);
          br.bx = bez(br.hx, br.hx + dv.dir * 120, dv.tx - hang - lead, dv.tx - hang, q);
          br.by = bez(br.hy, br.hy - 30, lowY, lowY, q);
        } else if (p < 0.58) {
          br.bx = dv.tx - hang + 2 * hang * ss((p - 0.42) / 0.16);
          br.by = lowY;
        } else {
          const q = ss((p - 0.58) / 0.42);
          br.bx = bez(dv.tx + hang, dv.tx + hang + lead, br.hx - dv.dir * 90, br.hx, q);
          br.by = bez(lowY, lowY, br.hy + (lowY - br.hy) * 0.3, br.hy, q);
        }
        if (!dv.shot && p > 0.42 && G.mode !== 'classic') { // one aimed shot at the bottom of the swoop (never in calm BREAKER)
          dv.shot = true;
          const sx2 = br.bx + G.fx, sy2 = br.by + G.fy + br.h / 2;
          const ang = Math.atan2(shipY() - sy2, G.paddle.x - sx2);
          const sp2 = (240 + d.lv * 14) * d.shotSpeed;
          G.enemyShots.push({ x: sx2, y: sy2, vx: Math.cos(ang) * sp2, vy: Math.sin(ang) * sp2, type: br.poke.t });
          SFX.enemyShot();
        }
        if (p >= 1) { br.dive = null; br.bx = br.hx; br.by = br.hy; }
        continue;
      }
      if (flying(br)) continue; // flyers are positioned by their pattern
      if (br.crosser) continue; // bonus crossers own their fly-by path
      if (br.friendly) continue; // protect-objective allies own their own path
      let ox = 0, oy = 0;
      if (G.blocksStatic) {
        // Slider behaviors are the exception to the anchored wall: they move
        // only along a short rail and never turn into free-flying enemies.
        const sliding = br.behavior === 'shift' || br.behavior === 'volatile';
        br.bx = br.hx + (sliding ? Math.sin(G.time * 1.45 + (br.behaviorPhase || 0)) * Math.min(30, br.w * 0.32) : 0);
        br.by = br.hy;
        continue;
      }
      if (boss && mt >= 1) { // rings radiating from the boss (regions 3-9)
        const dist = Math.hypot(br.hx - boss.bx, br.hy - boss.hy);
        oy = Math.sin(G.swayT * 1.5 - dist * 0.02) * Math.min(11, br.h * 0.2);
        if (mt >= 2) ox = Math.sin(G.swayT * 0.8 + br.row * 0.9) * Math.min(14, br.w * 0.16);
      } else if (style === 'serpent') { // early-boss guards (mt 0) slide in rows
        ox = Math.sin(G.swayT * 0.9 + br.row * 0.85) * Math.min(38, G.brickW * 0.8);
      }
      // (the static-wall redesign made the old colwave/split/breathe/swirl/free
      //  sway styles unreachable — non-boss walls never sway, and mt>=1 bosses
      //  use the ring branch above — so they were removed. Only 'serpent' on a
      //  region-1/2 boss's guards still uses this path.)
      br.bx = br.hx + ox;
      br.by = br.hy + oy;
    }
    // Galaga peel-offs: from mid-journey on, enemies dive at you.
    // Deeper in the journey, several break formation AT ONCE.
    if (G.divers) {
      G.diveCD -= dt * ts;
      if (G.diveCD <= 0) {
        const regionsIn2 = Math.floor((G.level - 1) / STAGES);
        // choreographed waves pick their divers from the designated attacker
        // squad, so the rest of the formation stays a stable frame of reference
        const jk2 = G.mode === 'junkie';
        const maxDivers = jk2 ? (regionsIn2 >= 7 ? 2 : 1) : 1 + Math.floor(regionsIn2 / 3);
        const diving = G.bricks.filter(b => !b.dead && b.dive).length;
        G.diveCD = Math.max(2.2, 7 - regionsIn2 * 0.5) * (0.7 + gameRand() * 0.5);
        if (diving < maxDivers &&
            // no peel-offs while a junkie encounter is still floating in
            !(jk2 && G.encounter && G.encounter.t < 4)) {
          let pool2 = G.bricks.filter(b => !b.dead && !b.isBoss && !b.armored && !b.entry && !b.dive && !b.guard && !b.barrier);
          if (jk2 && G.encounter && G.encounter.attackSq >= 0) {
            const att = pool2.filter(b => b.flight && b.flight.sq === G.encounter.attackSq);
            if (att.length) pool2 = att;
          }
          if (pool2.length) {
            const dvb = pool2[Math.floor(gameRand() * pool2.length)];
            if (!flying(dvb) && !dvb.bare) {
              // the peel-off SHATTERS its box — nothing dives as a full brick
              dvb.bare = true;
              shatterBox(dvb, dvb.bx + G.fx, dvb.by + G.fy);
              burst(dvb.bx + G.fx, dvb.by + G.fy, TYPE_COLORS[dvb.poke.t], 12, 190, 0.5);
            }
            dvb.dive = {
              t: 0, dur: 2.9, dir: gameRand() < 0.5 ? -1 : 1,
              tx: Math.max(60, Math.min(W - 60, G.paddle.x - G.fx + (gameRand() - 0.5) * 160)),
            };
            tone(320, 0.2, 'sawtooth', 0.045, 220); // peel-off screech
          }
        }
      }
    }
    let lowest = -Infinity;
    // AFT-021 P9 (playtest find): STARFIGHTER has no descending wall — its
    // finale actors that hold station without a flight slot (raid captains
    // row −2, props row ≤ −3, the bound mythic) are formations, and on a
    // 375-tall landscape they sat "past the line" forever, spamming
    // warnings and taking phantom lives. The walled modes keep the full
    // check: their bosses and sentinels genuinely march.
    for (const br of G.bricks) {
      if (br.dead || br.dive || flying(br)) continue;
      if (br.crosser || br.friendly || br.stoodDown || br.gridTerminal) continue;
      if (G.mode === 'junkie' && br.row < 0) continue;
      lowest = Math.max(lowest, br.by + G.fy + br.h / 2);
    }
    if (lowest > DANGER_Y()) {
      G.fy -= G.brickH * 3.5;
      if (!G.dangerWarned) { // first crossing per wave is a free warning
        G.dangerWarned = true;
        addFloater(W / 2, H / 2, 'PUSHED THEM BACK!', '#ffd54f', 26);
        G.shake = 10; flashFx(0.15, '255,213,79');
        SFX.enrage();
      } else {
        addFloater(W / 2, H / 2, 'THEY GOT TOO CLOSE!', '#ff5252', 26);
        loseLife('BRICKS REACHED THE DANGER LINE');
        return;
      }
    }
  }

  // every system that writes positions has run — settle the sprite kinematics
  // AFT-021 P3: bosses, sentinels and mythics live inside the COMBAT-SAFE
  // viewport, not raw W×H — the fight can never sit under the HUD bar or
  // the goal-pill band (the 375-tall landscape audit finding). Applied
  // after all motion each frame, so authored patterns keep their shape and
  // simply ride a floored ceiling. Entrances/reveal flights are exempt
  // (they may sweep in from anywhere; the clamp owns them once they land).
  if ((G.state === 'play' || G.state === 'serve') && typeof combatSafeRect === 'function') {
    const SR0 = combatSafeRect(), safeTop = SR0.bossY0;
    for (const br of G.bricks) {
      if (br.dead || br.dormant || br.crosser) continue;
      if (!(br.isBoss || br.subBoss || br.mythic || br.secretBoss)) continue;
      if (br.gauntletEntering || br.entry || (br.flight && br.flight.entering)) continue;
      // tall phones clamp the DRAWN body (a Sovereign draws at
      // max(w·1.15, h·1.9) with ~20% transparent margin), not the hitbox
      const half = SR0.tall && br.bare !== false ? Math.max(br.h * 0.5, Math.max(br.w * 1.15, br.h * 1.9) * 0.4) : br.h * 0.5;
      const minY = safeTop - G.fy + half;
      if (br.by < minY) br.by = minY;
      // …and the X axis: an authored sweep may leave the screen, but a
      // boss-class actor can never SETTLE off it (a measured hourglass
      // Regent drifted to x = −161 and held its hp for ten minutes)
      const sr = combatSafeRect();
      const minX = sr.x0 - G.fx + br.w * 0.4, maxX = sr.x1 - G.fx - br.w * 0.4;
      if (br.hx != null) br.hx = Math.max(minX, Math.min(maxX, br.hx));
      if (br.bx < minX - 90) br.bx = minX - 90;
      else if (br.bx > maxX + 90) br.bx = maxX + 90;
    }
  }
  if (G.state === 'play' || G.state === 'serve') updateSpriteKinematics(dt * ts);

  // ---- balls ----
  const windy = G.modifier?.key === 'winds' || G.gustT > 0; // Lugia gusts reuse the wind physics
  const bts = ts * ballTimeScale();
  const aliveCnt = G.bricks.filter(x => !x.dead).length;
  // rally-zone geometry: arm by getting above the wall's top; the net itself
  // hangs UNDER the whole formation, so a ball inside is free to pinball off
  // any block tops in the gaps — the net only matters where no block is left
  let wallTop = Infinity, rallyFloor = -Infinity;
  for (const br of G.bricks) {
    if (br.dead) continue;
    if (br.armored) wallTop = Math.min(wallTop, br.by + G.fy - br.h / 2);
    if (!br.isBoss && !br.dive && !flying(br)) rallyFloor = Math.max(rallyFloor, br.by + G.fy + br.h / 2);
  }
  rallyFloor += 14; // strung a little below the deepest rank
  for (const b of G.balls) {
    if (b.dead) continue;
    if (b.stuck) { b.x = G.paddle.x + (b.holdOff || 0); b.y = PADDLE_Y() - G.paddle.h / 2 - b.r - 2; continue; }
    // SKY WARP: the ball phases straight up through every block, then pops
    // out in the high-ground zone with a rally-friendly sideways angle
    if (b.phasing) {
      // AFT-018: reuse the evicted tail object as the new head instead of
      // allocating a fresh {x,y} every frame (the trail cap keeps this bounded)
      const ph = b.trail.length >= 16 ? b.trail.pop() : {};
      ph.x = b.x; ph.y = b.y;
      b.trail.unshift(ph);
      if (b.trail.length > 16) b.trail.length = 16;
      b.y -= ballSp() * 1.3 * bts * dt;
      const stopY = wallTop < Infinity ? Math.max(56 + b.r + 8, wallTop - 44) : 56 + b.r + 70;
      if (b.y <= stopY) {
        b.phasing = false;
        b.y = stopY;
        const sp = ballSp();
        const a = -Math.PI / 2 + (gameRand() < 0.5 ? -1 : 1) * (0.55 + gameRand() * 0.3);
        b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
        burst(b.x, b.y, '#80d8ff', 18, 240, 0.55);
        tone(1100, 0.12, 'triangle', 0.06);
      }
      continue;
    }
    const tl = 10 + Math.min(10, G.combo); // trail charges up with your combo
    // AFT-018: reuse the evicted tail object as the new head instead of
    // allocating a fresh {x,y} every frame
    const th = b.trail.length >= tl ? b.trail.pop() : {};
    th.x = b.x; th.y = b.y;
    b.trail.unshift(th);
    if (b.trail.length > tl) b.trail.length = tl;
    {
      // THE GALE RELAY in classic: the whole sky is windy EXCEPT the calm
      // corridor over the carrier — the same rule the shooter modes read
      const rl = relayLane();
      const laneCalm = rl && Math.abs(b.x - rl.x) < rl.w / 2;
      if ((windy || rl) && !laneCalm) b.vx += Math.sin(G.time * 1.6 + b.y * 0.012) * (G.gustT > 0 ? 320 : 230) * dt;
      // the SIEGE in classic: the calm contract holds — the burning current
      // never touches the paddle, it DRAGS the ball instead
      const S = siegeState();
      if (S && G.finale.beat === 1 && S.burns && S.taughtT <= 0) {
        const rr2 = S.trailR + S.weather.widen * 9;
        for (const p2 of S.trail) {
          const dx2 = b.x - p2.x, dy2 = b.y - p2.y;
          if (dx2 * dx2 + dy2 * dy2 < rr2 * rr2) { b.vx *= 0.988; b.vy *= 0.988; break; }
        }
      }
    }
    // endgame aim-assist: gently steer rising balls toward the last few bricks
    if (aliveCnt > 0 && aliveCnt <= 4 && b.vy < 0) {
      const tgt = nearestBrick(b.x, b.y);
      if (tgt) {
        const want = Math.atan2((tgt.by + G.fy) - b.y, (tgt.bx + G.fx) - b.x);
        const cur = Math.atan2(b.vy, b.vx);
        let da = want - cur;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        const na = cur + Math.max(-1.4 * dt, Math.min(1.4 * dt, da));
        const sp = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      }
    }
    b.x += b.vx * bts * dt; b.y += b.vy * bts * dt;
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); SFX.wall(); }
    if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); SFX.wall(); }
    // never let the ball ride near-horizontal — a flat ball shuttles wall to
    // wall for ages before it comes back down. Enforce ≥ ~16° of pitch,
    // preserving speed and travel direction (a one-frame nudge, imperceptible)
    {
      const spb = Math.hypot(b.vx, b.vy);
      const minVy = spb * 0.28;
      if (spb > 1 && Math.abs(b.vy) < minVy) {
        b.vy = (b.vy === 0 ? 1 : Math.sign(b.vy)) * minVy;
        b.vx = Math.sign(b.vx || 1) * Math.sqrt(Math.max(0, spb * spb - minVy * minVy));
      }
    }
    if (b.y < 56 + b.r) {
      b.y = 56 + b.r; b.vy = Math.abs(b.vy); SFX.wall();
      // reaching the very top is a skill beat — reward it (points + a little Mega)
      if (G.state === 'play' && !b.stuck) {
        G.score += Math.round(12 * scoreMult());
        if (G.megaT <= 0) gainMega(0.0015, 'rally');
        burst(b.x, 56 + b.r, '#ffd54f', 3, 90, 0.3);
      }
    }
    if (b.y > FLOOR() - 14 && G.shieldCharges > 0 && b.vy > 0) {
      b.vy = -Math.abs(b.vy); b.y = FLOOR() - 14;
      G.shieldCharges--;
      burst(b.x, FLOOR() - 12, '#66bb6a', 20, 220);
      SFX.shield();
    }
    if (b.y > H + 30) b.dead = true;
    // RALLY BARRIER — earning the high ground keeps you there for a bit.
    // Getting above the wall arms the net (3 charges per paddle possession).
    // The ball then pinballs freely off any block tops inside the formation;
    // only when it would fall out the BOTTOM through an empty column does the
    // net catch it and pop it back up — costing a charge. Spent net = it drops.
    if (rallyFloor > -Infinity && !b.stuck) {
      if (wallTop < Infinity && b.y < wallTop - b.r - 2) {
        if (!b.aboveWall) {
          b.aboveWall = true;
          // first trip up top each wave is celebrated — this is the fun zone
          if (!G.highGroundDone && G.state === 'play') {
            G.highGroundDone = true;
            G.coachStep = 2;
            const bo = Math.round(150 * scoreMult());
            G.score += bo;
            addFloater(b.x, b.y + 20, 'HIGH GROUND! +' + bo, '#ffd54f', 17);
            if (G.megaT <= 0) gainMega(0.03, 'rally');
            tone(880, 0.14, 'triangle', 0.06, 200);
          }
        }
      } else if (b.aboveWall && b.vy > 0 && b.y - b.r > rallyFloor) {
        // only catch in a truly empty column — if a block is (partially)
        // overhead the ball plays off it physically instead
        const gapColumn = !G.bricks.some(br => !br.dead && !br.isBoss && !br.dive && !flying(br) && Math.abs(b.x - (br.bx + G.fx)) < br.w / 2 + b.r);
        if (gapColumn && b.zoneSaves > 0) {
          b.zoneSaves--;
          // preserve speed, pop mostly upward (≤~30° tilt) — no sideways flings
          const sp2 = Math.hypot(b.vx, b.vy);
          let tilt = Math.atan2(b.vx, Math.abs(b.vy));
          tilt = Math.max(-0.52, Math.min(0.52, tilt + (gameRand() - 0.5) * 0.4));
          b.vx = Math.sin(tilt) * sp2;
          b.vy = -Math.cos(tilt) * sp2;
          b.y = rallyFloor - 2;
          burst(b.x, rallyFloor, '#ffd54f', 12, 180, 0.45);
          tone(720 + b.zoneSaves * 140, 0.09, 'triangle', 0.05);
          if (b.zoneSaves === 1) addFloater(b.x, rallyFloor - 20, 'BARRIER LOW!', '#ff8a65', 13);
          else if (b.zoneSaves === 0) { addFloater(b.x, rallyFloor - 20, 'BARRIER SPENT!', '#ff5252', 14); noiseBurst(0.14, 0.06); }
          if (!G.barrierHintDone) {
            G.barrierHintDone = true;
            procName('rallyBarrier', b.x, rallyFloor - 40, 'RALLY BARRIER!', '#ffd54f', 16);
          }
        } else {
          b.aboveWall = false; // spent, or it slipped out under a block
        }
      }
    }
    const pw = paddleW(), py = PADDLE_Y();
    if (b.vy > 0 && b.y + b.r > py - G.paddle.h / 2 && b.y - b.r < py + G.paddle.h / 2 &&
        b.x > G.paddle.x - pw / 2 - b.r && b.x < G.paddle.x + pw / 2 + b.r) {
      if (G.fx_magnet && !b.stuck) {
        b.stuck = true; b.holdOff = b.x - G.paddle.x;
        SFX.paddle();
      } else {
        const rel = (b.x - G.paddle.x) / (pw / 2);
        const ang = returnAngle(b,rel,py);
        // classic breakout pacing: bounces nudge speed up on Normal+ (Easy stays steady)
        const sp = SETTINGS.preset === 'easy'
          ? Math.min(Math.hypot(b.vx, b.vy), ballSp())
          : Math.min(Math.hypot(b.vx, b.vy) * 1.012, ballSp() * 1.18);
        b.vx = Math.cos(ang) * sp + G.paddle.speed * 0.06;
        b.vy = Math.sin(ang) * sp;
        b.y = py - G.paddle.h / 2 - b.r;
        SFX.paddle();
        G.paddle.squash = 1;
        burst(b.x, py, '#90caf9', 6, 120, 0.3);
        // a clean return vents blaster heat and (with Momentum) charges Mega
        if (G.overheat <= 0) G.heat = Math.max(0, G.heat - 0.5);
        if (G.megaT <= 0) gainMega(0.02 * upgN('momentum'), 'momentum');
        // CALIBRATED BARRAGE (classic): every 4th clean return primes the ball
        if (G.mode === 'classic' && upgN('calibrated') && ++G.calibReturns >= 4) {
          G.calibReturns = 0; G.calibShots = 1;
          shimmerFx(G.paddle.x, py, '#ffcc80', 22); // the ball is primed: an amber ring on the paddle
          tone(760, 0.1, 'sine', 0.05, 180);
        }
        // ---- starter partner abilities trigger on clean returns ----
        if (G.starter === 'fire') { // Blaze: the return ignites the ball
          b.ember = G.starterLvl;
          burst(b.x, py - 14, '#ffab66', 6, 130, 0.35);
        } else if (G.starter === 'water') { // Torrent: rhythm builds a shield
          if (++G.torrentCount >= 6 - G.starterLvl) {
            G.torrentCount = 0;
            if (tryShieldGain('torrent')) {
              procName('torrent', G.paddle.x, py - 34, 'TORRENT SHIELD!', '#4dd0e1', 13);
              shimmerFx(G.paddle.x, py, '#4dd0e1', 26);
              SFX.shield();
            }
          }
        }
      }
      G.combo = 0;
      // returning to the paddle banks the rally — celebrate a good one
      if (b.rally >= 5) addFloater(G.paddle.x, PADDLE_Y() - 32, 'NICE RALLY ×' + b.rally + '!', '#80d8ff', 15);
      b.rally = 0;
      b.zoneSaves = barrierCharges(); // fresh possession recharges the rally barrier
    }
    for (const br of G.bricks) {
      if (br.dead || br.phaseT > 0) continue; // Lunala's Phantom Phase: intangible
      const bx = br.bx + G.fx, by = br.by + G.fy;
      const hw = br.w / 2, hh = br.h / 2;
      const cx = Math.max(bx - hw, Math.min(b.x, bx + hw));
      const cy = Math.max(by - hh, Math.min(b.y, by + hh));
      const dx = b.x - cx, dy = b.y - cy;
      if (dx * dx + dy * dy < b.r * b.r) {
        if (br.veil) {
          // ENERGY VEIL: the ball simply can't crack it — solid bounce, zero
          // damage (even pierced/mega balls). Blaster fire is the only answer.
          const ox = (hw + b.r) - Math.abs(b.x - bx);
          const oy = (hh + b.r) - Math.abs(b.y - by);
          if (ox < oy) { b.vx = b.x < bx ? -Math.abs(b.vx) : Math.abs(b.vx); }
          else { b.vy = b.y < by ? -Math.abs(b.vy) : Math.abs(b.vy); }
          burst(b.x, b.y, '#4dd0e1', 6, 140, 0.3);
          tone(980, 0.05, 'square', 0.03, -220);
          if ((G.veilHintCD || 0) <= 0) {
            G.veilHintCD = 4;
            addFloater(bx, by - br.h / 2 - 10,
              blasterArmed() ? 'BLASTER ONLY!' : 'NEED THE BLASTER — CATCH A LASER DROP', '#4dd0e1', 12);
          }
          break;
        }
        const pierce = G.fx_fire || G.megaT > 0;
        if (pierce && !br.isBoss) {
          // Fireball torches blocks outright; bare Mega punches through for 3
          // with brief contact i-frames so a surviving block isn't melted
          // frame-by-frame as the ball ghosts through it
          if (br.flash <= 0.5) {
            damageBrick(br, G.fx_fire ? 99 : megaBallDmg(), b.x, b.y, G.ballElement, { source: 'ball' });
            if (G.fx_fire) fireballExplosion(b.x, b.y, G.fx_fire.tier);
            awardRally(b, b.x, b.y);
          }
        } else {
          const ox = (hw + b.r) - Math.abs(b.x - bx);
          const oy = (hh + b.r) - Math.abs(b.y - by);
          if (ox < oy) { b.vx = b.x < bx ? -Math.abs(b.vx) : Math.abs(b.vx); }
          else { b.vy = b.y < by ? -Math.abs(b.vy) : Math.abs(b.vy); }
          // Blaze embers from the last paddle return add burn damage
          let dmg = (pierce ? megaBallDmg() : 1) * journeyDmgMul(); // AFT-021 P6: the ball matures with the journey too
          if (b.ember > 0) {
            b.ember--;
            dmg += G.starterLvl >= 3 ? 2 : 1;
            burst(b.x, b.y, '#ffab66', 8, 160, 0.4);
          }
          if (G.mode === 'classic') {
            // IMPACT path buffs the ball in classic: HEAVY +15 / SPLASH +25 / PULSE +30 / NOVA +30 (bricks & bosses)
            dmg *= 1 + 0.15 * upgN('heavy') + 0.25 * upgN('demo') + 0.30 * upgN('pulse') + 0.30 * upgN('impactX');
            // CALIBRATED BARRAGE proc: the primed return lands white-hot
            if (upgN('calibrated') && G.calibShots > 0) {
              G.calibShots--;
              dmg *= 1.6;
              burst(b.x, b.y, '#ffcc80', 10, 190, 0.4);
            }
            // AEGIS LANCE (classic): the spent shield rides the BALL
            if (G.lanceT > 0) {
              dmg *= (br.armored || br.shellArmor) ? 2.5 : 1.5;
              burst(b.x, b.y, '#d4e157', 8, 170, 0.35);
            }
            // classic fusion meters build from BALL hits — the ball-first rule
            if (upgN('meteor')) G.matrixCharge = Math.min(1, G.matrixCharge + 0.03);
            if (upgN('prismstorm') && ++G.prismN >= 12) { G.prismN = 0; G.prismReady = true; }
            if (upgN('warmachine')) G.railPressure = Math.min(1, G.railPressure + 0.03);
          }
          damageBrick(br, dmg * (b.precise ? 1.18 : 1), b.x, b.y, G.ballElement, { source: 'ball', precise: b.precise });
          b.precise=false;
          if (G.fx_fire) fireballExplosion(b.x, b.y, G.fx_fire.tier);
          awardRally(b, b.x, b.y);
        }
        break;
      }
    }
  }
  compactInPlace(G.balls, b => !b.dead);
  // classic mode loses a life when the last ball drops; the shooter modes have
  // no ball — you only lose to enemy fire, so losing "all balls" never applies
  if (G.mode === 'classic' && G.state === 'play' && G.balls.length === 0) { loseLife('MISSED BALL'); return; }

  // ---- lasers ----  (support guns — shooter modes only; classic has no paddle gun)
  const laserActive = (G.fx_laser || G.megaT > 0) && blasterArmed();
  if (laserActive && G.state === 'play') {
    G.laserCD -= dt;
    if (G.laserCD <= 0) {
      // SUPPORT fire, not a second weapon: the volley is the PARTNER's typed
      // attack (same shape/element/tier language as Starfighter), each bolt
      // at 0.7 power, on a deliberately lazy cadence — the ball must always
      // out-clear the guns. Explosions come ONLY from the FIREBALL power;
      // Mega keeps its ×1.25 bolt bonus and cadence capstones, never a free
      // fireball carpet (that carpet was the old "guns are OP" root cause).
      const tier = Math.max(G.fx_laser ? G.fx_laser.tier : 0, G.megaT > 0 ? 1 : 0);
      G.laserCD = tier >= 3 ? 0.45 : tier >= 2 ? 0.6 : 0.8;
      const pw = paddleW();
      const xs = tier >= 3 ? [-pw / 2, -pw / 6, pw / 6, pw / 2] : [-pw / 2 + 8, pw / 2 - 8];
      const pil = pilotInfo(); // mode-agnostic: the partner arms the guns
      // shipY, not PADDLE_Y — the junkie pilot fires from wherever it flies
      xs.forEach(off => G.lasers.push({ x: G.paddle.x + off, y: shipY() - 14,
        powerMul: 0.7, explosive: !!G.fx_fire, mega: G.megaT > 0,
        shape: pil.shape, element: attackElement(), tier: G.starterLvl }));
      SFX.laser();
    }
  }
  for (const L of G.lasers) {
    // AFT-021 P4: player bolts ride the WEAPON clock — hostile slows and
    // cinematic beats never touch their travel
    L.y -= 900 * weaponScale() * dt;
    // TAILWIND CURRENT (Lugia): the pilot's bolts drift downwind in shooter
    // modes — aim upwind to hit. Accumulates a lateral vx, integrated below.
    if (G.mode !== 'classic' && G.gustT > 0 && G.gustDir) L.vx = (L.vx || 0) + G.gustDir * 150 * dt;
    // THE GALE RELAY corridor: bolts fired OUTSIDE the wind lane drift with
    // the gale; inside it they fly true — fight from the corridor
    if (G.mode !== 'classic') {
      const rl = relayLane();
      if (rl && Math.abs(L.x - rl.x) > rl.w / 2) L.vx = (L.vx || 0) + rl.dir * 190 * dt;
    }
    if (L.vx) L.x += L.vx * ts * dt;
    if (L.fan && L.y0 - L.y < SCATTER_OPEN) L.x += L.fan * weaponScale() * dt; // SCATTER CANNON: the cone opens on the weapon clock
    // bolts intercept enemy fire — shoot the shots down!
    // (Interceptor upgrade lets one bolt take out several shots)
    for (const s of G.enemyShots) {
      if (L.dead || s.dead || L.thin) continue; // the cone's outer pellets are too small to stop a shot
      const interceptR = s.hitR || 8;
      if (Math.abs(L.x - s.x) < 10 + interceptR && Math.abs(L.y - s.y) < 16 + interceptR) {
        const interceptDmg = L.charged ? 3 : 1;
        s.interceptHP = Math.max(0, (s.interceptHP || 1) - interceptDmg);
        const destroyed = s.interceptHP <= 0;
        if (destroyed) {
          s.dead = true; statsIntercept();
          if (s.orbit && s.boss) finaleAnchorDenied(); // realm-1 memory anchors
        }
        L.hits = (L.hits || 0) + 1;
        if (L.hits > (L.charged ? 2 + upgN('intercept') : upgN('intercept'))) L.dead = true;
        // BULWARK BATTERY: every interception adds a wall segment (fusion)
        if (destroyed && upgN('battery') && G.wallCD <= 0) {
          G.wallSeg = Math.min(3, G.wallSeg + 1);
          G.wallCD = 0.32; // a micro volley cannot fill the battery instantly
        }
        // HYPERNOVA CYCLE: during Mega, interceptions snap out an echo bolt —
        // echoes are marked and never count toward hit meters or more echoes
        if (destroyed && upgN('hypernova') && G.megaT > 0 && !L.echo && G.lasers.length < 40) {
          G.lasers.push({ x: s.x, y: s.y - 8, basic: true, echo: true, powerMul: 0.5,
            element: G.mode === 'junkie' ? attackElement() : null,
            shape: G.mode === 'junkie' ? pilotInfo().shape : null,
            tier: G.mode === 'junkie' ? G.starterLvl : 1 });
        }
        // a CANCELLATION mark, distinct from damage: ✕ + a crisp ring, so a
        // shot-down bolt never reads as an enemy hit landing
        burst(s.x, s.y, destroyed ? '#ffab91' : '#ffd180', destroyed ? 8 : 5, 170, 0.4);
        ringFx(s.x, s.y, '#e0f7ff', 3, 20, 2, 0.22);
        // QUIET INTERCEPTS (owner, 2026-12-12: "every time you intercept a
        // missile for a text pop-up to come on is a little distracting").
        // Shooting a shot down is routine — the spark and the ring ARE the
        // read. Words are kept for the one case that is news: a single bolt
        // taking out several shots with the INTERCEPTOR upgrade.
        if (destroyed) ringFx(s.x, s.y, '#80d8ff', 2, 30, 1.5, 0.3); // a second, wider ring marks the kill
        if (destroyed && L.hits > 1 && upgN('intercept')) buildPulse('intercept');
        if (destroyed && L.hits > 1 && upgN('intercept')) addFloater(s.x, s.y - 14, '✕ ×' + L.hits, '#b3e5fc', 11);
        SFX.intercept();
        if (destroyed) G.score += 25;
      }
    }
    // manual blaster bolts can also snag falling pickups out of the air —
    // a skill shot for drops you can't reach with the paddle
    if (L.basic) {
      for (const pu of G.powerups) {
        if (L.dead || pu.dead) continue;
        if (Math.abs(L.x - pu.x) < 20 && Math.abs(L.y - pu.y) < 26) {
          pu.dead = true; L.dead = true;
          ringFx(pu.x, pu.y, '#80d8ff', 4, 26, 2, 0.28); glintFx(pu.x, pu.y, '#80d8ff', 2, 8); // snagged in the air
          collectPickup(pu);
        }
      }
    }
    for (const br of G.bricks) {
      if (br.dead || br.phaseT > 0 || L.dead || L.lastHit === br) continue;
      if (br.friendly) continue; // player fire PASSES THROUGH protect allies — no damage, no pierce spent, no lastHit
      // AFT-021 P5: NEUTRAL SCENERY never shadows a real target — bolts pass
      // through sealed chase vessels, the still-bound raid mythic, and
      // stood-down actors exactly like allies (measured: a sealed 999-hp
      // vessel parked in front of the Sovereign ate every bolt for 600s)
      if (br.vesselSealed || (br.raidBound && !br.raidFreed) || br.stoodDown) continue;
      const bx = br.bx + G.fx, by = br.by + G.fy;
      // charged shots are fat, so they connect over a wider span
      const rim = G.mode==='blaster' && aetherRules() && !br.isBoss &&
        (bx<paddleW()/2 || bx>W-paddleW()/2) ? 4 : 0;
      const xtol = br.w / 2 + rim + (L.charged ? L.r * 0.5 : 0) + (L.heavy ? 6 : 0);
      // LIGHT CUES: a CHARGED bolt lights every creature it passes or hits —
      // a presentation stamp only render reads (the sim never does)
      if (L.charged && Math.abs(L.y - by) < br.h / 2 + 20 && Math.abs(L.x - bx) < xtol + 34) br.litT = G.time;
      if (Math.abs(L.x - bx) < xtol && Math.abs(L.y - by) < br.h / 2) {
        // SPECTRAL VEIL: while the shimmer is up, heavy charged energy
        // phases straight through the spirit — the bolt keeps flying (no
        // pierce spent, no damage). Basic fire lands normally, and the
        // veil's open window still rewards a well-timed charge.
        if (L.charged && specVeilActive(br)) {
          if (!br.veilFxT || G.time - br.veilFxT > 0.5) {
            br.veilFxT = G.time;
            cueActor(br, '#b39ddb', 0.45); // the veil swallows the charge: the spirit flushes violet
            tone(520, 0.08, 'sine', 0.04, -200);
          }
          continue;
        }
        // SHELL ARMOR / ROCK TOMB: charge is the fast answer, not the ONLY
        // answer. Three accurate basic bolts crack the casing; one charged
        // shot still does it immediately and keeps its satisfying shortcut.
        if ((br.shellArmor || br.barrier) && !L.charged) {
          const hitKey = br.shellArmor ? 'shellHits' : 'barrierHits';
          br[hitKey] = (br[hitKey] || 0) + 1;
          L.dead = true;
          burst(L.x, by + br.h / 2, '#b0bec5', 6, 130, 0.3);
          tone(1050, 0.05, 'square', 0.03, -260);
          if (br[hitKey] >= 3) {
            if (br.shellArmor) {
              br.shellArmor = false;
              crackFx(br, bx, by);
            } else {
              damageBrick(br, 90, bx, by, L.element || null, { ignoreShield: true });
              crackFx(br, bx, by, '#d7ccc8');
            }
            burst(bx, by, '#e0e0e0', 18, 240, 0.5);
            ringFx(bx, by, '#b0bec5', 5, 50, 3, 0.4);
            SFX.wall();
          } else {
            glanceFx(L.x, by + br.h / 2); br.crackT = G.time; // the casing takes a crack (render shows hits/3)
          }
          if ((G.chargeHintCD || 0) <= 0 && G.mode !== 'classic' && br[hitKey] < 3) {
            G.chargeHintCD = 4;
            addFloater(bx, by - br.h / 2 - 12,
              IS_TOUCH ? '3 HITS OR HOLD FIRE' : '3 HITS OR HOLD RIGHT-CLICK / SHIFT', '#4dd0e1', 12);
          }
          continue;
        }
        if (br.shellArmor && L.charged) {
          L.cracked=br;
          br.shellArmor = false; // the shell CRACKS off — the mon is exposed
          statsShellCrack();
          burst(bx, by, '#e0e0e0', 18, 240, 0.5);
          ringFx(bx, by, '#b0bec5', 5, 50, 3, 0.4);
          crackFx(br, bx, by);
          SFX.wall();
        }
        // Pulse rounds create occasional, readable line-clears. Charged shots
        // keep their own hold-to-aim pierce; fast Volley bolts never gain it.
        if (L.pulse || L.charged) {
          L.lastHit = br;
          L.bhits = (L.bhits || 0) + 1;
          // OVERDRIVE pierce: Mega basics punch through one extra target —
          // late-region flocks are dense enough that this is the felt power
          if (L.bhits >= (L.charged ? L.pierce : L.mega ? 3 : 2)) L.dead = true;
        } else {
          L.dead = true;
        }
        if (L.sub && (br.totem || br.umbrix || br.sibyl || br.gridTerminal)) continue; // actors that COUNT hits hear one per volley
        let dmg = (L.charged ? L.power : (L.powerMul || 1) * (L.pel ? scatterShare(L) : 1)) * journeyDmgMul(); // AFT-021 P6: baseline growth
        if (G.afterglowT > 0 && !L.charged) dmg *= 1.3; // SURGE AFTERGLOW (P6)
        // AFT-023 WAR MACHINE gatling form: a hot rail rides the basics too
        // (+15% at full pressure) — the apex is a weapon-form dance, both
        // halves of which now deal damage
        if (!L.charged && upgN('warmachine')) dmg *= 1 + 0.22 * (G.railPressure || 0);
        // AFT-011 targeted apex cleanup: seven matched raid seeds left WAR
        // MACHINE only 2% faster than CELESTIAL. A flat +15% on its two
        // weapon forms is stable and legible; unlike a weapon-clock change it
        // cannot compound charge thresholds, cooldowns, cooling and travel.
        if (upgN('warmachine')) dmg *= 1.15;
        if (L.heavy) dmg *= 1.15;
        if (L.nova) dmg *= 2;
        if (L.calib) dmg *= 1.6; // CALIBRATED BARRAGE: primed volley
        if (L.wall) dmg *= 1.2;  // BULWARK BATTERY: fire through the wall lens
        if (L.charged && br.isBoss) dmg *= 0.65; // charge clears crowds; bosses keep their phases
        if (L.prism && br.isBoss) dmg *= 0.5; // PRISMSTORM boss cap (≈1.25 volleys)
        if (L.lance && (br.armored || br.shellArmor)) dmg *= 2; // AEGIS LANCE breaks armor
        if (L.mega) dmg *= megaBoltMul(); // journey + SURGE-rank scaled overdrive
        // AFT-023: the FIRE vessel's ignite lives in the shooter modes too —
        // its whole junkie kit used to be a bare +15% (the classic ember
        // branch was dead code there; measured slowest vessel, ×1.68 vs
        // ground). Every Nth basic hit KINDLES the target; kindled targets
        // take bonus damage per hit while the mark burns (same +1/+2 flat
        // grammar as the classic ember).
        if (G.starter === 'fire' && G.mode !== 'classic' && L.basic && !L.charged && !L.sub) {
          const every = 6 - G.starterLvl; // 5/4/3 hits
          if (++G.emberN >= every) {
            G.emberN = 0;
            br.ember = Math.min(4, (br.ember || 0) + G.starterLvl + 1);
            burst(L.x, L.y, '#ffab66', 8, 150, 0.35);
            cueActor(br, '#ff8a3d', 0.5); // KINDLED: the target's own shape flushes ember
          }
        }
        if (br.ember > 0 && G.mode !== 'classic' && !L.sub) {
          br.ember--;
          dmg += G.starterLvl >= 3 ? 2 : 1;
          burst(L.x, L.y, '#ffab66', 6, 130, 0.3);
        }
        if (!L.sub) dmg=techniqueHit(br,L,bx,dmg);
        // JUNKIE-mode bolts carry the pilot's element; the base blaster stays neutral
        damageBrick(br, dmg, L.x, L.y, L.element || (L.basic ? null : 'electric'),
          { source: L.charged ? 'charge' : L.pel ? 'scatter' : L.basic ? 'bolt' : 'other', sub: L.sub, noMega: L.sub });
        if (L.pel) mfxPelletHit(L);
        // CHAIN BOLT: every ordinary bolt that lands throws its spark onward
        if (L.basic && !L.charged && !L.prism && !L.echo && !L.facet && upgN('chainbolt') && mergesOn()) chainBolt(L, br, dmg);
        // AFT-027: the charged shot LANDS — a white impact ring on every
        // pierce, and on first contact a dry report, a kick and a beat of
        // hit-stop, so the big shot never feels like a fat normal bolt.
        // Presentation only: nothing here touches damage, pierce or timing.
        if (L.charged) {
          ringFx(L.x, L.y, '#ffffff', 6, 30 + Math.min(40, (L.r || 12) * 1.1), 3, 0.3);
          if (L.bhits === 1) {
            sparkle(L.x, L.y, 4);
            SFX.chargeHit();
            G.shake = Math.min(G.shake + 5, 14);
            G.freeze = Math.max(G.freeze, 0.04);
          }
        }
        // PSYSTRIKE interrupt: a charged hit lands mid-channel — the
        if (L.charged && br.channel && !br.dead) {
          br.channel = null; br.channelCD = 9; br.staggerT = 1.5;
          statsChannel('broken');
          br.flash = 1;
          br.fireQuietT = Math.max(br.fireQuietT || 0, 1.6);
          addFloater(bx, by - br.h / 2 - 16, 'CHANNEL BROKEN!', '#80d8ff', 16);
          setCombatNotice('STAGGERED — STRIKE NOW!', '#80d8ff', 1.4);
          ringFx(bx, by, '#80d8ff', 8, 130, 4, 0.5);
          G.freeze = Math.max(G.freeze, 0.1);
          SFX.wall(); haptic('success');
        }
        // MOMENTUM: in the shooter modes there are no paddle returns, so
        // blaster hits carry the whole tier — twice the classic trickle
        if (L.basic && !L.sub && G.megaT <= 0 && upgN('momentum')) { gainMega(G.mode !== 'classic' ? 0.004 : 0.002, 'momentum'); surgeMote(L.x, L.y); }
        // FUSION hit meters: only ORDINARY basic volleys line up — primed
        // lanes, echoes and reflections are excluded so no proc feeds itself
        if (L.basic && !L.charged && !L.prism && !L.echo && !L.facet && !L.sub) {
          if (upgN('meteor')) G.matrixCharge = Math.min(1, G.matrixCharge + 0.045);
          if (upgN('prismstorm') && ++G.prismN >= 12) {
            G.prismN = 0;
            if (!G.prismReady) procName('prismstorm', G.paddle.x, shipY() - 50, 'PRISMSTORM PRIMED', '#64ffda', 11);
            G.prismReady = true;
          }
          if (upgN('warmachine')) G.railPressure = Math.min(1, G.railPressure + 0.04);
        }
        if (L.explosive) fireballExplosion(L.x, L.y, 1);
        // SPLASH CHARGE (IMPACT): a spent charged shot detonates for AoE — the
        // typed blast supersedes the old flame-only detonation
        if (L.charged && L.dead) {
          if (upgN('demo')) chargeSplash(L.x, L.y, L.element, upgN('impactX') ? 2 : 1);
          else if (L.shape === 'flame') fireballExplosion(L.x, L.y, 1);
        }
      }
    }
    if (L.y < 40) {
      // a charged shot that leaves the top having damaged nothing and
      // intercepted nothing was WASTED — the report tracks the ratio
      if (L.charged && !(L.bhits > 0) && !(L.hits > 0)) statsChargeWasted();
      L.dead = true;
    }
  }
  compactInPlace(G.lasers, L => !L.dead);

  // ---- draco missiles ----
  if (G.fx_draco && G.state === 'play') {
    G.missileCD -= dt;
    if (G.missileCD <= 0) {
      const tier = G.fx_draco.tier;
      G.missileCD = Math.max(0.5, 1.3 - tier * 0.25);
      const n = tier >= 2 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        G.missiles.push({ x: G.paddle.x + (i ? 18 : -18), y: shipY() - 16, vx: (i ? 1 : -1) * 120, vy: -340, tier });
      }
      SFX.missile();
    }
  }
  for (const m of G.missiles) {
    // SALVAGE / ACE drones hunt enemy FIRE first — interception is their job —
    // and only fall back to the nearest enemy when the sky is clear
    let tx = null, ty = null, shotTgt = null;
    if (m.drone) {
      let td = 240;
      for (const s of G.enemyShots) {
        if (s.dead || s.boss) continue;
        const d = Math.hypot(s.x - m.x, s.y - m.y);
        if (d < td) { td = d; shotTgt = s; }
      }
      if (shotTgt) { tx = shotTgt.x; ty = shotTgt.y; }
    }
    if (tx == null) {
      const tgt = nearestBrick(m.x, m.y);
      if (tgt) { tx = tgt.bx + G.fx; ty = tgt.by + G.fy; }
    }
    if (tx != null) {
      const a = Math.atan2(ty - m.y, tx - m.x);
      const cur = Math.atan2(m.vy, m.vx);
      let da = a - cur;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const na = cur + Math.max(-3.2 * dt, Math.min(3.2 * dt, da));
      const sp = 430;
      m.vx = Math.cos(na) * sp; m.vy = Math.sin(na) * sp;
    }
    m.x += m.vx * weaponScale() * dt; m.y += m.vy * weaponScale() * dt; // AFT-021 P4: weapon clock
    if (G.particles.length < 430) G.particles.push({ x: m.x, y: m.y, vx: -m.vx * 0.08, vy: -m.vy * 0.08, life: 0.3, maxLife: 0.3, color: m.drone ? '#ea80fc' : '#ffab91', r: 2.5 });
    if (shotTgt && !shotTgt.dead && Math.hypot(shotTgt.x - m.x, shotTgt.y - m.y) < 18) {
      // drone intercept: the shot dies to a hex flash, never reaching you
      shotTgt.dead = true; m.dead = true;
      ringFx(m.x, m.y, '#ea80fc', 4, 30, 3, 0.3);
      tone(880, 0.07, 'square', 0.04, -160);
    }
    for (const br of G.bricks) {
      if (br.dead || br.phaseT > 0 || m.dead) continue;
      const bx = br.bx + G.fx, by = br.by + G.fy;
      if (Math.abs(m.x - bx) < br.w / 2 + 6 && Math.abs(m.y - by) < br.h / 2 + 6) {
        m.dead = true;
        if (m.comet) { // COMET SHEPHERD: full vs fodder, soft vs elites/bosses
          const soft = br.isBoss || (br.elite || 0) >= 2 || br.maxHp >= 3;
          damageBrick(br, 2 * (soft ? 0.35 : 1), m.x, m.y, m.element || null, { noMega: true });
          ringFx(m.x, m.y, '#ffab91', 5, 34, 3, 0.35);
          sparkle(m.x, m.y, 3, false);
        } else if (m.drone) { // reduced payload, typed like your attack — you stay the star
          damageBrick(br, 1, m.x, m.y, m.element || null);
          ringFx(m.x, m.y, '#ea80fc', 4, 28, 2, 0.3);
        } else {
          damageBrick(br, 2, m.x, m.y, 'dragon');
          fireballExplosion(m.x, m.y, m.tier >= 3 ? 2 : 1);
        }
      }
    }
    if (m.y < 30 || m.x < -40 || m.x > W + 40) m.dead = true;
  }
  compactInPlace(G.missiles, m => !m.dead);
  updateMerges(dt); // BLADE RING: cuts, contact and the ring strike
  updateRelics(dt); // AFT-007: the returning glaive rides the projectile phase

  // ---- SINGULARITY / EVENT HORIZON gravity wells: a lingering typed
  // implosion at the blast point. Ticks reuse damageBrick (so effectiveness
  // and mastery apply); the HORIZON well also erases ordinary enemy fire.
  for (const v of G.vortexes) {
    v.t += dt;
    v.tick -= dt;
    if (v.tick <= 0) {
      v.tick = 0.24;
      for (const br of G.bricks) {
        if (br.dead) continue;
        const bx = br.bx + G.fx, by = br.by + G.fy;
        if (Math.hypot(bx - v.x, by - v.y) >= v.r + br.w / 2) continue;
        if (v.horizon) {
          // EVENT HORIZON limiter: each target burns ONCE per well, and the
          // well is grouping/control — bosses shrug off most of it
          if (!v.hit) v.hit = [];
          if (v.hit.includes(br)) continue;
          v.hit.push(br);
          damageBrick(br, 1.2 * (br.isBoss ? 0.25 : 1), bx, by, v.element, { noMega: true });
        } else {
          damageBrick(br, v.dmg, bx, by, v.element);
        }
      }
    }
    if (v.horizon) {
      for (const s of G.enemyShots) {
        if (!s.dead && !s.boss && Math.hypot(s.x - v.x, s.y - v.y) < v.r) {
          s.dead = true;
          ringFx(s.x, s.y, TYPE_COLORS[v.element] || '#b388ff', 3, 20, 2, 0.25);
        }
      }
    }
  }
  compactInPlace(G.vortexes, v => v.t < v.dur);

  // ---- METEOR MATRIX rain: six spaced typed strikes on random living targets
  if (G.meteorRain && G.state === 'play') {
    const mr = G.meteorRain;
    mr.t -= dt;
    if (mr.t <= 0) {
      mr.t = 0.22;
      mr.n--;
      const targets = G.bricks.filter(b => !b.dead && !b.dormant && !b.barrier);
      if (targets.length) {
        // AFT-023: meteors PREFER the hard targets (boss-class/armored ×4
        // weight) instead of spraying fodder uniformly — one gameRand draw
        // exactly as before, so the seeded stream count is unchanged
        const wOf = b => (b.isBoss || b.subBoss || b.mythic || b.secretBoss || b.armored || b.shellArmor) ? 4 : 1;
        let wSum = 0; for (const b of targets) wSum += wOf(b);
        let r = gameRand() * wSum, br = targets[targets.length - 1];
        for (const b of targets) { r -= wOf(b); if (r <= 0) { br = b; break; } }
        const bx = br.bx + G.fx, by = br.by + G.fy;
        const col = TYPE_COLORS[mr.element] || '#40c4ff';
        damageBrick(br, 1.2, bx, by, mr.element);
        burst(bx, by - 8, col, 14, 240, 0.5);
        ringFx(bx, by, col, 4, 44, 3, 0.3);
        for (let i = 0; i < 5 && G.particles.length < 440; i++) { // the falling streak
          G.particles.push({ x: bx + (i - 2) * 3, y: by - 60 - i * 26, vx: 0, vy: 480,
            life: 0.22, maxLife: 0.22, color: i % 2 ? '#ffffff' : col, r: 2.6 });
        }
        tone(240 + mr.n * 60, 0.08, 'sawtooth', 0.05, -120);
      }
      if (mr.n <= 0) G.meteorRain = null;
    }
  }

  // ---- ACE INTERCEPTOR WING patrol: permanent wingmates. Shooter modes fire
  // seeking drone bolts; classic wingmates only bank INTERCEPTS — the ball
  // stays THE weapon.
  if (upgN('acewing') && G.state === 'play') {
    G.wingCD -= dt;
    if (G.wingCD <= 0) {
      G.wingCD = 5;
      if (G.mode === 'classic') {
        if (G.salvageStored < 2) G.salvageStored++;
      } else {
        const el = attackElement();
        for (const dir of [-1, 1]) {
          G.missiles.push({ x: G.paddle.x + dir * 34, y: shipY() + 6, vx: dir * 160, vy: -240, tier: 1, drone: true, element: el });
        }
        tone(660, 0.06, 'sine', 0.03, 120);
      }
    }
  }

  // ---- enemy fire (telegraphed — a warning flashes before every shot) ----
  if (G.state === 'play' && G.bossIntro <= 0) {
    // THE FRACTURED HOUR: the actor holding the PRESENT hour acts — an
    // out-of-hour boss neither fires nor channels
    const boss = G.bricks.find(b => b.isBoss && !b.dead && !b.dormant && !b.hourOut)
      || G.bricks.find(b => b.isBoss && !b.dead && !b.dormant);
    if (boss && !boss.hourOut) {
      // signature ability (teleport, winds, sweeps, time warp...)
      // across the roster): below hpFrac HP the desperation begins — a rooted
      // channel behind a loud warning. Uninterrupted, it fires a warned column
      // pattern (columns / sweep / clock) with real dodge lanes. A CHARGED shot
      // landing mid-channel BREAKS it (see the bolt block) and staggers the boss
      // — the interrupt is charge's showcase answer. Junkie + authored channel +
      // non-secret. Round C relaxed the old `!boss.mythic` clause so the nine
      // mythics carry the template too; `!boss.secretBoss` STAYS and is load-
      // keeping the secret reward channel-free (tested in the mythic duel suite).
      const chDef = SKIN.bossChannels[boss.poke.id];
      if (G.mode === 'junkie' && chDef && !boss.secretBoss) {
        if (boss.staggerT > 0) boss.staggerT -= dt * ts;
        if (!boss.channel && (boss.channelCD || 0) > 0) boss.channelCD -= dt * ts;
        if (!boss.channel && boss.hp / boss.maxHp <= chDef.hpFrac && (boss.channelCD || 0) <= 0 && !(boss.staggerT > 0)) {
          boss.channel = { t: 0, dur: chDef.dur, pattern: chDef.pattern, name: chDef.name };
          statsChannel('open');
          boss.fireQuietT = Math.max(boss.fireQuietT || 0, 3.4);
          boss.teleportAt = null; // the channel roots him
          boss.phaseT = 0; // a desperation must never be uninterruptible (Lunala's
          // PHANTOM PHASE gates damage) — clearing an intangibility timer on
          // channel open is safe for every boss (a no-op for those that never set it)
          setCombatNotice(chDef.name + ' CHANNEL — BREAK IT WITH A CHARGED SHOT!', '#ff5cf0', 2.4);
          SFX.enrage(); haptic('warning');
        }
        if (boss.channel) {
          const t0 = boss.channel.t;
          boss.channel.t += dt * ts;
          // channel pulse: one modest ring every 0.45s (skipped by reduceFlash —
          // the combat notice + warned columns carry the information)
          if (!SETTINGS.reduceFlash && Math.floor(boss.channel.t / 0.45) !== Math.floor(t0 / 0.45))
            ringFx(boss.bx + G.fx, boss.by + G.fy, '#ff5cf0', 5, 130, 3, 0.4);
          if (boss.channel.t >= boss.channel.dur) {
            const pattern = boss.channel.pattern;
            boss.channel = null;
            boss.channelCD = chDef.cd;
            spawnChannelPunish(boss, pattern, chDef.params);
            G.shake = Math.min(G.shake + 8, 14);
            SFX.roar();
          }
        }
      }
      if (G.mode !== 'classic' && (SKIN.bossAbilities[boss.poke.id] || boss.mythic || boss.secretBoss)) {
        boss.abilityCD -= dt * ts;
        if (boss.abilityCD <= 0 && !boss.channel && !(boss.staggerT > 0)) {
          const abilityBase = boss.secretBoss ? 5.4
            : boss.mythic ? (SKIN.mythicAbilities[boss.poke.id]?.cd || 5)
              : (SKIN.bossAbilities[boss.poke.id]?.cd || 5);
          boss.abilityCD = abilityBase * (bossLastStand(boss) ? 0.62 : boss.phase === 2 ? 0.78 : 1);
          bossAbility(boss);
        }
      }
      if (boss.teleportAt != null) {
        boss.teleportAt -= dt * ts;
        if (boss.teleportAt <= 0) {
          boss.teleportAt = null;
          burst(boss.bx + G.fx, boss.by + G.fy, '#ec407a', 34, 340, 0.7);
          boss.hx = boss.tpX;
          boss.bx = boss.hx;
          boss.flash = 1;
          burst(boss.bx + G.fx, boss.by + G.fy, '#ec407a', 34, 340, 0.7);
          // VELMORA REMEMBERS (the realm-1 core rule): each blink step
          // records where the player STOOD; the first memory is a harmless
          // teach, later ones echo back as delayed lane strikes
          if (G.finale && G.finale.memory && boss.isBoss && !boss.mythic && !boss.secretBoss
            && G.finale.beat === 1) {
            const F2 = G.finale;
            F2.memory.push({ x: G.paddle.x, t: 0, taught: F2.memory.length === 0 && !F2.memoryTaught });
            if (!F2.memoryTaught) {
              F2.memoryTaught = true;
              setCombatNotice('IT REMEMBERS WHERE YOU STOOD', '#ec407a', 2.2);
            }
            if (F2.memory.length > 2) F2.memory.shift();
          }
        }
      }
      // sweep motion (Rayquaza crossing / Koraidon charging)
      if (boss.sweep) { // sweeps move the boss's HOME so patrol/rings track it
        boss.hx += boss.sweep.dir * (boss.sweep.fast ? 460 : 280) * ts * dt;
        const lim = boss.w / 2 + 14;
        if (boss.hx < lim) { boss.hx = lim; boss.sweep.dir = 1; }
        if (boss.hx > W - lim) { boss.hx = W - lim; boss.sweep.dir = -1; }
        boss.bx = boss.hx;
        // SKY SWEEP WAKE (Rayquaza phase 2+): drop comet micros evenly along the
        // traveled path so the serpent's body becomes the hazard. Honest enemy
        // shots in every mode; junkie-safe (boss fire bypasses the threat budget).
        if (boss.sweep.wake > 0) {
          boss.sweep.wakeT -= dt * ts;
          if (boss.sweep.wakeT <= 0) {
            boss.sweep.wake--;
            boss.sweep.wakeT = boss.sweep.wakeGap;
            const wsp = (150 + diff().lv * 8) * diff().shotSpeed;
            spawnEnemyShot({ x: boss.bx + G.fx, y: boss.by + G.fy, vy: wsp, boss: true,
              type: boss.poke.t, species: 384, kind: 'comet', classKey: 'micro', volleyId: nextEnemyVolley() });
            SFX.enemyShot();
          }
        }
        // AFTERIMAGES (Koraidon): drop stationary ghost launchers evenly along
        // the dash path. A DISTINCT rider from the wake above — these are deferred
        // orbit-lifecycle launchers (fire an aimed heavy shock after 3.5s), not
        // the wake's instant micros; both may ride the same sweep without conflict.
        if (boss.sweep.imageDrops > 0) {
          boss.sweep.imageT -= dt * ts;
          if (boss.sweep.imageT <= 0) {
            boss.sweep.imageDrops--;
            boss.sweep.imageT = boss.sweep.imageGap;
            // The rider is per-boss data: Koraidon drops shock afterimages that
            // fire aimed heavy at 3.5s; Marshadow (SHADOW SNEAK) drops fists at
            // 3.0s. Defaults preserve Koraidon BIT-IDENTICAL (its duel test is
            // the guard) — it never sets image{Species,Kind,LaunchAt,Notice}.
            spawnEnemyShot({ x: boss.bx + G.fx, y: boss.by + G.fy, vx: 0, vy: 0, boss: true,
              type: boss.poke.t, species: boss.sweep.imageSpecies || 1007,
              kind: boss.sweep.imageKind || 'shock', classKey: 'heavy',
              visualR: 10, hitR: 9, ghost: 0.5, afterimage: true, volleyId: nextEnemyVolley(),
              orbit: { t: 0, launchAt: boss.sweep.imageLaunchAt || 3.5, stationary: true, src: boss } });
            if (!boss.imageAnnounced) { boss.imageAnnounced = true; setCombatNotice(boss.sweep.imageNotice || 'AFTERIMAGES — SHOOT THEM DOWN!', '#ffd54f', 1.8); }
            SFX.enemyShot();
          }
        }
        boss.sweep.t -= dt * ts;
        if (boss.sweep.t <= 0) boss.sweep = null;
      }
      if (boss.phaseT > 0) {
        // LUNAR MOTES (Lunala): normal fire shortens the veil. Shooting 2 of the
        // 3 motes SNAPS the phase back early (survivors then fizzle in the shot
        // loop). If the phase instead runs its full duration, each survivor
        // converts to ONE aimed crescent. `moteSpawn` (the cast count) gates both
        // and is zeroed once resolved so it fires exactly once per cast.
        if (boss.moteSpawn) {
          const live = G.enemyShots.reduce((n, s) => n + (s.mote && !s.dead && s.mote.src === boss ? 1 : 0), 0);
          if (boss.moteSpawn - live >= 2) { boss.phaseT = 0; boss.moteSpawn = 0; } // snap: 2 destroyed
        }
        boss.phaseT -= dt;
        if (boss.phaseT <= 0 && boss.moteSpawn) {
          // natural completion: survivors become aimed crescents, then vanish
          boss.moteSpawn = 0;
          const csp = (185 + diff().lv * 8) * diff().shotSpeed, cVolley = nextEnemyVolley();
          for (const s of G.enemyShots) {
            if (!s.mote || s.dead || s.mote.src !== boss) continue;
            const aim = Math.atan2(shipY() - s.y, G.paddle.x - s.x);
            spawnEnemyShot({ x: s.x, y: s.y, vx: Math.cos(aim) * csp, vy: Math.sin(aim) * csp,
              boss: true, type: boss.poke.t, species: 792, kind: 'crescent', classKey: 'standard', volleyId: cVolley });
            s.dead = true;
          }
          SFX.enemyShot();
        }
      }
      boss.fireQuietT = Math.max(0, (boss.fireQuietT || 0) - dt);
      G.bossShotCD -= dt * ts;
      if (G.mode !== 'classic' && G.bossShotCD <= 0 && boss.fireQuietT <= 0) {
        const bossBase = G.mode === 'junkie' ? d.starBossShotInt : d.bossShotInt;
        // RAID: generic Sovereign fire YIELDS while the crown mechanic runs
        const raidYield = boss.raidSeraph && raidState() && !G.finale.raid.window ? 1.6 : 1;
        // SIEGE: fire yields to the station work; each TIDE station that
        // survived to power the weather quickens the final volleys
        const siegeMul = boss.siegeSov && siegeState()
          ? (G.finale.beat === 0 ? 1.5 : 1) * Math.pow(0.88, G.finale.siege.weather.quicken || 0)
          : 1;
        G.bossShotCD = raidYield * siegeMul * bossBase * (bossLastStand(boss) ? 0.72 : boss.phase === 2 ? 0.84 : 1)
          * (boss.secretBoss ? 0.92 : boss.mythic ? 0.82 : 1)
          // BASTION cadence: a boss kit may tighten its volley once phase 2
        const warn = G.mode === 'junkie' ? 0.72 : 0.55;
        G.telegraphs.push({ br: boss, boss: true, t: warn, max: warn });
      }
    }
    // the shooter modes lean into the fantasy: enemies fire from the first
    // wave and roughly twice as often, with a bigger warning-line budget
    const blaster = G.mode !== 'classic';
    if (blaster) { // classic is calm: static bricks never fire — only the ball threatens them
      const waveFire = SKIN.waveFire && G.mode === 'junkie' && !G.finale && !G.gauntlet ? SKIN.waveFire(G.level) : 1;
      G.enemyShotCD -= dt * ts;
      if (G.enemyShotCD <= 0) {
        G.enemyShotCD = G.mode === 'junkie'
          ? d.starShotInt * (0.85 + gameRand() * 0.3) / waveFire
          // AFT-021 P7: BLASTER's cadence eases from the old flat ×0.5 — the
          // doubled fire over long wall fights was the measured knockout
          // engine (20 landed heavies in one L6 finale). It opens gentler
          // and tightens across the journey; pressure stays well above
          // classic at every realm.
          : d.enemyShotInt * (0.7 + gameRand() * 0.6)
            * (regionIdx(G.level) <= 1 ? 0.85 : regionIdx(G.level) <= 3 ? 0.8 : 0.72);
        // off-screen flyers (wrapping patterns / streams) can't fire
        const alive = G.bricks.filter(b => !b.dead && !b.isBoss && !b.subBoss && !b.entry && !b.dive
          && !b.barrier && !b.dormant && !b.crosser && !b.friendly
          && !b.raidVine && !(b.raidBound && !b.raidFreed) // bound actors and props never fire
          && !b.gridTerminal && !b.umbrix // stood-down Paladins / the thief are outside the pool
          && b.bx + G.fx > 30 && b.bx + G.fx < W - 30
          && !(G.encounter && b.flight && b.flight.sq != null && G.encounter.squads[b.flight.sq]
            && G.encounter.squads[b.flight.sq].silenceT > 0));
        // cap concurrent warnings so the board never fills with warning lines
        const activeTel = G.telegraphs.reduce((n, t) => n + (t.boss ? 0 : 1), 0);
        // CLASSIC pressure ceiling: wave fire never stacks past 8 live shots
        // no matter how preset × ambush × late-region cadence multiply out.
        // Ball play needs readable lanes; sustained cadence stays, walls don't.
        const classicWall = G.mode === 'classic'
          && G.enemyShots.reduce((n, s) => n + (!s.dead && !s.boss ? 1 : 0), 0) >= 8;
        // AFT-021 P7: BLASTER caps concurrent wave telegraphs at 3 (was 5) —
        // the floor-bound paddle was eating converging aimed-heavy fans from
        // four elites at once (30+ landed heavies in one siege finale).
        // Junkie keeps 5 (its threat budget governs separately).
        if (alive.length && activeTel < (G.mode === 'blaster' ? 3 : blaster ? 5 : 3) && !classicWall) {
          let shooter = alive[Math.floor(gameRand() * alive.length)];
          // An elite calls on one wingmate for the next scheduled warning.
          // Share the existing threat budget, warning time and shot clock.
          if (G.mode==='junkie' && aetherRules() && !G.finale && G.level>=10) {
            const lead=G.tech.cover;
            G.tech.cover=null;
            if (lead && alive.includes(lead)) {
              shooter=alive.find(b=>b!==lead && b.flight?.sq===lead.flight.sq) || shooter;
            } else if (shooter.elite>=2 && shooter.flight?.sq!=null) G.tech.cover=shooter;
          }
          if (G.mode === 'junkie') {
            const pattern = starEnemyPattern(shooter);
            const threat = patternThreat(pattern);
            if (activeEnemyThreat() + threat <= d.starThreatCap * directorThreatMul() * waveFire + 0.01) {
              const warn = pattern.warn || (pattern.classKey === 'micro' ? 0.4 : pattern.classKey === 'massive' ? 0.92 : 0.58);
              G.telegraphs.push({ br: shooter, boss: false, pattern, threat, volleyId: nextEnemyVolley(), t: warn, max: warn });
            }
          } else {
            G.telegraphs.push({ br: shooter, boss: false, t: 0.5, max: 0.5 });
          }
        }
      }
    }
  }
  // telegraphs resolve into the actual shots
  for (const tg of G.telegraphs) {
    tg.t -= dt * ts;
    if (tg.t <= 0 && !tg.br.dead) {
      // presentation-only stamp: the draw lunges the shooter on release
      // (living art). Nothing in the sim reads it; no gameRand.
      tg.br.firedAt = G.time;
      const bx = tg.br.bx + G.fx, by = tg.br.by + G.fy + tg.br.h / 2;
      if (tg.boss) {
        spawnBossFire(tg.br, bx, by, d, tg);
        // THE FRACTURED HOUR: the Regent's volleys are RECORDED and echo
        // back pale 4 seconds later (the replay queue, updateHourglass)
        if (hourglassState() && G.finale.beat >= 1 && tg.br.isBoss && !tg.br.mythic && !tg.br.hourOut) {
          G.finale.hourglass.replayQ.push({
            due: G.finale.beatT + 4, x: bx, y: by,
            type: tg.br.poke.t, species: tg.br.poke.id,
            kind: projectileKindFor(tg.br.poke.id, tg.br.poke.t),
          });
          if (G.finale.hourglass.replayQ.length > 4) G.finale.hourglass.replayQ.shift();
        }
      } else {
        const src = tg.br;
        if (G.mode === 'junkie' && tg.pattern) {
          spawnStarEnemyPattern(src, tg.pattern, bx, by, d, tg.volleyId);
          SFX.enemyShot();
          continue;
        }
        // Non-Starfighter modes keep their compact legacy grammar, but rank
        // is explicit — maximum HP no longer grants surprise elite fire.
        const eliteT = src.subBoss ? 3 : Math.max(src.attackRank || 0, src.elite || 0);
        const heavy = eliteT >= 2;
        const spd = (240 + d.lv * 18) * d.shotSpeed * (heavy ? 0.82 : 1);
        if (eliteT >= 3) {
          const base2 = Math.atan2(shipY() - by, G.paddle.x - bx);
          const volleyId = nextEnemyVolley();
          for (const off of [-0.26, 0, 0.26]) {
            spawnEnemyShot({ x: bx, y: by,
              vx: Math.cos(base2 + off) * spd, vy: Math.sin(base2 + off) * spd,
              type: src.poke.t, species: src.poke.id, classKey: 'heavy', volleyId });
          }
        } else if (eliteT === 2) {
          const base2 = Math.atan2(shipY() - by, G.paddle.x - bx);
          spawnEnemyShot({ x: bx, y: by,
            vx: Math.cos(base2) * spd, vy: Math.sin(base2) * spd,
            type: src.poke.t, species: src.poke.id, classKey: 'heavy' });
        } else {
          spawnEnemyShot({ x: bx, y: by, vy: spd, type: src.poke.t, species: src.poke.id, classKey: 'standard' });
        }
      }
      SFX.enemyShot();
    }
  }
  compactInPlace(G.telegraphs, tg => tg.t > 0 && !tg.br.dead);
  if (G.mode === 'classic') G.columnStrikes.length = 0; // no boss beams in calm BREAKER
  // column strikes (Zekrom / Eternatus): a warned zone, then the beam lands
  for (const cs of G.columnStrikes) {
    if (cs.warn > 0) {
      cs.warn -= dt * ts;
      if (cs.warn <= 0) { G.shake = Math.min(G.shake + 10, 16); SFX.laser(); noiseBurst(0.25, 0.1); }
    } else {
      cs.strike -= dt * ts;
      // the junkie pilot is a compact mon — beam clips its small hitbox, not
      // a phantom paddle width (same rule as enemy shots). Classic clips the
      // fixed DAMAGE CORE (never the widened wings), blaster its base width —
      // a warned beam lane must always leave a reachable escape.
      // AFT-021 P7: blaster rides the same DEFLECTOR-CORE rule as classic —
      // a warned beam clips the fixed core, never the widened wings
      const halfW = G.mode === 'junkie' ? 26 : classicCoreHalf();
      if (G.invuln <= 0 && Math.abs(G.paddle.x - cs.x) < cs.w / 2 + halfW) {
        cs.strike = 0;
        if (absorbHit(G.paddle.x, shipY())) continue;
        G.invuln = 2;
        // a MEMORY ECHO landing marks the realm-1 mastery as escaped-no-more
        if (cs.echo && G.finale) G.finale.mastery.counters.echoHits = (G.finale.mastery.counters.echoHits || 0) + 1;
        ringFx(G.paddle.x, shipY(), '#ff5252', 4, 34, 3, 0.3); // the hurt reads in red light, not a word
        burst(G.paddle.x, shipY(), '#ffd54f', 30, 320);
        loseLife(cs.echo ? 'MEMORY ECHO' : 'BOSS BEAM');
        return;
      }
    }
  }
  compactInPlace(G.columnStrikes, cs => cs.warn > 0 || cs.strike > 0);
  for (const s of G.enemyShots) {
    s.age = (s.age || 0) + dt * ts;
    // completes, then launches as an ordinary aimed heavy shot. It can be
    // intercepted the whole time (2 basic hits); if the boss falls first,
    // the orbs fizzle harmlessly.
    if (s.orbit) {
      // falls mid-volley his orbs fizzle instead of re-anchoring to the
      // mythic the gauntlet summons in his place
      const anchor = s.orbit.src;
      if (!anchor || anchor.dead) { s.dead = true; continue; }
      s.orbit.t += dt * ts;
      // AFTERIMAGE (Koraidon): a STATIONARY launcher dropped along the dash path
      // — it does NOT orbit its summoner; it holds its drop position and, after
      // launchAt (3.5s), fires one aimed heavy shock (the past catching up).
      if (!s.orbit.stationary) {
        const oa = s.orbit.ang + s.orbit.t * 1.4;
        s.x = anchor.bx + G.fx + Math.cos(oa) * s.orbit.r;
        s.y = anchor.by + G.fy + Math.sin(oa) * s.orbit.r * 0.62;
      }
      s.age = 0; // the 9s ballistic cull starts at launch, not at summon
      if (s.orbit.t >= s.orbit.launchAt) {
        if (s.orbit.launchType === 'column') {
          // WISH STARS (Jirachi duel): an ignored wish comes due as a Doom
          // Desire COLUMN at the star's lane instead of an aimed shot — a warned
          // lane on the shared columnStrikes primitive (SEPARATE from the boss's
          // channel punish). The star consumes itself into the lane.
          const col = s.orbit.color || '#ffd54f'; // star gold fallback
          G.columnStrikes.push({ x: s.x, w: 34, warn: 1.0, strike: 0.3, color: col });
          ringFx(s.x, s.y, col, 4, 44, 2, 0.3);
          SFX.enemyShot();
          s.dead = true; continue;
        }
        const aim = Math.atan2(shipY() - s.y, G.paddle.x - s.x);
        const sp = (195 + diff().lv * 8) * diff().shotSpeed;
        s.vx = Math.cos(aim) * sp; s.vy = Math.sin(aim) * sp;
        s.orbit = null;
        s.ghost = 0; // the launched shot is real danger — full alpha
        ringFx(s.x, s.y, '#c06cff', 4, 44, 2, 0.3);
        SFX.enemyShot();
      } else continue; // still locked to the summoner — no ballistic motion
    }
    // STORM FEATHERS (Lugia duel): a shed feather drifts DOWN on a sine path,
    // pushed laterally by the active TAILWIND, and bursts into an aimed fan of
    // 3 micro shots when it reaches the ship band. Two basic hits deny it first
    // (interceptHP 2, handled in the laser loop). Bound to its summoner — Lugia
    // falling fizzles it. It IS an enemy shot; it enters no flyer system.
    if (s.feather) {
      const anchor = s.feather.src;
      if (!anchor || anchor.dead) { s.dead = true; continue; }
      s.feather.t += dt * ts;
      if (s.feather.accel) {
        // METEOR SHARD (Rayquaza): a straight downward COMMIT — no sine wander
        // (sway 0), no wind coupling; a downward ACCELERATION builds it (it
        // starts slow, then commits). vy integrates from vy0.
        s.feather.vy = (s.feather.vy == null ? (s.feather.vy0 || 0) : s.feather.vy) + s.feather.accel * ts * dt;
        s.y += s.feather.vy * ts * dt;
      } else {
        s.y += 60 * ts * dt; // slow descent
        // sine wander — amplitude is data (`swayAmp`, default 34); Pecharunt's
        // MOCHI PUPPETS lurch on a HEAVY 55px swing. Existing feathers omit it
        s.x += Math.sin(s.feather.t * 1.6 + s.feather.sway * 4) * (s.feather.swayAmp || 34) * dt;
        if (G.mode !== 'classic' && G.gustT > 0 && G.gustDir) s.x += G.gustDir * 150 * dt; // TAILWIND push
        if (s.feather.home) { // HAUNTING WISPS (Darkrai): a slow stalk toward the
          // pilot's lane at ~40 px/s — honest (capped so it never overshoots x)
          const hd = G.paddle.x - s.x;
          s.x += Math.sign(hd) * Math.min(Math.abs(hd), 40 * ts * dt);
        }
        s.x = Math.max(16, Math.min(W - 16, s.x));
      }
      s.age = 0; // no ballistic 9s cull while it drifts
      if (s.y >= s.feather.burstAt) {
        const fanV = nextEnemyVolley();
        const base = Math.atan2(shipY() - s.y, G.paddle.x - s.x);
        const fsp = (200 + diff().lv * 8) * diff().shotSpeed;
        // fan count is data (Lugia 3, Rayquaza 4); micro kind/type inherit the
        // shard's own identity so the burst reads as the same projectile family.
        const fan = s.feather.fan || 3;
        for (let k = 0; k < fan; k++) {
          const off = (k - (fan - 1) / 2) * 0.24;
          spawnEnemyShot({ x: s.x, y: s.y, vx: Math.cos(base + off) * fsp, vy: Math.sin(base + off) * fsp,
            boss: true, type: s.type, species: s.species, kind: s.kind, classKey: 'micro', volleyId: fanV });
        }
        ringFx(s.x, s.y, s.feather.accel ? '#ffcc80' : '#b3e5fc', 4, 44, 2, 0.3);
        SFX.enemyShot();
        s.dead = true;
      }
      continue; // feathers own their motion — no ballistic integration
    }
    // CHRONO GEARS (Dialga duel): a gear orbits a FIXED anchor flanking the
    // boss and drips one aimed micro 'time' shot each metronome beat — a drip
    // that stacks up if ignored. Two basic hits deny it (interceptHP 2, laser
    // loop); it expires after 9s (no burst) or when Dialga falls. The two gears
    // orbit in ANTI-PHASE so one charged line can't skewer both. It IS an enemy
    // shot — it enters no flyer system.
    if (s.gear) {
      const anchor = s.gear.src;
      if (!anchor || anchor.dead) { s.dead = true; continue; }
      s.gear.t += dt * ts;
      if (s.gear.t >= s.gear.life) { s.dead = true; continue; } // expire, no burst
      const ga = s.gear.ang + s.gear.t * 1.4;
      s.x = anchor.bx + G.fx + s.gear.ox + Math.cos(ga) * s.gear.r;
      s.y = anchor.by + G.fy + Math.sin(ga) * s.gear.r * 0.62;
      s.age = 0; // orbiting — no ballistic 9s cull while it drips
      const beat = Math.floor(s.gear.t / TICK_PERIOD);
      if (beat !== s.gear.beat) {
        s.gear.beat = beat;
        // `dripEvery` (default 1) thins the drip to every Nth beat: Zarude's
        // BINDING VINES lash on every OTHER beat (dripEvery 2). Dialga/Celebi
        // leave it undefined → 1 → drip every beat (Dialga stays bit-identical).
        if (beat % (s.gear.dripEvery || 1) === 0) {
          const aim = Math.atan2(shipY() - s.y, G.paddle.x - s.x);
          const gsp = (170 + diff().lv * 8) * diff().shotSpeed;
          // the drip inherits the gear's OWN identity (Dialga time / Celebi seed /
          // Zarude vine) so the micro reads as the same projectile family — for
          // Dialga this is bit-identical (its gear is species 483 / kind 'time').
          spawnEnemyShot({ x: s.x, y: s.y, vx: Math.cos(aim) * gsp, vy: Math.sin(aim) * gsp,
            boss: true, type: s.type, species: s.species, kind: s.kind, classKey: 'micro', volleyId: nextEnemyVolley() });
          SFX.enemyShot();
        }
      }
      continue; // gears own their motion — no ballistic integration
    }
    // CHARGE CONDUITS (Zekrom duel): a gear-lifecycle anchor that descends to a
    // fixed mid-field lane and HOLDS it — no metronome drip. While it lives,
    // every BOLT STRIKE spawns an extra lightning column at its x (see case 644).
    // Two basic hits ground it (interceptHP 2); it self-expires after 10s (no
    // burst) or when Zekrom falls. It IS an enemy shot — no flyer system.
    if (s.conduit) {
      const anchor = s.conduit.src;
      if (!anchor || anchor.dead) { s.dead = true; continue; }
      s.conduit.t += dt * ts;
      if (s.conduit.t >= s.conduit.life) { s.dead = true; continue; } // expire, no burst
      if (s.y < s.conduit.holdY) s.y = Math.min(s.conduit.holdY, s.y + 150 * ts * dt); // descend, then hold
      s.age = 0; // holding a lane — no ballistic 9s cull
      continue; // conduits own their motion — no ballistic integration
    }
    // DRAIN WISPS (Yveltal duel): an exhaled wisp spirals slowly BACK UP toward
    // its summoner (inverted feather). A wisp reaching him (within ~w*0.4) HEALS
    // +3% maxHp — clamped just under the CURRENT phase's entry threshold so a
    // permanent phase transition can never be undone — then fizzles. Two basic
    // hits pop it first (interceptHP 2, laser loop). Orphan-fizzles if he falls.
    // The heal mutates hp directly, so the damage ledger never records it.
    if (s.wisp) {
      const anchor = s.wisp.src;
      if (!anchor || anchor.dead) { s.dead = true; continue; }
      s.wisp.t += dt * ts;
      const tx = anchor.bx + G.fx, ty = anchor.by + G.fy;
      const dx = tx - s.x, dy = ty - s.y, dist = Math.hypot(dx, dy) || 1;
      if (dist < anchor.w * 0.4) {
        // ABSORB → heal, clamped below the current phase's entry threshold.
        const phaseCount = bossPhaseCount(anchor);
        const capFrac = 1 - (anchor.phase - 1) / phaseCount; // entry frac of the current phase
        const cap = anchor.phase > 1 ? anchor.maxHp * capFrac - anchor.maxHp * 1e-3 : anchor.maxHp;
        anchor.hp = Math.max(anchor.hp, Math.min(anchor.hp + anchor.maxHp * 0.03, cap));
        if (!SETTINGS.reduceFlash) { ringFx(tx, ty, '#ef5350', 4, 62, 3, 0.4); sparkle(tx, ty, 5); }
        cueActor(anchor, '#ef5350', 0.45); // the drain flushes the boss red as it feeds
        if (!anchor.wispDrained) { anchor.wispDrained = true; setCombatNotice('DRAIN WISPS — SHOOT THEM DOWN', '#ef5350', 1.8); }
        SFX.enemyShot();
        s.dead = true; continue;
      }
      // gentle spiral seek: forward toward the boss plus a small perpendicular wobble
      const nx = dx / dist, ny = dy / dist;
      const spiral = Math.sin(s.wisp.t * 2.2 + s.wisp.ang) * 0.55;
      const seekSp = 82;
      s.x += (nx - ny * spiral) * seekSp * ts * dt;
      s.y += (ny + nx * spiral) * seekSp * ts * dt;
      s.age = 0; // seeking home — no ballistic 9s cull
      continue; // wisps own their motion — no ballistic integration
    }
    // LUNAR MOTES (Lunala duel): a gear-style FIXED anchor (no orbit, no drip)
    // that exists ONLY during PHANTOM PHASE. It holds its offset around her cast
    // position; the moment phaseT hits 0 for ANY reason (2 motes shot, channel
    // snap, natural end) it fizzles here. Natural-completion conversion to an
    // aimed crescent is handled at the phaseT-decrement site (it must run before
    // this fizzle). Orphan-fizzles if she falls. It IS an enemy shot — no flyer.
    if (s.mote) {
      const anchor = s.mote.src;
      if (!anchor || anchor.dead || !(anchor.phaseT > 0)) { s.dead = true; continue; }
      s.mote.t += dt * ts;
      s.x = anchor.bx + G.fx + s.mote.ox;
      s.y = anchor.by + G.fy + s.mote.oy;
      s.age = 0; // pinned to her — no ballistic 9s cull
      continue; // motes own their motion — no ballistic integration
    }
    if (s.turn) {
      const a = s.turn * dt * ts, ca = Math.cos(a), sa = Math.sin(a);
      const vx = s.vx || 0, vy = s.vy || 0;
      s.vx = vx * ca - vy * sa; s.vy = vx * sa + vy * ca;
    }
    // TAILWIND CURRENT drifts enemy micro fire the same amount as the pilot's
    // bolts (fair both ways) — shooter modes only; ball modes keep the gust
    // ball-curve. Mutates stored vx (a real wind push, not integration-scaling).
    if (G.mode !== 'classic' && G.gustT > 0 && G.gustDir && s.classKey === 'micro' && s.vx != null)
      s.vx += G.gustDir * 150 * dt;
    // TIME DILATION (Dialga): scale DISPLACEMENT on the metronome square wave —
    // stored vx/vy are never touched here (that keeps it independent of the
    // TAILWIND vx-mutation two lines up). Returns 1 outside the warp / ball modes.
    const ets = enemyShotTimeScale();
    s.y += (s.vy || 0) * ts * ets * dt;
    if (s.vx != null) s.x += s.vx * ts * ets * dt;
    else s.x += Math.sin(s.y * 0.03) * 30 * dt;
    if (s.wave) s.x += Math.sin(s.age * 5 + (s.wavePhase || 0)) * s.wave * dt;
    if (s.kind === 'mochi' && (s.x < 24 || s.x > W - 24)) s.vx = -s.vx;
    // in SPACE JUNKIE the player is a compact mon, not a wide paddle — the
    // hit zone is a small box around the ship, wherever it's flying. BLASTER
    // dodges for a living, so upgrades never widen its hurtbox (base width).
    const jk = G.mode === 'junkie';
    const py = shipY();
    // Visual scale and collision scale are independent. The ship has a small
    // core hurtbox; even a screen-filling shot never inherits its full art
    // radius as invisible splash. Classic's DAMAGE core is fixed
    // (classicCoreHalf — width mods never grow it); the wings outside it
    // are deflector armor handled just before the damage branch below.
    const hitR = s.hitR || (s.heavy ? 14 : 8);
    // AFT-021 P7: BLASTER shares classic's DEFLECTOR-CORE rule — only the
    // fixed core around the hull's center is vulnerable; the wings beyond it
    // deflect strays (below). The full-width hurtbox made every long wall
    // fight a war of attrition the paddle could not win.
    const hitW = (jk ? 13 : classicCoreHalf() + 4) + hitR;
    const hitH = (jk ? 12 : G.paddle.h / 2 + 4) + hitR;
    // PROTECT OBJECTIVE: enemy fire can strike the friendly. This narrow check
    // runs ONLY while a live friendly exists — a shot inside its hitR is
    // consumed and chips one heart pip; at 0 the traveler faints and the
    // objective FAILS. reduceFlash-safe feedback (a ring + floater, no bloom).
    // (AFT-020 generalized: the objective traveler AND any awakened Sibyl
    // clocks ride the same rule — G.friendlyList is cached once per frame)
    if (!s.dead && G.friendlyList && G.friendlyList.length) {
      let consumed = false;
      for (const fr of G.friendlyList) {
        if (fr.dead || !(fr.fhp > 0)) continue;
        const fx = fr.bx + G.fx, fy = fr.by + G.fy, fR = hitR + Math.max(fr.w, fr.h) / 2;
        if (Math.abs(s.x - fx) < fR && Math.abs(s.y - fy) < fR) {
          s.dead = true; consumed = true;
          fr.fhp--; fr.flash = 0.7;
          ringFx(fx, fy, '#ff80ab', 5, 34, 3, 0.35);
          addFloater(fx, fy - fr.h / 2 - 10, fr.fhp > 0 ? '− ♥' : 'FELL!', '#ff80ab', 12);
          tone(360, 0.07, 'sine', 0.05, -120);
          if (fr.fhp <= 0) friendlyFaints(fr);
          break;
        }
      }
      if (consumed) continue;
    }
    // BULWARK BATTERY: the hex wall floats ahead of the pilot and eats
    // ordinary shots crossing it, one segment each
    if (!s.dead && upgN('battery') && G.wallSeg > 0 && !s.boss && (s.vy || 0) > 0) {
      const wy = py - 84;
      if (Math.abs(s.x - G.paddle.x) < 66 && s.y > wy - 10 && s.y < wy + 14) {
        s.dead = true;
        const groupedMicro = s.classKey === 'micro' && G.wallVolleyId === s.volleyId && G.wallVolleyCount < 4;
        if (groupedMicro) G.wallVolleyCount++;
        else {
          G.wallSeg--;
          G.wallVolleyId = s.volleyId;
          G.wallVolleyCount = 1;
        }
        ringFx(s.x, wy, '#a5d6a7', 4, 30, 2, 0.3);
        tone(640, 0.07, 'square', 0.04, -140);
        continue;
      }
    }
    // DEFLECTOR WINGS (classic): the visual paddle beyond the fixed damage
    // core is ARMOR. A shot striking a wing is consumed with a spark — no
    // life, no i-frames burned, and it works during invuln too. This is what
    // makes every width upgrade a pure upgrade: more ball reach, more armor,
    // same small kill zone. Aimed elite/boss fire still targets your center,
    // so the counterplay (move the CORE) is untouched.
    if (!s.dead && G.mode !== 'junkie' && s.y > py - hitH && s.y < py + hitH) {
      const dx = Math.abs(s.x - G.paddle.x);
      const wingHalf = paddleW() / 2 + 4 + hitR;
      if (dx >= hitW && dx < wingHalf) {
        s.dead = true;
        statsDeflect();
        ringFx(s.x, py, '#b0e3ff', 3, 22, 2, 0.25);
        tone(520, 0.05, 'square', 0.035, -200);
        glanceFx(s.x, py - 6); // DEFLECTED: the wing turns it — the shot glances off grey-white
        // once per run, name the mechanic the moment it first saves you
        if (!G.wingTipShown) {
          G.wingTipShown = true;
          setAnnounce('shield', '#b0e3ff', 'WING DEFLECT!',
            "THE PADDLE'S EDGES ARE ARMOR — ONLY THE GLOWING CORE IS VULNERABLE", 3,
            'WIDER PADDLE = MORE ARMOR, SAME SMALL CORE');
        }
        continue;
      }
    }
    nearMiss(s,py,hitW,hitH);
    if (!s.dead && G.invuln <= 0 && s.y > py - hitH && s.y < py + hitH &&
        Math.abs(s.x - G.paddle.x) < hitW) {
      // SALVAGE DRONES (classic): a stored drone intercepts the shot short of you
      if (G.mode === 'classic' && G.salvageStored > 0 && !s.boss) {
        G.salvageStored--;
        s.dead = true;
        ringFx(s.x, py - 30, '#ea80fc', 5, 40, 3, 0.35);
        procName('droneIntercept', G.paddle.x, py - 44, 'DRONE INTERCEPT!', '#ea80fc', 12);
        tone(880, 0.08, 'square', 0.05, -160);
        continue;
      }
      const eff = shotEffect(s.type); // +1 super-effective, -1 you resist
      const pc = TYPE_COLORS[playerType()] || '#90a4ae';
      // a NORMAL shot your type resists is deflected — no life lost. Heavy elite
      // blasts punch through your resist (that's what makes elites scary).
      if (eff === -1 && !s.heavy) {
        s.dead = true;
        G.invuln = Math.max(G.invuln, 0.55); // a deflect never SHORTENS existing grace
        statsDeflect();
        glanceFx(s.x, py - 8, pc); // RESISTED: the shot glances off, a spark of your type in the fan
        ringFx(s.x, py, pc, 4, 26, 2, 0.3);
        tone(300, 0.06, 'sine', 0.04);
        // MIRROR SPECTRUM: the deflected shot's TYPE is captured as a facet
        const facetVolley = s.volleyId == null ? nextEnemyVolley() : s.volleyId;
        if (upgN('mirror') && s.type && G.facets.length < 3 && G.lastFacetVolley !== facetVolley) {
          G.lastFacetVolley = facetVolley;
          G.facets.push(s.type);
          tickFx(G.paddle.x, py - 40, '#80cbc4');
        }
        continue;
      }
      s.dead = true;
      // elite blast: a splash burst + shake land even if a shield eats the hit
      if (s.heavy) {
        const bc = s.type ? TYPE_COLORS[s.type] : '#ff7043';
        burst(s.x, py, bc, 26, 340, 0.7);
        ringFx(s.x, py, bc, 8, (s.r || 14) * 3, 4, 0.4);
        G.shake = Math.min(G.shake + 8, 16);
      }
      if (absorbHit(s.x, py, s.type, s.volleyId)) continue;
      G.invuln = 2;
      const weak = eff === 1;
      // Adventure difficulty comes from pattern pressure, not surprise
      // double-life spikes. Super-effective fire is louder, never two hits.
      // the hurt reads in light: a tight red ring — super-effective adds a
      // second, wider orange one (louder, never a word over the pilot)
      ringFx(G.paddle.x, py, '#ff5252', 4, 34, 3, 0.3);
      if (weak) ringFx(G.paddle.x, py, '#ffab40', 10, 70, 3, 0.42);
      burst(G.paddle.x, py, weak ? '#ffab40' : '#ff5252', weak ? 40 : 30, weak ? 380 : 320);
      loseLife((s.type ? typeLabel(s.type) : 'ENEMY') + (s.heavy ? ' HEAVY ATTACK' : ' ATTACK'), s);
      return;
    }
    if (s.y > H + 80 || s.y < -120 || s.x < -120 || s.x > W + 120 || s.age > 9) s.dead = true;
  }
  compactInPlace(G.enemyShots, s => !s.dead);

  // AFT-021 P1: extracted into advancePickups so the RESOLUTION beat can keep
  // the fair catch window alive after combat ends.
  advancePickups(dt, ts);

  // ---- level clear → reinforcements first, then the RESOLUTION beat, then
  // results (AFT-021 P1). The screen must visibly resolve the completion verb
  // — defeat, dispersal, rescue, stand-down — before any panel appears, and
  // nothing may damage the player once the win condition is met.
  if (G.state === 'play' && G.dramaticT <= 0 && !(G.finale && G.finale.codaHold)
    && G.bricks.every(b => b.dead || b.barrier || b.crosser || b.friendly || b.gridTerminal)) {
    // an active objective holds the wave open — SURVIVE outlasts the timer,
    // ESCORT/DEFEND protects the friendly. A FAILED objective releases the
    // wave to a normal attrition clear (losing the bonus is the only cost).
    if (G.objective && !G.objective.done && !G.objective.failed) return;
    // the enemies are gone — any ROCK TOMB barriers crumble on their own
    for (const b of G.bricks) if (!b.dead && b.barrier) { b.dead = true; burst(b.bx + G.fx, b.by + G.fy, '#a1887f', 12, 180, 0.5); }
    // THE QUICK PICK (levels 1 and 4 of the flight game): the first
    // mini-round is down and the field is empty — the two-card hand opens
    // here, and the second mini-round is armed only after the pick resolves
    // (a draft freezes update(), so nothing may be mid-entrance behind it)
    if (quickPickDue()) { advanceQuickPick(dt); return; }
    G.qpArm = null;
    if (G.reinforce > 0) {
      // THE LATE ROUNDS (pacing step 5): flights inside a round chain at
      // once, as they always have; when a round's last flight falls the
      // field stays EMPTY for a short breath before the next round opens
      const R = G.round;
      if (R && R.left <= 0 && R.n < R.plan.length) { advanceRoundBreak(dt); return; }
      G.reinforce--;
      if (R) R.left--;
      spawnReinforcement(R ? 'flight' : undefined);
      return;
    }
    // A gauntlet is not clear between rounds, even though every entity from
    // the previous round is dead for one frame. The RAID has no rounds —
    // its Sovereign falling IS the clear (phase stays 0 by design).
    if (G.gauntlet && G.gauntlet.phase < 2 && !(G.finale && G.finale.format === 'raid')) return;
    // waits for the generous catch window, then continues whether caught or
    // deliberately left behind.
    if (secretEligible() && G.level <= 2 && !G.secret.shards[G.level - 1] && !G.secret.offered[G.level - 1]) {
      spawnRiftShard(G.level - 1, W / 2, Math.max(110, H * 0.22));
      return;
    }
    if (G.secret.pendingShard != null) return;
    // The win is decided THIS FRAME. Everything after this line is
    // presentation: hostile fire dissolves, remaining actors resolve their
    // exits, late pickups get a harmless catch window — then results.
    beginStageResolution();
    return;
  }
}

// ── THE ROUND BREAK (pacing step 5) ─────────────────────────────────────────
// Called every frame from the clear block while a late stage sits between
// rounds — i.e. only while every hostile is dead. First frame: the round's
// stray fire dissolves (the win of a round must look won) and the HUD pips
// step. Then ROUND_BREATH seconds of empty field — play never stops, the
// player keeps flying and catching pickups, nothing opens — and the next
// round's first flight arrives under ONE top-lane strip. Deterministic: no
// gameRand, no wall clock (the pip flare alone rides the wall clock).
function advanceRoundBreak(dt) {
  const R = G.round;
  if (R.breathT < 0) {
    let sparks = 0;
    for (const s of G.enemyShots) if (!s.dead && !s.boss && sparks < 10) { burst(s.x, s.y, '#b0bec5', 5, 120, 0.3); sparks++; }
    G.enemyShots.length = 0; G.telegraphs.length = 0; G.columnStrikes.length = 0;
    R.breathT = 0;
    roundCue(R.n, R.plan.length, false, true); // the finished round's pip fills
    SFX.comboUp(1);
    return;
  }
  R.breathT += dt;
  if (R.breathT < ROUND_BREATH) return;
  R.breathT = -1;
  R.n++;
  R.left = R.plan[R.n - 1] - 1;
  G.reinforce--;
  const L = statsCur();
  if (L) (L.roundAt = L.roundAt || []).push(+(L.t || 0).toFixed(1));
  // the reached round is where a knockout resumes (never persisted)
  G.roundCkpt = { lvl: G.level, n: R.n };
  spawnReinforcement('open');
  // the retry never opens under immediate fire, and neither does a round
  G.enemyShotCD = Math.max(G.enemyShotCD || 0, 1.2);
  announceRound(R.n, R.plan.length);
}
// the round cue: HUD pips (roundInfo) + a short flare; a round OPENING also
// rides one compact top-lane strip. Presentation only.
function roundCue(n, total, boss, cleared) {
  G.roundCue = { n, total, boss: !!boss, cleared: !!cleared, t0: (typeof performance !== 'undefined' ? performance.now() : 0) };
}
function announceRound(n, total) {
  roundCue(n, total, false, false);
  const last = n >= total;
  setAnnounce('swift', genFor(G.level).accent, 'ROUND ' + n + '/' + total,
    last ? 'THE LAST FLIGHT' : 'A FRESH FLIGHT', 2.2, null, null, false, false, 'info');
}
// a knockout in round 2+ of a late stage: the rebuilt stage fast-forwards to
// the reached round — earlier rounds stay won, the current one restarts from
// its own entry (the ordinary-stage sibling of the finale checkpoint). The
// rebuilt opening formation retires silently: no kills, drops, resonance or
// score — it was already beaten. Deterministic; nothing is saved.
function resumeStageRound(n) {
  const R = G.round;
  if (!R || n <= 1 || n > R.plan.length) return false;
  for (const b of G.bricks) if (!b.dead && !b.friendly) b.dead = true;
  G.enemyShots.length = 0; G.telegraphs.length = 0; G.columnStrikes.length = 0;
  if (G.director) for (const bt of G.director.beats) bt.fired = true; // the stage's script already played
  R.n = n - 1; R.left = 0; R.breathT = ROUND_BREATH - 0.35; // a short beat, then the round opens
  let rest = 0;
  for (let i = n - 1; i < R.plan.length; i++) rest += R.plan[i];
  G.reinforce = rest;
  return true;
}

// ── THE QUICK PICK BEAT ────────────────────────────────────────────────────
// Called every frame from the clear block while a quick pick is due — i.e.
// only while every hostile is dead (barriers have just crumbled). On the
// first frame every hostile shot, telegraph and lane strike dissolves and a
// held charge disarms (the resolution beat's own rules); the hand then opens
// after QUICK_PICK_BEAT seconds, and never while anything is still on the
// field: a live shot, a telegraph, a bonus crosser on its way out, or a
// pickup still falling (bounded at 3s — a pickup simply resumes its fall).
// No gameRand, no wall clock: the hand opens at a fixed point of the sim.
// (2026-12-12 freeze fix) The clear block that calls this already treats
// crossers, friendlies and grid terminals as NOT holding a wave — so waiting
// here for them to be DEAD could wait forever: a parked crosser left the
// stage returning early every frame, weapons disarmed, no hand, no way on.
// Now only a HOSTILE actor blocks; a passer-by gets a short grace to fly
// out of shot (it is frozen behind the cards otherwise) and then the hand
// opens regardless.
const QUICK_PICK_PASSER_GRACE = 2.5;
function quickPickFieldClear(armT) {
  if (G.enemyShots.length || G.telegraphs.length || G.columnStrikes.length) return false;
  for (const b of G.bricks) {
    if (b.dead) continue;
    const passer = b.crosser || b.friendly || b.gridTerminal;
    if (!passer) return false;
    if (armT == null || armT < QUICK_PICK_PASSER_GRACE) return false;
  }
  return true;
}
function advanceQuickPick(dt) {
  if (!G.qpArm) {
    let sparks = 0;
    for (const s of G.enemyShots) if (!s.dead && sparks < 10) { burst(s.x, s.y, '#b0bec5', 5, 120, 0.3); sparks++; }
    G.enemyShots.length = 0; G.telegraphs.length = 0; G.columnStrikes.length = 0;
    chargeHeld = false; chargeTouchId = null; touchFirePendingId = null;
    G.charge = 0; G.chargeFullT = 0;
    G.qpArm = { t: 0 };
    return;
  }
  G.qpArm.t += dt;
  // WATCHDOG: whatever holds the field, the stage never waits on the hand
  // for more than 6s — the quick pick is forfeited and the round goes on
  if (G.qpArm.t > 6) { G.qpArm = null; G.qpTaken[G.level] = true; return; }
  if (G.qpArm.t < QUICK_PICK_BEAT || !quickPickFieldClear(G.qpArm.t)) return;
  if (G.powerups.length && G.qpArm.t < 3) return;
  const armT = G.qpArm.t;
  G.qpArm = null;
  if (!openQuickPick(armT)) G.qpTaken[G.level] = true; // never re-arm a hand that would not open
}
function openQuickPick(armT) {
  if (!combatIsLive() || !quickPickFieldClear(armT)) return false; // belt and braces: never over a fight
  const lvl = G.level;
  if (!dealQuickPick()) { G.qpTaken[lvl] = true; return false; } // nothing to offer: the stage just goes on
  const L = statsCur();
  if (L) L.quickAt = +(L.t || 0).toFixed(1);
  G.quickPick = { lvl };
  G.announce = null; G.announceQueue = []; // a stale combat card would sit on the hand
  if (typeof captureArenaPlate === 'function') captureArenaPlate(); // nothing moves behind the cards
  G.state = 'upgrade'; G.stateT = 0;
  draftSel = null; upgradeTreeOpen = false; G.rerolled = false;
  SFX.levelUp();
  a11yAnnounce('Quick pick. The field is clear. Choose one of two upgrades.', true);
  return true;
}

// ── AFT-021 P1: THE STAGE-RESOLUTION BEAT ──────────────────────────────────
// A short authored state between the win condition and the results panel.
// On entry the fight is OVER as a matter of state: the ledger closes, every
// hostile projectile/telegraph/beam dissolves, weapons disarm, and each
// remaining actor is classified by its completion verb. The beat then plays
// the exits — dispersed actors accelerate out, rescued friendlies fly to
// safety, neutralized scenery powers down — and settles into results only
// when the screen is visually resolved (or the 1.1s safety timeout retires
// the stragglers). Departing actors grant NOTHING: no kills, drops, catches,
// Surge, or relic procs — they retire silently, outside every kill hook.
function beginStageResolution() {
  statsEndLevel(); // combat time ends at the win moment, not at the panel
  buildFxStageEnd(); // the build strip's NEW pips retire (presentation only)
  // finale mastery reads the WIN-MOMENT field — evaluate before departures
  // and stand-downs mutate it (completeFinale is idempotent; the settle
  // calls become confirmations)
  if (stageIdx(G.level) === 2) completeFinale();
  if (G.rush) rushRecordSplit(); // BOSS RUSH: this Sovereign's split closes at the win moment
  const R = { t: 0, minHold: 0.65, timeout: 1.1, outcomes: { dispersed: 0, rescued: 0, neutralized: 0 } };
  // hostile presence dissolves NOW — a soft spark where each shot was
  let sparks = 0;
  for (const s of G.enemyShots) {
    if (!s.dead && sparks < 10) { burst(s.x, s.y, '#b0bec5', 5, 120, 0.3); sparks++; }
  }
  G.enemyShots.length = 0;
  G.telegraphs.length = 0;
  G.columnStrikes.length = 0;
  G.invuln = Math.max(G.invuln, 2); // belt-and-braces under the combatIsLive() gate
  // weapons disarm: a held charge releases harmlessly, touch intent clears
  chargeHeld = false; chargeTouchId = null; touchFirePendingId = null;
  G.charge = 0; G.chargeFullT = 0;
  // classify every remaining actor by its completion verb
  for (const b of G.bricks) {
    if (b.dead) continue;
    if (b.friendly) {
      R.outcomes.rescued++;
      b.resolveOut = 'rescued';
    } else if (b.gridTerminal || (b.hp >= 900 && !b.isBoss && !b.subBoss && !b.mythic)) {
      // persistent scenery: stays, but powers down — no bars, rings, or
      // targeting may survive on it (render reads stoodDown)
      R.outcomes.neutralized++;
      b.stoodDown = true;
    } else if (b.crosser) {
      R.outcomes.dispersed++;
      b.resolveOut = 'dispersed';
    } else {
      // anything else the clear guard exempted resolves as a dispersal
      R.outcomes.dispersed++;
      b.resolveOut = 'dispersed';
      if (!b.crosser) b.crosser = { vx: ((b.bx + G.fx) < W / 2 ? -1 : 1) * Math.max(160, W * 0.22), bobPh: Math.random() * 6 };
    }
  }
  G.resolve = R;
  if (stageIdx(G.level)===2) fieldSound('victory');
  G.state = 'resolve'; G.stateT = 0;
  // AFT-021 P8: each completion verb SOUNDS different — a dispersal
  // whooshes away, a rescue chimes upward, a stand-down powers off
  if (R.outcomes.rescued) { tone(620, 0.14, 'sine', 0.06, 340); tone(930, 0.16, 'sine', 0.05, 240); }
  else if (R.outcomes.dispersed) { noiseBurst(0.28, 0.07); tone(420, 0.2, 'sine', 0.04, -180); }
  else if (R.outcomes.neutralized) { tone(300, 0.22, 'square', 0.04, -160); }
  // the clear celebration plays over the departures, not behind a panel
  const palette = ['#ffd54f', '#66bb6a', '#42a5f5', '#ec407a', '#ab47bc', '#ff7043'];
  for (let i = 0; i < 6; i++) {
    burst(W * (0.15 + Math.random() * 0.7), H * (0.2 + Math.random() * 0.3),
      palette[i % palette.length], 14, 280, 1.2);
  }
}
function updateResolve(dt) {
  const R = G.resolve;
  if (!R) { settleStageResolution(); return; }
  R.t += dt;
  let visible = 0;
  for (const b of G.bricks) {
    if (b.dead || b.stoodDown || b.dormant) continue;
    const x = b.bx + G.fx, y = b.by + G.fy;
    const on = x > -60 && x < W + 60 && y > -60 && y < H + 60;
    if (b.resolveOut === 'rescued') {
      b.by -= (170 + R.t * 260) * dt; // the ally climbs to safety
      if (Math.random() < 0.25) sparkle(x, y + 14, 1, false);
    } else if (b.crosser) {
      // dispersal: the exit accelerates, with a shared departure trail
      const accel = 1 + Math.min(2.4, R.t * 2.6);
      b.bx += b.crosser.vx * accel * dt;
      b.by += Math.sin(G.time * 4 + (b.crosser.bobPh || 0)) * 24 * dt;
      if (Math.random() < 0.3) burst(x - Math.sign(b.crosser.vx) * 14, y, '#90a4ae', 1, 60, 0.25);
    }
    if (!on) { b.dead = true; continue; } // silently retired — no kill hooks, no rewards
    visible++;
  }
  if (R.t >= R.timeout && visible > 0) {
    // the safety timeout force-retires stragglers so results can never hang
    for (const b of G.bricks) if (!b.dead && !b.stoodDown && !b.dormant) b.dead = true;
    visible = 0;
  }
  // the fair catch window rides the HARMLESS beat now: late drops fall (a
  // touch faster each second) and remain catchable; gravity bounds the wait
  advancePickups(dt, 1, 1 + Math.min(1.6, R.t * 0.5));
  const pickupsLeft = G.powerups.length > 0;
  if (R.t >= R.minHold && visible === 0 && (!pickupsLeft || R.t >= 6)) settleStageResolution();
}
function settleStageResolution() {
  const R = G.resolve || { outcomes: {} };
  G.resolve = null;
  {
    // ---- THE NINEFOLD DAWN: clearing stage 27 on a real journey ENDS the
    // old loop survives as TIME SPIRAL, an explicit choice on the ending's
    // final beat. Trials and dailies keep their existing flow.
    if (G.level === 27 && !G.trial && !G.daily) {
      G.score += Math.round((300 + 2 * 250) * (G.fx_score ? 2 : 1));
      completeFinale(); // the final chase resolves its mastery INTO the Dawn
      beginEnding();
      return;
    }
    const clearedStage = stageIdx(G.level);
    const secretVictory = !!(G.secret.vmax && clearedStage === 2);
    if (clearedStage === 2) completeFinale(); // resolve mastery BEFORE results read it
    // AFT-020 PREPARATION: completing the Challenge stage's realm objective
    // banks ONE temporary benefit for the finale — spent at the finale
    // build, expired at its clear, never a permanent pick or extra offer.
    {
      const Lc = statsCur();
      if (clearedStage === 1 && Lc && Lc.objectiveDone && !G.trial && !G.daily) {
        G.prep = { realm: regionIdx(G.level) };
        setAnnounce('shield', '#a5d6a7', 'PREPARATION SECURED',
          'THE FINALE OPENS WITH A READIED DEFENSE', 2.8);
      }
      if (clearedStage === 2) G.prep = null; // preparation never outlives its finale
    }
    G.score += Math.round((300 + clearedStage * 250) * (G.fx_score ? 2 : 1));
    // ---- STAGE RESULTS (Milestone 1): every clear pauses on a one-tap
    // interstitial — score, the combat ledger, and mastery objectives —
    // BEFORE the draft. Built while statsCur() still points at the
    // cleared level and G.level is pre-increment.
    G.results = buildStageResults();
    recordJourneySplit(G.results);
    {
      const oc = R.outcomes || {};
      a11yAnnounce('Stage clear. ' + (G.results.kills || 0) + ' defeated'
        + (oc.dispersed ? ', ' + oc.dispersed + ' dispersed' : '')
        + (oc.rescued ? ', ' + oc.rescued + ' rescued' : '')
        + (oc.neutralized ? ', ' + oc.neutralized + ' neutralized' : '')
        + '. Tap to continue.', true);
    }
    // AFT-021 P1: results speak the completion VERBS — what was defeated,
    // what fled, who was saved, what powered down (drawResults reads it)
    G.results.outcomes = R.outcomes || {};
    // AFT-021 P2: snapshot the resolved arena as the panels' static backdrop
    if (typeof captureArenaPlate === 'function') captureArenaPlate();
    G.announce = null; G.announceQueue = []; // stale clear-time cards would overlap the panel
    G.level++;
    G.state = 'results'; G.stateT = 0;
    SFX.stageClear();
    if (G.results.objectives.some(o => o.isNew)) setTimeout(() => SFX.medal(), 650);
    G.clearedStage = clearedStage;
    if (clearedStage === 2) completeFinale(); // AFT-020: close the beat clocks + ledger stamp
    if (G.deathsThisWave === 0) G.adapt = Math.min(1.15, G.adapt * 1.04); // flawless → push back
    // AFT-007: the region-clear life rides the AEGIS capstone now (the old
    // `revive` key is the CROWNED RELIC weapon tier)
    // AFT-008 §9.7: the realm reward RESTORES a missing segment — it never
    // grows the maximum again (the +1 max lives on acquisition, once)
    if (clearedStage === 2 && upgN('aegisX') && G.lives < Math.max(1, G.livesMax)) {
      G.lives++;
      statsLifeGain('aegisX');
      addFloater(W / 2, H * 0.42, PATHS.aegis.tiers[3].name + ' — SEGMENT RESTORED', '#66bb6a', 20);
    }
    // AFT-024 THE STAGE DIVIDEND: every ORDINARY stage clear deals a draft
    // — one guaranteed decision per stage, at the results beat, never
    // mid-fight. A REALM FINALE opens THE AETHER FORGE instead (its
    // mastery-sized Refine hand keeps AFT-020's wider-draft reward), so the
    // campaign runs 18 stage hands + 9 realm decisions. The Rift's secret
    // bounty draft is untouched.
    G.upgradeChoices = null;
    G.forge = (clearedStage === 2 && !secretVictory) ? { step: 'menu' } : null;
    if (clearedStage !== 2 && !secretVictory) dealStageDividend();
    if (clearedStage === 2) G.focus = Math.min(3, (G.focus || 0) + 1); // AFT-009R P5: +1 Focus per realm, cap 3
    if (secretVictory) rollUpgradeChoices();
    if (secretVictory) {
      G.secret.completed = true;
      G.secret.vmax = false; // the fight is won — drop the rift background
      G.score += 3000;
      // a single event, not two chained drafts (holdBonusPick, input.js) —
      G.bonusPicks = 2;
    }
    // The constellation is the primary choice surface for every normal hand —
    // tiers, bridges, superskills, and satellites all live on the map now.
    upgradeTreeOpen = false; // AFT-009R P4: cards are the one installation surface
    draftSel = null; // nothing inspected yet on a fresh draft
    if (upgradeTreeOpen) syncTreeSelectionToDraft();
    G.rerolled = false; // bonus drafts are normal, rerollable hands
    // the game's biggest beat — a full evolution ceremony plays before the
    // draft. The ceremony OWNS the partner evolution (bumps starterLvl now),
    // so buildLevel won't re-announce it with the plain banner later.
    // (BOSS RUSH plays it too: a rush crosses the act boundaries for real,
    // and the Forge that follows must see the partner's true Form)
    if ((!G.trial || G.rush) && !secretVictory && actIdx(G.level) > actIdx(G.level - 1)) {
      const sm = SKIN.starterMon[G.starter];
      const newLvl = starterStage(G.level, G.starter);
      let evo = null;
      if (sm && newLvl > G.starterLvl) {
        const ids = sm.ids, names = sm.names;
        evo = {
          fromId: ids[G.starterLvl - 1], toId: ids[newLvl - 1],
          fromName: names[G.starterLvl - 1], toName: names[newLvl - 1],
          type: G.starter,
          abilityOnly: ids[newLvl - 1] === ids[G.starterLvl - 1],
          ability: sm.ability + ' ' + romanTier(newLvl) + ' — ' + sm.tiers[newLvl - 1],
        };
        getSprite(evo.toId);
        getSprite(evo.fromId);
        applyStarterTierUpgrade(G.starterLvl, newLvl);
        G.starterLvl = newLvl;
      }
      // the ceremony PENDS behind the results screen: clear → results →
      // ceremony → draft. advanceResults() routes to it when set.
      G.ceremony = { act: actIdx(G.level), t: 0, evo, burst1: false, burst2: false };
    }
    // BOSS RUSH: the results read this Sovereign's split; the ninth ends the
    // rush (no Forge), any earlier one arms the two armory hands
    if (G.rush && clearedStage === 2) {
      const sp = G.rush.splits[G.rush.splits.length - 1];
      if (sp) { G.results.rushSplit = sp.t; G.results.rushIdx = G.rush.splits.length; }
      // the next stop is the next SOVEREIGN — the ordinary stages are skipped
      const nl = G.level + 2;
      G.results.nextName = nl > 27 ? null : (stageTitle(nl) || genFor(nl).name + ' · ' + SKIN.stageNames[2]);
      rushAfterFinaleClear();
    }
    SFX.levelUp();
    // PACING STEP 3 — ONE SCREEN BETWEEN EARLY STAGES: in realms 1 and 2 an
    // ordinary clear goes straight to its hand, with the results as one
    // strip in the hand's header (time · defeated · hits · mastery). A
    // 20-second stage no longer hands the player two panels in a row. The
    // results are still BUILT (medals, the ledger, the arena plate) — only
    // the separate interstitial is skipped, and results never ran any sim.
    if (earlyResultsMerge(clearedStage, secretVictory)) {
      G.resultsStrip = G.results; G.results = null;
      G.state = 'upgrade'; G.stateT = 0;
    }
    // (the clear confetti fires at RESOLUTION entry now — celebration plays
    // over the live departures, never frozen behind a panel)
  }
}
// combat and the resolution beat (AFT-021 P1). fallMul gently speeds late
// drops during resolution so the catch window stays fair but bounded.
function advancePickups(dt, ts, fallMul = 1) {
  for (const pu of G.powerups) {
    pu.y += pu.vy * ts * dt * fallMul; pu.rot += dt * 3;
    if (pu.orb) pu.x += Math.sin(pu.rot * 0.9) * 26 * dt; // orbs waft down gently
    if (pu.secretShard) {
      pu.secretT -= dt;
      if (pu.swift) {
        // classic's ONE-PASS shard: fast, swaying, never homing — get the
        // paddle under it or the rift closes when it drops past the floor
        pu.x += Math.sin(pu.rot * 1.35) * 46 * dt;
      } else {
        // a shard freed from a downed courier is generous: the shoot-down was
        // the test, so this catch bends toward the player on a long window
        pu.x += (G.paddle.x - pu.x) * Math.min(1, dt * 2.6);
        pu.vy = pu.y > shipY() - 120 ? 48 : 72;
      }
    }
    { // AFT-007: the item magnet is BASELINE phone QoL now — every build gets
      // the drift (the old `magnetize` key is the RELIC GLAIVE weapon tier)
      const dx = G.paddle.x - pu.x;
      pu.x += Math.sign(dx) * Math.min(Math.abs(dx) * 2, 60) * dt;
    }
    const pw = paddleW(), py = shipY(); // the ship catches wherever it flies
    // Overgrowth widens the pickup catch envelope at each evolution.
    const reach = 18 + starterMod('catchReach', 0);
    if (pu.y > py - 20 && pu.y < py + 24 && Math.abs(pu.x - G.paddle.x) < pw / 2 + reach) {
      pu.dead = true;
      collectPickup(pu);
    }
    if (!pu.dead && pu.secretShard && (pu.secretT <= 0 || pu.y > H + 30)) {
      pu.dead = true;
      if (G.secret.pendingShard === pu.shardIndex) G.secret.pendingShard = null;
      setAnnounce('alert', '#78909c', 'THE RIFT CLOSED',
        'SHARD ' + (pu.shardIndex + 1) + '/3 WAS LEFT BEHIND', 2.5,
        SKIN.secret.missWarn || 'MISS ANY PIECE AND THE NORMAL FINALE REMAINS');
    } else if (!pu.dead && pu.y > H + 30) pu.dead = true;
  }
  compactInPlace(G.powerups, p => !p.dead);
}

// The skill windows run on simulation time. Their rewards never consult the
// renderer, wall clock or random stream. A retry starts a fresh set of windows.
function resetTechnique() {
  G.tech = { grazeAt:-2, counterUntil:-1, lastTap:-2, count:0, cover:null };
}
function skillCue(label,col) {
  G.tech.count++;
  procName('technique',G.paddle.x,shipY()-42,label,col,12);
}
function nearMiss(s,py,hitW,hitH) {
  if (G.mode!=='junkie' || !aetherRules() || G.invuln>0 || s.dead || s.grazed ||
      s.y<py+hitH || s.y>py+hitH+9 || !(s.vy>0)) return;
  s.grazed=true;
  const d=Math.abs(s.x-G.paddle.x)-hitW;
  if (d<0 || d>9 || G.time-G.tech.grazeAt<1.5) return;
  G.tech.grazeAt=G.time;
  G.tech.counterUntil=G.time+1.6;
  skillCue('GRAZE · COUNTER READY','#98ffdf');
  ringFx(s.x,py+hitH,'#98ffdf',2,15,1,.23);
}
function ventTap(auto) {
  if (G.mode!=='blaster' || !aetherRules()) return;
  const rest=G.time-G.tech.lastTap;
  G.tech.lastTap=auto ? -2 : G.time;
  if (!auto && rest>=.52 && rest<=.84 && G.heat>=.36) {
    G.heat=Math.max(0,G.heat-.12);
    skillCue('VENT · HEAT −12%','#8aeaff');
  }
}
function returnAngle(b,rel,py) {
  const aim=-Math.PI/2+rel*1.05;
  if (G.mode!=='classic'||!aetherRules()) return aim;
  b.precise=Math.abs(rel)<=.145;
  if (b.precise) {
    if (stageIdx(G.level)===2) { G.score+=15; b.precise=false; skillCue('PERFECT +15','#ffe8a7'); }
    else skillCue('PERFECT RETURN','#ffe8a7');
  }
  return aim;
}
function techniqueHit(br,L,bx,dmg) {
  if (!aetherRules() || G.mode==="classic") return dmg;
  if (G.mode==='blaster' && L.charged && L.cracked===br && Math.abs(L.x-bx)<=br.w*.2) {
    skillCue('CORE BREAK','#ffe196');
    return dmg*1.35;
  }
  if (G.mode!=='junkie') return dmg;
  if ((L.basic || L.charged) && G.tech.counterUntil>=G.time && !shieldGeneratorFor(br)) {
    G.tech.counterUntil=-1;
    CinemaFX.emit(bx,L.y,'electric','break');
    dmg*=pathLvl('impact') && pathLvl('prism') ? 1.5 : 1.32;
  }
  return dmg;
}
