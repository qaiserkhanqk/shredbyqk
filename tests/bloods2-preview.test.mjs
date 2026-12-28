// The four synthetic demonstrations from "Personalise one coordinated plan" (female brief, 23 Dec 2026), run on an
// isolated PREVIEW function (js/bloods-plan-preview.js). Nothing here is the live plan: every rule involved is unreviewed,
// so the live plan stays unchanged, and this file checks that too. Passing these checks says the software behaves as
// written on made-up people. It says nothing about clinical benefit.  Run: node tests/bloods2-preview.test.mjs
import { previewCoordinatedPlan as preview, PREVIEW_ONLY, PREVIEW_LABEL } from '../js/bloods-plan-preview.js';
import * as B from '../js/bloods.js';
import * as BP from '../js/bloodsplan.js';
import * as ST from '../js/bloods-stage.js';
import { RULES, ruleApproved } from '../js/bloods-rules.js';
import { readFileSync, readdirSync } from 'node:fs';
let fails = 0, n = 0; const ok = (name, c, d = '') => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 20, 9).getTime(), AT = NOW - 4 * DAY;
const e = (id, si, x = {}) => ({ id, si, unit: B.marker(id).units[0], value: si, at: AT, draw: 'r1', confirmed: true, ...x });
const text = o => JSON.stringify(o);

/* ---------- isolation: preview only, never wired to the live plan ---------- */
{ const dir = new URL('../js/', import.meta.url), files = readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'bloods-plan-preview.js');
  const users = files.filter(f => /bloods-plan-preview|previewCoordinatedPlan/.test(readFileSync(new URL(f, dir), 'utf8')));
  ok('no file under js/ imports or names the preview module', users.length === 0, users);
  const self = readFileSync(new URL('bloods-plan-preview.js', dir), 'utf8');
  ok('index.html and sw.js do not load it', ['../index.html', '../sw.js'].every(f => !readFileSync(new URL(f, import.meta.url), 'utf8').includes('bloods-plan-preview')));
  ok('it is marked preview-only and its output says so', PREVIEW_ONLY === true && preview({}, []).preview === true && preview({}, []).label === PREVIEW_LABEL && /Not in anyone's plan/.test(PREVIEW_LABEL));
  ok('it writes nothing: no storage, no persist, no bloodPlan', !/localStorage|persist\(|bloodPlan|w\.changes|S\.longevity\s*=|\.push\(\s*\{[^}]*\}\s*\)\s*;?\s*persist/.test(self.replace(/\/\/.*$/gm, '')));
  ok('every rule it reads is unreviewed today', RULES.every(r => !ruleApproved(r.id)));
}
/* ---------- 1. The same HbA1c, two different clients ---------- */
const hba1c = () => [e('hba1c', 6.0, { lo: 4.0, hi: 5.6 })];
const A = { sex: 'female', diet: 'vegetarian', sweetChai: true, buysLunch: true, likes: ['daal'], walkingRestricted: false };
const Bc = { sex: 'female', diet: 'all', avoidsSweetDrinks: true, likes: ['daal', 'chana'], walkingRestricted: true };
{ const a = preview(A, hba1c()), b = preview(Bc, hba1c());
  ok('both start from the same result', text(a.today.result) === text(b.today.result) && a.today.result.id === 'hba1c' && a.today.result.value === 6);
  ok('client A (sweet chai, buys lunch, no time to cook): the first change is about the chai', a.today.action === 'lessSugar' && /Chai with half the sugar/.test(a.today.proposed), a.today);
  ok('client A: the change needs no cooking, and says why it fits', /no cooking/i.test(a.today.constraint));
  ok('client B (already avoids sweet drinks, likes daal and chana): a different change, from a food they like', b.today.action === 'fibreFoods' && /daal/.test(b.today.proposed) && b.today.proposed !== a.today.proposed, b.today);
  ok('client B is not told to cut sweet drinks they already avoid', !b.changes.some(c => c.action === 'lessSugar') && b.left.some(l => l.action === 'lessSugar' && /already avoids/.test(l.why)));
  ok('client B, walking restricted: NO extra steps and no cardio', !b.changes.some(c => ['walkAfterMeals', 'easyCardio'].includes(c.action)) && !/walk|step|cardio/i.test(text(b.changes)) && b.left.some(l => /walking is restricted: no extra steps/.test(l.why)), b);
  ok('client A may be offered one movement option; client B gets none', a.changes.filter(c => ['walkAfterMeals', 'easyCardio'].includes(c.action)).length <= 1 && b.changes.length === 1);
  ok('each change states result, evidence, constraint, proposed change, outcome and review point', [...a.changes, ...b.changes].every(c => c.result && c.evidence && c.constraint && c.proposed && c.outcome && c.review));
  ok('evidence is labelled as an unreviewed judgement, never as established', [...a.changes, ...b.changes].every(c => /^\[J\] unreviewed rule/.test(c.evidence)));
  ok('the outcome promised is "was it doable", and a lab change only on a comparable follow-up', a.changes.every(c => /doable/.test(c.outcome) && /comparable follow-up/.test(c.outcome)) && !/will (lower|reduce|improve|fix)|guarantee/i.test(text(a) + text(b)));
  ok('no supplement, no dose, no medicine', a.supplement === null && b.supplement === null && !/\bmg\b|tablet|capsule|supplement|metformin|dose/i.test(text(a.changes) + text(b.changes)));
  ok('at most three changes, and exactly one "today"', a.changes.length <= 3 && b.changes.length <= 3 && a.today === a.changes[0]);
}
/* ---------- 2. Several results that all suggest fibre → ONE change ---------- */
{ const rs = [e('hba1c', 6.0, { lo: 4.0, hi: 5.6 }), e('glucose', 6.3, { lo: 3.9, hi: 5.5 }), e('ldl', 4.2, { lo: null, hi: 3.0 })];
  const c = { sex: 'male', diet: 'all', avoidsSweetDrinks: true, likes: ['chana'], walkingRestricted: true }, p = preview(c, rs);
  const fibre = p.changes.filter(x => x.action === 'fibreFoods');
  ok('three results point at fibre: there is ONE fibre change, not three', fibre.length === 1 && p.changes.length === 1, p.changes.map(x => x.action));
  ok('that one change names every result behind it', fibre[0].because.slice().sort().join() === 'glucose,hba1c,ldl', fibre[0].because);
  ok('it is one food they already like, in one meal', /chana/.test(fibre[0].proposed) && !/and|,/.test(fibre[0].proposed.replace('Add chana to one meal you already eat', '')));
  ok('the other ideas are listed as left out, not stacked on top', p.left.length > 0 && p.left.every(l => l.why) && p.changes.length + p.left.length >= 2);
  const many = preview({ sex: 'male', diet: 'all', sweetChai: true, likes: ['oats'] }, rs);
  ok('with nothing ruled out there is still one food change and at most one movement change', many.changes.filter(x => ['lessSugar', 'fibreFoods'].includes(x.action)).length === 1 && many.changes.filter(x => ['walkAfterMeals', 'easyCardio'].includes(x.action)).length <= 1 && many.changes.length <= 3, many.changes.map(x => x.action));
}
/* ---------- 3. Runner, fatigue, abnormal blood count → medical review first ---------- */
{ const rs = [e('hb', 104, { lo: 120, hi: 160 }), e('mcv', 74, { lo: 80, hi: 100 }), e('ferritin', 7, { lo: 13, hi: 150 })];
  const c = { sex: 'female', runner: true, fatigue: true, diet: 'all', likes: ['daal'] }, p = preview(c, rs);
  ok('medical review comes first, naming the result', p.medicalFirst.length >= 1 && p.medicalFirst.some(m => m.result.id === 'hb') && /a doctor reads this first/.test(p.medicalFirst[0].text), p.medicalFirst);
  ok('no cause is assumed', /No cause is assumed/.test(p.medicalFirst[0].text) && !/iron deficien|anaemi|anemi|because of (your )?(running|periods|diet)/i.test(text(p)));
  ok('NO increase in training load', p.load === 'no-increase' && !p.changes.some(x => x.action === 'easyCardio' || /cardio|session|mileage|pace|interval/i.test(x.proposed)));
  ok('NO iron prescription: no iron tablet, dose or supplement, and no iron-food push either', p.supplement === null && !/\biron\b|ferrous|\bmg\b|supplement|kaleji/i.test(text(p.changes) + text(p.today)), p.changes);
  ok('nothing is proposed for today: the doctor comes first', p.today === null && p.changes.length === 0);
  ok('the live app agrees: haemoglobin 104 with a lab range starts no approved plan change', (() => { const S = { profile: { sex: 'female' }, longevity: { bloods: rs } }; BP.update(S, NOW); return BP.applied(S.bloodPlan).length === 0; })());
  ok('ferritin stays privately reviewed: it produces no suggestion here either', !p.changes.some(x => x.because.includes('ferritin')));
  const noFatigue = preview({ ...c, fatigue: false }, [e('wbc', 12.5, { lo: 4, hi: 11 })]);
  ok('an out-of-range white-cell count without fatigue: no rule exists, so nothing is proposed', noFatigue.changes.length === 0 && noFatigue.today === null);
  const urgent = preview({ sex: 'male' }, [e('k', 6.8, { lo: 3.5, hi: 5.1 }), e('hba1c', 6.0, { lo: 4, hi: 5.6 })]);
  ok('any urgent result also puts the doctor first and stops added movement', urgent.medicalFirst.some(m => m.result.id === 'k') && urgent.load === 'no-increase' && !urgent.changes.some(x => ['walkAfterMeals', 'easyCardio'].includes(x.action)));
}
/* ---------- 4. A reproductive hormone with no cycle context → saved, nothing changes ---------- */
{ const S = { profile: { sex: 'female' }, longevity: { bloods: [e('progesterone', 3.1, { lo: 5.3, hi: 86 })] } };
  ST.setStageAt(S, ST.keyOf(S.longevity.bloods[0]), 'none', NOW);
  const p = preview({ sex: 'female', S, likes: ['daal'] }, S.longevity.bloods);
  ok('the result is saved and listed, with its uncertainty', p.saved.length === 1 && p.saved[0].result.id === 'progesterone' && /No cycle day or phase was saved/.test(p.saved[0].note), p.saved);
  ok('no diet change, no training change, nothing for today', p.changes.length === 0 && p.today === null && p.load === 'unchanged' && p.medicalFirst.length === 0);
  ok('the live app agrees: nothing joins the plan and the result is still on file', (() => { BP.update(S, NOW); return BP.applied(S.bloodPlan || {}).length === 0 && S.longevity.bloods.length === 1 && B.validEntry(S.longevity.bloods[0]); })());
  const S2 = { profile: { sex: 'female' }, longevity: { bloods: [e('lh', 40, { lo: 2, hi: 12 })] } }; // stage never answered
  const p2 = preview({ sex: 'female', S: S2 }, S2.longevity.bloods);
  ok('stage at collection not answered: also saved only', p2.changes.length === 0 && /life stage when this sample was taken is not known/.test(p2.saved[0].note));
  const S3 = { profile: { sex: 'female' }, longevity: { bloods: [e('prolactin', 900, { lo: 100, hi: 500 })] } }; ST.setStageAt(S3, 'd:r1', 'none', NOW);
  const p3 = preview({ sex: 'female', S: S3 }, S3.longevity.bloods);
  ok('a prolactin result with full context is tracked only: no rule turns one hormone value into a food or training change', p3.changes.length === 0 && p3.saved.some(x => /Tracked only/.test(x.note)));
  ok('one cortisol value is never turned into a stress task or a score', (() => { const p4 = preview({ sex: 'male' }, [e('cortisol', 700, { lo: 166, hi: 507 })]); return p4.changes.length === 0 && !/stress|score/i.test(text(p4.changes)) && /One value does not measure stress/.test(B.marker('cortisol').when); })());
  ok('one testosterone result is never called a diagnosis and changes nothing', (() => { const p5 = preview({ sex: 'male' }, [e('testo', 6, { lo: 8.6, hi: 29 })]); return p5.changes.length === 0 && RULES.find(r => r.id === 'testo').doctorOnly.length === 2; })());
}
/* ---------- declined stays declined; restrictions; determinism ---------- */
{ const first = preview(A, hba1c()), again = preview({ ...A, declined: ['lessSugar'] }, hba1c());
  ok('a declined change does not come back', !again.changes.some(c => c.action === 'lessSugar') && again.left.some(l => l.action === 'lessSugar' && /stays declined/.test(l.why)), again);
  ok('…and it is not swapped for the same thing in other words', !/chai|sweet drink|sugar/i.test(text(again.changes)));
  ok('declining everything leaves nothing, rather than inventing a new task', preview({ ...A, declined: ['lessSugar', 'fibreFoods', 'walkAfterMeals', 'easyCardio'] }, hba1c()).changes.length === 0);
  ok('a declared kidney condition: food changes go to her doctor or dietitian, none is proposed', (() => { const p = preview({ ...A, restrictions: ['kidney'] }, hba1c()); return !p.changes.some(c => ['lessSugar', 'fibreFoods'].includes(c.action)) && p.left.some(l => /kidney or liver/.test(l.why)); })());
  ok('same input, same output', text(preview(A, hba1c())) === text(first) && text(preview(Bc, hba1c())) === text(preview(Bc, hba1c())));
  ok('the inputs are not changed', (() => { const c = { ...A, declined: ['x'] }, rs = hba1c(), b1 = text([c, rs]); preview(c, rs); return text([c, rs]) === b1; })());
  ok('no result, or a result inside range: nothing is proposed', preview(A, []).changes.length === 0 && preview(A, [e('hba1c', 5.2, { lo: 4, hi: 5.6 })]).changes.length === 0);
  ok('a result with no lab range: nothing is proposed (missing is not normal, and not abnormal)', preview(A, [e('hba1c', 6.2)]).changes.length === 0);
  ok('the live plan declines the same way: an undone change stays undone for the same result', (() => {
    const S = { profile: { sex: 'male' }, longevity: { bloods: hba1c() } }; BP.update(S, NOW); const keys = Object.keys(S.bloodPlan.changes).filter(k => S.bloodPlan.changes[k].area !== 'nudge');
    BP.decide(S, 'decline', null, {}, NOW); const after1 = Object.keys(S.bloodPlan.changes).filter(k => S.bloodPlan.changes[k].area !== 'nudge');
    BP.update(S, NOW + DAY); S.bloodPlan.markers = {}; BP.update(S, NOW + 2 * DAY); const after2 = Object.keys(S.bloodPlan.changes).filter(k => S.bloodPlan.changes[k].area !== 'nudge');
    return keys.length === 4 && after1.length === 0 && after2.length === 0; })());
}
ok('no banned words anywhere in the preview output', !/accurate|validated|diagnos|\btreat|cure|unlock|elevate|hormone score|\bBMI\b|out of 10/i.test(text([preview(A, hba1c()), preview(Bc, hba1c()), PREVIEW_LABEL])));
console.log(fails ? `bloods2-preview: ${fails} FAILED of ${n}` : `bloods2-preview: all ${n} pass`); process.exit(fails ? 1 : 0);
