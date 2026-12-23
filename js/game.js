'use strict';
/* Match flow, camera, input and HUD. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const G = { f: [], me: 0, n: 0, ts: 1, phase: 'boot', pt: 0, mode: 'cpu', cine: null, tm: [], slow: { s: 1, n: 0 }, impN: 0, paused: false, time: 99 * 60, round: 1, acc: 0, mute: false };
const Opt = { p1: 'kagari', p2: 'setsuna', lv: 1, sfx: .8, mus: .55, calm: matchMedia('(prefers-reduced-motion:reduce)').matches, seen: false, pic: 'auto', pad: null, rum: true, swap: false };
try { Object.assign(Opt, JSON.parse(localStorage.getItem('shura-break') || '{}')); } catch (e) { /* private mode: defaults are fine */ }
if (!CHARS[Opt.p1]) Opt.p1 = 'kagari'; if (!CHARS[Opt.p2]) Opt.p2 = 'setsuna'; Opt.lv = clamp(Opt.lv | 0, 0, 3);
const save = () => { try { localStorage.setItem('shura-break', JSON.stringify(Opt)); } catch (e) { /* not essential */ } };
const LVN = ['Calm', 'Fierce', 'Brutal', 'Shura'];

/* ---------------- camera ---------------- */
const Cam = { p: v3(0, 1.5, 7), l: v3(0, 1.1, 0), f: 42, yaw: 0, tr: 0, snap: true, tp: v3(), tl: v3(), tf: 42, k: 7, ox: 0, oy: 0 };
Cam.shot = (p, l, f, cut, k = 9) => { Cam.tp.copy(p); Cam.tl.copy(l); Cam.tf = f; Cam.k = k; if (typeof cut === 'string') { const q = cut; cut = Cam.ck !== q; Cam.ck = q; } else Cam.ck = null; if (cut) Cam.snap = true; };   // a named shot cuts when the name changes, so a slow device never misses the cut
Cam.offset = (x, y) => { if (x === Cam.ox && y === Cam.oy) return; Cam.ox = x; Cam.oy = y; };
Cam.fight = () => {
  const [a, b] = G.f, A = a.vp || a.pos, Z = b.vp || b.pos, dx = Z.x - A.x, dz = Z.z - A.z, d = Math.hypot(dx, dz), al = Math.atan2(dx, dz);
  if (d > .4) { const c1 = al + PI / 2, c2 = al - PI / 2, c = Math.abs(angDiff(c1, Cam.yaw)) < Math.abs(angDiff(c2, Cam.yaw)) ? c1 : c2; const bias = G.mode === '2p' ? 0 : .30; Cam.want = c + Math.sign(angDiff(G.me ? al : al + PI, c)) * bias; }
  Cam.yaw += angDiff(Cam.want === undefined ? 0 : Cam.want, Cam.yaw) * (1 - Math.exp(-3.2 * Cam.dt));
  const hi = Math.max(A.y, Z.y), asp = R.cam.aspect, w = asp < 1.5 ? Math.pow(1.5 / asp, .82) : 1, y = 1.35 + d * .07 + hi * .32;
  let D = clamp(3.5 + d * .66 + Math.abs(A.y - Z.y) * .5 + hi * .25, 4.4, 13) * w; if (asp < .9) D = clamp((d / 2 + 1.05) / (Math.tan(24.4 * PI / 180) * asp), 6.4, 30);
  if (G.f.some(f => f.st === 'airhit' && f.blow && f.hp > 0)) D += 1.5 * w;   // leave room for whoever is flying
  if (asp >= .9) D = Math.max(D, (hi + 1.85) / .52);          // whoever is highest keeps their head clear of the health bars
  _a.set((A.x + Z.x) / 2, 0, (A.z + Z.z) / 2); Cam.shot(_b.set(_a.x + Math.sin(Cam.yaw) * D, y, _a.z + Math.cos(Cam.yaw) * D), _c.set(_a.x, Math.max(1.02 + (A.y + Z.y) * .36, asp < .9 ? 0 : hi + 1.85 - .20 * D), _a.z), 40, false, 8 + 9 * sstep(.2, 1.2, hi));
};
Cam.update = dt => {
  Cam.dt = dt; Cam.was = Cam.face; Cam.face = null; const p = G.phase, t = G.pt, [a, b] = G.f, asp = R.cam.aspect; Cam.offset(0, 0);
  if (G.cine) G.cine.cam(Cam);
  else if (p === 'title') { const q = Math.sin(U.uT.value * .16) * .16, D = asp < 1 ? 7.6 : 3.75; Cam.offset(asp > 1.25 ? .185 : 0, asp < 1 ? -.02 : 0); Cam.shot(_a.set(Math.sin(q) * D, asp < 1 ? .75 : .62, Math.cos(q) * D), _b.set(0, asp < 1 ? 1.35 : 1.20, 0), 42, false, 3); }
  else if (p === 'setup') { const D = asp < 1 ? 6.6 : 5.1; Cam.offset(0, asp < 1 ? .20 : 0); Cam.shot(_a.set(Math.sin(U.uT.value * .2) * .3, 1.35, D), _b.set(0, 1.06, 0), 36, false, 4); }
  else if (p === 'intro' && G.round === 1 && t < 144) {
    const f = t < 72 ? a : b, s = t < 72 ? 1 : -1, k = t % 72; if (k < 36) c2(f, s, k); else c3(f, s, k);
    function c2(f, s, k) { const y = f.vp ? f.vp.y : 0; Cam.shot(_a.set(f.pos.x + s * 1.2, y + 1.78 - k * .001, f.pos.z + .95), _b.set(f.pos.x, y + 1.64, f.pos.z), 28, 'face' + s); } function c3(f, s, k) { const y = f.vp ? f.vp.y : 0; if (s > 0) { Cam.offset(asp > 1.2 ? -.10 : 0, 0); Cam.shot(_a.set(f.pos.x + 1.70 - k * .003, .66, f.pos.z + 2.10), _b.set(f.pos.x + .10, 1.14, f.pos.z), 44, 'body1'); } else { Cam.offset(asp > 1.2 ? .13 : 0, 0); Cam.shot(_a.set(f.pos.x - 1.75 + k * .003, .30, f.pos.z + 1.95), _b.set(f.pos.x, .62 + y * .92, f.pos.z), 40, 'body2', 40); } }
  }
  else if (p === 'post' && G.win) { const f = G.win, q = f.yaw + .5 - Math.min(t, 200) * .003; Cam.offset(asp > 1.2 ? .14 : 0, 0); Cam.shot(_a.set(f.pos.x + Math.sin(q) * 2.7, 1.15, f.pos.z + Math.cos(q) * 2.7), _b.set(f.pos.x, 1.28, f.pos.z), asp < 1 ? 54 : 40, 'post' + G.round, 4); }
  else if (p === 'ko' && t < 60) { const m = G.lose; Cam.yaw += dt * .5; Cam.fight(); Cam.tl.lerp(_a.copy(m.vp || m.pos).setY(m.pos.y + 1), .55); Cam.tf = 30; }
  else if (G.f.length) Cam.fight();
  const k = Cam.snap ? 1 : 1 - Math.exp(-Cam.k * dt); Cam.p.lerp(Cam.tp, k); Cam.l.lerp(Cam.tl, k); Cam.f = lerp(Cam.f, Cam.tf, k); if (Cam.snap) { for (const f of G.f) f.scr = null; Cam.cut = true; } Cam.snap = false;
  Cam.tr = Math.max(0, Cam.tr - dt * 1.9); const s = Cam.tr * Cam.tr * .32 * (Opt.calm ? .3 : 1), T = U.uT.value * 34; const c = R.cam;
  c.position.copy(Cam.p); c.position.x += (vnoise(T) - .5) * s; c.position.y = Math.max(.18, c.position.y + (vnoise(T + 50) - .5) * s); c.position.z += (vnoise(T + 90) - .5) * s; c.up.set(Math.sin((vnoise(T * .7 + 9) - .5) * s * .35), 1, 0); c.lookAt(Cam.l);
  const f = asp < .8 ? Math.min(74, Cam.f * 1.22) : Cam.f; c.fov = G.cine || Opt.calm ? f : f * (1 - BT.k * .008); if (Cam.ox || Cam.oy) c.setViewOffset(1000 * asp, 1000, -Cam.ox * 1000 * asp, Cam.oy * 1000, 1000 * asp, 1000); else if (c.view && c.view.enabled) c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
  U.uNear.value = p === 'title' || p === 'setup' ? 0 : Math.max(0, c.position.distanceTo(_a.copy(Cam.l)) - 1.2);
};
const vn1 = i => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); }, vnoise = t => { const i = Math.floor(t), f = t - i; return lerp(vn1(i), vn1(i + 1), f * f * (3 - 2 * f)); };

/* ---------------- match helpers used by the combat code ---------------- */
G.later = (n, fn) => G.tm.push([n, fn]);
G.shake = x => { Pad.rumble(x); Cam.tr = Math.min(1, Cam.tr + x); };
G.slowmo = (s, n) => { if (G.slow.n > 0 && s > G.slow.s) return; G.slow.s = s; G.slow.n = n; };
G.impact = (p, n, keep, vic) => { R.fx.impC = -1; R.fx.impV = vic === undefined ? -1 : vic; const now = performance.now(), gap = now - (G.impAt || -1e9), soon = gap > 40 && gap < 650; if (!Opt.calm && !soon) G.impAt = now; if (Opt.calm || soon) {     /* one ink frame at a time: no strobing */ R.fx.flash = Math.max(R.fx.flash, .25); return; } if (!keep) { R.fx.impA.set(.02, .02, .03); R.fx.impB.set(1, .98, .94); } G.impN = n; const u = R.toUv(p); R.fx.spdC = [clamp(u.x), clamp(u.y)]; R.fx.radC = [clamp(u.x), clamp(u.y)]; R.fx.spd = 1; R.fx.rad = .10; };
/* Bend the speed of the next n ticks a little so that, `tail` ticks after them, a beat lands.
   With p, the music also jumps by whole beats so that this beat is loop time p. */
G.sync = (n, p, tail = 0) => {
  const x = Snd.lp(); G.lock = null; if (x === null) return; const b = Snd.g.b, w = n * DT, e = tail * DT; let best = 1e9, d = w;
  for (let k = Math.ceil((x + e) / b * 2) / 2, i = 0; i < 40; k += .5, i++) { const q = k * b - x - e; if (q < .05) continue; const c = Math.abs(Math.log(q / w)) + (k % 1 ? .16 : 0); if (c < best) { best = c; d = q; } if (q > w * 2) break; }
  d = clamp(d, w * .65, w * 1.5); G.lock = { n, at: Snd.now() + d }; if (p !== undefined) Snd.cue(p, d + e);
};
/* The drop lands n ticks from now: used where the picture cuts anyway. */
G.toDrop = n => { G.lock = null; if (!Snd.on) return; Snd.cue(0, n * DT); G.lock = { n, at: Snd.now() + n * DT }; };
G.call = (s, f, c = '') => UI.call(s, f, c);
G.callSkill = (f, n) => UI.skill(f, n);
G.poor = f => { if (!f.ai && (G.mode !== 'net' || f.i === G.me)) { UI.poor(f); Snd.play('poor'); } };
G.endCombo = f => { if (f.combo > 1) UI.comboEnd(f); f.combo = 0; f.comboD = 0; f.opp.jw = 0; f.opp.spent = false; };
G.parry = (o, a, at, pj) => { FX.burst(at, WHITE, 2.2, .2); FX.ring(at, GUARD_C, 3, .4, false); FX.light(at, WHITE[1], 4); for (let i = 0; i < 22; i++) FX.p(PT.streak, at, sph(rnd(4, 12), _b), .06, pick(GUARD_C), rnd(.15, .4), { d: 4, g: 5 }); R.wave(at, .045, 2, .4); G.shake(.4); FX.kana('gakin', at, GUARD_C, .85); Snd.play('parry'); G.call('PARRY', o); o.gain(30); o.set('idle', 5); o.inv = 10; if (!pj) { a.set('stag', 4); a.stun = 42; a.vel.copy(a.fwd).multiplyScalar(-4); a.stop = 14; o.stop = 8; G.slowmo(.3, 16); } R.fx.flash = .3; R.fx.flashC.set(1, 1, 1.1); };
G.phantom = (o, a, big) => { if (o.ph0 && G.n - o.ph0 < 24) return; o.ph0 = G.n; G.call(big ? 'REALM ESCAPED' : 'PHANTOM STEP', o); o.gain(big ? 60 : 30); o.inv = Math.max(o.inv, 14); G.slowmo(.22, 34); Snd.play('phantom'); for (let i = 0; i < 4; i++) G.later(i * 2 + 1, () => o.body.ghost(o.cols[2], 1.2)); R.fx.sat = .25; R.fx.ab = 1.4; };
G.ko = (l, w) => {
  if (l.dead || G.phase !== 'fight') return; Net.hold(); l.dead = true; l.hp = 0; G.phase = 'ko'; G.pt = 0; G.win = w; G.lose = l; w.wins += G.mode === 'train' ? 0 : 1; if (G.cine) Cine.end(); Cine.clearRealm(); Proj.clear();
  const p = l.mid(v3()); G.impact(p, 10, false, l.i); const bh = p.clone().sub(R.cam.position).setY(0).normalize().multiplyScalar(1.5).add(p); bh.y += .25; FX.burst(bh, w.cols, 4.4, .5, 1); FX.kana('metsu', p, w.cols, 1.35, { free: 1, life: 1.6, y: .8 }); FX.boom(bh, w.cols, .6); FX.sig(bh, UP, w, 3); FX.sig(bh, UP, w, 3); G.slowmo(.16, 100); G.shake(1); Snd.play('ko'); Snd.duck(18000, .01); Snd.finish(); G.lock = null; UI.big('K.O.', 1500); G.endCombo(w);
};

/* ---------------- match flow ---------------- */
/* who stands on side i: my pick and theirs online, the saved picks otherwise */
G.pk = i => G.mode === 'net' && Net.m ? i === G.me ? Net.m.pick : Net.m.th.f : Opt[i ? 'p2' : 'p1'];
G.load = (a, b) => {
  const alt = a === b ? 1 : 0; const want = [[a, 0], [b, alt]]; want.forEach(([id, al], i) => { const f = G.f[i]; if (f && f.id === id && f.alt === al) return; if (f) f.dispose(); G.f[i] = null; G.f[i] = new Fighter(id, al, i, R.scene); });
  UI.names();
};
G.clear = () => { G.cine = null; G.lock = null; if (Snd.on && !Snd.m) Snd.cue(-4.8, .03); Cine.clearRealm(); Proj.clear(); Beam.clear(); FX.clear(); G.tm.length = 0; G.slow.n = 0; G.impN = 0; Object.assign(R.fx, { imp: 0, inv: 0, cut: 0, cutL: 0, dark: 0, bars: 0, sat: 1, flash: 0, rad: 0, spd: 0 }); U.uTense.value = 0; UI.cut(null); UI.mash(null); UI.hint(null); UI.vic(null); Snd.duck(18000); for (const k in Snd.loops) Snd.loop(k, false); };
G.title = () => {
  Net.close(); if (G.mode === 'net') G.mode = 'cpu'; G.clear(); Arena.stage(0, true); Arena.fix(true); G.phase = 'title'; G.pt = 0; G.load(Opt.p1 === Opt.p2 ? 'kagari' : Opt.p1, Opt.p1 === Opt.p2 ? 'setsuna' : Opt.p2); const [a, b] = G.f; a.ai = b.ai = null; a.reset(-.98, 0, PI / 2 - .55); b.reset(1.0, 0, -PI / 2 + .55);
  for (const f of G.f) { f.play([[0, 'charge'], [9999, 'charge']]); f.avF = .60; f.fc = 'calm'; } Cam.snap = true; UI.screen('title'); Snd.duck(900);
};
G.setup = mode => { G.clear(); Arena.stage(0, true); Arena.fix(true); G.mode = mode; G.phase = 'setup'; G.pt = 0; G.pose(); UI.screen('setup'); UI.setup(); Snd.duck(1400); };
G.pose = () => { G.load(G.pk(0), G.pk(1)); G.f[0].reset(-.6, 0, .36); G.f[1].reset(.6, 0, -.36); for (const f of G.f) { f.ai = null; f.play([[0, 'in1'], [9999, 'in1']]); f.avF = .32; f.fc = f.id === 'kagari' ? 'calm' : 'smirk'; } Cam.snap = true; };
G.start = () => { G.load(G.pk(0), G.pk(1)); G.f[0].wins = G.f[1].wins = 0; G.round = 1; Arena.fix(true); G.f[0].ai = G.mode === 'demo' ? new AI(G.f[0], 3) : null; G.f[1].ai = G.mode === 'cpu' || G.mode === 'demo' ? new AI(G.f[1], G.mode === 'demo' ? 3 : Opt.lv) : null; UI.screen(null); G.newRound(); };
G.newRound = () => {
  G.clear(); Arena.stage(G.mode === 'train' ? 0 : G.round - 1, true); const [a, b] = G.f; const s0 = Net.on ? Net.m.gap : R.cam.aspect < .9 ? 2.1 : 3; a.reset(-s0, 0, PI / 2); b.reset(s0, 0, -PI / 2); for (const f of G.f) { f.avF = undefined; f.fc = undefined; if (f.ai) f.ai = new AI(f, f.ai.lv); } G.time = 99 * 60; G.phase = 'intro'; G.pt = G.mode === 'train' ? 144 : 0; Cam.yaw = 0; Cam.want = 0; Cam.snap = true; G.win = null;
  if (G.round === 1 && G.mode !== 'train') { G.entrance(a, 0, true); G.entrance(b, 72, true); } else for (const f of G.f) f.play([[0, 'st'], [999, 'st']]); UI.hud(true); UI.pips(); G.toDrop(G.mode === 'train' ? 36 : G.round === 1 ? 216 : 108);
};
G.next = () => { if (G.f.some(f => f.wins >= 2)) { G.phase = 'over'; G.pt = 0; UI.result(); } else { G.round++; G.newRound(); } };
/* two beats each: a face, then an arrival. Kagari cuts the sword alight on the beat; Setsuna comes down out of the air. */
G.entrance = (f, t0, start) => {
  const K = f.id === 'kagari'; if (start) { f.play(K ? [[0, 'in1'], [t0 + 27, 'in1'], [t0 + 35, 'sRw', 's'], [t0 + 42, 'sRe', 'i'], [t0 + 54, 'sRe'], [t0 + 71, 'st', 's'], [999, 'st']] : [[0, 'in1'], [t0 + 40, 'in1'], [t0 + 50, 'fall', 's'], [t0 + 55, 'land', 'i'], [t0 + 60, 'land'], [t0 + 71, 'st', 's'], [999, 'st']]); if (!K) { f.pos.y = f.x0.y = 1.15; f.air = true; } return; }
  const k = G.pt - t0; if (k < 0 || k > 71) return;
  if (K) { if (k === 36) { f.wF = 1.15; f.fc = 'fierce'; Snd.play('slashH'); Snd.play('fire'); FX.ring(_a.copy(f.pos).setY(.04).clone(), f.cols, 4.5, .5); FX.puff(f.pos, 10, .7, FX.dustC, 4, .6); for (let i = 0; i < 16; i++) FX.p(PT.ember, f.mid(_a, 1.2), _b.copy(f.fwd).multiplyScalar(rnd(1, 5)).add(sph(2.4, _c)), rnd(.015, .045), pick(f.cols), rnd(.5, 1.1), { g: -1, d: 1.4 }); G.shake(.25); } if (k === 58) f.fc = undefined; }
  else { if (k < 54) { f.pos.y = 1.15 - .12 * E.s(k / 36) - (k > 36 ? 1.03 * E.i((k - 36) / 18) : 0); f.air = true; if (k % 4 === 0) FX.p(PT.glow, _a.set(f.pos.x + rnd(-.5, .5), f.pos.y + rnd(-.1, .4), f.pos.z + rnd(-.5, .5)), _b.set(0, rnd(.4, 1.2), 0), rnd(.02, .05), f.cols[1], .9, { d: 0 }); } if (k === 54) { f.pos.y = 0; f.air = false; Snd.play('land'); Snd.play('gravity'); FX.ring(_a.copy(f.pos).setY(.04).clone(), f.cols, 5.5, .6); FX.crack(f.pos, f.cols, 1.5, 4); FX.puff(f.pos, 9, .34, FX.dustC, 6.5, .12); FX.slabs && FX.slabs(f.pos, .8, 6); G.shake(.35); f.push(-.10, UP); } }
};
G.phaseTick = () => {
  const t = ++G.pt, [a, b] = G.f;
  if (G.phase === 'intro') {
    const s = G.round === 1 ? 144 : 36; if (G.round === 1) { if (t === 4) UI.skill(a, a.ch.title, a.ch.name); if (t === 76) UI.skill(b, b.ch.title, b.ch.name); if (t < 142 && !Net.on && (Inp.any || G.skip)) { G.pt = 143; G.skip = false; Cam.snap = true; G.sync(73, 0); } else if (t < 144) { G.entrance(a, 0); G.entrance(b, 72); } if (G.pt >= 143) for (const f of G.f) if (f.air || f.fc) { f.pos.y = f.x0.y = 0; f.air = false; f.fc = undefined; f.play([[0, 'st'], [999, 'st']]); } }
    if (t === s) { Cam.snap = true; if (G.mode !== 'train') { UI.big(G.round === 3 ? 'Final round' : 'Round ' + G.round, 900); Snd.play('gong'); } } if (t === s + (G.mode === 'train' ? 36 : 72)) { UI.big(G.mode === 'train' ? 'Training' : 'Fight!', 700, 1); Snd.play('drum'); Snd.play('thunder'); for (const f of G.f) { f.set('idle', 6); f.avF = undefined; } G.phase = 'fight'; G.pt = 0; { const q = Pad.dev === 'pad', K = Pad.lb(G.mode === '2p' ? 1 : 0); if (!Opt[q ? 'seenP' : 'seen'] && !G.f[G.me].ai) { Opt[q ? 'seenP' : 'seen'] = true; save(); UI.hint(q ? `${K.l} light, ${K.h} heavy, ${K.g} guard, ${K.d} dash, hold ${K.c} for aura, hold ${K.sk || ''} for skills` : R.touch ? 'Hold Guard to block. Tap it late to parry.' : 'J light, K heavy, L guard, Shift dash, hold Q to charge aura', 6500); } } }
  }
  else if (G.phase === 'fight') {
    if (G.mode === 'train') { for (const f of G.f) { f.gain(f.i ? 0 : 2); if (!f.i) f.gauge = Math.max(f.gauge, f.awk ? f.gauge : 100); } if (G.n - (b.hpHit || 0) > 70) { b.hp = Math.min(1000, b.hp + 12); b.guard = 100; } a.hp = Math.min(1000, a.hp + 5); if (b.hp < 60) b.hp = 60; }
    else if (!G.cine && --G.time <= 0) { Net.hold(); const w = a.hp >= b.hp ? a : b; G.win = w; G.lose = w.opp; w.wins++; UI.big('Time up', 1400); Snd.play('gong'); Snd.finish(); G.lock = null; G.phase = 'ko'; G.pt = 40; }
  }
  else if (G.phase === 'ko') { if (t === 130) { const w = G.win; UI.hud(false); G.phase = 'post'; G.pt = 0; Snd.cue(-4.8, .03); Snd.duck(3000, .02); G.clearShort(); if (!w.dead) { w.set('idle', 6); w.air = false; w.pos.y = 0; w.play(w.id === 'kagari' ? [[0, 'st'], [8, 'sRw', 's'], [15, 'sRe', 'i'], [27, 'sRe'], [46, 'win', 's'], [9999, 'win']] : [[0, 'st'], [10, 'fid', 's'], [30, 'fid'], [48, 'win', 's'], [9999, 'win']]); w.fc = w.id === 'kagari' ? 'calm' : 'smirk'; w.avF = .42; } UI.vic(w); } }
  else if (G.phase === 'post') { if (t > 170 || (t > 40 && !Net.on && (Inp.any || G.skip))) { G.skip = false; G.next(); } }
};
G.clearShort = () => { Proj.clear(); Beam.clear(); Object.assign(R.fx, { dark: 0, bars: 0, sat: 1 }); };

G.tick = () => {
  G.n++; if (G.lock && --G.lock.n <= 0) G.lock = null; { const x = Snd.lp(); G.bob = x === null ? G.n * .07 : x / Snd.g.b * TAU; } if (Net.on) Net.input(); else Inp.sample(); for (const f of G.f) { if (f.ai && G.phase === 'fight' && !(G.cine && G.cine.kind !== 'ult')) f.ai.think(); else if (f.ai) f.ctl.press = {}; }
  G.phaseTick(); const [a, b] = G.f;
  for (let i = G.tm.length - 1; i >= 0; i--) if (--G.tm[i][0] <= 0) { const fn = G.tm[i][1]; G.tm.splice(i, 1); fn(); }
  if (G.cine) { G.cine.step(); if (G.cine && G.cine.kind === 'ult') G.sep(a, b); }
  else { if (G.phase === 'fight') for (const f of G.f) if (f.st === 'cine') { f.set('idle', 8); f.avF = f.fc = undefined; }      // nobody stays scripted without a scene
    a.step(); if (!G.cine) b.step(); if (!G.cine) { G.sep(a, b); Proj.step(); Beam.step(); } }
  if (Net.on) Net.done(); else Inp.done();
};
G.sep = (a, b) => { if (a.st === 'chase' || b.st === 'chase' || a.st === 'down' || b.st === 'down' || (a.st === 'dash' && a.inv) || (b.st === 'dash' && b.inv) || Math.abs(a.pos.y - b.pos.y) > 1.3) return; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || .01, m = .86; if (d < m) { const k = (m - d) / 2 / d; a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k; } };

G.frame = now => {
  requestAnimationFrame(G.frame); Pad.poll(); const raw = Math.min(.25, (now - (G.last || now)) / 1000); G.last = now; if (document.hidden) return; if ((window.devicePixelRatio || 1) !== R.dpr) R.fit(); if (!G.paused) R.adapt(raw); G.update(Math.min(raw, .05)); G.draw(Math.min(raw, .05));
};
G.update = dt => {
  if (Net.on) Net.frame(); if (G.paused || !G.f[1]) return; let ts = 1; if (G.lock) { const q = G.lock.at - Snd.now(); ts = q > .004 ? clamp((G.lock.n * DT - G.acc) / q, .6, 1.7) : 1.7; } if (G.slow.n > 0) { G.slow.n -= dt * 60; ts *= G.slow.s; } if (Net.on) ts *= Net.pace(); G.ts = ts; G.acc += dt * ts; let n = 0; while (G.acc >= DT && n++ < 4) { if (Net.on && !Net.can()) { Net.wait(); G.acc = DT; break; } if (!Net.on) G.tick(); else if (!Net.tick()) { Net.wait(); G.acc = DT; break; } G.acc -= DT; } if (n >= 4) G.acc = Net.on ? Math.min(G.acc, DT) : 0;
};
const BT = { k: 0, s: 0, b: null };
G.draw = dt => {
  if (!G.f[1]) return; const fx = R.fx, p = G.paused ? 0 : dt, al = clamp(G.acc / DT); U.uT.value += p * (.35 + .65 * G.ts); Snd.pulse(BT); { const q = G.paused ? 0 : Opt.calm ? .3 : 1; BT.k *= q; BT.s *= q; } U.uBt.value = BT.k;
  if (!G.paused) { fx.ab = damp(fx.ab, 0, 6, dt); fx.rad = damp(fx.rad, 0, 8, dt); fx.spd = damp(fx.spd, G.f.some(f => f.st === 'chase' || f.st === 'run') ? .35 : 0, 6, dt); fx.flash = damp(fx.flash, 0, G.cine ? 17 : 10, dt) * (Opt.calm ? .6 : 1); if (!G.cine) { fx.dark = damp(fx.dark, 0, 1.6, dt); fx.bars = damp(fx.bars, G.phase === 'post' ? 1 : 0, 5, dt); fx.sat = damp(fx.sat, 1, 3, dt); if (G.impN > 0) { G.impN -= dt * 60; fx.imp = G.impN > 0 ? 1 : 0; fx.inv = 0; } } else if (G.cine.kind !== 'realm') { if (G.impN > 0) { G.impN -= dt * 60; fx.imp = 1; fx.inv = 0; } else fx.imp = 0; } }
  if (Opt.calm) fx.inv = 0; Cam.cut = false; for (const f of G.f) f.draw(al, p); Cam.update(G.paused ? 0 : dt); if (Cam.cut) for (const f of G.f) f.draw(al, 0);   // on a cut, what faces the camera turns to the new one at once
  FX.update(p * Math.max(.3, G.ts)); Arena.update(p); R.shadowStep(G.f); if (p) R.auraStep(G.f, p * Math.max(.45, G.ts)); R.render(p); UI.frame(dt); UI.beat();
};

/* ---------------- input ---------------- */
const Inp = { k: {}, hit: {}, any: false, pad: {}, t: { x: 0, y: 0, hold: {}, press: {} } };
const KM = [
  { l: ['KeyJ'], h: ['KeyK'], j: ['Space'], d: ['ShiftLeft', 'KeyH'], g: ['KeyL'], c: ['KeyQ'], s1: ['KeyU'], s2: ['KeyI'], s3: ['KeyO'], u: ['KeyP'], a: ['KeyE'], U: ['KeyW'], D: ['KeyS'], L: ['KeyA'], R: ['KeyD'] },
  { l: ['Numpad1'], h: ['Numpad2'], j: ['NumpadEnter', 'ControlRight'], d: ['Numpad0', 'ShiftRight'], g: ['Numpad3'], c: ['Numpad7'], s1: ['Numpad4'], s2: ['Numpad5'], s3: ['Numpad6'], u: ['Numpad9'], a: ['Numpad8'], U: ['ArrowUp'], D: ['ArrowDown'], L: ['ArrowLeft'], R: ['ArrowRight'] }
];
const TLBL = { l: 'Light', h: 'Heavy', j: 'Jump', d: 'Dash', g: 'Guard', c: 'Aura', s1: '1', s2: '2', s3: '3', u: 'Ult', a: 'Awaken' };
const KEYLBL = [{ l: 'J', h: 'K', j: 'Space', d: 'Shift', g: 'L', c: 'Q', s1: 'U', s2: 'I', s3: 'O', u: 'P', a: 'E' }, { l: '1', h: '2', j: 'Enter', d: '0', g: '3', c: '7', s1: '4', s2: '5', s3: '6', u: '9', a: '8' }];
addEventListener('keydown', e => {
  if (/^text$/.test(e.target.type || '') && e.code !== 'Escape') { if (e.code === 'Enter') e.target.blur(); return; }
  const play = !UI.cur; if (play && /^(Space|Arrow|Numpad|Key[A-Z]$|Shift|Tab)/.test(e.code) && !e.ctrlKey && !e.metaKey) e.preventDefault(); if (e.repeat) return; Snd.init(); Inp.k[e.code] = true; Inp.hit[e.code] = true; Inp.any = true;
  if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) FS.toggle();
  if (e.code === 'Escape' && performance.now() - FS.at > 400) { if (Pad.cap) { Pad.cap = null; Pad.draw(); } else if (UI.cur === 'pad') Pad.leave(); else if (UI.cur === 'pause') G.pause(false); else if (UI.cur === 'help') UI.back(); else if (UI.cur === 'setup' || UI.cur === 'online') G.title(); else if (play) G.pause(true); }
  if (!play && /^Arrow(Up|Down|Left|Right)$/.test(e.code) && !/range/.test(e.target.type || '')) { const b = $$('.screen.on button').filter(x => !x.disabled && x.offsetParent), i = b.indexOf(document.activeElement); if (b.length) { e.preventDefault(); b[(i + (/Down|Right/.test(e.code) ? 1 : -1) + b.length) % b.length].focus(); Snd.play('ui'); } }
});
addEventListener('keyup', e => { Inp.k[e.code] = false; }); addEventListener('blur', () => { Inp.k = {}; Inp.t.hold = {}; Inp.t.x = Inp.t.y = 0; if (!UI.cur && G.phase === 'fight' && G.mode !== 'demo' && G.mode !== 'net' && performance.now() - FS.at > 800) G.pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!UI.cur && G.phase === 'fight' && G.mode !== 'net') G.pause(true); if (Snd.c) Snd.c.suspend(); } else if (Snd.c) Snd.c.resume(); });
Inp.sample = () => {
  G.f.forEach((f, i) => { if (f.ai) return; if ((i === 1 && G.mode !== '2p') || G.mode === 'net') { f.ctl.x = f.ctl.z = 0; f.ctl.press = {}; f.ctl.hold = {}; } else Inp.read(i, G.mode !== '2p', f.ctl); });
};
/* what the person at control set i is doing right now, as a direction in the arena and a set of buttons */
Inp.read = (i, solo, c) => {
    const w = Pad.who(i, solo), m = KM[w.k], on = a => a.some(k => Inp.k[k]), hit = a => a.some(k => Inp.hit[k]); let x = 0, y = 0; c.press = {}; for (const b of BTN) { c.hold[b] = !!m && on(m[b]); if (m && hit(m[b])) c.press[b] = true; }
    for (const n of m ? w.both ? KM : [m] : []) { x += (on(n.R) ? 1 : 0) - (on(n.L) ? 1 : 0); y += (on(n.U) ? 1 : 0) - (on(n.D) ? 1 : 0); }
    for (const s of w.pads) { x += s.x; y += s.y; Pad.feed(s, c); }
    if (i === 0) { const t = Inp.t; x += t.x; y += t.y; for (const b in t.hold) if (t.hold[b]) c.hold[b] = true; for (const b in t.press) c.press[b] = true; t.press = {}; }
    for (const b of ['g', 'c']) if (c.press[b]) c.hold[b] = true;      // a tap shorter than a frame still counts
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const s = Math.sin(Cam.yaw), q = Math.cos(Cam.yaw); c.x = q * x - s * y; c.z = -s * x - q * y;
};
Inp.done = () => { Inp.hit = {}; Inp.any = false; for (const f of G.f) if (!f.ai) f.ctl.press = {}; };
G.pause = on => {
  if (on && !['fight', 'intro', 'ko', 'post'].includes(G.phase)) return; txt($('#pause h2'), Net.on ? 'Menu' : 'Paused'); txt($('#quit'), Net.on ? 'Leave match' : 'Quit to title'); if (Net.on) { UI.screen(on ? 'pause' : null); if (on) UI.moves(); return; }      // online, the menu opens over a fight that keeps going
  if (on && !G.paused) G.held = [Snd.lp(), G.lock && G.lock.at - Snd.now()]; if (!on && G.paused && G.held && Snd.on) { if (G.held[0] !== null) Snd.cue(G.held[0], .03); if (G.lock) G.lock.at = Snd.now() + G.held[1] + .03; } G.paused = on; for (const k in Snd.loops) if (on) Snd.loop(k, false); Snd.duck(on ? 500 : 18000); UI.screen(on ? 'pause' : null); if (on) UI.moves(); };

/* ---------------- full screen ---------------- */
const FS = { at: -1e9, by: false };
FS.can = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); FS.on = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
FS.toggle = async () => {
  if (!FS.can()) return; FS.at = performance.now(); FS.by = true;
  try { const d = document, e = d.documentElement; if (FS.on()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d); else await (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' }); }
  catch (e) { FS.by = false; $('#fs').classList.add('no'); $('#fs span').textContent = 'Not available here'; setTimeout(FS.label, 1800); }
};
FS.label = () => { const on = FS.on(), t = on ? 'Exit full screen' : 'Full screen'; $('#fs').classList.remove('no'); $('#fs span').textContent = t; $('#fz').setAttribute('aria-label', t); $$('[data-fs] path').forEach(p => p.setAttribute('d', on ? 'M7 2v5H2M18 7h-5V2M13 18v-5h5M2 13h5v5' : 'M2 7V2h5M13 2h5v5M18 13v5h-5M7 18H2v-5')); };
/* Esc belongs to the browser in full screen, so leaving that way also pauses the fight */
FS.changed = () => { FS.label(); FS.at = performance.now(); if (!FS.on() && !FS.by && !UI.cur && G.mode !== 'net') G.pause(true); FS.by = false; };
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, FS.changed);

/* ---------------- interface ---------------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const UI = { cur: 'title', prev: null, th: {} };
UI.screen = n => { if (n === 'pause') UI.pic(); Pad.scr = performance.now(); UI.prev = UI.cur; UI.cur = n; document.body.classList.toggle('menu-on', !!n); $$('.screen').forEach(s => s.classList.toggle('on', s.id === n)); $('#hud').classList.toggle('on', !n || n === 'pause'); $('#touch').classList.toggle('on', !n && R.touch && G.mode !== 'demo'); if (n) { const q = Pad.dev === 'pad', b = $('#' + n + ' [data-first]' + (q ? ':not([type=text])' : '')) || (q ? Pad.items()[0] : null); if (b && (q || !R.touch)) b.focus({ preventScroll: true }); } };
UI.back = () => { UI.screen(UI.prev === 'help' ? 'title' : UI.prev || 'title'); };
UI.hud = on => $('#hud').classList.toggle('dim', !on);
UI.names = () => { G.f.forEach((f, i) => { if (!f) return; const c = f.pal.ui; document.documentElement.style.setProperty('--c' + (i + 1), c); $('#n' + i).textContent = f.ch.name; if (G.mode === 'net' && Net.m) { const e = document.createElement('small'); e.textContent = i === G.me ? 'You' : Net.m.nick; $('#n' + i).append(e); } const u = UI.thumb(f); if (u) $('#pt' + i).src = u; $('#sk' + i).innerHTML = ['s1', 's2', 's3', 'u', 'a'].map((k, j) => `<li data-k="${k}"><kbd>${esc(R.touch && Pad.dev !== 'pad' ? '' : Pad.lb(i)[k])}</kbd><span>${esc(k === 'a' ? 'Awaken' : j === 3 ? f.ch.skills[3][0] : f.ch.skills[j][0])}</span></li>`).join(''); }); };
/* portrait: render the head on its own to a small buffer */
UI.thumb = f => {
  const key = f.id + f.alt; if (UI.th[key]) return UI.th[key]; const S = 288, rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }), cam = new THREE.PerspectiveCamera(21, 1, .1, 9); f.reset(0, 0, 0); f.post(); f.draw(1, 0); f.auraVis = 0; const h = f.rig.p[B.head];
  cam.position.set(h.x + (f.i ? .42 : -.42), h.y + .10, h.z + 1.35); cam.lookAt(h.x, h.y + .07, h.z); const vis = R.scene.children.map(c => c.visible); R.scene.children.forEach(c => { c.visible = c === f.body.g; }); const ap = f.body.fu.uPow.value; f.body.fu.uPow.value = .25; R.shadowStep([f.i ? null : f, f.i ? f : null]); R.r.setRenderTarget(rt); R.r.setClearColor(0, 0); R.r.clear(); const rs = U.uRes.value.clone(); U.uRes.value.set(S * 2, S * 2); R.r.render(R.scene, cam); U.uRes.value.copy(rs);
  const px = new Uint8Array(S * S * 4); R.r.readRenderTargetPixels(rt, 0, 0, S, S, px); R.scene.children.forEach((c, i) => { c.visible = vis[i]; }); f.body.fu.uPow.value = ap; rt.dispose(); const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), im = g.createImageData(S, S); for (let y = 0; y < S; y++) im.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); g.putImageData(im, 0, 0); return UI.th[key] = cv.toDataURL('image/png');
};
UI.pips = () => G.f.forEach((f, i) => { $('#pp' + i).innerHTML = [0, 1].map(k => `<i class="${f.wins > k ? 'w' : ''}"></i>`).join(''); });
const txt = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } }, sty = (el, k, v) => { const q = '_' + k; if (el[q] !== v) { el[q] = v; el.style.setProperty(k, v); } }, cls = (el, c, on) => { const q = '$' + c; if (el[q] !== on) { el[q] = on; el.classList.toggle(c, on); } };
UI.frame = dt => {
  if (UI.cur && UI.cur !== 'pause') return; const E_ = UI.el = UI.el || { hp: [0, 1].map(i => $('#hp' + i)), hv: [0, 1].map(i => $('#hv' + i)), gd: [0, 1].map(i => $('#gd' + i)), au: [0, 1].map(i => $('#au' + i)), gg: [0, 1].map(i => $('#gg' + i)), cb: [0, 1].map(i => $('#cb' + i)), sd: [0, 1].map(i => $('#side' + i)), tm: $('#time') };
  cls($('#hud'), 'cine', !!G.cine); cls($('#hud'), 'film', !!G.cine && G.cine.kind !== 'struggle' || (G.phase === 'intro' && G.round === 1 && G.mode !== 'train' && G.pt < 144) || G.phase === 'post' || (G.phase === 'ko' && G.pt < 80)); cls($('#hud'), 'solo', G.mode !== '2p'); cls($('#hud'), 'me1', G.me === 1); G.f.forEach((f, i) => {
    sty(E_.hp[i], '--v', (f.hp / 1000).toFixed(3)); if (!f.hurt() || f.hpV < f.hp) f.hpV = damp(f.hpV, f.hp, 5, dt); sty(E_.hv[i], '--v', (f.hpV / 1000).toFixed(3)); sty(E_.gd[i], '--v', (f.guard / 100).toFixed(2)); cls(E_.gd[i], 'low', f.guard < 35);
    sty(E_.au[i], '--a', (f.aura / 100).toFixed(2)); cls(E_.au[i], 'full', f.aura >= 300); sty(E_.gg[i], '--v', (f.gauge / 100).toFixed(2)); cls(E_.gg[i], 'full', f.gauge >= 100 && !f.awk); cls(E_.sd[i], 'awk', f.awk > 0); cls(E_.sd[i], 'crit', f.hp < 250);
    for (const li of (f.lis && f.lis[0] && f.lis[0].isConnected ? f.lis : f.lis = [...$('#sk' + i).children])) { const k = li.dataset.k; cls(li, 'ok', k === 'u' ? f.aura >= 300 : k === 'a' ? f.gauge >= 100 && !f.awk : f.aura >= f.mv[k].cost); }
    if (f.combo > 1) { const el = E_.cb[i]; if (el._n !== f.combo) { el._n = f.combo; el.classList.remove('out', 'pop'); void el.offsetWidth; el.classList.add('on', 'pop'); el.firstElementChild.textContent = f.combo; } txt(el.lastElementChild, Math.round(f.comboD) + ' damage'); }
  });
  txt(E_.tm, G.mode === 'train' ? '∞' : String(Math.max(0, Math.ceil(G.time / 60)))); if (R.touch) for (const b of UI.tb || (UI.tb = $$('#touch [data-b]'))) { const k = b.dataset.b, f = G.f[G.me]; if (/s\d|u|a/.test(k) && k.length < 3) cls(b, 'ok', k === 'u' ? f.aura >= 300 : k === 'a' ? f.gauge >= 100 && !f.awk : f.aura >= f.mv[k].cost); }
};
/* the clock, and the title on the menu, bump with the kick */
UI.beat = () => { const e = UI.cur === 'title' ? UI.h1 || (UI.h1 = $('#title h1')) : UI.cur ? null : UI.el && UI.el.tm; if (e) { const v = (1 + BT.k * (e === UI.h1 ? .022 : .10)).toFixed(3); if (e._bt !== v) { e._bt = v; e.style.transform = `scale(${v})`; } } };
UI.comboEnd = f => { const el = $('#cb' + f.i); el.classList.add('out'); el.classList.remove('on'); el._n = 0; };
UI.call = (s, f, c) => { const w = $('#cl' + f.i), d = document.createElement('div'); d.className = 'call ' + c; d.textContent = s; w.prepend(d); while (w.children.length > 3) w.lastChild.remove(); setTimeout(() => d.remove(), 1100); };
UI.skill = (f, n, pre) => { const w = $('#sn' + f.i); w.innerHTML = `<b lang="ja">${esc(f.ch.kanji)}</b><span>${pre ? `<i>${esc(pre)}</i>` : ''}${esc(n)}</span>`; w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); };
UI.poor = f => { const e = $('#au' + f.i); e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); };
UI.big = (s, ms, hot) => { const e = $('#big'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'go' + (hot ? ' hot' : ''); clearTimeout(UI.bt); UI.bt = setTimeout(() => { e.className = ''; }, ms); };
UI.vic = f => { const e = $('#vic'); if (!f) { e.className = ''; return; } e.style.setProperty('--c', f.pal.ui); e.innerHTML = `<b lang="ja">${esc(f.ch.kanji || f.ch.ult[0][0])}</b><h3>${esc(f.ch.name)}</h3><p>wins</p>`; void e.offsetWidth; e.className = 'go'; };
UI.cut = (f, k, n) => { const e = $('#cut'); if (!f) { e.className = ''; return; } e.style.setProperty('--c', f.pal.ui); e.innerHTML = `<div class="band"><b lang="ja">${esc(k)}</b></div><p>${esc(n)}</p>`; e.className = ''; void e.offsetWidth; e.className = 'go' + (f.i ? ' r' : ''); };
UI.hint = (s, ms = 1600) => { const e = $('#hint'); clearTimeout(UI.ht); if (!s) { e.className = ''; return; } e.textContent = s; e.className = 'go'; UI.ht = setTimeout(() => { e.className = ''; }, ms); };
/* picture quality, on the pause screen */
UI.pic = () => { if (!/^(sharp|fast)$/.test(Opt.pic)) Opt.pic = 'auto'; for (const b of $$('[data-pic]')) b.setAttribute('aria-pressed', b.dataset.pic === Opt.pic); txt($('#pinf'), `Drawing ${R.w} × ${R.h}. Your window is ${Math.round(R.cw * R.dpr)} × ${Math.round(R.ch * R.dpr)}.` + (R.soft ? ' No graphics card in use.' : '')); };
document.addEventListener('click', e => { const b = e.target.closest('[data-pic]'); if (!b) return; Opt.pic = b.dataset.pic; save(); R.fit(); UI.pic(); if (G.paused) G.draw(0); });
UI.mash = s => { const e = $('#mash'); e.classList.toggle('go', !!s); if (s) { $('#mash b').textContent = s; $('#mash span').textContent = G.mode === '2p' ? 'Hammer any attack!' : Pad.dev === 'pad' ? `Hammer ${Pad.lb(0).l} and ${Pad.lb(0).h}!` : R.touch ? 'Hammer the attack buttons!' : 'Hammer J and K!'; } };
UI.mashBar = b => $('#mash i').style.setProperty('--b', ((b + 1) / 2).toFixed(3));
UI.result = () => { const w = G.win, two = G.mode === '2p', you = w.i === G.me, net = G.mode === 'net'; $('#rm').textContent = 'Rematch'; $('#rm').disabled = false; txt($('#omsg'), ''); $('#over h2').textContent = two ? w.ch.name + ' wins' : G.mode === 'demo' ? w.ch.name + ' wins' : you ? 'You win' : 'You lose'; $('#over p').textContent = `${w.ch.name} takes it ${w.wins} to ${w.opp.wins}` + (net ? you ? ` against ${Net.m.nick}` : `, played by ${Net.m.nick}` : '') + (G.mode === 'cpu' ? ` on ${LVN[Opt.lv]}.` + (you ? Opt.lv < 3 ? ' Try the next level up.' : ' Nothing left above you.' : ' Parry late, punish early.') : '.'); $('#over b').textContent = w.ch.kanji; $('#over').style.setProperty('--c', w.pal.ui); UI.screen('over'); };
UI.setup = () => {
  const two = G.mode === '2p', net = G.mode === 'net' && Net.m, side = i => { const id = G.pk(i), c = CHARS[id], far = net && i !== G.me; return `<header><b lang="ja">${c.kanji}</b><div><small>${net ? far ? esc(Net.m.nick) : 'You' : i ? (two ? 'Player 2' : G.mode === 'train' ? 'Dummy' : 'Opponent') : two ? 'Player 1' : 'You'}</small><h3>${c.name}</h3><p>${c.title}</p></div></header><div class="pick" role="group" aria-label="Fighter">${Object.keys(CHARS).map(k => `<button type="button" id="pk${i}${k}" data-pick="${i}:${k}"${far || (net && net.ready === net.no) ? ' disabled' : ''} aria-pressed="${k === id}"><img alt="" src="${UI.th[k + '0'] || ''}"><span>${CHARS[k].name}</span></button>`).join('')}</div><p class="say">${c.style}</p><ul>${c.skills.map((s, j) => `<li><kbd>${R.touch && Pad.dev !== 'pad' ? j + 1 : esc(Pad.lb(i)[['s1', 's2', 's3', 'u'][j]])}</kbd><div><b>${s[0]}</b> ${s[1]}</div></li>`).join('')}</ul>`; };
  $('#sideA').innerHTML = side(0); $('#sideB').innerHTML = side(1); $('#lv').hidden = G.mode !== 'cpu'; $('#lv').innerHTML = '<span id="lvl">CPU</span>' + LVN.map((n, i) => `<button type="button" id="lv${i}" data-lv="${i}" aria-pressed="${i === Opt.lv}">${n}</button>`).join(''); $('#go').textContent = G.mode === 'train' ? 'Train' : 'Fight'; $('#go').disabled = false; if (net) Net.ui(); else txt($('#nmsg'), ''); Pad.sides();
};
UI.moves = () => { const f = G.f[G.me], k = Pad.lb(G.me), K = s => `<kbd>${esc(s)}</kbd>`; $('#mvl').innerHTML = `<h3>${f.ch.name}</h3>` + [['Five-hit string', [k.l, k.l, k.l, k.l, k.l]], ['Launch and chase', [k.l, k.l, k.h, k.j, k.l, k.l, k.h]], ['Flashpoint', [k.l, 'beat', k.h]], ['Knock away, chase', [k.l, k.l, k.l, k.l, k.l, k.d]], [f.ch.skills[0][0], [k.s1]], [f.ch.skills[1][0], [k.s2]], [f.ch.skills[2][0], [k.s3]], [f.ch.skills[3][0], [k.u]]].map(([n, a]) => `<div><span>${n}</span><span>${a.map(x => x === 'beat' ? '<em>beat</em>' : K(x)).join('')}</span></div>`).join(''); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; Snd.init(); const d = b.dataset; if (d.go) Snd.play('ok'); else if (!d.b) Snd.play('ui');
  if (d.mode) G.setup(d.mode); else if (d.demo) { G.mode = 'demo'; G.clear(); G.start(); } else if (d.help) UI.screen('help'); else if (d.back) UI.back(); else if (d.title) { G.paused = false; G.title(); } else if (d.go) { if (Net.m) Net.ready(); else G.start(); } else if (d.again) { G.paused = false; if (Net.m) Net.ready(); else G.start(); } else if (d.resume) G.pause(false); else if (d.setup) { G.paused = false; if (Net.m) { Net.pickScreen(); Net.send(); } else G.setup(G.mode === 'demo' ? 'cpu' : G.mode); } else if (d.pause) G.pause(true); else if (d.fs) { FS.toggle(); b.blur(); }
  else if (d.pick && Net.m) { const k = d.pick.split(':')[1]; Net.choose(k); const n = $('#' + b.id); if (n) n.focus({ preventScroll: true }); } else if (d.pick) { const [i, k] = d.pick.split(':'); Opt[+i ? 'p2' : 'p1'] = k; save(); G.pose(); UI.setup(); const n = $('#' + b.id); if (n) n.focus({ preventScroll: true }); } else if (d.lv) { Opt.lv = +d.lv; save(); UI.setup(); const n = $('#lv' + d.lv); if (n) n.focus({ preventScroll: true }); }
});
/* touch: a stick on the left, buttons on the right */
UI.touch = () => {
  if (R.touch) { $('#keys').innerHTML = [['Stick', 'Move'], ['Light', 'Light attack, up to five in a row'], ['Heavy', 'Heavy, or launch after a light'], ['Guard', 'Hold to block, tap late to parry'], ['Dash', 'Dash, hold to run'], ['Jump', 'Jump, or chase after a launch'], ['Aura', 'Hold to charge aura'], ['1 2 3', 'Skills'], ['Ult', 'Realm, at three full bars'], ['Awaken', 'At full gold gauge']].map(([a, b]) => `<kbd>${a}</kbd><i></i><span>${b}</span>`).join(''); $('#keys').nextElementSibling.textContent = 'Playing sideways gives you more room.'; }
  const st = $('#stick'), kn = $('#stick i'); let id = null, ox = 0, oy = 0; const mv = e => { let x = e.clientX - ox, y = e.clientY - oy; const l = Math.hypot(x, y), m = 46; if (l > m) { x *= m / l; y *= m / l; } kn.style.transform = `translate(${x}px,${y}px)`; Inp.t.x = Math.abs(x) > 9 ? x / m : 0; Inp.t.y = Math.abs(y) > 9 ? -y / m : 0; };
  st.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { st.setPointerCapture(id); } catch (_) { /* synthetic pointer */ } const r = st.getBoundingClientRect(); ox = r.left + r.width / 2; oy = r.top + r.height / 2; Inp.any = true; Snd.init(); mv(e); e.preventDefault(); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
  const up = e => { if (e.pointerId === id) { id = null; Inp.t.x = Inp.t.y = 0; kn.style.transform = ''; } }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  $$('#touch [data-b]').forEach(b => { const k = b.dataset.b, off = () => { Inp.t.hold[k] = false; b.classList.remove('dn'); }; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointer */ } Inp.t.hold[k] = true; Inp.t.press[k] = true; Inp.any = true; b.classList.add('dn'); Snd.init(); }); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', e => e.preventDefault()); });
  $('#view').addEventListener('pointerdown', () => { G.skip = G.phase === 'intro' || G.phase === 'post'; Snd.init(); });
};

/* ---------------- boot ---------------- */
G.boot = async state => {
  const say = s => { $('#load span').textContent = s; };
  try { await Promise.race([Promise.all([document.fonts.load('40px "Reggae One"', '修羅刹那斬撃轟滅閃ドンゴガキォ'), document.fonts.load('600 20px "Barlow Condensed"')]), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* fall back to system faces */ }
  try { R.init($('#view')); } catch (e) { say('This game needs WebGL 2. Turn on hardware acceleration, or try another browser.'); return; }
  const nap = () => new Promise(r => setTimeout(r, 16)); say('Raising the shrine'); await nap(); Arena.init(R.scene); FX.init(R.scene); say('Waking the fighters'); await nap(); G.load('kagari', 'setsuna');
  $('#soft').hidden = !R.soft; UI.touch(); Pad.help(); $('#rum').addEventListener('change', e => { Opt.rum = e.target.checked; save(); if (Opt.rum) Pad.rumble(.8); }); if (Pad.list().length) Pad.start(); for (const [id, k] of [['vs', 'sfx'], ['vm', 'mus']]) { const e = $('#' + id); e.value = Opt[k]; e.addEventListener('input', () => { Opt[k] = +e.value; Snd.setVol(Opt.sfx, Opt.mus); save(); }); } Snd.vol = Opt.sfx; Snd.mus = Opt.mus; const cb = $('#calm'); cb.checked = Opt.calm; cb.addEventListener('change', () => { Opt.calm = cb.checked; save(); });
  Snd.prep(); document.documentElement.classList.toggle('canfs', FS.can()); say('Lighting the auras'); await nap(); G.title(); G.warm(); const nk = $('#nick'); nk.value = typeof Opt.nick === 'string' ? Opt.nick : ''; nk.addEventListener('input', () => { Opt.nick = nk.value; save(); Net.send(); }); if (state && state.scr === 'setup') G.setup(state.mode); else if (state && state.scr === 'online') Net.start(); else Net.init(); $('#load').classList.add('off'); window.ready = 1; if (!G.manual) requestAnimationFrame(G.frame);
  const h = window.claude && window.claude.hot; if (h && h.snapshot) h.snapshot(() => ({ scr: Net.open ? 'online' : G.phase === 'title' ? 'title' : 'setup', mode: G.mode === 'demo' ? 'cpu' : G.mode }));
};
/* draw every effect once off to the side so the first real hit does not stutter */
G.warm = () => { const p = v3(0, 1, 0), f = G.f[0], c = f.cols; G.mute = true; FX.hit(p, UP, c, 2); FX.boom(p, c, .4); FX.arc(f, {}); FX.pillar(p, c, .2, .5, .1); FX.bolt(p, v3(0, 2, 0), c); FX.line(p, UP, c); FX.fist(f); FX.blade(p, v3(1, 1, 0)); FX.block(p, f, UP); FX.serpent(f, 1, 0, .1); FX.add(mesh(FX.gPl, FX.mat('hole', c)), .05); FX.add(mesh(FX.gCy, FX.mat('beam', c, { w: { value: 1 }, len: { value: 5 } })), .05); f.body.ghost(c[0]); f.trail.push(p, UP); f.trail.push(UP, p); f.trail.push(p, UP); Arena.realm('A'); Arena.hitWall(p, c[0]); FX.kana('gg', p, c, .2, { free: 1 }); FX.slabs(p, 1, 3); for (const x of G.f) { x.draw(1, .016); for (const o of [x.form, ...x.wfx]) o.visible = true; } Cam.update(.016); FX.update(.001); R.auraStep(G.f, .016); R.render(.016); Arena.realm('B'); R.render(.016); Arena.realm(null); f.trail.a.length = 0; for (const x of G.f) for (const q of x.body.ghosts) q.me.visible = false; Arena.wall.material.uniforms.a.value = 0; Arena.wall.visible = false; for (const m of Arena.rain) m.visible = true; R.render(.016); for (const m of Arena.rain) m.visible = false; FX.clear(); R.waves.length = 0; Cam.tr = 0; G.mute = false; };
{ const h = window.claude && window.claude.hot; if (h && h.ready) h.ready(s => G.boot(s)); else G.boot(h && h.data); }
