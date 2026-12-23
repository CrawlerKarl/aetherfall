'use strict';
// Living creatures: the painted sheet bent by its skeleton rig, posed on the CPU straight into the sprite batch.
// Rigs and motion names come from Aetherfall (js/aetherlife.js); this is a lean port for one shared vertex buffer.
(() => {
const { TAU, clamp, smooth } = LS, DEG = Math.PI / 180;
const meshes = new Map(), occs = {};
const GAIN = { flap: 1.4, swing: 1.8, wave: 1.45, nod: 1.6, pulse: 1.2, bob: 1.2 };
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [p, q] = P[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; };
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / L, 0, 1) : 0; return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); };
LS.sheetReady = (realm, img) => { const c = document.createElement('canvas'); c.width = 384; c.height = 256; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(img, 0, 0, 384, 256); occs[realm] = q.getImageData(0, 0, 384, 256).data; for (const k of [...meshes.keys()]) if (k >> 6 === realm) meshes.delete(k); };
const cellRect = c => c === 0 ? [0, 0, 768] : [768 + (c - 1) % 3 * 256, ((c - 1) / 3 | 0) * 256, 256];
LS.cellRect = cellRect;
function build(realm, cell) {
  const id = LS.SHEETS[realm][cell], rig = LS.RIGS[id], N = cell === 0 ? 30 : cell >= 9 ? 22 : 13, V = N + 1, nv = V * V;
  const [sx, sy, sz] = cellRect(cell), occ = occs[realm], rest = new Float32Array(nv * 2), uv = new Float32Array(nv * 2);
  for (let i = 0; i < nv; i++) { const x = i % V / N, y = (i / V | 0) / N; rest[i * 2] = x; rest[i * 2 + 1] = y; uv[i * 2] = (sx + 0.5 + x * (sz - 1)) / 1536; uv[i * 2 + 1] = (sy + 0.5 + y * (sz - 1)) / 1024; }
  const ix = []; const full = (x, y) => { if (!occ) return true; const s = sz / 4 / N, x0 = Math.floor(sx / 4 + (x - 0.4) * s), x1 = Math.ceil(sx / 4 + (x + 1.4) * s), y0 = Math.floor(sy / 4 + (y - 0.4) * s), y1 = Math.ceil(sy / 4 + (y + 1.4) * s); for (let Y = Math.max(sy / 4, y0); Y < Math.min((sy + sz) / 4, y1); Y++) for (let X = Math.max(sx / 4, x0); X < Math.min((sx + sz) / 4, x1); X++) if (occ[(Y * 384 + X) * 4 + 3] > 8) return true; return false; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (full(x, y)) { const a = y * V + x; ix.push(a, a + 1, a + V, a + 1, a + V + 1, a + V); }
  const parts = [], sum = new Float32Array(nv);
  for (const p of rig.parts || []) {
    if (!p.poly || p.poly.length < 3) continue; const P = p.poly.map(a => [a[0] / 100, a[1] / 100]); let cx = 0, cy = 0; for (const a of P) { cx += a[0] / P.length; cy += a[1] / P.length; } const px = p.piv ? p.piv[0] / 100 : cx, py = p.piv ? p.piv[1] / 100 : cy, f = Math.max(0.03, (p.feather == null ? 8 : p.feather) / 100);
    const w = new Float32Array(nv), s = new Float32Array(nv); let mx = 1e-6; for (let i = 0; i < nv; i++) { const x = rest[i * 2], y = rest[i * 2 + 1]; let q = 1; if (!inPoly(x, y, P)) { let d = 9; for (let a = 0, b = P.length - 1; a < P.length; b = a++) d = Math.min(d, segD(x, y, P[b], P[a])); q = Math.max(0, 1 - d / f); } w[i] = smooth(q); if (q > 0) { s[i] = Math.hypot(x - px, y - py); if (q > 0.5) mx = Math.max(mx, s[i]); } sum[i] += w[i]; }
    const boss = cell === 0, amp0 = (p.amp == null ? 12 : p.amp), g = boss ? 1.15 : GAIN[p.m] || 1.3; const lim = p.lim || [40, 40];
    parts.push({ m: p.m || 'swing', px, py, w, s, mx, amp: p.m === 'pulse' ? Math.min(0.18, amp0 * g) : p.m === 'bob' ? amp0 / 100 * g : amp0 * g * DEG, ln: Math.max(amp0, lim[0]) * DEG, lp: Math.max(amp0, lim[1]) * DEG, k: Math.max(1, Math.round(p.k || 1)), ph: p.ph || 0, side: Math.sign(cx - px) || 1, ax: Math.cos(Math.atan2(cy - py, cx - px)), ay: Math.sin(Math.atan2(cy - py, cx - px)), fold: p.fold || 0, lift: (p.lift || 0) / 60, curl: p.curl == null ? 1 : p.curl, dir: (p.dir == null ? 90 : p.dir) * DEG, wing: p.m === 'flap', tr: p.m === 'wave' ? 0.9 : p.m === 'swing' ? 0.45 : p.m === 'flap' ? 0.2 : 0 });
  }
  for (const p of parts) { const vi = [], vw = [], vg = [], vs = []; for (let i = 0; i < nv; i++) if (p.w[i] > 0) { const s = Math.min(1.25, p.s[i] / p.mx); vi.push(i); vw.push(p.w[i] / Math.max(1, sum[i])); vs.push(s); vg.push(p.m === 'flap' ? 0.3 + 0.7 * smooth(Math.min(1, s)) : p.m === 'wave' ? Math.pow(s, 1.15) : 1); } p.vi = Uint16Array.from(vi); p.vw = Float32Array.from(vw); p.vg = Float32Array.from(vg); p.vs = Float32Array.from(vs); p.w = p.s = null; }
  const b = rig.body || {}; return { nv, rest, uv, ix: Uint16Array.from(ix), parts, period: rig.period || 1.6, bob: Math.max((b.bob || 0), cell ? 2.6 : 1.2) / 100, br: Math.max(b.breathe || 0.018, 0.022), bk: b.k || 1, bph: b.ph || 0, bx: b.piv ? b.piv[0] / 100 : 0.5, by: b.piv ? b.piv[1] / 100 : 0.88, acc: new Float32Array(nv * 2) };
}
const lim = (a, p) => { const L = a < 0 ? p.ln : p.lp, x = Math.abs(a); if (x <= 0.7 * L) return a; const y = L * (0.7 + 0.3 * Math.tanh((x / L - 0.7) / 0.3)); return a < 0 ? -y : y; };
// size: drawn width in field units. o: { ph, gain, dx, dy, wind, sx, sy, rot }
LS.drawCreature = (realm, cell, x, y, size, face, o, tint, flags) => {
  const key = realm << 6 | cell; let m = meshes.get(key); if (!m) { if (!occs[realm]) return; m = build(realm, cell); meshes.set(key, m); }
  const S = LS.G.sprite(); if (S.nv + m.nv > 26000 || S.ni + m.ix.length > 60000) return;
  const { rest, acc, nv, parts } = m; acc.fill(0); const t = o.ph / m.period, gain = o.gain, Dx = o.dx * face, Dy = o.dy, wind = o.wind;
  for (const p of parts) {
    const ph = TAU * (t * p.k + p.ph), { px, py, vi, vw, vg, vs } = p, n = vi.length, trail = p.tr * (p.ax * Dy - p.ay * Dx);
    if (p.m === 'flap') { const f = Math.sin(ph + 0.45 * Math.sin(ph)), ang = lim(-p.side * (p.amp * gain * f + wind * 0.5) + trail, p), sc = 1 - p.fold * (0.5 - 0.5 * f) * Math.min(1, gain); for (let j = 0; j < n; j++) { const i = vi[j], g = vg[j], a = ang * g, q = 1 - (1 - sc) * g; let dx = rest[i * 2] - px, dy = rest[i * 2 + 1] - py; const al = dx * p.ax + dy * p.ay; dx -= p.ax * al * (1 - q); dy -= p.ay * al * (1 - q); const c = Math.cos(a), s = Math.sin(a), w = vw[j]; acc[i * 2] += w * (px + dx * c - dy * s - rest[i * 2]); acc[i * 2 + 1] += w * (py + dx * s + dy * c - rest[i * 2 + 1]); } continue; }
    if (p.m === 'wave') { const K = p.curl * Math.PI; for (let j = 0; j < n; j++) { const i = vi[j], a = lim(p.amp * gain * Math.sin(ph - K * vs[j]) + trail, p) * vg[j], dx = rest[i * 2] - px, dy = rest[i * 2 + 1] - py, c = Math.cos(a), s = Math.sin(a), w = vw[j]; acc[i * 2] += w * (px + dx * c - dy * s - rest[i * 2]); acc[i * 2 + 1] += w * (py + dx * s + dy * c - rest[i * 2 + 1]); } continue; }
    let a = 0, sc = 1, tx = 0, ty = 0; if (p.m === 'pulse') sc = 1 + p.amp * Math.sin(ph); else if (p.m === 'bob') { tx = Math.cos(p.dir) * p.amp * Math.sin(ph); ty = Math.sin(p.dir) * p.amp * Math.sin(ph); } else { a = lim(p.amp * gain * Math.sin(ph) + trail - (p.m === 'nod' ? wind * 0.16 * p.side : 0), p); if (p.lift) ty = -p.lift * Math.max(0, Math.cos(ph)); }
    const c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < n; j++) { const i = vi[j], w = vw[j], dx = (rest[i * 2] - px) * sc, dy = (rest[i * 2 + 1] - py) * sc; acc[i * 2] += w * (px + dx * c - dy * s + tx - rest[i * 2]); acc[i * 2 + 1] += w * (py + dx * s + dy * c + ty - rest[i * 2 + 1]); }
  }
  const bp = Math.sin(TAU * (t * m.bk + m.bph)), sy = (1 + m.br * bp) * o.sy, sx = (1 - m.br * 0.5 * bp) * o.sx, bob = -m.bob * bp * gain, c = Math.cos(o.rot), s = Math.sin(o.rot); const f = S.f, u = S.u, v0 = S.nv;
  for (let i = 0; i < nv; i++) { const dx = (rest[i * 2] + acc[i * 2] - 0.5) * sx * face, dy = (rest[i * 2 + 1] + acc[i * 2 + 1] - 0.5) * sy + bob, q = (v0 + i) * 6; f[q] = x + (dx * c - dy * s) * size; f[q + 1] = y + (dx * s + dy * c) * size; f[q + 2] = m.uv[i * 2]; f[q + 3] = m.uv[i * 2 + 1]; u[q + 4] = tint; u[q + 5] = flags; }
  const ix = m.ix; for (let i = 0, k = S.ni; i < ix.length; i++) S.ix[k + i] = ix[i] + v0; S.nv += nv; S.ni += ix.length;
};
})();
