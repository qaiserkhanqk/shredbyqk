// Shared menus: the two ways a restaurant's menu reaches every client.
//
// 1. Menu from photos, approved by QK. A client photographs a printed menu (or a delivery-app screenshot). The photo
//    server reads the item names, prices and any calories printed; the app ties each item to the closest dish model
//    (js/menus.js suggestDish), so a number is never invented. The client can use it straight away; it goes to QK's
//    dashboard, and once QK approves it every client finds that menu in search, marked "Approved by QK".
// 2. Verified by the restaurant. When a restaurant sends its own calories (a recipe or nutrition sheet), QK enters
//    them on the dashboard and the place gets a "Verified by the restaurant" badge; its numbers replace the estimates.
//
// Everything here is plain data in, plain data out, so it is unit tested without a network or a page.
// Server tables (supabase/schema.sql): menu_submissions (client → their coach) and shared_places (read by all).
import { DISH, estimate } from './nutrition.js';
import { suggestDish } from './menus.js';
import { parseMeal } from './foodtext.js';

export const MAX_ITEMS = 150;
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const kcalOk = k => { const x = Math.round(+k); return k != null && k !== '' && Number.isFinite(x) && x >= 20 && x <= 5000 ? x : null; };
const grams = v => { const x = +v; return v != null && v !== '' && Number.isFinite(x) && x >= 0 && x <= 400 ? Math.round(x * 10) / 10 : null; };
const price = v => { const m = String(v ?? '').match(/\d[\d,]*(\.\d+)?/); const x = m ? Math.round(+m[0].replace(/,/g, '')) : 0; return x > 0 && x < 1e6 ? x : null; };
const servingsOk = v => { const x = +v; return Number.isFinite(x) && x >= 0.25 && x <= 6 ? Math.round(x * 100) / 100 : 1; };
export const placeKey = (name, city = '') => `${str(name, 80).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()}|${str(city, 40).toLowerCase()}`;
const R = { style: 'restaurant', styleKnown: true };

/**
 * On a menu, "half" and "full" next to a karahi or handi mean half a kilo (serves 2) and a kilo (serves 4), as the
 * built-in menus model them (2.8 and 5.6 servings), not half a bowl. null when the line doesn't say.
 */
export function menuPortion(name, d) {
  if (d?.kind !== 'curry') return null;
  const n = String(name).toLowerCase();
  if (/\b(full|1\s*kg|one kg)\b/.test(n)) return 5.6;
  if (/\b(half|1\/2|½|half kg|0\.5\s*kg|500\s*g(m|ms)?)\b|½/.test(n)) return 2.8;
  if (/\b(quarter|1\/4|250\s*g(m|ms)?)\b/.test(n)) return 1.4;
  return null;
}

/**
 * The closest dish model for a menu line, with its portion: the app's own meal reader first (it knows "half", "4 pcs",
 * "single" and Urdu spellings: "Chicken Karahi (half)" is half a karahi, not a chargha), then the name-word match.
 */
export function matchDish(name) {
  let it = null; try { it = parseMeal(name).items?.[0] || null; } catch { it = null; }
  if (it?.ref?.t === 'dish' && DISH[it.ref.id]) return { dish: it.ref.id, servings: menuPortion(name, DISH[it.ref.id]) ?? servingsOk(it.opts?.servings ?? 1), sure: true };
  // A sound-alike guess only: shown, but left unticked for the person to check.
  const d = suggestDish(name, 1)[0];
  return { dish: d?.id || null, servings: 1, sure: false };
}

/** What the photo server read ({ place, items: [{ name, price, kcal, section }] }) → menu rows tied to dish models. */
export function mapMenu(read) {
  const seen = new Set();
  return (Array.isArray(read?.items) ? read.items : []).slice(0, MAX_ITEMS).map(r => {
    const name = str(r?.name, 80); if (!name || seen.has(name.toLowerCase())) return null; seen.add(name.toLowerCase());
    const m = matchDish(name);
    return { name, price: price(r.price), kcal: kcalOk(r.kcal), dish: m.dish, servings: m.servings, on: !!m.dish && m.sure, unsure: !m.sure };
  }).filter(Boolean);
}

/** Calories shown for one row: printed on the menu if it was, else the dish model's restaurant estimate. */
export function rowKcal(it) {
  if (kcalOk(it.kcal)) return kcalOk(it.kcal);
  return DISH[it.dish] ? Math.round(estimate({ t: 'dish', id: it.dish }, { ...R, servings: servingsOk(it.servings) }).kcal) : null;
}

/** The menu's (or restaurant's) calories, with protein, carbs and fat split the way the dish usually is. */
function officialFor(it, source) {
  const kcal = kcalOk(it.kcal); if (!kcal || !DISH[it.dish]) return null;
  const e = estimate({ t: 'dish', id: it.dish }, { ...R, servings: servingsOk(it.servings) }), k = kcal / (e.kcal || kcal), r1 = v => Math.round(v * k * 10) / 10;
  const given = [it.protein, it.carbs, it.fat].map(grams);
  return { kcal, protein: given[0] ?? r1(e.protein), carbs: given[1] ?? r1(e.carbs), fat: given[2] ?? r1(e.fat), source, ...(given.some(x => x != null) ? { macros: 'given' } : {}) };
}

/**
 * Clean one menu (from a client's submission, QK's edit, or a server row) so nothing odd reaches search or the database:
 * names trimmed, only known dish models, calories within 20–5,000, at most 150 items. Returns null when nothing is left.
 */
export function cleanMenu(m) {
  const name = str(m?.name ?? m?.place, 80); if (!name) return null;
  const seen = new Set();
  const items = (Array.isArray(m?.items) ? m.items : []).slice(0, MAX_ITEMS).map(it => {
    const n = str(it?.name, 80); if (!n || !DISH[it?.dish] || seen.has(n.toLowerCase())) return null; seen.add(n.toLowerCase());
    return { name: n, dish: it.dish, servings: servingsOk(it.servings), kcal: kcalOk(it.kcal), protein: grams(it.protein), carbs: grams(it.carbs), fat: grams(it.fat), price: price(it.price) };
  }).filter(Boolean);
  if (!items.length) return null;
  return { name, city: str(m?.city, 40), area: str(m?.area, 60), items };
}

/** A client's checked rows → a submission for QK (and the place they can use on their own phone straight away). */
export function submission(name, city, rows, now = Date.now()) {
  const m = cleanMenu({ name, city, items: (rows || []).filter(r => r.on) });
  return m ? { id: 'm' + now.toString(36) + Math.random().toString(36).slice(2, 6), ...m, at: now, status: 'pending' } : null;
}
/** The submission as the client's own place (search finds it before QK has looked; marked "Waiting for QK"). */
export function ownPlace(sub) {
  return { id: 'u-' + sub.id, name: sub.name, city: sub.city || undefined, pending: sub.status === 'pending', items: sub.items.map(it => ({ name: it.name, dish: it.dish, opts: { ...R, servings: it.servings }, ...(it.kcal ? { official: officialFor(it, 'the menu (your photo)') } : {}) })) };
}
export const submissionRow = (uid, sub) => ({ id: sub.id, client_id: uid, name: sub.name, city: sub.city || null, items: sub.items, created_at: new Date(sub.at).toISOString() });

/**
 * A shared_places row → a place search understands. verified = { by: 'restaurant', source, at } gives the badge and makes
 * every item with calories "official" from the restaurant; an approved photo menu uses the printed calories where shown.
 */
export function sharedPlace(row) {
  const m = cleanMenu(row); if (!m) return null;
  const v = row.verified && typeof row.verified === 'object' ? { source: str(row.verified.source, 120) || 'the restaurant', at: str(row.verified.at, 10) } : null;
  const src = v ? `${m.name} (sent by the restaurant${v.at ? `, ${v.at}` : ''})` : 'the menu (photo, approved by QK)';
  return {
    id: 's-' + str(row.id || placeKey(m.name, m.city), 60).replace(/[^\w|-]/g, '-'), name: m.name, city: m.city || undefined, area: m.area || undefined, type: 'Restaurant',
    shared: true, approved: true, verified: v, updated: str(row.updated_at, 30),
    items: m.items.map(it => ({ name: it.name, dish: it.dish, opts: { ...R, servings: it.servings }, ...(it.kcal ? { official: officialFor(it, src) } : {}) })),
  };
}

/** Restaurant sheet pasted by QK: one item a line, "Name, kcal[, protein, carbs, fat]" (tabs or commas, as a spreadsheet copies). */
export function parseSheet(text) {
  const out = [], bad = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim(); if (!line || /^(item|name|dish)\b/i.test(line)) continue;
    const cells = line.split(/\t|,|;|\s{2,}/).map(c => c.trim()).filter(Boolean);
    const nums = []; while (cells.length > 1 && /^\d+(\.\d+)?\s*(kcal|cal|g)?$/i.test(cells[cells.length - 1])) nums.unshift(parseFloat(cells.pop()));
    const name = str(cells.join(' '), 80), kcal = kcalOk(nums[0]);
    if (!name || !kcal) { bad.push(line.slice(0, 60)); continue; }
    const m = matchDish(name);
    out.push({ name, kcal, protein: grams(nums[1]), carbs: grams(nums[2]), fat: grams(nums[3]), dish: m.dish, servings: m.servings, on: !!m.dish && m.sure, unsure: !m.sure });
  }
  return { rows: out.slice(0, MAX_ITEMS), bad };
}

/** Coach dashboard: pending submissions, newest first, with the client's name; already-shared places are marked. */
export function pendingList(subs = [], profiles = [], shared = []) {
  const who = Object.fromEntries(profiles.map(p => [p.id, p.name || 'A client'])), have = new Set(shared.map(s => placeKey(s.name, s.city)));
  return subs.filter(s => (s.status || 'pending') === 'pending').map(s => ({ ...s, who: who[s.client_id] || 'A client', exists: have.has(placeKey(s.name, s.city)) }))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}
