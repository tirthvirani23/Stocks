/* Workout creator: a page that builds workouts from the body parts you pick,
   explains why, lets you swap any exercise, and puts the result on your schedule. */
(function () {
  const L = () => window.LSAPI;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // body parts on the page -> library groups
  const PARTS = [
    ['Chest', ['Chest'], 2], ['Back', ['Back'], 2], ['Shoulders', ['Shoulders'], 2], ['Biceps', ['Biceps'], 1],
    ['Triceps', ['Triceps'], 1], ['Quads', ['Legs'], 2], ['Hamstrings', ['Hamstrings'], 2], ['Glutes', ['Glutes'], 1.5],
    ['Calves', ['Calves'], 1], ['Core', ['Core'], 1]
  ];
  const PRESETS = {
    Push: ['Chest', 'Shoulders', 'Triceps'], Pull: ['Back', 'Biceps'], Legs: ['Quads', 'Hamstrings', 'Glutes', 'Calves'],
    Upper: ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps'], Lower: ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'],
    'Full body': ['Quads', 'Chest', 'Back', 'Shoulders', 'Hamstrings', 'Core'], 'Arms': ['Biceps', 'Triceps', 'Shoulders'], 'Abs': ['Core']
  };
  // two body areas in one workout, one tap
  const PAIRS = { 'Legs + Abs': ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'], 'Chest + Triceps': ['Chest', 'Triceps'], 'Back + Biceps': ['Back', 'Biceps'],
    'Shoulders + Abs': ['Shoulders', 'Core'], 'Chest + Back': ['Chest', 'Back'], 'Glutes + Hamstrings': ['Glutes', 'Hamstrings'] };
  const GOALS = {
    muscle: { label: 'Muscle', c: [3, 6, 10], i: [3, 10, 15], why: '6–15 reps, 3 sets. Best for building size.' },
    strength: { label: 'Strength', c: [4, 4, 6], i: [3, 8, 10], why: 'Heavy 4–6 reps on the big lifts, longer rest.' },
    endure: { label: 'Endurance', c: [3, 12, 15], i: [2, 15, 20], why: 'Lighter weight, 12–20 reps, short rest.' }
  };
  const TIMES = { 30: 4, 45: 6, 60: 7 };
  const EQUIP = { gym: 'Full gym', db: 'Dumbbells', bw: 'Bodyweight' };

  // what each library exercise needs
  const BW_ANIM = /^(pushup|pullup|plank|crunch|legraise|deadbug|birddog|climber|vup|bicycle|superman|bwsquat|wallsit|invrow|dip|burpee|boxjump|sideplank|lunge:bw)/;
  const BW_NAME = /push-up|pull-up|chin-up|plank|crunch|sit-up|bodyweight|bird dog|dead bug|superman|mountain|v-up|hollow|burpee|box jump|jump squat|wall sit|glute bridge|inverted row|dip\b|nordic|leg raise|knee raise|bicycle|russian twist|calf raise$|step-up|walking lunge|lunge$/i;
  const DB_NAME = /dumbbell|\bdb\b|goblet|kettlebell|arnold|hammer curl|concentration|lateral raise|farmer|bulgarian|step-up|lunge|shrug/i;
  const ADV = /deadlift(?!.*romanian)|power clean|hang clean|clean|snatch|pendlay|nordic|front squat|good morning|pistol|muscle-up|barbell back squat|thruster|zercher/i;
  const GYM_NAME = /cable|machine|barbell|smith|pulldown|leg press|hack|pec deck|sled|rowing machine|bike|t-bar|landmine|ez-bar|leg curl|leg extension|hip thrust|pendulum|preacher|trap bar|rack pull|pullover/i;
  function equipOf(x) {
    if (GYM_NAME.test(x.name)) return /dumbbell|\bdb\b/i.test(x.name) && !/machine|cable|smith/i.test(x.name) ? 'db' : 'gym';
    if (BW_ANIM.test(x.anim) || BW_NAME.test(x.name)) return 'bw';
    if (DB_NAME.test(x.name) && !/machine|cable|barbell|smith/i.test(x.name)) return 'db';
    return 'gym';
  }
  const fits = (x, o) => {
    const eq = equipOf(x);
    if (o.equip === 'bw' && eq !== 'bw') return false;
    if (o.equip === 'db' && eq === 'gym') return false;
    if (o.level === 'new' && ADV.test(x.name) && !/romanian|single-leg/i.test(x.name)) return false;
    return true;
  };

  const st = { parts: [], goal: 'muscle', time: 45, equip: 'gym', level: 'mid', seed: 0, list: null, name: '', color: null, days: 3, q: '' };

  // ---------- the generator ----------
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  // the muscles each body part is about: an exercise must hit one of them as a main muscle
  const PART_MUS = { Chest: ['chestM', 'chestU', 'chestL'], Back: ['lats', 'midback'], Shoulders: ['deltF', 'deltS', 'deltR'], Biceps: ['biceps', 'brach'],
    Triceps: ['triceps'], Quads: ['quads'], Hamstrings: ['hams'], Glutes: ['glutes', 'gluteMed'], Calves: ['calves'], Core: ['abs', 'obliques'] };
  const prims = (x) => (window.Muscles ? Muscles.of(x.name, x.anim).p : []);
  function pickFor(part, n, o, used, seed) {
    const groups = PARTS.find((p) => p[0] === part)[1], tgt = PART_MUS[part] || [];
    const hits = (x) => !window.Muscles || prims(x).some((m) => tgt.includes(m));
    let pool = ExLib.list.filter((x) => (groups.includes(x.group) || (tgt.length && prims(x)[0] && tgt.includes(prims(x)[0]))) && hits(x) && fits(x, o) && !used.has(x.name) && !(x.group === 'Full body' && part !== 'Core'));
    // the library is ordered most-common first; the seed rotates through good alternatives
    pool = pool.map((x, i) => [i + ((hash(x.name + seed) % 1000) / 1000) * (seed ? 6 : 0), x]).sort((a, b) => a[0] - b[0]).map((y) => y[1]);
    const out = [], prim = new Set(), anims = new Set();
    const want = PARTS.find((p) => p[0] === part)[2] >= 2 ? ['compound', 'isolation', 'compound', 'isolation'] : ['isolation', 'compound', 'isolation'];
    for (let k = 0; out.length < n && k < 6; k++) {
      const ty = want[k % want.length];
      const ok = (y) => !out.includes(y) && !anims.has(y.anim.split(':')[0]);
      const x = pool.find((y) => ok(y) && (k >= want.length || y.type === ty) && !prim.has(prims(y)[0]))
        || pool.find((y) => ok(y) && (k >= want.length || y.type === ty))
        || pool.find((y) => !out.includes(y) && !anims.has(y.anim));
      if (!x) break;
      out.push(x); anims.add(x.anim.split(':')[0]); if (window.Muscles) prim.add(Muscles.of(x.name, x.anim).p[0]);
    }
    return out;
  }
  function slots(parts, n) {
    const w = parts.map((p) => PARTS.find((x) => x[0] === p)[2]);
    const tot = w.reduce((a, b) => a + b, 0);
    let cnt = parts.map((p, i) => Math.max(1, Math.round((w[i] / tot) * n)));
    // too many parts for the time: keep the biggest
    while (cnt.reduce((a, b) => a + b, 0) > n) {
      let j = -1, best = -1;
      cnt.forEach((c, i) => { const s = c / w[i]; if (c > 0 && (c > 1 ? s : s - 1) > best) { best = c > 1 ? s : s - 1; j = i; } });
      if (j < 0) break; cnt[j]--;
    }
    while (cnt.reduce((a, b) => a + b, 0) < n) { let j = 0; cnt.forEach((c, i) => { if (w[i] / (c + 1) > w[j] / (cnt[j] + 1)) j = i; }); cnt[j]++; }
    // abs added to another area get a proper block (2 moves) when there's time
    const ci = parts.indexOf('Core');
    if (ci >= 0 && parts.length > 1 && n >= 5 && cnt[ci] < 2) {
      let j = -1; cnt.forEach((c, i) => { if (i !== ci && c > 1 && (j < 0 || c > cnt[j])) j = i; });
      if (j >= 0) { cnt[j]--; cnt[ci]++; }
    }
    return cnt;
  }
  function setsFor(x, goal) {
    if (x.group === 'Core' || timedName(x.name) || /carry|walk|jump|burpee/i.test(x.name)) return [x.sets, x.repMin, x.repMax];
    const g = GOALS[goal][x.type === 'compound' ? 'c' : 'i'];
    return g;
  }
  function generate() {
    const o = st, parts = st.parts.length ? st.parts : ['Full body'].flatMap((p) => PRESETS[p]);
    const n = TIMES[st.time] || 6, cnt = slots(parts, n), used = new Set();
    let out = [];
    parts.forEach((p, i) => { if (!cnt[i]) return; pickFor(p, cnt[i], o, used, st.seed).forEach((x) => { used.add(x.name); out.push({ x, part: p }); }); });
    // compounds first (big muscles), then isolation, core last
    const rank = (r) => (r.x.group === 'Core' ? 3 : r.x.type === 'compound' ? (PARTS.find((p) => p[0] === r.part)[2] >= 2 ? 0 : 1) : 2);
    out = out.map((r, i) => [rank(r) * 100 + i, r]).sort((a, b) => a[0] - b[0]).map((y) => y[1]);
    st.list = out.map((r) => mk(r.x, r.part));
    st.name = st.name || autoName();
  }
  function mk(x, part) { const [sets, repMin, repMax] = setsFor(x, st.goal); return { name: x.name, anim: x.anim, type: x.type, group: x.group, part, sets, repMin, repMax }; }
  const same = (a, b) => a.length === b.length && a.every((y) => b.includes(y));
  function areas() {
    // "Legs & Abs" rather than "Quads, Hamstrings +3"
    const rest = st.parts.slice(), out = [];
    for (const k of ['Legs', 'Push', 'Pull', 'Arms']) if (PRESETS[k].every((y) => rest.includes(y))) { out.push(k); PRESETS[k].forEach((y) => rest.splice(rest.indexOf(y), 1)); }
    return out.concat(rest.map((y) => (y === 'Core' ? 'Abs' : y)));
  }
  // which shortcut is lit: the one you tapped (Lower and Legs + Abs are the same parts)
  function picked(kind, k, parts) {
    if (!same(parts, st.parts)) return false;
    if (st.pick) return st.pick === `${kind}:${k}`;
    return kind === 'preset' || !Object.values(PRESETS).some((v) => same(v, st.parts));
  }
  function autoName() {
    const p = st.parts;
    if (st.pick && st.pick.startsWith('preset:') && PRESETS[st.pick.slice(7)] && same(PRESETS[st.pick.slice(7)], p)) return `${st.pick.slice(7)} day`;
    for (const [k, v] of Object.entries(PAIRS)) if (same(v, p)) return k.replace(' + ', ' & ');
    for (const [k, v] of Object.entries(PRESETS)) if (same(v, p)) return `${k} day`;
    if (!p.length) return 'Full body';
    const a = areas();
    return a.length <= 3 ? a.join(' & ') : `${a.slice(0, 2).join(', ')} +${a.length - 2}`;
  }
  // swap: walk through exercises that hit the same muscles and fit the equipment
  function swap(i) {
    const cur = st.list[i];
    const have = new Set(st.list.map((r) => r.name));
    let alts = window.Muscles ? Muscles.alternatives(cur.name, cur.anim, 30) : [];
    alts = alts.filter((x) => fits(x, st) && !have.has(x.name));
    if (!alts.length) alts = ExLib.list.filter((x) => x.group === cur.group && fits(x, st) && !have.has(x.name));
    if (!alts.length) { L().toast('⇄', 'No other exercise fits here'); return; }
    const k = (cur.alt || 0) % alts.length, nx = alts[k];
    st.list[i] = Object.assign(mk(nx, cur.part), { alt: k + 1 });
  }
  // muscles the workout hits
  function coverage() {
    if (!window.Muscles || !st.list) return '';
    const p = new Map(), s = new Set();
    st.list.forEach((r) => { const m = Muscles.of(r.name, r.anim); m.p.forEach((id) => p.set(id, (p.get(id) || 0) + r.sets)); m.s.forEach((id) => s.add(id)); });
    const chips = [...p.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => `<span class="mus p">${L().esc(Muscles.name(id))} <b>${n}</b></span>`).join('')
      + [...s].filter((id) => !p.has(id)).slice(0, 6).map((id) => `<span class="mus s">${L().esc(Muscles.name(id))}</span>`).join('');
    return `<div class="muted tiny bold" style="margin:12px 2px 4px">MUSCLES HIT · hard sets</div><div class="mus-row" style="margin:0">${chips}</div>`;
  }
  function timedName(n) { const x = ExLib.find(n), p = x && ExAnim._P[x.anim.split(':')[0]]; return /plank|hold|wall sit/i.test(n) || !!(p && (p.hold || p.timed)); }
  const minutes = () => Math.round((st.list || []).reduce((a, r) => a + r.sets * (r.type === 'compound' ? 2.6 : 2), 0) + 4);

  // ---------- weekly split planner ----------
  const SPLITS = {
    2: [['Full body A', 'Full body'], ['Full body B', 'Full body']],
    3: [['Push', 'Push'], ['Pull', 'Pull'], ['Legs', 'Legs']],
    4: [['Upper A', 'Upper'], ['Lower A', 'Lower'], ['Upper B', 'Upper'], ['Lower B', 'Lower']],
    5: [['Push', 'Push'], ['Pull', 'Pull'], ['Legs', 'Legs'], ['Upper', 'Upper'], ['Lower', 'Lower']],
    6: [['Push A', 'Push'], ['Pull A', 'Pull'], ['Legs A', 'Legs'], ['Push B', 'Push'], ['Pull B', 'Pull'], ['Legs B', 'Legs']]
  };
  const SPLIT_DAYS = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] };
  const SPLIT_WHY = {
    2: 'Two full-body days hit every muscle twice a week. Great when time is short.',
    3: 'Push / Pull / Legs: chest-shoulders-triceps, back-biceps, then legs. Each muscle gets a full session.',
    4: 'Upper / Lower twice: every muscle twice a week with time to recover. A favourite for steady gains.',
    5: 'Push / Pull / Legs plus an upper and a lower day. High volume for experienced lifters.',
    6: 'Push / Pull / Legs twice. Lots of work: sleep and protein matter here.'
  };
  function makeSplit() {
    const A = L(), plan = SPLITS[st.days], days = SPLIT_DAYS[st.days];
    const save = Object.assign({}, st);
    const ids = plan.map(([nm, preset], i) => {
      st.parts = PRESETS[preset].slice(); st.seed = /B$/.test(nm) ? 7 : 0; st.name = nm;
      generate();
      return A.addWorkout(nm, PRESETS[preset].join(' · '), st.list.map(toEx));
    });
    Object.assign(st, save);
    const S = A.S;
    for (let d = 0; d < 7; d++) S.schedule[d] = null;
    days.forEach((d, i) => { S.schedule[d] = ids[i]; });
    A.save(); A.setTab('plan');
    A.toast('📅', `${ids.length} workouts made and scheduled`);
  }
  const toEx = (r) => ({ id: L().uid(), name: r.name, sets: r.sets, repMin: r.repMin, repMax: r.repMax, type: r.type, anim: r.anim, notes: '' });

  // ---------- page ----------
  function render() {
    const A = L(), esc = A.esc;
    const chip = (act, v, on, label) => `<button class="chip ${on ? 'on' : ''}" data-act="${act}" data-v="${esc(v)}">${label}</button>`;
    const list = st.list;
    return `
      <div class="top"><div><div class="sub">Workout creator</div><h1>Create</h1></div></div>
      <div class="card cr-step">
        <div class="cr-h"><span class="cr-n">1</span>What do you want to train?</div>
        <div class="chips cr-quick">${Object.keys(PRESETS).map((k) => chip('cr-preset', k, picked('preset', k, PRESETS[k]), k)).join('')}</div>
        <div class="cr-lbl">Two in one</div>
        <div class="chips cr-quick">${Object.keys(PAIRS).map((k) => chip('cr-pair', k, picked('pair', k, PAIRS[k]), k)).join('')}</div>
        <div class="cr-lbl">Or mix any body parts <span>· tap as many as you like</span></div>
        <div class="chips" style="margin-bottom:0">${PARTS.map(([p]) => chip('cr-part', p, st.parts.includes(p), p === 'Core' ? 'Core / Abs' : p)).join('')}</div>
        ${st.parts.length ? `<div class="cr-sel"><span>✓ <b>${esc(areas().join(' + '))}</b> in one workout</span><button class="link-btn" data-act="cr-clear">Clear</button></div>` : ''}
      </div>
      <div class="card cr-step">
        <div class="cr-h"><span class="cr-n">2</span>How?</div>
        <div class="cr-opt"><span>Goal</span><div class="seg sm">${Object.entries(GOALS).map(([k, g]) => `<button class="${st.goal === k ? 'on' : ''}" data-act="cr-goal" data-v="${k}">${g.label}</button>`).join('')}</div></div>
        <div class="cr-opt"><span>Time</span><div class="seg sm">${Object.keys(TIMES).map((t) => `<button class="${+st.time === +t ? 'on' : ''}" data-act="cr-time" data-v="${t}">${t} min</button>`).join('')}</div></div>
        <div class="cr-opt"><span>Kit</span><div class="seg sm">${Object.entries(EQUIP).map(([k, l]) => `<button class="${st.equip === k ? 'on' : ''}" data-act="cr-equip" data-v="${k}">${l}</button>`).join('')}</div></div>
        <div class="cr-opt"><span>Level</span><div class="seg sm"><button class="${st.level === 'new' ? 'on' : ''}" data-act="cr-level" data-v="new">New to lifting</button><button class="${st.level === 'mid' ? 'on' : ''}" data-act="cr-level" data-v="mid">Been training</button></div></div>
        <div class="muted tiny" style="margin-top:8px">${GOALS[st.goal].why}</div>
        <button class="btn primary block" data-act="cr-build" style="margin-top:12px">✨ ${list ? 'Rebuild' : 'Build my workout'}</button>
      </div>
      ${list ? `<div class="card cr-res" id="cr-res">
        <div class="row" style="gap:8px"><input class="input grow" id="cr-name" value="${esc(st.name)}" aria-label="Workout name"><button class="btn sm" data-act="cr-shuffle" title="Different picks">🎲</button></div>
        <div class="muted tiny" style="margin:8px 2px 4px">${list.length} exercises · ~${minutes()} min · big lifts first, core last</div>
        ${list.map((r, i) => `<div class="plan-ex cr-ex">
          <div class="thumb" data-anim="${r.anim}" data-color="${st.color || A.COLORS[A.S.order.length % A.COLORS.length]}"></div>
          <div class="grow"><div class="bold">${esc(r.name)}</div><div class="muted small">${r.sets} × ${r.repMin}–${r.repMax}${timedName(r.name) ? ' s' : ''} · ${esc(r.part)}</div></div>
          <div class="mini-btns"><button data-act="cr-swap" data-i="${i}" title="Swap for a similar exercise">⇄</button><button data-act="cr-rm" data-i="${i}" title="Remove">✕</button></div>
        </div>`).join('')}
        <div class="cr-add"><input class="input" id="cr-q" placeholder="＋ Add an exercise: search the library" autocomplete="off" value="${esc(st.q)}"><div id="cr-sug"></div></div>
        ${coverage()}
        <div class="row" style="gap:8px;flex-wrap:wrap;margin:12px 0 0">${A.COLORS.map((c) => `<button data-act="cr-color" data-v="${c}" style="width:26px;height:26px;border-radius:50%;background:${c};${(st.color || A.COLORS[A.S.order.length % A.COLORS.length]) === c ? 'outline:3px solid var(--text);outline-offset:2px' : ''}"></button>`).join('')}</div>
        <button class="btn primary block" data-act="cr-save" style="margin-top:12px">✅ Save & pick days</button>
        ${A.S.order.length ? `<details class="fold" style="margin-top:8px"><summary>Add these to an existing workout instead</summary>
          <div class="chips">${A.S.order.map((id) => `<button class="chip" data-act="cr-into" data-v="${id}">${esc(A.S.workouts[id].name)}</button>`).join('')}</div></details>` : ''}
      </div>` : ''}
      <div class="h2">Plan a whole week</div>
      <div class="card">
        <div class="muted small" style="margin-bottom:8px">How many days a week can you lift?</div>
        <div class="seg sm">${[2, 3, 4, 5, 6].map((n) => `<button class="${st.days === n ? 'on' : ''}" data-act="cr-days" data-v="${n}">${n} days</button>`).join('')}</div>
        <div class="muted small" style="margin:10px 2px;line-height:1.5">${SPLIT_WHY[st.days]}</div>
        <div class="cr-split">${SPLITS[st.days].map(([nm], i) => `<span><b>${A.DAYS[SPLIT_DAYS[st.days][i]].slice(0, 3)}</b>${esc(nm)}</span>`).join('')}</div>
        <button class="btn block" data-act="cr-split" style="margin-top:10px">📅 Make these ${st.days} workouts & schedule them</button>
        <div class="muted tiny" style="margin-top:6px">Uses your goal, time, kit and level above. Your current workouts stay in Plan.</div>
      </div>
      <div class="h2">Ready-made workouts</div>
      <div class="card">
        <input class="input" id="tpl-q" placeholder="Search: legs, abs, chest, push, full body…" autocomplete="off">
        <div class="chips" style="margin:10px 0 0">${['Legs', 'Abs', 'Chest', 'Back', 'Shoulders', 'Arms', 'Glutes', 'Push', 'Pull', 'Full body'].map((g) => `<button class="chip" data-act="tpl-chip" data-g="${g}">${g}</button>`).join('')}</div>
        <div id="tpl-res" style="margin-top:10px"></div>
        <button class="btn block" data-act="wo-empty" style="margin-top:4px">Start an empty workout</button>
      </div>
      <details class="card fold guide-fold"><summary>📘 How to build a good workout</summary>
        <div class="cr-guide">
          <p><b>Big lifts first.</b> Squats, presses, rows and deadlifts use the most muscle and need you fresh. Isolation (curls, raises) and core go last.</p>
          <p><b>10–20 hard sets per muscle per week.</b> The creator shows the sets each muscle gets. Split them over 2 sessions if you can.</p>
          <p><b>Reps.</b> Muscle: 6–15. Strength: 3–6 on big lifts. Endurance: 12–20. Stop 1–2 reps before failure.</p>
          <p><b>Rest.</b> 2–3 min on heavy compounds, 60–90 s on isolation. The coach times this for you.</p>
          <p><b>Balance.</b> Pair every push (chest, shoulders) with a pull (back). Train legs as hard as your upper body.</p>
          <p><b>Progress.</b> When you hit the top of the rep range on every set, add a little weight. LiftStreak suggests when.</p>
          <p><b>New to lifting?</b> Pick "New to lifting": it leaves out technical lifts like deadlifts and cleans. 3 full-body days is a great start.</p>
        </div>
      </details>`;
  }
  function after(root) {
    const A = L();
    const q = $('#tpl-q', root); if (q) q.oninput = () => A.renderTplRes(q.value);
    const nm = $('#cr-name', root); if (nm) nm.oninput = () => { st.name = nm.value; };
    const cq = $('#cr-q', root);
    if (cq) { cq.oninput = () => { st.q = cq.value; sug(); }; sug(); }
  }
  function sug() {
    const box = $('#cr-sug'); if (!box) return;
    const res = st.q.trim() ? ExLib.search(st.q, 6) : [];
    box.innerHTML = res.map((x) => `<button class="sug-item" data-act="cr-add" data-name="${L().esc(x.name)}"><div class="thumb" data-anim="${x.anim}" data-color="#4f8cff"></div><div class="grow"><div class="bold">${L().esc(x.name)}</div><div class="muted tiny">${x.group} · ${x.type}</div></div><b>＋</b></button>`).join('');
    L().mountAnims(box);
  }
  function rerender(keepScroll) {
    const y = window.scrollY; L().render(); if (keepScroll) window.scrollTo(0, y);
  }
  function pickDays(id) {
    const A = L(), w = A.S.workouts[id];
    A.showModal(`<h3>✅ ${A.esc(w.name)} saved</h3>
      <p class="muted" style="margin-top:-6px">Which days? Tap one or more. You can change this in Plan any time.</p>
      <div class="days-pick">${[1, 2, 3, 4, 5, 6, 0].map((dw) => { const cur = A.S.schedule[dw]; return `<button class="day-btn" data-act="cr-day" data-d="${dw}">
        <b>${A.DAYS[dw].slice(0, 3)}</b><span>${cur && A.S.workouts[cur] ? A.esc(A.S.workouts[cur].name) : 'Rest'}</span></button>`; }).join('')}</div>
      <button class="btn primary block" data-act="cr-days-save" data-wo="${id}" style="margin-top:12px">Done</button>
      <button class="btn block" data-act="cr-days-save" data-wo="${id}" data-ai="1" style="margin-top:8px">🤖 Done, then ask AI to check it</button>`);
  }

  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-act^="cr-"]');
    if (!t) return;
    const A = L(), a = t.dataset.act, v = t.dataset.v;
    switch (a) {
      case 'cr-part': st.pick = null; st.parts = st.parts.includes(v) ? st.parts.filter((p) => p !== v) : st.parts.concat(v); st.name = ''; rerender(true); break;
      case 'cr-preset': st.pick = 'preset:' + v; st.parts = PRESETS[v].slice(); st.name = ''; rerender(true); break;
      case 'cr-pair': st.pick = 'pair:' + v; st.parts = PAIRS[v].slice(); st.name = ''; rerender(true); break;
      case 'cr-clear': st.pick = null; st.parts = []; st.name = ''; rerender(true); break;
      case 'cr-goal': st.goal = v; if (st.list) st.list = st.list.map((r) => Object.assign(mk(ExLib.find(r.name) || r, r.part), { alt: r.alt })); rerender(true); break;
      case 'cr-time': st.time = +v; rerender(true); break;
      case 'cr-equip': st.equip = v; rerender(true); break;
      case 'cr-level': st.level = v; rerender(true); break;
      case 'cr-build': if (!st.parts.length) A.toast('🎯', 'No body part picked, so here is a full-body workout'); st.seed = 0; st.name = ''; generate(); rerender(true); setTimeout(() => { const r = $('#cr-res'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); break;
      case 'cr-shuffle': st.seed = (st.seed || 0) + 1; const nm = st.name; generate(); st.name = nm; rerender(true); break;
      case 'cr-swap': swap(+t.dataset.i); rerender(true); break;
      case 'cr-rm': st.list.splice(+t.dataset.i, 1); rerender(true); break;
      case 'cr-add': { const x = ExLib.find(t.dataset.name); if (!x) break; const part = (PARTS.find((p) => p[1].includes(x.group)) || [x.group])[0]; st.list.push(mk(x, part)); st.q = ''; rerender(true); break; }
      case 'cr-color': st.color = v; rerender(true); break;
      case 'cr-save': {
        if (!st.list.length) { A.toast('🏋️', 'Add at least one exercise'); break; }
        const id = A.addWorkout(st.name.trim() || autoName(), st.parts.join(' · ') || 'Full body', st.list.map(toEx));
        if (st.color) { A.S.workouts[id].color = st.color; A.save(); }
        st.list = null; st.name = ''; st.color = null;
        A.ui.crDays = new Set();
        A.render(); pickDays(id); break;
      }
      case 'cr-day': { const d = +t.dataset.d, s = A.ui.crDays; s.has(d) ? s.delete(d) : s.add(d); t.classList.toggle('on', s.has(d)); break; }
      case 'cr-days-save': {
        const id = t.dataset.wo, s = A.ui.crDays || new Set();
        s.forEach((d) => { A.S.schedule[d] = id; });
        A.save(); A.closeModal(); A.setTab('plan');
        if (t.dataset.ai && window.AICheck) { AICheck.check(id); break; }
        A.toast('📅', s.size ? `${A.S.workouts[id].name} is on ${[...s].sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)).map((d) => A.DAYS[d].slice(0, 3)).join(', ')}` : `${A.S.workouts[id].name} saved. Pick its days in Plan`);
        break;
      }
      case 'cr-into': {
        const w = A.S.workouts[v], have = new Set(w.exercises.map((x) => A.exKey(x.name)));
        const add = st.list.filter((r) => !have.has(A.exKey(r.name))).map(toEx);
        w.exercises.push(...add); A.save(); st.list = null; A.ui.planWo = v; A.setTab('plan');
        A.toast('📋', `${add.length} exercise${add.length === 1 ? '' : 's'} added to ${w.name}`); break;
      }
      case 'cr-days': st.days = +v; rerender(true); break;
      case 'cr-split':
        if (!confirm(`Make ${st.days} new workouts and put them on your weekly schedule? Your current schedule is replaced; old workouts stay in Plan.`)) break;
        makeSplit(); break;
    }
  });

  window.Creator = { render, after, _st: st, _gen: generate, _equipOf: equipOf };
})();
