// Claude (Anthropic) for the food server: meal photos and the voice fallback.
//
// Used by tools/food-vision-server.mjs when FOOD_AI=claude (photos) and by POST /food-voice-parse (voice, Haiku by
// default). Kept apart so the server's other providers stay as they were, and so tests can pass in a mocked client.
//
// - Official SDK (@anthropic-ai/sdk). The key is read by the SDK from ANTHROPIC_API_KEY on the server only.
// - Structured outputs (output_config.format, JSON schema): forced tool_choice is rejected on Sonnet 5.5.
// - The fixed part (rules + the app's dish list) is the system prompt with a cache marker, so after the first call it is
//   billed at the cache-read rate. The photo and this person's context come after it.
// - stop_reason "refusal" and "max_tokens" are errors with their own codes; the server answers "search instead".
// - Every call logs token counts and cost (counts only: never the image, never the words said).
import Anthropic from '@anthropic-ai/sdk';

export const CLAUDE_MODELS = { haiku: 'claude-haiku-5-5', sonnet: 'claude-sonnet-5-5', opus: 'claude-opus-5-5' };
// $ per million tokens, as listed on Anthropic's pricing page on 27 Dec 2026 (platform.claude.com/docs/en/about-claude/pricing).
// write = the 5-minute cache. Haiku 5.5 costs five times as much once a prompt goes over 100,000 tokens (its "long" row).
export const PRICES = {
  'claude-haiku-5-5': { in: 0.10, write: 0.125, read: 0.01, out: 0.50, longOver: 100000, long: { in: 0.50, write: 0.625, read: 0.05, out: 2.50 } },
  'claude-sonnet-5-6': { in: 2, write: 2.5, read: 0.10, out: 10 },
  'claude-opus-5-6': { in: 4, write: 5, read: 0.20, out: 20 },
  'claude-sonnet-5-5': { in: 2, write: 2.5, read: 0.10, out: 10 },
  'claude-opus-5-5': { in: 4, write: 5, read: 0.20, out: 20 },
};
export const EFFORTS = ['low', 'medium', 'high'];

/** Dollars for one response's usage block, or null when this exact model has no listed price here. Unknown stays unknown:
 *  it used to be priced as Sonnet 5.5 (27 Dec 2026). */
export function costOf(model, u = {}) {
  let p = Object.hasOwn(PRICES, model) ? PRICES[model] : null; if (!p) return null;
  if (p.longOver && (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) > p.longOver) p = p.long;
  return ((u.input_tokens || 0) * p.in + (u.cache_creation_input_tokens || 0) * p.write + (u.cache_read_input_tokens || 0) * p.read + (u.output_tokens || 0) * p.out) / 1e6;
}

/** An error the server can turn into a plain answer. code: refusal | truncated | timeout | empty | bad-image | api */
export class ClaudeFoodError extends Error {
  constructor(code, status, message = code) { super(message); this.code = code; this.status = status; }
}

/** Width and height of a JPEG, PNG or WebP from its bytes (no image library on the server). null if unreadable. */
export function imageSize(buf) {
  if (!buf || buf.length < 24) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }; // PNG IHDR
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
    if (kind === 'VP8L') { const b = buf.readUInt32LE(21); return { w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff) }; }
    if (kind === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    return null;
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) { // JPEG: walk the segments to the frame header
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

/* ---------- Voice: what was said → the app's own food ids ---------- */
export const UNITS = ['serving', 'piece', 'plate', 'katori', 'bowl', 'cup', 'glass', 'slice', 'spoon', 'g', 'ml'];
export const VOICE_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['items'],
  properties: {
    items: {
      type: 'array', items: {
        type: 'object', additionalProperties: false, required: ['id', 'heard', 'quantity', 'unit', 'confidence'],
        properties: {
          id: { type: 'string', description: 'an id from the lists (e.g. "dish:roti", "indb:ASC105"), or "other"' },
          heard: { type: 'string', description: 'the words that named this food' },
          quantity: { type: 'number' },
          unit: { type: 'string', enum: UNITS },
          confidence: { type: 'number' },
        },
      },
    },
  },
};
export const VOICE_SYSTEM = catalogueText => `You are the meal-logging step of a calorie tracker for Pakistani, Indian and Gulf food.
Someone said what they ate. The words come from a phone's speech recogniser, so food names may be misspelt, written as
they sound, or in Roman Urdu, Urdu or Hindi letters, mixed with English ("do roti aur aik katori daal", "zinger burger
aur fries"). Map each separate food to an id.
- Prefer an id from "Candidates" (foods the phone's own matcher thought were close); otherwise use the catalogue below
  as "dish:<id>". If nothing is close, use "other" and keep the words in "heard".
- quantity and unit: as said ("do" = 2, "aadha" = 0.5, "ek plate" = 1 plate). If no amount is said, 1 serving.
- Numbers words: ek/aik 1, do 2, teen 3, char 4, paanch 5, aadha/half 0.5, dedh 1.5, dhai 2.5.
- Not foods: people, places, times, "khaya", "piya", "aur", "with". Skip them.
- confidence: 0 to 1, how sure you are of the id.
Do NOT estimate calories.

${catalogueText}`;
export const voiceContext = (text, shortlist) => `They said: "${String(text).slice(0, 400)}"
Candidates:
${shortlist.length ? shortlist.map(s => `${s.key}: ${s.name}`).join('\n') : '(none)'}`;

/** Keep only ids we know; clamp numbers. allowed: Set of "t:id" keys. */
export function cleanVoice(data, allowed) {
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.slice(0, 12).map(i => {
    let id = String(i?.id || '').trim();
    if (!id.includes(':') && allowed.has('dish:' + id)) id = 'dish:' + id;
    const unit = UNITS.includes(i?.unit) ? i.unit : 'serving', grams = unit === 'g' || unit === 'ml';
    const q = +i?.quantity;
    return {
      id: allowed.has(id) ? id : 'other',
      heard: String(i?.heard || '').slice(0, 60),
      quantity: Number.isFinite(q) && q > 0 ? Math.min(grams ? 3000 : 20, Math.max(grams ? 5 : 0.25, q)) : (grams ? 100 : 1),
      unit,
      confidence: Math.min(1, Math.max(0, +i?.confidence || 0)),
    };
  });
}

/**
 * client: an Anthropic client (tests pass a mock with messages.create / beta.messages.create).
 * onUsage(usage, cost, info): called after every response.
 */
export function makeClaudeFood({ client = null, model = CLAUDE_MODELS.haiku, effort = 'medium', onUsage = () => {}, log = console.log, maxRetries = 2 } = {}) {
  let sdk = client;
  const api = () => (sdk ||= new Anthropic({ maxRetries })); // the SDK retries 429/5xx/timeouts itself; the food server passes 0 and retries itself, so the person's yes is read again first

  async function call({ system, content, schema = null, maxTokens = 4000, timeoutMs = 30e3, route, m = model, e = effort }) {
    const params = {
      model: m, max_tokens: maxTokens,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content }],
      output_config: { effort: e, ...(schema ? { format: { type: 'json_schema', schema } } : {}) },
    };
    const t0 = Date.now();
    let r;
    try {
      // Sonnet 5.5: if a safety classifier declines, the API re-runs the request on the fallback model it picks.
      r = /^claude-sonnet-5-5/.test(m)
        ? await api().beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }, { timeout: timeoutMs })
        : await api().messages.create(params, { timeout: timeoutMs });
    } catch (err) {
      if (err instanceof Anthropic.APIConnectionTimeoutError || err?.name === 'APIConnectionTimeoutError') throw new ClaudeFoodError('timeout', 504, 'claude timed out');
      if (err instanceof Anthropic.APIError || Number.isFinite(err?.status)) {
        const e2 = new ClaudeFoodError('api', err.status || 502, `claude ${err.status || ''}`.trim());
        e2.retryAfter = +err.headers?.get?.('retry-after') || +err.headers?.['retry-after'] || 0;
        throw e2;
      }
      throw err;
    }
    const u = r.usage || {}, cost = costOf(m, u);
    onUsage(u, cost, { route, model: r.model || m });
    log(JSON.stringify({ ai: 'claude', route, model: r.model || m, effort: e, ms: Date.now() - t0, stop: r.stop_reason, in: u.input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0, cacheRead: u.cache_read_input_tokens || 0, out: u.output_tokens || 0, usd: cost === null ? null : +cost.toFixed(6) }));
    if (r.stop_reason === 'refusal') throw new ClaudeFoodError('refusal', 422, 'claude declined');
    if (r.stop_reason === 'schema_enforcement_failed') throw new ClaudeFoodError('schema', 503, 'claude answer did not fit'); // discard it; asking once more can work
    if (r.stop_reason === 'max_tokens') throw new ClaudeFoodError('truncated', 502, 'claude answer cut off');
    const text = (r.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    if (!schema) return { text, usage: u, cost };
    try { return { data: JSON.parse(text), usage: u, cost }; }
    catch { throw new ClaudeFoodError('empty', 502, 'claude answer unreadable'); }
  }

  const imageBlock = image => {
    const [, media_type, data] = String(image).match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/) || [];
    if (!data) throw new ClaudeFoodError('bad-image', 400, 'bad request');
    return { type: 'image', source: { type: 'base64', media_type, data } };
  };

  return {
    model, effort,
    /** One meal photo → { setting, scene, items } in the server's photo schema (plus grams per item). */
    async askPhoto({ image, stat, text, schema, model: m = model, timeout = 30e3, effort: effortOverride }) {
      const { data } = await call({ route: 'photo', system: stat, content: [imageBlock(image), { type: 'text', text }], schema, maxTokens: 8000, timeoutMs: timeout, m, e: effortOverride || effort });
      return data;
    },
    /** Words the app's parser missed (POST /food-text) → the same schema, no image. */
    async askText({ stat, text, schema, model: m = model, timeout = 20e3 }) {
      const { data } = await call({ route: 'text', system: stat, content: [{ type: 'text', text }], schema, timeoutMs: timeout, m });
      return data;
    },
    /** Free-form JSON off a photo (menu board, nutrition label): the caller parses and checks it. */
    async askImageText({ image, ask, maxTokens = 2000, timeout = 20e3, model: m = model }) {
      const { text } = await call({ route: 'image-json', system: 'Read the photo and answer with JSON only.', content: [imageBlock(image), { type: 'text', text: ask }], maxTokens: maxTokens + 2000, timeoutMs: timeout, m });
      return JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] || '{}');
    },
    /** Voice transcript + the matcher's shortlist → items with known ids. */
    async parseVoice({ text, shortlist, catalogueText, allowed, timeout = 12e3, model: m = model }) {
      const { data } = await call({ m, route: 'voice', system: VOICE_SYSTEM(catalogueText), content: [{ type: 'text', text: voiceContext(text, shortlist) }], schema: VOICE_SCHEMA, maxTokens: 2000, timeoutMs: timeout });
      return { items: cleanVoice(data, allowed) };
    },
    /** Input tokens a request would use (for the eval's budget check). */
    async countTokens({ stat, content, m = model }) {
      const r = await api().messages.countTokens({ model: m, system: [{ type: 'text', text: stat }], messages: [{ role: 'user', content }] });
      return r.input_tokens;
    },
  };
}
