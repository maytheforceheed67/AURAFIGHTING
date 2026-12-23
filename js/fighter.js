'use strict';
/* Fighter state machine. One call to step() is one 60th of a second. */
const DT = 1 / 60, GRAV = 27;
const _a = v3(), _b = v3(), _c = v3(), _d = v3();
const BTN = ['l', 'h', 'j', 'd', 'g', 'c', 's1', 's2', 's3', 'u', 'a'];
/* channel, size, gain, cap, decay: how far each part overshoots its key and how slowly it comes back */
const FOLLOW = [['hr', 3, .42, .20, .80], ['sp', 3, .60, .30, .83], ['hd', 3, -.55, .30, .80], ['hp', 3, .30, .06, .78], ['rh', 3, .34, .10, .78], ['lh', 3, .38, .12, .80], ['bd', 3, .40, .30, .78]];
const FOLSET = new Set(); for (const [k, n] of FOLLOW) for (let i = 0; i < n; i++) FOLSET.add(PO[k] + i);
const newCtl = () => { const c = { x: 0, z: 0, hold: {}, press: {} }; return c; };

class Fighter {
  constructor(id, alt, i, scene) {
    this.i = i; this.id = id; this.alt = alt; this.ch = CHARS[id]; this.mv = MOVES[id]; this.pz = Pz[id];
    this.body = new Body(id, alt, i, scene); this.rig = this.body.rig; this.pal = PAL[id][alt];
    this.cN = this.pal.aura.map(rgb); this.cA = this.pal.awk.map(rgb); this.cols = this.cN;
    this.pos = v3(); this.vel = v3(); this.fwd = v3(0, 0, 1); this.yaw = 0; this.x0 = v3(); this.y0 = 0;
    this.pose = Float32Array.from(this.pz.st); this.from = new Float32Array(PN); this.p0 = new Float32Array(PN); this.fo = new Float32Array(PN); this.lp = Float32Array.from(this.pz.st); this.sq = 0; this.sqv = 0; this.sqd = v3(0, 1, 0); this.fl = [0, 0]; this.lk = [0, 0]; this.tp = new Float32Array(PN); this.rp = new Float32Array(PN);
    this.ctl = newCtl(); this.buf = {}; this.auraVis = .3; this.wins = 0;
    this.trail = new Trail(this.cN, 16); this.trail2 = id === 'setsuna' ? new Trail(this.cN, 12) : null; this.trOn = 0; this.trL = 0;
    // awakened form, weapon fire, eye light
    const fm = (k, geo, ord) => { const o = mesh(geo, k === 'blaze' ? FX.mat('blaze', this.cN, { A: { value: v3() }, B: { value: v3() }, C: { value: v3() }, D: { value: v3() }, dk: { value: 0 } }) : FX.mat('form', this.cN, { kind: { value: k }, bt: U.uBt }), ord); o.visible = false; FX.scene.add(o); return o; };
    this.form = fm(id === 'kagari' ? 0 : 1, FX.gPl, 3); this.wfx = id === 'kagari' ? [fm('blaze', FX.gPl, 13)] : [fm(2, FX.gPl, 13), fm(2, FX.gPl, 13)];
    this.eyes = [new Trail(this.cN, 13), new Trail(this.cN, 13)]; this.lean = [0, 0, 0, 0]; this.lv = v3(); this.fk = this.wk = 0; this.wF = 0; this.bkT = rnd(1, 4);
    this.ph = rnd(9); this.reset(0, 0, 0);
  }
  reset(x, z, yaw) {
    this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.face();
    Object.assign(this, { hp: 1000, hpV: 1000, guard: 100, st: 'idle', t: 0, stop: 0, inv: 0, bl: 0, blN: 1, air: false, airD: 1, move: null, conn: null, hitDone: 0, combo: 0, comboD: 0, comboT: 0, jug: 0, stun: 0, dash: v3(), vanCD: 0, parryCD: 0, lastG: -99, flash: 0, fpT: -99, dead: false, zone: 0, chase: false, shk: 0, buf: {}, ck: null, frozen: false, spent: false, jw: 0, hv: 0, guardT: 0, landT: 0, runT: 0 });
    this.setAwk(false, true); this.x0.copy(this.pos); this.y0 = yaw; this.rig.tail = null; this.scr = null; this.body.cloths.forEach(c => c.live = false); this.lowK = 0; this.idT = 0; this.fk = this.wk = this.wF = 0; this.lean.fill(0); this.lv.set(0, 0, 0); this.wq = null; this.body.fu.uDmg.value = 0; for (const e of this.eyes) e.a.length = 0; this.pose.set(this.pz.st); this.p0.set(this.pose); this.lp.set(this.pose); this.fo.fill(0); this.sq = this.sqv = 0; this.ek = 0;
  }
  get opp() { return G.f[1 - this.i]; }
  get ground() { return !this.air; }
  get act() { return this.st === 'idle' || this.st === 'run' || this.st === 'guard' || (this.st === 'dash' && this.t > 7); }
  get atk() { return (this.awk > 0 ? 1.25 : 1) * (this.zone > 0 ? 1.15 : 1) * (this.dmgMul || 1); }
  face() { this.fwd.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  right(out) { return out.set(-this.fwd.z, 0, this.fwd.x); }
  dist() { return Math.hypot(this.opp.pos.x - this.pos.x, this.opp.pos.z - this.pos.z); }
  turn(k = 1) { const o = this.opp.pos, w = Math.atan2(o.x - this.pos.x, o.z - this.pos.z); if ((o.x - this.pos.x) ** 2 + (o.z - this.pos.z) ** 2 < .02) return; this.yaw += angDiff(w, this.yaw) * k; this.face(); }
  mid(out = v3(), y = 1.15) { return out.set(this.pos.x, this.pos.y + y, this.pos.z); }
  hand(b, out = v3()) { return out.copy(this.rig.p[b]); }

  set(st, blend = 6) { this.st = st; this.t = 0; this.from.set(this.lp); this.bl = blend; this.blN = blend || 1; if (st !== 'atk') { this.move = null; } this.frozen = false; }
  take(b) { if (this.buf[b] > 0) { this.buf[b] = 0; return true; } return false; }
  gain(x) { this.aura = clamp(this.aura + x, 0, 300); }
  setAwk(on, quiet) {
    if (quiet) { this.aura = Math.max(100, 0); this.gauge = 0; }
    this.awk = on ? 60 * 16 : 0; this.cols = on ? this.cA : this.cN; this.body.awaken(on); this.body.lit = on; this.body.fu.uAura.value.copy(on ? this.cA[0] : this.cN[1]); if (on && this.id === 'kagari') this.body.fu.uAura.value.set(1.30, .74, .30);   // pale gold edge, or red would sit on red
    for (const t of [this.trail, this.trail2, ...this.eyes]) if (t) { t.m.uniforms.cA.value.copy(this.cols[0]); t.m.uniforms.cB.value.copy(this.cols[1]); t.m.uniforms.cC.value.copy(this.cols[2]); }
  }

  /* ---------------- per tick ---------------- */
  input() {
    const c = this.ctl; for (const b of BTN) { if (c.press[b]) this.buf[b] = b === 'd' || b === 'g' ? 7 : 10; }
    if (c.press.h && this.st === 'atk' && this.conn === 'hit' && this.canFlash()) { this.buf.h = 0; this.flashpoint(); }
  }
  step() {
    this.x0.copy(this.pos); this.y0 = this.yaw; this.p0.set(this.pose);
    this.input();
    if (this.flash > 0) this.flash -= .12;
    if (this.stop > 0) { this.stop--; this.shk = this.stop > 0 && this.hurt() ? 1 : 0; this.post(); return; }
    this.shk = 0; for (const b of BTN) if (this.buf[b] > 0) this.buf[b]--;
    this.t++; if (this.inv > 0) this.inv--; if (this.vanCD > 0) this.vanCD--; if (this.zone > 0) this.zone--;
    if (this.awk > 0 && this.st !== 'cine') { this.awk--; this.gauge = this.awk / 960 * 100; this.gain(.09); if (this.awk === 0) { this.setAwk(false); this.gauge = 0; FX.ring(this.mid(), this.cN, 2.5, .4, false); } }
    if (this.st !== 'guard' && this.st !== 'gstun') this.guard = Math.min(100, this.guard + .22);
    this['s_' + this.st]();
    this.phys(); this.anim(); this.post();
    if (this.opp.combo && !this.hurt()) { if (this.opp.comboT++ > 4) { G.endCombo(this.opp); } } else if (this.opp) this.opp.comboT = 0;
  }
  hurt() { return this.st === 'hit' || this.st === 'airhit' || this.st === 'crush' || this.st === 'stag'; }

  actions(air) {
    if (this.buf.a > 0 && this.gauge >= 100 && !this.awk && !air && !G.cine) { this.buf.a = 0; this.awaken(); return true; }
    if (this.buf.u > 0 && this.aura >= 300 && !air && !G.cine) { this.buf.u = 0; Cine.ult(this); return true; }
    for (const s of ['s1', 's2', 's3']) if (this.buf[s] > 0) { const m = this.mv[s]; if ((!air || m.air2) && this.aura >= m.cost) { this.buf[s] = 0; this.skill(s); return true; } if (this.aura < m.cost) { this.buf[s] = 0; G.poor(this); } }
    if (this.take('h')) { this.attack(air ? 'ah' : this.st === 'dash' || this.st === 'run' ? 'dl' : 'h'); return true; }
    if (this.take('l')) { this.attack(air ? 'a1' : this.st === 'dash' || this.st === 'run' ? 'dl' : 'l1'); return true; }
    return false;
  }
  s_idle() {
    this.turn(.3); if (this.actions(false)) return;
    const c = this.ctl;
    if (this.take('j')) { this.jump(); return; }
    if (this.take('d')) { this.doDash(); return; }
    if (c.hold.g) { this.enterGuard(); return; }
    if (c.hold.c) { this.set('charge', 8); return; }
    const sp = this.ch.walk * (this.awk ? 1.25 : 1); this.vel.x = damp(this.vel.x, c.x * sp, 16, DT); this.vel.z = damp(this.vel.z, c.z * sp, 16, DT);
  }
  enterGuard() { this.set('guard', 3); this.fresh = G.n - this.lastG > 26; this.vel.multiplyScalar(.3); }
  jump() { this.set('air', 4); this.air = true; this.vel.y = 9.6; this.vel.x = this.ctl.x * 5; this.vel.z = this.ctl.z * 5; this.airD = 1; Snd.play('jump'); FX.puff(this.pos, 5, .4); this.push(.075, UP); }
  s_air() {
    this.turn(.15); if (this.actions(true)) return;
    this.vel.x = damp(this.vel.x, this.ctl.x * 5, 2.5, DT); this.vel.z = damp(this.vel.z, this.ctl.z * 5, 2.5, DT);
    if (this.airD && this.take('d')) { this.airD = 0; this.doDash(); }
  }
  doDash() {
    const c = this.ctl, l = Math.hypot(c.x, c.z); if (l > .2) this.dash.set(c.x / l, 0, c.z / l); else this.dash.copy(this.fwd).multiplyScalar(this.air ? 1 : 1);
    this.set('dash', 3); this.inv = 9; this.vel.y = 0; Snd.play('dash'); this.body.ghost(this.cols[1]); this.push(.085, this.dash); if (this.ground) FX.kick(this.pos, _d.copy(this.dash).negate(), 7, .42, 4.5); FX.ring(this.mid(_a, .9), this.cols, 1.3, .22, false);
  }
  s_dash() {
    const sp = this.ch.dash * (this.awk ? 1.15 : 1) * (1 - sstep(8, 15, this.t) * .7), toward = this.dash.dot(this.fwd) > .5;
    this.vel.x = this.dash.x * sp; this.vel.z = this.dash.z * sp; if (this.air) this.vel.y = 0; this.turn(.25);
    if (toward && this.dist() < 1.25 && this.ground && Math.abs(this.opp.pos.y - this.pos.y) < 1) { this.vel.x *= .1; this.vel.z *= .1; }
    if (this.t % 3 === 0) this.body.ghost(this.cols[1], .8);
    if (this.t > 4 && this.actions(this.air)) return;
    if (this.t > 9 && this.ground && this.take('j')) { this.jump(); return; }
    if (this.t > 8 && this.ctl.hold.g && this.ground) { this.enterGuard(); return; }
    if (this.t >= 15) { if (this.air) this.set('air', 6); else if (this.ctl.hold.d && Math.hypot(this.ctl.x, this.ctl.z) > .3) this.set('run', 5); else { this.vel.multiplyScalar(.3); this.set('idle', 8); } }
  }
  s_run() {
    const c = this.ctl, l = Math.hypot(c.x, c.z); if (!c.hold.d || l < .3) { this.set('idle', 8); return; }
    const sp = 8.4 * (this.awk ? 1.15 : 1); this.vel.x = damp(this.vel.x, c.x / l * sp, 14, DT); this.vel.z = damp(this.vel.z, c.z / l * sp, 14, DT);
    const w = Math.atan2(this.vel.x, this.vel.z); this.yaw += angDiff(w, this.yaw) * .3; this.face(); if (this.t % 9 === 0) { FX.kick(this.pos, _d.copy(this.fwd).negate(), 3, .32, 3); Snd.play('step'); } if (this.t % 6 === 0) this.body.ghost(this.cols[1], .45);
    if (this.dist() < 1.3 && Math.abs(angDiff(Math.atan2(this.opp.pos.x - this.pos.x, this.opp.pos.z - this.pos.z), w)) < .9) this.vel.multiplyScalar(.2);
    if (this.actions(false)) return; if (this.take('j')) return this.jump(); if (c.hold.g) return this.enterGuard();
  }
  s_guard() {
    this.turn(.3); this.lastG = G.n; const c = this.ctl; this.vel.x = damp(this.vel.x, c.x * 1.1, 14, DT); this.vel.z = damp(this.vel.z, c.z * 1.1, 14, DT);
    if (this.take('d')) { this.doDash(); return; } if (this.buf.s1 > 0 || this.buf.s2 > 0 || this.buf.s3 > 0 || this.buf.u > 0) if (this.actions(false)) return;
    if (!c.hold.g && this.t > 5) { this.set('idle', 6); }
  }
  s_gstun() { this.vel.multiplyScalar(.86); if (this.tryVanish()) return; if (this.t >= this.stun) { if (this.ctl.hold.g) { this.set('guard', 4); this.fresh = false; this.t = 20; } else this.set('idle', 6); } }
  s_charge() {
    this.turn(.2); this.vel.multiplyScalar(.7); const k = Math.min(1, this.t / 24); this.gain(.75 * k + .1); this.gauge = this.awk ? this.gauge : Math.min(100, this.gauge + .035);
    if (this.t === 3) { Snd.loop('charge' + this.i, true); FX.ring(this.pos, this.cols, 3, .5); G.shake(.12); }
    if (this.t % 4 === 0) { const a = rnd(TAU), r = rnd(.5, 1.7); FX.p(PT.ember, _a.set(this.pos.x + Math.cos(a) * r, .05, this.pos.z + Math.sin(a) * r), _b.set(-Math.cos(a) * .6, rnd(2, 5.5), -Math.sin(a) * .6), rnd(.025, .06), pick(this.cols), rnd(.5, 1), { d: .4, g: -2 }); }
    if (this.t > 14 && this.t % 11 === 0) { const a = rnd(TAU), r = rnd(.8, 2.1); FX.rock(_a.set(this.pos.x + Math.cos(a) * r, .05, this.pos.z + Math.sin(a) * r), _b.set(0, 1.4, 0), rnd(.05, .13), 1.7, 1.1); }
    if (this.t % 32 === 20) { FX.ring(this.pos, this.cols, 3.2, .55); G.shake(.10); } if (this.t === 26) { FX.crack(this.pos, this.cols, 1.5, 6); FX.slabs(this.pos, 1.0, 7, { hold: 1.1 }); } if (this.t > 20 && this.t % 24 === 22) { const q = this.t / 24 | 0; FX.kana('gg', this.mid(_a, .3), this.cols, .34, { free: 1, fix: 1, x: (q & 1 ? 1 : -1) * (2.3 + (q % 3) * .5), y: .4 + (q % 2) * .7, up: .8, life: 1.3, z: .3 }); }
    if (this.t % 7 === 0 && this.id === 'setsuna') { this.mid(_a, rnd(.2, 1.7)); sph(.8, _b).add(_a); FX.bolt(_a, _b.clone(), this.cols, .018, .1, .3); }
    const c = this.ctl; if (this.take('d')) { this.endCharge(); return this.doDash(); } if (c.hold.g) { this.endCharge(); return this.enterGuard(); } if (this.take('j')) { this.endCharge(); return this.jump(); }
    const s = this.st; if (this.actions(false)) { this.endCharge(); return; }
    if (!c.hold.c && this.t > 8) { this.endCharge(); this.set('idle', 8); }
  }
  endCharge() { Snd.loop('charge' + this.i, false); }

  /* ---------------- attacks ---------------- */
  attack(n, o = {}) {
    const m = this.mv[n]; if (!m) return; this.set('atk', n === 'l1' || n === 'a1' ? 3 : 4); this.move = m; this.conn = null; this.hitDone = 0; this.hitT = -99; this.phase = 0; this.vict = null; this.loops = 0;
    if (!o.keep) this.turn(1); if (m.air || (this.air && m.air2)) { this.vel.y = Math.max(this.vel.y, m.hang ? 1.5 : 1.2); } else if (this.ground) { this.vel.x *= .3; this.vel.z *= .3; }
    this.trOn = 0;
  }
  skill(s) {
    const m = this.mv[s]; this.aura -= m.cost; this.attack(s); this.inv = Math.max(this.inv, 3); G.callSkill(this, m.name); FX.ring(this.pos, this.cols, 2.4, .35); FX.light(this.mid(_a), this.cols[1], 2); Snd.play('skill');
  }
  canFlash() { const s = this.t - this.hitT, l = this.move && this.move.id; return s >= 3 && s <= 8 && this.stop <= 0 && (l[0] === 'l' && l !== 'l5' || l === 'dl' || l === 'a1' || l === 'a2') && this.ground; }
  flashpoint() { this.attack('fp'); this.turn(1); G.call('FLASHPOINT', this, 'big'); this.zone = 60 * 6; this.gain(45); Snd.play('fpCue'); this.stop = 5; this.opp.stop = Math.max(this.opp.stop, 9); this.opp.stun += 12; }
  s_atk() {
    const m = this.move, t = this.t, o = this.opp; if (!m) { this.set('idle'); return; }
    if (m.custom === 'rush') { this.rush(); return; }
    const f0 = m.hit.length ? m.hit[0].f : 14;
    if (t < f0) this.turn(this.ctlAim ? 0 : .35);
    if (m.lunge && t >= m.lunge[0] && t <= m.lunge[1]) {
      const d = this.dist(), stopAt = 1.05, reach = 5.2; let sp = m.lunge[2]; if (d < stopAt + .1) sp = 0; else if (d < reach) sp = Math.min(sp, (d - stopAt) * 22); else sp *= .55;
      this.vel.x = this.fwd.x * sp; this.vel.z = this.fwd.z * sp;
      if (this.air && Math.abs(o.pos.y - this.pos.y) < 3 && o.air) this.vel.y = (o.pos.y - this.pos.y) * 7 + .6;
    } else if (this.ground) { this.vel.x *= .78; this.vel.z *= .78; } else { this.vel.x *= .93; this.vel.z *= .93; if (this.conn === 'hit' && !m.launch) this.vel.y = Math.max(this.vel.y, -.4); else if (m.hang && t < m.hang) this.vel.y = Math.max(this.vel.y, -.2); }
    for (const [f, a] of m.arc || []) if (f + 1 === t) { FX.arc(this, a, f); }
    for (const [f, s] of m.sfx || []) if (f === t) Snd.play(s);
    for (const [f, e] of m.ev || []) if (f === t) EV[e](this);
    this.trOn = m.hit.length && t >= f0 - (this.id === 'kagari' ? 2 : 4) && t <= m.hit[m.hit.length - 1].e + 3 ? 1 : 0;
    m.hit.forEach((h, i) => { if (t >= h.f && t <= h.e && !(this.hitDone & (1 << i)) && this.reach(h)) { const r = this.strike(h); if (r) { this.hitDone |= 1 << i; } } });
    // follow-ups
    const nx = m.next, L = m.id;
    if (this.conn === 'hit' && t - this.hitT === 2 && this.canCue()) FX.cue(this);
    if (nx && t >= (this.conn ? nx : nx + 5)) {
      if (this.conn && this.skillCancel()) return;
      if (this.take('h')) { this.attack(m.air ? 'ah' : this.conn === 'block' ? 'h' : 'up'); return; }
      if (this.take('l')) { const n = { l1: 'l2', l2: 'l3', l3: 'l4', l4: 'l5', dl: 'l3', a1: 'a2', a2: 'a3', a3: 'ah' }[L]; if (n) { this.attack(n); return; } }
      if (this.conn && this.take('d') && this.ground) { this.doDash(); return; }
    }
    if (m.launch && this.conn === 'hit' && t > this.hitT + 5 && (this.take('j') || this.take('l') || this.take('d'))) { this.startChase(); return; }
    if ((L === 'l5' || L === 'fp' || L === 'h') && this.conn === 'hit' && t > this.hitT + 8 && this.opp.st === 'airhit') { if (this.take('d') || this.take('j')) { this.startChase(); return; } if (this.skillCancel()) return; }
    if (t >= m.d) { this.trOn = 0; if (this.air) this.set('air', 6); else this.set('idle', 6); }
  }
  canCue() { return this.move && ['l1', 'l2', 'l3', 'l4', 'dl'].includes(this.move.id) && this.ground; }
  skillCancel() { for (const s of ['s1', 's2', 's3']) if (this.buf[s] > 0 && this.aura >= this.mv[s].cost && (!this.air || this.mv[s].air2)) { this.buf[s] = 0; this.skill(s); return true; } if (this.buf.u > 0 && this.aura >= 300 && this.ground && !G.cine) { this.buf.u = 0; Cine.ult(this); return true; } return false; }
  startChase() { this.set('chase', 3); this.air = true; this.inv = 12; Snd.play('vanish'); this.body.ghost(this.cols[1]); FX.ring(this.mid(_a), this.cols, 1.6, .25, false); FX.crack(this.pos, this.cols, 1.0, 4); }
  s_chase() {
    const o = this.opp; _a.copy(o.pos).addScaledVector(o.vel, .05); _b.subVectors(this.pos, o.pos).setY(0).normalize(); _a.addScaledVector(_b, 1.1); _a.y = Math.max(0, o.pos.y);
    this.vel.copy(_a).sub(this.pos).multiplyScalar(60 * Math.min(1, .22 + this.t * .05)); const l = this.vel.length(); if (l > 34) this.vel.multiplyScalar(34 / l); this.turn(1); if (this.t % 2 === 0) this.body.ghost(this.cols[1], .8);
    if (this.t >= 11 || this.pos.distanceTo(_a) < .35) { this.vel.set(0, 1.6, 0); if (o.st === 'airhit') { o.vel.x *= .2; o.vel.z *= .2; o.vel.y = Math.max(o.vel.y, 2.4); o.jug = 30; } if (this.pos.y < .25) { this.air = false; this.pos.y = 0; this.set('idle', 4); } else this.set('air', 4); this.airD = 1; }
  }
  reach(h) {
    const o = this.opp; _a.subVectors(o.pos, this.pos); const f = _a.dot(this.fwd), l = Math.abs(_a.dot(this.right(_b))); const big = this.awk ? 1.12 : 1;
    return f > h.z0 - .2 && f < h.r * big + .3 && l < h.w + .25 && _a.y > h.y[0] && _a.y < h.y[1];
  }

  /* Resolve one hit on the opponent. Returns hit | block | parry | null */
  strike(h, src) {
    const o = this.opp; if (o.dead || o.st === 'cine') return null;
    const dir = src ? src.dir : this.fwd;
    if (o.inv > 0) { if (o.st === 'dash' && o.t <= 11 && !h.quiet) { G.phantom(o, this); return 'miss'; } return null; }
    if (o.st === 'down' || o.st === 'getup' || (o.spent && o.st === 'airhit')) return null;
    const at = o.mid(v3(), 1.15 + rnd(-.18, .18)).addScaledVector(dir, -.22);
    const guarding = (o.st === 'guard' || o.st === 'gstun') && o.fwd.dot(dir) < .25 && !h.unb;
    if (guarding) {
      if (o.st === 'guard' && o.t <= 7 && o.fresh) { G.parry(o, this, at, !!src); return 'parry'; }
      o.guard -= h.g * (this.awk ? 1.3 : 1); o.hp = Math.max(1, o.hp - h.dmg * .08); this.conn = this.conn || 'block'; o.gain(3); this.gain(2);
      const s = Math.min(9, h.stop); if (!src) this.stop = s; o.stop = s; FX.block(at, o, dir); Snd.play('block'); G.shake(.12 + h.pw * .06);
      o.vel.copy(dir).multiplyScalar(Math.min(9, 2.5 + h.kb * .55)).setY(0);
      if (o.guard <= 0) { o.guard = 60; o.set('crush', 4); o.stun = 74; o.vel.multiplyScalar(1.3); G.call('GUARD CRUSH', this); FX.shatter(o); FX.kana('gakin', at, GUARD_C, 1.05); Snd.play('crush'); G.slowmo(.35, 14); return 'hit'; }
      o.stun = Math.max(9, h.stun * .62 | 0); o.set('gstun', 2); return 'block';
    }
    const counter = o.st === 'atk' && o.move && o.move.hit.length && o.t < o.move.hit[0].f && !h.quiet;
    if (o.st === 'atk' && o.move && o.move.armor && o.t >= o.move.armor[0] && o.t <= o.move.armor[1] && h.kind === 'light' && !o.armU) { o.armU = true; this.damage(h.dmg * .6, o); o.flash = .8; this.stop = o.stop = 6; Snd.play('block'); FX.ring(at, o.cols, 1.6, .25, false); G.call('ARMOR', o, 'small'); this.conn = 'block'; return 'block'; }
    o.armU = false;
    const n = this.combo, sc = h.raw ? Math.max(.6, 1 - n * .03) : Math.max(.28, 1 - Math.max(0, n - 1) * .075), dmg = h.dmg * sc * this.atk * (counter ? 1.25 : 1);
    this.combo++; this.conn = 'hit'; this.hitT = this.t; o.endCharge(); this.damage(dmg, o); this.gain(h.aura === undefined ? 5 + h.pw * 3 : h.aura);
    if (counter) { G.call('COUNTER', this, 'small'); }
    const pw = h.pw + (counter ? .5 : 0), st = h.stop + (counter ? 4 : 0) + (o.hp <= 0 ? 10 : 0); if (!src) this.stop = st; o.stop = st;
    if (!src && !h.quiet && this.move && this.move.hy) at.y += (clamp(this.pos.y + this.move.hy, o.pos.y + .55, o.pos.y + 1.60) - at.y) * .85;   // the spark sits on the fist or foot that landed
    o.flash = h.soft ? .35 : h.kind === 'light' ? .72 : .95; FX.hit(at, dir, h.cols || this.cols, pw, h.soft ? .6 : 1); if (this.id === 'kagari' && !h.quiet) FX.cut(at, dir, h.cols || this.cols, pw); o.push(-.045 - Math.min(2.5, pw) * .028, dir); Snd.play(h.sfx || (pw > 1.5 ? 'hitH' : this.id === 'kagari' ? 'cut' : 'hit'), pw); G.shake(.12 + pw * .2);
    if (!h.quiet) FX.sig(at, dir, this, pw); if (pw >= 1.6 && !G.cine) { FX.kana(h.sfx === 'flash' ? 'sen' : this.id === 'kagari' ? 'zan' : 'don', at, h.cols || this.cols, .55 + pw * .24); if (!o.air && at.y < 1.8) FX.slabs(o.pos, .8 + pw * .12, 4 + pw * 2 | 0); }
    if (pw >= 2) { if (pw >= 2.5 || o.hp <= 0) G.impact(at, 6, false, o.i); else { R.fx.rad = Math.max(R.fx.rad, .06); const u = R.toUv(at); R.fx.radC = [clamp(u.x), clamp(u.y)]; } R.wave(at, .03, 1.7, .4); }
    this.react(o, h, dir); o.snap(h.kind, pw >= 2.5); if (h.kind === 'launch' || h.kind === 'blow') { o.sq = .02; o.sqv = 0; o.push(.085, h.kind === 'launch' ? UP : dir); } if (o.hp <= 0) G.ko(o, this); return 'hit';
  }
  damage(d, o) { o.hp = Math.max(0, o.hp - d); this.comboD += d; if (!o.awk) o.gauge = Math.min(100, o.gauge + d * .125); if (!this.awk) this.gauge = Math.min(100, this.gauge + d * .05); o.gain(d * .06); if (G.mode === 'train') { o.hpHit = G.n; } }
  react(o, h, dir) {
    const back = o.fwd.dot(dir) > .3; if (h.kind !== 'spike') { o.yaw = Math.atan2(-dir.x, -dir.z); o.face(); }
    const k = h.kind; o.frozen = !!h.freeze; o.vel.set(dir.x * h.kb, 0, dir.z * h.kb); o.blow = k === 'blow' ? 1 : 0; o.spk = k === 'spike';
    if (k === 'light' && o.ground && o.hp > 0) { const q = o.st === 'hit' ? (o.hv || 0) + 1 : 0; o.hs = _a.subVectors(R.cam.position, o.pos).dot(o.right(_b)) > 0 ? -1 : 1; o.set('hit', 2); o.hv = q; o.stun = h.stun; }
    else { const up = k === 'light' ? 3.2 : h.up; o.set('airhit', 3); o.air = true; o.vel.y = up; o.stun = h.stun + 10; o.hv = rnd(2) | 0; o.jug = k === 'launch' ? 40 : k === 'air' ? 26 : 8; if (o.pos.y < .05) o.pos.y = .06; if (o.hp <= 0) { o.blow = 1; o.vel.set(dir.x * 11, 6.5, dir.z * 11); }
      /* juggle limit: every airborne hit adds weight, and the last one always throws them clear */
      o.jw += h.pw < .5 ? .3 : 1; if (o.jw >= 9 && o.hp > 0) { o.spent = true; o.blow = 1; o.bnc = 1; o.jug = 0; o.spk = false; o.vel.set(dir.x * 9, Math.max(3.5, Math.min(6, up)), dir.z * 9); } }
  }
  tryVanish() {
    if (this.buf.d > 0 && this.aura >= 100 && !this.vanCD && !this.dead && !G.cine) {
      this.buf.d = 0; this.aura -= 100; this.vanCD = 80; const o = this.opp; this.body.ghost(this.cols[1], 1.2); FX.vanish(this); G.call('VANISH', this, 'small');
      this.warp(_a.copy(o.pos).addScaledVector(o.fwd, -1.7)); this.pos.y = o.pos.y > .4 ? o.pos.y : 0; this.air = this.pos.y > .05; this.vel.set(0, this.air ? 2 : 0, 0); this.inv = 16; this.turn(1); this.set(this.air ? 'air' : 'idle', 4); FX.vanish(this); Snd.play('vanish'); G.endCombo(o); G.slowmo(.4, 10); return true;
    } return false;
  }
  warp(p) { const r = Math.hypot(p.x, p.z), m = Arena.R - .3; if (r > m) { p.x *= m / r; p.z *= m / r; } _d.subVectors(p, this.pos); this.pos.copy(p); this.x0.copy(p); if (Net.re) { this.wp = true; return; } this.body.cloths.forEach(c => c.shift(_d)); if (this.rig.tail) this.rig.tail.forEach(q => { q.add(_d); q.v.add(_d); }); this.trail.a.length = 0; }

  /* ---------------- hurt states ---------------- */
  s_hit() { if (this.frozen) { this.vel.set(0, 0, 0); } else this.vel.multiplyScalar(.86); if (this.tryVanish()) return; if (this.t >= this.stun) { this.set('idle', 8); this.inv = 2; } }
  s_crush() { this.vel.multiplyScalar(.88); if (this.t % 10 === 0) FX.p(PT.star, this.mid(_a, 1.9).add(sph(.25, _b)), _b.set(0, .5, 0), .12, this.cols[2], .4); if (this.t >= this.stun) this.set('idle', 8); }
  s_stag() { this.vel.multiplyScalar(.88); if (this.t >= this.stun) this.set('idle', 8); }
  s_airhit() {
    if (this.frozen) { this.vel.set(0, 0, 0); if (this.t >= this.stun) this.frozen = false; return; }
    if (this.jug > 0) this.jug--; if (this.t > 6 && this.tryVanish()) return;
    if (this.blow && this.t % 2 === 0 && this.t < 24) FX.p(PT.puff, this.mid(_a, .9), _b.set(rnd(-.5, .5), rnd(.5), rnd(-.5, .5)), .35, FX.dustC, .5, { gr: 1.2, a: .7 });
  }
  s_down() { this.vel.multiplyScalar(.8); if (this.dead) return; if (this.t < 14 && (this.take('d') || this.take('j'))) { this.set('idle', 5); this.inv = 18; this.dash.set(this.ctl.x || -this.fwd.x, 0, this.ctl.z || -this.fwd.z).normalize(); this.set('dash', 4); this.inv = 16; Snd.play('dash'); return; } if (this.t > 32) { this.set('getup', 10); this.inv = 30; } }
  s_getup() { this.inv = Math.max(this.inv, 2); if (this.t > 20) { this.set('idle', 8); this.inv = 8; } }
  s_cine() { }
  s_land() { this.vel.multiplyScalar(.7); if (this.t > 7) this.set('idle', 7); }

  awaken() {
    this.set('awk', 6); this.vel.set(0, 0, 0); this.inv = 90; Cine.awaken(this);
  }
  s_awk() { if (this.t > 70) this.set('idle', 10); }

  /* ---------------- Setsuna's rush ---------------- */
  rush() {
    const t = this.t, o = this.opp, N = this.awk ? 22 : 14; this.loops = this.loops || 0;
    if (this.phase === 0) { this.turn(.5); this.vel.multiplyScalar(.8); if (t === 11) { this.phase = 1; Snd.play('dash'); FX.ring(this.mid(_a), this.cols, 2, .3, false); } return; }
    if (this.phase === 1) {
      this.turn(.4); this.vel.x = this.fwd.x * 23; this.vel.z = this.fwd.z * 23; if (t % 2 === 0) this.body.ghost(this.cols[1]);
      if (this.dist() < 1.45 && Math.abs(o.pos.y - this.pos.y) < 1.4) { this.vel.set(0, 0, 0); this.phase = 2; this.pt = t; this.rc = 0; return; }
      if (t > 34) { this.phase = 4; this.pt = t; } return;
    }
    if (this.phase === 2) {
      const q = t - this.pt; this.vel.multiplyScalar(.5); this.turn(.5); if (this.dist() > 1.25) { this.vel.x = this.fwd.x * 5; this.vel.z = this.fwd.z * 5; }
      if (q % 2 === 0) FX.fist(this);
      if (q % 4 === 0) {
        this.rc++; const h = H_(0, 0, 11, 2.6, { stun: 16, kb: 1.6, stop: 1, g: 3.2, pw: .35, y: [-1.5, 1.8], aura: 0, soft: 1 }); const r = this.reach(h) && this.strike(h); this.stop = 0; o.stop = 1; Snd.play('hit', .4);
        if (r === 'parry') return; if (!r && this.rc > 2) { this.phase = 4; this.pt = t; return; } if (o.air) { o.vel.y = 1.4; } R.fx.spd = Math.max(R.fx.spd, .5);
      }
      if (this.rc >= N) { this.phase = 3; this.pt = t; Snd.play('fpCue'); FX.p(PT.star, this.hand(B.haR), _b.set(0, 0, 0), 1.2, this.cols[2], .25, { vr: 0 }); }
      return;
    }
    if (this.phase === 3) { const q = t - this.pt; if (q === 14) { Snd.play('whooshH'); EV.shock(this); const h = H_(0, 0, 66, 3, { kind: 'blow', kb: 15, up: 5, stop: 14, pw: 2.6, g: 20, y: [-1.5, 2], raw: 1 }); if (this.reach(h)) this.strike(h); } if (q > 40) this.set('idle', 8); return; }
    if (this.phase === 4) { this.vel.multiplyScalar(.84); if (t - this.pt > 24) this.set('idle', 8); }
  }

  /* ---------------- physics ---------------- */
  phys() {
    const p = this.pos, v = this.vel;
    if (this.st === 'cine') return;
    if (!this.air) { v.y = 0; if (p.y > .02) this.air = true; }      // grounded fighters never keep vertical speed
    if (this.air) { if (!(this.st === 'dash' || this.st === 'chase' || this.frozen)) { const g = this.st === 'airhit' ? (this.jug > 0 ? 17 : 27) : this.st === 'atk' ? 15 : GRAV; v.y -= g * DT; if (this.st === 'airhit') { v.x *= .985; v.z *= .985; } } }
    p.addScaledVector(v, DT);
    if (this.air && p.y <= 0 && v.y <= 0) {
      p.y = 0; this.air = false;
      if (this.st === 'airhit') {
        const hard = this.spk || v.y < -13; if (hard) { FX.kana('don', p, this.opp.cols, 1.0); FX.slabs(p, 1.2, 11); FX.crack(p, this.opp.cols, 2.1, 9); FX.debris(p, 12, 6); FX.puff(p, 12, .8, FX.dustC, 6, 1.4); FX.ring(p, this.opp.cols, 4, .5); G.shake(.55); this.push(-.10, UP); Snd.play('slam'); R.wave(_a.copy(p), .025, 1.6, .4); } else { FX.puff(p, 7, .5); Snd.play('fall'); G.shake(.12); }
        if ((hard || this.blow) && !this.bnc) { this.bnc = 1; this.air = true; p.y = .05; v.y = hard ? 6 : 3.6; v.x *= .55; v.z *= .55; this.spk = false; this.t = 0; if (hard) this.jug = 10; } else { this.bnc = 0; this.spent = false; this.set('down', 5); this.inv = 0; }
      } else if (this.st === 'air' || this.st === 'dash') { this.set('land', 3); Snd.play('land'); FX.puff(p, 6, .4); this.push(-.075, UP); v.y = 0; }
      else v.y = 0;
    }
    if (p.y < 0) p.y = 0;
    const r = Math.hypot(p.x, p.z); if (r > Arena.R) {
      p.x *= Arena.R / r; p.z *= Arena.R / r; const nx = p.x / Arena.R, nz = p.z / Arena.R, out = v.x * nx + v.z * nz;
      if (this.st === 'airhit' && out > 6) { Arena.hitWall(this.mid(_a), this.opp.cols[1]); FX.kana('dogo', this.mid(_c), this.opp.cols, 1.25, { free: 1, z: .4 }); this.damage.call(this.opp, 22, this); FX.boom(this.mid(v3()).add(_b.set(nx * .5, 0, nz * .5)), this.opp.cols, .55); G.shake(.6); Snd.play('wall'); this.stop = 9; v.set(-nx * 3.4, 6.2, -nz * 3.4); this.blow = 0; this.jug = 34; this.t = 0; this.stun = 40; G.call('WALL BREAK', this.opp, 'small'); if (this.hp <= 0 && !this.dead) G.ko(this, this.opp); }
      else { v.x -= nx * Math.max(0, out); v.z -= nz * Math.max(0, out); }
    }
  }

  /* ---------------- animation ---------------- */
  /* The freeze holds one picture, so it has to be the recoil, not the stance from before the hit. */
  snap(k, ink) {
    if (this.st === 'airhit') { const P = this.spk ? this.pz.h3 : this.hp <= 0 || k === 'launch' || k === 'air' ? this.pz.imp2 : ink ? this.pz.impI : this.pz.imp3; this.pose.set(P); this.lp.set(P); this.from.set(P); this.p0.set(P); this.fo.fill(0); this.bl = this.blN = 9; return; }
    const l = this.lean.slice(), v = this.lv.clone(); this.bl = Math.min(this.bl, 2); this.anim(); this.anim(); this.lean.splice(0, 4, ...l); this.lv.copy(v); this.p0.set(this.pose); }
  /* side: 1 when the camera sees the fighter's right, -1 the left */
  stance() {
    const z = this.pz, r = this.right(_b), c = R.cam.position, x = c.x - this.pos.x, y = c.z - this.pos.z, k = (r.x * x + r.z * y) / (Math.hypot(x, y) || 1), s = k > 0 ? 1 : -1;
    if (!this.S || (s !== this.side && Math.abs(k) > .25)) { if (this.S && this.st === 'idle') { this.from.set(this.lp); this.bl = this.blN = 16; } this.side = s; const K = this.id === 'kagari', o = K ? (s > 0 ? 'R' : '') : (s > 0 ? '' : 'L'); this.S = z['st' + (K && s < 0 ? 'Q' : o)]; this.SN = K ? z['near' + o] : null; this.SL = z['low' + o]; this.SF = z['fid' + o]; }
  }
  sample(k, t, out) {
    const S = this.S, q = p => p === this.pz.st && S ? S : p; let i = 0; while (i < k.length - 1 && k[i + 1][0] <= t) i++;
    if (i >= k.length - 1) { out.set(q(k[k.length - 1][1])); return; }
    const a = k[i], b = k[i + 1]; mixPose(q(a[1]), q(b[1]), b[2](clamp((t - a[0]) / (b[0] - a[0]))), out);
  }
  anim() {
    this.stance(); const P = this.tp, z = this.pz, s = this.st, t = this.t, y = (k, i, v) => { P[PO[k] + i] += v; };
    const loco = (sp, st) => {
      const f = _a.copy(this.vel).dot(this.fwd), r = -_a.dot(this.right(_b)), v = Math.hypot(f, r), k = clamp(v / 2.5); this.ph += v * DT * 3.4 + .02;
      const s1 = Math.sin(this.ph), c1 = Math.cos(this.ph), dx = r / (v + .01), dz = f / (v + .01);
      for (const [n, q] of [['rf', 1], ['lf', -1]]) { y(n, 0, dx * s1 * q * .26 * k); y(n, 2, dz * s1 * q * .30 * k); y(n, 1, Math.max(0, c1 * q) * .13 * k); }
      y('hp', 1, Math.abs(s1) * .035 * k + -Math.cos(G.bob) * .013); y('hr', 0, dz * .13 * k); y('hr', 2, -dx * .11 * k); y('sp', 1, s1 * .07 * k); y('hr', 1, -s1 * .06 * k); y('sp', 0, dz * .05 * k); y('rh', 2, -s1 * .03 * k); y('lh', 2, s1 * .05 * k); y('rh', 1, -Math.cos(G.bob - .5) * .013); y('lh', 1, -Math.cos(G.bob - .8) * .013);
    };
    if (s === 'idle') {
      const v = Math.hypot(this.vel.x, this.vel.z), lw = this.lowK = damp(this.lowK, this.hp < 260 && !this.awk && G.phase === 'fight' ? 1 : 0, 4, DT); this.idT = v < .3 && !this.awk ? this.idT + 1 : 0;
      P.set(this.S); if (this.SN && this.opp && G.phase === 'fight') { const nr = this.nr = lerp(this.nr || 0, this.dist() < (this.nr > .5 ? 2.5 : 2.1) ? 1 : 0, .14); if (nr > .01) mixPose(P, this.SN, E.s(nr), P); } if (lw > .01) mixPose(P, this.SL, lw * (1 - clamp(v / 4) * .5), P); const q = this.idT % 430, fk = sstep(300, 322, q) * (1 - sstep(384, 408, q)) * (1 - lw); if (fk > .01) { mixPose(P, this.SF, fk, P); if (this.id === 'setsuna') y('lh', 1, Math.sin(Math.max(0, q - 322) * .23) * .05 * fk); } loco();
    }
    else if (s === 'guard') { P.set(z.guard); loco(); }
    else if (s === 'run') {
      P.set(z.run); this.ph += .34; const a = Math.sin(this.ph), c = Math.cos(this.ph);
      for (const [n, q, i] of [['rf', 1, 0], ['lf', -1, 1]]) { P[PO[n] + 2] = a * q * .55 - .1; P[PO[n] + 1] = Math.max(0, c * q) * .34 + Math.max(0, -a * q) * .12; P[PO.fp + i] = Math.max(0, -a * q) * 1.0; } y('hp', 1, Math.abs(c) * .05);
    }
    else if (s === 'dash') { const fw = this.dash.dot(this.fwd); P.set(fw > -.3 ? z.run : z.back); const sd = this.dash.dot(this.right(_b)); y('ht', 2, sd * .35); if (fw < .5 && fw > -.3) { y('hr', 0, -.35); } }
    else if (s === 'air') P.set(this.vel.y > 1 ? z.jump : z.fall);
    else if (s === 'land') P.set(z.land);
    else if (s === 'chase') { P.set(z.run); y('ht', 0, -.7); }
    else if (s === 'charge') { P.set(z.charge); const j = Math.min(1, t / 20) * .008; for (let i = 0; i < 3; i++) { y('rh', i, rnd(-j, j)); y('lh', i, rnd(-j, j)); y('hp', i, rnd(-j, j) * .5); } }
    else if (s === 'gstun') { mixPose(z.gHit, z.guard, clamp(t / 12), P); }
    else if (s === 'hit') { const h = (this.hs > 0 ? [z.h1, z.h4] : [z.h2, z.h5])[this.hv % 2]; mixPose(h, this.S, sstep(this.stun * .50, this.stun, t), P); const w = Math.max(0, 1 - t / 14); y('hr', 2, Math.sin(t * 1.1) * .05 * w); y('hd', 2, Math.sin(t * 1.1 + 1) * .10 * w); y('lh', 1, Math.sin(t * .5) * .05 * w); }
    else if (s === 'crush' || s === 'stag') { P.set(z.stag); y('hr', 2, Math.sin(t * .16) * .10); y('hd', 2, Math.sin(t * .16 + .6) * .2); }
    else if (s === 'airhit') { P.set(this.spk ? z.h3 : this.hv ? z.air2 : z.air1); if (this.blow) y('ht', 0, -t * .30); else if (!this.spk) y('ht', 1, t * .10 * (this.hv ? 1 : -1)); if (this.bnc) P.set(z.air2); }
    else if (s === 'down') { P.set(z.down); }
    else if (s === 'getup') { mixPose(z.down, z.kneel, sstep(0, 12, t), P); if (t > 12) mixPose(z.kneel, this.S, sstep(12, 22, t), P); }
    else if (s === 'awk') { if (t < 26) mixPose(z.kneel, z.charge, sstep(6, 26, t), P); else mixPose(z.charge, z.roar, sstep(26, 34, t), P); if (t > 34) y('rh', 1, Math.sin(t) * .01); }
    else if (s === 'atk' && this.move) {
      const m = this.move, A = this.id === 'kagari' && m.arc ? m.arc[0][0] : -1, lb = m.ld || .3, pl = m.pl, ld = pl ? (pl[1] - pl[0]) * (t <= pl[0] ? sstep(pl[0] - 4, pl[0], t) : 1 - sstep(pl[1], pl[1] + 6, t)) : A < 0 ? 0 : t <= A ? (lb + .8) * sstep(A - 4, A, t) : lb * (1 - sstep(A + 1, A + 6, t));   // the sword is drawn a touch ahead, so the blade is in the victim when the hit lands
      if (m.custom === 'rush') {
        if (this.phase === 0) this.sample(m.k, t, P); else if (this.phase === 1) { P.set(z.run); P.set(z.pw.subarray(PO.rh, PO.rh + 6), PO.rh); }
        else if (this.phase === 2) { P.set(z.pe); const a = (t >> 1) & 1, r = () => rnd(-.22, .22); P.set(a ? [r(), 1.35 + r(), 1.2] : [-.3, 1.2 + r(), .1], PO.rh); P.set(a ? [.3, 1.25 + r(), .1] : [r(), 1.35 + r(), 1.2], PO.lh); P[PO.hr + 1] = a ? .22 : -.22; P[PO.sp + 1] = a ? .22 : -.22; }
        else if (this.phase === 3) { const q = t - this.pt; if (q < 11) mixPose(z.pe, z.pw, sstep(0, 7, q), P); else mixPose(z.pw, z.pe, sstep(11, 14, q), P); if (q > 28) mixPose(z.pe, this.S, sstep(28, 40, q), P); }
        else mixPose(z.pe, this.S, sstep(4, 24, t - this.pt), P);
      } else { this.sample(m.k, t + ld, P); const tt = pl ? t + ld : t; if (m.spin && tt >= m.spin[0]) y('ht', 1, TAU * (m.spin[2] || 1) * sstep(m.spin[0], m.spin[1], Math.min(tt, m.spin[1])) * (tt >= m.spin[1] ? 0 : 1)); }
    }
    else if (s === 'cine' && this.ck) { this.sample(this.ck, this.ct = (this.ct || 0) + 1, P); if (this.cfn) this.cfn(P, this.ct); }
    // weight: the body tips into every change of speed and rocks back out of it
    { const L = this.lean; _a.subVectors(this.vel, this.lv); this.lv.copy(this.vel); L[2] = clamp(L[2] * .88 + clamp(_a.dot(this.fwd), -6, 6) * .034, -.30, .30); L[3] = clamp(L[3] * .88 + clamp(_a.dot(this.right(_b)), -6, 6) * .034, -.30, .30); L[0] += (L[2] - L[0]) * .3; L[1] += (L[3] - L[1]) * .3;
      if (s === 'idle' || s === 'run' || s === 'guard' || s === 'land' || s === 'dash') { y('hr', 0, L[0]); y('sp', 0, L[0] * .6); y('hr', 2, L[1]); y('hd', 0, -L[0] * .8); y('hp', 2, -L[0] * .18); } }
    if (this.bl > 0) { this.bl--; const spinK = PO.ht + 1; const keep = P[spinK]; mixPose(this.from, P, E.s(1 - this.bl / this.blN), this.pose); if (this.move && this.move.spin) this.pose[spinK] = keep; } else this.pose.set(P);
    this.follow();
    // whole-turn wraps must not interpolate
    if (Math.abs(this.pose[PO.ht + 1] - this.p0[PO.ht + 1]) > 3) this.p0[PO.ht + 1] = this.pose[PO.ht + 1]; if (Math.abs(this.pose[PO.ht] - this.p0[PO.ht]) > 3) this.p0[PO.ht] = this.pose[PO.ht];
  }
  /* One push of squash (k < 0) or stretch (k > 0) along a world direction; a spring settles it. */
  push(k, d) { this.sqd.copy(d).normalize(); this.sqv += k; }
  /* Follow-through: joints carry past the pose they were thrown at and settle, the head drags behind,
     feet lift when they travel, the back heel peels, and the eyes stay on the opponent. Visual only. */
  follow() {
    const p = this.pose, F = this.fo, L = this.lp, s = this.st, t = this.t, m = this.move, wild = s === 'atk' && m && m.custom === 'rush' && this.phase === 2, soft = s === 'charge' ? .3 : 1;
    const v = [];
    for (let i = 0; i < 2; i++) { const o = PO[i ? 'lf' : 'rf']; v[i] = Math.hypot(p[o] - L[o], p[o + 2] - L[o + 2]); }
    for (const [k, n, g, cap, dec] of FOLLOW) for (let i = 0, o = PO[k]; i < n; i++, o++) { const d = p[o] - L[o]; L[o] = p[o]; F[o] = wild ? 0 : clamp(F[o] * dec + clamp(d, -.5, .5) * g * soft, -cap, cap); p[o] += F[o]; }
    for (let o = 0; o < PN; o++) if (!FOLSET.has(o)) L[o] = p[o];
    const plant = !this.air && (s === 'atk' || s === 'hit' || s === 'gstun' || s === 'idle' || s === 'guard' || s === 'stag' || s === 'land');
    for (let i = 0; i < 2; i++) {
      const o = PO[i ? 'lf' : 'rf']; this.fl[i] = Math.max(this.fl[i] * .74, plant && s !== 'guard' && (s !== 'idle' || this.bl > 0) ? Math.min(.11, v[i] * 1.0) : 0); if (!plant) continue; p[o + 1] += this.fl[i];
      const bk = clamp((-.34 - p[o + 2]) / .28); if (bk > 0 && p[o + 1] < .12) { p[PO.fp + i] += bk * .55; p[o + 1] += bk * .055; }
    }
    // breathing, heavier when hurt
    if (s === 'idle' || s === 'guard') { const tired = this.hp < 260 ? 1 : 0; this.br = (this.br || 0) + (tired ? .13 : .062); const b = Math.sin(this.br), w = Math.sin(this.br * .37); p[PO.sp] += b * (.018 + tired * .035) + tired * .10; p[PO.hd] -= b * .014 - tired * .06; p[PO.hp + 1] += b * .005 - tired * .015; p[PO.hp] += w * .012; p[PO.rh + 1] += b * .008; p[PO.lh + 1] += b * .008; }
    // keep watching the other fighter
    { const o = this.opp; let a = 0, b = 0; if (o && (s === 'idle' || s === 'guard' || s === 'air' || s === 'charge' || s === 'land' || s === 'dash' || (s === 'atk' && m && !m.spin))) { const dy = o.pos.y - this.pos.y, dx = Math.max(.9, this.dist()); a = clamp(-Math.atan2(dy, dx) * .75, -.75, .55); b = clamp(angDiff(Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z), this.yaw), -.9, .9); } this.lk[0] += (a - this.lk[0]) * .2; this.lk[1] += (b - this.lk[1]) * .2; p[PO.hd] += this.lk[0]; p[PO.hd + 1] += this.lk[1]; p[PO.sp] += this.lk[0] * .22;
      const cw = s === 'idle' || s === 'guard' || s === 'charge' || s === 'land' || s === 'gstun' ? 1 : s === 'atk' ? .35 : 0; this.cw = (this.cw || 0) + (cw - (this.cw || 0)) * .16; p[PO.hd + 1] -= this.side * .50 * this.cw; p[PO.sp + 1] -= this.side * .16 * this.cw; }
    if (s === 'atk' && m && m.hit[0]) { const h = m.hit[0]; if (t === h.f - 1) this.push(.030 + h.pw * .020, h.kind === 'launch' || h.kind === 'spike' ? UP : this.fwd); if (h.pw > 1.5 && (t === h.f - 1 || t === h.f + 2)) this.body.ghost(this.cols[1], .55); }
    this.sqv = (this.sqv - this.sq * .24) * .74; this.sq = clamp(this.sq + this.sqv, -.24, .26);
  }
  play(keys, fn) { this.from.set(this.lp); this.st = 'cine'; this.t = 0; this.move = null; this.bl = 5; this.blN = 5; this.ct = 0; this.cfn = fn || null; this.ck = keys.map(([f, p, e]) => [f, typeof p === 'string' ? this.pz[p] : p, E[e || 's']]); }

  /* after pose: rig, cloth, trails, aura targets */
  post() {
    if (Net.re) return;      // a replayed tick is never drawn
    const s = this.st, chg = s === 'charge' || s === 'awk', sk = s === 'atk' && this.move && this.move.cost;
    let a = .34; if (this.hp < 260) a = .48; if (this.aura >= 300) a = .52; if (this.zone) a = .7; if (this.awk) a = .74; if (sk) a = Math.max(a, .85); if (chg) a = 1; if (this.dead || s === 'down') a = 0; if (this.avF !== undefined) a = this.avF; if (!this.awk && ((G.phase === 'intro' && G.round === 1) || G.phase === 'post')) { a = 0; if (G.phase === 'intro') this.auraVis = 0; }
    this.auraVis = damp(this.auraVis, a, chg ? 9 : 5, DT); this.lift = damp(this.lift || 0, chg ? 1 : this.awk || sk ? .55 : this.zone ? .35 : .04, 7, DT);
    const r = this.rig; r.tick = true; r.lift = this.lift; r.haloSpin += this.awk ? .05 : .008; r.solve(this.pose, this.pos, this.yaw);
    _a.set(-.0003, 0, .0002); { const ac = s === 'atk' || s === 'run' || s === 'dash' || s === 'chase' || s === 'cine' ? 1 : this.hurt() || s === 'airhit' ? .5 : 0; for (const c of this.body.cloths) c.step(r, this.lift, _a, ac); }
    const hot = this.awk || this.zone; this.eyes.forEach((e, i) => { const x = i ? .034 : -.034; for (const w of e.a) { w[0].y += .0035; w[1].y += .0035; } if (hot && !this.dead) { r.at(B.head, x * 1.12, 1.6745, .092, _a); r.at(B.head, x * 1.12, 1.6575, .092, _b); e.push(_a, _b); } else e.fade(); });
    if (this.id === 'kagari') { if (this.st === 'atk' && this.move && this.move.arc && this.t + 1 >= this.move.arc[0][0]) this.trail.a.length = 0; else if (this.trOn) { if (this.stop <= 0) this.trail.push(r.at(B.wpn, BIND.wpn[0] + .02, 1.46, .56, _a), r.at(B.wpn, BIND.wpn[0] + .03, 1.46, 1.0, _b)); while (this.trail.a.length > 7) this.trail.a.pop(); } else this.trail.fade(); }
    else for (const [tr, h] of [[this.trail, B.haR], [this.trail2, B.haL]]) { if (this.trOn && this.stop > 0) continue; if (this.trOn) { r.at(h, (h === B.haR ? -1 : 1) * .79, 1.52, 0, _a); r.at(h, (h === B.haR ? -1 : 1) * .79, 1.40, 0, _b); tr.push(_a, _b); } else tr.fade(); }
  }

  /* wheel, blade fire and fist flares: k grows them in, w is how hard the weapon burns */
  aurae(dt) {
    const r = this.rig, on = !this.dead && this.awk > 0 && !(G.phase === 'intro'), K = this.id === 'kagari', big = this.st === 'atk' && this.move && (this.move.cost || (this.move.hit[0] && this.move.hit[0].pw > 1.4));
    this.fk = on ? Math.min(1, this.fk + dt * 2.6) : Math.max(0, this.fk - dt * 3.5); this.wF = Math.max(0, this.wF - dt * .9); this.wk = damp(this.wk, Math.max(on ? 1 : 0, big && this.stop <= 0 ? .85 : 0, Math.min(1, this.wF * 1.6)), 11, dt);
    const f = this.form, u = f.material.uniforms, c3 = u_ => { u_.cA.value.copy(this.cols[0]); u_.cB.value.copy(this.cols[1]); u_.cC.value.copy(this.cols[2]); };
    f.visible = this.fk > .01; if (f.visible) {
      const k = this.fk, c = r.p[B.chest], yw = this.y0 + angDiff(this.yaw, this.y0), cy = Math.atan2(R.cam.position.x - c.x, R.cam.position.z - c.z); let d = angDiff(cy, yw); if (Math.abs(d) > PI / 2) d = angDiff(cy + PI, yw); d = clamp(d, -1.15, 1.15); const a = yw + d;
      u.t.value = E.b ? E.b(k) : k; c3(u); f.rotation.set(0, a, 0); _a.set(c.x - R.cam.position.x, 0, c.z - R.cam.position.z).normalize(); f.position.set(c.x - Math.sin(yw) * .20 + _a.x * .42, c.y + (K ? .16 : .20), c.z - Math.cos(yw) * .20 + _a.z * .42); f.scale.setScalar((K ? 1.50 : 1.24) * (1 + BT.k * .02));
    }
    if (K) {
      const o = this.wfx[0], q = o.material.uniforms; o.visible = this.wk > .04; const w = this.wq || (this.wq = [r.p[B.wpn].clone(), r.p[B.wpn].clone(), 0]); r.at(B.wpn, BIND.wpn[0], 1.46, .16, q.A.value); r.at(B.wpn, BIND.wpn[0], 1.46, 1.04, q.B.value);
      for (const [i, n] of [[0, 'A'], [1, 'B']]) { const t = q[n].value; w[i].lerp(t, 1 - Math.exp(-15 * dt)); const l = w[i].distanceTo(t), m = i ? .55 : .22; if (l > m) w[i].lerp(t, 1 - m / l); q[i ? 'D' : 'C'].value.copy(w[i]); }
      if (o.visible) { q.t.value = this.wk; q.dk.value = this.awk ? 1 : 0; c3(q); if (Math.random() < this.wk * Math.min(1, dt * 60) * .55) FX.p(PT.ember, _a.lerpVectors(q.A.value, q.B.value, rnd(.2, 1)), _b.set(rnd(-.5, .5), rnd(.8, 2.4), rnd(-.5, .5)), rnd(.012, .032), pick([this.cols[0], this.cols[2]]), rnd(.3, .7), { g: -1.2, d: 1 }); }
    } else [B.haR, B.haL].forEach((h, i) => { const o = this.wfx[i], q = o.material.uniforms; o.visible = this.wk > .04; if (!o.visible) return; q.t.value = this.wk; c3(q); r.at(h, (i ? 1 : -1) * .80, 1.46, 0, o.position); _a.subVectors(R.cam.position, o.position).normalize(); o.position.addScaledVector(_a, .10); face(o); o.scale.setScalar(.185 * (1 + BT.k * .15)); });
    for (const e of this.eyes) e.upload();
  }
  look(dt) {
    const s = this.st, m = this.move; let f = this.fc; if (!f) {
      if (s === 'crush') f = 'wide'; else if (this.hurt() || s === 'down' || this.dead) f = 'hurt';
      else if (s === 'charge' || s === 'awk' || (s === 'atk' && m && (m.face || (m.hit[0] && m.hit[0].pw > 1.4)))) f = 'shout'; else if (s === 'atk') f = m && m.id && m.id[0] === 'l' && m.id !== 'l5' ? 'grit' : 'fierce';
      else if (s === 'guard' || s === 'gstun' || s === 'dash' || s === 'chase' || this.lowK > .5) f = 'grit'; else f = 'calm';
    }
    this.bkT -= dt; if (this.bkT < 0) this.bkT = Math.random() < .2 ? .22 : rnd(1.8, 4.6); if ((f === 'calm' || f === 'smirk' || (f === 'grit' && s === 'idle')) && this.bkT < .10 && G.phase !== 'intro') f = 'blink'; return f;
  }

  /* ---------------- per rendered frame ---------------- */
  draw(al, dt) {
    mixPose(this.p0, this.pose, al, this.rp); _c.lerpVectors(this.x0, this.pos, al); let ye = 0; if (this.ek > .01) { const k = this.ek *= Math.exp(-15 * dt); _c.addScaledVector(this.er, k); for (let i = 0; i < PN; i++) this.rp[i] += this.pr[i] * k; ye = this.ey * k; } { const hv = this.st === 'airhit' && this.stop > 0 && this.opp && G.phase !== 'cine' && !G.cine; let g = 0; if (this.stop > 0 && this.hurt() && this.opp && !G.cine) { _a.subVectors(this.pos, this.opp.pos).setY(0); g = clamp((hv ? 1.40 : 1.08) - _a.length(), 0, .55); if (g) this.gd = (this.gd || v3()).copy(_a).normalize(); } this.gp = damp(this.gp || 0, g, g > (this.gp || 0) ? 60 : 9, dt); if (this.gp > .005 && this.gd) _c.addScaledVector(this.gd, this.gp); } if (this.shk) { _c.x += rnd(-.035, .035); _c.z += rnd(-.035, .035); }
    // pain is played to the audience: the head rolls toward the camera while the body is out of control
    { const s = this.st, w = s === 'airhit' || s === 'gstun' || s === 'stag' || s === 'crush' ? 1 : 0; this.hcw = damp(this.hcw || 0, w && !G.cine ? 1 : 0, w ? 18 : 10, dt); if (this.hcw > .01) { const q = angDiff(Math.atan2(R.cam.position.x - _c.x, R.cam.position.z - _c.z), this.yaw); this.rp[PO.hd + 1] += clamp(q, -.95, .95) * this.hcw * (s === 'airhit' ? .9 : .6); }
      // blows are opened toward the camera, so chest and face read instead of a shoulder
      const h = s === 'atk' && this.move && this.move.hit && this.move.hit[0], on = h && !G.cine && this.move.custom !== 'rush' && !this.move.spin && this.t > h.f - 5 && this.t < h.e + 9 ? 1 : 0; this.ocw = damp(this.ocw || 0, on, on ? 26 : 10, dt); if (this.ocw > .01) { const q = clamp(angDiff(Math.atan2(R.cam.position.x - _c.x, R.cam.position.z - _c.z), this.yaw), -1, 1) * this.ocw; this.rp[PO.hr + 1] += q * .22; this.rp[PO.sp + 1] += q * .24; this.rp[PO.hd + 1] += q * .22; } }
    this.rig.sq = this.sq; this.rig.sqd = this.sqd; this.rig.tick = false; this.rig.solve(this.rp, _c, this.y0 + angDiff(this.yaw, this.y0) * al + ye); this.vp = this.vp || v3(); this.vp.copy(_c);
    { const z = R.fx.imp > .5 && (R.fx.impV === this.i || R.fx.impC === this.i); for (const c of this.body.cloths) if (c.hang && c.off !== z) { c.off = z; for (const m of c.ms) m.visible = !z; } }
    for (const c of this.body.cloths) { if (!c.live) c.reset(this.rig); c.upload(this.rig, al); } this.trail.upload(); if (this.trail2) this.trail2.upload(); this.body.update(dt);
    const f = this.body.fu; f.uFlash.value = R.fx.imp > .5 && R.fx.impV === this.i ? 1 : clamp(this.flash) * .92; { const z = Beam.a.some(b => b.f !== this && b.on && b.t - (b.ht === undefined ? -99 : b.ht) < 8) ? 1 : 0; f.uInk.value = damp(f.uInk.value, z, z ? 40 : 9, dt); } const av = this.auraVis * (1 + BT.k * .22); f.uPow.value = av; this.halo = damp(this.halo === undefined ? 1 : this.halo, this.awk ? 1.22 : av > .46 || G.phase !== 'fight' ? 1 : 0, 8, dt); this.rig.sc[B.halo] = this.halo < .02 ? 0 : this.halo;
    this.eye = damp(this.eye || 0, this.awk || this.zone ? 1 : 0, 6, dt); this.body.faceMat.uniforms.uEye.value = this.eye; { const h = this.rig.p[B.head], c = R.cam, k = c.position.distanceTo(h) * Math.tan(c.fov * PI / 360) / .364; this.body.faceMat.uniforms.uFar.value = sstep(2.0, 4.2, k); this.body.faceMat.uniforms.uFar2.value = sstep(5.2, 6.6, k); }
    this.body.setFace(this.look(dt)); f.uDmg.value = damp(f.uDmg.value, clamp((940 - this.hp) / 860), 3, dt); this.aurae(dt);
    U.uFP.value[this.i].copy(_c).y += 1.0; U.uFC.value[this.i].copy(this.cols[this.awk && this.id === 'kagari' ? 0 : 1]).multiplyScalar(av * av * (Cam.face ? .5 : 1.5) * (1 + Math.sin(U.uT.value * 23 + this.i) * .07));
    const q = FX.auras[this.i], u = q.material.uniforms; q.visible = this.auraVis > .03;
    if (q.visible) {
      u.tA.value = R.auraA.texture; u.cA.value.copy(this.cols[0]); u.cB.value.copy(this.cols[1]); u.cC.value.copy(this.cols[2]); u.pw.value = av; u.dk.value = this.awk && this.id === 'kagari' ? 1 : 0; u.ang.value = this.id === 'setsuna' ? 1 : 0; u.scl.value = this.scrS || .1; u.asp.value = R.cam.aspect; if (this.scr) u.ce.value.set(this.scr[0], this.scr[1]);
      _a.copy(_c); _a.y += 1; _a.applyMatrix4(R.cam.matrixWorldInverse); _a.z -= .55; _a.applyMatrix4(R.cam.projectionMatrix); u.zc.value = _a.z;
    }
    if (this.awk && Math.random() < .5 * Math.min(1, dt * 60)) { this.mid(_a, rnd(.1, 1.9)); _a.x += rnd(-.35, .35); _a.z += rnd(-.35, .35); if (this.id === 'setsuna' && Math.random() < .35) { _b.copy(_a).add(sph(.55, _c)); FX.bolt(_a, _b.clone(), this.cols, .014, .09, .3); } else FX.p(PT.ember, _a, _b.set(rnd(-.4, .4), rnd(1.5, 3.5), rnd(-.4, .4)), rnd(.015, .04), pick([this.cols[0], this.cols[2]]), rnd(.4, .9), { g: -1.5, d: .5 }); }
  }
  dispose() { for (const o of [this.form, ...this.wfx]) { FX.scene.remove(o); o.material.dispose(); } for (const e of this.eyes) e.dispose(); this.endCharge(); this.body.dispose(); this.trail.dispose(); if (this.trail2) this.trail2.dispose(); }
}

/* the just-frame hit, one per character */
MOVES.kagari.fp = { id: 'fp', d: 44, k: [[0, Pz.kagari.thw, E.s], [5, Pz.kagari.thw, E.o], [8, Pz.kagari.the, E.i], [28, Pz.kagari.the, E.s], [44, Pz.kagari.st, E.s]], lunge: [2, 9, 20], hit: [H_(7, 11, 118, 3, { kind: 'blow', kb: 15, up: 5, stop: 24, pw: 3, g: 60, raw: 1, sfx: 'flash' })], ev: [[7, 'flashFx']], sfx: [[4, 'slashH']] };
MOVES.setsuna.fp = { id: 'fp', d: 44, k: [[0, Pz.setsuna.pw, E.s], [5, Pz.setsuna.pw, E.o], [8, Pz.setsuna.pe, E.i], [28, Pz.setsuna.pe, E.s], [44, Pz.setsuna.st, E.s]], lunge: [2, 9, 20], hit: [H_(7, 11, 118, 2.4, { kind: 'blow', kb: 15, up: 5, stop: 24, pw: 3, g: 60, raw: 1, sfx: 'flash' })], ev: [[7, 'flashFx']], sfx: [[4, 'whooshH']] };
