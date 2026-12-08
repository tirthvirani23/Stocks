// Claude calls: food photo analysis, reading page photos, and the daily 10 MCQs.
// The API key is typed into Settings and stays on the phone; requests go straight to Anthropic.
import Anthropic from './vendor/anthropic.js';

function client(settings) {
  if (!settings.apiKey) throw new Error('Add your Anthropic API key in More → Settings first.');
  return new Anthropic({ apiKey: settings.apiKey.trim(), dangerouslyAllowBrowser: true });
}

// One structured-output request. Opus and Sonnet get the server-side refusal fallback;
// Haiku has none, so it is left out there.
// Called after every successful request with the tokens used, so the app can show the cost of each use.
let usageHook = null;
export function onUsage(fn) { usageHook = fn; }

async function askJSON(settings, { kind = 'other', system, content, schema, maxTokens = 16000, effort = 'medium' }) {
  const model = settings.model || 'claude-sonnet-5-5';
  const req = {
    model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content }],
    output_config: { effort, format: { type: 'json_schema', schema } },
  };
  if (!model.startsWith('claude-haiku')) {
    req.betas = ['server-side-fallback-2026-07-01'];
    req.fallbacks = 'default';
  }
  let msg;
  try {
    msg = await client(settings).beta.messages.stream(req).finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('The API key was not accepted. Check it in Settings.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('This API key is not allowed to use that model.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Too many requests right now. Try again in a minute.');
    if (e instanceof Anthropic.BadRequestError) throw new Error(/credit/i.test(e.message) ? 'Your Anthropic account is out of credit. Add credit at console.anthropic.com.' : 'Request was rejected: ' + e.message);
    if (e instanceof Anthropic.APIConnectionError) throw new Error('No internet connection. Try again when you are online.');
    if (e instanceof Anthropic.APIError) throw new Error('Claude had a problem (' + (e.status || '') + '). Try again.');
    throw e;
  }
  usageHook?.({ kind, model: msg.model || model, input: msg.usage?.input_tokens || 0, output: msg.usage?.output_tokens || 0 });
  if (msg.stop_reason === 'refusal') throw new Error('Claude could not help with this one. Try a different photo.');
  if (msg.stop_reason === 'max_tokens') throw new Error('The answer was cut off. Try again.');
  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  try { return JSON.parse(text); } catch { throw new Error('Could not read Claude\'s answer. Try again.'); }
}

const imgBlock = (dataUrl) => {
  const [head, data] = dataUrl.split(',');
  const media = head.match(/data:(.*?);/)[1];
  return { type: 'image', source: { type: 'base64', media_type: media, data } };
};

export async function testKey(settings) {
  const r = await askJSON(settings, {
    kind: 'test',
    system: 'Reply with the requested JSON.',
    content: 'Say hello to Vandana in 5 words or fewer.',
    schema: { type: 'object', properties: { hello: { type: 'string' } }, required: ['hello'], additionalProperties: false },
    maxTokens: 2000, effort: 'low',
  });
  return r.hello;
}

// ---------- food ----------
const FOOD_SCHEMA = {
  type: 'object',
  properties: {
    meal_name: { type: 'string' },
    meal_type: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          portion: { type: 'string' },
          grams: { type: 'number' },
          calories: { type: 'number' },
          protein_g: { type: 'number' },
          carbs_g: { type: 'number' },
          fat_g: { type: 'number' },
          fiber_g: { type: 'number' },
        },
        required: ['name', 'portion', 'grams', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g'],
        additionalProperties: false,
      },
    },
    dominant: { type: 'string', enum: ['Protein-rich', 'Carb-rich', 'Fat-rich', 'Balanced'] },
    score: { type: 'integer', enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    good_points: { type: 'array', items: { type: 'string' } },
    concerns: { type: 'array', items: { type: 'string' } },
    tip: { type: 'string' },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
  },
  required: ['meal_name', 'meal_type', 'items', 'dominant', 'score', 'good_points', 'concerns', 'tip', 'confidence'],
  additionalProperties: false,
};

export async function analyseFood(settings, dataUrl, { hint = '', time = '', dayTotals = null, targets = null } = {}) {
  const system = `You are a friendly nutritionist inside a health app used by Vandana, a busy ophthalmology fellow in India.
Look at the meal photo and identify every food item. Indian home food, canteen and restaurant food are common, so name dishes the Indian way (dal, sabzi, roti, poha, idli, etc.).
Estimate each item's portion from visual cues (plate size, katori, spoon, hand) and give grams plus calories, protein, carbs, fat and fibre.
Use typical Indian home-cooking oil amounts unless the food looks oily or fried. Prefer realistic estimates over round numbers.
dominant: the macro supplying most of the calories beyond a normal balance (Protein-rich if protein gives at least 25% of calories, Carb-rich if carbs give over 60%, Fat-rich if fat gives over 40%, otherwise Balanced).
score: 1-10 for how healthy and balanced this meal is for a woman aiming for steady energy and enough protein.
good_points and concerns: short, kind, specific (max 3 each). tip: one practical suggestion for this meal or the next one, in a warm tone with one emoji.
If the photo is not food, return an empty items list, score 1, and say so in concerns.`;
  const parts = [imgBlock(dataUrl)];
  let text = `Analyse this meal.${time ? ` It was eaten at ${time}.` : ''}`;
  if (hint) text += ` Vandana's note about it: "${hint}".`;
  if (dayTotals && targets) text += ` Before this meal today she had ${Math.round(dayTotals.cal)} kcal and ${Math.round(dayTotals.p)} g protein; her daily targets are ${targets.cal} kcal and ${targets.p} g protein.`;
  parts.push({ type: 'text', text });
  return askJSON(settings, { kind: 'food', system, content: parts, schema: FOOD_SCHEMA, maxTokens: 16000 });
}

// ---------- reading a page photo ----------
const PAGE_SCHEMA = {
  type: 'object',
  properties: {
    page_number: { type: 'string' },
    book_guess: { type: 'string' },
    headings: { type: 'array', items: { type: 'string' } },
    key_points: { type: 'array', items: { type: 'string' } },
  },
  required: ['page_number', 'book_guess', 'headings', 'key_points'],
  additionalProperties: false,
};
export async function readPage(settings, dataUrl) {
  return askJSON(settings, {
    kind: 'page',
    system: 'You read photos of ophthalmology textbook pages. Return the printed page number (digits only, or an empty string if you cannot see it), a guess of the book if obvious (else empty), the headings on the page, and up to 6 key facts from it, each one short. Facts must come from the page itself.',
    content: [imgBlock(dataUrl), { type: 'text', text: 'Read this page.' }],
    schema: PAGE_SCHEMA, maxTokens: 8000, effort: 'low',
  });
}

// ---------- daily MCQs ----------
const MCQ_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          topic: { type: 'string' },
          subtopic: { type: 'string' },
          kind: { type: 'string', enum: ['today', 'revision'] },
          stem: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          answer_index: { type: 'integer', enum: [0, 1, 2, 3] },
          explanation: { type: 'string' },
          why_others_wrong: { type: 'array', items: { type: 'string' } },
          memory_tip: { type: 'string' },
        },
        required: ['topic', 'subtopic', 'kind', 'stem', 'options', 'answer_index', 'explanation', 'why_others_wrong', 'memory_tip'],
        additionalProperties: false,
      },
    },
  },
  required: ['questions'],
  additionalProperties: false,
};

export async function makeQuiz(settings, context) {
  const system = `You write daily MCQs for Vandana, an ophthalmologist doing a fellowship in cornea, phacoemulsification (cataract) and refractive surgery.
Write exactly 10 single-best-answer MCQs at fellowship / FRCS / ICO-advanced level: clinical vignettes, investigation interpretation (topography, tomography, specular, biometry), surgical decision-making, complications, numbers worth remembering.
About 7 questions (kind "today") must test what she studied today, using the topics, pages, notes and page facts given. About 3 (kind "revision") should test the revision topics and past mistakes listed. If she studied nothing today, make all 10 from the revision topics, weekly-plan topic and mistakes.
Rules: exactly 4 options each; one clearly best answer; vary the position of the right answer; no "all of the above"; facts must match standard references (AAO BCSC, Krachmer's Cornea, Kanski).
explanation: 2-4 sentences on why the answer is right, teaching the concept. why_others_wrong: exactly 4 strings in option order; for the correct option write "Correct answer." and for the others one sentence on why it is wrong. memory_tip: a short mnemonic or memory hook with one emoji.
Do not repeat any of the recent question stems listed.`;
  return askJSON(settings, {
    kind: 'mcq',
    system,
    content: 'Here is what Vandana did today, as JSON:\n' + JSON.stringify(context, null, 1) + '\n\nWrite today\'s 10 MCQs.',
    schema: MCQ_SCHEMA, maxTokens: 32000,
  });
}
