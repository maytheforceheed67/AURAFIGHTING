'use strict';
/* Online 1v1.
   Both devices run the same fight, tick for tick, from the same button presses. Each one sends only
   its own presses, a few ticks ahead of when they are used (roll.js covers the rest of the trip), through the page's live room (presence:
   the newest state always wins, so every message carries all presses the other side has not confirmed).
   Player one (the "host" below) is only the referee if the two fights ever stop agreeing. */
const Net = { v: 2, room: null, tried: false, dead: null, open: false, want: null, key: '', m: null, on: false, ps: null, msg: '', rows: '' };
const N64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const nkey = () => { let s = ''; for (let i = 0; i < 8; i++) s += N64[Math.random() * 62 | 0]; return s; };
const num = (x, a, b, d = 0) => typeof x === 'number' && x >= a && x <= b ? x : d;
/* names come from other people: short plain text, no control or direction-changing characters */
const nickOf = s => { const q = String(typeof s === 'string' ? s : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim(); return [...q].slice(0, 14).join('') || 'Player'; };

/* ---------------- one tick of input as eight characters ---------------- */
Net.enc = c => { let h = 0, p = 0; BTN.forEach((b, i) => { if (c.hold[b]) h |= 1 << i; if (c.press[b]) p |= 1 << i; }); const n = v => Math.round(clamp(v || 0, -1, 1) * 2047) + 2048; return [n(c.x), n(c.z), h, p].map(v => N64[v >> 6] + N64[v & 63]).join(''); };
Net.dec = (s, c) => { const v = i => Math.max(0, N64.indexOf(s[i])) << 6 | Math.max(0, N64.indexOf(s[i + 1])), h = v(4), p = v(6); c.x = clamp((v(0) - 2048) / 2047, -1, 1); c.z = clamp((v(2) - 2048) / 2047, -1, 1); c.hold = {}; c.press = {}; BTN.forEach((b, i) => { c.hold[b] = !!(h >> i & 1); if (p >> i & 1) c.press[b] = true; }); };
Net.NIL = Net.enc({ x: 0, z: 0, hold: {}, press: {} });

/* ---------------- the room ---------------- */
Net.init = async () => {
  if (Net.tried) return; Net.tried = true; let r = null; try { if (Net.own) r = await Net.own.room(); else if (window.claude && window.claude.use) r = await window.claude.use('room'); } catch (e) { r = null; }
  if (!r) { Net.dead = 'none'; Net.ui(); return; } Net.room = r; const bad = e => { Net.dead = e && e.code || 'none'; Net.room = null; if (Net.m) Net.end('The connection was closed.'); Net.ui(); };
  r.onPeers(() => { Net.poll(); }, bad); r.onConnection(ok => { Net.up = ok; if (!ok) Net.dn = performance.now(); Net.ui(); }, bad); Net.send(); Net.ui();
};
Net.start = msg => { Net.open = true; Net.msg = msg || ''; Net.key = nkey(); Net.want = null; UI.screen('online'); Net.init(); Net.send(); Net.ps = null; Net.poll(); Net.ui(); };
/* called whenever the game goes back to the title, whatever the reason */
Net.close = () => { if (!Net.open) return; Net.open = Net.on = false; Net.m = null; Net.want = null; Net.key = ''; G.me = 0; document.body.classList.remove('net'); $('#pz').textContent = 'Pause'; Net.tag(''); txt($('#ping'), ''); Net.send(); };
Net.end = msg => { if (Net.m) Net.gone = Net.m.tk; G.title(); Net.start(msg); };

Net.send = () => {
  const r = Net.room; if (!r) return; const now = Math.round(performance.now()), m = Net.m; let o = null;
  if (Net.open) {
    o = { v: Net.v, s: m ? 2 : 1, n: nickOf(Opt.nick), w: m ? m.peer : Net.want, k: Net.key };
    if (m) {
      o.f = m.pick; o.r = m.ready; o.p = m.nar; o.c = m.scr; o.b = document.hidden ? 1 : 0; o.t = now; if (m.lt !== undefined) o.e = [m.lt, Math.round(now - m.la)];
      if (m.game) { o.g = m.game; o.q = m.k; o.a = m.got; o.d = m.D; o.i = [m.ack + 1, m.loc.slice(m.ack + 1, m.sent + 1).join('')]; if (m.h) o.h = m.h; if (m.z) o.z = m.z; }
    }
  }
  const p = r.presence({ sb: o }); if (p && p.catch) p.catch(() => { /* listeners hear anything final */ });
};

/* ---------------- who is here ---------------- */
Net.poll = () => {
  const r = Net.room; if (!r || !Net.open) return; const ps = r.peers(); if (ps === Net.ps) return; Net.ps = ps; const me = ps.find(p => p.sameTab); if (!me) return; Net.id = me.peer;
  const sb = p => p.presence && typeof p.presence.sb === 'object' && p.presence.sb || {};
  if (Net.m) { const p = ps.find(p => p.peer === Net.m.peer); if (p) { Net.m.lost = 0; if (p.presence !== Net.m.seen) { Net.m.seen = p.presence; Net.hear(sb(p)); } } else if (!Net.m.lost) Net.m.lost = performance.now(); return; }
  const o = ps.filter(p => !p.sameTab && p.kind === 'viewer' && !(Net.gone && sb(p).k === Net.gone)); Net.idle = o.filter(p => !sb(p).s).length;
  Net.list = o.filter(p => sb(p).s).slice(0, 12).map(p => { const q = sb(p); return { peer: p.peer, n: nickOf(q.n), busy: q.s === 2 && q.w !== Net.id, asks: q.w === Net.id, old: q.v !== Net.v, mine: p.isMe }; });
  if (Net.want && !Net.list.some(p => p.peer === Net.want)) { Net.want = null; Net.send(); }
  const hit = o.find(p => p.peer === Net.want && sb(p).w === Net.id && sb(p).v === Net.v && typeof sb(p).k === 'string'); if (hit) Net.match(hit, sb(hit)); else Net.ui();
};
Net.match = (p, q) => {
  const host = Net.id < p.peer; Net.m = { peer: p.peer, tk: q.k.slice(0, 16), nick: nickOf(q.n), host, me: host ? 0 : 1, no: 1, game: 0, pick: Opt.p1, ready: 0, nar: 0, scr: 'pick', th: { f: 'kagari', r: 0 }, D: 6, rtt: 0, dev: 0, loc: [], rem: [], k: 0, sent: 0, got: 0, ack: 0, lost: 0 };
  G.me = Net.m.me; document.body.classList.add('net'); $('#pz').textContent = 'Menu'; Snd.play('ok'); Net.pickScreen(); Net.m.seen = p.presence; Net.hear(q); Net.send();
};
Net.pickScreen = () => { const m = Net.m; m.scr = 'pick'; G.setup('net'); };

/* everything the other side says, read as untrusted data */
Net.hear = q => {
  const m = Net.m, now = performance.now(), t = m.th; if (q.k !== m.tk || q.w !== Net.id || q.s !== 2 && m.met) { Net.end(m.nick + ' left the match.'); return; } if (q.s === 2) m.met = true;
  if (typeof q.t === 'number' && q.t !== m.lt) { m.lt = q.t; m.la = m.hd = now; }
  if (Array.isArray(q.e) && typeof q.e[0] === 'number' && q.e[0] > (m.es || 0)) { m.es = q.e[0]; const r = now - q.e[0] - num(q.e[1], 0, 1e5); if (r > 0 && r < 4000) { m.dev = m.rtt ? lerp(m.dev, Math.abs(r - m.rtt), .06) : 12; m.rtt = m.rtt ? lerp(m.rtt, r, .08) : r; } }
  const f = typeof q.f === 'string' && Object.hasOwn(CHARS, q.f) ? q.f : 'kagari', r = num(q.r, 0, 1e6), c = q.c === 'over' || q.c === 'play' ? q.c : 'pick', b = q.b ? 1 : 0, ch = f !== t.f || r !== t.r || c !== t.c || b !== t.b, nf = f !== t.f; Object.assign(t, { f, r, c, b, p: q.p ? 1 : 0 });
  if (m.game && q.g === m.game) {
    m.ack = Math.max(m.ack, Math.min(num(q.a, 0, 1e7) | 0, m.sent)); if (Array.isArray(q.i) && typeof q.i[1] === 'string' && q.i[1].length <= 3200 && /^[\w-]*$/.test(q.i[1])) { const a = num(q.i[0], 1, 1e7) | 0, n = q.i[1].length / 8 | 0; for (let j = Math.max(0, m.got + 1 - a); a && j < n && a + j === m.got + 1; j++) { m.rem[a + j] = q.i[1].substr(j * 8, 8); m.got++; } }
    m.q = num(q.q, 0, 1e7); m.qa = now; m.td = num(q.d, 2, 16, 2) | 0; if (m.host && Array.isArray(q.h) && typeof q.h[0] === 'number') m.hh = q.h; if (!m.host && q.z && typeof q.z === 'object' && !(m.z && m.z.n >= q.z.n) && q.z.at > m.c) m.z = q.z;
  }
  if (!Net.on) { if (m.ready === m.no && t.r === m.no && m.game !== m.no) { Net.begin(); return; } if (ch) { if (nf && m.scr === 'pick') { G.pose(); UI.setup(); } Net.ui(); } }
};

/* ---------------- a match ---------------- */
Net.choose = k => { const m = Net.m; if (m.ready === m.no) return; m.pick = k; Opt.p1 = k; save(); G.pose(); UI.setup(); Net.send(); Net.ui(); };
Net.ready = () => { const m = Net.m; m.ready = m.no; m.nar = R.cam.aspect < .9 ? 1 : 0; Net.send(); Net.ui(); if (m.th.r === m.no) Net.begin(); };
/* lead: ticks a press needs to reach the other side. delay: how many of them I wait before using my own; guessing covers the others. */
Net.lead = m => clamp(Math.ceil((m.rtt / 2 + m.dev * 1.5) / 16.67) + 1, 3, 40);
Net.delay = m => { const l = Net.lead(m); return clamp(Math.max(Math.round(l * .3), l - Net.W + 1), 2, 14); };
Net.begin = () => {
  const m = Net.m; Object.assign(m, { game: m.no, scr: 'play', k: 0, c: 0, front: 0, hold: 0, mode: 0, loc: [Net.NIL], rem: [Net.NIL], us: [''], lk: {}, sn: [], sent: 0, got: 0, ack: 0, h: null, hh: null, z: null, hs: {}, zn: 0, q: 0, qa: 0, st: 0, sc: 0, td: 0, ahead: 0, calm: 0, D: m.rtt ? Net.delay(m) : 4 }); Net.ev.length = 0; Net.gate(); m.gap = m.nar || m.th.p ? 2.1 : 3;
  while (m.sent < m.D) { m.loc[++m.sent] = Net.NIL; } for (const f of G.f) f && f.dispose(); G.f.length = 0; G.n = 0; G.mode = 'net'; Net.on = true; G.start(); Net.send();
};
Net.over = () => { const m = Net.m; Net.on = false; m.no++; m.scr = 'over'; Net.tag(''); Net.send(); };
/* start of a tick: use both sides' presses for it, and record mine for a few ticks from now */
Net.input = () => {
  const m = Net.m, k = ++m.k; m.mode = Net.need(); if (m.z && m.z.at === k) { Net.hold(); Net.agree(m.z); m.mode = Net.need(); }
  const u = m.us[k] = !m.mode ? '' : k <= m.got ? m.rem[k] : m.rem[m.got].slice(0, 6) + 'AA'; Net.dec(u ? m.loc[k] : Net.NIL, G.f[m.me].ctl); Net.dec(u || Net.NIL, G.f[1 - m.me].ctl); if (Net.re) return;
  const d = Net.delay(m); if (!m.mode) { m.D = d; m.grew = 0; } else if (++m.calm > (m.grew ? 1500 : 240) && m.D !== d) { m.D += m.D > d ? -1 : 1; m.calm = 0; } const want = k + Math.max(m.D, m.td, m.mode === 1 ? Net.lead(m) + 1 : 0); if (m.sent >= want) return;      // both sides use the longer delay, so neither has the quicker hands
  const c = Net.c = Net.c || newCtl(); Inp.read(0, true, c); if (UI.cur) { c.x = c.z = 0; c.hold = {}; c.press = {}; } Net.steer(m, c); while (m.sent < want) { m.loc[++m.sent] = Net.enc(c); c.press = {}; } Inp.hit = {}; Inp.any = false;
};
/* The camera turns all the time, and a direction that changes every tick cannot be guessed: hold it until it has moved by a few degrees. */
Net.steer = (m, c) => { const l = Math.hypot(c.x, c.z), s = l < .15 ? 0 : l < .75 ? .55 : 1; if (!s) { m.sa = null; c.x = c.z = 0; return; } const a = Math.atan2(c.z, c.x); if (typeof m.sa !== 'number' || Math.abs(angDiff(a, m.sa)) > .17) m.sa = a; c.x = Math.cos(m.sa) * s; c.z = Math.sin(m.sa) * s; };
/* end of a tick: shave off the last digits, which different browsers may round differently, and note the state */
const q5 = x => Math.round(x * 1e5) / 1e5, qv = v => { v.x = q5(v.x); v.y = q5(v.y); v.z = q5(v.z); };
Net.done = () => {
  const m = Net.m; if (!Net.on) return; for (const f of G.f) { qv(f.pos); qv(f.vel); f.yaw = q5(f.yaw); f.face(); } for (const p of Proj.a) { qv(p.pos); if (p.vel) qv(p.vel); }
  const k = m.k; if (k % 20 === 0) m.lk[k] = Net.look(); if (m.c === k - 1 && (!m.mode || m.got >= k)) Net.conf(k); if (Net.need()) Net.snap(k); if (Net.ev.length > 60) Net.ev = Net.ev.filter(e => e.k > (e.o ? k - 5 : m.c - 5));
  if (G.phase === 'over') Net.over();
};
/* tick k is final: both sides' real presses are in it */
Net.conf = k => { const m = Net.m, s = m.lk[k]; m.c = k; if (s === undefined) return; delete m.lk[k]; m.hs[k] = s; delete m.hs[k - 1200]; if (!m.host) m.h = [k, s]; };
Net.look = () => [G.phase, G.round, G.time, G.cine ? G.cine.kind + G.cine.t : '', Proj.a.length, ...G.f.map(f => [f.st, f.t, f.stop, f.wins, Math.round(f.pos.x * 1e3), Math.round(f.pos.y * 1e3), Math.round(f.pos.z * 1e3), Math.round(f.hp * 10), Math.round(f.aura * 10), Math.round(f.guard * 10)].join())].join('|');
/* If the two fights ever differ, player one's version is restored on both, at the same tick. */
Net.check = () => {
  const m = Net.m, h = m.hh; if (!h || m.hs[h[0]] === undefined) return; m.hh = null; if (m.hs[h[0]] === h[1] || (m.z && m.z.at + 20 > h[0])) return;
  const n = v => Math.round(v * 1e3) / 1e3; m.z = { n: ++m.zn, at: Math.max(m.sent, m.k) + 25, r: G.round, t: G.time, ph: G.phase === 'fight' ? 1 : G.phase === 'intro' ? 0 : 2, w: G.f.map(f => f.wins), f: G.f.map(f => [f.hp, f.aura, f.gauge, f.guard, f.awk, f.pos.x, f.pos.z, f.yaw].map(n)) }; m.fix = (m.fix || 0) + 1;
};
Net.agree = z => {
  const [a, b] = G.f; if (!Array.isArray(z.f) || !Array.isArray(z.w)) return; G.round = clamp(num(z.r, 1, 3, 1) | 0, 1, 3); G.f.forEach((f, i) => { f.wins = num(z.w[i], 0, 2) | 0; });
  if (z.ph === 2) { G.next(); return; } G.newRound(); if (z.ph === 0) return; G.lock = null; G.phase = 'fight'; G.pt = 0; G.time = num(z.t, 0, 5940, 5940) | 0; UI.hud(true);
  G.f.forEach((f, i) => { const s = Array.isArray(z.f[i]) ? z.f[i] : [], g = (k, lo, hi, d) => num(s[k], lo, hi, d); f.reset(g(5, -20, 20, i ? 3 : -3), g(6, -20, 20, 0), g(7, -1e4, 1e4, 0)); f.pos.y = 0; f.avF = f.fc = undefined; f.set('idle', 6); if (g(4, 0, 960, 0) > 0) { f.setAwk(true); f.awk = g(4, 0, 960, 0); } f.hp = Math.max(1, g(0, 0, 1000, 1000)); f.hpV = f.hp; f.aura = g(1, 0, 300, 100); f.gauge = g(2, 0, 100, 0); f.guard = g(3, 0, 100, 100); });
};
/* Ease off when this device runs ahead of the other, so that waiting is spread out instead of felt as a hitch. */
Net.pace = () => { const m = Net.m; if (!m.qa) return 1; const d = m.k - (m.q + Math.min(12, (performance.now() - m.qa + m.rtt / 2) * .06 * Math.min(1, G.ts))); m.ahead = lerp(m.ahead, d, .12); return clamp(1 - (m.ahead - .5) * .08, .5, 1); };
/* Nothing from them for the next tick. If that keeps happening while they keep pace, their presses need to leave earlier. */
Net.wait = () => { const m = Net.m, now = performance.now(); if (m.st) return; m.st = now; m.calm = 0; if (m.ahead > 3 || m.hold === m.k + 1 || Net.need() === 1) return; m.sc = now - (m.s0 || 0) < 2500 ? m.sc + 1 : 0; m.s0 = now; if (m.sc >= 2) { m.D = Math.min(14, m.D + 1); m.sc = 0; m.grew = 1; } };

/* once per drawn frame while a match is running */
Net.frame = () => {
  const m = Net.m, now = performance.now(); Net.poll(); if (!Net.on) return; Net.sync(); if (!Net.on) return; if (m.host) Net.check(); if (m.st && Net.can()) m.st = 0; Net.send();
  const w = m.st ? now - m.st : 0, off = Net.up === false && now - Net.dn > 1500; Net.tag(off ? 'Reconnecting' : w > 500 ? m.th.b ? m.nick + ' switched away. Waiting for them.' : 'Waiting for ' + m.nick : ''); if (now - (m.pg || 0) > 1000) { m.pg = now; txt($('#ping'), m.rtt ? Math.round(m.rtt) + ' ms' : ''); }
};
Net.tag = s => { txt($('#net'), s); cls($('#net'), 'go', !!s); };
/* and ten times a second always, for the screens around the match and for people who vanish */
setInterval(() => {
  if (!Net.open) return; const m = Net.m, now = performance.now(), slept = now - (Net.iv || now) > 1500; Net.iv = now; if (!m) { Net.poll(); return; } if (!Net.on || document.hidden) Net.send(); Net.poll(); if (!Net.m) return;
  if (slept) { m.hd = now; m.lost = 0; }      // this device was the one away: give the news time to arrive
  if ((m.lost && now - m.lost > 9000) || now - (m.hd = m.hd || now) > (m.th.b ? 120000 : 12000)) Net.end(m.nick + ' lost the connection.'); else if (Net.up === false && now - Net.dn > 20000) Net.end('Your connection dropped.');
}, 100);
document.addEventListener('visibilitychange', () => { if (Net.m) Net.send(); });

/* ---------------- screens ---------------- */
Net.ui = () => {
  if (!Net.open) return; const m = Net.m;
  if (m) {
    const t = m.th, mine = m.ready === m.no, their = t.r === m.no, go = $('#go');
    if (UI.cur === 'setup') { go.textContent = mine ? 'Waiting' : 'Ready'; go.disabled = mine; txt($('#nmsg'), their ? m.nick + ' is ready.' : mine ? 'Waiting for ' + m.nick + ' to be ready.' : 'Playing ' + m.nick + '. Pick your fighter.'); }
    if (UI.cur === 'over') { $('#rm').textContent = mine ? 'Waiting' : 'Rematch'; $('#rm').disabled = mine; txt($('#omsg'), their && !mine ? m.nick + ' wants a rematch.' : t.c === 'pick' ? m.nick + ' is changing fighter.' : mine ? 'Waiting for ' + m.nick + '.' : ''); }
    return;
  }
  const L = Net.list || [], off = Net.dead, wait = !Net.room || !Net.up || !Net.id;
  txt($('#nst'), (Net.msg ? Net.msg + ' ' : '') + (Net.own && !off ? Net.own.say(L.length) : off ? Net.own ? 'This browser could not start online play. Reload the page to try again.' : 'Online play is not available here. Open the game while signed in to Claude, from an invitation to it.' : wait ? 'Connecting' : L.length ? 'Press Fight. The match starts when you have both pressed it.' : Net.idle ? 'Someone else has the game open. Ask them to choose Online 1v1 too.' : 'Waiting for your friend. They show up here when they choose Online 1v1.'));
  const key = JSON.stringify([L, Net.want]); if (key !== Net.rows) {
    Net.rows = key; const ul = $('#nlist'), foc = document.activeElement && document.activeElement.dataset.net; ul.textContent = '';
    for (const p of L) { const li = document.createElement('li'), s = document.createElement('span'), i = document.createElement('i'), b = document.createElement('button'); s.textContent = p.n; i.textContent = p.old ? 'Needs to reload the page' : p.busy ? 'In a match' : p.asks ? 'Wants to fight you' : Net.want === p.peer ? 'Asked. Waiting for them.' : p.mine ? 'You, in another tab' : 'Ready to play'; b.type = 'button'; b.className = p.asks ? 'hot' : ''; b.dataset.net = p.peer; b.disabled = p.busy || p.old; b.textContent = Net.want === p.peer ? 'Cancel' : 'Fight'; s.append(i); li.append(s, b); ul.append(li); }
    if (foc) { const b = [...ul.querySelectorAll('button')].find(x => x.dataset.net === foc); if (b) b.focus({ preventScroll: true }); }
  }
  $('#nhow').hidden = !!L.length;
};
Net.ask = peer => { Net.msg = ''; Net.want = Net.want === peer ? null : peer; Net.send(); Net.ps = null; Net.poll(); Net.ui(); };
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.online) Net.start(); else if (b.dataset.net && Net.open && !Net.m) Net.ask(b.dataset.net); });
