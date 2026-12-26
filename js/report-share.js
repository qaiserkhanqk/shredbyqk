// What may leave the phone from a monthly report (Mind and Digital Twin brief, item 6, 26 Dec 2026).
// Before: the coach's copy took every saved summary line that did not match a list of private words, so a new line, a
// new language or a private figure inside an approved card went through. Now nothing written is copied. Each card is
// built again from its approved figures below: the label, unit and wording come from here, only the numbers from the
// report. Anything not listed is left out. Used by the coach's copy (js/brain-today.js coachReport) and the social card
// (js/brain-report.js shareCard). Pure; tests/report-share.test.mjs.
//
// Left out on purpose: Resting heart rate (it is read from the phone's health app, and privacy.html says heart rate is
// never sent to a coach). Mind, sleep, cycle, bloods, rehab, skin and hair have no entry at all.
const SINGULAR = { ' weeks': ' week', ' days': ' day', ' sessions': ' session', ' runs': ' run', ' nights': ' night', ' hairs': ' hair' };
/** ' weeks' after 1 (or -1) reads ' week': '+1 week', '1 day', '1 session'. Other units are left as they are. */
export const unitFor = (n, unit) => (Math.abs(+n) === 1 && SINGULAR[unit] ? SINGULAR[unit] : unit);
/** A metric with its change vs last month. better: 'up' | 'down' | null (null = no good or bad direction). */
export function metric(label, v, p, { unit = '', better = 'up', fmt = x => x, round = 0 } = {}) {
  if (v == null) return null;
  const k = 10 ** round, delta = p == null ? null : Math.round((v - p) * k) / k;
  const arrow = delta == null || delta === 0 ? '→' : delta > 0 ? '↑' : '↓';
  const good = delta == null || !better || delta === 0 ? null : (delta > 0) === (better === 'up');
  return { label, value: v, prev: p ?? null, delta, unit, arrow, good, text: `${fmt(v)}${unitFor(v, unit)}`, change: delta == null ? 'new' : `${delta > 0 ? '+' : ''}${fmt(delta)}${unitFor(delta, unit)}` };
}
const big = v => Math.round(v).toLocaleString('en-GB'), LIFT = { unit: ' kg', round: 1 };
/** Approved figures by card. social: false = the coach may see it, a social card never shows it. */
export const APPROVED = Object.freeze({
  training: { title: 'Training', f: { Sessions: {}, 'Total volume': { unit: ' kg', fmt: big }, 'Average session effort': { unit: '/10', better: null, round: 1 }, 'Longest weekly streak': { unit: ' weeks' } } },
  form: { title: 'Form and weak spots', f: { 'Camera checks': {}, 'Good reps': { unit: '%' }, 'Faults found': { better: 'down' }, 'Weak spots fixed': {}, 'Correctives done': {} } },
  cardio: { title: 'Conditioning and cardio', f: { 'Cardio minutes': {}, Runs: {}, Distance: { unit: ' km', round: 1 } } },
  nutrition: { title: 'Nutrition', f: { 'Protein target hit': { unit: '% of days' }, 'Days logged': {}, 'Average calories': { unit: ' kcal', better: null, fmt: big, social: false }, 'Average protein': { unit: ' g' }, 'Weight change': { unit: ' kg', better: null, round: 1, social: false } } },
  habits: { title: 'Habits', f: { 'Coffee before 1 p.m.': { unit: ' days' }, 'Morning light': { unit: ' days' }, 'Wind-down': { unit: ' days' }, 'Habits ticked': {} } },
  biomech: { title: 'Biomechanics', f: { 'Weak spots found': { better: 'down' }, 'Ankle bend': { unit: '°' }, 'Overhead reach': { unit: '°' }, 'Squat depth (knee angle)': { unit: '°', better: 'down' }, 'Hip hinge': { unit: '°', better: 'down' } } },
});
const fin = v => typeof v === 'number' && Number.isFinite(v);
function figure(id, m, social) {
  const own = APPROVED[id].f, known = Object.hasOwn(own, m?.label), lift = id === 'training' && /^Best [a-z][A-Za-z0-9]{1,40}$/.test(m?.label); // an exercise id, one word
  const o = known ? own[m.label] : lift ? LIFT : null;
  if (!o || !fin(m.value) || (social && o.social === false)) return null;
  const out = metric(m.label, m.value, fin(m.prev) ? m.prev : null, o);
  if (id === 'training' && m.label === 'Sessions') { const plan = /^\d{1,3} of (\d{1,3})$/.exec(m.text || ''); if (plan) out.text = `${m.value} of ${plan[1]}`; }
  return out;
}
/** One approved card, rebuilt, or null when it holds nothing approved. */
export function approvedFeature(f, { social = false } = {}) {
  if (!f || !Object.hasOwn(APPROVED, f.id)) return null;
  const seen = new Set(), metrics = [f.headline, ...(Array.isArray(f.metrics) ? f.metrics : [])].map(m => figure(f.id, m, social)).filter(m => m && !seen.has(m.label) && seen.add(m.label));
  return metrics.length ? { id: f.id, title: APPROVED[f.id].title, headline: metrics[0], metrics } : null;
}
/** Short lines for the coach: each approved card's first figure. */
export const approvedLines = features => features.map(({ headline: h }) => `${h.label}: ${h.text}${h.change !== 'new' ? `, ${h.change}` : ''}`);
