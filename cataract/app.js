'use strict';
/* Cataract Logs — all data stays on this device (localStorage + IndexedDB for photos). */

// ---------- storage ----------
const KEY = 'cataractLogs.v1';
let db = loadDb();
function loadDb() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.patients)) return d; } catch (e) {}
  return { patients: [], lastBackup: null };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { alert('Could not save — phone storage may be full. Please export a backup.'); }
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const photoStore = {
  _db: null,
  open() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('cataractLogsPhotos', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos');
      r.onsuccess = () => { this._db = r.result; res(r.result); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(mode, fn) {
    const d = await this.open();
    return new Promise((res, rej) => {
      const t = d.transaction('photos', mode); const s = t.objectStore('photos');
      const req = fn(s); t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error);
    });
  },
  put(id, dataUrl) { return this.tx('readwrite', s => s.put(dataUrl, id)); },
  get(id) { return this.tx('readonly', s => s.get(id)); },
  del(id) { return this.tx('readwrite', s => s.delete(id)); },
};

// ---------- helpers ----------
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => ymd(new Date());
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function fmtDate(s, withDay = true) {
  if (!s) return '';
  const d = toDate(s);
  return d.toLocaleDateString('en-GB', withDay ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtTime(t) {
  if (!t) return '';
  let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return `${h}:${pad(m)} ${ap}`;
}
function relDay(s) {
  const diff = Math.round((toDate(s) - toDate(todayStr())) / 864e5);
  if (diff === 0) return 'Today'; if (diff === 1) return 'Tomorrow'; if (diff === -1) return 'Yesterday';
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200); }
const telLink = m => 'tel:' + String(m || '').replace(/[^\d+]/g, '');
function waLink(m) { let d = String(m || '').replace(/\D/g, ''); if (d.length === 10) d = '91' + d; return 'https://wa.me/' + d; }
const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const getPatient = id => db.patients.find(p => p.id === id);
const phaseClass = ph => ph === 'Pre-op' ? 'pre' : ph === 'Post-op' ? 'post' : 'other';
const ageSex = p => [p.age ? p.age + ' y' : '', p.sex || ''].filter(Boolean).join(' · ');
const eyeShort = e => e === 'Right' ? 'RE' : e === 'Left' ? 'LE' : (e || '');

function nextSurgery(p) {
  const ss = (p.surgeries || []).filter(s => s.date && s.status !== 'Cancelled').sort((a, b) => a.date.localeCompare(b.date));
  return ss.find(s => s.status !== 'Done' && s.date >= todayStr()) || ss[ss.length - 1];
}
function suggestPhase(p, date) {
  const ss = (p.surgeries || []).filter(s => s.date && s.status !== 'Cancelled');
  if (!ss.length || !date) return 'Pre-op';
  return ss.some(s => s.date <= date) ? 'Post-op' : 'Pre-op';
}

// ---------- events for calendar ----------
function allEvents() {
  const ev = [];
  for (const p of db.patients) {
    for (const s of p.surgeries || []) if (s.date && s.status !== 'Cancelled')
      ev.push({ date: s.date, time: s.time || '', kind: 'surgery', p, item: s, uid: 's-' + s.id, label: `Surgery · ${s.eye ? s.eye + ' eye' : ''}${s.surgeryType ? ' · ' + s.surgeryType : ''}`, status: s.status });
    for (const v of p.visits || []) if (v.date)
      ev.push({ date: v.date, time: v.time || '', kind: phaseClass(v.phase), p, item: v, uid: 'v-' + v.id, label: `${v.phase || 'Visit'}${v.purpose ? ' · ' + v.purpose : ''}`, status: v.status });
  }
  return ev.sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
}
function evRow(e, showDate) {
  const st = e.status && !['Planned', 'Scheduled'].includes(e.status) ? ` <span class="badge ${e.status.toLowerCase()}">${esc(e.status)}</span>` : '';
  return `<div class="ev"><div class="bar ${e.kind}"></div>
    <div class="time">${e.time ? fmtTime(e.time) : '<span class="muted">—</span>'}</div>
    <div class="main" onclick="go('patient/${e.p.id}')"><div class="t1">${esc(e.p.name)}${st}</div>
      <div class="t2">${showDate ? esc(fmtDate(e.date)) + ' · ' : ''}${esc(e.label)}</div></div>
    ${e.p.mobile ? `<a class="call" href="${telLink(e.p.mobile)}" aria-label="Call">📞</a>` : ''}</div>`;
}

// ---------- router ----------
const state = { month: null, sel: todayStr(), filter: 'all', q: '', sort: 'recent' };
function go(h) { location.hash = h; }
window.addEventListener('hashchange', render);
function render() {
  const h = location.hash.slice(1) || 'calendar';
  const [view, id] = h.split('/');
  document.querySelectorAll('nav.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === view || (view === 'patient' && a.dataset.tab === 'history') || (view === 'backup' && a.dataset.tab === 'settings')));
  $('#backBtn').hidden = view !== 'patient';
  $('#title').textContent = { calendar: 'Cataract Logs', new: 'New Patient', history: 'Patient History', backup: 'Settings', settings: 'Settings', patient: 'Patient' }[view] || 'Cataract Logs';
  const app = $('#app');
  if (view === 'new') app.innerHTML = newView();
  else if (view === 'history') app.innerHTML = historyView();
  else if (view === 'backup' || view === 'settings') app.innerHTML = backupView();
  else if (view === 'patient') { const p = getPatient(id); app.innerHTML = p ? patientView(p) : '<div class="card empty">Patient not found.</div>'; if (p) loadPhotos(p); }
  else app.innerHTML = calendarView();
  if (view === 'new') bindNewForm();
  if (view === 'history') bindSearch();
  window.scrollTo(0, 0);
}

// ---------- calendar ----------
function calendarView() {
  if (!state.month) { const d = new Date(); state.month = new Date(d.getFullYear(), d.getMonth(), 1); }
  const m = state.month, first = new Date(m.getFullYear(), m.getMonth(), 1);
  const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7)); // weeks start Monday
  const events = allEvents(); const byDay = {};
  events.forEach(e => (byDay[e.date] = byDay[e.date] || []).push(e));
  const t = todayStr();
  let cells = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const s = ymd(d);
    if (i >= 35 && d.getMonth() !== m.getMonth()) break;
    const list = byDay[s] || [];
    const chips = list.slice(0, 3).map(e => `<div class="chip ${e.kind}">${esc((e.p.name || '').split(' ')[0])}</div>`).join('');
    cells += `<div class="day ${d.getMonth() !== m.getMonth() ? 'out' : ''} ${s === t ? 'today' : ''} ${s === state.sel ? 'sel' : ''}" onclick="selDay('${s}')">
      <div class="n">${d.getDate()}</div>${chips}${list.length > 3 ? `<div class="more">+${list.length - 3} more</div>` : ''}</div>`;
  }
  const selList = byDay[state.sel] || [];
  const upcoming = events.filter(e => e.date > t && e.date <= addDays(t, 14));
  const sCount = selList.filter(e => e.kind === 'surgery').length;
  return `${backupBanner()}${tomorrowCard(events)}${reminderCard(events)}
  <div class="card">
    <div class="calhead"><button onclick="moveMonth(-1)">‹</button><h2>${MONTHS[m.getMonth()]} ${m.getFullYear()}</h2>
      <button class="today" onclick="goToday()">Today</button><button onclick="moveMonth(1)">›</button></div>
    <div class="grid">${cells}</div>
    <div class="legend"><span><i style="background:var(--surgery)"></i>Surgery</span><span><i style="background:var(--pre)"></i>Pre-op visit</span><span><i style="background:var(--post)"></i>Post-op visit</span><span><i style="background:var(--other)"></i>Other visit</span></div>
  </div>
  <div class="card"><h2>${esc(fmtDate(state.sel))} <span class="sp"></span><span class="muted small">${esc(relDay(state.sel))}</span></h2>
    ${selList.length ? `<div class="muted small" style="margin-bottom:4px">${sCount} surgery · ${selList.length - sCount} visit${selList.length - sCount === 1 ? '' : 's'}</div>` + selList.map(e => evRow(e)).join('') : '<div class="empty">Nothing scheduled on this day.</div>'}
  </div>
  <div class="card"><h2>Next 14 days</h2>${upcoming.length ? upcoming.map(e => evRow(e, true)).join('') : '<div class="empty">No upcoming surgeries or visits.</div>'}</div>`;
}
function moveMonth(n) { state.month = new Date(state.month.getFullYear(), state.month.getMonth() + n, 1); render(); }
function goToday() { state.month = null; state.sel = todayStr(); render(); }
function selDay(s) { state.sel = s; const d = toDate(s); if (d.getMonth() !== state.month.getMonth()) state.month = new Date(d.getFullYear(), d.getMonth(), 1); render(); }

// ---------- reminders (iPhone Calendar) ----------
const REMIND_KEY = 'cataractLogs.remindTime';
const remindTime = () => localStorage.getItem(REMIND_KEY) || '09:00';
const isOpen = e => e.kind === 'surgery' ? !['Done', 'Cancelled'].includes(e.status) : (e.status || 'Scheduled') === 'Scheduled';
const remSig = e => [e.date, e.time, e.label, e.p.name, e.p.mobile, remindTime()].join('|');
const reminded = () => (db.reminded = db.reminded || {});
function pendingReminders(events) {
  const t = todayStr(), r = reminded();
  return events.filter(e => e.date > t && isOpen(e) && r[e.uid] !== remSig(e));
}
function tomorrowCard(events) {
  const tm = addDays(todayStr(), 1), list = events.filter(e => e.date === tm && isOpen(e));
  if (!list.length) return '';
  const nS = list.filter(e => e.kind === 'surgery').length, nV = list.length - nS;
  return `<div class="card" style="border-left:5px solid var(--pre)"><h2>⏰ Tomorrow — ${[nS && `${nS} surgery`, nV && `${nV} visit${nV > 1 ? 's' : ''}`].filter(Boolean).join(', ')}</h2>${list.map(e => evRow(e)).join('')}</div>`;
}
function reminderCard(events) {
  const n = pendingReminders(events).length;
  if (!n) return '';
  return `<button class="btn ghost block" style="margin-bottom:12px" onclick="exportReminders()">🔔 Add ${n} reminder${n > 1 ? 's' : ''} to iPhone Calendar</button>`;
}
function remindBtn(uid) {
  const e = allEvents().find(x => x.uid === uid);
  if (!e || e.date <= todayStr() || !isOpen(e)) return '';
  return reminded()[uid] === remSig(e) ? `<button class="btn light sm" onclick="exportReminders(false,'${uid}')">🔔 Reminder set</button>`
    : `<button class="btn ghost sm" onclick="exportReminders(false,'${uid}')">🔔 Remind me</button>`;
}
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsFold = l => { const out = []; while (l.length > 73) { out.push(l.slice(0, 73)); l = ' ' + l.slice(73); } out.push(l); return out.join('\r\n'); };
const icsLocal = (d, t) => d.replace(/-/g, '') + (t ? 'T' + t.replace(':', '') + '00' : '');
const icsUtc = dt => dt.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
function icsEvent(e) {
  const p = e.p, it = e.item, eyeTxt = it.eye ? ` (${eyeShort(it.eye)})` : '';
  const title = e.kind === 'surgery' ? `Surgery: ${p.name}${eyeTxt}` : `${it.phase || 'Visit'}: ${p.name} – ${it.purpose || 'visit'}`;
  const desc = [p.mobile && `Mobile: ${p.mobile}`, ageSex(p), e.label, it.cataractType && `Cataract: ${it.cataractType}`, it.iol && `IOL: ${[it.iol, it.iolPower].filter(Boolean).join(' ')}`, p.history && `Systemic: ${p.history}`, 'From Cataract Logs'].filter(Boolean).join('\n');
  const [rh, rm] = remindTime().split(':').map(Number), dayBefore = toDate(addDays(e.date, -1)); dayBefore.setHours(rh, rm, 0, 0);
  const lines = ['BEGIN:VEVENT', `UID:${e.uid}@cataract-logs`, `DTSTAMP:${icsUtc(new Date())}`, `SUMMARY:${icsEsc(title)}`, `DESCRIPTION:${icsEsc(desc)}`];
  if (e.time) { const end = new Date(toDate(e.date).setHours(...e.time.split(':').map(Number)) + 30 * 60e3); lines.push(`DTSTART:${icsLocal(e.date, e.time)}`, `DTEND:${icsLocal(ymd(end), pad(end.getHours()) + ':' + pad(end.getMinutes()))}`); }
  else lines.push(`DTSTART;VALUE=DATE:${icsLocal(e.date)}`, `DTEND;VALUE=DATE:${icsLocal(addDays(e.date, 1))}`);
  if (p.mobile) lines.push(`URL:${telLink(p.mobile)}`);
  lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc('Tomorrow – ' + title)}`, `TRIGGER;VALUE=DATE-TIME:${icsUtc(dayBefore)}`, 'END:VALARM', 'END:VEVENT');
  return lines.map(icsFold).join('\r\n');
}
async function exportReminders(all, uid) {
  const events = allEvents(), t = todayStr();
  const list = uid ? events.filter(e => e.uid === uid) : all ? events.filter(e => e.date > t && isOpen(e)) : pendingReminders(events);
  if (!list.length) { toast('No upcoming surgeries or visits to remind'); return; }
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cataract Logs//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...list.map(icsEvent), 'END:VCALENDAR'].join('\r\n');
  download(`cataract-reminders-${t}.ics`, ics, 'text/calendar');
  const r = reminded(); list.forEach(e => r[e.uid] = remSig(e)); save();
  toast(`Opening Calendar — tap “Add All” to save ${list.length} reminder${list.length > 1 ? 's' : ''}`);
  setTimeout(render, 600);
}

// ---------- form field builders ----------
const opt = (vals, cur) => vals.map(v => `<option ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
function seg(name, vals, cur) {
  return `<div class="seg" data-seg="${name}">${vals.map(v => `<label><input type="radio" name="${name}" value="${esc(v)}" ${v === cur ? 'checked' : ''}><span>${esc(v)}</span></label>`).join('')}</div>`;
}
function patientFields(p = {}) {
  return `<label class="f"><span>Patient name *</span><input name="name" required autocomplete="off" value="${esc(p.name)}" placeholder="Full name"></label>
  <div class="row"><label class="f" style="flex:0 0 90px"><span>Age</span><input name="age" inputmode="numeric" value="${esc(p.age)}" placeholder="Yrs"></label>
    <label class="f"><span>Sex</span>${seg('sex', ['Male', 'Female', 'Other'], p.sex)}</label></div>
  <label class="f"><span>Mobile number</span><input name="mobile" type="tel" inputmode="tel" value="${esc(p.mobile)}" placeholder="10-digit mobile"></label>
  <div class="row"><label class="f"><span>First seen (OPD date)</span><input type="date" name="firstVisit" value="${esc(p.firstVisit)}"></label></div>
  <label class="f"><span>Systemic illness / history</span><input name="history" list="dl-history" value="${esc(p.history)}" placeholder="e.g. K/C/O DM on Rx, HTN"></label>`;
}
function surgeryFields(s = {}, pre = '') {
  return `<label class="f"><span>Eye</span>${seg(pre + 'eye', ['Right', 'Left'], s.eye)}</label>
  <label class="f"><span>Vision (this eye)</span><input name="${pre}vision" value="${esc(s.vision)}" placeholder="e.g. 6/36"></label>
  <label class="f"><span>Type of cataract</span><input name="${pre}cataractType" list="dl-cataract" value="${esc(s.cataractType)}" placeholder="Choose or type"></label>
  <label class="f"><span>Type of surgery</span><input name="${pre}surgeryType" list="dl-surgery" value="${esc(s.surgeryType)}" placeholder="Choose or type"></label>
  <label class="f"><span>Anaesthesia</span><input name="${pre}anaesthesia" list="dl-anaes" value="${esc(s.anaesthesia)}" placeholder="e.g. LA"></label>
  <div class="row"><label class="f" style="flex:2"><span>IOL type (optional)</span><input name="${pre}iol" list="dl-iol" value="${esc(s.iol)}" placeholder="Optional"></label>
    <label class="f"><span>IOL power</span><input name="${pre}iolPower" value="${esc(s.iolPower)}" placeholder="+21.5 D"></label></div>
  <div class="row"><label class="f"><span>Surgery date</span><input type="date" name="${pre}date" value="${esc(s.date)}"></label>
    <label class="f"><span>Time</span><input type="time" name="${pre}time" value="${esc(s.time)}"></label></div>
  <label class="f"><span>Surgery status</span><select name="${pre}status">${opt(['Planned', 'Done', 'Postponed', 'Cancelled'], s.status || 'Planned')}</select></label>`;
}
function visitFields(v = {}, prefix = '') {
  return `<div class="row"><label class="f"><span>Visit date</span><input type="date" name="${prefix}date" value="${esc(v.date)}"></label>
    <label class="f"><span>Called at (time)</span><input type="time" name="${prefix}time" value="${esc(v.time)}"></label></div>
  <label class="f"><span>Visit is</span>${seg(prefix + 'phase', ['Pre-op', 'Post-op', 'Other'], v.phase || 'Pre-op')}</label>
  <label class="f"><span>Visit is for</span><input name="${prefix}purpose" list="dl-purpose" value="${esc(v.purpose)}" placeholder="e.g. Biometry, Post-op Day 1"></label>
  ${prefix ? '' : `<label class="f"><span>Status</span><select name="status">${opt(['Scheduled', 'Done', 'Missed'], v.status || 'Scheduled')}</select></label>
  <label class="f"><span>Notes</span><textarea name="notes" placeholder="Optional">${esc(v.notes)}</textarea></label>`}`;
}
const fd = form => { const o = {}; new FormData(form).forEach((v, k) => o[k] = String(v).trim()); return o; };
const pick = (o, keys, pre = '') => Object.fromEntries(keys.map(k => [k, o[pre + k] || '']));
const S_KEYS = ['eye', 'vision', 'cataractType', 'surgeryType', 'anaesthesia', 'iol', 'iolPower', 'date', 'time', 'status'];
const V_KEYS = ['date', 'time', 'phase', 'purpose', 'status', 'notes'];

// ---------- new patient ----------
let pendingPhoto = null;   // dataURL of scanned page for the new patient
let scanQueue = [];        // other patients found on the same photo, waiting to be filled
let eyeCount = 0, visitCount = 0;
function eyeBlock(i, s = {}) {
  return `<div class="card eyeblk" data-i="${i}"><h2>👁️ Cataract details${i ? ' — other eye' : ''}<span class="sp"></span>${i ? `<button type="button" class="btn light sm" onclick="this.closest('.eyeblk').remove()">Remove</button>` : ''}</h2>${surgeryFields(s, `e${i}_`)}</div>`;
}
function visitBlock(i, v = {}) {
  return `<div class="card visblk" data-i="${i}"><h2>🗓️ ${i ? 'Another visit' : 'Next visit'} <span class="muted small">(optional)</span><span class="sp"></span>${i ? `<button type="button" class="btn light sm" onclick="this.closest('.visblk').remove()">Remove</button>` : ''}</h2>${visitFields(v, `v${i}_`)}</div>`;
}
function addEyeBlock(s) { const i = eyeCount++; $('#eyes').insertAdjacentHTML('beforeend', eyeBlock(i, s)); return i; }
function addVisitBlock(v) { const i = visitCount++; $('#visits').insertAdjacentHTML('beforeend', visitBlock(i, v)); bindVisitPhase(i); return i; }
function bindVisitPhase(i) {
  const f = $('#newForm'), vd = f.elements[`v${i}_date`];
  vd.addEventListener('change', () => {
    const dates = [...f.querySelectorAll('input[type=date][name$="_date"]')].filter(x => /^e\d+_/.test(x.name) && x.value).map(x => x.value).sort();
    if (dates[0] && vd.value) setRadio(f, `v${i}_phase`, vd.value < dates[0] ? 'Pre-op' : 'Post-op');
  });
}
function newView() {
  pendingPhoto = null; eyeCount = 1; visitCount = 1;
  return `<form id="newForm" novalidate>
  <div class="card scan"><h2>📷 Fill from a photo</h2>
    <div class="muted small" style="margin-bottom:10px">Take a photo of the OPD register / card / notes page — handwriting is fine${aiKey() ? '' : ' once the AI reader is switched on in <a href="#settings">Settings</a>'}. Details found are filled in below for you to check.</div>
    <div class="btns"><label class="btn"><input type="file" accept="image/*" capture="environment" hidden onchange="scanFile(this)">📸 Take photo</label>
      <label class="btn ghost"><input type="file" accept="image/*" hidden onchange="scanFile(this)">🖼️ Upload photo</label></div>
    <div id="scanOut">${scanQueue.length ? queueHtml() : ''}</div>
  </div>
  <div class="card"><h2>👤 Patient details</h2>${patientFields()}</div>
  <div id="eyes">${eyeBlock(0)}</div>
  <button type="button" class="btn ghost block" style="margin-bottom:12px" onclick="addEyeBlock()">＋ Add other eye</button>
  <div id="visits">${visitBlock(0)}</div>
  <button type="button" class="btn ghost block" style="margin-bottom:12px" onclick="addVisitBlock()">＋ Add another visit</button>
  <div class="card"><label class="f" style="margin:0"><span>Notes</span><textarea name="notes" placeholder="Findings, advice, anything else"></textarea></label></div>
  <button class="btn block">Save patient</button>
  </form>`;
}
function bindNewForm() {
  const f = $('#newForm');
  bindVisitPhase(0);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const o = fd(f);
    if (!o.name) { toast('Please enter the patient name'); f.elements.name.focus(); return; }
    const p = { id: uid(), name: o.name, age: o.age, sex: o.sex || '', mobile: o.mobile, firstVisit: o.firstVisit, history: o.history, notes: o.notes, surgeries: [], visits: [], photos: [], createdAt: new Date().toISOString() };
    f.querySelectorAll('.eyeblk').forEach(b => {
      const s = pick(o, S_KEYS, `e${b.dataset.i}_`);
      if (s.eye || s.cataractType || s.surgeryType || s.iol || s.date || s.vision) p.surgeries.push({ id: uid(), ...s, status: s.status || 'Planned' });
    });
    f.querySelectorAll('.visblk').forEach(b => {
      const v = pick(o, ['date', 'time', 'phase', 'purpose'], `v${b.dataset.i}_`);
      if (v.date || v.purpose) p.visits.push({ id: uid(), ...v, phase: v.phase || 'Pre-op', status: v.date && v.date < todayStr() ? 'Done' : 'Scheduled', notes: '' });
    });
    if (pendingPhoto) { const pid = uid(); await photoStore.put(pid, pendingPhoto).catch(() => {}); p.photos.push(pid); }
    p.updatedAt = new Date().toISOString();
    db.patients.push(p); save(); toast('Patient saved');
    go('patient/' + p.id);
  });
}
function setRadio(form, name, val) { const r = form.querySelector(`input[name="${name}"][value="${val}"]`); if (r) r.checked = true; }

// ---------- history ----------
function historyView() {
  return `<div class="card">
    <input id="q" type="search" placeholder="🔍 Search name or mobile" value="${esc(state.q)}" autocomplete="off">
    <div class="filters">${[['all', 'All'], ['awaiting', 'Awaiting surgery'], ['operated', 'Operated'], ['visits', 'Upcoming visit']].map(([k, l]) => `<button class="${state.filter === k ? 'on' : ''}" onclick="setFilter('${k}')">${l}</button>`).join('')}</div>
    <div class="row" style="margin-top:8px;align-items:center"><span class="muted small" id="count" style="flex:1"></span>
      <select style="flex:0 0 auto;width:auto;font-size:14px;padding:6px 28px 6px 10px" onchange="state.sort=this.value;listPatients()">${[['recent', 'Recently added'], ['surgery', 'Surgery date'], ['name', 'Name A–Z']].map(([k, l]) => `<option value="${k}" ${state.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  </div><div class="card" id="plist"></div>`;
}
function bindSearch() { $('#q').addEventListener('input', e => { state.q = e.target.value; listPatients(); }); listPatients(); }
function setFilter(k) { state.filter = k; render(); }
function listPatients() {
  const q = state.q.toLowerCase().trim(), qd = q.replace(/\D/g, ''), t = todayStr();
  let list = db.patients.filter(p => !q || (p.name || '').toLowerCase().includes(q) || (qd && String(p.mobile || '').replace(/\D/g, '').includes(qd)));
  if (state.filter === 'awaiting') list = list.filter(p => (p.surgeries || []).some(s => !['Done', 'Cancelled'].includes(s.status)));
  if (state.filter === 'operated') list = list.filter(p => (p.surgeries || []).some(s => s.status === 'Done'));
  if (state.filter === 'visits') list = list.filter(p => (p.visits || []).some(v => v.date >= t && v.status === 'Scheduled'));
  const sDate = p => (nextSurgery(p) || {}).date || '9999';
  list.sort(state.sort === 'name' ? (a, b) => a.name.localeCompare(b.name) : state.sort === 'surgery' ? (a, b) => sDate(a).localeCompare(sDate(b)) : (a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  $('#count').textContent = `${list.length} patient${list.length === 1 ? '' : 's'}`;
  $('#plist').innerHTML = list.length ? list.map(p => {
    const s = nextSurgery(p) || (p.surgeries || [])[0];
    const sTxt = s ? `${eyeShort(s.eye)} ${s.surgeryType || 'surgery'}${s.date ? ' · ' + fmtDate(s.date, false) : ' · date not fixed'}` : 'No surgery logged';
    return `<div class="pt" onclick="go('patient/${p.id}')"><div class="avatar">${esc(initials(p.name))}</div>
      <div class="main"><div class="t1">${esc(p.name)} <span class="muted small">${esc(ageSex(p))}</span></div>
      <div class="t2">${esc(p.mobile || 'No mobile')}</div><div class="t2">${esc(sTxt)} ${s ? `<span class="badge ${(s.status || 'planned').toLowerCase()}">${esc(s.status || 'Planned')}</span>` : ''}</div></div>
      <div class="chev">›</div></div>`;
  }).join('') : `<div class="empty">${db.patients.length ? 'No patients match.' : 'No patients yet.<br><br><a class="btn" href="#new">➕ Add first patient</a>'}</div>`;
}

// ---------- patient detail ----------
function patientView(p) {
  const ss = (p.surgeries || []).slice().sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
  const vs = (p.visits || []).slice().sort((a, b) => ((a.date || '9') + a.time).localeCompare((b.date || '9') + b.time));
  return `<div class="card">
    <div style="display:flex;gap:12px;align-items:center"><div class="avatar" style="width:52px;height:52px;font-size:19px">${esc(initials(p.name))}</div>
      <div style="flex:1;min-width:0"><div style="font-size:19px;font-weight:700">${esc(p.name)}</div><div class="muted">${esc(ageSex(p) || '—')}</div></div>
      <button class="btn light sm" onclick="editPatient('${p.id}')">✏️ Edit</button></div>
    <div style="margin-top:12px;font-size:17px;font-weight:600">${p.mobile ? esc(p.mobile) : '<span class="muted">No mobile number</span>'}</div>
    ${p.mobile ? `<div class="btns" style="margin-top:8px"><a class="btn" style="flex:1" href="${telLink(p.mobile)}">📞 Call</a><a class="btn ghost" style="flex:1" href="${waLink(p.mobile)}" target="_blank" rel="noopener">💬 WhatsApp</a></div>` : ''}
    ${p.history ? `<div style="margin-top:12px" class="small"><b>Systemic:</b> ${esc(p.history)}</div>` : ''}
    ${p.firstVisit ? `<div style="margin-top:4px" class="small"><b>First seen:</b> ${esc(fmtDate(p.firstVisit, false))}</div>` : ''}
    ${p.notes ? `<div style="margin-top:4px;white-space:pre-wrap" class="small"><b>Notes:</b> ${esc(p.notes)}</div>` : ''}
  </div>
  <div class="card"><h2>👁️ Cataract & surgery <span class="sp"></span><button class="btn ghost sm" onclick="editSurgery('${p.id}')">＋ Add eye</button></h2>
    ${ss.length ? ss.map(s => `<div class="item"><div class="hd"><b>${esc(s.eye ? s.eye + ' eye' : 'Eye not set')}</b><span class="badge ${(s.status || 'planned').toLowerCase()}">${esc(s.status || 'Planned')}</span></div>
      <dl class="kv"><dt>Surgery date</dt><dd>${s.date ? `<b>${esc(fmtDate(s.date))}</b>${s.time ? ' · ' + fmtTime(s.time) : ''} <span class="muted small">(${esc(relDay(s.date))})</span>` : '<span class="muted">Not fixed</span>'}</dd>
      ${s.vision ? `<dt>Vision</dt><dd>${esc(s.vision)}</dd>` : ''}
      <dt>Cataract</dt><dd>${esc(s.cataractType || '—')}</dd><dt>Surgery</dt><dd>${esc([s.surgeryType, s.anaesthesia && 'under ' + s.anaesthesia].filter(Boolean).join(' ') || '—')}</dd>
      <dt>IOL</dt><dd>${esc([s.iol, s.iolPower].filter(Boolean).join(' · ') || '—')}</dd></dl>
      <div class="btns"><button class="btn light sm" onclick="editSurgery('${p.id}','${s.id}')">✏️ Edit</button>
        ${s.status !== 'Done' ? `<button class="btn ghost sm" onclick="markSurgeryDone('${p.id}','${s.id}')">✓ Mark done</button>` : ''}
        ${s.date ? `<button class="btn ghost sm" onclick="addPostOpPlan('${p.id}','${s.id}')">＋ Post-op visits</button>` : ''}
        ${remindBtn('s-' + s.id)}
        <button class="btn danger sm" onclick="delSurgery('${p.id}','${s.id}')">Delete</button></div></div>`).join('') : '<div class="empty">No cataract details yet.</div>'}
  </div>
  <div class="card"><h2>🗓️ Visits <span class="sp"></span><button class="btn ghost sm" onclick="editVisit('${p.id}')">＋ Add visit</button></h2>
    ${vs.length ? vs.map(v => `<div class="item"><div class="hd"><span class="badge ${phaseClass(v.phase)}">${esc(v.phase || 'Visit')}</span><b>${esc(v.purpose || 'Visit')}</b><span class="badge ${(v.status || 'scheduled').toLowerCase()}">${esc(v.status || 'Scheduled')}</span></div>
      <div>${v.date ? `<b>${esc(fmtDate(v.date))}</b> <span class="muted small">(${esc(relDay(v.date))})</span>` : '<span class="muted">No date</span>'}${v.time ? `<br>Called at <b>${fmtTime(v.time)}</b>` : ''}</div>
      ${v.notes ? `<div class="small muted" style="margin-top:4px;white-space:pre-wrap">${esc(v.notes)}</div>` : ''}
      <div class="btns" style="margin-top:8px"><button class="btn light sm" onclick="editVisit('${p.id}','${v.id}')">✏️ Edit</button>
        ${v.status !== 'Done' ? `<button class="btn ghost sm" onclick="markVisit('${p.id}','${v.id}','Done')">✓ Done</button>` : ''}
        ${remindBtn('v-' + v.id)}
        <button class="btn danger sm" onclick="delVisit('${p.id}','${v.id}')">Delete</button></div></div>`).join('') : '<div class="empty">No visits logged.</div>'}
  </div>
  <div class="card"><h2>📄 Photos / documents <span class="sp"></span><label class="btn ghost sm"><input type="file" accept="image/*" hidden onchange="addPhoto('${p.id}', this)">＋ Add photo</label></h2>
    <div class="photos" id="photos">${(p.photos || []).length ? '' : '<div class="muted small">No photos.</div>'}</div></div>
  <div class="muted small" style="text-align:center;margin:6px 0 14px">Added ${esc(fmtDate((p.createdAt || '').slice(0, 10), false))}${p.updatedAt ? ' · Updated ' + esc(fmtDate(p.updatedAt.slice(0, 10), false)) : ''}</div>
  <button class="btn danger block" onclick="delPatient('${p.id}')">Delete patient</button>`;
}
async function loadPhotos(p) {
  const box = $('#photos'); if (!box || !(p.photos || []).length) return;
  for (const id of p.photos) {
    const url = await photoStore.get(id).catch(() => null); if (!url) continue;
    const img = new Image(); img.src = url; img.onclick = () => viewPhoto(p.id, id, url); box.appendChild(img);
  }
}
function viewPhoto(pid, id, url) {
  $('#viewerImg').src = url; const v = $('#viewer'); v.showModal();
  $('#viewerDel').onclick = async () => {
    if (!confirm('Delete this photo?')) return;
    const p = getPatient(pid); p.photos = p.photos.filter(x => x !== id); await photoStore.del(id).catch(() => {});
    touch(p); v.close(); render();
  };
}
async function addPhoto(pid, input) {
  const file = input.files[0]; if (!file) return;
  const url = await compress(file, 1600, 0.72); const id = uid();
  await photoStore.put(id, url); const p = getPatient(pid); (p.photos = p.photos || []).push(id); touch(p); render(); toast('Photo added');
}
function touch(p) { p.updatedAt = new Date().toISOString(); save(); }

// ---------- bottom sheet editing ----------
let sheetSave = null;
function openSheet(title, body, onSave, after) {
  $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = body; sheetSave = onSave;
  $('#sheet').showModal(); $('#sheetBody').scrollTop = 0; if (after) after($('#sheetForm'));
}
function closeSheet() { $('#sheet').close(); }
$('#sheetForm').addEventListener('submit', e => { e.preventDefault(); if (sheetSave && sheetSave(fd(e.target)) !== false) { closeSheet(); render(); } });

function editPatient(pid) {
  const p = getPatient(pid);
  openSheet('Edit patient', patientFields(p) + `<label class="f"><span>Notes</span><textarea name="notes">${esc(p.notes)}</textarea></label>`, o => {
    if (!o.name) { toast('Name is required'); return false; }
    Object.assign(p, { name: o.name, age: o.age, sex: o.sex || '', mobile: o.mobile, firstVisit: o.firstVisit, history: o.history, notes: o.notes }); touch(p); toast('Saved');
  });
}
function editSurgery(pid, sid) {
  const p = getPatient(pid); const s = sid ? p.surgeries.find(x => x.id === sid) : null;
  const other = !s && p.surgeries.length === 1 ? { eye: p.surgeries[0].eye === 'Right' ? 'Left' : p.surgeries[0].eye === 'Left' ? 'Right' : '' } : {};
  openSheet(s ? 'Edit cataract / surgery' : 'Add cataract / surgery', surgeryFields(s || other) + `<label class="f"><span>Notes</span><textarea name="notes">${esc(s && s.notes)}</textarea></label>`, o => {
    const data = { ...pick(o, S_KEYS), notes: o.notes };
    if (s) Object.assign(s, data); else (p.surgeries = p.surgeries || []).push({ id: uid(), ...data });
    touch(p); toast('Saved');
  });
}
function markSurgeryDone(pid, sid) {
  const p = getPatient(pid), s = p.surgeries.find(x => x.id === sid);
  s.status = 'Done'; if (!s.date) s.date = todayStr(); touch(p); render();
  if (confirm('Surgery marked done. Add standard post-op visits (Day 1, Week 1, Month 1)?')) addPostOpPlan(pid, sid, true);
}
function addPostOpPlan(pid, sid, skipConfirm) {
  const p = getPatient(pid), s = p.surgeries.find(x => x.id === sid);
  if (!skipConfirm && !confirm(`Add post-op visits for ${s.eye || ''} eye on Day 1, Week 1 and Month 1 after ${fmtDate(s.date, false)}?`)) return;
  const eye = s.eye ? ` (${eyeShort(s.eye)})` : '';
  [[1, 'Post-op Day 1'], [7, 'Post-op Week 1'], [30, 'Post-op Month 1']].forEach(([d, label]) => {
    const date = addDays(s.date, d);
    if (!(p.visits || []).some(v => v.date === date && (v.purpose || '').startsWith(label)))
      (p.visits = p.visits || []).push({ id: uid(), date, time: '', phase: 'Post-op', purpose: label + eye, status: 'Scheduled', notes: '' });
  });
  touch(p); render(); toast('Post-op visits added — set times by tapping Edit');
}
function delSurgery(pid, sid) { if (!confirm('Delete this surgery entry?')) return; const p = getPatient(pid); p.surgeries = p.surgeries.filter(x => x.id !== sid); touch(p); render(); }
function editVisit(pid, vid) {
  const p = getPatient(pid); const v = vid ? p.visits.find(x => x.id === vid) : null;
  openSheet(v ? 'Edit visit' : 'Add visit', visitFields(v || {}), o => {
    if (!o.date) { toast('Please choose the visit date'); return false; }
    const data = pick(o, V_KEYS);
    if (v) Object.assign(v, data); else (p.visits = p.visits || []).push({ id: uid(), ...data });
    touch(p); toast('Visit saved');
  }, f => { if (!v) f.date.addEventListener('change', () => setRadio(f, 'phase', suggestPhase(p, f.date.value))); });
}
function markVisit(pid, vid, st) { const p = getPatient(pid); p.visits.find(x => x.id === vid).status = st; touch(p); render(); }
function delVisit(pid, vid) { if (!confirm('Delete this visit?')) return; const p = getPatient(pid); p.visits = p.visits.filter(x => x.id !== vid); touch(p); render(); }
async function delPatient(pid) {
  const p = getPatient(pid); if (!confirm(`Delete ${p.name} and all their records? This cannot be undone.`)) return;
  for (const id of p.photos || []) await photoStore.del(id).catch(() => {});
  db.patients = db.patients.filter(x => x.id !== pid); save(); toast('Patient deleted'); go('history');
}

// ---------- photo scan + OCR ----------
function loadImage(file) {
  return new Promise((res, rej) => { const url = URL.createObjectURL(file); const img = new Image(); img.onload = () => { URL.revokeObjectURL(url); res(img); }; img.onerror = rej; img.src = url; });
}
async function compress(file, max, q) {
  const img = await loadImage(file); const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q);
}
async function ocrCanvas(file) {
  const img = await loadImage(file); const k = Math.min(1, 2000 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height), a = d.data; // grayscale + contrast boost
  for (let i = 0; i < a.length; i += 4) { let g = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]; g = Math.max(0, Math.min(255, (g - 128) * 1.5 + 140)); a[i] = a[i + 1] = a[i + 2] = g; }
  ctx.putImageData(d, 0, 0); return c;
}
let tessLoading = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve();
  return tessLoading = tessLoading || new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    s.onload = res; s.onerror = () => { tessLoading = null; rej(new Error('Could not load the text reader. Check internet connection (needed the first time).')); };
    document.head.appendChild(s);
  });
}
async function scanFile(input) {
  const file = input.files[0]; input.value = ''; if (!file) return;
  const out = $('#scanOut');
  out.innerHTML = `<div class="small" id="scanMsg" style="margin-top:10px">Preparing photo…</div><div class="progress"><div id="scanBar"></div></div>`;
  const msg = t => { const m = $('#scanMsg'); if (m) m.textContent = t; }, bar = v => { const b = $('#scanBar'); if (b) b.style.width = Math.round(v * 100) + '%'; };
  try {
    pendingPhoto = await compress(file, 1600, 0.72);
    if (aiKey()) {
      msg('Reading the page with AI — this takes 10–40 seconds…'); bar(0.15);
      const tick = setInterval(() => { const b = $('#scanBar'); if (b) b.style.width = Math.min(92, parseFloat(b.style.width || 15) + 3) + '%'; }, 1000);
      let res; try { res = await aiRead(await compress(file, 2000, 0.85)); } finally { clearInterval(tick); }
      const pts = (res.patients || []).filter(p => p.name || p.mobile || (p.eyes || []).length);
      if (!pts.length) { out.innerHTML = scanDone(0, 'No patient details were found on this photo. Please type them in.'); return; }
      fillFromAi(pts[0]);
      scanQueue = pts.slice(1).map(p => ({ p, photo: pendingPhoto }));
      out.innerHTML = scanDone(1, '', pts[0].unclear) + (scanQueue.length ? queueHtml() : '');
      return;
    }
    // No AI key: on-phone text reader (printed text only)
    const canvas = await ocrCanvas(file);
    msg('Loading text reader (first time may take a minute)…'); await loadTesseract();
    const worker = await Tesseract.createWorker('eng', 1, {
      logger: m => { if (m.status === 'recognizing text') { msg('Reading text…'); bar(m.progress); } else if (/load/.test(m.status)) msg('Loading text reader…'); }
    });
    const { data } = await worker.recognize(canvas); await worker.terminate();
    const n = applyParsed(parseDetails(data.text || ''));
    out.innerHTML = scanDone(n, n ? '' : 'Could not read the details. For handwritten notes, switch on the AI reader in Settings.') +
      `<details><summary>Show text read from photo</summary><pre class="ocr">${esc(data.text || '(no text found)')}</pre></details>`;
  } catch (e) {
    out.innerHTML = `<div class="banner" style="margin-top:10px">⚠️ ${esc(e.message || e)}</div>${pendingPhoto ? `<img class="scanimg" src="${pendingPhoto}" alt=""><div class="muted small" style="text-align:center">The photo will still be saved with the patient.</div>` : ''}`;
  }
}
function scanDone(ok, failMsg, unclear) {
  const n = document.querySelectorAll('#newForm .filled').length;
  return `<div class="banner" style="margin:10px 0 0;${ok && n ? 'background:#dcfce7;color:#166534' : ''}">${ok && n ? `✓ Filled ${n} field${n === 1 ? '' : 's'} (highlighted in yellow). Please check them before saving.` : esc(failMsg)}</div>
    ${unclear ? `<div class="banner" style="margin-top:8px">⚠️ Please check: ${esc(unclear)}</div>` : ''}
    <img class="scanimg" src="${pendingPhoto}" alt="Scanned page"><div class="muted small" style="text-align:center;margin-top:4px">This photo will be saved with the patient.</div>`;
}
function queueHtml() {
  return `<div class="banner" style="margin-top:10px;background:#e0f2fe;color:#075985">This photo also has: ${scanQueue.map((q, i) => `<button type="button" class="btn sm" style="margin:4px 4px 0 0" onclick="fillFromQueue(${i})">${esc(q.p.name || 'Patient ' + (i + 2))}</button>`).join('')}<br><span class="small">Save this patient first, then tap the next name.</span></div>`;
}
function fillFromQueue(i) {
  const q = scanQueue.splice(i, 1)[0]; render(); // fresh form
  pendingPhoto = q.photo; fillFromAi(q.p);
  $('#scanOut').innerHTML = scanDone(1, '', q.p.unclear) + (scanQueue.length ? queueHtml() : '');
}
function setField(name, v) {
  const f = $('#newForm'); if (!f || v == null || v === '') return;
  const el = f.elements[name]; if (!el) return;
  if (el instanceof RadioNodeList) { setRadio(f, name, v); const s = f.querySelector(`[data-seg="${name}"]`); if (s && f.querySelector(`input[name="${name}"]:checked`)) s.classList.add('filled'); }
  else { el.value = v; el.classList.add('filled'); }
}
function fillFromAi(p) {
  ['name', 'age', 'sex', 'mobile', 'firstVisit', 'history', 'notes'].forEach(k => setField(k, p[k]));
  (p.eyes || []).forEach((e, n) => {
    const i = n === 0 ? 0 : addEyeBlock();
    const st = e.status === 'Done' ? 'Done' : 'Planned';
    Object.entries({ eye: e.eye, vision: e.vision, cataractType: e.cataractType, surgeryType: e.surgeryType, anaesthesia: e.anaesthesia, iol: e.iol, iolPower: e.iolPower, date: e.surgeryDate, time: e.surgeryTime, status: e.status ? st : '' })
      .forEach(([k, v]) => setField(`e${i}_${k}`, v));
  });
  (p.visits || []).forEach((v, n) => {
    const i = n === 0 ? 0 : addVisitBlock();
    Object.entries({ date: v.date, time: v.time, phase: v.phase, purpose: v.purpose }).forEach(([k, val]) => setField(`v${i}_${k}`, val));
  });
}
function applyParsed(found) {
  const map = { cataractType: 'e0_cataractType', surgeryType: 'e0_surgeryType', iol: 'e0_iol', iolPower: 'e0_iolPower', date: 'e0_date', time: 'e0_time', eye: 'e0_eye',
    v_date: 'v0_date', v_time: 'v0_time', v_phase: 'v0_phase', v_purpose: 'v0_purpose' };
  let n = 0;
  for (const [k, v] of Object.entries(found)) if (v) { setField(map[k] || k, v); n++; }
  return n;
}

// ---------- AI reader (Claude vision) ----------
const AI_KEY = 'cataractLogs.aiKey';
const aiKey = () => localStorage.getItem(AI_KEY) || '';
const AI_MODEL = 'claude-opus-5-5';
const AI_SYSTEM = `You read photos of an Indian ophthalmologist's handwritten OPD register / case notes for cataract patients and extract structured data.

The page may be rotated, sideways or upside down — read it in whatever orientation makes the text upright. One page can hold several numbered patients ("1)", "2)" …): return each one.

A diagonal line drawn across an entry means the case is finished/closed. It does NOT mean cancelled — read everything under the line normally.

Ophthalmic shorthand used:
- RE / OD = right eye; LE / OS = left eye; BE / OU = both eyes (make one entry per eye).
- Vn or V = vision (e.g. Vn RE 6/36, LE 6/15 — the upper value belongs to RE, the lower to LE when written as a bracket).
- NS = nuclear sclerosis; "NS+2", "NS+2+3", "NS gr 2-3" = nuclear sclerosis grade 2 / grade 2-3. CC = cortical cataract. PSC = posterior subcapsular cataract. ISC/IMSC = immature senile cataract, MSC = mature senile, HMSC = hypermature, PXF = pseudoexfoliation.
  Write cataract type in readable clinical form, e.g. "NS grade 2-3 + early PSC", "NS grade 2 + cortical".
- Adv / Adv: = advised. CESx / CE / C.E. = cataract extraction surgery; c̄ (c with bar) = with; s̄ = without; ↓ or u or "u/" = under; LA = local anaesthesia, GA = general, TA = topical.
  e.g. "(RE) CESx c̄ IOL ↓ LA" -> eye Right, surgeryType "Cataract extraction with IOL", anaesthesia "LA".
- Phaco = phacoemulsification; SICS / MSICS = (manual) small incision cataract surgery; ECCE; PCIOL / foldable / hydrophobic / toric / multifocal = IOL details; power like "+21.5D" = iolPower.
- SI = systemic illness; K/C/O = known case of; DM = diabetes mellitus; HTN = hypertension; on Rx = on treatment. Put this in "history" in the doctor's own short form (e.g. "K/C/O DM on Rx").
- "M-", "Mob", "Ph" before a number = mobile number. Return digits only.
- "67y/F" = age 67, Female.
- ✓ done <date> next to an advised surgery = that surgery was done on that date -> status "Done", surgeryDate = that date. An advised surgery with no done mark -> status "Planned".
- A date at the left margin / top of the entry = the date the patient was first seen (firstVisit).
- Review / F/U / follow-up / "call on" with a date (and optional time) = a visit. phase: "Pre-op" if before that eye's surgery, "Post-op" if after, else "Other".

Dates are written day/month/year (Indian style). Two-digit years are 20xx. Output dates as YYYY-MM-DD and times as HH:MM (24h). Use "" for anything not written. Do not invent values.
"notes": a short summary of any other findings worth keeping (e.g. "Vn RE 6/36, LE 6/15"). "unclear": list any words/numbers you were unsure of, else "".`;
const S = { type: 'string' };
const AI_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['patients'],
  properties: { patients: { type: 'array', items: {
    type: 'object', additionalProperties: false,
    required: ['name', 'age', 'sex', 'mobile', 'firstVisit', 'history', 'notes', 'unclear', 'eyes', 'visits'],
    properties: {
      name: S, age: S, sex: { type: 'string', enum: ['Male', 'Female', 'Other', ''] }, mobile: S, firstVisit: S, history: S, notes: S, unclear: S,
      eyes: { type: 'array', items: { type: 'object', additionalProperties: false,
        required: ['eye', 'vision', 'cataractType', 'surgeryType', 'anaesthesia', 'iol', 'iolPower', 'surgeryDate', 'surgeryTime', 'status'],
        properties: { eye: { type: 'string', enum: ['Right', 'Left', ''] }, vision: S, cataractType: S, surgeryType: S, anaesthesia: S, iol: S, iolPower: S,
          surgeryDate: S, surgeryTime: S, status: { type: 'string', enum: ['Planned', 'Done', ''] } } } },
      visits: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['date', 'time', 'phase', 'purpose'],
        properties: { date: S, time: S, phase: { type: 'string', enum: ['Pre-op', 'Post-op', 'Other'] }, purpose: S } } },
    } } } },
};
let sdkMod = null;
async function loadSdk() {
  if (sdkMod) return sdkMod;
  for (const url of ['https://esm.sh/@anthropic-ai/sdk@1.18.0', 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.18.0/+esm']) {
    try { sdkMod = await import(url); return sdkMod; } catch (e) {}
  }
  throw new Error('Could not load the AI reader. Check the internet connection.');
}
async function aiRead(dataUrl) {
  const { default: Anthropic } = await loadSdk();
  // The key is the doctor's own, stored only on this phone; requests go straight from the phone to Anthropic.
  const client = new Anthropic({ apiKey: aiKey(), dangerouslyAllowBrowser: true });
  const params = {
    model: AI_MODEL, max_tokens: 16000,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: AI_SCHEMA } },
    system: AI_SYSTEM,
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: dataUrl.split(',')[1] } },
      { type: 'text', text: `Today is ${todayStr()}. Extract every patient on this page.` },
    ] }],
  };
  let msg;
  try {
    msg = await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('The AI key was not accepted. Please check it in Settings.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('This AI key is not allowed to use the model. Check the account in the Anthropic Console.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Too many requests or no credit left on the AI account. Try again shortly or add credit.');
    if (e instanceof Anthropic.BadRequestError && /fallback/i.test(e.message)) msg = await client.messages.create(params);
    else if (e instanceof Anthropic.APIConnectionError) throw new Error('No internet connection — could not reach the AI reader.');
    else throw new Error('AI reader error: ' + (e.message || e));
  }
  if (msg.stop_reason === 'refusal') throw new Error('The AI reader could not process this photo. Please type the details.');
  if (msg.stop_reason === 'max_tokens') throw new Error('The page had too much to read at once. Try a photo of fewer entries.');
  const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
  try { return JSON.parse(text); } catch (e) { throw new Error('The AI reader gave an unreadable answer. Please try again.'); }
}

// Pull patient details out of free text (printed OPD cards, referral slips, notes).
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
function parseDateStr(s) {
  let m, d, mo, y;
  if ((m = s.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  else if ((m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s\-.,]*([A-Za-z]{3,9})[\s\-.,']*(\d{2,4})\b/)) && MON[m[2].slice(0, m[2].length > 4 ? 4 : 3).toLowerCase()] ) { d = +m[1]; mo = MON[m[2].slice(0, m[2].length > 4 ? 4 : 3).toLowerCase()]; y = +m[3]; }
  else if ((m = s.match(/\b([A-Za-z]{3,9})[\s\-.]*(\d{1,2})(?:st|nd|rd|th)?[\s,]+(\d{2,4})\b/)) && MON[m[1].slice(0, 3).toLowerCase()]) { mo = MON[m[1].slice(0, 3).toLowerCase()]; d = +m[2]; y = +m[3]; }
  else if ((m = s.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else return null;
  if (y < 100) y += 2000;
  if (mo > 12 && d <= 12) [d, mo] = [mo, d];
  if (!(d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && y >= 2000 && y <= 2100)) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}
function parseTimeStr(s) {
  let m = s.match(/\b(\d{1,2})[:.](\d{2})\s*([ap])\.?\s*m\.?/i) || s.match(/\b(\d{1,2})\s*([ap])\.?\s*m\b\.?/i);
  if (m) { let h = +m[1], mi = m[3] ? +m[2] : 0; const ap = (m[3] || m[2]).toLowerCase(); if (h === 12) h = 0; if (ap === 'p') h += 12; if (h < 24 && mi < 60) return `${pad(h)}:${pad(mi)}`; }
  m = s.match(/\b(?:at|time)\s*[:\-]?\s*(\d{1,2})[:.](\d{2})\b/i);
  if (m && +m[1] < 24 && +m[2] < 60) return `${pad(+m[1])}:${m[2]}`;
  return '';
}
const titleCase = s => s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
function parseDetails(raw) {
  const text = raw.replace(/\r/g, '');
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const all = lines.join('\n');
  const out = {};
  let m;

  // Name
  for (const l of lines) {
    m = l.match(/(?:patient'?s?\s*name|pt\.?\s*name|name\s*of\s*(?:the\s*)?patient|\bname)\s*[:.\-=]*\s*(.+)/i);
    if (m) {
      let n = m[1].split(/\s{2,}|\b(?:age|sex|gender|mob|mobile|ph|phone|contact|date|uhid|mrn|reg|id|ipd|opd|s\/o|d\/o|w\/o|c\/o)\b/i)[0];
      n = n.replace(/^(mr|mrs|ms|miss|smt|shri|sri|master|baby)\.?\s+/i, '').replace(/[^A-Za-z .']/g, ' ').replace(/\s+/g, ' ').trim();
      if (n.length >= 2) { out.name = titleCase(n); break; }
    }
  }
  if (!out.name && (m = all.match(/\b(?:Mr|Mrs|Ms|Miss|Smt|Shri|Sri)\.?\s+([A-Za-z][A-Za-z.' ]{1,40})/))) out.name = titleCase(m[1].split(/\s{2,}|\d/)[0].trim());

  // Age
  m = all.match(/\bage\s*(?:\/\s*(?:sex|gender))?\s*[:.\-=]*\s*(\d{1,3})/i) || all.match(/\b(\d{1,3})\s*(?:y|yr|yrs|years?)\b\.?/i) || all.match(/\b(\d{1,2})\s*\/\s*[MF]\b/);
  if (m && +m[1] > 0 && +m[1] < 120) out.age = m[1];

  // Sex
  m = all.match(/\b(?:sex|gender)\s*[:.\-=]*\s*(male|female|m|f)\b/i) || all.match(/\b\d{1,3}\s*(?:y|yrs?|years?)?\.?\s*[\/,|]\s*(male|female|m|f)\b/i) || all.match(/\b(male|female)\b/i);
  if (m) out.sex = /^f/i.test(m[1]) ? 'Female' : 'Male';

  // Mobile
  const digits10 = s => { const d = s.replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
  for (const l of lines) {
    m = l.match(/(?:mob(?:ile)?|ph(?:one)?|contact|cell|tel|whatsapp)\.?\s*(?:no\.?|number|#)?\s*[:.\-=]*\s*(\+?[\d][\d\s\-]{8,16}\d)/i);
    if (m && digits10(m[1])) { out.mobile = digits10(m[1]); break; }
  }
  if (!out.mobile && (m = all.match(/(?:\+?91[\s\-]?)?\b[6-9]\d{4}[\s\-]?\d{5}\b/))) out.mobile = digits10(m[0]);
  if (!out.mobile && (m = all.match(/\b\d{10}\b/))) out.mobile = m[0];

  // Eye — prefer lines that talk about the cataract/surgery
  const reR = /\b(right\s*eye|rt\.?\s*eye|R\/E|RE|OD)\b/, reL = /\b(left\s*eye|lt\.?\s*eye|L\/E|LE|OS)\b/;
  const reRi = /\b(right\s*eye|rt\.?\s*eye)\b/i, reLi = /\b(left\s*eye|lt\.?\s*eye)\b/i;
  const eyeOf = l => (reR.test(l) || reRi.test(l)) && !(reL.test(l) || reLi.test(l)) ? 'Right' : (reL.test(l) || reLi.test(l)) && !(reR.test(l) || reRi.test(l)) ? 'Left' : '';
  const keyLines = lines.filter(l => /cataract|phaco|sics|ecce|iol|surgery|operation|posted|\bsx\b|lens/i.test(l));
  for (const l of keyLines.concat(lines)) { const e = eyeOf(l); if (e) { out.eye = e; break; } }

  // Cataract type
  const CT = [
    [/hyper\s*mature|morgagn/i, 'Hypermature / Morgagnian'], [/brunescent|black\s*cataract/i, 'Brunescent / Black'],
    [/traumatic/i, 'Traumatic'], [/congenital|developmental/i, 'Congenital / Developmental'], [/complicated/i, 'Complicated'],
    [/pseudo\s*exfoliation|\bpxf\b|\bpex\b/i, 'Pseudoexfoliation (PXF)'], [/posterior\s*polar/i, 'Posterior polar'],
    [/(?:\bns\b|nuclear)[^\n]{0,20}(?:\+|and|with)[^\n]{0,10}(?:\bpsc\b|posterior\s*sub)/i, 'Mixed (NS + PSC)'],
    [/\bpsc\b|posterior\s*sub\s*capsular/i, 'Posterior subcapsular (PSC)'], [/cortical/i, 'Cortical'],
    [/\bimsc\b|\bisc\b|immature/i, 'Immature senile cataract'], [/\bmsc\b|\bmature/i, 'Mature senile cataract'],
    [/nuclear|\bns\s*(?:grade|gr\.?)?\s*[1-6iv]+\b|\bns\b/i, 'Nuclear sclerosis (NS)'],
  ];
  for (const [re, label] of CT) if (re.test(all)) {
    out.cataractType = label;
    if (label.startsWith('Nuclear') && (m = all.match(/\bns\s*(?:grade|gr\.?)?\s*([1-6]|i{1,3}|iv|v|vi)\b/i))) out.cataractType = `Nuclear sclerosis (NS) Grade ${m[1].toUpperCase()}`;
    break;
  }

  // Surgery type
  const ST = [[/femto|flacs/i, 'FLACS (Femto laser)'], [/phaco[^\n]{0,15}trab/i, 'Phaco + Trabeculectomy'], [/phaco/i, 'Phacoemulsification'],
    [/\bm\.?\s*sics\b|manual\s*small\s*incision/i, 'MSICS'], [/\bsics\b|small\s*incision/i, 'SICS'], [/\becce\b|extra\s*capsular/i, 'ECCE'], [/\bicce\b|intra\s*capsular/i, 'ICCE']];
  for (const [re, label] of ST) if (re.test(all)) { out.surgeryType = label; break; }

  // IOL
  const IT = [[/toric[^\n]{0,15}multi/i, 'Toric multifocal'], [/toric/i, 'Toric'], [/tri\s*focal/i, 'Trifocal'], [/multi\s*focal/i, 'Multifocal'], [/\bedof\b|extended\s*depth/i, 'EDOF'],
    [/\bsfiol\b|scleral\s*fix/i, 'SFIOL (scleral fixated)'], [/\baciol\b|ac\s*iol|anterior\s*chamber\s*iol/i, 'ACIOL'], [/iris\s*claw/i, 'Iris claw'],
    [/hydrophobic/i, 'Monofocal foldable (hydrophobic)'], [/hydrophilic/i, 'Monofocal foldable (hydrophilic)'], [/\bpmma\b|rigid/i, 'Monofocal PMMA (rigid)'],
    [/foldable/i, 'Monofocal foldable (hydrophobic)'], [/monofocal/i, 'Monofocal foldable (hydrophobic)']];
  for (const [re, label] of IT) if (re.test(all)) { out.iol = label; break; }
  m = all.match(/(?:iol\s*(?:power)?|power|pciol)[^\n\d+\-]{0,12}([+\-]?\s*\d{1,2}(?:\.\d{1,2})?)\s*(?:d\b|dioptre|diopter)?/i) || all.match(/([+\-]?\d{1,2}\.\d{1,2})\s*D\b/);
  if (m) { const v = parseFloat(m[1].replace(/\s/g, '')); if (v >= 5 && v <= 35) out.iolPower = (m[1].trim().startsWith('-') ? '' : '+') + m[1].replace(/\s/g, '').replace(/^\+/, '') + ' D'; }

  // Dates: surgery vs next visit, by the words on the same line (or the line above)
  const SURG = /surgery|operation|\bdos\b|\bsx\b|posted|planned|admission|admit|\bot\b|phaco|sics|cataract/i;
  const VISIT = /review|follow\s*-?\s*up|f\/u|\bfu\b|next\s*visit|revisit|re-?visit|come\s*(?:on|back)|call(?:ed)?\s*(?:on|for)|appointment|appt|check\s*-?up|biometry|fitness/i;
  const NOT = /\bdob\b|birth|reg(?:istration)?\s*date|^date\s*[:.\-]|opd\s*date|visit\s*date\s*[:.\-]/i;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], ctx = (lines[i - 1] || '') + ' ' + l, dt = parseDateStr(l);
    if (!dt) continue;
    if (!out.date && SURG.test(l) && !VISIT.test(l)) { out.date = dt; out.time = parseTimeStr(l) || out.time; }
    else if (!out.v_date && VISIT.test(ctx) && !NOT.test(l)) {
      out.v_date = dt; const t = parseTimeStr(l) || parseTimeStr(lines[i + 1] || ''); if (t) out.v_time = t;
      const pm = l.match(/(?:for|purpose)\s*[:\-]?\s*([A-Za-z][A-Za-z /]{2,30})/i);
      out.v_purpose = pm ? titleCase(pm[1].trim()) : (/biometry/i.test(ctx) ? 'Biometry / IOL calculation' : /fitness/i.test(ctx) ? 'Fitness / physician clearance' : '');
    } else if (!out.date && SURG.test(ctx) && !NOT.test(l) && !VISIT.test(ctx)) { out.date = dt; out.time = parseTimeStr(l) || out.time; }
  }
  if (out.v_date) out.v_phase = out.date && out.v_date > out.date ? 'Post-op' : /post\s*-?\s*op/i.test(all) && !out.date ? 'Post-op' : 'Pre-op';
  Object.keys(out).forEach(k => { if (!out[k]) delete out[k]; });
  return out;
}

function setAiKey(v) {
  v = (v || '').trim();
  if (v && !/^sk-ant-/.test(v)) { toast('That does not look like an Anthropic key (starts with sk-ant-)'); return; }
  if (v) localStorage.setItem(AI_KEY, v); else if (confirm('Remove the AI key from this phone?')) localStorage.removeItem(AI_KEY); else return;
  toast(v ? 'AI reader switched on' : 'AI key removed'); render();
}

// ---------- backup ----------
function backupBanner() {
  if (!db.patients.length) return '';
  const last = db.lastBackup ? Math.round((Date.now() - new Date(db.lastBackup)) / 864e5) : null;
  if (last !== null && last < 7) return '';
  return `<div class="banner">💾 ${last === null ? 'You have not made a backup yet.' : `Last backup was ${last} days ago.`} <a href="#settings">Back up now</a></div>`;
}
function backupView() {
  const nS = db.patients.reduce((a, p) => a + (p.surgeries || []).length, 0), nV = db.patients.reduce((a, p) => a + (p.visits || []).length, 0);
  const k = aiKey();
  return `<div class="card"><h2>🤖 AI reader for handwritten notes</h2>
    <p class="small muted" style="margin-top:0">To read handwritten pages, the app sends the photo to Claude (Anthropic's AI) using your own API key. Only the photo you scan is sent, straight from this phone; your saved records stay on the phone. Each photo costs roughly ₹2–5 of API credit.</p>
    ${k ? `<div class="banner" style="background:#dcfce7;color:#166534">✓ AI reader is on (key ending …${esc(k.slice(-4))})</div>
      <button class="btn danger block" onclick="setAiKey('')">Turn off & remove key</button>`
    : `<ol class="small" style="padding-left:18px;margin:0 0 10px"><li>Go to <b>console.anthropic.com</b>, sign up and add a little credit (Billing).</li><li>Open <b>API Keys</b> → <b>Create Key</b> and copy it.</li><li>Paste it below.</li></ol>
      <label class="f"><span>API key</span><input id="aiKeyIn" type="password" autocomplete="off" placeholder="sk-ant-…"></label>
      <button class="btn block" onclick="setAiKey($('#aiKeyIn').value)">Save key</button>`}
  </div>
  <div class="card"><h2>🔔 Reminders</h2>
    <p class="small muted" style="margin-top:0">Reminders are added to the iPhone Calendar, which alerts you the day before each surgery or visit — even when this app is closed.</p>
    <label class="f"><span>Alert me the day before at</span><input type="time" value="${esc(remindTime())}" onchange="localStorage.setItem(REMIND_KEY, this.value || '09:00'); toast('Reminder time saved')"></label>
    <button class="btn ghost block" onclick="exportReminders(true)">🔔 Add all upcoming to Calendar again</button>
    <p class="small muted" style="margin-bottom:0">Use this after changing the time above. iPhone may show some events twice — delete the old ones in the Calendar app if so.</p>
  </div>
  <div class="card"><h2>📊 Summary</h2><div>${db.patients.length} patients · ${nS} surgeries · ${nV} visits</div>
    <div class="muted small" style="margin-top:6px">Last backup: ${db.lastBackup ? esc(fmtDate(db.lastBackup.slice(0, 10))) : 'never'}</div></div>
  <div class="card"><h2>💾 Save a backup</h2>
    <p class="small muted" style="margin-top:0">All records are stored only on this phone. Save a backup file regularly (e.g. weekly) to Files / iCloud Drive / Google Drive or email it to yourself, so nothing is lost if the phone is changed or reset.</p>
    <button class="btn block" onclick="exportBackup(true)">⬇️ Backup with photos</button>
    <button class="btn ghost block" style="margin-top:8px" onclick="exportBackup(false)">⬇️ Backup without photos (smaller)</button>
    <button class="btn light block" style="margin-top:8px" onclick="exportCsv()">📊 Export to Excel (CSV)</button></div>
  <div class="card"><h2>♻️ Restore from backup</h2>
    <p class="small muted" style="margin-top:0">Choose a backup file. Patients in the file are added; patients that already exist are updated.</p>
    <label class="btn ghost block"><input type="file" accept=".json,application/json" hidden onchange="importBackup(this)">⬆️ Restore backup file</label></div>
  <div class="card small muted"><b>Install on iPhone:</b> open this page in Safari → tap the Share button → <b>Add to Home Screen</b>. Cataract Logs then opens like an app, works offline, and keeps its data safely.</div>`;
}
function download(name, data, type) {
  const blob = new Blob([data], { type }); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
async function shareOrDownload(name, data, type) {
  const file = new File([data], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  download(name, data, type); return true;
}
async function exportBackup(withPhotos) {
  const data = { app: 'Cataract Logs', version: 1, exportedAt: new Date().toISOString(), patients: db.patients, photos: {} };
  if (withPhotos) for (const p of db.patients) for (const id of p.photos || []) { const u = await photoStore.get(id).catch(() => null); if (u) data.photos[id] = u; }
  const ok = await shareOrDownload(`cataract-logs-backup-${todayStr()}.json`, JSON.stringify(data), 'application/json');
  if (ok) { db.lastBackup = new Date().toISOString(); save(); toast('Backup saved'); render(); }
}
async function importBackup(input) {
  const file = input.files[0]; input.value = ''; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.patients)) throw new Error('Not a Cataract Logs backup file');
    if (!confirm(`Restore ${data.patients.length} patients from this backup?`)) return;
    for (const [id, url] of Object.entries(data.photos || {})) await photoStore.put(id, url);
    for (const p of data.patients) { const i = db.patients.findIndex(x => x.id === p.id); if (i >= 0) db.patients[i] = p; else db.patients.push(p); }
    save(); toast('Backup restored'); render();
  } catch (e) { alert('Could not restore: ' + e.message); }
}
function exportCsv() {
  const q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const rows = [['Name', 'Age', 'Sex', 'Mobile', 'Eye', 'Cataract type', 'Surgery type', 'IOL', 'IOL power', 'Surgery date', 'Surgery time', 'Surgery status', 'Visits', 'Notes']];
  for (const p of db.patients) {
    const visits = (p.visits || []).map(v => `${v.date} ${fmtTime(v.time)} ${v.phase} - ${v.purpose} (${v.status})`).join(' | ');
    const ss = (p.surgeries || []).length ? p.surgeries : [{}];
    for (const s of ss) rows.push([p.name, p.age, p.sex, p.mobile, s.eye, s.cataractType, s.surgeryType, s.iol, s.iolPower, s.date, fmtTime(s.time), s.status, visits, p.notes]);
  }
  shareOrDownload(`cataract-logs-${todayStr()}.csv`, '﻿' + rows.map(r => r.map(q).join(',')).join('\n'), 'text/csv');
}

// ---------- start ----------
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
