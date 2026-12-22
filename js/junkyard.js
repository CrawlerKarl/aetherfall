'use strict';
// ============================================================
//  ORBIT JUNKIE — a homage to the 1993 Macintosh shooter Space Junkie.
//  AETHERFALL's rules, upgrades and menus (SKIN.base) under a black sky.
//  What the original does, read off its screenshots and a full playthrough:
//    · ONE alien species per wave, drawn tiny, with a lot of empty black
//    · waves are LINES in motion: a chain following one wide curve nose to
//      tail, a loose block that patrols, or a picture made of aliens
//    · a small ship pinned to the bottom edge, blue spark shots, round
//      violet enemy shots, a gun-temperature bar and one line of status text
//  Every sprite here is an original drawing in that style, baked in code:
//  a vector sketch is supersampled, cut to a 28px grid and snapped to the
//  Mac's 6×6×6 system palette. Nothing is copied or loaded.
//
//  Three parts: ART (bakes) · WAVES (sim, deterministic, never gameRand
//  beyond the draws noted) · SKIN (tables + draw hooks, render-only).
// ============================================================
(() => {
  const ID = 'junkyard';

  // ───────────────────────── ART ─────────────────────────
  const GRID = 28, SS = 4, FRAMES = 4;
  const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // sketch(g, frame) draws in a −14..14 space; `grid` pixels cover it
  function pixelBake(sketch, frame, grid, up) {
    const big = mk(grid * SS), g = big.getContext('2d');
    g.scale(grid * SS / GRID, grid * SS / GRID); g.translate(GRID / 2, GRID / 2);
    g.lineCap = 'round'; g.lineJoin = 'round';
    sketch(g, frame);
    const small = mk(grid), s = small.getContext('2d', { willReadFrequently: true });
    s.imageSmoothingEnabled = true; s.imageSmoothingQuality = 'high';
    s.drawImage(big, 0, 0, grid, grid);
    const im = s.getImageData(0, 0, grid, grid), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 118) { d[i + 3] = 0; continue; }
      const px = (i / 4) % grid, py = Math.floor(i / 4 / grid);
      const dith = ((px + py) & 1 ? 9 : -9); // the era's checkerboard dither
      for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, Math.round((d[i + k] + dith) / 51) * 51));
      d[i + 3] = 255;
    }
    s.putImageData(im, 0, 0);
    const out = mk(grid * up), o = out.getContext('2d');
    o.imageSmoothingEnabled = false; o.drawImage(small, 0, 0, grid * up, grid * up);
    out.complete = true; out.naturalWidth = out.width; out.naturalHeight = out.height;
    return out;
  }
  // sketch helpers — everything is a small lit solid, key light top-left
  const lit = (g, x, y, r, hi, mid, lo) => {
    const q = g.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.08, x, y, r * 1.1);
    q.addColorStop(0, hi); q.addColorStop(0.45, mid); q.addColorStop(1, lo); return q;
  };
  const oval = (g, x, y, rx, ry, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const poly = (g, pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const line = (g, col, w, ...pts) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  const both = (g, fn) => { for (const s of [-1, 1]) fn(s); };
  const swing = f => [0, 1, 0, -1][f]; // four-beat limb cycle

  // SPECIES: [name, engine type (its element shares the colour), sketch]
  const SPECIES = [
    ['SCUTTLER', 'grass', (g, f) => { const a = swing(f);
      both(g, s => {
        line(g, '#0a9a1c', 1.5, [s * 3.5, -2], [s * (5.5 + a), -7], [s * (4.6 + a * 2.4), -12]);
        oval(g, s * (4.6 + a * 2.4), -12, 1.5, 1.5, '#9dff8a');
        line(g, '#0a7a18', 1.7, [s * 5, 3], [s * (8 - a), 7], [s * (10.5 - a), 9.5]);
      });
      oval(g, 0, 1, 11, 4.8, lit(g, 0, 0, 11, '#b6ff9a', '#22c838', '#04550f'));
      oval(g, 0, -1.6, 5.5, 3.6, lit(g, 0, -2, 5.5, '#e2ffd0', '#36dd4a', '#0a8a1e'));
      both(g, s => oval(g, s * 2.2, -1.2, 1.1, 1.3, '#061a06')); }],
    ['SPOOK POD', 'ghost', (g, f) => { const a = swing(f);
      g.fillStyle = lit(g, 0, -3, 12, '#f3ccff', '#a858f0', '#4a128c');
      g.beginPath(); g.moveTo(-9, 9); g.lineTo(-9, -2); g.bezierCurveTo(-9, -14, 9, -14, 9, -2); g.lineTo(9, 9);
      for (let i = 0; i < 4; i++) { const x = 9 - i * 4.5; g.lineTo(x - 2.2, 5.5 + a * (i % 2 ? 1 : -1)); g.lineTo(x - 4.5, 9.5 - a * (i % 2 ? 1 : -1)); }
      g.closePath(); g.fill();
      poly(g, [[-7, -4.5], [7, -4.5], [5, 0.6], [-5, 0.6]], '#22063a');
      both(g, s => oval(g, s * 3 + a * 0.5, -2, 1.6, 1.6, '#ff3a6e')); }],
    ['BRAINCAP', 'grass', (g, f) => { const a = swing(f);
      for (const x of [-7, -2.6, 2.6, 7]) line(g, '#8b3cf0', 1.9, [x, 2], [x * 1.12, 6], [x * 1.05 + a * (x < 0 ? 1.4 : -1.4), 11]);
      g.fillStyle = lit(g, 0, -4, 12, '#c4ffa8', '#1fbe34', '#035010');
      g.beginPath(); g.ellipse(0, 2, 11.5, 11.5, 0, Math.PI, 0); g.closePath(); g.fill();
      oval(g, 0, 2.2, 11.5, 2.4, '#7a32dc'); oval(g, 0, 1.4, 9.5, 1.2, '#c89bff'); }],
    ['CINDERBALL', 'fire', (g, f) => { const a = swing(f);
      both(g, s => poly(g, [[s * 7, -3], [s * (12.5), -7 + a * 2], [s * 9.5, 3]], '#8c0a06'));
      oval(g, 0, 0, 9.6, 9.6, lit(g, 0, 0, 10, '#ffb08a', '#ee2216', '#5c0200'));
      both(g, s => poly(g, [[s * 1.2, -1.5], [s * 6, -4.2], [s * 5, 0.2]], '#ffee55'));
      line(g, '#4a0000', 1.4, [-3.6, 4.4], [0, 3.4 + a * 0.6], [3.6, 4.4]); }],
    ['JAWMASK', 'rock', (g, f) => { const a = swing(f);
      oval(g, 0, -2.5, 10.5, 9, lit(g, 0, -3, 10.5, '#fffbb0', '#ffc516', '#a84a00'));
      both(g, s => { poly(g, [[s * 3, 4], [s * 9.4, 1], [s * (9 + a), 10.5], [s * 5.6, 7]], '#e88a00');
        poly(g, [[s * 1.6, -2.4], [s * 7.2, -5.4], [s * 6.4, 0.6]], '#d01400'); oval(g, s * 4.6, -2.4, 1, 1, '#ffffff'); });
      poly(g, [[-3.4, 3], [3.4, 3], [2, 7.5 + a], [-2, 7.5 + a]], '#5a1c00'); }],
    ['SKIMMER', 'water', (g, f) => { const a = swing(f);
      both(g, s => { line(g, '#18a83a', 1.4, [s * 4, -1], [s * (6 + a), -6], [s * (5 + a * 2.6), -11]);
        line(g, '#18a83a', 1.5, [s * 5, 3], [s * (9 - a), 8]); });
      oval(g, 0, 1.4, 12, 4, lit(g, 0, 0, 12, '#dfe4ff', '#5a62f2', '#161a78'));
      g.fillStyle = lit(g, 0, -3, 6, '#ffffff', '#92a6ff', '#3c46c8'); g.beginPath(); g.ellipse(0, 0, 6, 5.6, 0, Math.PI, 0); g.fill();
      for (const x of [-7, -2.4, 2.4, 7]) oval(g, x, 2, 0.95, 0.95, '#ffe95a'); }],
    ['WEBBER', 'bug', (g, f) => { const a = swing(f);
      both(g, s => { for (const [y, k] of [[-4, -1], [0, 1], [4, -1]])
        line(g, '#17c231', 1.5, [s * 4, y * 0.6], [s * 9, y - 2 + a * k], [s * 11.5, y + 4 + a * k]); });
      oval(g, 0, 0, 6.8, 7.4, lit(g, 0, -1, 7, '#a8ff90', '#17a82c', '#034a0c'));
      oval(g, 0, 1.6, 4.4, 4.2, lit(g, 0, 1, 4.4, '#ffd29a', '#ff6a1e', '#8c2000'));
      both(g, s => oval(g, s * 2.2, -4.2, 1.2, 1.2, '#ffffff')); }],
    ['CLAWBACK', 'fire', (g, f) => { const a = swing(f);
      both(g, s => { line(g, '#b41208', 2, [s * 5, -2], [s * 9.6, -5], [s * (9 + a), -10.5]);
        oval(g, s * (9 + a), -10.5, 2, 2.2, '#ff6a4a');
        line(g, '#b41208', 1.8, [s * 4, 4], [s * (8 - a), 7], [s * (10 - a), 11]); line(g, '#8c0a04', 1.6, [s * 5, 2], [s * 10.5, 3 + a]); });
      poly(g, [[-5.5, -6.5], [5.5, -6.5], [7.4, 0], [4.6, 7], [-4.6, 7], [-7.4, 0]], lit(g, 0, -1, 9, '#ff9a78', '#dc1c10', '#500200'));
      line(g, '#5a0400', 1.1, [-5, -1], [5, -1]); line(g, '#5a0400', 1.1, [-4, 3], [4, 3]);
      both(g, s => oval(g, s * 2.6, -4, 1.1, 1.1, '#ffe95a')); }],
    ['TUMBLER', 'steel2', (g, f) => { const k = [1, 0.72, 0.34, 0.72][f]; g.save(); g.scale(k, 1);
      both(g, s => { poly(g, [[s * 4.6, -9], [s * 11.5, -9], [s * 11.5, 9], [s * 4.6, 9]], '#8f97a8');
        for (const y of [-6, -2, 2, 6]) line(g, '#39405a', 1, [s * 5, y], [s * 11, y]);
        line(g, '#ffffff', 1, [s * 4.8, -8.6], [s * 11.2, -8.6]); });
      poly(g, [[-4, -10.5], [4, -10.5], [4, 10.5], [-4, 10.5]], lit(g, 0, -4, 12, '#ffffff', '#c3c9d6', '#545c70'));
      oval(g, 0, 0, 2.6, 2.6, '#1ed2ff'); g.restore(); }],
    ['VISOR DRONE', 'steel2', (g, f) => { const a = swing(f);
      both(g, s => poly(g, [[s * 7, -3], [s * 12.4, -5 - a], [s * 11, 5 + a]], '#7d8492'));
      oval(g, 0, 0, 9, 9.2, lit(g, 0, -1, 9.5, '#ffffff', '#b9bfca', '#474d5c'));
      poly(g, [[-7.6, -3.6], [7.6, -3.6], [6, 0.6], [-6, 0.6]], '#a30018');
      oval(g, -3 + ((f * 2) % 7), -1.6, 1.8, 1.4, '#ff8a9c');
      for (const x of [-3, 0, 3]) line(g, '#3b4150', 1.1, [x, 4], [x, 7]); }],
    ['IMPLET', 'psychic', (g, f) => { const a = swing(f);
      both(g, s => { poly(g, [[s * 3, -6], [s * (8.5 + a * 0.6), -13], [s * 8, -4]], '#c93ae0'); });
      oval(g, 0, -1.6, 8.6, 7, lit(g, 0, -2, 8.6, '#ffb8ff', '#b124d4', '#460058'));
      both(g, s => { oval(g, s * 3.4, -2.6, 2, 2.4, '#ffffff'); oval(g, s * 3.4 + a * 0.6, -2.2, 1, 1.2, '#14001c'); });
      oval(g, 0, 6, 11.5, 2.4, lit(g, -3, 5, 11, '#fff6a8', '#ffb400', '#a04c00'));
      line(g, '#c93ae0', 1.6, [0, 8], [a * 2, 11.5]); }],
    ['RAZORFIN', 'rock', (g, f) => { const a = swing(f);
      both(g, s => { poly(g, [[s * 2, -3], [s * (11.8 - Math.abs(a)), 8.5], [s * 4, 5.5]], s < 0 ? '#eef0f6' : '#8a90a0');
        poly(g, [[s * 2, 5], [s * 5, 11.5], [s * 0.6, 8]], '#6a7082'); });
      poly(g, [[0, -12], [4.4, -1], [3, 8], [-3, 8], [-4.4, -1]], lit(g, -1, -4, 10, '#ffffff', '#d0bcd0', '#6c5470'));
      oval(g, 0, -1.4, 2.2, 3.6, '#e03aa0'); }],
    ['HELLHOUND', 'fire', (g, f) => { const a = swing(f);
      both(g, s => { poly(g, [[s * 3, -6], [s * (11 + a * 0.5), -12], [s * 8.6, -2]], '#ff5a2a'); });
      poly(g, [[-9, -5], [9, -5], [10.6, 1], [6, 8.5], [-6, 8.5], [-10.6, 1]], lit(g, 0, -2, 11, '#ff8a6a', '#c20f10', '#460004'));
      both(g, s => poly(g, [[s * 1.6, -0.4], [s * 7.6, -3.6], [s * 6.6, 1]], '#58e4ff'));
      for (const x of [-4, -1.4, 1.4, 4]) poly(g, [[x - 1.2, 4], [x + 1.2, 4], [x, 7.4 + a * 0.6]], '#ffffff'); }],
    ['GLOWBELL', 'water', (g, f) => { const a = swing(f);
      for (const x of [-6, -2, 2, 6]) line(g, '#34e2f4', 1.3, [x, 1], [x + a * 1.5, 6], [x - a * 1.5, 12]);
      g.fillStyle = lit(g, 0, -4, 11, '#f2ffff', '#22aef0', '#04347c');
      g.beginPath(); g.ellipse(0, 1.5, 9.4 + a * 0.7, 11.5, 0, Math.PI, 0); g.quadraticCurveTo(0, 5.5, -9.4 - a * 0.7, 1.5); g.fill();
      oval(g, 0, -3.4, 3, 2.8, '#fff79a'); }],
    ['PYREMOTH', 'fighting', (g, f) => { const a = [0, 1.4, 3.4, 1.4][f];
      both(g, s => { poly(g, [[s * 1.6, -4], [s * (12.4 - a), -10 + a], [s * (12 - a), 0], [s * 2, 2]], '#ff7a14');
        poly(g, [[s * 1.6, 1], [s * (10 - a), 3], [s * (7 - a * 0.5), 10], [s * 1.6, 6]], '#c23200'); oval(g, s * (8 - a * 0.7), -4 + a * 0.5, 1.9, 1.9, '#ffee77');
        line(g, '#ffd08a', 1, [s * 1, -7], [s * 4, -12]); });
      oval(g, 0, 0, 2.8, 8.4, lit(g, 0, -2, 6, '#fff0c8', '#a84408', '#3c1000')); }],
    ['PEEPER', 'ice', (g, f) => { const a = swing(f);
      both(g, s => { line(g, '#2a5cff', 1.7, [s * 6, 5], [s * (9 + a), 11]); line(g, '#2a5cff', 1.7, [s * 2.4, 7], [s * (3.4 - a), 12.4]); });
      oval(g, 0, -1.4, 10, 9.4, lit(g, 0, -2, 10, '#ffffff', '#dce8ff', '#5a78c4'));
      oval(g, a * 2, -0.6, 5, 5, lit(g, a * 2, -1, 5, '#8af0ff', '#1450f0', '#04145c')); oval(g, a * 2, -0.6, 2.1, 2.4, '#000014');
      oval(g, a * 2 - 1.8, -2.6, 1.2, 1.2, '#ffffff'); }],
    ['SHARDLING', 'ice', (g, f) => { const k = [1, 0.8, 0.5, 0.8][f]; g.save(); g.scale(k, 1);
      poly(g, [[0, -13], [8.6, -2], [0, 13], [-8.6, -2]], '#1878dc');
      poly(g, [[0, -13], [0, 13], [-8.6, -2]], '#8ae6ff'); poly(g, [[0, -13], [3.6, -2], [0, 13], [-3.6, -2]], '#dcffff');
      g.restore(); both(g, s => oval(g, s * 11, a4(f) * 5, 1.6, 1.6, '#ffffff')); }],
    ['GOLDBACK', 'ground', (g, f) => { const a = swing(f);
      both(g, s => { for (const [y, k] of [[-3, 1], [1.6, -1], [6, 1]]) line(g, '#8a5a10', 1.6, [s * 6, y], [s * 11.5, y + 2 * k * a]);
        line(g, '#d89c20', 1.6, [s * 2, -8], [s * (4.4 + a * 0.6), -12.6]); });
      oval(g, 0, 1.4, 8.6, 9.6, lit(g, 0, -1, 10, '#fffcc0', '#e2a41c', '#5a3000'));
      line(g, '#5a3000', 1.2, [0, -5], [0, 11]); oval(g, 0, -7, 4.8, 3.2, lit(g, 0, -8, 5, '#ffe08a', '#a4680e', '#3c1e00'));
      both(g, s => oval(g, s * 2.2, -7.4, 1, 1, '#ff2020')); }],
  ];
  function a4(f) { return [0, 1, 0, -1][f]; }
  for (const s of SPECIES) if (s[1] === 'steel2') s[1] = 'normal'; // silver = the STONE family

  // THE SHIP: a stubby silver capsule on blue fins, engine always burning.
  // Forms II and III add fins and guns; the fins take the class colour.
  const mixHex = (hex, k) => { const n = parseInt(hex.slice(1), 16), t = k < 0 ? 0 : 255, a = Math.abs(k);
    return '#' + [16, 8, 0].map(b => Math.round(((n >> b) & 255) * (1 - a) + t * a).toString(16).padStart(2, '0')).join(''); };
  const shipSketch = (form, fin) => (g, f) => {
    both(g, s => {
      if (form >= 1) poly(g, [[s * 5, 1], [s * 13, 7], [s * 12.4, 11], [s * 5, 8]], mixHex(fin, -0.35));
      poly(g, [[s * 3.5, -1], [s * 10.6, 4], [s * 10.6, 10.5], [s * 7, 11.5], [s * 3.5, 8]], s < 0 ? mixHex(fin, 0.25) : fin);
      line(g, mixHex(fin, 0.65), 0.9, [s * 4.5, 0.5], [s * 10, 4.6]);
      if (form >= 2) { line(g, '#f2f4fa', 1.9, [s * 8.4, 3], [s * 8.4, -6]); oval(g, s * 8.4, -6.4, 1.2, 1.2, '#7ae8ff'); }
    });
    g.fillStyle = lit(g, -1, -3, 11, '#ffffff', '#c2c6d2', '#4e5466');
    g.beginPath(); g.moveTo(-5, 9.5); g.lineTo(-5.4, -2); g.bezierCurveTo(-5, -10, -2, -13, 0, -13.4);
    g.bezierCurveTo(2, -13, 5, -10, 5.4, -2); g.lineTo(5, 9.5); g.closePath(); g.fill();
    oval(g, 0, -4, 2.9, 4, '#16181f'); oval(g, -0.9, -5.4, 1, 1.6, '#8fb8ff');
    line(g, '#5c6274', 1, [-4.6, 5.4], [4.6, 5.4]);
  };

  // bosses are the same creatures at three times the pixels, plated & crowned
  const bossSketch = (sp, rank) => (g, f) => {
    const sk = SPECIES[sp][2];
    g.save(); g.scale(0.86, 0.86); g.translate(0, 1.4); sk(g, f); g.restore();
    if (rank >= 1) for (let i = -2; i <= 2; i++) {
      const x = i * 2.7, y = -9.6 + Math.abs(i) * 0.8;
      poly(g, [[x - 1.1, y], [x, y - (i ? 2.6 : 4)], [x + 1.1, y]], rank === 2 ? '#7af0ff' : '#ffd21e');
    }
    if (rank >= 1) both(g, s => { line(g, '#c8ccd8', 0.8, [s * 11, -3], [s * 13, 3], [s * 11, 9]); oval(g, s * 13, 3, 1.2, 1.2, '#ff3a3a'); });
  };

  const baked = new Map();
  const memo = (key, make) => { let v = baked.get(key); if (!v) baked.set(key, v = make()); return v; };
  const alienFrame = (sp, f) => memo('a' + sp + '_' + f, () => pixelBake(SPECIES[sp][2], f, GRID, 6));
  const whiteOf = (sp, f) => memo('w' + sp + '_' + f, () => {
    const s = alienFrame(sp, f), c = mk(s.width), g = c.getContext('2d');
    g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.width); return c; });
  const FIN = {}; // class key → fin colour, filled once TYPE_COLORS is final
  const shipFrame = (form, fin) => memo('s' + form + fin, () => pixelBake(shipSketch(form, fin), 0, 30, 6));
  const bossFrame = (sp, rank, f) => memo('b' + sp + '_' + rank + '_' + f, () => pixelBake(bossSketch(sp, rank), f, rank ? 60 : 44, 5));

  // unit id → species. Realm units walk the species list so every codex
  // entry is a real alien; realm r's ordinary stages fly 2r and 2r+1.
  const spOf = id => id < 100 ? 0 : (((Math.floor(id / 100) - 1) * 2) + Math.floor(Math.max(0, (id % 100) - 1) / 3)) % SPECIES.length;
  function bossOf(id) { // [species, rank] for sentinel / sovereign / mythic ids
    if (id < 100) return null;
    const r = Math.floor(id / 100) - 1, u = id % 100;
    if (u === 80) return [(r * 2 + 1) % 18, 1];
    if (u === 81) return [(r * 2 + 7) % 18, 2];
    if (u >= 90) return [(r * 2 + (u - 90) * 5) % 18, 0];
    return null;
  }
  function spriteFor(id, f = 0) {
    if (id >= 10 && id < 64) return shipFrame((id - 10) % 3, FIN[STARTER_KEYS[Math.floor((id - 10) / 3)]] || '#3a50ff');
    const b = bossOf(id) || (id === 181 ? [15, 2] : null);
    return b ? bossFrame(b[0], b[1], f) : alienFrame(spOf(Math.max(100, id)), f);
  }

  // shots, blasts, pickups
  const spark = f => memo('spark' + f, () => pixelBake(g => {
    const w = f ? 3.4 : 9, h = f ? 9 : 3.4;
    poly(g, [[0, -h - 2], [w + 2, 0], [0, h + 2], [-w - 2, 0]], '#1e3cff'); poly(g, [[0, -h + 1], [w - 1, 0], [0, h - 1], [-w + 1, 0]], '#8ab8ff');
    oval(g, 0, 0, 3, 3, '#ffffff'); }, 0, 14, 4));
  const orb = big => memo('orb' + big, () => pixelBake(g => {
    oval(g, 0, 0, 12.5, 12.5, lit(g, 0, 0, 12.5, '#ffd6ff', big ? '#ff2a6a' : '#d424d8', big ? '#5c0018' : '#4c0050')); oval(g, -4, -5, 3, 2.4, '#ffffff'); },
    0, big ? 24 : 14, 4));
  const BOOM = 7;
  const boom = f => memo('boom' + f, () => pixelBake(g => {
    const u = (f + 1) / BOOM; let seed = 77 + f * 13;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    if (u < 0.62) { const r = 5 + u * 13; oval(g, 0, 0, r, r, lit(g, 0, 0, r, '#ffffff', '#ffd21e', '#ff4a00')); }
    for (let i = 0; i < 46; i++) { const a = rnd() * 7, r = (2 + rnd() * 11) * (0.45 + u * 0.7), s = 1.9 * (1.15 - u);
      oval(g, Math.cos(a) * r, Math.sin(a) * r, s, s, ['#fff3a0', '#ffb01e', '#ff5a00', '#c41400'][Math.floor(rnd() * 2 + u * 2.2)] || '#c41400'); }
  }, 0, 26, 4));

  // the status font: a chunky 5×5 bitmap face
  const FONT = { A: '0E 11 1F 11 11', B: '1E 11 1E 11 1E', C: '0F 10 10 10 0F', D: '1E 11 11 11 1E', E: '1F 10 1E 10 1F', F: '1F 10 1E 10 10',
    G: '0F 10 13 11 0F', H: '11 11 1F 11 11', I: '0E 04 04 04 0E', J: '07 02 02 12 0C', K: '11 12 1C 12 11', L: '10 10 10 10 1F', M: '1B 15 15 11 11',
    N: '19 15 15 13 11', O: '0E 11 11 11 0E', P: '1E 11 1E 10 10', Q: '0E 11 15 12 0D', R: '1E 11 1E 12 11', S: '0F 10 0E 01 1E', T: '1F 04 04 04 04',
    U: '11 11 11 11 0E', V: '11 11 11 0A 04', W: '11 11 15 15 0A', X: '11 0A 04 0A 11', Y: '11 0A 04 04 04', Z: '1F 02 04 08 1F',
    0: '0E 13 15 19 0E', 1: '0C 04 04 04 0E', 2: '1E 01 0E 10 1F', 3: '1E 01 0E 01 1E', 4: '12 12 1F 02 02', 5: '1F 10 1E 01 1E', 6: '0E 10 1E 11 0E',
    7: '1F 01 02 04 04', 8: '0E 11 0E 11 0E', 9: '0E 11 0F 01 0E', '>': '08 0C 0E 0C 08', '<': '02 06 0E 06 02', '/': '01 02 04 08 10', '-': '00 00 0E 00 00' };
  const textCache = new Map();
  function pixText(str, col) {
    const key = col + str; let c = textCache.get(key); if (c) return c;
    if (textCache.size > 240) textCache.clear(); // the score writes a new string per change
    c = mk(Math.max(1, str.length * 6 - 1), 5); const g = c.getContext('2d'); g.fillStyle = col;
    [...str].forEach((ch, i) => (FONT[ch] || '0 0 0 0 0').split(' ').forEach((h, y) => { const v = parseInt(h, 16);
      for (let x = 0; x < 5; x++) if (v & (16 >> x)) g.fillRect(i * 6 + x, y, 1, 1); }));
    textCache.set(key, c); return c;
  }
  function say(str, x, y, px, col, align = 0) { // align: 0 left · 0.5 centre · 1 right
    const c = pixText(str, col), w = c.width * px;
    ctx.imageSmoothingEnabled = false; ctx.drawImage(c, Math.round(x - w * align), Math.round(y), w, 5 * px); ctx.imageSmoothingEnabled = true;
    return w;
  }

  // ───────────────────────── WAVES (sim) ─────────────────────────
  // A CURVE is one closed line in a −1..1 box, resampled to even steps, so
  // riders keep their distance and their speed all the way round. Where a
  // curve crosses itself the chain threads through its own gaps.
  const TAU = Math.PI * 2;
  const pline = pts => u => { const n = pts.length, q = u * n, i = Math.floor(q) % n, k = q - Math.floor(q), a = pts[i], b = pts[(i + 1) % n];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  const CURVES = {
    zigzag: pline([[-1, -0.5], [1, -1], [1, -0.55], [-1, 0], [-1, 0.45], [1, 0], [1, 0.5], [-1, 1], [-1, 0.75]]),
    ellipse: u => [Math.cos(u * TAU), Math.sin(u * TAU)],
    eight: u => [Math.sin(u * TAU), Math.sin(u * TAU * 2) * 0.95],
    tall8: u => [Math.sin(u * TAU * 2) * 0.95, Math.cos(u * TAU)],
    snake: u => { const k = u < 0.5 ? u * 4 - 1 : 3 - u * 4; return [k, Math.sin(k * 5.2) * 0.56 + (u < 0.5 ? -0.42 : 0.42)]; },
    heart: u => { const a = u * TAU, s = Math.sin(a); return [s * s * s, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15]; },
    horseshoe: u => { const k = u < 0.5 ? u * 2 : 2 - u * 2, a = Math.PI * (0.92 - k * 1.84) + Math.PI / 2, r = u < 0.5 ? 1 : 0.62; return [Math.cos(a) * r, Math.sin(a) * r]; },
    pretzel: u => { const a = u * TAU; return [(Math.sin(a) + 2 * Math.sin(2 * a)) / 2.8, (Math.cos(a) - 2 * Math.cos(2 * a)) / 3]; },
    star: pline([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const r = i % 2 ? 0.52 : 1; return [Math.sin(i * TAU / 10) * r, -Math.cos(i * TAU / 10) * r]; })),
    bowtie: pline([[-1, -0.9], [1, 0.9], [1, -0.9], [-1, 0.9]]),
    diamond: pline([[0, -1], [1, 0], [0, 1], [-1, 0]]),
    clover: u => { const a = u * TAU, r = 0.62 + 0.38 * Math.cos(a * 4); return [Math.cos(a) * r, Math.sin(a) * r]; },
  };
  function track(fn, cx, cy, rx, ry) {
    const N = 480, raw = []; for (let i = 0; i <= N; i++) { const p = fn((i % N) / N); raw.push([cx + p[0] * rx, cy + p[1] * ry]); }
    const len = [0]; for (let i = 1; i <= N; i++) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const L = len[N], M = 256, xs = [], ys = [];
    for (let i = 0, j = 0; i < M; i++) { const d = L * i / M; while (len[j + 1] < d) j++;
      const k = (d - len[j]) / Math.max(1e-6, len[j + 1] - len[j]); xs.push(raw[j][0] + (raw[j + 1][0] - raw[j][0]) * k); ys.push(raw[j][1] + (raw[j + 1][1] - raw[j][1]) * k); }
    return { L, xs, ys };
  }
  const along = (T, d) => { const q = (((d / T.L) % 1) + 1) % 1 * 256, i = Math.floor(q) & 255, j = (i + 1) & 255, k = q - Math.floor(q);
    return { x: T.xs[i] + (T.xs[j] - T.xs[i]) * k, y: T.ys[i] + (T.ys[j] - T.ys[i]) * k }; };

  // How many riders a line holds, and how far apart. A line that crosses
  // itself is a level crossing: with the wrong gap two riders meet there. So
  // the gap is chosen (1.7 to 2.8 bodies) to thread every crossing, and
  // riders are left out only when no gap can.
  function seatChain(T, want, D) {
    const near = []; // closest two riders `k/256` of the line apart ever come
    for (let k = 0; k <= 128; k++) { let m = 1e9;
      for (let i = 0; i < 256; i++) { const j = (i + k) & 255; m = Math.min(m, Math.hypot(T.xs[i] - T.xs[j], T.ys[i] - T.ys[j])); }
      near.push(m); }
    const apart = d => { const q = (d / T.L) % 1 * 256, k = q > 128 ? 256 - q : q, i = Math.floor(k); return near[i] + ((near[i + 1] ?? near[i]) - near[i]) * (k - i); };
    let best = [1, D * 2, 0];
    for (let n = want; n > 1; n--) {
      const hi = Math.min(D * 2.8, T.L / n);
      for (let s = 0; s <= 30; s++) {
        const gap = hi - (hi - D * 1.7) * s / 30; if (gap < D * 1.6) break;
        let m = 1e9; for (let k = 1; k < n && m > best[2]; k++) m = Math.min(m, apart(k * gap));
        if (m > best[2]) best = [n, gap, m];
      }
      if (best[2] >= D * 1.08) break;
    }
    return best;
  }

  // PICTURES the aliens stand in (one letter = one rider)
  const PICTURES = {
    grin: ['..###..', '.#...#.', '#.#.#.#', '#.....#', '#.#.#.#', '.#.#.#.', '..###..'],
    delta: ['#######', '.#...#.', '..#.#..', '...#...'],
    saucer: ['..###..', '.#...#.', '#######', '.#.#.#.'],
    anchor: ['...#...', '..#.#..', '...#...', '#..#..#', '.#.#.#.', '..###..'],
    skull: ['.#####.', '#.....#', '#.#.#.#', '#..#..#', '.#####.', '..#.#..'],
    arrows: ['#..#..#', '.#.#.#.', '..###..', '#..#..#', '.#.#.#.'],
  };
  // stage → its species' formations, one per flight, in order
  const FLIGHTS = [
    ['zigzag', 'eight'], ['rings', 'ellipse'],
    ['block', 'snake'], ['ellipse', 'heart'],
    ['bricks', 'bowtie'], ['eight', 'rings'],
    ['grin', 'pretzel', 'block', 'eight'], ['tall8', 'horseshoe', 'ellipse', 'snake'],
    ['wings', 'diamond', 'rings', 'bricks'], ['delta', 'eight', 'snake', 'bowtie'],
    ['clover', 'block', 'pretzel', 'heart', 'saucer', 'wings'], ['ellipse', 'wings', 'star', 'tall8', 'rings', 'anchor'],
    ['skull', 'bowtie', 'tall8', 'snake'], ['rings', 'pretzel', 'anchor', 'eight'],
    ['snake', 'heart', 'star', 'bricks', 'clover', 'wings', 'eight', 'ellipse'], ['saucer', 'tall8', 'wings', 'diamond', 'rings', 'pretzel', 'block', 'horseshoe'],
    ['diamond', 'star', 'arrows', 'eight', 'clover', 'rings', 'bricks', 'heart'], ['grin', 'pretzel', 'wings', 'skull', 'snake', 'star', 'tall8', 'arrows'],
  ];
  const stageSlot = lvl => (regionIdx(lvl) * 2 + Math.min(1, stageIdx(lvl))) % FLIGHTS.length;
  const alienSize = () => W < 560 ? Math.max(25, Math.min(31, W * 0.07)) : Math.min(38, Math.max(30, Math.min(W * 0.034, H * 0.047)));
  function airspace() {
    const D = alienSize(), wide = Math.min(W - 28, H * 1.25);
    return { D, x0: (W - wide) / 2 + D / 2, x1: (W + wide) / 2 - D / 2, y0: SAFE_T + Math.max(112, H * 0.13) + D / 2, y1: H * (W < 560 ? 0.52 : 0.58) };
  }
  // → [{ path | slot…, off }] for one flight. Spacing is a floor, not a hope:
  // a chain seats what its line holds at 1.7 bodies apart, and no more.
  function formation(kind, want, lvl) {
    const A = airspace(), D = A.D, cx = (A.x0 + A.x1) / 2, cy = (A.y0 + A.y1) / 2, rx = (A.x1 - A.x0) / 2, ry = (A.y1 - A.y0) / 2;
    const v = Math.min(W, 820) * (0.27 + Math.min(0.13, regionIdx(lvl) * 0.016)), out = [];
    const chain = (T, n, dir) => {
      const [seats, gap] = seatChain(T, n, D);
      n = seats;
      for (let i = 0; i < n; i++) out.push({ m: 'path', T, off: -i * gap, v: v * dir }); };
    if (kind === 'rings') {
      const r = Math.min((rx - D * 0.75) / 2, ry * 0.8);
      for (const s of [-1, 1]) chain(track(CURVES.ellipse, cx + s * Math.min(rx - r, r + D * 1.6), cy, r, r), Math.ceil(want / 2), s);
    } else if (kind === 'wings') {
      const n = Math.min(Math.floor(want / 2), Math.floor((A.y1 - A.y0) / (D * 1.4)) + 1), sp = Math.min(D * 1.75, (A.y1 - A.y0) / (n - 1));
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) out.push({ m: 'wings', s, i, cx, y0: A.y0, sp, rx, n });
    } else if (kind === 'block' || kind === 'bricks' || PICTURES[kind]) {
      const pic = PICTURES[kind], cells = [];
      const cols = pic ? pic[0].length : Math.max(4, Math.min(7, Math.floor((A.x1 - A.x0) * 0.72 / (D * 1.7)))), rows = pic ? pic.length : Math.ceil(want / cols);
      const gx = Math.min(D * (pic ? 1.55 : 1.8), (A.x1 - A.x0) * 0.8 / Math.max(1, cols - 1)), gy = Math.min(D * 1.55, (A.y1 - A.y0) * 0.82 / Math.max(1, rows - 1));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        if (pic ? pic[r][c] !== '#' : cells.length >= want) continue;
        cells.push([(c - (cols - 1) / 2) * gx + (kind === 'bricks' && r % 2 ? gx / 2 : 0), r * gy]);
      }
      const half = (cols - 1) / 2 * gx + (kind === 'bricks' ? gx / 2 : 0), room = Math.max(0, rx - half), drop = Math.max(0, A.y1 - A.y0 - (rows - 1) * gy);
      for (const [x, y] of cells) out.push({ m: 'march', gx: x, gy: y, cx, y0: A.y0, room, drop, v: v * 0.55 });
    } else {
      const sq = kind === 'star' || kind === 'heart' || kind === 'clover' ? Math.min(rx, ry * 1.12) : rx;
      chain(track(CURVES[kind] || CURVES.eight, cx, cy, sq, kind === 'horseshoe' ? ry * 0.95 : ry), want, 1);
    }
    return out;
  }
  // where a rider is, t seconds into its flight — a pure function
  function place(q, t) {
    if (q.m === 'path') return along(q.T, q.off + t * q.v);
    if (q.m === 'wings') { // two lines hinged at the bottom, opening and closing
      const open = 0.5 + 0.5 * Math.sin(t * 0.9 - 0.6), in0 = q.sp * 0.55;
      const slope = Math.min((q.rx * 0.97 - in0) / (q.n - 1), q.sp * 1.5) * (0.42 + 0.58 * open);
      return { x: q.cx + q.s * (in0 + q.i * slope), y: q.y0 + (q.n - 1 - q.i) * q.sp + Math.sin(t * 0.9) * 10 };
    }
    // march: edge to edge at one speed, stepping down (and back up) at the turns
    const span = Math.max(1, q.room * 2), d = t * q.v + q.room, leg = Math.floor(d / span), k = d / span - leg;
    const x = (leg % 2 ? 1 - k : k) * span - q.room, step = Math.min(18, q.drop / 4), tri = i => { const m = i % 8; return m <= 4 ? m : 8 - m; };
    const ease = Math.min(1, k * span / 26), y = (tri(leg + 7) + (tri(leg + 8) - tri(leg + 7)) * ease) * step;
    return { x: q.cx + (q.room > 1 ? x : 0) + q.gx, y: q.y0 + q.gy + y };
  }
  // where a whole flight stands, `t` seconds in (the suite checks spacing with it)
  const formationAt = (lvl, n, t) => { const f = FLIGHTS[stageSlot(lvl)]; return n < f.length ? { size: alienSize(), kind: f[n], at: formation(f[n], crew(lvl), lvl).map(q => place(q, t)) } : null; };
  const ENTER = 1.15;
  function flightPath(F) {
    const t = (G.encounter ? G.encounter.t : 0) - F.t0, p = place(F.q, Math.max(0, t)), u = (t - F.wait) / ENTER;
    if (u >= 1) return p;
    if (u <= 0) return { x: F.ex, y: F.ey };
    const k = 1 - Math.pow(1 - u, 2.4);
    return { x: F.ex + (p.x - F.ex) * k, y: F.ey + (p.y - F.ey) * k };
  }
  function launch(kind, sp, want, hp, lvl, extra) {
    const D = alienSize(), riders = formation(kind, want, lvl), t0 = G.encounter.t, mine = typeof attackElement === 'function' ? attackElement() : null;
    // a wave is ONE element: when it would shrug the pilot's shots off, the
    // whole stage would be a slog, so that wave counts as the pilot's own
    let type = SPECIES[sp][1]; if (mine && typeResists(mine, type)) type = mine;
    riders.forEach((q, i) => {
      const left = q.s ? q.s < 0 : q.m === 'path' ? q.v > 0 : i % 2 === 0; // a chain streams in from one side
      const ex = left ? -60 : W + 60, ey = airspace().y0 + (i % 5) * 16;
      G.bricks.push({ bx: ex, by: ey, hx: ex, hy: ey, row: 0, col: i, w: D, h: D * 0.94, hp, maxHp: hp, elite: 0,
        poke: { id: (regionIdx(lvl) + 1) * 100 + 1 + Math.min(1, stageIdx(lvl)) * 3, t: type, n: SPECIES[sp][0] },
        flash: 0, wobble: i * 0.35, sp, ...extra,
        flight: { kind: 'skin', state: 2, free: true, q, t0, wait: 0.15 + i * 0.07, ex, ey, launch: 0, phase: i / riders.length, spd: 0, dir: 1,
          cx: W / 2, cy: H * 0.3, rx: W * 0.3, ry: H * 0.15, n: riders.length } });
    });
    return riders.length;
  }
  const crew = lvl => Math.min(26, (W < 560 ? 18 : 20) + regionIdx(lvl)); // riders per line
  const hull = (lvl, p) => Math.max(1, Math.round((0.9 + Math.floor((lvl - 1) / STAGES) * 0.5) * p.brickHp));
  function buildWave(lvl, p) {
    G.encounter = { family: 'junkyard', act: actIdx(lvl) + 1, actBeat: 'establish', t: 0, squads: [], attackSq: -1, flightN: 0 };
    launch(FLIGHTS[stageSlot(lvl)][0], stageSlot(lvl), crew(lvl), hull(lvl, p), lvl, {});
    G.reinfBonus = 0;
  }
  function spawnFlight(roundRider) {
    const lvl = G.level, plan = FLIGHTS[stageSlot(lvl)];
    if (!G.encounter) G.encounter = { squads: [], attackSq: -1, t: 0, flightN: 0 };
    const n = G.encounter.flightN = (G.encounter.flightN || 0) + 1;
    launch(plan[n % plan.length], stageSlot(lvl), crew(lvl) - (lvl <= 3 ? 3 : 0), hull(lvl, preset()), lvl, { reinf: true, rnd: roundRider ? 1 : 0 });
    G.fx = G.fy = 0; SFX.roar();
  }

  // ───────────────────────── DRAW HOOKS (render-only) ─────────────────────────
  const still = () => SETTINGS.reduceFlash;
  const stars = []; { let s = 4242; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 64; i++) stars.push([r(), r(), r(), ['#ffffff', '#9aa0c8', '#5a8a6a', '#8a6a5a'][Math.floor(r() * 4)]]); }
  function backdrop() {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const t = still() ? 0 : G.time;
    for (const [x, y, z, c] of stars) {
      ctx.globalAlpha = 0.35 + z * 0.6; ctx.fillStyle = c;
      const s = z > 0.8 ? 2 : 1.2; ctx.fillRect(x * W, (y * H + t * (4 + z * 22)) % H, s, s);
    }
    ctx.globalAlpha = 1; return true;
  }
  const blasts = [], seen = new Map();
  function flyer(br, x, y) {
    if (br.sp == null) return false;
    const f = Math.floor((G.time * 7 + br.col * 0.6)) & 3, s = br.w * 1.12;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(alienFrame(br.sp, f), x - s / 2, y - s / 2, s, s);
    if (br.flash > 0.3) { ctx.globalAlpha = Math.min(0.95, br.flash); ctx.drawImage(whiteOf(br.sp, f), x - s / 2, y - s / 2, s, s); ctx.globalAlpha = 1; }
    ctx.imageSmoothingEnabled = true;
    if (br.maxHp > 1 && br.hp < br.maxHp) { // damage: a four-pixel green/red bar, like the gun gauge
      const w = br.w * 0.7, k = Math.max(0, br.hp / br.maxHp);
      ctx.fillStyle = '#e01000'; ctx.fillRect(x - w / 2, y + s * 0.52, w, 2); ctx.fillStyle = '#18e018'; ctx.fillRect(x - w / 2, y + s * 0.52, w * k, 2);
    }
    let rec = seen.get(br); if (!rec) seen.set(br, rec = { x, y }); rec.x = x; rec.y = y;
    return true;
  }
  function drawBlasts() {
    const now = performance.now();
    for (const [br, p] of seen) if (br.dead) { seen.delete(br); if (blasts.length < 40) blasts.push({ x: p.x, y: p.y, s: br.w * 1.5, t0: now }); }
      else if (seen.size > 80 && !G.bricks.includes(br)) seen.delete(br);
    for (let i = blasts.length - 1; i >= 0; i--) {
      const b = blasts[i], f = Math.floor((now - b.t0) / 48);
      if (f >= BOOM) { blasts.splice(i, 1); continue; }
      ctx.drawImage(boom(f), b.x - b.s / 2, b.y - b.s / 2, b.s, b.s);
    }
  }
  function pilot(x, y, s, o) {
    const k = SETTINGS.starter, form = Math.max(0, Math.min(2, (G.starterLvl || 1) - 1)), img = shipFrame(form, FIN[k] || '#3a50ff');
    const z = o.preview ? s * 1.2 : s * 0.6;
    const fl = still() ? 0.8 : 0.65 + 0.35 * Math.abs(Math.sin(G.time * 31));
    ctx.save(); ctx.translate(Math.round(x), Math.round(y));
    for (const [w, h, c] of [[0.24, 0.34, '#d42a00'], [0.17, 0.25, '#ff9a00'], [0.09, 0.15, '#fff6a0']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-z * w / 2, z * 0.33); ctx.lineTo(z * w / 2, z * 0.33); ctx.lineTo(0, z * (0.33 + h * fl)); ctx.fill();
    }
    if (o.mega) { ctx.strokeStyle = '#ffee44'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, z * 0.68, 0, 7); ctx.stroke(); }
    ctx.imageSmoothingEnabled = false; ctx.drawImage(img, -z / 2, -z / 2, z, z); ctx.imageSmoothingEnabled = true;
    ctx.restore(); return true;
  }
  function bolt(L) {
    if (L.pel || (!L.basic && !L.charged && !L.shape)) return false;
    const s = L.charged ? Math.max(34, (L.r || 20) * 2.1) : L.heavy ? 19 : 14, f = Math.floor(G.time * 16 + L.x) & 1;
    if (L.charged) for (let i = 3; i > 0; i--) { ctx.globalAlpha = 0.5 - i * 0.12; ctx.drawImage(spark(1), L.x - s * 0.4, L.y - s * 0.4 + i * s * 0.42, s * 0.8, s * 0.8); }
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false; ctx.drawImage(spark(L.charged ? 1 : f), L.x - s / 2, L.y - s / 2, s, s); ctx.imageSmoothingEnabled = true;
    return true;
  }
  // the returning blade, in pixels
  const glaive = col => memo('glaive' + col, () => pixelBake(g => {
    g.fillStyle = lit(g, 0, -4, 13, '#ffffff', col, mixHex(col, -0.6)); g.beginPath(); g.arc(0, 0, 12, 0.5, 5.2); g.quadraticCurveTo(-5, -1, 10.5, 5.7); g.fill();
  }, 0, 20, 2));
  const blade = col => memo('blade' + col, () => pixelBake(g => {
    poly(g, [[0, -17], [9, -5], [5, 14], [2, 3], [-6, 1], [-2, -7]], lit(g, 0, -4, 16, '#ffffff', '#b8c4e8', '#5a6494')); poly(g, [[0, -17], [9, -5], [5, 14], [5, -3]], col);
  }, 0, 20, 3));
  function enemyShot(s, kind, col, r) {
    if (s.orbit || s.feather) return false; // boss gadgets keep their own tells
    const d = Math.max(11, r * 1.15); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(orb(s.heavy || r > 16 ? 1 : 0), s.x - d / 2, s.y - d / 2, d, d); ctx.imageSmoothingEnabled = true; return true;
  }
  const VIOLET = '#c43cff', GREEN = '#22e62a', GOLD = '#ffee22';
  // the status strip: SCORE · WAVE · LIVES, the rule, and GUN TEMPERATURE
  function hud(BL) {
    const px = W < 560 ? 2 : 3, x0 = BL.scoreX, x1 = BL.right, y1 = W < 560 ? 12 : 14, y2 = y1 + 8 * px;
    ctx.fillStyle = '#000'; ctx.fillRect(0, -SAFE_T, W, SAFE_T + HUD_BAR_H); ctx.fillStyle = '#a81ee0'; ctx.fillRect(0, HUD_BAR_H - 2, W, 2);
    const pair = (label, val, x, align) => { const lw = (label.length * 6 + 3) * px, w = lw + (val.length * 6 - 1) * px, l = x - w * align;
      say(label, l, y1, px, VIOLET); say(val, l + lw, y1, px, GREEN); };
    pair('SCORE', String(Math.floor(G.scoreShown)), x0, 0);
    const wide = (label, val) => (label.length * 6 + 2 + val.length * 6) * px, score = String(Math.floor(G.scoreShown)), lives = String(Math.max(0, G.lives));
    pair('WAVE', String(G.level), (x0 + wide('SCORE', score) + x1 - wide('LIVES', lives)) / 2, 0.5);
    pair('LIVES', lives, x1, 1);
    const hot = G.overheat > 0, lab = W < 400 ? 'GUN TEMP' : 'GUN TEMPERATURE', gx = x0 + say(lab, x0, y2, px, VIOLET) + 4 * px;
    if (hot) say('OVERHEATED', gx, y2, px, Math.floor(G.time * 5) % 2 || still() ? GOLD : '#ff7a00');
    else { const w = x1 - gx, k = Math.min(1, G.heat); ctx.fillStyle = GREEN; ctx.fillRect(gx, y2, w, 5 * px - 2); ctx.fillStyle = '#ff1c10'; ctx.fillRect(gx, y2, w * k, 5 * px - 2); }
    return true;
  }
  function overlay() { // over the world, under the menus
    drawBlasts();
    const E = G.encounter;
    if (hudLive() && E && E.family === 'junkyard' && E.t < 1.9 && !G.announce) {
      const px = W < 560 ? 2 : 3; say('PREPARE FOR WAVE ' + G.level, W / 2, H * 0.36, px, GOLD, 0.5);
    }
  }

  // the edition's card in the skin chooser. Runs under ANY skin: never reads SKIN.
  function cover(R, t, barH) {
    const h = R.h - barH, T = still() ? 0 : t, cx = R.x + R.w / 2;
    const a = Math.max(20, Math.min(h * 0.24, R.w * 0.11, 46)), sh = Math.max(30, Math.min(h * 0.32, 66));
    ctx.save();
    ctx.fillStyle = '#000'; ctx.fillRect(R.x, R.y, R.w, R.h);
    for (const [x, y, z, c] of stars) {
      ctx.globalAlpha = 0.35 + z * 0.6; ctx.fillStyle = c;
      const s = z > 0.8 ? 2 : 1.2; ctx.fillRect(R.x + x * R.w, R.y + (y * h + T * (3 + z * 10)) % h, s, s);
    }
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
    const n = Math.max(4, Math.min(7, Math.floor(R.w * 0.86 / (a * 1.7)))), gap = R.w * 0.86 / n, rows = h > a * 6 ? 3 : h > a * 4.2 ? 2 : 1;
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * gap + Math.sin(T * 0.9 + r * 1.3) * gap * 0.22, y = R.y + h * 0.2 + r * a * 1.55 + Math.sin(T * 1.4 + i * 0.8) * a * 0.2;
      ctx.drawImage(alienFrame(r * 3 % SPECIES.length, Math.floor(T * 7 + i * 0.6) & 3), x - a / 2, y - a / 2, a, a);
    }
    const sx = cx + Math.sin(T * 0.7) * R.w * 0.16, sy = R.y + h - sh * 0.56, y0 = R.y + h * 0.2 + (rows - 1) * a * 1.55 + a * 0.8, run = sy - sh * 0.5 - y0;
    if (run > 12) for (let i = 0; i < 2; i++) { const k = (T * 1.1 + i * 0.5) % 1, s = sh * 0.3; ctx.drawImage(spark(Math.floor(T * 12) & 1), sx - s / 2, sy - sh * 0.5 - k * run - s / 2, s, s); }
    ctx.drawImage(shipFrame(1, '#3a50ff'), sx - sh / 2, sy - sh / 2, sh, sh);
    ctx.restore();
  }

  // ───────────────────────── SKIN ─────────────────────────
  const AF = SKINS.aetherfall;
  const ZONES = ['GREEN DRIFT', 'RUST BELT', 'JAW NEBULA', 'WEBWORKS', 'SCRAP RING', 'MOTHLIGHT', 'HOWLING DARK', 'COLD LANTERNS', 'GOLDEN WRECK'];
  const TAGS = ['EASY PICKINGS, THEY SAID', 'EVERYTHING HERE IS ON FIRE', 'IT SMILES BACK', 'MIND THE STRANDS', 'OLD MACHINES STILL FLYING', 'DRAWN TO YOUR ENGINES',
    'LOUDER THE DEEPER YOU GO', 'THEY WATCH WITHOUT BLINKING', 'THE LAST GOOD SALVAGE'];
  const BOSS = ['SPOOK PRIME', 'CINDER KING', 'SKIMMER ADMIRAL', 'OLD CLAWBACK', 'THE GREAT VISOR', 'RAZOR MATRIARCH', 'GLOWBELL TITAN', 'THE UNBLINKING', 'GOLDBACK EMPEROR'];
  const MYTH = ['CLAW BARON', 'DRONE MOTHER', 'RAZOR GHOST', 'THE LONG GLOW', 'WATCHER BELOW', 'GOLD TERROR', 'HAUNT ETERNAL', 'ASHEN CROWN', 'LAST SKIMMER'];
  const names = { ...AF.names }, swaps = [];
  const SHIPS = { fire: 'FLARE', water: 'RIPTIDE', grass: 'SPROUT', electric: 'JOLT', normal: 'TRAMP', flying: 'KITE', ghost: 'SHADE', bug: 'BEETLE', steel: 'RIVET', ice: 'FROST',
    rock: 'RUBBLE', ground: 'DIGGER', poison: 'SLUDGE', psychic: 'ORACLE', dragon: 'COMET', dark: 'ECLIPSE', fairy: 'GLIMMER', fighting: 'BRUISER' };
  for (const k of STARTER_KEYS) ['', ' MK II', ' MK III'].forEach((n, f) => { names[AF.starterMon[k].ids[f]] = SHIPS[k] + n; });
  const gens = AF.gens.map((g, r) => {
    const base = (r + 1) * 100, tier = t => g.tiers[t].map(([id, ty]) => { const b = bossOf(id); return [id, b ? ty : SPECIES[spOf(id)][1]]; });
    for (const t of [1, 2, 3]) for (const [id] of g.tiers[t]) {
      const old = names[id];
      if (bossOf(id)) { names[id] = 'Elder ' + SPECIES[bossOf(id)[0]][0].toLowerCase().replace(/\b\w/g, c => c.toUpperCase()); swaps.push([old, names[id]]); }
      else names[id] = SPECIES[spOf(id)][0].toLowerCase().replace(/\b\w/g, c => c.toUpperCase()) + ['', ' II', ' III'][(id % 100 - 1) % 3];
    }
    for (const [id, n] of [[base + 80, BOSS[r]], [base + 81, MYTH[r]]]) { swaps.push([names[id], n]); names[id] = n; }
    swaps.push([g.boss.n, BOSS[r]], [g.name, ZONES[r]]);
    return { ...g, name: ZONES[r], accent: '#c43cff', boss: { ...g.boss, n: BOSS[r] }, tiers: { 1: tier(1), 2: tier(2), 3: tier(3) } };
  });
  const starterMon = {};
  for (const k of STARTER_KEYS) starterMon[k] = { ...AF.starterMon[k], names: AF.starterMon[k].ids.map(id => names[id].toUpperCase()) };
  const MUTED = new Set(['veil', 'barriers', 'objective', 'condition', 'arrivalCondition', 'raid', 'recovery', 'surge', 'finalPush', 'bonusFlock', 'dives', 'armor', 'reinforceCard', 'catch']);
  const packs = AF.habitatPacks.map((ps, r) => ps.map((p, i) => ({ ...p, n: ZONES[r] + ' PACK ' + (i + 1) })));

  adoptAetherfall(ID, {
    gens, names, starterMon, habitatPacks: packs, affinities: false,
    regionIntros: ZONES.map((title, r) => ({ title, tag: TAGS[r], sub: 'WAVES ' + (r * 3 + 1) + ' TO ' + (r * 3 + 3) })),
    strings: { ...AF.strings, caughtWord: 'LOGGED', creature: 'ALIEN', creatures: 'ALIENS', dexName: 'LOGBOOK', researched: ' ALIENS LOGGED', newEntry: 'NEW! ADDED TO YOUR LOGBOOK · +100 PTS',
      dupEntry: 'ALREADY IN YOUR LOGBOOK · +250 PTS', shinyBang: 'RARE ALIEN!', shinyTag: 'RARE', follows: 'YOUR SHIP FOLLOWS', evolvesIn: 'REFITS IN SECTORS 4 AND 7',
      evolvingLine: from => 'NEW PARTS — ' + from + ' IS REFITTING!', endingTitle: 'ORBIT IS CLEAR', quickHint: 'ALIEN SHOOTER · 27 WAVES', megaBang: 'HYPERDRIVE!',
      partnerWord: 'SHIP', regionWord: 'SECTOR', rushName: 'BOSS RUSH', rushFoes: 'BOSSES', dossierName: 'BOSSES' },
    junkieItems: {
      arsenal: ['SPARE CELL', 'AIMING LENS', 'TWIN BARREL', 'OILED SERVO'], impact: ['RAM PLATE', 'BLAST CAP', 'HOT RIVETS', 'HEAVY SLUG'],
      prism: ['GLASS SHARD', 'SPOTTER SCOPE', 'BIG BATTERY', 'FULL SPECTRUM'], aegis: ['TIN SHIELD', 'DOUBLE HULL', 'PATCH KIT', 'BUNKER VEST'],
      surge: ['CHARGE COIL', 'FLYWHEEL', 'HOT COIL', 'REDLINE'], bond: ['BOOMERANG', 'RECALL EDGE', 'SPARE BLADE', 'BLADE CROWN'],
    },
    treeLexicon: Object.fromEntries(Object.entries({ arsenal: 'MORE GUNS', impact: 'BIG SHOTS', prism: 'COLOR SHOTS', aegis: 'HULL', surge: 'HYPERDRIVE', bond: 'BOOMERANG' })
      .map(([k, n]) => [k, { magic: n, tech: n, magitech: n }])),
    disciplines: { magic: { ...AF.disciplines.magic, name: 'SCOUT' }, tech: { ...AF.disciplines.tech, name: 'WORKHORSE' }, magitech: { ...AF.disciplines.magitech, name: 'BIG IRON' } },
    rosterGroups: ['SCOUTS', 'WORKHORSES', 'BIG IRON'].map((n, i) => ({ n, color: ['#c43cff', '#2be02b', '#ffd21e'][i] })),
    spriteMaker: id => spriteFor(id), retainSpriteIds() {}, spriteCacheStats: () => ({ count: baked.size, decodedBytes: 0 }),
    // the original has none of these; the waves ARE the game here
    introMute: { has: k => MUTED.has(k) || (k === 'matchups' && !G.gauntlet && !G.finale) }, // one element per wave, never one that resists you: nothing to read until a boss
    quietStages: true, fixedShip: true, bareShip: true, formationAt, buildWave, spawnFlight, flightPath,
    art: { backdrop, alien: flyer, pilot, bolt, enemyShot, glaive, blade, hud, overlay }, cover,
  });

  if (SKIN.id !== ID) return;
  const EF = AF.elementFamilies;
  for (const t of Object.keys(EF.of)) TYPE_COLORS[t] = EF.fams[EF.of[t]].color;
  for (const k of STARTER_KEYS) FIN[k] = k === 'normal' ? '#3a50ff' : TYPE_COLORS[k];
  PATHS.surge.name = 'CRESCENDO';
  applyLexicon([PATHS, STARTER_KIT, STACK_ITEMS, AFFINITIES, SECRET_UPGRADES, WEB_MERGES, WEB_BRIDGES, WEB_FUSIONS, WEB_APEXES, WEB_SATELLITES, CHEAT_ITEMS, MODES]);
  const jm = MODES.find(m => m.key === 'junkie');
  if (jm) Object.assign(jm, { desc: 'ALIEN SHOOTER', summary: ['Clear 27 waves of tiny, fast aliens', 'and watch your gun temperature.'], lines: ['SLIDE · SHOOT · DODGE', 'TAP TO FIRE · HOLD FOR A BIG SHOT'] });
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  swaps.sort((a, b) => b[0].length - a[0].length);
  installScreenVoice([
    [/BALLS BURN THROUGH BLOCKS/g, 'SHOTS BURN THROUGH ALIENS'], [/BARRIER PROTECTS THE FLOOR/g, 'SOAKS UP THE NEXT HIT'], [/\bRUNIC\b/g, 'TWIN'],
    ...swaps.flatMap(([a, b]) => [[new RegExp(esc(a.toUpperCase()), 'g'), b.toUpperCase()], [new RegExp(esc(a), 'g'), b]]),
    [/ CAUGHT!/g, ' BAGGED!'], [/\bSIBYLS\b/g, 'WARDENS'], [/\bSIBYL\b/g, 'WARDEN'],
    [/\bAETHERFALL\b/g, 'ORBIT JUNKIE'], [/\bAETHERKIN\b/g, 'ALIENS'], [/\bAETHER SURGE\b/g, 'HYPERDRIVE'], [/\bSURGE\b/g, 'HYPERDRIVE'], [/\bAETHER FORGE\b/g, 'SCRAPYARD'],
    [/\bFORGE\b/g, 'SCRAPYARD'], [/\bAETHER\b/g, 'JUNK'], [/\bSOVEREIGNS\b/g, 'BOSSES'], [/\bSOVEREIGN\b/g, 'BOSS'], [/\bREALMS\b/g, 'SECTORS'], [/\bREALM\b/g, 'SECTOR'],
    [/\bVESSELS\b/g, 'SHIPS'], [/\bVESSEL\b/g, 'SHIP'], [/\bCODEX\b/g, 'LOGBOOK'], [/\bRELICS\b/g, 'PARTS'], [/\bRELIC\b/g, 'PART'],
  ]);
  document.title = 'ORBIT JUNKIE';
})();
