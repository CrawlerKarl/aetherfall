'use strict';
// LAST STAR. Shared helpers. Every module hangs off LS and none needs the DOM except gl/view/ui/main.
var LS = (typeof globalThis !== 'undefined' ? globalThis : window).LS || {};
(typeof globalThis !== 'undefined' ? globalThis : window).LS = LS;
LS.TAU = Math.PI * 2;
LS.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
LS.lerp = (a, b, t) => a + (b - a) * t;
LS.smooth = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
LS.damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
LS.rng = seed => { // mulberry32
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
};
// Fixed object pool with swap-remove. No garbage during play.
LS.Pool = class {
  constructor(n, make) { this.a = Array.from({ length: n }, make); this.n = 0; }
  add() { return this.n < this.a.length ? this.a[this.n++] : null; }
  kill(i) { const l = --this.n, t = this.a[i]; this.a[i] = this.a[l]; this.a[l] = t; }
  clear() { this.n = 0; }
};
