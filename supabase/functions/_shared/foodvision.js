// Food photo and meal text → our dishes: the part shared by the Node server (tools/food-vision-server.mjs) and the
// Supabase Edge Function (supabase/functions/food-vision). Plain JavaScript, no Node or Deno APIs, so both can import it.
// The model only names dishes from OUR catalogue and measures portions; it never gives calories (see js/foodphoto.js).

export const RULES = `For each separate food:
- dish: pick the closest id from the catalogue below. Use "other" only if nothing is close, and then name it in other_name.
- alternative: the second most likely catalogue id for the same food (another member of its family is typical:
  naan vs roghni naan, chicken karahi vs chicken handi), or "none" if you're sure.
- servings: how many of that dish's serving unit (given per dish). Count breads, kebabs, samosas, eggs and pieces one
  by one. For curries and rice judge volume: a katori of meat curry is about 240 g (daal about 200 g, a small bowl,
  about 1 cup); a full dinner plate of rice or biryani is about 350 g. Use halves (0.5, 1.5). If only part of a roti or naan is left, count what is left.
  Breads differ a lot: a thin phulka, a roti/chapati, a big tandoori roti, a naan, a roghni naan (glossy, sesame),
  a kulcha, taftan or sheermal (sweet, yellowish), a paratha (layered, oily sheen) or a puri (puffed, fried).
- meat_share (curries and rice with meat only, else "na"): "more" if mostly meat pieces, "less" if mostly gravy or rice, else "normal".
- oil (cooked dishes only, else "na"): "oily" if a layer of oil (tarri) shows on top or pools at the edge, "less" if dry, else "normal".
- confidence: 0 to 1, how sure you are of the dish.
setting: "restaurant" for a restaurant, dhaba or wedding (karahi pans, foil, branded boxes, buffet), "home" for home, else "unsure".
scene: "plate" if it's one person's meal; "shared" if it's a dish for several people (a whole karahi pan, a big platter, a
  basket of naan for the table); "cooking_or_display" if food is being cooked or sold (pots on the stove, a stall's stack,
  a sweet shop tray); "not_food" if there's no ready-to-eat food (raw meat, a kitchen, a machine).
  For "shared", give servings for ONE person's share, not the whole dish.
Include drinks and small bowls at the edges (lassi, raita, chutney is fine to skip).
Chicken vs mutton/beef: look at the bones (long thin chicken bones vs thick mutton bones), the meat's colour and grain;
  if unsure, put the other one as the alternative.`;

const catalogueText = catalogue => `Catalogue (id: name, serving unit):\n${catalogue.map(c => `${c.id}: ${c.name} (${c.serving})`).join('\n')}`;

// The fixed part (identical for every photo, so providers cache it) and this photo's context (after it).
export const STATIC_PHOTO = catalogue => `You are the food-recognition step of a calorie tracker for Pakistani, Indian and Gulf food.
Do NOT estimate calories, grams of fat or macros. Only identify and measure what is on the plate.

${RULES}

${catalogueText(catalogue)}`;
// What the person told us helps more than anything a camera can infer.
export const PHOTO_CONTEXT = (x = {}) => [
  x.plateCm ? `Scale: this person's usual dinner plate is about ${x.plateCm} cm across; a katori is about 10 cm. Use them to judge volume.` : '',
  x.hint ? `The person says: "${String(x.hint).slice(0, 200)}". Trust it for what the food is and who cooked it; still count portions from the photo.` : '',
  x.usual?.length ? `Foods this person often eats (prefer these when the photo is ambiguous): ${x.usual.slice(0, 15).join(', ')}.` : '',
].filter(Boolean).join('\n') || 'Here is the photo.';

// Text: words the app's own parser didn't catch ("kadhi chawal ki plate").
export const STATIC_TEXT = catalogue => `You are the meal-understanding step of a calorie tracker for Pakistani, Indian and Gulf food.
Map what someone ate to catalogue dishes with portions. Do NOT estimate calories. If nothing in the catalogue is close, use "other".
Use "na" for meat_share and oil unless the words say so, and "unsure" for setting unless they mention a restaurant or home.

${RULES}

${catalogueText(catalogue)}`;
export const TEXT_CONTEXT = text => `They wrote, in English, Roman Urdu or Urdu: "${String(text).slice(0, 300)}".`;

export const schema = ids => ({
  type: 'object', additionalProperties: false, required: ['items', 'setting', 'scene'],
  properties: {
    setting: { type: 'string', enum: ['home', 'restaurant', 'unsure'] },
    scene: { type: 'string', enum: ['plate', 'shared', 'cooking_or_display', 'not_food'] },
    items: {
      type: 'array', items: {
        type: 'object', additionalProperties: false,
        required: ['dish', 'alternative', 'other_name', 'servings', 'meat_share', 'oil', 'confidence'],
        properties: {
          // Not an enum: Gemini rejects a 200-value enum ("too much branching") and big enums slow every
          // answer down. The catalogue is in the prompt; checkAnswer() maps the reply back onto real ids.
          dish: { type: 'string', description: 'a catalogue id, or "other"' },
          alternative: { type: 'string', description: 'a catalogue id, or "none"' },
          other_name: { type: 'string' },
          servings: { type: 'number' },
          meat_share: { type: 'string', enum: ['less', 'normal', 'more', 'na'] },
          oil: { type: 'string', enum: ['less', 'normal', 'oily', 'na'] },
          confidence: { type: 'number' },
        },
      },
    },
  },
});


// Gemini takes an OpenAPI-style schema: upper-case type names and no additionalProperties.
export function toGeminiSchema(x) {
  if (Array.isArray(x)) return x.map(toGeminiSchema);
  if (!x || typeof x !== 'object') return x;
  const out = {};
  for (const [k, v] of Object.entries(x)) {
    if (k === 'additionalProperties') continue;
    out[k] = k === 'type' && typeof v === 'string' ? v.toUpperCase() : (k === 'enum' ? v : toGeminiSchema(v));
  }
  return out;
}

/** Gemini thinking, turned down for speed (naming dishes doesn't need it). setting: 'off' (default) | 'low' | 'default'. */
export function thinkingConfig(model, setting = 'off') {
  if (setting === 'default') return undefined;
  if (/2\.5-flash/.test(model)) return { thinkingBudget: 0 };
  if (/^gemini-[3-9]/.test(model)) return { thinkingLevel: setting === 'off' ? 'minimal' : 'low' };
  return undefined;
}

export const imageOf = image => { const [, mime, data] = String(image).match(/^data:(image\/[a-z]+);base64,(.+)$/) || []; return { mime, data }; };
export const isPhoto = image => typeof image === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(image);

/** The generateContent request: fixed prompt first (Google caches the identical prefix), then this photo's context. */
export function geminiRequest({ stat, text, image, ids, thinking }) {
  const parts = [{ text: stat }, { text }];
  if (image) { const { mime, data } = imageOf(image); parts.push({ inline_data: { mime_type: mime, data } }); }
  const generationConfig = { responseMimeType: 'application/json', responseSchema: toGeminiSchema(schema(ids)) };
  if (thinking) generationConfig.thinkingConfig = thinking;
  return { contents: [{ role: 'user', parts }], generationConfig };
}
/** generateContent reply → the JSON answer (or null), and token use { in, cached, out }. */
export function geminiAnswer(j) {
  const u = j?.usageMetadata || {}, cached = u.cachedContentTokenCount || 0;
  const text = j?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
  return { answer: text ? JSON.parse(text) : null, usage: { in: (u.promptTokenCount || 0) - cached, cached, out: (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0) } };
}

/* ---------- Claude (Anthropic Messages API), 27 Dec 2026 (QK: "Use Claude") ---------- */
export const CLAUDE_URL = 'https://api.anthropic.com/v1/messages', CLAUDE_VERSION = '2023-06-01';
export const MENU_SCHEMA = { type: 'object', additionalProperties: false, required: ['name', 'kcal'], properties: { name: { type: 'string' }, kcal: { anyOf: [{ type: 'number' }, { type: 'null' }] } } };
/** The Messages request: the fixed prompt is the cached system block; the photo and this person's context come after it.
 *  effort: how much the model thinks (thinking counts towards max_tokens, so there is room for it). */
export function claudeRequest({ model, stat, text, image, format, effort = 'medium', maxTokens = 8000 }) {
  const content = [{ type: 'text', text }];
  if (image) { const { mime, data } = imageOf(image); content.unshift({ type: 'image', source: { type: 'base64', media_type: mime, data } }); }
  return { model, max_tokens: maxTokens, ...(stat ? { system: [{ type: 'text', text: stat, cache_control: { type: 'ephemeral' } }] } : {}), messages: [{ role: 'user', content }], output_config: { effort, format: { type: 'json_schema', schema: format } } };
}
/** Messages reply → { answer, usage, stop }. answer is null when Claude declined, ran out of room or sent nothing readable. */
export function claudeAnswer(j) {
  const u = j?.usage || {}, stop = j?.stop_reason || '', text = (j?.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  let answer = null;
  if (!['refusal', 'max_tokens'].includes(stop) && text) { try { answer = JSON.parse(text); } catch {} }
  return { answer, stop, usage: { in: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0), cached: u.cache_read_input_tokens || 0, out: u.output_tokens || 0 } };
}

/** What the person sent with a photo, cleaned: a note, their plate size, the dishes they eat most. */
export function photoInputs({ hint = '', plateCm = null, usual = [] } = {}) {
  return {
    hint: typeof hint === 'string' ? hint.slice(0, 200) : '',
    plateCm: Number.isFinite(+plateCm) && +plateCm >= 15 && +plateCm <= 40 ? +plateCm : null,
    usual: Array.isArray(usual) ? usual.filter(u => typeof u === 'string').slice(0, 15).map(u => u.slice(0, 40)) : [],
  };
}

/* ---------- Menu board: read one item's calories (never estimate) ---------- */
export const menuPrompt = (item = '') => `This is a photo of a restaurant menu or menu board. Find the item "${String(item).replace(/"/g, '')}" (or the closest match) and the calories printed for it. Answer with JSON only: {"name": "the item as printed", "kcal": number or null}. Use null if no calories are printed for it. Never estimate.`;
export const cleanMenu = (a, item = '') => { const k = Math.round(+a?.kcal); return { name: String(a?.name || item).slice(0, 80), kcal: k > 20 && k < 5000 ? k : null }; };

/** Keep only real catalogue ids: near-misses ("Chicken Karahi", "chicken-karahi") are mapped, anything else becomes "other". */
export function checkAnswer(a, ids) {
  if (!a || !Array.isArray(a.items)) return a;
  const set = new Set(ids), norm = x => String(x || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const fix = (x, none) => set.has(x) ? x : set.has(norm(x)) ? norm(x) : none;
  return { ...a, items: a.items.slice(0, 12).map(i => { const d = fix(i.dish, null); return { ...i, servings: Math.min(10, Math.max(0.25, +i.servings || 1)), confidence: Math.min(1, Math.max(0, +i.confidence || 0)), dish: d || 'other', other_name: d ? i.other_name : (i.other_name || String(i.dish || '')), alternative: fix(i.alternative, 'none') }; }) };
}

/** Is one answer clear enough to stop at one call? (Each dish named with confidence, no runner-up.) */
export function sureEnough(a) {
  return !!a?.items?.length && a.scene !== 'not_food' && a.items.every(i => i.dish !== 'other' && (+i.confidence || 0) >= 0.75 && (!i.alternative || i.alternative === 'none'));
}
