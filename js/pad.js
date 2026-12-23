'use strict';
/* Controllers: reading them, moving through the menus with them, and showing the right buttons on screen.
   A press is caught the moment it happens and kept until the fight asks for it, so quick taps are never lost. */
const Pad = { dev: 'key', ps: {}, no: 0, scr: 0, cap: null, nav: { d: '', t: 0 }, ru: { t: 0, x: 0 } };
const PACT = [['l', 'Light attack'], ['h', 'Heavy attack'], ['j', 'Jump'], ['d', 'Dash'], ['g', 'Guard'], ['c', 'Charge aura'], ['sk', 'Skill button'], ['a', 'Awaken']];
const PDEF = { l: 2, h: 3, j: 0, d: 1, g: 5, c: 4, sk: 7, a: 6 }, CHORD = { l: 's1', h: 's2', d: 's3', j: 'u' };      // hold the skill button and an attack becomes a skill
const PNAME = {
  x: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3'], p: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3'], n: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS']
};
Pad.bind = () => { const o = Opt.pad; if (!o || typeof o !== 'object') return PDEF; const v = PACT.map(a => o[a[0]]); return v.every(x => Number.isInteger(x) && x >= 0 && x < 32) && new Set(v).size === v.length ? o : PDEF; };
Pad.kind = id => /054c|sony|playstation|dualshock|dualsense|^wireless controller/i.test(id) ? 'p' : /057e|nintendo|switch|joy-?con|^pro controller/i.test(id) ? 'n' : 'x';
Pad.live = () => Object.values(Pad.ps).filter(s => s.awake).sort((a, b) => a.at - b.at);
Pad.name = (s, k) => s && !s.std ? 'No. ' + (k + 1) : PNAME[s ? s.kind : 'x'][k] || 'No. ' + (k + 1);

/* Who holds what. Alone, everything controls you. With two players and one controller, the other player gets the whole keyboard. */
Pad.who = (i, solo) => {
  const L = Pad.live(); if (solo) return { k: 0, both: true, pads: L }; if (!L.length) return { k: i, both: false, pads: [] };
  if (L.length === 1) return i === (Opt.swap ? 0 : 1) ? { k: -1, both: false, pads: L } : { k: 0, both: true, pads: [] }; return { k: i, both: false, pads: [L[Opt.swap ? 1 - i : i]] };
};

/* ---------------- reading ---------------- */
Pad.list = () => { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected && p.buttons.length > 5 && p.axes.length > 1); } catch (e) { return []; } };
const pdn = b => !!b && (b.pressed ? b.value === 0 || b.value > .3 : b.value > .5);
Pad.poll = () => {
  if (document.hidden) return; const L = Pad.list(), now = performance.now(), bd = Pad.bind();
  for (const k in Pad.ps) if (!L.some(p => p.index === +k && p.id === Pad.ps[k].id)) { const s = Pad.ps[k]; delete Pad.ps[k]; if (s.awake) Pad.bye(); }
  for (const p of L) {
    const s = Pad.ps[p.index] || (Pad.ps[p.index] = { i: p.index, id: p.id, kind: Pad.kind(p.id), std: p.mapping === 'standard', awake: false, raw: [], act: {}, press: {}, x: 0, y: 0, last: 0 });
    const raw = Array.from(p.buttons, pdn), hit = raw.map((v, k) => v && !s.raw[k]); let x = p.axes[0] || 0, y = -(p.axes[1] || 0), m = Math.hypot(x, y); const g = m > .24 ? Math.min(1, (m - .24) / .64) / m : 0; x *= g; y *= g;
    if (s.std) { x += (raw[15] ? 1 : 0) - (raw[14] ? 1 : 0); y += (raw[12] ? 1 : 0) - (raw[13] ? 1 : 0); } else if (p.axes.length > 9) { const h = p.axes[9]; if (h && h >= -1.01 && h <= 1.01) { const a = Math.round((h + 1) * 3.5) * PI / 4; x += Math.sin(a); y += Math.cos(a); } }      // some send the D-pad as one dial
    m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } s.x = x; s.y = y; s.raw = raw; const any = hit.some(Boolean);
    if (!s.awake) { if (any || m > .6) { s.awake = true; s.at = ++Pad.no; s.last = now; Pad.use(s); Pad.hello(); } continue; }      // the press that wakes it does nothing else
    if (any || m > .5) { s.last = now; Pad.use(s); }
    if (Pad.cap) { Pad.catch(s, hit); continue; } if (UI.cur) { s.act = {}; s.press = {}; Pad.menu(s, hit, now); continue; }
    if (hit[9] && s.std) { G.pause(true); continue; } if (any) Inp.any = true;
    const sk = raw[bd.sk]; for (const [a] of PACT) { if (a === 'sk') continue; const k = bd[a]; if (raw[k]) { if (!s.act[k]) { const q = sk && CHORD[a] || a; s.act[k] = q; s.press[q] = true; } } else delete s.act[k]; }
  }
};
/* add what this controller is doing to the presses for one tick */
Pad.feed = (s, c) => { for (const k in s.act) c.hold[s.act[k]] = true; for (const b in s.press) c.press[b] = true; s.press = {}; };

/* ---------------- menus ---------------- */
Pad.items = () => $$('.screen.on button, .screen.on input').filter(e => !e.disabled && e.offsetParent && !/^(text)$/.test(e.type) && !e.dataset.fs);
Pad.focus = e => { if (!e) return; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
Pad.menu = (s, hit, now) => {
  const d = Math.abs(s.x) < .5 && Math.abs(s.y) < .5 ? '' : Math.abs(s.x) > Math.abs(s.y) ? s.x > 0 ? 'R' : 'L' : s.y > 0 ? 'U' : 'D', n = Pad.nav; if (n.s === s.i || d) { if (d !== n.d) { n.d = d; n.s = s.i; n.t = now + 380; if (d) Pad.step(d); } else if (d && now > n.t) { n.t = now + 125; Pad.step(d); } }
  if (now - Pad.scr < (UI.cur === 'over' ? 800 : 220)) return; const ok = s.kind === 'n' && s.std ? 1 : 0, no = 1 - ok, L = Pad.items(), e = document.activeElement;
  if (hit[ok]) { if (L.includes(e)) { Pad.sound(); e.click(); } else Pad.focus($('.screen.on [data-first]:not([type=text])') || L[0]); }
  else if (hit[no]) { if (UI.cur === 'pause') G.pause(false); else if (UI.cur === 'pad') Pad.leave(); else if (UI.cur !== 'title' && UI.cur !== 'over') { const b = $('.screen.on [data-back], .screen.on [data-title]'); if (b) b.click(); } }
  else if (hit[9] && s.std) { if (UI.cur === 'pause') G.pause(false); else if (UI.cur === 'setup') { if (!$('#go').disabled) $('#go').click(); } else if (L.includes(e)) e.click(); }
};
Pad.step = d => {
  const L = Pad.items(), e = document.activeElement; if (!L.length) return; if (e && e.type === 'range' && L.includes(e) && /L|R/.test(d)) { e.value = +e.value + (d === 'R' ? .1 : -.1); e.dispatchEvent(new Event('input', { bubbles: true })); Snd.play('ui'); return; }
  const on = e && e.closest && e.closest('.screen.on'); if (!on) { Pad.focus($('.screen.on [data-first]:not([type=text])') || L[0]); return; }
  const mid = r => [r.left + r.width / 2, r.top + r.height / 2], r0 = e.getBoundingClientRect(), [x0, y0] = mid(r0), h = /L|R/.test(d), sg = /R|D/.test(d) ? 1 : -1; let best = null, bs = 1e9;
  for (const q of L) { if (q === e) continue; const r = q.getBoundingClientRect(), [x, y] = mid(r), f = (h ? x - x0 : y - y0) * sg; if (f < 4) continue; const o = h ? Math.max(0, r.top - r0.bottom, r0.top - r.bottom) : Math.max(0, r.left - r0.right, r0.left - r.right), sc = f + o * 3 + Math.abs(h ? y - y0 : x - x0) * .25; if (sc < bs) { bs = sc; best = q; } }
  if (best) { Pad.focus(best); Snd.play('ui'); } else if (!h) $('.screen.on').scrollBy({ top: sg * innerHeight * .4, behavior: 'smooth' });
};
/* browsers only start sound after a click or a key, and a controller does not count as either */
Pad.sound = () => { if (Snd.c && Snd.c.state === 'running') return; Snd.init(); setTimeout(() => { if (!(Snd.c && Snd.c.state === 'running')) Pad.toast('Click the page once to turn the sound on', 6000); }, 400); };

/* ---------------- which device is in use, and the labels that follow it ---------------- */
Pad.use = s => { Pad.cur = s; if (Pad.dev === 'pad' && Pad.lk === s.kind + s.std) return; Pad.dev = 'pad'; Pad.lk = s.kind + s.std; document.body.classList.add('padon'); if (UI.cur) { const e = document.activeElement; if (!e || !e.closest('.screen.on') || e.type === 'text') Pad.focus($('.screen.on [data-first]:not([type=text])') || Pad.items()[0]); } Pad.labels(); };
Pad.off = d => { if (Pad.dev === d) return; const was = Pad.dev; Pad.dev = d; document.body.classList.remove('padon'); if (was === 'pad') Pad.labels(); };
Pad.hello = () => { document.body.classList.add('padok'); Pad.toast('Controller connected'); Pad.seen(); };
Pad.bye = () => { const n = Pad.live().length; document.body.classList.toggle('padok', n > 0); Pad.cap = null; Pad.toast('Controller disconnected'); if (!n) { Pad.cur = null; Pad.off('key'); } if (!UI.cur && G.mode !== 'net' && G.mode !== 'demo') G.pause(true); Pad.seen(); };
Pad.seen = () => { if (UI.cur === 'setup' && !Net.m) Pad.sides(); if (UI.cur === 'pad') Pad.draw(); if (G.mode === '2p') Pad.labels(); };
Pad.toast = (t, ms = 2200) => { const e = $('#toast'); e.textContent = t; e.className = 'go'; clearTimeout(Pad.tt); Pad.tt = setTimeout(() => { e.className = ''; }, ms); };
const padLb = s => { const b = Pad.bind(), o = {}; for (const [a] of PACT) o[a] = Pad.name(s, b[a]); for (const a in CHORD) o[CHORD[a]] = o.sk + '+' + o[a]; return o; };
/* the button names for control set i, for whatever that player is holding */
Pad.lb = i => { if (G.mode === '2p') { const w = Pad.who(i, false); return w.k < 0 || (w.pads.length && Pad.dev === 'pad') ? padLb(w.pads[0]) : KEYLBL[w.k]; } return Pad.dev === 'pad' ? padLb(Pad.cur) : R.touch ? TLBL : KEYLBL[0]; };
Pad.labels = () => {
  [0, 1].forEach(i => { const L = Pad.lb(i); for (const li of $$('#sk' + i + ' li')) li.firstElementChild.textContent = R.touch && Pad.dev !== 'pad' ? '' : L[li.dataset.k]; });
  const e = document.activeElement, id = e && e.id; if (UI.cur === 'setup') { UI.setup(); const n = id && $('#' + id); if (n) n.focus({ preventScroll: true }); } if (UI.cur === 'pause') UI.moves(); if (UI.cur === 'pad') Pad.draw(); Pad.help();
};
Pad.help = () => {
  const k = $('#keys'), n = k.nextElementSibling; if (!Pad.h0) Pad.h0 = [k.innerHTML, n.textContent]; if (Pad.dev !== 'pad') { if (k.innerHTML !== Pad.h0[0]) { k.innerHTML = Pad.h0[0]; n.textContent = Pad.h0[1]; } return; } const L = Pad.lb(0);
  k.innerHTML = [['Stick', 'Move. The D-pad works too'], [L.l, 'Light attack'], [L.h, 'Heavy, or launch after a light'], [L.g, 'Guard (hold)'], [L.d, 'Dash, hold to run'], [L.j, 'Jump'], [L.c, 'Charge aura (hold)'], [L.s1, 'First skill'], [L.s2, 'Second skill'], [L.s3, 'Third skill'], [L.u, 'Realm, at three full bars'], [L.a, 'Awaken, at full gold gauge']].map(([a, b]) => `<kbd>${esc(a)}</kbd><i></i><span>${b}</span>`).join(''); n.textContent = `Hold ${L.sk} and your attack buttons become skills. You can change every button.`;
};
/* two players: say who has which controls */
Pad.sides = () => {
  const two = G.mode === '2p', n = Pad.live().length, b = $('#swp'); b.hidden = !two || !n; if (!two) return; const nm = i => { const w = Pad.who(i, false); return w.k < 0 || w.pads.length ? n > 1 ? (Opt.swap ? 1 - i : i) ? 'second controller' : 'first controller' : 'controller' : n ? 'keyboard' : i ? 'arrows and number pad' : 'keyboard, left side'; };
  txt($('#nmsg'), `Player 1: ${nm(0)}. Player 2: ${nm(1)}.` + (n || R.touch ? '' : ' Got a controller? Press any button on it.'));
};
addEventListener('keydown', () => Pad.off('key'), true); addEventListener('pointerdown', e => Pad.off(e.pointerType === 'touch' ? 'touch' : 'key'), true);

/* ---------------- the controller screen ---------------- */
Pad.open = () => { Pad.from = [UI.cur, UI.prev]; UI.screen('pad'); Pad.draw(); };
Pad.leave = () => { Pad.cap = null; const [c, p] = Pad.from || ['title', null]; UI.screen(c || 'title'); UI.prev = p; if (c === 'setup' && !Net.m) { UI.setup(); } if (c === 'pause') UI.moves(); };
Pad.draw = () => {
  const L = Pad.live(), s = Pad.cur || L[0] || null, b = Pad.bind(), e = document.activeElement, f = e && e.dataset && e.dataset.bind, o = padLb(s);
  txt($('#pst'), Pad.cap ? 'Now press the button you want on your controller. Esc cancels.' : !L.length ? 'No controller yet. Plug it in or pair it with Bluetooth, then press any button on it.' : L.length > 1 ? L.length + ' controllers connected.' : 'Controller connected.');
  $('#plist').innerHTML = PACT.map(([a, n]) => `<button type="button" id="bd${a}" data-bind="${a}"${L.length ? '' : ' disabled'}><span>${n}</span><kbd>${Pad.cap === a ? '…' : esc(Pad.name(s, b[a]))}</kbd></button>`).join('');
  $('#pskl').innerHTML = [['s1', 'First skill'], ['s2', 'Second skill'], ['s3', 'Third skill'], ['u', 'Realm']].map(([k, n]) => `<div><span>${n}</span><kbd>${esc(o[k])}</kbd></div>`).join(''); $('#rum').checked = Opt.rum !== false; if (f) Pad.focus($('#bd' + f));
};
Pad.ask = a => { Pad.cap = a; Pad.free = false; Pad.draw(); };
Pad.catch = (s, hit) => {
  if (!Pad.free) { if (!Pad.live().some(q => q.raw.some(Boolean))) Pad.free = true; return; } const k = hit.findIndex((v, i) => v && !(s.std && (i === 9 || i > 11))); if (hit[9] && s.std) { Pad.cap = null; Pad.draw(); return; } if (k < 0) return;
  const b = Object.assign({}, Pad.bind()), a = Pad.cap, o = PACT.map(q => q[0]).find(q => b[q] === k); if (o) b[o] = b[a]; b[a] = k; Opt.pad = b; save(); Pad.cap = null; Pad.scr = performance.now(); Snd.play('ok'); Pad.labels(); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; if (d.pad) Pad.open(); else if (d.unpad) Pad.leave(); else if (d.bind) Pad.ask(d.bind); else if (d.padreset) { Opt.pad = null; save(); Pad.labels(); if (Pad.dev !== 'pad') Pad.draw(); } else if (d.swap) { Opt.swap = !Opt.swap; save(); Pad.labels(); Pad.sides(); $('#swp').focus({ preventScroll: true }); }
});

/* ---------------- vibration ---------------- */
Pad.rumble = x => {
  if (Opt.rum === false || x < .16 || Pad.dev !== 'pad') return; const now = performance.now(), r = Pad.ru; if (now < r.t && x <= r.x) return; r.x = x; const ms = 50 + Math.min(1, x) * 190; r.t = now + ms * .7;
  for (const p of Pad.list()) { const s = Pad.ps[p.index], v = p.vibrationActuator; if (!s || !s.awake || now - s.last > 20000 || !v || !v.playEffect) continue; try { const q = v.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: Math.min(1, x * 1.1), weakMagnitude: Math.min(1, x * .8) }); if (q && q.catch) q.catch(() => { /* no motors */ }); } catch (e) { /* not supported */ } }
};
Pad.start = () => { if (Pad.iv) return; Pad.iv = setInterval(Pad.poll, 8); };
addEventListener('gamepadconnected', Pad.start);
