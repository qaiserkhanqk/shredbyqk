// Check-in extras for the daily brain, saved on today's mood entry as `x` (js/mood.js keeps it):
//   ill (yes/no), irritability 0–3, cravings 0–3, breakouts (yes/no), cramps 0–3 (only with cycle tracking on),
//   notFasting (Ramadan mode: days not fasting are private and need no reason). Offered to anyone in Ramadan mode
//   since 23 Dec 2026 (acceptance journey 05): a man who is ill or travelling is not fasting that day either. [J]
// Soreness is NOT repeated here: it is already in the morning check-in (js/load.js Hooper, 1–7).
// Folded under "Anything else today?" so the check-in stays a one-tap, under-15-second thing. Pure + one HTML helper.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const SCALES = Object.freeze({ irritability: 'Irritable', cravings: 'Cravings', cramps: 'Cramps' });
export const FLAGS = Object.freeze({ ill: 'Feeling ill', breakouts: 'Breakouts', notFasting: 'Not fasting today' });
const LEVEL = ['None', 'A bit', 'Quite', 'Very'];

/** Set or toggle one extra on today's mood entry. Needs a mood entry for today (the face comes first). */
export function setExtra(log, day, key, val) {
  const list = [...(log || [])], i = list.findIndex(e => e.day === day); if (i < 0) return list;
  const x = { ...(list[i].x || {}) };
  if (key in SCALES) { const v = Math.max(0, Math.min(3, Math.round(+val))); if (x[key] === v) delete x[key]; else x[key] = v; }
  else if (key in FLAGS) { if (x[key]) delete x[key]; else x[key] = true; }
  else return list;
  list[i] = { ...list[i], x };
  if (!Object.keys(x).length) delete list[i].x;
  return list;
}
/* "I'm ill today" (31 Dec 2026). The tick above needs a mood face first, and sits deep in Mind. Said from Home's "Something changed?"
   with no mood given, the day is kept on S.illDay: no mood is made up for her. Every reader asks illOn, never one of the two alone. */
export const illOn = (S, day) => !!day && (S?.illDay === day || !!(S?.moodLog || []).find(e => e?.day === day)?.x?.ill);
export function sayIll(S, day, on = true) {
  if (illOn(S, day) === !!on) return;
  if (!on) delete S.illDay;
  const e = (S.moodLog || []).find(x => x.day === day);
  if (e) { if (!!e.x?.ill !== !!on) S.moodLog = setExtra(S.moodLog, day, 'ill'); } else if (on) S.illDay = day;
}
/** A mood given after "I'm ill": the tick moves onto it, so Mind shows it on and can take it off. */
export function moveIll(S, day) { if (S?.illDay !== day || !(S.moodLog || []).some(e => e.day === day)) return; delete S.illDay; if (!illOn(S, day)) S.moodLog = setExtra(S.moodLog, day, 'ill'); }
/** The folded chips. opts: { cycleOn, ramadanOn } (ramadanFemale is the old name for ramadanOn and still works). */
export function extrasHTML(cur, { cycleOn = false, ramadanFemale = false, ramadanOn = ramadanFemale, skip = [] } = {}) { // skip: scales already answered today in the Cycle log (one flow, 23 Dec 2026)
  if (!cur) return '';
  const x = cur.x || {}, n = Object.keys(x).length;
  const flag = k => `<button type="button" class="mood-chip${x[k] ? ' on' : ''}" data-mood="x:${k}" aria-pressed="${!!x[k]}">${esc(FLAGS[k])}</button>`;
  const scale = k => `<div class="mood-energy" role="group" aria-label="${esc(SCALES[k])}"><span class="muted small">${esc(SCALES[k])}</span>${LEVEL.map((w, v) => `<button type="button" class="mood-chip${x[k] === v ? ' on' : ''}" data-mood="x:${k}=${v}" aria-pressed="${x[k] === v}">${w}</button>`).join('')}</div>`;
  return `<details class="mood-extras" id="moodExtras"${n ? ' open' : ''}><summary class="muted small">Anything else today?${n ? ` (${n})` : ''}</summary>
    <div class="mood-energy" role="group" aria-label="Today">${flag('ill')}${flag('breakouts')}${ramadanOn ? flag('notFasting') : ''}</div>
    ${skip.includes('irritability') && x.irritability == null ? '' : scale('irritability')}${skip.includes('cravings') && x.cravings == null ? '' : scale('cravings')}${cycleOn && !(skip.includes('cramps') && x.cramps == null) ? scale('cramps') : ''}
  </details>`;
}
