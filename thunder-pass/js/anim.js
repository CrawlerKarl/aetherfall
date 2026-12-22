'use strict';
// Poses are authored as hand and foot targets, solved with two-bone IK, and blended. Forward is +Z, the fighter's left is +X.
(() => {
const T = THREE, B = MR.B, { lerp, clamp, ease } = MR, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const base = { p: [0, -.09, 0], pr: [0, 0, 0], ch: [.12, 0, 0], hd: [0, 0, 0], hL: [.2, -.3, .28], hR: [-.2, -.3, .28], fL: [.13, 0, .2], fR: [-.13, 0, -.2], aL: 0, aR: 0, eL: [.6, -.7, -.5], eR: [-.6, -.7, -.5], kL: [.25, 0, 1], kR: [-.25, 0, 1], r: [0, 0, 0], up: 0 };
const KEYS = Object.keys(base), P = {}; MR.POSES = P;
const def = (n, o, from) => P[n] = { ...(from ? P[from] : base), ...o };
// standing
def('idle', { p: [0, -.1, 0], pr: [.05, -.75, 0], ch: [.12, .2, 0], hd: [.02, .5, 0], hL: [.12, -.12, .4], hR: [-.12, -.24, .2], fL: [.1, 0, .27], fR: [-.14, 0, -.25], kL: [.5, 0, 1], kR: [-.8, 0, .7] });
def('proud', { p: [0, -.005, 0], pr: [0, -.5, 0], ch: [-.06, .1, 0], hd: [.06, .35, 0], hL: [-.09, -.2, .2], hR: [.1, -.16, .22], eL: [1, -.4, .1], eR: [-1, -.4, .1], fL: [.12, 0, .06], fR: [-.13, 0, -.06] }); // arms crossed
def('hip', { p: [.03, -.01, 0], pr: [0, -.55, .06], ch: [-.04, .1, -.08], hd: [.05, .4, .06], hL: [.2, -.44, .04], hR: [-.17, -.42, .02], eL: [1, -.1, -.3], eR: [-1, -.1, -.5], fL: [.13, 0, .1], fR: [-.1, 0, -.05] }); // at ease
def('idleW', { p: [0, -.045, 0], pr: [.0, -.7, 0], ch: [.03, .15, 0], hd: [0, .52, 0], hL: [.13, -.17, .36], hR: [-.16, -.36, .12], fL: [.08, 0, .2], fR: [-.1, 0, -.2], kL: [.4, 0, 1], kR: [-.6, 0, .8] });
def('idleM', { p: [0, -.05, 0], pr: [0, -.3, 0], ch: [.08, .05, 0], hd: [0, .22, 0], hL: [.3, -.38, .14], hR: [-.3, -.38, .14], fL: [.2, 0, .12], fR: [-.2, 0, -.1] });
def('idleS', { p: [0, -.1, 0], pr: [.05, -.8, 0], ch: [.1, .3, 0], hd: [0, .5, 0], hL: [.02, -.3, .3], hR: [-.08, -.24, .32], fL: [.1, 0, .3], fR: [-.14, 0, -.27], kR: [-.8, 0, .7] });
// moving
def('dash', { p: [0, -.02, 0], pr: [.95, -.15, 0], ch: [.1, .15, 0], hd: [-.85, .0, 0], hL: [.27, -.3, -.22], hR: [-.27, -.28, -.25], eL: [.8, 0, -1], eR: [-.8, 0, -1], fL: [.07, .52, -.42], fR: [-.08, .34, -.58], aL: 1.0, aR: 1.2, up: .16 });
def('dashfist', { hR: [-.05, .1, .48], ch: [.1, .4, 0], eR: [-1, -.3, 0] }, 'dash');
def('back', { p: [0, -.02, -.05], pr: [-.3, -.5, 0], ch: [.35, .2, 0], hd: [.1, .35, 0], hL: [.2, -.1, .36], hR: [-.22, -.1, .3], fL: [.1, .2, .33], fR: [-.1, .12, .12], aL: .5, aR: .6, up: .08 });
def('hop', { p: [0, .02, 0], pr: [.15, -.5, 0], fL: [.1, .35, .22], fR: [-.1, .2, -.25], aL: .6, aR: .9, hL: [.3, -.05, .22], hR: [-.3, -.12, .05], up: .1 }, 'idle');
def('side', { p: [0, -.12, 0], pr: [.2, -.9, .35], ch: [.1, .4, .1], hL: [.2, -.1, .3], hR: [-.25, -.2, .1], fL: [.18, .1, .2], fR: [-.2, .22, -.2], aR: .7 });
// punches: wind, hit
def('jabR0', { p: [0, -.12, -.04], pr: [.05, -.95, 0], ch: [.1, -.25, 0], hd: [0, 1.0, 0], hR: [-.24, -.12, -.12], hL: [.1, -.08, .36], eR: [-.7, -.3, -1] }, 'idle');
def('jabR1', { p: [0, -.13, .14], pr: [.12, .25, 0], ch: [.14, .6, 0], hd: [0, -.7, 0], hR: [.02, .0, .56], hL: [.16, -.22, .02], eR: [-1, -.35, 0], fL: [.1, 0, .36], fR: [-.13, .03, -.3], aR: .55 }, 'idle');
def('jabL0', { p: [0, -.12, -.02], pr: [.05, .1, 0], ch: [.1, .5, 0], hd: [0, -.4, 0], hL: [.24, -.12, -.1], hR: [-.08, -.1, .36], eL: [.7, -.3, -1] }, 'idle');
def('jabL1', { p: [0, -.13, .15], pr: [.12, -.95, 0], ch: [.14, -.55, 0], hd: [0, 1.2, 0], hL: [-.02, .01, .56], hR: [-.18, -.24, .02], eL: [1, -.35, 0], fL: [.1, 0, .36], fR: [-.13, .03, -.3], aR: .55 }, 'idle');
def('upper0', { p: [0, -.32, .0], pr: [.3, -.9, 0], ch: [.3, -.2, 0], hd: [-.3, .9, 0], hR: [-.2, -.5, .05], hL: [.1, -.05, .34], fL: [.12, 0, .3], fR: [-.16, 0, -.25] }, 'idle');
def('upper1', { p: [0, .05, .12], pr: [-.2, .4, 0], ch: [-.25, .5, 0], hd: [-.35, -.6, 0], hR: [.0, .42, .3], eR: [-.6, -.5, .7], hL: [.22, -.35, -.05], fL: [.08, .08, .2], fR: [-.1, .16, -.2], aL: .7, aR: 1, up: .1 }, 'idle');
def('kick0', { p: [0, -.08, 0], pr: [0, -1.2, 0], ch: [.15, .3, 0], hd: [0, .9, 0], hL: [.15, -.12, .3], hR: [-.2, -.2, .1], fL: [.05, 0, .1], fR: [-.14, .4, -.1], aR: .9, kR: [-.5, .3, 1] });
def('kick1', { p: [0, .0, .08], pr: [-.35, .9, -.15], ch: [.1, -.35, .1], hd: [.1, -.45, 0], hL: [.34, -.1, .05], hR: [-.3, -.26, -.2], fL: [.03, 0, .04], fR: [.05, 1.08, .78], aR: .5, kR: [-.6, .5, .6] });
def('kickL0', { p: [0, -.08, 0], pr: [0, .5, 0], ch: [.15, -.2, 0], hd: [0, -.3, 0], hL: [.2, -.12, .22], hR: [-.15, -.12, .3], fR: [-.05, 0, .05], fL: [.14, .45, .0], aL: .9, kL: [.5, .3, 1] });
def('kickL1', { p: [0, .0, .08], pr: [-.35, -1.0, .15], ch: [.1, .4, -.1], hd: [.1, .5, 0], hR: [-.34, -.1, .05], hL: [.3, -.26, -.2], fR: [-.03, 0, .02], fL: [-.05, 1.14, .76], aL: .5, kL: [.6, .5, .6] });
def('slam0', { p: [0, .05, -.05], pr: [-.25, 0, 0], ch: [-.35, 0, 0], hd: [.4, 0, 0], hL: [.07, .4, -.02], hR: [-.07, .4, -.02], eL: [1, .3, .2], eR: [-1, .3, .2], fL: [.1, .3, -.15], fR: [-.1, .2, -.3], aL: .9, aR: 1, up: .1 });
def('slam1', { p: [0, -.1, .1], pr: [.55, 0, 0], ch: [.55, 0, 0], hd: [-.4, 0, 0], hL: [.05, -.3, .42], hR: [-.05, -.3, .42], eL: [1, 0, 0], eR: [-1, 0, 0], fL: [.12, .15, -.3], fR: [-.12, .3, -.4], aL: 1, aR: 1.2, up: .1 });
// guard and pain
def('guard', { p: [0, -.13, -.04], pr: [.05, -.45, 0], ch: [.2, .15, 0], hd: [.15, .3, 0], hL: [.05, .02, .27], hR: [-.06, -.05, .25], eL: [.8, -1, .2], eR: [-.8, -1, .2] }, 'idle');
def('guardhit', { p: [0, -.15, -.14], pr: [-.1, -.5, 0], ch: [.3, .1, 0], hd: [.25, .3, 0], hL: [.05, .04, .2], hR: [-.06, .0, .19], eL: [.8, -1, .3], eR: [-.8, -1, .3] }, 'idle');
def('palm', { p: [0, -.02, 0], pr: [0, -1.1, 0], ch: [0, .2, 0], hd: [0, .8, 0], hL: [.0, .02, .42], hR: [-.18, -.42, .0], eL: [.8, -.8, 0], fL: [.08, 0, .16], fR: [-.1, 0, -.14] }); // catches a punch one-handed
def('hit1', { p: [0, -.1, -.16], pr: [-.25, .1, .1], ch: [-.35, .5, .1], hd: [-.55, .5, .1], hL: [.38, -.12, .1], hR: [-.36, -.2, -.05], fL: [.12, .05, .3], fR: [-.14, 0, -.12], aL: -.4 });
def('hit2', { p: [0, -.12, -.14], pr: [-.2, -.7, -.1], ch: [-.3, -.6, -.1], hd: [-.45, -.7, 0], hL: [.34, -.2, -.1], hR: [-.36, -.1, .15], fL: [.14, 0, .2], fR: [-.13, .04, -.2] });
def('gut', { p: [0, -.12, -.2], pr: [.55, 0, 0], ch: [.6, 0, 0], hd: [.1, 0, 0], hL: [.2, -.22, .4], hR: [-.2, -.25, .4], fL: [.12, .06, .22], fR: [-.12, .02, .1], aL: .3 });
def('fly', { p: [0, 0, 0], pr: [-1.15, .1, 0], ch: [.35, .1, 0], hd: [-.1, 0, 0], hL: [.3, .1, .4], hR: [-.3, .02, .42], fL: [.14, .72, .62], fR: [-.16, .55, .72], aL: .6, aR: .5, kL: [.3, 1, .4], kR: [-.3, 1, .4], up: .25 });
def('fly2', { p: [0, 0, 0], pr: [.4, .4, 0], ch: [-.5, .2, 0], hd: [-.5, 0, 0], hL: [.45, .1, -.15], hR: [-.45, .05, -.2], fL: [.15, .2, -.35], fR: [-.18, .32, -.2], aL: 1.1, aR: 1.1, up: .3 });
def('down', { p: [0, -.76, 0], pr: [-1.5, 0, .15], ch: [.1, .2, 0], hd: [-.1, .5, 0], hL: [.45, -.02, .0], hR: [-.42, -.02, -.1], eL: [.3, 1, 0], eR: [-.3, 1, 0], fL: [.16, .06, .72], fR: [-.12, .02, .8], aL: -.5, aR: -.6, kL: [.2, 1, 0], kR: [-.1, 1, 0] });
def('kneel', { p: [0, -.44, 0], pr: [.2, -.4, 0], ch: [.35, 0, 0], hd: [.0, .3, 0], hL: [.12, -.34, .3], hR: [-.2, -.6, .18], fL: [.12, 0, .26], fR: [-.13, .03, -.36], aR: 1.0 });
def('stun', { p: [.0, -.14, -.02], pr: [.15, -.3, .08], ch: [.35, .1, .12], hd: [.4, .1, .2], hL: [.24, -.48, .1], hR: [-.22, -.5, .08], fL: [.16, 0, .15], fR: [-.15, 0, -.12] });
// power
def('charge', { p: [0, -.2, 0], pr: [.0, -.2, 0], ch: [-.12, .1, 0], hd: [-.18, .1, 0], hL: [.32, -.4, .1], hR: [-.32, -.4, .1], eL: [1, .1, -.5], eR: [-1, .1, -.5], fL: [.26, 0, .05], fR: [-.26, 0, -.05], kL: [.8, 0, 1], kR: [-.8, 0, 1] });
def('scream', { p: [0, -.16, 0], pr: [-.12, 0, 0], ch: [-.4, 0, 0], hd: [-.5, 0, 0], hL: [.42, -.3, .0], hR: [-.42, -.3, .0], eL: [1, .1, -.6], eR: [-1, .1, -.6], fL: [.25, 0, .08], fR: [-.25, 0, -.08], kL: [.8, 0, 1], kR: [-.8, 0, 1] });
def('cannon0', { p: [0, -.2, -.05], pr: [.05, -1.25, 0], ch: [.1, -.5, 0], hd: [0, 1.5, 0], hL: [-.24, -.1, .02], hR: [-.32, -.06, -.06], eL: [.6, .3, .6], eR: [-.6, .5, -.9], fL: [.12, 0, .32], fR: [-.15, 0, -.32], kL: [.4, 0, 1], kR: [-1, 0, .5] });
def('cannon1', { p: [0, -.22, .04], pr: [.1, -.35, 0], ch: [.12, .3, 0], hd: [0, .05, 0], hL: [.05, .0, .5], hR: [-.05, -.02, .5], eL: [1, -.5, 0], eR: [-1, -.5, 0], fL: [.12, 0, .36], fR: [-.15, 0, -.36] });
def('wide0', { p: [0, -.12, 0], pr: [-.05, 0, 0], ch: [-.25, 0, 0], hd: [-.05, 0, 0], hL: [.52, .02, -.04], hR: [-.52, .02, -.04], eL: [.2, -1, 0], eR: [-.2, -1, 0], fL: [.24, 0, .1], fR: [-.24, 0, -.1] });
def('burst', { p: [0, -.08, 0], pr: [0, .35, 0], ch: [0, .5, 0], hd: [0, -.75, 0], hR: [-.02, .03, .54], hL: [.2, -.44, -.06], eR: [-1, -.3, 0], fL: [.14, 0, .18], fR: [-.14, 0, -.2] });
def('shot', { p: [0, -.04, 0], pr: [0, -1.0, 0], ch: [0, -.2, 0], hd: [0, 1.1, 0], hL: [.0, .0, .52], hR: [-.18, -.42, .0], eL: [1, -.3, 0], fL: [.1, 0, .18], fR: [-.1, 0, -.16] });
def('shotR', { hR: [.0, .0, .52], hL: [.2, -.36, .02], pr: [0, .5, 0], ch: [0, .4, 0], hd: [0, -.8, 0], eR: [-1, -.3, 0] }, 'shot');
def('over', { p: [0, .02, 0], pr: [-.1, 0, 0], ch: [-.25, 0, 0], hd: [.0, 0, 0], hL: [.12, .5, .02], hR: [-.12, .5, .02], eL: [1, .2, 0], eR: [-1, .2, 0], fL: [.14, .1, .06], fR: [-.12, .2, -.12], aL: .8, aR: .9, up: .15 });
def('discT', { p: [0, -.08, .1], pr: [.15, .5, 0], ch: [.2, .5, 0], hd: [0, -.8, 0], hR: [.05, .05, .5], hL: [.26, -.3, -.1], eR: [-1, .2, 0], fL: [.1, 0, .3], fR: [-.12, .05, -.3], aR: .6 });
def('grab', { p: [0, -.12, .12], pr: [.2, 0, 0], ch: [.2, 0, 0], hd: [-.2, 0, 0], hL: [.12, .0, .5], hR: [-.12, .0, .5], eL: [1, -.2, 0], eR: [-1, -.2, 0], fL: [.16, 0, .3], fR: [-.16, 0, -.2] });
def('smash0', { p: [0, -.04, 0], pr: [-.1, -.8, 0], ch: [-.2, -.4, 0], hd: [0, 1, 0], hR: [-.3, .3, -.15], hL: [.12, -.05, .38], eR: [-1, .2, -.4] }, 'idle');
def('smash1', { p: [0, -.24, .14], pr: [.45, .3, 0], ch: [.4, .5, 0], hd: [-.3, -.6, 0], hR: [.0, -.38, .46], hL: [.24, -.2, -.1], eR: [-1, .3, 0], fL: [.13, 0, .34], fR: [-.15, .03, -.34], aR: .6 }, 'idle');
def('cut0', { p: [0, -.1, -.02], pr: [.05, -1.0, 0], ch: [.0, -.5, 0], hd: [0, 1.4, 0], hR: [-.12, .36, -.1], hL: [-.04, .28, .02], eR: [-1, .3, 0], eL: [.6, -.3, .5] }, 'idle');
def('cut1', { p: [0, -.2, .16], pr: [.25, .3, 0], ch: [.3, .4, 0], hd: [-.2, -.6, 0], hR: [.1, -.34, .4], hL: [.18, -.32, .34], eR: [-1, .1, 0], fL: [.12, 0, .4], fR: [-.14, .02, -.32], aR: .5 }, 'idle');
def('cut2', { p: [0, -.12, .14], pr: [.1, -.9, 0], ch: [.1, -.4, 0], hd: [0, 1.1, 0], hR: [-.34, .06, .3], hL: [-.1, -.2, .2], eR: [-1, .2, -.3], fL: [.12, 0, .38], fR: [-.14, .02, -.3] }, 'idle');
def('victory', { p: [0, -.005, 0], pr: [0, -.9, 0], ch: [-.08, .1, 0], hd: [.08, .9, 0], hL: [.2, -.47, .02], hR: [-.1, .02, .28], eR: [-.8, -1, .2], fL: [.1, 0, .06], fR: [-.12, 0, -.06] });
P.crossed = P.proud;

// run cycles
MR.runPose = (ph, k = 1, trail = 0) => {
  const s = Math.sin(ph), c = Math.cos(ph), f = (p) => { const a = ((p % MR.TAU) + MR.TAU) % MR.TAU, st = a < Math.PI; const u = a / Math.PI; return st ? [0, 0, lerp(.44, -.46, u) * k, 0] : [0, Math.sin((u - 1) * Math.PI) * .42 * k, lerp(-.46, .44, MR.ss(0, 1, u - 1)) * k, lerp(1.2, -.2, u - 1)]; };
  const L = f(ph), R = f(ph + Math.PI), sw = c * .34 * k * (1 - trail);
  return { ...base, p: [0, -.12 + Math.abs(s) * .05, .02], pr: [.42 * k, s * .0 + c * .16, 0], ch: [.12, -c * .3, 0], hd: [-.42, c * .12, 0], hL: lerpA([.2, -.26 + Math.abs(sw) * .3, .08 - sw * 1.0], [.26, -.24, -.38], trail), hR: lerpA([-.2, -.26 + Math.abs(sw) * .3, .08 + sw * 1.0], [-.26, -.24, -.38], trail), eL: [.45, -.3, -1], eR: [-.45, -.3, -1], fL: [.06, L[1], L[2]], fR: [-.06, R[1], R[2]], aL: L[3], aR: R[3], kL: [.05, 0, 1], kR: [-.05, 0, 1] };
};
const lerpA = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const mix = MR.mixPose = (a, b, t, out = {}) => { for (const k of KEYS) { const x = a[k], y = b[k]; if (typeof x === 'number') out[k] = lerp(x, y, t); else { const o = out[k] && out[k] !== x && out[k] !== y ? out[k] : [0, 0, 0]; o[0] = lerp(x[0], y[0], t); o[1] = lerp(x[1], y[1], t); o[2] = lerp(x[2], y[2], t); out[k] = o; } } return out; };

// solver
const q1 = new T.Quaternion(), q2 = new T.Quaternion(), qa = new T.Quaternion(), m4 = new T.Matrix4(), e1 = new T.Euler(0, 0, 0, 'YXZ'), vx = V(), vy = V(), vz = V(), dv = V(), S = V(), Tg = V(), pole = V(), El = V();
const eul = (a, k = 1) => (e1.set(a[0] * k, a[1] * k, a[2] * k, 'YXZ'), e1);
const basis = (d, zref, out) => { vy.copy(d).negate(); vz.copy(zref).addScaledVector(vy, -zref.dot(vy)); if (vz.lengthSq() < 1e-6) vz.set(0, 0, 1).addScaledVector(vy, -vy.z); vz.normalize(); vx.crossVectors(vy, vz); m4.makeBasis(vx, vy, vz); return out.setFromRotationMatrix(m4); };
function limb(bones, u, parentQ, s, t, la, lb, pl, sgn) { // sgn +1 leg, -1 arm
  dv.copy(t).sub(s); let d = dv.length(); const mx = (la + lb) * .999; if (d > mx) { dv.multiplyScalar(mx / d); d = mx; } if (d < Math.abs(la - lb) + .03) d = Math.abs(la - lb) + .03; dv.normalize();
  const ca = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), sa = Math.sqrt(1 - ca * ca); pole.copy(pl).addScaledVector(dv, -pl.dot(dv)); if (pole.lengthSq() < 1e-5) pole.set(0, 0, sgn); pole.normalize();
  El.copy(s).addScaledVector(dv, la * ca).addScaledVector(pole, la * sa); const end = V().copy(s).addScaledVector(dv, d), zr = pole.clone().multiplyScalar(sgn);
  const ud = El.clone().sub(s).normalize(), ld = end.sub(El).normalize(); basis(ud, zr, q1); const lz = zr.clone().addScaledVector(dv, 0); basis(ld, lz, q2);
  bones[u].quaternion.copy(parentQ).invert().multiply(q1); bones[u + 1].quaternion.copy(q1).invert().multiply(q2); return q2;
}
const wP = V(), qH = new T.Quaternion(), qS = new T.Quaternion(), qC = new T.Quaternion(), qN = new T.Quaternion(), tmp = V();
MR.applyPose = (body, P, o = {}) => {
  const b = body.bones, D = body.D, br = o.br || 0, lx = body.lx; const legK = 1;
  b[0].position.set(P.p[0], .92 + P.p[1] + P.up, P.p[2]); qH.setFromEuler(eul(P.pr)); b[0].quaternion.copy(qH);
  qa.setFromEuler(eul(P.ch, .45)); b[1].quaternion.copy(qa); qS.copy(qH).multiply(qa); qa.setFromEuler(eul([P.ch[0] - br * .03, P.ch[1], P.ch[2]], .55)); b[2].quaternion.copy(qa); qC.copy(qS).multiply(qa);
  b[3].quaternion.setFromEuler(eul(P.hd, .35)); b[4].quaternion.setFromEuler(eul(P.hd, .65));
  // chest position in model space
  const hp = b[0].position, sp = V(0, .1, 0).applyQuaternion(qH).add(hp), cp = V(0, .15, 0).applyQuaternion(qS).add(sp);
  for (const s of [1, -1]) {
    const u = s > 0 ? B.uaL : B.uaR, h = s > 0 ? P.hL : P.hR, el = s > 0 ? P.eL : P.eR; S.set(s * D.sh, .205, 0).applyQuaternion(qC).add(cp);
    Tg.set(0, .205, 0).applyQuaternion(qC).add(cp); const wide = D.sh - .17; Tg.x += h[0] + s * wide * .5; Tg.y += h[1] + br * .012; Tg.z += h[2]; const pq = limb(b, u, qC, S.clone(), Tg.clone(), .26, .25, tmp.set(...el).clone(), -1); void pq; b[u + 2].quaternion.identity();
    const th = s > 0 ? B.thL : B.thR, f = s > 0 ? P.fL : P.fR, kn = s > 0 ? P.kL : P.kR, ap = s > 0 ? P.aL : P.aR; S.set(s * lx, -.04, 0).applyQuaternion(qH).add(hp); Tg.set(f[0] + s * (lx - .07) * .8, f[1] + .085 + P.up * (f[1] > .02 || P.up > .12 ? 1 : 0) + (ap > 0 ? Math.sin(Math.min(ap, 1.4)) * .06 : 0), f[2]);
    const lq = limb(b, th, qH, S.clone(), Tg.clone(), .40, .395, tmp.set(...kn).clone(), 1); const yaw = Math.atan2(kn[0], kn[2]) * .75; qa.setFromEuler(eul([ap, yaw, 0])); if (f[1] > .3) { qN.copy(lq); qN.multiply(qa.setFromEuler(eul([ap * .75, 0, 0]))); b[th + 2].quaternion.copy(lq).invert().multiply(qN); } else b[th + 2].quaternion.copy(lq).invert().multiply(qa); void legK;
  }
};

class Anim {
  constructor(body, idle = 'idle') { this.b = body; this.idle = idle; this.cur = mix(P[idle], P[idle], 0); this.from = mix(P[idle], P[idle], 0); this.q = []; this.t = 0; this.n = null; this.br = Math.random() * 6; this.run = 0; this.ph = 0; this.trail = 0; this.name = ''; }
  // clip: [[pose, seconds, ease, expression], ...]; the last pose holds until the next play
  play(name, clip) { this.name = name; this.q = clip.slice(); this.next(); }
  next() { const c = this.q.shift(); if (!c) { this.n = null; return; } mix(this.cur, this.cur, 0, this.from); for (const k of KEYS) if (typeof this.cur[k] !== 'number') this.from[k] = this.cur[k].slice(); this.n = c; this.t = 0; if (c[3]) this.b.setExpr(c[3]); }
  update(dt, amp = 1) {
    this.br += dt * 2.6;
    if (this.run) { this.ph += dt * this.run; const r = MR.runPose(this.ph, 1, this.trail); mix(this.cur, r, 1 - Math.exp(-14 * dt), this.cur); }
    else if (this.n) { this.t += dt; const [p, d, e] = this.n, tgt = typeof p === 'string' ? P[p] : p, k = d <= 0 ? 1 : clamp(this.t / d); mix(this.from, tgt, (ease[e || 'out'])(k), this.cur); if (k >= 1 && this.q.length) this.next(); }
    MR.applyPose(this.b, this.cur, { br: Math.sin(this.br) * amp });
  }
}
MR.Anim = Anim;
})();
