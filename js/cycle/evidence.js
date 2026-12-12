// Ovulation evidence, per cycle (QK 2026-12-10). Pure; tests/cycle-evidence.test.mjs; reasoning in docs/cycle-logic.md.
// For women with or without a watch, with regular or irregular cycles, with or without PMOS (previously called PCOS).
// The app uses the best evidence she has and says how sure it is. It never infers a cause, never estimates a hormone
// level, and is not contraception.
//
//  Strong  a sustained temperature rise ("3 over 6") PLUS a positive PdG strip in the same cycle, or a lab
//          progesterone blood test about 7 days before the next period, at or above the lab's own range.
//  Medium  a sustained temperature rise alone, or a positive PdG strip alone.
//  Weak    a positive LH strip only (natural cycles that are not PMOS, and only while LH looks reliable for her).
//  None    bleeds and symptoms only: "We can't confirm ovulation without a temperature or progesterone test".
//
// Temperature: a watch (sleeping wrist temperature, Apple Health), or a basal thermometer logged by hand each morning
// (typed in Shred, or a Bluetooth thermometer that writes to Apple Health). Readings she marked "maybe off" (late,
// unwell, alcohol, poor sleep) are left out.
// LH unreliable: in any one cycle, LH positives on 3 or more days that are not all in a row, or spread over more than
// 5 days → LH is not used for her any more (window, confirmation or the weak level). No cause is ever named.

const DAY = 864e5;
const addDays = (k, n) => new Date(Date.parse(k + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const diffDays = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY);
const isDate = k => /^\d{4}-\d{2}-\d{2}$/.test(k || '');

export const LEVELS = Object.freeze({ strong: 'Strong', medium: 'Medium', weak: 'Weak', none: 'None' });
export const OFF_REASONS = Object.freeze({ late: 'Taken late', ill: 'Unwell', alcohol: 'Alcohol', sleep: 'Poor sleep' });
export const NONE_TEXT = 'We can\'t confirm ovulation without a temperature or progesterone test.';
export const CHEAPEST = 'The cheapest way: a basal thermometer and 30 seconds each morning before you get up, or progesterone (PdG) test strips.';
export const LH_UNRELIABLE_TEXT = 'Your strips showed several positives this cycle. Strips can be less reliable for some women, so we\'re using temperature and progesterone instead.';
export const RULE = Object.freeze({ over: 6, run: 3, lhPositiveDays: 3, lhSpreadDays: 5, labBeforePeriod: [5, 9] });

/* ---------- "3 over 6" ---------- */
/** Readings she can use: not marked "maybe off", one per day per kind. */
export const usable = temps => (temps || []).filter(t => t && isDate(t.date) && Number.isFinite(+t.value) && !t.off);
/**
 * The classic "3 over 6" rule in [from, to): the first 3 readings in a row that are each higher than all of the 6
 * readings before them. Basal temperature first (typed or from a thermometer), then wrist temperature (a watch).
 * @returns { date (first high day), kind, coverline, highs: [date] } or null
 */
export function threeOverSix(temps, from, to) {
  for (const kind of ['bbt', 'wrist']) {
    const ts = usable(temps).filter(t => t.kind === kind && t.date >= from && t.date < to).sort((a, b) => a.date.localeCompare(b.date));
    for (let i = RULE.over; i + RULE.run <= ts.length; i++) {
      const six = ts.slice(i - RULE.over, i), coverline = Math.max(...six.map(t => +t.value)), run = ts.slice(i, i + RULE.run);
      // The 6 must be recent (within 10 days) and the 3 consecutive days, so gaps don't fake a rise.
      if (diffDays(six[0].date, run[0].date) > 10) continue;
      if (run.every((t, j) => +t.value > coverline && (j === 0 || diffDays(run[j - 1].date, t.date) === 1))) return { date: run[0].date, kind, coverline: +coverline.toFixed(2), highs: run.map(t => t.date) };
    }
  }
  return null;
}
/** The coverline to draw for this cycle: the highest of the 6 readings before the rise, or null. */
export const coverline = (temps, from, to) => threeOverSix(temps, from, to)?.coverline ?? null;

/* ---------- LH unreliable ---------- */
/** True when, in one cycle, LH positives are on 3+ days that are not all in a row, or spread over more than 5 days. */
export function lhOddInCycle(posDates = []) {
  const d = [...new Set(posDates)].filter(isDate).sort(); if (d.length < 2) return false;
  const spread = diffDays(d[0], d.at(-1)) + 1, allInRow = d.every((x, i) => i === 0 || diffDays(d[i - 1], x) === 1);
  return spread > RULE.lhSpreadDays || (d.length >= RULE.lhPositiveDays && !allInRow);
}
/** First cycle where LH looked odd (it stays that way for her): { start } or null. */
export function lhUnreliable({ starts = [], strips = [], today }) {
  const s = [...new Set(starts)].filter(isDate).sort();
  const bounds = s.length ? s.map((st, i) => [st, s[i + 1] || addDays(today, 1)]) : [['0000-01-01', addDays(today, 1)]];
  if (s.length) bounds.unshift(['0000-01-01', s[0]]);
  for (const [a, b] of bounds) {
    const pos = strips.filter(x => x.kind === 'lh' && x.result === 'positive' && x.date >= a && x.date < b).map(x => x.date);
    if (lhOddInCycle(pos)) return { start: a === '0000-01-01' ? pos.sort()[0] : a };
  }
  return null;
}

/* ---------- The ladder ---------- */
/**
 * Per cycle (most recent 6): { start, end, level, by: [...], text }.
 * @param ctx { starts, strips, temps, labs: [{ date, value, lo, hi }] progesterone blood tests, status: 'natural'|'pmos'|…,
 *   lhReliable: boolean, today }
 */
export function evidenceByCycle({ starts = [], strips = [], temps = [], labs = [], status = 'natural', lhReliable = true, today }) {
  const s = [...new Set(starts)].filter(isDate).sort(), out = [];
  const lhAllowed = lhReliable && ['natural', 'thyroid', 'irregular'].includes(status);
  for (let i = 0; i < s.length; i++) {
    const start = s[i], next = s[i + 1] || null, end = next || addDays(today, 1), inC = d => d >= start && d < end;
    const rise = threeOverSix(temps, start, end);
    const pdg = strips.find(x => x.kind === 'pdg' && x.result === 'positive' && inC(x.date));
    const lab = next ? labs.find(l => isDate(l.date) && inC(l.date) && diffDays(l.date, next) >= RULE.labBeforePeriod[0] && diffDays(l.date, next) <= RULE.labBeforePeriod[1] && l.lo != null && +l.value >= +l.lo) : null;
    const lh = lhAllowed && strips.some(x => x.kind === 'lh' && x.result === 'positive' && inC(x.date));
    let level = 'none', by = [];
    if (lab) { level = 'strong'; by = ['lab']; }
    else if (rise && pdg) { level = 'strong'; by = ['temperature', 'pdg']; }
    else if (rise || pdg) { level = 'medium'; by = [rise ? 'temperature' : 'pdg']; }
    else if (lh) { level = 'weak'; by = ['lh']; }
    out.push({ start, end: next, level, by, rise, text: textFor(level, by, rise) });
  }
  return out.slice(-6);
}
const BY = { lab: 'a progesterone blood test about a week before your period', temperature: 'a sustained temperature rise', pdg: 'a positive progesterone (PdG) test', lh: 'a positive LH test only' };
function textFor(level, by, rise) {
  if (level === 'none') return NONE_TEXT;
  const what = by.map(b => BY[b]).join(' and ');
  return { strong: `Ovulation confirmed, strong evidence: ${what}.`, medium: `Ovulation likely, medium evidence: ${what}.`, weak: `Weak evidence: ${what}. An LH test shows a surge, not that ovulation happened.` }[level]
    + (rise?.kind === 'wrist' && level !== 'weak' ? ' (Temperature from your watch.)' : '');
}
/** The one line about LH being unreliable for her, plus "Talk to your doctor." when her cycles are irregular too. */
export const lhLine = irregular => (irregular ? `${LH_UNRELIABLE_TEXT} Talk to your doctor.` : LH_UNRELIABLE_TEXT);

/* ---------- Morning reminder (opt-in) ---------- */
/** The next 7 mornings at hh:mm, as local reminders for the 'bbt' channel. */
export function bbtReminders({ on, hour = 6, minute = 30, now = Date.now() } = {}) {
  if (!on) return [];
  const out = [];
  for (let d = 0; out.length < 7 && d < 8; d++) {
    const t = new Date(now); t.setDate(t.getDate() + d); t.setHours(hour, minute, 0, 0);
    if (t.getTime() > now) out.push({ key: `bbt-${t.toISOString().slice(0, 10)}`, at: t.getTime(), url: './?tab=bloods', title: 'Morning temperature', body: 'Before you get up: take your temperature and log it in one tap.' });
  }
  return out;
}

/* ---------- Chart ---------- */
/** A small SVG of this cycle's temperatures with the coverline. Readings marked "maybe off" are drawn hollow and not used. */
export function chartSVG(temps, from, to, { w = 320, h = 120 } = {}) {
  const all = (temps || []).filter(t => t.date >= from && t.date < to && (t.kind === 'bbt' || t.kind === 'wrist'));
  const kind = all.some(t => t.kind === 'bbt') ? 'bbt' : 'wrist', ts = all.filter(t => t.kind === kind).sort((a, b) => a.date.localeCompare(b.date));
  if (ts.length < 2) return '';
  const vals = ts.map(t => +t.value), cl = coverline(temps, from, to), lo = Math.min(...vals, cl ?? Infinity) - 0.1, hi = Math.max(...vals, cl ?? -Infinity) + 0.1;
  const days = Math.max(1, diffDays(from, ts.at(-1).date)), x = d => 8 + (diffDays(from, d) / days) * (w - 16), y = v => h - 8 - ((v - lo) / (hi - lo)) * (h - 16);
  const used = ts.filter(t => !t.off), path = used.map((t, i) => `${i ? 'L' : 'M'}${x(t.date).toFixed(1)},${y(+t.value).toFixed(1)}`).join('');
  return `<svg class="bbt-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${kind === 'bbt' ? 'Basal' : 'Wrist'} temperature this cycle${cl != null ? `, coverline ${cl} °C` : ''}">
    ${cl != null ? `<line class="bbt-cover" x1="0" x2="${w}" y1="${y(cl).toFixed(1)}" y2="${y(cl).toFixed(1)}" stroke="currentColor" stroke-dasharray="4 3" opacity=".6"/>` : ''}
    <path d="${path}" fill="none" stroke="currentColor" stroke-width="1.5"/>
    ${ts.map(t => `<circle cx="${x(t.date).toFixed(1)}" cy="${y(+t.value).toFixed(1)}" r="3" ${t.off ? 'fill="none" stroke="currentColor" opacity=".5" class="bbt-off"' : 'fill="currentColor"'}/>`).join('')}</svg>`;
}
