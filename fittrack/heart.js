/* Fitbit heart rate: Claude reads the two Fitbit workout screenshots (summary + heart-rate zones, the cardio proof) and the whole-day
   heart-rate screenshot, checks they're the right screen and day, and saves the numbers.
   Without an API key the screenshots still count (honour system); nothing is read. */
(function () {
  const L = () => window.LSAPI;

  const SUM_SCHEMA = {
    type: 'object', additionalProperties: false,
    required: ['shot1_ok', 'shot2_ok', 'same_workout', 'date_shown', 'matches_day', 'activity', 'device', 'start_time', 'duration_min', 'calories', 'calories_unit', 'distance', 'distance_unit', 'steps', 'pace', 'pace_unit', 'avg_hr', 'max_hr', 'cardio_load', 'zone_minutes', 'zones', 'zone_bpm', 'curve', 'note'],
    properties: {
      shot1_ok: { type: 'boolean' }, shot2_ok: { type: 'boolean' }, same_workout: { type: 'boolean' },
      date_shown: { type: 'string' }, matches_day: { type: 'string', enum: ['yes', 'no', 'unclear'] },
      activity: { type: 'string' }, device: { type: 'string' }, start_time: { type: 'string' }, duration_min: { type: 'number' },
      calories: { type: 'integer' }, calories_unit: { type: 'string', enum: ['kcal', 'kJ', 'none'] },
      distance: { type: 'number' }, distance_unit: { type: 'string', enum: ['km', 'm', 'mi', 'yd', 'ft', 'none'] }, steps: { type: 'integer' },
      pace: { type: 'string' }, pace_unit: { type: 'string', enum: ['per_km', 'per_mi', 'per_100m', 'kmh', 'mph', 'none'] },
      avg_hr: { type: 'integer' }, max_hr: { type: 'integer' }, cardio_load: { type: 'number' }, zone_minutes: { type: 'integer' },
      zones: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'minutes'], properties: { name: { type: 'string' }, minutes: { type: 'number' } } } },
      zone_bpm: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'from_bpm'], properties: { name: { type: 'string' }, from_bpm: { type: 'integer' } } } },
      curve: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['time', 'bpm'], properties: { time: { type: 'string' }, bpm: { type: 'integer' } } } },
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
  const SUM_SYS = `You read two screenshots of ONE workout from the Fitbit app for a fitness streak app. Both are required.
- Screenshot 1 (shot1_ok) must be the top of a Fitbit exercise page: the activity name with its date and time, and stats such as Duration, Energy burned, Distance, Steps, Pace, Heart rate (avg), Heart rate (max), Cardio load and Zone min.
- Screenshot 2 (shot2_ok) must be the heart-rate zones part of a Fitbit exercise page: the workout's heart-rate graph and/or "Time in each zone" (Light, Moderate, Vigorous, Peak).
A treadmill photo, a gym photo, the Fitbit Today dashboard, a whole-day heart-rate screen, another app or any other image does not count for either. same_workout: false only if the two clearly show different workouts (for example a different time, date or duration).
- date_shown: as printed on screenshot 1 ("Today, 1:23PM" -> "Today"). matches_day: "yes" if it matches the expected date ("Today" counts when the expected date is today, "Yesterday" when it is yesterday), "no" if it clearly shows another date, "unclear" if none.
- Copy every number exactly as printed; use 0 or "" for anything not shown, never guess. activity: the name (e.g. "Treadmill run"). device: as printed (e.g. "Fitbit Air"). start_time: 24-hour HH:MM. duration_min: minutes with seconds as a decimal (21 min 35 secs -> 21.58). calories: the number as printed; calories_unit: kcal (Fitbit's "Cal" or "Calories" are kcal) or kJ. distance: the number exactly as printed and distance_unit its unit (1.72 mi -> 1.72, "mi"); never convert, the app converts. pace: the time exactly as printed without the unit (12'32" /mi -> "12:32", 7:47 /km -> "7:47"; a speed like 8.2 mph -> "8.2") and pace_unit: per_km, per_mi, per_100m, kmh or mph. zone_minutes: the "Zone min" value. zones: each zone in "Time in each zone" with its minutes (include zones with 0). zone_bpm: the bpm where each zone starts if the graph marks them (e.g. Moderate 119, Vigorous 143, Peak 173). curve: read the workout graph about every 2 minutes as {time HH:MM, bpm}.
- note: one short, friendly sentence for the user about the workout, or which screenshot is wrong and why.`;
  const DAY_SYS = `You read a screenshot from the Fitbit app for a fitness streak app. The user must upload the WHOLE-DAY HEART RATE screen (the heart-rate graph across the day, usually with resting heart rate, and often the day's range or zones). An exercise summary, the Today dashboard alone, a sleep screen, a photo or another app does not count.
- is_heart_rate_day: true only if it shows the heart rate across the day.
- date_shown / matches_day: as printed; "yes" if it matches the expected date ("Today" counts when the expected date is today), "no" if it clearly shows another date, "unclear" if none is visible.
- resting_hr, low_hr, high_hr: copy them if printed; otherwise read low and high from the graph's y-axis carefully, and leave resting_hr 0 if it isn't printed.
- curve: read the graph about once an hour as {time "HH:MM" 24-hour, bpm}, only where the line is visible. Estimates from a graph are fine but stay faithful to the axis.
- workout_avg_hr / workout_max_hr: if a workout time window is given, estimate the average and the peak heart rate inside that window from the graph; 0 if no window is given or the window isn't on the graph.
- note: one short, friendly sentence for the user.`;

  const TYPES = [[/run|jog/i, 'Run'], [/treadmill/i, 'Walk + Jog'], [/hik|incline/i, 'Incline walk'], [/walk/i, 'Brisk walk'], [/bik|cycl|spin/i, 'Bike'], [/ellip|cross/i, 'Elliptical'],
    [/row/i, 'Rowing'], [/swim/i, 'Swim'], [/stair|step/i, 'Stairs']];
  // the app is metric: convert whatever units the screenshot shows (miles, yards, feet, mph, kJ)
  const KM = { km: 1, m: 0.001, mi: 1.609344, yd: 0.0009144, ft: 0.0003048 };
  const toKm = (v, u) => (v > 0 ? Math.round(v * (KM[u] || 1) * 1000) / 1000 : 0);
  const kcal = (r) => (r.calories > 0 ? Math.round(r.calories_unit === 'kJ' ? r.calories / 4.184 : r.calories) : 0);
  function paceSec(p, u) {
    const t = String(p || '').trim(); if (!t || u === 'none') return 0;
    if (u === 'kmh' || u === 'mph') { const v = parseFloat(t); return v > 0 ? 3600 / (u === 'mph' ? v * 1.609344 : v) : 0; }
    const m = t.match(/(\d+)\s*(?:'|:|′|m)\s*(\d{1,2})?/); if (!m) return 0;
    const sec = +m[1] * 60 + (+m[2] || 0);
    return Math.round(u === 'per_mi' ? sec / 1.609344 : u === 'per_100m' ? sec * 10 : sec);
  }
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
    if (kind === 'cardio') {
      const A0 = L();
      const b1 = await A0.Photos.get(`${k}:cardio`), b2 = await A0.Photos.get(`${k}:cardio2`);
      if (!b1 || !b2) throw Object.assign(new Error('missing'), { missing: true });
      blob = [b1, b2];
    }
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
        messages: [{ role: 'user', content: Array.isArray(blob)
          ? [{ type: 'text', text: 'Screenshot 1:' }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await A.blobToB64(blob[0]) } },
            { type: 'text', text: 'Screenshot 2:' }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await A.blobToB64(blob[1]) } }, { type: 'text', text }]
          : [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await A.blobToB64(blob) } }, { type: 'text', text }] }],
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
      const okScreen = kind === 'heart' ? r.is_heart_rate_day : r.shot1_ok && r.shot2_ok && r.same_workout !== false;
      if (!okScreen || r.matches_day === 'no') {
        // remove only what's wrong
        const bad = kind === 'heart' ? ['heart'] : r.matches_day === 'no' || r.same_workout === false ? ['cardio', 'cardio2'] : [!r.shot1_ok && 'cardio', !r.shot2_ok && 'cardio2'].filter(Boolean);
        for (const b of bad) await A.removeProof(k, b);
        A.render(); if (A.rerenderAll) A.rerenderAll();
        const why = r.matches_day === 'no' ? `It shows ${A.esc(r.date_shown || 'another day')}, not ${k === A.todayKey() ? 'today' : A.esc(k)}.`
          : kind === 'heart' ? 'It needs to be a screenshot of the whole-day heart-rate screen in the Fitbit app.'
          : r.same_workout === false ? 'The two screenshots are from different workouts.'
          : bad.length === 2 ? 'Neither screenshot is from a Fitbit workout page.' : bad[0] === 'cardio' ? 'Screenshot 1 needs to be the top of the Fitbit workout page (duration, calories, heart rate…).' : 'Screenshot 2 needs to be the heart-rate zones part of the same workout (scroll down to Time in each zone).';
        A.showModal(`<h3>⛔ That doesn't count</h3>
          <p>${A.esc(r.note || '')}</p>
          <p class="muted small">${why}</p>
          <button class="btn primary block" data-act="proof" data-kind="${bad[0]}">Choose another screenshot</button>
          <button class="btn block" data-act="close-modal" style="margin-top:8px">Close</button>`);
        return;
      }
      if (kind === 'heart') {
        d.heart = { rest: r.resting_hr || 0, min: r.low_hr || 0, max: r.high_hr || 0, wAvg: r.workout_avg_hr || 0, wMax: r.workout_max_hr || 0,
          curve: (r.curve || []).filter((x) => /^\d{1,2}:\d{2}$/.test(x.time) && x.bpm > 25 && x.bpm < 230).slice(0, 30), at: Date.now() };
      } else {
        d.cardioHR = { avg: r.avg_hr || 0, max: r.max_hr || 0, activity: r.activity || '', device: r.device || '', start: r.start_time || '', dur: r.duration_min || 0, cal: kcal(r),
          km: toKm(r.distance, r.distance_unit), steps: r.steps || 0, paceSec: paceSec(r.pace, r.pace_unit), pace: '', load: r.cardio_load || 0, azm: r.zone_minutes || 0,
          zones: (r.zones || []).filter((z) => z.name && z.minutes >= 0).slice(0, 6), zoneBpm: (r.zone_bpm || []).slice(0, 6),
          curve: (r.curve || []).filter((x) => /^\d{1,2}:\d{2}$/.test(x.time) && x.bpm > 25 && x.bpm < 230).slice(0, 60), note: r.note || '', at: Date.now() };
        // nothing logged yet: log the workout from the summary
        if (!(d.cardio || []).length && r.duration_min > 0) {
          const type = typeOf(r.activity), min = Math.round(r.duration_min);
          const cal = kcal(r) || A.kcalFor(type, min);
          d.cardio.push({ id: A.uid(), type, min, cal, km: Math.round(toKm(r.distance, r.distance_unit) * 1000) / 1000, est: !kcal(r), at: Date.now(), fitbit: true });
          setTimeout(() => A.toast('🏃', `Logged ${type} · ${min} min · ${cal} kcal from your Fitbit summary`), 1800);
        } else if (r.duration_min > 0) {
          // you logged it yourself: Fitbit's numbers replace yours on the matching entry (the one already corrected,
          // else the closest in minutes). The old numbers are kept for Undo; an undone entry is left alone.
          // only an entry close to Fitbit's time (within 10 min or half the workout), never after you pressed Undo
          const near = (e) => Math.abs(A.num(e.min) - r.duration_min) <= Math.max(10, r.duration_min * 0.5);
          const list = d.cardio.some((e) => e.keep) ? [] : d.cardio.filter((e) => e.fitbit || near(e));
          const best = list.find((e) => e.fitbit) || list.reduce((a2, x) => (a2 && Math.abs(A.num(a2.min) - r.duration_min) <= Math.abs(A.num(x.min) - r.duration_min) ? a2 : x), null);
          if (best) {
            const nv = { min: Math.round(r.duration_min), cal: kcal(r) || A.num(best.cal), km: Math.round(toKm(r.distance, r.distance_unit) * 1000) / 1000 || A.num(best.km) };
            const changed = nv.min !== A.num(best.min) || nv.cal !== A.num(best.cal) || Math.abs(nv.km - A.num(best.km)) > 0.005;
            if (changed) {
              if (!best.prev && !best.fitbit) best.prev = { min: best.min, cal: best.cal, km: best.km || 0, est: !!best.est };
              const was = `${A.num(best.min)} min · ${A.num(best.cal)} kcal${A.num(best.km) ? ' · ' + A.fmtDist(A.num(best.km)) : ''}`;
              Object.assign(best, nv, { est: false, fitbit: true });
              setTimeout(() => A.toast('⌚', `Corrected from Fitbit: ${nv.min} min · ${nv.cal} kcal${nv.km ? ' · ' + A.fmtDist(nv.km) : ''} (was ${was})`), 1800);
            }
          }
        }
      }
      A.save(); A.render(); if (A.rerenderAll) A.rerenderAll();
      const h = d[field];
      A.toast('❤️', kind === 'heart'
        ? (h.rest || h.min ? `Heart rate read: ${h.rest ? `resting ${h.rest}` : `low ${h.min}`}${h.max ? ` · high ${h.max}` : ''}${h.wAvg ? ` · workout ~${h.wAvg}` : ''} bpm` : 'Heart-rate screenshot checked')
        : (h.avg ? `Workout read: ${Math.round(h.dur)} min · ${h.cal} kcal · avg ${h.avg}${h.max ? ` / max ${h.max}` : ''} bpm${h.azm ? ` · ${h.azm} zone min` : ''}` : 'Workout screenshots checked'));
    } catch (err) {
      if (err.missing) return;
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
        if (d.proof && d.proof[kind] && d[f] && d[f].pending) { const b = kind === 'heart' ? await A.Photos.get(`${k}:heart`) : null; if (b || kind === 'cardio') await read(kind, k, b); }
      }
    }
  }
  setTimeout(retry, 4000);
  window.addEventListener('online', () => setTimeout(retry, 1500));

  window.HeartAI = { read, retry, typeOf, _windowOf: windowOf, SUM_SCHEMA, DAY_SCHEMA };
})();
