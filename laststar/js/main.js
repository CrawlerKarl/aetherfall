'use strict';
// LAST STAR: loading, controls, the loop, and the ladder that keeps it smooth.
(() => {
const S = LS.S, G = LS.G, V = LS.V, U = LS.ui, I = LS.input, { clamp, damp } = LS, qs = new URLSearchParams(location.search), $ = s => document.querySelector(s);
const cv = $('#c');
// ---------------------------------------------------------------- loading
const get = async n => { const d = LS.DATA && LS.DATA[n]; let b; if (d) { const s = atob(d), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); b = new Blob([u], { type: 'image/webp' }); } else { const r = await fetch('assets/' + n + '.webp'); if (!r.ok) throw new Error(n); b = await r.blob(); } return createImageBitmap(b); };
const cache = new Map(), pic = n => { if (!cache.has(n)) cache.set(n, get(n).catch(e => { cache.delete(n); throw e; })); return cache.get(n); };
const wide = () => innerWidth > innerHeight, names = r => ['realm' + (r + 1), (wide() ? 'wide' : 'plate') + (r + 1)];
let on = -1, onW = null, staged = null;
async function put(r) { const [a, b] = await Promise.all(names(r).map(pic)); if (on === r && onW === wide()) return; G.texture('sheet', a); LS.sheetReady(r, a); G.texture('plate', b, false); on = r; onW = wide(); }
LS.want = r => put(r).catch(fail);
LS.preload = r => { if (r < 9) names(r).forEach(n => pic(n).catch(() => {})); for (const k of cache.keys()) { const m = /^(realm|plate|wide)(\d)/.exec(k); if (m && Math.abs(m[2] - 1 - r) > 1 && +m[2] - 1 !== on) { const p = cache.get(k); cache.delete(k); p.then(x => x.close && x.close(), () => {}); } } };
LS.stage = r => { staged = r; }; // swapped in while the warp tunnel hides it
LS.begin = o => { const r = o.save ? o.save.realm : o.realm || 0; I.moved = false; I.down = !I.touch; LS.paused = false; LS.loading = true; put(r).then(() => { LS.loading = false; S.start(o); bot = null; }).catch(fail); };
const fail = e => { note(e); $('#boot').style.opacity = 0; };
let ships; LS.shipIcon = i => { if (!ships) return ''; const c = document.createElement('canvas'); c.width = c.height = 120; const q = c.getContext('2d'); q.drawImage(ships, i * 320, 640, 320, 320, 0, 0, 120, 120); const u = c.toDataURL(); (LS.shipIcon.c = LS.shipIcon.c || {})[i] = u; return u; };
{ const f = LS.shipIcon; LS.shipIcon = i => (f.c && f.c[i]) || (f.c = f.c || {}, f.c[i] = f(i)); }

// ---------------------------------------------------------------- size and quality
let probe;
function size() {
  const w = innerWidth, h = innerHeight; if (!w || !h) return; G.dpr = Math.min(3, devicePixelRatio || 1); const old = S.H; S.H = Math.round(clamp(412 * h / w, 720, 930)); if (w > h) S.H = 890; G.H = S.H;
  if (!probe) { probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)'; document.body.append(probe); }
  const cs = getComputedStyle(probe); G.cssW = w; G.cssH = h; G.setQuality(G.q); let st = parseFloat(cs.paddingTop) || 0; // some Android browsers report the notch while their own bar already covers it
  { const tall = Math.max(screen.height, screen.width), low = Math.min(screen.height, screen.width); if (st && (h >= w ? tall : low) - h >= st + 20) st = 0; } V.safeT = S.top = st / G.px; document.documentElement.style.setProperty('--st', st + 'px'); V.safeB = parseFloat(cs.paddingBottom) / G.px || 0;
  if (S.mode === 'menu') { S.ship.x = 206; S.ship.y = S.H * 0.6; } else if (old !== S.H) { S.ship.y = I.y = clamp(S.ship.y, S.H * 0.42, S.H - 34); }
  if (on >= 0 && onW !== wide()) put(on).catch(fail);
}
let slow = 0, fast = 0, avg = 16, lockQ = qs.has('q'); // step down quickly, never climb back during a run
function ladder(ms) { avg = damp(avg, ms, 2, ms / 1000); if (lockQ || LS.shot || document.hidden) return; if (S.mode === 'play' && ms < 120) { if (ms > 20.5) slow += ms; else slow = Math.max(0, slow - ms * 0.6); if (slow > 900 && G.q < 3) { slow = 0; G.setQuality(G.q + 1); U.D.q = G.q; U.save(); } } }

// ---------------------------------------------------------------- hands
// The ship flies to just above the finger, so the thumb never hides it. A tap sends it there; a hold steers it.
let id = null, t0 = 0, x0 = 0, y0 = 0, tap = false; const ABOVE = 72;
const aim = e => { I.x = clamp(fx(e), 22, 390); I.y = clamp(fy(e) - Math.min(ABOVE / G.px, 120), S.H * 0.42, S.H - 34); I.moved = true; };
const fx = e => G.view[0] + e.clientX / G.px, fy = e => G.view[1] + e.clientY / G.px;
const onNova = e => { const n = LS.novaBtn; return n && S.nova >= 1 && Math.hypot(fx(e) - n.x, fy(e) - n.y) < n.r + 16; };
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); LS.audio.wake(); if (S.mode !== 'play') return; I.touch = e.pointerType !== 'mouse';
  if (!I.touch) { I.down = true; I.moved = true; if (S.nova >= 1) S.fireNova(); return; }
  if (onNova(e) || id !== null) { S.fireNova(); return; }
  id = e.pointerId; t0 = e.timeStamp; x0 = e.clientX; y0 = e.clientY; tap = true; I.down = true; I.fly = true; I.wait = 0; aim(e); try { cv.setPointerCapture(id); } catch (x) { /* gone already */ }
}, { passive: false });
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { if (S.mode === 'play' && U.screen === 'play') { I.touch = false; I.down = true; I.moved = true; I.x = clamp(fx(e), 22, 390); I.y = clamp(fy(e), S.H * 0.42, S.H - 34); } return; }
  if (e.pointerId !== id) return; if (Math.hypot(e.clientX - x0, e.clientY - y0) > 14) tap = false; aim(e);
});
const lift = e => { if (e.pointerId === id) { id = null; I.down = false; I.wait = tap && e.timeStamp - t0 < 280 ? 2.2 : 0; } }; // after a tap the game plays on for a moment; after a hold, letting go is the breather
 addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('contextmenu', e => e.preventDefault());
const keys = new Set(); addEventListener('keydown', e => { const k = e.key.toLowerCase(); LS.audio.wake(); if (k === 'escape' || k === 'p') { LS.paused ? U.resume() : U.pause(); return; } if (U.screen === 'cards') { if ('123'.includes(k)) U.take(+k - 1); return; } if (S.mode !== 'play') return; if (k === ' ') { e.preventDefault(); S.fireNova(); } keys.add(k); if (/^(arrow|[wasd]$)/.test(k)) { I.touch = false; I.down = I.moved = true; e.preventDefault(); } }); addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
function keyMove(dt) { const x = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0), y = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0); if (x || y) { I.x = clamp(I.x + x * 620 * dt, 22, 390); I.y = clamp(I.y + y * 760 * dt, S.H * 0.42, S.H - 34); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); id = null; I.down = false; U.pause(); LS.audio.hush(true); } else if (!LS.paused) LS.audio.hush(false); });
addEventListener('blur', () => keys.clear()); addEventListener('resize', size);

// ---------------------------------------------------------------- title scene: the star keeps itself aloft over your ship
const M = { y: 0, v: 0, t: 0, x: 0 }, dy = { ph: 0, gain: 1, dx: 0, dy: 0, wind: 0, sx: 1, sy: 1, rot: 0 };
LS.menuDraw = dt => {
  const s = S.ship, el = LS.EL[LS.VESSELS[U.D.ves].el], c = LS.HEAT[1], H = S.H, f = G.fx; s.x = 206; s.y = H * (H > 860 ? 0.575 : 0.515); M.t += dt; V.shipFl = damp(V.shipFl || 0, 0, 7, dt); M.v += 620 * dt; M.y += M.v * dt; const base = s.y - 46;
  if (!M.y || M.y > base) { M.y = base; M.v = -430; V.menuHit = 1; G.vel(206, base, 80, 0, -500, 260); G.dye(206, base, 60, c, 0.9); for (let i = 0; i < 22; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 120 + Math.random() * 380; G.p(206, base, Math.cos(a) * v, Math.sin(a) * v, 0.6, 3, c, 2, 2.4); } }
  V.menuHit = damp(V.menuHit || 0, 0, 5, dt); const x = 206 + Math.sin(M.t * 0.7) * 3, y = M.y; G.dye(x, y, 24, c, dt * 3); G.vel(x, y, 36, 0, M.v * 0.4, 10); if (Math.random() < dt * 30) G.p(x, y, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.9, 2.6, c, 1.6, 1, 0, 0);
  const L = G.lights, C = G.lightCol; L[0] = x; L[1] = y; L[2] = 170; L[3] = 1.7; C[0] = c[0]; C[1] = c[1] * c[1]; C[2] = c[2] * c[2]; LS.mood.sx = x; LS.mood.sy = y; LS.mood.rays = 1.1;
  [[1, 62, H > 860 ? 0.40 : 0.44, 78, 1], [2, 356, 0.45, 104, -1], [3, 336, 0.31, 70, -1], [5, 84, 0.52, 72, 1], [9, 58, H > 860 ? 0.27 : 0.335, H > 860 ? 120 : 92, 1]].forEach(([cell, X, Y, z, fc], i) => { dy.ph = M.t * 0.9 + i * 1.7; const w = Math.sin(M.t * 0.6 + i * 2) * 9; if (on >= 0) LS.drawCreature(on, cell, X + w, H * Y + Math.sin(M.t * 0.9 + i) * 7, z, fc, dy, G.pack(1, 1, 1, 0), G.pack(0, 1, 0, 0)); }); G.flushSprites('sheet', LS.mood);
  f(1, 206, base + 8, 20 + (1 - V.menuHit) * 90, 14 + (1 - V.menuHit) * 60, 0, c, V.menuHit, 1, 0.1);
  for (const o of [-20, 0, 20]) { f(16, 206 + o, s.y + 62, 11, 34 + 5 * Math.sin(M.t * 20 + o), Math.PI, el, 1, 1, 0, o); } f(0, 206, s.y, 110, 110, 0, el, 0.22, 1); G.flushFx();
  const i = LS.VESSELS[U.D.ves].col, by = s.y + V.menuHit * 5; G.quad(1, 206, by, 78, 78, i / 6 + 0.001, 0.669, i / 6 + 1 / 6 - 0.001, 0.998, G.pack(1, 1, 1, 0), G.pack(V.shipFl, 1, 0, 1 / 3), 0, 0); G.flushSprites('sheet', LS.mood);
  f(0, x, y, 90, 90, 0, c, 0.5, 1); f(5, x, y, 58, 58, 0, c, 1, 1, 1, 1);
};

// ---------------------------------------------------------------- the loop
let last = 0, bot = null, errs = 0, beat = 16.7, nb = 0, skip = false, seen = 0; const beats = []; let fpsEl = null, frames = 0, ft = 0, work = 0; LS.setBot = b => { bot = b; S.auto = b ? 1 : 0; };
const note = e => { errs++; try { localStorage.setItem('laststar.err', String(e && e.stack || e).slice(0, 600)); } catch (x) { /* fine */ } if (errs < 4) console.error(e); };
function tick(dt) {
  keyMove(dt); let g = 0; if (bot && !LS.paused && S.mode === 'play' && !S.cards) bot(dt);
  if (S.mode === 'play' && !LS.paused && !LS.loading) g = S.update(dt); else if (S.mode === 'menu') g = dt;
  if (staged !== null && S.phase === 'warp' && S.pt > 1.1) { const r = staged; staged = null; put(r).catch(fail); }
  if (bot && S.cards && U.screen === 'cards') { U.fast = true; U.take(LS.botPick(S.cards)); }
  LS.tutor.dt = dt; U.frame(); LS.audio.frame(dt); if (G.ok) LS.render(LS.paused ? dt * 0.0001 : dt, LS.paused ? 0 : g);
}
LS.tick = tick;
function frame(now) {
  requestAnimationFrame(frame); if (LS.shot) return;
  if (nb < 40) { if (last && seen) beats.push(now - seen); nb++; if (nb === 40) { beats.sort((a, b) => a - b); beat = beats[6] || 16.7; } } seen = now;
  if (beat < 10.2) { skip = !skip; if (skip) return; } // an even sixty on fast screens
  const ms = now - last; last = now; if (ms > 400 || !ms) return; const t0 = performance.now();
  try { tick(Math.min(ms, 50) / 1000); } catch (e) { note(e); }
  work = damp(work, performance.now() - t0, 3, 0.016); ladder(ms); frames++; ft += ms;
  if (fpsEl && ft > 500) { fpsEl.textContent = `${(1000 * frames / ft).toFixed(0)} fps  ${work.toFixed(1)} ms\nq${G.q}  ${cv.width}x${cv.height}  ${beat.toFixed(1)}`; frames = 0; ft = 0; }
}
async function boot() {
  LS.shot = qs.has('shot'); if (qs.has('fps')) { fpsEl = document.createElement('div'); fpsEl.id = 'fps'; $('#ui').append(fpsEl); }
  if (!G.init(cv)) { $('#boot').innerHTML = '<p style="padding:30px;text-align:center">This game needs WebGL 2, which this browser has switched off.</p>'; return; }
  G.q = qs.has('q') ? +qs.get('q') : Math.max(0, U.D.q - 1); const one = document.createElement('canvas'); one.width = one.height = 1; G.texture('blank', one, false);
  await Promise.all(['700 40px Philosopher', '600 16px Figtree', '800 16px Figtree'].map(f => document.fonts.load(f).catch(() => {}))); await LS.bakeGlyphs(); size(); ships = await pic('ships'); G.texture('ships', ships); U.apply(); await put(U.D.ck ? U.D.ck.realm : 0);
  U.title(); $('#boot').style.opacity = 0; requestAnimationFrame(frame);
  if (qs.has('realm') || qs.has('auto')) { U.show('play'); LS.begin({ realm: +qs.get('realm') || 0, seed: +qs.get('seed') || 0, vessel: +qs.get('v') || 0, boss: qs.has('boss'), wave: +qs.get('wave') || 0, level: +qs.get('level') || 0, pw: Object.fromEntries((qs.get('pw') || '').split(',').filter(Boolean).map(k => k.split(':')).map(([k, v]) => [k, +v || 1])), wn: (qs.get('wn') || '').split(',').filter(Boolean) }); S.god = qs.has('god'); if (qs.has('auto')) setTimeout(() => LS.setBot(LS.bot(0.8)), 400); }
  LS.ready = true;
}
boot().catch(fail);
})();
