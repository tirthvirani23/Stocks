// Storage on the phone (IndexedDB): one record for all data, one store for photos.

const DB_NAME = 'iris-bloom';
let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('kv');
        req.result.createObjectStore('photos');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
    t.onerror = () => reject(t.error);
  });
}
export const kvGet = (k) => tx('kv', 'readonly', (s) => s.get(k));
export const kvSet = (k, v) => tx('kv', 'readwrite', (s) => s.put(v, k));
export const photoGet = (id) => tx('photos', 'readonly', (s) => s.get(id));
export const photoSet = (id, data) => tx('photos', 'readwrite', (s) => s.put(data, id));
export const photoDel = (id) => tx('photos', 'readwrite', (s) => s.delete(id));
export async function photoAll() {
  const d = await db();
  return new Promise((resolve, reject) => {
    const out = {};
    const req = d.transaction('photos').objectStore('photos').openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (c) { out[c.key] = c.value; c.continue(); } else resolve(out);
    };
    req.onerror = () => reject(req.error);
  });
}
export async function photoClear() { await tx('photos', 'readwrite', (s) => s.clear()); }

// ---------- dates ----------
export const pad = (n) => String(n).padStart(2, '0');
export const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
export const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);
export const weekStart = (k) => { const d = parseKey(k); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return dkey(d); }; // Monday
export const today = () => dkey();
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export function fmtDate(k, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return parseKey(k).toLocaleDateString('en-IN', opts);
}
export function fmtMin(m) {
  m = Math.round(m || 0);
  const h = Math.floor(m / 60), r = m % 60;
  return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
}

// ---------- default state ----------
export function defaultState() {
  return {
    version: 1,
    startDate: today(),
    settings: {
      name: 'Vandana',
      studyGoalMin: 60,
      sleepGoalHrs: 7,
      waterGoal: 8, glassMl: 250,
      mealsGoal: 2,
      mcqRequired: true,
      dutySkipsPerWeek: 2,
      dutyProtectsSleep: true,
      freezesPerWeek: 1,
      heightCm: '', ageYrs: '', activity: 1.4, goal: 'maintain', targetWeight: '',
      calorieTarget: '', proteinTarget: '',
      examName: '', examDate: '',
      periodTracker: false, cycleLength: 28,
      apiKey: '', model: 'claude-sonnet-5-5',
    },
    sessions: [],      // study sessions
    books: [],         // her books
    patients: [],      // patients to read about
    pearls: {},        // date -> text
    plans: {},         // date -> [{id,text,topic,done}]
    rhythm: null,      // custom weekly rhythm, null = default
    revisions: [],     // spaced revision items
    quizzes: {},       // date -> quiz
    mistakes: [],      // wrong MCQs to retry
    meals: [],
    favourites: [],
    water: {},         // date -> glasses
    tea: {},           // date -> cups
    sleep: {},         // date -> {hours, quality}
    mood: {},          // date -> {score, note}
    weights: [],       // {date, kg}
    periods: [],       // start dates
    duty: {},          // date -> true (hectic duty, streak protected)
    timer: null,
    lastBackup: null,
    seenBadges: [],
    lastReportSeen: null,
    perfectDays: {},
    aiUsage: [],       // {date, kind, model, input, output} per Claude request
  };
}

export function migrate(s) {
  const d = defaultState();
  const out = { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
  return out;
}
