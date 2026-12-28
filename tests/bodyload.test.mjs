// Body stress (14 Dec 2026): the daily 0 to 100 score against the person's own normal (js/bodyload.js), its place in the
// daily brain (one tier-2 rule, no double counting, hold wins), and what a coach may see (one word).
// Evidence: docs/research/body-load-evidence-2026-12-14.md.
import * as BL from '../js/bodyload.js';
import * as BT from '../js/brain-today.js';
import * as BO from '../js/brain-outcomes.js';
import { RULE } from '../js/brain-rules.js';
import { addDays } from '../js/health.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const DAY = 864e5, NOW = Date.parse('2026-12-10T08:00:00'), TODAY = '2026-12-10', LAST = '2026-12-09';
const at = (k, h = 8) => Date.parse(`${k}T${String(h).padStart(2, '0')}:00:00`);
const decide = (S, o = {}) => BT.decideToday(S, { now: NOW, ...o });
const part = (d, k) => d.bodyLoad.parts.find(p => p.key === k);

// 40 steady nights (with a wobble so the SD is real). hrv / rhr / sleepH / temp override last night only.
function health({ days = 40, hrv = null, rhr = null, sleepH = null, temp = null, withTemp = false } = {}) {
  const nights = {}, nightly = { hrv_rmssd: {} }, daily = { resting_hr: {} };
  if (withTemp || temp != null) nightly.skin_temp = {};
  for (let i = 0; i < days; i++) {
    const k = addDays(LAST, -i), wob = (i % 3) - 1;
    nights[k] = { asleepMin: (i === 0 && sleepH != null ? sleepH : 7.5 + wob * 0.3) * 60, start: at(k, 23), end: at(addDays(k, 1), 7), source: 'w', sourceName: 'Apple Watch' };
    nightly.hrv_rmssd[k] = { value: i === 0 && hrv != null ? hrv : 60 + wob * 4, source: 'w', sourceName: 'Apple Watch' };
    daily.resting_hr[addDays(k, 1)] = { value: i === 0 && rhr != null ? rhr : 55 + wob, source: 'w' };
    if (nightly.skin_temp) nightly.skin_temp[k] = { value: i === 0 && temp != null ? 34 + temp : 34 + wob * 0.1, source: 'w' };
  }
  return { data: { nights, nightly, daily } };
}
const base = (extra = {}) => ({ profile: { sex: 'male', age: 32, goal: 'muscle' }, sessions: [], loads: [], readiness: [], moodLog: [], health: health(), ...extra });
const check = (k, v, extra = {}) => ({ at: at(k, 7), sleepQ: v, fatigue: v, stress: v, soreness: v, ...extra });
const checks = (n, today = null) => [...Array.from({ length: n }, (_, i) => check(addDays(TODAY, -(i + 1)), 2 + (i % 2))), ...(today ? [check(TODAY, today)] : [])];
const noWatch = (extra = {}) => ({ profile: { sex: 'female', age: 30, goal: 'muscle' }, sessions: [], loads: [], moodLog: [], readiness: [], ...extra });

/* ---------- 1. The score ---------- */
{
  const d = decide(base()), b = d.bodyLoad;
  ok('an ordinary night: a score, low', b.status === 'ok' && b.mode === 'watch' && b.level === 'low' && b.score >= 10 && b.score < 40, b);
  ok('exposed to the rules as ctx.bodyLoad and one signal', d.ctx.bodyLoad?.score === b.score && d.signals.bodyLoad?.value === b.score && d.signals.bodyLoad.level === 'low', d.ctx.bodyLoad);
  ok('each measured part says "vs your normal"', ['hrv', 'rhr'].every(k => part(d, k).measured && /your normal/.test(part(d, k).say)) && /your usual/.test(part(d, 'sleep').say), b.parts);
  ok('no temperature data: shown as "not measured", never 0', part(d, 'wristTemp').measured === false && part(d, 'wristTemp').say === 'not measured' && part(d, 'wristTemp').strain === undefined, part(d, 'wristTemp'));
  ok('the measured parts are re-weighted to 100%', b.parts.filter(p => p.measured).reduce((a, p) => a + p.share, 0) >= 99, b.parts);
  ok('HRV and resting heart rate carry most of it', BL.BL.weights.hrv + BL.BL.weights.rhr >= 0.7 && BL.BL.weights.hrv >= BL.BL.weights.rhr && BL.BL.weights.wristTemp <= 0.1);

  const hi = decide(base({ health: health({ hrv: 45, rhr: 62 }) })).bodyLoad;
  ok('low HRV and a raised resting heart rate: high or very high', ['high', 'very high'].includes(hi.level) && hi.score >= 60, hi);
  const slp = decide(base({ health: health({ sleepH: 4.5 }) })).bodyLoad, long = decide(base({ health: health({ sleepH: 9.5 }) })).bodyLoad;
  ok('short sleep raises it; a long sleep does not', slp.score > d.bodyLoad.score && long.score <= d.bodyLoad.score, { slp: slp.score, long: long.score, base: d.bodyLoad.score });
  ok('bands', BL.levelOf(0) === 'low' && BL.levelOf(39) === 'low' && BL.levelOf(40) === 'moderate' && BL.levelOf(60) === 'high' && BL.levelOf(80) === 'very high' && BL.levelOf(100) === 'very high');
  ok('strain: 1 SD better = 0, normal = 0.25, +3 SD = 1, clipped', BL.strainOf(-1) === 0 && BL.strainOf(0) === 0.25 && BL.strainOf(3) === 1 && BL.strainOf(9) === 1 && BL.strainOf(-9) === 0);

  // A missing part is left out, not counted as 0: without resting heart rate the same low HRV scores no lower.
  const h = health({ hrv: 45 }); const withR = decide(base({ health: h })).bodyLoad;
  const h2 = health({ hrv: 45 }); h2.data.daily.resting_hr = {};
  const noR = decide(base({ health: h2 })).bodyLoad;
  ok('missing resting heart rate: left out, shown as not measured, and the score is not pulled down', noR.status === 'ok' && noR.parts.find(p => p.key === 'rhr').measured === false && noR.score >= withR.score, { noR: noR.score, withR: withR.score });

  // Temperature only counts when clearly raised.
  const t0 = decide(base({ health: health({ withTemp: true }) })).bodyLoad, t2 = decide(base({ health: health({ temp: 0.2 }) })).bodyLoad, t8 = decide(base({ health: health({ temp: 0.8 }) })).bodyLoad;
  ok('wrist temperature 0.2°C up: no effect; 0.8°C up: raises it', t2.score === t0.score && t8.score > t0.score && t8.parts.find(p => p.key === 'wristTemp').measured, { t0: t0.score, t2: t2.score, t8: t8.score });
  ok('temperature alone can never make it high', t8.level === 'low' || t8.level === 'moderate', t8);

  // Not enough history: no number.
  const young = decide(base({ health: health({ days: 10, hrv: 30 }) })).bodyLoad;
  ok('under 14 nights: "Still learning your normal (10 of 14 nights)", no score', young.status === 'learning' && young.score === null && young.level === null && young.text === 'Still learning your normal (10 of 14 nights)', young);
  ok('learning: no signal, no rule', !decide(base({ health: health({ days: 10, hrv: 30 }) })).signals.bodyLoad);
  // Sleep and temperature alone are not enough (HRV or resting heart rate is needed).
  const only = health({ withTemp: true }); only.data.nightly.hrv_rmssd = {}; only.data.daily.resting_hr = {};
  ok('no HRV and no resting heart rate: no watch score', decide(base({ health: only })).bodyLoad.status !== 'ok');
  // Heart-rate medicine: those signals are off, so no watch score is made from them.
  const med = decide(base({ profile: { sex: 'male', age: 50, health: { betaBlockers: true } } })).bodyLoad;
  ok('heart-rate medicine: HRV and heart rate are not used', med.status !== 'ok' || med.mode === 'checkin', med);
  // Apple Health switched off as a source: nothing from the watch.
  ok('watch source switched off: no watch score', decide(base({ dayBrainPrefs: { off: { health: true } } })).bodyLoad.mode !== 'watch' || decide(base({ dayBrainPrefs: { off: { health: true } } })).bodyLoad.status !== 'ok');
  ok('nothing at all: status none, never a number', decide(noWatch()).bodyLoad.status === 'none' && decide(noWatch()).bodyLoad.score === null);
}

/* ---------- 2. Without a watch: from the check-in ---------- */
{
  const good = decide(noWatch({ readiness: checks(10, 2) })).bodyLoad, bad = decide(noWatch({ readiness: checks(10, 6) })).bodyLoad;
  ok('check-in version: a score from her answers against her own usual', good.status === 'ok' && good.mode === 'checkin' && good.level === 'low' && bad.mode === 'checkin' && ['high', 'very high'].includes(bad.level), { good, bad });
  ok('check-in version shows the four answers', ['soreness', 'fatigue', 'stress', 'sleepQ'].every(k => bad.detail.some(p => p.key === k && /of 7/.test(p.say))), bad.detail);
  const few = decide(noWatch({ readiness: checks(3, 6) })).bodyLoad;
  ok('3 earlier check-ins: "Still learning your normal (3 of 7 check-ins)"', few.status === 'learning' && few.text === 'Still learning your normal (3 of 7 check-ins)' && few.score === null, few);
  const tap = decide(noWatch({ readiness: [...checks(10), { at: at(TODAY, 7), feel: 'rough', source: 'one-tap', est: true, sleepQ: 6, fatigue: 6, stress: 6, soreness: 6 }] })).bodyLoad;
  ok('a one-tap answer is an estimate: no score from it', tap.status !== 'ok' && tap.score === null, tap);
  const mood = decide(noWatch({ readiness: checks(10, 2), moodLog: [{ day: TODAY, at: NOW, mood: 1 }] })).bodyLoad;
  ok('mood is never part of it', mood.score === good.score && !JSON.stringify(mood).includes('mood'), mood);
}

/* ---------- 3. The reason line ---------- */
{
  const high = { hrv: 45, rhr: 62 };
  const none = decide(base({ health: health(high) })).bodyLoad.reasons;
  ok('nothing known: "No clear physical cause. How are you feeling?" with the check-in link', none.length === 1 && none[0].ask === true && none[0].text === 'No clear physical cause. How are you feeling?', none);
  ok('a low day gives no reason line', decide(base()).bodyLoad.reasons.length === 0);
  const hard = decide(base({ health: health(high), loads: [{ at: at(LAST, 18), minutes: 70, rpe: 9 }] })).bodyLoad.reasons;
  ok('a hard session yesterday is named', hard[0].id === 'hard-session' && /hard session yesterday/i.test(hard[0].text), hard);
  const easy = decide(base({ health: health(high), loads: [{ at: at(LAST, 18), minutes: 30, rpe: 4 }] })).bodyLoad.reasons;
  ok('an easy session yesterday is not blamed', !easy.some(r => r.id === 'hard-session'), easy);
  const short = decide(base({ health: health({ ...high, sleepH: 4.8 }) })).bodyLoad.reasons;
  ok('short sleep is named with the hours', short.some(r => r.id === 'short-sleep' && /4h48/.test(r.text)), short);
  const ill = decide(base({ health: health({ rhr: 63, temp: 0.8 }) }));
  ok('the illness pattern uses the careful wording (a pattern, no label)', ill.fired.includes('safety.illness') && ill.bodyLoad.reasons[0].id === 'illness' && /can come with illness/.test(ill.bodyLoad.reasons[0].text), ill.bodyLoad.reasons);
  const fast = decide(base({ health: health(high), profile: { sex: 'male', ramadan: { until: NOW + 5 * DAY } } })).bodyLoad.reasons;
  ok('fasting is named when Ramadan mode is on', fast.some(r => r.id === 'ramadan'), fast);
  const hot = decide(base({ health: health(high) }), { tempC: 41 }).bodyLoad.reasons;
  ok('heat is named when flagged', hot.some(r => r.id === 'heat'), hot);
  // Cycle: only when she tracks a natural cycle, only in the second half, and marked private.
  const luteal = { status: 'natural', phase: 'luteal', evidence: 'high' };
  const her = decide(base({ health: health(high), profile: { sex: 'female', age: 30 } }), { cycle: luteal }).bodyLoad.reasons;
  ok('cycle note for someone who logs her cycle (private)', her.some(r => r.id === 'cycle' && r.private === true), her);
  ok('no cycle note without cycle tracking', !decide(base({ health: health(high), profile: { sex: 'female', age: 30 } })).bodyLoad.reasons.some(r => r.id === 'cycle'));
  ok('no cycle note on weak evidence, or when cycle is switched off', !decide(base({ health: health(high) }), { cycle: { ...luteal, evidence: 'weak' } }).bodyLoad.reasons.some(r => r.id === 'cycle')
    && !decide(base({ health: health(high), dayBrainPrefs: { off: { cycle: true } } }), { cycle: luteal }).bodyLoad.reasons.some(r => r.id === 'cycle'));
  // Words that must never appear anywhere in what the person reads.
  const all = [decide(base()), ill, decide(base({ health: health(high) }), { cycle: luteal }), decide(noWatch({ readiness: checks(10, 6) })), decide(base({ health: health({ days: 10 }) }))]
    .map(d => JSON.stringify([d.bodyLoad.text, d.bodyLoad.reasons, d.bodyLoad.parts.map(p => [p.label, p.say]), d.signals.bodyLoad?.say, d.signals.bodyLoad?.label])).join(' ')
    + BL.howText('watch') + BL.howText('checkin') + BL.NOT_MEDICAL + BL.NO_CAUSE + BL.ILL_PATTERN + RULE['recovery.body-stress-run'].card.text;
  ok('never: stress level, diagnose, accurate, validated, optimal, treat, cure', !/stress level|diagnos|accura|validat|optimal|\btreat|\bcure/i.test(all), all.match(/stress level|diagnos|accura|validat|optimal|\btreat|\bcure/i));
  ok('the fold says what it is and is not', /cannot tell which/.test(BL.howText('watch')) && /not a measure of mental stress/.test(BL.howText('watch')) && /check-in/.test(BL.howText('checkin')) && BL.NOT_MEDICAL === 'Not a medical test.');
}

/* ---------- 4. The brain: one rule, no double counting, hold wins ---------- */
{
  const RUN = 'recovery.body-stress-run', hist = (...lv) => ({ bodyLoad: { days: Object.fromEntries(lv.map((l, i) => [addDays(TODAY, -(i + 1)), l ? { s: 70, l, m: 'watch' } : null]).filter(([, v]) => v)) } });
  const S3 = () => base({ health: health({ hrv: 45, rhr: 62 }), dayBrain: hist('high', 'low', 'very high', 'low') });
  const d3 = decide(S3());
  ok('high on 3 of the last 5 days (today included): the rule fires', d3.bodyLoad.run.run === true && d3.bodyLoad.run.high === 3 && d3.fired.includes(RUN), d3.bodyLoad.run);
  ok('it asks for an earlier night', d3.changes.some(c => c.rule === RUN && c.setting === 'recovery' && c.value === 'sleep-early' && /high on 3 of the last 5 days/.test(c.why)), d3.changes);
  ok('it never changes intensity, volume or the session by itself (no double counting)', Object.keys(RULE[RUN].set).join() === 'recovery' && !d3.changes.some(c => c.rule === RUN && c.setting !== 'recovery'));
  ok('it offers an easier session, her choice', d3.allCards.some(c => c.id === RUN && c.offer?.includes('easier') && /plan stays as written/.test(c.text)), d3.allCards);
  ok('tier 2: no harder session on such a day', RULE[RUN].tier === 2 && !d3.changes.some(c => c.value === 'more' || c.value === 'harder'));
  const d2 = decide(base({ health: health({ hrv: 45, rhr: 62 }), dayBrain: hist('high', 'low', 'low', 'low') }));
  ok('high on 2 of 5: no rule', !d2.fired.includes(RUN) && d2.bodyLoad.run.run === false, d2.bodyLoad.run);
  const dl = decide(base({ dayBrain: hist('high', 'high', 'high', 'high') }));
  ok('today low: no rule, whatever the days before', !dl.fired.includes(RUN), dl.bodyLoad.run);
  const du = decide(base({ health: health({ hrv: 45, rhr: 62 }), dayBrain: hist('high', null, null, null) }));
  ok('days with no score are unknown: they never count as high', !du.fired.includes(RUN) && du.bodyLoad.run.known === 2, du.bodyLoad.run);
  // The summary does not stack on the rules it summarises: with or without the run, the same HRV / heart-rate / sleep
  // rules fire and the session settings they decide are the same.
  const plain = decide(base({ health: health({ hrv: 45, rhr: 62 }) }));
  const sess = d => d.changes.filter(c => ['intensity', 'volume', 'session'].includes(c.setting)).map(c => `${c.setting}=${c.value}:${c.rule}`).join();
  ok('session settings are identical with and without the run', sess(plain) === sess(d3) && plain.fired.filter(f => f !== RUN).join() === d3.fired.filter(f => f !== RUN).join(), { plain: sess(plain), run: sess(d3) });
  // Her "easier" tap: lighter for today only, never against a hold, never stacked on an equal change.
  const Se = S3(); BT.chooseOffer(Se, TODAY, RUN, 'easier'); const de = decide(Se);
  ok('easier tap: at most one intensity change, and it is lighter', de.changes.filter(c => c.setting === 'intensity').length === 1 && de.changes.find(c => c.setting === 'intensity').value === 'lighter', de.changes);
  // Where no other rule touches the session (one rough night, nothing past the other rules' own thresholds), the plan
  // stays as written until she taps "easier"; then it is lighter for today, marked as her choice.
  const So = () => base({ health: health({ hrv: 45, rhr: 58, sleepH: 6.2 }), dayBrain: hist('high', 'low', 'very high', 'low') });
  const dn = decide(So());
  ok('the run rule alone leaves the session as written', dn.fired.includes(RUN) && !dn.changes.some(c => ['intensity', 'volume', 'session'].includes(c.setting)), dn.changes);
  const Sx = So(); BT.chooseOffer(Sx, TODAY, RUN, 'easier'); const dx = decide(Sx);
  ok('her "easier" tap makes today lighter, as her choice', dx.changes.some(c => c.setting === 'intensity' && c.value === 'lighter' && c.offer === RUN) && !dx.allCards.some(c => c.id === RUN), dx.changes);
  ok('a steady person: a 1.5 bpm rise is not 2 SDs (minimum spread)', decide(base({ health: health({ rhr: 56.5 }) })).bodyLoad.parts.find(p => p.key === 'rhr').z <= 1);
  const Sk = S3(); BT.chooseOffer(Sk, TODAY, RUN, 'keep'); ok('keep: the offer card goes, the plan is untouched by it', !decide(Sk).allCards.some(c => c.id === RUN) && !decide(Sk).changes.some(c => c.offer === RUN));
  // A safety hold wins: feeling ill means rest, no offer card, and an "easier" tap adds nothing.
  const Sh = { ...S3(), moodLog: [{ day: TODAY, at: NOW, mood: 3, x: { ill: true } }] }; BT.chooseOffer(Sh, TODAY, RUN, 'easier'); const dh = decide(Sh);
  ok('hold still wins', dh.hold === true && dh.changes.some(c => c.rule === 'safety.ill-checkin' && c.value === 'rest') && !dh.changes.some(c => c.offer) && !decide({ ...S3(), moodLog: Sh.moodLog }).allCards.some(c => c.id === RUN), dh.changes);
  // A coach lock keeps the plan as written (the rule is tier 2, so it is rejected like any recovery rule).
  const Sl = { ...S3() }; Sl.dayBrain.coach = { at: '2026-12-09', locks: { [TODAY]: { lock: true } } };
  ok('coach lock intact', decide(Sl).rejected.some(r => r.rule === RUN && r.reason === 'coach-lock') && !decide(Sl).changes.some(c => c.rule === RUN));
  // Saved for tomorrow and for the outcome loop.
  const Sa = S3(), da = decide(Sa); BT.applyToday(Sa, da, NOW);
  ok('today is remembered on the phone', Sa.dayBrain.bodyLoad.days[TODAY]?.l === da.bodyLoad.level && Sa.dayBrain.bodyLoad.days[TODAY].s === da.bodyLoad.score, Sa.dayBrain.bodyLoad.days[TODAY]);
  ok('the rule\'s change is written down for the outcome loop', BO.outcomesOf(Sa).log.some(e => e.day === TODAY && e.rule === RUN && e.setting === 'recovery'), BO.outcomesOf(Sa).log);
  const Sn = base({ health: health({ days: 10 }), dayBrain: { bodyLoad: { days: { [TODAY]: { s: 70, l: 'high', m: 'watch' } } } } }); BT.applyToday(Sn, decide(Sn), NOW);
  ok('an unknown day is stored as nothing (never 0, never low)', Sn.dayBrain.bodyLoad.days[TODAY] === undefined, Sn.dayBrain.bodyLoad);
  ok('history is capped', (() => { const X = { dayBrain: { bodyLoad: { days: { '2026-01-01': { s: 1, l: 'low' } } } } }; BL.remember(X, { status: 'ok', score: 20, level: 'low', mode: 'watch' }, TODAY); return !X.dayBrain.bodyLoad.days['2026-01-01'] && !!X.dayBrain.bodyLoad.days[TODAY]; })());
}

/* ---------- 5. Privacy: the coach gets one word ---------- */
{
  const luteal = { status: 'natural', phase: 'luteal', evidence: 'high' };
  const S = base({ health: health({ hrv: 45, rhr: 62, temp: 0.4 }), profile: { sex: 'female', age: 30 }, moodLog: [{ day: TODAY, at: NOW, mood: 2 }] });
  const d = decide(S, { cycle: luteal }), sync = BT.forSync(S, d), txt = JSON.stringify(sync);
  ok('on her phone the cycle note is there', d.bodyLoad.reasons.some(r => r.id === 'cycle'));
  ok('coach copy: the level word only', ['low', 'moderate', 'high'].includes(sync.bodyStress), sync);
  ok('coach copy: no score, parts, reasons, cycle, mood or HRV numbers', !/cycle|luteal|second half|mood|wrist|temperature|"score"|"parts"|"reasons"|"detail"|"mode"|of 100|bodyLoad/i.test(txt) && Object.keys(sync).filter(k => /body/i.test(k)).join() === 'bodyStress' && typeof sync.bodyStress === 'string', txt);
  ok('"very high" reaches the coach as "high"', BL.coachLevel({ status: 'ok', level: 'very high' }) === 'high' && BL.coachLevel({ status: 'learning' }) === null && BL.coachLevel(null) === null);
  BT.applyToday(S, d, NOW);
  const cloud = JSON.stringify(BT.brainForSync(S));
  ok('what is uploaded for the coach carries the word and nothing else of it', /"bodyStress":"(low|moderate|high)"/.test(cloud) && !/bodyLoad|luteal|second half/.test(cloud), cloud);
  // Check-in version: the coach cannot tell it came from mood-area answers.
  const C = noWatch({ readiness: checks(10, 6) }), dc = decide(C), sc = JSON.stringify(BT.forSync(C, dc));
  ok('check-in version: the word only, not where it came from', /"bodyStress":"high"/.test(sc) && !/from your check-in|wellness|of 28|"mode"|"detail"|bodyLoad/.test(sc), sc);
  ok('no score: nothing is sent', !('bodyStress' in BT.forSync({}, decide(base({ health: health({ days: 10 }) })))));
}

console.log(fail ? `bodyload: ${fail} FAILED, ${pass} passed` : `bodyload: all ${pass} pass`);
if (fail) process.exit(1);
