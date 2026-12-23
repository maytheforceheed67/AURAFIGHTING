'use strict';
/* Effects are synthesised live. The music is music/track.mp3, arranged into a loop on its own beat grid. */
const Snd = { on: false, vol: .8, mus: .55, mk: 1.2, loops: {} };

Snd.init = () => {
  if (Snd.c) { if (Snd.c.state === 'suspended') Snd.c.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
    const c = Snd.c = new AC(); Snd.out = c.createDynamicsCompressor(); Snd.out.threshold.value = -14; Snd.out.ratio.value = 5; Snd.out.connect(c.destination);
    Snd.fx = c.createGain(); Snd.fx.gain.value = Snd.vol; Snd.fx.connect(Snd.out);
    Snd.mf = c.createBiquadFilter(); Snd.mf.type = 'lowpass'; Snd.mf.frequency.value = 18000; Snd.mg = c.createGain(); Snd.mg.gain.value = Snd.mus * Snd.mk; Snd.mf.connect(Snd.mg); Snd.mg.connect(Snd.out);
    const n = c.sampleRate * 2, b = Snd.nb = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 1.7, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
    Snd.rv = c.createConvolver(); Snd.rv.buffer = ir; const rg = c.createGain(); rg.gain.value = .32; Snd.rv.connect(rg); rg.connect(Snd.fx);
    Snd.sh = c.createWaveShaper(); const cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) cv[i] = Math.tanh((i / 512 - 1) * 4); Snd.sh.curve = cv; const sg = c.createGain(); sg.gain.value = .6; Snd.sh.connect(sg); sg.connect(Snd.fx);
    Snd.on = true; Snd.cue(-4.8, .05); Snd.prep();
  } catch (e) { Snd.on = false; }
};
Snd.setVol = (v, m) => { Snd.vol = v; Snd.mus = m; if (Snd.on) { Snd.fx.gain.value = v; Snd.mg.gain.value = m * Snd.mk; } };
Snd.duck = (f, t = .15) => { if (Snd.on) Snd.mf.frequency.setTargetAtTime(f, Snd.c.currentTime, t); };

const tone = (f0, f1, dur, vol, o = {}) => {
  const c = Snd.c, t = c.currentTime + (o.at || 0), s = c.createOscillator(), g = c.createGain(); s.type = o.type || 'sine';
  s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * (o.fk || 1));
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + (o.a || .003)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(g); g.connect(o.dist ? Snd.sh : Snd.fx); if (o.rv) g.connect(Snd.rv); s.start(t); s.stop(t + dur + .02);
};
const hiss = (f0, f1, dur, vol, o = {}) => {
  const c = Snd.c, t = c.currentTime + (o.at || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = Snd.nb; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + (o.a || .003)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(o.dist ? Snd.sh : Snd.fx); if (o.rv) g.connect(Snd.rv); s.start(t, rnd(1.5)); s.stop(t + dur + .02);
};
const ring_ = (fs, dur, vol, o = {}) => fs.forEach((f, i) => tone(f, f * .995, dur * (1 - i * .1), vol / (1 + i * .5), Object.assign({ type: 'triangle', rv: 1 }, o)));

const SFX = {
  slash: () => { hiss(1500 + rnd(500), 5200, .13, .42, { q: 1.6, a: .02 }); hiss(6000, 2500, .1, .16, { q: 3, at: .02 }); },
  slashH: () => { hiss(700, 5200, .24, .6, { q: 1.1, a: .05 }); hiss(7800, 2000, .18, .25, { q: 3, at: .05 }); tone(240, 90, .2, .25); },
  whoosh: () => hiss(500 + rnd(200), 1900, .12, .5, { q: 1.2, a: .02 }),
  whooshH: () => { hiss(300, 1800, .25, .75, { q: .9, a: .06 }); tone(180, 70, .2, .3); },
  hit: k => { const v = .45 + Math.min(1, k || .7) * .3; tone(210 + rnd(40), 55, .13, v * 1.1); hiss(1700 + rnd(500), 500, .09, v, { q: .7 }); hiss(4200, 1500, .05, v * .5, { q: 1 }); },
  hitH: () => { tone(170, 34, .34, 1.1); tone(95, 30, .4, .6, { type: 'triangle' }); hiss(1500, 220, .24, .9, { q: .6, rv: 1 }); hiss(5200, 1000, .09, .5); },
  cut: k => { tone(260, 80, .1, .5); hiss(3500, 900, .11, .55, { q: .9 }); hiss(7600, 5200, .13, .32, { q: 5 }); },
  cutH: () => { hiss(9000, 2000, .4, .6, { q: 3, rv: 1 }); SFX.hitH(); },
  fireHit: () => { SFX.hitH(); hiss(500, 120, .7, .7, { type: 'lowpass', rv: 1 }); },
  zap: () => { hiss(3200 + rnd(1200), 900, .09, .4, { q: 4 }); tone(880 + rnd(300), 130, .08, .18, { type: 'sawtooth' }); tone(150, 60, .08, .35); },
  block: () => { ring_([1250, 1870, 2630], .14, .22); hiss(2600, 1200, .07, .35, { q: 1.5 }); tone(170, 90, .1, .4); },
  parry: () => { ring_([1960, 2940, 4410, 5230], .75, .3); hiss(8000, 3000, .2, .3, { q: 2, rv: 1 }); tone(120, 50, .3, .5); },
  crush: () => { hiss(5200, 700, .5, .7, { q: .8, rv: 1 }); ring_([830, 1245, 1770], .5, .22); tone(130, 34, .5, .8); },
  clash: () => { ring_([1480, 2217, 3320], .6, .26); SFX.hitH(); },
  dash: () => hiss(900, 3600, .16, .42, { q: .9, a: .02 }), jump: () => hiss(500, 1300, .1, .25, { q: 1 }), land: () => { tone(110, 50, .1, .4); hiss(600, 200, .08, .25); }, step: () => hiss(420, 200, .05, .16), fall: () => { tone(90, 40, .18, .7); hiss(500, 140, .16, .4); },
  slam: () => { tone(110, 26, .6, 1.2); hiss(700, 70, .7, .9, { type: 'lowpass', rv: 1 }); hiss(2600, 300, .2, .4); },
  wall: () => { SFX.slam(); ring_([420, 634, 951], .5, .18); }, boom: () => { tone(90, 22, 1.1, 1.3); hiss(1200, 50, 1.3, 1.1, { type: 'lowpass', rv: 1 }); hiss(4200, 400, .3, .4); },
  vanish: () => { hiss(6000, 700, .13, .45, { q: 2.5 }); tone(1500, 180, .11, .2, { type: 'triangle' }); }, phantom: () => { tone(300, 1500, .5, .22, { rv: 1 }); hiss(600, 6000, .5, .3, { q: 3, a: .2, rv: 1 }); tone(70, 40, .6, .5); },
  skill: () => { tone(130, 390, .22, .3, { type: 'sawtooth' }); hiss(700, 3200, .26, .35, { q: 1 }); }, charge1: () => { tone(110, 700, .28, .2, { type: 'sawtooth', rv: 1 }); hiss(500, 4200, .28, .3, { q: 2, a: .15 }); }, charge2: () => { tone(70, 620, .55, .26, { type: 'sawtooth', rv: 1 }); hiss(300, 5200, .55, .4, { q: 2, a: .4 }); },
  fire: () => { hiss(260, 1500, .5, .7, { q: .5, a: .06, rv: 1 }); tone(80, 45, .4, .5); }, gravity: () => { tone(220, 38, 1.1, .6, { rv: 1 }); tone(224, 41, 1.1, .4, { type: 'triangle' }); hiss(1800, 90, .9, .4, { q: 2 }); }, implode: () => { hiss(200, 7000, .2, .5, { q: 1.5, a: .16 }); tone(60, 480, .18, .4); G.later(10, () => Snd.play('boom')); },
  beam: () => { tone(620, 58, .6, .5, { type: 'sawtooth', dist: 1 }); SFX.boom(); }, iai: () => { hiss(9500, 1500, .3, .7, { q: 2, rv: 1 }); ring_([3100, 4650], .4, .14); tone(200, 50, .16, .5); }, sheath: () => { ring_([2350, 3525], .22, .3); hiss(3800, 2600, .05, .4, { q: 3 }); },
  fpCue: () => { ring_([1318, 1976, 2637], .3, .16); }, flash: () => { tone(300, 26, 1, 1.3, { dist: 1 }); hiss(2600, 60, 1.1, 1.1, { type: 'lowpass', rv: 1 }); for (let i = 0; i < 7; i++) hiss(3000 + rnd(4200), 1200, .06, .5, { q: 4, at: .04 + i * .045 + rnd(.02) }); },
  thunder: () => { hiss(4200, 90, .9, .9, { type: 'lowpass', rv: 1 }); for (let i = 0; i < 5; i++) hiss(2500 + rnd(3000), 900, .05, .5, { q: 3, at: rnd(.25) }); tone(70, 28, .8, .8); },
  awaken: () => { SFX.boom(); tone(55, 220, .9, .4, { type: 'sawtooth', dist: 1 }); ring_([440, 660, 880, 1320], 1.4, .16); }, realm: () => { ring_([98, 147, 196, 294], 2.6, .3); tone(48, 30, 2, .9); hiss(200, 5200, 1, .6, { q: .8, a: .8, rv: 1 }); }, shatter: () => { for (let i = 0; i < 16; i++) ring_([1800 + rnd(4200)], .25 + rnd(.4), .09, { at: rnd(.4) }); hiss(7200, 1500, .7, .6, { q: 1, rv: 1 }); SFX.boom(); },
  heart: () => { tone(62, 34, .16, .9); tone(56, 30, .2, .7, { at: .2 }); }, gong: () => { [98, 147.5, 233, 311, 421].forEach((f, i) => tone(f, f * .985, 2.6 - i * .35, .3 / (1 + i * .4), { rv: 1 })); hiss(1400, 300, .4, .2); }, drum: () => { tone(120, 42, .5, 1); hiss(500, 120, .18, .4); },
  ui: () => { tone(660, 880, .06, .16, { type: 'triangle' }); hiss(3800, 2600, .03, .1); }, ok: () => { SFX.drum(); ring_([740, 1110], .3, .12); }, poor: () => { tone(170, 130, .12, .2, { type: 'square' }); }, ko: () => { SFX.boom(); ring_([73, 110, 146.8, 220], 2.4, .3); hiss(6000, 200, 1.4, .7, { rv: 1 }); }
};
Snd.play = (n, k) => { if (Snd.on && SFX[n] && !G.mute) { try { SFX[n](k); } catch (e) { /* node budget spent: skip the sound */ } } };
/* far-off thunder: low, soft and late */
Snd.rumble = () => { if (Snd.on && !G.mute) { try { hiss(170, 50, 2.0, .20, { type: 'lowpass', at: .9, a: .35, rv: 1 }); } catch (e) { /* node budget spent: skip the sound */ } } };
/* sustained roar for charging and beams */
Snd.loop = (id, on) => {
  if (!Snd.on) return; const c = Snd.c, L = Snd.loops[id];
  if (on && !L) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain(), bm = id[0] === 'b'; s.buffer = Snd.nb; s.loop = true; f.type = 'bandpass'; f.frequency.value = bm ? 900 : 380; f.Q.value = .7; o.type = 'sawtooth'; o.frequency.value = bm ? 92 : 55; o.frequency.linearRampToValueAtTime(bm ? 116 : 98, c.currentTime + 2.5); og.gain.value = .16; g.gain.setValueAtTime(.0001, c.currentTime); g.gain.linearRampToValueAtTime(bm ? .75 : .5, c.currentTime + .15); s.connect(f); f.connect(g); o.connect(og); og.connect(g); g.connect(Snd.fx); g.connect(Snd.rv); s.start(); o.start(); Snd.loops[id] = { s, o, g }; }
  if (!on && L) { L.g.gain.cancelScheduledValues(c.currentTime); L.g.gain.setTargetAtTime(.0001, c.currentTime, .06); L.s.stop(c.currentTime + .4); L.o.stop(c.currentTime + .4); delete Snd.loops[id]; }
};

/* ---- soundtrack ----
   The track runs at exactly 100 BPM: one beat is .6 s, or 36 game ticks. Loop time 0 is the drop, so a negative
   time is the breakdown leading into it. k and s give the kick and snare strength of every sixteenth in the loop,
   measured from the recording. */
const TRK = {
  url: 'music/track.mp3', on: .034146,                              // first loud sample, in seconds: reveals the padding each decoder adds
  seq: [[6.628, 25.828], [16.228, 25.828], [1.828, 6.628]],         // eight bars from the drop, the last four again, then the two-bar breakdown
  end: [29.878, 31.3], pre: .008, fade: .008                        // closing hit; joins sit just ahead of a downbeat
};
Snd.g = { b: .6, L: 33.6, big: 14.4,
  k: '90000040600440309006506090558043903050406303405390095050903380709003404060404040900960009330800094004030600040409008500094338090900340406040404090096000933080009400403060004040900850009433809090000003000000009000000080303000',
  s: '90053064600030503046003040848040400700006074509030680030300560500000000080665030503500403499909060070030505850904004004030040030000000008066503050350040349990906007003050585090400400403004003000009000400050004000000000000005' };

Snd.prep = () => Snd.pr || (Snd.pr = (async () => {
  try {
    if (!TRK.url) throw new Error('no track');
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc = new OC(2, 1, 48000), r = await fetch(TRK.url); if (!r.ok) throw new Error('no track');
    const a = await oc.decodeAudioData(await r.arrayBuffer()), sr = a.sampleRate, ch = [a.getChannelData(0), a.getChannelData(a.numberOfChannels - 1)];
    let i0 = 0; while (i0 < sr && Math.abs(ch[0][i0] + ch[1][i0]) < .1) i0++; if (i0 >= sr) throw new Error('silent'); const off = i0 / sr - TRK.on - TRK.pre, N = Math.round(Snd.g.L * sr), F = Math.round(TRK.fade * sr);
    const lp = oc.createBuffer(2, N, sr), en = oc.createBuffer(2, Math.round((TRK.end[1] - TRK.end[0]) * sr), sr);
    for (let c = 0; c < 2; c++) {
      const d = lp.getChannelData(c), e = en.getChannelData(c), q = ch[c]; let o = 0;
      for (const [s, t] of TRK.seq) { const A = Math.round((s + off) * sr), n = Math.round((t - s) * sr); for (let i = -F; i < n; i++) { const g = i < 0 ? Math.sin((i + F) / F * PI / 2) : i >= n - F ? Math.cos((i - n + F) / F * PI / 2) : 1; d[(o + i + N) % N] += (q[A + i] || 0) * g; } o += n; }
      const A = Math.round((TRK.end[0] + off) * sr); for (let i = 0; i < e.length; i++) e[i] = (q[A + i] || 0) * Math.min(1, i / 96, (e.length - i) / 4800);
    }
    Snd.lb = lp; Snd.eb = en;
  } catch (e) { await Snd.synth(); }        // the file could not be loaded: play the built-in tune
  Snd.run();
})());

/* The music clock. now() is the moment being heard, so what you see lines up with the speakers, not the mixer. */
Snd.now = () => Snd.c.currentTime - (Snd.c.outputLatency || Snd.c.baseLatency || 0);
Snd.lp = () => Snd.on && Snd.m ? Snd.now() - Snd.m.t0 : null;
/* Make loop time p the thing you hear d seconds from now. */
Snd.cue = (p, d = 0) => { if (!Snd.on) return; Snd.cutM(); Snd.m = { t0: Snd.now() + d - p }; Snd.run(); };
Snd.cutM = () => { const m = Snd.m; Snd.m = null; if (!m || !m.s) return; const t = Snd.c.currentTime + .012; m.g.gain.setValueAtTime(1, t); m.g.gain.linearRampToValueAtTime(0, t + .025); m.s.stop(t + .05); };
Snd.run = () => {
  const m = Snd.m, c = Snd.c; if (!c || !Snd.lb || !m || m.s) return; const t = c.currentTime + .012, L = Snd.g.L, s = m.s = c.createBufferSource(), g = m.g = c.createGain();
  s.buffer = Snd.lb; s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .02); s.connect(g); g.connect(Snd.mf); s.start(t, (((t - m.t0) % L) + L) % L);
};
/* The song's own last hit, then silence. */
Snd.finish = () => { if (!Snd.on) return; Snd.cutM(); if (!Snd.eb) return; const s = Snd.es = Snd.c.createBufferSource(); s.buffer = Snd.eb; s.connect(Snd.mg); s.start(Snd.c.currentTime + .012); };
/* How hard the kick and snare are sounding right now, 0..1 each, plus the position in beats. */
Snd.pulse = o => {
  const x = Snd.lp(); o.k = o.s = 0; o.b = null; if (x === null || !Snd.lb) return o; const g = Snd.g, st = g.b / 4, p = ((x % g.L) + g.L) % g.L, i = Math.floor(p / st), n = g.k.length; o.b = x / g.b;
  for (let j = 0; j < 4; j++) { const q = (i - j + n) % n, a = p - (i - j) * st; o.k = Math.max(o.k, g.k[q] / 9 * Math.exp(-a / .12)); o.s = Math.max(o.s, g.s[q] / 9 * Math.exp(-a / .08)); } return o;
};

/* fallback tune: sixteen bars in D minor at 172, taiko and breakbeat, driven guitar, plucked lead */
Snd.synth = async () => {
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OC) return;
  const bpm = 172, bt = 60 / bpm, bar = bt * 4, bars = 16, sr = 32000, L = bar * bars, c = new OC(2, Math.ceil((L + 1.5) * sr), sr), mf = n => 440 * Math.pow(2, (n - 69) / 12);
  const nb = c.createBuffer(1, sr, sr), nd = nb.getChannelData(0); for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
  const mst = c.createGain(); mst.gain.value = .8; mst.connect(c.destination);
  const ir = c.createBuffer(2, sr * 1.2, sr); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3); } const rv = c.createConvolver(); rv.buffer = ir; const rg = c.createGain(); rg.gain.value = .16; rv.connect(rg); rg.connect(mst);
  const gt = c.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) cv[i] = Math.tanh((i / 512 - 1) * 6); gt.curve = cv; const gl = c.createBiquadFilter(); gl.type = 'lowpass'; gl.frequency.value = 3300; const gh = c.createBiquadFilter(); gh.type = 'highpass'; gh.frequency.value = 130; const gg = c.createGain(); gg.gain.value = .15; gt.connect(gl); gl.connect(gh); gh.connect(gg); gg.connect(mst); gg.connect(rv);
  const osc = (ty, f0, f1, t, d, v, to, a = .004) => { const o = c.createOscillator(), g = c.createGain(); o.type = ty; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + d * .6); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + .01); };
  const nz = (ty, f, t, d, v, q = 1) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; fl.type = ty; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(fl); fl.connect(g); g.connect(mst); s.start(t, Math.random() * .5); s.stop(t + d); };
  const pk = {}, pluck = (n, t, v) => { if (!pk[n]) { const f = mf(n), N = Math.round(sr / f), len = sr * .7 | 0, b = c.createBuffer(1, len, sr), d = b.getChannelData(0), r = new Float32Array(N); for (let i = 0; i < N; i++) r[i] = Math.random() * 2 - 1; let p = 0, l = 0; for (let i = 0; i < len; i++) { const x = r[p], nx = r[(p + 1) % N]; r[p] = (x * .52 + nx * .48) * .994; p = (p + 1) % N; l += (x - l) * .8; d[i] = l * (1 - i / len); } pk[n] = b; } const s = c.createBufferSource(), g = c.createGain(); s.buffer = pk[n]; g.gain.value = v; s.connect(g); g.connect(mst); g.connect(rv); s.start(t); };
  const kick = (t, v = .9) => { osc('sine', 165, 42, t, .17, v, mst, .001); nz('highpass', 3000, t, .015, .2); }, snare = (t, v = .5) => { nz('bandpass', 1900, t, .16, v, .6); osc('triangle', 230, 150, t, .1, v * .7, mst, .001); }, hat = (t, v) => nz('highpass', 8200, t, .035, v), taiko = (t, v) => { osc('sine', 105, 48, t, .42, v, mst, .002); nz('lowpass', 520, t, .12, v * .5); };
  const RT = [34, 36, 38, 38, 34, 36, 33, 33, 31, 33, 34, 36, 38, 36, 34, 33];       // Bb C Dm Dm | Bb C A A | Gm Am Bb C | Dm C Bb A
  const A = [[74, 0, 77, 74, 72, 74, 0, 69], [72, 0, 76, 72, 79, 77, 76, 72], [74, 77, 81, 0, 79, 77, 76, 77], [74, 0, 69, 72, 74, 0, 77, 81], [82, 0, 81, 77, 74, 77, 0, 81], [79, 0, 76, 72, 76, 79, 84, 79], [81, 0, 81, 79, 77, 76, 74, 73], [73, 76, 79, 81, 82, 81, 79, 76], [82, 81, 79, 74, 70, 74, 79, 82], [81, 79, 76, 72, 69, 72, 76, 81], [82, 0, 86, 0, 84, 82, 81, 77], [84, 0, 88, 0, 86, 84, 79, 76], [86, 86, 0, 84, 86, 0, 89, 86], [84, 84, 0, 82, 84, 0, 88, 84], [82, 81, 77, 74, 77, 81, 82, 86], [85, 0, 81, 0, 76, 79, 81, 85]];
  for (let b = 0; b < bars; b++) {
    const T = b * bar, r = RT[b], B2 = b >= 8;
    for (const [s, v] of B2 ? [[0, 1], [3, .7], [6, .9], [10, .9], [11, .6]] : [[0, 1], [2, .6], [7, .8], [10, .95]]) kick(T + s * bt / 4, v * .9); for (const s of [4, 12]) snare(T + s * bt / 4, .5); if (b % 4 === 3) for (const s of [13, 14, 15]) snare(T + s * bt / 4, .3 + (s - 13) * .1); for (const s of [7, 9]) snare(T + s * bt / 4, .10);
    for (let s = 0; s < 16; s++) hat(T + s * bt / 4, s % 4 === 2 ? .16 : s & 1 ? .05 : .09); if (b % 2 === 0) { taiko(T, .8); taiko(T + bt * 2.5, .45); } if (b % 8 === 0) nz('highpass', 4200, T, 1.1, .3); if (b % 8 === 7) for (let s = 8; s < 16; s++) taiko(T + s * bt / 4, .3 + s * .03);
    for (let s = 0; s < 16; s++) { if (s % 4 === 1 && !B2) continue; const o = s % 8 === 6 ? 12 : 0; osc('sawtooth', mf(r + o), mf(r + o), T + s * bt / 4, bt / 4 * .9, .20, mst); osc('sine', mf(r), mf(r), T + s * bt / 4, bt / 4, .24, mst); }
    const G_ = B2 ? [[0, 6], [6, 6], [12, 4]] : [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]]; for (const [s, d] of G_) for (const n of [12, 19, 24]) for (const dt of [.997, 1.003]) osc('sawtooth', mf(r + n) * dt, mf(r + n) * dt, T + s * bt / 4, d * bt / 4 * .92, .13, gt);
    A[b].forEach((n, i) => { if (n) { pluck(n, T + i * bt / 2, .42); if (B2) { osc('sawtooth', mf(n), mf(n), T + i * bt / 2, bt / 2 * .95, .045, mst, .01); osc('square', mf(n) * 1.004, mf(n) * 1.004, T + i * bt / 2, bt / 2 * .95, .028, mst, .01); } if (i % 2 === 0) pluck(n - 12, T + i * bt / 2 + bt / 4, .18); } });
    for (const n of [24, 31, 36, r === 33 ? 40 : 39]) osc('triangle', mf(r + n), mf(r + n), T, bar * .98, .028, rv, .2);
  }
  const buf = await c.startRendering(), n = Math.round(L * sr), o = c.createBuffer(2, n, sr);
  for (let k = 0; k < 2; k++) { const s = buf.getChannelData(k), d = o.getChannelData(k); d.set(s.subarray(0, n)); for (let i = n; i < s.length; i++) d[i - n] += s[i]; }
  Snd.mk = .5; Snd.setVol(Snd.vol, Snd.mus); Snd.lb = o; Snd.g = { b: bt, L: n / sr, big: bar * 8, k: '9000500090005000'.repeat(bars), s: '0000900000009000'.repeat(bars) };
};
