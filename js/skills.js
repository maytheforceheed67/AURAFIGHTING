'use strict';
/* Move events, projectiles, the beam, and the extra effects they need. */
const BLK = [v3(.9, .02, .05), v3(.02, 0, .02), v3(1.5, .25, .25)];     // flashpoint black-red
const GUARD_C = [v3(.25, .55, .75), v3(.6, .9, 1), v3(1.3, 1.4, 1.5)];

FX.cue = f => { const o = f.opp, m = FX.mat('ring', [v3(1, .95, .8), v3(1, .9, .7), v3(1.4, 1.3, 1.1)]), e = mesh(FX.gPl, m, 18); m.depthTest = false; FX.add(e, .13, k => { m.uniforms.t.value = .74; e.scale.setScalar(lerp(.95, .30, k)); e.position.copy(o.pos).y += 1.15; face(e); }); };
FX.block = (p, o, dir) => { const c = GUARD_C; FX.ring(p, c, 1.1, .22, false); FX.p(PT.star, p, _b.set(0, 0, 0), .5, c[2], .12, { vr: 0 }); for (let i = 0; i < 7; i++) { sph(rnd(2, 5), _b).addScaledVector(dir, -1); FX.p(PT.streak, p, _b, .05, c[1], rnd(.12, .25), { d: 5 }); } FX.light(p, c[1], 1.2); };
FX.shatter = o => { const p = o.mid(v3()); FX.burst(p, GUARD_C, 2.4, .28); FX.ring(p, GUARD_C, 3, .4, false); for (let i = 0; i < 26; i++) { sph(rnd(3, 9), _b); FX.p(PT.petal, p, _b, rnd(.05, .14), pick(GUARD_C), rnd(.4, .9), { g: 9, d: 1.5, vr: rnd(-14, 14) }); } R.wave(p, .03, 1.6, .4); };
FX.vanish = (f, q) => { const p = f.mid(v3()); for (let i = 0; i < (q ? 3 : 7); i++) FX.line(_a.copy(p).add(sph(.35, _b)).setY(p.y + rnd(-.9, .9)), _b.set(rnd(-1, 1), rnd(-.05, .05), rnd(-1, 1)), f.cols, rnd(.5, 1.3), .025, .2); if (!q) FX.ring(p, f.cols, 1.7, .25, false); };
{ let g; FX.fist = f => {   // one blow of the flurry: a solid blue fist with an inked edge and a small hot knuckle
  if (!g) { const b = new Builder(), q = 1.42; fistPart(b, (x, y, z) => [-z * q, y * q, (x - .035) * q], p => [-p.z, p.y, p.x], q, [[0, 1]], { col: '#fff', mat: [0, 0, 1], id: 0 }); b.loft([[-.05, .044], [-.10, .058], [-.18, .054], [-.30, .034], [-.40, .006]].map(([z, r]) => ({ p: [0, 0, z], a: r, b: r })), 10, { u: [1, 0, 0], v: [0, 1, 0], col: '#fff', mat: [0, 0, 1] }); g = b.geo(false); }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, a: { value: f.awk ? f.cols[0].clone() : v3(.32, .40, 1.12) }, b: { value: f.cols[1].clone() } }, vertexShader: VS_SKIN().replace('void main(){', 'varying float vz;void main(){vz=position.z;'), fragmentShader: 'varying vec3 vN,vW,vI;varying float vz;uniform vec3 a,b;uniform float t;void main(){vec3 n=normalize(vN);float r=abs(dot(n,normalize(cameraPosition-vW)));float d=dot(n,normalize(vec3(-.30,.86,.42)));vec3 c=mix(a*vec3(.24,.22,.36),a,step(-.08,d));c=mix(c,mix(a,b,.62),step(.46,d));c=mix(c,vec3(1.30),step(.80,d)*step(-.02,vz));float fr=vI.x-floor(vI.x);if(fr>.2){float sd=min(abs(vI.y-.215),abs(vI.y-.785));c=mix(c,vec3(.010,.012,.060),step(sd,.055)*step(.06,vI.z));}c=mix(vec3(.010,.012,.060),c,step(.34,r));float an=floor(atan(vN.y,vN.x)*3.2),tr=.13+.26*fract(sin(an*12.98)*4375.5);if(vz<-.06&&-vz>tr*(1.-.45*t))discard;float k=1.-smoothstep(.62,1.,t);gl_FragColor=vec4(c*k,k*.96);}' });
  const n = f.fistN = (f.fistN || 0) + 1, e = mesh(g, m, 14), rt = f.right(v3()), ox = (n & 1 ? -1 : 1) * rnd(.08, .42), oy = [-.34, .16, -.10, .32][n & 3] + rnd(-.06, .06), z = rnd(.25, .50), s = rnd(1.55, 2.1); FX.add(e, .150, k => { m.uniforms.t.value = k; e.position.copy(f.pos).addScaledVector(rt, ox * (1 - k * .5)).addScaledVector(f.fwd, z + E.o(k) * .85); e.position.y += 1.20 + oy * (1 - k * .4); e.rotation.set(oy * .25, f.yaw + ox * .3, (n & 1 ? 1 : -1) * .5); e.scale.setScalar(s); });
}; }

/* ---- projectiles ---- */
const Proj = { a: [] };
Proj.add = o => { Proj.a.push(Object.assign({ t: 0, life: 90, hp: 1, r: .8 }, o)); return o; };
Proj.kill = (p, boom) => { p.dead = true; if (p.fx) p.fx.dead = true; if (p.lens) p.lens.life = 0; if (boom) FX.boom(p.pos.clone(), p.f.cols, boom); };
Proj.step = () => {
  for (const p of Proj.a) {
    if (p.dead) continue; p.t++; if (p.vel) p.pos.addScaledVector(p.vel, DT); if (p.upd) p.upd(p); if (p.dead) continue;
    if (p.t > p.life || Math.hypot(p.pos.x, p.pos.z) > Arena.R + 1.2) { if (p.end) p.end(p); else { FX.burst(p.pos, p.f.cols, 1.4, .2); Proj.kill(p); } continue; }
    for (const q of Proj.a) if (q !== p && !q.dead && !p.dead && q.f !== p.f && q.pos.distanceTo(p.pos) < p.r + q.r) { const m = q.pos.clone().lerp(p.pos, .5); G.shake(.4); Snd.play('clash'); FX.boom(m, p.hp >= q.hp ? p.f.cols : q.f.cols, .7); const a = p.hp, b = q.hp; p.hp -= b; q.hp -= a; if (p.hp <= 0) Proj.kill(p); if (q.hp <= 0) Proj.kill(q); }
    if (p.dead || !p.h) continue; const o = p.f.opp, dy = o.pos.y + 1 - p.pos.y;
    if (Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < p.r + .4 && Math.abs(dy) < p.r * .6 + 1.1) {
      const d = p.vel ? _d.copy(p.vel).setY(0).normalize().clone() : o.pos.clone().sub(p.pos).setY(0).normalize(), r = p.f.strike(p.h, { dir: d });
      if (r === 'parry') { p.f = o; p.vel.multiplyScalar(-1.35); p.t = 0; p.recol && p.recol(o); continue; } if (r === 'hit' || r === 'block') { if (r === 'block') FX.burst(p.pos, p.f.cols, 1.6, .18); if (r === 'hit') FX.boom(o.mid(v3()), p.f.cols, .6); Proj.kill(p); }
    }
  }
  Proj.a = Proj.a.filter(p => !p.dead);
};
Proj.clear = () => { Proj.a.forEach(p => Proj.kill(p)); Proj.a.length = 0; };

const EV = {
  thrust: f => { const p = f.mid(v3(), 1.3).addScaledVector(f.fwd, 1.6); _qt.setFromEuler(_eu.set(0, f.yaw, 0)); FX.ring(p, f.cols, 1.6, .3, false, _qt.clone()); FX.ring(p.clone().addScaledVector(f.fwd, .8), f.cols, 1.0, .3, false, _qt.clone()); FX.line(p.clone().addScaledVector(f.fwd, 2.5), f.fwd, f.cols, 2.9, .085, .24); FX.puff(f.pos, 6, .5); },
  quake: f => { const p = f.pos.clone().addScaledVector(f.fwd, 1.5); p.y = 0; FX.slabs(p, 1.05, 7); FX.crack(p, f.cols, 1.8, 8); FX.debris(p, 9, 5); FX.puff(p, 8, .6, FX.dustC, 5, 1.2); FX.ring(p, f.cols, 3, .45); for (let i = 0; i < 14; i++) { const a = rnd(TAU); FX.p(PT.flame, _a.set(p.x + Math.cos(a) * .7, .3, p.z + Math.sin(a) * .7), _b.set(Math.cos(a) * 2, rnd(2, 5), Math.sin(a) * 2), rnd(.15, .35), pick(f.cols), rnd(.3, .6), { d: 3 }); } G.shake(.4); Snd.play('slam'); },
  fistL: f => punch(f, B.haL), fistR: f => punch(f, B.haR),
  fistCharge: f => { const p = f.hand(B.haR); for (let i = 0; i < 12; i++) { sph(rnd(.5, .9), _a); FX.p(PT.streak, _b.copy(p).add(_a), _a.multiplyScalar(-6), .03, f.cols[1], .13, { d: 0 }); } FX.p(PT.glow, p, _a.set(0, 0, 0), .5, f.cols[1], .25); for (let i = 0; i < 3; i++) FX.bolt(p, _b.copy(p).add(sph(.5, _a)).clone(), f.cols, .02, .14, .3); },
  shock: f => { const p = f.mid(v3(), 1.3).addScaledVector(f.fwd, 1.0); _qt.setFromEuler(_eu.set(0, f.yaw, 0)); for (let i = 0; i < 2; i++) FX.ring(p.clone().addScaledVector(f.fwd, i * .8), f.cols, .95 + i * .75, .22 + i * .08, false, _qt.clone()); for (let i = 0; i < 5; i++) FX.p(PT.streak, p, _b.copy(f.fwd).multiplyScalar(rnd(9, 20)).add(sph(2.4, _a)), rnd(.05, .10), pick(f.cols), rnd(.14, .24), { d: 4 }); for (let i = 0; i < 4; i++) FX.bolt(p, _b.copy(p).addScaledVector(f.fwd, rnd(1, 2.4)).add(sph(.8, _a)).clone(), f.cols, .035, .16, .25); FX.puff(f.pos, 7, .5); FX.crack(f.pos, f.cols, .9, 4); },
  upshock: f => { FX.slabs(f.pos, .8, 5); FX.pillar(f.pos.clone().addScaledVector(f.fwd, .7), f.cols, .55, 3.2, .4); FX.crack(f.pos, f.cols, 1.1, 5); },
  flashFx: f => { const p = f.mid(v3(), 1.25).addScaledVector(f.fwd, 1.1); FX.flashpoint(p, f.fwd); },

  crescent: f => {
    const fire = (roll, yo, s, dl) => {
      const d = f.fwd.clone().applyAxisAngle(UP, yo), cols = f.cols, m = FX.mat('arc', cols, { g: { value: v3(2.7, 1.25, .62) }, dk: { value: f.awk ? 1 : 0 }, full: { value: 1 } }), e = mesh(FX.gArc, m, 13), pos = f.mid(v3(), 1.05).addScaledVector(d, .9), yaw = Math.atan2(d.x, d.z);
      const fx = FX.add(e, 0, () => { m.uniforms.t.value = .12 + Math.sin(U.uT.value * 40) * .03; e.position.copy(pos).addScaledVector(d, -.5 * s); e.quaternion.setFromEuler(_eu.set(0, yaw, 0)).multiply(_qt.setFromEuler(_eu.set(0, 0, roll))); e.scale.setScalar(s); });
      Proj.add({ f, pos, vel: d.multiplyScalar(f.awk ? 17 : 14.5), r: .8 * s, life: 70, hp: 1, fx, h: H_(0, 0, f.awk ? 48 : 70, 1, { kind: 'blow', kb: 6, up: 5, stop: 8, pw: 1.7, g: 16, sfx: 'fireHit' }), upd: p => { if (p.t % 2 === 0) { FX.p(PT.flame, _a.copy(p.pos).add(sph(.6 * s, _b)), _b.set(0, 1, 0).addScaledVector(p.vel, .15), rnd(.14, .3), pick([p.f.cols[0], p.f.cols[1]]), rnd(.2, .45), { d: 2 }); } if (p.t % 5 === 0 && p.pos.y < 1.5) FX.p(PT.ember, _a.set(p.pos.x, .1, p.pos.z), _b.set(rnd(-1, 1), rnd(1, 3), rnd(-1, 1)), .04, p.f.cols[2], .5, { g: 5 }); } });
    };
    if (f.awk) { fire(.7, 0, 1.15); fire(-.6, .22, 1); fire(-.6, -.22, 1); } else fire(.7, 0, 1.1);
    G.shake(.25);
  },

  iaiCharge: f => { FX.line(f.mid(v3(), 1), f.right(_a).clone(), f.cols, 3, .03, .25); R.fx.dark = .5; FX.p(PT.star, f.hand(B.haR), _a.set(0, 0, 0), .8, f.cols[2], .3, { vr: 0 }); },
  iaiGo: f => {
    const o = f.opp, s = f.pos.clone(); f.turn(1); _a.subVectors(o.pos, f.pos); const along = _a.dot(f.fwd), hitl = along > 0 && along < 7.6 && Math.abs(o.pos.y - f.pos.y) < 1.8, L = hitl ? along + 2.1 : 6.2, end = s.clone().addScaledVector(f.fwd, L), dir = f.fwd.clone();
    let r = null; if (hitl) { f.hitDir = dir; r = f.strike(H_(0, 0, 14, 9, { stun: 44, kb: 0, stop: 3, g: 26, pw: .4, freeze: 1, quiet: 0 }), { dir }); }
    if (r === 'parry') return; f.warp(end); f.yaw = Math.atan2(dir.x, dir.z); f.face(); f.cut = r === 'hit' ? { c: o.mid(v3(), 1.1), dir } : null; if (r === 'hit') { o.frozen = true; }
    const c = s.clone().lerp(end, .5).setY(s.y + 1.1); { f.rig.tick = false; const P = new Float32Array(f.pose.length); f.sample(f.move.k, 17, P); for (let i = 0; i < 3; i++) { f.rig.solve(P, _a.copy(s).lerp(end, .10 + i * .27), f.yaw); f.body.ghost(f.cols[0], .95 + i * .12, 1); } f.rig.solve(f.pose, f.pos, f.yaw); }
    const cd = dir.clone().setY(.087).normalize(); FX.line(c, cd, f.cols, L * 1.35, .050, .55); FX.line(c, cd, [v3(), v3(), v3(.03, .0, .01)], L * 1.12, .017, .62); FX.puff(s, 10, .6, FX.dustC, 6); Snd.play('iai'); G.shake(.3); R.fx.dark = .75; R.fx.ab = 1.2; for (let i = 0; i < 12; i++) FX.p(PT.flame, _a.copy(s).lerp(end, i / 12).setY(.2), _b.set(rnd(-1, 1), rnd(1, 3), rnd(-1, 1)), rnd(.15, .3), pick(f.cols), rnd(.3, .7), { d: 2 });
  },
  iaiEnd: f => {
    R.fx.dark = 0; Snd.play('sheath'); if (!f.cut) return; const o = f.opp, c = o.mid(v3(), 1.1), n = f.awk ? 9 : 5; for (let i = 0; i < n; i++) FX.line(_a.copy(c).add(sph(.25, _b)).clone(), sph(1, _b).clone(), f.cols, rnd(2.4, 4.4), .07, .3 + i * .02);
    o.frozen = false; f.strike(H_(0, 0, f.awk ? 150 : 112, 99, { kind: 'blow', kb: 7, up: 7, stop: 12, pw: 2.5, raw: 1, sfx: 'cutH' }), { dir: f.cut.dir }); FX.boom(c, f.cols, .8); f.stop = 0;
  },

  /* the serpent: a flame tube on a tightening helix, with a horned head */
  serpent: f => {
    if (f.ground) { f.air = true; f.pos.y = .05; } f.vel.set(f.fwd.x * 1.5, 10.5, f.fwd.z * 1.5); FX.crack(f.pos, f.cols, 1.8, 8); FX.pillar(f.pos.clone(), f.cols, .6, 3.6, .34); FX.slabs(f.pos, 1.25, 10); FX.debris(f.pos, 10, 6); G.shake(.35); FX.serpent(f, 1.35, 0, .95); if (f.awk) FX.serpent(f, 2.0, PI, .95);
  },

  orbHand: f => { const e = mesh(FX.gPl, FX.mat('hole', f.cols), 15); FX.add(e, .24, k => { e.material.uniforms.t.value = 1; f.hand(B.paR, e.position); face(e); e.scale.setScalar(.12 + k * .5); }); },
  collapse: f => {
    const d = f.fwd.clone(), pos = f.mid(v3(), 1.25).addScaledVector(d, .9), big = f.awk ? 1.4 : 1, m = FX.mat('hole', f.cols), e = mesh(FX.gPl, m, 15); let s = .2;
    const fx = FX.add(e, 0, () => { m.uniforms.t.value = 1; e.position.copy(pos); face(e); e.scale.setScalar(s * (1 + Math.sin(U.uT.value * 30) * .04)); });
    const lens = { p: pos, s: -.05, r: .06, speed: 0, life: 9, t: 0 }; if (R.waves.length > 3) R.waves.shift(); R.waves.push(lens); Snd.play('gravity');
    Proj.add({
      f, pos, vel: d.multiplyScalar(f.awk ? 5.5 : 3.8), r: .5, life: 100, hp: 2, fx, lens, n: 0, upd: p => {
        s = Math.min(1.15 * big, s + .06); lens.r = clamp((f.scrS || .1) * .9, .03, .3); const o = p.f.opp; _a.subVectors(p.pos, o.pos).setY(0); const L = _a.length(), R_ = 5 * big;
        if (L < R_ && o.st !== 'cine' && !(o.inv > 0)) { const k = (1 - L / R_) * (o.st === 'guard' ? .5 : 1) * (o.st === 'dash' ? .15 : 1); o.pos.addScaledVector(_a.normalize(), Math.min(L, k * 5.6 * DT)); if (o.air && o.st === 'airhit') o.vel.y += (p.pos.y - 1 - o.pos.y) * .5; }
        if (p.t % 2 === 0) { const a = rnd(TAU), r = rnd(1, 2.6) * big; _a.set(p.pos.x + Math.cos(a) * r, p.pos.y + rnd(-1, 1), p.pos.z + Math.sin(a) * r); FX.p(PT.streak, _a, _b.subVectors(p.pos, _a).multiplyScalar(3.4), .035, pick(p.f.cols), .24, { d: 0 }); } if (p.t % 14 === 0) { FX.slabs(p.pos.clone().setY(0), .9 * big, 2, { hold: .7 }); FX.crack(p.pos.clone().setY(0), p.f.cols, .8 * big, 3); } if (p.t % 5 === 0) { const a = rnd(TAU); FX.rock(_a.set(p.pos.x + Math.cos(a) * 1.8, .1, p.pos.z + Math.sin(a) * 1.8), _b.set(-Math.sin(a) * 2, 3, Math.cos(a) * 2), rnd(.05, .13), 1.5, 1.4); }
        for (const k of FX.rocks) { _a.subVectors(p.pos, k.p); const l = _a.length(); if (l < 4) { _a.multiplyScalar(1 / (l + .1)); k.v.addScaledVector(_a, 34 * DT); k.v.x += -_a.z * 14 * DT; k.v.z += _a.x * 14 * DT; k.v.multiplyScalar(.965); if (l < .3) k.t = k.l; } }
        if (L < 1.25 * big && Math.abs(o.pos.y + 1 - p.pos.y) < 1.6) { p.vel.multiplyScalar(.7); if (p.t % 11 === 0) { const r = p.f.strike(H_(0, 0, 13, 9, { stun: 22, kb: 0, stop: 2, g: 6, pw: .5, sfx: 'zap', aura: 1 }), { dir: _c.subVectors(o.pos, p.f.pos).setY(0).normalize().clone() }); if (r === 'parry') { p.f = o; } if (r) p.n++; } } if (p.n >= 5) p.end(p);
      }, end: p => { const o = p.f.opp; Snd.play('implode'); FX.orb(p.pos, p.f.cols, 1.8 * big, .1, .22, { hold: 1 }); R.fx.ab = 1.5; const q = p.pos.clone(), F = p.f; Proj.kill(p); G.later(10, () => { if (!Cam.face) { FX.voidBoom(q, F.cols, 1 * big); G.shake(.5); } if (o.pos.distanceTo(q) < 2.8 * big && !G.cine) F.strike(H_(0, 0, 58, 9, { kind: 'launch', kb: 2.5, up: 10.5, stop: 9, pw: 2, g: 18 }), { dir: _c.subVectors(o.pos, F.pos).setY(0).normalize().clone() }); }); }
    }); G.shake(.2);
  },
  rushStart: f => { EV.fistCharge(f); FX.ring(f.pos, f.cols, 2.6, .4); },

  beamCharge: f => { const m = FX.mat('orb', f.cols, { wob: { value: .2 }, hol: { value: 0 } }), e = mesh(FX.gSp, m, 14), mv = f.move; FX.add(e, .56, (k, dt, q) => { if (f.move !== mv) { q.dead = true; return; } m.uniforms.t.value = 0; e.position.copy(f.rig.p[B.haR]).add(f.rig.p[B.haL]).multiplyScalar(.5); e.scale.setScalar(.05 + k * .24); if (Math.random() < .7) { sph(rnd(.8, 1.6), _a); FX.p(PT.streak, _b.copy(e.position).add(_a), _a.multiplyScalar(-5), .03, pick(f.cols), .18, { d: 0 }); } FX.light(e.position, f.cols[1], 1 + k * 2); }); FX.crack(f.pos, f.cols, 1.3, 6); },
  beam: f => Beam.fire(f)
};
function punch(f, b) { const p = f.hand(b).addScaledVector(f.fwd, .25); _qt.setFromEuler(_eu.set(0, f.yaw, 0)); FX.ring(p, f.cols, .55, .16, false, _qt.clone()); for (let i = 0; i < 4; i++) FX.p(PT.streak, p, _a.copy(f.fwd).multiplyScalar(rnd(4, 9)).add(sph(1, _b)), .035, f.cols[1], .12, { d: 4 }); }
FX.flashpoint = (p, dir) => {
  R.fx.impA.set(.03, 0, .01); R.fx.impB.set(1, .06, .08); G.impact(p, 9, true, G.f.length > 1 ? (G.f[0].pos.distanceToSquared(p) - G.f[0].fwd.dot(dir) * 4 < G.f[1].pos.distanceToSquared(p) - G.f[1].fwd.dot(dir) * 4 ? 1 : 0) : -1); FX.burst(p, BLK, 4.6, .34); FX.burst(p, [v3(0, 0, 0), v3(.9, 0, .05), v3(1.8, .8, .8)], 3, .28); FX.ring(p, BLK, 4, .45, false);
  for (let i = 0; i < 12; i++) { _b.copy(p).add(sph(rnd(1.4, 3.6), _a)).addScaledVector(dir, 1.2); if (_b.y < .1) _b.y = .1; FX.bolt(p, _b.clone(), i & 1 ? BLK : [v3(.02, 0, .01), v3(.02, 0, .01), v3(.9, .05, .1)], rnd(.05, .11), rnd(.2, .42), .28); } G.shake(.9); FX.slabs(p.clone().setY(0), 1.4, 12); R.wave(p, .06, 2.2, .5); FX.crack(p, BLK, 2.4, 8); FX.debris(p, 12, 6);
};

/* helical flame serpent */
FX.serpent = (f, rad, ph, life) => {
  const N = 54, K = 8, g = new THREE.BufferGeometry(), P = new Float32Array((N + 1) * (K + 1) * 3), NN = new Float32Array(P.length), UV = [], I = [], c = f.pos.clone();
  for (let i = 0; i <= N; i++) for (let k = 0; k <= K; k++) { UV.push(k / K, i / N); if (i < N && k < K) { const a = i * (K + 1) + k; I.push(a, a + 1, a + K + 1, a + 1, a + K + 2, a + K + 1); } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(NN, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  const m = FX.mk(FX.VU, `varying vec2 u;varying vec3 vN,vW;uniform float uT,t,dk;uniform vec3 cA,cB,cC;` + G_AA + G_NOISE + `void main(){float f=abs(dot(normalize(vN),normalize(cameraPosition-vW)));float s=u.y*34.;vec2 q=vec2(fract(u.x*8.+floor(s)*.5)-.5,fract(s)-.85);float sc=length(q*vec2(1.,.9));float n=fbm2(vec2(u.x*6.,u.y*16.+uT*6.));float v=f*.98+(n-.5)*.75-smoothstep(.5,1.,u.y)*.65-max(0.,t-.7)*3.;float sr=st(.46,sc)*st(.26,v)*(1.-st(.80,v));vec3 c=mix(cA*1.1,mix(cB,vec3(.02,.004,.01),dk),st(.30,v));c=mix(c,mix(cC,cA,dk),st(.60,v)*(1.-.75*sr));c=mix(c,vec3(2.),st(.90,v)*(1.-dk*.6));c=mix(c,mix(cA*.35,cC*1.2,dk),sr*.85);float al=st(.09,v);if(al<.01)discard;gl_FragColor=vec4(c*al,al*.85);}`, { dk: { value: f.awk ? 1 : 0 }, t: { value: 0 }, cA: { value: f.cols[0].clone() }, cB: { value: f.cols[1].clone() }, cC: { value: f.cols[2].clone() } });
  const e = mesh(g, m, 13), hd = FX.serpentHead(f.cols); e.add(hd); const at = (s, o) => { const a = ph + s * 11.5, r = rad * (.75 + .35 * Math.sin(s * 3.2 + .4)); return o.set(c.x + Math.cos(a) * r, .2 + s * 2.85, c.z + Math.sin(a) * r); };
  const p = v3(), q = v3(), T = v3(), X = v3(), Y = v3(); const it = FX.add(e, life, k => {
    m.uniforms.t.value = k; c.x = damp(c.x, f.pos.x, 6, .016); c.z = damp(c.z, f.pos.z, 6, .016); const hs = clamp((k - .02) * 11), h = E.o(k) * 1.12, w0 = 1 - sstep(.10, .34, k), lf = .75 * w0;
    for (let i = 0; i <= N; i++) { const s = h - i / N * .78, ss = Math.max(0, s), w = .20 * Math.pow(1 - i / N, .82) * lerp(Math.min(1, i / 11), 1, hs) * sstep(0, .16, s) * (1 + .12 * Math.sin(i * .9 - k * 30)); at(ss, p); at(ss + .01, q); if (lf && i < 14) { p.y += lf * (1 - i / 14) ** 2; q.y += lf * Math.min(1, 1 - (i - .7) / 14) ** 2; } T.subVectors(q, p).normalize(); X.crossVectors(T, UP).normalize(); Y.crossVectors(X, T); for (let j = 0; j <= K; j++) { const a = j / K * TAU, x = Math.cos(a), y = Math.sin(a), o = (i * (K + 1) + j) * 3; NN[o] = X.x * x + Y.x * y; NN[o + 1] = X.y * x + Y.y * y; NN[o + 2] = X.z * x + Y.z * y; P[o] = p.x + NN[o] * w; P[o + 1] = p.y + NN[o + 1] * w; P[o + 2] = p.z + NN[o + 2] * w; } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; at(h, p); at(h + .02, q); T.subVectors(q, p).normalize(); if (w0 > 0) { _a.subVectors(f.opp.pos, f.pos).setY(0).normalize().multiplyScalar(.88).setY(.42); T.lerp(_a, w0).normalize(); } X.crossVectors(UP, T).normalize(); Y.crossVectors(T, X); hd.quaternion.setFromRotationMatrix(_m4.makeBasis(X, Y, T)); hd.position.copy(p); hd.position.y += lf; hd.scale.setScalar(1.75 * hs * (k > .8 ? (1 - k) * 5 : 1)); if (k < .9 && Math.random() < .5) FX.p(PT.leaf, _a.copy(at(h - rnd(.5), q)), _b.set(rnd(-2, 2), rnd(-.5, 2), rnd(-2, 2)), rnd(.06, .12), f.awk ? LEAF_K : LEAF_R, rnd(.6, 1.2), { d: 2, g: 1.2, vr: rnd(-6, 6) }); if (k < .9) for (let i = 0; i < 2; i++) FX.p(PT.flame, _a.copy(at(h - rnd(.6), q)).add(sph(.15, _b)), _b.set(rnd(-.5, .5), rnd(.5, 2), rnd(-.5, .5)), rnd(.1, .24), pick(f.cols), rnd(.25, .5), { d: 2 });
  }); it.own = true;
};
FX.serpentHead = cols => {
  const b = new Builder(), cA = cols[0].toArray(), cB = cols[1].toArray(), cC = cols[2].toArray(), u = { u: [1, 0, 0], v: [0, 1, 0] }, em = [.16, .1, 1];
  b.loft([[-.30, .13, .13, -.01], [-.14, .20, .15, .02], [.04, .215, .135, .045], [.22, .165, .095, .055], [.42, .115, .066, .045], [.60, .075, .045, .030], [.70, .030, .020, .015]].map(([z, a, h, y]) => ({ p: [0, y + .03, z], a, b: h, e: .72 })), 12, Object.assign({ col: (s, j) => s > 3 ? cB : cA, mat: em, cap0: true, cap1: true }, u));
  const jt = .70, jc = Math.cos(jt), js = Math.sin(jt), J_ = (y, z) => [y * jc - z * js - .055, y * js + z * jc];
  b.loft([[-.05, .15, .050], [.14, .125, .046], [.34, .085, .034], [.50, .035, .016]].map(([z, a, h]) => { const [y, q] = J_(0, z); return { p: [0, y, q], a, b: h, e: .8 }; }), 9, { u: [1, 0, 0], v: [0, jc, js], col: cA, mat: em, cap0: true, cap1: true });
  b.loft([[-.02, .10], [.20, .085], [.40, .040]].map(([z, a]) => { const [y, q] = J_(.045, z); return { p: [0, y, q], a, b: .012 }; }), 7, { u: [1, 0, 0], v: [0, jc, js], col: () => [.16, .01, .01], mat: () => [0, 0, 0], cap0: true, cap1: true });
  b.loft([[-.10, .10, .07], [.06, .135, .085], [.20, .11, .070], [.30, .07, .040]].map(([z, a, h]) => ({ p: [0, -.035 - z * .22, z], a, b: h, e: .9 })), 9, { u: [1, 0, 0], v: [0, 1, 0], col: () => [.10, .008, .012], mat: () => [0, 0, 0], cap0: true, cap1: true });
  for (const s of [-1, 1]) {
    b.loft([[0, .002], [.25, .016], [.6, .020], [1, .001]].map(([k, w]) => ({ p: [s * lerp(.226, .162, k), lerp(.150, .085, k), lerp(.00, .30, k)], a: w * 1.7, b: .014, u: [0, 1, 0], v: [s, 0, 0] })), 6, { col: () => [2.2, 1.9, .9], mat: () => [1, 0, 0], cap0: true, cap1: true });
    b.loft([[0, .002], [.3, .022], [.7, .020], [1, .001]].map(([k, w]) => ({ p: [s * lerp(.232, .150, k), lerp(.205, .128, k), lerp(-.06, .36, k)], a: w, b: .020, u: [0, 1, 0], v: [s, 0, 0] })), 6, { col: () => [.10, .01, .01], mat: () => [0, 0, 0], cap0: true, cap1: true });
    b.spike([s * .12, .14, -.10], [s * .35, .75, -.9], [s * .25, .12, -1], .86, .052, { col: k => k > .5 ? cC : [.12, .02, .02], mat: () => [.35, .2, .6], seg: 8 });
    b.spike([s * .17, .02, -.12], [s, .05, -.9], [s * .3, .4, -1], .42, .060, { col: () => cB, mat: () => em });
    for (const [z, l] of [[.60, .13], [.44, .09], [.30, .07]]) b.spike([s * (.05 + (.6 - z) * .16), .0, z], [s * .1, -1, .15], [0, -1, -.25], l, .016, { col: () => cC, mat: () => [1, 0, .4] });
    const [ty, tz] = J_(.03, .40); b.spike([s * .055, ty, tz], [s * .1, 1, .1], [0, 1, -.2], .10, .013, { col: () => cC, mat: () => [1, 0, .4] });
    b.spike([s * .05, .06, .62], [s, .25, .25], [s * .6, .7, -.9], .62, .010, { col: () => cC, mat: () => [1, 0, .4] });
  }
  for (let i = 0; i < 5; i++) b.spike([(i & 1 ? 1 : -1) * .05 * (i ? 1 : 0), .17, .04 - i * .09], [(i & 1 ? 1 : -1) * .25 * (i ? 1 : 0), 1, -.8], [0, .35, -1], .52 - i * .05, .070, { col: () => cB, mat: () => em });
  const g = b.geo(false), fu = { uShade: { value: v3(.5, .4, .5) }, uAura: { value: cols[1] }, uPow: { value: .25 }, uFlash: { value: 0 }, uFlashC: { value: v3(1, 1, 1) } }, G_ = new THREE.Group(); for (const mt of [Mats.toon(fu), Mats.outline(fu, 2.0)]) { const o = new THREE.Mesh(g, mt); o.frustumCulled = false; o.renderOrder = 14; o.layers.set(6); G_.add(o); } return G_;
};

/* ---- beam ---- */
const Beam = { a: [] }, _at = v3();
Beam.fire = f => {
  const W = f.awk ? 1.0 : .62, m = FX.mat('beam', f.cols, { w: { value: 1 }, len: { value: 20 } }, { side: THREE.BackSide }), e = mesh(FX.gCy, m, 13), m2 = FX.mat('orb', f.cols, { wob: { value: .25 }, hol: { value: 0 } }), hd = mesh(FX.gSp, m2, 14); FX.scene.add(hd); const mv = f.move;
  const b = { f, len: .5, max: 26, W, t: 0, dir: f.fwd.clone(), o: v3(), hit: 0, on: true, m, e, hd }; Beam.a.push(b); Snd.loop('beam' + f.i, true); Snd.play('beam'); G.shake(.5); R.fx.flash = .35; R.fx.flashC.copy(f.cols[2]).multiplyScalar(.7); FX.ring(f.mid(v3(), 1.2).addScaledVector(f.fwd, .7), f.cols, 3, .4, false);
  b.fx = FX.add(e, 0, (k, dt, q) => {
    b.o.copy(f.rig.p[B.haR]).add(f.rig.p[B.haL]).multiplyScalar(.5).addScaledVector(b.dir, .02); const w = b.W * (b.on ? Math.min(1, .3 + b.t * .12) : Math.max(0, 1 - b.off * .14)) * (1 + Math.sin(U.uT.value * 60) * .06); e.position.copy(b.o); e.quaternion.setFromUnitVectors(UP, b.dir); e.scale.set(1, b.len, 1); m.uniforms.w.value = w; m.uniforms.len.value = b.len; m2.uniforms.t.value = 0; m2.uniforms.wob.value = .3; hd.position.copy(b.o).addScaledVector(b.dir, b.len); hd.scale.setScalar(w * 1.35 * (b.clash ? 1.8 : 1)); hd.visible = b.on;
    if (w > .1) { for (let i = 0; i < 2; i++) { const z = rnd(b.len); FX.p(PT.streak, _a.copy(b.o).addScaledVector(b.dir, z).add(sph(w * .8, _b)), _b.copy(b.dir).multiplyScalar(rnd(10, 26)), .06, pick(f.cols), .16, { d: 0 }); } FX.light(_a.copy(b.o).addScaledVector(b.dir, Math.min(b.len, 3)), f.cols[1], 2.6); }
  }); b.kill = () => { b.fx.dead = true; FX.scene.remove(hd); Snd.loop('beam' + f.i, false); b.dead = true; };
};
Beam.step = () => {
  for (const b of Beam.a) {
    const f = b.f, o = f.opp; b.t++; if (b.clash) continue; const at = Net.on ? _at.copy(f.pos).addScaledVector(f.fwd, .62).setY(f.pos.y + 1.33) : b.o;      // online, never the drawn hands: those depend on the frame rate
    if (b.on && (f.st !== 'atk' || !f.move || f.move.id !== 's3' || f.t > 86)) { b.on = false; b.off = 0; } if (!b.on) { if (++b.off > 8) b.kill(); continue; }
    _a.subVectors(o.pos, f.pos).setY(0).normalize(); const w = Math.atan2(_a.x, _a.z); f.yaw += clamp(angDiff(w, f.yaw), -.009, .009); f.face(); b.dir.copy(f.fwd); b.len = Math.min(b.max, b.len + 1.15); G.shake(.10); if (b.t % 7 === 2) { _qt.setFromUnitVectors(_u.set(0, 0, 1), b.dir); FX.ring(b.o.clone().addScaledVector(b.dir, .35 + (b.t % 3) * .5), f.cols, 1.5 + b.W, .26, false, _qt.clone()); } while ((b.sn = b.sn || 1.4) < b.len - .6 && b.sn < 22) { const q_ = b.o.clone().addScaledVector(b.dir, b.sn).setY(0), a_ = Math.atan2(b.dir.x, b.dir.z); for (const s_ of [-1, 1]) FX.slabs(q_, .55 + b.W * .5, 1, { a: a_ + s_ * PI / 2, w: .3, hold: 1.2 }); if (b.sn % 2.8 < 1.4) FX.crack(q_, f.cols, 1.0 + b.W * .4, 7); FX.puff(q_, 3, .5, FX.dustC, 5, .8); b.sn += 1.4; } R.fx.rad = Math.max(R.fx.rad, .02);
    const q = Beam.a.find(x => x !== b && x.on && !x.clash); if (q && b.dir.dot(q.dir) < -.75) { Struggle.start('beam', b, q); return; }
    for (const p of Proj.a) if (!p.dead && p.f !== f) { _a.subVectors(p.pos, at); const z = _a.dot(b.dir); if (z > 0 && z < b.len && _a.addScaledVector(b.dir, -z).length() < b.W + p.r) Proj.kill(p, .8); }
    _a.subVectors(o.pos, at); const z = _a.dot(b.dir), l = Math.abs(_a.x * -b.dir.z + _a.z * b.dir.x), hy = o.pos.y; let stopAt = b.max;
    if (z > 0 && z < b.len + .6 && l < b.W + .32 && hy < at.y + b.W * .6) { stopAt = z; b.ht = b.t; if (b.t % 6 === 0) { const last = f.t > 78, h = H_(0, 0, last ? 30 : 17, 99, last ? { kind: 'blow', kb: 13, up: 5, stop: 8, pw: 2, g: 8, raw: 1, aura: 0 } : { stun: 18, kb: 4.6, stop: 1, g: 7, pw: .6, raw: 1, sfx: 'zap', aura: 0 }); const r = f.strike(h, { dir: b.dir.clone() }); if (r === 'parry') { b.on = false; b.off = 0; } } if (o.st === 'guard' || o.st === 'gstun') b.len = Math.min(b.len, z); }
  }
  Beam.a = Beam.a.filter(b => !b.dead);
};
Beam.clear = () => { Beam.a.forEach(b => b.kill()); Beam.a.length = 0; };
