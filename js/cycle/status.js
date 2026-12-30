// Cycle status engine (QK 2026-12-10). Pure; rules in js/cycle/status-rules.js, reasoning in docs/cycle-logic.md,
// tests in tests/cycle-status.test.mjs.
//  • Her "Your cycle" answers (sign-up or cycle settings) → one status → what the cycle features show or hide.
//  • The answers are stored in the encrypted cycle store (s.setup) and mirrored into the existing situations, so the
//    reminders, doctor checks and midlife and premenstrual modes keep working from the same source.
//  • PMOS (previously called PCOS; renamed 2026, same rules): LH-only positives ignored; the app lists what was logged and never confirms ovulation (25 Dec 2026).
//  • The irregular-periods card: 3 months, with a high training load or low energy intake; never names a cause.
import { ALIASES, CONTRACEPTION, HORMONAL, AFFECTS, REGULARITY, TO_SITUATION, ORDER, RULES, IRREGULAR, IRREGULAR_CARD, GAP_UNCONFIRMED_CARD } from './status-rules.js';

const DAY = 864e5;
const addDays = (k, n) => new Date(Date.parse(k + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const diffDays = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY);
const localDay = (t = Date.now()) => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const isDate = k => /^\d{4}-\d{2}-\d{2}$/.test(k || '');

/** Cleans her answers: { contraception, affects: [], regularity, at }. Anything unknown is dropped (all optional). */
export function cleanSetup(x = {}, at = new Date().toISOString()) {
  const affects = [...new Set((x.affects || []).map(k => ALIASES[k] || k).filter(k => k in AFFECTS))];
  return {
    contraception: x.contraception in CONTRACEPTION ? x.contraception : null,
    affects: affects.includes('none') ? ['none'] : affects,
    regularity: x.regularity in REGULARITY ? x.regularity : null,
    at: x.at || at,
  };
}
/** Toggle one "affects" answer: "None" clears the rest, and anything else clears "None". */
export function toggleAffect(list = [], key) {
  key = ALIASES[key] || key; list = list.map(k => ALIASES[k] || k);
  if (!(key in AFFECTS)) return list;
  if (key === 'none') return list.includes('none') ? [] : ['none'];
  const l = list.filter(k => k !== 'none');
  return l.includes(key) ? l.filter(k => k !== key) : [...l, key];
}

/** Which situations (js/cycle/model.js) her answers switch on. */
export function situationsFor(setup) {
  const on = new Set();
  if (HORMONAL.includes(setup?.contraception)) on.add(TO_SITUATION.hormonal);
  for (const a of setup?.affects || []) if (TO_SITUATION[a]) on.add(TO_SITUATION[a]);
  return on;
}
/** Applies her answers to a cycle state: stores s.setup and switches the matching situations on or off.
 *  setSituation is passed in (model.js) so this file stays free of the store's consent rules. */
export function applySetup(s, raw, setSituation, { at } = {}) {
  const before = situationsFor(s.setup), setup = cleanSetup(raw, at), after = situationsFor(setup), was = s.setup?.contraception, natural = c => c === 'no' || c === 'copperIud';
  // The day "Other" contraception ended (it may hold hormones; the others are in the situation log). fertile.js waits from it.
  const since = was === 'other' && natural(setup.contraception) ? localDay(setup.at === raw?.at ? at : setup.at) : s.setup?.naturalSince;
  if (since) setup.naturalSince = since;
  s.setup = setup;
  for (const k of new Set([...before, ...after])) {
    const want = after.has(k);
    if (!!s.situation?.[k] !== want) setSituation(s, k, want, at ? { at } : undefined);
  }
  return s;
}

const cycleLengths = starts => { const s = [...new Set(starts)].filter(isDate).sort(), out = []; for (let i = 0; i + 1 < s.length; i++) out.push({ start: s[i], len: diffDays(s[i], s[i + 1]) }); return out; };

/**
 * The status and what to show.
 * @param setup her answers (or null)
 * @param ctx { starts: [period start dates], today, situation: {...} } the existing situations count too, so a
 *   pregnancy started in pregnancy mode or a box ticked in the old list behaves the same.
 * @returns { status, label, show, lines, paused?, irregular? }
 */
export function statusOf(setup, { starts = [], today, situation = {}, since: sinceCtx = null } = {}) {
  const a = new Set(setup?.affects || []);
  const has = {
    pregnant: a.has('pregnant') || !!situation.pregnant,
    postpartum: a.has('breastfeeding') || a.has('recentBaby') || !!situation.postpartum,
    hormonal: HORMONAL.includes(setup?.contraception) || !!situation.hormonalContraception,
    perimenopause: a.has('perimenopause') || !!situation.perimenopause,
    pmos: a.has('pmos') || a.has('pcos'), thyroid: a.has('thyroid'),
    irregular: setup?.regularity === 'irregular' || setup?.regularity === 'none' || (today && looksIrregular(starts, today)),
    natural: true,
  };
  const status = ORDER.find(k => has[k]);
  const r = RULES[status], show = { ...r.show }, lines = [...r.lines];
  let paused = false;
  if (status === 'postpartum') {
    // Paused until her periods are back and 2 cycles are logged after the date she told us.
    // 23 Dec 2026 (cycle insight): `since` in ctx is the birth she entered in pregnancy or postpartum mode. Before this,
    // a birth entered there (no "Your cycle" answer, so no setup.at) let periods from BEFORE the pregnancy count, and
    // the card said "Your periods are back" on the day of the birth. Only periods after the later date count now.
    const said = (setup?.at || '').slice(0, 10), birth = isDate(sinceCtx) ? sinceCtx : '';
    const since = said > birth ? said : birth, after = starts.filter(d => isDate(d) && (!since || (birth && since === birth ? d > since : d >= since))).sort();
    if (after.length >= r.resumeAfterCycles + 1) { Object.assign(show, { periodPrediction: 'low' }); lines[0] = 'Your periods are back and 2 cycles are logged, so period estimates are shown again (low confidence for now).'; }
    else paused = true;
  }
  if (status === 'pregnant') paused = true;
  // She said she has no periods, and none is logged in the last 90 days (the doctor checks' own NO_PERIOD_DAYS):
  // say that plainly instead of "your cycles vary" (23 Dec 2026). Nothing else changes; an estimate still needs logs.
  if (status === 'irregular' && setup?.regularity === 'none' && today && !starts.some(d => isDate(d) && d <= today && diffDays(d, today) < 90)) lines[0] = 'You said you have no periods right now. Nothing is estimated until one is logged.';
  if (status === 'thyroid' && today && looksIrregular(starts, today)) lines.push(r.irregularLine);
  // Breastfeeding and a recent birth share the postpartum status for the cycle features (periods paused), but they are
  // different answers everywhere else: a recent birth is not breastfeeding (13 Dec 2026 review, recovery.md R2). Food,
  // products and supplements read these through js/lifestage.js lifeStage().
  const breastfeeding = a.has('breastfeeding'), recentBirth = a.has('recentBaby') || (!!situation.postpartum && !breastfeeding);
  return { status, label: r.label, show, lines, paused, breastfeeding, recentBirth, pregnant: has.pregnant };
}

/** statusOf for a whole cycle state: her starts, her situations, and the birth date from pregnancy or postpartum
 *  mode (so periods from before a pregnancy never count as "back"). Use this from screens. */
export function statusFor(s, today) {
  const births = [s?.postpartum?.birthDate, ...(s?.pregnancies || []).map(p => p.endDate)].filter(d => isDate(d) && (!today || d <= today)).sort();
  return statusOf(s?.setup, { starts: (s?.periods || []).map(p => p.start).filter(Boolean), today, situation: s?.situation || {}, since: births.at(-1) || null });
}

/** Very irregular cycles from her log (no cause implied): a spread of 20+ days or a cycle over 45 days, in the last
 *  6 months, with at least 3 months of tracking. */
export function looksIrregular(starts = [], today) {
  const s = [...new Set(starts)].filter(d => isDate(d) && d <= today).sort();
  if (s.length < 2 || diffDays(s[0], today) < IRREGULAR.trackedDays) return false;
  const recent = cycleLengths(s).filter(c => diffDays(c.start, today) <= 180);
  if (!recent.length) return false;
  const lens = recent.map(c => c.len);
  return lens.some(n => n > IRREGULAR.longCycleDays) || (lens.length >= 2 && Math.max(...lens) - Math.min(...lens) >= IRREGULAR.spreadDays);
}

/** Search: a typed name ("PCOS", "pmos", "polycystic ovary syndrome") → the condition id, or null. Both names work. */
export function conditionFor(text = '') {
  const t = String(text).trim().toLowerCase();
  if (!t) return null;
  if (ALIASES[t]) return ALIASES[t];
  const hit = Object.entries(AFFECTS).find(([k, l]) => k !== 'none' && (k === t || l.toLowerCase().includes(t)));
  return hit ? hit[0] : (/\b(pcos|pmos)\b/.test(t) ? 'pmos' : null);
}

/* ---------- What was logged per cycle (PMOS and anyone else); never a confirmation ---------- */
/** A sustained temperature rise in [from, to): 3 days in a row at least 0.2 °C above the mean of the 6 readings
 *  before. Basal temperature first; wrist temperature (Apple Watch, nightly) when there is no basal reading. */
export function tempRiseIn(temps = [], from, to, { rise = 0.2, days = 3 } = {}) {
  const pick = kind => temps.filter(t => t.kind === kind && t.date >= from && t.date < to).sort((x, y) => x.date.localeCompare(y.date));
  for (const kind of ['bbt', 'wrist']) {
    const ts = pick(kind);
    for (let i = 6; i + days <= ts.length; i++) {
      const base = ts.slice(i - 6, i).reduce((sum, t) => sum + t.value, 0) / 6, run = ts.slice(i, i + days);
      if (run.every((t, j) => t.value >= base + rise && (j === 0 || diffDays(run[j - 1].date, t.date) === 1))) return { date: run[0].date, kind };
    }
  }
  return null;
}
/**
 * Per cycle: what was logged. 25 Dec 2026 (Twin brief 07): this used to answer "ovulation confirmed" from one positive
 * PdG strip or a temperature pattern. A home strip or thermometer cannot confirm ovulation, so `confirmed` is always
 * false now and the text says what was logged (ASRM 2026; NICE NG257). `by` still names the observation.
 * @returns [{ start, end, confirmed: false, by: 'pdg'|'temperature'|null, lhOnly: boolean, text }]
 */
export function ovulationByCycle({ starts = [], strips = [], temps = [], today }) {
  const s = [...new Set(starts)].filter(isDate).sort(), out = [];
  for (let i = 0; i < s.length; i++) {
    const start = s[i], end = s[i + 1] || addDays(today, 1);
    const inC = d => d >= start && d < end;
    const pdg = strips.find(x => x.kind === 'pdg' && x.result === 'positive' && inC(x.date));
    const t = pdg ? null : tempRiseIn(temps, start, end);
    const lh = strips.some(x => x.kind === 'lh' && x.result === 'positive' && inC(x.date));
    const by = pdg ? 'pdg' : t ? 'temperature' : null;
    out.push({ start, end: s[i + 1] || null, confirmed: false, by, lhOnly: lh && !by,
      text: by ? `Logged: ${by === 'pdg' ? 'a positive progesterone strip' : 'a temperature rise that lasted three days'}. The app does not confirm ovulation.`
        : `Nothing that the app can read${lh ? ': a positive LH test alone does not show that ovulation happened' : ''}.` });
  }
  return out.slice(-6);
}

/* ---------- Irregular periods: the one card ---------- */
/** Energy availability from her food log and training days (last 28 days). null when there isn't enough data. */
export function energyAvailability({ food = [], trainingDays = [], weightKg, bodyFat, now = Date.now() } = {}) {
  if (!(weightKg > 30)) return null;
  // Body fat as the profile stores it (a percentage, e.g. 22) or as a fraction (0.22): the same number the daily brain
  // reads (sim100 B14). Days are local days, as everywhere else in the app (food at 01:00 in Dubai is that day's).
  const bf = bodyFat > 1 ? bodyFat / 100 : bodyFat;
  const from = now - 28 * DAY, byDay = {}, localDay = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  for (const e of food) if (e?.at >= from && e.at <= now && e.kcal > 0) { const k = localDay(e.at); byDay[k] = (byDay[k] || 0) + e.kcal; }
  const days = Object.keys(byDay); if (days.length < IRREGULAR.minFoodDays) return null;
  const intake = days.reduce((a, k) => a + byDay[k], 0) / days.length;
  const tDays = new Set(trainingDays.filter(t => t >= from && t <= now).map(localDay)).size;
  const exercise = (tDays / 28) * IRREGULAR.sessionKcalPerKg * weightKg;
  const ffm = weightKg * (bf > 0.03 && bf < 0.6 ? 1 - bf : IRREGULAR.fatFreeShare);
  const ea = (intake - exercise) / ffm;
  return { intake: Math.round(intake), exercise: Math.round(exercise), ea: Math.round(ea), low: ea < IRREGULAR.lowEaKcalPerKgFfm, foodDays: days.length };
}
export function trainingLoad({ trainingDays = [], now = Date.now() } = {}) {
  const from = now - 28 * DAY, n = new Set(trainingDays.filter(t => t >= from && t <= now).map(t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; })).size;
  return { perWeek: +(n / 4).toFixed(1), high: n / 4 >= IRREGULAR.highLoadDaysPerWeek };
}
/**
 * The irregular-periods card, or null. Only when she declared nothing that explains it (natural, copper coil, or
 * "irregular"/"no periods"), with 3 months of irregular or missing periods AND a high training load or low energy
 * availability. Never names a cause.
 */
export function irregularCard({ status, starts = [], today, setupAt, regularity, load, energy, gapConfirmed = false }) {
  if (!['natural', 'irregular'].includes(status)) return null;
  const s = [...new Set(starts)].filter(d => isDate(d) && d <= today).sort();
  const last = s.at(-1), sinceSetup = setupAt ? diffDays(setupAt.slice(0, 10), today) : 0;
  const noPeriod = last ? diffDays(last, today) >= IRREGULAR.noPeriodDays : (regularity === 'none' || regularity === 'irregular') && sinceSetup >= IRREGULAR.noPeriodDays;
  const irregular = noPeriod || looksIrregular(s, today);
  if (!irregular) return null;
  if (!(load?.high || energy?.low)) return null;
  // 25 Dec 2026 (Twin brief 08): a gap in the log alone is not a missed period. Until she has answered Cycle's own
  // question, the card says only what the log shows. coachFlag is always false: nothing about this leaves Cycle.
  const gapOnly = noPeriod && !!last && !looksIrregular(s, today) && !gapConfirmed;
  return { text: gapOnly ? GAP_UNCONFIRMED_CARD : IRREGULAR_CARD, gapOnly, why: [load?.high ? `about ${load.perWeek} training days a week` : null, energy?.low ? 'the food logged looks low for your training' : null].filter(Boolean), coachFlag: false };
}

/* ---------- Wording guard ---------- */
/** True when a sentence names a cause ("you have PMOS", "caused by", RED-S…) or a condition as hers, or sounds like a diagnosis. */
export const diagnosisClaim = t => /\byou (have|may have|might have|probably have|could have|likely have)\b/i.test(t)
  || /\b(caused by|because of your|sign of|signs of|symptom of|due to your|this means you)\b/i.test(t)
  || /\b(RED-?S|relative energy deficiency|hypothalamic amenorrh|female athlete triad|hypothyroid|hyperthyroid)\b/i.test(t)
  || /\bdiagnos(e|is|ed)\b/i.test(t.replace(/\(diagnosed\)|not a diagnosis/gi, ''));

/** A status without its ovulation wording, for "Hide sex and pregnancy topics" (model.js topicsHidden). What the status
 *  means for estimates is untouched, and the line that sends her to a doctor stays, in words that stand alone. */
export const withoutTopics = st => (!st ? st : { ...st, show: { ...st.show, fertileWindow: false, lhWindow: false, ovulationConfirm: false },
  lines: st.lines.filter(l => !/ovulation/i.test(l)).map(l => l.replace(/^If you want certainty, ask your doctor about .*$/, 'For a closer look at your cycle, ask your doctor.')) });
