'use strict';
// LAST STAR screens: title, cards, pause, endings. Plain DOM over the canvas, few words, one tap each.
(() => {
const S = LS.S, $ = (s, r = document) => r.querySelector(s), hex = LS.hex, EL = LS.EL;
const root = $('#ui'), KEY = 'laststar.v1';
const D = { best: 0, rally: 0, relit: 0, seen: [], ves: 0, ck: null, runs: 0, music: true, sound: true, calm: false, wins: 0, q: -1, tut: false };
let mem = null; try { mem = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* storage may be shut: play on without it */ }
if (mem && typeof mem === 'object') for (const k in D) if (typeof mem[k] === typeof D[k] || k === 'ck') D[k] = mem[k];
if (!Array.isArray(D.seen)) D.seen = []; if (!(LS.VESSELS[D.ves] && D.relit >= LS.VESSELS[D.ves].need)) D.ves = 0;
const okCk = c => c && c.v === 1 && c.realm >= 0 && c.realm < 9 && LS.VESSELS[c.vessel] && c.pw && Object.keys(c.pw).every(k => LS.POWERS[k] || LS.FUSIONS[k]) && c.wn; if (!okCk(D.ck)) D.ck = null;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* same */ } };
const U = LS.ui = { D, save, screen: '' };
const num = n => Math.round(n).toLocaleString('en-US');
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = { pause: svg('<path d="M8 5v14M16 5v14" stroke-width="3.4"/>'), gear: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.4"/><circle cx="8" cy="17" r="2.4"/>'), book: svg('<path d="M12 3l2.4 6.3L21 12l-6.6 2.7L12 21l-2.4-6.3L3 12l6.6-2.7z"/>') };
const info = c => c.type === 'wonder' ? { ...LS.WONDERS[c.key], el: 'sky' } : LS.FUSIONS[c.key] || LS.POWERS[c.key] || { heal: { name: 'Mend', el: 'grove', say: 'Two hearts back' }, heart: { name: 'Great Heart', el: 'ember', say: 'One more heart, for good' }, shine: { name: 'Shine', el: 'sky', say: 'Everything you do hits harder' } }[c.key];
root.innerHTML = `
<section class="scr" id="title" hidden><div id="best"></div><h1>LAST<br>STAR</h1><p class="sub">Keep it alive. Relight the realms.</p><div class="grow"></div>
 <div id="vname"></div><div id="vsay"></div><div id="ves"></div><button class="play" id="go">Play</button><div class="foot"><button class="key" id="fresh">New run</button><button class="ic" id="bk" aria-label="Fusions">${IC.book}</button><button class="ic" id="op" aria-label="Settings">${IC.gear}</button><button class="key" id="ot">Other games</button></div></section>
<section class="scr" id="hud" hidden><button id="pause" aria-label="Pause">${IC.pause}</button><div id="ghost" hidden></div><div id="fell"><span></span><b><s></s><em></em></b></div><div id="tut" hidden><b></b><span></span><i></i></div><button class="key" id="skip" hidden>Skip</button></section>
<div class="scr" id="nm" style="pointer-events:none"><div id="name"><h2></h2><p></p></div></div>
<section class="scr" id="cards" hidden></section>
<section class="scr sheet" id="sheet" hidden></section>`;
const T = $('#title'), H = $('#hud'), C = $('#cards'), Q = $('#sheet'), N = $('#name');
const tap = (el, f) => el.addEventListener('click', e => { e.stopPropagation(); LS.audio.wake(); f(e); });
U.show = s => { U.screen = s; T.hidden = s !== 'title'; H.hidden = s !== 'play'; C.hidden = s !== 'cards'; Q.hidden = s !== 'sheet'; };

// ---------------------------------------------------------------- title
function vessels() {
  const box = $('#ves'); box.innerHTML = '';
  LS.VESSELS.forEach((v, i) => { const b = document.createElement('button'), open = D.relit >= v.need; b.className = (i === D.ves ? 'on ' : '') + (open ? '' : 'lock'); b.style.setProperty('--c', hex(EL[v.el])); if (LS.shipIcon) b.style.setProperty('--im', `url(${LS.shipIcon(i)})`); b.setAttribute('aria-label', v.name); tap(b, () => { if (!open) { LS.audio.sfx('deny'); $('#vname').textContent = v.name; $('#vsay').textContent = `Relight ${v.need} realms to fly it`; return; } D.ves = i; save(); LS.audio.sfx('tap'); LS.V.shipFl = 0.8; vessels(); }); box.append(b); });
  const v = LS.VESSELS[D.ves], p = LS.POWERS[v.power]; $('#vname').textContent = v.name; $('#vsay').textContent = p.say[0]; $('#vname').style.color = hex(EL[v.el]);
}
U.title = () => { S.mode = 'menu'; S.vessel = D.ves; S.ship.inv = 0; vessels(); $('#best').textContent = D.best ? `Best ${num(D.best)}` : ''; const c = D.ck; $('#go').textContent = c ? 'Continue' : 'Play'; $('#fresh').hidden = !c; $('#ves').style.display = ''; LS.want(c ? c.realm : 0); U.show('title'); LS.audio.scene('title', 0); };
const begin = o => { if (!D.tut) { U.teach(o); return; } LS.audio.sfx('go'); D.runs++; save(); U.show('play'); LS.begin(o); };
// the first Play of all is a short lesson; the run you asked for starts when it ends
U.teach = o => { LS.audio.sfx('go'); U.show('play'); LS.tutor.open(() => { D.tut = true; save(); begin(o); }); LS.begin({ vessel: D.ves, tut: 1 }); };
tap($('#skip'), () => LS.tutor.done());
tap($('#go'), () => begin(D.ck ? { save: D.ck } : { vessel: D.ves, first: D.runs === 0 }));
tap($('#fresh'), () => { D.ck = null; begin({ vessel: D.ves }); });
tap($('#op'), () => { LS.audio.sfx('tap'); options('title'); }); tap($('#bk'), () => { LS.audio.sfx('tap'); book('title'); });
tap($('#pause'), () => U.pause()); if (LS.DATA) $('#ot').remove(); else tap($('#ot'), () => { location.href = '../index.html?skins'; });

// ---------------------------------------------------------------- big quiet words over the sky
U.name = (h, p, c, d = 2.6) => { N.className = ''; N.querySelector('h2').textContent = h; N.querySelector('p').textContent = p || ''; N.style.setProperty('--acc', hex(c)); N.style.setProperty('--d', d + 's'); void N.offsetWidth; N.className = 'go'; };

// ---------------------------------------------------------------- cards: one tap takes one
let dealtAt = 0, taken = false;
const mate = k => { // the partner that would fuse with it, if you carry one
  const o = S.pairOf(k).filter(([m]) => S.pw[m]).sort((a, b) => S.pw[b[0]] - S.pw[a[0]])[0]; return o; };
function dealt() {
  const w = S.cardKind === 'wonder'; taken = false; dealtAt = performance.now(); C.className = 'scr'; C.innerHTML = `<div class="hd">${w ? 'Choose a wonder' : S.cards.some(c => c.type === 'fusion') ? 'Fusion ready' : 'Level ' + S.level}</div>`;
  S.cards.forEach((c, i) => {
    const d = info(c), b = document.createElement('button'), f = c.type === 'fusion', say = Array.isArray(d.say) ? d.say[c.rank - 1] : d.say; b.className = 'card' + (f ? ' fus' : '') + (c.type === 'power' && c.rank === 1 ? ' new' : ''); b.style.cssText = `--c:${hex(EL[d.el])};--i:${i}`;
    let ex = ''; if (f) ex = `<div class="of">${LS.FUSIONS[c.key].of.map(k => `<em style="--m:${hex(EL[LS.POWERS[k].el])}">${LS.icon(k)}</em>`).join('+')}<span style="margin:0 0 0 4px;color:inherit;font-size:15px">become one</span></div>`;
    else if (c.type === 'power' || c.type === 'fusion+') { const m = c.type === 'power' && mate(c.key); ex = `<div class="pips">${[1, 2, 3].map(r => `<i class="${r < c.rank ? 'f' : r === c.rank ? 'n' : ''}"></i>`).join('')}${m ? `<div class="mate">fuses with<em style="--m:${hex(EL[LS.POWERS[m[0]].el])}">${LS.icon(m[0])}</em></div>` : ''}</div>`; }
    b.innerHTML = `<div class="im">${LS.icon(c.key)}</div><div><b>${d.name}</b><span>${say}</span>${ex}</div>`;
    b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); LS.audio.wake(); U.take(i); }); b.addEventListener('click', () => U.take(i)); C.append(b);
  });
  const own = Object.keys(S.pw); if (!w && own.length) { const o = document.createElement('div'); o.className = 'own'; o.innerHTML = own.map(k => `<i style="--c:${hex(EL[(LS.FUSIONS[k] || LS.POWERS[k]).el])}">${LS.icon(k)}</i>`).join(''); C.append(o); }
  U.show('cards');
}
U.take = i => {
  if (taken || !S.cards || !S.cards[i] || performance.now() - dealtAt < 330 && !U.fast) return; taken = true; const c = S.cards[i], d = info(c); LS.lastC = EL[d.el]; C.classList.add('done'); const cs = C.querySelectorAll('.card'); cs[i].classList.add('pick'); LS.audio.sfx(c.type === 'fusion' ? 'fuse' : 'take');
  if (c.type === 'fusion' && !D.seen.includes(c.key)) { D.seen.push(c.key); save(); }
  setTimeout(() => { S.choose(i); U.show('play'); if (c.type === 'fusion') U.name(d.name, '', EL[d.el], 1.9); }, U.fast ? 0 : 190);
};
// ---------------------------------------------------------------- sheets
const sheet = h => { Q.innerHTML = h; U.show('sheet'); };
let held = '';
U.pause = () => { if (S.mode !== 'play' || U.screen === 'sheet' || U.screen === 'cards') return; LS.paused = true; LS.audio.hush(true); LS.audio.sfx('tap'); sheet(`<h2>Paused</h2><button class="play" id="r">Resume</button><div class="row"><button class="key" id="o">Settings</button><button class="key" id="b">Fusions</button></div><button class="key" id="x" style="width:min(100%,340px)">Leave to title</button>`); tap($('#r'), U.resume); tap($('#o'), () => options('pause')); tap($('#b'), () => book('pause')); tap($('#x'), () => { LS.paused = false; LS.audio.hush(false); bank(); U.title(); }); };
U.resume = () => { LS.paused = false; S.ramp = 0; LS.audio.hush(false); U.show('play'); };
const back = f => { if (f === 'pause') { U.show('play'); U.pause(); } else U.show('title'); };
function options(from) {
  held = from; const row = (k, n) => `<label class="opt"><span>${n}</span><button class="sw ${D[k] ? 'on' : ''}" data-k="${k}" role="switch" aria-checked="${D[k]}" aria-label="${n}"></button></label>`;
  sheet(`<h2>Settings</h2>${row('music', 'Music')}${row('sound', 'Sound')}${row('calm', 'Softer flashes and shake')}${from === 'title' ? '<button class="key" id="how" style="width:min(100%,340px);margin-top:8px">How to play</button>' : ''}<button class="play" id="k" style="margin-top:14px">Done</button>`);
  Q.querySelectorAll('.sw').forEach(b => tap(b, () => { const k = b.dataset.k; D[k] = !D[k]; b.classList.toggle('on', D[k]); b.setAttribute('aria-checked', D[k]); save(); U.apply(); LS.audio.sfx('tap'); })); tap($('#k'), () => back(from)); if ($('#how')) tap($('#how'), () => U.teach(D.ck ? { save: D.ck } : { vessel: D.ves }));
}
U.apply = () => { LS.V.reduce = D.calm; LS.audio.set(D.music, D.sound); };
function book(from) { // twelve powers in a ring; between each pair, what they become
  const ks = Object.keys(LS.POWERS); const order = ['ember', 'gravity', 'meteor', 'twin', 'blades', 'split']; const ring2 = ['chain', 'lance', 'frost', 'aegis', 'seeds', 'wisps']; let set = 0;
  const draw = () => { const o = set ? ring2 : order; sheet(`<h2>Fusions</h2><div id="ring"></div><p style="margin-top:-2px">Two neighbours at rank two become one.</p><div class="row"><button class="key" id="n">Other ring</button><button class="key" id="k">Done</button></div>`); const R = $('#ring'), mid = document.createElement('div'); mid.className = 'mid'; R.append(mid); const say = (n, t) => { mid.innerHTML = `<b>${n}</b>${t}`; }; say(`${D.seen.length} of 12`, 'fusions found');
    o.forEach((k, i) => { const a = -Math.PI / 2 + i / 6 * Math.PI * 2, p = LS.POWERS[k], nx = o[(i + 1) % 6], f = Object.keys(LS.FUSIONS).find(q => LS.FUSIONS[q].of.includes(k) && LS.FUSIONS[q].of.includes(nx)); const put = (key, ang, r, d, cls, t) => { const b = document.createElement('button'); b.className = cls; b.style.cssText = `--c:${hex(EL[d.el])};left:${50 + Math.cos(ang) * r}%;top:${50 + Math.sin(ang) * r}%`; b.innerHTML = LS.icon(key); b.setAttribute('aria-label', d.name); tap(b, () => { R.querySelectorAll('.sel').forEach(q => q.classList.remove('sel')); b.classList.add('sel'); LS.audio.sfx('tap'); say(...t); }); R.append(b); }; put(k, a, 36, p, '', [p.name, p.say[0]]); if (f) { const F = LS.FUSIONS[f], has = D.seen.includes(f); put(f, a + Math.PI / 6, 42, F, 'f' + (has ? '' : ' no'), has ? [F.name, F.say[0]] : ['Unknown', `${p.name} and ${LS.POWERS[nx].name}`]); } });
    tap($('#k'), () => back(from)); tap($('#n'), () => { set ^= 1; LS.audio.sfx('tap'); draw(); }); }; draw(); void ks;
}
const bank = () => { if (S.tut) return; D.best = Math.max(D.best, S.score); D.rally = Math.max(D.rally, S.best); save(); };
function over() {
  const nb = S.score > D.best && D.best > 0; bank(); const L = LS.REALMS[S.realm];
  sheet(`<h2>The star went dark</h2><p>${L.name}</p><div class="big">${num(S.score)}</div>${nb ? '<p style="color:var(--gold);font-weight:800">Your best yet</p>' : ''}<div class="stats"><div><b>${S.best}</b>best rally</div><div><b>${S.kills}</b>freed</div><div><b>${S.fused}</b>fusions</div></div><button class="play" id="r">Rise again</button><button class="key" id="x" style="width:min(100%,340px)">Title</button>`);
  tap($('#r'), () => { U.show('play'); LS.audio.sfx('go'); S.retry(); D.ck = S.saved; save(); }); tap($('#x'), () => U.title());
}
function win() {
  D.wins++; D.relit = 9; D.ck = null; bank(); const m = Math.floor(S.play / 60), s = Math.floor(S.play % 60);
  sheet(`<h2>Every sky is lit</h2><div class="big">${num(S.score)}</div><div class="stats"><div><b>${m}:${String(s).padStart(2, '0')}</b>time</div><div><b>${S.best}</b>best rally</div><div><b>${S.kills}</b>freed</div></div><button class="play" id="r">A darker dawn</button><button class="key" id="x" style="width:min(100%,340px)">Title</button><p>Keep every power and begin again, harder.</p>`);
  tap($('#r'), () => { U.show('play'); LS.audio.sfx('go'); LS.want(0).then(() => S.nextDawn()); }); tap($('#x'), () => U.title());
}
// ---------------------------------------------------------------- the frame's news
let mode = 'menu';
U.frame = () => {
  for (let i = 0; i < S.evN; i++) { const e = S.ev[i]; switch (e.k) {
    case 'drop': { N.className = ''; const f = $('#fell'); const lost = e.a > S.rally; f.querySelector('span').textContent = lost ? 'Rally lost' : 'Star dropped'; f.querySelector('s').textContent = lost ? e.a : ''; f.querySelector('em').textContent = lost ? S.rally : ''; f.className = ''; void f.offsetWidth; f.className = 'go'; break; }
    case 'realm': { if (S.tut) break; const r = LS.REALMS[S.realm]; U.name(r.name, '', r.accent, 2.4); document.documentElement.style.setProperty('--acc', hex(r.accent)); if (S.realm > 0 || S.loop) { D.ck = S.saved; save(); } LS.preload(S.realm + 1); break; }
    case 'bossin': { D.ck = S.saved; save(); const r = LS.REALMS[S.realm]; U.name(r.boss, r.title, r.accent, 2.9); break; }
    case 'bossburst': D.relit = Math.max(D.relit, S.realm + 1); save(); { const r = LS.REALMS[S.realm]; U.name(r.name, 'shines again', r.glow, 2.4); } break;
    case 'warp': LS.stage(S.realm + 1); break; } }
  LS.tutor.frame(S.evN);
  const g = $('#ghost'), sg = S.mode === 'play' && S.first && !LS.input.moved && LS.input.touch; if (g.hidden === sg) g.hidden = !sg;
  if (S.mode === 'play' && S.cards && U.screen === 'play') dealt();
  if (S.mode !== mode) { mode = S.mode; if (mode === 'over') over(); if (mode === 'win') win(); }
};
})();
