'use strict';
/* Matchmaking and leaderboard for Shura Break.
   The fight itself never passes through here: this server introduces two players, hears how it ended from both of them,
   and works out the points. Waiting players and running matches live in memory; players and finished matches in Postgres. */
const http = require('http'), crypto = require('crypto'), { Pool } = require('pg');
const { RegExpMatcher, englishDataset, englishRecommendedTransformers } = require('obscenity');

const env = process.env, PORT = +env.PORT || 8790, T = +env.TIME_SCALE || 1;      // TIME_SCALE shortens the waits in tests
const START = 1000, FLOOR = 100, SEEK = 7000 * T, GRACE = 20000 * T, SHORT = 12000 * T, OLD = 20 * 60000, PAIRS = 3;
const db = env.DATABASE_URL ? new Pool({ connectionString: env.DATABASE_URL, max: 5, connectionTimeoutMillis: 6000, idleTimeoutMillis: 60000, ssl: /render\.com/.test(env.DATABASE_URL) ? { rejectUnauthorized: false } : false }) : null;
if (db) db.on('error', e => console.error('db', e.message));
const q = (s, a) => db.query(s, a);
const id = n => crypto.randomBytes(n).toString('base64url'), sha = s => crypto.createHash('sha256').update(s).digest('hex'), salt = id(12);

/* ---------------- storage ---------------- */
let ready = false;
const prepare = async () => {
  await q(`create table if not exists players (id text primary key, kh text not null, name text not null, r int not null default ${START}, hi int not null default ${START}, w int not null default 0, l int not null default 0, st int not null default 0, best int not null default 0, f text, ban boolean not null default false, made timestamptz not null default now(), seen timestamptz not null default now())`);
  await q('create index if not exists players_r on players (r desc) where w + l > 0 and not ban');
  await q('create table if not exists games (m text not null, no int not null, a text not null, b text not null, win char(1) not null, how text not null, da int not null, db int not null, at timestamptz not null default now(), primary key (m, no))');
  await q('create index if not exists games_at on games (at)'); await tidy(); ready = true; console.log('storage ready');
};
/* for the owner: REMOVE_PLAYERS is a list of player codes (the "u" that /board gives), taken off the board with their matches at the next start */
const tidy = async () => {
  const u = String(env.REMOVE_PLAYERS || '').split(/[\s,]+/).filter(x => /^[0-9a-f]{10}$/.test(x)); if (!u.length) return;
  const i = (await q("select id from players where substr(encode(sha256(convert_to('u' || id, 'UTF8')), 'hex'), 1, 10) = any($1)", [u])).rows.map(x => x.id); if (!i.length) return;
  await q('delete from games where a = any($1) or b = any($1)', [i]); await q('delete from players where id = any($1)', [i]); console.log('removed players:', i.length);
};
const keep = async () => { for (let n = 0; !ready; n++) { try { await prepare(); } catch (e) { console.error('storage not ready:', e.message); await new Promise(r => setTimeout(r, Math.min(60000, 1500 * 2 ** n))); } } };
if (db) keep();

/* ---------------- names ---------------- */
const bad = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const ronin = () => 'Ronin ' + (1000 + crypto.randomInt(9000));
const clean = s => {
  const n = [...String(typeof s === 'string' ? s : '').normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}\u115f\u1160\u3164\uffa0]/gu, '').replace(/\p{M}{3,}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 14).join('').trim();
  return !n || /^player$/i.test(n) || bad.hasMatch(n) || bad.hasMatch(n.replace(/[^\p{L}\p{N}]/gu, '')) ? '' : n;
};

/* ---------------- who is asking ---------------- */
const who = async k => {
  if (typeof k !== 'string' || !/^[\w-]{12}\.[\w-]{32}$/.test(k)) return null; const [i, s] = k.split('.');
  const p = (await q('select id, kh, name, r, hi, w, l, st, best, ban from players where id = $1', [i])).rows[0]; return p && crypto.timingSafeEqual(Buffer.from(p.kh), Buffer.from(sha(s))) ? p : null;
};
/* so many requests per address and minute; addresses are only kept as a mixed-up number, in memory */
const taps = new Map();
const allow = (ip, what, n, ms) => { const k = what + ip, now = Date.now(), t = taps.get(k); if (!t || now > t.end) { taps.set(k, { n: 1, end: now + ms }); return true; } return ++t.n <= n; };

/* ---------------- matchmaking ---------------- */
const line = new Map(), byP = new Map(), M = new Map(), apart = new Map();      // waiting, player -> match, match -> state, pairs that could not connect
const duo = (a, b) => a < b ? a + b : b + a;
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = () => [...crypto.randomBytes(6)].map(x => CODE[x & 31]).join('');
const pair = me => {
  const now = Date.now(); let best = null, bd = 1e9;
  for (const o of line.values()) {
    if (o.id === me.id || o.v !== me.v || now - o.at > SEEK || (apart.get(duo(o.id, me.id)) || 0) > now) continue;
    const d = Math.abs(o.r - me.r), room = 150 + Math.max(now - o.t0, now - me.t0) / 1000 * 40; if (d <= (line.size <= 3 ? 1e9 : room) && d < bd) { bd = d; best = o; }
  }
  return best;
};
const open = async (a, b) => {
  line.delete(a.id); line.delete(b.id);
  const m = { id: id(9), code: code(), a, b, no: 0, g: null, t: Date.now(), ranked: true, why: '' }; M.set(m.id, m); byP.set(a.id, m); byP.set(b.id, m);
  if (a.ip === b.ip) { m.ranked = false; m.why = 'same'; }
  else try { m.had = +(await q("select count(*) n from games where at > now() - interval '1 day' and ((a = $1 and b = $2) or (a = $2 and b = $1)) and how <> 'void'", [a.id, b.id])).rows[0].n; if (m.had >= PAIRS) { m.ranked = false; m.why = 'often'; } } catch (e) { m.ranked = false; m.why = 'off'; }
  return m;
};
const seat = (m, i) => m.a.id === i ? 'a' : m.b.id === i ? 'b' : '';
const card = (m, i) => { const s = seat(m, i), o = s === 'a' ? m.b : m.a; return { id: m.id, code: m.code, host: s === 'a', name: o.name, r: o.r, mine: (s === 'a' ? m.a : m.b).r, ranked: m.ranked, why: m.why }; };

/* ---------------- results ---------------- */
const pts = (rw, rl, n) => Math.max(1, Math.round((n < 20 ? 32 : 24) / (1 + 10 ** ((rw - rl) / 400))));
const rankOf = async p => p.w + p.l ? 1 + +(await q('select count(*) n from players where r > $1 and w + l > 0 and not ban', [p.r])).rows[0].n : 0;
/* Each side says won, lost or that the other one left. A loss is taken at its word; a win needs the other side to agree or to stay silent. */
const judge = (g, now) => {
  const { a, b } = g.say; if (a === 'l' && b !== 'l') return ['b', 'fought']; if (b === 'l' && a !== 'l') return ['a', 'fought'];
  if (a === 'w' && b === 'x') return ['a', 'fought']; if (b === 'w' && a === 'x') return ['b', 'fought'];      // one side saw the end, so leaving in the last second saves nobody
  if (a && b) return ['', 'void']; const s = a ? 'a' : b ? 'b' : ''; return s && now - g.at > GRACE ? [s, 'left'] : null;
};
const settle = async (m, g) => {
  if (g.done || g.busy) return; const v = judge(g, Date.now()); if (!v) return; g.busy = true; const [win, how] = v, out = { how, a: { d: 0 }, b: { d: 0 }, ranked: false };
  const c = m.ranked && win && g.go.a && g.go.b && g.at - g.t > SHORT && ready ? await db.connect().catch(() => null) : null; if (win && !c && m.ranked) out.why = g.at - g.t > SHORT ? 'off' : 'short';
  if (c) try {
    await c.query('begin'); const rows = (await c.query('select id, r, w, l, st, best, ban from players where id = any($1) order by id for update', [[m.a.id, m.b.id]])).rows, A = rows.find(x => x.id === m.a.id), B = rows.find(x => x.id === m.b.id);
    if (!A || !B || A.ban || B.ban) throw new Error('player gone'); const W = win === 'a' ? A : B, L = win === 'a' ? B : A, up = pts(W.r, L.r, W.w + W.l), dn = Math.min(L.r - FLOOR, pts(W.r, L.r, L.w + L.l));
    await c.query('insert into games (m, no, a, b, win, how, da, db) values ($1, $2, $3, $4, $5, $6, $7, $8)', [m.id, g.no, m.a.id, m.b.id, win, how, win === 'a' ? up : -dn, win === 'b' ? up : -dn]);
    await c.query('update players set r = r + $2, hi = greatest(hi, r + $2), w = w + 1, st = st + 1, best = greatest(best, st + 1), f = coalesce($3, f), seen = now() where id = $1', [W.id, up, g.f[win] || null]);
    await c.query('update players set r = r - $2, l = l + 1, st = 0, f = coalesce($3, f), seen = now() where id = $1', [L.id, dn, g.f[win === 'a' ? 'b' : 'a'] || null]);
    await c.query('commit'); out.ranked = true; W.r += up; L.r -= dn; W.w++; L.l++; for (const [s, p, d] of [[win, W, up], [win === 'a' ? 'b' : 'a', L, -dn]]) { out[s] = { d, r: p.r, rank: await rankOf(p).catch(() => 0) }; m[s].r = p.r; } top.at = 0;
    if ((m.had = (m.had || 0) + 1) >= PAIRS) { m.ranked = false; m.why = 'often'; }
  } catch (e) { await c.query('rollback').catch(() => { /* connection gone */ }); out.why = 'off'; out.ranked = false; console.error('result not saved:', e.message); } finally { c.release(); }
  else if (!m.ranked) out.why = m.why; g.done = out;
};
setInterval(() => {
  const now = Date.now(); for (const [k, o] of line) if (now - o.at > SEEK) line.delete(k); for (const [k, t] of apart) if (t < now) apart.delete(k); for (const [k, t] of taps) if (now > t.end) taps.delete(k);
  for (const m of M.values()) { if (m.g && !m.g.done) settle(m, m.g).catch(e => console.error('settle', e.message)); if (now - m.t > OLD) { M.delete(m.id); for (const s of 'ab') if (byP.get(m[s].id) === m) byP.delete(m[s].id); } }
}, 1000 * T).unref();

/* ---------------- the board ---------------- */
const top = { at: 0, rows: [], n: 0 };
const board = async () => {
  if (Date.now() - top.at > 8000 * T) { const r = await q('select id, name, r, w, l, best, f from players where w + l > 0 and not ban order by r desc, w desc, made limit 50'), n = await q('select count(*) n from players where w + l > 0 and not ban'); let rk = 0; top.rows = r.rows.map((p, i) => { if (!i || p.r < r.rows[i - 1].r) rk = i + 1; return { u: sha('u' + p.id).slice(0, 10), k: rk, n: p.name, r: p.r, w: p.w, l: p.l, b: p.best, f: p.f }; }); top.n = +n.rows[0].n; top.at = Date.now(); }
  return top;
};
const mine = async p => ({ u: sha('u' + p.id).slice(0, 10), n: p.name, r: p.r, w: p.w, l: p.l, st: p.st, best: p.best, k: await rankOf(p) });

/* ---------------- requests ---------------- */
const no = (c, why) => Object.assign(new Error(why), { c });
const need = async o => { if (!ready) throw no(503, 'off'); const p = await who(o.k); if (!p) throw no(401, 'who'); if (p.ban) throw no(403, 'ban'); return p; };
const matchOf = (o, p) => { const m = typeof o.m === 'string' && M.get(o.m); if (!m || !seat(m, p.id)) throw no(404, 'match'); m.t = Date.now(); return m; };
const CH = f => f === 'kagari' || f === 'setsuna' ? f : null;
const API = {
  /* a new nameless account: an id and a secret that only this browser keeps */
  '/join': async (o, ip) => { if (!ready) throw no(503, 'off'); if (!allow(ip, 'join', 30, 3600e3)) throw no(429, 'slow'); const i = id(9), s = id(24), n = clean(o.name) || ronin(); await q('insert into players (id, kh, name) values ($1, $2, $3)', [i, sha(s), n]); return { k: i + '.' + s, me: await mine({ id: i, name: n, r: START, w: 0, l: 0, st: 0, best: 0 }) }; },
  '/name': async o => { const p = await need(o), n = clean(o.name); if (!n) return { bad: true, n: p.name }; if (n !== p.name) { await q('update players set name = $2 where id = $1', [p.id, n]); top.at = 0; } return { n }; },
  '/board': async o => { if (!ready) throw no(503, 'off'); const t = await board(), p = o.k ? await who(o.k) : null; return { top: t.rows, n: t.n, me: p ? await mine(p) : null }; },
  /* asked every two seconds while someone waits */
  '/find': async (o, ip) => {
    const p = await need(o), now = Date.now(), had = byP.get(p.id); if (had && !had.dead && had.fresh !== false && now - had.t < 30000 * T && !o.fresh) return { m: card(had, p.id) }; if (had) { byP.delete(p.id); }
    const e = line.get(p.id), me = { id: p.id, name: p.name, r: p.r, v: Math.min(999, o.v | 0), ip, t0: e && now - e.at < SEEK ? e.t0 : now, at: now }; const b = pair(me); if (b) return { m: card(await open(b, me), p.id) };
    line.set(p.id, me); let fights = 0; for (const m of M.values()) if (m.g && !m.g.done && !m.g.at) fights++; return { wait: Math.round((now - me.t0) / 1000), line: line.size - 1, fights };
  },
  '/stop': async o => { const p = await need(o); line.delete(p.id); return {}; },
  /* the two devices could not reach each other: keep them apart for a while */
  '/fail': async o => { const p = await need(o), m = matchOf(o, p); if (!m.g) { m.dead = true; apart.set(duo(m.a.id, m.b.id), Date.now() + 600000 * T); for (const s of 'ab') if (byP.get(m[s].id) === m) byP.delete(m[s].id); } return {}; },
  /* the fight has begun on this side */
  '/go': async o => { const p = await need(o), m = matchOf(o, p), n = o.no | 0, s = seat(m, p.id); m.fresh = false; if (n === m.no + 1 && (!m.g || m.g.done || m.g.at)) { if (m.g && !m.g.done) await settle(m, m.g); m.no = n; m.g = { no: n, t: Date.now(), at: 0, go: {}, say: {}, f: {}, done: null }; } if (!m.g || m.g.no !== n) throw no(409, 'order'); m.g.go[s] = true; m.g.f[s] = CH(o.f); return { ranked: m.ranked, why: m.why }; },
  '/done': async o => { const p = await need(o), m = matchOf(o, p), g = m.g, s = seat(m, p.id); if (!g || g.no !== (o.no | 0)) throw no(409, 'order'); if (!g.say[s] && 'wlx'.includes(o.res) && String(o.res).length === 1) { g.say[s] = o.res; if (!g.at) g.at = Date.now(); await settle(m, g); } return told(g, s); },
  '/told': async o => { const p = await need(o), m = matchOf(o, p); if (!m.g || m.g.no !== (o.no | 0)) throw no(409, 'order'); return told(m.g, seat(m, p.id)); },
  /* for the owner: rename or hide somebody */
  '/admin': async (o, ip) => { if (!allow(ip, 'admin', 20, 600000) || !env.ADMIN_KEY || typeof o.key !== 'string' || !crypto.timingSafeEqual(Buffer.from(sha(o.key)), Buffer.from(sha(env.ADMIN_KEY)))) throw no(403, 'no'); const r = await q("select id from players where substr(encode(sha256(convert_to('u' || id, 'UTF8')), 'hex'), 1, 10) = $1", [String(o.u)]); if (!r.rows[0]) return { found: false }; if (typeof o.name === 'string') await q('update players set name = $2 where id = $1', [r.rows[0].id, o.name.slice(0, 14) || ronin()]); if (typeof o.ban === 'boolean') await q('update players set ban = $2 where id = $1', [r.rows[0].id, o.ban]); top.at = 0; return { found: true }; }
};
const told = (g, s) => g.done ? { done: { how: g.done.how, ranked: g.done.ranked, why: g.done.why || '', ...g.done[s] } } : { wait: true };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST', 'access-control-max-age': '86400', 'cache-control': 'no-store' };
const server = http.createServer((rq, rs) => {
  const send = (c, o) => { if (rs.headersSent) return; rs.writeHead(c, { 'content-type': 'application/json', ...CORS }); rs.end(JSON.stringify(o)); }, u = rq.url.split('?')[0];
  if (rq.method === 'OPTIONS') { rs.writeHead(204, CORS); rs.end(); return; } if (u === '/health') { send(200, { ok: true, scores: ready }); return; } const f = Object.hasOwn(API, u) && API[u]; if (rq.method !== 'POST' || !f) { send(404, { no: 'path' }); return; }
  const ip = sha(salt + (rq.headers['cf-connecting-ip'] || String(rq.headers['x-forwarded-for'] || '').split(',')[0].trim() || rq.socket.remoteAddress)).slice(0, 16); if (!allow(ip, 'all', 600, 60000)) { send(429, { no: 'slow' }); return; }
  let n = 0; const b = []; rq.on('error', () => { /* went away */ }); rq.on('data', d => { n += d.length; if (n > 2000) { send(413, { no: 'size' }); rq.destroy(); } else b.push(d); });
  rq.on('end', async () => { let o; try { o = JSON.parse(Buffer.concat(b).toString() || '{}'); } catch (e) { o = null; } if (!o || typeof o !== 'object' || Array.isArray(o)) { send(400, { no: 'json' }); return; } try { send(200, await f(o, ip)); } catch (e) { if (!e.c) console.error(u, e.message); send(e.c || 503, { no: e.c ? e.message : 'off' }); } });
});
server.requestTimeout = 15000; server.listen(PORT, '0.0.0.0', () => console.log('listening on', PORT));
process.on('SIGTERM', () => { server.close(); setTimeout(() => process.exit(0), 3000).unref(); });
