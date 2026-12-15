'use strict';
// Single-line field cues borrow the breadcrumb. The event queue, timers,
// vibration, Field Guide and screen reader still receive the full message.
const FIELD_CUES = Object.freeze({
  'RECOVERY': 'PRESS THE ATTACK',
  'THE FLOCK STIRS!': 'RAID INCOMING · DODGE',
  'THEY BOLT!': 'SURGE · AIM AHEAD',
  'BOMB BRICKS': 'BOMBS BREAK NEARBY BRICKS',
  'SHELL ARMOR!': 'ARMOR · USE CHARGE',
  'SPECTRAL VEIL': 'VEIL · USE BASIC FIRE',
  'SENTINELS GUARD': 'BREAK THE GUARDS FIRST',
  'A RIFT COURIER!': 'INTERCEPT THE COURIER',
  'REINFORCEMENTS!': 'REINFORCEMENTS',
  'FINAL PUSH!': 'FINISH THE WAVE'
});
function fieldCue() {
  if (SKIN.id !== 'aetherfall' || !['play','serve'].includes(G.state)
      || paused || G.tip || G.reveal || G.prove || G.rush) return null;
  const a = G.announce;
  if (a) {
    if (a.hero && (G.state !== 'play' || !G.bricks.some(b=>!b.dead && !b.dormant))) return null;
    return { text: FIELD_CUES[a.name] || a.name, color: a.color, t:a.t, max:a.max };
  }
  return G.combatNotice;
}
function fieldTitle(cue,x,y,w) {
  const col = cue.color || UI.player;
  const t = fitLabel('◆ ' + String(cue.text).split(' — ')[0], x,y, {size: W<560?11:13,min:9,weight:850,
    family:'system-ui',color:col,align:'left',maxW:w,zone:'topHud'});
  ctx.fillStyle=col;ctx.globalAlpha=.55;
  ctx.fillRect(x,y+8, Math.min(w,t.w)*Math.min(1,Math.max(0,cue.t/(cue.max||1))),1);
  ctx.globalAlpha=1;
  claimSurface(G.announce?'announceStrip':'combatNotice',t.x0,SAFE_T+y-7,t.w,15);
}
function markFieldSubjects(a) {
  const pred=TOAST_MARKS[a.name];
  if (!pred) return;
  ctx.save();
  ctx.strokeStyle=a.color; ctx.globalAlpha=.65; ctx.lineWidth=1.5;
  for(const b of G.bricks) if(!b.dead && !b.dormant && pred(b)){
    ctx.beginPath();ctx.arc(b.bx+G.fx,b.by+G.fy,Math.max(b.w,b.h)*.61,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
}

// Visual history is bounded and tied to the stage. Nothing here is sampled
// by hit testing, damage, or the simulation's random stream.
const CinemaFX = (() => {
  const events=[];
  function emit(x,y,element,kind='hit',scale=1) {
    if (SKIN.id!=='aetherfall' || SETTINGS.reduceFlash || UI_SYS_STILL || effectsLevel()>=3) return;
    const fam = typeFamily(element) || 'storm';
    const major = kind==='surge'||kind==='finish'||kind==='phase';
    if (events.length >= 24) events.shift();
    events.push({x,y,fam,kind,scale,stamp:G.time,life:major?.74:kind==='break'?.38:.24,
      col:kind==='shield'?'#94f9ff':famInfo(fam).color});
  }
  function draw() {
    if (!events.length || SKIN.id!=='aetherfall' || SETTINGS.reduceFlash || UI_SYS_STILL || effectsLevel()>=3) return;
    const lean=effectsLevel()>=2;
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(let i=Math.max(0,events.length-(lean?4:14)); i<events.length;i++){
      const e=events[i], k=(G.time-e.stamp)/e.life;
      if (k<0 || k>=1) continue;
      const major=e.life>.5, r=(major?Math.min(W,H)*.47:e.kind==='break'?32:21)*e.scale;
      const d=(1-(1-k)**3)*r, alpha=(1-k)**1.5;
      ctx.save();ctx.translate(e.x,e.y);
      ctx.globalAlpha=alpha*(major?.52:.32);
      ctx.strokeStyle=ctx.fillStyle=e.col;ctx.lineWidth=major?2.6:1.4;
      const core=Math.min(50,r)*(.8+k);
      ctx.drawImage(glowDisc(e.col),-core,-core,core*2,core*2);
      if(major || e.fam==='tide'||e.kind==='shield'){
        for(let j=0;j<2;j++){
          ctx.beginPath();ctx.arc(0,0,d*(1-j*.23),0,Math.PI*2);ctx.stroke();
        }
      }
      const count=lean?4:major?16:7;
      for(let j=0;j<count;j++){
        ctx.save();ctx.rotate(j*Math.PI*2/count+e.stamp*1.27);
        const v=d*(.62+.38*Math.sin(j*31+e.stamp)**2);
        ctx.translate(v,0);ctx.globalAlpha=alpha*.72;
        ctx.beginPath();
        if(e.fam==='grove'){
          ctx.ellipse(0,0,4.5,1.65,k+j,0,Math.PI*2);ctx.fill();
        }else if(e.fam==='stone'||e.kind==='shield'){
          ctx.rotate(k*3+j);ctx.moveTo(-4,1);ctx.lineTo(1,-3);ctx.lineTo(3,2);ctx.closePath();ctx.fill();
        }else if(e.fam==='storm'){
          ctx.moveTo(-v*.47,0);ctx.lineTo(-4,2);ctx.lineTo(-5,-2);ctx.lineTo(1,0);ctx.stroke();
        }else if(e.fam==='ember'){
          ctx.moveTo(-7,0);ctx.lineTo(3,-1.7);ctx.lineTo(4,1);ctx.fill();
          ctx.fillStyle='#ffe3ab';ctx.fillRect(2,-.8,2,1.6);
        }else{
          ctx.arc(0,0,1+2*k,0,Math.PI*2);ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function engines(x,y,s,col,tilt,dim) {
    if(SKIN.id!=='aetherfall'||UI_SYS_STILL||SETTINGS.reduceShake||effectsLevel()>=2)return;
    ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
    const power=pathLvl('surge'), length=(G.megaT>0?1.7:.68)+power*.065;
    for (const dir of [-1,1]){
      ctx.save();ctx.translate(dir*s*.25,s*.18);
      ctx.globalCompositeOperation='lighter';ctx.fillStyle=col;
      for(let j=0;j<3;j++){
        const w=(3.2+.5*power)*(1-j*.27), h=s*length*(1-j*.22)*(1+.09*Math.sin(G.time*21+dir));
        ctx.globalAlpha=dim*(.18+j*.12); if(j===2)ctx.fillStyle='#fff2d6';
        ctx.beginPath();ctx.moveTo(-w,0);ctx.lineTo(w,0);
        ctx.quadraticCurveTo(w*.7,h*.23,dir*2+tilt*h*.4,h);ctx.closePath();ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function fissures(br,x,y) {
    if (SKIN.id!=='aetherfall' || !(br.hp < br.maxHp) || br.isBoss) return;
    ctx.save();ctx.translate(x,y);ctx.scale(br.w,br.h);
    ctx.beginPath();ctx.moveTo(-.25,-.46);ctx.lineTo(-.12,-.29);ctx.lineTo(-.2,-.19);ctx.lineTo(-.07,-.08);
    if (br.hp <= br.maxHp*.5) {
      ctx.moveTo(.41,.32);ctx.lineTo(.25,.19);ctx.lineTo(.33,.05);ctx.lineTo(.14,-.05);
    }
    ctx.lineWidth=.047;ctx.strokeStyle='#151327b0';ctx.stroke();
    ctx.translate(.015,0);ctx.lineWidth=.014;ctx.strokeStyle='#effbffcc';ctx.stroke();
    ctx.restore();
  }
  return {emit,draw,engines,fissures,reset(){events.length=0;}};
})();

function constellationStage(x,y,r,col,t) {
  ctx.save();ctx.translate(x,y);
  if (SETTINGS.reduceFlash || UI_SYS_STILL) t=0;
  ctx.strokeStyle=ctx.fillStyle=col;
  ctx.globalAlpha*=.45;
  for (let i=0;i<2;i++) {
    ctx.rotate((i?-.5:.15)*t);
    for(let j=0;j<12;j++){
      ctx.rotate(Math.PI/6);
      const d=r*(i?1:.86);
      ctx.lineWidth=j%3===0?1.5:.65;
      ctx.beginPath();ctx.arc(0,0,d,.04,.45);ctx.stroke();
      if(j%3===0) {
        ctx.beginPath();ctx.moveTo(d-5,0);ctx.lineTo(d,3);ctx.lineTo(d+6,0);ctx.lineTo(d,-3);ctx.fill();
      }
    }
  }
  ctx.restore();
}

// Mounts are in hull-relative coordinates. A draft projects the offered rank
// without applying a pick, even for a frame. The pilot's original hitbox wins.
function vesselMounts(x,y,size,tilt,offer=null) {
  if (SKIN.id!=='aetherfall' || G.mode!=='junkie') return;
  const key=offer?.pathKey, rank=k=>Math.min(4,pathLvl(k)+(key===k?1:0));
  const still=UI_SYS_STILL||SETTINGS.reduceShake||SETTINGS.reduceFlash;
  const time=still?0:offer?UIM.now:G.time;
  const trim=SETTINGS.affinity==='dark'?'#cdadff':SETTINGS.affinity==='light'?'#ffea93':'#e2faff';
  ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(size/100,size/100);
  ctx.lineJoin='round';
  function plate(k,points) {
    const fx=G.upgradeFx, installing=!still && !offer && fx?.pathKey===k;
    const ease=installing?Math.max(0,fx.t/fx.max)**3:0;
    ctx.save();ctx.translate(8*ease,12*ease);
    ctx.fillStyle='#172442';ctx.strokeStyle=PATHS[k].color;
    ctx.lineWidth=key===k ? 3 : 1.65;
    ctx.beginPath();
    for(let j=0;j<points.length;j+=2)ctx.lineTo(points[j],points[j+1]);
    ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=trim;ctx.globalAlpha*=key===k?.87:.53;
    ctx.beginPath();ctx.moveTo(points[0],points[1]);ctx.lineTo(points[2],points[3]);
    ctx.lineTo(points[4],points[5]);ctx.fill();
    ctx.restore();
  }
  const wings=rank('arsenal'), guard=rank('aegis'), core=rank('impact'), vein=rank('prism'), jets=rank('surge'), orbit=rank('bond');
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side,1);
    if(wings)plate('arsenal',[21,4,45+wings*3,-17-wings*2,41,9,48,17,17,16]);
    if(guard)plate('aegis',[24,11,46,12,45,19,32,24+guard*3,14,25]);
    if(core) {
      plate('impact',[0,-47-core*2,9,-39,7,-30,0,-18]);
      ctx.beginPath();ctx.arc(0,-33,12+core,-1.6,1.6);ctx.strokeStyle=PATHS.impact.color;ctx.lineWidth=3;ctx.stroke();
    }
    if(vein)for(let i=0;i<vein;i++)plate('prism',[24+i*5,-11,32+i*5,-30+i*3,31+i*5,-10,24+i*5,-4]);
    if(jets)plate('surge',[14,17,28,23,26,32+jets*3,19,35+jets*3,14,30]);
    if(orbit) {
      const a=time*.8;
      ctx.translate(Math.cos(a)*(48+orbit*2),Math.sin(a)*33);
      ctx.rotate(a);
      plate('bond',[-3,-6,4,-10,1,0,4,8,-4,4]);
    }
    ctx.restore();
  }
  ctx.restore();
}
function draftVessel(x,y,r,offer) {
  if(SKIN.id!=='aetherfall'||G.mode!=='junkie'||(offer && (!offer.pathKey || offer.reforge || offer.stack || offer.web || offer.secret))) return false;
  const id=pilotInfo().id, im=id>0 && affinityVesselSprite(id,true,false);
  if (!im) return false;
  const col=PATHS[offer?.pathKey]?.color || UI.player;
  ctx.save();
  constellationStage(x,y,r*1.13,col,uiMotionLive()?UIM.now:0);
  ctx.drawImage(glowDisc(col),x-r,y-r,r*2,r*2);
  vesselMounts(x,y,r*1.74,0,offer);
  ctx.drawImage(im,x-r*.87,y-r*.87,r*1.74,r*1.74);
  ctx.restore();
  return true;
}
function techniqueTip() {
  if(SKIN.id!=='aetherfall')return 'NOTHING INSTALLED YET';
  return G.mode==='classic'?'A CENTER RETURN POWERS YOUR NEXT HIT'
    :G.mode==='blaster'?'REST HALF A SECOND BETWEEN TAPS TO VENT'
    :'DODGE CLOSE TO POWER YOUR NEXT HIT';
}

// Broken segments tell damage from a windup, which closes toward the actor.
// Never replace the warning lane or draw on top of a hostile projectile.
function sovereignHalo(br,x,y,size) {
  if (SKIN.id!=='aetherfall'||effectsLevel()>=2||!br.maxHp) return;
  const w=lifeWindup?.get(br)||0, hp=Math.max(0,br.hp/br.maxHp);
  const still=SETTINGS.reduceFlash||SETTINGS.reduceShake||UI_SYS_STILL;
  const angle=still ? 0 : G.time*(.09+.035*(br.phase||0));
  const r=size*(.56-.11*w);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.lineWidth=1.25;
  ctx.strokeStyle=ctx.fillStyle=w>.4?'#ffb78f':REALM_ART[regionIdx(G.level)].light;
  for(let i=0;i<12;i++){
    ctx.rotate(Math.PI/6);
    const lost=i>=hp*12;
    ctx.globalAlpha=lost?.10:.21+.36*w;
    ctx.beginPath();ctx.arc(0,0,r,.035,.48);ctx.stroke();
    if(!lost){
      ctx.beginPath();ctx.moveTo(r-3,0);ctx.lineTo(r+3,-3);
      ctx.lineTo(r+7+8*w,0);ctx.lineTo(r+3,3);ctx.fill();
    }
  }
  ctx.restore();
}

function techniqueName(){
  return G.mode==='junkie'?'GRAZES':G.mode==='classic'?'PERFECT':'VENTS + BREAKS';
}
function drawHuntCrown(br,x,y) {
  const left=huntLimit(G.hunt)-(statsCur()?.t||0);
  if(left<=0)return;
  ctx.save();
  ctx.translate(x,y);
  const r=Math.max(br.w,br.h)*.58;
  ctx.strokeStyle='#ffd26c';ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(0,0,r,-Math.PI/2,Math.PI*(2*left/huntLimit(G.hunt)-.5));ctx.stroke();
  ctx.translate(0,-r-4);
  ctx.beginPath();ctx.moveTo(-11,4);ctx.lineTo(-14,-10);ctx.lineTo(-6,-5);ctx.lineTo(0,-14);
  ctx.lineTo(6,-5);ctx.lineTo(14,-10);ctx.lineTo(11,4);ctx.closePath();
  ctx.fillStyle='#331c2b';ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff2be';ctx.font='900 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(Math.ceil(left),0,-1);ctx.restore();
}
