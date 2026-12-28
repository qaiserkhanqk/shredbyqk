// The private month (26 Dec 2026, Longevity brief section 06). Pure. It replaces a list of overlapping weeks. Shown only on
// the member's own Longevity screen; nothing here is read by a report, a coach copy or a share (tests/lg-privacy.test.mjs).
// It leads with one real improvement when there is one, one thing to watch, one next action the member can change, and the
// next useful date. Only like is compared with like; everything else is stated with its date and not called a change.
import * as L from './lg-core.js';
import { lgModel } from './lg-model.js';
import { isEstimate } from './readyone.js';
import * as P from './lg-physical.js';
import { fitHistory } from './lg-history.js';

export const MIN_DAYS = 12, MIN_WEEKS = 3; // QK's own product rule for a monthly comparison, not a clinical one
export const REC_LINE = 5;                 // the same ±5 points QK chose for "compared with your usual week" [Q]
const DAY = 864e5;
const KEYS = ['sleepQ', 'fatigue', 'stress', 'soreness'], ok = v => Number.isInteger(v) && v >= 1 && v <= 7;
export const monthOf = (now, tz) => L.localDate(now, tz).slice(0, 7);
export const prevMonth = ym => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const monday = d => { const t = Date.parse(`${d}T12:00:00Z`), w = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - w * DAY).toISOString().slice(0, 10); };

/** Full check-ins in one calendar month: one per wake date (the latest), the mean of the DAILY scores. */
export function recoveryMonth(list = [], ym, tz) {
  const by = new Map();
  for (const r of list) {
    if (!r || r.deleted || r.demo || r.derived || isEstimate(r) || !KEYS.every(k => ok(r[k]))) continue;
    const w = r.wake || L.localDate(r.at, tz); if (!w || w.slice(0, 7) !== ym) continue;
    const p = by.get(w); if (!p || (r.at || 0) >= (p.at || 0)) by.set(w, r);
  }
  const days = [...by], weeks = new Set(days.map(([d]) => monday(d))).size, total = days.reduce((t, [, r]) => t + KEYS.reduce((x, k) => x + r[k], 0), 0), n = days.length;
  const enough = n >= MIN_DAYS && weeks >= MIN_WEEKS;
  return { ym, days: n, weeks, enough, mean: enough ? (100 * (28 * n - total)) / (24 * n) : null };
}
/** The state as it was at the end of a day, for reading an earlier month with today's rules. A copy: nothing is written. */
function asOf(S, endAt, day) {
  const c = JSON.parse(JSON.stringify({ profile: S.profile || {}, prefs: S.prefs || {}, lifestage: S.lifestage, cycle: S.cycle, readiness: [], fitage: (S.fitage || []).filter(t => t && t.at < endAt), longevity: { bloods: (S.longevity?.bloods || []).filter(b => b && b.at < endAt) }, lg: { ...(S.lg || {}) } }));
  for (const k of ['fitLog', 'metabLog', 'bpLog']) if (Array.isArray(c.lg[k])) c.lg[k] = c.lg[k].filter(r => r && (r.day ? r.day <= day : r.date ? r.date <= day : (r.at ?? 0) < endAt));
  delete c.lg.fit; delete c.lg.metab; delete c.lg.bpGate; return c;
}
/** Metabolic checks: only when both months know exactly the same checks. Fewer checks measured is never an improvement. */
export function compareMet(a, b) {
  const ca = a?.detail?.criteria, cb = b?.detail?.criteria; if (!ca || !cb || a.sampleDate === b.sampleDate) return null;
  const known = c => L.MET_CRITERIA.filter(k => c[k].status !== 'unknown'); const ka = known(ca), kb = known(cb);
  if (!ka.length || ka.join() !== kb.join()) return { same: false };
  const k = c => ka.filter(x => c[x].status === 'flagged').length; return { same: true, checks: ka.length, before: k(ca), after: k(cb) };
}
/** Two Fitness Age checks count as alike when the version, the question and the activity answer are the same. */
export function compareFit(S, tz) {
  const xs = fitHistory(S, { tz }).filter(r => !r.deleted && r.result?.status === 'ready' && r.result.detail.band), b = xs.at(-1), a = xs.at(-2);
  if (!b) return null; if (!a) return { now: b, prev: null };
  return { now: b, prev: a, answerChanged: a.result.detail.pa !== b.result.detail.pa };
}

export function monthReview(S, { now = Date.now(), tz, m = lgModel(S, { now, tz }), lead = null } = {}) {
  const today = L.localDate(now, tz), cur = monthOf(now, tz), list = S.readiness || [];
  let b = recoveryMonth(list, cur, tz), a = recoveryMonth(list, prevMonth(cur), tz);
  if (!b.enough) { const b2 = a, a2 = recoveryMonth(list, prevMonth(prevMonth(cur)), tz); if (b2.enough && a2.enough) { b = b2; a = a2; } }
  const wins = [], watch = [], facts = [], missing = [];
  const urgent = !!m.next?.suppressReassurance;
  // Physical check, same set-up only.
  const pc = P.physOn() ? P.compare(S) : null;
  if (pc?.prev && L.localDate(pc.rec.at, tz) >= `${prevMonth(cur)}-01`) {
    const t = pc.rec.test, up = pc.d > 0;
    if (pc.word === 'better' && t === 'chair') wins.push({ id: 'phys', text: `You stood up ${pc.rec.value} times in 30 seconds, up from ${pc.prev.value} with the same set-up.`, from: [pc.prev.day, pc.rec.day], source: 'Your guided check' });
    else if (pc.word === 'lower') watch.push({ id: 'phys', text: `You stood up ${pc.rec.value} times in 30 seconds. It was ${pc.prev.value} with the same set-up. One day can be lower for many reasons.`, from: [pc.prev.day, pc.rec.day], source: 'Your guided check' });
    else facts.push({ id: 'phys', text: `${P.TESTS[t].title}: ${P.show(pc.rec)}. ${pc.word === 'same' ? 'About the same as' : up ? 'Higher than' : pc.d < 0 ? 'Lower than' : 'The same as'} ${P.show(pc.prev)} before, with the same set-up.`, from: [pc.prev.day, pc.rec.day], source: 'Your guided check' });
  } else if (pc) facts.push({ id: 'phys', text: `${P.TESTS[pc.rec.test].title}: ${P.show(pc.rec)}.${pc.changed ? ' The set-up was different last time, so the two are not compared.' : ''}`, from: [pc.rec.day], source: 'Your guided check' });
  const day = P.lastDaily(S), said = { easier: 'You said it felt easier in daily life.', same: 'You said it felt about the same in daily life.', harder: 'You said it felt harder in daily life.' }[day?.ans];
  if (said) facts.push({ id: 'daily', text: said, from: [day.day], source: 'Your own answer, separate from the check' });
  // Recovery: means of daily scores, whole months only.
  if (a.enough && b.enough) { const d = b.mean - a.mean, t = `Your full check-ins averaged ${Math.round(b.mean)} of 100, ${d >= 0 ? 'against' : 'down from'} ${Math.round(a.mean)} the month before.`, x = { id: 'rec', text: t, months: [a.ym, b.ym], source: `${a.days} and ${b.days} full morning check-ins` };
    if (d >= REC_LINE) wins.push({ ...x, text: t.replace('against', 'up from') }); else if (d <= -REC_LINE) watch.push(x); else facts.push({ ...x, text: `${t} That is about the same.` });
  } else missing.push({ id: 'rec', text: `Full check-ins: ${b.days} this month, ${a.days} the month before. Two months with ${MIN_DAYS} or more, over ${MIN_WEEKS} weeks, can be compared.` });
  // Metabolic checks.
  const start = Date.parse(`${cur}-01T00:00:00Z`), before = lgModel(asOf(S, start, `${prevMonth(cur)}-31`), { now: start - DAY / 2, tz });
  const mc = m.met.status === 'hidden' ? null : compareMet(before.met, m.met);
  if (mc?.same && mc.after !== mc.before) (mc.after < mc.before ? wins : watch).push({ id: 'met', text: `${mc.after} of the same ${mc.checks} metabolic checks are flagged. It was ${mc.before} before.`, source: 'Your blood results, waist and blood pressure' });
  else if (m.met.detail?.review) watch.push({ id: 'met', text: `${m.met.detail.k} of the five metabolic checks are flagged. A clinician can go through them with you.`, source: 'Your blood results, waist and blood pressure' });
  else if (mc && !mc.same) facts.push({ id: 'met', text: 'Your metabolic checks cover different things in the two months, so they are not compared.' });
  // Fitness Age: an estimate, so stated and dated, never called an improvement.
  const f = m.fit.status === 'hidden' || m.fit.status === 'ineligible' ? null : compareFit(S, tz), g = r => r.result.detail.band.bands.join(' / ');
  if (f?.prev) facts.push({ id: 'fit', text: f.answerChanged ? `Fitness Age: ${g(f.now)} group now, ${g(f.prev)} before. Your activity answer changed, so this is not a like-for-like change.` : `Fitness Age estimate: ${g(f.now)} group now, ${g(f.prev)} before, with the same activity answer.`, from: [f.prev.day, f.now.day], source: 'Your Fitness Age checks' });
  else if (f?.now) facts.push({ id: 'fit', text: `Fitness Age estimate: ${g(f.now)} group.`, from: [f.now.day], source: 'Your Fitness Age check' });
  else if (m.fit.status === 'previous') facts.push({ id: 'fit', text: 'A previous Fitness Age estimate is saved. It used an older activity question, so it is not compared.', from: [m.fit.sampleDate] });
  else if (m.fit.status !== 'hidden' && m.fit.status !== 'ineligible') missing.push({ id: 'fit', text: 'Fitness Age: no check saved yet.' });
  const h = m.bioHistory || []; if (h.length && !urgent) facts.push({ id: 'bio', text: h.length > 1 ? `Biological Age estimate: ${h.at(-1).rounded}, and ${h.at(-2).rounded} before. A gap of a few years either way is not a change in your body.` : `Biological Age estimate: ${h.at(-1).rounded}.`, from: h.slice(-2).map(x => x.date), source: 'Confirmed blood samples' });
  const bp = (S.lg?.bpLog || []).filter(r => r && !r.deleted && r.date?.slice(0, 7) === cur).length; if (bp) facts.push({ id: 'bp', text: `${bp} blood pressure reading${bp === 1 ? '' : 's'} saved this month. Each keeps its own date and none are averaged.` });
  // One next action the member can change, and the next useful date.
  const plan = S.lg?.monthPlan?.ym === cur ? S.lg.monthPlan.text : null, st = P.status(S, { now, tz });
  const due = [f?.now?.at ? f.now.at + 30 * DAY : null, st?.nextAt || null].filter(t => t && t > now).sort((x, y) => x - y)[0];
  const [y, mo] = cur.split('-').map(Number), first = `${mo === 12 ? y + 1 : y}-${String(mo === 12 ? 1 : mo + 1).padStart(2, '0')}-01`;
  return { ym: cur, today, win: urgent ? null : wins[0] || null, watch: urgent ? { id: 'urgent', text: m.next.why } : watch[0] || null, next: plan || (lead?.cta && lead.kind !== 'none' ? lead.cta : 'Keep doing your morning check-ins'), own: !!plan,
    nextDate: due ? L.localDate(due, tz) : first, facts: [...(urgent ? [] : wins.slice(1)), ...watch.slice(urgent ? 0 : 1), ...facts], missing, recovery: { a, b } };
}
export const savePlan = (S, text, { now = Date.now(), tz } = {}) => { const t = String(text || '').trim().slice(0, 120), lg = (S.lg ||= {}); if (t) lg.monthPlan = { ym: monthOf(now, tz), text: t, at: now }; else delete lg.monthPlan; };
