'use strict';
// The fighters. Each one is a single skinned mesh grown from rings, shaded in flat cel tones with an ink outline.
(() => {
const T = THREE, { clamp, lerp, TAU } = MR;
const hex = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
T.ColorManagement.enabled = false;
const U = MR.U = { light: { value: new T.Vector3(.45, .75, .5).normalize() }, shade: { value: new T.Color(.52, .5, .72) }, lit: { value: new T.Color(1, 1, 1) }, rimC: { value: new T.Color(1, .95, .85) }, res: { value: new T.Vector2(412, 915) }, time: { value: 0 }, ambientGlow: { value: new T.Vector4(0, 0, 0, 0) } };

// ---------- shaders
const vsBody = `
#include <common>
#include <skinning_pars_vertex>
attribute vec3 col; varying vec3 vC, vN, vV, vW; uniform float ink; uniform vec2 res;
void main(){
  vec3 objectNormal = normal; vec3 transformed = position;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed,1.); vec4 mv = viewMatrix * w; vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * objectNormal); vV = normalize(cameraPosition - w.xyz); vC = col;
  gl_Position = projectionMatrix * mv;
#ifdef INK
  vec3 n = normalize(mat3(viewMatrix) * vN); vec2 nn = normalize(n.xy + 1e-5);
  gl_Position.xy += nn * ink * 2. / res * min(gl_Position.w, 14.) ;
#endif
}`;
const fsBody = `
varying vec3 vC, vN, vV, vW; uniform vec3 light, shade, lit, rimC, tint, auraC; uniform float flash, aura, alpha; uniform vec4 ambientGlow; uniform float hair;
void main(){
  vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  float d = dot(n, light); vec3 v = normalize(vV);
  float k = smoothstep(.02,.07,d), k2 = smoothstep(-.52,-.46,d);
  vec3 c = vC * tint;
  float lum = dot(c, vec3(.3,.59,.11));
  vec3 sh = c * shade; vec3 dk = sh * mix(vec3(.72,.7,.84), vec3(1.), k2);
  vec3 o = mix(dk, c * lit, k);
  float f = 1. - max(dot(n, v), 0.);
  float rim = smoothstep(.62,.7,f) * smoothstep(-.15,.35,d);
  o += rim * rimC * (.12 + .3*lum);
  vec3 hf = normalize(light + v); float sp = dot(n, hf);
  o += hair * smoothstep(.86,.89, sp) * (c*.9 + .1);
  o += auraC * aura * (smoothstep(.35,.95,f)*.85 + .1);
  o += ambientGlow.rgb * ambientGlow.a * (.25 + .75*f) * (c + .15);
  o = mix(o, vec3(1.), flash);
  gl_FragColor = vec4(o, alpha);
}`;
const mk = (o = {}) => new T.ShaderMaterial({ vertexShader: vsBody, fragmentShader: fsBody, side: o.side ?? T.FrontSide, uniforms: { light: U.light, shade: U.shade, lit: U.lit, rimC: U.rimC, res: U.res, ambientGlow: U.ambientGlow, ink: { value: 0 }, tint: { value: new T.Color(1, 1, 1) }, auraC: { value: new T.Color(0, 0, 0) }, aura: { value: 0 }, flash: { value: 0 }, alpha: { value: 1 }, hair: { value: o.hair || 0 } } });
const mkInk = () => new T.ShaderMaterial({ vertexShader: vsBody, defines: { INK: 1 }, side: T.BackSide, uniforms: { ink: { value: 1.6 }, res: U.res, inkC: { value: new T.Color(.05, .03, .08) } }, fragmentShader: 'uniform vec3 inkC; void main(){ gl_FragColor = vec4(inkC,1.); }' });
const shadowMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, stencilWrite: true, stencilFunc: T.EqualStencilFunc, stencilRef: 0, stencilZPass: T.IncrementStencilOp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { light: U.light, gy: { value: .02 }, a: { value: .42 }, sc: { value: new T.Color(.08, .05, .2) } },
  vertexShader: `#include <common>
#include <skinning_pars_vertex>
uniform vec3 light; uniform float gy; varying float vH;
void main(){ vec3 transformed = position;
#include <skinbase_vertex>
#include <skinning_vertex>
vec4 w = modelMatrix*vec4(transformed,1.); float h = max(w.y-gy,0.); vH = h; w.xz -= light.xz/max(light.y,.35)*h; w.y = gy; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: 'uniform float a; uniform vec3 sc; varying float vH; void main(){ gl_FragColor = vec4(sc, a*clamp(1.-vH*.1,.15,1.)); }' });

// ---------- geometry from rings
class Geo {
  constructor() { this.p = []; this.c = []; this.i = []; this.si = []; this.sw = []; }
  // ring: {p:[x,y,z], r:[rx,rz], c:[r,g,b]|fn(theta), w:[[bone,weight]..], f:fn(theta)->mul, q: quaternion}
  tube(rings, seg = 14, cap = 3) {
    const b0 = this.p.length / 3, v = new T.Vector3();
    for (const g of rings) for (let s = 0; s < seg; s++) {
      const a = s / seg * TAU, m = g.f ? g.f(a) : 1, x = Math.sin(a) * g.r[0] * m, z = Math.cos(a) * g.r[1] * m;
      v.set(x, 0, z); if (g.q) v.applyQuaternion(g.q);
      this.p.push(g.p[0] + v.x, g.p[1] + v.y, g.p[2] + v.z);
      const c = typeof g.c === 'function' ? g.c(a) : g.c; this.c.push(...c);
      const w = g.w; this.si.push(w[0][0], w[1] ? w[1][0] : 0, 0, 0); this.sw.push(w[0][1], w[1] ? w[1][1] : 0, 0, 0);
    }
    for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < seg; s++) { const a = b0 + r * seg + s, b = b0 + r * seg + (s + 1) % seg, c = a + seg, d = b + seg; this.i.push(a, c, b, b, c, d); }
    const fan = (r, flip) => { const g = rings[r], n = this.p.length / 3; this.p.push(...g.p); this.c.push(...(typeof g.c === 'function' ? g.c(0) : g.c)); this.si.push(g.w[0][0], g.w[1] ? g.w[1][0] : 0, 0, 0); this.sw.push(g.w[0][1], g.w[1] ? g.w[1][1] : 0, 0, 0); for (let s = 0; s < seg; s++) { const a = b0 + r * seg + s, b = b0 + r * seg + (s + 1) % seg; flip ? this.i.push(n, a, b) : this.i.push(n, b, a); } };
    if (cap & 1) fan(0, true); if (cap & 2) fan(rings.length - 1, false);
  }
  // an ellipsoid blob on one bone
  ball(p, r, c, bone, seg = 12, n = 8, f) { const R = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, s = Math.max(Math.sin(a), .02); R.push({ p: [p[0], p[1] + Math.cos(a) * r[1], p[2]], r: [r[0] * s, r[2] * s], c, w: [[bone, 1]], f: f ? t => f(t, i / n) : null }); } this.tube(R, seg, 0); }
  // a bent spike: hair, crests, fingers
  spike(base, dir, len, w, c, bone, o = {}) {
    const n = o.n || 5, seg = o.seg || 6, d = new T.Vector3(...dir).normalize(), up = new T.Vector3(...(o.bend || [0, 0, 0])), R = [], p = new T.Vector3(...base), q = new T.Quaternion(), fl = o.flat || 1, nrm = new T.Vector3(...(o.wide || [1, 0, 0]));
    for (let i = 0; i <= n; i++) {
      const t = i / n, dd = d.clone().addScaledVector(up, t).normalize();
      const x = nrm.clone().addScaledVector(dd, -nrm.dot(dd)).normalize(), z = new T.Vector3().crossVectors(x, dd); q.setFromRotationMatrix(new T.Matrix4().makeBasis(x, dd, z));
      const rr = w * (o.prof ? o.prof(t) : Math.pow(1 - t, .8) * (1 + .25 * Math.sin(t * 3))) + .0012;
      R.push({ p: [p.x, p.y, p.z], r: [rr, rr * fl], c: typeof c === 'function' ? c(t) : c, w: [[bone, 1]], q: q.clone() }); p.addScaledVector(dd, len / n);
    }
    R.reverse(); this.tube(R, seg, 3);
  }
  build() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('col', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.sw, 4)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
MR.Geo = Geo;

// ---------- faces: five expressions on one strip
const EX = { calm: 0, shout: 1, hurt: 2, smirk: 3, grit: 4 }; MR.EX = EX;
function faceTex(F) {
  const S = 512, cv = document.createElement('canvas'); cv.width = S * 5; cv.height = S; const x = cv.getContext('2d'); x.lineCap = x.lineJoin = 'round';
  const ink = '#1a1018';
  for (let e = 0; e < 5; e++) {
    x.save(); x.beginPath(); x.rect(e * S, 0, S, S); x.clip(); x.translate(e * S + S / 2, 0);
    for (const s of [-1, 1]) {
      x.save(); x.scale(s, 1);
      const ex = F.eyeX, ey = F.eyeY, w = F.eyeW, h = F.eyeH * (e === 1 ? 1.12 : e === 2 ? .32 : e === 3 ? .8 : e === 4 ? .85 : 1), sl = F.slant;
      if (F.stripe) { x.fillStyle = F.stripe; x.beginPath(); x.moveTo(ex - 8, ey + 34); x.lineTo(ex + 56, ey + 26); x.lineTo(ex + 44, ey + 150); x.lineTo(ex + 14, ey + 165); x.fill(); }
      if (e === 2 && s === 1 || e === 2 && F.fem) { // pain: shut tight
        x.strokeStyle = ink; x.lineWidth = 11; x.beginPath(); x.moveTo(ex - w * .9, ey + 6); x.quadraticCurveTo(ex, ey + 22, ex + w, ey - 8); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(ex + w * .5, ey + 12); x.lineTo(ex + w * 1.1, ey + 20); x.stroke();
      } else {
        const eye = new Path2D(); eye.moveTo(ex - w, ey + h * .35); eye.quadraticCurveTo(ex - w * .45, ey - h * (.75 - sl * .5), ex + w * .35, ey - h * (.8 + sl * .4)); eye.quadraticCurveTo(ex + w * .95, ey - h * (.75 + sl * .5), ex + w * 1.02, ey - h * .1); eye.quadraticCurveTo(ex + w * .75, ey + h * .85, ex + w * .05, ey + h * .9); eye.quadraticCurveTo(ex - w * .7, ey + h * .85, ex - w, ey + h * .35);
        x.fillStyle = F.sclera || '#fff'; x.fill(eye); x.save(); x.clip(eye);
        const ix = ex - w * .08, iy = ey - h * .02, ir = F.iris; x.fillStyle = F.eye; x.beginPath(); x.ellipse(ix, iy, ir * .82, ir, 0, 0, TAU); x.fill();
        x.lineWidth = 5; x.strokeStyle = ink; x.stroke(); x.fillStyle = '#0a0810'; x.beginPath(); x.ellipse(ix, iy, ir * .4, ir * .5, 0, 0, TAU); x.fill();
        x.fillStyle = 'rgba(30,20,60,.28)'; x.fillRect(ex - w * 1.2, ey - h * 1.3, w * 2.6, h * .75);
        x.fillStyle = '#fff'; x.beginPath(); x.ellipse(ix - s * ir * .3, iy - ir * .42, ir * .24, ir * .28, 0, 0, TAU); x.fill(); x.restore();
        x.strokeStyle = ink; x.lineWidth = F.lid; x.beginPath(); x.moveTo(ex - w, ey + h * .3); x.quadraticCurveTo(ex - w * .45, ey - h * (.78 - sl * .5), ex + w * .35, ey - h * (.84 + sl * .4)); x.quadraticCurveTo(ex + w * .95, ey - h * (.8 + sl * .5), ex + w * 1.08, ey - h * .02); x.stroke();
        x.lineWidth = 4; x.beginPath(); x.moveTo(ex + w * .9, ey + h * .3); x.quadraticCurveTo(ex + w * .6, ey + h * .9, ex - w * .1, ey + h * .92); x.stroke();
        if (F.fem) { x.lineWidth = 7; x.beginPath(); x.moveTo(ex + w * .95, ey - h * .3); x.lineTo(ex + w * 1.42, ey - h * .62); x.moveTo(ex + w * .85, ey - h * .6); x.lineTo(ex + w * 1.2, ey - h * 1.02); x.stroke(); }
      }
      if (F.brow) { const bi = e === 1 || e === 4 ? 14 : e === 2 ? 8 : 0, by = ey - F.eyeH - F.browGap; x.fillStyle = F.brow; x.beginPath(); x.moveTo(ex - w * 1.1, by + F.browIn + bi); x.lineTo(ex + w * .55, by - F.browOut - (e === 3 && s > 0 ? 12 : 0)); x.lineTo(ex + w * 1.45, by - F.browOut * .35); x.lineTo(ex + w * .55, by - F.browOut + F.browT * .8); x.lineTo(ex - w * 1.05, by + F.browIn + F.browT + bi); x.fill(); }
      if (e === 1 || e === 4 || e === 2) { x.strokeStyle = 'rgba(60,20,30,.55)'; x.lineWidth = 5; x.beginPath(); x.moveTo(10, ey - 34); x.lineTo(14, ey - 10); x.stroke(); }
      x.restore();
    }
    const ny = F.noseY, my = F.mouthY; x.strokeStyle = 'rgba(50,20,30,.85)';
    x.lineWidth = F.fem ? 5 : 7; x.beginPath(); if (F.fem) { x.moveTo(3, ny - 6); x.lineTo(8, ny); x.lineTo(-2, ny + 3); } else { x.moveTo(6, ny - 46); x.lineTo(17, ny - 4); x.lineTo(-6, ny + 5); } x.stroke();
    const mw = F.mouthW; x.strokeStyle = ink; x.lineWidth = 7;
    if (e === 1) { x.fillStyle = '#5a1420'; x.beginPath(); x.moveTo(-mw * .8, my - 16); x.quadraticCurveTo(0, my - 26, mw * .8, my - 16); x.quadraticCurveTo(mw * .75, my + 46, 0, my + 48); x.quadraticCurveTo(-mw * .75, my + 46, -mw * .8, my - 16); x.fill(); x.save(); x.clip(); x.fillStyle = '#fff'; x.fillRect(-mw, my - 30, mw * 2, 22); x.fillStyle = '#d0616a'; x.beginPath(); x.ellipse(0, my + 44, mw * .5, 20, 0, 0, TAU); x.fill(); x.restore(); x.stroke(); }
    else if (e === 4 || e === 2) { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-mw * .8, my - 8); x.quadraticCurveTo(0, my - 16, mw * .8, my - 10); x.lineTo(mw * .7, my + 18); x.quadraticCurveTo(0, my + 24, -mw * .7, my + 16); x.closePath(); x.fill(); x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(-mw * .74, my + 4); x.lineTo(mw * .74, my + 3); x.stroke(); }
    else if (e === 3) { x.beginPath(); x.moveTo(-mw * .7, my + 6); x.quadraticCurveTo(mw * .2, my + 12, mw * .95, my - 14); x.stroke(); if (F.lip) { x.fillStyle = F.lip; x.beginPath(); x.ellipse(4, my + 9, mw * .4, 6, -.1, 0, TAU); x.fill(); } }
    else { if (F.lip) { x.fillStyle = F.lip; x.beginPath(); x.moveTo(-mw * .62, my); x.quadraticCurveTo(-8, my - 11, 0, my - 5); x.quadraticCurveTo(8, my - 11, mw * .62, my); x.quadraticCurveTo(0, my + 17, -mw * .62, my); x.fill(); x.lineWidth = 4; } x.beginPath(); x.moveTo(-mw * .7, my + (F.fem ? 0 : 5)); x.quadraticCurveTo(0, my - 3, mw * .7, my + (F.fem ? 0 : 5)); x.stroke(); }
    x.restore();
  }
  const t = new T.CanvasTexture(cv); t.anisotropy = 4; t.generateMipmaps = true; return t;
}
const manFace = { eyeX: 64, eyeY: 236, eyeW: 37, eyeH: 24, iris: 15, slant: .5, lid: 13, brow: '#15101a', browGap: 2, browIn: 16, browOut: 14, browT: 19, noseY: 318, mouthY: 372, mouthW: 46, eye: '#221a22' };
const femFace = { fem: 1, eyeX: 66, eyeY: 246, eyeW: 38, eyeH: 34, iris: 27, slant: .25, lid: 12, brow: '#b98f35', browGap: 14, browIn: 8, browOut: 6, browT: 8, noseY: 318, mouthY: 368, mouthW: 34, eye: '#4aa3e0', lip: '#d2606c' };

// ---------- the cast: the climbers and wardens of the Thunder Pass
const C = {};
for (const [k, v] of Object.entries({ teal: '#1f8a8c', tealD: '#125a63', cream: '#efe3c8', brass: '#d8973a', brassD: '#93591f', rust: '#c4512d', ink: '#231c2e', indigo: '#3a3478', indigoD: '#272254', silver: '#d5dbe6', slate: '#565f78', wine: '#7a2342', wineD: '#4f142b', straw: '#dcb868', moss: '#66793c', mossD: '#43522a', clay: '#b0714a', stone: '#8c8a94', stoneD: '#5f5d6a', leaf: '#3f8f6a', bone: '#ece4d2', night: '#1a2138', sky: '#5fb4dc', saffron: '#e8a12c', leather: '#6a4028', white: '#f6f3ee' })) C[k] = hex(v);
const band = (t, arr) => { for (const [e, c] of arr) if (t < e) return c; return arr[arr.length - 1][1]; };
const A = a => Math.abs(a > Math.PI ? a - TAU : a);
MR.CAST = {
  // a mountain courier: teal windbreaker, brass storm gauntlets, a long orange scarf
  runa: { name: 'Runa', fem: 1, h: 1.0, m: .84, sh: .162, skin: '#c98a5e', face: { ...femFace, eye: '#e0962a', brow: '#7c2f16', browT: 11, browIn: 12, browOut: 10, slant: .4 }, hair: 'tail', hairC: '#c9531f', vest: 1, gaunt: ['#d8973a', '#93591f', 1.0], ribbons: [{ at: 'neck', n: 11, len: 1.15, w: .085, c: '#f07a26', off: [.05, .02, -.07] }, { at: 'neck', n: 9, len: .85, w: .07, c: '#d85c1c', off: [-.05, .0, -.07] }, { at: 'head', n: 9, len: .62, w: .075, c: '#c9531f', off: [0, .06, -.15], hair: 1 }], scarf: '#f07a26',
    torso: (y, a) => y < .985 ? C.cream : y < 1.03 ? C.leather : A(a) < .1 ? C.brass : y > 1.3 && y < 1.325 ? C.cream : C.teal, arm: t => t < .47 ? C.teal : t < .5 ? C.cream : C.ink, glove: '#d8973a', leg: t => t < .6 ? C.cream : C.leather, boot: '#6a4028', toe: '#d8973a', neck: '#c98a5e', auraC: '#ffc35a', kiC: '#ffb02e' },
  // the champion of the pass: indigo long coat, crane-feather mantle, silver hair, wind
  wren: { name: 'Wren', fem: 1, h: 1.06, m: .76, sh: .155, skin: '#7a4c36', face: { ...femFace, eye: '#8ff0e0', brow: '#e8edf5', eyeH: 27, slant: .7, browIn: 14, browOut: 14, lip: '#b0506a' }, hair: 'crane', hairC: '#dfe5f0', vest: 1, coat: ['#3a3478', '#d5dbe6', .3], mantle: '#eef1f6', ribbons: [{ at: 'hips', n: 9, len: .85, w: .17, c: '#322c6a', off: [.08, .0, -.11] }, { at: 'hips', n: 9, len: .85, w: .17, c: '#3a3478', off: [-.08, .0, -.11] }, { at: 'head', n: 11, len: .8, w: .05, c: '#dfe5f0', off: [.09, -.03, -.05], hair: 1 }],
    torso: (y, a) => y < .99 ? C.indigo : y < 1.03 ? C.silver : A(a) < .14 + (y - 1.03) * .25 ? C.night : A(a) < .2 + (y - 1.03) * .3 ? C.silver : C.indigo, arm: t => t < .86 ? C.indigo : t < .9 ? C.silver : C.night, glove: '#1a2138', leg: t => t < .58 ? C.night : t < .61 ? C.silver : C.indigoD, boot: '#272254', toe: '#d5dbe6', neck: '#1a2138', auraC: '#a8fff0', kiC: '#5ff0d8' },
  // the lantern monk: eats any light you throw at him
  tallow: { name: 'Brother Tallow', h: 1.04, m: 1.28, sh: .235, belly: 1.6, skin: '#e0a878', face: { ...manFace, brow: '#8a8478', eye: '#5a3a1c', iris: 13, eyeH: 15, slant: -.2, mouthW: 58, browT: 24 }, hair: 'straw', hairC: '#dcb868', beard: '#b8b2a6', skirt: '#66793c',
    torso: (y, a) => y < 1.0 ? C.moss : y < 1.06 ? C.rust : A(a - .5) < .12 ? C.saffron : C.moss, arm: t => t < .72 ? C.moss : t < .78 ? C.saffron : hex('#e0a878'), glove: '#e0a878', leg: t => t < .7 ? C.mossD : C.bone, boot: '#6a4028', toe: '#6a4028', neck: '#e0a878', auraC: '#ffe08a', kiC: '#ffd04a' },
  // the bell ringer: a wall of sound around him
  corin: { name: 'Corin Bell', h: .97, m: .88, sh: .182, skin: '#5d3a28', face: { ...manFace, eye: '#e8c04a', iris: 20, eyeH: 29, browT: 12, browIn: 8, slant: .25, brow: '#1a1014' }, hair: 'curls', hairC: '#2a1a24', scarf: '#5fb4dc', bells: 1, ribbons: [{ at: 'hips', n: 8, len: .7, w: .09, c: '#5fb4dc', off: [.1, .04, -.09] }],
    torso: (y, a) => y < .985 ? C.saffron : y < 1.05 ? C.sky : (Math.floor((y - 1.05) / .055) % 2 ? C.saffron : C.white), arm: t => t < .34 ? C.white : t < .37 ? C.saffron : hex('#5d3a28'), glove: '#e8a12c', leg: t => t < .5 ? C.saffron : t < .53 ? C.sky : t < .74 ? hex('#5d3a28') : C.sky, boot: '#5fb4dc', toe: '#f6f3ee', neck: '#5d3a28', auraC: '#fff0a0', kiC: '#ffe05a' },
  // the quarry giant
  mags: { name: 'Mags Boulder', h: 1.24, m: 1.5, sh: .26, skin: '#d99a78', face: { ...manFace, eye: '#4c8f6c', iris: 15, eyeH: 21, brow: '#a33d2a', slant: .15, browIn: 8, browOut: 6, lip: '#b05548', noseY: 314 }, hair: 'knot', hairC: '#a83c26', pads: '#8c8a94', gaunt: ['#8c8a94', '#5f5d6a', 1.55], belly: 1.12,
    torso: (y, a) => y < .97 ? C.leather : y < 1.03 ? C.brassD : A(a) < .62 && y > 1.03 && y < 1.33 ? C.leather : y > 1.32 ? hex('#d99a78') : C.clay, arm: t => t < .42 ? hex('#d99a78') : C.stoneD, glove: '#8c8a94', leg: t => t < .62 ? C.slate : C.stone, boot: '#8c8a94', toe: '#5f5d6a', neck: '#d99a78', auraC: '#ffd0a0', kiC: '#ff9a4a' },
  // the duellist
  asher: { name: 'Asher Vane', h: 1.04, m: .92, sh: .182, skin: '#f0c8a4', face: { ...manFace, eye: '#a0344c', iris: 17, eyeH: 24, brow: '#2a2028', browT: 11, slant: .6, browIn: 14 }, hair: 'slick', hairC: '#2c2430', sword: 1, vest: 1, coat: ['#7a2342', '#e8a12c', .2], ribbons: [{ at: 'hips', n: 10, len: .95, w: .1, c: '#e8a12c', off: [.12, .03, -.05] }, { at: 'head', n: 8, len: .5, w: .05, c: '#2c2430', off: [0, .02, -.12], hair: 1 }],
    torso: (y, a) => y < .985 ? C.wine : y < 1.06 ? C.saffron : A(a) < .2 ? C.white : C.wine, arm: t => t < .8 ? C.wine : t < .84 ? C.saffron : C.white, glove: '#f6f3ee', leg: t => t < .6 ? C.white : C.wineD, boot: '#4f142b', toe: '#4f142b', neck: '#f6f3ee', auraC: '#ff9ab0', kiC: '#ff5a7a' },
  // the thing that wears the mountain's mask
  hollow: { name: 'The Hollow Stag', h: 1.2, m: 1.05, sh: .215, skin: '#ece4d2', face: { ...manFace, brow: '', eye: '#ff7a3a', sclera: '#120d18', iris: 17, eyeH: 27, slant: .75, stripe: '#a8482c', mouthW: 40 }, hair: 'antler', hairC: '#8a6a48', mantle: '#4a5a3a', coat: ['#1a2138', '#66793c', .36], ribbons: [{ at: 'neck', n: 10, len: 1.2, w: .2, c: '#1a2138', off: [.09, .0, -.1] }, { at: 'neck', n: 10, len: 1.2, w: .2, c: '#232c48', off: [-.09, .0, -.1] }],
    torso: (y, a) => y < 1.03 ? C.night : A(a) < .5 && Math.abs(((y - 1.04) / .06) % 1 - .5) < .24 && A(a) > .06 ? C.bone : C.night, arm: t => t < .55 ? C.night : Math.floor(t * 22) % 2 ? C.bone : C.night, glove: '#ece4d2', leg: t => t < .7 ? C.night : C.mossD, boot: '#43522a', toe: '#ece4d2', neck: '#1a2138', auraC: '#ff9a5a', kiC: '#ff6a2a' },
};

const BN = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'], B = {}; BN.forEach((n, i) => B[n] = i);
MR.B = B;

function hairGeo(kind, c) {
  const g = new Geo(), H = B.head, cy = 1.635, dk = c.map(v => v * .72), S = (b, d, l, w, o) => g.spike(b, d, l, w, c, H, o);
  const cap = (r, y0, zb = 0, lo = -.25) => { const tq = i => new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -.62 * Math.max(0, i - 3) / 5); const R = []; for (let i = 0; i <= 8; i++) { const a = lerp(.02, Math.PI * (.5 - lo), i / 8); R.push({ p: [0, cy + y0 + Math.cos(a) * r[1], zb - .006], r: [Math.sin(a) * r[0], Math.sin(a) * r[2]], c, q: tq(i), w: [[H, 1]], f: t => { const fr = Math.cos(t); return fr > .1 && i > 3 ? lerp(1, .8, (fr - .1) * (i - 3) / 5) : 1; } }); } g.tube(R, 18, 1); };
  const lock = (a, y, l, w, out, o = {}) => { const x = Math.sin(a), z = Math.cos(a); S([x * .1, cy + y, z * .106 - .01], [x * out, -1, z * out], l, w, { n: 6, flat: .45, wide: [z, 0, -x], prof: t => (t < .55 ? 1 : 1 - (t - .55) / .47), ...o }); };
  if (kind === 'tail') { // windswept, tied high, with a loose fringe and goggles
    cap([.116, .12, .126], .012, -.01, -.02);
    g.ball([0, cy + .068, -.135], [.045, .045, .045], C.brass, H, 10, 7);
    for (let i = 0; i < 5; i++) { const a = -.5 + i * .25; S([a * .07, cy + .07 - Math.abs(a) * .03, -.13], [a * .7, .35 - Math.abs(a) * .5, -1], .34 - Math.abs(a) * .16, .058, { n: 7, seg: 7, bend: [a * .3, -2.9, .5] }); }
    S([.03, cy + .115, .055], [-.7, .15, .62], .19, .045, { n: 7, flat: .5, bend: [-.25, -2, -.35], prof: t => 1 - t * t * .95 }); S([-.02, cy + .118, .06], [-.95, .1, .3], .16, .036, { n: 6, flat: .5, bend: [0, -1.9, -.1], prof: t => 1 - t * t });
    S([.04, cy + .115, .055], [.85, .12, .5], .17, .038, { n: 6, flat: .5, bend: [.1, -2, -.25], prof: t => 1 - t * t }); for (const s of [-1, 1]) lock(s * 1.15, .03, .15, .026, .12);
    g.tube([[.0, 1.0], [.012, 1.05], [.028, 1.05], [.04, 1.0]].map(([y, k]) => ({ p: [0, cy + .092 - y, -.004], r: [.119 * k, .127 * k], c: C.leather, w: [[H, 1]] })), 20, 0); for (const s of [-1, 1]) { g.ball([s * .046, cy + .078, .106], [.036, .03, .022], C.brass, H, 10, 6); g.ball([s * .046, cy + .078, .12], [.026, .021, .014], C.sky, H, 10, 6); }
  } else if (kind === 'crane') { // one side shorn, the other a long silver fall
    cap([.116, .122, .127], .014, -.01, .02);
    S([.05, cy + .118, .045], [-.9, .1, .5], .24, .058, { n: 8, flat: .5, bend: [-.2, -2, -.25], prof: t => 1 - t * t * .92 }); S([.03, cy + .122, .02], [-1, .15, .1], .25, .055, { n: 8, flat: .5, bend: [0, -2, .0], prof: t => 1 - t * t * .9 }); S([.02, cy + .12, -.03], [-1, .1, -.35], .25, .055, { n: 7, flat: .5, bend: [0, -2, 0], prof: t => 1 - t * t * .9 });
    for (let i = 0; i < 6; i++) lock(-(1.1 + i * .33), .02, .24 - i * .012, .04, .22); for (let i = 0; i < 4; i++) lock(2.0 + i * .3, .0, .1, .034, .2);
    for (const k of [0, 1, 2]) S([.112, cy + .02 - k * .012, -.01 - k * .012], [.7, .55 - k * .3, -.9], .2 - k * .03, .022, { n: 4, flat: .3, wide: [0, 1, 0], prof: t => Math.sin((t * .85 + .12) * Math.PI) });
  } else if (kind === 'straw') {
    g.tube([[.0, .02], [.015, .05], [.05, .12], [.09, .2], [.125, .285], [.132, .285], [.105, .2], [.08, .1]].map(([y, r], i) => ({ p: [0, cy + .2 - y, 0], r: [r, r], c: i === 3 ? C.clay : c, w: [[H, 1]] })), 22, 1);
    const w = hex('#c4beb2'); for (let i = 0; i < 7; i++) { const a = (i - 3) * .3; g.spike([Math.sin(a) * .075, cy - .085, Math.cos(a) * .085], [Math.sin(a) * .3, -1, .35], .2 - Math.abs(i - 3) * .03, .034, w, H, { n: 5, flat: .7 }); } for (const s of [-1, 1]) g.spike([s * .012, cy - .052, .112], [s, -.35, .1], .11, .016, w, H, { n: 4, bend: [0, -.8, -.4] });
  } else if (kind === 'curls') {
    cap([.112, .116, .122], .01, -.01, .0); const r = MR.rng(5); for (let i = 0; i < 46; i++) { const u = r() * TAU, v = r() * 1.75, x = Math.sin(v) * Math.sin(u), y = Math.cos(v), z = Math.sin(v) * Math.cos(u); if (z > .55 && y < .55) continue; const q = .036 + r() * .014; g.ball([x * .128, cy + .035 + y * .13, z * .13 - .015], [q, q, q], c, H, 7, 5); }
    g.tube([0, .012, .03, .04].map((y, i) => ({ p: [0, cy + .078 - y, .0], r: [.128 + (i % 3 ? .004 : 0), .134 + (i % 3 ? .004 : 0)], c: C.sky, w: [[H, 1]] })), 18, 0); for (const s of [-1, 1]) g.ball([s * .118, cy - .06, .0], [.017, .024, .017], C.brass, H, 8, 6);
  } else if (kind === 'knot') {
    cap([.116, .12, .126], .012, -.012, .0); g.ball([0, cy + .165, -.05], [.07, .062, .07], c, H, 12, 8); g.ball([0, cy + .118, -.045], [.045, .018, .045], C.brass, H, 12, 6); for (const s of [-1, 1]) { S([s * .015, cy + .115, .06], [s * .8, 0, .5], .15, .036, { n: 6, flat: .5, bend: [s * .1, -1.6, -.35], prof: t => 1 - t * t }); lock(s * 1.3, .02, .17, .026, .1); }
  } else if (kind === 'slick') {
    cap([.113, .118, .126], .014, -.012, .06); for (let i = 0; i < 7; i++) { const a = (i - 3) * .28; S([a * .1, cy + .085 - Math.abs(a) * .03, .092], [a * .5, .9, -.5], .24, .044, { n: 6, flat: .6, bend: [0, -1.1, -.8], prof: t => 1 - t * t * .8 }); } S([.05, cy + .11, .07], [.35, .1, .7], .15, .018, { n: 6, bend: [.1, -2, -.3] });
  } else if (kind === 'antler') {
    cap([.118, .126, .13], .01, -.008, .1); for (const s of [-1, 1]) { const b = hex('#cbb892'); g.spike([s * .055, cy + .1, .02], [s * .8, 1, -.1], .46, .024, b, H, { n: 9, bend: [-s * .9, .7, .15], prof: t => 1 - t * .75 }); g.spike([s * .15, cy + .22, .01], [s * .9, .55, .25], .2, .016, b, H, { n: 5, bend: [0, .8, 0] }); g.spike([s * .185, cy + .33, .005], [s * .9, .4, -.2], .19, .015, b, H, { n: 5, bend: [0, .9, 0] }); g.spike([s * .1, cy + .15, .03], [s * .2, .7, .9], .14, .014, b, H, { n: 4, bend: [0, .6, 0] }); lock(s * 1.35, .02, .2, .05, .3); lock(s * 1.8, .02, .22, .05, .3); lock(s * 2.4, .02, .24, .05, .3); S([s * .1, cy + .02, -.02], [s, .15, -.3], .16, .03, { n: 5, flat: .4 }); }
  }
  void dk; return g.build();
}

function bodyGeo(D) {
  const g = new Geo(), sk = hex(D.skin), m = D.m, fem = D.fem, X = D.sh, be = D.belly || 1;
  const L = (a, b, w) => w <= 0 ? [[a, 1]] : w >= 1 ? [[b, 1]] : [[a, 1 - w], [b, w]];
  const ss = MR.ss, ang = a => a > Math.PI ? a - TAU : a;
  // torso: superellipse rings, coloured by height and angle
  const prof = fem ? [[.84, .1, .085], [.88, .138, .1], [.93, .148, .108], [.98, .132, .095], [1.03, .112, .083], [1.08, .104, .078], [1.14, .112, .083], [1.2, .124, .096], [1.26, .134, .108], [1.31, .136, .1], [1.36, .134, .084], [1.4, .1, .068], [1.43, .055, .052], [1.46, .045, .046]]
    : [[.84, .1, .085], [.88, .134, .1], [.93, .142, .108], [.98, .136, .102], [1.03, .13, .098], [1.08, .132, .098], [1.14, .142, .104], [1.2, .156, .114], [1.26, .17, .122], [1.31, .174, .12], [1.36, .166, .104], [1.4, .125, .082], [1.43, .074, .066], [1.46, .06, .06]];
  const at = y => { let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < y) i++; const a = prof[i], b = prof[i + 1], t = clamp((y - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
  const wT = y => y < 1.0 ? L(0, 1, ss(.9, 1.02, y)) : y < 1.2 ? L(1, 2, ss(1.05, 1.2, y)) : L(2, 3, ss(1.4, 1.47, y) * .7);
  const tor = [], sx = X / (fem ? .152 : .19), N = 58;
  for (let i = 0; i <= N; i++) { const y = lerp(.84, 1.46, i / N); const [rx, rz] = at(y); const up = ss(1.15, 1.36, y) * (1 - ss(1.38, 1.44, y)), bl = be > 1 ? 1 + (be - 1) * Math.exp(-(((y - 1.06) / .17) ** 2)) : 1;
    const mm = (fem ? 1 : lerp(1, m, .75)) * bl; const armor = D.armor && y > .965 && y < 1.41 ? 1.075 : D.vest && y > 1.03 && y < 1.4 ? 1.05 : 1;
    tor.push({ p: [0, y, fem ? 0 : 0], r: [rx * mm * lerp(1, sx, up) * armor, rz * mm * armor], c: a => D.torso(y, a), w: wT(y), f: a => { const c = Math.cos(a), s = Math.sin(a); let k = 1 / Math.pow(Math.pow(Math.abs(s), 2.6) + Math.pow(Math.abs(c), 2.6), 1 / 2.6);
      if (fem) k *= 1 + .2 * Math.exp(-(((y - 1.265) / .045) ** 2)) * Math.exp(-(((Math.abs(ang(a)) - .5) / .34) ** 2)) * (c > 0 ? 1 : 0); else k *= 1 + .1 * Math.exp(-(((y - 1.29) / .055) ** 2)) * Math.exp(-(((Math.abs(ang(a)) - .45) / .4) ** 2)) * (c > 0 ? 1 : 0);
      return k; } }); }
  tor.reverse(); g.tube(tor, 40, 3);
  if (D.skirt) { const c = hex(D.skirt); g.tube([[1.0, .15, .125], [.93, .175, .15], [.84, .19, .165], [.7, .205, .18], [.6, .215, .19], [.595, .2, .18]].map(([y, a, b]) => ({ p: [0, y, 0], r: [a, b], c, w: [[0, 1]] })), 24, 0); }
  if (D.coat) { const c = hex(D.coat[0]), e = hex(D.coat[1]), dp = D.coat[2]; for (const s of [-1, 1]) { const th = s > 0 ? B.thL : B.thR, R = []; for (let i = 0; i <= 7; i++) { const t = i / 7; R.push({ p: [s * (.075 + t * .022), 1.0 - t * dp, -.012], r: [.088 + t * .034, .108 + t * .04], c: i > 5 ? e : c, w: L(0, th, t * .75) }); } g.tube(R, 18, 0); } }
  if (D.mantle) { const c = hex(D.mantle), d = c.map(v => v * .8); for (let k = 0; k < 2; k++) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + k * .2, x = Math.sin(a), z = Math.cos(a); if (z > .75) continue; g.spike([x * X * .6, 1.43 - k * .012, z * .07 - .01], [x, -.55 - k * .35, z * .8], .15 + .05 * k + .06 * Math.abs(x), .045, t => t > .72 ? d : c, 2, { n: 4, flat: .22, wide: [z, 0, -x], bend: [0, -.8, 0], prof: t => Math.sin((t * .8 + .18) * Math.PI) }); } }
  if (D.bells) g.tube([[1.12, .05], [1.11, .07], [1.05, .1], [.97, .115], [.95, .13], [.945, .11]].map(([y, r]) => ({ p: [0, y + .06, -.16], r: [r, r], c: C.brass, w: [[1, 1]] })), 16, 3);
  if (D.scarf) { const c = hex(D.scarf); g.tube([[1.39, .1], [1.41, .108], [1.44, .1], [1.465, .075]].map(([y, r]) => ({ p: [0, y, .006], r: [r, r * .9], c, w: [[2, 1]] })).reverse(), 14, 0); }
  // neck
  const nk = hex(D.neck), nr = fem ? .038 : .055 * lerp(1, m, .5);
  g.tube([[1.4, nr * 1.4], [1.44, nr * 1.05], [1.475, nr], [1.5, nr], [1.505, nr], [1.56, nr]].map(([y, r], i) => ({ p: [0, y, -.004], r: [r, r], c: i > 3 || D.neck === D.skin ? sk : nk, w: L(3, 4, ss(1.5, 1.55, y)) })).reverse(), 12, 0);
  // head: an egg with a jaw
  const hf = fem ? .93 : 1, HR = [], cy = 1.635; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI, y = Math.cos(a), s = Math.max(Math.sin(a), .02); const jaw = ss(.05, .95, -y); HR.push({ p: [0, cy + y * (y < 0 ? .134 : .122), jaw * .016], r: [.104 * s * lerp(1, fem ? .74 : .86, jaw) * hf, .115 * s * lerp(1, .92, jaw)], c: sk, w: [[4, 1]], f: t => { const c = Math.cos(t); return c < 0 ? 1 - jaw * .28 * -c : 1; } }); } g.tube(HR, 22, 0);
  for (const s of [-1, 1]) g.ball([s * .102, cy - .022, -.006], [.014, .033, .022], sk, 4, 8, 6);
  if (fem) for (const s of [-1, 1]) g.ball([s * .098, cy - .07, .012], [.007, .02, .02], C.brass, 4, 8, 5);
  // limbs
  for (const s of [1, -1]) {
    const ua = s > 0 ? B.uaL : B.uaR, fa = ua + 1, ha = ua + 2, th = s > 0 ? B.thL : B.thR, sn = th + 1, ft = th + 2;
    const x = s * X, y0 = 1.375, am = fem ? .72 : lerp(1, m, .95), Ar = [], loose = fem || D.scarf || D.sword || D.belly ? 1.12 : 1;
    const ap = [[-.07, .036], [-.045, .052], [-.01, .062], [.05, .061], [.1, .053], [.16, .051], [.21, .044], [.26, .038], [.31, .046], [.37, .043], [.43, .034], [.49, .027], [.52, .026]];
    const n = 44; for (let i = 0; i <= n; i++) { const d = lerp(-.07, .52, i / n); let j = 0; while (j < ap.length - 2 && ap[j + 1][0] < d) j++; const k = clamp((d - ap[j][0]) / (ap[j + 1][0] - ap[j][0])); const r = lerp(ap[j][1], ap[j + 1][1], k * k * (3 - 2 * k)) * am * (d > .02 && d < .46 ? loose : 1); const t = clamp(d / .52);
      Ar.push({ p: [x - s * (d < 0 ? -d * .55 : 0), y0 - d, 0], r: [r, r * 1.02], c: D.arm(t), w: d < -.02 ? L(2, ua, ss(-.075, -.0, d) * .9 + .1) : L(ua, fa, ss(.22, .3, d)), f: a => 1 + .1 * Math.exp(-(((d - .13) / .05) ** 2)) * Math.max(0, Math.cos(a)) * (fem ? 0 : 1) }); }
    g.tube(Ar, 14, 3);
    const gc = hex(D.glove), hm = (fem ? 1.02 : 1.22 * lerp(1, m, .6)) * (D.gaunt ? 1.22 : 1), hy = y0 - .52; // fist
    if (D.gaunt) { const a = hex(D.gaunt[0]), b = hex(D.gaunt[1]), k = D.gaunt[2]; g.tube([[.2, .04, b], [.205, .06, b], [.235, .064, b], [.236, .058, a], [.3, .066, a], [.301, .07, b], [.32, .07, b], [.321, .066, a], [.4, .056, a], [.401, .062, b], [.425, .062, b], [.43, .045, b]].map(([d, r, c]) => ({ p: [x, y0 - d - .07, 0], r: [r * k, r * k], c, w: [[fa, 1]] })), 14, 0); g.ball([x + s * .06 * k, y0 - .37, 0], [.022 * k, .034 * k, .022 * k], hex(D.kiC), fa, 8, 6); }
    g.ball([x, hy - .045, .006], [.036 * hm, .05 * hm, .046 * hm], gc, ha, 10, 7, (a, k) => 1 + .12 * (k > .5 ? 1 : 0)); g.ball([x - s * .022 * hm, hy - .035, .036 * hm], [.016 * hm, .034 * hm, .018 * hm], gc, ha, 8, 5);
    if (D.pads) g.tube([[-.05, .02], [-.045, .06], [0, .088], [.05, .092], [.052, .08]].map(([d, r]) => ({ p: [x + s * .012, y0 + .012 - d, 0], r: [r, r], c: hex(D.pads), w: [[ua, .8], [2, .2]] })), 12, 1);
    // legs
    const lx = s * (fem ? .066 : .078 * lerp(1, m, .6)), lm = fem ? .84 : lerp(1, m, .85) * (be > 1 ? 1.25 : 1), pants = D.scarf || D.sword ? 1.1 : 1;
    const lp = [[.92, .07], [.88, .083], [.82, .088], [.74, .083], [.64, .07], [.55, .058], [.48, .053], [.42, .056], [.35, .06], [.27, .054], [.19, .042], [.11, .036], [.075, .038]], Lr = [];
    for (let i = 0; i <= 46; i++) { const y = lerp(.92, .075, i / 46); let j = 0; while (j < lp.length - 2 && lp[j + 1][0] > y) j++; const k = clamp((lp[j][0] - y) / (lp[j][0] - lp[j + 1][0])); const r = lerp(lp[j][1], lp[j + 1][1], k) * lm * pants; const t = (.92 - y) / .845; const boot = D.leg(t) !== D.leg(.2);
      Lr.push({ p: [lx, y, -.012 * ss(.55, .3, y) * ss(.1, .3, y)], r: [r * (boot ? 1.12 : 1), r * 1.06 * (boot ? 1.12 : 1)], c: D.leg(t), w: y > .8 ? L(th, 0, ss(.84, .94, y) * .55) : y > .3 ? L(th, sn, ss(.55, .42, y)) : L(sn, ft, ss(.12, .07, y) * .6) }); }
    g.tube(Lr, 14, 1);
    const bc = hex(D.boot), tc = hex(D.toe), fm = fem ? .84 : lerp(1, m, .7), fR = []; // foot: rings along z
    const q = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0));
    for (let i = 0; i <= 14; i++) { const t = i / 14, z = lerp(-.062, .165, t) * fm, h = (t < .4 ? .05 : lerp(.05, .03, (t - .4) / .6)), w = .04 * (t < .06 ? .55 : t > .94 ? .6 : 1) * lerp(.9, 1.1, Math.sin(t * 3)); fR.push({ p: [lx, h * .92 * fm + .004, z], r: [w * fm, h * fm * (t < .06 || t > .94 ? .6 : 1)], c: t > .64 ? tc : bc, w: [[ft, 1]], q }); }
    fR.reverse(); g.tube(fR, 12, 3);
  }
  return g.build();
}


const geoCache = {};
class Body {
  constructor(key, o = {}) {
    const D = this.D = MR.CAST[key]; this.key = key; this.root = new T.Group();
    const R = { hips: [0, .92, 0, -1], spine: [0, 1.02, 0, 0], chest: [0, 1.17, 0, 1], neck: [0, 1.43, 0, 2], head: [0, 1.53, 0, 3], uaL: [D.sh, 1.375, 0, 2], faL: [D.sh, 1.115, 0, 5], haL: [D.sh, .865, 0, 6], uaR: [-D.sh, 1.375, 0, 2], faR: [-D.sh, 1.115, 0, 8], haR: [-D.sh, .865, 0, 9] };
    const lx = D.fem ? .066 : .078 * lerp(1, D.m, .6); for (const [s, n] of [[1, 'L'], [-1, 'R']]) { R['th' + n] = [s * lx, .88, 0, 0]; R['sh' + n] = [s * lx, .48, 0, n === 'L' ? 11 : 14]; R['ft' + n] = [s * lx, .085, 0, n === 'L' ? 12 : 15]; }
    this.rest = R; this.lx = lx;
    this.bones = BN.map(n => { const b = new T.Bone(); b.name = n; return b; });
    BN.forEach((n, i) => { const [x, y, z, p] = R[n], b = this.bones[i]; if (p < 0) { b.position.set(x, y, z); this.root.add(b); } else { const q = R[BN[p]]; b.position.set(x - q[0], y - q[1], z - q[2]); this.bones[p].add(b); } });
    this.root.updateMatrixWorld(true); this.skel = new T.Skeleton(this.bones);
    const G = geoCache[key] ||= (() => { const b = bodyGeo(D); const hc = hex(D.hairC), h = hairGeo(D.hair, hc); const f = faceGeo(b, D); return { b, h, f, t: faceTex(D.face) }; })(); this.G = G;
    const mat = this.mat = mk(), hmat = this.hmat = mk({ hair: D.hair === 'antler' ? 0 : .3, side: T.DoubleSide }), ink = this.ink = mkInk(); const add = (geo, m, ord = 0) => { const s = new T.SkinnedMesh(geo, m); s.bind(this.skel, new T.Matrix4()); s.frustumCulled = false; s.renderOrder = ord; this.root.add(s); return s; };
    this.mesh = add(G.b, mat); this.hair = add(G.h, hmat); this.inkB = add(G.b, ink); this.inkH = add(G.h, ink);
    this.fmat = new T.ShaderMaterial({ transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, depthWrite: false, uniforms: { map: { value: G.t }, e: { value: 0 }, light: U.light, shade: U.shade, lit: U.lit, flash: mat.uniforms.flash }, vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying vec2 vU; varying vec3 vN; uniform float e; void main(){ vec3 objectNormal=normal, transformed=position; vU=vec2((uv.x+e)/5.,uv.y);
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
vN = mat3(modelMatrix)*objectNormal; gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}`, fragmentShader: `uniform sampler2D map; uniform vec3 light,shade,lit; uniform float flash; varying vec2 vU; varying vec3 vN; void main(){ vec4 c=texture2D(map,vU); if(c.a<.02) discard; float k=smoothstep(.02,.07,dot(normalize(vN),light)); gl_FragColor=vec4(mix(c.rgb*mix(shade*1.1,lit,k),vec3(1.),flash),c.a);}` });
    this.face = add(G.f, this.fmat, 1); this.shadow = add(G.b, shadowMat, -1); this.shadowH = add(G.h, shadowMat, -1);
    this.k = D.h; this.bones[B.head].scale.setScalar(D.fem ? 1.24 : 1.18); this.root.scale.setScalar(D.h);
    if (D.sword) { const s = new Geo(); s.tube([[0, .012, .012, C.leather], [.14, .012, .012, C.leather], [.141, .045, .014, C.brass], [.165, .045, .014, C.brass], [.166, .02, .005, C.white], [.85, .017, .004, C.white], [.95, .002, .002, C.white]].map(([y, a, b, c]) => ({ p: [0, 0, y], r: [a, b], c, w: [[0, 1]], q: new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)) })).reverse(), 8, 3); const sm = new T.Mesh(s.build(), plain); sm.position.set(0, -.045, 0); this.bones[B.haR].add(sm); this.sword = sm; }
    this.setExpr('calm');
  }
  setExpr(e) { this.fmat.uniforms.e.value = EX[e] || 0; }
  dispose() { this.root.removeFromParent(); this.skel.dispose(); }
}
const plain = MR.plainMat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { light: U.light, shade: U.shade, lit: U.lit }, vertexShader: 'attribute vec3 col; varying vec3 vC,vN; void main(){ vC=col; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 light,shade,lit; varying vec3 vC,vN; void main(){ float k=step(.02,dot(normalize(vN),light)); gl_FragColor=vec4(vC*mix(shade,lit,k),1.);}' });
// face patch: the front of the head, re-used with a flat projection
function faceGeo(b, D) {
  const g = new Geo(), hf = D.fem ? .93 : 1, cy = 1.635, uv = [], ss = MR.ss, NY = 20, NX = 20;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const a = lerp(.6, 2.92, j / NY), t = lerp(-1.25, 1.25, i / NX), y = Math.cos(a), s = Math.max(Math.sin(a), .02), jaw = ss(.05, .95, -y); const k = 1.006, x = Math.sin(t) * .104 * s * lerp(1, D.fem ? .74 : .86, jaw) * hf * k, z = Math.cos(t) * .115 * s * lerp(1, .92, jaw) * k + jaw * .016, yy = cy + y * (y < 0 ? .134 : .122) * k; g.p.push(x, yy, z); g.c.push(1, 1, 1); g.si.push(4, 0, 0, 0); g.sw.push(1, 0, 0, 0); uv.push(clamp(x / .182 + .5, .01, .99), clamp((yy - (cy - .02)) / .213 + .5, .01, .99)); }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, c = a + NX + 1; g.i.push(a, c, a + 1, a + 1, c, c + 1); }
  const G = g.build(); G.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return G;
}
MR.Body = Body; MR.shadowMat = shadowMat; MR.mkBodyMat = mk; MR.hex = hex;
})();
