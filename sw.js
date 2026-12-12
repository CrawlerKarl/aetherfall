'use strict';
// ============================================================
//  SERVICE WORKER (AFT-015) — installable + offline.
//  One source for both repos. The dist builder (tools/build-aetherfall-dist.js)
//  injects VERSION and the PRECACHE list; the workshop ships them empty/static,
//  so it only caches art as it is fetched (no 36 MB PNG precache).
//   - navigations / .html / .js / manifest : NETWORK-FIRST (revalidated, so a
//     deploy lands immediately when online), cache fallback offline.
//   - art / fonts / icons (png/webp/woff2/…): STALE-WHILE-REVALIDATE.
//   - non-GET, cross-origin, and any request with a `dev` query: untouched.
//  Every URL is resolved against the registration scope (sub-path safe).
// ============================================================
const VERSION = 'af-66b8b8ee51'; // __VERSION__
const PRECACHE = ["index.html","manifest.webmanifest","assets/fonts/orbitron.woff2","js/aetherart.js","js/aetherfall-overrides.generated.js","js/aetherfall-rigs.generated.js","js/aetherfall.js","js/aetherlife.js","js/audio.js","js/config.js","js/data.js","js/dev.js","js/input.js","js/main.js","js/pokeworld.js","js/render.js","js/scenery.js","js/setup.js","js/skin.js","js/state.js","js/update.js","assets/icons/apple-touch-icon-180.png","assets/icons/favicon-32.png","assets/icons/icon-192.png","assets/icons/icon-512.png","assets/icons/icon-maskable-512.png","art/aetherfall-production/sprites/reveal/af-190-the-frost-herald.webp","art/aetherfall-production/sprites/reveal/af-191-the-storm-herald.webp","art/aetherfall-production/sprites/reveal/af-192-the-ember-herald.webp","art/aetherfall-production/sprites/reveal/af-280-zephyrion-warden-of-gales.webp","art/aetherfall-production/sprites/reveal/af-281-verdandi-the-hourseed.webp","art/aetherfall-production/sprites/reveal/af-290-the-storm-vow.webp","art/aetherfall-production/sprites/reveal/af-291-the-ember-vow.webp","art/aetherfall-production/sprites/reveal/af-292-the-tide-vow.webp","art/aetherfall-production/sprites/reveal/af-380-thalassar-the-deep-current.webp","art/aetherfall-production/sprites/reveal/af-381-mirajin-the-wishing-star.webp","art/aetherfall-production/sprites/reveal/af-390-the-tide-colossus.webp","art/aetherfall-production/sprites/reveal/af-391-the-frost-colossus.webp","art/aetherfall-production/sprites/reveal/af-392-the-hull-colossus.webp","art/aetherfall-production/sprites/reveal/af-480-the-clockwork-regent.webp","art/aetherfall-production/sprites/reveal/af-481-nocthern-the-still-hour.webp","art/aetherfall-production/sprites/reveal/af-490-the-anvil-sibyl.webp","art/aetherfall-production/sprites/reveal/af-491-the-piston-sibyl.webp","art/aetherfall-production/sprites/reveal/af-492-the-furnace-sibyl.webp","art/aetherfall-production/sprites/reveal/af-580-voltrex-the-grid-tyrant.webp","art/aetherfall-production/sprites/reveal/af-581-ignivar-the-victory-flame.webp","art/aetherfall-production/sprites/reveal/af-590-the-chrome-paladin.webp","art/aetherfall-production/sprites/reveal/af-591-the-granite-paladin.webp","art/aetherfall-production/sprites/reveal/af-592-the-verdant-paladin.webp","art/aetherfall-production/sprites/reveal/af-680-nyxharrow-the-carrion-angel.webp","art/aetherfall-production/sprites/reveal/af-681-lucerna-the-glass-saint.webp","art/aetherfall-production/sprites/reveal/af-690-the-foundation-serpent.webp","art/aetherfall-production/sprites/reveal/af-780-the-pale-eclipse.webp","art/aetherfall-production/sprites/reveal/af-781-umbrix-the-stolen-shadow.webp","art/aetherfall-production/sprites/reveal/af-790-the-storm-totem.webp","art/aetherfall-production/sprites/reveal/af-791-the-dream-totem.webp","art/aetherfall-production/sprites/reveal/af-792-the-grove-totem.webp","art/aetherfall-production/sprites/reveal/af-880-omega-seraph.webp","art/aetherfall-production/sprites/reveal/af-881-vyrakka-the-feral-law.webp","art/aetherfall-production/sprites/reveal/af-890-the-volt-engine.webp","art/aetherfall-production/sprites/reveal/af-891-the-drake-engine.webp","art/aetherfall-production/sprites/reveal/af-892-the-frost-destrier.webp","art/aetherfall-production/sprites/reveal/af-980-aurelion-prime-the-first-fusion.webp","art/aetherfall-production/sprites/reveal/af-981-marionne-the-hollow-crown.webp","art/aetherfall-production/sprites/reveal/af-990-the-vessel-of-moss.webp","art/aetherfall-production/sprites/reveal/af-991-the-vessel-of-snow.webp","art/aetherfall-production/sprites/reveal/af-992-the-vessel-of-earth.webp","art/aetherfall-production/weapons/final/afw-affinity-dark.webp","art/aetherfall-production/weapons/final/afw-affinity-light.webp","art/aetherfall-production/weapons/final/afw-aqua.webp","art/aetherfall-production/weapons/final/afw-claw.webp","art/aetherfall-production/weapons/final/afw-draco.webp","art/aetherfall-production/weapons/final/afw-fist.webp","art/aetherfall-production/weapons/final/afw-flame.webp","art/aetherfall-production/weapons/final/afw-gale.webp","art/aetherfall-production/weapons/final/afw-gear.webp","art/aetherfall-production/weapons/final/afw-homing-missile.webp","art/aetherfall-production/weapons/final/afw-leaf.webp","art/aetherfall-production/weapons/final/afw-pixel.webp","art/aetherfall-production/weapons/final/afw-psy.webp","art/aetherfall-production/weapons/final/afw-quake.webp","art/aetherfall-production/weapons/final/afw-shard.webp","art/aetherfall-production/weapons/final/afw-star.webp","art/aetherfall-production/weapons/final/afw-sting.webp","art/aetherfall-production/weapons/final/afw-training-drone.webp","art/aetherfall-production/weapons/final/afw-venom.webp","art/aetherfall-production/weapons/final/afw-volt.webp","art/aetherfall-production/weapons/final/afw-wisp.webp"]; // __PRECACHE__
const SHELL_CACHE = 'wb-shell-' + VERSION;
const ART_CACHE = 'wb-art-v1';
const SHELL_FILES = ['./', 'index.html', 'manifest.webmanifest', 'assets/fonts/orbitron.woff2',
  'assets/icons/icon-192.png', 'assets/icons/apple-touch-icon-180.png', 'assets/icons/favicon-32.png'];
const scoped = p => new URL(p, self.registration.scope).href;

self.addEventListener('install', e => {
  self.skipWaiting();
  // the shell (index + every module) is what makes offline boot possible; the
  // precache list (dist only) is the JS + remaining static files. Best-effort:
  // a failed fetch must never fail the install.
  e.waitUntil(caches.open(SHELL_CACHE).then(async c => {
    const files = SHELL_FILES.concat(PRECACHE.filter(p => !/\.webp$/.test(p)));
    await Promise.all(files.map(p => fetch(scoped(p), { cache: 'no-cache' })
      .then(r => { if (r.ok) return c.put(scoped(p), r); }).catch(() => {})));
  }));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('wb-') && k !== SHELL_CACHE && k !== ART_CACHE) await caches.delete(k);
    }
    await self.clients.claim();
  })());
  warmArt(); // background, deliberately NOT awaited
});

let warming = false, warmed = false;
async function warmArt() {
  if (warmed || warming) return; // one full sweep per worker lifetime is enough
  const art = PRECACHE.filter(p => /\.webp$/.test(p));
  if (!art.length) { warmed = true; return; }
  warming = true;
  try {
    const cache = await caches.open(ART_CACHE);
    for (let i = 0; i < art.length; i += 6) {
      await Promise.all(art.slice(i, i + 6).map(async p => {
        const u = scoped(p);
        try { if (await cache.match(u)) return; const r = await fetch(u); if (r.ok) await cache.put(u, r); } catch (err) {}
      }));
    }
    warmed = true;
  } catch (err) {}
  warming = false;
}

function isArt(url) { return /\.(png|webp|woff2|ico|svg|jpg)$/i.test(url.pathname); }

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('dev')) return;
  if (isArt(url)) { e.respondWith(staleWhileRevalidate(req, url)); warmArt(); return; }
  e.respondWith(networkFirst(req, url));
});

async function networkFirst(req, url) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const r = await fetch(req.mode === 'navigate' ? url.href : req, { cache: 'no-cache' });
    // key by path only (the game takes ?skin= etc.), and only store real hits
    if (r.ok) cache.put(url.origin + url.pathname, r.clone()).catch(() => {});
    return r;
  } catch (err) {
    const hit = await cache.match(url.origin + url.pathname, { ignoreSearch: true })
      || (req.mode === 'navigate' && (await cache.match(scoped('index.html'), { ignoreSearch: true })
          || await cache.match(scoped('./'), { ignoreSearch: true })));
    if (hit) return hit;
    throw err;
  }
}

async function staleWhileRevalidate(req, url) {
  const cache = await caches.open(ART_CACHE);
  const key = url.origin + url.pathname;
  const hit = await cache.match(key) || await caches.match(key);
  const net = fetch(req).then(r => { if (r.ok) cache.put(key, r.clone()).catch(() => {}); return r; });
  if (hit) { net.catch(() => {}); return hit; }
  return net;
}
