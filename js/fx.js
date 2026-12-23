'use strict';
/* Particles, slash arcs, trails, bolts, beams, craters and aura sheets. */
const FX = { list: [], decals: [], di: 0 };
const PT = { glow: 0, ember: 1, streak: 2, puff: 3, ink: 4, flame: 5, star: 6, petal: 7, blast: 8, leaf: 9, shard: 10 };

FX.init = scene => {
  FX.scene = scene;
  /* ---- particle pool, one instanced draw ---- */
  const N = FX.N = 1500, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  FX.aP = at('iP', 3); FX.aV = at('iV', 3); FX.aA = at('iA', 4); FX.aC = at('iC', 4);
  g.instanceCount = 0; FX.pg = g; FX.ps = [];
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: U.uT },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 iP,iV;attribute vec4 iA,iC;varying vec2 q;varying vec4 c;varying vec2 k;void main(){q=position.xy;c=iC;k=vec2(iA.z,iA.w);
     vec4 mv=viewMatrix*vec4(iP,1.);float s=iA.x;vec2 o;if(iA.z>1.5&&iA.z<2.5){vec3 vv=mat3(viewMatrix)*iV;float l=length(vv.xy);vec2 d=l>.001?vv.xy/l:vec2(1.,0.);o=d*q.x*(s*2.+l*.045)+vec2(-d.y,d.x)*q.y*s*.32;}
     else{float a=iA.y,cs=cos(a),sn=sin(a);o=vec2(cs*q.x-sn*q.y,sn*q.x+cs*q.y)*s;if(iA.z>6.5&&iA.z<7.5||iA.z>8.5)o.y*=.35+.65*abs(sin(a*2.3));}mv.xy+=o;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 q;varying vec4 c;varying vec2 k;uniform float uT;` + G_AA + G_NOISE + `void main(){float r=length(q),a=0.;vec3 o=c.rgb;
     if(k.x<.5){a=pow(max(1.-r,0.),2.2);}
     else if(k.x<1.5){float d=abs(q.x)*1.5+abs(q.y);a=1.-st(.92,d);o=mix(o,vec3(1.8,1.6,1.3),1.-st(.45,d));}
     else if(k.x<2.5){float w=1.-abs(q.x)*.98;w=q.x>0.?w*1.15:w;float e=w*w-abs(q.y)*.95;a=st(.02,e);o=mix(o,vec3(1.9),st(.34,e));}
     else if(k.x>9.5){float d=abs(q.x)*(2.4+q.y*.5)+abs(q.y);a=1.-st(.97,d);o=mix(c.rgb*.55,c.rgb*1.25,st(.0,q.x+q.y*.12));o=mix(o,vec3(1.9),max(st(.80,d),1.-st(.03,abs(q.x+q.y*.12)))*.8);gl_FragColor=vec4(o*a*c.a,a*c.a*.8);return;}
     else if(k.x>8.5){ // a maple leaf, burning in from its edge
       float an=atan(q.x,q.y+.18),l=(.40+.52*pow(abs(cos(an*2.5)),.75))*(1.-.35*step(2.55,abs(an)));float rr=length(q+vec2(0.,.18)),e=rr/l;float n=vn(q*4.+c.r*20.)*.6+vn(q*11.)*.4;a=1.-st(1.,e);float b=e*.55+n*.45+k.y*1.25;a*=1.-st(1.22,b);if(a<.01)discard;o=mix(c.rgb*.62,c.rgb*1.05,st(.42,n));o*=1.-.45*(1.-st(.035,abs(sin(an*2.5))*rr))*step(e,.9);o=mix(o,vec3(1.9,.75,.12),st(1.00,b));o=mix(o,vec3(2.1,1.8,1.1),st(1.13,b));gl_FragColor=vec4(o*a*c.a,a*c.a*.9);return;}
     else if(k.x<3.5||k.x>7.5){ // smoke and fireballs: lit like little clay clouds, eaten from inside as they age
       float sd=c.a*3.+dot(c.rgb,vec3(7.,3.,5.));float n=fbm2(q*1.5+sd+k.y*.7),n2=vn(q*4.2-sd);float e=r+(n-.5)*.58+(n2-.5)*.14;float R=.93;float al=1.-st(R,e);
       if(k.x>7.5)al*=st((k.y*1.45-.42)*.95,vn(q*2.3+sd*2.)*.6+vn(q*5.+sd)*.4);else{e+=k.y*k.y*(.25+.85*vn(vec2(q.x*2.6+sd,q.y*1.5+k.y*1.4)));al=1.-smoothstep(R-.05,R+.02,e);}if(al<.01)discard;
       vec3 nn=normalize(vec3(q+(vec2(n,n2)-.5)*.38,sqrt(max(.05,1.-min(r*r,.95)))));float d=dot(nn,normalize(vec3(-.5,.72,.42)));
       float ln=st(R-.10,e);
       if(k.x>7.5){float h=min(.50,1.05-k.y*1.55)+nn.z*.42-(n-.4)*.9;vec3 sm=c.rgb*.10+vec3(.055,.045,.055);sm*=mix(.62,1.5,st(.18,d));
         o=mix(sm,c.rgb*.72,st(.18,h));o=mix(o,mix(c.rgb,vec3(1.5,1.1,.5)*max(c.r,max(c.g,c.b)),.35)*1.15,st(.42,h));o=mix(o,vec3(1.9,1.7,1.35),st(.80,h));o=mix(o,sm*.4,ln*(1.-st(.3,h)));gl_FragColor=vec4(o*al,al);return;}
       o*=mix(.74,1.,smoothstep(-.10,.10,d));o=mix(o,c.rgb*1.22+.03,smoothstep(.52,.66,d));o=mix(o,c.rgb*.62,ln*.55*(1.-k.y));float fa=c.a*.58*(1.-smoothstep(.25,1.,k.y)*.85);gl_FragColor=vec4(o*al*fa,al*fa);return;}
     else if(k.x<4.5){float n=vn(q*3.+c.a*9.);a=1.-st(.72,r+(n-.5)*.7);gl_FragColor=vec4(vec3(.02,.012,.02)*a*c.a,a*c.a);return;}
     else if(k.x<5.5){vec2 z=q;z.x+=sin(q.y*3.+uT*9.+k.y*5.)*.13*(q.y+1.);z.x*=1.+max(z.y+.25,0.)*1.7;float n=vn(vec2(q.x*2.2,q.y*1.6-uT*3.2)+c.r*9.);float e=length(z*vec2(1.2,.88)+vec2(0.,.12))+(n-.5)*.55+k.y*.75;
       float o1=1.-st(.86,e),o2=1.-st(.62,e),o3=1.-st(.34,e);if(o1<.01)discard;o=mix(c.rgb*.85,mix(c.rgb,vec3(1.5,1.05,.4)*max(c.r,max(c.g,c.b)),.45)*1.1,o2);o=mix(o,vec3(1.9,1.7,1.25),o3);gl_FragColor=vec4(o*o1*c.a,o1*c.a*.62);return;}
     else if(k.x<6.5){vec2 z=abs(q);float f=min(z.x,z.y)*7.+max(z.x,z.y);float g=1.-st(.96,f);vec2 w=abs(mat2(.707,.707,-.707,.707)*q);float f2=min(w.x,w.y)*8.+max(w.x,w.y)*1.9;g=max(g,1.-st(.9,f2));a=g+pow(max(1.-r,0.),3.)*.55;o=mix(o,vec3(2.1),1.-st(.62,f));}
     else{a=1.-st(.8,length(q*vec2(1.,1.9)+vec2(0.,q.x*q.x*.7-.2)));gl_FragColor=vec4(o*a*c.a*(.8+.3*q.x),a*c.a);return;}
     gl_FragColor=vec4(o*a*c.a,0.);}`
  });
  FX.pm = new THREE.Mesh(g, m); FX.pm.frustumCulled = false; FX.pm.renderOrder = 20; scene.add(FX.pm);

  /* ---- flying rubble ---- */
  const b = new Builder(), ico = new THREE.DodecahedronGeometry(1, 0), P = ico.attributes.position, V = [], T = [];
  for (let i = 0; i < P.count; i++) { V.push([P.getX(i) * 1.1, P.getY(i) * .8, P.getZ(i)]); if (i % 3 === 2) T.push([i - 2, i - 1, i]); }
  b.add(V, T, { flat: true, col: () => '#5b6a70', mat: () => [0, 0, 1] });
  FX.rk = new THREE.InstancedMesh(b.geo(false), new THREE.ShaderMaterial({ vertexShader: VS_SKIN(), uniforms: Object.assign(Mats.shared(), Arena.fu), fragmentShader: 'varying vec3 vN,vW,vC,vM;' + G_CEL + 'void main(){gl_FragColor=vec4(cel(vC,normalize(vN),normalize(cameraPosition-vW),vW,vM),1.);}' }), 90);
  FX.rk.frustumCulled = false; FX.rk.count = 0; scene.add(FX.rk); FX.rocks = [];
  FX.rkO = new THREE.InstancedMesh(FX.rk.geometry, Mats.outline(Arena.fu, 1.1), 90); FX.rkO.instanceMatrix = FX.rk.instanceMatrix; FX.rkO.frustumCulled = false; FX.rkO.count = 0; scene.add(FX.rkO);

  { // paving that kicks up around a slam
    const k = new Builder(), F = [[-.42, -.55], [-.50, .08], [-.24, .40], [.10, .54], [.46, .20], [.38, -.55]], V_ = [], T_ = [], n = F.length;
    for (const [z, g_] of [[.085, .90], [-.085, 1]]) for (const [x, y] of F) V_.push([x * g_, y * g_, z]);
    for (let i = 1; i < n - 1; i++) { T_.push([i + 1, i, 0]); T_.push([n, n + i, n + i + 1]); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; T_.push([i, j, n + j], [i, n + j, n + i]); }
    k.add(V_, T_, { flat: true, col: () => '#66757a', mat: () => [0, 0, 1.2] });
    const gs_ = k.geo(false); FX.sb = new THREE.InstancedMesh(gs_, FX.rk.material, 54); FX.sbO = new THREE.InstancedMesh(gs_, FX.rkO.material, 54); FX.sbO.instanceMatrix = FX.sb.instanceMatrix; for (const o of [FX.sb, FX.sbO]) { o.frustumCulled = false; o.count = 0; scene.add(o); } FX.sl = [];
  }

  /* ---- shared effect geometry and materials ---- */
  FX.gArc = new THREE.PlaneGeometry(1, 1, 48, 1); FX.gPl = new THREE.PlaneGeometry(2, 2); FX.gFl = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
  FX.gSp = new THREE.SphereGeometry(1, 40, 28); FX.gCy = new THREE.CylinderGeometry(1, 1, 1, 32, 24, true).translate(0, .5, 0);
  const pre = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  FX.mk = (vs, fs, u, o) => new THREE.ShaderMaterial(Object.assign({}, pre, { vertexShader: vs, fragmentShader: fs, uniforms: Object.assign({ uT: U.uT }, u) }, o));
  const col3 = (a, b_, c) => ({ cA: { value: a.clone() }, cB: { value: b_.clone() }, cC: { value: c.clone() } });
  const VU = 'varying vec2 u;varying vec3 vN,vW;void main(){u=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}';
  FX.VU = VU;

  FX.S = {
    /* brushed crescent: a loaded brush pulled round an arc, dry bristles at the tail, hot along the cutting edge */
    arc: { vs: `uniform vec3 g;uniform float pb;varying vec2 u;void main(){u=uv;float a=(uv.x-.5)*g.x;float w=pow(max(sin(uv.x*3.1416),0.),.92)*(.42+.85*uv.x);float r=g.y-(1.-uv.y)*g.z*w;vec4 mv=modelViewMatrix*vec4(sin(a)*r,0.,cos(a)*r,1.);gl_Position=projectionMatrix*mv;if(pb>0.){vec4 b=projectionMatrix*(mv+vec4(normalize(mv.xyz)*pb,0.));gl_Position.z=b.z/b.w*gl_Position.w;}}`,
      fs: `varying vec2 u;uniform float t,dk,full,fr;uniform vec3 cA,cB,cC;` + G_AA + G_NOISE + `void main(){float x=u.x,y=u.y;float br=vn(vec2(x*2.6+3.,y*24.))*.65+vn(vec2(x*7.,y*58.))*.35;
       float h=min(t*8.,1.3),tl=max(0.,(t-.10)*1.45);float on=1.-st(h,x+(br-.5)*.10);on*=st(0.,x-tl-(br-.5)*.55*smoothstep(.0,.25,tl)-(1.-y)*.10*step(.001,tl));on=mix(on,1.,full);
       float v=y+(br-.5)*.42*(1.-y*.75)-t*.30;float bd=st(.16,v)*on;if(fr>.5)bd*=st(.86,y);if(bd<.01)discard;float ed=1.-st(.975,y);
       float w1=st(.44,v),w2=st(.68,v),w3=st(.865,v+x*.03);vec3 c=mix(cA*.92,mix(cA,cB,.72),w1);c=mix(c,mix(cB,cC,.62),w2);c=mix(c,vec3(1.45,1.42,1.36),w3);
       float ik=(1.-st(.23,v))*.9+(1.-ed);vec3 k=mix(vec3(.02,.0,.015),cC*1.2,(1.-st(.27,v)));k=mix(k,cC*1.35,st(.90,y));c=mix(c,k,dk);c=mix(c,vec3(.03,.008,.02),clamp(ik,0.,1.)*(1.-dk));
       float al=mix(mix(.80,.88,w2),.96,max(clamp(ik,0.,1.),dk));bd*=mix(1.,mix(.26,1.,max(w3,st(.90,y))),smoothstep(.14,.32,t)*(1.-full));gl_FragColor=vec4(c*bd,bd*al);}` },
    /* impact star: clean spikes of uneven length, inked outside, opening from the middle */
    burst: { vs: VU, fs: `varying vec2 u;uniform float t,sd,dr,dw;uniform vec3 cA,cB,cC;` + G_AA + G_NOISE + `
      float lay(vec2 q,float K,float s,float g){float r=length(q),a=atan(q.y,q.x);float x=(a/6.28318+.5)*K+h21(vec2(s,3.));float i=floor(x),f=abs(fract(x)-.5)*2.;float ac=(i+.5-h21(vec2(s,3.)))/K*6.28318-3.14159;i=mod(i,K);
       float w=smoothstep(.34,.66,cos(ac-dr));float L=(.34+.66*pow(h21(vec2(i,s)),1.2))*mix(1.,mix(.46,1.,w),dw)*g;return (1.-r/L)-f*(.68+.32*h21(vec2(i,s+7.)));}
      void main(){vec2 q=u*2.-1.;float r=length(q),fs=floor(sd);float g=min(1.,.55+t*4.5);float v=max(lay(q,11.,fs,g),lay(q,7.,fs+3.,g*.66)+.04);
       v=max(v,1.-r/(.13*g)*(.86+.28*vn(q*9.+sd)))-smoothstep(.30,1.,t)*1.02;if(v<.0)discard;float al=st(0.,v),e=1.-st(.070,v);
       vec3 c=mix(cA,cB,st(.17,v));c=mix(c,mix(cC,vec3(1.25),.35)*1.02,st(.40,v));c=mix(c,vec3(.03,.01,.02),e);gl_FragColor=vec4(c*al,al*mix(.90,1.,e));}` },
    ring: { vs: VU, fs: `varying vec2 u;uniform float t;uniform vec3 cA,cB,cC;` + G_AA + G_NOISE + `void main(){vec2 q=u*2.-1.;float r=length(q),a=atan(q.y,q.x);float e=1.-pow(1.-t,3.);float br=vn(vec2(a*3.,r*34.))*.6+vn(vec2(a*9.+t*3.,r*12.))*.4;
       float w=.20*(1.-t)*(1.-t)+.006;float d=(e*.94-r)/w;float al=st(0.,d)*(1.-st(1.,d+(br-.5)*1.1));al*=st(t*.9-.25,br);
       float w2=w*.35;float d2=(e*.70-r)/w2;float a2=st(0.,d2)*(1.-st(1.,d2))*st(.45+t*.4,br)*.7;vec3 c=mix(cC*1.2,cB,st(.28,d));c=mix(c,cA,st(.62,d));c=mix(c,cB,a2*(1.-al));float A=max(al,a2);if(A<.01)discard;gl_FragColor=vec4(c*A*(1.-t*t),A*.35*(1.-t));}` },
    /* energy sphere: banded fresnel, noise dissolve */
    orb: { vs: `varying vec3 vN,vW,o;uniform float wob;uniform float uT;` + G_NOISE + `void main(){o=position;float n=vn(position.xy*3.+uT*5.)+vn(position.yz*4.-uT*6.);vec4 w=modelMatrix*vec4(position*(1.+(n-1.)*wob),1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fs: `varying vec3 vN,vW,o;uniform float t,uT,hol;uniform vec3 cA,cB,cC;` + G_AA + G_NOISE + `void main(){float f=abs(dot(normalize(vN),normalize(cameraPosition-vW)));float n=fbm(vec2(atan(o.x,o.z)*2.+uT*2.,o.y*3.-uT*3.));
       float v=mix(f,1.-f,hol)+(n-.5)*.5;float dz=t*1.3-.25;vec3 c=mix(cA*.8,cB,st(.40,v));c=mix(c,cC,st(.66,v));c=mix(c,vec3(1.9),st(.92,v)*(1.-hol));float ed=(1.-st(dz+.05,n))*step(.02,t);c=mix(c,cC*1.4,ed*(1.-hol));float al=st(dz,n)*mix(1.,st(.30,v),hol);if(al<.01)discard;gl_FragColor=vec4(c*al,al*mix(.62,.1,hol));}` },
    /* black hole: void core, burning rim, tilted disc */
    hole: { vs: VU, fs: `varying vec2 u;uniform float t,uT;uniform vec3 cA,cB,cC;` + G_NOISE + `void main(){vec2 q=u*2.-1.;float r=length(q),a=atan(q.y,q.x);float R=.36;float sw=fbm(vec2(a*1.6+3./(r+.1)-uT*5.,r*5.));
       float g=smoothstep(1.,.3,r);vec3 c=cA*step(.52,sw+g*.12)*g*1.1+cB*step(.62,sw+g*.14)*g;c+=cC*smoothstep(.05,.0,abs(r-R-.02))*1.7;float k=step(r,R);
       vec2 z=mat2(.94,.34,-.34,.94)*q;float dd=length(z*vec2(1.,5.2));float di=smoothstep(.92,.7,dd)*smoothstep(.40,.46,dd)*(.6+.6*vn(vec2(a*6.-uT*8.,dd*9.)));if(z.y<0.||r>R)c+=mix(cB,cC,.6)*di*1.5;else c+=cB*di*.0;
       c*=1.-k*(1.-step(z.y,0.)*di);float al=max(k,.0);gl_FragColor=vec4(c*t,al*t);}` },
    beam: { vs: `varying vec2 u;varying vec3 vN,vW;uniform float uT,w,len;` + G_NOISE + `void main(){u=uv;float y=uv.y*len;float n=vn(vec2(y*1.1-uT*20.,uv.x*6.))-.5;vec3 p=position;float k=1.-pow(1.-clamp(y/1.5,0.,1.),2.2);p.xz*=w*(k*.90+.12)*(1.+n*.24*k+.06*sin(y*3.-uT*38.));vec4 q=modelMatrix*vec4(p,1.);vW=q.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*q;}`,
      fs: `varying vec2 u;varying vec3 vN,vW;uniform float uT,t,len;uniform vec3 cA,cB,cC;` + G_AA + G_NOISE + `void main(){float f=abs(dot(normalize(vN),normalize(cameraPosition-vW)));float y=u.y*len,x=sqrt(max(0.,1.-f*f));float n=fbm(vec2(u.x*8.,y*.9-uT*15.));float s1=vn(vec2(u.x*26.,y*.30-uT*24.));
       // from the outside in: ragged indigo, blue, pale blue, and a white core a third of the width
       float e=x+(n-.5)*.62*smoothstep(.12,.7,x)+(s1-.5)*.34*x+t*.9;float a1=1.-st(1.0,e),a2=1.-st(.80,e),a3=1.-st(.56,e),a4=1.-st(.30,e);if(a1<.01)discard;
       vec3 c=mix(cA*.34,cA*.95,1.-st(.93,e));c=mix(c,cB*.92,a2);c=mix(c,mix(cB,cC,.45)*1.12,a3);c=mix(c,vec3(1.55,1.6,1.8),a4);
       // three strands wound round the outside, inked on one side
       float h=fract(u.x*3.+y*.17-uT*2.6),g=abs(h-.5)*2.,wd=.13+.05*vn(vec2(y*2.,1.));float hb=(1.-st(wd,g))*(1.-st(.97,e))*st(.24,x),hk=(1.-st(wd+.075,g))*(1.-st(1.,e))*st(.24,x);c=mix(c,cA*.22,(hk-hb)*.9);c=mix(c,mix(cC,vec3(1.3),.5),hb);
       float al=a1*(1.-t*.6);gl_FragColor=vec4(c*al,al*mix(.93,.74,a4));}` },
    /* rising flame column / wall */
    pillar: { vs: VU, fs: `varying vec2 u;uniform float uT,t;uniform vec3 cA,cB,cC;` + G_AA + G_NOISE + `void main(){float y=u.y;float n=fbm(vec2(u.x*12.+vn(vec2(u.x*20.,y*3.-uT*4.))*.7,y*2.0-uT*4.6))+.22*vn(vec2(u.x*44.,y*5.-uT*9.));float v=n*1.22-y*.92+.16-t*1.1+min(t*6.,1.)*.2;
       vec3 c=mix(cA,cB,st(.33,v));c=mix(c,cC,st(.52,v));c=mix(c,vec3(1.8,1.7,1.5),st(.74,v));float al=st(.2,v);float ed=1.-st(.235,v);c=mix(c,cC*1.2,ed*.8);if(al<.01)discard;gl_FragColor=vec4(c*al,al*mix(.42,.62,st(.33,v)));}` },
    crack: { vs: VU, fs: `varying vec2 u;uniform float t,sd,hot;uniform vec3 cA,cB,cC;` + G_AA + G_NOISE + `void main(){vec2 q=u*2.-1.;float r=length(q),a=atan(q.y,q.x);if(r>1.)discard;vec2 z=q*4.2+sd;z+=(vn(q*5.+sd)-.5)*.5;vec2 v=voro(z);float w=(.11*(1.-r)+.012)*(1.+.5*vn(vec2(a*5.,sd)));float e=1.-smoothstep(w*.75,w,v.y-v.x);
       float ra=1.-smoothstep(.02,.045+.02*(1.-r),abs(fract(a*1.75+vn(vec2(r*5.,sd))*.55)-.5)*r*1.4);e=max(e,ra*step(vn(vec2(floor(a*1.75+.5),sd)),1.05-r));float m=smoothstep(1.,.72,r+vn(vec2(a*6.,sd))*.35);e*=m;
       float pr=r+vn(vec2(a*4.,sd+3.))*.12;float pit=1.-st(.26,pr);float lip=(1.-st(.31,pr))*(1.-pit)*step(.4,vn(vec2(a*7.,sd)));vec3 g=mix(cA,cB,st(.3,hot))*hot*1.8;g=mix(g,cC*1.6*hot,st(.8,e)*st(.45,hot));vec3 c=mix(vec3(.018,.026,.032),g,smoothstep(.05,.3,hot)*st(.35,e));c=mix(c,vec3(.30,.36,.37),lip);float sc=smoothstep(.95,.15,r)*.42*(1.-e);float al=max(max(e,pit*.78),max(lip*.8,sc))*(1.-t);gl_FragColor=vec4(c*al*(max(e,max(pit,lip))>.02?1.:.3),al);}` },
    ribbon: { vs: 'attribute float s;varying vec2 u;void main(){u=vec2(uv.x,uv.y);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: `varying vec2 u;uniform float uT,al;uniform vec3 cA,cB,cC;` + G_AA + G_NOISE + `void main(){float br=vn(vec2(u.x*2.4-uT*4.,u.y*16.))*.6+vn(vec2(u.x*6.-uT*9.,u.y*38.))*.4;float w=pow(1.-u.x,1.25)*smoothstep(0.,.10,u.x)*(.62+.38*br);float v=(u.y-(1.-w))/max(w,.02);float a=st(0.,v)*step(.03,w)*al;if(a<.01)discard;
       vec3 c=mix(cA*.80,mix(cA,cB,.75),st(.40,v));c=mix(c,mix(cB,cC,.55),st(.70,v+(.4-u.x)*.3));c=mix(c,vec3(1.45,1.40,1.32),st(.90,v)*(1.-st(.42,u.x)));gl_FragColor=vec4(c*a,a*.86);}` },
    bolt: { vs: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: `varying vec2 u;uniform float t;uniform vec3 cA,cB,cC;` + G_AA + `void main(){float e=1.-abs(u.y*2.-1.);float v=e-t*.85;float a=st(.30,v);vec3 c=mix(cA,cB,st(.42,v));c=mix(c,cC*1.25,st(.60,v));float gl=smoothstep(0.,.6,e)*.30*(1.-t);float dk=cA.r+cA.g+cA.b<.2?1.:.35;gl_FragColor=vec4(c*a+cB*gl*(1.-a),a*dk);}` },
    slashline: { vs: VU, fs: `varying vec2 u;uniform float t;uniform vec3 cA,cB,cC;` + G_AA + `void main(){float x=u.x*2.-1.,y=abs(u.y*2.-1.);float w=(1.-x*x)*(t<.2?t*5.:pow(1.-(t-.2)/.8,1.4));float v=(w-y)/max(w,.01);float a=st(0.,v)*(1.-st(t*9.,u.x));if(a<.01)discard;vec3 c=mix(cA*.7,cB,st(.16,v));c=mix(c,cC*1.05,st(.42,v));c=mix(c,vec3(1.35),st(.74,v));gl_FragColor=vec4(c*a,a*.80);}` },
    aura: { vs: `uniform float zc;varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,zc,1.);}`,
      fs: `varying vec2 u;uniform sampler2D tA;uniform float uT,ch,scl,asp,pw,dk,ang;uniform vec2 ce;uniform vec3 cA,cB,cC;` + G_AA + G_NOISE + `
      float lick(float x,float y,float sd){float i=floor(x),f=x-i,h=h21(vec2(i,sd)),g=h21(vec2(i,sd+7.)),c=.5+(h-.5)*.55;float t=f<c?f/c:(1.-f)/(1.-c);return t*(.42+.58*vn(vec2(i*7.3+sd,y*.55-uT*(1.9+1.5*g)))+.22*sin(uT*(4.+3.*h)+g*40.));}
      void main(){vec4 q=texture2D(tA,u);float d=ch<.5?q.r:q.g;if(d<.015)discard;vec2 p=vec2((u.x-ce.x)*asp,u.y-ce.y)/scl;float k=clamp(pw,0.,mix(.60,1.,dk));
       // tongues: tents of heat, so every lick ends in a point; they lean, race upward and snap off
       d*=mix(1.-smoothstep(.85,1.45,abs(p.x)-.25*max(p.y-.6,0.)),1.,dk);if(d<.015)discard;
       // Kagari's flames sway in long S curves; Setsuna's snap in straight splinters
       float y1=p.y+1.,zg=abs(fract(p.y*.85-uT*.9+ch)-.5)*4.-1.,sw=mix((vn(vec2(p.x*.9+ch*9.,p.y*.8-uT*1.7))-.5)*.46+sin(p.y*2.7-uT*4.4+ch*2.)*.17,zg*.15+(floor(vn(vec2(p.x*1.1,p.y*1.6-uT*1.8))*4.)/4.-.4)*.22,ang);float x=p.x+sw*(.25+.42*max(y1,0.))*(1.+1.1*dk);
       float T=max(lick(x*2.35+ch*7.+.3,p.y,1.),lick(x*4.3+ch*3.,p.y,2.)*.80);float n2=mix(vn(vec2(x*13.,p.y*1.3-uT*6.2)),abs(fract(x*3.1+p.y*.8-uT*1.2)-.5)*2.,ang);
       float up=smoothstep(.0,2.1,y1);float v=min(d,1.15)*1.08-(1.-T*mix(.75,1.25,up))*mix(.86,1.16,up)*(1.+.30*dk*up)+(n2-.5)*.10;float e0=mix(.16,.02,k);float a=st(e0,v),b=st(e0+mix(.030,.045,k)+mix(.03,.10,k)*T*(1.2-up*.7),v),c=st(e0+mix(.30,.24,k),v),h=st(e0+mix(.90,.62,k),v);
       float sk=st(.74,vn(vec2(x*21.+ch*5.,p.y*.9-uT*7.5))*.72+T*.34)*b,ed=smoothstep(e0+mix(.20,.36,k*k),e0+.04,v);
       float bk=mix(.10,1.,st(.44,vn(vec2(x*4.2+ch*3.,p.y*1.9-uT*3.1))*.62+T*.40-.10+.10*up));vec3 rim=mix(cB,cC,.35+.5*k),fill=mix(cA,cB,clamp(ed*.7+.25*c,0.,1.));float fa=mix(.05,.20,k*k*k)+(st(.55,ed)*.6+ed*.4)*mix(.10,.22,k*k)+.035*(1.-smoothstep(.0,1.1,y1));fa*=mix(.24,1.,dk);
       vec3 o=mix(fill*.55,rim*1.15,bk)*(a-b)+fill*b*(fa*1.35)+cC*sk*.08+mix(cB,cC,.6)*h*mix(.02,.16,k)*k;float A=(a-b)*mix(.34,.86,bk)+b*fa*.28+sk*.05;float ft_=mix(1.,smoothstep(-.04,.42,y1),1.-.5*dk);o*=ft_;A*=ft_;
       // black flame: ink body with a burning edge
       float gp=max(fwidth(v)/max(fwidth(p.y),1e-5),.05),dd=(v-e0)/gp,l1=a*(1.-st(.034,dd)),l2=a*(1.-st(.075,dd)),s2=st(.90,vn(vec2(x*17.+ch*5.,p.y*.8-uT*7.))*.74+T*.30)*(a-l2),d3=st(e0+.62,v);vec3 ko=mix(cA,cC,.55)*1.45*l1+cA*.42*(l2-l1)+cA*.75*s2+cA*.05*(a-l2);float ka=l1*.9+(l2-l1)*.88+(a-l2)*mix(.74,.58,d3);
       o=mix(o,ko,dk);A=mix(A,ka,dk);float gl=smoothstep(.0,.55,d)*mix(.07,.15,k);gl_FragColor=vec4(o+cA*gl*(1.-a*.5),A);}` }
  };
/* What stands behind an awakened fighter, and what clings to their weapon.
   kind 0: a wheel of black flame. 1: a turning star chart. 2: a flare on the fist. */
/* lettering: the noise, written across the page behind the fighters */
FX.S.kana = {
  vs: 'varying vec2 u;varying vec2 q;uniform vec2 cell;uniform float t;void main(){q=uv;u=(cell+vec2(.012)+uv*.976)*vec2(.25,.5);vec3 p=position;p.x+=p.y*.16;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fs: 'varying vec2 u;varying vec2 q;uniform float t,uT;uniform vec3 cA,cB,cC;uniform sampler2D map;' + G_AA + G_NOISE + `void main(){float n=vn(q*vec2(5.,9.)+3.)*.6+vn(q*vec2(17.,23.))*.4;vec2 w=u+vec2((n-.5)*.004,0.);vec4 m=texture2D(map,w);float o=st(.42,m.r),f=st(.46,m.g);float ds=st((t-.62)*2.9,n*.72+(1.-q.y)*.28);o*=ds;f*=ds;if(o<.01)discard;
   vec3 hi=min(cC,vec3(1.35)),c=mix(cB*1.05,hi,st(.40+.10*sin(q.x*9.),q.y+(n-.5)*.22));vec2 g=fract(mat2(.8,.6,-.6,.8)*q*22.)-.5;c=mix(c,mix(cA,cB,.35),(1.-st(.34*(1.-q.y*1.7),length(g)))*step(q.y,.55));c=mix(vec3(.018,.010,.022),c,f);gl_FragColor=vec4(c*o,o);}` };
/* a hollow that turns itself inside out: black heart, one violet band, a white lip, all of it wound in a spiral */
FX.S.vburst = { vs: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fs: 'varying vec2 u;uniform float t;uniform vec3 cA,cB,cC;' + G_AA + G_NOISE + `void main(){vec2 q=u*2.-1.;float r=length(q),a=atan(q.y,q.x),s=a+2.7*log(r+.10)-t*2.4;vec2 w=vec2(cos(s),sin(s));float n=vn(w*1.7+5.)*.66+vn(w*4.1+11.)*.34;
   float E=1.-pow(1.-min(t*4.2,1.),3.);float e=.96*(.50+.72*n);float v=e*E-r;float v2=t<.26?9.:r-(t-.26)*1.75*(.55+.95*vn(w*2.6+2.));float m=min(v,v2);if(m<0.)discard;
   float a1=st(.020,m),a2=st(.085,m);vec3 c=mix(mix(cC,vec3(1.5),.5),mix(cA,cB,.35)*.95,a1);c=mix(c,vec3(.012,.006,.035),a2);float ar=st(.955,sin(s*4.+n*5.)*.5+.5)*a2*step(.10,r);c+=cA*.42*ar;float al=st(0.,m);gl_FragColor=vec4(c*al,al);}` };
FX.S.form = {
  vs: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fs: 'varying vec2 u;uniform float uT,t,kind,bt;uniform vec3 cA,cB,cC;' + G_AA + G_NOISE + `
  float ln(float d,float w){return 1.-st(w,abs(d));}
  float pn(float x,float y,float w){vec2 i=floor(vec2(x,y)),f=fract(vec2(x,y));f=f*f*(3.-2.*f);float a=mod(i.x,w),b=mod(i.x+1.,w);return mix(mix(h21(vec2(a,i.y)),h21(vec2(b,i.y)),f.x),mix(h21(vec2(a,i.y+1.)),h21(vec2(b,i.y+1.)),f.x),f.y);}
  void main(){float r=length(u),a=atan(u.y,u.x)/6.28318+.5;if(r>1.)discard;vec3 c=vec3(0.);float al=0.;
   if(kind<.5){ // flames lean the way the wheel turns
     float R0=.58*t,q=a*18.+(r-R0)*3.2+uT*.55+sin(r*13.-uT*7.)*.16,id=mod(floor(q),18.),f=abs(fract(q)-.5)*2.,h=(.17+.19*h21(vec2(id,3.))+.10*pn(a*18.,uT*3.+id,18.)+bt*.05)*t;
     float x=(r-R0)/max(h,.01),v=(1.-f*(.55+.9*max(x,0.)))-max(x,0.)+(pn(a*36.,r*9.-uT*3.4,36.)-.5)*.45;v*=st(-.02,r-R0);
     float o1=st(.10,v),o2=st(.24,v),o3=st(.52,v),o4=st(.80,v);c=mix(cA*1.25,vec3(.022,.004,.010),o2);c=mix(c,cA*.95,o3);c=mix(c,cC*1.25,o4);al=o1;c*=o1;
     float rg=max(ln(r-R0,.018),ln(r-R0*.86,.007));float sp=ln(abs(fract(a*8.-uT*.06)-.5)*r*.8,.006)*st(R0*.30,r)*(1.-st(R0*.86,r));float hub=ln(r-R0*.30,.010);float g=max(max(rg,sp*.8),hub);
     c=mix(c,mix(cA,cC,.6)*(1.6+bt),g);al=max(al,g*.75);float ds=(1.-st(R0,r))*.30*t;c+=vec3(.05,.004,.004)*ds;al=max(al,ds);
   }else if(kind<1.5){ // rings, ticks and two squares turning against each other
     float k=t,w=.0075,T1=uT*.30,g=0.;vec2 p=u/max(k,.05);r=length(p);
     g=max(g,ln(r-.90,w));g=max(g,ln(r-.84,w*.5));float a1=fract(a+T1*.10)*72.;g=max(g,(1.-st(.10,abs(fract(a1)-.5)))*step(.845,r)*step(r,mod(floor(a1),6.)<.5?.895:.868));
     for(int i=0;i<2;i++){float s=i==0?T1:-T1*.8+.785;mat2 m=mat2(cos(s),sin(s),-sin(s),cos(s));vec2 z=abs(m*p);g=max(g,ln(max(z.x,z.y)-.578,w*.7)*step(r,.84));z=m*p;vec2 y=abs(z);if(y.x<y.y)y=y.yx;g=max(g,(1.-st(.042+.02*bt,abs(y.x-.70)+y.y*1.6)));}
     float a2=fract(a-T1*.16)*24.;g=max(g,ln(r-.50,w*1.6)*step(.32,fract(a2)));g=max(g,ln(r-.42,w*.5));
     for(int i=0;i<7;i++){vec2 z=(h22(vec2(float(i),4.))-.5)*.72;g=max(g,1.-st(.020+.008*sin(uT*4.+float(i)*2.),length(p-z)));}
     float gl=exp(-abs(r-.72)*9.)*.16;c=mix(cA,mix(cB,vec3(1.),.5),.35+.65*g)*(g*1.05+gl)*step(r,1.);c+=cA*gl*1.4;al=.05*step(r,.9);c*=k;
   }else{float s=uT*2.2;vec2 p=mat2(cos(s),sin(s),-sin(s),cos(s))*u;vec2 z=abs(p);float f=min(z.x,z.y)*8.+max(z.x,z.y);float g=1.-st(.95*t,f);vec2 w=abs(mat2(.707,.707,-.707,.707)*p);g=max(g,1.-st(.62*t,min(w.x,w.y)*9.+max(w.x,w.y)*1.2));g=max(g,ln(r-.46*t,.022)*step(.4,fract(a*9.+uT*.5)));float h=pow(max(1.-r,0.),2.6)*.75*t;c=mix(cB,vec3(1.7),1.-st(.30*t,f))*g*.9+cA*h*.7;}
   gl_FragColor=vec4(c,al);}` };
FX.S.blaze = {
  vs: 'varying vec2 u;uniform vec3 A,B,C,D;void main(){u=vec2(position.x*.5+.5,position.y*.5+.5);vec3 b=mix(A,B,u.x),l=mix(C,D,u.x);vec3 up=l+vec3(0.,.10+.05*u.x,0.);vec3 s=normalize(cross(B-A,cameraPosition-b));if(s.y<0.)s=-s;vec3 p=mix(b-s*.05,up+s*.10,u.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fs: 'varying vec2 u;uniform float uT,t;uniform vec3 cA,cB,cC;uniform float dk;' + G_AA + G_NOISE + `void main(){float y=u.y*1.15-.18;float n=vn(vec2(u.x*7.-uT*1.5,y*2.2-uT*4.6))*.62+vn(vec2(u.x*17.+uT,y*4.-uT*8.))*.38;float e=smoothstep(0.,.10,u.x)*(1.-smoothstep(.86,1.,u.x));
   float v=(1.05-max(y,0.)*1.12-max(-y,0.)*5.)*e+(n-.60)*(.30+.75*max(y,0.));v*=t;float o1=st(.26,v),o2=st(.42,v),o3=st(.66,v),o4=st(.84,v);if(o1<.01)discard;vec3 c=mix(cA*1.2,mix(cB,vec3(.02,.004,.01),dk),o2);c=mix(c,mix(cC,cA*.95,dk),o3);c=mix(c,mix(vec3(2.),cC*1.4,dk),o4);gl_FragColor=vec4(c*o1,o1*mix(.55,.92,dk));}` };

  FX.S.arcb = { vs: 'uniform float pb;varying vec2 u;void main(){u=uv;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;if(pb>0.){vec4 b=projectionMatrix*(mv+vec4(normalize(mv.xyz)*pb,0.));gl_Position.z=b.z/b.w*gl_Position.w;}}', fs: FX.S.arc.fs };
  FX.mat = (k, cols, u = {}, o) => FX.mk(FX.S[k].vs, FX.S[k].fs, Object.assign({ t: { value: 0 } }, col3(...cols), u), o);

  /* aura sheets: fullscreen, placed just behind each fighter in depth */
  FX.auras = [0, 1].map(ch => {
    const mt = FX.mat('aura', [v3(), v3(), v3()], { zc: { value: 0 }, tA: { value: null }, ch: { value: ch }, scl: { value: .1 }, asp: { value: 1 }, pw: { value: 0 }, dk: { value: 0 }, ang: { value: 0 }, ce: { value: new THREE.Vector2() } });
    const me = new THREE.Mesh(R.tri, mt); me.frustumCulled = false; me.renderOrder = 4; scene.add(me); return me;
  });
  FX.flashL = { p: v3(), c: v3(), k: 0 };
};

/* ---- particles ---- */
FX.p = (type, pos, vel, size, color, life, o = {}) => {
  if (FX.ps.length >= FX.N) return;
  FX.ps.push({ ty: type, x: pos.x, y: pos.y, z: pos.z, vx: vel.x, vy: vel.y, vz: vel.z, s: size, c: color, l: life, t: 0, r: rnd(TAU), vr: o.vr === undefined ? rnd(-3, 3) : o.vr, g: o.g || 0, d: o.d === undefined ? 2 : o.d, gr: o.gr || 0, a: o.a === undefined ? 1 : o.a, fl: o.fl });
};
const _v = v3(), _w = v3(), _u = v3(), _k = v3();
const sph = (s, out = _v) => { const a = rnd(TAU), z = rnd(-1, 1), r = Math.sqrt(1 - z * z); return out.set(Math.cos(a) * r, z, Math.sin(a) * r).multiplyScalar(s); };
FX.rock = (pos, vel, s, life, float) => { if (FX.rocks.length >= 90) FX.rocks.shift(); FX.rocks.push({ p: pos.clone(), v: vel.clone(), s, l: life, t: 0, f: float, r: v3(rnd(6), rnd(6), rnd(6)), w: v3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)) }); };

FX.add = (o, life, fn) => { FX.scene.add(o); FX.list.push({ o, life, t: 0, fn }); if (fn) fn(0, 0); return FX.list[FX.list.length - 1]; };
FX.update = dt => {
  const ps = FX.ps; let n = 0;
  const P = FX.aP.array, V = FX.aV.array, A = FX.aA.array, C = FX.aC.array;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i]; p.t += dt; if (p.t >= p.l) continue;
    const dr = Math.exp(-p.d * dt); p.vx *= dr; p.vy = p.vy * dr - p.g * dt; p.vz *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt;
    if (p.y < .02 && p.vy < 0) { p.y = .02; p.vy *= -.3; p.vx *= .6; p.vz *= .6; }
    const k = p.t / p.l, j = n * 3, q = n * 4;
    P[j] = p.x; P[j + 1] = p.y; P[j + 2] = p.z; V[j] = p.vx; V[j + 1] = p.vy; V[j + 2] = p.vz;
    A[q] = p.s * (1 + p.gr * k) * (p.ty === 3 || p.ty === 5 ? 1 : 1 - k * .7); A[q + 1] = p.ty === 5 ? Math.sin(p.r) * .3 : p.r; A[q + 2] = p.ty; A[q + 3] = k;
    C[q] = p.c.x; C[q + 1] = p.c.y; C[q + 2] = p.c.z; C[q + 3] = p.a * (p.ty === 3 || p.ty === 5 ? 1 : 1 - k * k);
    ps[n++] = p;
  }
  ps.length = n; FX.pg.instanceCount = n; for (const a of [FX.aP, FX.aV, FX.aA, FX.aC]) a.needsUpdate = true;
  let m = 0; FX.rocks = FX.rocks.filter(r => {
    r.t += dt; if (r.t > r.l) return false;
    if (r.f && r.t < r.f) { r.v.y = damp(r.v.y, .7, 3, dt); r.v.x *= .96; r.v.z *= .96; } else r.v.y -= 16 * dt;
    r.p.addScaledVector(r.v, dt); if (r.p.y < r.s * .4 && r.v.y < 0) { r.p.y = r.s * .4; r.v.y *= -.35; r.v.x *= .55; r.v.z *= .55; r.w.multiplyScalar(.5); }
    r.r.addScaledVector(r.w, dt * (r.f && r.t < r.f ? .3 : 1)); const k = r.s * clamp((r.l - r.t) * 4) * clamp(r.t * 12); _qt.setFromEuler(_eu.set(r.r.x, r.r.y, r.r.z)); _m4.compose(r.p, _qt, _s.set(k, k, k)); FX.rk.setMatrixAt(m++, _m4); return true;
  }); FX.rk.count = FX.rkO.count = m; FX.rk.instanceMatrix.needsUpdate = true;
  m = 0; FX.sl = FX.sl.filter(r => {
    r.t += dt; if (r.t > r.l) return false; const k = clamp(r.t / .13), u = E.b ? E.b(k) : k, dn = sstep(r.l - .45, r.l, r.t); _k.set(r.x, lerp(-.75, .12, u) * r.s - dn * r.s, r.z); _qt.setFromEuler(_eu.set(r.tl * u, r.a, r.rl, 'YXZ')); _eu.order = 'XYZ'; _m4.compose(_k, _qt, _s.setScalar(r.s)); FX.sb.setMatrixAt(m++, _m4); return true;
  }); FX.sb.count = FX.sbO.count = m; if (m) FX.sb.instanceMatrix.needsUpdate = true;
  for (let i = FX.list.length - 1; i >= 0; i--) {
    const f = FX.list[i]; f.t += dt; const k = f.life ? clamp(f.t / f.life) : 0; if (f.fn) f.fn(k, dt, f);
    if (f.dead || (f.life && f.t >= f.life)) { FX.scene.remove(f.o); if (f.o.material) FX.drop(f.o.material); if (f.own) f.o.geometry.dispose(); if (f.o.children.length) f.o.traverse(c => c.material && c.material.dispose()); FX.list.splice(i, 1); }
  }
  FX.flashL.k = Math.max(0, Math.min(FX.flashL.k, Cam.face ? .35 : 9) - dt * 5); U.uFP.value[2].copy(FX.flashL.p); U.uFC.value[2].copy(FX.flashL.c).multiplyScalar(FX.flashL.k);
};
/* A close-up of f: nothing thrown up by the hit before it hangs between the face and the camera, and no glare on the skin. Picture only. */
FX.tidy = f => { Cam.face = f; FX.rocks.length = 0; for (const r of FX.sl) if (Math.hypot(r.x - f.pos.x, r.z - f.pos.z) < 2.6) r.t = r.l; if (Cam.was) return; FX.ps.length = 0; for (const e of f.eyes) e.a.length = 0; for (const q of FX.list) if (q.life && q.life < 1) q.t = q.life; };
/* The last user of a shader would take the compiled program with it, and the next one would wait for a new one. Keep the first of each kind. */
FX.kept = new Map(); FX.drop = m => { const k = m.fragmentShader; if (!k || FX.kept.has(k)) { if (FX.kept.get(k) !== m) m.dispose(); } else FX.kept.set(k, m); };
FX.clear = () => { for (const f of FX.list) { FX.scene.remove(f.o); if (f.own) f.o.geometry.dispose(); } FX.list.length = 0; FX.ps.length = 0; FX.rocks.length = 0; FX.sl.length = 0; FX.decals.forEach(d => FX.scene.remove(d)); FX.decals.length = 0; };
FX.light = (p, c, k = 2) => { FX.flashL.p.copy(p); FX.flashL.c.copy(c); FX.flashL.k = k; };

const mesh = (g, m, ord = 10) => { const o = new THREE.Mesh(g, m); o.renderOrder = ord; o.frustumCulled = false; if (ord >= 8) o.layers.set(6); return o; };
/* The stroke of a sword: the swing is replayed pose by pose, the path of the tip is taken from it, and that path is
   inked as a brush mark that always shows its width to the camera. Drawing only. */
const bladeArc = (f, o, A) => {
  const K = f.move.k, N = 30, q = []; let i0 = 0; while (i0 < K.length - 1 && K[i0 + 1][0] <= A) i0++; let j = Math.min(i0 + 1, K.length - 1); while (j + 1 < K.length && K[j + 1][1] !== K[j][1] && K[j + 1][0] - K[j][0] < 6) j++;
  const t0 = K[i0][0], t1 = K[j][0], P = new Float32Array(PN), c = f.pos.clone(); c.y += 1.1; if (t1 - t0 < 1) return null;
  f.rig.tick = false;   // looking ahead must not advance hair or sleeve
  for (let i = 0; i <= N * 2; i++) { f.sample(K, lerp(t0, t1, i / N / 2), P); f.rig.solve(P, f.pos, f.yaw); const p = v3(); f.rig.at(B.wpn, BIND.wpn[0] + .045, 1.46, 1.03, p); if (!q.length || q[q.length - 1].distanceToSquared(p) > .0016) q.push(p); }
  f.rig.solve(f.pose, f.pos, f.yaw); if (q.length < 5) return null; { const y0 = f.pos.y + 1.92; const b0 = f.pos.y + .80, mx = Math.max(...q.map(p => p.y)); if (mx > y0) { const k = (y0 - b0) / (mx - b0); for (const p of q) if (p.y > b0) p.y = b0 + (p.y - b0) * k; } }
  for (let k = 0; k < 3; k++) for (let i = 1; i < q.length - 1; i++) q[i].multiplyScalar(2).add(q[i - 1]).add(q[i + 1]).multiplyScalar(.25);
  const L = [0]; for (let i = 1; i < q.length; i++) L.push(L[i - 1] + q[i].distanceTo(q[i - 1])); const T = L[L.length - 1], S = []; for (let i = 0, k = 0; i <= N; i++) { const d = T * i / N; while (k < L.length - 2 && L[k + 1] < d) k++; S.push(q[k].clone().lerp(q[k + 1], clamp((d - L[k]) / (L[k + 1] - L[k] || 1)))); }
  const W = .56 * (o.w || .7) / .7 * Math.min(1, T / 1.9), V = new Float32Array((N + 1) * 6), U_ = [], I = []; let sg = 0; const nr = S.map((p, i) => { const t = S[Math.min(N, i + 1)].clone().sub(S[Math.max(0, i - 1)]).normalize(), n = t.cross(_v.subVectors(R.cam.position, p).normalize()).normalize(); sg += n.dot(_w.subVectors(c, p)); return n; });
  S.forEach((p, i) => { const x = i / N, w = W * Math.pow(Math.sin(PI * Math.pow(x, 1.36)), .85) * (sg < 0 ? -1 : 1), a = p.clone().sub(c), b = a.clone().addScaledVector(nr[i], w); V.set([b.x, b.y, b.z, a.x, a.y, a.z], i * 6); U_.push(x, 0, x, 1); if (i < N) { const k = i * 2; I.push(k, k + 2, k + 3, k, k + 3, k + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2)); g.setIndex(I); return { g, c };
};
/* slash arc in the attacker's frame. roll: 0 right-to-left, PI left-to-right, PI/2 rising */
FX.arc = (f, o, A) => {
  if (A !== undefined && f.id === 'kagari' && f.move && !(o.span > 4.5)) { const q = bladeArc(f, o, A); if (q) {
    const u = { dk: { value: o.dk || 0 }, full: { value: 0 }, pb: { value: 1.0 }, fr: { value: 0 } }, m = FX.mat('arcb', o.c || f.cols, u), e = mesh(q.g, m, 12), m2 = FX.mat('arcb', o.c || f.cols, Object.assign({}, u, { pb: { value: 0 }, fr: { value: 1 } })), p0 = q.c.clone().sub(f.pos); m2.uniforms.t = m.uniforms.t; e.position.copy(q.c); e.add(mesh(q.g, m2, 13));
    const it = FX.add(e, o.life || .28, k => { m.uniforms.t.value = k; if (o.stick !== false && k < .35) e.position.copy(f.pos).add(p0); e.scale.setScalar(1 + k * .06); }); it.own = true; return it; } }
  const m = FX.mat('arc', o.c || f.cols, { g: { value: v3(o.span > 4.5 ? 3.7 : Math.min(o.span || 2.6, 2.75), (o.r || 2) * (f.rig.Q ? .80 : 1), (o.w || .7) * 1.15) }, dk: { value: o.dk || 0 }, full: { value: 0 }, pb: { value: 1.25 }, fr: { value: 0 } }), e = mesh(FX.gArc, m, 12), m2 = FX.mat('arc', o.c || f.cols, { g: m.uniforms.g, dk: m.uniforms.dk, full: m.uniforms.full, pb: { value: 0 }, fr: { value: 1 } }), r = f.rig.Q ? f.yaw : 0;
  e.position.set(f.pos.x, f.pos.y + (o.y === undefined ? 1.15 : o.y), f.pos.z); e.position.addScaledVector(f.fwd, o.z || 0);
  // never edge-on: roll the plane of the cut until the camera sees at least a third of its face
  { const c = Math.cos(r), n = Math.sin(r), v = _v.subVectors(R.cam.position, e.position).normalize(), sx = v.x * c - v.z * n, z = q => Math.abs(-Math.sin(q) * sx + Math.cos(q) * v.y); const q0 = o.roll || 0, sg = Math.sign(q0 - PI * Math.round(q0 / PI)) || 1; let q = q0; for (let i = 1; i < 16 && z(q) < .60; i++) q = q0 + sg * i * .10; o = Object.assign({}, o, { roll: q }); }
  e.quaternion.setFromEuler(_eu.set(0, r, 0)).multiply(_qt.setFromEuler(_eu.set(o.tilt || 0, 0, 0))).multiply(_qt.setFromEuler(_eu.set(0, 0, o.roll || 0)));
  m2.uniforms.t = m.uniforms.t; e.add(mesh(FX.gArc, m2, 13));
  const p0 = e.position.clone().sub(f.pos);
  return FX.add(e, o.life || .26, k => { m.uniforms.t.value = k; if (o.stick !== false && k < .35) e.position.copy(f.pos).add(p0); e.scale.setScalar((o.s || 1) * (1 + k * .16)); });
};
const face = (e, roll) => { e.quaternion.copy(R.cam.quaternion); if (roll) e.quaternion.multiply(_qt.setFromAxisAngle(_u.set(0, 0, 1), roll)); };
FX.burst = (p, c, s = 1, life = .2, dp, dir) => { let a = PI / 2 + rnd(-.7, .7); if (dir) { _w.copy(dir).applyQuaternion(_qt.copy(R.cam.quaternion).invert()); if (Math.hypot(_w.x, _w.y) > .15) a = Math.atan2(_w.y, _w.x); } const m = FX.mat('burst', c, { sd: { value: rnd(50) }, dr: { value: a }, dw: { value: dir ? 1 : .62 } }, { depthTest: !!dp }), e = mesh(FX.gPl, m, 16); e.position.copy(p); return FX.add(e, life, k => { m.uniforms.t.value = k; face(e); e.scale.setScalar(s); }); };
FX.ring = (p, c, s = 2, life = .4, flat = true, q) => { const m = FX.mat('ring', c), e = mesh(flat ? FX.gFl : FX.gPl, m, 11); e.position.copy(p); if (flat) e.position.y = Math.max(.04, p.y); if (q) e.quaternion.copy(q); return FX.add(e, life, k => { m.uniforms.t.value = k; e.scale.setScalar(s); if (!flat && !q) face(e); }); };
FX.orb = (p, c, s0, s1, life, o = {}) => { const m = FX.mat('orb', c, { wob: { value: o.wob || .08 }, hol: { value: o.hol ? 1 : 0 } }), e = mesh(FX.gSp, m, 13); e.position.copy(p); return FX.add(e, life, (k, dt, f) => { m.uniforms.t.value = o.hold ? sstep(.75, 1, k) : k; e.scale.setScalar(lerp(s0, s1, (o.ease || E.o)(k))); if (o.fn) o.fn(k, dt, e, f); }); };
FX.pillar = (p, c, r = 1, h = 4, life = .6) => { const m = FX.mat('pillar', c), e = mesh(FX.gCy, m, 12); e.position.copy(p); return FX.add(e, life, k => { m.uniforms.t.value = k; e.scale.set(r * (1 + k * .5), h, r * (1 + k * .5)); }); };
FX.crack = (p, c, s = 1.5, hold = 5) => {
  const m = FX.mat('crack', c, { sd: { value: rnd(40) }, hot: { value: 1 } }, { polygonOffset: true, polygonOffsetFactor: -1 }), e = mesh(FX.gFl, m, -2); e.position.set(p.x, .008 + (FX.di++ % 12) * .0012, p.z); e.rotation.y = rnd(TAU);
  if (Math.hypot(p.x, p.z) > 20) return; return FX.add(e, hold, k => { m.uniforms.hot.value = Math.max(0, 1 - k * 2.6); m.uniforms.t.value = sstep(.75, 1, k); e.scale.setScalar(s * Math.min(1, .35 + k * hold * 9)); });
};
/* jagged lightning between two points */
FX.bolt = (a, b, c, w = .06, life = .16, jag = .22, br = 1) => {
  if (br && w > .03) for (let i = 0; i < 2; i++) { const t = rnd(.25, .75), p = a.clone().lerp(b, t), L = a.distanceTo(b) * rnd(.22, .42); FX.bolt(p, p.clone().add(sph(L, v3())).addScaledVector(v3().subVectors(b, a).normalize(), L * .7), c, w * .5, life * .85, jag, 0); }
  const N = 11, pts = [], d = v3().subVectors(b, a), L = d.length(); for (let i = 0; i <= N; i++) { const t = i / N, j = Math.sin(t * PI) * jag * Math.min(L, 3); pts.push(a.clone().addScaledVector(d, t).add(sph(j * rnd()))); }
  const g = new THREE.BufferGeometry(), P = [], UV = [], I = [], cd = R.cam.position;
  for (let i = 0; i <= N; i++) { const p = pts[i], t = _u.subVectors(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)]), s = _v.subVectors(cd, p).cross(t).normalize().multiplyScalar(w * (.35 + Math.sin(i / N * PI))); P.push(p.x + s.x, p.y + s.y, p.z + s.z, p.x - s.x, p.y - s.y, p.z - s.z); UV.push(i / N, 0, i / N, 1); if (i < N) { const k = i * 2; I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  const m = FX.mat('bolt', c), f = FX.add(mesh(g, m, 15), life, k => { m.uniforms.t.value = k; }); f.own = true; return f;
};
FX.line = (p, dir, c, len = 4, w = .12, life = .35) => { const m = FX.mat('slashline', c), e = mesh(FX.gPl, m, 17); e.position.copy(p); return FX.add(e, life, k => { m.uniforms.t.value = k; _u.subVectors(R.cam.position, p).normalize(); _w.copy(dir).normalize(); _k.crossVectors(_u, _w).normalize(); _u.crossVectors(_w, _k); e.quaternion.setFromRotationMatrix(_m4.makeBasis(_w, _k, _u)); e.scale.set(len, w * 2, 1); }); };

/* trailing ribbon fed two points per tick */
class Trail {
  constructor(c, n = 18) {
    this.n = n; this.a = []; const g = this.g = new THREE.BufferGeometry(); this.sub = 3; const N = this.N = n * this.sub;
    this.pa = new THREE.BufferAttribute(new Float32Array(N * 6), 3); this.ua = new THREE.BufferAttribute(new Float32Array(N * 4), 2); this.pa.setUsage(THREE.DynamicDrawUsage);
    const I = []; for (let i = 0; i < N - 1; i++) { const k = i * 2; I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    g.setAttribute('position', this.pa); g.setAttribute('uv', this.ua); g.setIndex(I); this.m = FX.mat('ribbon', c, { al: { value: 1 } }); this.o = mesh(g, this.m, 14); this.o.visible = false; FX.scene.add(this.o);
  }
  push(p, q) { this.a.unshift([p.clone(), q.clone()]); if (this.a.length > this.n) this.a.pop(); }
  fade() { if (this.a.length) { this.a.pop(); if (this.a.length) this.a.pop(); } }
  upload() {
    const a = this.a, c = a.length; this.o.visible = c > 2; if (c < 3) return;
    const P = this.pa.array, W = this.ua.array, tot = (c - 1) * this.sub, cr = (p, q, r, s, t) => .5 * ((2 * q) + (-p + r) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (-p + 3 * q - 3 * r + s) * t * t * t);
    for (let i = 0; i <= tot && i < this.N; i++) {
      const k = Math.min(c - 2, i / this.sub | 0), t = i / this.sub - k, A = a[Math.max(0, k - 1)], B_ = a[k], C = a[k + 1], D = a[Math.min(c - 1, k + 2)];
      for (const s of [0, 1]) { const j = (i * 2 + s) * 3; P[j] = cr(A[s].x, B_[s].x, C[s].x, D[s].x, t); P[j + 1] = cr(A[s].y, B_[s].y, C[s].y, D[s].y, t); P[j + 2] = cr(A[s].z, B_[s].z, C[s].z, D[s].z, t); W[(i * 2 + s) * 2] = i / tot; W[(i * 2 + s) * 2 + 1] = s; }
    }
    this.g.setDrawRange(0, Math.min(tot, this.N - 1) * 6); this.pa.needsUpdate = this.ua.needsUpdate = true;
  }
  dispose() { FX.scene.remove(this.o); this.g.dispose(); this.m.dispose(); }
}

{ let tx, last = -99; const W = { don: 0, zan: 1, go: 2, gg: 3, gakin: 4, dogo: 5, metsu: 6, sen: 7 }, T = ['撃', '斬', '轟', 'ゴ', 'ガキン', 'ドゴォ', '滅', '閃'];
  const build = () => {
    const S = 256, cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S * 2; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S * 4, S * 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter'; g.miterLimit = 3;
    T.forEach((s, i) => { const n = [...s].length, F = n > 2 ? 104 : n > 1 ? 132 : 200; g.save(); g.beginPath(); g.rect((i & 3) * S + 1, (i >> 2) * S + 1, S - 2, S - 2); g.clip(); g.translate((i & 3) * S + S / 2, (i >> 2) * S + S / 2); [...s].forEach((ch, k) => { const q = k - (n - 1) / 2; g.save(); g.translate(q * F * .74, q * F * -.18 + 6); g.rotate(-.10 + q * .07); const z = F * (1 + (k ? -.06 : .06)); g.font = z + 'px "Reggae One","Noto Sans JP",sans-serif'; g.strokeStyle = '#f00'; g.lineWidth = 26; g.strokeText(ch, 0, 0); g.restore(); }); [...s].forEach((ch, k) => { const q = k - (n - 1) / 2; g.save(); g.translate(q * F * .74, q * F * -.18 + 6); g.rotate(-.10 + q * .07); g.font = F * (1 + (k ? -.06 : .06)) + 'px "Reggae One","Noto Sans JP",sans-serif'; g.fillStyle = '#ff0'; g.fillText(ch, 0, 0); g.restore(); }); g.restore(); });
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t;
  };
  FX.kana = (w, p, c, s = 1, o = {}) => {
    if (!o.fix) s *= .75;
    if (!o.free) { if (G.n - last < 18 && G.n >= last && !G.mute) return; last = G.n; } if (!tx) tx = build(); const i = W[w], m = FX.mat('kana', c, { map: { value: tx }, cell: { value: new THREE.Vector2(i & 3, 1 - (i >> 2)) } }), e = mesh(FX.gPl, m, 2), rl = rnd(-.16, .16), sx = o.x === undefined ? (R.toUv(p).x > .5 ? 1 : -1) * rnd(.85, 1.05) : o.x, sy = o.y === undefined ? rnd(1.30, 1.45) : o.y, q = p.clone(), up = o.up || 0; let sd = 0; if (!o.free) { const [A, C] = G.f, near = A.pos.distanceToSquared(p) < C.pos.distanceToSquared(p) ? A : C, far = near === A ? C : A; sd = R.toUv(near.pos).x; sd = sd >= R.toUv(far.pos).x ? 1 : -1; }
    FX.add(e, o.life || .34, k => { m.uniforms.t.value = k; face(e, rl); const c_ = R.cam; _u.set(1, 0, 0).applyQuaternion(c_.quaternion); _w.subVectors(q, c_.position).setY(0).normalize(); e.position.copy(q).addScaledVector(_u, sx * s).addScaledVector(_w, o.z === undefined ? 1.25 : o.z); e.position.y = Math.max(.75 * s, e.position.y + sy * s + up * k);
      if (!o.fix) { const h = Math.tan(c_.fov * PI / 360) * e.position.distanceTo(c_.position), m = R.toUv(e.position), hw = h * c_.aspect, fx_ = clamp(m.x, .5 - Math.max(0, .5 - s * .62 / hw), .5 + Math.max(0, .5 - s * .62 / hw)) - m.x, fy_ = clamp(m.y, .30, .80 - s * .40 / h) - m.y; e.position.addScaledVector(_u, fx_ * 2 * hw); e.position.y += fy_ * 2 * h;
        // the lettering stands clear of the head it belongs to
        if (sd) for (const f of G.f) { const ex = R.toUv(e.position).x, ey = _pa.y, hd = R.toUv(f.rig.p[B.head]), dx = (ex - hd.x) * 2 * hw, dy = (ey - hd.y) * 2 * h, W_ = s * .56 + .30; if (Math.abs(dx) < W_ && dy < s * .50 + .34 && dy > -s * .5 - .2) e.position.addScaledVector(_u, sd * W_ - dx); } } e.scale.setScalar(s * (k < .12 ? lerp(1.75, .94, E.o(k / .12)) : .94 + (k - .12) * .10)); });
  };
}
/* paving torn up in a ring; o.a and o.w narrow it to a fan */
FX.slabs = (p, r = 1, n = 8, o = {}) => { if (Math.hypot(p.x, p.z) > Arena.R + 1.5) return; for (let i = 0; i < n; i++) { if (FX.sl.length >= 54) FX.sl.shift(); const a = o.a === undefined ? (i + rnd(-.3, .3)) / n * TAU : o.a + rnd(-1, 1) * (o.w || .5), d = r * rnd(.75, 1.15), nr = o.a === undefined && Math.cos(a - Math.atan2(R.cam.position.x - p.x, R.cam.position.z - p.z)) > .2 ? .62 : 1; FX.sl.push({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, a: a + rnd(-.25, .25), s: rnd(.55, 1) * nr * Math.min(1.15, .45 + r * .42), tl: rnd(.45, .95), rl: rnd(-.5, .5), t: -rnd(.05), l: (o.hold || 1.5) + rnd(.5) }); } };
/* what each of them leaves in the air: Kagari burning leaves, Setsuna splinters of starlight */
FX.sig = (p, dir, f, pw = 1) => { const K = f.id === 'kagari', n = pw > 1.4 ? 9 : 3; for (let i = 0; i < n; i++) { sph(rnd(1, 3.4)); _v.addScaledVector(dir, rnd(1.5, 7) * (.6 + pw * .25)); _v.y += rnd(1.6); FX.p(K ? PT.leaf : PT.shard, p, _v, K ? rnd(.06, .13) : rnd(.05, .13), K ? (f.awk ? (i & 1 ? f.cols[0] : LEAF_K) : LEAF_R) : f.cols[i & 1 ? 1 : 2], rnd(.6, 1.35), { d: 2.6, g: K ? 1.6 : 3.4, vr: rnd(-7, 7) }); } };
const LEAF_R = v3(.86, .13, .05), LEAF_K = v3(.09, .02, .03);

/* ---- composite effects ---- */
FX.puff = (p, n = 6, s = .5, col = FX.dustC, sp = 3, up = 1) => { const a0 = rnd(TAU); if (col === FX.dustC && p.y < .6) FX.spray(p, n, sp); for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + rnd(-.3, .3), k = rnd(.55, 1); FX.p(PT.puff, _k.set(p.x + Math.cos(a) * s * .5, Math.max(.12, p.y + rnd(.15)), p.z + Math.sin(a) * s * .5), _v.set(Math.cos(a) * k * sp, rnd(.25, .9) * up, Math.sin(a) * k * sp), s * rnd(.26, .56), col, rnd(.34, .66), { gr: 1.0, d: 4.5, vr: rnd(-1, 1), a: 1 }); } };
/* a fan of dust thrown one way, for dashes and skids */
FX.kick = (p, dir, n = 6, s = .4, sp = 4) => { FX.spray(p, n, sp * .7); for (let i = 0; i < n; i++) { const q = rnd(-.55, .55), c = Math.cos(q), z = Math.sin(q), k = rnd(.4, 1) * sp; FX.p(PT.puff, _k.set(p.x + rnd(-.15, .15), .10 + rnd(.12), p.z + rnd(-.15, .15)), _v.set((dir.x * c - dir.z * z) * k, rnd(.3, 1.3), (dir.z * c + dir.x * z) * k), s * rnd(.4, .9), FX.dustC, rnd(.3, .6), { gr: 1.0, d: 4, vr: rnd(-1, 1) }); } };
FX.inkS = (p, dir, n, s = 6) => { for (let i = 0; i < n; i++) { sph(rnd(.4, 1) * s); _v.addScaledVector(dir, rnd(.3, 1) * s); FX.p(PT.ink, p, _v, rnd(.02, .075), v3(), rnd(.16, .36), { d: 4, g: 9, vr: 0 }); } };
FX.dustC = v3(.50, .45, .42);
const SPRAY = v3(.55, .72, .88); FX.spray = (p, n, sp) => { if (U.uStorm.value > .4) for (let i = 0; i < n; i++) { const a = rnd(TAU), k = rnd(.4, 1) * sp; FX.p(PT.streak, _k.set(p.x, .06, p.z), _v.set(Math.cos(a) * k, rnd(1.5, 4.2), Math.sin(a) * k), rnd(.014, .034), SPRAY, rnd(.25, .5), { g: 12, d: .6 }); } };
FX.debris = (p, n = 8, s = 5) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), r = rnd(.75, 1.35); FX.rock(_k.set(p.x + Math.cos(a) * r, .1, p.z + Math.sin(a) * r), _v.set(Math.cos(a) * rnd(.3, 1) * s, rnd(.6, 1.5) * s, Math.sin(a) * rnd(.3, 1) * s), rnd(.05, .17), rnd(.9, 1.6)); } };
/* hit spark. pw 0..3. The star stays small; force reads through the spray thrown along the blow. */
FX.hit = (p, dir, c, pw = 1, sz = 1) => {
  const bk = _k.copy(p).sub(R.cam.position).setY(0).normalize().multiplyScalar(.45).add(p).clone(); FX.burst(bk, c, (.34 + pw * .56) * sz, .12 + pw * .03, 1, dir); if (pw > .95) { _qt.setFromUnitVectors(_u.set(0, 0, 1), _w.copy(dir).normalize()); FX.ring(_k.copy(p).addScaledVector(dir, .25).clone(), c, .75 + pw * .55, .28, false, _qt.clone()); }
  FX.p(PT.star, p, _v.set(0, 0, 0), (.22 + pw * .10) * sz, sz < 1 ? c[1] : c[2], pw < .9 ? .11 : .07, { vr: 0 }); FX.p(PT.glow, bk, _v.set(0, 0, 0), (.40 + pw * .22) * sz, c[0], .14, { vr: 0, a: .18 });
  const n = pw < .9 ? 4 : 5 + pw * 10 | 0; for (let i = 0; i < n; i++) { sph(rnd(1.5, 5) * (1 + pw * .3)); _v.addScaledVector(dir, rnd(4, 13) * (1 + pw * .35)); FX.p(PT.streak, _k.copy(p).addScaledVector(dir, .30).addScaledVector(_v, rnd(.03, .07)), _v, rnd(.035, .085), pick([c[1], c[2], c[0]]), rnd(.14, .36), { d: 5.5, g: 6 }); }
  FX.inkS(p, dir, pw < .9 ? 2 : pw * 7 | 0, 4 + pw * 2); if (pw > 1.3) for (let i = 0; i < 5; i++) { sph(rnd(.6, 1.6)); _v.addScaledVector(dir, rnd(2, 5)); FX.p(PT.blast, _k.copy(p).addScaledVector(_v, rnd(.04, .10)), _v, rnd(.10, .22) * (.6 + pw * .3) * (c[0].z > c[0].x ? .5 : 1), i & 1 && c[0].z <= c[0].x ? c[1] : c[0], rnd(.22, .40), { d: 5, gr: .8, vr: rnd(-1, 1) }); }
  FX.light(p, c[1], .5 + pw * .45);
};
/* the mark a blade leaves in the air */
FX.cut = (p, dir, c, pw = 1) => { const a = rnd(-.9, .9), t = _w.set(-dir.z, 0, dir.x).multiplyScalar(Math.cos(a)).add(_u.set(0, Math.sin(a), 0)).addScaledVector(dir, .35).normalize().clone(); p = p.clone().addScaledVector(dir, .34); FX.line(p, t, c, .72 + pw * .40, .018 + pw * .008, .14 + pw * .03); if (pw > 1.5) FX.line(p, t.clone().setY(-t.y), c, .95 + pw * .3, .022, .22); };
FX.voidBoom = (p, c, s = 1) => {
  const bp = p.clone().sub(R.cam.position).setY(0).normalize().multiplyScalar(.8 * s).add(p), m = FX.mat('vburst', c), e = mesh(FX.gPl, m, 13), a = rnd(TAU); e.position.copy(bp);
  FX.add(e, .62, k => { m.uniforms.t.value = k; face(e, a); e.scale.setScalar(2.35 * s * (.9 + k * .25)); }); FX.kana('go', p, c, 1.0 + s * .22); FX.ring(p, c, 4.4 * s, .55);
  if (p.y < 1.6 * s) { FX.slabs(p, 1.15 * s, 6 + 5 * s | 0); FX.crack(p, c, 2.3 * s, 7); FX.debris(p, 8 * s | 0, 5.5); FX.puff(p, 10, .8 * s, FX.dustC, 8 * s, 1.4); }
  for (let i = 0; i < 20 * s; i++) { sph(rnd(4, 12) * s); FX.p(PT.streak, p, _v, rnd(.05, .11) * s, pick(c), rnd(.3, .7), { d: 3, g: 3 }); } FX.inkS(p, UP, 12 * s | 0, 9 * s); FX.light(p, c[1], 3); R.wave(p, .034 * s, 1.8, .45);
};
FX.boom = (p, c, s = 1) => {   // the fireball stands behind whoever it hits, so they read against it
  const bp = p.clone().sub(R.cam.position).setY(0).normalize().multiplyScalar(.95 * Math.min(1.2, s)).add(p);
  FX.orb(bp, c, .25 * s, 1.0 * s, .20, { wob: .22 }); FX.orb(p, c, .4 * s, 2.9 * s, .42, { hol: 1, wob: .05 }); FX.burst(bp, c, 2.7 * s, .26, 1); if (s >= .9) FX.kana('go', p, c, 1.0 + s * .22); if (p.y < 1.6 * s) { FX.slabs(p, 1.15 * s, 6 + 5 * s | 0); FX.ring(p, c, 4.4 * s, .55); FX.crack(p, c, 2.3 * s, 7); FX.debris(p, 9 * s | 0, 5.5); FX.puff(p, 14, .85 * s, FX.dustC, 8 * s, 1.4); }
  const nb = 16 * Math.min(1.4, s) | 0; for (let i = 0; i < nb; i++) { sph(rnd(1.4, 5.2) * s); if (_v.y < 0) _v.y *= -.4; FX.p(PT.blast, _k.copy(bp).addScaledVector(_v, .05), _v, rnd(.34, .72) * s, pick([c[0], c[1], c[1]]), rnd(.34, .80), { d: 4.2, gr: .7, vr: rnd(-1.4, 1.4), g: -1.2 }); }
  for (let i = 0; i < 22 * s; i++) { sph(rnd(4, 13) * s); FX.p(pick([PT.streak, PT.streak, PT.ember]), p, _v, rnd(.05, .13) * s, pick(c), rnd(.3, .8), { d: 3, g: 5 }); } FX.inkS(p, UP, 10 * s | 0, 9 * s);
  FX.light(p, c[1], 4); R.wave(p, .035 * s, 1.8, .5);
};
