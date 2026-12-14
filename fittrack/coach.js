/* Workout coach: talks you through every set.
   It counts reps to the rep tempo (or from phone motion), logs the set, runs the rest
   timer and starts the next set by itself. It pauses when you need to set up a new
   exercise or leave the app, and plays again when you come back. */
(function () {
  const L = () => window.LSAPI;
  const $ = (s, r) => (r || document).querySelector(s);
  let C = null; // the running coach session
  let raf = 0;

  // ---------- helpers ----------
  const ctx = () => {
    const A = L(), w = A.S.workouts[A.plannedWo(C.k)], d = A.day(C.k, true);
    const e = w && w.exercises.find((x) => x.id === C.eid);
    return { A, w, d, e, log: e && d.log[e.id] };
  };
  const unitStep = () => (L().S.settings.unit === 'lb' ? 5 : 2.5);
  const restFor = (e) => { const s = L().S.settings; return e.type === 'compound' ? s.restCompound : s.restIsolation; };
  const nextUndone = (w, d) => w.exercises.find((x) => d.log[x.id] && !L().exDone(d, x));
  const tempoOf = () => { const A = L(); return A.tempoObj() || A.TEMPOS['2-0-1']; };
  const tempoName = () => { const t = L().S.settings.tempo; return t && t !== 'natural' ? t.replace(/-/g, '·') : '2·0·1'; };
  const say = (t, o) => L().say(t, o);
  // a little variety so the coach doesn't sound like a recording
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const spokenSecs = (s) => (s === 60 ? 'one minute' : s === 90 ? 'a minute and a half' : s === 120 ? 'two minutes' : s === 150 ? 'two and a half minutes' : s === 180 ? 'three minutes'
    : s > 60 && s % 60 === 0 ? `${s / 60} minutes` : `${s} seconds`);
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const isHold = () => C.inst && (C.inst.p.hold || C.inst.p.timed);

  // ---------- open / close ----------
  function open(eid) {
    const A = L(), k = A.ui.date, wid = A.plannedWo(k);
    if (!wid) return;
    const w = A.S.workouts[wid], d = A.day(k, true);
    if (A.warmNeeded(k) && !d.warm) {
      if (A.cardioWarm(d)) { d.warm = 'cardio'; A.save(); }
      else { A.ui.coachAfterWarm = eid || null; A.toast('🔥', 'Warm-up first. The coach starts right after it'); A.openRoutine('warm'); return; }
    }
    let e = eid && w.exercises.find((x) => x.id === eid);
    if (!e || !d.log[e.id] || A.exDone(d, e)) e = nextUndone(w, d);
    if (!e) { A.toast('✅', 'Every set is already done'); return; }
    A.unlockAudio(); A.stopTimer(); A.keepAwake(true);
    C = { k, eid: e.id, phase: 'ready', reps: 0, paused: false, pausedMs: 0 };
    mount();
    toReady(true);
    if (L().S.settings.motion) listenMotion(true);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function close(silent) {
    if (!C) return;
    const A = L();
    cancelAnimationFrame(raf); listenMotion(false);
    if (!silent && window.speechSynthesis) speechSynthesis.cancel();
    C = null;
    const n = $('#coach'); if (n) n.remove();
    document.body.classList.remove('coach-on');
    A.keepAwake(false);
    const sheet = $('#sheet');
    if (sheet && !sheet.classList.contains('hidden')) A.renderSheet();
  }

  // ---------- layout ----------
  function mount() {
    let n = $('#coach');
    if (!n) { n = document.createElement('div'); n.id = 'coach'; n.className = 'coach'; document.body.appendChild(n); }
    document.body.classList.add('coach-on');
    n.innerHTML = `<div class="co-top">
        <button class="co-x" data-act="co-close" aria-label="Close coach">✕</button>
        <div class="co-title"><b id="co-name"></b><span id="co-sub"></span></div>
        <button class="co-x" data-act="co-voice" id="co-voice" aria-label="Voice on or off"></button>
      </div>
      <div class="co-dots" id="co-dots"></div>
      <div class="co-fig" id="co-fig"></div>
      <div class="co-main"><div class="co-big" id="co-big"></div><div class="co-lbl" id="co-lbl"></div><div class="co-bar"><i id="co-prog"></i></div></div>
      <div class="co-cue" id="co-cue"></div>
      <div class="co-panel" id="co-panel"></div>`;
    paintVoice();
  }
  function paintVoice() { const b = $('#co-voice'); if (b) b.textContent = L().S.settings.voice === false ? '🔇' : '🔊'; }
  function figure() {
    const { A, w, e } = ctx(), box = $('#co-fig');
    if (!box || !e) return;
    const anim = A.animFor(e);
    if (C.figFor === e.id + anim && C.inst) return;
    box.innerHTML = '';
    box.dataset.anim = anim;
    const svg = ExAnim.create(anim, w.color, undefined, { rotate: true });
    box.appendChild(svg); ExAnim.enableRotate(box);
    C.inst = svg.__ex; C.inst.setTempo(tempoOf()); C.inst.offset = 0;
    C.figFor = e.id + anim;
  }
  function header() {
    const { e, log } = ctx();
    $('#co-name').textContent = e.name;
    const si = C.si != null ? C.si : log.sets.findIndex((s) => !s.done);
    $('#co-sub').textContent = `Set ${Math.min(si + 1, log.sets.length)} of ${log.sets.length} · ${e.repMin}–${e.repMax} ${isHold() ? 's' : 'reps'}`;
    $('#co-dots').innerHTML = log.sets.map((s, i) => `<i class="${s.done ? 'on' : i === si ? 'cur' : ''}"></i>`).join('');
  }
  const big = (v, lbl) => { $('#co-big').textContent = v; $('#co-lbl').textContent = lbl || ''; };
  const cue = (h) => { $('#co-cue').innerHTML = h || ''; };
  const prog = (f) => { const p = $('#co-prog'); if (p) p.style.width = Math.max(0, Math.min(1, f)) * 100 + '%'; };

  // ---------- phases ----------
  // ready: paused for set-up (new exercise, or after you were away). You start the set.
  function toReady(first) {
    const { A, e, log } = ctx();
    C.phase = 'ready'; C.paused = false;
    C.si = log.sets.findIndex((s) => !s.done);
    const s = log.sets[C.si];
    figure(); header();
    C.inst.paused = false;
    C.w = s.w === '' || s.w == null || A.isBW(e.name) ? '' : Number(s.w);
    C.target = Number(s.r) || e.repMax;
    big(isHold() ? fmt(C.target) : String(C.target), isHold() ? 'hold' : 'target reps');
    prog(0);
    cue(`Set up for <b>${A.esc(e.name)}</b>, then start.`);
    panelReady();
    const total = log.sets.length;
    if (C.newEx) say(`${pick(['Nice work.', 'Good job.', 'Great.', 'Well done.'])} Next up, ${e.name}. Take your time to set up, then tap start.`);
    else if (first) say(`${e.name}. Set ${C.si + 1} of ${total}. Get set up, and tap start when you're ready.`);
    C.newEx = false;
  }
  function panelReady() {
    const u = L().S.settings.unit, mode = L().S.settings.motion && !isHold() ? 'Counting from phone motion' : isHold() ? 'Timing your hold' : `Counting to a ${tempoName()} tempo`;
    const bw = L().isBW(ctx().e.name);
    $('#co-panel').innerHTML = `<div class="co-adj">
        ${bw ? '<div><label>Weight</label><div class="muted small" style="padding:10px 0">Bodyweight</div></div>' : `<div><label>Weight (${u})</label><div class="stepper"><button data-act="co-w" data-v="-1">−</button><b id="co-w">${C.w === '' ? '—' : C.w}</b><button data-act="co-w" data-v="1">+</button></div></div>`}
        <div><label>${isHold() ? 'Seconds' : 'Reps'}</label><div class="stepper"><button data-act="co-r" data-v="-1">−</button><b id="co-r">${C.target}</b><button data-act="co-r" data-v="1">+</button></div></div>
      </div>
      <button class="btn primary block co-start" data-act="co-start">▶ Start set ${C.si + 1}</button>
      <div class="co-row"><span class="muted tiny">${mode}</span><button class="btn sm" data-act="co-skip">Skip exercise ›</button></div>`;
  }
  // 5-second count-in: the number shows each second; the voice says 3, 2, 1 so you hear the start
  const COUNT = 5, WORDS = { 3: 'Three', 2: 'Two', 1: 'One' };
  function countIn() {
    C.phase = 'count'; C.goAt = Date.now() + COUNT * 1000; C.lastSay = COUNT;
    say(`Set ${C.si + 1}. ${pick(['Get ready.', 'Get into position.', 'Brace yourself.', 'Get set.'])}`);
    C.inst.paused = true; C.inst.scrub(0);
    cue('Get ready');
    $('#co-panel').innerHTML = `<button class="btn block" data-act="co-pause">⏸ Pause</button>`;
  }
  function startSet() {
    const { A, e } = ctx();
    C.phase = 'set'; C.paused = false; C.pausedMs = 0; C.t0 = Date.now(); C.reps = 0; C.autoReps = 0; C.lastCue = '';
    C.mode = isHold() ? 'hold' : A.S.settings.motion && C.motionOK !== false ? 'motion' : 'tempo';
    C.lastMove = Date.now(); C.lastRep = 0; C.v = 0; C.armed = 0; C.g = null; C.ema = 0;
    C.inst.paused = C.mode === 'tempo';
    if (C.mode === 'motion') listenMotion(true);
    C.inst.clock = 0;
    say(pick(['Go!', 'Go!', "Let's go!", 'Begin.']), { rate: 1 });
    big(C.mode === 'hold' ? '0:00' : '0', C.mode === 'hold' ? `of ${fmt(C.target)}` : `of ${C.target} reps`);
    panelSet();
    if (C.mode === 'motion') cue('Move with the phone. The set ends when you stop for 5 seconds.');
    void e;
  }
  function panelSet() {
    const hold = C.mode === 'hold';
    $('#co-panel').innerHTML = `<div class="co-ctl">
        ${hold ? '' : `<button class="btn" data-act="co-rep" data-v="-1">−1</button>`}
        <button class="btn" data-act="co-pause">${C.paused ? '▶ Resume' : '⏸ Pause'}</button>
        ${hold ? '' : `<button class="btn" data-act="co-rep" data-v="1">+1</button>`}
      </div>
      <button class="btn primary block" data-act="co-done">✓ Done with this set</button>`;
  }
  function onRep() {
    const n = C.reps, left = C.target - n;
    L().tick(left <= 0 ? 990 : 760);
    big(String(n), `of ${C.target} reps`); prog(n / C.target);
    if (left === 2) say(`${n}. Two more.`);
    else if (left === 1) say(`${n}. ${pick(['Last one. Make it count.', 'Last one!', 'One more. Strong finish.'])}`);
    else if (C.target >= 8 && n === Math.floor(C.target / 2)) say(`${n}. ${pick(['Halfway.', 'Halfway there.', 'Nice and steady.', 'Good pace.'])}`);
    else if (left <= 0 && C.mode === 'tempo') return finishSet();
    else say(String(n), { rate: 1.15 });
  }
  // log the set into the workout and move on
  function finishSet() {
    const { A, w, d, e, log } = ctx();
    const s = log.sets[C.si]; if (!s) return;
    const wasDone = A.exDone(d, e);
    const val = C.mode === 'hold' ? Math.max(1, Math.round((Date.now() - C.t0 - C.pausedMs) / 1000)) : Math.max(0, C.reps);
    s.w = C.w === '' ? s.w : C.w; s.r = String(val || C.target); s.done = true;
    C.doneEid = e.id; C.doneSi = C.si; // for "how did that feel?" during the rest
    if (!A.exDone(d, e) && d.finished) d.finished = false;
    C.inst.paused = false;
    const allDone = A.liftProgress(C.k).finished;
    if (allDone) {
      say(pick(['That was your last set. Brilliant work. Time to stretch.', 'And that is the workout done. Great job. Now a quick stretch.']));
      close(true);
      A.afterSetChange(e, wasDone);
      return;
    }
    A.afterSetChange(e, wasDone);
    const more = log.sets.some((x) => !x.done);
    const nx = more ? e : nextUndone(w, d);
    if (!nx) { close(true); return; }
    rest(restFor(e), nx.id !== e.id, nx);
  }
  function rest(sec, newEx, nx) {
    const { A } = ctx();
    C.phase = 'rest'; C.paused = false; C.restTotal = sec; C.restEnd = Date.now() + sec * 1000; C.said = {};
    C.nextEx = newEx ? nx.id : null;
    if (!newEx) C.si = ctx().log.sets.findIndex((x) => !x.done);
    header();
    const nl = newEx ? `Next: <b>${A.esc(nx.name)}</b>` : `Next: <b>set ${C.si + 1}</b>${C.w !== '' ? ` · ${C.w} ${A.S.settings.unit}` : ''} × ${C.target}`;
    cue(nl);
    say(`${C.lead || pick(['Good set.', 'Nice set.', 'Strong set.', 'Well done.', 'Great work.'])} Rest ${spokenSecs(sec)}.`);
    C.lead = null;
    panelRest();
  }
  function panelRest() {
    const ls = C.doneEid && ctx().d.log[C.doneEid], f = ls && ls.sets[C.doneSi] && ls.sets[C.doneSi].f;
    $('#co-panel').innerHTML = `<div class="co-feel"><span>How was that set?</span>${[['e', '😌', 'Easy'], ['g', '👍', 'Good'], ['h', '🥵', 'Hard']].map(([v, ic, l]) => `<button class="${f === v ? 'on' : ''}" data-act="co-feel" data-v="${v}">${ic} ${l}</button>`).join('')}</div>
      <div class="co-ctl">
        <button class="btn" data-act="co-restadd" data-v="-15">−15</button>
        <button class="btn" data-act="co-pause">${C.paused ? '▶ Resume' : '⏸ Pause'}</button>
        <button class="btn" data-act="co-restadd" data-v="15">+15</button>
      </div>
      <button class="btn primary block" data-act="co-restskip">Skip rest ›</button>`;
  }
  function restOver(away) {
    if (C.nextEx) { C.eid = C.nextEx; C.nextEx = null; C.newEx = true; return toReady(); }
    if (away) { say("Welcome back. Tap start when you're ready."); return toReady(); }
    const { log } = ctx();
    C.si = log.sets.findIndex((s) => !s.done);
    header(); countIn();
  }
  function pause(on) {
    if (!C || (C.phase !== 'set' && C.phase !== 'rest' && C.phase !== 'count')) return;
    if (on === C.paused) return;
    C.paused = on;
    if (C.phase === 'count') { if (on) { C.phase = 'ready'; toReady(); } return; }
    if (C.phase === 'set') {
      if (on) C.pauseAt = Date.now(); else C.pausedMs += Date.now() - C.pauseAt;
      if (C.mode !== 'tempo') C.inst.paused = on;
      panelSet();
    } else {
      if (on) C.restLeft = C.restEnd - Date.now(); else C.restEnd = Date.now() + C.restLeft;
      panelRest();
    }
    if (on) { big('II', 'paused'); say('Paused.'); } else say(pick(['And go.', "Let's go."]));
  }

  // ---------- the clock ----------
  function frame() {
    if (!C) return;
    const now = Date.now();
    if (C.phase === 'count') {
      const left = Math.ceil((C.goAt - now) / 1000);
      if (left !== C.lastSay) { C.lastSay = left; if (left > 0) { L().tick(600); if (WORDS[left]) say(WORDS[left], { rate: 1 }); } }
      big(left > 0 ? String(left) : 'GO', 'get ready');
      if (now >= C.goAt) startSet();
    } else if (C.phase === 'set' && !C.paused) {
      const el = now - C.t0 - C.pausedMs;
      if (C.mode === 'tempo') {
        const cyc = C.inst.cycleMs();
        C.inst.draw(C.inst.tAt(el));
        const n = Math.floor(el / cyc);
        if (n > C.autoReps) { C.autoReps = n; C.reps++; onRep(); if (!C || C.phase !== 'set') return schedule(); }
        const T = C.inst.tempo, x = (el % cyc) / 1000;
        let c;
        if (C.inst.p.cyc || !T) c = 'Keep a steady rhythm';
        else if (x < T.top) c = 'Ready';
        else if (x < T.top + T.e) c = `Slow and controlled · ${Math.ceil(T.top + T.e - x)}`;
        else if (x < T.top + T.e + T.p) c = 'Pause';
        else c = 'Drive!';
        if (c !== C.lastCue) { C.lastCue = c; cue(`<b class="co-phase">${c}</b>`); }
        prog((C.reps + (el % cyc) / cyc) / C.target);
      } else if (C.mode === 'hold') {
        const sec = Math.floor(el / 1000), left = C.target - sec;
        big(fmt(sec), `of ${fmt(C.target)}`); prog(sec / C.target);
        if (sec !== C.lastSec) {
          C.lastSec = sec;
          if (left === 10 && C.target >= 20) say(pick(['Ten seconds left. Hold it.', 'Ten more seconds.']));
          else if (left > 0 && left <= 3) L().tick(700);
        }
        if (left <= 0) { C.lead = pick(['Time. Well held.', 'Time! Great hold.']); finishSet(); }
      } else {
        // motion: the set ends after 5 s without moving (or 2.5 s once the target is reached)
        const still = now - C.lastMove;
        if (C.reps > 0 && (still > 5000 || (C.reps >= C.target && still > 2500))) { C.lead = `${C.reps} reps. Nice.`; finishSet(); }
      }
    } else if (C.phase === 'rest' && !C.paused) {
      const left = Math.max(0, Math.ceil((C.restEnd - now) / 1000));
      big(fmt(left), 'rest'); prog(1 - left / C.restTotal);
      if (left === 10 && C.restTotal > 20 && !C.said[10]) { C.said[10] = 1; say(pick(['Ten seconds. Get ready.', 'Ten seconds left.'])); }
      if (left <= 3 && left > 0 && !C.said[left]) { C.said[left] = 1; L().tick(600); }
      if (now >= C.restEnd) restOver(false);
    }
    schedule();
  }
  function schedule() { if (C) raf = requestAnimationFrame(frame); }

  // ---------- phone motion (beta) ----------
  // Vertical acceleration is integrated into a leaky velocity; one down-then-up swing = one rep.
  function onMotion(ev) {
    if (!C || C.phase !== 'set' || C.paused || C.mode !== 'motion') return;
    const g0 = ev.accelerationIncludingGravity;
    if (!g0 || g0.x == null) return;
    const dt = Math.min(0.1, (ev.interval > 1 ? ev.interval / 1000 : ev.interval) || 1 / 60);
    const gv = [g0.x || 0, g0.y || 0, g0.z || 0];
    C.g = C.g ? C.g.map((v, i) => v * 0.92 + gv[i] * 0.08) : gv.slice();
    const gm = Math.hypot(...C.g) || 9.8;
    const lin = ev.acceleration && ev.acceleration.x != null ? [ev.acceleration.x, ev.acceleration.y, ev.acceleration.z] : gv.map((v, i) => v - C.g[i]);
    const av = (lin[0] * C.g[0] + lin[1] * C.g[1] + lin[2] * C.g[2]) / gm;
    C.v = C.v * 0.97 + av * dt;
    C.ema = C.ema * 0.9 + Math.abs(av) * 0.1;
    const now = Date.now();
    if (C.ema > 0.25) C.lastMove = now;
    const thr = 0.09;
    if (C.v < -thr) C.armed = -1;
    else if (C.v > thr && C.armed === -1) {
      C.armed = 1;
      if (now - C.lastRep > 900) { C.lastRep = now; C.reps++; onRep(); }
    }
  }
  function listenMotion(on) {
    window.removeEventListener('devicemotion', onMotion);
    if (on && 'DeviceMotionEvent' in window) window.addEventListener('devicemotion', onMotion);
  }
  async function askMotion() {
    const A = L();
    if (!('DeviceMotionEvent' in window)) { A.S.settings.motion = false; A.save(); A.render(); A.toast('📳', 'This phone does not share motion. The coach will count to the tempo'); return false; }
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      try {
        const r = await DeviceMotionEvent.requestPermission();
        if (r !== 'granted') { A.S.settings.motion = false; A.save(); A.render(); A.toast('📳', 'Motion access was not allowed. The coach will count to the tempo'); return false; }
      } catch (e) { return false; }
    }
    return true;
  }

  // ---------- buttons ----------
  document.addEventListener('click', async (ev) => {
    const t = ev.target.closest('[data-act^="co-"]');
    if (!t || !C) return;
    const a = t.dataset.act, A = L();
    switch (a) {
      case 'co-close':
        if (C.phase === 'set' && !confirm('Stop the coach? This set is not logged yet.')) break;
        close(); break;
      case 'co-voice': A.S.settings.voice = A.S.settings.voice === false; A.save(); paintVoice(); if (A.S.settings.voice !== false) say('Voice on'); else if (window.speechSynthesis) speechSynthesis.cancel(); break;
      case 'co-w': { const st = unitStep(); C.w = Math.max(0, Math.round(((C.w === '' ? 0 : C.w) + +t.dataset.v * st) * 10) / 10); $('#co-w').textContent = C.w || '—'; if (!C.w) C.w = ''; break; }
      case 'co-r': {
        const step = isHold() ? 5 : 1;
        C.target = Math.max(1, C.target + +t.dataset.v * step); $('#co-r').textContent = C.target;
        big(isHold() ? fmt(C.target) : String(C.target), isHold() ? 'hold' : 'target reps'); break;
      }
      case 'co-start':
        A.unlockAudio();
        if (A.S.settings.motion && !isHold()) C.motionOK = await askMotion();
        countIn(); break;
      case 'co-feel': A.setFeel(C.doneEid, C.doneSi, t.dataset.v); panelRest(); break;
      case 'co-skip': {
        const { w, d, e } = ctx();
        const i = w.exercises.indexOf(e);
        const nx = w.exercises.slice(i + 1).concat(w.exercises.slice(0, i)).find((x) => d.log[x.id] && !A.exDone(d, x));
        if (!nx) { A.toast('🏁', 'No other exercise left'); break; }
        C.eid = nx.id; C.newEx = true; toReady(); break;
      }
      case 'co-pause': pause(!C.paused); break;
      case 'co-rep': C.reps = Math.max(0, C.reps + +t.dataset.v); big(String(C.reps), `of ${C.target} reps`); prog(C.reps / C.target); if (C.reps >= C.target && C.mode === 'tempo' && +t.dataset.v > 0) finishSet(); break;
      case 'co-done': if (C.mode === 'tempo' && !C.reps) C.reps = Math.min(C.target, C.autoReps || 0) || C.target; finishSet(); break;
      case 'co-restadd': C.restEnd += +t.dataset.v * 1000; C.restTotal = Math.max(C.restTotal, Math.ceil((C.restEnd - Date.now()) / 1000)); if (C.paused) C.restLeft += +t.dataset.v * 1000; break;
      case 'co-restskip': restOver(false); break;
    }
  });

  // leaving the app pauses a set; rest keeps counting, and if it ran out you get a ready screen
  document.addEventListener('visibilitychange', () => {
    if (!C) return;
    if (document.visibilityState === 'hidden') {
      C.away = Date.now();
      if (C.phase === 'set') pause(true);
      if (C.phase === 'count') { C.phase = 'ready'; toReady(); }
    } else {
      L().keepAwake(true);
      if (C.phase === 'rest' && !C.paused && Date.now() >= C.restEnd) restOver(true);
      C.away = null;
    }
  });

  window.Coach = { open, close, askMotion, get state() { return C; }, _motion: onMotion };
})();
