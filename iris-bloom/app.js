// Iris & Bloom: study, food, water, sleep, mood and weight tracker for Vandana.
import { TOPICS, topicById, FLAGS, READS, BOOKS, REVISION_GAPS, DEFAULT_RHYTHM, MOODS, BADGES } from './data.js';
import * as st from './store.js';
import { analyseFood, readPage, makeQuiz, testKey, onUsage } from './ai.js';

const { today, addDays, parseKey, daysBetween, weekStart, uid, fmtDate, fmtMin } = st;

let S = null;            // all app data
let tab = 'today';
const sub = { study: 'today', food: 'today' };
let draft = null;        // the form or quiz open in the sheet
let IDX = null;          // per-render lookup cache

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = (n) => Math.round(n * 10) / 10;
const sum = (arr, f) => arr.reduce((a, x) => a + (f ? f(x) : x), 0);

let saveTimer;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => st.kvSet('state', S), 120); }
function commit() { IDX = null; save(); render(); checkBadges(); }

// ======================================================================
// Lookups and calculations
// ======================================================================
function idx() {
  if (IDX) return IDX;
  const sessions = {}, meals = {};
  for (const s of S.sessions) (sessions[s.date] ||= []).push(s);
  for (const m of S.meals) (meals[m.date] ||= []).push(m);
  for (const k in meals) meals[k].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  IDX = { sessions, meals, streaks: {} };
  return IDX;
}
const sessionsOn = (d) => idx().sessions[d] || [];
const mealsOn = (d) => idx().meals[d] || [];
const studyMin = (d) => sum(sessionsOn(d), (s) => +s.minutes || 0);
const pagesOf = (s) => (s.startPage && s.endPage && +s.endPage >= +s.startPage ? +s.endPage - +s.startPage + 1 : 0);
const quizDone = (d) => !!S.quizzes[d]?.done;

function mealTotals(m) {
  const t = { cal: 0, p: 0, c: 0, f: 0, fib: 0 };
  for (const it of m.items || []) { t.cal += +it.calories || 0; t.p += +it.protein_g || 0; t.c += +it.carbs_g || 0; t.f += +it.fat_g || 0; t.fib += +it.fiber_g || 0; }
  return t;
}
function dayTotals(d) {
  const t = { cal: 0, p: 0, c: 0, f: 0, fib: 0 };
  for (const m of mealsOn(d)) { const x = mealTotals(m); for (const k in t) t[k] += x[k]; }
  return t;
}
function dominantOf(t) {
  if (!t.cal) return 'Balanced';
  const p = (t.p * 4) / t.cal, c = (t.c * 4) / t.cal, f = (t.f * 9) / t.cal;
  if (f > 0.4) return 'Fat-rich';
  if (c > 0.6) return 'Carb-rich';
  if (p >= 0.25) return 'Protein-rich';
  return 'Balanced';
}
const DOM_TAG = { 'Protein-rich': ['💪', 'mint'], 'Carb-rich': ['🍚', 'peach'], 'Fat-rich': ['🧈', 'butter'], Balanced: ['⚖️', 'lav'] };

function sortedWeights() { return [...S.weights].sort((a, b) => a.date.localeCompare(b.date)); }
function latestWeight() { const w = sortedWeights(); return w.length ? +w[w.length - 1].kg : null; }
function targets() {
  const s = S.settings, w = latestWeight();
  let cal = +s.calorieTarget || 0, auto = false;
  if (!cal) {
    auto = true;
    if (w && +s.heightCm && +s.ageYrs) {
      const bmr = 10 * w + 6.25 * s.heightCm - 5 * s.ageYrs - 161;
      cal = Math.round((bmr * (+s.activity || 1.4) + (s.goal === 'lose' ? -400 : s.goal === 'gain' ? 300 : 0)) / 50) * 50;
    } else cal = 1800;
  }
  let p = +s.proteinTarget || 0;
  if (!p) p = w ? Math.round(w * (s.goal === 'lose' ? 1.2 : 1.0)) : 60;
  return { cal, p, c: Math.round((cal * 0.5) / 4), f: Math.round((cal * 0.3) / 9), fib: 25, auto };
}

// ---------- streaks ----------
const KINDS = [
  { id: 'study', name: 'Study', emoji: '📚' },
  { id: 'mcq', name: 'MCQs', emoji: '🧠' },
  { id: 'sleep', name: 'Sleep', emoji: '😴' },
  { id: 'water', name: 'Water', emoji: '💧' },
  { id: 'food', name: 'Food log', emoji: '🍽️' },
];
function isDone(kind, d) {
  const s = S.settings;
  switch (kind) {
    case 'study': return studyMin(d) >= s.studyGoalMin && (!s.mcqRequired || quizDone(d));
    case 'mcq': return quizDone(d);
    case 'sleep': return (S.sleep[d]?.hours || 0) >= s.sleepGoalHrs;
    case 'water': return (S.water[d] || 0) >= s.waterGoal;
    case 'food': return mealsOn(d).length >= s.mealsGoal;
  }
  return false;
}
function isProtected(kind, d) {
  if (!S.duty[d]) return false;
  return kind === 'study' || kind === 'mcq' || (kind === 'sleep' && S.settings.dutyProtectsSleep);
}
function streak(kind) {
  const cache = idx().streaks;
  if (cache[kind]) return cache[kind];
  const t = today();
  let cur = 0, best = 0;
  const days = {}, fz = {};
  for (let d = S.startDate; d <= t; d = addDays(d, 1)) {
    if (isDone(kind, d)) { cur++; days[d] = 'done'; }
    else if (isProtected(kind, d)) days[d] = 'duty';
    else if (d === t) days[d] = 'pending';
    else {
      const w = weekStart(d);
      if ((fz[w] || 0) < S.settings.freezesPerWeek) { fz[w] = (fz[w] || 0) + 1; days[d] = 'freeze'; }
      else { cur = 0; days[d] = 'miss'; }
    }
    best = Math.max(best, cur);
  }
  return (cache[kind] = { cur, best, days, freezesLeft: Math.max(0, S.settings.freezesPerWeek - (fz[weekStart(t)] || 0)) });
}
function dutyCountWeek(d) { const w = weekStart(d); return Object.keys(S.duty).filter((k) => S.duty[k] && weekStart(k) === w).length; }

// ---------- revisions ----------
function revisionsDue(d = today()) { return S.revisions.filter((r) => !r.done && r.due <= d).sort((a, b) => a.due.localeCompare(b.due)); }
function completeRevision(r) {
  r.history = [...(r.history || []), today()];
  r.step++;
  if (r.step >= REVISION_GAPS.length) { r.done = true; r.due = null; }
  else { const planned = addDays(r.created, REVISION_GAPS[r.step]); r.due = planned > today() ? planned : addDays(today(), REVISION_GAPS[r.step] - REVISION_GAPS[r.step - 1]); }
}

// ---------- books ----------
function bookPages(bookId) {
  const ranges = S.sessions.filter((s) => s.bookId === bookId && pagesOf(s)).map((s) => [+s.startPage, +s.endPage]).sort((a, b) => a[0] - b[0]);
  let total = 0, end = -Infinity;
  for (const [a, b] of ranges) { if (a > end) { total += b - a + 1; end = b; } else if (b > end) { total += b - end; end = b; } }
  return { unique: total, sessions: ranges.length };
}
const bookName = (id) => S.books.find((b) => b.id === id)?.title || '';

// ---------- checklist ----------
function checklist(d = today()) {
  const s = S.settings, duty = !!S.duty[d], items = [];
  const sm = studyMin(d);
  items.push({ emoji: '📚', text: duty ? 'Study (duty day, streak safe 🏥)' : `Study ${fmtMin(s.studyGoalMin)}`, sub: `${fmtMin(sm)} done`, done: sm >= s.studyGoalMin || duty, go: 'study' });
  const q = S.quizzes[d];
  items.push({ emoji: '🧠', text: 'Daily 10 MCQs', sub: q?.done ? `Scored ${q.score}/10` : q ? `${q.answers.filter((a) => a != null).length}/10 answered` : duty ? 'Optional today 🏥' : 'Make them after studying', done: !!q?.done || duty, go: 'quiz' });
  items.push({ emoji: '🦪', text: 'Pearl of the day', sub: S.pearls[d] ? esc(S.pearls[d]).slice(0, 60) : 'One interesting thing you learnt', done: !!S.pearls[d], go: 'study' });
  const plan = S.plans[d] || [];
  if (plan.length) items.push({ emoji: '🗓️', text: "Today's reading plan", sub: `${plan.filter((p) => p.done).length}/${plan.length} done`, done: plan.every((p) => p.done), go: 'study' });
  const pend = S.patients.filter((p) => !p.done);
  if (pend.length || S.patients.some((p) => p.doneDate === d)) items.push({ emoji: '🩺', text: 'Read up on patients', sub: pend.length ? `${pend.length} to read` : 'All read', done: !pend.length, go: 'study' });
  const due = revisionsDue(d);
  if (due.length || S.revisions.some((r) => (r.history || []).includes(d))) items.push({ emoji: '🔁', text: 'Revisions due', sub: due.length ? `${due.length} waiting` : 'All revised', done: !due.length, go: 'study' });
  const w = S.water[d] || 0;
  items.push({ emoji: '💧', text: `Water ${s.waterGoal} glasses`, sub: `${w} so far`, done: w >= s.waterGoal, go: 'food' });
  const mc = mealsOn(d).length;
  items.push({ emoji: '🍽️', text: `Log ${s.mealsGoal}+ meals`, sub: `${mc} logged`, done: mc >= s.mealsGoal, go: 'food' });
  items.push({ emoji: '😴', text: 'Log last night\'s sleep', sub: S.sleep[d] ? `${S.sleep[d].hours} h` : 'Not yet', done: !!S.sleep[d], go: 'me' });
  items.push({ emoji: '🌈', text: 'Rate your mood', sub: S.mood[d] ? `${S.mood[d].score}/10 ${MOODS[S.mood[d].score - 1]}` : 'Not yet', done: !!S.mood[d], go: 'me' });
  return items;
}

// ---------- nudges ----------
function nudges(d = today()) {
  const out = [], t = dayTotals(d), T = targets(), hr = new Date().getHours(), isToday = d === today();
  const w = S.water[d] || 0, s = S.settings;
  if (isToday && hr >= 14 && w < s.waterGoal / 2) out.push(['💧', `Only ${w} glass${w === 1 ? '' : 'es'} of water so far. Time for a sip!`]);
  if (isToday && hr >= 18 && t.p < T.p * 0.6) out.push(['🥚', `Protein is low today (${Math.round(t.p)} of ${T.p} g). Add dal, paneer, curd, eggs, sprouts or chana.`]);
  if (t.cal > 400) {
    if ((t.f * 9) / t.cal > 0.38) out.push(['🧈', 'Today is fat-heavy. Go lighter on oil, ghee and fried snacks next.']);
    if ((t.c * 4) / t.cal > 0.65) out.push(['🍚', 'Today is very carb-heavy. Add protein and veggies to balance it.']);
  }
  if (t.cal > T.cal * 1.15) out.push(['🍰', `About ${Math.round(t.cal - T.cal)} kcal over today's target. A light dinner and a short walk will help.`]);
  if (isToday && hr >= 21 && t.cal > 0 && t.cal < T.cal * 0.6) out.push(['🍽️', `Only ${Math.round(t.cal)} kcal today. Please don't skip meals on busy days!`]);
  if (isToday && hr >= 19 && t.cal > 0 && t.fib < 12) out.push(['🥗', 'Low fibre today. Add salad, fruit or a vegetable sabzi.']);
  if (isToday && hr >= 11 && hr < 16 && S.meals.length && !mealsOn(d).some((m) => m.type === 'breakfast')) out.push(['🌅', 'No breakfast logged yet. Even fruit and curd counts!']);
  if ((S.tea[d] || 0) >= 4) out.push(['☕', `${S.tea[d]} cups of tea or coffee today. Try water for the next one.`]);
  const sl = S.sleep[d];
  if (isToday && sl && sl.hours < s.sleepGoalHrs) out.push(['😴', `Only ${sl.hours} h of sleep last night. Go easy today and sleep early.`]);
  return out;
}

// ---------- badges ----------
function earnedBadges() {
  const e = new Set();
  const ss = S.sessions;
  if (ss.length) e.add('first');
  const sk = streak('study').best;
  if (sk >= 7) e.add('study7');
  if (sk >= 30) e.add('study30');
  const pages = sum(ss, pagesOf);
  if (pages >= 100) e.add('pages100');
  if (pages >= 1000) e.add('pages1000');
  const ct = (t) => ss.filter((s) => s.topic === t).length;
  if (ct('cornea') >= 10) e.add('cornea10');
  if (ct('cataract') >= 10) e.add('phaco10');
  if (ct('refractive') >= 10) e.add('laser10');
  const qs = Object.values(S.quizzes).filter((q) => q.done);
  if (qs.length >= 10) e.add('quiz10');
  if (qs.some((q) => q.score === 10)) e.add('perfect');
  if (S.mistakes.filter((m) => m.mastered).length >= 10) e.add('fixer');
  if (Object.values(S.pearls).filter(Boolean).length >= 30) e.add('pearls30');
  if (S.patients.filter((p) => p.done).length >= 10) e.add('cases10');
  if (sum(S.revisions, (r) => (r.history || []).length) >= 20) e.add('rev20');
  if (streak('water').best >= 7) e.add('water7');
  if (streak('sleep').best >= 7) e.add('sleep7');
  if (S.meals.some((m) => m.ai)) e.add('photo1');
  if (S.meals.length >= 50) e.add('meals50');
  const T = targets();
  const days = Object.keys(idx().meals).filter((d) => dayTotals(d).p >= T.p);
  if (days.length >= 5) e.add('protein5');
  if (S.weights.length >= 10) e.add('weigh10');
  if (S.lastBackup) e.add('backup');
  if (Object.keys(S.perfectDays).length) e.add('perfectday');
  return e;
}
function checkBadges() {
  const t = today();
  if (!S.perfectDays[t] && checklist(t).every((i) => i.done)) { S.perfectDays[t] = true; save(); toast('🌟 Perfect day! Every item ticked. So proud of you!'); confetti(); }
  const earned = earnedBadges();
  const fresh = [...earned].filter((b) => !S.seenBadges.includes(b));
  if (fresh.length) {
    S.seenBadges.push(...fresh); save();
    const b = BADGES.find((x) => x.id === fresh[0]);
    setTimeout(() => { toast(`${b.emoji} New badge: ${b.name}!`); confetti(); }, 400);
  }
}

// ---------- AI cost (pay per use) ----------
const PRICE = { opus: [4, 20], sonnet: [2, 10], haiku: [0.1, 0.5] }; // $ per million input / output tokens
const INR = 85; // approximate rupees per dollar
function useCost(u) { const [pi, po] = PRICE[(u.model.match(/opus|sonnet|haiku/) || ['sonnet'])[0]]; return ((u.input * pi + u.output * po) / 1e6) * INR; }
const fmtRs = (r) => (r < 1 ? `₹${r.toFixed(2)}` : `₹${r.toFixed(r < 10 ? 1 : 0)}`);
onUsage((u) => { if (!S) return; const cost = useCost(u); S.aiUsage.push({ date: today(), ...u, cost: Math.round(cost * 1000) / 1000 }); save(); if (u.kind !== 'test') setTimeout(() => toast(`✨ This used about ${fmtRs(cost)} of credit`), 3200); });
function usageCard() {
  const t = today(), month = t.slice(0, 7);
  const label = { food: '📸 Meal photos', mcq: '🧠 MCQ sets', page: '📷 Page readings', test: '🔑 Key tests', other: 'Other' };
  const rows = (list) => { const g = {}; for (const u of list) { (g[u.kind] ||= { n: 0, c: 0 }); g[u.kind].n++; g[u.kind].c += u.cost || 0; } return g; };
  const block = (title, list) => { const g = rows(list); const total = sum(list, (u) => u.cost || 0); return `<h3>${title}</h3>${list.length ? Object.entries(g).map(([k, v]) => `<div class="set"><span>${label[k] || k} × ${v.n}</span><b>${fmtRs(v.c)}</b></div>`).join('') + `<div class="set"><span><b>Total</b></span><b>${fmtRs(total)}</b></div>` : '<p class="small muted">No AI used. ₹0 🎉</p>'}`; };
  return `<div class="card"><h2>✨ AI usage (pay per use)</h2><p class="small muted">There's no monthly fee. Credit is only used when you tap ✨ Make MCQs, ✨ Analyse or ✨ Read pages. Days without them cost ₹0.</p>${block('Today', S.aiUsage.filter((u) => u.date === t))}${block('This month', S.aiUsage.filter((u) => u.date.startsWith(month)))}<p class="small muted">Approximate, at about ₹${INR} per $. The exact amount is in the Anthropic console.</p></div>`;
}

// ---------- weekly report ----------
function weekReport(ws) {
  const days = [...Array(7)].map((_, i) => addDays(ws, i)).filter((d) => d <= today());
  const prevWs = addDays(ws, -7);
  const mins = sum(days, studyMin);
  const prevMins = sum([...Array(7)].map((_, i) => addDays(prevWs, i)), studyMin);
  const ses = days.flatMap(sessionsOn);
  const duty = days.filter((d) => S.duty[d]).length;
  const studyDays = days.filter((d) => isDone('study', d)).length;
  const qz = days.map((d) => S.quizzes[d]).filter((q) => q?.done);
  const sleeps = days.map((d) => S.sleep[d]?.hours).filter((x) => x != null);
  const moods = days.map((d) => S.mood[d]?.score).filter((x) => x != null);
  const waterDays = days.filter((d) => isDone('water', d)).length;
  const sleepDays = days.filter((d) => isDone('sleep', d)).length;
  const T = targets();
  const protDays = days.filter((d) => dayTotals(d).p >= T.p).length;
  const ws2 = sortedWeights().filter((w) => w.date >= ws && w.date <= addDays(ws, 6));
  const n = days.length || 1, avail = Math.max(1, n - duty);
  const score = (Math.min(1, studyDays / avail) + Math.min(1, qz.length / avail) + sleepDays / n + waterDays / n) / 4;
  const grade = score >= 0.9 ? 'A+' : score >= 0.75 ? 'A' : score >= 0.55 ? 'B' : score >= 0.35 ? 'C' : 'D';
  const msg = { 'A+': 'Outstanding week! You are glowing ✨', A: 'Brilliant week, keep blooming 🌷', B: 'Good week! A little more water and sleep 💕', C: 'Busy week. Small steps count, you\'ve got this 🌱', D: 'Tough week. Be gentle with yourself, next week is fresh 🤍' }[grade];
  const topics = [...new Set(ses.map((s) => s.topic))];
  return {
    ws, days, mins, prevMins, pages: sum(ses, pagesOf), sessions: ses.length, topics, duty, studyDays,
    quizAvg: qz.length ? r1(sum(qz, (q) => q.score) / qz.length) : null, quizzes: qz.length,
    sleepAvg: sleeps.length ? r1(sum(sleeps) / sleeps.length) : null, moodAvg: moods.length ? r1(sum(moods) / moods.length) : null,
    waterDays, sleepDays, protDays, weightChange: ws2.length >= 2 ? r1(ws2[ws2.length - 1].kg - ws2[0].kg) : null,
    grade, msg, perfect: days.filter((d) => S.perfectDays[d]).length,
  };
}

// ======================================================================
// Small UI helpers
// ======================================================================
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800);
}
function confetti() {
  const c = $('#confetti'), x = c.getContext('2d');
  c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio; x.scale(devicePixelRatio, devicePixelRatio);
  const cols = ['#f6a5c0', '#c9b6f2', '#9fd3c7', '#ffd28a', '#a8d8f0', '#ff8fb1'];
  const ps = [...Array(90)].map(() => ({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - 0.5) * 9, vy: Math.random() * -9 - 3, r: Math.random() * 5 + 3, c: cols[Math.floor(Math.random() * cols.length)], h: Math.random() < 0.3 }));
  let f = 0;
  (function step() {
    x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) {
      p.vy += 0.25; p.x += p.vx; p.y += p.vy;
      x.fillStyle = p.c;
      if (p.h) { x.font = `${p.r * 3}px serif`; x.fillText('💗', p.x, p.y); }
      else { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
    }
    if (++f < 110) requestAnimationFrame(step); else x.clearRect(0, 0, innerWidth, innerHeight);
  })();
}
function openSheet(html, cls = '') {
  const s = $('#sheet');
  s.className = 'sheet ' + cls;
  s.innerHTML = `<div class="sheet-card"><button class="sheet-x" data-act="closeSheet" aria-label="Close">✕</button>${html}</div>`;
  document.body.classList.add('noscroll');
  hydratePhotos(s);
}
function closeSheet() { $('#sheet').className = 'sheet hidden'; $('#sheet').innerHTML = ''; draft = null; document.body.classList.remove('noscroll'); }
function loading(msg) { openSheet(`<div class="loading"><div class="bloom">${mascot('think')}</div><p>${esc(msg)}</p><p class="muted small">This can take up to a minute.</p></div>`); }

const photoCache = new Map();
async function hydratePhotos(root = document) {
  for (const img of root.querySelectorAll('img[data-photo]')) {
    const id = img.dataset.photo;
    if (!photoCache.has(id)) photoCache.set(id, await st.photoGet(id));
    const src = photoCache.get(id);
    if (src) img.src = src;
  }
}
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function resize(fileOrUrl, max, q = 0.82) {
  const url = typeof fileOrUrl === 'string' ? fileOrUrl : URL.createObjectURL(fileOrUrl);
  const img = await loadImg(url);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  if (typeof fileOrUrl !== 'string') URL.revokeObjectURL(url);
  return c.toDataURL('image/jpeg', q);
}
function pickImage(capture) {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    if (capture) inp.capture = 'environment';
    inp.onchange = () => resolve(inp.files[0] || null);
    inp.click();
  });
}
const nowTime = () => { const d = new Date(); return `${st.pad(d.getHours())}:${st.pad(d.getMinutes())}`; };
const mealTypeNow = () => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'snack' : 'dinner'; };

// ---------- mascot ----------
function mascot(mood = 'happy') {
  const eyes = mood === 'sleepy'
    ? '<path d="M38 64q8 6 16 0M66 64q8 6 16 0" stroke="#3b2a4a" stroke-width="3" fill="none" stroke-linecap="round"/>'
    : '<circle cx="46" cy="62" r="8" fill="#3b2a4a"/><circle cx="74" cy="62" r="8" fill="#3b2a4a"/><circle cx="49" cy="59" r="3" fill="#fff"/><circle cx="77" cy="59" r="3" fill="#fff"/><circle cx="43" cy="65" r="1.4" fill="#fff"/><circle cx="71" cy="65" r="1.4" fill="#fff"/>';
  const lashes = mood === 'sleepy'
    ? '<path d="M38 66l-4 3M54 66l4 3M66 66l-4 3M82 66l4 3" stroke="#3b2a4a" stroke-width="2" stroke-linecap="round"/>'
    : '<path d="M38 56l-5-4M41 53l-3-5M54 56l5-4M66 56l-5-4M79 53l3-5M82 56l5-4" stroke="#3b2a4a" stroke-width="2" stroke-linecap="round"/>';
  const mouth = {
    happy: '<path d="M52 78q8 9 16 0" stroke="#3b2a4a" stroke-width="3" fill="#ff7aa2" stroke-linecap="round"/>',
    party: '<path d="M50 76q10 14 20 0z" fill="#ff7aa2" stroke="#3b2a4a" stroke-width="2.5" stroke-linejoin="round"/>',
    ok: '<path d="M54 79q6 4 12 0" stroke="#3b2a4a" stroke-width="3" fill="none" stroke-linecap="round"/>',
    sleepy: '<ellipse cx="60" cy="80" rx="4" ry="5" fill="#3b2a4a"/><text x="88" y="40" font-size="14" fill="#8a7bb0" font-family="sans-serif">z</text><text x="96" y="30" font-size="10" fill="#8a7bb0" font-family="sans-serif">z</text>',
    thirsty: '<path d="M53 80q3.5-4 7 0t7 0" stroke="#3b2a4a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M92 52q5 8 0 11q-5-3 0-11z" fill="#8fd0f5"/>',
    think: '<path d="M54 79h12" stroke="#3b2a4a" stroke-width="3" stroke-linecap="round"/>',
  }[mood] || '';
  return `<svg viewBox="0 0 120 120" class="mascot" aria-hidden="true"><defs><radialGradient id="mbg" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff0f6"/><stop offset="1" stop-color="#f7a8c4"/></radialGradient></defs>
  <g transform="translate(84 30)"><ellipse rx="7" ry="12" fill="#b79cf0" transform="rotate(-35) translate(0 -9)"/><ellipse rx="7" ry="12" fill="#c9b6f2" transform="rotate(35) translate(0 -9)"/><ellipse rx="7" ry="12" fill="#a68be8" transform="rotate(180) translate(0 -7)"/><circle r="4" fill="#ffd28a"/></g>
  <ellipse cx="60" cy="70" rx="44" ry="40" fill="url(#mbg)"/>${lashes}${eyes}
  <ellipse cx="34" cy="76" rx="7" ry="4" fill="#ff8fb1" opacity=".55"/><ellipse cx="86" cy="76" rx="7" ry="4" fill="#ff8fb1" opacity=".55"/>${mouth}</svg>`;
}
function mascotMood() {
  const t = today(), list = checklist(t), done = list.filter((i) => i.done).length / list.length;
  const hr = new Date().getHours();
  if (done === 1) return ['party', 'Every box ticked! You are amazing 🎉'];
  if (S.sleep[t] && S.sleep[t].hours < S.settings.sleepGoalHrs - 1) return ['sleepy', 'Sleepy day… be gentle with yourself 💤'];
  if (hr >= 13 && (S.water[t] || 0) < S.settings.waterGoal / 3) return ['thirsty', 'I\'m thirsty! Drink some water with me 💧'];
  if (done >= 0.6) return ['happy', 'Look at you go! Almost there 🌷'];
  if (hr < 12) return ['happy', 'A fresh day to bloom 🌸'];
  return ['ok', 'One small step at a time 💕'];
}

// ---------- charts (single series, tap a mark to see its value) ----------
function barChart(data, { goal = null, color = '#f29bbb', fmt = (v) => v, h = 130 } = {}) {
  const W = 320, top = 14, bot = 22, n = data.length, gap = 4;
  const max = Math.max(goal || 0, ...data.map((d) => d.v), 1) * 1.1;
  const bw = (W - 8 - gap * (n - 1)) / n;
  const y = (v) => top + (h - top - bot) * (1 - v / max);
  let s = `<svg viewBox="0 0 ${W} ${h}" class="chart" role="img">`;
  s += `<line x1="0" x2="${W}" y1="${h - bot}" y2="${h - bot}" class="axis"/>`;
  data.forEach((d, i) => {
    const x = 4 + i * (bw + gap), yy = y(d.v), bh = h - bot - yy;
    s += `<g data-act="tip" data-tip="${esc(d.tip || `${d.label}: ${fmt(d.v)}`)}"><rect x="${x - 1}" y="${top}" width="${bw + 2}" height="${h - top}" fill="transparent"/>`;
    if (d.v > 0) s += `<path d="M${x} ${h - bot}V${yy + Math.min(4, bh)}q0 -4 4 -4h${bw - 8}q4 0 4 4V${h - bot}z" fill="${d.hl ? '#c46a92' : color}"/>`;
    if (n <= 14 || i % 2 === 0) s += `<text x="${x + bw / 2}" y="${h - 6}" class="lbl" text-anchor="middle">${esc(d.label)}</text>`;
    s += '</g>';
  });
  if (goal) s += `<line x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/><text x="${W - 2}" y="${y(goal) - 3}" class="lbl" text-anchor="end">goal ${esc(fmt(goal))}</text>`;
  return s + '</svg>';
}
function lineChart(pts, { color = '#9b7fe0', fmt = (v) => v, goal = null, h = 150 } = {}) {
  if (pts.length < 2) return '<p class="muted small">Add at least 2 entries to see the graph.</p>';
  const W = 320, l = 34, r = 10, top = 12, bot = 22;
  const vals = pts.map((p) => p.v).concat(goal != null ? [goal] : []);
  let mn = Math.min(...vals), mx = Math.max(...vals);
  if (mx - mn < 2) { mn -= 1; mx += 1; }
  const pad = (mx - mn) * 0.1; mn -= pad; mx += pad;
  const t0 = parseKey(pts[0].d).getTime(), t1 = parseKey(pts[pts.length - 1].d).getTime() || t0 + 1;
  const x = (d) => l + (W - l - r) * ((parseKey(d).getTime() - t0) / Math.max(1, t1 - t0));
  const y = (v) => top + (h - top - bot) * (1 - (v - mn) / (mx - mn));
  let s = `<svg viewBox="0 0 ${W} ${h}" class="chart" role="img">`;
  for (const v of [mn + pad, (mn + mx) / 2, mx - pad]) s += `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${l - 4}" y="${y(v) + 3}" class="lbl" text-anchor="end">${esc(fmt(r1(v)))}</text>`;
  if (goal != null) s += `<line x1="${l}" x2="${W - r}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/>`;
  s += `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)} ${y(p.v).toFixed(1)}`).join('')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
  for (const p of pts) s += `<g data-act="tip" data-tip="${esc(`${fmtDate(p.d)}: ${fmt(p.v)}`)}"><circle cx="${x(p.d)}" cy="${y(p.v)}" r="12" fill="transparent"/><circle cx="${x(p.d)}" cy="${y(p.v)}" r="4" fill="${color}" stroke="#fff" stroke-width="2"/></g>`;
  s += `<text x="${l}" y="${h - 6}" class="lbl">${esc(fmtDate(pts[0].d, { day: 'numeric', month: 'short' }))}</text><text x="${W - r}" y="${h - 6}" class="lbl" text-anchor="end">${esc(fmtDate(pts[pts.length - 1].d, { day: 'numeric', month: 'short' }))}</text>`;
  return s + '</svg>';
}
function lastDays(n) { return [...Array(n)].map((_, i) => addDays(today(), i - n + 1)); }
const dayLetter = (d) => fmtDate(d, { weekday: 'narrow' });
function ring(val, max, label, color = '#f29bbb') {
  const p = Math.min(1, val / (max || 1)), R = 46, C = 2 * Math.PI * R;
  return `<svg viewBox="0 0 120 120" class="ring"><circle cx="60" cy="60" r="${R}" class="ring-bg"/><circle cx="60" cy="60" r="${R}" stroke="${val > max * 1.1 ? '#e8a05c' : color}" stroke-dasharray="${C * p} ${C}" class="ring-fg"/><text x="60" y="58" text-anchor="middle" class="ring-big">${Math.round(val)}</text><text x="60" y="76" text-anchor="middle" class="ring-small">${esc(label)}</text></svg>`;
}
function bar(val, max, color) { return `<div class="bar"><i style="width:${Math.min(100, (val / (max || 1)) * 100)}%;background:${color}"></i></div>`; }
const chip = (act, label, on, extra = '') => `<button class="chip ${on ? 'on' : ''}" data-act="${act}" ${extra}>${label}</button>`;
const topicTag = (id) => { const t = topicById(id); return `<span class="tag" style="background:${t.color}55">${t.emoji} ${esc(t.name)}</span>`; };

// ======================================================================
// Views
// ======================================================================
function render() {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  const v = $('#view');
  v.innerHTML = { today: viewToday, study: viewStudy, food: viewFood, me: viewMe, more: viewMore }[tab]();
  hydratePhotos(v);
  tickTimer();
}

// ---------- TODAY ----------
function viewToday() {
  const t = today(), s = S.settings, [mood, line] = mascotMood();
  const hr = new Date().getHours();
  const hello = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const list = checklist(t), done = list.filter((i) => i.done).length;
  let h = `<header class="hero"><div><p class="muted">${esc(fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long' }))}</p><h1>${hello}, ${esc(s.name)} 🌸</h1><p class="bubble">${esc(line)}</p></div><div class="hero-m">${mascot(mood)}</div></header>`;
  if (s.examDate && s.examDate >= t) h += `<div class="card exam"><b>🎯 ${esc(s.examName || 'Exam')}</b> in <b>${daysBetween(t, s.examDate)}</b> days</div>`;
  const since = S.lastBackup ? daysBetween(S.lastBackup.slice(0, 10), t) : daysBetween(S.startDate, t);
  if (since >= 7) h += `<div class="card banner"><span>💾 ${S.lastBackup ? `Last backup was ${since} days ago.` : 'Time for your first backup!'} Save one to iCloud Drive.</span><button class="btn sm" data-act="backupNow">Back up</button></div>`;
  const ws = weekStart(t), d = parseKey(t).getDay();
  const repWs = d === 0 ? ws : d === 1 ? addDays(ws, -7) : null;
  if (repWs && (d !== 0 || hr >= 17) && S.lastReportSeen !== repWs && repWs >= weekStart(S.startDate)) h += `<div class="card banner pink"><span>💌 Your weekly report card is ready!</span><button class="btn sm" data-act="report" data-ws="${repWs}">Open</button></div>`;
  if (S.timer) h += timerCard(true);
  // duty toggle
  const dc = dutyCountWeek(t);
  h += `<div class="card duty ${S.duty[t] ? 'on' : ''}"><div><b>🏥 Hectic duty today?</b><p class="small muted">${S.duty[t] ? 'Rest easy. Your study and MCQ streaks are safe today.' : `Skip today's study and keep your streak. ${Math.max(0, s.dutySkipsPerWeek - dc)} of ${s.dutySkipsPerWeek} left this week.`}</p></div><label class="switch"><input type="checkbox" data-act="toggleDuty" ${S.duty[t] ? 'checked' : ''}><span></span></label></div>`;
  // streak chips
  h += '<div class="streaks">' + KINDS.map((k) => { const x = streak(k.id); const st2 = x.days[t]; return `<button class="streak ${st2 === 'done' ? 'lit' : ''}" data-act="go" data-tab="more"><span class="se">${k.emoji}</span><b>${x.cur}</b><small>${k.name}</small></button>`; }).join('') + '</div>';
  // checklist
  h += `<div class="card"><div class="row between"><h2>Today's checklist</h2><span class="pill">${done}/${list.length}</span></div>${bar(done, list.length, 'linear-gradient(90deg,#f6a5c0,#c9b6f2)')}<ul class="check">`;
  h += list.map((i) => `<li class="${i.done ? 'done' : ''}" data-act="go" data-tab="${i.go === 'quiz' ? 'study' : i.go}" ${i.go === 'quiz' ? 'data-sub="quiz"' : ''}><span class="cb">${i.done ? '✓' : ''}</span><span class="ce">${i.emoji}</span><span class="ct"><b>${i.text}</b><small>${i.sub}</small></span></li>`).join('');
  h += '</ul></div>';
  const nz = nudges(t);
  if (nz.length) h += `<div class="card soft"><h2>Little reminders 💛</h2>${nz.map(([e, m]) => `<p class="nudge"><span>${e}</span>${esc(m)}</p>`).join('')}</div>`;
  h += `<div class="quick">
    <button data-act="startTimer"><span>⏱️</span>Study timer</button>
    <button data-act="snapMeal"><span>📸</span>Snap meal</button>
    <button data-act="water" data-n="1"><span>💧</span>+1 glass</button>
    <button data-act="addPatient"><span>🩺</span>Patient to read</button></div>`;
  return h;
}

// ---------- STUDY ----------
function timerElapsed() { const t = S.timer; if (!t) return 0; return t.accMs + (t.running ? Date.now() - t.startedAt : 0); }
function timerCard(mini = false) {
  const t = S.timer;
  if (!t) return `<div class="card timer"><h2>⏱️ Study timer</h2><p class="small muted">Start it when you open your book. It keeps running even if you close the app.</p><button class="btn big" data-act="startTimer">▶ Start studying</button></div>`;
  return `<div class="card timer running"><div class="row between"><div><p class="small muted">${t.running ? 'Studying' : 'Paused'} · ${topicById(t.topic).emoji} ${esc(topicById(t.topic).name)}</p><div class="clock" id="clock">00:00</div></div>${mini ? '' : ''}</div>
   <div class="row gap">${t.running ? '<button class="btn ghost" data-act="pauseTimer">⏸ Pause</button>' : '<button class="btn ghost" data-act="resumeTimer">▶ Resume</button>'}<button class="btn" data-act="stopTimer">⏹ Finish & save</button><button class="btn ghost danger" data-act="cancelTimer">✕</button></div>
   ${mini ? '' : `<div class="chips small-chips">${TOPICS.map((x) => chip('timerTopic', `${x.emoji} ${esc(x.name)}`, t.topic === x.id, `data-id="${x.id}"`)).join('')}</div>`}</div>`;
}
function tickTimer() {
  const c = $('#clock');
  if (!c || !S.timer) return;
  const s = Math.floor(timerElapsed() / 1000);
  c.textContent = `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ':' : ''}${st.pad(Math.floor((s % 3600) / 60))}:${st.pad(s % 60)}`;
}
setInterval(tickTimer, 1000);

function viewStudy() {
  const tabs = [['today', '📅 Today'], ['quiz', '🧠 MCQs'], ['books', '📚 Books'], ['map', '🗺️ Map'], ['plan', '🗓️ Plan']];
  let h = `<h1 class="page">Study 📚</h1><div class="seg">${tabs.map(([k, l]) => `<button class="${sub.study === k ? 'on' : ''}" data-act="sub" data-k="study" data-v="${k}">${l}</button>`).join('')}</div>`;
  h += { today: studyToday, quiz: studyQuiz, books: studyBooks, map: studyMap, plan: studyPlan }[sub.study]();
  return h;
}
function sessionRow(s) {
  const f = FLAGS.find((x) => x.id === s.flag);
  return `<li data-act="editSession" data-id="${s.id}"><span class="dot" style="background:${topicById(s.topic).color}"></span><span class="ct"><b>${topicById(s.topic).emoji} ${esc(topicById(s.topic).name)}${s.subs?.length ? ' · ' + esc(s.subs.join(', ')) : ''}</b><small>${f ? f.emoji + ' ' + f.name : ''} · ${READS.find((r) => r.id === +s.readNo)?.name || ''}${s.bookId ? ' · ' + esc(bookName(s.bookId)) : ''}${pagesOf(s) ? ` · p.${s.startPage}–${s.endPage} (${pagesOf(s)} pages)` : ''}</small></span><span class="pill">${fmtMin(s.minutes)}</span></li>`;
}
function studyToday() {
  const t = today(), s = S.settings, mins = studyMin(t), ses = sessionsOn(t);
  let h = '';
  h += `<div class="card"><div class="row between"><h2>Today</h2>${S.duty[t] ? '<span class="pill">🏥 duty day</span>' : ''}</div><div class="row gap stat3"><div><b>${fmtMin(mins)}</b><small>of ${fmtMin(s.studyGoalMin)}</small></div><div><b>${sum(ses, pagesOf)}</b><small>pages</small></div><div><b>${ses.length}</b><small>sessions</small></div></div>${bar(mins, s.studyGoalMin, '#f29bbb')}</div>`;
  h += timerCard();
  h += `<div class="card"><div class="row between"><h2>Sessions</h2><button class="btn sm" data-act="newSession">＋ Add</button></div>${ses.length ? `<ul class="list">${ses.map(sessionRow).join('')}</ul>` : '<p class="muted small">No sessions yet. Use the timer or add one by hand.</p>'}</div>`;
  // pearl
  h += `<div class="card"><h2>🦪 Pearl of the day</h2><p class="small muted">One interesting thing you learnt today (from a book, a case or a senior).</p><textarea rows="2" id="pearl" placeholder="e.g. DMEK graft scrolls endothelium-out: use the Moutsouris sign…">${esc(S.pearls[t] || '')}</textarea><button class="btn sm" data-act="savePearl">Save pearl</button></div>`;
  // patients
  const pend = S.patients.filter((p) => !p.done), doneToday = S.patients.filter((p) => p.done && p.doneDate === t);
  h += `<div class="card"><div class="row between"><h2>🩺 Patients to read about</h2><button class="btn sm" data-act="addPatient">＋ Add</button></div>`;
  h += pend.length || doneToday.length ? `<ul class="list">${[...pend.sort((a, b) => (b.stat ? 1 : 0) - (a.stat ? 1 : 0)), ...doneToday].map((p) => `<li class="${p.done ? 'done' : ''}"><button class="cbtn" data-act="patientDone" data-id="${p.id}">${p.done ? '✓' : ''}</button><span class="ct"><b>${p.stat && !p.done ? '🚨 ' : ''}${esc(p.text)}</b><small>${topicById(p.topic).emoji} ${esc(topicById(p.topic).name)} · seen ${esc(fmtDate(p.date))}</small></span><button class="x" data-act="delPatient" data-id="${p.id}">✕</button></li>`).join('')}</ul>` : '<p class="muted small">Saw an interesting patient? Add them here and read up tonight.</p>';
  h += '</div>';
  // plan
  h += planCard(t);
  // revisions
  const due = revisionsDue(t);
  h += `<div class="card"><h2>🔁 Revisions due</h2>${due.length ? `<ul class="list">${due.map((r) => `<li><span class="dot" style="background:${topicById(r.topic).color}"></span><span class="ct"><b>${esc(r.label)}</b><small>Revision ${r.step + 1} of ${REVISION_GAPS.length}${r.due < t ? ` · due ${esc(fmtDate(r.due))}` : ''}</small></span><button class="btn sm" data-act="revDone" data-id="${r.id}">✓ Done</button><button class="x" data-act="revSnooze" data-id="${r.id}" title="Tomorrow">💤</button></li>`).join('')}</ul>` : '<p class="muted small">Nothing due. New reading gets revisions after 1, 3, 7, 21 and 45 days.</p>'}</div>`;
  // last 14 days
  h += `<div class="card"><h2>Last 14 days</h2>${barChart(lastDays(14).map((d) => ({ label: dayLetter(d), v: studyMin(d), tip: `${fmtDate(d)}: ${fmtMin(studyMin(d))}${S.duty[d] ? ' (duty)' : ''}`, hl: d === t })), { goal: s.studyGoalMin, fmt: fmtMin })}</div>`;
  return h;
}
function planCard(d) {
  const plan = S.plans[d] || [];
  return `<div class="card"><div class="row between"><h2>🗓️ ${d === today() ? "Today's plan" : 'Plan for ' + esc(fmtDate(d))}</h2><button class="btn sm" data-act="addPlan" data-d="${d}">＋ Add</button></div>
  ${plan.length ? `<ul class="list">${plan.map((p) => `<li class="${p.done ? 'done' : ''}"><button class="cbtn" data-act="planDone" data-d="${d}" data-id="${p.id}">${p.done ? '✓' : ''}</button><span class="ct"><b>${esc(p.text)}</b><small>${topicById(p.topic).emoji} ${esc(topicById(p.topic).name)}</small></span><button class="x" data-act="delPlan" data-d="${d}" data-id="${p.id}">✕</button></li>`).join('')}</ul>` : '<p class="muted small">No plan yet.</p>'}
  <button class="btn ghost sm" data-act="fillPlan" data-d="${d}">✨ Fill from my weekly schedule</button></div>`;
}

function studyQuiz() {
  const t = today(), q = S.quizzes[t];
  let h = '<div class="card quizcard">';
  if (!q) {
    const has = sessionsOn(t).length;
    h += `<h2>🧠 Today's 10 MCQs</h2><p class="small">${has ? `Made from today's ${sessionsOn(t).length} session${has > 1 ? 's' : ''}, your pearl, patients and due revisions, with explanations.` : 'No study logged today yet. Log what you read first, or make a revision quiz from due topics and past mistakes.'}</p><button class="btn big" data-act="makeQuiz">✨ Make today's MCQs</button>`;
  } else if (!q.done) {
    const n = q.answers.filter((a) => a != null).length;
    h += `<h2>🧠 Today's 10 MCQs</h2><p>${n}/10 answered</p>${bar(n, 10, '#c9b6f2')}<button class="btn big" data-act="playQuiz" data-d="${t}">${n ? 'Continue' : 'Start'} quiz ▶</button>`;
  } else {
    h += `<h2>🧠 Today's quiz done!</h2><div class="score">${q.score}<small>/10</small></div><p>${q.score >= 8 ? 'Superstar! 🌟' : q.score >= 5 ? 'Good work! Review the misses 💪' : 'Tough set. Your mistakes are saved for review 💕'}</p><button class="btn ghost" data-act="viewQuiz" data-d="${t}">Review answers</button>`;
  }
  h += '</div>';
  const dueM = S.mistakes.filter((m) => !m.mastered && m.due <= t);
  const openM = S.mistakes.filter((m) => !m.mastered);
  h += `<div class="card"><div class="row between"><h2>📕 Mistake notebook</h2><span class="pill">${openM.length} open</span></div><p class="small muted">Questions you got wrong come back after 3 days. Get one right twice and it is mastered.</p>${dueM.length ? `<button class="btn" data-act="reviewMistakes">Review ${dueM.length} due ▶</button>` : '<p class="small">Nothing due today ✨</p>'}${openM.length ? `<button class="btn ghost sm" data-act="listMistakes">See all</button>` : ''}</div>`;
  // topic accuracy
  const acc = {};
  for (const qq of Object.values(S.quizzes)) qq.questions.forEach((x, i) => { if (qq.answers[i] == null) return; const k = matchTopic(x.topic); (acc[k] ||= [0, 0]); acc[k][1]++; if (qq.answers[i] === x.answer_index) acc[k][0]++; });
  const accRows = Object.entries(acc).sort((a, b) => b[1][1] - a[1][1]);
  if (accRows.length) h += `<div class="card"><h2>Scores by topic</h2>${accRows.map(([k, [c, n]]) => `<div class="acc"><span>${topicById(k).emoji} ${esc(topicById(k).name)}</span>${bar(c, n, topicById(k).color)}<b>${Math.round((c / n) * 100)}%</b></div>`).join('')}<p class="small muted">Based on ${sum(accRows, (r) => r[1][1])} answered questions.</p></div>`;
  // history
  const past = Object.entries(S.quizzes).filter(([d, x]) => x.done).sort((a, b) => b[0].localeCompare(a[0]));
  if (past.length) {
    h += `<div class="card"><h2>Quiz history</h2>${lineChart(past.slice(0, 30).reverse().map(([d, x]) => ({ d, v: x.score })), { fmt: (v) => v + '/10', color: '#c46a92' })}<ul class="list">${past.slice(0, 20).map(([d, x]) => `<li data-act="viewQuiz" data-d="${d}"><span class="ct"><b>${esc(fmtDate(d))}</b><small>${[...new Set(x.questions.map((y) => y.topic))].slice(0, 3).map(esc).join(', ')}</small></span><span class="pill">${x.score}/10</span></li>`).join('')}</ul></div>`;
  }
  return h;
}
function matchTopic(name) {
  const n = String(name || '').toLowerCase();
  const hit = TOPICS.find((t) => n.includes(t.id) || n.includes(t.name.toLowerCase()) || t.name.toLowerCase().includes(n));
  if (hit) return hit.id;
  if (/phaco|iol|lens|capsul/.test(n)) return 'cataract';
  if (/lasik|prk|smile|refract|icl/.test(n)) return 'refractive';
  if (/topograph|tomograph|pentacam|biometr|specular|oct/.test(n)) return 'investigations';
  if (/kerat|corne|graft|dmek|dsaek|dalk/.test(n)) return 'cornea';
  return 'other';
}

function studyBooks() {
  let h = `<div class="card"><div class="row between"><h2>My books</h2><button class="btn sm" data-act="customBook">＋ Own book</button></div>`;
  h += S.books.length ? `<ul class="list books">${S.books.map((b) => { const p = bookPages(b.id); return `<li><span class="ct"><b>${esc(b.title)}</b><small>${esc(b.author || '')} · ${p.unique}${b.pages ? ` of ${b.pages}` : ''} pages read · ${p.sessions} sessions</small>${b.pages ? bar(p.unique, b.pages, topicById(b.topic).color) : ''}</span><button class="x" data-act="editBook" data-id="${b.id}">✎</button></li>`; }).join('')}</ul>` : '<p class="muted small">Add books below. Every session with page numbers fills in the progress bar.</p>';
  h += '</div>';
  h += `<div class="card"><h2>📚 Suggested for your fellowship</h2><p class="small muted">⭐ = core reading. Check you have the latest edition.</p>`;
  for (const t of TOPICS.filter((x) => BOOKS.some((b) => b.topic === x.id))) {
    h += `<h3>${t.emoji} ${esc(t.name)}</h3><ul class="list">`;
    for (const b of BOOKS.filter((x) => x.topic === t.id)) {
      const mine = S.books.some((x) => x.ref === b.id);
      h += `<li><span class="ct"><b>${b.core ? '⭐ ' : ''}${esc(b.title)}</b><small>${esc(b.author)} · ${esc(b.why)}</small></span><span class="col">${mine ? '<span class="pill">added</span>' : `<button class="btn sm" data-act="addBook" data-id="${b.id}">＋ Mine</button>`}<button class="btn ghost sm" data-act="bookToPlan" data-id="${b.id}">📅 Plan</button></span></li>`;
    }
    h += '</ul>';
  }
  return h + '</div>';
}

function studyMap() {
  const counts = {}, mins = {};
  for (const s of S.sessions) { mins[s.topic] = (mins[s.topic] || 0) + (+s.minutes || 0); for (const x of s.subs || []) counts[s.topic + '|' + x] = (counts[s.topic + '|' + x] || 0) + 1; }
  let h = `<div class="card"><h2>🗺️ Coverage map</h2><p class="small muted">How often you've covered each subtopic. Tap one to see sessions or plan it.</p><div class="legend"><span class="lv l0"></span>not yet <span class="lv l1"></span>once <span class="lv l2"></span>twice <span class="lv l3"></span>3+ times</div></div>`;
  for (const t of TOPICS) {
    const covered = t.subs.filter((x) => counts[t.id + '|' + x]).length;
    h += `<div class="card"><div class="row between"><h2>${t.emoji} ${esc(t.name)}</h2><span class="pill">${covered}/${t.subs.length} · ${fmtMin(mins[t.id] || 0)}</span></div><div class="map">`;
    h += t.subs.map((x) => { const c = counts[t.id + '|' + x] || 0; const lvl = Math.min(3, c); return `<button class="cell l${lvl}" style="--c:${t.color}" data-act="mapCell" data-t="${t.id}" data-s="${esc(x)}">${esc(x)}${c ? `<small>×${c}</small>` : ''}</button>`; }).join('');
    h += '</div></div>';
  }
  return h;
}

function rhythm() { return S.rhythm || DEFAULT_RHYTHM; }
function studyPlan() {
  const t = today(), s = S.settings;
  let h = '';
  h += s.examDate ? `<div class="card exam"><b>🎯 ${esc(s.examName || 'Exam')}</b>: ${esc(fmtDate(s.examDate, { day: 'numeric', month: 'long', year: 'numeric' }))} · <b>${Math.max(0, daysBetween(t, s.examDate))}</b> days to go</div>` : `<div class="card"><p class="small">🎯 Add an exam date in More → Settings to see a countdown.</p></div>`;
  h += planCard(t);
  h += planCard(addDays(t, 1));
  const R = rhythm();
  h += `<div class="card"><div class="row between"><h2>💡 Recommended weekly schedule</h2>${S.rhythm ? '<button class="btn ghost sm" data-act="resetRhythm">Reset</button>' : ''}</div><p class="small muted">Built for a cornea, phaco and refractive fellowship. Tap a day to change it. "Fill from my weekly schedule" uses this.</p><ul class="list">`;
  for (const wd of [1, 2, 3, 4, 5, 6, 0]) { const r = R[wd]; h += `<li data-act="editRhythm" data-wd="${wd}"><span class="day">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][wd]}</span><span class="ct"><b>${topicById(r.topic).emoji} ${esc(r.text)}</b></span></li>`; }
  h += '</ul></div>';
  h += `<div class="card soft"><h2>🔁 How revision works</h2><p class="small">Whenever you log a <b>1st-time reading</b> or <b>notes</b> session, Iris schedules revisions after <b>1, 3, 7, 21 and 45 days</b> (spaced repetition). They appear under "Revisions due". Logging a <b>Revision</b> session on that topic ticks the next one off automatically.</p>
  <p class="small"><b>Tips that work:</b></p><ul class="tips"><li>Read new material in the morning or after duty, revise just before sleep.</li><li>2nd reading: make one-page notes or flowcharts. 3rd reading: notes only.</li><li>Sunday: clear due revisions and the mistake notebook.</li><li>Before the exam, cycle all topics at 2-week intervals with MCQs.</li><li>On hectic duty days, do 10 MCQs and one page of the Wills Eye Manual. No guilt!</li></ul></div>`;
  const up = S.revisions.filter((r) => !r.done && r.due > t && r.due <= addDays(t, 14)).sort((a, b) => a.due.localeCompare(b.due));
  if (up.length) h += `<div class="card"><h2>Coming up (14 days)</h2><ul class="list">${up.map((r) => `<li><span class="day">${esc(fmtDate(r.due, { day: 'numeric', month: 'short' }))}</span><span class="ct"><b>${esc(r.label)}</b><small>Revision ${r.step + 1}</small></span></li>`).join('')}</ul></div>`;
  return h;
}

// ---------- FOOD ----------
function viewFood() {
  const tabs = [['today', '🍓 Today'], ['history', '📖 History']];
  let h = `<h1 class="page">Food & water 🍓</h1><div class="seg">${tabs.map(([k, l]) => `<button class="${sub.food === k ? 'on' : ''}" data-act="sub" data-k="food" data-v="${k}">${l}</button>`).join('')}</div>`;
  return h + (sub.food === 'today' ? foodToday() : foodHistory());
}
function mealRow(m) {
  const t = mealTotals(m), dom = m.dominant || dominantOf(t);
  return `<li data-act="openMeal" data-id="${m.id}">${m.photo ? `<img class="thumb" data-photo="${m.photo}" alt="">` : '<span class="thumb ph">🍽️</span>'}<span class="ct"><b>${esc(m.name || 'Meal')}</b><small>${esc(m.type || '')} · ${esc(m.time || '')} · P ${Math.round(t.p)} · C ${Math.round(t.c)} · F ${Math.round(t.f)} g</small><span class="tag ${DOM_TAG[dom][1]}">${DOM_TAG[dom][0]} ${dom}</span>${m.score ? `<span class="tag">${'💗'.repeat(Math.round(m.score / 2))} ${m.score}/10</span>` : ''}</span><span class="pill">${Math.round(t.cal)} kcal</span></li>`;
}
function foodToday() {
  const t = today(), T = targets(), tot = dayTotals(t), s = S.settings, w = S.water[t] || 0;
  let h = `<div class="card"><div class="row center gap">${ring(tot.cal, T.cal, `of ${T.cal} kcal`)}<div class="macros">
   <div><span>💪 Protein</span><b>${Math.round(tot.p)}/${T.p} g</b>${bar(tot.p, T.p, '#9fd3c7')}</div>
   <div><span>🍚 Carbs</span><b>${Math.round(tot.c)}/${T.c} g</b>${bar(tot.c, T.c, '#ffd28a')}</div>
   <div><span>🧈 Fat</span><b>${Math.round(tot.f)}/${T.f} g</b>${bar(tot.f, T.f, '#f6a5c0')}</div>
   <div><span>🥗 Fibre</span><b>${Math.round(tot.fib)}/${T.fib} g</b>${bar(tot.fib, T.fib, '#b8e0c8')}</div></div></div>
   ${tot.cal ? `<p class="small center">Today is <b>${dominantOf(tot)}</b> ${DOM_TAG[dominantOf(tot)][0]}</p>` : ''}</div>`;
  h += `<div class="card water"><div class="row between"><h2>💧 Water</h2><span class="pill">${w}/${s.waterGoal} · ${w * s.glassMl} ml</span></div><div class="drops">${[...Array(Math.max(s.waterGoal, w))].map((_, i) => `<button class="drop ${i < w ? 'full' : ''}" data-act="waterSet" data-n="${i + 1}">💧</button>`).join('')}</div><div class="row gap"><button class="btn ghost sm" data-act="water" data-n="-1">− 1</button><button class="btn sm" data-act="water" data-n="1">＋ 1 glass</button></div></div>`;
  h += `<div class="card row between"><span><b>☕ Tea / coffee</b><br><small class="muted">${S.tea[t] || 0} cups today</small></span><span class="row gap"><button class="btn ghost sm" data-act="tea" data-n="-1">−</button><button class="btn sm" data-act="tea" data-n="1">＋</button></span></div>`;
  const nz = nudges(t);
  if (nz.length) h += `<div class="card soft">${nz.map(([e, m]) => `<p class="nudge"><span>${e}</span>${esc(m)}</p>`).join('')}</div>`;
  h += `<div class="addmeal"><button class="btn big" data-act="snapMeal">📸 Snap meal</button><button class="btn ghost" data-act="galleryMeal">🖼️ From photos</button><button class="btn ghost" data-act="manualMeal">✍️ Type it</button>${S.favourites.length ? '<button class="btn ghost" data-act="favMeal">⭐ Favourites</button>' : ''}</div>`;
  const ms = mealsOn(t);
  h += `<div class="card"><h2>Today's meals</h2>${ms.length ? `<ul class="list meals">${ms.map(mealRow).join('')}</ul>` : '<p class="muted small">No meals yet. Snap a photo and Iris will work out the calories and macros.</p>'}</div>`;
  if (T.auto && !(S.settings.heightCm && S.settings.ageYrs && latestWeight())) h += `<p class="small muted center">Targets are a default 1800 kcal. Add height, age and weight (More → Settings, Me → Weight) for personal targets.</p>`;
  return h;
}
function foodHistory() {
  const T = targets();
  const days = Object.keys(idx().meals).sort().reverse();
  let h = `<div class="card"><h2>Calories, last 14 days</h2>${barChart(lastDays(14).map((d) => ({ label: dayLetter(d), v: Math.round(dayTotals(d).cal), hl: d === today() })), { goal: T.cal, fmt: (v) => v + ' kcal', color: '#f6a5c0' })}</div>`;
  h += `<div class="card"><h2>Protein, last 14 days</h2>${barChart(lastDays(14).map((d) => ({ label: dayLetter(d), v: Math.round(dayTotals(d).p), hl: d === today() })), { goal: T.p, fmt: (v) => v + ' g', color: '#9fd3c7' })}</div>`;
  h += `<div class="card"><h2>Water, last 14 days</h2>${barChart(lastDays(14).map((d) => ({ label: dayLetter(d), v: S.water[d] || 0, hl: d === today() })), { goal: S.settings.waterGoal, fmt: (v) => v + ' glasses', color: '#a8d8f0' })}</div>`;
  h += `<p class="small muted center">${S.meals.length} meals logged since ${esc(fmtDate(S.startDate, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>`;
  for (const d of days) {
    const t = dayTotals(d);
    h += `<div class="card"><div class="row between"><h2>${esc(fmtDate(d))}</h2><span class="pill">${Math.round(t.cal)} kcal</span></div><p class="small muted">P ${Math.round(t.p)} g · C ${Math.round(t.c)} g · F ${Math.round(t.f)} g · fibre ${Math.round(t.fib)} g · 💧 ${S.water[d] || 0} · ${DOM_TAG[dominantOf(t)][0]} ${dominantOf(t)}</p><ul class="list meals">${mealsOn(d).map(mealRow).join('')}</ul></div>`;
  }
  return h;
}

// ---------- ME ----------
function viewMe() {
  const t = today(), s = S.settings, sl = S.sleep[t], md = S.mood[t];
  let h = '<h1 class="page">Me 🌙</h1>';
  const hrs = draft?.sleepHrs ?? sl?.hours ?? 7;
  h += `<div class="card"><h2>😴 Last night's sleep</h2><div class="row center gap"><button class="btn round" data-act="sleepAdj" data-n="-0.5">−</button><div class="bignum">${hrs}<small> h</small></div><button class="btn round" data-act="sleepAdj" data-n="0.5">＋</button></div>
   <p class="center small">How did you sleep?</p><div class="row center">${[1, 2, 3, 4, 5].map((q) => `<button class="star ${(draft?.sleepQ ?? sl?.quality ?? 0) >= q ? 'on' : ''}" data-act="sleepQ" data-n="${q}">★</button>`).join('')}</div>
   <button class="btn" data-act="saveSleep">${sl ? 'Update' : 'Save'} sleep</button>${sl ? `<p class="small muted center">Saved: ${sl.hours} h ${sl.hours >= s.sleepGoalHrs ? '✓ goal met' : `(goal ${s.sleepGoalHrs} h)`}</p>` : ''}</div>`;
  h += `<div class="card"><h2>🌈 Mood today</h2><div class="moods">${MOODS.map((e, i) => `<button class="${md?.score === i + 1 ? 'on' : ''}" data-act="mood" data-n="${i + 1}"><span>${e}</span><small>${i + 1}</small></button>`).join('')}</div><input id="moodNote" placeholder="A word about today (optional)" value="${esc(md?.note || '')}"><button class="btn ghost sm" data-act="moodNote">Save note</button></div>`;
  h += `<div class="card"><h2>Sleep, last 14 days</h2>${barChart(lastDays(14).map((d) => ({ label: dayLetter(d), v: S.sleep[d]?.hours || 0, hl: d === t })), { goal: s.sleepGoalHrs, fmt: (v) => v + ' h', color: '#c9b6f2' })}</div>`;
  const mp = Object.keys(S.mood).sort().filter((d) => d >= addDays(t, -29)).map((d) => ({ d, v: S.mood[d].score }));
  h += `<div class="card"><h2>Mood, last 30 days</h2>${lineChart(mp, { fmt: (v) => `${v}/10`, color: '#f29bbb' })}</div>`;
  // weight
  const ws = sortedWeights(), lw = latestWeight();
  h += `<div class="card"><h2>⚖️ Weight</h2><div class="row gap"><input id="wkg" type="number" inputmode="decimal" step="0.1" placeholder="kg" value="${S.weights.find((w) => w.date === t)?.kg || ''}"><button class="btn" data-act="saveWeight">Save today</button></div>`;
  if (ws.length) {
    const first = ws[0].kg, change = r1(lw - first);
    h += `<p class="small">Now <b>${lw} kg</b> · ${change === 0 ? 'no change' : (change > 0 ? '+' : '') + change + ' kg'} since ${esc(fmtDate(ws[0].date, { day: 'numeric', month: 'short' }))}${s.targetWeight ? ` · target ${s.targetWeight} kg (${r1(lw - s.targetWeight)} kg to go)` : ''}${s.heightCm ? ` · BMI ${r1(lw / (s.heightCm / 100) ** 2)}` : ''}</p>`;
    h += lineChart(ws.map((w) => ({ d: w.date, v: +w.kg })), { fmt: (v) => v + ' kg', goal: +s.targetWeight || null });
    h += `<details><summary class="small">All entries</summary><ul class="list">${[...ws].reverse().map((w) => `<li><span class="ct"><b>${w.kg} kg</b><small>${esc(fmtDate(w.date))}</small></span><button class="x" data-act="delWeight" data-d="${w.date}">✕</button></li>`).join('')}</ul></details>`;
  }
  h += '</div>';
  if (s.periodTracker) {
    const ps = [...S.periods].sort();
    const gaps = ps.slice(1).map((d, i) => daysBetween(ps[i], d)).filter((g) => g > 15 && g < 60);
    const avg = gaps.length ? Math.round(sum(gaps) / gaps.length) : +s.cycleLength || 28;
    const last = ps[ps.length - 1];
    h += `<div class="card"><h2>🌸 Cycle</h2>${last ? `<p>Day <b>${daysBetween(last, t) + 1}</b> of your cycle · next period around <b>${esc(fmtDate(addDays(last, avg)))}</b> (avg ${avg} days)</p>` : '<p class="small muted">Log the first day of your period to see predictions.</p>'}<div class="row gap"><input id="pdate" type="date" value="${t}"><button class="btn" data-act="periodStart">Period started</button></div>${ps.length ? `<details><summary class="small">History</summary><ul class="list">${[...ps].reverse().map((d) => `<li><span class="ct"><b>${esc(fmtDate(d))}</b></span><button class="x" data-act="delPeriod" data-d="${d}">✕</button></li>`).join('')}</ul></details>` : ''}</div>`;
  }
  return h;
}

// ---------- MORE ----------
function monthCal(kind) {
  const t = today(), x = streak(kind), d0 = parseKey(t); d0.setDate(1);
  const first = st.dkey(d0), lead = (d0.getDay() + 6) % 7;
  const n = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
  const sym = { done: '✓', duty: '🏥', freeze: '🧊', miss: '·', pending: '' };
  let h = `<div class="cal">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l) => `<b>${l}</b>`).join('')}${'<span></span>'.repeat(lead)}`;
  for (let i = 0; i < n; i++) { const d = addDays(first, i); const s2 = x.days[d]; h += `<span class="${s2 || 'future'} ${d === t ? 'today' : ''}">${s2 ? sym[s2] || '' : ''}<small>${i + 1}</small></span>`; }
  return h + '</div>';
}
function viewMore() {
  const s = S.settings;
  let h = '<h1 class="page">Streaks & more ✨</h1>';
  h += '<div class="card"><h2>🔥 Streaks</h2><div class="sgrid">';
  for (const k of KINDS) { const x = streak(k.id); h += `<div class="sbox"><span>${k.emoji}</span><b>${x.cur}</b><small>${k.name}</small><small class="muted">best ${x.best} · 🧊 ${x.freezesLeft}</small></div>`; }
  h += `</div><p class="small muted">🧊 ${s.freezesPerWeek} streak freeze per week covers one missed day automatically. 🏥 Duty days protect study and MCQs${s.dutyProtectsSleep ? ' and sleep' : ''}. Study needs ${fmtMin(s.studyGoalMin)}${s.mcqRequired ? ' + the 10 MCQs' : ''}.</p>`;
  h += `<h3>📚 Study this month</h3>${monthCal('study')}</div>`;
  h += `<div class="card"><h2>💌 Weekly report card</h2><div class="row gap wrap"><button class="btn sm" data-act="report" data-ws="${weekStart(today())}">This week</button><button class="btn ghost sm" data-act="report" data-ws="${addDays(weekStart(today()), -7)}">Last week</button></div></div>`;
  const e = earnedBadges();
  h += `<div class="card"><div class="row between"><h2>🏅 Badges</h2><span class="pill">${e.size}/${BADGES.length}</span></div><div class="badges">${BADGES.map((b) => `<button class="badge ${e.has(b.id) ? 'got' : ''}" data-act="tip" data-tip="${esc(b.name + ': ' + b.desc)}"><span>${b.emoji}</span><small>${esc(b.name)}</small></button>`).join('')}</div></div>`;
  h += `<div class="card"><h2>💾 Backup</h2><p class="small">${S.lastBackup ? `Last backup: ${esc(fmtDate(S.lastBackup.slice(0, 10)))}` : 'No backup yet.'} Everything lives only on this phone, so back up every week. Choose <b>Save to Files → iCloud Drive</b>.</p><label class="row gap small"><input type="checkbox" id="bkPhotos" checked> Include photos (bigger file)</label><div class="row gap"><button class="btn" data-act="backupNow">Back up now</button><button class="btn ghost" data-act="restore">Restore…</button></div></div>`;
  h += usageCard();
  h += settingsCard();
  h += `<p class="small muted center">Iris & Bloom 🌸 made with love for Vandana</p>`;
  return h;
}
function field(label, key, type = 'number', extra = '') {
  const v = S.settings[key];
  if (type === 'checkbox') return `<label class="set"><span>${label}</span><input type="checkbox" data-set="${key}" ${v ? 'checked' : ''}></label>`;
  return `<label class="set"><span>${label}</span><input type="${type}" data-set="${key}" value="${esc(v)}" ${type === 'number' ? 'inputmode="decimal"' : ''} ${extra}></label>`;
}
function settingsCard() {
  const s = S.settings, T = targets();
  return `<div class="card"><h2>⚙️ Settings</h2>
  ${field('Name', 'name', 'text')}
  <h3>Goals</h3>
  ${field('Study minutes a day', 'studyGoalMin')}
  ${field('MCQs needed for study streak', 'mcqRequired', 'checkbox')}
  ${field('Sleep hours a night', 'sleepGoalHrs')}
  ${field('Water glasses a day', 'waterGoal')}
  ${field('ml per glass', 'glassMl')}
  ${field('Meals to log a day', 'mealsGoal')}
  <h3>Streak protection</h3>
  ${field('Duty skip days per week', 'dutySkipsPerWeek')}
  ${field('Duty days also protect sleep', 'dutyProtectsSleep', 'checkbox')}
  ${field('Streak freezes per week', 'freezesPerWeek')}
  <h3>Body & food targets</h3>
  ${field('Height (cm)', 'heightCm')}
  ${field('Age', 'ageYrs')}
  <label class="set"><span>Goal</span><select data-set="goal">${[['lose', 'Lose weight'], ['maintain', 'Maintain'], ['gain', 'Gain weight']].map(([k, l]) => `<option value="${k}" ${s.goal === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label class="set"><span>Activity</span><select data-set="activity">${[[1.2, 'Mostly sitting'], [1.4, 'On my feet at work'], [1.55, 'Active + exercise']].map(([k, l]) => `<option value="${k}" ${+s.activity === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  ${field('Target weight (kg)', 'targetWeight')}
  ${field('Calories (blank = auto)', 'calorieTarget', 'number', `placeholder="${T.cal}"`)}
  ${field('Protein g (blank = auto)', 'proteinTarget', 'number', `placeholder="${T.p}"`)}
  <h3>Exam</h3>
  ${field('Exam name', 'examName', 'text', 'placeholder="e.g. FRCS / fellowship exit exam"')}
  ${field('Exam date', 'examDate', 'date')}
  <h3>Extras</h3>
  ${field('Period tracker', 'periodTracker', 'checkbox')}
  ${s.periodTracker ? field('Usual cycle length (days)', 'cycleLength') : ''}
  <h3>✨ Claude AI (food photos & MCQs)</h3>
  <label class="set"><span>API key</span><input type="password" data-set="apiKey" value="${esc(s.apiKey)}" placeholder="sk-ant-…" autocomplete="off"></label>
  <label class="set"><span>Model</span><select data-set="model">${[['claude-sonnet-5-5', 'Sonnet 5.5 (recommended)'], ['claude-opus-5-5', 'Opus 5.5 (best, 2× cost)'], ['claude-haiku-5-5', 'Haiku 5.5 (cheapest)']].map(([k, l]) => `<option value="${k}" ${s.model === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <button class="btn ghost sm" data-act="testKey">Test the key</button>
  <p class="small muted">The key stays on this phone and is not included in backups.</p></div>`;
}

// ======================================================================
// Sheets: study session
// ======================================================================
function sessionSheet(sess) {
  draft = { kind: 'session', s: { ...sess, subs: [...(sess.subs || [])] }, photos: { ...(sess.photos || {}) }, newPhotos: {} };
  renderSessionSheet();
}
function renderSessionSheet() {
  const s = draft.s, t = topicById(s.topic);
  const ph = (k, label) => { const np = draft.newPhotos[k], id = draft.photos[k]; return `<div class="pg"><small>${label}</small>${np ? `<img src="${np}">` : id ? `<img data-photo="${id}">` : `<button class="pgbtn" data-act="pagePhoto" data-k="${k}">📷</button>`}${np || id ? `<button class="x" data-act="pagePhoto" data-k="${k}">↻</button>` : ''}</div>`; };
  openSheet(`<h2>${s.id ? 'Edit' : 'New'} study session</h2>
   <label class="lab">Date</label><input type="date" id="sDate" value="${s.date}">
   <label class="lab">Topic</label><div class="chips">${TOPICS.map((x) => chip('sTopic', `${x.emoji} ${esc(x.name)}`, s.topic === x.id, `data-id="${x.id}"`)).join('')}</div>
   <label class="lab">Subtopics</label><div class="chips small-chips">${t.subs.map((x) => chip('sSub', esc(x), s.subs.includes(x), `data-v="${esc(x)}"`)).join('')}${s.subs.filter((x) => !t.subs.includes(x)).map((x) => chip('sSub', esc(x), true, `data-v="${esc(x)}"`)).join('')}<button class="chip add" data-act="sSubAdd">＋ other</button></div>
   <label class="lab">Type</label><div class="chips">${FLAGS.map((f) => chip('sFlag', `${f.emoji} ${f.name}`, s.flag === f.id, `data-id="${f.id}"`)).join('')}</div>
   <label class="lab">Which reading?</label><div class="chips">${READS.map((r) => chip('sRead', r.name, +s.readNo === r.id, `data-id="${r.id}"`)).join('')}</div>
   <label class="lab">Book</label><select id="sBook"><option value="">— none / other —</option>${S.books.map((b) => `<option value="${b.id}" ${s.bookId === b.id ? 'selected' : ''}>${esc(b.title)}</option>`).join('')}</select>
   <label class="lab">Pages</label><div class="row gap"><input id="sStart" type="number" inputmode="numeric" placeholder="first page" value="${esc(s.startPage || '')}"><span>→</span><input id="sEnd" type="number" inputmode="numeric" placeholder="last page" value="${esc(s.endPage || '')}"></div>
   <div class="pages">${ph('first', 'First page photo')}${ph('last', 'Last page photo')}</div>
   ${Object.keys(draft.newPhotos).length ? '<button class="btn ghost sm" data-act="readPages">✨ Read page numbers & key points</button>' : ''}
   ${s.pageFacts?.length ? `<details open><summary class="small">Key points from your pages</summary><ul class="tips">${s.pageFacts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></details>` : ''}
   <label class="lab">Minutes</label><input id="sMin" type="number" inputmode="numeric" value="${esc(s.minutes || '')}">
   <label class="lab">Notes</label><textarea id="sNotes" rows="3" placeholder="What did you read? Anything to remember?">${esc(s.notes || '')}</textarea>
   <div class="row gap"><button class="btn big" data-act="saveSession">Save session</button>${s.id ? '<button class="btn ghost danger" data-act="delSession">Delete</button>' : ''}</div>`);
}
function syncSessionDraft() {
  const s = draft.s;
  s.date = $('#sDate').value || today(); s.bookId = $('#sBook').value; s.startPage = $('#sStart').value; s.endPage = $('#sEnd').value;
  s.minutes = $('#sMin').value; s.notes = $('#sNotes').value;
}

// ======================================================================
// Sheets: meals
// ======================================================================
async function startMeal(capture) {
  const f = await pickImage(capture);
  if (!f) return;
  const big = await resize(f, 1024, 0.8), thumb = await resize(f, 480, 0.75);
  draft = { kind: 'meal', m: { id: null, date: today(), time: nowTime(), type: mealTypeNow(), name: '', items: [], note: '' }, big, thumb };
  renderMealSheet();
}
function renderMealSheet() {
  const m = draft.m, t = mealTotals(m), dom = dominantOf(t);
  const img = draft.thumb ? `<img class="mealimg" src="${draft.thumb}">` : m.photo ? `<img class="mealimg" data-photo="${m.photo}">` : '';
  let h = `${img}<h2>${m.id ? 'Edit meal' : 'New meal'}</h2>
   <div class="row gap"><input id="mName" placeholder="Meal name" value="${esc(m.name)}"><input id="mTime" type="time" value="${esc(m.time)}" style="max-width:110px"></div>
   <div class="chips">${['breakfast', 'lunch', 'snack', 'dinner'].map((x) => chip('mType', x, m.type === x, `data-v="${x}"`)).join('')}</div>`;
  if (draft.big && !m.ai) h += `<input id="mNote" placeholder="Optional hint, e.g. 2 rotis, half katori dal" value="${esc(m.note || '')}"><button class="btn big" data-act="analyseMeal">✨ Analyse with Iris</button><p class="small muted center">or add items yourself below</p>`;
  if (m.ai) {
    h += `<div class="aibox"><div class="row between"><span class="tag ${DOM_TAG[dom][1]}">${DOM_TAG[dom][0]} ${dom}</span><span class="score-s">${m.score}/10 ${'💗'.repeat(Math.round(m.score / 2))}</span></div>
      ${m.ai.good_points?.length ? `<p class="small">✅ ${m.ai.good_points.map(esc).join(' · ')}</p>` : ''}${m.ai.concerns?.length ? `<p class="small">⚠️ ${m.ai.concerns.map(esc).join(' · ')}</p>` : ''}<p class="small"><b>${esc(m.ai.tip)}</b></p>${m.ai.confidence === 'low' ? '<p class="small muted">Iris is not very sure about this photo. Please check the portions.</p>' : ''}</div>`;
  }
  h += `<h3>Items <small class="muted">(tap a size to rescale)</small></h3><div class="items">`;
  m.items.forEach((it, i) => {
    h += `<div class="item"><div class="row gap"><input data-it="${i}" data-f="name" value="${esc(it.name)}" placeholder="Food"><button class="x" data-act="delItem" data-i="${i}">✕</button></div>
      <div class="row gap small"><span class="muted">${esc(it.portion || '')}</span>${[0.5, 1, 1.5, 2].map((k) => `<button class="mini" data-act="scaleItem" data-i="${i}" data-k="${k}">${k === 1 ? '1×' : k + '×'}</button>`).join('')}</div>
      <div class="nums">${[['grams', 'g'], ['calories', 'kcal'], ['protein_g', 'P'], ['carbs_g', 'C'], ['fat_g', 'F'], ['fiber_g', 'fib']].map(([f, l]) => `<label><small>${l}</small><input type="number" inputmode="decimal" data-it="${i}" data-f="${f}" value="${Math.round((+it[f] || 0) * 10) / 10}"></label>`).join('')}</div></div>`;
  });
  h += `</div><button class="btn ghost sm" data-act="addItem">＋ Add item</button>
   <div class="totals"><b>${Math.round(t.cal)} kcal</b> · P ${Math.round(t.p)} g · C ${Math.round(t.c)} g · F ${Math.round(t.f)} g · fibre ${Math.round(t.fib)} g</div>
   <div class="row gap wrap"><button class="btn big" data-act="saveMeal">Save meal</button>${m.items.length ? '<button class="btn ghost sm" data-act="favSave">⭐ Save as favourite</button>' : ''}${m.id ? '<button class="btn ghost danger sm" data-act="delMeal">Delete</button>' : ''}</div>`;
  openSheet(h);
}
function syncMealDraft() {
  const m = draft.m;
  if ($('#mName')) m.name = $('#mName').value;
  if ($('#mTime')) m.time = $('#mTime').value;
  if ($('#mNote')) m.note = $('#mNote').value;
  document.querySelectorAll('[data-it]').forEach((el) => { const it = m.items[+el.dataset.it]; if (!it) return; it[el.dataset.f] = el.dataset.f === 'name' ? el.value : +el.value || 0; });
}

// ======================================================================
// Sheets: quiz player
// ======================================================================
function playQuiz(mode, date) {
  if (mode === 'review') {
    const ids = S.mistakes.filter((m) => !m.mastered && m.due <= today()).map((m) => m.id);
    draft = { kind: 'quiz', mode, ids, i: 0, answers: [] };
  } else {
    const q = S.quizzes[date];
    const first = mode === 'view' ? 0 : Math.max(0, q.answers.findIndex((a) => a == null));
    draft = { kind: 'quiz', mode, date, i: first === -1 ? 0 : first };
  }
  renderQuiz();
}
function currentQ() {
  if (draft.mode === 'review') { const m = S.mistakes.find((x) => x.id === draft.ids[draft.i]); return [m.q, draft.answers[draft.i], draft.ids.length]; }
  const q = S.quizzes[draft.date];
  return [q.questions[draft.i], q.answers[draft.i], q.questions.length];
}
function renderQuiz() {
  const [q, ans, n] = currentQ();
  const answered = ans != null;
  let h = `<div class="qhead"><span class="pill">${draft.mode === 'review' ? '📕 Review' : '🧠'} ${draft.i + 1}/${n}</span><span class="tag">${topicById(matchTopic(q.topic)).emoji} ${esc(q.topic)}${q.subtopic ? ' · ' + esc(q.subtopic) : ''}</span></div>${bar(draft.i + (answered ? 1 : 0), n, '#c9b6f2')}
   <p class="stem">${esc(q.stem)}</p><div class="opts">`;
  q.options.forEach((o, i) => {
    let cls = '';
    if (answered) cls = i === q.answer_index ? 'right' : i === ans ? 'wrong' : 'dim';
    h += `<button class="opt ${cls}" data-act="answer" data-i="${i}" ${answered ? 'disabled' : ''}><b>${'ABCD'[i]}</b>${esc(o)}</button>`;
  });
  h += '</div>';
  if (answered) {
    h += `<div class="explain"><p class="verdict">${ans === q.answer_index ? '✅ Correct! Well done 💕' : `❌ Not quite. The answer is <b>${'ABCD'[q.answer_index]}</b>.`}</p><p>${esc(q.explanation)}</p><ul class="why">${q.why_others_wrong.map((w, i) => (i === q.answer_index ? '' : `<li><b>${'ABCD'[i]}:</b> ${esc(w)}</li>`)).join('')}</ul><p class="tipline">💡 ${esc(q.memory_tip)}</p></div>`;
    h += `<div class="row gap">${draft.i > 0 && draft.mode === 'view' ? '<button class="btn ghost" data-act="qPrev">← Back</button>' : ''}<button class="btn big" data-act="qNext">${draft.i + 1 < n ? 'Next →' : 'Finish 🎉'}</button></div>`;
  }
  openSheet(h, 'tall');
}

// ======================================================================
// Actions
// ======================================================================
const ACT = {
  go(el) { tab = el.dataset.tab; if (el.dataset.sub) sub.study = el.dataset.sub; else if (tab === 'study' && el.closest('.check')) sub.study = 'today'; scrollTo(0, 0); render(); },
  sub(el) { sub[el.dataset.k] = el.dataset.v; render(); },
  tip(el) { toast(el.dataset.tip); },
  closeSheet() { closeSheet(); },

  toggleDuty(el) {
    const t = today();
    if (!S.duty[t] && dutyCountWeek(t) >= S.settings.dutySkipsPerWeek) { el.checked = false; toast(`You've used all ${S.settings.dutySkipsPerWeek} duty skips this week. Change it in Settings.`); return; }
    if (S.duty[t]) delete S.duty[t]; else { S.duty[t] = true; toast('🏥 Duty day saved. Rest well, your streak is safe 💕'); }
    commit();
  },

  // timer
  startTimer() {
    if (!S.timer) S.timer = { startedAt: Date.now(), accMs: 0, running: true, topic: rhythm()[new Date().getDay()]?.topic || 'cornea' };
    tab = 'study'; sub.study = 'today'; commit();
  },
  pauseTimer() { const t = S.timer; t.accMs += Date.now() - t.startedAt; t.running = false; commit(); },
  resumeTimer() { const t = S.timer; t.startedAt = Date.now(); t.running = true; commit(); },
  cancelTimer() { if (confirm('Throw away this timer?')) { S.timer = null; commit(); } },
  timerTopic(el) { S.timer.topic = el.dataset.id; commit(); },
  stopTimer() {
    const mins = Math.max(1, Math.round(timerElapsed() / 60000)), topic = S.timer.topic;
    S.timer = null; save(); render();
    sessionSheet({ date: today(), topic, subs: [], flag: 'reading', readNo: 1, minutes: mins });
  },

  // sessions
  newSession() { sessionSheet({ date: today(), topic: rhythm()[new Date().getDay()]?.topic || 'cornea', subs: [], flag: 'reading', readNo: 1, minutes: '' }); },
  editSession(el) { sessionSheet(S.sessions.find((s) => s.id === el.dataset.id)); },
  sTopic(el) { syncSessionDraft(); draft.s.topic = el.dataset.id; draft.s.subs = []; renderSessionSheet(); },
  sSub(el) { syncSessionDraft(); const v = el.dataset.v, a = draft.s.subs; draft.s.subs = a.includes(v) ? a.filter((x) => x !== v) : [...a, v]; renderSessionSheet(); },
  sSubAdd() { syncSessionDraft(); const v = prompt('Subtopic name'); if (v?.trim()) draft.s.subs.push(v.trim()); renderSessionSheet(); },
  sFlag(el) { syncSessionDraft(); draft.s.flag = el.dataset.id; if (el.dataset.id === 'revision' && +draft.s.readNo === 1) draft.s.readNo = 2; renderSessionSheet(); },
  sRead(el) { syncSessionDraft(); draft.s.readNo = +el.dataset.id; renderSessionSheet(); },
  async pagePhoto(el) {
    syncSessionDraft();
    const f = await pickImage(true);
    if (!f) return;
    draft.newPhotos[el.dataset.k] = await resize(f, 1400, 0.8);
    renderSessionSheet();
  },
  async readPages() {
    syncSessionDraft();
    const keep = draft;
    try {
      toast('✨ Reading your pages…');
      const facts = [];
      for (const k of ['first', 'last']) {
        if (!keep.newPhotos[k]) continue;
        const r = await readPage(S.settings, keep.newPhotos[k]);
        if (r.page_number && /^\d+$/.test(r.page_number)) keep.s[k === 'first' ? 'startPage' : 'endPage'] = r.page_number;
        facts.push(...r.headings.map((x) => '§ ' + x), ...r.key_points);
      }
      keep.s.pageFacts = facts.slice(0, 14);
      draft = keep; renderSessionSheet(); toast('Pages read ✓');
    } catch (e) { toast(e.message); }
  },
  async saveSession() {
    syncSessionDraft();
    const s = draft.s;
    if (!(+s.minutes > 0)) { toast('Add the minutes you studied'); return; }
    if (s.startPage && s.endPage && +s.endPage < +s.startPage) { toast('Last page is before the first page'); return; }
    for (const k in draft.newPhotos) {
      const id = uid();
      await st.photoSet(id, await resize(draft.newPhotos[k], 900, 0.75));
      if (draft.photos[k]) await st.photoDel(draft.photos[k]);
      draft.photos[k] = id;
    }
    s.photos = draft.photos;
    s.minutes = +s.minutes;
    const isNew = !s.id;
    if (isNew) { s.id = uid(); S.sessions.push(s); } else { S.sessions[S.sessions.findIndex((x) => x.id === s.id)] = s; }
    if (isNew) {
      const t = topicById(s.topic);
      if ((s.flag === 'reading' || s.flag === 'notes') && +s.readNo === 1) {
        const label = `${t.emoji} ${t.name}${s.subs.length ? ': ' + s.subs.join(', ') : ''}${s.bookId ? ` (${bookName(s.bookId)}${pagesOf(s) ? ` p.${s.startPage}–${s.endPage}` : ''})` : ''}`;
        S.revisions.push({ id: uid(), topic: s.topic, subs: s.subs, label, created: s.date, step: 0, due: addDays(s.date, REVISION_GAPS[0]), done: false, history: [] });
      }
      if (s.flag === 'revision') {
        const cand = S.revisions.filter((r) => !r.done && r.topic === s.topic && r.due <= addDays(today(), 2)).sort((a, b) => {
          const ov = (r) => (r.subs || []).some((x) => s.subs.includes(x)) ? 0 : 1;
          return ov(a) - ov(b) || a.due.localeCompare(b.due);
        })[0];
        if (cand) { completeRevision(cand); toast('🔁 Revision ticked off: ' + cand.label); }
      }
      // tick matching plan item
      const plan = S.plans[s.date] || [];
      const p = plan.find((x) => !x.done && x.topic === s.topic);
      if (p) p.done = true;
    }
    closeSheet(); commit();
    if (isNew) toast(`Saved ${fmtMin(s.minutes)} of ${topicById(s.topic).name} 📚`);
  },
  async delSession() {
    if (!confirm('Delete this session?')) return;
    const s = draft.s;
    for (const k in s.photos || {}) await st.photoDel(s.photos[k]);
    S.sessions = S.sessions.filter((x) => x.id !== s.id);
    closeSheet(); commit();
  },
  savePearl() { const v = $('#pearl').value.trim(); if (v) S.pearls[today()] = v; else delete S.pearls[today()]; commit(); toast(v ? '🦪 Pearl saved' : 'Pearl cleared'); },

  // patients
  addPatient() {
    draft = { kind: 'patient', stat: true, topic: 'cornea' };
    const r = () => openSheet(`<h2>🩺 Patient to read about</h2><p class="small muted">No names needed: just the condition and what to read.</p><input id="pText" placeholder="e.g. Fungal keratitis not responding to natamycin" value="${esc(draft.text || '')}"><label class="lab">Topic</label><div class="chips">${TOPICS.map((x) => chip('pTopic', `${x.emoji} ${esc(x.name)}`, draft.topic === x.id, `data-id="${x.id}"`)).join('')}</div><label class="set"><span>🚨 Read stat (tonight)</span><input type="checkbox" id="pStat" ${draft.stat ? 'checked' : ''}></label><button class="btn big" data-act="savePatient">Save</button>`);
    draft.render = r; r();
  },
  pTopic(el) { draft.text = $('#pText').value; draft.stat = $('#pStat').checked; draft.topic = el.dataset.id; draft.render(); },
  savePatient() {
    const text = $('#pText').value.trim();
    if (!text) { toast('Write the condition first'); return; }
    S.patients.push({ id: uid(), date: today(), text, topic: draft.topic, stat: $('#pStat').checked, done: false });
    closeSheet(); commit(); toast('🩺 Added. Read up tonight!');
  },
  patientDone(el) { const p = S.patients.find((x) => x.id === el.dataset.id); p.done = !p.done; p.doneDate = p.done ? today() : null; commit(); if (p.done) toast('Case closed ✓ Great job!'); },
  delPatient(el) { if (confirm('Remove this patient?')) { S.patients = S.patients.filter((x) => x.id !== el.dataset.id); commit(); } },

  // plan
  addPlan(el) {
    draft = { kind: 'plan', d: el.dataset.d, topic: 'cornea', text: '' };
    draft.render = () => openSheet(`<h2>Add to plan · ${esc(fmtDate(draft.d))}</h2><input id="plText" placeholder="e.g. Krachmer ch. 12, DMEK" value="${esc(draft.text)}"><label class="lab">Topic</label><div class="chips">${TOPICS.map((x) => chip('plTopic', `${x.emoji} ${esc(x.name)}`, draft.topic === x.id, `data-id="${x.id}"`)).join('')}</div><button class="btn big" data-act="savePlan">Add</button>`);
    draft.render();
  },
  plTopic(el) { draft.text = $('#plText').value; draft.topic = el.dataset.id; draft.render(); },
  savePlan() {
    const text = $('#plText').value.trim();
    if (!text) { toast('Write what to read'); return; }
    (S.plans[draft.d] ||= []).push({ id: uid(), text, topic: draft.topic, done: false });
    closeSheet(); commit();
  },
  planDone(el) { const p = S.plans[el.dataset.d].find((x) => x.id === el.dataset.id); p.done = !p.done; commit(); },
  delPlan(el) { S.plans[el.dataset.d] = S.plans[el.dataset.d].filter((x) => x.id !== el.dataset.id); commit(); },
  fillPlan(el) {
    const d = el.dataset.d, r = rhythm()[parseKey(d).getDay()], list = (S.plans[d] ||= []);
    let added = 0;
    if (r && !list.some((x) => x.text === r.text)) { list.push({ id: uid(), text: r.text, topic: r.topic, done: false }); added++; }
    for (const rv of revisionsDue(d).slice(0, 3)) { const text = '🔁 Revise ' + rv.label; if (!list.some((x) => x.text === text)) { list.push({ id: uid(), text, topic: rv.topic, done: false }); added++; } }
    if (parseKey(d).getDay() === 0 && S.mistakes.some((m) => !m.mastered) && !list.some((x) => x.text.startsWith('📕'))) { list.push({ id: uid(), text: '📕 Go through the mistake notebook', topic: 'other', done: false }); added++; }
    commit(); toast(added ? `Added ${added} item${added > 1 ? 's' : ''} ✨` : 'Plan already has these');
  },
  editRhythm(el) {
    const wd = +el.dataset.wd, R = rhythm()[wd];
    draft = { kind: 'rhythm', wd, topic: R.topic, text: R.text };
    draft.render = () => openSheet(`<h2>${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][wd]}</h2><label class="lab">Topic</label><div class="chips">${TOPICS.map((x) => chip('rTopic', `${x.emoji} ${esc(x.name)}`, draft.topic === x.id, `data-id="${x.id}"`)).join('')}</div><label class="lab">What to do</label><input id="rText" value="${esc(draft.text)}"><button class="btn big" data-act="saveRhythm">Save</button>`);
    draft.render();
  },
  rTopic(el) { draft.text = $('#rText').value; draft.topic = el.dataset.id; draft.render(); },
  saveRhythm() { S.rhythm = JSON.parse(JSON.stringify(rhythm())); S.rhythm[draft.wd] = { topic: draft.topic, text: $('#rText').value.trim() || topicById(draft.topic).name }; closeSheet(); commit(); },
  resetRhythm() { if (confirm('Go back to the recommended schedule?')) { S.rhythm = null; commit(); } },
  revDone(el) { const r = S.revisions.find((x) => x.id === el.dataset.id); completeRevision(r); commit(); toast(r.done ? '🎓 Fully revised. All 5 rounds done!' : `Next revision on ${fmtDate(r.due)}`); },
  revSnooze(el) { const r = S.revisions.find((x) => x.id === el.dataset.id); r.due = addDays(today(), 1); commit(); },

  // books
  addBook(el) {
    const b = BOOKS.find((x) => x.id === el.dataset.id);
    const pages = prompt(`Total pages in your edition of "${b.title}"? (optional)`, '');
    if (pages === null) return;
    S.books.push({ id: uid(), ref: b.id, title: b.title, author: b.author, topic: b.topic, pages: +pages || 0 });
    commit(); toast('📚 Added to your books');
  },
  customBook() {
    const title = prompt('Book title');
    if (!title?.trim()) return;
    const pages = prompt('Total pages (optional)', '');
    S.books.push({ id: uid(), title: title.trim(), author: '', topic: 'other', pages: +pages || 0 });
    commit();
  },
  editBook(el) {
    const b = S.books.find((x) => x.id === el.dataset.id);
    const v = prompt(`Total pages for "${b.title}"\n(type "delete" to remove the book)`, b.pages || '');
    if (v === null) return;
    if (v.trim().toLowerCase() === 'delete') { S.books = S.books.filter((x) => x !== b); } else b.pages = +v || 0;
    commit();
  },
  bookToPlan(el) {
    const b = BOOKS.find((x) => x.id === el.dataset.id);
    draft = { kind: 'bookplan', b };
    openSheet(`<h2>📅 Plan "${esc(b.title)}"</h2><input id="bpText" value="Read ${esc(b.title)}: "><label class="lab">Day</label><input type="date" id="bpDate" value="${today()}"><button class="btn big" data-act="saveBookPlan">Add to plan</button>`);
  },
  saveBookPlan() {
    const d = $('#bpDate').value || today();
    (S.plans[d] ||= []).push({ id: uid(), text: $('#bpText').value.trim(), topic: draft.b.topic, done: false });
    if (!S.books.some((x) => x.ref === draft.b.id)) S.books.push({ id: uid(), ref: draft.b.id, title: draft.b.title, author: draft.b.author, topic: draft.b.topic, pages: 0 });
    closeSheet(); commit(); toast(`Planned for ${fmtDate(d)} 📅`);
  },
  mapCell(el) {
    const t = el.dataset.t, x = el.dataset.s;
    const ses = S.sessions.filter((s) => s.topic === t && (s.subs || []).includes(x)).sort((a, b) => b.date.localeCompare(a.date));
    draft = { kind: 'cell', t, x };
    openSheet(`<h2>${topicById(t).emoji} ${esc(x)}</h2>${ses.length ? `<ul class="list">${ses.map((s) => `<li><span class="ct"><b>${esc(fmtDate(s.date))}</b><small>${FLAGS.find((f) => f.id === s.flag)?.name || ''} · ${fmtMin(s.minutes)}${pagesOf(s) ? ` · p.${s.startPage}–${s.endPage}` : ''}${s.bookId ? ' · ' + esc(bookName(s.bookId)) : ''}</small></span></li>`).join('')}</ul>` : '<p class="muted">Not covered yet.</p>'}<button class="btn big" data-act="cellPlan">📅 Add to today's plan</button>`);
  },
  cellPlan() { (S.plans[today()] ||= []).push({ id: uid(), text: `${topicById(draft.t).name}: ${draft.x}`, topic: draft.t, done: false }); closeSheet(); commit(); toast("Added to today's plan 📅"); },

  // quiz
  async makeQuiz() {
    const t = today();
    const ctx = {
      date: t,
      duty_day: !!S.duty[t],
      todays_study: sessionsOn(t).map((s) => ({ topic: topicById(s.topic).name, subtopics: s.subs, type: s.flag, reading_number: s.readNo, book: bookName(s.bookId) || undefined, pages: pagesOf(s) ? `${s.startPage}-${s.endPage}` : undefined, minutes: s.minutes, notes: s.notes || undefined, facts_from_page_photos: s.pageFacts })),
      pearl_of_the_day: S.pearls[t],
      patients_read_about: S.patients.filter((p) => p.date === t || p.doneDate === t).map((p) => p.text),
      todays_plan: (S.plans[t] || []).map((p) => p.text),
      weekly_schedule_topic: rhythm()[parseKey(t).getDay()]?.text,
      revision_topics_due: revisionsDue(t).slice(0, 8).map((r) => r.label),
      recent_mistake_topics: S.mistakes.filter((m) => !m.mastered).slice(-8).map((m) => `${m.q.topic}: ${m.q.subtopic}`),
      recent_question_stems_to_avoid: Object.entries(S.quizzes).filter(([d]) => d >= addDays(t, -10)).flatMap(([, q]) => q.questions.map((x) => x.stem.slice(0, 90))).slice(-60),
    };
    loading('Iris is writing your 10 questions…');
    try {
      const r = await makeQuiz(S.settings, ctx);
      const qs = r.questions.filter((q) => q.options.length === 4 && q.why_others_wrong.length === 4).slice(0, 10);
      if (qs.length < 5) throw new Error('Claude sent too few usable questions. Try again.');
      S.quizzes[t] = { created: new Date().toISOString(), questions: qs, answers: qs.map(() => null), done: false, score: 0 };
      commit(); closeSheet(); playQuiz('daily', t);
    } catch (e) { closeSheet(); toast(e.message); }
  },
  playQuiz(el) { playQuiz('daily', el.dataset.d); },
  viewQuiz(el) { playQuiz('view', el.dataset.d); },
  reviewMistakes() { playQuiz('review'); },
  answer(el) {
    const i = +el.dataset.i;
    const [q] = currentQ();
    const right = i === q.answer_index;
    if (draft.mode === 'review') {
      draft.answers[draft.i] = i;
      const m = S.mistakes.find((x) => x.id === draft.ids[draft.i]);
      if (right) { m.streak = (m.streak || 0) + 1; m.due = addDays(today(), 7); if (m.streak >= 2) { m.mastered = true; toast('✅ Mastered!'); } }
      else { m.streak = 0; m.due = addDays(today(), 3); }
    } else if (draft.mode === 'daily') {
      const qz = S.quizzes[draft.date];
      qz.answers[draft.i] = i;
      if (!right && !S.mistakes.some((m) => m.q.stem === q.stem)) S.mistakes.push({ id: uid(), q, added: today(), due: addDays(today(), 3), streak: 0, mastered: false });
    } else return;
    save(); renderQuiz();
  },
  qPrev() { draft.i--; renderQuiz(); },
  qNext() {
    const [, , n] = currentQ();
    if (draft.i + 1 < n) { draft.i++; renderQuiz(); return; }
    if (draft.mode === 'daily') {
      const qz = S.quizzes[draft.date];
      const firstOpen = qz.answers.findIndex((a) => a == null);
      if (firstOpen !== -1) { draft.i = firstOpen; renderQuiz(); return; }
      qz.done = true; qz.score = qz.questions.filter((q, i) => qz.answers[i] === q.answer_index).length;
      const sc = qz.score, tot = qz.questions.length;
      closeSheet(); commit();
      if (sc >= 8) confetti();
      toast(`Quiz done: ${sc}/${tot} ${sc >= 8 ? '🌟' : '💪'}`);
    } else if (draft.mode === 'review') {
      const total = draft.ids.length;
      const right = draft.ids.filter((id, i) => S.mistakes.find((m) => m.id === id).q.answer_index === draft.answers[i]).length;
      closeSheet(); commit(); toast(`Review done: ${right}/${total} right ✨`);
    } else closeSheet();
  },
  listMistakes() {
    const open = S.mistakes.filter((m) => !m.mastered).sort((a, b) => a.due.localeCompare(b.due));
    openSheet(`<h2>📕 Mistake notebook</h2><ul class="list">${open.map((m) => `<li><span class="ct"><b>${esc(m.q.stem.slice(0, 110))}${m.q.stem.length > 110 ? '…' : ''}</b><small>${esc(m.q.topic)} · answer ${'ABCD'[m.q.answer_index]}: ${esc(m.q.options[m.q.answer_index])} · review ${esc(fmtDate(m.due))}</small></span></li>`).join('')}</ul>`);
  },

  // food
  snapMeal() { startMeal(true); },
  galleryMeal() { startMeal(false); },
  manualMeal() { draft = { kind: 'meal', m: { id: null, date: today(), time: nowTime(), type: mealTypeNow(), name: '', items: [{ name: '', portion: '', grams: 0, calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }] } }; renderMealSheet(); },
  favMeal() {
    openSheet(`<h2>⭐ Favourites</h2><ul class="list">${S.favourites.map((f) => `<li><span class="ct" data-act="useFav" data-id="${f.id}"><b>${esc(f.name)}</b><small>${Math.round(mealTotals(f).cal)} kcal · P ${Math.round(mealTotals(f).p)} g</small></span><button class="btn sm" data-act="useFav" data-id="${f.id}">Log</button><button class="x" data-act="delFav" data-id="${f.id}">✕</button></li>`).join('')}</ul>`);
  },
  useFav(el) {
    const f = S.favourites.find((x) => x.id === el.dataset.id);
    draft = { kind: 'meal', m: { id: null, date: today(), time: nowTime(), type: mealTypeNow(), name: f.name, items: JSON.parse(JSON.stringify(f.items)), photo: null, score: f.score, dominant: f.dominant } };
    renderMealSheet();
  },
  delFav(el) { S.favourites = S.favourites.filter((x) => x.id !== el.dataset.id); save(); ACT.favMeal(); },
  favSave() {
    syncMealDraft();
    const m = draft.m;
    S.favourites.push({ id: uid(), name: m.name || 'Favourite meal', items: JSON.parse(JSON.stringify(m.items)), score: m.score, dominant: dominantOf(mealTotals(m)) });
    save(); toast('⭐ Saved as favourite');
  },
  mType(el) { syncMealDraft(); draft.m.type = el.dataset.v; renderMealSheet(); },
  async analyseMeal() {
    syncMealDraft();
    const keep = draft;
    loading('Iris is looking at your plate… 🍽️');
    try {
      const before = dayTotals(today()), T = targets();
      const r = await analyseFood(S.settings, keep.big, { hint: keep.m.note, time: keep.m.time, dayTotals: before, targets: T });
      keep.m.items = r.items; keep.m.name = keep.m.name || r.meal_name; keep.m.score = r.score; keep.m.dominant = r.dominant;
      if (!keep.m.type) keep.m.type = r.meal_type;
      keep.m.ai = { good_points: r.good_points, concerns: r.concerns, tip: r.tip, confidence: r.confidence };
      draft = keep; renderMealSheet();
    } catch (e) { draft = keep; renderMealSheet(); toast(e.message); }
  },
  scaleItem(el) {
    syncMealDraft();
    const it = draft.m.items[+el.dataset.i], k = +el.dataset.k;
    it._base ||= { ...it };
    for (const f of ['grams', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g']) it[f] = r1((+it._base[f] || 0) * k);
    renderMealSheet();
  },
  delItem(el) { syncMealDraft(); draft.m.items.splice(+el.dataset.i, 1); renderMealSheet(); },
  addItem() { syncMealDraft(); draft.m.items.push({ name: '', portion: '', grams: 0, calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }); renderMealSheet(); },
  async saveMeal() {
    syncMealDraft();
    const m = draft.m;
    m.items = m.items.filter((it) => it.name || it.calories);
    if (!m.items.length) { toast('Add at least one item'); return; }
    m.items.forEach((it) => delete it._base);
    if (draft.thumb) { const id = uid(); await st.photoSet(id, draft.thumb); m.photo = id; }
    m.dominant = dominantOf(mealTotals(m));
    if (!m.name) m.name = m.items.map((x) => x.name).slice(0, 3).join(', ');
    const isNew = !m.id;
    if (isNew) { m.id = uid(); S.meals.push(m); } else S.meals[S.meals.findIndex((x) => x.id === m.id)] = m;
    closeSheet(); commit();
    // gentle prompt when a meal is not great
    const t = mealTotals(m);
    const warn = [];
    if (m.score && m.score <= 5) warn.push(...(m.ai?.concerns || []));
    if (t.cal > 250 && (t.p * 4) / t.cal < 0.1) warn.push('Very little protein in this meal.');
    if (t.cal > 250 && (t.f * 9) / t.cal > 0.45) warn.push('This meal is quite oily or fatty.');
    if (isNew && warn.length) {
      openSheet(`<div class="center">${mascot('ok')}<h2>A little heads-up 💛</h2>${[...new Set(warn)].map((w) => `<p>• ${esc(w)}</p>`).join('')}${m.ai?.tip ? `<p><b>${esc(m.ai.tip)}</b></p>` : ''}<button class="btn big" data-act="closeSheet">Okay, thanks Iris!</button></div>`);
    } else if (isNew) toast(`Saved ${Math.round(t.cal)} kcal ${m.score >= 8 ? '🌟 Lovely meal!' : '✓'}`);
  },
  openMeal(el) { const m = S.meals.find((x) => x.id === el.dataset.id); draft = { kind: 'meal', m: JSON.parse(JSON.stringify(m)) }; renderMealSheet(); },
  async delMeal() {
    if (!confirm('Delete this meal?')) return;
    if (draft.m.photo) await st.photoDel(draft.m.photo);
    S.meals = S.meals.filter((x) => x.id !== draft.m.id);
    closeSheet(); commit();
  },
  water(el) { const t = today(); S.water[t] = Math.max(0, (S.water[t] || 0) + +el.dataset.n); commit(); if (+el.dataset.n > 0) toast(S.water[t] === S.settings.waterGoal ? '💧 Water goal reached! 🎉' : `💧 ${S.water[t]} glass${S.water[t] > 1 ? 'es' : ''}`); },
  waterSet(el) { const t = today(), n = +el.dataset.n; S.water[t] = (S.water[t] || 0) === n ? n - 1 : n; commit(); },
  tea(el) { const t = today(); S.tea[t] = Math.max(0, (S.tea[t] || 0) + +el.dataset.n); commit(); },

  // me
  sleepAdj(el) { draft = { kind: 'sleep', sleepHrs: Math.max(0, Math.min(14, (draft?.sleepHrs ?? S.sleep[today()]?.hours ?? 7) + +el.dataset.n)), sleepQ: draft?.sleepQ ?? S.sleep[today()]?.quality ?? 0 }; render(); },
  sleepQ(el) { draft = { kind: 'sleep', sleepHrs: draft?.sleepHrs ?? S.sleep[today()]?.hours ?? 7, sleepQ: +el.dataset.n }; render(); },
  saveSleep() { const h = draft?.sleepHrs ?? S.sleep[today()]?.hours ?? 7, q = draft?.sleepQ ?? S.sleep[today()]?.quality ?? 0; S.sleep[today()] = { hours: h, quality: q }; draft = null; commit(); toast(h >= S.settings.sleepGoalHrs ? '😴 Well rested! Sleep goal met' : '😴 Saved. Try to sleep a bit earlier tonight 💕'); },
  mood(el) { const n = +el.dataset.n; S.mood[today()] = { ...(S.mood[today()] || {}), score: n }; commit(); toast(`${MOODS[n - 1]} Mood saved`); },
  moodNote() { const t = today(); if (!S.mood[t]) { toast('Pick a mood first'); return; } S.mood[t].note = $('#moodNote').value; commit(); toast('Saved'); },
  saveWeight() {
    const kg = +$('#wkg').value;
    if (!(kg > 20 && kg < 250)) { toast('Enter your weight in kg'); return; }
    S.weights = S.weights.filter((w) => w.date !== today()); S.weights.push({ date: today(), kg });
    commit(); toast('⚖️ Weight saved');
  },
  delWeight(el) { if (confirm('Delete this entry?')) { S.weights = S.weights.filter((w) => w.date !== el.dataset.d); commit(); } },
  periodStart() { const d = $('#pdate').value || today(); if (!S.periods.includes(d)) S.periods.push(d); commit(); toast('🌸 Saved'); },
  delPeriod(el) { S.periods = S.periods.filter((d) => d !== el.dataset.d); commit(); },

  // more
  report(el) {
    const r = weekReport(el.dataset.ws);
    S.lastReportSeen = el.dataset.ws; save();
    const diff = r.mins - r.prevMins;
    openSheet(`<div class="report"><p class="muted">Week of ${esc(fmtDate(r.ws, { day: 'numeric', month: 'short' }))}</p><h2>💌 Report card</h2><div class="grade">${r.grade}</div><p class="center">${esc(r.msg)}</p>
      <div class="rgrid">
      <div><span>📚</span><b>${fmtMin(r.mins)}</b><small>studied ${diff ? `(${diff > 0 ? '+' : '−'}${fmtMin(Math.abs(diff))} vs last week)` : ''}</small></div>
      <div><span>📖</span><b>${r.pages}</b><small>pages · ${r.sessions} session${r.sessions === 1 ? '' : 's'}</small></div>
      <div><span>🧠</span><b>${r.quizAvg ?? '–'}</b><small>avg MCQ score · ${r.quizzes} quiz${r.quizzes === 1 ? '' : 'zes'}</small></div>
      <div><span>🔥</span><b>${r.studyDays}</b><small>study goal days${r.duty ? ` · ${r.duty} duty` : ''}</small></div>
      <div><span>😴</span><b>${r.sleepAvg ?? '–'} h</b><small>avg sleep · goal met ${r.sleepDays}×</small></div>
      <div><span>🌈</span><b>${r.moodAvg ?? '–'}</b><small>avg mood</small></div>
      <div><span>💧</span><b>${r.waterDays}/7</b><small>water goal days</small></div>
      <div><span>🥚</span><b>${r.protDays}/7</b><small>protein goal days</small></div>
      ${r.weightChange != null ? `<div><span>⚖️</span><b>${r.weightChange > 0 ? '+' : ''}${r.weightChange} kg</b><small>this week</small></div>` : ''}
      <div><span>🌟</span><b>${r.perfect}</b><small>perfect days</small></div></div>
      ${r.topics.length ? `<p class="small">Topics: ${r.topics.map(topicTag).join(' ')}</p>` : ''}</div>`);
    if (r.grade.startsWith('A')) confetti();
  },
  backupNow() { exportBackup(); },
  restore() { importBackup(); },
  async testKey() {
    toast('Testing…');
    try { const hi = await testKey(S.settings); toast('✓ Key works! ' + hi); } catch (e) { toast(e.message); }
  },
};

// ---------- backup ----------
async function exportBackup() {
  const withPhotos = $('#bkPhotos') ? $('#bkPhotos').checked : true;
  const state = JSON.parse(JSON.stringify(S));
  state.settings.apiKey = '';
  const data = { app: 'iris-bloom', exported: new Date().toISOString(), state, photos: withPhotos ? await st.photoAll() : {} };
  const name = `IrisBloom-backup-${today()}.json`;
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  const done = () => { S.lastBackup = new Date().toISOString(); commit(); toast('💾 Backup saved!'); };
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); done(); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  done();
}
function importBackup() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'iris-bloom' || !data.state) throw new Error();
      if (!confirm(`Restore the backup from ${new Date(data.exported).toLocaleString()}? This replaces everything on this phone.`)) return;
      const key = S.settings.apiKey;
      S = st.migrate(data.state);
      if (!S.settings.apiKey) S.settings.apiKey = key;
      if (data.photos && Object.keys(data.photos).length) { await st.photoClear(); photoCache.clear(); for (const [id, v] of Object.entries(data.photos)) await st.photoSet(id, v); }
      commit(); toast('✓ Backup restored');
    } catch { toast('That file is not an Iris & Bloom backup'); }
  };
  inp.click();
}

// ======================================================================
// Wiring
// ======================================================================
document.addEventListener('click', (e) => {
  const tb = e.target.closest('#tabs button');
  if (tb) { tab = tb.dataset.tab; draft = draft?.kind === 'sleep' ? null : draft; scrollTo(0, 0); render(); return; }
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'INPUT') return;
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.act === 'toggleDuty') { ACT.toggleDuty(el); return; }
  if (el.dataset.set) {
    const k = el.dataset.set, cur = S.settings[k];
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'number' || el.dataset.set === 'activity') v = v === '' ? '' : +v;
    if (['studyGoalMin', 'sleepGoalHrs', 'waterGoal', 'glassMl', 'mealsGoal', 'dutySkipsPerWeek', 'freezesPerWeek'].includes(k) && (v === '' || v < 0)) { el.value = cur; return; }
    S.settings[k] = v;
    IDX = null; save();
    if (['periodTracker', 'mcqRequired', 'dutyProtectsSleep'].includes(k)) render();
    toast('Saved ✓');
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && S) { IDX = null; render(); } });

async function boot() {
  const saved = await st.kvGet('state');
  S = saved ? st.migrate(saved) : st.defaultState();
  if (!saved) await st.kvSet('state', S);
  if (navigator.storage?.persist) navigator.storage.persist();
  render();
  checkBadges();
  if (!saved) setTimeout(() => openSheet(`<div class="center welcome">${mascot('party')}<h2>Hi Vandana! I'm Iris 🌸</h2><p>I'll help you track study, MCQs, food, water, sleep, mood and weight, one cute streak at a time.</p><p class="small muted">Tip: add your books in Study → Books, and your API key in More → Settings so I can read food photos and write your daily MCQs.</p><button class="btn big" data-act="closeSheet">Let's bloom! 💕</button></div>`), 300);
}
boot();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
