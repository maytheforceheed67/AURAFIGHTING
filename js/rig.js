'use strict';
/* Skeleton, pose vectors, two-bone IK, verlet cloth and hair chains.
   Character space: facing +Z, up +Y, the character's right hand at -X. */

const BN = ['hips', 'spine', 'chest', 'neck', 'head', 'uaR', 'faR', 'haR', 'uaL', 'faL', 'haL', 'thR', 'shR', 'ftR', 'thL', 'shL', 'ftL', 'wpn', 'paR', 'paL', 'hrA', 'hrB', 'halo', 'pt0', 'pt1', 'pt2', 'pt3', 'eye', 'slv'];
const B = {}; BN.forEach((n, i) => B[n] = i);
const BIND = {
  hips: [0, .98, 0], spine: [0, 1.10, 0], chest: [0, 1.26, 0], neck: [0, 1.53, -.012], head: [0, 1.60, 0],
  uaR: [-.185, 1.46, 0], faR: [-.465, 1.46, 0], haR: [-.735, 1.46, 0], uaL: [.185, 1.46, 0], faL: [.465, 1.46, 0], haL: [.735, 1.46, 0],
  thR: [-.095, .94, 0], shR: [-.095, .50, 0], ftR: [-.095, .09, 0], thL: [.095, .94, 0], shL: [.095, .50, 0], ftL: [.095, .09, 0],
  wpn: [-.795, 1.46, 0], paR: [-.735, 1.46, 0], paL: [.735, 1.46, 0], hrA: [0, 1.60, 0], hrB: [0, 1.60, 0], halo: [0, 1.62, -.3],
  pt0: [0, 1.78, -.13], pt1: [0, 1.72, -.29], pt2: [0, 1.66, -.45], pt3: [0, 1.60, -.61], eye: [0, 1.6, 0], slv: [.465, 1.46, 0]
};
const BP = BN.map(n => v3(...BIND[n]));
const L_UA = .28, L_FA = .27, L_TH = .44, L_SH = .41;

/* Pose layout. rh/lh/rf/lf are wrist and ankle targets in character space. */
const PF = [['hp', 3], ['hr', 3], ['sp', 3], ['hd', 3], ['rh', 3], ['lh', 3], ['rf', 3], ['lf', 3], ['fp', 2], ['fy', 2], ['re', 3], ['le', 3], ['bd', 3], ['tw', 1], ['ht', 3], ['op', 2]];
const PO = {}; let PN = 0; for (const [k, n] of PF) { PO[k] = PN; PN += n; }
const mkPose = (base, o) => {
  const a = base ? Float32Array.from(base) : new Float32Array(PN);
  for (const k in o) { const v = o[k]; if (typeof v === 'number') a[PO[k]] = v; else for (let i = 0; i < v.length; i++) a[PO[k] + i] = v[i]; }
  return a;
};
/* the same pose seen in a mirror: left and right change places */
const mirPose = p => {
  const o = Float32Array.from(p), f = (k, n = 1) => { for (const i of n === 3 ? [1, 2] : [n - 1]) o[PO[k] + i] = -p[PO[k] + i]; };
  for (const k of ['hr', 'sp', 'hd', 'ht']) f(k, 3); for (const k of ['hp', 'bd']) f(k);
  for (const [a, b] of [['rh', 'lh'], ['rf', 'lf'], ['re', 'le']]) for (let i = 0; i < 3; i++) { const g = i ? 1 : -1; o[PO[a] + i] = g * p[PO[b] + i]; o[PO[b] + i] = g * p[PO[a] + i]; }
  for (const k of ['fp', 'op']) { o[PO[k]] = p[PO[k] + 1]; o[PO[k] + 1] = p[PO[k]]; } o[PO.fy] = -p[PO.fy + 1]; o[PO.fy + 1] = -p[PO.fy]; return o;
};
const mixPose = (a, b, t, out) => { for (let i = 0; i < PN; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; };
const NEUTRAL = mkPose(null, {
  hp: [0, .95, 0], rh: [-.28, .86, .06], lh: [.28, .86, .06], rf: [-.12, 0, 0], lf: [.12, 0, 0], fy: [-.2, .2],
  re: [-.5, -.5, -.8], le: [.5, -.5, -.8], bd: [0, .3, 1]
});

class Rig {
  constructor(scale = 1) {
    this.s = scale; this.p = BN.map(() => v3()); this.q = BN.map(() => new THREE.Quaternion()); this.sc = BN.map(() => 1);
    this.bones = BN.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
    this.inv = BP.map(p => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    this.skel = new THREE.Skeleton(this.bones, this.inv);
    this.O = v3(); this.Q = new THREE.Quaternion();
    this.tail = null; this.haloSpin = 0;
    this.sc[B.hrB] = 0; this.sc[B.paR] = 0; this.sc[B.paL] = 0;
  }
  /* character space -> world */
  w(x, y, z, out) { return out.set(x, y, z).multiplyScalar(this.s).applyQuaternion(this.Q).add(this.O); }
  /* a bind-space point carried by bone b */
  at(b, x, y, z, out) { const p = BP[b]; return out.set(x - p.x, y - p.y, z - p.z).multiplyScalar(this.s).applyQuaternion(this.q[b]).add(this.p[b]); }

  solve(P, root, yaw) {
    const { p, q, s } = this, T = Rig.T, g = (k, i) => P[PO[k] + i];
    const Y = T.q0.setFromAxisAngle(UP, yaw), H = T.q1.setFromEuler(T.e.set(g('ht', 0), g('ht', 1), g('ht', 2), 'YXZ'));
    this.Q.multiplyQuaternions(Y, H);
    T.a.set(0, 1, 0); T.b.set(0, 1, 0).applyQuaternion(H); T.a.sub(T.b).multiplyScalar(s).applyQuaternion(Y); this.O.copy(root).add(T.a);
    const Q = this.Q, eu = (out, par, x, y, z) => out.copy(par).multiply(T.q2.setFromEuler(T.e.set(x, y, z, 'YXZ')));
    this.w(g('hp', 0), g('hp', 1), g('hp', 2), p[0]);
    eu(q[0], Q, g('hr', 0), g('hr', 1), g('hr', 2));
    const sx = g('sp', 0), sy = g('sp', 1), sz = g('sp', 2);
    this.child(B.spine, 0); eu(q[B.spine], q[0], sx * .45, sy * .45, sz * .45);
    this.child(B.chest, B.spine); eu(q[B.chest], q[0], sx, sy, sz);
    this.child(B.neck, B.chest); eu(q[B.head], Q, g('hd', 0), g('hd', 1), g('hd', 2));
    q[B.neck].copy(q[B.chest]).slerp(q[B.head], .5);
    this.child(B.head, B.neck);
    for (const b of [B.hrA, B.hrB, B.eye]) { p[b].copy(p[B.head]); q[b].copy(q[B.head]); }
    // sword hand first, then the off hand may join it on the grip
    T.bd.set(g('bd', 0), g('bd', 1), g('bd', 2)); if (T.bd.lengthSq() < .001) T.bd.set(0, 0, 1); T.bd.normalize().applyQuaternion(Q);
    this.child(B.uaR, B.chest); this.child(B.uaL, B.chest);
    this.w(g('rh', 0), g('rh', 1), g('rh', 2), T.t);
    this.limb(B.uaR, B.faR, B.haR, T.t, T.po.set(g('re', 0), g('re', 1), g('re', 2)).applyQuaternion(Q), L_UA * s, L_FA * s, Rig.AR);
    this.w(g('lh', 0), g('lh', 1), g('lh', 2), T.t);
    const tw = g('tw', 0);
    if (this.sword) this.grip(B.haR, B.faR, -1, T.bd);
    const left = () => this.limb(B.uaL, B.faL, B.haL, T.t, T.po.set(g('le', 0), g('le', 1), g('le', 2)).applyQuaternion(Q), L_UA * s, L_FA * s, Rig.AL);
    if (tw > .01) { // the fist closes on the hilt, so aim the wrist one palm short of it, along whatever way the forearm comes in
      const h = T.gp.set(-.06 * s, 0, 0).applyQuaternion(q[B.haR]).add(p[B.haR]).addScaledVector(T.bd, -.098 * s), t0 = T.g0.copy(T.t);
      T.t.lerp(h, tw); left();
      for (let k = 0; k < 2; k++) { this.grip(B.haL, B.faL, 1, T.bd); T.a.set(-.06 * s, 0, 0).applyQuaternion(q[B.haL]).add(h); T.t.copy(t0).lerp(T.a, tw); left(); }
      if (tw > .5) this.grip(B.haL, B.faL, 1, T.bd);
    } else left();
    p[B.wpn].set(BP[B.wpn].x - BP[B.haR].x, 0, 0).multiplyScalar(s).applyQuaternion(q[B.haR]).add(p[B.haR]); q[B.wpn].copy(q[B.haR]);
    for (const [a, b] of [[B.paR, B.haR], [B.paL, B.haL]]) { p[a].copy(p[b]); q[a].copy(q[b]); }
    const oR = g('op', 0) > .5 ? 1 : 0, oL = g('op', 1) > .5 ? 1 : 0;
    this.sc[B.paR] = oR; this.sc[B.haR] = 1 - oR; this.sc[B.paL] = oL; this.sc[B.haL] = 1 - oL;
    // the deep sleeve hangs from the left forearm, lagging a little behind it
    { const d = T.a.subVectors(p[B.haL], p[B.faL]).normalize(), u = this.slU || (this.slU = v3(0, 1, 0)); if (this.tick) { const m = this.slP || (this.slP = p[B.haL].clone()); T.b.set(0, 1, 0).addScaledVector(T.c.subVectors(p[B.haL], m), 7); m.copy(p[B.haL]); u.lerp(T.b, .22); } p[B.slv].copy(p[B.faL]); this.aim(q[B.slv], T.c.copy(d), u, Rig.AS); }
    // legs
    this.child(B.thR, 0); this.child(B.thL, 0);
    for (const [f, th, sh, ft, sd, i] of [['rf', B.thR, B.shR, B.ftR, -1, 0], ['lf', B.thL, B.shL, B.ftL, 1, 1]]) {
      this.w(g(f, 0), g(f, 1) + .09, g(f, 2), T.t);
      const fy = g('fy', i);
      T.po.set(Math.sin(fy) * .9 + sd * .12, .1, 1).applyQuaternion(Q);
      this.limb(th, sh, ft, T.t, T.po, L_TH * s, L_SH * s, Rig.AG);
      eu(q[ft], Q, g('fp', i), fy, 0);
    }
    this.child(B.halo, B.chest);
    q[B.halo].copy(q[B.chest]).slerp(Q, .6);
    T.q2.setFromAxisAngle(T.a.set(0, 0, 1), this.haloSpin); q[B.halo].multiply(T.q2);
    this.chain();
    this.flush();
  }
  child(c, par) { const p = this.p[c]; p.copy(BP[c]).sub(BP[par]).multiplyScalar(this.s).applyQuaternion(this.q[par]).add(this.p[par]); }
  grip(h, f, sd, bd) {
    const T = Rig.T; T.a.set(sd, 0, 0).applyQuaternion(this.q[f]); T.a.addScaledVector(bd, -T.a.dot(bd));
    if (T.a.lengthSq() < .01) T.a.set(0, -1, 0).addScaledVector(bd, bd.y);
    T.a.normalize().multiplyScalar(sd); T.b.crossVectors(bd, T.a); T.m.makeBasis(T.a, T.b, bd); this.q[h].setFromRotationMatrix(T.m);
  }
  limb(a, b, c, t, pole, l1, l2, ax) {
    const T = Rig.T, S = this.p[a], d = T.d.subVectors(t, S); let L = d.length() || .001; d.multiplyScalar(1 / L);
    L = clamp(L, Math.abs(l1 - l2) + .02, (l1 + l2) * .999);
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const n = T.n.copy(pole).addScaledVector(d, -pole.dot(d)); if (n.lengthSq() < 1e-4) n.set(d.y, -d.x, .01).addScaledVector(d, -(d.y * d.x - d.x * d.y)); n.normalize();
    this.p[b].copy(S).addScaledVector(d, x).addScaledVector(n, h);
    this.p[c].copy(S).addScaledVector(d, L);
    this.aim(this.q[a], T.a.subVectors(this.p[b], S).normalize(), n, ax);
    this.aim(this.q[b], T.a.subVectors(this.p[c], this.p[b]).normalize(), n, ax);
    this.q[c].copy(this.q[b]);
  }
  /* rotate bind axes (ax.a along the bone, ax.b pole side) onto dir / pole */
  aim(out, dir, pole, ax) {
    const T = Rig.T, p = T.pp.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (p.lengthSq() < 1e-5) p.set(0, 1, 0).addScaledVector(dir, -dir.y); p.normalize();
    const q = T.qq.crossVectors(dir, p);
    const col = (i, v) => v.set(0, 0, 0).addScaledVector(dir, ax.a[i]).addScaledVector(p, ax.b[i]).addScaledVector(q, ax.c[i]);
    T.m.makeBasis(col(0, T.x), col(1, T.y), col(2, T.z)); out.setFromRotationMatrix(T.m);
  }
  /* ponytail / mane: four verlet links hung from the skull */
  chain() {
    const T = Rig.T, s = this.s, L = .17 * s, ids = [B.pt0, B.pt1, B.pt2, B.pt3];
    const r = this.at(B.head, ...BIND.pt0, v3());
    if (!this.tail || this.tail[0].distanceToSquared(r) > 9) this.tail = [0, 1, 2, 3, 4].map(i => { const p = this.at(B.head, 0, 1.78 - .06 * i, -.13 - .16 * i, v3()); p.v = p.clone(); return p; });
    const t = this.tail; t[0].copy(r);
    if (this.tick) {
      T.a.set(0, this.tailDir ? this.tailDir[1] : -.35, this.tailDir ? this.tailDir[2] : -.94).applyQuaternion(this.q[B.head]);
      for (let i = 1; i < 5; i++) {
        const p = t[i]; T.b.copy(p); p.x += (p.x - p.v.x) * .9; p.y += (p.y - p.v.y) * .9 - .0022 + (this.lift || 0) * .0052; p.z += (p.z - p.v.z) * .9; p.v.copy(T.b);
        T.c.copy(t[i - 1]).addScaledVector(T.a, L); p.lerp(T.c, i === 1 ? .35 : .07);
      }
      const rd = (this.tr || (this.tr = v3())).copy(T.a).normalize();
      const wv = this.wt = (this.wt || 0) + .16; t[4].x += Math.sin(wv) * .0016 * (1 + (this.lift || 0) * 3); t[3].z += Math.cos(wv * 1.3) * .0012;
      for (let k = 0; k < 3; k++) for (let i = 1; i < 5; i++) { T.a.subVectors(t[i], t[i - 1]); const l = T.a.length() || 1; t[i].copy(t[i - 1]).addScaledVector(T.a, L / l); if (t[i].y < .1) t[i].y = .1; const cx = t[i].x - this.p[B.chest].x, cz = t[i].z - this.p[B.chest].z, cl = Math.hypot(cx, cz), R_ = .20 * s; if (cl < R_ && t[i].y < this.p[B.head].y) { const m = R_ / (cl || .01); t[i].x = this.p[B.chest].x + cx * m; t[i].z = this.p[B.chest].z + cz * m; } }
    }
    // hair bends, it does not coil: 26 degrees a joint, 60 at the root
    if (this.tr && this.tick) for (let i = 1; i < 5; i++) { const A = i === 1 ? T.b.copy(this.tr) : T.b.subVectors(t[i - 1], t[i - 2]).normalize(), c0 = i === 1 ? .5 : .968, d = T.a.subVectors(t[i], t[i - 1]).normalize(), k = d.dot(A); if (k < c0) { d.addScaledVector(A, -k); if (d.lengthSq() < 1e-6) d.set(0, -1, 0).addScaledVector(A, A.y); d.normalize().multiplyScalar(Math.sqrt(1 - c0 * c0)).addScaledVector(A, c0); t[i].copy(t[i - 1]).addScaledVector(d, L); } }
    ids.forEach((b, i) => {
      this.p[b].copy(t[i]); T.a.subVectors(t[i + 1], t[i]).normalize(); T.b.crossVectors(T.c.set(1, 0, 0).applyQuaternion(this.q[B.head]), T.a);
      this.aim(this.q[b], T.a, T.b, Rig.AP);
    });
  }
  flush() {
    const v = Rig.T.x, k0 = this.sq || 0; let M = null;
    if (Math.abs(k0) > .002) { // stretch along sqd, thin across it, about the feet or the middle
      const d = this.sqd, a = 1 + k0, b = 1 - k0 * .45, g = a - b, c = Rig.T.y.copy(this.O), up = Math.abs(d.y) > .8; if (!up) c.y += .95 * this.s; M = Rig.T.sm; const e = M.elements;
      e[0] = b + g * d.x * d.x; e[4] = g * d.x * d.y; e[8] = g * d.x * d.z; e[1] = e[4]; e[5] = b + g * d.y * d.y; e[9] = g * d.y * d.z; e[2] = e[8]; e[6] = e[9]; e[10] = b + g * d.z * d.z; e[3] = e[7] = e[11] = 0; e[15] = 1;
      e[12] = c.x - e[0] * c.x - e[4] * c.y - e[8] * c.z; e[13] = c.y - e[1] * c.x - e[5] * c.y - e[9] * c.z; e[14] = c.z - e[2] * c.x - e[6] * c.y - e[10] * c.z;
    }
    this.M = M;
    for (let i = 0; i < BN.length; i++) { const k = Math.max(this.sc[i], .0001) * this.s; const m = this.bones[i].matrixWorld; m.compose(this.p[i], this.q[i], v.set(k, k, k)); if (M) m.premultiply(M); }
  }
}
Rig.T = {}; for (const k of ['a', 'b', 'c', 'd', 'n', 't', 'x', 'y', 'z', 'pp', 'qq', 'po', 'bd', 'gp', 'g0']) Rig.T[k] = v3();
for (const k of ['q0', 'q1', 'q2']) Rig.T[k] = new THREE.Quaternion(); Rig.T.m = new THREE.Matrix4(); Rig.T.sm = new THREE.Matrix4(); Rig.T.e = new THREE.Euler();
{
  const ax = (a, b) => ({ a, b, c: v3(...a).cross(v3(...b)).toArray() });
  Rig.AR = ax([-1, 0, 0], [0, 0, -1]); Rig.AL = ax([1, 0, 0], [0, 0, -1]); Rig.AG = ax([0, -1, 0], [0, 0, 1]); Rig.AS = ax([1, 0, 0], [0, 1, 0]);
  const d = v3(0, -.06, -.16).normalize(); Rig.AP = ax(d.toArray(), [0, -d.z, d.y]);
}

/* Verlet cloth sheet. rest(i,j) gives bind-space points; row 0 is pinned to `bone`. */
class Cloth {
  constructor(o) {
    Object.assign(this, { drag: .965, grav: .0032, up: 0, stiff: 4 }, o);
    const { nx, ny } = o, n = nx * ny; this.n = n;
    this.x = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.xp = new Float32Array(n * 3); this.xd = new Float32Array(n * 3); this.act = 0; this.ed = new Float32Array(nx * 3); this.r = [];
    const idx = [], uv = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      this.r.push(o.rest(i, j)); uv.push(i / (nx - 1), j / (ny - 1));
      if (i < nx - 1 && j < ny - 1 && !(o.slit && o.slit === i)) { const a = j * nx + i; idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx); }
    }
    this.con = [];
    const link = (a, b, k) => { const p = this.r[a], q = this.r[b]; this.con.push([a, b, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), k]); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * nx + i;
      if (j < ny - 1) link(a, a + nx, 1);
      if (i < nx - 1 && !(o.slit === i)) { link(a, a + 1, .7); if (j < ny - 1) { link(a, a + nx + 1, .4); link(a + 1, a + nx, .4); } }
      if (j < ny - 2) link(a, a + nx * 2, .25);
    }
    { const a = this.r[0], c = this.r[nx]; this.rowL = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]); }
    const g = this.g = new THREE.BufferGeometry();
    this.pa = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.na = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.pa.setUsage(THREE.DynamicDrawUsage); this.na.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pa); g.setAttribute('normal', this.na); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
    this.idx = idx; this.t = rnd(9); this.live = false; this.caps = o.caps || [];
  }
  reset(rig) { this.lc = null; const t = v3(); for (let i = 0; i < this.n; i++) { rig.at(this.bone, ...this.r[i], t); this.x.set([t.x, t.y, t.z], i * 3); this.o.set([t.x, t.y, t.z], i * 3); } this.xp.set(this.x); this.live = true; }
  shift(d) { if (this.lc) this.lc.add(d); for (let i = 0; i < this.n; i++) for (const a of [this.x, this.o, this.xp]) { a[i * 3] += d.x; a[i * 3 + 1] += d.y; a[i * 3 + 2] += d.z; } }
  step(rig, lift, wind, act = 0) {
    lift *= this.air === undefined ? 1 : this.air;
    const { x, o, nx, n } = this, t = Cloth.t;
    rig.at(this.bone, ...this.r[0], t); if (!this.live || (t.x - x[0]) ** 2 + (t.y - x[1]) ** 2 + (t.z - x[2]) ** 2 > 6) this.reset(rig); this.xp.set(x); this.act += (act - this.act) * .14;
    if (this.inh) {   // the air inside a heavy coat travels with the body, so it leans and trails instead of standing out like a board
      const c = rig.p[B.chest], F = t.set(0, 0, 1).applyQuaternion(rig.q[B.chest]), yw = Math.hypot(F.x, F.z) > .3 ? Math.atan2(F.x, F.z) : this.ly; let l = this.lc; if (!l) { l = this.lc = c.clone(); this.ly = yw; } const a = c.x - l.x, b = c.y - l.y, e = c.z - l.z, w = clamp(angDiff(yw, this.ly), -.6, .6) * .72, cw = Math.cos(w), sw = Math.sin(w); l.copy(c); this.ly = yw; this.sp = Math.hypot(a, b, e);
      if (a * a + b * b + e * e < 1) for (let i = nx; i < n; i++) { const k = i * 3, h = this.inh[0], v = this.inh[1]; x[k] += a * h; o[k] += a * h; x[k + 1] += b * v; o[k + 1] += b * v; x[k + 2] += e * h; o[k + 2] += e * h; if (w) for (const q of [x, o]) { const X = q[k] - c.x, Z = q[k + 2] - c.z; q[k] = c.x + X * cw + Z * sw; q[k + 2] = c.z - X * sw + Z * cw; } }
    }
    this.t += .05 + lift * .12;
    const s = rig.s, cx = rig.p[2].x, cz = rig.p[2].z;
    for (let i = nx; i < n; i++) {
      const k = i * 3, j = i / nx | 0, f = Math.sin(this.t * 2.1 + i * 1.7 + j * .8) * .5 + Math.sin(this.t * 3.7 + i * .6) * .5;
      const dx = x[k] - cx, dz = x[k + 2] - cz, dl = Math.hypot(dx, dz) + .05;
      const vx = (x[k] - o[k]) * this.drag, vy = (x[k + 1] - o[k + 1]) * this.drag, vz = (x[k + 2] - o[k + 2]) * this.drag;
      o[k] = x[k]; o[k + 1] = x[k + 1]; o[k + 2] = x[k + 2];
      const out = lift * .0042 * (1 + f * .6);
      x[k] += clamp(vx, -.25, .25) + wind.x * (1 + f) + dx / dl * out; x[k + 1] += clamp(vy, -.25, .25) - this.grav + lift * .0050 * (1 + f * .8) + f * .0004; x[k + 2] += clamp(vz, -.25, .25) + wind.z * (1 + f) + dz / dl * out;
    }
    for (let i = 0; i < nx; i++) { rig.at(this.bone, ...this.r[i], t); x[i * 3] = o[i * 3] = t.x; x[i * 3 + 1] = o[i * 3 + 1] = t.y; x[i * 3 + 2] = o[i * 3 + 2] = t.z; }
    for (let it = 0; it < this.stiff; it++) {
      for (const [a, b, L, k] of this.con) {
        const A = a * 3, B_ = b * 3, dx = x[B_] - x[A], dy = x[B_ + 1] - x[A + 1], dz = x[B_ + 2] - x[A + 2], d = Math.hypot(dx, dy, dz) || 1e-4;
        const pa = a < nx, pb = b < nx; if (pa && pb) continue;
        const c = (d - L * s) / d * k * (pa || pb ? 1 : .5);
        if (!pa) { x[A] += dx * c; x[A + 1] += dy * c; x[A + 2] += dz * c; }
        if (!pb) { x[B_] -= dx * c; x[B_ + 1] -= dy * c; x[B_ + 2] -= dz * c; }
      }
      if (it & 1) for (const [b0, b1, r] of this.caps) {
        const p = rig.p[b0], q = rig.p[b1], ex = q.x - p.x, ey = q.y - p.y, ez = q.z - p.z, el = ex * ex + ey * ey + ez * ez || 1, R_ = r * s;
        for (let i = nx; i < n; i++) {
          const k = i * 3, u = clamp(((x[k] - p.x) * ex + (x[k + 1] - p.y) * ey + (x[k + 2] - p.z) * ez) / el);
          const dx = x[k] - p.x - ex * u, dy = x[k + 1] - p.y - ey * u, dz = x[k + 2] - p.z - ez * u, d = dx * dx + dy * dy + dz * dz;
          if (d < R_ * R_) { const m = R_ / (Math.sqrt(d) || 1e-4); x[k] = p.x + ex * u + dx * m; x[k + 1] = p.y + ey * u + dy * m; x[k + 2] = p.z + ez * u + dz * m; }
        }
      }
    }
    if (this.cap !== undefined) for (let i = nx; i < n; i++) { const k = i * 3, m = x[i % nx * 3 + 1] + this.cap; if (x[k + 1] > m) { x[k + 1] = m; if (o[k + 1] < m) o[k + 1] = m; } }   // a waist sash never flies up into the face
    if (this.skull) { const p = rig.at(B.head, 0, 1.64, -.03, t), R_ = this.skull * s; for (let i = nx; i < n; i++) { const k = i * 3, dx = x[k] - p.x, dy = x[k + 1] - p.y, dz = x[k + 2] - p.z, d = dx * dx + dy * dy + dz * dz; if (d < R_ * R_) { const m = R_ / (Math.sqrt(d) || 1e-4); x[k] = p.x + dx * m; x[k + 1] = p.y + dy * m; x[k + 2] = p.z + dz * m; } } }
    if (this.hang) for (let i = nx; i < n; i++) { const k = i * 3, a = i % nx * 3, j = i / nx | 0, m = x[a + 1] - (this.hang * j + .044 * j * j) * this.rowL; if (x[k + 1] > m) { x[k + 1] += (m - x[k + 1]) * .6; if (o[k + 1] < x[k + 1]) o[k + 1] = x[k + 1]; } }
    if (this.back) {   // and it never swings round in front of the shoulders
      const F = t.set(0, 0, 1).applyQuaternion(rig.q[B.chest]).setY(0), L = F.length(); if (L > .35) { F.multiplyScalar(1 / L); for (let i = nx; i < n; i++) { const k = i * 3, a = i % nx * 3, d = (x[k] - x[a]) * F.x + (x[k + 2] - x[a + 2]) * F.z - .02 - this.back * (i / nx | 0) * this.rowL; if (d > 0) { x[k] -= F.x * d * .75; x[k + 2] -= F.z * d * .75; o[k] -= F.x * d * .75; o[k + 2] -= F.z * d * .75; } } }
    }
    if (this.inh) {   // once the body leans, the coat lies along the back and streams from it instead of hanging through the chest
      const q = rig.q[B.chest], uy = t.set(0, 1, 0).applyQuaternion(q).y, ac = this.act, k0 = (1 - sstep(.80, .93, uy)) * sstep(.02, .40, ac); if (k0 > 0) {
        const F = t.set(0, 0, 1).applyQuaternion(q), v = Math.min(.4, this.sp || 0), w0 = this.t * 2.4;
        for (let i = nx; i < n; i++) { const k = i * 3, a = i % nx * 3, j = i / nx | 0, g = .02 + this.rowL * (j * .17 + j * j * .055 * (1 - ac)) + Math.sin(w0 - j * .95) * .05 * (j / this.ny) * (.4 + v * 3), d = (x[k] - x[a]) * F.x + (x[k + 1] - x[a + 1]) * F.y + (x[k + 2] - x[a + 2]) * F.z - g; if (d > 0) { const m = d * .8 * k0; x[k] -= F.x * m; x[k + 1] -= F.y * m; x[k + 2] -= F.z * m; o[k] -= F.x * m; o[k + 1] -= F.y * m; o[k + 2] -= F.z * m; } }
        const H = Cloth.h.set(0, 0, 1).applyQuaternion(rig.q[0]), hl = Math.hypot(H.x, H.z) || 1; for (let i = nx; i < n; i++) { const k = i * 3, m = .0062 * k0 * (i / nx | 0) / this.ny; x[k] -= H.x / hl * m; x[k + 2] -= H.z / hl * m; }
        const c = rig.p[B.chest], X = t.set(1, 0, 0).applyQuaternion(q); for (let i = nx; i < n; i++) { const k = i * 3, j = i / nx | 0, u = Math.abs(i % nx / (nx - 1) * 2 - 1), l = (x[k] - c.x) * X.x + (x[k + 1] - c.y) * X.y + (x[k + 2] - c.z) * X.z, r = (.13 + .13 * u) * (1 + j * .045), e = l > r ? l - r : l < -r ? l + r : 0; if (e) { const m = e * .7 * k0; x[k] -= X.x * m; x[k + 1] -= X.y * m; x[k + 2] -= X.z * m; o[k] -= X.x * m; o[k + 1] -= X.y * m; o[k + 2] -= X.z * m; } }
      }
    }
    for (let i = nx; i < n; i++) if (x[i * 3 + 1] < .03) x[i * 3 + 1] = .03;
  }
  /* what is drawn hangs in folds, or turns like a ribbon; the simulated sheet underneath stays smooth */
  drape(x) {
    const { idx, nx, ny, fold, tw } = this, q = this.q || (this.q = new Float32Array(x.length)), N = this.na.array; q.set(x);
    if (fold) {
      N.fill(0); Cloth.norm(x, idx, N);
      for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1, d = fold[1] * Math.min(1, j / fold[2]) * (.6 + .4 * j / ny) * (this.hang ? 1 - .96 * Math.exp(-Math.pow((i / (nx - 1) - .5) / .22, 4)) : 1) * -Math.cos(i / (nx - 1) * TAU * fold[0] - .6 + j * .10) / l; q[k] += N[k] * d; q[k + 1] += N[k + 1] * d; q[k + 2] += N[k + 2] * d; }
    }
    if (tw) for (let j = 2; j < ny; j++) {
      const r = j * nx * 3, m = (nx - 1) / 2 * 3, u = (j - 1) * nx * 3 + m, cx = x[r + m], cy = x[r + m + 1], cz = x[r + m + 2]; let ax = cx - x[u], ay = cy - x[u + 1], az = cz - x[u + 2]; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l;
      const a = tw * (j / ny) * (1.1 + Math.sin(this.t * .55 - j * .42)), c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < nx; i++) { const k = r + i * 3, dx = x[k] - cx, dy = x[k + 1] - cy, dz = x[k + 2] - cz, dt = (dx * ax + dy * ay + dz * az) * (1 - c); q[k] = cx + dx * c + (ay * dz - az * dy) * s + ax * dt; q[k + 1] = cy + dy * c + (az * dx - ax * dz) * s + ay * dt; q[k + 2] = cz + dz * c + (ax * dy - ay * dx) * s + az * dt; }
    }
    return q;
  }
  /* The body is drawn between two ticks, so the cloth is too; its pinned edge then follows the drawn body exactly. */
  between(rig, al) {
    const { x, xp, xd, nx, n } = this, t = Cloth.t; for (let k = 0; k < n * 3; k++) xd[k] = xp[k] + (x[k] - xp[k]) * al;
    let X = 0, Y = 0, Z = 0; for (let i = 0; i < nx; i++) { const k = i * 3; rig.at(this.bone, ...this.r[i], t); X += (this.ed[k] = t.x - xd[k]); Y += (this.ed[k + 1] = t.y - xd[k + 1]); Z += (this.ed[k + 2] = t.z - xd[k + 2]); } X /= nx; Y /= nx; Z /= nx;
    if (X * X + Y * Y + Z * Z > 4) return xd; const e = this.ed;
    for (let i = 0; i < n; i++) { const k = i * 3, a = i % nx * 3, w = Math.max(0, 1 - (i / nx | 0) / 3); xd[k] += X + (e[a] - X) * w; xd[k + 1] += Y + (e[a + 1] - Y) * w; xd[k + 2] += Z + (e[a + 2] - Z) * w; }
    return xd;
  }
  upload(rig, al = 1) {
    const xb = this.between(rig, al), x = this.fold || this.tw ? this.drape(xb) : xb, { idx } = this, P = this.pa.array, N = this.na.array, M = rig && rig.M; N.fill(0);
    if (M) { const e = M.elements; for (let i = 0; i < x.length; i += 3) { const a = x[i], b = x[i + 1], c = x[i + 2]; P[i] = e[0] * a + e[4] * b + e[8] * c + e[12]; P[i + 1] = e[1] * a + e[5] * b + e[9] * c + e[13]; P[i + 2] = e[2] * a + e[6] * b + e[10] * c + e[14]; } } else P.set(x);
    Cloth.norm(x, idx, N); this.pa.needsUpdate = this.na.needsUpdate = true;
  }
  static norm(x, idx, N) {
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const ux = x[b] - x[a], uy = x[b + 1] - x[a + 1], uz = x[b + 2] - x[a + 2], vx = x[c] - x[a], vy = x[c + 1] - x[a + 1], vz = x[c + 2] - x[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz;
    }
  }
}
Cloth.t = v3(); Cloth.h = v3();
