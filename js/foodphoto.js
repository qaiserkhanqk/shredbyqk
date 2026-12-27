// Photo → foods, with answers that stay the same from one photo to the next.
//
// Why the old ChatGPT feature gave different calories every time: it asked the model for calories,
// and a language model samples its answer, so the number drifted from photo to photo. Here the model
// is only allowed to do what vision is good at:
//   1. name each dish, chosen from OUR catalogue (a fixed list of ids, not free text)
//   2. count or estimate the portion in household units (rotis, katori, plate, pieces)
//   3. say what it can see: mostly meat or gravy, oil floating on top, restaurant or home setting
// The calories are then computed by js/nutrition.js, so the same dish and portion always give the
// same number. On top of that:
//   - the server asks the model several times and we keep the consensus (majority dish, median portion)
//   - results are cached by a hash of the image, so the same photo always returns the same answer
//   - the user confirms who cooked it, the one thing a camera can't see, and the app remembers it per dish
import { DISHES, DISH, estimateDish } from './nutrition.js';
import { requireAdult } from './aigate.js'; // Gemini terms: adults only (owner, 9 Dec 2026)
import { CLOUD_FOOD_CONSENT, cloudFoodState, askCloudConsent, stillAllowed, consentSaved, FOODCLOUD_CONFIG } from './foodcloud.js';
import { pin, isStale } from './owner.js';
import { CLOUD } from './cloud-config.js';

export const PHOTO_CONFIG = {
  // Photo reading uses Google Gemini through the Supabase Edge Function supabase/functions/food-vision (QK's choice,
  // 2026-12-03), which holds the Gemini key in its own secrets. The key must NEVER go in this file, the app bundle or
  // any web JS: anything shipped to a phone can be read out of it. With the Supabase project set in js/cloud-config.js
  // the address is filled in below; '' here means that. Set it only to use another server (tools/food-vision-server.mjs).
  endpoint: '',
  // Optional live fallback search (FatSecret) on the same server, e.g. 'https://your-server/food-search'.
  searchEndpoint: '',
  // One fast answer (~1–2 s); when it's unsure, a stronger model double-checks in the background (see the server).
  samples: 'fast',
  maxSide: 640,
  // Set by the app when the client is signed in: the server can require it (tools/food-vision-server.mjs).
  getToken: () => null, // smaller uploads faster on mobile data; plenty to count rotis and read a plate
};

// No address set but the Supabase project is: use its food-vision Edge Function.
if (!PHOTO_CONFIG.endpoint && CLOUD.url && CLOUD.anonKey) PHOTO_CONFIG.endpoint = CLOUD.url.replace(/\/$/, '') + '/functions/v1/food-vision';
const onSupabase = () => /\/functions\/v1\/food-vision$/.test(PHOTO_CONFIG.endpoint);
/** Where meal text and menu photos go: /food-vision/text on Supabase, /food-text on the Node server. */
export const routeFor = name => onSupabase() ? `${PHOTO_CONFIG.endpoint}/${name}` : PHOTO_CONFIG.endpoint.replace(/food-vision$/, 'food-' + name);

// The catalogue the model must choose from, with what one serving means, so portions come back in our units.
export const catalogue = () => DISHES.map(d => ({ id: d.id, name: d.name, serving: `1 ${d.serve} ≈ ${d.cooked} g` }));

const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mode = xs => { const c = {}; let best = null; for (const x of xs) { c[x] = (c[x] || 0) + 1; if (best === null || c[x] > c[best]) best = x; } return best; };
const half = v => Math.max(0.5, Math.round(v * 2) / 2);
// Two answers whose amounts differ by this factor or more (largest / smallest) disagree on the portion. 1.6 means e.g.
// 1 vs 1.5 naan still agrees but 1 vs 2 does not. Our judgement [J], kept here so it can be tuned on weighed meals.
export const PORTION = { maxSpread: 1.6 };

// samples: [{ items: [{ dish, servings, meat_share, oil, confidence, other_name }], setting }]
// A dish is kept when at least half the samples saw it. Order follows the first sample that saw it.
export function consensus(samples) {
  const ok = (samples || []).filter(s => Array.isArray(s?.items));
  if (!ok.length) return { items: [], setting: 'unsure', scene: 'plate', agreement: 0 };
  const need = Math.ceil(ok.length / 2), by = new Map();
  ok.forEach((s, si) => {
    const seen = new Set();
    s.items.forEach((it, ii) => {
      // A detection with no amount (0, negative, not a number) or zero confidence is not a sighting: it never becomes
      // "1 serving, 50% sure" (13 Dec 2026 review, food.md F4). A missing amount still means one serving.
      const sv = it?.servings == null || it.servings === '' ? 1 : +it.servings, cf = it?.confidence == null || it.confidence === '' ? 0.5 : +it.confidence;
      if (!(Number.isFinite(sv) && sv > 0) || !(Number.isFinite(cf) && cf > 0)) return;
      const id = DISH[it.dish] ? it.dish : 'other:' + String(it.other_name || 'unknown').toLowerCase().trim();
      if (seen.has(id)) { const g = by.get(id); g.servings[g.servings.length - 1] += sv; return; } // two piles of the same dish
      seen.add(id);
      if (!by.has(id)) by.set(id, { id, order: si * 100 + ii, servings: [], meat: [], oil: [], conf: [], alt: [], name: it.other_name });
      const g = by.get(id);
      g.servings.push(sv); g.meat.push(it.meat_share || 'na'); g.oil.push(it.oil || 'na'); g.conf.push(Math.min(1, cf));
      if (DISH[it.alternative] && it.alternative !== it.dish) g.alt.push(it.alternative);
    });
  });
  const items = [...by.values()].filter(g => g.servings.length >= need).sort((a, b) => a.order - b.order).map(g => ({
    dish: g.id.startsWith('other:') ? null : g.id,
    otherName: g.id.startsWith('other:') ? g.name : null,
    servings: Math.min(10, half(median(g.servings))),
    meat: ['less', 'normal', 'more'].includes(mode(g.meat)) ? mode(g.meat) : 'normal',
    oil: ['less', 'normal', 'oily'].includes(mode(g.oil)) ? mode(g.oil) : 'normal',
    confidence: g.conf.reduce((a, b) => a + b, 0) / g.conf.length,
    // The runner-up the model named most often ("naan, or roghni naan?"), or another dish the samples disagreed on.
    alternative: g.alt.length ? mode(g.alt) : null,
    agree: g.servings.length / ok.length,
    support: g.servings.length, of: ok.length, // how many of the answers saw it, to show beside "please check"
    // How much the answers agreed on the AMOUNT, kept apart from agreeing on the dish (15 Dec 2026 audit: three
    // answers said naan with 0.5, 1 and 4 servings, and the app said "sure, 1 serving"). Spread = largest over smallest
    // amount; one answer alone corroborates nothing, so its amount is never called agreed.
    portionSpread: g.servings.length > 1 ? Math.max(...g.servings) / Math.min(...g.servings) : null,
    portionUnsure: g.servings.length < 2 || Math.max(...g.servings) / Math.min(...g.servings) >= PORTION.maxSpread,
    portions: g.servings.slice(0, 6),
  }));
  const setting = mode(ok.map(s => s.setting || 'unsure'));
  const scene = mode(ok.map(s => s.scene || 'plate'));
  // How much the samples agreed overall: shown to the user as "QK is sure" vs "please check".
  const agreement = items.length ? items.reduce((a, i) => a + i.agree, 0) / items.length : 0;
  // Agreement on the dish can't vouch for the amount: portionAgreed is its own flag, and false for a single answer.
  return { items, setting, scene, agreement, samples: ok.length, portionAgreed: items.length > 0 && items.every(i => !i.portionUnsure) };
}

// Downscale to JPEG and hash it, so the same photo always maps to the same cache entry.
export async function prepareImage(file, maxSide = PHOTO_CONFIG.maxSide) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL('image/jpeg', 0.82);
  const sw = Math.min(256, c.width), sh = Math.round(c.height * sw / c.width), sc = document.createElement('canvas'); sc.width = sw; sc.height = sh;
  sc.getContext('2d').drawImage(c, 0, 0, sw, sh);
  const quality = imageQuality(sc.getContext('2d').getImageData(0, 0, sw, sh).data, sw, sh);
  const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), ch => ch.charCodeAt(0));
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
  return { dataUrl, hash, quality };
}

const CACHE_KEY = 'shred_food_photo_v1';
export const CACHE_VERSION = 'p3-' + DISHES.length; // p3 (25 Dec 2026): entries now say whether the second check finished, so older ones start fresh // prompt/consensus version + catalogue size
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch { return {}; } };
// check: 'verified' (sure first time, or the second check came back), 'pending' (second check still out) or 'failed'
// (it did not come back). Only 'verified' is ever served as a finished answer (25 Dec 2026, Brief 01 section 5: before
// this a quick, unsure read was stored as final, so an interrupted check turned a provisional read into a "checked" one).
function writeCache(hash, result, check = 'verified', samples = null) {
  const c = readCache(); c[hash] = { at: Date.now(), result, check, ...(check === 'verified' || !samples ? {} : { samples }) };
  const keys = Object.keys(c).sort((a, b) => c[b].at - c[a].at).slice(0, 40); // keep the newest 40
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(keys.map(k => [k, c[k]])))); } catch {}
}

/**
 * Photo → dishes. ctx: { hint: what the person said ("restaurant karahi"), plateCm: their usual plate,
 * usual: names of dishes they log most }. All three make the model's job easier and its answers steadier.
 */
// When many people snap at once the server says "busy, try in N seconds": wait once (up to 12 s), then give up
// politely (the app offers voice and search instead), so phones never hammer an overloaded server.
// Apple 5.1.2(i) and the privacy policy (docs/PRIVACY-POLICY.md): ask once before the first photo or meal text goes to
// the food server and its AI service. Nothing is stored until they say yes; "no" throws 'no-consent' and nothing is sent.
// Where there is no confirm() (Node tests), nothing is asked.
// One consent and one off switch for photos and voice (js/foodcloud.js), kept per account (20 Dec 2026, pre-launch
// brief §5). The yes given to the earlier wording (shred_ai_food_ok_v1) was stored for the phone, not for a person,
// so it no longer counts: whoever is signed in is asked once for themselves. Its "no" never existed (only a yes was kept).
export const AI_CONSENT_KEY = 'shred_ai_food_ok_v1';
export const AI_CONSENT_TEXT = CLOUD_FOOD_CONSENT;
export function aiConsent(ls = globalThis.localStorage, ask = globalThis.confirm, uid) {
  if (cloudFoodState(ls, uid).off) return false;
  return askCloudConsent({ ls, ask, adult: true, uid }); // the age gate is requireAdult(), checked before this
}
/** The account a read starts for, and a check that it is still that account, still agreeing (js/owner.js pin). */
export function photoPin() {
  const uid = FOODCLOUD_CONFIG.getUid?.() ?? null;
  const cloud = FOODCLOUD_CONFIG.getCloud?.() || null, sameAccount = () => (FOODCLOUD_CONFIG.getUid?.() ?? null) === uid;
  const base = pin(cloud, { anon: true, also: sameAccount }); // same account and session (consent may still be asked)
  return { ...pin(cloud, { anon: true, also: () => sameAccount() && stillAllowed(uid) }), account: uid, sameGuard: base.guard };
}
// 20 Dec 2026 (pre-launch brief §5): the busy-server retry used to wait up to 12 s and send the photo again with
// whoever was signed in by then. Now consent and the account are checked just before the first send, before the retry
// and when each answer arrives; a sign-out or another account in between stops it (a quiet stale error, js/owner.js),
// so Account A's photo is never sent, retried or answered under Account B.
async function postBusyAware(url, body, { wait = ms => new Promise(r => setTimeout(r, ms)), p = photoPin() } = {}) {
  if (!aiConsent(undefined, undefined, p.account ?? null)) throw new Error('no-consent');
  p.guard();
  for (let attempt = 0; ; attempt++) {
    p.guard();
    const token = PHOTO_CONFIG.getToken?.();
    const r = await p.fetch()(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(onSupabase() && CLOUD.anonKey ? { apikey: CLOUD.anonKey } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
    if (r.ok) return r;
    if (r.status === 503 && attempt === 0) { await wait(Math.min(12, +r.headers.get('Retry-After') || 5) * 1000 * (0.8 + Math.random() * 0.4)); continue; }
    if (r.status === 429) { const b = await r.json().catch(() => null); if (b?.error === 'limit') throw new Error(b.why === 'month' ? 'limit-month' : 'limit-day'); } // the allowance is used up (27 Dec 2026)
    throw new Error(r.status === 503 || r.status === 429 ? 'busy' : r.status === 504 ? 'timeout' : r.status === 422 ? 'not-read' : r.status === 401 ? 'sign-in' : 'server ' + r.status); // all but sign-in: offer search
  }
}
export { postBusyAware as _postBusyAware, isStale };

export const cacheCheckOf = key => readCache()[key]?.check || null;
/**
 * The second check of an unsure read. Sends the server's short-lived job id when there is one (the photo is not
 * uploaded again); if the server no longer has it (410) the photo is sent once. Never makes a food log: it only calls
 * onRefined(better) or onFailed(). The cache entry becomes 'verified' only when the answer really arrived.
 */
function secondCheck({ key, firstSamples, dataUrl, hash, quality, ctx, p, job }, onRefined, onFailed) {
  const full = { image: dataUrl, samples: 'refine', hint: ctx.hint || '', plateCm: ctx.plateCm || null, usual: ctx.usual || [] };
  const mark = check => { const c = readCache()[key]; if (c && c.check !== 'verified') writeCache(key, c.result, check, c.samples || firstSamples); };
  return (job ? postBusyAware(PHOTO_CONFIG.endpoint, { job, samples: 'refine' }, { p }).catch(e => { if (/server 4(04|10|00)/.test(e.message)) return postBusyAware(PHOTO_CONFIG.endpoint, full, { p }); throw e; }) : postBusyAware(PHOTO_CONFIG.endpoint, full, { p }))
    .then(x => x.json()).then(b => {
      p.guard(); // the double-check belongs to the account that sent the photo
      if (!Array.isArray(b.samples) || !b.samples.length) throw new Error('empty');
      const better = consensus([...firstSamples, ...b.samples]);
      writeCache(key, better, 'verified');
      onRefined?.({ ...better, refined: true, dataUrl, hash, quality });
    }).catch(e => { if (!isStale(e)) mark('failed'); onFailed?.(e); });
}
/**
 * onRefined(result): called later, only if the fast answer was unsure and the double-check came back.
 * onFailed(error): called later if that double-check did not come back; the draft stays provisional.
 * Result flags: refining (a second check is running), provisional (unsure and not being checked right now),
 * checked (nothing more to wait for).
 */
export async function recognise(file, ctx = {}, onRefined = null, onFailed = null) {
  requireAdult(); // under 18 or age unknown: stop before anything is read or sent
  if (!PHOTO_CONFIG.endpoint) throw new Error('no-endpoint');
  const p = photoPin(); // whose read this is: checked after preparing, before sending, before a retry and on every answer
  const { dataUrl, hash, quality } = await prepareImage(file);
  p.sameGuard(); // signed out or another account while the photo was being prepared: it is never sent
  // Everything the request depends on is in the key (15 Dec 2026 audit: plate size and usual foods were sent but not
  // keyed, so a changed plate size could return the old answer), plus a version so a new prompt or catalogue starts fresh.
  const key = [CACHE_VERSION, ctx.account || '', hash, ctx.hint || '', ctx.plateCm || '', [...(ctx.usual || [])].sort().join(',')].join('|');
  const hit = readCache()[key];
  if (hit && (hit.check || 'verified') === 'verified') return { ...hit.result, cached: true, checked: true, dataUrl, hash, quality };
  const online = !(globalThis.navigator && navigator.onLine === false);
  if (hit) { // read before, but its second check never finished: show the same draft and try only the check again
    if (online && Array.isArray(hit.samples) && hit.samples.length) { writeCache(key, hit.result, 'pending', hit.samples); secondCheck({ key, firstSamples: hit.samples, dataUrl, hash, quality, ctx, p, job: null }, onRefined, onFailed); return { ...hit.result, cached: true, refining: true, dataUrl, hash, quality }; }
    return { ...hit.result, cached: true, refining: false, provisional: true, dataUrl, hash, quality };
  }
  // No signal (the gym basement): say so at once instead of waiting for a timeout. The app offers search and voice,
  // which work on the phone with no server; a photo read before is answered from the cache above.
  if (!online) throw new Error('offline');
  await consentSaved(p.account ?? null); // the yes reaches the account before the first photo does (js/foodcloud.js)
  const r = await postBusyAware(PHOTO_CONFIG.endpoint, { image: dataUrl, samples: PHOTO_CONFIG.samples, hint: ctx.hint || '', plateCm: ctx.plateCm || null, usual: ctx.usual || [] }, { p });
  const body = await r.json(), first = body.samples;
  p.guard(); // signed out or switched while the answer was read: nothing is cached or shown
  const result = consensus(first), wantsCheck = !!body.refine && PHOTO_CONFIG.samples === 'fast';
  writeCache(key, result, wantsCheck ? 'pending' : 'verified', first);
  // The quiet second opinion: majority of the fast answer and two from the stronger model.
  if (wantsCheck) secondCheck({ key, firstSamples: first, dataUrl, hash, quality, ctx, p, job: typeof body.job === 'string' ? body.job : null }, onRefined, onFailed);
  return { ...result, cached: false, refining: wantsCheck, checked: !wantsCheck, dataUrl, hash, quality };
}

/**
 * Is the photo usable? Very dark or very blurry photos make the model guess. Returns { dark, blurry }.
 * pixels: RGBA bytes of a small grey-scaled copy; blur is the variance of the Laplacian (sharp edges = high).
 */
export function imageQuality(pixels, w, h) {
  const g = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0; i < w * h; i++) { g[i] = 0.299 * pixels[i * 4] + 0.587 * pixels[i * 4 + 1] + 0.114 * pixels[i * 4 + 2]; sum += g[i]; }
  const mean = sum / (w * h);
  let m = 0, m2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, lap = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i];
    m += lap; m2 += lap * lap; n++;
  }
  const variance = m2 / n - (m / n) ** 2;
  return { brightness: Math.round(mean), sharpness: Math.round(variance), dark: mean < 45, blurry: variance < 25 };
}

/** Words the app's own parser didn't catch ("kadhi chawal ki plate") → dishes from the catalogue, via the server. */
/** Read one item's calories off a photo of a menu board: { kcal, name } (kcal null when none is printed). */
export async function readMenuKcal(file, item) {
  requireAdult();
  if (!PHOTO_CONFIG.endpoint) throw new Error('no-endpoint');
  const p = photoPin(), { dataUrl } = await prepareImage(file);
  const r = await postBusyAware(routeFor('menu'), { image: dataUrl, item }, { p });
  const out = await r.json(); p.guard(); return out;
}
/** A whole menu off a photo: { place, items: [{ name, price, kcal, section }] } (kcal only where printed). */
export async function readFullMenu(file) {
  requireAdult();
  if (!PHOTO_CONFIG.endpoint) throw new Error('no-endpoint');
  const p = photoPin(), { dataUrl } = await prepareImage(file, 1600); // menu text needs more pixels than a plate
  const r = await postBusyAware(PHOTO_CONFIG.endpoint.replace(/food-vision$/, 'food-menu'), { image: dataUrl, all: true }, { p });
  const out = await r.json(); p.guard(); return out;
}
/** The numbers on a nutrition label photo (tools/food-vision-server.mjs /food-label). */
export async function readLabel(file) {
  requireAdult();
  if (!PHOTO_CONFIG.endpoint) throw new Error('no-endpoint');
  const p = photoPin(), { dataUrl } = await prepareImage(file);
  const r = await postBusyAware(PHOTO_CONFIG.endpoint.replace(/food-vision$/, 'food-label'), { image: dataUrl }, { p });
  const out = await r.json(); p.guard(); return out;
}
export async function askText(text) {
  requireAdult();
  if (!PHOTO_CONFIG.endpoint || !text.trim()) return [];
  const p = photoPin(), r = await postBusyAware(routeFor('text'), { text }, { p });
  const body = await r.json(); p.guard();
  return consensus(body.samples).items.filter(i => i.dish);
}

/**
 * Should the app ask "Is all of this yours?" A web-photo test showed the real risk: a naan seller's stack
 * logged as 15 naans (5,300 kcal), a whole karahi pan for a table as 4 servings. Ask when the model says
 * the dish is shared, when one item is a big count or volume, or when the plate totals more than a big meal.
 */
export function needsShareCheck(scene, items, totalKcal) {
  if (scene === 'shared') return true;
  if (totalKcal > 1600) return true;
  return items.some(i => (i.kind === 'bread' && i.servings > 4) || (['curry', 'rice'].includes(i.kind) && i.servings > 2.5) || i.servings > 6);
}

/* ---------- Check before logging ---------- */
// The photo gives a list to check, never a finished log: each row shows what QK thinks it is, how much, and the
// calories worked out from OUR dish data for that portion (never a number the AI made up), labelled as an estimate
// with its likely range. Nothing is logged until the person taps "Log these".

const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
/**
 * A food the model couldn't place in the catalogue ("chicken tikka masala") → the closest dish of ours, or null.
 * Every word of the dish's own name (before any bracket) must appear in what the model said; the dish with the most such words wins.
 * A one-word dish name needs 4+ letters, so "tea" can't swallow "green tea latte". Shown as a suggestion to check.
 */
export function matchByName(name) {
  const said = words(name), have = new Set(said);
  if (!said.length) return null;
  let best = null, bestN = 0;
  for (const d of DISHES) {
    const w = words(d.name.split(/[(/]/)[0]); // "Chicken tikka (leg piece)" → chicken tikka
    if (!w.length || !w.every(x => have.has(x) || have.has(x + 's') || have.has(x.replace(/s$/, '')))) continue;
    if (w.length === 1 && w[0].length < 4) continue;
    if (w.length > bestN) { best = d.id; bestN = w.length; }
  }
  return best;
}

const kcalFor = (dish, servings, meat, oil) => {
  const e = estimateDish(DISH[dish], { servings, meat, oil, portionSd: 0.3 });
  return { kcal: Math.round(e.kcal), low: e.low, high: e.high };
};

/**
 * Consensus result → rows to check. Each row: { key, dish|null, name, servings, meat, oil, alternative, confidence,
 * suggested (matched by name, please check), kcal, low, high, estimate: true, keep: true }.
 * Rows with dish null are foods we have no data for: shown, never given calories, never logged.
 */
export function reviewRows(result) {
  return (result?.items || []).map((i, n) => {
    const matched = !i.dish && i.otherName ? matchByName(i.otherName) : null, dish = i.dish || matched;
    const row = { key: 'r' + n, dish, name: dish ? DISH[dish].name : String(i.otherName || 'Unknown food'), saidName: i.otherName || null,
      servings: i.servings, meat: i.meat, oil: i.oil, alternative: i.alternative || null, confidence: i.confidence, suggested: !!matched, estimate: true, keep: !!dish };
    return dish ? { ...row, ...kcalFor(dish, row.servings, row.meat, row.oil) } : { ...row, kcal: null, low: null, high: null };
  });
}

/** One edit to a row: { servings } (halves, 0.5 to 10), { swap: true } (to the runner-up), { keep: bool }. Returns a new row. */
export function editRow(row, change) {
  let r = { ...row };
  if (change.servings != null) r.servings = Math.min(10, Math.max(0.5, Math.round(+change.servings * 2) / 2));
  if (change.swap && r.alternative && DISH[r.alternative]) r = { ...r, dish: r.alternative, alternative: r.dish, name: DISH[r.alternative].name, suggested: false };
  if (change.keep != null) r.keep = !!change.keep && !!r.dish;
  return r.dish ? { ...r, ...kcalFor(r.dish, r.servings, r.meat, r.oil) } : r;
}

/** The checked rows → a result the app logs (only kept rows with a dish of ours; the rest stay "also saw"). */
export function applyReview(result, rows) {
  const items = rows.filter(r => r.keep && r.dish).map(r => ({ dish: r.dish, otherName: null, servings: r.servings, meat: r.meat || 'normal', oil: r.oil || 'normal',
    confidence: r.confidence ?? 0.5, alternative: r.alternative && DISH[r.alternative] ? r.alternative : null, agree: 1 }));
  const unknown = rows.filter(r => !r.dish).map(r => ({ dish: null, otherName: r.name, servings: r.servings, meat: 'normal', oil: 'normal', confidence: 0, alternative: null, agree: 1 }));
  return { ...result, items: [...items, ...unknown], reviewed: true };
}
