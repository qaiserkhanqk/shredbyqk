// "Your patterns": repeatable links in the person's OWN logs, found by plain counting (no model), men and women.
//   - after short nights (under 6 h) → next-day mood, irritability, energy, soreness, cravings, breakouts, session effort
//   - the days before and at the start of a period → the same outcomes plus cramps (natural cycles only)
//   - breakouts after higher-sugar or higher-dairy days (food log, js/beauty/patterns.js lifestyleDays)
// Shown only once there are 6 weeks of logs (or 2 full cycles), and only when a link passes BOTH a minimum count and a
// consistency threshold. Wording: "usually / often for you", never "will"; never a hormone, never a diagnosis.
// Also here: the forward-looking "heads up" card, and the low-mood support wording. Pure; tests/daybrain.test.mjs.
import { measured } from './readyone.js';
import { dayKey } from './load.js';
import { addDays, nightSleepMin } from './health.js';

const DAY = 864e5;
export const P = Object.freeze({
  minDays: 28, minSpanDays: 42, minCycles: 2,  // gate: 6 weeks of logs (28+ days logged), or 2 complete cycles
  minHits: 3, minRate: 0.6, minLift: 0.25,     // a factor → outcome link: 3+ times, 60%+ of the time, 25 points above other days
  cycleRate: 0.75,                             // a cycle window: in 75%+ of the cycles with logs in that window
  cycleMinN: 3, cycleLift: 0.3, cycleP: 0.02,  // …over 3+ cycles, 30+ points above the chance that a random window of the
                                               // same days has it (her own rate on other days), and unlikely by chance [J]
  rpeMinEach: 4, rpeMinDiff: 0.8,              // effort: 4+ sessions each side, 0.8+ points apart
  shortSleepH: 6, preDays: 4, periodDays: 2,
  silentDays: 30,                              // nothing logged for 30+ days: no pattern is shown on old evidence
});
const OUT = Object.freeze({ lowMood: 'low mood', irritable: 'irritability', lowEnergy: 'low energy', sore: 'sore muscles', cramps: 'cramps', cravings: 'cravings', breakouts: 'breakouts' });
const BANNED = /\bwill\b|hormon|oestrogen|estrogen|progesterone|testosterone|depress|anxiety|diagnos|disorder|caus(e|ed|es)\b/i;
/** Every pattern or forecast line must pass this. */
export const wordingOk = t => !BANNED.test(String(t));
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** One row per day with what was logged: { key: { lowMood, irritable, lowEnergy, sore, cramps, cravings, breakouts, rpe, sleepH } }.
 *  13 Dec 2026 review (year.md learning experiment): the person's choices reach this reader too. A source switched off
 *  under "What the brain uses" (S.dayBrainPrefs.off) is not read, and nothing logged before "forget what you've learned"
 *  (S.pmodel.forgotOn, js/personal-model.js forget) is read again. */
export function dayTable(S, now = Date.now(), days = 180) {
  const off = S?.dayBrainPrefs?.off || {}, forgot = S?.pmodel?.forgotOn;
  const T = {}, from0 = dayKey(now - days * DAY), from = forgot && forgot > from0 ? forgot : from0, row = k => (T[k] ||= {});
  if (!off.checkin) for (const e of S.moodLog || []) {
    if (e.day < from) continue; const r = row(e.day), x = e.x || {};
    if (e.mood) r.lowMood = e.mood <= 2;
    if (e.energy) r.lowEnergy = e.energy === 1;
    for (const [k, f] of [['irritable', 'irritability'], ['cramps', 'cramps'], ['cravings', 'cravings']]) if (Number.isFinite(x[f])) r[k] = x[f] >= 2;
    if (x.breakouts != null) r.breakouts = !!x.breakouts;
  }
  if (!off.checkin) for (const c of measured(S.readiness)) { // one-tap estimates are not learned from (review 02C)
    const k = dayKey(c.at); if (k < from) continue; const r = row(k);
    if (Number.isFinite(c.soreness)) r.sore = c.soreness >= 5;
    if (Number.isFinite(c.fatigue) && r.lowEnergy == null) r.lowEnergy = c.fatigue >= 5;
    if (+c.sleepH > 0) r.sleepH = +c.sleepH;
  }
  if (!off.health) for (const [k, n] of Object.entries(S.health?.data?.nights || {})) { const d = addDays(k, 1); if (d >= from && T[d]?.sleepH == null) row(d).sleepH = nightSleepMin(n) / 60; }
  if (!off.skin) for (const [k, f] of Object.entries(S.skin?.feel || {})) if (k >= from && f?.tags) row(k).breakouts = f.tags.includes('spots');
  if (!off.training) for (const l of S.loads || []) { const k = dayKey(l.at); if (k >= from && l.rpe > 0) row(k).rpe = +l.rpe; }
  return T;
}
const logged = r => Object.keys(OUT).some(k => r[k] != null);

function gate(T, cycles) {
  const ks = Object.keys(T).filter(k => logged(T[k])).sort();
  const span = ks.length ? Math.round((Date.parse(ks[ks.length - 1]) - Date.parse(ks[0])) / DAY) + 1 : 0;
  return { days: ks.length >= P.minDays && span >= P.minSpanDays, cycles: cycles >= P.minCycles };
}

/** P(X ≥ k) for X ~ Binomial(n, p): how likely this many hits would be by chance alone. */
export function binomTail(k, n, p) {
  if (p <= 0) return k > 0 ? 0 : 1; if (p >= 1) return 1;
  let tail = 0, c = 1; // c = C(n, i)
  for (let i = 0; i <= n; i++) { if (i >= k) tail += c * p ** i * (1 - p) ** (n - i); c = c * (n - i) / (i + 1); }
  return tail;
}
/** Factor days → next-or-same-day outcome. inFactor(key) true/false/null (null = unknown). */
function link(T, inFactor, outcome) {
  let fy = 0, fn = 0, oy = 0, on = 0;
  for (const [k, r] of Object.entries(T)) {
    if (r[outcome] == null) continue; const f = inFactor(k); if (f == null) continue;
    if (f) { fn++; if (r[outcome]) fy++; } else { on++; if (r[outcome]) oy++; }
  }
  const rate = fn ? fy / fn : 0, other = on ? oy / on : 0;
  return { hits: fy, of: fn, rate, other, ok: fy >= P.minHits && rate >= P.minRate && on >= P.minHits && rate - other >= P.minLift };
}

/**
 * The person's patterns. cycle: getCycleSignals() result ({ status, starts: ['YYYY-MM-DD'], nextStart }) or null.
 * extra: { food: { key: { glycaemic, dairy } } } from lifestyleDays, optional.
 * @returns { ready: { days, cycles }, items: [{ id, kind, outcomes, hits, of, text }] }
 */
export function findPatterns(S, { now = Date.now(), cycle = null, food = null } = {}) {
  const off = S?.dayBrainPrefs?.off || {};
  if (off.cycle) cycle = null; if (off.food) food = null; // switched off by the person: not read here either
  const T = dayTable(S, now), natural = cycle?.status === 'natural', starts = natural ? [...(cycle.starts || [])].sort() : [];
  const complete = starts.length >= 2 ? starts.length - 1 : 0, ready = gate(T, complete), items = [];
  // Silence (13 Dec 2026 review): with nothing logged for P.silentDays, no pattern is shown on old evidence.
  const lastLogged = Object.keys(T).filter(k => logged(T[k])).sort().pop();
  ready.recent = !!lastLogged && lastLogged >= addDays(dayKey(now), -P.silentDays);
  if (!ready.recent) { ready.days = false; ready.cycles = false; }
  // "Short nights → low energy" is the same link the personal model shows; hidden or rejected there, it is not shown
  // here either (it used to come back through this reader; year.md learning experiment, "User hides link").
  const pm = S?.pmodel?.feedback?.['sleep-energy'], today = dayKey(now);
  const energyHidden = pm?.verdict === 'hide' || (pm?.verdict === 'reject' && (!pm.until || today < pm.until));
  if (ready.days) {
    const short = k => (T[k]?.sleepH == null ? null : T[k].sleepH < P.shortSleepH), outs = [];
    for (const o of Object.keys(OUT)) { if (o === 'cramps' || (o === 'lowEnergy' && energyHidden)) continue; const l = link(T, short, o); if (l.ok) outs.push({ o, ...l }); }
    if (outs.length) { const hits = Math.min(...outs.map(x => x.hits)), of = Math.max(...outs.map(x => x.of)); items.push({ id: 'sleep', kind: 'sleep', outcomes: outs.map(x => x.o), hits, of, text: `After nights under 6 hours you often log ${list(outs.map(x => OUT[x.o]))} (seen after ${hits} of ${of} short nights).` }); }
    // Session effort after short nights.
    const a = [], b = []; for (const r of Object.values(T)) if (r.rpe && r.sleepH != null) (r.sleepH < P.shortSleepH ? a : b).push(r.rpe);
    if (a.length >= P.rpeMinEach && b.length >= P.rpeMinEach) { const m = xs => xs.reduce((x, y) => x + y, 0) / xs.length, d = m(a) - m(b); if (d >= P.rpeMinDiff) items.push({ id: 'sleep-rpe', kind: 'sleep', outcomes: ['rpe'], hits: a.length, of: a.length, diff: Math.round(d * 10) / 10, text: `After nights under 6 hours your session effort usually runs about ${Math.round(d)} point${Math.round(d) === 1 ? '' : 's'} higher (${a.length} sessions).` }); }
    // Breakouts after higher-sugar or higher-dairy days (the day before), against the person's own median.
    if (food) for (const f of ['glycaemic', 'dairy']) {
      const vals = Object.values(food).map(v => v[f]).filter(v => v != null).sort((x, y) => x - y); if (vals.length < P.minDays / 2) continue;
      const med = vals[vals.length >> 1], hi = k => { const v = food[addDays(k, -1)]?.[f]; return v == null ? null : v > med; };
      const l = link(T, hi, 'breakouts'); if (l.ok) items.push({ id: `skin-${f}`, kind: 'skin', outcomes: ['breakouts'], hits: l.hits, of: l.of, text: `Breakouts often show the day after your ${f === 'dairy' ? 'higher-dairy' : 'higher-sugar'} days (${l.hits} of ${l.of} times).` });
    }
  }
  if (ready.cycles) {
    const win = (s, lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => addDays(s, lo + i));
    for (const [id, lo, hi, words] of [['pre', -P.preDays, -1, `In the ${P.preDays} days before your period`], ['start', 0, P.periodDays - 1, `In the first ${P.periodDays} days of your period`]]) {
      const outs = [];
      for (const o of Object.keys(OUT)) {
        let n = 0, hit = 0; const inWin = new Set(), sizes = [];
        for (const s of starts.slice(1)) { const ks = win(s, lo, hi).filter(k => T[k]?.[o] != null); ks.forEach(k => inWin.add(k)); if (ks.length >= Math.min(2, hi - lo + 1)) { n++; sizes.push(ks.length); if (ks.some(k => T[k][o])) hit++; } }
        const rest = Object.entries(T).filter(([k, r]) => r[o] != null && !inWin.has(k)), other = rest.length ? rest.filter(([, r]) => r[o]).length / rest.length : 0;
        // A window counts as a hit when the outcome is logged on ANY of its days, so compare with the chance that the
        // same number of ordinary days has it at least once (sim100 B12: a per-day rate made random outcomes look linked).
        const chance = sizes.length ? sizes.reduce((a, m) => a + (1 - (1 - other) ** m), 0) / sizes.length : 1;
        if (hit >= P.minHits && n >= P.cycleMinN && hit / n >= P.cycleRate && hit / n - chance >= P.cycleLift && binomTail(hit, n, chance) < P.cycleP) outs.push({ o, hit, n });
      }
      if (outs.length) { const hit = Math.min(...outs.map(x => x.hit)), n = Math.max(...outs.map(x => x.n)); items.push({ id: `cycle-${id}`, kind: 'cycle', window: [lo, hi], outcomes: outs.map(x => x.o), hits: hit, of: n, text: `${words} you usually log ${list(outs.map(x => OUT[x.o]))} (seen in ${hit} of your last ${n} cycles).` }); }
    }
  }
  return { ready, items: items.filter(i => wordingOk(i.text)) };
}

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/**
 * The forward-looking card, at most one: a cycle window starting within the next 3 days (natural cycles only), or a
 * short night last night when a sleep pattern exists. Returns { text, plan?: { day, rule } } or null.
 */
export function forecast(S, pats, { now = Date.now(), cycle = null } = {}) {
  const today = dayKey(now), next3 = [0, 1, 2].map(i => addDays(today, i));
  const pre = pats.items.find(i => i.id === 'cycle-pre');
  if (pre && cycle?.status === 'natural' && cycle.nextStart) {
    const win = Array.from({ length: P.preDays }, (_, i) => addDays(cycle.nextStart, -P.preDays + i)), hit = next3.filter(k => win.includes(k));
    if (hit.length) {
      const train = new Set(S.plan?.days || []), wd = k => new Date(`${k}T12:00:00`).getDay(), pick = hit.find(k => train.has(wd(k))) || hit[0];
      const text = `Heads up: the next 3 days usually feel harder for you. We've lightened ${pick === today ? 'today' : WD[wd(pick)]}.`;
      return wordingOk(text) ? { kind: 'cycle', text, plan: { day: pick, rule: 'cycle.pattern-planned', why: pre.text } } : null;
    }
  }
  const sl = pats.items.find(i => i.id === 'sleep' || i.id === 'sleep-rpe'), T = dayTable(S, now, 2);
  if (sl && T[today]?.sleepH != null && T[today].sleepH < P.shortSleepH) {
    const text = sl.id === 'sleep-rpe' ? `Heads up: last night was short. After nights like that your sessions usually feel about ${Math.round(sl.diff)} point${Math.round(sl.diff) === 1 ? '' : 's'} harder, so take today a little easier.` : `Heads up: last night was short. After nights like that you often log ${list(sl.outcomes.map(o => OUT[o] || o))}. Go easy on yourself today.`;
    return wordingOk(text) ? { kind: 'sleep', text } : null;
  }
  return null;
}

/** Low mood for 2+ weeks: the app's existing support wording (js/moodui.js care card), never a clinical label. */
export const SUPPORT_TEXT = 'Your mood has been low on most days for two weeks. You don\'t have to carry this on your own. Talking to someone you trust today, a friend, family or a doctor, is a good next step.';
