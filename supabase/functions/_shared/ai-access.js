// Who may be sent to an outside AI service (25 Dec 2026, Brief 01 section 2B). One rule, used by every server path:
// the chat server and its recovery worker (tools/chat-assistant.mjs), the Node food server (tools/food-vision-server.mjs)
// and the Supabase food function (supabase/functions/food-vision/handler.js). Plain JavaScript, web-standard only, so
// the same file runs on Supabase (Deno) and in Node. No network here except profileOf(), which the caller hands a fetch.
//
// The answer is "no" unless every one of these is true, checked on the server from the verified sign-in:
//   1. there is a profile for the signed-in id (ownership comes from the session, never from the request body);
//   2. the person is known to be 18 or over (missing age = no; the app's rule in js/aigate.js, mirrored below);
//   3. they gave a recorded yes for THIS kind of feature (null or missing = never asked = no; false = refused = no);
//   4. the feature is one the policy knows.
// A phone setting or a field in the request ("adult": true) is never proof.
export const ADULT_AGE = 18;
const YEAR_MS = 365.2425 * 864e5;
/** Same rule as js/aigate.js isAdult (tests/brief01-ai-access.test.mjs checks the two agree). */
export function isAdultRow(p, now = Date.now()) {
  const a = Math.floor(+p?.age);
  if (a > 0) { const at = +(p?.ageSetAt ?? p?.age_set_at); return a + (at > 0 && now > at ? Math.floor((now - at) / YEAR_MS) : 0) >= ADULT_AGE; }
  return (p?.ageBand ?? p?.age_band) === '18+';
}
// feature → the consent it needs. ai_chat_ok: AI replies in coach chat (and reading them aloud on a voice service).
// ai_food_ok: food photos, meal text, menu and label photos, and voice clips sent to be written down.
export const FEATURES = Object.freeze({
  chat: { consent: 'ai_chat_ok', label: 'AI replies' },
  'chat-translate': { consent: 'ai_chat_ok', label: 'AI replies' },
  'report-reword': { consent: 'ai_chat_ok', label: 'AI wording of a weekly summary' }, // the client's yes, not the coach's (27 Dec 2026)
  'chat-voice': { consent: 'ai_chat_ok', label: 'AI voice' },
  'food-photo': { consent: 'ai_food_ok', label: 'Food AI' },
  'food-text': { consent: 'ai_food_ok', label: 'Food AI' },
  'food-menu': { consent: 'ai_food_ok', label: 'Food AI' },
  'food-label': { consent: 'ai_food_ok', label: 'Food AI' },
  'food-voice-parse': { consent: 'ai_food_ok', label: 'Food AI' },
  'voice-text': { consent: 'ai_food_ok', label: 'Food AI' },
  // Brief 02 (Instagram recipes) can add its own line here with its own consent column; nothing else changes.
});
export const CONSENT_COLUMNS = [...new Set(Object.values(FEATURES).map(f => f.consent))];
/** { ok, why } — why: 'unknown-feature' | 'no-profile' | 'age' | 'not-asked' | 'refused'. Never throws. */
export function accessDecision(profile, feature, { now = Date.now() } = {}) {
  const f = FEATURES[feature];
  if (!f) return { ok: false, why: 'unknown-feature' };
  if (!profile || typeof profile !== 'object') return { ok: false, why: 'no-profile' };
  if (!isAdultRow(profile, now)) return { ok: false, why: 'age' };
  const c = profile[f.consent];
  if (c === true) return { ok: true, why: null, consent: f.consent };
  return { ok: false, why: c === false ? 'refused' : 'not-asked', consent: f.consent };
}
/** What the phone is told. Never the reason in detail, never another person's data. */
export const denyBody = d => ({ error: d.why === 'age' ? 'adults only' : d.why === 'no-profile' ? 'sign in' : 'no consent', fallback: 'search' });
export const denyStatus = d => (d.why === 'no-profile' ? 401 : 403);
/**
 * The signed-in person's own profile row, read with THEIR token (row-level security lets a person read only their own
 * row), so no privileged key is needed for the check. Returns the row, or null on any failure (which the gate treats as no).
 */
export async function profileOf({ fetch, url, apikey, token, id, timeoutMs = 5000 }) {
  if (!url || !token || !/^[\w-]{1,64}$/.test(String(id || ''))) return null;
  try {
    const r = await fetch(`${String(url).replace(/\/$/, '')}/rest/v1/profiles?id=eq.${id}&select=id,age,age_band,${CONSENT_COLUMNS.join(',')}`, {
      headers: { apikey: apikey || '', authorization: `Bearer ${token}` }, ...(globalThis.AbortSignal?.timeout ? { signal: AbortSignal.timeout(timeoutMs) } : {}) });
    if (!r.ok) return null;
    const rows = await r.json(), row = Array.isArray(rows) ? rows[0] : null;
    return row && String(row.id) === String(id) ? row : null; // the row must be the caller's own
  } catch { return null; }
}
/** A small cache so a burst of photos does not re-read the profile each time. Short on purpose: a withdrawal counts within a minute. */
export function makeGate({ fetch, url, apikey, now = () => Date.now(), ttlMs = 30e3 }) {
  const seen = new Map();
  return {
    /** fresh: read the profile again whatever is remembered. Used before every outside call and before an answer is handed back. */
    async check(id, token, feature, { fresh = false } = {}) {
      const k = String(id), hit = fresh ? null : seen.get(k);
      const row = hit && hit.until > now() ? hit.row : await profileOf({ fetch, url, apikey, token, id });
      if (!(hit && hit.until > now())) { seen.set(k, { row, until: now() + ttlMs }); if (seen.size > 5000) seen.delete(seen.keys().next().value); }
      return accessDecision(row, feature, { now: now() });
    },
    forget(id) { seen.delete(String(id)); },
  };
}
