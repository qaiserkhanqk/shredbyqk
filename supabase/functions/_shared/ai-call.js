// One text request to the company and model a route names, and an honest reading of what came back (27 Dec 2026, QK's AI
// scope). Used by the chat core (chat-core.js) on Node and Supabase, and by the opt-in comparison (tools/ai-eval.mjs).
// The address, model and settings come from the route (ai-policy.js) and nowhere else, so nothing can change them after
// the check. No message text is ever logged or put in an error.
import { usageOf, PROVIDERS } from './ai-policy.js';
export const ANTHROPIC_VERSION = '2023-06-01';
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', additionalProperties: false, required, properties });
// What each job must send back. The model is held to it by the company's structured output, and it is checked again here.
export const FORMATS = Object.freeze({
  reply: obj({ reply: { type: 'string' }, handover: { type: 'boolean' }, reason: { type: 'string' } }),
  research: obj({ reply: { type: 'string' }, handover: { type: 'boolean' }, reason: { type: 'string' }, sources: { type: 'array', items: { type: 'string' } } }),
  translation: obj({ reply: { type: 'string' } }),
  lines: obj({ lines: { type: 'array', items: { type: 'string' } } }),
});
/** code: blocked | http | timeout | cancelled | refusal | truncated | schema | malformed. retry: may the same request be sent once more? */
export class AiError extends Error {
  constructor(code, message, { status = 0, retry = false, usage = null, retryAfter = 0 } = {}) { super(message); this.name = code === 'timeout' ? 'TimeoutError' : 'AiError'; Object.assign(this, { code, status, retry, usage, retryAfter }); }
}
/** The exact request for a route: { url, headers, body }. Pure, so tests can read it. */
export function buildRequest(route, { system, user, format = null }, get) {
  const url = `https://${PROVIDERS[route.provider].host}`, json = { 'content-type': 'application/json' }, model = route.model;
  if (route.provider === 'anthropic') return { url: `${url}/v1/messages`, headers: { ...json, 'x-api-key': get('ANTHROPIC_API_KEY'), 'anthropic-version': ANTHROPIC_VERSION },
    // No temperature or forced tool choice: both models refuse them. Thinking counts towards max_tokens, so there is room for it.
    body: { model, max_tokens: route.maxTokens, system, messages: [{ role: 'user', content: user }], output_config: { effort: route.effort, ...(format ? { format: { type: 'json_schema', schema: format } } : {}) } } };
  if (route.provider === 'gemini') return { url: `${url}/v1beta/models/${encodeURIComponent(model)}:generateContent`, headers: { ...json, 'x-goog-api-key': get('GEMINI_API_KEY') },
    body: { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.6, maxOutputTokens: Math.min(route.maxTokens || 800, 800), ...(/^gemini-[3-9]/.test(model) ? { thinkingConfig: { thinkingLevel: 'minimal' } } : {}) } } };
  if (route.provider === 'openai') return { url: `${url}/v1/chat/completions`, headers: { ...json, authorization: `Bearer ${get('OPENAI_API_KEY')}` },
    body: { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], response_format: format ? { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: format } } : { type: 'json_object' }, max_completion_tokens: route.maxTokens } };
  throw new AiError('blocked', `no text adapter for ${route.provider}`);
}
/** What came back → the text, or an AiError that says plainly why there is none. */
export function readReply(provider, j) {
  const usage = usageOf(provider, j || {}), fail = (code, retry = false) => { throw new AiError(code, `${provider} ${code}`, { usage, retry }); };
  let text = '';
  if (provider === 'anthropic') {
    const stop = j?.stop_reason;
    if (stop === 'refusal') fail('refusal');
    if (stop === 'max_tokens' || stop === 'model_context_window_exceeded') fail('truncated');
    if (stop === 'schema_enforcement_failed') fail('schema', true); // the company says to discard it; sending again can work
    text = (Array.isArray(j?.content) ? j.content : []).filter(c => c?.type === 'text').map(c => c.text || '').join(''); // thinking blocks are never shown or kept
  } else if (provider === 'gemini') {
    const c = j?.candidates?.[0]; if (c?.finishReason === 'MAX_TOKENS') fail('truncated'); if (/SAFETY|PROHIBITED|BLOCK/.test(c?.finishReason || '') || j?.promptFeedback?.blockReason) fail('refusal');
    text = (c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  } else { const c = j?.choices?.[0]; if (c?.finish_reason === 'length') fail('truncated'); if (c?.message?.refusal || c?.finish_reason === 'content_filter') fail('refusal'); text = c?.message?.content || ''; }
  if (typeof text !== 'string' || !text.trim()) fail('malformed');
  return { text, usage };
}
/** Stop when the time is up or when the caller cancels (consent withdrawn, deadline passed). */
export const stopAfter = (ms, signal) => (signal ? AbortSignal.any([AbortSignal.timeout(ms), signal]) : AbortSignal.timeout(ms));
/** One request, never more. route must be an ok route from routeFor(). */
export async function callOnce(route, prompt, { get, fetch, signal = null }) {
  if (!route?.ok) throw new AiError('blocked', route?.why || 'no route');
  if (signal?.aborted) throw new AiError('cancelled', 'cancelled');
  const { url, headers, body } = buildRequest(route, prompt, get);
  let r, j;
  try { r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: stopAfter(route.timeoutMs, signal) }); if (r.ok) j = await r.json().catch(e => { if (e?.name === 'SyntaxError') return null; throw e; }); }
  catch (e) { if (signal?.aborted) throw new AiError('cancelled', 'cancelled'); if (e?.name === 'TimeoutError' || e?.name === 'AbortError') throw new AiError('timeout', `${route.provider} timed out`, { retry: false }); throw new AiError('http', `${route.provider} 503`, { status: 503, retry: true }); }
  if (!r.ok) throw new AiError('http', `${route.provider} ${r.status}`, { status: r.status, retry: r.status === 429 || r.status >= 500, retryAfter: +(r.headers?.get?.('retry-after') || 0) || 0 });
  if (!j) throw new AiError('malformed', `${route.provider} malformed`);
  const out = readReply(route.provider, j);
  if (prompt.format && !fits(out.text, prompt.format)) throw new AiError('malformed', `${route.provider} malformed`, { usage: out.usage });
  return out;
}
/** Is the text JSON with every promised field of the promised type? Cut-off or loose text is never shown to anyone. */
export function fits(text, format) {
  let a; try { a = JSON.parse(String(text).replace(/^\s*```(?:json)?|```\s*$/g, '').trim()); } catch { return false; }
  const is = (v, t) => (t === 'array' ? Array.isArray(v) : typeof v === t);
  return !!a && typeof a === 'object' && !Array.isArray(a) && format.required.every(k => (k === 'reason' || k === 'sources') && a[k] === undefined ? true : is(a[k], format.properties[k].type)); // the backup's JSON mode may leave out the two optional ones
}
