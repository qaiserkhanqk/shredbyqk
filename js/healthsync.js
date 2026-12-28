// Body weight and food in Apple Health (iPhone only; QK 2026-12-09, after comparing Oura, MacroFactor and MyFitnessPal).
//   Weight in:  a smart scale (Withings, Eufy, Renpho...) that writes to Apple Health fills the weekly check-in by
//               itself. The weigh-in is marked "from Apple Health" and the person can change it.
//   Weight out: a weigh-in typed in Shred is saved to Apple Health, only once writing weight is allowed.
//   Food out:   one sample per logged meal (calories, protein, carbs, fat). Each meal has a stable id (day + meal), and
//               every sample carries it as its sync identifier, so a changed meal replaces its samples in Apple Health
//               and a deleted meal deletes them. Nothing is added twice.
// Each is asked for only when the person turns it on in Settings (never at sign-up). On the website and on Android
// none of this shows and every call here does nothing.
// The pure parts (normaliseWeights, importWeights, mealGroups, foodPlan) are unit tested in tests/healthsync.test.mjs.
import { sandboxHealth } from './ownerpreview.js';
import { dayKey } from './load.js';

const DAY = 864e5;
export const WEIGHT_TYPE = 'body_mass';
export const BODY_TYPES = ['body_fat_pct', 'lean_mass']; // read only, from a smart scale (2026-12-11)
export const BODY_DAYS = 365;      // body fat is measured less often than weight
export const FOOD_TYPES = ['diet_kcal', 'diet_protein', 'diet_carbs', 'diet_fat'];
export const FOOD_WINDOW_DAYS = 30; // meals older than this are left as they are in Apple Health
export const WEIGHT_DAYS = 30;      // how far back scale weigh-ins are read

const plugin = () => sandboxHealth(globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.Health); // no writes during an owner preview
/** Only the iPhone app can write to Apple Health. Android (Health Connect) and the website: false. */
export const canSyncHealth = (P = plugin()) => !!P && globalThis.Capacitor?.getPlatform?.() === 'ios';

const r1 = v => Math.round((+v || 0) * 10) / 10;

/* ---------- Weight ---------- */
/** Checked body-weight readings from the plugin's samples: kg only, 25–350 kg, not from the future, not saved by this
 *  app itself (those are weigh-ins typed in Shred). Oldest first, one per timestamp. */
export function normaliseWeights(raw, { now = Date.now() } = {}) {
  const out = new Map();
  for (const s of raw || []) {
    if (!s || s.type !== WEIGHT_TYPE || s.mine || s.unit !== 'kg') continue;
    const kg = Number(s.value);
    if (!Number.isFinite(kg) || kg <= 25 || kg >= 350 || !Number.isFinite(s.start) || s.start > now + 5 * 60e3) continue;
    out.set(s.start, { at: s.start, kg: r1(kg), source: s.source?.name || 'Apple Health' });
  }
  return [...out.values()].sort((a, b) => a.at - b.at);
}

/** Body fat (%) and lean mass (kg) from a smart scale through Apple Health, checked: not saved by this app, not from the
 *  future, body fat 3–70%, lean mass 15–200 kg. Apple gives body fat as a fraction (unit "fraction"): only that
 *  unit is multiplied by 100, a percentage is kept, and any other unit is refused, never guessed (audit M10). Oldest first. */
export function normaliseBody(raw, { now = Date.now() } = {}) {
  const fat = new Map(), lean = new Map();
  for (const s of raw || []) {
    if (!s || s.mine || !Number.isFinite(s.start) || s.start > now + 5 * 60e3) continue;
    const v = Number(s.value), source = s.source?.name || 'Apple Health';
    if (!Number.isFinite(v)) continue;
    if (s.type === 'body_fat_pct') { const pct = s.unit === 'fraction' ? v * 100 : s.unit === '%' || s.unit === 'percent' ? v : NaN; if (pct >= 3 && pct <= 70) fat.set(s.start, { at: s.start, pct: r1(pct), source }); }
    else if (s.type === 'lean_mass' && s.unit === 'kg' && v >= 15 && v <= 200) lean.set(s.start, { at: s.start, kg: r1(v), source });
  }
  const by = m => [...m.values()].sort((a, b) => a.at - b.at);
  return { fat: by(fat), lean: by(lean) };
}

/**
 * Add scale weigh-ins to the app's weigh-ins (mutates `weights`, which is S.food.weights). `seen` lists the readings
 * already brought in once, so one the person changed or deleted never comes back. A reading within 10 minutes of a
 * weigh-in typed in the app is skipped (the same weigh-in). Returns the weigh-ins added.
 */
export function importWeights(weights, fromHealth, seen = []) {
  const known = new Set(seen), added = [];
  for (const h of fromHealth) {
    if (known.has(h.at) || weights.some(w => w.hk === h.at || (!w.hk && Math.abs(w.at - h.at) < 10 * 60e3))) { known.add(h.at); continue; }
    const w = { at: h.at, kg: h.kg, src: 'health', hk: h.at, srcName: h.source };
    weights.push(w); added.push(w); known.add(h.at);
  }
  weights.sort((a, b) => a.at - b.at);
  seen.splice(0, seen.length, ...[...known].sort((a, b) => a - b).slice(-400));
  return added;
}

/** The newest weigh-in, if it came from Apple Health and is from the last 2 days: shown as "from Apple Health". */
export function healthWeighIn(weights = [], now = Date.now()) {
  const last = [...weights].filter(w => w.at <= now).sort((a, b) => a.at - b.at).pop();
  return last && last.src === 'health' && last.at > now - 2 * DAY ? last : null;
}

/* ---------- Food ---------- */
const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack', snacks: 'Snacks', sehri: 'Sehri', iftar: 'Iftar' };
export const mealLabel = m => MEAL_LABEL[m] || (m ? String(m)[0].toUpperCase() + String(m).slice(1) : 'Meal');
/** A meal's stable id: its local day and meal name ("2026-12-09-lunch"). Editing or adding to the meal keeps the id. */
export const mealId = (day, meal) => `${day}-${String(meal || 'meal').toLowerCase().replace(/[^a-z0-9]+/g, '')}`;

/** Logged food → one total per meal per day, for entries at or after `from` (ms). */
export function mealGroups(log = [], { from = 0, now = Date.now() } = {}) {
  const by = new Map();
  for (const e of log) {
    if (!e || !Number.isFinite(e.at) || e.at < from || e.at > now + DAY) continue;
    const day = dayKey(e.at), id = mealId(day, e.meal);
    const g = by.get(id) || { id, day, meal: e.meal || 'meal', at: e.at, kcal: 0, protein: 0, carbs: 0, fat: 0, n: 0 };
    g.at = Math.min(g.at, e.at); g.kcal += +e.kcal || 0; g.protein += +e.protein || 0; g.carbs += +e.carbs || 0; g.fat += +e.fat || 0; g.n++;
    by.set(id, g);
  }
  return [...by.values()].map(g => ({ ...g, kcal: Math.round(g.kcal), protein: r1(g.protein), carbs: r1(g.carbs), fat: r1(g.fat) })).sort((a, b) => a.at - b.at);
}
/** What decides whether a meal changed. */
export const mealSig = g => `${g.at}|${g.kcal}|${g.protein}|${g.carbs}|${g.fat}`;

/**
 * What to send. `synced` is { [mealId]: { sig, v, day } } (what Apple Health already has from this app).
 * Returns { save: [meal], remove: [mealId], from } where save holds new or changed meals and remove holds meals that
 * were sent before and are no longer in the log. Only meals since `since` (when food saving was turned on) and within
 * the last FOOD_WINDOW_DAYS days are looked at.
 */
export function foodPlan(log, synced = {}, { since = 0, now = Date.now(), windowDays = FOOD_WINDOW_DAYS } = {}) {
  const from = Math.max(since, now - windowDays * DAY), fromDay = dayKey(from);
  const groups = mealGroups(log, { from, now }), ids = new Set(groups.map(g => g.id));
  const save = groups.filter(g => synced[g.id]?.sig !== mealSig(g));
  const remove = Object.entries(synced).filter(([id, s]) => !ids.has(id) && (s.day || id.slice(0, 10)) >= fromDay && (s.at == null || s.at >= from)).map(([id]) => id);
  return { save, remove, from };
}

/**
 * Bring Apple Health in line with the food log. state: { on, since, synced } (S.health.food). Writes changed meals
 * (higher sync version, so Apple Health replaces the older samples), deletes removed meals, and forgets meals older
 * than the window. Returns { saved, removed, status }.
 */
export async function syncFood(log, state, { now = Date.now(), P = plugin() } = {}) {
  if (!state?.on || !canSyncHealth(P) || !P.saveMeals) return { saved: 0, removed: 0, status: 'off' };
  const plan = foodPlan(log, state.synced ||= {}, { since: state.since || 0, now });
  let saved = 0, removed = 0;
  try {
    if (plan.save.length) {
      // The version must go up with every change; the clock in ms always does (and stays above any earlier one).
      const v = Math.max(now, ...plan.save.map(g => (state.synced[g.id]?.v || 0) + 1));
      await P.saveMeals({ meals: plan.save.map(g => ({ id: g.id, at: g.at, version: v, label: mealLabel(g.meal), kcal: g.kcal, protein: g.protein, carbs: g.carbs, fat: g.fat })) });
      for (const g of plan.save) state.synced[g.id] = { sig: mealSig(g), v, day: g.day, at: g.at };
      saved = plan.save.length;
    }
    if (plan.remove.length && P.deleteMeals) {
      await P.deleteMeals({ ids: plan.remove });
      for (const id of plan.remove) delete state.synced[id];
      removed = plan.remove.length;
    }
  } catch (e) { return { saved, removed, status: /permission/i.test(String(e?.message || e)) ? 'permission' : 'error' }; }
  const oldDay = dayKey(now - FOOD_WINDOW_DAYS * DAY);
  for (const [id, s] of Object.entries(state.synced)) if ((s.day || id.slice(0, 10)) < oldDay) delete state.synced[id];
  state.at = now;
  return { saved, removed, status: 'ok' };
}

/* ---------- Calls to the phone ---------- */
/** Apple's sheet for weight: read (from a scale) and write (what is typed in Shred). */
export async function askWeight(P = plugin()) {
  if (!canSyncHealth(P)) return { ok: false };
  try { await P.requestAuthorization({ types: [WEIGHT_TYPE, ...BODY_TYPES], write: [WEIGHT_TYPE] }); return { ok: true }; } catch { return { ok: false }; }
}
/** Apple's sheet for food: write only. */
export async function askFood(P = plugin()) {
  if (!canSyncHealth(P)) return { ok: false };
  try { await P.requestAuthorization({ types: [], write: FOOD_TYPES }); return { ok: true }; } catch { return { ok: false }; }
}
/** { type: 'authorized' | 'denied' | 'notDetermined' } for writing. Apple says this for writing (never for reading). */
export async function writeStatus(types, P = plugin()) {
  if (!canSyncHealth(P) || !P.writeStatus) return {};
  try { return (await P.writeStatus({ types }))?.status || {}; } catch { return {}; }
}
/** Scale weigh-ins of the last `days`, checked; null if the read failed. */
export async function readWeights({ today = dayKey(Date.now()), days = WEIGHT_DAYS, now = Date.now(), P = plugin() } = {}) {
  if (!canSyncHealth(P)) return [];
  try {
    const from = dayKey(Date.parse(today + 'T12:00:00') - days * DAY);
    const r = await P.read({ from, to: today, types: [WEIGHT_TYPE] });
    return normaliseWeights(r?.samples || [], { now });
  } catch { return null; }
}
/** Body fat and lean mass of the last `days`, checked; null if the read failed. */
export async function readBody({ today = dayKey(Date.now()), days = BODY_DAYS, now = Date.now(), P = plugin() } = {}) {
  if (!canSyncHealth(P)) return { fat: [], lean: [] };
  try {
    const from = dayKey(Date.parse(today + 'T12:00:00') - days * DAY);
    const r = await P.read({ from, to: today, types: BODY_TYPES });
    return normaliseBody(r?.samples || [], { now });
  } catch { return null; }
}
/** Save one typed weigh-in. True when Apple Health took it; false when not allowed (or not on an iPhone). */
export async function saveWeight(kg, at = Date.now(), P = plugin()) {
  if (!canSyncHealth(P) || !P.saveWeight) return false;
  try { return !!(await P.saveWeight({ kg, at }))?.saved; } catch { return false; }
}
