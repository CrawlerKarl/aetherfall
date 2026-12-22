'use strict';
// ============================================================
//  SKIN REGISTRY (Round S1) — a SKIN owns presentation + world data
//  (names, strings, rosters, boss identities, art); the ENGINE owns
//  mechanics (type keys, effectiveness, modes, presets, paths, the
//  upgrade web) and is shared by every skin. docs/ORIGINAL_SKIN_PLAN.md
//  is the approved design; docs/S1_SKIN_SPINE_DESIGN.md the S1 spec.
//
//  Load order matters: this file parses AFTER config.js (it needs
//  skin stays bit-identical to the pre-skin game). Any skin missing a
//
//  keeps the LEGACY bare key names (pkbrk-run, pkbrk-dex, …) so every
//  existing save keeps working with zero migration; other skins get
//  pkbrk-<skin>-<base>. Global keys (settings/music/v) never call
//  storeKey. Switching skins reloads the page — no live swap.
// ============================================================

const SKIN_QS = new URLSearchParams(location.search).get('skin');

const SKINS = {
  // S1 stub — exists so per-skin isolation is testable. Content lands in
  // rounds S2+ (classes/world/bosses/art); until then every table
  aetherfall: {
    id: 'aetherfall',
    brand: 'AETHERFALL', // the world IS the brand (release identity, 2026-07-21)
    edition: 'AETHERFALL EDITION', tag: 'MAGIC MEETS MACHINE', accent: '#7fe3ff',
    starterOrder: ['fire', 'water', 'grass', 'electric', 'normal', 'flying',
      'ice', 'fighting', 'poison', 'ground', 'psychic', 'bug',
      'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'],
  },
  // RESKINS OF AETHERFALL: `base` means "AETHERFALL's rules and menus under
  // another name and look". The stub registers the edition; its own file calls
  // adoptAetherfall(id, …) after aetherfall.js to fill it.
  kistorm: { id: 'kistorm', base: 'aetherfall', brand: 'KI STORM', edition: 'KI STORM EDITION',
    tag: 'MARTIAL ARTS SKY BATTLES', accent: '#ffa62b' },
  junkyard: { id: 'junkyard', base: 'aetherfall', brand: 'ORBIT JUNKIE', edition: 'ORBIT JUNKIE EDITION',
    tag: 'ALIENS, SPARKS, OPEN SPACE', accent: '#7dff5a' },
};

// The registry is SHIP-SHAPE at any membership: a build that registers only
function defaultSkinId() { return SKINS.pokemon ? 'pokemon' : Object.keys(SKINS)[0]; }
function activeSkinId() {
  const id = SKIN_QS || SETTINGS.skin || defaultSkinId();
  return SKINS[id] ? id : defaultSkinId();
}
let SKIN = SKINS[activeSkinId()];
// settings validation lives HERE, not config.js — config parses before
// SKINS exists. (The ?skin= override is transient and never saved.)
if (!SKINS[SETTINGS.skin]) SETTINGS.skin = defaultSkinId();

// THE RULES GATE: AETHERFALL and every edition built on it (merges, the five
// elements, skill windows, hunts, the voyage, its menus). A gate that means
// "this PAINTED ART" (skeleton rigs, realm plates, flyovers, weapon PNGs)
// still tests SKIN.id === 'aetherfall'.
function aetherRules() { return SKIN.id === 'aetherfall' || SKIN.base === 'aetherfall'; }

// Fill a reskin from AETHERFALL's finished tables, then lay its own over them.
// Tables are shared by reference: a reskin REPLACES a table, never edits one.
function adoptAetherfall(id, own) {
  const S = SKINS[id], keep = { id: S.id, base: S.base, brand: S.brand, edition: S.edition, tag: S.tag, accent: S.accent, cover: own.cover || null };
  // spriteMaker & co. arrive later (aetherart.js) and belong to that art
  Object.assign(S, SKINS.aetherfall, { weaponArt: null }, own, keep);
  S.bossOnlyIds = new Set(S.gens.flatMap(g => [g.boss.id,
    ...(g.gauntlet ? [...g.gauntlet.subs.map(([i]) => i), g.gauntlet.myth[0]] : [])]));
  return S;
}

// SKIN.art — optional draw hooks. Each returns true when it drew, so a skin
// may own any subset and the engine's art covers the rest. Render-only: a
// hook reads the sim, writes nothing back and never calls gameRand().
//   backdrop(realmIdx, stageIdx, onMenu)   the whole sky, menus included
//   actor(br, img)                         → the canvas to draw for an enemy
//   pilot(x, y, size, {preview, atk, tilt, col, mega, dim})
//   bolt(L) · enemyShot(s, kind, col, r, heading)   one projectile
//   vista(realmIdx, rect, dim)             a world seen through a window (menus)
//   flyer(id, x, y, size, t)               the hero in flight on a menu
//   glaive(color) · drop(p)                baked canvas / one falling pickup
//   (SKINS[id].cover(rect, t, barH), beside `art`, paints the edition's card in
//   the skin chooser; it runs under ANY skin, so it may not read SKIN.)
//   alien(br, x, y)                        one free-flying enemy, whole body
//   hud(BL)                                score, title and health in the top bar
//   overlay()                              over the world and HUD, under menus
//
// SKIN.buildWave / spawnFlight / flightPath — a skin may AUTHOR the flight
// game's ordinary waves (sim: deterministic). Its riders carry
// flight.kind 'skin' + free: true and own their spacing (no solver).
// SKIN.moreFlights(lvl) — extra reinforcement flights in an ordinary stage.
// SKIN.waveFire(lvl) — ordinary flight waves shoot this many times as often.
// SKIN.introMute (Set) — introduction-schedule keys that never open.
// SKIN.fixedShip — the ship stays on the bottom line in ordinary waves.
//   blade(color) → sprite for BLADE RING
// SKIN.bareShip — no upgrade chips racked under the ship (the build strip has them).
// SKIN.heroPicks + pickTabs {names, colors, at, choose(i)} — a short hero row,
//   with a tab per set of heroes above it.
// SKIN.quietStages — no stage-name card, no big combo call-outs.
function skinArt(hook) { return (SKIN.art && SKIN.art[hook]) || null; }

// THE LAST WORD ON SCREEN. Lots of shared UI copy is a literal at its draw
// site, out of SKIN.lexicon's reach. A reskin may carry `screenLexicon`
// (ordered [regex, replacement], idempotent): every string the main canvas
// measures or paints passes through it once, memoised. Call after adopting.
const SCREEN_VOICE = { raw: false, flush() {} }; // raw: say it exactly as written (the skin chooser)
function installScreenVoice(rules) {
  if (typeof CanvasRenderingContext2D === 'undefined') return;
  const memo = new Map();
  SCREEN_VOICE.flush = () => memo.clear(); // the rules' answers changed
  const say = s => {
    if (typeof s !== 'string' || SCREEN_VOICE.raw) return s;
    let r = memo.get(s);
    if (r === undefined) {
      r = s;
      for (const [re, to] of rules) r = r.replace(re, to);
      if (memo.size > 3000) memo.clear();
      memo.set(s, r);
    }
    return r;
  };
  for (const fn of ['fillText', 'strokeText', 'measureText']) {
    const raw = ctx[fn];
    ctx[fn] = function (s, ...rest) { return raw.call(ctx, say(s), ...rest); };
  }
}

// per-skin storage keys — see the header comment for the legacy rule
function storeKey(base) {
  return SKIN.id === 'pokemon' ? 'pkbrk-' + base : 'pkbrk-' + SKIN.id + '-' + base;
}

// The 18 starter keys are ENGINE vocabulary (they are the type keys —
// storage-stable, shared by every skin). Only labels/order are skin.
const STARTER_KEYS = ['fire', 'water', 'grass', 'electric', 'normal', 'flying',
  'ice', 'fighting', 'poison', 'ground', 'psychic', 'bug',
  'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];
if (SETTINGS.starter !== 'none' && !STARTER_KEYS.includes(SETTINGS.starter)) SETTINGS.starter = 'none';
if (SETTINGS.affinity !== 'light' && SETTINGS.affinity !== 'dark' && SETTINGS.affinity !== 'none') SETTINGS.affinity = null; // AFT-023: 'none' = the explicit UNSWORN choice (null = not yet decided)

// Runtime replacement for the old STARTERS literal: the setup grid's
// [{key,label}] list, derived from the active skin's roster tables.
// Cached — skin tables never change after assembly.
let _skinStarterCache = null;
function skinStarters() {
  if (!_skinStarterCache) {
    _skinStarterCache = SKIN.starterOrder.map(k => ({ key: k, label: SKIN.starterMon[k].names[0] }));
  }
  return _skinStarterCache;
}

// the title-screen edition pill: render (drawMenuRedesign) writes its live
// rect each frame; input hit-tests it and opens the chooser (chooser.js).
let skinPillRect = null;
// a single-skin build has nothing to toggle — render skips the pill and
// input never sees a rect
function skinToggleAvailable() { return Object.keys(SKINS).length > 1; }

// disciplines awaken/upgrade/synthesize (per-class discipline verb).
function skinEvolveVerb(starterKey) {
  const c = SKIN.classes && SKIN.classes[starterKey];
  if (c && SKIN.disciplines && SKIN.disciplines[c.d]) return SKIN.disciplines[c.d].verb;
  return 'EVOLVED INTO';
}

// data.js tail calls this once, after every table literal is defined:
// skin so a stub skin is always complete (isolation without content).
function assembleSkins(tables) {
  if (SKINS.pokemon) Object.assign(SKINS.pokemon, tables);
  for (const s of Object.values(SKINS)) {
    if (s === SKINS.pokemon) continue;
    for (const k of Object.keys(tables)) if (!(k in s)) s[k] = tables[k];
  }
  // per-skin derived sets refresh from each skin's OWN gens (a skin with
  // its own world must never inherit another skin's boss-only id space).
  // A skin whose world tables load LATER (aetherfall refreshes its own set
  // at load) may not have gens yet when defaults are engine-only.
  for (const s of Object.values(SKINS)) {
    if (!s.gens) continue;
    s.bossOnlyIds = new Set(s.gens.flatMap(g => [
      g.boss.id,
      ...(g.gauntlet ? g.gauntlet.subs.map(([id]) => id) : []),
      ...(g.gauntlet ? [g.gauntlet.myth[0]] : []),
    ]));
  }
}
