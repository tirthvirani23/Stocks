/* Progress report as a PDF to send to a partner or coach: overview and consistency calendar, strength
   progress with charts, muscles trained, cardio and heart rate, and a day-by-day log.
   Pages are drawn on a canvas (A4) and packed into a PDF on the phone; nothing is uploaded. */
(function () {
  const L = () => window.LSAPI;
  const PW = 595.28, PH = 841.89, SC = 2.2, M = 36, CW = PW - 2 * M;
  const FONT = '-apple-system, "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif';
  const C = { ink: '#16161f', muted: '#6e6e82', faint: '#9a9aab', line: '#e6e6ee', soft: '#f4f4f8', accent: '#ff6b3d',
    green: '#20b26b', rest: '#a6dcc1', amber: '#f5a623', red: '#e5484d', purple: '#a993f0', blue: '#4f8cff', gold: '#f2b705', empty: '#efeff4' };
  const PER = { w1: [7, 'Last 7 days'], m1: [30, 'Last 30 days'], m3: [91, 'Last 3 months'], all: [0, 'All time'] };
  const rs = { per: 'm1', log: true, pages: null, file: null };
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dOf = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const shift = (k, n) => { const x = dOf(k); x.setDate(x.getDate() + n); return keyOf(x); };
  const monK = (k) => { const x = dOf(k); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return keyOf(x); };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const fd = (k, yr) => { const d = dOf(k); return `${d.getDate()} ${MON[d.getMonth()]}${yr ? ' ' + d.getFullYear() : ''}`; };
  const r1 = (x) => Math.round(x * 10) / 10;
  const nf = (x) => Math.round(x).toLocaleString('en-US');
  const n1 = (x) => r1(x).toLocaleString('en-US');
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  // ---------- data ----------
  function collect(per) {
    const A = L(), S = A.S, today = A.todayKey(), first = A.firstKey(), u = S.settings.unit;
    let from = PER[per][0] ? shift(today, 1 - PER[per][0]) : first;
    if (from < first) from = first;
    const exc = A.excusedSet(), pf = A.allStreaks().perfect;
    const forgiven = new Set([].concat(pf.graceDays || [], pf.bankDays || [], pf.freezeDays || []));
    const days = [];
    for (let k = from; k <= today; k = shift(k, 1)) {
      const st = A.dayStatus(k), d = S.days[k], wid = A.plannedWo(k), w = wid && S.workouts[wid];
      let sets = 0, vol = 0;
      if (d) for (const id in d.log || {}) { const l = d.log[id]; sets += (l.sets || []).filter((x) => x.done).length; vol += A.logVol(l); }
      const cardio = ((d && d.cardio) || []).filter((c) => +c.min > 0 || +c.cal > 0);
      const any = sets > 0 || cardio.length > 0 || (d && d.protein > 0);
      const kind = st.rested ? 'rest' : st.full ? 'perfect' : k === today ? 'today' : exc.has(k) ? 'excused' : forgiven.has(k) ? 'forgiven' : any || st.count ? 'partial' : 'missed';
      const dur = d && d.liftStart && d.liftEnd && d.liftEnd > d.liftStart ? Math.round((d.liftEnd - d.liftStart) / 60000) : 0;
      days.push({ k, st, d, w, sets, vol, cardio, kind, dur, pun: st.l.pun || st.c.pun });
    }
    const counted = days.filter((x) => x.k < today || x.st.full);
    const o = { from, to: today, u, days, n: days.length, name: S.profile.name || '' };
    o.perfect = counted.filter((x) => x.st.full).length; o.counted = counted.length;
    const plannedDays = counted.filter((x) => !x.st.l.rest);
    o.workouts = days.filter((x) => x.st.l.done && !x.st.l.rest).length; o.planned = plannedDays.length;
    o.cardioDone = counted.filter((x) => x.st.c.done && !x.st.c.rest).length; o.cardioNeed = counted.filter((x) => !x.st.c.rest).length;
    o.protDone = counted.filter((x) => x.st.p.done && !x.st.p.rest).length; o.protNeed = counted.filter((x) => !x.st.p.rest).length;
    const hd = counted.filter((x) => x.st.p.hNeed && !x.st.p.rest);
    o.heartNeed = hd.length; o.heartDone = hd.filter((x) => x.st.p.heart).length;
    o.sets = days.reduce((a, x) => a + x.sets, 0); o.vol = days.reduce((a, x) => a + x.vol, 0);
    o.glasses = days.reduce((a, x) => a + ((x.d && x.d.protein) || 0), 0);
    let run = 0; o.bestRun = 0;
    for (const x of days) { if (x.st.full) { run++; o.bestRun = Math.max(o.bestRun, run); } else if (x.k < today) run = 0; }
    o.streaks = A.allStreaks();
    o.prs = A.allPRs().filter((p) => p[0] >= from && p[0] <= today);
    // strength
    o.lifts = Lifts.data(from === first ? '' : from, today).filter((x) => x.inP.length);
    // muscles (lifting)
    const weeks = days.length ? A.wk.count(days[0].k, days[days.length - 1].k) : 1; // 6 training days a week (calendar weeks before that)
    const ses = Heat._sessions();
    const v = Heat.volume(ses, from, today); for (const m in v) v[m] /= weeks;
    o.mus = v; o.weeks = weeks;
    o.groups = Heat.groupSets(ses, from, today).map((s, i) => ({ nm: Heat.WGOAL[i][0], v: s / weeks, need: Heat.WGOAL[i][2] }));
    const wk = {}; for (const x of days) { const m = A.wk.of(x.k); wk[m] = wk[m] || { sets: 0, min: 0, pts: 0 }; wk[m].sets += x.sets; }
    // cardio
    o.cList = Heat.cardioList().filter((x) => x.d >= from && x.d <= today);
    for (const x of o.cList) { const m = A.wk.of(x.d); if (wk[m]) { wk[m].min += x.min; wk[m].pts += Heat.pts(x); } }
    o.weeksList = Object.keys(wk).sort().map((m) => Object.assign({ m }, wk[m]));
    o.cMin = o.cList.reduce((a, x) => a + x.min, 0); o.cCal = o.cList.reduce((a, x) => a + x.cal, 0); o.cKm = o.cList.reduce((a, x) => a + x.km, 0);
    o.cPts = o.cList.reduce((a, x) => a + Heat.pts(x), 0);
    const byT = {}; for (const x of o.cList) { const t = (byT[x.type] = byT[x.type] || { n: 0, min: 0, cal: 0, km: 0, long: 0 }); t.n++; t.min += x.min; t.cal += x.cal; t.km += x.km; t.long = Math.max(t.long, x.min); }
    o.cTypes = Object.entries(byT).sort((a, b) => b[1].min - a[1].min);
    // workouts by name
    const byW = {}; for (const x of days) if (x.st.l.done && !x.st.l.rest && x.w) { const t = (byW[x.w.name] = byW[x.w.name] || { n: 0, sets: 0, vol: 0, dur: 0, dn: 0, col: x.w.color }); t.n++; t.sets += x.sets; t.vol += x.vol; if (x.dur) { t.dur += x.dur; t.dn++; } }
    o.wTypes = Object.entries(byW).sort((a, b) => b[1].n - a[1].n);
    // Fitbit
    o.hr = days.filter((x) => x.d && x.d.heart && x.d.heart.rest).map((x) => ({ k: x.k, rest: x.d.heart.rest, min: x.d.heart.min, max: x.d.heart.max }));
    o.fit = days.filter((x) => x.d && x.d.cardioHR && !x.d.cardioHR.pending && (x.d.cardioHR.avg || x.d.cardioHR.dur)).map((x) => Object.assign({ k: x.k }, x.d.cardioHR));
    return o;
  }

  // ---------- drawing ----------
  const font = (s, w) => `${w || 400} ${s}px ${FONT}`;
  function txt(c, s, x, y, o) {
    o = o || {}; s = String(s == null ? '' : s);
    c.font = font(o.s || 10, o.w); c.fillStyle = o.c || C.ink; c.textAlign = o.a || 'left'; c.textBaseline = 'alphabetic';
    if (o.max && c.measureText(s).width > o.max) { while (s.length > 1 && c.measureText(s + '…').width > o.max) s = s.slice(0, -1); s += '…'; }
    c.fillText(s, x, y); c.textAlign = 'left';
    return c.measureText(s).width;
  }
  function wrapLines(c, s, w, size, wt) {
    c.font = font(size, wt); const out = []; let line = '';
    for (const word of String(s).split(' ')) { const t = line ? line + ' ' + word : word; if (c.measureText(t).width > w && line) { out.push(line); line = word; } else line = t; }
    if (line) out.push(line); return out;
  }
  function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function Doc(meta) { this.meta = meta; this.jobs = []; this.n = 0; this.newPage(); }
  Doc.prototype.newPage = function () {
    if (this.c) this.finish();
    const cv = document.createElement('canvas'); cv.width = Math.round(PW * SC); cv.height = Math.round(PH * SC);
    const c = cv.getContext('2d'); c.scale(SC, SC); c.fillStyle = '#fff'; c.fillRect(0, 0, PW, PH);
    this.cv = cv; this.c = c; this.n++;
    txt(c, 'LIFTSTREAK', M, 26, { s: 8, w: 800, c: C.accent });
    txt(c, `${this.meta.name ? this.meta.name + ' · ' : ''}Progress report · ${this.meta.range}`, PW - M, 26, { s: 8, c: C.muted, a: 'right' });
    c.fillStyle = C.line; c.fillRect(M, 33, CW, 0.7);
    this.y = 54;
  };
  Doc.prototype.finish = function () {
    const c = this.c, cv = this.cv;
    c.fillStyle = C.line; c.fillRect(M, PH - 30, CW, 0.7);
    txt(c, `Made with LiftStreak · ${this.meta.made}`, M, PH - 18, { s: 7.5, c: C.faint });
    txt(c, `Page ${this.n}`, PW - M, PH - 18, { s: 7.5, c: C.faint, a: 'right' });
    this.jobs.push(new Promise((res) => cv.toBlob((b) => { res(b); cv.width = cv.height = 1; }, 'image/jpeg', 0.9)));
    this.c = null;
  };
  Doc.prototype.need = function (h) { if (this.y + h > PH - 42) this.newPage(); };
  Doc.prototype.done = function () { this.finish(); return Promise.all(this.jobs); };
  Doc.prototype.h2 = function (t, sub, ico) {
    this.need(70); const c = this.c;
    if (this.y > 60) this.y += 8;
    c.fillStyle = C.accent; rrect(c, M, this.y - 11, 3.5, 15, 1.5); c.fill();
    txt(c, (ico ? ico + '  ' : '') + t, M + 10, this.y + 1, { s: 14, w: 800 });
    const lines = sub ? wrapLines(c, sub, CW - 10, 8.5) : [];
    lines.forEach((ln, i) => txt(c, ln, M + 10, this.y + 15 + i * 11, { s: 8.5, c: C.muted }));
    this.y += 20 + lines.length * 11 + (lines.length ? 2 : 0);
  };
  Doc.prototype.h3 = function (t, right) {
    this.need(40); this.y += 6; txt(this.c, t, M, this.y + 2, { s: 10.5, w: 800 });
    if (right) txt(this.c, right, PW - M, this.y + 2, { s: 8.5, c: C.muted, a: 'right' });
    this.y += 13;
  };
  Doc.prototype.para = function (s, o) {
    o = o || {}; const lines = wrapLines(this.c, s, o.w || CW, o.s || 9.5, o.wt);
    for (const ln of lines) { this.need(14); txt(this.c, ln, o.x || M, this.y + 2, { s: o.s || 9.5, c: o.c || C.ink, w: o.wt }); this.y += (o.s || 9.5) * 1.45; }
    this.y += 4;
  };
  // tiles: [{l, v, s, c}] in rows of n
  Doc.prototype.tiles = function (items, n) {
    const g = 8, w = (CW - g * (n - 1)) / n, h = 52;
    for (let i = 0; i < items.length; i += n) {
      this.need(h + 8); const c = this.c;
      items.slice(i, i + n).forEach((t, j) => {
        const x = M + j * (w + g);
        c.fillStyle = C.soft; rrect(c, x, this.y, w, h, 8); c.fill();
        txt(c, t.l, x + 10, this.y + 15, { s: 7.8, w: 700, c: C.muted, max: w - 16 });
        txt(c, t.v, x + 10, this.y + 34, { s: 16, w: 800, c: t.c || C.ink, max: w - 16 });
        if (t.s) txt(c, t.s, x + 10, this.y + 46, { s: 7.5, c: t.sc || C.muted, max: w - 16 });
      });
      this.y += h + g;
    }
  };
  // table: cols [{t, w, a}], rows of cells (string or {t, c, w, spark, col, dot})
  Doc.prototype.table = function (cols, rows, o) {
    o = o || {}; const rh = o.rh || 17, xs = []; let x = M; for (const col of cols) { xs.push(x); x += col.w; }
    const head = () => {
      const c = this.c; c.fillStyle = C.soft; rrect(c, M, this.y, CW, 16, 4); c.fill();
      cols.forEach((col, i) => txt(c, col.t, col.a === 'right' ? xs[i] + col.w - 6 : xs[i] + 6, this.y + 11, { s: 7.5, w: 800, c: C.muted, a: col.a === 'right' ? 'right' : 'left' }));
      this.y += 18;
    };
    this.need(rh * Math.min(3, rows.length) + 20); head();
    rows.forEach((r) => {
      if (this.y + rh > PH - 42) { this.newPage(); head(); }
      const c = this.c, mid = this.y + rh / 2;
      r.forEach((cell, i) => {
        const col = cols[i], cl = typeof cell === 'object' && cell ? cell : { t: cell };
        if (cl.spark) { spark(c, xs[i] + 4, this.y + 2, col.w - 8, rh - 4, cl.spark, cl.col || C.blue); return; }
        let tx = col.a === 'right' ? xs[i] + col.w - 6 : xs[i] + 6;
        if (cl.dot) { c.fillStyle = cl.dot; c.beginPath(); c.arc(tx + 3, mid - 0.5, 3, 0, 7); c.fill(); tx += 10; }
        txt(c, cl.t, tx, mid + 3.2, { s: cl.s || o.fs || 8.6, w: cl.w || (i === 0 ? 700 : 400), c: cl.c || C.ink, a: col.a === 'right' ? 'right' : 'left', max: col.w - 10 - (cl.dot ? 10 : 0) });
      });
      c.fillStyle = C.line; c.fillRect(M, this.y + rh, CW, 0.5);
      this.y += rh;
    });
    this.y += 10;
  };
  function spark(c, x, y, w, h, vals, col) {
    if (!vals.length) return;
    if (vals.length < 2) { c.fillStyle = col; c.beginPath(); c.arc(x + w - 3, y + h / 2, 2.2, 0, 7); c.fill(); return; }
    const hi = Math.max(...vals), sp = Math.max(hi - Math.min(...vals), hi * 0.12, 1), lo = (hi + Math.min(...vals)) / 2 - sp / 2;
    const P = vals.map((v, i) => [x + 2 + ((w - 4) * i) / (vals.length - 1), y + h - 2 - ((h - 4) * (v - lo)) / sp]);
    c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.strokeStyle = col; c.lineWidth = 1.3; c.lineJoin = 'round'; c.stroke();
    const lp = P[P.length - 1]; c.fillStyle = col; c.beginPath(); c.arc(lp[0], lp[1], 1.8, 0, 7); c.fill();
  }
  // line chart with dated points [{k, v, pr}]
  function lineChart(c, x, y, w, h, pts, col, fmt) {
    c.fillStyle = '#fff'; c.fillRect(x, y, w, h);
    const vs = pts.map((p) => p.v), lo0 = Math.min(...vs), hi0 = Math.max(...vs), mid = (lo0 + hi0) / 2;
    const half = Math.max((hi0 - lo0) * 0.575, hi0 * 0.06, 0.5); // a floor so tiny wobbles don't look like big swings
    const lo = Math.max(0, mid - half), hi = mid + half, pb = 12, pl = 4, pr = 30, ph = h - pb - 4;
    const X = (i) => x + pl + ((w - pl - pr) * i) / Math.max(1, pts.length - 1), Y = (v) => y + 4 + ph - (ph * (v - lo)) / (hi - lo || 1);
    c.strokeStyle = C.line; c.lineWidth = 0.6; c.setLineDash([2, 2]);
    const gl = Y(lo0) - Y(hi0) > 18 ? [lo0, (lo0 + hi0) / 2, hi0] : Y(lo0) - Y(hi0) > 8 ? [lo0, hi0] : [hi0];
    gl.forEach((v) => { c.beginPath(); c.moveTo(x + pl, Y(v)); c.lineTo(x + w - pr + 4, Y(v)); c.stroke(); txt(c, fmt(v), x + w - pr + 6, Y(v) + 2.5, { s: 6.5, c: C.faint }); });
    c.setLineDash([]);
    if (pts.length > 1) {
      c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(X(i), Y(p.v)) : c.moveTo(X(i), Y(p.v))));
      c.lineTo(X(pts.length - 1), y + 4 + ph); c.lineTo(X(0), y + 4 + ph); c.closePath(); c.fillStyle = col + '22'; c.fill();
      c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(X(i), Y(p.v)) : c.moveTo(X(i), Y(p.v))));
      c.strokeStyle = col; c.lineWidth = 1.6; c.lineJoin = 'round'; c.stroke();
    }
    pts.forEach((p, i) => { c.fillStyle = p.pr ? C.gold : col; c.beginPath(); c.arc(X(i), Y(p.v), p.pr ? 2.6 : 1.8, 0, 7); c.fill(); });
    txt(c, fd(pts[0].k), x + pl, y + h, { s: 6.5, c: C.faint });
    if (pts.length > 1) txt(c, fd(pts[pts.length - 1].k), x + w - pr, y + h, { s: 6.5, c: C.faint, a: 'right' });
  }
  function barChart(c, x, y, w, h, vals, labels, col, goal, goalLbl) {
    const hi = Math.max(goal || 0, ...vals, 1) * 1.1, pb = 12, ph = h - pb, n = vals.length, bw = Math.min(22, (w / n) * 0.62);
    const step = Math.max(1, Math.ceil(n / 12));
    vals.forEach((v, i) => {
      const cx = x + (w * (i + 0.5)) / n, bh = (ph * v) / hi;
      c.fillStyle = goal && v >= goal ? C.green : col; if (bh > 0) { rrect(c, cx - bw / 2, y + ph - bh, bw, bh, Math.min(3, bw / 2, bh)); c.fill(); }
      if (i % step === 0 || i === n - 1) txt(c, labels[i], cx, y + h, { s: 6.5, c: C.faint, a: 'center' });
    });
    if (goal) { const gy = y + ph - (ph * goal) / hi; c.strokeStyle = C.green; c.lineWidth = 0.8; c.setLineDash([3, 2]); c.beginPath(); c.moveTo(x, gy); c.lineTo(x + w, gy); c.stroke(); c.setLineDash([]); if (goalLbl) txt(c, goalLbl, x + w, gy - 3, { s: 6.5, c: C.green, a: 'right', w: 700 }); }
    c.fillStyle = C.line; c.fillRect(x, y + ph, w, 0.6);
  }
  function hbar(c, x, y, w, frac, col, band) {
    c.fillStyle = C.empty; rrect(c, x, y, w, 7, 3.5); c.fill();
    if (band) { c.fillStyle = C.green + '33'; c.fillRect(x + w * band[0], y, w * (band[1] - band[0]), 7); }
    if (frac > 0) { c.fillStyle = col; rrect(c, x, y, Math.max(7, w * Math.min(1, frac)), 7, 3.5); c.fill(); }
  }
  const KIND = { perfect: [C.green, 'Perfect day'], rest: [C.rest, 'Rest day'], partial: [C.amber, 'Partly done'], missed: [C.red, 'Missed'], excused: [C.purple, 'Excused / forgiven'], forgiven: [C.purple, 'Excused / forgiven'], today: ['#ffffff', 'Today (in progress)'] };
  function calendar(doc, o) {
    const byK = {}; o.days.forEach((x) => { byK[x.k] = x; });
    let start = monK(o.from); const end = o.to;
    let weeks = []; for (let m = start; m <= end; m = shift(m, 7)) weeks.push(m);
    let cut = false; if (weeks.length > 53) { weeks = weeks.slice(-53); start = weeks[0]; cut = true; }
    if (weeks.length <= 6) return calGrid(doc, o, byK, weeks);
    const big = false, lab = 22, cell = Math.min(big ? 30 : 13.5, (CW - lab) / weeks.length - 2), gap = big ? 4 : 2;
    const h = 7 * (cell + gap) + 14;
    doc.need(h + 30); const c = doc.c, y0 = doc.y + 12;
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((l, r) => txt(c, l, M, y0 + r * (cell + gap) + cell / 2 + 3, { s: 7, c: C.faint, w: 700 }));
    let lastM = -1;
    weeks.forEach((m, i) => {
      const x = M + lab + i * (cell + gap), mo = dOf(m).getMonth();
      if (mo !== lastM) { txt(c, MON[dOf(shift(m, 6) > end ? m : shift(m, 3)).getMonth()], x, y0 - 4, { s: 7, c: C.muted, w: 700 }); lastM = mo; }
      for (let r = 0; r < 7; r++) {
        const k = shift(m, r), y = y0 + r * (cell + gap), d = byK[k];
        const col = d ? KIND[d.kind][0] : C.empty;
        c.fillStyle = col; rrect(c, x, y, cell, cell, Math.min(4, cell / 3)); c.fill();
        if (d && d.kind === 'today') { c.strokeStyle = C.ink; c.lineWidth = 1; rrect(c, x + 0.5, y + 0.5, cell - 1, cell - 1, 3); c.stroke(); }
        if (big && (d || (k >= o.from && k <= end))) txt(c, dOf(k).getDate(), x + cell / 2, y + cell / 2 + 3.5, { s: 8.5, w: 700, c: d && d.kind !== 'today' && d.kind !== 'rest' ? '#fff' : C.ink, a: 'center' });
        if (d && d.pun && big) txt(c, '⚔', x + cell - 6, y + 9, { s: 6, c: '#fff', a: 'center' });
      }
    });
    doc.y = y0 + 7 * (cell + gap) + 4;
    // legend
    let lx = M; const used = new Set(o.days.map((x) => KIND[x.kind][1]));
    for (const [col, l] of Object.values(KIND).filter((v, i, a) => a.findIndex((z) => z[1] === v[1]) === i)) {
      if (!used.has(l)) continue;
      c.fillStyle = col; rrect(c, lx, doc.y + 2, 8, 8, 2); c.fill(); if (col === '#ffffff') { c.strokeStyle = C.ink; c.lineWidth = 0.8; rrect(c, lx, doc.y + 2, 8, 8, 2); c.stroke(); }
      lx += 12 + txt(c, l, lx + 12, doc.y + 9, { s: 7.5, c: C.muted }) + 12;
    }
    doc.y += 20;
    if (cut) { txt(c, 'Showing the last 12 months.', M, doc.y, { s: 7.5, c: C.faint }); doc.y += 12; }
  }
  function legend(doc, o) {
    const c = doc.c; let lx = M; const used = new Set(o.days.map((x) => KIND[x.kind][1]));
    for (const [col, l] of Object.values(KIND).filter((v, i, a) => a.findIndex((z) => z[1] === v[1]) === i)) {
      if (!used.has(l)) continue;
      c.fillStyle = col; rrect(c, lx, doc.y + 2, 8, 8, 2); c.fill(); if (col === '#ffffff') { c.strokeStyle = C.ink; c.lineWidth = 0.8; rrect(c, lx, doc.y + 2, 8, 8, 2); c.stroke(); }
      lx += 12 + txt(c, l, lx + 12, doc.y + 9, { s: 7.5, c: C.muted }) + 12;
    }
    doc.y += 20;
  }
  // up to 6 weeks: one row per week, Monday to Sunday across, with the date in each day
  function calGrid(doc, o, byK, weeks) {
    const lab = 44, gap = 4, cw = (CW - lab - gap * 6) / 7, ch = Math.min(30, cw * 0.55);
    doc.need(14 + weeks.length * (ch + gap) + 30); const c = doc.c, y0 = doc.y + 12;
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((l, i) => txt(c, l, M + lab + i * (cw + gap) + cw / 2, y0 - 3, { s: 7.5, c: C.muted, w: 700, a: 'center' }));
    weeks.forEach((m, r) => {
      const y = y0 + 3 + r * (ch + gap);
      txt(c, fd(m), M, y + ch / 2 + 3, { s: 7.5, c: C.faint, w: 700 });
      for (let i = 0; i < 7; i++) {
        const k = shift(m, i), x = M + lab + i * (cw + gap), d = byK[k];
        c.fillStyle = d ? KIND[d.kind][0] : C.empty; rrect(c, x, y, cw, ch, 6); c.fill();
        if (d && d.kind === 'today') { c.strokeStyle = C.ink; c.lineWidth = 1; rrect(c, x + 0.5, y + 0.5, cw - 1, ch - 1, 6); c.stroke(); }
        const dark = d && d.kind !== 'today' && d.kind !== 'rest';
        txt(c, dOf(k).getDate(), x + 8, y + ch / 2 + 3.5, { s: 9, w: 800, c: dark ? '#fff' : d ? C.ink : C.faint });
        if (d) txt(c, `${KIND[d.kind][1].split(' ')[0]}${d.pun ? ' ⚔' : ''}`, x + cw - 6, y + ch / 2 + 3, { s: 7, w: 700, c: dark ? '#ffffffcc' : C.muted, a: 'right' });
      }
    });
    doc.y = y0 + 3 + weeks.length * (ch + gap) + 4;
    legend(doc, o);
  }
  function svgImage(svg) {
    return new Promise((res) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  }

  // ---------- the report ----------
  async function build(per, withLog) {
    const A = L(), o = collect(per), u = o.u, today = o.to;
    const meta = { name: o.name, range: `${fd(o.from, o.from.slice(0, 4) !== today.slice(0, 4))} – ${fd(today, true)}`, made: fd(today, true) };
    const doc = new Doc(meta); let c = doc.c;
    // ----- overview -----
    txt(c, `${o.name ? o.name + "'s" : 'My'} training report`, M, doc.y + 14, { s: 24, w: 900 });
    txt(c, `${PER[per][1]}: ${meta.range} · ${o.n} day${o.n === 1 ? '' : 's'}`, M, doc.y + 32, { s: 10, c: C.muted });
    doc.y += 50;
    const s = o.streaks, ps = pct(o.perfect, o.counted);
    doc.tiles([
      { l: 'PERFECT DAYS', v: `${o.perfect}/${o.counted}`, s: `${ps}% of days all goals closed`, c: ps >= 80 ? C.green : ps >= 50 ? C.amber : C.red },
      { l: 'WORKOUTS', v: `${o.workouts}/${o.planned}`, s: `${pct(o.workouts, o.planned)}% of planned workouts` },
      { l: 'CURRENT STREAK', v: `${s.perfect.cur} day${s.perfect.cur === 1 ? '' : 's'}`, s: `best ever ${s.perfect.best} · best here ${o.bestRun}` },
      { l: 'PRs', v: o.prs.length, s: 'new personal records', c: o.prs.length ? C.gold : C.ink },
      { l: `WEIGHT LIFTED (${u.toUpperCase()})`, v: nf(o.vol), s: `${nf(o.sets)} sets ticked` },
      { l: 'CARDIO', v: `${nf(o.cMin)} min`, s: `${o.cList.length} sessions · ${nf(o.cCal)} kcal` },
      { l: 'HEART POINTS / WEEK', v: nf(o.cPts / o.weeks), s: `goal ${Heat.C_GOAL} (WHO)`, c: o.cPts / o.weeks >= Heat.C_GOAL ? C.green : C.ink },
      { l: 'PROTEIN', v: `${o.protDone}/${o.protNeed}`, s: `days hit · ${o.glasses} glasses` }
    ], 4);
    // goal completion
    doc.h3('Daily goals hit', 'rest days excluded');
    const goals = [['🏋️ Lifting', o.workouts, o.planned], ['🏃 Cardio', o.cardioDone, o.cardioNeed], ['🥤 Protein', o.protDone, o.protNeed]];
    if (o.heartNeed) goals.push(['❤️ Heart-rate screenshot', o.heartDone, o.heartNeed]);
    for (const [l, a, b] of goals) {
      doc.need(16); c = doc.c; const f = b ? a / b : 0;
      txt(c, l, M, doc.y + 7, { s: 9, w: 700 }); hbar(c, M + 130, doc.y, CW - 200, f, f >= 0.8 ? C.green : f >= 0.5 ? C.amber : C.red);
      txt(c, `${a}/${b} · ${pct(a, b)}%`, PW - M, doc.y + 7, { s: 9, w: 700, a: 'right' }); doc.y += 16;
    }
    doc.y += 6;
    doc.h3('Consistency calendar', 'every day in the period');
    calendar(doc, o);
    // streak strip
    doc.need(40); c = doc.c;
    const sk = [['🔥 Perfect days', s.perfect], ['🏋️ Workouts', s.lift], ['🏃 Cardio', s.cardio], ['🥤 Protein', s.protein]];
    const sw = (CW - 18) / 4;
    sk.forEach(([l, x], i) => { const xx = M + i * (sw + 6); c.fillStyle = C.soft; rrect(c, xx, doc.y, sw, 30, 7); c.fill(); txt(c, l, xx + 8, doc.y + 12, { s: 7.5, w: 700, c: C.muted }); txt(c, `${x.cur} now · best ${x.best}`, xx + 8, doc.y + 24, { s: 9, w: 800 }); });
    doc.y += 40;
    // highlights
    const hl = [];
    const best = o.lifts.filter((x) => x.chg > 0 && !x.bw && x.pct != null).sort((a, b) => b.pct - a.pct)[0];
    if (best) hl.push(`Biggest strength gain: ${best.name}, estimated max up ${n1(best.chg)} ${u} (+${Math.round(best.pct)}%).`);
    const up = o.lifts.filter((x) => x.chg != null), stronger = up.filter((x) => x.chg > 0.05).length;
    if (up.length) hl.push(`Got stronger in ${stronger} of ${up.length} lifts compared with the start of the period.`);
    if (o.bestRun > 1) hl.push(`Longest run of perfect days in this period: ${o.bestRun}.`);
    const g = o.groups.slice().sort((a, b) => b.v - a.v);
    if (g[0] && g[0].v > 0) hl.push(`Most trained: ${g[0].nm.toLowerCase()} (${n1(g[0].v)} sets a week). Least: ${g[g.length - 1].nm.toLowerCase()} (${n1(g[g.length - 1].v)}).`);
    const lc = o.cList.slice().sort((a, b) => b.min - a.min)[0];
    if (lc) hl.push(`Longest cardio: ${lc.type.toLowerCase()} for ${Math.round(lc.min)} min on ${fd(lc.d)}.`);
    const miss = o.days.filter((x) => x.kind === 'missed').length;
    if (miss) hl.push(`${miss} missed day${miss === 1 ? '' : 's'} with nothing logged.`);
    if (hl.length) { doc.h3('Highlights'); for (const h of hl) doc.para('•  ' + h, { s: 9.2 }); }

    // ----- strength -----
    doc.newPage();
    doc.h2('Strength progress', 'Est. max = the weight you could lift once, worked out from your best set (weight × (1 + reps ÷ 30)). Bodyweight moves use reps.', '💪');
    if (!o.lifts.length) doc.para('No lifting logged in this period.', { c: C.muted });
    else {
      const charts = o.lifts.filter((x) => (x.base !== x.last)).sort((a, b) => b.inP.length - a.inP.length).slice(0, 6);
      if (charts.length) {
        doc.h3('Main lifts over time', '🟡 = personal best that session');
        const cw = (CW - 10) / 2, ch = 92;
        for (let i = 0; i < charts.length; i += 2) {
          doc.need(ch + 12); c = doc.c;
          charts.slice(i, i + 2).forEach((x, j) => {
            const xx = M + j * (cw + 10), y = doc.y;
            c.strokeStyle = C.line; c.lineWidth = 0.7; rrect(c, xx, y, cw, ch, 8); c.stroke();
            c.fillStyle = x.col; c.beginPath(); c.arc(xx + 11, y + 13, 3, 0, 7); c.fill();
            txt(c, x.name, xx + 19, y + 16, { s: 9.5, w: 800, max: cw - 110 });
            const ch2 = x.chg || 0, ct = x.bw ? `${ch2 >= 0 ? '+' : ''}${Math.round(ch2)} reps` : `${ch2 >= 0 ? '+' : ''}${n1(ch2)} ${u}${x.pct != null ? ` (${x.pct >= 0 ? '+' : ''}${Math.round(x.pct)}%)` : ''}`;
            txt(c, ct, xx + cw - 10, y + 16, { s: 9, w: 800, c: ch2 > 0.05 ? C.green : ch2 < -0.05 ? C.red : C.muted, a: 'right' });
            const pts = [x.base].concat(x.inP.filter((z) => z !== x.base)).map((z) => ({ k: z.d, v: z.v, pr: z.pr }));
            lineChart(c, xx + 8, y + 24, cw - 16, ch - 30, pts.slice(-30), x.col, (v) => (x.bw ? `${Math.round(v)}` : `${n1(v)}`));
          });
          doc.y += ch + 10;
        }
      }
      doc.h3('Every lift', `${o.lifts.length} exercise${o.lifts.length === 1 ? '' : 's'} trained`);
      const rows = o.lifts.slice().sort((a, b) => Lifts.GORDER.indexOf(a.grp) - Lifts.GORDER.indexOf(b.grp) || b.inP.length - a.inP.length).map((x) => {
        const vf = (v) => (x.bw ? `${Math.round(v)} reps` : `${n1(v)} ${u}`), ch2 = x.chg;
        const bs = x.bestEver, bsT = x.bw ? `${bs.best} reps` : `${n1(bs.t.w)} × ${bs.t.r}`;
        return [{ t: x.name, dot: x.col }, x.grp, String(x.inP.length), vf(x.base.v), { t: vf(x.last.v), w: 700 },
          ch2 == null ? { t: 'new', c: C.muted } : { t: `${ch2 > 0.05 ? '▲' : ch2 < -0.05 ? '▼' : '='} ${x.bw ? Math.abs(Math.round(ch2)) : n1(Math.abs(ch2))}${x.pct != null && !x.bw ? ` · ${Math.abs(Math.round(x.pct))}%` : ''}`, c: ch2 > 0.05 ? C.green : ch2 < -0.05 ? C.red : C.muted, w: 700 },
          `${bsT} (${fd(bs.d)})`, { spark: x.all.filter((z) => z.d >= x.base.d).slice(-16).map((z) => z.v), col: x.col }];
      });
      doc.table([{ t: 'EXERCISE', w: 130 }, { t: 'GROUP', w: 50 }, { t: 'SESS.', w: 30, a: 'right' }, { t: 'START', w: 54, a: 'right' }, { t: 'NOW', w: 56, a: 'right' },
        { t: 'CHANGE', w: 80, a: 'right' }, { t: 'BEST SET EVER', w: 84 }, { t: 'TREND', w: CW - 484 }], rows, { fs: 8.2 });
      if (o.prs.length) {
        doc.h3(`🏆 Personal records (${o.prs.length})`);
        doc.table([{ t: 'DATE', w: 80 }, { t: 'EXERCISE', w: 260 }, { t: 'NEW BEST SET', w: CW - 340 }],
          o.prs.slice().reverse().map(([k, n, w, r]) => [`${WD[dOf(k).getDay()]} ${fd(k)}`, { t: n, w: 700 }, { t: `${w} ${u} × ${r}`, c: C.ink, w: 700 }]));
      }
    }

    // ----- muscles & workouts -----
    doc.h2('Muscles trained', `Average hard sets per week over ${o.weeks < 2 ? 'this week' : `${Math.round(o.weeks)} weeks`} (main muscle = 1 set, helper = ½). Lifting only.`, '🔥');
    const pal = { base: '#e9e9f0', sil: '#dcdce6', line: '#ffffff', text: '#8a8aa0' };
    const img = await svgImage(Heat.bodySvg((m) => Heat.heatCol(o.mus[m], m), pal));
    const iw = 220, ih = iw * 432 / 420;
    doc.need(ih + 10); c = doc.c;
    const y0 = doc.y;
    if (img) c.drawImage(img, M, y0, iw, ih);
    // heat legend
    Heat.HEAT.forEach((col, i) => { c.fillStyle = col; c.fillRect(M + 40 + i * 28, y0 + ih + 4, 28, 6); });
    txt(c, 'light', M + 40, y0 + ih + 19, { s: 7, c: C.faint }); txt(c, 'a lot', M + 40 + 140, y0 + ih + 19, { s: 7, c: C.faint, a: 'right' });
    // groups vs goal
    let gy = y0 + 6; const gx = M + iw + 20, gw = CW - iw - 20;
    txt(c, 'Sets per week by group', gx, gy, { s: 10, w: 800 }); txt(c, 'goal', PW - M, gy, { s: 7.5, c: C.muted, a: 'right' }); gy += 14;
    for (const gr of o.groups) {
      const f = gr.v / (gr.need * 2);
      txt(c, gr.nm, gx, gy + 7, { s: 8.8, w: 700 }); hbar(c, gx + 62, gy, gw - 130, f, gr.v >= gr.need ? C.green : gr.v >= gr.need / 2 ? C.amber : C.red, [0.5, 1]);
      txt(c, `${n1(gr.v)}`, PW - M - 34, gy + 7, { s: 8.8, w: 800, a: 'right' }); txt(c, `${gr.need}+`, PW - M, gy + 7, { s: 8, c: C.muted, a: 'right' });
      gy += 17;
    }
    gy += 6;
    // muscle list (2 columns)
    txt(c, 'Each muscle', gx, gy, { s: 10, w: 800 }); gy += 8;
    const ST = { ok: [C.green, 'on target'], low: [C.amber, 'needs more'], high: [C.blue, 'a lot'], none: [C.faint, 'not trained'] };
    const mus = Heat.ALL.filter((m) => Heat.TGT[m][0] > 0);
    const half = Math.ceil(mus.length / 2), mw = (gw - 8) / 2;
    mus.forEach((m, i) => {
      const xx = gx + (i < half ? 0 : mw + 8), yy = gy + (i % half) * 12.4 + 9, [k] = Heat.status(o.mus[m], m), stc = ST[k];
      c.fillStyle = stc[0]; c.beginPath(); c.arc(xx + 3, yy - 3, 2.6, 0, 7); c.fill();
      txt(c, Muscles.name(m), xx + 9, yy, { s: 7.8, max: mw - 36 }); txt(c, n1(o.mus[m]), xx + mw, yy, { s: 7.8, w: 700, a: 'right' });
    });
    gy += half * 12.4 + 14;
    let lx = gx; for (const [col, l] of Object.values(ST)) { c.fillStyle = col; c.beginPath(); c.arc(lx + 3, gy - 3, 2.6, 0, 7); c.fill(); lx += 9 + txt(c, l, lx + 9, gy, { s: 7, c: C.muted }) + 9; }
    doc.y = Math.max(y0 + ih + 28, gy + 10);
    if (o.weeksList.length > 1) {
      doc.h3('Sets per week');
      doc.need(90); c = doc.c;
      barChart(c, M, doc.y, CW, 80, o.weeksList.map((w) => w.sets), o.weeksList.map((w) => fd(w.m)), C.blue);
      doc.y += 92;
    }
    if (o.wTypes.length) {
      doc.h3('Workouts done');
      doc.table([{ t: 'WORKOUT', w: 190 }, { t: 'TIMES', w: 60, a: 'right' }, { t: 'AVG SETS', w: 70, a: 'right' }, { t: `AVG VOLUME (${u.toUpperCase()})`, w: 110, a: 'right' }, { t: 'AVG TIME', w: CW - 430, a: 'right' }],
        o.wTypes.map(([n, t]) => [{ t: n, dot: t.col || C.blue }, String(t.n), n1(t.sets / t.n), nf(t.vol / t.n), t.dn ? `${Math.round(t.dur / t.dn)} min` : '–']));
    }

    // ----- cardio & heart -----
    doc.h2('Cardio and heart', 'Heart points: 1 per moderate minute, 2 per vigorous minute (Fitbit zone minutes when a screenshot was read). The WHO suggests 150 a week.', '❤️');
    if (!o.cList.length) doc.para('No cardio logged in this period.', { c: C.muted });
    else {
      doc.tiles([
        { l: 'SESSIONS', v: o.cList.length, s: `${n1(o.cList.length / o.weeks)} a week` },
        { l: 'MINUTES', v: nf(o.cMin), s: `${nf(o.cMin / o.weeks)} a week` },
        { l: 'CALORIES', v: nf(o.cCal), s: 'kcal burned' },
        { l: 'HEART POINTS', v: nf(o.cPts), s: `${nf(o.cPts / o.weeks)} a week · goal 150` }
      ], 4);
      if (o.weeksList.length > 1) {
        doc.h3('Heart points per week', 'green = WHO goal met');
        doc.need(90); c = doc.c;
        barChart(c, M, doc.y, CW, 80, o.weeksList.map((w) => Math.round(w.pts)), o.weeksList.map((w) => fd(w.m)), C.accent, Heat.C_GOAL, '150');
        doc.y += 92;
      }
      doc.h3('By activity');
      doc.table([{ t: 'ACTIVITY', w: 160 }, { t: 'SESSIONS', w: 70, a: 'right' }, { t: 'MINUTES', w: 70, a: 'right' }, { t: 'KCAL', w: 70, a: 'right' }, { t: 'DISTANCE', w: 80, a: 'right' }, { t: 'LONGEST', w: CW - 450, a: 'right' }],
        o.cTypes.map(([t, x]) => [t, String(x.n), nf(x.min), nf(x.cal), x.km ? A.fmtDist(x.km) : '–', `${Math.round(x.long)} min`]));
    }
    if (o.hr.length || o.fit.length) {
      doc.h3('⌚ From your Fitbit screenshots');
      const rest = o.hr.map((x) => x.rest);
      const azm = o.fit.reduce((a, x) => a + (x.azm || 0), 0), load = o.fit.reduce((a, x) => a + (x.load || 0), 0);
      const avgs = o.fit.filter((x) => x.avg).map((x) => x.avg);
      doc.tiles([
        { l: 'RESTING HEART RATE', v: rest.length ? `${Math.round(rest.reduce((a, b) => a + b, 0) / rest.length)} bpm` : '–', s: rest.length > 1 ? `${rest[0]} → ${rest[rest.length - 1]} bpm over the period` : rest.length ? `${fd(o.hr[0].k)}` : 'no whole-day screenshots' },
        { l: 'WORKOUT HEART RATE', v: avgs.length ? `${Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length)} bpm` : '–', s: avgs.length ? `average · max ${Math.max(...o.fit.map((x) => x.max || 0))} bpm` : '' },
        { l: 'ZONE MINUTES', v: nf(azm), s: `${o.fit.length} Fitbit workout${o.fit.length === 1 ? '' : 's'}` },
        { l: 'CARDIO LOAD', v: nf(load), s: 'total' }
      ], 4);
      if (o.hr.length > 1) {
        doc.h3('Resting heart rate', 'lower is generally fitter');
        doc.need(84); c = doc.c;
        lineChart(c, M, doc.y, CW, 74, o.hr.map((x) => ({ k: x.k, v: x.rest })), C.red, (v) => `${Math.round(v)}`);
        doc.y += 84;
      }
      if (o.fit.length) {
        doc.table([{ t: 'DATE', w: 64 }, { t: 'ACTIVITY', w: 120 }, { t: 'MIN', w: 40, a: 'right' }, { t: 'KCAL', w: 44, a: 'right' }, { t: 'AVG / MAX BPM', w: 80, a: 'right' }, { t: 'ZONE MIN', w: 56, a: 'right' }, { t: 'LOAD', w: 44, a: 'right' }, { t: 'DIST · STEPS', w: CW - 448, a: 'right' }],
          o.fit.slice().reverse().map((x) => [fd(x.k), x.activity || 'Workout', x.dur ? String(Math.round(x.dur)) : '–', x.cal ? nf(x.cal) : '–', x.avg ? `${x.avg} / ${x.max || '–'}` : '–', x.azm != null ? String(x.azm) : '–', x.load != null ? String(x.load) : '–', [x.km ? A.fmtDist(x.km) : '', x.steps ? nf(x.steps) : ''].filter(Boolean).join(' · ') || '–']));
      }
    }

    // ----- day by day -----
    if (withLog) {
      doc.h2('Day by day', 'Newest first. ⚔ = punishment day (a missed day made up with extra work).', '📅');
      const ST2 = { perfect: 'Perfect', rest: 'Rest day', partial: 'Partly done', missed: 'Missed', excused: 'Excused', forgiven: 'Forgiven', today: 'In progress' };
      doc.table([{ t: 'DATE', w: 70 }, { t: 'DAY', w: 72 }, { t: 'WORKOUT', w: 165 }, { t: 'CARDIO', w: 150 }, { t: 'PROTEIN', w: CW - 457 }],
        o.days.slice().reverse().map((x) => {
          const st2 = x.st, wo = st2.l.rest ? '–' : x.w ? `${x.w.name}${x.sets ? ` · ${x.sets} sets` : ''}${x.vol ? ` · ${nf(x.vol)} ${u}` : ''}${st2.l.done ? '' : x.sets ? ' (unfinished)' : ''}` : '–';
          const ca = x.cardio.length ? x.cardio.map((cc) => `${cc.type} ${Math.round(+cc.min || 0)}m`).join(', ') + ` · ${nf(st2.c.cal)} kcal` : '–';
          const pr = st2.p.rest ? '–' : `${st2.p.n}/${st2.p.g}${st2.p.done ? ' ✓' : ''}${st2.p.hNeed ? (st2.p.heart ? ' · ❤️' : ' · no HR') : ''}`;
          return [`${WD[dOf(x.k).getDay()]} ${fd(x.k)}`, { t: `${ST2[x.kind]}${x.pun ? ' ⚔' : ''}`, c: x.kind === 'today' ? C.ink : KIND[x.kind][0] === C.rest ? '#3f9b73' : KIND[x.kind][0], w: 700 }, wo, ca, pr];
        }), { rh: 15.5 });
    }
    const blobs = await doc.done();
    return { blobs, o, pdf: await toPdf(blobs) };
  }

  // ---------- PDF from page JPEGs ----------
  async function toPdf(blobs) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const imgs = await Promise.all(blobs.map((b) => b.arrayBuffer().then((a) => new Uint8Array(a))));
    const n = imgs.length, W = Math.round(PW * SC), H = Math.round(PH * SC), tot = 4 + n * 3; // objects 1..3 + 3 per page, plus the free entry 0
    const obj = (id, f) => { offs[id] = len; push(`${id} 0 obj\n`); f(); push('\nendobj\n'); };
    push('%PDF-1.4\n%âãÏÓ\n');
    obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => push(`<< /Type /Pages /Kids [${imgs.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] /Count ${n} >>`));
    obj(3, () => push(`<< /Title (LiftStreak progress report) /Producer (LiftStreak) >>`));
    imgs.forEach((b, i) => {
      const p = 4 + i * 3, cs = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
      obj(p, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>`));
      obj(p + 1, () => push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
      obj(p + 2, () => { push(`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.length} >>\nstream\n`); push(b); push('\nendstream'); });
    });
    const xo = len;
    push(`xref\n0 ${tot}\n0000000000 65535 f \n`);
    for (let id = 1; id < tot; id++) push(`${String(offs[id]).padStart(10, '0')} 00000 n \n`);
    push(`trailer\n<< /Size ${tot} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xo}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  // ---------- modal ----------
  function modal() {
    const A = L(), esc = A.esc;
    const pages = rs.pages ? `<div class="rp-pages">${rs.pages.map((u) => `<img src="${u}" alt="">`).join('')}</div>
      <div class="muted tiny" style="text-align:center;margin-bottom:8px">${rs.pages.length} page${rs.pages.length === 1 ? '' : 's'} · ${(rs.file.size / 1048576).toFixed(1)} MB · swipe to preview</div>
      <button class="btn primary block" data-act="rp-share">↗ Send PDF</button>
      <button class="btn block" data-act="rp-make" style="margin-top:8px">↻ Make again</button>` : `<button class="btn primary block" data-act="rp-make">📄 Create PDF</button>`;
    A.showModal(`<h3 style="margin-top:0">📄 Progress report</h3>
      <div class="muted small" style="line-height:1.5">A clean PDF to send to your partner or coach: streaks and a consistency calendar, strength charts for every lift, muscles trained, cardio and heart rate${rs.log ? ', and a day-by-day log' : ''}. Photos aren't included. It's made on your phone; nothing is uploaded.</div>
      <div class="rp-opts">
        <div class="seg sm" style="margin:0">${Object.entries(PER).map(([k, p]) => `<button class="${rs.per === k ? 'on' : ''}" data-act="rp-per" data-v="${k}">${p[1].replace('Last ', '')}</button>`).join('')}</div>
        <div class="row"><div class="grow small"><b>Day-by-day log</b><div class="muted tiny">Every day with its workout, cardio and protein</div></div>
          <button class="check ${rs.log ? 'on' : ''}" data-act="rp-log">${A.CHECK_SVG}</button></div>
      </div>
      <div id="rp-out">${pages}</div>
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Close</button>`);
  }
  function reset() { if (rs.pages) rs.pages.forEach((u) => URL.revokeObjectURL(u)); rs.pages = null; rs.file = null; }
  async function make() {
    const A = L(), out = document.getElementById('rp-out');
    if (out) out.innerHTML = '<div class="muted small" style="text-align:center;padding:14px">⏳ Drawing your report…</div>';
    try {
      const r = await build(rs.per, rs.log);
      reset();
      rs.pages = r.blobs.map((b) => URL.createObjectURL(b));
      rs.file = new File([r.pdf], `LiftStreak-report-${r.o.from}-to-${r.o.to}.pdf`, { type: 'application/pdf' });
      modal();
    } catch (e) {
      console.error(e);
      if (out) out.innerHTML = `<div class="small" style="color:var(--danger);padding:10px 0">Couldn't make the PDF: ${A.esc(e.message || String(e))}</div><button class="btn primary block" data-act="rp-make">Try again</button>`;
    }
  }
  async function share() {
    const A = L(), f = rs.file; if (!f) return;
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title: 'LiftStreak progress report' }); } catch (e) { /* cancelled */ }
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    A.toast('💾', 'PDF saved');
  }
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-act]'); if (!t) return;
    const act = t.dataset.act;
    if (act === 'report-pdf') { reset(); modal(); }
    else if (act === 'rp-per') { rs.per = t.dataset.v; reset(); modal(); }
    else if (act === 'rp-log') { rs.log = !rs.log; reset(); modal(); }
    else if (act === 'rp-make') make();
    else if (act === 'rp-share') share();
  });

  window.Report = { open: () => { reset(); modal(); }, build, collect, toPdf, _rs: rs };
})();
