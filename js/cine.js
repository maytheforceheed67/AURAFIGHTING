'use strict';
/* Scripted moments: awakenings, realms and power struggles.
   36 ticks are one beat of the soundtrack, 18 an eighth, 9 a sixteenth: cuts and hits sit on those numbers. */
const Cine = {};
const WHITE = [v3(.7, .7, .75), v3(1, 1, 1), v3(2, 2, 2)];

Cine.end = () => { const c = G.cine; if (!c) return; G.cine = null; for (const f of G.f) f.avF = f.fc = undefined; Object.assign(R.fx, { dark: 0, bars: 0, cut: 0, cutL: 0, sat: 1 }); U.uTense.value = 0; Snd.duck(18000); UI.cut(null); Cam.snap = true; };
Cine.clearRealm = () => { U.uRA.value = U.uRB.value = 0; U.uRR.value = 0; Arena.realm(null); };

Cine.awaken = f => {
  Net.hold(); const o = f.opp; Snd.play('charge2'); Snd.duck(500); G.sync(34, Snd.g.big); let bst = false;
  G.cine = {
    kind: 'awk', f, t: 0, step() {
      const t = ++this.t; f.step(); R.fx.bars = Math.min(1, t / 10); R.fx.dark = lerp(R.fx.dark, t < 34 ? .55 : 0, .15); U.uTense.value = R.fx.dark;
      if (t % 3 === 0 && t < 34) { const a = rnd(TAU); FX.p(PT.ember, _a.set(f.pos.x + Math.cos(a) * 1.4, rnd(2), f.pos.z + Math.sin(a) * 1.4), _b.set(-Math.cos(a) * 4, .5, -Math.sin(a) * 4), .05, pick(f.cA), .35, { d: 0 }); }
      if (t === 12) UI.cut(f, f.ch.awk[0], f.ch.awk[1]);
      if (t === 33) UI.cut(null);
      if (t === 34) {
        bst = true; f.setAwk(true); f.gauge = 100; f.gain(60); const p = f.mid(v3()); FX.burst(p, f.cols, 5, .3); FX.orb(p, f.cols, .5, 4.5, .4, { hol: 1, wob: .05 }); FX.pillar(f.pos.clone(), f.cols, 1.5, 7, .55); FX.crack(f.pos, f.cols, 3.2, 14); FX.slabs(f.pos, 1.7, 14, { hold: 2 }); FX.kana('go', p, f.cols, 1.7, { free: 1, fix: 1, life: 1.0, x: 0, y: .7, z: 1.6 }); for (let i = 0; i < 3; i++) FX.sig(p, UP, f, 2.5); FX.ring(f.pos, f.cols, 9, .8); FX.debris(f.pos, 16, 8); G.shake(1); R.fx.flash = .8; R.fx.flashC.copy(f.cols[2]); R.fx.ab = 2; Snd.play('awaken'); Snd.duck(18000, .015); G.impact(p, 4);
        for (let i = 0; i < 8; i++) FX.bolt(p, _a.copy(p).add(sph(3, _b)).clone(), f.cols, .06, .35, .25);
        if (f.dist() < 5 && o.st !== 'down') { _a.subVectors(o.pos, f.pos).setY(0).normalize(); o.inv = 0; f.strike(H_(0, 0, 20, 99, { kind: 'blow', kb: 11, up: 5, stop: 0, pw: 1, unb: 1, aura: 0 }), { dir: _a.clone() }); }
      }
      if (t > 34) o.step(); if (t >= 70) { Cine.end(); f.inv = 10; }
    }, cam(c) {
      const t = this.t, a = f.yaw + .5 - t * .004; if (t < 34) FX.tidy(f); if (t < 34) { const h = f.rig.p[B.head], x = lerp(f.pos.x, h.x, .6), z = lerp(f.pos.z, h.z, .6), D = 1.72 - t * .011; c.shot(_a.set(x + Math.sin(a) * D, h.y - .07, z + Math.cos(a) * D), _b.set(x, h.y - .11, z), 38, 'c0', 22); } else c.shot(_a.set(f.pos.x + Math.sin(a) * (4.4 + (t - 34) * .03), .5, f.pos.z + Math.cos(a) * (4.4 + (t - 34) * .03)), _b.set(f.pos.x, 1.5, f.pos.z), 46, 'c34');
    }
  };
};

/* ---- realms ---- */
Cine.ult = (f, forced) => {
  Net.hold(); const o = f.opp, K = f.id === 'kagari'; f.aura = Math.max(0, f.aura - 300); f.vel.set(0, 0, 0); f.air = false; f.pos.y = 0; Snd.play('realm'); Snd.duck(320); Proj.clear(); Beam.clear(); f.endCharge(); o.endCharge();
  f.play(K ? [[0, 'cast'], [26, 'cast', 'o'], [44, 'cast'], [50, 'plant', 'i'], [120, 'plant']] : [[0, 'in1'], [26, 'in1', 'o'], [44, 'in1'], [50, 'snap', 'b'], [120, 'snap']]); f.avF = .22; f.fc = K ? 'fierce' : 'smirk';
  const face = f.yaw; G.callSkill(f, f.ch.ult[1]); if (!forced) G.sync(48, 0, 18);
  G.cine = {
    kind: 'ult', f, t: 0, step() {
      const t = ++this.t; f.step(); R.fx.bars = Math.min(1, t / 8); U.uTense.value = R.fx.dark = lerp(R.fx.dark, t < 48 ? .6 : 0, .12);
      if (t % 2 === 0 && t < 46) { const a = rnd(TAU), r = rnd(1, 2.6); FX.p(PT.streak, _a.set(f.pos.x + Math.cos(a) * r, rnd(.1, 2.2), f.pos.z + Math.sin(a) * r), _b.set(-Math.cos(a) * 5, 0, -Math.sin(a) * 5), .04, pick(f.cols), .26, { d: 0 }); }
      if (t === 26) f.avF = 1; if (t === 9) UI.cut(f, f.ch.ult[0], f.ch.ult[1]); if (t === 14 || t === 34) Snd.play('heart');
      if (t > 10 && t < 48 && !this.cl && o.buf.u > 0 && o.aura >= 300 && o.ground && ['idle', 'guard', 'run', 'charge', 'dash'].includes(o.st)) { this.cl = true; Struggle.start('realm', f, o); return; }
      for (const b of BTN) if (o.ctl.press[b]) o.buf[b] = 8;
      if (t === 48) { FX.slabs(f.pos, 1.8, 14, { hold: 1 }); FX.crack(f.pos, f.cols, 4, 10); G.shake(.8); FX.ring(f.pos, f.cols, 18, .55); FX.boom(f.mid(v3(), .6), f.cols, 1); Snd.play('awaken'); UI.cut(null); R.fx.flash = .5; R.fx.flashC.copy(f.cols[2]); if (o.i === G.me || G.mode === '2p') UI.hint('Dash through the wave!'); }
      if (t > 46 && t < 66) { o.step(); U.uRC.value.copy(f.pos); U.uRR.value = Math.max(0, t - 48) * .54; U[K ? 'uRA' : 'uRB'].value = .001 + sstep(48, 66, t) * .25; R.fx.rad = .05; }
      if (t >= 66) { Net.hold(); const mis = !forced && (o.inv > 0 || f.dist() > 9.2 || o.st === 'down' || o.st === 'getup' || o.dead); if (mis) { Cine.clearRealm(); Cine.end(); Snd.play('shatter'); f.set('stag', 6); f.stun = 58; if (o.inv > 0) G.phantom(o, f, true); FX.shatter(f); } else (K ? Cine.pyre : Cine.zenith)(f, o); }
    }, cam(c) {
      const t = this.t, h = f.rig.p[B.head], sd = angDiff(Math.atan2(U.uL.value.x, U.uL.value.z), face) > 0 ? 1 : -1, a = face + sd * (t < 26 ? .50 : .26); if (t < 48) FX.tidy(f);
      if (t < 26) c.shot(_a.set(h.x + Math.sin(a) * (.92 - t * .005), h.y + .03, h.z + Math.cos(a) * (.92 - t * .005)), _b.set(h.x, h.y + .035, h.z), 28, 'c0'); else if (t < 48) c.shot(_a.set(h.x + Math.sin(a) * (1.12 - (t - 26) * .004), h.y - .20, h.z + Math.cos(a) * (1.12 - (t - 26) * .004)), _b.set(h.x, h.y + .03, h.z), 30, 'c26');
      else { const m = _c.lerpVectors(f.pos, o.pos, .5), q = Math.atan2(o.pos.x - f.pos.x, o.pos.z - f.pos.z) + PI / 2; c.shot(_a.set(m.x + Math.sin(q) * 11, 5.2, m.z + Math.cos(q) * 11), _b.copy(m).setY(.6), 46, 'c48'); }
    }
  };
  if (forced) { G.cine.t = 65; UI.cut(null); Snd.cue(0, .03); }
};

const place = (f, x, z, yaw, y = 0) => { f.warp(_d.set(x, y, z).clone()); f.pos.y = f.x0.y = y; f.vel.set(0, 0, 0); f.yaw = f.y0 = yaw; f.face(); f.air = y > .01; };
const scripted = (f, o, dmg, p, dir, pw, fl = 1) => { FX.hit(p, dir, f.cols, pw); f.comboD += dmg * f.atk; f.combo++; o.hp = Math.max(1, o.hp - dmg * f.atk); o.flash = fl; if (!o.awk) o.gauge = Math.min(100, o.gauge + dmg * .06); };
/* last blow: hand control back with the victim in the air */
const release = (f, o, dmg, dir, bs = .8) => { Cine.clearRealm(); Cine.end(); o.hp = Math.max(0, o.hp - dmg * f.atk); f.comboD += dmg * f.atk; f.combo++; o.set('airhit', 2); o.air = true; o.pos.y = Math.max(.2, o.pos.y); o.vel.set(dir.x * 11, 6, dir.z * 11); o.blow = 1; o.bnc = 0; o.jug = 0; o.spk = false; o.stun = 60; o.frozen = false; o.inv = 0; f.set('idle', 14); f.air = false; f.pos.y = 0; f.inv = 20; if (o.hp <= 0) G.ko(o, f); else { const p = o.mid(v3()), bk = p.clone().sub(R.cam.position).setY(0).normalize().multiplyScalar(2.0).add(p); FX.boom(bk, f.cols, bs); G.shake(.9); } };

/* would a sword along d, resting in the chest, cross the face on screen? */
const hides = (o, d) => {
  const h = R.toUv(o.rig.p[B.head], v3()), c = v3(.3, 1.1, -3.4), p = R.toUv(c.clone().addScaledVector(d, -.9), v3()), q = R.toUv(c.clone().addScaledVector(d, 1.2), v3()), A = R.cam.aspect, hh = R.toUv(o.rig.p[B.head].clone().setY(o.rig.p[B.head].y + .24), v3()).y - h.y;
  const dx = (q.x - p.x) * A, dy = q.y - p.y, k = clamp(((h.x - p.x) * A * dx + (h.y - p.y) * dy) / (dx * dx + dy * dy || 1)), ex = p.x * A + dx * k - h.x * A, ey = p.y + dy * k - h.y; return Math.hypot(ex, ey) < Math.abs(hh) * .95;
};
Cine.pyre = (f, o) => {
  Proj.clear(); Beam.clear(); FX.sl.length = 0; FX.rocks.length = 0;
  const tgt = v3(.3, 1.1, -3.4), D = v3(.1, 0, -1).normalize(); place(f, .7, 2.4, PI + .07); place(o, .3, -3.4, 0); f.play([[0, 'plant'], [26, 'plant', 's'], [36, 'hand', 'b'], [400, 'hand']]); o.play([[0, 'h1'], [30, 'stag', 's'], [400, 'stag']]); f.avF = .5; o.avF = .12; f.fc = 'calm'; o.fc = 'hurt'; let rise = 0;
  R.fx.flash = 1; R.fx.flashC.set(1.2, .5, .25); U.uRA.value = 1; U.uRB.value = 0; U.uRC.value.set(0, 0, 0); Snd.play('fire'); Snd.duck(18000, .015); G.shake(.6); UI.hint(null); G.sync(144);
  G.cine = {
    kind: 'realm', f, t: 0, step() {
      const t = ++this.t; f.step(); o.step(); R.fx.bars = 1; U.uRR.value = Math.min(40, t * 1.6); rise = t < 30 ? 0 : sstep(30, 68, t) * (t > 140 ? 0 : 1); Arena.realm('A', rise, tgt, U.uT.value);
      if (t % 2 === 0) FX.p(PT.ember, _a.set(rnd(-9, 9), rnd(3), rnd(-9, 9)), _b.set(rnd(-.5, .5), rnd(1, 3), rnd(-.5, .5)), rnd(.02, .06), pick([v3(1.2, .3, .05), v3(1.4, .7, .2)]), rnd(.8, 1.6), { g: -1, d: .3 }); if (t === 36) { Snd.play('charge2'); f.fc = 'shout'; }
      if (t >= 72 && t < 144 && (t % 9 === 0 || t % 9 === 5)) {        // a roll of thirty-seconds: sixteen blades over two beats
        let s, d, n = 0; do { s = v3(rnd(-7, 7), rnd(4, 8), rnd(-9, 2)); d = tgt.clone().sub(s).normalize(); } while (++n < 12 && hides(o, d)); if (t % 18 === 0) FX.line(s.clone().lerp(tgt, .55), d, [v3(1, .15, .02), v3(1.1, .5, .15), v3(1.8, 1.4, .8)], s.distanceTo(tgt) * 1.1, .030, .13); FX.blade(s, tgt.clone().add(sph(.24, _a))); scripted(f, o, 9.6, tgt.clone().add(sph(.3, _a)), d, .62, .24); o.play([[0, t & 1 ? 'h1' : 'h2'], [9, t & 1 ? 'h2' : 'h3', 's'], [400, 'stag']]); Snd.play('cut', 1); G.shake(.32); }
      if (t === 144) { G.sync(72, Snd.g.big); place(f, -.25, 1.5, Math.atan2(.55, -4.9)); f.play([[0, 'iaiw'], [400, 'iaiw']]); f.fc = 'calm'; o.play([[0, 'h3'], [400, 'stag', 's']]); Snd.duck(200, .05); Snd.play('heart'); } if (t > 144 && t < 180) { R.fx.dark = .72; R.fx.sat = damp(R.fx.sat, .15, 8, DT); U.uTense.value = .55; } if (t === 162) Snd.play('heart');
      if (t === 180) { for (let i = 0; i < 4; i++) f.body.ghost(f.cols[2]); place(f, .55, -5.75, Math.atan2(.55, -4.9)); f.play([[0, 'iaie'], [400, 'iaie']]); Snd.play('iai'); R.fx.dark = 0; R.fx.impV = -1; R.fx.impC = o.i; R.fx.impA.set(.02, 0, .01); R.fx.impB.set(1, .97, .92); R.fx.imp = 1; R.fx.inv = 0; R.fx.cutA = -.42; R.fx.cutP = [.5, .52]; R.fx.cutL = 1; this.hold = 1; }
      if (t > 180 && t < 216) { R.fx.imp = 1; R.fx.inv = 0; R.fx.cutL = Math.max(0, 1 - (t - 180) / 14); R.fx.cut = E.o(clamp((t - 187) / 26)) * .05; }
      if (t === 216) { R.fx.imp = 0; R.fx.impC = -1; R.fx.cut = 0; Snd.duck(18000, .01); R.fx.flash = .16; R.fx.flashC.set(1.2, .62, .30); Snd.play('sheath'); Snd.play('shatter'); for (let i = 0; i < 6; i++) FX.line(o.mid(v3(), 1.1), sph(1, _b).clone(), f.cols, rnd(2.2, 3.6), .04, .17); R.fx.ab = .3; release(f, o, 205, v3(-.25, 0, 1).normalize(), .55); }
    }, cam(c) {
      const t = this.t; if (t < 36) c.shot(_a.set(-2.4 + t * .006, 1.0 + t * .014, 7.6 - t * .012), _b.set(.05, 2.1, -4), 44, 'c0'); else if (t < 72) c.shot(_a.set(2.2, .55 + (t - 36) * .012, 4.6), _b.set(-.05, 1.7 + (t - 36) * .012, -.95), 48, 'c36'); else if (t < 144) c.shot(_a.set(-2.6 + (t - 72) * .025, .8, .4), _b.set(.3, 1.35, -3.4), 42, 'c72'); else if (t < 180) { const h = f.rig.p[B.head]; c.shot(_a.set(h.x + .72 - (t - 144) * .002, h.y - .02, h.z - 1.0), _b.set(h.x + .02, h.y - .03, h.z), 30, 'c144'); } else c.shot(_a.set(5.1, 1.05, -4.9), _b.set(.35, 1.02, -4.62), 42, 'c180');
    }
  };
};
{ let g, m; FX.blade = (a, b) => { if (!g) { const k = new Builder(); k.loft([[-.30, .040, 0], [.60, .038, 0], [1.02, .034, .004], [1.16, .020, .016], [1.27, .003, .034]].map(([z, w, x]) => ({ p: [x, 0, z], a: w, b: Math.min(.012, w * .5) })), 6, { u: [1, 0, 0], v: [0, 1, 0], col: () => '#c9d3e0', mat: [0, .9, 1], id: 0, cap0: true, cap1: true }); k.box([-.020, 0, .30], [.007, .0135, .60], { col: '#5d6a80', mat: [0, .2, 1] }); k.box([0, 0, -.35], [.14, .03, .03], { col: '#a87830' }); k.box([0, 0, -.6], [.028, .028, .22], { col: '#1a1216' }); g = k.geo(false); } const mt = Mats.toon({ uShade: { value: v3(.46, .30, .38) }, uAura: { value: v3(1, .3, .1) }, uPow: { value: .22 }, uFlash: { value: 0 }, uFlashC: { value: v3() } }), e = mesh(g, mt, 3), q = b.clone(); e.position.copy(a); e.lookAt(q); e.rotateZ((Math.random() < .5 ? 1 : -1) * rnd(.80, 1.05)); FX.add(e, .55, k => { e.position.lerpVectors(a, q, Math.min(1, k * 4.5)); }); }; }

Cine.zenith = (f, o) => {
  Proj.clear(); Beam.clear(); FX.sl.length = 0; FX.rocks.length = 0;
  place(f, .95, 2.2, PI + .18); place(o, .1, -2.2, 0); f.play([[0, 'snap'], [400, 'snap']]); o.play([[0, 'h1'], [30, 'stag', 's'], [400, 'stag']]); f.avF = .40; o.avF = .1; f.fc = 'smirk'; o.fc = 'hurt'; Snd.play('gravity'); Snd.duck(18000, .015); G.sync(216);
  R.fx.flash = 1; R.fx.flashC.set(1, .95, 1.5); U.uRB.value = 1; U.uRA.value = 0; U.uRC.value.set(0, 0, 0); G.shake(.6); UI.hint(null); let hole = null, hs = 0; const hp = v3(0, 9, -2), D = v3(0, 0, -1), kp = ['a1', 'a2', 'a3', 'ke', 'cr', 'a3', 'up', 'ade'];
  G.cine = {
    kind: 'realm', f, t: 0, step() {
      const t = ++this.t; f.step(); o.step(); R.fx.bars = 1; U.uRR.value = Math.min(40, t * 1.6); Arena.realm('B', sstep(126, 190, t), null, U.uT.value);
      if (t % 2 === 0) FX.p(PT.glow, _a.set(rnd(-8, 8), rnd(6), rnd(-9, 7)), _b.set(0, rnd(.3, 1), 0), rnd(.04, .1), v3(.7, .7, 1.4), 1.4, { d: 0 });
      if (t === 36) { Snd.play('fpCue'); FX.ring(f.hand(B.haR), f.cols, 2, .4, false); o.play([[0, 'stag'], [16, 'air1', 'o'], [400, 'air2']]); f.fc = 'calm'; } if (t > 36 && t < 72) { o.pos.y = E.s((t - 36) / 36) * 2.3; o.air = true; }
      if (t >= 69 && t < 141) { const i = (t - 69) / 9;        // eight blows, one on every sixteenth
        if (Number.isInteger(i)) { const a = i * 2.2 + .4, y = 2.3 + Math.sin(i * 1.7) * .3; f.body.ghost(f.cols[1], .8); place(f, o.pos.x + Math.sin(a) * 1.15, o.pos.z + Math.cos(a) * 1.15, a + PI, Math.max(0, y - .1)); f.play([[0, kp[i % 8]], [60, kp[i % 8]]]); this.hd = v3(-Math.sin(a), 0, -Math.cos(a)); FX.vanish(f, 1); Snd.play('vanish'); } if ((t - 69) % 9 === 3) { scripted(f, o, 14, o.mid(v3(), 1.1), this.hd, 1.5, .55); o.yaw = Math.atan2(-this.hd.x, -this.hd.z); o.face(); o.play([[0, 'h1'], [8, 'air1', 'o'], [60, 'air2']]); Snd.play('hitH'); G.shake(.4); R.fx.ab = 1; R.fx.spd = .7; } }
      if (t === 144) { place(f, 1.02, -1.75, PI * .92, 2.75); f.play([[0, 'sky'], [400, 'sky']]); f.fc = 'shout'; place(o, -.70, -1.9, PI * .62, 2.05); o.play([[0, 'air2'], [400, 'air2']]); Snd.play('charge2'); Snd.play('gravity'); const m = FX.mat('hole', f.cols), e = mesh(FX.gPl, m, 9); hp.set(0, 9.4, -.2); hole = FX.add(e, 0, () => { m.uniforms.t.value = 1; e.position.copy(hp); face(e); e.scale.setScalar(Math.max(.01, hs)); }); }
      if (t > 144 && t < 194) { hs = E.s((t - 144) / 50) * 4.6; hp.y = 7.7 + hs * .30; for (let i = 0; i < 2; i++) { const a = rnd(TAU), z = rnd(TAU), r = rnd(5, 9); _a.set(hp.x + Math.cos(a) * r, hp.y + Math.sin(z) * r * .6, hp.z + Math.sin(a) * r); FX.p(PT.streak, _a, _b.subVectors(hp, _a).multiplyScalar(2.6), .08, pick(f.cols), .34, { d: 0 }); } G.shake(.08); R.fx.rad = .04; const u = R.toUv(hp); R.fx.radC = [u.x, u.y]; if (t % 18 === 0) Snd.play('heart'); }
      if (t === 194) { place(o, .1, -2.2, 0, 2.2); f.pos.y = f.x0.y = 3.55; f.pos.x = f.x0.x = -.95; f.play([[0, 'sky'], [7, 'skyd', 'i'], [400, 'skyd']]); Snd.play('whooshH'); } if (t > 194 && t < 215) for (let i = 0; i < 4; i++) { const a = rnd(TAU), r = rnd(4.2, 7); _a.set(hp.x + Math.cos(a) * r, Math.max(.2, hp.y + Math.sin(a) * r * .8), hp.z + rnd(-2, 2)); FX.p(PT.streak, _a, _b.subVectors(hp, _a).multiplyScalar(4.2), rnd(.05, .11), pick(f.cols), .22, { d: 0 }); } if (t > 196 && t < 216) { const k = E.i((t - 196) / 20); hp.lerpVectors(v3(0, 10.6, -.2), v3(.1, 1.2, -2.2), k); o.pos.y = lerp(2.2, 0, k); hs = lerp(4.6, 3.4, k); }
      if (t === 216) { G.sync(36, Snd.g.big); R.fx.impA.set(.02, .01, .08); R.fx.impB.set(1, 1, 1); Snd.play('implode'); R.fx.impV = o.i; place(o, .62, -2.2, -PI / 2, .16); o.play([[0, 'imp1'], [400, 'imp1']]); place(f, -.86, -2.2, PI / 2); f.play([[0, 'pe'], [400, 'pe']]); hole.dead = true; FX.orb(hp.clone(), f.cols, 3.2, .05, .3, { hold: 1 }); Snd.duck(150, .02); } if (t > 216 && t < 252) { R.fx.imp = 1; R.fx.inv = t < 222 ? 0 : 1; R.fx.sat = 0; }
      if (t === 252) { R.fx.imp = 0; R.fx.flash = .35; Snd.duck(18000, .01); R.fx.flashC.set(.75, .75, 1.7); Snd.play('shatter'); place(f, 0, 1.8, PI); const p = o.mid(v3(), .8); FX.pillar(o.pos.clone().setY(0).add(_a.set(0, 0, -2.4)), f.cols, .95, 12, .8); FX.crack(p, f.cols, 5, 16); R.fx.ab = 2; release(f, o, 212, D); }
    }, cam(c) {
      const t = this.t; if (t < 72) c.shot(_a.set(-1.9 + t * .008, .55, 6.6 - t * .012), _b.set(-.1, 2.3 + t * .008, -2.4), 48, 'c0'); else if (t < 144) { const a = t * .034; c.shot(_a.set(o.pos.x + Math.sin(a) * 4.3, 2.4 + Math.sin(t * .05), o.pos.z + Math.cos(a) * 4.3), _b.set(o.pos.x, 3.3, o.pos.z), 44, 'c72'); } else if (t < 194) c.shot(_a.set(.45, 1.05, -4.95), _b.set(.15, 4.15 + (t - 144) * .022, -.3), 60, 'c144'); else if (t >= 216) c.shot(_a.set(-.05 + (t - 216) * .002, .95, 1.55), _b.set(-.05, 1.0, -2.2), 40, 'c216'); else c.shot(_a.set(2.35, .55, 2.75), _b.set(-.25, 3.15 - clamp((t - 194) / 22) * 1.35, -1.7), 60, 'c194');
    }
  };
};

/* ---- button-mash struggles: two beams, or two realms ---- */
const Struggle = {};
Struggle.start = (type, a, b) => {
  Net.hold();
  const beam = type === 'beam', A = beam ? a.f : a, B_ = beam ? b.f : b, p1 = A.i === 0 ? A : B_, p2 = p1.opp, b1 = beam ? (a.f === p1 ? a : b) : null, b2 = beam ? (b1 === a ? b : a) : null; let bal = 0, mv = 0; const rate = [0, 0];
  if (beam) { a.clash = b.clash = true; } else { B_.aura = Math.max(0, B_.aura - 300); for (const f of [A, B_]) { f.avF = 1; f.fc = 'shout'; } B_.vel.set(0, 0, 0); B_.play(B_.id === 'kagari' ? [[0, 'cast'], [14, 'plant', 'i'], [900, 'plant']] : [[0, 'in1'], [14, 'snap', 'b'], [900, 'snap']]); A.play(A.id === 'kagari' ? [[0, 'cast'], [14, 'plant', 'i'], [900, 'plant']] : [[0, 'in1'], [14, 'snap', 'b'], [900, 'snap']]); FX.ring(A.pos, A.cols, 9, .6); FX.ring(B_.pos, B_.cols, 9, .6); Snd.play('clash'); }
  UI.cut(null); UI.mash(beam ? 'Beam clash' : 'Realm clash'); Snd.duck(1400); G.sync(36); Snd.play('clash'); G.shake(.7); const mid = v3();
  G.cine = {
    kind: 'struggle', f: A, t: 0, step() {
      const t = ++this.t; for (const [i, f] of [p1, p2].entries()) { let k = 0; if (f.ai) { rate[i] += f.ai.L.mash * DT * rnd(.7, 1.3); if (rate[i] >= 1) { rate[i] -= 1; k = 1; } } else for (const q of ['l', 'h', 'j', 's1', 's2', 's3', 'd']) if (f.ctl.press[q]) k++; mv += (i ? -1 : 1) * Math.min(2, k) * .0105; }
      mv *= .9; bal = clamp(bal + mv, -1, 1); R.fx.bars = .6; R.fx.dark = lerp(R.fx.dark, .08, .2); U.uTense.value = .3; G.shake(.14); R.fx.rad = .025; UI.mashBar(bal);
      if (!beam) { for (const f of [p1, p2]) f.step(); const w = p1.id === 'kagari' ? (1 + bal) / 2 : (1 - bal) / 2; if (p1.id !== p2.id) { U.uRA.value = w * .72; U.uRB.value = (1 - w) * .72; } else U[p1.id === 'kagari' ? 'uRA' : 'uRB'].value = .6; U.uRC.value.set(0, 0, 0); U.uRR.value = 30; }
      else { for (const f of [p1, p2]) { f.p0.set(f.pose); f.x0.copy(f.pos); f.post(); } }
      const D = p1.dist(); mid.copy(p1.pos).lerp(p2.pos, .5 + bal * .36).setY(1.3); if (beam) { b1.len = Math.max(.6, mid.clone().sub(b1.o).setY(0).length()); b2.len = Math.max(.6, mid.clone().sub(b2.o).setY(0).length()); }
      if (t % 9 === 0) { FX.burst(mid, t % 18 ? p1.cols : p2.cols, rnd(1.6, 2.6), .2); FX.light(mid, WHITE[1], 3); for (let i = 0; i < 6; i++) FX.p(PT.streak, mid, sph(rnd(5, 14), _a), rnd(.05, .1), pick(i & 1 ? p1.cols : p2.cols), rnd(.2, .5), { d: 2, g: 4 }); FX.bolt(mid, _a.copy(mid).add(sph(rnd(1, 2.5), _b)).clone(), WHITE, .04, .14, .3); } if (t % 18 === 0) { Snd.play('thunder'); FX.ring(_a.copy(mid).setY(.05).clone(), t % 36 ? p1.cols : p2.cols, 6, .5); }
      if (t >= 180 || Math.abs(bal) >= .98) this.done(bal >= 0 ? p1 : p2);
    }, done(w) {
      const l = w.opp; UI.mash(null); Cine.end(); G.call('OVERPOWERED', w); if (!beam) { Cine.clearRealm(); Cine.ult(w, true); return; }
      const wb = w === p1 ? b1 : b2, lb = w === p1 ? b2 : b1; lb.on = false; lb.off = 0; lb.clash = false; wb.on = false; wb.off = -14; wb.clash = false; wb.len = 26; const d = l.pos.clone().sub(w.pos).setY(0).normalize(); FX.boom(l.mid(v3()), w.cols, 1.8); l.set('idle', 2); l.inv = 0; w.strike(H_(0, 0, 210, 99, { kind: 'blow', kb: 16, up: 6, stop: 18, pw: 3, unb: 1, raw: 1, sfx: 'flash' }), { dir: d }); w.set('idle', 20); G.shake(1);
    }, cam(c) { const m = _c.lerpVectors(p1.pos, p2.pos, .5), D = p1.dist(), q = Cam.yaw; c.shot(_a.set(m.x + Math.sin(q) * (D * .75 + 3.4), 1.5, m.z + Math.cos(q) * (D * .75 + 3.4)), _b.copy(m).setY(1.35), 48, 'c0'); }
  };
};
