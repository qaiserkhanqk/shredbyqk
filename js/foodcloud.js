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
import { consentOf, consentSet, pin } from './owner.js';

export const CLOUD_FOOD_CONSENT = 'Photos and food descriptions are sent to Anthropic (Claude), an AI company in the US, to identify food; we don’t keep the photos.';
export const CLOUD_FOOD_KEY = 'shred_food_cloud_v1'; // { consentAt, off }
export const FOODCLOUD_CONFIG = {
  // e.g. 'https://your-server:8787/food-voice-parse'. Empty: derived from PHOTO_CONFIG.endpoint by the app.
  voiceParseEndpoint: '',
  // Below this the on-device match is "unsure" and the cloud is asked.
  lowConfidence: 0.6,
  timeoutMs: 8000,
  getToken: () => null,
  // 20 Dec 2026 (pre-launch brief §5): who is signed in now (the app sets it from its cloud session; null = nobody).
  // The consent below is kept per account, so a second person on this phone never inherits the first person's yes.
  getUid: () => null,
  getCloud: () => null, // the app's cloud client, so a request started for one account is never sent for another
};

// 20 Dec 2026 (pre-launch brief §5): the record is { v: 2, by: { [account]: { at } | { at, off } }, legacyOff }
// (js/owner.js consentOf). A yes stored before this change ({ consentAt }) had no account on it, so it now reads as
// "unconfirmed" and the person is asked again; a "no" or switch-off stored before it is kept.
const read = ls => { try { return JSON.parse(ls?.getItem(CLOUD_FOOD_KEY) || 'null'); } catch { return null; } };
const write = (ls, v) => { try { ls?.setItem(CLOUD_FOOD_KEY, JSON.stringify(v)); } catch {} };
// The yes/no is also saved to the person's own profile row (profiles.ai_food_ok), because the server now refuses food AI
// without it (25 Dec 2026, Brief 01 2B). js/app.js supplies saveConsent. The first photo waits for that save (up to
// CONSENT_SAVE_WAIT_MS) so it cannot arrive at the server before the yes does; a "no" is sent the same way and never waits.
export const CONSENT_SAVE_WAIT_MS = 4000; // [J] long enough for a slow mobile connection, short enough not to feel stuck
let saving = null, savedFor = null;
export function syncCloudConsent(yes, uid) {
  const f = FOODCLOUD_CONFIG.saveConsent, u = who(uid);
  if (typeof f !== 'function' || !u) return Promise.resolve(false);
  const job = Promise.resolve().then(() => f(yes === true, u)).then(() => { if (yes === true) savedFor = String(u); else if (savedFor === String(u)) savedFor = null; return true; }, () => false);
  saving = job; job.then(() => { if (saving === job) saving = null; });
  return job;
}
/** Resolves when the latest consent save has finished (or the wait ran out). An account that said yes before this
 *  release is saved here the first time, so nobody is asked twice. */
export function consentSaved(uid, { ls = globalThis.localStorage, waitMs = CONSENT_SAVE_WAIT_MS } = {}) {
  const u = who(uid);
  if (!saving && u && savedFor !== String(u) && cloudFoodState(ls, u).consented) syncCloudConsent(true, u);
  if (!saving) return Promise.resolve(true);
  return Promise.race([saving, new Promise(r => setTimeout(() => r(false), waitMs))]);
}
const who = uid => (uid === undefined ? FOODCLOUD_CONFIG.getUid?.() ?? null : uid);

/** { consented, off, unconfirmed } for this account (default: whoever is signed in now). */
export function cloudFoodState(ls = globalThis.localStorage, uid) {
  const c = consentOf(read(ls), who(uid));
  return { consented: c === 'yes', off: c === 'no', unconfirmed: c === 'unconfirmed' };
}
/** The Food settings switch, for this account. Turning it on again doesn't skip the question if they never said yes. */
export function setCloudFood(on, ls = globalThis.localStorage, uid) {
  const u = who(uid), rec = read(ls);
  if (!on) { write(ls, consentSet(rec, u, false)); syncCloudConsent(false, u); return; }
  if (consentOf(rec, u) === 'yes') return;
  const next = consentSet(rec, u, false); next.by[u ? String(u) : 'none'] = { pending: Date.now() }; // on, still to be asked
  write(ls, next);
}

/** May anything go to the food AI for this person right now (before asking)? */
export function cloudFoodAllowed({ ls = globalThis.localStorage, adult = aiAllowed(), uid } = {}) {
  return !!adult && !cloudFoodState(ls, uid).off;
}

/**
 * Ask once per account, before the first photo or voice parse. Yes → remembered for this account. No → switched off
 * for this account (they can turn it on in Food settings). Where there is no confirm() (Node), nothing is asked and
 * nothing is stored.
 */
export function askCloudConsent({ ls = globalThis.localStorage, ask = globalThis.confirm, adult = aiAllowed(), uid } = {}) {
  const u = who(uid);
  if (!cloudFoodAllowed({ ls, adult, uid: u })) return false;
  if (cloudFoodState(ls, u).consented) return true;
  if (typeof ask !== 'function') return true;
  if (!ask(`${CLOUD_FOOD_CONSENT} You can turn this off in Food settings. Allow it?`)) { write(ls, consentSet(read(ls), u, false)); syncCloudConsent(false, u); return false; }
  write(ls, consentSet(read(ls), u, true)); syncCloudConsent(true, u);
  return true;
}
/** May this request still go (or its answer still be used)? The same account is signed in and its yes still stands.
 *  Checked just before sending and before every retry (20 Dec 2026, pre-launch brief §5). Never asks. */
export function stillAllowed(uid, { ls = globalThis.localStorage, adult = aiAllowed() } = {}) {
  const c = consentOf(read(ls), uid);
  // Where nothing can be asked (no confirm(): Node tests), askCloudConsent lets it go without storing a yes; same here.
  return (FOODCLOUD_CONFIG.getUid?.() ?? null) === (uid ?? null) && !!adult && (c === 'yes' || (c === 'unconfirmed' && typeof globalThis.confirm !== 'function'));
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
  const uid = who();
  if (!askCloudConsent({ ls, ask, adult, uid })) return null;
  // 20 Dec 2026 (pre-launch brief §5): the words go, and the answer is used, only for the account that agreed, and only
  // while it is still signed in and still agrees (a sign-out or another account in between drops it quietly).
  const p = pin(FOODCLOUD_CONFIG.getCloud?.() || null, { anon: true, also: () => stillAllowed(uid, { ls, adult }) });
  try {
    const items = toMealItems(await cloudVoiceParse(transcript, shortlistFor(local, search), { endpoint, fetchFn: p.fetch(fetchFn) }), lookup);
    if (!p.live()) return null;
    const have = new Set((local?.items || []).map(i => `${i.ref.t}:${i.ref.id}`));
    return items.filter(i => !have.has(`${i.ref.t}:${i.ref.id}`)); // only what the phone missed
  } catch { return null; }
}
