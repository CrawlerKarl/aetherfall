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
//  TWO THINGS ON TOP OF THE AUTHORED LOOP (2026-12-11, second pass — the
//  owner looked at the first one and still saw "pictures that move across
//  the screen"; a contact sheet of real gameplay agreed: at ~55px the
//  authored amplitudes were too timid to read, and every body ran the same
//  loop whatever it was doing):
//   1. CLASS GAINS. Every part is classified by motion + name (wing, leg,
//      arm, head, tail, ear, soft appendage, glow, fin) and creatures (not
//      vessels) get a per-class amplitude gain with an anatomical cap, so a
//      rig authored for a 512px preview still reads on a phone. Sovereigns
//      take a gentler gain (grand, not frantic).
//   2. THE BEHAVIOUR LAYER. A free-moving actor owns a small presentation
//      state (`actor()` / `drive()`): its loop RATE follows what it is doing
//      (climbing and accelerating beat harder, a dive is a stoop on swept
//      wings), tails / ears / antennae / legs TRAIL behind its motion on a
//      damped spring (follow-through and overshoot), it GATHERS for a shot
//      (wings up, head back) and snaps through on release, FLINCHES when
//      hit, its head WATCHES the player, and now and then it fidgets (an
//      ear flick, a glance, a tail swish). Such actors are posed on the CPU
//      every frame (sparse per-part vertex lists — a few thousand vertex
//      ops per flock) instead of from the cached loop; wall cards keep the
//      cached loop.
//  The atlas is also BUDGETED now (`fit()`): when a frame's actors would
//  not fit, every tile is rendered a little smaller instead of the overflow
//  silently drawing as still pictures (a 20-rider phone flock used to leave
//  its last riders frozen, and a Sovereign with guards never animated).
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
  const PAD = 0.18;               // tile margin per side (fraction of R) for limbs that swing past the art square
  const GRID_MID = 28;            // CPU-posed actors between LO_R and HI_R
  const HI_R = 230;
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
  const stats = { frames: 0, poses: 0, overflow: 0, snapshots: 0, poseBuilds: 0, dynPoses: 0 };

  function rigs() { return typeof AETHERFALL_RIGS !== 'undefined' ? AETHERFALL_RIGS : null; }
  function rigFor(id) { const R = rigs(); return R ? R[id] || null : null; }

  // ---------- part classes ----------
  const C_OTHER = 0, C_WING = 1, C_LEG = 2, C_ARM = 3, C_HEAD = 4, C_TAIL = 5, C_EAR = 6, C_APP = 7, C_GLOW = 8, C_FIN = 9, NCLS = 10;
  function classify(p) {
    const n = String(p.n || '').toLowerCase(), m = p.m || 'swing';
    if (m === 'pulse') return C_GLOW;
    if (m === 'bob') return C_OTHER;
    if (m === 'nod') return C_HEAD;
    if (/^(ear|whisk)/.test(n)) return C_EAR;
    if (/^(fin|flip)/.test(n)) return C_FIN;
    if (/^tail/.test(n)) return C_TAIL;
    if (m === 'flap') return C_WING;
    if (m === 'wave') return C_APP;
    if (/^(leg|foot|claw|paw|hoof|talon)/.test(n)) return C_LEG;
    if (/^(arm|fist|sleeve|hand)/.test(n)) return C_ARM;
    return C_OTHER;
  }
  // amplitude gain + anatomical cap per class (degrees; glow is a fraction).
  // Authored amplitudes were judged on a 512px filmstrip; these make the same
  // rig read at ~55px in play. Vessels are craft — never gained.
  //                 other  wing  leg   arm   head  tail  ear   app   glow  fin
  const GAIN =      [1.2,   1.35, 2.0,  1.7,  1.6,  1.35, 1.8,  1.35, 1.2,  1.5];
  const GAIN_BOSS = [1.0,   1.12, 1.3,  1.2,  1.2,  1.25, 1.2,  1.2,  1.1,  1.2];
  const CAP =       [24,    50,   28,   25,   9,    34,   30,   28,   0.18, 30];
  // the least a creature's whole body may bob (rig units; 1 unit ≈ 0.55px on
  // a phone flyer) and breathe — an authored 0.7-unit bob is invisible in play
  const BOB_MIN = { bird: 3.4, winged: 3.4, insect: 3.2, floating: 3.8, blob: 3.2, tentacled: 3.2, aquatic: 3, other: 2.6 };
  const BOB_MIN_GROUND = 2.1, BREATHE_MIN = 0.026;
  // how hard a class TRAILS behind the body's motion (radians per unit drag)
  const TRAIL =     [0.15,  0.22, 0.38, 0.4,  0,    0.95, 0.6,  0.8,  0,    0.5];
  // hard limit on the final angle (authored + bias + trail), radians
  const LIMIT =     [0.6,   1.05, 0.7,  0.65, 0.3,  0.85, 0.6,  0.75, 0,    0.7];
  const FRONT_PLANS = { bird: 1, winged: 1, insect: 1, floating: 1, blob: 1, tentacled: 1, humanoid: 1, biped: 1, construct: 1, other: 1 };
  const metaCache = new Map();
  // what the behaviour layer needs to know about a rig, without building a mesh
  function rigMeta(id) {
    let m = metaCache.get(id);
    if (m) return m;
    const rig = rigFor(id);
    if (!rig) return null;
    const has = new Uint8Array(NCLS);
    for (const p of rig.parts || []) has[classify(p)] = 1;
    m = { period: rig.period || 1.6, has, plan: rig.plan || 'other', creature: rig.plan !== 'vessel',
      boss: (id % 100) >= 80, front: !!FRONT_PLANS[rig.plan || 'other'] };
    metaCache.set(id, m);
    return m;
  }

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
    const creature = rig.plan !== 'vessel', boss = (id % 100) >= 80;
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
      const cls = classify(p);
      let amp = p.amp == null ? defaultAmp(p.m) : p.amp, lift = (p.lift || 0) / 100;
      if (creature) {
        const g = (boss ? GAIN_BOSS : GAIN)[cls];
        // a stiff "flap" (a plate, a pod) is not a beating wing: keep it modest
        const cap = cls === C_WING && amp < 18 ? 24 : CAP[cls];
        if (p.m !== 'bob') amp = Math.max(amp, Math.min(cap, amp * g));
        if (cls === C_LEG) lift = Math.max(lift * 1.6, boss ? lift : 0.02);
      }
      // measured per-part travel limits (tools/rig-limits.js → `lim`, degrees
      // [toward −, toward +]): how far THIS part can turn before its art tears
      // against its neighbours. Never tighter than the authored amplitude,
      // never looser than the class limit.
      const cl = LIMIT[cls] || 0.6, au = (p.amp == null ? defaultAmp(p.m) : p.amp) * DEG;
      const L0 = p.lim ? Math.min(cl, Math.max(au, p.lim[0] * DEG)) : cl, L1 = p.lim ? Math.min(cl, Math.max(au, p.lim[1] * DEG)) : cl;
      parts.push({
        m: p.m || 'swing', piv, w, s, cls, limN: L0, limP: L1,
        amp,
        k: Math.max(1, Math.round(p.k || 1)), ph: p.ph || 0,
        side: Math.sign(C[0] - piv[0]) || 1,
        axis: Math.atan2(C[1] - piv[1], C[0] - piv[0]),
        fold: p.fold || 0, lift, curl: p.curl == null ? 1 : p.curl,
        dir: (p.dir == null ? 90 : p.dir) * DEG,
      });
    }
    // normalise overlapping parts so weights never sum past 1
    const sumW = new Float32Array(nv);
    for (const p of parts) for (let i = 0; i < nv; i++) sumW[i] += p.w[i];
    for (const p of parts) for (let i = 0; i < nv; i++) if (sumW[i] > 1) p.w[i] /= sumW[i];
    // SPARSE influence lists: a part only ever visits the vertices it moves
    // (the per-frame CPU pose walks these, never the whole lattice per part)
    for (const p of parts) {
      let n = 0;
      for (let i = 0; i < nv; i++) if (p.w[i] > 0) n++;
      const vi = new Uint16Array(n), vw = new Float32Array(n), vg = new Float32Array(n), vs = new Float32Array(n);
      let j = 0;
      for (let i = 0; i < nv; i++) {
        if (!(p.w[i] > 0)) continue;
        const si = p.s[i];
        vi[j] = i; vw[j] = p.w[i]; vs[j] = si;
        // the bend profile along the part: a wing's shoulder turns ~30% of
        // the stroke and its tip all of it; a tail's tip moves most
        vg[j] = p.m === 'flap' ? 0.3 + 0.7 * smooth(Math.min(1, si)) : p.m === 'wave' ? Math.pow(si, 1.15) : 1;
        j++;
      }
      p.vi = vi; p.vw = vw; p.vg = vg; p.vs = vs;
      p.ax = Math.cos(p.axis); p.ay = Math.sin(p.axis);
      p.w = null; p.s = null;
    }
    const b = rig.body || {};
    let bob = b.bob || 0, breathe = b.breathe == null ? 0.018 : b.breathe;
    if (creature && !boss) {
      bob = Math.max(bob, BOB_MIN[rig.plan] || BOB_MIN_GROUND);
      breathe = Math.max(breathe, BREATHE_MIN);
    }
    return {
      id, rest, nv, idx: new Uint16Array(idx), parts, occ: !!occ,
      period: rig.period || 1.6,
      body: {
        breathe,
        piv: b.piv ? [b.piv[0] / 100, b.piv[1] / 100] : [0.5, 0.88],
        bob: bob / 100, k: Math.max(1, Math.round(b.k || 1)), ph: b.ph || 0,
        sway: (b.sway || 0) * DEG,
      },
      out: new Float32Array(nv * 2), acc: new Float32Array(nv * 2), ver: img._artVer || 0, grid: GRID,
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

  // pose → mesh.out (normalised 0..1 art space). `t` is the loop position in
  // CYCLES (any real number). `dyn` (optional, from drive()) layers the
  // behaviour state over the authored loop: per-class gain g[], per-class
  // angle bias b[] (radians; wings: + = raised), a drag vector (dx, dy) the
  // trailing classes swing toward, and a body pitch / squash.
  // soft travel stop: linear to 70% of the limit, then eases into it (a hard
  // clamp flat-tops a swing; a plain tanh would shrink every authored stroke)
  const KNEE = 0.7;
  function soft(a, limN, limP) {
    const L = a < 0 ? limN : limP, x = Math.abs(a);
    if (x <= KNEE * L || L <= 0) return L <= 0 ? 0 : a;
    const y = L * (KNEE + (1 - KNEE) * Math.tanh((x / L - KNEE) / (1 - KNEE)));
    return a < 0 ? -y : y;
  }
  function pose(mesh, t, dyn) {
    const { rest, nv, parts, out, acc, body } = mesh;
    const TAU = Math.PI * 2;
    acc.fill(0);
    const G = dyn ? dyn.g : null, B = dyn ? dyn.b : null;
    const Dx = dyn ? dyn.dx : 0, Dy = dyn ? dyn.dy : 0;
    for (const p of parts) {
      const cls = p.cls;
      const ph = TAU * (t * p.k + p.ph);
      const px = p.piv[0], py = p.piv[1];
      const gain = G ? G[cls] : 1, bias = B ? B[cls] : 0;
      const A = p.amp * DEG * gain, limN = p.limN, limP = p.limP;
      // trailing: the part swings toward the drag direction (signed angle
      // from its own axis), so a tail streams behind a dive and whips on a turn
      const trail = dyn ? TRAIL[cls] * (p.ax * Dy - p.ay * Dx) : 0;
      const vi = p.vi, vw = p.vw, vg = p.vg, n = vi.length;
      if (p.m === 'flap') {
        // a wing BENDS: the shoulder turns ~30% of the stroke and the tip the
        // whole of it, so the shear spreads along the wing instead of piling
        // into the shoulder band (big wings tore when they turned rigidly)
        const f = flapWave(ph);
        const ang = soft(-p.side * (A * f + bias) + trail, limN, limP);
        const sc = 1 - p.fold * (0.5 - 0.5 * f) * Math.min(1, gain);
        const ax = p.ax, ay = p.ay;
        for (let j = 0; j < n; j++) {
          const i = vi[j], wi = vw[j], g = vg[j];
          const a = ang * g, scv = 1 - (1 - sc) * g;
          let dx = rest[i * 2] - px, dy = rest[i * 2 + 1] - py;
          if (scv !== 1) { const along = dx * ax + dy * ay; dx -= ax * along * (1 - scv); dy -= ay * along * (1 - scv); }
          const ca = Math.cos(a), sa = Math.sin(a);
          acc[i * 2] += wi * (px + dx * ca - dy * sa - rest[i * 2]);
          acc[i * 2 + 1] += wi * (py + dx * sa + dy * ca - rest[i * 2 + 1]);
        }
        continue;
      }
      if (p.m === 'wave') {
        const vs = p.vs, K = p.curl * Math.PI, off = bias + trail;
        for (let j = 0; j < n; j++) {
          const i = vi[j], wi = vw[j];
          const a = soft(A * Math.sin(ph - K * vs[j]) + off, limN, limP) * vg[j];
          const dx = rest[i * 2] - px, dy = rest[i * 2 + 1] - py;
          const ca = Math.cos(a), sa = Math.sin(a);
          acc[i * 2] += wi * (px + dx * ca - dy * sa - rest[i * 2]);
          acc[i * 2 + 1] += wi * (py + dx * sa + dy * ca - rest[i * 2 + 1]);
        }
        continue;
      }
      let ang = 0, sc = 1, tx = 0, ty = 0;
      switch (p.m) {
        case 'swing':
          ang = A * Math.sin(ph);
          if (p.lift) ty = -p.lift * Math.min(1.3, gain) * Math.max(0, Math.cos(ph));
          break;
        case 'bob': tx = Math.cos(p.dir) * p.amp / 100 * Math.sin(ph); ty = Math.sin(p.dir) * p.amp / 100 * Math.sin(ph); break;
        case 'pulse': sc = 1 + p.amp * gain * Math.sin(ph) + bias; break;
        default: ang = A * Math.sin(ph); // nod and anything unknown
      }
      if (p.m !== 'pulse' && p.m !== 'bob') ang = soft(ang + bias + trail, limN, limP);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let j = 0; j < n; j++) {
        const i = vi[j], wi = vw[j];
        let dx = rest[i * 2] - px, dy = rest[i * 2 + 1] - py;
        if (sc !== 1) { dx *= sc; dy *= sc; }
        acc[i * 2] += wi * (px + dx * ca - dy * sa + tx - rest[i * 2]);
        acc[i * 2 + 1] += wi * (py + dx * sa + dy * ca + ty - rest[i * 2 + 1]);
      }
    }
    // body: breathing squash about the feet, a bob and a sway
    const bph = TAU * (t * body.k + body.ph);
    const br = Math.sin(bph);
    const sy = (1 + body.breathe * br) * (dyn ? dyn.sy : 1), sx = (1 - body.breathe * 0.5 * br) * (dyn ? dyn.sx : 1);
    const bob = -body.bob * (dyn ? dyn.bobG : 1) * Math.sin(bph);
    const sw = body.sway * Math.sin(bph * 0.5 + 0.3) + (dyn ? dyn.rot : 0);
    const cs = Math.cos(sw), ss = Math.sin(sw);
    const bx = body.piv[0], by = body.piv[1];
    for (let i = 0; i < nv; i++) {
      const x = rest[i * 2] + acc[i * 2], y = rest[i * 2 + 1] + acc[i * 2 + 1];
      const dx = (x - bx) * sx, dy = (y - by) * sy;
      out[i * 2] = bx + dx * cs - dy * ss;
      out[i * 2 + 1] = by + dx * ss + dy * cs + bob;
    }
    return out;
  }

  // TOOLING (tools/rig-limits.js): the mesh with ONE part held at a raw angle
  // (radians, the same quantity pose() limits) and everything else at rest.
  // With `phase` (radians) a WAVE part is held mid-ripple instead: the
  // travelling bend shears a tail along its length, which a uniform turn
  // never shows.
  function probe(mesh, partIndex, ang, phase) {
    const { rest, nv, out } = mesh, p = mesh.parts[partIndex];
    for (let i = 0; i < nv * 2; i++) out[i] = rest[i];
    if (!p || p.m === 'pulse' || p.m === 'bob') return out;
    const px = p.piv[0], py = p.piv[1], vi = p.vi, vw = p.vw, vg = p.vg;
    const ripple = phase != null && p.m === 'wave', K = p.curl * Math.PI;
    for (let j = 0; j < vi.length; j++) {
      const i = vi[j], a = (ripple ? ang * Math.sin(phase - K * p.vs[j]) : ang) * vg[j];
      const dx = rest[i * 2] - px, dy = rest[i * 2 + 1] - py, ca = Math.cos(a), sa = Math.sin(a);
      out[i * 2] += vw[j] * (px + dx * ca - dy * sa - rest[i * 2]);
      out[i * 2 + 1] += vw[j] * (py + dx * sa + dy * ca - rest[i * 2 + 1]);
    }
    return out;
  }

  // ---------- the behaviour layer ----------
  // One small presentation state per free-moving actor. Nothing here is read
  // by the sim; fidget timing rides Math.random (cosmetic, never gameRand).
  function actor() {
    return {
      last: -1, ph: Math.random(), px: 0, py: 0, vx: 0, vy: 0, ax: 0, ay: 0,
      dx: 0, dy: 0, dvx: 0, dvy: 0,          // the drag spring (what trailing parts follow)
      flinch: 0, lastFlash: 0, lastRecoil: 0, look: 0, diveK: 0,
      fid: null, nextFid: 1 + Math.random() * 4,
      g: new Float32Array(NCLS).fill(1), b: new Float32Array(NCLS),
      rot: 0, sx: 1, sy: 1, bobG: 1,
      _frame: -1, _mesh: null, _buf: null,
    };
  }
  const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
  // inp: { id, now (s), x, y (sim px), size (px), face (±1, the flip applied
  // at draw), windup 0..1, recoil 0..1, flash (the actor's hit flash),
  // kx, ky (hit kick, px), dive, tx, ty (what it watches, sim px), grand,
  // sync (loop position in cycles to phase-lock to, or null) }
  function drive(st, inp) {
    const meta = rigMeta(inp.id);
    if (!meta) return st;
    const size = Math.max(12, inp.size || 48), face = inp.face < 0 ? -1 : 1;
    let dt = st.last < 0 ? 0 : inp.now - st.last;
    if (!(dt >= 0) || dt > 0.25) dt = 0; // a jump (new run, resume): re-seat, don't whip
    const fresh = st.last < 0 || dt === 0;
    st.last = inp.now;
    // velocity / acceleration in SPRITE space (x mirrored with the flip),
    // in sprite-sizes per second
    const lx = inp.x * face / size, ly = inp.y / size;
    if (fresh) { st.px = lx; st.py = ly; }
    if (dt > 0) {
      const k = Math.min(1, dt * 9);
      const ivx = (lx - st.px) / dt, ivy = (ly - st.py) / dt;
      const nvx = st.vx + (ivx - st.vx) * k, nvy = st.vy + (ivy - st.vy) * k;
      const ka = Math.min(1, dt * 7);
      st.ax += ((nvx - st.vx) / dt - st.ax) * ka; st.ay += ((nvy - st.vy) / dt - st.ay) * ka;
      st.vx = nvx; st.vy = nvy;
    }
    st.px = lx; st.py = ly;
    const grand = !!inp.grand || meta.boss;
    const speed = Math.hypot(st.vx, st.vy), accel = Math.hypot(st.ax, st.ay);
    const climb = sat(-st.vy / 2.2), hurry = sat(speed / 3), push = sat(accel / 16);
    const e = sat(inp.windup || 0), e2 = e * e, r = sat(inp.recoil || 0);
    st.diveK += ((inp.dive ? 1 : 0) - st.diveK) * Math.min(1, dt * 6);
    const dive = st.diveK * sat(st.vy / 1.5); // a stoop only while actually falling
    // hit: a flinch, and the blow whips the trailing parts
    const fl = inp.flash || 0;
    if (fl > st.lastFlash + 0.2) {
      st.flinch = 1;
      const kx = (inp.kx || 0) * face, ky = inp.ky == null ? -4 : inp.ky, kl = Math.hypot(kx, ky) || 1;
      st.dvx += kx / kl * (grand ? 3 : 9); st.dvy += ky / kl * (grand ? 3 : 9);
    }
    st.lastFlash = fl;
    st.flinch *= Math.exp(-dt * 7);
    // release: the shot kicks the body back (appendages whip up and settle)
    if (r > st.lastRecoil + 0.3) st.dvy -= grand ? 4 : 8;
    st.lastRecoil = r;
    // the drag spring: target = behind the motion (velocity) + against the
    // push (acceleration); underdamped, so tails overshoot and settle
    const kv = grand ? 0.07 : 0.11, kacc = grand ? 0.02 : 0.034;
    let tx = -(st.vx * kv + st.ax * kacc), ty = -(st.vy * kv + st.ay * kacc);
    const tl = Math.hypot(tx, ty);
    if (tl > 1) { tx /= tl; ty /= tl; }
    const W0 = grand ? 8 : 12, Z = 0.4;
    for (let left = dt; left > 1e-5;) {
      const h = Math.min(left, 1 / 90); left -= h;
      st.dvx += (W0 * W0 * (tx - st.dx) - 2 * Z * W0 * st.dvx) * h;
      st.dvy += (W0 * W0 * (ty - st.dy) - 2 * Z * W0 * st.dvy) * h;
      st.dx += st.dvx * h; st.dy += st.dvy * h;
    }
    const dl = Math.hypot(st.dx, st.dy);
    if (dl > 1.3) { st.dx *= 1.3 / dl; st.dy *= 1.3 / dl; }
    // loop rate: effort beats harder, a stoop nearly stops beating
    const rate = grand ? 1 + 0.25 * e2
      : (1 + 0.3 * hurry + 0.35 * climb + 0.45 * push) * (1 - 0.55 * dive) * (1 - 0.35 * e2) + 0.9 * r;
    // A rider holding formation beats on its SQUAD's clock (inp.sync = the
    // loop position it should be at — a wave travelling down the rank), so a
    // rank reads as one living formation, not a stagger. The phase is slewed
    // toward it (never snapped), and a committed mover runs on its own effort.
    if (inp.sync != null && !grand) {
      if (fresh) st.ph = inp.sync;
      let err = (inp.sync - st.ph) % 1; if (err > 0.5) err -= 1; else if (err < -0.5) err += 1;
      st.ph += dt / meta.period + Math.max(-0.5, Math.min(0.5, err * 3)) * dt;
    } else st.ph += dt * rate / meta.period;
    if (st.ph > 4096) st.ph -= 4096; // integer cycles: every part stays seamless
    // per-class gain and bias
    const g = st.g, b = st.b;
    g.fill(1); b.fill(0);
    const calm = grand ? 0.5 : 1;
    g[C_WING] = (1 + 0.22 * climb + 0.25 * push) * (1 - 0.7 * dive) * (1 - 0.65 * e2) + 0.35 * r;
    b[C_WING] = 0.5 * dive + 0.62 * e2 - 0.7 * r + 0.45 * st.flinch * calm;
    g[C_LEG] = (0.7 + 0.45 * hurry + 0.25 * push) * (1 - 0.5 * dive) * (1 - 0.5 * e2);
    g[C_ARM] = 0.85 + 0.3 * hurry + 0.5 * e2;
    g[C_TAIL] = 0.9 + 0.3 * hurry + 0.6 * r;
    g[C_APP] = 0.9 + 0.3 * push + 0.4 * st.flinch;
    g[C_FIN] = 0.85 + 0.4 * hurry;
    g[C_GLOW] = 1 + 1.4 * e2 + 0.8 * r;
    b[C_GLOW] = 0.1 * e2;
    b[C_EAR] = -0.3 * st.flinch * calm - 0.22 * e2; // ears pin back
    // the head: it WATCHES its target. A front-facing body tilts toward it;
    // a side-facing one dips its nose when the target is ahead and below.
    let want = 0;
    if (inp.tx != null) {
      const ddx = (inp.tx - inp.x) * face, ddy = inp.ty - inp.y, dd = Math.hypot(ddx, ddy) || 1;
      want = meta.front ? 0.15 * (ddx / dd) : -0.13 * sat(0.35 - ddx / dd) * sat(ddy / dd + 0.4);
    }
    st.look += (want - st.look) * Math.min(1, dt * 3.5);
    const fwd = meta.front ? 0 : 1; // a side-facing head rears back / thrusts; a front one ducks via the body
    b[C_HEAD] = st.look + fwd * (0.16 * e2 - 0.2 * r) + 0.12 * st.flinch * calm * (meta.front ? Math.sign(st.dvx || 1) : 1);
    // fidgets: only when nothing else is going on
    if (!fresh && e < 0.05 && dive < 0.1 && st.flinch < 0.1) {
      if (!st.fid && inp.now >= st.nextFid) {
        const opts = [];
        if (meta.has[C_EAR]) opts.push(C_EAR, C_EAR);
        if (meta.has[C_HEAD]) opts.push(C_HEAD, C_HEAD);
        if (meta.has[C_TAIL]) opts.push(C_TAIL);
        if (meta.has[C_APP]) opts.push(C_APP);
        if (meta.has[C_WING]) opts.push(C_WING);
        if (opts.length) {
          const cls = opts[(Math.random() * opts.length) | 0];
          st.fid = { cls, t0: inp.now, dur: cls === C_HEAD ? 0.9 + Math.random() * 0.7 : 0.45 + Math.random() * 0.3, sign: Math.random() < 0.5 ? -1 : 1 };
        }
        st.nextFid = inp.now + (grand ? 3 : 1.6) + Math.random() * (grand ? 5 : 4.2);
      }
    } else if (st.fid && (e > 0.3 || dive > 0.3)) st.fid = null;
    if (st.fid) {
      const u = (inp.now - st.fid.t0) / st.fid.dur;
      if (u >= 1 || u < 0) st.fid = null;
      else {
        const env = Math.sin(Math.PI * u);
        switch (st.fid.cls) {
          case C_EAR: b[C_EAR] += 0.34 * env * Math.sin(u * Math.PI * 6); break;       // a quick double flick
          case C_HEAD: b[C_HEAD] += st.fid.sign * 0.12 * smooth(sat(env * 1.6)); break; // a glance, held, and back
          case C_TAIL: g[C_TAIL] += 0.9 * env; b[C_TAIL] += st.fid.sign * 0.2 * env * Math.sin(u * Math.PI * 4); break;
          case C_APP: b[C_APP] += 0.22 * env * Math.sin(u * Math.PI * 8); break;        // a quiver
          case C_WING: b[C_WING] += 0.16 * env * Math.sin(u * Math.PI * 10) - 0.1 * env; break; // a ruffle
        }
      }
    }
    // body: a flinch shudders it very slightly; no extra whole-body sway (crisp rule)
    st.rot = 0; st.sx = 1; st.sy = 1;
    st.bobG = (1 - 0.7 * dive) * (1 - 0.6 * e2);
    return st;
  }

  // `fine`: true / false pick the two cached-loop lattices; a number is an
  // explicit grid (the CPU-posed actors use a middle one)
  function meshFor(id, img, fine = true) {
    const rig = rigFor(id);
    if (!rig) return null;
    const grid = typeof fine === 'number' ? fine : fine ? GRID : GRID_LO;
    const key = id + ':' + grid;
    let m = meshCache.get(key);
    if (!m || (img._artVer || 0) > m.ver) { // monotonic: variants without a version never thrash it
      if (m) dropMesh(m);
      m = buildMesh(id, rig, img, grid);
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
  function meshGL(m) {
    if (!m.gl) {
      const uv = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uv); gl.bufferData(gl.ARRAY_BUFFER, m.rest, gl.STATIC_DRAW);
      const idx = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      m.gl = { uv, idx, vbo: new Array(STEPS).fill(null), used: 0 };
    }
    m.gl.used = stats.frames;
    return m.gl;
  }
  // CPU-posed actors: one small dynamic buffer each per frame, from a pool.
  // An actor drawn several times in a frame (a Sovereign's shadow, rim and
  // body) is posed ONCE and reuses its buffer.
  const dynPool = [];
  let dynUsed = 0;
  function dynVbo(m, d) {
    meshGL(m);
    if (d._frame === frameNo && d._mesh === m && d._buf) return d._buf;
    let b = dynPool[dynUsed];
    if (!b) b = dynPool[dynUsed] = gl.createBuffer();
    dynUsed++;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, pose(m, d.ph, d), gl.DYNAMIC_DRAW);
    d._frame = frameNo; d._mesh = m; d._buf = b; stats.dynPoses++;
    return b;
  }
  function poseVbo(m, step) {
    meshGL(m);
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
    cx = 0; cy = 0; rowH = 0; needClear = true; dynUsed = 0; frameScale = 1;
  }
  const tileOf = R => { R = Math.max(24, Math.min(320, Math.round(R))); return R + Math.ceil(R * PAD) * 2; };
  // BUDGET: given the art sizes (device px) this frame will ask for, in draw
  // order, find the largest scale at which every tile fits the atlas, and
  // apply it to the frame. Nothing is ever dropped to a still picture just
  // because the flock is large or the screen is dense.
  let frameScale = 1;
  function fit(sizes) {
    frameScale = 1;
    if (!sizes || !sizes.length) return 1;
    for (let k = 1; k > 0.3; k *= 0.93) {
      let x = 0, y = 0, row = 0, ok = true;
      for (let i = 0; i < sizes.length; i++) {
        const T = tileOf(sizes[i] * k);
        if (x + T > AW) { x = 0; y += row; row = 0; }
        if (y + T > AH) { ok = false; break; }
        x += T; if (T > row) row = T;
      }
      if (ok) { frameScale = k; return k; }
    }
    frameScale = 0.3;
    return frameScale;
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
    const dyn = opts.dyn || null;
    // the lattice follows the size the actor is SHOWN at, not this pass's
    // tile (a half-resolution shadow pass must reuse the body's pose)
    const showR = Math.max(24, Math.min(320, Math.round(opts.meshR || R)));
    R = Math.max(24, Math.min(320, Math.round(R * frameScale)));
    const mesh = dyn ? meshFor(id, img, showR < LO_R ? GRID_LO : showR < HI_R ? GRID_MID : GRID) : meshFor(id, img, showR >= LO_R);
    if (!mesh || !mesh.idx.length) return null;
    const pad = Math.ceil(R * PAD), T = R + pad * 2;
    const slot = alloc(T);
    if (!slot) return null;
    if (needClear) {
      gl.viewport(0, 0, AW, AH);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      needClear = false;
    }
    gl.useProgram(prog);
    if (dyn) gl.bindBuffer(gl.ARRAY_BUFFER, dynVbo(mesh, dyn));
    else {
      const tl = ((t / mesh.period) % 1 + 1) % 1;
      gl.bindBuffer(gl.ARRAY_BUFFER, poseVbo(mesh, Math.floor(tl * STEPS) % STEPS));
    }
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
    pose, probe, meshFor, stats, fit, actor, drive, rigMeta, classify, LIMIT, DEG,
    get scale() { return frameScale; },
    setEnabled(v) { enabledOverride = v; },
    reset() { for (const m of meshCache.values()) dropMesh(m); meshCache.clear(); },
    tint(hex) { const n = parseInt(String(hex).slice(1, 7), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; },
    get canvas() { return glc; },
    PAD,
  };
})();
