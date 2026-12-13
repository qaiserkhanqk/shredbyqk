// "Try this for me" (js/experiment.js): reminder timing v. confirmed sessions, equal opportunities, cancelled days left
// out, silence unknown, "Inconclusive" when too little. Run: TZ=Asia/Dubai node tests/experiment.test.mjs
import * as X from '../js/experiment.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const D = 864e5, start = new Date('2026-11-30T09:00:00').getTime(); // a Monday
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const at = n => start + n * D; // n<0 baseline, n>=0 trial
const planDays = [1, 3, 5];
const planned = (from, to) => { const out = []; for (let n = from; n <= to; n++) if (planDays.includes(new Date(at(n)).getDay())) out.push(n); return out; };
const base = planned(-14, -1), trial = planned(0, 13);
ok('6 planned days in each 2-week window (equal opportunities)', base.length === 6 && trial.length === 6, { base, trial });

const S = { plan: { days: planDays, time: '18:00' }, sessions: [], oppLog: [] };
ok('no experiment without training days', X.start({ plan: { days: [] } }, 60, start) === null);
ok('the trial must differ from the current setting', X.start({ ...S }, 30, start) === null);
X.start(S, 60, start);
ok('reminder lead: 60 during the trial, 30 before and after', X.leadNow(S, at(3)) === 60 && X.leadNow(S, at(-2)) === 30 && X.leadNow(S, at(20)) === 30);
// Baseline: 3 of 6 done, 1 said skipped, 2 silent. Trial: 5 of 6 done, 1 cancelled.
for (const n of base.slice(0, 3)) S.sessions.push({ at: at(n) + 3600e3, ex: 'squat' });
S.oppLog.push({ day: dk(at(base[3])), status: 'missed' });
for (const n of trial.slice(0, 5)) S.sessions.push({ at: at(n) + 3600e3, ex: 'squat' });
S.oppLog.push({ day: dk(at(trial[5])), status: 'rescheduled' });
ok('mid-trial: still running, no verdict yet', X.result(S, at(4)).verdict === 'running');
const r = X.result(S, at(15));
ok('baseline: 3 confirmed, 1 skipped, 2 unknown (silence is not a miss)', r.baseline.confirmed === 3 && r.baseline.skipped === 1 && r.baseline.unknown === 2, r.baseline);
ok('trial: the moved day is left out, not counted against it', r.trial.excluded === 1 && r.trial.opportunities === 5 && r.trial.confirmed === 5, r.trial);
ok('rates use answered days only: 75% before, 100% trial → better', r.rateBefore === 75 && r.rateTrial === 100 && r.verdict === 'better', r);
ok('the result says it cannot show the reminder was the reason', /cannot show the reminder was the reason/.test(r.text) && !/caused|proved|works/i.test(r.text.replace('cannot show', '')), r.text);
// Too little: silence everywhere.
const S2 = { plan: { days: planDays }, sessions: [], oppLog: [] }; X.start(S2, 90, start);
const r2 = X.result(S2, at(15));
ok('all silent: "Inconclusive", with the unknown days shown', r2.verdict === 'inconclusive' && r2.trial.unknown === 6 && /Inconclusive/.test(r2.text), r2);
// Small difference.
const S3 = { plan: { days: planDays }, sessions: [], oppLog: [] }; X.start(S3, 60, start);
for (const n of base.slice(0, 4)) S3.sessions.push({ at: at(n) + 3600e3 }); for (const n of base.slice(4)) S3.oppLog.push({ day: dk(at(n)), status: 'missed' });
for (const n of trial.slice(0, 4)) S3.sessions.push({ at: at(n) + 3600e3 }); for (const n of trial.slice(4)) S3.oppLog.push({ day: dk(at(n)), status: 'missed' });
ok('same rate both sides: "No clear difference"', X.result(S3, at(15)).verdict === 'no-difference');
// Stop, keep, decline, reset.
const S4 = { plan: { days: planDays }, prefs: {} }; X.start(S4, 60, start); X.stop(S4, at(5));
ok('stop: reminder goes back to before at once', S4.experiment.status === 'stopped' && X.leadNow(S4, at(6)) === 30);
const S5 = { plan: { days: planDays }, prefs: {} }; X.start(S5, 60, start); X.keep(S5, at(15));
ok('keep: only on their tap, the trial lead becomes their setting', S5.prefs.remindLead === 60 && X.leadNow(S5, at(30)) === 60);
const S6 = { plan: { days: planDays }, prefs: {} }; X.start(S6, 60, start); X.decline(S6, at(15));
ok('decline: nothing changes', S6.experiment.status === 'declined' && X.leadNow(S6, at(30)) === 30 && S6.prefs.remindLead === undefined);
X.reset(S6); ok('reset: forgotten', S6.experiment === undefined);
ok('only everyday timing is offered (no treatment, dose or food factor)', X.LEADS.every(Number.isFinite) && !('dose' in X) && !('supplement' in X));
console.log(fail ? `experiment: ${fail} of ${pass + fail} FAILED` : `experiment: all ${pass} pass`);
process.exit(fail ? 1 : 0);
