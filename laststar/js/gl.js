'use strict';
// LAST STAR renderer. WebGL2. One scene target (HDR), a small fluid simulation of glowing aether,
// one batch for painted creatures, one instanced batch for every light, bolt and shape, GPU-only particles,
// bloom, and a final pass with shockwave refraction. Nothing allocates per frame.
(() => {
const { clamp } = LS;
const G = LS.G = { ok: false, q: 0, scale: 1, W: 412, H: 890, lights: new Float32Array(8 * 4), lightCol: new Float32Array(8 * 4), waves: new Float32Array(6 * 4), nWaves: 0 };
let gl, cv;
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\nfloat ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n';
// Noise cells meet only if two neighbours hash their shared corner to the SAME number. A float hash cannot promise
// that: phone GPUs round i*k+k and (i+1)*k differently, and the sky tore along cell edges. Whole numbers can.
const NOISE = `
float hi(ivec2 p){uint n=uint(p.x)*1597334677u^uint(p.y)*3812015801u;n=(n^(n>>15))*2246822519u;n^=n>>13;return float(n>>8)*(1./16777216.);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 c=floor(p),f=clamp(p-c,0.,1.);ivec2 i=ivec2(c);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hi(i),hi(i+ivec2(1,0)),f.x),mix(hi(i+ivec2(0,1)),hi(i+ivec2(1,1)),f.x),f.y);}
float vnp(vec2 p,float n){vec2 c=floor(p),f=clamp(p-c,0.,1.);ivec2 i=ivec2(c);f=f*f*(3.-2.*f);int m=int(n),a=((i.x%m)+m)%m,b=(a+1)%m;return mix(mix(hi(ivec2(a,i.y)),hi(ivec2(b,i.y)),f.x),mix(hi(ivec2(a,i.y+1)),hi(ivec2(b,i.y+1)),f.x),f.y);}
`;
const TRI = HEAD + 'out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}';

function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => (i + 1) + ' ' + l).slice(0, 70).join('\n')); return s; }
function prog(vs, fs, name) {
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' ' + gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); }
  return { p, u };
}
function target(w, h, fmt, filter) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const F = FMT[fmt]; gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], F[2], null);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, filter || gl.LINEAR], [gl.TEXTURE_MAG_FILTER, filter || gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  return { t, f, w, h, ok, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } };
}
const pair = (w, h, f) => { const o = { a: target(w, h, f), b: target(w, h, f), swap() { const t = o.a; o.a = o.b; o.b = t; }, free() { o.a.free(); o.b.free(); } }; return o; };
let FMT, P = {}, scene, bloom = [], vel, prs, dye, div, curl, tex = {}, vaoN, sprite, inst, part, splat;

G.init = canvas => {
  cv = canvas; gl = G.gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', desynchronized: false, preserveDrawingBuffer: !!LS.shot });
  if (!gl) return false;
  const cbf = gl.getExtension('EXT_color_buffer_float'), cbh = cbf || gl.getExtension('EXT_color_buffer_half_float');
  const HF = gl.HALF_FLOAT;
  FMT = { hdr: cbf ? [gl.R11F_G11F_B10F, gl.RGB, HF] : cbh ? [gl.RGBA16F, gl.RGBA, HF] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], rgba: [gl.RGBA16F, gl.RGBA, HF], rg: [gl.RG16F, gl.RG, HF], r: [gl.R16F, gl.RED, HF] };
  G.hdr = !!cbh; G.fluid = !!cbh;
  vaoN = gl.createVertexArray();
  build(); buffers(); G.ok = true;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); G.ok = false; });
  cv.addEventListener('webglcontextrestored', () => location.reload());
  return true;
};
function build() {
  // ------- background: the painted realm, lit by what happens in front of it
  P.bg = prog(TRI, NOISE + `in vec2 uv;out vec4 o;
uniform sampler2D uPlate,uDye,uVel;uniform vec4 uView;uniform vec2 uField;uniform vec4 uCrop;uniform float uT,uLight,uDark,uFly,uDyeOn,uWarp,uHush;uniform vec3 uDeep,uGlow,uAcc;uniform vec2 uPar;
uniform vec4 uL[8];uniform vec4 uLC[8];
void main(){
  vec2 w=vec2(uv.x*uView.z+uView.x,(1.-uv.y)*uView.w+uView.y); // field units
  vec2 f=w/uField; vec2 vv=uDyeOn>0.?texture(uVel,vec2(f.x,1.-f.y)).xy:vec2(0);
  float dep=ss(.25,1.,uv.y<.5?1.-uv.y:.6-(uv.y-.5));
  vec2 p=vec2(uv.x,1.-uv.y); vec2 q=uCrop.xy+p*uCrop.zw; q+=uPar*mix(.2,1.,1.-uv.y)*uCrop.zw; q+=clamp(vv,-300.,300.)*vec2(1.,-1.)*.00003;
  float hz=1.-uv.y; q.x+=sin(q.y*60.+uT*1.4)*.0011*ss(.62,.95,hz);
  vec3 c=texture(uPlate,q).rgb; c*=c;
  vec2 e=vec2(.0028,.0016); float l0=dot(c,vec3(.4)); float lx=dot(texture(uPlate,q+vec2(e.x,0)).rgb,vec3(.4)),ly=dot(texture(uPlate,q+vec2(0,e.y)).rgb,vec3(.4)); float ll=sqrt(max(l0,0.)*2.5)*.63;
  vec3 n=normalize(vec3((ll-lx)*3.2,(ll-ly)*3.2,1.));
  float amb=(mix(.20,1.16,uLight)+ss(.64,1.,uLight)*.75)*(1.-uDark*.86);
  vec3 col=c*amb*mix(vec3(.62,.78,1.15),vec3(1.),uLight);
  col+=c*ss(.22,.75,l0)*(1.4+.7*sin(uT*1.7+q.x*40.+q.y*23.))*(.35+uLight)*(1.-uDark);
  vec3 lit=vec3(0);
  for(int i=0;i<8;i++){vec4 L=uL[i];if(L.w<=0.)continue;vec2 d=L.xy-w;float r2=dot(d,d)/(L.z*L.z);float a=1./(1.+r2*3.2);a*=ss(4.,0.,r2);vec3 ld=normalize(vec3(d,L.z*.42));float nd=max(0.,dot(n,ld))*1.15+.1;lit+=uLC[i].rgb*(a*nd*L.w);}
  lit=lit/(1.+lit*.42);col+=(c*2.5+vec3(.012,.016,.026))*lit;
  // drifting vapour in two depths, lit too
  vec2 s=w*.0062; float fl=uT*uFly; vec2 s1=s+vec2(uT*.02,-fl*.4)+uPar*6.,s2=s+vec2(-uT*.012,-fl*.42)+uPar*7.; // each depth is turned, so no cloud lines up with the screen
  float n1=vn(mat2(.8,.6,-.6,.8)*s1*vec2(1.15,1.15)),n2=vn(mat2(.45,-.893,.893,.45)*s2*2.5+n1*1.3),n3=vn(mat2(.94,.342,-.342,.94)*s2*5.9+n2*1.1);
  float fog=ss(.36,1.06,n1*.56+n2*.38+n3*.17); col+=(uDeep*1.1*(.5+uLight)+lit*.075+uAcc*.012*uLight)*fog*(1.-uDark*.7);
  col=mix(col,mix(vec3(dot(col,vec3(.33))),col,.8)*.5,uHush); // while you fight, the painting steps back
  if(uDyeOn>0.){vec3 d=texture(uDye,vec2(f.x,1.-f.y)).rgb;float m=ss(-.06,.02,f.x)*ss(1.06,.98,f.x);d*=m*mix(.2,1.5,ss(.22,.78,n2*.6+n3*.4));float g=dot(d,vec3(.33));col=col*(1.-min(.55,g*.32))+d*(.55+.35*g);}
  // far stars above
  vec2 sg=w*.055+vec2(0.,-fl*1.2);vec2 si=floor(sg);ivec2 sj=ivec2(si);float hs=hi(sj);vec2 sp=sg-si-.5-(vec2(hi(sj+7),hi(sj+13))-.5)*.7;float st=step(.9,hs)*ss(.09,.0,length(sp))*(.5+.5*sin(uT*2.+hs*90.));col+=vec3(.8,.9,1.)*st*.5*ss(.75,.2,hz)*(1.-uDark);
  float edge=ss(-60.,60.,w.x)*ss(-60.,60.,uField.x-w.x); if(uView.z>uField.x*1.05)col*=mix(.55,1.,edge);
  o=vec4(col,1.);}`, 'bg');
  // ------- warp: falling between realms
  P.warp = prog(TRI, NOISE + `in vec2 uv;out vec4 o;uniform float uT,uK,uAsp;uniform vec3 uA,uB;void main(){vec2 p=(uv-.5)*vec2(uAsp,1.);p.y+=.06;float r=length(p)+1e-4,a=atan(p.y,p.x);float z=.32/r+uT*3.4;float tw=a/6.2831853+z*.055;
  float n=vnp(vec2(tw*22.,z*1.5),22.)*.6+vnp(vec2(tw*57.,z*3.2),57.)*.4;float s=pow(n,3.6)*4.6;float ln=pow(vnp(vec2(tw*150.,z*.35),150.),9.)*9.;vec3 c=mix(uA*uA,uB*uB,.5+.5*sin(z*.7+a*2.))*s*ss(0.,.35,r)+vec3(1.,.95,.85)*ln*ss(.02,.5,r);c+=mix(uB,vec3(1.),.6)*.035/(r*r+.012)*uK;o=vec4(c*uK,uK);}`, 'warp');
  // ------- creatures and painted sprites
  P.spr = prog(HEAD + `layout(location=0) in vec2 aP;layout(location=1) in vec2 aU;layout(location=2) in vec4 aC;layout(location=3) in vec4 aF;uniform vec4 uView;out vec2 u;out vec4 c;flat out vec4 fl;out vec2 w;
void main(){u=aU;c=aC;fl=aF;w=aP;vec2 p=(aP-uView.xy)/uView.zw*2.-1.;gl_Position=vec4(p.x,-p.y,0,1);}`,
  `in vec2 u;in vec4 c;flat in vec4 fl;in vec2 w;out vec4 o;uniform sampler2D uA,uB,uC;uniform vec4 uL[8];uniform vec4 uLC[8];uniform float uLight,uDark,uT;uniform vec3 uAcc;
// c: tint rgb + amount; fl: flash, alpha, frost, sheet*85/255
void main(){int k=int(fl.w*3.+.5);
 if(k==2){vec4 t=texture(uC,u);float a=t.a*fl.y;o=vec4(c.rgb*c.rgb*c.a*4.*a,a);if(fl.z>.5)o=vec4(t.rgb*t.rgb/max(t.a,.02)*fl.y*1.25,a);return;}
 vec4 t=k==0?texture(uA,u):texture(uB,u);float a=t.a;if(a<.01)discard;vec3 b=t.rgb/a;b*=b;
 vec2 e=k==0?vec2(9./1536.,9./1024.):vec2(10./1920.,10./960.);
 float ax,ay,am;if(k==0){ax=textureLod(uA,u+vec2(e.x,0),3.).a-textureLod(uA,u-vec2(e.x,0),3.).a;ay=textureLod(uA,u+vec2(0,e.y),3.).a-textureLod(uA,u-vec2(0,e.y),3.).a;am=textureLod(uA,u,3.6).a;}else{ax=textureLod(uB,u+vec2(e.x,0),3.).a-textureLod(uB,u-vec2(e.x,0),3.).a;ay=textureLod(uB,u+vec2(0,e.y),3.).a-textureLod(uB,u-vec2(0,e.y),3.).a;am=textureLod(uB,u,3.6).a;}
 float lum=dot(b,vec3(.35,.5,.15));vec2 g=vec2(dFdx(lum),dFdy(lum))*vec2(1.,-1.);
 vec3 n=normalize(vec3(-vec2(ax,ay)*1.5-g*2.6,.62));float rim=pow(clamp(1.-am,0.,1.),1.3)*1.7;
 vec3 key=normalize(vec3(-.35,-.75,.55));
 float amb=mix(.62,.95,uLight)*(1.-uDark*.8);vec3 col=b*(amb*(.62+.95*max(0.,dot(n,key)))+.12);col+=b*b*1.1*(1.-uDark*.5);
 col+=(uAcc*.35+vec3(.25,.32,.45))*rim*max(0.,.35-n.y)*.8*(1.-uDark*.8);
 vec3 sl=vec3(0);for(int i=0;i<8;i++){vec4 L=uL[i];if(L.w<=0.)continue;vec2 d=L.xy-w;float r2=dot(d,d)/(L.z*L.z);float at=ss(4.,0.,r2)/(1.+r2*3.);vec3 ld=normalize(vec3(d,L.z*.3));float nd=max(0.,dot(n,ld));sl+=uLC[i].rgb*L.w*at*nd;}
 sl=sl/(1.+sl*.55);col+=sl*(b*2.1+rim*.45);
 col=mix(col,col*c.rgb*2.,c.a);
 if(fl.z>0.){float ic=dot(col,vec3(.4));vec3 fr=vec3(.30,.72,1.)*(.28+ic*1.7)+vec3(.5,.8,1.)*rim*.6;col=mix(col,fr,fl.z*.85);}
 col=mix(col,vec3(1.9,1.75,1.55)*(.3+lum*1.2),fl.x*fl.x*.9)+b*fl.x*1.1;
 a*=fl.y;o=vec4(col*a,a);}`, 'spr');
  // ------- every light, bolt, ring, blade and shard: one instanced batch, shapes drawn by distance
  P.fx = prog(HEAD + `layout(location=0) in vec4 aX;layout(location=1) in vec4 aC;layout(location=2) in vec4 aP;layout(location=3) in float aAdd;uniform vec4 uView;out vec2 q;flat out vec4 c;flat out vec4 p;flat out float ad;flat out vec2 hs;
void main(){vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;q=k;c=vec4(aC.rgb*aC.rgb*1.15,aC.a);p=aP;ad=aAdd;hs=aX.zw;vec2 s=k*aX.zw;float cs=cos(aP.y),sn=sin(aP.y);vec2 w=aX.xy+vec2(s.x*cs-s.y*sn,s.x*sn+s.y*cs);vec2 v=(w-uView.xy)/uView.zw*2.-1.;gl_Position=vec4(v.x,-v.y,0,1);}`,
  NOISE + `in vec2 q;flat in vec4 c;flat in vec4 p;flat in float ad;flat in vec2 hs;out vec4 o;uniform float uT;
float seg(vec2 x,vec2 a,vec2 b){vec2 d=b-a;return length(x-a-d*clamp(dot(x-a,d)/dot(d,d),0.,1.));}
void main(){int k=int(p.x+.5);float r=length(q);float a=0.;vec3 col=c.rgb;float solid=1.-ad;
 if(k==0){a=pow(max(0.,1.-r),2.2);}                                                   // soft light
 else if(k==1){float d=abs(r-(1.-p.z));a=ss(p.z,0.,d);a*=a;}                    // ring, p.z width
 else if(k==2){vec2 x=q*hs;float R=hs.x;float d=length(vec2(x.x,max(0.,abs(x.y)-(hs.y-R))))/R;a=pow(max(0.,1.-d),1.4);float cr=ss(.55,.15,d);col=mix(col*1.9,vec3(1.8),cr*.42);a=max(a,cr)*mix(.25,1.,q.y*-.5+.5);} // bolt, bright head up
 else if(k==3){float d=r*1.35;float core=ss(.62,.40,d),edge=ss(.98,.86,d)-core,halo=pow(max(0.,1.-r),2.);col=mix(c.rgb*1.7,vec3(2.1),ss(.36,.12,d));a=core;o=vec4(col*core*c.a+c.rgb*1.5*ss(.18,.0,abs(d-.60))*c.a+c.rgb*halo*.5*c.a,(core+edge*.85)*c.a);return;} // hostile orb: white heart, colour, dark rim
 else if(k==4){vec2 x=q;float d=max(abs(x.x)*1.9+abs(x.y)*.95,abs(x.x));float core=ss(1.,.62,d);float in_=ss(.62,.2,d);col=mix(c.rgb*1.4,vec3(2.),in_);o=vec4(col*core*c.a,ss(1.,.8,d)*c.a*solid);return;} // shard, long along y
 else if(k==5){ // THE STAR: seething sun. p.z heat, p.w seed
  float an=atan(q.y,q.x)*.15915494;float n=vnp(vec2(an*16.,p.w+uT*2.2-r*5.),16.)*.6+vnp(vec2(an*33.,uT*3.4-r*9.-p.w),33.)*.4;float R=.36;float body=ss(R+.03,R-.05,r);float cor=pow(max(0.,1.-(r-R)/(1.-R)),3.2)*(.45+1.1*n)*step(R*.8,r);float gr=vn(q*7.+vec2(uT*.7,-uT*.5))*.6+vn(q*15.-uT)*.4;float ws=1.75/(1.+dot(c.rgb,vec3(.72)));vec3 hot=ws*(.5+.75*gr)*mix(c.rgb*2.2,vec3(2.3,2.1,1.8),ss(.42,1.12,gr+.62*(1.-r/R)));float ray=pow(max(0.,1.-abs(q.x*q.y)*60.),2.)*pow(max(0.,1.-r),3.)*.8;o=vec4(hot*body*c.a+c.rgb*(cor*1.5+ray*1.8)*ws*.75*c.a,body*c.a);return;}
 else if(k==6){float an=atan(q.y,q.x)+uT*2.;float R=.42;float dark=ss(R+.02,R-.02,r);float disc=ss(.16,.0,abs(r-.56))*(.45+.9*vnp(vec2(an*3.1830989,r*9.-uT*3.),20.));float ph=ss(.035,.0,abs(r-R-.02))*1.8;o=vec4((vec3(1.,.5,.15)*disc*2.2+c.rgb*ph+vec3(1.,.8,.5)*ph*.5)*(1.-dark)+c.rgb*pow(max(0.,1.-r),2.)*.35*(1.-dark),dark);return;} // black sun
 else if(k==7){float d=abs(q.x);float n=vn(vec2(q.y*hs.y*.03-uT*7.,p.w));float w=.32+.12*n;a=ss(1.,.0,d)*.45+ss(w,w*.3,d);col=mix(col,vec3(2.),ss(w*.7,0.,d));a*=ss(1.,.9,abs(q.y));} // beam
 else if(k==8){float d=abs(r-.8);float an=atan(q.y,q.x);float hx=abs(fract(an/1.0472+.5)-.5);a=ss(.13,.0,d)*.8+pow(max(0.,r),5.)*ss(1.,.86,r)*.35;a*=.7+.3*sin(an*6.+uT*3.);} // ward
 else if(k==9){float an=atan(q.y,q.x);float bl=fract(an/6.2831853*3.+p.z);float R=mix(.95,.42,bl);a=ss(R+.03,R-.05,r)*ss(.12,.22,r);col=mix(c.rgb*.5,vec3(1.8),ss(R-.28,R,r));o=vec4(col*a*c.a,a*c.a*.9);return;} // saw / blade wheel
 else if(k==10){vec2 x=vec2(q.x,q.y);float d=length(vec2(x.x*1.0+x.y*x.y*.5-.2,x.y*.52));float e=length(vec2(x.x*1.+x.y*x.y*.75+.22,x.y*.5));a=ss(.52,.44,d)*ss(.44,.52,e);col=mix(c.rgb,vec3(1.9),.35+.4*q.x);o=vec4(col*a*c.a,a*c.a);return;} // crescent blade
 else if(k==11){float an=atan(q.y,q.x);float d=cos(floor(.5+an/1.0471976)*1.0471976-an)*r;float edge=ss(.06,.0,abs(d-.82));float in_=ss(.84,.7,d);o=vec4(c.rgb*(edge*1.6+in_*.22+in_*pow(max(0.,d),4.)*.5)*c.a,in_*.25*c.a);return;} // hexagon
 else if(k==12){float d=r;float hl=ss(.5,.0,length(q-vec2(-.34,-.38)));a=ss(.09,.0,abs(d-.86))*.9+ss(.9,.3,abs(d-.4))*.05+hl*.55+pow(max(0.,1.-abs(d-.7)*2.4),2.)*.22;} // bubble
 else if(k==13){vec2 x=abs(q)*hs;vec2 b=hs-3.;float d=length(max(x-b,0.))-2.4;float in_=ss(.8,-.4,d);float cr=p.z;float cn=vn(q*hs*.16+p.w);float edge=ss(-4.5,.0,d);vec3 st=mix(vec3(.10,.045,.04),vec3(.26,.13,.10),cn+(-q.y)*.35);float lv=ss(.62,.8,vn(q*hs*.11+p.w*3.+uT*.12));st+=c.rgb*(lv*1.1+edge*.75+cr*2.);o=vec4(st*in_*c.a,in_*c.a);return;} // molten brick
 else if(k==14){float an=atan(q.y,q.x);float sw=vnp(vec2(an*1.5915494+r*5.-uT*4.,r*4.),10.);float rm=ss(.14,.0,abs(r-.82));a=rm*1.2+sw*ss(.85,.2,r)*.7;float dk=ss(.85,.75,r);o=vec4(c.rgb*a*c.a,dk*.5*c.a);return;} // portal
 else if(k==15){vec2 x=q*vec2(1.,1.);float d=max(dot(x,vec2(0.,1.)),max(dot(x,vec2(.866,-.5)),dot(x,vec2(-.866,-.5))));float in_=ss(.5,.46,d);float ed=ss(.05,.0,abs(d-.46));float an=atan(q.y,q.x);vec3 sp=.55+.55*cos(vec3(0,2.1,4.2)+an*1.+uT);o=vec4((sp*ed*1.5+sp*in_*.22+vec3(1.)*pow(max(0.,1.-r),3.)*.4)*c.a,in_*.3*c.a);return;} // prism
 else if(k==16){float yy=q.y*.5+.5;float n=vn(vec2(q.x*2.+p.w,yy*3.-uT*3.5));float w=.75*(yy)*(1.-yy*.15);float d=abs(q.x+(n-.5)*.5*(1.-yy))/max(.05,w);a=ss(1.,.2,d)*ss(0.,.25,yy)*ss(1.02,.8,yy);col=mix(c.rgb,vec3(2.,1.6,1.),ss(.55,.0,d)*yy);a*=.55+.7*n;} // flame, base down
 else if(k==17){float yy=q.y*.5+.5;a=(1.-abs(q.x))*pow(yy,1.5);a*=a;} // landing light
 else if(k==18){vec2 x=q*1.12;x.y=-x.y;x.y+=.18;float d=pow(x.x*x.x+x.y*x.y-.36,3.)-x.x*x.x*x.y*x.y*x.y*1.6;float in_=ss(.012,-.012,d);float hl=ss(.34,.0,length(q-vec2(-.26,-.24)));float ed=ss(.035,.0,abs(d));o=vec4((c.rgb*(in_*(.75+.4*(-q.y)))+vec3(1.)*hl*.7*in_+c.rgb*pow(max(0.,1.-r),2.)*.35)*c.a,max(in_,ed*.8)*c.a);return;} // heart
 else if(k==19){float an=atan(q.x,-q.y);float th=p.z*3.14159265*2.-3.14159265;float on=step(an,th);float d=abs(r-.84);float t=ss(.11,.05,d);o=vec4(mix(vec3(.10,.12,.2),c.rgb*1.5,on)*t*c.a,t*.8*c.a);return;} // gauge arc
 else if(k==20){vec2 x=abs(q)*hs;float d=length(vec2(max(0.,x.x-(hs.x-hs.y)),x.y))/hs.y;float in_=ss(1.,.8,d);float on=step(q.x*.5+.5,p.z);o=vec4(mix(vec3(.05,.06,.12),c.rgb,on)*in_*c.a,in_*.8*c.a);return;} // bar
 else if(k==21){float pt=5.+p.z;float an=atan(q.x,-q.y);float s=cos(mod(an,6.2831853/pt)-3.14159265/pt);float R=mix(.92,.40,pow(abs(s),.7));a=ss(R,R-.12,r);col=mix(c.rgb,vec3(1.8),ss(.5,0.,r));o=vec4(col*a*c.a,a*c.a*solid);return;} // glyph star
 else if(k==22){float d=abs(r-.72);a=ss(.28,.0,d);a*=a;float an=atan(q.y,q.x);a*=.55+.65*vnp(vec2(an*3.9788736,uT*2.+p.w),25.);col=mix(col,vec3(1.7),ss(.08,0.,d)*.7);} // hoop
 else if(k==23){float d=abs(q.x)+abs(q.y);float in_=ss(1.,.9,d);float f=step(0.,q.x)*.35+step(0.,-q.y)*.35;o=vec4((c.rgb*(.55+f)+vec3(1.)*ss(.12,.0,abs(d-.93))*.7)*in_*c.a,in_*c.a);return;} // gem
 else if(k==24){float yy=q.y;float bell=.45+.4*ss(-.6,.75,yy)+.12*ss(.6,.85,yy);float in_=step(abs(q.x),bell)*ss(-.86,-.8,yy)*ss(.86,.8,yy);float sh_=1.-abs(q.x+.18)/bell;vec3 g=c.rgb*(.25+1.05*pow(max(0.,sh_),1.6))+vec3(1.,.95,.8)*ss(.12,.0,abs(q.x+.24))*.55;g*=1.-.35*ss(.05,.0,abs(yy-.52));float cl=ss(.16,.1,length(q-vec2(p.z*.25,.88)));o=vec4((g*in_+c.rgb*.7*cl)*c.a,max(in_,cl)*c.a);return;} // bell
 o=vec4(col*a*c.a,a*c.a*solid);}`, 'fx');
  // ------- particles: born once on the CPU, everything after is arithmetic on the GPU
  P.part = prog(HEAD + `layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 aC;layout(location=3) in vec4 a2;uniform vec4 uView;uniform float uT;out vec2 q;flat out vec4 c;flat out float k;
void main(){float t=uT-a1.x,L=a1.y;float u=t/L;vec2 v=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;q=v;k=a2.z;if(u<0.||u>=1.){gl_Position=vec4(9.);return;}
float dr=max(a1.w,.01),e=exp(-dr*t);vec2 p=a0.xy+a0.zw*(1.-e)/dr+vec2(0.,a2.x)*t*t*.5;vec2 vel=a0.zw*e+vec2(0.,a2.x)*t;float sw=a2.w;p.x+=sin(t*4.+a0.y)*sw;float s=a1.z*(k>1.5?(.35+u*1.5):(1.-u*u));float sp=length(vel);vec2 d=sp>1.?vel/sp:vec2(0.,1.);float st=k>1.5?1.:1.+min(sp*a2.y,9.);vec2 w=p+d*v.y*s*st+vec2(-d.y,d.x)*v.x*s;
c=vec4(aC.rgb*aC.rgb*aC.a*4.,k>1.5?(1.-u)*(1.-u):1.-u*u*u);vec2 z=(w-uView.xy)/uView.zw*2.-1.;gl_Position=vec4(z.x,-z.y,0,1);}`,
  `in vec2 q;flat in vec4 c;flat in float k;out vec4 o;void main(){float r=length(q);if(k>1.5){float a=pow(max(0.,1.-r),1.5);o=vec4(c.rgb*a*c.a,0.);return;}float a=max(0.,1.-r);if(k>.5){float d=abs(q.x)+abs(q.y)*.7;a=ss(1.,.5,d);o=vec4((c.rgb+.4*ss(.5,.0,d))*a*c.a,a*c.a*.6);return;}a*=a;o=vec4(mix(c.rgb,vec3(1.5),a*a*.5)*a*c.a,0.);}`, 'part');
  // ------- fluid
  P.splat = prog(HEAD + `layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;uniform vec2 uField;out vec2 q;flat out vec4 c;void main(){vec2 v=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;q=v;c=a1;vec2 p=(a0.xy+v*a0.z)/uField;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);}`,
  `in vec2 q;flat in vec4 c;out vec4 o;uniform float uRad;void main(){float a=exp(-dot(q,q)*4.)-.018;if(a<=0.)discard;vec3 v=c.rgb*a;if(uRad>0.)v.xy+=vec2(q.x,-q.y)*c.a*a;o=vec4(v,0.);}`, 'splat');
  const F = 'in vec2 uv;out vec4 o;uniform sampler2D uS,uV;uniform vec2 uTx;uniform float uDt,uK;';
  P.adv = prog(TRI, F + 'uniform vec2 uField;uniform vec2 uWind;void main(){vec2 v=texture(uV,uv).xy+uWind;vec2 p=uv-v/uField*uDt;o=texture(uS,p)*uK;}', 'adv');
  P.curl = prog(TRI, F + 'void main(){float l=texture(uV,uv-vec2(uTx.x,0)).y,r=texture(uV,uv+vec2(uTx.x,0)).y,b=texture(uV,uv-vec2(0,uTx.y)).x,t=texture(uV,uv+vec2(0,uTx.y)).x;o=vec4(.5*(r-l-t+b),0,0,1);}', 'curl');
  P.vort = prog(TRI, F + 'void main(){float l=texture(uS,uv-vec2(uTx.x,0)).x,r=texture(uS,uv+vec2(uTx.x,0)).x,b=texture(uS,uv-vec2(0,uTx.y)).x,t=texture(uS,uv+vec2(0,uTx.y)).x,c=texture(uS,uv).x;vec2 f=vec2(abs(t)-abs(b),abs(r)-abs(l));f=f/(length(f)+1.)*uK*c;f.y=-f.y;o=vec4(clamp(texture(uV,uv).xy+f*uDt,-900.,900.),0,1);}', 'vort');
  P.div = prog(TRI, F + 'void main(){float l=texture(uV,uv-vec2(uTx.x,0)).x,r=texture(uV,uv+vec2(uTx.x,0)).x,b=texture(uV,uv-vec2(0,uTx.y)).y,t=texture(uV,uv+vec2(0,uTx.y)).y;o=vec4(.5*(r-l+t-b),0,0,1);}', 'div');
  P.prs = prog(TRI, F + 'void main(){float l=texture(uS,uv-vec2(uTx.x,0)).x,r=texture(uS,uv+vec2(uTx.x,0)).x,b=texture(uS,uv-vec2(0,uTx.y)).x,t=texture(uS,uv+vec2(0,uTx.y)).x;o=vec4((l+r+b+t-texture(uV,uv).x)*.25,0,0,1);}', 'prs');
  P.grad = prog(TRI, F + 'void main(){float l=texture(uS,uv-vec2(uTx.x,0)).x,r=texture(uS,uv+vec2(uTx.x,0)).x,b=texture(uS,uv-vec2(0,uTx.y)).x,t=texture(uS,uv+vec2(0,uTx.y)).x;o=vec4(texture(uV,uv).xy-vec2(r-l,t-b)*.5,0,1);}', 'grad');
  // ------- bloom + final
  P.down = prog(TRI, 'in vec2 uv;out vec4 o;uniform sampler2D uS;uniform vec2 uTx;uniform float uPre;void main(){vec3 c=texture(uS,uv+uTx*vec2(-1,-1)).rgb+texture(uS,uv+uTx*vec2(1,-1)).rgb+texture(uS,uv+uTx*vec2(-1,1)).rgb+texture(uS,uv+uTx*vec2(1,1)).rgb;c*=.25;if(uPre>0.){c=min(c,vec3(9.));float l=max(c.r,max(c.g,c.b));c*=ss(.55,1.35,l);}o=vec4(c,1.);}', 'down');
  P.up = prog(TRI, 'in vec2 uv;out vec4 o;uniform sampler2D uS;uniform vec2 uTx;uniform float uK;void main(){vec3 c=texture(uS,uv+uTx*vec2(-1,-1)).rgb+texture(uS,uv+uTx*vec2(1,-1)).rgb+texture(uS,uv+uTx*vec2(-1,1)).rgb+texture(uS,uv+uTx*vec2(1,1)).rgb;o=vec4(c*.25*uK,1.);}', 'up');
  P.fin = prog(TRI, NOISE + `in vec2 uv;out vec4 o;uniform sampler2D uS,uB,uR;uniform vec4 uView;uniform vec4 uW[6];uniform int uN;uniform float uT,uCA,uCalm,uFlash,uSat,uHurt,uBl;uniform vec3 uFC;uniform vec2 uShk;uniform vec3 uStar;uniform float uRays;
void main(){vec2 w=vec2(uv.x*uView.z+uView.x,(1.-uv.y)*uView.w+uView.y);vec2 d=vec2(0);float br=0.;
 for(int i=0;i<uN;i++){vec4 W=uW[i];vec2 v=w-W.xy;float r=length(v)+.01;float x=(r-W.z)/26.;float k=exp(-x*x)*W.w;d-=v/r*k*13.;br+=k*.05;}
 vec2 u=uv+vec2(d.x,-d.y)/uView.zw+uShk;vec2 cc=(uv-.5)*(uCA*.012)+vec2(d.x,-d.y)/uView.zw*.35;
 vec3 c;if(dot(cc,cc)>1e-8){c=vec3(texture(uS,u+cc).r,texture(uS,u).g,texture(uS,u-cc).b);}else c=texture(uS,u).rgb;
 c+=texture(uB,u).rgb*uBl*(1.+br*4.);c+=c*br;
 if(uRays>0.){vec2 dl=(uStar.xy-uv)*.10;vec2 pp=uv;float j=h21(gl_FragCoord.xy+fract(uT))*.9;vec3 g=vec3(0);pp+=dl*j;float dec=1.;for(int i=0;i<6;i++){g+=texture(uR,pp).rgb*dec;pp+=dl;dec*=.82;}c+=max(vec3(0.),g-.03)*.045*uRays;}
 float l=dot(c,vec3(.3,.55,.15));float dg=ss(.12,.4,c.r-c.g)*ss(.0,.08,c.b-c.g); // danger keeps its pink when the world goes grey
  c=max(vec3(0.),mix(vec3(l)*mix(vec3(.75,.86,1.12),vec3(1.),step(1.,uSat)),c,mix(uSat,1.,dg)*1.12));c*=1.-uCalm*.35;
 c=c*(1.+c*.12)/(1.+c*.62);c=pow(max(c,0.),vec3(1./2.05));
 vec2 q=uv-.5;float vg=1.-dot(q,q)*.62;c*=vg;c=mix(c,vec3(.75,.02,.08),uHurt*ss(.10,.42,dot(q,q)));c=mix(c,uFC,uFlash);
 c+=(h21(gl_FragCoord.xy+fract(uT)*91.)-.5)*.014;o=vec4(c,1.);}`, 'fin');
  P.copy = prog(TRI, 'in vec2 uv;out vec4 o;uniform sampler2D uS;void main(){o=texture(uS,uv);}', 'copy');
}
// ---------------------------------------------------------------- buffers
const SV = 26000, SI = 60000, FXN = 2600, PN = 7000, SPN = 160;
function attrib(loc, n, type, norm, stride, off, dvs) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, type, norm, stride, off); if (dvs) gl.vertexAttribDivisor(loc, 1); }
function buffers() {
  // sprites: x y u v (f32) tint(ub4) flags(ub4) = 24 bytes
  const ab = new ArrayBuffer(SV * 24); sprite = { ab, f: new Float32Array(ab), u: new Uint32Array(ab), ix: new Uint16Array(SI), nv: 0, ni: 0, vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer() };
  gl.bindVertexArray(sprite.vao); gl.bindBuffer(gl.ARRAY_BUFFER, sprite.vb); gl.bufferData(gl.ARRAY_BUFFER, ab.byteLength, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sprite.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, SI * 2, gl.DYNAMIC_DRAW);
  attrib(0, 2, gl.FLOAT, false, 24, 0); attrib(1, 2, gl.FLOAT, false, 24, 8); attrib(2, 4, gl.UNSIGNED_BYTE, true, 24, 16); attrib(3, 4, gl.UNSIGNED_BYTE, true, 24, 20);
  // fx: x y hw hh | r g b a | kind rot p1 p2 | add
  inst = { d: new Float32Array(FXN * 13), n: 0, vao: gl.createVertexArray(), vb: gl.createBuffer() };
  gl.bindVertexArray(inst.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst.vb); gl.bufferData(gl.ARRAY_BUFFER, inst.d.byteLength, gl.DYNAMIC_DRAW); attrib(0, 4, gl.FLOAT, false, 52, 0, 1); attrib(1, 4, gl.FLOAT, false, 52, 16, 1); attrib(2, 4, gl.FLOAT, false, 52, 32, 1); attrib(3, 1, gl.FLOAT, false, 52, 48, 1);
  // particles: x y vx vy | t0 life size drag | color ub4 | gravity stretch kind sway = 13 words
  const pb = new ArrayBuffer(PN * 52); part = { ab: pb, f: new Float32Array(pb), u: new Uint32Array(pb), at: 0, lo: 0, cnt: 0, vao: gl.createVertexArray(), vb: gl.createBuffer(), hi: 0 }; part.f.fill(-99);
  gl.bindVertexArray(part.vao); gl.bindBuffer(gl.ARRAY_BUFFER, part.vb); gl.bufferData(gl.ARRAY_BUFFER, pb, gl.DYNAMIC_DRAW); attrib(0, 4, gl.FLOAT, false, 52, 0, 1); attrib(1, 4, gl.FLOAT, false, 52, 16, 1); attrib(2, 4, gl.UNSIGNED_BYTE, true, 52, 32, 1); attrib(3, 4, gl.FLOAT, false, 52, 36, 1);
  splat = { v: new Float32Array(SPN * 8), d: new Float32Array(SPN * 8), nv: 0, nd: 0, vao: gl.createVertexArray(), vb: gl.createBuffer() };
  gl.bindVertexArray(splat.vao); gl.bindBuffer(gl.ARRAY_BUFFER, splat.vb); gl.bufferData(gl.ARRAY_BUFFER, SPN * 32, gl.DYNAMIC_DRAW); attrib(0, 4, gl.FLOAT, false, 32, 0, 1); attrib(1, 4, gl.FLOAT, false, 32, 16, 1);
  gl.bindVertexArray(null);
}
const pack = (r, g, b, a) => ((clamp(a, 0, 1) * 255) << 24 | (clamp(b, 0, 1) * 255) << 16 | (clamp(g, 0, 1) * 255) << 8 | (clamp(r, 0, 1) * 255)) >>> 0;
G.pack = pack; G.sprite = () => sprite;
// kind, x, y, half width, half height, rotation, colour, alpha, additive, p1, p2
G.fx = (k, x, y, hw, hh, rot, c, a, add = 1, p1 = 0, p2 = 0) => { if (inst.n >= FXN || a <= 0.003) return; const d = inst.d; let i = inst.n++ * 13; d[i++] = x; d[i++] = y; d[i++] = hw; d[i++] = hh; d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i++] = a; d[i++] = k; d[i++] = rot; d[i++] = p1; d[i++] = p2; d[i] = add; };
G.now = 0;
// brightness 0..4 rides the colour's alpha byte
G.p = (x, y, vx, vy, life, size, c, br = 1, drag = 2, grav = 0, stretch = 0.012, kind = 0, sway = 0) => { if (G.q > 1 && Math.random() < 0.5) return; const o = part.at * 13, f = part.f; f[o] = x; f[o + 1] = y; f[o + 2] = vx; f[o + 3] = vy; f[o + 4] = G.now; f[o + 5] = life; f[o + 6] = size; f[o + 7] = drag; part.u[o + 8] = pack(c[0], c[1], c[2], br / 4); f[o + 9] = grav; f[o + 10] = stretch; f[o + 11] = kind; f[o + 12] = sway; part.at = (part.at + 1) % PN; part.cnt = Math.min(PN, part.cnt + 1); part.dirty = (part.dirty | 0) + 1; };
G.vel = (x, y, r, vx, vy, push = 0) => { if (splat.nv >= SPN) return; const o = splat.nv++ * 8, d = splat.v; d[o] = x; d[o + 1] = y; d[o + 2] = r; d[o + 4] = vx; d[o + 5] = -vy; d[o + 6] = 0; d[o + 7] = push * 0.4; if (push > 200) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, q = push * 0.9; G.vel(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4, r * 0.45, Math.cos(a) * q, Math.sin(a) * q, 0); } };
G.dye = (x, y, r, c, k) => { if (r > 48) { for (let i = 0; i < 6; i++) { const a = i * 1.047 + Math.random(), q = r * (0.25 + Math.random() * 0.55); G.dye(x + Math.cos(a) * q, y + Math.sin(a) * q, Math.min(47, r * (0.22 + Math.random() * 0.3)), c, k * (0.4 + Math.random() * 0.8)); } return; } if (splat.nd >= SPN) return; const o = splat.nd++ * 8, d = splat.d; d[o] = x; d[o + 1] = y; d[o + 2] = r; d[o + 4] = c[0] * c[0] * k; d[o + 5] = c[1] * c[1] * k; d[o + 6] = c[2] * c[2] * k; d[o + 7] = 0; };

G.texture = (name, src, mip = true, pre = true) => {
  if (tex[name]) gl.deleteTexture(tex[name].t); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  tex[name] = { t, w: src.width, h: src.height }; return tex[name];
};
G.has = n => !!tex[n]; G.drop = n => { if (tex[n]) { gl.deleteTexture(tex[n].t); delete tex[n]; } };
// ---------------------------------------------------------------- sizes
G.resize = (cssW, cssH, dpr) => {
  G.cssW = cssW; G.cssH = cssH; const full = cssW * cssH * dpr * dpr, cap = [2.0e6, 1.5e6, 1.0e6, 0.62e6][G.q]; const k = Math.min(1, Math.sqrt(cap / full)) * dpr;
  cv.width = Math.round(cssW * k); cv.height = Math.round(cssH * k);
  const s = [0.78, 0.72, 0.72, 0.75][G.q], w = Math.max(64, Math.round(cv.width * s)), h = Math.max(64, Math.round(cv.height * s));
  if (scene) scene.free(); scene = target(w, h, 'hdr'); for (const b of bloom) b.free(); bloom = []; let bw = w >> 1, bh = h >> 1; for (let i = 0; i < 5 && bw > 8 && bh > 8; i++) { bloom.push(target(bw, bh, 'hdr')); bw >>= 1; bh >>= 1; }
  // the field sits centred; the sky fills the rest
  const sc = Math.min(cssW / G.W, cssH / G.H); G.px = sc; G.view = [G.W / 2 - cssW / sc / 2, G.H / 2 - cssH / sc / 2, cssW / sc, cssH / sc];
};
function fluidTargets() { const a = G.H / G.W, w = G.q ? 80 : 104, h = Math.round(w * a), dw = G.q ? 160 : 224, dh = Math.round(dw * a); vel = pair(w, h, 'rg'); prs = pair(w, h, 'r'); div = target(w, h, 'r'); curl = target(w, h, 'r'); dye = pair(dw, dh, 'rgba'); G.fluid = vel.a.ok && dye.a.ok && prs.a.ok; }
G.setQuality = q => { G.q = q; if (vel) { vel.free(); prs.free(); div.free(); curl.free(); dye.free(); vel = null; } if (q < 2 && G.hdr) fluidTargets(); else G.fluid = false; if (G.cssW) G.resize(G.cssW, G.cssH, G.dpr || 1); };

// ---------------------------------------------------------------- passes
let cur; const use = p => { cur = p; gl.useProgram(p.p); }; const U = cur;
const bindT = (unit, t, name) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); if (name && cur.u[name]) gl.uniform1i(cur.u[name], unit); };
const u1 = (n, v) => { const l = cur.u[n]; if (l) gl.uniform1f(l, v); }, u2 = (n, a, b) => { const l = cur.u[n]; if (l) gl.uniform2f(l, a, b); }, u3 = (n, c) => { const l = cur.u[n]; if (l) gl.uniform3f(l, c[0], c[1], c[2]); }, u4 = (n, c) => { const l = cur.u[n]; if (l) gl.uniform4f(l, c[0], c[1], c[2], c[3]); };
const to = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : cv.width, t ? t.h : cv.height); };
const tri = () => { gl.bindVertexArray(vaoN); gl.drawArrays(gl.TRIANGLES, 0, 3); };
function fluid(dt, wind) {
  if (!vel) return; gl.disable(gl.BLEND); const tx = [1 / vel.a.w, 1 / vel.a.h]; dt = Math.min(dt, 0.033);
  const pass = (p, s, v, out, dtt, k) => { use(p); to(out); bindT(0, s, 'uS'); bindT(1, v, 'uV'); u2('uTx', tx[0], tx[1]); u1('uDt', dtt); u1('uK', k); if (p === P.adv) { u2('uField', G.W, G.H); u2('uWind', 0, 0); } tri(); };
  pass(P.adv, vel.a.t, vel.a.t, vel.b, dt, Math.exp(-dt * 0.9)); vel.swap();
  const splats = (arr, n, out, rad) => { if (!n) return; use(P.splat); to(out); u2('uField', G.W, G.H); u1('uRad', rad); gl.bindVertexArray(splat.vao); gl.bindBuffer(gl.ARRAY_BUFFER, splat.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr, 0, n * 8); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); };
  splats(splat.v, splat.nv, vel.a, 1);
  pass(P.curl, vel.a.t, vel.a.t, curl, dt, 1); pass(P.vort, curl.t, vel.a.t, vel.b, dt, 38); vel.swap();
  pass(P.div, vel.a.t, vel.a.t, div, dt, 1); use(P.prs); u2('uTx', tx[0], tx[1]); bindT(1, div.t, 'uV'); gl.uniform1i(cur.u.uS, 0); gl.bindVertexArray(vaoN); for (let i = 0; i < (G.q ? 7 : 12); i++) { to(prs.b); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, prs.a.t); gl.drawArrays(gl.TRIANGLES, 0, 3); prs.swap(); }
  pass(P.grad, prs.a.t, vel.a.t, vel.b, dt, 1); vel.swap();
  use(P.adv); to(dye.b); bindT(0, dye.a.t, 'uS'); bindT(1, vel.a.t, 'uV'); u1('uDt', dt); u1('uK', Math.exp(-dt * 1.7)); u2('uField', G.W, G.H); u2('uWind', wind, -34); tri(); dye.swap(); splats(splat.d, splat.nd, dye.a, 0);
  splat.nv = splat.nd = 0;
}
let fxFrom = 0;
G.flushFx = () => { const n = inst.n - fxFrom; if (n <= 0) return; use(P.fx); u4('uView', G.vw); u1('uT', G.time); gl.bindVertexArray(inst.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst.vb); gl.bufferData(gl.ARRAY_BUFFER, inst.d.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst.d, 0, inst.n * 13); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, inst.n); G.shapes += inst.n; inst.n = 0; };
G.flushSprites = (sheet, E) => {
  if (!sprite.ni) return; use(P.spr); u4('uView', G.vw); bindT(0, (tex[sheet] || tex.blank).t, 'uA'); bindT(1, (tex.ships || tex.blank).t, 'uB'); bindT(2, (tex.glyph || tex.blank).t, 'uC'); gl.uniform4fv(cur.u.uL, G.lights); gl.uniform4fv(cur.u.uLC, G.lightCol); u1('uLight', E.light); u1('uDark', E.dark); u1('uT', G.time); u3('uAcc', E.acc);
  gl.bindVertexArray(sprite.vao); gl.bindBuffer(gl.ARRAY_BUFFER, sprite.vb); gl.bufferData(gl.ARRAY_BUFFER, sprite.ab.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sprite.f, 0, sprite.nv * 6); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, SI * 2, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, sprite.ix, 0, sprite.ni);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawElements(gl.TRIANGLES, sprite.ni, gl.UNSIGNED_SHORT, 0); sprite.nv = sprite.ni = 0;
};
G.flushParticles = () => {
  if (!part.cnt) return; gl.bindVertexArray(part.vao); gl.bindBuffer(gl.ARRAY_BUFFER, part.vb);
  if (part.dirty) { const n = Math.min(part.dirty, PN), s = (part.at - n + PN) % PN; if (s + n <= PN) gl.bufferSubData(gl.ARRAY_BUFFER, s * 52, part.f, s * 13, n * 13); else { gl.bufferSubData(gl.ARRAY_BUFFER, s * 52, part.f, s * 13, (PN - s) * 13); gl.bufferSubData(gl.ARRAY_BUFFER, 0, part.f, 0, (n - (PN - s)) * 13); } part.dirty = 0; }
  use(P.part); u4('uView', G.vw); u1('uT', G.now); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, part.cnt);
};
// one glyph / painted quad into the sprite batch
G.quad = (sheet, x, y, hw, hh, u0, v0, u1_, v1, tint, flags, rot = 0, skew = 0) => { const s = sprite; if (s.nv + 4 > SV) return; const c = Math.cos(rot), n = Math.sin(rot); for (let i = 0; i < 4; i++) { const a = i & 1 ? 1 : -1, b = i & 2 ? 1 : -1, X = a * hw + b * skew, Y = b * hh, o = (s.nv + i) * 6; s.f[o] = x + X * c - Y * n; s.f[o + 1] = y + X * n + Y * c; s.f[o + 2] = i & 1 ? u1_ : u0; s.f[o + 3] = i & 2 ? v1 : v0; s.u[o + 4] = tint; s.u[o + 5] = flags; } const k = s.nv, j = s.ni; s.ix[j] = k; s.ix[j + 1] = k + 1; s.ix[j + 2] = k + 2; s.ix[j + 3] = k + 1; s.ix[j + 4] = k + 3; s.ix[j + 5] = k + 2; s.nv += 4; s.ni += 6; };

// E: everything about the frame's mood. draw(): the caller fills batches and flushes in order.
G.frame = (dt, E, draw) => {
  if (gl.isContextLost()) return; G.time = E.time; G.vw = G.view; G.shapes = 0;
  if (G.fluid) fluid(dt, E.wind || 0); else splat.nv = splat.nd = 0;
  gl.disable(gl.BLEND); to(scene);
  const pl = tex[E.plate];
  if (pl) {
    use(P.bg); u4('uView', G.view); u2('uField', G.W, G.H); const va = G.view[2] / G.view[3], pa = pl.w / pl.h, z = E.zoom; let cw = 1, ch = 1; if (va < pa) cw = va / pa; else ch = pa / va; cw /= z; ch /= z; gl.uniform4f(cur.u.uCrop, (1 - cw) / 2, (1 - ch) * 0.62, cw, ch);
    bindT(0, pl.t, 'uPlate'); u1('uDyeOn', G.fluid ? 1 : 0); bindT(1, G.fluid ? dye.a.t : pl.t, 'uDye'); bindT(2, G.fluid ? vel.a.t : pl.t, 'uVel'); u1('uT', E.time); u1('uLight', E.light); u1('uDark', E.dark); u1('uFly', E.fly); u1('uHush', E.hush || 0); u3('uDeep', E.deep); u3('uGlow', E.glow); u3('uAcc', E.acc); u2('uPar', E.parX, E.parY); gl.uniform4fv(cur.u.uL, G.lights); gl.uniform4fv(cur.u.uLC, G.lightCol); tri();
  } else { gl.clearColor(0.004, 0.006, 0.014, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  if (E.warp > 0.001) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.warp); u1('uT', E.time); u1('uK', E.warp); u1('uAsp', G.view[2] / G.view[3]); u3('uA', E.acc); u3('uB', E.glow); tri(); }
  draw();
  gl.disable(gl.BLEND);
  // bloom
  use(P.down); let src = scene; const nb = G.q > 1 ? Math.min(4, bloom.length) : bloom.length; for (let i = 0; i < nb; i++) { to(bloom[i]); bindT(0, src.t, 'uS'); u2('uTx', 0.5 / bloom[i].w, 0.5 / bloom[i].h); u1('uPre', i ? 0 : 1); tri(); src = bloom[i]; }
  use(P.up); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = nb - 1; i > 0; i--) { to(bloom[i - 1]); bindT(0, bloom[i].t, 'uS'); u2('uTx', 0.8 / bloom[i].w, 0.8 / bloom[i].h); u1('uK', 0.86); tri(); } gl.disable(gl.BLEND);
  use(P.fin); to(null); bindT(0, scene.t, 'uS'); bindT(1, bloom[0].t, 'uB'); bindT(2, bloom[Math.min(2, nb - 1)].t, 'uR'); u4('uView', G.view); gl.uniform4fv(cur.u.uW, G.waves); gl.uniform1i(cur.u.uN, G.nWaves); u1('uT', E.time); u1('uCA', E.ca); u1('uCalm', E.calm); u1('uSat', E.sat); u1('uFlash', E.flash); u3('uFC', E.flashC); u1('uHurt', E.hurt); u1('uBl', E.bloom); u2('uShk', E.shx / G.view[2], E.shy / G.view[3]); gl.uniform3f(cur.u.uStar, (E.sx - G.view[0]) / G.view[2], 1 - (E.sy - G.view[1]) / G.view[3], 0); u1('uRays', G.q > 0 ? 0 : E.rays); tri();
};
})();
