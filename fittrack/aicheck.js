/* AI workout check: Claude reads one workout (plus your other workouts and recent lifts)
   and suggests a better exercise order and other changes. You tick what you want, apply it,
   and can undo. Uses the same Anthropic key as the AI proof check (More → AI). */
(function () {
  const L = () => window.LSAPI;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const st = { wo: null, res: null, sig: null, busy: false, undo: null };

  const SYSTEM = `You are an experienced strength coach reviewing one gym workout inside a workout-tracking app. The user wants practical, specific feedback they can apply with one tap.

Look at:
- Units: metric only (kg and g for weight, km, m and cm for distance). Never use lb, oz, miles, feet or inches.
- Dumbbell weights are for ONE dumbbell (e.g. 20 kg means a 20 kg dumbbell in each hand). Suggest dumbbell weights the same way.
- Bodyweight moves (crunches, leg raises, planks, push-ups and similar) have no weight: reps only. Never suggest adding weight to them unless you suggest a weighted or cable version.
- Exercise order: big compound lifts and the hardest moves first while fresh; heavy free weights before machines and isolation; core and calves usually last; avoid pre-tiring a muscle right before its main lift (for example triceps isolation before a press); alternate muscle groups where it helps. Only propose a new order if it is a real improvement.
- Balance: push vs pull, front vs back, quads vs hamstrings/glutes, missing muscles for the stated focus, too much overlap.
- Volume and reps: total hard sets for the session (roughly 12-25 for most people), sets per muscle, rep ranges that fit the exercise (lower for heavy compounds, higher for isolation and core), and whether it fits about 45-75 minutes.
- Exercise choice: redundant near-duplicates, risky or very technical picks, and better options.
- The rest of the user's week: do not suggest adding what another workout already covers well unless it is clearly missing here.

Rules:
- Exercises are numbered from 1 in the order given. "target" always uses these original numbers.
- Give at most 6 change suggestions, most useful first. Do not suggest changes just to have something to say; if the workout is good, say so and give few or none.
- kind "swap": replace exercise number target with a new exercise. kind "remove": drop exercise target. kind "add": add a new exercise placed right after original exercise target (0 = at the end). kind "sets_reps": change sets and reps of exercise target. kind "tip": advice that changes nothing in the list (technique, rest, supersets, progression); target 0.
- For swap and add, use an exercise name copied exactly from the library list when one fits. Fill sets, rep_min and rep_max with sensible numbers and type with compound or isolation. For sets_reps fill the new numbers. For remove and tip use name "" and zeros.
- order.new_order lists every original exercise number exactly once in the better order. If order should not change, set change false and new_order to the current order.
- Write for a regular gym-goer: short, plain sentences, no jargon, no emoji. "title" is a few words, "why" is one sentence. The summary is one or two sentences.`;

  const SCHEMA = {
    type: 'object', additionalProperties: false,
    required: ['verdict', 'summary', 'order', 'suggestions'],
    properties: {
      verdict: { type: 'string', enum: ['great', 'good', 'needs_work'] },
      summary: { type: 'string' },
      order: { type: 'object', additionalProperties: false, required: ['change', 'new_order', 'why'],
        properties: { change: { type: 'boolean' }, new_order: { type: 'array', items: { type: 'integer' } }, why: { type: 'string' } } },
      suggestions: { type: 'array', items: { type: 'object', additionalProperties: false,
        required: ['kind', 'title', 'why', 'target', 'name', 'sets', 'rep_min', 'rep_max', 'type'],
        properties: {
          kind: { type: 'string', enum: ['swap', 'remove', 'add', 'sets_reps', 'tip'] },
          title: { type: 'string' }, why: { type: 'string' }, target: { type: 'integer' }, name: { type: 'string' },
          sets: { type: 'integer' }, rep_min: { type: 'integer' }, rep_max: { type: 'integer' },
          type: { type: 'string', enum: ['compound', 'isolation'] }
        } } }
    }
  };

  const sigOf = (w) => w.exercises.map((e) => `${e.name}|${e.sets}|${e.repMin}|${e.repMax}`).join(';');
  const groupOf = (name) => { const x = window.ExLib && ExLib.find(name); return x ? x.group : ''; };

  function bestRecent(name) {
    const h = (L().S.hist || {})[L().exKey(name)] || [];
    if (!h.length) return '';
    const last = h[h.length - 1], unit = L().S.settings.unit || 'kg';
    const top = (last.sets || []).reduce((b, s) => (+s.w || 0) > (+b.w || 0) ? s : b, { w: 0, r: 0 });
    return `${h.length} sessions logged, last ${last.d}: ${top.w ? `${top.w} ${unit} × ${top.r}` : `${(last.sets[0] || {}).r || 0} reps`}`;
  }

  function prompt(w) {
    const A = L(), S = A.S;
    const lines = w.exercises.map((e, i) => {
      const g = groupOf(e.name), h = bestRecent(e.name);
      return `${i + 1}. ${e.name} — ${e.sets} sets × ${e.repMin}-${e.repMax} reps, ${e.type}${g ? `, ${g}` : ''}${h ? ` (${h})` : ''}`;
    }).join('\n');
    const days = [1, 2, 3, 4, 5, 6, 0].map((dw) => { const id = S.schedule[dw]; return `${A.DAYS[dw].slice(0, 3)}: ${id && S.workouts[id] ? S.workouts[id].name : 'Rest'}`; }).join(', ');
    const others = S.order.filter((id) => id !== w.id && S.workouts[id]).map((id) => {
      const o = S.workouts[id];
      return `- ${o.name}${o.subtitle ? ` (${o.subtitle})` : ''}: ${o.exercises.map((e) => `${e.name} ${e.sets}×${e.repMin}-${e.repMax}`).join(', ') || 'empty'}`;
    }).join('\n');
    const lib = {};
    for (const x of (window.ExLib ? ExLib.list : [])) (lib[x.group] = lib[x.group] || []).push(x.name);
    const libTxt = Object.entries(lib).map(([g, ns]) => `${g}: ${ns.join(', ')}`).join('\n');
    const bw = S.settings.bodyWeight ? `${S.settings.bodyWeight} kg` : 'not set';
    return `Workout to review: "${w.name}"${w.subtitle ? `, focus: ${w.subtitle}` : ''}
${lines || '(no exercises yet)'}

Rest between sets in the app: ${S.settings.restCompound}s compound, ${S.settings.restIsolation}s isolation. Bodyweight: ${bw}.
Weekly schedule: ${days}
The user's other workouts:
${others || '(none)'}

Exercise library (prefer these exact names):
${libTxt}`;
  }

  async function ask(w) {
    const A = L();
    const { default: Anthropic } = await import('./vendor/anthropic.js');
    const client = new Anthropic({ apiKey: A.S.settings.aiKey.trim(), dangerouslyAllowBrowser: true });
    let msg;
    try {
      msg = await client.beta.messages.stream({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: SYSTEM,
        messages: [{ role: 'user', content: prompt(w) }],
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } }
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
    if (msg.stop_reason === 'refusal') throw new Error('Claude could not review this workout. Try again.');
    if (msg.stop_reason === 'max_tokens') throw new Error('The answer was cut off. Try again.');
    const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    try { return clean(JSON.parse(text), w.exercises.length); } catch (x) { throw new Error("Could not read Claude's answer. Try again."); }
  }

  // keep only suggestions the app can apply safely
  function clean(r, n) {
    const ok = (t) => Number.isInteger(t) && t >= 1 && t <= n;
    const seen = new Set();
    r.suggestions = (r.suggestions || []).filter((s) => {
      if (s.kind === 'tip') return !!s.title;
      if (s.kind === 'add') { s.target = ok(s.target) ? s.target : 0; return !!s.name.trim(); }
      if (!ok(s.target)) return false;
      if (s.kind === 'swap' && !s.name.trim()) return false;
      if (s.kind !== 'sets_reps' && s.kind !== 'add') { if (seen.has(s.target)) return false; seen.add(s.target); }
      return true;
    }).map((s) => {
      const lib = s.name && window.ExLib ? ExLib.find(s.name) : null;
      if (lib) s.name = lib.name;
      s.sets = Math.min(8, Math.max(1, s.sets || (lib && lib.sets) || 3));
      s.rep_min = Math.max(1, s.rep_min || (lib && lib.repMin) || 8);
      s.rep_max = Math.max(s.rep_min, s.rep_max || (lib && lib.repMax) || s.rep_min);
      return s;
    });
    const o = r.order || {}, no = (o.new_order || []).filter(ok);
    const perm = no.length === n && new Set(no).size === n;
    r.order = { change: !!o.change && perm && no.some((x, i) => x !== i + 1), new_order: perm ? no : [...Array(n).keys()].map((i) => i + 1), why: o.why || '' };
    return r;
  }

  // ---------- UI ----------
  const KIND = { swap: ['⇄', 'Swap'], remove: ['✕', 'Remove'], add: ['＋', 'Add'], sets_reps: ['🔢', 'Sets & reps'], tip: ['💡', 'Tip'] };
  const VERD = { great: ['🌟', 'Great workout'], good: ['👍', 'Good, with tweaks'], needs_work: ['🛠️', 'Needs some work'] };

  function check(woId, force) {
    const A = L(), w = A.S.workouts[woId];
    if (!w) return;
    if (!A.S.settings.aiKey) {
      A.showModal(`<h3>🤖 AI workout check</h3>
        <p class="muted" style="line-height:1.5">Claude can check any workout and suggest a better order and other changes, which you can apply with one tap. It needs your own Anthropic API key. Add it under <b>More → AI</b>. The key stays on this phone; each check costs a few cents.</p>
        <button class="btn primary block" data-act="aic-key">Add my key</button>
        <button class="btn block" data-act="close-modal" style="margin-top:8px">Not now</button>`);
      return;
    }
    if (!w.exercises.length) { A.toast('🏋️', 'Add some exercises first'); return; }
    const sig = sigOf(w);
    if (!force && w.aiReview && w.aiReview.sig === sig) { st.wo = woId; st.res = w.aiReview.res; st.sig = sig; show(); return; }
    if (st.busy) return;
    st.busy = true; st.wo = woId;
    A.showModal(`<div class="aic-wait"><div class="aic-spin"></div><h3>🤖 Checking ${A.esc(w.name)}…</h3>
      <p class="muted small">Claude is looking at the order, balance, sets and reps. This takes about 20–40 seconds.</p></div>`);
    ask(w).then((res) => {
      st.busy = false; st.res = res; st.sig = sig;
      w.aiReview = { at: Date.now(), sig, res }; A.save();
      if (st.wo === woId) show();
      A.render();
    }).catch((err) => {
      st.busy = false;
      A.showModal(`<h3>🤖 Check not finished</h3><p>${A.esc(err.message)}</p>
        <button class="btn primary block" data-act="aic-run" data-wo="${woId}">Try again</button>
        <button class="btn block" data-act="close-modal" style="margin-top:8px">Close</button>`);
    });
  }

  function exLabel(e) { return `${e.name} <span class="muted">${e.sets}×${e.repMin}–${e.repMax}</span>`; }

  function show() {
    const A = L(), w = A.S.workouts[st.wo], r = st.res;
    if (!w || !r) return;
    const esc = A.esc, xs = w.exercises, v = VERD[r.verdict] || VERD.good;
    const changes = r.suggestions.map((s, i) => [s, i]).filter(([s]) => s.kind !== 'tip');
    const tips = r.suggestions.filter((s) => s.kind === 'tip');
    const what = (s) => {
      const e = xs[s.target - 1];
      if (s.kind === 'swap') return `${esc(e.name)} → <b>${esc(s.name)}</b> <span class="muted">${s.sets}×${s.rep_min}–${s.rep_max}</span>`;
      if (s.kind === 'remove') return `Remove <b>${esc(e.name)}</b>`;
      if (s.kind === 'add') return `Add <b>${esc(s.name)}</b> <span class="muted">${s.sets}×${s.rep_min}–${s.rep_max}${s.target ? ` · after ${esc(xs[s.target - 1].name)}` : ' · at the end'}</span>`;
      return `<b>${esc(e.name)}</b>: ${e.sets}×${e.repMin}–${e.repMax} → <b>${s.sets}×${s.rep_min}–${s.rep_max}</b>`;
    };
    const box = (on, act, i) => `<button class="check aic-box ${on ? 'on' : ''}" data-act="${act}" ${i !== undefined ? `data-i="${i}"` : ''} aria-label="Use this">${A.CHECK_SVG}</button>`;
    const ago = w.aiReview && w.aiReview.sig === st.sig ? Math.round((Date.now() - w.aiReview.at) / 60000) : 0;
    A.showModal(`<h3>🤖 AI check · ${esc(w.name)}</h3>
      <div class="aic-verd aic-${r.verdict}">${v[0]} ${v[1]}</div>
      <p style="line-height:1.5;margin:8px 0 12px">${esc(r.summary)}</p>
      ${r.order.change ? `<div class="aic-card" data-k="order">
        <div class="row" style="gap:10px;align-items:flex-start">${box(true, 'aic-tog', 'order')}<div class="grow">
          <div class="bold">↕️ Better order</div><div class="muted small" style="margin:2px 0 6px">${esc(r.order.why)}</div>
          <ol class="aic-ord">${r.order.new_order.map((n, j) => `<li class="${n !== j + 1 ? 'mv' : ''}">${exLabel(xs[n - 1])}</li>`).join('')}</ol>
        </div></div></div>` : `<div class="muted small" style="margin-bottom:10px">✓ The exercise order already looks right.</div>`}
      ${changes.map(([s, i]) => `<div class="aic-card" data-k="${i}">
        <div class="row" style="gap:10px;align-items:flex-start">${box(true, 'aic-tog', i)}<div class="grow">
          <div class="bold">${KIND[s.kind][0]} ${esc(s.title)}</div>
          <div class="small" style="margin:3px 0">${what(s)}</div>
          <div class="muted small">${esc(s.why)}</div></div></div></div>`).join('')}
      ${tips.length ? `<div class="h2" style="margin:14px 0 6px">💡 Tips</div>${tips.map((s) => `<div class="aic-tip"><b>${esc(s.title)}.</b> ${esc(s.why)}</div>`).join('')}` : ''}
      ${r.order.change || changes.length ? `<button class="btn primary block" data-act="aic-apply" id="aic-apply" style="margin-top:14px">✅ Apply selected</button>` : ''}
      <div class="row" style="gap:8px;margin-top:8px"><button class="btn grow" data-act="close-modal">${r.order.change || changes.length ? 'Keep my workout' : 'Close'}</button><button class="btn" data-act="aic-run" data-wo="${w.id}" data-force="1">🔄 Check again</button></div>
      <div class="muted tiny" style="margin-top:8px;text-align:center">${ago ? `Checked ${ago < 60 ? ago + ' min' : Math.round(ago / 60) + ' h'} ago · ` : ''}Suggestions from Claude. Use your own judgement, especially with injuries.</div>`);
    countSel();
  }

  function countSel() {
    const b = $('#aic-apply'); if (!b) return;
    const n = $$('.aic-box.on').length;
    b.disabled = !n; b.textContent = n ? `✅ Apply ${n} change${n === 1 ? '' : 's'}` : 'Nothing selected';
  }

  function mkEx(s) {
    const A = L(), lib = window.ExLib ? ExLib.find(s.name) : null;
    return { id: A.uid(), name: lib ? lib.name : s.name.trim(), sets: s.sets, repMin: s.rep_min, repMax: s.rep_max, type: lib ? lib.type : s.type, anim: lib ? lib.anim : 'auto', notes: '' };
  }

  function apply() {
    const A = L(), w = A.S.workouts[st.wo], r = st.res;
    if (!w || !r || sigOf(w) !== st.sig) { A.toast('⚠️', 'The workout changed since the check. Check again'); A.closeModal(); return; }
    const on = new Set($$('.aic-box.on').map((b) => b.dataset.i));
    const before = w.exercises.map((e) => Object.assign({}, e));
    // slots keyed by original number
    const slot = w.exercises.map((e, i) => ({ n: i + 1, ex: e, gone: false, after: [] }));
    const tail = [];
    r.suggestions.forEach((s, i) => {
      if (s.kind === 'tip' || !on.has(String(i))) return;
      const t = slot[s.target - 1];
      if (s.kind === 'swap') t.ex = mkEx(s);
      else if (s.kind === 'remove') t.gone = true;
      else if (s.kind === 'sets_reps') t.ex = Object.assign({}, t.ex, { sets: s.sets, repMin: s.rep_min, repMax: s.rep_max });
      else if (s.kind === 'add') (t ? t.after : tail).push(mkEx(s));
    });
    const order = on.has('order') ? r.order.new_order : slot.map((x) => x.n);
    const out = [];
    for (const n of order) { const x = slot[n - 1]; if (!x.gone) out.push(x.ex); out.push(...x.after); }
    out.push(...tail);
    w.exercises = out;
    st.undo = { wo: w.id, exercises: before, name: w.name };
    A.save(); A.closeModal(); A.ui.planWo = w.id;
    if (A.ui.tab !== 'plan') A.setTab('plan'); else A.render();
    A.toast('🤖', `${w.name} updated. Undo is in Plan`);
  }

  function undo() {
    const A = L(), u = st.undo; if (!u) return;
    const w = A.S.workouts[u.wo]; if (!w) { st.undo = null; return; }
    w.exercises = u.exercises; st.undo = null; A.save(); A.render(); A.toast('↩️', `${w.name} is back to how it was`);
  }

  // the card under a workout in Plan
  function planHtml(w) {
    const A = L(), esc = A.esc;
    if (!w) return '';
    const fresh = w.aiReview && w.aiReview.sig === sigOf(w);
    const u = st.undo && st.undo.wo === w.id;
    return `<div class="aic-plan">
      <button class="btn block" data-act="aic-run" data-wo="${w.id}">🤖 ${fresh ? 'See AI check' : 'Ask AI to check this workout'}</button>
      ${fresh ? `<div class="muted tiny" style="margin-top:6px;text-align:center">${(VERD[w.aiReview.res.verdict] || VERD.good).join(' ')} · ${w.aiReview.res.suggestions.filter((s) => s.kind !== 'tip').length + (w.aiReview.res.order.change ? 1 : 0)} suggestion(s)</div>` : `<div class="muted tiny" style="margin-top:6px;text-align:center">Order, balance, sets and reps · you choose what to apply</div>`}
      ${u ? `<button class="btn block sm" data-act="aic-undo" style="margin-top:8px">↩ Undo AI changes to ${esc(w.name)}</button>` : ''}
    </div>`;
  }

  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-act^="aic-"]');
    if (!t) return;
    const A = L();
    switch (t.dataset.act) {
      case 'aic-run': check(t.dataset.wo, !!t.dataset.force); break;
      case 'aic-tog': t.classList.toggle('on'); { const c = t.closest('.aic-card'); if (c) c.classList.toggle('off', !t.classList.contains('on')); } countSel(); break;
      case 'aic-apply': apply(); break;
      case 'aic-undo': undo(); break;
      case 'aic-key': A.closeModal(); A.setTab('more'); setTimeout(() => { const k = $('#ai-key'); if (k) { k.scrollIntoView({ behavior: 'smooth', block: 'center' }); k.focus(); } }, 120); break;
    }
  });

  window.AICheck = { check, planHtml, _st: st, _clean: clean, _prompt: prompt, SCHEMA };
})();
