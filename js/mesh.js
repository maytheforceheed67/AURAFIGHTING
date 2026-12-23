'use strict';
/* Procedural modelling: lofts, spikes and boxes with crisp colour bands,
   plus the cel-shading, ink outline, shadow and mask materials. */

class Builder {
  constructor() { this.P = []; this.N = []; this.S = []; this.C = []; this.M = []; this.BI = []; this.BW = []; this.D = []; this.I = []; }

  /* verts: [[x,y,z]], tris: [[a,b,c]], o.w: vi => [[bone,weight]], o.col: fi => [r,g,b] | hex, o.mat: fi => [emissive,spec,outline] */
  add(verts, tris, o) {
    const nv = verts.length, nrm = new Float32Array(nv * 3), wn = o.w;
    const fn = [];
    for (const [a, b, c] of tris) {
      const A = verts[a], B_ = verts[b], C = verts[c];
      const ux = B_[0] - A[0], uy = B_[1] - A[1], uz = B_[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; fn.push(n);
      for (const i of [a, b, c]) { nrm[i * 3] += n[0]; nrm[i * 3 + 1] += n[1]; nrm[i * 3 + 2] += n[2]; }
    }
    for (let i = 0; i < nv; i++) { const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1; nrm[i * 3] /= l; nrm[i * 3 + 1] /= l; nrm[i * 3 + 2] /= l; }
    const map = new Map();
    tris.forEach((t, fi) => {
      const c = Builder.rgb(o.col(fi)), m = (o.mat && o.mat(fi)) || [0, 0, 1];
      const id_ = typeof o.id === 'function' ? o.id(fi) : o.id || 0, key = c.map(x => x.toFixed(3)).join() + m.join() + id_ + (o.flat ? fi : '');
      const f = fn[fi], fl = Math.hypot(...f) || 1;
      for (const i of t) {
        const k = i + '|' + key; let id = map.get(k);
        if (id === undefined) {
          id = this.P.length / 3; map.set(k, id);
          this.P.push(...verts[i]);
          this.S.push(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
          if (o.flat) this.N.push(f[0] / fl, f[1] / fl, f[2] / fl); else if (o.nrm) this.N.push(...o.nrm(i, nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2])); else this.N.push(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
          const q_ = o.uv ? o.uv(i) : [0, 0]; this.D.push(id_, q_[0], q_[1]);
          this.C.push(...c); this.M.push(...m);
          const w = wn ? wn(i) : [[0, 1]]; const bi = [0, 0, 0, 0], bw = [0, 0, 0, 0]; let s = 0;
          w.forEach(([b, x], j) => { bi[j] = b; bw[j] = x; s += x; });
          this.BI.push(...bi); this.BW.push(...bw.map(x => x / s));
        }
        this.I.push(id);
      }
    });
  }
  static rgb(c) { if (Array.isArray(c)) return c; const q = Builder.cache[c]; if (q) return q; const k = new THREE.Color(c); return Builder.cache[c] = [k.r, k.g, k.b]; }

  /* rings: {p:[x,y,z], a, b (half sizes), bb (back half size), u, v axes, e exponent, w, pl:[count,amp], ox (fn angle=>scale)}
     o.col(seg, k, n), o.mat(seg, k), o.skip(seg, k), o.cap0, o.cap1 */
  loft(rings, n, o) {
    const V = [], T = [], K = [], W = [];
    rings.forEach((r, ri) => {
      const u = r.u || o.u || [1, 0, 0], v = r.v || o.v || [0, 0, 1], e = r.e || 1;
      for (let k = 0; k < n; k++) {
        const t = k / n * TAU, s = Math.sin(t), c = Math.cos(t);
        let x = Math.sign(s) * Math.pow(Math.abs(s), e) * r.a, y = Math.sign(c) * Math.pow(Math.abs(c), e) * (c < 0 && r.bb !== undefined ? r.bb : r.b);
        let q = 1; if (r.pl) q += r.pl[1] * Math.cos(t * r.pl[0]); if (r.ox) q *= r.ox(t);
        x *= q; y *= q;
        V.push([r.p[0] + u[0] * x + v[0] * y, r.p[1] + u[1] * x + v[1] * y, r.p[2] + u[2] * x + v[2] * y]);
        W.push(r.w || o.w);
      }
    });
    for (let s = 0; s < rings.length - 1; s++) for (let k = 0; k < n; k++) {
      if (o.skip && o.skip(s, k, n)) continue;
      const a = s * n + k, b = s * n + (k + 1) % n, c = a + n, d = b + n;
      T.push([a, b, d], [a, d, c]); K.push([s, k], [s, k]);
    }
    const cap = (ri, flip) => {
      const c = V.length, r = rings[ri]; V.push(r.p.slice()); W.push(r.w || o.w);
      for (let k = 0; k < n; k++) { const a = ri * n + k, b = ri * n + (k + 1) % n; T.push(flip ? [c, b, a] : [c, a, b]); K.push([ri ? rings.length - 2 : 0, k]); }
    };
    if (o.cap0) cap(0, true); if (o.cap1) cap(rings.length - 1, false);
    // make sure faces point away from the loft's spine
    let s = 0;
    T.forEach((t, i) => {
      if (K[i] === undefined) return; const [A, B_, C] = t.map(j => V[j]);
      const nx = (B_[1] - A[1]) * (C[2] - A[2]) - (B_[2] - A[2]) * (C[1] - A[1]), ny = (B_[2] - A[2]) * (C[0] - A[0]) - (B_[0] - A[0]) * (C[2] - A[2]), nz = (B_[0] - A[0]) * (C[1] - A[1]) - (B_[1] - A[1]) * (C[0] - A[0]);
      const r0 = rings[K[i][0]].p, r1 = rings[Math.min(rings.length - 1, K[i][0] + 1)].p;
      s += nx * (A[0] - (r0[0] + r1[0]) / 2) + ny * (A[1] - (r0[1] + r1[1]) / 2) + nz * (A[2] - (r0[2] + r1[2]) / 2);
    });
    if (s < 0) T.forEach(t => { const x = t[1]; t[1] = t[2]; t[2] = x; });
    this.add(V, T, {
      w: i => W[i] || [[0, 1]], flat: o.flat, nrm: o.nrm, uv: i => i < rings.length * n ? [(i % n) / n, (i / n | 0) / (rings.length - 1)] : [0, 0],
      id: typeof o.id === 'function' ? fi => o.id(K[fi][0], K[fi][1]) : o.id,
      col: fi => typeof o.col === 'function' ? o.col(K[fi][0], K[fi][1], n) : o.col,
      mat: fi => typeof o.mat === 'function' ? o.mat(K[fi][0], K[fi][1], n) : o.mat
    });
  }

  /* Open grid: fn(i, j) => {p, w}. i runs 0..nu, j runs 0..nv. */
  grid(nu, nv, fn, o) {
    const V = [], W = [], T = [], K = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i, j); V.push(q.p); W.push(q.w || o.w); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (o.skip && o.skip(i, j)) continue; const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (o.flip) T.push([a, d, b], [a, c, d]); else T.push([a, b, d], [a, d, c]); K.push([i, j], [i, j]); }
    const f = x => typeof x === 'function' ? fi => x(K[fi][0], K[fi][1]) : () => x;
    this.add(V, T, { w: i => W[i], flat: o.flat, nrm: o.nrm, uv: i => [(i % (nu + 1)) / nu, (i / (nu + 1) | 0) / nv], id: typeof o.id === 'function' ? f(o.id) : o.id, col: f(o.col), mat: f(o.mat || [0, 0, 1]) });
  }

  /* One clump of hair along a cubic curve, flat against the point C it grows from. */
  tuft(P, wid, C, o) {
    const N = o.seg || 8, rings = [], p = v3(), t = v3(), sd = v3(), nr = v3(), A = P.map(q => v3(...q)), c0 = v3(...C);
    for (let i = 0; i <= N; i++) {
      const k = i / N, m = 1 - k;
      p.set(0, 0, 0).addScaledVector(A[0], m * m * m).addScaledVector(A[1], 3 * m * m * k).addScaledVector(A[2], 3 * m * k * k).addScaledVector(A[3], k * k * k);
      t.set(0, 0, 0).addScaledVector(A[0], -3 * m * m).addScaledVector(A[1], 3 * m * m - 6 * m * k).addScaledVector(A[2], 6 * m * k - 3 * k * k).addScaledVector(A[3], 3 * k * k).normalize();
      nr.subVectors(p, c0).normalize(); sd.crossVectors(t, nr); if (sd.lengthSq() < .02) sd.set(1, 0, 0).addScaledVector(t, -t.x); sd.normalize(); nr.crossVectors(sd, t).normalize();
      if (o.roll) { const q = sd.clone(); sd.multiplyScalar(Math.cos(o.roll)).addScaledVector(nr, Math.sin(o.roll)); nr.multiplyScalar(Math.cos(o.roll)).addScaledVector(q, -Math.sin(o.roll)); }
      const pk = o.pk || .32, w = wid * Math.max(.012, k < pk ? .6 + .4 * Math.sin(k / pk * PI / 2) : Math.pow(1 - (k - pk) / (1 - pk), o.pw || .82));
      rings.push({ p: p.toArray(), a: w, b: w * (o.th || .46), bb: w * (o.th || .46) * .6, u: sd.toArray(), v: nr.toArray(), w: o.wk ? o.wk(k) : o.w });
    }
    this.loft(rings, o.n || 6, { col: s => typeof o.col === 'function' ? o.col((s + .5) / N) : o.col, mat: s => typeof o.mat === 'function' ? o.mat((s + .5) / N) : o.mat || [0, .3, .8], id: 4 + .02 + .40 * (o.seed === undefined ? .5 : o.seed) });
  }

  /* A tapered, curved lock of hair. dir bends toward `to` along its length. */
  spike(base, dir, to, len, wid, o) {
    const seg = o.seg || 5, rings = [], p = v3(...base), d = v3(...dir).normalize(), t = v3(...to).normalize(), side = v3(), nrm = v3();
    const out = v3(...(o.out || dir)).normalize();
    for (let i = 0; i <= seg; i++) {
      const k = i / seg, dd = d.clone().lerp(t, k * (o.bend === undefined ? 1 : o.bend)).normalize();
      side.crossVectors(dd, out); if (side.lengthSq() < .001) side.set(1, 0, 0); side.normalize(); nrm.crossVectors(side, dd).normalize();
      const r = wid * Math.max(.02, Math.pow(1 - k, .8) * (1 + .5 * Math.sin(k * PI)));
      rings.push({ p: [p.x, p.y, p.z], a: r, b: r * (o.th || .5), u: side.toArray(), v: nrm.toArray(), w: o.w });
      p.addScaledVector(dd, len / seg);
    }
    this.loft(rings, o.n || 5, { col: s => o.col(s / seg), mat: s => o.mat ? o.mat(s / seg) : [0, .6, .8], cap0: true });
  }

  /* Bevelled box, positioned by centre and axes. */
  box(c, h, o) {
    const [x, y, z] = h, b = Math.min(o.bev === undefined ? .25 : o.bev, .95), V = [], T = [];
    const ax = o.ax || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const m = Math.min(x, y, z) * b;
    for (const sy of [-1, 1]) for (const lv of [0, 1]) {
      const yy = sy < 0 ? (lv ? -y + m : -y) : (lv ? y : y - m);
      const inset = (sy < 0 ? !lv : lv) ? m : 0;
      const X = x - inset, Z = z - inset;
      for (const [px, pz] of [[X, -Z + m], [X, Z - m], [X - m, Z], [-X + m, Z], [-X, Z - m], [-X, -Z + m], [-X + m, -Z], [X - m, -Z]])
        V.push([0, 1, 2].map(i => c[i] + ax[0][i] * px + ax[1][i] * yy + ax[2][i] * pz));
    }
    for (let l = 0; l < 3; l++) for (let k = 0; k < 8; k++) { const a = l * 8 + k, d = l * 8 + (k + 1) % 8; T.push([a, d, d + 8], [a, d + 8, a + 8]); }
    for (let k = 1; k < 7; k++) { T.push([0, k + 1, k], [24, 24 + k, 24 + k + 1]); }
    const s = T.reduce((q, t) => { const [A, B_, C] = t.map(j => V[j]); const n = v3(...B_).sub(v3(...A)).cross(v3(...C).sub(v3(...A))); return q + n.dot(v3(...A).sub(v3(...c))); }, 0);
    if (s < 0) T.forEach(t => { const q = t[1]; t[1] = t[2]; t[2] = q; });
    this.add(V, T, { w: () => o.w || [[0, 1]], id: o.id, flat: o.flat !== false, col: () => o.col, mat: () => o.mat || [0, .3, 1] });
  }

  geo(skin = true) {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.P, 3)); g.setAttribute('normal', f(this.N, 3)); g.setAttribute('sn', f(this.S, 3));
    g.setAttribute('aCol', f(this.C, 3)); g.setAttribute('aMat', f(this.M, 3)); g.setAttribute('aId', f(this.D, 3));
    if (skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(this.BI), 4)); g.setAttribute('skinWeight', f(this.BW, 4)); }
    g.setIndex(this.P.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.I), 1) : new THREE.BufferAttribute(new Uint16Array(this.I), 1));
    return g;
  }
}
Builder.cache = {};

const VS_SKIN = (extra = '', body = '') => `
attribute vec3 aCol;attribute vec3 aMat;attribute vec3 sn;attribute vec3 aId;
varying vec3 vN,vW,vC,vM,vP,vI;varying vec2 vUv2;varying float vZ;
#include <common>
#include <skinning_pars_vertex>
${extra}
void main(){
 #include <skinbase_vertex>
 vec3 objectNormal=normal;
 #include <skinnormal_vertex>
 vec3 transformed=position;
 #include <skinning_vertex>
 #ifdef USE_INSTANCING
  transformed=(instanceMatrix*vec4(transformed,1.)).xyz;objectNormal=mat3(instanceMatrix)*objectNormal;
 #endif
 vec4 wp=modelMatrix*vec4(transformed,1.);vN=normalize(mat3(modelMatrix)*objectNormal);vW=wp.xyz;vC=aCol;vM=aMat;vUv2=uv;vP=position;vI=aId;
 ${body}
 vec4 mv=viewMatrix*wp;vZ=-mv.z;gl_Position=projectionMatrix*mv;}`;

const G_AA = 'float st(float e,float v){float w=fwidth(v)*.75+1e-5;return smoothstep(e-w,e+w,v);}\n';

/* Shared cel shading: two hard tones, a halftone band at the terminator, moon rim and aura rim. */
const G_CEL = G_LIGHT + /* glsl */`
uniform vec3 uShade,uAura,uFlashC;uniform float uPow,uFlash,uInk;uniform vec2 uRes;uniform float uRA,uRB,uStorm,uBlood,uBolt;
vec3 cel(vec3 b,vec3 n,vec3 V,vec3 p,vec3 m){
 float d=dot(n,uL),nv=max(dot(n,V),0.);
 float a=smoothstep(-.02,.03,d-.05);
 vec2 g=mat2(.8,.6,-.6,.8)*gl_FragCoord.xy/(uRes.y/210.);
 float r=clamp((d+.42)/.47,0.,1.)*.62;float ht=1.-smoothstep(r-.09,r,length(fract(g)-.5));
 a=max(a,ht*.42);
 vec3 sh=mix(uShade,vec3(.5,.22,.24),uRA*.7);sh=mix(sh,vec3(.42,.4,.72),uRB*.7);sh=mix(sh,vec3(.25,.33,.46),uStorm*.7);sh=mix(sh,vec3(.42,.20,.30),uBlood*.65);
 vec3 ky=mix(mix(vec3(1.04,1.02,.98),vec3(.66,.80,.96),uStorm),vec3(1.20,.66,.58),uBlood)+vec3(.40,.52,.74)*uBolt;vec3 c=b*mix(sh,ky,a);
 vec3 h=normalize(uL+V);float sp=smoothstep(.9,.93,dot(n,h)+m.y*.08-.06)*m.y;c+=sp*.38*(b*.6+.22);
 c+=fxl(p,n)*(b*.8+.12);
 float rm=1.-nv;
 c+=vec3(.75,.86,.9)*smoothstep(.66,.7,rm)*smoothstep(-.1,.5,dot(n,normalize(vec3(-.35,.5,-1.))))*(.5-.35*max(b.r,max(b.g,b.b)));
 c+=uAura*smoothstep(.52-.12*uPow,.62-.12*uPow,rm)*uPow*.8;
 c=mix(c,b*2.6,m.x);
 c=mix(c,uFlashC,uFlash);
 return c;}
`;

/* Fighters: crisp self shadows, a warm terminator on skin, material patterns drawn in bind space.
   ids: 1 robe, 2 pleats, 3 skin, 4 hair, 5 metal, 6 bandage, 7 suit, 8 burnt arm, 9 starlit arm, 10 blade */
const G_CHR = G_AA + G_NOISE + G_CEL + /* glsl */`
uniform sampler2D uSM,tD;uniform vec3 uHM,uHT,uHG;uniform mat4 uSMm;uniform float uSOn,uT,uDmg;
float shd(vec3 p,vec3 n,float bi){if(uSOn<.5)return 1.;vec3 q=(uSMm*vec4(p+n*bi,1.)).xyz;if(q.x<.01||q.y<.01||q.x>.99||q.y>.99)return 1.;
 float s=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=step(q.z-.0016,texture2D(uSM,q.xy+vec2(x,y)*.0008).r);return smoothstep(.28,.72,s/9.);}
float d0(vec3 n){return dot(n,uL);}
float gRk=0.;float gHr=0.;   // 1 on hair: thin locks must not dissolve into rim light
/* sk: 1 on skin. k: ambient floor */
vec3 chr(vec3 b,vec3 n,vec3 V,vec3 p,vec3 m,float sk,float sh,float ht){
 float d=dot(n,uL),nv=max(dot(n,V),0.);float a=min(st(.05,d),sh);
 float r=clamp((d+.30)/.36,0.,1.)*.55*ht;vec2 g=mat2(.8,.6,-.6,.8)*gl_FragCoord.xy/(uRes.y/260.);a=max(a,(1.-smoothstep(r-.09,r,length(fract(g)-.5)))*.34*sh);
 float lm=smoothstep(.25,.60,dot(b,vec3(.33)));vec3 s=mix(vec3(.47,.47,.66),mix(vec3(.58,.48,.60),vec3(.80,.53,.55),lm),sk);s=mix(s,vec3(.62,.26,.27),uRA*.7);s=mix(s,vec3(.47,.43,.80),uRB*.7);s=mix(s,s*vec3(.80,.94,1.12),uStorm*.8);s=mix(s,s*vec3(1.12,.74,.88),uBlood*.8);
 vec3 ky=mix(mix(vec3(1.07,1.03,.97),vec3(.88,.96,1.07),uStorm),vec3(1.12,.98,.90),uBlood)+vec3(.20,.27,.40)*uBolt;vec3 c=b*mix(s,ky,a);c*=mix(.80,1.,st(-.42,d+.25*n.y));
 c=mix(c,b*mix(vec3(.95,.72,.70),vec3(1.08,.68,.58),lm),sk*(smoothstep(-.05,.05,d)-smoothstep(.05,.16,d))*sh*.5);
 vec3 h=normalize(uL+V);float sp=st(.90,dot(n,h)+m.y*.08-.05)*m.y*max(a,.25);c+=sp*.42*(b*.6+.25);
 c+=fxl(p,n)*(b*.85+.10);
 float rm=1.-nv,bk=smoothstep(-.05,.45,dot(n,normalize(vec3(-.35,.5,-1.))));
 if(uStorm>.02){float sx=p.x*.8+p.z*.6,q1=vn(vec2(sx*64.,p.y*4.5+uT*1.4))*.75+vn(vec2(sx*23.,p.y*9.+uT*2.))*.25;c*=1.-.15*uStorm*(1.-sk*.5);c+=vec3(.62,.76,.92)*st(.735,q1)*smoothstep(.02,.45,n.y+bk*.25)*.42*uStorm;}
 vec3 rc=mix(mix(vec3(1.12,.76,.44),vec3(.46,.76,1.16),uStorm),vec3(1.42,.34,.44),uBlood);rc=mix(mix(rc,vec3(1.45,.62,.22),uRA),vec3(1.10,.98,1.70),uRB);float rk=(1.+.55*uRB)*max(st(.55+gRk*.75-.10*uRB,rm)*(1.-1.6*gRk),0.)*st(.16,dot(n,normalize(vec3(-.50,.62,-.62)))+.30*bk);
 c+=rc*(1.+uBolt*1.6)*rk*(.86-.72*max(b.r,max(b.g,b.b))-.9*max(gRk-.15,0.))*(1.-.62*sk)*(1.-.74*gHr);
 c+=uAura*st(.60-.14*uPow+gRk*1.3,rm)*uPow*.75*(1.-.55*sk)*(1.-.80*gHr);
 c=mix(c,b*2.6,m.x);
 return c;}
float seg(vec2 p,vec2 a,vec2 b,float w){vec2 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return 1.-smoothstep(w*(1.05-h)*.6,w*(1.05-h),length(q-d*h));}
`;

const Mats = {
  shared() { return { uL: U.uL, uFP: U.uFP, uFC: U.uFC, uRes: U.uRes, uRA: U.uRA, uRB: U.uRB, uT: U.uT, uStorm: U.uStorm, uBlood: U.uBlood, uBolt: U.uBolt }; },
  toon(fu) {
    return new THREE.ShaderMaterial({
      vertexShader: VS_SKIN(), side: THREE.DoubleSide, uniforms: Object.assign(Mats.shared(), fu),
      fragmentShader: `varying vec3 vN,vW,vC,vM,vP,vI;` + G_CHR + `void main(){
      vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-vW),b=vC*(gl_FrontFacing?1.:.5),m=vM,q=vP;float id=floor(vI.x+.5);if(!gl_FrontFacing&&id==1.)b=vec3(.030,.032,.070);float sk=0.,ht=1.,ink=0.;vec3 add=vec3(0.);gRk=id==1.?.28:0.;
      vec3 T=normalize(cross(n,vec3(.02,1.,.03)));
      if(id==1.||id==2.)gRk=.25;if(id==1.||id==2.||id==7.){ // cloth: folds bend the light, creases get a stroke of ink
        float k=id==7.?.45:1.,f1=vn(vec2(q.x*13.+q.z*11.,q.y*(id==2.?1.6:4.5)+q.x*4.)),f2=vn(vec2(q.z*17.-q.x*9.,q.y*7.+q.x*9.+5.));
        n=normalize(n+T*(f1-.5)*1.15*k+vec3(0.,(f2-.5)*.75*k,0.));
        if(id!=2.)ink=(1.-st(.028,abs(f1-f2*.7-.17)))*step(.52,vn(q.xy*6.+3.))*.55*k;
        if(id==2.){float s=sign(q.x),lx=abs(q.x)-.102,an=atan(lx,q.z*sign(q.z+.001)),dn=clamp((.60-q.y)/.42,0.,1.),up=clamp((q.y-.52)/.40,0.,1.);float wd=0.;for(int i=0;i<4;i++){float a0=-.95+.62*float(i)+.10*s*float(i==1),w0=mix(.02,.17-.02*float(i),dn);wd=max(wd,st(0.,w0-abs(an-a0-(.10*dn)*(float(i)-1.5)))*step(.02,dn));}
          for(int i=0;i<2;i++){float a0=-.70+float(i)*.95;wd=max(wd,st(0.,mix(.015,.15,up)-abs(an-a0-up*.35*(float(i)-.3)))*step(.03,up)*step(q.y,.93)*.8);}b*=mix(1.,.56,wd*(q.z>0.?1.:.8));ink=max(ink,(1.-st(.006,abs(q.y-.565-.012*sin(an*5.))))*step(abs(an),.95)*step(0.,q.z)*.5);}
        if(id==1.&&abs(q.x)<.34&&q.y>1.18){vec2 z2=vec2(abs(q.x),q.y);float wv=0.;for(int i=0;i<3;i++){float fi=float(i);wv=max(wv,seg(z2,vec2(.10-.02*fi,1.27-.055*fi),vec2(.205,1.40-.018*fi),.013));}b*=1.-.42*wv;}
        if(id==1.){vec2 z=vec2(q.x-.03,q.y-1.315)/.20;if(q.z<-.02&&max(abs(z.x),abs(z.y))<.5){float t=texture2D(tD,vec2(.5-z.x,z.y+.5)).a;b=mix(b,vec3(.92,.88,.80),t);ink*=1.-t;}
          b*=.94+.10*step(.5,fract((q.y+q.x*.0)*90.))*step(length(vW-cameraPosition),4.);
          if(q.x>.33){float L=.602-q.x,an=atan(q.z,q.y-1.36)/6.28318+L*.42,t1=1.-abs(fract(an*7.)-.5)*2.,t2=1.-abs(fract(an*15.+.3)-.5)*2.,fh=.030+.120*pow(t1,1.7)+.045*t2*t2,fi=fh*.60-.012;
            if(L<fh){b=mix(uAura*.42,uAura*.95,st(0.,fi-L));b=mix(b,mix(uAura,vec3(1.,.90,.62),.55),st(0.,fh*.26-.008-L));ink=0.;}ink=max(ink,(1.-st(.0032,abs(L-fh)))*.95);}}
        if(id==7.){float e=min(abs(fract(vI.y*2.+.25)-.5),1.);ink=max(ink,(1.-st(.012,e))*.6);float ax=abs(q.x);
          if(q.y>1.05&&q.y<1.225&&q.z>0.){float ab=(q.y-1.05+ax*ax*2.2)/.052,fy=fract(ab),wd=.052+.010*sin(floor(ab)*1.7);float pl=step(ax,wd);ink=max(ink,max((1.-st(.050,min(fy,1.-fy)))*pl,1.-st(.0024,abs(ax-wd)))*.9);b*=1.+.55*pl*st(.12,fy)*(1.-st(.42,fy));ink=max(ink,(1.-st(.0022,ax))*.9);}
          if(q.y>.52&&q.y<.93){float lx=(ax-.093)*(q.z>0.?1.:-1.);float cv=.030+.022*sin((q.y-.52)*7.6);ink=max(ink,(1.-st(.0024,abs(abs(lx)-cv)))*.8*step(.02,abs(q.z)));b*=1.+.40*step(abs(lx),cv)*step(.5,fract(q.y*58.))*step(q.y,.70)*step(0.,q.z);}}}
      else if(id==3.||id==8.||id==9.){sk=1.;ht=0.;vec2 z=vec2(abs(q.x),q.y);
        if(q.z>.0&&q.y>1.05&&q.y<1.53&&abs(q.x)<.2){float pc=smoothstep(.010,.050,z.x)*smoothstep(.158,.112,z.x),yc=1.320+5.2*(z.x-.080)*(z.x-.080);ink=max(max(seg(z,vec2(.125,1.497),vec2(.030,1.474),.0062),seg(z,vec2(.030,1.474),vec2(.012,1.455),.0045)),1.-st(.0060*pc,abs(q.y-yc)));ink=max(ink,seg(vec2(q.x,q.y),vec2(.0,1.436),vec2(.0,1.300),.0052));b*=mix(vec3(1.),vec3(.74,.56,.55),st(yc-.026,q.y)*(1.-st(yc,q.y))*pc);b*=mix(vec3(1.),vec3(.80,.63,.61),st(q.y-1.300-.10*z.x,.022-abs(z.x-.012))*step(z.x,.03)*step(1.300,q.y));for(int i=0;i<3;i++){float fi=float(i);ink=max(ink,seg(z,vec2(.158,1.322-.024*fi),vec2(.112-.006*fi,1.296-.022*fi),.0052));}ink*=.92;}
        if(q.z<0.&&q.y>1.2&&q.y<1.52&&abs(q.x)<.2){ink=max(ink,max(seg(vec2(q.x,q.y),vec2(0.,1.46),vec2(0.,1.24),.0050),max(seg(z,vec2(.045,1.425),vec2(.100,1.335),.0056),seg(z,vec2(.150,1.40),vec2(.098,1.300),.0046)))*.85);}
        if(z.x>.19&&z.x<.47){float sf=q.z>0.?1.:-1.;ink=max(ink,max(seg(z,vec2(.205,1.505),vec2(.292,1.452),.0056),seg(z,vec2(.298,1.462),vec2(.425,1.470),.0044))*step(.012,q.z*sf)*.85);b*=mix(vec3(1.),vec3(.82,.64,.61),st(z.y,1.452-.010*sin((z.x-.29)*18.))*step(.29,z.x)*step(z.x,.44)*step(.012,q.z)*step(id,7.5));}
        if(id==8.){float ax=abs(q.x),e=vn(q.xy*26.+q.z*31.)*.07+vn(q.zy*60.)*.03;float ch=st(.0,ax-.265-e+abs(q.z)*.3);vec2 w=vec2(ax*13.,atan(q.z,q.y-1.46)*1.35);vec2 vo=voro(w+vn(w*2.)*.5);float cr=vo.y-vo.x;
          b=mix(b,mix(vec3(.105,.080,.095),vec3(.17,.12,.13),step(.4,vn(w*2.3))),ch);sk*=1.-ch;float gl=(1.-smoothstep(.02,.10+.05*uPow,cr))*ch;float pu=.55+.45*sin(uT*3.-ax*14.);
          add=mix(uAura,vec3(1.5,.95,.5),1.-smoothstep(.0,.045,cr))*gl*(.35+1.7*uPow*pu);}
        if(id==9.){float ax=abs(q.x);vec2 w=vec2(ax*13.,atan(q.z,q.y-1.46)*1.1);vec2 i=floor(w),f=fract(w);float g=0.;vec2 o=h22(i)*.6+.2;g=1.-smoothstep(.05,.10,length(f-o))*1.3;vec2 o2=h22(i+vec2(1.,0.))*.6+.2+vec2(1.,0.);g=max(g,seg(f,o,o2,.030)*.6);add=uAura*g*smoothstep(.62,1.05,uPow)*1.3;}}
      else if(id==4.){ // hair: strand grooves and a jagged halo of light
        ht=0.;gHr=1.;float u=vI.y,v=vI.z,sd=vI.x-4.;if(vI.x<3.95)b*=mix(vec3(.42),vec3(.62,.64,.86),step(.45,dot(vC,vec3(.33))));if(sd>.01){sd=(sd-.02)*2.5;float jg=abs(fract(u*2.+.25)-.5)*.30+abs(fract(u*5.+sd*3.)-.5)*.13,aw=step(.01,m.x),e=v+.12-jg-(aw>.5?.50+.10*sd:.60+.24*sd);float t1=st(0.,e),t2=st(.10+.08*sd,e);b=mix(b,uHM,t1);b=mix(b,uHT,t2);if(aw>.5){float t3=st(.22+.05*sd,e);b=mix(b,uHG,t3);m.x*=t2*.35+t3*.65;}}else m.x=0.;float lt=step(.45,dot(vC,vec3(.33)));float sn=vn(vec2(u*26.,v*2.5+q.x*30.));b*=mix(.86+.26*sn,.97+.05*sn,lt);ink=(1.-st(.075-.055*v,abs(fract(u*mix(3.,2.,lt)+sd*.7)-.5)))*.55*step(.02,vI.x-4.)*mix(1.,.62,lt);
        float aq=atan(q.x,q.z+.02),zz=abs(fract(aq*2.9+.2)-.5)*.62+abs(fract(aq*7.3)-.5)*.26,hb=(q.y+.018*sd-1.722)/.034+zz*1.9-.55;float bd=st(0.,hb)*(1.-st(1.-.35*zz,hb))*(1.-st(.42,v))*(m.x>.01?0.:1.);
        b=mix(b,mix(vec3(.30,.27,.36),vec3(1.12,1.12,1.16),lt),bd*mix(.80,1.,lt));if(lt>.5){float lo=st(-1.15-.6*zz,hb)*(1.-st(0.,hb))*(1.-st(.42,v))*(m.x>.01?0.:1.);b=mix(b,vec3(.60,.66,.97),lo*.72);}}
      else if(id==5.||id==10.){ht=0.;{float hi=max(b.r,max(b.g,b.b));b*=min(1.,mix(.70,.90,smoothstep(.15,.5,hi-min(b.r,min(b.g,b.b))))/max(hi,.01));}if(id==5.)m.y*=.55;vec3 r=reflect(-V,n);float e=r.y+r.x*.35+.05*vn(q.xy*30.);b*=mix(mix(.40,.78,st(-.34,e)),1.10,st(.10,e));float sk2=st(.50,e)*(1.-st(.60,e))+st(.66,e)*(1.-st(.69,e));b=mix(b,min(b*1.5+vec3(.34,.36,.42),vec3(.98,1.,1.08)),sk2*(id==10.?.5:.85));
        if(id==10.&&m.x>.01){float ht0=st(.30+.55*(1.-uPow)-.35*uPow,vn(vec2(q.z*9.-uT*1.6,uT*.7))*.8+uPow*.2);float hk=smoothstep(.40,.80,uPow);b=mix(vec3(.86,.89,.93)*mix(.80,1.05,st(.0,d0(n))),b,max(hk,ht0*.85));m.x*=max(hk*1.1,ht0*.7);}}
      else if(id==6.){ht=0.;float ax=abs(q.x)>.24?abs(q.x):q.y,an=abs(q.x)>.24?atan(q.z,q.y-1.46):atan(q.x,q.z);float w=ax*34.+an*.42+vn(vec2(an*2.,ax*9.))*.35;float f=fract(w);b*=.80+.24*f;ink=(1.-st(.10,f))*.75;b*=.93+.14*vn(q.xy*40.);}
      if(vI.x-id>.05&&(id==3.||id==8.||id==5.)){float u=vI.y,v=vI.z,fg=step(.2,vI.x-id)*step(vI.x-id,.43),fk=vI.x-id,s1=fk>.32&&fk<.375?1.:max(abs(u-.25)-.088,0.),s2=fk>.375?1.:max(abs(u-.75)-.088,0.),sd=min(s1,s2);ht=0.;ink=max(ink,(1.-st(.010,sd))*fg*step(.08,v)*.85);b*=1.-.16*fg*(1.-smoothstep(.02,.10,sd));float kn=min(abs(v-.23),abs(v-.64));ink=max(ink,(1.-st(.010,abs(v-.665)))*fg*step(abs(u-.5),.17)*.8);if(vI.x-id>.43){float fr=smoothstep(.01,.08,u)*(1.-smoothstep(.60,.70,u)),gd=min(min(abs(v-.3),abs(v-.5)),abs(v-.7));ink=max(ink,(1.-st(max(.012,fwidth(v)*.8),gd))*st(.25,fr)*.9);b*=1.-.20*fr*(1.-smoothstep(.01,.045,gd));float kj=min(abs(u-.185),abs(u-.345));b*=1.-.16*(1.-smoothstep(.006,.022,kj))*step(.012,gd);}if(id!=5.)b=mix(b,b*vec3(1.05,.90,.86),fg*(1.-smoothstep(.02,.07,kn))*step(abs(u-.5),.2)*.7);}
      if(uDmg>.03&&id!=10.&&id!=4.){ // the fight leaves its marks: soot, scuffs, scratches
        float w=vn(q.xy*13.+q.z*11.+3.)*.68+vn(q.yz*31.+q.x*19.)*.32,th=.98-.34*uDmg,s=st(th,w)*(1.-.92*step(1.585,q.y)*step(.0,q.z)*step(id,3.5)*step(2.5,id));
        if(id==3.||id==8.||id==9.){b=mix(b,b*vec3(.60,.46,.43),s*.7*sk);vec2 g=mat2(.64,.77,-.77,.64)*(q.xy+q.z*.6)*vec2(9.,24.);vec2 ic=floor(g);float l=seg(fract(g),vec2(.10,.35+.3*h21(ic)),vec2(.92,.60-.2*h21(ic+3.)),.13)*step(1.-.36*uDmg,h21(ic+7.));b=mix(b,vec3(.46,.07,.05),l*sk*.9);}
        else if(id!=5.){b=mix(b,mix(b*.40,vec3(.19,.16,.145),.42),s*.85);ink=max(ink,(st(th-.022,w)-s)*.9);}else b=mix(b,b*.55,s*.6);}
      float sh=shd(vW,n,id==3.&&q.y>1.55?.024:id==4.?.018:id==5.?.034:.012);if(id==3.&&q.y>1.585){vec3 tq=normalize(cross(uL,vec3(0.,1.,0.)))*.0135;sh=max(sh,max(shd(vW+tq,n,.024),shd(vW-tq,n,.024)));}
      if((id==3.||id==7.)&&q.y>1.46&&q.y<1.548&&abs(q.x)<.085&&q.z<.072)sh=min(sh,st(0.,1.497+.25*abs(q.x)-q.y));vec3 c=chr(b,n,V,vW,m,sk,sh,ht);c=mix(c,c*vec3(.30,.24,.30),ink)+add;c=mix(c,uFlashC*mix(vec3(.17,.11,.25),vec3(.98),st(.20,dot(n,uL)-.22*(1.-st(.22,dot(b,vec3(.33)))))*(1.-ink)),uFlash);if(uFlash>.96&&id==4.)c=vec3(.012);if(uInk>.01)c=mix(c,vec3(.030,.016,.075)+uFlashC*.0+vec3(.55,.50,1.3)*st(.70,1.-max(dot(n,V),0.)),uInk);
      gl_FragColor=vec4(c,1.);}`
    });
  },
  face(fu, tex, off) {
    return new THREE.ShaderMaterial({
      vertexShader: VS_SKIN(), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: Object.assign(Mats.shared(), fu, { map: { value: tex }, uOff: { value: off }, uEye: { value: 0 }, uFar: { value: 0 }, uFar2: { value: 0 } }),
      fragmentShader: `varying vec3 vN,vW,vC,vM;varying vec2 vUv2;uniform sampler2D map;uniform vec2 uOff;uniform float uEye,uFar,uFar2;` + G_CHR + `void main(){
      vec2 fu=vUv2;{vec2 e=vec2(fu.x<.5?.328:.672,.565),d=fu-e;float w=1.-smoothstep(.55,1.,length(d*vec2(1./.172,1./.20)));fu=e+d*(1.-.26*uFar*w);vec2 m=vec2(.5,.23),b=fu-m;fu=m+b*(1.-.24*uFar*(1.-smoothstep(.5,1.,length(b*vec2(1./.20,1./.12)))));}
      vec4 t=texture2D(map,fu*vec2(.25,.5)+uOff);t=mix(t,vec4(t.rgb/max(t.a,.01)*smoothstep(.0,.62,t.a),smoothstep(.0,.62,t.a)),uFar*.85);if(uFar2>.02){vec4 q=texture2D(map,(fu-vec2(0.,.013))*vec2(.25,.5)+uOff,-1.);float lk=st(.45,q.a)*(1.-smoothstep(.20,.34,dot(q.rgb/max(q.a,.01),vec3(.33))));t=mix(t,vec4(.055,.03,.05,1.),lk*uFar2*.8*smoothstep(.590,.612,fu.y));}vec3 b=t.rgb/max(t.a,.01);vec3 n=normalize(vN);
      if(uDmg>.25){vec2 p=vUv2;float k=st(.25,uDmg),k2=st(.55,uDmg),k3=st(.76,uDmg);float l=max(max(seg(p,vec2(.665,.405),vec2(.800,.345),.0075),seg(p,vec2(.690,.372),vec2(.790,.318),.006))*k,max(seg(p,vec2(.235,.330),vec2(.330,.395),.0075),seg(p,vec2(.415,.80),vec2(.500,.745),.007))*k2);l=max(l,seg(p,vec2(.60,.185),vec2(.635,.235),.010)*k3);
        float s=st(.60-.10*k3,vn(p*8.+2.)*.7+vn(p*23.)*.3)*(1.-smoothstep(.10,.17,length((p-vec2(.27,.36))*vec2(1.,1.3))))*k2*.55;s=max(s,st(.55,vn(p*9.+5.)*.7+vn(p*25.)*.3)*(1.-smoothstep(.06,.13,length(p-vec2(.70,.78))))*k*.5);l*=1.-.7*uFar;s*=1.-.8*uFar;
        float da=max(l,s);vec3 dc=mix(vec3(.24,.13,.11),vec3(.50,.06,.05),l/max(da,.01));b=mix(mix(dc,b,t.a),dc,l*(1.-step(.46,p.y)*step(p.y,.68)));t.a=max(t.a,da);}
      if(t.a<.02)discard;
      vec3 tq=normalize(cross(uL,vec3(0.,1.,0.)))*.0135;vec3 c=chr(b,n,normalize(cameraPosition-vW),vW,vec3(0.),1.,max(shd(vW,n,.024),max(shd(vW+tq,n,.024),shd(vW-tq,n,.024))),0.);
      float s=max(b.r,max(b.g,b.b))-min(b.r,min(b.g,b.b));float iris=smoothstep(.30,.45,s)*step(.46,vUv2.y)*step(vUv2.y,.68);
      c=mix(c,b*(1.08+uEye*2.4),max(iris*.85,uEye*iris));c=mix(c,b*.95,.38);c=mix(c,uFlashC*mix(.16,1.05,st(.42,dot(b,vec3(.33)))),uFlash);c=mix(c,vec3(.030,.016,.075),uInk);
      gl_FragColor=vec4(c,t.a);}`
    });
  },
  outline(fu, w = 1) {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: Object.assign({ uOW: { value: w }, uRA: U.uRA, uRB: U.uRB }, fu),
      vertexShader: `attribute vec3 aCol;attribute vec3 aMat;attribute vec3 sn;attribute vec3 aId;varying vec3 vC;varying float vE;uniform float uOW;
      #include <common>
      #include <skinning_pars_vertex>
      void main(){
       #include <skinbase_vertex>
       vec3 objectNormal=sn;
       #include <skinnormal_vertex>
       vec3 transformed=position;
       #include <skinning_vertex>
       #ifdef USE_INSTANCING
        transformed=(instanceMatrix*vec4(transformed,1.)).xyz;objectNormal=mat3(instanceMatrix)*objectNormal;
       #endif
       vec4 wp=modelMatrix*vec4(transformed,1.);vec3 n=normalize(mat3(modelMatrix)*objectNormal);
       float d=-(viewMatrix*wp).z;wp.xyz+=n*clamp(d*.0020,.0018,.03)*uOW*aMat.z*mix(1.45,.72,smoothstep(-.5,.6,dot(n,normalize(vec3(-.45,.72,.55)))));float fg=fract(aId.x);if(fg>.25&&fg<.45)wp.xyz+=normalize(wp.xyz-cameraPosition)*.013;
       vC=aCol;vE=aMat.x*(floor(aId.x+.5)==4.?smoothstep(.62,.85,aId.z)*step(4.01,aId.x):1.);gl_Position=projectionMatrix*viewMatrix*wp;}`,
      fragmentShader: `varying vec3 vC;varying float vE;uniform vec3 uAura;uniform float uPow,uFlash;uniform vec3 uFlashC;
      void main(){vec3 c=vC*vC*.22+vec3(.014,.010,.020);c=mix(c,uAura*.55,clamp(uPow-.75,0.,1.)*.5);c=mix(c,vC*1.4,vE*.8);gl_FragColor=vec4(mix(c,uFlashC,uFlash),1.);}`
    });
  },
  depth() {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide, colorWrite: false,
      vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      void main(){
       #include <skinbase_vertex>
       vec3 transformed=position;
       #include <skinning_vertex>
       gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(transformed,1.);}`,
      fragmentShader: 'void main(){gl_FragColor=vec4(1.);}'
    });
  },
  /* Flat shadow projected along the key light; MIN blending stops overlaps from doubling up. */
  shadow() {
    return new THREE.ShaderMaterial({
      uniforms: { uL: U.uL, uRA: U.uRA, uRB: U.uRB }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `uniform vec3 uL;varying float vR;
      #include <common>
      #include <skinning_pars_vertex>
      void main(){
       #include <skinbase_vertex>
       vec3 transformed=position;
       #include <skinning_vertex>
       vec4 wp=modelMatrix*vec4(transformed,1.);float h=max(wp.y,0.);wp.xz-=uL.xz/uL.y*h*.8;wp.y=.012;vR=length(wp.xz);gl_Position=projectionMatrix*viewMatrix*wp;}`,
      fragmentShader: `uniform float uRA,uRB;varying float vR;void main(){if(vR>21.5)discard;vec3 c=vec3(.035,.06,.075);c=mix(c,vec3(.05,.0,.01),uRA);c=mix(c,vec3(.03,.02,.09),uRB);gl_FragColor=vec4(c,1.);}`
    });
  },
  mask(ch) {
    return new THREE.ShaderMaterial({
      uniforms: { c: { value: ch ? v3(0, 1, 0) : v3(1, 0, 0) } }, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true, side: THREE.DoubleSide,
      vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      void main(){
       #include <skinbase_vertex>
       vec3 transformed=position;
       #include <skinning_vertex>
       gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(transformed,1.);
       #ifdef USE_SKINNING
       if(abs(skinIndex.x-${B.halo}.)<.5)gl_Position=vec4(9.,9.,9.,1.);
       #endif
      }`,
      fragmentShader: `uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}`
    });
  },
  ghost() {
    return new THREE.ShaderMaterial({
      uniforms: { c: { value: v3() }, a: { value: 0 }, fl: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: VS_SKIN(),
      fragmentShader: `varying vec3 vN,vW;uniform vec3 c;uniform float a,fl;void main(){float r=1.-abs(dot(normalize(vN),normalize(cameraPosition-vW)));float k=min(a,1.);gl_FragColor=mix(vec4(c*(.12+smoothstep(.35,.9,r)*1.1)*a,0.),vec4(mix(c*.62,c*1.5,step(.62,r))*k*.80,k*.80),fl);}`
    });
  },
  /* Cloth: ink border drawn in UV space; mode 1 flame hem, 2 captain's coat, 3 torn scarf, 4 plain. */
  cloth(fu, o) {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: Object.assign(Mats.shared(), fu, { cA: { value: rgb(o.a) }, cB: { value: rgb(o.b) }, cC: { value: rgb(o.c) }, mode: { value: o.mode }, map: { value: o.map || null } }),
      vertexShader: `varying vec3 vN,vW;varying vec2 vU;void main(){vU=uv;vN=normal;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vN,vW;varying vec2 vU;uniform vec3 cA,cB,cC;uniform float mode;uniform sampler2D map;` + G_CHR + `void main(){
      vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-vW);bool fr=gl_FrontFacing;vec3 b=fr?cA:cB;float em=0.,ln=0.;
      float ex=min(vU.x,1.-vU.x),ey=1.-vU.y-(mode>1.5&&mode<2.5?.016*(1.+sin(vU.x*34.56)):0.);if(ey<0.)discard;float ink=0.;
      // folds hang from the pinned edge and open toward the hem
      float fd=mode>1.5&&mode<2.5?.5+.5*sin(vU.x*34.56+vn(vec2(vU.x*3.,vU.y*1.7))*2.6-.6):vn(vec2(vU.x*(mode>2.5?5.:11.)+vn(vU*3.)*.8,vU.y*1.4+mode*3.)),f2=vn(vec2(vU.x*23.,vU.y*2.2));if(mode>1.5&&mode<2.5)fd=mix(.62,fd,max(smoothstep(.10,.19,abs(vU.x-.5)),smoothstep(.70,.86,vU.y)));vec3 T=normalize(cross(n,vec3(.03,1.,.02)));n=normalize(n+T*((fd-.5)*1.35+(f2-.5)*.45)*smoothstep(.0,.3,vU.y));
      ln=(1.-st(mode>1.5&&mode<2.5?.030:.022,abs(fd-(mode>1.5&&mode<2.5?.07:.40))))*smoothstep(.10,.45,vU.y)*step(.35,f2+(mode>1.5&&mode<2.5?.25:0.))*.6;
      if(mode<1.5){float f=fbm2(vec2(vU.x*9.,3.))*.30+abs(fract(vU.x*4.)-.5)*.34+.06*vn(vec2(vU.x*31.,uT*2.));float h=ey-.02;
        if(h<f){b=cC;if(h<f-.07)b=mix(cC,vec3(1.,.55,.14),.8);if(h<f-.17)b=vec3(1.,.86,.45);em=.10+.35*uPow;ln=0.;}else if(h<f+.018)b*=.3;
        float te=vn(vec2(vU.x*17.,1.))*.09;if(ey<te)discard;ink=step(ey,te+.02);ink=max(ink,step(ex,.018));}
      else if(mode<2.5){{float wv=st(0.,(.06+.34*vU.y)*step(.10,vU.y)-fd)*(1.-.5*step(.86,vU.y));b*=mix(vec3(1.),vec3(.68,.66,.86),wv*(fr?.95:.55));}float bd=min(ex*1.9,ey);
        if(fr){float g=vU.y+.10*abs(vU.x-.5)*2.-.80,cl=vn(vU*vec2(5.,4.)+2.)*.62+vn(vU*vec2(13.,9.))*.28+vn(vU*vec2(31.,23.))*.10,e=g+(cl-.5)*.46,k=st(0.,e),k2=st(.10,e);
          b=mix(b,cB*1.15+vec3(.10,.10,.16),k);b=mix(b,cB*.48,k2);ln=max(ln*(1.-k*.5),(1.-st(.006,abs(e)))*.9);
          vec2 w=vU*vec2(17.,21.),i=floor(w),f=fract(w)-.5-(h22(i)-.5)*.5;float sz=.10+.20*h21(i+7.),on=step(.62,h21(i))*k2;float sr=max(1.-st(sz*.34,abs(f.x)+abs(f.y)),1.-st(.018,abs(f.x)*abs(f.y)*26.+max(abs(f.x),abs(f.y))*.09/sz-.030));b=mix(b,vec3(1.,.95,.82),sr*on);em=max(em,sr*on*(.10+.5*uPow));}if(bd<.055){b=cC;ln=0.;}else if(bd<.064)b=vec3(.05);else if(bd<.078)b=mix(b,cC,.9);if(bd<.010)ink=1.;
        if(fr){vec2 q=(vU-vec2(.5,.45))*vec2(3.9,2.95)+.5;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float k=texture2D(map,vec2(1.-q.x,1.-q.y)).a;b=mix(b,vec3(.055,.05,.10),k);ln*=1.-k;gRk=max(gRk,.6*k);}}
        else{vec2 w=vU*vec2(13.,15.);vec2 i=floor(w);float s=step(.80,h21(i));vec2 z=abs(fract(w)-.5);float k=(1.-st(.10,z.x+z.y))*s+(1.-st(.03,z.x*z.y*22.+max(z.x,z.y)*.12))*s;b+=uAura*k*(.35+.9*uPow);}}
      else if(mode<3.5){float te=vn(vec2(vU.x*9.,vU.y*2.))*.16;if(ey<te)discard;ink=max(step(ex,.045),step(ey,te+.016));if(vU.y>.78&&vU.y<.83)b=cC;if(ey<te+.05){em=.35*uPow;b=mix(b,vec3(1.,.5,.15),.6);}}
      else{ink=step(ex,.05);}
      if(uDmg>.05){float rg=1.-vU.y-(.02+.34*max(0.,uDmg-.12))*smoothstep(.34,.80,vn(vec2(vU.x*9.,mode*3.1))*.62+vn(vec2(vU.x*27.,mode+5.))*.38);if(rg<0.)discard;ink=max(ink,step(rg,.012));float hz=(vn(vU*vec2(7.,8.)+mode*5.3)*.7+vn(vU*vec2(19.,21.)+mode)*.3)*(1.-smoothstep(.62,.74,vU.y))*(.62+.38*smoothstep(.0,.12,ex)),lm=.95-.42*uDmg;if(hz>lm)discard;ink=max(ink,step(lm-.03,hz));float w=vn(vU*vec2(10.,13.)+9.)*.68+vn(vU*27.+mode)*.32;b=mix(b,b*.42+vec3(.05,.042,.038),st(.92-.30*uDmg,w)*.75);}
      vec3 c=chr(b,n,V,vW,vec3(em,0.,0.),0.,shd(vW,n,.03),.7);c=mix(c,c*vec3(.34,.28,.38),ln);c=mix(c,uFlashC*mix(.20,.96,st(.22,dot(n,uL))*(1.-ln)),uFlash);c=mix(c,vec3(.040,.022,.095),uInk);if(uFlash<.96)c=min(c,vec3(.90,.89,.92)+em*3.);c=mix(c,vec3(.016,.012,.024),ink);gl_FragColor=vec4(c,1.);}`
    });
  }
};
