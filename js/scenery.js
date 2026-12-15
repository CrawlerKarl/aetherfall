'use strict';
// ============================================================
//  REGION BACKGROUNDS (prerendered per gen)
// ============================================================
// The backdrop is a DEPTH STACK, every layer baked once per scene (and on
// resize — setup.js resets bgGen):
//   bgSky     full screen — sky gradient, celestial body, horizon clouds, aurora
//   bgFar     CROPPED band — the distant silhouette range, hazed toward the
//             horizon colour, slow parallax (drawn at bgFarTop)
//   bgScenery CROPPED band — the realm's landmark silhouettes, fast parallax
//             (drawn at bgSceneryTop; rows above its content are empty, so the
//             crop is pixel-identical and saves the painted area)
//   bgWash    full screen — combat contrast + atmosphere (gameplay only)
// Everything here uses its own seeded sRand or Math.random — NEVER gameRand.
let bgSky = null, bgScenery = null, bgWash = null, bgGen = -1;
let bgFar = null, bgFarTop = 0, bgSceneryTop = 0;
// how dark the current sky is (0 bright day … 1 true night) — the starfield
// and other night-only dressing read this so stars never shine at noon
let SCENE_DARK = 1;
// how lit the windows are: dim by day, glowing at dusk/night, dead in a blackout
let SCENE_LIT = 1;
function sRand(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}
// ---- THE SCENE DIRECTOR (WORLD_BOSS_FINALE_PLAN §4-5, sky slice). Night is
// now a special event, not the default: every region tells a three-beat
// environmental story — Arrival (broad, inviting, usually daylight),
// Challenge (weather/light intensifies), Legendary (the boss transforms the
// sky). Each entry: sky [zenith, mid, horizon], celestial body, darkness,
// plus optional dressing: cloud (0..1 horizon cloud-bank density), low
// (cloud SEA below the viewer), aurora (night ribbons), blackout (no lights).
const SCENE_SKIES = [
  [ { sky: ['#9fc4e8', '#ffd0a0', '#ffe9c0'], cel: 'sunrise', dark: 0 },
    { sky: ['#7fb2df', '#9fb4c4', '#c8ccc9'], cel: 'noon', dark: 0, cloud: 0.8 },        // Route Stormfront
    { sky: ['#1a2450', '#33306b', '#5a3f6e'], cel: 'moon', dark: 0.8 } ],    // Cerulean Psychic Break
  [ { sky: ['#a8c8e8', '#e8c9a0', '#f4e0b8'], cel: 'sunrise', dark: 0, cloud: 0.25 },
    { sky: ['#3d3358', '#7a4a63', '#c96f4a'], cel: 'sunset', dark: 0.25, cloud: 0.4 },   // Lantern Dusk
    { sky: ['#141b3d', '#243057', '#3c4a72'], cel: 'moon', dark: 0.9, cloud: 1 } ],    // Sacred Tempest
  [ { sky: ['#3fa9e8', '#7fc9ef', '#c9ecf7'], cel: 'noon', dark: 0, cloud: 0.3 },
    { sky: ['#4a5f78', '#5d7186', '#8195a3'], cel: 'none', dark: 0.15, cloud: 1 },     // Monsoon Basin
    { sky: ['#7fb8e8', '#ffd9a0', '#f0f4f7'], cel: 'noon', dark: 0, cloud: 0.8, low: true } ],      // Sky Pillar (above the storm)
  [ { sky: ['#bcd8ef', '#dce9f4', '#f0f6fa'], cel: 'noon', dark: 0 },
    { sky: ['#9fb2c4', '#c3cedb', '#e8edf2'], cel: 'none', dark: 0.05, cloud: 0.9 },     // Coronet Whiteout
    { sky: ['#1a1440', '#3d2f68', '#7a5a9e'], cel: 'moon', dark: 0.85, aurora: true } ],   // Spear Pillar Time Fracture
  [ { sky: ['#5fb0e8', '#90cbef', '#cfe9f7'], cel: 'noon', dark: 0 },
    { sky: ['#4a3468', '#b85a7a', '#ff9d5c'], cel: 'sunset', dark: 0.2, cloud: 0.35 },    // Neon Rush Hour
    { sky: ['#05070f', '#0a0f1e', '#141a2e'], cel: 'none', dark: 1, blackout: true } ],      // City Blackout
  [ { sky: ['#c9d4f0', '#f4c9d4', '#ffe4d0'], cel: 'sunrise', dark: 0, cloud: 0.3 },
    { sky: ['#2d3a6e', '#4a5a9e', '#8a7ab8'], cel: 'none', dark: 0.5 },      // Festival Blue Hour
    { sky: ['#3d1020', '#571626', '#7a1e2e'], cel: 'eclipse', dark: 0.6, cloud: 0.5 } ], // Black Sun
  [ { sky: ['#2f9fe8', '#6fc4ef', '#b8e8f7'], cel: 'noon', dark: 0, cloud: 0.3 },
    { sky: ['#5a2d4a', '#c4523d', '#ff9d4a'], cel: 'sunset', dark: 0.15, cloud: 0.4 },   // Fire Festival Sunset
    { sky: ['#0d1333', '#1e2a57', '#3d4a7a'], cel: 'bigmoon', dark: 1, aurora: true } ],   // Lunar Rite
  [ { sky: ['#8fa8bc', '#b0c3d1', '#d5dfe6'], cel: 'none', dark: 0.05, cloud: 0.8 },
    { sky: ['#2d3550', '#40507a', '#5a6f9e'], cel: 'none', dark: 0.35, cloud: 0.6 },     // Floodlight Cup
    { sky: ['#2e0d16', '#571626', '#8a2432'], cel: 'eclipse', dark: 0.7, cloud: 0.8 } ], // Darkest Day
  [ { sky: ['#7fb8e8', '#ffce8a', '#ffe9c0'], cel: 'sunrise', dark: 0 },
    { sky: ['#3f9fe8', '#8fc9ef', '#e8d9b0'], cel: 'noon', dark: 0, cloud: 0.3 },        // Treasure-Road Noon
    { sky: ['#4a3d8a', '#8a5ab8', '#ffb88a'], cel: 'sunrise', dark: 0.45, aurora: true } ],// Temporal Garden dawn
];
// ---- colour helpers (bake-time only) ----
function hexRgb(h) {
  const n = parseInt(String(h).slice(1, 7), 16) || 0;
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function mixCol(a, b, t) {
  const pa = hexRgb(a), pb = hexRgb(b);
  const m = i => Math.round(pa[i] + (pb[i] - pa[i]) * t);
  return '#' + ((1 << 24) | (m(0) << 16) | (m(1) << 8) | m(2)).toString(16).slice(1);
}
function rgbaOf(h, a) { const p = hexRgb(h); return 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + a + ')'; }
// Crop a full-viewport bake down to the rows that actually hold pixels — the
// gate budgets PAINTED SCREENS, and most scenery lives in the lower half.
// Reads alpha once at bake time, in row chunks, stopping at the first content.
function cropToContent(cv) {
  let top = 0;
  try {
    const cc = cv.getContext('2d'), CH = 24;
    scan: for (let y0 = 0; y0 < cv.height; y0 += CH) {
      const h = Math.min(CH, cv.height - y0);
      const d = cc.getImageData(0, y0, cv.width, h).data;
      for (let i = 3; i < d.length; i += 4) if (d[i]) { top = y0 + Math.floor((i >> 2) / cv.width); break scan; }
      top = y0 + h;
    }
  } catch (e) { return { cv, top: 0 }; }
  top = Math.max(0, Math.min(cv.height - 1, top - 2));
  if (top < 4) return { cv, top: 0 };
  const out = document.createElement('canvas');
  out.width = cv.width; out.height = cv.height - top;
  out.getContext('2d').drawImage(cv, 0, -top);
  return { cv: out, top };
}
// ---- CELESTIAL BODIES: soft halo, limb shading, craters, corona — baked
// straight into the (cached) sky canvas, so they cost nothing per frame.
function paintSun(sc, x, y, r, low, warm) {
  const edge = warm ? '#ff9a52' : (low ? '#ffc070' : '#ffe6a0');
  let g = sc.createRadialGradient(x, y, r * 0.6, x, y, r * 7);
  g.addColorStop(0, 'rgba(255,238,205,0.34)'); g.addColorStop(0.3, 'rgba(255,226,180,0.11)');
  g.addColorStop(1, 'rgba(255,220,170,0)');
  sc.fillStyle = g; sc.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
  if (low) { // the sun's light pooled along the horizon
    sc.save(); sc.translate(x, y); sc.scale(3.4, 0.5);
    g = sc.createRadialGradient(0, 0, 0, 0, 0, r * 4.5);
    g.addColorStop(0, rgbaOf(edge, 0.3)); g.addColorStop(1, rgbaOf(edge, 0));
    sc.fillStyle = g; sc.beginPath(); sc.arc(0, 0, r * 4.5, 0, Math.PI * 2); sc.fill();
    sc.restore();
  }
  g = sc.createRadialGradient(x, y, r * 0.85, x, y, r * 1.9);
  g.addColorStop(0, 'rgba(255,246,222,0.45)'); g.addColorStop(1, 'rgba(255,246,222,0)');
  sc.fillStyle = g; sc.beginPath(); sc.arc(x, y, r * 1.9, 0, Math.PI * 2); sc.fill();
  // limb darkening: a hot white core falling off to a warmer rim
  g = sc.createRadialGradient(x - r * 0.12, y - r * 0.12, 0, x, y, r);
  g.addColorStop(0, '#fffdf3'); g.addColorStop(0.6, '#fff1c8'); g.addColorStop(1, edge);
  sc.fillStyle = g;
  sc.beginPath(); sc.ellipse(x, y, r, low ? r * 0.93 : r, 0, 0, Math.PI * 2); sc.fill();
}
function paintMoon(sc, rnd, x, y, r, alpha) {
  let g = sc.createRadialGradient(x, y, r * 0.9, x, y, r * 3.2);
  g.addColorStop(0, 'rgba(214,222,255,0.17)'); g.addColorStop(0.35, 'rgba(200,210,250,0.06)');
  g.addColorStop(1, 'rgba(200,210,250,0)');
  sc.fillStyle = g; sc.fillRect(x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4);
  sc.save();
  sc.globalAlpha = alpha;
  sc.beginPath(); sc.arc(x, y, r, 0, Math.PI * 2); sc.clip();
  // lit from the upper left — a sphere, not a sticker
  g = sc.createRadialGradient(x - r * 0.38, y - r * 0.38, r * 0.05, x, y, r * 1.08);
  g.addColorStop(0, '#f4f5fb'); g.addColorStop(0.55, '#cfd3e6'); g.addColorStop(1, '#8a90ad');
  sc.fillStyle = g; sc.fillRect(x - r, y - r, r * 2, r * 2);
  // maria — soft dark seas
  sc.fillStyle = 'rgba(112,120,154,0.3)';
  for (const [mx, my, mr] of [[-0.3, -0.2, 0.3], [0.2, 0.12, 0.24], [-0.05, 0.4, 0.17], [0.32, -0.32, 0.14]]) {
    sc.beginPath(); sc.ellipse(x + mx * r, y + my * r, mr * r * 1.15, mr * r * 0.85, rnd() * 3, 0, Math.PI * 2); sc.fill();
  }
  // craters with a lit lower rim
  for (let i = 0; i < 7; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.78, cr = r * (0.05 + rnd() * 0.08);
    const ccx = x + Math.cos(a) * d, ccy = y + Math.sin(a) * d;
    sc.fillStyle = 'rgba(96,104,138,0.32)';
    sc.beginPath(); sc.arc(ccx, ccy, cr, 0, Math.PI * 2); sc.fill();
    sc.strokeStyle = 'rgba(255,255,255,0.22)'; sc.lineWidth = Math.max(0.8, cr * 0.25);
    sc.beginPath(); sc.arc(ccx, ccy, cr, 0.2, Math.PI - 0.2); sc.stroke();
  }
  // a soft terminator: waxing gibbous, the night side falling away to the right
  g = sc.createLinearGradient(x + r * 0.25, 0, x + r * 1.05, 0);
  g.addColorStop(0, 'rgba(12,16,40,0)'); g.addColorStop(1, 'rgba(12,16,40,0.62)');
  sc.fillStyle = g; sc.fillRect(x - r, y - r, r * 2, r * 2);
  sc.restore();
  // thin bright limb on the lit side
  sc.save(); sc.globalAlpha = alpha * 0.7;
  sc.strokeStyle = 'rgba(240,244,255,0.55)'; sc.lineWidth = Math.max(1, r * 0.035);
  sc.beginPath(); sc.arc(x, y, r - sc.lineWidth / 2, Math.PI * 0.75, Math.PI * 1.6); sc.stroke();
  sc.restore();
}
function paintEclipse(sc, rnd, x, y, r) {
  // corona streamers — thin, faint, uneven, like the real thing
  sc.save(); sc.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
    const len = r * (1.35 + rnd() * rnd() * 1.9 + (Math.abs(Math.cos(a)) > 0.8 ? 0.6 : 0));
    sc.strokeStyle = 'rgba(255,' + (150 + Math.floor(rnd() * 60)) + ',120,' + (0.06 + rnd() * 0.12).toFixed(3) + ')';
    sc.lineWidth = 1 + rnd() * 2.6;
    sc.beginPath(); sc.moveTo(x + Math.cos(a) * r * 0.96, y + Math.sin(a) * r * 0.96);
    sc.quadraticCurveTo(x + Math.cos(a + 0.05) * len * 0.7, y + Math.sin(a + 0.05) * len * 0.7, x + Math.cos(a) * len, y + Math.sin(a) * len);
    sc.stroke();
  }
  sc.restore();
  let g = sc.createRadialGradient(x, y, r * 0.8, x, y, r * 3);
  g.addColorStop(0, 'rgba(255,120,80,0.5)'); g.addColorStop(0.4, 'rgba(255,110,80,0.14)'); g.addColorStop(1, 'rgba(255,120,80,0)');
  sc.fillStyle = g; sc.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
  sc.fillStyle = 'rgba(10,6,10,0.97)';
  sc.beginPath(); sc.arc(x, y, r, 0, Math.PI * 2); sc.fill();
  sc.strokeStyle = 'rgba(255,170,110,0.9)'; sc.lineWidth = 2.5;
  sc.beginPath(); sc.arc(x, y, r, 0, Math.PI * 2); sc.stroke();
  // the diamond-ring bead where the last light slips past the limb
  const ba = -0.75, bx = x + Math.cos(ba) * r, by = y + Math.sin(ba) * r;
  g = sc.createRadialGradient(bx, by, 0, bx, by, r * 0.55);
  g.addColorStop(0, 'rgba(255,236,214,0.8)'); g.addColorStop(0.25, 'rgba(255,200,160,0.22)'); g.addColorStop(1, 'rgba(255,190,150,0)');
  sc.fillStyle = g; sc.beginPath(); sc.arc(bx, by, r * 0.55, 0, Math.PI * 2); sc.fill();
}
// horizon cloud banks: one path per bank (puffs union, no alpha stacking),
// a shadowed body and a lit crown. Low-contrast — they sit at the horizon
// behind the far range, never up where the flocks fight.
function paintClouds(sc, rnd, scene) {
  const n = Math.round(scene.cloud * 6) + 1;
  const hz = scene.sky[2], mid = scene.sky[1];
  const night = scene.dark > 0.3;
  const body = mixCol(mixCol(hz, mid, 0.55), '#05070f', scene.low ? 0.04 : night ? 0.38 : 0.18);
  const lit = mixCol(hz, '#ffffff', night ? 0.04 : 0.3);
  const y0 = scene.low ? H * 0.7 : H * 0.6, y1 = scene.low ? H * 0.8 : H * 0.74;
  for (let b = 0; b < n; b++) {
    const cx = rnd() * W, cy = y0 + rnd() * (y1 - y0), w = W * (0.28 + rnd() * 0.34);
    const puffs = 6 + Math.floor(rnd() * 3), rx0 = w / puffs * 1.25, hump = rx0 * (0.6 + rnd() * 0.5);
    const pts = [];
    for (let k = 0; k < puffs; k++) {
      const t = k / (puffs - 1);
      pts.push([cx + (t - 0.5) * w, cy - Math.sin(Math.PI * t) * hump, rx0 * (0.75 + rnd() * 0.5)]);
    }
    for (const [col, dy, s, a] of [[body, 0, 1, 0.44], [lit, -0.16, 0.78, night ? 0.16 : 0.26]]) {
      sc.globalAlpha = a * (0.65 + scene.cloud * 0.35);
      sc.fillStyle = col; sc.beginPath();
      for (const [px, py, pr] of pts) { sc.moveTo(px + pr * s, py + dy * pr); sc.ellipse(px, py + dy * pr, pr * s, pr * s * 0.55, 0, 0, Math.PI * 2); }
      sc.fill();
    }
  }
  sc.globalAlpha = 1;
}
// night ribbons — each a smooth wavy curtain of vertical strokes under ONE
// gradient (bright lower hem fading upward), its ends tapered in chunks
function paintAurora(sc, rnd, col) {
  sc.save(); sc.lineWidth = 3.2;
  for (let r = 0; r < 2; r++) {
    const hem = H * (0.3 + rnd() * 0.12), len = H * (0.09 + rnd() * 0.05), amp = H * (0.02 + rnd() * 0.02);
    const f = (0.5 + rnd() * 0.6) * Math.PI * 2 / W, p = rnd() * 6.28;
    const g = sc.createLinearGradient(0, hem - amp - len, 0, hem + amp);
    g.addColorStop(0, rgbaOf(col, 0)); g.addColorStop(0.75, rgbaOf(col, 0.07 - r * 0.02));
    g.addColorStop(1, rgbaOf(col, 0));
    sc.strokeStyle = g;
    const x0 = W * (rnd() * 0.25), x1 = W * (0.75 + rnd() * 0.25), CH = 10;
    for (let k = 0; k < CH; k++) {
      sc.globalAlpha = Math.sin(Math.PI * (k + 0.5) / CH);
      sc.beginPath();
      for (let x = x0 + (x1 - x0) * k / CH; x < x0 + (x1 - x0) * (k + 1) / CH; x += 4) {
        const y = hem + Math.sin(x * f + p) * amp;
        sc.moveTo(x, y); sc.lineTo(x, y - len);
      }
      sc.stroke();
    }
  }
  sc.restore();
}
function buildBackground(genIdx, stage) {
  // a caller that omits the stage (the wave builder's pre-warm) means "the
  // stage being built" — defaulting to the finale made every ordinary wave
  // bake its scene twice (finale here, real stage on the first frame)
  if (stage === undefined) {
    stage = (typeof G !== 'undefined' && G && G.level && regionIdx(G.level) === genIdx) ? stageIdx(G.level) : 2;
  }
  // STARFIGHTER bakes its own (much deeper) combat wash — see FLIGHT below —
  // so the mode is part of the cache key
  const flightSky = typeof G !== 'undefined' && G && G.mode === 'junkie';
  const key = genIdx * 3 + stage + (flightSky ? 100 : 0);
  if (bgGen === key && bgSky) return;
  bgGen = key;
  const g = SKIN.gens[genIdx];
  const scene = (SCENE_SKIES[genIdx] && SCENE_SKIES[genIdx][stage]) || { sky: g.sky, cel: 'moon', dark: 1 };
  SCENE_DARK = scene.dark;
  SCENE_LIT = scene.blackout ? 0.12 : 0.4 + 0.6 * Math.min(1, scene.dark / 0.8);
  bgSky = document.createElement('canvas'); bgSky.width = W; bgSky.height = H;
  const sc = bgSky.getContext('2d');
  const grad = sc.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, scene.sky[0]); grad.addColorStop(0.55, scene.sky[1]); grad.addColorStop(1, scene.sky[2]);
  sc.fillStyle = grad; sc.fillRect(0, 0, W, H);
  const rg = sc.createRadialGradient(W / 2, H * 0.95, 0, W / 2, H * 0.95, W * 0.6);
  rg.addColorStop(0, g.accent + '22'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  sc.fillStyle = rg; sc.fillRect(0, 0, W, H);
  const crnd = sRand(genIdx * 7919 + stage * 131 + 3);
  if (scene.aurora) paintAurora(sc, crnd, g.accent || '#7ee08a');
  // ---- the celestial body sells the time of day at a glance ----
  const cx = W * (0.16 + ((genIdx * 0.23) % 0.68));
  if (scene.cel === 'moon' || scene.cel === 'bigmoon') {
    const big = scene.cel === 'bigmoon';
    const my = H * (0.1 + (genIdx % 3) * 0.05), mr = (26 + (genIdx % 3) * 9) * (big ? 2.4 : 1);
    paintMoon(sc, crnd, big ? W * 0.5 : cx, my, mr, big ? 0.52 : 0.42);
  } else if (scene.cel === 'sunrise' || scene.cel === 'sunset' || scene.cel === 'noon') {
    // a low sun sits ON the horizon, half behind the far range — it used to
    // hang at 58% height, a bright blob right behind the combat field
    const low = scene.cel !== 'noon';
    paintSun(sc, cx, low ? H * 0.76 : H * 0.14, low ? 34 : 22, low, scene.cel === 'sunset');
  } else if (scene.cel === 'eclipse') {
    paintEclipse(sc, crnd, cx, H * 0.18, 34);
  }
  if (scene.cloud) paintClouds(sc, crnd, scene);

  // ---- FAR RANGE: atmospheric perspective — paler toward the horizon
  // colour, simpler shapes, slower parallax than the landmarks
  {
    const fv = document.createElement('canvas'); fv.width = W; fv.height = H;
    const fc = fv.getContext('2d');
    const hz = scene.sky[2], day = scene.dark < 0.4;
    const f1 = mixCol(g.land[0], hz, day ? 0.62 : 0.4), f2 = mixCol(g.land[0], hz, day ? 0.44 : 0.26);
    const painter = drawFar[g.scene];
    if (painter) painter(fc, sRand(genIdx * 4241 + 11), g, f1, f2, scene);
    // valley mist: the base of the range dissolves into the horizon light
    fc.globalCompositeOperation = 'source-atop';
    const mg = fc.createLinearGradient(0, H * 0.7, 0, H * 0.95);
    mg.addColorStop(0, rgbaOf(hz, 0)); mg.addColorStop(1, rgbaOf(hz, day ? 0.4 : 0.26));
    fc.fillStyle = mg; fc.fillRect(0, H * 0.7, W, H * 0.3);
    fc.globalCompositeOperation = 'source-over';
    const fr = cropToContent(fv);
    bgFar = fr.cv; bgFarTop = fr.top;
  }

  const nv = document.createElement('canvas'); nv.width = W; nv.height = H;
  const c = nv.getContext('2d');
  const rnd = sRand(genIdx * 1337 + 7);
  drawScene[g.scene](c, rnd, g);
  if (stage === 2) finaleAccent(c, g, scene); // the landmark answers the legend
  // daylight scenes ground the silhouettes with atmospheric haze instead of
  // letting night-tuned art float on a bright sky
  if (scene.dark < 0.4) {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(255,240,215,' + (0.16 * (1 - scene.dark)).toFixed(3) + ')';
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  }
  const nr = cropToContent(nv);
  bgScenery = nr.cv; bgSceneryTop = nr.top;
  // ---- COMBAT CONTRAST WASH: the brighter the authored sky, the harder the
  // sprites fight it — so gameplay lays a deep-navy wash over the whole scene,
  // strongest in the TOP band where the flocks fly, easing toward the ship's
  // lane. Baked once per scene (a cached canvas, zero per-frame cost); the
  // menu never draws it, so the title keeps its postcard look.
  // The ATMOSPHERE wash (warm horizon glow + top darken, formerly its own
  // per-frame full-screen layer in render.js) bakes into the SAME canvas —
  // "over" is associative, so one pre-composited layer is pixel-identical to
  // drawing the two in sequence, and a phone paints one less full screen
  // every frame. The menu never draws this canvas, as before.
  bgWash = document.createElement('canvas'); bgWash.width = W; bgWash.height = H;
  const wc = bgWash.getContext('2d');
  if (flightSky) {
    // FLIGHT (owner: "really rough" — the washed daytime skies swallowed
    // every sprite and nothing said you were FLYING): STARFIGHTER plays over
    // a deep stage. The realm's sky survives as a tint, the accent glow
    // below still names the realm, and the scrolling star field
    // (drawBackground) supplies the motion.
    // near-opaque: a translucent wash over a beige day sky went muddy olive.
    // The lower third carries the REALM ACCENT instead, so every realm
    // still flies under its own colour.
    const ac = g.accent || '#7ee08a';
    const ar = parseInt(ac.slice(1, 3), 16), ag = parseInt(ac.slice(3, 5), 16), ab = parseInt(ac.slice(5, 7), 16);
    const mix = k => 'rgba(' + Math.round(5 + ar * k) + ',' + Math.round(8 + ag * k) + ',' + Math.round(26 + ab * k) + ',';
    const fg = wc.createLinearGradient(0, 0, 0, H);
    fg.addColorStop(0, 'rgba(3,5,18,0.95)');
    fg.addColorStop(0.5, mix(0.03) + '0.93)');
    fg.addColorStop(0.82, mix(0.1) + '0.9)');
    fg.addColorStop(1, mix(0.2) + '0.88)');
    wc.fillStyle = fg; wc.fillRect(0, 0, W, H);
    // AETHERFALL: the realm Sovereign's still silhouette rides the wash
    // (only for a realm with a flightscape — see FLIGHTSCAPES below)
    fsWashSovereign(wc, genIdx, stage);
  } else if (scene.dark < 0.85) {
    // BREAKER / BLASTER keep their landmarks but play over the same DEEP
    // stage idea (AFT-029): the old 44% navy veil left daytime realms a
    // washed beige that swallowed bricks and bolts alike. Deeper up top
    // where the wall sits, the realm accent warming the lower third.
    const k = Math.pow(1 - scene.dark, 0.8);
    const ac = g.accent || '#7ee08a';
    const ar = parseInt(ac.slice(1, 3), 16), ag = parseInt(ac.slice(3, 5), 16), ab = parseInt(ac.slice(5, 7), 16);
    const wg = wc.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, 'rgba(4,7,22,' + (0.84 * k).toFixed(3) + ')');
    wg.addColorStop(0.55, 'rgba(5,9,26,' + (0.74 * k).toFixed(3) + ')');
    wg.addColorStop(1, 'rgba(' + Math.round(5 + ar * 0.1) + ',' + Math.round(8 + ag * 0.1) + ',' + Math.round(24 + ab * 0.1) + ',' + (0.56 * k).toFixed(3) + ')');
    wc.fillStyle = wg; wc.fillRect(0, 0, W, H);
  }
  const accent = g.accent || '#7ee08a';
  // horizon glow: a soft band of the region accent low on the screen
  const hg = wc.createRadialGradient(W / 2, H * 0.9, 10, W / 2, H * 0.9, H * 0.7);
  hg.addColorStop(0, accent + '30'); hg.addColorStop(0.5, accent + '10'); hg.addColorStop(1, accent + '00');
  wc.fillStyle = hg; wc.fillRect(0, 0, W, H);
  // top darken for depth
  const tg = wc.createLinearGradient(0, 0, 0, H * 0.5);
  tg.addColorStop(0, 'rgba(2,4,14,0.5)'); tg.addColorStop(1, 'rgba(2,4,14,0)');
  wc.fillStyle = tg; wc.fillRect(0, 0, W, H * 0.5);
}
// ---- the far-range painters (screen coords on a full-height bake; the
// result is cropped). f1 = the most distant tone, f2 = one step nearer.
// A noisy ridge line; returns its profile so dressing can sit ON it.
function farRidge(c, rnd, baseY, amp, o) {
  o = o || {};
  const f = (o.freq || 1) * Math.PI * 2 / W, p1 = rnd() * 6.283, p2 = rnd() * 6.283, p3 = rnd() * 6.283;
  const prof = x => {
    const u = x * f;
    let h;
    if (o.ridged) h = 0.72 * (1 - Math.abs(Math.sin(u * 0.5 + p1))) + 0.22 * (0.5 + 0.5 * Math.sin(u * 1.7 + p2)) + 0.06 * Math.sin(u * 9 + p3);
    else h = 0.5 + 0.5 * (Math.sin(u + p1) * 0.6 + Math.sin(u * 2.3 + p2) * 0.28 + Math.sin(u * 5.3 + p3) * 0.12);
    return baseY - h * amp;
  };
  c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W + 4; x += 4) c.lineTo(x, prof(x));
  c.lineTo(W + 4, H); c.closePath(); c.fill();
  return prof;
}
// a snowline / sunlit crest: lighten the top slice of everything drawn so far
function farCrest(c, y0, y1, col) {
  c.save(); c.globalCompositeOperation = 'source-atop';
  c.fillStyle = col; c.fillRect(0, y0, W, y1 - y0);
  c.restore();
}
function farBlocks(c, rnd, baseY, hMin, hMax, wMin, wMax, gapMax, spires) {
  const tops = [];
  let x = -rnd() * 20;
  while (x < W) {
    const bw = wMin + rnd() * (wMax - wMin), bh = hMin + rnd() * (hMax - hMin);
    c.fillRect(x, baseY - bh, bw, bh + (H - baseY));
    if (rnd() < 0.35) c.fillRect(x + bw * 0.2, baseY - bh - bh * 0.12, bw * 0.6, bh * 0.12 + 1); // setback
    if (spires && rnd() < spires) c.fillRect(x + bw / 2 - 1, baseY - bh - 16, 2, 16);
    tops.push([x, baseY - bh, bw, bh]);
    x += bw + rnd() * gapMax;
  }
  return tops;
}
const drawFar = {
  hills(c, rnd, g, f1, f2, scene) {
    c.fillStyle = f1; farRidge(c, rnd, H * 0.84, H * 0.11, { freq: 1.2, ridged: true });
    c.fillStyle = f2;
    const prof = farRidge(c, rnd, H * 0.865, H * 0.035, { freq: 2.2 });
    for (let i = 0; i < 11; i++) { // copses along the rolling crest
      const tx = rnd() * W, ty = prof(tx), r = 2.5 + rnd() * 3;
      c.beginPath(); c.arc(tx, ty - r * 0.6, r, 0, Math.PI * 2); c.fill();
    }
  },
  pagoda(c, rnd, g, f1, f2) {
    c.fillStyle = f1; farRidge(c, rnd, H * 0.85, H * 0.13, { freq: 1.1 });
    c.fillStyle = f2;
    const prof = farRidge(c, rnd, H * 0.9, H * 0.035, { freq: 1.8 });
    for (const [px, s] of [[W * 0.12, 0.5], [W * 0.9, 0.4]]) { // distant pagodas
      const by = prof(px) + 2;
      for (let t = 0; t < 4; t++) {
        const w = 40 * s * (1 - t * 0.16), y = by - t * 15 * s;
        c.fillRect(px - w * 0.3, y - 8 * s, w * 0.6, 8 * s);
        c.beginPath(); c.moveTo(px - w * 0.6, y - 7 * s); c.quadraticCurveTo(px, y - 15 * s, px + w * 0.6, y - 7 * s); c.closePath(); c.fill();
      }
      c.fillRect(px - 1, by - 72 * s, 2, 14 * s);
    }
  },
  waves(c, rnd, g, f1, f2) {
    // the far crater rim across the bay, and a sea stack in the haze
    c.fillStyle = f1; farRidge(c, rnd, H * 0.9, H * 0.07, { freq: 2.2, ridged: true });
    c.fillStyle = f2;
    c.beginPath(); c.moveTo(W * 0.3, H * 0.905); c.quadraticCurveTo(W * 0.36, H * 0.855, W * 0.4, H * 0.86);
    c.quadraticCurveTo(W * 0.44, H * 0.87, W * 0.47, H * 0.905); c.closePath(); c.fill();
  },
  mountain(c, rnd, g, f1, f2, scene) {
    c.fillStyle = f1; farRidge(c, rnd, H * 0.74, H * 0.17, { freq: 1.5, ridged: true });
    farCrest(c, H * 0.57, H * 0.62, scene.dark < 0.4 ? 'rgba(244,248,255,0.32)' : 'rgba(200,210,240,0.16)');
    c.fillStyle = f2; farRidge(c, rnd, H * 0.8, H * 0.09, { freq: 2.4, ridged: true });
  },
  skyline(c, rnd, g, f1, f2, scene) {
    c.fillStyle = f1;
    const tops = farBlocks(c, rnd, H * 0.86, H * 0.05, H * 0.19, 14, 34, 6, 0.3);
    // a few window pricks and roof beacons (none in a blackout)
    if (!scene.blackout) {
      c.fillStyle = rgbaOf(g.accent, (0.12 + 0.28 * SCENE_LIT).toFixed(3));
      for (const [x, y, w, h] of tops)
        for (let wy = y + 6; wy < H * 0.86; wy += 9)
          for (let wx = x + 3; wx < x + w - 3; wx += 6) if (rnd() < 0.14 * SCENE_LIT) c.fillRect(wx, wy, 1.5, 2);
    }
    c.fillStyle = f2;
    farBlocks(c, rnd, H * 0.9, H * 0.03, H * 0.09, 20, 46, 4, 0);
  },
  tower(c, rnd, g, f1, f2) {
    c.fillStyle = f1; farRidge(c, rnd, H * 0.87, H * 0.06, { freq: 1.4 });
    c.fillStyle = f2;
    farBlocks(c, rnd, H * 0.92, H * 0.02, H * 0.045, 26, 60, 6, 0.25);
    for (const [dx, dr] of [[W * 0.2, 16], [W * 0.82, 12]]) { // distant domes
      c.beginPath(); c.arc(dx, H * 0.905, dr, Math.PI, 0); c.fill();
      c.fillRect(dx - dr - 2, H * 0.905, dr * 2 + 4, H * 0.02);
      c.fillRect(dx - 1.5, H * 0.905 - dr - 9, 3, 10);
    }
  },
  palms(c, rnd, g, f1, f2, scene) {
    // volcanic islands on the horizon, then the open sea in front of them
    c.fillStyle = f1;
    for (const [ix, iw, ih] of [[W * 0.18, W * 0.22, H * 0.05], [W * 0.46, W * 0.12, H * 0.025], [W * 0.62, W * 0.16, H * 0.035]]) {
      c.beginPath(); c.moveTo(ix - iw / 2, H * 0.885);
      c.quadraticCurveTo(ix - iw * 0.12, H * 0.885 - ih * 1.7, ix, H * 0.885 - ih);
      c.quadraticCurveTo(ix + iw * 0.15, H * 0.885 - ih * 1.5, ix + iw / 2, H * 0.885);
      c.closePath(); c.fill();
    }
    c.fillStyle = mixCol(scene.sky[2], g.land[2], scene.dark < 0.4 ? 0.3 : 0.5);
    c.fillRect(0, H * 0.884, W, H * 0.116);
    c.fillStyle = rgbaOf(scene.dark < 0.4 ? '#ffffff' : g.accent, 0.16);
    for (let i = 0; i < 16; i++) c.fillRect(rnd() * W, H * (0.89 + rnd() * 0.05), 10 + rnd() * 30, 1.2);
  },
  stadium(c, rnd, g, f1, f2) {
    c.fillStyle = f1; farRidge(c, rnd, H * 0.89, H * 0.05, { freq: 1.6 });
    c.fillStyle = f2;
    farBlocks(c, rnd, H * 0.93, H * 0.015, H * 0.04, 18, 50, 10, 0);
    for (let i = 0; i < 5; i++) { // mill chimneys of the old industrial towns
      const x = W * (0.05 + rnd() * 0.9), h = H * (0.05 + rnd() * 0.04);
      c.fillRect(x, H * 0.93 - h, 5, h);
      c.fillRect(x - 1, H * 0.93 - h, 7, 3);
    }
  },
  mesa(c, rnd, g, f1, f2) {
    // tall pale buttes far across the plateau
    c.fillStyle = f1;
    let x = -rnd() * 60;
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * 0.82);
    while (x < W) {
      const flat = 30 + rnd() * 90, gap = 30 + rnd() * 90, mh = H * (0.03 + rnd() * 0.045), sl = 8 + rnd() * 14;
      c.lineTo(x, H * 0.82); c.lineTo(x + sl, H * 0.82 - mh); c.lineTo(x + sl + flat, H * 0.82 - mh * (0.9 + rnd() * 0.2)); c.lineTo(x + sl * 2 + flat, H * 0.82);
      x += sl * 2 + flat + gap;
    }
    c.lineTo(W, H * 0.82); c.lineTo(W, H); c.closePath(); c.fill();
    c.fillStyle = f2; farRidge(c, rnd, H * 0.85, H * 0.035, { freq: 1.6 });
  },
};
// ---- FINALE ACCENT: on a realm's legendary stage the landmark is lit from
// behind — a soft accent glow slipped BEHIND the silhouettes
// (destination-over), so the skyline reads backlit rather than painted over.
// A blackout gets the opposite: dead towers, only red aviation lamps.
const FINALE_LANDMARK = {
  hills: [0.76, 0.86], pagoda: [0.7, 0.8], waves: [0.5, 0.87], mountain: [0.5, 0.66],
  skyline: [0.5, 0.86], tower: [0.5, 0.88], palms: [0.42, 0.89], stadium: [0.5, 0.92], mesa: [0.5, 0.89],
};
function finaleAccent(c, g, scene) {
  const lm = FINALE_LANDMARK[g.scene];
  if (!lm) return;
  if (scene.blackout) return; // the skyline painter handles its own dead city
  const x = W * lm[0], y = H * lm[1], r = Math.min(W, H) * 0.3;
  c.save(); c.globalCompositeOperation = 'destination-over';
  const gg = c.createRadialGradient(x, y, 0, x, y, r);
  gg.addColorStop(0, rgbaOf(g.accent, 0.2)); gg.addColorStop(0.45, rgbaOf(g.accent, 0.07)); gg.addColorStop(1, rgbaOf(g.accent, 0));
  c.fillStyle = gg; c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
// Draw the two parallax silhouette bands. Each band is overscanned by at least
// its parallax travel, so a paddle at either wall never exposes a bare strip
// at the screen edge (the old fixed 1.5% overscan was 6px short on a phone).
// Only the cropped band height is painted — the rows above it were empty.
function drawSceneryLayers(c, par) {
  if (bgFar) {
    const P = 5, o = Math.max(W * 0.008, P + 1);
    c.drawImage(bgFar, -par * P - o, bgFarTop, W + o * 2, bgFar.height);
  }
  if (bgScenery) {
    const P = 12, o = Math.max(W * 0.015, P + 1);
    c.drawImage(bgScenery, -par * P - o, bgSceneryTop, W + o * 2, bgScenery.height);
  }
}
function silhouetteBase(c, color, baseY) {
  c.fillStyle = color;
  c.fillRect(0, baseY, W, H - baseY);
}
// scatter lit windows over a building silhouette (restores fillStyle after).
// SCENE_LIT dims them by day and lights more of them at dusk and night; the
// rnd() draw count never changes, so the rest of the scene stays put.
function bWindows(c, rnd, x, y, w, h, col, chance = 0.45, sz = 3.5, gap = 10) {
  const prev = c.fillStyle, pa = c.globalAlpha;
  c.fillStyle = col;
  c.globalAlpha = pa * Math.min(1, 0.35 + SCENE_LIT * 0.75);
  const ch = chance * (0.7 + 0.5 * SCENE_LIT);
  for (let wy = y + 5; wy < y + h - 5; wy += gap)
    for (let wx = x + 5; wx < x + w - 7; wx += gap)
      if (rnd() < ch) c.fillRect(wx, wy, sz, sz + 1);
  c.fillStyle = prev; c.globalAlpha = pa;
}
const drawScene = {
  hills(c, rnd, g) {
    [[g.land[0], H * 0.84, 36, 0.004], [g.land[1], H * 0.89, 26, 0.007], [g.land[2], H * 0.94, 18, 0.011]].forEach(([col, baseY, amp, f], li) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) c.lineTo(x, baseY + Math.sin(x * f + li * 2) * amp);
      c.lineTo(W, H); c.closePath(); c.fill();
      if (li === 0) for (let i = 0; i < 5; i++) { // trees on the far hill
        const tx = rnd() * W, ty = baseY + Math.sin(tx * f) * amp;
        c.beginPath(); c.arc(tx, ty - 10, 8 + rnd() * 7, 0, Math.PI * 2); c.fill();
        c.fillRect(tx - 2, ty - 8, 4, 12);
      }
    });
    // Oak's lab on the right rise — wide hall + roof + windmill
    const lx = W * 0.76, ly = H * 0.9;
    c.fillStyle = g.land[2];
    c.fillRect(lx - 66, ly - 48, 132, 48);
    c.beginPath(); c.moveTo(lx - 74, ly - 48); c.lineTo(lx, ly - 78); c.lineTo(lx + 74, ly - 48); c.closePath(); c.fill();
    bWindows(c, rnd, lx - 60, ly - 42, 120, 36, g.accent + '66', 0.4);
    const wx = lx - 104, wy = ly - 62;
    c.strokeStyle = g.land[2]; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(wx, ly); c.lineTo(wx, wy); c.stroke();
    c.lineWidth = 3.4;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.5;
      c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + Math.cos(a) * 32, wy + Math.sin(a) * 32); c.stroke();
    }
    // little cottages on the left
    for (const [hx, s] of [[W * 0.13, 1], [W * 0.29, 0.82]]) {
      const hy = H * 0.905, hw = 52 * s, hh = 32 * s;
      c.fillStyle = g.land[1];
      c.fillRect(hx - hw / 2, hy - hh, hw, hh);
      c.fillStyle = g.land[2];
      c.beginPath(); c.moveTo(hx - hw * 0.62, hy - hh); c.lineTo(hx, hy - hh - 20 * s); c.lineTo(hx + hw * 0.62, hy - hh); c.closePath(); c.fill();
      c.fillStyle = g.accent + '77';
      c.fillRect(hx - 6 * s, hy - hh + 8 * s, 9 * s, 9 * s);
    }
    // picket fence between the cottages
    c.fillStyle = g.land[2];
    for (let fx = W * 0.05; fx < W * 0.4; fx += 14) c.fillRect(fx, H * 0.925, 3, 13);
    c.fillRect(W * 0.05, H * 0.932, W * 0.35, 2.4);
  },
  pagoda(c, rnd, g) {
    silhouetteBase(c, g.land[2], H * 0.93);
    c.fillStyle = g.land[1]; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, H * 0.9 + Math.sin(x * 0.006) * 20);
    c.lineTo(W, H); c.closePath(); c.fill();
    const tower = (px, scale, tiers, col, broken) => {
      const bw = 88 * scale, th = 30 * scale, baseY = H * 0.92;
      c.fillStyle = col;
      for (let t = 0; t < tiers; t++) {
        const w = bw * (1 - t * 0.13), y = baseY - t * th;
        c.fillRect(px - w * 0.32, y - th * 0.55, w * 0.64, th * 0.6);
        c.beginPath();
        c.moveTo(px - w * 0.58, y - th * 0.5);
        c.quadraticCurveTo(px, y - th * 1.02, px + w * 0.58, y - th * 0.5);
        c.lineTo(px + w * 0.38, y - th * 0.66); c.lineTo(px - w * 0.38, y - th * 0.66);
        c.closePath(); c.fill();
        if (!broken && t < tiers - 1) { // warm lantern glow on each floor
          c.fillStyle = g.accent + '55';
          c.fillRect(px - 2.5 * scale, y - th * 0.34, 5 * scale, 5 * scale);
          c.fillStyle = col;
        }
      }
      const yTop = baseY - tiers * th;
      if (broken) { // Burned Tower: jagged, roofless
        c.beginPath();
        c.moveTo(px - bw * 0.24, yTop + th * 0.4);
        c.lineTo(px - bw * 0.1, yTop - 12 * scale); c.lineTo(px, yTop);
        c.lineTo(px + bw * 0.12, yTop - 17 * scale); c.lineTo(px + bw * 0.24, yTop + th * 0.4);
        c.closePath(); c.fill();
      } else { // Bell Tower spire + finial
        c.fillRect(px - 2.5 * scale, yTop - 18 * scale, 5 * scale, 20 * scale);
        c.fillStyle = g.accent + '99';
        c.beginPath(); c.arc(px, yTop - 22 * scale, 3.5 * scale, 0, Math.PI * 2); c.fill();
        c.fillStyle = col;
      }
    };
    tower(W * 0.7, 1.45, 6, g.land[0], false);
    tower(W * 0.23, 1.05, 3, g.land[1], true);
    // torii gate on the path between them
    const gx = W * 0.47, gy = H * 0.928, gs = 30;
    c.strokeStyle = g.land[0]; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(gx - gs * 0.6, gy); c.lineTo(gx - gs * 0.48, gy - gs); c.stroke();
    c.beginPath(); c.moveTo(gx + gs * 0.6, gy); c.lineTo(gx + gs * 0.48, gy - gs); c.stroke();
    c.lineWidth = 4;
    c.beginPath(); c.moveTo(gx - gs * 0.85, gy - gs); c.lineTo(gx + gs * 0.85, gy - gs); c.stroke();
    c.beginPath(); c.moveTo(gx - gs * 0.58, gy - gs * 0.7); c.lineTo(gx + gs * 0.58, gy - gs * 0.7); c.stroke();
  },
  waves(c, rnd, g) {
    // still crater water
    c.fillStyle = g.land[2];
    c.fillRect(0, H * 0.9, W, H * 0.1);
    c.fillStyle = g.accent + '35';
    for (let i = 0; i < 12; i++) c.fillRect(W * (0.28 + rnd() * 0.44), H * (0.905 + rnd() * 0.07), 26 + rnd() * 44, 1.6);
    // crater rim walls sweeping down from both edges
    for (const dir of [-1, 1]) {
      c.fillStyle = g.land[0];
      c.beginPath();
      c.moveTo(W / 2 + dir * W * 0.6, H);
      c.lineTo(W / 2 + dir * W * 0.6, H * 0.52);
      c.quadraticCurveTo(W / 2 + dir * W * 0.3, H * 0.56, W / 2 + dir * W * 0.1, H * 0.93);
      c.lineTo(W / 2 + dir * W * 0.6, H);
      c.closePath(); c.fill();
      // inner wall highlight ridge
      c.strokeStyle = g.land[1]; c.lineWidth = 3;
      c.beginPath();
      c.moveTo(W / 2 + dir * W * 0.52, H * 0.58);
      c.quadraticCurveTo(W / 2 + dir * W * 0.28, H * 0.62, W / 2 + dir * W * 0.12, H * 0.92);
      c.stroke();
      // white terraced houses stacked up the inner slope
      for (let i = 0; i < 6; i++) {
        const t = i / 6;
        const bx = W / 2 + dir * (W * 0.135 + t * W * 0.3);
        const by = H * (0.895 - t * 0.21);
        const s = 11 + t * 9;
        c.fillStyle = g.land[1];
        c.fillRect(bx - s / 2, by - s, s, s);
        c.beginPath(); c.arc(bx, by - s, s / 2, Math.PI, 0); c.fill(); // domed roof
        if (rnd() < 0.75) { c.fillStyle = g.accent + '88'; c.fillRect(bx - 1.5, by - s * 0.6, 3, 3); }
      }
    }
    // the Cave of Origin mouth at the waterline
    c.fillStyle = g.land[0];
    c.beginPath(); c.moveTo(W * 0.44, H * 0.9); c.quadraticCurveTo(W * 0.5, H * 0.82, W * 0.56, H * 0.9); c.closePath(); c.fill();
  },
  mountain(c, rnd, g) {
    [[g.land[0], H * 0.78, 5], [g.land[1], H * 0.86, 4], [g.land[2], H * 0.94, 3]].forEach(([col, baseY, peaks], li) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
      let x = 0;
      for (let p = 0; p <= peaks; p++) {
        const nx = (p + 0.5) * W / peaks + (rnd() - 0.5) * 60;
        const py = baseY - (60 + rnd() * 90) * (1 - li * 0.22);
        c.lineTo(x, baseY); c.lineTo((x + nx) / 2, py);
        if (li === 0) {
          c.save(); c.fillStyle = '#dde7ff44';
          c.fillRect((x + nx) / 2 - 8, py, 16, 8); c.restore();
        }
        x = nx;
      }
      c.lineTo(W, baseY); c.lineTo(W, H); c.closePath(); c.fill();
    });
    // Mt. Coronet rises above them all
    c.fillStyle = g.land[0];
    c.beginPath(); c.moveTo(W * 0.3, H); c.lineTo(W * 0.44, H * 0.68); c.lineTo(W * 0.5, H * 0.645);
    c.lineTo(W * 0.56, H * 0.68); c.lineTo(W * 0.7, H); c.closePath(); c.fill();
    c.fillStyle = '#dde7ff33';
    c.beginPath(); c.moveTo(W * 0.44, H * 0.68); c.lineTo(W * 0.5, H * 0.645); c.lineTo(W * 0.56, H * 0.68);
    c.lineTo(W * 0.53, H * 0.7); c.lineTo(W * 0.47, H * 0.7); c.closePath(); c.fill();
    // Spear Pillar: broken columns + a fallen lintel on the summit plateau
    const px = W * 0.5, py = H * 0.66;
    c.fillStyle = g.land[1];
    c.fillRect(px - 66, py, 132, 9);
    for (const [ox, ch] of [[-50, 30], [-25, 40], [1, 37], [27, 22], [50, 40]]) {
      c.fillRect(px + ox - 5, py - ch, 10, ch);
      c.fillRect(px + ox - 7, py - ch - 4, 14, 4.5); // capital
    }
    c.fillRect(px - 32, py - 45, 40, 4.5); // surviving lintel
    // a faint glow where Dialga was summoned
    const sg = c.createRadialGradient(px, py - 20, 0, px, py - 20, 60);
    sg.addColorStop(0, g.accent + '30'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = sg; c.fillRect(px - 60, py - 80, 120, 100);
  },
  skyline(c, rnd, g) {
    [[g.land[0], H * 0.82], [g.land[1], H * 0.88]].forEach(([col, baseY], li) => {
      c.fillStyle = col;
      let x = 0;
      while (x < W) {
        const bw = 28 + rnd() * 60, bh = 40 + rnd() * (130 - li * 50);
        c.fillRect(x, baseY - bh, bw, bh + (H - baseY));
        const mast = rnd() < 0.3;
        if (mast) c.fillRect(x + bw / 2 - 1.5, baseY - bh - 14, 3, 14);
        c.save(); c.fillStyle = g.accent + (li ? '26' : '40');
        const dead = SCENE_LIT < 0.2; // blackout: a few candle-lit flats, nothing more
        c.globalAlpha = dead ? 0.45 : Math.min(1, 0.35 + SCENE_LIT * 0.75);
        const wch = dead ? 0.04 : 0.32 * (0.7 + 0.5 * SCENE_LIT);
        for (let wy = baseY - bh + 8; wy < baseY - 8; wy += 14)
          for (let wx = x + 5; wx < x + bw - 6; wx += 12) if (rnd() < wch) c.fillRect(wx, wy, 4, 5);
        // a blackout leaves only the battery-powered aviation lamps on the masts
        if (SCENE_LIT < 0.2 && mast && li === 0) {
          c.globalAlpha = 1; c.fillStyle = 'rgba(255,70,70,0.75)';
          c.fillRect(x + bw / 2 - 1.5, baseY - bh - 16, 3, 3);
        }
        c.restore();
        x += bw + 6 + rnd() * 18;
      }
    });
    silhouetteBase(c, g.land[2], H * 0.95);
    // Skyarrow Bridge across the bay
    const dy = H * 0.912, t1 = W * 0.28, t2 = W * 0.72, th = H * 0.105;
    c.fillStyle = g.land[2];
    for (const tx of [t1, t2]) { c.fillRect(tx - 4.5, dy - th, 9, th); c.fillRect(tx - 7, dy - th - 5, 14, 5); }
    c.fillRect(0, dy - 3, W, 7); // deck
    const cableY = t => { // quadratic sag between the two towers
      const u = (t - t1) / (t2 - t1);
      return (1 - u) * (1 - u) * (dy - th) + 2 * (1 - u) * u * (dy - 6) + u * u * (dy - th);
    };
    c.strokeStyle = g.accent + (SCENE_LIT < 0.2 ? '3a' : '99'); c.lineWidth = 2;
    c.beginPath(); c.moveTo(t1, dy - th); c.quadraticCurveTo(W / 2, dy - 6, t2, dy - th); c.stroke();
    c.beginPath(); c.moveTo(0, dy - 4); c.quadraticCurveTo(t1 * 0.55, dy - th * 0.9, t1, dy - th); c.stroke();
    c.beginPath(); c.moveTo(W, dy - 4); c.quadraticCurveTo(W - (W - t2) * 0.55, dy - th * 0.9, t2, dy - th); c.stroke();
    c.lineWidth = 1.2; // hangers
    for (let hx = t1 + 36; hx < t2 - 20; hx += 36) {
      c.beginPath(); c.moveTo(hx, cableY(hx)); c.lineTo(hx, dy - 3); c.stroke();
    }
    c.fillStyle = SCENE_LIT < 0.2 ? 'rgba(255,70,70,0.55)' : g.accent + 'bb'; // deck lights (red emergency lamps in a blackout)
    for (let lx = 24; lx < W; lx += 60) c.fillRect(lx, dy - 6, 2.5, 2.5);
  },
  tower(c, rnd, g) {
    silhouetteBase(c, g.land[2], H * 0.94);
    // uniform Parisian terraces, leaving the central plaza open
    let bx = 0;
    while (bx < W) {
      const bw = 64 + rnd() * 46, bh = 44 + rnd() * 16;
      if (Math.abs(bx + bw / 2 - W / 2) > W * 0.14) {
        c.fillStyle = g.land[1];
        c.fillRect(bx, H * 0.94 - bh, bw, bh);
        c.fillStyle = g.land[0];
        c.fillRect(bx + 2, H * 0.94 - bh - 6, bw - 4, 7); // mansard roofline
        bWindows(c, rnd, bx, H * 0.94 - bh + 6, bw, bh - 8, g.accent + '4d', 0.45, 3, 9);
      }
      bx += bw + 8;
    }
    // Prism Tower — flared lattice legs, platforms, beacon
    const tx = W * 0.5, baseY = H * 0.94, th = H * 0.4;
    c.fillStyle = g.land[0];
    c.beginPath();
    c.moveTo(tx - 62, baseY);
    c.quadraticCurveTo(tx - 20, baseY - th * 0.5, tx - 9, baseY - th);
    c.lineTo(tx + 9, baseY - th);
    c.quadraticCurveTo(tx + 20, baseY - th * 0.5, tx + 62, baseY);
    c.closePath(); c.fill();
    // arch cut out between the legs
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.moveTo(tx - 20, baseY); c.quadraticCurveTo(tx, baseY - 48, tx + 20, baseY); c.closePath(); c.fill();
    c.restore();
    // platforms + lattice hint
    c.fillStyle = g.land[2];
    for (const f of [0.32, 0.6, 0.85]) {
      const y = baseY - th * f, w = 62 * (1 - f * 0.72) + 12;
      c.fillRect(tx - w, y - 3, w * 2, 6);
    }
    c.strokeStyle = g.land[2]; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(tx - 34, baseY - th * 0.16); c.lineTo(tx + 16, baseY - th * 0.52); c.stroke();
    c.beginPath(); c.moveTo(tx + 34, baseY - th * 0.16); c.lineTo(tx - 16, baseY - th * 0.52); c.stroke();
    // crown + glowing beacon
    c.fillStyle = g.land[0];
    c.fillRect(tx - 13, baseY - th - 10, 26, 12);
    const by = baseY - th - 17;
    const bg = c.createRadialGradient(tx, by, 0, tx, by, 42);
    bg.addColorStop(0, g.accent + '66'); bg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = bg; c.fillRect(tx - 42, by - 42, 84, 84);
    c.fillStyle = g.accent + 'dd';
    c.beginPath(); c.arc(tx, by, 5, 0, Math.PI * 2); c.fill();
  },
  palms(c, rnd, g) {
    c.fillStyle = g.land[0];
    c.beginPath(); c.moveTo(W * 0.6, H * 0.9); c.lineTo(W * 0.75, H * 0.66); c.lineTo(W * 0.79, H * 0.66); c.lineTo(W * 0.94, H * 0.9); c.closePath(); c.fill();
    c.fillStyle = '#dde7ff2e'; // snow on Lanakila's peak
    c.beginPath(); c.moveTo(W * 0.75, H * 0.66); c.lineTo(W * 0.79, H * 0.66); c.lineTo(W * 0.81, H * 0.7); c.lineTo(W * 0.73, H * 0.7); c.closePath(); c.fill();
    [[g.land[1], H * 0.92], [g.land[2], H * 0.96]].forEach(([col, baseY], li) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) c.lineTo(x, baseY + Math.sin(x * 0.015 + li) * 5);
      c.lineTo(W, H); c.closePath(); c.fill();
    });
    // the festival stage — raised deck, arched roof, flanking torches
    const sx = W * 0.42, sy = H * 0.93;
    c.fillStyle = g.land[1];
    c.fillRect(sx - 72, sy - 18, 144, 10);
    for (const px of [-60, -22, 22, 60]) c.fillRect(sx + px - 3, sy - 9, 6, 16);
    c.strokeStyle = g.land[0]; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(sx - 54, sy - 18); c.lineTo(sx - 44, sy - 58); c.stroke();
    c.beginPath(); c.moveTo(sx + 54, sy - 18); c.lineTo(sx + 44, sy - 58); c.stroke();
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(sx - 52, sy - 56); c.quadraticCurveTo(sx, sy - 74, sx + 52, sy - 56); c.stroke();
    for (const tdir of [-1, 1]) { // tiki torches with living flames
      const tx = sx + tdir * 96;
      c.fillStyle = g.land[2]; c.fillRect(tx - 2.5, sy - 40, 5, 40);
      const fg = c.createRadialGradient(tx, sy - 48, 0, tx, sy - 48, 16);
      fg.addColorStop(0, g.accent + 'ee'); fg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = fg; c.beginPath(); c.arc(tx, sy - 48, 16, 0, Math.PI * 2); c.fill();
      c.fillStyle = g.accent;
      c.beginPath(); c.ellipse(tx, sy - 48, 3.5, 6.5, 0, 0, Math.PI * 2); c.fill();
    }
    // palms framing the scene
    for (const [px, lean, s] of [[W * 0.09, 0.3, 1], [W * 0.9, -0.35, 1.1]]) {
      const baseY = H * 0.94, top = baseY - 110 * s;
      c.strokeStyle = g.land[2]; c.lineWidth = 9 * s;
      c.beginPath(); c.moveTo(px, baseY);
      c.quadraticCurveTo(px + lean * 50, baseY - 60 * s, px + lean * 80, top); c.stroke();
      c.lineWidth = 5 * s;
      for (let fdir = 0; fdir < 6; fdir++) {
        const a = -Math.PI / 2 + (fdir - 2.5) * 0.5;
        c.beginPath(); c.moveTo(px + lean * 80, top);
        c.quadraticCurveTo(px + lean * 80 + Math.cos(a) * 45 * s, top + Math.sin(a) * 45 * s - 12,
          px + lean * 80 + Math.cos(a) * 78 * s, top + Math.sin(a) * 78 * s + 22 * s);
        c.stroke();
      }
    }
  },
  stadium(c, rnd, g) {
    silhouetteBase(c, g.land[2], H * 0.95);
    c.fillStyle = g.land[1];
    let x = 0;
    while (x < W) { const bw = 40 + rnd() * 70, bh = 24 + rnd() * 46; c.fillRect(x, H * 0.95 - bh, bw, bh); x += bw + 10 + rnd() * 30; }
    // floodlight towers
    for (const sx of [W * 0.1, W * 0.32]) {
      c.fillRect(sx, H * 0.95 - 104, 14, 104);
      c.fillStyle = g.land[0] + '88';
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(sx + 7 + i * 8, H * 0.95 - 114 - i * 15, 7 + i * 4, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = g.land[1];
    }
    // the stadium dome, energy arcing over it
    const dx = W * 0.5, dy = H * 0.95, dr = Math.min(W * 0.19, 200);
    c.fillStyle = g.land[0];
    c.beginPath(); c.arc(dx, dy, dr, Math.PI, 0); c.closePath(); c.fill();
    c.strokeStyle = g.accent + '4d'; c.lineWidth = 3;
    for (let i = 1; i < 6; i++) {
      c.beginPath(); c.arc(dx, dy, dr * i / 6, Math.PI, 0); c.stroke();
    }
    c.fillStyle = g.accent + '33';
    c.fillRect(dx - dr, dy - 4, dr * 2, 4);
    // Wyndon's ferris wheel on the riverside
    const wx = W * 0.85, wr = Math.min(H * 0.13, 105), wy = H * 0.95, cy = wy - wr - 16;
    c.strokeStyle = g.land[1]; c.lineWidth = 5;
    c.beginPath(); c.moveTo(wx - wr * 0.5, wy); c.lineTo(wx, cy); c.lineTo(wx + wr * 0.5, wy); c.stroke(); // A-frame
    c.lineWidth = 3;
    c.beginPath(); c.arc(wx, cy, wr, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      c.beginPath(); c.moveTo(wx, cy); c.lineTo(wx + Math.cos(a) * wr, cy + Math.sin(a) * wr); c.stroke();
    }
    for (let i = 0; i < 12; i++) { // lit cabins around the rim
      const a = i * Math.PI / 6 + 0.26;
      c.fillStyle = i % 3 ? g.accent + 'aa' : g.land[1];
      c.fillRect(wx + Math.cos(a) * wr - 3, cy + Math.sin(a) * wr - 1, 6, 8);
    }
  },
  mesa(c, rnd, g) {
    const rg = c.createRadialGradient(W / 2, H * 0.98, 10, W / 2, H * 0.98, W * 0.3);
    rg.addColorStop(0, g.accent + '40'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = rg; c.fillRect(0, H * 0.5, W, H * 0.5);
    // distant mesas
    [[g.land[0], H * 0.82], [g.land[1], H * 0.88]].forEach(([col, baseY]) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
      let x = 0; c.lineTo(0, baseY);
      while (x < W) {
        const flat = 60 + rnd() * 130, gap = 40 + rnd() * 80, mh = 30 + rnd() * 44;
        c.lineTo(x + 14, baseY - mh); c.lineTo(x + flat - 14, baseY - mh); c.lineTo(x + flat, baseY);
        x += flat + gap; c.lineTo(Math.min(x, W), baseY);
      }
      c.lineTo(W, H); c.closePath(); c.fill();
    });
    // Mesagoza's city wall with lit houses along the top
    c.fillStyle = g.land[2];
    c.fillRect(0, H * 0.945, W, H * 0.055);
    for (let hx = 12; hx < W - 30; hx += 46 + rnd() * 40) {
      if (Math.abs(hx - W / 2) < 120) continue; // keep the gate clear
      const hw = 22 + rnd() * 18, hh = 12 + rnd() * 10;
      c.fillRect(hx, H * 0.945 - hh, hw, hh);
      if (rnd() < 0.6) { c.fillStyle = g.accent + '66'; c.fillRect(hx + hw / 2 - 2, H * 0.945 - hh + 3, 4, 4); c.fillStyle = g.land[2]; }
    }
    // the grand gate
    const gx = W / 2, gy = H * 0.945;
    c.fillStyle = g.land[2];
    c.fillRect(gx - 92, gy - 36, 184, 36);
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.moveTo(gx - 26, gy); c.lineTo(gx - 26, gy - 12); c.quadraticCurveTo(gx, gy - 40, gx + 26, gy - 12); c.lineTo(gx + 26, gy); c.closePath(); c.fill();
    c.restore();
    // the Academy crowning the city — hall, twin turrets, clock tower + dome
    c.fillStyle = g.land[1];
    c.fillRect(gx - 72, gy - 74, 144, 40);
    bWindows(c, rnd, gx - 66, gy - 70, 132, 32, g.accent + '55', 0.4, 3, 9);
    c.fillStyle = g.land[0];
    for (const ox of [-56, 56]) {
      c.fillRect(gx + ox - 9, gy - 94, 18, 60);
      c.beginPath(); c.moveTo(gx + ox - 11, gy - 94); c.lineTo(gx + ox, gy - 107); c.lineTo(gx + ox + 11, gy - 94); c.closePath(); c.fill();
    }
    c.fillRect(gx - 13, gy - 120, 26, 88);
    c.beginPath(); c.arc(gx, gy - 120, 14, Math.PI, 0); c.fill();
    c.fillStyle = g.accent + 'cc';
    c.beginPath(); c.arc(gx, gy - 102, 5.5, 0, Math.PI * 2); c.fill(); // the clock face
  },
};

// ============================================================
//  STARFIELD
// ============================================================
let stars = [];
function buildStars() {
  stars = [];
  const n = Math.floor((W * H) / 5200);
  for (let i = 0; i < n; i++) {
    stars.push({ x: Math.random() * W, y: Math.random() * H * 0.75, z: 0.3 + Math.random() * 0.7, tw: Math.random() * Math.PI * 2 });
  }
}

// ---- per-region ambient weather + shooting stars ----
// The region's signature weather (AMBIENT_TYPES) is now a per-STAGE recipe:
// the three stages read as three moments — arrival calm, challenge weather
// (more of it, wind-driven), and a finale mood. Each layer: kind, cap, spawn
// rate, wind (px/s added to drift), optional y band [0..1] and colour.
const AMBIENT_TYPES = ['firefly', 'petal', 'rain', 'snow', 'neon', 'sparkle', 'ember', 'mist', 'dust'];
const AMBIENT_STAGES = [
  [ [{ k: 'dust', cap: 14, rate: 6, band: [0.45, 0.95] }],
    [{ k: 'rain', cap: 44, rate: 44, wind: -90 }],                                          //   stormfront showers
    [{ k: 'firefly', cap: 34, rate: 14 }] ],                                               //   psychic night (title)
  [ [{ k: 'leaf', cap: 20, rate: 8 }],
    [{ k: 'ember', cap: 12, rate: 4, col: '#ffcf7a' }, { k: 'leaf', cap: 10, rate: 4, wind: 20 }], // lantern sparks
    [{ k: 'rain', cap: 80, rate: 75, wind: -150 }, { k: 'leaf', cap: 10, rate: 5, wind: -70 }] ],  // sacred tempest
  [ [{ k: 'sparkle', cap: 10, rate: 6, band: [0.84, 0.98], col: '#eafcff' }],
    [{ k: 'rain', cap: 90, rate: 90, wind: -40 }, { k: 'mist', cap: 6, rate: 3 }],          //   monsoon
    [{ k: 'mist', cap: 10, rate: 5 }, { k: 'sparkle', cap: 8, rate: 4, col: '#fff4d6' }] ], //   above the storm
  [ [{ k: 'snow', cap: 18, rate: 8 }],
    [{ k: 'snow', cap: 60, rate: 40, wind: 70 }, { k: 'mist', cap: 8, rate: 4 }],           //   whiteout
    [{ k: 'snow', cap: 12, rate: 6 }, { k: 'sparkle', cap: 10, rate: 5, col: '#cdd8ff' }] ], //  time fracture
  [ [{ k: 'dust', cap: 12, rate: 5 }],
    [{ k: 'neon', cap: 30, rate: 14 }],                                                     //   rush hour
    [{ k: 'rain', cap: 50, rate: 50, wind: -50 }, { k: 'neon', cap: 5, rate: 2 }] ],        //   blackout rain
  [ [{ k: 'petal', cap: 24, rate: 10 }],
    [{ k: 'sparkle', cap: 30, rate: 14 }],                                                  //   festival
    [{ k: 'ash', cap: 30, rate: 12 }] ],                                                    //   black-sun ash
  [ [{ k: 'sparkle', cap: 10, rate: 6, band: [0.86, 0.98], col: '#eafcff' }],
    [{ k: 'ember', cap: 40, rate: 20 }],                                                    //   fire festival
    [{ k: 'firefly', cap: 22, rate: 10 }, { k: 'sparkle', cap: 10, rate: 5, col: '#dfe6ff' }] ], // lunar rite
  [ [{ k: 'mist', cap: 10, rate: 14 }],
    [{ k: 'rain', cap: 40, rate: 40, wind: -30 }, { k: 'mist', cap: 6, rate: 3 }],          //   floodlit drizzle
    [{ k: 'neon', cap: 30, rate: 14 }] ],                                                   //   darkest-day energy
  [ [{ k: 'dust', cap: 24, rate: 10 }],
    [{ k: 'dust', cap: 40, rate: 18, wind: 40 }],                                           //   treasure-road wind
    [{ k: 'sparkle', cap: 16, rate: 8, col: '#ffe9b0' }, { k: 'firefly', cap: 16, rate: 8 }] ], // temporal garden
];
let ambient = [], ambientGen = -1, shootStars = [];
const ambientCount = {};
// silhouettes drifts across the high sky over the hills — pure background
// life. Cheap on purpose: ≤2 flocks × 5 birds, two strokes per bird, no
// gradients, drawn behind everything with low alpha. Daylight only — dark
// birds on a night sky were invisible anyway.
let flocks = [], flockCD = 6;
function updateFlocks(dt, genIdx) {
  if (genIdx !== 0 || SCENE_DARK >= 0.5) { flocks = []; return; }
  flockCD -= dt;
  if (flockCD <= 0 && flocks.length < 2) {
    flockCD = 14 + Math.random() * 12;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const y0 = H * (0.1 + Math.random() * 0.16);
    const x0 = dir > 0 ? -70 : W + 70;
    const n = 4 + Math.floor(Math.random() * 2);
    const birds = [];
    for (let i = 0; i < n; i++) {
      // a loose trailing V: alternate sides, fall back with rank
      const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
      birds.push({ ox: -dir * rank * 14, oy: side * rank * 6 + (Math.random() - 0.5) * 3, ph: Math.random() * Math.PI * 2 });
    }
    flocks.push({ x: x0, y: y0, vx: dir * (26 + Math.random() * 12), birds, t: 0 });
  }
  for (const f of flocks) { f.t += dt; f.x += f.vx * dt; f.y += Math.sin(f.t * 0.5) * 2.5 * dt; }
  flocks = flocks.filter(f => f.x > -140 && f.x < W + 140);
}
function drawFlocks() {
  if (!flocks.length) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(10,18,34,0.5)';
  ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  for (const f of flocks) {
    for (const b of f.birds) {
      const bx = f.x + b.ox, by = f.y + b.oy;
      const flap = Math.sin(f.t * 7 + b.ph) * 2.6; // wingbeat
      ctx.beginPath();
      ctx.moveTo(bx - 3.6, by - flap);
      ctx.quadraticCurveTo(bx, by + 1.2, bx + 3.6, by - flap);
      ctx.stroke();
    }
  }
  ctx.restore();
}
// the scene key the renderer last baked (region*3 + stage) — the weather
// follows it so the sim-side caller needs no stage argument
// AETHERFALL FLIGHT WEATHER (REALM_LOOK_GUIDE): a realm with a flightscape
// flies under its own per-stage weather, built from the existing ambient
// kinds (caps are phone numbers). Skin- and mode-gated, Math.random only,
// like all weather. (Flight bakes key bgGen +100, so the bgGen-derived `st`
// reads 0 in flight — the flight recipe takes the stage from the level.)
const FLIGHT_WEATHER = [
  [ [{ k: 'firefly', cap: 14, rate: 6 }],                                        // Greenspell: teal dusk
    [{ k: 'rain', cap: 40, rate: 40, wind: -90 }],                               //   night rain, slanting
    [{ k: 'leaf', cap: 18, rate: 8, wind: -60, col: '#a8d8a0' }, { k: 'rain', cap: 30, rate: 30, wind: -110 }] ], // pale green storm
];
function ambientRecipe(genIdx) {
  const st = (bgGen >= 0 && Math.floor(bgGen / 3) === genIdx) ? bgGen % 3 : 0;
  const row = AMBIENT_STAGES[genIdx] || AMBIENT_STAGES[0];
  const fw = FLIGHT_WEATHER[genIdx];
  if (fw && SKIN.id === 'aetherfall' && typeof G !== 'undefined' && G && G.mode === 'junkie'
    && G.state !== 'menu' && G.state !== 'dex') {
    const fst = stageIdx(G.level || 1);
    return { key: 1000 + genIdx * 3 + fst, layers: fw[fst] || fw[0] };
  }
  return { key: genIdx * 3 + st, layers: row[st] || row[0] };
}
function spawnAmbient(L) {
  const a = { k: L.k, ph: Math.random() * Math.PI * 2, r: 1 + Math.random() * 2, col: L.col || null };
  const wind = L.wind || 0;
  switch (L.k) {
    case 'firefly': a.x = Math.random() * W; a.y = H * (0.55 + Math.random() * 0.4); a.vx = (Math.random() - 0.5) * 18; a.vy = (Math.random() - 0.5) * 12; break;
    case 'petal': case 'leaf': case 'snow': case 'ash':
      a.x = Math.random() * (W + Math.abs(wind) * 2) - Math.max(0, wind) * 2; a.y = -8;
      a.vx = (Math.random() - 0.5) * 24 + wind;
      a.vy = L.k === 'snow' ? 32 + Math.random() * 26 : L.k === 'ash' ? 16 + Math.random() * 18 : 46 + Math.random() * 30;
      if (L.k === 'snow' && wind) a.vy *= 1.5;
      break;
    case 'rain': a.x = Math.random() * (W + 160) - (wind > 0 ? 160 : 0); a.y = -10; a.vx = wind || -60; a.vy = 540 + Math.random() * 160; break;
    case 'neon': case 'ember': a.x = Math.random() * W; a.y = H + 6; a.vx = (Math.random() - 0.5) * 14 + wind; a.vy = -(26 + Math.random() * 40); break;
    case 'sparkle': a.x = Math.random() * W; a.y = Math.random() * H; a.vx = 0; a.vy = 0; a.life = 1.6; break;
    case 'mist': a.x = -80; a.y = H * (0.75 + Math.random() * 0.2); a.vx = 12 + Math.random() * 14; a.vy = 0; a.r = 40 + Math.random() * 50; break;
    case 'dust': a.x = Math.random() * W; a.y = H * (0.3 + Math.random() * 0.6); a.vx = 8 + Math.random() * 10 + wind; a.vy = (Math.random() - 0.5) * 6; break;
  }
  if (L.band) a.y = H * (L.band[0] + Math.random() * (L.band[1] - L.band[0])); // sparkle / dust only
  ambient.push(a);
}
function updateAmbient(dt, genIdx) {
  const rec = ambientRecipe(genIdx);
  if (ambientGen !== rec.key) { ambient = []; ambientGen = rec.key; }
  updateFlocks(dt, genIdx);
  // reduced effects thin the weather (purely cosmetic — Math.random only)
  const thin = (typeof effectsLevel === 'function' && effectsLevel() >= 2) ? 0.5 : 1;
  for (const L of rec.layers) ambientCount[L.k] = 0;
  for (const a of ambient) if (ambientCount[a.k] !== undefined) ambientCount[a.k]++;
  for (const L of rec.layers) {
    if (ambientCount[L.k] < L.cap * thin && Math.random() < dt * L.rate) spawnAmbient(L);
  }
  for (const a of ambient) {
    a.ph += dt * 2;
    a.x += (a.vx + (a.k === 'rain' ? 0 : Math.sin(a.ph) * 10)) * dt;
    a.y += a.vy * dt;
    if (a.life != null) a.life -= dt;
  }
  ambient = ambient.filter(a => a.x > -200 && a.x < W + 200 && a.y > -40 && a.y < H + 40 && (a.life == null || a.life > 0));
  // shooting stars, rare and pretty — and only in a sky dark enough to show
  // them (they used to streak across the noon sun)
  if (SCENE_DARK >= 0.45 && Math.random() < dt * 0.035) {
    shootStars.push({ x: Math.random() * W * 0.8, y: Math.random() * H * 0.3, vx: 420 + Math.random() * 220, vy: 130 + Math.random() * 80, life: 0.7 });
  }
  for (const s of shootStars) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
  shootStars = shootStars.filter(s => s.life > 0);
}
function drawAmbient(genIdx) {
  if (genIdx === 0) drawFlocks();
  const accent = SKIN.gens[genIdx].accent;
  for (const a of ambient) {
    switch (a.k) {
      case 'firefly': {
        const tw = 0.5 + 0.5 * Math.sin(a.ph * 2.4);
        ctx.globalAlpha = tw * 0.7;
        ctx.fillStyle = '#d4ff8a';
        ctx.beginPath(); ctx.arc(a.x, a.y, 1.6 + tw, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'petal': case 'leaf':
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = a.col || (a.k === 'leaf' ? '#e0925a' : '#f1b7e4');
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.ph);
        ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 1.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        break;
      case 'rain':
        // the streak leans WITH the drift (it used to lean against it)
        ctx.globalAlpha = 0.3;
        ctx.strokeStyle = '#9fd4e8'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x - a.vx / a.vy * 13, a.y - 13); ctx.stroke();
        break;
      case 'snow':
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = '#eef3ff';
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
        break;
      case 'ash':
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = '#a89aa2';
        ctx.fillRect(a.x, a.y, 1.6 + a.r * 0.4, 1.6 + a.r * 0.4);
        break;
      case 'neon': case 'ember':
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(a.ph * 3);
        ctx.fillStyle = a.col || (a.k === 'ember' ? '#ffab66' : accent);
        ctx.fillRect(a.x, a.y, 2.2, 2.2);
        break;
      case 'sparkle': {
        const tw = Math.sin((a.life / 1.6) * Math.PI);
        ctx.globalAlpha = tw * 0.8;
        ctx.fillStyle = a.col || '#ffd6ef';
        ctx.fillRect(a.x - 0.5, a.y - 3.5 * tw, 1, 7 * tw);
        ctx.fillRect(a.x - 3.5 * tw, a.y - 0.5, 7 * tw, 1);
        break;
      }
      case 'mist':
        // baked blob — a radial gradient per mote per frame was real GC churn
        ctx.globalAlpha = 1;
        ctx.drawImage(mistBlobSprite(), a.x - a.r, a.y - a.r, a.r * 2, a.r * 2);
        break;
      case 'dust':
        ctx.globalAlpha = 0.35 + 0.2 * Math.sin(a.ph * 2);
        ctx.fillStyle = '#e8c98a';
        ctx.fillRect(a.x, a.y, 1.6, 1.6);
        break;
    }
  }
  ctx.globalAlpha = 1;
  for (const s of shootStars) {
    // two solid segments fade the tail — no per-frame gradient allocation
    const a = Math.min(1, s.life / 0.3) * 0.55 * Math.min(1, SCENE_DARK * 1.25);
    const mx = s.x - s.vx * 0.06, my = s.y - s.vy * 0.06;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(mx, my); ctx.stroke();
    ctx.globalAlpha = a * 0.35;
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(s.x - s.vx * 0.12, s.y - s.vy * 0.12); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
let mistBlob = null;
function mistBlobSprite() {
  if (mistBlob) return mistBlob;
  const S = 96;
  mistBlob = document.createElement('canvas'); mistBlob.width = mistBlob.height = S;
  const c = mistBlob.getContext('2d');
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(190,210,225,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  return mistBlob;
}

// ============================================================
//  FLIGHTSCAPES — the realm you fly over (AETHERFALL flight only)
// ============================================================
// Once the vessel lifts off, the realm's landmarks sink away (flightLift)
// and a deep wash covers the sky — which left every realm flying over the
// same dark field of star streaks (owner: "every realm looks the same").
// A FLIGHTSCAPE is the realm as a place you fly through: baked strips that
// scroll DOWN past the vessel at depth speeds (docs/REALM_LOOK_GUIDE.md):
//   far   slow — distant shapes, the only layer allowed into the calm zone
//   mid   mid  — terrain in the lower band; structures at the edges
//   near  fast — dark shapes at the outermost edges (darkest: fastest)
// plus the realm Sovereign's still silhouette high in the sky (stages 1–2),
// baked INTO the flight wash — it costs no painted area at all.
// The calm zone where the formations fly stays dark BY CONSTRUCTION: a
// band layer draws only below its `top` (fading in over `fade` of the
// band in screen-fixed steps — same pixels, no mask, no extra layer), and
// an edge layer is two columns whose inner side is feathered away.
// Every strip is baked ONCE per realm/stage/viewport from a seeded sRand
// (never gameRand, never Math.random — the bake is stable) and tiles
// vertically; per frame it is drawImage with source rects, so the painted
// area is exactly the drawn rows. It all reads the sim and writes nothing.
//
// ADDING A REALM = one painter:  FLIGHTSCAPES[realmIdx] = function (k) { … }
//   k.layer(name, spec) → the 2d context of a W × k.h strip that tiles
//     vertically (layers draw in declaration order). spec:
//     { speed px/s at 412×775 (scaled by H/775; stage 3 runs ×1.25),
//       top / bottom 0..1 — the band (0 / 1 = full height; mid terrain
//       hides a far band's lower edge), fade 0..1 of the band,
//       edge 0..1 — two edge columns instead, fraction of W, full height,
//       alpha, haze 0..1 (toward the horizon colour),
//       thin (dropped at effects rung ≥ 2),
//       img: optional URL — painted art that replaces the coded strip }
//   k.wrap(c, seed, r => …) paints a seeded pass three times a tile apart,
//     so anything crossing the seam repeats.
//   painter.eye = { x, y, col } (a property ON the painter function) — the
//     Sovereign silhouette's eye light (stage 2), as fractions of the
//     silhouette's opaque box. The silhouette itself is automatic.
//   k.animate = (c, t, fs) => … — optional per-frame events (lights, a ward
//     arc, sheet lightning); presentation only, no gradients, no blur.
//     fs.place(name, tileY) lists the screen y's of a strip row; fs.vis(name,
//     y) says how visible a layer is there (0 above its band … 1).
// A realm with no painter draws exactly as it always did.
const FLIGHTSCAPES = [];
const FS_LAYER_DEFAULTS = {
  far: { speed: 7, top: 0.3, bottom: 0.8, fade: 0.5, edge: 0, alpha: 1, haze: 0.3, thin: true },
  mid: { speed: 22, top: 0.65, fade: 0.4, edge: 0, alpha: 1, haze: 0.2 },
  near: { speed: 64, top: 0, fade: 0, edge: 0.12, alpha: 1, haze: 0 },
};
let fsBake = null, fsBakeKey = '', fsFlightBase = null, fsFlightBaseKey = '';
// scroll integrates the SIM clock the frame shows (G.time) times the lift,
// so a pause freezes it, the take-off eases it in, the landing eases it out,
// and the Surge warp eases instead of jumping the strips
const fsScroll = { lastT: null, warp: 1, t: 0 };
const FS_STATS = { drawn: 0, bakes: 0 }; // read by the suite
// the realm's flightscape, or null (wrong skin / mode / no painter)
function flightscapeFor(genIdx) {
  if (SKIN.id !== 'aetherfall' || G.mode !== 'junkie') return null;
  const paint = FLIGHTSCAPES[genIdx];
  if (typeof paint !== 'function' || !W || !H) return null;
  const stage = stageIdx(G.level || 1);
  const key = SKIN.id + '|' + genIdx + '|' + stage + '|' + W + 'x' + H;
  if (fsBakeKey === key && fsBake) { fsWatchSovereign(genIdx, stage); return fsBake; }
  fsBakeKey = key;
  fsBake = bakeFlightscape(paint, genIdx, stage);
  return fsBake;
}
function bakeFlightscape(paint, genIdx, stage) {
  FS_STATS.bakes++;
  const g = SKIN.gens[genIdx];
  const accent = g.accent || '#7ee08a';
  const h = Math.ceil(Math.max(H, 320) * 1.25); // ≥ H: a band never needs a third piece
  const horizon = (g.sky && g.sky[2]) || '#1b4a44';
  const layers = [];
  const k = {
    W, H, h, stage, g, accent, horizon, genIdx,
    s: Math.max(0.8, Math.min(1.6, Math.min(W, H) / 420)), // size unit (phone ≈ 1)
    animate: null,
    layer(name, spec) {
      const sp = Object.assign({}, FS_LAYER_DEFAULTS[name] || FS_LAYER_DEFAULTS.mid, spec || {});
      const cv = document.createElement('canvas'); cv.width = W; cv.height = h;
      sp.name = name; sp.cv = cv;
      sp.ew = sp.edge > 0 ? Math.round(Math.max(40, Math.min(170, W * sp.edge))) : 0;
      layers.push(sp);
      return cv.getContext('2d');
    },
    edgeW(name) { const L = layers.find(x => x.name === name); return L ? L.ew : 0; },
    wrap(c, seed, fn) {
      for (const dy of [-h, 0, h]) { c.save(); c.translate(0, dy); fn(sRand(seed)); c.restore(); }
    },
  };
  paint(k);
  for (const L of layers) { fsFinishStrip(L, h, horizon); if (L.img) fsLoadArt(L, h, horizon); }
  const fs = { layers, h, horizon, accent, stage, genIdx, animate: k.animate,
    // screen y's (within a pad) where strip row `ty` of layer `name` sits now
    place(name, ty, pad) {
      const L = layers.find(x => x.name === name); if (!L) return [];
      pad = pad || 0;
      let y = (ty + (L.off || 0)) % h; if (y < 0) y += h;
      const out = [];
      for (y -= h; y < H + pad; y += h) if (y > -pad) out.push(y);
      return out;
    },
    // how visible layer `name` is at screen y: 0 above its band … 1
    vis(name, y) {
      const L = layers.find(x => x.name === name); if (!L) return 0;
      const y0 = H * (L.top || 0), yB = H * (L.bottom || 1), fh = (yB - y0) * L.fade;
      return y < y0 || y >= yB ? 0 : fh > 0 ? Math.min(1, (y - y0) / fh) : 1;
    },
  };
  return fs;
}
// bake-time finishing: haze toward the horizon colour (terrain under the
// same air), then an edge layer is compacted to its two columns with the
// inner side feathered away
function fsFinishStrip(L, h, haze) {
  const c = L.cv.getContext('2d');
  if (L.haze > 0) {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = rgbaOf(haze, L.haze); c.fillRect(0, 0, L.cv.width, h);
    c.globalCompositeOperation = 'source-over';
  }
  if (L.ew && L.cv.width !== L.ew * 2) {
    const ew = L.ew, full = L.cv;
    const cv = document.createElement('canvas'); cv.width = ew * 2; cv.height = h;
    const cc = cv.getContext('2d');
    cc.drawImage(full, 0, 0, ew, h, 0, 0, ew, h);
    cc.drawImage(full, full.width - ew, 0, ew, h, ew, 0, ew, h);
    cc.globalCompositeOperation = 'destination-out';
    const f = Math.round(ew * 0.4);
    let gr = cc.createLinearGradient(ew - f, 0, ew, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
    cc.fillStyle = gr; cc.fillRect(ew - f, 0, f, h);
    gr = cc.createLinearGradient(ew, 0, ew + f, 0);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    cc.fillStyle = gr; cc.fillRect(ew, 0, f, h);
    cc.globalCompositeOperation = 'source-over';
    L.cv = cv;
  }
}
// the painted-art slot: when a layer names an image, it replaces the coded
// strip once loaded (scaled to the strip — an edge layer's art is its two
// columns side by side — and hazed the same way). Unused today.
function fsLoadArt(L, h, haze) {
  const im = new Image();
  im.onload = () => {
    if (!im.naturalWidth) return;
    const cv = document.createElement('canvas'); cv.width = L.ew ? L.ew * 2 : W; cv.height = h;
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, h);
    L.cv = cv; fsFinishStrip(L, h, haze);
  };
  im.src = L.img;
}
// THE SOVEREIGN SILHOUETTE (guide, shared rule): the realm boss's own
// sprite filled with the horizon colour, top-centre, still. Stage 1: 1.5×W
// wide, top cropped, alpha 0.06; stage 2: 2.1×W, alpha 0.11 + the eye light
// at 0.25; stage 3: none (the Sovereign is on the field). It is baked
// straight into the FLIGHT WASH (buildBackground calls this while baking it),
// so it is there through the whole take-off and costs no painted area; the
// wash re-bakes once if production art upgrades the sprite (_artVer).
let fsWashSov = '';
function fsSovereignSprite(genIdx) {
  const g = SKIN.gens[genIdx];
  const img = g && g.boss ? getSprite(g.boss.id) : null;
  return img && img.complete && (img.naturalWidth || img.width) ? img : null;
}
function fsWashSovereign(wc, genIdx, stage) {
  fsWashSov = '';
  if (SKIN.id !== 'aetherfall' || typeof FLIGHTSCAPES[genIdx] !== 'function' || stage > 1) return;
  const img = fsSovereignSprite(genIdx);
  if (!img) { fsWashSov = genIdx + '|' + stage + '|none'; return; }
  fsWashSov = genIdx + '|' + stage + '|' + (img._artVer || 0);
  const g = SKIN.gens[genIdx], horizon = (g.sky && g.sky[2]) || '#1b4a44';
  const big = stage === 1, eye = FLIGHTSCAPES[genIdx].eye;
  const sw = Math.round(W * (big ? 2.1 : 1.5)), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const shh = Math.round(sw * ih / iw);
  const top = -Math.round(shh * (big ? 0.12 : 0.22)); // the top edge cropped by the screen
  const visH = Math.max(1, Math.min(H, top + shh));
  try {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = visH;
    const c = cv.getContext('2d');
    c.drawImage(img, Math.round((W - sw) / 2), top, sw, shh);
    let box = null; // the eye sits on the figure: measure its opaque box (bake time only)
    if (big && eye) {
      const d = c.getImageData(0, 0, W, visH).data;
      let x1 = W, y1 = visH, x2 = -1, y2 = -1;
      for (let y = 0; y < visH; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 40) {
        if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y;
      }
      if (x2 > x1) box = [x1, y1, x2 - x1, y2 - y1];
    }
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = horizon; c.fillRect(0, 0, W, visH);
    wc.save();
    wc.globalAlpha = big ? 0.11 : 0.06; wc.drawImage(cv, 0, 0);
    if (box) { // one light: ≤3px, alpha 0.25
      wc.globalAlpha = 0.25; wc.fillStyle = eye.col || g.accent || '#7ee08a';
      wc.beginPath(); wc.arc(box[0] + box[2] * eye.x, box[1] + box[3] * eye.y, 1.6, 0, Math.PI * 2); wc.fill();
    }
    wc.restore();
  } catch (e) { /* a tainted or missing sprite simply leaves the sky clear */ }
}
// production art may land after the wash was baked — re-bake the scene once
function fsWatchSovereign(genIdx, stage) {
  if (stage > 1 || !fsWashSov) return;
  const img = fsSovereignSprite(genIdx);
  const want = genIdx + '|' + stage + '|' + (img ? (img._artVer || 0) : 'none');
  if (want !== fsWashSov) bgGen = -1;
}
// screen rows [y0, y1) of a vertically tiling strip scrolled by `o`, from
// source columns (sx, sw) to dest columns (dx, dw): one or two drawImages,
// painting exactly the rows asked for
function fsRows(c, cv, h, o, sx, sw, dx, dw, y0, y1) {
  let r0 = (y0 - o) % h; if (r0 < 0) r0 += h;
  const len = Math.min(y1 - y0, h - r0);
  if (len > 0) c.drawImage(cv, sx, r0, sw, len, dx, y0, dw, len);
  const rest = (y1 - y0) - len;
  if (rest > 0) c.drawImage(cv, sx, 0, sw, rest, dx, y0 + len, dw, rest);
}
// one layer: an edge layer is two full-height columns; a band fades in
// over its top `fade` in screen-fixed steps (same pixels, no mask)
function fsDrawLayer(c, L, h, o, alpha, par) {
  if (L.ew) {
    const ew = L.ew;
    c.globalAlpha = alpha;
    fsRows(c, L.cv, h, o, 0, ew, 0, ew, 0, H);
    fsRows(c, L.cv, h, o, ew, ew, W - ew, ew, 0, H);
    return;
  }
  const P = L.name === 'far' ? 3 : 6, dx = -P - par * P, dw = W + P * 2, sw = L.cv.width;
  const y0 = Math.round(H * L.top), yB = Math.round(H * (L.bottom || 1)), fadeH = Math.round((yB - y0) * L.fade);
  const N = fadeH > 24 ? 8 : 0;
  let y = y0;
  for (let i = 0; i < N; i++) {
    const y1 = Math.round(y0 + fadeH * (i + 1) / N);
    c.globalAlpha = alpha * (i + 0.5) / N;
    fsRows(c, L.cv, h, o, 0, sw, dx, dw, y, y1);
    y = y1;
  }
  c.globalAlpha = alpha;
  fsRows(c, L.cv, h, o, 0, sw, dx, dw, y, yB);
}
// advance the scroll clock from the sim clock the frame shows (read-only):
// speed eases with the lift, the Surge warp eases, a pause holds
function fsAdvance(fs, lift) {
  const t = G.time || 0;
  let dt = fsScroll.lastT == null ? 0 : t - fsScroll.lastT;
  fsScroll.lastT = t;
  if (!(dt > 0) || dt > 0.25) dt = 0;           // paused, rewound or a stall: hold
  if (SETTINGS.reduceFlash) dt = 0;             // decorative motion stops
  const want = G.megaT > 0 ? 2.8 : 1;           // SURGE = WARP, eased
  fsScroll.warp += (want - fsScroll.warp) * Math.min(1, dt * 3);
  const adv = dt * fsScroll.warp * lift * (H / 775) * (fs.stage === 2 ? 1.25 : 1);
  for (const L of fs.layers) L.off = ((L.off || 0) + adv * L.speed) % fs.h;
  if (!SETTINGS.reduceFlash) fsScroll.t += dt;  // the event clock (stills with the scroll)
}
// draw the realm's flightscape at `lift` (0 grounded … 1 airborne).
// opts.still: the frozen rung-3 plate (scroll 0, every layer, no events).
// The strips fade in over the LATER part of the take-off (lift 0.7 → 1):
// the landmarks are still sinking early on, and the two stacks overlapping
// for the whole climb would double the backdrop's painted area on exactly
// the frames a boss entrance is busiest. Airborne, it is cost-neutral.
function fsLiftAlpha(lift) {
  const u = Math.max(0, Math.min(1, (lift - 0.7) / 0.3)); // 2026-12-12: a shorter overlap with the sinking landmarks (the take-off peak was ~4 screens)
  return u * u * (3 - 2 * u);
}
function drawFlightscape(c, fs, lift, par, opts) {
  if (!fs || lift <= 0) return;
  const still = opts && opts.still;
  if (!still) fsAdvance(fs, lift);
  const a = still ? 1 : fsLiftAlpha(lift);
  if (a < 0.02) return;
  const lean = !still && typeof effectsLevel === 'function' && effectsLevel() >= 2; // rung 2: thin it
  c.save();
  for (const L of fs.layers) {
    if (lean && L.thin) continue;
    const o = still ? 0 : Math.round((L.off || 0) * 2) / 2;
    fsDrawLayer(c, L, fs.h, o, L.alpha * a, still ? 0 : (par || 0));
  }
  if (fs.animate && !still) { c.globalAlpha = a; fs.animate(c, fsScroll.t, fs); }
  c.restore();
  FS_STATS.drawn++;
}
// airborne over a flightscape, the sky and the deep wash are adjacent in
// the stack — composite them ONCE ('over' is associative), so the realm
// costs one painted screen less than the plain flight sky
function flightBasePlate() {
  const key = bgGen + '|' + W + 'x' + H + '|' + fsWashSov; // the wash's silhouette art version too
  if (fsFlightBaseKey === key && fsFlightBase) return fsFlightBase;
  fsFlightBaseKey = key;
  fsFlightBase = document.createElement('canvas'); fsFlightBase.width = W; fsFlightBase.height = H;
  const c = fsFlightBase.getContext('2d');
  c.drawImage(bgSky, 0, 0, W, H);
  if (bgWash) c.drawImage(bgWash, 0, 0, W, H);
  return fsFlightBase;
}

// ---- 1 · GREENSPELL MARCHES — warded forest hills (REALM_LOOK_GUIDE §1):
// round, soft and green; old standing stones humming with ward-light.
// FAR two overlapping rows of round hills · MID canopy clumps along both
// edges, a patchwork of fields with a faint lit lane, and rings of upright
// standing stones each holding one rune light · NEAR leaf-bough silhouettes
// sweeping in from the edges. Stage 1 a stone ring lights dot by dot; stage
// 2 a ward dome flickers over a ring; stage 3 green sheet lightning.
// Fills stay under the guide's luminance caps (far ≤22%, mid ≤16%, near
// ≤9%); the accent is for lights only (≤3px, alpha ≤0.35). Light from the
// top-left, as for the living art.
FLIGHTSCAPES[0] = function greenspellMarches(k) {
  const { W, h, s, stage, accent, horizon } = k;
  const dusk = stage === 0, storm = stage === 2;
  const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const light = (c, x, y, a, r) => { // a ward-light: one dot, alpha ≤0.35
    c.fillStyle = rgbaOf(storm ? mixCol(accent, '#ffffff', 0.35) : accent, Math.min(0.35, a)); disc(c, x, y, r || 1.3 * s);
  };
  const MID = '#0e3322', NEAR = '#06160e';

  // FAR — two overlapping rows of round hills, in the horizon colour
  const far = k.layer('far', { top: 0.3, bottom: 0.8, fade: 0.55, haze: 0 });
  const rowGap = h / Math.max(3, Math.round(h / (170 * s)));
  k.wrap(far, 11, r => {
    for (let y0 = 0; y0 < h - 1; y0 += rowGap) for (let row = 0; row < 2; row++) {
      const base = y0 + row * rowGap * 0.42, amp = (20 + r() * 16) * s, per = (W / (2 + Math.floor(r() * 3)));
      const ph = r() * per;
      far.fillStyle = rgbaOf(row ? mixCol(horizon, MID, 0.35) : horizon, row ? 0.5 : 0.42);
      far.beginPath(); far.moveTo(-4, base + rowGap * 0.55);
      for (let x = -4; x <= W + 4; x += 4) {
        const u = ((x + ph) % per) / per; // a round hump per period
        far.lineTo(x, base - Math.sin(u * Math.PI) * amp * (0.75 + 0.25 * Math.sin(x * 0.013 + row)));
      }
      far.lineTo(W + 4, base + rowGap * 0.55); far.closePath(); far.fill();
    }
  });

  // MID — the lower band: fields, the lane, the standing stones
  const mid = k.layer('mid', { top: 0.65, fade: 0.4, haze: dusk ? 0.16 : 0.1 });
  const cols = Math.max(3, Math.round(W / (110 * s))), rows = Math.max(5, Math.round(h / (82 * s)));
  const cw = W / cols, rh = h / rows;
  const tones = ['#0e3322', '#113a28', '#0b2a1c', '#103d24', '#0c2e28', '#123a1f', '#0d2f20'];
  k.wrap(mid, 23, r => {
    const jit = []; // a jittered lattice; the last row reuses the first so the strip tiles
    for (let j = 0; j < rows; j++) { const row = []; for (let i = 0; i <= cols; i++) row.push([(r() - 0.5) * cw * 0.5, (r() - 0.5) * rh * 0.45]); jit.push(row); }
    jit.push(jit[0]);
    const P = (i, j) => [i * cw + (i === 0 || i === cols ? 0 : jit[j][i][0]), j * rh + jit[j][i][1]];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = P(i, j), b = P(i + 1, j), c2 = P(i + 1, j + 1), d = P(i, j + 1);
      mid.beginPath(); mid.moveTo(a[0], a[1]); mid.lineTo(b[0], b[1]); mid.lineTo(c2[0], c2[1]); mid.lineTo(d[0], d[1]); mid.closePath();
      mid.fillStyle = tones[Math.floor(r() * tones.length)]; mid.fill();
      if (r() < 0.4) { // furrows along the field's own angle
        const cx = (a[0] + c2[0]) / 2, cy = (a[1] + c2[1]) / 2;
        mid.save(); mid.clip(); mid.translate(cx, cy); mid.rotate((r() - 0.5) * 1.2 + (r() < 0.5 ? 0 : Math.PI / 2));
        mid.strokeStyle = 'rgba(4,16,10,0.45)'; mid.lineWidth = 1.2 * s;
        for (let f = -cw; f < cw; f += 5 * s) { mid.beginPath(); mid.moveTo(-cw, f); mid.lineTo(cw, f); mid.stroke(); }
        mid.restore();
      }
    }
    mid.strokeStyle = 'rgba(6,22,14,0.85)'; mid.lineWidth = 1.8 * s; mid.lineCap = 'round'; // hedgerows
    for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) { const a = P(i, j), b = P(i + 1, j); mid.beginPath(); mid.moveTo(a[0], a[1]); mid.lineTo(b[0], b[1]); mid.stroke(); }
    for (let j = 0; j < rows; j++) for (let i = 0; i <= cols; i++) { const a = P(i, j), b = P(i, j + 1); mid.beginPath(); mid.moveTo(a[0], a[1]); mid.lineTo(b[0], b[1]); mid.stroke(); }
    for (let t = 0; t < cols * rows * 3; t++) { // hedge trees: a lit edge, a dark crown
      const i = Math.floor(r() * cols), j = Math.floor(r() * rows), u = r();
      const a = P(i, j), b = r() < 0.5 ? P(i + 1, j) : P(i, j + 1);
      const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, rr = (2.4 + r() * 3) * s;
      mid.fillStyle = '#143b26'; disc(mid, x - rr * 0.25, y - rr * 0.25, rr);
      mid.fillStyle = '#0a2518'; disc(mid, x + rr * 0.1, y + rr * 0.1, rr * 0.9);
    }
  });
  const lanePts = [];
  k.wrap(mid, 37, r => { // the lane: a periodic meander — a trodden path with a faint lit thread
    const x0 = W * (0.38 + r() * 0.24), A1 = W * 0.12, A2 = W * 0.045, p1 = r() * 6.28, p2 = r() * 6.28;
    const lx = y => x0 + A1 * Math.sin(y / h * Math.PI * 4 + p1) + A2 * Math.sin(y / h * Math.PI * 6 + p2);
    const path = () => { mid.beginPath(); mid.moveTo(lx(0), 0); for (let y = 6; y <= h; y += 6) mid.lineTo(lx(y), y); };
    mid.lineCap = 'round'; mid.lineJoin = 'round';
    path(); mid.strokeStyle = '#0a2418'; mid.lineWidth = 7 * s; mid.stroke();
    path(); mid.strokeStyle = '#163a28'; mid.lineWidth = 3 * s; mid.stroke();
    path(); mid.strokeStyle = rgbaOf(accent, storm ? 0.3 : 0.2); mid.lineWidth = 1 * s; mid.stroke();
    for (let y = r() * 40; y < h; y += (46 + r() * 30) * s) { // way-lights beside the lane
      const x = lx(y) + (r() < 0.5 ? -6 : 6) * s;
      light(mid, x, y, 0.28, 1.2 * s);
      if (lanePts.length < 64 && y >= 0 && y < h) lanePts.push([x, y]);
    }
  });
  // standing-stone rings: 5–7 upright stones, one rune light each
  const rings = [];
  const ringN = Math.max(2, Math.round(h / (300 * s)));
  k.wrap(mid, 61, r => {
    for (let n = 0; n < ringN; n++) {
      const cy = (n + 0.2 + r() * 0.6) * h / ringN, left = r() < 0.5;
      const cx = W * (left ? 0.2 + r() * 0.18 : 0.62 + r() * 0.18), rr = (20 + r() * 9) * s;
      const m = 5 + Math.floor(r() * 3), ro = r() * 6.28;
      mid.fillStyle = 'rgba(4,14,9,0.5)'; disc(mid, cx, cy, rr * 1.25);     // the worn ring of grass
      mid.fillStyle = '#123828'; disc(mid, cx, cy, rr * 0.75);
      const stones = [];
      for (let i = 0; i < m; i++) {
        const an = ro + i * Math.PI * 2 / m, sx = cx + Math.cos(an) * rr, sy = cy + Math.sin(an) * rr;
        const sw = (5 + r() * 2) * s, sh = (7.5 + r() * 3) * s;
        mid.fillStyle = 'rgba(2,8,5,0.55)'; mid.fillRect(sx - sw / 2 + 2.5 * s, sy - sh / 2 + 3 * s, sw, sh); // cast shadow
        mid.fillStyle = '#1f2624'; mid.fillRect(sx - sw / 2, sy - sh / 2, sw, sh);            // the stone (≤16%)
        mid.fillStyle = '#272d2b'; mid.fillRect(sx - sw / 2, sy - sh / 2, sw, 1.4 * s);       // its lit top edge
        light(mid, sx, sy, dusk ? 0.12 : 0.2, 1.1 * s);                                       // the rune, dim at rest
        stones.push([sx, sy]);
      }
      if (cy >= 0 && cy < h && rings.length < ringN) rings.push({ cx, cy, rr, stones });
    }
  });
  // canopy clumps along both edges (MID edge structures, at MID speed)
  const groves = k.layer('groves', { speed: 22, edge: 0.17, haze: dusk ? 0.1 : 0.06 });
  const gw = k.edgeW('groves');
  const clump = (c, x, y, R, r) => {
    c.fillStyle = 'rgba(2,8,5,0.5)'; disc(c, x + R * 0.24, y + R * 0.3, R * 1.04); // cast shadow
    const lobes = [[0, 0, 1]];
    const n = 3 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) { const an = r() * 6.28, d = R * (0.35 + r() * 0.35); lobes.push([Math.cos(an) * d, Math.sin(an) * d, 0.45 + r() * 0.35]); }
    c.fillStyle = '#0d3a24';                     // lit rim (≤16% — p99 measured, with headroom)
    for (const [lx, ly, lr] of lobes) disc(c, x + lx - R * 0.12, y + ly - R * 0.12, R * lr);
    c.fillStyle = MID;
    for (const [lx, ly, lr] of lobes) disc(c, x + lx + R * 0.05, y + ly + R * 0.05, R * lr * 0.93);
    c.fillStyle = 'rgba(4,16,10,0.6)';           // leaf hollows
    for (let i = 0; i < n + 3; i++) disc(c, x + (r() - 0.3) * R * 0.9, y + (r() - 0.3) * R * 0.9, R * (0.1 + r() * 0.14));
    if (r() < (storm ? 0.25 : 0.4)) light(c, x + (r() - 0.6) * R, y + (r() - 0.6) * R, 0.3, 1.2 * s); // a ward-light in the crown
  };
  k.wrap(groves, 51, r => {
    for (const side of [0, 1]) {
      const X = x => side ? W - x : x;
      let y = r() * 20;
      while (y < h) {
        const R = (10 + r() * 14) * s;
        clump(groves, X(R * 0.4 + r() * gw * 0.35), y, R, r);
        if (r() < 0.35) clump(groves, X(gw * (0.45 + r() * 0.2)), y + R * 0.7, R * 0.6, r);
        y += R * (0.8 + r() * 0.7);
      }
    }
  });
  // NEAR — leaf-bough silhouettes sweeping in from the edges (scalloped arcs)
  const near = k.layer('near', { speed: 64, edge: 0.12 });
  const nw = k.edgeW('near');
  // one bough: a spine swept in from the edge, its upper side a row of
  // scallops (leaf tips), its underside a softer row — one filled path
  const bough = (c, X, y, len, reach, sag, wid) => {
    const n = 9, P = u => [reach * Math.sin(u * Math.PI * 0.9), y + u * len - Math.sin(u * Math.PI) * sag * 0.25];
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, [px, py] = P(u), [qx, qy] = P(Math.min(1, u + 0.01)), [ox, oy] = P(Math.max(0, u - 0.01));
      let tx = qx - ox, ty = qy - oy; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      let nx = ty, ny = -tx; if (ny > 0) { nx = -nx; ny = -ny; } // the upper side
      pts.push({ px, py, nx, ny, w: wid * (0.2 + 0.8 * Math.sin(Math.PI * Math.min(1, 0.12 + u))) });
    }
    const U = (q, k2) => [X(q.px + q.nx * q.w * k2), q.py + q.ny * q.w * k2];
    c.beginPath();
    let [sx, sy] = U(pts[0], 1); c.moveTo(X(-6), sy); c.lineTo(sx, sy);
    for (let i = 1; i <= n; i++) { // scalloped upper edge
      const A = pts[i - 1], B = pts[i], m = { px: (A.px + B.px) / 2, py: (A.py + B.py) / 2, nx: (A.nx + B.nx) / 2, ny: (A.ny + B.ny) / 2, w: (A.w + B.w) / 2 };
      const [cx, cy] = U(m, 1.55), [ex, ey] = U(B, 1); c.quadraticCurveTo(cx, cy, ex, ey);
    }
    for (let i = n; i >= 1; i--) { // softer underside
      const A = pts[i], B = pts[i - 1], m = { px: (A.px + B.px) / 2, py: (A.py + B.py) / 2, nx: (A.nx + B.nx) / 2, ny: (A.ny + B.ny) / 2, w: (A.w + B.w) / 2 };
      const [cx, cy] = U(m, -0.85), [ex, ey] = U(B, -0.55); c.quadraticCurveTo(cx, cy, ex, ey);
    }
    c.lineTo(X(-6), U(pts[0], -0.55)[1]); c.closePath();
    c.fillStyle = NEAR; c.fill();
    c.strokeStyle = '#0a2116'; c.lineWidth = 1.5 * s; // a faint lit rim on the upper leaf tips (≤9%)
    c.beginPath(); [sx, sy] = U(pts[1], 1); c.moveTo(sx, sy);
    for (let i = 2; i <= n - 2; i++) {
      const A = pts[i - 1], B = pts[i], m = { px: (A.px + B.px) / 2, py: (A.py + B.py) / 2, nx: (A.nx + B.nx) / 2, ny: (A.ny + B.ny) / 2, w: (A.w + B.w) / 2 };
      const [cx, cy] = U(m, 1.55), [ex, ey] = U(B, 1); c.quadraticCurveTo(cx, cy, ex, ey);
    }
    c.stroke();
  };
  k.wrap(near, 71, r => {
    for (const side of [0, 1]) {
      const X = x => side ? W - x : x;
      let y = r() * 60;
      while (y < h) {
        const len = (110 + r() * 120) * s;
        bough(near, X, y, len, nw * (0.45 + r() * 0.35), len * (0.35 + r() * 0.25), (9 + r() * 6) * s);
        y += len * (0.75 + r() * 0.6);
      }
    }
  });


  // EVENTS (presentation only; still under reduce-flash with the scroll)
  k.animate = (c, t, fs) => {
    if (dusk || stage === 1) {
      // stage 1: a stone ring lights dot by dot · stage 2: a ward dome flickers over one
      const cyc = dusk ? 7 : 9, n = Math.floor(t / cyc), u = (t % cyc) / cyc;
      const R = rings.length ? rings[n % rings.length] : null;
      if (!R) return;
      for (const y of fs.place('mid', R.cy, 60)) {
        const v = fs.vis('mid', y); if (v <= 0) continue;
        const dy = y - R.cy, base = c.globalAlpha;
        if (dusk) {
          const m = R.stones.length;
          R.stones.forEach(([sx, sy], i) => {
            const on = Math.max(0, Math.min(1, (u * 1.6 - i / m) * 4)) * Math.max(0, Math.min(1, (1 - u) * 5));
            if (on <= 0) return;
            c.globalAlpha = base * v * on; c.fillStyle = mixCol(accent, '#ffffff', 0.3);
            c.beginPath(); c.arc(sx, sy + dy, 1.5 * s, 0, Math.PI * 2); c.fill();
          });
        } else {
          const fl = u < 0.6 ? (0.55 + 0.45 * Math.sin(t * 23) * Math.sin(t * 7.3)) * Math.sin(u / 0.6 * Math.PI) : 0;
          if (fl > 0) {
            c.globalAlpha = base * v * 0.3 * fl; c.strokeStyle = accent; c.lineWidth = 1;
            c.beginPath(); c.ellipse(R.cx, R.cy + dy - R.rr * 0.2, R.rr * 1.45, R.rr * 1.15, 0, Math.PI, Math.PI * 2); c.stroke();
          }
        }
        c.globalAlpha = base;
      }
    } else if (!SETTINGS.reduceFlash) {
      // stage 3: green sheet lightning low behind the hills — the sky lights,
      // the actors (drawn after) never wash; peak alpha 0.08, never red
      const cyc = 10.5, n = Math.floor(t / cyc), u = t % cyc - (2 + (n * 3.7) % 5);
      const pulse = u > 0 && u < 0.32 ? (u < 0.08 ? 1 : u < 0.14 ? 0.35 : u < 0.2 ? 0.8 : 1 - (u - 0.2) / 0.12) : 0;
      if (pulse > 0) {
        const base = c.globalAlpha;
        c.globalAlpha = base * 0.08 * pulse; c.fillStyle = '#d8f5d2';
        c.fillRect(0, 0, W, H);
        c.globalAlpha = base;
      }
    }
  };
};
// the Sovereign's eye: Velmora, the First Oracle — a hooded seated figure; one pale green dot
FLIGHTSCAPES[0].eye = { x: 0.5, y: 0.16, col: '#c6efc4' };
