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
  // ---------- ink helpers: every shape gets a base, a shadow side, a soft
  // form gradient and a lit edge, so nothing reads as a flat sticker ----------
  function trace(q, pts) { // [x,y] line · [cx,cy,x,y] curve
    q.beginPath();
    pts.forEach((p, i) => i ? (p.length === 2 ? q.lineTo(p[0], p[1]) : q.quadraticCurveTo(p[0], p[1], p[2], p[3])) : q.moveTo(p[0], p[1]));
  }
  function poly(q, pts, fill, ink = 2.6) {
    trace(q, pts); q.closePath();
    if (fill) { q.fillStyle = fill; q.fill(); }
    if (ink) { q.strokeStyle = INK; q.lineWidth = ink; q.stroke(); }
  }
  function oval(q, x, y, a, b, fill, ink = 2.6, r = 0) {
    q.beginPath(); q.ellipse(x, y, a, b, r, 0, Math.PI * 2);
    if (fill) { q.fillStyle = fill; q.fill(); }
    if (ink) { q.strokeStyle = INK; q.lineWidth = ink; q.stroke(); }
  }
  function line(q, pts, c, w = 1.8) { trace(q, pts); q.strokeStyle = c; q.lineWidth = w; q.stroke(); }
  const tone = (c, k) => c[0] === '#' ? shade(c, k) : c;
  function cel(q, pts, fill, dark, sh) {
    poly(q, pts, fill, 0); q.save(); trace(q, pts); q.closePath(); q.clip();
    poly(q, sh, dark, 0);
    q.save(); q.translate(2.6, 3); trace(q, pts); q.closePath(); q.strokeStyle = tone(fill, 0.42); q.lineWidth = 3; q.globalAlpha = 0.75; q.stroke(); q.restore();
    q.restore(); poly(q, pts, null);
  }
  // a tapered, muscled limb along a bend: `prof` is the width at five stations
  const ARM = [1.18, 1.02, 0.84, 0.98, 0.74], LEG = [1.22, 1.12, 0.86, 0.96, 0.7], TUBE = [1, 1, 1, 1, 1], BAGGY = [1.1, 1.26, 1.3, 1.42, 0.96];
  function limb(q, pts, w, fill, dark, prof = TUBE) {
    const N = 14, c = [], L = [], R = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, [a, b, e] = pts.length > 2 ? pts : [pts[0], [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2], pts[1]];
      // through the joint, with the corner only just rounded
      const u = t < 0.5 ? t * 2 : t * 2 - 1, A = t < 0.5 ? a : b, B = t < 0.5 ? b : e;
      c.push([A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]);
    }
    if (pts.length > 2) for (const j of [6, 7, 8]) c[j] = [(c[j - 1][0] + c[j][0] * 2 + c[j + 1][0]) / 4, (c[j - 1][1] + c[j][1] * 2 + c[j + 1][1]) / 4];
    c.forEach((p, i) => {
      const a = c[Math.max(0, i - 1)], b = c[Math.min(N, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = i / N * 4, j = Math.min(3, k | 0);
      const r = w / 2 * (prof[j] + (prof[j + 1] - prof[j]) * (k - j)), nx = -(b[1] - a[1]) / d * r, ny = (b[0] - a[0]) / d * r;
      L.push([p[0] + nx, p[1] + ny]); R.unshift([p[0] - nx, p[1] - ny]);
    });
    const e = c[N], f = c[N - 1], g = c[0], h = c[1], ext = (p, o, k) => { const d = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1; return [p[0] + (p[0] - o[0]) / d * k, p[1] + (p[1] - o[1]) / d * k]; };
    const P = [...L, [...ext(e, f, w * 0.5 * prof[4]), ...R[0]], ...R.slice(1), [...ext(g, h, w * 0.5 * prof[0]), ...L[0]]];
    poly(q, P, dark, 0); q.save(); trace(q, P); q.closePath(); q.clip();
    q.save(); q.translate(-w * 0.27, -w * 0.1); poly(q, P, fill, 0); q.restore();
    q.save(); q.translate(-w * 0.24, -w * 0.05); line(q, c, tone(fill, 0.4), w * 0.15); q.restore();
    q.restore(); poly(q, P, null);
    return c;
  }
  const star = (q, x, y, R, r, n = 5) => { q.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, d = i % 2 ? r : R; q.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } q.closePath(); };
  const flip = (a, m) => a.map(v => v.map((n, i) => i % 2 ? n : n * m));

  // ---------- poses (offsets round a 200×200 box, hips at 100,128) ----------
  const TAU = Math.PI * 2;
  function poseOf(name, u) {
    const s = Math.sin(u * TAU), c = Math.cos(u * TAU);
    if (name === 'charge') return { y: 3 + s, lean: -0.05, head: 3, armL: [[-30, 8], [-6 + s, 26]], armR: [[30, 8], [8 + s, 26]], legL: [[-16, 24], [-24, 46]], legR: [[14, 22], [24, 42]], ball: 0.7 + 0.3 * u, wave: s, mouth: 1 };
    if (name === 'fire') return { y: -3, lean: 0.04, head: -1, armL: [[-24, 22], [-10, 50]], armR: [[24, 22], [10, 50]], legL: [[-20, 18], [-34, 32]], legR: [[18, 16], [32, 30]], ball: 1.25, wave: 1, mouth: 1 };
    if (name === 'dive') return { y: 4, lean: 0.12, head: 5, armL: [[-26, 14], [-4, 56]], armR: [[34, -10], [46, -28]], legL: [[-18, 4], [-22, -20]], legR: [[16, 6], [26, -12]], wave: s, mouth: 1 };
    if (name === 'fly') return { back: 1, y: 4 + 2 * s, lean: 0.02 * c, head: 0.8 * s, armL: [[-36 - s, 20], [-34, 46 + 2 * c]], armR: [[36 + s, 20], [34, 46 - 2 * c]], legL: [[-15, 28], [-19 - 2 * s, 58]], legR: [[16, 22], [30 + 2 * c, 42]], wave: s };
    if (name === 'blast') return { back: 1, over: 1, y: 14 + s, lean: 0, head: 1, armL: [[-42, -22], [-20, -62]], armR: [[42, -22], [20, -62]], legL: [[-15, 26], [-20 - s, 54]], legR: [[16, 20], [28, 38]], wave: s };
    if (name === 'guard') return { y: 2.5 * s, lean: -0.05, head: 0.8 * s, armL: [[-34, 16], [-24, 38 + s]], armR: [[34, 12], [30, -12 + 1.5 * c]], legL: [[-20, 26 + s], [-30, 56]], legR: [[16, 22 - s], [24, 50]], wave: s, mouth: 0 };
    return { y: 2.5 * s, lean: 0.025 * c, head: 0.8 * s, armL: [[-31 - s, 18], [-23, 42 + 1.5 * c]], armR: [[31 + s, 18], [23, 42 - 1.5 * c]],
      legL: [[-16, 27 + s], [-21 - 2 * s, 56 + 2 * c]], legR: [[14, 25 - s], [23 + 2 * c, 50 - 2 * s]], wave: s, mouth: 0 };
  }
  const BUILDS = { mid: [1.04, 1, 0.84], slim: [0.84, 0.84, 0.82], brute: [1.44, 1.42, 0.76], small: [0.8, 0.84, 1.02] };

  // ---------- hair: drawn round a head centred on 0,0 radius ~26 ----------
  // locks: each tip gets a lit strand and a dark one, so hair has direction
  function mane(q, pts, c, cut) {
    cel(q, pts, c, shade(c, -0.36), cut);
    q.save(); trace(q, pts); q.closePath(); q.clip();
    for (const p of pts) {
      const x = p[p.length - 2], y = p[p.length - 1], d = Math.hypot(x, y); if (d < 34) continue;
      line(q, [[x * 0.36, y * 0.3 - 8], [x * 0.8 - y * 0.08, y * 0.7, x * 0.95, y * 0.95]], shade(c, x > 10 ? 0.12 : 0.5), 2.2);
      line(q, [[x * 0.36 + 5, y * 0.3 - 5], [x * 0.8 + 5, y * 0.7, x * 0.95, y * 0.95]], shade(c, -0.52), 1.5);
    }
    q.restore();
  }
  const CUT = [[10, -100], [100, -100], [100, 100], [12, 100], [22, -20]];
  function hairBack(q, s, w) {
    const c = s.hairC || '#2b1c38', k = w * 3;
    if (s.hair === 'long') mane(q, [[-27, -10], [-44, 30, -36 + k, 70], [-22, 60], [-12 + k, 84], [2, 66], [14 + k, 88], [22, 62], [38 + k, 72], [44, 28, 27, -10]], c, CUT);
    if (s.hair === 'tail') mane(q, [[8, -22], [46, -34, 56 + k, 10], [50 + k, 44], [40, 22], [36 + k, 40], [28, -4], [8, -6]], c, CUT);
    if (s.hair === 'braids') for (const m of [-1, 1]) for (let i = 0; i < 4; i++) oval(q, m * (29 + i * 1.5) + (i * k) / 4, 12 + i * 13, 7.5 - i, 8, shade(c, m > 0 ? -0.25 : 0.05), 2.4);
  }
  function hairFront(q, s, w) {
    const c = s.hairC || '#2b1c38', k = w * 2;
    switch (s.hair) {
      case 'crest': mane(q, [[-27, 6], [-35, -12, -28, -28], [-18, -42, 4, -46], [28 + k, -62, 62 + k, -50], [46, -44, 40, -34], [54 + k, -34, 64 + k, -22], [44, -22, 30, -8], [27, 4], [21, -12], [8, -20], [-6, -8], [-12, -20], [-22, -10]], c, CUT); break;
      case 'mane': mane(q, [[-28, 14], [-46, 6], [-36, -6], [-48 + k, -26], [-30, -28], [-30 + k, -50], [-10, -40], [0 + k, -56], [12, -40], [32 + k, -50], [32, -28], [49 + k, -24], [36, -5], [46, 8], [28, 14], [23, -10], [10, -20], [0, -12], [-10, -20], [-23, -10]], c, CUT); break;
      case 'wave': mane(q, [[-28, 4], [-40, -22, -22, -40], [-2, -62, 28 + k, -52], [48 + k, -44, 42 + k, -24], [36, -36, 24, -32], [36, -18, 27, 4], [18, -16], [2, -6], [-10, -20], [-20, -8]], c, CUT);
        line(q, [[-20, -22], [-6, -44, 22, -42]], shade(c, 0.6), 2.6); line(q, [[-14, -16], [2, -32, 22, -30]], shade(c, 0.6), 1.8); break;
      case 'mohawk': mane(q, [[-9, -16], [-16 + k, -44], [-4, -40], [2 + k, -58], [9, -40], [18 + k, -46], [10, -16]], c, [[4, -80], [40, -80], [40, 0], [4, 0]]); break;
      case 'braids': case 'long': case 'tail': mane(q, [[-28, 6], [-38, -32, 0, -38], [38, -32, 28, 6], [22, -12], [12, -22], [4, -4], [-4, -20], [-14, -4], [-20, -14]], c, CUT); line(q, [[-18, -24], [-4, -34, 12, -29]], shade(c, 0.55), 3); break;
      case 'short': mane(q, [[-28, -1], [-34, -28, -8, -36], [2 + k, -44], [10, -35], [34, -28, 28, -1], [23, -14], [12, -19], [0, -14], [-12, -19], [-23, -14]], c, CUT); line(q, [[-18, -22], [-6, -31, 8, -28]], shade(c, 0.5), 2.6); break;
      case 'bun': oval(q, -25, -27, 11, 11, c); oval(q, 25, -27, 11, 11, shade(c, -0.3)); mane(q, [[-28, 2], [-34, -30, 0, -34], [34, -30, 28, 2], [20, -16], [0, -10], [-20, -16]], c, CUT); break;
    }
  }
  // what grows from or sits on the brow (front and back views share it)
  function crown(q, s, w) {
    const c = s.hornC || '#e9dcc0', d = shade(c, -0.3);
    const both = a => { for (const m of [-1, 1]) cel(q, flip(a, m), m > 0 ? shade(c, -0.12) : c, d, [[m > 0 ? 20 : -14, -100], [m > 0 ? 90 : -2, -100], [m > 0 ? 90 : -2, 40], [m > 0 ? 30 : -14, 40]]); };
    if (s.horns === 'antler') both([[10, -26], [18, -44, 16, -62], [22, -52], [28, -46], [38, -52, 42, -68], [46, -48, 34, -36], [48, -36, 56, -44], [52, -24, 20, -20]]);
    if (s.horns === 'ram') both([[14, -28], [44, -42, 50, -12], [50, 10, 32, 10], [40, -4, 34, -12], [28, -20, 18, -16]]);
    if (s.horns === 'bolt') both([[12, -28], [26, -48], [22, -50], [42, -76], [36, -52], [41, -50], [24, -22]]);
    if (s.horns === 'fin') both([[20, -18], [30, -44, 56, -46], [48, -34], [58, -26], [47, -18], [50, -6], [24, 2]]);
    if (s.horns === 'rock') { both([[14, -26], [20, -50], [30, -46], [32, -20]]); both([[2, -30], [4, -58], [16, -52], [16, -28]]); }
    if (s.crownC) { poly(q, [[-24, -26], [-28, -46], [-13, -36], [0, -54], [13, -36], [28, -46], [24, -26], [0, -20]], s.crownC); line(q, [[-22, -30], [0, -25, 22, -30]], shade(s.crownC, 0.6), 2); oval(q, 0, -36, 3.6, 4.6, s.gem || '#ff5a6e', 1.6); }
    if (s.hat) { // a wide travelling hat, brim over the brow
      cel(q, [[-22, -20], [-14, -52, 0, -54], [14, -52, 22, -20]], s.hat, shade(s.hat, -0.3), CUT);
      cel(q, [[-62, -12 + w], [-20, -34, 0, -34], [20, -34, 62, -12 - w], [20, -8, 0, -8], [-20, -8, -62, -12 + w]], s.hat, shade(s.hat, -0.3), [[10, -40], [80, -40], [80, 0], [16, 0]]);
      for (const x of [-34, -16, 2, 20, 38]) line(q, [[x * 0.5, -30], [x, -12]], shade(s.hat, -0.36), 1.4); line(q, [[-21, -28], [0, -22, 21, -28]], s.trim || '#c8324a', 4);
    }
  }
  // ---------- heads ----------
  function eyes(q, s, o = {}) {
    const ey = o.y ?? 2, sp = o.sp ?? 11, iris = s.eye || '#5a3a2a';
    for (const d of [-1, 1]) {
      const E = [[d * (sp + 9), ey - 4], [d * (sp + 1), ey - 6, d * (sp - 6), ey + 1], [d * (sp - 4), ey + 7], [d * (sp + 4), ey + 9, d * (sp + 8), ey + 4]];
      poly(q, E, s.eyeW || '#fbf7f0', 1.5); q.save(); trace(q, E); q.closePath(); q.clip();
      const x = d * sp - d * 1.2; oval(q, x, ey + 2.4, 4.4, 5.4, shade(iris, -0.35), 0); oval(q, x, ey + 3.8, 3.2, 3.6, shade(iris, 0.25), 0); oval(q, x, ey + 2.4, 1.6, 2.2, '#120a18', 0); oval(q, x - 1.8, ey, 1.3, 1.6, '#fff', 0);
      q.fillStyle = 'rgba(30,14,40,.28)'; q.fillRect(-40, ey - 8, 80, 5); q.restore();
      line(q, o.soft ? [[d * (sp + 10), ey - 3], [d * sp, ey - 9, d * (sp - 7), ey - 1]] : [[d * (sp + 11), ey - 6], [d * (sp + 2), ey - 7, d * (sp - 8), ey + 1]], INK, 2.8);
      poly(q, o.soft ? [[d * (sp + 10), ey - 12], [d * sp, ey - 17, d * (sp - 6), ey - 12], [d * sp, ey - 13, d * (sp + 10), ey - 12]] : [[d * (sp + 13), ey - 15], [d * (sp + 2), ey - 13, d * (sp - 8), ey - 4], [d * (sp - 7), ey - 1], [d * (sp + 3), ey - 9, d * (sp + 13), ey - 15]], s.brow || (s.hairC && s.hair !== 'none' ? shade(s.hairC, -0.4) : INK), 1);
    }
  }
  function mouth(q, p, y = 18, fang) {
    if (p.mouth) { poly(q, [[-8, y - 2], [0, y - 5, 8, y - 2], [5, y + 6], [0, y + 8, -5, y + 6]], '#5a1420', 1.8); q.fillStyle = '#fff'; q.fillRect(-5, y - 2, 10, 2.4); oval(q, 0, y + 5, 3.4, 1.8, '#d8566a', 0); }
    else line(q, [[-6, y + 1], [2, y - 1.6, 8, y - 0.6]], INK, 2);
    if (fang) { poly(q, [[-9, y], [-5, y], [-7, y + 7]], '#fff', 1.2); poly(q, [[5, y], [9, y], [7, y + 7]], '#fff', 1.2); }
  }
  function headOf(q, s, p) {
    const k = s.skin, d = shade(k, -0.28), l = shade(k, 0.3), h = s.head, horn = s.hornC || '#efe3c4', w = p.wave;
    const half = [[7, -60], [60, -60], [60, 50], [2, 50], [16, 0]];
    const horns = a => { for (const m of [-1, 1]) cel(q, flip(a, m), m > 0 ? shade(horn, -0.16) : horn, shade(horn, -0.36), [[m * 26, -90], [m * 90, -90], [m * 90, 40], [m * 34, 40]]); };
    if (p.back) { // the back of a head: hair, or a bare scalp with its shadow
      if (!s.hat) for (const m of [-1, 1]) if (h === 'elf') poly(q, flip([[22, -4], [50, -18], [25, 12]], m), m > 0 ? d : k); else oval(q, m * 25, 3, 5, 7.6, m > 0 ? d : k, 2.2);
      cel(q, [[-25, -8], [-27, -34, 0, -35], [27, -34, 25, -8], [24, 16, 0, 22], [-24, 16, -25, -8]], k, d, half); hairOver(q, s, w); if (s.band) line(q, [[-26, -8], [0, -2, 26, -8]], s.band, 7); crown(q, s, w); return;
    }
    switch (h) {
      case 'imp': // the frost folk: a smooth face under a crown of ice shards
        for (const [x, r, t] of [[-20, -14, 26], [20, 14, 26], [-11, -7, 40], [11, 8, 40], [0, 0, 54]]) cel(q, [[x - 8, -22], [x + r - 1 + w, -26 - t], [x + 8, -22], [x, -12]], s.gem || '#8fd8ff', shade(s.gem || '#8fd8ff', -0.35), [[x + r * 0.5, -90], [90, -90], [90, 0], [x + 1, 0]]);
        cel(q, [[-25, -10], [-22, -30, 0, -31], [22, -30, 25, -10], [22, 18, 0, 32], [-22, 18, -25, -10]], k, d, half);
        for (const m of [-1, 1]) { poly(q, flip([[23, -10], [36, -6], [24, 8]], m), m > 0 ? d : k); line(q, flip([[17, 13], [12, 22]], m), s.gem || '#8fd8ff', 2.6); } eyes(q, s); mouth(q, p); break;
      case 'wolf':
        for (const m of [-1, 1]) { cel(q, flip([[10, -26], [24, -62 + w], [33, -16]], m), k, d, half); poly(q, flip([[17, -28], [24, -50 + w], [28, -22]], m), shade(k, -0.5), 0); }
        mane(q, [[-28, -14], [-44, 4], [-34, 8], [-42, 26], [-24, 24], [-16, 38], [0, 32], [16, 38], [24, 24], [42, 26], [34, 8], [44, 4], [28, -14], [0, -36]], k, CUT);
        cel(q, [[-14, 4], [0, -4, 14, 4], [17, 22, 0, 32], [-17, 22, -14, 4]], l, shade(k, 0.06), half); oval(q, 0, 7, 6, 4.4, INK, 0); eyes(q, s, { y: -8, sp: 12 }); mouth(q, p, 20, true); break;
      case 'lizard':
        cel(q, [[-24, -10], [-26, -32, 0, -34], [26, -32, 24, -10], [30, 14, 14, 26], [0, 32, -14, 26], [-30, 14, -24, -10]], k, d, half);
        for (const x of [-10, 0, 10]) cel(q, [[x - 6, -28], [x + w, -50 + Math.abs(x)], [x + 6, -28]], s.gem || '#e2552d', shade(s.gem || '#e2552d', -0.3), [[x + 1, -60], [60, -60], [60, 0], [x + 1, 0]]);
        for (const m of [-1, 1]) { for (const [x, y] of [[20, 12], [16, 19], [23, 5]]) oval(q, m * x, y, 1.8, 1.4, d, 0); oval(q, m * 4, 11, 1.4, 2, INK, 0); }
        eyes(q, s, { y: -3, sp: 12 }); mouth(q, p, 18, true); break;
      case 'bug': // a beetle's helm: one great horn, short feelers, mandibles
        for (const m of [-1, 1]) line(q, flip([[14, -22], [30, -34, 40 + w * 2, -24]], m), INK, 4);
        cel(q, [[-26, -2], [-30, -34, 0, -36], [30, -34, 26, -2], [18, 20, 0, 24], [-18, 20, -26, -2]], k, d, half);
        cel(q, [[-7, -26], [-6, -52, 6 + w, -66], [2, -52, 14 + w, -48], [10, -36, 8, -24]], shade(k, -0.2), shade(k, -0.5), [[4, -80], [60, -80], [60, 0], [4, 0]]);
        for (const m of [-1, 1]) { poly(q, flip([[6, 18], [22, 18, 20, 36], [14, 28, 4, 26]], m), m > 0 ? shade(horn, -0.2) : horn); cel(q, flip([[5, 1], [17, -14, 25, -4], [20, 11, 6, 8]], m), s.eye || '#e2a03a', shade(s.eye || '#e2a03a', -0.4), [[m * 14, 2], [m * 30, 2], [m * 30, 20], [m * 4, 20]]); oval(q, m * 14 - 2, -3, 2.6, 1.8, '#fff', 0); } line(q, [[0, -22], [0, 20]], shade(k, -0.5), 2); break;
      case 'robot':
        cel(q, [[-24, -24], [0, -34, 24, -24], [27, 12], [14, 28], [-14, 28], [-27, 12]], k, d, half);
        poly(q, [[-23, -8], [23, -8], [20, 8], [-20, 8]], '#160f22', 2.2); q.fillStyle = s.eye || '#ff4050'; q.fillRect(-14 + w * 4, -3, 18, 6); q.fillStyle = '#fff'; q.fillRect(-8 + w * 4, -2, 6, 2.4);
        for (const x of [-8, 0, 8]) line(q, [[x, 15], [x, 24]], shade(k, -0.5), 2); line(q, [[-20, -18], [0, -25, 20, -18]], shade(k, -0.45), 1.8);
        for (const m of [-1, 1]) oval(q, m * 27, 0, 5, 9, s.trim || '#d59a2e', 2.2);
        line(q, [[0, -30], [0, -44]], INK, 4); oval(q, 0, -46, 4.4, 4.4, s.eye || '#ff4050', 2); break;
      case 'seed': // a walking cactus: ribs, spines and one bright flower
        cel(q, [[-27, 8], [-32, -40, 0, -42], [32, -40, 27, 8], [22, 28, 0, 28], [-22, 28, -27, 8]], k, d, half);
        for (const x of [-16, 0, 16]) line(q, [[x * 0.7, -36], [x * 1.5, -10, x * 0.8, 24]], shade(k, -0.42), 2);
        for (const [x, y, a, b] of [[-29, -14, -39, -18], [-28, 4, -38, 6], [29, -14, 39, -18], [28, 4, 38, 6], [-8, -28, -10, -34], [9, -26, 13, -31]]) line(q, [[x, y], [a, b]], '#f6efd8', 2);
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + w * 0.1; oval(q, 6 + Math.cos(a) * 8, -45 + Math.sin(a) * 5, 6, 4.4, '#ff6a9a', 1.6, a); } oval(q, 6, -45, 4.4, 3.4, '#ffd93a', 1.4);
        s.eye = s.eye || '#c88a1a'; eyes(q, s, { y: -3, sp: 12 }); poly(q, [[-14, 13], [-7, 17], [0, 13], [7, 17], [14, 13], [9, 23], [0, 25, -9, 23]], '#3a1420', 1.8); break;
      case 'majin': // living jelly: a wobbling drop with bubbles and drips
        cel(q, [[-28, 6], [-34, -26, -8, -40 + w], [2, -56 + w * 2], [10, -40 + w], [34, -26, 28, 6], [30, 24, 22, 38 + w * 2], [16, 28, 9, 30], [6, 42 - w, 0, 44 - w], [-6, 42 - w, -9, 30], [-16, 28, -23, 36 - w * 2], [-30, 24, -28, 6]], k, d, half);
        q.globalAlpha = 0.5; for (const [x, y, r] of [[-17, -20, 4.6], [15, -26, 3.4], [21, -10, 2.6], [-21, 14, 3], [17, 17, 3.6]]) { oval(q, x, y, r, r, l, 0); oval(q, x - 1, y - 1, r * 0.4, r * 0.4, '#fff', 0); } q.globalAlpha = 0.85;
        line(q, [[-22, -10], [-22, -26, -8, -32]], '#fff', 4); q.globalAlpha = 1; eyes(q, s, { y: 0, soft: 1 }); mouth(q, p, 17, true); break;
      case 'mask':
        cel(q, [[-25, -16], [0, -36, 25, -16], [22, 18], [0, 34], [-22, 18]], s.trim || '#f2ead8', shade(s.trim || '#f2ead8', -0.25), half);
        for (const m of [-1, 1]) { poly(q, flip([[18, -4], [5, 4], [8, 10], [18, 7]], m), '#160f22', 1.8); oval(q, m * 11, 5, 3, 2.4, s.eye || '#8cf', 0); line(q, flip([[12, 13], [10, 26]], m), s.gem || '#c8324a', 3.4); line(q, flip([[21, -14], [12, -10]], m), s.gem || '#c8324a', 2.6); }
        cel(q, [[-6, -22], [0, -32], [6, -22], [0, -10]], s.gem || '#c8324a', shade(s.gem || '#c8324a', -0.4), [[0, -40], [20, -40], [20, 0], [0, 0]]); break;
      case 'ape':
        for (const m of [-1, 1]) { oval(q, m * 30, -4, 9, 12, d); oval(q, m * 30, -4, 4.6, 7, l, 0); }
        cel(q, [[-29, -2], [-32, -36, 0, -38], [32, -36, 29, -2], [28, 28, 0, 30], [-28, 28, -29, -2]], k, d, half);
        cel(q, [[-20, 6], [0, -2, 20, 6], [25, 34, 0, 36], [-25, 34, -20, 6]], l, shade(k, 0.06), half); for (const m of [-1, 1]) oval(q, m * 4, 9, 2, 2.6, INK, 0); s.eye = '#ff8a2a'; eyes(q, s, { y: -7, sp: 11 }); mouth(q, p, 23, true); break;
      default: // human faces, with ears for the elfin and plumes for the moth folk
        for (const m of [-1, 1]) if (h === 'elf') poly(q, flip([[22, -4], [50, -18], [25, 12]], m), m > 0 ? d : k); else { oval(q, m * 25, 3, 5, 7.6, m > 0 ? d : k, 2.2); line(q, [[m * 24, 0], [m * 27, 3, m * 24, 6]], shade(k, -0.5), 1.4); }
        cel(q, [[-25, -8], [-26, -32, 0, -33], [26, -32, 25, -8], [23, 14, 13, 25], [0, 34], [-13, 25], [-23, 14, -25, -8]], k, d, half);
        line(q, [[1, 6], [4, 12], [0, 13]], shade(k, -0.42), 1.6); q.globalAlpha = 0.5; oval(q, -15, 14, 5, 2.6, '#ff8a7a', 0); q.globalAlpha = 1;
        if (h === 'feeler') for (const m of [-1, 1]) { cel(q, flip([[8, -26], [10, -58, 40 + w * 2, -62], [44, -40, 16, -22]], m), s.gem || '#f2e2b0', shade(s.gem || '#f2e2b0', -0.3), [[m * 24, -80], [m * 80, -80], [m * 80, 0], [m * 14, 0]]); line(q, flip([[11, -26], [18, -48, 37 + w * 2, -58]], m), shade(k, -0.4), 2); }
        if (h === 'horned') horns([[13, -24], [20, -56, 36, -58], [32, -38, 25, -16]]);
        eyes(q, s, { soft: s.soft }); mouth(q, p, 19, h === 'horned');
        if (s.beard) mane(q, [[-24, 8], [-14, 14, 0, 15], [14, 14, 24, 8], [22, 32], [14, 30], [10, 48], [4, 42], [0, 60], [-5, 42], [-11, 48], [-14, 30], [-22, 32]], s.beard, CUT);
        if (s.war) for (const m of [-1, 1]) { line(q, flip([[20, 10], [10, 14]], m), s.war, 2.8); line(q, flip([[18, 16], [11, 19]], m), s.war, 2.2); }
    }
    hairFront(q, s, w);
    if (s.scout) { cel(q, [[-27, -20], [0, -28, 27, -20], [27, -8], [0, -15, -27, -8]], '#2a2438', '#15101f', half); for (const m of [-1, 1]) { oval(q, m * 12, -18, 9, 6, s.scout, 2, -m * 0.16); oval(q, m * 12 - 3, -20, 3, 1.6, '#fff', 0); } } // pilot goggles, pushed up
    if (s.band) poly(q, [[-26, -15], [0, -21, 26, -15], [26, -7], [0, -13, -26, -7]], s.band, 2);
    crown(q, s, w);
  }
  // the school emblem, on a chest, a back or a belt
  function mark(q, kind, x, y, r, c) {
    q.save(); q.translate(x, y); q.scale(r / 10, r / 10);
    if (kind === 'flame') { poly(q, [[0, -11], [9, -2, 6, 6], [0, 13, -6, 6], [-9, 0, -4, -4], [-2, 0], [2, -4, 0, -11]], c, 1.6); }
    else if (kind === 'bolt') poly(q, [[3, -12], [-7, 2], [-1, 2], [-4, 12], [7, -3], [1, -3]], c, 1.6);
    else if (kind === 'leaf') { poly(q, [[0, -12], [11, -2, 0, 12], [-11, -2, 0, -12]], c, 1.6); line(q, [[0, -8], [0, 12]], INK, 1.6); }
    else if (kind === 'wave') { line(q, [[-10, 4], [-8, -10, 3, -7], [9, -4, 4, 2]], INK, 6.4); line(q, [[-10, 4], [-8, -10, 3, -7], [9, -4, 4, 2]], c, 3.6); line(q, [[-9, 9], [0, 3, 9, 9]], c, 3); }
    else if (kind === 'rock') { poly(q, [[-10, 7], [-7, -5], [0, -11], [8, -4], [10, 7]], c, 1.6); line(q, [[0, -11], [-1, 0], [-7, 7]], INK, 1.4); line(q, [[-1, 0], [6, 7]], INK, 1.4); }
    else { q.fillStyle = c; star(q, 0, 0, 10, 4.6, 4); q.fill(); q.strokeStyle = INK; q.lineWidth = 1.6; q.stroke(); }
    q.restore();
  }
  function fist(q, x, y, r, c, m) {
    cel(q, [[x - r, y - r * 0.5], [x - r * 0.7, y - r * 1.05, x, y - r], [x + r * 0.9, y - r, x + r, y - r * 0.1], [x + r, y + r, x, y + r * 1.05], [x - r, y + r * 0.9, x - r, y - r * 0.5]], c, shade(c, -0.3), [[x + r * 0.2, y - r * 2], [x + r * 2, y - r * 2], [x + r * 2, y + r * 2], [x - r * 0.3, y + r * 2]]);
    for (const k of [-0.35, 0.05, 0.45]) line(q, [[x + k * r, y + r * 0.25], [x + k * r, y + r * 0.85]], shade(c, -0.5), 1.4);
    line(q, [[x - m * r * 0.7, y - r * 0.1], [x, y + r * 0.2, x + m * r * 0.6, y - r * 0.05]], shade(c, -0.5), 1.5);
  }
  function cloak(q, s, p, bw, sh, shx, over) { // cape, leaf mantle or tattered scarf wings
    const w = p.wave, c = s.cape, y0 = over ? sh + 2 : sh - 2;
    cel(q, [[-shx - 4, y0], [0, y0 - 9, shx + 4, y0], [shx + 24, 8, shx + 24 + w * 6, 58], [shx * 0.62 + w * 5, 48], [shx * 0.3 + w * 6, 68], [-shx * 0.1 + w * 5, 52], [-shx * 0.6 + w * 6, 70], [-shx * 0.8 + w * 4, 50], [-shx - 20 + w * 6, 60], [-shx - 22, 8, -shx - 4, y0]], c, shade(c, -0.38), [[shx * 0.3, -90], [120, -90], [120, 90], [shx * 0.5, 90]]);
    for (const k of [-0.7, -0.25, 0.25, 0.7]) line(q, [[k * shx * 0.7, y0 + 10], [k * shx * 1.1, 6, k * shx * 1.3 + w * 5, 42]], shade(c, k < 0 ? 0.28 : -0.55), 2.2);
    if (s.leaf) for (let r = 0; r < 4; r++) for (let i = -2; i <= 2; i++) mark(q, 'leaf', i * (shx * 0.42 + r * 2.4) + (r % 2) * 5 + w * r, y0 + 14 + r * 14, 8.5, shade(s.leaf, (i < 0 ? 0.18 : -0.18) - r * 0.06));
    if (over && s.mark) mark(q, s.mark, 0, y0 + 24, 13, s.markC || s.trim);
  }
  function hammer(q, s, w) { // a slab of carved stone on a long haft, slung on the back
    limb(q, [[-34, 24], [30, -66]], 7, '#8a5a34', '#5a3820'); const c = s.hammer;
    q.save(); q.translate(33, -70); q.rotate(0.62); cel(q, [[-25, -13], [-19, -19], [19, -19], [25, -13], [25, 13], [19, 18], [-19, 18], [-25, 13]], c, shade(c, -0.36), [[4, -30], [50, -30], [50, 30], [-6, 30], [6, 0]]);
    line(q, [[-11, -17], [-11, 16]], s.trim, 4); line(q, [[11, -17], [11, 16]], s.trim, 4); mark(q, 'rock', 0, 0, 8, s.ki || '#ffd166'); q.restore();
  }
  // ---------- the whole figure, seen from the front or from behind ----------
  function figure(q, s, p) {
    const [bw, lw, hs] = BUILDS[s.build || 'mid'], k = s.skin, kd = shade(k, -0.28), back = p.back;
    const top = s.topC || '#28407e', td = shade(top, -0.34), pants = s.pantsC || top, pd = shade(pants, -0.34);
    const trim = s.trim || '#d59a2e', trd = shade(trim, -0.3), glove = s.glove || k, boot = s.boot || '#f2ead8', w = p.wave;
    const sh = -48, shx = 25 * bw, leg = 18 * Math.min(1.25, lw), arm = 13.5 * lw, armor = s.top === 'armor', sleeved = s.sleeve || s.top === 'suit' || armor;
    q.save(); q.translate(100, 128 + p.y); q.rotate(p.lean);
    const HEAD = f => { q.save(); q.translate(0, sh - 26 * hs - 3 + p.head); q.scale(hs, hs); f(); q.restore(); };
    if (s.wings) for (const m of [-1, 1]) { const f = 1 + w * 0.16, c = s.wings; cel(q, flip([[8, -40], [50, -90 * f, 90, -66 * f], [80, -44], [90, -28 * f], [72, -22], [78, 0 * f], [56, -8], [48, 12], [10, -10]], m), c, shade(c, -0.3), m > 0 ? [[44, -100], [100, -100], [100, 20], [30, 20]] : [[-24, -100], [-6, -100], [-6, 20], [-40, 20]]); for (const [x, y] of [[84, -62 * f], [84, -28 * f], [72, -2]]) line(q, flip([[12, -34], [44, y * 0.8 - 12, x, y]], m), shade(c, -0.42), 2); }
    if (s.cape && !back) cloak(q, s, p, bw, sh, shx);
    if (s.hammer && !back) hammer(q, s, w);
    if (s.scarf) for (const m of [-1, 1]) cel(q, [[m * 6, sh - 2], [m * 46, sh - 16 + w * 5, m * 70, sh + 18 - w * 6], [m * 60, sh + 16], [m * 64 + w * 3, sh + 34], [m * 36, sh + 12, m * 4, sh + 14]], s.scarf, shade(s.scarf, -0.35), m > 0 ? [[20, -100], [90, -100], [90, 40], [30, 40]] : [[-26, -100], [0, -100], [0, 40], [-30, 40]]);
    if (s.tail) { const T = [[4, 4], [50, 26, 58 + w * 5, -4], [62 + w * 7, -28, 78 + w * 8, -26]]; line(q, T, INK, 16); line(q, T, shade(s.tail, -0.3), 11); q.save(); q.translate(-1.6, -2); line(q, T, s.tail, 6.4); q.restore(); }
    if (!back) HEAD(() => hairBack(q, s, w));
    if (s.coat) for (const m of [-1, 1]) { cel(q, flip([[2, -14], [20 * bw, -14], [34 * bw + w * 4 * m, 52], [10 + w * 3 * m, 42]], m), s.coat, shade(s.coat, -0.36), m > 0 ? [[16, -20], [70, -20], [70, 70], [22, 70]] : [[-8, -20], [0, -20], [0, 70], [-14, 70]]); line(q, flip([[10 + w * 3 * m, 41], [33 * bw + w * 4 * m, 50]], m), trim, 3); }
    // legs
    const hip = 10.5 * Math.min(1.2, bw);
    if (s.legs === 'robe') { cel(q, [[-20 * bw, -8], [20 * bw, -8], [26 * bw, 30], [30 * bw + w * 4, 60], [12 + w * 4, 50], [w * 5, 64], [-12 + w * 4, 50], [-28 * bw + w * 4, 60], [-26 * bw, 30]], pants, pd, [[4, -20], [80, -20], [80, 80], [10, 80]]); for (const x of [-14, -4, 9, 18]) line(q, [[x * 0.6 * bw, 2], [x * bw, 24, x * 1.35 * bw + w * 4, 48]], x < 0 ? shade(pants, 0.25) : shade(pants, -0.52), 2); line(q, [[-27 * bw + w * 4, 54], [w * 4, 56], [28 * bw + w * 4, 54]], trim, 3); }
    else for (const [m, L] of [[1, p.legR], [-1, p.legL]]) {
      const lx = m * hip, a = [lx + (L[0][0] - 13 * m) * 0.8 + 3 * m, L[0][1] + 1], b = [lx + (L[1][0] - 16 * m) * 0.9 + 4 * m, L[1][1]];
      limb(q, [[lx, -1], a, b], leg, pants, pd, s.legs === 'baggy' ? BAGGY : LEG);
      if (s.legs === 'baggy') { line(q, [[a[0] - 7, a[1] - 5], [a[0], a[1] + 1, a[0] + 7, a[1] - 3]], shade(pants, -0.5), 1.6); line(q, [[a[0] - 6, a[1] + 8], [a[0] + 1, a[1] + 11, a[0] + 6, a[1] + 6]], shade(pants, -0.5), 1.6); }
      const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
      limb(q, [[b[0] - ux * 9, b[1] - uy * 9], [b[0] + ux * 6, b[1] + uy * 6]], leg * 0.98, boot, shade(boot, -0.32));
      cel(q, [[b[0] - 8, b[1] + 2], [b[0] - m * 2, b[1] - 3, b[0] + 8, b[1] + 2], [b[0] + (m > 0 ? 15 : 9), b[1] + 13], [b[0], b[1] + 16, b[0] - (m > 0 ? 9 : 15), b[1] + 13]], boot, shade(boot, -0.32), [[b[0] + 3, b[1] - 10], [b[0] + 30, b[1] - 10], [b[0] + 30, b[1] + 30], [b[0], b[1] + 30]]);
      line(q, [[b[0] - ux * 10 - uy * leg * 0.46, b[1] - uy * 10 + ux * leg * 0.46], [b[0] - ux * 10 + uy * leg * 0.46, b[1] - uy * 10 - ux * leg * 0.46]], trim, 4);
      if (armor || s.greave) oval(q, a[0], a[1], leg * 0.42, leg * 0.46, trim, 2.2);
    }
    const arms = [[1, p.armR], [-1, p.armL]], hands = [];
    const ARMS = () => { for (const [m, A] of arms) {
      const x0 = m * shx, e = [x0 + A[0][0] - 20 * m + (bw - 1) * 14 * m, sh + 8 + A[0][1]], h = [x0 * 0.55 + A[1][0], sh + 8 + A[1][1]], c = sleeved ? s.sleeve || top : k;
      limb(q, [[x0, sh + 6], e, h], arm, c, shade(c, -0.32), ARM);
      if (!sleeved) line(q, [[x0 - 4, sh + 15], [x0 + 1, sh + 19, x0 + 5, sh + 14]], shade(k, -0.45), 1.6);
      const big = s.gauntlet && m < 0 ? 1.5 : 1, g = big > 1 ? s.gauntlet : glove, f = [e[0] + (h[0] - e[0]) * 0.42, e[1] + (h[1] - e[1]) * 0.42];
      if (g !== k) { limb(q, [f, h], arm * 0.98 * big, g, shade(g, -0.34), [1.16, 1.06, 1, 0.94, 0.9]); const dx = h[0] - e[0], dy = h[1] - e[1], n = Math.hypot(dx, dy) || 1, r = arm * 0.55 * big; line(q, [[f[0] - dy / n * r, f[1] + dx / n * r], [f[0] + dy / n * r, f[1] - dx / n * r]], trim, 3.4 * big); if (big > 1) oval(q, (f[0] + h[0]) / 2 - 1, (f[1] + h[1]) / 2, 4.6, 4.6, s.ki || '#ffd166', 1.8); }
      hands.push([h[0], h[1], arm * 0.6 * (big > 1 ? 1.36 : 1), g, m]);
    } };
    const HANDS = () => { for (const h of hands) fist(q, ...h); };
    if (!p.over) { ARMS(); if (back) HANDS(); }
    limb(q, [[0, sh + 2], [0, sh - 11]], 13 * Math.min(1.2, lw), k, kd);
    // torso
    const T = [[-shx - 3, sh + 2], [-shx * 0.5, sh - 8, 0, sh - 8], [shx * 0.5, sh - 8, shx + 3, sh + 2], [shx * 1.02, -24, 16.5 * bw, 0], [0, 9, -16.5 * bw, 0], [-shx * 1.02, -24, -shx - 3, sh + 2]];
    const Tsh = [[6, -80], [90, -80], [90, 30], [2, 30], [13, -16]], plate = s.plate || '#f4efe0', X = (a, c, wd = 2) => line(q, a, c, wd);
    if (armor) {
      cel(q, T, plate, shade(plate, -0.26), Tsh); const pd2 = shade(plate, -0.5), hi = shade(plate, 0.5);
      if (back) { X([[0, sh - 4], [0, 2]], pd2, 3); for (const y of [-34, -20]) { X([[-20 * bw, y], [0, y + 7, 20 * bw, y]], pd2); X([[-20 * bw, y + 2.4], [0, y + 9.4, 20 * bw, y + 2.4]], hi, 1.2); } if (s.mark) mark(q, s.mark, 0, -28, 11, trim); }
      else { X([[-18 * bw, -36], [-9, -24, 0, -29], [9, -24, 18 * bw, -36]], pd2, 2.4); X([[-17 * bw, -34], [-9, -22, 0, -27]], hi, 1.4); X([[0, -44], [0, -14]], pd2); cel(q, [[-19 * bw, -16], [0, -9, 19 * bw, -16], [16 * bw, 1], [0, 8, -16 * bw, 1]], trim, trd, Tsh); X([[-16 * bw, -8], [0, -2, 16 * bw, -8]], trd); oval(q, 0, -36, 5, 5.6, s.gem || s.ki || '#ff6a5a', 2); oval(q, -1.6, -38, 1.6, 1.8, '#fff', 0); }
    } else if (s.top === 'shell') {
      cel(q, T, top, td, Tsh); for (const y of [-40, -28, -16, -4]) { X([[-20 * bw, y], [0, y + 8, 20 * bw, y]], td, 3); X([[-19 * bw, y + 2.6], [0, y + 10.6, 6 * bw, y + 8]], shade(top, 0.4), 1.4); }
    } else if (s.top === 'bare') {
      cel(q, T, k, kd, Tsh); const m1 = shade(k, -0.44), hi = shade(k, 0.35);
      if (back) { X([[0, sh], [0, 2]], m1); for (const m of [-1, 1]) X([[m * 6, sh + 6], [m * 22 * bw, -34, m * 8, -18]], m1); }
      else { for (const m of [-1, 1]) { X([[m * 19 * bw, -36], [m * 14, -21, m * 1, -27]], m1, 2.4); X([[m * 13 * bw, -14], [m * 12 * bw, -6, m * 8, 0]], m1, 1.6); } X([[0, -42], [0, 0]], m1, 1.8); for (const y of [-17, -9]) X([[-8, y], [0, y + 2, 8, y]], m1, 1.6); X([[-19 * bw, -40], [-10, -44, -3, -41]], hi, 2.6); X([[-7, -21], [-2, -20]], hi, 1.6); X([[-7, -13], [-2, -12]], hi, 1.6); }
    } else {
      cel(q, T, top, td, Tsh); const fold = shade(top, -0.5), hi = shade(top, 0.34);
      if (back) { X([[-16 * bw, -30], [-8, -18, -13 * bw, -6]], fold, 1.8); X([[16 * bw, -34], [8, -20, 13 * bw, -8]], fold, 1.8); X([[-4, sh + 2], [2, -20, -2, -2]], fold, 1.6); if (s.mark && !s.cape && !s.hammer) { oval(q, 0, -27, 13, 13, shade(top, -0.45), 2.2); mark(q, s.mark, 0, -27, 10, s.markC || trim); } }
      else if (s.top === 'gi' || s.top === 'vest') {
        cel(q, [[-11 * bw, sh - 5], [11 * bw, sh - 5], [2, -16]], s.under || k, shade(s.under || k, -0.3), [[2, -80], [60, -80], [60, 0], [0, 0]]); X([[-11 * bw, sh - 5], [2, -16], [9 * bw, 2]], trim, 4.6); X([[11 * bw, sh - 5], [2, -16]], trd, 4.2);
        X([[-18 * bw, -24], [-10, -20, -4, -10]], fold, 1.7); X([[17 * bw, -26], [12, -16, 8, -8]], fold, 1.7); X([[-17 * bw, -12], [-9, -10, -5, -3]], hi, 1.4); if (s.mark) mark(q, s.mark, -13 * bw, -31, 7, s.markC || trim);
      } else {
        cel(q, [[-9, sh - 7], [9, sh - 7], [7, -12], [0, -5], [-7, -12]], trim, trd, [[1, -80], [50, -80], [50, 10], [0, 10]]); for (const y of [-38, -28, -18]) oval(q, 0, y, 1.8, 1.8, td, 0); X([[-16 * bw, -28], [-11, -18, -14 * bw, -5]], fold, 1.7); X([[16 * bw, -28], [11, -18, 13 * bw, -5]], fold, 1.7);
        if (s.top === 'robot') { oval(q, 0, -30, 9.5, 9.5, '#160f22', 2.4); oval(q, 0, -30, 6.4, 6.4, s.eye || '#ff4050', 0); oval(q, -2, -32, 2, 2, '#fff', 0); for (const m of [-1, 1]) for (const y of [-38, -10]) oval(q, m * 15 * bw, y, 2, 2, td, 0); } else if (s.mark) mark(q, s.mark, -14 * bw, -31, 7, s.markC || trim);
      }
    }
    if (!armor && s.legs !== 'robe') { // belt, knot and its blowing ends
      cel(q, [[-18 * bw, -5], [0, 1, 18 * bw, -5], [17 * bw, 6], [0, 12, -17 * bw, 6]], trim, trd, Tsh); X([[-17 * bw, 0], [0, 6, 17 * bw, 0]], trd, 1.6);
      if (s.top === 'gi') { const z = back ? -1 : 1; cel(q, [[2 * z, 6], [17 * z + w * 4, 26], [15 * z + w * 4, 36], [7 * z + w * 4, 33], [-4 * z, 9]], trim, trd, Tsh); cel(q, [[0, 6], [6 * z + w * 5, 30], [-2 * z + w * 5, 34], [-6 * z, 8]], trim, trd, Tsh); oval(q, 0, 4, 5.4, 4.6, trim, 2); }
    }
    if (back && s.hammer) hammer(q, s, w);
    if (back && s.cape) cloak(q, s, p, bw, sh, shx, true);
    // shoulders
    if (armor && !s.noPads || s.pads) for (const m of [-1, 1]) { if (s.onePad && m > 0) continue; const c = s.pads || trim, cd = shade(c, -0.32); for (const [o, z] of [[7, 0.86], [0, 1]]) cel(q, flip([[shx - 13, sh - 5 + o], [shx + 12 * z, sh - 22 + o, shx + 26 * z, sh + 2 + o], [shx + 12, sh + 12 + o, shx - 9, sh + 9 + o]], m), c, cd, [[m * 14 + (m > 0 ? 14 : 0), sh - 40], [m * 90, sh - 40], [m * 90, sh + 30], [m * 14 + (m > 0 ? 20 : 0), sh + 30]]); X(flip([[shx - 8, sh - 3], [shx + 8, sh - 13, shx + 20, sh]], m), shade(c, 0.5), 1.8); }
    if (s.scarf) { cel(q, [[-17, sh - 9], [0, sh - 1, 17, sh - 9], [20, sh + 4], [0, sh + 15, -20, sh + 4]], s.scarf, shade(s.scarf, -0.35), Tsh); X([[-16, sh - 1], [0, sh + 7, 14, sh]], shade(s.scarf, -0.5), 1.6); }
    if (!back) HANDS();
    HEAD(() => headOf(q, s, p));
    if (p.over) { ARMS(); HANDS(); }
    if (p.ball) { // ki gathering between the hands
      const x = (hands[0][0] + hands[1][0]) / 2, y = Math.max(hands[0][1], hands[1][1]) + 4, r = 15 * p.ball, c = s.ki || '#7fe9ff';
      const g = q.createRadialGradient(x, y, 0, x, y, r * 1.9); g.addColorStop(0, '#fff'); g.addColorStop(0.35, c); g.addColorStop(1, c + '00');
      q.fillStyle = g; q.beginPath(); q.arc(x, y, r * 1.9, 0, TAU); q.fill(); q.fillStyle = '#fff'; q.beginPath(); q.arc(x, y, r * 0.55, 0, TAU); q.fill();
    }
    q.restore();
  }
  // one light for everyone, laid over the finished figure: a warm key from the
  // upper left, a cool falloff below, and a thin rim in the fighter's own ki
  let rimCv = null;
  function lit(q, cv, size, s) {
    const g = q.createLinearGradient(size * 0.2, 0, size * 0.72, size); g.addColorStop(0, 'rgba(255,244,214,.26)'); g.addColorStop(0.42, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(24,14,62,.42)');
    if (!rimCv) rimCv = document.createElement('canvas'); if (rimCv.width !== size) rimCv.width = rimCv.height = size;
    const r = rimCv.getContext('2d'), o = size / 90; r.globalCompositeOperation = 'source-over'; r.clearRect(0, 0, size, size); r.drawImage(cv, 0, 0);
    r.globalCompositeOperation = 'destination-out'; r.drawImage(cv, -o, -o * 0.8); r.globalCompositeOperation = 'source-in'; r.fillStyle = s.aura || s.ki || '#8fe4ff'; r.fillRect(0, 0, size, size);
    q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = g; q.fillRect(0, 0, size, size); q.globalAlpha = 0.72; q.drawImage(rimCv, 0, 0); q.restore();
  }
  // the star serpent: a coiled night-sky body (serpent bosses, secret round)
  function dragon(q, s, p) {
    const c = s.skin, d = shade(c, -0.34), b = s.topC || '#f2d98a', w = p.wave * 3;
    const path = [[34, 176], [-6, 132, 58, 112], [150, 90 + w, 166, 128], [170, 166, 116, 160], [54, 148, 66, 96], [74, 66, 104, 66 + w]];
    for (const [x, y, a] of [[40, 118, -2.3], [80, 104, -1.7], [124, 104, -1.3], [162, 118, -0.6], [158, 160, 0.6], [64, 126, 2.9], [62, 90, -2.7]]) { q.save(); q.translate(x, y); q.rotate(a); cel(q, [[8, -11], [34 + w, -5], [24, 0], [32 + w, 9], [8, 11]], b, shade(b, -0.35), [[0, 2], [60, 2], [60, 40], [0, 40]]); q.restore(); }
    line(q, path, INK, 36); line(q, path, d, 30); q.save(); q.translate(-3, -3); line(q, path, c, 19); q.restore();
    q.save(); q.translate(-6, -5); q.setLineDash([2, 9]); line(q, path, '#fff', 3); q.setLineDash([]); q.restore();
    q.save(); q.translate(108, 58 + p.y + w); q.scale(1.06, 1.06);
    mane(q, [[-24, -18], [-52 + w, -34], [-44, -10], [-60 + w, 6], [-40, 14], [-48 + w, 36], [-20, 26], [20, 26], [48 + w, 36], [40, 14], [60 + w, 6], [44, -10], [52 + w, -34], [24, -18], [0, -48 + w]], b, CUT);
    cel(q, [[-26, -14], [0, -32, 26, -14], [28, 8], [16, 36], [0, 42, -16, 36], [-28, 8]], c, d, [[8, -50], [60, -50], [60, 60], [2, 60], [14, 4]]);
    s.gem = s.gem || '#ffd93a'; q.fillStyle = s.gem; star(q, 0, -20, 9, 4); q.fill(); q.strokeStyle = INK; q.lineWidth = 1.8; q.stroke();
    for (const m of [-1, 1]) oval(q, m * 5, 24, 2, 2.8, INK, 0);
    s.eye = s.eye || '#ffb02a'; s.eyeW = '#fff3c8'; eyes(q, s, { y: -2, sp: 14 });
    poly(q, [[-14, 33], [-9, 47, 0, 44], [9, 47, 14, 33], [0, 38]], p.mouth ? '#5a1420' : d, 2);
    q.restore();
    if (p.ball) { oval(q, 108, 118 + w, 16 * p.ball, 16 * p.ball, b + '88', 0); oval(q, 108, 118 + w, 9 * p.ball, 9 * p.ball, '#fff', 0); }
  }
  function hairOver(q, s, w) { // hair from behind, flying up the screen
    const c = s.hairC, v = w * 3, h = s.hair;
    if (!h || h === 'none') return;
    if (h === 'long') mane(q, [[-28, 0], [-46, 22, -36 + v, 58], [-22, 48], [-14 + v, 76], [2, 54], [16 + v, 78], [24, 48], [38 + v, 56], [46, 20, 28, 0], [36, -34, 0, -39], [-36, -34, -28, 0]], c, CUT);
    else if (h === 'crest') mane(q, [[-26, 12], [-37, -14, -28, -30], [-16, -46, 6, -48], [30 + v, -64, 62 + v, -48], [46, -44, 42, -32], [56 + v, -30, 66 + v, -16], [44, -16, 34, -4], [42 + v, 10], [26, 10], [14, 4], [4, 24], [-6, 6], [-14, 20]], c, CUT);
    else if (h === 'mane') mane(q, [[-24, 14], [-48, 12], [-36, -2], [-54 + v, -20], [-32, -24], [-34 + v, -52], [-12, -40], [0 + v, -58], [14, -40], [36 + v, -52], [32, -24], [55 + v, -20], [36, -2], [48, 14], [26, 14], [18 + v, 38], [6, 22], [-4 + v, 46], [-12, 22]], c, CUT);
    else if (h === 'wave') { mane(q, [[-27, 10], [-40, -20, -24, -38], [-4, -62, 28 + v, -52], [50 + v, -44, 44 + v, -22], [40, -34, 30, -28], [38, -12, 28, 12], [16, 4], [6, 18], [-6, 6], [-14, 18]], c, CUT); line(q, [[-22, -16], [-8, -42, 22, -40]], shade(c, 0.6), 2.6); }
    else if (h === 'tail' || h === 'bun' || h === 'braids') { mane(q, [[-27, 8], [-36, -34, 0, -39], [36, -34, 27, 8], [0, 20]], c, CUT);
      if (h === 'bun') { oval(q, -24, -30, 12, 12, c); oval(q, 24, -30, 12, 12, shade(c, -0.3)); } else if (h === 'braids') hairBack(q, s, w); else mane(q, [[-9, -22], [9, -22], [16 + v, 24], [4 + v * 2, 64], [-13 + v, 26]], c, CUT); }
    else if (h === 'mohawk') mane(q, [[-8, 16], [-14 + v, -40], [-3, -38], [2 + v, -58], [8, -38], [17 + v, -44], [9, 16], [0, 26]], c, CUT);
    else mane(q, [[-27, 8], [-36, -30, -10, -37], [-2 + v, -47], [8, -38], [36, -32, 27, 8], [14, 3], [0, 15], [-14, 3]], c, CUT);
  }

  // how far hair, horns or feelers rise over the head's centre: figures are
  // fitted to their box from it, so nobody is cropped and nobody is tiny
  const HAIR_UP = { crest: 66, mane: 60, wave: 62, long: 48, mohawk: 62, short: 50, bun: 44, tail: 46, braids: 46 };
  const HEAD_UP = { bug: 70, horned: 62, feeler: 66, majin: 62, robot: 56, imp: 84, seed: 58, lizard: 54, wolf: 66 };
  const HORN_UP = { antler: 72, ram: 46, bolt: 80, fin: 52, rock: 62 };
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
      const p = poseOf(s.back && pose === 'idle' ? 'guard' : pose, step / STEPS);
      if (s.kind === 'dragon') dragon(q, s, p);
      else { // fit: tall hair and big builds stay inside the box
        const hs = BUILDS[s.build || 'mid'][2], up = Math.max(38, HAIR_UP[s.hair] || 0, HEAD_UP[s.head] || 0, HORN_UP[s.horns] || 0, s.hat || s.crownC ? 58 : 0) * hs;
        const tall = Math.max(up + 26 * hs + 51, p.over ? 118 : 0), z = 190 / (tall + 74) * (s.zoom || 1);
        q.translate(100, 198 - (128 + 74) * z); q.scale(z, z); q.translate(-100, 0); figure(q, s, p);
      }
    });
    lit(cv.getContext('2d'), cv, size, s);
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
