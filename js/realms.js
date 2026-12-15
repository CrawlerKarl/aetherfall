'use strict';
// Single list used by both the renderer and standalone packager. All positions
// are fractions of the painted plate. Highlights stay off the central lane.
const REALM_ART = [
  ['Greenspell', '#a2ffd5', '#133c4a', 'ward', .15, .78],
  ['Belltower', '#ffca76', '#382057', 'gale', .945, .51],
  ['Drowned', '#81ecff', '#084361', 'swell', .08, .68],
  ['Foundry', '#ffae62', '#62243b', 'clock', .89, .73],
  ['Chrome', '#7dffff', '#282859', 'grid', .10, .76],
  ['Glass', '#f7b3ff', '#4c3168', 'glass', .91, .69],
  ['Atolls', '#a8afff', '#28345a', 'eclipse', .14, .73],
  ['Crucible', '#ffa88a', '#6a173d', 'crown', .11, .70],
  ['Cradle', '#ffe1a2', '#41204c', 'orbit', .85, .77]
].map(([id, light, dusk, kind, x, y]) => ({
  id, light, dusk, kind, x, y, file: 'art/aetherfall-production/realms/' + id + '.webp', wide: 'art/aetherfall-production/realms/' + id + '-wide.webp'
}));
if (typeof module !== 'undefined' && module.exports) module.exports = REALM_ART;

const RealmView = (() => {
  const cache = new Map();
  const enabled = !new URLSearchParams(typeof location === 'undefined' ? '' : location.search).has('plainSky');
  let bake = null, drift = 0, last = -1;
  function request(index) {
    if (!REALM_ART[index]) return null;
    const file = W >= H ? REALM_ART[index].wide : REALM_ART[index].file;
    const found = cache.get(index);
    if (found && found.file === file && (!found.failed || performance.now() < found.retry)) return found;
    const im = new Image(), rec = { file, im, ready: false, failed: false };
    cache.set(index, rec);
    im.decoding = 'async';
    im.onload = () => {
      // A late response never installs a plate over a different realm.
      if (cache.get(index) === rec) rec.ready = im.naturalWidth > 0;
    };
    im.onerror = () => { rec.failed = true; rec.retry = performance.now() + 30000; };
    im.src = file;
    return rec;
  }
  function prepare(index, next) {
    for (const [i, rec] of cache) if (i !== index && i !== next) {
      rec.im.onload = rec.im.onerror = null;
      cache.delete(i);
    }
    if (bake && bake.index !== index) bake = null;
    const rec = request(index);
    if (next != null && rec && rec.ready) request(next);
    return rec;
  }
  function build(index, stage, im, key, menu, boss) {
    const art = REALM_ART[index], cv = document.createElement('canvas');
    const scale = Math.min(1.45, 1650 / Math.max(W, H));
    const w = cv.width = Math.ceil(W * scale * 1.04), h = cv.height = Math.ceil(H * scale * 1.04);
    const c = cv.getContext('2d');
    c.drawImage(im,0,0,w,h);
    // Grade once. Enemy silhouettes and the player lane are deliberately
    // darker than the horizon, even in an exceptionally bright illustration.
    c.fillStyle = art.dusk + ['12','36','52'][stage]; c.fillRect(0, 0, w, h);
    const shade = c.createLinearGradient(0, 0, 0, h);
    const stops = menu ? [[0,.38],[.6,.09],[1,.23]]
      : [[0,.48],[.32,.31],[.56,.29],[.695,.5],[.78,.15],[.92,.21],[1,.65]];
    for (const [p, a] of stops) shade.addColorStop(p, 'rgba(3,5,23,' + Math.min(.85, a + stage * .055) + ')');
    c.fillStyle = shade; c.fillRect(0,0,w,h);
    if (!menu) {
      // Hold the horizon in three distinct lighting states, even when the
      // effects ladder has stopped weather and parallax. Baked once per stage.
      const sky=c.createLinearGradient(0,0,w*.17,h);
      const rim=['#55ebb8','#ec92ff','#41daff','#ff563b','#29f6ff','#ff99eb','#8685ff','#ff644c','#ffbe64'][index];
      if (stage===0) {
        sky.addColorStop(0,art.light+'03');sky.addColorStop(.57,art.light+'00');
        sky.addColorStop(.79,'#ffcf9224');sky.addColorStop(1,'#ffcf9200');
      } else if (stage===1) {
        sky.addColorStop(0,'#2839ad39');sky.addColorStop(.42,'#16185206');
        sky.addColorStop(.72,art.light+'37');sky.addColorStop(1,art.light+'00');
      } else {
        sky.addColorStop(0,rim+'37');sky.addColorStop(.32,rim+'00');
        sky.addColorStop(.55,rim+'08');sky.addColorStop(.8,rim+'54');sky.addColorStop(1,rim+'06');
      }
      c.globalCompositeOperation='screen';c.fillStyle=sky;c.fillRect(0,0,w,h);
      if(stage===2) {
        // Two rays from a low sun graze the skyline, outside the boss lane.
        const px=w*(art.x<.5?.27:.73);
        const corona=c.createRadialGradient(px,h*.78,0,px,h*.78,h*.29);
        corona.addColorStop(0,art.light+'76');corona.addColorStop(.33,rim+'29');corona.addColorStop(1,rim+'00');
        c.fillStyle=corona;c.fillRect(0,h*.48,w,h*.52);
        const beam=c.createLinearGradient(0,h*.48,0,h*.78);
        beam.addColorStop(0,art.light+'00');beam.addColorStop(1,art.light+'21');
        c.fillStyle=beam;
        for (const offset of [-.14,.21]){
          c.beginPath();c.moveTo(px,h*.78);c.lineTo(px+w*offset,h*.48);
          c.lineTo(px+w*(offset+.055),h*.48);c.fill();
        }
      }
      c.globalCompositeOperation='source-over';
    }
    if (boss) {
      const side = Math.min(w * .88, h * .76);
      c.globalAlpha = stage === 1 ? .095 : .047;
      c.drawImage(boss, (w-side)/2, -side*.15, side, side);
      c.globalAlpha = 1;
    }
    // A separate strip of valley mist slides over the foothills, never over
    // actors. Baked in two overlapping lobes, so no tile seam can pass the ship.
    const mist = document.createElement('canvas');
    mist.width = 384; mist.height = 48;
    const m = mist.getContext('2d'), rnd = sRand(171+index*137);
    for (let i=0; i<30; i++) {
      const x = rnd()*384, y = 12+rnd()*24, r = 12+rnd()*44;
      m.globalAlpha = .025 + rnd()*.06;
      m.drawImage(glowDisc(art.light), x-r,y-10,r*2,20);
    }
    return { key, cv, mist, index };
  }
  function draw(index, menu) {
    if (!enabled || SKIN.id !== 'aetherfall' || !W || !H) return false;
    const stage = menu ? 0 : stageIdx(G.level);
    const rec = prepare(index, !menu && stage === 2 && index < 8 ? index+1 : null);
    if (!rec || !rec.ready) return false;
    const boss = !menu && stage < 2 && G.mode === 'junkie' ? fsSovereignSprite(index) : null;
    const key = [index, stage, W, H, menu, boss ? 1+(boss._artVer || 0) : 0].join('|');
    if (!bake || bake.key !== key) {
      bake = build(index, stage, rec.im, key, menu, boss);
      drift = 0;
    }
    const fx = effectsLevel(), still = fx >= 3 || UI_SYS_STILL || SETTINGS.reduceShake;
    const t = still ? 0 : G.time, dt = Math.max(0,Math.min(.1,t-last)); last=t;
    drift += ((menu ? 0 : G.paddle.x/W*2-1)-drift)*Math.min(1,dt*3.4);
    const dx = still ? 0 : Math.sin(t*.19)*.004-drift*.009;
    const lift = !menu && G.mode === 'junkie' ? flightLift() : 0;
    const dy = still ? 0 : .012*lift + .004*Math.sin(t*.26);
    ctx.save();
    ctx.drawImage(bake.cv, W*(dx-.02), H*(dy-.02), W*1.04,H*1.04);
    if (!still) {
      if (fx < 2) {
        ctx.globalAlpha = .64;
        ctx.drawImage(bake.mist, W*(-.18 + .12*Math.sin(t*.14) - .036*drift), H*(.69 + .012*Math.sin(.3*t)), W*1.36,H*.14);
        ctx.globalAlpha = 1;
      }
      atmosphere(index, stage, t, menu, fx, dx, dy);
      if (!menu) drawAmbient(index);
    }
    ctx.restore();
    return true;
  }
  function atmosphere(index, stage, t, menu, fx, dx, dy) {
    const a = REALM_ART[index], o = !menu && G.objective;
    const f = !menu && G.finale, beat = f ? f.beat || 0 : 0;
    const progress = o ? Math.min(1, o.progress || o.rung/3 || 0) : 0;
    const power = Math.min(1, progress + (beat ? .4 : 0) + (G.state==='resolve' ? .6 : 0));
    const x = W*(a.x*1.04+dx-.02), y = H*(a.y*1.04+dy-.02), r = Math.min(W,H)*.1;
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=.18+.24*power+.05*Math.sin(t*2);
    ctx.drawImage(glowDisc(a.light), x-r,y-r,r*2,r*2);
    ctx.strokeStyle=ctx.fillStyle=a.light; ctx.lineWidth=1;
    // Stage 2 carries the strongest weather. During a finale each phase
    // pushes the edge animation faster and the landscape lights up on victory.
    const speed = (1 + stage*.27 + beat*.15) * (G.megaT > 0 && !menu ? 1.75 : 1);
    const wind = a.kind === 'gale' ? 22 : 5;
    for (let i=0;i<(fx>=2?9:32);i++) {
      const z = .32+(i*37%43)/62, rise = index===3 || index===0 || index===7;
      const ph = (i*.618 + t*speed*z*(rise ? .042 : .089))%1;
      const px = ((i*19.71)%1)*W + Math.sin(t*.5+i)*wind-18*z*drift;
      const py = H*(rise ? 1-ph : ph);
      const outer = px < W*.16 || px > W*.84;
      ctx.globalAlpha = (.16+.12*power)*Math.sin(ph*Math.PI)*(outer ? 1 : .43);
      if (outer && (index===0 || index===1 || index===5)) {
        ctx.beginPath();ctx.ellipse(px,py,3.6*z,1.5*z,t*z+i,0,Math.PI*2);ctx.fill();
      } else ctx.fillRect(px,py,1.2*z, z*(rise?2:4));
    }
    if (!menu && fx<2) weather(a,stage,t,beat);
    if (fx<2) landmark(a.kind, x, y, r, t*speed, power, stage, o, f);
    ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
  }
  // Moving scenery lives behind actors. The same event clock drives the
  // landmark at the horizon, its reflection and the response at both edges.
  function weather(a,stage,t,beat) {
    const clear=G.state==='resolve' ? Math.min(1,(G.resolve?.t||0)*1.8) : 0;
    const phase=stage===2?Math.min(1,.38+.24*beat+(G.reveal?.t||0)*.22):stage*.22;
    const stress=phase*(1-clear), unit=Math.min(W,H), tau=2*Math.PI;
    const flare=SETTINGS.reduceFlash?0:clear*.24+(beat && !clear ? Math.max(0,1-G.finale.beatT)*.18 : 0);
    ctx.save();ctx.strokeStyle=ctx.fillStyle=a.light;
    if(flare>0) {
      ctx.globalAlpha=flare;
      ctx.drawImage(glowDisc(a.light),-W*.25,H*.41,W*1.5,H*.8);
    }
    const edge=(side,i)=>side>0 ? W-i : i;
    const alpha=.13+stress*.24+clear*.21;
    for(const side of [-1,1]){
      ctx.save();
      ctx.translate(edge(side,0),0);ctx.scale(-side,1);
      ctx.globalAlpha=alpha;
      switch(a.kind) {
        case 'ward':
        case 'gale': {
          const forest=a.kind==='ward';
          if(stage>0) {
            ctx.beginPath();
            for(let i=0;i<24;i++){
              const y=H*((i*.618+t*(.6+.06*(i%4)))%1);
              const x=unit*(.02+.36*((i*.738+1-y/H*.17)%1));
              ctx.moveTo(x,y);ctx.lineTo(x+(forest?-3:side*13),y+(forest?10:4));
            }
            ctx.globalAlpha=alpha*.54;ctx.stroke();
          }
          for(let i=0;i<3;i++){
            const x=unit*(.04+i*.049), len=H*(.18+.085*((i+(side>0?1:0))%3));
            ctx.save();ctx.translate(x,0);
            ctx.rotate((forest?.06:.13+stress*.14)*Math.sin(t*1.2+i+side));
            ctx.globalAlpha=alpha;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(5,len*.65,0,len);ctx.stroke();
            ctx.translate(0,len);ctx.globalAlpha=alpha+.19;
            if(forest){
              for(let k=0;k<5;k++){
                ctx.beginPath();ctx.ellipse(k%2?-3:4,-k*8,5,2,k%2?-1:1,0,tau);ctx.fill();
              }
            } else {
              ctx.fillStyle='#ff9448';ctx.fillRect(-4,-5,8,12);
              ctx.fillStyle='#ffe5a5';ctx.fillRect(-1,-5,2,12);ctx.fillRect(-4,9,8,1);
              ctx.drawImage(glowDisc('#ffad51'),-22,-22,44,44);
            }
            ctx.restore();
          }
          break;
        }
        case 'swell':
          for(let i=0;i<5;i++){
            const y=H*(.84-.17*stress+i*.016+.018*Math.sin(t+i));
            ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(W*.2,y-27,W*.28,y+22,W*.5,y+8);ctx.stroke();
          }
          for(let i=0;i<11;i++){
            ctx.beginPath();ctx.arc(unit*(.05+.073*Math.sin(i*5+t*.6)),H*(1-(i*.618+t*.097)%1),1+i%4,0,tau);ctx.stroke();
          }
          break;
        case 'clock': {
          ctx.translate(unit*.045,H*.59);
          ctx.rotate(t*(beat===1?-.26:.17));
          const r=unit*.135;
          for(let i=0;i<24;i++){
            ctx.rotate(tau/24);ctx.fillRect(r,0,i%3?4:9,i%3?1:3);
          }
          ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.moveTo(0,r*.67);ctx.lineTo(0,0);ctx.lineTo(-r*.88,-r*.28);ctx.stroke();
          break;
        }
        case 'grid':
          for(let i=0;i<7;i++){
            const x=unit*(i*.022+.01),y=H*(.55+Math.sin(i*1.43)*.09);
            ctx.globalAlpha=alpha;ctx.fillStyle='#060928';ctx.globalCompositeOperation='source-over';
            ctx.fillRect(x,y,unit*.021,H*.3);
            ctx.fillStyle=a.light;ctx.globalCompositeOperation='lighter';
            for(let j=0;j<13;j++) if((j+i*7)%5!==0 && (beat!==1 || clear || i===2)) {
              ctx.globalAlpha=(j===Math.floor(t*5+i)%13?.69:.24)+clear*.23;
              ctx.fillRect(x+1,y+3+j*6,unit*.011,2);
            }
          }
          break;
        case 'glass':
          for(let i=0;i<6;i++){
            const x=unit*(.03+.09*((i*37)%11)/11),y=H*(.15+i*.11)+6*Math.sin(t+i);
            ctx.save();ctx.translate(x+stress*(i%2?12:-12),y);
            ctx.rotate(.33*Math.sin(i+t*.62)+stress*i*.14);
            ctx.beginPath();ctx.moveTo(-9,-32);ctx.lineTo(8,-12);ctx.lineTo(-4,30);ctx.closePath();ctx.stroke();
            ctx.globalAlpha=alpha*.4;ctx.fill();ctx.restore();
          }
          break;
        case 'eclipse': {
          if(side>0)break;
          const r=unit*.054;
          ctx.translate(W*(W>=H?.134:.153),H*.761);
          ctx.globalAlpha=.62;ctx.drawImage(glowDisc(a.light),-r*1.9,-r*1.9,r*3.8,r*3.8);
          ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.stroke();
          ctx.clip();ctx.globalCompositeOperation='source-over';ctx.fillStyle='#0c0e26';
          ctx.globalAlpha=.84;ctx.beginPath();ctx.arc(r*(1.28-1.4*stress+.06*Math.sin(t)),0,r*.98,0,tau);ctx.fill();
          break;
        }
        case 'crown':
          for(let i=0;i<9;i++){
            ctx.save();
            const k=(t*.25+i*.618)%1;
            ctx.translate(unit*(.03+.013*i),H*(.43+.24*Math.sin(i*2)+stress*k*.35));
            ctx.rotate(-.33+i*k*stress);
            ctx.globalAlpha=alpha*(1-k*.7);
            ctx.beginPath();ctx.moveTo(-5,-11);ctx.lineTo(5,-5);ctx.lineTo(7,8);ctx.lineTo(-3,11);ctx.closePath();ctx.stroke();ctx.fill();
            ctx.restore();
          }
          break;
        case 'orbit':
          for(let i=0;i<10;i++){
            const k=t*.23+tau*i/10;
            const d=unit*(.09+stress*(i%3+1)*.035);
            const x=unit*.065+d*Math.cos(k),y=H*.56+d*Math.sin(k);
            ctx.beginPath();ctx.arc(x,y,2+i%3,0,tau);ctx.fill();
            ctx.beginPath();ctx.arc(unit*.065,H*.56,d,k+.06,k+.52+clear*.1);ctx.stroke();
          }
          break;
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function landmark(kind,x,y,r,t,p,stage,o,f) {
    const tau = Math.PI*2;
    ctx.globalAlpha=.18+.26*p;
    if (kind==='ward' || kind==='gale') {
      const n = kind==='ward' ? (o && o.total ? o.total-o.left : 0) : (o && o.rung || 0);
      for (let i=0;i<3;i++) {
        const xx = i===0 ? x : i===1 ? W-x : W*.16;
        const yy = i===0 ? y : H*(i===1?.72:.79);
        const lit = i<n || p>=.6 || stage===2;
        ctx.globalAlpha=lit ? .42 : .12+.04*Math.sin(t+i);
        ctx.drawImage(glowDisc(ctx.fillStyle),xx-r*.7,yy-r*.7,r*1.4,r*1.4);
        if(lit) {
          const pulse = (t*.31+i*.31)%1;
          ctx.globalAlpha=.29*(1-pulse);
          ctx.beginPath();ctx.ellipse(xx,yy,r*pulse,r*pulse*(kind==='ward'?.32:1),0,0,tau);ctx.stroke();
        }
      }
    } else if (kind==='swell' || kind==='crown') {
      for(let j=0;j<4;j++){
        ctx.beginPath();ctx.ellipse(W/2,H*(.79+.016*j),W*(.37+.04*Math.sin(t*.5+j)),r*(.3+j*.11),0,.12,Math.PI-.12);ctx.stroke();
      }
    } else if (kind==='grid' || kind==='glass') {
      for (let j=0;j<12;j++) {
        const xx = (j%2 ? .96 : .04)*W + Math.sin(j*36)*W*.036;
        const yy = H*(.56+(j*7%13)*.024);
        ctx.globalAlpha=.13+(Math.sin(t+2*j)+1)*.09+p*.18;
        ctx.fillRect(xx,yy,kind==='grid'?3:1,kind==='grid'?1.7:9);
      }
    } else {
      const phase = kind==='clock' && f && f.beat===1 ? -t : t;
      for(let j=0;j<3;j++){
        ctx.beginPath();ctx.ellipse(x,y,r*(.6+j*.22),r*(kind==='orbit'?.3:.6+j*.22),j*.5,phase*.17+j,phase*.17+j+4.4);ctx.stroke();
      }
    }
  }
  function inset(index,r,dark=.27) {
    if (!enabled || SKIN.id !== 'aetherfall') return false;
    const rec = prepare(index);
    if (!rec || !rec.ready) return false;
    const im=rec.im, iw=im.naturalWidth, ih=im.naturalHeight;
    const h=Math.min(ih,iw*r.h/r.w);
    ctx.save();
    ctx.drawImage(im,0,(ih-h)*.78,iw,h,r.x,r.y,r.w,r.h);
    ctx.fillStyle='rgba(5,9,28,'+dark+')';ctx.fillRect(r.x,r.y,r.w,r.h);
    ctx.restore();
    return true;
  }
  return { draw, prepare, inset, cache, enabled };
})();
