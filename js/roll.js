'use strict';
/* Rollback for online fights.
   My own presses are used a few ticks after I make them, whatever the connection. The other side's
   presses arrive later, so until then the fight runs on a guess: they keep holding what they held last.
   When the real presses arrive and the guess was wrong, the fight goes back to the last tick both
   sides agree on and is replayed to now, inside one frame. Moments that cannot be taken back (a K.O.,
   an ultimate, a clash) wait until the presses that cause them are known. */
const HOLD = { hold: true };
Net.W = 16;                                                        // most ticks to run on guesses
Net.re = Net.tk = false; Net.ev = []; Net.stat = { n: 0, deep: 0, sum: 0, hold: 0 };

/* What the next tick needs: 0 nothing, it is scripted; 1 the real presses; 2 presses, but a guess will do. */
Net.need = () => G.phase !== 'fight' || (G.cine && G.cine.kind === 'realm') ? 0 : G.cine && G.cine.kind === 'struggle' ? 1 : 2;
Net.hold = () => { if (Net.on && Net.tk && Net.m.mode === 2 && Net.m.got < Net.m.k) throw HOLD; };

/* ---------------- saving and restoring the fight ---------------- */
/* Left out: fixed parts, and anything only the picture uses. */
const SKIPF = new Set('i id alt ch mv pz body rig pal cN cA trail trail2 form wfx eyes ctl ai auraVis lift eye halo gp gd hcw ocw vp scr scrS fk wk wF wq bkT hpV fistN tp rp S SN SL SF side er pr ek ey wp'.split(' '));
const SKIPP = new Set('fx lens h upd end recol m e hd kill'.split(' ')), NOSKIP = new Set();
const DEEP = new Set('pose from p0 fo lp fl lk lean'.split(' '));
const pack = (o, skip) => {
  const ks = [], vs = [], xs = []; for (const k in o) {
    if (skip.has(k)) continue; const v = o[k]; ks.push(k); vs.push(v);
    xs.push(v === null || typeof v !== 'object' ? 0 : v.isVector3 ? [v.x, v.y, v.z] : DEEP.has(k) ? v.slice() : k === 'buf' ? Object.assign({}, v) : 0);
  } return { ks, vs, xs };
};
const unpack = (o, s, skip) => {
  const { ks, vs, xs } = s; for (let i = 0; i < ks.length; i++) {
    const k = ks[i], v = vs[i], x = xs[i]; if (!x) o[k] = v; else if (v.isVector3) { v.set(x[0], x[1], x[2]); o[k] = v; } else if (k === 'buf') o[k] = Object.assign({}, x); else { for (let j = 0; j < x.length; j++) v[j] = x[j]; o[k] = v; }
  }
  let n = 0; for (const k in o) if (!skip.has(k)) n++; if (n !== ks.length) for (const k in o) if (!skip.has(k) && !ks.includes(k)) o[k] = undefined;      // set for the first time since
};
Net.snap = k => {
  Net.m.sn[k & 31] = { k, n: G.n, phase: G.phase, pt: G.pt, time: G.time, round: G.round, win: G.win, lose: G.lose, lock: G.lock, ln: G.lock && G.lock.n, tm: G.tm.map(t => [t[0], t[1]]), cine: G.cine, cs: G.cine && pack(G.cine, NOSKIP), f: G.f.map(f => pack(f, SKIPF)), p: Proj.a.map(p => [p, pack(p, SKIPP)]), b: Beam.a.map(b => [b, pack(b, SKIPP)]) };
};
const wake = it => { if (!it || !it.dead) return; it.dead = false; if (!FX.list.includes(it)) { FX.scene.add(it.o); FX.list.push(it); } };
/* put the fight back as it was at the end of tick k */
Net.back = k => {
  const m = Net.m, s = m.sn[k & 31]; if (!s || s.k !== k) throw new Error('no saved tick ' + k);
  G.n = s.n; G.phase = s.phase; G.pt = s.pt; G.time = s.time; G.round = s.round; G.win = s.win; G.lose = s.lose; G.lock = s.lock; if (s.lock) s.lock.n = s.ln; G.tm = s.tm.map(t => [t[0], t[1]]); G.cine = s.cine; if (s.cine) unpack(s.cine, s.cs, NOSKIP);
  G.f.forEach((f, i) => unpack(f, s.f[i], SKIPF));
  for (const p of Proj.a) if (!s.p.some(q => q[0] === p)) { p.dead = true; if (p.fx) p.fx.dead = true; if (p.lens) p.lens.life = 0; }
  Proj.a = s.p.map(([p, q]) => { unpack(p, q, SKIPP); p.dead = false; wake(p.fx); if (p.lens && !p.lens.life) { p.lens.life = 9; if (!R.waves.includes(p.lens)) R.waves.push(p.lens); } return p; });
  for (const b of Beam.a) if (!s.b.some(q => q[0] === b) && !b.dead) b.kill();
  Beam.a = s.b.map(([b, q]) => { const was = b.dead; unpack(b, q, SKIPP); b.dead = false; if (was) FX.scene.add(b.hd); wake(b.fx); return b; });
  m.k = k; m.c = Math.min(m.c, k); for (const e of Net.ev) if (e.k > k) e.o = true;
};
/* bring what is switched on and off by events back in line with the fight */
Net.tidy = () => {
  for (const f of G.f) {
    if (!!f.body.lit !== f.awk > 0) { const a = f.awk, g = f.gauge, u = f.aura; f.setAwk(a > 0); f.awk = a; f.gauge = g; f.aura = u; }
    Snd.loop('charge' + f.i, f.st === 'charge' && f.t >= 3); Snd.loop('beam' + f.i, Beam.a.some(b => b.f === f && !b.dead));
  }
};

/* ---------------- ticks ---------------- */
/* one tick; false if it reached something that has to wait, in which case nothing has happened */
Net.tick = () => {
  const m = Net.m; m.old = m.k + 1 <= m.front; m.fresh = false; Net.tk = true;
  try { G.tick(); if (m.k > m.front) m.front = m.k; return true; }
  catch (e) { if (e !== HOLD) throw e; const k = m.k; Net.back(k - 1); Net.tidy(); m.hold = k; Net.stat.hold++; return false; }
  finally { Net.tk = false; }
};
/* May the next tick run? */
Net.can = () => { const m = Net.m, k = m.k + 1, n = Net.need(); if (!n) return true; if (m.sent < k) return false; if (m.got >= k) return true; return n === 2 && m.hold !== k && k - m.got <= Net.W; };
/* Compare the guesses with what has arrived since; go back to the first wrong one. */
Net.sync = () => {
  const m = Net.m, z = m.z && m.z.at > m.c && m.z.at <= m.k ? m.z.at : 0; let x = 0;
  for (let j = m.c + 1; j <= Math.min(m.k, m.got); j++) { if (j === z || (m.us[j] !== '' && m.us[j] !== m.rem[j])) { x = j; break; } Net.conf(j); }
  if (!x && z) x = z; if (x) Net.rewind(x);
};
Net.rewind = x => {
  const m = Net.m, goal = m.k, was = G.f.map(f => { f.wp = false; return [f.pos.clone(), f.pose.slice(), f.yaw]; }), fx = {}; for (const k in R.fx) if (typeof R.fx[k] === 'number') fx[k] = R.fx[k];
  Net.stat.n++; Net.stat.sum += goal - x + 1; Net.stat.deep = Math.max(Net.stat.deep, goal - x + 1); Net.back(x - 1); m.hold = 0; m.goal = goal; m.news = false; Net.re = true;
  try { while (m.k < goal && Net.can()) { if (!Net.tick() || !Net.need()) break; } } finally { Net.re = false; }
  m.front = m.k; if (!Net.on) return; Net.tidy(); if (!m.news && Net.need()) Object.assign(R.fx, fx);
  /* the picture slides from where it was to where it should be, instead of jumping */
  G.f.forEach((f, i) => {
    const [p, q, y] = was[i]; if (!f.er) { f.er = v3(); f.pr = new Float32Array(f.pose.length); f.ek = 0; f.ey = 0; } const k = f.ek; _a.subVectors(f.pos, p); const far = _a.length();
    if (f.wp || far > 3.2 || !Net.need()) { f.ek = 0; if (far > .5) { f.body.cloths.forEach(c => c.shift(_a)); if (f.rig.tail) f.rig.tail.forEach(t => { t.add(_a); t.v.add(_a); }); f.trail.a.length = 0; } return; }
    const snap = f.stop > 0 && f.hurt(); f.er.multiplyScalar(k).sub(_a); f.ey = f.ey * k + angDiff(y, f.yaw); for (let j = 0; j < q.length; j++) { const d = f.pr[j] * k + q[j] - f.pose[j]; f.pr[j] = snap || Math.abs(d) > 2 ? 0 : d; } f.ek = 1;
  });
};

/* ---------------- effects, once each ---------------- */
/* A replayed tick must not flash and bang a second time. Every effect a tick asks for is noted with its
   tick; going back sets those notes free, and a replayed effect that matches a free note stays silent.
   One that is new (their hit, seen late) plays now. */
Net.gate = () => {
  if (Net.gated) return; Net.gated = true; let deep = 0;
  const side = (a, t) => { for (const f of G.f) { if (t === f.body) return f.i; for (const x of a) if (x && (x === f || x === f.pos || x === f.cols || x === f.cA || x === f.cN)) return f.i; } return ''; };
  const wrap = (o, tag, names, small) => { for (const n of names.split(' ')) {
    const fn = o[n]; if (typeof fn !== 'function') throw new Error('no effect ' + tag + n);
    o[n] = function (...a) {
      if (deep || !Net.on || !Net.tk) return fn.apply(this, a); const m = Net.m; if (small) { if (!m.old || m.fresh) return fn.apply(this, a); return undefined; }
      const key = tag + n + side(a, this) + (typeof a[0] === 'string' ? a[0] : ''); let q = null; for (const e of Net.ev) if (e.o && e.key === key && Math.abs(e.k - m.k) <= 3 && (!q || Math.abs(e.k - m.k) < Math.abs(q.k - m.k))) q = e;
      if (q) { q.o = false; q.k = m.k; return undefined; }
      Net.ev.push({ key, k: m.k, o: false }); m.fresh = m.news = true; const n0 = FX.list.length, late = Net.re ? (m.goal - m.k) * DT * .8 : 0; deep++;
      try { return fn.apply(this, a); } finally { deep--; if (late) for (let i = n0; i < FX.list.length; i++) if (FX.list[i].life) FX.list[i].t = Math.min(FX.list[i].life * .6, late); }
    };
  } };
  wrap(FX, 'x', 'burst ring orb pillar crack bolt line kana slabs sig puff kick inkS debris hit cut voidBoom boom cue block shatter vanish fist flashpoint serpent arc'); wrap(FX, 'x', 'p light rock', true);
  wrap(EV, 'e', 'orbHand beamCharge'); wrap(Body.prototype, 'b', 'ghost'); wrap(Snd, 's', 'play'); wrap(UI, 'u', 'call skill comboEnd poor cut hint'); wrap(G, 'g', 'shake slowmo impact'); wrap(R, 'r', 'wave'); wrap(Arena, 'a', 'hitWall');
};
