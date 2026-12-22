'use strict';
// ============================================================
//  KI WORLD — KI STORM's nine worlds and everything made of ki: the hero's
//  aura, blasts, the giant beam, enemy energy balls, razor discs, pickups.
//  Installs the SKIN.art hooks as KiArt.hooks (contract in js/skin.js).
//
//  Render-only. Every gradient lives in a bake (keyed, bounded); a frame is
//  drawImage plus a few plain strokes. Bakes use KiArt.rng, never gameRand().
// ============================================================
(() => {
  const { mk, rng, shade, poly, oval, trace, star, frame, STEPS, INK } = KiArt;
  const TAU = Math.PI * 2;
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1, 7), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const vgrad = (q, y0, y1, stops) => { const g = q.createLinearGradient(0, y0, 0, y1); stops.forEach(([k, c]) => g.addColorStop(k, c)); return g; };
  const halo = (q, x, y, r, c, a = 1) => { const g = q.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0)); q.fillStyle = g; q.fillRect(x - r, y - r, r * 2, r * 2); };

  // ---------- scenery kit (all sizes in units of u = screen height / 100) ----------
  function mesa(q, x, y, w, h, c) {
    if (w > h * 1.35) { x += (w - h * 1.35) / 2; w = h * 1.35; } // a wide screen gets the same rock, not a flat one
    const d = shade(c, -0.24), l = shade(c, 0.2);
    poly(q, [[x, y], [x + w * 0.12, y - h * 0.68], [x + w * 0.05, y - h * 0.96], [x + w * 0.5, y - h * 1.05, x + w * 0.95, y - h * 0.96], [x + w * 0.87, y - h * 0.6], [x + w, y]], c, 0);
    poly(q, [[x + w * 0.62, y], [x + w * 0.56, y - h * 0.6], [x + w * 0.62, y - h * 1.0], [x + w * 0.95, y - h * 0.96], [x + w * 0.87, y - h * 0.6], [x + w, y]], d, 0);
    poly(q, [[x + w * 0.05, y - h * 0.96], [x + w * 0.5, y - h * 1.05, x + w * 0.95, y - h * 0.96], [x + w * 0.5, y - h * 0.9, x + w * 0.05, y - h * 0.96]], l, 0);
    q.strokeStyle = d; q.lineWidth = Math.max(1, w * 0.014);
    for (const k of [0.32, 0.55, 0.78]) { trace(q, [[x + w * 0.1, y - h * k], [x + w * 0.36, y - h * (k - 0.05), x + w * 0.6, y - h * k]]); q.stroke(); }
  }
  function hill(q, W, y, amp, c, seed, H) {
    const r = rng(seed); q.beginPath(); q.moveTo(0, H); q.lineTo(0, y);
    const n = 5; for (let i = 0; i < n; i++) { const x0 = W * i / n, x1 = W * (i + 1) / n; q.quadraticCurveTo((x0 + x1) / 2, y - amp * (0.4 + r() * 1.2), x1, y + amp * (r() - 0.5) * 0.5); }
    q.lineTo(W, H); q.closePath(); q.fillStyle = c; q.fill();
  }
  function lampcap(q, x, y, h, r, cap) { // a giant marsh mushroom, lit from under its cap
    halo(q, x, y - h, r * 3.4, '#ffd08a', 0.6);
    poly(q, [[x - r * 0.16, y], [x - r * 0.3, y - h * 0.5, x - r * 0.12, y - h], [x + r * 0.16, y - h], [x + r * 0.02, y - h * 0.5, x + r * 0.22, y]], '#e8d8c0', r * 0.07);
    poly(q, [[x - r, y - h], [x, y - h + r * 0.42, x + r, y - h], [x, y - h - r * 0.12, x - r, y - h]], '#ffe2a0', r * 0.06);
    poly(q, [[x - r * 1.05, y - h], [x - r * 0.8, y - h - r * 1.15, x + r * 0.1, y - h - r * 1.1], [x + r * 0.9, y - h - r, x + r * 1.05, y - h], [x, y - h - r * 0.26, x - r * 1.05, y - h]], cap, r * 0.08);
    for (const [i, j, k] of [[-0.5, 0.55, 0.14], [0.1, 0.8, 0.18], [0.55, 0.45, 0.12]]) oval(q, x + r * i, y - h - r * j, r * k, r * k * 0.8, '#ffe9c0', 0);
  }
  function tent(q, x, y, r, c) { // a striped traveller's tent with a pennant
    poly(q, [[x - r, y], [x - r * 0.3, y - r * 0.6, x, y - r * 1.2], [x + r * 0.3, y - r * 0.6, x + r, y]], c, r * 0.07); poly(q, [[x + r * 0.2, y], [x, y - r * 1.2], [x + r * 0.3, y - r * 0.6, x + r, y]], shade(c, -0.28), 0);
    for (const k of [-0.62, 0.62]) poly(q, [[x + r * (k - 0.13), y], [x, y - r * 1.2], [x + r * (k + 0.13), y]], '#f2e2c0', 0); poly(q, [[x - r * 0.24, y], [x, y - r * 0.7], [x + r * 0.24, y]], '#3a2430', r * 0.05);
    trace(q, [[x, y - r * 1.2], [x, y - r * 1.7]]); q.strokeStyle = INK; q.lineWidth = r * 0.08; q.stroke(); poly(q, [[x, y - r * 1.7], [x + r * 0.5, y - r * 1.55], [x, y - r * 1.4]], '#3a8a86', r * 0.05);
  }
  function wreck(q, x, y, u) { // a raider sky-barge, nose down in the sand
    q.fillStyle = 'rgba(60,24,14,.4)'; q.beginPath(); q.ellipse(x + u * 2, y + u * 0.6, u * 11, u * 1.8, 0, 0, TAU); q.fill();
    q.save(); q.translate(x, y); q.rotate(-0.16);
    poly(q, [[-u * 7, -u * 0.4], [u * 7, -u * 2.6], [u * 9.5, -u * 5.4], [u * 2, -u * 4.6], [-u * 6, -u * 3.4]], '#5a3a4a', u * 0.3); poly(q, [[-u * 7, -u * 0.4], [u * 7, -u * 2.6], [u * 8.2, -u * 3.9], [-u * 6.6, -u * 1.8]], '#3e2836', 0);
    for (const i of [-3.6, -0.6, 2.4]) oval(q, u * i, -u * (2.7 + i * 0.13), u * 0.55, u * 0.55, '#ffb35c', u * 0.16);
    trace(q, [[0, -u * 4.4], [-u * 1.6, -u * 12]]); q.strokeStyle = INK; q.lineWidth = u * 0.6; q.stroke(); poly(q, [[-u * 1.5, -u * 11.6], [u * 5.6, -u * 9.6], [u * 3.4, -u * 8.4], [u * 5, -u * 6.6], [-u * 0.7, -u * 6]], '#a8323a', u * 0.26);
    q.restore();
  }
  function tower(q, x, y, w, h, c, o = {}) {
    const r = rng((x * 13 + h * 7) | 0), d = shade(c, -0.3);
    const top = o.broken ? [[x, y - h * (0.8 + r() * 0.1)], [x + w * 0.25, y - h], [x + w * 0.45, y - h * 0.86], [x + w * 0.7, y - h * 0.95], [x + w, y - h * 0.72]] : o.round ? [[x, y - h + w * 0.4], [x, y - h, x + w * 0.5, y - h], [x + w, y - h, x + w, y - h + w * 0.4]] : [[x, y - h], [x + w, y - h]];
    poly(q, [[x, y], ...top, [x + w, y]], c, 0);
    q.save(); trace(q, [[x, y], ...top, [x + w, y]]); q.closePath(); q.clip(); q.fillStyle = d; q.fillRect(x + w * 0.62, y - h, w, h);
    const s = Math.max(2, w * 0.13); for (let j = y - h + s * 2; j < y; j += s * 2.1) for (let i = x + s * 0.7; i < x + w - s * 0.6; i += s * 1.7) if (r() < (o.lit ?? 0.4)) { q.fillStyle = o.win ? o.win[(r() * o.win.length) | 0] : '#ffe9a0'; q.globalAlpha = 0.5 + r() * 0.5; q.fillRect(i, j, s * 0.8, s); }
    q.restore();
  }
  function cloud(q, x, y, s, c, a) { q.globalAlpha = a; q.fillStyle = c; for (const [i, j, r] of [[0, 0, 22], [25, 5, 17], [-27, 6, 16], [47, 10, 10], [-48, 11, 9], [10, -9, 15]]) { q.beginPath(); q.ellipse(x + i * s, y + j * s, r * s * 1.25, r * s * 0.72, 0, 0, TAU); q.fill(); } q.globalAlpha = 1; }
  function planet(q, x, y, r, c, o = {}) {
    q.save(); q.beginPath(); q.arc(x, y, r, 0, TAU); q.clip(); q.fillStyle = c; q.fillRect(x - r, y - r, r * 2, r * 2);
    for (let i = 0; i < 5; i++) { q.fillStyle = i % 2 ? shade(c, 0.16) : shade(c, -0.14); q.beginPath(); q.ellipse(x, y - r + r * 0.42 * i, r * 1.2, r * 0.14, -0.16, 0, TAU); q.fill(); }
    q.fillStyle = 'rgba(8,4,24,.5)'; q.beginPath(); q.arc(x + r * 0.42, y + r * 0.34, r * 1.02, 0, TAU); q.rect(x + r * 3, y - r * 2, -r * 6, r * 4); q.fill('evenodd'); q.restore();
    if (o.ring) { q.strokeStyle = o.ring; q.lineWidth = r * 0.12; q.beginPath(); q.ellipse(x, y, r * 1.7, r * 0.42, -0.25, 0.1, Math.PI * 0.98); q.stroke(); }
  }
  function rock(q, x, y, r, c, seed) { // a floating shard: flat top, ragged keel
    const k = rng(seed); const pts = [[x - r, y], [x - r * 0.4, y - r * 0.24 * k()], [x + r * 0.5, y - r * 0.2], [x + r, y + r * 0.05], [x + r * 0.5, y + r * (0.4 + 0.2 * k())], [x + r * 0.1, y + r * (0.8 + 0.4 * k())], [x - r * 0.45, y + r * 0.5]];
    poly(q, pts, c, 0); poly(q, [pts[3], pts[4], pts[5], [x + r * 0.2, y + r * 0.1]], shade(c, -0.35), 0); poly(q, [pts[0], pts[1], pts[2], pts[3], [x, y + r * 0.12]], shade(c, 0.22), 0);
  }
  const speckle = (q, W, y0, y1, c, n, seed) => { const r = rng(seed); q.fillStyle = c; for (let i = 0; i < n; i++) { const t = r(), y = y0 + (y1 - y0) * t; q.fillRect(r() * W, y, 4 + t * 16, 1 + t * 2.4); } };

  // ---------- nine painters: (q, W, H, u, horizon y, world, stage) ----------
  const PAINT = [
    (q, W, H, u, hz) => { // 1 MESA FRONTIER
      halo(q, W * 0.78, H * 0.2, u * 26, '#fff6d0', 0.75); oval(q, W * 0.78, H * 0.2, u * 4.4, u * 4.4, '#fffbe6', 0);
      for (const [x, w, h] of [[-0.06, 0.34, 15], [0.3, 0.22, 10], [0.74, 0.36, 18]]) mesa(q, W * x, hz + u, W * w, u * h, '#d99a78');
      for (const [x, w, h] of [[0.12, 0.28, 23], [0.58, 0.22, 17], [0.9, 0.3, 26], [-0.2, 0.3, 28]]) mesa(q, W * x, hz + u * 3, W * w, u * h, '#c9703c');
      q.fillStyle = vgrad(q, hz, H, [[0, '#e0a060'], [0.4, '#c47a42'], [1, '#6f3a22']]); q.fillRect(0, hz + u * 2, W, H);
      q.strokeStyle = 'rgba(80,34,18,.45)'; q.lineWidth = u * 0.24; const r = rng(4); for (let i = 0; i < 16; i++) { const x = r() * W, y = hz + u * 5 + r() * (H - hz); trace(q, [[x, y], [x + u * 4, y + u * 0.8], [x + u * 6, y - u * 0.4], [x + u * 9, y + u]]); q.stroke(); }
      wreck(q, W * 0.2, hz + u * 9, u);
      tent(q, W * 0.84, hz + u * 9, u * 3.6, '#c8505a'); tent(q, W * 0.95, hz + u * 11, u * 2.8, '#d8983a');
      for (const [x, y, s] of [[0.03, 20, 5], [0.95, 23, 7], [0.5, 30, 4]]) rock(q, W * x, hz + u * y, u * s, '#8d4a2a', (x * 99) | 0);
    },
    (q, W, H, u, hz) => { // 2 LANTERN MARSH — dusk water under giant lit mushrooms
      halo(q, W * 0.26, H * 0.2, u * 20, '#ffd8b0', 0.45); oval(q, W * 0.26, H * 0.2, u * 3.6, u * 3.6, '#ffe9d0', 0); oval(q, W * 0.26 + u * 1.5, H * 0.2 - u * 0.6, u * 3.2, u * 3.2, '#22305a', 0);
      hill(q, W, hz - u * 6, u * 7, '#3a4a78', 21, H); hill(q, W, hz - u * 1.5, u * 5, '#2a3a5c', 22, H);
      q.fillStyle = vgrad(q, hz, H, [[0, '#c88a86'], [0.2, '#3f5a78'], [1, '#101c30']]); q.fillRect(0, hz + u * 2, W, H); speckle(q, W, hz + u * 3, H, 'rgba(255,214,150,.4)', 46, 7);
      const bank = (x, y, w, c) => poly(q, [[W * (x - w), y + u * 5], [W * (x - w * 0.6), y - u * 1.4, W * x, y], [W * (x + w * 0.6), y - u * 1.2, W * (x + w), y + u * 5], [W * x, y + u * 9, W * (x - w), y + u * 5]], c, 0);
      bank(0.02, hz + u * 8, 0.34, '#2f4a44'); bank(1, hz + u * 10, 0.38, '#2a443f'); bank(0.4, hz + u * 27, 0.26, '#1f3632');
      for (const [x, y, h, r, c] of [[0.05, 11, 15, 5, '#c8485a'], [0.19, 11.5, 7, 2.8, '#d8683a'], [0.94, 13, 19, 6, '#8a4ab0'], [0.8, 15, 9, 3.4, '#c8485a'], [0.35, 30, 7, 3, '#d8683a'], [0.45, 31, 4, 1.8, '#8a4ab0']]) lampcap(q, W * x, hz + u * y, u * h, u * r, c);
      const r = rng(9); for (let i = 0; i < 26; i++) { const x = r() < 0.5 ? r() * W * 0.24 : W - r() * W * 0.26, y = hz + u * (13 + r() * 6); trace(q, [[x, y], [x + u * 0.4, y - u * 3, x + u * (r() - 0.3) * 2, y - u * (4 + r() * 3)]]); q.strokeStyle = '#4a6a52'; q.lineWidth = u * 0.3; q.stroke(); }
    },
    (q, W, H, u, hz) => { // 3 TOURNAMENT ISLE — sunset over the sea
      halo(q, W * 0.5, hz - u * 4, u * 34, '#ffe9a0', 0.8); oval(q, W * 0.5, hz - u * 3, u * 6, u * 6, '#fff3c0', 0);
      q.fillStyle = vgrad(q, hz, H, [[0, '#e88a6a'], [0.25, '#3f7a9a'], [1, '#0f2f5a']]); q.fillRect(0, hz, W, H);
      q.fillStyle = 'rgba(255,236,170,.5)'; for (let i = 0; i < 12; i++) { const w = u * (9 - i * 0.4); q.fillRect(W * 0.5 - w / 2 + Math.sin(i * 2) * u, hz + u * (0.6 + i * 1.1), w, u * 0.32); }
      speckle(q, W, hz + u * 2, H, 'rgba(255,230,210,.26)', 46, 11);
      const cx = W * 0.5, y = hz + u * 15, w = Math.min(W * 0.42, u * 34); // the stone ring
      poly(q, [[cx - w, y], [cx - w * 0.72, y - u * 5], [cx + w * 0.72, y - u * 5], [cx + w, y], [cx + w, y + u * 3], [cx - w, y + u * 3]], '#a8917a', 0); poly(q, [[cx - w, y], [cx - w * 0.72, y - u * 5], [cx + w * 0.72, y - u * 5], [cx + w, y]], '#f0dfc2', 0);
      q.strokeStyle = 'rgba(120,90,70,.6)'; q.lineWidth = u * 0.2; for (let i = 1; i < 8; i++) { const k = i / 8 * 2 - 1; trace(q, [[cx + w * k, y], [cx + w * 0.72 * k, y - u * 5]]); q.stroke(); } for (const k of [0.3, 0.62]) { const ww = w * (1 - 0.28 * k); trace(q, [[cx - ww, y - u * 5 * k], [cx + ww, y - u * 5 * k]]); q.stroke(); }
      const pag = (x, y, s) => { for (let i = 0; i < 3; i++) { const yy = y - s * i * 1.5, ww = s * (1.7 - i * 0.36); q.fillStyle = '#f3e6cc'; q.fillRect(x - ww * 0.55, yy - s, ww * 1.1, s); poly(q, [[x - ww, yy - s * 0.86], [x - ww * 0.5, yy - s * 1.1, x - ww * 0.4, yy - s * 1.5], [x + ww * 0.4, yy - s * 1.5], [x + ww * 0.5, yy - s * 1.1, x + ww, yy - s * 0.86]], '#c23a2a', 0); } };
      hill(q, W * 0.34, hz + u * 3, u * 4, '#2f5a4a', 3, hz + u * 7); pag(W * 0.12, hz + u * 2.4, u * 3.6);
      for (const [x, y, s] of [[0.93, 16, 13], [0.82, 9, 9], [0.03, 24, 12]]) { const X = W * x, Y = hz + u * y; q.strokeStyle = '#5a3a2a'; q.lineWidth = u * 0.9; trace(q, [[X, Y], [X - u * 1.5, Y - u * s * 0.5, X + u, Y - u * s]]); q.stroke(); for (let i = 0; i < 7; i++) { const a = Math.PI * (1.02 + i * 0.16); poly(q, [[X + u, Y - u * s], [X + u + Math.cos(a) * u * 3, Y - u * s + Math.sin(a) * u * 3, X + u + Math.cos(a) * u * 6, Y - u * s + Math.sin(a) * u * 2.4 + u * 2], [X + u + Math.cos(a) * u * 2.4, Y - u * s + Math.sin(a) * u * 1.4, X + u, Y - u * s]], i % 2 ? '#2f7a4a' : '#256040', 0); } }
    },
    (q, W, H, u, hz) => { // 4 IRON CITY
      const r = rng(41); halo(q, W * 0.3, hz, u * 34, '#ffb060', 0.6);
      for (let i = 0; i < 9; i++) tower(q, W * (i * 0.125 - 0.04), hz + u * 2, W * 0.1 + u, u * (12 + r() * 14), '#7a5a5c', { broken: i % 3 === 0, lit: 0.12 });
      for (const [x, w, h] of [[-0.04, 0.17, 33], [0.2, 0.12, 19], [0.7, 0.13, 22], [0.86, 0.2, 37]]) tower(q, W * x, hz + u * 5, W * w, u * h, '#4a3d4a', { broken: h > 21, lit: 0.2, win: ['#ffb35c', '#ff7a4a'] });
      for (const [x, y, s] of [[0.27, 0.36, 1.2], [0.76, 0.3, 1.6], [0.07, 0.2, 1.3]]) for (let i = 0; i < 4; i++) cloud(q, W * x + i * u * 2.4, H * y - i * u * 3.4, u * 0.075 * s * (1 + i * 0.4), '#2c2028', 0.26);
      q.fillStyle = vgrad(q, hz, H, [[0, '#6a5450'], [0.4, '#463a42'], [1, '#1f1a26']]); q.fillRect(0, hz + u * 4, W, H);
      poly(q, [[W * 0.42, hz + u * 4], [W * 0.54, hz + u * 4], [W * 0.86, H], [W * 0.1, H]], '#38313c', 0); q.fillStyle = '#e8c04a'; for (let i = 0; i < 6; i++) { const t = i / 6; q.fillRect(W * 0.48 - u * (0.2 + t * 0.6), hz + u * (6 + t * t * 34 + t * 4), u * (0.4 + t * 1.2), u * (1 + t * 3)); }
      q.fillStyle = 'rgba(16,10,18,.6)'; for (const [x, y, a] of [[0.72, 13, 9], [0.2, 20, 12]]) { q.beginPath(); q.ellipse(W * x, hz + u * y, u * a, u * a * 0.26, 0, 0, TAU); q.fill(); }
      for (let i = 0; i < 16; i++) rock(q, r() * W, hz + u * (7 + r() * 28), u * (1 + r() * 2.6), '#5c4a50', i + 5);
    },
    (q, W, H, u, hz) => { // 5 NEON CAPITAL
      const r = rng(52); halo(q, W * 0.5, hz, u * 44, '#ff4fa8', 0.5);
      for (let i = 0; i < 11; i++) tower(q, W * (i * 0.1 - 0.05), hz + u * 3, W * 0.09, u * (14 + r() * 20), '#33205a', { lit: 0.35, win: ['#ff7ac0', '#7ae0ff'], round: i % 3 === 1 });
      for (const [x, w, h] of [[-0.05, 0.19, 42], [0.16, 0.12, 24], [0.74, 0.12, 28], [0.87, 0.2, 45]]) tower(q, W * x, hz + u * 7, W * w, u * h, '#191434', { lit: 0.5, win: ['#ffe04a', '#5affe0', '#ff4fa8'], round: h > 40 });
      const sign = (x, y, w, h, c) => { halo(q, x + w / 2, y + h / 2, Math.max(w, h), c, 0.5); q.strokeStyle = c; q.lineWidth = u * 0.4; q.strokeRect(x, y, w, h); q.fillStyle = c; for (let i = 0; i < 3; i++) { star(q, x + w / 2, y + h * (0.22 + i * 0.28), w * 0.3, w * 0.13); q.fill(); } };
      sign(W * 0.05, hz - u * 24, u * 3.4, u * 11, '#ff4fa8'); sign(W * 0.93, hz - u * 27, u * 3, u * 10, '#5affe0');
      q.fillStyle = vgrad(q, hz, H, [[0, '#3a1f5a'], [0.35, '#1c1638'], [1, '#0a0818']]); q.fillRect(0, hz + u * 6, W, H);
      for (let i = -6; i <= 6; i++) { q.strokeStyle = 'rgba(255,79,168,.34)'; q.lineWidth = u * 0.18; trace(q, [[W * 0.5 + i * W * 0.05, hz + u * 6], [W * 0.5 + i * W * 0.3, H]]); q.stroke(); } for (let i = 0; i < 8; i++) { const y = hz + u * 6 + i * i * u * 0.62; trace(q, [[0, y], [W, y]]); q.strokeStyle = 'rgba(90,255,224,.26)'; q.stroke(); }
    },
    (q, W, H, u, hz) => { // 6 THE GENE LAB
      const tank = (x, y, w, h, c, body) => { q.fillStyle = '#13262c'; q.fillRect(x - w * 0.6, y, w * 1.2, u * 2); q.fillRect(x - w * 0.56, y - h - u * 1.6, w * 1.12, u * 2); const g = q.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, rgba(c, 0.75)); g.addColorStop(0.28, rgba('#ffffff', 0.5)); g.addColorStop(0.45, rgba(c, 0.5)); g.addColorStop(1, rgba(shade(c, -0.5), 0.85)); q.fillStyle = g; q.fillRect(x - w / 2, y - h, w, h);
        if (body) { q.fillStyle = 'rgba(8,30,34,.72)'; oval(q, x, y - h * 0.72, w * 0.15, w * 0.17, 'rgba(8,30,34,.72)', 0); q.beginPath(); q.ellipse(x, y - h * 0.44, w * 0.18, h * 0.2, 0, 0, TAU); q.fill(); q.fillRect(x - w * 0.13, y - h * 0.32, w * 0.1, h * 0.24); q.fillRect(x + w * 0.03, y - h * 0.32, w * 0.1, h * 0.2); } q.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 7; i++) { q.beginPath(); q.arc(x + Math.sin(i * 7) * w * 0.3, y - h * (0.1 + i * 0.13), w * 0.03 + i % 2 * w * 0.02, 0, TAU); q.fill(); } };
      q.strokeStyle = '#123a40'; for (let i = 0; i < 9; i++) { q.lineWidth = u * (1.4 + i % 3); trace(q, [[W * i / 8, 0], [W * i / 8 + Math.sin(i * 3) * u * 4, H * 0.2], [W * i / 8 + Math.sin(i * 3) * u * 4, hz]]); q.stroke(); }
      halo(q, W * 0.5, hz - u * 8, u * 40, '#8affb0', 0.5);
      for (let i = 0; i < 8; i++) tank(W * (0.06 + i * 0.126), hz + u * 2, u * 4.4, u * 13, '#5ad8a0', i % 2);
      for (const [x, h] of [[0.03, 30], [0.97, 32]]) tank(W * x, hz + u * 9, u * 11, u * h, '#7affc0', 1);
      q.fillStyle = vgrad(q, hz, H, [[0, '#2f6a68'], [0.4, '#1c444a'], [1, '#0a1c22']]); q.fillRect(0, hz + u * 4, W, H);
      q.strokeStyle = 'rgba(140,255,200,.22)'; q.lineWidth = u * 0.2; for (let i = -6; i <= 6; i++) { trace(q, [[W * 0.5 + i * W * 0.07, hz + u * 4], [W * 0.5 + i * W * 0.34, H]]); q.stroke(); } for (let i = 0; i < 7; i++) { const y = hz + u * 4 + i * i * u * 0.8; trace(q, [[0, y], [W, y]]); q.stroke(); }
      const g = u * 7; halo(q, W * 0.5, hz + u * 14, g * 2.4, '#7affc0', 0.55); q.strokeStyle = '#b8ffe0'; q.lineWidth = u * 0.4; for (const k of [1, 0.66]) { q.beginPath(); q.ellipse(W * 0.5, hz + u * 14, g * k * 1.7, g * k * 0.5, 0, 0, TAU); q.stroke(); }
    },
    (q, W, H, u, hz) => { // 7 THE OTHERWORLD — a lantern stair climbing to a gate in the clouds
      halo(q, W * 0.5, hz - u * 12, u * 34, '#fff6c0', 0.8);
      const r = rng(77), bank = (j0, j1) => { for (let j = j0; j < j1; j++) { const y = hz + u * (j * 5.6 - 1), c = ['#f0c8e0', '#e0a8d0', '#c88ac0', '#a870b0', '#8a5a9c', '#6a4684', '#4e346a'][j]; for (let i = 0; i < 8; i++) cloud(q, W * i / 7 + (r() - 0.5) * u * 8, y + r() * u * 2, u * (0.13 + j * 0.018), c, 1); q.fillStyle = c; q.fillRect(0, y + u * 1.6, W, H); } };
      bank(0, 2);
      const g = u * 9, gy = hz + u * 2; for (const m of [-1, 1]) poly(q, [[W / 2 + m * g * 0.62, gy], [W / 2 + m * g * 0.54, gy - g * 1.7], [W / 2 + m * g * 0.76, gy - g * 1.7], [W / 2 + m * g * 0.86, gy]], '#7a3a6a', u * 0.24);
      poly(q, [[W / 2 - g * 1.2, gy - g * 1.95], [W / 2, gy - g * 1.62, W / 2 + g * 1.2, gy - g * 1.95], [W / 2 + g, gy - g * 1.6], [W / 2, gy - g * 1.4, W / 2 - g, gy - g * 1.6]], '#a84a78', u * 0.24);
      bank(2, 7);
      for (let i = 0; i < 22; i++) { const t = (i / 21) ** 1.8, y = gy + (H - gy) * t, w = u * (4 + 24 * t), h = u * (0.7 + 3.6 * t); q.fillStyle = shade('#e8d4e8', -0.1 - (i % 2) * 0.05); q.fillRect(W / 2 - w, y, w * 2, h); q.fillStyle = '#8a6a9a'; q.fillRect(W / 2 - w, y + h * 0.62, w * 2, h * 0.5);
        if (i % 3 === 1) for (const m of [-1, 1]) { const x = W / 2 + m * (w + u * (0.6 + t)), k = u * (0.5 + 1.5 * t); halo(q, x, y - k, k * 4, '#ffd08a', 0.7); poly(q, [[x - k * 0.7, y], [x - k * 0.9, y - k * 1.6], [x, y - k * 2.3], [x + k * 0.9, y - k * 1.6], [x + k * 0.7, y]], '#ffc05a', k * 0.16); } }
      for (let i = 0; i < 6; i++) cloud(q, (i % 2 ? 0.88 : 0.08) * W + r() * u * 6, hz + u * (12 + r() * 22), u * 0.15, '#f4d8ee', 0.6);
    },
    (q, W, H, u, hz) => { // 8 THE GRAND ARENA
      const r = rng(88), cols = ['#ff7a8e', '#ffd166', '#8ad0ff', '#f4efe0', '#b48aff', '#7ae0a0'];
      for (let j = 0; j < 5; j++) { const y = hz - u * (13 - j * 3.2), sag = u * (5 - j); poly(q, [[0, y - sag], [W * 0.5, y + sag, W, y - sag], [W, hz + u * 5], [0, hz + u * 5]], ['#26305e', '#2d3870', '#344282', '#3c4c94', '#4356a4'][j], 0); for (let i = 0; i < W / (u * 0.95); i++) { const t = i * u * 0.95 / W, yy = y - sag + 4 * sag * t * (1 - t) + u * 1.3; q.fillStyle = cols[(r() * 6) | 0]; q.globalAlpha = 0.5 + 0.09 * j; q.beginPath(); q.arc(t * W, yy + r() * u * 0.5, u * 0.42, 0, TAU); q.fill(); } q.globalAlpha = 1; }
      for (const m of [0.07, 0.93]) { q.strokeStyle = '#1a2148'; q.lineWidth = u * 0.9; trace(q, [[W * m, hz], [W * m, H * 0.2]]); q.stroke(); q.fillStyle = '#1a2148'; q.fillRect(W * m - u * 4, H * 0.17, u * 8, u * 4); for (let i = 0; i < 6; i++) { const x = W * m - u * 2.8 + (i % 3) * u * 2.8, y = H * 0.17 + u * (1.1 + ((i / 3) | 0) * 1.9); halo(q, x, y, u * 4, '#e8f4ff', 0.55); oval(q, x, y, u * 0.7, u * 0.7, '#fff', 0); } }
      q.fillStyle = vgrad(q, hz, H, [[0, '#7a6a5e'], [1, '#3a2f36']]); q.fillRect(0, hz + u * 4, W, H);
      const y0 = hz + u * 7, y1 = H + u * 4, a = W * 0.22, b = W * 0.72; poly(q, [[W / 2 - b, y1], [W / 2 - a, y0], [W / 2 + a, y0], [W / 2 + b, y1]], vgrad(q, y0, y1, [[0, '#f2e8d4'], [1, '#a8937a']]), 0);
      q.strokeStyle = 'rgba(110,86,70,.55)'; q.lineWidth = u * 0.22; for (let i = -4; i <= 4; i++) { trace(q, [[W / 2 + a * i / 4, y0], [W / 2 + b * i / 4, y1]]); q.stroke(); } for (let i = 1; i < 7; i++) { const t = (i / 7) ** 1.7, y = y0 + (y1 - y0) * t, w = a + (b - a) * t; trace(q, [[W / 2 - w, y], [W / 2 + w, y]]); q.stroke(); }
      q.strokeStyle = '#c8322f'; q.lineWidth = u * 0.7; trace(q, [[W / 2 - b, y1], [W / 2 - a, y0], [W / 2 + a, y0], [W / 2 + b, y1]]); q.stroke();
    },
    (q, W, H, u, hz) => { // 9 SHATTERED COSMOS
      const r = rng(99); for (const [x, y, s, c, a] of [[0.2, 0.3, 34, '#c8388a', 0.5], [0.85, 0.46, 36, '#5a3ad8', 0.55], [0.5, 0.74, 46, '#ff8a4a', 0.4], [0.6, 0.12, 26, '#3a8ad8', 0.4]]) halo(q, W * x, H * y, u * s, c, a);
      for (let i = 0; i < 150; i++) { q.fillStyle = ['#fff', '#ffd9f4', '#bfe0ff'][i % 3]; q.globalAlpha = 0.3 + r() * 0.7; const s = u * (0.1 + r() * 0.2); q.fillRect(r() * W, r() * H * 0.8, s, s); } q.globalAlpha = 1;
      planet(q, W * 0.14, H * 0.2, u * 6.4, '#4a9ad8', { ring: 'rgba(220,240,255,.7)' });
      const px = W * 0.8, py = hz - u * 4, pr = u * 13; planet(q, px, py, pr, '#c8623a'); halo(q, px - pr * 0.1, py, pr * 0.9, '#ffe08a', 0.9); // a planet cracked open
      q.strokeStyle = '#fff0b0'; q.lineWidth = u * 0.7; for (const p of [[[-1, -0.3], [-0.4, -0.1], [-0.5, 0.2], [0, 0], [0.4, 0.2], [0.3, 0.6]], [[0, 0], [0.1, -0.5], [0.4, -0.8]], [[-0.4, -0.1], [-0.3, -0.7]]]) { trace(q, p.map(([a, b]) => [px + a * pr, py + b * pr])); q.stroke(); }
      for (const [x, y, s] of [[0.52, -8, 3], [0.6, -14, 2], [0.98, -20, 3], [0.62, 2, 4]]) rock(q, W * x, hz + u * y, u * s, '#a8523a', (y + 40) | 0);
      for (const [x, y, s, i] of [[0.1, 7, 16, 1], [0.62, 14, 12, 2], [0.95, 9, 11, 3], [0.3, 22, 18, 4], [0.84, 27, 20, 5]]) { halo(q, W * x, hz + u * (y + s * 0.6), u * s, '#ff6ac0', 0.35); rock(q, W * x, hz + u * y, u * s, '#54406e', i); }
    },
  ];

  // ---------- the baked plate ----------
  const plates = new Map(), PAD = 24;
  const SKY_MOOD = [null, ['#1a1440', 0.26], ['#2a0a30', 0.42]]; // challenge dims, the villain's stage turns
  function plate(r, st, menu) {
    const key = [r, st, menu ? 1 : 0, W, H].join();
    let cv = plates.get(key); if (cv) return cv;
    if (plates.size >= 3) plates.delete(plates.keys().next().value);
    const wd = W + PAD * 2, k = Math.min(DPR || 1, 1.5, Math.sqrt(2.4e6 / (wd * H))), G0 = SKINS.kistorm.gens[r], hz = H * 0.66;
    cv = mk(Math.ceil(wd * k), Math.ceil(H * k), q => {
      q.scale(k, k); q.fillStyle = vgrad(q, 0, hz, [[0, G0.sky[0]], [0.55, G0.sky[1]], [1, G0.sky[2]]]); q.fillRect(0, 0, wd, H);
      PAINT[r](q, wd, H, H / 100, hz, G0, st);
      // the fight lives in the sky: settle it a touch so ink and ki lead
      q.fillStyle = vgrad(q, 0, H, [[0, 'rgba(8,6,28,.34)'], [0.35, 'rgba(8,6,28,.12)'], [0.75, 'rgba(8,6,28,.06)'], [1, 'rgba(8,6,28,.5)']]); q.fillRect(0, 0, wd, H);
      const m = SKY_MOOD[st]; if (m && !menu) { q.fillStyle = vgrad(q, 0, H, [[0, rgba(m[0], m[1] * 1.5)], [1, rgba(m[0], m[1] * 0.6)]]); q.fillRect(0, 0, wd, H); }
      if (menu) { q.fillStyle = 'rgba(8,8,34,.5)'; q.fillRect(0, 0, wd, H); }
    });
    plates.set(key, cv); return cv;
  }
  const CLOUDC = ['#fff4e0', '#e6ffd2', '#ffd8c0', '#584048', '#7a4aa8', '#9affcc', '#fff2cc', '#c8d8ff', '#c87ae0'];
  let clouds = null, cloudsOf = '';
  function backdrop(r, st, menu) {
    const still = SETTINGS.reduceFlash || effectsLevel() >= 3, t = menu ? 0 : G.time, fly = !menu && G.mode === 'junkie';
    const px = fly && !still ? (W / 2 - G.paddle.x) / W * PAD * 1.6 : 0;
    ctx.drawImage(plate(r, st, menu), -PAD + px, 0, W + PAD * 2, H);
    if (still || menu) return true;
    if (cloudsOf !== r + '') { cloudsOf = r + ''; clouds = [0, 1].map(i => mk(260, 90, q => cloud(q, 126, 48, i ? 1.35 : 1.7, CLOUDC[r], 1))); }
    for (let i = 0; i < 5; i++) { // high cloud slides by: near ones bigger and faster
      const z = 0.45 + i * 0.2, w = 150 * z * (W < 560 ? 1 : 1.7), sp = fly ? 9 + 26 * z * z : 0;
      const y = ((i * 173 + t * sp) % (H * 0.66 + 90)) - 60, x = ((i * 0.37 + 0.12) % 1) * W + Math.sin(t * 0.05 + i) * 16 + px * z;
      ctx.globalAlpha = 0.17 * Math.min(1, Math.max(0, (H * 0.6 - y) / (H * 0.16))); ctx.drawImage(clouds[i & 1], x - w / 2, y, w, w * 0.35);
    }
    if (fly) { ctx.fillStyle = '#ffffff'; for (let i = 0; i < 12; i++) { const z = 0.4 + (i * 37 % 60) / 100, y = (i * 97 + t * 420 * z) % (H + 60) - 60; ctx.globalAlpha = 0.09 + z * 0.1; ctx.fillRect((i * 83.7 + 11) % W, y, 1.4, 18 + 34 * z); } }
    if (st === 2 && !SETTINGS.reduceFlash) { // the villain's stage: ground stones lift off as power levels rise
      for (let i = 0; i < 9; i++) { const u = (t * (0.05 + i % 3 * 0.02) + i * 0.137) % 1, s = 3 + i % 4 * 2; ctx.globalAlpha = Math.min(1, u * 5) * (1 - u) * 0.8; ctx.fillStyle = shade(SKIN.gens[r].land[1], -0.3); ctx.fillRect((i * 0.119 + 0.03) * W, H * (0.96 - u * 0.5), s, s * 0.8); }
    }
    ctx.globalAlpha = 1; return true;
  }

  // ---------- ki: every glow is a keyed bake ----------
  const bake = new Map();
  function baked(key, w, h, f) {
    let c = bake.get(key); if (c) return c;
    if (bake.size > 420) bake.clear();
    c = mk(Math.ceil(w * 2), Math.ceil(h * 2), q => { q.scale(2, 2); f(q); }); bake.set(key, c); return c;
  }
  const blit = (c, x, y) => ctx.drawImage(c, x - c.width / 4, y - c.height / 4, c.width / 2, c.height / 2);
  // the flame aura: tongues of fire climbing from the feet to one high point.
  // 6 licking frames, 130×180; three nested flames, each fading at its root
  function auraFrame(c, step, big) {
    return baked('au' + c + step + (big ? 'b' : ''), 130, 180, q => {
      const ph = step / STEPS * TAU; halo(q, 65, 104, 64, c, big ? 0.7 : 0.5);
      const flame = (s, col, a0, a1) => {
        const N = 6, L = [], pt = (m, v, out) => [65 + m * s * out, 172 - s * v * 150];
        for (const m of [-1, 1]) {
          const side = [];
          for (let i = 0; i < N; i++) { // each tongue: swell out, flick up to a tip, tuck back in
            const v = i / N, girth = 50 * Math.sin(Math.PI * (0.22 + 0.66 * v)), f = Math.sin(ph + i * 2.1 + (m > 0 ? 1.3 : 0)) * 0.03;
            side.push([...pt(m, v + 0.05, girth * 1.12), ...pt(m, v + 0.19 + f, girth * 1.1 + 5)], [...pt(m, v + 0.13, girth * 0.96), ...pt(m, v + 0.15, girth * 0.8)]);
          }
          L.push(side);
        }
        const tipX = 65 + Math.sin(ph) * 5 * s, tipY = 172 - s * 168;
        q.beginPath(); q.moveTo(65, 176); for (const p of L[0]) q.quadraticCurveTo(...p); q.quadraticCurveTo(65 - 6 * s, tipY + 26 * s, tipX, tipY);
        const back = [[tipX, tipY]]; for (const p of L[1]) back.push([p[0], p[1], p[2], p[3]]);
        const R = L[1]; let end = R[R.length - 1]; q.quadraticCurveTo(65 + 10 * s, tipY + 26 * s, end[2], end[3]);
        for (let i = R.length - 1; i > 0; i--) q.quadraticCurveTo(R[i][0], R[i][1], R[i - 1][2], R[i - 1][3]);
        q.quadraticCurveTo(R[0][0], R[0][1], 65, 176); q.closePath();
        q.fillStyle = vgrad(q, 172 - s * 168, 176, [[0, rgba(col, a0)], [0.55, rgba(col, a1)], [1, rgba(col, a0 * 0.4)]]); q.fill();
        q.strokeStyle = rgba(shade(col, 0.5), 0.55); q.lineWidth = 1.3; q.stroke();
      };
      flame(1, c, 0.8, big ? 0.62 : 0.46); flame(0.8, shade(c, 0.4), 0.75, big ? 0.6 : 0.42); flame(0.6, shade(c, 0.8), 0.7, 0.5);
    });
  }
  const FORM_AURA = ['#7ad4ff', '#ffc928', '#cfe6ff'];
  const G2 = '#66e08a', AMBER = '#ffab40', TEAL = '#5ff0d8', BLUE = '#5ab8ff';
  function pilot(x, y, s, o) {
    const pil = pilotInfo(), id = pil.id > 0 && KiArt.spec(pil.id) ? pil.id : 0, form = o.preview ? 1 : Math.max(1, Math.min(3, G.starterLvl || 1));
    const t = G.time, still = SETTINGS.reduceFlash, step = still ? 0 : ((t * 9) | 0) % STEPS, z = s * (o.preview ? 1.5 : 1.95);
    const charging = !o.preview && G.charge > 0, blast = o.atk > 0.02 || charging || (G.state === 'play' && G.mode !== 'classic' && !o.preview && SETTINGS.autoFire);
    ctx.save(); ctx.translate(x, y - 7 * o.atk); ctx.rotate(o.tilt * 0.9);
    const c = o.mega ? '#ffd428' : (KiArt.spec(id) || {}).aura || FORM_AURA[form - 1], k = (o.mega ? 1.24 : 0.84 + form * 0.07) + (charging ? 0.12 * G.charge : 0), aw = z * 0.92 * k, ah = aw * 180 / 130;
    ctx.globalAlpha = (o.mega ? 0.95 : 0.6 + form * 0.1) * o.dim;
    ctx.drawImage(auraFrame(c, step, o.mega || form > 1), -aw / 2, z * 0.5 - ah * 0.93, aw, ah);
    const ranks = pk => (o.preview ? 0 : pathLvl(pk)), orb = (gx, gy, r, gc, a) => { ctx.globalAlpha = a; ctx.drawImage(glowDisc(gc), gx - r, gy - r, r * 2, r * 2); };
    const sg = ranks('surge'); if (sg) orb(0, z * 0.42, z * (0.18 + sg * 0.05), '#ffc928', 0.55 * o.dim);
    ctx.globalAlpha = 1;
    const spr = frame(id, false, o.preview ? 'idle' : blast ? 'blast' : 'fly', still ? 0 : ((t * 6) | 0) % STEPS, 256);
    if (spr) ctx.drawImage(spr, -z / 2, -z / 2 - z * 0.02, z, z);
    if (!o.preview) { // the build is worn on the body (each path's tell)
      const hy = blast ? -z * 0.4 : z * 0.06, hx = blast ? z * 0.12 : z * 0.2, ar = ranks('arsenal'), im = ranks('impact'), pr = ranks('prism'), bo = ranks('bond'), ae = ranks('aegis');
      if (ar) for (const m of [-1, 1]) orb(m * hx * 1.7, hy + z * 0.12, 5 + ar * 1.6, BLUE, 0.85);
      if (im) for (const m of [-1, 1]) orb(m * hx, hy, 6 + im * 2, AMBER, 0.9);
      if (blast && o.atk > 0.02) orb(0, -z * 0.46, 12 + 12 * o.atk, o.col, 0.9 * o.atk);
      for (let i = 0; i < Math.min(3, pr); i++) { const a = t * 2.2 + i * TAU / 3; orb(Math.cos(a) * z * 0.22, -z * 0.24 + Math.sin(a) * z * 0.07, 5, TEAL, 0.95); }
      if (ae) { ctx.globalAlpha = 0.35 + 0.08 * ae; ctx.strokeStyle = G2; ctx.lineWidth = 1.2 + ae * 0.4; for (const m of [0, 1]) { ctx.beginPath(); ctx.ellipse(0, 0, z * 0.36, z * 0.44, 0, m * Math.PI - 0.9, m * Math.PI + 0.9); ctx.stroke(); } }
      if (bo) { const d = glaive('#ff9ad8'); ctx.globalAlpha = 0.95; for (let i = 0; i < Math.min(3, bo); i++) { const a = i * 2.1 + t * 1.3; ctx.save(); ctx.translate(Math.cos(a) * z * 0.4, -z * 0.1 + Math.sin(a) * z * 0.12); ctx.rotate(t * 9); ctx.drawImage(d, -8, -8, 16, 16); ctx.restore(); } }
      if ((o.mega || form === 3) && !still) { ctx.globalAlpha = 0.85; ctx.strokeStyle = o.mega ? '#fff6c0' : '#bfe4ff'; ctx.lineWidth = 1.5; const f = (t * 14) | 0; for (let i = 0; i < 2; i++) { const m = (f + i) % 2 ? 1 : -1, yy = ((f * 37 + i * 53) % 60 - 34) / 100 * z; ctx.beginPath(); ctx.moveTo(m * z * 0.2, yy); ctx.lineTo(m * z * 0.27, yy + 6); ctx.lineTo(m * z * 0.22, yy + 9); ctx.lineTo(m * z * 0.31, yy + 18); ctx.stroke(); } }
    }
    ctx.restore(); return true;
  }

  // a ki blast: white core, coloured shell, soft tail. Points up.
  function blastSprite(c, r, len) {
    return baked('bl' + c + r + '_' + len, r * 5, len + r * 5, q => {
      const x = r * 2.5, y = r * 2.5, tail = (w, a, col) => { q.fillStyle = vgrad(q, y, y + len, [[0, rgba(col, a)], [1, rgba(col, 0)]]); q.beginPath(); q.moveTo(x - w, y); q.quadraticCurveTo(x - w * 0.8, y + len * 0.5, x, y + len); q.quadraticCurveTo(x + w * 0.8, y + len * 0.5, x + w, y); q.fill(); };
      halo(q, x, y, r * 2.4, c, 0.75); tail(r * 1.15, 0.8, c); tail(r * 0.5, 0.95, '#ffffff');
      oval(q, x, y, r * 1.12, r * 1.24, c, 0); oval(q, x, y - r * 0.05, r * 0.78, r * 0.9, shade(c, 0.6), 0); oval(q, x, y - r * 0.1, r * 0.5, r * 0.6, '#fff', 0);
    });
  }
  function beamHead(c, r) {
    return baked('bh' + c + r, r * 5, r * 5, q => {
      const x = r * 2.5; halo(q, x, x, r * 2.45, c, 0.85); oval(q, x, x, r * 1.3, r * 1.3, rgba(c, 0.8), 0); oval(q, x, x, r, r, shade(c, 0.6), 0); oval(q, x, x, r * 0.72, r * 0.72, '#fff', 0);
      q.strokeStyle = '#fff'; q.lineWidth = Math.max(1.4, r * 0.09); for (let i = 0; i < 9; i++) { const a = Math.PI * (1 + i / 8); trace(q, [[x + Math.cos(a) * r * 1.5, x + Math.sin(a) * r * 1.5], [x + Math.cos(a) * r * (i % 2 ? 2.2 : 1.85), x + Math.sin(a) * r * (i % 2 ? 2.2 : 1.85)]]); q.stroke(); }
    });
  }
  function beamBody(c) { // 40 wide × 128 tall; fades out toward the hands
    return baked('bb' + c, 40, 128, q => { for (const [w, a, col] of [[40, 0.4, c], [28, 0.7, c], [18, 0.9, shade(c, 0.6)], [10, 1, '#ffffff']]) { q.fillStyle = vgrad(q, 0, 128, [[0, rgba(col, a)], [0.6, rgba(col, a * 0.75)], [1, rgba(col, 0)]]); q.fillRect(20 - w / 2, 0, w, 128); } });
  }
  function bolt(L) {
    const c = L.element ? TYPE_COLORS[L.element] || '#6ad0ff' : '#6ad0ff', tier = Math.max(1, Math.min(3, L.tier || 1));
    if (L.charged) {
      const r = Math.round((L.r || 20) * 0.95 / 2) * 2, len = Math.max(40, Math.min(300, shipY() - 44 - L.y)), w = r * (1.75 + 0.12 * Math.sin(G.time * 40));
      if (len > 40) ctx.drawImage(beamBody(c), L.x - w / 2, L.y, w, len);
      blit(beamHead(c, r), L.x, L.y); return true;
    }
    if (L.pel) { blitBlast(c, L.thin ? 4 : 5, 22, L); return true; }
    const cool = upgN('coolant') > 0 && L.basic;
    blitBlast(c, (L.heavy ? 8 : 6) + (tier - 1), 34 + tier * 5, L);
    if (cool) { ctx.globalAlpha = 0.5; ctx.strokeStyle = '#4dd0e1'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L.x, L.y + 34); ctx.lineTo(L.x, L.y + 62); ctx.stroke(); ctx.globalAlpha = 1; }
    if (L.pulse || L.calib) { ctx.strokeStyle = L.nova ? '#ffffff' : L.calib ? '#ffcc80' : PATHS.impact.color; ctx.lineWidth = L.nova ? 3 : 2; ctx.beginPath(); ctx.ellipse(L.x, L.y, L.heavy ? 14 : 11, L.heavy ? 17 : 14, 0, 0, TAU); ctx.stroke(); }
    return true;
  }
  function blitBlast(c, r, len, L) {
    const cv = blastSprite(c, r, len), a = L.vx || L.fan ? Math.atan2(L.vx || L.fan * 60, 620) : 0;
    if (!a) { ctx.drawImage(cv, L.x - r * 2.5, L.y - r * 2.5, r * 5, len + r * 5); return; }
    ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(a); ctx.drawImage(cv, -r * 2.5, -r * 2.5, r * 5, len + r * 5); ctx.restore();
  }
  // enemy ki: dark ink rim + hot core so it reads on any sky; blades keep a
  // blade's outline (the family is information)
  const BLADE = { needle: 1, stinger: 1, lance: 1, crystal: 1, leaf: 1 };
  function enemyShot(s, kind, c, r, heading) {
    const R = Math.max(5, Math.round(r)), big = !!(s.heavy || s.massive || s.boss), blade = BLADE[kind], len = R * (big ? 3.4 : 3);
    const cv = baked('es' + c + R + (blade ? 'b' : 'o') + (big ? 1 : 0), R * 5, len + R * 5, q => {
      const x = R * 2.5, y = R * 2.5; halo(q, x, y, R * 2.4, c, big ? 0.8 : 0.6);
      for (const [w, col, a] of [[1.12, '#1b1024', 0.5], [0.86, c, 0.9], [0.36, '#ffffff', 0.85]]) { q.fillStyle = vgrad(q, y, y + len, [[0, rgba(col, a)], [1, rgba(col, 0)]]); q.beginPath(); q.moveTo(x - R * w, y); q.quadraticCurveTo(x - R * w * 0.6, y + len * 0.5, x, y + len); q.quadraticCurveTo(x + R * w * 0.6, y + len * 0.5, x + R * w, y); q.fill(); }
      if (blade) { poly(q, [[x, y - R * 1.5], [x + R * 0.72, y + R * 0.3], [x, y + R * 1.1], [x - R * 0.72, y + R * 0.3]], c, Math.max(2, R * 0.24)); poly(q, [[x, y - R * 1.15], [x + R * 0.26, y + R * 0.3], [x, y + R * 0.8], [x - R * 0.26, y + R * 0.3]], '#fff', 0); }
      else { oval(q, x, y, R * 0.98, R * 0.98, c, Math.max(2, R * 0.24)); oval(q, x - R * 0.08, y - R * 0.1, R * 0.68, R * 0.68, shade(c, 0.5), 0); oval(q, x - R * 0.12, y - R * 0.16, R * 0.42, R * 0.42, '#fff', 0); }
      if (big) { q.strokeStyle = '#fff'; q.lineWidth = R * 0.1; for (const [a, b] of [[0.3, 1.2], [2.3, 3.2], [4.3, 5.3]]) { q.beginPath(); q.arc(x, y, R * 1.32, a, b); q.stroke(); } }
    });
    ctx.rotate(heading); ctx.drawImage(cv, -R * 2.5, -R * 2.5, R * 5, len + R * 5); return true;
  }
  function glaive(color) { // a thin disc of ki with a saw edge
    return baked('gl' + color, 28, 28, q => { const x = 14; halo(q, x, x, 14, color, 0.7); q.beginPath(); for (let i = 0; i < 20; i++) { const a = i * TAU / 20, r = i % 2 ? 9 : 11.6; q.lineTo(x + Math.cos(a + (i % 2 ? 0 : 0.12)) * r, x + Math.sin(a + (i % 2 ? 0 : 0.12)) * r); } q.closePath(); q.fillStyle = rgba(color, 0.85); q.fill(); q.strokeStyle = '#fff'; q.lineWidth = 1.2; q.stroke(); q.beginPath(); q.arc(x, x, 6.4, 0, TAU); q.strokeStyle = '#ffffff'; q.lineWidth = 1.6; q.stroke(); q.beginPath(); q.arc(x, x, 3, 0.4, 3.4); q.stroke(); });
  }
  // ---------- pickups ----------
  function stoneArt(q, x, r, c, n) { // a wish stone: a cut crystal with n sparks burning inside
    const at = [[0, -1.18], [0.82, -0.5], [0.82, 0.5], [0, 1.18], [-0.82, 0.5], [-0.82, -0.5]].map(([a, b]) => [x + a * r, x + b * r]);
    halo(q, x, x, r * 2, c, 0.75); poly(q, at, c, 2.4);
    poly(q, [at[0], at[1], [x, x - r * 0.42], at[5]], shade(c, 0.45), 0); poly(q, [at[1], at[2], at[3], [x, x - r * 0.42]], shade(c, -0.24), 0);
    q.strokeStyle = INK; q.lineWidth = 2.4; trace(q, [...at, at[0]]); q.stroke();
    q.fillStyle = '#ffffff'; for (let i = 0; i < n; i++) { q.beginPath(); q.arc(x + (i - (n - 1) / 2) * r * 0.46, x + r * 0.26, r * 0.17, 0, TAU); q.fill(); }
  }
  function drop(pu) {
    const k = pu.p.key, c = k === 'element' ? TYPE_COLORS[pu.p.t] || '#ffffff' : pu.p.color || '#ffd54f';
    let cv;
    if (k === 'riftShard') cv = baked('dr_s' + (pu.shardIndex || 0), 64, 64, q => stoneArt(q, 32, 16, ['#2fd6b4', '#5aa8ff', '#c77bff'][pu.shardIndex || 0], (pu.shardIndex || 0) + 1));
    else if (k === 'pokeball') cv = baked('dr_b' + (pu.shiny ? 1 : 0), 60, 60, q => stoneArt(q, 30, 14, pu.shiny ? '#ffd23c' : '#2fd6b4', 1));
    else if (k === 'element') cv = baked('dr_e' + pu.p.t, 60, 60, q => { halo(q, 30, 30, 29, c, 0.8); oval(q, 30, 30, 15, 15, c, 2.4); oval(q, 27, 27, 10, 10, shade(c, 0.35), 0); drawGlyph(q, typeGlyph(pu.p.t), 30, 30, 8, INK); });
    else if (k === 'heal') cv = baked('dr_h', 60, 60, q => { halo(q, 30, 30, 28, '#8aff7a', 0.7); q.translate(30, 30); q.rotate(-0.5); poly(q, [[-16, 0], [-15, -12, 0, -8], [15, -12, 16, 0], [13, 12, 0, 9], [-13, 12, -16, 0]], '#6fd04a', 2.6); oval(q, -5, -4, 6, 2.6, '#d2ffb0', 0, -0.2); });
    else cv = baked('dr_' + k + c, 60, 60, q => { // a woven charm: knotted cord, faceted token, icon window
      halo(q, 30, 30, 29, c, 0.6); trace(q, [[30, 8], [24, 2, 30, 2], [36, 2, 30, 8]]); q.strokeStyle = INK; q.lineWidth = 5; q.stroke(); q.strokeStyle = '#f2e2c0'; q.lineWidth = 2.4; q.stroke();
      poly(q, [[30, 8], [47, 18], [47, 40], [30, 51], [13, 40], [13, 18]], c, 2.6); poly(q, [[30, 8], [47, 18], [47, 40], [30, 51], [30, 30]], shade(c, -0.3), 0); poly(q, [[30, 8], [13, 18], [30, 26], [47, 18]], shade(c, 0.4), 0);
      oval(q, 30, 30, 10.4, 10.4, '#1d1836', 2); drawGlyph(q, pu.p.icon, 30, 30, 6.8, '#ffffff'); });
    blit(cv, 0, 0); return true;
  }
  function vista(r, R, dim) { // cover-fit, keeping the horizon in view
    const p = plate(r, 0, false), k = Math.max(R.w / p.width, R.h / p.height), sw = R.w / k, sh = R.h / k;
    ctx.drawImage(p, (p.width - sw) / 2, Math.max(0, Math.min(p.height - sh, p.height * 0.62 - sh * 0.62)), sw, sh, R.x, R.y, R.w, R.h);
    if (dim) { ctx.fillStyle = 'rgba(6,8,28,' + dim + ')'; ctx.fillRect(R.x, R.y, R.w, R.h); }
    return true;
  }
  function flyer(id, x, y, s, t) {
    const step = SETTINGS.reduceFlash ? 0 : ((t * 8) | 0) % STEPS, z = s * 1.15;
    ctx.drawImage(auraFrame(FORM_AURA[1], step, true), x - z * 0.46, y + z * 0.5 - z * 1.2, z * 0.92, z * 1.27);
    ctx.drawImage(frame(id > 0 ? id : 0, false, 'blast', step, 256), x - z / 2, y - z / 2, z, z); return true;
  }
  function cover(R, t, barH) { // the skin chooser's card: a hero powering up over the mesa
    vista(0, R, 0);
    const s = Math.min((R.h - barH) * 0.98, R.w * 0.62), y = R.y + (R.h - barH) * 0.56, bob = SETTINGS.reduceFlash ? 0 : Math.sin(t * 1.8) * 3;
    const foe = Math.min(s * 0.42, 74);
    for (const [i, id] of [101, 107, 113].entries()) ctx.drawImage(frame(id, false, 'idle', 0, 160), R.x + R.w * (0.06 + i * 0.15), R.y + (R.h - barH) * (0.12 + (i % 2) * 0.2) - bob, foe, foe);
    flyer(SKINS.kistorm.starterMon.fire.ids[1], R.x + R.w * 0.73, y + bob, s, t);
  }
  KiArt.cover = cover;
  KiArt.hooks = { vista, flyer, backdrop, actor: KiArt.actor, pilot, bolt, enemyShot, glaive, drop };
  KiArt.plate = plate;
})();
