// Hormone tracking (QK 2026-12-10): home test strips, temperature and her own patterns. Pure; tests/hormones.test.mjs.
//  • Strips: LH (ovulation test) and PdG (progesterone test) results, typed in or read from Apple Health, recorded as
//    she read them. A pregnancy test result from Health is used ONLY to pause cycle-phase information.
//  • Marks on her cycle history: the positive LH day, a logged positive PdG strip, and warmer mornings (observations only; a
//    sustained basal-temperature rise, 3 to 12 days after a positive LH strip).
//  • A likely ovulation window, from a positive LH strip (and, when there is one, the rise after it). An ESTIMATE,
//    never contraception: the wording below never offers "safe days" or help to plan or prevent a pregnancy.
//  • "Your patterns": her own sleep, resting heart rate, HRV, wrist temperature, logged symptoms and training in the
//    days before her period against the rest of her cycle. Observations only: NO hormone level is ever estimated from
//    these signals (guarded by levelClaim() and tested).
// Everything stays on the phone (and in the normal sync); nothing is sent anywhere else.

const DAY = 864e5;
export const addDays = (k, n) => new Date(Date.parse(k + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const diffDays = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY);
const keyOf = (t, tzMin = -new Date(t).getTimezoneOffset()) => new Date(t + tzMin * 60e3).toISOString().slice(0, 10);

export const STRIP_KINDS = Object.freeze({ lh: 'Ovulation test (LH)', pdg: 'Progesterone test (PdG)' });
export const STRIP_RESULTS = Object.freeze({ positive: 'Positive', negative: 'Negative', unclear: 'Unclear' });
// 23 Dec 2026 (research R3: a dated ovulation line is user-specific fertility information; calendar and strip estimates
// are often wrong, Johnson 2018, PMID 29749274). The line below stands beside the window every time. No alert, no
// colour-coding and no notification is attached to it. Whether to keep the window at all is QK's decision with a
// regulatory adviser (docs/audit/2026-12-22/fixes-mind-cycle.md).
// Worded so the file's own guard (contraceptionClaim) still passes: it says what the line is NOT for, both ways.
export const NOT_CONTRACEPTION = 'An estimate from your own tests, not contraception. Not for timing a pregnancy either.';
export const FERTILITY_LINE = 'Questions about fertility or pregnancy: talk to your doctor.';
// The numbers below (labelled 25 Dec 2026, five-star roadmap): none has a source that was opened and recorded in this
// repository, so all are [J] OUR JUDGEMENT until a clinician reviews them (docs/clinical-review).
//   afterLh [0, 2]  the estimate runs from the day of the positive LH strip to two days after it. [J]
//   bbtRise 0.2, bbtDays 3, and "the 6 readings before" (below): a temperature rise of at least 0.2 °C held for three
//                   days over the six before. This follows the common charting convention often called "three over
//                   six"; no paper for it was opened here, so it stays [J].
//   riseFrom 3, riseTo 12  the days after the strip in which a rise is looked for. [J]
// They shape an optional estimate the member has to switch on, worded as not contraception and not for timing a
// pregnancy. They set no alert, no plan change and no reading of a blood result.
export const WINDOW = Object.freeze({ afterLh: [0, 2], riseFrom: 3, riseTo: 12, bbtRise: 0.2, bbtDays: 3 });

/* ---------- Apple Health → strips ---------- */
// HealthKit raw values (HKCategoryValueOvulationTestResult: 1 negative, 2 LH surge, 3 indeterminate, 4 oestrogen surge;
// HKCategoryValueProgesteroneTestResult and HKCategoryValuePregnancyTestResult: 1 negative, 2 positive, 3 indeterminate).
const OVU = { 1: 'negative', 2: 'positive', 3: 'unclear', 4: 'unclear' };
const POSNEG = { 1: 'negative', 2: 'positive', 3: 'unclear' };
/** One row from the Health plugin's read() → { date, kind, result, source } or null (temperatures → { date, kind:'bbt'|'wrist', value }). */
export function fromHealthRow(r) {
  if (!r || r.start == null) return null;
  const date = keyOf(r.start, r.tzOffsetMin);
  if (r.type === 'ovulation_test') return OVU[r.valueRaw] ? { date, kind: 'lh', result: OVU[r.valueRaw], source: 'health' } : null;
  if (r.type === 'progesterone_test') return POSNEG[r.valueRaw] ? { date, kind: 'pdg', result: POSNEG[r.valueRaw], source: 'health' } : null;
  if (r.type === 'pregnancy_test') return POSNEG[r.valueRaw] ? { date, kind: 'pregnancy', result: POSNEG[r.valueRaw], source: 'health' } : null;
  if (r.type === 'basal_temp' && r.value > 34 && r.value < 39) return { date, kind: 'bbt', value: +(+r.value).toFixed(2), source: 'health' };
  if (r.type === 'skin_temp' && r.value > 30 && r.value < 40) return { date: keyOf(r.start - 12 * 3600e3, r.tzOffsetMin), kind: 'wrist', value: +(+r.value).toFixed(2), source: 'health' };
  return null;
}
export const HEALTH_TYPES = Object.freeze(['ovulation_test', 'progesterone_test', 'pregnancy_test', 'basal_temp', 'skin_temp']);

export function blank() { return { strips: [], temps: [], pregnancy: null }; }
/** Merge rows into the store: one result per day and kind (a typed entry wins over Health for the same day). */
export function merge(store, rows) {
  const h = { ...blank(), ...(store || {}) };
  const strips = new Map(h.strips.map(x => [`${x.date}|${x.kind}`, x])), temps = new Map(h.temps.map(x => [`${x.date}|${x.kind}`, x]));
  for (const r of rows || []) {
    if (!r) continue;
    if (r.kind === 'pregnancy') { if (r.result === 'positive' && (!h.pregnancy || r.date > h.pregnancy.date)) h.pregnancy = { date: r.date }; continue; }
    const m = r.kind === 'bbt' || r.kind === 'wrist' ? temps : strips, k = `${r.date}|${r.kind}`;
    if (m.get(k)?.source === 'typed' && r.source !== 'typed') continue;
    m.set(k, r);
  }
  h.strips = [...strips.values()].sort((a, b) => a.date.localeCompare(b.date));
  h.temps = [...temps.values()].sort((a, b) => a.date.localeCompare(b.date));
  return h;
}
/** For the backup file (26 Dec 2026): what she typed only. Readings from Apple Health stay in Apple Health and are read again
 *  after a restore. A positive pregnancy test is only ever read from Apple Health here, so it is left out too. */
export const withoutHealth = (store = {}) => ({ ...store, strips: (store.strips || []).filter(x => x.source !== 'health'), temps: (store.temps || []).filter(x => x.source !== 'health'), pregnancy: null });
/** Typed by her: { date, kind: 'lh'|'pdg', result }. */
export function addStrip(store, { date, kind, result }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !STRIP_KINDS[kind] || !STRIP_RESULTS[result]) return { ok: false, store };
  return { ok: true, store: merge(store, [{ date, kind, result, source: 'typed' }]) };
}
export function removeStrip(store, date, kind) { return { ...store, strips: (store?.strips || []).filter(x => !(x.date === date && x.kind === kind)) }; }
/** A positive pregnancy test in the last 280 days pauses phase information (she can still log). */
export const phasePaused = (store, today) => !!store?.pregnancy && diffDays(store.pregnancy.date, today) <= 280;

/* ---------- Marks and the likely window ---------- */
/** cycleLh: LH results she logged on the cycle page ({ date: 'positive'|... }); merged with the strips. */
export function allStrips(store, cycleLh = {}) {
  const typed = Object.entries(cycleLh || {}).filter(([, v]) => v).map(([date, v]) => ({ date, kind: 'lh', result: v === 'invalid' ? 'unclear' : v, source: 'cycle' }));
  return merge({ strips: typed }, store?.strips || []).strips;
}
function riseAfter(temps, lhDate) {
  // A sustained basal-temperature rise: WINDOW.bbtDays days in a row at least WINDOW.bbtRise above the mean of the 6
  // days before the LH day. Wrist temperature is not used for this (its baseline differs by device).
  const bbt = temps.filter(t => t.kind === 'bbt' && !t.off), // readings she marked "maybe off" are left out
    before = bbt.filter(t => t.date < lhDate && diffDays(t.date, lhDate) <= 6);
  if (before.length < 3) return null;
  const base = before.reduce((s, t) => s + t.value, 0) / before.length;
  const after = bbt.filter(t => t.date > lhDate && diffDays(lhDate, t.date) <= WINDOW.riseTo);
  for (let i = 0; i + WINDOW.bbtDays <= after.length; i++) {
    const run = after.slice(i, i + WINDOW.bbtDays);
    if (run.every((t, j) => t.value >= base + WINDOW.bbtRise && (j === 0 || diffDays(run[j - 1].date, t.date) === 1))) return run[0].date;
  }
  return null;
}
/**
 * Marks for her cycle history: only what she logged or what her readings showed, never a conclusion.
 *   { date: { lh?: 'positive', pdg?: 'positive', tempHigher?: true } }
 * 25 Dec 2026 (Twin brief 07): the old `pdgRise` mark called a positive strip or three warmer mornings a "confirmed
 * progesterone rise". A home strip or a thermometer cannot confirm a hormone rise or ovulation (ASRM 2026 fertility
 * evaluation guidance; NICE NG257), so the app now shows the observation and nothing more [J: wording].
 */
export function marks(store, cycleLh = {}) {
  const out = {}, strips = allStrips(store, cycleLh), temps = store?.temps || [];
  const pos = strips.filter(x => x.kind === 'lh' && x.result === 'positive').map(x => x.date);
  for (const d of pos) (out[d] ||= {}).lh = 'positive';
  for (const x of strips) if (x.kind === 'pdg' && x.result === 'positive') (out[x.date] ||= {}).pdg = 'positive';
  for (const d of pos) { const t = riseAfter(temps, d); if (t) (out[t] ||= {}).tempHigher = true; }
  return out;
}
/** Plain words for one day's marks: what was logged or observed. */
export const MARK_WORDS = Object.freeze({ lh: 'positive ovulation test', pdg: 'positive progesterone (PdG) strip logged', tempHigher: 'morning temperature higher than the days before' });
export const markWords = m => ['lh', 'pdg', 'tempHigher'].filter(k => m?.[k]).map(k => MARK_WORDS[k]);
/** The member's own choice to see an estimate from her LH tests. Logging a result is never that choice. */
export const WINDOW_CONSENT_V = 1;
export const WINDOW_ASK = 'Show an estimate from my positive ovulation tests';
export const WINDOW_ASK_SUB = 'An estimate only. The app cannot confirm ovulation. Not contraception, and not for timing a pregnancy.';
export const windowAllowed = store => store?.windowConsent?.v === WINDOW_CONSENT_V && !!store.windowConsent.at;
export function setWindowConsent(store, on, at = new Date().toISOString()) {
  const h = { ...blank(), ...(store || {}) };
  if (on) h.windowConsent = { v: WINDOW_CONSENT_V, at }; else delete h.windowConsent;
  return h;
}
/**
 * The likely ovulation window around her most recent positive LH strip (in the last 40 days), or null.
 * [J] 40 days: our judgement for how long one positive strip stays worth showing; no source.
 * Only for a member who chose to see this estimate (windowAllowed): a logged result on its own produces no window
 * (25 Dec 2026, Twin brief 07). It is an estimate from the LH strip alone; nothing after it "confirms" it.
 * @returns { from, to, lh, text }
 */
export function likelyWindow(store, today, cycleLh = {}) {
  if (!windowAllowed(store) || phasePaused(store, today)) return null;
  const lh = allStrips(store, cycleLh).filter(x => x.kind === 'lh' && x.result === 'positive' && x.date <= today && diffDays(x.date, today) <= 40).map(x => x.date).sort().pop();
  if (!lh) return null;
  const from = addDays(lh, WINDOW.afterLh[0]), to = addDays(lh, WINDOW.afterLh[1]);
  const fmt = k => new Date(k + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return { from, to, lh, text: `Likely ovulation window: ${fmt(from)} to ${fmt(to)}, from a positive LH strip. ${NOT_CONTRACEPTION}` };
}

/* ---------- Her own patterns ---------- */
export const PATTERN = Object.freeze({ PRE: 5, MIN_CYCLES: 3, MIN_DAYS: 2 });
// Each signal: how to read it per day, how big a difference counts, how to say it. Never a hormone level.
export const SIGNALS = Object.freeze({
  sleep: { label: 'sleep', unit: 'min', min: 20, up: 'longer', down: 'shorter', say: 'your sleep is' },
  rhr: { label: 'resting heart rate', unit: 'bpm', min: 2, up: 'higher', down: 'lower', say: 'your resting heart rate is' },
  hrv: { label: 'HRV', unit: 'ms', min: 4, up: 'higher', down: 'lower', say: 'your HRV is' },
  wrist: { label: 'wrist temperature', unit: '°C', min: 0.15, up: 'higher', down: 'lower', say: 'your wrist temperature is' },
  training: { label: 'training', unit: '', min: 0.25, up: 'feels easier', down: 'feels harder', say: 'training' },
});
export const SYMPTOMS = Object.freeze({ pain: 'cramps or pain', mood: 'a low, anxious or irritable mood', cravings: 'cravings', breakouts: 'breakouts' });
/** Cycles from her period starts: [{ start, next }] complete ones only, the most recent 6. */
export function cyclesFrom(starts = []) {
  const s = [...new Set(starts)].sort(), out = [];
  for (let i = 0; i + 1 < s.length; i++) { const n = diffDays(s[i], s[i + 1]); if (n >= 18 && n <= 45) out.push({ start: s[i], next: s[i + 1] }); }
  return out.slice(-6);
}
/**
 * series: { sleep|rhr|hrv|wrist|training: { 'YYYY-MM-DD': number } }, symptoms: { pain|mood|cravings|breakouts: { date: true } }
 * @returns [{ key, kind: 'signal'|'symptom', text, cycles }]
 */
export function patterns(starts, series = {}, symptoms = {}) {
  const cs = cyclesFrom(starts), out = []; if (cs.length < PATTERN.MIN_CYCLES) return out;
  const pre = c => d => d >= addDays(c.next, -PATTERN.PRE) && d < c.next, rest = c => d => d >= c.start && d < addDays(c.next, -PATTERN.PRE);
  const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
  for (const [k, def] of Object.entries(SIGNALS)) {
    const ser = series[k] || {}, diffs = [];
    for (const c of cs) {
      const a = Object.entries(ser).filter(([d]) => pre(c)(d)).map(([, v]) => v), b = Object.entries(ser).filter(([d]) => rest(c)(d)).map(([, v]) => v);
      if (a.length >= PATTERN.MIN_DAYS && b.length >= PATTERN.MIN_DAYS) diffs.push(mean(a) - mean(b));
    }
    if (diffs.length < PATTERN.MIN_CYCLES) continue;
    const up = diffs.filter(d => d >= def.min).length, down = diffs.filter(d => d <= -def.min).length;
    const dir = up >= Math.ceil(diffs.length * 0.75) ? 'up' : down >= Math.ceil(diffs.length * 0.75) ? 'down' : null; if (!dir) continue;
    const avg = Math.abs(mean(diffs)), amount = def.unit ? ` (about ${def.unit === '°C' ? avg.toFixed(2) : Math.round(avg)} ${def.unit})` : '';
    out.push({ key: k, kind: 'signal', cycles: diffs.length, dir,
      text: k === 'training' ? `In the ${PATTERN.PRE} days before your period, training ${def[dir]} than in the rest of your cycle (${diffs.length} cycles).`
        : `In the ${PATTERN.PRE} days before your period, ${def.say} ${def[dir]} than in the rest of your cycle${amount}, in ${diffs.length} cycles.` });
  }
  for (const [k, label] of Object.entries(SYMPTOMS)) {
    const days = symptoms[k] || {}; let seen = 0, logged = 0;
    for (const c of cs) { const inPre = Object.keys(days).filter(pre(c)).length, inRest = Object.keys(days).filter(rest(c)).length; if (inPre || inRest) logged++; if (inPre > inRest / 3) seen++; }
    if (logged >= PATTERN.MIN_CYCLES && seen >= Math.ceil(logged * 0.75)) out.push({ key: k, kind: 'symptom', cycles: logged, text: `You logged ${label} most often in the ${PATTERN.PRE} days before your period (${seen} of ${logged} cycles).` });
  }
  // Two together, as she'd say it: "your HRV dips and cravings rise in the 5 days before your period".
  const hrv = out.find(p => p.key === 'hrv' && p.dir === 'down'), cr = out.find(p => p.key === 'cravings');
  if (hrv && cr) out.unshift({ key: 'hrv+cravings', kind: 'signal', cycles: Math.min(hrv.cycles, cr.cycles), text: `Your HRV dips and cravings rise in the ${PATTERN.PRE} days before your period.` });
  return out.filter(p => !levelClaim(p.text));
}

/* ---------- Wording guards (tests run every string through these) ---------- */
/** True when a sentence claims or estimates a hormone LEVEL. Patterns must never do this. */
export const levelClaim = t => /\b(o?estrogen|oestradiol|estradiol|progesterone|testosterone|lh|fsh|cortisol|hormones?)\b[^.]{0,30}\b(level|levels|is|are|was|were|likely|probably)\b[^.]{0,20}\b(high|low|higher|lower|rising|falling|dropping|peak|peaking|up|down)\b/i.test(t)
  || /\b(high|low|rising|falling|dropping)\s+(o?estrogen|progesterone|testosterone|lh|fsh|cortisol|hormones?)\b/i.test(t);
/** True when a sentence reads like contraception or fertility advice. */
export const contraceptionClaim = t => /safe days?|safe to have|unsafe days?|prevent(s|ing)? (a )?pregnan|avoid(s|ing)? (a )?pregnan|plan(s|ning)? (a |your )?pregnan|birth control|fertile days?|best (day|time) to (conceive|get pregnant)|chance of (getting )?pregnan|can'?t get pregnant|natural (family planning|contraception)/i.test(t);
