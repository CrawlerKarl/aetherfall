// ============================================================
//  AETHERLIFE — skeletal animation for AETHERFALL's painted sprites
// ------------------------------------------------------------
//  Owner brief (2026-12-11): "make each individual sprite move like a
//  living creature rather than a still picture sliding across the screen.
//  If it's a bird, it should flap its wings."
//
//  Every production sprite (af-NNN) carries a hand-authored RIG
//  (art/aetherfall-production/rigs/NNN.json → AETHERFALL_RIGS via
//  tools/build-rigs.js): a list of body PARTS — wings, legs, tails, heads,
//  ears, fins, tentacles, antennae, glows — each a polygon over the art,
//  a pivot (shoulder, hip, tail root, neck…) and a motion. At draw time the
//  sprite is a textured MESH (GRID×GRID cells) skinned to those parts with
//  feathered weights, so a wing BENDS up out of the shoulder rather than a
//  cut-out sliding over a hole. The mesh is rendered by WebGL into one
//  shared atlas per frame (one GPU copy), then blitted by the 2D canvas.
//
//  Coordinates in a rig are 0–100 across the art square (x right, y down),
//  angles in degrees. One rig serves the base AND radiant art (their
//  silhouettes are identical — measured IoU 1.0 on all 258 ids).
//
//  Motions (`m`):
//    flap   wings: rotate about the shoulder, both sides rise together
//           (side is inferred from the polygon's centre vs its pivot);
//           `fold` foreshortens the wing on the downstroke.
//    swing  legs / arms / ears / fins / jaw: rotate amp·sin(φ). `lift`
//           (units) raises the part during its forward swing (a footfall).
//    wave   tails / tentacles / serpent bodies / antennae / cloth: a
//           travelling bend — rotation grows with distance from the pivot
//           and lags behind it (`curl` = how many half-waves ripple along).
//    nod    heads: rotate amp·sin(φ) about the neck.
//    bob    translate amp units along `dir` degrees (default up/down).
//    pulse  glows / orbs / flames: scale 1 + amp·sin(φ) about the pivot.
//  Each part: { n, m, poly:[[x,y]…], piv:[x,y], amp, k, ph, feather, fold,
//  lift, curl }. k = cycles per loop (integer → seamless), ph = 0–1 offset.
//  Rig: { plan, period (s per loop), parts, body:{ breathe, piv, bob, k, ph,
//  sway } }.
//
//  Contract: presentation only. Never reads or writes gameRand, never
//  and wherever WebGL is unavailable — the caller then draws the still art.
//  `cv._artVer` (bumped by aetherart when production art lands) gates it:
//  rigs are authored on the production art, not the procedural stand-in.
// ============================================================
const AetherLife = (() => {
  const GRID = 40;                // mesh cells per side (2.5 rig units — a bend must span several)
  const GRID_LO = 20;             // small on-screen sprites (< LO_R device px) use the coarse mesh
  const LO_R = 110;
  const STEPS = 48;               // poses per loop, each cached once as a GPU vertex buffer
  const VBO_MAX = 2400;           // cached pose buffers kept (≈ 50 species × 48 steps)
  const PAD = 0.24;               // tile margin per side (fraction of R) for limbs that swing past the art square
  const AW = 1024, AH = 1024;     // atlas
  const TEX_MAX = 96;             // GL textures kept (LRU)
  const DEG = Math.PI / 180;

  let gl = null, glc = null, failed = false;
  let prog = null, aPos = -1, aUv = -1, uTex = null, uFlash = null, uAdd = null, uAtlas = null, uOff = null, uR = null, uTint = null;
  let vboCount = 0;
  let frameNo = -1, cx = 0, cy = 0, rowH = 0, dirty = false, needClear = true;
  let enabledOverride = null;       // tests / tools may force on or off
  const meshCache = new Map();      // id → mesh
  const texCache = new Map();       // canvas → { tex, ver, used }
  const stats = { frames: 0, poses: 0, overflow: 0, snapshots: 0, poseBuilds: 0 };

  function rigs() { return typeof AETHERFALL_RIGS !== 'undefined' ? AETHERFALL_RIGS : null; }
  function rigFor(id) { const R = rigs(); return R ? R[id] || null : null; }

  function enabled() {
    if (enabledOverride != null) return enabledOverride;
    if (typeof SKIN === 'undefined' || SKIN.id !== 'aetherfall') return false;
    if (typeof SETTINGS !== 'undefined' && SETTINGS.lifeAnim === false) return false;
    return !failed;
  }

  // ---------- GL ----------
  // a_pos is the POSED vertex in art space (0..1), cached per pose step;
  // u_off/u_R place it in this frame's atlas tile
  const VS = `attribute vec2 a_pos; attribute vec2 a_uv; uniform vec2 u_atlas; uniform vec2 u_off; uniform float u_R; varying vec2 v_uv;
    void main(){ v_uv = a_uv; vec2 p = u_off + a_pos * u_R; vec2 c = p / u_atlas * 2.0 - 1.0; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); }`;
  const FS = `precision mediump float; varying vec2 v_uv; uniform sampler2D u_tex; uniform float u_flash; uniform float u_add; uniform vec3 u_tint;
    void main(){ vec4 c = texture2D(u_tex, v_uv); c.rgb = mix(c.rgb, u_tint * c.a, u_flash); gl_FragColor = c * u_add; }`;

  function initGL() {
    if (gl || failed) return !!gl;
    try {
      glc = document.createElement('canvas');
      glc.width = AW; glc.height = AH;
      gl = glc.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true, depth: false, stencil: false });
      if (!gl) throw new Error('no webgl');
      const sh = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(prog);
      aPos = gl.getAttribLocation(prog, 'a_pos');
      aUv = gl.getAttribLocation(prog, 'a_uv');
      uTex = gl.getUniformLocation(prog, 'u_tex');
      uFlash = gl.getUniformLocation(prog, 'u_flash');
      uAdd = gl.getUniformLocation(prog, 'u_add');
      uAtlas = gl.getUniformLocation(prog, 'u_atlas');
      uOff = gl.getUniformLocation(prog, 'u_off');
      uR = gl.getUniformLocation(prog, 'u_R');
      uTint = gl.getUniformLocation(prog, 'u_tint');
      gl.uniform2f(uAtlas, AW, AH);
      gl.uniform1i(uTex, 0);
      gl.enable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      glc.addEventListener && glc.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; failed = true; });
      return true;
    } catch (e) {
      failed = true; gl = null;
      return false;
    }
  }

  function texFor(canvas) {
    let t = texCache.get(canvas);
    const ver = canvas._artVer || 0;
    if (t && t.ver === ver) { t.used = stats.frames; return t.tex; }
    if (!t) {
      if (texCache.size >= TEX_MAX) { // evict the least recently used
        let old = null;
        for (const [k, v] of texCache) if (!old || v.used < old[1].used) old = [k, v];
        gl.deleteTexture(old[1].tex); texCache.delete(old[0]);
      }
      t = { tex: gl.createTexture(), ver: -1, used: 0 };
      texCache.set(canvas, t);
    }
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    t.ver = ver; t.used = stats.frames;
    return t.tex;
  }

  // ---------- mesh ----------
  function inPoly(x, y, P) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
    const qx = ax + dx * t - px, qy = ay + dy * t - py;
    return Math.sqrt(qx * qx + qy * qy);
  }
  function polyDist(x, y, P) {
    let d = Infinity;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) d = Math.min(d, segDist(x, y, P[j][0], P[j][1], P[i][0], P[i][1]));
    return d;
  }
  const smooth = t => t * t * (3 - 2 * t);

  // alpha occupancy of the art on a GRID lattice, so empty cells are never drawn
  function occupancy(img, GRID) {
    const N = GRID * 4, c = document.createElement('canvas');
    c.width = c.height = N;
    const q = c.getContext('2d', { willReadFrequently: true });
    q.drawImage(img, 0, 0, N, N);
    let data;
    try { data = q.getImageData(0, 0, N, N).data; } catch (e) { return null; }
    const occ = new Uint8Array(GRID * GRID);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (data[(y * N + x) * 4 + 3] > 6) occ[((y / 4) | 0) * GRID + ((x / 4) | 0)] = 1;
    }
    // dilate one cell so antialiased edges are never clipped
    const out = new Uint8Array(GRID * GRID);
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      let on = 0;
      for (let dy = -1; dy <= 1 && !on; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < GRID && Y < GRID && occ[Y * GRID + X]) { on = 1; break; }
      }
      out[y * GRID + x] = on;
    }
    return out;
  }

  function buildMesh(id, rig, img, GRID) {
    const occ = occupancy(img, GRID);
    const V = GRID + 1, nv = V * V;
    const rest = new Float32Array(nv * 2);
    for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) {
      rest[(y * V + x) * 2] = x / GRID; rest[(y * V + x) * 2 + 1] = y / GRID;
    }
    const idx = [];
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      if (occ && !occ[y * GRID + x]) continue;
      const a = y * V + x, b = a + 1, c = a + V, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const parts = [];
    for (const p of rig.parts || []) {
      if (!p.poly || p.poly.length < 3) continue;
      const P = p.poly.map(([x, y]) => [x / 100, y / 100]);
      const piv = p.piv ? [p.piv[0] / 100, p.piv[1] / 100] : centroid(P);
      const f = Math.max(0.005, (p.feather == null ? 8 : p.feather) / 100);
      const w = new Float32Array(nv), s = new Float32Array(nv);
      let maxD = 1e-6;
      for (let i = 0; i < nv; i++) {
        const x = rest[i * 2], y = rest[i * 2 + 1];
        let wt = inPoly(x, y, P) ? 1 : Math.max(0, 1 - polyDist(x, y, P) / f);
        wt = smooth(wt);
        w[i] = wt;
        if (wt > 0) {
          const d = Math.hypot(x - piv[0], y - piv[1]);
          s[i] = d; if (wt > 0.5 && d > maxD) maxD = d;
        }
      }
      for (let i = 0; i < nv; i++) s[i] = Math.min(1.25, s[i] / maxD);
      const C = centroid(P);
      parts.push({
        m: p.m || 'swing', piv, w, s,
        amp: p.amp == null ? defaultAmp(p.m) : p.amp,
        k: Math.max(1, Math.round(p.k || 1)), ph: p.ph || 0,
        side: Math.sign(C[0] - piv[0]) || 1,
        axis: Math.atan2(C[1] - piv[1], C[0] - piv[0]),
        fold: p.fold || 0, lift: (p.lift || 0) / 100, curl: p.curl == null ? 1 : p.curl,
        dir: (p.dir == null ? 90 : p.dir) * DEG,
      });
    }
    // normalise overlapping parts so weights never sum past 1
    const sumW = new Float32Array(nv);
    for (const p of parts) for (let i = 0; i < nv; i++) sumW[i] += p.w[i];
    for (const p of parts) for (let i = 0; i < nv; i++) if (sumW[i] > 1) p.w[i] /= sumW[i];
    const b = rig.body || {};
    return {
      id, rest, nv, idx: new Uint16Array(idx), parts, occ: !!occ,
      period: rig.period || 1.6,
      body: {
        breathe: b.breathe == null ? 0.018 : b.breathe,
        piv: b.piv ? [b.piv[0] / 100, b.piv[1] / 100] : [0.5, 0.88],
        bob: (b.bob || 0) / 100, k: Math.max(1, Math.round(b.k || 1)), ph: b.ph || 0,
        sway: (b.sway || 0) * DEG,
      },
      out: new Float32Array(nv * 2), ver: img._artVer || 0,
      gl: null, // { uv, idx, vbo: [STEPS] } — created on first render
    };
  }
  function centroid(P) {
    let x = 0, y = 0;
    for (const p of P) { x += p[0]; y += p[1]; }
    return [x / P.length, y / P.length];
  }
  function defaultAmp(m) {
    return m === 'flap' ? 28 : m === 'wave' ? 14 : m === 'nod' ? 5 : m === 'bob' ? 1.5 : m === 'pulse' ? 0.06 : 12;
  }
  // wing stroke: a quick, powerful downstroke and a slower recovery
  function flapWave(ph) { return Math.sin(ph + 0.45 * Math.sin(ph)); }

  // pose → mesh.out (normalised 0..1 art space)
  function pose(mesh, t) {
    const { rest, nv, parts, out, body } = mesh;
    const TAU = Math.PI * 2;
    for (let i = 0; i < nv * 2; i++) out[i] = rest[i];
    // parts: accumulate weighted displacement from rest
    const acc = new Float32Array(nv * 2);
    for (const p of parts) {
      const ph = TAU * (t * p.k + p.ph);
      const px = p.piv[0], py = p.piv[1];
      let ang = 0, sc = 1, tx = 0, ty = 0, perVertex = false;
      switch (p.m) {
        case 'flap': {
          const f = flapWave(ph);
          ang = -p.side * p.amp * DEG * f;
          sc = 1 - p.fold * (0.5 - 0.5 * f);
          break;
        }
        case 'swing':
          ang = p.amp * DEG * Math.sin(ph);
          if (p.lift) ty = -p.lift * Math.max(0, Math.cos(ph));
          break;
        case 'nod': ang = p.amp * DEG * Math.sin(ph); break;
        case 'bob': tx = Math.cos(p.dir) * p.amp / 100 * Math.sin(ph); ty = Math.sin(p.dir) * p.amp / 100 * Math.sin(ph); break;
        case 'pulse': sc = 1 + p.amp * Math.sin(ph); break;
        case 'wave': perVertex = true; break;
        default: ang = p.amp * DEG * Math.sin(ph);
      }
      const w = p.w;
      if (p.m === 'flap') {
        // a wing BENDS: the shoulder turns ~30% of the stroke and the tip the
        // whole of it, so the shear spreads along the wing instead of piling
        // into the shoulder band (big wings tore when they turned rigidly)
        const ax = Math.cos(p.axis), ay = Math.sin(p.axis), s = p.s;
        for (let i = 0; i < nv; i++) {
          const wi = w[i]; if (!wi) continue;
          const g = 0.3 + 0.7 * smooth(Math.min(1, s[i]));
          const a = ang * g, scv = 1 - (1 - sc) * g;
          let dx = rest[i * 2] - px, dy = rest[i * 2 + 1] - py;
          if (scv !== 1) { const along = dx * ax + dy * ay; dx -= ax * along * (1 - scv); dy -= ay * along * (1 - scv); }
          const ca = Math.cos(a), sa = Math.sin(a);
          acc[i * 2] += wi * (px + dx * ca - dy * sa - rest[i * 2]);
          acc[i * 2 + 1] += wi * (py + dx * sa + dy * ca - rest[i * 2 + 1]);
        }
        continue;
      }
      if (perVertex) {
        const s = p.s, A = p.amp * DEG, K = p.curl * Math.PI;
        for (let i = 0; i < nv; i++) {
          const wi = w[i]; if (!wi) continue;
          const si = s[i];
          const a = A * Math.pow(si, 1.15) * Math.sin(ph - K * si);
          const dx = rest[i * 2] - px, dy = rest[i * 2 + 1] - py;
          const ca = Math.cos(a), sa = Math.sin(a);
          acc[i * 2] += wi * (px + dx * ca - dy * sa - rest[i * 2]);
          acc[i * 2 + 1] += wi * (py + dx * sa + dy * ca - rest[i * 2 + 1]);
        }
        continue;
      }
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const ax = Math.cos(p.axis), ay = Math.sin(p.axis);
      for (let i = 0; i < nv; i++) {
        const wi = w[i]; if (!wi) continue;
        let dx = rest[i * 2] - px, dy = rest[i * 2 + 1] - py;
        if (sc !== 1) { dx *= sc; dy *= sc; }
        const nx = px + dx * ca - dy * sa + tx, ny = py + dx * sa + dy * ca + ty;
        acc[i * 2] += wi * (nx - rest[i * 2]);
        acc[i * 2 + 1] += wi * (ny - rest[i * 2 + 1]);
      }
    }
    // body: breathing squash about the feet, a bob and a sway
    const bph = TAU * (t * body.k + body.ph);
    const br = Math.sin(bph);
    const sy = 1 + body.breathe * br, sx = 1 - body.breathe * 0.5 * br;
    const bob = -body.bob * Math.sin(bph);
    const sw = body.sway * Math.sin(bph * 0.5 + 0.3);
    const cs = Math.cos(sw), ss = Math.sin(sw);
    const bx = body.piv[0], by = body.piv[1];
    for (let i = 0; i < nv; i++) {
      const x = rest[i * 2] + acc[i * 2], y = rest[i * 2 + 1] + acc[i * 2 + 1];
      let dx = (x - bx) * sx, dy = (y - by) * sy;
      out[i * 2] = bx + dx * cs - dy * ss;
      out[i * 2 + 1] = by + dx * ss + dy * cs + bob;
    }
    return out;
  }

  function meshFor(id, img, fine = true) {
    const rig = rigFor(id);
    if (!rig) return null;
    const key = id + (fine ? 'f' : 'c');
    let m = meshCache.get(key);
    if (!m || (img._artVer || 0) > m.ver) { // monotonic: variants without a version never thrash it
      if (m) dropMesh(m);
      m = buildMesh(id, rig, img, fine ? GRID : GRID_LO);
      meshCache.set(key, m);
    }
    return m;
  }
  function dropMesh(m) {
    if (!m.gl || !gl) return;
    gl.deleteBuffer(m.gl.uv); gl.deleteBuffer(m.gl.idx);
    for (const b of m.gl.vbo) if (b) { gl.deleteBuffer(b); vboCount--; }
    m.gl = null;
  }
  // the posed vertex buffer for one of the loop's STEPS (built once, then reused
  // by every actor of that species — a wall of 50 framed bricks costs 50 draws)
  function poseVbo(m, step) {
    if (!m.gl) {
      const uv = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uv); gl.bufferData(gl.ARRAY_BUFFER, m.rest, gl.STATIC_DRAW);
      const idx = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      m.gl = { uv, idx, vbo: new Array(STEPS).fill(null), used: 0 };
    }
    m.gl.used = stats.frames;
    let b = m.gl.vbo[step];
    if (!b) {
      if (vboCount >= VBO_MAX) evictVbos();
      b = gl.createBuffer(); vboCount++;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, pose(m, step / STEPS), gl.STATIC_DRAW);
      m.gl.vbo[step] = b; stats.poseBuilds++;
    }
    return b;
  }
  function evictVbos() { // drop the least recently drawn species' buffers
    let old = null;
    for (const m of meshCache.values()) if (m.gl && (!old || m.gl.used < old.gl.used)) old = m;
    if (old) dropMesh(old);
  }

  // ---------- frame / atlas ----------
  function begin() {
    frameNo++; stats.frames++;
    cx = 0; cy = 0; rowH = 0; needClear = true;
  }

  function alloc(T) {
    if (cx + T > AW) { cx = 0; cy += rowH; rowH = 0; }
    if (cy + T > AH) { stats.overflow++; return null; }
    const s = { x: cx, y: cy, T };
    cx += T; rowH = Math.max(rowH, T);
    return s;
  }

  // Can this sprite animate right now? (rig present, production art loaded)
  // `trusted`: the caller vouches this canvas carries the production framing
  // (an oath-tinted variant or a setup portrait of an id whose art has landed)
  function ready(img, id, trusted) {
    if (!enabled() || !img || !img.complete || !img.naturalWidth) return false;
    if (!img._artVer && !trusted) return false; // procedural stand-in: rigs are authored on the production art
    return !!rigFor(id);
  }

  // Render one posed sprite into the atlas. `tex` is the (lit) source canvas,
  // `sheen` an optional additive layer, `flash` 0..1 mixes toward white.
  // `R` is the art square's device-pixel size. Returns a slot or null.
  function render(img, id, R, t, opts = {}) {
    if (!ready(img, id, opts.trusted) || !initGL()) return null;
    R = Math.max(24, Math.min(320, Math.round(R)));
    const mesh = meshFor(id, img, R >= LO_R);
    if (!mesh || !mesh.idx.length) return null;
    const pad = Math.ceil(R * PAD), T = R + pad * 2;
    const slot = alloc(T);
    if (!slot) return null;
    if (needClear) {
      gl.viewport(0, 0, AW, AH);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      needClear = false;
    }
    const tl = ((t / mesh.period) % 1 + 1) % 1;
    const step = Math.floor(tl * STEPS) % STEPS;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, poseVbo(mesh, step));
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.gl.uv);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.gl.idx);
    gl.uniform2f(uOff, slot.x + pad, slot.y + pad);
    gl.uniform1f(uR, R);
    gl.activeTexture(gl.TEXTURE0);
    // pass 1: the (lit) art — or a flat-tinted silhouette (hit flash, boss rim/shadow)
    gl.bindTexture(gl.TEXTURE_2D, texFor(opts.tex || img));
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const tint = opts.tint || [1, 1, 1];
    gl.uniform3f(uTint, tint[0], tint[1], tint[2]);
    gl.uniform1f(uFlash, Math.max(0, Math.min(1, opts.flash || 0)));
    gl.uniform1f(uAdd, 1);
    gl.drawElements(gl.TRIANGLES, mesh.idx.length, gl.UNSIGNED_SHORT, 0);
    // pass 2: the alloy sheen, additive, glued to the moving body
    if (opts.sheen) {
      gl.bindTexture(gl.TEXTURE_2D, texFor(opts.sheen));
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1f(uFlash, 0);
      gl.uniform1f(uAdd, opts.sheenA == null ? 0.4 : opts.sheenA);
      gl.drawElements(gl.TRIANGLES, mesh.idx.length, gl.UNSIGNED_SHORT, 0);
    }
    dirty = true; stats.poses++;
    return { x: slot.x, y: slot.y, T, R, pad, frame: frameNo };
  }

  // Draw a rendered slot so the art square lands on (dx, dy, ds, ds).
  function blit(c, slot, dx, dy, ds) {
    if (!slot || slot.frame !== frameNo || !glc) return false;
    if (dirty) { stats.snapshots++; dirty = false; }
    const k = ds / slot.R;
    c.drawImage(glc, slot.x, slot.y, slot.T, slot.T, dx - slot.pad * k, dy - slot.pad * k, slot.T * k, slot.T * k);
    return true;
  }

  // Immediate convenience: render + blit centred at the current origin,
  // matching ctx.drawImage(img, -s/2, -s/2, s, s). Returns false when the
  // caller must draw the still art itself.
  function drawCentered(c, img, id, s, t, opts = {}) {
    const R = s * deviceScale(c);
    const slot = render(img, id, R, t, opts);
    if (!slot) return false;
    return blit(c, slot, -s / 2, -s / 2, s);
  }
  // device px per CSS px for the current transform (scale part only)
  function deviceScale(c) {
    try {
      const m = c.getTransform();
      return Math.max(0.5, Math.min(4, Math.hypot(m.a, m.b)));
    } catch (e) { return 2; }
  }

  return {
    begin, ready, render, blit, drawCentered, deviceScale, rigFor, enabled,
    pose, meshFor, stats,
    setEnabled(v) { enabledOverride = v; },
    reset() { for (const m of meshCache.values()) dropMesh(m); meshCache.clear(); },
    tint(hex) { const n = parseInt(String(hex).slice(1, 7), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; },
    get canvas() { return glc; },
    PAD,
  };
})();
