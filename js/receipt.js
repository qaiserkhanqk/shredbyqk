// The receipt after an action (QK client-journey brief §2 step 7, 19 Dec 2026). Pure; js/app.js draws it on Home.
// After a meal is logged, Home's primary card becomes a receipt for a short while: what was saved ("Lunch saved ·
// 1 roti and daal"), Edit, Undo, one verified fact (how many meals today's diary holds) and a natural stopping point.
// If the phone could not save it, the receipt says so and offers Retry: the meal is still in the app's memory (the draft),
// nothing is lost and nothing is claimed as saved.
//
// RECEIPT_MINUTES is a judgement [J] (QK brief: "a receipt replaces the primary card"; no study sets the length): long
// enough to come back to Home from Nutrition, short enough that the next action takes over the same afternoon.
export const RECEIPT_MINUTES = 20;
const MEAL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack', snacks: 'Snack', suhoor: 'Suhoor', sehri: 'Sehri', iftar: 'Iftar' };

/** Only real, kept records: not deleted, not waiting for confirmation, not a demo. */
const real = e => !!e && !e.deleted && e.confirmed !== false && !e.demo && Number.isFinite(+e.at);

/** "1 roti", "daal": the amount when it names the food, otherwise the food's name (no "1 katori (≈150 g) daal"). */
export function itemText(e = {}) {
  const name = String(e.name || '').trim(), lbl = String(e.label || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  const first = name.split(/\s+/)[0]?.toLowerCase();
  if (lbl && first && lbl.toLowerCase().includes(first)) return lbl;
  return name.toLowerCase() === name ? name : name.charAt(0).toLowerCase() + name.slice(1);
}
const join = xs => xs.length <= 1 ? (xs[0] || '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

/**
 * The receipt to show now, or null. S = app state; opts = { now, saved (false when the last save to the phone failed),
 * dismissed (receipt ids the person closed) }. Returns { kind, id, ids, title, items, line, saved, mealsToday }.
 */
export function receipt(S = {}, { now = Date.now(), saved = true, dismissed = [], dayStart = null } = {}) {
  const log = (S.food?.log || []).filter(real);
  if (!log.length) return null;
  const last = log.reduce((a, b) => (+b.at > +a.at ? b : a));
  const loggedAt = +(last.loggedAt ?? last.at);
  if (now - loggedAt > RECEIPT_MINUTES * 60e3 || loggedAt > now + 60e3) return null;
  // The same meal, logged together (within five minutes of the last item), is one receipt.
  const group = log.filter(e => e.meal === last.meal && Math.abs(+(e.loggedAt ?? e.at) - loggedAt) <= 5 * 60e3).sort((a, b) => +a.at - +b.at);
  const id = `meal:${last.id}`;
  if (dismissed.includes(id)) return null;
  const title = MEAL[String(last.meal || '').toLowerCase()] || 'Meal';
  const items = group.map(itemText).filter(Boolean);
  const start = dayStart ?? (() => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); })();
  const meals = new Set(log.filter(e => +e.at >= start && +e.at <= now + 60e3).map(e => e.meal || e.id)).size;
  return {
    kind: 'meal', id, ids: group.map(e => e.id), title, items, saved,
    line: saved ? `${title} saved · ${join(items)}` : `${title} not saved on this phone yet · ${join(items)}`,
    mealsToday: meals,
  };
}
