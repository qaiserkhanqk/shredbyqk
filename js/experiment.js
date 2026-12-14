// "Try this for me": one personal experiment at a time (review 12 Dec 2026, item 22). The person picks a factor, the
// app runs it for a set time and compares it with the weeks before, on equal opportunities. Pure; tests in
// tests/experiment.test.mjs, drawn by js/learn-ui.js, reminder lead used by js/app.js.
//
// Rules, in the brief's words: compare equal opportunities, exclude cancelled sessions, keep silence unknown, say
// "Inconclusive" with too little evidence, let the person stop, reset or decline the result, and never experiment
// with treatment. So the only factor offered is everyday timing (when the training reminder arrives), and the only
// outcome is a confirmed session on a planned day.
//   • A planned day counts as an opportunity when a reminder could go out that day.
//   • Confirmed: a logged session that day, or the person's own "Yes, I trained".
//   • Excluded: days the person cancelled or moved ("Doing it another day"); days in a habits/travel pause.
//   • Unknown: no log and no answer. Counted and shown, never treated as a miss.
// The verdict needs at least MIN_EACH confirmed-or-skipped answers on each side; otherwise "Inconclusive". Only a
// difference that passes Fisher's exact test is "better"/"worse"; a small one is "No clear difference". This compares two periods for one
// person: it cannot show that the change caused anything, and the wording says so.
// 13 Dec 2026 review (skin-genetics.md, personal experiments):
//   • No verdict while the trial is running: the window closes (end date passed, or Stop) before anything is judged.
//   • The planned training days are frozen when the trial starts, so editing the schedule later never wipes either rate.
//   • The baseline is the setting in force when the trial starts (a kept trial becomes the new normal), and it never
//     reaches back into an earlier trial's days.
const DAY = 864e5;
export const LEADS = Object.freeze([15, 30, 60, 90]); // minutes before the planned session
export const DEFAULT_LEAD = 30;
// 14 Dec 2026 5/5 work (learning): 4 answered days against 4 could not support any result (adaptive audit 1.14). Now
// each period is 21 days, each side needs 8+ answered days, and the two are compared with Fisher's exact test
// (two-sided, p < 0.05). Anything weaker is "Inconclusive" or "No clear difference", never "better" or "worse", and the
// result says the smallest difference this many days could have shown (minDetect).
export const TRIAL_DAYS = 21;
export const MIN_EACH = 8;
export const MIN_GAP = 15;
export const ALPHA = 0.05;
const LF = [0];
const lfact = n => { for (let i = LF.length; i <= n; i++) LF[i] = LF[i - 1] + Math.log(i); return LF[n]; };
const lchoose = (n, k) => lfact(n) - lfact(k) - lfact(n - k);
/** Fisher's exact test, two-sided: x1 of n1 against x2 of n2. Sums every table as or less likely than the one seen. */
export function fisher2(x1, n1, x2, n2) {
  const K = x1 + x2, N = n1 + n2, pr = x => Math.exp(lchoose(K, x) + lchoose(N - K, n1 - x) - lchoose(N, n1));
  if (!n1 || !n2) return 1;
  const p0 = pr(x1); let s = 0;
  for (let x = Math.max(0, K - n2); x <= Math.min(K, n1); x++) { const q = pr(x); if (q <= p0 * (1 + 1e-9)) s += q; }
  return Math.min(1, s);
}
/**
 * The smallest difference (percentage points) that could reach p < ALPHA with these numbers of answered days, given
 * the rate before. null when no difference at all could (too few days).
 */
export function minDetect(nBefore, xBefore, nTrial) {
  if (!nBefore || !nTrial) return null;
  const rb = xBefore / nBefore; let best = null;
  for (let x = 0; x <= nTrial; x++) if (fisher2(xBefore, nBefore, x, nTrial) < ALPHA) { const g = Math.abs(x / nTrial - rb) * 100; if (best == null || g < best) best = g; }
  return best == null ? null : Math.round(best);
}
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const noon = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); return d.getTime(); };

/** Start a reminder-timing trial. Returns the experiment, or null when it cannot be fair (no training days set). */
export function start(S, trialLead, now = Date.now()) {
  if (!LEADS.includes(trialLead) || !(S?.plan?.days || []).length) return null;
  const prev = S.experiment;
  // The setting in force now: a running trial's own baseline, else their saved setting (a kept trial wrote it there).
  const base = prev?.status === 'running' ? prev.baseLead : S.prefs?.remindLead ?? DEFAULT_LEAD;
  if (trialLead === base) return null;
  const from = noon(now);
  // The baseline window is the TRIAL_DAYS days before, but never days of an earlier trial (another reminder time was in force).
  let baseFrom = dk(from - TRIAL_DAYS * DAY);
  if (prev?.trialFrom && prev.status !== 'running') { const after = dk(Date.parse((prev.trialTo || prev.trialFrom) + 'T12:00:00') + DAY); if (after > baseFrom) baseFrom = after; }
  S.experiment = { kind: 'remindLead', baseLead: base, trialLead, baseFrom, trialFrom: dk(from), trialTo: dk(from + (TRIAL_DAYS - 1) * DAY), status: 'running', startedAt: now, planDays: [...S.plan.days] };
  return S.experiment;
}
/** Stop early: the reminder goes back to before; the result so far can still be read. */
export function stop(S, now = Date.now()) { if (S?.experiment?.status === 'running') Object.assign(S.experiment, { status: 'stopped', stoppedAt: now, trialTo: dk(now) }); return S?.experiment || null; }
/** Reset: forget the experiment entirely. */
export function reset(S) { if (S) delete S.experiment; }
/** The person declines the result: nothing is changed and the app does not ask again about this factor. */
export function decline(S, now = Date.now()) { if (S?.experiment) Object.assign(S.experiment, { status: 'declined', decidedAt: now }); }
/** Keep the trial setting as their new normal (only on their tap). */
export function keep(S, now = Date.now()) { if (!S?.experiment) return; (S.prefs ||= {}).remindLead = S.experiment.trialLead; Object.assign(S.experiment, { status: 'kept', decidedAt: now }); }

/** The reminder lead to use now: the trial lead while a trial runs, else their own setting, else 30 minutes. */
export function leadNow(S, now = Date.now()) {
  const e = S?.experiment, d = dk(now);
  if (e?.status === 'running' && d >= e.trialFrom && d <= e.trialTo) return e.trialLead;
  return S?.prefs?.remindLead ?? DEFAULT_LEAD;
}

function tally(S, from, to, now, planDays = null) {
  const days = planDays || S?.plan?.days || [], out = { opportunities: 0, confirmed: 0, skipped: 0, unknown: 0, excluded: 0, dates: [] };
  const done = new Set([...(S.sessions || []).filter(s => !s.demo), ...(S.classes || [])].map(s => dk(s.at)));
  const ans = new Map((S.oppLog || []).filter(e => e?.day).map(e => [e.day, e.status]));
  const pausedDay = k => (S.habits?.pauses || []).some(p => p?.from && k >= p.from && (!p.to || k <= p.to));
  // Local calendar days (not 24-hour steps), so a clock change never repeats or skips a date.
  for (let t = noon(Date.parse(from + 'T12:00:00')); dk(t) <= to && t <= now; t = noon(new Date(t).setDate(new Date(t).getDate() + 1))) {
    const k = dk(t); if (!days.includes(new Date(t).getDay())) continue;
    if (k === dk(now)) continue; // today is not over
    if (ans.get(k) === 'rescheduled' || ans.get(k) === 'cancelled' || pausedDay(k)) { out.excluded++; continue; }
    out.opportunities++; out.dates.push(k);
    if (done.has(k) || ans.get(k) === 'completed') out.confirmed++;
    else if (ans.get(k) === 'missed') out.skipped++;
    else out.unknown++;
  }
  return out;
}
/** Read the result: { verdict, baseline, trial, text }. Verdict: 'running' | 'inconclusive' | 'no-difference' | 'better' | 'worse'. */
export function result(S, now = Date.now()) {
  const e = S?.experiment; if (!e) return null;
  const baseTo = dk(Date.parse(e.trialFrom + 'T12:00:00') - DAY);
  const pd = Array.isArray(e.planDays) && e.planDays.length ? e.planDays : null; // frozen at the start (older trials: none)
  const baseline = tally(S, e.baseFrom, baseTo, now, pd), trial = tally(S, e.trialFrom, e.trialTo, now, pd);
  const known = x => x.confirmed + x.skipped, rate = x => known(x) ? Math.round(x.confirmed / known(x) * 100) : null;
  const rb = rate(baseline), rt = rate(trial), over = e.status !== 'running' || dk(now) > e.trialTo;
  // Nothing is judged until the window has closed; then too few answered days on either side is "Inconclusive".
  let verdict = 'running', p = null, detect = null;
  if (over) {
    if (known(baseline) < MIN_EACH || known(trial) < MIN_EACH) verdict = 'inconclusive';
    else {
      p = fisher2(baseline.confirmed, known(baseline), trial.confirmed, known(trial)); detect = minDetect(known(baseline), baseline.confirmed, known(trial));
      verdict = p < ALPHA ? (rt > rb ? 'better' : 'worse') : Math.abs(rt - rb) < MIN_GAP ? 'no-difference' : 'inconclusive';
    }
  }
  const line = (x, label) => `${label}: ${x.confirmed} of ${x.opportunities} planned sessions confirmed${x.unknown ? `, ${x.unknown} with no record (unknown)` : ''}${x.excluded ? `, ${x.excluded} cancelled or moved (left out)` : ''}.`;
  const few = known(baseline) < MIN_EACH || known(trial) < MIN_EACH;
  const head = { running: 'Still running.', inconclusive: few ? `Inconclusive: not enough answered days to compare (${MIN_EACH} needed on each side).` : 'Inconclusive: the difference is small enough to be chance with this many days.', 'no-difference': 'No clear difference between the two.',
    better: `More sessions were done with the reminder ${e.trialLead} minutes before.`, worse: `Fewer sessions were done with the reminder ${e.trialLead} minutes before.` }[verdict];
  const text = [head, line(baseline, `Before (reminder ${e.baseLead} min)`), line(trial, `Trial (reminder ${e.trialLead} min)`),
    over && !few ? (detect == null ? 'With this many days no difference could have shown up.' : `With this many days only a difference of about ${detect} points or more could show up.`) : '',
    verdict === 'better' || verdict === 'worse' || verdict === 'no-difference' ? 'Two periods for one person: other things changed too, so this cannot show the reminder was the reason.' : ''].filter(Boolean).join(' ');
  return { verdict, baseline, trial, rateBefore: rb, rateTrial: rt, p: p == null ? null : Math.round(p * 1e4) / 1e4, minDetect: detect, text };
}
