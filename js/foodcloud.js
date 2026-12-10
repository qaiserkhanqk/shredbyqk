// Cloud food AI on the phone side: one consent, one off switch, and the voice fallback to Claude.
//
// The on-device voice matcher (js/foodtext.js parseMeal, improved on claude/fx-squatfood) stays first and works
// offline. Only when it is unsure or found nothing, and only when cloud food AI is allowed, the app sends the words
// (never audio) plus the matcher's own shortlist to the server (POST /food-voice-parse, Claude Haiku). Any failure →
// null, and the app carries on exactly as it does offline.
//
// Interface for the matcher (kept small on purpose so either side can change):
//   local = { items: [{ ref: { t, id }, opts, name }], unknown: [words], confidence?: 0..1 }
//   voiceFallback({ transcript, local, search }) → null | [{ ref, opts, name, cloud: true }]
// If the matcher gives `confidence`, that is used; otherwise it is worked out from found vs not-caught words.
//
// Allowed only when: the person is an adult (js/aigate.js: AI services are adults-only, owner 9 Dec 2026; there is no
// self-ticked "a parent agreed" box, see js/onboarding.js), they said yes once to CLOUD_FOOD_CONSENT, and they haven't
// switched it off in Food settings. Pure where it can be: storage, confirm, fetch and age are passed in for tests.
import { aiAllowed } from './aigate.js';

export const CLOUD_FOOD_CONSENT = 'Photos and food descriptions are sent to our AI provider to identify food; we don’t keep the photos.';
export const CLOUD_FOOD_KEY = 'shred_food_cloud_v1'; // { consentAt, off }
export const FOODCLOUD_CONFIG = {
  // e.g. 'https://your-server:8787/food-voice-parse'. Empty: derived from PHOTO_CONFIG.endpoint by the app.
  voiceParseEndpoint: '',
  // Below this the on-device match is "unsure" and the cloud is asked.
  lowConfidence: 0.6,
  timeoutMs: 8000,
  getToken: () => null,
};

const read = ls => { try { return JSON.parse(ls?.getItem(CLOUD_FOOD_KEY) || '{}') || {}; } catch { return {}; } };
const write = (ls, v) => { try { ls?.setItem(CLOUD_FOOD_KEY, JSON.stringify(v)); } catch {} };

/** { consented, off } */
export function cloudFoodState(ls = globalThis.localStorage) { const v = read(ls); return { consented: !!v.consentAt, off: !!v.off }; }
/** The Food settings switch. Turning it on again doesn't skip the question if they never said yes. */
export function setCloudFood(on, ls = globalThis.localStorage) { write(ls, { ...read(ls), off: !on }); }

/** May anything go to the food AI for this person right now (before asking)? */
export function cloudFoodAllowed({ ls = globalThis.localStorage, adult = aiAllowed() } = {}) {
  return !!adult && !cloudFoodState(ls).off;
}

/**
 * Ask once, before the first photo or voice parse. Yes → remembered. No → switched off (they can turn it on in Food
 * settings). Where there is no confirm() (Node), nothing is asked and nothing is stored.
 */
export function askCloudConsent({ ls = globalThis.localStorage, ask = globalThis.confirm, adult = aiAllowed() } = {}) {
  if (!cloudFoodAllowed({ ls, adult })) return false;
  if (cloudFoodState(ls).consented) return true;
  if (typeof ask !== 'function') return true;
  if (!ask(`${CLOUD_FOOD_CONSENT} You can turn this off in Food settings. Allow it?`)) { write(ls, { ...read(ls), off: true }); return false; }
  write(ls, { ...read(ls), consentAt: Date.now(), off: false });
  return true;
}

/** How sure the on-device matcher is (0–1). Its own number when it gives one. */
export function matcherConfidence(local) {
  if (Number.isFinite(local?.confidence)) return Math.max(0, Math.min(1, local.confidence));
  // Without its own number: share of words it placed, and anything it didn't catch keeps it under "sure".
  const words = x => String(x || '').trim().split(/\s+/).filter(Boolean).length;
  const found = (local?.items || []).reduce((a, i) => a + Math.max(1, words(i.said)), 0), missed = [...new Set(local?.unknown || [])].reduce((a, w) => a + words(w), 0);
  if (!found) return 0;
  return missed ? Math.min(0.5, found / (found + missed)) : 1;
}
/**
 * Whether to ask the server. `sure` is the voice matcher's own verdict (js/voicefood.js voiceFoodInfo().sure): false →
 * ask; true → ask only when it found nothing or left words it couldn't place (foods it doesn't know). Without it (e.g. typed text), the confidence rule above decides.
 */
export const needsCloud = (local, threshold = FOODCLOUD_CONFIG.lowConfidence, sure) => !local?.items?.length
  || (typeof sure === 'boolean' ? !sure || (local.unknown || []).some(w => String(w).trim().length > 2) : matcherConfidence(local) < threshold);

/** Candidate food keys for the server: what the matcher found, then search hits for each word it didn't catch. */
export function shortlistFor(local, search, max = 30) {
  const keys = [], add = r => { const k = r && `${r.t}:${r.id}`; if (k && ['dish', 'indb', 'ing'].includes(r.t) && !keys.includes(k)) keys.push(k); };
  for (const it of local?.items || []) add(it.ref);
  for (const w of new Set(local?.unknown || [])) if (typeof search === 'function' && String(w).length > 2) for (const h of search(w, 5) || []) add(h.ref);
  return keys.slice(0, max);
}

/** Server items → meal-card items. Household units count as servings; grams stay grams. */
export function toMealItems(items, lookup) {
  return (items || []).filter(i => i && i.id && i.id !== 'other' && (+i.confidence || 0) >= 0.4).map(i => {
    const [t, ...rest] = i.id.split(':'), ref = { t, id: rest.join(':') }, hit = lookup?.(ref);
    if (!hit) return null;
    const grams = i.unit === 'g' || i.unit === 'ml';
    let opts;
    if (grams) opts = t === 'dish' ? { servings: Math.round(i.quantity / (hit.food.cooked || 250) * 4) / 4 || 0.25 } : { grams: i.quantity };
    else opts = t === 'ing' ? { grams: 100 * i.quantity } : { servings: i.quantity };
    return { ref, opts, name: hit.name, cloud: true };
  }).filter(Boolean);
}

/** POST the words and shortlist. Throws on any failure (the caller turns that into "carry on offline"). */
export async function cloudVoiceParse(transcript, shortlist, { endpoint = FOODCLOUD_CONFIG.voiceParseEndpoint, fetchFn = globalThis.fetch, timeoutMs = FOODCLOUD_CONFIG.timeoutMs } = {}) {
  if (!endpoint) throw new Error('off');
  const token = FOODCLOUD_CONFIG.getToken?.();
  const r = await fetchFn(endpoint, {
    method: 'POST', signal: AbortSignal.timeout?.(timeoutMs),
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ text: String(transcript).slice(0, 400), shortlist }),
  });
  if (!r.ok) throw new Error(`server ${r.status}`);
  const j = await r.json();
  return Array.isArray(j?.items) ? j.items : [];
}

/**
 * The whole fallback: null unless the matcher was unsure, cloud food AI is allowed and agreed to, and the server
 * answered. deps: { search, lookup, ls, ask, adult, online, endpoint, fetchFn }.
 */
export async function voiceFallback({ transcript, local, search, lookup, ls = globalThis.localStorage, ask = globalThis.confirm, adult = aiAllowed(), online = globalThis.navigator?.onLine !== false, endpoint = FOODCLOUD_CONFIG.voiceParseEndpoint, fetchFn = globalThis.fetch, sure } = {}) {
  if (!String(transcript || '').trim() || !endpoint || !online) return null;
  if (!needsCloud(local, undefined, sure)) return null;
  if (!askCloudConsent({ ls, ask, adult })) return null;
  try {
    const items = toMealItems(await cloudVoiceParse(transcript, shortlistFor(local, search), { endpoint, fetchFn }), lookup);
    const have = new Set((local?.items || []).map(i => `${i.ref.t}:${i.ref.id}`));
    return items.filter(i => !have.has(`${i.ref.t}:${i.ref.id}`)); // only what the phone missed
  } catch { return null; }
}
