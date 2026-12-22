'use strict';
// ============================================================
//  KI ART — everything KI STORM draws, all of it original and all of it
//  drawn in code (no image files).
//
//  FIGHTERS are jointed cel-shaded figures: one `spec` (build, skin,
//  outfit, head, hair, extras) drawn in a pose. A pose is a few joint
//  offsets, so a body really hovers, winds up, thrusts and dives — the
//  frames are baked once per (id, pose, step) and blitted.
//  WORLDS are one painter each, baked to a single screen, with drifting
//  cloud/debris strips over them.
//  Render-only: seeded PRNG for bakes, never gameRand(); nothing here
//  writes to the sim. No gradients or blur per frame.
// ============================================================
const KiArt = (() => {
  const INK = '#1b1024', BOX = 200;
  const mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'); q.lineJoin = q.lineCap = 'round'; f(q, w, h); return c; };
  const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // hex mix: k<0 toward black, k>0 toward white
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 12, a = Math.abs(k);
    const f = v => Math.round(v + (to - v) * a);
    return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
  }
  // ---------- ink helpers ----------
  function trace(q, pts) { // [x,y] line · [cx,cy,x,y] curve
    q.beginPath();
    pts.forEach((p, i) => i ? (p.length === 2 ? q.lineTo(p[0], p[1]) : q.quadraticCurveTo(p[0], p[1], p[2], p[3])) : q.moveTo(p[0], p[1]));
  }
  function poly(q, pts, fill, ink = 3.4) {
    trace(q, pts); q.closePath();
    if (fill) { q.fillStyle = fill; q.fill(); }
    if (ink) { q.strokeStyle = INK; q.lineWidth = ink; q.stroke(); }
  }
  function oval(q, x, y, a, b, fill, ink = 3.4, r = 0) {
    q.beginPath(); q.ellipse(x, y, a, b, r, 0, Math.PI * 2);
    if (fill) { q.fillStyle = fill; q.fill(); }
    if (ink) { q.strokeStyle = INK; q.lineWidth = ink; q.stroke(); }
  }
  function cel(q, pts, fill, dark, sh) { // a filled shape with one hard shadow inside it
    poly(q, pts, fill, 0); q.save(); trace(q, pts); q.closePath(); q.clip(); poly(q, sh, dark, 0); q.restore(); poly(q, pts, null);
  }
  function limb(q, pts, w, fill, dark) {
    trace(q, pts); q.strokeStyle = INK; q.lineWidth = w + 6.4; q.stroke();
    q.strokeStyle = fill; q.lineWidth = w; q.stroke();
    q.save(); q.translate(w * 0.24, w * 0.06); trace(q, pts); q.strokeStyle = dark; q.lineWidth = w * 0.42; q.stroke(); q.restore();
  }
  const star = (q, x, y, R, r, n = 5) => { q.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, d = i % 2 ? r : R; q.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } q.closePath(); };

  // ---------- poses (offsets round a 200×200 box, hips at 100,128) ----------
  const TAU = Math.PI * 2;
  function poseOf(name, u) {
    const s = Math.sin(u * TAU), c = Math.cos(u * TAU);
    if (name === 'charge') return { y: 3 + s, lean: -0.05, head: 3, armL: [[-30, 8], [-6 + s, 26]], armR: [[30, 8], [8 + s, 26]], legL: [[-16, 24], [-24, 46]], legR: [[14, 22], [24, 42]], ball: 0.7 + 0.3 * u, wave: s, mouth: 1 };
    if (name === 'fire') return { y: -3, lean: 0.04, head: -1, armL: [[-24, 22], [-10, 50]], armR: [[24, 22], [10, 50]], legL: [[-20, 18], [-34, 32]], legR: [[18, 16], [32, 30]], ball: 1.25, wave: 1, mouth: 1 };
    if (name === 'dive') return { y: 4, lean: 0.12, head: 5, armL: [[-26, 14], [-4, 56]], armR: [[34, -10], [46, -28]], legL: [[-18, 4], [-22, -20]], legR: [[16, 6], [26, -12]], wave: s, mouth: 1 };
    return { y: 2.5 * s, lean: 0.025 * c, head: 0.8 * s, armL: [[-29 - s, 18], [-19, 40 + 1.5 * c]], armR: [[29 + s, 18], [19, 40 - 1.5 * c]],
      legL: [[-15, 27 + s], [-19 - 2 * s, 54 + 2 * c]], legR: [[13, 25 - s], [22 + 2 * c, 48 - 2 * s]], wave: s, mouth: 0 };
  }
  const BUILDS = { mid: [1, 1, 1], slim: [0.86, 0.86, 1], brute: [1.42, 1.5, 0.84], small: [0.82, 0.86, 1.22] };

  // ---------- hair: drawn round a head centred on 0,0 radius ~26 ----------
  function hairBack(q, s, w) {
    const c = s.hairC || '#2b1c38', d = shade(c, -0.32);
    if (s.hair === 'long') cel(q, [[-27, -10], [-44, 30, -34 + w * 3, 74], [-20, 62], [-12 + w * 3, 84], [2, 66], [14 + w * 3, 86], [22, 62], [36 + w * 3, 72], [44, 28, 27, -10]], c, d, [[6, -10], [60, -10], [60, 90], [14, 90]]);
    if (s.hair === 'tail') cel(q, [[8, -20], [44, -26, 52 + w * 4, 14], [44, 36], [38, 8], [26, -4], [8, -6]], c, d, [[26, -10], [70, -10], [70, 40], [34, 40]]);
  }
  function hairFront(q, s, w) {
    const c = s.hairC || '#2b1c38', d = shade(c, -0.3), k = w * 2;
    const part = [[8, -80], [60, -80], [60, 20], [14, 20], [20, -20]];
    switch (s.hair) {
      case 'spike': cel(q, [[-27, 2], [-44, -8], [-31, -17], [-46 + k, -36], [-25, -33], [-26 + k, -60], [-8, -42], [6 + k, -72], [13, -41], [32 + k, -58], [28, -31], [47 + k, -32], [31, -15], [43, -4], [27, 2], [20, -14], [9, -5], [2, -18], [-9, -5], [-18, -15]], c, d, part); break;
      case 'flame': cel(q, [[-27, 0], [-37, -26, -23, -38], [-24 + k, -54], [-9, -50], [-4 + k, -86], [10, -58], [22 + k, -74], [24, -42], [38, -24, 27, 0], [22, -20], [10, -26], [0, -10], [-10, -26], [-21, -20]], c, d, part); break;
      case 'mohawk': cel(q, [[-9, -16], [-16 + k, -48], [-4, -42], [2 + k, -66], [9, -42], [18 + k, -50], [10, -16]], c, d, [[4, -80], [40, -80], [40, 0], [4, 0]]); break;
      case 'long': case 'tail': cel(q, [[-28, 4], [-36, -30, 0, -35], [36, -30, 28, 4], [22, -12], [12, -20], [4, -4], [-4, -20], [-14, -4], [-20, -14]], c, d, part); break;
      case 'short': cel(q, [[-28, -1], [-34, -28, -8, -34], [2 + k, -44], [10, -34], [34, -28, 28, -1], [23, -14], [12, -19], [0, -14], [-12, -19], [-23, -14]], c, d, part); break;
      case 'bun': oval(q, -25, -27, 11, 11, c); oval(q, 25, -27, 11, 11, d); cel(q, [[-28, 2], [-34, -30, 0, -33], [34, -30, 28, 2], [20, -16], [0, -10], [-20, -16]], c, d, part); break;
    }
  }
  // ---------- heads ----------
  function eyes(q, s, o = {}) {
    const ey = o.y ?? 2, sp = o.sp ?? 11, iris = s.eye || '#20303a';
    for (const d of [-1, 1]) {
      poly(q, [[d * (sp + 9), ey - 5], [d * (sp - 6), ey + 1], [d * (sp - 5), ey + 7], [d * (sp + 6), ey + 6]], s.eyeW || '#fff', 1.8);
      q.fillStyle = iris; q.fillRect(d * sp - 2.6 - d * 1.5, ey - 1, 5, 7.4);
      if (!o.soft) { trace(q, [[d * (sp + 12), ey - 9], [d * (sp - 8), ey]]); q.strokeStyle = INK; q.lineWidth = 4.6; q.stroke(); }
      else { trace(q, [[d * (sp + 9), ey - 9], [d * sp, ey - 13, d * (sp - 7), ey - 8]]); q.strokeStyle = INK; q.lineWidth = 2.6; q.stroke(); }
    }
  }
  function mouth(q, p, y = 18, fang) {
    if (p.mouth) { poly(q, [[-8, y - 2], [0, y - 5, 8, y - 2], [5, y + 6], [0, y + 8, -5, y + 6]], '#5a1420', 2.2); q.fillStyle = '#fff'; q.fillRect(-5, y - 2, 10, 2.6); }
    else { trace(q, [[-7, y + 1], [2, y - 2, 8, y]]); q.strokeStyle = INK; q.lineWidth = 2.6; q.stroke(); }
    if (fang) { poly(q, [[-9, y], [-5, y], [-7, y + 7]], '#fff', 1.4); poly(q, [[5, y], [9, y], [7, y + 7]], '#fff', 1.4); }
  }
  function headOf(q, s, p) {
    const k = s.skin, d = shade(k, -0.28), l = shade(k, 0.3), h = s.head, horn = s.hornC || '#efe3c4';
    const half = [[7, -60], [60, -60], [60, 50], [2, 50], [16, 0]];
    const horns = (a) => { for (const m of [-1, 1]) poly(q, a.map(v => v.length === 2 ? [v[0] * m, v[1]] : [v[0] * m, v[1], v[2] * m, v[3]]), m > 0 ? shade(horn, -0.16) : horn); };
    switch (h) {
      case 'imp': // the small tyrant: smooth dome, back-swept horns
        horns([[20, -14], [46, -20, 47, -46], [34, -30, 14, -26]]);
        cel(q, [[-27, -4], [-28, -32, 0, -33], [28, -32, 27, -4], [23, 22, 0, 31], [-23, 22, -27, -4]], k, d, half);
        poly(q, [[-13, -30], [0, -38, 13, -30], [9, -13], [0, -9, -9, -13]], s.gem || '#8e3bd6', 2.4); eyes(q, s); mouth(q, p); break;
      case 'lizard':
        cel(q, [[-24, -10], [-26, -32, 0, -34], [26, -32, 24, -10], [30, 14, 14, 26], [0, 32, -14, 26], [-30, 14, -24, -10]], k, d, half);
        for (const x of [-9, 0, 9]) poly(q, [[x - 5, -29], [x + p.wave, -47 + Math.abs(x)], [x + 5, -29]], s.gem || '#e2552d', 2.4);
        eyes(q, s, { y: -3, sp: 12 }); mouth(q, p, 17, true); break;
      case 'bug':
        for (const m of [-1, 1]) cel(q, [[m * 5, -20], [m * 22, -72, m * (32 + p.wave * 2), -66], [m * 32, -36, m * 22, -14]], k, d, m > 0 ? [[14, -80], [60, -80], [60, 0], [22, 0]] : [[-6, -80], [-16, -80], [-10, 0], [-2, 0]]);
        cel(q, [[-25, -8], [0, -30, 25, -8], [24, 16, 8, 30], [0, 26], [-8, 30], [-24, 16, -25, -8]], shade(k, 0.55), shade(k, 0.2), half);
        poly(q, [[-25, -8], [0, -30, 25, -8], [12, -4], [0, -14], [-12, -4]], k, 2.4); eyes(q, s, { y: 4 }); mouth(q, p, 20); break;
      case 'robot':
        cel(q, [[-24, -24], [0, -34, 24, -24], [27, 12], [14, 28], [-14, 28], [-27, 12]], k, d, half);
        poly(q, [[-23, -8], [23, -8], [20, 8], [-20, 8]], '#160f22', 2.6); q.fillStyle = s.eye || '#ff4050'; q.fillRect(-14 + p.wave * 4, -3, 18, 6); q.fillStyle = '#fff'; q.fillRect(-8 + p.wave * 4, -2, 6, 2.4);
        for (const m of [-1, 1]) oval(q, m * 27, 0, 5, 9, s.trim || '#d59a2e', 2.6);
        trace(q, [[0, -30], [0, -44]]); q.strokeStyle = INK; q.lineWidth = 4; q.stroke(); oval(q, 0, -46, 4.4, 4.4, s.eye || '#ff4050', 2.4); break;
      case 'seed':
        cel(q, [[-30, 2], [-34, -42, 0, -44], [34, -42, 30, 2], [26, 24, 0, 27], [-26, 24, -30, 2]], k, d, half);
        q.strokeStyle = shade(k, -0.45); q.lineWidth = 2.6; for (const x of [-15, 0, 15]) { trace(q, [[x, -38], [x * 1.35, -26, x, -14]]); q.stroke(); }
        oval(q, -13, -2, 10, 7.4, s.eye || '#ff3a30', 3, 0.42); oval(q, 13, -2, 10, 7.4, s.eye || '#ff3a30', 3, -0.42); q.fillStyle = '#fff'; q.fillRect(-15, -5, 4, 3); q.fillRect(11, -5, 4, 3);
        poly(q, [[-19, 11], [0, 19, 19, 11], [12, 24], [0, 27, -12, 24]], '#3a0f14', 2.4); q.fillStyle = '#fff'; for (let i = 0; i < 5; i++) q.fillRect(-13 + i * 5.6, 14, 3.8, 4); break;
      case 'majin':
        cel(q, [[-10, -24], [-8 + p.wave * 3, -62, 28 + p.wave * 5, -58], [44 + p.wave * 6, -50, 38 + p.wave * 6, -38], [18, -48, 14, -22]], k, d, [[14, -70], [70, -70], [70, 0], [16, -30]]);
        cel(q, [[-28, 2], [-30, -30, 0, -32], [30, -30, 28, 2], [26, 27, 0, 30], [-26, 27, -28, 2]], k, d, half);
        for (const m of [-1, 1]) for (const y of [10, 17]) { q.fillStyle = d; q.beginPath(); q.arc(m * 23, y, 2, 0, TAU); q.fill(); }
        s.eyeW = '#1b1024'; s.eye = s.eye || '#ff4b6e'; eyes(q, s); mouth(q, p, 18); break;
      case 'mask':
        cel(q, [[-25, -16], [0, -36, 25, -16], [22, 18], [0, 34], [-22, 18]], s.trim || '#f2ead8', shade(s.trim || '#f2ead8', -0.25), half);
        poly(q, [[-18, -2], [-5, 5], [-8, 10], [-17, 7]], '#160f22', 2); poly(q, [[18, -2], [5, 5], [8, 10], [17, 7]], '#160f22', 2); q.fillStyle = s.eye || '#8cf'; q.fillRect(-13, 3, 4, 3.4); q.fillRect(9, 3, 4, 3.4);
        q.strokeStyle = s.gem || '#c8324a'; q.lineWidth = 3.6; trace(q, [[-12, 13], [-10, 25]]); q.stroke(); trace(q, [[12, 13], [10, 25]]); q.stroke(); poly(q, [[-6, -22], [0, -30], [6, -22], [0, -12]], s.gem || '#c8324a', 2); break;
      case 'ape':
        for (const m of [-1, 1]) oval(q, m * 30, -4, 9, 12, d);
        cel(q, [[-29, -2], [-32, -36, 0, -38], [32, -36, 29, -2], [28, 28, 0, 30], [-28, 28, -29, -2]], k, d, half);
        cel(q, [[-20, 6], [0, -2, 20, 6], [25, 34, 0, 36], [-25, 34, -20, 6]], l, shade(k, 0.06), half); s.eye = '#ff2a2a'; eyes(q, s, { y: -7, sp: 11 }); mouth(q, p, 23, true); break;
      default: // human faces, with ears for the green and the elfin
        for (const m of [-1, 1]) if (h === 'elf') poly(q, [[m * 22, -4], [m * 50, -18], [m * 25, 12]], m > 0 ? d : k); else oval(q, m * 25, 3, 5.4, 8, m > 0 ? d : k, 2.8);
        cel(q, [[-25, -8], [-26, -32, 0, -33], [26, -32, 25, -8], [24, 16], [0, 33], [-24, 16]], k, d, half);
        if (h === 'feeler') for (const m of [-1, 1]) { trace(q, [[m * 9, -26], [m * 12, -48, m * (22 + p.wave * 2), -44]]); q.strokeStyle = INK; q.lineWidth = 7; q.stroke(); q.strokeStyle = k; q.lineWidth = 3; q.stroke(); }
        if (h === 'horned') horns([[13, -24], [20, -56, 36, -58], [32, -38, 25, -16]]);
        eyes(q, s, { soft: s.soft }); mouth(q, p, 18, h === 'horned');
        if (s.beard) poly(q, [[-22, 12], [0, 18, 22, 12], [14, 36], [0, 54], [-14, 36]], s.beard, 3);
    }
    hairFront(q, s, p.wave);
    if (s.scout) { q.globalAlpha = 0.78; poly(q, [[4, -8], [27, -9], [24, 12], [6, 11]], s.scout, 2); q.globalAlpha = 1; oval(q, 28, 1, 5.5, 12, '#dfe6ee', 2.6); }
    if (s.band) { poly(q, [[-26, -15], [0, -21, 26, -15], [26, -7], [0, -13, -26, -7]], s.band, 2.2); }
  }
  // ---------- the whole figure ----------
  function figure(q, s, p) {
    const [bw, lw, hs] = BUILDS[s.build || 'mid'], k = s.skin, kd = shade(k, -0.28);
    const top = s.topC || '#28407e', td = shade(top, -0.34), pants = s.pantsC || top, pd = shade(pants, -0.34);
    const trim = s.trim || '#d59a2e', trd = shade(trim, -0.3), glove = s.glove || k, boot = s.boot || '#f2ead8';
    q.save(); q.translate(100, 128 + p.y); q.rotate(p.lean);
    const sh = -44, shx = 24 * bw, leg = 18 * Math.min(1.25, lw), arm = 14 * lw;
    if (s.wings) for (const m of [-1, 1]) { const f = 1 + p.wave * 0.16; cel(q, [[m * 8, -40], [m * 50, -86 * f, m * 88, -62 * f], [m * 78, -34], [m * 86, -8 * f], [m * 56, -16], [m * 48, 8], [m * 10, -10]], s.wings, shade(s.wings, -0.3), m > 0 ? [[44, -100], [100, -100], [100, 20], [30, 20]] : [[-24, -100], [-6, -100], [-6, 20], [-40, 20]]); }
    if (s.cape) cel(q, [[-shx - 4, sh - 2], [0, sh - 10, shx + 4, sh - 2], [shx + 22, 10, shx + 20 + p.wave * 6, 62], [shx * 0.5 + p.wave * 5, 50], [p.wave * 6, 68], [-shx * 0.5 + p.wave * 5, 50], [-shx - 16 + p.wave * 6, 62], [-shx - 20, 10, -shx - 4, sh - 2]], s.cape, shade(s.cape, -0.36), [[4, -80], [100, -80], [100, 90], [10, 90]]);
    if (s.coat) for (const m of [-1, 1]) cel(q, [[m * 3, -14], [m * 19 * bw, -14], [m * 30 * bw + p.wave * 4, 48], [m * 9 + p.wave * 3, 40]], top, td, m > 0 ? [[14, -20], [70, -20], [70, 70], [20, 70]] : [[-8, -20], [0, -20], [0, 70], [-14, 70]]);
    if (s.sword) sword(q, s, -30, 8, 40, -92);
    if (s.tail) { trace(q, [[4, 4], [50, 26, 58 + p.wave * 5, -4], [62 + p.wave * 7, -28, 78 + p.wave * 8, -26]]); q.strokeStyle = INK; q.lineWidth = 17; q.stroke(); q.strokeStyle = s.tail; q.lineWidth = 11; q.stroke(); }
    q.save(); q.translate(0, sh - 27 * hs + p.head); q.scale(hs, hs); hairBack(q, s, p.wave); q.restore(); // falls behind the shoulders
    // legs
    const hip = 10 * Math.min(1.2, bw);
    if (s.legs === 'robe') cel(q, [[-20 * bw, -8], [20 * bw, -8], [26 * bw, 30], [30 * bw + p.wave * 4, 60], [12 + p.wave * 4, 50], [p.wave * 5, 64], [-12 + p.wave * 4, 50], [-28 * bw + p.wave * 4, 60], [-26 * bw, 30]], pants, pd, [[4, -20], [80, -20], [80, 80], [10, 80]]);
    else for (const [m, L] of [[1, p.legR], [-1, p.legL]]) {
      const lx = m * hip, a = [lx + (L[0][0] - 13 * m) * 0.8 + 3 * m, L[0][1]], b = [lx + (L[1][0] - 16 * m) * 0.9 + 4 * m, L[1][1]];
      limb(q, [[lx, 0], a, b], s.legs === 'baggy' ? leg * 1.32 : leg, pants, pd);
      const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
      limb(q, [[b[0] - dx / n * 3, b[1] - dy / n * 3], [b[0] + dx / n * 9, b[1] + dy / n * 9]], leg * 0.98, boot, shade(boot, -0.3));
    }
    // far + near arms (behind the chest, hands in front)
    const arms = [[1, p.armR], [-1, p.armL]];
    for (const [m, A] of arms) {
      const x0 = m * shx, e = [x0 + A[0][0] - 20 * m + (bw - 1) * 14 * m, sh + 8 + A[0][1]], h = [x0 * 0.55 + A[1][0], sh + 8 + A[1][1]];
      limb(q, [[x0, sh + 5], e, h], arm, s.sleeve || (s.top === 'suit' || s.top === 'armor' ? top : k), s.sleeve || s.top === 'suit' || s.top === 'armor' ? shade(s.sleeve || top, -0.34) : kd);
    }
    // torso
    const T = [[-shx - 2, sh], [0, sh - 9, shx + 2, sh], [shx * 0.98, -22, 17 * bw, 2], [0, 10, -17 * bw, 2], [-shx * 0.98, -22, -shx - 2, sh]];
    const Tsh = [[5, -80], [90, -80], [90, 30], [2, 30], [12, -16]];
    if (s.top === 'armor') {
      cel(q, T, s.plate || '#f4efe0', shade(s.plate || '#f4efe0', -0.24), Tsh);
      poly(q, [[-19 * bw, -14], [0, -8, 19 * bw, -14], [16 * bw, 2], [0, 9, -16 * bw, 2]], trim, 2.4);
      trace(q, [[-16 * bw, -32], [0, -24, 16 * bw, -32]]); q.strokeStyle = shade(s.plate || '#f4efe0', -0.5); q.lineWidth = 2.6; q.stroke(); trace(q, [[0, -46], [0, -16]]); q.stroke();
      if (!s.noPads) for (const m of [-1, 1]) cel(q, [[m * (shx - 12), sh - 7], [m * (shx + 16), sh - 20, m * (shx + 32), sh + 2], [m * (shx + 14), sh + 13, m * (shx - 8), sh + 10]], trim, trd, [[m * 14, sh], [m * 80, sh], [m * 80, sh + 30], [m * 14, sh + 30]]);
    } else if (s.top === 'shell') {
      cel(q, T, top, td, Tsh); for (const y of [-38, -24, -10]) { trace(q, [[-20 * bw, y], [0, y + 8, 20 * bw, y]]); q.strokeStyle = td; q.lineWidth = 3; q.stroke(); }
      for (const [x, y] of [[-14, -32], [12, -18], [-8, -14], [16, -36]]) { q.fillStyle = trd; q.beginPath(); q.ellipse(x * bw, y, 3.6, 2.6, 0.4, 0, TAU); q.fill(); }
    } else if (s.top === 'bare') {
      cel(q, T, k, kd, Tsh); q.strokeStyle = shade(k, -0.42); q.lineWidth = 2.6; trace(q, [[-17 * bw, -28], [-2, -20, 0, -34]]); q.stroke(); trace(q, [[17 * bw, -28], [2, -20, 0, -34]]); q.stroke(); trace(q, [[0, -20], [0, 2]]); q.stroke(); trace(q, [[-8, -11], [8, -11]]); q.stroke();
    } else if (s.top === 'gi' || s.top === 'vest') {
      cel(q, T, top, td, Tsh); poly(q, [[-10 * bw, sh - 4], [10 * bw, sh - 4], [0, -20]], s.under || k, 2.6);
      if (s.top === 'gi') { poly(q, [[-19 * bw, -4], [0, 3, 19 * bw, -4], [17 * bw, 7], [0, 13, -17 * bw, 7]], trim, 2.6); poly(q, [[3, 7], [16 + p.wave * 3, 30], [8 + p.wave * 3, 33], [-3, 10]], trim, 2.4); }
      if (s.mark) { oval(q, -13 * bw, -27, 7.6, 7.6, '#fff', 2); q.fillStyle = s.mark; star(q, -13 * bw, -27, 5.6, 2.4); q.fill(); }
    } else {
      cel(q, T, top, td, Tsh); poly(q, [[-9, sh - 6], [9, sh - 6], [6, -14], [0, -8], [-6, -14]], trim, 2.2);
      if (s.top === 'robot') { oval(q, 0, -30, 8.5, 8.5, '#160f22', 2.6); oval(q, 0, -30, 5, 5, s.eye || '#ff4050', 0); }
    }
    if (s.pads2) for (const m of [-1, 1]) poly(q, [[m * (shx - 8), sh - 6], [m * (shx + 12), sh - 30], [m * (shx + 24), sh + 4], [m * (shx - 2), sh + 9]], trim);
    // hands, over the chest
    const orb = [];
    for (const [m, A] of arms) {
      const h = [m * shx * 0.55 + A[1][0], sh + 8 + A[1][1]];
      oval(q, h[0], h[1], arm * 0.68, arm * 0.68, glove, 3.2); q.fillStyle = shade(glove, -0.28); q.beginPath(); q.arc(h[0] + 2, h[1] + 2, arm * 0.36, 0, TAU); q.fill(); orb.push(h);
    }
    // neck + head
    q.save(); q.translate(0, sh - 27 * hs + p.head); q.scale(hs, hs); headOf(q, s, p); q.restore();
    if (p.ball) { // ki gathering between the hands
      const x = (orb[0][0] + orb[1][0]) / 2, y = Math.max(orb[0][1], orb[1][1]) + 4, r = 15 * p.ball, c = s.ki || '#7fe9ff';
      const g = q.createRadialGradient(x, y, 0, x, y, r * 1.9); g.addColorStop(0, '#fff'); g.addColorStop(0.35, c); g.addColorStop(1, c + '00');
      q.fillStyle = g; q.beginPath(); q.arc(x, y, r * 1.9, 0, TAU); q.fill(); q.fillStyle = '#fff'; q.beginPath(); q.arc(x, y, r * 0.55, 0, TAU); q.fill();
    }
    q.restore();
  }
  // a coiled eternal dragon (serpent bosses and the secret wish)
  function dragon(q, s, p) {
    const c = s.skin, d = shade(c, -0.34), b = s.topC || '#f2d98a', w = p.wave * 3;
    const path = [[34, 176], [-6, 132, 58, 112], [150, 90 + w, 166, 128], [170, 166, 116, 160], [54, 148, 66, 96], [74, 66, 104, 66 + w]];
    trace(q, path); q.strokeStyle = INK; q.lineWidth = 37; q.stroke(); q.strokeStyle = c; q.lineWidth = 30; q.stroke();
    q.save(); q.translate(4, 6); trace(q, path); q.strokeStyle = d; q.lineWidth = 11; q.stroke(); q.restore();
    q.save(); q.translate(-5, -4); trace(q, path); q.strokeStyle = b; q.lineWidth = 7; q.setLineDash([9, 6]); q.stroke(); q.restore();
    q.save(); q.translate(108, 58 + p.y + w); q.scale(1.06, 1.06);
    for (const m of [-1, 1]) { poly(q, [[m * 10, -20], [m * 22, -52, m * 40, -56], [m * 34, -40], [m * 44, -34], [m * 24, -14]], s.hornC || '#c98f3c'); trace(q, [[m * 18, 18], [m * 48, 10 + w, m * 56, 34 + w]]); q.strokeStyle = INK; q.lineWidth = 5; q.stroke(); q.strokeStyle = b; q.lineWidth = 2.4; q.stroke(); }
    cel(q, [[-28, -14], [0, -34, 28, -14], [30, 8], [17, 38], [0, 44, -17, 38], [-30, 8]], c, d, [[8, -50], [60, -50], [60, 60], [2, 60], [14, 4]]);
    poly(q, [[-14, 22], [0, 16, 14, 22], [12, 36], [0, 41, -12, 36]], b, 2.4); q.fillStyle = INK; q.fillRect(-7, 22, 4, 4); q.fillRect(4, 22, 4, 4);
    s.eye = s.eye || '#ff2a2a'; s.eyeW = '#ffe9a0'; eyes(q, s, { y: -4, sp: 14 });
    poly(q, [[-16, 36], [-10, 50, 0, 46], [10, 50, 16, 36], [0, 42]], p.mouth ? '#5a1420' : d, 2.4);
    q.restore();
    if (p.ball) { q.fillStyle = '#fff'; q.beginPath(); q.arc(108, 118 + w, 9 * p.ball, 0, TAU); q.fill(); }
  }
  // a long sword in its sheath, tip (x0,y0) to pommel (x1,y1)
  function sword(q, s, x0, y0, x1, y1) {
    const at = k => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k], [gx, gy] = at(0.7), n = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / n, uy = (y1 - y0) / n;
    limb(q, [at(0), at(0.68)], 9, s.sword, shade(s.sword, -0.35));
    limb(q, [at(0.74), at(1)], 6, '#e8dcc0', '#a8987a');
    limb(q, [[gx + uy * 11, gy - ux * 11], [gx - uy * 11, gy + ux * 11]], 5, '#e8b83a', '#a87a1a');
  }
  // the hero from behind, flying up the screen (same 200 box)
  function heroBack(q, s, p, fire) {
    const k = s.skin, kd = shade(k, -0.28), t = s.topC, td = shade(t, -0.32), u = s.trim, ud = shade(u, -0.34), g = s.glove, gd = shade(g, -0.34), w = p.wave;
    const up = Math.max(60, HAIR_UP[s.hair] || 0), z = Math.min(0.88, 194 / (164 + up)) * (s.build === 'small' ? 0.86 : 1), top = 64 + up;
    q.save(); q.translate(100, Math.max(3 + top * z, 112)); q.scale(z, z);
    if (s.cape) cel(q, [[-30, -30], [30, -30], [42 + w * 4, 44], [22 + w * 6, 62], [w * 8, 54], [-20 + w * 6, 66], [-42 + w * 4, 46]], s.cape, shade(s.cape, -0.36), [[6, -40], [70, -40], [70, 80], [12, 80]]);
    const armor = s.top === 'armor', body = armor ? s.plate || '#f4efe0' : t, bodyD = shade(body, armor ? -0.24 : -0.32), arm = armor ? t : k, armD = armor ? td : kd;
    if (s.coat) for (const m of [-1, 1]) cel(q, [[m * 2, 24], [m * 25, 22], [m * 38 + w * 4, 82], [m * 10 + w * 5, 74]], t, td, m > 0 ? [[14, 20], [70, 20], [70, 90], [22, 90]] : [[-8, 20], [0, 20], [0, 90], [-16, 90]]);
    limb(q, [[-12, 30], [-18 - w, 58], [-22 - w * 2, 78]], 22, t, td); limb(q, [[12, 30], [22 + w, 52], [34 + w * 3, 66]], 22, t, td);
    limb(q, [[-22 - w * 2, 76], [-26 - w * 2, 92]], 18, s.boot, shade(s.boot, -0.34)); limb(q, [[34 + w * 3, 65], [46 + w * 3, 77]], 18, s.boot, shade(s.boot, -0.34));
    if (!fire) { // fists low, chest open
      limb(q, [[-32, -24], [-54 - w, -2], [-46, 26 + w * 2]], 17, arm, armD); limb(q, [[32, -24], [54 + w, -2], [46, 26 - w * 2]], 17, arm, armD);
      limb(q, [[-50, 14 + w], [-46, 28 + w * 2]], 18, g, gd); limb(q, [[50, 14 - w], [46, 28 - w * 2]], 18, g, gd);
    }
    if (!s.cape || fire) cel(q, [[-38, -32], [-20, -44, 0, -42], [20, -44, 38, -32], [36, 2, 23, 20], [24, 36], [-24, 36], [-23, 20], [-36, 2, -38, -32]], body, bodyD, [[8, -60], [60, -60], [60, 60], [6, 60], [18, 0]]);
    if (armor && !s.cape) for (const y of [-14, 0]) { trace(q, [[-24, y - 4], [0, y + 4, 24, y - 4]]); q.strokeStyle = shade(body, -0.45); q.lineWidth = 2.6; q.stroke(); }
    if (!s.cape && !armor && !s.sword) { oval(q, 0, -8, 14, 14, '#fff', 2.8); q.fillStyle = u; star(q, 0, -8, 10.5, 4.4); q.fill(); }
    if (armor) for (const m of [-1, 1]) cel(q, [[m * 18, -44], [m * 48, -56, m * 60, -28], [m * 40, -16, m * 24, -20]], u, ud, [[m * 34, -60], [m * 80, -60], [m * 80, 0], [m * 40, 0]]);
    else for (const m of [-1, 1]) poly(q, [[m * 26, -39], [m * 42, -34], [m * 40, -16], [m * 27, -14]], u, 2.8);
    if (s.sword) sword(q, s, -26, 24, 36, -62);
    poly(q, [[-26, 18], [0, 25, 26, 18], [26, 31], [0, 38, -26, 31]], u); poly(q, [[8, 32], [24 + w * 4, 60], [14 + w * 4, 64], [0, 36]], ud, 2.8);
    limb(q, [[0, -42], [0, -52]], 17, k, kd);
    q.save(); q.translate(0, -64 + p.head); hairOver(q, s, k, kd, w); q.restore();
    if (fire) for (const m of [-1, 1]) { // both palms thrown up beside the head
      limb(q, [[m * 33, -26], [m * 56, -54], [m * 34, -96]], 16, arm, armD); limb(q, [[m * 45, -74], [m * 33, -98]], 18, g, gd);
      oval(q, m * 29, -108, 11, 12, k, 3);
    }
    q.restore();
  }
  function hairOver(q, s, k, kd, w) {
    const c = s.hairC, d = shade(c, -0.3), v = w * 3;
    const cut = [[8, -100], [90, -100], [90, 60], [10, 60], [20, -20]];
    for (const m of [-1, 1]) oval(q, m * 25, 2, 5.4, 8, m > 0 ? kd : k, 2.8);
    cel(q, [[-25, -8], [-27, -34, 0, -35], [27, -34, 25, -8], [24, 16, 0, 20], [-24, 16, -25, -8]], k, kd, cut);
    if (s.head === 'feeler') for (const m of [-1, 1]) { trace(q, [[m * 9, -28], [m * 12, -50, m * 22 + v, -46]]); q.strokeStyle = INK; q.lineWidth = 7; q.stroke(); q.strokeStyle = k; q.lineWidth = 3; q.stroke(); }
    if (s.band) poly(q, [[-26, -12], [0, -6, 26, -12], [26, -4], [0, 2, -26, -4]], s.band, 2.4);
    if (s.hair === 'none') return;
    if (s.hair === 'long') cel(q, [[-28, 0], [-46, 22, -36 + v, 58], [-22, 48], [-14 + v, 76], [2, 54], [16 + v, 78], [24, 48], [38 + v, 56], [46, 20, 28, 0], [40 + v, -24], [22, -28], [24 + v, -58], [6, -38], [0 + v, -70], [-10, -38], [-28 + v, -52], [-22, -26], [-42 + v, -22]], c, d, cut);
    else if (s.hair === 'flame') cel(q, [[-27, 6], [-34, -28, -22, -36], [-24 + v, -58], [-9, -48], [-2 + v, -88], [11, -52], [24 + v, -66], [24, -36], [36, -26, 27, 6], [12, 0], [0, 14], [-12, 0]], c, d, cut);
    else if (s.hair === 'tail' || s.hair === 'bun') { cel(q, [[-27, 4], [-36, -34, 0, -38], [36, -34, 27, 4], [0, 16]], c, d, cut); if (s.hair === 'bun') { oval(q, -24, -30, 12, 12, c); oval(q, 24, -30, 12, 12, d); } else cel(q, [[-9, -20], [9, -20], [15 + v, 24], [4 + v * 2, 62], [-12 + v, 26]], c, d, [[2, -30], [40, -30], [40, 70], [6, 70]]); }
    else if (s.hair === 'short') cel(q, [[-27, 8], [-36, -30, -10, -36], [-2 + v, -48], [8, -37], [36, -32, 27, 8], [14, 3], [0, 13], [-14, 3]], c, d, cut);
    else cel(q, [[-24, 10], [-50, 8], [-34, -4], [-58 + v, -18], [-34, -20], [-50 + v, -50], [-25, -36], [-24 + v, -72], [-5, -44], [6 + v, -82], [14, -43], [36 + v, -66], [30, -33], [58 + v, -40], [37, -16], [56, -2], [33, 1], [44, 14], [20, 10], [10, 3], [0, 18], [-10, 3]], c, d, cut);
  }

  // how far hair, horns or feelers rise over the head's centre: figures are
  // fitted to their box from it, so nobody is cropped and nobody is tiny
  const HAIR_UP = { flame: 88, spike: 82, long: 70, mohawk: 68, short: 50, bun: 44, tail: 42 };
  const HEAD_UP = { bug: 74, horned: 60, feeler: 52, majin: 62, robot: 54, imp: 50, seed: 48, lizard: 50 };
  // ---------- frames ----------
  const STEPS = 6, frames = new Map(), LRU = 56;
  let specOf = () => null;
  function frame(id, shiny, pose = 'idle', step = 0, size = 0) {
    const s0 = specOf(id); if (!s0) return null;
    size = size || (s0.big ? 256 : 160);
    let set = frames.get(id);
    if (!set) { set = {}; if (frames.size >= LRU) frames.delete(frames.keys().next().value); }
    else frames.delete(id);
    frames.set(id, set); // most recent last
    const key = pose + step + (shiny ? 's' : '') + '_' + size;
    if (set[key]) return set[key];
    const s = Object.assign({}, s0);
    if (shiny) { s.hairC = '#fff3b0'; s.topC = '#e8b93a'; s.trim = '#fff6cf'; s.cape = s.cape && '#fff0b8'; }
    const cv = mk(size, size, q => {
      q.scale(size / BOX, size / BOX);
      if (s.back && (pose === 'fly' || pose === 'blast')) return heroBack(q, s, poseOf('idle', step / STEPS), pose === 'blast');
      const p = poseOf(pose, step / STEPS);
      if (s.kind === 'dragon') dragon(q, s, p);
      else { // fit: tall hair and big builds stay inside the box
        const up = Math.max(40, HAIR_UP[s.hair] || 0, HEAD_UP[s.head] || 0) * BUILDS[s.build || 'mid'][2], z = 193 / (135 + up + (s.build === 'small' ? 5 : 0)) * (s.zoom || 1);
        q.translate(100, 197 - 192 * z); q.scale(z, z); q.translate(-100, 0); figure(q, s, p);
      }
    });
    cv.complete = true; cv.naturalWidth = cv.naturalHeight = size;
    return set[key] = cv;
  }
  function spriteMaker(id, shiny) { return frame(id, shiny, 'idle', 0, specOf(id) && (specOf(id).back || specOf(id).big) ? 256 : 160); }
  // an enemy's live frame: what it is doing picks the pose
  function actor(br) {
    const still = SETTINGS.reduceFlash && SETTINGS.reduceShake;
    const wind = lifeWindup.get(br) || 0, rec = lifeRecoil(br);
    if (rec > 0.15) return frame(br.poke.id, br.shiny, 'fire');
    if (wind > 0.12) return frame(br.poke.id, br.shiny, 'charge', Math.min(STEPS - 1, (wind * STEPS) | 0));
    const u = (((br.animPh ?? G.time * 2) / TAU) * 0.8 + (br.wobble || 0)) % 1;
    const step = still ? 0 : Math.floor(((u % 1) + 1) % 1 * STEPS);
    return frame(br.poke.id, br.shiny, br.dive ? 'dive' : 'idle', step);
  }
  return { mk, rng, shade, poly, oval, cel, limb, trace, star, figure, frame, spriteMaker, actor, STEPS, INK,
    setSpecs(f) { specOf = f; frames.clear(); }, spec: id => specOf(id),
    stats: () => ({ ids: frames.size, frames: [...frames.values()].reduce((n, s) => n + Object.keys(s).length, 0) }) };
})();
