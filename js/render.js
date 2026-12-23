'use strict';
/* Renderer: scene -> aura feedback -> bloom -> manga-style composite. */
const R = {
  scale: 1, maxScale: 1, w: 1, h: 1, slow: 0, fast: 0,
  fx: {                                  // screen effects, decayed every frame
    ab: 0, rad: 0, radC: [.5, .5], spd: 0, spdC: [.5, .5], imp: 0, inv: 0,
    impA: v3(.02, .02, .03), impB: v3(1, .98, .94),
    flash: 0, flashC: v3(1, 1, 1), sat: 1, fade: 0, dark: 0,
    cut: 0, cutA: 0, cutP: [.5, .5], cutL: 0, bars: 0
  },
  waves: [],
  sun: { d: v3(0, .3, -1), c: v3(1, .8, .5), k: 0 }     // what the light shafts come from
};

R.init = canvas => {
  const r = R.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false });
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.autoClear = false;
  r.setPixelRatio(1);
  R.scene = new THREE.Scene();
  R.cam = new THREE.PerspectiveCamera(40, 1, .1, 400);
  R.scene.add(R.cam);
  const gl = r.getContext();
  R.half = (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) ? THREE.HalfFloatType : THREE.UnsignedByteType;
  R.touch = matchMedia('(pointer:coarse)').matches;
  R.maxScale = Math.min(window.devicePixelRatio || 1, R.touch ? 1.4 : 1.5);
  R.scale = R.maxScale;

  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, Object.assign({ type: R.half, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, o));
  R.sceneRT = rt({ depthBuffer: true, samples: R.touch ? 2 : 4 });
  R.bl = [0, 1, 2, 3, 4].map(() => rt());
  R.bu = [0, 1, 2, 3].map(() => rt());
  R.maskRT = rt();
  R.auraA = rt(); R.auraB = rt(); R.rayA = rt(); R.rayB = rt();
  R.sm = [0, 1].map(() => { const n = R.touch ? 1024 : 1536, t = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); return t; });
  R.smCam = new THREE.OrthographicCamera(-1.55, 1.55, 1.55, -1.55, .5, 7.5);

  // one fullscreen triangle, reused for every pass
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  R.tri = g;
  R.quad = new THREE.Mesh(g); R.quad.frustumCulled = false;
  R.qs = new THREE.Scene(); R.qs.add(R.quad);
  R.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const VS = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  R.VS = VS;
  const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });

  R.mDown = mat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float th;
  void main(){vec3 c=texture2D(t,vUv).rgb*.25;
   c+=(texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px).rgb)*.1875;
   if(th>0.){c=min(c,vec3(5.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th+.5,l);}
   gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
  R.mUp = mat(`varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float k;
  void main(){vec3 c=vec3(0.);
   for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+px*vec2(x,y)).rgb*w;}
   gl_FragColor=vec4(c/16.*k+texture2D(b,vUv).rgb,1.);}`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });

  /* light shafts: march toward the moon through the bright-pass image, so anything in front of it cuts the beam */
  R.mRay = mat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 L;uniform float asp;
  void main(){vec2 d=L-vUv;float s=0.,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
   for(int i=0;i<18;i++){vec2 q=vUv+d*((float(i)+j)/18.);vec2 e=(q-L)*vec2(asp,1.);vec2 b=step(vec2(0.),q)*step(q,vec2(1.));s+=dot(texture2D(t,q).rgb,vec3(.34))*exp(-dot(e,e)*9.)*b.x*b.y;}
   float r=length((vUv-L)*vec2(asp,1.));gl_FragColor=vec4(vec3(min(s/18.,1.2)*exp(-r*1.1)*smoothstep(.05,.36,r)),1.);}`, { t: { value: null }, L: { value: new THREE.Vector2() }, asp: { value: 1 } });

  /* Aura feedback: last frame's density is carried upward through noise, then
     topped up from the fighters' silhouettes. Red = fighter 1, green = fighter 2. */
  R.mAura = mat(G_NOISE + `varying vec2 vUv;uniform sampler2D tP,tM;uniform vec4 a0,a1;uniform vec2 o0,o1;uniform float uT,dt,asp;
  float one(vec4 a,vec2 o,int c,float sd){
   float s=max(a.x,.01);vec2 m=vec2(vUv.x*asp,vUv.y)/s;
   float n=fbm2(m*1.7+vec2(sd,-uT*2.6)),n2=fbm2(m*3.6+vec2(sd+9.,-uT*4.1));
   vec2 fl=vec2((n-.5)*2.6+(n2-.5)*1.6,1.+n*1.1)*a.z*s*dt;fl.x/=asp;
   vec2 q=vUv-o-fl;float e=s*.018;vec2 ex=vec2(e/asp,0.),ey=vec2(0.,e);
   vec4 p=texture2D(tP,q)*.4+(texture2D(tP,q+ex)+texture2D(tP,q-ex)+texture2D(tP,q+ey)+texture2D(tP,q-ey))*.15;
   float w=s*(.03+.075*a.y);float mk=0.;
   for(int i=0;i<8;i++){float g=float(i)*.7854;vec4 t=texture2D(tM,vUv+vec2(cos(g)/asp,sin(g))*w);mk=max(mk,c==0?t.r:t.g);}
   vec4 t0=texture2D(tM,vUv);mk=max(mk*.8,c==0?t0.r:t0.g);
   float pv=c==0?p.r:p.g;
   return clamp(max(pv*a.w-dt*.12,mk*a.y),0.,1.6);}
  void main(){gl_FragColor=vec4(one(a0,o0,0,3.),one(a1,o1,1,41.),0.,1.);}`, {
    tP: { value: null }, tM: { value: null }, a0: { value: new THREE.Vector4(.1, 0, 1, .9) }, a1: { value: new THREE.Vector4(.1, 0, 1, .9) },
    o0: { value: new THREE.Vector2() }, o1: { value: new THREE.Vector2() }, uT: U.uT, dt: { value: .016 }, asp: { value: 1 }
  });

  R.mFinal = mat(G_NOISE + `varying vec2 vUv;uniform sampler2D tS,tB,tM,tA,tR;uniform vec2 uRes;uniform float uT,uBt,aa;uniform vec3 sunC;
  uniform vec4 w0,w1,w2,w3;uniform vec4 cut;uniform float cutL;uniform vec3 rad,spd;uniform float ab,imp,inv,sat,fade,dark,bars;
  uniform vec3 iA,iB;uniform vec4 fl;uniform float iv;
  float asp;
  vec2 wv(vec2 uv,vec4 w){if(w.w==0.)return vec2(0.);vec2 d=(uv-w.xy)*vec2(asp,1.);float l=length(d)+1e-4;
   float k=w.w>0.?exp(-pow((l-w.z)*16.,2.))*w.w*smoothstep(.07,.19,l):w.w*exp(-l*l/(w.z*w.z));return d/l/vec2(asp,1.)*k;}
  vec3 S(vec2 p){return texture2D(tS,p).rgb;}
  vec3 TM(vec3 c){return c/(1.+max(max(c.r,max(c.g,c.b))-1.,0.)*.55);}
  const vec3 LW=vec3(.35,.5,.15);float LM(vec2 p){return dot(min(TM(S(p)),1.),LW);}
  void main(){asp=uRes.x/uRes.y;vec2 uv=vUv;
   float cl=0.;
   if(cut.w!=0.||cutL>0.){vec2 t=vec2(cos(cut.z),sin(cut.z)),n=vec2(-t.y,t.x);vec2 d=(uv-cut.xy)*vec2(asp,1.);float s=dot(d,n),al=dot(d,t);
     uv-=t/vec2(asp,1.)*sign(s)*cut.w;uv-=n/vec2(asp,1.)*sign(s)*abs(cut.w)*.25;
     float wd=.012*cutL*(1.-smoothstep(.2,1.3,abs(al)))+abs(cut.w)*.25;cl=1.-smoothstep(wd*.6,wd+.0008,abs(s));if(cutL<=0.)cl*=step(.0005,abs(cut.w));}
   uv-=wv(uv,w0)+wv(uv,w1)+wv(uv,w2)+wv(uv,w3);
   // the air over an aura boils
   {vec4 h=texture2D(tA,uv);float hz=clamp(max(h.r,h.g),0.,1.);if(hz>.02){vec4 mq=texture2D(tM,uv);hz*=1.-.85*clamp(max(mq.r,mq.g),0.,1.);vec2 q=vec2(uv.x*asp,uv.y)*24.;uv+=(vec2(vn(q+vec2(0.,-uT*6.)),vn(q*1.2+vec2(7.,-uT*7.)))-.5)*hz*.0085;}}
   vec2 c=uv-.5;vec3 col;
   float A=ab*.0042+dot(c,c)*.0022;
   col=vec3(S(uv-c*A*2.).r,S(uv).g,S(uv+c*A*2.).b);
   // smooth the stair-steps the resolve leaves on bright edges and ink lines
   if(aa>.5&&ab<.3){vec2 px=1./uRes;float a=LM(uv-px),b=LM(uv+px*vec2(1.,-1.)),e=LM(uv+px*vec2(-1.,1.)),d=LM(uv+px),m=dot(min(TM(col),1.),LW);float mn=min(m,min(min(a,b),min(e,d))),mx=max(m,max(max(a,b),max(e,d)));
    if(mx-mn>max(.05,mx*.13)){vec2 dr=vec2((e+d)-(a+b),(a+e)-(b+d));dr=clamp(dr/(min(abs(dr.x),abs(dr.y))+max((a+b+e+d)*.03125,.0078)),-6.,6.)*px;vec3 A1=.5*(TM(S(uv+dr*-.16667))+TM(S(uv+dr*.16667)));vec3 B1=A1*.5+.25*(TM(S(uv-dr*.5))+TM(S(uv+dr*.5)));float lb=dot(min(B1,1.),LW);col=lb<mn||lb>mx?A1:B1;}}
   if(rad.z>.001){vec2 d=(uv-rad.xy);vec4 mq=texture2D(tM,uv);float bz=rad.z*.55*smoothstep(.16,.46,length(d*vec2(asp,1.)))*(1.-smoothstep(.2,.6,max(mq.r,mq.g)));if(bz>.001){vec3 s=col;for(int i=1;i<8;i++)s+=S(uv-d*bz*float(i)/8.);col=s/8.;}}
   vec3 bl=texture2D(tB,uv).rgb;col+=bl*(.42+uBt*.10);col+=texture2D(tR,vUv).r*sunC;
   // filmic-ish shoulder keeps hot colours saturated
   col=col/(1.+max(max(col.r,max(col.g,col.b))-1.,0.)*.55);
   vec2 sd=(vUv-spd.xy)*vec2(asp,1.);float an=atan(sd.y,sd.x),ln=length(sd);
   float ft=floor(uT*18.);
   float sl=vn(vec2(an*26.,ft*7.3))*.6+vn(vec2(an*71.,ft*3.1))*.4;
   float sm=smoothstep(.62-.16*spd.z,.7,sl)*smoothstep(.34,.95,ln+(sl-.5)*.5);
   col=mix(col,vec3(1.,.98,.94),sm*clamp(spd.z,0.,1.)*.75);
   float L=dot(col,vec3(.35,.5,.15));
   vec3 gr=clamp(col,0.,1.);gr=mix(gr,gr*gr*(3.-2.*gr),.26);col=mix(gr,col,smoothstep(.85,1.15,L));col+=vec3(-.010,.002,.014)*(1.-smoothstep(0.,.35,L));col*=mix(vec3(1.),vec3(1.035,1.0,.965),smoothstep(.35,.9,L));
   col=mix(vec3(L),col,sat);
   if(dark>.01){vec4 mq=texture2D(tM,uv);col*=1.-dark*.86*(1.-.86*smoothstep(.35,.7,max(mq.r,mq.g)));}
   /* impact frame: ink silhouettes of both fighters over torn speed rays */
   if(imp>.01){vec4 mq=texture2D(tM,uv);float mk=smoothstep(.42,.58,max(mq.r,mq.g));
     vec2 hp=mat2(.8,.6,-.6,.8)*gl_FragCoord.xy/(uRes.y/120.);float dt=length(fract(hp)-.5);
     float ns=vn(vec2(an*40.,ft))*.6+vn(vec2(an*110.,ft*2.))*.4;float bg=max(step(.62,ns+smoothstep(.30,1.05,ln)*.46-.10),step(dt,smoothstep(.45,1.1,ln)*.42));
     float sp=step(ln,.05+.10*pow(vn(vec2(an*5.,ft*1.7)),2.));
     float v;
     if(iv<-.5){v=mix(1.-bg,sp,mk);v=mix(v,1.-v,inv);}
     else{ // the one who strikes is solid ink with a white edge; the one who is struck stays drawn, white with ink shadows
      v=mix(1.-bg,bg,inv);v=mix(v,1.,step(ln,.035+.06*pow(vn(vec2(an*5.,ft*1.7)),2.)));
      float am=iv<.5?mq.g:mq.r,bm=iv<.5?mq.r:mq.g,ca=0.,cb=0.;for(int i=0;i<12;i++){float g=float(i)*.5236;vec2 o=vec2(cos(g)/asp,sin(g));vec4 t=texture2D(tM,uv+o*.0095);ca=max(ca,iv<.5?t.g:t.r);cb=max(cb,iv<.5?t.r:t.g);}
      float sl=dot(min(TM(S(uv)),1.),LW);am=smoothstep(.42,.58,am);bm=smoothstep(.42,.58,bm);ca=smoothstep(.42,.58,ca);cb=smoothstep(.42,.58,cb);
      v=mix(v,0.,cb);v=mix(v,1.,ca*(1.-bm));v=mix(v,smoothstep(.30,.36,sl),bm);v=mix(v,smoothstep(.78,.84,sl)*.0,am);}
     col=mix(col,mix(iA,iB,v),imp);}
   col=mix(col,vec3(1.35),cl);
   col=mix(col,fl.rgb,fl.a);
   vec2 q=vUv-.5;col*=1.-smoothstep(.10,.62,dot(q,q))*.62*(1.-imp);
   col+=(h21(gl_FragCoord.xy+fract(uT)*91.)-.5)*.022;
   float by=min(vUv.y,1.-vUv.y);col*=step(bars*.1,by);
   col*=1.-fade;
   gl_FragColor=vec4(col,1.);}`, {
    tS: { value: null }, tB: { value: null }, tM: { value: null }, tA: { value: null }, tR: { value: null }, aa: { value: 1 }, sunC: { value: v3() }, uRes: { value: new THREE.Vector2() }, uT: U.uT, uBt: U.uBt,
    w0: { value: new THREE.Vector4() }, w1: { value: new THREE.Vector4() }, w2: { value: new THREE.Vector4() }, w3: { value: new THREE.Vector4() },
    cut: { value: new THREE.Vector4() }, cutL: { value: 0 }, rad: { value: v3() }, spd: { value: v3() },
    ab: { value: 0 }, imp: { value: 0 }, inv: { value: 0 }, sat: { value: 1 }, fade: { value: 0 }, dark: { value: 0 }, bars: { value: 0 },
    iA: { value: R.fx.impA }, iB: { value: R.fx.impB }, fl: { value: new THREE.Vector4() }, iv: { value: -1 }
  });
  R.resize();
};

R.resize = () => {
  const cw = Math.max(2, window.innerWidth), ch = Math.max(2, window.innerHeight);
  const w = R.w = Math.max(2, Math.round(cw * R.scale)), h = R.h = Math.max(2, Math.round(ch * R.scale));
  R.r.setSize(w, h, false);
  R.sceneRT.setSize(w, h);
  let bw = w, bh = h;
  for (let i = 0; i < 5; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); R.bl[i].setSize(bw, bh); if (i < 4) R.bu[i].setSize(bw, bh); }
  R.rayA.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); R.rayB.setSize(Math.max(2, w >> 3), Math.max(2, h >> 3));
  const ah = Math.min(400, h >> 1), aw = Math.max(2, Math.round(ah * w / h));
  R.maskRT.setSize(aw, ah); R.auraA.setSize(aw, ah); R.auraB.setSize(aw, ah);
  R.cam.aspect = cw / ch; R.cam.updateProjectionMatrix();
  U.uRes.value.set(w, h);
};

R.pass = (m, target) => { R.quad.material = m; R.r.setRenderTarget(target); R.r.render(R.qs, R.qc); };

/* Drop or raise the internal resolution to hold the frame rate. */
R.adapt = dt => {
  if (document.hidden || dt > .2) return;
  if (dt > 1 / 45) { R.slow++; R.fast = 0; } else { R.slow = Math.max(0, R.slow - 2); if (dt < 1 / 57) R.fast++; }
  if (R.slow > 50 && R.scale > .5) { R.scale = Math.max(.5, R.scale * .82); R.slow = 0; R.fast = -900; R.resize(); }
  else if (R.slow > 90 && !R.lite) { R.lite = true; R.slow = 0; }          // still slow at the smallest size: drop the per-fighter shadow maps
  else if (R.fast > 900 && R.scale < R.maxScale) { R.scale = Math.min(R.maxScale, R.scale * 1.12); R.fast = -600; R.resize(); }
};

const _pa = v3(), _pb = v3();
/* World point to 0..1 screen space. */
R.toUv = (p, out = _pa) => { out.copy(p).project(R.cam); out.x = out.x * .5 + .5; out.y = out.y * .5 + .5; return out; };

/* A travelling screen ripple (s>0) or a standing lens (s<0). */
R.wave = (p, s = .03, speed = 1.6, life = .45) => { if (R.waves.length > 3) R.waves.shift(); R.waves.push({ p: p.clone(), s, speed, life, t: 0 }); };

/* Each fighter gets a tight shadow map of their own, so sleeves, hair and hands fall across the body. */
R.shadowStep = fighters => {
  const r = R.r, c = R.smCam; r.setClearColor(0, 1);
  fighters.forEach((f, i) => {
    if (!f || !f.vp) return; const u = f.body.fu; if (R.lite) { u.uSOn.value = 0; return; }
    _pb.copy(f.vp); _pb.y += 1.05; c.position.copy(_pb).addScaledVector(U.uL.value, 4); c.up.set(0, 1, 0); c.lookAt(_pb); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.layers.set(3 + i);
    r.setRenderTarget(R.sm[i]); r.clear(); r.render(R.scene, c);
    u.uSMm.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); u.uSM.value = R.sm[i].depthTexture; u.uSOn.value = 1;
  });
};

R.auraStep = (fighters, dt) => {
  const r = R.r, u = R.mAura.uniforms, cam = R.cam;
  cam.layers.set(2);
  r.setRenderTarget(R.maskRT); r.setClearColor(0, 0); r.clear();
  r.render(R.scene, cam);
  cam.layers.set(0); cam.layers.enable(6);
  dt = clamp(dt, .001, .04);
  for (let i = 0; i < 2; i++) {
    const f = fighters[i], a = u['a' + i].value, o = u['o' + i].value;
    if (!f) { a.set(.1, 0, 1, .8); continue; }
    _pb.copy(f.pos); _pb.y += 1;
    const p = R.toUv(_pb, _pa), x = p.x, y = p.y;
    _pb.addScaledVector(cam.up, 1);
    const cy = R.toUv(_pb, _pa).y;
    const s = clamp(Math.abs(cy - y), .02, 1.5);
    if (f.scr) o.set(clamp((x - f.scr[0]) * .8, -.12, .12), clamp((y - f.scr[1]) * .8, -.12, .12)); else o.set(0, 0);
    const cutTo = !f.scr || Math.hypot(x - f.scr[0], y - f.scr[1]) > .3; if (cutTo) o.set(0, 0);
    f.scr = [x, y]; f.scrS = s;
    const pw = f.auraVis * (1 + BT.k * .22);
    a.set(s, pw, 1.1 + pw * 1.9, cutTo ? 0 : Math.pow(lerp(.82, .925, clamp(pw)), dt * 60));     // a camera cut drops the old flame image
  }
  u.dt.value = dt; u.asp.value = cam.aspect;
  u.tP.value = R.auraA.texture; u.tM.value = R.maskRT.texture;
  R.pass(R.mAura, R.auraB);
  const t = R.auraA; R.auraA = R.auraB; R.auraB = t;
};

R.render = dt => {
  const r = R.r, fx = R.fx, F = R.mFinal.uniforms;
  const solo = fx.imp > .5 && fx.impV >= 0; if (solo) R.cam.layers.disable(6); else R.cam.layers.enable(6);
  r.setRenderTarget(R.sceneRT); r.setClearColor(0x05080c, 1); r.clear();
  r.render(R.scene, R.cam);
  // bloom
  let src = R.sceneRT;
  for (let i = 0; i < 5; i++) {
    const m = R.mDown.uniforms; m.t.value = src.texture; m.px.value.set(1 / src.width, 1 / src.height); m.th.value = i ? 0 : .98;
    R.pass(R.mDown, R.bl[i]); src = R.bl[i];
  }
  // light shafts, only while the moon is roughly in view
  { const q = R.sun; R.cam.getWorldDirection(_pb); const fc = _pb.dot(q.d) / q.d.length(), k = R.lite ? 0 : q.k * sstep(.45, .85, fc); F.sunC.value.copy(q.c).multiplyScalar(k); F.tR.value = R.rayB.texture;
    if (k > .01) { const m = R.mRay.uniforms, u = R.toUv(_pb.copy(q.d).multiplyScalar(100).add(R.cam.position)); m.t.value = R.bl[1].texture; m.L.value.set(u.x, u.y); m.asp.value = R.cam.aspect; R.pass(R.mRay, R.rayA); const d = R.mDown.uniforms; d.t.value = R.rayA.texture; d.px.value.set(1 / R.rayA.width, 1 / R.rayA.height); d.th.value = 0; R.pass(R.mDown, R.rayB); } }
  for (let i = 3; i >= 0; i--) {
    const m = R.mUp.uniforms; m.t.value = src.texture; m.b.value = R.bl[i].texture; m.px.value.set(1 / src.width, 1 / src.height); m.k.value = .9;
    R.pass(R.mUp, R.bu[i]); src = R.bu[i];
  }
  F.tS.value = R.sceneRT.texture; F.tB.value = R.bu[0].texture; F.tM.value = R.maskRT.texture; F.tA.value = R.auraA.texture; F.aa.value = R.lite ? 0 : 1; F.uRes.value.set(R.w, R.h);
  for (let i = 0; i < 4; i++) {
    const w = R.waves[i], q = F['w' + i].value;
    if (!w) { q.set(0, 0, 0, 0); continue; }
    const p = R.toUv(w.p);
    if (w.s < 0) q.set(p.x, p.y, w.r * (w.scl || 1), w.s); else q.set(p.x, p.y, .11 + w.t * w.speed, w.s * (1 - w.t / w.life));
  }
  for (const w of R.waves) w.t += dt;
  R.waves = R.waves.filter(w => w.t < w.life);
  F.ab.value = fx.ab; F.rad.value.set(fx.radC[0], fx.radC[1], fx.rad); F.spd.value.set(fx.spdC[0], fx.spdC[1], fx.spd);
  F.imp.value = fx.imp; F.iv.value = fx.impV === undefined ? -1 : fx.impV; F.inv.value = fx.inv; F.sat.value = fx.sat; F.fade.value = fx.fade; F.dark.value = fx.dark; F.bars.value = fx.bars;
  F.fl.value.set(fx.flashC.x, fx.flashC.y, fx.flashC.z, clamp(fx.flash));
  F.cut.value.set(fx.cutP[0], fx.cutP[1], fx.cutA, fx.cut); F.cutL.value = fx.cutL;
  R.pass(R.mFinal, null);
};
