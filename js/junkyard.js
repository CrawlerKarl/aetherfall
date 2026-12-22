'use strict';
// ============================================================
//  ORBIT JUNKIE — a homage to the 1995 Macintosh shooter Space Junkie.
//  AETHERFALL's rules, upgrades and bosses (SKIN.base) under a black sky.
//  What the original does, read off a full longplay, wave by wave:
//    · ONE alien species per wave, drawn small, with a lot of empty black
//    · waves are LINES in motion: a chain on one wide curve, a block that
//      marches in steps, or a picture (a smile, a triangle) that holds still
//      and then breaks apart into drifting singles
//    · a small ship pinned to the bottom edge, blue spark shots, round
//      violet enemy shots, a gun-temperature bar and one line of status text
//  The modern half is polish on top: smooth lit sprites, banking, exhaust,
//  sparks, shock rings, a faint sky. All of it is baked once and blitted.
//
//  WORLDS: a ship belongs to a world, and its world skins everything it
//  meets (creatures, bosses, names, shots, sky). A world never touches a rule
//  or a number. World 0 is original; js/junkworlds.js, when loaded, adds more.
//
//  Four parts: ART (bakes) · WORLDS · WAVES (sim, deterministic, never
//  gameRand) · SKIN (tables + draw hooks, render-only).
// ============================================================
(() => {
  const ID = 'junkyard';

  // ───────────────────────── ART ─────────────────────────
  const FRAMES = 16, TAU = Math.PI * 2;
  const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const rgbOf = hex => { let h = hex.slice(1); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).concat(h.length > 6 ? parseInt(h.slice(6, 8), 16) / 255 : 1); };
  const tone = (hex, k) => { const [r, g, b, a] = rgbOf(hex), t = k < 0 ? 0 : 255, m = Math.abs(k); return 'rgba(' + [r, g, b].map(v => Math.round(v * (1 - m) + t * m)).join(',') + ',' + a + ')'; };
  // one volume per shape: key light top-left, falling into shade bottom-right
  const volume = (g, hex, x0, y0, x1, y1) => { const q = g.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.72, y1); q.addColorStop(0, tone(hex, 0.42)); q.addColorStop(0.42, hex); q.addColorStop(1, tone(hex, -0.55)); return q; };
  const bounds = path => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, i = 0; for (const m of path.matchAll(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g)) { const v = +m[0]; if (i++ & 1) { y0 = Math.min(y0, v); y1 = Math.max(y1, v); } else { x0 = Math.min(x0, v); x1 = Math.max(x1, v); } } return [x0, y0, x1, y1]; };
  // THE SKETCH KIT: a ±50 box. f/ff a filled path (ff mirrors it), o/oo ovals,
  // l/ll lines, g/gg soft lights painted last. '!' before a colour: flat.
  function kit(g, lights) {
    const flip = (fn, ...a) => { fn(...a); g.save(); g.scale(-1, 1); fn(...a); g.restore(); };
    const paint = (c, p, box) => { const flat = c[0] === '!', hex = flat ? c.slice(1) : c; g.fillStyle = flat ? hex : volume(g, hex, ...box); g.fill(p); if (!flat) { g.strokeStyle = tone(hex, -0.62); g.globalAlpha = 0.55; g.lineWidth = 1.1; g.stroke(p); g.globalAlpha = 1; } };
    const f = (c, d) => paint(c, new Path2D(d), bounds(d));
    const o = (c, x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, Math.max(0.1, Math.abs(rx)), Math.max(0.1, Math.abs(ry)), rot, 0, TAU);
      if (c[0] === '!') return paint(c, p); const q = g.createRadialGradient(x - rx * 0.38, y - ry * 0.45, 0, x, y, Math.max(rx, ry) * 1.12); q.addColorStop(0, tone(c, 0.5)); q.addColorStop(0.45, c); q.addColorStop(1, tone(c, -0.6)); g.fillStyle = q; g.fill(p); };
    const l = (c, w, d) => { const flat = c[0] === '!', hex = flat ? c.slice(1) : c, p = new Path2D(d); if (!flat && w > 2.2) { g.strokeStyle = tone(hex, -0.5); g.lineWidth = w; g.stroke(p); g.save(); g.translate(-w * 0.13, -w * 0.15); g.strokeStyle = hex; g.lineWidth = w * 0.62; g.stroke(p); g.translate(-w * 0.08, -w * 0.09); g.strokeStyle = tone(hex, 0.4); g.lineWidth = w * 0.2; g.stroke(p); g.restore(); } else { g.strokeStyle = hex; g.lineWidth = w; g.stroke(p); } };
    const lamp = (c, x, y, r) => lights.push([c, x, y, r]);
    return { f, o, l, g: lamp, ff: (...a) => flip(f, ...a), oo: (...a) => flip(o, ...a), ll: (...a) => flip(l, ...a), gg: (c, x, y, r) => { lamp(c, x, y, r); lamp(c, -x, y, r); } };
  }
  const glowAt = (g, hex, x, y, r) => { const [a, b, c] = rgbOf(hex), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${a},${b},${c},0.62)`); q.addColorStop(0.35, `rgba(${a},${b},${c},0.24)`); q.addColorStop(1, `rgba(${a},${b},${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  // bake: draw(d, g) → body, one house light over the whole of it, then lamps
  const FIT = 0.9; // the drawing's share of its tile: room for the glow
  function bake(px, draw, halo) {
    const body = mk(px), g = body.getContext('2d'), lights = [], k = px * FIT / 100;
    g.translate(px / 2, px / 2); g.scale(k, k); g.lineCap = g.lineJoin = 'round';
    draw(kit(g, lights), g);
    const edge = (dx, dy, col, a) => { const e = mk(px), q = e.getContext('2d'); q.drawImage(body, 0, 0); q.globalCompositeOperation = 'destination-out'; q.drawImage(body, dx, dy); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, px, px); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.drawImage(e, 0, 0); g.restore(); };
    edge(-px * 0.02, -px * 0.024, '#080418', 0.5); edge(px * 0.013, px * 0.016, '#ffffff', 0.62);
    const out = mk(px), q = out.getContext('2d');
    if (halo) { // a dark subject needs more light behind it to read on black
      const m = mk(8), n = m.getContext('2d', { willReadFrequently: true }); n.drawImage(body, 0, 0, 8, 8); const v = n.getImageData(0, 0, 8, 8).data; let sum = 0, al = 1; for (let i = 0; i < 256; i += 4) { sum += (v[i] * 0.3 + v[i + 1] * 0.59 + v[i + 2] * 0.11) * v[i + 3]; al += v[i + 3]; }
      q.save(); q.shadowColor = sum / al < 78 ? halo.replace(/,[\d.]+\)$/, ',0.8)') : halo; q.shadowBlur = px * 0.05; q.drawImage(body, 0, 0); q.restore();
    }
    q.drawImage(body, 0, 0);
    q.translate(px / 2, px / 2); q.scale(k, k); q.globalCompositeOperation = 'lighter';
    for (const [c, x, y, r] of lights) glowAt(q, c, x, y, r);
    out.complete = true; out.naturalWidth = out.width; out.naturalHeight = out.height;
    return out;
  }
  const baked = new Map();
  const memo = (key, make) => { let v = baked.get(key); if (!v) baked.set(key, v = make()); return v; };

  // small helpers of the original cast, drawn in a −14..14 box
  const oval = (g, x, y, rx, ry, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, Math.max(0.05, rx), Math.max(0.05, ry), 0, 0, 7); g.fill(); };
  const poly = (g, pts, fill) => { if (typeof fill === 'string') { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); fill = volume(g, fill, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)); } g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const line = (g, col, w, ...pts) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  const lit = (g, x, y, r, hi, mid, lo) => { const q = g.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.08, x, y, r * 1.1); q.addColorStop(0, hi); q.addColorStop(0.45, mid); q.addColorStop(1, lo); return q; };
  const both = (g, fn) => { for (const s of [-1, 1]) fn(s); };

  // THE ORIGINAL CAST, in the order the 1995 waves introduce them: a green
  // hopper, a scowling ghost, a capped jelly, a red ball, a fanged skull, a
  // blue hopper, a green frog, a red skull, a turning panel … (g, swing −1..1,
  // phase 0..1, mouth open)
  const CAST = [
    ['Scuttler', (g, a) => { both(g, s => { line(g, '#0a9a1c', 1.5, [s * 3.5, -2], [s * (5.5 + a), -7], [s * (4.6 + a * 2.4), -12]); oval(g, s * (4.6 + a * 2.4), -12, 1.5, 1.5, '#9dff8a'); line(g, '#0a7a18', 1.7, [s * 5, 3], [s * (8 - a), 7], [s * (10.5 - a), 9.5]); });
      oval(g, 0, 1, 11, 4.8, lit(g, 0, 0, 11, '#b6ff9a', '#22c838', '#04550f')); oval(g, 0, -1.6, 5.5, 3.6, lit(g, 0, -2, 5.5, '#e2ffd0', '#36dd4a', '#0a8a1e')); both(g, s => { oval(g, s * 2.4, -1.2, 1.4, 1.5, '#04240a'); oval(g, s * 2.1, -1.7, 0.5, 0.5, '#eaffe0'); }); }],
    ['Spook', (g, a, u, yell) => { g.fillStyle = lit(g, 0, -4, 14, '#f6d4ff', '#ae62ff', '#5a1cc0'); g.beginPath(); g.moveTo(-10, 11); g.lineTo(-10, -1); g.bezierCurveTo(-10, -15.5, 10, -15.5, 10, -1); g.lineTo(10, 11);
      for (let i = 0; i < 3; i++) { const x = 10 - i * 6.66, d = a * (i % 2 ? 1.4 : -1.4); g.quadraticCurveTo(x - 1.6, 12.4 - d, x - 3.3, 7.2 + d); g.quadraticCurveTo(x - 5, 12.4 + d, x - 6.66, 11); } g.closePath(); g.fill();
      both(g, s => { poly(g, [[s * 1.4, -1], [s * 7.4, -5.4], [s * 7.2, 0.2], [s * 3, 1.8]], '#c8147c'); oval(g, s * 4.4, -1, 1.5, 1.3, '#ff3c50'); oval(g, s * 4.1, -1.5, 0.5, 0.4, '#ffe0f0'); });
      if (yell) { oval(g, 0, 5.4, 5.6, 3, '#7a0a5a'); oval(g, 0, 5.4, 4.4, 2, '#ffd83c'); } else line(g, '#ffc4ec', 1.5, [-4.4, 4.8], [4.4, 4.8]); }],
    ['Jellycap', (g, a) => { for (const x of [-7, -2.6, 2.6, 7]) line(g, '#8b3cf0', 2, [x, 2], [x * 1.12 + a * 0.6, 6], [x * 1.05 + a * (x < 0 ? 1.8 : -1.8), 11.5]); g.fillStyle = lit(g, 0, -4, 12, '#d0ffb8', '#1fbe34', '#035010'); g.beginPath(); g.ellipse(0, 2, 11.5, 11.5, 0, Math.PI, 0); g.closePath(); g.fill(); oval(g, 0, 2.2, 11.5, 2.4, '#7a32dc'); oval(g, 0, 1.4, 9.5, 1.2, '#c89bff'); both(g, s => oval(g, s * 5, -4, 1.6, 1.2, '#0a6a1c')); }],
    ['Cinderball', (g, a) => { oval(g, 0, 0, 11, 11, lit(g, 0, 0, 11.4, '#ffb08a', '#ee2216', '#5c0200')); both(g, s => { poly(g, [[s * 1.4, -1.4], [s * 6.6, -4.8], [s * 5.6, 0.6]], '#ffee55'); oval(g, s * 4, -1.8, 0.8, 1, '#3a0400'); }); line(g, '#4a0000', 1.6, [-4.4, 5], [0, 3.6 + a * 0.8], [4.4, 5]); }],
    ['Jawmask', (g, a) => { oval(g, 0, -2.5, 10.8, 9.4, lit(g, 0, -3, 10.8, '#fffbb0', '#ffc516', '#a84a00')); both(g, s => { poly(g, [[s * 3, 4], [s * 9.6, 1], [s * (9 + a), 11.5], [s * 5.4, 7]], '#f09a10'); oval(g, s * 4.4, -2.6, 3.3, 3, '#b80c00'); oval(g, s * 4.6, -2.8, 1.5, 1.4, '#ff6a3a'); }); poly(g, [[-3.4, 3], [3.4, 3], [2, 7.5 + a], [-2, 7.5 + a]], '#5a1c00'); }],
    ['Skimmer', (g, a) => { both(g, s => { line(g, '#2ab84a', 1.4, [s * 4, -1], [s * (6 + a), -6], [s * (5 + a * 2.6), -11]); oval(g, s * (5 + a * 2.6), -11.4, 1.3, 1.3, '#a8ffb0'); line(g, '#2ab84a', 1.6, [s * 5, 3], [s * (9 - a), 8.4]); }); oval(g, 0, 1.4, 12, 4.4, lit(g, 0, 0, 12, '#dfe4ff', '#5a62f2', '#161a78')); g.fillStyle = lit(g, 0, -3, 6, '#ffffff', '#92a6ff', '#3c46c8'); g.beginPath(); g.ellipse(0, 0, 6, 5.6, 0, Math.PI, 0); g.fill(); for (const x of [-7, -2.4, 2.4, 7]) oval(g, x, 2, 1.05, 1.05, '#ffe95a'); }],
    ['Heartfrog', (g, a) => { both(g, s => { line(g, '#17c231', 2, [s * 5, -5], [s * (10 + a * 0.6), -9], [s * 11.4, -4 + a]); line(g, '#17c231', 2, [s * 5, 5], [s * (10.6 - a * 0.6), 5], [s * 10.6, 11.4 - a]); }); oval(g, 0, 0, 8.6, 10, lit(g, 0, -1, 10, '#a8ff90', '#17a82c', '#034a0c')); g.fillStyle = lit(g, 0, 2, 6, '#ffd29a', '#ff4a1e', '#8c1000'); g.beginPath(); g.moveTo(0, 7.6); g.bezierCurveTo(-8, 1, -4.4, -4.4, 0, -0.8); g.bezierCurveTo(4.4, -4.4, 8, 1, 0, 7.6); g.fill(); both(g, s => { oval(g, s * 3.4, -7.4, 2.1, 2.1, '#fff8c0'); oval(g, s * 3.4, -7.2, 0.9, 1.3, '#0a1c06'); }); }],
    ['Red Skull', (g, a) => { both(g, s => { line(g, '#7a0a06', 2.4, [s * 4, 6], [s * (9.6 + a), 9], [s * (11 + a), 12]); line(g, '#7a0a06', 2.4, [s * 5, 3], [s * 11.4, 3.6 - a]); }); oval(g, 0, -2.4, 10, 9.4, lit(g, 0, -3, 10, '#ff8a70', '#c8160e', '#440200')); poly(g, [[-6, 4], [6, 4], [4.6, 10.4 + a * 0.5], [-4.6, 10.4 + a * 0.5]], '#d8301e'); for (const x of [-3, 0, 3]) line(g, '#4a0400', 1, [x, 6], [x, 10]); both(g, s => { oval(g, s * 4, -2.4, 3, 3.2, '#260000'); oval(g, s * 4, -2.2, 1.2, 1.2, '#ffd23a'); }); poly(g, [[-1.4, 3], [0, 0.6], [1.4, 3]], '#260000'); }],
    ['Tumbler', (g, a, u) => { g.save(); g.scale(Math.max(0.14, Math.abs(Math.cos(u * Math.PI))), 1); both(g, s => { poly(g, [[s * 4.6, -9], [s * 11.5, -9], [s * 11.5, 9], [s * 4.6, 9]], '#9aa4b6'); for (const y of [-6, -2, 2, 6]) line(g, '#39405a', 1, [s * 5, y], [s * 11, y]); }); poly(g, [[-4, -11], [4, -11], [4, 11], [-4, 11]], lit(g, 0, -4, 12, '#ffffff', '#c3c9d6', '#545c70')); oval(g, 0, 0, 2.8, 2.8, '#1ed2ff'); g.restore(); }],
    ['Visor Drone', (g, a, u) => { both(g, s => poly(g, [[s * 7, -3], [s * 12.4, -5 - a], [s * 11, 5 + a]], '#7d8492')); oval(g, 0, 0, 9, 9.2, lit(g, 0, -1, 9.5, '#ffffff', '#b9bfca', '#474d5c')); poly(g, [[-7.6, -3.6], [7.6, -3.6], [6, 0.6], [-6, 0.6]], '#a30018'); oval(g, Math.sin(u * TAU) * 4, -1.6, 1.9, 1.4, '#ff9aa8'); for (const x of [-3, 0, 3]) line(g, '#3b4150', 1.1, [x, 4], [x, 7]); }],
    ['Paleface', (g, a) => { oval(g, 0, -1, 10.6, 10.6, lit(g, 0, -2, 11, '#ffffff', '#c9c4c8', '#5c5058')); both(g, s => { poly(g, [[s * 1.4, -2.2], [s * 8, -6], [s * 7, 0.4], [s * 3, 1]], '#c80c1c'); oval(g, s * 4.8, -2, 1.1, 1, '#ffd0c0'); }); oval(g, 0, 6, 4.4, 2.6 + a * 0.8, '#7a0a14'); for (const x of [-2.4, 0, 2.4]) poly(g, [[x - 1, 3.8], [x + 1, 3.8], [x, 6]], '#ffffff'); poly(g, [[-1.2, 2], [0, -0.4], [1.2, 2]], '#6a5a62'); }],
    ['Brimhat', (g, a) => { both(g, s => poly(g, [[s * 3, -6], [s * (8.5 + a * 0.6), -13], [s * 8, -4]], '#c93ae0')); oval(g, 0, -1.6, 8.6, 7, lit(g, 0, -2, 8.6, '#ffb8ff', '#b124d4', '#460058')); both(g, s => { oval(g, s * 3.4, -2.6, 2.2, 2.6, '#ffffff'); oval(g, s * 3.4 + a * 0.6, -2.2, 1, 1.3, '#14001c'); }); oval(g, 0, 6, 11.5, 2.6, lit(g, -3, 5, 11, '#fff6a8', '#ffb400', '#a04c00')); line(g, '#c93ae0', 1.6, [0, 8], [a * 2, 11.5]); }],
    ['Razorfin', (g, a) => { both(g, s => { poly(g, [[s * 2, -3], [s * (11.8 - Math.abs(a)), 8.5], [s * 4, 5.5]], s < 0 ? '#eef0f6' : '#a4aabc'); poly(g, [[s * 2, 5], [s * 5, 11.5], [s * 0.6, 8]], '#6a7082'); }); poly(g, [[0, -12.6], [4.4, -1], [3, 8], [-3, 8], [-4.4, -1]], lit(g, -1, -4, 10, '#ffffff', '#d0bcd0', '#6c5470')); both(g, s => oval(g, s * 1.7, -1, 1.1, 2.4, '#e03aa0')); }],
    ['Hellhound', (g, a) => { both(g, s => poly(g, [[s * 3, -6], [s * (11 + a * 0.5), -12], [s * 8.6, -2]], '#ff5a2a')); poly(g, [[-9, -5], [9, -5], [10.6, 1], [6, 8.5], [-6, 8.5], [-10.6, 1]], lit(g, 0, -2, 11, '#ff8a6a', '#c20f10', '#460004')); both(g, s => poly(g, [[s * 1.6, -0.4], [s * 7.6, -3.6], [s * 6.6, 1]], '#58e4ff')); for (const x of [-4, -1.4, 1.4, 4]) poly(g, [[x - 1.2, 4], [x + 1.2, 4], [x, 7.4 + a * 0.6]], '#ffffff'); }],
    ['Glowbell', (g, a) => { for (const x of [-6, -2, 2, 6]) line(g, '#34e2f4', 1.3, [x, 1], [x + a * 1.5, 6], [x - a * 1.5, 12]); g.fillStyle = lit(g, 0, -4, 11, '#f2ffff', '#22aef0', '#04347c'); g.beginPath(); g.ellipse(0, 1.5, 9.4 + a * 0.7, 11.5, 0, Math.PI, 0); g.quadraticCurveTo(0, 5.5, -9.4 - a * 0.7, 1.5); g.fill(); oval(g, 0, -3.4, 3, 2.8, '#fff79a'); }],
    ['Pyremoth', (g, w) => { const a = 1.7 + w * 1.7; both(g, s => { poly(g, [[s * 1.6, -4], [s * (12.4 - a), -10 + a], [s * (12 - a), 0], [s * 2, 2]], '#ff7a14'); poly(g, [[s * 1.6, 1], [s * (10 - a), 3], [s * (7 - a * 0.5), 10], [s * 1.6, 6]], '#c23200'); oval(g, s * (8 - a * 0.7), -4 + a * 0.5, 1.9, 1.9, '#ffee77'); line(g, '#ffd08a', 1, [s * 1, -7], [s * 4, -12]); }); oval(g, 0, 0, 2.8, 8.4, lit(g, 0, -2, 6, '#fff0c8', '#a84408', '#3c1000')); }],
    ['Peeper', (g, a) => { both(g, s => { line(g, '#2a5cff', 1.7, [s * 6, 5], [s * (9 + a), 11]); line(g, '#2a5cff', 1.7, [s * 2.4, 7], [s * (3.4 - a), 12.4]); }); oval(g, 0, -1.4, 10, 9.4, lit(g, 0, -2, 10, '#ffffff', '#dce8ff', '#5a78c4')); oval(g, a * 2, -0.6, 5, 5, lit(g, a * 2, -1, 5, '#8af0ff', '#1450f0', '#04145c')); oval(g, a * 2, -0.6, 2.1, 2.4, '#000014'); oval(g, a * 2 - 1.8, -2.6, 1.2, 1.2, '#ffffff'); }],
    ['Goldback', (g, a) => { both(g, s => { for (const [y, k] of [[-3, 1], [1.6, -1], [6, 1]]) line(g, '#8a5a10', 1.6, [s * 6, y], [s * 11.5, y + 2 * k * a]); line(g, '#d89c20', 1.6, [s * 2, -8], [s * (4.4 + a * 0.6), -12.6]); }); oval(g, 0, 1.4, 8.6, 9.6, lit(g, 0, -1, 10, '#fffcc0', '#e2a41c', '#5a3000')); line(g, '#5a3000', 1.2, [0, -5], [0, 11]); oval(g, 0, -7, 4.8, 3.2, lit(g, 0, -8, 5, '#ffe08a', '#a4680e', '#3c1e00')); both(g, s => oval(g, s * 2.2, -7.4, 1, 1, '#ff2020')); }],
  ];
  // a chief stands before a turning war-ring in the world's colour
  const warRing = (d, a, col) => { for (const r of [46, 41]) d.l('!' + tone(col, -0.35), r > 45 ? 2.6 : 1.2, `M${r} 0 A${r} ${r} 0 1 1 ${-r} 0 A${r} ${r} 0 1 1 ${r} 0`); for (let i = 0; i < 8; i++) { const t = i * TAU / 8 + a * 0.12, c = Math.cos(t), q = Math.sin(t); d.f(col, `M${(c * 40 - q * 4).toFixed(1)} ${(q * 40 + c * 4).toFixed(1)} L${(c * 50).toFixed(1)} ${(q * 50).toFixed(1)} L${(c * 40 + q * 4).toFixed(1)} ${(q * 40 - c * 4).toFixed(1)}Z`); if (i % 2) d.g(col, c * 45, q * 45, 9); } };

  // ───────────────────────── WORLDS ─────────────────────────
  const BOSS = ['SPOOK PRIME', 'CINDER KING', 'SKIMMER ADMIRAL', 'OLD CLAWBACK', 'THE GREAT VISOR', 'BRIM MATRIARCH', 'HOUND TITAN', 'THE UNBLINKING', 'GOLDBACK EMPEROR'];
  // the pod, as in 1995: a spire between two horns over a flared, flat-bottomed
  // skirt, yellow on the left and burning orange on the right
  const pod = d => {
    d.f('#ff5a14', 'M0 -48 C8 -34 11 -24 13 -14 L20 -8 L27 -30 C29 -16 31 -6 34 4 C38 16 43 28 44 40 L0 44Z'); d.f('#ffd21c', 'M0 -48 C-8 -34 -11 -24 -13 -14 L-20 -8 L-27 -30 C-29 -16 -31 -6 -34 4 C-38 16 -43 28 -44 40 L0 44Z');
    d.f('#ff9a1c', 'M0 -40 C6 -26 9 -12 10 4 L12 42 L-6 42 L-6 4 C-6 -12 -4 -26 0 -40Z'); d.f('#fff08a', 'M-22 -2 C-28 10 -34 24 -36 36 L-26 37 C-25 24 -23 12 -18 2Z'); d.f('#ff8a4a', 'M24 0 C29 12 33 24 35 35 L28 36 C27 24 25 12 21 4Z');
    d.f('#7a1c06', 'M0 -26 C7 -14 8 0 6 12 L-6 12 C-8 0 -7 -14 0 -26Z'); d.o('#3a78ff', 0, 1, 6, 9); d.o('!#dff0ff', -1.6, -3, 1.8, 3); d.g('#5a9aff', 0, 1, 16); d.ll('!#a83c00', 1.6, 'M16 14 L19 40'); d.oo('!#fff6c0', 27, -28, 1.8, 2.6); d.gg('#ffd86a', 27, -29, 8); };
  const HOME = { key: 'home', name: 'ORBIT JUNKIE', accent: '#7dff5a', orb: '#d02ae0', shot: { kind: 'spark', col: '#4a8aff', big: '#8ac8ff' }, mega: 'HYPERDRIVE', sky: 'open', skyCol: ['#0a0c1c', '#100a18'],
    paths: ['MORE GUNS', 'BIG SHOTS', 'COLOR SHOTS', 'HULL', 'HYPERDRIVE', 'BOOMERANG'],
    zones: ['GREEN DRIFT', 'RUST BELT', 'JAW NEBULA', 'WEBWORKS', 'SCRAP RING', 'MOTHLIGHT', 'HOWLING DARK', 'COLD LANTERNS', 'GOLDEN WRECK'],
    ships: [
      ['pod', 'JUNKIE POD', 'fire', 'THE 1995 SHIP', [[-20, 42, 6], [20, 42, 6], [0, 44, 7]], '#ff9a2a', pod],
      ['dart', 'NIGHT DART', 'flying', 'FASTEST THING OUT HERE', [[0, 40, 8]], '#5ad8ff', d => { d.ff('#2a8ab8', 'M5 0 L42 34 L30 38 L5 28Z'); d.ff('#8ae8ff', 'M6 4 L36 32 L31 33 L6 16Z'); d.f('#d8f4ff', 'M0 -50 C7 -30 10 -4 8 22 L5 42 L-5 42 L-8 22 C-10 -4 -7 -30 0 -50Z'); d.o('#123a58', 0, -8, 4, 11); d.o('!#8ae8ff', -1, -12, 1.4, 5); d.ff('#ff5a3a', 'M4 26 L16 40 L4 42Z'); d.gg('#5ad8ff', 38, 34, 9); }],
      ['saucer', 'OLD SAUCER', 'psychic', 'FOUND IT. KEPT IT.', [[-22, 22, 5], [22, 22, 5], [0, 28, 6]], '#c08aff', (d, a) => { d.o('#8a5ad8', 0, 6, 46, 27); d.o('#b894f0', 0, 1, 40, 21); d.o('#5a3a9c', 0, 0, 25, 14); d.o('#a8f0ff', 0, -8, 17, 18); d.o('!#ffffff', -6, -16, 4, 5); for (let i = 0; i < 9; i++) { const t = 0.35 + i * 0.305, on = Math.sin(a * 2 + i * 2) > 0; d.o(on ? '!#fff48a' : '!#ff8ad8', Math.cos(t) * 40, 7 + Math.sin(t) * 21, 2.6, 2.4); d.g(on ? '#ffe04a' : '#ff5ac8', Math.cos(t) * 40, 7 + Math.sin(t) * 21, 8); } }],
      ['tug', 'SALVAGE TUG', 'rock', 'BIG AND STUBBORN', [[-19, 40, 8], [19, 40, 8]], '#ffb04a', d => { d.ff('#4a5a4a', 'M12 -8 L30 -14 L36 6 L34 38 L14 38Z'); d.ff('#6a8464', 'M18 -4 L28 -8 L32 8 L30 26 L18 28Z'); d.ll('#8a94a0', 5, 'M24 -14 Q34 -30 20 -44'); d.f('#c8a03a', 'M-15 -30 L15 -30 L19 0 L16 36 L-16 36 L-19 0Z'); d.f('#26343c', 'M-11 -26 L11 -26 L13 -10 L-13 -10Z'); d.f('!#8ad8e8', 'M-9 -24 L-1 -24 L-2 -13 L-10 -13Z'); for (let i = 0; i < 4; i++) d.f('!#2a2418', `M${-16 + i * 9} 14 L${-12 + i * 9} 14 L${-8 + i * 9} 24 L${-12 + i * 9} 24Z`); d.oo('!#ff4a3a', 24, 34, 2.4, 2.4); d.gg('#ff3a2a', 24, 34, 9); }],
    ],
    aliens: CAST.map(([n, fn], i) => [n, (d, a, u, yell, g) => { g.save(); g.scale(3.5, 3.5); fn(g, a, u, yell); g.restore(); }]),
    bosses: BOSS.map((n, r) => [n, (r * 2 + 1) % CAST.length]),
  };
  const WORLDS = [HOME, ...(typeof JUNK_STORIES === 'undefined' ? [] : JUNK_STORIES), ...(typeof JUNK_WORLDS === 'undefined' ? [] : JUNK_WORLDS)];
  const worldKey = 'pkbrk-' + ID + '-world';
  let wi = Math.max(0, WORLDS.findIndex(w => w.key === loadStore(worldKey, '"home"')));
  const world = () => WORLDS[wi];
  const shipFor = (kitKey, w = world()) => w.ships.find(s => s[2] === kitKey) || w.ships[0];

  // cast lookups. A boss is a drawing of its own, or a creature crowned.
  const frameOf = (t, speed = 1.1) => Math.floor((((t * speed) % 1) + 1) % 1 * FRAMES);
  const swingAt = f => Math.sin(f / FRAMES * TAU);
  const creature = (w, sp) => w.aliens[sp % w.aliens.length];
  const alienFrame = (sp, f, yell, w = world()) => memo(w.key + '|a' + sp + '_' + f + (yell ? 'y' : ''), () => bake(112, (d, g) => creature(w, sp)[1](d, swingAt(f), f / FRAMES, yell, g), tone(w.accent, -0.1).replace(/,1\)$/, ',0.28)')));
  const bossFrame = (n, rank, f, w = world()) => memo(w.key + '|b' + n + '_' + rank + '_' + f, () => bake(300, (d, g) => {
    const B = w.bosses[n], own = typeof B[1] === 'function', a = swingAt(f);
    if (own) B[1](d, a, f / FRAMES, false, g);
    else { warRing(d, a, w.accent); g.save(); g.scale(0.84, 0.84); creature(w, B[1])[1](d, a, f / FRAMES, false, g); g.restore(); }
    if (rank > 1) { g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.42; g.fillStyle = '#28e0ff'; g.fillRect(-60, -60, 120, 120); g.restore(); d.g('#4ae8ff', 0, 0, 52); } // a mythic: the same terror, as its own ghost
  }, tone(w.accent, 0).replace(/,1\)$/, ',0.45)')));
  const elderFrame = (sp, f, w = world()) => memo(w.key + '|e' + sp + '_' + f, () => bake(220, (d, g) => { const a = swingAt(f); warRing(d, a, '#8d98a8'); g.save(); g.scale(0.84, 0.84); creature(w, sp)[1](d, a, f / FRAMES, false, g); g.restore(); }, tone(w.accent, 0).replace(/,1\)$/, ',0.4)')));
  // a refit is bolted ON: form II racks a pair of guns, form III lit pods too
  const shipBake = (w, S, form, f, px) => memo('ship|' + w.key + S[0] + form + '_' + f + '_' + px, () => bake(px, (d, g) => {
    const c = w.accent, live = !S[4].length;
    if (form >= 1 && !live) { d.ll('#d8dee8', 5, 'M36 24 L36 -4'); d.ll('!' + c, 2, 'M36 6 L36 -4'); d.gg(c, 36, -8, 11); }
    if (form >= 2) { d.ff(live ? '#e8c25a' : '#8d98a8', 'M38 4 Q48 8 48 22 L42 32 L37 24Z'); d.oo('!' + c, 43, 17, 2.6, 4); d.gg(c, 43, 17, 14); }
    S[6](d, swingAt(f), f / FRAMES, false, g);
    if (form >= 1 && live) { d.ll('#ffd86a', 2.4, 'M3 -14 Q9 -10 9 -2'); d.gg('#ffd86a', 8, -6, 10); }
  }, tone(c0(w), 0).replace(/,1\)$/, ',0.3)')));
  const c0 = w => w.accent;
  const shipFrame = (S, form, f = 0, px = 320, w = world()) => shipBake(w, S, form, S[6].length > 1 ? f : 0, px);

  // unit id → creature. Realm units walk the cast, so every codex entry is one
  // of the world's own; realm r's ordinary stages fly 2r and 2r+1.
  const spOf = id => id < 100 ? 0 : (((Math.floor(id / 100) - 1) * 2) + Math.floor(Math.max(0, (id % 100) - 1) / 3)) % 18;
  // a small still of one level: the ship, and what it meets there
  function thumb(c, world_, kitKey, lvl) {
    const w = WORLDS[world_], g = c.getContext('2d'), h = c.height, boss = stageIdx(lvl) === 2, put = (img, x, y, s) => g.drawImage(img, x - s / 2, y - s / 2, s, s);
    if (boss) put(bossFrame(regionIdx(lvl), 1, 0, w), c.width * 0.65, h * 0.46, h * 0.95);
    else for (const [x, y] of [[0.52, 0.3], [0.72, 0.18], [0.92, 0.3], [0.62, 0.62], [0.82, 0.62]]) put(alienFrame(stageSlot(lvl), 0, false, w), c.width * x, h * y, h * 0.34);
    put(shipFrame(shipFor(kitKey, w), regionIdx(lvl) < 3 ? 0 : regionIdx(lvl) < 6 ? 1 : 2, 0, 200, w), c.width * 0.22, h * 0.66, h * 0.66);
  }
  function bossOf(id) { // [kind, index] for sentinel / sovereign / mythic ids
    if (id < 100) return null;
    const r = Math.floor(id / 100) - 1, u = id % 100;
    if (u === 80) return ['boss', r % 9, 1];
    if (u === 81) return ['boss', (r + 4) % 9, 2];
    if (u >= 90) return ['elder', (r * 2 + (u - 90) * 5) % 18, 0];
    return null;
  }
  function spriteFor(id, f = 0) {
    if (id >= 10 && id < 64) return shipFrame(shipFor(STARTER_KEYS[Math.floor((id - 10) / 3)]), (id - 10) % 3, f);
    const b = bossOf(id) || (id === 181 ? ['boss', 8, 2] : null);
    return !b ? alienFrame(spOf(Math.max(100, id)), f) : b[0] === 'boss' ? bossFrame(b[1], b[2], f) : elderFrame(b[1], f);
  }

  // shots, blasts, pickups: each a small light baked per world
  const lightBake = (key, w, h, fn) => memo(key, () => { const c = mk(w, h), g = c.getContext('2d'); g.translate(w / 2, h / 2); g.lineCap = g.lineJoin = 'round'; fn(g); return c; });
  const starPath = (g, n, R, r, spin = 0) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const t = spin + i * Math.PI / n, q = i % 2 ? r : R; g.lineTo(Math.sin(t) * q, -Math.cos(t) * q); } g.closePath(); };
  // a player shot, 64×128, nose up; `long` kinds turn with their heading
  const LONG = { beam: 1, laser: 1, arrow: 1 };
  const boltArt = (kind, col) => lightBake('bolt' + kind + col, 64, 128, g => {
    g.globalCompositeOperation = 'lighter';
    const streak = (w, len, y = 0) => { g.save(); g.translate(0, y); g.scale(1, len / w); glowAt(g, col, 0, 0, w); g.restore(); };
    if (LONG[kind]) {
      streak(30, 62); g.strokeStyle = col; g.lineWidth = kind === 'arrow' ? 3 : kind === 'beam' ? 13 : 9; const L = kind === 'arrow' ? 34 : 36; g.beginPath(); g.moveTo(0, L); g.lineTo(0, -L); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = kind === 'arrow' ? 2 : 4.5; g.beginPath(); g.moveTo(0, L - 3); g.lineTo(0, -L + 3); g.stroke();
      if (kind === 'arrow') { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -52); g.lineTo(9, -28); g.lineTo(0, -34); g.lineTo(-9, -28); g.fill(); g.strokeStyle = col; g.lineWidth = 3; for (const y of [24, 32, 40]) { g.beginPath(); g.moveTo(-8, y + 7); g.lineTo(0, y); g.lineTo(8, y + 7); g.stroke(); } }
    } else {
      streak(27, 46, 14); glowAt(g, col, 0, 0, 32); g.globalCompositeOperation = 'source-over';
      if (kind === 'orb') { const q = g.createRadialGradient(-4, -5, 1, 0, 0, 16); q.addColorStop(0, '#ffffff'); q.addColorStop(0.5, col); q.addColorStop(1, tone(col, -0.4)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); }
      else { const n = kind === 'star' ? 5 : 4; g.fillStyle = col; starPath(g, n, kind === 'star' ? 19 : 25, kind === 'star' ? 8.5 : 6); g.fill(); g.fillStyle = '#ffffff'; starPath(g, n, kind === 'star' ? 12 : 17, kind === 'star' ? 5.5 : 3.4); g.fill(); }
    }
  });
  // an enemy shot: a glossy ball, the world's colour, always round and bright
  const orb = (col, big) => lightBake('orb' + col + big, 96, 96, g => { glowAt(g, col, 0, 0, 46); const r = big ? 27 : 23, q = g.createRadialGradient(-r * 0.36, -r * 0.42, 1, 0, 0, r * 1.05); q.addColorStop(0, '#ffffff'); q.addColorStop(0.28, tone(col, 0.45)); q.addColorStop(0.68, col); q.addColorStop(1, tone(col, -0.6)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.lineWidth = 2.4; g.strokeStyle = tone(col, 0.55); g.globalAlpha = 0.8; g.beginPath(); g.arc(0, 0, r - 1, 0, 7); g.stroke(); if (big) { g.globalAlpha = 1; g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, r + 5, 0, 7); g.stroke(); } });
  const dot = col => lightBake('dot' + col, 32, 32, g => { glowAt(g, col, 0, 0, 16); g.fillStyle = tone(col, 0.55); g.beginPath(); g.arc(0, 0, 3.4, 0, 7); g.fill(); });
  const ringArt = col => lightBake('ring' + col, 128, 128, g => { g.strokeStyle = col; for (const [w, a] of [[13, 0.14], [7, 0.3], [2.4, 1]]) { g.lineWidth = w; g.globalAlpha = a; g.beginPath(); g.arc(0, 0, 54, 0, 7); g.stroke(); } });
  const BOOM = 14;
  const boom = f => lightBake('boom' + f, 128, 128, g => {
    const u = (f + 1) / BOOM; let seed = 9001; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.globalCompositeOperation = 'lighter';
    if (u < 0.5) { const r = 22 + u * 60; g.globalAlpha = 1 - u * 1.8; const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, '#ffffff'); q.addColorStop(0.4, '#ffe88a'); q.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
    g.globalAlpha = Math.max(0, 1 - u) ** 0.8;
    for (let i = 0; i < 15; i++) { const a = rnd() * TAU, sp = 14 + rnd() * 40, r = (8 + rnd() * 9) * (1 - u * 0.7), k = 1 - (1 - u) ** 2, x = Math.cos(a) * sp * k, y = Math.sin(a) * sp * k, hot = rnd() > u; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, hot ? '#ffd86a' : '#ff6a1c'); q.addColorStop(1, 'rgba(180,20,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  });
  const flame = col => lightBake('flame' + col, 48, 128, g => { g.globalCompositeOperation = 'lighter'; g.translate(0, -42); g.save(); g.scale(1, 4.2); glowAt(g, col, 0, 4, 22); g.restore(); g.fillStyle = '#ffffff'; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(-5, 24, 0, 46); g.quadraticCurveTo(5, 24, 6, 0); g.quadraticCurveTo(0, -7, -6, 0); g.fill(); });
  // the mean colour of a creature, for its wreckage
  const tint = (sp, w = world()) => memo(w.key + '|t' + sp, () => { const c = mk(8), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(alienFrame(sp, 0, false, w), 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0, n = 1; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; r += d[i] * a; gg += d[i + 1] * a; b += d[i + 2] * a; n += a; } const k = 235 / Math.max(60, r / n, gg / n, b / n); return '#' + [r, gg, b].map(v => Math.min(255, Math.round(v / n * k)).toString(16).padStart(2, '0')).join(''); });

  // the status font: a round, heavy bitmap face, two pixels to a stroke and
  // seven tall. Each glyph is its width, then one hex row per pixel row.
  const FONT = {}; ('A6 1E 33 33 3F 33 33 33|B6 3E 33 33 3E 33 33 3E|C6 1E 33 30 30 30 33 1E|D6 3E 33 33 33 33 33 3E|E6 1F 30 30 3E 30 30 1F|F6 1F 30 30 3E 30 30 30|'
    + 'G6 1F 30 30 37 33 33 1F|H6 33 33 33 3F 33 33 33|I2 3 3 3 3 3 3 3|J6 3 3 3 3 33 33 1E|K6 33 33 36 3C 36 33 33|L6 30 30 30 30 30 30 1F|M8 FE DB DB DB DB DB DB|N6 3E 33 33 33 33 33 33|'
    + 'O6 1E 33 33 33 33 33 1E|P6 3E 33 33 3E 30 30 30|Q6 1E 33 33 33 33 36 1B|R6 3E 33 33 3E 33 33 33|S6 1F 30 30 1E 3 3 3E|T6 3F C C C C C C|U6 33 33 33 33 33 33 1E|V6 33 33 33 33 33 1E C|'
    + 'W8 DB DB DB DB DB DB 7F|X6 33 33 1E C 1E 33 33|Y6 33 33 33 1F 3 3 1E|Z6 3F 3 6 C 18 30 3F|06 1E 33 33 33 33 33 1E|14 6 E 6 6 6 6 F|26 3E 3 3 1E 30 30 3F|36 3E 3 3 1E 3 3 3E|'
    + '46 33 33 33 1F 3 3 3|56 3F 30 30 3E 3 3 3E|66 1E 30 30 3E 33 33 1E|76 3F 3 6 C C C C|86 1E 33 33 1E 33 33 1E|96 1E 33 33 1F 3 3 1E|-4 0 0 0 F 0 0 0| 4 0 0 0 0 0 0 0')
    .split('|').forEach(d => { const [h, ...rows] = [d.slice(0, 2), ...d.slice(3).split(' ')]; FONT[h[0]] = [+h[1], rows.map(r => parseInt(r, 16))]; });
  const FONT_H = 7, glyph = ch => FONT[ch] || FONT[' '];
  const textW = str => { let w = -1; for (const ch of str) w += glyph(ch)[0] + 1; return Math.max(1, w); };
  const textCache = new Map();
  function pixText(str, col) {
    const key = col + str; let c = textCache.get(key); if (c) return c;
    if (textCache.size > 240) textCache.clear(); // the score writes a new string per change
    c = mk(textW(str), FONT_H); const g = c.getContext('2d'); g.fillStyle = col; let at = 0;
    for (const ch of str) { const [w, rows] = glyph(ch); rows.forEach((v, y) => { for (let x = 0; x < w; x++) if (v & (1 << (w - 1 - x))) g.fillRect(at + x, y, 1, 1); }); at += w + 1; }
    textCache.set(key, c); return c;
  }
  function say(str, x, y, px, col, align = 0) { // align: 0 left · 0.5 centre · 1 right
    const c = pixText(str, col), w = c.width * px;
    ctx.imageSmoothingEnabled = false; ctx.drawImage(c, Math.round(x - w * align), Math.round(y), w, FONT_H * px); ctx.imageSmoothingEnabled = true;
    return w;
  }

  // ───────────────────────── WAVES (sim) ─────────────────────────
  // A CURVE is one closed line in a −1..1 box, resampled to even steps, so
  // riders keep their distance and their speed all the way round. Where a
  // curve crosses itself the chain threads through its own gaps.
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
    meander: u => { const k = u / 0.75 * 2 - 1; return u < 0.75 ? [k, -0.24 + Math.sin(k * 7.6) * 0.76] : [1 - (u - 0.75) * 8, 1]; }, // over the hills, home along the valley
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
  // the gap is chosen (2.3 to 4.2 bodies) to thread every crossing, and
  // riders are left out only when no gap can.
  function seatChain(T, want, D) {
    const near = []; // closest two riders `k/256` of the line apart ever come
    for (let k = 0; k <= 128; k++) { let m = 1e9;
      for (let i = 0; i < 256; i++) { const j = (i + k) & 255; m = Math.min(m, Math.hypot(T.xs[i] - T.xs[j], T.ys[i] - T.ys[j])); }
      near.push(m); }
    const apart = d => { const q = (d / T.L) % 1 * 256, k = q > 128 ? 256 - q : q, i = Math.floor(k); return near[i] + ((near[i + 1] ?? near[i]) - near[i]) * (k - i); };
    let best = [1, D * 2, 0];
    for (let n = want; n > 1; n--) {
      const hi = Math.min(D * 4.2, T.L / n);
      for (let s = 0; s <= 30; s++) {
        const gap = hi - (hi - D * 2.3) * s / 30; if (gap < D * 2.2) break;
        let m = 1e9; for (let k = 1; k < n && m > best[2]; k++) m = Math.min(m, apart(k * gap));
        if (m > best[2]) best = [n, gap, m];
      }
      if (best[2] >= D * 1.08) break;
    }
    return best;
  }

  // PICTURES the aliens stand in (one letter = one rider)
  const PICTURES = { // no two riders side by side: every picture is mostly sky
    delta: ['#.#.#.#', '.#.#.#.', '..#.#..', '...#...'],
    saucer: ['..#.#..', '.#.#.#.', '#.#.#.#', '.#...#.'],
    anchor: ['...#...', '..#.#..', '...#...', '#..#..#', '.#...#.', '..#.#..'],
    skull: ['..#.#..', '#.....#', '..#.#..', '#.....#', '.#.#.#.'],
    arrows: ['...#...', '.#...#.', '#..#..#', '.#...#.', '#.....#'],
  };
  // stage → its species' formations, one per flight, in order
  // stage → its flights in order. The first of each is the 1995 wave of that
  // number: line, two rings, block, ellipse, block, long wave, THE SMILE,
  // crossing loops, wings, meander, triangle, drifters, two ovals, block.
  const FLIGHTS = [
    ['zigzag', 'eight'], ['rings', 'snake'],
    ['block', 'ellipse'], ['ellipse', 'heart'],
    ['bricks', 'bowtie'], ['snake', 'rings'],
    ['smile', 'pretzel', 'block', 'eight'], ['eight', 'horseshoe', 'ellipse', 'snake'],
    ['wings', 'diamond', 'rings', 'bricks'], ['meander', 'eight', 'snake', 'bowtie'],
    ['triangle', 'block', 'pretzel', 'heart', 'saucer', 'wings'], ['drift', 'wings', 'star', 'tall8', 'rings', 'anchor'],
    ['ovals', 'bowtie', 'tall8', 'snake'], ['block', 'pretzel', 'anchor', 'eight'],
    ['clover', 'heart', 'star', 'bricks', 'snake', 'wings', 'eight', 'ellipse'], ['saucer', 'tall8', 'smile', 'diamond', 'rings', 'pretzel', 'block', 'horseshoe'],
    ['diamond', 'star', 'arrows', 'eight', 'clover', 'rings', 'triangle', 'heart'], ['smile', 'pretzel', 'wings', 'skull', 'snake', 'star', 'drift', 'arrows'],
  ];
  // the element of each slot's wave: a rule, so it is the same in every world
  const CLAN = ['grass', 'ghost', 'grass', 'fire', 'rock', 'water', 'bug', 'fire', 'normal', 'normal', 'psychic', 'rock', 'fire', 'water', 'fighting', 'ice', 'ice', 'ground'];
  const BREAKS = { smile: 1, triangle: 1, drift: 1 };
  const stageSlot = lvl => (regionIdx(lvl) * 2 + Math.min(1, stageIdx(lvl))) % FLIGHTS.length;
  const alienSize = () => W < 560 ? Math.max(23, Math.min(29, W * 0.064)) : Math.min(38, Math.max(30, Math.min(W * 0.034, H * 0.047)));
  function airspace() {
    const D = alienSize(), wide = Math.min(W - 28, H * 1.25);
    return { D, x0: (W - wide) / 2 + D / 2, x1: (W + wide) / 2 - D / 2, y0: SAFE_T + Math.max(112, H * 0.13) + D / 2, y1: H * (W < 560 ? 0.52 : 0.58) };
  }
  // → [{ path | slot…, off }] for one flight. Spacing is a floor, not a hope:
  // a chain seats what its line holds at 2.3 bodies apart, and no more.
  function formation(kind, want, lvl) {
    const A = airspace(), D = A.D, cx = (A.x0 + A.x1) / 2, cy = (A.y0 + A.y1) / 2, rx = (A.x1 - A.x0) / 2, ry = (A.y1 - A.y0) / 2;
    const v = Math.min(W, 640) * (0.27 + Math.min(0.13, regionIdx(lvl) * 0.016)), out = [];
    const chain = (T, n, dir) => {
      const [seats, gap] = seatChain(T, n, D);
      n = seats;
      for (let i = 0; i < n; i++) out.push({ m: 'path', T, off: -i * gap, v: v * dir }); };
    if (BREAKS[kind]) { // a picture that holds, then falls apart into drifters
      const seat = (x, y) => { const i = out.length, a = 0.7 + i * 2.39996, sp = v * (0.42 + 0.16 * ((i * 7) % 5) / 4); out.push({ m: 'break', x, y, hold: kind === 'drift' ? 0 : 6.5, vx: Math.cos(a) * sp * (Math.abs(Math.cos(a)) < 0.35 ? 2 : 1), vy: Math.sin(a) * sp * 0.6, A }); };
      if (kind === 'smile') {
        const n = Math.max(12, Math.min(16, want + 1)), R = Math.min(ry * 0.98, rx * 0.8, Math.max(D * 3.5, n * D * 1.45 / TAU)), at = (a, k) => seat(cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k);
        for (let i = 0; i < n; i++) at((i + 0.5) / n * TAU, 1);
        for (const s of [-1, 1]) seat(cx + s * R * 0.33, cy - R * 0.32);
        for (const a of [0.82, 1.32, 1.82, 2.32]) at(a, 0.58);
      } else if (kind === 'triangle') {
        const g0 = Math.min(D * 1.7, (A.x1 - A.x0) / 7), h0 = Math.min(D * 1.5, (A.y1 - A.y0) / 4.2);
        for (let i = 0; i < 7; i++) seat(cx + (i - 3) * g0, A.y0);
        for (let r = 1; r < 4; r++) for (const s of r < 3 ? [-1, 1] : [0]) seat(cx + s * (3 - r) * g0, A.y0 + r * h0);
        seat(cx, A.y0 + h0 * 1.25);
      } else for (let i = 0; i < want; i++) seat(A.x0 + (A.x1 - A.x0) * ((i * 0.61803 + 0.1) % 1), A.y0 + (A.y1 - A.y0) * (i + 0.5) / want);
    } else if (kind === 'ovals') {
      const ox = Math.min(rx / 2 - D * 0.7, ry * 0.8);
      for (const s of [-1, 1]) chain(track(CURVES.ellipse, cx + s * (ox + D * 0.7), cy, ox, ry), Math.ceil(want / 2), s);
    } else if (kind === 'rings') {
      const r = Math.min((rx - D * 0.75) / 2, ry * 0.8);
      for (const s of [-1, 1]) chain(track(CURVES.ellipse, cx + s * Math.min(rx - r, r + D * 1.6), cy, r, r), Math.ceil(want / 2), s);
    } else if (kind === 'wings') {
      const n = Math.min(Math.floor(want / 2), Math.floor((A.y1 - A.y0) / (D * 1.7)) + 1), sp = Math.min(D * 2.3, (A.y1 - A.y0) / (n - 1));
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) out.push({ m: 'wings', s, i, cx, y0: A.y0, sp, rx, n });
    } else if (kind === 'block' || kind === 'bricks' || PICTURES[kind]) {
      const pic = PICTURES[kind], cells = [];
      const cols = pic ? pic[0].length : Math.max(4, Math.min(6, Math.floor((A.x1 - A.x0) * 0.8 / (D * 2.5)) + 1)), rows = pic ? pic.length : Math.ceil(want / cols);
      const gx = Math.min(D * (pic ? 1.9 : 2.7), (A.x1 - A.x0) * 0.8 / Math.max(1, cols - 1)), gy = Math.min(D * (pic ? 1.9 : 2.3), (A.y1 - A.y0) * 0.82 / Math.max(1, rows - 1));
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
    if (q.m === 'break') { // sway together, then each one bounces off the edges of the sky
      const s = Math.max(0, t - q.hold), k = Math.min(1, s / 1.2), A = q.A, sway = Math.sin(t * 0.8) * A.D * 0.5 * (1 - k), go = s < 1.2 ? s * s / 2.4 : s - 0.6;
      const bounce = (p, lo, hi) => { const L = hi - lo, m = (((p - lo) % (2 * L)) + 2 * L) % (2 * L); return lo + (m > L ? 2 * L - m : m); };
      return { x: bounce(q.x + sway + q.vx * go, A.x0, A.x1), y: bounce(q.y + q.vy * go, A.y0, A.y1) };
    }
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
  const formationAt = (lvl, n, t) => { const f = FLIGHTS[stageSlot(lvl)]; return n < f.length ? { size: alienSize(), kind: f[n], loose: !!BREAKS[f[n]] && t > (f[n] === 'drift' ? -1 : 6.5), at: formation(f[n], crew(lvl), lvl).map(q => place(q, t)) } : null; };
  const ENTER = 1.15;
  function flightPath(F) {
    const t = (G.encounter ? G.encounter.t : 0) - F.t0, p = place(F.q, Math.max(0, t)), u = (t - F.wait) / ENTER;
    if (u >= 1) { // from sector 2 one rider at a time peels off, swoops at the ship and climbs back
      if (F.beat) { const c = (t - 5 - F.n * 0.5) / F.beat, k = Math.floor(c), w = (c - k) * F.beat / 2.7;
        if (c > 0 && w < 1 && (k * 5) % F.riders === F.i) { const e = Math.sin(Math.PI * w) ** 2; return { x: p.x + (Math.max(30, Math.min(W - 30, W / 2 + (F.i % 3 - 1) * W * 0.3)) - p.x) * e * 0.8, y: p.y + (H * 0.71 - p.y) * e }; } }
      return p;
    }
    if (u <= 0) return { x: F.ex, y: F.ey };
    const k = 1 - Math.pow(1 - u, 2.4);
    return { x: F.ex + (p.x - F.ex) * k, y: F.ey + (p.y - F.ey) * k };
  }
  function launch(kind, sp, want, hull1, lvl, extra) {
    const size = alienSize(), riders = formation(kind, want, lvl), t0 = G.encounter.t, mine = typeof attackElement === 'function' ? attackElement() : null;
    // a wave is ONE element: when it would shrug the pilot's shots off, the
    // whole stage would be a slog, so that wave counts as the pilot's own
    let type = CLAN[sp]; if (mine && typeResists(mine, type)) type = mine;
    const reg = regionIdx(lvl), beat = reg < 1 ? 0 : Math.max(3, 6 - reg * 0.4), chiefs = reg < 2 ? 0 : reg < 4 ? 1 : 2; // captains: bigger, tougher, ringed in gold
    riders.forEach((q, i) => {
      const capt = i < chiefs * 5 && i % 5 === 2, D = size * (capt ? 1.32 : 1), hp = capt ? Math.ceil(hull1 * 2.4) : hull1;
      const left = q.s ? q.s < 0 : q.m === 'path' ? q.v > 0 : i % 2 === 0; // a chain streams in from one side
      const ex = left ? -60 : W + 60, ey = airspace().y0 + (i % 5) * 16;
      G.bricks.push({ bx: ex, by: ey, hx: ex, hy: ey, row: 0, col: i, w: D, h: D * 0.94, hp, maxHp: hp, elite: 0,
        poke: { id: (regionIdx(lvl) + 1) * 100 + 1 + Math.min(1, stageIdx(lvl)) * 3, t: type, n: creature(world(), sp)[0] },
        flash: 0, wobble: i * 0.35, sp, capt, ...extra,
        flight: { kind: 'skin', state: 2, free: true, q, t0, wait: 0.15 + i * 0.07, ex, ey, launch: 0, i, riders: riders.length, beat, phase: i / riders.length, spd: 0, dir: 1,
          cx: W / 2, cy: H * 0.3, rx: W * 0.3, ry: H * 0.15, n: G.encounter.flightN || 0 } });
    });
    return riders.length;
  }
  const crew = lvl => (W < 560 ? 11 : 13) + Math.ceil(regionIdx(lvl) * 0.6); // aliens on screen: few, with room between them
  const moreFlights = lvl => [0, 1, 1, 2, 2, 2, 3, 3, 3][regionIdx(lvl)]; // so the work comes as more waves, never a denser one
  const hull = (lvl, p) => Math.max(1, Math.round((0.9 + Math.floor((lvl - 1) / STAGES) * 0.5 + (regionIdx(lvl) > 5 ? 0.4 : 0)) * p.brickHp));
  function buildWave(lvl, p) {
    G.encounter = { family: 'junkyard', act: actIdx(lvl) + 1, actBeat: 'establish', t: 0, squads: [], attackSq: -1, flightN: 0 };
    launch(FLIGHTS[stageSlot(lvl)][0], stageSlot(lvl), crew(lvl), hull(lvl, p), lvl, {});
    G.reinfBonus = 0;
  }
  function spawnFlight(roundRider) {
    const lvl = G.level, plan = FLIGHTS[stageSlot(lvl)];
    if (!G.encounter) G.encounter = { squads: [], attackSq: -1, t: 0, flightN: 0 };
    const n = G.encounter.flightN = (G.encounter.flightN || 0) + 1;
    launch(plan[n % plan.length], stageSlot(lvl), crew(lvl) - (lvl <= 3 ? 2 : 0), hull(lvl, preset()), lvl, { reinf: true, rnd: roundRider ? 1 : 0 });
    G.fx = G.fy = 0; SFX.roar();
  }

  // ───────────────────────── DRAW HOOKS (render-only) ─────────────────────────
  const still = () => SETTINGS.reduceFlash;
  const lean = () => effectsLevel() >= 2; // the phone is working hard: keep the shapes, drop the garnish
  const stars = []; { let s = 4242; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 74; i++) stars.push([r(), r(), i < 40 ? r() * 0.4 : i < 64 ? 0.4 + r() * 0.35 : 0.8 + r() * 0.2, ['#ffffff', '#b8c4f0', '#8ac0a0', '#c0a08a'][Math.floor(r() * 4)]]); }
  // THE FAR SKY of a world: nearly black, one faint scene low and far away
  const seeded = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
  function moon(g, x, y, r, col) { // a lit ball with a soft halo, not a disc
    g.save(); g.globalAlpha = 0.22; glowAt(g, col, x, y, r * 2.6); g.globalAlpha = 0.5;
    const q = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r); q.addColorStop(0, col); q.addColorStop(0.55, tone(col, -0.45)); q.addColorStop(1, '#05070e'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.globalAlpha = 0.16; g.fillStyle = '#05070e'; for (const [a, b, c] of [[-0.2, -0.45, 0.2], [0.25, 0.1, 0.26], [-0.45, 0.2, 0.14], [0.1, 0.55, 0.12]]) { g.beginPath(); g.arc(x + a * r, y + b * r, c * r, 0, 7); g.fill(); } g.restore();
  }
  const SKIES = {
    open() {},
    nebula(g, w, h, W0) { const r = Math.min(w, h) * 0.15, x = w * 0.82, y = h * 0.3, q = g.createLinearGradient(x - r, y - r, x + r, y + r); q.addColorStop(0, tone(W0.skyCol[1], -0.3)); q.addColorStop(0.75, '#04050a'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = tone(W0.skyCol[0], 0.25); g.globalAlpha = 0.5; g.lineWidth = r * 0.07; g.beginPath(); g.ellipse(x, y, r * 1.7, r * 0.34, -0.3, 0.2, Math.PI - 0.25); g.stroke(); },
    station(g, w, h) { const r = Math.min(w, h) * 0.2, x = w * 0.8, y = h * 0.33, q = g.createLinearGradient(x - r, y - r, x + r * 0.6, y + r * 0.6); q.addColorStop(0, '#2c3340'); q.addColorStop(0.8, '#070a10'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#05070c'; g.fillRect(x - r, y - r * 0.05, r * 2, r * 0.07); g.beginPath(); g.arc(x - r * 0.36, y - r * 0.44, r * 0.24, 0, 7); g.fill(); g.fillStyle = '#1c222c'; g.beginPath(); g.arc(x - r * 0.36, y - r * 0.44, r * 0.1, 0, 7); g.fill();
      const p = g.createRadialGradient(w * 0.3, h * 1.62, h * 0.6, w * 0.3, h * 1.62, h * 0.8); p.addColorStop(0, '#140b05'); p.addColorStop(0.9, '#2b1a0c'); p.addColorStop(0.95, 'rgba(150,90,40,0.25)'); p.addColorStop(1, 'rgba(150,90,40,0)'); g.fillStyle = p; g.fillRect(0, h * 0.7, w, h * 0.3); },
    city(g, w, h) { const rnd = seeded(77); moon(g, w * 0.78, h * 0.2, Math.min(w, h) * 0.09, '#e8ecd8'); for (let k = 0; k < 2; k++) for (let x = -10; x < w;) { const bw = w * (0.05 + rnd() * 0.07), bh = h * (k ? 0.05 + rnd() * 0.13 : 0.12 + rnd() * 0.17); g.fillStyle = k ? '#06080f' : '#0b0f1c'; g.fillRect(x, h - bh, bw + 1, bh); if (rnd() > 0.6) g.fillRect(x + bw * 0.45, h - bh - h * 0.03, 1.5, h * 0.03); g.fillStyle = '#ffd98a'; for (let y = h - bh + 6; y < h - 4; y += 8) for (let q = x + 3; q < x + bw - 3; q += 6) if (rnd() > 0.86) { g.globalAlpha = 0.16 + rnd() * 0.22; g.fillRect(q, y, 2, 2.6); } g.globalAlpha = 1; x += bw; } },
    mountains(g, w, h) { const rnd = seeded(31); glowAt(g, '#ff5a10', w * 0.76, h * 0.8, Math.min(w, h) * 0.42); const ridge = (c, y, amp, n) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= n; i++) g.lineTo(w * i / n, y - (i % 2 ? amp * (0.5 + rnd() * 0.5) : amp * rnd() * 0.35)); g.lineTo(w, h); g.fill(); }; ridge('#120c10', h * 0.9, h * 0.12, 13); g.fillStyle = '#170c0a'; g.beginPath(); g.moveTo(w * 0.55, h); g.lineTo(w * 0.72, h * 0.77); g.lineTo(w * 0.8, h * 0.77); g.lineTo(w * 0.97, h); g.fill(); g.fillStyle = '#ff7a20'; g.globalAlpha = 0.5; g.fillRect(w * 0.725, h * 0.768, w * 0.07, 2); g.globalAlpha = 1; g.fillStyle = '#0c0a10'; g.beginPath(); g.moveTo(w * 0.16, h); g.lineTo(w * 0.185, h * 0.74); g.lineTo(w * 0.17, h * 0.7); g.lineTo(w * 0.19, h * 0.725); g.lineTo(w * 0.21, h * 0.7); g.lineTo(w * 0.2, h * 0.74); g.lineTo(w * 0.225, h); g.fill(); glowAt(g, '#ff8a20', w * 0.19, h * 0.712, Math.min(w, h) * 0.05); ridge('#08070b', h * 0.97, h * 0.08, 17); },
    castle(g, w, h) { const rnd = seeded(12); moon(g, w * 0.2, h * 0.24, Math.min(w, h) * 0.08, '#f4f0d8'); g.fillStyle = '#080c16'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(w * 0.35, h * 0.86, w * 0.6, h * 0.89); g.quadraticCurveTo(w * 0.85, h * 0.87, w, h * 0.95); g.lineTo(w, h); g.fill(); g.fillStyle = '#0c1120'; const tower = (x, tw, th, cone) => { const y = h * 0.9; g.fillStyle = '#0c1120'; g.fillRect(x, y - th, tw, th + 8); g.beginPath(); g.moveTo(x - tw * 0.22, y - th); g.lineTo(x + tw / 2, y - th - cone); g.lineTo(x + tw * 1.22, y - th); g.fill(); g.fillStyle = '#ffc85a'; for (let k = 0; k < 5; k++) { g.globalAlpha = 0.3 + rnd() * 0.4; g.fillRect(x + tw * (0.2 + rnd() * 0.5), y - th * (0.1 + rnd() * 0.8), 1.7, 2.8); } g.globalAlpha = 1; }; const u = Math.min(w, h * 0.8); g.fillRect(w * 0.6, h * 0.86, u * 0.3, h * 0.06); [[0.6, 0.045, 0.1, 0.05], [0.66, 0.06, 0.15, 0.08], [0.74, 0.04, 0.11, 0.05], [0.79, 0.075, 0.19, 0.1], [0.88, 0.045, 0.12, 0.06]].forEach(([x, a, b, c]) => tower(w * x, u * a, u * b, u * c)); },
  };
  let sky = null;
  function farSky() {
    const w = world(), key = w.key + W + 'x' + H; if (sky && sky.key === key) return sky;
    const k = Math.min(1, 900 / Math.max(W, H)), c = mk(W * k, H * k), g = c.getContext('2d'), w1 = c.width, h1 = c.height, m = Math.max(w1, h1);
    g.fillStyle = '#000'; g.fillRect(0, 0, w1, h1);
    if (w.sky !== 'open') [[0.2, 0.24, 0.55, 0], [0.9, 0.62, 0.5, 1], [0.45, 0.95, 0.4, 0]].forEach(([x, y, r, i]) => { g.globalAlpha = 0.5; glowAt(g, w.skyCol[i], w1 * x, h1 * y, m * r); g.globalAlpha = 1; });
    SKIES[w.sky](g, w1, h1, w); c.key = key; return sky = c;
  }
  function backdrop() {
    ctx.drawImage(farSky(), 0, 0, W, H);
    const t = still() ? 0 : G.time, mega = G.megaT > 0 && !still() ? 5 : 1;
    for (const [x, y, z, c] of stars) {
      const v = 3 + z * z * 42, s = z > 0.8 ? 1.9 : z > 0.4 ? 1.3 : 0.9, yy = (y * H + t * v) % H;
      ctx.globalAlpha = 0.3 + z * 0.65; ctx.fillStyle = c; ctx.fillRect(x * W, yy, s, s * (z > 0.8 ? 3 * mega : 1));
    }
    ctx.globalAlpha = 1; return true;
  }
  const blit = (img, x, y, w, h = w) => ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
  const blasts = [], motes = [], seen = new Map();
  let clock = 0, ship = { x: 0, y: 0, vx: 0, trail: [] };
  const windup = br => G.telegraphs.some(t => t.br === br);
  function flyer(br, x, y) {
    if (br.sp == null) return false;
    const f = frameOf(G.time + br.col * 0.09), s = br.w * 1.26, charge = windup(br), rec = seen.get(br) || { x, y, at: G.time };
    const dx = x - rec.x, dy = y - rec.y, fast = Math.hypot(dx, dy) > br.w * 0.16 && Math.hypot(dx, dy) < br.w * 2, img = alienFrame(br.sp, f, br.sp === 1 && (charge || G.time - (br.firedAt ?? -9) < 0.35));
    if (br.capt) { const p = still() ? 1 : 1 + 0.05 * Math.sin(G.time * 5); ctx.globalAlpha = 0.75; blit(ringArt('#ffd23a'), x, y, s * 1.12 * p); ctx.globalAlpha = 1; }
    if (fast && !lean()) for (let k = 2; k > 0; k--) { ctx.globalAlpha = 0.24 / k; blit(img, x - dx * k * 1.5, y - dy * k * 1.5, s); }
    ctx.globalAlpha = 1;
    const since = G.time - (br.firedAt ?? -9), kick = since < 0.16 ? Math.sin(since / 0.16 * Math.PI) * 0.12 : charge ? 0.06 : 0; // a breath in, then the shot
    blit(img, x, y - s * kick * 0.4, s * (1 + kick * 0.5), s * (1 + kick));
    if (charge) { ctx.globalAlpha = 0.55 + 0.35 * Math.sin(G.time * 24); blit(dot(world().orb), x, y + s * 0.3, s * 0.7); ctx.globalAlpha = 1; }
    if (br.flash > 0.3) { ctx.globalAlpha = Math.min(0.95, br.flash); blit(whiteOf(img), x, y, s); ctx.globalAlpha = 1; }
    if (br.maxHp > 1 && br.hp < br.maxHp) { // damage: a short bar in the gun gauge's green and red
      const w = br.w * 0.7, k = Math.max(0, br.hp / br.maxHp);
      ctx.fillStyle = '#e01000'; ctx.fillRect(x - w / 2, y + s * 0.47, w, 2); ctx.fillStyle = '#18e018'; ctx.fillRect(x - w / 2, y + s * 0.47, w * k, 2);
    }
    rec.x = x; rec.y = y; if (!seen.has(br)) seen.set(br, rec);
    return true;
  }
  const whites = new WeakMap();
  const whiteOf = img => { let c = whites.get(img); if (!c) { c = mk(64); const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 64); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); whites.set(img, c); } return c; };
  const puff = (x, y, vx, vy, life, size, col) => { if (motes.length < 120) motes.push({ x, y, vx, vy, t: 0, life, size, col }); };
  function drawBlasts() {
    const now = performance.now(), dt = Math.min(0.05, Math.max(0, (now - clock) / 1000)); clock = now;
    for (const [br, p] of seen) if (br.dead) {
      seen.delete(br); if (blasts.length > 30) continue;
      const col = tint(br.sp); blasts.push({ x: p.x, y: p.y, s: br.w * (br.capt ? 3.2 : 2.3), t0: now, col });
      if (!still() && !lean()) for (let i = 0; i < (br.capt ? 12 : 6); i++) { const a = Math.random() * TAU, v = 50 + Math.random() * 130; puff(p.x, p.y, Math.cos(a) * v, Math.sin(a) * v, 0.4 + Math.random() * 0.4, br.w * 0.34, i % 3 ? col : '#fff0b0'); }
    } else if (seen.size > 80 && !G.bricks.includes(br)) seen.delete(br);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = blasts.length - 1; i >= 0; i--) {
      const b = blasts[i], u = (now - b.t0) / 520; if (u >= 1) { blasts.splice(i, 1); continue; }
      blit(boom(Math.min(BOOM - 1, Math.floor(u * BOOM))), b.x, b.y, b.s);
      if (!still()) { ctx.globalAlpha = (1 - u) ** 2 * 0.6; blit(ringArt(b.col), b.x, b.y, b.s * (0.35 + 0.75 * (1 - (1 - u) ** 3))); ctx.globalAlpha = 1; }
    }
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i]; m.t += dt; if (m.t >= m.life) { motes.splice(i, 1); continue; }
      const drag = 1 - dt * 2.2; m.vx *= drag; m.vy *= drag; m.x += m.vx * dt; m.y += m.vy * dt;
      ctx.globalAlpha = 1 - m.t / m.life; blit(dot(m.col), m.x, m.y, m.size * (1 - 0.5 * m.t / m.life));
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  function pilot(x, y, s, o) {
    const w = world(), S = shipFor(SETTINGS.starter), form = Math.max(0, Math.min(2, (G.starterLvl || 1) - 1));
    const z = o.preview ? s * 1.16 : s * 0.72, img = shipFrame(S, form, frameOf(G.time, 0.9), z > 90 ? 320 : 200), u = z * FIT / 100;
    const T = still() ? 0.5 : Math.sin(G.time * 43) * 0.5 + 0.5, roll = Math.max(-1, Math.min(1, (o.tilt || 0) * 2.2)), pow = o.mega ? 1.7 : 1;
    if (!o.preview) { ship.x = x; ship.y = y; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(roll * 0.13); ctx.scale(1 - Math.abs(roll) * 0.13, 1);
    ctx.globalCompositeOperation = 'lighter';
    for (const [ex, ey, r] of S[4]) { const fw = r * u * 3.4, fh = r * u * (7 + T * 2.4) * pow; ctx.drawImage(flame(S[5]), ex * u - fw / 2, ey * u - fh * 0.08, fw, fh); }
    if (!S[4].length) { ctx.globalAlpha = 0.3 + T * 0.12; blit(dot(S[5]), 0, 0, z * 1.7); ctx.globalAlpha = 1; }
    if (o.mega) { ctx.globalAlpha = 0.75; blit(ringArt(w.accent), 0, 0, z * (1.35 + T * 0.08)); ctx.globalAlpha = 1; }
    ctx.globalCompositeOperation = 'source-over';
    blit(img, 0, 0, z);
    if (!o.preview && o.atk > 0.05 && !still()) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = o.atk; blit(dot(w.shot.col), 0, -z * 0.5, z * 0.9); }
    ctx.restore();
    if (!o.preview && !still() && !lean() && !paused && Math.random() < 0.34) { const e = S[4].length ? S[4][Math.floor(Math.random() * S[4].length)] : [(Math.random() - 0.5) * 60, 20, 5]; puff(x + e[0] * u, y + (e[1] + 14) * u, (Math.random() - 0.5) * 26, 60 + Math.random() * 60, 0.35 + Math.random() * 0.3, z * 0.13, S[5]); }
    return true;
  }
  function bolt(L) {
    if (L.pel || (!L.basic && !L.charged && !L.shape)) return false;
    const S = world().shot, h = L.charged ? Math.max(76, (L.r || 20) * 4.4) : L.heavy ? 54 : 42, kind = S.kind;
    const a = LONG[kind] ? Math.atan2(L.vx || 0, 600) : still() ? 0 : G.time * (L.charged ? 5 : 9);
    ctx.save(); ctx.translate(L.x, L.y); ctx.globalCompositeOperation = 'lighter';
    if (L.charged) { ctx.globalAlpha = 0.8; blit(dot(S.big), 0, 0, h * 1.15); ctx.globalAlpha = 0.65; blit(ringArt(S.big), 0, 0, h * (0.52 + (still() ? 0 : 0.05 * Math.sin(G.time * 30)))); ctx.globalAlpha = 1; }
    if (LONG[kind]) ctx.rotate(a);
    ctx.drawImage(boltArt(kind, L.charged ? S.big : S.col), -h / 4, -h / 2, h / 2, h);
    ctx.restore(); return true;
  }
  // the returning weapon, in the world's metal
  const glaive = col => lightBake('glaive' + col, 56, 56, g => { glowAt(g, col, 0, 0, 27); g.lineWidth = 7; g.strokeStyle = tone(col, -0.45); g.beginPath(); g.arc(0, 0, 15, 0.4, 4.9); g.stroke(); g.lineWidth = 4; g.strokeStyle = col; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(-0.6, -0.8, 15.6, 0.5, 4.8); g.stroke(); });
  const blade = col => lightBake('blade' + col, 64, 64, g => { glowAt(g, col, 0, 0, 30); g.fillStyle = volume(g, '#c0cce8', -12, -26, 14, 26); g.beginPath(); g.moveTo(0, -27); g.quadraticCurveTo(17, -8, 8, 24); g.quadraticCurveTo(4, 4, -9, 1); g.quadraticCurveTo(-3, -10, 0, -27); g.fill(); g.strokeStyle = col; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, -27); g.quadraticCurveTo(17, -8, 8, 24); g.stroke(); });
  function enemyShot(s, kind, col, r) {
    if (s.orbit || s.feather) return false; // boss gadgets keep their own tells
    const big = s.heavy || r > 16, d = Math.max(27, r * (big ? 3.1 : 2.5)) * (still() ? 1 : 1 + 0.05 * Math.sin(G.time * 14 + s.x));
    blit(orb(world().orb, big ? 1 : 0), s.x, s.y, d); return true;
  }
  enemyShot.bare = true; // a plain round ball, no streak behind it
  const actor = br => { const b = br.poke && bossOf(br.poke.id); return b ? spriteFor(br.poke.id, frameOf(G.time + (br.wobble || 0), 0.7)) : null; };
  const VIOLET = '#c040ee', RULE = '#7c1ca4', GREEN = '#22e62a', GOLD = '#ffee22';
  // the status strip: SCORE · WAVE · LIVES · GUN TEMPERATURE over one violet
  // rule. One line where there is room; a phone gives the gun its own line.
  let gauge = 0;
  function hud(BL) {
    const slim = W < 760, px = slim ? 1.5 : 2, x0 = BL.scoreX, x1 = BL.right, gap = 6 * px, y1 = slim ? 11 : 20, y2 = slim ? 32 : y1;
    ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(0, -SAFE_T, W, SAFE_T + HUD_BAR_H); ctx.fillStyle = RULE; ctx.fillRect(0, HUD_BAR_H - 2, W, 2);
    const wide = (label, val) => (textW(label) + textW(val)) * px + gap;
    const pair = (label, val, x) => { say(val, x + say(label, x, y1, px, VIOLET) + gap, y1, px, GREEN); };
    const score = String(Math.floor(G.scoreShown)), wave = String(G.level), lives = String(Math.max(0, G.lives));
    const sw = wide('SCORE', score), ww = wide('WAVE', wave), lw = wide('LIVES', lives), lab = 'GUN TEMPERATURE', gw = textW(lab) * px;
    const bar = slim ? 0 : Math.min(150, (x1 - x0) * 0.16), gx = slim ? x0 : x1 - bar - gap - gw, end = slim ? x1 : gx - 26, livesX = end - lw;
    pair('SCORE', score, x0); pair('WAVE', wave, (x0 + sw + livesX - ww) / 2); pair('LIVES', lives, livesX);
    say(lab, gx, y2, px, VIOLET);
    const bx = gx + gw + gap, w = x1 - bx, h = slim ? 5 : 6, by = y2 + (FONT_H * px - h) / 2; gauge += (Math.min(1, G.heat) - gauge) * 0.3;
    if (G.overheat > 0) say('OVERHEATED', bx, y2, px, Math.floor(G.time * 5) % 2 || still() ? GOLD : '#ff7a00');
    else { ctx.fillStyle = '#0c7a14'; ctx.fillRect(bx, by, w, h); ctx.fillStyle = GREEN; ctx.fillRect(bx, by, w, h - 2); ctx.fillStyle = '#a80c04'; ctx.fillRect(bx, by, w * gauge, h); ctx.fillStyle = '#ff3420'; ctx.fillRect(bx, by, w * gauge, h - 2);
      if (gauge > 0.02) { ctx.globalCompositeOperation = 'lighter'; blit(dot('#ffb04a'), bx + w * gauge, by + h / 2, 18 + gauge * 14); ctx.globalCompositeOperation = 'source-over'; } }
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
    const h = R.h - barH, T = still() ? 0 : t, cx = R.x + R.w / 2, w = WORLDS[Math.floor(T / 4) % WORLDS.length];
    const a = Math.max(22, Math.min(h * 0.26, R.w * 0.12, 52)), sh = Math.max(34, Math.min(h * 0.4, 84));
    ctx.save(); ctx.beginPath(); ctx.rect(R.x, R.y, R.w, R.h); ctx.clip();
    ctx.fillStyle = '#000'; ctx.fillRect(R.x, R.y, R.w, R.h);
    for (const [x, y, z, c] of stars) { ctx.globalAlpha = 0.3 + z * 0.6; ctx.fillStyle = c; const s = z > 0.8 ? 1.7 : 1; ctx.fillRect(R.x + x * R.w, R.y + (y * h + T * (3 + z * 14)) % h, s, s); }
    ctx.globalAlpha = 1;
    const n = Math.max(4, Math.min(7, Math.floor(R.w * 0.86 / (a * 1.7)))), gap = R.w * 0.86 / n, rows = h > a * 6 ? 3 : h > a * 4.2 ? 2 : 1;
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) blit(alienFrame(r, frameOf(T + i * 0.09), false, w), cx + (i - (n - 1) / 2) * gap + Math.sin(T * 0.9 + r * 1.3) * gap * 0.22, R.y + h * 0.2 + r * a * 1.55 + Math.sin(T * 1.4 + i * 0.8) * a * 0.2, a * 1.15);
    const S = w.ships[0], sx = cx + Math.sin(T * 0.7) * R.w * 0.16, sy = R.y + h - sh * 0.56, y0 = R.y + h * 0.2 + (rows - 1) * a * 1.55 + a * 0.8, run = sy - sh * 0.5 - y0;
    if (run > 12) for (let i = 0; i < 2; i++) { const k = (T * 1.1 + i * 0.5) % 1; ctx.drawImage(boltArt(w.shot.kind, w.shot.col), sx - 9, sy - sh * 0.5 - k * run - 18, 18, 36); }
    blit(shipFrame(S, 0, frameOf(T), 200, w), sx, sy, sh * 1.1);
    ctx.restore();
  }

  // ───────────────────────── SKIN ─────────────────────────
  const AF = SKINS.aetherfall;
  const low = s => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  const names = { ...AF.names }, swaps = []; // swaps: AETHERFALL's name → the id that owns its replacement
  const gens = AF.gens.map((g, r) => {
    const base = (r + 1) * 100, tier = t => g.tiers[t].map(([id, ty]) => [id, bossOf(id) ? ty : CLAN[spOf(id)]]);
    for (const t of [1, 2, 3]) for (const [id] of g.tiers[t]) if (bossOf(id)) swaps.push([names[id], () => names[id]]);
    for (const u of [80, 81]) swaps.push([names[base + u], () => names[base + u]]);
    const out = { ...g, accent: '#c43cff', boss: { ...g.boss }, tiers: { 1: tier(1), 2: tier(2), 3: tier(3) } };
    swaps.push([g.boss.n, () => out.boss.n], [g.name, () => out.name]); return out;
  });
  const starterMon = {}, regionIntros = gens.map(() => ({})), treeLexicon = {}, heroPicks = [];
  for (const k of STARTER_KEYS) starterMon[k] = { ...AF.starterMon[k], names: ['', '', ''] };
  const packs = AF.habitatPacks.map((ps, r) => ps.map((p, i) => ({ ...p, get n() { return gens[r].name + ' PACK ' + (i + 1); } })));
  // put a world on: every table below is edited in place, so the whole game
  // (menus, logbook, boss cards) reads the new names at once
  function wear(i, save) {
    wi = i; const w = world();
    for (const k of baked.keys()) if (k[0] !== 's' && k.includes('|') && !k.startsWith(w.key + '|') && !/\|a[012]_/.test(k)) baked.delete(k);
    gens.forEach((g, r) => {
      const base = (r + 1) * 100; g.name = w.zones[r]; g.accent = w.accent; g.boss.n = names[base + 80] = w.bosses[r][0];
      names[base + 81] = 'SPECTRAL ' + w.bosses[(r + 4) % 9][0];
      for (const t of [1, 2, 3]) for (const [id] of g.tiers[t]) { const b = bossOf(id), n = low(creature(w, b ? b[1] : spOf(id))[0]); names[id] = b ? 'Elder ' + n : n + ['', ' II', ' III'][(id % 100 - 1) % 3]; }
      Object.assign(regionIntros[r], { title: w.zones[r], tag: w.name, sub: 'WAVES ' + (r * 3 + 1) + ' TO ' + (r * 3 + 3) });
    });
    for (const k of STARTER_KEYS) { const S = shipFor(k, w); ['', ' MK II', ' MK III'].forEach((n, f) => { names[AF.starterMon[k].ids[f]] = starterMon[k].names[f] = S[1] + n; }); }
    ['arsenal', 'impact', 'prism', 'aegis', 'surge', 'bond'].forEach((k, n) => { treeLexicon[k] = { magic: w.paths[n], tech: w.paths[n], magitech: w.paths[n] }; });
    heroPicks.length = 0; w.ships.forEach((S, n) => heroPicks.push({ key: S[2], tag: S[3], recommended: !n }));
    if (save) saveStore(worldKey, w.key);
    if (typeof SKIN !== 'undefined' && SKIN.id === ID) { _skinStarterCache = null; if (SCREEN_VOICE.flush) SCREEN_VOICE.flush(); }
  }
  const pickTabs = { names: WORLDS.map(w => w.name), colors: WORLDS.map(w => w.accent), get at() { return wi; },
    choose(i) { wear(i, true); SETTINGS.starter = world().ships[0][2]; saveSettings(); } };
  const MUTED = new Set(['veil', 'barriers', 'objective', 'condition', 'arrivalCondition', 'raid', 'recovery', 'surge', 'finalPush', 'bonusFlock', 'dives', 'armor', 'reinforceCard', 'catch']);
  wear(wi);

  adoptAetherfall(ID, {
    gens, names, starterMon, habitatPacks: packs, affinities: false,
    regionIntros, treeLexicon, heroPicks, pickTabs: WORLDS.length > 1 ? pickTabs : null,
    strings: { ...AF.strings, caughtWord: 'LOGGED', creature: 'ALIEN', creatures: 'ALIENS', dexName: 'LOGBOOK', researched: ' ALIENS LOGGED', newEntry: 'NEW! ADDED TO YOUR LOGBOOK · +100 PTS',
      dupEntry: 'ALREADY IN YOUR LOGBOOK · +250 PTS', shinyBang: 'RARE ALIEN!', shinyTag: 'RARE', follows: 'YOUR SHIP FOLLOWS', evolvesIn: 'REFITS IN SECTORS 4 AND 7',
      evolvingLine: from => 'NEW PARTS — ' + from + ' IS REFITTING!', endingTitle: 'ORBIT IS CLEAR', quickHint: 'ALIEN SHOOTER · 27 WAVES', megaBang: 'SURGE!',
      partnerWord: 'SHIP', regionWord: 'SECTOR', rushName: 'BOSS RUSH', rushFoes: 'BOSSES', dossierName: 'BOSSES' },
    junkieItems: {
      arsenal: ['SPARE CELL', 'AIMING LENS', 'TWIN BARREL', 'OILED SERVO'], impact: ['RAM PLATE', 'BLAST CAP', 'HOT RIVETS', 'HEAVY SLUG'],
      prism: ['GLASS SHARD', 'SPOTTER SCOPE', 'BIG BATTERY', 'FULL SPECTRUM'], aegis: ['TIN SHIELD', 'DOUBLE HULL', 'PATCH KIT', 'BUNKER VEST'],
      surge: ['CHARGE COIL', 'FLYWHEEL', 'HOT COIL', 'REDLINE'], bond: ['BOOMERANG', 'RECALL EDGE', 'SPARE BLADE', 'BLADE CROWN'],
    },
    disciplines: { magic: { ...AF.disciplines.magic, name: 'SCOUT' }, tech: { ...AF.disciplines.tech, name: 'WORKHORSE' }, magitech: { ...AF.disciplines.magitech, name: 'BIG IRON' } },
    rosterGroups: ['SCOUTS', 'WORKHORSES', 'BIG IRON'].map((n, i) => ({ n, color: ['#c43cff', '#2be02b', '#ffd21e'][i] })),
    spriteMaker: id => spriteFor(id), retainSpriteIds() {}, spriteCacheStats: () => ({ count: baked.size, decodedBytes: 0 }), worlds: WORLDS, wear, thumb,
    // the original has none of these; the waves ARE the game here
    introMute: { has: k => MUTED.has(k) || (k === 'matchups' && !G.gauntlet && !G.finale) }, // one element per wave, never one that resists you: nothing to read until a boss
    quietStages: true, waveFire: lvl => 1.6 + Math.max(0, regionIdx(lvl) - 1) * 0.16, fixedShip: true, bareShip: true, formationAt, moreFlights, buildWave, spawnFlight, flightPath,
    art: { backdrop, alien: flyer, actor, pilot, bolt, enemyShot, glaive, blade, hud, overlay }, cover,
  });

  if (SKIN.id !== ID) return;
  const EF = AF.elementFamilies;
  for (const t of Object.keys(EF.of)) TYPE_COLORS[t] = EF.fams[EF.of[t]].color;
  PATHS.surge.name = 'CRESCENDO';
  applyLexicon([PATHS, STARTER_KIT, STACK_ITEMS, AFFINITIES, SECRET_UPGRADES, WEB_MERGES, WEB_BRIDGES, WEB_FUSIONS, WEB_APEXES, WEB_SATELLITES, CHEAT_ITEMS, MODES]);
  const jm = MODES.find(m => m.key === 'junkie');
  if (jm) Object.assign(jm, { desc: 'ALIEN SHOOTER', summary: ['Clear 27 waves of tiny, fast aliens', 'and watch your gun temperature.'], lines: ['SLIDE · SHOOT · DODGE', 'TAP TO FIRE · HOLD FOR A BIG SHOT'] });
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  swaps.sort((a, b) => b[0].length - a[0].length);
  installScreenVoice([
    [/BALLS BURN THROUGH BLOCKS/g, 'SHOTS BURN THROUGH ALIENS'], [/BARRIER PROTECTS THE FLOOR/g, 'SOAKS UP THE NEXT HIT'], [/\bRUNIC\b/g, 'TWIN'],
    ...swaps.flatMap(([a, b]) => [[new RegExp(esc(a.toUpperCase()), 'g'), () => b().toUpperCase()], [new RegExp(esc(a), 'g'), b]]),
    [/ CAUGHT!/g, ' BAGGED!'], [/\bSUB-LEGENDARIES\b/g, 'CAPTAINS'], [/\bLEGENDARY\b/g, 'BOSS'], [/\bSECRET MYTHICAL\b/g, 'SECRET BOSS'], [/\bMYTHICAL\b/g, 'FINAL BOSS'], [/\bSIBYLS\b/g, 'WARDENS'], [/\bSIBYL\b/g, 'WARDEN'],
    [/\bAETHERFALL\b/g, 'ORBIT JUNKIE'], [/\bAETHERKIN\b/g, 'ALIENS'], [/\bAETHER SURGE\b/g, () => world().mega], [/\bSURGE\b/g, () => world().mega], [/\bAETHER FORGE\b/g, 'SCRAPYARD'],
    [/\bFORGE\b/g, 'SCRAPYARD'], [/\bAETHER\b/g, 'JUNK'], [/\bSOVEREIGNS\b/g, 'BOSSES'], [/\bSOVEREIGN\b/g, 'BOSS'], [/\bREALMS\b/g, 'SECTORS'], [/\bREALM\b/g, 'SECTOR'],
    [/\bVESSELS\b/g, 'SHIPS'], [/\bVESSEL\b/g, 'SHIP'], [/\bCODEX\b/g, 'LOGBOOK'], [/\bRELICS\b/g, 'PARTS'], [/\bRELIC\b/g, 'PART'],
  ]);
  document.title = 'ORBIT JUNKIE';
})();
