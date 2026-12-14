/* LiftStreak: workout, cardio and protein streak tracker.
   Everything is stored on this device: settings and logs in localStorage,
   proof photos in IndexedDB. */
(function () {
  'use strict';

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dateOf = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const todayKey = () => keyOf(new Date());
  const addDays = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const weekStart = (k) => { const d = dateOf(k); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return keyOf(d); };
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const exKey = (name) => name.trim().toLowerCase();
  // Dumbbell moves with one dumbbell in each hand: the weight logged is ONE dumbbell, so the load is ×2 for volume.
  // Moves that hold a single dumbbell (pullover, goblet squat, overhead extension) count as logged.
  const DB_ONE = /pullover|goblet|overhead dumbbell extension/i;
  const isPairDB = (name) => /dumbbell|\bdb\b|arnold press|farmer/i.test(name || '') && !DB_ONE.test(name || '');
  const loadMult = (name) => (isPairDB(name) ? 2 : 1);
  // Bodyweight moves (crunches, leg raises, planks, push-ups...) have no weight: reps only. Cable/machine/weighted versions keep it.
  const isBW = (name) => /crunch|leg raise|knee raise|sit-?up|plank|dead ?bug|bird ?dog|mountain climber|v-up|hollow|ab wheel|bodyweight|air squat|inverted row|push-?up/i.test(name || '') && !/cable|machine|weighted|smith|dumbbell|barbell|kettlebell|plate/i.test(name || '');
  const logVol = (l) => (l && l.sets ? l.sets.reduce((a, x) => a + (x.done ? num(x.w) * num(x.r) : 0), 0) * loadMult(l.n) : 0);
  const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
  const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const CLOUD = IS_IOS ? 'iCloud Drive' : 'Google Drive or Files';
  const CHECK_SVG = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  // ---------- default plan (from the programme sheet) ----------
  function ex(name, sets, repMin, repMax, type, anim) {
    return { id: uid(), name, sets, repMin, repMax, type, anim: anim || 'auto', notes: '' };
  }
  function defaultState() {
    return {
      v: 2,
      created: todayKey(),
      profile: { name: '' },
      settings: { unit: 'kg', cardioCal: 200, cardioMin: 20, proteinGlasses: 1, restCompound: 90, restIsolation: 60, graceDays: 1, requireProof: true, punishCardioMin: 30, punishSetMult: 1.5, progressSessions: 2, bodyWeight: 0, cardioProof: true, cardioProofFrom: todayKey(), excuseMonth: 5, aiKey: '', warmup: true, warmFrom: todayKey(), fitbit: true, fitbitFrom: addDays(todayKey(), 1), weekFrom: todayKey() },
      workouts: {
        A: { id: 'A', name: 'Workout A', subtitle: 'Chest Emphasis', color: '#2f7cf6', exercises: [
          ex('Barbell Bench Press', 3, 8, 10, 'compound', 'bench'),
          ex('Incline Dumbbell Press', 3, 10, 12, 'compound', 'incline'),
          ex('Seated Cable Row', 3, 10, 12, 'compound', 'row'),
          ex('Lat Pulldown', 2, 10, 12, 'compound', 'pulldown'),
          ex('Pec Deck Fly', 2, 12, 15, 'isolation', 'pecdeck'),
          ex('Dumbbell Lateral Raises', 2, 12, 15, 'isolation', 'lateral'),
          ex('Dumbbell Biceps Curls', 2, 10, 12, 'isolation', 'curl'),
          ex('Rope Triceps Pushdown', 2, 10, 12, 'isolation', 'pushdown')
        ] },
        B: { id: 'B', name: 'Workout B', subtitle: 'Back Emphasis', color: '#1fae4b', exercises: [
          ex('Lat Pulldown', 3, 8, 12, 'compound', 'pulldown'),
          ex('Chest-Supported Row', 3, 10, 12, 'compound', 'csrow'),
          ex('Incline Dumbbell Press', 3, 10, 12, 'compound', 'incline'),
          ex('Pec Deck Fly', 2, 12, 15, 'isolation', 'pecdeck'),
          ex('Straight-Arm Cable Pulldown', 2, 12, 15, 'isolation', 'straightarm'),
          ex('Reverse Pec Deck', 2, 12, 15, 'isolation', 'reversefly')
        ] },
        C: { id: 'C', name: 'Workout C', subtitle: 'Balanced Upper Body', color: '#8b4cf6', exercises: [
          ex('Incline Barbell Bench Press', 3, 8, 10, 'compound', 'incline'),
          ex('T-Bar Row', 3, 8, 12, 'compound', 'tbar'),
          ex('Machine Chest Press', 2, 10, 12, 'compound', 'machinepress'),
          ex('Neutral-Grip Lat Pulldown', 3, 10, 12, 'compound', 'pulldown'),
          ex('Cable Chest Fly', 2, 12, 15, 'isolation', 'cablefly'),
          ex('Cable Lateral Raises', 2, 12, 15, 'isolation', 'lateral'),
          ex('Dumbbell Biceps Curls', 2, 10, 12, 'isolation', 'curl'),
          ex('Overhead Cable Triceps Extension', 2, 10, 12, 'isolation', 'ohext')
        ] }
      },
      order: ['A', 'B', 'C'],
      schedule: { 0: null, 1: 'A', 2: 'B', 3: 'C', 4: 'A', 5: 'B', 6: 'C' }, // 0 = Sunday
      days: {},
      hist: {},
      seenBadges: {}
    };
  }

  // ---------- storage ----------
  const KEY = 'liftstreak:v1';
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        const d = defaultState();
        s.settings = Object.assign(d.settings, s.settings);
        s.profile = s.profile || d.profile;
        s.days = s.days || {}; s.hist = s.hist || {}; s.seenBadges = s.seenBadges || {};
        // v2: new default schedule A-B-C, A-B-C (only if the old default was never changed)
        if ((s.v || 1) < 2) {
          const old = { 0: null, 1: 'A', 2: null, 3: 'B', 4: null, 5: 'C', 6: null };
          if (Object.keys(old).every((k) => (s.schedule[k] || null) === old[k])) s.schedule = d.schedule;
          s.v = 2;
        }
        rebuildHist(s);
        return s;
      }
    } catch (e) { console.error(e); }
    return defaultState();
  }
  let S = load();
  let ver = 0; // bumps on every save so cached streaks are recomputed
  function save() { ver++; localStorage.setItem(KEY, JSON.stringify(S)); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // photos in IndexedDB
  const Photos = {
    db: null, urls: {},
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((res, rej) => {
        const r = indexedDB.open('liftstreak-photos', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('p');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => rej(r.error);
      });
    },
    async tx(mode, fn) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const t = db.transaction('p', mode); const st = t.objectStore('p');
        const out = fn(st);
        t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
        t.onerror = () => rej(t.error);
      });
    },
    put(k, blob) { delete this.urls[k]; return this.tx('readwrite', (s) => s.put(blob, k)); },
    get(k) { return this.tx('readonly', (s) => s.get(k)).then((r) => (r instanceof Blob ? r : undefined)); },
    del(k) { if (this.urls[k]) URL.revokeObjectURL(this.urls[k]); delete this.urls[k]; return this.tx('readwrite', (s) => s.delete(k)); },
    keys() { return this.tx('readonly', (s) => s.getAllKeys()); },
    async url(k) {
      if (this.urls[k]) return this.urls[k];
      const b = await this.get(k);
      if (!b) return null;
      return (this.urls[k] = URL.createObjectURL(b));
    }
  };

  // daily offline snapshots of the data (no photos, no API key); the last 7 are kept on this phone
  const Snaps = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((res, rej) => {
        const r = indexedDB.open('liftstreak-snaps', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('s');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => rej(r.error);
      });
    },
    async run(mode, fn) {
      const db = await this.open();
      return new Promise((res, rej) => { const t = db.transaction('s', mode), out = fn(t.objectStore('s')); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); });
    },
    list() { return this.run('readonly', (st) => st.getAll()).then((a) => (a || []).sort((x, y) => y.t - x.t)); },
    put(snap) { return this.run('readwrite', (st) => st.put(snap, snap.k)); },
    del(k) { return this.run('readwrite', (st) => st.delete(k)); }
  };

  // Exercise history (s.hist) used to keep only the last 40 sessions per exercise, and sets
  // logged before it existed may be missing. Every finished set is still in the day logs, so
  // fill the history back in from them. Logs also remember the exercise name from now on,
  // so a later rename or delete can't orphan them.
  function rebuildHist(s) {
    const byId = {};
    for (const w of Object.values(s.workouts || {})) for (const e of w.exercises || []) byId[e.id] = e;
    const touched = new Set();
    for (const [k, d] of Object.entries(s.days || {})) {
      for (const [id, l] of Object.entries((d && d.log) || {})) {
        if (!l || !Array.isArray(l.sets)) continue;
        const name = l.n || (byId[id] && byId[id].name);
        if (!name) continue;
        if (!l.n) l.n = name;
        const sets = l.sets.filter((x) => x.done).map((x) => (x.f ? { w: num(x.w), r: num(x.r), f: x.f } : { w: num(x.w), r: num(x.r) })).filter((x) => x.w > 0 || x.r > 0);
        if (!sets.length) continue;
        const key = exKey(name), h = (s.hist[key] = s.hist[key] || []);
        if (h.some((x) => x.d === k)) continue;
        h.push({ d: k, sets }); touched.add(key);
      }
    }
    for (const key of touched) s.hist[key] = s.hist[key].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-150);
    return touched.size;
  }

  // ---------- day model ----------
  function day(k, create) {
    let d = S.days[k];
    if (!d && create) d = S.days[k] = { log: {}, cardio: [], protein: 0, proof: {} };
    if (d) { d.log = d.log || {}; d.cardio = d.cardio || []; d.proof = d.proof || {}; }
    return d;
  }
  // ---------- rest days per week (1 = weekly schedule, 2 = rotation) ----------
  // S.settings.restPlan is a history of {from, n, d2, start}, so changing it never rewrites past days.
  const WEEK = [1, 2, 3, 4, 5, 6, 0];
  const restPlans = () => S.settings.restPlan || [];
  function restPlanFor(k) { let r = null; for (const p of restPlans()) if (p.from <= k) r = p; return r && r.n === 2 ? r : null; }
  const restDaysNow = () => (restPlanFor(todayKey()) ? 2 : 1);
  function rotCycle() { const c = []; for (const dw of WEEK) { const id = S.schedule[dw]; if (id && S.workouts[id] && !c.includes(id)) c.push(id); } return c; }
  function restSet(p) { const r = new Set(WEEK.filter((dw) => !(S.schedule[dw] && S.workouts[S.schedule[dw]]))); r.add(p.d2); return r; }
  function weeklyWo(k) { const id = S.schedule[dateOf(k).getDay()]; return id && S.workouts[id] ? id : null; }
  // ---------- flexible rest days (settings.flex = {from, start}) ----------
  // From flex.from on there are no planned rest days: every day is the next workout in the rotation.
  // Tap Rest on a day and that workout moves to the next day, so everything after shifts by 1.
  // A past day with nothing lifted also leaves its workout for the next day. Rest days per week are capped (flexRest).
  const flexOn = (k) => !!(S.settings.flex && k >= S.settings.flex.from);
  const flexMax = () => S.settings.flexRest || 2;
  let flC = null;
  function flexWo(k) {
    const F = S.settings.flex, t = todayKey(), cyc = rotCycle();
    if (!cyc.length) return null;
    if (!flC || flC.v !== ver || flC.t !== t) flC = { v: ver, t, map: {}, end: addDays(F.from, -1), n: 0 };
    while (flC.end < k) {
      const x = addDays(flC.end, 1), d = S.days[x], next = cyc[(F.start + flC.n) % cyc.length];
      let wo = next;
      if (d && d.wo !== undefined) wo = d.wo === 'rest' ? null : (S.workouts[d.wo] ? d.wo : next);
      flC.map[x] = next;
      if (wo && (x >= t || hasLifted(x))) flC.n++;
      flC.end = x;
    }
    return flC.map[k];
  }
  function schedWo(k) {
    if (flexOn(k)) return flexWo(k);
    const p = restPlanFor(k);
    if (!p) return weeklyWo(k);
    const cyc = rotCycle(), rest = restSet(p), dw = dateOf(k).getDay();
    if (!cyc.length || rest.has(dw)) return null;
    // training days from p.from up to (not incl.) k
    const days = Math.round((dateOf(k) - dateOf(p.from)) / 864e5), train = 7 - rest.size;
    let n = Math.floor(days / 7) * train;
    for (let i = 0, d0 = dateOf(p.from).getDay(); i < days % 7; i++) if (!rest.has((d0 + i) % 7)) n++;
    return cyc[(p.start + n) % cyc.length];
  }
  function setRestDays(n, d2) {
    const k = todayKey(), cur = restPlanFor(k);
    d2 = d2 ?? (cur ? cur.d2 : 3);
    const plans = restPlans().filter((p) => p.from < k);
    const prev = plans.length ? plans[plans.length - 1] : null;
    const entry = { from: k, n, d2 };
    if (n === 2) {
      // keep today's workout the same where possible, so switching mid-week isn't a jump
      const want = schedWo(k) || weeklyWo(k), cyc = rotCycle();
      entry.start = 0;
      if (want && cyc.includes(want)) { entry.start = cyc.indexOf(want); }
      // start is the index on 'from'; if today itself is a rest day the next training day gets it
    }
    if (!prev && n === 1) { S.settings.restPlan = plans; } else S.settings.restPlan = plans.concat([entry]);
    save();
  }
  function plannedWo(k) {
    const d = S.days[k];
    if (d && d.wo !== undefined) return d.wo === 'rest' ? null : (S.workouts[d.wo] ? d.wo : null);
    return schedWo(k);
  }
  // ---------- training weeks ----------
  // From settings.weekFrom on, a week is 6 training days. Rest days don't count and belong to the week
  // of the training day before them, so the week ends on the 6th workout plus any rest days after it.
  // Days before weekFrom keep their calendar weeks (Mon–Sun). A week with no training days ends after 14 days.
  const WK_TRAIN = 6, WK_MAX = 14;
  const wkFrom = () => S.settings.weekFrom || '9999-12-31';
  let wkC = null;
  function wkBuild(upto) {
    const t = todayKey();
    if (!wkC || wkC.v !== ver || wkC.t !== t) wkC = { v: ver, t, map: {}, end: addDays(wkFrom(), -1), cur: null, cnt: 0, len: 0 };
    while (wkC.end < upto) {
      const x = addDays(wkC.end, 1), tr = !!plannedWo(x);
      if (!wkC.cur || (tr && wkC.cnt >= WK_TRAIN) || wkC.len >= WK_MAX) { wkC.cur = x; wkC.cnt = 0; wkC.len = 0; }
      if (tr) wkC.cnt++;
      wkC.len++; wkC.map[x] = wkC.cur; wkC.end = x;
    }
    return wkC.map;
  }
  // the first day of the week k is in
  const wkOf = (k) => (k < wkFrom() ? weekStart(k) : wkBuild(k)[k]);
  // every day of the week k is in (past and future)
  function wkDays(k) {
    const ws = wkOf(k), out = [];
    for (let x = ws; out.length < WK_MAX + 1 && wkOf(x) === ws; x = addDays(x, 1)) out.push(x);
    return out;
  }
  const wkEnd = (k) => { const d = wkDays(k); return d[d.length - 1]; };
  // the first days of the last n weeks, oldest first, ending with the week of k (today by default)
  function wkBack(n, k) { const out = [wkOf(k || todayKey())]; while (out.length < n) out.unshift(wkOf(addDays(out[0], -1))); return out; }
  // how many weeks a span of days is: calendar days / 7 before weekFrom, training days / 6 after it
  function wkCount(from, to) {
    let n = 0;
    for (let x = from; x <= to; x = addDays(x, 1)) n += x < wkFrom() ? 1 / 7 : plannedWo(x) ? 1 / WK_TRAIN : 0;
    return Math.max(1, n);
  }
  // training days done/planned in the week of k
  function wkTrain(k) { const d = wkDays(k), tr = d.filter((x) => plannedWo(x)); return { days: d, train: tr.length, left: tr.filter((x) => x > todayKey()).length + (tr.includes(todayKey()) ? 1 : 0) }; }
  const punSets = (e) => Math.ceil(e.sets * S.settings.punishSetMult);
  // pun: undefined = decide automatically, true/false = force punishment rules on/off
  function isPun(k, pun) { return pun === undefined ? !!punishInfo(k) : pun; }
  function liftProgress(k, pun) {
    const id = plannedWo(k);
    if (!id) return { rest: true, done: true, frac: 1 };
    pun = isPun(k, pun);
    const w = S.workouts[id], d = S.days[k];
    const list = dayExercises(k, w, d);
    const total = list.length || 1;
    let n = 0;
    if (d) for (const e of list) {
      if (!exDone(d, e)) continue;
      if (pun && e.sets && d.log[e.id].sets.filter((x) => x.done).length < punSets(e)) continue;
      n++;
    }
    const finished = n === total && list.length > 0;
    const photo = !!(d && d.proof.gym) || !S.settings.requireProof;
    const need = warmNeeded(k), warm = !need || isWarm(d), str = !need || !!(d && d.stretch);
    const done = finished && photo && warm && str;
    const frac = done ? 1 : (need ? (warm ? 0.1 : 0) + 0.6 * n / total + (str ? 0.1 : 0) : 0.8 * n / total) + (photo ? 0.15 : 0);
    return { rest: false, id, n, total, finished, photo, done, pun, need, warm, str, frac: Math.min(frac, done ? 1 : 0.99) };
  }
  // The exercises a day is judged on. Today (until the workout is finished) follows the plan as it is now.
  // A past or finished day is frozen to the exercises it had, so adding or deleting an exercise in Plan
  // later never changes whether an old workout was complete.
  function dayExercises(k, w, d) {
    if (!d || !d.log) return w.exercises;
    if (k >= todayKey() && !d.liftEnd) return w.exercises;
    let ids = d.exIds && d.exIds.length && d.exWo === w.id ? d.exIds : null;
    if (!ids) { // older days: the log entries made when the workout was opened that day
      const own = new Set(w.exercises.map((e) => e.id)), other = new Set();
      for (const id2 in S.workouts) if (id2 !== w.id) for (const e of S.workouts[id2].exercises) other.add(e.id);
      ids = Object.keys(d.log).filter((x) => own.has(x) || !other.has(x));
      if (!ids.length) return w.exercises;
    }
    const byId = {};
    for (const e of w.exercises) byId[e.id] = e;
    return ids.map((x) => byId[x] || { id: x, name: (d.log[x] || {}).n || '' });
  }
  // One-time: freeze every past day's exercise list as it counts now (never taking away credit already given)
  function freezeOld() {
    const today = todayKey(); let n = 0;
    for (const k in S.days) {
      const d = S.days[k];
      if (k >= today || !d.log || !Object.keys(d.log).length || (d.exIds && d.exWo)) continue;
      const id = plannedWo(k), w = id && S.workouts[id];
      if (!w) continue;
      const ok = (list) => list.length > 0 && list.every((e) => exDone(d, e));
      const frozen = dayExercises(k, w, Object.assign({}, d, { exIds: null }));
      const pick = !ok(frozen) && ok(w.exercises) ? w.exercises : frozen;
      d.exIds = pick.map((e) => e.id); d.exWo = w.id; n++;
    }
    if (n) save();
  }
  function exDone(d, e) {
    const l = d.log[e.id];
    return !!(l && l.sets.length && l.sets.every((s) => s.done));
  }
  // Fitbit rules (from the day they were switched on): the cardio photo must be the Fitbit exercise
  // summary, and a whole-day heart-rate screenshot closes the protein ring
  const fitOn = (k) => S.settings.fitbit !== false && k >= (S.settings.fitbitFrom || '9999');
  function cardioTotals(k, pun) {
    pun = isPun(k, pun);
    const d = S.days[k];
    const t = { cal: 0, min: 0, pun };
    if (d) for (const c of d.cardio) { t.cal += num(c.cal); t.min += num(c.min); }
    const pm = S.settings.punishCardioMin;
    t.met = t.cal >= S.settings.cardioCal && (!pun || t.min >= pm);
    // cardio photo counts only from the day the requirement was switched on, so older days keep their ticks
    t.fitbit = fitOn(k);
    t.needPhoto = (S.settings.requireProof && S.settings.cardioProof && k >= (S.settings.cardioProofFrom || '')) || t.fitbit;
    t.photo = !t.needPhoto || !!(d && d.proof && d.proof.cardio && (!t.fitbit || d.proof.cardio2)); // Fitbit: summary + zones screenshots
    t.done = t.met && t.photo;
    // a planned rest day is rest from everything: cardio isn't needed (a punishment day still needs it)
    t.rest = !t.done && !pun && !plannedWo(k);
    if (t.rest) t.done = true;
    const f = pun ? Math.min(1, (Math.min(1, t.cal / S.settings.cardioCal) + Math.min(1, t.min / pm)) / 2) : Math.min(1, t.cal / S.settings.cardioCal);
    t.frac = t.rest ? 1 : !t.needPhoto ? f : t.done ? 1 : Math.min(0.99, f * 0.85 + (t.photo ? 0.15 : 0));
    return t;
  }
  function proteinProgress(k, pun) {
    pun = isPun(k, pun);
    const d = S.days[k];
    const g = Math.max(1, S.settings.proteinGlasses);
    const n = d ? d.protein || 0 : 0;
    const photo = !!(d && d.proof.protein) || !S.settings.requireProof;
    const hNeed = fitOn(k), heart = !hNeed || !!(d && d.proof && d.proof.heart);
    const met = n >= g && photo && heart;
    const rest = !met && !pun && !plannedWo(k); // rest day: protein (and the heart screenshot) isn't needed either
    const done = met || rest;
    const f = Math.min(n / g, 1) * 0.6 + (photo ? 0.4 : 0) * (n >= g ? 1 : 0.5);
    return { n, g, photo, hNeed, heart, done, rest, frac: done ? 1 : Math.min(0.99, hNeed ? f * 0.7 + (heart ? 0.3 : 0) : f) };
  }
  function dayStatus(k, pun) {
    pun = isPun(k, pun);
    const l = liftProgress(k, pun), c = cardioTotals(k, pun), p = proteinProgress(k, pun);
    return { l, c, p, full: l.done && c.done && p.done, rested: !!(l.rest && c.rest && p.rest), count: (l.done && !l.rest ? 1 : 0) + (c.done && !c.rest ? 1 : 0) + (p.done && !p.rest ? 1 : 0) };
  }

  // ---------- streaks (with weekly rest-day allowance) ----------
  function firstKey() {
    let f = S.created;
    for (const k in S.days) if (k < f) f = k;
    return f;
  }
  // fn(k) -> 'done' | 'skip' (neutral) | 'miss'
  // One pass from the first day to today.
  // A missed day is forgiven by the weekly allowance first, then by a banked rest day.
  // With bank on, every perfect week (Mon-Sun all done) banks one extra rest day (max 3).
  const BANK_MAX = 3;
  // opts.bank: perfect weeks bank rest days. opts.punish(k): checks a punishment day.
  // A miss that would break the streak makes the next day a punishment day;
  // completing it forgives the miss and the streak lives on.
  function streak(fn, opts) {
    opts = opts || {};
    const grace = S.settings.graceDays;
    const today = todayKey(), first = firstKey();
    let run = 0, best = 0, used = {}, forgiven = [], bank = 0, perfectWeeks = 0, weekDone = 0, pending = null, hadBreak = false, comeback = false, fz = 0;
    const frz = (opts.freezes || []).slice().sort();
    const pun = {};
    const endDay = (x) => {
      if (x === wkEnd(x)) { // the last day of a week (calendar or training week) closes it
        if (opts.bank && weekDone === wkDays(x).length) { perfectWeeks++; bank = Math.min(BANK_MAX, bank + 1); }
        weekDone = 0;
      }
    };
    const reset = () => { if (run >= 3) hadBreak = true; run = 0; used = {}; forgiven = []; pending = null; };
    const exc = excusedSet(), excused = [];
    for (let x = first; x <= today; x = addDays(x, 1)) {
      if (exc.has(x) && fn(x) !== 'done') { excused.push(x); endDay(x); continue; }
      if (pending) {
        const ok = opts.punish(x);
        pun[x] = { miss: pending, state: ok ? 'done' : x === today ? 'pending' : 'failed', streak: run };
        if (ok) { forgiven.push([pending, 'punish']); run++; best = Math.max(best, run); if (hadBreak && run >= 7) comeback = true; weekDone++; pending = null; endDay(x); continue; }
        if (x === today) { endDay(x); continue; } // still time today
        reset(); // punishment failed: the streak breaks; judge this day on its own below
      }
      const st0 = fn(x);
      const st = x === today && st0 !== 'done' ? 'skip' : st0; // today is still in progress
      if (st === 'done') { run++; best = Math.max(best, run); if (hadBreak && run >= 7) comeback = true; weekDone++; }
      else if (st === 'miss') {
        const w = wkOf(x);
        if (run > 0 && (used[w] || 0) < grace) { used[w] = (used[w] || 0) + 1; forgiven.push([x, 'week']); }
        else if (run > 0 && opts.bank && bank > 0) { bank--; forgiven.push([x, 'bank']); }
        else if (run > 0 && fz < frz.length && frz[fz] <= x) { fz++; forgiven.push([x, 'freeze']); }
        else if (run > 0 && opts.punish) pending = x;
        else reset();
      }
      endDay(x);
    }
    const wk = wkOf(today);
    return {
      cur: run, best, bank, perfectWeeks, pun, atRisk: !!(pun[today] && pun[today].state === 'pending'),
      graceDays: forgiven.map((f) => f[0]), bankDays: forgiven.filter((f) => f[1] === 'bank').map((f) => f[0]),
      punDays: forgiven.filter((f) => f[1] === 'punish').map((f) => f[0]), excused,
      freezeDays: forgiven.filter((f) => f[1] === 'freeze').map((f) => f[0]), freezesLeft: frz.length - fz, comeback,
      usedThisWeek: forgiven.filter((f) => f[1] === 'week' && wkOf(f[0]) === wk).length
    };
  }
  const STREAK_FNS = {
    perfect: (k) => dayStatus(k, false).full ? 'done' : 'miss',
    lift: (k) => { const l = liftProgress(k, false); return l.rest ? 'skip' : l.done ? 'done' : 'miss'; },
    cardio: (k) => { const c = cardioTotals(k, false); return c.rest ? 'skip' : c.done ? 'done' : 'miss'; },
    protein: (k) => { const p = proteinProgress(k, false); return p.rest ? 'skip' : p.done ? 'done' : 'miss'; }
  };
  let streakCache = null;
  function allStreaks() {
    const key = ver + '|' + todayKey();
    if (streakCache && streakCache.key === key) return streakCache.o;
    const o = {};
    for (const n in STREAK_FNS) o[n] = streak(STREAK_FNS[n], n === 'perfect' ? { bank: true, punish: (k) => dayStatus(k, true).full, freezes: (S.shop && S.shop.freezes) || [] } : {});
    streakCache = { key, o };
    return o;
  }
  // punishment record for a day ({ miss, state, streak }) or null
  function punishInfo(k) { return allStreaks().perfect.pun[k] || null; }

  // ---------- totals, XP, badges ----------
  function totals() {
    const t = { workouts: 0, perfect: 0, cal: 0, min: 0, volume: 0, glasses: 0, xp: 0, prs: 0 };
    const toKg = S.settings.unit === 'lb' ? 0.4536 : 1;
    for (const k in S.days) {
      const s = dayStatus(k), d = S.days[k];
      if (s.l.done && !s.l.rest) { t.workouts++; t.xp += 60; }
      if (s.c.done && !s.c.rest) t.xp += 30;
      if (s.p.done && !s.p.rest) t.xp += 20;
      if (s.full) { t.perfect++; t.xp += 40; }
      t.cal += s.c.cal; t.min += s.c.min; t.glasses += d.protein || 0;
      t.prs += Object.keys(d.prs || {}).length;
      for (const id in d.log) t.volume += logVol(d.log[id]) * toKg;
    }
    const types = new Set();
    t.weekends = 0;
    for (const k in S.days) {
      for (const c of S.days[k].cardio || []) types.add(c.type);
      if (dateOf(k).getDay() === 6 && S.days[addDays(k, 1)] && dayStatus(k).full && dayStatus(addDays(k, 1)).full) t.weekends++;
    }
    t.cTypes = types.size;
    const cs = cardioStats();
    t.km = cs.km; t.longest = cs.longest ? cs.longest[1] : 0; t.bestWeekCal = cs.bestWeek ? cs.bestWeek[1] : 0;
    return t;
  }
  const LEVEL_TITLES = ['Rookie', 'Beginner', 'Regular', 'Committed', 'Grinder', 'Athlete', 'Iron Adept', 'Beast', 'Titan', 'Machine', 'Legend'];
  function levelOf(xp) {
    let lv = 1;
    while (xp >= xpFor(lv + 1)) lv++;
    return { lv, title: LEVEL_TITLES[Math.min(lv - 1, LEVEL_TITLES.length - 1)], from: xpFor(lv), to: xpFor(lv + 1) };
  }
  function xpFor(lv) { return 100 * (lv - 1) * lv; } // 0, 200, 600, 1200 ...

  const BADGES = [
    { id: 'first-lift', ico: '🏋️', nm: 'First Rep', ds: 'Finish 1 workout', v: (t) => t.workouts, need: 1 },
    { id: 'first-perfect', ico: '⭐', nm: 'Perfect Day', ds: 'Close all 3 in a day', v: (t) => t.perfect, need: 1 },
    { id: 's3', ico: '🔥', nm: 'Warmed Up', ds: '3-day streak', v: (t, s) => s.perfect.best, need: 3 },
    { id: 's7', ico: '📅', nm: 'One Week', ds: '7-day streak', v: (t, s) => s.perfect.best, need: 7 },
    { id: 's14', ico: '💪', nm: 'Fortnight', ds: '14-day streak', v: (t, s) => s.perfect.best, need: 14 },
    { id: 's21', ico: '🧠', nm: 'Habit Formed', ds: '21-day streak', v: (t, s) => s.perfect.best, need: 21 },
    { id: 's30', ico: '🏆', nm: 'Monthly', ds: '30-day streak', v: (t, s) => s.perfect.best, need: 30 },
    { id: 's60', ico: '⚙️', nm: 'Iron Will', ds: '60-day streak', v: (t, s) => s.perfect.best, need: 60 },
    { id: 's100', ico: '💯', nm: 'Century', ds: '100-day streak', v: (t, s) => s.perfect.best, need: 100 },
    { id: 's180', ico: '🦾', nm: 'Half Year', ds: '180-day streak', v: (t, s) => s.perfect.best, need: 180 },
    { id: 's365', ico: '👑', nm: 'Legend', ds: '365-day streak', v: (t, s) => s.perfect.best, need: 365 },
    { id: 'l12', ico: '🗓️', nm: 'Never Skip', ds: '12 workouts in a row', v: (t, s) => s.lift.best, need: 12 },
    { id: 'c7', ico: '👟', nm: 'Pavement', ds: '7-day cardio streak', v: (t, s) => s.cardio.best, need: 7 },
    { id: 'c30', ico: '🏃', nm: 'Cardio King', ds: '30-day cardio streak', v: (t, s) => s.cardio.best, need: 30 },
    { id: 'p7', ico: '🥤', nm: 'Shake Regular', ds: '7-day protein streak', v: (t, s) => s.protein.best, need: 7 },
    { id: 'p30', ico: '🧪', nm: 'Protein Pro', ds: '30-day protein streak', v: (t, s) => s.protein.best, need: 30 },
    { id: 'w10', ico: '🥉', nm: '10 Workouts', ds: 'Total workouts', v: (t) => t.workouts, need: 10 },
    { id: 'w25', ico: '🥈', nm: '25 Workouts', ds: 'Total workouts', v: (t) => t.workouts, need: 25 },
    { id: 'w50', ico: '🥇', nm: '50 Workouts', ds: 'Total workouts', v: (t) => t.workouts, need: 50 },
    { id: 'w100', ico: '🏅', nm: '100 Workouts', ds: 'Total workouts', v: (t) => t.workouts, need: 100 },
    { id: 'v10', ico: '🐘', nm: '10-Tonne Club', ds: '10,000 kg lifted', v: (t) => t.volume, need: 10000 },
    { id: 'v100', ico: '🦍', nm: '100-Tonne Club', ds: '100,000 kg lifted', v: (t) => t.volume, need: 100000 },
    { id: 'pr1', ico: '🏆', nm: 'First PR', ds: 'Beat a personal record', v: (t) => t.prs, need: 1 },
    { id: 'pr10', ico: '🚀', nm: 'PR Machine', ds: '10 personal records', v: (t) => t.prs, need: 10 },
    { id: 'pw1', ico: '🌟', nm: 'Perfect Week', ds: 'Every day of a week done (6 workouts + rest days)', v: (t, s) => s.perfect.perfectWeeks, need: 1 },
    { id: 'pw4', ico: '💎', nm: 'Flawless Month', ds: '4 perfect weeks', v: (t, s) => s.perfect.perfectWeeks, need: 4 },
    { id: 'k5', ico: '☄️', nm: '5K Burner', ds: '5,000 cardio kcal', v: (t) => t.cal, need: 5000 },
    { id: 'cw', ico: '🌋', nm: 'Furnace Week', ds: '1,500 cardio kcal in a week', v: (t) => t.bestWeekCal, need: 1500 },
    { id: 'long60', ico: '⏱️', nm: 'Hour of Power', ds: '60-minute cardio session', v: (t) => t.longest, need: 60 },
    { id: 'km42', ico: '🎽', nm: 'Marathon Total', ds: '42 km of cardio', v: (t) => t.km, need: 42 },
    { id: 'km100', ico: '🛣️', nm: '100 km Club', ds: '100 km of cardio', v: (t) => t.km, need: 100 },
    { id: 'wr', ico: '🎓', nm: 'Walk-to-Run Grad', ds: 'Finish the walk-to-run plan', v: () => (S.wr && S.wr.grad ? 1 : 0), need: 1 },
    { id: 's50', ico: '🎖️', nm: 'Half Century', ds: '50-day streak', v: (t, s) => s.perfect.best, need: 50 },
    { id: 's200', ico: '🌠', nm: 'Double Century', ds: '200-day streak', v: (t, s) => s.perfect.best, need: 200 },
    { id: 'comeback', ico: '🔁', nm: 'Comeback', ds: '7-day streak after a break', v: (t, s) => (s.perfect.comeback ? 1 : 0), need: 1 },
    { id: 'redeem', ico: '⚔️', nm: 'Redemption', ds: 'Complete a punishment day', v: (t, s) => s.perfect.punDays.length, need: 1 },
    { id: 'redeem5', ico: '🗡️', nm: 'No Excuses', ds: '5 punishment days done', v: (t, s) => s.perfect.punDays.length, need: 5 },
    { id: 'we4', ico: '🎉', nm: 'Weekend Warrior', ds: '4 perfect weekends', v: (t) => t.weekends, need: 4 },
    { id: 'pw8', ico: '💠', nm: 'Flawless ×2', ds: '8 perfect weeks', v: (t, s) => s.perfect.perfectWeeks, need: 8 },
    { id: 'pw13', ico: '🔷', nm: 'Perfect Quarter', ds: '13 perfect weeks', v: (t, s) => s.perfect.perfectWeeks, need: 13 },
    { id: 'l30', ico: '📆', nm: 'Unbreakable', ds: '30 workouts in a row', v: (t, s) => s.lift.best, need: 30 },
    { id: 'c100', ico: '🐆', nm: 'Endurance', ds: '100-day cardio streak', v: (t, s) => s.cardio.best, need: 100 },
    { id: 'p100', ico: '🧬', nm: 'Protein Machine', ds: '100-day protein streak', v: (t, s) => s.protein.best, need: 100 },
    { id: 'sh100', ico: '🥛', nm: 'Shake Century', ds: '100 protein glasses', v: (t) => t.glasses, need: 100 },
    { id: 'w200', ico: '🎗️', nm: '200 Workouts', ds: 'Total workouts', v: (t) => t.workouts, need: 200 },
    { id: 'w365', ico: '🗿', nm: '365 Workouts', ds: 'Total workouts', v: (t) => t.workouts, need: 365 },
    { id: 'v250', ico: '🦕', nm: '250-Tonne Club', ds: '250,000 kg lifted', v: (t) => t.volume, need: 250000 },
    { id: 'pr25', ico: '🎯', nm: 'PR Hunter', ds: '25 personal records', v: (t) => t.prs, need: 25 },
    { id: 'pr50', ico: '🧨', nm: 'PR Legend', ds: '50 personal records', v: (t) => t.prs, need: 50 },
    { id: 'k20', ico: '🔆', nm: '20K Burner', ds: '20,000 cardio kcal', v: (t) => t.cal, need: 20000 },
    { id: 'k50', ico: '🌞', nm: '50K Inferno', ds: '50,000 cardio kcal', v: (t) => t.cal, need: 50000 },
    { id: 'km250', ico: '🗺️', nm: '250 km Club', ds: '250 km of cardio', v: (t) => t.km, need: 250 },
    { id: 'mix5', ico: '🎨', nm: 'Mixed It Up', ds: '5 kinds of cardio', v: (t) => t.cTypes, need: 5 },
    { id: 'lv5', ico: '⭐', nm: 'Level 5', ds: 'Reach level 5', v: (t) => levelOf(t.xp).lv, need: 5 },
    { id: 'lv10', ico: '✨', nm: 'Level 10', ds: 'Reach level 10', v: (t) => levelOf(t.xp).lv, need: 10 },
    { id: 'treat', ico: '🎁', nm: 'Treat Yourself', ds: 'Unlock a real reward', v: () => (S.rewards || []).filter((r) => r.unlocked).length, need: 1 },
    { id: 'fb1', ico: '🧩', nm: 'All-Rounder', ds: 'Every muscle group 10+ sets in a week', v: () => (window.Heat ? Heat.fullWeeks() : 0), need: 1 },
    { id: 'fb4', ico: '🏛️', nm: 'Balanced Build', ds: '4 full-body weeks', v: () => (window.Heat ? Heat.fullWeeks() : 0), need: 4 },
    { id: 'fb12', ico: '🗽', nm: 'Sculpted', ds: '12 full-body weeks', v: () => (window.Heat ? Heat.fullWeeks() : 0), need: 12 },
    { id: 'shop1', ico: '🛍️', nm: 'Shopper', ds: 'Buy from the reward shop', v: () => { const sh = S.shop || {}; return Object.keys(sh.owned || {}).length + (sh.freezes || []).length; }, need: 1 }
  ];
  function badgeState() {
    const t = totals(), s = allStreaks();
    return { t, s, list: BADGES.map((b) => { const v = b.v(t, s); return Object.assign({}, b, { val: v, got: v >= b.need }); }) };
  }

  // ---------- celebrations ----------
  function snapshot() {
    const k = todayKey(), st = dayStatus(k);
    const ps = allStreaks().perfect;
    return { full: st.full, l: st.l.done && !st.l.rest, c: st.c.done, p: st.p.done, pw: ps.perfectWeeks, tier: tierOf(ps.cur).i };
  }
  function celebrate(before) {
    const k = todayKey(), st = dayStatus(k);
    const after = { full: st.full, l: st.l.done && !st.l.rest, c: st.c.done, p: st.p.done };
    const msgs = [];
    if (after.full && !before.full) {
      const s = allStreaks().perfect;
      msgs.push(punishInfo(k) ? ['⚔️', `Punishment complete! Streak saved: ${s.cur} days`] : ['🔥', `Day complete! Streak: ${s.cur} day${s.cur === 1 ? '' : 's'} · +10 🪙`]);
      confetti(true);
    } else {
      if (after.l && !before.l) { msgs.push(['🏋️', 'Workout done']); confetti(); }
      if (after.c && !before.c) { msgs.push(['🏃', 'Cardio goal hit']); confetti(); }
      if (after.p && !before.p) { msgs.push(['🥤', 'Protein done']); confetti(); }
    }
    const bs = badgeState();
    if (bs.s.perfect.perfectWeeks > (before.pw || 0)) {
      msgs.push(['🎁', bs.s.perfect.bank >= BANK_MAX ? 'Perfect week! Rest-day bank is full (3)' : 'Perfect week! +1 rest day banked']);
    }
    for (const b of bs.list) if (b.got && !S.seenBadges[b.id]) {
      S.seenBadges[b.id] = todayKey();
      msgs.push([b.ico, `Badge unlocked: ${b.nm} · +50 🪙`]);
      confetti(true);
    }
    const tr = tierOf(bs.s.perfect.cur);
    if (before.tier !== undefined && tr.i > before.tier) { msgs.push(['🔥', `New flame: ${tr.nm}! ${tr.min}-day streak`]); confetti(true); }
    const newR = checkRewards(bs);
    if (newR.length) { confetti(true); setTimeout(() => rewardUnlocked(newR[0]), 500); }
    save();
    msgs.forEach((m, i) => setTimeout(() => toast(m[0], m[1]), i * 2300));
  }
  let toastTimer;
  function toast(ico, text) {
    const t = $('#toast');
    t.innerHTML = `<span class="big">${ico}</span><span>${esc(text)}</span>`;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2100);
  }
  function confetti(big) {
    const cv = $('#confetti'), ctx = cv.getContext('2d');
    const W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio;
    const cols = [getComputedStyle(document.documentElement).getPropertyValue('--yellow').trim() || '#ffd23f', '#ff6b3d', '#39d98a', '#4f8cff', '#8b4cf6', '#ffffff'];
    const parts = Array.from({ length: big ? 160 : 60 }, () => ({
      x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 26 * devicePixelRatio,
      vy: (-Math.random() * 22 - 6) * devicePixelRatio, s: (5 + Math.random() * 7) * devicePixelRatio,
      c: cols[(Math.random() * cols.length) | 0], r: Math.random() * 6, vr: (Math.random() - .5) * .4, e: ['🔥', '💪', '⭐', '🔥'][(Math.random() * 4) | 0]
    }));
    const fire = S.shop && S.shop.fx === 'fire';
    if (fire) parts.length = big ? 70 : 30;
    let f = 0;
    (function step() {
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.vy += 0.9 * devicePixelRatio; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (fire) { ctx.font = `${p.s * 2.4}px sans-serif`; ctx.fillText(p.e, 0, 0); } else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      }
      if (++f < 110) requestAnimationFrame(step); else ctx.clearRect(0, 0, W, H);
    })();
  }

  // ---------- UI state ----------
  const ui = { tab: 'today', date: todayKey(), planWo: 'A', open: null, cardioType: 'Walk + Jog', timer: null };
  const view = $('#view');

  function setTab(t) {
    ui.tab = t;
    $$('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
    render();
    window.scrollTo(0, 0);
  }
  function render() {
    const fns = { today: renderToday, streaks: renderStreaks, plan: renderPlan, create: () => (window.Creator ? Creator.render() : ''), body: () => (window.Heat ? Heat.render() : ''), settings: renderSettings };
    view.innerHTML = fns[ui.tab]();
    view.classList.remove('view-enter'); void view.offsetWidth; view.classList.add('view-enter');
    mountAnims(view);
    mountPhotos(view);
    if (ui.tab === 'create' && window.Creator) Creator.after(view);
    const wt = ui.tab === 'plan' && $('.wo-tabs [data-on]', view); if (wt) wt.parentNode.scrollLeft = wt.offsetLeft - 24;
    if (S.run) startRunTick();
    if (ui.tab === 'today' && backupDue() && ui.backupVer !== ver) setTimeout(prepBackup, 400);
  }
  document.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('details[data-posture]')) ui.postureOpen = e.target.open; }, true);
  function mountAnims(root) {
    $$('[data-anim]', root).forEach((h) => {
      if (h.querySelector('svg')) return;
      const big = h.classList.contains('ex-big') || h.classList.contains('rt-anim');
      const o = big ? { rotate: true } : undefined;
      const mus = big && h.dataset.mus != null && window.Muscles;
      if (mus && S.settings.muscleLabels !== false) o.muscles = Muscles.of(h.dataset.mus, h.dataset.anim);
      h.insertBefore(ExAnim.create(h.dataset.anim, h.dataset.color, undefined, o), h.firstChild);
      if (big) ExAnim.enableRotate(h);
      const inst = h.querySelector('svg.ex-anim').__ex;
      if (big && inst) { const T = tempoObj(); if (T) inst.setTempo(T); }
      if (h.dataset.bar != null && inst) animBar(h, inst);
      if (mus) {
        let b = h.querySelector('.mus-tog');
        if (!b) { b = document.createElement('button'); b.className = 'mus-tog'; b.dataset.act = 'mus-toggle'; h.appendChild(b); }
        b.classList.toggle('on', S.settings.muscleLabels !== false);
        b.textContent = S.settings.muscleLabels !== false ? '💪 Muscles on' : '💪 Muscles off';
      }
    });
  }
  // rep tempo: seconds lowering - pause - lifting
  const TEMPOS = { natural: null, '2-0-1': { e: 2, p: 0, c: 1, top: 0.5 }, '3-1-1': { e: 3, p: 1, c: 1, top: 0.5 }, '4-0-2': { e: 4, p: 0, c: 2, top: 0.6 } };
  const tempoObj = () => TEMPOS[S.settings.tempo || 'natural'] || null;
  // play / scrub / speed / mistake controls under a big figure
  function animBar(h, inst) {
    let bar = h.nextElementSibling;
    if (!bar || !bar.classList.contains('anim-bar')) { bar = document.createElement('div'); bar.className = 'anim-bar'; h.after(bar); }
    inst.offset = 0;
    const sp = inst.speed || 1;
    bar.innerHTML = `<button class="ab-btn" data-act="ab-play" aria-label="Play or pause">${inst.paused ? '▶' : '❚❚'}</button>
      <input type="range" class="ab-scrub" min="0" max="1000" value="0" aria-label="Scrub through the rep">
      <button class="ab-btn ab-speed" data-act="ab-speed">${sp === 1 ? '1×' : sp === 0.5 ? '½×' : '¼×'}</button>
      ${inst.hasFault ? `<button class="ab-btn ab-fault ${inst.faultOn() ? 'on' : ''}" data-act="ab-fault">⚠️ Mistake</button>` : ''}`;
    const rng = bar.querySelector('.ab-scrub');
    rng.oninput = () => { inst.scrub(rng.value / 1000); bar.querySelector('[data-act="ab-play"]').textContent = '▶'; };
    let last = 0;
    inst.onTick = () => { const n = performance.now(); if (n - last < 60) return; last = n; const c = inst.cycleMs(); rng.value = Math.round((((inst.clock + inst.offset) % c + c) % c) / c * 1000); };
  }
  const barInst = (t) => { const bar = t.closest('.anim-bar'), h = bar && bar.previousElementSibling, sv = h && h.querySelector('svg.ex-anim'); return sv && sv.__ex; };
  function mountPhotos(root) {
    $$('img[data-photo]', root).forEach(async (img) => {
      const u = await Photos.url(img.dataset.photo);
      if (u) img.src = u; else img.remove();
    });
  }
  const autoAnim = (name) => { const l = ExLib.find(name); return l ? l.anim : ExAnim.guessPattern(name); };
  // exercises from the library follow its current animation unless you picked a different one
  const animFor = (e) => {
    const l = ExLib.find(e.name);
    if (l && (!e.anim || e.anim === 'auto' || e.anim === l.oldAnim || e.anim === l.anim.split(':')[0])) return l.anim;
    return e.anim && e.anim !== 'auto' && ExAnim.has(e.anim) ? e.anim : autoAnim(e.name);
  };
  // the muscles an exercise works, as a legend under the 3D figure
  function musclesHtml(name, anim) {
    if (!window.Muscles) return '';
    const m = Muscles.of(name, anim);
    const chip = (id, k) => `<span class="mus ${k}">${esc(Muscles.name(id))}</span>`;
    return `<div class="mus-row"><span class="muted tiny bold" style="margin-right:2px">WORKS</span>${m.p.map((id) => chip(id, 'p')).join('')}${m.s.filter((id) => !m.p.includes(id)).map((id) => chip(id, 's')).join('')}</div>`;
  }
  function postureHtml(e, flat) {
    const p = window.Posture && Posture.get(e.name, animFor(e));
    if (!p) return '';
    const li = (a) => a.map((x) => `<li>${esc(x)}</li>`).join('');
    if (flat) return `<div class="posture flat">
      <div class="pz"><b>Set up</b><ul>${li(p.setup)}</ul></div>
      <div class="pz"><b>Move</b><ul>${li(p.move)}</ul></div>
      <div class="pz bad"><b>Avoid</b><ul>${li(p.avoid)}</ul></div>
      <div class="muted tiny" style="margin-top:2px">Tap <b>⚠️ Mistake</b> under the figure to see what doing it wrong looks like.</div>
    </div>`;
    return `<details class="posture" ${ui.postureOpen === false ? '' : 'open'} data-posture>
      <summary>🧍 Posture${p.from ? ` <span class="muted tiny">(like ${esc(p.from)})</span>` : ''}</summary>
      <div class="pz"><b>Set up</b><ul>${li(p.setup)}</ul></div>
      <div class="pz"><b>Move</b><ul>${li(p.move)}</ul></div>
      <div class="pz bad"><b>Avoid</b><ul>${li(p.avoid)}</ul></div>
    </details>`;
  }

  // ---------- TODAY ----------
  function ring(r, frac, color, w) {
    const c = 2 * Math.PI * r;
    return `<circle cx="66" cy="66" r="${r}" stroke="${color}22" stroke-width="${w}"/>` +
      `<circle cx="66" cy="66" r="${r}" stroke="${color}" stroke-width="${w}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - frac)}"/>`;
  }
  function renderToday() {
    const k = ui.date, isToday = k === todayKey();
    const st = dayStatus(k), d = day(k) || { cardio: [], protein: 0, proof: {} };
    const t = totals(), lv = levelOf(t.xp);
    const perfect = allStreaks().perfect;
    const dt = dateOf(k);
    const title = isToday ? 'Today' : k === addDays(todayKey(), -1) ? 'Yesterday' : `${DAYS[dt.getDay()].slice(0, 3)} ${dt.getDate()}`;
    const greet = S.profile.name ? `Let's go, ${esc(S.profile.name)}` : `${DAYS[dt.getDay()]}, ${dt.getDate()} ${MONTHS[dt.getMonth()]}`;

    // week strip
    const wdays = wkDays(k), wt = wkTrain(k), wnum = wdays.filter((x) => plannedWo(x) && x <= k).length;
    const graceSet = new Set(perfect.graceDays), bankSet = new Set(perfect.bankDays), freezeSet = new Set(perfect.freezeDays), punSet = new Set(perfect.punDays), excSet = excusedSet();
    let week = '';
    for (const dk of wdays) {
      const s2 = dayStatus(dk), wo = plannedWo(dk), pi = punishInfo(dk);
      const future = dk > todayKey();
      const dots = [s2.l.rest ? '#555' : s2.l.done ? 'var(--lift)' : '', s2.c.done ? 'var(--cardio)' : '', s2.p.done ? 'var(--protein)' : '']
        .map((c) => `<i style="${c ? 'background:' + c : ''}"></i>`).join('');
      week += `<button class="d ${dk === todayKey() ? 'today' : ''} ${dk === k ? 'sel' : ''} ${s2.full ? 'full' : ''}" data-act="pick-date" data-k="${dk}" ${future ? 'disabled style="opacity:.45"' : ''}>
        <div class="n">${'SMTWTFS'[dateOf(dk).getDay()]}</div>
        <div class="w" style="color:${wo ? S.workouts[wo].color : 'var(--muted)'}">${pi ? '⚔️' : s2.rested ? '😴' : s2.full ? '🔥' : excSet.has(dk) ? '🧾' : punSet.has(dk) ? '🩹' : freezeSet.has(dk) ? '🧊' : bankSet.has(dk) ? '🛡️' : graceSet.has(dk) ? '💤' : wo ? esc(wo) : '–'}</div>
        <div class="dots">${dots}</div></button>`;
    }

    // lifting card
    const l = st.l;
    let liftCard;
    if (l.rest) {
      liftCard = `<div class="card"><div class="task-head">
        <div class="task-icon" style="background:#2a2a3a">😴</div>
        <div class="grow"><div class="task-title">Rest day</div><div class="muted small">Full rest: no lifting, cardio or protein needed. Anything you log is a bonus.</div></div>
        <div class="check on">${CHECK_SVG}</div></div>
        ${woChips(k)}</div>`;
    } else {
      const w = S.workouts[l.id];
      liftCard = `<div class="card tap" data-act="open-workout">
        <div class="task-head">
          <div class="task-icon" style="background:${w.color}33">🏋️</div>
          <div class="grow">
            <div class="row" style="gap:8px"><span class="task-title">${esc(w.name)}</span></div>
            <div class="muted small">${esc(w.subtitle || '')} · ${l.n}/${l.total} exercises${l.pun ? ` · <b style="color:var(--danger)">⚔️ ×${S.settings.punishSetMult} sets</b>` : ''}</div>
          </div>
          <div class="check ${l.done ? 'on' : ''}">${CHECK_SVG}</div>
        </div>
        <div class="bar"><i style="width:${l.frac * 100}%;background:${w.color}"></i></div>
        <div class="row small" style="margin-top:10px;justify-content:space-between">
          <span class="${l.finished ? '' : 'muted'}">${l.need ? `${l.warm ? '✅' : '⬜'} Warm-up · ` : ''}${l.finished ? '✅ Lifts' : `⬜ ${l.n}/${l.total} lifts`}${l.need ? ` · ${l.str ? '✅' : '⬜'} Stretch` : ''}</span>
          <span class="${l.photo ? '' : 'muted'}">${S.settings.requireProof ? (l.photo ? '📸 Gym photo added' : '📸 Gym photo needed') : ''}</span>
        </div>
        ${woChips(k)}
      </div>`;
    }

    // cardio card
    const c = st.c;
    const entries = (d.cardio || []).map((e) => { const km = num(e.km); return `<div class="entry"><span>${cType(e.type)[1]} ${esc(e.type)} · ${num(e.min)} min${km ? ` · ${fmtDist(km)} · <span class="muted">${fmtPace(num(e.min), km)}</span>` : ''}${e.preset ? `<div class="muted tiny">${esc(e.preset)}</div>` : ''}${e.prev ? `<div class="muted tiny">⌚ Corrected from Fitbit · you logged ${num(e.prev.min)} min · ${num(e.prev.cal)} kcal${num(e.prev.km) ? ` · ${fmtDist(num(e.prev.km))}` : ''} <button class="link-btn" data-act="cardio-undo" data-id="${e.id}">↩ Undo</button></div>` : e.fitbit ? '<div class="muted tiny">⌚ From your Fitbit screenshots</div>' : ''}</span><span class="row" style="gap:10px;flex:none"><b>${e.est ? '≈' : ''}${num(e.cal)} kcal</b><button class="x" data-act="del-cardio" data-id="${e.id}">✕</button></span></div>`; }).join('');
    const cardioCard = `<div class="card">
      <div class="task-head">
        <div class="task-icon" style="background:#ff6b3d33">🏃</div>
        <div class="grow"><div class="task-title">Cardio</div>
          <div class="muted small">${c.rest ? '😴 Rest day · optional · ' : ''}${Math.round(c.cal)} / ${S.settings.cardioCal} kcal · ${c.pun ? `<b style="color:var(--danger)">${Math.round(c.min)} / ${S.settings.punishCardioMin} min ⚔️</b>` : `${Math.round(c.min)} / ${S.settings.cardioMin} min`}${c.needPhoto ? ' · ' + (c.photo ? '📸 photo added' : '📸 photo needed') : ''}</div></div>
        <div class="check ${c.done ? 'on' : ''}">${CHECK_SVG}</div>
      </div>
      <div class="bar"><i style="width:${c.frac * 100}%;background:var(--cardio)"></i></div>
      ${S.run && S.run.k === k ? runCard() : `
      ${isToday && !S.run ? `<button class="btn primary block" data-act="run-open" style="margin-top:12px">▶ Start cardio timer</button>
        <div class="muted tiny bold" style="margin:14px 2px 0">OR LOG IT YOURSELF</div>` : ''}
      <div class="grid2" style="margin-top:8px">
        <div class="field"><label>Type</label><select class="input" id="c-type">${CARDIO_TYPES.map(([n, i]) => `<option value="${n}" ${n === ui.cardioType ? 'selected' : ''}>${i} ${n}</option>`).join('')}</select></div>
        <div class="field"><label>Minutes</label><input class="input" id="c-min" inputmode="decimal" placeholder="${S.settings.cardioMin}"></div>
      </div>
      <div class="grid2">
        <div class="field"><label>Distance (${distU()})</label><input class="input" id="c-km" inputmode="decimal" placeholder="optional"></div>
        <div class="field"><label>Calories</label><input class="input" id="c-cal" inputmode="decimal" placeholder="auto"></div>
      </div>
      <div class="muted small" id="c-est" style="margin:-2px 2px 10px;line-height:1.5"></div>
      <button class="btn block" data-act="add-cardio">＋ Add cardio</button>`}
      <div class="cardio-list" style="margin-top:8px">${entries}</div>
      ${c.needPhoto && c.fitbit ? fitCardio(k, d, c) : c.needPhoto ? `<div class="row" style="margin-top:10px;gap:10px;align-items:center">
        ${d.proof.cardio ? `<img data-photo="${k}:cardio" style="width:56px;height:56px;object-fit:cover;border-radius:12px;flex:none" alt="">` : ''}
        <span class="muted tiny grow">${c.photo ? 'Cardio photo saved.' : 'Photo of the treadmill or machine screen, your watch summary, or you on your walk.'}</span>
        <button class="btn sm ${c.photo ? '' : 'primary'}" data-act="proof" data-kind="cardio" style="flex:none">${c.photo ? '📸 View' : '📸 Add photo'}</button>
      </div>` : ''}
    </div>`;

    // protein card
    const p = st.p;
    const fill = Math.min(1, p.n / p.g);
    const proteinCard = `<div class="card">
      <div class="task-head">
        <div class="task-icon" style="background:#39d98a33">🥤</div>
        <div class="grow"><div class="task-title">${p.hNeed ? 'Protein + heart rate' : 'Protein shake'}</div>
          <div class="muted small">${p.rest ? '😴 Rest day · optional · ' : ''}${p.n} / ${p.g} glass${p.g > 1 ? 'es' : ''}${S.settings.requireProof ? ' · ' + (p.photo ? '📸 photo added' : '📸 photo needed') : ''}${p.hNeed ? ' · ' + (p.heart ? '❤️ heart added' : '❤️ heart needed') : ''}</div></div>
        <div class="check ${p.done ? 'on' : ''}">${CHECK_SVG}</div>
      </div>
      <div class="glass-wrap">
        <button class="glass" data-act="protein-add" aria-label="Add a glass">${glassSvg(fill)}</button>
        <div class="grow">
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <button class="btn sm primary" data-act="protein-add">+ Glass</button>
            <button class="btn sm" data-act="protein-sub" ${p.n ? '' : 'disabled'}>−</button>
            ${S.settings.requireProof ? `<button class="btn sm" data-act="proof" data-kind="protein">${p.photo ? '📸 View photo' : '📸 Add photo'}</button>` : ''}
          </div>
          ${d.proof.protein ? `<img data-photo="${k}:protein" style="width:64px;height:64px;object-fit:cover;border-radius:12px;margin-top:10px" alt="">` : ''}
        </div>
      </div>
      ${p.hNeed ? `<div class="row hr-row" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line);gap:10px;align-items:center">
        ${d.proof.heart ? `<img data-photo="${k}:heart" style="width:56px;height:56px;object-fit:cover;border-radius:12px;flex:none" alt="">` : '<div style="font-size:28px;flex:none">❤️</div>'}
        <div class="grow"><div class="bold small">Whole-day heart rate</div>
          <div class="muted tiny" style="line-height:1.4">${p.heart ? (d.heart && d.heart.rest ? `Resting ${d.heart.rest} bpm${d.heart.min ? ` · low ${d.heart.min}` : ''}${d.heart.max ? ` · high ${d.heart.max}` : ''}` : d.heart && d.heart.pending ? 'Saved. Claude will read it when you\'re online.' : 'Screenshot saved.') : 'Screenshot of today\'s heart-rate graph in the Fitbit app. Upload it at night (~11 pm) so it covers the whole day.'}</div></div>
        <button class="btn sm ${p.heart ? '' : 'primary'}" data-act="proof" data-kind="heart" style="flex:none">${p.heart ? 'View' : '❤️ Add'}</button>
      </div>` : ''}
    </div>`;

    const rings = `<div class="rings"><svg viewBox="0 0 132 132">${ring(58, l.frac, '#4f8cff', 12)}${ring(43, c.frac, '#ff6b3d', 12)}${ring(28, p.frac, '#39d98a', 12)}</svg>
      <div class="center">${st.rested ? '😴' : st.full ? '🔥' : ''}</div></div>`;

    return `
      <div class="top">
        <div><div class="sub">${greet}</div><h1>${title}</h1></div>
        <button class="level-chip" data-act="goto" data-tab="streaks">${flame(perfect.cur)}<b>${perfect.cur}</b><span class="muted">·</span>Lv ${lv.lv}<span class="muted">·</span>🪙 ${coinState().bal}</button>
      </div>
      <div class="card hero">
        ${rings}
        <div class="legend grow">
          <div><i style="background:var(--lift)"></i>Lifting${l.done ? '<span class="ok">✓</span>' : ''}</div>
          <div><i style="background:var(--cardio)"></i>Cardio${c.done ? '<span class="ok">✓</span>' : ''}</div>
          <div><i style="background:var(--protein)"></i>${p.hNeed && !p.rest ? 'Protein + heart' : 'Protein'}${p.done ? '<span class="ok">✓</span>' : ''}</div>
          ${st.rested ? '<div class="day-done-banner">😴 Rest day: all three rest</div>' : st.full ? '<div class="day-done-banner">🔥 Day complete</div>' : `<div class="muted small" style="margin-top:8px">${3 - [l.done, c.done, p.done].filter(Boolean).length} left to close the day</div>`}
        </div>
      </div>
      <div class="h2"><span>${wdays[0] >= wkFrom() ? `This week <span class="muted small">· workout ${wnum || 1} of ${wt.train}</span>` : 'This week'}</span>${isToday ? '' : '<button class="btn sm" data-act="pick-date" data-k="' + todayKey() + '">Back to today</button>'}</div>
      <div class="muted tiny" style="margin:-4px 4px 8px">ℹ️ 1 week = 6 workouts. Rest days don't count, so a week can be longer than 7 days.</div>
      <div class="week" style="grid-template-columns:repeat(${wdays.length <= 9 ? wdays.length : Math.ceil(wdays.length / 2)},1fr)">${week}</div>
      ${punishCard(k)}
      ${isToday ? nightCard(st) : ''}
      ${isToday ? reportCardToday() + recapCard() : ''}
      ${isToday && backupDue() ? `<div class="card" style="margin-top:12px;border-color:#4f8cff66;background:linear-gradient(135deg,#4f8cff22,var(--card) 70%)">
        <div class="row"><div style="font-size:30px">☁️</div>
          <div class="grow"><div class="bold">Time to back up</div><div class="muted small">${backupAge()}. Save a copy to ${CLOUD}.</div></div></div>
        <div class="grid2" style="margin:12px 0 0"><button class="btn primary" data-act="backup-quick">☁️ Back up now</button><button class="btn" data-act="backup-later">Later</button></div>
      </div>` : ''}
      ${excuseCard(k)}
      <div class="h2">Lifting</div>${liftCard}
      <div class="h2">Cardio</div>${cardioCard}
      <div class="h2">Protein</div>${proteinCard}
      ${excuseFor(k) ? '' : `<button class="btn block exc-link" data-act="exc-new">🧾 Can't train? Add a genuine reason with proof</button>`}
    `;
  }
  function punishCard(k) {
    const pi = punishInfo(k);
    if (!pi) return '';
    const st = dayStatus(k), md = dateOf(pi.miss);
    const missTxt = `${DAYS[md.getDay()]} ${md.getDate()} ${MONTHS[md.getMonth()]}`;
    if (pi.state === 'done') return `<div class="card punish ok"><div class="row"><div style="font-size:30px">⚔️</div><div class="grow">
      <div class="bold">Punishment complete</div><div class="muted small">${missTxt} is forgiven. Your streak lives on.</div></div></div></div>`;
    if (pi.state === 'failed') return `<div class="card punish"><div class="row"><div style="font-size:30px">💔</div><div class="grow">
      <div class="bold">Punishment day missed</div><div class="muted small">The ${pi.streak}-day streak ended on ${missTxt}.</div></div></div></div>`;
    const item = (ok, txt) => `<div class="pun-item ${ok ? 'ok' : ''}"><span>${ok ? '✅' : '⬜'}</span><span>${txt}</span></div>`;
    const ex = st.l.rest ? null : S.workouts[st.l.id];
    return `<div class="card punish">
      <div class="row"><div style="font-size:34px">⚔️</div><div class="grow">
        <div class="bold" style="font-size:18px">Punishment day</div>
        <div class="small">You missed ${missTxt}. Complete everything today to save your <b>${pi.streak}-day streak</b>.</div></div></div>
      <div style="margin-top:10px">
        ${ex ? item(st.l.done, `${esc(ex.name)} with <b>×${S.settings.punishSetMult} sets</b> (${st.l.n}/${st.l.total} exercises) + gym photo`) : item(true, 'Rest day: no lifting')}
        ${item(st.c.done, `<b>${S.settings.punishCardioMin} min</b> cardio and ${S.settings.cardioCal} kcal (${Math.round(st.c.min)} min, ${Math.round(st.c.cal)} kcal)`)}
        ${item(st.p.done, 'Protein shake + photo')}
      </div>
      <div class="muted tiny" style="margin-top:8px">Miss today and the streak resets to 0 tonight.</div>
    </div>`;
  }
  function weekStats(ws) {
    const o = { workouts: 0, perfect: 0, cal: 0, vol: 0, prs: 0, any: false };
    const toKg = S.settings.unit === 'lb' ? 0.4536 : 1;
    o.days = wkDays(ws);
    for (const k of o.days) {
      const d = S.days[k];
      if (!d) continue;
      o.any = true;
      const st = dayStatus(k);
      if (st.l.done && !st.l.rest) o.workouts++;
      if (st.full) o.perfect++;
      o.cal += st.c.cal;
      o.prs += Object.keys(d.prs || {}).length;
      for (const id in d.log) o.vol += logVol(d.log[id]) * toKg;
    }
    return o;
  }
  function recapCard() {
    const thisWk = wkOf(todayKey());
    if (S.recapSeen === thisWk) return '';
    const last = wkOf(addDays(thisWk, -1)), a = weekStats(last), b = weekStats(wkOf(addDays(last, -1)));
    if (!a.any) return '';
    const row = (ico, label, v, pv, fmt) => {
      const dlt = v - pv, f = fmt || ((x) => Math.round(x).toLocaleString());
      return `<div class="recap-row"><span>${ico} ${label}</span><b>${f(v)}</b>
        <span class="${dlt > 0 ? 'up' : dlt < 0 ? 'down' : 'muted'}">${b.any ? (dlt > 0 ? '▲ ' + String(f(dlt)).split('/')[0] : dlt < 0 ? '▼ ' + String(f(-dlt)).split('/')[0] : '=') : ''}</span></div>`;
    };
    const verdict = a.perfect === a.days.length ? '🌟 A perfect week. Incredible.' : a.perfect >= 5 ? '💪 Strong week. Keep it rolling.' : a.workouts >= 4 ? '👍 Solid training. Close more full days this week.' : '🔄 New week, fresh start. You got this.';
    const ld = dateOf(last), le = dateOf(a.days[a.days.length - 1]);
    return `<div class="card recap">
      <div class="row"><div class="grow"><div class="muted tiny bold">WEEKLY RECAP · ${ld.getDate()} ${MONTHS[ld.getMonth()]} – ${le.getDate()} ${MONTHS[le.getMonth()]}</div>
        <div class="bold" style="font-size:17px;margin-top:4px">${verdict}</div></div></div>
      <div style="margin-top:10px">
        ${row('🏋️', 'Workouts', a.workouts, b.workouts)}
        ${row('🔥', 'Perfect days', a.perfect, b.perfect, (x) => x + '/' + a.days.length)}
        ${row('🏃', 'Cardio kcal', a.cal, b.cal)}
        ${row('⚖️', `Lifted (kg)`, a.vol, b.vol)}
        ${row('🏆', 'PRs', a.prs, b.prs)}
      </div>
      ${b.any ? '<div class="muted tiny" style="margin-top:6px">▲▼ compared with the week before</div>' : ''}
      <button class="btn block sm" data-act="recap-ok" style="margin-top:10px">Got it</button>
    </div>`;
  }
  function woChips(k) {
    const cur = plannedWo(k) || 'rest';
    const opts = S.order.filter((id) => S.workouts[id]).map((id) => [id, S.workouts[id].name.replace(/^Workout\s*/i, '') || id]).concat([['rest', 'Rest']]);
    return `<div class="chips">${opts.map(([id, nm]) =>
      `<button class="chip ${cur === id ? 'on' : ''}" data-act="set-wo" data-v="${id}">${esc(nm)}</button>`).join('')}</div>${S.days[k] && S.days[k].swap ? `<div class="muted tiny" style="margin-top:8px">🔄 Rest day swapped with ${DAYS[dateOf(S.days[k].swap).getDay()]}${S.days[k].swap >= todayKey() ? '. Pick the workout again to undo' : ''}</div>` : (flexOn(k) ? `<div class="muted tiny" style="margin-top:8px">Need a rest? Tap Rest: this workout moves to tomorrow and your plan shifts by a day. Up to ${flexMax()} rest days a week (1 week = 6 workouts).</div>` : `<div class="muted tiny" style="margin-top:8px">Skipping the gym? Tap Rest to move this week's rest day here.</div>`)}`;
  }
  function glassSvg(fill) {
    const top = 14, bot = 74, y = bot - (bot - top) * fill;
    return `<svg viewBox="0 0 62 80"><defs><clipPath id="gc"><path d="M8 8 L54 8 L49 76 L13 76 Z"/></clipPath></defs>
      <g clip-path="url(#gc)"><g class="liquid" style="transform:translateY(${y}px)">
        <path class="wave" d="M0 0 q10 -5 20 0 t20 0 t20 0 t20 0 t20 0 V90 H0 Z" fill="#c9a27a"/>
      </g></g>
      <path d="M8 8 L54 8 L49 76 L13 76 Z" fill="none" stroke="#9a9ab0" stroke-width="3" stroke-linejoin="round"/></svg>`;
  }

  // ---------- WORKOUT SHEET ----------
  const sheet = $('#sheet');
  function openWorkout() {
    const k = ui.date, id = plannedWo(k);
    if (!id) return;
    const w = S.workouts[id], d = day(k, true);
    const pun = !!punishInfo(k);
    // remember which exercises this day is judged on (before new log rows are added below)
    if (k >= todayKey() && !d.liftEnd) { d.exIds = w.exercises.map((e) => e.id); d.exWo = w.id; }
    else if (!d.exIds || d.exWo !== w.id) { d.exIds = dayExercises(k, w, d).map((e) => e.id); d.exWo = w.id; }
    // prepare session log from the plan
    w.exercises.forEach((e) => {
      if (d.log[e.id]) {
        // punishment day: make sure there are enough sets
        const l = d.log[e.id], last = l.sets[l.sets.length - 1] || {};
        while (pun && l.sets.length < punSets(e)) l.sets.push({ w: last.w || '', r: last.r || '', done: false });
        return;
      }
      const prev = lastSession(e.name, k);
      d.log[e.id] = { n: e.name, sets: Array.from({ length: pun ? punSets(e) : e.sets }, (_, i) => {
        const ps = prev ? prev.sets[Math.min(i, prev.sets.length - 1)] : null;
        return { w: ps && !isBW(e.name) ? ps.w : '', r: ps ? ps.r : '', done: false };
      }) };
    });
    save();
    ui.open = ui.open || (w.exercises.find((e) => !exDone(d, e)) || {}).id;
    renderSheet();
    sheet.classList.remove('hidden');
    sheet.scrollTop = 0;
  }
  function closeSheet() { sheet.classList.add('hidden'); stopTimer(); render(); }
  function lastSession(name, beforeKey) {
    const h = S.hist[exKey(name)] || [];
    for (let i = h.length - 1; i >= 0; i--) if (h[i].d < beforeKey) return h[i];
    return null;
  }
  function recordHist(e, k) {
    const d = S.days[k], l = d.log[e.id];
    l.n = e.name;
    const bw = isBW(e.name);
    const sets = l.sets.filter((s) => s.done).map((s) => { const w = bw ? 0 : num(s.w); return s.f ? { w, r: num(s.r), f: s.f } : { w, r: num(s.r) }; });
    const key = exKey(e.name);
    const h = (S.hist[key] = S.hist[key] || []).filter((x) => x.d !== k);
    if (sets.length) h.push({ d: k, sets });
    h.sort((a, b) => (a.d < b.d ? -1 : 1));
    S.hist[key] = h.slice(-150);
  }
  // ---- personal records ----
  const beats = (a, b) => a.w > b.w || (a.w === b.w && a.r > b.r);
  function topSet(sets) {
    let t = null;
    for (const x of sets) { const c = { w: num(x.w), r: num(x.r) }; if (!t || beats(c, t)) t = c; }
    return t;
  }
  function prevBest(name, k) {
    let b = null;
    for (const h of S.hist[exKey(name)] || []) if (h.d < k) { const t = topSet(h.sets); if (t && (!b || beats(t, b))) b = t; }
    return b;
  }
  // returns true when a new (or bigger) record was set just now
  function updatePR(e, k) {
    const d = S.days[k]; d.prs = d.prs || {};
    const pb = prevBest(e.name, k);
    const t = topSet((d.log[e.id] || { sets: [] }).sets.filter((x) => x.done));
    const old = d.prs[e.id];
    if (pb && t && t.w > 0 && beats(t, pb)) {
      d.prs[e.id] = { n: e.name, w: t.w, r: t.r };
      return !old || beats(t, old);
    }
    delete d.prs[e.id];
    return false;
  }
  function allPRs() {
    const out = [];
    for (const k of Object.keys(S.days).sort()) for (const id in S.days[k].prs || {}) { const p = S.days[k].prs[id]; out.push([k, p.n, p.w, p.r]); }
    return out;
  }
  // Double progression: add reps until every set hits the top of the range,
  // keep that for N sessions, then add weight and drop back to the bottom of the range.
  function recommend(e, k) {
    const hist = (S.hist[exKey(e.name)] || []).filter((h) => h.d < k && h.sets.length);
    if (!hist.length) return null;
    const last = hist[hist.length - 1], lt = topSet(last.sets);
    if (!lt || lt.w <= 0) return null;
    const N = Math.max(1, S.settings.progressSessions);
    const u0 = S.settings.unit, step = u0 === 'kg' ? (e.type === 'compound' ? 2.5 : 2) : 5;
    // how the sets felt (one tap after each set) adjusts the plan
    const feels = last.sets.map((x) => x.f).filter(Boolean), half = Math.ceil(last.sets.length / 2), minR0 = Math.min(...last.sets.map((x) => x.r));
    if (feels.length >= half && feels.every((f) => f === 'e') && minR0 >= e.repMin)
      return { kind: 'weight', w: +(lt.w + step).toFixed(2), r: e.repMin, why: `Every set felt easy last time at ${lt.w} ${u0}. Add ${step} ${u0}; start at ${e.repMin} reps.` };
    if (feels.filter((f) => f === 'h').length >= half && minR0 < e.repMin && lt.w - step > 0)
      return { kind: 'lighter', w: +(lt.w - step).toFixed(2), r: e.repMin, why: `Last time felt hard and some sets fell below ${e.repMin} reps. Drop ${step} ${u0}, get every set to ${e.repMin}+, then build back up.` };
    const hardTop = feels.filter((f) => f === 'h').length >= half;
    const atTop = (h) => { const t = topSet(h.sets); return t && t.w === lt.w && h.sets.every((x) => x.r >= e.repMax); };
    const recent = hist.slice(-N);
    const u = S.settings.unit;
    if (recent.length >= N && recent.every(atTop) && hardTop)
      return { kind: 'reps', w: lt.w, r: e.repMax, why: `You hit ${e.repMax} reps at ${lt.w} ${u}, but it felt hard. Repeat it once more until it feels good, then add weight.` };
    if (recent.length >= N && recent.every(atTop)) {
      const inc = u === 'kg' ? (e.type === 'compound' ? 2.5 : 2) : 5;
      return { kind: 'weight', w: +(lt.w + inc).toFixed(2), r: e.repMin,
        why: `You hit ${e.repMax}+ reps on every set at ${lt.w} ${u} for ${N} session${N === 1 ? '' : 's'}. Time to add ${inc} ${u} and start again at ${e.repMin} reps.` };
    }
    const minR = Math.min(...last.sets.map((x) => x.r));
    if (minR < e.repMax) {
      const target = Math.min(e.repMax, Math.max(minR + 1, e.repMin));
      const sessionsLeft = N - recent.filter(atTop).length;
      return { kind: 'reps', w: lt.w, r: target,
        why: `Last time your lowest set was ${minR} reps at ${lt.w} ${u}. Aim for ${target} on every set. Reach ${e.repMax} on all sets${sessionsLeft > 1 ? ` for ${N} sessions` : ''} to unlock a weight increase.` };
    }
    return null; // at the top but not for enough sessions yet: keep going as last time
  }
  function chartSvg(name, color) {
    const h = (S.hist[exKey(name)] || []).slice(-12).map((x) => ({ d: x.d, t: topSet(x.sets) })).filter((x) => x.t && x.t.w > 0);
    if (h.length < 2) return `<div class="tip">📈 Your strength chart appears after 2 sessions of this exercise.</div>`;
    const W = 300, H = 96, px = 14, py = 16;
    const ws = h.map((x) => x.t.w), lo = Math.min(...ws), hi = Math.max(...ws), span = hi - lo || 1;
    const X = (i) => px + (W - 2 * px) * i / (h.length - 1), Y = (w) => H - py - (H - 2 * py) * (w - lo) / span;
    let runMax = -1;
    const pts = h.map((x, i) => { const rec = x.t.w > runMax; runMax = Math.max(runMax, x.t.w); return { x: X(i), y: Y(x.t.w), rec: rec && i > 0 }; });
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1].x} ${H} L${pts[0].x} ${H} Z`;
    const u = S.settings.unit, last = h[h.length - 1].t, first = h[0].t;
    const diff = last.w - first.w;
    const fd = (k) => { const d = dateOf(k); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
    return `<div class="chart">
      <div class="row small" style="justify-content:space-between"><span class="bold">📈 Top set</span>
        <span class="${diff > 0 ? 'up' : 'muted'}">${diff > 0 ? '▲ +' + diff : diff < 0 ? '▼ ' + diff : '±0'} ${u} over ${h.length} sessions</span></div>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="chart-svg">
        <path d="${area}" fill="${color}22"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        ${pts.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${p.rec ? 4.5 : 3}" fill="${p.rec ? '#ffd23f' : color}"/>`).join('')}
      </svg>
      <div class="row tiny muted" style="justify-content:space-between"><span>${fd(h[0].d)} · ${first.w} ${u}</span><span>max ${hi} ${u}</span><span>${fd(h[h.length - 1].d)} · ${last.w} ${u}</span></div>
    </div>`;
  }
  // ---------- per-exercise progress (Progress tab) ----------
  const e1rm = (w, r) => (w > 0 && r > 0 ? (r === 1 ? w : w * (1 + r / 30)) : 0); // Epley
  const fmtN = (x) => (Math.round(x * 10) / 10).toLocaleString();
  function sessStats(x, m) {
    const sets = x.sets.map((s) => ({ w: num(s.w), r: num(s.r) }));
    return { d: x.d, sets, n: sets.length, t: topSet(sets) || { w: 0, r: 0 }, vol: sets.reduce((a, s) => a + s.w * s.r, 0) * (typeof m === 'number' ? m : 1),
      reps: sets.reduce((a, s) => a + s.r, 0), best: Math.max(0, ...sets.map((s) => s.r)), e1: Math.max(0, ...sets.map((s) => e1rm(s.w, s.r))) };
  }
  function progressHtml(e, color) {
    const u = S.settings.unit, k = ui.date;
    const all = (S.hist[exKey(e.name)] || []).filter((x) => x.sets && x.sets.length).map((x) => sessStats(x, loadMult(e.name)));
    if (!all.length) return `<div class="prog-empty">📈 Tick your first set and your progress starts here: best set, estimated max, volume and every session.</div>`;
    const bw = all.every((x) => x.sets.every((s) => !(s.w > 0)));
    const M = bw ? [['reps', 'Total reps', 'reps'], ['best', 'Best set', 'reps']] : [['e1', 'Est. max', u], ['top', 'Top weight', u], ['vol', 'Volume', u]];
    const m = M.find((x) => x[0] === ui.progM) || M[0];
    const val = (x) => ({ e1: x.e1, top: x.t.w, vol: x.vol, reps: x.reps, best: x.best })[m[0]];
    // running bests mark PR sessions
    let runE = 0, runB = 0;
    all.forEach((x) => { const v = bw ? x.best : x.e1; x.pr = v > (bw ? runB : runE) && (bw ? runB : runE) > 0; runE = Math.max(runE, x.e1); runB = Math.max(runB, x.best); });
    const last = all[all.length - 1], prev = all.length > 1 ? all[all.length - 2] : null;
    // today still in progress: don't call fewer sets a drop in volume
    const dd = S.days[k], partial = last.d === k && !(dd && dd.log[e.id] && exDone(dd, e)) && prev && last.n < prev.n;
    const bestSet = bw ? all.reduce((b, x) => (x.best > b.best ? x : b)) : all.reduce((b, x) => (x.e1 > b.e1 ? x : b));
    const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : 0);
    const chg = (a, b, unit) => { if (b == null) return ''; const dlt = a - b; return `<span class="${dlt > 0 ? 'up' : dlt < 0 ? 'down' : 'muted'}">${dlt > 0 ? '▲' : dlt < 0 ? '▼' : '='} ${dlt ? fmtN(Math.abs(dlt)) + (unit ? ' ' + unit : '') : 'same'}</span>`; };
    const fd = (kk) => { const d = dateOf(kk); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
    const setStr = (x) => x.sets.map((s) => (bw || !s.w ? `${s.r}` : `${fmtN(s.w)}×${s.r}`)).join(' · ');
    const tiles = bw ? [
      ['Best set', `${bestSet.best} reps`, fd(bestSet.d)],
      [partial ? 'Today so far' : 'Last session', `${last.reps} reps`, partial ? `${last.n} of ${prev.n} sets` : prev ? chg(last.reps, prev.reps) : `${last.n} sets`],
      ['Sessions', all.length, `since ${fd(all[0].d)}`]
    ] : [
      ['Best set', `${fmtN(bestSet.t.w)} × ${bestSet.t.r}`, fd(bestSet.d)],
      ['Est. max (1 rep)', `${fmtN(last.e1)} ${u}`, prev ? chg(last.e1, Math.max(...all.slice(0, -1).map((x) => x.e1)), u) + ' vs best' : 'from your best set'],
      [partial ? 'Volume so far' : 'Last volume', `${fmtN(last.vol)} ${u}`, partial ? `last time ${fmtN(prev.vol)}` : prev ? `${chg(last.vol, prev.vol, '')} ${prev.vol ? `(${pct(last.vol, prev.vol) > 0 ? '+' : ''}${pct(last.vol, prev.vol)}%)` : ''}` : `${last.n} sets`]
    ];
    // chart
    const h = all.slice(-16), W = 300, H = 110, px = 10, py = 14;
    let chart;
    if (h.length < 2) chart = `<div class="muted small" style="padding:14px 4px;text-align:center">One more session and your chart appears.</div>`;
    else {
      const vs = h.map(val), lo = Math.min(...vs), hi = Math.max(...vs), mid = (lo + hi) / 2;
      const half = Math.max((hi - lo) * 0.575, hi * 0.06, 0.5); // a floor so a tiny change doesn't fill the chart
      const y0 = Math.max(0, mid - half), y1 = mid + half;
      const X = (i) => px + ((W - 2 * px) * i) / (h.length - 1), Y = (v) => H - py - ((H - 2 * py) * (v - y0)) / (y1 - y0);
      const pts = h.map((x, i) => ({ x: X(i), y: Y(val(x)), pr: x.pr }));
      const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      chart = `<svg viewBox="0 0 ${W} ${H}" class="prog-svg" preserveAspectRatio="none">
        ${[0.25, 0.5, 0.75].map((f) => `<line x1="0" x2="${W}" y1="${py + (H - 2 * py) * f}" y2="${py + (H - 2 * py) * f}" class="prog-grid"/>`).join('')}
        <path d="${line} L${pts[pts.length - 1].x} ${H} L${pts[0].x} ${H} Z" fill="${color}22"/>
        <path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      </svg><div class="prog-dots">${pts.map((p) => `<i style="left:${(p.x / W) * 100}%;top:${(p.y / H) * 100}%;background:${p.pr ? '#ffd23f' : color}" class="${p.pr ? 'pr' : ''}"></i>`).join('')}</div>
      <div class="row tiny muted" style="justify-content:space-between"><span>${fd(h[0].d)}</span><span>low ${fmtN(lo)} · high ${fmtN(hi)} ${m[2]}</span><span>${fd(h[h.length - 1].d)}</span></div>`;
    }
    const rec = recommend(e, k);
    const today = all.find((x) => x.d === k), before = all.filter((x) => x.d < k).pop();
    const cmp = today && before ? `<div class="prog-cmp"><b>Today vs last time</b> (${fd(before.d)}):
        ${partial ? `${today.n} of ${before.n} sets so far · ` : ''}${bw ? `${today.reps} reps ${partial ? '' : chg(today.reps, before.reps)}` : `${partial ? '' : `volume ${fmtN(today.vol)} ${u} ${chg(today.vol, before.vol, u)} · `}top set ${fmtN(today.t.w)}×${today.t.r} <span class="muted">(was ${fmtN(before.t.w)}×${before.t.r})</span>`}</div>` : '';
    return `<div class="prog">
      <div class="prog-tiles">${tiles.map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('')}</div>
      ${cmp}
      <div class="chart prog-chart">
        <div class="seg sm prog-seg">${M.map(([v, l]) => `<button class="${m[0] === v ? 'on' : ''}" data-act="prog-m" data-v="${v}" data-ex="${e.id}">${l}</button>`).join('')}</div>
        <div class="prog-plot">${chart}</div>
        ${!bw && m[0] === 'e1' ? '<div class="muted tiny">Estimated max = what you could lift once, worked out from your best set. It rises when you add weight <i>or</i> reps.</div>' : ''}
        ${m[0] === 'vol' ? `<div class="muted tiny">Volume = weight × reps, added up over all sets.</div>` : ''}
      </div>
      ${rec ? `<div class="prog-next">🎯 <b>${all.some((x) => x.d === k) || k === todayKey() ? "Today's target" : 'Target'}:</b> ${rec.w} ${u} × ${rec.r} reps. <span class="muted">${rec.kind === 'weight' ? 'Time to add weight.' : rec.kind === 'lighter' ? 'A bit lighter, cleaner reps.' : 'Add reps first.'}</span></div>` : ''}
      ${bw ? '' : strengthHtml(e.name, Math.max(...all.map((x) => x.e1)))}
      <div class="prog-hist"><div class="row" style="justify-content:space-between;margin-bottom:4px"><span class="muted tiny bold">SESSIONS</span><button class="link-btn" data-act="records">🏆 All my records ›</button></div>
        ${all.slice(-8).reverse().map((x) => `<div class="prog-row ${x.d === k ? 'today' : ''}"><span class="pd">${x.d === k ? 'Today' : fd(x.d)}</span><span class="ps">${setStr(x)}</span><span class="pv">${x.pr ? '🏆 ' : ''}${bw ? x.reps + ' reps' : fmtN(x.vol)}</span></div>`).join('')}
        ${all.length > 8 ? `<div class="muted tiny" style="text-align:center;margin-top:4px">+ ${all.length - 8} earlier sessions</div>` : ''}
      </div></div>`;
  }
  // ---------- strength level (est. max vs bodyweight; rough guides from common strength tables) ----------
  const STD = { bench: [0.5, 0.75, 1, 1.5, 2], squat: [0.75, 1.25, 1.5, 2.25, 2.75], dead: [1, 1.5, 2, 2.5, 3], ohp: [0.35, 0.55, 0.75, 1, 1.35],
    row: [0.5, 0.75, 1, 1.5, 1.75], pulldown: [0.5, 0.75, 1, 1.3, 1.6], legpress: [1, 2, 2.75, 3.75, 4.75], curl: [0.2, 0.4, 0.6, 0.85, 1.15],
    dbbench: [0.2, 0.35, 0.5, 0.75, 1], dbsh: [0.15, 0.25, 0.35, 0.5, 0.7], thrust: [0.5, 1, 1.5, 2.25, 3], rdl: [0.75, 1.25, 1.5, 2, 2.5], front: [0.6, 1, 1.25, 1.75, 2.25] };
  const STD_UPPER = new Set(['bench', 'ohp', 'row', 'pulldown', 'curl', 'dbbench', 'dbsh']);
  const STD_NAME = { 'barbell bench press': ['bench', 1], 'close-grip bench press': ['bench', 0.9], 'incline barbell bench press': ['bench', 0.8], 'smith machine bench press': ['bench', 1],
    'barbell back squat': ['squat', 1], 'box squat': ['squat', 0.95], 'pause squat': ['squat', 0.9], 'front squat': ['front', 1], 'deadlift': ['dead', 1], 'sumo deadlift': ['dead', 1], 'trap bar deadlift': ['dead', 1.05],
    'romanian deadlift': ['rdl', 1], 'stiff-leg deadlift': ['rdl', 1], 'overhead press': ['ohp', 1], 'push press': ['ohp', 1.2], 'seated dumbbell shoulder press': ['dbsh', 1], 'arnold press': ['dbsh', 0.9],
    'barbell row': ['row', 1], 'pendlay row': ['row', 0.95], 'lat pulldown': ['pulldown', 1], 'leg press': ['legpress', 1], 'barbell curl': ['curl', 1], 'ez-bar curl': ['curl', 1],
    'dumbbell bench press': ['dbbench', 1], 'barbell hip thrust': ['thrust', 1] };
  const LEVELS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'];
  function strengthHtml(name, e1) {
    const m = STD_NAME[exKey(name)]; if (!m || !(e1 > 0)) return '';
    if (!S.settings.bodyWeight) return `<div class="prog-lvl muted small">💪 Add your bodyweight in <b>Plan → Daily goals</b> to see your strength level for this lift.</div>`;
    const [base, f] = m, female = bodyS().sex === 'f', sx = female ? (STD_UPPER.has(base) ? 0.6 : 0.75) : 1;
    const toKg = S.settings.unit === 'lb' ? 0.4536 : 1, bwU = S.settings.bodyWeight / toKg;
    const cut = STD[base].map((r) => r * f * sx * bwU); // in your unit
    const per = base === 'dbbench' || base === 'dbsh' ? ' per dumbbell' : '';
    let lv = -1; cut.forEach((c, i) => { if (e1 >= c) lv = i; });
    const pos = lv < 0 ? (e1 / cut[0]) * 20 : lv >= 4 ? 100 : 20 * (lv + 1) + 20 * ((e1 - cut[lv]) / (cut[lv + 1] - cut[lv])) - 20 + 20 * 0;
    const u = S.settings.unit, next = lv < 4 ? Math.ceil(cut[lv + 1]) : null;
    return `<div class="prog-lvl">
      <div class="row" style="justify-content:space-between"><span class="small"><b>${lv < 0 ? 'Getting started' : LEVELS[lv]}</b> <span class="muted">· ${(e1 / bwU).toFixed(2)}× bodyweight${per}</span></span>
        <span class="muted tiny">${next ? `${LEVELS[lv + 1]} at ${next} ${u}` : 'Top level'}</span></div>
      <div class="lvl-bar">${LEVELS.map((l) => `<span>${l.slice(0, 3)}</span>`).join('')}<i style="left:${Math.max(1, Math.min(99, pos))}%"></i></div>
      <div class="muted tiny">Estimated max vs ${female ? 'women' : 'men'} at your bodyweight. A rough guide from common strength tables.</div></div>`;
  }

  // ---------- all records ----------
  function recordsModal() {
    const u = S.settings.unit, fd = (kk) => { const d = dateOf(kk); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
    const rows = [];
    for (const [key, h] of Object.entries(S.hist || {})) {
      const lib = ExLib.find(key), name = lib ? lib.name : (Object.values(S.workouts).flatMap((w) => w.exercises).find((x) => exKey(x.name) === key) || { name: key.replace(/\b\w/g, (ch) => ch.toUpperCase()) }).name;
      const all = (h || []).filter((x) => x.sets && x.sets.length).map((x) => sessStats(x, loadMult(name))); if (!all.length) continue;
      const bw = all.every((x) => x.sets.every((st) => !(st.w > 0)));
      const best = (f) => all.reduce((b, x) => (f(x) > f(b) ? x : b));
      const be = best((x) => x.e1), bv = best((x) => x.vol), br = best((x) => x.best);
      const last = [be.d, bv.d, br.d].sort().pop();
      rows.push({ name, last, n: all.length, html: bw
        ? `<span><small>Most reps</small><b>${br.best}</b><em>${fd(br.d)}</em></span><span><small>Best session</small><b>${best((x) => x.reps).reps} reps</b><em>${fd(best((x) => x.reps).d)}</em></span><span><small>Sessions</small><b>${all.length}</b><em>&nbsp;</em></span>`
        : `<span><small>Best set</small><b>${fmtN(be.t.w)}×${be.t.r}</b><em>${fd(be.d)}</em></span><span><small>Est. max</small><b>${fmtN(be.e1)}</b><em>${u}</em></span><span><small>Best volume</small><b>${fmtN(bv.vol)}</b><em>${fd(bv.d)}</em></span>` });
    }
    rows.sort((a, b) => (a.last < b.last ? 1 : -1));
    const k = todayKey(), wk = addDays(k, -6);
    showModal(`<div class="row" style="justify-content:space-between"><h3 style="margin:0">🏆 My records</h3><button class="btn sm" data-act="close-modal">✕</button></div>
      <p class="muted small" style="margin:6px 0 12px">${rows.length} exercise${rows.length === 1 ? '' : 's'}, newest records first. Est. max = what you could lift once, from your best set.</p>
      ${rows.length ? rows.map((r) => `<div class="rec-row"><div class="row" style="justify-content:space-between"><b>${esc(r.name)}</b>${r.last >= wk ? '<span class="rec-new">NEW</span>' : `<span class="muted tiny">${r.n} sessions</span>`}</div><div class="rec-cells">${r.html}</div></div>`).join('') : '<div class="muted">Log a few sets and your records show up here.</div>'}`);
  }

  // ---------- workout summary ----------
  function sumStats(k) {
    const d = S.days[k], id = plannedWo(k), w = S.workouts[id];
    if (!d || !w) return null;
    const u = S.settings.unit, ex = [];
    let sets = 0, reps = 0, vol = 0;
    for (const e of w.exercises) {
      const l = d.log[e.id]; if (!l) continue;
      const done = l.sets.filter((x) => x.done).map((x) => ({ w: num(x.w), r: num(x.r) })); if (!done.length) continue;
      sets += done.length; done.forEach((x) => { reps += x.r; vol += x.w * x.r * loadMult(e.name); });
      ex.push({ name: e.name, top: topSet(done), n: done.length, pr: !!(d.prs && d.prs[e.id]) });
    }
    // last time this workout was finished
    let prev = null;
    for (const k2 of Object.keys(S.days).filter((x) => x < k).sort().reverse()) {
      if (plannedWo(k2) !== id || !liftProgress(k2).finished) continue;
      const d2 = S.days[k2]; let v2 = 0;
      for (const l of Object.values(d2.log)) v2 += logVol(l);
      prev = { k: k2, vol: v2 }; break;
    }
    const mins = d.liftStart ? Math.max(1, Math.round(((d.liftEnd || Date.now()) - d.liftStart) / 60000) + 2) : null;
    return { k, w, u, ex, sets, reps, vol, prev, mins, prs: ex.filter((x) => x.pr).length };
  }
  const HM_PAL = { base: '#2b2b3d', sil: '#1d1d2a', line: '#15151f', text: '#8d8da3' };
  function summaryModal(k, next) {
    const s = sumStats(k); if (!s) { if (next) next(); return; }
    ui.sumK = k; ui.sumNext = next || null;
    const map = window.Heat ? Heat.dayMapSvg(k) : null;
    const dv = s.prev && s.prev.vol ? Math.round(((s.vol - s.prev.vol) / s.prev.vol) * 100) : null;
    const fd = (kk) => { const d = dateOf(kk); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
    showModal(`<div class="sum">
      <div class="sum-head" style="background:linear-gradient(135deg, ${s.w.color}, ${s.w.color}88)"><div class="tiny bold" style="opacity:.85">WORKOUT DONE · ${fd(k).toUpperCase()}</div><h2 style="margin:2px 0 0">${esc(s.w.name)}</h2>${s.w.subtitle ? `<div class="small bold" style="opacity:.9">${esc(s.w.subtitle)}</div>` : ''}</div>
      <div class="sum-tiles">
        <div><b>${s.mins ? s.mins + ' min' : '—'}</b><span>time</span></div>
        <div><b>${Math.round(s.vol).toLocaleString()}</b><span>${s.u} lifted</span></div>
        <div><b>${s.sets}</b><span>sets · ${s.reps} reps</span></div>
        <div><b>${s.prs ? '🏆 ' + s.prs : '0'}</b><span>record${s.prs === 1 ? '' : 's'}</span></div>
      </div>
      ${dv !== null ? `<div class="sum-cmp ${dv >= 0 ? 'up' : 'down'}">${dv >= 0 ? '▲' : '▼'} ${Math.abs(dv)}% volume vs last ${esc(s.w.name)} (${fd(s.prev.k)})</div>` : ''}
      ${map ? `<div class="sum-map">${map.svg}<div class="muted tiny" style="text-align:center">${map.hit.length} muscles worked today</div></div>` : ''}
      <div class="sum-ex">${s.ex.map((x) => `<div><span>${x.pr ? '🏆 ' : ''}${esc(x.name)}</span><b>${x.top && x.top.w ? `${fmtN(x.top.w)}×${x.top.r}` : `${x.top ? x.top.r : 0} reps`}</b><em>${x.n} set${x.n === 1 ? '' : 's'}</em></div>`).join('')}</div>
      <div class="grid2" style="margin-top:12px"><button class="btn" data-act="sum-share">📤 Share</button><button class="btn primary" data-act="sum-next">${next ? 'Continue ›' : 'Done'}</button></div>
    </div>`);
  }
  async function shareSummary(k) {
    const s = sumStats(k); if (!s) return;
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), font = (wt, sz) => `${wt} ${sz}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#16162a'); g.addColorStop(1, '#0b0b12'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = s.w.color; roundRect(c, 60, 60, W - 120, 200, 36); c.fill();
    c.fillStyle = '#ffffffd0'; c.font = font(800, 30); c.fillText('LIFTSTREAK · WORKOUT DONE', 100, 120);
    c.fillStyle = '#fff'; let fs = 70; c.font = font(900, fs); while (c.measureText(s.w.name).width > 860 && fs > 40) c.font = font(900, fs -= 4); c.fillText(s.w.name, 100, 205);
    const d = dateOf(k); c.fillStyle = '#ffffffd0'; c.font = font(700, 30); c.fillText(`${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${S.profile.name ? ' · ' + S.profile.name : ''}`, 100, 245);
    const tiles = [[s.mins ? s.mins + ' min' : '—', 'time'], [Math.round(s.vol).toLocaleString() + ' ' + s.u, 'lifted'], [`${s.sets}`, `sets · ${s.reps} reps`], [`${s.prs}`, s.prs === 1 ? 'record' : 'records']];
    tiles.forEach(([v, l], i) => { const x = 60 + i * 245, y = 290; c.fillStyle = '#ffffff12'; roundRect(c, x, y, 225, 150, 26); c.fill(); c.fillStyle = '#f4f4f8'; c.font = font(900, v.length > 8 ? 40 : 50); c.fillText(v, x + 24, y + 78); c.fillStyle = '#8d8da3'; c.font = font(700, 24); c.fillText(l, x + 24, y + 120); });
    if (window.Heat) {
      const svg = Heat.dayMapSvg(k, HM_PAL).svg, img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      try { await img.decode(); c.drawImage(img, 40, 470, 520, 535); } catch (e) { /* no map */ }
    }
    c.font = font(800, 30); let y = 510;
    for (const x of s.ex.slice(0, 8)) {
      c.fillStyle = '#f4f4f8'; let nm = (x.pr ? '🏆 ' : '') + x.name; c.font = font(800, 28); while (c.measureText(nm).width > 440 && nm.length > 8) nm = nm.slice(0, -2); c.fillText(nm === (x.pr ? '🏆 ' : '') + x.name ? nm : nm + '…', 590, y);
      c.fillStyle = '#ffd23f'; c.font = font(800, 28); c.fillText(x.top && x.top.w ? `${fmtN(x.top.w)} × ${x.top.r}` : `${x.top ? x.top.r : 0} reps`, 590, y + 36);
      y += 92;
    }
    const dv = s.prev && s.prev.vol ? Math.round(((s.vol - s.prev.vol) / s.prev.vol) * 100) : null;
    if (dv !== null) { c.fillStyle = dv >= 0 ? '#39d98a' : '#ff4d6a'; c.font = font(800, 34); c.fillText(`${dv >= 0 ? '▲' : '▼'} ${Math.abs(dv)}% volume vs last time`, 70, 1110); }
    const st = allStreaks().perfect; if (st.cur > 0) { c.fillStyle = '#f4f4f8'; c.font = font(800, 34); c.fillText(`🔥 ${st.cur}-day streak`, 70, 1190); }
    c.fillStyle = '#8d8da3'; c.font = font(700, 28); c.fillText('Made with LiftStreak', 70, 1280);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png')), file = new File([blob], `liftstreak-workout-${k}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: `${s.w.name} done 💪` }); } catch (e) { /* cancelled */ } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); toast('💾', 'Summary image saved');
  }

  function renderSheet() {
    const k = ui.date, id = plannedWo(k);
    if (!id) { sheet.classList.add('hidden'); return; }
    const w = S.workouts[id], d = day(k, true), l = liftProgress(k);
    const sets = w.exercises.reduce((a, e) => a + (d.log[e.id] ? d.log[e.id].sets.length : e.sets), 0);
    sheet.innerHTML = `<div class="sheet-inner">
      <div class="sheet-top">
        <button class="btn sm" data-act="close-sheet">‹ Back</button>
        <span class="muted small bold">${l.n}/${l.total} done</span>
        <button class="btn sm" data-act="goto-plan">Edit plan</button>
      </div>
      <div class="wo-banner" style="background:linear-gradient(135deg, ${w.color}, ${w.color}88)">
        <h2>${esc(w.name)}</h2><div class="bold">${esc(w.subtitle || '')}</div>
        ${l.pun ? `<div class="pun-tag">⚔️ PUNISHMENT DAY · ×${S.settings.punishSetMult} sets</div>` : ''}
        <div class="meta"><span>🏋️ ${w.exercises.length} exercises</span><span>🔁 ${sets} sets</span><span>⏱ ~${l.pun ? 65 : 45} min</span></div>
        ${!w.exercises.length ? '' : l.finished ? `<button class="coach-go" data-act="summary">📋 Workout summary</button>` : `<button class="coach-go" data-act="coach">▶ Start coach</button>`}
      </div>
      ${S.settings.requireProof ? proofCard(k, 'gym') : ''}
      <details class="tip fold-tip"><summary>💡 How to train today</summary>Rest <b>${S.settings.restCompound}s</b> on compounds, <b>${S.settings.restIsolation}s</b> on isolation. Aim for <b>1–2 reps in reserve</b>. Hit the top of the rep range on every set → add weight next time. Tap <b>▶ Start coach</b> and it counts your reps and rest for you.</details>
      ${l.need ? routineCard('warm', k, w, d, false) : ''}
      <div id="ex-list" class="${l.need && !l.warm ? 'ex-locked' : ''}">${w.exercises.map((e, i) => exCard(e, i, d, k, w)).join('')}</div>
      ${l.need ? routineCard('stretch', k, w, d, !l.finished) : ''}
    </div>
    <div class="finish-bar">${finishBar(l)}</div>`;
    mountAnims(sheet); mountPhotos(sheet);
  }
  function finishBar(l) {
    if (l.need && !l.warm) return `<button class="btn primary block" data-act="routine" data-kind="warm">🔥 Start warm-up first</button>`;
    if (l.need && l.finished && !l.str) return `<button class="btn primary block" data-act="routine" data-kind="stretch">🧘 Finish with stretches</button>`;
    if (!l.finished) return `<button class="btn block" data-act="finish" style="opacity:.75">Tick every exercise to finish · ${l.n}/${l.total}</button>`;
    if (S.settings.requireProof && !l.photo) return `<button class="btn primary block" data-act="finish">📸 Finish: take gym photo</button>`;
    return `<button class="btn block" data-act="finish" style="background:var(--good);color:#06210f;border:0">✓ Workout complete</button>`;
  }
  function proofCard(k, kind) {
    const d = day(k) || { proof: {} };
    const has = !!d.proof[kind];
    const label = kind === 'gym' ? 'Gym check-in photo' : 'Protein shake photo';
    return `<div class="card" style="padding:12px"><div class="row">
      ${has ? `<img data-photo="${k}:${kind}" style="width:58px;height:58px;object-fit:cover;border-radius:12px" alt="">` : `<div class="task-icon" style="background:#ffd23f22">📸</div>`}
      <div class="grow"><div class="bold">${label}</div><div class="muted small">${has ? 'Proof saved for this day ✓' : 'Needed for the streak to count'}</div></div>
      <button class="btn sm ${has ? '' : 'primary'}" data-act="proof" data-kind="${kind}">${has ? 'View' : 'Add'}</button>
    </div></div>`;
  }
  const exTab = () => ui.exTab || 'form';
  function exTabBody(e, anim, w) {
    const t = exTab();
    if (t === 'mus') return musclesHtml(e.name, anim) + `<div class="muted tiny" style="margin:2px 2px 0">Red = main muscles, orange = helpers. The labels on the figure glow as each muscle works.</div>`;
    if (t === 'prog') return progressHtml(e, w.color);
    return postureHtml(e, true);
  }
  function exCard(e, i, d, k, w) {
    const log = d.log[e.id] || { sets: [] };
    const done = exDone(d, e);
    const open = ui.open === e.id;
    const prev = lastSession(e.name, k);
    const nDone = log.sets.filter((s) => s.done).length;
    const anim = animFor(e);
    const u = S.settings.unit;
    let hint = '';
    const rec = recommend(e, k);
    const rs = (d.recs || {})[e.id];
    if (rec && !rs && !log.sets.every((x) => x.done)) {
      hint = `<div class="rec">
        <div class="row" style="gap:10px"><div style="font-size:24px">${rec.kind === 'weight' ? '⬆️' : rec.kind === 'lighter' ? '⬇️' : '🎯'}</div>
          <div class="grow"><div class="muted tiny bold">RECOMMENDED TODAY</div><div class="bold" style="font-size:17px">${rec.w} ${u} × ${rec.r} reps</div></div></div>
        <div class="muted small" style="margin-top:6px">${rec.why}</div>
        <div class="grid2" style="margin:10px 0 0"><button class="btn sm primary" data-act="rec-apply" data-ex="${e.id}">Apply to my sets</button><button class="btn sm" data-act="rec-skip" data-ex="${e.id}">Not today</button></div>
      </div>`;
    } else if (rs === 'applied') hint = `<div class="pr-hint">✓ Recommendation applied</div>`;
    const bwEx = isBW(e.name);
    const rows = log.sets.map((s, si) => {
      const ps = prev && prev.sets[si];
      return `<tr class="${s.done ? 'done' : ''}">
        <td class="n">${si + 1}${s.done && s.f ? `<span class="feel-dot">${FEEL[s.f][0]}</span>` : ''}</td>
        <td class="prev">${ps ? (bwEx || !(ps.w > 0) ? `${ps.r} reps` : `${ps.w}×${ps.r}`) : '—'}</td>
        ${bwEx ? '' : `<td><input class="input" inputmode="decimal" data-set="w" data-ex="${e.id}" data-i="${si}" value="${esc(s.w)}" placeholder="${isPairDB(e.name) ? 'each' : u}"></td>`}
        <td><input class="input" inputmode="numeric" data-set="r" data-ex="${e.id}" data-i="${si}" value="${esc(s.r)}" placeholder="${e.repMin}-${e.repMax}"></td>
        <td><button class="check ${s.done ? 'on' : ''}" data-act="tick-set" data-ex="${e.id}" data-i="${si}">${CHECK_SVG}</button></td>
      </tr>`;
    }).join('');
    return `<div class="card ex ${done ? 'done' : ''} ${open ? 'open' : ''}" id="ex-${e.id}">
      <div class="ex-head" data-act="toggle-ex" data-ex="${e.id}">
        <div class="ex-thumb" data-anim="${anim}" data-color="${w.color}"></div>
        <div class="grow">
          <div class="ex-name">${esc(e.name)}${d.prs && d.prs[e.id] ? ' 🏆' : ''}</div>
          <div class="muted small">${log.sets.length || e.sets} × ${e.repMin}–${e.repMax} · ${e.type}</div>
          <div class="muted tiny" style="margin-top:3px">${nDone}/${log.sets.length} sets</div>
        </div>
        <button class="check ${done ? 'on' : ''}" data-act="tick-ex" data-ex="${e.id}">${CHECK_SVG}</button>
      </div>
      <div class="ex-body">
        ${open ? `<div class="ex-big" data-anim="${anim}" data-color="${w.color}" data-mus="${esc(e.name)}" data-bar></div>
        <div class="seg" data-ex="${e.id}">${[['form', '🧍 Form'], ['mus', '💪 Muscles'], ['prog', '📈 Progress']].map(([v, l]) => `<button class="${exTab() === v ? 'on' : ''}" data-act="ex-tab" data-v="${v}">${l}</button>`).join('')}</div>
        <div class="seg-body">${exTabBody(e, anim, w)}</div>
        <button class="btn primary block coach-btn" data-act="coach" data-ex="${e.id}">▶ Coach me through this</button>` : ''}
        ${e.notes ? `<div class="tip">${esc(e.notes)}</div>` : ''}
        ${feelAsk(e, log)}
        <table class="sets"><thead><tr><th>Set</th><th>Last</th>${bwEx ? '' : `<th>${isPairDB(e.name) ? `${u} each` : u}</th>`}<th>${bwEx ? 'Reps · bodyweight' : 'Reps'}</th><th>Done</th></tr></thead><tbody>${rows}</tbody></table>
        ${hint}
        ${d.prs && d.prs[e.id] ? `<div class="pr-hint" style="color:var(--yellow)">🏆 PR today: ${d.prs[e.id].w} ${u} × ${d.prs[e.id].r}</div>` : ''}
        <div class="ex-actions">
          <button class="btn sm" data-act="add-set" data-ex="${e.id}">+ Set</button>
          <button class="btn sm" data-act="rm-set" data-ex="${e.id}" ${log.sets.length > 1 ? '' : 'disabled'}>− Set</button>
          <span class="grow"></span>
          <button class="btn sm" data-act="edit-ex" data-wo="${w.id}" data-ex="${e.id}">✎ Edit</button>
        </div>
      </div>
    </div>`;
  }
  // ---------- how a set felt ----------
  const FEEL = { e: ['😌', 'Easy'], g: ['👍', 'Good'], h: ['🥵', 'Hard'] };
  function feelAsk(e, log) {
    let i = -1; log.sets.forEach((x, j) => { if (x.done) i = j; });
    if (i < 0 || log.sets[i].f) return '';
    return `<div class="feel"><span>How did set ${i + 1} feel?</span>${Object.entries(FEEL).map(([v, [ic, l]]) => `<button data-act="feel" data-ex="${e.id}" data-i="${i}" data-v="${v}">${ic} ${l}</button>`).join('')}</div>`;
  }
  function setFeel(eid, i, v) {
    const k = ui.date, d = day(k, true), l = d.log[eid], w = S.workouts[plannedWo(k)], e = w && w.exercises.find((x) => x.id === eid);
    if (!l || !l.sets[i] || !e) return;
    l.sets[i].f = l.sets[i].f === v ? undefined : v;
    recordHist(e, k); save();
  }
  function refreshEx(eid) {
    const k = ui.date, id = plannedWo(k), w = S.workouts[id], d = day(k, true);
    const i = w.exercises.findIndex((e) => e.id === eid);
    const node = $('#ex-' + eid);
    if (!node || i < 0) return renderSheet();
    const tmp = document.createElement('div');
    tmp.innerHTML = exCard(w.exercises[i], i, d, k, w);
    node.replaceWith(tmp.firstElementChild);
    mountAnims(sheet);
    // header counter + finish bar
    const l = liftProgress(k);
    const cnt = $('.sheet-top .muted', sheet); if (cnt) cnt.textContent = `${l.n}/${l.total} done`;
    const fb = $('.finish-bar', sheet);
    if (fb) fb.innerHTML = finishBar(l);
  }
  function afterSetChange(e, wasDone) {
    const k = ui.date, w = S.workouts[plannedWo(k)], d = day(k, true);
    const goalBefore = window.Heat && Heat.weekGoal().all;
    if (!d.liftStart && (d.log[e.id] || { sets: [] }).sets.some((x) => x.done)) d.liftStart = Date.now();
    recordHist(e, k);
    ver++; // so weekly-goal totals see the new set
    if (window.Heat && !goalBefore && k >= Heat.weekGoal().from && Heat.weekGoal().all) setTimeout(() => { toast('🧩', 'Full-body week! Every muscle group hit · +25 🪙'); confetti(true); }, 1200);
    if (updatePR(e, k)) {
      const p = d.prs[e.id];
      toast('🏆', `New PR: ${e.name} ${p.w} ${S.settings.unit} × ${p.r}`);
      confetti(true);
    }
    const nowDone = exDone(d, e);
    if (nowDone && !wasDone) {
      const next = w.exercises.find((x) => !exDone(d, x));
      ui.open = next ? next.id : null;
      if (liftProgress(k).finished) {
        const before = snapshot();
        d.liftEnd = Date.now(); d.exIds = w.exercises.map((x) => x.id); d.exWo = w.id;
        save(); stopTimer();
        renderSheet();
        const next = () => {
          if (warmNeeded(k) && !d.stretch) { toast('🧘', 'All lifts done! Now a quick stretch'); setTimeout(() => openRoutine('stretch'), 600); }
          else if (!d.proof.gym && S.settings.requireProof) { toast('📸', 'All exercises done! Take your gym photo to finish.'); openProof('gym'); }
          else celebrate(before);
        };
        setTimeout(() => summaryModal(k, next), 300);
        return;
      }
      save();
      const prevOpen = e.id;
      refreshEx(prevOpen);
      if (next) { refreshEx(next.id); setTimeout(() => { const n = $('#ex-' + next.id); n && n.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120); }
      return;
    }
    save();
    refreshEx(e.id);
  }

  // ---------- CARDIO: types, estimates, timer, intervals, progress ----------
  // [name, icon, MET]; kcal = MET × bodyweight (kg) × hours
  const CARDIO_TYPES = [
    ['Walk', '🚶', 3.5], ['Brisk walk', '🚶', 4.3], ['Incline walk', '⛰️', 6], ['Walk + Jog', '🏃', 5.5], ['Jog', '🏃', 7], ['Run', '💨', 9.8],
    ['Bike', '🚴', 6.8], ['Stairs', '🪜', 8.8], ['Elliptical', '〰️', 5], ['Rowing', '🚣', 7], ['Swim', '🏊', 6], ['Other', '❤️', 5]
  ];
  const cType = (n) => CARDIO_TYPES.find((x) => x[0] === n) || CARDIO_TYPES[CARDIO_TYPES.length - 1];
  const bwKg = () => S.settings.bodyWeight || 75;
  const kcalFor = (type, min) => Math.round(cType(type)[2] * bwKg() * min / 60);
  const isMi = () => S.settings.unit === 'lb';
  const distU = () => (isMi() ? 'mi' : 'km');
  const toDist = (km) => (isMi() ? km / 1.609344 : km);
  const fromDist = (v) => (isMi() ? v * 1.609344 : v);
  // metric everywhere: under 1 km shows metres
  const fmtDist = (km) => (km > 0 && km < 1 ? `${Math.round(km * 1000)} m` : `${Math.round(toDist(km) * 100) / 100} ${distU()}`);
  // Fitbit pace as min:ss per km (older saves may hold the screenshot's text, e.g. 12'32" /mi)
  function paceKm(h) {
    if (!h) return '';
    let sec = h.paceSec;
    if (!(sec > 0) && h.pace) {
      const m = String(h.pace).match(/(\d+)\s*(?:'|:|′|min)\s*(\d{1,2})?/), mi = /mi|mile/i.test(h.pace);
      if (m) sec = (+m[1] * 60 + (+m[2] || 0)) / (mi ? 1.609344 : 1);
    }
    if (!(sec > 0) && h.dur && h.km) sec = (h.dur * 60) / h.km;
    if (!(sec > 0)) return '';
    const mm = Math.floor(sec / 60), ss = Math.round(sec % 60);
    return ss === 60 ? `${mm + 1}:00 /km` : `${mm}:${pad(ss)} /km`;
  }
  const fmtClock = (sec) => { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };
  const fmtPace = (min, km) => { if (!min || !km) return ''; const p = min / toDist(km); let m = Math.floor(p), s = Math.round((p - m) * 60); if (s === 60) { m++; s = 0; } return `${m}:${pad(s)} /${distU()}`; };

  // walk-to-run plan: [jog seconds, walk seconds, rounds]; 3 sessions per level
  const WR_PLAN = [[60, 120, 7], [90, 120, 6], [120, 120, 5], [180, 90, 5], [300, 120, 3], [480, 120, 2], [600, 60, 2], [1200, 0, 1]];
  function cardioPresets() {
    const w = S.wr || { lv: 0, done: 0 }, [j, wk, n] = WR_PLAN[w.lv];
    const wr = [['Warm-up walk', 180]];
    for (let i = 0; i < n; i++) { wr.push(['Jog', j]); if (wk) wr.push(['Walk', wk]); }
    wr.push(['Cool-down walk', 120]);
    const list = [
      { id: 'steady', name: 'Steady', ds: 'Just a timer, counting up to your goal', segs: null },
      { id: 'wj12', name: 'Walk/Jog 1:2', ds: 'Jog 1 min, walk 2 min, repeat', type: 'Walk + Jog', segs: [['Jog', 60], ['Walk', 120]], loop: true },
      { id: 'wj21', name: 'Walk/Jog 2:1', ds: 'Jog 2 min, walk 1 min, repeat', type: 'Walk + Jog', segs: [['Jog', 120], ['Walk', 60]], loop: true },
      { id: 'rw', name: 'Run 30 s / Walk 90 s', ds: 'Short fast bursts, repeat', type: 'Walk + Jog', segs: [['Run', 30], ['Walk', 90]], loop: true },
      { id: 'hiit', name: 'HIIT 30/30', ds: '30 s hard, 30 s easy, repeat (any machine)', type: 'Bike', segs: [['Hard', 30], ['Easy', 30]], loop: true },
      { id: 'incline', name: 'Incline walk 12-3-30', ds: 'Treadmill at 12% incline, 3 mph (4.8 km/h), 30 min', type: 'Incline walk', segs: [['Incline walk', 1800]] },
      { id: 'wr', name: `Walk-to-Run · level ${w.lv + 1}/${WR_PLAN.length}`, ds: w.grad ? 'Plan complete! Keep it up: 20 min non-stop' : `Warm-up, then ${wk ? `jog ${fmtClock(j)} / walk ${fmtClock(wk)} × ${n}` : `jog ${fmtClock(j)} non-stop`}, cool-down · ${w.done}/3 done at this level`, type: 'Walk + Jog', segs: wr, plan: true }
    ];
    list.forEach((p) => { p.total = p.segs ? p.segs.reduce((a, s) => a + s[1], 0) : 0; });
    return list;
  }
  function phaseAt(p, sec) {
    if (!p || !p.segs) return null;
    if (!p.loop && sec >= p.total) return { idx: -1, done: true };
    let t = p.loop ? sec % p.total : sec;
    const round = p.loop ? Math.floor(sec / p.total) : 0;
    for (let i = 0; i < p.segs.length; i++) {
      if (t < p.segs[i][1]) {
        const nx = p.segs[i + 1] || (p.loop ? p.segs[0] : null);
        return { idx: i + round * p.segs.length, label: p.segs[i][0], left: p.segs[i][1] - t, next: nx ? `${nx[0]} ${fmtClock(nx[1])}` : 'finish' };
      }
      t -= p.segs[i][1];
    }
    return { idx: -1, done: true };
  }
  const runElapsed = () => { const r = S.run; return r ? ((r.pausedAt || Date.now()) - r.start - r.paused) / 1000 : 0; };
  const runPreset = () => (S.run && cardioPresets().find((p) => p.id === S.run.preset)) || null;

  let wakeLock = null;
  async function keepAwake(on) {
    try {
      if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
      if (!on && wakeLock) { const w = wakeLock; wakeLock = null; await w.release(); }
    } catch (e) { wakeLock = null; }
  }
  let runIv = null;
  function startRunTick() { if (!runIv) runIv = setInterval(runTick, 500); runTick(); }
  function runTick() {
    const r = S.run;
    if (!r) { clearInterval(runIv); runIv = null; const pl = $('#runpill'); if (pl) pl.remove(); return; }
    const sec = runElapsed(), p = runPreset(), ph = phaseAt(p, sec), goal = ui.runGoalMin || S.settings.cardioMin;
    if (!r.pausedAt) {
      if (ph && ui.runIdx !== undefined && ph.idx !== ui.runIdx) { beep(); if (ph.done) toast('🏁', 'Session complete! Tap Finish to save it'); }
      if (ui.runGoal === false && sec >= goal * 60) { beep(); toast('🎯', `${goal} minutes done!`); }
    }
    if (ph) ui.runIdx = ph.idx;
    ui.runGoal = sec >= goal * 60;
    const clock = $('#run-clock');
    if (clock) {
      clock.textContent = fmtClock(sec);
      const live = kcalFor(r.type, sec / 60), dayCal = cardioTotals(r.k, false).cal;
      $('#run-phase').innerHTML = ph ? (ph.done ? '🏁 <b>Session complete.</b> Tap Finish to save it.'
        : `<span class="ph ${/walk|easy/i.test(ph.label) ? 'easy' : 'hard'}">${esc(ph.label)}</span> <b>${fmtClock(ph.left)}</b> left · next ${esc(ph.next)}`)
        : sec < goal * 60 ? `🎯 <b>${fmtClock(goal * 60 - sec)}</b> to your ${goal}-minute goal` : `🎯 <b>${goal}-minute goal reached!</b> Keep going or tap Finish.`;
      const frac = p && p.segs && !p.loop ? sec / p.total : sec / (goal * 60);
      $('#run-bar').style.width = Math.min(100, frac * 100) + '%';
      $('#run-info').innerHTML = `≈ <b>${live} kcal</b> this session · ${Math.round(dayCal + live)} / ${S.settings.cardioCal} kcal today${r.pausedAt ? ' · <b>paused</b>' : ''}`;
    }
    let pill = $('#runpill');
    if (clock) { if (pill) pill.remove(); return; }
    if (!pill) { pill = document.createElement('button'); pill.id = 'runpill'; pill.className = 'runpill'; pill.dataset.act = 'run-goto'; document.body.appendChild(pill); }
    pill.innerHTML = `${cType(r.type)[1]} ${ph && !ph.done ? `${esc(ph.label)} ${fmtClock(ph.left)} · ` : ''}<b>${fmtClock(sec)}</b>${r.pausedAt ? ' ⏸' : ''}`;
  }
  function runCard() {
    const r = S.run, p = runPreset();
    ui.runGoalMin = dayStatus(r.k).c.pun ? S.settings.punishCardioMin : S.settings.cardioMin;
    return `<div class="run ${r.pausedAt ? 'paused' : ''}">
      <div class="muted tiny bold">${cType(r.type)[1]} ${esc(r.type.toUpperCase())}${p && p.segs ? ' · ' + esc(p.name.toUpperCase()) : ''}</div>
      <div class="run-clock" id="run-clock">${fmtClock(runElapsed())}</div>
      <div class="run-phase" id="run-phase"></div>
      <div class="bar" style="margin:10px 0 6px"><i id="run-bar" style="width:0;background:var(--cardio)"></i></div>
      <div class="muted small" id="run-info"></div>
      <div class="row" style="margin-top:12px;gap:8px">
        ${r.pausedAt ? '<button class="btn primary grow" data-act="run-resume">▶ Resume</button>' : '<button class="btn grow" data-act="run-pause">⏸ Pause</button>'}
        <button class="btn primary grow" data-act="run-finish">■ Finish</button>
        <button class="btn" data-act="run-cancel" aria-label="Discard">✕</button>
      </div></div>`;
  }
  function runModal() {
    ui.runType = ui.runType || ui.cardioType || 'Walk + Jog';
    ui.runPreset = ui.runPreset || 'steady';
    showModal(`<h3>▶ Start cardio</h3>
      <div class="muted tiny bold" style="margin:0 2px 6px">TYPE</div>
      <div class="chips" style="margin:0 0 14px">${CARDIO_TYPES.map(([n, i]) => `<button class="chip ${n === ui.runType ? 'on' : ''}" data-act="run-type" data-v="${n}">${i} ${n}</button>`).join('')}</div>
      <div class="muted tiny bold" style="margin:0 2px 6px">SESSION</div>
      <div class="presets">${cardioPresets().map((p) => `<button class="preset ${p.id === ui.runPreset ? 'on' : ''}" data-act="run-preset" data-id="${p.id}"><b>${esc(p.name)}</b><span>${esc(p.ds)}</span></button>`).join('')}</div>
      <p class="muted tiny" style="line-height:1.5">The timer keeps counting if you lock your phone or switch apps. Interval beeps play while LiftStreak is on screen, and the screen is kept awake while the timer runs.</p>
      <button class="btn primary block" data-act="run-start">Start</button>
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Cancel</button>`);
  }
  function runSaveModal() {
    const r = S.run, sec = runElapsed(), min = Math.round(sec / 6) / 10;
    showModal(`<h3>🏁 Save cardio</h3>
      <p class="muted" style="margin-top:-6px">${cType(r.type)[1]} ${esc(r.type)} · ${fmtClock(sec)}</p>
      <div class="grid2"><div class="field"><label>Minutes</label><input class="input" id="rs-min" inputmode="decimal" value="${min}"></div>
        <div class="field"><label>Distance (${distU()})</label><input class="input" id="rs-km" inputmode="decimal" placeholder="optional"></div></div>
      <div class="field"><label>Calories</label><input class="input" id="rs-cal" inputmode="decimal" value="${kcalFor(r.type, min)}"></div>
      <p class="muted tiny" style="margin-top:-4px">Estimated from the type, time and your bodyweight. If your watch or the machine shows calories, type that number instead.</p>
      <button class="btn primary block" data-act="run-save">Save</button>
      <button class="btn block" data-act="run-resume" style="margin-top:8px">Keep going</button>`);
    $('#rs-min').oninput = () => { $('#rs-cal').value = kcalFor(r.type, num($('#rs-min').value)); };
  }
  function wrProgress() {
    const w = (S.wr = S.wr || { lv: 0, done: 0 });
    if (w.grad) return;
    w.done++;
    let msg = ['🏁', `Walk-to-Run: ${w.done}/3 sessions at level ${w.lv + 1}`];
    if (w.done >= 3) {
      if (w.lv < WR_PLAN.length - 1) { w.lv++; w.done = 0; msg = ['🏁', `Walk-to-Run: level ${w.lv + 1} unlocked!`]; }
      else { w.grad = true; msg = ['🎓', 'Walk-to-Run complete: 20 minutes non-stop!']; }
    }
    setTimeout(() => toast(msg[0], msg[1]), 1400);
  }
  function cardioPhotoNudge(k) {
    const c = cardioTotals(k);
    if (c.met && !c.photo) setTimeout(() => toast('📸', 'Cardio goal reached! Add a cardio photo to tick it off'), 900);
  }
  function updateEst() {
    const n = $('#c-est'); if (!n) return;
    const type = $('#c-type').value, min = num($('#c-min').value), km = fromDist(num($('#c-km').value));
    const parts = [];
    if (min) parts.push(`≈ <b>${kcalFor(type, min)} kcal</b> estimated${S.settings.bodyWeight ? '' : ' (add your bodyweight in Plan → Daily goals for a better estimate)'}`);
    if (min && km) parts.push(`pace <b>${fmtPace(min, km)}</b>`);
    n.innerHTML = parts.join(' · ');
    $('#c-cal').placeholder = min ? kcalFor(type, min) : 'auto';
  }
  function cardioStats() {
    const r = { n: 0, min: 0, cal: 0, km: 0, longest: null, farthest: null, fastest: null, bestDay: null, bestWeek: null, weeks: {} };
    for (const k in S.days) {
      const d = S.days[k];
      if (!d.cardio || !d.cardio.length) continue;
      let dayCal = 0;
      const wk = wkOf(k), w = (r.weeks[wk] = r.weeks[wk] || { cal: 0, min: 0, km: 0 });
      for (const c of d.cardio) {
        const min = num(c.min), cal = num(c.cal), km = num(c.km);
        r.n++; r.min += min; r.cal += cal; r.km += km; dayCal += cal;
        w.cal += cal; w.min += min; w.km += km;
        if (!r.longest || min > r.longest[1]) r.longest = [k, min];
        if (km && (!r.farthest || km > r.farthest[1])) r.farthest = [k, km];
        if (km >= 1 && min && (!r.fastest || min / km < r.fastest[1])) r.fastest = [k, min / km, min, km];
      }
      if (!r.bestDay || dayCal > r.bestDay[1]) r.bestDay = [k, dayCal];
    }
    for (const wk in r.weeks) if (!r.bestWeek || r.weeks[wk].cal > r.bestWeek[1]) r.bestWeek = [wk, r.weeks[wk].cal];
    return r;
  }
  function cardioProgress() {
    const cs = cardioStats();
    if (!cs.n) return '';
    const stat = ui.cStat || 'cal';
    const weeks = wkBack(8).map((w) => { const v = cs.weeks[w] || {}; return [w, stat === 'km' ? toDist(v.km || 0) : v[stat] || 0]; });
    const goal = stat === 'cal' ? S.settings.cardioCal * wkDays(todayKey()).length : stat === 'min' ? S.settings.cardioMin * wkDays(todayKey()).length : 0;
    const max = Math.max(goal, ...weeks.map((w) => w[1]), 1) * 1.15;
    const W = 320, H = 140, bw = 26, gap = (W - 8 * bw) / 8, base = H - 18, sc = (v) => (v / max) * (base - 14);
    const fmtV = (v) => (stat === 'km' ? Math.round(v * 10) / 10 : Math.round(v));
    const bars = weeks.map(([w, v], i) => {
      const h = sc(v), x = gap / 2 + i * (bw + gap), d = dateOf(w);
      return `<rect x="${x}" y="${base - h}" width="${bw}" height="${v ? Math.max(h, 2) : 0}" rx="5" style="fill:${i === 7 ? 'var(--cardio)' : '#ff6b3d77'}"/>` +
        (v ? `<text x="${x + bw / 2}" y="${base - h - 4}" text-anchor="middle" class="cv">${fmtV(v)}</text>` : '') +
        `<text x="${x + bw / 2}" y="${H - 3}" text-anchor="middle" class="cl">${d.getDate()} ${MONTHS[d.getMonth()]}</text>`;
    }).join('');
    const gl = goal ? `<line x1="0" x2="${W}" y1="${base - sc(goal)}" y2="${base - sc(goal)}" class="cg"/>` : '';
    const when = (k) => { const d = dateOf(k); return `<span class="muted tiny">${d.getDate()} ${MONTHS[d.getMonth()]}</span>`; };
    const row = (ico, nm, val, k) => `<div class="entry"><span>${ico} ${nm}</span><span><b>${val}</b> ${k ? when(k) : ''}</span></div>`;
    const w = S.wr;
    return `<div class="h2">🏃 Cardio progress</div>
      <div class="card">
        <div class="chips" style="margin:0 0 10px">${[['cal', 'kcal'], ['min', 'minutes'], ['km', distU()]].map(([v, l]) => `<button class="chip ${stat === v ? 'on' : ''}" data-act="cstat" data-v="${v}">${l}</button>`).join('')}<span class="muted tiny" style="align-self:center">per week${goal ? ` · <span style="color:#ffd23f">- - goal ${goal}</span>` : ''}</span></div>
        <svg class="cchart" viewBox="0 0 ${W} ${H}">${gl}${bars}</svg>
        <div class="cstats">
          <div><b>${cs.n}</b><span>sessions</span></div>
          <div><b>${Math.floor(cs.min / 60)}h ${Math.round(cs.min % 60)}m</b><span>total time</span></div>
          <div><b>${Math.round(toDist(cs.km) * 10) / 10}</b><span>total ${distU()}</span></div>
        </div>
        <div class="muted tiny bold" style="margin:14px 2px 2px">PERSONAL BESTS</div>
        <div class="cardio-list">
          ${cs.longest ? row('⏱️', 'Longest session', `${Math.round(cs.longest[1])} min`, cs.longest[0]) : ''}
          ${cs.farthest ? row('📏', 'Farthest', fmtDist(cs.farthest[1]), cs.farthest[0]) : ''}
          ${cs.fastest ? row('⚡', `Fastest pace (1+ ${distU()})`, fmtPace(cs.fastest[2], cs.fastest[3]), cs.fastest[0]) : ''}
          ${cs.bestDay ? row('🔥', 'Most kcal in a day', `${Math.round(cs.bestDay[1])} kcal`, cs.bestDay[0]) : ''}
          ${cs.bestWeek ? row('📅', 'Best week', `${Math.round(cs.bestWeek[1]).toLocaleString()} kcal`, cs.bestWeek[0]) : ''}
          ${w ? row('🏁', 'Walk-to-Run plan', w.grad ? 'Complete 🎓' : `Level ${w.lv + 1}/${WR_PLAN.length} · ${w.done}/3`) : ''}
        </div>
      </div>`;
  }

  // ---------- EXCUSED DAYS: genuine reasons with proof ----------
  const EXC_TYPES = {
    emergency: { ico: '🚨', nm: 'Serious emergency', max: 7, ex: 'hospital or clinic papers, an ER or ambulance receipt, a police report, or a photo at the hospital' },
    travel: { ico: '✈️', nm: 'Out of town', max: 14, ex: 'a ticket or boarding pass, a hotel booking, or a photo at the place you are visiting' },
    illness: { ico: '🤒', nm: 'Illness or injury', max: 7, ex: "a doctor's note, a prescription, a test result, or a photo of the injury" },
    other: { ico: '📝', nm: 'Other genuine reason', max: 3, ex: 'any document that shows it: a funeral notice, an exam hall ticket, a work roster, and so on' }
  };
  const EXC_BACK = 7, EXC_AHEAD = 30; // how far back / ahead an excuse may be filed
  const excList = () => (S.excuses = S.excuses || []);
  function excusedSet() {
    const s = new Set();
    for (const e of excList()) if (e.status === 'approved') for (let x = e.from; x <= e.to; x = addDays(x, 1)) s.add(x);
    return s;
  }
  const excuseFor = (k) => excList().find((e) => e.status !== 'rejected' && k >= e.from && k <= e.to) || null;
  const daysIn = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 864e5) + 1;
  function excDaysInMonth(ym, skipId) {
    let n = 0;
    for (const e of excList()) {
      if (e.status === 'rejected' || e.id === skipId || e.type === 'travel') continue;
      for (let x = e.from; x <= e.to; x = addDays(x, 1)) if (x.slice(0, 7) === ym) n++;
    }
    return n;
  }
  const fmtD = (k) => { const d = dateOf(k); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
  const fmtRange = (e) => (e.from === e.to ? fmtD(e.from) : `${fmtD(e.from)} – ${fmtD(e.to)}`);
  const EXC_STATUS = {
    approved: (e) => (e.ai ? '✅ Approved by AI check' : '✅ Accepted (honour system)'),
    pending: () => '⏳ Waiting for AI check',
    rejected: () => '❌ Not accepted'
  };

  function excuseModal(k) {
    ui.exc = { type: ui.exc && ui.exc.type || 'travel', photos: [] };
    const t0 = EXC_TYPES[ui.exc.type];
    showModal(`<h3>🧾 Genuine reason</h3>
      <p class="muted" style="margin-top:-6px">Couldn't train because of an emergency, a trip or illness? Add proof and the day is <b>paused, not broken</b>: your streak carries on afterwards.</p>
      <div class="chips" style="margin:0 0 12px">${Object.entries(EXC_TYPES).map(([id, x]) => `<button class="chip ${id === ui.exc.type ? 'on' : ''}" data-act="exc-type" data-v="${id}">${x.ico} ${x.nm}</button>`).join('')}</div>
      <div class="grid2">
        <div class="field"><label>From</label><input class="input" type="date" id="exc-from" value="${k}" min="${addDays(todayKey(), -EXC_BACK)}" max="${addDays(todayKey(), EXC_AHEAD)}"></div>
        <div class="field"><label>To</label><input class="input" type="date" id="exc-to" value="${k}" min="${addDays(todayKey(), -EXC_BACK)}" max="${addDays(todayKey(), EXC_AHEAD)}"></div>
      </div>
      <div class="field" style="margin-bottom:10px"><label>What happened?</label><textarea class="input" id="exc-note" rows="2" placeholder="e.g. Flying to Mumbai for my cousin's wedding"></textarea></div>
      <div class="muted tiny bold" style="margin:0 2px 6px">PROOF PHOTOS (1–3)</div>
      <div class="muted small" id="exc-ex" style="margin:0 2px 8px">For example: ${t0.ex}.</div>
      <div id="exc-photos" class="exc-photos"></div>
      <div class="grid2">
        <label class="btn">📷 Camera<input type="file" accept="image/*" capture="environment" hidden data-exc-photo="1"></label>
        <label class="btn">🖼 Library<input type="file" accept="image/*" hidden data-exc-photo="1"></label>
      </div>
      <p class="muted tiny" style="line-height:1.5">${S.settings.aiKey ? '🤖 Claude will check that the photos really support your reason before the day is excused.' : '🤝 Honour system: no AI key is set, so the excuse is accepted with your photos. Add a key under More → AI to have Claude verify proof.'}
        Photos must be taken between 7 days before and 3 days after the dates. Up to ${S.settings.excuseMonth} excused days a month (trips don't count towards this).</p>
      <button class="btn primary block" data-act="exc-submit" id="exc-submit">Submit</button>
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Cancel</button>`);
  }
  function renderExcPhotos() {
    const box = $('#exc-photos'); if (!box) return;
    box.innerHTML = ui.exc.photos.map((p, i) => `<div class="exc-ph"><img src="${p.url}" alt=""><button class="x" data-act="exc-photo-del" data-i="${i}">✕</button></div>`).join('');
  }
  async function handleExcPhoto(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file || !ui.exc) return;
    if (ui.exc.photos.length >= 3) { toast('🧾', 'Up to 3 photos'); return; }
    const from = $('#exc-from').value, to = $('#exc-to').value;
    const taken = readExifDate(await file.slice(0, 256 * 1024).arrayBuffer()) || (file.lastModified ? keyOf(new Date(file.lastModified)) : null);
    if (taken && (taken < addDays(from, -7) || taken > addDays(to, 3))) { toast('⛔', `That photo is from ${taken}, too far from these dates`); return; }
    const blob = await compress(file);
    ui.exc.photos.push({ blob, url: URL.createObjectURL(blob), taken });
    renderExcPhotos();
  }
  const blobToB64 = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(b); });

  // Claude reads the proof photos and decides whether they support the stated reason.
  const EXC_SCHEMA = {
    type: 'object',
    properties: {
      verdict: { type: 'string', enum: ['approve', 'reject', 'unsure'] },
      reason: { type: 'string' },
      proof_seen: { type: 'string' }
    },
    required: ['verdict', 'reason', 'proof_seen'],
    additionalProperties: false
  };
  const EXC_SYSTEM = `You check proof for a fitness streak app. The user missed (or will miss) training for a reason and has uploaded photos as tangible proof. Decide whether the photos plausibly support the stated reason and dates.
- approve: the photos clearly fit the reason, e.g. a ticket, boarding pass or hotel booking for the dates; hospital, clinic or pharmacy paperwork; a doctor's note; a clearly relevant scene. Ordinary real-world proof is enough; do not demand perfection.
- reject: the photos are unrelated to the reason, show dates that clearly don't match, or show nothing that supports it (a selfie at home, a blank or random image, a gym photo).
- unsure: the photos are relevant but too blurry, cropped or ambiguous to judge.
Judge only what is visible; never invent details. In "reason", speak to the user in one or two short, kind sentences. Do not repeat sensitive medical or personal details beyond what is needed. In "proof_seen", name what the photos show in a few words.`;
  async function aiCheckExcuse(e, blobs) {
    const { default: Anthropic } = await import('./vendor/anthropic.js');
    const client = new Anthropic({ apiKey: S.settings.aiKey.trim(), dangerouslyAllowBrowser: true });
    const imgs = [];
    for (const b of blobs) imgs.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await blobToB64(b) } });
    const t = EXC_TYPES[e.type];
    const content = [...imgs, { type: 'text', text: `Reason type: ${t.nm}\nDates excused: ${e.from} to ${e.to} (${daysIn(e.from, e.to)} day(s))\nToday's date: ${todayKey()}\nUser's explanation: ${e.note}\nNumber of proof photos: ${imgs.length}` }];
    let msg;
    try {
      msg = await client.beta.messages.stream({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: EXC_SYSTEM,
        messages: [{ role: 'user', content }],
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: EXC_SCHEMA } }
      }).finalMessage();
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) throw new Error('The API key was not accepted. Check it under More → AI.');
      if (err instanceof Anthropic.PermissionDeniedError) throw new Error('This API key is not allowed to use the model.');
      if (err instanceof Anthropic.RateLimitError) throw new Error('Too many requests right now. Try again in a minute.');
      if (err instanceof Anthropic.BadRequestError) throw new Error(/credit/i.test(err.message) ? 'Your Anthropic account is out of credit.' : 'The request was rejected: ' + err.message);
      if (err instanceof Anthropic.APIConnectionError) throw new Error('No internet connection. Try again when you are online.');
      if (err instanceof Anthropic.APIError) throw new Error('Claude had a problem (' + (err.status || '') + '). Try again.');
      throw err;
    }
    if (msg.stop_reason === 'refusal') return { verdict: 'unsure', reason: 'The check could not look at these photos. Try a different photo of your proof.', proof_seen: '' };
    if (msg.stop_reason === 'max_tokens') throw new Error('The answer was cut off. Try again.');
    const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    try { return JSON.parse(text); } catch (x) { throw new Error("Could not read Claude's answer. Try again."); }
  }
  async function runExcCheck(e) {
    const blobs = [];
    for (const key of e.photos) { const b = await Photos.get(key); if (b) blobs.push(b); }
    const before = snapshot();
    try {
      const r = await aiCheckExcuse(e, blobs);
      e.ai = { verdict: r.verdict, reason: r.reason, seen: r.proof_seen, at: Date.now() };
      e.status = r.verdict === 'approve' ? 'approved' : r.verdict === 'reject' ? 'rejected' : 'pending';
      save(); render(); celebrate(before);
      showModal(`<h3>${r.verdict === 'approve' ? '✅ Excuse approved' : r.verdict === 'reject' ? '❌ Not accepted' : '🤔 Not sure yet'}</h3>
        <p>${esc(r.reason)}</p>
        ${r.proof_seen ? `<p class="muted small">Seen: ${esc(r.proof_seen)}</p>` : ''}
        <p class="muted small">${r.verdict === 'approve' ? `${fmtRange(e)} won't break your streak.` : r.verdict === 'reject' ? 'You can submit again with clearer proof.' : 'Add a clearer photo and check again, from Streaks → Excused days.'}</p>
        <button class="btn primary block" data-act="close-modal">OK</button>`);
    } catch (err) {
      e.status = 'pending'; save(); render();
      showModal(`<h3>⏳ Check not finished</h3><p>${esc(err.message)}</p><p class="muted small">The excuse is saved as waiting. Try again from Streaks → Excused days.</p>
        <button class="btn primary block" data-act="close-modal">OK</button>`);
    }
  }
  async function submitExcuse() {
    const from = $('#exc-from').value, to = $('#exc-to').value, note = $('#exc-note').value.trim(), type = ui.exc.type, t = EXC_TYPES[type];
    if (!from || !to || to < from) { toast('📅', 'Check the dates'); return; }
    if (from < addDays(todayKey(), -EXC_BACK)) { toast('📅', `Excuses can go back ${EXC_BACK} days at most`); return; }
    if (to > addDays(todayKey(), EXC_AHEAD)) { toast('📅', `Plan at most ${EXC_AHEAD} days ahead`); return; }
    if (daysIn(from, to) > t.max) { toast('📅', `${t.nm}: up to ${t.max} days at a time`); return; }
    if (note.length < 8) { toast('✍️', 'Say briefly what happened'); return; }
    if (!ui.exc.photos.length) { toast('📸', 'Add at least one proof photo'); return; }
    const clash = excList().find((e) => e.status !== 'rejected' && !(to < e.from || from > e.to));
    if (clash) { toast('🧾', `Those dates already have an excuse (${fmtRange(clash)})`); return; }
    if (type !== 'travel') {
      const add = {};
      for (let x = from; x <= to; x = addDays(x, 1)) add[x.slice(0, 7)] = (add[x.slice(0, 7)] || 0) + 1;
      for (const ym in add) if (excDaysInMonth(ym) + add[ym] > S.settings.excuseMonth) { toast('🧾', `Only ${S.settings.excuseMonth} excused days a month (trips aside)`); return; }
    }
    const e = { id: uid(), type, from, to, note, photos: [], created: Date.now(), status: S.settings.aiKey ? 'pending' : 'approved', ai: null };
    for (let i = 0; i < ui.exc.photos.length; i++) { const key = `exc:${e.id}:${i}`; await Photos.put(key, ui.exc.photos[i].blob); e.photos.push(key); }
    const before = snapshot();
    excList().push(e); save();
    if (!S.settings.aiKey) { closeModal(); render(); celebrate(before); toast('🧾', `${fmtRange(e)} excused. Your streak is safe`); return; }
    const btn = $('#exc-submit'); if (btn) { btn.disabled = true; btn.textContent = '🤖 Claude is checking your proof…'; }
    await runExcCheck(e);
  }
  function excuseCard(k) {
    const e = excuseFor(k);
    if (!e) return '';
    const t = EXC_TYPES[e.type];
    return `<div class="card exc-card ${e.status}">
      <div class="row"><div style="font-size:30px">${t.ico}</div>
        <div class="grow"><div class="bold">${e.status === 'approved' ? 'Excused' : 'Excuse waiting'}: ${t.nm}</div>
          <div class="muted small">${fmtRange(e)} · ${EXC_STATUS[e.status](e)}</div></div>
        <button class="btn sm" data-act="exc-view" data-id="${e.id}">View</button></div>
      <div class="small" style="margin-top:8px">${e.status === 'approved' ? 'Your streak is paused, not broken. Anything you still log counts as normal.' : 'Until it is checked, this day counts as normal.'}</div>
    </div>`;
  }
  function excuseView(id) {
    const e = excList().find((x) => x.id === id); if (!e) return;
    const t = EXC_TYPES[e.type];
    showModal(`<h3>${t.ico} ${t.nm}</h3>
      <p class="muted" style="margin-top:-6px">${fmtRange(e)} · ${EXC_STATUS[e.status](e)}</p>
      <p>${esc(e.note)}</p>
      <div class="exc-photos">${e.photos.map((p) => `<div class="exc-ph"><img data-photo="${p}" alt=""></div>`).join('')}</div>
      ${e.ai ? `<div class="box-ai"><b>🤖 Claude:</b> ${esc(e.ai.reason)}${e.ai.seen ? `<div class="muted tiny" style="margin-top:4px">Seen: ${esc(e.ai.seen)}</div>` : ''}</div>` : ''}
      ${e.status === 'pending' && S.settings.aiKey ? `<button class="btn primary block" data-act="exc-recheck" data-id="${e.id}" id="exc-recheck">🤖 Check again</button>` : ''}
      <button class="btn block danger" data-act="exc-del" data-id="${e.id}" style="margin-top:8px">Delete this excuse</button>
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Close</button>`);
  }
  function excuseSection() {
    const list = excList().slice().sort((a, b) => (a.from < b.from ? 1 : -1)).slice(0, 8);
    const ym = todayKey().slice(0, 7);
    return `<div class="h2"><span>🧾 Excused days</span><button class="btn sm" data-act="exc-new">＋ Add</button></div>
      <div class="card">
        <div class="muted small" style="margin-bottom:${list.length ? 8 : 0}px">Emergencies, trips and illness with proof pause your streak instead of breaking it. This month: <b>${excDaysInMonth(ym)}/${S.settings.excuseMonth}</b> days used (trips don't count).</div>
        ${list.length ? `<div class="cardio-list">${list.map((e) => `<button class="entry exc-row" data-act="exc-view" data-id="${e.id}"><span>${EXC_TYPES[e.type].ico} ${fmtRange(e)} <span class="muted tiny">${esc(EXC_TYPES[e.type].nm)}</span></span><span class="tiny">${EXC_STATUS[e.status](e)}</span></button>`).join('')}</div>` : ''}
      </div>`;
  }
  async function aiKeyTest() {
    const out = $('#ai-test-out'); if (out) out.textContent = 'Testing…';
    try {
      const { default: Anthropic } = await import('./vendor/anthropic.js');
      const client = new Anthropic({ apiKey: S.settings.aiKey.trim(), dangerouslyAllowBrowser: true });
      const msg = await client.messages.create({ model: 'claude-opus-5-5', max_tokens: 2000, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Reply with just: OK' }] });
      if (out) out.textContent = msg.stop_reason === 'refusal' ? '⚠️ Key works, but the test was declined.' : '✅ Key works';
    } catch (e) {
      if (out) out.textContent = '⛔ ' + (e && e.status === 401 ? 'Key not accepted' : e && e.message ? e.message.slice(0, 120) : 'Failed');
    }
  }

  // ---------- rewards: flame tiers, coins + shop, your own real rewards ----------
  const TIERS = [
    { min: 0, id: 'spark', nm: 'Spark', col: '#ff6b3d' },
    { min: 7, id: 'bronze', nm: 'Bronze', col: '#e0915a' },
    { min: 30, id: 'silver', nm: 'Silver', col: '#cfd8ea' },
    { min: 60, id: 'gold', nm: 'Gold', col: '#ffd23f' },
    { min: 100, id: 'diamond', nm: 'Diamond', col: '#6fe3ff' },
    { min: 365, id: 'legend', nm: 'Legendary', col: '#c86bff' }
  ];
  function tierOf(n) { let i = 0; while (i + 1 < TIERS.length && n >= TIERS[i + 1].min) i++; return Object.assign({ i, next: TIERS[i + 1] || null }, TIERS[i]); }
  const flame = (n) => { const t = tierOf(n); return `<span class="flame tier-${t.id}" style="--tc:${t.col}">🔥</span>`; };

  function shop() {
    const d = { spent: 0, owned: {}, theme: '', freezes: [], fx: '' };
    S.shop = S.shop || {};
    for (const k in d) if (S.shop[k] === undefined) S.shop[k] = d[k];
    return S.shop;
  }
  const COIN_TEXT = '+10 perfect day · +5 workout · +5 PR · +30 perfect week · +25 full-body week · +50 badge';
  function coinState(bs) {
    bs = bs || badgeState();
    const t = bs.t, got = bs.list.filter((b) => b.got).length;
    const earned = t.perfect * 10 + t.workouts * 5 + t.prs * 5 + bs.s.perfect.perfectWeeks * 30 + (window.Heat ? Heat.fullWeeks() : 0) * 25 + got * 50;
    return { earned, spent: shop().spent, bal: earned - shop().spent };
  }
  const THEMES = { '': ['Classic', '#ffd23f'], ocean: ['Ocean', '#4fc3ff'], mint: ['Mint', '#39d98a'], rose: ['Rose', '#ff6fae'], royal: ['Royal', '#a98bff'], sunset: ['Sunset', '#ff8a3d'] };
  const FREEZE_MAX = 2;
  const SHOP = [
    { id: 'freeze', ico: '🧊', nm: 'Streak freeze', ds: 'Covers 1 missed day from today on, after your free and banked rest days. Hold up to 2.', cost: 200 },
    { id: 'fx', ico: '🎆', nm: 'Fire confetti', ds: 'Celebrations burst with 🔥 💪 ⭐ instead of paper.', cost: 120 }
  ].concat(Object.keys(THEMES).filter(Boolean).map((id) => ({ id: 'theme-' + id, ico: '🎨', nm: THEMES[id][0] + ' theme', ds: "Changes the app's accent colour.", cost: 150, col: THEMES[id][1] })));
  // day / night mode: 'dark' (default), 'light', or 'auto' (follows the phone)
  const isLight = () => { const m = S.settings.mode || 'dark'; return m === 'light' || (m === 'auto' && matchMedia('(prefers-color-scheme: light)').matches); };
  function applyTheme() {
    const light = isLight(), root = document.documentElement;
    root.classList.toggle('light', light);
    let acc = (THEMES[shop().theme] || THEMES[''])[1];
    if (light) { const n = parseInt(acc.slice(1), 16), k = 0.82; acc = '#' + [16, 8, 0].map((b) => Math.round(((n >> b) & 255) * k).toString(16).padStart(2, '0')).join(''); }
    root.style.setProperty('--yellow', acc);
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', light ? '#f2f3f7' : '#0b0b12');
  }
  try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if ((S.settings.mode || 'dark') === 'auto') applyTheme(); }); } catch (_) {}
  function shopModal() {
    const c = coinState(), sh = shop(), left = allStreaks().perfect.freezesLeft;
    const item = (it) => {
      const th = it.id.startsWith('theme-') ? it.id.slice(6) : null;
      const on = th ? sh.theme === th : it.id === 'fx' && sh.fx === 'fire';
      const buy = `<button class="btn sm ${c.bal >= it.cost ? 'primary' : ''}" data-act="shop-buy" data-id="${it.id}">🪙 ${it.cost}</button>`;
      const btn = it.id === 'freeze' ? (left >= FREEZE_MAX ? '<span class="muted tiny">2/2 held</span>' : buy)
        : sh.owned[it.id] ? `<button class="btn sm ${on ? 'on-btn' : ''}" data-act="shop-use" data-id="${it.id}">${on ? '✓ On' : 'Use'}</button>` : buy;
      return `<div class="shop-item"><div class="si-ico" ${it.col ? `style="background:${it.col}"` : ''}>${it.ico}</div>
        <div class="grow"><div class="bold">${it.nm}${it.id === 'freeze' && left ? ` <span class="muted tiny">· ${left} ready</span>` : ''}</div><div class="muted tiny">${it.ds}</div></div>${btn}</div>`;
    };
    showModal(`<h3>🛍️ Reward shop</h3>
      <p class="muted" style="margin-top:-6px">Balance: <b style="color:var(--yellow)">🪙 ${c.bal}</b> coins</p>
      <div>${SHOP.map(item).join('')}</div>
      <div class="muted tiny" style="margin-top:10px;line-height:1.5">Earn coins: ${COIN_TEXT}.</div>
      <button class="btn block" data-act="close-modal" style="margin-top:10px">Close</button>`);
  }
  function shopBuy(id) {
    const it = SHOP.find((i) => i.id === id), sh = shop(), c = coinState();
    if (!it) return false;
    if (c.bal < it.cost) { toast('🪙', `You need ${it.cost - c.bal} more coins`); return false; }
    if (id === 'freeze' && allStreaks().perfect.freezesLeft >= FREEZE_MAX) { toast('🧊', 'You already hold 2 freezes'); return false; }
    sh.spent += it.cost;
    if (id === 'freeze') sh.freezes.push(todayKey());
    else { sh.owned[id] = todayKey(); if (id === 'fx') sh.fx = 'fire'; else sh.theme = id.slice(6); }
    save(); applyTheme();
    toast(it.ico, id === 'freeze' ? 'Streak freeze ready. It covers your next missed day' : `${it.nm} unlocked`);
    return true;
  }
  function shopUse(id) {
    const sh = shop();
    if (id === 'fx') sh.fx = sh.fx === 'fire' ? '' : 'fire';
    else { const th = id.slice(6); sh.theme = sh.theme === th ? '' : th; }
    save(); applyTheme();
  }

  // your own real rewards ("new shoes at a 30-day streak")
  const REWARD_GOALS = {
    streak: { nm: 'Perfect-day streak', unit: 'day streak', v: (bs) => bs.s.perfect.cur, base: false, def: 30 },
    perfect: { nm: 'Perfect days (from now)', unit: 'perfect days', v: (bs) => bs.t.perfect, base: true, def: 20 },
    weeks: { nm: 'Perfect weeks (from now)', unit: 'perfect weeks', v: (bs) => bs.s.perfect.perfectWeeks, base: true, def: 4 },
    workouts: { nm: 'Workouts (from now)', unit: 'workouts', v: (bs) => bs.t.workouts, base: true, def: 25 }
  };
  const REWARD_ICOS = ['🎁', '👟', '🍕', '🎮', '🎬', '👕', '💆', '🍰', '⌚', '🎧', '✈️', '📚'];
  const rewardList = () => (S.rewards = S.rewards || []);
  function rewardProg(r, bs) { const g = REWARD_GOALS[r.goal]; return Math.max(0, Math.min(r.target, g.v(bs) - (g.base ? r.base : 0))); }
  function checkRewards(bs) {
    const out = [];
    for (const r of rewardList()) if (!r.unlocked && rewardProg(r, bs) >= r.target) { r.unlocked = todayKey(); out.push(r); }
    return out;
  }
  function rewardsSection(bs) {
    const list = rewardList().slice();
    const rank = (r) => (r.unlocked && !r.claimed ? 0 : r.claimed ? 2 : 1);
    list.sort((a, b) => rank(a) - rank(b) || rewardProg(b, bs) / b.target - rewardProg(a, bs) / a.target);
    const row = (r) => {
      const g = REWARD_GOALS[r.goal], p = rewardProg(r, bs);
      const status = r.claimed ? `Claimed ${fmtD(r.claimed)} ✓` : r.unlocked ? '<b style="color:var(--good)">Unlocked! Go treat yourself</b>' : `${p}/${r.target} ${g.unit}`;
      const act = r.unlocked && !r.claimed ? `<button class="btn sm primary" data-act="rw-claim" data-id="${r.id}">Claim</button>` : `<button class="mini-x" data-act="rw-del" data-id="${r.id}" aria-label="Delete">✕</button>`;
      return `<div class="rw-row ${r.unlocked ? 'got' : ''} ${r.claimed ? 'claimed' : ''}"><div class="rw-ico">${r.ico}</div>
        <div class="grow"><div class="bold">${esc(r.nm)}</div><div class="muted tiny">${status}</div>
        ${r.unlocked ? '' : `<div class="xpbar sm"><i style="width:${p / r.target * 100}%"></i></div>`}</div>${act}</div>`;
    };
    return `<div class="h2"><span>🎁 My rewards</span><button class="btn sm" data-act="rw-new">＋ Add</button></div>
      <div class="card">${list.length ? list.map(row).join('') : '<div class="muted small" style="line-height:1.5">Promise yourself something real: new shoes at a 30-day streak, a cheat meal after 4 perfect weeks, a massage after 50 workouts. The app tracks it and throws a party when you earn it.</div>'}</div>`;
  }
  function rewardModal() {
    ui.rwIco = ui.rwIco || '🎁';
    showModal(`<h3>🎁 New reward</h3>
      <p class="muted" style="margin-top:-6px">Something you'll really give yourself when you earn it.</p>
      <div class="chips" style="margin:0 0 12px">${REWARD_ICOS.map((i) => `<button class="chip ${i === ui.rwIco ? 'on' : ''}" data-act="rw-ico" data-v="${i}" style="font-size:18px;padding:6px 10px">${i}</button>`).join('')}</div>
      <div class="field"><label>Reward</label><input class="input" id="rw-nm" maxlength="40" placeholder="e.g. New running shoes"></div>
      <div class="grid2"><div class="field"><label>Earn it with</label><select class="input" id="rw-goal">${Object.entries(REWARD_GOALS).map(([id, g]) => `<option value="${id}">${g.nm}</option>`).join('')}</select></div>
        <div class="field"><label>Target</label><input class="input" id="rw-target" inputmode="numeric" value="30"></div></div>
      <div class="muted tiny" style="margin:-4px 0 12px;line-height:1.5">Streak goals use your current perfect-day streak. The others count from today.</div>
      <button class="btn primary block" data-act="rw-save">Save reward</button>
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Cancel</button>`);
  }
  function rewardSave() {
    const nm = $('#rw-nm').value.trim(), goal = $('#rw-goal').value, target = Math.round(num($('#rw-target').value));
    if (nm.length < 2) { toast('✍️', 'Name your reward'); return false; }
    if (!(target >= 1 && target <= 1000)) { toast('🎯', 'Pick a target between 1 and 1000'); return false; }
    const g = REWARD_GOALS[goal];
    rewardList().push({ id: uid(), ico: ui.rwIco || '🎁', nm, goal, target, base: g.base ? g.v(badgeState()) : 0, created: todayKey() });
    save(); return true;
  }
  function rewardUnlocked(r) {
    const g = REWARD_GOALS[r.goal];
    showModal(`<div class="rw-big">${r.ico}</div>
      <h3 style="text-align:center;margin-top:4px">Reward unlocked!</h3>
      <p style="text-align:center"><b style="font-size:18px">${esc(r.nm)}</b><br><span class="muted">You earned it: ${r.target} ${g.unit}. Go treat yourself.</span></p>
      <button class="btn primary block" data-act="rw-claim" data-id="${r.id}">I got it ✓</button>
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Later</button>`);
  }

  // ---------- warm-up and stretches (required around every workout) ----------
  const MUSCLE_OF = {
    chest: ['bench', 'incline', 'machinepress', 'pecdeck', 'cablefly', 'dbfly', 'pushup', 'dip'],
    back: ['row', 'pulldown', 'csrow', 'dbrow', 'tbar', 'bbrow', 'straightarm', 'pullover', 'pullup', 'reversefly', 'reardelt', 'facepull', 'deadlift', 'rdl', 'backext', 'shrug', 'clean'],
    shoulders: ['lateral', 'ohpress', 'dbpress', 'frontraise', 'uprightrow', 'reversefly', 'reardelt', 'facepull', 'thruster'],
    arms: ['curl', 'inclinecurl', 'preacher', 'pushdown', 'ohext', 'skull', 'kickback', 'dip', 'benchdip'],
    legs: ['squat', 'frontsquat', 'goblet', 'thruster', 'hack', 'lunge', 'legpress', 'legext', 'hipabd', 'legcurl', 'nordic', 'calf', 'hipthrust', 'glutekick', 'deadlift', 'rdl', 'clean'],
    core: ['crunch', 'cablecrunch', 'hangleg', 'legraise', 'plank', 'woodchop']
  };
  const MOVES = {
    jacks: { nm: 'Jumping jacks', s: 40, how: 'Stay light on your toes. Jump your feet wide as your arms go overhead, then back in. Easy pace: just get warm.' },
    armcircle: { nm: 'Arm circles', s: 30, how: 'Arms straight. Make big, slow circles: forwards for the first half, backwards for the second.', side: 'Switch direction' },
    chestopen: { nm: 'Chest openers', s: 30, how: 'Give yourself a hug, then swing your arms wide open and squeeze your shoulder blades together. Smooth, not jerky.' },
    pullapart: { nm: 'Pull-aparts', s: 30, how: 'Arms straight in front at shoulder height. Pull them wide apart and squeeze your upper back, then return slowly. A band makes it better.' },
    catcow: { nm: 'Cat-cow', s: 30, how: 'On hands and knees. Round your back and tuck your chin, then let your belly drop and look up. Move with your breath.' },
    bwsquat: { nm: 'Bodyweight squats', s: 30, how: 'Feet shoulder width, arms forward. Sit back and down with your chest up, then stand. 10 to 12 easy reps.' },
    legswing: { nm: 'Leg swings', s: 30, how: 'Hold a wall or rack. Swing one leg forward and back, relaxed and loose.', side: 'Switch legs' },
    twist: { nm: 'Torso twists', s: 30, how: 'Feet planted, arms up. Rotate gently side to side from your waist.' },
    doorway: { nm: 'Doorway chest stretch', s: 30, how: 'Forearm on a door frame or rack post at shoulder height. Step through until you feel a stretch across your chest.', side: 'Switch sides' },
    crossbody: { nm: 'Cross-body shoulder stretch', s: 30, how: 'Pull one arm across your chest with the other hand, just above the elbow. Keep the shoulder down.', side: 'Switch arms' },
    triceps: { nm: 'Overhead triceps stretch', s: 30, how: 'Reach one hand down your back. Gently press that elbow with your other hand.', side: 'Switch arms' },
    childpose: { nm: "Child's pose", s: 30, how: 'Knees wide, sit back on your heels, arms long in front. Breathe slowly into your back and lats.' },
    quad: { nm: 'Standing quad stretch', s: 30, how: 'Hold a wall. Pull your heel towards your glute, knees together, hips forward.', side: 'Switch legs' },
    hamstring: { nm: 'Seated hamstring stretch', s: 30, how: 'Legs straight. Reach towards your toes with a long back. No bouncing.' },
    cobra: { nm: 'Cobra', s: 30, how: 'Lie face down, hands under your shoulders. Press your chest up while your hips stay on the floor.' },
    calfwall: { nm: 'Calf stretch', s: 30, how: 'Hands on a wall, one leg back with the heel down. Lean in until you feel the calf.', side: 'Switch legs' }
  };
  const WARM_FOR = { chest: 'chestopen', back: 'pullapart', shoulders: 'armcircle', arms: 'armcircle', legs: 'bwsquat', core: 'twist' };
  const WARM_EXTRA = { legs: 'legswing', back: 'catcow' };
  const STRETCH_FOR = { chest: ['doorway'], back: ['childpose'], shoulders: ['crossbody'], arms: ['triceps'], legs: ['quad', 'hamstring', 'calfwall'], core: ['cobra'] };
  // 10+ minutes of cardio before the first set counts as the warm-up
  const CARDIO_WARM_MIN = 10;
  const anySetDone = (d) => Object.values(d.log || {}).some((l) => (l.sets || []).some((x) => x.done));
  const cardioWarm = (d) => !!d && !anySetDone(d) && (d.cardio || []).reduce((a, c) => a + num(c.min), 0) >= CARDIO_WARM_MIN;
  const isWarm = (d) => !!d && (!!d.warm || cardioWarm(d));
  const warmNeeded = (k) => S.settings.warmup !== false && k >= (S.settings.warmFrom || '');
  function musclesOf(w) {
    const c = {};
    for (const e of w.exercises) { const a = animFor(e).split(':')[0]; for (const m in MUSCLE_OF) if (MUSCLE_OF[m].includes(a)) c[m] = (c[m] || 0) + (e.type === 'compound' ? 2 : 1); }
    const list = Object.keys(c).sort((a, b) => c[b] - c[a]);
    return list.length ? list : ['chest', 'back', 'shoulders'];
  }
  function rampStep(w, k) {
    const e = w.exercises.find((x) => x.type === 'compound') || w.exercises[0];
    if (!e) return null;
    const prev = lastSession(e.name, k), top = prev ? Math.max(0, ...prev.sets.map((x) => num(x.w))) : 0;
    const step = S.settings.unit === 'lb' ? 5 : 2.5, rnd = (x) => Math.max(step, Math.round(x / step) * step);
    const u = S.settings.unit;
    return { id: 'ramp', nm: 'Ramp-up sets', ramp: true, ex: e.name, anim: animFor(e),
      how: top ? `Before your first working set of <b>${esc(e.name)}</b>: 1 set of <b>8 at ${rnd(top * .5)} ${u}</b>, then 1 set of <b>4 at ${rnd(top * .75)} ${u}</b>. Rest about 45 s between.`
        : `Before your first working set of <b>${esc(e.name)}</b>: 1 set of 8 with a very light weight, then 1 set of 4 at about three-quarters of your working weight.` };
  }
  function routineFor(kind, w, k) {
    const ms = musclesOf(w), out = [];
    const add = (id) => { if (id && !out.some((m) => m.id === id) && MOVES[id]) out.push(Object.assign({ id, anim: id }, MOVES[id])); };
    if (kind === 'warm') {
      add('jacks');
      for (const m of ms) { if (out.length >= 4) break; add(WARM_FOR[m]); }
      for (const m of ms) { if (out.length >= 4) break; add(WARM_EXTRA[m]); }
      const r = rampStep(w, k); if (r) out.push(r);
    } else {
      for (const m of ms) for (const id of STRETCH_FOR[m]) { if (out.length < 4) add(id); }
      for (const id of ['childpose', 'crossbody', 'doorway']) if (out.length < 3) add(id);
    }
    return out;
  }
  const routineMin = (r) => Math.max(1, Math.round(r.reduce((a, m) => a + (m.s || 45), 0) / 60));
  function routineCard(kind, k, w, d, locked) {
    const r = routineFor(kind, w, k), done = kind === 'warm' ? isWarm(d) : !!d.stretch;
    const byCardio = kind === 'warm' && done && (d.warm === 'cardio' || (!d.warm && cardioWarm(d)));
    const ramp = byCardio ? rampStep(w, k) : null;
    const t = kind === 'warm' ? ['🔥', 'Warm-up', 'Before lifting'] : ['🧘', 'Stretches', 'After lifting'];
    return `<div class="card routine ${done ? 'done' : ''} ${locked ? 'locked' : ''}">
      <div class="row"><div class="task-icon" style="background:${kind === 'warm' ? '#ff6b3d22' : '#39d98a22'}">${t[0]}</div>
        <div class="grow"><div class="bold">${t[1]} <span class="muted small">· ${t[2]} · ~${routineMin(r)} min</span></div>
          <div class="muted small">${byCardio ? 'Done by your cardio ✓' : done ? 'Done ✓' : locked ? 'Unlocks when every exercise is ticked' : r.map((m) => m.nm).join(' · ')}</div></div>
        ${done ? `<button class="check on" data-act="routine" data-kind="${kind}">${CHECK_SVG}</button>` : `<button class="btn sm ${locked ? '' : 'primary'}" data-act="routine" data-kind="${kind}">${locked ? '🔒' : '▶ Start'}</button>`}</div>
      ${ramp ? `<div class="tip" style="margin:10px 0 0">🏋️ Still do 2 quick ramp-up sets: ${ramp.how.replace(/^Before your first working set of /, 'before ')}</div>` : ''}
      ${done ? '' : `<div class="routine-thumbs">${r.map((m) => `<div class="rt-thumb" data-anim="${m.anim}" data-color="${w.color}"></div>`).join('')}</div>`}
    </div>`;
  }
  // guided player
  function openRoutine(kind) {
    unlockSpeech();
    const k = ui.date, w = S.workouts[plannedWo(k)];
    ui.rt = { kind, k, moves: routineFor(kind, w, k), i: 0, color: w.color };
    keepAwake(true);
    rtShow();
  }
  function rtStop() { if (ui.rt && ui.rt.iv) clearInterval(ui.rt.iv); }
  function rtShow() {
    const r = ui.rt; rtStop();
    const m = r.moves[r.i], last = r.i === r.moves.length - 1;
    r.left = m.s || 0; r.half = false;
    showModal(`<div class="rt">
      <div class="row" style="justify-content:space-between"><span class="muted small bold">${r.kind === 'warm' ? '🔥 WARM-UP' : '🧘 STRETCHES'} · ${r.i + 1}/${r.moves.length}</span>
        <button class="btn sm" data-act="rt-close">✕</button></div>
      <div class="rt-dots">${r.moves.map((_, i) => `<i class="${i < r.i ? 'on' : i === r.i ? 'cur' : ''}"></i>`).join('')}</div>
      <div class="rt-anim" data-anim="${m.anim}" data-color="${r.color}" data-mus=""></div>
      <h3 style="margin:6px 0 4px">${esc(m.nm)}</h3>
      <p class="muted" style="margin:0 0 12px;line-height:1.5">${m.how}</p>
      ${m.ramp ? '' : `<div class="rt-timer"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" id="rt-ring"/></svg><div class="t" id="rt-t">${m.s}</div></div>
        <div class="muted small" id="rt-cue" style="text-align:center;min-height:18px">${m.side ? `${m.side} at ${m.s / 2} s` : ''}</div>`}
      <button class="btn ${m.ramp ? 'primary' : ''} block" id="rt-next" data-act="rt-next" ${m.ramp ? '' : 'disabled'} style="margin-top:10px">${m.ramp ? 'Done ✓' : last ? 'Finish' : 'Next ›'}</button>
    </div>`);
    mountAnims(modal);
    say(r.i === 0 ? `${r.kind === 'warm' ? 'Warm-up' : 'Stretches'}. ${m.nm}${m.s ? `, ${m.s} seconds` : ''}` : `${m.nm}${m.s ? `, ${m.s} seconds` : ''}`);
    if (m.ramp) return;
    const C = 2 * Math.PI * 52, ring = $('#rt-ring');
    ring.style.strokeDasharray = C;
    const end = Date.now() + m.s * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      const tEl = $('#rt-t'); if (!tEl) return rtStop();
      tEl.textContent = left; ring.style.strokeDashoffset = C * (1 - left / m.s);
      if (m.side && !r.half && left <= m.s / 2) { r.half = true; beep(); say(m.side); $('#rt-cue').innerHTML = `<b style="color:var(--yellow)">${m.side}!</b>`; }
      if (m.s >= 20 && left === 10 && r.said10 !== r.i) { r.said10 = r.i; say('Last 10 seconds'); }
      if (left <= 0) {
        rtStop(); beep();
        say(last ? (r.kind === 'warm' ? 'Warm-up done. Time to lift' : 'All stretched. Great work') : `Next: ${r.moves[r.i + 1].nm}`);
        const b = $('#rt-next'); b.disabled = false; b.classList.add('primary');
        r.iv = setTimeout(() => { if (ui.rt === r && $('#rt-next')) rtNext(); }, 1500);
      }
    };
    r.iv = setInterval(tick, 250); tick();
  }
  function rtNext() {
    const r = ui.rt; if (!r) return;
    rtStop(); clearTimeout(r.iv);
    if (r.i < r.moves.length - 1) { r.i++; rtShow(); return; }
    const before = snapshot(), d = day(r.k, true);
    d[r.kind === 'warm' ? 'warm' : 'stretch'] = Date.now();
    ui.rt = null; save(); closeModal(); keepAwake(false);
    renderSheet(); render();
    if (r.kind === 'warm') { toast('🔥', 'Warmed up. Time to lift!'); if (ui.coachAfterWarm !== undefined && window.Coach) { const ex = ui.coachAfterWarm; ui.coachAfterWarm = undefined; setTimeout(() => Coach.open(ex), 600); return; } }
    else if (!d.proof.gym && S.settings.requireProof) { toast('📸', 'Stretched! Take your gym photo to finish.'); openProof('gym'); return; }
    else toast('🧘', 'Stretched. Nice work');
    celebrate(before);
  }

  function voiceSettingsHtml() {
    if (!voiceOK) return '<div class="muted small" style="margin-top:8px">This browser has no speech voices.</div>';
    const list = englishVoices(); if (!voice) pickVoice();
    const best = list.some((v) => voiceTier(v) === 'Premium' || voiceTier(v) === 'Enhanced');
    return `<div class="field" style="margin:12px 0 0"><label>Voice</label>
        <select class="input" id="voice-pick">${list.length ? list.map((v) => `<option value="${esc(v.name)}" ${voice && v.name === voice.name ? 'selected' : ''}>${voiceTier(v) ? '★ ' : ''}${esc(v.name.replace(/\s*\((premium|enhanced)\)/i, ''))}${voiceTier(v) ? ` · ${voiceTier(v)}` : ''} (${esc(v.lang)})</option>`).join('') : '<option>Phone default</option>'}</select></div>
      <div class="chips" style="margin:8px 0 0">${[['slow', 'Calmer'], ['normal', 'Normal'], ['fast', 'Quicker']].map(([v, l]) => `<button class="chip ${(S.settings.voiceRate || 'normal') === v ? 'on' : ''}" data-act="voice-rate" data-v="${v}">${l}</button>`).join('')}
        <button class="chip" data-act="voice-test">🔈 Test</button></div>
      ${best ? '' : `<div class="muted tiny" style="margin-top:8px;line-height:1.5">${IS_IOS ? '<b>For a much more natural voice:</b> iPhone Settings → Accessibility → Spoken Content → Voices → English → download <b>Ava, Zoe or Evan (Premium)</b>. Then reopen LiftStreak and pick it here (marked ★).' : 'Tip: voices marked ★ sound the most natural. Your phone may let you download more in its text-to-speech settings.'}</div>`}`;
  }

  // ---------- monthly report card ----------
  const now0 = () => dateOf(todayKey());
  const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const ymOf = (k) => k.slice(0, 7);
  const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const ymName = (ym) => `${MONTH_FULL[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;
  const GRADES = [[0.95, 'A+', '#39d98a', 'Outstanding. Basically flawless.'], [0.85, 'A', '#39d98a', 'Excellent month. Real consistency.'], [0.75, 'B+', '#4fc3ff', 'Strong month. A few gaps to close.'],
    [0.65, 'B', '#4fc3ff', 'Good work. Push for more full days.'], [0.5, 'C', '#ffd23f', 'Halfway there. Build the habit.'], [0.3, 'D', '#ff8a3d', 'A slow month. Next one is yours.'], [-1, 'E', '#ff4d6a', 'Fresh start next month. You got this.']];
  function monthStats(ym) {
    const [y, m] = ym.split('-').map(Number), nd = new Date(y, m, 0).getDate(), today = todayKey(), first = firstKey();
    const toKg = S.settings.unit === 'lb' ? 0.4536 : 1;
    const o = { ym, days: 0, perfect: 0, workouts: 0, cal: 0, km: 0, vol: 0, glasses: 0, routines: 0, bestRun: 0 };
    let run = 0;
    for (let dd = 1; dd <= nd; dd++) {
      const k = `${ym}-${pad(dd)}`;
      if (k > today) break;
      if (k < first) continue;
      const st = dayStatus(k), d = S.days[k];
      if (k < today || st.full) o.days++;
      if (st.full) { o.perfect++; run++; o.bestRun = Math.max(o.bestRun, run); } else if (k < today) run = 0;
      if (st.l.done && !st.l.rest) o.workouts++;
      o.cal += st.c.cal;
      if (!d) continue;
      o.glasses += d.protein || 0;
      for (const c of d.cardio || []) o.km += num(c.km);
      for (const id in d.log) o.vol += logVol(d.log[id]) * toKg;
      if (d.warm && d.stretch) o.routines++;
    }
    o.prs = allPRs().filter((p) => p[0].startsWith(ym));
    o.badges = BADGES.filter((b) => (S.seenBadges[b.id] || '').startsWith(ym));
    o.rewards = (S.rewards || []).filter((r) => (r.unlocked || '').startsWith(ym));
    o.pct = o.days ? o.perfect / o.days : 0;
    const g = GRADES.find((x) => o.pct >= x[0]);
    o.grade = g[1]; o.gcol = g[2]; o.verdict = g[3];
    o.any = o.days > 0 && (o.perfect || o.workouts || o.cal || o.glasses);
    return o;
  }
  const repRows = (a) => [
    ['🔥', 'Perfect days', a.perfect, (v) => `${v}/${a.days}`],
    ['🏋️', 'Workouts', a.workouts],
    ['📈', 'Best streak', a.bestRun, (v) => `${v} d`],
    ['🏃', 'Cardio kcal', Math.round(a.cal)],
    ['📍', 'Distance', a.km, (v) => fmtDist(v)],
    ['⚖️', `Lifted (${S.settings.unit})`, Math.round(a.vol / (S.settings.unit === 'lb' ? 0.4536 : 1))],
    ['🥤', 'Protein glasses', a.glasses],
    ['🧘', 'Warm-up + stretch', a.routines]
  ];
  function reportModal(ym) {
    ui.rep = ym;
    const a = monthStats(ym), b = monthStats(ymAdd(ym, -1)), cur = ymOf(todayKey());
    const rb = repRows(b);
    const tiles = repRows(a).map(([ico, lbl, v, f], i) => {
      const pv = rb[i][2], dl = v - pv, fm = f || ((x) => Math.round(x).toLocaleString());
      return `<div class="rep-tile"><div class="l">${ico} ${lbl}</div><div class="v">${fm(v)}</div>
        <div class="tiny ${dl > 0 ? 'up' : dl < 0 ? 'down' : 'muted'}">${b.any ? (dl > 0 ? '▲ ' : dl < 0 ? '▼ ' : '= ') + (dl ? (f && i !== 0 ? f(Math.abs(dl)) : Math.round(Math.abs(dl)).toLocaleString()) : '') : '&nbsp;'}</div></div>`;
    }).join('');
    showModal(`<div class="row" style="justify-content:space-between;margin-bottom:10px">
        <button class="btn sm" data-act="rep-nav" data-v="-1">‹</button>
        <div style="text-align:center"><div class="muted tiny bold">REPORT CARD</div><div class="bold" style="font-size:18px">${ymName(ym)}</div></div>
        <button class="btn sm" data-act="rep-nav" data-v="1" ${ym >= cur ? 'disabled' : ''}>›</button></div>
      ${a.any ? `<div class="rep-grade" style="--gc:${a.gcol}"><div class="g">${a.grade}</div>
        <div class="grow"><div class="bold">${a.verdict}</div><div class="muted small">${Math.round(a.pct * 100)}% perfect days${ym === cur ? ' so far' : ''}</div></div></div>
      <div class="rep-grid">${tiles}</div>
      ${b.any ? `<div class="muted tiny" style="margin:6px 2px 0">▲▼ compared with ${MONTH_FULL[+ymAdd(ym, -1).slice(5) - 1]}</div>` : ''}
      ${a.prs.length ? `<div class="h2" style="margin-top:14px">🏆 ${a.prs.length} PR${a.prs.length === 1 ? '' : 's'}</div><div class="cardio-list">${a.prs.slice(-5).reverse().map(([k, n, w, r]) => `<div class="entry"><span>${esc(n)}</span><b>${w} ${S.settings.unit} × ${r}</b></div>`).join('')}</div>` : ''}
      ${a.badges.length || a.rewards.length ? `<div class="h2" style="margin-top:14px">🏅 Unlocked this month</div><div class="rep-badges">${a.badges.map((x) => `<span title="${esc(x.nm)}">${x.ico}</span>`).join('')}${a.rewards.map((r) => `<span title="${esc(r.nm)}">${r.ico}</span>`).join('')}</div>` : ''}
      <button class="btn primary block" data-act="rep-share" style="margin-top:14px">↗ Share report card</button>`
      : '<div class="empty-state"><div class="e">📅</div><div class="muted">Nothing logged this month</div></div>'}
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Close</button>`);
  }
  function reportCardToday() {
    const k = todayKey(), prev = ymAdd(ymOf(k), -1);
    if (+k.slice(8) > 7 || S.reportSeen === prev) return '';
    const a = monthStats(prev);
    if (!a.any) return '';
    return `<div class="card rep-today" style="--gc:${a.gcol}"><div class="row">
      <div class="rep-g-sm">${a.grade}</div>
      <div class="grow"><div class="muted tiny bold">REPORT CARD</div><div class="bold">Your ${MONTH_FULL[+prev.slice(5) - 1]} report card is ready</div>
        <div class="muted small">${a.perfect} perfect days · ${a.workouts} workouts · ${a.prs.length} PRs</div></div></div>
      <div class="grid2" style="margin:10px 0 0"><button class="btn sm primary" data-act="report" data-ym="${prev}">Open</button><button class="btn sm" data-act="rep-seen" data-ym="${prev}">Later</button></div></div>`;
  }
  async function makeReportImage(ym) {
    const a = monthStats(ym), W = 1080, H = 1350, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const font = (w, sz) => `${w} ${sz}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#16162a'); g.addColorStop(1, '#0b0b12');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffd23f'; c.font = font(900, 40); c.fillText('LIFTSTREAK · REPORT CARD', 70, 110);
    c.fillStyle = '#f4f4f8'; let fs = 76; c.font = font(900, fs); while (c.measureText(ymName(ym)).width > 620 && fs > 40) c.font = font(900, fs -= 4); c.fillText(ymName(ym), 70, 205);
    if (S.profile.name) { c.fillStyle = '#8d8da3'; c.font = font(700, 34); c.fillText(S.profile.name, 70, 255); }
    // grade disc
    c.fillStyle = a.gcol + '33'; c.beginPath(); c.arc(860, 190, 120, 0, Math.PI * 2); c.fill();
    c.strokeStyle = a.gcol; c.lineWidth = 10; c.stroke();
    c.fillStyle = a.gcol; c.font = font(900, a.grade.length > 1 ? 104 : 120); c.textAlign = 'center'; c.fillText(a.grade, 860, 230); c.textAlign = 'left';
    c.fillStyle = '#f4f4f8'; c.font = font(800, 40); c.fillText(a.verdict, 70, 380);
    c.fillStyle = '#8d8da3'; c.font = font(700, 32); c.fillText(`${Math.round(a.pct * 100)}% perfect days`, 70, 430);
    repRows(a).forEach(([ico, lbl, v, f], i) => {
      const x = 70 + (i % 2) * 480, y = 490 + Math.floor(i / 2) * 170;
      c.fillStyle = '#ffffff10'; roundRect(c, x, y, 460, 150, 28); c.fill();
      c.fillStyle = '#8d8da3'; c.font = font(700, 30); c.fillText(`${ico} ${lbl}`, x + 30, y + 52);
      c.fillStyle = '#f4f4f8'; c.font = font(900, 58); c.fillText(f ? f(v) : Math.round(v).toLocaleString(), x + 30, y + 120);
    });
    c.fillStyle = '#f4f4f8'; c.font = font(800, 36);
    c.fillText(`🏆 ${a.prs.length} PR${a.prs.length === 1 ? '' : 's'}   🏅 ${a.badges.length} badge${a.badges.length === 1 ? '' : 's'}${a.badges.length ? '  ' + a.badges.slice(0, 6).map((b) => b.ico).join(' ') : ''}`, 70, 1215);
    c.fillStyle = '#8d8da3'; c.font = font(700, 28); c.fillText('Made with LiftStreak', 70, 1285);
    return new Promise((res) => cv.toBlob(res, 'image/png'));
  }
  async function shareReport(ym) {
    const blob = await makeReportImage(ym), file = new File([blob], `liftstreak-${ym}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: `My ${ymName(ym)} LiftStreak report card` }); } catch (e) { /* cancelled */ } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    toast('💾', 'Report card saved');
  }

  // ---------- moving a rest day ----------
  // Rest on a gym day swaps with this week's next planned rest day, which takes the skipped workout.
  // Rest days per week never go up, so Rest can't be used as a free pass.
  const weekDays = (k) => wkDays(k);
  const hasLifted = (x) => { const d = S.days[x]; return !!(d && Object.values(d.log || {}).some((l) => (l.sets || []).some((st) => st.done))); };
  function clearSwap(x) { const d = S.days[x]; if (d) { delete d.wo; delete d.swap; } }
  function setDayWo(k, v) {
    if (flexOn(k)) {
      const d = day(k, true);
      if (v !== 'rest') { if (v === schedWo(k)) delete d.wo; else d.wo = v; return true; }
      if (hasLifted(k)) { toast('💤', "You've already lifted today. Untick your sets first to make it a rest day"); return false; }
      const used = wkDays(k).filter((x) => x !== k && S.days[x] && S.days[x].wo === 'rest').length;
      if (used >= flexMax()) {
        toast('💤', `You've had ${used} rest day${used === 1 ? '' : 's'} this week (1 week = 6 workouts). A missed day is still covered by your free rest day or an excuse`);
        return false;
      }
      const moving = schedWo(k);
      d.wo = 'rest';
      if (moving) toast('💤', `Rest day. ${S.workouts[moving].name} moves to tomorrow and the rest of your plan shifts by a day`);
      return true;
    }
    const d = day(k, true), sched = schedWo(k) || 'rest', partner = d.swap, today = todayKey();
    if (partner) {
      // the day that took the moved workout can switch to another workout freely
      if (plannedWo(k) && v !== 'rest') { d.wo = v; return true; }
      // otherwise undo the swap: put both days back the way the schedule had them
      if (partner < today || hasLifted(partner) || hasLifted(k)) {
        toast('💤', `This day was swapped with ${DAYS[dateOf(partner).getDay()]}, which has already happened. It can't be swapped back now`);
        return false;
      }
      clearSwap(partner); clearSwap(k);
      toast('↩️', `Swap undone. ${DAYS[dateOf(partner).getDay()]} is back to normal`);
      if ((plannedWo(k) || 'rest') === v) return true;
    }
    if (v !== 'rest') { if (v === sched) delete d.wo; else d.wo = v; return true; }
    // v === 'rest' on a gym day: find this week's next rest day to swap with
    const wk = weekDays(k), moving = plannedWo(k);
    const allowed = wk.filter((x) => !schedWo(x)).length, used = wk.filter((x) => !plannedWo(x)).length;
    if (used < allowed || !moving) { if (sched === 'rest') delete d.wo; else d.wo = 'rest'; return true; }
    const cand = wk.filter((x) => x !== k && x >= today && !plannedWo(x) && !hasLifted(x) && !(S.days[x] && S.days[x].swap));
    const target = cand.find((x) => !schedWo(x)) || cand[0];
    if (!target) {
      toast('💤', "You've used this week's rest day. A missed day is still covered by your free rest day or an excuse");
      return false;
    }
    const wn = S.workouts[moving].name, dn = DAYS[dateOf(target).getDay()];
    if (!confirm(`Rest ${k === today ? 'today' : 'on ' + DAYS[dateOf(k).getDay()]} instead of ${dn}?\n\n${dn} becomes your ${wn} day, so you still get every workout in this week.`)) return false;
    d.wo = 'rest'; d.swap = target;
    const td = day(target, true); td.wo = moving; td.swap = k;
    toast('🔄', `Rest day moved. ${dn}: ${wn}`);
    return true;
  }

  // spoken cues (coach and routines); falls back to silence when voice is off
  // iPhone Safari drops speech that is queued straight after cancel(), and stays
  // silent until the first utterance happens inside a tap; both handled here.
  const voiceOK = 'speechSynthesis' in window;
  let voice = null, curU = null, sayT = 0, unlocked = false, blankU = null;
  // the most natural English voices first: iPhone Premium / Enhanced (neural) voices, then good standard ones.
  // Novelty voices (Zarvox, Bubbles, ...) are left out.
  const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|organ|pipe|ralph|superstar|trinoids|whisper|wobble|zarvox|fred|kathy|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley/i;
  const GOOD = /ava|zoe|evan|samantha|daniel|karen|serena|tom|allison|susan|nathan|joelle|noelle|matilda|isha|rishi|moira|tessa|arthur|martha|catherine|gordon|aaron|nicky|siri/i;
  function voiceScore(v) {
    const id = `${v.name} ${v.voiceURI || ''}`;
    let sc = 0;
    if (/premium/i.test(id)) sc += 50; else if (/enhanced/i.test(id)) sc += 40;
    else if (/neural|natural|wavenet|online/i.test(id)) sc += 35; else if (/google/i.test(id)) sc += 25;
    if (/compact/i.test(id)) sc -= 5;
    if (GOOD.test(v.name)) sc += 6;
    if (v.localService) sc += 3;
    const nl = (navigator.language || 'en-US').toLowerCase(), vl = String(v.lang || '').toLowerCase().replace('_', '-');
    if (vl === nl) sc += 8; else if (vl === 'en-us' || vl === 'en-gb') sc += 3;
    return sc;
  }
  function englishVoices() {
    try {
      const seen = new Set();
      return (speechSynthesis.getVoices() || []).filter((v) => /^en/i.test(v.lang) && !NOVELTY.test(v.name) && !seen.has(v.name + v.lang) && seen.add(v.name + v.lang))
        .sort((a, b) => voiceScore(b) - voiceScore(a));
    } catch (e) { return []; }
  }
  const voiceTier = (v) => { const id = `${v.name} ${v.voiceURI || ''}`; return /premium/i.test(id) ? 'Premium' : /enhanced/i.test(id) ? 'Enhanced' : /neural|natural|wavenet|online/i.test(id) ? 'Natural' : ''; };
  function pickVoice() {
    const list = englishVoices(), want = S.settings.voiceName;
    voice = (want && list.find((v) => v.name === want)) || list[0] || null;
  }
  const voiceRate = () => ({ slow: 0.92, normal: 1, fast: 1.1 })[S.settings.voiceRate || 'normal'];
  if (voiceOK) { pickVoice(); try { speechSynthesis.addEventListener('voiceschanged', () => { pickVoice(); if (ui.tab === 'settings' && !document.querySelector('#voice-pick:focus')) render(); }); } catch (e) {} }
  function speakNow(text, opts) {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-US';
    u.rate = ((opts && opts.rate) || 1) * voiceRate(); u.pitch = 1; u.volume = 1;
    curU = u; // keep a reference so the browser doesn't drop it mid-sentence
    u.onend = u.onerror = () => { if (curU === u) curU = null; };
    if (speechSynthesis.paused) speechSynthesis.resume();
    speechSynthesis.speak(u);
  }
  function say(text, opts) {
    if (!voiceOK || S.settings.voice === false || !text) return false;
    try {
      clearTimeout(sayT);
      if (!(opts && opts.queue) && !(blankU && curU === blankU) && (speechSynthesis.speaking || speechSynthesis.pending)) {
        speechSynthesis.cancel();
        sayT = setTimeout(() => { try { speakNow(text, opts); } catch (e) {} }, 90);
      } else speakNow(text, opts);
      unlocked = true;
      return true;
    } catch (e) { return false; }
  }
  // call from a tap: wakes up speech on iPhone so later timed cues are heard
  function unlockSpeech() {
    if (!voiceOK || unlocked || S.settings.voice === false) return;
    unlocked = true;
    try { if (!voice) pickVoice(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'en-US'; curU = blankU = u; u.onend = u.onerror = () => { if (curU === u) curU = null; }; speechSynthesis.speak(u); } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => {
    if (!voiceOK || document.hidden) return;
    try { speechSynthesis.cancel(); if (speechSynthesis.paused) speechSynthesis.resume(); } catch (e) {} // iOS can come back with a stuck queue
  });
  // rest timer
  let audioCtx;
  function beep() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      [0, .25, .5].forEach((t) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
        g.gain.setValueAtTime(.25, audioCtx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + t + .2);
        o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + .22);
      });
    } catch (e) { /* no audio */ }
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }
  function startTimer(sec) {
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {}
    stopTimer();
    ui.timer = { end: Date.now() + sec * 1000, total: sec };
    let node = document.createElement('div');
    node.className = 'timer'; node.id = 'timer';
    document.body.appendChild(node);
    const tick = () => {
      if (!ui.timer) return;
      const left = Math.max(0, Math.round((ui.timer.end - Date.now()) / 1000));
      node.innerHTML = `<div class="grow"><div class="muted tiny bold">REST</div><div class="t">${Math.floor(left / 60)}:${pad(left % 60)}</div></div>
        <button class="btn sm" data-act="timer-add" data-v="-15">−15</button><button class="btn sm" data-act="timer-add" data-v="15">+15</button>
        <button class="btn sm primary" data-act="timer-stop">Skip</button>`;
      if (left <= 0) { beep(); stopTimer(); toast('⏱', 'Rest over. Next set!'); }
    };
    tick();
    ui.timer.iv = setInterval(tick, 500);
  }
  function stopTimer() {
    if (ui.timer) clearInterval(ui.timer.iv);
    ui.timer = null;
    const n = $('#timer'); if (n) n.remove();
  }

  // ---------- PHOTO PROOF ----------
  function readExifDate(buf) {
    try {
      const v = new DataView(buf);
      if (v.getUint16(0) !== 0xFFD8) return null;
      let o = 2;
      while (o < v.byteLength - 4) {
        const m = v.getUint16(o), len = v.getUint16(o + 2);
        if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
          const t = o + 10, le = v.getUint16(t) === 0x4949;
          const g16 = (p) => v.getUint16(p, le), g32 = (p) => v.getUint32(p, le);
          const str = (p, n) => { let s = ''; for (let i = 0; i < n; i++) { const c = v.getUint8(p + i); if (!c) break; s += String.fromCharCode(c); } return s; };
          const readIfd = (p) => {
            const n = g16(t + p), out = {};
            for (let i = 0; i < n; i++) {
              const e = t + p + 2 + i * 12, tag = g16(e);
              if (tag === 0x8769) out.exif = g32(e + 8);
              if (tag === 0x0132 || tag === 0x9003) out[tag] = str(t + g32(e + 8), 19);
            }
            return out;
          };
          const ifd0 = readIfd(g32(t + 4));
          const ex = ifd0.exif ? readIfd(ifd0.exif) : {};
          const s = ex[0x9003] || ifd0[0x0132];
          if (!s) return null;
          const [dd, tt] = s.split(' ');
          return dd.replace(/:/g, '-');
        }
        if ((m & 0xFF00) !== 0xFF00) break;
        o += 2 + len;
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  async function compress(file, maxSide) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const max = maxSide || 1080, sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      return await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.78));
    } finally { URL.revokeObjectURL(url); }
  }
  function openProof(kind) {
    const k = ui.date, d = day(k) || { proof: {} };
    const has = !!d.proof[kind];
    const fit = fitOn(k), shot = kind === 'heart' || kind === 'cardio2' || (kind === 'cardio' && fit);
    const title = kind === 'gym' ? '📸 Gym check-in' : kind === 'heart' ? '❤️ Whole-day heart rate' : kind === 'cardio2' ? '⌚ Screenshot 2 of 2: heart-rate zones' : kind === 'cardio' ? (fit ? '⌚ Screenshot 1 of 2: exercise summary' : '🏃 Cardio proof') : '🥤 Protein proof';
    const what = kind === 'gym' ? 'a photo of you at the gym' : kind === 'cardio2' ? 'a screenshot of the <b>Heart-rate zones</b> part of the same Fitbit workout: scroll down so the heart-rate graph and <b>Time in each zone</b> are on screen' : kind === 'heart' ? 'a screenshot of the <b>heart-rate graph for the whole day</b> in the Fitbit app (Today → Heart rate). Take it late in the evening so it covers your workout' : kind === 'cardio' ? (fit ? 'a screenshot of the <b>top of your Fitbit workout</b>: in the Fitbit app open Exercise and tap today\'s workout. It shows duration, calories, distance, steps, pace, heart rate, cardio load and zone minutes. Then add screenshot 2 (the zones). A treadmill or other photo doesn\'t count' : 'a photo of the treadmill or machine screen, your watch summary, or you on your walk') : 'a photo of you drinking your protein shake';
    const ai = shot ? (S.settings.aiKey ? `<p class="muted tiny" style="line-height:1.45">🤖 Claude checks it ${kind === 'heart' ? 'is a heart-rate screen for this day and reads your resting, low and high heart rate and your heart rate during your workout' : 'is your Fitbit workout from this day and, once both screenshots are in, reads every number: duration, calories, distance, steps, pace, average and max heart rate, cardio load, zone minutes and time in each zone'}. They show on Body → ❤️ Cardio.</p>` : '<p class="muted tiny" style="line-height:1.45">Add an Anthropic key under More → 🤖 AI and Claude will read your heart-rate numbers from it.</p>') : '';
    showModal(`<h3>${title}</h3>
      ${has ? `<img class="share-img" data-photo="${k}:${kind}" alt="">
        <div class="muted small" style="margin-bottom:12px">Saved ${new Date(d.proof[kind]).toLocaleString()}</div>` :
      `<p class="muted">${shot ? 'Add' : 'Take'} ${what} for <b>${k === todayKey() ? 'today' : esc(k)}</b>. The tick only counts with ${shot ? 'it' : 'a photo'}.</p>`}
      ${has && kind === 'heart' && d.heart ? heartLine(d.heart) : ''}${has && (kind === 'cardio' || kind === 'cardio2') && d.cardioHR && !d.cardioHR.pending ? fitStats(d.cardioHR) : ''}
      ${ai}
      ${shot ? `<label class="btn primary block">🖼 Choose screenshot<input type="file" accept="image/*" hidden data-proof="${kind}" data-lib="1"></label>` : `<div class="grid2">
        <label class="btn primary">📷 Camera<input type="file" accept="image/*" capture="environment" hidden data-proof="${kind}"></label>
        <label class="btn">🖼 Library<input type="file" accept="image/*" hidden data-proof="${kind}" data-lib="1"></label>
      </div>`}
      <p class="muted tiny">The ${shot ? 'screenshot' : 'photo'} must be ${shot ? 'from' : 'taken on'} ${k === todayKey() ? 'today' : esc(k)}: ${shot ? 'screenshots' : 'photos'} from other days are rejected.</p>
      ${has && shot && S.settings.aiKey && window.HeartAI ? `<button class="btn block" data-act="hr-read" data-kind="${kind === 'cardio2' ? 'cardio' : kind}" style="margin-bottom:8px">🔄 Read heart rate again</button>` : ''}
      ${has ? `<button class="btn block danger" data-act="del-proof" data-kind="${kind}">Remove photo</button>` : ''}
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Close</button>`);
  }
  // Fitbit cardio proof: two screenshots (summary, then heart-rate zones) and what Claude read from them
  function fitCardio(k, d, c) {
    const slot = (kind, n, lbl, tip) => `<div class="fit-slot ${d.proof[kind] ? 'ok' : ''}">
      ${d.proof[kind] ? `<img data-photo="${k}:${kind}" alt="">` : `<div class="fit-n">${n}</div>`}
      <div class="grow"><div class="bold small">${lbl}</div><div class="muted tiny">${d.proof[kind] ? 'Saved' : tip}</div></div>
      <button class="btn sm ${d.proof[kind] ? '' : 'primary'}" data-act="proof" data-kind="${kind}">${d.proof[kind] ? 'View' : 'Add'}</button></div>`;
    const h = d.cardioHR;
    return `<div class="fit-box"><div class="muted tiny bold" style="margin-bottom:6px">⌚ FITBIT EXERCISE: 2 SCREENSHOTS</div>
      ${slot('cardio', 1, 'Summary', 'Top of the workout page: duration, calories, heart rate…')}
      ${slot('cardio2', 2, 'Heart-rate zones', 'Scroll down: the graph and time in each zone')}
      ${h && !h.pending && (h.avg || h.dur) ? fitStats(h) : h && h.pending ? '<div class="muted tiny" style="margin-top:6px">⏳ Claude will read these when you\'re online.</div>' : ''}</div>`;
  }
  function fitStats(h) {
    const it = [];
    if (h.dur) it.push(['⏱', `${Math.floor(h.dur)}:${String(Math.round((h.dur % 1) * 60)).padStart(2, '0')}`, 'min']);
    if (h.cal) it.push(['🔥', h.cal, 'kcal']);
    if (h.km) it.push(['📏', fmtDist(h.km), '']);
    if (h.steps) it.push(['👣', h.steps.toLocaleString(), 'steps']);
    if (paceKm(h)) it.push(['⚡', paceKm(h), 'pace']);
    if (h.avg) it.push(['❤️', h.avg, 'avg bpm']);
    if (h.max) it.push(['📈', h.max, 'max bpm']);
    if (h.load) it.push(['🫀', h.load, 'cardio load']);
    if (h.azm) it.push(['🎯', h.azm, 'zone min']);
    const zs = (h.zones || []).filter((z) => z.minutes > 0), zt = zs.reduce((a, z) => a + z.minutes, 0) || 1;
    const ZC = { light: '#5b8def', moderate: '#39d98a', vigorous: '#ffbf47', peak: '#ff5a4e', 'fat burn': '#39d98a', cardio: '#ffbf47' };
    return `<div class="fit-stats">${it.map(([i, v, u]) => `<div><b>${i} ${esc(String(v))}</b><span>${u}</span></div>`).join('')}</div>
      ${zs.length ? `<div class="hm-effbar" style="margin-top:8px">${zs.map((z) => `<i style="width:${z.minutes / zt * 100}%;background:${ZC[z.name.toLowerCase()] || '#ff8a3d'}"></i>`).join('')}</div>
      <div class="muted tiny" style="margin-top:4px">${zs.map((z) => `${esc(z.name)} ${z.minutes} min`).join(' · ')}</div>` : ''}`;
  }
  // from 9 pm: what's still missing to close today with the Fitbit rules
  function nightCard(st) {
    const k = todayKey();
    if (!fitOn(k) || new Date().getHours() < 21 || st.full) return '';
    const miss = [];
    if (st.p.hNeed && !st.p.heart && !st.p.rest) miss.push(['heart', '❤️ Whole-day heart-rate screenshot']);
    const dd = S.days[k] || { proof: {} };
    if (st.c.fitbit && !st.c.photo && (st.c.met || dd.proof.cardio)) miss.push([dd.proof.cardio ? 'cardio2' : 'cardio', dd.proof.cardio ? '⌚ Zones screenshot (2 of 2)' : '⌚ Fitbit exercise screenshots']);
    if (!miss.length) return '';
    return `<div class="card night-card"><div class="row" style="gap:12px"><div style="font-size:30px">🌙</div>
      <div class="grow"><div class="bold">${new Date().getHours() >= 23 ? "It's 11 pm: close today's rings" : 'Before bed: close your rings'}</div>
      <div class="muted small">Upload before midnight or the day won't count.</div></div></div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">${miss.map(([kd, l]) => `<button class="btn sm primary" data-act="proof" data-kind="${kd}">${l}</button>`).join('')}</div></div>`;
  }
  // if the app is open at 11 pm, remind right away
  function scheduleNight() {
    const now = new Date(), at = new Date(now); at.setHours(23, 0, 0, 0);
    if (at <= now) at.setDate(at.getDate() + 1);
    setTimeout(() => {
      const st = dayStatus(todayKey());
      if (fitOn(todayKey()) && !st.full && !st.p.rest && (!st.p.heart || (st.c.met && !st.c.photo))) {
        toast('🌙', "It's 11 pm: upload today's heart-rate screenshot to close the day"); beep();
        if (S.settings.voice !== false) say("It's eleven. Upload today's heart rate screenshot to close your rings.");
      }
      render(); scheduleNight();
    }, Math.min(at - now, 2147483000));
  }
  function heartLine(h) {
    const bits = [];
    if (h.avg) bits.push(`avg <b>${h.avg}</b>`); if (h.max) bits.push(`peak <b>${h.max}</b>`);
    if (h.rest) bits.push(`resting <b>${h.rest}</b>`); if (h.min) bits.push(`low <b>${h.min}</b>`);
    if (h.wAvg) bits.push(`during workout ~<b>${h.wAvg}</b>${h.wMax ? ` (peak ~${h.wMax})` : ''}`);
    return bits.length ? `<div class="hr-line">❤️ ${bits.join(' · ')} bpm</div>` : h.pending ? '<div class="muted small" style="margin-bottom:10px">⏳ Claude hasn\'t read this yet.</div>' : '';
  }
  async function handleProofFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const kind = input.dataset.proof, k = ui.date;
    // the photo must have been taken on the day it proves
    const taken = readExifDate(await file.slice(0, 256 * 1024).arrayBuffer());
    const fallback = file.lastModified ? keyOf(new Date(file.lastModified)) : null;
    const when = taken || fallback;
    input.value = '';
    if (when && when !== k) {
      toast('⛔', `That photo is from ${when}, not ${k}.`);
      return;
    }
    const before = snapshot();
    const blob = await compress(file, kind === 'heart' || kind === 'cardio2' || (kind === 'cardio' && fitOn(k)) ? 1800 : 1080); // keep screenshot text readable
    await Photos.put(`${k}:${kind}`, blob);
    day(k, true).proof[kind] = Date.now();
    save();
    closeModal();
    toast('📸', 'Proof saved');
    if (window.HeartAI && kind === 'heart') HeartAI.read('heart', k, blob);
    else if (window.HeartAI && fitOn(k) && (kind === 'cardio' || kind === 'cardio2')) {
      const dd = day(k, true);
      if (dd.proof.cardio && dd.proof.cardio2) HeartAI.read('cardio', k);
      else setTimeout(() => toast('⌚', kind === 'cardio' ? 'Now add screenshot 2: scroll down to Heart-rate zones' : 'Now add screenshot 1: the top of the workout'), 900);
    }
    if (!sheet.classList.contains('hidden')) renderSheet();
    render();
    celebrate(before);
  }

  async function removeProof(k, kind) {
    await Photos.del(`${k}:${kind}`);
    const d = day(k, true); delete d.proof[kind];
    if (kind === 'heart') delete d.heart;
    if (kind === 'cardio' || kind === 'cardio2') delete d.cardioHR;
    save();
  }

  // ---------- STREAKS ----------
  function renderStreaks() {
    const bs = badgeState(), s = bs.s, t = bs.t, lv = levelOf(t.xp);
    const pct = (t.xp - lv.from) / (lv.to - lv.from) * 100;
    const g = S.settings.graceDays, tr = tierOf(s.perfect.cur);
    const sc = (key, ico, lbl, unit) => `<div class="streak"><div class="lbl">${ico} ${lbl}</div>
      <div class="big">${s[key].cur}<small>${unit}</small></div><div class="muted tiny" style="margin-top:6px">Best ${s[key].best}</div></div>`;

    // month calendar
    const now = dateOf(todayKey());
    const y = ui.calY ?? now.getFullYear(), m = ui.calM ?? now.getMonth();
    const first = new Date(y, m, 1), lead = (first.getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
    const graceSet = new Set(s.perfect.graceDays), bankSet = new Set(s.perfect.bankDays), freezeSet = new Set(s.perfect.freezeDays), punSet = new Set(s.perfect.punDays), excSet = excusedSet();
    let cal = '';
    for (let i = 0; i < lead; i++) cal += '<div class="c empty"></div>';
    for (let dd = 1; dd <= nd; dd++) {
      const k = keyOf(new Date(y, m, dd)), st = dayStatus(k);
      const future = k > todayKey();
      const cls = future ? '' : st.full ? 'full' : st.count >= 2 ? 'p2' : st.count ? 'p1' : '';
      cal += `<button class="c ${cls} ${k === todayKey() ? 'today' : ''}" data-act="cal-day" data-k="${k}" ${future ? 'disabled' : ''}>${s.perfect.pun[k] ? '⚔️' : excSet.has(k) && !st.full ? '🧾' : punSet.has(k) ? '🩹' : freezeSet.has(k) ? '🧊' : bankSet.has(k) ? '🛡️' : graceSet.has(k) ? '💤' : dd}</button>`;
    }

    return `
      <div class="top"><div><div class="sub">Rewards</div><h1>Streaks</h1></div>
        <button class="btn sm primary" data-act="share">↗ Share</button></div>
      <div class="card lvl-card">
        <div class="row"><div class="lvl-num">${lv.lv}</div>
          <div class="grow"><div class="bold" style="font-size:18px">${lv.title}</div><div class="muted small">${t.xp} XP · ${lv.to - t.xp} XP to level ${lv.lv + 1}</div></div>
          <div style="font-size:34px">🏅</div></div>
        <div class="xpbar"><i style="width:${pct}%"></i></div>
        <div class="muted tiny" style="margin-top:8px">+60 workout · +30 cardio · +20 protein · +40 perfect day</div>
      </div>
      ${(() => { const c = coinState(bs); return `<div class="card row coin-card"><div class="coin-big">🪙</div>
        <div class="grow"><div class="bold" style="font-size:18px">${c.bal} coins</div><div class="muted tiny" style="line-height:1.4">${COIN_TEXT}</div></div>
        <button class="btn sm primary" data-act="shop">🛍️ Shop</button></div>`; })()}
      ${(() => { const r = monthStats(ymOf(todayKey())); return `<div class="card row tap rep-row" data-act="report" style="--gc:${r.gcol}"><div class="rep-g-sm">${r.any ? r.grade : '–'}</div>
        <div class="grow"><div class="bold">📅 Monthly report card</div><div class="muted small">${MONTH_FULL[now0().getMonth()]} so far: ${r.perfect} perfect days · ${r.workouts} workouts · ${r.prs.length} PRs</div></div><span class="muted" style="font-size:22px">›</span></div>`; })()}
      <div class="card row tap" data-act="report-pdf"><div class="rep-g-sm" style="--gc:#4f8cff;font-size:20px">📄</div>
        <div class="grow"><div class="bold">Progress report (PDF)</div><div class="muted small">Everything in one file to send to your partner or coach</div></div><span class="muted" style="font-size:22px">›</span></div>
      ${rewardsSection(bs)}
      <div class="streak-grid" style="margin-top:12px">
        <div class="streak main ${tr.i ? 'tiered' : ''}" style="--tc:${tr.col}"><div class="lbl">${flame(s.perfect.cur)} Perfect-day streak</div>
          <div class="big">${s.perfect.cur}<small>day${s.perfect.cur === 1 ? '' : 's'}</small></div>
          <div class="muted small" style="margin-top:6px">Best ${s.perfect.best} · Rest days used this week: ${s.perfect.usedThisWeek}/${g}</div>
          ${s.perfect.atRisk ? `<div class="bank" style="color:var(--danger);display:block;margin-bottom:-2px">⚠️ At risk: finish today's punishment day</div>` : ''}
          <div class="tier-line">${tr.nm} flame${tr.next ? `<span class="muted"> · ${tr.next.min - s.perfect.cur} day${tr.next.min - s.perfect.cur === 1 ? '' : 's'} to ${tr.next.nm}</span>` : ''}</div>
          <div class="bank">🎁 Banked rest days: <b>${s.perfect.bank}</b>/${BANK_MAX}<span class="muted"> · earn 1 for every perfect week</span>${s.perfect.freezesLeft ? ` · 🧊 <b>${s.perfect.freezesLeft}</b> freeze${s.perfect.freezesLeft === 1 ? '' : 's'}` : ''}</div></div>
        ${sc('lift', '🏋️', 'Workouts', 'in a row')}
        ${sc('cardio', '🏃', 'Cardio', s.cardio.cur === 1 ? 'day' : 'days')}
        ${sc('protein', '🥤', 'Protein', s.protein.cur === 1 ? 'day' : 'days')}
        <div class="streak"><div class="lbl">📊 Totals</div>
          <div class="small" style="margin-top:8px;line-height:1.6">${t.workouts} workouts<br>${Math.round(t.cal).toLocaleString()} kcal<br>${Math.round(t.volume).toLocaleString()} kg lifted</div></div>
      </div>
      <div class="muted tiny" style="margin:8px 4px;line-height:1.5">💤 = missed day covered by your ${g} free rest day${g === 1 ? '' : 's'} per week. 1 week = 6 workouts; rest days don't count (before ${fmtD(wkFrom())}: Mon–Sun). ${flexOn(todayKey()) ? `😴 = a rest day you took (up to ${flexMax()} a week): rest days aren't planned, and your workouts move back a day.` : ''} 🛡️ = covered by a banked rest day. A perfect week (every day of it done) banks 1 extra, up to ${BANK_MAX}. ⚔️ = punishment day (after a day that would break the streak: ${S.settings.punishCardioMin} min cardio, ×${S.settings.punishSetMult} sets). 🩹 = missed day saved by a punishment day. 🧊 = covered by a streak freeze from the shop. 🧾 = excused with proof (emergency, trip or illness): paused, not broken.</div>
      ${cardioProgress()}
      ${excuseSection()}
      ${(() => { const p = allPRs().slice(-5).reverse(); return p.length ? `<div class="h2">Recent PRs <button class="link-btn" data-act="records">All records ›</button></div><div class="card">${p.map(([k, n, w, r2]) => `<div class="cardio-list"><div class="entry"><span>🏆 ${esc(n)}</span><span><b>${w} ${S.settings.unit} × ${r2}</b> <span class="muted tiny">${dateOf(k).getDate()} ${MONTHS[dateOf(k).getMonth()]}</span></span></div></div>`).join('')}</div>` : ''; })()}
      <div class="h2"><span>${MONTHS[m]} ${y}</span><span class="row" style="gap:6px">
        <button class="btn sm" data-act="cal-nav" data-v="-1">‹</button><button class="btn sm" data-act="cal-nav" data-v="1">›</button></span></div>
      <div class="card">
        <div class="cal-head">${'MTWTFSS'.split('').map((x) => `<div>${x}</div>`).join('')}</div>
        <div class="cal" style="margin-top:6px">${cal}</div>
      </div>
      <div class="h2"><span>Badges</span><span>${bs.list.filter((b) => b.got).length}/${bs.list.length}</span></div>
      <div class="badges">${bs.list.map((b) => `<div class="badge ${b.got ? 'got' : 'locked'}">
        <div class="ico">${b.ico}</div><div class="nm">${b.nm}</div><div class="ds">${b.ds}</div>
        ${b.got ? '' : `<div class="prog"><i style="width:${Math.min(100, b.val / b.need * 100)}%"></i></div>`}</div>`).join('')}</div>`;
  }

  // ---------- SHARE ----------
  async function makeShareCard(withPhoto) {
    const bs = badgeState(), s = bs.s, t = bs.t, lv = levelOf(t.xp);
    const W = 1080, H = 1350, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#1d1530'); g.addColorStop(.5, '#0b0b12'); g.addColorStop(1, '#2a1406');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const font = (w, sz) => `${w} ${sz}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    c.fillStyle = '#ffd23f'; c.font = font(900, 44); c.fillText('LIFTSTREAK', 70, 110);
    c.fillStyle = '#8d8da3'; c.font = font(700, 34);
    c.fillText(`${S.profile.name ? S.profile.name + ' · ' : ''}Level ${lv.lv} ${lv.title}`, 70, 165);

    let photoImg = null;
    if (withPhoto) {
      const k = todayKey();
      const u = (await Photos.url(`${k}:gym`)) || (await Photos.url(`${k}:cardio`)) || (await Photos.url(`${k}:protein`));
      if (u) photoImg = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = u; });
    }
    if (photoImg) {
      const x = 640, y = 220, w = 370, h = 460;
      c.save(); roundRect(c, x, y, w, h, 36); c.clip();
      const sc = Math.max(w / photoImg.width, h / photoImg.height);
      c.drawImage(photoImg, x + (w - photoImg.width * sc) / 2, y + (h - photoImg.height * sc) / 2, photoImg.width * sc, photoImg.height * sc);
      c.restore();
      c.strokeStyle = '#ffd23f'; c.lineWidth = 6; roundRect(c, x, y, w, h, 36); c.stroke();
    }
    c.font = font(400, 150); c.fillText('🔥', 60, 400);
    c.fillStyle = '#ffffff'; c.font = font(900, 230); c.fillText(String(s.perfect.cur), 230, 420);
    c.fillStyle = '#f4f4f8'; c.font = font(800, 52); c.fillText('day streak', 75, 500);
    c.fillStyle = '#8d8da3'; c.font = font(700, 34); c.fillText(`Best: ${s.perfect.best} day${s.perfect.best === 1 ? '' : 's'}`, 75, 560);

    const boxes = [['🏋️', s.lift.cur, 'workouts in a row', '#4f8cff'], ['🏃', s.cardio.cur, 'cardio days', '#ff6b3d'], ['🥤', s.protein.cur, 'protein days', '#39d98a']];
    boxes.forEach((b, i) => {
      const x = 70 + i * 320, y = 720;
      c.fillStyle = '#ffffff12'; roundRect(c, x, y, 300, 220, 32); c.fill();
      c.fillStyle = b[3]; c.fillRect(x + 30, y + 30, 60, 8);
      c.font = font(400, 56); c.fillText(b[0], x + 30, y + 110);
      c.fillStyle = '#fff'; c.font = font(900, 72); c.fillText(String(b[1]), x + 120, y + 112);
      c.fillStyle = '#8d8da3'; c.font = font(700, 28); c.fillText(b[2], x + 30, y + 180);
    });
    // last 28 days
    c.fillStyle = '#8d8da3'; c.font = font(800, 28); c.fillText('LAST 4 WEEKS', 70, 1010);
    for (let i = 0; i < 28; i++) {
      const k = addDays(todayKey(), i - 27), st = dayStatus(k);
      const x = 70 + (i % 14) * 68, y = 1040 + Math.floor(i / 14) * 68;
      c.fillStyle = st.full ? '#ffd23f' : st.count >= 2 ? '#ffd23f77' : st.count ? '#ffd23f33' : '#ffffff14';
      roundRect(c, x, y, 56, 56, 14); c.fill();
    }
    c.fillStyle = '#f4f4f8'; c.font = font(800, 34);
    c.fillText(`🏅 ${bs.list.filter((b) => b.got).length} badges · ${t.workouts} workout${t.workouts === 1 ? '' : 's'} · ${Math.round(t.volume).toLocaleString()} kg`, 70, 1260);
    return new Promise((res) => cv.toBlob(res, 'image/png'));
  }
  function roundRect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  async function openShare(withPhoto) {
    const blob = await makeShareCard(!!withPhoto);
    const url = URL.createObjectURL(blob);
    ui.shareBlob = blob;
    ui.progressUrl = await progressLink();
    const s = allStreaks();
    ui.shareText = `🔥 ${s.perfect.cur}-day streak on LiftStreak! 🏋️ ${s.lift.cur} workouts in a row · 🏃 ${s.cardio.cur} cardio days · 🥤 ${s.protein.cur} protein days`;
    showModal(`<h3>Share your streak</h3>
      <img class="share-img" src="${url}" alt="Streak card">
      <label class="row small" style="margin-bottom:12px"><input type="checkbox" data-act="share-photo" ${withPhoto ? 'checked' : ''}> Include today's proof photo</label>
      <button class="btn primary block" data-act="share-go">↗ Share image</button>
      <div class="grid2" style="margin-top:8px">
        <button class="btn" data-act="share-text">Copy text</button>
        <a class="btn" href="${url}" download="liftstreak.png">Save image</a>
      </div>
      <div class="h2" style="margin-top:18px">Progress link</div>
      <div class="muted small" style="margin-bottom:10px">A link that opens a read-only page with your streaks, calendar, badges and recent workouts as of now. Photos aren't included.${S.profile.name ? '' : ' Tip: set your name under More so the page shows it.'}</div>
      <div class="grid2" style="margin:0">
        <button class="btn" data-act="link-send">🔗 Send link</button>
        <button class="btn" data-act="link-copy">📋 Copy link</button>
      </div>
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Close</button>`);
  }

  // ---------- PROGRESS LINK (read-only snapshot in the URL) ----------
  // The snapshot lives after the # so it never reaches any server.
  const B32 = '0123456789abcdefghijklmnopqrstuv';
  function snapshotData() {
    const bs = badgeState(), s = bs.s, t = bs.t, lv = levelOf(t.xp);
    let cal = '';
    for (let i = 34; i >= 0; i--) {
      const k = addDays(todayKey(), -i), st = dayStatus(k);
      cal += B32[(st.l.done && !st.l.rest ? 1 : 0) | (st.c.done ? 2 : 0) | (st.p.done ? 4 : 0) | (st.l.rest ? 8 : 0) | (st.full ? 16 : 0)];
    }
    const exName = {};
    for (const id in S.workouts) for (const e of S.workouts[id].exercises) exName[e.id] = e.name;
    const recent = Object.keys(S.days).sort().reverse().filter((k) => {
      const d = S.days[k]; return Object.values(d.log).some((l) => l.sets.some((x) => x.done));
    }).slice(0, 6).map((k) => {
      const d = S.days[k], wid = plannedWo(k), w = wid && S.workouts[wid];
      const ex = Object.keys(d.log).filter((id) => exName[id]).map((id) => {
        const done = d.log[id].sets.filter((x) => x.done);
        if (!done.length) return null;
        const top = topSet(done);
        return [exName[id] + (d.prs && d.prs[id] ? ' 🏆' : ''), top.w, top.r, done.length];
      }).filter(Boolean);
      return [k, w ? w.name : 'Workout', w ? w.color : '#4f8cff', ex, liftProgress(k).done ? 1 : 0];
    });
    return {
      n: S.profile.name || '', at: Date.now(), u: S.settings.unit, g: S.settings.graceDays,
      lv: [lv.lv, lv.title, t.xp],
      st: ['perfect', 'lift', 'cardio', 'protein'].map((x) => [s[x].cur, s[x].best]), wk: s.perfect.usedThisWeek,
      t: [t.workouts, Math.round(t.cal), Math.round(t.volume), t.perfect],
      b: bs.list.filter((x) => x.got).map((x) => x.id), cal, rec: recent, today: todayKey(),
      bk: s.perfect.bank, pr: allPRs().slice(-8).reverse()
    };
  }
  const b64url = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64url = (str) => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
  async function pipe(bytes, Stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Stream('deflate'))).arrayBuffer()); }
  async function progressLink() {
    const raw = new TextEncoder().encode(JSON.stringify(snapshotData()));
    let code;
    if (typeof CompressionStream !== 'undefined') code = 'z' + b64url(await pipe(raw, CompressionStream));
    else code = 'j' + b64url(raw);
    return `${location.origin}${location.pathname}#p=${code}`;
  }
  async function readProgress(code) {
    let bytes = unb64url(code.slice(1));
    if (code[0] === 'z') bytes = await pipe(bytes, DecompressionStream);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  function renderViewer(p) {
    document.body.classList.add('viewer');
    $('#tabs').style.display = 'none';
    const who = p.n ? esc(p.n) + "'s" : 'My';
    const at = new Date(p.at);
    const names = [['🔥', 'Perfect days'], ['🏋️', 'Workouts in a row'], ['🏃', 'Cardio days'], ['🥤', 'Protein days']];
    let cal = '';
    const start = addDays(p.today, -34), lead = (dateOf(start).getDay() + 6) % 7;
    for (let i = 0; i < lead; i++) cal += '<div class="c empty"></div>';
    for (let i = 0; i < 35; i++) {
      const v = B32.indexOf(p.cal[i]), k = addDays(start, i);
      const cnt = (v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1);
      const cls = v & 16 ? 'full' : cnt >= 2 ? 'p2' : cnt ? 'p1' : '';
      cal += `<div class="c ${cls} ${k === p.today ? 'today' : ''}">${v & 16 ? '🔥' : dateOf(k).getDate()}</div>`;
    }
    const got = new Set(p.b);
    const recent = p.rec.map(([k, nm, col, ex, done]) => {
      const d = dateOf(k);
      return `<div class="card"><div class="row" style="margin-bottom:8px">
        <span class="wo-pill" style="background:${esc(col)}">${esc(nm)}</span>
        <span class="muted small grow">${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()]}</span>${done ? '<span style="color:var(--good)" class="bold">✓ Done</span>' : ''}</div>
        ${ex.map(([n, w, r2, sets]) => `<div class="cardio-list"><div class="entry"><span>${esc(n)}</span><span class="muted">${sets} × <b style="color:var(--text)">${w ? w + ' ' + esc(p.u) : ''} × ${r2}</b></span></div></div>`).join('')}</div>`;
    }).join('');
    view.innerHTML = `
      <div class="top"><div><div class="sub">LiftStreak · read-only</div><h1>${who} progress</h1></div></div>
      <div class="muted small" style="margin:-6px 4px 14px">Snapshot from ${DAYS[at.getDay()]} ${at.getDate()} ${MONTHS[at.getMonth()]}, ${pad(at.getHours())}:${pad(at.getMinutes())}</div>
      <div class="streak-grid">
        <div class="streak main"><div class="lbl"><span class="flame">🔥</span> Perfect-day streak</div>
          <div class="big">${p.st[0][0]}<small>day${p.st[0][0] === 1 ? '' : 's'}</small></div>
          <div class="muted small" style="margin-top:6px">Best ${p.st[0][1]} · Rest days used this week: ${p.wk}/${p.g}${p.bk !== undefined ? ` · 🎁 Banked: ${p.bk}` : ''}</div></div>
        ${names.slice(1).map(([ico, l], i) => `<div class="streak"><div class="lbl">${ico} ${l}</div><div class="big">${p.st[i + 1][0]}</div><div class="muted tiny" style="margin-top:6px">Best ${p.st[i + 1][1]}</div></div>`).join('')}
        <div class="streak"><div class="lbl">🏅 Level ${p.lv[0]}</div><div class="small" style="margin-top:8px;line-height:1.6">${esc(p.lv[1])}<br>${p.lv[2]} XP<br>${p.t[0]} workouts</div></div>
      </div>
      <div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-around;text-align:center">
        <div><div class="bold" style="font-size:22px">${p.t[3]}</div><div class="muted tiny">perfect days</div></div>
        <div><div class="bold" style="font-size:22px">${p.t[1].toLocaleString()}</div><div class="muted tiny">cardio kcal</div></div>
        <div><div class="bold" style="font-size:22px">${p.t[2].toLocaleString()}</div><div class="muted tiny">kg lifted</div></div></div></div>
      <div class="h2">Last 5 weeks</div>
      <div class="card"><div class="cal-head">${'MTWTFSS'.split('').map((x) => `<div>${x}</div>`).join('')}</div><div class="cal" style="margin-top:6px">${cal}</div>
        <div class="muted tiny" style="margin-top:10px">🔥 = lifting, cardio and protein all done</div></div>
      ${p.pr && p.pr.length ? `<div class="h2">🏆 Recent PRs</div><div class="card">${p.pr.map(([k, n, w, r2]) => `<div class="cardio-list"><div class="entry"><span>${esc(n)}</span><span><b>${w} ${esc(p.u)} × ${r2}</b> <span class="muted tiny">${dateOf(k).getDate()} ${MONTHS[dateOf(k).getMonth()]}</span></span></div></div>`).join('')}</div>` : ''}
      ${recent ? `<div class="h2">Recent workouts</div>${recent}` : ''}
      <div class="h2"><span>Badges</span><span>${got.size}/${BADGES.length}</span></div>
      <div class="badges">${BADGES.map((b) => `<div class="badge ${got.has(b.id) ? 'got' : 'locked'}"><div class="ico">${b.ico}</div><div class="nm">${b.nm}</div><div class="ds">${b.ds}</div></div>`).join('')}</div>
      <a class="btn block" href="${location.pathname}" style="margin-top:20px;text-decoration:none">Open my own LiftStreak</a>`;
  }

  // ---------- PLAN ----------
  const COLORS = ['#2f7cf6', '#1fae4b', '#8b4cf6', '#ff6b3d', '#e83e8c', '#00b8d4', '#ffb300', '#ff4d6a'];
  function flexFold() {
    return `<details class="card fold"><summary>💤 Rest days · <span class="muted">when you need them, up to ${flexMax()} a week</span></summary>
      <div style="margin-top:12px">
        <div class="chips" style="margin:0">${[1, 2, 3].map((n) => `<button class="chip ${flexMax() === n ? 'on' : ''}" data-act="flex-n" data-v="${n}">Up to ${n} a week</button>`).join('')}</div>
        <div class="muted small" style="margin-top:10px;line-height:1.5">No rest day is planned. On a day you need one, tap <b>Rest</b> on Today: that workout moves to the next day and everything after shifts by 1, so no workout gets skipped. <b>1 week = 6 workouts</b>; rest days don't count, so a week with rest days is longer than 7 days. Rotation: ${rotCycle().map((id) => esc(S.workouts[id].name.replace(/^Workout\s*/i, '') || id)).join(' → ') || 'your workouts'}. Next 7 days if you don't rest:</div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const k2 = addDays(todayKey(), i), id = plannedWo(k2); return `<span class="chip" style="cursor:default${id ? `;background:${S.workouts[id].color};color:#fff;border-color:transparent` : ''}">${DAYS[dateOf(k2).getDay()].slice(0, 3)} ${id ? esc(S.workouts[id].name.replace(/^Workout\s*/i, '') || id) : '💤'}</span>`; }).join('')}</div>
      </div></details>`;
  }
  function oldRestFold() {
    return `      <details class="card fold"><summary>💤 Rest days per week · <span class="muted">${restDaysNow()}</span></summary>
      <div style="margin-top:12px">
        <div class="chips" style="margin:0">${[1, 2].map((n) => `<button class="chip ${restDaysNow() === n ? 'on' : ''}" data-act="rest-n" data-v="${n}">${n} rest day${n === 1 ? '' : 's'}</button>`).join('')}</div>
        ${restDaysNow() === 2 ? `<div class="field" style="margin:12px 0 0"><label>Second rest day</label><select class="input" data-act-change="rest-d2">${WEEK.filter((dw) => !restSet({ d2: -1 }).has(dw)).map((dw) => `<option value="${dw}" ${restPlanFor(todayKey()).d2 === dw ? 'selected' : ''}>${DAYS[dw]}</option>`).join('')}</select></div>
        <div class="muted small" style="margin-top:10px;line-height:1.5">Training days rotate through ${rotCycle().map((id) => esc(S.workouts[id].name.replace(/^Workout\s*/i, '') || id)).join(' → ') || 'your workouts'}, so no workout gets skipped. Next 7 days:</div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const k2 = addDays(todayKey(), i), id = plannedWo(k2); return `<span class="chip" style="cursor:default${id ? `;background:${S.workouts[id].color};color:#fff;border-color:transparent` : ''}">${DAYS[dateOf(k2).getDay()].slice(0, 3)} ${id ? esc(S.workouts[id].name.replace(/^Workout\s*/i, '') || id) : '💤'}</span>`; }).join('')}</div>`
        : `<div class="muted small" style="margin-top:10px;line-height:1.5">1 rest day suits most people on this plan. Pick 2 if you're new to lifting, sleep badly, are cutting hard, or feel run down. Changing this only affects today onwards.</div>`}
      </div></details>`;
  }
  function renderPlan() {
    if (!S.workouts[ui.planWo]) ui.planWo = S.order[0];
    const w = S.workouts[ui.planWo];
    const opts = (sel) => `<option value="">Rest</option>` + S.order.map((id) => `<option value="${id}" ${sel === id ? 'selected' : ''}>${esc(S.workouts[id].name)}</option>`).join('');
    const sched = [1, 2, 3, 4, 5, 6, 0].map((dw) => `<div class="sched-row"><span class="bold">${DAYS[dw]}</span>
      <select class="input" data-sched="${dw}">${opts(S.schedule[dw])}</select></div>`).join('');
    const exs = w ? w.exercises.map((e, i) => `<div class="plan-ex">
        <div class="thumb" data-anim="${animFor(e)}" data-color="${w.color}"></div>
        <div class="grow"><div class="bold">${esc(e.name)}</div><div class="muted small">${e.sets} × ${e.repMin}–${e.repMax} · ${e.type}</div></div>
        <div class="mini-btns">
          <button data-act="ex-move" data-i="${i}" data-v="-1">↑</button><button data-act="ex-move" data-i="${i}" data-v="1">↓</button>
          <button data-act="edit-ex" data-wo="${w.id}" data-ex="${e.id}">✎</button>
        </div></div>`).join('') : '';
    return `
      <div class="top"><div><div class="sub">Programme</div><h1>Plan</h1></div></div>
      <div class="wo-tabs">${S.order.map((id) => `<button data-act="plan-wo" data-v="${id}" ${id === ui.planWo ? 'data-on' : ''} style="${id === ui.planWo ? `background:${S.workouts[id].color};border-color:transparent;color:#fff` : ''}">${esc(S.workouts[id].name)}</button>`).join('')}
        <button data-act="add-wo">✨ New</button></div>
      ${w ? `<div class="card" style="margin-top:12px">
        <div class="grid2">
          <div class="field"><label>Name</label><input class="input" data-wfield="name" value="${esc(w.name)}"></div>
          <div class="field"><label>Focus</label><input class="input" data-wfield="subtitle" value="${esc(w.subtitle || '')}"></div>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">${COLORS.map((col) => `<button data-act="wo-color" data-v="${col}" style="width:30px;height:30px;border-radius:50%;background:${col};${w.color === col ? 'outline:3px solid #fff;outline-offset:2px' : ''}"></button>`).join('')}</div>
      </div>
      <div class="card">${exs || '<div class="empty-state"><div class="e">🏋️</div><div class="muted">No exercises yet</div></div>'}
        <button class="btn block" data-act="new-ex" style="margin-top:10px">＋ Add exercise</button>
      </div>
      ${window.AICheck ? AICheck.planHtml(w) : ''}
      <button class="btn block danger" data-act="del-wo">Delete ${esc(w.name)}</button>` : ''}
      <div class="h2">${flexOn(todayKey()) ? 'Workout order' : restDaysNow() === 2 ? 'Workouts and main rest day' : 'Weekly schedule'}</div>
      ${flexOn(todayKey()) ? `<div class="muted small" style="margin:-4px 4px 8px;line-height:1.45">Your workouts follow this order, Monday first, one a day. Rest days aren't planned: take one when you need it (Rest on Today) and the plan moves back a day.</div>` : ''}
      <div class="card">${sched}</div>
      ${flexOn(todayKey()) ? flexFold() : oldRestFold()}
      <details class="card fold"><summary>🎯 Daily goals & rules</summary>
      <div style="margin-top:12px">
        <div class="grid2">
          <div class="field"><label>Cardio calories</label><input class="input" inputmode="numeric" data-setting="cardioCal" value="${S.settings.cardioCal}"></div>
          <div class="field"><label>Cardio minutes</label><input class="input" inputmode="numeric" data-setting="cardioMin" value="${S.settings.cardioMin}"></div>
        </div>
        <div class="grid2">
          <div class="field"><label>Protein glasses</label><input class="input" inputmode="numeric" data-setting="proteinGlasses" value="${S.settings.proteinGlasses}"></div>
          <div class="field"><label>Free rest days / week</label><input class="input" inputmode="numeric" data-setting="graceDays" value="${S.settings.graceDays}"></div>
        </div>
        <div class="grid2">
          <div class="field"><label>Punishment cardio (min)</label><input class="input" inputmode="numeric" data-setting="punishCardioMin" value="${S.settings.punishCardioMin}"></div>
          <div class="field"><label>Punishment sets ×</label><input class="input" inputmode="decimal" data-setting="punishSetMult" value="${S.settings.punishSetMult}"></div>
        </div>
        <div class="grid2">
          <div class="field"><label>Sessions at top reps before adding weight</label><input class="input" inputmode="numeric" data-setting="progressSessions" value="${S.settings.progressSessions}"></div>
          <div class="field"><label>Excused days per month</label><input class="input" inputmode="numeric" data-setting="excuseMonth" value="${S.settings.excuseMonth}"></div>
        </div>
        <div class="grid2">
          <div class="field"><label>Bodyweight (${S.settings.unit}) for cardio kcal</label><input class="input" inputmode="decimal" data-setting="bodyWeight" placeholder="e.g. ${isMi() ? 165 : 75}" value="${S.settings.bodyWeight ? Math.round(S.settings.bodyWeight * (isMi() ? 2.20462 : 1)) : ''}"></div>
        </div>
        <div class="grid2" style="margin:0">
          <div class="field"><label>Rest: compound (s)</label><input class="input" inputmode="numeric" data-setting="restCompound" value="${S.settings.restCompound}"></div>
          <div class="field"><label>Rest: isolation (s)</label><input class="input" inputmode="numeric" data-setting="restIsolation" value="${S.settings.restIsolation}"></div>
        </div>
      </div></details>`;
  }
  function editExercise(woId, exId) {
    const w = S.workouts[woId];
    const e = exId ? w.exercises.find((x) => x.id === exId) : { id: '', name: '', sets: 3, repMin: 8, repMax: 12, type: 'compound', anim: 'auto', notes: '' };
    ui.edit = { woId, exId };
    showModal(`<h3>${exId ? 'Edit exercise' : 'New exercise'}</h3>
      <div class="ex-big" id="ed-prev" style="margin-bottom:8px"></div>
      <div id="ed-mus" style="margin-bottom:10px"></div>
      <div class="field" style="margin-bottom:10px"><label>${exId ? 'Name' : 'Search exercises or type your own'}</label>
        <input class="input" id="ed-name" value="${esc(e.name)}" placeholder="e.g. squat, curl, lat pulldown" autocomplete="off"></div>
      <div id="ed-sug"></div>
      <div id="ed-alt"></div>
      <div class="grid3">
        <div class="field"><label>Sets</label><input class="input" id="ed-sets" inputmode="numeric" value="${e.sets}"></div>
        <div class="field"><label>Reps min</label><input class="input" id="ed-min" inputmode="numeric" value="${e.repMin}"></div>
        <div class="field"><label>Reps max</label><input class="input" id="ed-max" inputmode="numeric" value="${e.repMax}"></div>
      </div>
      <div class="grid2">
        <div class="field"><label>Type (rest timer)</label><select class="input" id="ed-type">
          <option value="compound" ${e.type === 'compound' ? 'selected' : ''}>Compound</option>
          <option value="isolation" ${e.type === 'isolation' ? 'selected' : ''}>Isolation</option></select></div>
        <div class="field"><label>Animation</label><select class="input" id="ed-anim">
          <option value="auto">Auto (from name)</option>
          ${ExAnim.patterns.map((p) => `<option value="${p.id}" ${e.anim === p.id ? 'selected' : ''}>${p.label}</option>`).join('')}</select></div>
      </div>
      <div class="field" style="margin-bottom:12px"><label>Notes / cues</label><input class="input" id="ed-notes" value="${esc(e.notes || '')}" placeholder="Seat height 4, slow negatives"></div>
      <button class="btn primary block" data-act="save-ex">Save</button>
      ${exId ? '<button class="btn block danger" data-act="del-ex" style="margin-top:8px">Delete exercise</button>' : ''}
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Cancel</button>`);
    const prev = () => {
      const box = $('#ed-prev'); box.innerHTML = '';
      const a0 = $('#ed-anim').value, nm = $('#ed-name').value, a = a0 === 'auto' ? autoAnim(nm) : a0;
      box.dataset.anim = a; box.dataset.mus = nm; box.dataset.color = w.color;
      mountAnims(box.parentNode);
      $('#ed-mus').innerHTML = musclesHtml(nm, a);
      renderAlt();
    };
    ui.edit.prev = prev;
    prev();
    $('#ed-anim').onchange = prev;
    $('#ed-name').oninput = () => { prev(); renderSug(); };
    renderSug();
    if (!exId) setTimeout(() => $('#ed-name').focus(), 350);
  }
  // other exercises for the same muscles, to swap in
  function renderAlt() {
    const box = $('#ed-alt'); if (!box || !window.Muscles) return;
    const nm = $('#ed-name').value.trim(), a0 = $('#ed-anim').value;
    const known = ExLib.find(nm);
    if (!nm || !(known || ui.edit.exId) || (!known && a0 === 'auto' && autoAnim(nm) === 'generic')) { box.innerHTML = ''; return; }
    const a = a0 === 'auto' ? autoAnim(nm) : a0;
    const alts = Muscles.alternatives(nm, a, 6);
    if (!alts.length) { box.innerHTML = ''; return; }
    const m = Muscles.of(nm, a), color = S.workouts[ui.edit.woId].color;
    box.innerHTML = `<div class="muted tiny bold" style="margin:0 2px 6px">🔁 SAME MUSCLES (${esc(m.p.map(Muscles.name).join(', ').toUpperCase())}): SWAP FOR</div>
      <div class="sug" style="margin-bottom:12px">${alts.map((x) => { const xm = Muscles.of(x.name, x.anim); return `<button class="sug-item" data-act="lib-pick" data-name="${esc(x.name)}">
        <div class="sug-thumb" data-anim="${x.anim}" data-color="${color}"></div>
        <div class="grow"><div class="bold">${esc(x.name)}</div><div class="muted tiny">${xm.p.map(Muscles.name).join(' · ')}${xm.s.length ? ` <span style="opacity:.7">+ ${xm.s.slice(0, 2).map(Muscles.name).join(', ')}</span>` : ''}</div></div>
        <span class="sug-add">⇄</span></button>`; }).join('')}</div>`;
    mountAnims(box);
  }
  // library suggestions under the name field
  function renderSug(group) {
    const box = $('#ed-sug'); if (!box) return;
    const q = $('#ed-name').value.trim();
    const color = S.workouts[ui.edit.woId].color;
    let items;
    if (group) items = ExLib.byGroup(group);
    else if (q) {
      items = ExLib.search(q, 8);
      if (items.some((x) => x.name.toLowerCase() === q.toLowerCase())) items = []; // already picked
    } else items = null;
    const tpls = ui.edit.exId ? [] : group ? ExLib.templates.forGroup(group) : q ? ExLib.templates.match(q) : [];
    const tplHtml = tpls.length ? tplCards(tpls, ui.edit.woId) : '';
    if (items === null) {
      box.innerHTML = ui.edit.exId ? '' : `<div class="muted tiny bold" style="margin:-2px 2px 6px">OR BROWSE BY MUSCLE</div>
        <div class="chips" style="margin:0 0 12px">${ExLib.groups.map((g) => `<button class="chip" data-act="lib-group" data-g="${g}">${g}</button>`).join('')}</div>`;
      return;
    }
    if (!items.length && tplHtml) { box.innerHTML = tplHtml; mountAnims(box); return; }
    if (!items.length) {
      box.innerHTML = q && !ExLib.find(q) ? `<div class="muted small" style="margin:-4px 2px 12px">No match in the library. "${esc(q)}" will be added as your own exercise, so pick its animation below.</div>` : '';
      return;
    }
    box.innerHTML = tplHtml + `${tplHtml ? '<div class="muted tiny bold" style="margin:0 2px 6px">SINGLE EXERCISES</div>' : ''}${group ? `<div class="row" style="margin:-2px 2px 6px;justify-content:space-between"><span class="muted tiny bold">${esc(group.toUpperCase())} · ${items.length}</span><button class="btn sm" data-act="lib-group" data-g="">✕</button></div>` : ''}
      <div class="sug">${items.map((x) => `<button class="sug-item" data-act="lib-pick" data-name="${esc(x.name)}">
        <div class="sug-thumb" data-anim="${x.anim}" data-color="${color}"></div>
        <div class="grow"><div class="bold">${esc(x.name)}</div><div class="muted tiny">${x.group} · ${x.sets} × ${x.repMin}–${x.repMax} · ${x.type}</div></div>
        <span class="sug-add">＋</span></button>`).join('')}</div>`;
    mountAnims(box);
  }
  // ---- ready-made workouts ----
  const tplMinutes = (t) => Math.max(10, Math.round(t.ex.reduce((a, x) => a + x.sets, 0) * 2.3 / 5) * 5);
  function tplCards(tpls, mergeInto) {
    const into = mergeInto && S.workouts[mergeInto];
    return `<div class="muted tiny bold" style="margin:-2px 2px 6px">📋 READY-MADE WORKOUTS</div>
      ${tpls.map((t) => `<div class="tpl">
        <div class="bold" style="font-size:16px">${esc(t.name)}</div>
        <div class="muted tiny">${esc(t.focus)} · ${t.ex.length} exercises · ~${tplMinutes(t)} min</div>
        <div class="tpl-thumbs">${t.ex.slice(0, 6).map((x) => `<div class="tpl-thumb" data-anim="${x.anim}" data-color="#4f8cff"></div>`).join('')}</div>
        <div class="tiny muted" style="line-height:1.5">${t.ex.map((x) => `${esc(x.name)} <b style="color:var(--text)">${x.sets}×${x.repMin}–${x.repMax}</b>`).join(' · ')}</div>
        <div class="${into ? 'grid2' : ''}" style="margin:10px 0 0">
          <button class="btn sm primary ${into ? '' : 'block'}" data-act="tpl-new" data-id="${t.id}">＋ Add as new workout</button>
          ${into ? `<button class="btn sm" data-act="tpl-merge" data-id="${t.id}">＋ Add all to ${esc(into.name)}</button>` : ''}
        </div>
      </div>`).join('')}`;
  }
  const tplById = (id) => ExLib.templates.list.find((t) => t.id === id);
  const tplExercises = (t) => t.ex.map((x) => ({ id: uid(), name: x.name, sets: x.sets, repMin: x.repMin, repMax: x.repMax, type: x.type, anim: x.anim, notes: '' }));
  function renderTplRes(q) {
    const box = $('#tpl-res'); if (!box) return;
    const res = q.trim() ? ExLib.templates.match(q) : [];
    box.innerHTML = res.length ? tplCards(res, null) : q.trim() ? '<div class="muted small" style="margin:0 2px 12px">No ready-made workout for that. Try legs, abs, chest, back, shoulders, arms, glutes, push, pull or full body.</div>' : '';
    mountAnims(box);
  }
  function addWorkout(name, subtitle, exercises) {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((l) => !S.workouts[l]);
    const id = letters[0] || uid();
    S.workouts[id] = { id, name, subtitle, color: COLORS[S.order.length % COLORS.length], exercises };
    S.order.push(id); ui.planWo = id; save();
    return id;
  }
  function chooseDayModal(id) {
    const w = S.workouts[id];
    showModal(`<h3>✅ ${esc(w.name)} added</h3>
      <p class="muted" style="margin-top:-6px">Which day do you want to do it? You can change this any time in Plan → Weekly schedule.</p>
      <div class="days-pick">${[1, 2, 3, 4, 5, 6, 0].map((dw) => { const cur = S.schedule[dw]; return `<button class="day-btn" data-act="tpl-day" data-wo="${id}" data-d="${dw}">
        <b>${DAYS[dw].slice(0, 3)}</b><span>${cur && S.workouts[cur] ? esc(S.workouts[cur].name) : 'Rest'}</span></button>`; }).join('')}</div>
      <button class="btn block" data-act="aic-run" data-wo="${id}" style="margin-top:12px">🤖 Ask AI to check it</button>
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Not now</button>`);
  }
  function pickLib(name) {
    const x = ExLib.find(name); if (!x) return;
    $('#ed-name').value = x.name; $('#ed-sets').value = x.sets; $('#ed-min').value = x.repMin; $('#ed-max').value = x.repMax;
    $('#ed-type').value = x.type; $('#ed-anim').value = x.anim;
    ui.edit.prev(); renderSug();
    $('#ed-sug').innerHTML = `<div class="pr-hint" style="margin:-4px 2px 12px">${ui.edit.exId ? `🔁 Swapped to ${esc(x.name)}. Tap Save to keep it` : `✓ ${esc(x.name)} added from the library. Adjust sets and reps if you like, then Save`}.</div>`;
    $('#ed-name').blur();
  }
  function saveExercise() {
    const { woId, exId } = ui.edit, w = S.workouts[woId];
    const name = $('#ed-name').value.trim();
    if (!name) return toast('✏️', 'Give the exercise a name');
    const vals = {
      name, sets: Math.max(1, Math.min(10, parseInt($('#ed-sets').value) || 1)),
      repMin: Math.max(1, parseInt($('#ed-min').value) || 1), repMax: Math.max(1, parseInt($('#ed-max').value) || 1),
      type: $('#ed-type').value, anim: $('#ed-anim').value, notes: $('#ed-notes').value.trim()
    };
    if (vals.repMax < vals.repMin) [vals.repMin, vals.repMax] = [vals.repMax, vals.repMin];
    let ex;
    if (exId) { ex = w.exercises.find((x) => x.id === exId); Object.assign(ex, vals); }
    else w.exercises.push(Object.assign({ id: uid() }, vals));
    // today's sets follow the new set count (done sets are kept unless you asked for fewer)
    const k = ui.date, d = S.days[k], l = ex && d && d.log && d.log[ex.id];
    if (l && plannedWo(k) === woId) {
      const want = Math.max(vals.sets, isPun(k) ? punSets(ex) : 0);
      while (l.sets.length < want) { const last = l.sets[l.sets.length - 1] || {}; l.sets.push({ w: last.w || '', r: last.r || '', done: false }); }
      while (l.sets.length > want) {
        const i = l.sets.map((x) => x.done).lastIndexOf(false);
        l.sets.splice(i >= 0 ? i : l.sets.length - 1, 1);
      }
      if (!exDone(d, ex)) d.finished = false;
      recordHist(ex, k); updatePR(ex, k);
    }
    save(); closeModal(); rerenderAll();
  }

  // ---------- SETTINGS ----------
  function renderSettings() {
    const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    return `
      <div class="top"><div><div class="sub">Settings</div><h1>More</h1></div></div>
      <div class="card">
        <div class="field" style="margin-bottom:10px"><label>Your name (shown on share cards)</label><input class="input" data-profile="name" value="${esc(S.profile.name)}" placeholder="Name"></div>
        <div class="field" style="margin-bottom:10px"><label>Units</label><div class="muted small">Metric: kg and g, km, m and cm. Imperial numbers on screenshots are converted for you.</div>
          <div class="muted small" style="margin-top:6px">🏋️ Dumbbells: log the weight of <b>one</b> dumbbell. Volume counts both (×2) for moves with a dumbbell in each hand; one-dumbbell moves (goblet squat, pullover, overhead extension) count as logged.${S.dbHalved ? ` Your older dumbbell logs were halved to match. <button class="btn sm" data-act="db-undo" style="margin-top:6px">They were already per dumbbell: undo</button>` : ''}</div></div>
        <div class="field"><label>Appearance</label><div class="chips" style="margin-top:0">
          ${[['dark', '🌙 Night'], ['light', '☀️ Day'], ['auto', '🌓 Auto']].map(([m, l]) => `<button class="chip ${(S.settings.mode || 'dark') === m ? 'on' : ''}" data-act="mode" data-v="${m}">${l}</button>`).join('')}</div>
          <div class="muted tiny" style="margin-top:6px">Auto follows your phone's light or dark setting.</div></div>
      </div>
      <div class="h2">🎙 Coach & figure</div>
      <div class="card">
        <div class="row"><div class="grow"><div class="bold">Voice coach</div><div class="muted small">Counts reps, rest and warm-up moves out loud. Works with AirPods.</div>
          </div>
          <button class="check ${S.settings.voice !== false ? 'on' : ''}" data-act="toggle-voice">${CHECK_SVG}</button></div>
        ${S.settings.voice !== false ? voiceSettingsHtml() : ''}
        <div class="row" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)"><div class="grow"><div class="bold">Count reps from phone motion <span class="chip" style="cursor:default;padding:1px 7px;font-size:10px">beta</span></div><div class="muted small">Hold the phone or keep it in a pocket that moves with you. Off = the coach counts to the tempo.</div></div>
          <button class="check ${S.settings.motion ? 'on' : ''}" data-act="toggle-motion">${CHECK_SVG}</button></div>
        <div class="field" style="margin:12px 0 0;padding-top:12px;border-top:1px solid var(--line)"><label>Rep tempo (seconds down · pause · up)</label><div class="chips" style="margin-top:0">
          ${[['natural', 'Natural'], ['2-0-1', '2·0·1'], ['3-1-1', '3·1·1'], ['4-0-2', '4·0·2']].map(([v, l]) => `<button class="chip ${(S.settings.tempo || 'natural') === v ? 'on' : ''}" data-act="tempo" data-v="${v}">${l}</button>`).join('')}</div>
          <div class="muted tiny" style="margin-top:6px">The 3D demos move at this speed. The coach uses 2·0·1 when this is Natural.</div></div>
        <div class="field" style="margin:12px 0 0"><label>Figure</label><div class="chips" style="margin-top:0">
          ${[['m', 'Man'], ['f', 'Woman']].map(([v, l]) => `<button class="chip ${bodyS().sex === v ? 'on' : ''}" data-act="body" data-k="sex" data-v="${v}">${l}</button>`).join('')}</div>
          <div class="chips" style="margin-top:6px">${[['lean', 'Lean'], ['regular', 'Regular'], ['muscular', 'Muscular']].map(([v, l]) => `<button class="chip ${bodyS().build === v ? 'on' : ''}" data-act="body" data-k="build" data-v="${v}">${l}</button>`).join('')}</div></div>
        <div class="ex-big body-prev" data-anim="bwsquat" data-color="${S.workouts[S.order[0]] ? S.workouts[S.order[0]].color : '#4f8cff'}"></div>
      </div>
      <div class="card">
        <div class="row"><div class="grow"><div class="bold">Require photo proof</div><div class="muted small">Gym photo for lifting, shake photo for protein${S.settings.cardioProof ? ', cardio photo for cardio' : ''}</div></div>
          <button class="check ${S.settings.requireProof ? 'on' : ''}" data-act="toggle-proof">${CHECK_SVG}</button></div>
        ${S.settings.requireProof ? `<div class="row" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)"><div class="grow"><div class="bold">Cardio photo</div><div class="muted small">Treadmill screen, watch summary or you on your walk</div></div>
          <button class="check ${S.settings.cardioProof ? 'on' : ''}" data-act="toggle-cproof">${CHECK_SVG}</button></div>` : ''}
      </div>
      <div class="card"><div class="row"><div class="grow"><div class="bold">Warm-up and stretches</div><div class="muted small">A ~3 min warm-up before lifting and ~2 min of stretches after, picked for the muscles you train. Lifting only counts with both.</div></div>
        <button class="check ${S.settings.warmup !== false ? 'on' : ''}" data-act="toggle-warm">${CHECK_SVG}</button></div></div>
      <div class="h2">⌚ Fitbit heart rate</div>
      <div class="card">
        <div class="row"><div class="grow"><div class="bold">Fitbit proof</div><div class="muted small" style="line-height:1.45">Cardio needs a screenshot of your <b>Fitbit exercise summary</b> (no other photo), and each training day needs a <b>whole-day heart-rate screenshot</b> to close the green ring. Rest days don't need it.</div></div>
          <button class="check ${S.settings.fitbit !== false ? 'on' : ''}" data-act="toggle-fitbit">${CHECK_SVG}</button></div>
        ${S.settings.fitbit !== false ? `<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">
          <div class="bold small">⏰ 11 pm reminder</div>
          <div class="muted small" style="margin:4px 0 10px;line-height:1.45">LiftStreak shows a reminder card from 9 pm and pings you at 11 pm when it's open. To be reminded even when it's closed, add a daily 11 pm alarm to your phone's calendar:</div>
          <a class="btn block" href="reminder.ics" target="_blank" rel="noopener">📅 Add daily 11 pm reminder to Calendar</a>
          <div class="muted tiny" style="margin-top:6px;line-height:1.4">On iPhone, tap <b>Add All</b>. Tap the reminder at 11 pm, then open LiftStreak.</div>
        </div>` : ''}
      </div>
      <div class="h2">🤖 AI (optional)</div>
      <div class="card">
        <div class="muted small" style="margin-bottom:10px;line-height:1.5">With your own Anthropic API key, Claude can <b style="color:var(--text)">check any workout</b> (Plan → Ask AI to check) and suggest a better order and other changes, and it checks the proof photos for excused days before accepting them. Without a key, excuses use the honour system. The key stays on this phone and is not included in backups; each check costs a few cents on your Anthropic account.</div>
        <div class="field" style="margin-bottom:10px"><label>Anthropic API key</label><input class="input" type="password" id="ai-key" autocomplete="off" placeholder="sk-ant-…" value="${esc(S.settings.aiKey)}"></div>
        <div class="row" style="gap:8px"><button class="btn sm primary" data-act="ai-save">Save key</button>${S.settings.aiKey ? '<button class="btn sm" data-act="ai-test">Test</button><button class="btn sm danger" data-act="ai-clear">Remove</button>' : ''}<span class="muted tiny" id="ai-test-out"></span></div>
      </div>
      ${standalone ? '' : IS_IOS ? `<div class="h2">Add to iPhone home screen</div>
      <div class="card small" style="line-height:1.6">1. Open this page in <b>Safari</b><br>2. Tap the <b>Share</b> button (square with arrow)<br>3. Tap <b>Add to Home Screen</b> → <b>Add</b><br>
      <span class="muted">Data saved in the home-screen app is separate from Safari, so start logging from the app icon.</span></div>` : `<div class="h2">Add to home screen</div>
      <div class="card small" style="line-height:1.6">1. Open this page in <b>Chrome</b><br>2. Tap the <b>⋮</b> menu (top right)<br>3. Tap <b>Add to Home screen</b> or <b>Install app</b> → <b>Install</b><br>
      <span class="muted">Then open LiftStreak from its icon.</span></div>`}
      <div class="h2">Share my progress</div>
      <div class="card row tap" data-act="report-pdf"><div style="font-size:28px">📄</div>
        <div class="grow"><div class="bold">Progress report (PDF)</div><div class="muted small">Streaks, strength charts, muscles, cardio, heart rate and a day-by-day log, ready to send</div></div><span class="muted" style="font-size:22px">›</span></div>
      <div class="h2">Backup</div>
      <div class="card">
        <div class="muted small" style="margin-bottom:10px">Your data lives only on this phone. You'll get a reminder every 7 days to save a backup to ${CLOUD}.<br><b style="color:var(--text)">${backupAge()}</b></div>
        <div class="grid2" style="margin:0">
          <button class="btn" data-act="export">⬇ Export</button>
          <label class="btn">⬆ Import<input type="file" accept="application/json,.json" hidden id="import-file"></label>
        </div>
        <button class="btn block" data-act="snaps" style="margin-top:8px">🕘 Restore a daily snapshot</button>
        <div class="muted tiny" style="margin-top:6px">A copy is also saved on this phone every day (last 7 kept, works offline).</div>
      </div>
      <div class="h2">Danger zone</div>
      <button class="btn block danger" data-act="reset-plan">Reset plan to the original programme</button>
      <button class="btn block danger" data-act="reset-all" style="margin-top:8px">Erase all data</button>
      <p class="muted tiny" style="text-align:center;margin-top:20px">LiftStreak · works offline</p>`;
  }
  const bodyS = () => Object.assign({ sex: 'm', build: 'regular' }, S.settings.body || {});
  function applyBody() { if (window.ExAnim && ExAnim.setBody) ExAnim.setBody(bodyS()); }
  const cleanState = () => Object.assign({}, S, { settings: Object.assign({}, S.settings, { aiKey: '' }) });
  async function snapshotDaily(force) {
    try {
      if (!window.indexedDB || !Object.keys(S.days).length) return;
      const k = todayKey();
      if (!force && S.lastSnap === k) return;
      await Snaps.put({ k, t: Date.now(), days: Object.keys(S.days).length, data: JSON.stringify(cleanState()) });
      const all = await Snaps.list();
      for (const x of all.slice(7)) await Snaps.del(x.k);
      S.lastSnap = k; save();
    } catch (e) { /* storage full or private mode: skip */ }
  }
  async function snapsModal() {
    await snapshotDaily(true);
    const all = await Snaps.list().catch(() => []);
    const fmt = (t) => { const d = new Date(t); return `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()]} · ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    showModal(`<h3>🕘 Restore a snapshot</h3>
      <p class="muted small" style="margin-top:-6px;line-height:1.5">LiftStreak saves a copy of your data on this phone once a day and keeps the last 7. They work offline. Photos are not in snapshots; they stay as they are.</p>
      ${all.length ? all.map((x) => `<div class="row snap-row"><div class="grow"><div class="bold">${fmt(x.t)}</div><div class="muted tiny">${x.days} days logged</div></div>
        <button class="btn sm" data-act="snap-restore" data-k="${x.k}">Restore</button></div>`).join('') : '<div class="muted">No snapshots yet.</div>'}
      <button class="btn block" data-act="close-modal" style="margin-top:12px">Close</button>`);
  }
  async function snapRestore(k) {
    const x = (await Snaps.list()).find((y) => y.k === k);
    if (!x || !confirm('Go back to this snapshot? Anything logged after it will be replaced.')) return;
    const key = S.settings.aiKey;
    S = JSON.parse(x.data); S.settings = Object.assign({}, S.settings, { aiKey: key });
    save(); S = load(); freezeOld(); applyTheme(); applyBody(); closeModal(); render();
    toast('🕘', 'Snapshot restored');
  }
  // the backup file is built ahead of time, so the reminder needs only one tap to open the share sheet
  async function prepBackup() {
    if (ui.backupBusy) return; ui.backupBusy = true;
    try {
      const photos = {};
      for (const k of await Photos.keys()) {
        const b = await Photos.get(k);
        photos[k] = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
      }
      const blob = new Blob([JSON.stringify({ app: 'liftstreak', state: cleanState(), photos })], { type: 'application/json' });
      ui.backupFile = new File([blob], `liftstreak-backup-${todayKey()}.json`, { type: 'application/json' });
      ui.backupVer = ver;
    } catch (e) {} finally { ui.backupBusy = false; }
  }
  async function quickBackup() {
    if (ui.backupFile && ui.backupVer === ver) return saveBackup();
    return exportData();
  }
  async function exportData() {
    const photos = {};
    for (const k of await Photos.keys()) {
      const b = await Photos.get(k);
      photos[k] = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
    }
    const state = cleanState();
    const blob = new Blob([JSON.stringify({ app: 'liftstreak', state, photos })], { type: 'application/json' });
    ui.backupFile = new File([blob], `liftstreak-backup-${todayKey()}.json`, { type: 'application/json' });
    const mb = (blob.size / 1048576).toFixed(1);
    showModal(`<h3>☁️ Backup ready</h3>
      <p class="muted">Tap <b>Save backup</b>, then choose ${IS_IOS ? '<b>Save to Files → iCloud Drive</b>' : '<b>Drive</b> (or save to Files)'}. Photos are included (${mb} MB).</p>
      <button class="btn primary block" data-act="backup-save">Save backup</button>
      <button class="btn block" data-act="close-modal" style="margin-top:8px">Cancel</button>`);
  }
  async function saveBackup() {
    const file = ui.backupFile;
    if (!file) return;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'LiftStreak backup' }); }
      catch (e) { if (e.name === 'AbortError') return; toast('⛔', 'Could not open the share sheet'); return; }
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    }
    S.lastBackup = Date.now(); save();
    closeModal(); render();
    toast('☁️', 'Backup saved');
  }
  function backupDue() {
    if (!Object.keys(S.days).length || S.backupSnooze === todayKey()) return false;
    return !S.lastBackup || Date.now() - S.lastBackup > 7 * 864e5;
  }
  function backupAge() {
    if (!S.lastBackup) return 'Never backed up';
    const d = Math.floor((Date.now() - S.lastBackup) / 864e5);
    return `Last backup: ${d === 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'}`;
  }
  async function importData(file) {
    try {
      const data = JSON.parse(await file.text());
      if (!data.state || !data.state.workouts) throw new Error('bad file');
      if (!confirm('Replace everything on this phone with this backup?')) return;
      const key = S.settings.aiKey;
      S = data.state; S.settings = Object.assign({}, S.settings, { aiKey: key }); save();
      for (const k in data.photos || {}) {
        const blob = await (await fetch(data.photos[k])).blob();
        await Photos.put(k, blob);
      }
      S = load(); freezeOld();
      toast('✅', 'Backup restored'); render();
    } catch (e) { toast('⛔', 'That file is not a LiftStreak backup'); }
  }

  // ---------- modal ----------
  const modal = $('#modal');
  function showModal(html) {
    modal.innerHTML = `<div class="modal-box">${html}</div>`;
    modal.classList.remove('hidden');
    mountPhotos(modal);
  }
  function closeModal() { modal.classList.add('hidden'); modal.innerHTML = ''; }
  function rerenderAll() { render(); if (!sheet.classList.contains('hidden')) renderSheet(); }

  // ---------- events ----------
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab); });
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  document.addEventListener('click', async (ev) => {
    const t = ev.target.closest('[data-act]');
    if (!t) return;
    const a = t.dataset.act, k = ui.date;
    const before = snapshot();
    switch (a) {
      case 'goto': setTab(t.dataset.tab); break;
      case 'pick-date': ui.date = t.dataset.k; ui.open = null; render(); break;
      case 'open-workout': if (!ev.target.closest('[data-act="set-wo"]')) openWorkout(); break;
      case 'set-wo': {
        ev.stopPropagation();
        const d = day(k, true), v = t.dataset.v;
        if ((plannedWo(k) || 'rest') === v) break;
        if (!setDayWo(k, v)) break;
        d.finished = false; ui.open = null;
        save(); render(); celebrate(before); break;
      }
      case 'cardio-type': ui.cardioType = t.dataset.v; $$('[data-act="cardio-type"]').forEach((c) => c.classList.toggle('on', c === t)); break;
      case 'add-cardio': {
        const type = $('#c-type').value, min = num($('#c-min').value), km = fromDist(num($('#c-km').value));
        let cal = num($('#c-cal').value), est = false;
        if (!min && !cal) { toast('🏃', 'Enter the minutes. Calories are estimated if you leave them blank'); break; }
        if (!cal) { cal = kcalFor(type, min); est = true; }
        ui.cardioType = type;
        const wasWarm = isWarm(S.days[k]);
        day(k, true).cardio.push({ id: uid(), type, min, cal, km: km ? Math.round(km * 1000) / 1000 : 0, est, at: Date.now() });
        if (!wasWarm && plannedWo(k) && warmNeeded(k) && cardioWarm(S.days[k])) setTimeout(() => toast('🔥', 'Cardio before lifting counts as your warm-up ✓'), 2400);
        save(); render(); celebrate(before); cardioPhotoNudge(k); break;
      }
      case 'run-open': runModal(); break;
      case 'run-type': ui.runType = t.dataset.v; $$('[data-act="run-type"]').forEach((c) => c.classList.toggle('on', c === t)); break;
      case 'run-preset': {
        ui.runPreset = t.dataset.id; $$('[data-act="run-preset"]').forEach((c) => c.classList.toggle('on', c === t));
        const pr = cardioPresets().find((x) => x.id === ui.runPreset);
        if (pr.type) { ui.runType = pr.type; $$('[data-act="run-type"]').forEach((c) => c.classList.toggle('on', c.dataset.v === pr.type)); }
        break;
      }
      case 'run-start': {
        try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {}
        S.run = { k: todayKey(), type: ui.runType, preset: ui.runPreset, start: Date.now(), paused: 0, pausedAt: null };
        ui.runIdx = undefined; ui.runGoal = undefined; ui.date = S.run.k;
        save(); closeModal(); keepAwake(true); render(); break;
      }
      case 'run-pause': if (S.run && !S.run.pausedAt) { S.run.pausedAt = Date.now(); save(); keepAwake(false); render(); } break;
      case 'run-resume': {
        if (S.run && S.run.pausedAt) { S.run.paused += Date.now() - S.run.pausedAt; S.run.pausedAt = null; save(); }
        try { audioCtx && audioCtx.resume(); } catch (e) {}
        closeModal(); keepAwake(true); render(); break;
      }
      case 'run-finish': if (S.run) { if (!S.run.pausedAt) { S.run.pausedAt = Date.now(); save(); } keepAwake(false); render(); runSaveModal(); } break;
      case 'run-cancel': if (S.run && confirm('Discard this cardio session?')) { delete S.run; save(); keepAwake(false); render(); runTick(); } break;
      case 'run-goto': if (S.run) { ui.date = S.run.k; setTab('today'); } break;
      case 'run-save': {
        const r = S.run; if (!r) { closeModal(); break; }
        const p = runPreset(), min = num($('#rs-min').value), km = fromDist(num($('#rs-km').value)), cal = num($('#rs-cal').value);
        const wasWarm2 = isWarm(S.days[r.k]);
        day(r.k, true).cardio.push({ id: uid(), type: r.type, min, cal, km: km ? Math.round(km * 1000) / 1000 : 0, est: cal === kcalFor(r.type, min), preset: p && p.segs ? p.name : '', timed: true, at: Date.now() });
        if (p && p.plan && runElapsed() >= p.total * 0.9) wrProgress();
        if (!wasWarm2 && plannedWo(r.k) && warmNeeded(r.k) && cardioWarm(S.days[r.k])) setTimeout(() => toast('🔥', 'Cardio before lifting counts as your warm-up ✓'), 2400);
        delete S.run; save(); closeModal(); keepAwake(false); render(); runTick(); celebrate(before); cardioPhotoNudge(r.k); break;
      }
      case 'cstat': ui.cStat = t.dataset.v; render(); break;
      case 'cardio-undo': { const e = (day(k).cardio || []).find((c) => c.id === t.dataset.id); if (e && e.prev) { Object.assign(e, e.prev); delete e.prev; e.fitbit = false; e.keep = true; save(); render(); toast('↩', 'Back to the numbers you logged'); } break; }
      case 'del-cardio': { const d = day(k); d.cardio = d.cardio.filter((c) => c.id !== t.dataset.id); if (d.warm === 'cardio' && !anySetDone(d)) delete d.warm; save(); render(); break; }
      case 'protein-add': {
        const d = day(k, true); d.protein = (d.protein || 0) + 1; save(); render();
        if (S.settings.requireProof && !d.proof.protein) toast('📸', 'Add a photo of your shake to tick it off');
        celebrate(before); break;
      }
      case 'protein-sub': { const d = day(k, true); d.protein = Math.max(0, (d.protein || 0) - 1); save(); render(); break; }
      case 'proof': openProof(t.dataset.kind); break;
      case 'del-proof': {
        if (!confirm('Remove this photo? The tick will be undone.')) break;
        await removeProof(k, t.dataset.kind); closeModal(); rerenderAll(); break;
      }
      case 'hr-read': { if (!window.HeartAI) break; closeModal(); if (t.dataset.kind === 'heart') { const b = await Photos.get(`${k}:heart`); if (b) HeartAI.read('heart', k, b, true); } else HeartAI.read('cardio', k, null, true); break; }
      case 'close-modal': closeModal(); break;
      case 'close-sheet': closeSheet(); break;
      case 'goto-plan': ui.planWo = plannedWo(k); sheet.classList.add('hidden'); stopTimer(); setTab('plan'); break;
      case 'toggle-ex': {
        if (ev.target.closest('[data-act="tick-ex"]')) break;
        const prev = ui.open; ui.open = ui.open === t.dataset.ex ? null : t.dataset.ex;
        if (prev && prev !== ui.open) refreshEx(prev);
        refreshEx(t.dataset.ex); break;
      }
      case 'tick-set': case 'tick-ex': {
        ev.stopPropagation();
        if (warmNeeded(k) && !(S.days[k] && S.days[k].warm)) {
          if (cardioWarm(S.days[k])) S.days[k].warm = 'cardio'; // cardio first = warmed up; lock it in before sets change it
          else { toast('🔥', 'Warm up first (about 3 min), or do 10+ min of cardio before lifting'); break; }
        }
        const w = S.workouts[plannedWo(k)], e = w.exercises.find((x) => x.id === t.dataset.ex), d = day(k, true);
        const log = d.log[e.id], wasDone = exDone(d, e);
        if (a === 'tick-set') {
          const s = log.sets[+t.dataset.i];
          s.done = !s.done;
          if (s.done && !s.r) s.r = e.repMax;
          if (s.done && !exDone(d, e)) startTimer(e.type === 'compound' ? S.settings.restCompound : S.settings.restIsolation);
        } else {
          const all = !wasDone;
          log.sets.forEach((s) => { s.done = all; if (all && !s.r) s.r = e.repMax; });
        }
        if (!exDone(d, e) && d.finished) d.finished = false;
        afterSetChange(e, wasDone);
        const node = $(`#ex-${e.id} .check[data-act="${a}"]${a === 'tick-set' ? `[data-i="${t.dataset.i}"]` : ''}`);
        if (node) node.classList.add('pop');
        break;
      }
      case 'feel': { setFeel(t.dataset.ex, +t.dataset.i, t.dataset.v); refreshEx(t.dataset.ex); break; }
      case 'records': recordsModal(); break;
      case 'summary': summaryModal(ui.date); break;
      case 'sum-share': shareSummary(ui.sumK); break;
      case 'sum-next': { const f = ui.sumNext; ui.sumNext = null; closeModal(); if (f) f(); break; }
      case 'prog-m': {
        ui.progM = t.dataset.v;
        const w = S.workouts[plannedWo(k)], e = w && w.exercises.find((x) => x.id === t.dataset.ex), sb = t.closest('.seg-body');
        if (e && sb) sb.innerHTML = progressHtml(e, w.color); break;
      }
      case 'add-set': case 'rm-set': {
        const d = day(k, true), l = d.log[t.dataset.ex];
        if (a === 'add-set') { const last = l.sets[l.sets.length - 1] || {}; l.sets.push({ w: last.w || '', r: last.r || '', done: false }); d.finished = false; }
        else if (l.sets.length > 1) {
          const e = S.workouts[plannedWo(k)].exercises.find((x) => x.id === t.dataset.ex);
          if (punishInfo(k) && l.sets.length <= punSets(e)) { toast('⚔️', `Punishment day: at least ${punSets(e)} sets`); break; }
          const wasDone = exDone(d, e);
          l.sets.pop();
          afterSetChange(e, wasDone); break; // re-records history and PRs without the removed set
        }
        save(); refreshEx(t.dataset.ex); break;
      }
      case 'finish': {
        const l = liftProgress(k);
        if (l.need && !l.warm) { openRoutine('warm'); break; }
        if (l.need && l.finished && !l.str) { openRoutine('stretch'); break; }
        if (!l.finished) { toast('🏋️', `Tick every exercise first (${l.n}/${l.total} done)`); break; }
        if (S.settings.requireProof) openProof('gym');
        break;
      }
      case 'timer-add': if (ui.timer) { ui.timer.end += +t.dataset.v * 1000; } break;
      case 'timer-stop': stopTimer(); break;
      case 'cal-nav': {
        const now = dateOf(todayKey());
        let m = (ui.calM ?? now.getMonth()) + +t.dataset.v, y = ui.calY ?? now.getFullYear();
        if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
        ui.calM = m; ui.calY = y; render(); break;
      }
      case 'cal-day': ui.date = t.dataset.k; setTab('today'); break;
      case 'share': openShare(false); break;
      case 'share-photo': openShare(t.checked); break;
      case 'share-go': {
        const file = new File([ui.shareBlob], 'liftstreak.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], text: ui.shareText }); } catch (e) { /* cancelled */ }
        } else if (navigator.share) {
          try { await navigator.share({ text: ui.shareText }); } catch (e) {}
        } else toast('💾', 'Use "Save image" and send it to your friends');
        break;
      }
      case 'link-copy': try { await navigator.clipboard.writeText(ui.progressUrl); toast('🔗', 'Progress link copied'); } catch (e) { toast('⛔', 'Could not copy'); } break;
      case 'link-send':
        if (navigator.share) { try { await navigator.share({ title: 'My LiftStreak progress', url: ui.progressUrl }); } catch (e) {} }
        else { try { await navigator.clipboard.writeText(ui.progressUrl); toast('🔗', 'Progress link copied'); } catch (e) {} }
        break;
      case 'share-text': try { await navigator.clipboard.writeText(ui.shareText); toast('📋', 'Copied'); } catch (e) { toast('⛔', 'Could not copy'); } break;
      case 'plan-wo': ui.planWo = t.dataset.v; render(); break;
      case 'add-wo': setTab('create'); break;
      case 'wo-empty': {
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((l) => !S.workouts[l]);
        addWorkout(`Workout ${letters[0] || ''}`.trim(), 'Custom', []);
        closeModal(); setTab('plan'); break;
      }
      case 'tpl-chip': $('#tpl-q').value = t.dataset.g; renderTplRes(t.dataset.g); break;
      case 'tpl-new': {
        const tp = tplById(t.dataset.id);
        const id = addWorkout(tp.name, tp.focus, tplExercises(tp));
        if (!sheet.classList.contains('hidden')) { sheet.classList.add('hidden'); stopTimer(); }
        setTab('plan'); chooseDayModal(id); break;
      }
      case 'tpl-merge': {
        const tp = tplById(t.dataset.id), w = S.workouts[ui.edit.woId];
        const have = new Set(w.exercises.map((x) => exKey(x.name)));
        const add = tplExercises(tp).filter((x) => !have.has(exKey(x.name)));
        w.exercises.push(...add); save(); closeModal(); rerenderAll();
        toast('📋', `${add.length} exercise${add.length === 1 ? '' : 's'} added to ${w.name}`); break;
      }
      case 'tpl-day': {
        S.schedule[t.dataset.d] = t.dataset.wo; save(); closeModal(); render();
        toast('📅', `${S.workouts[t.dataset.wo].name} is now on ${DAYS[t.dataset.d]}s`); break;
      }
      case 'del-wo': {
        const w = S.workouts[ui.planWo];
        if (!confirm(`Delete ${w.name}? Past logs are kept.`)) break;
        delete S.workouts[ui.planWo]; S.order = S.order.filter((x) => x !== ui.planWo);
        for (const dw in S.schedule) if (S.schedule[dw] === ui.planWo) S.schedule[dw] = null;
        ui.planWo = S.order[0]; save(); render(); break;
      }
      case 'wo-color': S.workouts[ui.planWo].color = t.dataset.v; save(); render(); break;
      case 'ex-move': {
        const arr = S.workouts[ui.planWo].exercises, i = +t.dataset.i, j = i + +t.dataset.v;
        if (j < 0 || j >= arr.length) break;
        [arr[i], arr[j]] = [arr[j], arr[i]]; save(); render(); break;
      }
      case 'edit-ex': editExercise(t.dataset.wo, t.dataset.ex); break;
      case 'new-ex': editExercise(ui.planWo, null); break;
      case 'save-ex': saveExercise(); break;
      case 'lib-group': renderSug(t.dataset.g || undefined); break;
      case 'lib-pick': pickLib(t.dataset.name); break;
      case 'del-ex': {
        const { woId, exId } = ui.edit;
        if (!confirm('Delete this exercise from the plan?')) break;
        S.workouts[woId].exercises = S.workouts[woId].exercises.filter((x) => x.id !== exId);
        save(); closeModal(); rerenderAll(); break;
      }
      case 'toggle-voice': S.settings.voice = S.settings.voice === false; save(); render(); if (S.settings.voice) say('Voice coach on'); else if (window.speechSynthesis) speechSynthesis.cancel(); break;
      case 'voice-rate': S.settings.voiceRate = t.dataset.v; save(); render(); unlocked = false; unlockSpeech(); setTimeout(() => say('Ten. Nice and steady. Two more.'), 150); break;
      case 'voice-test':
        if (!voiceOK) { toast('🔇', 'This browser has no voice. Update iOS or open in Safari.'); break; }
        if (S.settings.voice === false) { S.settings.voice = true; save(); render(); }
        unlocked = false; unlockSpeech();
        setTimeout(() => say("Hi! I'm your coach. Set one. Get ready. Three. Two. One. Go!"), 150);
        toast('🔈', voice ? `Speaking with ${voice.name}. No sound? Turn off silent mode and raise the volume.` : 'Speaking. No sound? Turn off silent mode and raise the volume.');
        break;
      case 'toggle-motion': S.settings.motion = !S.settings.motion; save(); render(); if (S.settings.motion && window.Coach) Coach.askMotion(); break;
      case 'tempo': S.settings.tempo = t.dataset.v; save(); render(); break;
      case 'body': S.settings.body = Object.assign(bodyS(), { [t.dataset.k]: t.dataset.v }); save(); applyBody(); render(); break;
      case 'mode': S.settings.mode = t.dataset.v; save(); applyTheme(); render(); break;
      case 'ab-play': { const inst = barInst(t); if (!inst) break; inst.paused = !inst.paused; t.textContent = inst.paused ? '▶' : '❚❚'; break; }
      case 'ab-speed': { const inst = barInst(t); if (!inst) break; inst.speed = inst.speed === 1 ? 0.5 : inst.speed === 0.5 ? 0.25 : 1; t.textContent = inst.speed === 1 ? '1×' : inst.speed === 0.5 ? '½×' : '¼×'; if (inst.paused) { inst.paused = false; t.parentNode.firstElementChild.textContent = '❚❚'; } break; }
      case 'ab-fault': { const inst = barInst(t); if (!inst) break; inst.setFault(!inst.faultOn()); t.classList.toggle('on', inst.faultOn()); if (inst.faultOn()) toast('⚠️', inst.faultLabel + ': don\'t do this'); break; }
      case 'ex-tab': {
        ui.exTab = t.dataset.v;
        const seg = t.closest('.seg'), w = S.workouts[plannedWo(k)], e = w && w.exercises.find((x) => x.id === seg.dataset.ex);
        if (!e) break;
        $$('button', seg).forEach((b) => b.classList.toggle('on', b === t));
        seg.nextElementSibling.innerHTML = exTabBody(e, animFor(e), w); break;
      }
      case 'coach': if (window.Coach) Coach.open(t.dataset.ex || null); break;
      case 'mus-toggle': {
        S.settings.muscleLabels = S.settings.muscleLabels === false; save();
        $$('[data-mus]').forEach((h) => { const sv = h.querySelector('svg.ex-anim'); if (sv) sv.remove(); });
        mountAnims(document);
        break;
      }
      case 'toggle-proof': {
        if (S.settings.requireProof && !confirm('Turn off photo proof? Ticks will count without photos.')) break;
        S.settings.requireProof = !S.settings.requireProof; save(); render(); celebrate(before); break;
      }
      case 'toggle-fitbit': {
        if (S.settings.fitbit !== false && !confirm('Turn off Fitbit proof? Any cardio photo will count again and no heart-rate screenshot is needed.')) break;
        S.settings.fitbit = S.settings.fitbit === false;
        if (S.settings.fitbit) S.settings.fitbitFrom = addDays(todayKey(), 1); // starts tomorrow: never changes today or the past
        save(); render(); break;
      }
      case 'toggle-cproof': {
        if (S.settings.cardioProof && !confirm('Turn off the cardio photo? Cardio will tick without a photo.')) break;
        S.settings.cardioProof = !S.settings.cardioProof;
        if (S.settings.cardioProof) S.settings.cardioProofFrom = todayKey(); // never break past days
        save(); render(); celebrate(before); break;
      }
      case 'export': exportData(); break;
      case 'backup-quick': quickBackup(); break;
      case 'snaps': snapsModal(); break;
      case 'snap-restore': snapRestore(t.dataset.k); break;
      case 'backup-save': saveBackup(); break;
      case 'rec-apply': case 'rec-skip': {
        const d = day(k, true), e = S.workouts[plannedWo(k)].exercises.find((x) => x.id === t.dataset.ex);
        d.recs = d.recs || {};
        if (a === 'rec-apply') {
          const rec = recommend(e, k);
          if (rec) d.log[e.id].sets.forEach((x) => { if (!x.done) { x.w = rec.w; x.r = rec.r; } });
          d.recs[e.id] = 'applied';
          toast(rec && rec.kind === 'weight' ? '⬆️' : '🎯', rec ? `Set to ${rec.w} ${S.settings.unit} × ${rec.r}` : 'Applied');
        } else d.recs[e.id] = 'skipped';
        save(); refreshEx(e.id); break;
      }
      case 'exc-new': excuseModal(ui.date); break;
      case 'routine': {
        const l = liftProgress(k), kind = t.dataset.kind;
        if ((kind === 'warm' ? l.warm : l.str)) { toast('✅', kind === 'warm' ? (S.days[k] && S.days[k].warm && S.days[k].warm !== 'cardio' ? 'Warm-up already done' : 'Your cardio counted as the warm-up') : 'Stretches already done'); break; }
        if (kind === 'stretch' && !l.finished) { toast('🧘', `Stretches unlock when every exercise is ticked (${l.n}/${l.total})`); break; }
        openRoutine(kind); break;
      }
      case 'rt-next': rtNext(); break;
      case 'rt-close': rtStop(); ui.rt = null; ui.coachAfterWarm = undefined; if (window.speechSynthesis) speechSynthesis.cancel(); closeModal(); keepAwake(false); break;
      case 'toggle-warm': {
        if (S.settings.warmup !== false && !confirm('Turn off the required warm-up and stretches? Lifting will count without them.')) break;
        S.settings.warmup = S.settings.warmup === false;
        if (S.settings.warmup) S.settings.warmFrom = todayKey(); // never break past days
        save(); render(); celebrate(before); break;
      }
      case 'report': reportModal(t.dataset.ym || ymOf(todayKey())); if (t.dataset.ym) { S.reportSeen = t.dataset.ym; save(); render(); } break;
      case 'rep-nav': reportModal(ymAdd(ui.rep, +t.dataset.v)); break;
      case 'rep-share': shareReport(ui.rep); break;
      case 'rep-seen': S.reportSeen = t.dataset.ym; save(); render(); break;
      case 'shop': shopModal(); break;
      case 'shop-buy': if (shopBuy(t.dataset.id)) { render(); shopModal(); setTimeout(() => celebrate(before), 2300); } break;
      case 'shop-use': shopUse(t.dataset.id); render(); shopModal(); break;
      case 'rw-new': rewardModal(); break;
      case 'rw-ico': ui.rwIco = t.dataset.v; $$('[data-act="rw-ico"]').forEach((c) => c.classList.toggle('on', c === t)); break;
      case 'rw-save': if (rewardSave()) { closeModal(); render(); toast('🎁', 'Reward added. Go earn it!'); celebrate(before); render(); } break;
      case 'rw-claim': { const r = rewardList().find((x) => x.id === t.dataset.id); if (r) { r.claimed = todayKey(); save(); } closeModal(); render(); toast('🎉', 'Enjoy it. You earned it!'); break; }
      case 'rw-del': if (confirm('Delete this reward?')) { S.rewards = rewardList().filter((x) => x.id !== t.dataset.id); save(); render(); } break;
      case 'flex-n': S.settings.flexRest = +t.dataset.v; save(); render(); toast('💤', `Up to ${t.dataset.v} rest day${t.dataset.v === '1' ? '' : 's'} a week`); break;
      case 'rest-n': {
        const n = +t.dataset.v; if (n === restDaysNow()) break;
        setRestDays(n); render();
        toast('💤', n === 2 ? '2 rest days a week. Workouts now rotate so none are skipped' : 'Back to 1 rest day a week');
        break;
      }
      case 'exc-type': {
        ui.exc.type = t.dataset.v; $$('[data-act="exc-type"]').forEach((c) => c.classList.toggle('on', c === t));
        $('#exc-ex').textContent = `For example: ${EXC_TYPES[ui.exc.type].ex}.`; break;
      }
      case 'exc-photo-del': { const ph = ui.exc.photos.splice(+t.dataset.i, 1)[0]; if (ph) URL.revokeObjectURL(ph.url); renderExcPhotos(); break; }
      case 'exc-submit': await submitExcuse(); break;
      case 'exc-view': excuseView(t.dataset.id); break;
      case 'exc-recheck': {
        const e = excList().find((x) => x.id === t.dataset.id); if (!e) break;
        t.disabled = true; t.textContent = '🤖 Claude is checking…';
        await runExcCheck(e); break;
      }
      case 'exc-del': {
        if (!confirm('Delete this excuse? If its days were missed, they count as missed again.')) break;
        const e = excList().find((x) => x.id === t.dataset.id);
        for (const key of (e && e.photos) || []) await Photos.del(key);
        S.excuses = excList().filter((x) => x.id !== t.dataset.id); save(); closeModal(); render(); break;
      }
      case 'ai-save': S.settings.aiKey = $('#ai-key').value.trim(); save(); render(); toast('🤖', S.settings.aiKey ? 'Key saved on this phone' : 'Key removed'); break;
      case 'ai-clear': S.settings.aiKey = ''; save(); render(); toast('🤖', 'Key removed'); break;
      case 'ai-test': aiKeyTest(); break;
      case 'db-undo': {
        if (!S.dbHalved || !confirm('Double your older dumbbell weights back? Do this only if you already logged one dumbbell before.')) break;
        const dbl = (w) => { const n = num(w); return n > 0 ? String(n * 2) : w; };
        for (const [k, id] of S.dbHalved.days) { const d = S.days[k], l = d && d.log[id]; if (!l) continue; l.sets.forEach((x) => { if (num(x.w) > 0) x.w = dbl(x.w); }); if (d.prs && d.prs[id]) d.prs[id].w = +dbl(d.prs[id].w); }
        for (const key of S.dbHalved.hist) for (const h of S.hist[key] || []) for (const x of h.sets || []) if (x.w > 0) x.w = x.w * 2;
        delete S.dbHalved; save(); render(); toast('↩️', 'Older dumbbell weights put back'); break;
      }
      case 'recap-ok': S.recapSeen = wkOf(todayKey()); save(); render(); break;
      case 'backup-later': S.backupSnooze = todayKey(); save(); render(); break;
      case 'reset-plan': {
        if (!confirm('Replace your workouts and schedule with the original programme? Logs are kept.')) break;
        const d = defaultState(); S.workouts = d.workouts; S.order = d.order; S.schedule = d.schedule; save(); render(); break;
      }
      case 'reset-all': {
        if (!confirm('Erase ALL data, streaks and photos? This cannot be undone.')) break;
        for (const pk of await Photos.keys()) await Photos.del(pk);
        S = defaultState(); save(); ui.date = todayKey(); render(); break;
      }
    }
  });

  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.dataset.set) {
      const d = day(ui.date, true), l = d.log[t.dataset.ex];
      l.sets[+t.dataset.i][t.dataset.set] = t.value;
      const e = S.workouts[plannedWo(ui.date)].exercises.find((x) => x.id === t.dataset.ex);
      if (l.sets[+t.dataset.i].done) {
        recordHist(e, ui.date); updatePR(e, ui.date);
        clearTimeout(ui.progT);
        ui.progT = setTimeout(() => { const sb = $(`#ex-${e.id} .seg-body`); if (sb && exTab() === 'prog') sb.innerHTML = progressHtml(e, S.workouts[plannedWo(ui.date)].color); }, 500);
      }
      save();
    } else if (t.dataset.wfield) {
      S.workouts[ui.planWo][t.dataset.wfield] = t.value; save();
      const tab = $(`[data-act="plan-wo"][data-v="${ui.planWo}"]`); if (tab && t.dataset.wfield === 'name') tab.textContent = t.value;
    } else if (t.dataset.profile) { S.profile[t.dataset.profile] = t.value; save(); }
    else if (t.id === 'c-min' || t.id === 'c-km') updateEst();
  });
  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.dataset.excPhoto) handleExcPhoto(t);
    else if (t.dataset.proof) handleProofFile(t);
    else if (t.id === 'import-file' && t.files[0]) importData(t.files[0]);
    else if (t.id === 'c-type') { ui.cardioType = t.value; updateEst(); }
    else if (t.id === 'voice-pick') { S.settings.voiceName = t.value; save(); pickVoice(); unlocked = false; unlockSpeech(); setTimeout(() => say("Hi, I'll be your coach today. Let's go!"), 150); }
    else if (t.dataset.sched !== undefined) { S.schedule[t.dataset.sched] = t.value || null; save(); if (restDaysNow() === 2) render(); }
    else if (t.dataset.actChange === 'rest-d2') { setRestDays(2, +t.value); render(); toast('💤', `Second rest day: ${DAYS[+t.value]}`); }
    else if (t.dataset.setting) {
      const nm = t.dataset.setting;
      if (nm === 'bodyWeight') {
        const v = num(t.value);
        S.settings.bodyWeight = v > 0 ? Math.round((v / (isMi() ? 2.20462 : 1)) * 10) / 10 : 0;
        t.value = S.settings.bodyWeight ? Math.round(S.settings.bodyWeight * (isMi() ? 2.20462 : 1)) : ''; save(); return;
      }
      if (nm === 'punishSetMult') S.settings[nm] = Math.min(3, Math.max(1, Math.round(num(t.value) * 4) / 4 || 1.5));
      else {
        const v = Math.max(nm === 'graceDays' ? 0 : 1, Math.round(num(t.value)));
        S.settings[nm] = nm === 'graceDays' ? Math.min(v, 6) : v;
      }
      t.value = S.settings[t.dataset.setting]; save();
    }
  });

  // keep "today" correct if the app stays open past midnight
  let lastToday = todayKey();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (S.run && !S.run.pausedAt) keepAwake(true);
    const now = todayKey();
    if (now !== lastToday) { if (ui.date === lastToday) ui.date = now; lastToday = now; render(); }
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // a new version takes over in the background: reload once so it shows straight away (everything is already saved)
    const hadCtrl = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl && !reloading) { reloading = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
    // coming back to the app after a while also checks for a new version
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {}); });
  }
  // someone opened a progress link: show the read-only page and touch nothing else
  if (location.hash.startsWith('#p=')) {
    readProgress(location.hash.slice(3)).then(renderViewer).catch(() => {
      $('#tabs').style.display = 'none';
      view.innerHTML = '<div class="empty-state"><div class="e">🔗</div><h2>This progress link is broken</h2><p class="muted">Ask for a new one.</p></div>';
    });
    window.addEventListener('hashchange', () => location.reload());
    return;
  }
  applyTheme();
  applyBody();
  freezeOld();
  // Fitbit rules start tomorrow, never today or earlier (also for anyone who opened the first version today)
  if ((S.settings.fitbitV || 0) < 2) {
    const tmr = addDays(todayKey(), 1), first = '2026-12-14';
    S.settings.fitbitFrom = [S.settings.fitbitFrom || '', tmr, first].sort().pop();
    S.settings.fitbitV = 2; save();
  }
  // metric only (kg, g, km, m, cm): anyone who used lb has every logged weight converted once
  if ((S.settings.unitsV || 0) < 1) {
    if (S.settings.unit === 'lb') {
      const kg = (w) => { const n = num(w); return n > 0 ? String(Math.round(n * 0.45359237 * 4) / 4) : w; };
      for (const k in S.days) {
        const d = S.days[k];
        for (const id in d.log || {}) for (const x of d.log[id].sets || []) x.w = kg(x.w);
        for (const id in d.prs || {}) d.prs[id].w = +kg(d.prs[id].w);
      }
      for (const key in S.hist || {}) for (const h of S.hist[key]) for (const x of h.sets || []) x.w = +kg(x.w);
    }
    S.settings.unit = 'kg'; S.settings.unitsV = 1; save();
  }
  // dumbbells: weights are per dumbbell from now on. Older two-dumbbell logs held both together, so they are halved once.
  // S.dbHalved keeps what was changed so More → Units can undo it.
  if (!S.settings.dbV) {
    const ch = { days: [], hist: [] }, half = (w) => { const n = num(w); return n > 0 ? String(n / 2) : w; };
    for (const k in S.days) { const d = S.days[k]; for (const id in d.log || {}) { const l = d.log[id]; if (!isPairDB(l.n)) continue; l.sets.forEach((x) => { if (num(x.w) > 0) x.w = half(x.w); }); ch.days.push([k, id]); if (d.prs && d.prs[id]) d.prs[id].w = +half(d.prs[id].w); } }
    for (const key in S.hist || {}) { if (!isPairDB(key)) continue; for (const h of S.hist[key]) for (const x of h.sets || []) if (x.w > 0) x.w = x.w / 2; ch.hist.push(key); }
    S.settings.dbV = 1; S.settings.dbFrom = todayKey(); if (ch.days.length || ch.hist.length) S.dbHalved = ch; save();
  }
  // bodyweight moves are reps only: clear any weight logged on them once
  if (!S.settings.bwV) {
    for (const k in S.days) { const d = S.days[k]; for (const id in d.log || {}) { const l = d.log[id]; if (isBW(l.n)) l.sets.forEach((x) => { x.w = ''; }); if (isBW(l.n) && d.prs && d.prs[id]) d.prs[id].w = 0; } }
    for (const key in S.hist || {}) if (isBW(key)) for (const h of S.hist[key]) for (const x of h.sets || []) x.w = 0;
    S.settings.bwV = 1; save();
  }
  // flexible rest days: from today no rest day is planned; the rotation keeps today's workout
  if (!S.settings.flex) {
    const t = todayKey(), cyc = rotCycle(), cur = schedWo(t);
    let start = cur ? cyc.indexOf(cur) : -1;
    if (start < 0) { for (let i = 1; i < 8 && start < 0; i++) { const w = schedWo(addDays(t, i)); if (w) start = cyc.indexOf(w); } }
    for (const k in S.days) { const d = S.days[k]; if (k >= t && d.swap && !hasLifted(k)) { delete d.wo; delete d.swap; } } // old planned swaps from today on
    S.settings.flexRest = S.settings.flexRest || restDaysNow();
    S.settings.flex = { from: t, start: Math.max(0, start) }; save();
  }
  // a week is 6 training days from the day this version first ran; older days keep Mon–Sun weeks
  if (!S.settings.weekFrom) { S.settings.weekFrom = todayKey(); save(); }
  scheduleNight();
  snapshotDaily();
  render();
  // mark badges already earned (e.g. after an import) without a flood of toasts
  if (!Object.keys(S.seenBadges).length) { badgeState().list.forEach((b) => { if (b.got) S.seenBadges[b.id] = todayKey(); }); save(); }

  if (!S.badgesV2) {
    const n = badgeState().list.filter((b) => b.got && !S.seenBadges[b.id]);
    n.forEach((b) => { S.seenBadges[b.id] = todayKey(); });
    S.badgesV2 = 1; save();
    if (n.length) setTimeout(() => toast('🏅', `${n.length} new badge${n.length === 1 ? '' : 's'} unlocked from your history`), 900);
  }
  // what coach.js and creator.js use
  window.LSAPI = {
    get S() { return S; }, get ver() { return ver; }, dateKeyPlus: addDays, isPairDB, isBW, loadMult, logVol, wk: { of: wkOf, days: wkDays, back: wkBack, count: wkCount, train: wkTrain, from: wkFrom, end: wkEnd }, allStreaks, progressHtml, allPRs, firstKey, excusedSet, dateOf, MONTHS, MONTH_FULL, cardioTotals, proteinProgress, isMi: () => isMi(), paceKm, fitOn, removeProof, blobToB64, Photos, todayKey, dayStatus, fmtDist, celebrate, snapshot, kcalFor, cType, CARDIO_TYPES, num, setFeel, summaryModal, ui, save, day, plannedWo, exDone, afterSetChange, refreshEx, renderSheet, render, rerenderAll, setTab,
    showModal, closeModal, toast, beep, say, keepAwake, esc, uid, exKey, mountAnims, openRoutine, warmNeeded, isWarm, cardioWarm,
    liftProgress, animFor, tempoObj, TEMPOS, stopTimer, addWorkout, chooseDayModal, tplCards, renderTplRes, tplById, tplExercises, COLORS, DAYS, CHECK_SVG,
    unlockAudio() { unlockSpeech(); try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {} },
    tick(f) { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = f || 660; o.connect(g); g.connect(audioCtx.destination); g.gain.setValueAtTime(.2, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + .12); o.start(); o.stop(audioCtx.currentTime + .13); } catch (e) {} }
  };
  window.__LS = { get S() { return S; }, allStreaks, dayStatus, render, plannedWo }; // for debugging
})();
