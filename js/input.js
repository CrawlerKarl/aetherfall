'use strict';
// ============================================================
//  INPUT
// ============================================================
let mouseX = window.innerWidth / 2, lastMouseY = window.innerHeight / 2;
let paddleTouchId = null;

// on-screen buttons for touch play: drag anywhere moves the paddle,
// FIRE shoots, MEGA unleashes, plus pause & sound in the top corner
function touchButtons() {
  // keep the thumb pads well clear of the very bottom edge — mobile browsers
  // park a toolbar / home indicator there and were clipping the FIRE ring off
  // the bottom of the screen. Anchor the pads a comfortable margin above FLOOR.
  const base = FLOOR() - 34, scale = SETTINGS.buttonScale || 1;
  const left = !!SETTINGS.leftHanded;
  // side/top safe-area insets keep every control clear of notches and
  // rounded landscape corners, matching the existing bottom treatment
  const edge = n => left ? n + SAFE_L : W - n - SAFE_R;
  // AFT-021 P2: ONE top corner target — pause. The sound toggle moved to the
  // pause screen (it was a second large circle floating over the formation
  // zone; live combat keeps only what live combat needs).
  // AFT-030 (HUD rebuild): the two thumb pads share ONE centre line (the
  // dock grid), and pause lives IN the top bar's right end (render.js
  // hudBarLayout reads this rect; HP sits left of it).
  const armed = blasterArmed();
  const pr = Math.min(24, 22 * scale);
  const b = {
    // beside FIRE — or, in CLASSIC (no FIRE pad), in FIRE's own corner slot
    // (the gap scales with the pads, so their captions never run together)
    mega:  { x: edge(armed ? 58 + 72 * scale + 16 : 58), y: base - 42, r: 30 * scale },
    // AFT-022 F3: pause NEVER mirrors. Only the lower thumb pads follow
    // handedness — the upper-LEFT column belongs to score/COMBO/RIFT KEY and
    // the objective band, and a mirrored pause circle sat right on top of
    // them. Pause is a rare deliberate reach, not a thumb control; the
    // upper-right slot of the top bar is reserved for it in every layout,
    // so left- and right-handed play share one top row.
    pause: { x: W - SAFE_R - 12 - pr, y: 24 + SAFE_T, r: pr }, // ≥44 px visible target at scale 1
  };
  // FIRE only when the blaster is armed — CLASSIC has none until you earn it,
  // and the ball is launched by tapping the playfield, not this pad. In the
  // shooter modes this ONE pad also charges when held, so there is no separate
  // CHARGE pad and the other thumb is free to fly/steer.
  if (armed) b.fire = { x: edge(58), y: base - 42, r: 42 * scale };
  return b;
}
function inCircle(x, y, b, slop = 8) { return Math.hypot(x - b.x, y - b.y) < b.r + slop; }

window.addEventListener('mousemove', e => {
  // A touch tap can be followed by a synthetic mousemove at the same spot.
  // Ignore that replay too (not just the later mousedown), otherwise tapping
  // FIRE can move the Space Junkie pilot to the button before it shoots.
  if (performance.now() - lastTouchT < 900) return;
  mouseX = e.clientX; lastMouseY = e.clientY;
  if (dragSlider >= 0) setSliderFromX(dragSlider, e.clientX);
  if (treeDrag && treeDrag.id === 'mouse') {
    if (!upgradeTreeOpen || G.state !== 'upgrade') { treeDrag = null; return; }
    const dx = e.clientX - treeDrag.x, dy = e.clientY - treeDrag.y;
    if (treeDrag.moved || Math.hypot(dx, dy) >= 7) {
      treeDrag.moved = true;
      if (treeListMode) {
        const T2 = upgradeTreeLayout();
        const LL2 = treeListLayout(T2);
        treeListScroll = Math.max(0, Math.min(LL2.maxScroll(treeListEntries().length), (treeDrag.ls || 0) - dy));
      } else {
        treePan.x = treeDrag.sx + dx;
        treePan.y = treeDrag.sy + dy;
      }
    }
  }
});
window.addEventListener('mouseup', () => { if (dragSlider >= 0) { dragSlider = -1; saveSettings(); } });
// mobile browsers replay taps as synthetic mouse events ~300ms later — that
// ghost click was instantly UN-pausing right after the pause button paused.
// Any recent touch mutes the mouse path entirely.
let lastTouchT = -9999;
// Desktop left-click and CLASSIC's earned touch blaster can repeat while held.
// Shooter-mode touch uses the tap-or-hold intent path below instead.
let fireHeld = false, fireTouchId = null;
let chargeHeld = false, chargeTouchId = null; // charge a big shot (right-click / Shift / hold FIRE)
// One thumb does it all in shooter modes: release a quick FIRE-pad tap for one
// normal shot, or keep holding past this short intent threshold to charge. The
// threshold prevents ordinary taps from becoming tiny accidental charge shots.
let touchFirePendingId = null, touchFirePendingT = 0;
// AFT-021 P4: 180ms (was 220) — the hold now CREDITS its elapsed time into
// the charge at promotion, so the threshold only decides tap-vs-hold intent,
// never delays the arc. 160–200ms is the plan's target band; press-down
// visual feedback fires immediately. FIRE itself is deliberately silent in
// the essential-only haptic model.
const TOUCH_CHARGE_HOLD_MS = 180;
// AFT-021: the INPUT CLOCK — the one wall-time source for tap-vs-hold intent.
// Mockable (inputClockOverride) so the suite can drive deterministic hold
// timings at any simulated frame rate; identical to performance.now() in play.
let inputClockOverride = null;
function inputNow() { return inputClockOverride != null ? inputClockOverride : performance.now(); }
const uiTouchIds = new Set(); // touches claimed by on-screen buttons
// Pin the steering target to the player's current position whenever a UI pad
// claims a touch. This also neutralizes any pointer replay that arrived just
// before touchstart; a FIRE tap can never become a movement command.
function claimUiTouch(id, x = null, y = null, label = '') {
  uiTouchIds.add(id);
  if (x != null && y != null) {
    G.uiTouchPulse = { x, y, label, t: 0.38, max: 0.38 };
    // FIRE is a gameplay trigger, not a UI decision: manual tapping must
    // never turn into per-shot vibration. The visual press pulse remains.
    if (label !== 'FIRE') haptic('ui');
  }
  if (paddleTouchId !== null || !G.paddle) return;
  mouseX = G.paddle.x;
  if (G.mode === 'junkie') lastMouseY = G.shipYv + (IS_TOUCH ? 85 : 0);
}
window.addEventListener('mousedown', e => {
  if (performance.now() - lastTouchT < 900) return;
  if (e.button === 2) { // right button = CHARGE (blaster mode)
    // AFT-010 toggle-charge: press toggles instead of holding
    if (SETTINGS.toggleCharge) chargeHeld = !(chargeHeld || G.charge > 0);
    else chargeHeld = true;
    audio();
    return;
  }
  if (G.state === 'upgrade' && upgradeTreeOpen) {
    const T = upgradeTreeLayout();
    if (inRect(e.clientX, e.clientY, T.map)) {
      treeDrag = { x: e.clientX, y: e.clientY, sx: treePan.x, sy: treePan.y, ls: treeListScroll, id: 'mouse', moved: false };
      return;
    }
  }
  if (G.state === 'voyage') { onPress(e.clientX, e.clientY); return; } // a skip is never a held trigger
  if (G.prove && !G.tip && !G.reveal) { audio(); skipProve(); return; } // THE PROVING SHOT: a press skips it, never fires
  fireHeld = true;
  onPress(e.clientX, e.clientY);
  if (treeDrag && treeDrag.id == null) treeDrag.id = 'mouse';
});
window.addEventListener('mouseup', e => {
  if (e.button === 2) { if (!SETTINGS.toggleCharge) chargeHeld = false; return; }
  fireHeld = false;
  uiRelease();
  if (treeDrag && treeDrag.id === 'mouse') {
    const tap = !treeDrag.moved, tx = treeDrag.x, ty = treeDrag.y;
    treeDrag = null;
    if (tap) onPress(tx, ty);
  }
});
// right-click charges instead of opening the context menu during play
window.addEventListener('contextmenu', e => {
  if (G.state === 'play' || G.state === 'serve') e.preventDefault();
});
window.addEventListener('keyup', e => {
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !SETTINGS.toggleCharge) chargeHeld = false;
});
window.addEventListener('wheel', e => {
  if (G.state === 'upgrade' && upgradeTreeOpen) {
    const T = upgradeTreeLayout();
    if (inRect(e.clientX, e.clientY, T.map)) {
      setTreeZoomAt(e.clientX, e.clientY, treeZoom * Math.exp(-e.deltaY * 0.0015));
      e.preventDefault();
      return;
    }
  }
  if (G.state === 'dex') dexScroll = Math.max(0, dexScroll + e.deltaY);
}, { passive: false });

window.addEventListener('touchstart', e => {
  audio();
  lastTouchT = performance.now();
  if (G.reveal) { revealSkip(); e.preventDefault(); return; } // AFT-002 modal
  if (G.tip) { const t0 = e.changedTouches[0]; if (t0) tipPress(t0.clientX, t0.clientY); e.preventDefault(); return; } // THE FIELD GUIDE owns the tap
  if (G.prove) { skipProve(); e.preventDefault(); return; } // THE PROVING SHOT: a tap skips it (after a dwell), never steers or fires
  for (const t of e.changedTouches) {
    const x = t.clientX, y = t.clientY;
    if (G.state === 'upgrade' && upgradeTreeOpen) {
      const T = upgradeTreeLayout();
      if (inRect(x, y, T.map)) {
        treeTouches.set(t.identifier, { x, y, startX: x, startY: y });
        if (treeTouches.size === 1) {
          treeDrag = { x, y, sx: treePan.x, sy: treePan.y, ls: treeListScroll, id: t.identifier, moved: false };
        } else {
          const pts = Array.from(treeTouches.entries()).slice(0, 2);
          const a = pts[0][1], b = pts[1][1];
          const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2;
          const mx = T.map.x + T.map.w / 2, my = T.map.y + T.map.h / 2 + (T.sideDetail ? 4 : 0);
          treePinch = { ids: [pts[0][0], pts[1][0]], dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
            zoom: treeZoom, worldX: (midX - (mx + treePan.x)) / treeZoom,
            worldY: (midY - (my + treePan.y)) / treeZoom };
          treeDrag = null;
        }
        e.preventDefault();
        continue;
      }
    }
    if (G.state === 'play' || G.state === 'serve') {
      if (paused) { // pause screen is modal — route taps through onPress
        onPress(x, y);
        claimUiTouch(t.identifier);
        continue;
      }
      const B = touchButtons();
      // touches that land on a button are UI touches — they must never be
      // adopted as paddle control, even if the finger wiggles (that was
      // yanking the paddle to the FIRE button's side of the screen)
      if (B.fire && inCircle(x, y, B.fire, 22)) {
        claimUiTouch(t.identifier, B.fire.x, B.fire.y, 'FIRE');
        if (G.mode !== 'classic' && G.state === 'play') {
          // AFT-010 TOGGLE-CHARGE: no sustained hold required — one tap
          // starts the charge, the next releases it. The release rides the
          // normal update.js release branch (chargeHeld drops with charge
          // banked), so power/pierce/resonance/heat behave identically to a
          // held charge, and the three pause/visibility disarm sites cover
          // this mode for free because it lives entirely on chargeHeld.
          // chargeTouchId stays null on purpose: the charge belongs to no
          // finger, so touchend/touchcancel never auto-release it.
          if (SETTINGS.toggleCharge) {
            if (chargeHeld || G.charge > 0) chargeHeld = false;
            else chargeHeld = true;
          } else if (touchFirePendingId === null && chargeTouchId === null) {
            // Delay only shooter-mode touch fire long enough to distinguish a
            // tap from a hold. A second finger cannot steal an active FIRE touch.
            touchFirePendingId = t.identifier;
            touchFirePendingT = inputNow();
          }
        } else {
          // CLASSIC (and serve launch) keep their immediate press/held-fire
          // behavior exactly as before.
          fireAction(); fireHeld = true; fireTouchId = t.identifier;
        }
        continue;
      }
      if (inCircle(x, y, B.mega, 12)) { tryMega(); claimUiTouch(t.identifier, B.mega.x, B.mega.y, 'MEGA'); continue; }
      if (inCircle(x, y, B.pause, 10)) { togglePause(); claimUiTouch(t.identifier, B.pause.x, B.pause.y, 'PAUSE'); continue; }
      // near-miss dead zone: a fumbled tap AROUND a button is swallowed
      // outright — under no circumstances does it become paddle control
      if ((B.fire && inCircle(x, y, B.fire, 64)) || inCircle(x, y, B.mega, 42) ||
          inCircle(x, y, B.pause, 30)) {
        claimUiTouch(t.identifier);
        continue;
      }
      // everything else is paddle control — and launches during serve
      paddleTouchId = t.identifier;
      mouseX = x; lastMouseY = y;
      if (G.state === 'serve') fireAction();
    } else if (G.state === 'dex') {
      dexDragY = y; dexDragStart = y;
      onPressDexTapPending = { x, y };
    } else {
      mouseX = x; lastMouseY = y;
      onPress(x, y);
      // a constellation drag begun by this touch belongs to this touch
      if (treeDrag && treeDrag.id == null) treeDrag.id = t.identifier;
    }
  }
}, { passive: false });
let onPressDexTapPending = null;
// ---- CODEX DETAIL (the gallery): tap a recorded entry to open a full-size
// portrait with a RADIANT toggle. Render writes the rects, input reads them.
let dexDetail = null;      // { id, radiant } or null
let dexCellRects = [];     // written by drawDex each frame (visible cells)
let dexDetailRects = null; // written by the detail overlay each frame
function dexRecordedOrder() {
  const out = [];
  for (const g of SKIN.gens) for (const id of regionRoster(g)) if (DEX.has(id)) out.push(id);
  return out;
}
function stepDexDetail(dir) {
  const order = dexRecordedOrder();
  if (!order.length || !dexDetail) return;
  const i = Math.max(0, order.indexOf(dexDetail.id));
  const id = order[(i + dir + order.length) % order.length];
  dexDetail = { id, radiant: dexDetail.radiant && DEXS.has(id) };
  SFX.uiSelect();
}
// ---- AFT-013: the codex TABS + BOSS DOSSIERS. Render and input share the
// geometry below (dexHeadLayout / dossierListLayout / dossierPageLayout);
// render writes the per-frame tile + page rects, input reads them.
let dexTab = 'grid';         // 'grid' (the collection) | 'boss' (dossiers)
let dossierDetail = null;    // { key } or null
let dossierTileRects = [];   // written by drawDossierList each frame
let dossierPageRects = null; // written by drawDossierPage each frame
function dexHeadLayout() {
  const compact = H < 520;
  const tabH = compact ? 28 : 32, tabY = compact ? 96 : 132;
  const gap = 8, tw = Math.min(200, (W - 40 - gap) / 2), x0 = W / 2 - tw - gap / 2;
  return {
    compact, titleY: compact ? 30 : 44, tallyY: compact ? 58 : 82,
    researchY: compact ? 75 : 104, barY: compact ? 85 : 118,
    tabs: [{ x: x0, y: tabY, w: tw, h: tabH }, { x: x0 + tw + gap, y: tabY, w: tw, h: tabH }],
    top: tabY + tabH + 10,
  };
}
// one realm row per region: header (realm · finale title · tally), then the
// cast left→right — sentinels, the LEGENDARY (larger), the mythic, secret
function dossierListLayout() {
  const HL = dexHeadLayout();
  const gw = Math.min(W - 24, 980), x0 = W / 2 - gw / 2;
  const gap = W < 500 ? 5 : 8;
  const s = Math.round(Math.max(44, Math.min(W < 500 ? 84 : 104, (gw - gap * 5) / 6.3, (H - HL.top) * 0.26)));
  const ls = Math.round(s * 1.3);
  const labelH = 22, headH = 46;
  const rowH = headH + ls + labelH + 16;
  const rowY = r => HL.top + r * rowH - dexScroll;
  const tiles = (cast, r) => {
    const ws = cast.map(c => (c.role === 'legendary' ? ls : s));
    const total = ws.reduce((a, b) => a + b, 0) + gap * (cast.length - 1);
    let x = W / 2 - total / 2;
    const y0 = rowY(r) + headH;
    return cast.map((c, i) => {
      const w = ws[i];
      const t = { key: c.key, x, y: y0 + (ls - w), w, h: w + labelH };
      x += w + gap;
      return t;
    });
  };
  const contentH = SKIN.gens.length * rowH;
  return { HL, gw, x0, s, ls, gap, labelH, headH, rowH, rowY, tiles,
    maxScroll: Math.max(0, contentH - (H - HL.top - 24)) };
}
// the dossier page: portrait-first card. Portrait stacks the info BELOW the
// art; landscape puts it BESIDE the art. The bottom row carries ‹ / ›.
function dossierPageLayout() {
  const side = W > H * 1.15 && W >= 600;
  const cw = Math.min(W - 16, side ? 1000 : 560), ch = Math.min(H - 16, side ? 660 : 880);
  const cx = W / 2 - cw / 2, cy = H / 2 - ch / 2;
  const pad = side ? 18 : 14, aw = 40;
  const bottom = { y: cy + ch - aw - 10, h: aw };
  let art, info;
  if (side) {
    const sp = Math.max(120, Math.min(ch - pad * 2 - aw - 10, cw * 0.42, 460));
    art = { x: cx + pad, y: cy + pad + Math.max(0, (bottom.y - cy - pad * 2 - sp) / 2), w: sp, h: sp };
    const ix = art.x + sp + pad;
    info = { x: ix, y: cy + pad, w: cx + cw - pad - ix, h: bottom.y - cy - pad - 6 };
  } else {
    const sp = Math.max(110, Math.min(cw - pad * 2, Math.max(ch * 0.34, ch - 430), 360));
    art = { x: W / 2 - sp / 2, y: cy + pad, w: sp, h: sp };
    info = { x: cx + pad, y: art.y + sp + 8, w: cw - pad * 2, h: bottom.y - (art.y + sp + 8) - 6 };
  }
  return {
    side, card: { x: cx, y: cy, w: cw, h: ch }, art, info,
    prev: { x: cx + 10, y: bottom.y, w: aw, h: aw },
    next: { x: cx + cw - aw - 10, y: bottom.y, w: aw, h: aw },
    hint: { x: cx + aw + 20, y: bottom.y, w: cw - aw * 2 - 40, h: aw },
  };
}
function stepDossier(dir) {
  const order = bossDossierSeenOrder();
  if (!order.length || !dossierDetail) return;
  const i = Math.max(0, order.indexOf(dossierDetail.key));
  dossierDetail = { key: order[(i + dir + order.length) % order.length] };
  SFX.uiSelect();
}
window.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    const p = treeTouches.get(t.identifier);
    if (p) { p.x = t.clientX; p.y = t.clientY; }
  }
  if (treePinch && upgradeTreeOpen && G.state === 'upgrade') {
    const a = treeTouches.get(treePinch.ids[0]), b = treeTouches.get(treePinch.ids[1]);
    if (a && b) {
      const T = upgradeTreeLayout();
      const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2;
      treeZoom = Math.max(0.65, Math.min(1.85,
        treePinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / treePinch.dist));
      const mx = T.map.x + T.map.w / 2, my = T.map.y + T.map.h / 2 + (T.sideDetail ? 4 : 0);
      treePan.x = midX - mx - treePinch.worldX * treeZoom;
      treePan.y = midY - my - treePinch.worldY * treeZoom;
      upgradeTreeLayout();
      e.preventDefault();
      return;
    }
  }
  for (const t of e.changedTouches) {
    if (uiTouchIds.has(t.identifier)) { claimUiTouch(t.identifier); continue; } // button touches never steer
    if (treeDrag && t.identifier === treeDrag.id) { // pan the constellation
      if (!upgradeTreeOpen || G.state !== 'upgrade') { treeDrag = null; continue; }
      const dx = t.clientX - treeDrag.x, dy = t.clientY - treeDrag.y;
      if (treeDrag.moved || Math.hypot(dx, dy) >= 7) {
        treeDrag.moved = true;
        if (treeListMode) { // AFT-009R P4: list mode scrolls, never pans
          const T2 = upgradeTreeLayout();
          const LL2 = treeListLayout(T2);
          treeListScroll = Math.max(0, Math.min(LL2.maxScroll(treeListEntries().length), (treeDrag.ls || 0) - dy));
        } else {
          treePan.x = treeDrag.sx + dx;
          treePan.y = treeDrag.sy + dy;
        }
      }
      continue;
    }
    if (G.state === 'dex' && dexDragY != null) {
      dexScroll = Math.max(0, dexScroll - (t.clientY - dexDragY));
      dexDragY = t.clientY;
      continue;
    }
    if (paddleTouchId === null || t.identifier === paddleTouchId) {
      mouseX = t.clientX; lastMouseY = t.clientY;
      if (dragSlider >= 0) setSliderFromX(dragSlider, t.clientX);
    }
  }
  e.preventDefault();
}, { passive: false });
window.addEventListener('touchend', e => {
  lastTouchT = performance.now();
  uiRelease();
  let endedPinch = false;
  for (const t of e.changedTouches) {
    if (treeTouches.has(t.identifier)) {
      treeTouches.delete(t.identifier);
      if (treePinch && treePinch.ids.includes(t.identifier)) { treePinch = null; endedPinch = true; }
      else if (treeDrag && t.identifier === treeDrag.id) {
        const tap = !treeDrag.moved, tx = treeDrag.x, ty = treeDrag.y;
        treeDrag = null;
        if (tap) onPress(tx, ty);
      }
      continue;
    }
    if (uiTouchIds.has(t.identifier)) claimUiTouch(t.identifier);
    uiTouchIds.delete(t.identifier);
    if (t.identifier === paddleTouchId) paddleTouchId = null;
    if (t.identifier === fireTouchId) { fireTouchId = null; fireHeld = false; }
    if (t.identifier === chargeTouchId) { chargeTouchId = null; chargeHeld = false; }
    // Releasing before the hold threshold is a normal tap. Once promoted to a
    // charge, release is handled above and update() fires the built-up shot.
    if (t.identifier === touchFirePendingId) { touchFirePendingId = null; fireAction(); }
    if (treeDrag && t.identifier === treeDrag.id) treeDrag = null;
    if (G.state === 'dex' && onPressDexTapPending && Math.abs(t.clientY - dexDragStart) < 10) {
      onPress(onPressDexTapPending.x, onPressDexTapPending.y);
    }
  }
  if (endedPinch && treeTouches.size === 1) {
    const entry = Array.from(treeTouches.entries())[0];
    treeDrag = { x: entry[1].x, y: entry[1].y, sx: treePan.x, sy: treePan.y,
      id: entry[0], moved: true };
  }
  onPressDexTapPending = null; dexDragY = null;
  if (dragSlider >= 0) { dragSlider = -1; saveSettings(); }
});
// a system gesture can cancel touches without a touchend — release everything
// so autofire and paddle control can't get stuck
window.addEventListener('touchcancel', e => {
  lastTouchT = performance.now();
  uiRelease();
  let cancelledTreePinch = false;
  for (const t of e.changedTouches) {
    treeTouches.delete(t.identifier);
    if (treePinch && treePinch.ids.includes(t.identifier)) cancelledTreePinch = true;
    if (uiTouchIds.has(t.identifier)) claimUiTouch(t.identifier);
    uiTouchIds.delete(t.identifier);
    if (treeDrag && t.identifier === treeDrag.id) treeDrag = null;
    if (t.identifier === paddleTouchId) paddleTouchId = null;
    if (t.identifier === fireTouchId) { fireTouchId = null; fireHeld = false; }
    if (t.identifier === chargeTouchId) {
      chargeTouchId = null; chargeHeld = false;
      G.charge = 0; // a system-cancel is not a deliberate charged-shot release
    }
    if (t.identifier === touchFirePendingId) touchFirePendingId = null; // cancelled, no shot
  }
  if (cancelledTreePinch) treePinch = null;
  if (treeTouches.size === 0) { treeDrag = null; treePinch = null; }
  else if (!treePinch && treeTouches.size === 1) {
    const entry = Array.from(treeTouches.entries())[0];
    treeDrag = { x: entry[1].x, y: entry[1].y, sx: treePan.x, sy: treePan.y,
      id: entry[0], moved: true };
  }
  onPressDexTapPending = null; dexDragY = null;
});
function toggleMusic() {
  MUSIC.on = !MUSIC.on;
  saveStore('pkbrk-music', MUSIC.on);
}
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
let konamiIdx = 0;
window.addEventListener('keydown', e => {
  // THE FIELD GUIDE: Space / Enter / Esc turn the page; nothing reaches play
  if (G.tip) {
    if (!e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Escape')) tipPress(-1, -1);
    if (e.code === 'Space') e.preventDefault();
    return;
  }
  // THE VOYAGE owns the keyboard while it plays: Space / Enter / Esc skip it
  // (after a short dwell), M still toggles music, nothing else reaches play
  if (G.state === 'voyage') {
    if (!e.repeat && e.code==='KeyH') acceptHunt();
    if (!e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Escape')) skipVoyage();
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyM') toggleMusic();
    return;
  }
  // THE PROVING SHOT owns the keyboard for its two seconds, like the voyage
  if (G.prove) {
    if (!e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Escape')) skipProve();
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyM') toggleMusic();
    return;
  }
  if (e.code === 'Space') { primaryAction(); e.preventDefault(); }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { // charge shot
    // AFT-010 toggle-charge: press toggles (key-repeat ignored) instead of holding
    if (SETTINGS.toggleCharge) { if (!e.repeat) chargeHeld = !(chargeHeld || G.charge > 0); }
    else chargeHeld = true;
  }
  if (e.code === 'KeyE') tryMega();
  if (e.code === 'KeyM') toggleMusic();
  if (e.code === 'KeyP') togglePause();
  if (e.code === 'KeyQ') quitToMenu();
  if (e.code === 'Escape') {
    if (G.state === 'upgrade' && upgradeTreeOpen) upgradeTreeOpen = false;
    else if (G.state === 'upgrade') return;
    else if (G.state === 'ceremony') { if (G.ceremony) G.ceremony.t = 99; advanceCeremony(); }
    else if (G.state === 'results') advanceResults();
    else if (G.state === 'dex') {
      if (dossierDetail) dossierDetail = null;
      else if (dexDetail) dexDetail = null;
      else { G.state = 'menu'; dexScroll = 0; }
    }
    else if (trialOpen) trialOpen = false;
    else if (advOpen) { advOpen = false; saveSettings(); }
    else if (vaultOpen) vaultOpen = false;
    else if (G.state === 'menu' && menuPage === 'skins') closeSkinChooser();
    else if (cheatOpen) cheatOpen = false;
    else if (G.state === 'menu' && menuPage === 'setup') {
      if (setupStep === 'difficulty') setupStep = 'pilot';
      else menuPage = 'modes';
    }
    else if (paused) quitToMenu(); // paused + Esc = leave the run
    else togglePause();
  }
  // 1/2/3 pick, R rerolls, T opens the complete tree between waves
  if (e.code === 'KeyT' && G.state === 'upgrade' && G.upgradeChoices && !G.secret.rewardDraft && G.stateT > 0.8) {
    upgradeTreeOpen = !upgradeTreeOpen;
    if (upgradeTreeOpen) syncTreeSelectionToDraft();
    upgradeTreeOpen ? SFX.uiOpen() : SFX.uiClose();
  }
  if (G.state === 'upgrade' && G.upgradeChoices && G.stateT > 0.8 && /^Digit[12345]$/.test(e.code)) {
    // digits SELECT (inspect); Enter / the same digit again confirms
    const i = +e.code.slice(5) - 1;
    if (G.upgradeChoices[i]) {
      if (draftSel === i) pickUpgrade(i);
      else selectDraftChoice(i);
    }
  }
  if (G.state === 'upgrade' && G.upgradeChoices && G.stateT > 0.8 &&
      (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && draftSel != null) {
    pickUpgrade(draftSel);
  }
  if (G.state === 'results' && (e.code === 'Enter' || e.code === 'NumpadEnter')) advanceResults();
  if (e.code === 'KeyR' && G.state === 'upgrade' && G.upgradeChoices &&
      !G.secret.rewardDraft && !G.rerolled && G.stateT > 0.8) {
    rerollDraft();
  }
  if (upgradeTreeOpen && G.state === 'upgrade' && G.stateT > 0.8 &&
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
    // ←/→ walk the RADIAL STACK at the cursor's angle (core → capstone →
    // satellite/fusion/apex); ↑/↓ rotate through all 12 half-positions
    // (spoke axes and wedge boundaries alternate) at a similar depth.
    let half = treeSelHalf(treeSel);
    let stack = treeStackAt(half);
    let depth = stack.findIndex(s => sameTreeSel(s, treeSel));
    if (depth < 0) depth = 0;
    if (e.code === 'ArrowLeft') depth = Math.max(0, depth - 1);
    else if (e.code === 'ArrowRight') depth = Math.min(stack.length - 1, depth + 1);
    else {
      const dir = e.code === 'ArrowDown' ? 1 : -1;
      for (let hop = 0; hop < 12; hop++) {
        half = ((half + dir) % 12 + 12) % 12;
        const next = treeStackAt(half);
        if (next.length) { stack = next; break; }
      }
      depth = Math.min(depth, stack.length - 1);
    }
    treeSel = stack[depth];
    const offer = choiceIndexForSel(treeSel);
    if (offer >= 0) draftSel = offer;
    ensureTreeSelVisible(); // the camera follows the keyboard cursor
    SFX.uiSelect();
    e.preventDefault();
  }
  // ↑↑↓↓←→←→BA — some legends never die
  konamiIdx = e.code === KONAMI[konamiIdx] ? konamiIdx + 1 : (e.code === KONAMI[0] ? 1 : 0);
  if (konamiIdx === KONAMI.length) {
    konamiIdx = 0;
  }
});
let paused = false;
let upgradeTreeOpen = false;
// draft pick is two-step: tap a card to INSPECT it (highlight + its path chain
// shown in place), then CONFIRM applies it — no more accidental picks while
// just reading, and no flipping to another screen for path context
let draftSel = null;
function togglePause() {
  if (paused && (advOpen || cheatOpen)) {
    advOpen = false; cheatOpen = false; saveSettings();
    return;
  }
  if (G.state === 'play' || G.state === 'serve') {
    paused = !paused;
    // AFT-021 P4: no input may stay stuck charging across a pause — the
    // held charge disarms cleanly (no surprise release on resume)
    if (paused) {
      chargeHeld = false; chargeTouchId = null; touchFirePendingId = null;
      G.charge = 0; G.chargeFullT = 0;
    }
  }
}
// bail out of a run straight back to the title screen (keeps your best score)
function quitToMenu() {
  if (G.state !== 'play' && G.state !== 'serve' && !paused) return;
  SESSION_STATS.quits++;
  if (!G.trial && !G.cheated && G.score > G.best) { G.best = G.score; saveStore(storeKey('best'), G.best); }
  paused = false;
  G.state = 'menu';
  menuPage = 'modes'; // always land on the title page, not mid-setup
  dexScroll = 0;
  SFX.uiBack();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.state === 'play') {
    paused = true;
    // AFT-021 P4: backgrounding disarms any held charge — nothing may stay
    // stuck charging while the tab is away
    chargeHeld = false; chargeTouchId = null; touchFirePendingId = null;
    G.charge = 0; G.chargeFullT = 0;
  }
  // AFT-015: a backgrounded tab must not keep the audio graph running; the
  // next gesture resumes it through audio() (never auto-unpause the game)
  if (document.hidden) suspendAudioForBackground();
});
function suspendAudioForBackground() {
  try { if (typeof AC !== 'undefined' && AC && AC.state === 'running') AC.suspend().catch(() => {}); } catch (e) {}
}
// pagehide == hidden (iOS fires it when an installed app is swiped away / bfcached)
window.addEventListener('pagehide', () => {
  if (G.state === 'play') {
    paused = true;
    chargeHeld = false; chargeTouchId = null; touchFirePendingId = null;
    G.charge = 0; G.chargeFullT = 0;
  }
  suspendAudioForBackground();
});
// bfcache restore: the viewport may have changed while frozen
window.addEventListener('pageshow', e => { if (e.persisted) { try { resize(); } catch (err) {} } });

function setSliderFromX(i, x) {
  const s = activeSliders()[i], gm = sliderGeom(i);
  const v = Math.max(0, Math.min(1, (x - gm.x) / gm.w));
  SETTINGS[s.key] = Math.round((s.min + v * (s.max - s.min)) * 100) / 100;
}
function inRect(x, y, r) { return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h; }
function handleAdvancedPress(x, y) {
  const A = advLayout();
  if (inRect(x, y, A.close) || !inRect(x, y, { x: A.px, y: A.py, w: A.pw, h: A.ph })) {
    advOpen = false; saveSettings(); SFX.uiClose(); return;
  }
  for (let i = 0; i < 4; i++) { // AFT-010: + the ACCESS page
    if (inRect(x, y, A.tab(i))) { settingsPage = i; dragSlider = -1; SFX.uiToggle(); return; }
  }
  if (settingsPage === 2) { handleSavePress(x, y, A); return; }
  const grab = IS_TOUCH ? 26 : 18;
  for (let i = 0; i < A.sliders.length; i++) {
    const gm = A.slider(i);
    if (Math.abs(y - gm.y) < grab && x > gm.x - 14 && x < gm.x + gm.w + 14) {
      dragSlider = i; setSliderFromX(i, x); return;
    }
  }
  for (let i = 0; i < A.toggles.length; i++) {
    if (inRect(x, y, A.toggle(i))) {
      const t = A.toggles[i];
      if (t.cycle) { // AFT-018: 3-way cycle
        SETTINGS[t.key] = t.cycle[(t.cycle.indexOf(SETTINGS[t.key]) + 1) % t.cycle.length];
      } else SETTINGS[t.key] = !SETTINGS[t.key];
      if (t.key === 'tips' && SETTINGS.tips) resetTipsSeen(); // switching the guide back on replays its lessons
      saveSettings(); SFX.uiToggle(); return;
    }
  }
}
// ── AFT-006: the SAVE page — export / import (previewed) / restore ────────
let importPreview = null; // { bundle, summary, savedAt } while previewing
function exportSaveFile() {
  const bundle = exportBundle();
  const a = document.createElement('a');
  a.download = 'wavebreaker-' + SKIN.id + '-' + new Date().toISOString().slice(0, 10) + '.json';
  a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(bundle, null, 1));
  a.click();
  setAnnounce('star', '#80d8ff', 'SAVE EXPORTED', 'KEEP THE FILE SOMEWHERE SAFE — IMPORT RESTORES EVERYTHING', 3);
}
function importSavePick() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let bundle = null;
      try { bundle = JSON.parse(String(rd.result)); } catch (e) { /* handled below */ }
      const v = validateBundle(bundle);
      if (!v.ok) { setAnnounce('alert', '#ff8a65', 'IMPORT REFUSED', v.reason, 3.4); return; }
      importPreview = { bundle, summary: v.summary, savedAt: v.savedAt };
    };
    rd.readAsText(f);
  };
  inp.click();
}
function handleSavePress(x, y, A) {
  if (importPreview) {
    if (inRect(x, y, A.saveBtn(1.6))) {
      applyBundle(importPreview.bundle); // pre-import backup written inside
      importPreview = null;
      setAnnounce('star', '#66bb6a', 'SAVE IMPORTED', 'RELOADING WITH THE RESTORED CAMPAIGN…', 2);
      setTimeout(() => location.reload(), 900);
      return;
    }
    if (inRect(x, y, A.saveBtn(2.6))) { importPreview = null; SFX.uiBack(); return; }
    return;
  }
  if (inRect(x, y, A.saveBtn(0))) { exportSaveFile(); return; }
  if (inRect(x, y, A.saveBtn(1))) { importSavePick(); return; }
  if (inRect(x, y, A.saveBtn(2))) {
    if (restoreAutosave()) {
      setAnnounce('star', '#66bb6a', 'AUTOSAVE RESTORED', 'RELOADING WITH THE RECOVERED CAMPAIGN…', 2);
      setTimeout(() => location.reload(), 900);
    } else setAnnounce('alert', '#78909c', 'NO AUTOSAVE YET', 'A CHECKPOINT WRITES ONE AT EVERY REALM', 2.6);
    return;
  }
}
// THE DRAFT SHEET (AFT-029) — the one layout behind every hand (stage
// dividend, recovery, rush armory, Forge steps) AND the Forge action menu.
// Header at the top; on phones the offers are a grid of KEYS at the thumb
// under THE SHOWCASE (hero · body · where it leads · build rail), which
// does all the reading, with one compact context line above it; landscape/desktop deal the cards in a row
// under the build rail. ONE action bar anchors
// at the bottom above SAFE_B: REROLL/BACK · the primary INSTALL · VIEW BUILD.
// Render and every hit-test read this function only.
function upgradeLayout() {
  const forgeMenu = !!(G.forge && G.forge.step === 'menu' && !G.upgradeChoices);
  // AFT-020: finale VICTORY DRAFTS deal 4 (or, countered, 5) offers — the
  // layout reads the live hand size so both branches stay contained; the
  // Forge menu reads its live action count (unavailable actions are omitted)
  const n = forgeMenu ? Math.max(1, typeof forgeActions === 'function' ? forgeActions().length : 3)
    : Math.max(2, (G.upgradeChoices || []).length || (G.quickPick ? 2 : 3)); // the hand's real size: a two-card hand is two cards, not three slots
  const short = H < 520;
  // the very first hand of a journey (the level-1 quick pick) is two cards and
  // nothing else to read: the route panel waits for the second hand
  const firstPick = !!(G.quickPick && G.level === 1);
  const stacked = W < 560 && !short;
  const F = sheetFrame(stacked ? 560 : 1120);
  if (!stacked && F.bottom - F.top > 640) { // desktop: one composed block, centred
    const mid = (F.top + F.bottom) / 2;
    F.top = mid - 320; F.bottom = mid + 320;
  }
  const bh = sheetBtnH(), gap = short ? 8 : 10;
  const headH = short ? 40 : 58, metaH = 24;
  const head = { x: F.x, y: F.top, w: F.w, h: headH };
  const barW = stacked ? F.w : Math.min(640, F.w);
  const bar = { x: F.cx - barW / 2, y: F.bottom - bh, w: barW, h: bh };
  const sw = Math.round((barW - gap * 2) * (W < 360 ? 0.28 : 0.27));
  const reroll = { x: bar.x, y: bar.y, w: sw, h: bh };
  const confirm = { x: bar.x + sw + gap, y: bar.y, w: barW - sw * 2 - gap * 2, h: bh };
  const tree = { x: bar.x + barW - sw, y: bar.y, w: sw, h: bh };
  const cardsBottom = forgeMenu ? F.bottom : bar.y - (short ? 10 : 14);
  const regionTop = head.y + headH + gap;
  if (stacked && !forgeMenu) {
    // THE HAND IS A SERIES OF KEYS (owner, 2026-12-13: "just a series of
    // buttons, and when you tap each one all of the information appears big
    // and bold where it currently is"). The offers are compact keys — badge,
    // tag, name, nothing else — in a two-column grid at the thumb (an odd
    // last key spans the row). THE SHOWCASE above them owns ALL the reading:
    // hero · body (effect pills, what you will see, the change) · where it
    // leads · build rail. Nothing is printed twice.
    const kgap = 8, cols = 2, rowsK = Math.ceil(n / cols);
    const avail = cardsBottom - regionTop;
    const HERO = 74, BODY = 108, RAIL = 46, SHOW_MIN = HERO + BODY + RAIL; // the body must hold three lines of effect + a see-line
    const kh = Math.max(46, Math.min(n >= 5 ? 58 : 64, (avail - 10 - SHOW_MIN - (rowsK - 1) * kgap) / rowsK));
    const keysH = rowsK * kh + (rowsK - 1) * kgap, y0 = cardsBottom - keysH;
    const kw = (F.w - kgap) / cols;
    const card = i => {
      const r = Math.floor(i / cols), c = i % cols, lone = i === n - 1 && c === 0;
      return { x: F.x + c * (kw + kgap), y: y0 + r * (kh + kgap), w: lone ? F.w : kw, h: kh };
    };
    const room = y0 - 10 - regionTop;
    const ctxH = room >= SHOW_MIN + 110 ? 40 : room >= SHOW_MIN + 30 ? 20 : 0;
    const sAvail = room - (ctxH ? ctxH + 6 : 0);
    const RH = 36, rows = firstPick ? 0 : Math.max(0, Math.min(3, Math.floor((sAvail - HERO - 124 - RAIL - 26) / RH)));
    const routeH = rows ? 26 + rows * RH : 0;
    let spare = Math.max(0, sAvail - SHOW_MIN - routeH);
    const railH = RAIL + Math.min(8, spare); spare -= railH - RAIL;
    const heroH = HERO + Math.min(firstPick ? 44 : 22, spare); spare -= heroH - HERO;
    const bodyH = BODY + Math.min(rows ? 66 : firstPick ? 36 : 120, spare);
    const sh = heroH + bodyH + routeH + railH, sBot = y0 - 10, sTop = sBot - sh;
    const show = { x: F.x, y: sTop, w: F.w, h: sh };
    const hero = { x: F.x, y: sTop, w: F.w, h: heroH };
    const body = { x: F.x, y: sTop + heroH, w: F.w, h: bodyH };
    const route = rows ? { x: F.x, y: body.y + bodyH, w: F.w, h: routeH, rows, rowH: RH, cols: false, inset: true } : null;
    const meta = { x: F.x, y: sBot - railH, w: F.w, h: railH, inset: true };
    const cr = sTop - 6 - regionTop;
    const compare = aetherRules() && G.mode==='junkie' && pilotInfo().id>0 && cr-ctxH>=99
      ? {x:F.x,y:regionTop+ctxH,w:F.w,h:cr-ctxH} : null;
    return { stacked, short, n, forgeMenu, head, bar, reroll, confirm, tree, card, map: null, mode: 'keys', keys: true,
      show, hero, body, route, meta,
      compare, ctx: ctxH ? { x: F.x, y: regionTop + (compare ? 0 : Math.max(0, (cr - ctxH) * 0.5)), w: F.w, h: ctxH } : null };
  }
  if (stacked) {
    // THE SHOWCASE (2026-12-13): the upper band is ONE designed panel — the
    // focused relic's HERO (large badge, name, what you will see), WHERE IT
    // LEADS, and the BUILD RAIL (six paths × four ranks, the offer's slot
    // lit). Cards are lean rows under it, bottom-anchored for the thumb.
    // It degrades in steps as the hand grows / the phone shrinks:
    // show (hero + rail [+ route rows]) → rail → the old one-line pill.
    const cgap = n > 3 ? 8 : 10;
    const avail = cardsBottom - regionTop;
    const pref = forgeMenu ? (n <= 3 ? 124 : 104) : n <= 2 ? 118 : n === 3 ? 90 : n === 4 ? 84 : 76;
    const HERO = 78, RAIL = 46;
    let mode = 'pill', ch = 58;
    for (const [m, need] of [['show', HERO + RAIL], ['rail', RAIL], ['pill', metaH]]) {
      const c = Math.min(pref, (avail - 10 - need - (n - 1) * cgap) / n);
      if (c >= (m === 'show' ? 70 : 62) || m === 'pill') { mode = m; ch = Math.max(58, c); break; }
    }
    const y0 = cardsBottom - (n * ch + (n - 1) * cgap);
    const card = i => ({ x: F.x, y: y0 + i * (ch + cgap), w: F.w, h: ch });
    const room = y0 - 10 - regionTop; // everything above the cards
    const base = { stacked, short, n, forgeMenu, head, bar, reroll, confirm, tree, card, map: null, mode };
    if (mode !== 'show') {
      const mh = mode === 'rail' ? RAIL : metaH;
      const meta = { x: F.x, y: y0 - (mode === 'rail' ? 10 : 8) - mh, w: F.w, h: mh };
      const cr = meta.y - 6 - regionTop;
      const ctxH = cr >= 40 ? 40 : cr >= 18 ? 20 : 0;
      return { ...base, meta, route: null, hero: null, show: null,
        ctx: ctxH ? { x: F.x, y: regionTop + (cr - ctxH) * 0.5, w: F.w, h: ctxH } : null };
    }
    const need0 = HERO + RAIL;
    const ctxH = room >= need0 + 46 ? 40 : room >= need0 + 26 ? 20 : 0;
    const sAvail = room - (ctxH ? ctxH + 6 : 0);
    const RH = 36, rows = (forgeMenu || firstPick) ? 0 : Math.max(0, Math.min(3, Math.floor((sAvail - need0 - 26) / RH)));
    const routeH = rows ? 26 + rows * RH : 0;
    let spare = sAvail - need0 - routeH;
    const railH = RAIL + Math.min(10, spare); spare -= railH - RAIL;
    const heroH = HERO + Math.min(rows ? 30 : 74, spare);
    const sh = heroH + routeH + railH, sBot = y0 - 10, sTop = sBot - sh;
    const show = { x: F.x, y: sTop, w: F.w, h: sh };
    const hero = { x: F.x, y: sTop, w: F.w, h: heroH };
    const route = rows ? { x: F.x, y: sTop + heroH, w: F.w, h: routeH, rows, rowH: RH, cols: false, inset: true } : null;
    const meta = { x: F.x, y: sBot - railH, w: F.w, h: railH, inset: true };
    const cr = sTop - 6 - regionTop;
    return { ...base, show, hero, route, meta,
      ctx: ctxH ? { x: F.x, y: regionTop + Math.max(0, (cr - ctxH) * 0.5), w: F.w, h: ctxH } : null };
  }
  // landscape / desktop: the cards are full columns (each its own showcase);
  // the BUILD RAIL above them carries the build AND the journey — the old
  // stand-alone journey line is gone
  const railH = short ? metaH : 46;
  const cgap = n > 3 ? 12 : 16;
  const cw = Math.min(short ? 210 : 260, (F.w - (n - 1) * cgap) / n);
  const total = cw * n + cgap * (n - 1);
  const avail = cardsBottom - regionTop - railH - 8;
  // THE ROUTE (2026-12-12) docks under the cards where a full card still
  // fits beside it (desktop/tablet); short landscape has no room — hidden
  const routeH = !short && !forgeMenu && !firstPick && avail - 82 >= 220 ? 70 : 0;
  const routeB = routeH ? routeH + 12 : 0;
  const ch = Math.max(120, Math.min(short ? 260 : forgeMenu ? 240 : 310, avail - routeB));
  const free = Math.max(0, avail - ch - routeB);
  const metaY = regionTop + free * 0.5;
  const x0 = F.cx - total / 2;
  const railW = Math.max(total, Math.min(F.w, 560));
  const route = routeH ? { x: F.cx - railW / 2, y: metaY + railH + 8 + ch + 12, w: railW, h: routeH, rows: 1, rowH: 36, cols: true } : null;
  return { stacked, short, n, forgeMenu, head, map: null, route, bar, reroll, confirm, tree, hero: null, show: null, ctx: null, mode: 'wide',
    meta: { x: F.cx - railW / 2, y: metaY, w: railW, h: railH, journey: !short },
    card: i => ({ x: x0 + i * (cw + cgap), y: metaY + railH + 8, w: cw, h: ch }) };
}
// which tree node the player last tapped, so the detail panel can explain it.
// kind: 'tier' (pi,ti) · 'bridge' (bi) · 'fusion' (fi) · 'apex' (ai) · 'sat' (si)
let treeSel = { kind: 'tier', pi: 0, ti: 0 };
// ---- shared angular addressing: the chart is 12 half-positions (even = a
// spoke AXIS, odd = a wedge BOUNDARY). Layout, hit-testing and keyboard nav
// all derive angles from these, so they can never drift apart.
function bridgeHalfPos(b) {
  const s0 = WEB_SPOKE_ORDER.indexOf(b.paths[0]), s1 = WEB_SPOKE_ORDER.indexOf(b.paths[1]);
  return Math.abs(s0 - s1) === 1 ? s0 + s1 : 11; // the 5↔0 wrap boundary
}
const FUSION_OPPOSITE_SLOTS = { hypernova: 3, lance: 5, chorus: 7 }; // authored halves
function fusionHalfPos(f) {
  if (f.bridge) return bridgeHalfPos(f);
  const s0 = WEB_SPOKE_ORDER.indexOf(f.paths[0]), s1 = WEB_SPOKE_ORDER.indexOf(f.paths[1]);
  const d = Math.abs(s0 - s1);
  if (d === 2) return s0 + s1;              // the axis of the spoke between them
  if (d === 4) return (s0 + s1 + 6) % 12;   // same, across the wrap
  return FUSION_OPPOSITE_SLOTS[f.key] ?? 1; // opposite wedges: authored boundary
}
// a merge sits between its two families near the core; VOLLEY × PRISM are two
// wedges apart, so it takes the free boundary beside PRISM
const MERGE_HALF_SLOTS = { scatter: 1, chainbolt: 3, bladering: 9 };
function treeSelHalf(sel) {
  const kind = sel.kind || 'tier';
  if (kind === 'merge') return MERGE_HALF_SLOTS[WEB_MERGES[sel.mi].key];
  if (kind === 'bridge') return bridgeHalfPos(WEB_BRIDGES[sel.bi]);
  if (kind === 'fusion') return fusionHalfPos(WEB_FUSIONS[sel.fi]);
  if (kind === 'apex') return WEB_APEXES[sel.ai].mapSlot * 2;
  return WEB_SPOKE_ORDER.indexOf(PATH_KEYS[sel.pi]) * 2;
}
// the radial stack living at one half-position, ordered core → rim
function treeStackAt(half) {
  const list = [];
  if (half % 2 === 0) {
    const pi = Math.max(0, PATH_KEYS.indexOf(WEB_SPOKE_ORDER[half / 2]));
    for (let ti = 0; ti < 4; ti++) list.push({ kind: 'tier', pi, ti });
    const si = activeSatellites().findIndex(s => s.path === PATH_KEYS[pi]);
    if (si >= 0) list.push({ kind: 'sat', si, pi, ti: 3 });
    const fi = WEB_FUSIONS.findIndex(f => !f.bridge && fusionHalfPos(f) === half);
    if (fi >= 0) list.push({ kind: 'fusion', fi, pi, ti: 3 });
  } else {
    const mi = activeMerges().findIndex(m => MERGE_HALF_SLOTS[m.key] === half);
    if (mi >= 0) list.push({ kind: 'merge', mi, pi: 0, ti: 0 });
    const bi = WEB_BRIDGES.findIndex(b => bridgeHalfPos(b) === half);
    if (bi >= 0) list.push({ kind: 'bridge', bi, pi: 0, ti: 0 });
    const afi = WEB_FUSIONS.findIndex(f => f.bridge && fusionHalfPos(f) === half);
    if (afi >= 0) list.push({ kind: 'fusion', fi: afi, pi: 0, ti: 3 });
    const dfi = WEB_FUSIONS.findIndex(f => !f.bridge && fusionHalfPos(f) === half);
    if (dfi >= 0) list.push({ kind: 'fusion', fi: dfi, pi: 0, ti: 3 });
    const ai = WEB_APEXES.findIndex(x => x.mapSlot * 2 === half);
    if (ai >= 0) list.push({ kind: 'apex', ai, pi: 0, ti: 3 });
  }
  return list;
}
function sameTreeSel(a, b) {
  if ((a.kind || 'tier') !== (b.kind || 'tier')) return false;
  const k = a.kind || 'tier';
  if (k === 'tier') return a.pi === b.pi && a.ti === b.ti;
  if (k === 'merge') return a.mi === b.mi;
  if (k === 'bridge') return a.bi === b.bi;
  if (k === 'fusion') return a.fi === b.fi;
  if (k === 'apex') return a.ai === b.ai;
  return a.si === b.si;
}
// The constellation is a proper camera: it starts close enough to read, pans
// from any point, pinches around the gesture midpoint, and can still zoom out
// to the complete 50-node atlas. treeZoom intentionally survives while the
// current run is alive; resetRun calls resetTreeCamera for a fresh journey.
let treePan = { x: 0, y: 0 }, treeZoom = 1.2, treeDrag = null, treePinch = null;
const treeTouches = new Map();
function defaultTreeZoom() { return (W < 720 || H < 520) ? 1.3 : 1.15; }
function resetTreeCamera() {
  treePan.x = 0; treePan.y = 0; treeZoom = defaultTreeZoom();
  treeDrag = null; treePinch = null; treeTouches.clear();
}
function setTreeZoomAt(x, y, next) {
  const old = treeZoom;
  next = Math.max(0.65, Math.min(1.85, next));
  if (Math.abs(next - old) < 0.001) return;
  const T = upgradeTreeLayout();
  const mx = T.map.x + T.map.w / 2, my = T.map.y + T.map.h / 2 + (T.sideDetail ? 4 : 0);
  const ratio = next / old;
  treePan.x = x - mx - (x - (mx + treePan.x)) * ratio;
  treePan.y = y - my - (y - (my + treePan.y)) * ratio;
  treeZoom = next;
  upgradeTreeLayout(); // clamp against the new content extent
}
function treeSelNodeRect(T) {
  const kind = treeSel.kind || 'tier';
  if (kind === 'merge') return T.mergeNode(treeSel.mi);
  if (kind === 'bridge') return T.bridgeNode(treeSel.bi);
  if (kind === 'fusion') return T.fusionNode(treeSel.fi);
  if (kind === 'apex') return T.apexNode(treeSel.ai);
  if (kind === 'sat') return T.satNode(treeSel.si);
  return T.node(treeSel.pi, treeSel.ti);
}
// pan the camera just enough that the current selection sits inside the map
// box — keyboard nav and offer-sync always land on-screen
function ensureTreeSelVisible() {
  const T = upgradeTreeLayout();
  if (!T.panLim.x && !T.panLim.y) return;
  const n = treeSelNodeRect(T);
  const mcx = T.map.x + T.map.w / 2, mcy = T.map.y + T.map.h / 2;
  const mx = Math.max(40, T.map.w / 2 - 52), my = Math.max(40, T.map.h / 2 - 52);
  if (n.cx < mcx - mx) treePan.x += (mcx - mx) - n.cx;
  else if (n.cx > mcx + mx) treePan.x += (mcx + mx) - n.cx;
  if (n.cy < mcy - my) treePan.y += (mcy - my) - n.cy;
  else if (n.cy > mcy + my) treePan.y += (mcy + my) - n.cy;
}
// the draft-offer index for ANY web node (or -1) — render + input share this
function choiceIndexForTreeNode(pi, ti) {
  const pk = PATH_KEYS[pi];
  return (G.upgradeChoices || []).findIndex(c => c.pathKey === pk && c.tierIdx === ti);
}
function choiceIndexForSel(sel) {
  const cs = G.upgradeChoices || [];
  if (!sel || sel.kind === 'tier' || sel.kind == null) return choiceIndexForTreeNode(sel.pi, sel.ti);
  if (sel.kind === 'merge') return cs.findIndex(c => c.web && c.web.key === WEB_MERGES[sel.mi].key);
  if (sel.kind === 'bridge') return cs.findIndex(c => c.web && c.web.key === WEB_BRIDGES[sel.bi].key);
  if (sel.kind === 'fusion') return cs.findIndex(c => c.web && c.web.key === WEB_FUSIONS[sel.fi].key);
  if (sel.kind === 'apex') return cs.findIndex(c => c.web && c.web.key === WEB_APEXES[sel.ai].key);
  if (sel.kind === 'sat') return cs.findIndex(c => c.stack && c.stack.key === activeSatellites()[sel.si].stackKey);
  return -1;
}
function treeSelForChoice(c) {
  if (!c) return null;
  if (c.pathKey) return { kind: 'tier', pi: Math.max(0, PATH_KEYS.indexOf(c.pathKey)), ti: c.tierIdx };
  if (c.web) {
    if (c.webKind === 'merge') return { kind: 'merge', mi: Math.max(0, WEB_MERGE_KEYS.indexOf(c.web.key)), pi: 0, ti: 0 };
    if (c.webKind === 'fusion') return { kind: 'fusion', fi: Math.max(0, WEB_FUSION_KEYS.indexOf(c.web.key)), pi: 0, ti: 3 };
    if (c.webKind === 'apex') return { kind: 'apex', ai: Math.max(0, WEB_APEX_KEYS.indexOf(c.web.key)), pi: 0, ti: 3 };
    return { kind: 'bridge', bi: Math.max(0, WEB_BRIDGE_KEYS.indexOf(c.web.key)), pi: 0, ti: 0 };
  }
  if (c.stack) {
    const si = activeSatellites().findIndex(s => s.stackKey === c.stack.key);
    if (si >= 0) return { kind: 'sat', si, pi: Math.max(0, PATH_KEYS.indexOf(activeSatellites()[si].path)), ti: 3 };
  }
  return null;
}
function selectDraftChoice(i) {
  const c = G.upgradeChoices && G.upgradeChoices[i];
  if (!c) return;
  draftSel = i;
  const sel = treeSelForChoice(c);
  if (sel) treeSel = sel;
  if (upgradeTreeOpen) ensureTreeSelVisible();
  SFX.uiSelect();
}
function syncTreeSelectionToDraft() {
  const chosen = draftSel != null && treeSelForChoice(G.upgradeChoices?.[draftSel]);
  if (chosen) treeSel = chosen;
  else {
    let found = null;
    for (const c of G.upgradeChoices || []) {
      found = treeSelForChoice(c);
      if (found) break;
    }
    treeSel = found || { kind: 'tier', pi: 0, ti: Math.min(3, pathLvl(PATH_KEYS[0])) };
  }
  if (upgradeTreeOpen) ensureTreeSelVisible();
}
// FULL WEB: 24 anchor tiers on six spokes, six bridges between ADJACENT
// wedges (WEB_SPOKE_ORDER makes the bridge cycle adjacent), one superskill
// crowning each spoke and three mastery satellites docked on their home
// wedges — 39 addressable nodes. Render and hit-testing share these rects.
// AFT-009R P4: the JOURNAL LIST — the phone-first reading of the same
// state the map shows: big rows, filters, no pinch anywhere. Entries are
// derived HERE (shared by render + hit-testing); undiscovered
// transformations read as ??? silhouettes with their first unmet
// requirement as the hint, and stay fully recorded once discovered
// (2 ranks in both parent paths, or owned).
let treeListMode = false, treeListScroll = 0, treeListFilter = 'all';
// (fusionDiscovered lives in data.js beside the route — one definition)
function treeListEntries() {
  const out = [];
  for (let pi = 0; pi < PATH_KEYS.length; pi++) {
    const k = PATH_KEYS[pi], lvl = pathLvl(k);
    out.push({ sel: { kind: 'tier', pi, ti: Math.min(3, lvl) }, icon: PATHS[k].tiers[Math.max(0, Math.min(3, lvl))].icon,
      color: PATHS[k].color, name: skinPathName(k),
      status: lvl ? 'RANK ' + lvl + '/4' + (lvl >= 4 ? ' · CAPPED' : '') : 'NOT TAKEN',
      hint: lvl < 4 ? (G.mode === 'junkie' ? junkieTierName(k, lvl) : PATHS[k].tiers[lvl].name) + ' NEXT' : 'MASTERY STACKS FLOW HERE',
      owned: lvl > 0, reachable: lvl > 0 && lvl < 4 });
  }
  activeMerges().forEach((m, mi) => {
    const owned = !!upgN(m.key), el = mergeEligible(m);
    out.push({ sel: { kind: 'merge', mi, pi: 0, ti: 0 }, icon: m.icon, color: m.color, name: m.name,
      status: owned ? 'MERGED' : el ? 'READY IN YOUR NEXT HAND' : mergeOpen(m) ? 'MERGE' : 'CLOSED THIS RUN',
      hint: owned ? webNodeDesc(m) : el ? 'IT WILL BE DEALT IN THE NEXT DRAFT' : (webLockReason(m, 'merge')[0] || ''),
      owned, reachable: el });
  });
  WEB_BRIDGES.forEach((b, bi) => {
    const owned = !!upgN(b.key), el = bridgeEligible(b);
    out.push({ sel: { kind: 'bridge', bi, pi: 0, ti: 0 }, icon: b.icon, color: b.color, name: b.name,
      status: owned ? 'LINKED' : el ? 'READY AT THE FORGE' : 'LOCKED',
      hint: owned ? webNodeDesc(b) : el ? 'LINK IT AT THE NEXT REALM FORGE' : (webLockReason(b, 'bridge')[0] || ''),
      owned, reachable: el });
  });
  WEB_FUSIONS.forEach((f, fi) => {
    const owned = !!upgN(f.key), el = fusionEligible(f), known = fusionDiscovered(f);
    out.push({ sel: { kind: 'fusion', fi, pi: 0, ti: 3 }, icon: known ? f.icon : 'mystery', color: known ? f.color : '#546e7a',
      name: known ? f.name : '???',
      status: owned ? '★ FUSION ONLINE' : el ? 'READY AT THE FORGE' : known ? 'RECIPE KNOWN' : 'UNDISCOVERED',
      hint: owned ? webNodeDesc(f) : known ? (el ? 'EVOLVE IT AT THE NEXT REALM FORGE' : (webLockReason(f, 'fusion')[0] || ''))
        : 'GROW ' + f.paths.map(pk => skinPathName(pk)).join(' + ') + ' TO REVEAL THIS RECIPE',
      owned, reachable: el });
  });
  WEB_APEXES.forEach((x, ai) => {
    const owned = !!upgN(x.key), el = apexEligible(x);
    out.push({ sel: { kind: 'apex', ai, pi: 0, ti: 3 }, icon: x.icon, color: x.color, name: x.name,
      status: owned ? '★★ APEX ONLINE' : el ? 'READY AT THE FORGE' : 'LATE ACT III',
      hint: owned ? webNodeDesc(x) : (webLockReason(x, 'apex')[0] || ''),
      owned, reachable: el });
  });
  if (treeListFilter === 'owned') return out.filter(e => e.owned);
  if (treeListFilter === 'next') return out.filter(e => e.reachable && !e.owned || (e.owned && e.reachable));
  return out;
}
function nextReachableTransformation() {
  const all = [
    ...activeMerges().filter(m => mergeOpen(m)).map(m => ({ d: m, kind: 'merge', el: mergeEligible(m), owned: false })),
    ...WEB_BRIDGES.map(b => ({ d: b, kind: 'bridge', el: bridgeEligible(b), owned: !!upgN(b.key) })),
    ...WEB_FUSIONS.map(f => ({ d: f, kind: 'fusion', el: fusionEligible(f), owned: !!upgN(f.key) })),
    ...WEB_APEXES.map(x => ({ d: x, kind: 'apex', el: apexEligible(x), owned: !!upgN(x.key) })),
  ].filter(e => !e.owned);
  const ready = all.find(e => e.el);
  if (ready) return ready.d.name + (ready.kind === 'merge' ? ' — READY IN YOUR NEXT HAND' : ' — READY AT THE FORGE');
  const started = all.find(e => e.kind === 'merge' && e.d.paths.some(pk => pathLvl(pk) > 0));
  if (started) return started.d.name + ' — ' + webLockReason(started.d, 'merge')[0];
  const near = all.find(e => e.kind === 'bridge') || all[0];
  return near ? near.d.name + ' — ' + ((webLockReason(near.d, near.kind)[0] || 'KEEP GROWING')) : 'EVERY TRANSFORMATION INSTALLED';
}
function treeListLayout(T) {
  const rowH = Math.max(46, Math.min(56, T.map.h / 8));
  // short map boxes (landscape phones) dock the filters BESIDE the camera
  // row and drop the identity line, so the rows keep the room they need
  const camR = T.list.x + T.list.w + 10, inline = T.map.h < 220 && T.map.x + T.map.w - 8 - camR >= 3 * 64;
  const chipW = inline ? Math.min(120, (T.map.x + T.map.w - 8 - camR - 12) / 3) : (Math.min(T.map.w, 420) - 28) / 3;
  const chips = ['all', 'owned', 'next'].map((f, i) => ({ f,
    x: (inline ? camR : T.map.x + 8) + i * (chipW + 6), y: inline ? T.list.y : T.list.y + T.list.h + 26,
    w: chipW, h: inline ? T.list.h : 34 })); // kit chips, below the camera row + build line
  const top = chips[0].y + chips[0].h + (inline ? 6 : 10);
  return { rowH, chips, top, inline,
    row: i => ({ x: T.map.x + 6, y: top + i * rowH - treeListScroll, w: T.map.w - 12, h: rowH - 6 }),
    maxScroll: n => Math.max(0, n * rowH - (T.map.y + T.map.h - top) + 8) };
}
function upgradeTreeLayout() {
  const panel = { x: Math.max(8 + SAFE_L, W * 0.02), y: Math.max(8 + SAFE_T, H * 0.025),
    w: Math.min(W - 16 - SAFE_L - SAFE_R, W * 0.96), h: Math.min(H - 16 - SAFE_T - SAFE_B, H * 0.95) };
  const compact = W < 720 || H < 520;
  const pad = compact ? 10 : 16, headH = compact ? 54 : 64;
  const sideDetail = panel.w >= 700 && panel.w > panel.h * 1.12;
  const detailSize = sideDetail
    ? Math.min(350, Math.max(270, panel.w * 0.28))
    : compact
      ? Math.min(232, Math.max(196, panel.h * 0.26)) // phones: a real bottom sheet
      : Math.min(190, Math.max(150, panel.h * 0.23));
  const map = sideDetail
    ? { x: panel.x + pad, y: panel.y + headH, w: panel.w - detailSize - pad * 3, h: panel.h - headH - pad }
    : { x: panel.x + pad, y: panel.y + headH, w: panel.w - pad * 2, h: panel.h - headH - detailSize - pad * 2 };
  const detail = sideDetail
    ? { x: panel.x + panel.w - detailSize - pad, y: panel.y + headH, w: detailSize, h: panel.h - headH - pad }
    : { x: panel.x + pad, y: panel.y + panel.h - detailSize - pad, w: panel.w - pad * 2, h: detailSize };
  // the FUSION HALO (1.16r) and APEX ring (1.3r) sit beyond the capstones,
  // so the base radius leaves headroom for them on desktop
  let radius = Math.max(74, Math.min(map.w * 0.33, map.h * 0.345) - (compact ? 2 : 8));
  // MOBILE readability beats fitting: the compact chart enforces a big
  // minimum scale — it may overflow the map box; treePan (below) covers it
  if (compact) radius = Math.max(radius, 235);
  radius *= treeZoom;
  // when the map is WIDTH-limited (tall portrait), the box is far taller than
  // the constellation — reclaim the dead band: the detail panel grows a
  // little and the map re-centers on what it actually uses
  if (!sideDetail) {
    const need = radius * 2 + (compact ? 108 : 156);
    const spare = Math.max(0, map.h - need);
    if (spare > 0) {
      const extraDetail = Math.min(spare, 84);
      map.h = need + (spare - extraDetail);
      detail.y -= extraDetail; detail.h += extraDetail;
    }
  }
  // clamp the camera to the chart's real extent (the apex ring); desktop
  // fits entirely, so its pan locks to zero and nothing changes there
  const contentR = radius * 1.3 + (compact ? 32 : 26);
  const panLim = {
    x: Math.max(0, contentR - map.w / 2 + 8),
    y: Math.max(0, contentR - map.h / 2 + 8),
  };
  treePan.x = Math.max(-panLim.x, Math.min(panLim.x, treePan.x));
  treePan.y = Math.max(-panLim.y, Math.min(panLim.y, treePan.y));
  const cx = map.x + map.w / 2 + treePan.x, cy = map.y + map.h / 2 + (sideDetail ? 4 : 0) + treePan.y;
  // the inner ring must clear the pilot preview (sprite + aura + hardpoint
  // rack); the CAPSTONE ring stops at 84% so the superskill/satellite crown
  // ring (93%) and the wedge labels beyond it all fit inside the chart
  const inner = Math.max(48, radius * 0.28);
  const capR = radius * 0.84;
  const step = (capR - inner) / 3;
  const drawR = Math.max(8, Math.min(compact ? 20 : 22, step * 0.4));
  const hitR = Math.max(drawR + 5, Math.min(compact ? 31 : 27, step * 0.62));
  // every path keeps its PATH_KEYS index (pi) everywhere; only the drawn
  // ANGLE follows WEB_SPOKE_ORDER, which makes each bridge's two wedges
  // adjacent on screen
  const spokeA = pi => -Math.PI / 2 + WEB_SPOKE_ORDER.indexOf(PATH_KEYS[pi]) * Math.PI / 3;
  const at = (a, rr, r2) => {
    const nx = cx + Math.cos(a) * rr, ny = cy + Math.sin(a) * rr;
    const hr = Math.max(r2 + 5, hitR);
    return { x: nx - hr, y: ny - hr, w: hr * 2, h: hr * 2, cx: nx, cy: ny, r: r2, hitR: hr, a };
  };
  const buttonH = compact ? 40 : 38;
  const buttonY = detail.y + detail.h - buttonH - 10;
  const buttonGap = 8;
  const buttonW = (detail.w - 20 - buttonGap) / 2;
  // AFT-029: kit-sized camera buttons — 36px tall on touch (was 30)
  const camY = map.y + 8, camH = IS_TOUCH ? 36 : 32, camGap = 6;
  const camX = map.x + 8, sq = camH, fitW = 46, focW = 60, listW = 52;
  return {
    panel, compact, sideDetail, map, detail, center: { x: cx, y: cy }, radius, inner, step, drawR, panLim, zoom: treeZoom,
    close: IS_TOUCH ? { x: panel.x + panel.w - 48, y: panel.y + 6, w: 42, h: 42 } : { x: panel.x + panel.w - 46, y: panel.y + 9, w: 36, h: 36 },
    zoomOut: { x: camX, y: camY, w: sq, h: camH },
    zoomIn: { x: camX + sq + camGap, y: camY, w: sq, h: camH },
    fit: { x: camX + sq * 2 + camGap * 2, y: camY, w: fitW, h: camH },
    focus: { x: camX + sq * 2 + fitW + camGap * 3, y: camY, w: focW, h: camH },
    list: { x: camX + sq * 2 + fitW + focW + camGap * 4, y: camY, w: listW, h: camH }, // AFT-009R P4: the phone list view
    reroll: { x: detail.x + 10, y: buttonY, w: buttonW, h: buttonH },
    confirm: { x: detail.x + detail.w - 10 - buttonW, y: buttonY, w: buttonW, h: buttonH },
    spokeA,
    label: pi => {
      // wedge labels sit between the crown ring and the halo nodes. EVERY
      // spoke axis carries a cross-web fusion at 1.16r, so on the DIAGONAL
      // spokes horizontal text on the axis can never clear both the capstone
      // (0.84r) and that fusion — their vertical separation is halved by
      // sin(30°). A few degrees of off-axis shift (away from the satellite
      // side, which docks at +0.3 rad) buys the clearance back; the vertical
      // spokes keep the centered slot, where separation is full.
      const a = spokeA(pi);
      const vert = Math.abs(Math.cos(a)) < 0.25;
      const aa = vert ? a : a - 0.07;
      return { x: cx + Math.cos(aa) * radius * 1.01, y: cy + Math.sin(aa) * radius * 1.01, a, vert };
    },
    // the label's fitted text budget and its TAP TARGET — render and
    // hit-testing must read the same numbers (the shared-rects invariant)
    labelMaxW: Math.max(56, Math.min(96, radius * 0.42)),
    labelRect: function (pi) {
      const l = this.label(pi);
      const w = this.labelMaxW + 18, h = 32;
      return { x: l.x - w / 2, y: l.y - h / 2, w, h };
    },
    // AFT-022 F5: the white OPTION tag's rect, computed HERE so render's
    // pill and input's tap target are literally the same geometry (the
    // shared-rects invariant). `inward` mirrors each section's offerFlag arg.
    offerPillRect: n => {
      const fw = Math.max(40, Math.min(54, n.r * 2.75)), fh = Math.max(13, Math.min(17, n.r * 0.8));
      const a = Number.isFinite(n.a) ? n.a : -Math.PI / 2;
      const dir = n.pillInward ? -1 : 1;
      const cx2 = n.cx + Math.cos(a) * dir * (n.r + fw * 0.42);
      const cy2 = n.cy + Math.sin(a) * dir * (n.r + fh * 0.68);
      const pad = 4;
      return { x: cx2 - fw / 2 - pad, y: cy2 - fh / 2 - pad, w: fw + pad * 2, h: fh + pad * 2, cx: cx2, cy: cy2, fw, fh };
    },
    node: (pi, ti) => at(spokeA(pi), inner + ti * step, drawR + (ti === 3 ? 1 : 0)),
    // a bridge sits on the BOUNDARY between its two wedges at mid-ring height
    mergeNode: mi => at(-Math.PI / 2 + MERGE_HALF_SLOTS[WEB_MERGES[mi].key] * Math.PI / 6, inner + 0.72 * step, drawR * 0.95),
    bridgeNode: bi => at(-Math.PI / 2 + bridgeHalfPos(WEB_BRIDGES[bi]) * Math.PI / 6,
      inner + 2.05 * step, drawR * 0.92),
    // fusions: adjacent pairs crown their own boundary just past the capstone
    // ring; cross-web pairs ride the FUSION HALO (axis of the spoke between
    // them, or an authored boundary for opposite pairs)
    fusionNode: fi => {
      const f = WEB_FUSIONS[fi];
      const a = -Math.PI / 2 + fusionHalfPos(f) * Math.PI / 6;
      return at(a, radius * (f.bridge ? 0.93 : 1.16), drawR + 2);
    },
    // apexes hold the outermost ring, beyond the halo
    apexNode: ai => at(-Math.PI / 2 + WEB_APEXES[ai].mapSlot * Math.PI / 3, radius * 1.3, drawR + 4),
    satNode: si => {
      const pi = Math.max(0, PATH_KEYS.indexOf(activeSatellites()[si].path));
      return at(spokeA(pi) + 0.3, radius * 0.93, Math.max(6, drawR * 0.72));
    },
  };
}
function applySecretUpgrade(secret) {
  if (!secret || G.secretUpg[secret.key]) return;
  G.secretUpg[secret.key] = true;
  if (secret.key === 'heart') {
    G.livesMax = Math.max(G.livesMax || G.lives, G.lives) + 1;
    G.lives = G.livesMax;
    G.mega = 1;
  }
}
function queueSecretRewardNotice() {
  const reward = G.secret.lastReward;
  if (!reward) return;
  setAnnounce(reward.icon, reward.color, reward.name + ' EQUIPPED',
    reward.desc, 3, 'SECRET UPGRADE · ONLY FOUND BEYOND THE ' + (SKIN.secret.riftName || 'RIFT'));
  G.secret.lastReward = null;
}
function beginUpgradeInstallFx(icon, color, name, pathKey = null, tierIdx = 0, big = false) {
  // `big` = a superskill acquisition — the same install language, held longer
  // and drawn larger (drawUpgradeInstallFx reads the flag)
  const dur = big ? 3.4 : 2.4;
  G.upgradeFx = { icon, color, name, pathKey, tierIdx, t: dur, max: dur, big };
  fieldSound('install');
}
// hand stays open minus the picked card — a single choose-2 event, never two
// chained drafts. Returns true when it kept the player in the draft.
function holdBonusPick(remaining) {
  if (!(G.bonusPicks > 1)) { G.bonusPicks = 0; return false; }
  G.bonusPicks--;
  // drop any leftover card the first install invalidated (slot caps, a path
  // capping, an apex prereq shifting) — the survivors are the real hand
  const still = (remaining || []).filter(c =>
    c.stack ? true
      : c.web ? (c.webKind === 'apex' ? apexEligible(c.web)
        : c.webKind === 'fusion' ? fusionEligible(c.web) : c.webKind === 'merge' ? mergeEligible(c.web) : bridgeEligible(c.web))
        : (pathLvl(c.pathKey) < 4 && c.tierIdx === pathLvl(c.pathKey)));
  G.upgradeChoices = still.length ? still : null;
  if (!G.upgradeChoices) { rollUpgradeChoices(); } // hand emptied → deal fresh, still one event
  if (!G.upgradeChoices) { G.bonusPicks = 0; return false; } // nothing left anywhere → resume play
  G.state = 'upgrade'; G.stateT = 0;
  draftSel = null;
  upgradeTreeOpen = false; // AFT-009R P4: cards are the one installation surface
  if (upgradeTreeOpen) syncTreeSelectionToDraft();
  return true;
}
// AFT-024: a RECOVERY hand (dealt by a knockout) presents over a retry that
// is already built and, on a finale, already resumed at its checkpoint
// round. Installing must hand that exact wave back — a rebuild here would
// silently replay the finale from round 0.
function resumeRecoveryDraft() {
  const back = (G.recoveryDraft && G.recoveryDraft.back) || 'play';
  G.recoveryDraft = null;
  G.upgradeChoices = null;
  upgradeTreeOpen = false;
  G.state = back === 'serve' ? 'serve' : 'play';
  G.stateT = 0;
  G.rerolled = false;
  G.invuln = Math.max(G.invuln, 2.5);
  G.enemyShotCD = Math.max(G.enemyShotCD || 0, 2.2);
  G.bossShotCD = Math.max(G.bossShotCD || 0, 2.2);
}
// THE QUICK PICK hands the SAME stage back: the second mini-round is armed by
// the clear block on the next update() frame (never buildLevel — that would
// replay the first). The pick proves itself first; the new flight then opens
// under a short fire grace, like every other resumed fight.
function resumeQuickPick() {
  const Q = G.quickPick;
  if (Q) G.qpTaken[Q.lvl] = true;
  G.quickPick = null;
  G.upgradeChoices = null;
  upgradeTreeOpen = false;
  G.state = 'play'; G.stateT = 0;
  G.rerolled = false;
  G.invuln = Math.max(G.invuln, 1.5);
  G.enemyShotCD = Math.max(G.enemyShotCD || 0, 2.2);
  beginProve(); // THE PROVING SHOT: the pick performs once before round two arrives
}
function pickUpgrade(i) {
  const c = G.upgradeChoices && G.upgradeChoices[i];
  if (!c) return;
  // AFT-009R P5: a REFORGE pick refunds the rank and BANKS an attunement
  // choice — legality was proven at offer time (webRegressibleLeaves), so
  // no installed transformation can break here.
  if (c.reforge) {
    const k = c.reforge.pathKey;
    statsUpgradePick('reforge:' + k);
    const t = regressPath(k);
    if (G.attune) G.attune.pending++;
    G.reforgeUsed = true;
    if (BUILD_FX.last) BUILD_FX.last.proved = true; // a refund is not a new install: nothing to prove
    beginUpgradeInstallFx(t ? t.icon : 'warp', '#ff8a65', (t ? t.name : 'RANK') + ' REFUNDED', 'reforge', 1);
    G.upgradeChoices = null; G.forge = null; draftSel = null;
    upgradeTreeOpen = false;
    SFX.power();
    if (rushArmoryNext()) return; // BOSS RUSH: the Forge is followed by the armory hands
    enterNextStage(); // build + serve, then THE VOYAGE when a realm was crossed
    setAnnounce('warp', '#ff8a65', 'REFORGED', 'THE RANK RETURNS AS A BANKED ATTUNEMENT CHOICE — IT OPENS AT THE NEXT SAFE BEAT', 3);
    return;
  }
  const remaining = G.upgradeChoices.filter((_, j) => j !== i);
  draftSel = null;
  if (c.secret) {
    statsUpgradePick('secret:' + (c.secret.key || c.secret.name)); // before buildLevel opens the next record
    applySecretUpgrade(c.secret);
    beginUpgradeInstallFx(c.secret.icon, c.secret.color, c.secret.name, 'secret', 3);
    G.secret.lastReward = c.secret;
    G.secret.rewardDraft = false;
    G.secret.vmax = false;
    G.upgradeChoices = G.secret.deferredChoices;
    G.secret.deferredChoices = null;
    upgradeTreeOpen = false; // AFT-009R P4: cards are the one installation surface
    if (upgradeTreeOpen) syncTreeSelectionToDraft();
    G.stateT = 0;
    G.rerolled = false;
    SFX.mega();
    if (!G.upgradeChoices) {
      if (rushArmoryNext()) return;
      enterNextStage(); // build + serve, then THE VOYAGE when a realm was crossed
      queueSecretRewardNotice();
    }
    return;
  }
  // WEB node pick: a Form II bridge synergy or a Final Form superskill.
  // Effects all read upgN(key) at use time, so installing is just ownership.
  if (c.web) {
    const kind = c.webKind || 'bridge';
    const big = kind === 'fusion' || kind === 'apex' || kind === 'merge';
    statsUpgradePick(c.web.key);
    G.upg[c.web.key] = 1;
    beginUpgradeInstallFx(c.web.icon, c.web.color, c.web.name, kind, 3, big);
    noteInstall({ key: c.web.key, kind, name: c.web.name, icon: c.web.icon, color: c.web.color, paths: c.web.paths,
      see: upgradeSeeLine(c), show: 'web', big });
    G.upgradeChoices = null;
    upgradeTreeOpen = false;
    if (kind === 'merge') SFX.merge(); else SFX.power();
    if (holdBonusPick(remaining)) return;
    if (G.recoveryDraft) { resumeRecoveryDraft(); return; }
    if (G.quickPick) { resumeQuickPick(); return; }
    G.forge = null; // AFT-009R P3: one Forge decision per realm
    if (rushArmoryNext()) return; // BOSS RUSH: skipped stages still pay their hands
    enterNextStage(); // build + serve, then THE VOYAGE when a realm was crossed
    if (G.justEvolved) { G.justEvolved = false; return; }
    setAnnounce(c.web.icon, c.web.color,
      kind === 'apex' ? '★★ ' + c.web.name + ' ★★' : big ? '★ ' + c.web.name + ' ★' : c.web.name,
      webNodeDesc(c.web), big ? 3.4 : 2.6,
      kind === 'merge' ? 'MERGED · ' + c.web.paths.map(pk => skinPathName(pk)).join(' + ') + ' · A NEW SLOT IS OPEN'
        : kind === 'apex' ? 'APEX TRANSFORMATION — THE RIG ITSELF HAS CHANGED'
        : kind === 'fusion' ? 'FUSION POWER ONLINE · ' + c.web.paths.map(pk => skinPathName(pk)).join(' × ')
          : 'BRIDGE SYNERGY ONLINE · ' + PATHS[c.web.paths[0]].name + ' × ' + PATHS[c.web.paths[1]].name);
    queueSecretRewardNotice();
    if (big && kind !== 'merge') SFX.mega();
    return;
  }
  // late-run mastery STACK pick (literal held item in SPACE JUNKIE)
  if (c.stack) {
    statsUpgradePick('stack:' + c.stack.key);
    G.stacks[c.stack.key] = (G.stacks[c.stack.key] || 0) + 1;
    beginUpgradeInstallFx(c.stack.icon, c.stack.color, c.stack.name, 'mastery', Math.min(3, G.stacks[c.stack.key] - 1));
    noteInstall({ key: 'stack:' + c.stack.key, kind: 'stack', name: c.stack.name, icon: c.stack.icon, color: c.stack.color,
      see: null, show: 'web' });
    G.upgradeChoices = null;
    upgradeTreeOpen = false;
    SFX.power();
    if (holdBonusPick(remaining)) return;
    if (G.recoveryDraft) { resumeRecoveryDraft(); return; }
    if (G.quickPick) { resumeQuickPick(); return; }
    G.forge = null; // AFT-009R P3: one Forge decision per realm
    if (rushArmoryNext()) return; // BOSS RUSH: skipped stages still pay their hands
    enterNextStage(); // build + serve, then THE VOYAGE when a realm was crossed
    setAnnounce(c.stack.icon, c.stack.color,
      c.stack.name + ' ×' + G.stacks[c.stack.key],
      c.stack.desc, 2.4, G.mode === 'junkie' ? lex('HELD ITEM STACKED — CHECK YOUR PILOT') : 'MASTERY STACKED — CHECK YOUR BUILD RAIL');
    queueSecretRewardNotice();
    return;
  }
  const junkieName = junkieTierName(c.pathKey, c.tierIdx);
  statsUpgradePick(c.pathKey + ':' + (c.tierIdx + 1));
  const tier = advancePath(c.pathKey);
  if (c.pathKey === 'bond') maybeRelicNotice(c.tierIdx === 0); // AFT-007: an OLD build's relic ranks explain the reforge; a first rank drafted today has nothing to explain
  beginUpgradeInstallFx(tier.icon, c.path.color, junkieName, c.pathKey, c.tierIdx);
  noteInstall({ key: tier.key, kind: 'tier', pathKey: c.pathKey, tierIdx: c.tierIdx, name: junkieName, icon: tier.icon,
    color: c.path.color, see: upgradeSeeLine(c), show: c.pathKey });
  G.upgradeChoices = null;
  upgradeTreeOpen = false;
  SFX.power();
  if (holdBonusPick(remaining)) return;
  if (G.recoveryDraft) { resumeRecoveryDraft(); return; }
  if (G.quickPick) { resumeQuickPick(); return; }
  G.forge = null; // AFT-009R P3: one Forge decision per realm
  const capped = pathLvl(c.pathKey) >= 4;
  if (rushArmoryNext()) return; // BOSS RUSH: skipped stages still pay their hands
  enterNextStage(); // build + serve, then THE VOYAGE when a realm was crossed
  // confirm AFTER buildLevel so the stage banner doesn't swallow it —
  // unless the partner just evolved, which is the bigger moment
  if (G.justEvolved) { G.justEvolved = false; return; }
  const shownName = junkieName;
  setAnnounce(tier.icon, c.path.color,
    (capped ? '★ ' : '') + shownName + (capped ? ' ★' : ''),
    tierDesc(c.pathKey, c.tierIdx), capped ? 3 : 2.2,
    (G.mode === 'junkie' ? lex('HELD ITEM EQUIPPED · ') : '') + skinPathName(c.pathKey) + ' PATH ' + pathLvl(c.pathKey) + '/4' + (capped ? ' — CAPSTONE UNLOCKED!' : ''));
  queueSecretRewardNotice();
  if (capped) SFX.mega();
}
// one fresh hand per draft — reroll keeps drafts from feeling dead when
// every offer misses your build
// ✦ grant a cheat item — marks the run so the best score isn't recorded
function applyCheat(i) {
  const it = SKIN.cheatItems[i];
  if (!it) return;
  if (!G.cheated) {
    G.cheated = true;
    setAnnounce('star', '#ffd54f', '✦ CHEATS ACTIVE ✦',
      "BEST SCORE WON'T BE SAVED THIS RUN", 2.6);
  }
  if (it.k === '_shield') { G.shieldCharges = Math.min(shieldCap(), G.shieldCharges + 1); SFX.shield(); }
  else if (it.k === '_mega') { G.mega = 1; SFX.mega(); }
  else if (it.k === '_life') { G.lives++; SFX.power(); }
  else if (it.k === '_element') {
    const ts2 = Object.keys(TYPE_COLORS);
    G.ballElement = ts2[Math.floor(gameRand() * ts2.length)];
    G.ballElementT = 30; G.resistStreak = 0;
    SFX.power();
  } else applyPower(modePower(POWERS[it.k]));
  addFloater(W / 2, H * 0.3, '✦ ' + it.label + ' ✦', '#ffd54f', 15);
}

function rerollDraft() {
  if (G.quickPick) return; // the quick pick is two fixed cards — never rerolled
  // AFT-009R P5: rerolls spend FOCUS CHARGES (2 to start, +1 per realm,
  // cap 3) — multiple rerolls of one hand are legal while charges last;
  // the rejected hand's keys stay avoided (the anti-repeat memory).
  if ((G.focus || 0) <= 0) return;
  G.focus--;
  G.rerolled = true;
  statsReroll();
  draftSel = null; // fresh hand, fresh inspection
  // AFT-020 MASTERED finales: the reroll PINS the hand's best offer (apex >
  // fusion > bridge > capstone > deepest tier) and rerolls only the rest —
  // selection control, never an extra rank
  const mastered = G.clearedStage === 2 && G.finale && G.finale.mastery && G.finale.mastery.mastered;
  let pinned = null;
  if (mastered && G.upgradeChoices) {
    const rank = c => c.webKind === 'apex' ? 5 : c.webKind === 'fusion' ? 4 : c.webKind === 'bridge' || c.webKind === 'merge' ? 3
      : c.pathKey ? (c.tierIdx === 3 ? 2 : 1) : 0;
    pinned = G.upgradeChoices.slice().sort((a, b) => rank(b) - rank(a))[0] || null;
  }
  rollUpgradeChoices();
  if (pinned && G.upgradeChoices) {
    const keyOf = c => c.pathKey ? 'p:' + c.pathKey : c.web ? 'w:' + c.web.key : 's:' + (c.stack && c.stack.key);
    if (!G.upgradeChoices.some(c => keyOf(c) === keyOf(pinned))) {
      // the pin may not smuggle a SECOND fusion/apex into the fresh hand
      const bigPin = pinned.webKind === 'fusion' || pinned.webKind === 'apex';
      const bigIdx = G.upgradeChoices.findIndex(c => c.webKind === 'fusion' || c.webKind === 'apex');
      if (bigPin && bigIdx >= 0) G.upgradeChoices[bigIdx] = pinned;
      else G.upgradeChoices[G.upgradeChoices.length - 1] = pinned;
    }
    setCombatNotice('MASTERED — YOUR BEST OFFER IS PINNED', '#ffd54f', 2);
  }
  if (upgradeTreeOpen) syncTreeSelectionToDraft();
  SFX.uiToggle();
}
function dexCloseGeom() { return { x: 14, y: 14, w: 110, h: 36 }; }
// act-boundary ceremony: a tap mid-scene jumps to the reveal; once the act
// card is up, a tap moves on to the draft
// results interstitial: one tap/key moves on — to the pending act ceremony
// if one queued behind it, otherwise straight to the draft. A short dwell
// stops the killing blow's tap from skipping the screen unseen.
// AFT-009R P3: after results, only a FINALE has a decision screen (the
// Forge) — ordinary stages roll straight into the next wave; the frequent
// picks ride the attunement levels now. The Rift bounty draft still shows.
function afterResultsDestination() {
  if (G.rush && G.rush.done) { finishRush(); return; } // BOSS RUSH: the ninth finale ends here
  if (G.forge || G.upgradeChoices || (G.secret && G.secret.rewardDraft)) {
    G.state = 'upgrade'; G.stateT = 0;
    // PACING STEP 3: a Forge with ONE possible action opens its hand
    // directly — a one-row menu is a tap that decides nothing. The hand is
    // a dealt decision surface and waits for the player like any other.
    if (G.forge && G.forge.step === 'menu' && !G.upgradeChoices && !(G.secret && G.secret.rewardDraft)) {
      const acts = forgeActions();
      if (acts.length === 1) { forgeChoose(acts[0].key); G.stateT = 0; }
    }
  } else {
    if (rushArmoryNext()) return;
    enterNextStage(); // build + serve, then THE VOYAGE when a realm was crossed
  }
}
function advanceResults() {
  if (G.state !== 'results' || G.stateT < 0.45) return;
  G.results = null;
  if (G.ceremony) { G.state = 'ceremony'; G.stateT = 0; }
  else afterResultsDestination();
  SFX.uiSelect();
}
function advanceCeremony() {
  const c = G.ceremony;
  if (!c) { afterResultsDestination(); return; }
  const doneAt = c.evo ? 3.4 : 2.2;
  if (c.t >= doneAt) { G.ceremony = null; afterResultsDestination(); SFX.power(); }
  else if (c.evo && c.t < 1.85) c.t = 1.85;
  else if (!c.evo) c.t = doneAt;
}
function retryFromSummary() {
  SESSION_STATS.restarts++;
  if (G.rush) startBossRush(G.rush.seed);
  else if (G.daily) startDailyRun();
  else resetRun(G.runStartLevel || 1, !!G.trial);
}
function trialFromSummary() {
  trialSel.region = regionIdx(G.level); trialSel.stage = stageIdx(G.level); trialSel.round = 0; trialSel.phase = 1;
  G.state = 'menu'; menuPage = 'setup'; setupStep = 'difficulty'; trialOpen = true;
}
function startTrialSelection() {
  trialOpen = false;
  resetRun(trialSel.region * STAGES + trialSel.stage + 1, true);
  // fourth STARFIGHTER tile forces the Rift encounter without changing the
  // player's persistent key or rewards.
  if (trialSel.stage === 2) jumpToGauntletRound(trialSel.round, trialSel.round >= 1 ? trialSel.phase : undefined);
}
async function shareDailyResult() {
  const text = dailyShareText();
  try {
    if (navigator.share) await navigator.share({ title: 'Wavebreaker Daily', text });
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    G.shareToast = 2.2;
  } catch (e) { /* cancelled share sheet: keep the summary open */ }
}
// PLAY goes straight into the fight (owner, 2026-12-22): the last vessel, oath
// and difficulty, or the recommended vessel for a first visit. Nothing is asked.
function quickPlay(modeKey) {
  vaultOpen = false;
  SETTINGS.mode = modeKey;
  SETTINGS.starter = quickStarter();
  if (SKIN.affinities && !SETTINGS.affinity) SETTINGS.affinity = 'none'; // fly unsworn
  saveSettings();
  resetRun(); SFX.uiLaunch();
}
// The hero chip: choose a vessel, a difficulty or a practice trial first.
function openSetupFor(modeKey) {
  vaultOpen = false;
  SETTINGS.mode = modeKey; saveSettings();
  setupStep = 'pilot'; menuPage = 'setup'; SFX.uiOpen();
  // AFT-023: a brand-new player lands on the guided archetype view with the
  // recommended vessel pre-selected — CONTINUE works immediately; every
  // choice stays one tap away
  pilotBrowseAll = false;
  const picks = heroPicks();
  if (picks ? !picks.some(p => p.key === SETTINGS.starter) : pilotFreshSession() && (!SETTINGS.starter || SETTINGS.starter === 'none')) {
    SETTINGS.starter = recommendedPilot();
    saveSettings();
  }
}
// a Field Guide page: a short dwell so the tap that was already landing
// cannot dismiss it unread, then TIPS OFF switches the guide off, anything
// else turns the page
function tipPress(x, y) {
  const t = G.tip;
  if (!t || t.age < 0.35) return;
  const L = tipLayout();
  if (L && L.off && inRect(x, y, L.off)) { closeTip(true); SFX.uiToggle(); return; }
  closeTip(false); SFX.uiSelect();
}
function onPress(x, y) {
  audio();
  uiPressAt(x, y); // UI motion: records which control went down (presentation only)
  if (G.reveal) { revealSkip(); return; } // AFT-002: the reveal owns the tap
  if (G.tip) { tipPress(x, y); return; } // THE FIELD GUIDE owns the tap
  if (G.state === 'voyage') {
    const button=voyageLayout().hunt;
    if (button && inRect(x,y,button)) acceptHunt(); else skipVoyage();
    return;
  }
  if (G.prove) { skipProve(); return; } // …and one tap skips the proving shot
  if (G.state === 'ending') {
    const E = G.ending;
    if (!E) { G.state = 'menu'; menuPage = 'modes'; return; }
    if (E.done) { // the two explicit choices on the final beat
      const B = endingButtons();
      if (inRect(x, y, B.spiral)) { beginTimeSpiral(); SFX.uiLaunch(); return; }
      if (inRect(x, y, B.title)) { G.ending = null; G.state = 'menu'; menuPage = 'modes'; SFX.uiBack(); return; }
      return;
    }
    if (E.t < 1.2) return; // beat one's silence cannot be skipped into by accident
    // a tap advances one beat; a returning champion skips straight to dawn
    if (E.seenBefore) { E.beat = 5; E.t = Math.max(E.t, ENDING_BEATS[3] + 0.01); return; }
    if (E.beat < 5) { E.t = ENDING_BEATS[E.beat - 1]; E.beat++; }
    return;
  }
  if (G.state === 'dex') {
    if (dossierDetail) { // AFT-013: the dossier page owns every tap while open
      const R = dossierPageRects || {};
      if (R.prev && inRect(x, y, R.prev)) { stepDossier(-1); return; }
      if (R.next && inRect(x, y, R.next)) { stepDossier(1); return; }
      if (R.card && inRect(x, y, R.card)) return; // the page itself is inert
      dossierDetail = null; SFX.uiClose(); return;   // outside → close
    }
    if (dexDetail) { // the gallery overlay owns every tap while open
      const R = dexDetailRects || {};
      if (R.radiant && inRect(x, y, R.radiant)) {
        if (DEXS.has(dexDetail.id)) { dexDetail.radiant = !dexDetail.radiant; SFX.uiToggle(); }
        else SFX.uiDeny();
        return;
      }
      if (R.prev && inRect(x, y, R.prev)) { stepDexDetail(-1); return; }
      if (R.next && inRect(x, y, R.next)) { stepDexDetail(1); return; }
      if (R.card && inRect(x, y, R.card)) return; // the card itself is inert
      dexDetail = null; SFX.uiClose(); return;       // outside → close
    }
    // AFT-013: the tab strip (collection | boss dossiers)
    const HL = dexHeadLayout();
    for (let i = 0; i < 2; i++) {
      if (inRect(x, y, HL.tabs[i])) {
        const want = i ? 'boss' : 'grid';
        if (dexTab !== want) { dexTab = want; dexScroll = 0; SFX.uiToggle(); }
        return;
      }
    }
    if (dexTab === 'boss') {
      const tile = y > HL.top - 4 ? dossierTileRects.find(c => inRect(x, y, c)) : null;
      if (tile) {
        if (tile.seen) { dossierDetail = { key: tile.key }; SFX.uiOpen(); }
        else SFX.uiDeny(); // unmet: a silhouette, a soft deny
        return;
      }
      if (inRect(x, y, dexCloseGeom())) { G.state = 'menu'; dexScroll = 0; SFX.uiBack(); }
      else if (!IS_TOUCH) { G.state = 'menu'; dexScroll = 0; SFX.uiBack(); }
      return;
    }
    const cell = dexCellRects.find(c => inRect(x, y, c));
    if (cell && DEX.has(cell.id)) { dexDetail = { id: cell.id, radiant: false }; SFX.uiOpen(); return; }
    if (inRect(x, y, dexCloseGeom())) { G.state = 'menu'; dexScroll = 0; dexDetail = null; SFX.uiBack(); }
    else if (!IS_TOUCH && !cell) { G.state = 'menu'; dexScroll = 0; SFX.uiBack(); } // desktop: click empty space returns
    return;
  }
  if (G.state === 'results') { advanceResults(); return; }
  if (G.state === 'ceremony') { advanceCeremony(); return; }
  if (G.state === 'gameover' && G.rush) { // BOSS RUSH summary: RETRY RUSH / TITLE
    const RL = rushSummaryLayout();
    if (G.stateT < 0.45) return; // the killing blow's tap never skips the summary
    if (inRect(x, y, RL.retry)) { retryFromSummary(); SFX.uiLaunch(); return; }
    if (inRect(x, y, RL.title)) { G.rush = null; G.state = 'menu'; menuPage = 'modes'; SFX.uiBack(); return; }
    return;
  }
  if (G.state === 'gameover') {
    const L = gameOverLayout();
    if (G.daily && inRect(x, y, L.share)) { shareDailyResult(); return; }
    if (inRect(x, y, L.button(0))) { retryFromSummary(); return; }
    if (inRect(x, y, L.button(1))) {
      if (RUN_CKPT && !G.daily && !G.trial) resumeRun();
      else { G.state = 'menu'; menuPage = 'modes'; }
      return;
    }
    if (inRect(x, y, L.button(2))) { trialFromSummary(); return; }
    if (inRect(x, y, L.button(3))) { G.state = 'menu'; menuPage = 'modes'; return; }
    return;
  }
  if (G.state === 'upgrade') {
    // AFT-009R P3: the Forge's ACTION MENU — three big rows, tap = choose
    if (G.forge && G.forge.step === 'menu' && G.stateT > 0.5) {
      const FL = upgradeLayout();
      const acts = forgeActions();
      for (let i = 0; i < acts.length; i++) {
        if (inRect(x, y, FL.card(i))) { forgeChoose(acts[i].key); return; }
      }
      return;
    }
    if (G.upgradeChoices && G.stateT > 0.8) {
      const L = upgradeLayout();
      if (upgradeTreeOpen) {
        const T = upgradeTreeLayout();
        if (inRect(x, y, T.close) || !inRect(x, y, T.panel)) { upgradeTreeOpen = false; SFX.uiClose(); return; }
        const zx = T.map.x + T.map.w / 2, zy = T.map.y + T.map.h / 2;
        if (inRect(x, y, T.zoomOut)) { setTreeZoomAt(zx, zy, treeZoom / 1.2); SFX.uiSelect(); return; }
        if (inRect(x, y, T.zoomIn)) { setTreeZoomAt(zx, zy, treeZoom * 1.2); SFX.uiSelect(); return; }
        if (inRect(x, y, T.fit)) { treeZoom = 0.65; treePan.x = 0; treePan.y = 0; upgradeTreeLayout(); SFX.uiSelect(); return; }
        if (inRect(x, y, T.focus)) {
          treeZoom = defaultTreeZoom(); treePan.x = 0; treePan.y = 0;
          ensureTreeSelVisible(); SFX.uiSelect(); return;
        }
        // AFT-009R P4: the JOURNAL LIST — big rows and filters; while it is
        // up, the map underneath takes no taps
        if (inRect(x, y, T.list)) { treeListMode = !treeListMode; treeListScroll = 0; SFX.uiToggle(); return; }
        if (treeListMode) {
          const LL = treeListLayout(T);
          for (const ch of LL.chips) {
            if (inRect(x, y, ch)) { treeListFilter = ch.f; treeListScroll = 0; SFX.uiToggle(); return; }
          }
          const entries = treeListEntries();
          for (let i = 0; i < entries.length; i++) {
            const r = LL.row(i);
            if (r.y + r.h < LL.top - 2 || r.y > T.map.y + T.map.h) continue;
            if (inRect(x, y, r)) {
              treeSel = entries[i].sel;
              const off = choiceIndexForSel(treeSel);
              if (off >= 0) draftSel = off;
              SFX.uiSelect(); return;
            }
          }
          return;
        }
        // AFT-009R P4: the constellation is a JOURNAL — it inspects and
        // orients but never installs. The confirm slot returns to the cards
        // (the only installation surface); reroll stays available here.
        if (inRect(x, y, T.confirm)) { upgradeTreeOpen = false; SFX.uiClose(); return; }
        if (!G.secret.rewardDraft && (G.focus || 0) > 0 && G.upgradeChoices && inRect(x, y, T.reroll)) { rerollDraft(); return; }
        // Tap a node to inspect it. Offered nodes also become the active pick,
        // but still require the dedicated INSTALL action below the details.
        // Bridges, superskills and satellites are addressable exactly like
        // tier nodes — one shared select routine keeps render + input honest.
        const selectMapNode = sel => {
          treeSel = sel;
          const offer = choiceIndexForSel(sel);
          if (offer >= 0) draftSel = offer;
          SFX.uiSelect();
        };
        // AFT-022 F5: tap resolution is OFFERED-FIRST and NEAREST-WINS. The
        // compact chart's enforced minimum scale makes neighbouring hit
        // boxes overlap, and the old first-match-in-list-order loops could
        // hand a tap aimed at a draft offer to a nearby LOCKED node (the
        // portrait playtest's "aimed at Option 3, inspected a locked node").
        // Non-offered nodes keep their exact rects; an OFFERED node's target
        // additionally includes its white OPTION tag (the shared
        // offerPillRect) and a slop ring matching its drawn halo.
        {
          const candidates = [];
          for (let pi = 0; pi < PATH_KEYS.length; pi++) {
            for (let ti = 0; ti < 4; ti++) {
              candidates.push({ sel: { kind: 'tier', pi, ti }, n: T.node(pi, ti), inward: ti === 3 });
            }
          }
          for (let fi = 0; fi < WEB_FUSIONS.length; fi++) {
            candidates.push({ sel: { kind: 'fusion', fi, pi: 0, ti: 3 }, n: T.fusionNode(fi), inward: true });
          }
          for (let ai = 0; ai < WEB_APEXES.length; ai++) {
            candidates.push({ sel: { kind: 'apex', ai, pi: 0, ti: 3 }, n: T.apexNode(ai), inward: true });
          }
          for (let mi = 0; mi < activeMerges().length; mi++) {
            candidates.push({ sel: { kind: 'merge', mi, pi: 0, ti: 0 }, n: T.mergeNode(mi), inward: false });
          }
          for (let bi = 0; bi < WEB_BRIDGES.length; bi++) {
            candidates.push({ sel: { kind: 'bridge', bi, pi: 0, ti: 0 }, n: T.bridgeNode(bi), inward: false });
          }
          for (let si = 0; si < activeSatellites().length; si++) {
            candidates.push({ sel: { kind: 'sat', si, pi: Math.max(0, PATH_KEYS.indexOf(activeSatellites()[si].path)), ti: 3 }, n: T.satNode(si), inward: true });
          }
          let best = null;
          for (const c of candidates) {
            const offer = choiceIndexForSel(c.sel);
            const d = Math.hypot(x - c.n.cx, y - c.n.cy);
            let hit = inRect(x, y, c.n);
            if (!hit && offer >= 0) {
              c.n.pillInward = c.inward;
              hit = d <= c.n.hitR + 12 || inRect(x, y, T.offerPillRect(c.n));
            }
            if (!hit) continue;
            // offers outrank non-offers wherever boxes overlap; distance to
            // the node's center breaks the remaining ties deterministically
            const score = (offer >= 0 ? 0 : 1e6) + d;
            if (!best || score < best.score) best = { sel: c.sel, score };
          }
          if (best) { selectMapNode(best.sel); return; }
        }
        // Tap a wedge LABEL to jump the cursor to that path's frontier —
        // its next installable tier (or the capstone when maxed) — and pan
        // it into view. Nodes hit-test first, so a label never steals a tap
        // that landed on a hex.
        for (let pi = 0; pi < PATH_KEYS.length; pi++) {
          if (inRect(x, y, T.labelRect(pi))) {
            selectMapNode({ kind: 'tier', pi, ti: Math.min(3, pathLvl(PATH_KEYS[pi])) });
            ensureTreeSelVisible();
            return;
          }
        }
        // Map drags are resolved by the pointer/touch gesture handlers so a
        // drag may begin over a dense node without installing or selecting it.
        return;
      }
      for (let i = 0; i < G.upgradeChoices.length; i++) {
        // first tap INSPECTS (highlight + path chain shown in place); only
        // CONFIRM applies it — no accidental picks while just reading
        if (inRect(x, y, L.card(i))) {
          if (draftSel !== i) { draftSel = i; SFX.uiSelect(); }
          return;
        }
      }
      if (draftSel != null && inRect(x, y, L.confirm)) { pickUpgrade(draftSel); return; }
      // AFT-009R P3: on a focused LINK/EVOLVE hand the reroll slot is BACK
      if (G.forge && G.forge.step === 'hand' && G.forge.action !== 'refine' && inRect(x, y, L.reroll)) { forgeBack(); return; }
      if (!G.secret.rewardDraft && (G.focus || 0) > 0 && inRect(x, y, L.reroll)) { rerollDraft(); return; }
      if (!G.secret.rewardDraft && inRect(x, y, L.tree)) { upgradeTreeOpen = true; syncTreeSelectionToDraft(); SFX.uiOpen(); return; }
    }
    return;
  }
  // Settings is the same modal whether it was opened from the title or from
  // pause. Slider taps must never leak through into steering or firing.
  if (advOpen && (G.state === 'menu' || paused)) {
    handleAdvancedPress(x, y);
    return;
  }
  if (G.state === 'menu') {
    if (trialOpen) {
      const T = trialLayout();
      if (inRect(x, y, T.close) || !inRect(x, y, { x: T.px, y: T.py, w: T.pw, h: T.ph })) {
        trialOpen = false; SFX.uiClose(); return;
      }
      for (let i = 0; i < SKIN.gens.length; i++) {
        if (inRect(x, y, T.region(i))) {
          trialSel.region = i;
          warmRevealArt(i); // the picked region's portraits load NOW, not at the reveal
          if (i !== 0 && trialSel.round === 3) trialSel.round = 2;
          // a RAID is one continuous encounter — only the full launch exists
          if (((finaleProfile(i) || {}).format || 'ladder') === 'raid') trialSel.round = 0;
          trialSel.phase = 1; // new region = new boss — reset the practice phase
          SFX.uiSelect(); return;
        }
      }
      for (let i = 0; i < STAGES; i++) {
        if (inRect(x, y, T.stage(i))) { trialSel.stage = i; trialSel.round = 0; trialSel.phase = 1; SFX.uiSelect(); return; }
      }
      if (T.rounds) {
        for (let i = 0; i < T.roundCount; i++) {
          if (inRect(x, y, T.round(i))) { trialSel.round = i; trialSel.phase = 1; SFX.uiSelect(); return; }
        }
      }
      if (T.phases) {
        for (let i = 0; i < T.phaseCount; i++) {
          if (inRect(x, y, T.phase(i))) { trialSel.phase = i + 1; SFX.uiSelect(); return; } // chips are 1-indexed phases
        }
      }
      if (inRect(x, y, T.start)) {
        startTrialSelection(); SFX.uiLaunch();
        return;
      }
      if (inRect(x, y, T.rush)) { startBossRush(); SFX.uiLaunch(); return; }
      return;
    }
    // PAGE 2 — two clear decisions: all partners first, then challenge.
    if (menuPage === 'skins') { skinChooserTap(x, y); return; }
    if (menuPage === 'setup') {
      const L = setupLayout();
      if (inRect(x, y, L.back)) {
        if (setupStep === 'difficulty') setupStep = 'pilot';
        else menuPage = 'modes';
        SFX.uiBack(); return;
      }
      if (setupStep === 'pilot') {
        const roster = heroPicks() || skinStarters();
        if (L.resume && inRect(x, y, L.resume)) { resumeRun(); SFX.uiLaunch(); return; }
        if (L.tab) for (let i = 0; i < SKIN.pickTabs.names.length; i++) {
          if (inRect(x, y, L.tab(i))) { if (i !== SKIN.pickTabs.at) SKIN.pickTabs.choose(i); SFX.uiToggle(); return; }
        }
        // AFT-023 first-session view: archetype cards + the BROWSE ALL door
        if (L.simple) {
          for (let i = 0; i < PILOT_ARCHETYPES.length; i++) {
            if (inRect(x, y, L.arch(i))) { SETTINGS.starter = PILOT_ARCHETYPES[i].key; saveSettings(); SFX.uiSelect(); return; }
          }
          if (inRect(x, y, L.browse)) { pilotBrowseAll = true; SFX.uiOpen(); return; }
        } else {
          for (let i = 0; i < roster.length; i++) {
            if (inRect(x, y, L.starter(i))) {
              SETTINGS.starter = roster[i].key; saveSettings();
              if (SKIN.quickPicks) quickPlay(SETTINGS.mode); // a short cast: the pick IS the launch
              else SFX.uiSelect();
              return;
            }
          }
        }
        if (L.none && inRect(x, y, L.none)) { SETTINGS.starter = 'none'; saveSettings(); SFX.uiSelect(); return; }
        if (inRect(x, y, L.next)) { setupStep = 'difficulty'; SFX.uiSelect(); return; }
      } else {
        if (inRect(x, y, L.editPilot)) { setupStep = 'pilot'; SFX.uiBack(); return; }
        if (L.affinity) {
          // AFT-023: FLY UNSWORN — the explicit neutral choice unblocks the
          // launch for a first session; the oath can be sworn on a later run
          if (L.affNone && inRect(x, y, L.affNone)) {
            SETTINGS.affinity = 'none';
            saveSettings(); SFX.uiSelect(); return;
          }
          const affs = ['light', 'dark'];
          for (let i = 0; i < 2; i++) {
            if (inRect(x, y, L.affinity(i))) {
              // committing to a path is a MOMENT, not a toggle — you can switch
              // sides here, but you can never return to "no side"
              SETTINGS.affinity = affs[i];
              G.affinityFx = { key: affs[i], until: G.time + 0.9 };
              saveSettings(); SFX.mega(); haptic('success'); return;
            }
          }
        }
        const keys = Object.keys(PRESETS);
        for (let i = 0; i < keys.length; i++) {
          if (inRect(x, y, presetGeom(i))) { SETTINGS.preset = keys[i]; saveSettings(); SFX.uiSelect(); return; }
        }
        if (inRect(x, y, startBtnGeom())) {
          // affinity skins launch only with a chosen path (LIGHT or DARK)
          if (SKIN.affinities && !SETTINGS.affinity) {
            G.affinityFx = { key: 'both', until: G.time + 0.9 };
            SFX.uiDeny();
            return;
          }
          resetRun(); SFX.uiLaunch(); return;
        }
        if (inRect(x, y, L.trial)) { trialOpen = true; SFX.uiOpen(); return; }
      }
      return;
    }
    // PAGE 1 — THE HOME SCREEN IS ONE GAME (2026-12-11). The hero card (and
    // its PLAY) starts the flight game at once; the chip in its corner opens
    // vessel and difficulty; CONTINUE resumes a saved
    // journey; the quiet square opens THE VAULT, where BREAKER, BLASTER and
    // the daily run live.
    const L = menuLayout();
    if (vaultOpen) { // the vault sheet is modal
      const V = vaultLayout();
      if (inRect(x, y, V.close) || !inRect(x, y, V.panel)) { vaultOpen = false; SFX.uiClose(); return; }
      if (inRect(x, y, V.daily)) { vaultOpen = false; startDailyRun(); SFX.uiLaunch(); return; }
      for (let i = 0; i < V.modes.length; i++) {
        if (inRect(x, y, V.card(i))) { quickPlay(V.modes[i]); return; }
      }
      return;
    }
    // CONTINUE outranks the skin pill: a return-player tap in any overlap
    // zone must resume the journey, never silently flip skins + reload
    if (L.resume && inRect(x, y, L.resume)) { resumeRun(); SFX.uiLaunch(); return; }
    if (skinPillRect && inRect(x, y, skinPillRect)) { SFX.uiOpen(); openSkinChooser(); return; }
    if (inRect(x, y, L.vault)) { vaultOpen = true; SFX.uiOpen(); return; }
    if (inRect(x, y, dexBtnGeom())) { G.state = 'dex'; dexScroll = 0; dexTab = 'grid'; dossierDetail = null; SFX.uiOpen(); return; }
    if (inRect(x, y, L.adv)) { advOpen = true; SFX.uiOpen(); return; }
    if (inRect(x, y, L.pick)) { openSetupFor('junkie'); return; }
    if (inRect(x, y, L.play)) { quickPlay('junkie'); return; }
    // the rest of the card is the primary action: resume a saved journey, else play
    if (inRect(x, y, L.hero)) {
      if (L.resume) { resumeRun(); SFX.uiLaunch(); } else quickPlay('junkie');
      return;
    }
    return;
  }
  if (paused) { // pause screen is modal: cheats, quit, else click resumes
    if (cheatOpen) {
      const C2 = cheatLayout();
      if (inRect(x, y, C2.close) || !inRect(x, y, { x: C2.px, y: C2.py, w: C2.pw, h: C2.ph })) {
        cheatOpen = false; SFX.uiClose(); return;
      }
      for (let i = 0; i < SKIN.cheatItems.length; i++) {
        if (inRect(x, y, C2.chip(i))) { applyCheat(i); return; }
      }
      return;
    }
    if (inRect(x, y, cheatBtnGeom())) { cheatOpen = true; SFX.uiOpen(); return; }
    if (inRect(x, y, pauseMusicGeom())) { toggleMusic(); return; } // AFT-021 P2: sound lives on pause
    if (inRect(x, y, pauseSettingsGeom())) {
      cheatOpen = false;
      // A phone player arriving from pause most likely needs pad size,
      // handedness, or follow speed; open directly on the useful tab.
      settingsPage = IS_TOUCH ? 1 : settingsPage;
      advOpen = true; SFX.uiOpen(); return;
    }
    if (inRect(x, y, pauseQuitGeom())) { cheatOpen = false; quitToMenu(); return; }
    paused = false;
    return;
  }
  // mega meter click zone (bottom-right) during desktop play
  if (!IS_TOUCH && G.state === 'play' && y > FLOOR() - 56 && x > W - 210) { tryMega(); return; }
  primaryAction();
}
// serve aim: a still paddle launches straight up; sliding sideways while you
// launch tilts the shot. The dotted guide shows it before you commit.
function serveAngle() {
  return -Math.PI / 2 + Math.max(-0.45, Math.min(0.45, G.paddle.speed * 0.0004));
}
// launch stuck balls / fire the blaster — shared by click, Space and the FIRE
// One heat funnel keeps basic and charged fire on the same warning language.
// Crossing 70% and 90% is deterministic — no random misfire — so skilled
// players can vent by rhythm before the two-second lockout lands.
function addWeaponHeat(amount) {
  const before = G.heat;
  G.heat = Math.min(1, G.heat + amount);
  if (before < 0.7 && G.heat >= 0.7) {
    tone(420, 0.09, 'sawtooth', 0.045, 120);
    // AFT-010 VISUAL SOUND CUES: the threshold beeps were the one cue with
    // no discrete visual (the gauge only creeps) — mirror them as floaters
    if (SETTINGS.visualCues) addFloater(G.paddle.x, shipY() - 62, 'HEAT 70%', '#ffd54f', 13);
  }
  if (before < 0.9 && G.heat >= 0.9) {
    tone(250, 0.14, 'sawtooth', 0.06, -80);
    haptic('warning');
    if (SETTINGS.visualCues) addFloater(G.paddle.x, shipY() - 62, 'HEAT 90%!', '#ff9d3d', 14);
  }
  if (G.heat >= 1 && G.overheat <= 0) {
    G.overheat = OVERHEAT_DUR;
    G.fireBufT = 0; // AFT-023c: an overheat swallows the queued tap — no ghost shot after the lockout
    statsOverheat();
    if (!skinArt('hud')) addFloater(G.paddle.x, shipY() - 44, 'OVERHEATED!', '#ff7043', 15);
    noiseBurst(0.3, 0.09);
  }
}

// button. `auto` marks held-button repeat fire (no denial beep spam).
// AFT-023c: the manual tap edge — a tap this close to the end of the fire
// cooldown fires immediately (0.075s on a 0.3s barrel ≈ a 25% cadence edge
// for active tapping over the assist's polled rhythm).
const MANUAL_FIRE_EDGE = 0.075;
function fireAction(auto = false) {
  if (paused) { paused = false; return; }
  if (G.state === 'serve') {
    G.balls.forEach(b => { if (b.stuck) { b.stuck = false; const a = serveAngle(); const sp = ballSp(); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; } });
    // VOLLEY capstone (classic only): TWIN ORB serves a second ball on a diverging vector
    if (G.mode === 'classic' && upgN('twin') && G.balls.length === 1) {
      const b0 = G.balls[0];
      G.balls.push(makeBall(b0.x, b0.y, Math.atan2(b0.vy, b0.vx) + 0.42));
    }
    G.state = 'play';
    if (G.level === 1 && G.mode === 'classic') G.coachStep = 1;
    return;
  }
  if (G.state !== 'play') return;
  const stuck = G.balls.filter(b => b.stuck);
  if (stuck.length) {
    stuck.forEach(b => {
      b.stuck = false;
      const a = -Math.PI / 2 + ((b.x - G.paddle.x) / paddleW()) * 1.1;
      const sp = ballSp();
      b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
    });
    return;
  }
  // CLASSIC has no free blaster — the ball is the weapon until tier 3 of an
  // offense path, a short LASER pickup, or Mega. Pressing fire otherwise no-ops.
  if (!blasterArmed()) return;
  if (G.overheat > 0) { if (!auto) tone(110, 0.09, 'sawtooth', 0.05, -40); return; }
  // AFT-023c: a MANUAL tap is never swallowed by the cooldown (owner report:
  // "I tap three times and it fires twice"). A tap in the final stretch of
  // the cooldown fires NOW — deliberate tapping outpaces the frame-polled
  // assist by up to ~25%, paying the honest per-second heat price — and an
  // earlier tap is BUFFERED and released the instant the barrel is ready
  // (update.js). The assist keeps its exact polled cadence: every heat
  // invariant measures the `auto` path, which is byte-identical.
  if (G.blasterCD > 0) {
    if (auto || G.blasterCD > MANUAL_FIRE_EDGE) {
      if (!auto) G.fireBufT = 0.35; // outlasts the longest barrel cooldown (0.3s) — a tap anywhere in the CD always lands
      return;
    }
    // manual tap inside the edge window — fall through and fire early
  }
  // HYPERNOVA CYCLE: during Mega an unbroken stream spins through 3 cadence
  // stages (the stream breaks — see tickEffects — and the stages fall away)
  // AFT-021 P6: HYPER's cadence bonus trims 25% → 18% (the VOLLEY probe ran
  // 40% under the path median; the capstone's heat cut is untouched)
  let cd = (upgN('hyper') ? 0.255 : 0.3) * starterMod('fireRate', 1);
  // OVERDRIVE cadence: Mega fires 20% faster while it lasts — a timed burst
  // on a meter you earned, not a fire-rate upgrade (the heat-fairness band
  // is measured on sustained NON-Mega fire and is untouched)
  if (G.megaT > 0) cd *= 0.8;
  if (upgN('hypernova') && G.megaT > 0) {
    cd *= [1, 0.94, 0.86, 0.77][G.novaStage] || 1;
    G.novaT = 0.7;
    if (++G.novaN >= 6 && G.novaStage < 3) {
      G.novaN = 0;
      G.novaStage++;
      tone(520 + G.novaStage * 180, 0.1, 'sawtooth', 0.05, 240);
      addFloater(G.paddle.x, shipY() - 64, 'HYPERNOVA STAGE ' + G.novaStage, '#ffff8d', 12);
    }
  }
  G.blasterCD = cd;
  ventTap(auto);
  // AFT-023c: a tap that fires DIRECTLY while another tap is still queued
  // consumed the window the queued tap was waiting for — refresh the queued
  // tap's lifetime so the owed shot survives the new cooldown and releases
  // at the next ready-barrel moment (three taps are three shots, always)
  if (!auto && G.fireBufT > 0) G.fireBufT = 0.35;
  G.shotsFired++;
  statsShotFired(false);
  // the build strip answers (presentation only): COOLANT earns its keep
  // exactly when the barrel is running warm, HYPER CYCLE on its cadence
  if (upgN('coolant') && G.heat > 0.45) buildPulse('coolant', 1600);
  if (upgN('hyper')) buildPulse('hyper', 2600);
  G.muzzle = 0.12;
  // Heat is TIME-normalised: a faster partner fires more shots, but each shot
  // contributes proportionally less heat. On Adventure, cold uninterrupted
  // basic fire reaches overheat in about seven seconds; tapping with pauses
  // remains comfortably sustainable.
  const torrent = starterMod('heat', 1);
  // §9.9: mastery cooling diminishes past five stacks and never drops heat
  // generation below ~55% of its pre-mastery value
  const masteryCool = Math.max(0.55, Math.pow(0.94, effStacks(G.stacks.ice || 0)));
  // HYPER CYCLE also runs the barrel cooler — without this, sustained fire is
  // heat-limited well below the faster cadence and the capstone adds no DPS
  const hyperCool = upgN('hyper') ? 0.85 : 1;
  // HYPERNOVA's upper stages run dangerously hot — the +30% sustain is real,
  // but stage three cooks the barrel (the plan's declared limiter)
  const novaHeat = G.novaStage ? [1, 1.1, 1.25, 1.5][G.novaStage] : 1;
  // Owner playtest 2026-12-16 ("the cooldown comes up a little too fast"): flight heatBuild −0.02 per preset
  // (normal 0.42 → 0.40) — sustained spam now overheats in ~9s instead of ~7.6s.
  const heatRate = G.mode === 'junkie' ? (preset().heatBuild || 0.40) : 0.4;
  // OVERDRIVE runs the barrel half as hot — Mega is the one window where
  // holding the trigger is the intended play
  const megaCool = G.megaT > 0 ? 0.5 : 1;
  addWeaponHeat(heatRate * cd * (1 - 0.25 * upgN('coolant')) * hyperCool * torrent * masteryCool * novaHeat * megaCool);
  // The shot IS the partner's attack in EVERY mode now — the SHAPE follows
  // the species, the color + type follow the current element. Classic's
  // armed blaster fires the same typed bolts the Starfighter pilot does.
  const pil = pilotInfo();
  if (G.mode === 'junkie') G.attackAnim = 1; // the pilot visibly ATTACKS — lunge + flash
  relicOnShot(); // AFT-007: every Nth attack also throws the returning glaive
  // PRISMSTORM ARRAY: the primed volley fans into five tuned lanes instead
  if (upgN('prismstorm') && G.prismReady) {
    G.prismReady = false;
    const lanes = counterElements(2);
    for (let i = 0; i < 5; i++) {
      G.lasers.push({
        x: G.paddle.x + (i - 2) * 24, y: shipY() - 16, basic: true, prism: true,
        powerMul: 0.5, mega: G.megaT > 0,
        shape: pil ? pil.shape : null,
        element: lanes[i % lanes.length] || (pil ? attackElement() : null),
        tier: pil ? G.starterLvl : 1,
      });
    }
    addFloater(G.paddle.x, shipY() - 58, 'PRISMSTORM!', '#64ffda', 13);
    SFX.laser();
    return;
  }
  const nBolts = upgN('twin') ? 2 : 1;
  const pulseEvery = upgN('impactX') ? 4 : 5;
  const pulse = !!upgN('pulse') && G.shotsFired % pulseEvery === 0;
  if (pulse) buildPulse(upgN('impactX') ? 'impactX' : 'pulse');
  if (nBolts > 1) buildPulse('twin', 2600);
  // CALIBRATED BARRAGE (shooter modes): a spent charge primed these volleys
  const calib = G.mode !== 'classic' && G.calibShots > 0;
  if (calib) G.calibShots--; // one prime per VOLLEY, not per bolt
  // AFT-021 P6: SHIELDED RETALIATION — the AEGIS path's bounded damage
  // conversion. While a shield charge is held, every 4th volley (3rd at the
  // capstone) rides with a heavy retaliation bolt: the defense you built
  // strikes back on a visible rhythm instead of tripling encounter time
  // (the L15 aegis probe ran 157s vs the 66s median). No button, no aim.
  if (G.mode !== 'classic' && pathLvl('aegis') >= 2 && G.shieldCharges > 0) {
    G.aegisRetalN = (G.aegisRetalN || 0) + 1;
    if (G.aegisRetalN >= (pathLvl('aegis') >= 4 ? 3 : 4)) {
      G.aegisRetalN = 0;
      G.lasers.push({
        x: G.paddle.x + 20, y: shipY() - 14, basic: true, retal: true,
        powerMul: 2.2, mega: G.megaT > 0,
        shape: pilotInfo() ? pilotInfo().shape : null,
        element: attackElement(), tier: G.starterLvl,
      });
      ringFx(G.paddle.x + 20, shipY() - 14, '#9ccc65', 3, 26, 2, 0.25);
    }
  }
  const cone = mergesOn() && upgN('scatter'); // SCATTER CANNON: one bolt's worth of flags, thrown as a cone
  for (let i = 0; i < (cone ? 1 : nBolts); i++) {
    const L = {
      x: G.paddle.x + (nBolts > 1 && !cone ? (i ? 11 : -11) : 0),
      y: shipY() - 16, basic: true, // fires from wherever the ship flies
      explosive: !!G.fx_fire, // splash is FIREBALL's identity — Mega keeps its ×bonus, not free AoE
      powerMul: nBolts > 1 ? 0.6 : 1,
      heavy: !!upgN('heavy'), pulse, nova: pulse && !!upgN('impactX'), calib,
      wall: !!(upgN('battery') && G.wallSeg > 0), // BULWARK: fire through the wall
      mega: G.megaT > 0,
      shape: pil.shape,
      element: attackElement(),
      tier: G.starterLvl, // the attack itself grows as the partner evolves
    };
    if (cone) scatterVolley(L); else G.lasers.push(L);
  }
  if (cone) SFX.scatter(); else SFX.blaster();
}
// shooter-mode heavy shot — a fat, piercing bolt scaled by how long you held
// the charge (c in 0..1). Distinct fat visual + a deeper report.
// resonant (Milestone 2): released inside the sweet-spot window right after
// the charge tops out — +25% power, +1 pierce, 30% less heat, its own chime.
// The timing reward, never a requirement: a plain full release stays strong.
function fireCharge(c, resonant = false) {
  if (G.state !== 'play') return;
  if (!blasterArmed()) return; // no paddle gun in classic — the charge can never fire
  G.chargedEver = true; // the charge tutor banner retires once you've done it
  G.lastChargeT = G.time; // the realm-1 DREAM MIRROR reads recent charges
  // AFT-021 P4: charge telemetry — every release records its full arc and
  // the time domains that were live, so a "the charge felt wrong" report is
  // answerable from DEV.report().chargeTelemetry instead of a guess
  {
    const cur = G.chargeCur || {};
    if (!G.chargeLog) G.chargeLog = [];
    G.chargeLog.push({
      pressMs: cur.pressMs || 0, fullS: cur.fullS ?? null,
      strength: +c.toFixed(2), resonant: !!resonant,
      fastFill: !!upgN('heavy'),
      domains: { speed: SETTINGS.speed, slow: !!G.fx_slow, chill: G.starterChillT > 0, dramatic: G.dramaticT > 0 },
      boltPxPerS: Math.round(900 * (typeof weaponScale === 'function' ? weaponScale() : 1)),
      cadenceMs: typeof PERF !== 'undefined' ? +PERF.cadenceAvg().toFixed(1) : null,
    });
    if (G.chargeLog.length > 24) G.chargeLog.shift();
    G.chargeCur = null;
  }
  statsShotFired(true);
  if (upgN('heavy')) buildPulse('heavy'); // HEAVY BOLT: the charge it sped up was just spent
  if (resonant) statsResonant();
  // AEGIS LANCE: while shielded, a full charge SPENDS one real shield and the
  // bolt becomes the lance — unstoppable, armor-breaking (fusion)
  let lanceShot = false;
  if (upgN('lance') && c >= 0.9 && G.shieldCharges > 0) {
    G.shieldCharges--;
    lanceShot = true;
    addFloater(G.paddle.x, shipY() - 72, 'AEGIS LANCE!', '#d4e157', 14);
    SFX.shield();
  }
  // AFT-023 WAR MACHINE re-forge: banked rail pressure is OFFENSE now — the
  // spent bar rides the rail shot as bounded bonus damage (on top of the heat
  // discount below), so the apex reads as the faster, riskier weapon-form
  // dance it was always meant to be, not a heat accessory a cool barrel
  // never needs (measured inert: 0 overheats across the L24 probe).
  const wmSpend = upgN('warmachine') ? G.railPressure : 0;
  const power = (1 + Math.round(c * 4)) * (upgN('impactX') ? 1.25 : 1) * (lanceShot ? 1.5 : 1)
    * (resonant ? 1.25 : 1) * (1 + 0.6 * wmSpend);
  const pierce = (lanceShot ? 99 : 1 + Math.round(c * 3)) + (resonant ? 1 : 0);  // drills through 1..4 blocks
  const pil = pilotInfo(); // every mode: the charge is the partner's big attack
  if (G.mode === 'junkie') G.attackAnim = 1.4; // charge release = the big attack animation
  G.lasers.push({
    x: G.paddle.x, y: shipY() - 18, basic: true, charged: true, lance: lanceShot,
    power, pierce, r: (12 + c * 22) * (upgN('heavy') ? 1.15 : 1),
    heavy: !!upgN('heavy'), explosive: !!G.fx_fire, mega: G.megaT > 0,
    shape: pil.shape,
    element: attackElement(),
    tier: G.starterLvl,
  });
  // the big shot dumps a decent slug of heat — a full charge is ~0.6 of the
  // bar, so leaning on the charge (or chaining them) really can overheat you.
  // WAR MACHINE spends banked rail pressure to run the shot far cooler
  // (wmSpend is read above, where it also rides the shot as damage).
  const heatMods = (1 - 0.25 * upgN('coolant')) * Math.max(0.55, Math.pow(0.94, effStacks(G.stacks.ice || 0))) * starterMod('heat', 1)
    * (1 - 0.45 * wmSpend);
  addWeaponHeat((0.30 + 0.30 * c) * heatMods * (resonant ? 0.7 : 1));
  G.muzzle = 0.18;
  G.shake = Math.min(G.shake + 2 + c * 4, 12);
  if (resonant) {
    addFloater(G.paddle.x, shipY() - 72, 'RESONANT!', '#80ffea', 15);
    ringFx(G.paddle.x, shipY() - 20, '#80ffea', 5, 74, 3, 0.4);
    tone(1240, 0.16, 'sine', 0.06, 320); // the crystalline timing chime
  }
  // WAR MACHINE: the rail spend never resets the gatling's cadence — the two
  // forms flow into each other, sharing only the heat bar
  if (upgN('warmachine')) {
    G.blasterCD = 0;
    if (wmSpend > 0.2) {
      ringFx(G.paddle.x, shipY() - 20, '#ff6e40', 5, 60, 3, 0.35);
      tone(120, 0.22, 'sawtooth', 0.07, 60); // the deeper rail report
      addFloater(G.paddle.x, shipY() - 72, 'RAIL +' + Math.round(60 * wmSpend) + '%', '#ff6e40', 13);
    }
    // AFT-023: a FULL bar spent is the apex's bounded sustain — the fold
    // vents as RAIL PLATING, a short grace so the all-in weapon form has a
    // survival beat of its own (the restart-death-spiral answer; never
    // stacks, never regenerates on its own)
    if (wmSpend >= 0.95) {
      G.invuln = Math.max(G.invuln, 1.3);
      addFloater(G.paddle.x, shipY() - 88, 'RAIL PLATING!', '#ffab91', 13);
    }
    G.railPressure = 0;
  }
  // CALIBRATED BARRAGE: the spent charge primes the next three volleys
  if (upgN('calibrated')) {
    G.calibShots = 3;
    addFloater(G.paddle.x, shipY() - 58, 'CALIBRATED!', '#ffcc80', 13);
  }
  if (c >= 0.9) crownRelease(); // CROWNED RELIC: a full charge fans the bank
  fusionChargeReleases(c); // meteor / cataclysm / shepherd / mirror / battery
  SFX.chargeShot(c); // AFT-027: the big shot has its own report (was the tap blip)
  tone(170 + c * 320, 0.2, 'sawtooth', 0.06, 300);
}
function primaryAction() {
  audio();
  // keyboard walks the two menu pages: mode select → setup → start
  if (G.state === 'menu') {
    if (!advOpen && !trialOpen && !vaultOpen) {
      if (menuPage === 'skins') { SFX.uiSelect(); closeSkinChooser(); return; }
      if (menuPage === 'setup') {
        if (setupStep === 'pilot' && SKIN.quickPicks) quickPlay(SETTINGS.mode);
        else if (setupStep === 'pilot') setupStep = 'difficulty';
        else resetRun();
      } else {
        if (RUN_CKPT) { resumeRun(); SFX.uiLaunch(); } else quickPlay('junkie');
      }
    }
    return;
  }
  if (G.state === 'gameover') { if (G.rush && G.stateT < 1) return; retryFromSummary(); return; } // a rush summary is READ before a key can retry
  if (G.state === 'results') { advanceResults(); return; }
  if (G.state === 'ceremony') { advanceCeremony(); return; }
  if (G.state === 'voyage') { skipVoyage(); return; }
  if (G.state === 'upgrade') return;
  fireAction();
}
function tryMega() {
  if (G.state !== 'play' || G.megaT > 0 || G.mega < 1) return;
  G.megaT = megaDur(); G.mega = 0;
  CinemaFX.emit(G.paddle.x,shipY(),attackElement(),'surge');
  statsMega();
  // the chosen path answers the transformation (light/dark skins): a radiant
  // gold or umbral violet shock rides the Mega activation
  const affCol = affinityColor();
  if (affCol) {
    ringFx(G.paddle.x, shipY(), affCol, 8, 150, 4, 0.55);
    burst(G.paddle.x, shipY(), affCol, 22, 300, 0.7);
  }
  // AURORA DRIVE: Mega opens with a typed nova against the nearest enemies
  if (upgN('aurora')) {
    const el = attackElement();
    const px = G.paddle.x, py = shipY();
    const targets = G.bricks.filter(b => !b.dead && !b.dormant && !b.barrier)
      .sort((a, b) => Math.hypot(a.bx + G.fx - px, a.by + G.fy - py) -
        Math.hypot(b.bx + G.fx - px, b.by + G.fy - py)).slice(0, 5);
    for (const br of targets) {
      const bx = br.bx + G.fx, by = br.by + G.fy;
      ringFx(bx, by, TYPE_COLORS[el] || '#ffd54f', 4, 40, 3, 0.35);
      damageBrick(br, 0.8, bx, by, el);
    }
    ringFx(px, py, TYPE_COLORS[el] || '#ffd54f', 10, 150, 5, 0.5);
  }
  // REACTIVE OVERDRIVE: entering Mega regrows one missing shield (on cooldown)
  if (upgN('reactive') && G.reactiveCD <= 0 && tryShieldGain('reactive')) {
    G.reactiveCD = 20;
    addFloater(G.paddle.x, shipY() - 62, 'REACTIVE SHIELD!', '#dce775', 13);
    SFX.shield();
  }
  // ELEMENTAL ASCENSION: the retune clock starts NOW (fusion)
  if (upgN('ascension')) G.ascendT = 0.01;
  // VICTORY FORMATION: Mega at full Sync calls the partner squadron
  if (upgN('formation') && G.syncMeter >= 8) {
    G.syncMeter = 0;
    G.squadT = 8;
    G.squadCD = 0;
    addFloater(G.paddle.x, shipY() - 78, 'VICTORY FORMATION!', '#ffd180', 15);
    SFX.gotcha();
  }
  // classic is ball-first with no charge input, so every charge-released
  // fusion fires on Mega activation instead (recipes force an offense path
  // to rank 3+, so the sidearm is always armed there)
  if (G.mode === 'classic') {
    classicFusionReleases();
    crownRelease(); // AFT-007 BREAKER adapter: Mega ignition fans the relic bank
  }
  G.shake = 14;
  // AFT-027: ignition is a MOMENT — a gold flash (never hurt-red), a wide
  // ring off the hull, a sub drop and a beat of hit-stop. Presentation only.
  flashFx(0.2, '255,213,79');
  ringFx(G.paddle.x, shipY(), '#ffd54f', 12, Math.min(W * 0.55, 300), 5, 0.6);
  ringFx(G.paddle.x, shipY(), '#ffffff', 8, Math.min(W * 0.3, 170), 3, 0.42);
  G.freeze = Math.max(G.freeze, 0.09);
  SFX.surgeIgnite();
  haptic('ability');
  SFX.mega();
  // mode-honest — calm classic has no guns, the shooters get support fire
  setAnnounce('mega', '#ffd54f', SKIN.strings.megaBang || 'MEGA EVOLUTION!',
    G.mode === 'classic' ? 'PIERCING OVERDRIVE BALL' : 'PIERCING BOLTS · AUTO SUPPORT FIRE', 2.5);
}
