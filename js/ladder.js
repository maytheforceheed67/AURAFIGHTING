'use strict';
/* Ranked play for the hosted game: finds an opponent through a small server (server/), hands the two devices over to
   p2p.js, reports how the fight ended, and shows the leaderboard. The fight itself never goes through the server. */
const Q = { url: window.LADDER_URL || 'https://shura-break-server-eero.onrender.com', st: '', m: null, key: '', me: null, t0: 0, last: 0, msg: '', fails: 0, up: false, gen: 0, line: 0, fights: 0, res: '', pat: 100, bad: false, m0: 0 };      // pat: how many seconds to wait for a sleeping server
try { Q.key = localStorage.getItem('shura-break-key') || ''; } catch (e) { /* private mode: a new account each visit */ }
const nf = n => Number(n).toLocaleString('en-US');

/* ---------------- talking to the server ---------------- */
Q.post = async (path, o, ms = 75000) => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms), late = setTimeout(() => { Q.slow = true; Q.draw(); }, 3500);
  try { const r = await fetch(Q.url + path, { method: 'POST', body: JSON.stringify(o || {}), signal: c.signal }), j = await r.json(); if (!r.ok) throw Object.assign(new Error('server'), { no: j && j.no || 'off' }); Q.up = true; return j; } finally { clearTimeout(t); clearTimeout(late); if (Q.slow) { Q.slow = false; Q.draw(); } }
};
/* an account is made the first time somebody looks for a match; only this browser holds its key */
Q.auth = async () => {
  if (!Q.key) { const j = await Q.post('/join', { name: Opt.nick || '' }); Q.key = j.k; Q.me = j.me; Q.sent = Opt.nick || ''; try { localStorage.setItem('shura-break-key', j.k); } catch (e) { /* private mode */ } }
  else if (Opt.nick && Q.sent !== Opt.nick) { const j = await Q.ask('/name', { name: Opt.nick }); Q.sent = Opt.nick; Q.bad = !!j.bad; if (Q.me) Q.me.n = j.n; }
};
Q.ask = async (path, o, ms) => {
  try { return await Q.post(path, Object.assign({ k: Q.key }, o), ms); } catch (e) { if (e.no === 'who' && path !== '/told' && path !== '/done') { Q.key = ''; Q.me = null; try { localStorage.removeItem('shura-break-key'); } catch (x) { /* private mode */ } await Q.auth(); return Q.post(path, Object.assign({ k: Q.key }, o), ms); } throw e; }
};

/* ---------------- looking for somebody ---------------- */
Q.find = async keep => {
  const g = ++Q.gen; Q.st = 'seek'; Q.m = null; Q.miss = 0; if (!keep) { Q.msg = ''; Q.t0 = performance.now(); Q.fails = 0; } Q.draw(); let first = true, miss = 0; const live = () => g === Q.gen && Q.st === 'seek';
  while (live()) {
    try { await Q.auth(); if (!live()) return; const j = await Q.ask('/find', first ? { v: Net.v, fresh: 1 } : { v: Net.v }); if (!live()) return; first = false; miss = Q.miss = 0; if (j.m) { Q.found(j.m); return; } Q.line = j.line; Q.fights = j.fights; Q.draw(); }
    catch (e) { if (!live()) return; if (e.no === 'ban') { Q.stop('This account cannot play ranked matches.'); return; } if (e.no === 'slow') { Q.stop('Too many tries from your network. Wait a few minutes, then try again.'); return; } if (!miss++) Q.m0 = performance.now(); Q.miss = miss; Q.draw(); if (performance.now() - Q.m0 > Q.pat * 1000) { Q.stop('The matchmaking server is not answering. Try again in a minute, or send a friend your link.'); return; } }
    await new Promise(r => setTimeout(r, miss ? 3000 : 1800));
  }
};
Q.stop = msg => { const was = Q.st; Q.gen++; Q.st = ''; Q.m = null; Q.msg = msg || ''; if (was === 'seek' && Q.key) Q.ask('/stop').catch(() => { /* it forgets us by itself */ }); if (was === 'link') P2P.back(); Q.draw(); };
Q.found = m => {
  if (!m || typeof m.code !== 'string' || !P2P.clean(m.code) || typeof m.id !== 'string') return; m.name = nickOf(m.name); m.r = num(m.r, 0, 1e5, 1000); Q.m = m; Q.st = 'link'; Q.at = performance.now(); Snd.play('gong'); if (document.hidden) { const t = document.title; document.title = 'Opponent found'; document.addEventListener('visibilitychange', () => { document.title = t; }, { once: true }); }
  const g = Q.gen, go = () => { if (g !== Q.gen || Q.st !== 'link') return; if (!Net.open) { G.paused = false; G.title(); Net.start(); } else if (UI.cur !== 'online') UI.screen('online'); Q.draw(); }; Q.draw(); if (Net.open && UI.cur === 'online') go(); else setTimeout(go, 1500);
  Net.init(); P2P.quick(m);
};
/* ten times a second: join up with the opponent, and keep things moving when somebody stops answering */
setInterval(() => {
  const now = performance.now(), m = Net.m;
  if (Q.st === 'link' && !m) {
    const p = Net.open && Net.list && Net.list[0]; if (p && !p.old && !p.busy && !Net.want) Net.ask(p.peer);
    if (now - Q.at > 24000) { const id = Q.m.id, n = Q.m.name; Q.ask('/fail', { m: id }).catch(() => { /* not important */ }); P2P.back(); if (++Q.fails >= 3) { Q.st = ''; Q.stop('Three opponents in a row could not be reached. Your network may be blocking direct connections. Try another Wi-Fi or a phone hotspot.'); } else { Q.msg = `Could not connect to ${n}. Looking again.`; Q.find(true); } }
  }
  if (m && m.rk && m.scr === 'pick' && m.ready !== m.no && UI.cur === 'setup') { m.pe = m.pe || now + 25000; const s = Math.max(0, Math.ceil((m.pe - now) / 1000)); $('#go').textContent = 'Ready ' + s; if (!s) Net.ready(); } else if (m) m.pe = 0;
  if (Q.st === 'seek' && now - Q.last > 480) { Q.last = now; Q.clock(); }
}, 100);

/* ---------------- a ranked fight, start to finish ---------------- */
{
  const match = Net.match, begin = Net.begin, over = Net.over, end = Net.end, close = Net.close; let ending = false;
  Net.match = (p, q) => { const k = Q.st === 'link' && Q.m; match(p, k ? Object.assign({}, q, { n: k.name }) : q); if (k && Net.m) { Net.m.rk = k; Q.st = 'on'; Q.fails = 0; Q.res = ''; Net.ui(); } Q.draw(); };
  Net.begin = () => { begin(); const m = Net.m; if (!m || !m.rk) return; const o = { m: m.rk.id, no: m.game, f: m.pick }; Q.res = ''; const go = n => Q.ask('/go', o, 15000).catch(e => { if (n && !e.no) setTimeout(() => go(n - 1), 1500); }); go(4); };
  Net.over = () => { const m = Net.m, no = m.game, won = G.f[m.me].wins > G.f[1 - m.me].wins; over(); if (m.rk) Q.report(m.rk, no, won ? 'w' : 'l'); };
  Net.end = msg => { const m = Net.m; ending = true; if (m && m.rk && Net.on) Q.report(m.rk, m.game, 'x'); const early = m && m.rk && !m.game;
    if (m && m.rk && UI.cur === 'over') { Net.gone = m.tk; ending = false; Net.close(); G.mode = 'cpu'; $('#over').classList.add('left'); txt($('#omsg'), msg); Q.say(Q.res); Pad.focus($('#nx')); return; }      // they left the result screen: I can still read mine
    try { end(msg); } finally { ending = false; } if (early) { Q.msg = msg + ' Looking again.'; Q.t0 = performance.now(); Q.find(true); } };
  Net.close = () => { const m = Net.m, k = m && m.rk; if (k && Net.on && !ending) Q.report(k, m.game, 'l'); close(); if (k || Q.st === 'link' && !Net.open && Q.left) { Q.st = Q.st === 'on' ? '' : Q.st; P2P.back(); } Q.draw(); };
  addEventListener('pagehide', () => { const m = Net.m; try { if (m && m.rk && Net.on) navigator.sendBeacon(Q.url + '/done', JSON.stringify({ k: Q.key, m: m.rk.id, no: m.game, res: 'l' })); else if (Q.st === 'seek') navigator.sendBeacon(Q.url + '/stop', JSON.stringify({ k: Q.key })); } catch (e) { /* closing anyway */ } });
}
const WHY = { same: 'You are both on the same network, so this one does not count for points.', often: 'You two have already played 3 counted matches today, so this one does not count.', short: 'That was too short to count for points.', off: 'Scores are offline right now, so no points moved.' };
Q.words = d => d.how === 'void' ? 'The two sides did not agree on the result, so no points moved.' : !d.ranked ? WHY[d.why] || WHY.off : `${d.d < 0 ? '−' : '+'}${Math.abs(d.d)} points. You are at ${nf(d.r)}${d.rank ? ', rank ' + nf(d.rank) : ''}.`;
Q.report = async (k, no, res) => {
  Q.say('Adding up the points.'); const o = { m: k.id, no }, t = performance.now(); let j = null;
  for (let i = 0; performance.now() - t < 60000; i++) { try { j = await Q.ask(i && Q.told ? '/told' : '/done', i && Q.told ? o : Object.assign({ res }, o), 15000); Q.told = true; if (j.done) break; } catch (e) { if (e.no && e.no !== 'off') { j = null; break; } } await new Promise(r => setTimeout(r, 2000)); }
  Q.told = false; const d = j && j.done, s = d ? Q.words(d) : WHY.off; if (d && d.ranked) { k.mine = d.r; Q.me = Object.assign(Q.me || {}, { r: d.r, k: d.rank }); } Q.say(s); if (UI.cur !== 'over') { if (Q.st !== 'seek' && Q.st !== 'link') Q.msg = s; if (res !== 'l') Pad.toast(s, 5000); } Q.draw();
};
Q.say = s => { Q.res = s; const e = $('#rres'); if (e) txt(e, Net.m && Net.m.rk || $('#over').classList.contains('left') ? s : ''); };

/* ---------------- the leaderboard ---------------- */
Q.board = async () => {
  UI.screen('board'); const st = $('#bst'), ul = $('#blist'), g = Q.bg = (Q.bg || 0) + 1; txt(st, 'Loading'); const t = setTimeout(() => { if (g === Q.bg) txt(st, 'Waking the server. The first visit in a while takes up to a minute.'); }, 3500);
  try {
    let j = null; for (const t0 = performance.now(); !j;) { try { j = await (Q.key ? Q.ask('/board') : Q.post('/board')); } catch (e) { if (g !== Q.bg || UI.cur !== 'board' || performance.now() - t0 > Q.pat * 1000) throw e; await new Promise(r => setTimeout(r, 3000)); } } if (g !== Q.bg) return; ul.textContent = ''; Q.me = j.me || Q.me; const me = j.me, rows = Array.isArray(j.top) ? j.top.slice(0, 50) : [], seen = me && rows.some(p => p.u === me.u);
    const el = (n, c, s) => { const e = document.createElement(n); e.className = c; if (s !== undefined) e.textContent = s; return e; }, row = p => { const li = el('li', me && p.u === me.u ? 'me' : ''), th = Object.hasOwn(CHARS, p.f || '') && UI.th[p.f + '0'], im = el('img', 'bf'); im.alt = ''; if (th) im.src = th; else im.style.visibility = 'hidden'; li.append(el('b', 'bk', nf(p.k)), im, el('span', 'bn', nickOf(p.n)), el('span', 'bw', `${nf(p.w)} won, ${nf(p.l)} lost`), el('span', 'br', nf(p.r))); return li; };
    for (const p of rows) ul.append(row(p)); if (me && me.k && !seen) { const li = row(me); li.classList.add('far'); ul.append(li); }
    txt(st, !rows.length ? 'Nobody has finished a ranked match yet. Win one and you are first.' : me && me.k ? `You are rank ${nf(me.k)} of ${nf(j.n)}.` : `${nf(j.n)} ${j.n === 1 ? 'player' : 'players'} so far. Finish a ranked match to get on it.`);
  } catch (e) { if (g === Q.bg) txt(st, 'The leaderboard is not answering right now. Try again in a minute.'); } finally { clearTimeout(t); }
};

/* ---------------- on screen ---------------- */
Q.clock = () => { const s = Math.floor((performance.now() - Q.t0) / 1000), c = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); txt($('#qc'), c); txt($('#pill span'), 'Looking for an opponent ' + c); };
Q.draw = () => {
  const b = document.body, f = $('#qf'); if (!f) return; const seek = Q.st === 'seek', link = Q.st === 'link'; b.classList.toggle('seeking', seek || link); b.classList.toggle('linking', link); b.classList.toggle('ranked', !!(Net.m && Net.m.rk));
  if (seek) Q.clock(); txt($('#qh'), link ? 'Opponent found' : 'Looking for an opponent'); if (link) { txt($('#qc'), ''); txt($('#pill span'), 'Opponent found: ' + Q.m.name); }
  const w = (Q.slow || Q.miss) && !Q.up ? 'Waking the server. The first match in a while takes up to a minute.' : seek && Q.miss ? 'Lost the matchmaking server for a moment. Still trying.' : link ? `${Q.m.name}, ${nf(Q.m.r)} points. Connecting your devices.` : (Q.msg ? Q.msg + ' ' : '') + (Q.up ? Q.line > 0 ? 'Somebody is waiting too. Checking who fits.' : Q.fights > 0 ? `Nobody else is waiting. ${Q.fights} ${Q.fights === 1 ? 'match is' : 'matches are'} going on, so somebody may be free soon.` : 'Nobody else is waiting yet. We keep looking while you play.' : 'Connecting.');
  txt($('#qw'), w); txt($('#qs'), Q.msg || (Q.bad && Q.me ? `That name is not allowed, so you are ${Q.me.n} for now.` : Q.me && Q.me.w + Q.me.l || Q.me && Q.me.k ? `You have ${nf(Q.me.r)} points${Q.me.k ? ', rank ' + nf(Q.me.k) : ''}.` : 'Ranked. You start with 1,000 points and win or lose some each match.'));
};
Q.cpu = () => { Net.close(); G.title(); G.setup('cpu'); };
{
  const st = document.createElement('style'); st.textContent = '#title .menu{grid-template-columns:auto auto;justify-content:start}@media(min-height:561px){#title .menu>*{grid-column:1/-1}#title .menu #b6{grid-column:1}#title .menu #b8{grid-column:2}}@media(max-height:560px) and (min-width:700px){#title .menu{grid-template-columns:auto auto auto}#title .menu #b1{grid-column:1/-1;justify-self:start}}#quick{margin-top:18px}#qf{width:100%;padding:0 20px}#quick p{margin:10px 0 0;color:var(--dim)}#seek{display:none;grid-column:1/-1;max-width:560px}#seek h2{margin-bottom:6px}#qc{font:400 54px/1.1 var(--dis);color:var(--red);min-height:60px;font-variant-numeric:tabular-nums}#seek .row,#board .row{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:20px}#qw{min-height:2.7em;font-size:20px}.seeking #online .sheet>div:not(#seek){display:none}.seeking #seek{display:block}.linking #seek .row{visibility:hidden}#pill{position:fixed;z-index:25;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);display:none;align-items:center;gap:14px;padding:4px 6px 4px 18px;background:rgba(10,13,18,.92);font-size:18px;white-space:nowrap;font-variant-numeric:tabular-nums}#pill button{min-height:44px;padding:0 14px;background:#2c3442;font:700 italic 18px/1 var(--cond)}.seeking #pill{display:flex}.seeking:has(#online.on) #pill{display:none}.linking #pill{background:var(--pap);color:#160402;padding:12px 20px}.linking #pill button{display:none}@media(pointer:coarse) and (orientation:portrait){#pill{bottom:auto;top:calc(max(12px,env(safe-area-inset-top)) + 236px)}}body:has(.screen.on) #pill{bottom:auto;top:max(12px,env(safe-area-inset-top))}body:has(#title.on) #pill{top:auto;left:auto;right:max(14px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));transform:none}@media(max-width:560px){body:has(.screen.on:not(#title)) #pill{left:12px;transform:none;padding-left:12px;gap:10px;font-size:17px}#seek .fb,#board .fb{padding:0 30px;font-size:27px}}#rres{min-height:1.35em}#over:not(.x) #rres:empty{display:none}#nx{display:none}.ranked #nx,#over.left #nx{display:block}#over.left #rm,#over.left [data-setup]{display:none}#board{background:rgba(6,9,14,.9);display:grid;place-items:start center;padding:clamp(16px,5vh,48px) 18px;overflow:auto}#board .in{width:min(760px,100%)}#board h2{font:400 clamp(38px,5vw,58px)/1 var(--dis);margin:0 60px 10px 0}#bst{font-size:20px;min-height:1.35em}#blist{list-style:none;margin:18px 0 0;padding:0 0 30px}#blist li{display:grid;grid-template-columns:52px 44px minmax(0,1fr) auto 76px;gap:0 12px;align-items:center;min-height:54px;padding:4px 14px 4px 6px;border-bottom:1px solid #2a3039;font-size:19px}#blist .bk{font:400 24px/1 var(--dis);text-align:right}#blist .bf{width:44px;height:44px;object-fit:cover;background:#222a35;clip-path:polygon(12% 0,100% 0,88% 100%,0 100%)}#blist .bn{font:400 23px/1.15 var(--dis);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#blist .bw{color:var(--dim);font-variant-numeric:tabular-nums}#blist .br{font:700 24px/1 var(--cond);text-align:right;font-variant-numeric:tabular-nums}#blist li:nth-child(-n+3) .bk{color:#ff8259}#blist .me{background:var(--pap);color:#160402}#blist .me .bw,#blist .me .bk{color:#160402}#blist .far{margin-top:14px}@media(max-width:560px){#blist li{grid-template-columns:38px 40px minmax(0,1fr) 62px;padding-right:8px;gap:0 9px}#blist .bw{grid-column:3;grid-row:2;font-size:16px}#blist .bn{align-self:end}#blist .bk,#blist .bf,#blist .br{grid-row:1/3}}';
  document.head.append(st); const mk = (h, at, how) => at.insertAdjacentHTML(how, h);
  mk('<button type="button" id="b8" data-board="1">Leaderboard</button>', $('#b6'), 'afterend');
  const L = $('#online .sheet').children, nk = $('#nick').closest('label'), h = L[1]; $('#nick').removeAttribute('data-first'); nk.firstChild.textContent = 'Your name, as other players see it';
  mk('<div id="quick"><button type="button" class="fb" id="qf" data-quick="1" data-first>Find a match</button><p id="qs" role="status"></p></div>', nk, 'afterend'); mk('<button type="button" class="alt" data-board="1" style="margin:20px 0 0 8px">Leaderboard</button>', L[0], 'beforeend');
  h.prepend($('#nst'), $('#nlist')); mk('<h3>Fight a friend</h3>', h, 'afterbegin'); for (const e of h.querySelectorAll('#phost>h3')) e.remove(); $('#nst').style.margin = '0 0 8px';
  $('#ntip').textContent = 'The fight runs straight between your two devices. It cannot be paused, and a player with the know-how could see your IP address.';
  mk('<div id="seek"><h2 id="qh">Looking for an opponent</h2><div id="qc"></div><p id="qw" role="status"></p><div class="row"><button type="button" class="fb" data-wait="1">Fight the CPU</button><button type="button" class="alt" data-quit="1">Cancel</button></div></div>', $('#online .sheet'), 'beforeend');
  mk('<div id="pill"><span></span><button type="button" data-quit="1">Cancel</button></div>', $('#toast'), 'beforebegin');
  mk('<section class="screen" id="board"><div class="in"><h2>Leaderboard</h2><p id="bst" role="status"></p><div class="row"><button type="button" class="fb" data-quick="1">Find a match</button><button type="button" class="alt" data-unboard="1" data-first>Back</button></div><ol id="blist"></ol></div></section>', $('#online'), 'afterend');
  mk('<p id="rres" role="status"></p>', $('#omsg'), 'afterend'); mk('<button type="button" id="nx" data-next="1">Next opponent</button>', $('#rm'), 'afterend');
  const back = () => { const p = Q.from; Q.bg++; if (p === 'online' && Net.open) { UI.screen('online'); Net.rows = ''; Net.ui(); } else UI.screen('title'); };
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.board) { Q.from = UI.cur; Q.board(); } else if (d.unboard) back(); else if (d.quick) { if (UI.cur !== 'online' || !Net.open) Net.start(); Q.find(); UI.screen('online'); Pad.focus($('#seek [data-wait]')); } else if (d.quit) { Q.stop(); if (UI.cur === 'online') { UI.screen('online'); Net.ui(); } } else if (d.wait) Q.cpu(); else if (d.next) { G.paused = false; G.title(); Net.start(); Q.find(); Pad.focus($('#seek [data-wait]')); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && UI.cur === 'board') { e.stopImmediatePropagation(); back(); } }, true);
  const scr = UI.screen; UI.screen = n => { scr(n); if (n !== 'over' || Net.m) $('#over').classList.remove('left'); if (n === 'over') Q.say(Q.res); if (n === 'online') Q.draw(); };
  Q.draw(); const wake = setInterval(() => { if (!window.ready) return; clearInterval(wake); setTimeout(() => fetch(Q.url + '/health').then(() => { Q.up = true; if (Q.key) Q.ask('/board').then(j => { Q.me = j.me || Q.me; Q.draw(); }, () => { /* shown when it matters */ }); }, () => { /* asleep or offline: said when somebody needs it */ }), 1200); }, 200);
}
