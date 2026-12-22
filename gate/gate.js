// ============================================================
//  THE FAMILY GATE — a Cloudflare Worker in front of the whole site.
//  One shared password, checked before ANY file is served (wrangler.jsonc
//  sets run_worker_first, so there is no path around this script).
//
//  The password is the Worker secret SITE_PASSWORD, typed into the Cloudflare
//  dashboard. It is never in a repository. With no secret set, nothing is
//  served at all.
//
//  A correct password sets a signed cookie for SESSION_DAYS. The signing key
//  is derived from the password, so changing the password signs everybody out.
//
//  Source: cloud/ in the workshop repo. The dist builder copies it into the
//  release — never edit the released copy.
// ============================================================
const COOKIE = '__Host-family';
const SESSION_DAYS = 180;
const MAX_BODY = 4096;
const enc = new TextEncoder();

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

async function sign(password, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode('family-gate:' + password),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}

// Equal-length digests compared without an early exit.
function sameDigest(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function signedIn(request, password) {
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const [name, value = ''] = part.trim().split('=');
    if (name !== COOKIE) continue;
    const [expires, mac = ''] = value.split('.');
    if (!/^\d{1,12}$/.test(expires) || Number(expires) * 1000 < Date.now()) return false;
    return sameDigest(mac, await sign(password, 'session:' + expires));
  }
  return false;
}

// One household is one IPv4 address or one IPv6 /64.
function caller(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
}

function page(status, message, form = true) {
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#05060f">
<title>Private</title>
<style>
*{box-sizing:border-box;margin:0}
body{min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px;color:#eef3fb;
font:16px/1.5 system-ui,sans-serif;background:radial-gradient(120% 80% at 50% 0,#1a2547,#05060f 70%)}
main{width:100%;max-width:360px}
h1{font-size:24px;line-height:1.25;margin-bottom:20px}
label{display:block;margin-bottom:8px;color:#b9c6da}
input,button{width:100%;height:52px;border-radius:12px;font:inherit}
input{padding:0 16px;color:#fff;background:#0b1022;border:1px solid #4a5a80}
button{margin-top:12px;border:0;font-weight:700;color:#14100a;background:#ffd54f}
input:focus-visible,button:focus-visible{outline:3px solid #80d8ff;outline-offset:2px}
p{margin-top:16px;color:#ffb4a8}
</style></head><body><main>
<h1>This site is private</h1>
${form ? `<form method="post">
<label for="p">Family password</label>
<input id="p" name="password" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required autofocus>
<button>Enter</button>
</form>` : ''}
${message ? `<p role="alert">${message}</p>` : ''}
</main></body></html>`;
  // Never 200: the game's service worker stores every 200 it sees, and must
  // not save this page as the game.
  return new Response(html, { status, headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'same-origin',
  } });
}

async function signIn(request, env, url) {
  const { success } = await env.LOGIN_LIMIT.limit({ key: caller(request) });
  if (!success) return page(429, 'Too many tries. Wait a minute, then try again.');
  if (!(Number(request.headers.get('Content-Length')) <= MAX_BODY)) return page(413, 'That is too long.');
  let given = '';
  try { given = String((await request.formData()).get('password') || '').trim(); } catch (e) { /* not a form */ }
  // Compare digests, so neither length nor content leaks through timing.
  const [a, b] = await Promise.all([sign('compare', given), sign('compare', env.SITE_PASSWORD.trim())]);
  if (!sameDigest(a, b)) return page(401, 'That password is not right.');
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400);
  return new Response(null, { status: 303, headers: {
    Location: url.href, // absolute, so a path like //elsewhere stays on this site
    'Cache-Control': 'no-store',
    'Set-Cookie': `${COOKIE}=${expires}.${await sign(env.SITE_PASSWORD.trim(), 'session:' + expires)}; Path=/; Max-Age=${SESSION_DAYS * 86400}; Secure; HttpOnly; SameSite=Lax`,
  } });
}

export default {
  async fetch(request, env) {
    const password = (env.SITE_PASSWORD || '').trim();
    if (!password) return page(503, 'The password has not been set up yet.', false);
    const url = new URL(request.url);
    if (request.method === 'POST') return signIn(request, env, url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
    if (!(await signedIn(request, password))) return page(401, '');

    // html_handling is "none" (its redirects would break the service worker's
    // navigation fetches), so the folder → index.html step happens here.
    if (url.pathname.endsWith('/')) url.pathname += 'index.html';
    const found = await env.ASSETS.fetch(new Request(url, request));
    const reply = new Response(found.body, found);
    // "private": no shared cache may hold a file that needs the password.
    // Pages and code revalidate every time, so a release lands at once.
    const art = found.ok && /\.(webp|png|jpg|woff2)$/i.test(url.pathname);
    reply.headers.set('Cache-Control', art ? 'private, max-age=3600' : 'private, no-cache');
    reply.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return reply;
  },
};
