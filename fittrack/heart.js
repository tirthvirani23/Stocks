/* Fitbit heart rate: Claude reads the Fitbit exercise summary (cardio proof) and the whole-day
   heart-rate screenshot, checks they're the right screen and day, and saves the numbers.
   Without an API key the screenshots still count (honour system); nothing is read. */
(function () {
  const L = () => window.LSAPI;

  const SUM_SCHEMA = {
    type: 'object', additionalProperties: false,
    required: ['is_exercise_summary', 'date_shown', 'matches_day', 'activity', 'start_time', 'duration_min', 'avg_hr', 'max_hr', 'calories', 'distance_km', 'zones', 'note'],
    properties: {
      is_exercise_summary: { type: 'boolean' }, date_shown: { type: 'string' }, matches_day: { type: 'string', enum: ['yes', 'no', 'unclear'] },
      activity: { type: 'string' }, start_time: { type: 'string' }, duration_min: { type: 'number' }, avg_hr: { type: 'integer' }, max_hr: { type: 'integer' },
      calories: { type: 'integer' }, distance_km: { type: 'number' },
      zones: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'minutes'], properties: { name: { type: 'string' }, minutes: { type: 'number' } } } },
      note: { type: 'string' }
    }
  };
  const DAY_SCHEMA = {
    type: 'object', additionalProperties: false,
    required: ['is_heart_rate_day', 'date_shown', 'matches_day', 'resting_hr', 'low_hr', 'high_hr', 'workout_avg_hr', 'workout_max_hr', 'curve', 'note'],
    properties: {
      is_heart_rate_day: { type: 'boolean' }, date_shown: { type: 'string' }, matches_day: { type: 'string', enum: ['yes', 'no', 'unclear'] },
      resting_hr: { type: 'integer' }, low_hr: { type: 'integer' }, high_hr: { type: 'integer' }, workout_avg_hr: { type: 'integer' }, workout_max_hr: { type: 'integer' },
      curve: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['time', 'bpm'], properties: { time: { type: 'string' }, bpm: { type: 'integer' } } } },
      note: { type: 'string' }
    }
  };
  const SUM_SYS = `You read a screenshot from the Fitbit app for a fitness streak app. The user must upload the Fitbit EXERCISE SUMMARY for a cardio workout (the screen for one logged exercise, showing things like duration, average and/or max heart rate, heart-rate zones or zone minutes, calories, distance, often a heart-rate graph). A treadmill photo, a gym photo, the Fitbit Today dashboard, a different app, or any other image is NOT an exercise summary.
- is_exercise_summary: true only if this is a Fitbit (or Google Fitbit/Pixel Watch) exercise summary screen.
- date_shown: the workout date exactly as shown ("" if none). matches_day: "yes" if it matches the expected date (words like "Today" count when the expected date is today; "Yesterday" counts when the expected date is yesterday), "no" if it clearly shows another date, "unclear" if no date is visible.
- Copy numbers exactly as printed. Use 0 (or "" for text) for anything not shown. start_time in 24-hour HH:MM if shown. distance in km (convert miles x 1.609). zones: each heart-rate zone shown with its minutes (for example Fat burn, Cardio, Peak, or Light, Moderate, Vigorous, Peak). Never guess numbers that are not on screen.
- note: one short, friendly sentence for the user (what you saw, or why it doesn't count).`;
  const DAY_SYS = `You read a screenshot from the Fitbit app for a fitness streak app. The user must upload the WHOLE-DAY HEART RATE screen (the heart-rate graph across the day, usually with resting heart rate, and often the day's range or zones). An exercise summary, the Today dashboard alone, a sleep screen, a photo or another app does not count.
- is_heart_rate_day: true only if it shows the heart rate across the day.
- date_shown / matches_day: as printed; "yes" if it matches the expected date ("Today" counts when the expected date is today), "no" if it clearly shows another date, "unclear" if none is visible.
- resting_hr, low_hr, high_hr: copy them if printed; otherwise read low and high from the graph's y-axis carefully, and leave resting_hr 0 if it isn't printed.
- curve: read the graph about once an hour as {time "HH:MM" 24-hour, bpm}, only where the line is visible. Estimates from a graph are fine but stay faithful to the axis.
- workout_avg_hr / workout_max_hr: if a workout time window is given, estimate the average and the peak heart rate inside that window from the graph; 0 if no window is given or the window isn't on the graph.
- note: one short, friendly sentence for the user.`;

  const TYPES = [[/run|jog/i, 'Run'], [/treadmill/i, 'Walk + Jog'], [/hik|incline/i, 'Incline walk'], [/walk/i, 'Brisk walk'], [/bik|cycl|spin/i, 'Bike'], [/ellip|cross/i, 'Elliptical'],
    [/row/i, 'Rowing'], [/swim/i, 'Swim'], [/stair|step/i, 'Stairs']];
  const typeOf = (a) => (TYPES.find((t) => t[0].test(a || '')) || [0, 'Other'])[1];
  const pad = (n) => String(n).padStart(2, '0');
  const hm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  // when the workout happened: Fitbit summary start time, else the logged cardio's time
  function windowOf(k) {
    const d = L().S.days[k]; if (!d) return null;
    const s = d.cardioHR;
    if (s && /^\d{1,2}:\d{2}$/.test(s.start || '') && s.dur) {
      const [h, m] = s.start.split(':').map(Number), e = h * 60 + m + Math.round(s.dur);
      return `${pad(h)}:${pad(m)}–${pad(Math.floor(e / 60) % 24)}:${pad(e % 60)} (from the exercise summary)`;
    }
    const c = (d.cardio || []).filter((x) => x.at && x.min).sort((a, b) => b.min - a.min)[0];
    if (c) return `about ${hm(c.at - c.min * 60000)}–${hm(c.at)} (when the cardio was logged)`;
    return null;
  }

  async function ask(kind, k, blob) {
    const A = L();
    const { default: Anthropic } = await import('./vendor/anthropic.js');
    const client = new Anthropic({ apiKey: A.S.settings.aiKey.trim(), dangerouslyAllowBrowser: true });
    const today = A.todayKey(), win = kind === 'heart' ? windowOf(k) : null;
    const text = `Expected date: ${k}${k === today ? ' (today)' : ''}. Today's date: ${today}.${kind === 'heart' ? `\nWorkout time window: ${win || 'unknown'}` : ''}`;
    let msg;
    try {
      msg = await client.beta.messages.stream({
        model: 'claude-opus-5-5', max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        system: kind === 'heart' ? DAY_SYS : SUM_SYS,
        messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await A.blobToB64(blob) } }, { type: 'text', text }] }],
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: kind === 'heart' ? DAY_SCHEMA : SUM_SCHEMA } }
      }).finalMessage();
    } catch (err) {
      const e = new Error(err && err.message || 'failed');
      e.auth = err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError;
      e.credit = err instanceof Anthropic.BadRequestError && /credit/i.test(err.message);
      throw e;
    }
    if (msg.stop_reason === 'refusal' || msg.stop_reason === 'max_tokens') throw new Error('no answer');
    return JSON.parse(msg.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
  }

  const busy = new Set();
  async function read(kind, k, blob, manual) {
    const A = L(), S = A.S;
    if (!S.settings.aiKey) return;
    const id = kind + k; if (busy.has(id)) return; busy.add(id);
    const d = A.day(k, true), field = kind === 'heart' ? 'heart' : 'cardioHR';
    if (manual) A.toast('🤖', 'Reading your heart rate…');
    try {
      const r = await ask(kind, k, blob);
      const okScreen = kind === 'heart' ? r.is_heart_rate_day : r.is_exercise_summary;
      if (!okScreen || r.matches_day === 'no') {
        const before = A.snapshot && A.snapshot();
        await A.removeProof(k, kind);
        A.render(); if (A.rerenderAll) A.rerenderAll();
        const want = kind === 'heart' ? 'the whole-day heart-rate screen' : 'your Fitbit exercise summary';
        A.showModal(`<h3>⛔ That doesn't count</h3>
          <p>${A.esc(r.note || '')}</p>
          <p class="muted small">${!okScreen ? `It needs to be a screenshot of ${want} in the Fitbit app.` : `It shows ${A.esc(r.date_shown || 'another day')}, not ${k === A.todayKey() ? 'today' : A.esc(k)}.`}</p>
          <button class="btn primary block" data-act="proof" data-kind="${kind}">Choose another screenshot</button>
          <button class="btn block" data-act="close-modal" style="margin-top:8px">Close</button>`);
        void before;
        return;
      }
      if (kind === 'heart') {
        d.heart = { rest: r.resting_hr || 0, min: r.low_hr || 0, max: r.high_hr || 0, wAvg: r.workout_avg_hr || 0, wMax: r.workout_max_hr || 0,
          curve: (r.curve || []).filter((x) => /^\d{1,2}:\d{2}$/.test(x.time) && x.bpm > 25 && x.bpm < 230).slice(0, 30), at: Date.now() };
      } else {
        d.cardioHR = { avg: r.avg_hr || 0, max: r.max_hr || 0, activity: r.activity || '', start: r.start_time || '', dur: r.duration_min || 0, cal: r.calories || 0,
          km: r.distance_km || 0, zones: (r.zones || []).filter((z) => z.name && z.minutes >= 0).slice(0, 6), at: Date.now() };
        // nothing logged yet: log the workout from the summary
        if (!(d.cardio || []).length && r.duration_min > 0) {
          const type = typeOf(r.activity), min = Math.round(r.duration_min);
          const cal = r.calories || A.kcalFor(type, min);
          d.cardio.push({ id: A.uid(), type, min, cal, km: r.distance_km ? Math.round(r.distance_km * 1000) / 1000 : 0, est: !r.calories, at: Date.now(), fitbit: true });
          setTimeout(() => A.toast('🏃', `Logged ${type} · ${min} min · ${cal} kcal from your Fitbit summary`), 1800);
        }
      }
      A.save(); A.render(); if (A.rerenderAll) A.rerenderAll();
      const h = d[field];
      A.toast('❤️', kind === 'heart'
        ? (h.rest || h.min ? `Heart rate read: ${h.rest ? `resting ${h.rest}` : `low ${h.min}`}${h.max ? ` · high ${h.max}` : ''}${h.wAvg ? ` · workout ~${h.wAvg}` : ''} bpm` : 'Heart-rate screenshot checked')
        : (h.avg ? `Workout heart rate: avg ${h.avg}${h.max ? ` · peak ${h.max}` : ''} bpm` : 'Exercise summary checked'));
    } catch (err) {
      d[field] = Object.assign({}, d[field] || {}, { pending: true });
      A.save(); A.render();
      A.toast('⏳', err.auth ? 'Your API key was not accepted (More → 🤖 AI). The screenshot still counts.' : err.credit ? 'Your Anthropic account is out of credit. The screenshot still counts.' : 'Saved. Claude will read the heart rate when you\'re back online.');
    } finally { busy.delete(id); }
  }

  // retry readings that failed (offline) for the last 3 days
  async function retry() {
    const A = L(); if (!A || !A.S.settings.aiKey || !navigator.onLine) return;
    for (let i = 0; i < 3; i++) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      const k = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`, d = A.S.days[k];
      if (!d) continue;
      for (const [kind, f] of [['heart', 'heart'], ['cardio', 'cardioHR']]) {
        if (d.proof && d.proof[kind] && d[f] && d[f].pending) { const b = await A.Photos.get(`${k}:${kind}`); if (b) await read(kind, k, b); }
      }
    }
  }
  setTimeout(retry, 4000);
  window.addEventListener('online', () => setTimeout(retry, 1500));

  window.HeartAI = { read, retry, typeOf, _windowOf: windowOf, SUM_SCHEMA, DAY_SCHEMA };
})();
