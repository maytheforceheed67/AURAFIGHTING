'use strict';
/* CPU opponent. It presses the same buttons a player does, on the same frame rules. */
const LV = [
  { react: 26, block: .22, parry: 0, dodge: .04, drop: .45, fp: 0, agg: .35, wait: [26, 60], skill: .25, van: .05, mash: 4, route: 1 },
  { react: 17, block: .52, parry: .05, dodge: .12, drop: .20, fp: .05, agg: .58, wait: [12, 34], skill: .45, van: .3, mash: 6.2, route: 2 },
  { react: 10, block: .78, parry: .20, dodge: .22, drop: .06, fp: .22, agg: .78, wait: [5, 18], skill: .65, van: .65, mash: 8.6, route: 3 },
  { react: 5, block: .92, parry: .38, dodge: .34, drop: .0, fp: .50, agg: .92, wait: [1, 9], skill: .8, van: .95, mash: 11, route: 4 }
];
const ROUTES = {
  kagari: [['l', 'l'], ['l', 'l', 'l'], ['l', 'l', 'l', 'l', 'l'], ['l', 'l', 'l', 's1'], ['l', 'l', 'h', 'j', 'l', 'l', 'h'], ['l', 'l', 'l', 'l', 's2'], ['l', 'l', 'h', 'j', 'l', 'l', 's3'], ['l', 'l', 'l', 'h', 'j', 'l', 'l', 'l', 'h']],
  setsuna: [['l', 'l'], ['l', 'l', 'l'], ['l', 'l', 'l', 'l', 'l'], ['l', 'l', 'l', 's2'], ['l', 'l', 'h', 'j', 'l', 'l', 'h'], ['l', 'l', 'l', 'l', 's3'], ['l', 'l', 'h', 'j', 'l', 'l', 'l', 'h'], ['l', 'l', 'l', 'l', 'l', 'd', 'l', 'h']]
};

class AI {
  constructor(f, lv) { this.f = f; this.L = LV[lv]; this.lv = lv; this.wait = 40; this.hold = {}; this.q = []; this.seen = null; this.route = null; this.strafe = 1; this.mode = 'near'; }
  press(b) { this.f.ctl.press[b] = true; }
  keep(b, n) { this.hold[b] = Math.max(this.hold[b] || 0, n); }
  mv(fx, rx) { const f = this.f, r = f.right(_a); f.ctl.x = f.fwd.x * fx + r.x * rx; f.ctl.z = f.fwd.z * fx + r.z * rx; const l = Math.hypot(f.ctl.x, f.ctl.z); if (l > 1) { f.ctl.x /= l; f.ctl.z /= l; } }
  think() {
    const f = this.f, o = f.opp, c = f.ctl, L = this.L, d = f.dist(); c.x = c.z = 0; c.press = {}; for (const b of BTN) { if (this.hold[b] > 0) { this.hold[b]--; c.hold[b] = true; } else c.hold[b] = false; }
    if (this.q.length) { if (--this.q[0][0] <= 0) { const [, b, n] = this.q.shift(); this.press(b); if (n) this.keep(b, n); } }
    // being hit: break out if it is worth a bar
    if (f.st === 'hit' || f.st === 'airhit') { this.route = null; if (o.combo >= 3 && f.aura >= 100 && o.combo !== this.vc) { this.vc = o.combo; if (Math.random() < L.van * (f.hp < 400 ? .5 : .22)) this.press('d'); } return; }
    if (f.st === 'down') { if (f.t === 4 && Math.random() < L.agg * .6) { this.mv(-.6, this.strafe); this.press('d'); } return; }
    // mid-combo
    if (f.st === 'atk' && f.move) {
      const m = f.move; if (this.route) {
        if (f.conn === 'hit' && this.fpGo && f.t - f.hitT === 5 && f.canFlash()) { this.press('h'); this.fpGo = false; this.route = null; this.after(20); return; }
        const rdy = m.launch ? f.conn === 'hit' && f.t > f.hitT + 7 : m.next ? f.t >= m.next - 2 : f.conn === 'hit' && f.t > f.hitT + 9;
        if (rdy && !this.sent) { this.sent = true; const nx = this.route.shift(); if (f.conn === 'hit' && nx && Math.random() >= L.drop * .5) { if (nx === 's2' || nx === 's1' || nx === 's3') { if (f.aura >= f.mv[nx].cost + (L.route > 2 && f.aura < 200 ? 50 : 0) || Math.random() < .4) this.press(nx); else this.press('l'); } else this.press(nx); } else if (f.conn === 'block') { this.route = null; if (Math.random() < L.agg * .4) this.press(f.aura > 150 && Math.random() < .5 ? 's2' : 'h'); } else if (!f.conn) this.route = null; }
      } return;
    }
    if (f.st === 'chase' || f.st === 'air') { if (this.route && this.route.length && f.st === 'air' && o.st === 'airhit') { if (!this.sent) { this.press(this.route.shift()); this.sent = true; } } else if (f.st === 'air' && !this.route && d < 2.4 && f.vel.y < 2 && Math.random() < .08 * L.agg) this.press(Math.random() < .5 ? 'h' : 'l'); this.mv(d > 1.4 ? 1 : 0, 0); return; }
    if (this.route && f.st === 'idle') this.route = null;

    /* ---- defence ---- */
    const thr = this.threat(o, d); if (thr) {
      if (this.seen !== thr.id) { this.seen = thr.id; const r = Math.random(); this.plan = r < L.parry ? 'parry' : r < L.parry + L.dodge ? 'dodge' : r < L.parry + L.dodge + L.block ? 'block' : 'none'; this.rt = L.react + rnd(-3, 5); if (thr.beam && this.plan === 'block' && Math.random() < .5) this.plan = 'dodge'; }
      if (this.rt-- <= 0 || thr.eta > L.react) {
        if (this.plan === 'block' && thr.eta < 16) { this.keep('g', 10 + rnd(8) | 0); c.hold.g = true; return; }
        if (this.plan === 'parry') { if (thr.eta <= 5 && f.st !== 'guard') { this.keep('g', 9); c.hold.g = true; } return; }
        if (this.plan === 'dodge' && thr.eta <= 8 && f.act && f.st !== 'dash') { this.plan = 'done'; this.mv(thr.beam || thr.proj ? 0 : -.2, this.strafe); this.press('d'); this.wait = 6; return; }
      }
    }
    if (o.st === 'gstun' || o.st === 'crush' || o.st === 'stag') this.wait = Math.min(this.wait, L.react * .7);
    if (f.st === 'guard') { if (!this.hold.g) this.wait = Math.min(this.wait, 4); return; }

    /* ---- offence and movement ---- */
    if (f.st === 'charge') { if ((d < 3.6 && o.act && Math.random() < .3) || f.aura >= 300 || o.st === 'dash') { this.hold.c = 0; } return; }
    if (f.st === 'run') { this.mv(1, 0); c.hold.d = d > 2; if (d < 2.3) this.start(); return; }
    if (this.wait-- > 0) { const idl = this.mode === 'far' ? -.7 : d > 3.4 ? .8 : d < 1.6 ? -.4 : .1; this.mv(idl, this.strafe * .7); if (Math.random() < .012) this.strafe *= -1; if (Math.random() < .01) this.mode = Math.random() < .3 ? 'far' : 'near'; if (Math.hypot(f.pos.x, f.pos.z) > Arena.R - 1.5) this.mode = 'near'; return; }
    if (f.st !== 'idle') return; const r = Math.random();
    if (f.gauge >= 100 && !f.awk && (d > 2.5 || r < .1)) { this.press('a'); return this.after(20); }
    const open = o.inv <= 0 && o.st !== 'dash' && o.st !== 'down' && o.st !== 'getup'; if (f.aura >= 300 && open && d < 7 && r < .02 + L.skill * .05 * (o.st !== 'idle' ? 2 : 1)) { this.press('u'); return this.after(30); }
    if (o.st === 'charge' && d > 3) { if (r < L.agg) { if (f.aura >= 100 && r < .3) { this.press(f.id === 'kagari' ? 's2' : 's2'); return this.after(30); } this.mv(1, 0); this.press('d'); this.keep('d', 60); return this.after(4); } }
    if (d > 6.5) { if (f.aura < 200 && r < .6) { this.keep('c', 30 + rnd(60) | 0); return this.after(10); } if (r < .7 && f.aura >= 50) { this.press(f.id === 'setsuna' && f.aura >= 100 && r < .25 ? 's3' : 's1'); return this.after(24); } this.mv(1, 0); this.press('d'); this.keep('d', 50); return this.after(2); }
    if (d > 2.6) {
      if (r < L.skill * .22 && f.aura >= 100) { this.press(pick(f.id === 'kagari' ? ['s2', 's1', 's2'] : ['s2', 's3', 's1'])); return this.after(24); }
      if (r < L.skill * .32 && f.aura >= 50) { this.press('s1'); return this.after(20); } if (r < .32 + L.agg * .6) { this.mv(1, 0); this.press('d'); this.q = [[7, 'l']]; this.pickRoute(); this.route.unshift('l'); this.sent = false; return this.after(3); }
      if (r > .97 && f.aura < 150) { this.keep('c', 28); return this.after(8); } this.wait = 8; return;
    }
    if (r < .25 + L.agg * .7) this.start(); else { this.after(1); if (Math.random() < .3) { this.mv(-1, this.strafe * .5); this.press('d'); this.mode = 'far'; } }
  }
  after(n) { this.wait = n + rnd(...this.L.wait) | 0; }
  pickRoute() { const R_ = ROUTES[this.f.id], n = [3, 5, 7, 8][this.lv]; this.route = R_[rnd(this.lv > 1 ? 2 : 0, n) | 0].slice(1); this.fpGo = Math.random() < this.L.fp; }
  start() { const g = this.f.opp; if ((g.st === 'guard' || g.st === 'gstun') && Math.random() < .4 + this.lv * .1) { this.press('h'); this.route = ['d']; this.sent = false; return this.after(8); } this.pickRoute(); this.press('l'); this.sent = false; this.after(6); }
  /* what is about to connect, and in how many frames */
  threat(o, d) {
    if (o.st === 'atk' && o.move) { const m = o.move; if (m.id === 's3' && o.id === 'setsuna') return { id: o.i + 'b' + (G.n - o.t), eta: Math.max(0, 34 - o.t), beam: 1 }; if (m.custom === 'rush') return d < 7 ? { id: 'r' + (G.n - o.t), eta: o.phase >= 2 ? 0 : Math.max(0, 12 - o.t) + d * 2 } : null; if (m.id === 's2') return d < 8 ? { id: 'i' + (G.n - o.t), eta: Math.max(0, 16 - o.t) } : null; const h = m.hit.find(q => o.t <= q.e); if (h && d < h.r + 2.6) return { id: m.id + (G.n - o.t), eta: Math.max(0, h.f - o.t) }; }
    for (const p of Proj.a) if (p.f === o && p.vel) { const q = Math.hypot(p.pos.x - this.f.pos.x, p.pos.z - this.f.pos.z), v = p.vel.length() || 1; if (q / v < .55) return { id: 'p' + (G.n - p.t), eta: q / v * 60 - 3, proj: 1 }; }
    return null;
  }
}
/* a new attack started, so the next button in the route may be sent */
{ const base = Fighter.prototype.attack; Fighter.prototype.attack = function (n, o) { base.call(this, n, o); if (this.ai) this.ai.sent = false; }; const ch = Fighter.prototype.set; Fighter.prototype.set = function (s, b) { ch.call(this, s, b); if (this.ai && s === 'air') this.ai.sent = false; }; }
