'use strict';
/* Kagari (cinder ronin) and Setsuna (void sovereign): geometry, faces, hair, cloth. */

const PAL = {
  kagari: [
    { skin: '#eab691', skin2: '#dba27d', hair: '#1d1922', tip: '#e23a1e', mid: '#6e1c1c', robe: '#2a2533', robe2: '#5e1519', hem: '#d8331c', pant: '#494259', pant2: '#352f42', belt: '#cf2f1d', band: '#ece3d1', metal: '#d3dbe2', edge: '#ff7a2a', scarf: '#cb2c1d', scarf2: '#7e1812', eye: '#ff6a1e', gold: '#c9973f', aura: ['#ff2a12', '#ff7a1c', '#ffe07a'], awk: ['#e0140e', '#120306', '#ff5a2a'], ui: '#ff4a24' },
    { skin: '#eab691', skin2: '#dba27d', hair: '#dfe3e4', tip: '#1fa58f', mid: '#8fc4bd', robe: '#e6e2d6', robe2: '#0e5f58', hem: '#14897c', pant: '#2b3d44', pant2: '#1e2c32', belt: '#14897c', band: '#2f424a', metal: '#d3dbe2', edge: '#5affd2', scarf: '#159083', scarf2: '#0b544d', eye: '#22e0b8', gold: '#b9a878', aura: ['#0a9c86', '#28e0b4', '#dcffe9'], awk: ['#07c79c', '#02110f', '#8affdf'], ui: '#1fd0a8' }
  ],
  setsuna: [
    { light: 1, skin: '#96634a', skin2: '#7f4f3a', hair: '#e2e6f8', tip: '#8d99fb', mid: '#c0c9f7', suit: '#34365a', trim: '#dcab3e', boot: '#3b3d62', sash: '#5f49ea', coat: '#d6d0c6', lining: '#4b38cf', metal: '#4b4d6b', glow: '#8aa2ff', eye: '#5fa8ff', aura: ['#3b36f2', '#6a97ff', '#e3ebff'], awk: ['#7a4bff', '#d7ccff', '#ffffff'], ui: '#6f86ff' },
    { skin: '#96634a', skin2: '#7f4f3a', hair: '#24242f', tip: '#e23a70', mid: '#57253c', suit: '#321c25', trim: '#dfe1e8', boot: '#38222b', sash: '#c21f56', coat: '#26242f', lining: '#c21f56', metal: '#64515b', glow: '#ff6a9c', eye: '#ff5c96', aura: ['#c40f56', '#ff4f8e', '#ffe2ee'], awk: ['#ff2f78', '#ffc2d8', '#ffffff'], ui: '#ff4f8e' }
  ]
};

/* ---- head: rows of [y, half width, front z, back z], local to the head bone, features pushed in afterwards ---- */
const HEAD = [[-.054, .010, .086, .044], [-.047, .027, .0955, .012], [-.032, .043, .1005, -.016], [-.010, .056, .1015, -.048], [.015, .066, .1015, -.074], [.045, .0745, .1005, -.094], [.075, .080, .1000, -.105], [.105, .083, .1010, -.110], [.135, .082, .0985, -.110], [.163, .0755, .088, -.103], [.188, .060, .067, -.085], [.206, .036, .037, -.052], [.213, .006, .006, -.012]];
const HY = [-.054, -.051, -.047, -.040, -.032, -.022, -.012, -.004, .003, .009, .015, .022, .029, .035, .041, .047, .054, .061, .068, .075, .083, .092, .102, .115, .130, .146, .163, .178, .190, .200, .208, .213];
const headRow = y => {
  let i = 0; while (i < HEAD.length - 2 && HEAD[i + 1][0] < y) i++;
  const A = HEAD[Math.max(0, i - 1)], P = HEAD[i], Q = HEAD[i + 1], Z = HEAD[Math.min(HEAD.length - 1, i + 2)], t = clamp((y - P[0]) / (Q[0] - P[0])), h = Q[0] - P[0];
  return [1, 2, 3].map(k => { const m0 = (Q[k] - A[k]) / (Q[0] - A[0] || 1) * h, m1 = (Z[k] - P[k]) / (Z[0] - P[0] || 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * P[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * Q[k] + (t3 - t2) * m1; });
};
const gs = (d, s) => Math.exp(-d * d / (s * s));
/* t: 0 = straight ahead, + = the character's left. grow pushes the surface out (hair cap) */
const headPt = (t, y, grow = 0, plain) => {
  const [a, f, b] = headRow(y), s = Math.sin(t), c = Math.cos(t), zc = Math.max(0, (f + b) / 2 * .75);
  let x = Math.sign(s) * Math.pow(Math.abs(s), .92) * (Math.max(.004, a) + grow), z = zc + (c > 0 ? (f - zc + grow) * Math.pow(c, .82) : -(zc - b + grow) * Math.pow(-c, .92));
  if (!plain && c > 0) {
    const ax = Math.abs(x);
    z -= .0065 * gs(ax - .034, .022) * gs(y - .066, .015); z += .0020 * gs(ax - .03, .03) * gs(y - .090, .010);       // sockets, brow
    z += (.0025 + .0125 * sstep(.080, .040, y)) * sstep(.028, .036, y) * sstep(.092, .078, y) * gs(x, .0052 + .004 * sstep(.075, .04, y));    // nose
    z += .0032 * gs(ax, .015) * (gs(y - .0105, .0035) + .9 * gs(y - .0015, .0040)) - .0022 * gs(ax, .016) * gs(y - .006, .002) - .0020 * gs(ax, .02) * gs(y + .010, .005) + .0030 * gs(ax, .016) * gs(y + .034, .012);   // lips, chin
    z += .0018 * gs(ax - .045, .016) * gs(y - .038, .014);   // cheekbone
  }
  return [x, 1.6 + y, z];
};
const HT = 52, headT = i => { const u = i / HT * 2 - 1; return PI * (.30 * u + .70 * u * u * u); };

function buildHead(b, c) {
  const w = [[B.head, 1]], P = (i, j) => headPt(headT(i), HY[j]);
  b.grid(HT, HY.length - 1, (i, j) => ({ p: P(i, j), w }), { col: c.skin, id: 3, mat: [0, .05, 1], nrm: (i, x, y, z) => { const k = i % (HT + 1), j = i / (HT + 1) | 0, p = P(k, j), f = sstep(1.5, .9, Math.abs(headT(k))) * .72, sx = p[0] / .085, sy = (p[1] - 1.655) / .16, sz = Math.max(.25, p[2] / .1), l = Math.hypot(sx * .8, sy * .7, sz) || 1; return v3(lerp(x, sx * .8 / l, f), lerp(y, sy * .7 / l, f), lerp(z, sz / l, f)).normalize().toArray(); } });
  for (const s of [-1, 1]) { // ears
    b.loft([{ p: [s * .076, 1.612, -.004], a: .005, b: .009 }, { p: [s * .085, 1.622, -.008], a: .008, b: .013 }, { p: [s * .092, 1.642, -.014], a: .008, b: .018 }, { p: [s * .095, 1.662, -.020], a: .007, b: .020 }, { p: [s * .091, 1.678, -.022], a: .004, b: .011 }], 8, { w, col: c.skin, id: 3, mat: [0, 0, .7], cap0: true, cap1: true });
    b.loft([{ p: [s * .094, 1.625, -.004], a: .003, b: .006 }, { p: [s * .101, 1.645, -.012], a: .003, b: .010 }, { p: [s * .100, 1.664, -.020], a: .003, b: .008 }], 6, { w, col: c.skin2, id: 3, mat: [0, 0, 0], cap0: true, cap1: true });
  }
  // neck, with the two cords that run to the collarbone
  b.loft([{ p: [0, 1.455, -.014], a: .078, b: .060, w: [[B.chest, 1]] }, { p: [0, 1.49, -.013], a: .060, b: .054, w: [[B.chest, .5], [B.neck, .5]] }, { p: [0, 1.525, -.010], a: .052, b: .051, w: [[B.neck, 1]] }, { p: [0, 1.56, -.002], a: .049, b: .050, w: [[B.neck, .6], [B.head, .4]] }, { p: [0, 1.60, .002], a: .052, b: .054, w: [[B.head, 1]] }], 18, { col: c.skin2, id: 3, mat: [0, 0, 1] });
}

function buildFaceGeo() {
  const P = [], UV = [], N = [], SI = [], SW = [], I = [], rows = HY.filter(y => y < .148), cols = []; for (let i = 0; i <= HT; i++) if (Math.abs(headT(i)) < 1.45) cols.push(headT(i));
  const nT = cols.length - 1;
  rows.forEach(y => cols.forEach(t => {
    const p = headPt(t, y, 0); P.push(p[0] * 1.004, p[1], p[2] + .0006); UV.push(p[0] / .2 + .5, (y + .046) / .2);
    const n = v3(p[0] / .085 * .8, (p[1] - 1.655) / .16 * .7, Math.max(.35, p[2] / .1)).normalize(); N.push(n.x, n.y, n.z); SI.push(B.head, 0, 0, 0); SW.push(1, 0, 0, 0);
  }));
  for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < nT; k++) { const a = j * (nT + 1) + k, c = a + nT + 1; I.push(a, a + 1, c + 1, a, c + 1, c); }
  const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
  g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('sn', f(N, 3)); g.setAttribute('uv', f(UV, 2));
  g.setAttribute('aCol', f(P.map(() => 1), 3)); g.setAttribute('aMat', f(P.map(() => 0), 3)); g.setAttribute('aId', f(P.map(() => 0), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(SI), 4)); g.setAttribute('skinWeight', f(SW, 4)); g.setIndex(I);
  return g;
}

/* 4x2 atlas, drawn on a 512 grid */
const FACES = ['calm', 'shout', 'hurt', 'smirk', 'blink', 'grit', 'fierce', 'wide'];
function drawFace(id, c) {
  const S = 512, K = R.touch ? 1 : 1.5, cv = document.createElement('canvas'); cv.width = S * 4 * K; cv.height = S * 2 * K; const g = cv.getContext('2d'); g.scale(K, K); g.lineJoin = 'round'; g.lineCap = 'round';
  const kag = id === 'kagari', ink = kag ? '#1a0d10' : '#150c12', sk = kag ? 'rgba(150,62,44,' : 'rgba(58,22,20,';
  const path = (...a) => { g.beginPath(); a.forEach((q, i) => q.length === 2 ? (i ? g.lineTo(...q) : g.moveTo(...q)) : q.length === 4 ? g.quadraticCurveTo(...q) : g.bezierCurveTo(...q)); };
  FACES.forEach((ex, n) => {
    g.save(); g.translate((n & 3) * S, (n >> 2) * S); g.beginPath(); g.rect(3, 3, S - 6, S - 6); g.clip();
    // soft modelling: temples, under the lip, bridge
    const sh = (x, y, rx, ry, a) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, sk + a + ')'); q.addColorStop(1, sk + '0)'); g.save(); g.translate(x, y); g.scale(rx, ry); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); };
    for (const s of [-1, 1]) { sh(256 + s * 74, 206, 62, 34, .30); sh(256 + s * 150, 330, 60, 90, .20); }
    sh(256, 412, 34, 12, .32);
    const eyeY = 226, dx = 88;
    for (const s of [-1, 1]) {
      g.save(); g.translate(256 + s * dx, eyeY); g.scale(s, 1);
      const shut = ex === 'blink' || ex === 'hurt', open = { hurt: .55, shout: 1.16, smirk: .74, grit: .70, fierce: 1.0, wide: 1.30 }[ex] || .92, W = 57, H = (kag ? 37 : 40) * open, il = kag ? 12 : 7;   // il: inner corner drop
      if (ex === 'blink') { g.fillStyle = ink; path([-W, il + 8], [-W * .4, 30, W * .2, 24], [W * .7, 18, W + 14, -6], [W + 8, 12, W * .9, 18], [W * .6, 34, W * .1, 37], [-W * .5, 38, -W, il + 8]); g.fill(); g.strokeStyle = sk + '.8)'; g.lineWidth = 4; path([-W * .5, -14], [W * .2, -26, W * .9, -16]); g.stroke(); }
      else if (shut) {
        g.fillStyle = sk + '.45)'; path([-52, 8], [0, -44, 66, -40], [40, 0, 66, 46], [0, 40, -52, 8]); g.fill(); g.fillStyle = ink; path([-60, 26], [-8, 4, 74, -34], [70, -20], [6, 20, -56, 38]); g.closePath(); g.fill(); g.strokeStyle = ink; g.lineWidth = 6; path([-64, 2], [-58, 16, -60, 30]); g.stroke(); g.strokeStyle = sk + '.9)'; g.lineWidth = 5; path([-20, 40], [14, 50, 44, 58]); g.stroke();
      } else {
        const eye = () => path([-W + 4, il], [-W * .55, -H * .82, W * .05, -H * 1.02], [W * .62, -H * 1.08, W, -H * .42], [W * .82, H * .55, W * .18, H * .72], [-W * .45, H * .78, -W + 4, il]);
        eye(); g.fillStyle = '#fffdf8'; g.fill(); g.save(); g.clip();
        const ir = (kag ? 29 : 32) * ({ shout: .80, wide: .60, fierce: .86 }[ex] || 1), ix = -3, iy = -H * .12;
        let q = g.createLinearGradient(0, iy - ir * 1.2, 0, iy + ir * 1.2); q.addColorStop(0, kag ? '#3a0a08' : '#0c1238'); q.addColorStop(.42, c.eye); q.addColorStop(1, kag ? '#ffe9a0' : '#d8f0ff');
        g.fillStyle = q; g.beginPath(); g.ellipse(ix, iy, ir * .90, ir * 1.22, 0, 0, TAU); g.fill(); g.strokeStyle = kag ? '#3a0c0a' : '#0d1030'; g.lineWidth = 5.5; g.stroke();
        g.save(); g.beginPath(); g.ellipse(ix, iy, ir * .84, ir * 1.14, 0, 0, TAU); g.clip(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; path([ix + Math.cos(a) * ir * .40, iy + Math.sin(a) * ir * .55], [ix + Math.cos(a) * ir * .80, iy + Math.sin(a) * ir * 1.08]); g.stroke(); } g.restore();
        g.fillStyle = kag ? '#22060a' : '#0a0a24'; g.beginPath(); if (kag) g.ellipse(ix, iy + 1, ir * .20, ir * .78, 0, 0, TAU); else g.ellipse(ix, iy + 1, ir * .44, ir * .58, 0, 0, TAU); g.fill();
        if (!kag) { g.fillStyle = '#eaf4ff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - PI / 2, r = i & 1 ? ir * .10 : ir * .40; g.lineTo(ix + Math.cos(a) * r, iy + 1 + Math.sin(a) * r * 1.15); } g.fill(); }
        g.fillStyle = 'rgba(30,14,44,.42)'; path([-W, il - 4], [-W * .5, -H * .5, W * .1, -H * .62], [W * .6, -H * .66, W + 4, -H * .1], [W + 4, -H * 1.6], [-W, -H * 1.6]); g.closePath(); g.fill();   // lid shadow
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ix - s * 10, iy - ir * .52, 9.5, 8, -.5 * s, 0, TAU); g.fill(); g.beginPath(); g.ellipse(ix + s * 9, iy + ir * .62, 4.6, 3.8, 0, 0, TAU); g.fill();
        g.restore();
        // lashes: one heavy brushed shape with an outer flick
        g.fillStyle = ink; path([-W - 3, il + 5], [-W * .62, -H * 1.02, W * .05, -H * 1.30], [W * .62, -H * 1.40, W + 2, -H * .74], [W + 20, -H * .92 - 8], [W + 10, -H * .50], [W + 20, -H * .34], [W + 4, -H * .22, W - 1, -H * .10], [W * .74, -H * .76, W * .05, -H * .86], [-W * .52, -H * .72, -W - 3, il + 5]); g.fill();
        g.strokeStyle = sk + '.85)'; g.lineWidth = 4; path([-W * .55, -H * 1.18 - 4], [W * .2, -H * 1.72 - 4, W * .95, -H * 1.16 - 4]); g.stroke();       // crease
        g.strokeStyle = ink; g.lineWidth = 4; path([W * .86, H * .30], [W * .55, H * .76, W * .05, H * .84]); g.stroke(); g.lineWidth = 2.5; g.strokeStyle = sk + '.7)'; path([-W * .3, H + 9], [W * .1, H + 15, W * .5, H + 7]); g.stroke();
        if (!kag) { g.fillStyle = c.trim; path([W * .02, H + 18], [W * .12, H + 56], [W * .22, H + 18], [W * .12, H + 10]); g.fill(); g.strokeStyle = 'rgba(60,30,10,.6)'; g.lineWidth = 1.5; g.stroke(); }
      }
      // brow: a wedge, low at the nose
      const lift = ex === 'smirk' && s > 0 ? -18 : { hurt: -10, shout: 4, grit: 9, fierce: 6, wide: -26 }[ex] || 0, tilt = { hurt: -18, shout: 30, grit: 30, fierce: 34, wide: -8 }[ex] || (kag ? 22 : 14), by = -70 + lift;
      g.fillStyle = kag ? '#1c151d' : c.light ? '#dfe4f6' : '#1a1620'; path([-50, by + tilt], [-4, by - 8, 40, by - 16], [58, by - 14, 74, by - 2], [40, by - 4, 6, by + 8], [-24, by + 18, -47, by + tilt + 17]); g.closePath(); g.fill();
      if (!kag) { g.strokeStyle = 'rgba(30,16,30,.9)'; g.lineWidth = 2.5; g.stroke(); }
      if (ex === 'shout' || ex === 'fierce' || ex === 'grit' || kag) { g.strokeStyle = sk + (ex === 'shout' ? '.9)' : '.5)'); g.lineWidth = 4; path([-62, by + tilt + 24], [-60, by + tilt + 8, -66, by + tilt - 6]); g.stroke(); }
      g.restore();
    }
    // nose: a shadow under the tip and one stroke down the bridge
    g.fillStyle = sk + '.55)'; path([241, 306], [256, 318, 272, 306], [266, 322, 256, 324], [246, 322, 241, 306]); g.fill();
    g.strokeStyle = sk + '.75)'; g.lineWidth = 3.5; path([264, 258], [270, 284, 273, 300]); g.stroke();
    g.strokeStyle = ink; const my = 380;
    if (ex === 'shout') {
      const mouth = () => { path([208, my - 14], [256, my - 34, 304, my - 14], [308, my + 40, 280, my + 58], [256, my + 66, 232, my + 58], [204, my + 40, 208, my - 14]); g.closePath(); }; mouth(); g.fillStyle = '#5a0f18'; g.fill(); g.save(); g.clip();
      g.fillStyle = '#d9605f'; g.beginPath(); g.ellipse(256, my + 56, 34, 20, 0, 0, TAU); g.fill(); g.fillStyle = '#fffaf2'; path([200, my - 40], [312, my - 40], [306, my - 2], [256, my - 14, 206, my - 2]); g.fill(); path([222, my + 72], [290, my + 72], [280, my + 46], [256, my + 52, 232, my + 46]); g.fill(); g.restore(); mouth(); g.lineWidth = 5; g.stroke();
      g.strokeStyle = sk + '.7)'; g.lineWidth = 3.5; for (const s of [-1, 1]) { path([256 + s * 66, my - 44], [256 + s * 78, my - 12, 256 + s * 66, my + 22]); g.stroke(); }
    } else if (ex === 'fierce') {
      const mouth = () => { path([204, my - 10], [230, my - 24, 256, my - 18], [284, my - 26, 312, my - 16], [306, my + 26, 284, my + 38], [256, my + 44, 228, my + 38], [208, my + 24, 204, my - 10]); g.closePath(); }; mouth(); g.fillStyle = '#5a0f18'; g.fill(); g.save(); g.clip(); g.fillStyle = '#fffaf2'; path([190, my - 40], [322, my - 40], [312, my + 6], [256, my - 2, 204, my + 8]); g.fill(); path([204, my + 60], [308, my + 60], [298, my + 24], [256, my + 32, 214, my + 26]); g.fill(); g.strokeStyle = 'rgba(60,20,24,.55)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { path([222 + i * 14, my - 26], [222 + i * 14, my + 4]); g.stroke(); } g.restore(); g.strokeStyle = ink; mouth(); g.lineWidth = 5; g.stroke(); g.strokeStyle = sk + '.7)'; g.lineWidth = 3.5; for (const s of [-1, 1]) { path([256 + s * 66, my - 44], [256 + s * 76, my - 20, 256 + s * 68, my + 14]); g.stroke(); }
    } else if (ex === 'grit') { g.fillStyle = '#fffaf2'; path([212, my - 6], [256, my + 2, 300, my - 8], [304, my + 8, 296, my + 18], [256, my + 24, 218, my + 18], [208, my + 8, 212, my - 6]); g.closePath(); g.fill(); g.lineWidth = 5; g.stroke(); g.lineWidth = 2.2; path([212, my + 7], [256, my + 13, 300, my + 6]); g.stroke(); for (let i = 0; i < 6; i++) { path([224 + i * 13, my - 3], [224 + i * 13, my + 20]); g.stroke(); } }
    else if (ex === 'wide') { g.fillStyle = '#5a0f18'; g.beginPath(); g.ellipse(256, my + 8, 21, 26, 0, 0, TAU); g.fill(); g.lineWidth = 5; g.stroke(); g.fillStyle = '#fffaf2'; g.beginPath(); g.ellipse(256, my - 9, 15, 6, 0, 0, TAU); g.fill(); }
    else if (ex === 'hurt') { const mo = () => { path([190, my - 2], [222, my - 26, 258, my - 20], [296, my - 28, 324, my - 12], [322, my + 26, 298, my + 38], [256, my + 46, 214, my + 40], [192, my + 26, 190, my - 2]); g.closePath(); }; mo(); g.fillStyle = '#4a0c14'; g.fill(); g.save(); g.clip(); g.fillStyle = '#fffaf2'; path([198, my - 34], [316, my - 34], [312, my + 6], [256, my + 9, 204, my + 9]); g.fill(); path([204, my + 13], [256, my + 13, 312, my + 10], [306, my + 48], [210, my + 48]); g.fill(); g.strokeStyle = '#3a1418'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { path([214 + i * 14.5, my - 30], [214 + i * 14.5, my + 44]); g.stroke(); } g.restore(); g.strokeStyle = ink; mo(); g.lineWidth = 7; g.stroke(); g.strokeStyle = sk + '.8)'; g.lineWidth = 5; for (const s of [-1, 1]) { path([256 + s * 80, my - 44], [256 + s * 94, my - 10, 256 + s * 82, my + 30]); g.stroke(); } }
    else if (ex === 'smirk') { g.lineWidth = 6; path([216, my + 6], [262, my + 18, 306, my - 18]); g.stroke(); g.lineWidth = 3.5; path([304, my - 28], [314, my - 18, 312, my - 6]); g.stroke(); g.fillStyle = '#fffaf2'; path([262, my + 6], [284, my + 2, 300, my - 12], [286, my + 9, 266, my + 11]); g.fill(); }
    else if (kag) { g.fillStyle = '#fffaf2'; path([262, my - 4], [286, my - 7, 306, my + 7], [300, my + 15], [282, my + 9, 264, my + 8]); g.closePath(); g.fill(); g.lineWidth = 6; path([208, my + 11], [226, my - 5, 256, my - 2], [288, my - 8, 308, my + 9]); g.stroke(); g.lineWidth = 3.4; path([262, my + 8], [284, my + 9, 302, my + 16]); g.stroke(); g.lineWidth = 2.2; for (const x of [274, 287]) { path([x, my - 4], [x, my + 9]); g.stroke(); } g.strokeStyle = sk + '.75)'; g.lineWidth = 3.5; path([238, my + 28], [256, my + 34, 276, my + 28]); g.stroke(); }
    else { g.lineWidth = 6; path([218, my + 5], [262, my + 12, 304, my - 9]); g.stroke(); g.lineWidth = 3.4; path([302, my - 18], [311, my - 9, 309, my]); g.stroke(); g.strokeStyle = sk + '.7)'; g.lineWidth = 3.5; path([240, my + 27], [258, my + 31, 276, my + 25]); g.stroke(); }
    if (kag) {
      // old burn through the left brow, and a strip of cloth across the nose
      g.fillStyle = 'rgba(176,46,28,.80)'; path([326, 104], [344, 150, 350, 176], [356, 178], [350, 140, 338, 100]); g.fill(); path([360, 286], [362, 320, 350, 352], [344, 352], [352, 318, 350, 288]); g.fill();
      g.fillStyle = '#efe6d6'; g.strokeStyle = 'rgba(60,36,36,.8)'; g.lineWidth = 3; path([190, 262], [256, 250, 322, 262], [320, 290], [256, 280, 192, 290]); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(120,84,70,.28)'; path([192, 278], [256, 268, 320, 278], [320, 290], [256, 280, 192, 290]); g.fill(); g.lineWidth = 2; path([212, 266], [214, 284]); g.stroke(); path([298, 266], [296, 284]); g.stroke();
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.premultiplyAlpha = true; return t;
}

function crest(txt, ring) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), F = '"Reggae One","Noto Serif JP","Hiragino Mincho ProN",serif'; g.fillStyle = '#000';
  if (ring) { cv.width = cv.height = 256; g.lineWidth = 15; g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.stroke(); g.font = '150px ' + F; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 136); }
  else { cv.width = 256; cv.height = 512; g.font = '210px ' + F; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt[0], 128, 138); g.fillText(txt[1], 128, 372); }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t;
}

const limbW = (x, xs, a, b, k = .05) => { const t = sstep(xs - k, xs + k, x); return [[a, 1 - t], [b, t]]; };
const J = (a, i) => ((Math.sin(i * 127.1 + a * 311.7) * 43758.5453) % 1 + 1) % 1;          // fixed jitter, so both players see the same hair

/* o.r: radius scale. col, mat and id take (x along the arm, side) */
function arms(b, o) {
  const X = [[.10, .052, .050], [.13, .066, .064], [.17, .074, .074], [.215, .072, .076], [.255, .062, .066], [.30, .059, .064], [.345, .059, .063], [.39, .053, .055], [.43, .048, .048], [.465, .049, .046], [.495, .053, .048], [.54, .056, .051], [.585, .052, .048], [.635, .043, .041], [.685, .035, .033], [.72, .031, .028], [.745, .030, .026]];
  for (const s of [-1, 1]) {
    const ua = s < 0 ? B.uaR : B.uaL, fa = s < 0 ? B.faR : B.faL, r = typeof o.r === 'function' ? o.r(s) : o.r, m = k => (X[k][0] + X[k + 1][0]) / 2;
    b.loft(X.map(([x, a, h]) => ({ p: [s * x, 1.46 + (x < .24 ? .004 : 0), x > .24 && x < .42 ? .006 : 0], a: a * r * (o.rx ? o.rx(x, s) : 1), b: h * r * (o.rx ? o.rx(x, s) : 1), w: x < .14 ? [[B.chest, .6], [ua, .4]] : limbW(x, .465, ua, fa) })), 16, { u: [0, 0, 1], v: [0, 1, 0], col: k => o.col(m(k), s), mat: k => o.mat ? o.mat(m(k), s) : [0, .15, 1], id: k => o.id ? o.id(m(k), s) : 3, cap0: true, cap1: true });
  }
}
/* A closed fist: four fingers folded over the knuckles, the thumb locked across them. F places a point, m turns an axis. */
function fistPart(b, F, m, sc, W, { col, mat, id: base }) {
  const sweep = (pts, n, w, idv, o2 = {}) => b.loft(pts.map(([x, y, z, r], i) => {
    const A = pts[Math.max(0, i - 1)], C = pts[Math.min(pts.length - 1, i + 1)], t = v3(C[0] - A[0], C[1] - A[1], C[2] - A[2]).normalize(), side = o2.side ? v3(...o2.side(i)) : v3(0, 0, 1); side.addScaledVector(t, -side.dot(t)).normalize();
    const v = v3().crossVectors(side, t).normalize(); return { p: F(x, y, z), a: r * sc * (o2.wd || 1), b: r * sc * .96, u: m(side), v: m(v), w };
  }), n, { col, id: idv, mat, cap0: true, cap1: true });
  b.loft([[-.016, .0265, .0190, .001], [.000, .0330, .0205, .000], [.016, .0395, .0200, -.001], [.030, .0405, .0170, -.002], [.044, .0360, .0130, -.004]].map(([x, a, h, y]) => ({ p: F(x, y, .0005), a: a * sc, b: h * sc, e: .82, w: W })), 16, { u: m(v3(0, 0, 1)), v: m(v3(0, 1, 0)), col, id: base, mat, cap0: true, cap1: true });
  // Kagari's bare fists are one carved block; the seams between the fingers are drawn on it
  if (base === 3 || base === 8) {
    const G = [[-.0455, .70, -.0050, -.0040], [-.0420, .86, -.0050, -.0040], [-.0320, .92, -.0045, -.0040], [-.0215, .905, -.0020, -.0020], [-.0110, .985, -.0005, -.0010], [-.0005, .960, .0010, .0002], [.0105, 1.035, .0028, .0010], [.0215, .985, .0022, .0008], [.0320, 1.01, .0010, .0002], [.0420, .93, -.0005, 0], [.0455, .76, -.0015, 0]];
    b.loft(G.map(([z, k, dx, dy]) => ({ p: F(.0345 + dx, -.0060 + dy, z), a: .0335 * k * sc, b: .0305 * k * sc, e: .66, ox: t => 1 + .07 * gs(Math.abs(Math.sin(t) - .75), .25) * (Math.cos(t) > 0 ? 1 : 0), w: W })), 20, { u: m(v3(1, 0, 0)), v: m(v3(0, 1, 0)), col, id: base + .46, mat, cap0: true, cap1: true });
  } else [[-.0318, .89, -.0065, -.0050], [-.0110, .98, -.0010, -.0010], [.0102, 1.05, .0030, .0010], [.0318, 1.02, .0005, .0000]].forEach(([z, k, dx, dy], fi) => sweep([[-.004, .0085, .70], [.016, .0145, .86], [.0315, .0190, 1.10], [.0440, .0185, 1.05], [.0560, .0110, .95], [.0620, -.0030, .93], [.0610, -.0170, .98], [.0545, -.0290, 1.10], [.0420, -.0345, 1.00], [.0290, -.0340, .92], [.0180, -.0275, .74], [.0150, -.0200, .30]].map(([x, y, r]) => [x + dx * sstep(-.004, .03, x), y + dy, z * (x < .02 ? .90 + .10 * sstep(-.004, .02, x) : 1), .0126 * k * r]), 10, W, base + (fi === 0 ? .4 : fi === 3 ? .35 : .3)));
  sweep([[-.004, -.004, .024, .0150], [.010, -.012, .040, .0168], [.024, -.024, .0475, .0150], [.0365, -.0385, .0450, .0142], [.0450, -.0500, .0330, .0136], [.0480, -.0535, .0180, .0134], [.0485, -.0530, .0040, .0112], [.0480, -.0515, -.0040, .0050]], 10, W, base + .1, { side: i => i < 3 ? [.6, .5, 0] : [1, .25, 0], wd: 1.08 });
}
function hands(b, f, sc = 1) {
  for (const s of [-1, 1]) {
    const { col, mat, id, nail, extra: o3 } = f(s), h = s < 0 ? B.haR : B.haL, pa = s < 0 ? B.paR : B.paL, W = [[h, 1]], Q = [[pa, 1]], x0 = .735, o = { col, mat, id, flat: false };
    // fist: four fingers folded over the knuckles into the palm, the thumb locked across them
    const F = (x, y, z) => [s * (x0 + x * sc), 1.458 + y * sc, z * sc], base = typeof id === 'function' ? id() : id;
    fistPart(b, F, q => [s * q.x, q.y, q.z], sc, W, { col, mat, id: base });
    if (nail) b.box(F(.0492, -.0632, .0050), [.0066 * sc, .0014 * sc, .0072 * sc], { w: W, col: nail, mat: [0, .6, .35], bev: .9, ax: [[1, 0, 0], [0, .985, .17], [0, -.17, .985]] });
    if (o3) o3(b, s, F, W, sc);
    // open palm: fingers in two joints, slightly spread
    b.box(F(.036, .002, 0), [.040 * sc, .015 * sc, .038 * sc], Object.assign({ w: Q, bev: .8 }, o));
    for (let i = 0; i < 4; i++) {
      const z = -.031 + i * .0205, l = [.050, .064, .068, .058][i], q = (i - 1.5) * .165, r = .0110;
      b.loft([[-.004, 1, 0], [.30, 1.02, .003], [.56, .98, .002], [.80, .78, -.003], [.94, .50, -.007], [1, .10, -.009]].map(([d, k, y]) => ({ p: F(.070 + Math.cos(q) * l * d, y, z + Math.sin(q) * l * d), a: r * sc * k, b: r * sc * k * .92, w: Q })), 8, { u: [0, 0, 1], v: [0, 1, 0], col, id, mat, cap1: true });
    }
    b.loft([[.010, -.006, .030, .014], [.034, -.010, .050, .0135], [.056, -.011, .064, .0120], [.074, -.011, .073, .0095], [.080, -.011, .076, .002]].map(([x, y, z, r]) => ({ p: F(x, y, z), a: r * sc, b: r * sc * .85, w: Q })), 9, { u: [0, 0, 1], v: [0, 1, 0], col, id, mat, cap0: true, cap1: true });
  }
}
function feet(b, col, sole, o = {}) {
  for (const s of [-1, 1]) {
    const w = [[s < 0 ? B.ftR : B.ftL, 1]], x = s * .095;
    b.loft([[-.085, .020, .024, .050], [-.07, .034, .040, .058], [-.03, .038, .054, .068], [.01, .039, .056, .068], [.05, .043, .042, .054], [.10, .049, .031, .042], [.145, .046, .024, .034], [.172, .034, .018, .028], [.188, .012, .009, .024]].map(([z, a, h, y]) => ({ p: [x, y, z], a, b: h, w })), 14, { u: [1, 0, 0], v: [0, 1, 0], col, id: o.id || 0, mat: [0, o.spec || .1, 1], cap0: true, cap1: true });
    b.box([x, .011, .048], [.054, .012, .142], { w, col: sole, bev: .6, mat: [0, .3, 1] }); b.box([x, .016, -.066], [.044, .017, .034], { w, col: sole, bev: .5, mat: [0, .3, 1] });
    if (o.toe) { b.box([x + s * -.010, .040, .156], [.0030, .016, .034], { w, col: o.toe, bev: .3 }); b.box([x, .052, -.088], [.012, .034, .004], { w, col: o.toe, bev: .6 }); }
    if (o.strap) { for (const q of [-1, 1]) b.box([x + q * .024, .070, .078], [.007, .007, .052], { w, col: o.strap, bev: .7, ax: [[.88, 0, q * .47], [0, 1, 0], [-q * .47, .0, .88]] }); }
  }
}
/* hair cap: the lower edge follows line(t) exactly, so there is no stair-stepping at the hairline */
function scalp(b, c, line) {
  const w = [[B.head, 1]], n = 72, m = 9;
  b.grid(n, m, (i, j) => { const t = (i / n * 2 - 1) * PI, l = line(Math.abs(t)) - .007 * (i % 3 === 0 ? 1 : 0), y = lerp(l, .2128, Math.pow(j / m, .9)); return { p: headPt(t, y, .0125 * sstep(0, .12, j / m) + .003, true), w }; }, { col: c.hair, id: 3.9, mat: [0, .2, .8] });
}
const skull = (az, el, r = 0) => { const ce = Math.cos(el); return [Math.sin(az) * ce * (.089 + r), .106 + Math.sin(el) * (.110 + r), Math.cos(az) * ce * (.104 + r) - .004]; };
/* one clump from the skull to a tip given in head space; lift arches it away from the head first */
function lock(b, az, el, tip, wid, lift, o) {
  const s = skull(az, el, -.004), n = v3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), P0 = v3(s[0], s[1] + 1.6, s[2]), P3 = v3(tip[0], tip[1] + 1.6, tip[2]), d = P3.clone().sub(P0), g = o.go || n;
  o = Object.assign({}, o, { seed: J(77, az * 9.7 + el * 3.1 + wid * 400) }); const a = P0.clone().addScaledVector(v3(...(g.toArray ? g.toArray() : g)), lift).addScaledVector(d, .16), c = P0.clone().addScaledVector(n, lift * (o.k2 === undefined ? .75 : o.k2)).addScaledVector(d, .66);
  if (o.bn) c.add(v3(...o.bn)); b.tuft([P0.toArray(), a.toArray(), c.toArray(), P3.toArray()], wid, [0, 1.69, -.01], o);
}
/* a big clump: a full body, and a smaller point splitting off it part-way */
function clump(b, az, el, tip, wid, lift, o, sp = [0, 0, 0]) {
  const q = Object.assign({ seg: 11, n: 8, th: .62, pk: .34, pw: .74 }, o); lock(b, az, el, tip, wid, lift, q); if (sp[0] || sp[1] || sp[2]) { const s = skull(az, el), t = [0, 1, 2].map(i => lerp(s[i], tip[i], .70) + sp[i]); lock(b, az, el, t, wid * .60, lift * 1.05, Object.assign({}, q, { seg: 9, n: 6 })); }
}
/* locks skinned to the four-link chain behind the head; q: [side, up, length, width] */
function tailHair(b, col, list, mat) {
  const d = v3(0, -.06, -.16).normalize(), P0 = v3(...BIND.pt0), up = v3(0, -d.z, d.y), at = (x, y, l) => P0.clone().addScaledVector(d, l).addScaledVector(up, y).add(v3(x, 0, 0)).toArray();
  list.forEach(([x, y, len, wid, sx = 1.6, sy = 1.2], i) => {
    const wk = k => { const s = k * len / .171, i0 = Math.min(3, Math.floor(s)), f = i0 < 3 ? s - i0 : 0; return [[B.pt0 + i0, 1 - f], [Math.min(B.pt3, B.pt0 + i0 + 1), f + .0001]]; };
    b.tuft([at(x * .85, y * .6, -.02), at(x * 1.30, y * 1.3 + .012, len * .30), at(x * sx + Math.sin(i * 2.1) * .014, y * sy, len * .66), at(x * sx * .8 + Math.sin(i * 1.3) * .03, y * .7 - .01, len)], wid, [0, 1.62, -.4], { col, mat, wk, seed: J(78, i), seg: 12, th: .55, pk: .38, pw: .9 });
  });
}

const MODEL = {};
const torsoW = y => y < .95 ? [[B.hips, 1]] : y < 1.09 ? [[B.hips, 1 - (y - .95) / .14], [B.spine, (y - .95) / .14 + .0001]] : y < 1.27 ? [[B.spine, 1 - (y - 1.09) / .18], [B.chest, (y - 1.09) / .18 + .0001]] : [[B.chest, 1]];
const curveAt = (tab, y) => { let i = 0; while (i < tab.length - 2 && tab[i + 1][0] < y) i++; const A = tab[i], Z = tab[i + 1], t = clamp((y - A[0]) / (Z[0] - A[0])); return A.slice(1).map((v, k) => lerp(v, Z[k + 1], t)); };

MODEL.kagari = c => {
  const b = new Builder(), H = [[B.hips, 1]], C = [[B.chest, 1]];
  buildHead(b, c);
  // torso: bare chest and right shoulder, ribs bound in cloth
  const TR = [[.84, .118, .088], [.92, .138, .100], [1.0, .132, .096], [1.05, .124, .092], [1.10, .122, .090], [1.16, .130, .094], [1.22, .143, .102], [1.265, .156, .110], [1.30, .165, .116], [1.345, .174, .120], [1.39, .180, .116], [1.43, .177, .104], [1.465, .158, .090], [1.495, .118, .074], [1.525, .070, .060]];
  b.loft(TR.map(([y, a, f]) => ({ p: [0, y, 0], a, b: f, bb: f * .95, e: .84, w: torsoW(y), ox: t => Math.cos(t) > 0 ? 1 + .11 * gs(y - 1.360, .042) * gs(Math.abs(Math.sin(t)) - .48, .30) - .05 * gs(y - 1.36, .06) * gs(Math.sin(t), .12) : 1 + .05 * gs(y - 1.38, .06) * gs(Math.abs(Math.sin(t)) - .5, .3) })), 40, { col: s => s < 2 ? c.pant : s < 7 ? c.band : c.skin, id: s => s < 2 ? 2 : s < 7 ? 6 : 3, mat: [0, .12, 1] });
  // the robe has slipped off the sword arm: open strip from the left lapel round the back to the right hip
  const RB = [[.885, .160, .120, .124], [.95, .154, .116, .118], [1.0, .151, .113, .114], [1.04, .149, .111, .111], [1.07, .152, .114, .114], [1.12, .150, .113, .112], [1.18, .154, .115, .114], [1.24, .163, .121, .118], [1.30, .175, .129, .123], [1.36, .188, .135, .127], [1.41, .196, .132, .125], [1.45, .190, .120, .118], [1.485, .160, .106, .104], [1.51, .118, .094, .090], [1.53, .100, .088, .083]];
  const tA = [[.885, .02], [1.05, .0], [1.12, .07], [1.2, .22], [1.3, .38], [1.4, .50], [1.485, .66], [1.53, .80]], tB = [[.885, TAU - .02], [1.04, TAU - .05], [1.08, TAU - .45], [1.12, TAU - 1.0], [1.18, 4.65], [1.24, 4.25], [1.30, 3.92], [1.36, 3.68], [1.41, 3.55], [1.485, 3.42], [1.53, 3.36]];
  const rb = (y, t, g = 0) => { const [a, f, k] = curveAt(RB, y), s = Math.sin(t), q = Math.cos(t); return [Math.sign(s) * Math.pow(Math.abs(s), .86) * (a + g), y, Math.sign(q) * Math.pow(Math.abs(q), .86) * ((q > 0 ? f : k) + g)]; };
  const rw = y => y < .95 ? H : torsoW(y);
  b.grid(44, 22, (i, j) => { const y = lerp(.885, 1.53, j / 22), a = curveAt(tA, y)[0], z = curveAt(tB, y)[0], u = i / 44; return { p: rb(y, lerp(a, z, u)), w: rw(y) }; }, { col: i => i < 3 || i > 41 ? c.hem : c.robe, id: 1, mat: [0, .1, 1], flip: false });
  // rolled lapel along the open edge
  for (const [tb, d] of [[tA, .012], [tB, -.012]]) { const R_ = []; for (let j = 0; j <= 16; j++) { const y = lerp(1.05, 1.53, j / 16), t = curveAt(tb, y)[0], p = rb(y, t + d * 2, .006), q = rb(y, t, 1), l = Math.hypot(q[0], q[2]) || 1; R_.push({ p, a: .020, b: .010, u: [q[2] / l, 0, -q[0] / l], v: [q[0] / l, 0, q[2] / l], w: rw(y) }); } b.loft(R_, 8, { col: c.hem, id: 1, mat: [0, .1, .9], cap0: true, cap1: true }); }
  // the slipped half, bunched at the right hip
  { const R_ = []; for (let j = 0; j <= 14; j++) { const t = lerp(TAU - .35, 3.7, j / 14), p = rb(1.085 + .02 * Math.sin(j * .9), t, .020 + .008 * Math.sin(j * 1.7)); R_.push({ p, a: .026 + .008 * Math.sin(j * 2.3), b: .040 + .008 * Math.cos(j * 1.9), u: [Math.sin(t), 0, Math.cos(t)], v: [0, 1, 0], w: [[0, .55], [1, .45]] }); } b.loft(R_, 10, { col: (s, k) => k < 5 ? c.robe : c.robe2, id: 1, mat: [0, .1, 1], cap0: true, cap1: true }); }
  // obi, cord and knot
  const obi = [[.955, .153, .118], [.965, .166, .131], [1.0, .167, .131], [1.035, .164, .128], [1.045, .150, .116]];
  b.loft(obi.map(([y, a, f]) => ({ p: [0, y, 0], a, b: f, e: .86, w: [[0, .75], [1, .25]] })), 32, { col: c.belt, id: 1, mat: [0, .2, 1] });
  b.loft([[.988, .168, .133], [.992, .173, .138], [1.008, .173, .138], [1.012, .168, .133]].map(([y, a, f]) => ({ p: [0, y, 0], a, b: f, e: .86, w: [[0, .75], [1, .25]] })), 32, { col: (s, k) => k & 1 ? c.gold : '#8c6424', mat: [0, .5, .8] });
  b.box([-.075, 1.0, .137], [.030, .024, .018], { w: H, col: c.belt, id: 1, flat: false, bev: .8 }); for (const s of [-1, 1]) b.box([-.075 + s * .040, 1.006, .134], [.030, .017, .010], { w: H, col: c.belt, id: 1, flat: false, bev: .8, ax: [[.93, s * .35, 0], [-s * .35, .93, 0], [0, 0, 1]] });
  // scarf: three fat wraps
  b.loft([[1.468, .098, .088, 0], [1.480, .124, .112, .006], [1.500, .128, .118, .010], [1.512, .114, .106, .010], [1.520, .120, .114, .010], [1.542, .116, .112, .012], [1.556, .098, .096, .012], [1.566, .102, .100, .012], [1.582, .092, .092, .010], [1.588, .074, .076, .008]].map(([y, a, f, z]) => ({ p: [0, y, z], a, b: f, e: .95, w: [[B.chest, .7], [B.neck, .3]], ox: t => 1 + .045 * Math.sin(t * 3 + y * 46) + .02 * Math.sin(t * 7 + y * 90) })), 28, { col: s => s === 3 || s === 6 ? c.scarf2 : c.scarf, id: 1, mat: [0, .1, 1] });
  arms(b, { rx: (x, s) => s > 0 && x > .15 && x < .65 ? (x > .22 && x < .57 ? .06 : x > .60 ? .86 : x > .56 ? .55 : .40) : 1, r: s => s < 0 ? 1.04 : .88, col: (x, s) => s > 0 && x > .50 ? c.band : c.skin, id: (x, s) => s < 0 ? 8 : x > .50 ? 6 : 3 });
  // left sleeve, deep and open
  {
    const ua = B.uaL, X = [[.085, .088, .086, .006], [.12, .098, .098, .006], [.17, .104, .104, .002], [.23, .102, .106, -.004], [.30, .098, .106, -.012], [.37, .096, .112, -.022], [.43, .096, .124, -.036], [.48, .098, .142, -.056], [.53, .100, .164, -.080], [.57, .102, .182, -.100], [.60, .103, .194, -.113], [.618, .103, .198, -.117], [.640, .103, .201, -.120]];
    b.loft(X.map(([x, r, h, d]) => ({ p: [x, 1.46 + d, 0], a: r * .90, b: h * .90, e: .9, w: x < .15 ? [[B.chest, .7], [ua, .3]] : limbW(x, .455, ua, B.slv, .05) })), 28, { u: [0, 0, 1], v: [0, 1, 0], col: k => k >= 11 ? c.hem : k >= 10 ? '#f0a03c' : c.robe, id: 1, mat: [0, .12, 1] });
  }
  // prayer beads on the sword wrist, one large
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = i ? .0095 : .015; b.box([-.700, 1.46 + Math.sin(a) * .041, Math.cos(a) * .044], [r, r, r], { w: [[B.faR, 1]], col: i % 4 ? '#5a1210' : c.gold, mat: [0, .9, .7], bev: .95, flat: false }); }
  hands(b, s => s < 0 ? { col: c.skin, id: 8, mat: [0, .15, .8] } : { col: c.skin, id: 3, mat: [0, .1, .8], nail: '#f3c5ab' }, 1.12);
  // hakama: deep pleats, flared
  for (const s of [-1, 1]) {
    const t = s < 0 ? B.thR : B.thL, sh = s < 0 ? B.shR : B.shL;
    const Y = [[.985, .088, .098, .066], [.90, .104, .118, .088], [.78, .113, .126, .098], [.64, .124, .136, .102], [.56, .131, .143, .104], [.48, .140, .150, .106], [.38, .152, .160, .110], [.28, .164, .172, .113], [.195, .176, .183, .116], [.165, .175, .182, .116]];
    b.loft(Y.map(([y, a, f, x], i) => ({ p: [s * x, y, -.004], a, b: f, ox: q => { const k = (q * 11 / TAU) % 1; return 1 + (.010 + i * .0085) * (1 - k * 2); }, w: y > .93 ? [[0, .75], [t, .25]] : limbW(-y, -.5, t, sh, .07) })), 44, { col: (k, j) => k === 8 ? c.hem : j % 4 === 3 ? c.pant2 : c.pant, id: 2, mat: [0, .08, 1] });
    b.loft([[.34, .058], [.24, .050], [.15, .040], [.08, .040]].map(([y, r]) => ({ p: [s * .095, y, -.004], a: r, b: r * 1.08, w: [[sh, 1]] })), 12, { col: c.band, id: 6, mat: [0, 0, 1] });
  }
  feet(b, '#efeade', '#3a1c16', { toe: '#5a5560', strap: c.belt });
  // scabbard on the left hip, lacquered, with a cord
  const sx = v3(.176, 1.0, .10), sd = v3(.06, -.30, -.95).normalize();
  b.loft([0, .02, .06, .4, .70, .74].map((t, i) => { const p = sx.clone().addScaledVector(sd, t); p.x += Math.sin(t * 2) * .02; return { p: p.toArray(), a: i === 0 || i === 2 || i === 3 || i === 4 ? .018 : i === 5 ? .012 : .022, b: .029, w: H, u: [1, 0, 0], v: [0, .95, -.3] }; }), 14, { col: k => k === 0 || k === 4 ? c.gold : k === 1 ? c.belt : '#1a141c', mat: [0, .9, 1], cap0: true, cap1: true });
  for (const [q, k] of [[.10, 0], [.115, 1], [.13, 0]]) { const p = sx.clone().addScaledVector(sd, q); b.loft([-.004, .004].map(e => ({ p: p.clone().addScaledVector(sd, e).toArray(), a: .023, b: .033, w: H, u: [1, 0, 0], v: [0, .95, -.3] })), 12, { col: k ? c.gold : c.belt, mat: [0, .3, .6], cap0: true, cap1: true }); }
  // katana, held at BIND.wpn, blade along +Z, edge toward -X
  const W = [[B.wpn, 1]], wx = BIND.wpn[0], wy = 1.46;
  b.loft([-.175, -.165, -.12, -.08, -.04, 0, .04, .07].map((z, i) => ({ p: [wx, wy, z], a: i ? .0135 : .016, b: .0175, w: W })), 8, { u: [0, 1, 0], v: [1, 0, 0], col: (k, j) => k === 0 ? c.gold : (j + k * 2) % 4 < 2 ? c.belt : '#17141b', mat: [0, .3, .8], cap0: true });
  b.loft([[.068, .012], [.071, .042], [.083, .044], [.086, .012]].map(([z, r]) => ({ p: [wx, wy, z], a: r, b: r * 1.05, w: W, ox: t => 1 + .10 * Math.cos(t * 4) })), 24, { u: [0, 1, 0], v: [1, 0, 0], col: k => k === 1 ? '#6d4d1e' : c.gold, id: 5, mat: [0, .9, .8], cap0: true, cap1: true });
  b.loft([[.084, .008, .019], [.112, .007, .018]].map(([z, a, h]) => ({ p: [wx + .002, wy, z], a, b: h, w: W })), 8, { u: [0, 1, 0], v: [1, 0, 0], col: c.gold, id: 5, mat: [0, .9, .6], cap0: true, cap1: true });
  const L = .95, sec = []; for (let i = 0; i <= 16; i++) { const t = i / 16; sec.push([.085 + t * L, .036 * t * t, t > .96 ? .15 : t > .90 ? .62 : 1]); }
  const V = [], T = [], K = [];
  sec.forEach(([z, cv, k]) => { V.push([wx + .015 + cv, wy + .0045, z], [wx + .015 + cv, wy - .0045, z], [wx + .001 + cv, wy - .0060, z], [wx - .018 * k + cv + (1 - k) * .012, wy, z], [wx + .001 + cv, wy + .0060, z]); });
  for (let i = 0; i < 16; i++) for (let k = 0; k < 5; k++) { const p = i * 5 + k, q = i * 5 + (k + 1) % 5; T.push([p, q, q + 5], [p, q + 5, p + 5]); K.push(k, k); }
  const inv = T.map(([x, y, z]) => [x, z, y]);
  const fixed = (() => { let s = 0; T.forEach(t => { const [A, B_, C_] = t.map(j => v3(...V[j])); const n = B_.clone().sub(A).cross(C_.clone().sub(A)); s += n.y * (A.y - wy) + n.x * (A.x - wx - .01); }); return s < 0 ? inv : T; })();
  b.add(V, fixed, { w: () => W, id: 10, flat: true, col: f => K[f] === 2 || K[f] === 3 ? c.edge : K[f] === 0 ? '#4a4652' : c.metal, mat: f => K[f] === 2 || K[f] === 3 ? [.75, 0, .5] : [0, .9, .5] });

  // hair: ragged fringe, wild crown, tied tail
  scalp(b, c, t => t < .5 ? lerp(.152, .148, t / .5) : t < 1.15 ? lerp(.148, .100, (t - .5) / .65) : t < 1.5 ? lerp(.100, .030, (t - 1.15) / .35) : t < 2.0 ? lerp(.030, .012, (t - 1.5) / .5) : lerp(.012, -.030, (t - 2.0) / 1.15));
  const hair = (bone, awk) => {
    const w = [[bone, 1]], o = { w, col: c.hair, mat: awk ? [.85, .3, .8] : [0, .25, .8] };
    const F = ([x, y, z]) => awk ? [x * 1.10, y + .026 + Math.abs(x) * .16, z + .010] : [x, y, z], f = Object.assign({ seg: 10, n: 8, th: .55, pk: .36, pw: .80 }, o, awk ? { mat: [.35, .3, .8] } : {}), fl = Object.assign({}, o, { pk: .14, pw: 1.02, th: .78, seg: 13 });
    for (const [az, el, tip, wd, lf] of [[-.86, .84, [-.118, .066, .072], .036, .040], [-.44, 1.00, [-.072, .086, .126], .034, .050], [-.04, 1.08, [.012, .060, .142], .022, .056], [.32, 1.02, [.060, .108, .130], .032, .052], [.80, .84, [.120, .084, .078], .034, .042]]) lock(b, az, el, F(tip), wd, lf, f);
    for (const s of [-1, 1]) lock(b, s * 1.34, .24, awk ? [s * .122, .010, .014] : [s * .108, -.018, .012], .021, .024, f);
    if (awk) {
      // one blaze, not a row of feathers: wide roots that run together, points licking up and back
      for (const [az, el, t, wd, lf, sp, go] of [
        [.10, 1.24, [.190, .640, -.060], .084, .070, [-.085, -.05, .05], [.25, .7, .75]], [-.55, 1.16, [-.020, .430, -.050], .066, .066, [.06, .06, .03], [-.6, .6, .55]], [.70, 1.14, [.330, .400, -.090], .066, .066, [-.02, -.10, .04], [.7, .6, .5]],
        [-1.20, .92, [-.185, .270, -.130], .060, .062, [.04, -.10, .03], [-1, .45, .15]], [1.25, .90, [.370, .215, -.170], .060, .060, [-.05, .08, .02], [1, .4, .15]], [3.1, 1.24, [.130, .470, -.290], .074, .066, [-.10, .03, .02], [-.1, .8, -.5]],
        [-2.20, .82, [-.225, .200, -.350], .066, .056, [.05, .10, .02], [-.7, .5, -.5]], [2.25, .80, [.220, .130, -.360], .066, .056, [-.06, .10, .02], [.7, .5, -.5]], [-1.62, .42, [-.235, .110, -.120], .046, .040, [0, 0, 0], [-1, .1, .1]], [1.64, .40, [.245, .075, -.150], .046, .040, [0, 0, 0], [1, .1, .1]],
        [-2.62, .30, [-.140, .010, -.270], .046, .036, [0, 0, 0], [-.6, .1, -.7]], [2.66, .26, [.140, -.020, -.260], .046, .036, [0, 0, 0], [.6, .1, -.7]], [3.14, -.02, [.010, -.080, -.170], .040, .024, [0, 0, 0], [0, -.2, -1]]]) clump(b, az, el, t, wd, lf, Object.assign({}, fl, { go: v3(...go).normalize() }), sp);
      return;
    }
    // six masses, none the same length, thrown back and to one side
    const T = (x, y, z) => [x, y, z], big = [
      [.30, 1.10, T(.075, .455, .050), .050, .060, [-.075, -.02, .03], [.10, .8, .6]], [-.62, 1.18, T(-.120, .350, .040), .044, .055, [.035, .05, .02], [-.4, .8, .5]],
      [-1.30, .80, T(-.285, .270, -.060), .046, .050, [.02, -.07, .02], [-.8, .7, .1]], [1.22, .84, T(.225, .325, -.055), .048, .055, [.03, -.09, .02], [.7, .9, .1]],
      [3.05, 1.16, T(.020, .375, -.260), .054, .060, [-.09, .01, 0], [0, 1, -.1]], [-2.20, .74, T(-.215, .150, -.265), .048, .050, [.05, .07, 0], [-.7, .5, -.6]], [2.25, .70, T(.200, .110, -.245), .046, .050, [-.03, .08, 0], [.7, .5, -.6]]];
    for (const [az, el, t, wd, lf, sp, go] of big) clump(b, az, el, t, wd, lf, Object.assign({ go: v3(...go).normalize() }, o), sp);
    const M = (x, y, z) => [x, y, z];
    for (const [az, el, t, wd, lf] of [[-1.62, .36, M(-.195, .035, -.070), .034, .032], [1.64, .34, M(.182, .050, -.085), .034, .032], [-2.62, .26, M(-.130, -.030, -.205), .036, .030], [2.66, .22, M(.120, -.045, -.195), .036, .030], [3.14, -.05, M(.010, -.090, -.150), .034, .022], [-.10, 1.40, M(-.050, .420, -.110), .036, .050], [.95, 1.22, M(.150, .300, -.170), .034, .045], [2.9, .62, M(.060, .140, -.300), .036, .040]]) lock(b, az, el, t, wd, lf, Object.assign({ seg: 9, n: 7, th: .55, pw: .78 }, o));
    for (const [az, el, t] of [[-.75, 1.05, M(-.165, .235, .105)], [.62, 1.1, M(.140, .245, .100)], [-2.8, 1.2, M(-.080, .430, -.200)]]) lock(b, az, el, t, .010, .045, o);
  };
  hair(B.hrA, false); hair(B.hrB, true);
  tailHair(b, c.hair, [[0, .020, .60, .052], [-.034, .004, .50, .042, 1.9], [.034, .004, .54, .044, 1.7], [0, -.026, .44, .042], [.020, .040, .38, .028, 2.8, 2.6], [-.026, .034, .30, .022, 3.4, 2.4]], [0, .25, .85]);
  b.loft([[-.020, .032], [-.008, .044], [.008, .046], [.022, .044], [.034, .034]].map(([t, r]) => ({ p: [0, 1.78 - t * .35, -.13 - t * .94], a: r, b: r, w: [[B.head, 1]] })), 14, { u: [1, 0, 0], v: [0, .94, -.35], col: k => k === 1 || k === 2 ? c.gold : c.belt, mat: [0, .4, 1] });
  const legs = [[B.thR, B.shR, .15], [B.thL, B.shL, .15], [B.shR, B.ftR, .15], [B.shL, B.ftL, .15]];
  const cloths = [
    { nx: 11, ny: 10, slit: 5, fold: [3, .022, 3], bone: B.hips, rest: (i, j) => { const t = (i / 10 - .5) * 3.9, r = 1 + j * .070; return [Math.sin(t) * .160 * r, 1.0 - j * .070, -Math.cos(t) * .124 * r]; }, caps: legs, look: { a: c.robe, b: c.robe2, c: c.hem, mode: 1 } },
    { nx: 6, ny: 8, bone: B.hips, drag: .96, rest: (i, j) => { const t = lerp(TAU - .55, 3.75, i / 5), r = 1.10 + j * .045; return [Math.sin(t) * .166 * r, 1.075 - j * .062, Math.cos(t) * .130 * r]; }, caps: legs, look: { a: c.robe2, b: c.robe, c: c.hem, mode: 1 } },
    { nx: 5, ny: 14, tw: 1.5, bone: B.chest, stiff: 3, air: .6, grav: .0020, drag: .975, rest: (i, j) => [.055 + (i / 4 - .5) * .17 * (1 - .45 * j / 13), 1.53 - j * .048, -.112 - j * .085], caps: [[0, 2, .16]], look: { a: c.scarf, b: c.scarf2, c: '#f0a03c', mode: 3 } },
    { nx: 5, ny: 12, tw: 1.3, bone: B.chest, stiff: 3, air: .6, grav: .0023, drag: .972, rest: (i, j) => [-.050 + (i / 4 - .5) * .15 * (1 - .45 * j / 11), 1.53 - j * .058, -.112 - j * .076], caps: [[0, 2, .16]], look: { a: c.scarf, b: c.scarf2, c: '#f0a03c', mode: 3 } }
  ];
  return { geo: b.geo(), cloths, crest: () => crest('篝', true), tail: [0, -.62, -.78] };
};

MODEL.setsuna = c => {
  const b = new Builder(), H = [[B.hips, 1]], C = [[B.chest, 1]];
  buildHead(b, c);
  // sleeveless high-collared suit with gold piping
  const TR = [[.84, .120, .092], [.92, .136, .102], [1.0, .120, .092], [1.06, .108, .084], [1.12, .108, .084], [1.17, .117, .092], [1.22, .130, .104], [1.27, .142, .117], [1.32, .152, .123], [1.37, .158, .119], [1.42, .156, .104], [1.455, .142, .088], [1.495, .092, .068], [1.535, .064, .060], [1.565, .066, .064]];
  b.loft(TR.map(([y, a, f]) => ({ p: [0, y, 0], a, b: f, bb: f * .88, e: .88, w: y > 1.52 ? [[B.neck, 1]] : torsoW(y) })), 32, { col: (s, k, n) => { const q = Math.min(k, n - 1 - k); return s === 13 ? c.trim : (s === 4 || s === 5) && q > 7 ? c.sash : c.suit; }, id: 7, mat: [0, .5, 1] });
  // chest guard: two plates that meet over a lit core
  const PU = [0, .085, .125, .27, .42, .57, .72, .855, .90, 1], PV = [0, .115, .165, .34, .52, .68, .835, .885, 1], lip = (k, n) => { const q = Math.min(k, n - k); return q < 2 ? .015 : q === 2 ? -.002 : .006; };
  for (const s of [-1, 1]) b.grid(9, 8, (i, j) => { const U_ = PU[i], V_ = PV[j], y = lerp(1.215 + .035 * U_, 1.435 - .02 * U_, V_), t = s * lerp(.05, 1.45, U_), [a, f] = curveAt(TR.map(r => [r[0], r[1], r[2]]), y), g = .018 + .012 * Math.sin(V_ * PI) + Math.max(lip(i, 9) === .015 || lip(j, 8) === .015 ? .015 : -1, Math.min(lip(i, 9), lip(j, 8))); return { p: [Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), .88) * (a + g), y, Math.pow(Math.max(0, Math.cos(t)), .88) * (f + g)], w: C }; }, { col: (i, j) => i === 0 || i === 8 || j === 0 || j === 7 ? c.trim : i === 1 || i === 7 || j === 1 || j === 6 ? '#0d0e1a' : c.metal, id: (i, j) => i > 1 && i < 7 && j > 1 && j < 6 || i === 0 || i === 8 || j === 0 || j === 7 ? 5 : 0, mat: [0, .8, 1], flip: s < 0 });
  // three bands over the belly, each lapping the one below
  for (let k = 0; k < 3; k++) { const y0 = 1.052 + k * .056, R_ = [[0, .004], [.002, .016], [.012, .019], [.046, .014], [.058, .002]].map(([dy, g]) => { const y = y0 + dy, [a, f] = curveAt(TR.map(r => [r[0], r[1], r[2]]), y); return { p: [0, y, 0], a: a + g, b: f + g, bb: f * .88 + g, e: .88, w: torsoW(y) }; }); b.loft(R_, 28, { col: s_ => s_ < 2 ? c.trim : c.metal, id: 5, mat: [0, .8, 1] }); }
  b.box([0, 1.335, .142], [.018, .026, .012], { w: C, col: c.glow, mat: [.9, 0, .8], bev: .7, ax: [[.7, .7, 0], [-.7, .7, 0], [0, 0, 1]] });
  for (const s of [-1, 1]) b.box([s * .030, 1.335, .143], [.012, .007, .008], { w: C, col: c.trim, id: 5, mat: [0, .9, .7], bev: .7 });
  // sash and buckle
  b.loft([[.955, .142, .110], [.966, .156, .122], [1.0, .148, .117], [1.032, .138, .110], [1.042, .124, .100]].map(([y, a, f]) => ({ p: [0, y, 0], a, b: f, e: .9, w: [[0, .75], [1, .25]] })), 28, { col: s => s === 1 || s === 2 ? c.sash : c.trim, id: s => s === 1 || s === 2 ? 1 : 5, mat: [0, .3, 1] });
  b.box([0, 1.0, .121], [.034, .030, .012], { w: H, col: c.trim, id: 5, mat: [0, .9, 1], bev: .5 }); b.box([0, 1.0, .131], [.013, .013, .008], { w: H, col: c.glow, mat: [.7, 0, .6], bev: .7, ax: [[.7, .7, 0], [-.7, .7, 0], [0, 0, 1]] });
  arms(b, { rx: (x, s) => x > .145 && x < .33 ? .80 : 1, r: .93, col: x => x > .50 ? c.metal : x < .165 ? c.suit : c.skin, id: x => x > .50 ? 5 : x < .165 ? 7 : 9, mat: x => x > .5 ? [0, .8, 1] : [0, .2, 1] });
  for (const s of [-1, 1]) {
    const fa = s < 0 ? B.faR : B.faL, ua = s < 0 ? B.uaR : B.uaL, w = [[fa, 1]], uv = { u: [0, 0, 1], v: [0, 1, 0] };
    b.loft([[.300, .058], [.303, .066], [.325, .067], [.328, .058]].map(([x, r]) => ({ p: [s * x, 1.46, .004], a: r, b: r * 1.02, w: [[ua, 1]] })), 18, Object.assign({ col: c.trim, id: 5, mat: [0, .9, .9] }, uv));                // armlet
    // gauntlet: flared cuff, segmented plates, lit channels
    b.loft([[.492, .058], [.497, .078], [.525, .080], [.532, .068], [.60, .066], [.605, .060], [.665, .056], [.67, .051], [.712, .049], [.716, .057], [.734, .055], [.738, .042]].map(([x, r]) => ({ p: [s * x, 1.46, 0], a: r, b: r, e: .88, w })), 20, Object.assign({ col: (k, j) => k < 2 || k > 8 ? c.trim : k === 4 || k === 6 ? '#191a2a' : (j === 4 || j === 15) ? c.glow : c.metal, id: (k, j) => k >= 2 && k <= 8 && (j === 4 || j === 15) ? 0 : 5, mat: (k, j) => k >= 2 && k <= 8 && k !== 4 && k !== 6 && (j === 4 || j === 15) ? [.9, 0, 1] : [0, .9, 1] }, uv));
    b.spike([s * .52, 1.46, -.070], [-s * .5, .1, -1], [-s, .15, -.4], .11, .026, { w, col: () => c.trim, mat: () => [0, .9, .9], th: .5 });       // elbow fin
  }
  hands(b, () => ({ col: c.metal, id: 5, mat: [0, .6, .8], extra: (b, s, F, W, sc) => {
    // knuckle guards and a plate over the back of the hand
    [-.0318, -.0110, .0102, .0318].forEach((z, i) => b.box(F(.036 + [-.006, -.001, .003, .001][i], .0315 + [-.005, -.001, .001, 0][i], z), [.0125 * sc, .0050 * sc, .0088 * sc], { w: W, col: c.trim, id: 5, mat: [0, .9, .8], bev: .8, ax: [[s * .97, -.24, 0], [s * .24, .97, 0], [0, 0, 1]] }));
    b.box(F(.006, .0225, 0), [.0150 * sc, .0040 * sc, .0230 * sc], { w: W, col: c.metal, id: 5, mat: [0, .9, 1], bev: .7, ax: [[s, .12, 0], [-s * .12, 1, 0], [0, 0, 1]] }); b.box(F(.006, .0275, 0), [.0065 * sc, .0025 * sc, .0065 * sc], { w: W, col: c.glow, mat: [.8, 0, .4], bev: .7, ax: [[s * .7, 0, .7], [0, 1, 0], [-s * .7, 0, .7]] });
  } }), 1.28);
  // legs: fitted trousers, armoured boots
  for (const s of [-1, 1]) {
    const t = s < 0 ? B.thR : B.thL, sh = s < 0 ? B.shR : B.shL;
    const Y = [[.98, .070, .082, .062], [.92, .090, .104, .076], [.84, .095, .106, .086], [.75, .090, .098, .092], [.66, .080, .087, .095], [.57, .069, .074, .095], [.50, .062, .069, .095], [.44, .060, .066, .095], [.36, .062, .070, .095], [.24, .050, .056, .095], [.12, .040, .046, .095]];
    b.loft(Y.map(([y, a, f, x]) => ({ p: [s * x, y, y < .42 && y > .2 ? -.006 : 0], a, b: f, w: y > .93 ? [[0, .7], [t, .3]] : limbW(-y, -.5, t, sh, .06) })), 20, { col: (k, j) => k < 6 && (s < 0 ? j === 14 : j === 5) ? c.trim : c.suit, id: 7, mat: [0, .35, 1] });
    b.loft([[.735, .094], [.732, .101], [.708, .099], [.705, .090]].map(([y, r]) => ({ p: [s * .093, y, 0], a: r * .96, b: r * 1.04, w: [[t, 1]] })), 18, { col: c.sash, id: 1, mat: [0, .3, .8] });
    b.loft([[.492, .070], [.480, .088], [.455, .086], [.445, .078], [.36, .081], [.34, .078], [.335, .073], [.22, .065], [.215, .060], [.12, .057], [.10, .062], [.075, .060]].map(([y, r]) => ({ p: [s * .095, y, .002 - (y < .4 && y > .25 ? .006 : 0)], a: r * .92, b: r, w: [[sh, 1]] })), 18, { col: k => k === 0 || k === 1 || k === 9 || k === 10 ? c.trim : c.boot, id: k => k === 0 || k === 1 || k === 9 || k === 10 ? 5 : 7, mat: [0, .7, 1] });
    b.box([s * .095, .505, .080], [.038, .052, .020], { w: [[sh, .6], [t, .4]], col: c.trim, id: 5, mat: [0, .8, 1], bev: .7 }); b.box([s * .095, .515, .100], [.014, .024, .006], { w: [[sh, .6], [t, .4]], col: c.glow, mat: [.7, 0, .5], bev: .7 });
    b.loft([[.42, .010, .074], [.40, .026, .088], [.28, .022, .080], [.16, .014, .066], [.13, .004, .060]].map(([y, a, z]) => ({ p: [s * .095, y, z - .006], a, b: .010, w: [[sh, 1]] })), 8, { col: c.metal, id: 5, mat: [0, .9, .9], cap0: true, cap1: true });       // shin plate
  }
  feet(b, c.boot, c.trim, { spec: .7, id: 7 });
  // pauldrons in two layers, the outer point lifted; the coat hangs from them
  for (const s of [-1, 1]) {
    const ua = s < 0 ? B.uaR : B.uaL, o = { u: [0, 0, 1], v: [0, 1, 0], mat: [0, .7, 1], skip: (k, j) => j > 6 && j < 17 };
    const shell = (X, w, tr) => b.loft(X.map(([x, y, r, h]) => ({ p: [s * x, y, -.004], a: r, b: h, e: .86, w })), 24, Object.assign({}, o, { col: (k, j) => k === tr || k === tr - 1 && 0 || j === 6 || j === 17 ? c.trim : c.coat, id: 5 }));
    // lower plate rides the arm
    shell([[.150, 1.470, .100, .070], [.200, 1.468, .112, .080], [.250, 1.462, .112, .080], [.292, 1.458, .104, .074], [.300, 1.458, .108, .078], [.322, 1.457, .104, .074], [.324, 1.457, .092, .062]], [[B.chest, .35], [ua, .65]], 4);
    // upper plate: broad over the shoulder, drawn out to a raised point
    shell([[.082, 1.494, .078, .048], [.092, 1.496, .096, .062], [.110, 1.499, .108, .072], [.165, 1.512, .126, .084], [.215, 1.530, .122, .078], [.255, 1.548, .104, .062], [.262, 1.552, .108, .064], [.285, 1.562, .092, .050], [.325, 1.584, .046, .022], [.352, 1.600, .006, .004]], [[B.chest, .78], [ua, .22]], 6);
    b.loft([[.262, 1.552, .110, .066], [.285, 1.562, .095, .053], [.325, 1.585, .049, .025], [.356, 1.603, .006, .004]].map(([x, y, r, h]) => ({ p: [s * x, y + .001, -.004], a: r, b: h, e: .86, w: [[B.chest, .78], [ua, .22]] })), 24, Object.assign({}, o, { col: c.trim, id: 5 }));
    b.box([s * .190, 1.606, -.004], [.020, .010, .026], { w: [[B.chest, .78], [ua, .22]], col: c.glow, mat: [.7, 0, .6], bev: .8, ax: [[s * .94, .33, 0], [-s * .33, .94, 0], [0, 0, 1]] });
  }
  b.grid(26, 5, (i, j) => { const t = lerp(.62, TAU - .62, i / 26), fr = sstep(.62, 1.75, Math.min(t, TAU - t)), y = 1.462 + j / 5 * lerp(.040, .150, fr), r = .112 + .026 * Math.pow(j / 5, 1.6) * lerp(.6, 1, fr) + (j === 0 ? .010 : 0); return { p: [Math.sin(t) * r * 1.02, y, Math.cos(t) * r * .92 - .020], w: C }; }, { col: (i, j) => j === 4 || i === 0 || i === 25 ? c.trim : c.coat, id: 1, mat: [0, .15, 1] });        // standing collar
  // broken halo behind the shoulders
  // a broken halo: six equal blades on one tilted ring, clear of the hair
  for (let n = 0; n < 6; n++) {
    const m = n / 6 * TAU + .26, R_ = [], T = .34, ct = Math.cos(T), sn = Math.sin(T);
    for (let i = 0; i <= 10; i++) { const u = i / 10, a = m + (u - .5) * .80, k = Math.pow(Math.sin(Math.min(1, u * 1.04 + .001) * PI), .55), r = .40 + .012 * Math.sin(u * PI), P = q => [Math.cos(a) * q, 1.60 + Math.sin(a) * q * ct, -.50 - Math.sin(a) * q * sn]; R_.push({ p: P(r), a: .0190 * k + .0006, b: .0065 * k + .0006, u: [Math.cos(a), Math.sin(a) * ct, -Math.sin(a) * sn], v: [0, sn, ct], w: [[B.halo, 1]] }); }
    b.loft(R_, 8, { col: (k, j) => j > 3 && j < 8 ? c.glow : c.trim, id: (k, j) => j > 3 && j < 8 ? 0 : 5, mat: (k, j) => j > 3 && j < 8 ? [.45, 0, .7] : [0, .8, .8] });
  }
  // hair: parted fringe over one eye, long side locks, swept mane
  scalp(b, c, t => t < .5 ? lerp(.156, .150, t / .5) : t < 1.15 ? lerp(.150, .096, (t - .5) / .65) : t < 1.5 ? lerp(.096, .026, (t - 1.15) / .35) : t < 2.0 ? lerp(.026, .008, (t - 1.5) / .5) : lerp(.008, -.035, (t - 2.0) / 1.15));
  const hair = (bone, awk) => {
    const w = [[bone, 1]], o = { w, col: c.hair, mat: awk ? [.75, .2, .8] : [0, .10, .8] }, f = Object.assign({ seg: 10, n: 7, th: .52, pk: .36, pw: .80 }, o, awk ? { mat: [.50, .2, .8] } : {});
    const F = ([x, y, z]) => awk ? [x * 1.12, y + .024 + Math.abs(x) * .18, z + .010] : [x, y, z], fl = Object.assign({}, o, { pk: .14, pw: 1.02, th: .78, seg: 13 });
    for (const [az, el, tip, wd, lf] of [[-.98, .70, [-.112, .010, .058], .032, .036], [-.62, .92, [-.086, .030, .112], .036, .046], [-.22, 1.05, [-.034, .056, .136], .030, .054], [.18, 1.05, [.034, .100, .130], .024, .052], [.52, .94, [.086, .062, .108], .034, .046], [.96, .72, [.114, .022, .064], .031, .036]]) lock(b, az, el, F(tip), wd, lf, f);
    for (const s of [-1, 1]) { lock(b, s * 1.30, .18, awk ? [s * .150, -.095, .040] : [s * .120, -.175, .030], .023, .030, f); lock(b, s * 1.54, .30, awk ? [s * .200, -.020, -.030] : [s * .136, -.120, -.012], .028, .034, f); }
    if (awk) {
      // weightless: the whole mane floats up and back in a few long, overlapping swells
      for (const [az, el, t, wd, lf, sp, go] of [
        [.10, 1.26, [-.190, .560, -.150], .088, .062, [.09, -.04, .04], [.5, .6, .7]], [-.70, 1.16, [-.340, .360, -.120], .068, .060, [.05, .07, .03], [-.75, .5, .5]], [.75, 1.14, [.040, .400, -.190], .068, .060, [.04, -.10, .03], [.75, .5, .5]],
        [-1.25, .90, [-.390, .180, -.190], .062, .058, [.05, -.10, .03], [-1, .3, .2]], [1.28, .88, [.255, .200, -.230], .062, .058, [-.06, .10, .02], [1, .3, .2]], [3.1, 1.22, [-.120, .420, -.390], .080, .064, [-.11, .04, .02], [.1, .7, -.6]],
        [-2.20, .80, [-.260, .130, -.420], .072, .054, [.06, .10, .02], [-.7, .4, -.5]], [2.25, .78, [.250, .080, -.430], .072, .054, [-.06, .11, .02], [.7, .4, -.5]], [-1.66, .40, [-.290, .050, -.170], .050, .040, [0, 0, 0], [-1, 0, .1]], [1.68, .38, [.290, .015, -.190], .050, .040, [0, 0, 0], [1, 0, .1]],
        [-2.66, .28, [-.170, -.060, -.330], .052, .036, [0, 0, 0], [-.6, .1, -.7]], [2.70, .24, [.160, -.090, -.320], .052, .036, [0, 0, 0], [.6, .1, -.7]], [3.14, -.05, [.010, -.140, -.200], .044, .022, [0, 0, 0], [0, -.2, -1]]]) clump(b, az, el, t, wd, lf, Object.assign({}, fl, { go: v3(...go).normalize() }), sp);
    } else {
      for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
        const az = s * lerp(k ? 1.25 : 1.02, 3.02, i / 5), m = J(40 + k, i * 2 + s), g = .014 + k * .012, y = lerp(-.020, -.090, i / 5) + .085 * m + k * .045, e = skull(az, .05, .036 + .045 * m + k * .014), P = q => [q[0], q[1] + 1.6, q[2]];
        b.tuft([P(skull(az * .30, 1.42, -.002)), P(skull(az * .78, 1.02, g + .020)), P(skull(az, .40, g + .024)), [e[0], 1.6 + y, e[2]]], .036 + .012 * m, [0, 1.69, -.01], Object.assign({ seg: 9, n: 7, seed: J(79, i * 3 + k + s) }, o));
      }
      for (const [az, el, t, wd, lf] of [[-2.35, .80, [-.225, .030, -.250], .044, .042], [2.45, .78, [.205, -.010, -.270], .044, .042], [-1.86, .40, [-.205, -.060, -.120], .038, .034], [1.88, .38, [.192, -.085, -.130], .038, .034], [-2.72, .24, [-.120, -.150, -.190], .040, .030], [2.78, .20, [.105, -.170, -.180], .040, .030], [3.14, -.1, [0, -.130, -.145], .036, .020]]) clump(b, az, el, t, wd, lf, o, [0, .05, .02]);
    }
    lock(b, .3, 1.35, awk ? [.130, .430, .060] : [.060, .285, -.030], .009, .055, Object.assign({}, o, { k2: 1.5 }));
  };
  hair(B.hrA, false); hair(B.hrB, true);
  tailHair(b, c.hair, [[0, .030, .74, .064], [-.055, .018, .62, .056], [.055, .018, .67, .056], [-.088, -.004, .50, .046, 1.6], [.088, -.004, .56, .046, 1.6], [0, -.030, .62, .056], [-.024, .050, .46, .032, 3.2, 2.2], [.030, .046, .38, .026, 3.6, 2.4]], [0, .10, .85]);
  const cloths = [{
    nx: 23, ny: 12, hang: .14, skull: .20, inh: [.58, .62], back: .24, fold: [5.5, .066, 3], bone: B.chest, stiff: 5, air: .5, grav: .0034, drag: .968,
    rest: (i, j) => { const t = (i / 22 - .5) * 2.40, r = 1 + j * .105; return [Math.sin(t) * .250 * r, 1.520 - .045 * Math.abs(Math.sin(t)) - j * .102, -Math.cos(t) * .138 * r - .012 - j * .011]; },
    caps: [[0, 2, .175], [B.neck, B.head, .165], [B.thR, B.shR, .125], [B.thL, B.shL, .125], [B.shR, B.ftR, .10], [B.shL, B.ftL, .10]],
    look: { a: c.coat, b: c.lining, c: c.trim, mode: 2, map: () => crest('刹那') }
  }, { nx: 4, ny: 10, cap: .02, bone: B.hips, stiff: 3, drag: .965, rest: (i, j) => [.105 + (i / 3 - .5) * .085, 1.0 - j * .056, .100 + j * .006], caps: [[B.thL, B.shL, .112], [B.shL, B.ftL, .095]], look: { a: c.sash, b: c.lining, c: c.trim, mode: 3 } }];
  return { geo: b.geo(), cloths, crest: () => crest('刹', true), tail: [0, -.80, -.60] };
};

/* A lighter stand-in for passes that only need the silhouette: vertices in the same small cell on the same bone are welded. */
const weld = (geo, cell) => {
  const P = geo.attributes.position.array, S = geo.attributes.skinIndex.array, I = geo.index.array, map = new Map(), rep = new Uint32Array(P.length / 3), out = [];
  for (let i = 0; i < rep.length; i++) { const k = Math.round(P[i * 3] / cell) + '|' + Math.round(P[i * 3 + 1] / cell) + '|' + Math.round(P[i * 3 + 2] / cell) + '|' + S[i * 4]; const j = map.get(k); if (j === undefined) { map.set(k, i); rep[i] = i; } else rep[i] = j; }
  for (let i = 0; i < I.length; i += 3) { const a = rep[I[i]], b = rep[I[i + 1]], c = rep[I[i + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  const g = new THREE.BufferGeometry(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(out); return g;
};

/* Everything drawable for one fighter. */
class Body {
  constructor(id, alt, ch, scene) {
    const c = this.c = PAL[id][alt], m = MODEL[id](c);
    this.id = id; this.rig = new Rig(id === 'kagari' ? 1.03 : 1.0); this.rig.sword = id === 'kagari'; this.rig.tailDir = m.tail;
    this.fu = { uShade: { value: v3(.40, .46, .62) }, uAura: { value: rgb(c.aura[1]) }, uPow: { value: .3 }, uFlash: { value: 0 }, uFlashC: { value: v3(1.05, 1, .95) }, uInk: { value: 0 }, uDmg: { value: 0 }, uHM: { value: rgb(c.mid) }, uHT: { value: rgb(c.tip) }, uHG: { value: rgb(id === 'kagari' ? c.edge : c.glow) }, uSM: { value: null }, uSMm: { value: new THREE.Matrix4() }, uSOn: { value: 0 }, tD: { value: m.crest() } };
    this.scene = scene; this.g = new THREE.Group(); scene.add(this.g);
    const idm = new THREE.Matrix4(), sk = (geo, mat, layer = 0, order = 0) => {
      const s = new THREE.SkinnedMesh(geo, mat); s.bind(this.rig.skel, idm); s.frustumCulled = false; s.renderOrder = order; s.layers.set(layer); this.g.add(s); return s;
    };
    const lo = weld(m.geo, .022), mid = weld(m.geo, .011);
    this.mat = Mats.toon(this.fu); this.main = sk(m.geo, this.mat);
    this.ol = Mats.outline(this.fu); sk(m.geo, this.ol);
    this.faceOff = new THREE.Vector2(0, .5); this.faceMat = Mats.face(this.fu, drawFace(id, c), this.faceOff); sk(buildFaceGeo(), this.faceMat, 0, 1);
    this.shMat = Mats.shadow(); this.sh = [sk(lo, this.shMat, 0, 2)];
    this.mkMat = Mats.mask(ch); sk(lo, this.mkMat, 2);
    this.dpMat = Mats.depth(); sk(mid, this.dpMat, 3 + ch);
    this.cloths = m.cloths.map(o => {
      const l = o.look; if (typeof l.map === 'function') l.map = l.map(); const cl = new Cloth(o), mt = Mats.cloth(this.fu, l);
      const add = (mat, layer, ord = 0) => { const s = new THREE.Mesh(cl.g, mat); s.frustumCulled = false; s.layers.set(layer); s.renderOrder = ord; this.g.add(s); return s; };
      cl.mesh = add(mt, 0); cl.ms = [cl.mesh, add(this.shMat, 0, 2), add(this.mkMat, 2), add(this.dpMat, 3 + ch)]; return cl;
    });
    // after-images: frozen copies of the skeleton
    this.ghosts = [0, 1, 2, 3, 4].map(() => {
      const s = new THREE.Skeleton(this.rig.bones, this.rig.inv); s.update = () => { };
      s.computeBoneTexture(); const mt = Mats.ghost(), me = new THREE.SkinnedMesh(lo, mt); me.bind(s, idm); me.frustumCulled = false; me.visible = false; me.renderOrder = 5; this.g.add(me); return { s, mt, me, a: 0 };
    });
    this.gi = 0; this.face = 'calm';
  }
  setFace(f) { if (f === this.face) return; this.face = f; const i = FACES.indexOf(f); this.faceOff.set((i & 3) * .25, i >> 2 ? 0 : .5); }
  ghost(col, a = 1, fl = 0) {
    const g = this.ghosts[this.gi = (this.gi + 1) % 5]; this.rig.skel.update.call(this.rig.skel);
    g.s.boneMatrices.set(this.rig.skel.boneMatrices); g.s.boneTexture.needsUpdate = true; g.a = a; g.mt.uniforms.fl.value = fl; g.mt.uniforms.c.value.copy(col); g.me.visible = true;
  }
  update(dt) { for (const g of this.ghosts) if (g.me.visible) { g.a -= dt * 3.4; g.mt.uniforms.a.value = Math.max(0, g.a); if (g.a <= 0) g.me.visible = false; } }
  awaken(on) { this.rig.sc[B.halo] = on ? 1.22 : 1; this.rig.sc[B.hrA] = on ? 0 : 1; this.rig.sc[B.hrB] = on ? 1 : 0; }
  dispose() { this.scene.remove(this.g); this.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); this.rig.skel.dispose(); this.ghosts.forEach(g => g.s.dispose()); }
}
