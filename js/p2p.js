'use strict';
/* The hosted game's own room: a straight line between two devices.
   A small public service (PeerJS) only introduces the two sides to each other, using the code in the invite
   link. After that every press goes directly from one device to the other. net.js talks to this through the
   same few calls it uses for the room on claude.ai: presence, peers, onPeers, onConnection. */
const P2P = { id: 'p' + nkey() + nkey(), code: '', join: '', peer: null, conn: null, fast: null, mine: {}, far: null, seq: 0, up: false, relay: false, st: 'wait', subs: [], lines: [], list: null, tries: 0, gen: 0, sentAt: 0, late: 0 };
Net.own = P2P;
const PC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', PRE = 'shura-break-1v1-';
P2P.fresh = () => { const a = new Uint8Array(6); crypto.getRandomValues(a); return [...a].map(x => PC[x & 31]).join(''); };
P2P.clean = s => { const m = String(s || '').toUpperCase().replace(/^.*#JOIN=/s, '').replace(/[^A-Z0-9]/g, ''); return m.length === 6 && [...m].every(c => PC.includes(c)) ? m : ''; };
P2P.link = () => location.href.split('#')[0] + '#join=' + P2P.code;
P2P.opt = () => Object.assign({ debug: 0, config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }] } }, window.P2P_OPT || {});

/* ---------------- the calls net.js makes ---------------- */
P2P.room = async () => {
  if (!window.RTCPeerConnection) return null;
  if (!window.Peer) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  P2P.open(); setInterval(P2P.beat, 250);
  return { presence: o => { Object.assign(P2P.mine, o); P2P.push(); }, peers: P2P.peers, onPeers: f => { P2P.subs.push(f); f(P2P.peers()); }, onConnection: f => { P2P.lines.push(f); f(true); } };
};
P2P.peers = () => P2P.list = P2P.list || [{ peer: P2P.id, sameTab: true, isMe: true, kind: 'viewer', presence: P2P.mine }, ...P2P.seen() ? [{ peer: P2P.far.id, sameTab: false, isMe: false, kind: 'viewer', presence: P2P.far.p }] : []];
/* a friend whose line has just dropped still counts during a match: net.js decides how long to wait for them */
P2P.seen = () => !!(P2P.far && P2P.far.p && (P2P.up || Net.m));
P2P.tell = () => { P2P.list = null; for (const f of P2P.subs) f(P2P.peers()); Net.ps = null; Net.ui(); P2P.draw(); };

/* ---------------- finding each other ---------------- */
P2P.open = () => {
  const g = ++P2P.gen, guest = P2P.join; P2P.drop(); if (P2P.peer) { P2P.peer.destroy(); P2P.peer = null; } P2P.st = guest ? 'call' : 'wait'; P2P.ok = false;
  if (!guest) { if (!P2P.code) { let c = ''; try { c = P2P.clean(localStorage.getItem('shura-break-code')); } catch (e) { /* private mode */ } P2P.code = c || P2P.fresh(); P2P.keep(); } }
  const p = P2P.peer = guest ? new Peer(P2P.opt()) : new Peer(PRE + P2P.code, P2P.opt()), live = () => g === P2P.gen && p === P2P.peer; P2P.tell();
  const again = ms => { clearTimeout(P2P.rt); P2P.rt = setTimeout(() => { if (!live()) return; if (p.destroyed) P2P.open(); else if (p.disconnected) p.reconnect(); }, ms); };
  p.on('open', () => { if (!live()) return; P2P.ok = true; P2P.tries = 0; if (guest) { if (!P2P.up) P2P.call(); } else P2P.st = P2P.up ? 'on' : 'ready'; P2P.tell(); });
  p.on('connection', c => { if (live() && !guest) P2P.take(c, c.metadata && c.metadata.me); else c.close(); });
  p.on('disconnected', () => { if (!live()) return; P2P.ok = false; again(Math.min(15000, 1000 * 2 ** P2P.tries++)); P2P.tell(); });
  p.on('error', e => {
    if (!live()) return; const t = e && e.type; if (t === 'peer-unavailable') { P2P.st = 'away'; P2P.drop(); P2P.redial(P2P.home ? 900 : 2500); P2P.tell(); return; }
    if (t === 'unavailable-id') { if (++P2P.tries > 10) { P2P.code = P2P.fresh(); P2P.tries = 0; } again(1500); return; }      // just reloaded, or open in another tab
    if (t === 'browser-incompatible') { P2P.st = 'none'; P2P.tell(); return; }
    if (t !== 'webrtc') { P2P.ok = false; if (!P2P.up) P2P.st = 'off'; again(Math.min(15000, 1500 * 2 ** P2P.tries++)); P2P.tell(); }
  });
};
P2P.keep = () => { try { localStorage.setItem('shura-break-code', P2P.code); } catch (e) { /* private mode: the link lasts until the page closes */ } };
P2P.call = () => { const p = P2P.peer; if (!P2P.join || P2P.up || !p || p.destroyed || !p.open) return; if (P2P.st !== 'away') P2P.st = 'call'; const c = p.connect(PRE + P2P.join, { reliable: false, serialization: 'raw', metadata: { me: P2P.id } }); if (c) P2P.take(c, ''); P2P.redial(12000); };
P2P.redial = ms => { clearTimeout(P2P.ct); if (P2P.join) P2P.ct = setTimeout(() => { if (!P2P.up) { if (P2P.st === 'call') P2P.st = 'slow'; P2P.drop(); P2P.call(); P2P.tell(); } }, ms); };

/* ---------------- the line itself ---------------- */
const idOk = s => typeof s === 'string' && /^p[\w-]{16}$/.test(s) && s !== P2P.id;
P2P.take = (c, who) => {
  if (!P2P.join) {      // one friend at a time; the same one may come back on a new line
    if (!idOk(who)) { c.close(); return; } if (P2P.up && P2P.far.id !== who && performance.now() - P2P.far.at < 5000) { c.on('open', () => { c.send('{"full":1}'); setTimeout(() => c.close(), 500); }); return; }
    P2P.drop();
  }
  P2P.conn = c; const mine = () => P2P.conn === c;
  c.on('open', () => {
    if (!mine()) { c.close(); return; } let f = null;
    try { f = c.peerConnection.createDataChannel('fast', { negotiated: true, id: 50, ordered: false, maxRetransmits: 0 }); f.onopen = () => { if (mine()) P2P.fast = f; }; f.onclose = () => { if (P2P.fast === f) P2P.fast = null; }; f.onmessage = e => { if (mine()) P2P.hear(e.data); }; } catch (e) { /* the first channel does the same job, a little slower */ }
    clearTimeout(P2P.ct); P2P.push(true);
  });
  c.on('data', d => { if (mine()) P2P.hear(d); }); c.on('close', () => { if (mine()) P2P.lost(); }); c.on('error', () => { if (mine()) P2P.lost(); });
};
P2P.drop = () => { const c = P2P.conn; P2P.conn = P2P.fast = null; P2P.up = false; if (c) try { c.close(); } catch (e) { /* already gone */ } };
P2P.lost = () => { P2P.drop(); P2P.st = P2P.join ? 'call' : P2P.ok ? 'ready' : 'wait'; if (P2P.join) P2P.redial(400); P2P.tell(); };
/* everything that arrives is somebody else's data: short, well-formed and newer than the last, or ignored */
P2P.hear = s => {
  if (typeof s !== 'string' || s.length > 9000) return; let o; try { o = JSON.parse(s); } catch (e) { return; } if (!o || typeof o !== 'object') return;
  if (o.full) { P2P.st = 'full'; P2P.drop(); P2P.redial(8000); P2P.tell(); return; } if (o.bye) { P2P.far = null; P2P.lost(); if (Net.m) Net.end(Net.m.nick + ' left the match.'); return; }
  if (!idOk(o.id) || typeof o.q !== 'number' || !o.p || typeof o.p !== 'object') return; if (!P2P.join && P2P.conn.metadata && P2P.conn.metadata.me !== o.id) return;
  const now = performance.now(), had = P2P.far && P2P.far.id === o.id, up = P2P.up; if (!had) P2P.far = { id: o.id, q: -1, p: null, at: 0 }; if (o.q <= P2P.far.q) return;
  P2P.far.q = o.q; P2P.far.p = o.p; P2P.far.at = now; P2P.up = true; P2P.list = null; if (!up || !had) { P2P.st = 'on'; P2P.route(); P2P.tell(); }
};
/* Send what net.js last gave us: at most once every 14 ms, always the newest. Nothing is resent, because the next message carries it all again. */
P2P.push = force => {
  const c = P2P.conn; if (!c || !c.open) return; const now = performance.now(), w = 14 - (now - P2P.sentAt); if (w > 1 && !force) { if (!P2P.late) P2P.late = setTimeout(() => { P2P.late = 0; P2P.push(true); }, w); return; }
  P2P.sentAt = now; const s = JSON.stringify({ id: P2P.id, q: ++P2P.seq, p: P2P.mine }), f = P2P.fast; try { if (f && f.readyState === 'open') { if (f.bufferedAmount < 20000) f.send(s); } else c.send(s); } catch (e) { /* closing: the line is watched below */ }
};
P2P.beat = () => {
  const now = performance.now(), nap = now - (P2P.bt || now) > 2000; P2P.bt = now; if (nap && P2P.far) P2P.far.at = now; if (now - P2P.sentAt > 220) P2P.push(true);
  if (P2P.up && P2P.far && !document.hidden && now - P2P.far.at > (P2P.far.p.sb && P2P.far.p.sb.b ? 60000 : 5000)) P2P.lost();
};
/* straight there, or through a relay? */
P2P.route = async () => {
  const c = P2P.conn; await new Promise(r => setTimeout(r, 1200)); if (!c || P2P.conn !== c || !c.peerConnection) return;
  try { const s = await c.peerConnection.getStats(), m = new Map(); s.forEach(x => m.set(x.id, x)); let pr = null; for (const x of m.values()) if (x.type === 'transport' && x.selectedCandidatePairId) pr = m.get(x.selectedCandidatePairId); if (!pr) for (const x of m.values()) if (x.type === 'candidate-pair' && x.nominated && x.state === 'succeeded') pr = x; P2P.relay = !!pr && [pr.localCandidateId, pr.remoteCandidateId].some(i => (m.get(i) || {}).candidateType === 'relay'); } catch (e) { P2P.relay = false; } P2P.tell();
};
addEventListener('pagehide', () => { const c = P2P.conn; if (c && c.open) try { c.send('{"bye":1}'); } catch (e) { /* closing anyway */ } });

/* ---------------- what the online screen says ---------------- */
P2P.say = n => {
  const s = P2P.st; if (s === 'none') return 'This browser cannot connect to another device. Try Chrome, Edge, Firefox or Safari.';
  if (P2P.up) return (n ? 'Press Fight. The match starts when you have both pressed it.' : 'Your friend is connected. They need to choose Online 1v1 too.') + (P2P.relay ? ' Your networks would not connect directly, so expect some lag. Another Wi-Fi or a phone hotspot may fix it.' : '');
  if (P2P.join) return s === 'away' ? 'Your friend does not have the game open right now. Still trying.' : s === 'full' ? 'Your friend is already playing someone. Still trying.' : s === 'slow' ? 'This is taking a while. One of your networks may be blocking it. Still trying.' : s === 'off' ? 'The matchmaking service is not answering. Still trying.' : 'Connecting to your friend.';
  return s === 'ready' ? 'Send your friend the link. They show up here when they open it.' : s === 'off' ? 'The matchmaking service is not answering. Still trying.' : 'Getting your link ready.';
};
P2P.draw = () => {
  const b = $('#p2p'); if (!b) return; $('#phost').hidden = !!P2P.join; $('#pguest').hidden = !P2P.join; const l = $('#plink'), u = P2P.code && !P2P.join ? P2P.link() : ''; if (l.value !== u) l.value = u; $('#pcopy').disabled = !P2P.ok && !P2P.up; txt($('#pcode'), P2P.code);
};
/* a match made by the server (ladder.js): meet once under a throwaway code, then go back to my own link */
P2P.quick = m => { if (!P2P.home) P2P.home = { code: P2P.code, join: P2P.join }; P2P.join = m.host ? '' : m.code; P2P.code = m.host ? m.code : P2P.home.code; P2P.far = null; P2P.tries = 0; clearTimeout(P2P.ct); if (Net.room) P2P.open(); };
P2P.back = () => { const h = P2P.home, c = P2P.conn; if (!h) return; P2P.home = null; if (c && c.open) try { c.send('{"bye":1}'); } catch (e) { /* closing */ } P2P.code = h.code; P2P.join = h.join; P2P.up = false; P2P.far = null; P2P.tries = 0; clearTimeout(P2P.ct); const g = ++P2P.gen; setTimeout(() => { if (g === P2P.gen && Net.room) P2P.open(); }, 350); };
P2P.go = code => { if (Net.m) return; P2P.join = code; P2P.far = null; P2P.tries = 0; history.replaceState(null, '', location.href.split('#')[0] + (code ? '#join=' + code : '')); if (Net.room) P2P.open(); };
{
  const h = $$('#nhow')[0], st = document.createElement('style'); st.textContent = '#p2p label{display:grid;gap:4px;color:var(--dim)}#p2p input{-webkit-user-select:text;user-select:text;width:100%;min-width:0;min-height:48px;padding:0 12px;background:#151a22;border:0;border-bottom:3px solid var(--red);border-radius:0;color:var(--pap);font:600 18px/1 var(--cond)}#p2p .row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end}#p2p button{min-height:48px;padding:0 18px;background:var(--pap);color:#160402;font:400 20px/1 var(--dis)}#p2p button:disabled{opacity:.45}#p2p button.quiet{background:none;color:var(--dim);padding:0;font:600 17px/1.3 var(--cond);text-decoration:underline;text-underline-offset:3px}#p2p form{margin-top:18px}#pjoin{text-transform:uppercase}#p2p p{margin:8px 0 0}#pcode{color:var(--pap);letter-spacing:.08em}#perr{color:#ff8a6b}@media(max-width:700px){#online .sheet>div:last-child{padding-right:0!important}}';
  document.head.append(st);
  h.innerHTML = '<div id="p2p"><div id="phost"><h3>Get your friend in</h3><div class="row"><label for="plink">Your invite link<input id="plink" type="text" readonly></label><button type="button" id="pcopy">Copy</button></div><p>Or tell them this code: <b id="pcode"></b></p><button type="button" class="quiet" id="pnew">Change my link</button><form id="pform"><div class="row"><label for="pjoin">Got a code from your friend?<input id="pjoin" type="text" maxlength="120" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="6 letters and numbers"></label><button type="submit">Join</button></div><p id="perr" role="alert"></p></form></div><div id="pguest" hidden><h3>Joining your friend</h3><p>Keep this page open. Your friend needs the game open on the Online 1v1 screen.</p><button type="button" class="quiet" id="pown">Make my own link instead</button></div></div>';
  $('#ntip').textContent = 'You each play on your own device, connected straight to each other, so only send the link to people you know. The fight cannot be paused.';
  $('#pcopy').addEventListener('click', async () => {
    const u = P2P.link(), b = $('#pcopy'), say = s => { b.textContent = s; clearTimeout(P2P.cp); P2P.cp = setTimeout(() => { b.textContent = 'Copy'; }, 1800); };
    if (R.touch && navigator.share) { try { await navigator.share({ title: 'Shura Break', text: 'Fight me in Shura Break', url: u }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(u); say('Copied'); } catch (e) { const l = $('#plink'); l.focus(); l.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) { ok = false; } say(ok ? 'Copied' : 'Press Ctrl+C'); }
  });
  $('#plink').addEventListener('focus', e => e.target.select()); $('#pown').addEventListener('click', () => P2P.go(''));
  $('#pnew').addEventListener('click', () => { P2P.code = P2P.fresh(); P2P.keep(); P2P.go(''); });
  $('#pjoin').addEventListener('keydown', e => { if (e.key === 'Enter') e.stopPropagation(); });      // the game would take the focus away before the form is sent
  $('#pform').addEventListener('submit', e => { e.preventDefault(); const c = P2P.clean($('#pjoin').value); txt($('#perr'), !c ? 'That code does not look right. It is 6 letters and numbers.' : c === P2P.code ? 'That is your own code. Send it to your friend.' : ''); if (c && c !== P2P.code) { $('#pjoin').blur(); P2P.go(c); } });
  /* opened from an invite link: straight to the online screen */
  const inv = () => { const c = /^#join=/i.test(location.hash) && P2P.clean(location.hash); if (!c || c === P2P.join) return; P2P.join = c; if (Net.room) P2P.open(); const t = setInterval(() => { if (!window.ready) return; if (UI.cur === 'title') { clearInterval(t); Net.start(); } else if (UI.cur === 'online') clearInterval(t); }, 100); };
  addEventListener('hashchange', () => { if (!Net.m) inv(); }); inv();
}
