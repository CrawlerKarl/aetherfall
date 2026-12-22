'use strict';
// THUNDER PASS: shared helpers. Everything hangs off one namespace, MR.
const MR = window.MR = {};
MR.clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
MR.lerp = (a, b, t) => a + (b - a) * t;
MR.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
MR.ss = (a, b, x) => { x = MR.clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
MR.TAU = Math.PI * 2;
MR.rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
MR.ease = { out: t => 1 - (1 - t) ** 3, in: t => t * t * t, io: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, back: t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; }, lin: t => t, snap: t => 1 - (1 - t) ** 5 };
