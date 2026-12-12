/* Exercise animations: a small 3D engine drawn with SVG.
   Each pattern is a list of key poses built from joint angles (so limbs keep
   their length), plus 3D gym equipment and props (barbells, dumbbells, cables).
   The camera can be turned to any angle; the big view lets you drag to rotate. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const D2R = Math.PI / 180;
  const FLOOR = 97.6;
  // body lengths (1 unit ~ 2 cm, figure ~ 175 cm tall)
  const LEN = { tr: 29, nk: 10, th: 20, sn: 20, ua: 15.5, fa: 14.5, hand: 2.4, foot: 6.8 };
  const P = {}; // patterns, filled in by anim-poses below
  // the figure's body: sex 'm' | 'f', build 'lean' | 'regular' | 'muscular'
  const BODY = { sex: 'm', build: 'regular' };
  const bodyK = () => {
    const L = { lean: 0.8, regular: 1, muscular: 1.28 }[BODY.build] || 1, T = { lean: 0.86, regular: 1, muscular: 1.16 }[BODY.build] || 1;
    const f = BODY.sex === 'f';
    return { L, T, sh: T * (f ? 0.84 : 1.04), waist: T * (f ? 0.78 : 0.94), hip: T * (f ? 1.16 : 0.96), sw: (f ? 8.2 : 9) * (0.92 + 0.08 * T), hw: f ? 5.8 : 5.2, f };
  };

  // ---------- small vector maths ----------
  const V = {
    add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    mid: (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    // rotate v around unit axis k by angle t (Rodrigues)
    rot: (v, k, t) => {
      if (!t) return v;
      const c = Math.cos(t), s = Math.sin(t), d = V.dot(k, v), x = V.cross(k, v);
      return [v[0] * c + x[0] * s + k[0] * d * (1 - c), v[1] * c + x[1] * s + k[1] * d * (1 - c), v[2] * c + x[2] * s + k[2] * d * (1 - c)];
    }
  };
  // direction from angles: a = angle in the side (sagittal) plane, 0 = forward, 90 = up;
  // b = how far it swings out to the side (0 = in plane, 90 = straight out)
  function dir(a, side) {
    let s = a, b = 0;
    if (Array.isArray(a)) { s = a[0]; b = a[1] || 0; }
    const cb = Math.cos(b * D2R);
    return [cb * Math.cos(s * D2R), -cb * Math.sin(s * D2R), Math.sin(b * D2R) * side];
  }
  // native pattern coordinates (x 0..120, y down, z out of the screen) -> world
  const W3 = (p) => [p[0] - 60, p[1], p[2] || 0];

  // ---------- skeleton from pose parameters ----------
  // two-bone solver: root S, target T, bone lengths a and b, bend towards pole
  function ik(S, T, a, b, pole) {
    const d0 = V.sub(T, S);
    let d = V.len(d0) || 1e-6;
    const u = V.mul(d0, 1 / d);
    d = Math.max(Math.abs(a - b) + 1e-3, Math.min(d, a + b - 1e-3));
    const ca = (a * a + d * d - b * b) / (2 * a * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    let p = V.sub(pole, V.mul(u, V.dot(u, pole)));
    if (V.len(p) < 1e-6) p = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    p = V.norm(p);
    return [V.add(V.add(S, u, a * ca), p, a * sa), V.add(S, u, d)];
  }
  const mz = (v, s) => (v && s < 0 ? [v[0], v[1], -(v[2] || 0)] : v);
  function build(q) {
    const bk = bodyK();
    const hw = q.hw != null ? q.hw : bk.hw, sw = q.sw != null ? q.sw : bk.sw;
    const g = (k, s) => (s < 0 && q[k + '2'] != null ? q[k + '2'] : q[k]);
    const gm = (k, s) => (s < 0 && q[k + '2'] != null ? q[k + '2'] : mz(q[k], s)); // '2' = the far side, given as is
    const th = (s) => dir(g('th', s) != null ? g('th', s) : -90, s), sn = (s) => dir(g('sn', s) != null ? g('sn', s) : -90, s);
    const ua = (s) => dir(g('ua', s) != null ? g('ua', s) : [-90, 6], s), fa = (s) => dir(g('fa', s) != null ? g('fa', s) : [-90, 4], s);
    const trA = Array.isArray(q.tr) ? q.tr[0] : (q.tr != null ? q.tr : 90);
    const up = dir(q.tr != null ? q.tr : 90, 1);
    let fwd = dir(trA - 90 * (q.fd || 1), 1);
    let lat = [0, 0, 1];
    const tw = (q.tw || 0) * D2R;
    let hip;
    const an = q.an || 'hip', at = W3(q.at || q.hip || [60, 55]);
    if (an === 'ft') {
      const legOff = V.add(V.add([0, 0, hw], th(1), LEN.th), sn(1), LEN.sn);
      hip = [at[0] - legOff[0], at[1] - legOff[1], 0];
    } else if (an === 'kn') {
      const o = V.add([0, 0, hw], th(1), LEN.th);
      hip = [at[0] - o[0], at[1] - o[1], 0];
    } else if (an === 'ha') {
      const armOff = V.add(V.add(V.add(V.mul(up, LEN.tr), V.rot([0, 0, sw], up, tw), 1), V.rot(ua(1), up, tw), LEN.ua), V.rot(fa(1), up, tw), LEN.fa + LEN.hand);
      hip = [at[0] - armOff[0], at[1] - armOff[1], 0];
    } else hip = [at[0], at[1], 0];
    const shC = V.add(hip, up, LEN.tr);
    if (tw) { lat = V.rot(lat, up, tw); fwd = V.rot(fwd, up, tw); }
    const hdA = q.hd != null ? q.hd : (trA + (q.hdo || 0));
    const head = V.add(V.add(shC, up, q.se ? q.se * 0.4 : 0), dir(hdA, 1), LEN.nk);
    const B = { hip, shC, head, up, fwd, lat, arch: q.arch || 0, sh: [], hp: [], el: [], wr: [], gr: [], kn: [], km: [], an: [], to: [], fa: [] };
    const sides = [1, -1];
    // legs first (other targets may refer to them)
    sides.forEach((s, i) => {
      const hp = V.add(hip, [0, 0, hw * s]);
      let kn, anP, snV;
      const ap = gm('ap', s);
      if (ap) {
        const kp = gm('kp', s) || mz([1, -0.1, 0.25], s);
        const r = ik(hp, W3(ap), LEN.th, LEN.sn, kp);
        kn = r[0]; anP = r[1]; snV = V.norm(V.sub(anP, kn));
      } else { kn = V.add(hp, th(s), LEN.th); snV = sn(s); anP = V.add(kn, snV, LEN.sn); }
      const snA = Math.atan2(-snV[1], snV[0]) / D2R;
      const fo = g('fo', s) != null ? g('fo', s) : snA + 90 * (q.fs || 1);
      const to = V.add(anP, dir([fo, (q.ftb != null ? q.ftb : 8)], s), LEN.foot);
      B.hp[i] = hp; B.kn[i] = kn; B.km[i] = V.add(hp, V.sub(kn, hp), 0.56); B.an[i] = anP; B.to[i] = to;
    });
    sides.forEach((s, i) => {
      const sh = V.add(V.add(shC, lat, sw * s), up, q.se || 0);
      let el, wr, gr, faV;
      let tgt = g('gp', s);
      if (tgt === 'elR') tgt = null; // resolved after the other arm
      const gpr = gm('gpr', s);
      let T = null;
      if (tgt === 'anL') T = B.an[0];
      else if (tgt) T = W3(mz(tgt, s < 0 && q.gp2 == null ? -1 : 1));
      else if (gpr) T = V.add(V.add(V.add(shC, fwd, gpr[0]), up, gpr[1]), lat, gpr[2]);
      if (T) {
        const pole = gm('ep', s) || mz([0.1, 1, 0.7], s);
        const r = ik(sh, T, LEN.ua, LEN.fa + LEN.hand, pole);
        el = r[0]; gr = r[1]; faV = V.norm(V.sub(gr, el)); wr = V.add(gr, faV, -LEN.hand);
      } else {
        const uaV = V.rot(ua(s), up, tw); faV = V.rot(fa(s), up, tw);
        el = V.add(sh, uaV, LEN.ua); wr = V.add(el, faV, LEN.fa); gr = V.add(wr, faV, LEN.hand);
      }
      B.sh[i] = sh; B.el[i] = el; B.wr[i] = wr; B.gr[i] = gr; B.fa[i] = faV;
    });
    // a hand that holds the other arm's elbow (stretches)
    sides.forEach((s, i) => {
      if (g('gp', s) !== 'elR') return;
      const o = 1 - i, T = V.add(B.el[o], V.norm(V.sub(B.sh[o], B.el[o])), -1);
      const r = ik(B.sh[i], T, LEN.ua, LEN.fa + LEN.hand, gm('ep', s) || mz([0.3, 1, 0.4], s));
      B.el[i] = r[0]; B.gr[i] = r[1]; B.fa[i] = V.norm(V.sub(r[1], r[0])); B.wr[i] = V.add(r[1], B.fa[i], -LEN.hand);
    });
    // roll the whole body about the x axis through the hips (side plank); dy lifts it afterwards
    if (q.roll) {
      const a = q.roll * D2R, c = Math.cos(a), sn0 = Math.sin(a), py = hip[1], dy = q.rdy || 0;
      const rp = (p) => { const y = p[1] - py, z = p[2]; return [p[0], py + y * c - z * sn0 + dy, y * sn0 + z * c]; };
      const rv = (p) => [p[0], p[1] * c - p[2] * sn0, p[1] * sn0 + p[2] * c];
      B.hip = rp(B.hip); B.shC = rp(B.shC); B.head = rp(B.head);
      ['sh', 'hp', 'el', 'wr', 'gr', 'kn', 'km', 'an', 'to'].forEach((k) => { B[k] = B[k].map(rp); });
      B.fa = B.fa.map(rv); B.up = rv(B.up); B.fwd = rv(B.fwd); B.lat = rv(B.lat);
      // tilt about the lower elbow (feet down, head up), then rest that elbow on the floor
      const pv = B.el[1].slice(), t2 = (q.tilt || 0) * D2R, c2 = Math.cos(t2), s2 = Math.sin(t2);
      const gy = q.ground ? (FLOOR - 1.8) - pv[1] : 0;
      const tp = (p) => { const dx = p[0] - pv[0], dy2 = p[1] - pv[1]; return [pv[0] + dx * c2 + dy2 * s2, pv[1] + dy2 * c2 - dx * s2 + gy, p[2]]; };
      const tv = (p) => [p[0] * c2 + p[1] * s2, p[1] * c2 - p[0] * s2, p[2]];
      B.hip = tp(B.hip); B.shC = tp(B.shC); B.head = tp(B.head);
      ['sh', 'hp', 'el', 'wr', 'gr', 'kn', 'km', 'an', 'to'].forEach((k) => { B[k] = B[k].map(tp); });
      B.fa = B.fa.map(tv); B.up = tv(B.up); B.fwd = tv(B.fwd); B.lat = tv(B.lat);
    }
    B.grM = V.mid(B.gr[0], B.gr[1]);
    B.anM = V.mid(B.an[0], B.an[1]);
    return B;
  }

  // ---------- pose interpolation ----------
  function lerpV(a, b, t) {
    if (a == null) return b; if (b == null) return a;
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
    if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => lerpV(x, b[i] != null ? b[i] : x, t));
    if (Array.isArray(a) && typeof b === 'number') return lerpV(a, [b, 0], t);
    if (typeof a === 'number' && Array.isArray(b)) return lerpV([a, 0], b, t);
    return t < 0.5 ? a : b;
  }
  function lerpQ(a, b, t) {
    const o = {};
    for (const k in a) o[k] = lerpV(a[k], b[k], t);
    for (const k in b) if (!(k in o)) o[k] = b[k];
    return o;
  }
  // t in 0..1 along the key poses (back-and-forth patterns) or around them (cyclic)
  function poseQ(p, t) {
    const ks = p.k;
    if (ks.length === 1) return ks[0];
    const n = ks.length - 1, x = Math.min(n - 1e-9, Math.max(0, t * n)), i = Math.floor(x);
    return lerpQ(ks[i], ks[i + 1], x - i);
  }

  // ---------- colours ----------
  function hexRgb(c) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((c || '').trim());
    if (!m) return [255, 210, 63];
    let h = m[1]; if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  function shade(c, f) { // f > 0 lighter, f < 0 darker
    const rgb = Array.isArray(c) ? c : hexRgb(c);
    return '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))).toString(16).padStart(2, '0')).join('');
  }
  const MAT = {
    frame: '#4b5066', dark: '#353849', pad: '#2b2c38', chrome: '#c4c7d4', plate: '#262733', rim: '#4a4b5c',
    stack: '#3a3d4e', cable: '#aeb2c4', rubber: '#1c1d26', wood: '#7a5a3c', box: '#46495c', bell: '#2f3140'
  };
  const OUTC = '#0c0c13';

  function el(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  // ---------- camera ----------
  function camera(yaw, pitch, fit) {
    const y = yaw * D2R, p = pitch * D2R;
    return { cy: Math.cos(y), sy: Math.sin(y), cp: Math.cos(p), sp: Math.sin(p), s: fit.s, px: fit.px, py: fit.py, pz: fit.pz, ox: 60, oy: fit.oy };
  }
  function proj(c, P) {
    const X = P[0] - c.px, Y = P[1] - c.py, Z = P[2] - c.pz;
    const x1 = X * c.cy + Z * c.sy, z1 = -X * c.sy + Z * c.cy;
    const y2 = Y * c.cp + z1 * c.sp, z2 = -Y * c.sp + z1 * c.cp;
    const k = 1 / (1 - z2 / 320);
    return [c.ox + c.s * k * x1, c.oy + c.s * k * y2, z2, k];
  }
  // depth-only direction test (is this world vector pointing at the camera?)
  function towards(c, v) {
    const z1 = -v[0] * c.sy + v[2] * c.cy;
    return -v[1] * c.sp + z1 * c.cp;
  }
  // camera-space vector (for lighting)
  function camVec(c, v) {
    const x1 = v[0] * c.cy + v[2] * c.sy, z1 = -v[0] * c.sy + v[2] * c.cy;
    return [x1, v[1] * c.cp + z1 * c.sp, -v[1] * c.sp + z1 * c.cp];
  }
  const LIGHT = V.norm([-0.35, -0.8, 0.5]);
  const f2 = (n) => Math.round(n * 100) / 100;
  const pts = (arr) => arr.map((p) => f2(p[0]) + ',' + f2(p[1])).join(' ');

  function hull(ps) {
    const a = ps.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    if (a.length < 3) return a;
    const cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
    const lo = [], hi = [];
    for (const p of a) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    return lo.slice(0, -1).concat(hi.slice(0, -1));
  }
  function perpBasis(n) {
    const a = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const e1 = V.norm(V.cross(n, a)), e2 = V.cross(n, e1);
    return [e1, e2];
  }

  // ---------- equipment pieces (world space) ----------
  // Each piece keeps its own SVG group and is re-projected when the camera
  // (or, for moving props, the pose) changes.
  function boxCorners(a, b, th, d, hint) {
    const e1 = V.norm(V.sub(b, a));
    let h = hint || [0, 0, 1];
    if (Math.abs(V.dot(h, e1)) > 0.95) h = [1, 0, 0];
    const e2 = V.norm(V.sub(h, V.mul(e1, V.dot(h, e1)))), e3 = V.cross(e1, e2);
    const c = [];
    for (const A of [a, b]) for (const s2 of [-1, 1]) for (const s3 of [-1, 1]) c.push(V.add(V.add(A, e2, s2 * d / 2), e3, s3 * th / 2));
    return { c, e: [e1, e2, e3] };
  }
  const BOX_FACES = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];

  function makePiece(parent, spec) {
    const g = el('g');
    parent.appendChild(g);
    const pc = { g, spec, depth: 0, nodes: [] };
    const k = spec.k;
    if (k === 'box') {
      for (let i = 0; i < 6; i++) { const n = el('polygon', { 'stroke-linejoin': 'round' }); g.appendChild(n); pc.nodes.push(n); }
    } else if (k === 'rod') {
      pc.nodes.push(el('line', { stroke: OUTC, 'stroke-linecap': spec.cap || 'round' }), el('line', { stroke: spec.col, 'stroke-linecap': spec.cap || 'round' }));
      if (spec.hl !== false) pc.nodes.push(el('line', { stroke: '#fff', 'stroke-opacity': 0.35, 'stroke-linecap': 'round' }));
      pc.nodes.forEach((n) => g.appendChild(n));
    } else if (k === 'disc') {
      pc.nodes.push(el('polygon', { fill: shade(spec.col, -0.35), stroke: OUTC, 'stroke-width': 0.5, 'stroke-linejoin': 'round' }),
        el('polygon', { fill: spec.col, stroke: OUTC, 'stroke-width': 0.4 }),
        el('polygon', { fill: 'none', stroke: spec.rim || shade(spec.col, 0.25), 'stroke-width': 0.6 }),
        el('polygon', { fill: spec.hub || MAT.chrome }));
      pc.nodes.forEach((n) => g.appendChild(n));
    } else if (k === 'ball') {
      pc.nodes.push(el('circle', { fill: spec.col, stroke: OUTC, 'stroke-width': 0.6 }), el('circle', { fill: '#fff', 'fill-opacity': 0.18 }));
      pc.nodes.forEach((n) => g.appendChild(n));
    } else if (k === 'line') {
      pc.nodes.push(el('line', { stroke: spec.col || MAT.cable, 'stroke-linecap': 'round' }));
      g.appendChild(pc.nodes[0]);
    } else if (k === 'poly') {
      pc.nodes.push(el('polygon', { fill: spec.col, stroke: OUTC, 'stroke-width': 0.5, 'stroke-linejoin': 'round' }));
      g.appendChild(pc.nodes[0]);
    }
    return pc;
  }

  function drawPiece(pc, cam, s) {
    s = s || pc.spec;
    const k = s.k, N = pc.nodes;
    if (k === 'box') {
      const bc = s.c8 || (s.c8cache && s.c8cache.key === s ? s.c8cache.v : boxCorners(s.a, s.b, s.th, s.d, s.hint));
      const P2 = bc.c.map((p) => proj(cam, p));
      const cen = bc.c.reduce((a, p) => V.add(a, p), [0, 0, 0]).map((v) => v / 8);
      let dsum = 0;
      BOX_FACES.forEach((f, i) => {
        const fc = f.reduce((a, j) => V.add(a, bc.c[j]), [0, 0, 0]).map((v) => v / 4);
        const nrm = V.norm(V.sub(fc, cen));
        const vis = towards(cam, nrm) > 0.001;
        const n = N[i];
        if (!vis) { n.setAttribute('display', 'none'); return; }
        n.removeAttribute('display');
        const lc = camVec(cam, nrm);
        const lum = 0.55 + 0.55 * Math.max(0, V.dot(lc, LIGHT));
        const col = (s.top && nrm[1] < -0.7) ? s.top : s.col;
        n.setAttribute('points', pts(f.map((j) => P2[j])));
        n.setAttribute('fill', shade(col, lum > 1 ? (lum - 1) * 0.9 : lum - 1));
        n.setAttribute('stroke', OUTC); n.setAttribute('stroke-width', 0.45);
      });
      for (const p of P2) dsum += p[2];
      pc.depth = dsum / 8;
    } else if (k === 'rod' || k === 'line') {
      const A = proj(cam, s.a), Bp = proj(cam, s.b);
      const w = (s.w || 1) * cam.s * (A[3] + Bp[3]) / 2;
      N.forEach((n, i) => { n.setAttribute('x1', f2(A[0])); n.setAttribute('y1', f2(A[1])); n.setAttribute('x2', f2(Bp[0])); n.setAttribute('y2', f2(Bp[1])); });
      if (k === 'rod') {
        N[0].setAttribute('stroke-width', f2(w + 1));
        N[1].setAttribute('stroke-width', f2(w));
        if (N[2]) N[2].setAttribute('stroke-width', f2(Math.max(0.3, w * 0.28)));
      } else N[0].setAttribute('stroke-width', f2(w));
      pc.depth = (A[2] + Bp[2]) / 2;
    } else if (k === 'disc') {
      const n = V.norm(s.n), [e1, e2] = perpBasis(n), seg = s.seg || 18;
      const ring = (c) => { const o = []; for (let i = 0; i < seg; i++) { const t = (i / seg) * Math.PI * 2 + (s.rot || 0); o.push(V.add(V.add(c, e1, Math.cos(t) * s.r), e2, Math.sin(t) * s.r)); } return o; };
      const th = s.th || 1, cA = V.add(s.c, n, th / 2), cB = V.add(s.c, n, -th / 2);
      const front = towards(cam, n) >= 0 ? cA : cB;
      const RA = ring(cA).map((p) => proj(cam, p)), RB = ring(cB).map((p) => proj(cam, p));
      const RF = front === cA ? RA : RB;
      N[0].setAttribute('points', pts(hull(RA.concat(RB))));
      N[1].setAttribute('points', pts(RF));
      const inner = (fr) => { const o = []; for (let i = 0; i < seg; i++) { const t = (i / seg) * Math.PI * 2; o.push(proj(cam, V.add(V.add(front, e1, Math.cos(t) * s.r * fr), e2, Math.sin(t) * s.r * fr))); } return o; };
      if (s.r > 3) N[2].setAttribute('points', pts(inner(0.72))); else N[2].setAttribute('points', '');
      N[3].setAttribute('points', s.hubR === 0 ? '' : pts(inner(s.hubR || Math.min(0.28, 1.6 / s.r))));
      pc.depth = proj(cam, s.c)[2];
    } else if (k === 'ball') {
      const C = proj(cam, s.c), r = s.r * cam.s * C[3];
      N[0].setAttribute('cx', f2(C[0])); N[0].setAttribute('cy', f2(C[1])); N[0].setAttribute('r', f2(r));
      N[1].setAttribute('cx', f2(C[0] - r * 0.3)); N[1].setAttribute('cy', f2(C[1] - r * 0.35)); N[1].setAttribute('r', f2(r * 0.45));
      pc.depth = C[2];
    } else if (k === 'poly') {
      const P2 = s.p.map((p) => proj(cam, p));
      N[0].setAttribute('points', pts(P2));
      pc.depth = P2.reduce((a, p) => a + p[2], 0) / P2.length;
    }
    pc.depth += s.bias || 0;
  }

  // ---------- equipment builder helpers (pattern coordinates) ----------
  // all take native coords [x, y, z] (z = sideways, + towards the near side)
  const EQ = {
    box: (a, b, th, d, o) => Object.assign({ k: 'box', a: W3(a), b: W3(b), th, d, col: MAT.frame }, o),
    pad: (a, b, th, d, o) => Object.assign({ k: 'box', a: W3(a), b: W3(b), th, d, col: MAT.pad, top: '#34364a' }, o),
    rod: (a, b, w, o) => Object.assign({ k: 'rod', a: W3(a), b: W3(b), w: w || 2.2, col: MAT.frame }, o),
    disc: (c, n, r, th, o) => Object.assign({ k: 'disc', c: W3(c), n, r, th, col: MAT.chrome, hub: MAT.dark }, o),
    // a pair mirrored across the middle (z and -z)
    pair: (f, ...args) => [f(...args.map((a) => a)), f(...args.map((a) => (Array.isArray(a) && a.length === 3 ? [a[0], a[1], -a[2]] : a)))],
    pulley: (c, o) => Object.assign({ k: 'disc', c: W3(c), n: [0, 0, 1], r: 2.4, th: 1.4, col: MAT.chrome, hub: MAT.dark, seg: 14 }, o),
    // a cable column: upright post, weight stack and a pulley at height y
    tower: (x, z, top, o) => {
      o = o || {};
      const w = o.w || 7, out = [];
      out.push(EQ.box([x, FLOOR, z], [x, top, z], w, 4.5, { col: MAT.frame, hint: [1, 0, 0] }));
      if (o.stack !== false) out.push(EQ.box([x + (o.sx || 0), FLOOR - 2, z + (o.sz || 0)], [x + (o.sx || 0), FLOOR - 16, z + (o.sz || 0)], 4, 6, { col: MAT.stack, top: '#555970' }));
      out.push(EQ.box([x - 3, FLOOR - 0.6, z], [x + 3, FLOOR - 0.6, z], 1.2, 12, { col: MAT.dark }));
      return out;
    }
  };

  // ---------- props that follow the body ----------
  function barbell(c, axis, o) {
    o = o || {};
    const L = o.len || 33, out = [], sl = o.sleeve || 20.5;
    out.push({ k: 'rod', a: V.add(c, axis, -sl), b: V.add(c, axis, sl), w: 1.25, col: MAT.chrome, part: 0 });
    [1, -1].forEach((s) => {
      out.push({ k: 'rod', a: V.add(c, axis, s * sl), b: V.add(c, axis, s * L), w: 2, col: MAT.chrome, part: s });
      const plates = o.plates || [[10, 2.6], [10, 2.6]];
      let z = sl + 1.6;
      plates.forEach(([r, t], i) => {
        out.push({ k: 'disc', c: V.add(c, axis, s * (z + t / 2)), n: axis, r, th: t, col: i % 2 ? '#2d2e3b' : MAT.plate, rim: o.rim || '#5a5c70', hub: MAT.chrome, seg: 20, part: s });
        z += t + 0.3;
      });
      out.push({ k: 'disc', c: V.add(c, axis, s * (sl + 0.6)), n: axis, r: 1.9, th: 1.2, col: MAT.chrome, hubR: 0, seg: 10, part: s });
    });
    return out;
  }
  function dumbbell(c, axis, o) {
    o = o || {};
    const hl = o.hl || 3.6, r = o.dr || 3.4, t = o.dt || 2.6;
    return [{ k: 'rod', a: V.add(c, axis, -hl), b: V.add(c, axis, hl), w: 1.3, col: MAT.chrome },
      { k: 'disc', c: V.add(c, axis, hl + t / 2), n: axis, r, th: t, col: MAT.bell, rim: '#55576b', hubR: 0, seg: 6, rot: Math.PI / 6 },
      { k: 'disc', c: V.add(c, axis, -hl - t / 2), n: axis, r, th: t, col: MAT.bell, rim: '#55576b', hubR: 0, seg: 6, rot: Math.PI / 6 }];
  }

  // Resolve a prop's anchor point on the skeleton
  function at(B, ref, i) {
    if (Array.isArray(ref)) return W3(ref);
    switch (ref) {
      case 'gr': return B.gr[i];
      case 'grM': return B.grM;
      case 'wr': return B.wr[i];
      case 'el': return B.el[i];
      case 'an': return B.an[i];
      case 'anM': return B.anM;
      case 'kn': return B.kn[i];
      case 'to': return B.to[i];
      case 'sh': return B.sh[i];
      case 'shC': return B.shC;
      case 'hip': return B.hip;
      default: return B.grM;
    }
  }
  const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  function propPieces(p, B) {
    const out = [];
    const both = (f) => { f(0, 1); f(1, -1); };
    (p.props || []).forEach((pr) => {
      const side = pr.side; // 0 = near only, 1 = far only
      const each = (f) => both((i, s) => { if (side == null || side === i) f(i, s); });
      if (pr.t === 'bb') {
        const c = pr.at ? at(B, pr.at) : B.grM;
        const ax = pr.ax ? AX[pr.ax] : V.norm(V.sub(B.gr[0], B.gr[1]));
        const off = pr.off ? V.add(c, pr.off) : c;
        out.push(...barbell(off, ax, pr));
      } else if (pr.t === 'db') {
        each((i, s) => {
          let ax = AX[pr.ax || 'z'];
          if (pr.ax === 'perp') ax = V.norm(V.cross(B.fa[i], [0, 0, 1]));
          if (pr.ax === 'fa') ax = B.fa[i];
          out.push(...dumbbell(at(B, pr.at || 'gr', i), ax, pr));
        });
      } else if (pr.t === 'kb') {
        const c = V.add(B.grM, [0, 5.2, 0]);
        out.push({ k: 'ball', c, r: 5.2, col: MAT.bell }, { k: 'rod', a: V.add(B.gr[0], [0, 0.8, 0]), b: V.add(B.gr[1], [0, 0.8, 0]), w: 1.5, col: MAT.bell });
      } else if (pr.t === 'bar') { // short straight cable bar / ez bar through both hands
        const ax = V.norm(V.sub(B.gr[0], B.gr[1])), c = B.grM, L = pr.len || 12;
        out.push({ k: 'rod', a: V.add(c, ax, -L), b: V.add(c, ax, L), w: 1.6, col: MAT.chrome });
        if (pr.caps !== false) { out.push({ k: 'disc', c: V.add(c, ax, L + 0.6), n: ax, r: 1.4, th: 1.2, col: MAT.rubber, hubR: 0, seg: 8 }); out.push({ k: 'disc', c: V.add(c, ax, -L - 0.6), n: ax, r: 1.4, th: 1.2, col: MAT.rubber, hubR: 0, seg: 8 }); }
      } else if (pr.t === 'cable') {
        const to = pr.to === 'knot' ? knot(B, pr) : at(B, pr.to || 'grM', 0);
        if (pr.each) each((i, s) => { const f = W3(pr.from); out.push({ k: 'line', a: [f[0], f[1], f[2] * s], b: at(B, pr.to || 'gr', i), w: 0.55, col: MAT.cable, bias: -0.5 }); });
        else out.push({ k: 'line', a: W3(pr.from), b: to, w: 0.55, col: MAT.cable, bias: -0.5 });
      } else if (pr.t === 'rope') {
        const kn = knot(B, pr);
        each((i) => { out.push({ k: 'rod', a: kn, b: B.gr[i], w: 1.7, col: '#222330', hl: false }); out.push({ k: 'ball', c: V.add(B.gr[i], V.norm(V.sub(B.gr[i], kn)), 1.2), r: 1.4, col: MAT.rubber }); });
      } else if (pr.t === 'handle') { // D-handles, one per hand
        each((i) => { const g = at(B, pr.at || 'gr', i), ax = pr.ax ? AX[pr.ax] : [0, 0, 1]; out.push({ k: 'rod', a: V.add(g, ax, -2.4), b: V.add(g, ax, 2.4), w: 1.5, col: MAT.rubber, hl: false }); });
      } else if (pr.t === 'lever') { // machine lever arms from a fixed pivot to each hand
        each((i, s) => { const f = W3(pr.from); const a = [f[0], f[1], f[2] * s]; const g = at(B, pr.to || 'gr', i); out.push({ k: 'rod', a, b: g, w: pr.w || 2.2, col: MAT.frame }); if (pr.grip !== false) out.push({ k: 'rod', a: V.add(g, pr.gax ? AX[pr.gax] : [0, 1, 0], -2.6), b: V.add(g, pr.gax ? AX[pr.gax] : [0, 1, 0], 2.6), w: 1.8, col: MAT.rubber, hl: false }); });
      } else if (pr.t === 'pad') { // arm pads (pec deck)
        each((i) => { out.push({ k: 'rod', a: B.el[i], b: B.wr[i], w: 5, col: MAT.pad, hl: false, bias: -1.5 }); });
      } else if (pr.t === 'roller') { // ankle roller (leg extension / curl)
        const c = V.add(B.anM, pr.off || [0, 0, 0]);
        out.push({ k: 'disc', c: V.add(c, [0, 0, 5]), n: [0, 0, 1], r: 2.6, th: 6, col: MAT.pad, hub: MAT.dark, hubR: 0.3, seg: 12 });
        out.push({ k: 'disc', c: V.add(c, [0, 0, -5]), n: [0, 0, 1], r: 2.6, th: 6, col: MAT.pad, hub: MAT.dark, hubR: 0.3, seg: 12 });
        if (pr.from) { const f = W3(pr.from); out.push({ k: 'rod', a: [f[0], f[1], 10], b: [c[0], c[1], 10], w: 2.2, col: MAT.frame }); out.push({ k: 'rod', a: [c[0], c[1], -9], b: [c[0], c[1], 9], w: 1.3, col: MAT.chrome }); }
      } else if (pr.t === 'plat') { // leg press platform under the feet
        const c = V.add(B.anM, pr.off || [0, 0, 0]), n = V.norm(pr.n || [1, -1, 0]);
        const up = V.norm(V.cross(n, [0, 0, 1]));
        out.push({ k: 'box', a: V.add(c, up, -10), b: V.add(c, up, 10), th: 2.2, d: 30, col: MAT.frame, hint: [0, 0, 1] });
        if (pr.sled) { out.push({ k: 'box', a: V.add(V.add(c, n, -6), up, -11), b: V.add(V.add(c, n, -6), up, 3), th: 7, d: 26, col: MAT.dark, hint: [0, 0, 1] }); [1, -1].forEach((s) => out.push({ k: 'rod', a: V.add(V.add(c, n, -6), [0, 0, 13 * s]), b: V.add(V.add(V.add(c, n, -6), [0, 0, 13 * s]), [0, 0, 6 * s]), w: 3, col: MAT.chrome })); }
      } else if (pr.t === 'landmine') {
        const piv = W3(pr.from), g = B.grM, d = V.norm(V.sub(g, piv)), end = V.add(g, d, pr.ext != null ? pr.ext : 9);
        out.push({ k: 'rod', a: piv, b: end, w: 1.6, col: MAT.chrome });
        out.push({ k: 'disc', c: V.add(g, d, pr.pl != null ? pr.pl : 5), n: d, r: pr.pr || 7.6, th: 2.4, col: MAT.plate, rim: '#5a5c70', seg: 20 });
        if (pr.th !== false) out.push({ k: 'rod', a: V.add(V.add(g, d, -1.2), [0, 0, 6]), b: V.add(V.add(g, d, -1.2), [0, 0, -6]), w: 1.6, col: MAT.rubber, hl: false });
      } else if (pr.t === 'belt') { // assisted pull-up knee pad etc.
        const c = at(B, pr.at || 'kn', 0);
        out.push({ k: 'box', a: V.add(c, [-4, 3, 0]), b: V.add(c, [4, 3, 0]), th: 2, d: 18, col: MAT.pad });
      } else if (pr.t === 'hex') { // trap bar around the body
        const c = B.grM, ax = [0, 0, 1], fx = [1, 0, 0];
        const hx = [[-14, 0], [-7, 12], [7, 12], [14, 0], [7, -12], [-7, -12]].map(([x, z]) => V.add(c, [x * 0.9, 0, z * 1.35]));
        for (let i = 0; i < 6; i++) out.push({ k: 'rod', a: hx[i], b: hx[(i + 1) % 6], w: 1.6, col: MAT.chrome });
        each((i, s) => { const g = B.gr[i]; out.push({ k: 'rod', a: V.add(g, fx, -3.5), b: V.add(g, fx, 3.5), w: 1.7, col: MAT.chrome }); });
        [1, -1].forEach((s) => {
          out.push({ k: 'rod', a: V.add(c, ax, s * 16), b: V.add(c, ax, s * 30), w: 2, col: MAT.chrome });
          out.push({ k: 'disc', c: V.add(c, ax, s * 19.5), n: ax, r: 10, th: 2.6, col: MAT.plate, rim: '#5a5c70', seg: 20 });
          out.push({ k: 'disc', c: V.add(c, ax, s * 22.4), n: ax, r: 10, th: 2.6, col: '#2d2e3b', rim: '#5a5c70', seg: 20 });
        });
      } else if (pr.t === 'tpad') { // hack-squat back pad and shoulder pads moving with the body
        const back = V.mul(B.fwd, -6.6);
        out.push({ k: 'box', a: V.add(V.add(B.hip, back), B.up, -4), b: V.add(V.add(B.shC, back), B.up, 3), th: 4, d: 15, col: MAT.pad, hint: B.lat });
        [0, 1].forEach((i) => out.push({ k: 'rod', a: V.add(V.add(B.sh[i], B.up, 3.6), B.fwd, -5), b: V.add(V.add(B.sh[i], B.up, 3.6), B.fwd, 4), w: 4.2, col: MAT.pad, hl: false }));
        [1, -1].forEach((s) => out.push({ k: 'rod', a: V.add(V.add(V.add(B.hip, back), B.fwd, -3), [0, 0, 15 * s]), b: V.add(V.add(V.add(B.shC, back), B.fwd, -3), [0, 0, 15 * s]), w: 2.4, col: MAT.frame }));
      } else if (pr.t === 'kpad') { // pads at the knees (hip machines, seated calf)
        if (pr.side === 'top') {
          const c = V.add(V.mid(B.kn[0], B.kn[1]), [1, -5, 0]);
          out.push({ k: 'rod', a: V.add(c, [0, 0, -12]), b: V.add(c, [0, 0, 12]), w: 4.4, col: MAT.pad, hl: false });
        } else each((i, s) => {
          const o = (pr.side === 'in' ? -1 : 1) * s * 5.6;
          const a = V.add(B.km[i], [0, 0, o]), b = V.add(B.kn[i], [2, 0, o]);
          out.push({ k: 'rod', a, b, w: 5, col: MAT.pad, hl: false });
          out.push({ k: 'rod', a: V.add(b, [0, 0, o * 0.3]), b: V.add(b, [0, 14, o * 0.6]), w: 2, col: MAT.frame });
        });
      } else if (pr.t === 'cuff') {
        out.push({ k: 'disc', c: B.an[0], n: V.norm(V.sub(B.an[0], B.kn[0])), r: 3.6, th: 2.2, col: '#222330', hubR: 0, seg: 12 });
      } else if (pr.t === 'band') {
        out.push({ k: 'rod', a: B.gr[0], b: B.gr[1], w: 1.1, col: '#ff6b6b', hl: false });
      } else if (pr.t === 'bands') { // resistance band from under the feet, or from an anchor, to each hand
        each((i, s) => { const f = pr.from ? (() => { const w = W3(pr.from); return [w[0], w[1], w[2] * s]; })() : V.add(B.an[i], [1.5, 2.6, 0]); out.push({ k: 'rod', a: f, b: B.gr[i], w: 1.2, col: pr.col || '#ff6b6b', hl: false, bias: -0.4 }); });
      } else if (pr.t === 'ropes') { // battle ropes: a wave from each hand to the anchor
        const anc = W3(pr.from);
        each((i, s) => {
          const g = B.gr[i], a0 = [anc[0], anc[1], anc[2] + 3 * s], n = 9, amp = (g[1] - (pr.mid || 62)) * 0.5;
          let prev = g;
          for (let j = 1; j <= n; j++) {
            const f = j / n, base = V.add(g, V.sub(a0, g), f);
            const q2 = V.add(base, [0, Math.sin(f * Math.PI * 2.2 - amp * 0.35) * amp * (1 - f) * 0.9 + Math.sin(f * Math.PI) * 4, 0]);
            out.push({ k: 'rod', a: prev, b: q2, w: 1.9, col: '#2a2b38', hl: false });
            prev = q2;
          }
          out.push({ k: 'rod', a: V.add(g, [-1.6, 0, 0]), b: V.add(g, [1.8, 0, 0]), w: 2.4, col: MAT.rubber, hl: false });
        });
      } else if (pr.t === 'seat') { // a seat that rides under the hips (rowing machine)
        const c = V.add(B.hip, pr.off || [0, 5.2, 0]);
        out.push({ k: 'box', a: V.add(c, [-5, 0, 0]), b: V.add(c, [5, 0, 0]), th: 2.6, d: 13, col: MAT.pad, hint: [0, 0, 1] });
      } else if (pr.t === 'crank') { // bike pedals: crank arms from the hub to each foot
        const h = W3(pr.from);
        each((i, s) => { const a = [h[0], h[1], h[2] + 3.5 * s], f = V.add(B.an[i], [1.2, 1.6, 0]); out.push({ k: 'rod', a, b: [f[0], f[1], a[2]], w: 1.4, col: MAT.chrome }); out.push({ k: 'rod', a: [f[0] - 2.4, f[1], a[2]], b: [f[0] + 2.4, f[1], a[2]], w: 1.6, col: MAT.rubber, hl: false }); });
        out.push({ k: 'disc', c: h, n: [0, 0, 1], r: 3.2, th: 2.4, col: MAT.dark, rim: MAT.chrome, seg: 14 });
      } else if (pr.t === 'wheel') {
        const c = V.add(B.grM, [0, 0.8, 0]);
        out.push({ k: 'disc', c, n: [0, 0, 1], r: 4.6, th: 3, col: MAT.rubber, rim: '#4a4b5c', hub: MAT.chrome, seg: 18 });
        out.push({ k: 'rod', a: V.add(c, [0, 0, -7]), b: V.add(c, [0, 0, 7]), w: 1.6, col: MAT.chrome });
      } else if (pr.t === 'stack') { // moving top of a weight stack linked to the handle travel
        const base = W3(pr.base), g = at(B, pr.to || 'grM', 0), ref = W3(pr.ref);
        const lift = Math.max(0, Math.min(pr.max || 14, V.len(V.sub(g, ref)) * (pr.k || 0.6)));
        out.push({ k: 'box', a: V.add(base, [0, -lift, 0]), b: V.add(base, [0, -lift - 5, 0]), th: 4, d: 6, col: '#6a6e88', top: '#8b8fa8', hint: [0, 0, 1] });
      }
    });
    return out;
  }
  function knot(B, pr) {
    const f = W3(pr.from || [60, 0, 0]);
    return V.add(B.grM, V.norm(V.sub(f, B.grM)), pr.kd || 5);
  }

  // ---------- the figure ----------
  const BW = { th: 8.6, sn: 6.4, ua: 6.2, fa: 5.2, foot: 4.4, neck: 4.6, head: 6.1 };
  function makeFigure(root, color) {
    const rgb = hexRgb(color);
    const cols = {
      shirt: shade(rgb, 0), shirtD: shade(rgb, -0.22),
      skin: shade(rgb, 0.42), skinD: shade(rgb, 0.22),
      shorts: shade(rgb, -0.48), shortsD: shade(rgb, -0.58),
      shoe: '#1b1c26', hair: BODY.sex === 'f' ? '#7a4a2c' : shade(rgb, -0.62)
    };
    const mkChain = (segs) => {
      const g = el('g');
      const o = segs.map(() => el('line', { stroke: OUTC, 'stroke-linecap': 'round' }));
      const f = segs.map(() => el('line', { 'stroke-linecap': 'round' }));
      o.forEach((n) => g.appendChild(n)); f.forEach((n) => g.appendChild(n));
      root.appendChild(g);
      return { g, o, f, segs, depth: 0 };
    };
    const bk = bodyK(), L = bk.L;
    const legs = [0, 1].map(() => mkChain([['hp', 'km', BW.th * L * (bk.f ? 1.04 : 1), 'shorts'], ['km', 'kn', BW.th * 0.86 * L, 'skin'], ['kn', 'an', BW.sn * L, 'skin'], ['an', 'to', BW.foot, 'shoe']]));
    const arms = [0, 1].map(() => mkChain([['sh', 'el', BW.ua * L * (bk.f ? 0.9 : 1), 'shirt'], ['el', 'wr', BW.fa * L * (bk.f ? 0.9 : 1), 'skin']]));
    arms.forEach((a) => { a.hand = el('circle', { stroke: OUTC, 'stroke-width': 0.9 }); a.g.appendChild(a.hand); });
    // torso
    const torso = { g: el('g'), depth: 0 };
    torso.ol = el('polygon', { stroke: OUTC, fill: OUTC, 'stroke-linejoin': 'round' });
    torso.f = el('polygon', { 'stroke-linejoin': 'round' });
    torso.shorts = el('polygon', { 'stroke-linejoin': 'round' });
    torso.ol2 = el('polygon', { stroke: OUTC, fill: OUTC, 'stroke-linejoin': 'round' });
    torso.f2 = el('polygon', { 'stroke-linejoin': 'round' });
    torso.g.append(torso.ol, torso.ol2, torso.shorts, torso.f2, torso.f);
    root.appendChild(torso.g);
    // head + neck
    const head = { g: el('g'), depth: 0 };
    head.neckO = el('line', { stroke: OUTC, 'stroke-linecap': 'round' });
    head.neck = el('line', { 'stroke-linecap': 'round' });
    head.o = el('circle', { fill: OUTC });
    head.hair = el('circle', {});
    head.cid = 'hc' + (++seq);
    const clip = el('clipPath', { id: head.cid }); head.clipC = el('circle'); clip.appendChild(head.clipC);
    head.face = el('circle', { 'clip-path': `url(#${head.cid})` });
    head.shine = el('circle', { fill: '#fff', 'fill-opacity': 0.28, 'clip-path': `url(#${head.cid})` });
    if (bk.f) {
      head.tailO = el('line', { stroke: OUTC, 'stroke-linecap': 'round' }); head.tail = el('line', { 'stroke-linecap': 'round' }); head.g.append(head.tailO, head.tail);
      // shoulder-length hair falling at both sides of the face
      head.locks = [0, 1].map(() => { const o = el('line', { stroke: OUTC, 'stroke-linecap': 'round' }), l = el('line', { 'stroke-linecap': 'round' }); head.g.append(o, l); return [o, l]; });
    }
    head.g.append(clip, head.neckO, head.neck, head.o, head.hair, head.face, head.shine);
    root.appendChild(head.g);
    return { legs, arms, torso, head, cols, bk };
  }
  let seq = 0;

  function drawFigure(F, B, cam) {
    const s = cam.s, cols = F.cols;
    const PJ = (p) => proj(cam, p);
    const near = (d) => (d > 0 ? 0 : d < -3 ? -1 : 0); // unused hook
    const segLine = (lineO, lineF, A, Bp, w, col) => {
      const k = (A[3] + Bp[3]) / 2, ww = w * s * k;
      for (const n of [lineO, lineF]) { n.setAttribute('x1', f2(A[0])); n.setAttribute('y1', f2(A[1])); n.setAttribute('x2', f2(Bp[0])); n.setAttribute('y2', f2(Bp[1])); }
      lineO.setAttribute('stroke-width', f2(ww + 1.5));
      lineF.setAttribute('stroke-width', f2(ww));
      lineF.setAttribute('stroke', col);
    };
    // body-relative depth for limb shading: the far side is darker
    const cenD = PJ(B.hip)[2];
    const chain = (C, i, pick) => {
      let dsum = 0, n = 0;
      const darker = (PJ(B.kn[i])[2] < cenD - 1 || PJ(B.el[i])[2] < cenD - 1) ? 1 : 0;
      C.segs.forEach((sg, j) => {
        const A = PJ(pick(sg[0], i)), Bp = PJ(pick(sg[1], i));
        const base = cols[sg[3]], col = (C.dark = darker) ? shade(base, -0.18) : base;
        segLine(C.o[j], C.f[j], A, Bp, sg[2], col);
        dsum += A[2] + Bp[2]; n += 2;
      });
      C.depth = dsum / n;
    };
    const pick = (k, i) => B[k][i];
    [0, 1].forEach((i) => {
      chain(F.legs[i], i, pick);
      chain(F.arms[i], i, pick);
      const h = PJ(B.gr[i]), a = F.arms[i];
      a.hand.setAttribute('cx', f2(h[0])); a.hand.setAttribute('cy', f2(h[1])); a.hand.setAttribute('r', f2(2.5 * s * h[3]));
      a.hand.setAttribute('fill', a.dark ? cols.skinD : cols.skin);
      // a limb sorts by its own depth, nudged towards the side it is on
      F.legs[i].depth += 0; F.arms[i].depth += 0.6;
    });
    // torso: hull of a box around shoulders and hips
    const f = B.fwd, t = F.torso, ps = [];
    const lat = B.lat;
    const bk = F.bk;
    for (const [c, hw, d] of [[V.add(B.shC, B.up, 0.6), 7.8 * bk.sh, 4.2 * bk.T], [V.add(V.add(B.shC, B.up, -8), f, -B.arch), 7.4 * bk.sh, 4.9 * bk.T * (bk.f ? 1.04 : 1)], [V.add(V.add(B.hip, B.up, 8), f, -B.arch * 0.8), 6.0 * bk.waist, 4.2 * bk.T], [B.hip, 6.5 * bk.hip, 4.5 * bk.T]]) {
      for (const sz of [-1, 1]) for (const sx of [-1, 1]) ps.push(PJ(V.add(V.add(c, lat, sz * hw), f, sx * d)));
    }
    // chest (shoulders to waist) and pelvis (waist to hips) as two shapes, so a waist can show
    const hp = hull(ps.slice(0, 12)), hp2 = hull(ps.slice(8));
    t.ol.setAttribute('points', pts(hp)); t.ol.setAttribute('stroke-width', f2(2.2 * s + 1.5));
    t.ol2.setAttribute('points', pts(hp2)); t.ol2.setAttribute('stroke-width', f2(2.2 * s + 1.5));
    t.f.setAttribute('points', pts(hp)); t.f.setAttribute('stroke-width', f2(2.2 * s));
    t.f2.setAttribute('points', pts(hp2)); t.f2.setAttribute('stroke-width', f2(2.2 * s));
    t.f.setAttribute('fill', cols.shirt); t.f.setAttribute('stroke', cols.shirt);
    // shorts band over the pelvis
    const sp = [];
    for (const [c, hw, d] of [[V.add(B.hip, B.up, 6), 6.7 * bk.waist, 4.5 * bk.T], [V.add(B.hip, B.up, -1.5), 6.6 * bk.hip, 4.6 * bk.T]]) for (const sz of [-1, 1]) for (const sx of [-1, 1]) sp.push(PJ(V.add(V.add(c, lat, sz * hw), f, sx * d)));
    const sh = hull(sp);
    t.shorts.setAttribute('points', pts(sh)); t.shorts.setAttribute('fill', cols.shorts); t.shorts.setAttribute('stroke', cols.shorts); t.shorts.setAttribute('stroke-width', f2(2.2 * s));
    // shirt colour: lit from the front a little
    const lum = towards(cam, f);
    t.f.setAttribute('fill', shade(cols.shirt, lum * 0.08));
    t.f2.setAttribute('fill', shade(cols.shirt, lum * 0.08)); t.f2.setAttribute('stroke', shade(cols.shirt, lum * 0.08));
    t.depth = ps.reduce((a, p) => a + p[2], 0) / ps.length;
    // head
    const H = F.head, hc = PJ(B.head), nb = PJ(V.add(B.shC, B.up, 1)), r = BW.head * s * hc[3];
    segLine(H.neckO, H.neck, nb, hc, BW.neck, cols.skinD);
    for (const c of [H.o]) { c.setAttribute('cx', f2(hc[0])); c.setAttribute('cy', f2(hc[1])); c.setAttribute('r', f2(r + 0.8)); }
    for (const c of [H.hair, H.clipC]) { c.setAttribute('cx', f2(hc[0])); c.setAttribute('cy', f2(hc[1])); c.setAttribute('r', f2(r)); }
    H.hair.setAttribute('fill', cols.hair);
    if (H.tail) { const a = PJ(V.add(V.add(B.head, f, -5), B.up, 2)), b = PJ(V.add(V.add(B.head, f, -7.5), B.up, -7)); segLine(H.tailO, H.tail, a, b, 3.6, cols.hair); }
    if (H.locks) H.locks.forEach(([o, l], i) => {
      const sd = i ? -1 : 1, a = PJ(V.add(V.add(V.add(B.head, B.lat, sd * 5.2), B.up, 2.5), f, -1.5)), b = PJ(V.add(V.add(V.add(B.head, B.lat, sd * 5.9), B.up, -8.6), f, -2.2));
      segLine(o, l, a, b, 4.2, cols.hair);
    });
    // the face is a skin disc pushed towards where the head looks; hair shows behind it
    const look = V.norm(V.add(f, B.up, 0.15)), fp = PJ(V.add(B.head, look, 3)), fz = towards(cam, look);
    let dx = fp[0] - hc[0], dy = fp[1] - hc[1];
    const dl = Math.hypot(dx, dy) || 1;
    const push = fz < 0 ? (-fz) * r * 1.8 : 0;
    dx += (dx / dl) * push; dy += (dy / dl) * push;
    // hair sits on top/back: shift the face a little down
    H.face.setAttribute('cx', f2(hc[0] + dx * 0.85)); H.face.setAttribute('cy', f2(hc[1] + dy * 0.85 + r * 0.2)); H.face.setAttribute('r', f2(r * 0.98));
    H.face.setAttribute('fill', cols.skin);
    H.shine.setAttribute('cx', f2(hc[0] - r * 0.35)); H.shine.setAttribute('cy', f2(hc[1] - r * 0.4)); H.shine.setAttribute('r', f2(r * 0.35));
    H.depth = hc[2] + 0.5;
    return [F.legs[0], F.legs[1], F.arms[0], F.arms[1], t, H];
  }

  // ---------- muscles: where each one sits on the body, for highlights and labels ----------
  // every region gives, for a side i (0 = near, 1 = far), a patch: centre c, half-axes u and v, and its outward normal n
  const perp = (v, a, fb) => { const p = V.sub(v, V.mul(a, V.dot(v, a))); return V.len(p) > 0.25 ? V.norm(p) : (fb ? perp(fb, a) : V.norm(p)); };
  const patch = (c, n, a, la, lb) => { const w = V.norm(V.cross(n, a)); return { c, n, u: V.mul(a, la), v: V.mul(w, lb) }; };
  const armFrame = (B, i) => {
    const a = V.norm(V.sub(B.el[i], B.sh[i]));
    const nb = perp(B.fa[i], a, B.fwd);
    return { a, nb };
  };
  const legFrame = (B, i) => {
    const a = V.norm(V.sub(B.kn[i], B.hp[i])), sv = V.norm(V.sub(B.an[i], B.kn[i]));
    const nq = perp(V.mul(sv, -1), a, B.fwd);
    return { a, sv, nq };
  };
  const tor = (B, base, up, fw, lt, s) => V.add(V.add(V.add(base, B.up, up), B.fwd, fw), B.lat, lt * s);
  const MREG = {
    chestU: { part: 't', f: (B, s) => patch(tor(B, B.shC, -3.4, 4.6, 3.7, s), V.norm(V.add(B.fwd, B.up, 0.35)), B.lat, 3.3, 1.7) },
    chestM: { part: 't', f: (B, s) => patch(tor(B, B.shC, -6.2, 4.9 - B.arch * 0.5, 3.9, s), B.fwd, B.lat, 3.5, 1.7) },
    chestL: { part: 't', f: (B, s) => patch(tor(B, B.shC, -8.9, 4.7 - B.arch, 3.8, s), V.norm(V.add(B.fwd, B.up, -0.3)), B.lat, 3.2, 1.3) },
    abs: { part: 't', one: true, f: (B) => patch(tor(B, B.hip, 12, 4.5 - B.arch * 0.9, 0, 1), B.fwd, B.up, 6.2, 2.6) },
    obliques: { part: 't', f: (B, s) => patch(tor(B, B.hip, 11, 2.2, 5.7, s), V.mul(B.lat, s), B.up, 5, 1.9) },
    hipflex: { part: 't', f: (B, s) => patch(tor(B, B.hip, 2.4, 4.2, 3.4, s), B.fwd, B.up, 1.8, 1.6) },
    traps: { part: 't', f: (B, s) => patch(tor(B, B.shC, 1.3, -1.6, 3.5, s), V.norm(V.add(B.up, B.fwd, -0.8)), B.lat, 3.1, 1.7) },
    midback: { part: 't', f: (B, s) => patch(tor(B, B.shC, -4.6, -4.5, 2.4, s), V.mul(B.fwd, -1), B.up, 3, 1.9) },
    lats: { part: 't', f: (B, s) => patch(tor(B, B.shC, -10, -3.4, 5.4, s), V.norm(V.add(V.mul(B.fwd, -1), B.lat, 0.65 * s)), B.up, 6, 2.5) },
    lowback: { part: 't', f: (B, s) => patch(tor(B, B.hip, 7.2, -4.4, 1.9, s), V.mul(B.fwd, -1), B.up, 4.4, 1.3) },
    glutes: { part: 't', f: (B, s) => patch(tor(B, B.hip, -0.6, -4.5, 3.2, s), V.mul(B.fwd, -1), B.up, 3.3, 2.8) },
    gluteMed: { part: 't', f: (B, s) => patch(tor(B, B.hip, 2.2, -1.2, 6.5, s), V.mul(B.lat, s), B.up, 2.4, 2.2) },
    deltF: { part: 'a', f: (B, s, i) => { const { a } = armFrame(B, i), n = perp(B.fwd, a, B.up); return patch(V.add(V.add(B.sh[i], a, 2), n, 2.9), n, a, 2.6, 2) } },
    deltS: { part: 'a', f: (B, s, i) => { const { a } = armFrame(B, i), n = perp(V.mul(B.lat, s), a, B.up); return patch(V.add(V.add(B.sh[i], a, 2), n, 3), n, a, 2.7, 2.1) } },
    deltR: { part: 'a', f: (B, s, i) => { const { a } = armFrame(B, i), n = perp(V.mul(B.fwd, -1), a, B.up); return patch(V.add(V.add(B.sh[i], a, 2), n, 2.9), n, a, 2.6, 2) } },
    biceps: { part: 'a', f: (B, s, i) => { const { a, nb } = armFrame(B, i); return patch(V.add(V.add(V.mid(B.sh[i], B.el[i]), a, 1), nb, 2.6), nb, a, 4.4, 1.7) } },
    triceps: { part: 'a', f: (B, s, i) => { const { a, nb } = armFrame(B, i), n = V.mul(nb, -1); return patch(V.add(V.mid(B.sh[i], B.el[i]), n, 2.7), n, a, 5, 1.8) } },
    brach: { part: 'a', f: (B, s, i) => { const { a, nb } = armFrame(B, i), n = perp(V.add(V.mul(B.lat, s), nb, 0.6), a, nb); return patch(V.add(V.add(B.el[i], a, -3.4), n, 2.6), n, a, 2.4, 1.4) } },
    forearm: { part: 'a', f: (B, s, i) => { const fv = B.fa[i], n = perp(V.add(V.mul(B.lat, s), B.up, 0.4), fv, B.fwd); return patch(V.add(V.add(B.el[i], fv, 4.4), n, 2.1), n, fv, 4, 1.5) } },
    quads: { part: 'l', f: (B, s, i) => { const { a, nq } = legFrame(B, i); return patch(V.add(V.add(V.mid(B.hp[i], B.kn[i]), a, 1.2), nq, 3.4), nq, a, 6.8, 2.7) } },
    hams: { part: 'l', f: (B, s, i) => { const { a, nq } = legFrame(B, i), n = V.mul(nq, -1); return patch(V.add(V.add(V.mid(B.hp[i], B.kn[i]), a, 0.8), n, 3.4), n, a, 6.6, 2.5) } },
    adductors: { part: 'l', f: (B, s, i) => { const { a } = legFrame(B, i), n = perp(V.mul(B.lat, -s), a, B.fwd); return patch(V.add(V.add(V.mid(B.hp[i], B.kn[i]), a, -1.6), n, 3.2), n, a, 5, 1.9) } },
    calves: { part: 'l', f: (B, s, i) => { const sv = V.norm(V.sub(B.an[i], B.kn[i])), n = perp(V.sub(B.an[i], B.to[i]), sv, V.mul(B.fwd, -1)); return patch(V.add(V.add(B.kn[i], sv, 6.4), n, 2.6), n, sv, 4.6, 1.9) } }
  };
  // how contracted each muscle is in a pose (bigger = shorter); used to make it glow as it works
  const SHORT = (() => {
    const ua = (B, i) => V.norm(V.sub(B.el[i], B.sh[i])), th = (B, i) => V.norm(V.sub(B.kn[i], B.hp[i])), sn = (B, i) => V.norm(V.sub(B.an[i], B.kn[i]));
    const hipFlex = (B, i) => V.dot(th(B, i), B.fwd) + V.dot(th(B, i), B.up);
    const thAvg = (B) => V.norm(V.add(th(B, 0), th(B, 1)));
    const chest = (B, i, s) => V.dot(ua(B, i), B.fwd) + 0.6 * V.dot(ua(B, i), V.mul(B.lat, -s));
    return {
      chestU: (B, i, s) => chest(B, i, s) + 0.3 * V.dot(ua(B, i), B.up), chestM: chest, chestL: (B, i, s) => chest(B, i, s) - 0.3 * V.dot(ua(B, i), B.up),
      deltF: (B, i) => V.dot(ua(B, i), B.fwd) + 0.6 * V.dot(ua(B, i), B.up),
      deltS: (B, i, s) => V.dot(ua(B, i), V.mul(B.lat, s)) + 0.5 * V.dot(ua(B, i), B.up),
      deltR: (B, i, s) => -V.dot(ua(B, i), B.fwd) + 0.5 * V.dot(ua(B, i), V.mul(B.lat, s)),
      lats: (B, i) => -V.dot(ua(B, i), B.up) - 0.4 * V.dot(ua(B, i), B.fwd),
      midback: (B, i) => -V.dot(V.sub(B.el[i], B.sh[i]), B.fwd) / LEN.ua,
      traps: (B, i) => V.dot(V.sub(B.sh[i], B.shC), B.up) * 0.3 + 0.2 * V.dot(ua(B, i), B.up),
      lowback: (B) => -V.dot(B.up, thAvg(B)) - B.arch * 0.1,
      abs: (B) => V.dot(B.up, thAvg(B)) + B.arch * 0.15,
      obliques: (B) => V.dot(B.up, thAvg(B)) + Math.abs(V.dot(B.fwd, [0, 0, 1])) * 0.8,
      hipflex: (B, i) => hipFlex(B, i),
      glutes: (B, i, s) => -hipFlex(B, i) + 0.3 * V.dot(th(B, i), V.mul(B.lat, s)),
      gluteMed: (B, i, s) => V.dot(th(B, i), V.mul(B.lat, s)),
      adductors: (B, i, s) => -V.dot(th(B, i), V.mul(B.lat, s)),
      hams: (B, i) => -hipFlex(B, i) + 0.8 * (1 - V.dot(th(B, i), sn(B, i))),
      quads: (B, i) => V.dot(th(B, i), sn(B, i)),
      calves: (B, i) => V.dot(sn(B, i), V.norm(V.sub(B.to[i], B.an[i]))),
      biceps: (B, i) => -V.dot(ua(B, i), B.fa[i]), brach: (B, i) => -V.dot(ua(B, i), B.fa[i]), forearm: (B, i) => -V.dot(ua(B, i), B.fa[i]),
      triceps: (B, i) => V.dot(ua(B, i), B.fa[i])
    };
  })();
  const shortOf = (id, B) => { const f = SHORT[id]; return f ? (f(B, 0, 1) + (MREG[id] && MREG[id].one ? f(B, 0, 1) : f(B, 1, -1))) / 2 : 0; };
  const MNAME = {
    chestU: 'Upper pecs', chestM: 'Mid pecs', chestL: 'Lower pecs', abs: 'Abs', obliques: 'Obliques', hipflex: 'Hip flexors',
    traps: 'Upper traps', midback: 'Rhomboids & mid traps', lats: 'Lats', lowback: 'Lower back', glutes: 'Glutes', gluteMed: 'Glute med',
    deltF: 'Front delts', deltS: 'Side delts', deltR: 'Rear delts', biceps: 'Biceps', triceps: 'Triceps', brach: 'Brachialis', forearm: 'Forearms',
    quads: 'Quads', hams: 'Hamstrings', adductors: 'Adductors', calves: 'Calves'
  };
  const MCOL = { p: '#ff4d5e', s: '#ffaa2b' };
  function makeMuscles(F, root, spec) {
    const list = [];
    const add = (id, lvl) => {
      const R = MREG[id]; if (!R) return;
      const sides = R.one ? [0] : [0, 1];
      const ps = sides.map((i) => {
        const parent = R.part === 't' ? F.torso.g : R.part === 'a' ? F.arms[i].g : F.legs[i].g;
        const n = el('polygon', { fill: MCOL[lvl], stroke: shade(hexRgb(MCOL[lvl]), -0.35), 'stroke-width': 0.35, 'stroke-linejoin': 'round' });
        parent.appendChild(n);
        return { i, n };
      });
      list.push({ id, lvl, R, ps });
    };
    (spec.p || []).forEach((id) => add(id, 'p'));
    (spec.s || []).forEach((id) => { if (!(spec.p || []).includes(id)) add(id, 's'); });
    const gLab = el('g', { class: 'mlab' });
    root.appendChild(gLab);
    list.forEach((m) => {
      m.line = el('line', { stroke: MCOL[m.lvl], 'stroke-width': 0.45 });
      m.dot = el('circle', { r: 0.95, fill: MCOL[m.lvl], stroke: '#0c0c13', 'stroke-width': 0.3 });
      m.rect = el('rect', { rx: 2.6, height: 5.6, fill: '#0f0f18', 'fill-opacity': 0.88, stroke: MCOL[m.lvl], 'stroke-width': 0.45 });
      m.txt = el('text', { 'font-size': 3.4, 'font-weight': 700, fill: '#fff', 'dominant-baseline': 'central' });
      m.txt.textContent = MNAME[m.id];
      m.w = MNAME[m.id].length * 1.86 + 4.2;
      gLab.append(m.line, m.rect, m.txt, m.dot);
    });
    return { list, gLab, labels: spec.labels !== false };
  }
  function drawMuscles(Mu, B, cam, relayout) {
    for (const m of Mu.list) {
      let best = null;
      for (const p of m.ps) {
        const g = m.R.f(B, p.i ? -1 : 1, p.i);
        const vis = towards(cam, g.n);
        const al = Math.max(0, Math.min(1, (vis + 0.12) / 0.4));
        const ring = [];
        for (let k = 0; k < 16; k++) { const t = (k / 16) * Math.PI * 2; ring.push(proj(cam, V.add(V.add(g.c, g.u, 1.36 * Math.cos(t)), g.v, 1.36 * Math.sin(t)))); }
        p.n.setAttribute('points', pts(ring));
        p.n.setAttribute('fill-opacity', f2(al * (m.lvl === 'p' ? 0.92 : 0.8)));
        p.n.setAttribute('stroke-opacity', f2(al));
        const c = proj(cam, g.c);
        const score = vis + c[2] * 0.004;
        if (!best || score > best.score) best = { score, c, vis };
      }
      m.anchor = best;
      // glow: bright while contracted, dim while stretched
      if (Mu.rng && Mu.rng[m.id]) {
        const [lo, hi] = Mu.rng[m.id], v = shortOf(m.id, B);
        const k = hi - lo > 0.12 ? Math.max(0, Math.min(1, (v - lo) / (hi - lo))) : 1;
        m.glow = 0.28 + 0.72 * k;
        for (const p of m.ps) p.n.setAttribute('fill-opacity', f2(+p.n.getAttribute('fill-opacity') * m.glow));
      }
    }
    if (!Mu.labels) { Mu.gLab.style.display = 'none'; return; }
    // label slots are worked out once per camera angle so they don't jump around while the figure moves
    if (relayout || !Mu.laid) {
      Mu.laid = true;
      const cols = { L: [], R: [] };
      Mu.list.forEach((m) => { m.side = m.anchor.c[0] < 60 ? 'L' : 'R'; cols[m.side].push(m); });
      for (const k of ['L', 'R']) {
        const c = cols[k].sort((a, b) => a.anchor.c[1] - b.anchor.c[1]);
        let y = 4;
        c.forEach((m) => { m.ly = Math.max(y, Math.min(95, m.anchor.c[1])); y = m.ly + 6.6; });
        const over = c.length ? c[c.length - 1].ly - 95 : 0;
        if (over > 0) c.forEach((m) => { m.ly -= over; });
        c.forEach((m, j) => { if (j && m.ly < c[j - 1].ly + 6.6) m.ly = c[j - 1].ly + 6.6; });
      }
    }
    for (const m of Mu.list) {
      const L = m.side === 'L', x = L ? 1.5 : 118.5 - m.w, ex = L ? x + m.w : x;
      m.rect.setAttribute('x', f2(x)); m.rect.setAttribute('y', f2(m.ly - 2.8)); m.rect.setAttribute('width', f2(m.w));
      m.txt.setAttribute('x', f2(x + 2.1)); m.txt.setAttribute('y', f2(m.ly + 0.1));
      const a = m.anchor.c, hid = m.anchor.vis < -0.05;
      m.line.setAttribute('x1', f2(ex)); m.line.setAttribute('y1', f2(m.ly)); m.line.setAttribute('x2', f2(a[0])); m.line.setAttribute('y2', f2(a[1]));
      m.line.setAttribute('stroke-dasharray', hid ? '1 1' : 'none');
      m.dot.setAttribute('cx', f2(a[0])); m.dot.setAttribute('cy', f2(a[1]));
      m.dot.setAttribute('fill-opacity', hid ? 0.3 : 1);
      m.rect.setAttribute('stroke-dasharray', hid ? '1 0.8' : 'none');
      m.txt.setAttribute('fill-opacity', hid ? 0.6 : 1);
      m.rect.setAttribute('stroke-width', f2(0.35 + 0.6 * (m.glow || 1)));
      m.dot.setAttribute('r', f2(0.8 + 0.6 * (m.glow || 1)));
    }
  }

  // the camera angle (near the pattern's own) that shows the main muscles best
  function muscleView(p, spec, y0) {
    const B = build(poseQ(p, 0.6));
    const fit = { s: 1, px: 60, py: 50, pz: 0, oy: 50 };
    const p0 = p.pitch != null ? p.pitch : 14;
    let best = [y0, p0], bs = -1e9;
    for (const pt of [p0, 32, 50]) for (const dy of [0, 40, -40, 80, -80, 125, -125, 180]) {
      const cam = camera(y0 + dy, pt, fit);
      let sc = -Math.abs(dy) * 0.004 - Math.abs(pt - p0) * 0.006;
      const one = (id, w) => { const R = MREG[id]; if (!R) return; let v = -1; for (const i of (R.one ? [0] : [0, 1])) v = Math.max(v, towards(cam, R.f(B, i ? -1 : 1, i).n)); sc += w * Math.min(0.75, v); };
      (spec.p || []).forEach((id) => one(id, 1));
      (spec.s || []).forEach((id) => one(id, 0.3));
      if (sc > bs + 0.04) { bs = sc; best = [y0 + dy, pt]; }
    }
    return best;
  }

  // ---------- fitting: scale and pivot so every angle fits the box ----------
  function fitFor(p, eqPieces) {
    const pts3 = [];
    const ts = [0, 0.25, 0.5, 0.75, 1];
    for (const t of ts) {
      const B = build(poseQ(p, t));
      pts3.push(B.head, B.hip, B.shC, ...B.gr, ...B.an, ...B.kn, ...B.el, ...B.to);
      for (const pc of propPieces(p, B)) { if (pc.a) pts3.push(pc.a, pc.b); if (pc.c && pc.k !== 'box') pts3.push(pc.c); }
    }
    const body = pts3.slice();
    for (const s of eqPieces) { if (s.a) pts3.push(s.a, s.b); if (s.c && !Array.isArray(s.c[0])) pts3.push(s.c); if (s.p) pts3.push(...s.p); }
    // pivot: middle of the body's footprint
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, ymin = 1e9;
    for (const q of body) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); }
    for (const q of pts3) ymin = Math.min(ymin, q[1]);
    const px = (x0 + x1) / 2, pz = 0;
    let R = 0;
    for (const q of pts3) R = Math.max(R, Math.hypot(q[0] - px, q[2] - pz) + (q === undefined ? 0 : 0));
    R = Math.max(R + 5, 26);
    const py = (ymin + FLOOR) / 2;
    const pitch = (p.pitch != null ? p.pitch : 14) * D2R;
    const needH = (FLOOR - ymin + 6) * Math.cos(pitch) + 2 * R * Math.sin(pitch);
    const s = Math.min(1.05, 116 / (2 * R), 96 / needH);
    return { s, px, py, pz, R, oy: 51 };
  }

  // ---------- create an animated (or still) figure ----------
  const instances = new Set();
  const yawMem = {};
  function resolve(id) {
    const [b, v] = String(id || '').split(':');
    const base = P[b] || P.generic;
    if (v && base.v && base.v[v]) return Object.assign({}, base, base.v[v], { id: b + ':' + v });
    return Object.assign({}, base, { id: P[b] ? b : 'generic' });
  }

  function create(patternId, color, fixedT, opts) {
    opts = opts || {};
    const p = resolve(patternId);
    const base = color || '#ffd23f';
    const svg = el('svg', { viewBox: '0 0 120 100', class: 'ex-anim v3' });
    svg.style.setProperty('--fig', base);
    const eqSpecs = [];
    (p.eq || []).forEach((e) => { if (Array.isArray(e)) eqSpecs.push(...e.flat(3)); else eqSpecs.push(e); });
    // precompute box corners once for static boxes
    eqSpecs.forEach((s) => { if (s.k === 'box' && !s.c8) s.c8 = boxCorners(s.a, s.b, s.th, s.d, s.hint); });
    const mv = opts.muscles && opts.yaw == null ? muscleView(p, opts.muscles, p.yaw != null ? p.yaw : -32) : null;
    const fit = fitFor(mv ? Object.assign({}, p, { pitch: mv[1] }) : p, eqSpecs);
    if (opts.muscles && opts.muscles.labels !== false) { fit.s *= 0.84; }
    const defs = el('defs');
    const gid = 'fl' + (++seq);
    defs.innerHTML = `<radialGradient id="${gid}" cx="0.5" cy="0.5" r="0.5"><stop class="f1" offset="0" stop-color="#262638"/><stop class="f2" offset="0.85" stop-color="#191926"/><stop class="f3" offset="1" stop-color="#14141f"/></radialGradient>`;
    svg.appendChild(defs);
    const gFloor = el('g'); svg.appendChild(gFloor);
    const floor = el('polygon', { fill: `url(#${gid})`, stroke: '#2c2c40', 'stroke-width': 0.6, class: 'fe' });
    const grid = [0, 1, 2, 3].map(() => el('line', { stroke: '#2a2a3d', 'stroke-width': 0.4, class: 'gl' }));
    const shadow = el('polygon', { fill: '#000', 'fill-opacity': 0.32, 'stroke-linejoin': 'round' });
    gFloor.append(floor, ...grid, shadow);
    const gLow = el('g'); svg.appendChild(gLow); // supports under the body (bench tops, seats)
    const gScene = el('g'); svg.appendChild(gScene);
    const lowPieces = [], scenePieces = [];
    eqSpecs.forEach((s) => (s.low ? lowPieces : scenePieces).push(makePiece(s.low ? gLow : gScene, s)));
    const F = makeFigure(gScene, base);
    // prop pieces: created once from the first pose; their geometry is refreshed every frame
    const B0 = build(poseQ(p, 0));
    const propSpecs0 = propPieces(p, B0);
    const propPcs = propSpecs0.map((s) => makePiece(gScene, s));
    const Mu = opts.muscles ? makeMuscles(F, svg, opts.muscles) : null;
    // which end of the movement has the main muscles contracted (for tempo and glow)
    const prim = (opts.muscles && opts.muscles.p) || (window.Muscles ? window.Muscles.of('', p.id).p : []);
    const sumShort = (t) => { const B = build(poseQ(p, t)); return prim.reduce((a, id) => a + shortOf(id, B), 0); };
    const conAt1 = sumShort(1) > sumShort(0);
    if (Mu) {
      Mu.rng = {};
      const Bs = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => build(poseQ(p, t)));
      Mu.list.forEach((m) => { const v = Bs.map((B) => shortOf(m.id, B)); Mu.rng[m.id] = [Math.min(...v), Math.max(...v)]; });
    }
    // a faulty version of the movement (the common mistake), shown on request
    const faultP = p.fault ? Object.assign({}, p, { k: p.k.map((q, i) => Object.assign({}, q, p.fault.mod(Object.assign({}, q), i))) }) : null;
    let curP = p;
    const fx = el('g', { class: 'fault', style: 'display:none' });
    const fxRing = el('circle', { fill: 'none', stroke: '#ff3b4e', 'stroke-width': 0.9 });
    const fxDot = el('circle', { r: 1.1, fill: '#ff3b4e' });
    const fxRect = el('rect', { rx: 2.8, height: 6, y: 92, fill: '#ff3b4e' });
    const fxTxt = el('text', { 'font-size': 3.5, 'font-weight': 800, fill: '#fff', 'text-anchor': 'middle', 'dominant-baseline': 'central', x: 60, y: 95.1 });
    fx.append(fxRing, fxDot, fxRect, fxTxt);

    const inst = {
      svg, p,
      yaw: opts.yaw != null ? opts.yaw : (p.yaw != null ? p.yaw : -32),
      pitch: p.pitch != null ? p.pitch : 14,
      period: p.period || 2600,
      offset: Math.random() * 400,
      paused: false, t: 0, camKey: '', order: '',
      draw(t) {
        inst.t = t;
        const cam = camera(inst.yaw, inst.pitch, fit);
        const key = inst.yaw.toFixed(2) + '/' + inst.pitch.toFixed(2);
        if (key !== inst.camKey) {
          inst.camKey = key;
          // floor disc and cross lines
          const ring = [];
          for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; ring.push(proj(cam, [fit.px + Math.cos(a) * fit.R, FLOOR, fit.pz + Math.sin(a) * fit.R])); }
          floor.setAttribute('points', pts(ring));
          [[1, 0], [0, 1], [0.707, 0.707], [0.707, -0.707]].forEach(([cx, cz], i) => {
            const r = fit.R * (i < 2 ? 0.98 : 0.6);
            const A = proj(cam, [fit.px - cx * r, FLOOR, fit.pz - cz * r]), Bp = proj(cam, [fit.px + cx * r, FLOOR, fit.pz + cz * r]);
            grid[i].setAttribute('x1', f2(A[0])); grid[i].setAttribute('y1', f2(A[1])); grid[i].setAttribute('x2', f2(Bp[0])); grid[i].setAttribute('y2', f2(Bp[1]));
            grid[i].setAttribute('stroke-opacity', i < 2 ? 1 : 0.5);
          });
          lowPieces.forEach((pc) => drawPiece(pc, cam));
          scenePieces.forEach((pc) => drawPiece(pc, cam));
          // supports are drawn in their own back-to-front order
          const lo = lowPieces.slice().sort((a, b) => a.depth - b.depth);
          lo.forEach((pc) => gLow.appendChild(pc.g));
        }
        const B = build(poseQ(curP, t));
        const parts = drawFigure(F, B, cam);
        if (Mu) drawMuscles(Mu, B, cam, inst.muKey !== key && (inst.muKey = key));
        const specs = propPieces(p, B);
        specs.forEach((s, i) => { if (propPcs[i]) { propPcs[i].spec = s; drawPiece(propPcs[i], cam, s); } });
        // shadow: footprint of the body on the floor
        const fl = [];
        const add = (q, r) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; fl.push(proj(cam, [q[0] + Math.cos(a) * r, FLOOR - 0.05, q[2] + Math.sin(a) * r])); } };
        const lowY = (q) => q[1] > FLOOR - 16;
        [B.hip, ...B.an, ...B.to, ...B.kn, ...B.gr, B.head, B.shC].forEach((q) => { if (lowY(q)) add(q, 4.2); });
        if (!fl.length) add(B.hip, 7);
        shadow.setAttribute('points', pts(hull(fl)));
        // painter's sort of everything in the scene
        const all = scenePieces.concat(propPcs, parts);
        all.sort((a, b) => a.depth - b.depth);
        const ord = all.map((x) => x.g.__i || (x.g.__i = ++seq)).join(',');
        if (ord !== inst.order) { inst.order = ord; all.forEach((x) => gScene.appendChild(x.g)); }
        if (curP !== p && p.fault) {
          const at = p.fault.at, q = at === 'back' ? V.add(V.mid(B.shC, B.hip), B.fwd, -4.5) : at === 'hip' ? B.hip : at === 'head' ? B.head : at === 'shC' ? B.shC : B[at] ? B[at][0] : B.hip;
          const c = proj(cam, q), pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);
          fxRing.setAttribute('cx', f2(c[0])); fxRing.setAttribute('cy', f2(c[1])); fxRing.setAttribute('r', f2(4 + pulse * 2.4)); fxRing.setAttribute('stroke-opacity', f2(0.5 + pulse * 0.5));
          fxDot.setAttribute('cx', f2(c[0])); fxDot.setAttribute('cy', f2(c[1]));
          svg.appendChild(fx);
        }
      },
      // the common mistake for this movement, if it has one
      hasFault: !!p.fault, faultLabel: p.fault ? p.fault.label : '',
      setFault(on) {
        curP = on && faultP ? faultP : p;
        fx.style.display = curP === p ? 'none' : '';
        if (p.fault) { fxTxt.textContent = '✕ ' + p.fault.label; const w = p.fault.label.length * 1.95 + 9; fxRect.setAttribute('x', f2(60 - w / 2)); fxRect.setAttribute('width', f2(w)); }
        inst.draw(inst.t);
      },
      faultOn: () => curP !== p,
      conAt1,
      // a rep with a tempo (seconds): e = lowering, p = pause in the stretch, c = lifting, top = pause at the top
      tempo: null, speed: 1, clock: 0,
      tAt(ms) {
        const P0 = inst.p;
        if (inst.tempo && !P0.cyc && !P0.hold) {
          const T = inst.tempo, tot = (T.e + T.p + T.c + T.top) * 1000, x0 = ((ms % tot) + tot) % tot / 1000;
          let x;
          if (x0 < T.top) x = 0; else if (x0 < T.top + T.e) x = ease((x0 - T.top) / T.e); else if (x0 < T.top + T.e + T.p) x = 1; else x = 1 - ease(Math.min(1, (x0 - T.top - T.e - T.p) / T.c));
          return conAt1 ? 1 - x : x;
        }
        const ph = (((ms % inst.period) + inst.period) % inst.period) / inst.period;
        if (P0.cyc) return ph;
        if (P0.hold) return 0.5 + 0.5 * Math.sin(ph * Math.PI * 2);
        let x = ph < 0.5 ? ph * 2 : 2 - ph * 2;
        if (!P0.linear) { x = Math.min(1, Math.max(0, (x - 0.08) / 0.84)); x = ease(x); } else x = (1 - Math.cos(x * Math.PI)) / 2;
        return x;
      },
      cycleMs() { const T = inst.tempo; return T && !inst.p.cyc && !inst.p.hold ? (T.e + T.p + T.c + T.top) * 1000 : inst.period; },
      setTempo(T) { inst.tempo = T; },
      // scrub: f = 0..1 through one rep
      scrub(f) { inst.paused = true; inst.offset = 0; inst.clock = f * inst.cycleMs(); inst.draw(inst.tAt(inst.clock)); },
      setYaw(y) { inst.yaw = y; yawMem[p.id] = y; inst.draw(inst.t); },
      setPitch(v) { inst.pitch = Math.max(-5, Math.min(60, v)); inst.draw(inst.t); }
    };
    svg.__ex = inst;
    if (mv) { inst.yaw = mv[0]; inst.pitch = mv[1]; }
    inst.home = [inst.yaw, inst.pitch];
    if (opts.rotate && yawMem[p.id] != null) inst.yaw = yawMem[p.id];
    // only animate figures that are on screen
    if (fixedT === undefined && io) io.observe(svg);
    inst.draw(fixedT === undefined ? 0 : fixedT);
    if (fixedT !== undefined) return svg; // static pose, no animation
    instances.add(inst);
    ensureLoop();
    return svg;
  }

  // drag-to-rotate on a container that holds one figure (the figure inside may be replaced)
  function enableRotate(box) {
    const cur = () => { const s = box.querySelector('svg.ex-anim'); return s && s.__ex; };
    const inst0 = cur();
    if (!inst0) return;
    if (yawMem[inst0.p.id] != null && inst0.yaw !== yawMem[inst0.p.id]) inst0.setYaw(yawMem[inst0.p.id]);
    box.classList.add('rot');
    if (!box.querySelector('.rot-hint')) { const h = document.createElement('div'); h.className = 'rot-hint'; h.textContent = '↔ Drag to turn'; box.appendChild(h); }
    if (box.__rot) return;
    box.__rot = true;
    let sx = 0, sy = 0, y0 = 0, p0 = 0, id = null, moved = false, inst = null;
    box.style.touchAction = 'pan-y';
    box.addEventListener('pointerdown', (e) => { inst = cur(); if (!inst) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; y0 = inst.yaw; p0 = inst.pitch; moved = false; });
    box.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id || !inst) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (!moved) {
        // a mostly vertical swipe on a phone scrolls the page instead
        if (Math.abs(dy) > Math.abs(dx) * 1.3 && e.pointerType === 'touch') { id = null; return; }
        moved = true; try { box.setPointerCapture(id); } catch (_) {}
        box.classList.add('turning');
      }
      const w = box.clientWidth || 300;
      inst.setYaw(y0 + (dx / w) * 300);
      inst.setPitch(p0 + (dy / w) * 120);
      e.preventDefault();
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null; box.classList.remove('turning');
      if (moved) { box.__justTurned = Date.now(); const h = box.querySelector('.rot-hint'); if (h) h.classList.add('gone'); }
    };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('click', (e) => { if (box.__justTurned && Date.now() - box.__justTurned < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
    box.addEventListener('dblclick', () => { const i = cur(); if (!i) return; delete yawMem[i.p.id]; i.yaw = i.home[0]; i.pitch = i.home[1]; i.draw(i.t); });
  }

  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) if (e.target.__ex) e.target.__ex.vis = e.isIntersecting; }) : null;
  let running = false;
  function ensureLoop() {
    if (running) return;
    running = true;
    requestAnimationFrame(loop);
  }
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  let lastNow = 0;
  function loop(now) {
    if (!instances.size) { running = false; lastNow = 0; return; }
    const dt = lastNow ? Math.min(100, now - lastNow) : 16;
    lastNow = now;
    for (const inst of instances) {
      if (!inst.svg.isConnected) { instances.delete(inst); if (io) io.unobserve(inst.svg); continue; }
      if (inst.paused || inst.vis === false) continue;
      inst.clock += dt * (inst.speed || 1);
      inst.draw(inst.tAt(inst.clock + inst.offset));
      if (inst.onTick) inst.onTick(inst);
    }
    requestAnimationFrame(loop);
  }

  window.ExAnim = {
    create, enableRotate, guessPattern: (n) => (window.ExAnimGuess ? window.ExAnimGuess(n) : 'generic'),
    get patterns() {
      const out = [];
      for (const k in P) {
        if (k === 'generic' || P[k].hide) continue;
        out.push({ id: k, label: P[k].label });
        if (P[k].v) for (const v in P[k].v) if (P[k].v[v].label) out.push({ id: k + ':' + v, label: P[k].v[v].label });
      }
      return out;
    },
    has: (id) => { const [b, v] = String(id || '').split(':'); return !!P[b] && (!v || !!(P[b].v && P[b].v[v])); },
    muscleName: (id) => MNAME[id] || id, muscleIds: Object.keys(MNAME), setBody: (b) => { Object.assign(BODY, b || {}); }, body: () => Object.assign({}, BODY), _P: P, _EQ: EQ, _MAT: MAT, _FLOOR: FLOOR, _build: build, _poseQ: poseQ
  };
})();
