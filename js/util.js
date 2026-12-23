'use strict';
/* Shared maths, easing, noise and the uniforms every material reads. */
THREE.ColorManagement.enabled = false;

const PI = Math.PI, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
const E = {
  l: t => t,
  i: t => t * t * t,
  o: t => 1 - Math.pow(1 - t, 3),
  s: t => t * t * (3 - 2 * t),
  b: t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
  x: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)
};
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rgb = h => { const c = new THREE.Color(h); return v3(c.r, c.g, c.b); };
const UP = v3(0, 1, 0);

/* Uniform objects shared by reference across materials. */
const U = {
  uT: { value: 0 },
  uL: { value: v3(-.45, .72, .55).normalize() },
  uFP: { value: [v3(), v3(), v3()] },          // effect lights: fighter 1, fighter 2, flash
  uFC: { value: [v3(), v3(), v3()] },
  uRA: { value: 0 }, uRB: { value: 0 },        // realm blend: cinder / zenith
  uRC: { value: v3() }, uRR: { value: 0 },     // realm wipe centre and radius
  uNear: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uTense: { value: 0 },
  uStorm: { value: 0 }, uBlood: { value: 0 },  // the sky of rounds two and three
  uBolt: { value: 0 }, uBoltD: { value: v3(0, .3, -1) },
  uBt: { value: 0 }        // kick drum, 0..1
};

const G_NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+17.17));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
float fbm2(vec2 p){return vn(p)*.62+vn(p*2.1+7.7)*.38;}
vec2 voro(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 r=g+h22(i+g)-f;float d=dot(r,r);
 if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(sqrt(a),sqrt(b));}
`;

const G_LIGHT = /* glsl */`
uniform vec3 uL;uniform vec3 uFP[3];uniform vec3 uFC[3];
vec3 fxl(vec3 p,vec3 n){vec3 s=vec3(0.);
 for(int i=0;i<3;i++){vec3 d=uFP[i]-p;float l=length(d)+.001;
 float k=max(dot(n,d/l)*.6+.4,0.)/(1.+l*l*.3);
 s+=uFC[i]*(floor(k*7.)/7.*.7+k*.3);}return s;}
`;
