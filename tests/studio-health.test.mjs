// QK Studio health · brain · rehab readers and the 4D player's clock and camera (20 Dec 2026, QK Wellness Lab brief
// §02, §07–§09, §13). Pure: no browser. The rendered-frame checks are in tests/studio-health-ui.cjs.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import * as D from '../js/studio-health-data.js';
import { makeClock, makeCamera } from '../js/studio-4d.js';
import { COND } from '../js/rehab.js';
import { mergeResults } from '../js/bloods.js';
import { check as ownerCheck, claim } from '../js/owner.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const DAY = 864e5, NOW = new Date('2026-12-20T10:00:00+04:00').getTime();
const ham = COND.hamstring;

/* ---- Rehab: one record for "9 of 12" and "75 %" ---- */
const start = NOW - 26 * DAY;
const plan = { cond: 'hamstring', startedAt: start, phase: 1, phaseStartedAt: NOW - 20 * DAY, injured: 'R', sessionsPerWeek: 2,
  checkins: [...Array.from({ length: 9 }, (_, i) => ({ at: start + (i * 2 + 1) * DAY, during: 2 })), { at: start + 3 * DAY + 3600e3, during: 3 }] };
const pr = D.rehabProgress(plan, ham);
ok(pr.done === 9 && pr.total === 12 && pr.pct === 75 && pr.completionOnly, `9 of 12 and 75 % from one record: ${JSON.stringify(pr)}`);
ok(D.rehabProgress({ ...plan, checkins: [...plan.checkins, ...plan.checkins] }, ham).done === 9, 'repeat check-ins on one day count once');
ok(D.rehabProgress({ ...plan, postOp: true }, ham).pct === null, 'surgeon-timed plan: no percentage');
ok(D.rehabProgress({ ...plan, checkins: [] }, ham).pct === 0 && D.rehabProgress({}, null).pct === null, 'no sessions: 0 of a plan, no plan: no figure');
ok(D.rehabProgress({ ...plan, checkins: Array.from({ length: 30 }, (_, i) => ({ at: start + i * DAY, during: 1 })) }, ham).pct === 100, 'capped at 100');
const pBefore = JSON.stringify(plan); D.rehabProgress(plan, ham); D.rehabWhere(plan, ham, NOW); D.kneeReading(plan);
ok(JSON.stringify(plan) === pBefore, 'reading a plan never changes it (nothing here can move a phase)');
const w = D.rehabWhere(plan, ham, NOW);
ok(w.title === 'Right hamstring' && w.phase === 2 && w.phases === 3 && w.week === 3 && w.phaseName === 'Lengthening strength', JSON.stringify(w));

/* ---- Symptom entry ---- */
const spots = D.symptomSpots(ham);
ok(spots.map(s => s.id).join() === 'upper,middle,lower' && spots.every(s => Number.isFinite(s.x)), 'hamstring: three tappable points');
ok(D.symptomSpots(COND.pfps || { area: 'Knee' }).length >= 1, 'other plans: a text list');
const good = { side: 'R', spot: 'upper', pain: 2, soreness: 3, context: 'Walking', time: 'Now' };
ok(D.symptomEntry(good, ham, NOW).ok, 'complete entry saves');
for (const [k, v] of [['side', null], ['spot', 'nowhere'], ['pain', 11], ['pain', 2.5], ['soreness', -1], ['context', 'Dancing'], ['time', 'Last week']])
  ok(!D.symptomEntry({ ...good, [k]: v }, ham, NOW).ok, `refused without a confirmed ${k}`);
ok(D.symptomEntry({ ...good, time: 'Yesterday' }, ham, NOW).entry.at === NOW - DAY, 'time is what the person chose');
const list = [D.symptomEntry(good, ham, NOW).entry];
const fixed = D.correctSymptom(list, 0, { spot: 'middle', pain: 4 }, ham, NOW + 1000);
ok(fixed.ok && fixed.list[0].spot === 'middle' && fixed.list[0].pain === 4 && fixed.list[0].was[0].spot === 'upper' && fixed.list[0].edited === NOW + 1000 && list[0].spot === 'upper', 'correction keeps the old values, original list untouched');
ok(!D.correctSymptom(list, 3, {}, ham, NOW).ok, 'a missing entry is not invented');
const words = JSON.stringify([D.symptomEntry(good, ham, NOW), spots]);
ok(!/diagnos|tear|strain|rupture/i.test(words), 'symptom records never name a diagnosis');

/* ---- Knee reading: clinician vs estimate, no measurement no angle ---- */
ok(D.kneeReading({ injured: 'R', tests: [] }) === null, 'no measurement → no angle');
ok(D.kneeReading({ injured: 'R', tests: [{ test: 'kneeFlexion', side: 'L', value: 120, at: 1 }] }) === null, 'other side only → no angle');
const kc = D.kneeReading({ injured: 'R', tests: [{ test: 'kneeFlexion', side: 'R', value: 98, method: 'camera', at: 1 }, { test: 'kneeFlexion', R: 112, L: 130, method: 'clinician', by: 'Physio', at: 2 }] });
ok(kc.value === 112 && kc.clinician && /^Recorded by a clinician/.test(kc.source), 'latest clinician value labelled as such');
const ke = D.kneeReading({ injured: 'R', tests: [{ test: 'kneeFlexion', side: 'R', value: 98.4, method: 'camera', at: 1 }] });
ok(ke.value === 98 && !ke.clinician && /estimate/.test(ke.source), 'camera value labelled an estimate');
ok(Math.round(D.illustrativeBend(0)) === 12 && Math.round(D.illustrativeBend(0.5)) === 76 && Math.abs(D.illustrativeBend(1) - D.illustrativeBend(0)) < 1e-9, 'illustrative knee curve loops');

/* ---- Brain: focus, the seven-day view ---- */
let fl = D.setFocus([], 8, NOW);
ok(fl.length === 1 && fl[0].v === 8, 'rate focus');
fl = D.setFocus(fl, 6, NOW + 3600e3);
ok(fl.length === 1 && fl[0].v === 6 && fl[0].edited, 'edit today: one entry');
ok(D.setFocus(fl, 11, NOW).length === 1 && D.setFocus(fl, 11, NOW)[0].v === 6 && D.setFocus(fl, 'x', NOW)[0].v === 6, 'a bad value changes nothing');
const dayOf = t => new Date(t).toLocaleDateString('en-CA');
const S = { brainCheck: { focus: [{ day: dayOf(NOW - 3 * DAY), v: 7 }, { day: dayOf(NOW), v: 8 }] }, moodLog: [{ day: dayOf(NOW - DAY), mood: 4, energy: 3 }], readiness: [{ at: NOW - 6 * 3600e3, sleepH: 7.5 }] };
const wk = D.brainWeek(S, { now: NOW });
ok(wk.length === 7 && wk[6].day === dayOf(NOW) && wk[6].focus === 8 && wk[3].focus === 7, 'seven days, oldest first');
ok(wk.filter(d => d.focus == null).length === 5 && wk.every(d => d.focus == null || Number.isInteger(d.focus)), 'missing days stay null, never 0');
ok(wk[5].energyWord === 'High' && wk[6].energyWord === null, 'energy kept in its own words');
ok(wk[6].sleepH === 7.5 && wk[6].sleepSrc === 'reported' && wk.filter(d => d.sleepH != null).length === 1, 'sleep from the one resolver, with its source');
ok(!Object.keys(wk[0]).some(k => /score|grade|cognition|total/i.test(k)), 'no combined figure');
ok(D.hm(7.5) === '7 h 30 min' && D.hm(null) === null, 'hours and minutes');

/* ---- Bloods ---- */
const e = (o) => ({ via: 'typed', confirmed: true, at: NOW - 3 * DAY, ...o });
const bl = [
  e({ id: 'ldl', si: 3.1, value: 3.1, unit: 'mmol/L', hi: 3, lo: null }),
  e({ id: 'ldl', si: 3.6, value: 3.6, unit: 'mmol/L', at: NOW - 40 * DAY, via: 'report', source: 'City Lab' }),
  e({ id: 'alt', si: 5, value: 5, unit: 'U/L', q: '<', lo: 7, hi: 40 }),
  e({ id: 'hba1c', si: 5.7, value: 5.7, unit: 'mmol/mol' }),
  e({ id: 'tsh', si: 2.1, value: 2.1, unit: 'mIU/L' }),
  e({ id: 'ferritin', si: 80, value: 80, unit: 'µg/L', at: NOW - 500 * DAY }),
  e({ id: 'creat', si: 88, value: 88, unit: 'µmol/L', deleted: true }),
  e({ id: 'hdl', si: 1.4, value: 1.4, unit: 'mmol/L', at: NOW + 5 * DAY }),
];
const body = D.bloodBody(bl, { now: NOW, sex: 'male' });
ok(body.callouts.length >= 2 && body.callouts.length <= 4, `2–4 callouts: ${body.callouts.length}`);
ok(body.callouts.at(-1).id === 'lungs' && body.callouts.at(-1).words === 'Lung function not assessed', 'Lungs not assessed without a pulmonary test');
ok(D.bloodBody([...bl, { id: 'fev1', value: 3 }], { now: NOW }).lungsAssessed, 'a lung test changes that');
ok(D.bloodBody([], { now: NOW }).callouts.length === 0, 'nothing saved: no callouts');
ok(!JSON.stringify(body.callouts).match(/\d\.\d|mmol|U\/L/), 'callouts carry no values');
const rows = body.regions.flatMap(r => r.rows);
const alt = rows.find(r => r.id === 'alt');
ok(alt.q === '<' && alt.value === 5 && alt.unit === 'U/L' && alt.where === null, 'a "<" result keeps its qualifier and is never placed against a range');
const ldl = D.regionAt(body.regions.find(r => r.id === 'heart'), '9999-12-31').find(r => r.id === 'ldl');
ok(ldl.value === 3.1 && ldl.ref === 'up to 3 (your lab)' /* 28 Dec 2026: was '–3', words now say which side the limit is */ && ldl.where === 'above' && ldl.confirmed === 'Confirmed by you' && ldl.clinician === 'Not reviewed by a clinician', JSON.stringify(ldl));
ok(D.bloodRow(e({ id: 'ldl', si: 3, value: 3, unit: 'mmol/L', clinicianReviewed: true }), { now: NOW }).clinician === 'Reviewed by a clinician', 'clinician review only from an explicit field');
const earlier = body.regions.find(r => r.id === 'heart').days[0];
ok(D.regionAt(body.regions.find(r => r.id === 'heart'), earlier).find(r => r.id === 'ldl').value === 3.6, 'time scrubber: the earlier report');
ok(rows.find(r => r.id === 'tsh').ref === 'No reference range saved' && rows.find(r => r.id === 'tsh').where === null, 'missing interval: said, not judged');
ok(rows.find(r => r.id === 'ferritin').stale, 'stale file marked');
ok(!rows.some(r => r.id === 'creat'), 'deleted result gone');
ok(body.unreadable.some(r => r.id === 'hba1c' && /doesn't match/.test(r.why)) && !rows.some(r => r.id === 'hba1c'), 'mismatched unit goes to "needs checking"');
ok(body.unreadable.some(r => r.id === 'hdl' && /future/.test(r.why)), 'a future date is not shown as a result');
const sh = JSON.stringify(body.regions.map(D.sharedRegion));
ok(!/3\.1|3\.6|mmol|U\/L|ref/i.test(sh) && /LDL/.test(sh), 'shared view: names and dates only');
const dup = mergeResults([bl[0]], [{ ...bl[0] }]);
ok(dup.log.length === 1, 'duplicate import is merged (js/bloods.js mergeResults)');
const words2 = JSON.stringify(body) + JSON.stringify(D.BLOOD_REGIONS);
ok(!/damage|failure|younger|score|grade|healthy/i.test(words2), 'never organ damage, scores or "younger"');
// Wrong person: the phone's records belong to the first account; another account is refused (js/owner.js).
const SS = { longevity: { bloods: [bl[0]] } };
claim(SS, 'uid-a', { mine: true }); // 26 Dec 2026 (launch audit E09): undated entries are asked about first; this is her yes
ok(ownerCheck(SS, 'uid-b') === 'other' && ownerCheck(SS, 'uid-a') === 'ok', 'blood results on this phone are refused to another account');
// Watch VO2max and a clinic test stay separate.
const v = D.vo2Sources({ health: { data: { vo2: [{ v: 44, at: 2 }] } }, longevity: { tests: [{ id: 'vo2max', value: 39, at: 3 }] } });
ok(v.watch.v === 44 && v.clinic.v === 39 && v.watch.source !== v.clinic.source, 'watch and clinic VO2 max kept apart');

/* ---- 4D: camera separate from time ---- */
const c = makeClock({ periodMs: 1000 }), cam = makeCamera({ yaw: 0, pitch: 8, zoom: 1 });
c.tick(500); ok(Math.abs(c.get().t - 0.25) < 1e-9 || Math.abs(c.get().t - 0.5) < 1e-9, 'time moves while playing (tick capped at 250 ms a frame)');
c.scrub(0.5); ok(!c.get().playing && c.get().t === 0.5, 'scrub pauses');
cam.turn(90); cam.drag(40, 10); cam.pinch(1.5);
ok(c.get().t === 0.5 && !c.get().playing, 'turning, dragging and pinching never move time');
c.tick(1000); ok(c.get().t === 0.5, 'paused: time stays still');
c.play(); c.tick(16); ok(c.get().t > 0.5 && c.get().t < 0.52, 'resume continues from 50 %');
const camNow = cam.get(); c.step(1); c.slow(); c.tick(100);
ok(JSON.stringify(cam.get()) === JSON.stringify(camNow), 'time controls never move the camera');
cam.pinch(100); ok(cam.get().zoom === 2.2, 'zoom clamped'); cam.reset(); ok(cam.get().yaw === 0 && cam.get().zoom === 1, 'reset view');
c.scrub(1); ok(c.get().t < 1, 'scrub to the end stays inside the cycle');

/* ---- Wording and wiring ---- */
const src = ['js/studio-health.js', 'js/studio-4d.js', 'js/studio-health-data.js', 'js/studio-neuron.js', 'js/studio-gaps-data.js'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
const shown = [...src.matchAll(/`([^`]*)`|'([^'\n]*)'/g)].map(m => m[1] ?? m[2]).join('\n');
ok(!/\b(accurate|validated|diagnoses|treats|cure|unlock|elevate|revolutionise|game-changer)\b/i.test(shown), 'banned words absent from app text');
ok(!/moodLog|readiness|sleep|focus|stress/.test(readFileSync(new URL('../js/studio-neuron.js', import.meta.url), 'utf8').replace(/^\/\/.*$/gm, '')), 'the neuron drawing reads no record');
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
// 20 Dec 2026 (area gaps): tab() now calls studioHealthRoute(id) behind the same gate; that function holds the module's
// only import, so a loaded module is called synchronously and a 4D view is stopped inside tab() (knee-view leak fix).
ok(/if \(isStudio\(\)\) studioHealthRoute\(id\)/.test(app) && (app.match(/import\('\.\/studio-health\.js'\)/g) || []).length === 1 && /function studioHealthRoute[\s\S]{0,400}import\('\.\/studio-health\.js'\)/.test(app), 'Studio module only behind the gate');
const worker = readFileSync(new URL('../js/heart3d-worker.js', import.meta.url), 'utf8');
ok(/case 'illus': if \(illus && render/.test(worker) && /if \(illus\) \{ ms = illus\.t \* 1000; g = 1000; \}/.test(worker), 'heart illustrative mode ignores beats');

console.log(`studio-health: ${n} checks passed`);
