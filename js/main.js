'use strict';
// ============================================================
//  MAIN LOOP
// ============================================================
let lastT = performance.now();
let booted = false;
// 60 FPS ON HIGH-REFRESH SCREENS (owner, 2026-12-12: "way too much lag… not
// playing smoothly on my Pixel 9 XL"). That phone refreshes at 120 Hz, so
// requestAnimationFrame asks for a frame every 8.3 ms; a frame that takes
// 10–14 ms then lands on alternating 8 / 17 ms beats — uneven pacing that
// reads as stutter — and the effects ladder (tuned around 60 FPS) never sees
// a "slow" cadence, so it never steps in. The display interval is measured
// over the first frames; on a screen faster than ~83 Hz the game renders
// every other callback (above 100 Hz): an even 60 FPS, half the work, and a cadence the
// ladder understands. `?fps120` opts back out. The sim already steps by
// real elapsed time (rdt), so gameplay speed is unchanged.
const PACE = { samples: [], high: false, decided: false, iv: 16.7,
  off: (() => { try { return new URLSearchParams(location.search).has('fps120'); } catch (e) { return false; } })() };
let rafPrev = 0;
function paceSkip(now) {
  if (PACE.off) return false;
  if (!PACE.decided) {
    if (rafPrev) { const d = now - rafPrev; if (d > 2 && d < 40) PACE.samples.push(d); }
    rafPrev = now;
    if (PACE.samples.length >= 40) {
      const s = PACE.samples.slice().sort((a, b) => a - b);
      // the display BEAT is the shortest steady interval (a busy boot frame
      // spans two beats, so the median would hide a 120 Hz screen)
      PACE.iv = s[Math.floor(s.length * 0.15)]; PACE.high = PACE.iv < 10; PACE.decided = true; PACE.samples.length = 0;
    }
    return false;
  }
  // render on every SECOND display beat: skip while less than 1.5 beats
  // have passed (120 Hz → 60 FPS, 144 Hz → 72 FPS; 90 Hz and below untouched)
  return PACE.high && now - lastT < PACE.iv * 1.5;
}
function frame(now) {
  if (paceSkip(now)) { requestAnimationFrame(frame); return; }
  const cadenceMs = now - lastT;
  const rdt = Math.min(0.033, cadenceMs / 1000);
  lastT = now;
  // ---- BOOTSTRAP: never simulate or render until the viewport is real and
  // the vignette/starfield exist. A 0×0 load, a mid-parse resize event, or a
  // rotate can all leave them unset — keep retrying instead of crashing.
  if (!W || !H || !vignette) {
    resize();
    if (W && H && vignette && !booted) { booted = true; G.paddle.x = W / 2; }
    requestAnimationFrame(frame);
    return;
  }
  if (!booted) { booted = true; G.paddle.x = G.paddle.x || W / 2; }
  if (G.freeze > 0) { // hit-stop: render but don't simulate
    G.freeze -= rdt;
    const tR = performance.now();
    render();
    AETHER_ART_STREAM.markFirstPaint();
    // Phase transitions are some of the densest boss frames. Profiling only
    // normal simulation frames hid their GPU pressure from AUTO effects.
    PERF.push(0, performance.now() - tR, cadenceMs);
    requestAnimationFrame(frame);
    return;
  }
  const tU = performance.now();
  update(rdt);
  const tR = performance.now();
  render();
  AETHER_ART_STREAM.markFirstPaint();
  PERF.push(tR - tU, performance.now() - tR, cadenceMs); // work + real FPS
  requestAnimationFrame(frame);
}
resize(); // every module is parsed by now — the real init
requestAnimationFrame(frame);

// AFT-015: installable + offline. The worker NEVER registers under the gate,
// dev launches, the test/gallery pages, automation, or localhost — unless the
// URL carries `sw` (the manual-testing escape hatch). Relative path: the game
// is served from a GitHub Pages sub-path.
(function registerServiceWorker() {
  try {
    if (typeof navigator === 'undefined' || typeof location === 'undefined' || !('serviceWorker' in navigator)) return;
    const q = new URLSearchParams(location.search);
    const forced = q.has('sw');
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    if (q.has('dev') || /(^|\/)(test|gallery)\.html$/.test(location.pathname)) return;
    if (!forced && (window.__SUITE || navigator.webdriver)) return;
    if (local && !forced) return;
    const go = () => navigator.serviceWorker.register('sw.js').catch(() => {});
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
  } catch (e) { /* the worker is an enhancement, never a dependency */ }
})();
