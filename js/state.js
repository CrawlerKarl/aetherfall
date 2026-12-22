'use strict';
// ============================================================
//  GAME STATE
// ============================================================
const MEGA_DUR = 5;      // Mega Evolution duration in seconds
// Owner playtest 2026-12-16 (the Surge "doesn't last long enough to be worth
// waiting for"): the FLIGHT game's Surge runs 2s longer at every tier (7/9/11s).
// BREAKER and BLASTER keep 5/7/9 — the longer window there put the L27
// BLASTER finale under its 40s floor and the L9 mode ratio over its 2.5 cap.
const MEGA_FLIGHT_BONUS = 2;
// skill-tree-aware caps (capstones raise them)
function shieldCap() { return 3 + 2 * upgN('bulwark'); }
function megaDur() { return (upgN('megaX') ? 9 : upgN('blaze') ? 7 : MEGA_DUR) + (G.mode === 'junkie' ? MEGA_FLIGHT_BONUS : 0) + starterMod('megaDur', 0); }
// ---- MEGA stays a button worth pressing (balance round 2026-07-21) ----
// A flat ×1.25 was drowned out by late-region enemy HP (~×2.6 by the finale),
// so the overdrive now scales on TWO axes: the JOURNEY (+12% bolt / +9% ball
// per region, capped at the ninth so TIME SPIRAL loops don't run away) and
// SURGE-path investment (+10% per rank — the path literally empowers the
// button, capstone on top). Both modes' numbers track their enemy-HP curves.
function megaRegions() { return Math.min(8, Math.floor((G.level - 1) / 3)); }
function megaBoltMul() {
  // AFT-021 P6: the journey term eases 0.12 → 0.08 — with the new baseline
  // weapon growth (journeyDmgMul) ALSO scaling Surge-window bolts, the old
  // slope stacked into 30–40 dps late-window bursts that erased whole
  // finale formats (measured L24 raid: 6 kills, 719 damage, 12 seconds)
  return ((upgN('megaX') ? 1.4 : 1.25) + 0.08 * megaRegions()) * (1 + 0.10 * pathLvl('surge'));
}
function megaBallDmg() {
  return (upgN('megaX') ? 4.2 : 3) * (1 + 0.07 * megaRegions()) * (1 + 0.10 * pathLvl('surge'));
}
// ── AFT-021 P6: BASELINE WEAPON GROWTH ─────────────────────────────────────
// The vessel's own armament matures with the journey (+6% core damage per
// realm reached, ×1.48 by the finale) INDEPENDENT of drafts — permanent
// picks specialize the weapon, they are no longer the only way damage keeps
// pace with late durability. Applies to the CORE weapon only (bolts, charge,
// ball, drones) at the weapon sites; fusion procs and item effects carry
// their own numbers.
function journeyDmgMul() { return 1 + 0.06 * megaRegions(); }
// ── AFT-021 P5: MEASURED WORK COEFFICIENTS ─────────────────────────────────
// The one-size-fits-all Sovereign HP pool measured 8–27s late finales and
// 300–600s early ball/wall finales. Work is now budgeted per realm from the
// measured expected-DPS curves (docs/baselines/aft021-campaign.json):
// FINALE_WORK holds the shared per-realm scale (late realms carry real
// durability so their authored formats get SEEN); FINALE_WORK_MODE scales
// the walled modes' slower early delivery. Attack RULES never change per
// mode or skin — only the work budget. beUnit rides the same helper so a
// Sovereign-equivalent stays ≈3 per finale in every mode.
// AFT-023: re-fit for the disciplined (~18-22 pick) economy WITH the
// finale knockout checkpoint: r5 3.9→4.3 lifts L18 into the 60-100s
// target, r6 stays 16 (the rite is chain-fast regardless — owner-flagged),
// r7 25→24 and r8 9.3→9.0 price the raid/chase against the slightly
// weaker builds without the old full-restart spirals (the checkpoint,
// not the work vector, is what killed the 424.9s L27 outlier).
const FINALE_WORK = [1.15, 1.95, 2.3, 2.7, 4.2, 4.8, 16, 24, 9.0];
const FINALE_WORK_MODE = {
  // (r3 0.55→0.66, AFT-029: BREAKER's siege sat UNDER its own 70–180s
  // target at a 62s mean in every recent matrix; when the knife-edge
  // STARFIGHTER siege cell landed on its slow branch — a seed reshuffle,
  // attributed with a control run, not a real shift — the mode ratio
  // crossed its cap. The fix belongs to the mode that was short.)
  classic: [0.28, 0.30, 0.66, 0.68, 0.85, 1.50, 0.85, 1.40, 0.90],
  blaster: [0.22, 1.0, 0.24, 0.85, 0.62, 2.75, 1.08, 0.45, 0.9],
  // PACING STEP 3 (the faster start, 2026-12-12): the flight game's first
  // two Sovereigns carry 25% less work. The first boss was the longest
  // unrewarded stretch of the opening (62-83s for the autopilot, faced with
  // two upgrades). Measured: L3 74.0s → see MATRIX_PACE_STEP3; BREAKER and
  // BLASTER rows are untouched (their finale bands were never the problem).
  // PACING STEP 5 (the late rounds, 2026-12-12): realms 4-9 carry more
  // work in the flight game so "three rounds of bosses" last (3-seed
  // medians L12 50→60s, L15 57→61s, L18 59→70s, L21 60→65s, L24 46→48s,
  // L27 51→70s). The last three are CEILINGS, not shortfalls to close with
  // a bigger number: at ×1.3/1.3-1.6/1.4 three to five of nine continuous
  // journeys ground to the sim cap (weak builds, 13-26 knockouts on the
  // raid or the chase); at these values nine of nine reach the ending.
  // (r5 1.2→1.25: the single-seed F-drift difficulty probe sits on a knife
  // edge at L15 — 1.2 and 1.3 read hard ≤ easy by one hit, 1.1 and 1.25
  // do not; the cell median is 60-61s at all four.)
  // (r6 1.25→1.35, 2026-12-16: the longer Surge — 5→7s, owner playtest —
  // put the L18 cell under its 50s floor at 48.9s; 1.35 reads 51.0s.)
  junkie: [0.75, 0.75, 1, 1.3, 1.25, 1.35, 1.1, 1.15, 1.2],
};
// THE RING'S OWN WORK (balance fix, 2026-12-12; docs/ELEMENTS_PLAN.md "After
// the merge"). On a five-element skin BLASTER's rescue orb is exact: the
// walled modes send one when much of the field resists the live attack, and
// the family rule answers "the biggest family on screen" — which on a
// five-family ring is very often the Sovereign's own (the 18-type chart
// answered the single most common TYPE). Measured on the fire benchmark: the realm-9 chase's Sovereign took 315-324 of its
// damage from one STORM orb and fell in 17s instead of 42s (no-knockout
// clears 33-36s where the 18-type build ran 49s); the realm-4 hourglass cell
// lost its slow seed and read 39.9s. Both sat under BLASTER's 40s floor. The
// ring is the cause, so the ring carries the work: these two entries REPLACE
// the BLASTER row's on a family skin only (realm 4 0.85 → 0.95, realm 9
// 0.9 → 1.05; measured after: 44.9 / 61.0 / 27.3s and 48.0 / 55.2 / 42.2s,
// table above untouched. Retune WITH the row it overrides, never alone.
// THE MERGES' WORK (2026-12-22, js/merges.js): the flight game reaches a
// merged weapon by realm 2 and fusions by realm 4, so two Sovereigns that
// fell under their band carry a little more (realm 2 0.75 → 0.85, realm 6
// 1.25 → 1.35). The rest held: a merge replaces a rank pick, not a boss.
const FINALE_WORK_MODE_RING = { blaster: { 3: 0.95, 8: 1.05 }, junkie: { 1: 0.85, 5: 1.35 } };
function finaleWorkMode(rIdx) {
  const ring = elementFams() && FINALE_WORK_MODE_RING[G.mode];
  if (ring && ring[rIdx] != null) return ring[rIdx];
  return (FINALE_WORK_MODE[G.mode] || [])[rIdx] ?? 1;
}
function sovereignHp(rIdx, cycle) {
  const p = preset();
  const modeMul = finaleWorkMode(rIdx);
  // (tall phones: the 30% larger boss-class hitboxes land more of every
  // volley — measured over the 27 phone finale cells, 57.9s → 54.2s — so
  // the pool there carries +12% to hold the same fight length)
  return Math.max(9, Math.round((19 + rIdx * 9 + cycle * 32) * p.bossHp
    * (FINALE_WORK[rIdx] ?? 1) * modeMul * (bossScale() > 1 ? 1.12 : 1)));
}
// Late ordinary waves grow real durability too (the L23 6-second stage):
// flyer/elite/reinforcement HP compounds past the campaign's midpoint —
// and the OPENERS stop one-tapping (the 13-second L2/L5).
// AFT-023: the curve starts earlier and rises through the whole back half —
// the old (r-4)·0.22 left L10–L26 clearing in ~20-25s flat while build DPS
// grew ×15 (measured, matrix-aft009r): midgame targets 30-45s, late 40-60s.
// PACING STEP 3 (the faster start): the second flight of the flight game's
// first two stages is a SHORT flight of the realm's ordinary rank and file —
// `n` riders (before any a tall phone is owed) at `hp`× the preset's brick
// HP, unevolved and normal-sized. The full flight (11 evolved riders, 3 HP)
// made the second half of level 1 take 15-40s across seeds against a ~10s
// first half; this makes the two mini-rounds a matched pair.
const EARLY_FLIGHT = { 1: { n: 9, hp: 2 }, 2: { n: 4, hp: 2 } }; // (L1 8→9: a 412px phone measured 13.9s, 0.1s under the opening floor)
function lateWaveMul(regionsIn) { return 1 + Math.max(0, regionsIn - 2) * 0.17; }
// AFT-027: BREAKER wall durability by realm (ordinary stages only). Measured
// with a ball-tracking probe at phone portrait, 6 seeds per stage: the old
// flat curve ran ~40s in realm 1 and ~18s in realms 8–9. These multipliers
// (with the growing row count in buildLevel) hold a gently RISING stage
// length instead. Realm 3 dips because its region rule already slows it.
const CLASSIC_WALL_MUL = [1, 1, 0.85, 1.1, 1.2, 1.35, 1.5, 1.75, 1.9];
// realms 4-6 of the flight game meet merged weapons and the first fusions:
// their rank and file are 20% sturdier (L13/L14 had dropped to 16-23s)
function mergeWaveMul(regionsIn) { return mergesOn() && regionsIn >= 3 && regionsIn <= 5 ? 1.2 : 1; }
function classicWallMul(regionsIn) { return CLASSIC_WALL_MUL[Math.max(0, Math.min(8, regionsIn))]; }
function earlyWaveMul(regionsIn) { return regionsIn === 0 ? 1.5 : regionsIn === 1 ? 1.75 : regionsIn === 2 ? 1.35 : 1; } // AFT-023: r1 1.6→1.75 — J05 measured 17.2s under the re-timed draft stream // AFT-022: r0 1.45→1.5 — the vent assist's lockout-free stream shaved the opening waves under the 20s floor
function starterTierValue(key, tier) {
  const value = SKIN.starterMon[G.starter]?.mods?.[key];
  if (value == null) return 0;
  return Array.isArray(value) ? (value[Math.max(0, Math.min(value.length - 1, tier - 1))] || 0) : value;
}
function applyStarterTierUpgrade(fromTier, toTier) {
  const hpGain = Math.max(0, starterTierValue('bonusHp', toTier) - starterTierValue('bonusHp', fromTier));
  if (hpGain) { G.lives += hpGain; G.livesMax += hpGain; statsLifeGain('starterTier'); }
  const shieldGain = Math.max(0, starterTierValue('shieldStart', toTier) - starterTierValue('shieldStart', fromTier));
  if (shieldGain) { G.shieldCharges = Math.min(shieldCap(), G.shieldCharges + shieldGain); statsShieldGain('starterTier'); }
  const megaFloor = starterTierValue('megaStart', toTier);
  if (megaFloor) G.mega = Math.max(G.mega, megaFloor);
}
function barrierCharges() {
  // return keeps the rally mechanic visible without letting the ball play an
  // extended possession above the wall. The full two-charge barrier begins at
  // the first boss and remains unchanged for the rest of the journey.
  const openingClassic = G.mode === 'classic' && G.level <= 2;
  return (openingClassic ? 1 : 2) + (upgN('rally') ? 1 : 0)
    + (G.mode === 'classic' && upgN('intercept') ? 1 : 0);
}
const OVERHEAT_DUR = 2.0; // blaster lockout after overheating, in seconds
// AFT-022 F1: the AUTO-FIRE assist vents instead of cooking the barrel — it
// lifts off the trigger at the vent line and, while VENTING, cools at an
// accelerated rate down to the resume line. The resume line matches the old
// post-overheat reset heat (0.3) ON PURPOSE: the barrel's rhythm and its
// cool-charge windows (the moment a player charges from a cold barrel) stay
// where the balance matrix calibrated them — the assist only removes the
// lockout and the OVERHEATED! spam, never the breathing cycle.
// The vent-cool multipliers are DUTY-MATCHED per mode to the old overheat
// cycle (fire-fraction ≈ 71% junkie / 66% blaster, from build 0.42−cool
// 0.28 and 0.40−0.22 plus the 2s lockout) so the assist's sustained output
// is the same as before the vent existed — measured, not guessed.
// Only the assist obeys these; manual fire may still ride over the redline.
const AUTOFIRE_VENT_HEAT = 0.87;
const AUTOFIRE_RESUME_HEAT = 0.3;
function autofireVentCool() { return G.mode === 'junkie' ? 1.15 : 1.6; }
// The perfect-release sweet spot: seconds after a charge tops out during
// which releasing fires the RESONANT shot (Milestone 2). Wide enough to hit
// on purpose on touch, narrow enough to stay a timing skill. AFT-010's
// EASIER CHARGE TIMING widens the window through resonanceWindow() — live
// checks read the function; the constant stays the tuned default.
const RESONANCE_WINDOW = 0.38;
function resonanceWindow() { return SETTINGS.easyCharge ? 0.6 : RESONANCE_WINDOW; }
// ---- STARFIGHTER pilots: in junkie mode your starter IS the ship. Flying
// without a partner uses a neutral training drone. The attack's SHAPE follows the pilot's
// species; its COLOR + type follow the CURRENT element, so a Charmeleon
// riding a grass element shoots green fire.
const PILOT_NONE = { ids: [0, 0, 0], names: ['TRAINING DRONE', 'TRAINING DRONE', 'TRAINING DRONE'] };
function pilotInfo() {
  const sm = SKIN.starterMon[G.starter];
  if (sm) {
    // every type FAMILY has a signature attack silhouette (drawTypedBolt,
    // render.js) — the shape follows the pilot's species, the color follows
    // the current element, and the whole attack grows at partner tiers II/III
    const shapes = {
      fire: 'flame', dragon: 'draco', fighting: 'fist',
      water: 'aqua', ice: 'shard', steel: 'gear',
      grass: 'leaf', bug: 'sting', poison: 'venom',
      ground: 'quake', rock: 'quake', flying: 'gale',
      normal: 'pixel', psychic: 'psy', fairy: 'star',
      ghost: 'wisp', dark: 'claw',
    };
    return { id: sm.ids[G.starterLvl - 1], t: G.starter, shape: shapes[G.starter] || 'volt' };
  }
  return { id: 0, t: 'normal', shape: 'volt' };
}
// OFFENSE type. Symmetric with playerType() below: a NO-PARTNER player is
// TYPELESS (null), not 'normal' — otherwise their earned support bolts would
// eat a phantom rock/steel/ghost resist that the typeless ball never takes.
// A live ball-element override (power-up orb) always wins.
function attackElement() {
  return G.ballElement || ((G.starter && G.starter !== 'none') ? pilotInfo().t : null);
}
// the player's current DEFENSIVE type — how effective an enemy's typed attack
// is against US. Junkie: the pilot's live element. Paddle modes: the ball's
// element, else the starter's innate type (no starter → typeless, all neutral).
function playerType() {
  if (G.mode === 'junkie') return attackElement();
  if (G.ballElement) return G.ballElement;
  return (G.starter && G.starter !== 'none') ? G.starter : null;
}
// +1 super-effective vs the player, -1 the player resists, 0 neutral/typeless
function shotEffect(shotType) {
  const pt = playerType();
  if (!shotType || !pt) return 0;
  if (typeBeats(shotType, pt)) return 1;
  if (typeResists(shotType, pt)) return -1;
  return 0;
}
// SPACE JUNKIE: the ship's vertical position — everywhere the game asks
// "where is the player", it should ask shipY(), which simply equals the
// paddle line outside junkie mode. The band gives ~120px of vertical flight.
const SHIP_BAND = 120;
function shipY() { return G.mode === 'junkie' ? G.shipYv : PADDLE_Y(); }
// ============================================================
// AFT-009R P2: ATTUNEMENT — the frequent progression loop. A RESONANCE
// meter fills through normalized encounter CONTRIBUTION (non-renewable
// kills, boss damage/phases, objective and finale-beat progress) — never
// wall time, never renewable-population farming (`br.reinf` kills are
// worthless here by design). A completed level QUEUES until a combat-safe
// beat, then opens the three-card draft mid-wave; the wave freezes under
// the 'upgrade' state and resumes exactly where it stood.
// Income values are expressed in BASELINE SECONDS of ordinary combat, so
// the level bands below read as pacing targets, not raw timers.
// ============================================================
const RESONANCE_MODE_MUL = { junkie: 1, blaster: 1, classic: 1 }; // calibrated by the P6 probes
// AFT-024: resonance no longer decides WHEN a hand arrives (the stage does)
// — it decides HOW WIDE it is. The threshold is therefore priced against
// the PER-STAGE income cap below: a strong ordinary stage (cap 55) banks
// one extra card, and a second needs a finale's contribution or carry-over,
// so a 5-card hand always reads as earned.
function attuneNeed(level) { // seconds-of-contribution to REACH this level
  return level <= 1 ? 38 : Math.min(72, 38 + (level - 1) * 4);
}
// Per-stage RESONANCE INCOME CAP (AFT-023): boss deciles + beats + phase
// turns + objectives + kills can no longer collectively flood the bank —
// a finale pays at most ~2 levels' worth, an ordinary stage ~1's. Income
// past the cap simply saturates (the meter reads full-for-this-stage).
// PACING STEP 5: a stage fought in ROUNDS can earn a wider hand — +15 per
// round past the first (2 rounds 70, 3 rounds 85). Single-round stages and
// finales are unchanged.
function attuneStageCap() {
  if (stageIdx(G.level) === 2) return 100;
  return 55 + (G.round ? 15 * (G.round.plan.length - 1) : 0);
}
function gainResonance(sec, why) {
  const A = G.attune;
  if (!A || typeof combatIsLive === 'function' && !combatIsLive()) return;
  if (G.trial && G.trialNoAttune) return; // deep-trial builds are granted, not earned
  const room = Math.max(0, attuneStageCap() - (G.resStageIn || 0));
  const inc = Math.min(sec * (RESONANCE_MODE_MUL[G.mode] || 1), room);
  if (inc <= 0) { statsResCapped(sec); return; }
  G.resStageIn = (G.resStageIn || 0) + inc;
  A.res += inc;
  let guard = 0;
  while (A.res >= A.need && guard++ < 6) {
    A.res -= A.need;
    A.level++;
    A.pending++;
    A.need = attuneNeed(A.level + 1);
    statsAttuneLevel(A.level);
  }
}
function statsResCapped(sec) {
  const L = statsCur();
  if (L) L.resCapped = +((L.resCapped || 0) + sec).toFixed(1);
}
function statsAttuneLevel(lvl) {
  const L = statsCur();
  if (L) (L.attuneAt = L.attuneAt || []).push(+(G.playT || 0).toFixed(1));
}
// contribution events — every value is "about this many seconds of ordinary
// combat", the one normalization that keeps the three modes comparable
function resKill(br) {
  if ((br.reinf && !br.rnd) || br.crosser || br.friendly) return; // renewable/neutral: no farming (an authored ROUND's riders are finite — they pay)
  if (br.isBoss || br.subBoss || br.mythic || br.secretBoss) return; // bosses pay via deciles
  const elite = (br.elite || 0) >= 2 || br.armored;
  gainResonance(elite ? 2.6 : 1.5, 'kill');
}
function resBossDamage(br, dmg) {
  if (!(br.isBoss || br.subBoss || br.mythic || br.secretBoss) || !br.maxHp) return;
  br.resAcc = (br.resAcc || 0) + dmg;
  const decile = br.maxHp / 10;
  while (br.resAcc >= decile) { br.resAcc -= decile; gainResonance(2.2, 'bossDecile'); }
}
function resEvent(kind) { // phase turns, finale beats, objective wins…
  gainResonance(kind === 'phase' ? 6 : kind === 'beat' ? 8 : kind === 'objective' ? 10 : 4, kind);
}
// AFT-009R P5: a GRANTED build (deep-start trial, dev launch, a resumed
// checkpoint without attune fields) reads as that many completed levels,
// so the pacing bands continue from the build's real weight instead of
// restarting the curated opening mid-journey.
function syncAttuneToBuild() {
  const A = G.attune; if (!A) return;
  const lvl = totalBuildLevels();
  if (lvl > A.level) {
    A.level = lvl; A.presented = lvl; A.pending = 0; A.res = 0;
    A.need = attuneNeed(lvl + 1);
  }
}
// AFT-024 THE STAGE DIVIDEND: every ordinary stage clear deals a draft —
// deterministic, always at the results beat, never mid-fight. RESONANCE no
// longer controls WHEN a hand arrives (that was the interruption problem);
// it controls HOW WIDE it is. Banked levels earned through contribution
// widen the stage's hand (3 base, +1 each, cap 5) and are then spent, so
// exceptional play buys CHOICE instead of extra screens.
function dealStageDividend() {
  const A = G.attune;
  if (!A) { rollUpgradeChoices(); return; }
  G.dividendBonus = Math.min(2, A.pending || 0);
  A.pending = Math.max(0, (A.pending || 0) - G.dividendBonus); // surplus rolls to the next stage
  A.presented = (A.presented || 0) + 1;
  rollAttunementHand(); // hands 1-3 stay curated; the roller takes over after
  G.dividendBonus = 0;
}
// ── THE QUICK PICK (pacing step 4, owner-approved 2026-12-12) ──────────────
// The ONE authored exception to "nothing interrupts a stage": stage 1 of
// realms 1 and 2 in the flight game (levels 1 and 4, nowhere else, ever)
// is two short mini-rounds, and between them — on an EMPTY field, with
// every hostile shot and telegraph gone — a two-card hand opens. It is a
// fixed point in the stage, not a resonance event: a full bank still cannot
// open a draft (suite-asserted), and the pick is taken once per stage per
// run (`G.qpTaken` — a knockout retry never deals a second one, so dying
// cannot farm it). The hand is never widened, never rerolled and spends no
// banked level; it counts as a presented hand, and the curated opening
// continues from it: quick pick = two of the weapon trio, the stage-1 hand =
// the weapon ranks not yet owned + the first shield, the stage-2 hand = the
// support trio, then deepen-or-branch (rollAttunementHand, G.qpFirst). Nothing is saved: the
// realm checkpoint is written at stage entry, BEFORE the pick, so a resumed
// realm 2 simply meets its quick pick again (schema v5 untouched).
// DESIGN HOOK (the late-game rounds, next task): `stageRounds()` is the one
// place that says how many rounds a stage has and `quickPickLevel()` which
// round breaks carry a decision — round pips, the round-clear breath and an
// ordinary-stage round resume should key off these two, not new level lists.
// PACING STEP 3: realms 1-2 merge the results interstitial into the stage
// hand (settleStageResolution). G.level has already advanced when this runs.
// Dormant under the headless suite unless a test opts in — ~45 fixtures
// assert the 'results' state after an early clear.
const EARLY_MERGE_REALMS = 2;
function earlyResultsMerge(clearedStage, secretVictory) {
  if (clearedStage === 2 || secretVictory || !G.upgradeChoices || G.ceremony || G.forge || G.rush) return false;
  if (regionIdx(Math.max(1, G.level - 1)) >= EARLY_MERGE_REALMS) return false;
  if (typeof window !== 'undefined' && window.__SUITE && !window.__SUITE_MERGE) return false;
  return true;
}
const QUICK_PICK_LEVELS = [1, 4];
const QUICK_PICK_BEAT = 0.55; // seconds of empty field before the hand opens
function quickPickLevel(lvl) {
  if (G.mode !== 'junkie' || !QUICK_PICK_LEVELS.includes(lvl)) return false;
  if (!G.attune || G.daily || G.rush || (G.trial && G.trialNoAttune)) return false;
  // dormant under the headless suite unless a test opts in (the reveal /
  // voyage / proving-shot convention): ~40 older fixtures clear level 1 by
  // hand and expect the second flight on the very next frame
  if (typeof window !== 'undefined' && window.__SUITE && !window.__SUITE_QUICK) return false;
  return true;
}
// ── THE LATE ROUNDS (pacing step 5, owner 2026-12-12: "in later rounds it
// makes sense to have multiple rounds of three and three rounds of bosses").
// From realm 4 the flight game's ordinary stages are fought in ROUNDS: a
// round is one or more flights fought back to back, and between rounds the
// field is EMPTY for a short breath (ROUND_BREATH) while the HUD pips step
// and one top-lane strip names the round. Depth stays SEQUENTIAL — never
// more simultaneous actors (the ≤26 cap and every threat budget are
// untouched), and a round break is not a decision surface: NOTHING opens,
// play never stops, pickups keep falling. Hands still arrive once per stage
// clear (the STAGE DIVIDEND); a longer stage earns a WIDER hand instead
// (attuneStageCap by rounds — round riders pay resonance, SURVIVE top-ups
// and bonus flocks still pay nothing).
//   LATE_ROUNDS[realm index] = flights per round; round 1's first flight is
//   the opening formation. Realms 1-3 keep their single authored shape (the
//   quick opening), and a stage whose OBJECTIVE is its win condition (escort,
//   lanes, defend, undercard) has no rounds — completing the objective ends
//   it, as always, and the goal pill is its cue.
// Rounds belong to the STAGE (the INTRODUCTION SCHEDULE's rule): a trial, a
// resumed checkpoint, the Time Spiral and the journey all meet the same
// rounds, so seeds stay comparable. The daily is BREAKER (no rounds) and
// BOSS RUSH plays only finales, which read as BOSS ROUND 1/2/3 from their
// three authored beats (finaleRound). Nothing here is saved: a knockout in
// round 2+ resumes at the reached round (G.roundCkpt — the ordinary-stage
// sibling of G.finaleCkpt, dropped when the stage is left, never persisted).
// Measured sizing: docs/PACING_PLAN.md, step 5.
const LATE_ROUNDS = { 3: [2, 2], 4: [2, 2], 5: [2, 2, 2], 6: [2, 1, 1], 7: [3, 3, 2], 8: [3, 3, 2] };
const ROUND_BREATH = 1.2; // seconds of empty field between rounds
function lateRoundPlan(lvl) {
  if (G.mode !== 'junkie' || stageIdx(lvl) === 2) return null;
  return LATE_ROUNDS[regionIdx(lvl)] || null;
}
// rounds in a stage as the player meets them: finales keep their three
// authored beats; a late ordinary stage reads its live plan; everything else
// is the opening formation plus its reinforcement flights (the quick opening)
function stageRounds(lvl) {
  if (stageIdx(lvl) === 2) return 3;
  if (G.round && lvl === G.level) return G.round.plan.length;
  return 1 + Math.max(0, G.stageReinf0 || 0);
}
// the HUD's round cue — {n, total, boss} or null where a stage has no rounds
// to show. An ordinary stage whose remaining flights were cancelled (never
// today with rounds, kept honest for any future early-out) reads n/n.
function roundInfo() {
  if (G.state !== 'play' && G.state !== 'serve' && G.state !== 'resolve') return null;
  if (G.finale && stageIdx(G.level) === 2 && !G.secret.vmax) {
    return { n: finaleRound(), total: 3, boss: true };
  }
  const R = G.round;
  if (!R) return null;
  return { n: R.n, total: G.reinforce > 0 || R.n >= R.plan.length ? R.plan.length : R.n, boss: false };
}
// BOSS ROUND 1/2/3 — the finale's three authored beats, as the player
// counts them. The RAID has no beats of its own until the crown falls, so
// it counts its SEGMENTS (three captains' worth of meter), then the window.
function finaleRound() {
  const F = G.finale; if (!F) return 1;
  return Math.max(1, Math.min(3, (F.beat || 0) + 1));
}
function quickPickDue() {
  return quickPickLevel(G.level) && !(G.qpTaken && G.qpTaken[G.level]) && G.reinforce > 0;
}
// the two cards. Hand 1 of a fresh journey is authored (the two first ranks
// you can SEE most plainly — a wider bolt, a thrown blade); any later quick
// pick rides the ordinary roller and shows its first two offers.
function dealQuickPick() {
  const A = G.attune;
  if (!A) return false;
  A.presented = (A.presented || 0) + 1;
  G.dividendBonus = 0; // never widened, never spends a banked level
  let choices = null;
  if (A.presented === 1) {
    const order = ['impact', 'bond', 'arsenal', 'aegis', 'surge', 'prism'];
    choices = order.filter(k => pathLvl(k) === 0).slice(0, 2).map(attuneTierChoice).filter(Boolean);
    if (choices.length < 2) choices = null;
    else {
      G.qpFirst = true; // the curated opening continues from a quick pick (rollAttunementHand)
      G.lastOfferKeys = choices.map(c => 'path:' + c.pathKey + ':' + c.tierIdx);
      statsOffer(choices.map(c => c.pathKey));
    }
  }
  if (!choices) {
    G.upgradeChoices = null;
    rollAttunementHand();
    // a ready merge is never the card the two-card hand drops
    choices = G.upgradeChoices ? G.upgradeChoices.slice().sort((a, b) =>
      (b.webKind === 'merge' ? 1 : 0) - (a.webKind === 'merge' ? 1 : 0)).slice(0, 2) : null;
  }
  G.upgradeChoices = choices && choices.length ? choices : null;
  return !!G.upgradeChoices;
}
// AFT-022 F4: the STARFIGHTER edge clamp must cover the ship's full RENDERED
// footprint — the hull sprite grows with form (54 + 6·form px), the sworn
// oath adds a halo ring, and the wing HARDPOINT rack fans chips outward per
// owned path/stack category. The old fixed 26px half-width let a late-game
// build park ~25% of itself offscreen on portrait phones. This mirrors
// drawPilotRig's geometry (sprite/rim, halo, rack slots); update() clamps
// steering with a 14px visual margin on top.
// The vessel's drawn size. On a TALL PHONE it is 22% larger (AFT-029): at
// 54px on a 775px-tall screen the hero read as a speck. This is the ART and
// its edge clamp only — the hurtbox is a separate, unchanged constant.
// Boss-class actors on a TALL PHONE in STARFIGHTER run 30% larger (AFT-029):
// a Sovereign at 97px on a 412px screen was 23% of the width — smaller than
// its own guards' formation and no kind of event. 1 everywhere else.
function bossScale() {
  return (typeof G !== 'undefined' && G.mode === 'junkie' && W < 560 && H > W * 1.5) ? 1.3 : 1;
}
function pilotRigSize(lvl) {
  const tall = typeof W !== 'undefined' && W < 560 && H > W * 1.5;
  return (54 + (lvl || 1) * 6) * (tall ? 1.22 : 1);
}
function shipFootprintHalf() {
  if (G.mode !== 'junkie') return 26;
  const s = pilotRigSize(G.starterLvl);
  let half = s * 0.54; // sprite + rim light (drawn at 1.07× the sprite box)
  if (SETTINGS.affinity === 'light' || SETTINGS.affinity === 'dark') half = Math.max(half, s * 0.67 + 3); // oath halo ring ('none' = unsworn, no halo)
  let badges = 0;
  for (const pk of PATH_KEYS) if (pathLvl(pk)) badges++;
  for (const si of STACK_ITEMS) if ((G.stacks && G.stacks[si.key]) || 0) badges++;
  for (const m of WEB_MERGES) if (upgN(m.key)) badges++;
  for (const b of WEB_BRIDGES) if (upgN(b.key)) badges++;
  for (const f of WEB_FUSIONS) if (upgN(f.key)) badges++;
  for (const x of WEB_APEXES) if (upgN(x.key)) badges++;
  const shown = Math.min(badges, IS_TOUCH ? 5 : 6);
  if (shown) {
    const rank = Math.floor((shown - 1) / 2);
    // outermost chip center + half-diagonal + its count tag's overhang
    half = Math.max(half, s * 0.42 + 12 + rank * 17 + 10);
  }
  return half;
}
// ---- REGION CHECKPOINTS: 27 stages is a long arcade run, so the run is
// saved at every region's doorstep. CONTINUE on the title screen resumes it;
// knockouts and true game-over retain the latest checkpoint. Trial runs never save.
// Checkpoint schema v3 (the upgrade-web era). v1 and v2 checkpoints remain
// accepted forever: migrateCheckpoint normalizes ANY prior version into v3
// and must NEVER throw — a malformed save that slipped past loadStore cannot
// be allowed to brick startup. The 24 legacy tier keys re-derive from path
// levels (the single source of truth); additive web keys (bridges /
// superskills) carry over verbatim. GRANDFATHER RULE: a web node whose
// prerequisites are missing is KEPT — never erase a player's run.
function migrateCheckpoint(c) {
  try {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
    if (!(c.v >= 1 && c.v <= 5) || !(+c.lvl >= 4)) return null;
    const path = {};
    for (const k of PATH_KEYS) {
      const n = Math.max(0, Math.min(4, Math.floor(+((c.path || {})[k]) || 0)));
      if (n) path[k] = n;
    }
    const upg = {};
    for (const k of Object.keys(path)) for (let t = 0; t < path[k]; t++) upg[PATHS[k].tiers[t].key] = 1;
    for (const k of [...WEB_MERGE_KEYS, ...WEB_BRIDGE_KEYS, ...WEB_FUSION_KEYS, ...WEB_APEX_KEYS]) if (c.upg && typeof c.upg === 'object' && c.upg[k]) upg[k] = 1;
    const stacks = freshStacks(); // all STACK_ITEMS keys incl. affinity satellites
    for (const k of Object.keys(stacks)) stacks[k] = Math.max(0, Math.floor(+((c.stacks && typeof c.stacks === 'object' ? c.stacks : {})[k]) || 0));
    const lives = Math.max(1, Math.floor(+c.lives) || 1);
    // AFT-009R P5: derive the attunement arc for pre-v5 saves from the
    // build's real weight — no owned upgrade is ever lost in migration
    const ranks = Object.values(path).reduce((a, n) => a + n, 0)
      + Object.keys(upg).filter(k => [...WEB_MERGE_KEYS, ...WEB_BRIDGE_KEYS, ...WEB_FUSION_KEYS, ...WEB_APEX_KEYS].includes(k)).length
      + Object.values(stacks).reduce((a, n) => a + n, 0);
    const at = c.attune && typeof c.attune === 'object' ? c.attune : null;
    return {
      // v5 (AFT-009R): + attune / focus / reforgeUsed (derived when absent)
      v: 5, lvl: Math.floor(+c.lvl), score: Math.max(0, Math.floor(+c.score) || 0),
      attune: {
        level: Math.max(0, Math.floor(+(at && at.level) || 0)) || ranks,
        res: Math.max(0, +(at && at.res) || 0),
        pending: Math.max(0, Math.floor(+(at && at.pending) || 0)),
        presented: Math.max(0, Math.floor(+(at && at.presented) || 0)) || ranks,
      },
      focus: c.focus==null ? 2 : Math.max(0, Math.min(3, Math.floor(+c.focus) || 0)),
      hunt: c.hunt && Number.isInteger(c.hunt.seed) && c.lvl>=4 && c.lvl<=25 && stageIdx(c.lvl)===0
        ? {level:c.lvl,seed:c.hunt.seed>>>0,done:c.hunt.done===true} : null,
      reforgeUsed: !!c.reforgeUsed,
      skin: typeof c.skin === 'string' ? c.skin : 'pokemon',
      lives, livesMax: Math.max(lives, Math.floor(+c.livesMax) || 0),
      mode: typeof c.mode === 'string' ? c.mode : 'junkie',
      starter: typeof c.starter === 'string' ? c.starter : null,
      starterLvl: Math.max(1, Math.min(3, Math.floor(+c.starterLvl) || 1)),
      path, upg, stacks,
      catchBonus: Math.max(0, +c.catchBonus || 0), caughtRun: Math.max(0, Math.floor(+c.caughtRun) || 0),
      adapt: +c.adapt > 0 ? +c.adapt : 1, mega: Math.max(0, Math.min(1, +c.mega || 0)),
      secret: {
        shards: Array.from({ length: 3 }, (_, i) => !!(c.secret && c.secret.shards && c.secret.shards[i])),
        offered: Array.from({ length: 3 }, (_, i) => !!(c.secret && c.secret.offered && c.secret.offered[i])),
        completed: !!(c.secret && c.secret.completed),
      },
      secretUpg: {
        heart: !!(c.secretUpg && c.secretUpg.heart),
        lens: !!(c.secretUpg && c.secretUpg.lens),
        echo: !!(c.secretUpg && c.secretUpg.echo),
      },
      preset: typeof c.preset === 'string' ? c.preset : SETTINGS.preset,
      affinity: c.affinity === 'light' || c.affinity === 'dark' ? c.affinity : null,
    };
  } catch (e) { return null; }
}
let RUN_CKPT = migrateCheckpoint(loadStore(storeKey('run'), 'null'));
// belt-and-suspenders: the namespaced key already isolates skins, but a
// checkpoint stamped by another skin is treated as absent, never resumed
if (RUN_CKPT && RUN_CKPT.skin !== SKIN.id) RUN_CKPT = null;
function saveCheckpoint() {
  if (G.daily) return;
  RUN_CKPT = {
    // v5 (AFT-009R): + attune / focus / reforgeUsed
    v: 5, skin: SKIN.id,
    attune: G.attune ? { level: G.attune.level, res: +G.attune.res.toFixed(2), pending: G.attune.pending, presented: G.attune.presented } : null,
    hunt:G.hunt ? {...G.hunt} : null, focus: G.focus, reforgeUsed: !!G.reforgeUsed,
    lvl: G.level, score: G.score, lives: G.lives, livesMax: G.livesMax, mode: G.mode,
    starter: G.starter, starterLvl: G.starterLvl,
    path: { ...G.path }, upg: { ...G.upg }, stacks: { ...G.stacks },
    catchBonus: G.catchBonus, caughtRun: G.caughtRun, adapt: G.adapt,
    mega: G.mega,
    secret: { shards: G.secret.shards.slice(), offered: G.secret.offered.slice(), completed: !!G.secret.completed },
    secretUpg: { ...G.secretUpg },
    preset: SETTINGS.preset,
    affinity: SETTINGS.affinity || null,
  };
  saveStore(storeKey('run'), RUN_CKPT);
  writeAutosave(); // AFT-006: every region checkpoint refreshes the rolling autosave
}
function clearCheckpoint() { RUN_CKPT = null; saveStore(storeKey('run'), null); }

// ── AFT-006: SAVE SAFETY — one versioned bundle, validated before writing ──
// The bundle carries everything a campaign is: settings + music (global) and
// the current skin's checkpoint/codex/medals/victories/best/daily/coach
// state. Import NEVER writes an unknown key, NEVER writes a checkpoint that
// fails migrateCheckpoint, and always snapshots a pre-import backup first.
const EXPORT_SKIN_KEYS = ['run', 'best', 'victory', 'medals', 'dex', 'dexs', 'daily', 'jcoach', 'relicNotice', 'crests', 'rush', 'bosslog', 'splits'];
const EXPORT_GLOBAL_KEYS = ['pkbrk-settings', 'pkbrk-music'];
function exportBundle() {
  const keys = {};
  for (const k of EXPORT_GLOBAL_KEYS) { const v = loadStore(k, 'null'); if (v !== null) keys[k] = v; }
  for (const b of EXPORT_SKIN_KEYS) { const k = storeKey(b); const v = loadStore(k, 'null'); if (v !== null) keys[k] = v; }
  // a checkpoint the migrator would refuse is ABSENT everywhere else in the
  // game — exporting it would make validateBundle refuse the player's own
  // save (the old lvl-1 arrival save was exactly that landmine)
  const runKey = storeKey('run');
  if (keys[runKey] != null && !migrateCheckpoint(keys[runKey])) delete keys[runKey];
  return { app: 'wavebreaker', v: 1, skin: SKIN.id, savedAt: new Date().toISOString(), keys };
}
function validateBundle(b) {
  if (!b || typeof b !== 'object') return { ok: false, reason: 'NOT A SAVE FILE' };
  if (b.app !== 'wavebreaker' || b.v !== 1) return { ok: false, reason: 'UNSUPPORTED SAVE VERSION' };
  if (b.skin !== SKIN.id) return { ok: false, reason: 'THIS SAVE BELONGS TO THE ' + String(b.skin || '?').toUpperCase() + ' EDITION' };
  if (!b.keys || typeof b.keys !== 'object' || Array.isArray(b.keys)) return { ok: false, reason: 'MALFORMED SAVE DATA' };
  const allowed = new Set([...EXPORT_GLOBAL_KEYS, ...EXPORT_SKIN_KEYS.map(k => storeKey(k))]);
  for (const k of Object.keys(b.keys)) {
    if (!allowed.has(k)) return { ok: false, reason: 'UNRECOGNIZED KEY: ' + k.slice(0, 40) };
  }
  const runKey = storeKey('run');
  if (b.keys[runKey] != null && !migrateCheckpoint(b.keys[runKey])) {
    return { ok: false, reason: 'THE CHECKPOINT IN THIS SAVE IS UNREADABLE' };
  }
  // the preview: what changes, section by section — shown before any write
  const curDex = loadStore(storeKey('dex'), '[]');
  const incDex = b.keys[storeKey('dex')];
  const curRun = loadStore(runKey, 'null');
  const incRun = b.keys[runKey] != null ? migrateCheckpoint(b.keys[runKey]) : null;
  const curMed = loadStore(storeKey('medals'), '{}');
  const incMed = b.keys[storeKey('medals')];
  const cnt = v => Array.isArray(v) ? v.length : (v && typeof v === 'object') ? Object.keys(v).length : 0;
  const summary = [
    { label: 'CHECKPOINT', cur: curRun ? 'WAVE ' + curRun.lvl : 'NONE', inc: incRun ? 'WAVE ' + incRun.lvl : 'NONE' },
    { label: 'CODEX', cur: cnt(curDex) + ' LOGGED', inc: incDex != null ? cnt(incDex) + ' LOGGED' : 'KEPT' },
    { label: 'MEDALS', cur: cnt(curMed) + ' STAGES', inc: incMed != null ? cnt(incMed) + ' STAGES' : 'KEPT' },
    { label: 'BEST', cur: String(loadStore(storeKey('best'), '0') || 0), inc: b.keys[storeKey('best')] != null ? String(b.keys[storeKey('best')]) : 'KEPT' },
  ];
  return { ok: true, summary, savedAt: b.savedAt || '?' };
}
function applyBundle(b) {
  saveStore(storeKey('preimport'), exportBundle()); // the recoverable pre-import backup
  for (const [k, v] of Object.entries(b.keys)) saveStore(k, v);
  bossLogReload(); // AFT-013: the in-memory boss log follows the import
  return true;
}
function writeAutosave() { saveStore(storeKey('autosave'), exportBundle()); }
function restoreAutosave() {
  const b = loadStore(storeKey('autosave'), 'null');
  const v = b && validateBundle(b);
  if (!v || !v.ok) return false;
  applyBundle(b);
  return true;
}
let DAILY_RECORDS = (v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {})(loadStore(storeKey('daily'), '{}'));
function dailyBest() { return Math.max(0, +(DAILY_RECORDS[dailyDateKey()] || 0)); }
function dailyStreak() {
  let d = new Date(), streak = 0;
  // A streak remains alive until the current day ends, so an unfinished
  // challenge still shows the run carried in from yesterday.
  if (!Math.max(0, +(DAILY_RECORDS[dailyDateKey(d)] || 0))) d.setDate(d.getDate() - 1);
  while (Math.max(0, +(DAILY_RECORDS[dailyDateKey(d)] || 0))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}
function dailyShortDate(date = new Date()) {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase();
}
function recordDailyScore(score) {
  const key = dailyDateKey(), prior = Math.max(0, +(DAILY_RECORDS[key] || 0));
  if (score > prior) DAILY_RECORDS[key] = score;
  const keys = Object.keys(DAILY_RECORDS).sort().reverse();
  for (const old of keys.slice(30)) delete DAILY_RECORDS[old];
  saveStore(storeKey('daily'), DAILY_RECORDS);
  return score > prior;
}
function dailyShareText() {
  const s = G.runSummary || {};
  return 'WAVEBREAKER DAILY ' + dailyDateKey() + ' · ' + (s.score || G.score) + ' PTS · WAVE ' +
    (s.level || G.level) + ' · ' + (s.bricks || 0) + ' BRICKS · BEST RALLY ' + (s.bestRally || 0);
}
function resumeRun() {
  const c = RUN_CKPT;
  if (!c || (c.skin && c.skin !== SKIN.id)) return;
  SETTINGS.mode = MODES.some(m => m.key === c.mode) ? c.mode : 'junkie';
  SETTINGS.starter = SKIN.starterMon[c.starter] ? c.starter : 'none';
  if (PRESETS[c.preset]) SETTINGS.preset = c.preset;
  saveSettings();
  resetRun(c.lvl, false, {resuming:true});
  // resetRun granted a random tree for the deep start — overwrite with the
  // REAL run state from the checkpoint
  G.score = c.score; G.lives = Math.max(1, c.lives);
  G.livesMax = Math.max(G.lives, c.livesMax || G.livesMax);
  G.path = { ...c.path }; G.upg = { ...c.upg };
  G.stacks = Object.assign(freshStacks(), c.stacks);
  if (SKIN.affinities && (c.affinity === 'light' || c.affinity === 'dark')) { SETTINGS.affinity = c.affinity; saveSettings(); }
  G.catchBonus = c.catchBonus || 0; G.caughtRun = c.caughtRun || 0;
  G.adapt = c.adapt || 1; G.mega = Math.max(G.mega, c.mega || 0);
  G.starterLvl = c.starterLvl || starterStage(c.lvl, G.starter);
  // AFT-009R P5: the attunement arc rides the save; pre-v5 checkpoints
  // arrive with fields derived from the build (migrateCheckpoint)
  if (c.attune) {
    G.attune = { level: c.attune.level, res: c.attune.res, pending: c.attune.pending,
      presented: c.attune.presented, need: attuneNeed(c.attune.level + 1) };
  }
  syncAttuneToBuild();
  G.focus = c.focus != null ? c.focus : 2;
  G.reforgeUsed = !!c.reforgeUsed;
  G.lastDraftForm = webForm(); // resume never fakes a fresh-evolution draft
  maybeRelicNotice(); // AFT-007: a restored bond build learns about the reforge once
  if (c.secret) {
    G.secret.shards = Array.from({ length: 3 }, (_, i) => !!c.secret.shards?.[i]);
    G.secret.offered = Array.from({ length: 3 }, (_, i) => !!c.secret.offered?.[i] || !!c.secret.shards?.[i]);
    G.secret.completed = !!c.secret.completed;
  }
  G.hunt=c.hunt ? {...c.hunt} : null;
  applyHunt();
  G.secretUpg = Object.assign({ heart: false, lens: false, echo: false }, c.secretUpg);
  setAnnounce('swift', '#80d8ff', 'JOURNEY RESUMED',
    genFor(c.lvl).name + ' · WAVE ' + c.lvl + ' — WELCOME BACK', 3,
    'SAVED AT EVERY REGION · GAME OVER CLEARS THE SAVE', null, false, false, 'trial');
}
function freshSecretState() {
  return {
    shards: [false, false, false], offered: [false, false, false], pendingShard: null,
    vmax: false, rewardDraft: false, deferredChoices: null,
    completed: false, lastReward: null,
    courierPats: [], // flight patterns already flown this run — no repeats
  };
}
function secretEligible() {
  // (INTRODUCTION SCHEDULE: in the flight game the Rift waits for a
  // RETURNING player — G.riftOpen is fixed at run start, see resetRun)
  return !G.trial && !G.daily && regionIdx(G.level) === 0 && G.level <= 3
    && (G.mode !== 'junkie' || G.riftOpen !== false);
}
function secretShardCount() { return G.secret.shards.reduce((n, held) => n + (held ? 1 : 0), 0); }
const G = {
  state: 'menu',
  score: 0, best: Math.max(0, +loadStore(storeKey('best'), '0') || 0),
  lives: 3, livesMax: 3, level: 1, combo: 0, // livesMax = ring denominator (peak lives held)
  paddle: { x: 0, w: 130, h: 18, speed: 0, squash: 0 },
  balls: [], bricks: [], powerups: [], lasers: [], missiles: [], enemyShots: [],
  relics: [], relicCount: 0, relicBank: 0, relicLane: 1, // AFT-007: the returning glaive
  particles: [], floaters: [], fragments: [], ghosts: [], rings: [],
  scoreShown: 0, comboPop: 0, comboTierT: 0, // HUD juice: counting score + combo pop-scale + tier flare
  flashCol: null, // AFT-027: the screen-flash colour (null = hurt-red)
  announce: null, announceQueue: [], modifier: null, combatNotice: null,
  reveal: null, revealDock: null, // AFT-002: the boss-reveal scene + HUD-lane dock
  // AFT-020: the finale director's state (null outside a finale; the old
  // G.gauntlet stays alongside as the compatibility adapter during migration)
  // shape when live: { realm, format, beat, beatT, actors, objective, mastery,
  //   carry, reward, budgets, clocks, procEligibility, entry }
  finale: null,
  prep: null, // temporary Challenge→finale PREPARATION benefit (expires after the finale)
  fx: 0, fy: 0, swayT: 0,
  brickW: 0, brickH: 0,
  shake: 0, flashT: 0, stateT: 0,
  freeze: 0, dramaticT: 0, bossIntro: 0,
  laserCD: 0, blasterCD: 0, missileCD: 0, invuln: 0, seCD: 0,
  enemyShotCD: 6, bossShotCD: 4,
  lastFacetVolley: -1, wallVolleyId: -1, wallVolleyCount: 0,
  time: 0,
  adapt: 1, deathsThisWave: 0,
  mega: 0, megaT: 0,
  shotsFired: 0, playT: 0,
  maxCombo: 0, caughtRun: 0, dropHint: 0, healthDropPity: 0, megaCalloutDone: false, megaWasReady: false,
  rallyHintDone: false, bestRally: 0, barrierHintDone: false, coachStep: 0, jCoach: null,
  highGroundDone: false, waveFirstKill: false, elementOrbCD: 10,
  trial: false, daily: false, runSeed: null,
  rush: null, // BOSS RUSH run state ({ idx, t, splits, kos, penalty, … }) — null outside a rush
  runStats: null, runSummary: null, runStartLevel: 1, lastDamageCause: 'MISSED BALL',
  results: null, // stage-results interstitial payload (buildStageResults)
  resolve: null, // AFT-021 P1: the stage-resolution beat between the win and results
  arenaPlate: null, // AFT-021 P2: static backdrop snapshot for results/draft panels
  engageHold: 0, // AFT-021 P2: trial/daily briefing hold — combat fire waits for the copy
  director: null, // encounter director: the stage's authored beat script (Milestone 3)
  objective: null, // live in-wave objective (survive/…) — Milestone 3 Round B
  uiTouchPulse: null, shareToast: 0,
  upgradeFx: null, // short install animation after a permanent draft pick
  prove: null, // THE PROVING SHOT: a wall-clock hold in which the pick performs once (presentation)
  // starter partner: which one, its ability tier, Torrent's return counter
  starter: null, starterLvl: 1, torrentCount: 0, justEvolved: false,
  starterHits: 0, starterKOs: 0, starterChillT: 0,
  ceremony: null,
  encounter: null, // SPACE JUNKIE choreography: one authored encounter per wave
  ending: null,        // THE NINEFOLD DAWN: campaign-victory sequence state
  guardSwapCD: 8, waveThemeObj: null,
  motionTier: 0, motionStyle: 'march',
  marchDir: 1, divers: false, diveCD: 6, gridCols: 10, pathSpeed: 0.04,
  blocksStatic: false,
  mode: 'classic',     // 'classic' (ball) or 'blaster' (ball-less pure shooter)
  charge: 0, chargeCD: 0, // BLASTER mode: hold to charge a heavy shot
  chargeFullT: 0,      // seconds sitting on a FULL charge (resonance/overcharge clock)
  shipYv: 0,           // SPACE JUNKIE: the ship flies vertically in a band
  maneuver: null, maneuverCD: 8, // SPACE JUNKIE: periodic squad maneuvers
  stacks: { orb: 0, ice: 0, bell: 0 }, // SPACE JUNKIE: infinitely-stacking held items
  attackAnim: 0,       // SPACE JUNKIE: pilot lunge/recoil timer on fire
  rerolled: false,     // one draft reroll per upgrade screen
  bonusPicks: 0,
  resStageIn: 0,       // AFT-023: resonance income earned this stage (capped)
  dividendBonus: 0,    // AFT-024: extra cards this stage hand earned from banked resonance
  recoveryDraft: null, // AFT-024: a knockout hand presenting over an already-built retry
  recoverN: 0, recoverStageLvl: 0, // AFT-024: recovery hands used on THIS stage (cap 2)
  fireBufT: 0,         // AFT-023c: one buffered manual tap awaiting the barrel
  finaleCkpt: null,    // AFT-023: {lvl, beat, raid?} — knockout resumes here
  round: null,         // pacing step 5: {n, plan, left, breathT, at} — a late ordinary stage's rounds
  roundCkpt: null,     // pacing step 5: {lvl, n} — a knockout resumes at the reached round (never saved)
  roundCue: null,      // pacing step 5: {n, total, boss, t0} — the HUD pip flare (wall clock, presentation)
  finaleResume: false, // AFT-023: true while fast-forwarding after a knockout
  reinforce: 0,
  muzzle: 0, splashCD: 8, resistStreak: 0, ballElementT: 0,
  ballElement: null,
  fx_fire: null, fx_laser: null, fx_wide: null, fx_slow: null,
  fx_magnet: null, fx_score: null, fx_draco: null,
  shieldCharges: 0,
  shieldFlash: 0, surgeFlash: 0,           // shield bubble flare when a charge absorbs a hit
  hurtHud: 0,               // shows the health bar AROUND the player briefly after a hit
  // blaster heat: firing builds it, paddle returns vent it, 100% = overheat
  heat: 0, overheat: 0,
  autoVent: false, // AFT-022 F1: the auto-fire assist is holding its fire to cool
  attune: null, // AFT-009R P2 → AFT-024: the resonance arc (hand width)
  forge: null, // AFT-009R P3: the realm-finale AETHER FORGE ({step, action, ...})
  focus: 2, reforgeUsed: false, // AFT-009R P5: reroll charges + the one realm Reforge
  upg: {}, path: {}, catchBonus: 0, upgradeChoices: null, clearedStage: 0,
  // ---- upgrade-web runtime (bridges / superskills / offer memory) ----
  calibReturns: 0, calibShots: 0, // CALIBRATED BARRAGE: classic return count / primed volleys left
  lensKills: 0, vortexes: [],     // SINGULARITY LENS + EVENT HORIZON gravity wells
  salvageCount: 0, salvageStored: 0, // SALVAGE DRONES pickup meter + classic stored intercepts
  rescueN: 0,                     // RESCUE CIRCUIT pickup counter (8 → +1 shield)
  reactiveCD: 0,                  // REACTIVE OVERDRIVE shield-regrow cooldown
  reactorUsed: false,             // IMMORTAL REACTOR: once per wave
  guardCharge: 0,                 // GUARDIAN ANGEL pulse meter (0..8 events)
  guardPulsedWave: false,         // GUARDIAN ANGEL: at most one pulse per wave
  meteorRain: null,               // METEOR MATRIX: an active six-strike rain
  matrixCharge: 0,                // METEOR MATRIX: lined-up hits fill the racks
  // ---- cross-web FUSION meters (FUSION_APEX_PLAN.md) ----
  prismN: 0, prismReady: false,   // PRISMSTORM ARRAY: 12-hit lens counter
  novaStage: 0, novaN: 0, novaT: 0, // HYPERNOVA CYCLE: Mega stream stages
  wallSeg: 0, wallCD: 0,          // BULWARK BATTERY: hex wall + rebuild floor
  cataCD: 0,                      // CATACLYSM CORE cooldown
  lanceT: 0,                      // AEGIS LANCE (classic): lance window timer
  cometSeeds: 0,                  // COMET SHEPHERD: banked seeds (max 3)
  facets: [],                     // MIRROR SPECTRUM: captured shot types (max 3)
  chorusTypes: [], chorusUsed: false, // BESTIARY CHORUS: recorded types, 1/wave
  syncMeter: 0, squadT: 0, squadCD: 0, // VICTORY FORMATION: sync + squadron
  railPressure: 0,                // WAR MACHINE apex: gatling→rail pressure
  celT: false, celS: false, celE: false, celCD: 0, // CELESTIAL GUARDIAN apex sectors + AFT-023 ward cooldown
  regenLockT: 0,                  // IMMORTAL REACTOR: shield-regen stall
  wingCD: 0,                      // ACE INTERCEPTOR WING patrol cadence
  ascendT: 0,                     // ELEMENTAL ASCENSION retune clock during Mega
  webSeen: {}, lastOfferKeys: [], // offer pity counters + reroll anti-repeat
  lastDraftForm: 1,               // detects a fresh evolution between drafts
  secret: freshSecretState(),
  secretUpg: { heart: false, lens: false, echo: false }, secretHit: 0,
  shieldRegenT: 10,
  telegraphs: [],           // pre-shot warning markers
  gustT: 0, gustDir: 0, timeWarpT: 0, timeWarpClock: 0,   // Lugia / Dialga signature effects (gustDir = TAILWIND lane push ±1; timeWarpClock = TIME DILATION metronome accumulator)
  columnStrikes: [],        // Zekrom / Eternatus warned beams
};
function setCombatNotice(text, color, duration = 1.15) {
  duration = Math.max(duration, Math.min(4, 1.2 + 0.3 * String(text).split(/\s+/).length)); // readable, not a flicker
  G.combatNotice = { text, color, t: duration, max: duration };
}
function bossPhaseCount(br) { return Math.max(1, br?.phaseCount || 3); }
// AFT-020 TIME SPIRAL: the second lap tightens finale TELL clocks ×0.9 —
// mechanics and counters stay identical (plan §7.10)
function spiralTellMul() { return (G.finale && G.finale.spiral) ? 0.9 : 1; }
function bossLastStand(br) { return (br?.phase || 1) >= bossPhaseCount(br); }
// ============================================================
//  BALANCE INSTRUMENTATION (Milestone 0) — one compact record per wave
//  ATTEMPT, kept on G.runStats.levels and read by js/dev.js reports.
//  LOCAL-ONLY: nothing is transmitted anywhere. Helpers are no-ops when a
//  each is a single guarded push/increment — nothing here allocates in a
//  per-frame hot loop (statsPlayTick mutates one number).
// ============================================================
const SESSION_STATS = { restarts: 0, quits: 0 }; // survives resetRun
function statsCur() { return G.runStats ? G.runStats.cur : null; }
function statsBeginLevel(lv) {
  if (!G.runStats || !G.runStats.levels) return; // tolerate legacy-shaped stats

  const L = {
    lv, region: regionIdx(lv) + 1, stage: stageIdx(lv) + 1,
    t: 0, cleared: false, kills: 0, knockout: false,
    dmgInBy: {}, hits: [], absorbs: 0, deflects: 0,
    shotsN: 0, shotsC: 0, chargeHits: 0, chargeWasted: 0,
    dmgN: 0, dmgC: 0, dmgBall: 0, dmgSplash: 0, dmgOther: 0,
    overheats: 0, coolT: 0, megas: 0, rerolls: 0,
    upgrades: [], bossPhases: {},
    // AFT-008 baseline fields: encounter-economy clocks + attributed sources.
    // tProg = seconds a damageable target/objective existed (meaningful
    // progress); tActive = seconds under live hostile threat. workHp/beUnit
    // are stamped at wave build (total enemy HP, and the region's Sovereign
    // HP as the Boss-Equivalent unit). dmgCat records damage ADDED by each
    // multiplier category inside damageBrick; dmgSurge is damage landed
    // while the overdrive window ran.
    tProg: 0, tActive: 0, workHp: 0, beUnit: 0, dmgSurge: 0,
    dmgCat: {}, surgeBy: {}, shieldBy: {}, lifeBy: {}, dropsBy: {},
  };
  G.runStats.levels.push(L);
  if (G.runStats.levels.length > 220) G.runStats.levels.shift(); // marathon cap
  G.runStats.cur = L;
}
// the family key answers "WHAT is hitting the player" at tuning granularity:
// e.g. "boss:prism/micro", "stinger/micro", "beam", "danger line"
function statsShotFamily(s) {
  if (!s) return null;
  return (s.boss ? 'boss:' : '') + (s.kind || 'shot') + '/' + (s.classKey || 'standard');
}
function statsDamageIn(cause, s) {
  const L = statsCur(); if (!L) return;
  const fam = statsShotFamily(s) || String(cause || 'unknown').toLowerCase();
  L.dmgInBy[fam] = (L.dmgInBy[fam] || 0) + 1;
  if (L.hits.length < 40) L.hits.push({
    t: +L.t.toFixed(1), cause, kind: s?.kind, cls: s?.classKey,
    type: s?.type, species: s?.species, boss: !!s?.boss,
  });
}
function statsAbsorb() { const L = statsCur(); if (L) L.absorbs++; }
function statsDeflect() { const L = statsCur(); if (L) L.deflects++; }
function statsShotFired(charged) { const L = statsCur(); if (L) { if (charged) L.shotsC++; else L.shotsN++; } }
function statsChargeWasted() { const L = statsCur(); if (L) L.chargeWasted++; }
function statsDmgOut(source, dmg) {
  const L = statsCur(); if (!L) return;
  if (G.megaT > 0) L.dmgSurge += dmg; // damage landed inside the overdrive window
  if (source === 'bolt') L.dmgN += dmg;
  else if (source === 'scatter') { L.dmgN += dmg; L.dmgScatter = (L.dmgScatter || 0) + dmg; } // MERGES (js/merges.js)
  else if (source === 'chain') { L.dmgOther += dmg; L.dmgChain = (L.dmgChain || 0) + dmg; }
  else if (source === 'charge') { L.dmgC += dmg; L.chargeHits++; }
  else if (source === 'ball') L.dmgBall += dmg;
  else if (source === 'splash') L.dmgSplash += dmg;
  else if (source === 'relic') L.dmgRelic = (L.dmgRelic || 0) + dmg; // AFT-007 weapon family
  else L.dmgOther += dmg;
}
function statsKill() { const L = statsCur(); if (L) L.kills++; }
function statsOverheat() { const L = statsCur(); if (L) L.overheats++; }
function statsCoolTick(dt) { const L = statsCur(); if (L) L.coolT += dt; }
function statsMega() { const L = statsCur(); if (L) L.megas++; }
function statsReroll() { const L = statsCur(); if (L) L.rerolls++; }
function statsUpgradePick(key) {
  const L = statsCur();
  // PACING LEDGER (step 0): WHEN each pick lands, in run play-seconds, and
  // which surface dealt it — the numbers the ?pace readout and the baseline
  // read ("first upgrade at", "upgrades in the first three minutes")
  const kind = G.quickPick ? 'quick' : G.recoveryDraft ? 'recovery' : G.forge ? 'forge' : 'stage';
  if (L) {
    L.upgrades.push(key);
    (L.pickAt = L.pickAt || []).push({ t: +(G.playT || 0).toFixed(1), kind });
  }
  paceNotePick(key, kind);
}
// ?pace — the real-time half of the pacing ledger. Wall-clock, outside G,
// read only by the readout (render.js drawPaceReadout) and the console
// (PACELOG.table()): it never feeds the sim, the report or a save.
const PACELOG = {
  on: (() => { try { return new URLSearchParams(location.search).has('pace'); } catch (e) { return false; } })(),
  wall0: 0, picks: [], playWall: 0, otherWall: 0, lastWall: 0,
  table() {
    return this.picks.map((p, i) => ({ n: i + 1, kind: p.kind, key: p.key, stage: p.lv,
      playT: p.playT, realT: +p.wall.toFixed(1),
      sincePrev: +(p.playT - (i ? this.picks[i - 1].playT : 0)).toFixed(1) }));
  },
};
function paceNow() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
function paceReset() {
  PACELOG.wall0 = paceNow(); PACELOG.lastWall = PACELOG.wall0;
  PACELOG.picks = []; PACELOG.playWall = 0; PACELOG.otherWall = 0;
}
function paceNotePick(key, kind) {
  const L = statsCur();
  PACELOG.picks.push({ key, kind, lv: L ? L.lv : G.level, playT: +(G.playT || 0).toFixed(1),
    wall: (paceNow() - PACELOG.wall0) / 1000 });
}
function statsPlayTick(dt) { const L = statsCur(); if (L) L.t += dt; }
function statsEndLevel() { const L = statsCur(); if (L) L.cleared = true; }
function statsKnockout() {
  if (!G.runStats) return;
  G.runStats.knockouts = (G.runStats.knockouts || 0) + 1;
  const L = statsCur(); if (L) L.knockout = true;
}
function statsIntercept() { const L = statsCur(); if (L) L.intercepts = (L.intercepts || 0) + 1; }
function statsResonant() { const L = statsCur(); if (L) L.resonants = (L.resonants || 0) + 1; }
// SPECTRAL VEIL cycle: ~2s shimmering (charge phases through) / ~1.4s open.
// Deterministic per mon (phase from gameRand at build) — readable, no RNG.
function specVeilActive(br) {
  return !!br.specVeil && ((G.time + br.specVeil.ph) % 3.4) < 2.0;
}
function statsShellCrack() { const L = statsCur(); if (L) L.shellCracks = (L.shellCracks || 0) + 1; }
// ---- AFT-008 baseline instrumentation (all no-ops without a run record;
// none of these allocates in a hot loop — per-frame calls mutate numbers) ----
// meaningful-progress / active-threat clocks (classified once per frame in
// update() next to statsPlayTick — see the classifier there)
function statsClockTick(dt, prog, active) {
  const L = statsCur(); if (!L) return;
  if (prog) L.tProg += dt;
  if (active) L.tActive += dt;
}
// damage ADDED (or removed) by one multiplier category inside damageBrick
function statsDmgCat(cat, delta) {
  const L = statsCur(); if (L && delta) L.dmgCat[cat] = (L.dmgCat[cat] || 0) + delta;
}
function statsShieldGain(src) { const L = statsCur(); if (L) L.shieldBy[src] = (L.shieldBy[src] || 0) + 1; }
function statsLifeGain(src) { const L = statsCur(); if (L) L.lifeBy[src] = (L.lifeBy[src] || 0) + 1; }
function statsDrop(key) { const L = statsCur(); if (L) L.dropsBy[key] = (L.dropsBy[key] || 0) + 1; }
function statsChannel(ev) {
  const L = statsCur(); if (!L) return;
  const k = ev === 'open' ? 'channelsOpen' : 'channelsBroken';
  L[k] = (L[k] || 0) + 1;
}
function statsKillRenew() { const L = statsCur(); if (L) L.killsRenew = (L.killsRenew || 0) + 1; }
// each dealt draft hand, run-level (drafts land between level records)
function statsOffer(keys) {
  if (!G.runStats) return;
  (G.runStats.offers = G.runStats.offers || []).push({ lv: G.level, keys });
  if (G.runStats.offers.length > 260) G.runStats.offers.shift();
}
// THE Surge-meter funnel: identical clamp to the inline sites it replaces
// (G.mega = Math.min(1, G.mega + amt)), plus source + overflow attribution.
// Call-site guards (G.megaT <= 0, !meta.noMega, …) stay at the call sites.
function gainMega(amt, src) {
  if (!(amt > 0)) return;
  const before = G.mega;
  G.mega = Math.min(1, before + amt);
  if (SURGE_UPG[src]) buildPulse(SURGE_UPG[src], 900); // the strip icon answers (presentation only)
  const L = statsCur(); if (!L) return;
  L.surgeBy[src] = (L.surgeBy[src] || 0) + amt;
  const over = before + amt - 1;
  if (over > 0) L.surgeBy.wasted = (L.surgeBy.wasted || 0) + over;
}
// ENCOUNTER OBJECTIVE outcome (M3 Round C): records the protect-objective
// resolution on the current level ledger so RESULTS can surface one line.
function statsObjective(type, done) {
  const L = statsCur(); if (!L) return;
  L.objective = type; L.objectiveDone = !!done;
}
// ---- STAGE MEDALS (pkbrk-medals): { '<lvl>': { objectiveKey: 1 } }.
// Awarded on the results screen from stageObjectives(lvl) checks — real
// journeys only (never trial/daily/cheated). Survives corrupt storage via
// the loadStore guard, same pattern as SETTINGS.
const MEDALS = (v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {})(loadStore(storeKey('medals'), '{}'));
// ---- REALM CRESTS (AFT-020 §8): the best finale-mastery result per
// realm/mode/difficulty — durable recognition, never combat power. Real
// journeys only; feeds the journey map, dossiers and Boss Rush later.
const CRESTS = (v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {})(loadStore(storeKey('crests'), '{}'));
function crestRank(v) { return v === 'mastered' ? 3 : v === 'countered' ? 2 : v === 'clear' ? 1 : 0; }
function awardCrest(realm, result) {
  if (G.trial || G.daily || G.rush || G.cheated) return false;
  const key = realm + ':' + G.mode + ':' + SETTINGS.preset;
  if (crestRank(result) <= crestRank(CRESTS[key])) return false;
  CRESTS[key] = result;
  saveStore(storeKey('crests'), CRESTS);
  return true;
}
function medalEarned(lvl, key) { return !!(MEDALS[lvl] && MEDALS[lvl][key]); }
function awardMedal(lvl, key) {
  if (medalEarned(lvl, key)) return false;
  (MEDALS[lvl] = MEDALS[lvl] || {})[key] = 1;
  saveStore(storeKey('medals'), MEDALS);
  // AFT-007: medals carry the score-mastery identity — refresh the cache
  G.medalScoreBonus = Math.min(0.30, 0.01 * medalCount());
  return true;
}
// AFT-007 one-time notice: an owned pick must never silently change what it
// does. The first time a player with bond ranks meets the reforged path
// (checkpoint restore or a fresh draft advance), one card explains it.
function maybeRelicNotice(quiet) {
  if (pathLvl('bond') <= 0) return;
  if (loadStore(storeKey('relicNotice'), 0)) return;
  saveStore(storeKey('relicNotice'), 1);
  // a player who just DRAFTED their first relic rank has nothing "carried
  // over" — the card is for old saves; a new build simply marks it seen
  if (quiet) return;
  setAnnounce('magnet', '#ec407a', skinPathName('bond') + ' — PATH REFORGED',
    'YOUR RANKS CARRIED OVER · THE PATH NOW FLIES A RETURNING RELIC GLAIVE', 4.5,
    'MAGNET, FORTUNE, LIVES AND SCORE PERKS MOVED TO BASELINE, RESEARCH, AEGIS AND MEDALS');
}
function medalCount() { let n = 0; for (const k in MEDALS) n += Object.keys(MEDALS[k]).length; return n; }
// Build the results-interstitial payload for the stage that just cleared.
// Objective checks run against the ledger record; medal persistence obeys
// the real-journey rule. Called from the level-clear block BEFORE G.level++.
function buildStageResults() {
  const L = statsCur() || {};
  const lvl = G.level;
  const objectives = stageObjectives(lvl).map(o => {
    const done = L.lv != null && !!o.check(L);
    const already = medalEarned(lvl, o.key);
    const canSave = !G.trial && !G.daily && !G.cheated;
    const isNew = done && canSave && awardMedal(lvl, o.key);
    return { key: o.key, name: o.name, desc: o.desc, ace: !!o.ace, done, isNew, already };
  });
  const hitsTaken = Object.values(L.dmgInBy || {}).reduce((a, b) => a + b, 0);
  const topFam = Object.entries(L.dmgInBy || {}).sort((a, b) => b[1] - a[1])[0];
  return {
    lvl, region: genFor(lvl).name, stage: SKIN.stageNames[stageIdx(lvl)],
    stageTitle: stageTitle(lvl), // the authored display name (subtitle keeps the structure)
    nextName: lvl >= 27 ? null
      : stageIdx(lvl) === 2 ? genFor(lvl + 1).name + ' · ' + SKIN.stageNames[0]
        : genFor(lvl).name + ' · ' + SKIN.stageNames[stageIdx(lvl) + 1],
    t: L.t || 0, kills: L.kills || 0, score: G.score,
    hitsTaken, topFam: topFam ? topFam[0] : null,
    objective: L.objective || null, objectiveDone: !!L.objectiveDone,
    // AFT-020: the finale names what the player mastered (never a rank)
    finaleMastery: (G.finale && stageIdx(lvl) === 2 && G.finale.mastery.clear)
      ? (G.finale.mastery.mastered ? 'mastered' : G.finale.mastery.countered ? 'countered' : 'clear') : null,
    finaleTitle: (G.finale && G.finale.profile && stageIdx(lvl) === 2) ? G.finale.profile.title : null,
    // AFT-021 P8: the counters BEHIND the mastery word — results speak verbs
    finaleCounters: (G.finale && stageIdx(lvl) === 2) ? { ...G.finale.mastery.counters } : null,
    shotsN: L.shotsN || 0, shotsC: L.shotsC || 0,
    overheats: L.overheats || 0, megas: L.megas || 0,
    catches: G.caughtRun, medalsSaved: !G.trial && !G.daily && !G.cheated,
    flavor: stageFlavor(lvl),
    objectives,
    proof: upgradeProof(L), // the newest install's one honest line (display only)
  };
}
// ONE LINE OF PROOF (pacing step 1): what the most recently installed upgrade
// did in the stage just won, read off that stage's combat ledger. A real
// share where the ledger attributes one (relic damage, splash, charged
// hits, Surge income by source, absorbs), otherwise the COUNT of times it
// acted (BUILD_FX.n) — never an invented number; nothing to say → no line.
// Display only: it reads the ledger and writes nothing.
function upgradeProof(L) {
  const o = BUILD_FX.last;
  if (!o || !L || L.lv == null || o.kind === 'stack') return null;
  const n = k => (BUILD_FX.L === L ? (BUILD_FX.n[k] || 0) : 0);
  const total = (L.dmgN || 0) + (L.dmgC || 0) + (L.dmgBall || 0) + (L.dmgSplash || 0) + (L.dmgOther || 0) + (L.dmgRelic || 0);
  const pct = x => (total > 0 ? Math.round(100 * (x || 0) / total) : 0);
  const pl = (c, word) => c + ' ' + word + (c === 1 ? '' : 'S');
  const shooter = G.mode !== 'classic';
  const k = o.key;
  let text = null;
  if (k === 'magnetize' || k === 'bond' || k === 'fortune' || k === 'revive') {
    if (pct(L.dmgRelic) >= 1) text = pct(L.dmgRelic) + '% OF YOUR DAMAGE';
  } else if (k === 'scatter') {
    if (pct(L.dmgScatter) >= 1) text = pct(L.dmgScatter) + '% OF YOUR DAMAGE';
  } else if (k === 'chainbolt') {
    if (pct(L.dmgChain) >= 1) text = 'SPARKS · ' + pct(L.dmgChain) + '% OF YOUR DAMAGE';
  } else if (k === 'bladering') {
    if (n(k)) text = pl(n(k), 'BLADE CUT');
  } else if (k === 'guard' || k === 'bulwark') {
    if (L.absorbs) text = 'BLOCKED ' + pl(L.absorbs, 'HIT');
  } else if (k === 'aegisX') {
    const g = (L.shieldBy && L.shieldBy.regen) || 0;
    if (g) text = 'REGREW ' + pl(g, 'SHIELD');
  } else if ((k === 'coolant' || k === 'hyper') && shooter) {
    if ((L.shotsN || 0) >= 10) text = L.overheats ? pl(L.shotsN, 'SHOT') + ' · ' + pl(L.overheats, 'OVERHEAT') : pl(L.shotsN, 'SHOT') + ' · NO OVERHEATS';
  } else if (k === 'twin' && shooter) {
    if (L.shotsN) text = L.shotsN * 2 + ' BOLTS FIRED';
  } else if (k === 'intercept' && shooter) {
    if (n(k)) text = pl(n(k), 'DOUBLE INTERCEPT');
  } else if (k === 'heavy' && shooter) {
    if (L.chargeHits && pct(L.dmgC) >= 1) text = 'CHARGED SHOTS · ' + pct(L.dmgC) + '% OF YOUR DAMAGE';
  } else if (k === 'demo' && shooter) {
    if (pct(L.dmgSplash) >= 1) text = 'SPLASH · ' + pct(L.dmgSplash) + '% OF YOUR DAMAGE';
  } else if ((k === 'pulse' || k === 'impactX') && shooter) {
    if (n(k)) text = pl(n(k), 'PIERCING VOLLEY');
  } else if (k === 'attune') {
    if (n(k)) text = pl(n(k), 'PICKUP') + ' EXTENDED';
  } else if (k === 'amplify') {
    if (n(k)) text = pl(n(k), 'AMPLIFIED HIT');
  } else if (k === 'prismX') {
    if (n(k)) text = pl(n(k), 'RESIST') + ' IGNORED';
  } else if (k === 'momentum') {
    const g = (L.surgeBy && L.surgeBy.momentum) || 0;
    if (g >= 0.01) text = '+' + Math.round(g * 100) + '% MEGA FROM HITS';
  } else if (k === 'rally') {
    if (n(k)) text = pl(n(k), 'KILL') + ' FED THE MEGA';
  } else if (k === 'blaze' || k === 'megaX') {
    if (L.megas) text = pl(L.megas, 'MEGA WINDOW') + (pct(L.dmgSurge) >= 1 ? ' · ' + pct(L.dmgSurge) + '% OF YOUR DAMAGE' : '');
  }
  if (!text && n(k)) text = 'ACTED ' + n(k) + '×'; // an honest count where no share exists
  if (!text) return null;
  return { key: k, icon: o.icon, color: o.color, name: o.name, text: lex(text) };
}
// boss phase durations: the clock starts on the first damaging hit of each
// phase window (br.phaseClockT) — engagement time, not entrance ceremony
function statsBossPhaseMark(br, endedPhase) {
  const L = statsCur(); if (!L || br.phaseClockT == null) return;
  const name = (br.poke && (br.poke.n || br.poke.id)) || 'BOSS';
  const key = name + ' P' + endedPhase;
  bossLogPhase(br, endedPhase, G.time - br.phaseClockT); // AFT-013 boss log (passive)
  L.bossPhases[key] = +((L.bossPhases[key] || 0) + (G.time - br.phaseClockT)).toFixed(1);
  br.phaseClockT = G.time;
}
let dexScroll = 0, dexDragY = null, dexDragStart = 0;
// FLOOR = bottom of the playable area, above any phone home-indicator;
// on touch screens the paddle rides higher so fingers don't cover it
const FLOOR = () => H - SAFE_B;
// on touch the paddle rides well ABOVE the corner buttons — no overlap
const PADDLE_Y = () => FLOOR() - (IS_TOUCH ? 124 : 64);
const DANGER_Y = () => PADDLE_Y() - 86;
const ballSp = () => diff().ballSpeed * (G.mode === 'classic' && upgN('coolant') ? 0.92 : 1);
// CLASSIC is a pure, calm brick-breaker: the ball is the ONLY weapon and the
// paddle never carries a gun (no LASER auto-fire, no Mega guns, no earned
// blaster, no charge). Enemy fire is likewise removed in classic, so the only
// way to lose a life is dropping the ball. The shooter modes (BLASTER /
// STARFIGHTER) are always armed — firing IS their game.
function blasterArmed() {
  return G.mode !== 'classic';
}

// ── AFT-021 P7: THE SHIELD INCOME BUDGET ───────────────────────────────────
// One stage can bank only so much free defense, whatever mixes it — drops,
// Torrent, Regen, Rescue, Fusion, Halo, Reactive: ordinary stages 2 earned
// charges, finales 4, +1 for a real AEGIS specialist (rank ≥3). Start-of-
// stage SEEDS (AEGIS Guard, partner tiers, Preparation) are identity, not
// income — they bypass. A denied grant converts to a visible score credit,
// so the proc still reads as an event instead of silently vanishing.
function tryShieldGain(source) {
  if (G.shieldCharges >= shieldCap()) return shieldOverflow(source);
  const seed = source === 'guard' || source === 'starterTier' || source === 'prep' || source === 'mercy';
  if (!seed) {
    const cap = (stageIdx(G.level) === 2 ? 4 : 2) + (pathLvl('aegis') >= 3 ? 1 : 0);
    G.shieldGrantN = G.shieldGrantN || 0;
    if (G.shieldGrantN >= cap) return shieldOverflow(source);
    G.shieldGrantN++;
  }
  G.shieldCharges++;
  statsShieldGain(source);
  // AFT-023 LIGHT oath — RADIANT WARD: a light-sworn vessel answers every
  // earned ward with a cleansing pulse (nearby ordinary fire dissolves).
  // Dark's identity is kill-fed damage; light's is ward-fed sanctuary —
  // measurable, and never a copy of dark's damage line.
  if (!seed && SETTINGS.affinity === 'light' && typeof radiantPulse === 'function') radiantPulse();
  return true;
}
// AFT-023: a denied or over-cap ward converts into something READABLE and
// BOUNDED — a small Surge feed (≤3 per stage) plus the score nod, instead
// of the old score-only fizzle. Smooths the AEGIS economy's hard edge.
function shieldOverflow(source) {
  G.score += Math.round(40 * (typeof scoreMult === 'function' ? scoreMult() : 1));
  G.wardOverflowN = G.wardOverflowN || 0;
  if (G.wardOverflowN < 3 && typeof gainMega === 'function') {
    G.wardOverflowN++;
    gainMega(0.04, 'wardOverflow');
    procName('wardOverflow', G.paddle.x, shipY() - 44, lex('WARD OVERFLOW · +MEGA'), '#9ccc65', 10);
    shimmerFx(G.paddle.x, shipY(), '#dce775', 28);
  } else {
    // a saturated ward is score — it reads as the score pop it is
    addScoreFloater(G.paddle.x, shipY() - 44, Math.round(40 * (typeof scoreMult === 'function' ? scoreMult() : 1)));
    shimmerFx(G.paddle.x, shipY(), '#9ccc65', 28);
  }
  return false;
}

// ── AFT-021 P8: THE ACCESSIBILITY LIVE REGION ──────────────────────────────
// Groundwork for AFT-010's DOM layer: one polite aria-live element carries
// the essential combat state (stage transitions, objectives, health, charge,
// results) to screen readers. Canvas visuals are unchanged; this is the
// narration channel. Throttled and deduplicated — a live region that spams
// is worse than silence.
let A11Y_EL = null, A11Y_LAST = '', A11Y_LAST_T = 0;
function a11yAnnounce(text, force = false) {
  try {
    if (typeof document === 'undefined') return;
    if (!A11Y_EL) {
      A11Y_EL = document.createElement('div');
      A11Y_EL.id = 'a11y-live';
      A11Y_EL.setAttribute('aria-live', 'polite');
      A11Y_EL.setAttribute('role', 'status');
      A11Y_EL.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
      document.body.appendChild(A11Y_EL);
    }
    const now = Date.now();
    if (!force && (text === A11Y_LAST || now - A11Y_LAST_T < 900)) return;
    A11Y_LAST = text; A11Y_LAST_T = now;
    A11Y_EL.textContent = text;
  } catch (e) { /* narration must never break play */ }
}

// AFT-021 P1 — the ONE authority on whether damage can exist. Every path
// that can cost a life, spawn hostile fire, or land a strike must pass this
// gate: live combat is the 'play' state with no reveal holding the frame.
// The resolution beat, results, drafts, ceremonies, menus, and the ending
// are all structurally incapable of hurting the player.
function combatIsLive() {
  return G.state === 'play' && !G.reveal;
}

function romanTier(t) { return t >= 3 ? 'III' : t === 2 ? 'II' : ''; }
// hero: keep the dramatic centre-card treatment even during live combat —
// reserved for boss-round reveals. Everything else renders as a compact strip
// under the HUD while playing, so no banner ever covers the pilot's lane.
//
// AFT-004 — the announce queue is a SINGLE-OWNER PRIORITY QUEUE now. Every
// card carries a KIND; the queue orders by kind priority (stable FIFO within
// a kind) so a boss reveal always outranks a trial notice outranks stage
// flavor. Two kinds are SINGLETONS — 'boss' and 'trial': a new card of that
// kind REPLACES any existing one (current or queued), so a round jump can
// never stack two boss reveals and a launch always shows exactly one trial
// notice. Kind also lets launches clear selectively (clearAnnouncements).
const ANNOUNCE_PRIO = { boss: 5, trial: 4, objective: 3, region: 2, info: 1 };
const ANNOUNCE_SINGLETON = { boss: true, trial: true };
function setAnnounce(icon, color, name, desc, dur = 2.0, sub = null, spriteId = null, spriteShiny = false, hero = false, kind = null) {
  icon = typeGlyph(icon); // a type key draws as its ELEMENT glyph on a family skin (identity elsewhere)
  a11yAnnounce(String(name) + (desc ? '. ' + desc : '')); // AFT-021 P8: the narration channel
  // untagged hero cards are boss-lane drama by convention (the reveal path)
  const k = kind || (hero ? 'boss' : 'info');
  const next = { icon, color, name, desc, sub, t: dur, max: dur, spriteId, spriteShiny, hero, kind: k };
  if (ANNOUNCE_SINGLETON[k]) {
    // freshest wins: displace the old card of this kind wherever it lives
    G.announceQueue = G.announceQueue.filter(a => a.kind !== k);
    if (G.announce && G.announce.kind === k) { G.announce = next; return; }
  }
  if (!G.announce) { G.announce = next; return; }
  if (G.announce.name === name || G.announceQueue.some(a => a.name === name)) return;
  // stable priority insert: before the first strictly-lower-priority card
  const prio = ANNOUNCE_PRIO[k] || 1;
  let at = G.announceQueue.length;
  for (let i = 0; i < G.announceQueue.length; i++) {
    if ((ANNOUNCE_PRIO[G.announceQueue[i].kind] || 1) < prio) { at = i; break; }
  }
  G.announceQueue.splice(at, 0, next);
  if (G.announceQueue.length > 4) G.announceQueue.pop(); // drop the lowest-priority tail
}
// ── THE FIELD GUIDE (owner, 2026-12-12: "the tool tips as things come onto
// the screen are still too long, too small and show up too briefly to read…
// consider pausing the game and allowing the user to click through it if
// they choose the tutorial mode… the default being the tutorial because no
// one will have played this game before"). The pattern is the first-sight
// card of Kingdom Rush / Into the Breach / Hades' codex: the FIRST time a
// teaching card would slide in during play, the game FREEZES instead
// (update() returns at its top — G.time, timers and gameRand all hold, as
// under pause), the screen dims round a spotlight on whatever the card is
// about, and a large card explains it until the player taps. Each card
// shows once EVER (storeKey('tips')); repeats — and every card with TIPS
// off — ride the docked toast, now held for a real reading time. Dormant
// under the suite, ?dev (unless ?tips) and automation, so seeded runs,
// gate scenes and the baseline never meet a pause they did not ask for.
function tipsActive() {
  if (SETTINGS.tips === false) return false;
  if (typeof window !== 'undefined') {
    if (window.__SUITE_TIPS) return true;
    if (window.__SUITE) return false;
    const q = typeof location !== 'undefined' ? location.search : '';
    if (/[?&]tips(=|&|$)/.test(q)) return true; // the explicit review flag wins
    if (/[?&]dev(=|&|$)/.test(q)) return false;
    if (typeof navigator !== 'undefined' && navigator.webdriver) return false;
  }
  return true;
}
let TIPS_SEEN = null;
function tipsSeen() {
  if (!TIPS_SEEN) {
    const v = loadStore(storeKey('tips'), '{}');
    TIPS_SEEN = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
  return TIPS_SEEN;
}
function tipSeen(id) { return !!tipsSeen()[id]; }
function markTipSeen(id) { tipsSeen()[id] = 1; saveStore(storeKey('tips'), tipsSeen()); }
function resetTipsSeen() { TIPS_SEEN = {}; saveStore(storeKey('tips'), TIPS_SEEN); }
// cards that are events, not lessons — they never pause the game
const TIP_SKIP = new Set(['KNOCKED OUT!', 'RUNNING UNSAVED', 'JOURNEY RESUMED', 'TRIAL MODE', 'REINFORCEMENTS!',
  'RECOVERY', 'FINAL PUSH!', 'THEY BOLT!', 'MIGRATION SURVIVED!', 'THE COURIER ESCAPED', 'THE RIFT CLOSED']);
function tipEligibleCard(a) {
  return !!(a && !a.hero && a.kind !== 'boss' && a.kind !== 'trial' && a.desc
    && !TIP_SKIP.has(a.name) && !tipSeen('card:' + a.name));
}
// a lesson that is not an announcement (the first super-effective hit…):
// queued here, opened by update() at its next frame. Returns true when the
// lesson will be shown, so the caller can skip its short notice.
// THE GUIDE PACES ITSELF (owner, 2026-12-12: "fewer things interrupting the
// game … towards the beginning … it's hard to get into it because the tool
// tips are showing up so often"). A page may open only when a SLOT is open:
// never in the journey's first stage (the flight coach owns it), at most
// ONE page per stage, and at least TIP_GAP seconds of live play since the
// last page. A card that finds the slot shut simply slides by as the toast
// and its lesson stays unseen, to teach at a later, calmer sighting.
const TIP_GAP = 40;
function tipSlotOpen() {
  if (G.tip) return false;
  if ((G.level || 1) <= 1) return false; // the very first stage belongs to the flight coach
  if (G.tipLevel === G.level && (G.tipCount || 0) >= 1) return false;
  return (G.tipClock || 0) - (G.tipLastAt != null ? G.tipLastAt : -1e9) >= TIP_GAP;
}
function fieldTip(id, t) {
  if (!tipsActive() || tipSeen(id)) return false;
  if (!tipSlotOpen() && !(G.tipQueue && G.tipQueue.some(q => q.id === id))) return false;
  if (G.tip && G.tip.id === id) return true;
  if (!G.tipQueue) G.tipQueue = [];
  if (G.tipQueue.some(q => q.id === id)) return true;
  G.tipQueue.push(Object.assign({ id }, t));
  return true;
}
function openTip(t) {
  G.tip = Object.assign({ age: 0 }, t);
  if (G.tipLevel !== G.level) { G.tipLevel = G.level; G.tipCount = 0; }
  G.tipCount = (G.tipCount || 0) + 1; G.tipLastAt = G.tipClock || 0;
  // a held charge disarms, exactly as the pause does
  try { chargeHeld = false; chargeTouchId = null; touchFirePendingId = null; } catch (e) { /* input not loaded */ }
  G.charge = 0; G.chargeFullT = 0;
}
function closeTip(turnOff) {
  const t = G.tip;
  if (!t) return;
  markTipSeen(t.id);
  G.tip = null;
  if (turnOff) { SETTINGS.tips = false; saveSettings(); G.tipQueue = []; }
}
// in update(), before anything ticks: hold the frame while a page is open,
// or open the next one. Returns true when the frame must not simulate.
function fieldGuideFrame(dt) {
  if (G.tip) { G.tip.age += dt; return true; }
  if (G.state !== 'play' && G.state !== 'serve') return false;
  const a = G.announce;
  // READING TIME: an in-game card holds long enough to read (hero and boss
  // drama keep their authored timing — they ride fire-free windows)
  if (a && !a.readChecked) {
    a.readChecked = true;
    if (!a.hero && a.kind !== 'boss' && a.kind !== 'trial') {
      const d = readHold(a.name, a.desc, a.max);
      a.t += d - a.max; a.max = d;
    }
  }
  if (G.state === 'play') G.tipClock = (G.tipClock || 0) + dt; // live play time, for the guide's gap
  if (G.reveal || !tipsActive()) return false;
  if (a && !a.tipChecked) {
    a.tipChecked = true;
    if (tipEligibleCard(a) && tipSlotOpen()) {
      G.announce = G.announceQueue.length ? G.announceQueue.shift() : null;
      // a sub-line that is stage/location detail ("… 2/3 · …") is HUD
      // news, not part of the lesson; an instruction sub-line stays
      openTip({ id: 'card:' + a.name, icon: a.icon, color: a.color, name: a.name, desc: a.desc,
        sub: a.sub && !/\b\d\/3\b/.test(a.sub) ? a.sub : null,
        spriteId: a.spriteId, spriteShiny: a.spriteShiny, mark: a.name });
      return true;
    }
  }
  if (G.tipQueue && G.tipQueue.length) { openTip(G.tipQueue.shift()); return true; }
  return false;
}
// READING TIME: a card stays long enough to read — ~0.3s a word on top of
// a 1.6s glance, never under what its caller asked for, never over 7s.
function readHold(name, desc, dur) {
  const words = (String(name || '') + ' ' + String(desc || '')).split(/\s+/).filter(Boolean).length;
  return Math.max(dur, Math.min(7, 1.6 + 0.3 * words));
}
// Launch hygiene (AFT-004): jumping into a trial / gauntlet round / dev
// launch must not inherit banners from earlier rounds. keepKinds preserves
// what still applies (the TRIAL MODE notice survives a round jump; the
// stale round-1 reveal does not).
function clearAnnouncements(keepKinds = []) {
  const keep = new Set(keepKinds);
  if (G.announce && !keep.has(G.announce.kind)) G.announce = null;
  G.announceQueue = G.announceQueue.filter(a => keep.has(a.kind));
  if (!G.announce && G.announceQueue.length) G.announce = G.announceQueue.shift();
  G.combatNotice = null;
}

function applyPower(p, srcType) {
  if (p.key === 'pokeball') return; // handled in catch logic
  SFX.power();
  let tier = 1;
  const bump = (slot, dur) => {
    const cur = G[slot];
    if (cur) { cur.tier = Math.min(3, cur.tier + 1); cur.t = dur; tier = cur.tier; }
    else { G[slot] = { t: dur, tier: 1 }; }
  };
  switch (p.key) {
    case 'fire':   bump('fx_fire', 10); break;
    case 'laser':
      bump('fx_laser', 9);
      // First laser of a classic run explains that this is a brief side arm,
      // not a permanent replacement for the ball.
      if (G.mode === 'classic' && !G.blasterTutDone) {
        G.blasterTutDone = true;
        setAnnounce('laser', '#4dd0e1', 'TEMPORARY BLASTER!',
          '9 SECONDS OF SUPPORT FIRE · ' + (IS_TOUCH ? 'USE THE FIRE PAD' : 'HOLD CLICK'), 3.6,
          'THE BALL REMAINS YOUR PRIMARY WEAPON');
      }
      break;
    case 'wide':   bump('fx_wide', 14); break;
    case 'slow':   bump('fx_slow', 8); break;
    case 'magnet': bump('fx_magnet', 12); break;
    case 'star':   bump('fx_score', 15); break;
    case 'draco':  bump('fx_draco', 10); break;
    case 'wish': { // AFT-020 siege coda: ONE caught wish shapes the draft
      const idx = Math.max(0, Math.min(2, p.wishIdx || 0));
      if (G.finale) {
        G.finale.wish = ['commit', 'adapt', 'explore'][idx];
        G.finale.mastery.counters.wish = idx + 1;
        if (G.finale.coda) G.finale.codaHold = false; // the choice is made
      }
      for (const pu2 of G.powerups) if (pu2.p && pu2.p.key === 'wish') pu2.dead = true;
      G.score += Math.round(300 * scoreMult());
      sparkle(G.paddle.x, shipY() - 24, 10, true);
      addFloater(G.paddle.x, shipY() - 46, (p.name || 'WISH') + ' — YOUR DRAFT LISTENS', '#ffd54f', 13);
      SFX.mega();
      return;
    }
    case 'bloom': { // AFT-020 relay coda: a gathered bloom — score + mastery
      G.score += Math.round(200 * scoreMult());
      if (G.finale) {
        G.finale.mastery.counters.blooms = (G.finale.mastery.counters.blooms || 0) + 1;
        if (G.finale.meter) G.finale.meter.value = G.finale.mastery.counters.blooms;
      }
      sparkle(G.paddle.x, shipY() - 24, 8, true);
      addFloater(G.paddle.x, shipY() - 44, (p.name || 'BLOOM') + ' +200', '#b9f6ca', 13);
      SFX.power();
      return; // its floater is the whole read — no announce card, no element
    }
    case 'shield':
      tryShieldGain('drop'); // AFT-021 P7: rides the stage income budget
      tier = G.shieldCharges;
      SFX.shield();
      break;
    case 'heal': { // recovery pickup: restore one segment, never exceed max HP
      const before = G.lives;
      G.lives = Math.min(Math.max(1, G.livesMax || preset().lives), G.lives + 1);
      G.healthDropPity = 0;
      G.hurtHud = 2.8;
      // RESCUE CIRCUIT: recovery also restores a shield charge (heartbeat ring)
      if (upgN('rescue') && tryShieldGain('rescue')) {
        ringFx(G.paddle.x, shipY(), '#ff8a80', 5, 54, 3, 0.4);
        procName('rescueShield', G.paddle.x, shipY() - 34, 'RESCUE SHIELD!', '#ff8a80', 12);
        shimmerFx(G.paddle.x, shipY(), cbSafeColor('shieldGood'));
        SFX.shield();
      }
      tier = 1;
      if (G.lives === before) {
        G.score += 250;
        p = { ...p, name: 'POTION BONUS', desc: 'HP FULL · +250 POINTS' };
      } else {
        statsLifeGain('potion');
        ringFx(G.paddle.x, shipY(), p.color, 8, 84, 4, 0.55);
        addFloater(G.paddle.x, shipY() - 54, '+1 HP', p.color, 22);
      }
      break;
    }
    case 'warp': // every ball phases straight up through the blocks
      for (const b of G.balls) {
        if (b.dead) continue;
        b.phasing = true; b.stuck = false;
        b.vx = 0; b.vy = -ballSp();
        b.zoneSaves = barrierCharges(); // arrive with a full barrier
      }
      G.shake = Math.min(G.shake + 5, 10);
      tone(500, 0.25, 'sine', 0.06, 600);
      break;
    case 'multi': {
      const cur = G.balls.filter(b => !b.dead);
      const add = [];
      for (const b of cur) {
        if (cur.length + add.length >= 12) break;
        const a = Math.atan2(b.vy, b.vx);
        for (const da of [-0.45, 0.45]) {
          if (cur.length + add.length >= 12) break;
          add.push(makeBall(b.x, b.y, a + da, b.stuck ? -Math.PI / 2 + da : null));
        }
      }
      add.forEach(b => { b.stuck = false; G.balls.push(b); });
      break;
    }
  }
  // ball takes on the element of the type that dropped this
  let sub = null;
  if (srcType) {
    G.ballElement = srcType;
    G.ballElementT = 20; // elements wear off — a stale bad matchup shouldn't last forever
    const strong = typeBeatsList(srcType).slice(0, 3).map(typeLabel).join(', ');
    const weak = typeWeakList(srcType).slice(0, 2).map(typeLabel).join(', ');
    sub = typeLabel(srcType) + ' ' + ((SKIN.strings && SKIN.strings.orbWord) || 'BALL') + (strong ? ' — 2× vs ' + strong : '') + (weak ? ' · ¼× vs ' + weak : '');
  }
  // shooter modes read the paddle-free label (`sname`/`sdesc`) when a power
  // has one — a Starfighter pilot never hears about a paddle it doesn't have.
  const pName = (G.mode !== 'classic' && p.sname) ? p.sname : p.name;
  const pDesc = (G.mode !== 'classic' && p.sdesc) ? p.sdesc : p.desc;
  // AFT-022 F6: a stage's FIRST pickup of a power (per element, per tier)
  // gets the explanatory banner; repeats within the stage confirm locally at
  // the ship instead — the playtest found the notice strip churning through
  // duplicate pickup cards while formations needed the player's eyes.
  const seenKey = p.key + ':' + tier + ':' + (srcType || '');
  if (!G.powerSeen) G.powerSeen = {};
  if (G.powerSeen[seenKey]) {
    addFloater(G.paddle.x, shipY() - 44, pName, p.color, 11);
  } else {
    G.powerSeen[seenKey] = true;
    setAnnounce(p.icon, p.color, pName + (tier > 1 ? '  ' + romanTier(tier) : ''), pDesc, 2.0, sub);
  }
}

// ============================================================
//  ENTITY FACTORIES
// ============================================================
function makeBall(x, y, angle, overrideAngle) {
  const sp = ballSp();
  const a = overrideAngle != null ? overrideAngle : (angle != null ? angle : -Math.PI / 2 + (gameRand() - 0.5) * 0.6);
  const radius = G.mode === 'classic' && upgN('heavy') ? 10.6 : 9;
  return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: radius, stuck: false, dead: false, trail: [], rally: 0, aboveWall: false, zoneSaves: barrierCharges(), ember: 0 };
}

// formations — pinball-shaped layouts drawn from at random, so runs differ.
// "mild" ones keep enough coverage to headline an arrival wave too.
const FORMATIONS = [
  { name: 'CHECKERBOARD', mild: true, skip: (r, c) => (r + c) % 2 === 1 },
  { name: 'DIAMOND',      skip: (r, c, rows, cols) => Math.abs(c - (cols - 1) / 2) + Math.abs(r - (rows - 1) / 2) > Math.max(rows, cols) / 2 + 0.6 },
  { name: 'TWIN PILLARS', skip: (r, c, rows, cols) => { const q = cols / 4; return Math.abs(c - q) > q * 0.8 && Math.abs(c - 3 * q) > q * 0.8; } },
  { name: 'FORTRESS',     mild: true, skip: (r, c, rows, cols) => r > 0 && r < rows - 1 && c > 0 && c < cols - 1 && (r + c) % 2 === 0 },
  // wedge pointing up — a classic invader vanguard
  { name: 'VANGUARD',     skip: (r, c, rows, cols) => Math.abs(c - (cols - 1) / 2) > (r + 0.5) * cols / (rows * 2) + 0.4 },
  // diagonal raiding stripes
  { name: 'SIDEWINDER',   mild: true, skip: (r, c) => (c + r * 2) % 4 >= 2 },
  // hollow ring — the middle is a pinball chamber
  { name: 'ARENA',        skip: (r, c, rows, cols) => r > 0 && r < rows - 1 && c > 1 && c < cols - 2 },
  // vertical canyons — clean shafts up to the high ground
  { name: 'CANYONS',      mild: true, skip: (r, c) => c % 3 === 2 },
];
const MILD_FORMS = FORMATIONS.filter(f => f.mild);
// vertical BREATHING ROOM the flyers leave above the paddle. Generous for most
// of the journey; only the final region of a cycle crowds the paddle for a
// difficulty spike (flyers never trip the danger line, so a low pattern is
// intense but fair). Blocks are static, so this only ever bounds the FLYERS.
function flyerRoom(lvl) {
  const regionInCycle = Math.floor((lvl - 1) / STAGES) % SKIN.gens.length;
  const t = Math.max(0, Math.min(1, (regionInCycle - 6) / 2)); // 0 until region 7, →1 by the last
  return Math.max(56, H * (0.19 - 0.13 * t));
}
// motion, in patterns that provably never enter the block zone. Two kinds:
//   • SQUARE — a loop traced strictly AROUND the grid (never inside it).
//   • OPEN patterns — everything else, confined to the clear band BELOW the
//     grid (top of the pattern clamped under the lowest rank).
// Flyers can thread past each other, but no pattern overlaps the bricks.
// ============================================================
//  SPACE JUNKIE CHOREOGRAPHY — every wave is ONE authored aerial encounter.
//  Per region × stage, an entry names the wave's motion FAMILY and lays out
//  each squad's pattern, anchor, phase and role on ONE shared clock — no
//  squad ever rolls its own pattern. Acts develop a verb: act 1 ASSEMBLES
//  (single anchors, mirrored pairs), act 2 TRANSFORMS (breathing pincers,
//  relays, blooms), act 3 COMBINES (four roles, rotation, morph reprise).
//  Units: cx = offset from centre in fractions of usable width; cy = 0..1
//  within the airspace band; rx/ry scale the family's base radius; share
//  weights the member split; role feeds elite tiers and attack-group picks.
// ============================================================
const JUNKIE_CHOREO = [
  // ---- ACT 1 · FORMATION ----
  { arrival: { family: 'cadetArc', squads: [
      { kind: 'arc', rx: 1, ry: 0.8, cy: 0.42, spd: 0.8, role: 'core' }] },
    challenge: { family: 'vanguardV', squads: [
      { kind: 'chevron', rx: 1, ry: 0.9, cy: 0.45, spd: 0.9, role: 'attacker' }] } },
  { arrival: { family: 'carousel', rotary: true, squads: [
      { kind: 'ring', rx: 1, ry: 1, cy: 0.5, spd: 0.8, role: 'wing', share: 3 },
      { kind: 'ring', rx: 0.4, ry: 0.4, cy: 0.5, spd: 0.8, ph: 0.5, role: 'core', share: 1 }] },
    challenge: { family: 'twinCurrent', squads: [
      { kind: 'lane', rx: 1, ry: 0.45, cy: 0.32, spd: 1, role: 'core' },
      { kind: 'lane', rx: 1, ry: 0.45, cy: 0.64, spd: 1, ph: 0.18, role: 'attacker' }] } },
  { arrival: { family: 'pairedEllipse', squads: [
      { kind: 'oval', rx: 0.55, ry: 0.8, cx: -0.22, cy: 0.5, dir: 1, spd: 0.85, role: 'core' },
      { kind: 'oval', rx: 0.55, ry: 0.8, cx: 0.22, cy: 0.5, dir: -1, spd: 0.85, ph: 0.5, role: 'wing' }] },
    challenge: { family: 'evolutionRelay', morph: 'swapCy', squads: [
      { kind: 'arc', rx: 1, ry: 0.7, cy: 0.28, spd: 0.9, role: 'wing', share: 2 },
      { kind: 'fountain', rx: 0.35, ry: 0.85, cy: 0.66, spd: 1, role: 'elite', share: 1 }] } },
  // ---- ACT 2 · TRANSFORMATION ----
  { arrival: { family: 'diamondLattice', squads: [
      { kind: 'diamond', rx: 1, ry: 1, cy: 0.48, spd: 0.7, role: 'core' },
      { kind: 'diamond', rx: 0.55, ry: 0.55, cy: 0.48, spd: 0.7, ph: 0.5, role: 'wing' }] },
    challenge: { family: 'pincer', morph: 'breathe', squads: [
      { kind: 'ring', rx: 0.32, ry: 0.45, cy: 0.52, spd: 0.8, role: 'core' },
      { kind: 'arc', rx: 0.5, ry: 0.55, cx: -0.28, cy: 0.4, spd: 0.9, role: 'wing' },
      { kind: 'arc', rx: 0.5, ry: 0.55, cx: 0.28, cy: 0.4, spd: 0.9, ph: 0.5, role: 'attacker' }] } },
  { arrival: { family: 'echelon', squads: [
      { kind: 'lane', rx: 0.8, ry: 0.32, cx: -0.08, cy: 0.2, spd: 1, role: 'core' },
      { kind: 'lane', rx: 0.8, ry: 0.32, cy: 0.5, spd: 1, ph: 0.33, role: 'wing' },
      { kind: 'lane', rx: 0.8, ry: 0.32, cx: 0.08, cy: 0.8, spd: 1, ph: 0.66, role: 'attacker' }] },
    challenge: { family: 'braid', squads: [
      { kind: 'lane', rx: 1, ry: 0.34, cy: 0.22, spd: 1.05, role: 'core' },
      { kind: 'lane', rx: 1, ry: 0.34, cy: 0.5, spd: 1.05, ph: 0.33, role: 'wing' },
      { kind: 'lane', rx: 1, ry: 0.34, cy: 0.78, spd: 1.05, ph: 0.66, role: 'attacker' }] } },
  { arrival: { family: 'nestedCarousel', rotary: true, squads: [
      { kind: 'ring', rx: 1, ry: 1, cy: 0.5, dir: 1, spd: 0.7, role: 'wing' },
      { kind: 'ring', rx: 0.64, ry: 0.64, cy: 0.5, dir: -1, spd: 0.7, role: 'core' },
      { kind: 'ring', rx: 0.34, ry: 0.34, cy: 0.5, dir: 1, spd: 0.7, ph: 0.5, role: 'elite' }] },
    challenge: { family: 'bloom', rotary: true, morph: 'bloom', squads: [
      { kind: 'ring', rx: 0.9, ry: 0.9, cy: 0.5, spd: 0.75, role: 'core', share: 2 },
      { kind: 'ring', rx: 0.5, ry: 0.5, cy: 0.5, dir: -1, spd: 0.75, role: 'attacker' }] } },
  // ---- ACT 3 · MASTERY ----
  { arrival: { family: 'binaryMoons', rotary: true, squads: [
      { kind: 'ring', rx: 0.42, ry: 0.6, cx: -0.24, cy: 0.42, spd: 0.9, role: 'core' },
      { kind: 'ring', rx: 0.2, ry: 0.3, cx: -0.24, cy: 0.42, dir: -1, spd: 0.9, role: 'wing' },
      { kind: 'ring', rx: 0.42, ry: 0.6, cx: 0.24, cy: 0.58, spd: 0.9, ph: 0.5, role: 'orbit' },
      { kind: 'ring', rx: 0.2, ry: 0.3, cx: 0.24, cy: 0.58, dir: -1, spd: 0.9, ph: 0.5, role: 'attacker' }] },
    challenge: { family: 'eclipse', rotary: true, morph: 'eclipse', squads: [
      { kind: 'ring', rx: 1, ry: 1, cy: 0.5, spd: 0.7, role: 'wing', share: 2 },
      { kind: 'ring', rx: 0.5, ry: 0.5, cy: 0.5, dir: -1, spd: 0.7, role: 'core' },
      { kind: 'ring', rx: 0.24, ry: 0.24, cy: 0.5, spd: 0.7, ph: 0.5, role: 'attacker' }] } },
  { arrival: { family: 'vortexLanes', morph: 'orbit', squads: [
      { kind: 'arc', rx: 0.5, ry: 0.45, cx: -0.25, cy: 0.3, spd: 0.9, role: 'core' },
      { kind: 'arc', rx: 0.5, ry: 0.45, cx: 0.25, cy: 0.3, spd: 0.9, ph: 0.25, role: 'wing' },
      { kind: 'arc', rx: 0.5, ry: 0.45, cx: -0.25, cy: 0.7, spd: 0.9, ph: 0.5, role: 'orbit' },
      { kind: 'arc', rx: 0.5, ry: 0.45, cx: 0.25, cy: 0.7, spd: 0.9, ph: 0.75, role: 'attacker' }] },
    challenge: { family: 'raidCarousel', rotateAttack: 12, squads: [
      { kind: 'arc', rx: 1, ry: 0.45, cy: 0.18, spd: 0.85, role: 'core' },
      { kind: 'arc', rx: 0.8, ry: 0.45, cy: 0.45, spd: 0.85, ph: 0.33, role: 'wing' },
      { kind: 'arc', rx: 0.6, ry: 0.45, cy: 0.72, spd: 0.85, ph: 0.66, role: 'orbit' },
      { kind: 'ring', rx: 0.28, ry: 0.4, cy: 0.45, spd: 1.1, role: 'attacker' }] } },
  { arrival: { family: 'fourWingRelay', squads: [
      { kind: 'chevron', rx: 0.45, ry: 0.5, cx: -0.26, cy: 0.3, spd: 0.9, role: 'core' },
      { kind: 'chevron', rx: 0.45, ry: 0.5, cx: 0.26, cy: 0.3, spd: 0.9, ph: 0.5, role: 'wing' },
      { kind: 'chevron', rx: 0.45, ry: 0.5, cx: -0.26, cy: 0.7, spd: 0.9, ph: 0.25, role: 'orbit' },
      { kind: 'chevron', rx: 0.45, ry: 0.5, cx: 0.26, cy: 0.7, spd: 0.9, ph: 0.75, role: 'attacker' }] },
    // the finale recapitulates: act-1 chevron discipline morphing through
    // act-2 ring exchanges into an act-3 phalanx — announced by the blend
    challenge: { family: 'masteryMorph', morph: 'blend', rotateAttack: 10, squads: [
      { kind: 'chevron', kind2: 'ring', rx: 0.9, ry: 0.75, cy: 0.42, spd: 0.8, role: 'core', share: 2 },
      { kind: 'ring', kind2: 'phalanx', rx: 0.5, ry: 0.5, cy: 0.6, dir: -1, spd: 0.8, role: 'attacker' }] } },
];

function flightGeom(kind, geo, s, nS) {
  if (kind === 'square') {
    // a rectangle loop hugging OUTSIDE the grid — margin beyond every edge,
    // so a rider on it can never touch a brick. Nested for multiple squads.
    const m = Math.max(36, geo.usable * 0.03) + s * 26;
    const ry = Math.min((geo.gridBottom - geo.gridTop) / 2 + m, geo.floorY - geo.gridCy - 6);
    return { kind, cx: geo.gridCx, cy: geo.gridCy, rx: geo.gridHW + m, ry, spd: 0.7 };
  }
  // OPEN-ZONE patterns live entirely in the clear band below the grid
  const wrap = kind === 'snake' || kind === 'helix' || kind === 'swoop';
  const halfBand = (geo.floorY - geo.openTop) / 2;
  // stack multiple open squads through the band so they don't pile up
  const cy = geo.openTop + halfBand + (nS > 1 ? (s - (nS - 1) / 2) * Math.min(42, halfBand * 0.5) : 0);
  let g;
  if (wrap) {
    g = { kind, cx: W / 2, cy, rx: W / 2 + 90, ry: Math.min(halfBand, 108), spd: 1.6 };
  } else {
    const cx = nS > 1 ? W / 2 + (s - (nS - 1) / 2) * geo.usable * 0.2 : W / 2;
    const flat = kind === 'inf' || kind === 'oval' || kind === 'lane' || kind === 'weave' || kind === 'epi';
    const round = kind === 'ring';
    const rx = round ? Math.min(halfBand, geo.usable * 0.4)
      : geo.usable * (kind === 'oval' ? 0.46 : nS > 1 ? 0.27 : 0.4);
    g = { kind, cx, cy, rx, ry: Math.min(halfBand, round ? rx : flat ? halfBand * 0.72 : halfBand),
      spd: kind === 'lane' ? 1.3 : 1 };
  }
  clampOpen(g, geo.openTop, geo.floorY);
  return g;
}
// hold an open pattern's band between the grid's underside and the paddle floor
function clampOpen(g, top, floorY) {
  const band = floorY - top;
  if (g.ry * 2 > band) g.ry = band / 2;
  g.cy = Math.max(top + g.ry, Math.min(floorY - g.ry, g.cy));
}
function assignClassicBrickBehaviors(regionsIn, stage) {
  if (G.mode !== 'classic' || stage === 2) return;
  const primary = BRICK_BEHAVIOR_ORDER[Math.min(BRICK_BEHAVIOR_ORDER.length - 1, regionsIn)];
  const candidates = G.bricks.filter(b => !b.isBoss && !b.subBoss && !b.armored && !b.flight && !b.behavior);
  if (candidates.length < 2) return;
  const shuffled = candidates.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(gameRand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const amount = Math.min(shuffled.length, 2 + (stage === 1 ? 2 : 0) + Math.floor(regionsIn / 4));
  if (primary === 'shift' || primary === 'volatile') {
    const row = shuffled[0].row;
    const rank = candidates.filter(b => b.row === row).slice(0, Math.max(3, amount));
    rank.forEach((b, i) => { b.behavior = primary; b.behaviorPhase = i * 0.65; });
  } else if (primary === 'link') {
    const linked = shuffled.slice(0, Math.max(2, amount - amount % 2));
    linked.forEach((b, i) => { b.behavior = 'link'; b.linkGroup = Math.floor(i / 2); });
  } else {
    shuffled.slice(0, amount).forEach((b, i) => {
      b.behavior = primary;
      b.behaviorPhase = i * 0.8;
      if (primary === 'regen') b.regenT = 3 + gameRand() * 2;
      if (primary === 'reactor') { b.hp += 2; b.maxHp += 2; }
    });
  }
  // Challenge waves combine the region's new rule with one familiar rule.
  if (stage === 1 && regionsIn > 1) {
    const secondary = BRICK_BEHAVIOR_ORDER[Math.max(0, regionsIn - 2)];
    const extra = shuffled.find(b => !b.behavior);
    if (extra) { extra.behavior = secondary; extra.behaviorPhase = 1.2; }
  }
  const info = BRICK_BEHAVIORS[primary];
  setAnnounce(info.icon, info.color, info.name, info.desc, 2.8,
    primary === 'shield' ? 'FOLLOW THE GREEN LINKS TO THE GENERATOR' : 'EVERY MARKED TARGET IS STILL BALL-BREAKABLE');
}

// AFT-011 realm streaming. The current realm kicks its production art now;
// the successor waits until the browser has had a quiet beat. Procedural art
// is already live synchronously, so neither step is a gameplay gate.
let realmArtPrefetchTimer = null;
let realmArtPrefetchRealm = -1;
function warmAetherfallRealm(rIdx2, foreground) {
  const gen = SKIN.gens && SKIN.gens[rIdx2];
  if (!gen) return;
  withAetherArtBundle((foreground ? 'CURRENT · ' : 'NEXT · ') + gen.name, foreground, () => {
    preloadGen(gen);
    warmRevealArt(rIdx2);
  });
}
function flushAetherfallRealmPrefetch() {
  if (realmArtPrefetchRealm < 0) return;
  const r = realmArtPrefetchRealm;
  realmArtPrefetchRealm = -1;
  if (realmArtPrefetchTimer != null) clearTimeout(realmArtPrefetchTimer);
  realmArtPrefetchTimer = null;
  warmAetherfallRealm(r, false);
}
function streamAetherfallRealm(rIdx2) {
  if (SKIN.id !== 'aetherfall') {
    preloadGen(SKIN.gens[rIdx2]);
    preloadGen(SKIN.gens[(rIdx2 + 1) % SKIN.gens.length]);
    warmRevealArt(rIdx2); warmRevealArt((rIdx2 + 1) % SKIN.gens.length);
    return;
  }
  if (realmArtPrefetchTimer != null) clearTimeout(realmArtPrefetchTimer);
  realmArtPrefetchTimer = null;
  trimAetherfallArtCaches(rIdx2);
  warmAetherfallRealm(rIdx2, true);
  realmArtPrefetchRealm = (rIdx2 + 1) % SKIN.gens.length;
  realmArtPrefetchTimer = setTimeout(flushAetherfallRealmPrefetch, 1200);
}
function buildLevel(lvl) {
  CinemaFX.reset();
  resetTechnique();
  if(G.hunt?.level!==lvl) G.hunt=null;
  G.resultsStrip = null; G.quickPick = null; G.qpArm = null; // (pacing: nothing of the last stage's hand outlives it)
  G.bricks = []; G.powerups = []; G.lasers = []; G.missiles = []; G.enemyShots = [];
  resetBladeRing(); // the ring opens every stage whole and uncharged
  G.relics = []; G.relicCount = 0; // a wave never inherits mid-flight relics
  G.fragments = []; G.ghosts = []; G.telegraphs = []; G.columnStrikes = []; G.rings = [];
  G.fx = 0; G.fy = 0; G.swayT = 0;
  G.secret.pendingShard = null; G.secret.vmax = false; G.secret.rewardDraft = false;
  G.secret.deferredChoices = null;
  if (stageIdx(lvl) !== 2) G.gauntlet = null;
  G.finale = null; // AFT-020: the finale director re-arms per wave (Phase 1+)
  // AFT-023: the knockout checkpoint lives EXACTLY as long as its own
  // finale — advancing to any other level (or a non-finale rebuild) drops it
  if (!(stageIdx(lvl) === 2 && G.finaleCkpt && G.finaleCkpt.lvl === lvl)) G.finaleCkpt = null;
  // a rebuilt wave never inherits a reveal or a docked HP lane — a knockout
  // retry was showing the PREVIOUS attempt's boss bar over round one
  G.reveal = null; G.revealDock = null;
  G.resolve = null; G.arenaPlate = null; // AFT-021: a fresh wave never inherits a resolution beat
  G.shieldGrantN = 0; // AFT-021 P7: the shield income budget is per stage
  // AFT-023/024: the resonance income cap is per stage; a knockout retry
  // re-opens it on purpose (the retried wave pays again — the knockout
  // already confiscated the bank).
  G.resStageIn = 0; G.wardOverflowN = 0;
  G.fireBufT = 0; // AFT-023c: a queued tap never crosses a stage boundary as a ghost shot
  // AFT-022 F6: notice hygiene is per stage — the first pickup of a power
  // (per element) and the first reinforcement wave announce; repeats within
  // the stage stay quiet local feedback instead of another banner
  G.powerSeen = {}; G.reinforceAnnounced = false;
  if (stageIdx(lvl) === 0) G.reforgeUsed = false; // AFT-009R P5: one Reforge per realm
  // AFT-021 P7: THE BLASTER HULL PLATE — the turret is the least mobile
  // mode and the only one whose every loss is enemy fire; it opens each
  // stage with one seeded absorb (a start-of-stage SEED, like AEGIS Guard —
  // outside the income budget). Measured: the reference build's mid-realm
  // knockout spirals came one hit at a time.
  // AFT-022: finale plate 2 → 3 — the vent assist redistributes auto-fire's
  // silent windows across the fight (the old overheat lockout bunched them),
  // and the long blaster finales price that exposure in seeded absorbs; the
  // mid-campaign knockout spiral this plate was built for returned without
  // the third charge (measured: L12-S3 416s gameover → cleared).
  const plate = G.mode === 'blaster' ? (stageIdx(lvl) === 2 ? 3 : 1) : 0; // finales are the long exposures
  while (plate > 0 && G.shieldCharges < plate) { G.shieldCharges++; statsShieldGain('guard'); }
  G.gustT = 0; G.timeWarpT = 0; G.timeWarpClock = 0; G.gridRect = null;
  const gen = genFor(lvl), rIdx = regionIdx(lvl), stage = stageIdx(lvl);
  // one ECOLOGY per wave: every squad and rank draws from the same habitat
  const theme = pickWaveTheme(rIdx);
  G.waveThemeObj = theme; // reinforcements arrive as the SECOND BEAT of this ecology
  G.waveTheme = theme.name;
  streamAetherfallRealm(rIdx);
  buildBackground(rIdx);
  const p = preset();
  const cycle = Math.floor((lvl - 1) / (SKIN.gens.length * STAGES)); // full-journey loops
  // 4-5 columns on phones, up to 11 on wide desktops — cards stay readable
  // board size grows with the journey: more columns and rows deeper in, so
  // late regions are denser campaigns rather than just faster ones
  const regionsIn = Math.floor((lvl - 1) / STAGES);
  // columns are READABILITY-driven, NOT region-driven: the board stays legible
  // so the ball is never lost among the cards. The journey adds pressure by
  // trading boxed bricks for free-flyers (see the density budget below), never
  // by piling on more and more columns.
  // BREAKER AT A PHONE (measured 2026-12-11, 412×775 vs 1280×900 — the mode
  // had never been measured there): the shared geometry gave a phone 6
  // columns of 43px cards inside 54px side margins kept "for the march" —
  // but a BREAKER wall never marches. A quarter of the width sat empty, every
  // card was a tinyCard (sprite + frame only), the wall carried ~40% fewer
  // bricks than the desktop one in realms 1–5, and the same bot cleared the
  // same stages two to four times faster. On a tall phone an ordinary
  // BREAKER wall now USES the width (7 columns of larger cards, slim
  // margins) and stands one row deeper (below). Finales, BLASTER and
  // STARFIGHTER keep the shared geometry — their flyers and Sovereigns are
  // laid out against it.
  const classicPhone = G.mode === 'classic' && stage !== 2 && W < 560 && H > W * 1.5;
  const cols = classicPhone ? (W >= 380 ? 7 : 6) : Math.max(6, Math.min(10, Math.floor(W / 122)));
  // wide side margins leave the formation real room to MARCH — the broad
  // Galaxian sweeps need somewhere to sweep to
  const margin = classicPhone ? Math.max(12, W * 0.04) : Math.max(40, W * 0.13);
  const bw = (W - margin * 2) / cols;
  // brick height also scales with VIEWPORT height — short laptop windows must
  // still leave the lower half of the screen as playable space
  const bh = Math.min(80, bw * 0.72, H * 0.07);
  const gapX = Math.max(8, bw * 0.15); // invader-style daylight between columns
  const pitchY = bh + Math.max(9, Math.min(13, bh * 0.3));
  G.brickW = bw; G.brickH = bh;
  const hasBoss = stage === 2;
  // formations normally spawn with real headroom above them for the high-ground
  // serve and making paddle aim matter sooner; the row-safe cap keeps compact
  // viewports from losing a rank to the shift.
  let gridTop = Math.max(110, Math.min(190, Math.round(H * 0.15)));
  if (!hasBoss && regionsIn === 0 && G.mode === 'classic') {
    const openingRows = (stage === 1 ? 4 : 3) + (classicPhone ? 1 : 0);
    const desiredTop = Math.max(gridTop, Math.min(230, Math.round(H * 0.24)));
    const rowSafeTop = Math.floor(H * 0.58 - openingRows * pitchY);
    gridTop = Math.max(gridTop, Math.min(desiredTop, rowSafeTop));
  }
  // ---- BOSS (legendary stage only — the finale of each region) ----
  if (hasBoss) {
    const bossW = Math.min(bw * 1.9, W * 0.4) * bossScale(), bossH = bh * 1.75 * bossScale();
    const bossY = 102 + bossH / 2;
    // real boss-fight durability: three phases need room to breathe
    // (AFT-021 P5: the measured work coefficients live in sovereignHp)
    // AFT-023 SOVEREIGN MERCY: from the THIRD knockout on the SAME finale,
    // the boss pool eases 8% per further defeat (floor −25%) — a weak or
    // scattered build converges instead of bricking on an endurance wall
    // (measured: a spread-policy campaign ground 13+ knockouts on the L24
    // raid without it). Deterministic, scoped to this finale's checkpoint,
    // and gone the moment the finale is cleared or left.
    const finaleKOs = (G.finaleCkpt && G.finaleCkpt.lvl === lvl && G.finaleCkpt.kos) || 0;
    const mercyMul = 1 - Math.min(0.25, Math.max(0, finaleKOs - 2) * 0.08);
    const bossHp = Math.max(9, Math.round(sovereignHp(rIdx, cycle) * mercyMul));
    G.bricks.push({
      bx: W / 2, by: bossY, w: bossW, h: bossH,
      hx: W / 2, hy: bossY, row: -1, col: -1,
      hp: bossHp, maxHp: bossHp, phase: 1,
      poke: { id: gen.boss.id, n: gen.boss.n, t: gen.boss.t },
      isBoss: true, roundRole: 'legendary', phaseCount: G.mode === 'junkie' && gen.gauntlet ? 2 : 3,
      flash: 0, wobble: gameRand() * Math.PI * 2,
      abilityCD: (SKIN.bossAbilities[gen.boss.id]?.cd || 8) * 0.7,
    });
    gridTop = bossY + bossH / 2 + 26;
    // ---- THE GAUNTLET: every region's finale is a three-round title fight.
    // arena while the legendary lies in wait off-stage. ROUND 2 — the
    // LEGENDARY descends (full current fight). ROUND 3 — the MYTHICAL
    // round by round; the controller lives in update.js.
    if (gen.gauntlet) {
      const legend = G.bricks[G.bricks.length - 1];
      legend.dormant = true;
      legend.bx = legend.hx = -2000; // parked off-stage until round 2
      G.gauntlet = { phase: 0, origX: W / 2, legendHp: bossHp, subT: 0, subAbilityCD: 4, entry: null };
      G.sentinelGuardTaught = false; // the guard/opening strip teaches once per wave
      // AFT-020: the finale DIRECTOR arms alongside the gauntlet (the
      // gauntlet remains the round adapter; the director owns format, beat,
      // clocks and mastery so Trial, presentation and the ledger read ONE
      // contract in every realm — and, for non-ladder formats, the rules).
      const fp = finaleProfile(rIdx);
      const fmt = (fp && fp.format) || 'ladder';
      G.finale = {
        // TIME SPIRAL remix: learned campaigns run modestly tighter tells
        // (spiralTellMul ×0.9) — same mechanics, same counter solutions
        spiral: cycle > 0,
        realm: rIdx, format: fmt, profile: fp || null,
        beat: 0, beatKey: (FINALE_FORMATS[fmt] || FINALE_FORMATS.ladder).beats[0], beatT: 0,
        beatClocks: {},
        mastery: { clear: false, countered: false, mastered: false, counters: {} },
      };
      const subs = gen.gauntlet.subs;
      const subHp = Math.max(5, Math.round(bossHp * (subs.length === 1 ? 0.85 : 0.42)));
      for (let i = 0; i < subs.length; i++) {
        const [sid, st2] = subs[i];
        G.bricks.push({
          bx: W / 2, by: 150, hx: W / 2, hy: 150, row: -2, col: i,
          w: Math.min(92, bw * 1.25) * (bossScale() > 1 ? 1.2 : 1), h: Math.min(80, bh * 1.4) * (bossScale() > 1 ? 1.2 : 1),
          hp: subHp, maxHp: subHp, bare: true, subBoss: true, elite: 3,
          roundRole: 'sentinel', phaseCount: 1, phase: 1,
          subIdx: i, subN: subs.length,
          poke: { id: sid, t: st2, n: SKIN.names[sid] },
          flash: 0, wobble: i * 2.1,
        });
        getSprite(sid);
      }
      getSprite(gen.gauntlet.myth[0]);
      // THE FIRST COVENANT (the one ladder, realm 1): the Heralds are ONE
      // mechanism — the TRIUNE WARD. A fallen Herald leaves a permanent
      // GAP: the survivors' guard visibly weakens (×0.55 → ×0.75 → ×0.9),
      // and the Sovereign REMEMBERS — its blink steps record the player's
      // position and echo back as delayed lane strikes; denying two of its
      // focus anchors breaks the memory for a long punish window.
      if (fmt === 'ladder' && rIdx === 0) {
        G.finale.ward = { fallen: 0, anchorsDown: 0 };
        G.finale.memory = [];
      }
      // THE GALE RELAY (format 'relay'): the trio carries ONE storm core.
      // Vows never fall to damage — carrier hits feed the PASS METER
      // (3 passes × 0.14 BE of real work); the other two mark the wind
      // corridor. The round controller's all-dead check stays as the
      // practice-jump fallback, so trials and direct kills still advance.
      // (Flagged HERE, after the sentinel push above put the Vows on board.)
      if (fmt === 'relay') {
        for (const v of G.bricks) if (v.subBoss && !v.dead) v.relayVow = true;
        G.finale.relay = {
          carrier: 0, passes: 0, need: 3,
          passHp: Math.max(3, Math.round(bossHp * 0.14)), dealt: 0,
          carryT: 0, carryDur: 11, cleanPass: true, cleanPasses: 0,
          laneW: Math.max(120, W * 0.15),
        };
        G.finale.meter = { value: 0, max: 3, label: (fp.relay && fp.relay.meterLabel) || 'CORE' };
      }
      // THE SERAPH RAID (format 'raid'): no rounds, no sequential cleanup.
      // The Sovereign never parks — it hangs overhead from the first second
      // behind the crown's shield (×0.25 damage, honest cue) while the
      // captains power its segments; damaging the segment's OWN captain
      // fills the BREAK meter fastest. The mythic begins BOUND in arena
      // vines — freeing it is optional risk/reward. The round controller
      // is bypassed for this format; the director owns progression.
      if (fmt === 'raid') {
        const seraph = G.bricks.find(b => b.isBoss && b.dormant);
        if (seraph) {
          seraph.dormant = false;
          seraph.bx = seraph.hx = W / 2;
          seraph.raidSeraph = true;
          seraph.phaseCount = 1; // progression is the crown, never HP thirds
        }
        for (const v of G.bricks) if (v.subBoss && !v.dead) v.raidCaptain = true;
        const mid = gen.gauntlet.myth;
        const bX = Math.min(W - 70, W * 0.88), bY = Math.max(200, H * 0.36);
        G.bricks.push({
          bx: bX, by: bY, hx: bX, hy: bY, row: -4, col: 0,
          w: Math.min(84, bw * 1.1), h: Math.min(74, bh * 1.3),
          hp: 999, maxHp: 999, bare: true, raidBound: true,
          poke: { id: mid[0], t: mid[1], n: SKIN.names[mid[0]] },
          flash: 0, wobble: 1.3,
        });
        getSprite(mid[0]);
        for (let vi = 0; vi < 2; vi++) {
          const vx3 = bX + (vi ? 30 : -30);
          G.bricks.push({
            bx: vx3, by: bY + 40, hx: vx3, hy: bY + 40, row: -4, col: 1 + vi,
            w: 26, h: 40, hp: 2, maxHp: 2, bare: true, raidVine: true,
            poke: { id: 0, t: 'grass', n: 'BINDING VINE' },
            flash: 0, wobble: vi * 2.1,
          });
        }
        G.finale.raid = {
          seg: 0,
          segments: [
            { state: 'assembling', t: 0, owner: 0, broken: 0 },
            { state: 'waiting', t: 0, owner: 1, broken: 0 },
            { state: 'waiting', t: 0, owner: 2, broken: 0 },
          ],
          segNeed: Math.max(3, Math.round(bossHp * 0.12)),
          assembleDur: 16, window: false, windowT: 0, freed: false, shieldCD: 0,
        };
        G.finale.meter = { value: 0, max: 1, label: (fp.raid && fp.raid.meterLabel) || 'BREAK' };
      }
      // THE FRACTURED HOUR (format 'hourglass'): the Sibyls begin hostile
      // but are AWAKENED through their own openings (three open-window
      // strikes each) into friendly forge clocks; the Regent yields only
      // while a woken clock RINGS and its volleys REPLAY as pale echoes;
      // at its midpoint the mythic INVADES and the two trade hours.
      if (fmt === 'hourglass') {
        for (const v of G.bricks) if (v.subBoss && !v.dead) { v.sibyl = true; v.sibylHits = 0; }
        G.finale.hourglass = {
          awakened: 0, invaded: false, hour: 'forge', hourT: 0, hourEvery: 8,
          replayQ: [], silentCD: 0, outCD: 0,
        };
        G.finale.meter = { value: 0, max: 3, label: fp.beats[0].label || 'SIBYLS' };
      }
      // TRIAL OF THE LIVE GRID (format 'circuit'): the first Paladin the
      // player strikes becomes THE DUEL (0.3 BE); the others stand down as
      // neutral grid terminals. The grid beat's circuits illuminate their
      // whole route first and can be REDIRECTED through the charged
      // terminal. The coda is a ridden Victory Flame, never a fight.
      if (fmt === 'circuit') {
        for (const v of G.bricks) if (v.subBoss && !v.dead) v.paladin = true;
        G.finale.circuit = {
          chosen: null, redirects: 0, relit: 0,
          active: null, armT: 6, grammar: 0, flameT: 0,
        };
        G.finale.meter = { value: 0, max: 1, label: fp.beats[0].label || 'DUEL' };
      }
      // THE FALSE FOUNDATION (format 'hunt'): the solo Serpent sheds four
      // glass cells — TWO real (solid, 3 HP), TWO reflections (dashed,
      // 1 HP, harmless lies). Both real cells broken → the Serpent FLEES
      // unbeaten and the shadow wakes. Deep in that fight the mythic waits
      // IMPRISONED — its facet is the rescue, never a fourth health bar.
      if (fmt === 'hunt') {
        for (const v of G.bricks) if (v.subBoss && !v.dead) {
          v.serpent = true;
          v.hp = v.maxHp = Math.max(4, Math.round(bossHp * 0.3));
        }
        const cellY = Math.max(190, H * 0.3);
        for (let ci = 0; ci < 4; ci++) {
          const real = ci < 2;
          const cx2 = W * (0.2 + 0.2 * ci) + (real ? 0 : 8);
          G.bricks.push({
            bx: cx2, by: cellY + (ci % 2) * 46, hx: cx2, hy: cellY + (ci % 2) * 46,
            row: -6, col: ci, w: 30, h: 42,
            hp: real ? 3 : 1, maxHp: real ? 3 : 1,
            bare: true, barrier: true, glassCell: true, reflection: !real,
            poke: { id: 0, t: 'fairy', n: real ? 'GLASS CELL' : 'REFLECTION' },
            flash: 0, wobble: ci * 1.3,
          });
        }
        G.finale.hunt = {
          realBroken: 0, sectors: 0, sectorHits: 0, freed: false,
          sector: null, sectorCD: 6, prison: false,
        };
        G.finale.meter = { value: 0, max: 2, label: fp.beats[0].label || 'CELLS' };
      }
      // THE ECLIPSE RITE (format 'rite'): each Totem asks a brief NON-HP
      // rite keyed by its slot — a rotating OPENING to strike through, a
      // PULSE to hit on the beat, a growing ROOT to break in time. A
      // completed mark keeps one safe star lit in the climax; killing a
      // Totem the old way resolves its rite markless.
      if (fmt === 'rite') {
        let ri2 = 0;
        for (const v of G.bricks) {
          if (!v.subBoss || v.dead) continue;
          v.totem = true;
          // AFT-021 P5: a totem's WORK is its rite, not a health bar — its
          // fallback-kill hp is pinned OUTSIDE the realm work vector (the
          // classic ball, qualifying ~1 hit in 4 by luck, was chewing three
          // 107-hp totems at ×0.25 trickle: a measured ten-minute stall)
          v.hp = v.maxHp = 22;
          v.riteKind = ['opening', 'pulse', 'root'][ri2 % 3];
          v.riteOrder = ri2;
          v.riteArmed = false;
          v.riteHits = 0;
          v.riteRoot = 0;
          ri2++;
        }
        G.finale.rite = {
          marks: 0, resolved: 0, moon: 'bright', moonT: 0, moonEvery: 7,
          activeRite: 0, armAt: 6, interlude: 17,
          steal: null, stolen: 0, tags: 0, reclaimed: false, gateCD: 3.5, stealCD: 14,
        };
        G.finale.meter = { value: 0, max: 3, label: fp.beats[0].label || 'RITES' };
      }
      // THE FIRST FUSION (format 'chase'): the first Vessel struck opens
      // the ROUTE (a 0.3 BE duel; its Aspect names the road); the other
      // two SEAL — and later dance as the puppeteer's marionettes. The
      // pursuit and the chained climax live in the director.
      if (fmt === 'chase') {
        for (const v of G.bricks) if (v.subBoss && !v.dead) v.vessel = true;
        G.finale.chase = {
          chosen: null, locks: 0, chains: 0, linked: false, exposed: false,
          rush: null, rushCD: 7,
        };
        G.finale.meter = { value: 0, max: 1, label: fp.beats[0].label || 'ROUTE' };
      }
      // SIEGE OF THE DEEP CURRENT (format 'siege'): the Sovereign circles
      // from the opening behind the PRESSURE SEAL (×0.12 damage while any
      // Colossus stands). The three Colossi are order-choice stations at
      // 0.15 BE each; every one broken strengthens ONE property of the
      // final weather. The Sovereign's body leaves a CURRENT TRAIL whose
      // safety alternates once the seal falls.
      if (fmt === 'siege') {
        const sov = G.bricks.find(b => b.isBoss && b.dormant);
        if (sov) {
          sov.dormant = false;
          sov.bx = sov.hx = W / 2;
          sov.siegeSov = true;
        }
        for (const v of G.bricks) {
          if (!v.subBoss || v.dead) continue;
          v.siegeColossus = true;
          v.hp = v.maxHp = Math.max(4, Math.round(bossHp * 0.15)); // stations, not health walls
        }
        G.finale.siege = {
          broken: [], trail: [], trailT: 0, trailR: 24,
          burns: true, flipT: 0, flipEvery: 9, taughtT: 3.5,
          weather: { quicken: 0, widen: 0, arm: 0 }, armT: 0,
          sealCD: 0, hitCD: 0,
        };
        G.finale.meter = { value: 0, max: 3, label: fp.beats[0].label || 'SEAL' };
      }
      // AFT-020 PREPARATION spend: the banked Challenge benefit arrives as a
      // readied defense — a shield if there's room, else a Surge head start.
      // Never over cap, never an extra offer, never a skipped teach.
      if (G.prep && G.prep.realm === rIdx && !G.trial && !G.daily) {
        G.prep = null;
        if (G.shieldCharges < shieldCap()) {
          G.shieldCharges++;
          statsShieldGain('prep');
          setAnnounce('shield', '#a5d6a7', 'PREPARATION', 'YOUR READIED DEFENSE HOLDS — +1 SHIELD', 2.4);
        } else {
          gainMega(0.12, 'prep');
          setAnnounce('mega', '#a5d6a7', 'PREPARATION', lex('SHIELDS FULL — +12% MEGA BANKED'), 2.4);
        }
      }
      setAnnounce('alert', gen.accent, (fp && fp.title) || ('THE ' + gen.name + ' GAUNTLET'),
        ((fp && fp.beats[0].label) || 'ROUND 1 — THE SENTINELS') + ': '
          + subs.map(x => SKIN.names[x[0]].toUpperCase()).join(' · '), 3.6,
        (fp && fp.beats[0].tip)
          ? fp.beats[0].tip
          : (G.mode === 'junkie' ? gauntletEntranceName(SKIN.sentinelEntranceStyles[rIdx]) + ' · ' : '') +
            'THREE ROUNDS — 1 PHASE · 2 PHASES · 3 PHASES', null, false, true, 'boss');
      // AFT-002: the opening reveal — the trio for a ladder/relay, but the
      // raid's and siege's headliner is the SOVEREIGN already in the arena
      if (fmt === 'raid' || fmt === 'siege') {
        const sb = G.bricks.find(b => (b.raidSeraph || b.siegeSov) && !b.dead);
        if (sb) beginBossReveal('legendary', [sb]);
      } else {
        beginBossReveal('sentinels', G.bricks.filter(b => b.subBoss && !b.dead));
      }
    } else G.gauntlet = null;
    // pre-warm the boss's phase-tint silhouettes so the enrage transition
    // never pays a cache-miss hitch mid-fight
    setTimeout(() => {
      getSilhouette(gen.boss.id, '#060a18');
      getSilhouette(gen.boss.id, '#ff5252');
      getSilhouette(gen.boss.id, '#ffffff');
      getSilhouette(gen.boss.id, TYPE_COLORS[gen.boss.t]);
    }, 600);
  }
  // ---- grid ----
  // challenge waves always pull a random formation; arrivals often do too
  // (a mild one), so no two journeys through a region play quite the same
  const form = stage === 1 ? FORMATIONS[Math.floor(gameRand() * FORMATIONS.length)]
    : stage === 0 && gameRand() < 0.45 ? MILD_FORMS[Math.floor(gameRand() * MILD_FORMS.length)]
    : null;
  const maxRows = Math.max(2, Math.floor((H * 0.58 - gridTop) / pitchY));
  // ---- DENSITY BUDGET: keep the board readable so the ball is never lost.
  // wall SHRINKS as the journey shifts toward flyers — always a balance,
  // never a wall AND a swarm at once. Streams (below) are pure flyers that
  // spend part of the flyer budget, arriving already broken out.
  const classic = G.mode === 'classic';
  const streamSquads = !hasBoss && !classic && regionsIn >= 4 ? (regionsIn >= 7 ? 2 : 1) : 0;
  const streamPer = Math.min(8, 4 + Math.floor(regionsIn / 2));
  const flyerBudget = hasBoss || classic ? 0 : Math.min(22, regionsIn === 0 ? 0 : Math.round(4.5 + regionsIn * 1.85));
  const gridFlyerBudget = Math.max(0, flyerBudget - streamSquads * streamPer);
  // boxed bricks: a fuller wall early, thinning region by region — but not so
  // full it squeezes the flyer band below it (flyers need room to not overlap)
  const boxedBudget = Math.max(cols, Math.round(cols * (2.7 - regionsIn * 0.2)));
  // SPACE JUNKIE mode: non-boss waves have NO wall — the whole wave flies
  const junkie = G.mode === 'junkie';
  const rows = hasBoss
    ? Math.min(2 + Math.min(3, Math.floor(regionsIn / 3)), 8, maxRows)
    : junkie ? 0
    // AFT-027: BREAKER's wall GROWS with the journey. The thinning budget
    // below exists to trade boxed bricks for free-flyers — but classic has
    // had no flyers since the calm redesign, so its walls were simply
    // shrinking: realm 6+ fielded 6–12 bricks and cleared in ~20s against
    // ~40s in realm 1 (measured, phone portrait). In the mode where the wall
    // IS the game, depth comes from more wall: 3 rows early → 6 late, +1 on
    // CHALLENGE stages, still capped by the viewport (maxRows keeps the
    // lower field open) — sequential depth, never spongier bricks.
    // (a tall phone's wall is 7 columns wide against the desktop's 10, so it
    // stands one row deeper — the phone is never handed a smaller stage)
    : classic ? Math.max(2, Math.min(3 + Math.min(3, Math.floor(regionsIn / 2)) + (stage === 1 ? 1 : 0) + (classicPhone ? 1 : 0), classicPhone ? 8 : 7, maxRows))
    // challenge waves add a row for pressure — but NOT when two stream squads
    // are already pouring in (regionsIn>=7): the streams supply the density, so
    // the extra boxed row would push a wide-viewport wave over the readability
    // budget (L23 built ~44 entities; the flocks already carry the challenge)
    : Math.max(2, Math.min(Math.round((boxedBudget + gridFlyerBudget) / cols) + (stage === 1 && streamSquads < 2 ? 1 : 0), 6, maxRows));
  for (let r = 0; r < rows; r++) {
    // arrival waves lean on tier 1-2; boss waves field the elites
    const tier = hasBoss ? 3
      : r < Math.ceil(rows / 3) ? Math.min(3, 2 + stage) : r < Math.ceil(rows * 2 / 3) ? 2 : 1;
    const pool = themedPool(gen, tier, theme);
    // the very top row of a non-boss wave is an armored "guardian wall" —
    // multi-hit bricks the ball can rally against (see awardRally)
    const armored = !hasBoss && r === 0 && rows >= 2;
    // space-invaders style: every rank marches as ONE species
    const [id, t] = pool[Math.floor(gameRand() * pool.length)];
    for (let c = 0; c < cols; c++) {
      if (form && form.skip(r, c, rows, cols)) continue;
      // blocks are tougher now that the blaster fires freely — the extra HP
      // keeps waves from melting in seconds (BRICK_HP_MUL is the tuning knob)
      const BRICK_HP_MUL = 1.35;
      // AFT-021 P5: a FINALE's supporting wall rides the same mode work
      // coefficient as its Sovereign — early walled-mode ladders were paced
      // by wall chew (a 200s blaster L3 with only seven hits taken), late
      // ones by the same measured curves
      const finWallMul = hasBoss && G.mode !== 'junkie' ? finaleWorkMode(rIdx) : 1;
      // AFT-027: BREAKER ordinary walls carry their own durability curve
      // (classicWallMul) — the shared formula is nearly flat across the
      // journey while the ball's power is not, so realm 8–9 walls cleared in
      // ~18s. Blaster walls and every finale keep the shared numbers.
      const cMul = classic && !hasBoss ? classicWallMul(regionsIn) : 1;
      let hp = Math.max(1, Math.round(((tier + cycle) * p.brickHp * BRICK_HP_MUL) * finWallMul * cMul) + (regionsIn >= 4 ? 1 : 0) + (regionsIn >= 7 ? 1 : 0));
      if (armored) hp = Math.min(Math.round(9 * Math.max(1, cMul)), Math.max(3, Math.round((3 + Math.floor(rIdx / 2) + cycle * 2) * p.brickHp * cMul)));
      // Wave entrance: each ROW arrives as ONE line — every brick starts
      // directly above its own column (slight alternating diagonal drift per
      // row for life) and the whole rank glides down together, row after
      // row. No per-column stagger — a row that ripples in reads as stutter.
      const entry = {
        t: 0.3 + r * 0.38,
        dur: 1.15,
        sx: margin + c * bw + bw / 2 + (r % 2 ? -36 : 36),
        sy: -60 - r * 30,
      };
      const brick = {
        bx: entry.sx,
        by: entry.sy,
        hx: margin + c * bw + bw / 2,
        hy: gridTop + r * pitchY + bh / 2,
        row: r, col: c, entry,
        w: bw - gapX, h: bh,
        hp, maxHp: hp, armored, elite: !armored && tier >= 2 ? tier : 0,
        poke: { id, t },
        flash: 0, wobble: gameRand() * Math.PI * 2,
      };
      // its appearance rate) > ditto disguise. MISSINGNO. and Ditto are
      // stay aligned) but only the shiny band applies.
      const roll = gameRand();
      const shinyChance = !G.daily && dexRewardActive('shinyCharm') ? 1 / 32 : 1 / 64;
      if (SKIN.id === 'pokemon' && roll < 1 / 220) { brick.poke = { id: -1, t: 'normal' }; brick.hp = brick.maxHp = 1; }
      else if (roll < 1 / 220 + shinyChance) { brick.shiny = true; getSprite(id, true); }
      else if (SKIN.id === 'pokemon' && roll < 1 / 220 + shinyChance + 1 / 45) { brick.isDitto = true; }
      G.bricks.push(brick);
    }
  }
  G.enemyShotCD = 5;
  G.bossShotCD = 4;
  G.maneuver = null; G.maneuverCD = 8;
  G.deathsThisWave = 0;
  G.dangerWarned = false;
  G.heat = 0; G.overheat = 0; G.autoVent = false; G.shieldRegenN = 0;
  statsBeginLevel(lvl); // one balance record per wave ATTEMPT (retries too)
  G.highGroundDone = false; G.waveFirstKill = false; G.elementOrbCD = 9;
  // motionTier drives the boss guard-ring shimmer (mt>=1, regions 3+).
  G.motionTier = Math.min(3, Math.floor(regionsIn / 2) + (stage === 1 ? 1 : 0));
  // ---- FLYERS: the Space Junkie heart of the game. Boxed blocks are
  // aliens riding one of a dozen flight patterns, nose to tail. A few
  // break out starting in world 2; by the last regions nearly the whole
  // wave flies — brick breaker slowly becomes Space Junkie.
  // G.motionStyle only affects a region-1/2 boss's guard sway (the sole place
  // update.js reaches the style branch — non-boss walls are static, and mt>=1
  // bosses use the guard-ring instead). 'serpent' gives those guards a shimmer.
  G.motionStyle = regionsIn >= 1 && gameRand() < 0.5 ? 'serpent' : 'march';
  G.pathSpeed = 0.035 + regionsIn * 0.005; // cycle speed: flowing, never frantic
  // unlocked flight patterns grow region by region. 'square' loops around
  // the bricks; the rest weave/circle in the open space below them.
  // SPACE JUNKIE mode unlocks one region early — variety is that mode's
  // thing, but region 1 stays on the clean, obvious shapes everywhere:
  // complexity ramps gradually and peaks only by the journey's end.
  const unlockR = junkie ? regionsIn + 1 : regionsIn;
  // patterns unlock region by region, ordered so EARLY waves read as clean,
  // obvious formations that hold their shape — riders never cross, so the flock
  // never bumps itself into a blob. The busy self-crossing curves (figure-8s,
  // pretzels, roses, vortices — where riders pass through a shared center)
  // arrive later, once the separation solver's packing is expected chaos.
  const kinds = ['ring', 'oval', 'lane', 'square', 'chevron']; // clean loops, lanes & the V
  if (unlockR >= 2) kinds.push('fountain', 'weave', 'snake', 'arc');
  if (unlockR >= 3) kinds.push('diamond', 'swoop', 'pulsar', 'helix', 'cross', 'carousel');
  if (unlockR >= 4) kinds.push('inf', 'falls', 'zigzag', 'olympic', 'phalanx');
  if (unlockR >= 5) kinds.push('liss', 'star', 'binary', 'spiral');
  if (unlockR >= 6) kinds.push('rose', 'pend', 'epi', 'atom', 'vortex', 'clover', 'butterfly');
  if (G.mode === 'blaster' && !hasBoss && regionsIn >= 1) {
    // how many break out of the wall is set by the density budget (above),
    // never a runaway fraction — the boxed wall keeps a real presence
    const pool2 = G.bricks.filter(b => !b.armored && !b.isBoss);
    for (let i = pool2.length - 1; i > 0; i--) { // shuffle
      const j = Math.floor(gameRand() * (i + 1));
      [pool2[i], pool2[j]] = [pool2[j], pool2[i]];
    }
    const flyers = pool2.slice(0, Math.min(pool2.length, gridFlyerBudget));
    const usable = W - margin * 2;
    // the STATIC grid's rectangle, and the clear band below it the flyers own
    const gridBottom = gridTop + (rows - 1) * pitchY + bh; // bottom of lowest rank
    const geo = {
      usable, margin,
      gridTop, gridBottom, gridCx: W / 2, gridHW: usable / 2,
      gridCy: (gridTop + gridBottom) / 2,
      // clear gap below the wall so a flyer's sprite never grazes the bricks
      openTop: gridBottom + Math.max(34, bh * 0.85),
      floorY: PADDLE_Y() - flyerRoom(lvl),
      // 'square' needs a boxed core left to loop around
      hasCore: G.bricks.length - flyers.length >= 4,
    };
    // the static wall's rectangle — the separation solver shoves any flyer its
    // pushes nudge INTO the wall back out, without disturbing the 'square'
    // pattern that legitimately loops AROUND the wall
    G.gridRect = { top: geo.gridTop, bottom: geo.gridBottom, cx: geo.gridCx, hw: geo.gridHW };
    const pickKind = () => {
      let k = kinds[Math.floor(gameRand() * kinds.length)];
      if (k === 'square' && !geo.hasCore) k = 'oval'; // nothing to loop around
      return k;
    };
    // wall squads AND streams share ONE band, so they must draw DISTINCT slots
    // — otherwise two flocks land on the same center/curve and sit on top of
    // each other. Every squad (wall or stream) gets a unique index into nTotal.
    const wallNS = flyers.length >= 3 ? Math.max(1, Math.min(4, Math.round(flyers.length / 7))) : 0;
    const nTotal = wallNS + streamSquads;
    // ---- WALL SQUADS: flyers break out a whole SQUAD at a time — the
    // flock pops its boxes within a beat of each other and threads onto
    // its OWN pattern (each squad gets a shape, a center, a direction)
    if (wallNS > 0) {
      for (let s = 0; s < wallNS; s++) {
        const members = flyers.filter((_, i) => i % wallNS === s);
        const kind = pickKind();
        const g = flightGeom(kind, geo, s, nTotal);
        members.forEach((b, j) => {
          b.flight = {
            kind, state: 0, // 0 = still boxed in the wall, breaks out later
            launch: 2.2 + s * 2.8 + j * 0.15, // squadmates burst out together
            cx: g.cx, cy: g.cy, rx: g.rx, ry: g.ry, spd: g.spd,
            phase: j / members.length, // nose-to-tail around the curve
            n: members.length, // squad size (phalanx grid layout)
            dir: s % 2 ? -1 : 1,
            strand: j % 2, // for helix / snake / carousel row offsets
          };
        });
      }
    }
    // ---- STREAMS: the ranks the smaller grid gave up arrive ALREADY
    // broken out — a trailing line pours in from off-screen and threads
    // straight into its pattern, one behind the other
    for (let s = 0; s < streamSquads; s++) {
      const si = wallNS + s; // unique band slot, past the wall squads
      // streams fly OPEN patterns only (a 'square' would have to cross the wall
      // to reach its loop) and pour in from the SIDES at open-zone height, so
      // the trailing line never passes through the bricks
      let kind = pickKind();
      if (kind === 'square') kind = 'oval';
      const g = flightGeom(kind, geo, si, nTotal);
      const count = streamPer;
      const tierPool = themedPool(gen, 2, theme);
      const [id, t] = tierPool[Math.floor(gameRand() * tierPool.length)]; // one species — reads as a flock
      const hp = Math.max(1, Math.round((1 + Math.floor(regionsIn / 2)) * p.brickHp * lateWaveMul(regionsIn) * mergeWaveMul(regionsIn) * earlyWaveMul(regionsIn))); // AFT-021 P5
      const edge = gameRand() < 0.5 ? 'left' : 'right';
      for (let j = 0; j < count; j++) {
        const sx = edge === 'left' ? -60 - j * 44 : W + 60 + j * 44;
        const sy = geo.openTop + si * 30 + (j % 3) * 22;
        G.bricks.push({
          bx: sx, by: sy, hx: sx, hy: sy, row: 0, col: j,
          w: bw - gapX, h: bh, hp, maxHp: hp,
          poke: { id, t }, flash: 0, wobble: gameRand() * Math.PI * 2,
          flight: {
            kind, state: 1, t: -(0.4 + j * 0.16), sx, sy, // negative t = holds off-screen, then glides on
            cx: g.cx, cy: g.cy, rx: g.rx, ry: g.ry, spd: g.spd,
            phase: j / count, n: count, dir: si % 2 ? -1 : 1, strand: j % 2,
          },
        });
      }
    }
  }
  // ---- SPACE JUNKIE mode: no wall at all — the whole wave arrives as free
  // flyers, squads pouring in from the edges straight onto their patterns.
  // Boss waves keep their choreography, but the guards ride BARE (no boxes:
  // nothing in this mode is ever a framed brick).
  if (junkie && hasBoss) {
    // SPACE JUNKIE boss encounters do NOT reuse the legacy guard grid: the
    // legendary holds the arena with two mirrored WING ARCS of guards that
    // stay compositionally tethered to it — they compress and reform through
    // teleports, exchange sides in phase 2, and become counter-rotating
    // orbits in the last stand (see the guard controller in update.js).
    G.bricks = G.bricks.filter(b2 => b2.isBoss || b2.subBoss || b2.raidBound || b2.raidVine || b2.glassCell);
    const raidWave = !!(G.finale && G.finale.format === 'raid');
    const nG = raidWave ? 0 : Math.min(12, 10 + (regionsIn >= 5 ? 2 : 0)); // the raid's captains ARE the escort
    const perWing = nG / 2;
    const gw = Math.min(52, Math.max(IS_TOUCH ? 40 : 34, bw * 0.55));
    const gh = Math.min(46, Math.max(IS_TOUCH ? 35 : 30, bh * 0.78));
    const gHp = Math.max(1, Math.round((1.4 + regionsIn * 0.5 + cycle * 2) * p.brickHp));
    // one species per wing — two mirrored flocks, not a species salad
    const gPool = themedPool(gen, regionsIn >= 4 ? 2 : 1, theme);
    const wingSpecies = [gPool[Math.floor(gameRand() * gPool.length)],
      gPool[Math.floor(gameRand() * gPool.length)]];
    for (let i = 0; i < nG; i++) {
      const side = i % 2 ? 1 : -1, idx = Math.floor(i / 2);
      const [gid, gt] = wingSpecies[i % 2];
      const sx0 = W / 2 + side * (W / 2 + 70 + idx * 44);
      G.bricks.push({
        bx: sx0, by: 70 + idx * 26, hx: sx0, hy: 70 + idx * 26, row: 0, col: i,
        w: gw, h: gh, hp: gHp, maxHp: gHp, bare: true,
        guard: { side, sideF: side, targetSide: side, idx, n: perWing },
        dormant: G.gauntlet ? true : undefined, // wings wake WITH the legendary
        poke: { id: gid, t: gt }, flash: 0, wobble: gameRand() * Math.PI * 2,
      });
      getSprite(gid);
    }
    G.encounter = { family: 'bossWings', act: actIdx(lvl) + 1, actBeat: 'climax', t: 0, squads: [], attackSq: -1 };
    G.guardSwapCD = 8;
    if (G.gauntlet) {
      const sentinels = G.bricks.filter(b => b.subBoss && !b.dead);
      G.gauntlet.entry = {
        role: 'sentinel', round: 1, style: SKIN.sentinelEntranceStyles[rIdx],
        t: 0, dur: 2.8, color: gen.accent,
      };
      for (let i = 0; i < sentinels.length; i++) {
        const br = sentinels[i], side = i % 2 ? -1 : 1;
        br.introFromX = side > 0 ? W + 90 + i * 34 : -90 - i * 34;
        br.introFromY = 54 + (i % 3) * 52;
        br.bx = br.hx = br.introFromX;
        br.by = br.hy = br.introFromY;
        br.introAlpha = 0;
      }
    }
  }
  G.reinfBonus = 0;
  if (junkie && !hasBoss && SKIN.buildWave) SKIN.buildWave(lvl, p); // the skin authors its own waves
  else if (junkie && !hasBoss) {
    const usable = W - margin * 2;
    // Space Junkie airspace: the flocks live HIGH. The floor starts around
    // 42% of the screen and only creeps down as the journey hardens — the
    // low band belongs to the ship (and, later, to divers and raids).
    // A TALL PHONE (AFT-029) has far more height than the 42% rule assumed:
    // there the floor starts at 50% — still a full 170px+ clear of the
    // vessel — so the flocks can stand in RANKS instead of being cut down
    // to fit a narrow, shallow band.
    const tallPhone = W < 560 && H > W * 1.5;
    const floorY = Math.max(200, Math.min(PADDLE_Y() - 170,
      H * ((tallPhone ? 0.5 : 0.42) + Math.min(tallPhone ? 0.08 : 0.14, regionsIn * (tallPhone ? 0.012 : 0.02)))));
    const geo = {
      usable, margin, gridCx: W / 2, gridHW: usable / 2,
      gridTop: 0, gridBottom: 0, gridCy: 0, hasCore: false,
      openTop: Math.max(96, Math.round(H * 0.12)),
      floorY,
    };
    // Space Junkie mons: compact but readable — and mostly UNEVOLVED.
    // ELITES — noticeably LARGER, much tougher to shoot down, and in
    // smaller squads, so bringing one down feels like a kill that counts.
    // phones read better with chunkier mons — raise the floor on touch
    // TALL PHONES FILL THE SCREEN (AFT-029): on a portrait phone the flock
    // used to be ~52px sprites in formations barely half the screen wide.
    // There the riders run 18% larger and their formations 20% wider (the
    // rx clamp below keeps every slot on-screen) — same rider COUNT, since
    // the wider span pays for the larger spacing.
    const mw = Math.min(56, Math.max(IS_TOUCH ? 42 : 36, bw * 0.58)) * (tallPhone ? 1.18 : 1);
    const mh = Math.min(50, Math.max(IS_TOUCH ? 37 : 32, bh * 0.82)) * (tallPhone ? 1.18 : 1);
    // ---- AUTHORED CHOREOGRAPHY: this wave is ONE encounter. The region ×
    // stage entry defines every squad's pattern/anchor/phase on one shared
    // clock — squads never roll their own pattern (JUNKIE_CHOREO above).
    const C = JUNKIE_CHOREO[rIdx][stage === 0 ? 'arrival' : 'challenge'];
    const band = geo.floorY - geo.openTop;
    const total = Math.min(26, 9 + regionsIn * 2 + (stage >= 1 ? 1 : 0));
    const sumShare = C.squads.reduce((a2, q) => a2 + (q.share || 1), 0);
    const mirror = gameRand() < 0.5 ? -1 : 1; // authored grammar, mirrored variety
    const resolved = [];
    // geometry is resolved for EVERY squad first (no rand involved) so a
    // squad can see how much open air lies beneath it before it is manned
    const mkG = q => {
      const g = {
        kind: q.kind, kind2: q.kind2 || null,
        cx: W / 2 + (q.cx || 0) * usable * mirror,
        cy: geo.openTop + (q.cy ?? 0.5) * band,
        rx: tallPhone
          ? Math.max(usable * 0.24 * (q.rx || 1), Math.min(usable * 0.34 * (q.rx || 1) * 1.25,
            W / 2 - 22 - mw * 0.62 - W * 0.045 - Math.abs((q.cx || 0) * usable)))
          : usable * 0.34 * (q.rx || 1),
        ry: band * 0.44 * (q.ry || 1),
        // RIGID BODY, LIVING SLOTS: lattice families FREEZE their slots
        // (spd 0 — the anchor, breath and entrance trains do the moving);
        // only explicitly rotary families keep a capped, slow circulation
        // (×1.25, was ×0.7: at 0.7 a ring took ~45s per turn — slower than
        // the body's own patrol, so it read as aimless drift, not a carousel)
        dir: (q.dir || 1) * mirror, spd: C.rotary ? (q.spd || 1) * 1.25 : 0,
        ph: q.ph || 0, role: q.role || 'core',
      };
      // frozen LANES are clean rows: with slots rigid, 'lane''s ry is pure
      // vertical scatter — shrink it so ranks read as ranks and two lane
      // squads can never statically interleave
      if (!C.rotary && q.kind === 'lane') g.ry *= 0.28;
      clampOpen(g, geo.openTop, geo.floorY);
      return g;
    };
    const geoms = C.squads.map(mkG);
    let phoneDeficit = 0;
    // ---- PHONE FEASIBILITY (AFT-029): the nested-ring families were
    // authored for a wide screen. Clamped to a phone's width their rings sat
    // 40px apart for 60px sprites — measured as squads standing up to 58px
    // INSIDE each other on every such wave. On a tall phone a ring under a
    // larger ring that shares its centre is pulled in until a full sprite
    // gap separates them, and a ring left too small to seat three riders
    // is not manned at all (its riders are owed to the reinforcements).
    const isClosedKind = k => k === 'ring' || k === 'oval' || k === 'diamond';
    const phoneMinD = C.squads.map((q, s) => {
      const role = q.role || 'core';
      const tier = role === 'elite' && regionsIn >= 3 ? 3 : (role === 'elite' || (s === C.squads.length - 1 && regionsIn >= 2)) ? 2 : 1;
      return Math.min(mw, mh) * (tier === 3 ? 1.5 : tier === 2 ? 1.25 : 1) * 1.4 * 1.05;
    });
    // (EVERY screen: the same measurement at 1280×900 found the nested
    // families overlapping there too — the suite's overlap test only ever
    // flew level 4, the one family that happens to be clean.)
    {
      const order = geoms.map((_, i) => i).sort((a, b) => geoms[b].rx - geoms[a].rx);
      for (let oi = 0; oi < order.length; oi++) {
        const s = order[oi], g = geoms[s];
        if (!isClosedKind(g.kind)) continue;
        for (let ok = 0; ok < oi; ok++) {
          const o = geoms[order[ok]];
          if (!isClosedKind(o.kind) || o.drop) continue;
          if (Math.abs(o.cx - g.cx) < 12 && Math.abs(o.cy - g.cy) < 12) {
            const gap = (phoneMinD[s] + phoneMinD[order[ok]]) / 2;
            g.rx = Math.min(g.rx, o.rx - gap); g.ry = Math.min(g.ry, o.ry - gap);
          }
        }
        if (Math.min(g.rx, g.ry) < phoneMinD[s] * 0.58) { g.drop = true; g.rx = Math.max(12, g.rx); g.ry = Math.max(12, g.ry); }
      }
    }
    for (let s = 0; s < C.squads.length; s++) {
      const q = C.squads[s];
      const g = geoms[s];
      // tiers ride the ROLE: elites are the evolved, larger, tankier flocks
      const tier = g.role === 'elite' && regionsIn >= 3 ? 3
        : (g.role === 'elite' || (s === C.squads.length - 1 && regionsIn >= 2)) ? 2 : 1;
      const sizeMul = tier === 3 ? 1.5 : tier === 2 ? 1.25 : 1;
      let perS = Math.max(3, Math.round(total * (q.share || 1) / sumShare) - (tier === 3 ? 2 : 0));
      const wantS = perS;
      // spacing guarantee: never pack more riders than the pattern can hold
      // with clear daylight between slots. If the separation solver never
      // engages during hold, a kill leaves an honest Galaga gap — the
      // survivors don't slide into the dead rider's space.
      const minGap = Math.min(mw, mh) * sizeMul * 1.6;
      const closed = g.kind === 'ring' || g.kind === 'oval' || g.kind === 'diamond';
      // morphing families contract — size capacity for their SMALLEST frame
      const shrink = (C.morph === 'bloom' || C.morph === 'eclipse') ? 0.72 : 1;
      const span = (closed ? Math.PI * Math.sqrt(2 * (g.rx * g.rx + g.ry * g.ry))
        : g.rx * 2 * 1.6) * shrink; // open spans: width plus travel slack
      perS = Math.max(3, Math.min(perS, Math.floor(span / minGap)));
      // tall phones seat a ring by its REAL geometry: riders around the
      // minor axis must clear each other by the solver's own distance
      let dropped = false;
      if (closed) {
        if (g.drop) dropped = true;
        else {
          const rMin = Math.min(g.rx, g.ry) * shrink;
          const fit = Math.floor(Math.PI / Math.asin(Math.min(1, phoneMinD[s] / (2 * rMin))));
          perS = Math.min(perS, Math.floor(span / phoneMinD[s]), fit);
          if (perS < 3) dropped = true;
        }
      }
      // ---- RANKS (AFT-029, tall phones): the spacing guarantee above was
      // written for a wide screen. On a 412px phone it cut level 1 from nine
      // riders to five and level 26 from twenty-six to nine (measured:
      // stages ran HALF their intended length, level 2 could end in five
      // seconds) — and its 1.6× "travel slack" still seated neighbours
      // closer than their own sprites, while a tall band of open air sat
      // unused beneath the flock. A lattice squad on a tall phone is instead
      // seated HONESTLY (a row holds only what its real width holds at the
      // solver's own minimum distance) and stands in up to three ranks,
      // slot beneath slot, as far down as the open air allows. Riders that
      // still cannot be seated are owed to the reinforcement flights
      // (G.reinfBonus) — sequential depth, never a crowd.
      let ranks = 1, rankDy = 0, perRow = perS, placed = perS;
      const lattice = !C.rotary && !g.kind2 && (g.kind === 'arc' || g.kind === 'chevron' || g.kind === 'lane');
      if (tallPhone && lattice) {
        const minD = Math.min(mw, mh) * sizeMul * 1.4 * 1.05;
        perRow = Math.max(2, Math.min(wantS, Math.floor(g.rx * 2 / minD)));
        const bottom = g.kind === 'arc' ? g.cy : g.kind === 'chevron' ? g.cy + g.ry * 0.34 : g.cy + g.ry;
        let lim = geo.floorY - mh * sizeMul * 0.6;
        for (let k = 0; k < geoms.length; k++) {
          const o = geoms[k];
          if (k !== s && o.cy > g.cy + 1 && Math.abs(o.cx - g.cx) < o.rx + g.rx + mw) {
            lim = Math.min(lim, o.cy - (o.kind === 'arc' ? o.ry : o.kind === 'lane' ? o.ry : o.ry * 0.7) - mh * 1.25);
          }
        }
        rankDy = minD;
        ranks = Math.max(1, Math.min(3, Math.ceil(wantS / perRow), 1 + Math.floor(Math.max(0, lim - bottom) / rankDy)));
        placed = Math.min(wantS, perRow * ranks);
        perS = perRow;
      }
      if (dropped) placed = 0; else if (closed) placed = perS;
      if (tallPhone || closed) phoneDeficit += Math.max(0, wantS - placed);
      // ENTRANCE TRAIN: a swooping 3-point spline from a top corner, across
      // mid-screen, curving up into the formation's near edge — riders follow
      // nose-to-tail and peel into their slots with a spring settle
      const inSide = Math.sign(g.cx - W / 2) || (s % 2 ? 1 : -1);
      resolved.push({
        ...g, cx0: g.cx, cy0: g.cy, rx0: g.rx, ry0: g.ry,
        e0x: inSide > 0 ? W + 90 : -90, e0y: 54,
        e1x: W / 2 - inSide * W * 0.18, e1y: g.cy + band * 0.3,
        e2x: g.cx - inSide * (g.rx * 0.7 + 30), e2y: g.cy,
        inSide, rowDy: (ranks - 1) * rankDy,
      });
      const pool3 = themedPool(gen, tier, theme); // same ecology, tier by tier
      const [id, t] = pool3[Math.floor(gameRand() * pool3.length)]; // one species per squad
      const hp = Math.max(1, Math.round((1 + (tier - 1) * 1.9 + regionsIn * 0.45 + cycle * 2) * p.brickHp * lateWaveMul(regionsIn) * mergeWaveMul(regionsIn) * earlyWaveMul(regionsIn))); // AFT-021 P5
      const R = resolved[resolved.length - 1];
      // SHELL ARMOR: normal bolts plink off — ONE charged shot cracks it.
      // afterwards elites wear it, so the charge shot never stops mattering.
      const shellFor = j2 => lvl === 2 ? (s === 0 && j2 < 3)
        : regionsIn >= 1 && (tier === 3 || (tier === 2 && actIdx(lvl) >= 1));
      for (let j = 0; j < placed; j++) {
        // phone ranks: a rider stands directly beneath the slot above it; a
        // short last rank is centred; slots are centred on the span (the
        // legacy j/perS spacing is left-heavy and stays for wide screens)
        const rank = tallPhone && lattice ? Math.floor(j / perRow) : 0;
        const inRank = tallPhone && lattice ? Math.min(perRow, placed - rank * perRow) : perS;
        const slot = tallPhone && lattice ? (j % perRow) + (perRow - inRank) / 2 + 0.5 : j;
        const rowDyJ = rank * rankDy;
        // members are IN FORMATION from frame 0 (state 2) — spawned on their
        // actual pattern slot relative to the off-screen ingress anchor; the
        // encounter controller then glides the whole formed body on station
        // riders wait OFF-SCREEN in train order at the spline's mouth
        const sx = R.e0x + R.inSide * (30 + j * 34), sy = R.e0y + (j % 3) * 10;
        G.bricks.push({
          bx: sx, by: sy, hx: sx, hy: sy, row: s, col: j,
          w: mw * sizeMul, h: mh * sizeMul, hp, maxHp: hp,
          shellArmor: shellFor(j) || undefined, elite: tier >= 2 ? tier : 0,
          poke: { id, t }, flash: 0,
          // squad-SYNCED idle phase: random phases make a clean rank shimmer
          wobble: s * 1.3 + j * 0.35,
          flight: {
            kind: g.kind, state: 2, t: 0, sx, sy, sq: s, launch: 0, choreo: true,
            cx: g.cx, cy: g.cy + rowDyJ, rx: g.rx, ry: g.ry, spd: g.spd,
            rowDy: rowDyJ, cell: phoneMinD[s],
            inDelay: s * 0.9 + j * 0.22, inDur: 2.8, entering: true,
            phase: slot / perS + (tallPhone && lattice ? 0 : (g.ph || 0)), n: perS, dir: g.dir, strand: j % 2,
          },
        });
      }
    }
    G.reinfBonus = phoneDeficit;
    G.encounter = {
      family: C.family, act: actIdx(lvl) + 1,
      actBeat: stage === 0 ? 'establish' : 'escalate',
      morph: C.morph || null, rotateAttack: C.rotateAttack || 0, rotary: !!C.rotary, t: 0,
      squads: resolved, mirror,
      attackSq: resolved.findIndex(q => q.role === 'attacker'),
      openTop: geo.openTop, floorY: geo.floorY,
    };
    // ---- SPECTRAL VEIL (Milestone 2): from region 3, up to two spirit-type
    // flyers cycle a shimmer that CHARGED shots phase straight through —
    // basic fire is the answer. The counterweight to armor: charge-spraying
    // a mixed wave now wastes the big shot exactly where armor rewards it.
    if (introOpen('veil', lvl) && !hasBoss) {
      const spirits = G.bricks.filter(b => b.flight && ['ghost', 'psychic', 'fairy', 'dark'].includes(b.poke.t) && !b.shellArmor);
      for (let i = 0; i < Math.min(2, spirits.length); i++) {
        spirits[i].specVeil = { ph: gameRand() * 3.4 };
      }
      if (spirits.length && !G.specVeilTaught) {
        G.specVeilTaught = true;
        setAnnounce('ghost', '#b39ddb', 'SPECTRAL VEIL',
          'SHIMMERING SPIRITS — CHARGE PASSES THROUGH · USE BASIC FIRE', 3.2);
      }
    }
    // between the flocks and your airspace. Normal bolts shatter ON them —
    // only a CHARGED shot cracks the rock. Living cover for the enemy.
    if (introOpen('barriers', lvl)) {
      const nB = Math.min(3, 1 + Math.floor(regionsIn / 3)) + (stage >= 1 ? 1 : 0) - 1;
      const rockId = [74, 75, 76][actIdx(lvl)];
      const by0 = geo.floorY - 26;
      for (let i = 0; i < nB; i++) {
        const bxx = W * (0.25 + (i + 0.5) / Math.max(1, nB) * 0.5);
        G.bricks.push({
          bx: bxx, by: by0 + (i % 2) * 18, hx: bxx, hy: by0 + (i % 2) * 18,
          row: 90, col: i, w: 46, h: 42,
          hp: 3 + Math.floor(regionsIn / 2), maxHp: 3 + Math.floor(regionsIn / 2),
          bare: true, barrier: { vx: (i % 2 ? 1 : -1) * (22 + regionsIn * 2) },
          poke: { id: rockId, t: 'rock' }, flash: 0, wobble: gameRand() * Math.PI * 2,
        });
      }
      getSprite(rockId);
    }
  }
  // late rounds shouldn't melt: reinforcement flights extend each wave,
  // arriving as pure flyers once the first formation falls
  // AFT-023: late STARFIGHTER stages add a third reinforcement wave — more
  // SEQUENTIAL work (the readable duration lever) instead of more
  // simultaneous actors; the ≤26-flyer readability cap is untouched.
  G.reinforce = hasBoss ? 0 : (junkie ? (regionsIn >= 7 ? 4 : regionsIn >= 6 ? 3 : regionsIn >= 3 ? 2 : 1)
    : classic ? 0 : regionsIn >= 2 ? (regionsIn >= 5 ? 2 : 1) : 0);
  // AFT-011 targeted late-stage cleanup: only the final Challenge (L26)
  // receives one extra sequential flight. Five seeds showed a healthy 40.7s
  // median but two 26s collapses; this raises duration without more actors
  // on screen or a global health change.
  if (!hasBoss && junkie && regionsIn === 8 && stage === 1) G.reinforce++;
  // a tall phone that could not seat most of a wave gets one more flight to
  // deliver the riders it is owed (AFT-029)
  if (!hasBoss && junkie && G.reinfBonus > 6) G.reinforce++;
  // PACING STEP 3 (the faster start): the flight game's very first Challenge
  // stage is ONE round. Its second flight used to be hidden behind the
  // ward objective (which ended the stage early); with the objective moved
  // out of the opening by the introduction schedule the flight made level 2
  // the longest ordinary stage of the first two realms (51.7s measured).
  if (!hasBoss && junkie && EARLY_FLIGHT[lvl]) G.reinforce = 1; // exactly one short flight, phone or not
  // PACING STEP 5 — THE LATE ROUNDS: from realm 4 a stage without an
  // objective win-condition is fought in rounds (LATE_ROUNDS). The flights
  // are the same reinforcement flights as ever; the plan only says how many
  // there are and where the empty-field breath falls. A tall phone's owed
  // riders (G.reinfBonus) ride the existing flights — and its one extra
  // flight, when it is owed one, joins round 1.
  G.round = null;
  {
    const plan = !hasBoss && junkie ? lateRoundPlan(lvl) : null;
    const objectiveStage = plan && introOpen('objective', lvl) && encounterObjective(lvl);
    if (plan && !objectiveStage) {
      const owed = G.reinfBonus > 6 ? 1 : 0;
      G.reinforce = plan.reduce((a, b) => a + b, 0) - 1 + owed;
      G.round = { n: 1, plan, left: plan[0] - 1 + owed, breathT: -1, at: [] };
    }
  }
  if (junkie && !hasBoss && SKIN.moreFlights) { // a skin with sparse waves sends more of them
    const m = SKIN.moreFlights(lvl); G.reinforce += m; if (G.round) G.round.left += m;
  }
  // a knockout in round 2+ resumes at the reached round; the marker lives
  // exactly as long as its own stage
  if (!(G.roundCkpt && G.roundCkpt.lvl === lvl && G.round)) G.roundCkpt = null;
  G.stageReinf0 = G.reinforce; // rounds this stage was built with (stageRounds)
  G.marchDir = gameRand() < 0.5 ? -1 : 1;
  // move (bosses keep their guard-ring choreography)
  G.blocksStatic = !hasBoss;
  if (!junkie) G.encounter = null; // the choreography layer is junkie-only
  G.gridCols = cols;
  // Galaga peel-off dives: hinted on early challenge stages, constant later.
  // SPACE JUNKIE keeps region 1 calm — the flocks just fly their patterns;
  // dives (and squad maneuvers) only start once the journey hardens
  // (STARFIGHTER's very first Challenge stage — level 2 — now gets its
  // peel-off dives too: realm 1 was two stages of a formation that only ever
  // drifted, and that is the stretch every new player judges the game by.
  // Level 1 stays the calm tutorial; finales keep their own choreography.)
  G.divers = classic ? false : junkie ? (introOpen('dives', lvl) && (regionsIn >= 1 || stage === 1)) : (regionsIn >= 2 || (regionsIn >= 1 && stage >= 1));
  G.diveCD = 6;
  if (upgN('guard')) {
    const preGuard = G.shieldCharges;
    G.shieldCharges = Math.max(G.shieldCharges, upgN('guard'));
    if (G.shieldCharges > preGuard) { statsShieldGain('guard'); buildPulse('guard'); }
  }
  // ---- wave modifier: guaranteed on challenge stages, never on a region's arrival ----
  // AFT-020: realms with an AUTHORED condition run it on their Challenge
  // stage every time — a realm identity, not a dice roll (same mechanics,
  // this realm's name for them). Unauthored realms keep the random pool.
  // The authored branch still consumes the SAME one gameRand() draw the
  // random branch does, so the wave-build stream stays aligned per stage.
  {
    const authoredKey = SKIN.conditionAuthored && SKIN.conditionAuthored[rIdx];
    if (stage === 1 && lvl >= 2) {
      const roll = gameRand();
      G.modifier = (authoredKey && MODIFIERS.some(m => m.key === authoredKey))
        ? MODIFIERS.find(m => m.key === authoredKey)
        : MODIFIERS[Math.floor(roll * MODIFIERS.length)];
      // INTRODUCTION SCHEDULE: the draw above is always spent; an early
      // flight stage then simply runs without a condition
      if (!introOpen('condition', lvl)) G.modifier = null;
    } else {
      G.modifier = (stage === 0 && lvl > STAGES && gameRand() < 0.25)
        ? MODIFIERS[Math.floor(gameRand() * MODIFIERS.length)] : null;
      if (G.modifier && !introOpen('arrivalCondition', lvl)) G.modifier = null; // (draws already spent)
    }
  }
  // ---- stage presentation ----
  if (hasBoss) {
    // gauntlet finales announce ROUND 1 instead — the legendary's own intro
    // card plays when it actually descends (round 2)
    G.bossIntro = G.gauntlet ? (junkie ? 2.8 : 0) : 1.6;
    SFX.roar();
  } else if (junkie && SKIN.quietStages) {
    SFX.regionIntro();
  } else if (stage === 0) {
    // REGION INTRO (Milestone 1): arriving in a region is a milestone beat —
    // an authored hero card (title + tagline + flavour) with its own sting,
    // not just the stage banner. Acts still announce themselves on top.
    const actTag = regionsIn % 3 === 0 ? 'ACT ' + SKIN.acts[actIdx(lvl)].n + ': ' + SKIN.acts[actIdx(lvl)].name : null;
    const intro = SKIN.regionIntros[regionsIn % SKIN.regionIntros.length];
    setAnnounce(null, gen.accent, gen.name, intro ? intro.tag : 'STAGE 1/3 — ARRIVAL', 3.2,
      [actTag, intro && intro.sub].filter(Boolean).join('  ·  '), null, false, true, 'region');
    SFX.regionIntro();
  } else if (G.modifier) {
    const m = conditionInfo(G.modifier, rIdx); // the realm's own words for it
    setAnnounce(m.icon, m.color, m.name, m.desc, 3.2,
      [gen.name + ' 2/3', form && form.name + ' FORMATION', theme.name].filter(Boolean).join(' · '), null, false, false, 'region');
  } else {
    setAnnounce(null, gen.accent, stageTitle(lvl) || gen.name,
      stageTitle(lvl) ? gen.name + ' · STAGE 2/3 — CHALLENGE' : 'STAGE 2/3 — CHALLENGE', 2.4,
      [form && form.name + ' FORMATION', theme.name].filter(Boolean).join(' · '), null, false, false, 'region');
  }
  // hard readability cap: random form-skips + stream squads can land the
  // walled modes a brick or two over budget — trim boxed filler to the cap
  if (!hasBoss && G.mode !== 'junkie') {
    const filler = G.bricks.filter(b => !b.isBoss && !b.armored && !b.flight && !b.veil);
    while (G.bricks.filter(b => !b.isBoss).length > 40 && filler.length) {
      const i = Math.floor(gameRand() * filler.length);
      G.bricks.splice(G.bricks.indexOf(filler[i]), 1);
      filler.splice(i, 1);
    }
  }
  assignClassicBrickBehaviors(regionsIn, stage);
  // Junkie waves fire as squads float in — EXCEPT a region's arrival wave,
  // which grants a 3.4s grace so the REGION INTRO hero card never covers
  // live fire (the lane-invariant contract) and arrival reads as a beat of
  // calm before the region's pressure starts.
  if (G.mode === 'junkie' && !hasBoss) G.enemyShotCD = stage === 0 ? 3.4 : 0.9;
  // ---- ENCOUNTER DIRECTOR (Milestone 3, junkie non-boss stages). Every
  // stage runs its region's authored beat script (encounterScript, data.js);
  // the director fires beats in order at their triggers and owns a live
  // threat multiplier. Boss stages keep their gauntlet choreography.
  G.director = null;
  G.objective = null;
  // AFT-020: the wardbreak/lanes identities run in EVERY mode — outsmarting
  // the wave is a cross-mode idea. The older families (survive/escort/
  // defend) and the beat director remain STARFIGHTER's.
  if (!hasBoss && G.mode !== 'junkie') {
    const oX = encounterObjective(lvl);
    if (oX && ['wardbreak', 'lanes', 'bells', 'undercard'].includes(oX.type)) {
      G.objective = { ...oX, t: 0, done: false, failed: false, progress: 0 };
    }
  }
  if (G.mode === 'junkie' && !hasBoss) {
    // INTRODUCTION SCHEDULE: a beat type that has not been introduced yet is
    // left out of the script (an afterPrev beat then keys off the beat before it)
    const beats = encounterScript(lvl).filter(b => introOpen(b.type, lvl)).map(b => ({ ...b, fired: false }));
    G.director = { beats, baseline: G.bricks.filter(b => !b.dead && !b.barrier).length,
      t: 0, lastFireT: 0, threatMul: 1, threatT: 0 };
    // a live in-wave OBJECTIVE that changes how the stage is cleared
    const o = introOpen('objective', lvl) ? encounterObjective(lvl) : null;
    if (o) {
      G.objective = { ...o, t: 0, done: false, failed: false, progress: 0, spawnT: 4 };
      // PROTECT families (escort/defend) carry a FRIENDLY mon — a G.bricks
      // entry that lives OUTSIDE every hostile system (crosser-parity plus
      // player-fire pass-through + enemy-fire vulnerability). It never flies a
      // formation, never fires, and never enters the solver/overlap invariants.
      if (o.species) {
        const cross = o.path === 'cross';
        const startY = cross ? H * 0.9 : H * 0.38;
        const fr = {
          bx: W / 2, by: startY, hx: W / 2, hy: startY, row: 0, col: 0,
          w: 42, h: 38, hp: 999, maxHp: 999,
          // ally ring; friendlies never shoot so type is cosmetic only.
          poke: { id: o.species, t: o.speciesT || 'normal', n: SKIN.names[o.species] },
          flash: 0, wobble: gameRand() * Math.PI * 2,
          bare: true, friendly: true, fhp: 3, fpath: o.path,
          f0y: startY, fexitY: H * 0.08, fbx0: W / 2,
        };
        getSprite(o.species);
        G.bricks.push(fr);
        G.objective.friendly = fr;
      }
    }
  }
  // ---- STARFIGHTER FIRST-FLIGHT COACH: five one-line steps taught during
  // Each step advances on the ACTION it teaches (progression in update.js,
  // pill in render.js), and the whole coach runs ONCE per install — a finished
  // course sets 'pkbrk-jcoach' and never returns. Knockout retries re-arm it
  // harmlessly (same wave, same steps).
  if (G.mode === 'junkie' && lvl === 1 && !G.trial && !G.daily && !loadStore(storeKey('jcoach'), 0)) {
    G.jCoach = { step: 1, doneT: 0, moved: 0, lastX: null, lastY: null };
  }
  if (G.mode === 'junkie' && lvl === 2 && introOpen('armor', lvl)) {
    setAnnounce('shield', '#4dd0e1', 'SHELL ARMOR!',
      'NORMAL BOLTS BOUNCE OFF THE ARMORED ONES', 3.6,
      IS_TOUCH ? 'HOLD THE FIRE PAD TO CHARGE A SHOT'
        : 'HOLD RIGHT-CLICK OR SHIFT TO CHARGE A SHOT');
  }
  // ---- starter evolution: the partner grows with the journey ----
  const sm = SKIN.starterMon[G.starter];
  if (sm) {
    const sLvl = starterStage(lvl, G.starter);
    if (sLvl > G.starterLvl) {
      const priorLvl = G.starterLvl;
      applyStarterTierUpgrade(priorLvl, sLvl);
      G.starterLvl = sLvl;
      G.justEvolved = true; // outranks the stage banner this wave
      getSprite(sm.ids[sLvl - 1]);
      SFX.mega();
      const sameForm = sm.ids[priorLvl - 1] === sm.ids[sLvl - 1];
      setAnnounce(G.starter, TYPE_COLORS[G.starter], sameForm
        ? sm.names[sLvl - 1] + ' UNLEASHED ' + sm.ability + ' ' + romanTier(sLvl) + '!'
        : sm.names[priorLvl - 1] + ' ' + skinEvolveVerb(G.starter) + ' ' + sm.names[sLvl - 1] + '!',
      sm.ability + ' ' + romanTier(sLvl) + ' — ' + sm.tiers[sLvl - 1], 3.4);
    }
  }
  if (junkie && pilotInfo().id > 0) getSprite(pilotInfo().id); // the pilot rig needs its sprite ready
  // per-wave web state: the reactor re-arms, lingering wells + rains clear,
  // the guardian and chorus get their one proc back, the squadron stands down
  G.reactorUsed = false; G.vortexes = []; G.meteorRain = null;
  G.guardPulsedWave = false; G.chorusUsed = false; G.squadT = 0; G.lanceT = 0;
  // AFT-020: non-attrition objectives mark their targets HERE, once the
  // full population exists (the junkie flyer block adds its flock late).
  // Ward sources are the flock's ANCHORS: spread deterministically across
  // the formation, capped at 1.25× their own HP (the plan's anchor ceiling).
  if (G.objective && !G.objective.marked) {
    const O = G.objective;
    O.marked = true;
    const pool = G.bricks.filter(b => !b.dead && !b.barrier && !b.crosser && !b.friendly
      && !b.isBoss && !b.subBoss);
    if (O.type === 'wardbreak' && pool.length) {
      const sorted = pool.slice().sort((a, b) => a.bx - b.bx || a.by - b.by);
      const picks = [];
      for (const idx of [0, Math.floor(sorted.length / 2), sorted.length - 1]) {
        const b = sorted[Math.max(0, Math.min(sorted.length - 1, idx))];
        if (b && !picks.includes(b)) picks.push(b);
      }
      for (const b of picks) {
        b.wardSrc = true; b.role = 'anchor';
        const bump = Math.max(b.hp, Math.round(b.maxHp * 1.25));
        b.hp = b.maxHp = bump;
      }
      O.total = picks.length; O.left = picks.length;
    }
    if (O.type === 'lanes') {
      O.laneX = W / 2; O.laneW = Math.max(130, W * 0.17);
      O.laneT = 0; O.laneSlot = 1; O.hits = 0;
    }
    if (O.type === 'bells') {
      O.rung = 0; O.dwellT = 0;
      O.zoneW = Math.max(110, W * 0.15);
      O.zones = [W * 0.25, W * 0.5, W * 0.75];
    }
    if (O.type === 'undercard') { O.crowd = 0; }
  }
  // AFT-008: stamp the wave's WORK reference on the ledger record — total
  // live enemy HP at build, plus the region's Sovereign HP as the
  // Boss-Equivalent unit (same formula as the finale boss above). Stamped
  // here, at the END of buildLevel, because the junkie flyer block adds its
  // population after statsBeginLevel ran.
  {
    const L = statsCur();
    if (L) {
      let work = 0;
      for (const b of G.bricks) {
        if (b.dead || b.barrier || b.crosser || b.friendly) continue;
        // unkillable-prop convention — presence, not work. Boss-class
        // actors are EXEMPT: late Sovereign pools legitimately exceed 900
        // now (AFT-021 P5 work coefficients) and are absolutely real work.
        if ((b.hp || 0) >= 900 && !b.isBoss && !b.subBoss && !b.mythic && !b.secretBoss) continue;
        work += Math.max(0, b.hp || 0);
      }
      L.workHp = work;
      L.beUnit = sovereignHp(rIdx, cycle); // AFT-021 P5: BE rides the same coefficients — a finale stays ≈3 BE
    }
  }
  // arriving at a region's doorstep checkpoints the run (post-draft state —
  // buildLevel runs after every pick, and after knockout tree burns too).
  // Level 1 is stage 0 too, but migrateCheckpoint rejects lvl<4 BY DESIGN —
  // saving there wrote a checkpoint the game itself refused to read
  applyHunt();
  if (!G.trial && !G.restoring && stage === 0 && lvl >= 4) saveCheckpoint();
}

// a fresh attack flight arrives after the main formation falls — pure
// flyers, swooping in and going straight into a pattern (late-game only)
function spawnReinforcement(roundRider) {
  if (G.mode === 'junkie' && SKIN.spawnFlight) return SKIN.spawnFlight(roundRider);
  const lvl = G.level, rIdx = regionIdx(lvl), regionsIn = Math.floor((lvl - 1) / STAGES);
  const gen = genFor(lvl);
  const p = preset();
  const junkie = G.mode === 'junkie';
  // SPACE JUNKIE reinforcements are the SECOND BEAT of the same encounter:
  // same ecology, same motion family, a harder variation — never a new
  // random mini-wave that resets the wave's visual language mid-fight
  const theme = (junkie && G.waveThemeObj) ? G.waveThemeObj : pickWaveTheme(regionIdx(lvl));
  // AFT-023: late STARFIGHTER reinforcement beats run larger — sequential
  // depth is the duration lever that never crowds the screen (each beat
  // still enters as one flock; the ≤26 simultaneous cap is untouched)
  // (early junkie packs +3: r0-r1 flyer HP is 2-3 and integer rounding
  // swallows HP multipliers there — population is the honest floor lever;
  // J05 measured 17.2s under the 19s trivialization floor)
  // riders a tall phone's narrow formations could not seat ride in with the
  // reinforcements instead (AFT-029 — set by the squad builder, 0 elsewhere)
  let nBonus = 0;
  let nBase = Math.min(junkie && regionsIn >= 5 ? 20 : 16,
    8 + regionsIn + (junkie && regionsIn >= 5 ? 3 : 0) + (junkie && regionsIn <= 1 ? 3 : 0)
      // (+1 on the realm-2 Challenge: an orderly rank falls a little faster
      // than the old jostling pack did, and J05 slipped 0.1s under its floor)
      + (junkie && regionsIn === 1 && stageIdx(lvl) === 1 ? 1 : 0));
  const early = junkie ? EARLY_FLIGHT[lvl] : null;
  if (early) nBase = early.n; // pacing step 3: a short second flight
  if (junkie && G.reinfBonus > 0) {
    nBonus = Math.min(G.reinfBonus, Math.max(0, 20 - nBase));
    G.reinfBonus -= nBonus;
  }
  const n = nBase + nBonus;
  const usable = W * 0.76;
  const kinds = ['ring', 'lane', 'chevron', 'arc', 'cross', 'carousel', 'swoop', 'diamond', 'helix', 'spiral', 'inf', 'liss', 'epi', 'rose', 'star', 'binary', 'vortex', 'zigzag', 'fountain', 'clover', 'butterfly'];
  const kind = (junkie && G.encounter && G.encounter.squads.length)
    ? G.encounter.squads[0].kind
    : kinds[Math.floor(gameRand() * Math.max(2, Math.min(kinds.length, 1 + regionsIn)))];
  const wrap = kind === 'swoop' || kind === 'helix' || kind === 'snake';
  const bw = G.brickW || 80, bh = G.brickH || 56;
  // keep reinforcement patterns in the same breathing-room airspace —
  // in SPACE JUNKIE they arrive as a small, tight, HIGH knot like the rest
  const ry = junkie ? Math.max(56, H * 0.09) : Math.max(80, H * 0.14);
  const floorY = PADDLE_Y() - flyerRoom(lvl);
  const cy0 = junkie
    ? Math.max(84 + ry, Math.min(H * 0.38, floorY - ry))
    : Math.max(84 + ry, Math.min(floorY - ry, 150 + Math.max(70, bh * 3)));
  const rw = junkie ? Math.min(56, Math.max(36, bw * 0.58)) : bw - Math.max(8, bw * 0.15);
  const rh = junkie ? Math.min(50, Math.max(32, bh * 0.82)) : bh;
  // ---- THE RANK: reinforcements arrive as ONE rigid, staggered lattice.
  // They used to be dealt onto a single copy of the wave's pattern sized for
  // five riders (rx ≈ 70px for up to twenty): the slots were physically
  // impossible, so the separation solver shoved the pack around every frame
  // and the flight stumbled about as a jostling blob — the "drunk" second
  // beat of every stage. Now every rider owns a slot the solver has no
  // quarrel with (spacing = its own minimum distance + 6% daylight), and the
  // block moves as one body on a single settle-at-the-ends glide ('rank',
  // flightPos). Same riders, same HP, same density — just in formation.
  const sizeTop = junkie ? 1.5 : 1;
  const sw = rw * sizeTop, sh = rh * sizeTop;
  const slotGap = Math.min(sw, sh) * 1.4 * 1.06;
  const travel = Math.min(34, W * 0.07);
  const colsFit = Math.max(2, Math.floor((W - 36 - sw - travel * 2) / slotGap) + 1);
  const rankCols = Math.max(2, Math.min(colsFit, Math.ceil(Math.sqrt(n * 1.7))));
  const rankSlots = []; // hex stagger: rows alternate rankCols / rankCols−1
  for (let r = 0, left = n; left > 0; r++) {
    const inRow = Math.min(left, r % 2 ? Math.max(1, rankCols - 1) : rankCols);
    for (let c = 0; c < inRow; c++) rankSlots.push({ r, gx: (c - (inRow - 1) / 2) * slotGap });
    left -= inRow;
  }
  const rankRows = rankSlots[rankSlots.length - 1].r + 1;
  const yTop = 84 + sh / 2 + 10, yBot = floorY - sh / 2 - 10;
  const rowGap = rankRows > 1 ? Math.min(slotGap * 0.87, Math.max(slotGap * 0.6, (yBot - yTop) / (rankRows - 1))) : 0;
  const blockH = (rankRows - 1) * rowGap;
  let rankCy = Math.max(yTop + blockH / 2, Math.min(yBot - blockH / 2, cy0));
  // ---- FREE AIR: a rank that arrives while other flyers still fly (a
  // SURVIVE wave tops itself up every few seconds; a phone's first flock may
  // still be alive) takes the open air above or below them — never their
  // airspace. Before this every top-up rank landed on the SAME slots as the
  // one before it, squarely on its survivors. If only part of the block
  // fits, only those ranks arrive; if nothing fits, this flight is skipped
  // (the caller simply tries again later).
  let rankKeep = rankSlots.length, rankBlockH = blockH;
  {
    let minY = Infinity, maxY = -Infinity;
    for (const b of G.bricks) {
      if (b.dead || !b.flight || b.crosser) continue;
      const F = b.flight;
      const c = F.kind === 'rank' ? F.cy + (F.gy || 0) : F.cy, e = b.h / 2 + (F.kind === 'rank' ? Math.abs(F.ry) : F.ry);
      minY = Math.min(minY, c - e); maxY = Math.max(maxY, c + e);
    }
    if (maxY > -Infinity) {
      const pad = sh * 0.62;
      const rowsIn = gap => gap < 0 ? 0 : rowGap > 0 ? 1 + Math.floor(gap / rowGap) : 1;
      const rowsBelow = rowsIn(yBot - (maxY + pad)), rowsAbove = rowsIn((minY - pad) - yTop);
      const rowsFit = Math.min(rankRows, Math.max(rowsBelow, rowsAbove));
      if (rowsFit <= 0) return;
      rankKeep = rankSlots.filter(q2 => q2.r < rowsFit).length;
      rankBlockH = (rowsFit - 1) * rowGap;
      rankCy = rowsBelow >= rowsAbove ? maxY + pad + rankBlockH / 2 : minY - pad - rankBlockH / 2;
    }
  }
  const rankSpd = 1 / (7.5 * Math.max(0.01, G.pathSpeed)); // one full patrol every 7.5s
  for (let i = 0; i < rankKeep; i++) {
    const rTier = early ? 1 : i % 3 === 0 ? 3 : 2;
    const pool = themedPool(gen, rTier, theme);
    const [id, t] = pool[Math.floor(gameRand() * pool.length)];
    // reinforcements are all EVOLVED — bigger and tankier in junkie mode
    const rMul = early ? 1 : junkie ? (rTier === 3 ? 1.5 : 1.25) : 1;
    const hp = early ? Math.max(1, Math.round(early.hp * p.brickHp))
      : Math.max(2, Math.round((2 + Math.floor(regionsIn / 2)) * p.brickHp * (junkie ? (rTier === 3 ? 1.7 : 1.25) : 1) * lateWaveMul(regionsIn)));
    G.bricks.push({
      bx: i % 2 ? -70 : W + 70, by: -50 - (i % 5) * 24,
      hx: W / 2, hy: rankCy, row: 0, col: i,
      w: rw * rMul, h: rh * rMul,
      hp, maxHp: hp,
      poke: { id, t },
      reinf: true, // AFT-008: renewable-population tag — kills of these are ledgered separately
      rnd: roundRider ? 1 : 0, // pacing step 5: a rider of an authored ROUND flight (finite — pays resonance)
      flash: 0, wobble: gameRand() * Math.PI * 2,
      entry: { t: 0.2 + i * 0.14, dur: 0.9, sx: i % 2 ? -70 : W + 70, sy: -50 - (i % 5) * 24 },
      flight: {
        kind: 'rank', family: kind, state: 2, launch: 0, sq: 99,
        cx: W / 2, cy: rankCy, rx: travel, ry: 7,
        gx: rankSlots[i].gx, gy: rankSlots[i].r * rowGap - rankBlockH / 2,
        spd: rankSpd, phase: 0, n, dir: 1, strand: i % 2,
      },
    });
  }
  G.fy = 0; G.fx = 0;
  SFX.roar();
  // AFT-022 F6: the first reinforcement wave of a stage explains itself;
  // later waves in the same stage get a compact call-out, not another banner
  if (roundRider === 'open') {
    // a round's FIRST flight is named by the round cue (announceRound) —
    // never a second banner on top of it
  } else if (!G.reinforceAnnounced && introOpen('reinforceCard', lvl)) {
    G.reinforceAnnounced = true;
    setAnnounce('swift', gen.accent, 'REINFORCEMENTS!', 'A FRESH FLIGHT SWOOPS IN — FINISH THEM', 2.6);
  } else {
    addFloater(W / 2, 140, 'REINFORCEMENTS!', gen.accent, 14);
  }
}

function resetRun(startLevel = 1, trial = false, opts = {}) {
  if (typeof resetTreeCamera === 'function') resetTreeCamera();
  setRunSeed(opts.seed == null ? null : opts.seed);
  const p = preset();
  // AFT-022: a NEW RUN homes the player to the fresh-boot pose. The serve
  // ball is built at the paddle's position, so without this a seeded launch
  // made mid-session (a daily, a trial, the baseline harness) served from
  // wherever the LAST run parked the paddle — same seed, different run.
  // Same defect class as the documented G.splashCD stream leak: run-entry
  // state must not depend on what the page did before. Stage-to-stage
  // buildLevel keeps the paddle where the player left it ON PURPOSE; only
  // the run boundary homes.
  G.paddle.x = W / 2; G.paddle.speed = 0; G.shipYv = PADDLE_Y();
  // AFT-009R P2: a new journey starts its attunement arc from zero
  G.attune = { level: 0, res: 0, need: attuneNeed(1), pending: 0, presented: 0 };
  G.forge = null;
  G.focus = 2; G.reforgeUsed = false; // AFT-009R P5: two Focus Charges to start
  G.score = 0; G.scoreShown = 0; G.comboPop = 0; G.comboTierT = 0; G.lives = p.lives; G.livesMax = p.lives; G.level = startLevel; G.combo = 0;
  G.shotsFired = 0; G.playT = 0;
  G.maxCombo = 0; G.caughtRun = 0; G.dropHint = 0; G.healthDropPity = 0; G.megaCalloutDone = false; G.megaWasReady = false;
  G.rallyHintDone = false; G.bestRally = 0; G.barrierHintDone = false; G.coachStep = 0; G.jCoach = null;
  G.adapt = 1; G.mega = 0; G.megaT = 0; G.ballElement = null;
  G.fx_fire = G.fx_laser = G.fx_wide = G.fx_slow = G.fx_magnet = G.fx_score = G.fx_draco = null;
  G.shieldCharges = 0; G.shieldFlash = 0; G.surgeFlash = 0; G.hurtHud = 0; G.announce = null; G.announceQueue = []; G.combatNotice = null;
  G.reveal = null; G.revealDock = null; G.voyage = null;
  G.resolve = null; G.arenaPlate = null;
  G.upg = {}; G.path = {}; G.catchBonus = 0; G.upgradeChoices = null;
  G.calibReturns = 0; G.calibShots = 0; G.lensKills = 0; G.vortexes = [];
  G.salvageCount = 0; G.salvageStored = 0; G.rescueN = 0; G.reactiveCD = 0; G.reactorUsed = false;
  G.guardCharge = 0; G.guardPulsedWave = false; G.wingCD = 0; G.ascendT = 0; G.meteorRain = null;
  G.matrixCharge = 0; G.prismN = 0; G.prismReady = false;
  G.novaStage = 0; G.novaN = 0; G.novaT = 0;
  G.wallSeg = 0; G.wallCD = 0; G.cataCD = 0; G.lanceT = 0; G.cometSeeds = 0;
  G.facets = []; G.lastFacetVolley = -1; G.wallVolleyId = -1; G.wallVolleyCount = 0;
  G.chorusTypes = []; G.chorusUsed = false;
  G.syncMeter = 0; G.squadT = 0; G.squadCD = 0; G.railPressure = 0;
  // AFT-007: the relic loop is run state; lane parity is SIM-relevant (it
  // decides which bricks a pass can strike), so it resets like a seed timer
  G.relics = []; G.relicCount = 0; G.relicBank = 0; G.relicLane = 1;
  // mastery medals carry the old catch-score identity — cached so scoreMult
  // stays cheap; refreshed whenever a new medal lands (saveMedal)
  G.medalScoreBonus = Math.min(0.30, 0.01 * medalCount());
  G.celT = false; G.celS = false; G.celE = false; G.celCD = 0; G.regenLockT = 0;
  G.webSeen = {}; G.lastOfferKeys = [];
  G.procSeen = {}; // LIGHT CUES: which upgrade procs have named themselves this run
  G.effTaught = {}; // which matchup notices have taught this realm (effTeach)
  G.tip = null; G.tipQueue = []; // the Field Guide's open page + queued lessons (presentation)
  G.tipClock = 0; G.tipLastAt = null; G.tipLevel = null; G.tipCount = 0; // its pacing (tipSlotOpen)
  G.lastDraftForm = 1; // re-baselined below once starterLvl is known
  G.secret = freshSecretState();
  G.bonusPicks = 0;
  G.resStageIn = 0;
  // a fresh run never inherits the previous one's kill slow-mo or hit-stop —
  // lingering dramaticT slowed the first ~0.9s of a new run at ×0.3
  G.dramaticT = 0; G.freeze = 0;
  G.secretUpg = { heart: false, lens: false, echo: false }; G.secretHit = 0;
  G.heat = 0; G.overheat = 0; G.autoVent = false; G.shieldRegenT = 10;
  G.charge = 0; G.chargeCD = 0; G.chargeFullT = 0;
  G.mode = SETTINGS.mode; // classic (ball) vs blaster (ball-less shooter)
  G.shipYv = PADDLE_Y(); G.maneuver = null; G.maneuverCD = 8;
  // A seeded run must be reproducible no matter what ran before it in
  // this page. splashCD is a free-running timer that consumes gameRand()
  // when it fires, so leaving it mid-cycle made a run's RNG stream depend
  // on RUN HISTORY — the AFT-018 sim-identity check went flaky because of
  // it. Reset every free-running rand-consuming timer here.
  G.splashCD = 8;
  // …and the rest of the free-running clock family (found by the AFT-008
  // baseline's per-frame determinism bisect): G.time feeds boss volley
  // geometry (rot = G.time * 0.7), and the fire/invuln cooldowns carry the
  // previous run's tail into a new launch's first frames. Same seed →
  // identical STREAM means every one of these starts fresh.
  G.time = 0;
  G.laserCD = 0; G.blasterCD = 0; G.missileCD = 0; G.invuln = 0; G.seCD = 0;
  G.enemyShotCD = 6; G.bossShotCD = 4;
  G.lastChargeT = null; // G.time reset makes stale charge stamps read as fresh
  G.aegisRetalN = 0; G.afterglowT = 0; // AFT-021 P6: retaliation rhythm + afterglow start fresh
  G.chargeCur = null; G.chargeLog = null; // P4 telemetry never crosses runs
  G.stacks = freshStacks(); G.attackAnim = 0; G.upgradeFx = null; G.prove = null; buildFxReset();
  // starter partner locks in at run start; its ability tier matches how far
  // into the journey this run begins
  G.starter = SKIN.starterMon[SETTINGS.starter] ? SETTINGS.starter : null;
  G.starterLvl = starterStage(startLevel, G.starter);
  G.lastDraftForm = webForm(); // a deep start is not a "fresh evolution"
  G.torrentCount = 0; G.starterHits = 0; G.starterKOs = 0; G.starterChillT = 0;
  G.emberN = 0; G.emberFloatT = 0; // AFT-023: fire-vessel shooter kindle counters
  G.fireBufT = 0; // AFT-023c: no tap buffer crosses a run boundary
  G.dividendBonus = 0; G.recoveryDraft = null; G.recoverN = 0; G.recoverStageLvl = 0; // AFT-024 draft state
  G.quickPick = null; G.qpTaken = {}; G.qpArm = null; G.qpFirst = false; G.resultsStrip = null; paceReset(); // the quick pick + merged early results (pacing steps 3-4)
  G.justEvolved = false; G.ceremony = null;
  G.encounter = null; G.waveThemeObj = null; G.ending = null; G.guardSwapCD = 8;
  G.blasterTutDone = false; G.rescueCD = 0; G.veilHintCD = 0;
  G.chargedEver = false; G.chargeHintCD = 0; G.gauntlet = null; G.cheated = false;
  G.finale = null; G.prep = null; // AFT-020 director + preparation state
  G.finaleCkpt = null; G.finaleResume = false; // AFT-023 knockout checkpoint
  G.round = null; G.roundCkpt = null; G.roundCue = null; // pacing step 5: the late rounds
  G.specVeilTaught = false; // re-teach the veil once per journey
  G.daily = !!opts.daily; G.runSeed = opts.seed || null; G.runStartLevel = startLevel;
  // INTRODUCTION SCHEDULE: the secret Rift (shards, courier, RIFT KEY) is a
  // second-visit discovery in the flight game — a brand-new player's first
  // realm is not also a three-piece scavenger hunt. Fixed here for the whole
  // run (the codex fills during play), open under the headless suite.
  G.riftOpen = !(typeof pilotFreshSession === 'function' && pilotFreshSession())
    || (typeof window !== 'undefined' && !!window.__SUITE);
  // BOSS RUSH: ONE object owns the run's clock, splits and penalties. It is
  // pure bookkeeping (never touches gameRand), so a null rush leaves every
  // seeded stream bit-identical.
  G.rush = opts.rush ? { idx: 0, t: 0, splits: [], kos: 0, penalty: 0, done: false,
    armory: 0, armoryN: 0, splitT0: 0, splitKo0: 0, mode: SETTINGS.mode, preset: SETTINGS.preset,
    seed: opts.seed == null ? null : opts.seed, summary: null } : null;
  G.runStats = { bricksBroken: 0, bossesDefeated: 0, itemsCaught: 0, damageTaken: 0,
    knockouts: 0, levels: [], cur: null };
  G.runSummary = null; G.lastDamageCause = 'MISSED BALL'; G.shareToast = 0; G.uiTouchPulse = null;
  G.trial = trial;
  // Region resumes and trial jumps cannot repeatedly farm the start package.
  if (!trial && !G.daily && startLevel === 1) {
    if (dexRewardActive('fieldKit')) G.shieldCharges = 1;
    if (dexRewardActive('megaSpark')) G.mega = 0.25;
    if (dexRewardActive('veteran')) { G.lives++; G.livesMax++; }
  }
  // Partner opening bonuses apply after research rewards so both packages
  // stack predictably. Rock raises maximum HP; Steel begins shielded; Dragon
  const bonusHp = starterMod('bonusHp', 0);
  if (bonusHp) { G.lives += bonusHp; G.livesMax += bonusHp; }
  G.shieldCharges = Math.min(shieldCap(), G.shieldCharges + starterMod('shieldStart', 0));
  G.mega = Math.max(G.mega, starterMod('megaStart', 0));
  // starting deep? bank the skill-tree advances you'd have earned on the way.
  // The grant walks the WEB legally (paths, then any eligible bridge or
  // superskill at the right Form) so a trial jump lands on a connected build,
  // never a sprinkle of orphaned nodes. Exactly one gameRand() per level keeps
  // seeded runs deterministic.
  let granted = 0;
  if (startLevel > 1) {
    for (let i = 1; i < startLevel; i++) {
      const eligible = [
        ...PATH_KEYS.filter(k => pathLvl(k) < 4).map(k => ({ path: k })),
        ...activeMerges().filter(mergeEligible).map(m => ({ web: m.key })),
        ...WEB_BRIDGES.filter(bridgeEligible).map(b => ({ web: b.key })),
        ...WEB_FUSIONS.filter(fusionEligible).map(f => ({ web: f.key })),
        ...WEB_APEXES.filter(apexEligible).map(x => ({ web: x.key })),
      ];
      if (!eligible.length) break;
      const pick = eligible[Math.floor(gameRand() * eligible.length)];
      if (pick.path) advancePath(pick.path); else G.upg[pick.web] = 1;
      granted++;
    }
  }
  G.hunt=null;
  G.restoring=!!opts.resuming;
  try { buildLevel(startLevel); } finally { G.restoring=false; }
  serve();
  if (trial || G.daily) {
    const encounterCards = [G.announce, ...G.announceQueue].filter(Boolean);
    G.announce = null; G.announceQueue = [];
    if (G.daily) setAnnounce('star', '#ffd54f', 'DAILY CHALLENGE · ' + dailyDateKey(),
      'SAME WALLS · DROPS · STARTER · UPGRADES FOR EVERY PLAYER', 3.4,
      'LOCAL BEST ' + dailyBest() + ' · ONE SEEDED JOURNEY', null, false, false, 'trial');
    else if (G.rush) setAnnounce('swift', '#ffd54f', rushName(),
      'NINE ' + rushFinaleWord() + ' BACK TO BACK · THE CLOCK RUNS ONLY IN COMBAT', 1.6,
      'EACH KNOCKOUT ADDS +' + RUSH_KO_PENALTY + 'S', null, false, false, 'trial');
    else setAnnounce('swift', '#80d8ff', 'TRIAL MODE',
      genFor(startLevel).name + ' · ' + SKIN.stageNames[stageIdx(startLevel)] + ' — SCORE & CATCHES NOT SAVED', 1.6,
      granted ? granted + ' UPGRADES GRANTED FOR THE JOURNEY SO FAR' : null, null, false, false, 'trial');
    encounterCards.forEach(a => setAnnounce(a.icon, a.color, a.name, a.desc, a.max, a.sub, a.spriteId, a.spriteShiny, a.hero, a.kind));
    // AFT-021 P2: trial copy must FINISH before live combat begins. Shooter
    // modes enter play instantly, so the launch opens on a short BRIEFING
    // HOLD — hostile fire, dives, and maneuvers wait while the notice shows,
    // then it retires and the fight starts clean. (Classic serves frozen, so
    // it needs no hold; the RNG stream is untouched — the hold only clamps
    // cooldown floors.)
    G.engageHold = G.mode !== 'classic' ? 1.8 : 0;
  }
  syncAttuneToBuild(); // AFT-009R P5: deep starts/trials read as completed levels
}
function startDailyRun() {
  SETTINGS.mode = 'classic'; SETTINGS.preset = 'normal'; SETTINGS.starter = 'fire';
  resetRun(1, false, { daily: true, seed: dailySeed() });
}
// ── BOSS RUSH ──────────────────────────────────────────────────────────────
// All nine realm finales back to back, timed, on the campaign's own build
// economy: a rush IS a trial launched at level 3 (fair granted build, no
// saves of score/medals/crests/codex/checkpoints), plus ONE G.rush object.
// Between finales the flow is the journey's exact three decisions per realm
// — the Forge, then the two STAGE DIVIDEND hands of the realm's skipped
// ordinary stages (rushArmoryNext) — so the finale balance the baseline
// validates carries over. The clock runs on sim dt in live combat only.
const RUSH_KO_PENALTY = 20;
const RUSH_FINALES = 9;
function rushName() { return (SKIN.strings && SKIN.strings.rushName) || 'BOSS RUSH'; }
function rushFinaleWord() { return (SKIN.strings && SKIN.strings.rushFoes) || 'FINALES'; }
function rushRecordKey(mode, preset) { return (mode || SETTINGS.mode) + ':' + (preset || SETTINGS.preset); }
function loadRushRecords() {
  const v = loadStore(storeKey('rush'), '{}');
  return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
}
// RECORD REVISIONS (pacing step 5): a record is only comparable with runs
// of the same boss work. The flight game's Sovereigns were re-priced on
// 2026-12-12 (realms 1-2 lighter, realms 4-9 heavier), so its records carry
// rev 2; a record from an earlier revision is still SHOWN (as an earlier
// best) but the next complete rush replaces it instead of racing it. Bump a
// mode's number whenever its FINALE_WORK × FINALE_WORK_MODE product moves.
// (balance fix, 2026-12-12: on a five-element skin BLASTER's realm-4 and
// realm-9 Sovereigns carry more work — FINALE_WORK_MODE_RING — so its
// records there are rev 2 as well; a skin without families keeps rev 1.)
const RUSH_REV = { junkie: 3 }; // rev 3 (2026-12-16): realm-6 flight work 1.25 → 1.35
// (junkie 3: the merges' work above — records from before it are EARLIER BEST;
// the ring already carried realm 6 at 1.35, so the shared row's move to 1.35
// on 2026-12-16 changes nothing on a family skin)
const RUSH_REV_RING = { blaster: 2, junkie: 3 };
function rushRev(mode) {
  const m = mode || SETTINGS.mode;
  return Math.max(RUSH_REV[m] || 1, (elementFams() && RUSH_REV_RING[m]) || 1);
}
function rushBest(mode, preset) {
  const r = loadRushRecords()[rushRecordKey(mode, preset)];
  if (!(r && typeof r === 'object' && +r.best > 0)) return null;
  return (+r.rev || 1) === rushRev(mode) ? r : { ...r, old: true };
}
// m:ss (HUD) or m:ss.t (records, splits)
function fmtRushTime(s, tenths = true) {
  s = Math.max(0, +s || 0);
  if (!tenths) s = Math.floor(s);
  const m = Math.floor(s / 60), r = s - m * 60;
  const rs = tenths ? r.toFixed(1) : String(Math.floor(r));
  return m + ':' + (r < 10 ? '0' : '') + rs;
}
function rushTotal() { return G.rush ? G.rush.t + G.rush.penalty : 0; }
// is the hand on screen one of the two skipped-stage armory hands?
function rushArmoryHand() {
  return !!(G.rush && G.rush.armoryN > 0 && G.state === 'upgrade' && !G.forge && !G.recoveryDraft);
}
function startBossRush(seed) {
  trialOpen = false;
  resetRun(3, true, { rush: true, seed: seed == null ? null : seed });
}
// the win moment of a finale (beginStageResolution): close this Sovereign's split
function rushRecordSplit() {
  const R = G.rush;
  if (!R || R.done || stageIdx(G.level) !== 2) return;
  if (R.splits.some(s => s.lvl === G.level)) return; // idempotent
  R.splits.push({ lvl: G.level, realm: regionIdx(G.level), t: +(R.t - R.splitT0).toFixed(2), kos: R.kos - R.splitKo0 });
  R.idx = R.splits.length;
  R.splitT0 = R.t; R.splitKo0 = R.kos;
}
// settle (post-increment): the ninth finale ends the rush at its results;
// any earlier one arms the two armory hands that follow the Forge
function rushAfterFinaleClear() {
  const R = G.rush;
  if (!R) return;
  if (R.splits.length >= RUSH_FINALES || G.level > 27) {
    R.done = true;
    G.forge = null; G.upgradeChoices = null; G.ceremony = null;
  } else R.armory = 2;
}
// The level advance after a decision surface funnels through here. In a rush
// with armory hands pending, the next realm's ORDINARY stages are skipped —
// but each still pays its real STAGE DIVIDEND hand (curated opening, banked
// width, Focus, four-path cap all apply) and still counts toward the journey
// (partner form keys off the level). Returns true when it opened a hand.
function rushArmoryNext() {
  const R = G.rush;
  if (!R || R.done || !(R.armory > 0)) { if (R) R.armoryN = 0; return false; }
  while (R.armory > 0) {
    R.armory--;
    R.armoryN = 2 - R.armory;
    G.level++; // the skipped stage is behind us
    rushEvolveCheck();
    G.clearedStage = stageIdx(G.level - 1);
    G.upgradeChoices = null; G.forge = null;
    dealStageDividend();
    if (G.upgradeChoices && G.upgradeChoices.length) {
      G.state = 'upgrade'; G.stateT = 0; G.rerolled = false;
      draftSel = null; upgradeTreeOpen = false;
      return true;
    }
    G.upgradeChoices = null; // nothing draftable — that stage pays nothing, move on
  }
  R.armoryN = 0;
  return false;
}
// partner form keys off the LEVEL: a skipped stage that crosses a form gate
// would have, so the armory hands see the real Form (fusion/bridge gates)
function rushEvolveCheck() {
  const sm = SKIN.starterMon[G.starter];
  if (!sm) return;
  const sLvl = starterStage(G.level, G.starter);
  if (sLvl <= G.starterLvl) return;
  const prior = G.starterLvl;
  applyStarterTierUpgrade(prior, sLvl);
  G.starterLvl = sLvl;
  getSprite(sm.ids[sLvl - 1]);
  const sameForm = sm.ids[prior - 1] === sm.ids[sLvl - 1];
  setAnnounce(G.starter, TYPE_COLORS[G.starter], sameForm
    ? sm.names[sLvl - 1] + ' UNLEASHED ' + sm.ability + ' ' + romanTier(sLvl) + '!'
    : sm.names[prior - 1] + ' ' + skinEvolveVerb(G.starter) + ' ' + sm.names[sLvl - 1] + '!',
  sm.ability + ' ' + romanTier(sLvl) + ' — ' + sm.tiers[sLvl - 1], 3.4);
}
// the ninth finale's results → the RUSH COMPLETE summary (the game-over
// summary surface, rush branch). Records only a full, uncheated rush.
function finishRush() {
  const R = G.rush;
  if (!R) return;
  R.done = true;
  const total = +rushTotal().toFixed(2);
  const complete = R.splits.length >= RUSH_FINALES;
  const prior = rushBest(R.mode, R.preset);
  let newBest = false;
  if (complete && !G.cheated) {
    const recs = loadRushRecords();
    const key = rushRecordKey(R.mode, R.preset);
    const cur = recs[key] && typeof recs[key] === 'object' ? recs[key] : {};
    const runs = (Math.floor(+cur.runs) || 0) + 1;
    const stale = (+cur.rev || 1) !== rushRev(R.mode); // an earlier-revision record is replaced, never raced
    if (!(+cur.best > 0) || stale || total < +cur.best) {
      recs[key] = { best: total, date: dailyDateKey(), kos: R.kos,
        splits: R.splits.map(s => s.t), starter: G.starter || 'none', runs, rev: rushRev(R.mode) };
      newBest = true;
    } else recs[key] = { ...cur, runs };
    saveStore(storeKey('rush'), recs);
  }
  R.summary = { complete, total, newBest, prior: prior && !prior.old ? +prior.best : null };
  G.announce = null; G.announceQueue = []; G.combatNotice = null;
  finalizeRun(); // trial: no best-score write
  G.state = 'gameover'; G.stateT = 0;
}

// ── AFT-013: THE BOSS LOG + CODEX DOSSIERS ─────────────────────────────────
// A PASSIVE OBSERVER of each realm's finale cast: who you have met, felled
// and fallen to, plus your fastest falls per mode. One per-skin store
// (storeKey('bosslog')), loaded once per skin through loadStore and
// shape-checked (corrupt/absent → {}). It never touches gameRand, score,
// meters or any field the sim reads: per-actor clocks live in a WeakMap OFF
// the brick objects, so a state fingerprint cannot move. Writers: real
// journeys and BOSS RUSH, finale stages only; practice trials, dailies and
// cheated runs never write (the codex sandbox convention).
// Store shape: { [key]: { seen, wins, kos, best: { [mode]: s },
//   phase: { [mode]: { [phase]: s } } } } — key = the species id as a
// string, or 'secret' (the rift secret shares its art id with realm 1's
// mythic, so it needs its own key).
const BOSSLOG_MODES = ['classic', 'blaster', 'junkie'];
const BOSSLOG_CACHE = {};           // skin id → sanitized log
const BOSSLOG_LIVE = new WeakMap(); // actor → { key, t0, sum, phases, fell }
let BOSSLOG_RUN = null;             // this finale attempt: { stats, lvl, fallen, met }
const BOSS_CAST_CACHE = {};
function bossLogSanitize(v) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  const pos = x => (Number.isFinite(+x) && +x > 0 ? +x : 0);
  for (const k of Object.keys(v)) {
    const e = v[k];
    if (!e || typeof e !== 'object' || Array.isArray(e) || k.length > 24) continue;
    const best = {}, phase = {};
    if (e.best && typeof e.best === 'object') {
      for (const m of BOSSLOG_MODES) if (pos(e.best[m])) best[m] = pos(e.best[m]);
    }
    if (e.phase && typeof e.phase === 'object') {
      for (const m of BOSSLOG_MODES) {
        const p = e.phase[m];
        if (!p || typeof p !== 'object') continue;
        const pm = {};
        for (const i of [1, 2, 3]) if (pos(p[i])) pm[i] = pos(p[i]);
        if (Object.keys(pm).length) phase[m] = pm;
      }
    }
    out[k] = { seen: e.seen ? 1 : 0, wins: Math.floor(pos(e.wins)), kos: Math.floor(pos(e.kos)), best, phase };
  }
  return out;
}
function bossLog() {
  const sid = SKIN.id;
  if (!BOSSLOG_CACHE[sid]) BOSSLOG_CACHE[sid] = bossLogSanitize(loadStore(storeKey('bosslog'), '{}'));
  return BOSSLOG_CACHE[sid];
}
function bossLogReload() { delete BOSSLOG_CACHE[SKIN.id]; return bossLog(); } // after an import / in tests
function bossLogEntry(key) { return bossLog()[key] || null; }
function bossLogTouch(key) {
  const log = bossLog();
  return log[key] || (log[key] = { seen: 0, wins: 0, kos: 0, best: {}, phase: {} });
}
function bossLogSave() { saveStore(storeKey('bosslog'), bossLog()); }
function bossLogWritable() {
  return !G.cheated && !G.daily && (!G.trial || !!G.rush) && G.level > 0 && stageIdx(G.level) === 2;
}
// a realm's finale cast in campaign order: sentinels → legendary → mythic
// (→ the rift secret in realm 1). Memoized per skin + realm.
// the secret boss and realm 1's mythic share one engine id; a skin that draws
// them as two different fighters names the secret's picture in secret.artId
function secretArtId() { return SKIN.secret.artId || SKIN.secret.id; }
function bossCast(r) {
  const ck = SKIN.id + ':' + r;
  if (BOSS_CAST_CACHE[ck]) return BOSS_CAST_CACHE[ck];
  const g = SKIN.gens[r];
  const out = [];
  if (g) {
    const subs = (g.gauntlet && g.gauntlet.subs) || [];
    subs.forEach(([id, t], i) => out.push({ key: String(id), id, t, role: 'sentinel', realm: r, slot: i }));
    out.push({ key: String(g.boss.id), id: g.boss.id, t: g.boss.t, role: 'legendary', realm: r });
    if (g.gauntlet && g.gauntlet.myth) {
      out.push({ key: String(g.gauntlet.myth[0]), id: g.gauntlet.myth[0], t: g.gauntlet.myth[1], role: 'mythic', realm: r });
    }
    if (r === 0 && SKIN.secret) out.push({ key: 'secret', id: SKIN.secret.id, t: SKIN.secret.t, role: 'secret', realm: r });
  }
  return (BOSS_CAST_CACHE[ck] = out);
}
function bossLogKey(br) {
  if (!br || !br.poke || br.crosser || br.friendly) return null;
  if (br.secretBoss) return 'secret';
  if (!(br.isBoss || br.subBoss)) return null;
  const k = String(br.poke.id);
  return bossCast(regionIdx(G.level)).some(c => c.key === k && c.role !== 'secret') ? k : null;
}
function bossLogRun() {
  const R = BOSSLOG_RUN;
  if (!R || R.stats !== G.runStats || R.lvl !== G.level) {
    BOSSLOG_RUN = { stats: G.runStats, lvl: G.level, fallen: new Set(), met: new Set() };
  }
  return BOSSLOG_RUN;
}
// SEEN: the first time a boss-class actor is engaged (damageBrick entry)
function bossLogEngage(br) {
  let L = BOSSLOG_LIVE.get(br);
  if (L) return L;
  if (!bossLogWritable()) return null;
  const key = bossLogKey(br);
  if (!key) return null;
  L = { key, t0: G.time, sum: 0, phases: {}, fell: false };
  BOSSLOG_LIVE.set(br, L);
  bossLogRun().met.add(key);
  const e = bossLogTouch(key);
  if (!e.seen) { e.seen = 1; bossLogSave(); }
  return L;
}
// one closed phase window (fed by statsBossPhaseMark — the ledger's clock)
function bossLogPhase(br, phase, dur) {
  const L = BOSSLOG_LIVE.get(br);
  if (!L || !(dur >= 0)) return;
  L.phases[phase] = (L.phases[phase] || 0) + dur;
  L.sum += dur;
}
// WIN: the actor's kill path. Engagement time = its phase clocks (bosses)
// or first-hit → fall (sentinels). A resumed retry never double-counts.
function bossLogFall(br) {
  const L = BOSSLOG_LIVE.get(br) || bossLogEngage(br);
  if (!L || L.fell) return;
  L.fell = true;
  const R = bossLogRun();
  if (R.fallen.has(L.key)) return;
  R.fallen.add(L.key);
  const e = bossLogTouch(L.key);
  e.seen = 1; e.wins++;
  const m = G.mode;
  if (BOSSLOG_MODES.includes(m)) {
    const t = br.isBoss && L.sum > 0 ? L.sum : G.time - L.t0;
    if (t > 0.05 && (!e.best[m] || t < e.best[m])) e.best[m] = +t.toFixed(1);
    for (const p of Object.keys(L.phases)) {
      const d = L.phases[p];
      if (!(d > 0.05) || !(+p >= 1 && +p <= 3)) continue;
      const pm = e.phase[m] || (e.phase[m] = {});
      if (!pm[p] || d < pm[p]) pm[p] = +d.toFixed(1);
    }
  }
  bossLogSave();
}
// KO: the player was knocked out with the cast live — one KO to the actor
// that owned the fight (the active target, else the live boss)
function bossLogKnockout() {
  if (!bossLogWritable()) return;
  let br = typeof activeCombatActor === 'function' ? activeCombatActor() : null;
  if (!bossLogKey(br)) br = G.bricks.find(b => !b.dead && !b.dormant && b.isBoss && bossLogKey(b));
  const key = bossLogKey(br);
  if (!key) return;
  bossLogRun().met.add(key);
  const e = bossLogTouch(key);
  e.seen = 1; e.kos++;
  bossLogSave();
}
// FINALE COMPLETE: the whole cast is met; members never felled as a health
// bar in this format (coda presences, stood-down actors) take the win here.
// The secret only counts when it was actually fought — and then it is the
// realm-1 mythic that was never met (the rift replaced that round).
function bossLogFinaleComplete(realm) {
  if (!bossLogWritable()) return;
  const R = bossLogRun();
  const secretMet = R.met.has('secret');
  for (const c of bossCast(realm)) {
    if (c.role === 'secret' && !secretMet) continue;
    if (c.role === 'mythic' && secretMet && !R.met.has(c.key)) continue;
    const e = bossLogTouch(c.key);
    e.seen = 1;
    if (!R.fallen.has(c.key)) { R.fallen.add(c.key); e.wins++; }
  }
  bossLogSave();
}

// The reveal scene's counterplay cue — ONE source shared with the dossier
function bossRevealCue(kind, armed) {
  return kind === 'sentinels' ? 'STRIKE THE ONE THAT JUST ATTACKED — IT IS OPEN'
    : kind === 'secret' ? 'DODGE MAX MIRAGE · WIN A FORBIDDEN UPGRADE'
    : kind === 'mythic' ? 'THREE PHASES · DENY ITS SUMMONS — TWO HITS EACH'
    : armed ? 'A CHARGED SHOT BREAKS ITS CHANNEL'
    : 'THE BALL IS YOUR ONLY WEAPON — KEEP THE HIGH GROUND';
}
const DOSSIER_ROLE_WORDS = { sentinel: 'SENTINEL', legendary: 'LEGENDARY', mythic: 'MYTHICAL', secret: 'SECRET BOSS' };
function dossierModeLabel(k) { const m = MODES.find(x => x.key === k); return m ? m.label : String(k).toUpperCase(); }
// the dossier MODEL — pure (no drawing, no writes). Every field is a
// non-empty player-facing string or array; copy rides the skin (names,
// abilities, finale beats) and the reveal's cues, passed through lex().
function bossDossier(key) {
  key = String(key);
  let c = null;
  for (let r = 0; r < SKIN.gens.length && !c; r++) c = bossCast(r).find(x => x.key === key) || null;
  if (!c) return null;
  const g = SKIN.gens[c.realm];
  const fp = finaleProfile(c.realm) || { format: 'ladder', title: g.name, beats: [] };
  const fmt = fp.format || 'ladder';
  const beats = fp.beats || [];
  const full = String(c.role === 'secret' ? SKIN.secret.name : (SKIN.names[c.id] || (c.role === 'legendary' ? g.boss.n : '#' + c.id)));
  const ci = full.indexOf(',');
  const roleWord = lex(DOSSIER_ROLE_WORDS[c.role]);
  const name = (ci > 0 ? full.slice(0, ci) : full).trim().toUpperCase();
  const epithet = (ci > 0 ? full.slice(ci + 1).trim() : roleWord + ' OF ' + g.name).toUpperCase();
  // phases — the engine's real rule per role and format (state.js build +
  // the per-format summons in update.js)
  const sf = dossierModeLabel('junkie');
  const phases = c.role === 'sentinel' ? 'SINGLE PHASE'
    : c.role === 'secret' ? '3 PHASES'
    : c.role === 'legendary' ? (fmt === 'raid' ? 'SINGLE PHASE' : '3 PHASES · 2 IN ' + sf)
    : fmt === 'ladder' ? '3 PHASES'
    : (fmt === 'hourglass' || fmt === 'chase') ? 'SINGLE PHASE'
    : 'NOT A HEALTH-BAR FIGHT';
  // attacks: only kits the engine actually runs in THIS format. Actors a
  // format re-casts (vows, colossi, coda presences…) list their ROLE — the
  // finale beat they belong to — instead of a kit they never use there.
  const attacks = [];
  const mythFights = fmt === 'ladder' || fmt === 'hourglass' || fmt === 'chase';
  const ab = c.role === 'legendary' ? SKIN.bossAbilities[c.id] : (c.role === 'mythic' && mythFights) ? SKIN.mythicAbilities[c.id] : null;
  const ch = (c.role === 'legendary' || (c.role === 'mythic' && mythFights)) ? SKIN.bossChannels[c.id] : null;
  if (ab && ab.name) attacks.push({ label: 'SIGNATURE', name: lex(ab.name) });
  if (ch && ch.name) attacks.push({ label: 'CHANNEL', name: lex(ch.name) });
  if (c.role === 'sentinel' && fmt === 'ladder') {
    attacks.push({ label: 'VOLLEY', name: 'AIMED 3-SHOT FAN' });
    attacks.push({ label: 'SPECIAL', name: typeLabel(c.t) + ' SPECIAL' });
  }
  if (c.role === 'secret') attacks.push({ label: 'SIGNATURE', name: 'MAX MIRAGE' });
  if (!attacks.length) {
    const bi = c.role === 'sentinel' ? 0 : c.role === 'legendary' ? (fmt === 'raid' ? 2 : 1) : 2;
    const roleName = (c.role === 'mythic' && fmt === 'raid' && fp.raid && fp.raid.boundName)
      || (beats[bi] && beats[bi].label) || fp.title || g.name;
    attacks.push({ label: 'ROLE', name: lex(String(roleName).split(',')[0].trim()) });
  }
  const attacksTitle = attacks.some(a => a.label !== 'ROLE') ? 'ATTACKS' : 'IN THIS FINALE';
  // counterplay: the authored beat tip of THIS actor's beat where the format
  // has one; the reveal scene's cue on the ladder (and for the secret)
  const tipOf = i => (beats[i] && beats[i].tip) || null;
  const armed = SETTINGS.mode !== 'classic';
  let cue = null;
  if (c.role === 'sentinel') cue = fmt === 'ladder' ? null : tipOf(0);
  else if (c.role === 'legendary') cue = fmt === 'ladder' ? null : fmt === 'raid' ? tipOf(2) : tipOf(1);
  else if (c.role === 'mythic') cue = fmt === 'ladder' ? null : fmt === 'raid' ? ((fp.raid && fp.raid.freeTip) || null) : tipOf(2);
  if (!cue) cue = bossRevealCue(c.role === 'sentinel' ? 'sentinels' : c.role, armed);
  const e = bossLogEntry(key) || { seen: 0, wins: 0, kos: 0, best: {}, phase: {} };
  const best = [];
  for (const m of ['junkie', 'blaster', 'classic']) {
    if (!(e.best[m] > 0)) continue;
    const pm = e.phase[m] || {};
    const pp = Object.keys(pm).sort().map(p => 'P' + p + ' ' + fmtRushTime(pm[p])).join(' · ');
    best.push({ mode: m, label: dossierModeLabel(m), t: e.best[m], text: fmtRushTime(e.best[m]), phases: pp || null });
  }
  let rush = null;
  const recs = loadRushRecords();
  for (const rk of Object.keys(recs)) {
    const sp = recs[rk] && Array.isArray(recs[rk].splits) ? +recs[rk].splits[c.realm] : 0;
    if (sp > 0 && (!rush || sp < rush.t)) rush = { t: sp, text: fmtRushTime(sp), mode: dossierModeLabel(rk.split(':')[0]) };
  }
  return {
    key, id: c.id, realm: c.realm, realmName: g.name, accent: g.accent || '#90a4ae',
    role: c.role, roleWord, name, epithet, type: c.t,
    typeText: typeLine(c.t),
    phases: lex(phases), attacks, attacksTitle, cue: lex(cue),
    finale: { title: fp.title || g.name, format: fmt,
      // a beat carries its tip only where the format authored one
      beats: beats.map(b => (b.tip ? { label: String(b.label || '').split(',')[0].trim(), tip: b.tip }
        : { label: String(b.label || '').split(',')[0].trim() })) },
    seen: !!e.seen,
    record: {
      seen: !!e.seen, wins: e.wins, kos: e.kos, best, rush,
      metText: e.seen ? 'MET' : 'NOT YET MET',
      winText: e.wins > 0 ? 'DEFEATED ×' + e.wins : 'NOT YET DEFEATED',
      koText: e.kos > 0 ? e.kos + (e.kos === 1 ? ' KNOCKOUT' : ' KNOCKOUTS') : 'NO KNOCKOUTS',
      rushText: rush ? rushName() + ' BEST SPLIT · ' + rush.text + ' · ' + rush.mode : null,
    },
  };
}
// the boss tab's realm rows: cast in campaign order with seen/won flags
function bossDossierRoster() {
  return SKIN.gens.map((g, r) => {
    const fp = finaleProfile(r);
    const cast = bossCast(r).map(c => {
      const e = bossLogEntry(c.key);
      return { ...c, seen: !!(e && e.seen), won: !!(e && e.wins > 0) };
    });
    return { realm: r, name: g.name, accent: g.accent || '#90a4ae', title: (fp && fp.title) || g.name,
      cast, met: cast.filter(c => c.seen).length, total: cast.length };
  });
}
// SEEN dossiers in campaign order — the ‹ › browse order
function bossDossierSeenOrder() {
  const out = [];
  for (const row of bossDossierRoster()) for (const c of row.cast) if (c.seen) out.push(c.key);
  return out;
}
function serve() {
  // starter partner: its type rides the ball (or the blaster) from the start.
  // SPACE JUNKIE never seeds it: there, G.ballElement is only ever a
  // TEMPORARY override — when it expires, attackElement() falls back to the
  // pilot's innate type, so every type change reverts to base on its own.
  if (G.mode !== 'junkie' && G.starter && !G.ballElement) {
    G.ballElement = G.starter;
    G.ballElementT = 9999;
  }
  // shooter modes (BLASTER / SPACE JUNKIE): no ball at all — the wave is
  // live immediately, your fire is the whole game
  if (G.mode !== 'classic') {
    G.balls = [];
    G.charge = 0;
    G.state = 'play'; G.stateT = 0;
    return;
  }
  G.balls = [makeBall(G.paddle.x, PADDLE_Y() - 24)];
  G.balls[0].stuck = true;
  G.state = 'serve'; G.stateT = 0;
}

// ============================================================
//  PARTICLES, FLOATERS, FRAGMENTS, GHOSTS
// ============================================================
// AFT-018: decorative spawns scale with the effects level — never hostile
// fire, never telegraphs, never hit feedback (floaters are information).
function fxEmitScale() { const l = effectsLevel(); return l >= 3 ? 0.3 : l >= 2 ? 0.45 : 1; }
function fxLifeScale() { const l = effectsLevel(); return l >= 3 ? 0.55 : l >= 2 ? 0.7 : 1; }
function burst(x, y, color, n = 18, speed = 260, life = 0.7) {
  n = Math.max(1, Math.round(n * fxEmitScale())); life *= fxLifeScale();
  for (let i = 0; i < n; i++) {
    if (G.particles.length > 450) break;
    const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
    G.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: life * (0.5 + Math.random() * 0.5), maxLife: life,
      color, r: 2 + Math.random() * 3.5,
    });
  }
}
// AFT-018: in-place array compaction. Keeps only elements for which keep(el)
// is truthy, preserving order, mutating the SAME array (arr.length trimmed at
// the end) — so the per-frame `arr = arr.filter(...)` rebuilds that churned the
// GC every frame allocate NOTHING when nothing died. Used at all the per-frame
// entity-cull sites (particles/floaters/lasers/enemyShots/…). Predicate takes
// the element only, exactly like the filter() calls it replaces.
function compactInPlace(arr, keep) {
  let w = 0;
  for (let i = 0; i < arr.length; i++) {
    const el = arr[i];
    if (keep(el)) { if (w !== i) arr[w] = el; w++; }
  }
  arr.length = w;
  return arr;
}
// AFT-027 (the feel pass): combat text is INFORMATION, so it must never
// print on top of itself. Three rules, all presentation-only:
//   1. a repeat of the SAME call-out in the same spot refreshes the live one
//      (with a pop) instead of stacking a ghost copy over it;
//   2. a new floater is settled into a free lane against the estimated text
//      boxes of its neighbours (the old fixed 20px step ignored font size,
//      so a 26px line landed half-over a 15px one);
//   3. score pops route through addScoreFloater, which SUMS a local burst of
//      kills into one growing number rather than four overlapping "+2400"s.
// Orbitron 900 runs ~0.72em per glyph — the estimate only has to be honest
// enough to keep boxes apart; render still measures the real width.
function floaterHalfW(text, size) { return String(text).length * size * 0.36 + 4; }
function addFloater(x, y, text, color, size = 16) {
  for (const f of G.floaters) {
    if (!f.score && f.text === text && f.life > 0.55 && Math.abs(f.x - x) < 120 && Math.abs(f.y - y) < 90) {
      f.life = 1.1; f.pop = 1;
      return f;
    }
  }
  const hw = floaterHalfW(text, size);
  const cx = (typeof W === 'number' && W) ? Math.max(hw, Math.min(W - hw, x)) : x;
  let fy = y;
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    for (const f of G.floaters) {
      if (f.life <= 0.3) continue;
      const fhw = floaterHalfW(f.text, f.size);
      const fcx = (typeof W === 'number' && W) ? Math.max(fhw, Math.min(W - fhw, f.x)) : f.x;
      const gapY = (size + f.size) * 0.58;
      if (Math.abs(fcx - cx) < hw + fhw && Math.abs(f.y - fy) < gapY) { fy = f.y - gapY - 1; moved = true; }
    }
    if (!moved) break;
  }
  const fl = { x, y: Math.max(28, fy), text, color, size, life: 1.1, pop: 1, age: 0 };
  G.floaters.push(fl);
  if (G.floaters.length > 14) G.floaters.splice(0, G.floaters.length - 14);
  return fl;
}
// one growing number per local burst of kills: "+2400" → "+4800" → "+7200",
// popping on every add and warming to gold once it is a real streak
function addScoreFloater(x, y, pts, big) {
  if (!big) {
    for (const f of G.floaters) {
      if (f.score && !f.big && f.life > 0.45 && f.age < 1.8 && Math.abs(f.x - x) < 130 && Math.abs(f.y - y) < 120) {
        f.score += pts; f.n++;
        f.text = '+' + f.score; f._w = null;
        f.size = Math.min(23, 15 + f.n * 1.6);
        f.color = f.n >= 4 ? '#ffd54f' : '#ffffff';
        f.life = Math.max(f.life, 0.95); f.pop = 1;
        return f;
      }
    }
  }
  const fl = addFloater(x, y, '+' + pts, '#fff', big ? 26 : 15);
  fl.score = pts; fl.n = 1; fl.big = !!big;
  return fl;
}
// AFT-027: the screen flash carries MEANING through colour — red is reserved
// for "you were hurt"; a boss phase flashes in the boss's own element, a
// Surge in gold. `rgb` is an "r,g,b" triple; update decays G.flashT as before.
const FLASH_HURT = '255,60,60';
function flashFx(t, rgb) {
  if (t >= G.flashT) G.flashCol = rgb || FLASH_HURT;
  G.flashT = Math.max(G.flashT, t);
}
function hexToRgbTriple(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length < 6) return '255,255,255';
  return parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16);
}
// AFT-027: the kill combo reads in TIERS — the HUD label warms through them
// and each threshold is a called-out moment (floater + chime), instead of a
// "COMBO xN" floater every fifth kill duplicating the HUD.
const COMBO_TIERS = [
  { min: 100, color: '#ff5ea8' }, { min: 50, color: '#ff8a50' },
  { min: 25, color: '#ffc947' }, { min: 10, color: '#fff176' },
];
function comboTierIdx(n) { // 0 = no tier … 4 = the top tier
  for (let i = 0; i < COMBO_TIERS.length; i++) if (n >= COMBO_TIERS[i].min) return COMBO_TIERS.length - i;
  return 0;
}
function comboColor(n) { const t = comboTierIdx(n); return t ? COMBO_TIERS[COMBO_TIERS.length - t].color : '#ffd54f'; }
function comboMilestone(n) { return n === 10 || n === 25 || n === 50 || n === 100 || (n > 100 && n % 50 === 0); }
// expanding shockwave ring — the modern "kill pop". Additive, cheap, capped.
function ringFx(x, y, color, r0 = 6, r1 = 40, lw = 3, life = 0.38) {
  const lvl = effectsLevel();
  if (lvl >= 2 && G.rings.length > (lvl >= 3 ? 6 : 10)) return; // lean mode: fewer blurred rings
  if (G.rings.length > 24) return;
  G.rings.push({ x, y, color, r0, r1, lw, life, maxLife: life });
}
// bright 4-point sparkle glints — the premium "twinkle" on kills / catches /
// shinies. Flagged particles, drawn additively as a cached glint sprite.
function sparkle(x, y, n = 4, gold = false) {
  n = Math.max(1, Math.round(n * fxEmitScale()));
  for (let i = 0; i < n; i++) {
    if (G.particles.length > 450) break;
    const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 120;
    G.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30,
      life: 0.4 + Math.random() * 0.4, maxLife: 0.8,
      color: gold ? '#fff3b0' : '#ffffff', r: 7 + Math.random() * 7,
      glint: true, rot: Math.random() * Math.PI,
    });
  }
}
// ── LIGHT CUES (2026-12-12): routine combat feedback is LIGHT, COLOUR and
// SHAPE, never words. Owner: the intercept pop-ups were distracting, and the
// same rule now covers every routine call-out. Text stays for instructions,
// objectives, score, combo tiers and true warnings; an upgrade proc names
// itself ONCE per run (procName). The vocabulary, all presentation-only
// (Math.random, wall/sim-clock reads, never gameRand, never read by the sim):
//   glanceFx  — a resisted / deflected / shielded shot: grey-white sparks
//               that glance off in a fan, plus one glint (the ping)
//   shimmerFx — a ward / shield event: a tight double ring in the shield
//               colour hugging the ship, glints riding its edge
//   cueActor  — a type effect on a creature (kindle, drain, opening, veil):
//               its OWN silhouette flashes in the effect colour (render reads
//               br.cueT/cueC/cueD — the white hit-flash path, recoloured)
//   crackFx   — armour: gold shards + a crack flash on the target (and the
//               casing shows its accumulated cracks while it holds)
//   tickFx    — one step toward a proc (GUARDIAN 3/8, SEED 2/3…): a small
//               pip ring + glint in the proc's colour at the ship
//   litT      — a CHARGED bolt brightens each creature it passes or hits
function glintFx(x, y, color, n = 2, spread = 18) {
  for (let i = 0; i < n; i++) {
    if (G.particles.length > 450) break;
    const a = Math.random() * Math.PI * 2, r = Math.random() * spread;
    G.particles.push({
      x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 50,
      life: 0.34 + Math.random() * 0.2, maxLife: 0.54,
      color: color || '#ffffff', r: 7 + Math.random() * 5, glint: true, rot: Math.random() * Math.PI,
    });
  }
}
function glanceFx(x, y, tint) {
  // the shot GLANCES: a narrow upward fan of short grey-white streaks
  for (let i = 0; i < 7; i++) {
    if (G.particles.length > 450) break;
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, s = 170 + Math.random() * 170;
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.16 + Math.random() * 0.14, maxLife: 0.3, color: i < 2 && tint ? tint : '#e6edf3', r: 1.6 + Math.random() * 1.4 });
  }
  glintFx(x, y, '#ffffff', 1, 2);
  ringFx(x, y, '#dfe7ee', 2, 15, 1.5, 0.18);
}
function shimmerFx(x, y, color, r = 30) {
  ringFx(x, y, color, r * 0.82, r * 1.08, 2.2, 0.32);
  ringFx(x, y, color, r * 1.05, r * 1.5, 1.4, 0.42);
  for (let i = 0; i < 3; i++) {
    if (G.particles.length > 450) break;
    const a = -Math.PI / 2 + (i - 1) * 0.9 + (Math.random() - 0.5) * 0.4;
    G.particles.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26 - 30,
      life: 0.3 + Math.random() * 0.15, maxLife: 0.45, color, r: 7 + Math.random() * 4, glint: true, rot: Math.random() * Math.PI });
  }
}
function tickFx(x, y, color) {
  ringFx(x, y, color, 3, 18, 1.6, 0.26);
  glintFx(x, y, color, 1, 4);
}
// presentation stamp on a creature — render recolours its silhouette flash
function cueActor(br, color, dur = 0.42) {
  if (!br) return;
  br.cueT = G.time; br.cueC = color; br.cueD = dur;
}
// EFFECTIVENESS MARKS (owner, 2026-12-12: "can the graphic be more obvious
// when the hit is super effective or weak"). Every matchup hit marks the
// creature it struck: SUPER flashes it in the attack's colour, bursts a gold
// star at the impact and floats two gold up-chevrons over it; WEAK snaps a
// grey shield hexagon round it with one down-chevron and the shot glancing
// off. Render reads br.effFxT/effFxK/effFxC/effFxX/effFxY against G.time
// (drawEffMarks); a per-creature 0.14s gate stops auto-fire strobing it.
// Presentation only: Math.random sparks, nothing the sim reads.
function effMark(br, kind, color, x, y) {
  if (!br || br.dead || mutesMatchups()) return;
  const cx = br.bx + G.fx, cy = br.by + G.fy;
  if (x == null || y == null || !isFinite(x) || !isFinite(y)) { x = cx; y = cy; }
  const fresh = br.effFxT == null || br.effFxK !== kind || G.time - br.effFxT > 0.14;
  if (!fresh) return;
  br.effFxT = G.time; br.effFxK = kind; br.effFxC = color;
  br.effFxX = x - cx; br.effFxY = y - cy;
  if (kind === 'super') {
    cueActor(br, '#ffcf4a', 0.32); // the whole creature flashes GOLD: a hit that lands hard
    ringFx(x, y, '#fff3c4', 4, 30, 3, 0.22);
    ringFx(x, y, color, 8, 48, 2.2, 0.34);
    for (let i = 0; i < 6; i++) {
      if (G.particles.length > 450) break;
      const a = Math.random() * Math.PI * 2, s = 160 + Math.random() * 160;
      G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.22 + Math.random() * 0.14, maxLife: 0.36, color: i < 3 ? '#ffe082' : color, r: 1.8 + Math.random() * 1.6 });
    }
  } else if (kind === 'weak') {
    cueActor(br, '#a9b8c9', 0.26);
    glanceFx(x, y);
  } else {
    cueActor(br, color, 0.26);
    ringFx(x, y, color, 4, 26, 2, 0.22);
  }
}
// the matchup WORDS teach once a run; after that the mark speaks alone
// a reskin whose waves carry no element puzzle keeps the marks off them
const mutesMatchups = () => !!(SKIN.introMute && SKIN.introMute.has('matchups'));
function effTeach(key) {
  // once per RUN (was once a realm): the chevrons carry it after that, and
  // early play must not be a stream of notices (owner, 2026-12-12)
  if (mutesMatchups()) return false;
  const k = key;
  if (!G.effTaught) G.effTaught = {};
  if (G.effTaught[k]) return false;
  G.effTaught[k] = true;
  return true;
}
function crackFx(br, x, y, color = '#ffd54f') {
  burst(x, y, color, 10, 220, 0.42);
  glintFx(x, y, '#ffffff', 2, 10);
  if (br) { cueActor(br, color, 0.5); br.crackT = G.time; }
}
// FIRST-TIME NAMES: an upgrade proc's name prints the first time it fires in
// a run; after that only its effect speaks (plus a glint in its colour).
// G.procSeen is run state reset in resetRun — presentation-only.
function procName(key, x, y, text, color, size) {
  buildPulse(PROC_UPG[key] || key); // the build strip's icon answers (presentation only)
  if (!G.procSeen) G.procSeen = {};
  if (G.procSeen[key]) { glintFx(x, y + 22, color, 2); return null; }
  G.procSeen[key] = true;
  return addFloater(x, y, text, color, size);
}

// ============================================================
//  UPGRADE VISIBILITY (pacing step 1, 2026-12-12)
// ============================================================
// Owner: "it's not too noticeable or obvious enough what upgrade you have and
// what it's doing as you get it each time." Three presentation systems share
// this one store. NONE of it is sim state: it lives outside G, is stamped on
// the wall clock, is read only by render, and never touches gameRand, score,
// meters or damage (suite-asserted: a run is bit-identical with it stubbed).
//   THE BUILD STRIP (render.js drawBuildStrip) — every installed upgrade as
//     an icon under the HP component; buildPulse(key) pops its icon the
//     moment that upgrade ACTS. Call sites sit beside the mechanic they mark.
//   THE PROVING SHOT (G.prove) — after a pick, a ~2s wall-clock hold over the
//     already-built stage in which the vessel performs the upgrade once.
//   THE PROOF LINE — BUILD_FX.n counts raw triggers per stage for results.
const BUILD_FX = {
  at: {},     // key → wall-clock ms of its last pop
  big: {},    // key → was that pop a strong (teaching-window) one
  n: {},      // key → raw trigger count this stage (the results proof line)
  L: null,    // the level ledger those counts belong to
  fresh: {},  // key → strong pops left (the first three triggers after install)
  born: {},   // key → wall-clock ms its icon lands in the strip
  isNew: {},  // key → carries the NEW pip until its first stage is cleared
  last: null, // the most recent install (noteInstall)
  motes: [],  // MOMENTUM rider: gold motes on their way to the Surge meter
  moteAt: 0,
  provedFx: null, // the G.upgradeFx the proving shot already stood in for
};
// which upgrade a named proc belongs to (procName key → G.upg / tier key)
const PROC_UPG = {
  afterglow: 'rally', relicCrown: 'revive', wardingOrbit: 'rescue', rescueShield: 'rescue',
  guardianAngel: 'guardian', counterbeam: 'battery', phaseShift: 'horizon', reactor: 'immortal',
  droneIntercept: 'salvage', rallyBarrier: 'rally', wardOverflow: 'guard',
};
// surge-meter income by ledger source → the upgrade that paid it
const SURGE_UPG = { momentum: 'momentum', aurora: 'aurora', reactive: 'reactive' };
function buildNow() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
// an upgrade ACTED: count it for the proof line, and (rate-limited per icon,
// so a per-hit passive is a heartbeat and never a strobe) pop its strip icon
function buildPulse(key, gapMs) {
  const B = BUILD_FX;
  const L = G.runStats ? G.runStats.cur : null;
  if (L !== B.L) { B.L = L; B.n = {}; }
  B.n[key] = (B.n[key] || 0) + 1;
  const now = buildNow();
  if (now - (B.at[key] || 0) < (gapMs || 420)) return;
  B.at[key] = now;
  B.big[key] = B.fresh[key] > 0;
  if (B.big[key]) B.fresh[key]--;
}
// pickUpgrade reports every install: the strip slides its icon in, marks it
// NEW, opens its teaching window, and the proving shot + proof line read it
function noteInstall(o) {
  const B = BUILD_FX, now = buildNow();
  o.at = now; o.proved = false;
  B.last = o;
  B.born[o.key] = now; B.isNew[o.key] = true; B.fresh[o.key] = 3;
}
function buildFxReset() {
  const B = BUILD_FX;
  B.at = {}; B.big = {}; B.n = {}; B.L = null; B.fresh = {}; B.born = {}; B.isNew = {};
  B.last = null; B.motes.length = 0; B.provedFx = null;
}
// a stage was won: the NEW pips of the installs that fought it retire
function buildFxStageEnd() { BUILD_FX.isNew = {}; }
// MOMENTUM rider: a hit that charged the Surge sends one gold mote to the
// meter (render flies it; capped and rate-limited, wall-clock, cosmetic)
function surgeMote(x, y) {
  const B = BUILD_FX, now = buildNow();
  if (now - B.moteAt < 110 || B.motes.length >= 8) return;
  B.moteAt = now;
  B.motes.push({ x, y, t0: now, bend: Math.random() - 0.5 });
}
// THE PROVING SHOT. Like the voyage it is pure presentation over a stage that
// is already BUILT: update() returns before it touches anything while G.prove
// is set (no G.time, no timers, no gameRand), so the checkpoint, the RNG
// stream and the sim are bit-identical with and without it. Dormant under
// the suite (unless __SUITE_PROVE), ?dev (unless ?prove), automation and
// reduce-flash — there the old install badge plays instead.
const PROVE_DUR = 2.1;         // auto-advance (seconds of update() frames)
const PROVE_SKIP_DWELL = 0.3;  // the tap that installed the pick can't skip it unseen
function proveActive() {
  if (typeof SETTINGS !== 'undefined' && SETTINGS.reduceFlash) return false;
  if (typeof window !== 'undefined') {
    if (window.__SUITE_PROVE) return true;
    if (window.__SUITE) return false;
    const q = typeof location !== 'undefined' ? location.search : '';
    if (/[?&]prove(=|&|$)/.test(q)) return true; // the explicit review flag wins
    if (/[?&]dev(=|&|$)/.test(q)) return false;
    if (typeof navigator !== 'undefined' && navigator.webdriver) return false;
  }
  return true;
}
// a MERGE is the one install that earns a longer show (drawMergeProve)
function proveDur(P) { return P.o.kind === 'merge' ? MERGE_PROVE_DUR : PROVE_DUR; }
function beginProve() {
  const o = BUILD_FX.last;
  if (!o || o.proved) return false;
  o.proved = true; // one chance: a later advance never replays an old install
  if (!proveActive()) return false;
  if (G.state !== 'serve' && G.state !== 'play') return false;
  if (G.recoveryDraft || G.ending || G.voyage) return false;
  G.prove = { t: 0, o };
  BUILD_FX.provedFx = G.upgradeFx; // the badge animation yields to the demonstration
  return true;
}
function updateProve(dt) {
  const P = G.prove;
  if (!P) return;
  P.t += dt;
  if (typeof musicTick === 'function') musicTick();
  if (P.t >= proveDur(P)) endProve();
}
function endProve() {
  const P = G.prove;
  if (!P) return;
  BUILD_FX.born[P.o.key] = 0; // its icon has landed — no second slide-in
  G.prove = null;
}
// returns true whenever the proving shot owns the input (even inside the dwell)
function skipProve() {
  if (!G.prove) return false;
  if (G.prove.t >= PROVE_SKIP_DWELL) endProve();
  return true;
}

// the box ALONE shatters — four tumbling corner fragments, no fainting
function shatterBox(br, x, y) {
  if (G.fragments.length >= 80) return;
  const col = TYPE_COLORS[br.poke.t];
  const hw = br.w / 2, hh = br.h / 2;
  for (const [ox, oy] of [[-hw / 2, -hh / 2], [hw / 2, -hh / 2], [-hw / 2, hh / 2], [hw / 2, hh / 2]]) {
    G.fragments.push({
      x: x + ox, y: y + oy, w: hw, h: hh,
      vx: ox * 6 + (Math.random() - 0.5) * 120,
      vy: oy * 6 - 140 - Math.random() * 120,
      rot: 0, vr: (Math.random() - 0.5) * 12,
      color: col, life: 0.85, maxLife: 0.85,
    });
  }
}
// a KO effect. A BOXED brick shatters its card (tumbling corner fragments) and
// the sprite faints. A BARE free-flyer has no box to break — it just FAINTS:
// the sprite spins away in an arc with a puff of sparks, no card fragments.
function shatterBrick(br, x, y, bare) {
  if (!bare) shatterBox(br, x, y);
  if (G.ghosts.length < 14 && br.poke.id > 0) {
    G.ghosts.push({
      id: br.poke.id, shiny: br.shiny, x, y,
      s: br.h * (br.isBoss ? 1.9 : 1.3), // a fainting legendary falls LARGE
      vr: (Math.random() - 0.5) * (bare ? 7 : 3), rot: 0,
      life: bare ? 0.5 : 0.6, maxLife: bare ? 0.5 : 0.6,
      faint: bare, vy: bare ? -150 : 0,
    });
  }
  if (bare) { // a puff of white/gold sparks reads as a KO, not a broken block
    for (let i = 0; i < 12; i++) {
      if (G.particles.length > 450) break;
      const a = Math.random() * Math.PI * 2, s = 130 + Math.random() * 200;
      G.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
        life: 0.35 + Math.random() * 0.3, maxLife: 0.65,
        color: i % 2 ? '#ffffff' : '#fff59d', r: 1.4 + Math.random() * 2,
      });
    }
  }
}

// ============================================================
//  THE NINEFOLD DAWN — campaign completion (design: WORLD_BOSS_FINALE_PLAN)
// ============================================================
// Clearing stage 27 on a real journey ends the campaign. The completion
// record is written UP FRONT so no crash or reload can ever lose the clear,
// and the region checkpoint survives untouched until that write has landed.
let VICTORY_REC = (v => (v && typeof v === 'object') ? v : {})(loadStore(storeKey('victory'), '{}'));
function beginEnding() {
  // the arena goes still: hostile state dies instantly, damage is over
  G.enemyShots = []; G.telegraphs = []; G.columnStrikes = []; G.lasers = [];
  G.powerups = []; G.freeze = 0; G.dramaticT = 0; G.flashT = 0; G.shake = 0;
  G.announce = null; G.announceQueue = []; G.combatNotice = null;
  finalizeRun(); // snapshot score/catches/path into G.runSummary
  const s = G.runSummary || {};
  const seenBefore = !!VICTORY_REC.everSeen;
  VICTORY_REC.v = 1;
  VICTORY_REC.everSeen = true;
  VICTORY_REC[G.mode + ':' + SETTINGS.preset] = {
    date: dailyDateKey(), score: G.score, starter: G.starter || 'none',
    partnerLvl: G.starterLvl, catches: G.caughtRun,
    bosses: (G.runStats && G.runStats.bossesDefeated) || 0,
    path: s.path || null, rift: !!(G.secret && G.secret.completed),
    playT: Math.round(G.playT || 0),
  };
  saveStore(storeKey('victory'), VICTORY_REC);
  // the night sky pre-shatters into FEW, LARGE, deliberate glass shards —
  // this is a set piece, not a particle burst (deterministic, no Date/random)
  const shards = [];
  for (let i = 0; i < 40; i++) {
    const h1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(i * 78.233) * 12543.8567) % 1;
    shards.push({
      u: h1, v: h2 * 0.8, // screen-fraction position
      vx: (h1 - 0.5) * 60, vy: 40 + h2 * 130, rot: h1 * Math.PI, vr: (h2 - 0.5) * 1.6,
      r: 26 + h1 * 60, sides: 3 + Math.floor(h2 * 3),
    });
  }
  G.ending = { t: 0, beat: 1, seenBefore, shards, sfx: {}, done: false };
  G.state = 'ending'; G.stateT = 0;
}

// ============================================================
//  THE VOYAGE (2026-12-12) — a ~3s journey-map beat between realms
// ============================================================
// After a realm's finale, once the Forge decision is made, the run takes a
// breath: a dark map of the nine realms, the vessel travelling the route to
// the next one, that realm's name. It is PURE PRESENTATION laid over a stage
// that is already BUILT: every post-decision advance goes through
// enterNextStage(), which builds the stage (and so writes the region
// checkpoint) and serves exactly as before, THEN holds the serve/play state
// behind G.voyage. update() returns before it touches anything while the
// voyage runs (no G.time, no timers, no gameRand), so the checkpoint, the RNG
// stream and the sim are bit-identical with and without it. Real journeys
// only — never trials, dailies, BOSS RUSH, the TIME SPIRAL, or stage 27 (the
// Dormant under the headless suite unless a test opts in (__SUITE_VOYAGE).
const VOYAGE_DUR = 3.0;     // auto-advance (sim seconds of update())
const VOYAGE_SKIP_DWELL = 0.3; // the tap that installed the Forge pick can't skip it unseen
function voyageEligible() {
  if (!SKIN || SKIN.id === 'pokemon') return false;
  if (typeof window !== 'undefined' && window.__SUITE && !window.__SUITE_VOYAGE) return false;
  if (G.trial || G.daily || G.rush || G.ending || G.recoveryDraft) return false;
  if (G.state !== 'serve' && G.state !== 'play') return false;
  const lvl = G.level;
  return lvl >= 4 && lvl <= 25 && stageIdx(lvl) === 0; // the first stage of realms 2–9
}
// the ONE post-decision level advance: build + serve (unchanged), then the
// voyage if this advance crossed into a new realm on a real journey
function enterNextStage() {
  buildLevel(G.level);
  serve();
  if (!beginVoyage()) beginProve(); // THE PROVING SHOT: the pick performs once before the stage runs
}
function beginVoyage() {
  if (!voyageEligible()) return false;
  const to = regionIdx(G.level);
  G.voyage = { offer:huntOffer(), from: Math.max(0, to - 1), to, t: 0, back: G.state, backT: G.stateT };
  G.state = 'voyage'; G.stateT = 0;
  if(G.voyage.offer) a11yAnnounce('Press H to hunt a stronger marked enemy for a bonus. Space skips.',true);
  return true;
}
function updateVoyage(dt) {
  const V = G.voyage;
  if (!V) { G.state = G.mode === 'classic' && G.balls.length ? 'serve' : 'play'; return; }
  V.t += dt;
  if (typeof musicTick === 'function') musicTick(); // the new realm's song begins under the map
  if (V.t >= VOYAGE_DUR) endVoyage();
}
// hand the held stage back exactly as it was built
function endVoyage() {
  const V = G.voyage;
  if (!V) return;
  G.voyage = null;
  G.state = V.back === 'serve' ? 'serve' : 'play';
  G.stateT = V.backT;
  beginProve(); // a Forge pick proves itself once the map has parted
}
function skipVoyage() {
  if (G.state !== 'voyage' || !G.voyage || G.voyage.t < VOYAGE_SKIP_DWELL) return false;
  endVoyage();
  return true;
}
// beat boundaries in seconds — beat 5 holds until the player chooses
const ENDING_BEATS = [3, 8, 19, 27, 33];
// the explicit New Game+ choice: the old post-27 loop, now opt-in
function beginTimeSpiral() {
  G.ending = null;
  G.level = 28;
  G.state = 'upgrade'; G.stateT = 0;
  G.clearedStage = 2;
  rollUpgradeChoices();
  upgradeTreeOpen = false; // AFT-009R P4: cards are the one installation surface
  if (upgradeTreeOpen) syncTreeSelectionToDraft();
  draftSel = null; G.rerolled = false;
  setAnnounce('warp', '#d780ff', 'TIME SPIRAL', 'THE JOURNEY LOOPS — HARDER SKIES AHEAD', 3.2);
}
// shared geometry: render draws these, input hit-tests them
function endingButtons() {
  const w = Math.min(240, W * 0.42), h = 46, gap = 14;
  const y = H * 0.84;
  return {
    spiral: { x: W / 2 - w - gap / 2, y, w, h },
    title: { x: W / 2 + gap / 2, y, w, h },
  };
}

// Optional map contracts use their own hash, leaving the campaign stream
// and the default three-second voyage exactly where they were.
function journeyRewards() {
  return aetherRules() && !G.trial && !G.rush && !G.daily && !G.cheated;
}
function huntTarget(seed) {
  const pool=G.bricks.filter(b=>!b.dead && !b.dormant && !b.friendly && !b.barrier &&
    !b.isBoss && !b.subBoss && !b.crosser && !b.reinf && b.hp>0 && b.hp<90);
  return pool[seed%pool.length];
}
function huntOffer() {
  if (!journeyRewards() || stageIdx(G.level)!==0 || G.level<4 || G.level>25) return null;
  const seed=hashSeed([G.runSeed || dailyDateKey(),G.level,G.mode].join('/'));
  return huntTarget(seed) ? {seed,level:G.level,done:false} : null;
}
function huntLimit(h) { return (G.mode==='classic'?24:14)+(h.seed%3)*3; }
function applyHunt() {
  const h=G.hunt;
  if(!h || h.done || !journeyRewards() || h.level!==G.level)return;
  const target=huntTarget(h.seed);
  if(!target || target.marked)return;
  target.marked=true;
  target.hp=target.maxHp=Math.ceil(target.hp*1.35)+1;
}
function acceptHunt() {
  const V=G.voyage;
  if (!journeyRewards() || G.state!=='voyage' || !V?.offer || V.t<VOYAGE_SKIP_DWELL) return false;
  G.hunt=V.offer;
  applyHunt();
  saveCheckpoint();
  endVoyage();
  a11yAnnounce('Hunt accepted. Defeat the crowned enemy within '+huntLimit(G.hunt)+' seconds.',true);
  return true;
}
function payHunt(br) {
  const h=G.hunt;
  if(!br.marked || !h || h.level!==G.level || h.done || !journeyRewards())return;
  h.done=true;
  if((statsCur()?.t||0)>huntLimit(h))return;
  h.won=true;
  const flawless=Object.keys(statsCur()?.dmgInBy||{}).length===0;
  const bonus=flawless?900:500;
  G.score+=bonus;
  const focus=G.focus<3;
  if(focus)G.focus++;
  const label=(flawless?'FLAWLESS HUNT':'HUNT WON')+' +'+bonus+(focus?' · +1 FOCUS':'');
  addFloater(W/2,shipY()-60,label,'#ffda73',14);
  a11yAnnounce(label,true);
}
function recordJourneySplit(R) {
  if(!journeyRewards() || !R || !(R.t>0))return;
  R.techCount=G.tech?.count || 0;
  R.huntWon=!!G.hunt?.won;
  // Never call a resumed last round a record for an entire stage.
  if(G.runStats?.levels?.some(l=>l.lv===R.lvl && l.knockout))return;
  const key=R.lvl+'/'+G.mode+'/'+SETTINGS.preset+(G.hunt?'/hunt':'');
  const raw=loadStore(storeKey('splits'),'{}');
  const times=raw && typeof raw==='object' && !Array.isArray(raw)?raw:{};
  const prev=Number(times[key]);
  if(!(prev>0) || R.t<prev) {
    times[key]=R.t;
    saveStore(storeKey('splits'),times);
    R.record=prev>0;
  }
}
