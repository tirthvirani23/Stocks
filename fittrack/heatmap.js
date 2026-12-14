/* Body tab: a front and back muscle heat map built from your logged sets.
   Modes: sets per week (worked), recovery (days since trained), plan (what your schedule gives) and cardio. */
(function () {
  const L = () => window.LSAPI;
  const $ = (s, r) => (r || document).querySelector(s);

  // weekly hard-set ranges per region (main muscle = 1 set, helper = ½ set)
  const TGT = {
    chestU: [4, 10], chestM: [6, 12], chestL: [3, 8], deltF: [3, 8], deltS: [6, 14], deltR: [4, 10],
    traps: [3, 10], midback: [6, 14], lats: [8, 16], lowback: [3, 8],
    biceps: [6, 14], brach: [2, 8], triceps: [6, 14], forearm: [2, 8],
    abs: [6, 14], obliques: [3, 8], hipflex: [0, 6],
    glutes: [6, 14], gluteMed: [3, 8], quads: [8, 16], hams: [6, 14], adductors: [2, 8], calves: [6, 14]
  };
  const GROUPS = [
    ['Chest', ['chestU', 'chestM', 'chestL']], ['Shoulders', ['deltF', 'deltS', 'deltR']],
    ['Back', ['traps', 'midback', 'lats', 'lowback']], ['Arms', ['biceps', 'brach', 'triceps', 'forearm']],
    ['Core', ['abs', 'obliques', 'hipflex']], ['Legs', ['glutes', 'gluteMed', 'quads', 'hams', 'adductors', 'calves']]
  ];
  const PART = { chestU: 'Chest', chestM: 'Chest', chestL: 'Chest', deltF: 'Shoulders', deltS: 'Shoulders', deltR: 'Shoulders',
    traps: 'Back', midback: 'Back', lats: 'Back', lowback: 'Back', biceps: 'Biceps', brach: 'Biceps', forearm: 'Biceps', triceps: 'Triceps',
    abs: 'Core', obliques: 'Core', hipflex: 'Core', glutes: 'Glutes', gluteMed: 'Glutes', quads: 'Quads', adductors: 'Quads', hams: 'Hamstrings', calves: 'Calves' };
  const ALL = GROUPS.flatMap((g) => g[1]);
  const st = { mode: null, per: 'week', sel: null };

  // ---------- dates ----------
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
  const dayDiff = (k) => { const [y, m, d] = k.split('-').map(Number); return Math.round((addDays(0) - new Date(y, m - 1, d, 12)) / 864e5); };

  // ---------- data ----------
  function exInfo(key) {
    const A = L();
    for (const w of Object.values(A.S.workouts || {})) {
      const e = (w.exercises || []).find((x) => A.exKey(x.name) === key);
      if (e) return { name: e.name, anim: A.animFor(e) };
    }
    const lib = window.ExLib && ExLib.find(key);
    const name = lib ? lib.name : key.replace(/\b\w/g, (c) => c.toUpperCase());
    return { name, anim: A.animFor({ name }) };
  }
  // every logged session: { d, name, n (sets), mus }
  let sessCache = null, sessVer = -1;
  function sessions() {
    const A = L();
    if (sessCache && sessVer === A.ver) return sessCache;
    sessVer = A.ver; sessCache = sessionsRaw();
    return sessCache;
  }
  function sessionsRaw() {
    const S = L().S, out = [];
    for (const [key, h] of Object.entries(S.hist || {})) {
      if (!h || !h.length) continue;
      const info = exInfo(key), mus = Muscles.of(info.name, info.anim);
      for (const x of h) {
        const n = (x.sets || []).filter((s) => s.r > 0 || s.w > 0).length;
        if (n) out.push({ d: x.d, name: info.name, n, mus });
      }
    }
    return out;
  }
  function volume(list, from, to) {
    const v = Object.fromEntries(ALL.map((m) => [m, 0]));
    for (const s of list) {
      if (s.d < from || s.d > to) continue;
      s.mus.p.forEach((m) => { if (m in v) v[m] += s.n; });
      s.mus.s.forEach((m) => { if (m in v) v[m] += s.n / 2; });
    }
    return v;
  }
  const PER = { week: [7, 'This week', 'last 7 days'], m1: [28, '4 weeks', 'weekly average, last 4 weeks'], m3: [84, '3 months', 'weekly average, last 12 weeks'] };
  function setsPerWeek(list, per) {
    const [days] = PER[per], v = volume(list, keyOf(addDays(1 - days)), keyOf(addDays(0)));
    for (const m in v) v[m] = v[m] / (days / 7);
    return v;
  }
  function lastTrained(list) {
    const last = {};
    for (const s of list) {
      const ms = s.mus.p.concat(s.n >= 2 ? s.mus.s : []);
      ms.forEach((m) => { if (!last[m] || last[m] < s.d) last[m] = s.d; });
    }
    return last;
  }
  function planned() {
    const A = L(), v = Object.fromEntries(ALL.map((m) => [m, 0])), days = [];
    let total = 0;
    for (let i = 0; i < 7; i++) {
      const k = keyOf(addDays(i)), id = A.plannedWo(k), w = id && A.S.workouts[id];
      days.push(w ? w.name : 'Rest');
      if (!w) continue;
      for (const e of w.exercises) {
        const mus = Muscles.of(e.name, A.animFor(e)), n = Number(e.sets) || 0;
        total += n;
        mus.p.forEach((m) => { if (m in v) v[m] += n; });
        mus.s.forEach((m) => { if (m in v) v[m] += n / 2; });
      }
    }
    return { v, days, total };
  }

  // ---------- colours ----------
  const HEAT = ['#ffe28a', '#ffbf47', '#ff8a3d', '#ff5a4e', '#e8304f'];
  function heatCol(v, m) {
    if (!(v > 0.01)) return null;
    const hi = TGT[m][1] || 8, t = Math.min(0.999, v / (hi * 1.15));
    return HEAT[Math.floor(t * HEAT.length)];
  }
  const REC = [[1, '#ff4d5e', 'Recovering'], [2, '#ff9a3d', 'Almost ready'], [6, '#39d98a', 'Ready'], [1e9, '#5b8def', 'Due: not hit in a week+']];
  function recOf(days) { if (days == null) return null; return REC.find((r) => days <= r[0]); }
  function status(v, m) {
    const [lo, hi] = TGT[m];
    if (v < 0.5) return lo > 0 ? ['none', 'Not trained'] : ['none', 'Optional'];
    if (v < lo) return ['low', 'Needs more'];
    if (v > hi * 1.25) return ['high', 'A lot'];
    return ['ok', 'On target'];
  }
  const r1 = (x) => (Math.round(x * 2) / 2).toString().replace('.5', '½').replace(/^0½/, '½');

  // ---------- body drawing (left half; the right half is mirrored) ----------
  const SIL = 'M100 48 L92 48 Q91 60 84 65 Q62 68 52 74 Q42 80 42 98 Q40 120 42 150 Q35 172 35 200 Q35 222 40 240 Q46 246 51 240 Q54 220 56 200 Q60 176 60 152 Q61 132 64 118 Q66 148 68 168 Q62 190 62 212 Q60 258 65 300 Q61 340 67 388 Q62 400 70 407 L88 407 Q91 398 88 388 Q93 342 92 306 Q98 262 98 222 L100 216 Z';
  const FRONT = {
    traps: 'M90 60 Q82 66 68 71 Q78 74 86 73 Q92 68 93 61 Z',
    deltS: 'M62 70 Q49 72 45 86 Q43 98 47 108 Q51 94 56 84 Q59 76 64 72 Z',
    deltF: 'M66 72 Q57 77 54 90 Q54 102 58 108 Q64 98 68 86 Q70 78 68 73 Z',
    chestU: 'M70 77 Q84 72 98 75 L98 90 Q84 89 69 92 Q68 84 70 77 Z',
    chestM: 'M69 93 Q84 90 98 91 L98 106 Q84 109 72 104 Q69 99 69 93 Z',
    chestL: 'M72 105 Q84 110 98 107 L98 118 Q86 122 77 115 Z',
    biceps: 'M51 110 Q47 122 48 136 Q50 147 56 149 Q61 138 60 122 Q58 111 51 110 Z',
    brach: 'M46 116 Q42 130 45 147 L49 146 Q46 131 48 117 Z',
    forearm: 'M44 156 Q36 172 38 198 Q40 212 44 218 L51 218 Q55 196 56 176 Q55 162 52 156 Z',
    obliques: 'M74 120 Q70 148 74 176 Q80 184 85 188 L85 124 Q80 120 74 120 Z',
    hipflex: 'M77 192 Q84 199 91 210 L85 212 Q78 203 75 195 Z',
    quads: 'M66 214 Q62 242 66 272 Q70 296 79 304 Q89 300 93 280 Q96 250 93 224 Q83 212 66 214 Z',
    adductors: 'M93 218 Q99 226 99 246 Q98 260 95 268 Q93 246 90 228 Z',
    calves: 'M69 318 Q65 336 69 356 L74 356 Q72 336 74 320 Z M87 318 Q92 334 90 358 L85 360 Q84 338 82 322 Z'
  };
  const ABS = [[124, 136], [138, 150], [152, 164], [166, 186]].map(([a, b]) => `M87 ${a} L98 ${a} L98 ${b} L87 ${b} Q86 ${(a + b) / 2} 87 ${a} Z`).join(' ');
  FRONT.abs = ABS;
  const BACK = {
    traps: 'M100 52 Q91 60 70 72 Q84 78 92 86 L100 92 Z',
    deltS: FRONT.deltS,
    deltR: 'M66 72 Q56 77 53 90 Q54 101 58 106 Q64 96 69 84 Q71 77 68 73 Z',
    midback: 'M100 93 L92 87 Q84 92 78 101 Q85 116 100 128 Z',
    lats: 'M74 104 Q69 122 71 142 Q75 160 86 172 Q91 158 94 138 Q87 122 79 106 Z',
    lowback: 'M93 138 Q90 160 90 184 L100 190 L100 132 Z',
    triceps: 'M45 108 Q41 124 43 142 Q47 152 55 150 Q59 132 59 116 Q55 106 45 108 Z',
    forearm: FRONT.forearm,
    gluteMed: 'M67 184 Q64 192 67 200 Q83 193 96 196 Q90 186 78 182 Z',
    glutes: 'M67 201 Q63 216 69 230 Q84 240 100 233 L100 198 Q84 193 67 201 Z',
    hams: 'M67 236 Q63 262 67 290 Q75 302 83 300 Q91 290 93 264 Q93 246 92 238 Q80 243 67 236 Z',
    adductors: 'M94 238 Q99 250 98 272 Q95 262 92 250 Z',
    calves: 'M68 312 Q62 332 68 352 Q76 362 82 352 Q90 334 88 314 Q78 307 68 312 Z'
  };
  // pal: explicit colours (for images); without it the page's CSS colours are used
  function figure(paths, colOf, dx, label, pal) {
    const both = (d, attrs) => `<path d="${d}" ${attrs}/><path d="${d}" ${attrs} transform="translate(200,0) scale(-1,1)"/>`;
    const sil = pal ? `fill="${pal.sil}" stroke="${pal.sil}" stroke-width=".6"` : 'class="hm-sil"';
    let s = `<g transform="translate(${dx},0)">
      <ellipse cx="100" cy="27" rx="16" ry="20" ${sil}/>${both(SIL, sil)}`;
    for (const [m, d] of Object.entries(paths)) {
      const c = colOf(m), on = !pal && st.sel === m;
      s += pal ? both(d, `fill="${c || pal.base}" stroke="${pal.line}" stroke-width=".8"`)
        : `<g data-hm="${m}" class="hm-m ${on ? 'on' : ''}">${both(d, `fill="${c || 'var(--hm-base)'}"`)}</g>`;
    }
    return s + `<text x="100" y="424" text-anchor="middle" ${pal ? `fill="${pal.text}" font-size="11" font-weight="700" letter-spacing="1.5" font-family="-apple-system, sans-serif"` : 'class="hm-lbl"'}>${label}</text></g>`;
  }
  function bodySvg(colOf, pal) {
    return `<svg ${pal ? 'xmlns="http://www.w3.org/2000/svg" ' : ''}viewBox="0 0 420 432" class="hm-svg" role="img" aria-label="Muscle heat map, front and back">
      ${figure(FRONT, colOf, 0, 'FRONT', pal)}${figure(BACK, colOf, 220, 'BACK', pal)}</svg>`;
  }

  // ---------- weekly goal: every muscle group 10+ sets in a calendar week (Mon–Sun) ----------
  const WGOAL = [['Chest', ['chestU', 'chestM', 'chestL'], 10], ['Back', ['lats', 'midback', 'traps'], 10], ['Shoulders', ['deltF', 'deltS', 'deltR'], 10],
    ['Arms', ['biceps', 'brach', 'triceps'], 10], ['Legs', ['quads', 'hams', 'glutes', 'gluteMed', 'adductors'], 10], ['Core', ['abs', 'obliques'], 6]];
  const monday = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const keyPlus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return keyOf(x); };
  // sets per group: a set counts once for a group if it is a main muscle there, half if only a helper
  function groupSets(list, from, to) {
    const out = WGOAL.map(() => 0);
    for (const x of list) {
      if (x.d < from || x.d > to) continue;
      WGOAL.forEach(([, ms], i) => {
        if (x.mus.p.some((m) => ms.includes(m))) out[i] += x.n;
        else if (x.mus.s.some((m) => ms.includes(m))) out[i] += x.n / 2;
      });
    }
    return out;
  }
  function weekGoal(date) {
    const mon = monday(date || addDays(0)), from = keyOf(mon), to = keyPlus(mon, 6);
    const v = groupSets(sessions(), from, to);
    const groups = WGOAL.map(([nm, , need], i) => ({ nm, v: v[i], need, ok: v[i] >= need }));
    return { from, to, groups, done: groups.filter((g) => g.ok).length, all: groups.every((g) => g.ok) };
  }
  let fwCache = 0, fwVer = -1;
  function fullWeeks() {
    const A = L(); if (!A) return 0;
    if (fwVer === A.ver) return fwCache;
    const list = sessions(); fwVer = A.ver; fwCache = 0;
    if (!list.length) return 0;
    const first = list.reduce((a, x) => (x.d < a ? x.d : a), list[0].d), [y, m, d] = first.split('-').map(Number);
    for (let w = monday(new Date(y, m - 1, d, 12)); keyOf(w) <= keyOf(addDays(0)); w.setDate(w.getDate() + 7)) if (weekGoal(w).all) fwCache++;
    return fwCache;
  }
  function goalCard() {
    const g = weekGoal(), left = 7 - ((addDays(0).getDay() + 6) % 7) - 1;
    return `<div class="card hm-goal ${g.all ? 'won' : ''}">
      <div class="row" style="justify-content:space-between"><div class="bold">${g.all ? '✅ Full-body week!' : '🎯 This week: every muscle group'}</div>
        <div class="muted small">${g.all ? '+25 🪙' : `${g.done}/6 · ${left === 0 ? 'last day' : `${left} day${left === 1 ? '' : 's'} left`}`}</div></div>
      <div class="hm-goal-g">${g.groups.map((x) => `<div class="${x.ok ? 'ok' : ''}"><i style="--p:${Math.min(100, (x.v / x.need) * 100)}%"></i><b>${x.ok ? '✓' : r1(x.v)}</b><span>${x.nm}</span></div>`).join('')}</div>
      <div class="muted tiny" style="margin-top:6px">${g.all ? `Every group got its sets this week. ${fullWeeks()} full-body week${fullWeeks() === 1 ? '' : 's'} so far.` : 'Goal: 10+ sets for chest, back, shoulders, arms and legs, 6+ for core (Mon–Sun). +25 🪙 when you get there.'}</div>
    </div>`;
  }
  // a front/back map of one day's sets, with fixed colours, for the workout summary
  function dayMapSvg(k, pal) {
    const A = L(), d = A.S.days[k], list = [];
    if (d) for (const l of Object.values(d.log || {})) {
      const n = (l.sets || []).filter((x) => x.done).length;
      if (n && l.n) list.push({ d: k, n, mus: Muscles.of(l.n, A.animFor({ name: l.n })) });
    }
    const v = volume(list, k, k);
    return { svg: bodySvg((m) => (v[m] > 0 ? HEAT[Math.min(4, Math.floor((v[m] / 6) * 4.99))] : null), pal), hit: ALL.filter((m) => v[m] >= 1) };
  }


  // ---------- cardio ----------
  // WHO: 150 min moderate or 75 min vigorous a week. Heart points: 1 per moderate minute, 2 per vigorous minute.
  const C_GOAL = 150;
  const C_MET = { Walk: 3.5, 'Brisk walk': 4.3, 'Incline walk': 6, 'Walk + Jog': 5.5, Jog: 7, Run: 9.8, Bike: 6.8, Stairs: 8.8, Elliptical: 5, Rowing: 7, Swim: 6, Other: 5 };
  const C_ICO = { Walk: '🚶', 'Brisk walk': '🚶', 'Incline walk': '⛰️', 'Walk + Jog': '🏃', Jog: '🏃', Run: '💨', Bike: '🚴', Stairs: '🪜', Elliptical: '〰️', Rowing: '🚣', Swim: '🏊', Other: '❤️' };
  const RUNLEGS = { quads: .6, hams: .5, glutes: .5, calves: 1, hipflex: .5, abs: .2, adductors: .2 };
  const C_MUS = {
    Walk: RUNLEGS, 'Brisk walk': RUNLEGS, 'Walk + Jog': RUNLEGS, Jog: RUNLEGS, Run: Object.assign({}, RUNLEGS, { hams: .7, glutes: .7, hipflex: .7 }),
    'Incline walk': { glutes: 1, gluteMed: .5, hams: .7, calves: 1, quads: .5, lowback: .2 },
    Stairs: { quads: 1, glutes: 1, gluteMed: .4, calves: .8, hams: .4 },
    Bike: { quads: 1, glutes: .5, calves: .5, hams: .3, hipflex: .3 },
    Elliptical: { quads: .7, glutes: .6, hams: .4, calves: .4, chestM: .2, lats: .2, triceps: .2, biceps: .2 },
    Rowing: { lats: 1, midback: 1, biceps: .6, deltR: .5, forearm: .5, quads: .7, glutes: .6, hams: .5, lowback: .5, abs: .3 },
    Swim: { lats: 1, deltF: .6, deltS: .6, triceps: .5, chestM: .4, abs: .4, obliques: .3, glutes: .3, quads: .3, calves: .2 },
    Other: { quads: .5, glutes: .5, calves: .5, hams: .3 }
  };
  // effort bands from how hard the activity usually is (no heart-rate data)
  const EFFORT = [[4, 'Easy', '#5b8def'], [6, 'Steady', '#39d98a'], [8, 'Tempo', '#ffbf47'], [99, 'Hard', '#ff5a4e']];
  const cMet = (t) => C_MET[t] || 5;
  const effortOf = (t) => EFFORT.findIndex((e) => cMet(t) < e[0]);
  const monK = (k) => { const [y, m, d] = k.split('-').map(Number), dt = new Date(y, m - 1, d, 12); dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7)); return keyOf(dt); };
  function cardioList() {
    const S = L().S, out = [];
    for (const k in S.days) {
      const day = [];
      for (const c of S.days[k].cardio || []) {
        const min = +c.min || 0; if (!(min > 0) && !(+c.cal > 0)) continue;
        const type = C_MET[c.type] ? c.type : 'Other';
        day.push({ d: k, type, min, cal: +c.cal || 0, km: +c.km || 0, vig: cMet(type) >= 6 });
      }
      // Fitbit measured zone minutes replace the estimate for the matching workout
      const h = S.days[k].cardioHR;
      if (h && h.azm > 0 && day.length) {
        const best = day.reduce((a, x) => (Math.abs(x.min - (h.dur || x.min)) < Math.abs(a.min - (h.dur || a.min)) ? x : a));
        best.pts = h.azm; best.vig = (h.zones || []).some((z) => /vig|peak|cardio/i.test(z.name) && z.minutes >= best.min / 3) || best.vig;
      }
      out.push(...day);
    }
    return out;
  }
  const pts = (x) => (x.pts != null ? x.pts : x.min * (x.vig ? 2 : 1));
  // cardio as set-equivalents for the Worked and Rest maps: about 1 set per 20 min (1.5 if vigorous),
  // full for the muscles an activity works most, half for helpers, at most 6 per session
  function cardioSessions() {
    return cardioList().map((x) => {
      const w = C_MUS[x.type] || C_MUS.Other, p = [], h = [];
      for (const m in w) (w[m] >= 0.7 ? p : w[m] >= 0.3 ? h : []).push(m);
      return { d: x.d, name: `${x.type} (cardio)`, n: Math.min(3, Math.round(x.min / 20 * (x.vig ? 1.5 : 1) * 2) / 2), mus: { p, s: h }, cardio: true };
    }).filter((x) => x.n > 0);
  }
  function cardioHtml() {
    const A = L(), esc = A.esc, all = cardioList(), today = keyOf(addDays(0)), wk = monK(today);
    const per = st.cper || 'week', days = per === 'week' ? 7 : per === 'm1' ? 28 : 84, from = keyOf(addDays(1 - days)), weeks = days / 7;
    const inPer = all.filter((x) => x.d >= from && x.d <= today);
    const thisWk = all.filter((x) => x.d >= wk && x.d <= today);
    const lastWk = all.filter((x) => x.d >= monK(keyOf(addDays(-7))) && x.d < wk);
    const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
    const hp = sum(thisWk, pts), hpLast = sum(lastWk, pts);
    const modMin = sum(thisWk.filter((x) => !x.vig), (x) => x.min), vigMin = sum(thisWk.filter((x) => x.vig), (x) => x.min);
    const activeDays = new Set(thisWk.map((x) => x.d)).size;
    const pct = Math.min(1, hp / C_GOAL);
    const R = 46, C = 2 * Math.PI * R;
    const goalCard = `<div class="card hm-cgoal ${hp >= C_GOAL ? 'won' : ''}">
      <div class="row" style="gap:14px;align-items:center">
        <svg viewBox="0 0 110 110" class="hm-cring"><circle cx="55" cy="55" r="${R}" class="trk"/><circle cx="55" cy="55" r="${R}" class="val" stroke-dasharray="${C * pct} ${C}" transform="rotate(-90 55 55)"/>
          <text x="55" y="53" text-anchor="middle" class="big">${Math.round(hp)}</text><text x="55" y="70" text-anchor="middle" class="sm">of ${C_GOAL}</text></svg>
        <div class="grow"><div class="bold">❤️ Heart points this week</div>
          <div class="muted small" style="line-height:1.45;margin-top:3px">${hp >= C_GOAL ? '✅ Weekly heart-health goal reached.' : `${Math.round(C_GOAL - hp)} to go: about ${Math.ceil((C_GOAL - hp) / 2)} min of jogging or ${Math.ceil(C_GOAL - hp)} min of brisk walking.`}</div>
          <div class="small" style="margin-top:6px">${Math.round(modMin)} min moderate · ${Math.round(vigMin)} min vigorous <span class="muted">(×2)</span></div>
          <div class="muted tiny" style="margin-top:3px">${activeDays} active day${activeDays === 1 ? '' : 's'} · last week ${Math.round(hpLast)} points</div></div></div></div>`;
    if (!all.length) return goalCard + heartHtml() + `<div class="card"><div class="empty-state"><div class="e">❤️</div><div class="muted">Log cardio on Today and your heart points, effort mix and the muscles your cardio works show up here.</div></div></div>`;

    // 8-week chart of heart points
    const W = 320, H = 120, n = 8, bw = 24, gap = (W - n * bw) / n, base = H - 16;
    const wks = []; for (let i = n - 1; i >= 0; i--) { const s = monK(keyOf(addDays(-7 * i))), e = keyOf(new Date(+new Date(s + 'T12:00') + 6 * 864e5)); const l = all.filter((x) => x.d >= s && x.d <= e); wks.push({ s, mod: sum(l.filter((x) => !x.vig), pts), vig: sum(l.filter((x) => x.vig), pts) }); }
    const mx = Math.max(C_GOAL, ...wks.map((w) => w.mod + w.vig)) * 1.12, sc = (v) => v / mx * (base - 8);
    const chart = `<svg viewBox="0 0 ${W} ${H}" class="hm-cchart">
      <line x1="0" x2="${W}" y1="${base - sc(C_GOAL)}" y2="${base - sc(C_GOAL)}" class="goal"/><text x="${W - 2}" y="${base - sc(C_GOAL) - 3}" text-anchor="end" class="gl">${C_GOAL}</text>
      ${wks.map((w, i) => { const x = gap / 2 + i * (bw + gap), hm = sc(w.mod), hv = sc(w.vig); return `<rect x="${x}" y="${base - hm}" width="${bw}" height="${hm}" rx="3" fill="#39d98a"/><rect x="${x}" y="${base - hm - hv}" width="${bw}" height="${hv}" rx="3" fill="var(--cardio)"/>
        <text x="${x + bw / 2}" y="${H - 3}" text-anchor="middle" class="lb">${i === n - 1 ? 'now' : +w.s.slice(8) + '/' + +w.s.slice(5, 7)}</text>`; }).join('')}</svg>
      <div class="hm-legend"><span><i style="background:#39d98a"></i>Moderate</span><span><i style="background:var(--cardio)"></i>Vigorous (×2)</span><span><i style="background:var(--muted);height:2px"></i>WHO goal</span></div>`;

    // effort mix
    const eff = EFFORT.map(() => 0); inPer.forEach((x) => { eff[effortOf(x.type)] += x.min; });
    const effT = eff.reduce((a, b) => a + b, 0) || 1;
    const effort = `<div class="hm-effbar">${eff.map((m, i) => m ? `<i style="width:${m / effT * 100}%;background:${EFFORT[i][2]}"></i>` : '').join('')}</div>
      <div class="hm-effk">${EFFORT.map((e, i) => `<div><b style="color:${e[2]}">${Math.round(eff[i] / weeks)}</b><span>${e[1]}</span></div>`).join('')}</div>
      <div class="muted tiny" style="margin-top:6px;line-height:1.45">Minutes a week. Estimated from the activity type (a walk is easy, a run is hard), not from heart rate.${eff[0] + eff[1] > 0 && eff[2] + eff[3] === 0 ? ' Tip: one harder session a week (jog, bike, stairs, rowing) boosts fitness fast.' : eff[2] + eff[3] > 0.8 * effT ? ' Tip: mix in some easy walks so you recover for lifting.' : ''}</div>`;

    // muscles worked by cardio
    const val = {}; inPer.forEach((x) => { const w = C_MUS[x.type] || C_MUS.Other; for (const m in w) val[m] = (val[m] || 0) + w[m] * x.min / weeks; });
    const vmax = Math.max(1, ...Object.values(val));
    const colOf = (m) => val[m] > 0.5 ? HEAT[Math.min(HEAT.length - 1, Math.floor(val[m] / vmax * HEAT.length * 0.999))] : null;
    const top = Object.entries(val).sort((a, b) => b[1] - a[1]).slice(0, 5);

    // activity mix
    const byT = {}; inPer.forEach((x) => { const t = (byT[x.type] = byT[x.type] || { min: 0, n: 0, cal: 0, km: 0 }); t.min += x.min; t.n++; t.cal += x.cal; t.km += x.km; });
    const types = Object.entries(byT).sort((a, b) => b[1].min - a[1].min), tmax = types.length ? types[0][1].min : 1;
    const tot = { n: inPer.length, min: sum(inPer, (x) => x.min), cal: sum(inPer, (x) => x.cal), days: new Set(inPer.map((x) => x.d)).size };
    const streak = A.allStreaks ? A.allStreaks().cardio : null;
    const perLbl = { week: 'Last 7 days', m1: 'Last 4 weeks', m3: 'Last 12 weeks' };

    return goalCard + heartHtml() + `
      <div class="card"><div class="bold" style="margin-bottom:6px">📈 Heart points, last 8 weeks</div>${chart}</div>
      <div class="chips hm-per">${Object.entries(perLbl).map(([k, l]) => `<button class="chip ${per === k ? 'on' : ''}" data-act="hm-cper" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="hm-stats"><div><b>${tot.n}</b><span>sessions</span></div><div><b>${Math.round(tot.min / weeks)}</b><span>min a week</span></div><div><b>${Math.round(tot.cal / weeks)}</b><span>kcal a week</span></div></div>
      ${streak ? `<div class="muted small" style="text-align:center;margin:-4px 0 10px">🔥 Cardio streak ${streak.cur} day${streak.cur === 1 ? '' : 's'} · best ${streak.best} · ${tot.days} active day${tot.days === 1 ? '' : 's'} in this period</div>` : ''}
      <div class="card"><div class="bold" style="margin-bottom:8px">⚡ Effort mix</div>${inPer.length ? effort : '<div class="muted small">No cardio in this period.</div>'}</div>
      <div class="card hm-card">
        <div class="bold" style="text-align:center">🦵 Muscles your cardio works</div>
        <div class="muted small hm-sub">Minutes a week, weighted by how much each activity uses the muscle</div>
        ${bodySvg(colOf)}
        <div class="hm-legend"><span><i style="background:var(--hm-base)"></i>None</span>${['Light', '', 'Some', '', 'Most'].map((l, i) => `<span><i style="background:${HEAT[i]}"></i>${l}</span>`).join('')}</div>
        ${top.length ? `<div class="hm-ex" style="justify-content:center;margin-top:8px">${top.map(([m, v]) => `<span>${esc(Muscles.name(m))}<b>${Math.round(v)}′</b></span>`).join('')}</div>` : ''}
        <div class="muted tiny" style="text-align:center;margin-top:6px">In 🔥 Worked, cardio counts as about 1 set per 20 min (switch it off there with 🏃 Cardio included).</div>
      </div>
      <div class="card"><div class="bold" style="margin-bottom:4px">🏃 What you did</div>
        ${types.length ? types.map(([t, v]) => `<div class="hm-row" style="cursor:default"><span style="width:22px;text-align:center">${C_ICO[t] || '❤️'}</span><span class="hm-name">${esc(t)} <span class="muted tiny">${v.n}× · ${cMet(t) >= 6 ? 'vigorous' : 'moderate'}</span></span>
          <span class="hm-bar"><i style="width:${v.min / tmax * 100}%;background:var(--cardio)"></i></span><span class="hm-n" style="width:52px">${Math.round(v.min)} min</span></div>`).join('') : '<div class="muted small">No cardio in this period.</div>'}
      </div>`;
  }

  // ---------- heart rate from Fitbit screenshots ----------
  function heartHtml() {
    const A = L(), S = A.S, esc = A.esc, today = keyOf(addDays(0));
    const days = Object.keys(S.days).filter((k) => k <= today).sort();
    const hd = days.filter((k) => S.days[k].heart && (S.days[k].heart.rest || S.days[k].heart.min)).map((k) => [k, S.days[k].heart]);
    const ws = days.filter((k) => S.days[k].cardioHR && S.days[k].cardioHR.avg).map((k) => [k, S.days[k].cardioHR]);
    const on = S.settings.fitbit !== false;
    if (!hd.length && !ws.length) {
      return on ? `<div class="card"><div class="bold">❤️ Heart rate</div><div class="muted small" style="margin-top:4px;line-height:1.5">Upload your <b>Fitbit exercise summary</b> as the cardio photo and the <b>whole-day heart-rate screenshot</b> each day.${S.settings.aiKey ? ' Claude reads the numbers and your resting heart rate trend, workout heart rate and zones show here.' : ' Add an Anthropic key under More → 🤖 AI and Claude will read the numbers for this page.'}</div></div>` : '';
    }
    const fmtD = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
    // resting heart rate trend (last 30 days)
    const from30 = keyOf(addDays(-29)), rh = hd.filter(([k, h]) => k >= from30 && h.rest).map(([k, h]) => [k, h.rest]);
    let trend = '';
    if (rh.length) {
      const W = 320, H = 90, lo = Math.min(...rh.map((x) => x[1])) - 3, hi = Math.max(...rh.map((x) => x[1])) + 3;
      const x = (k) => 8 + (30 - 1 - Math.max(0, Math.min(29, Math.round((+new Date(today + 'T12:00') - +new Date(k + 'T12:00')) / 864e5)))) / 29 * (W - 16);
      const y = (v) => 10 + (hi - v) / Math.max(1, hi - lo) * (H - 28);
      const pts = rh.map(([k, v]) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
      const first = rh[0][1], last = rh[rh.length - 1][1], ch = last - first;
      trend = `<div class="bold small" style="margin:12px 0 4px">Resting heart rate, last 30 days</div>
        <svg viewBox="0 0 ${W} ${H}" class="hm-cchart">${rh.length > 1 ? `<polyline points="${pts}" fill="none" stroke="#ff4d6a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
          ${rh.map(([k, v]) => `<circle cx="${x(k).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3" fill="#ff4d6a"/>`).join('')}
          <text x="2" y="${H - 3}" class="lb">${fmtD(from30)}</text><text x="${W - 2}" y="${H - 3}" text-anchor="end" class="lb">today</text>
          <text x="${W - 2}" y="10" text-anchor="end" class="lb">${hi - 3} bpm</text></svg>
        ${rh.length > 1 ? `<div class="muted tiny">${ch < 0 ? `⬇️ Down ${-ch} bpm since ${fmtD(rh[0][0])}: your heart is getting fitter.` : ch > 0 ? `⬆️ Up ${ch} bpm since ${fmtD(rh[0][0])}. Poor sleep, stress, illness or hard training can raise it; it should settle.` : 'Steady.'}</div>` : ''}`;
    }
    const lastH = hd.length ? hd[hd.length - 1] : null;
    const top = lastH ? `<div class="hm-stats" style="margin:10px 0 0"><div><b>${lastH[1].rest || '–'}</b><span>resting</span></div><div><b>${lastH[1].min || '–'}</b><span>low</span></div><div><b>${lastH[1].max || '–'}</b><span>high</span></div></div>
      <div class="muted tiny" style="text-align:center;margin-top:4px">${lastH[0] === today ? 'Today' : fmtD(lastH[0])}${lastH[1].wAvg ? ` · during your workout ~${lastH[1].wAvg} bpm${lastH[1].wMax ? `, peak ~${lastH[1].wMax}` : ''} (read from the graph)` : ''}</div>` : '';
    // this week's zone minutes from exercise summaries
    const wk = monK(today), zw = {};
    ws.filter(([k]) => k >= wk).forEach(([, s]) => (s.zones || []).forEach((z) => { zw[z.name] = (zw[z.name] || 0) + (+z.minutes || 0); }));
    const zEntries = Object.entries(zw).filter((z) => z[1] > 0), zT = zEntries.reduce((a, z) => a + z[1], 0) || 1;
    const ZC = ['#5b8def', '#39d98a', '#ffbf47', '#ff8a3d', '#ff5a4e'], ZN = { light: '#5b8def', moderate: '#39d98a', 'fat burn': '#39d98a', vigorous: '#ffbf47', cardio: '#ffbf47', peak: '#ff5a4e' };
    const zc = (z, i) => ZN[String(z[0]).toLowerCase()] || ZC[i % ZC.length];
    const zones = zEntries.length ? `<div class="bold small" style="margin:14px 0 6px">Heart-rate zones this week (Fitbit)</div>
      <div class="hm-effbar">${zEntries.map((z, i) => `<i style="width:${z[1] / zT * 100}%;background:${zc(z, i)}"></i>`).join('')}</div>
      <div class="hm-effk" style="grid-template-columns:repeat(${Math.min(5, zEntries.length)},1fr)">${zEntries.map((z, i) => `<div><b style="color:${zc(z, i)}">${Math.round(z[1])}</b><span>${esc(z[0])}</span></div>`).join('')}</div>` : '';
    const list = ws.slice(-5).reverse().map(([k, s]) => `<div class="hm-wo"><div class="row" style="justify-content:space-between"><span class="bold small">${esc(s.activity || 'Workout')} <span class="muted tiny">${k === today ? 'today' : fmtD(k)}${s.start ? ` · ${esc(s.start)}` : ''}</span></span>
      <span class="small"><b>${s.avg}</b> avg${s.max ? ` · <b>${s.max}</b> max` : ''} <span class="muted tiny">bpm</span></span></div>
      <div class="muted tiny">${[s.dur && `${Math.round(s.dur)} min`, s.cal && `${s.cal} kcal`, s.km && A.fmtDist(s.km), s.steps && `${s.steps.toLocaleString()} steps`, A.paceKm(s) && esc(A.paceKm(s)), s.load && `load ${s.load}`, s.azm && `${s.azm} zone min`].filter(Boolean).join(' · ')}</div></div>`).join('');
    const wkW = ws.filter(([k]) => k >= wk).map((x) => x[1]), sumW = (f) => wkW.reduce((a, s) => a + (+s[f] || 0), 0);
    const totals = wkW.length ? `<div class="hm-stats" style="margin:12px 0 0;grid-template-columns:repeat(4,1fr)"><div><b>${Math.round(sumW('azm'))}</b><span>zone min</span></div><div><b>${Math.round(sumW('load'))}</b><span>cardio load</span></div><div><b>${Math.round(sumW('steps')).toLocaleString()}</b><span>workout steps</span></div><div><b>${Math.round(wkW.reduce((a, s) => a + s.avg, 0) / wkW.length)}</b><span>avg bpm</span></div></div>
      <div class="muted tiny" style="text-align:center;margin-top:4px">This week from your Fitbit workouts</div>` : '';
    return `<div class="card"><div class="bold">❤️ Heart rate <span class="muted tiny" style="font-weight:600">from your Fitbit screenshots</span></div>
      ${top}${totals}${trend}${zones}
      ${list ? `<div class="bold small" style="margin:14px 0 2px">Workout heart rate</div>${list}` : ''}</div>`;
  }

  // ---------- page ----------
  function render() {
    const A = L(), esc = A.esc, lifts = sessions();
    if (!st.mode) st.mode = lifts.length ? 'sets' : 'plan';
    const withC = st.mode !== 'plan' && st.cardioIn !== false;
    const list = withC ? lifts.concat(cardioSessions()) : lifts;
    const modes = [['sets', '🔥', 'Worked'], ['rec', '🔋', 'Rest'], ['plan', '📅', 'Plan'], ['cardio', '❤️', 'Cardio'], ['prog', '📈', 'Progress']];
    const segHtml = (cur) => `<div class="seg hm-seg">${modes.map(([v, i, l]) => `<button class="${cur === v ? 'on' : ''}" data-act="hm-mode" data-v="${v}"><i>${i}</i>${l}</button>`).join('')}</div>`;
    if (st.mode === 'prog' && window.Lifts) return `<div class="top"><div><div class="sub">Strength over time</div><h1>Body</h1></div>
        <button class="btn sm" data-act="report-pdf">📄 PDF</button></div>
      ${segHtml('prog')}${Lifts.html()}`;
    if (st.mode === 'cardio') return `<div class="top"><div><div class="sub">Muscle heat map</div><h1>Body</h1></div></div>
      ${lifts.length ? goalCard() : ''}${segHtml('cardio')}${cardioHtml()}`;
    const name = (m) => Muscles.name(m);
    let val, colOf, legend, sub, totalSets = 0;
    const last = lastTrained(list);
    if (st.mode === 'sets') {
      val = setsPerWeek(list, st.per);
      { const days = PER[st.per][0], from = keyOf(addDays(1 - days)); totalSets = list.filter((x) => x.d >= from).reduce((a, x) => a + x.n, 0) / (days / 7); }
      colOf = (m) => heatCol(val[m], m);
      sub = `Sets per week · ${PER[st.per][2]}${withC ? ' · cardio included' : ''}`;
      legend = `<span><i style="background:var(--hm-base)"></i>None</span>${['Light', '', 'Moderate', '', 'Heavy'].map((l, i) => `<span><i style="background:${HEAT[i]}"></i>${l}</span>`).join('')}`;
    } else if (st.mode === 'rec') {
      val = Object.fromEntries(ALL.map((m) => [m, last[m] ? dayDiff(last[m]) : null]));
      colOf = (m) => { const r = recOf(val[m]); return r && r[1]; };
      sub = 'Days since each muscle was last worked';
      legend = `<span><i style="background:var(--hm-base)"></i>Never</span>${REC.map((r) => `<span><i style="background:${r[1]}"></i>${r[2].split(':')[0]}</span>`).join('')}`;
    } else {
      const p = planned(); val = p.v; totalSets = p.total;
      colOf = (m) => heatCol(val[m], m);
      sub = `Sets your schedule gives each muscle in the next 7 days`;
      legend = `<span><i style="background:var(--hm-base)"></i>None</span>${['Light', '', 'Moderate', '', 'Heavy'].map((l, i) => `<span><i style="background:${HEAT[i]}"></i>${l}</span>`).join('')}`;
    }
    const seg = (act, cur, opts) => `<div class="seg hm-seg">${opts.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${l}</button>`).join('')}</div>`;

    // summary
    let summary = '';
    if (st.mode !== 'rec') {
      const stx = ALL.filter((m) => TGT[m][0] > 0).map((m) => status(val[m], m)[0]);
      const ok = stx.filter((x) => x === 'ok' || x === 'high').length, low = stx.length - ok;
      summary = `<div class="hm-stats">
        <div><b>${ok}</b><span>of ${stx.length} on target</span></div>
        <div><b>${low}</b><span>need more</span></div>
        <div><b>${Math.round(totalSets)}</b><span>sets ${st.mode === 'plan' ? 'planned' : 'a week'}</span></div></div>`;
    } else {
      const c = { r: 0, g: 0, d: 0 };
      ALL.forEach((m) => { const d = val[m]; if (d == null || d > 6) c.d++; else if (d <= 2) c.r++; else c.g++; });
      summary = `<div class="hm-stats"><div><b>${c.r}</b><span>recovering</span></div><div><b>${c.g}</b><span>ready</span></div><div><b>${c.d}</b><span>due or never</span></div></div>`;
    }

    return `
      <div class="top"><div><div class="sub">Muscle heat map</div><h1>Body</h1></div></div>
      ${lifts.length ? goalCard() : ''}
      ${segHtml(st.mode)}
      <div class="card hm-card">
        ${st.mode === 'sets' ? `<div class="chips hm-per">${Object.entries(PER).map(([k, p]) => `<button class="chip ${st.per === k ? 'on' : ''}" data-act="hm-per" data-v="${k}">${p[1]}</button>`).join('')}</div>` : ''}
        <div class="muted small hm-sub">${sub}</div>
        ${bodySvg(colOf)}
        <div class="hm-legend">${legend}</div>
        <div class="muted tiny" style="text-align:center;margin-top:4px">Tap a muscle for details</div>
        ${st.mode !== 'plan' ? `<div class="hm-cin"><button class="chip ${withC ? 'on' : ''}" data-act="hm-cin">🏃 ${withC ? 'Cardio included' : 'Include cardio'}</button>
          <span class="muted tiny">${withC ? (st.mode === 'sets' ? '~1 set per 20 min of cardio (1.5 if vigorous) for the muscles it works most, half for helpers' : 'Cardio counts as work for the muscles it uses most') : 'Lifting only'}</span></div>` : ''}
      </div>
      ${st.sel ? detail(st.sel, val, last, list) : ''}
      ${summary}
      ${st.mode !== 'rec' ? balance(val) : ''}
      <div class="h2">All muscles</div>
      ${GROUPS.map(([g, ms]) => `<div class="card hm-group"><div class="hm-gh">${g}</div>${ms.map((m) => row(m, val, last)).join('')}</div>`).join('')}
      <details class="card fold"><summary>📘 How to read this</summary>
        <div class="muted small" style="line-height:1.55;margin-top:8px">
          <p><b>Worked</b> counts your logged sets. A set counts fully for the main muscles of the exercise and half for the helpers. Cardio is included as about 1 set per 20 minutes (1.5 if vigorous) for the muscles it works most; tap <b>🏃 Cardio included</b> to see lifting only. Most people grow well on about <b>10–20 sets a week</b> for each big muscle group, spread over 2 or more days.</p>
          <p><b>Recovery</b> shows when each muscle was last worked. Red muscles had a hard day in the last 1–2 days; let them rest or go light. Blue ones haven't been hit in over a week.</p>
          <p><b>Cardio</b> shows heart points (1 per moderate minute, 2 per vigorous minute; the WHO suggests 150 a week), how hard your sessions were, and which muscles your cardio works.</p>
          <p><b>Plan</b> shows what your weekly schedule will give each muscle, so you can fix gaps before you train. Tap a muscle, then <b>Build a workout</b> to fill one.</p>
          <p>Only sets you tick are counted. Muscle regions follow the 3D demos.</p>
        </div></details>`;

    function row(m, v, lt) {
      const c = colOf(m);
      let right;
      if (st.mode === 'rec') {
        const d = v[m], r = recOf(d);
        right = d == null ? '<span class="muted small">never</span>' : `<span class="hm-pill" style="--c:${r[1]}">${d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days`}</span>`;
      } else {
        let [k, l] = status(v[m], m); const [lo, hi] = TGT[m];
        if (st.mode === 'plan' && l === 'Not trained') l = 'Not planned';
        const w = Math.min(100, (v[m] / (hi * 1.25)) * 100);
        right = `<div class="hm-bar"><i style="width:${w}%;background:${c || 'transparent'}"></i><u style="left:${lo / (hi * 1.25) * 100}%;width:${(hi - lo) / (hi * 1.25) * 100}%"></u></div>
          <span class="hm-n">${r1(v[m])}</span><span class="hm-st ${k}">${l}</span>`;
      }
      return `<button class="hm-row ${st.sel === m ? 'on' : ''}" data-hm="${m}"><span class="hm-dot" style="background:${c || 'var(--hm-base)'}"></span><span class="hm-name">${esc(name(m))}</span>${right}</button>`;
    }
  }

  function balance(v) {
    const sum = (ms) => ms.reduce((a, m) => a + v[m], 0);
    const pairs = [
      ['Push', 'Pull', sum(['chestU', 'chestM', 'chestL', 'deltF', 'triceps']), sum(['lats', 'midback', 'deltR', 'biceps', 'brach']), 'Pull at least as much as you push: it keeps shoulders healthy and posture upright.'],
      ['Upper', 'Lower', sum(['chestU', 'chestM', 'chestL', 'deltF', 'deltS', 'deltR', 'traps', 'midback', 'lats', 'biceps', 'brach', 'triceps', 'forearm']), sum(['glutes', 'gluteMed', 'quads', 'hams', 'adductors', 'calves']), 'Legs are half your muscle. Skip them and the rest grows slower.'],
      ['Front', 'Back', sum(['chestU', 'chestM', 'chestL', 'deltF', 'abs', 'quads', 'biceps']), sum(['lats', 'midback', 'traps', 'lowback', 'deltR', 'glutes', 'hams', 'triceps']), 'The back of the body (glutes, hamstrings, upper back) protects your knees, hips and posture.']
    ];
    const rows = pairs.map(([a, b, x, y, tip]) => {
      const t = x + y, pa = t ? Math.round((x / t) * 100) : 50, off = t > 4 && (pa > 60 || pa < 40);
      const lowSide = pa > 50 ? b : a;
      return `<div class="hm-bal"><div class="row" style="justify-content:space-between"><span class="small bold">${a} <span class="muted">${Math.round(x)}</span></span><span class="small bold"><span class="muted">${Math.round(y)}</span> ${b}</span></div>
        <div class="hm-split"><i style="width:${pa}%"></i></div>
        ${off ? `<div class="tiny hm-warn">⚠️ Light on <b>${lowSide.toLowerCase()}</b>. ${tip}</div>` : ''}</div>`;
    }).join('');
    return `<div class="h2">Balance</div><div class="card">${rows}</div>`;
  }

  function detail(m, val, last, list) {
    const A = L(), esc = A.esc, nm = Muscles.name(m), [lo, hi] = TGT[m];
    // 8 weekly bars
    const weeks = [];
    for (let i = 7; i >= 0; i--) {
      const v = volume(list, keyOf(addDays(-7 * i - 6)), keyOf(addDays(-7 * i)));
      weeks.push(v[m]);
    }
    const mx = Math.max(hi * 1.1, ...weeks, 1);
    const bars = `<svg viewBox="0 0 160 52" class="hm-weeks">
      <rect x="0" y="${48 - (hi / mx) * 44}" width="160" height="${((hi - lo) / mx) * 44}" class="hm-band"/>
      ${weeks.map((w, i) => `<rect x="${i * 20 + 3}" y="${48 - (w / mx) * 44}" width="14" height="${Math.max(0.5, (w / mx) * 44)}" rx="2" fill="${heatCol(w, m) || 'var(--hm-base)'}"/>`).join('')}
      <line x1="0" x2="160" y1="48.5" y2="48.5" class="hm-axis"/></svg>`;
    // your exercises for it (last 12 weeks)
    const from = keyOf(addDays(-83)), by = {};
    list.forEach((s) => { if (s.d < from) return; const w = s.mus.p.includes(m) ? 1 : s.mus.s.includes(m) ? 0.5 : 0; if (w) by[s.name] = (by[s.name] || 0) + s.n * w; });
    const mine = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const minNames = new Set(mine.map((x) => x[0].toLowerCase()));
    const ideas = (window.ExLib ? ExLib.list : []).filter((x) => Muscles.of(x.name, x.anim).p[0] === m && !minNames.has(x.name.toLowerCase())).slice(0, 5);
    const d = last[m] ? dayDiff(last[m]) : null, rec = recOf(d);
    const v = st.mode === 'rec' ? null : val[m], [sk, sl] = v == null ? ['', ''] : status(v, m);
    return `<div class="card hm-detail">
      <div class="row" style="justify-content:space-between;align-items:flex-start">
        <div><div class="bold" style="font-size:18px">${esc(nm)}</div>
          <div class="muted small">${GROUPS.find((g) => g[1].includes(m))[0]} · aim for ${lo}–${hi} sets a week</div></div>
        <button class="mini-x" data-act="hm-close" aria-label="Close">✕</button></div>
      <div class="hm-dstats">
        ${v != null ? `<div><b>${r1(v)}</b><span>${st.mode === 'plan' ? 'planned / wk' : 'sets / wk'}</span></div><div><b class="hm-st ${sk}">${sl}</b><span>status</span></div>` : ''}
        <div><b ${rec ? `style="color:${rec[1]}"` : ''}>${d == null ? '—' : d === 0 ? 'Today' : d === 1 ? '1 day' : `${d} days`}</b><span>${d == null ? 'never trained' : rec[2]}</span></div>
      </div>
      <div class="muted tiny" style="margin:10px 0 2px">Last 8 weeks (band = target)</div>${bars}
      ${mine.length ? `<div class="muted tiny" style="margin-top:10px">YOUR EXERCISES FOR IT</div><div class="hm-ex">${mine.map(([n, s]) => `<span>${esc(n)} <b>${r1(s)}</b></span>`).join('')}</div>` : ''}
      ${ideas.length ? `<div class="muted tiny" style="margin-top:10px">${mine.length ? 'MORE IDEAS' : 'EXERCISES THAT TRAIN IT'}</div><div class="hm-ex">${ideas.map((x) => `<span>${esc(x.name)}</span>`).join('')}</div>` : ''}
      <button class="btn primary block" data-act="hm-build" data-v="${PART[m]}" style="margin-top:12px">✨ Build a ${PART[m].toLowerCase()} workout</button>
    </div>`;
  }

  function rerender() {
    const y = window.scrollY; L().render(); window.scrollTo(0, y);
  }
  document.addEventListener('click', (ev) => {
    const A = L(); if (!A || A.ui.tab !== 'body') return;
    const m = ev.target.closest('[data-hm]');
    if (m && st.mode === 'cardio') return;
    if (m) { st.sel = st.sel === m.dataset.hm ? null : m.dataset.hm; rerender(); if (st.sel && m.closest('.hm-row')) { const d = $('.hm-detail'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'center' }); } return; }
    const t = ev.target.closest('[data-act^="hm-"]'); if (!t) return;
    const act = t.dataset.act;
    if (act === 'hm-mode') { st.mode = t.dataset.v; rerender(); }
    else if (act === 'hm-per') { st.per = t.dataset.v; rerender(); }
    else if (act === 'hm-cin') { st.cardioIn = st.cardioIn === false; rerender(); }
    else if (act === 'hm-cper') { st.cper = t.dataset.v; rerender(); }
    else if (act === 'hm-close') { st.sel = null; rerender(); }
    else if (act === 'hm-build') {
      if (window.Creator) { Creator._st.parts = [t.dataset.v]; Creator._st.pick = null; Creator._st.list = null; Creator._st.name = ''; }
      A.setTab('create');
    }
  });

  window.Heat = { render, _st: st, _sessions: sessions, _planned: planned, TGT, weekGoal, fullWeeks, dayMapSvg, bodySvg, HEAT,
    _exInfo: exInfo, volume, heatCol, status, GROUPS, WGOAL, groupSets, ALL, cardioList, pts, C_GOAL };
})();
