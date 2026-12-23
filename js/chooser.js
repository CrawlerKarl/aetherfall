'use strict';
// ============================================================
//  THE SKIN CHOOSER (owner, 2026-12-22: "I want it to be a first option on
//  the public site to choose the skin"). A page of the menu
//  (menuPage === 'skins'): one card per registered edition, each painted by
//  its own SKINS[id].cover(rect, t). It opens first on every fresh visit and
//  again from the edition pill. Picking the edition already loaded just
//  closes it; any other saves the choice and reloads.
//  Render and input share skinChooserLayout().
// ============================================================
// Games that are NOT editions of this engine: their own folder, their own page.
// They get a card here and nothing else; a tap leaves for that page.
const SIBLING_GAMES = {
  laststar: { brand: 'LAST STAR', tag: 'KEEP THE LAST STAR ALIVE', accent: '#ffb648', href: 'laststar/index.html', cover: (() => {
    let im = null;
    return (R, t, barH) => {
      if (!im) { im = new Image(); im.decoding = 'async'; im.src = 'laststar/cover.webp'; }
      ctx.fillStyle = '#0a1420'; ctx.fillRect(R.x, R.y, R.w, R.h);
      if (!im.complete || !im.naturalWidth) return;
      const h = R.h - barH, k = Math.max(R.w / im.naturalWidth, h / im.naturalHeight), sw = R.w / k, sh = h / k;
      ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) * (sw > sh * 1.4 ? 0.2 : 0.42), sw, sh, R.x, R.y, R.w, h);
    };
  })() },
};
const chooserCard = id => SKINS[id] || SIBLING_GAMES[id];
const SKIN_SEEN_KEY = 'pkbrk-skinpick'; // per TAB, so the reload after a pick does not ask twice

function skinChooserSeen(mark) {
  try {
    if (mark) sessionStorage.setItem(SKIN_SEEN_KEY, '1');
    return !!sessionStorage.getItem(SKIN_SEEN_KEY);
  } catch (e) { return false; } // blocked storage: asking again is harmless
}
// first thing on a fresh visit; a ?skin= link has already chosen, and
// automation / dev launches land on the title as before (?skins forces it)
function skinChooserDue() {
  if (!skinToggleAvailable()) return false;
  const q = new URLSearchParams(location.search);
  if (q.has('skins')) return true;
  if (SKIN_QS || q.has('dev') || window.__SUITE || (typeof navigator !== 'undefined' && navigator.webdriver)) return false;
  return !skinChooserSeen();
}
function openSkinChooser() { G.state = 'menu'; menuPage = 'skins'; vaultOpen = advOpen = trialOpen = false; }
function closeSkinChooser() { skinChooserSeen(true); landOnEdition(); }
// where an edition opens (owner, 2026-12-22: "take me straight to the screen
// when I do the Dragon Ball Z one"): a short cast goes straight to its heroes,
// where one tap starts the fight; the others open on their title
function landOnEdition() {
  menuPage = 'modes';
  if (SKIN.quickPicks) openSetupFor('junkie');
}
function pickSkin(id) {
  if (SIBLING_GAMES[id]) { location.href = SIBLING_GAMES[id].href; return; }
  if (!SKINS[id]) return;
  skinChooserSeen(true);
  if (id === SKIN.id) { closeSkinChooser(); return; }
  SETTINGS.skin = id;
  saveSettings();
  // named in the link, because the public site's plain address is LAST STAR
  location.href = location.pathname + '?skin=' + id;
}

function skinChooserLayout() {
  const ids = Object.keys(SKINS).concat(Object.keys(SIBLING_GAMES)), n = ids.length;
  const st = typeof SAFE_T !== 'undefined' ? SAFE_T : 0, sb = typeof SAFE_B !== 'undefined' ? SAFE_B : 0;
  const wide = W > H, short = H < 480;
  const pad = short ? 12 : 16, gap = n > 4 && Math.min(W, H) < 480 ? 8 : short ? 10 : 14;
  const headH = short ? 44 : 76;
  const top = st + headH, room = H - top - sb - pad;
  const pw = Math.min(W - pad * 2, wide ? 1180 : 620), px = (W - pw) / 2;
  const cw = wide ? (pw - gap * (n - 1)) / n : pw;
  const ch = Math.min(wide ? 620 : 420, wide ? room : (room - gap * (n - 1)) / n);
  const y0 = top + Math.max(0, (room - (wide ? ch : ch * n + gap * (n - 1))) / 2);
  const cards = ids.map((id, i) => ({ id, x: wide ? px + i * (cw + gap) : px, y: wide ? y0 : y0 + i * (ch + gap), w: cw, h: ch }));
  return { cards, titleY: st + headH * (short ? 0.5 : 0.42), subY: short ? null : st + headH * 0.76, titleSize: short ? 18 : Math.min(26, W / 17), pw };
}

function skinChooserTap(x, y) {
  const c = skinChooserLayout().cards.find(c => inRect(x, y, c));
  if (!c) return;
  if (c.id === SKIN.id) SFX.uiSelect(); else SFX.uiLaunch();
  pickSkin(c.id);
}

function drawSkinChooser() {
  const L = skinChooserLayout(), st = uiSurfaceT('skins'), en = uiEnter(st, 0.3);
  SCREEN_VOICE.raw = true; // editions are named in their OWN words here
  ctx.save();
  try {
    ctx.fillStyle = '#080b1c'; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = en.a;
    fitLabel('CHOOSE YOUR GAME', W / 2, L.titleY, { size: L.titleSize, min: 14, weight: 900, color: UI.ink, maxW: L.pw });
    if (L.subY) fitLabel('You can switch any time from the title screen', W / 2, L.subY, { size: 12, min: 9, weight: 600, color: UI.sub, maxW: L.pw });
    L.cards.forEach((c, i) => {
      const S = chooserCard(c.id), e = uiEnter(st - 0.06 * (i + 1), 0.34), p = uiHit(c, 18), hov = UIM_HOV;
      const accent = S.accent || UI.gold;
      ctx.save();
      ctx.globalAlpha = e.a; ctx.translate(0, e.dy + 2 * Math.max(0, p));
      uiPanel(c.x, c.y, c.w, c.h, { accent, sel: hov, lift: true, r: 18 });
      const art = { x: c.x + 5, y: c.y + 5, w: c.w - 10, h: c.h - 10 }, barH = Math.min(76, c.h * 0.4);
      ctx.save();
      roundRect(art.x, art.y, art.w, art.h, 14); ctx.clip();
      if (S.cover) S.cover(art, UIM.now, barH);
      ctx.fillStyle = 'rgba(8,11,28,0.86)'; ctx.fillRect(art.x, art.y + art.h - barH, art.w, barH);
      ctx.fillStyle = accent; ctx.fillRect(art.x, art.y + art.h - barH, art.w, 2);
      ctx.restore();
      const go = { w: c.w < 300 ? 0 : 74, h: 36 }, by = art.y + art.h - barH / 2, narrow = !go.w, side = narrow ? 8 : 14, tx = art.x + side, tw = art.w - side * 2 - (go.w ? go.w + 8 : 0);
      fitLabel(S.brand, tx, by - (S.tag ? (narrow ? 16 : 10) : 0), { size: narrow ? 18 : 22, min: narrow ? 10 : 13, weight: 900, color: UI.ink, maxW: tw, align: 'left' });
      // four editions side by side on a landscape phone: the tag takes two lines
      if (S.tag && narrow) fitLabelWrap(S.tag, tx, by + 6, { size: 10, min: 9, weight: 700, color: UI.sub, maxW: tw, align: 'left', maxLines: 2 });
      else if (S.tag) fitLabel(S.tag, tx, by + 15, { size: 11.5, min: 9, weight: 700, color: UI.sub, maxW: tw, align: 'left' });
      if (go.w) uiButton({ x: art.x + art.w - go.w - 12, y: by - go.h / 2, w: go.w, h: go.h }, 'PLAY', { primary: true, accent, size: 12 });
      uiPressGlow(c, 18, p);
      ctx.restore();
    });
  } finally { ctx.restore(); SCREEN_VOICE.raw = false; }
}

// AETHERFALL's card: its first realm, its first vessel and three of its foes.
// (Set here, after every reskin has adopted, so none of them inherits it.)
SKINS.aetherfall.cover = (() => {
  let im = null, file = '';
  return (R, t, barH) => {
    const A = SKINS.aetherfall, f = R.w > R.h ? REALM_ART[0].wide : REALM_ART[0].file;
    if (f !== file) { file = f; im = new Image(); im.decoding = 'async'; im.src = f; }
    ctx.fillStyle = REALM_ART[0].dusk; ctx.fillRect(R.x, R.y, R.w, R.h);
    if (im.complete && im.naturalWidth) {
      const k = Math.max(R.w / im.naturalWidth, R.h / im.naturalHeight), sw = R.w / k, sh = R.h / k;
      ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) * 0.45, sw, sh, R.x, R.y, R.w, R.h);
    }
    const h = R.h - barH, s = Math.min(h * 0.86, R.w * 0.56), bob = SETTINGS.reduceFlash ? 0 : Math.sin(t * 1.6) * 3, foe = Math.min(s * 0.42, 74);
    A.gens[0].tiers[1].slice(0, 3).forEach(([id], i) => {
      const e = A.spriteMaker(id, false);
      if (e) ctx.drawImage(e, R.x + R.w * (0.06 + i * 0.15), R.y + h * (0.12 + (i % 2) * 0.2) - bob, foe, foe);
    });
    const v = A.spriteMaker(A.starterMon.electric.ids[1], false);
    if (v) ctx.drawImage(v, R.x + R.w * 0.73 - s / 2, R.y + h * 0.52 - s / 2 + bob, s, s);
  };
})();

if (skinChooserDue()) openSkinChooser();
else if (SKIN.quickPicks && !window.__SUITE && !new URLSearchParams(location.search).has('dev')) landOnEdition();
