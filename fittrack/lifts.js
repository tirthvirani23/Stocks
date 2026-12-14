/* Body tab → 📈 Progress: every exercise you've logged, how much stronger you've got over a period,
   a mini chart per lift, and the full chart and sessions when you tap one. Also used by the PDF report. */
(function () {
  const L = () => window.LSAPI;
  const st = { per: 'm3', grp: 'All', sort: 'recent', sel: null };
  const PERS = { m1: [28, '4 weeks'], m3: [91, '3 months'], m6: [182, '6 months'], all: [0, 'All time'] };
  const GRP = { chestU: 'Chest', chestM: 'Chest', chestL: 'Chest', deltF: 'Shoulders', deltS: 'Shoulders', deltR: 'Shoulders',
    traps: 'Back', midback: 'Back', lats: 'Back', lowback: 'Back', biceps: 'Arms', brach: 'Arms', forearm: 'Arms', triceps: 'Arms',
    abs: 'Core', obliques: 'Core', hipflex: 'Core', glutes: 'Legs', gluteMed: 'Legs', quads: 'Legs', hams: 'Legs', adductors: 'Legs', calves: 'Legs' };
  const GORDER = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Other'];
  const GCOL = { Chest: '#ff6b3d', Back: '#4f8cff', Shoulders: '#ffbf47', Arms: '#c86bff', Legs: '#39d98a', Core: '#4fd1c5', Other: '#9a9ab0' };
  const e1rm = (w, r) => (w > 0 && r > 0 ? (r === 1 ? w : w * (1 + r / 30)) : 0); // Epley, same as the exercise Progress tab
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const shift = (k, n) => { const [y, m, d] = k.split('-').map(Number), x = new Date(y, m - 1, d, 12); x.setDate(x.getDate() + n); return keyOf(x); };
  const daysBetween = (a, b) => { const p = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); }; return Math.round((p(b) - p(a)) / 864e5); };
  const r1 = (x) => Math.round(x * 10) / 10;
  const fmtN = (x) => r1(x).toLocaleString();

  // every exercise with history. from: only judge progress from this day on ('' = all time)
  function data(from, to) {
    const A = L(), S = A.S, out = [];
    to = to || A.todayKey();
    for (const [key, h] of Object.entries(S.hist || {})) {
      const ss = (h || []).filter((x) => x.d <= to).map((x) => {
        const sets = (x.sets || []).map((s) => ({ w: A.num(s.w), r: A.num(s.r) })).filter((s) => s.r > 0 || s.w > 0);
        if (!sets.length) return null;
        let t = sets[0]; for (const s of sets) if (s.w > t.w || (s.w === t.w && s.r > t.r)) t = s;
        return { d: x.d, sets, n: sets.length, t, vol: sets.reduce((a, s) => a + s.w * s.r, 0) * A.loadMult(key), reps: sets.reduce((a, s) => a + s.r, 0),
          best: Math.max(...sets.map((s) => s.r)), e1: Math.max(...sets.map((s) => e1rm(s.w, s.r))) };
      }).filter(Boolean);
      if (!ss.length) continue;
      const bw = ss.every((x) => x.sets.every((s) => !(s.w > 0)));
      ss.forEach((x) => { x.v = bw ? x.best : x.e1; });
      let run = 0; ss.forEach((x, i) => { x.pr = i > 0 && x.v > run; run = Math.max(run, x.v); });
      const info = Heat._exInfo(key), mus = Muscles.of(info.name, info.anim);
      const grp = GRP[mus.p[0]] || 'Other';
      const inP = from ? ss.filter((x) => x.d >= from) : ss;
      const before = from ? ss.filter((x) => x.d < from).pop() : null;
      const base = before || inP[0], last = inP.length ? inP[inP.length - 1] : ss[ss.length - 1];
      const chg = inP.length && base !== last ? last.v - base.v : null;
      const vs = ss.map((x) => x.v);
      const plateau = ss.length >= 4 && Math.max(...vs.slice(-3)) <= Math.max(...vs.slice(0, -3)) && daysBetween(last.d, to) <= 42;
      out.push({ key, name: info.name, anim: info.anim, grp, col: GCOL[grp], bw, all: ss, inP, base, last, chg,
        pct: chg != null && base.v ? (chg / base.v) * 100 : null, prs: inP.filter((x) => x.pr).length,
        bestEver: bw ? ss.reduce((b, x) => (x.best > b.best ? x : b)) : ss.reduce((b, x) => (x.e1 > b.e1 ? x : b)), plateau });
    }
    return out;
  }
  const fromOf = (per) => { const A = L(), d = PERS[per][0]; if (!d) return ''; return shift(A.todayKey(), 1 - d); };
  const unitOf = (x) => (x.bw ? 'reps' : L().S.settings.unit);
  const valTxt = (x, v) => (x.bw ? `${Math.round(v)} reps` : `${fmtN(v)} ${L().S.settings.unit}`);
  function chgTxt(x) {
    if (x.chg == null) return { t: x.inP.length ? 'first time' : '', c: 'muted' };
    const up = x.chg > 0.05, dn = x.chg < -0.05;
    const amt = x.bw ? `${Math.abs(Math.round(x.chg))} rep${Math.abs(Math.round(x.chg)) === 1 ? '' : 's'}` : `${fmtN(Math.abs(x.chg))} ${L().S.settings.unit}`;
    return { t: up || dn ? `${up ? '▲' : '▼'} ${amt}${x.bw || !x.pct ? '' : ` · ${Math.abs(Math.round(x.pct))}%`}` : '= same', c: up ? 'up' : dn ? 'down' : 'muted' };
  }
  function ago(k) {
    const n = daysBetween(k, L().todayKey());
    return n <= 0 ? 'today' : n === 1 ? '1d ago' : n < 14 ? `${n}d ago` : n < 70 ? `${Math.round(n / 7)}w ago` : `${Math.round(n / 30)}mo ago`;
  }
  function spark(vals, col, W, H) {
    W = W || 64; H = H || 26;
    if (vals.length < 2) return `<svg class="lp-spark" viewBox="0 0 ${W} ${H}"><circle cx="${W - 4}" cy="${H / 2}" r="3" fill="${col}"/></svg>`;
    const hi = Math.max(...vals), sp = Math.max(hi - Math.min(...vals), hi * 0.12, 1), lo = (hi + Math.min(...vals)) / 2 - sp / 2; // floor: small wobbles stay small
    const pts = vals.map((v, i) => [3 + ((W - 6) * i) / (vals.length - 1), H - 4 - ((H - 8) * (v - lo)) / sp]);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const lp = pts[pts.length - 1];
    return `<svg class="lp-spark" viewBox="0 0 ${W} ${H}"><path d="${d} L${lp[0].toFixed(1)} ${H} L3 ${H} Z" fill="${col}22"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="2.6" fill="${col}"/></svg>`;
  }
  // the exercise as the workout knows it (rep range for targets), or a stand-in for older/removed ones
  function exFor(x) {
    const A = L();
    for (const w of Object.values(A.S.workouts || {})) {
      const e = (w.exercises || []).find((y) => A.exKey(y.name) === x.key);
      if (e) return e;
    }
    return { id: 'lp-' + x.key.replace(/\W+/g, '-'), name: x.name, repMin: 8, repMax: 12, type: 'compound', anim: x.anim };
  }

  function html() {
    const A = L(), esc = A.esc, from = fromOf(st.per);
    const all = data(from);
    if (!all.length) return `<div class="card empty-state"><div class="e">📈</div><div class="bold">No lifts logged yet</div>
      <div class="muted small" style="margin-top:6px">Tick your sets in a workout and every exercise shows up here with a chart of how much stronger you're getting.</div></div>`;
    const act = all.filter((x) => x.inP.length);
    const judged = act.filter((x) => x.chg != null), up = judged.filter((x) => x.chg > 0.05);
    const wt = judged.filter((x) => !x.bw && x.pct != null), avg = wt.length ? wt.reduce((a, x) => a + x.pct, 0) / wt.length : null;
    const prs = act.reduce((a, x) => a + x.prs, 0);
    const movers = judged.filter((x) => x.chg > 0.05).sort((a, b) => (b.pct || 0) - (a.pct || 0)).slice(0, 3);
    const plat = act.filter((x) => x.plateau);
    const summary = `<div class="card lp-sum">
      <div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="bold" style="font-size:17px">💪 Strength progress</div>
        <div class="muted tiny">${st.per === 'all' ? 'since your first session' : `last ${PERS[st.per][1]}, compared with where you started`}</div></div></div>
      <div class="seg sm" style="margin:10px 0 0">${Object.entries(PERS).map(([k, p]) => `<button class="${st.per === k ? 'on' : ''}" data-act="lp-per" data-v="${k}">${p[1]}</button>`).join('')}</div>
      <div class="lp-kpi"><div><b>${act.length}</b><span>lifts trained</span></div>
        <div><b class="${up.length ? 'up' : ''}">${up.length}<small>/${judged.length}</small></b><span>got stronger</span></div>
        <div><b class="${avg > 0 ? 'up' : avg < 0 ? 'down' : ''}">${avg == null ? '–' : `${avg > 0 ? '+' : ''}${Math.round(avg)}%`}</b><span>avg est. max</span></div>
        <div><b>${prs}</b><span>new bests</span></div></div>
      ${movers.length ? `<div class="lp-movers"><div class="muted tiny bold">🚀 BIGGEST GAINS</div>${movers.map((x) => `<button class="lp-mv" data-act="lp-sel" data-v="${esc(x.key)}"><i style="background:${x.col}"></i><span>${esc(x.name)}</span><b class="up">${chgTxt(x).t}</b></button>`).join('')}</div>` : ''}
      ${plat.length ? `<div class="lp-plat">⏸ <b>${plat.length} lift${plat.length === 1 ? '' : 's'} stuck</b> for 3 sessions: ${plat.slice(0, 3).map((x) => esc(x.name)).join(', ')}${plat.length > 3 ? '…' : ''}. Add 1 rep a set, a smaller weight jump, or swap for a variation.</div>` : ''}
    </div>`;
    const grps = GORDER.filter((g) => act.some((x) => x.grp === g));
    if (st.grp !== 'All' && !grps.includes(st.grp)) st.grp = 'All';
    let list = act.filter((x) => st.grp === 'All' || x.grp === st.grp);
    if (st.sort === 'gain') list.sort((a, b) => (b.pct != null ? b.pct : b.chg != null ? b.chg : -1e9) - (a.pct != null ? a.pct : a.chg != null ? a.chg : -1e9));
    else if (st.sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name));
    else list.sort((a, b) => (a.last.d < b.last.d ? 1 : a.last.d > b.last.d ? -1 : b.inP.length - a.inP.length));
    const idle = all.length - act.length;
    const rows = list.map((x) => {
      const c = chgTxt(x), on = st.sel === x.key;
      const vals = x.all.filter((y) => !from || y.d >= (x.base ? x.base.d : from)).slice(-14).map((y) => y.v);
      return `<button class="lp-row ${on ? 'on' : ''}" data-act="lp-sel" data-v="${esc(x.key)}">
        <span class="lp-dot" style="background:${x.col}"></span>
        <span class="lp-nm"><b>${esc(x.name)}</b><small>${x.grp} · ${x.inP.length}× · ${ago(x.last.d)}${x.plateau ? ' · ⏸' : ''}${x.prs ? ` · 🏆${x.prs > 1 ? x.prs : ''}` : ''}</small></span>
        ${spark(vals, x.col)}
        <span class="lp-v"><b>${valTxt(x, x.last.v)}</b><small class="${c.c}">${c.t}</small></span></button>
        ${on ? `<div class="lp-detail"><div class="row" style="justify-content:space-between;margin:2px 0 8px"><span class="bold">${esc(x.name)}</span>
          <button class="btn sm" data-act="lp-sel" data-v="${esc(x.key)}">✕</button></div>${A.progressHtml(exFor(x), x.col)}</div>` : ''}`;
    }).join('');
    return `${summary}
      <div class="lp-tools"><div class="chips">${['All'].concat(grps).map((g) => `<button class="chip ${st.grp === g ? 'on' : ''}" data-act="lp-grp" data-v="${g}">${g === 'All' ? 'All' : `<i class="lp-cdot" style="background:${GCOL[g]}"></i>${g}`}</button>`).join('')}</div>
        <div class="seg sm lp-sort">${[['recent', 'Recent'], ['gain', 'Most gain'], ['az', 'A–Z']].map(([v, l]) => `<button class="${st.sort === v ? 'on' : ''}" data-act="lp-sort" data-v="${v}">${l}</button>`).join('')}</div></div>
      <div class="card lp-list">${rows || '<div class="muted small" style="padding:8px 0">Nothing in this group for this period.</div>'}
        ${idle && st.per !== 'all' ? `<div class="muted tiny" style="text-align:center;padding-top:8px">+ ${idle} lift${idle === 1 ? '' : 's'} not trained in the last ${PERS[st.per][1]} · <button class="link-btn" data-act="lp-per" data-v="all">show all time</button></div>` : ''}</div>
      <button class="btn block" data-act="report-pdf" style="margin-top:4px">📄 Make a PDF report to share</button>
      <details class="card fold"><summary>📘 How progress is measured</summary>
        <div class="muted small" style="line-height:1.55;margin-top:8px">
          <p><b>Est. max</b> is what you could lift for 1 rep, worked out from your best set of the session (weight × (1 + reps ÷ 30)). It goes up when you add weight <i>or</i> reps, so it's the fairest single number for strength. Bodyweight exercises use your best set's reps.</p>
          <p>The change compares your latest session with where you were at the start of the period (your last session before it, if there was one). <b>12×</b> is how many sessions in the period. <b>⏸</b> means no new best in the last 3 sessions. <b>🏆</b> counts sessions that beat every earlier one (new bests).</p>
          <p>Tap a lift for its full chart, best set, strength level and every session.</p>
        </div></details>`;
  }

  function rerender() { const y = window.scrollY; L().render(); window.scrollTo(0, y); }
  document.addEventListener('click', (ev) => {
    const A = L(); if (!A || A.ui.tab !== 'body') return;
    const t = ev.target.closest('[data-act]'); if (!t) return;
    const act = t.dataset.act, v = t.dataset.v;
    if (act === 'lp-per') { st.per = v; rerender(); }
    else if (act === 'lp-grp') { st.grp = v; rerender(); }
    else if (act === 'lp-sort') { st.sort = v; rerender(); }
    else if (act === 'lp-sel') {
      st.sel = st.sel === v ? null : v;
      if (st.sel && !data(fromOf(st.per)).some((x) => x.key === v && x.inP.length)) st.per = 'all';
      rerender();
      if (st.sel) { const d = document.querySelector('.lp-row.on'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    } else if (act === 'prog-m' && t.closest('.lp-detail')) { A.ui.progM = v; setTimeout(rerender, 0); }
  });

  window.Lifts = { html, data, spark, GCOL, GORDER, e1rm, _st: st };
})();
