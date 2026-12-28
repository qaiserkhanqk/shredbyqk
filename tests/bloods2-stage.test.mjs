// Life stage AT SAMPLE COLLECTION, kept apart from the stage today; hormone timing and context; brief acceptance test 10
// (an old report from before pregnancy, a new report with no collection context, then a corrected collection date).
// Synthetic data only. Run in both zones: TZ=Asia/Dubai node tests/bloods2-stage.test.mjs ; TZ=Asia/Karachi node …
import * as ST from '../js/bloods-stage.js';
import * as B from '../js/bloods.js';
import * as C from '../js/bloods-context.js';
import * as BP from '../js/bloodsplan.js';
import * as BT from '../js/bloods-tests.js';
import { reportPlan } from '../js/bloods-report-plan.js';
import { lifeStage } from '../js/lifestage.js';
import { readFileSync } from 'node:fs';
let fails = 0, n = 0; const ok = (name, c, d = '') => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 20, 9).getTime();
const at = (y, m, d, h = 8) => new Date(y, m - 1, d, h, 15).getTime();
const e = (id, si, when, draw, x = {}) => ({ id, si, unit: B.marker(id).units[0], value: si, at: when, draw, drawDate: B.dayKey(when), confirmed: true, ...x });
const YES = () => true; // stand-in "a clinician signed this rule": test only, shows the mechanics; the real register is empty
const live = S => (S.longevity.bloods || []).filter(B.isLive);

/* ---------- 1. Who is asked ---------- */
{ const man = { profile: { sex: 'male' }, longevity: { bloods: [e('testo', 14, NOW - DAY, 'a')] } };
  ok('a man is not asked, and his result reads as before', ST.asks(man, man.longevity.bloods[0]) === false && ST.readFor(man, man.longevity.bloods[0]).drive === true && ST.readFor(man, man.longevity.bloods[0]).collection === 'na');
  const w = { profile: { sex: 'female' }, longevity: { bloods: [e('hb', 130, NOW - DAY, 'a'), e('prolactin', 300, NOW - DAY, 'a')] } };
  ok('a woman with no life stage recorded: asked for a reproductive hormone only', ST.asks(w, w.longevity.bloods[1]) === true && ST.asks(w, w.longevity.bloods[0]) === false);
  ok('…so her haemoglobin reads as before', ST.readFor(w, w.longevity.bloods[0]).drive === true);
  const p = { profile: { sex: 'female', lifeStageFrom: { card: { pregnant: true } } }, longevity: { bloods: [e('hb', 130, NOW - DAY, 'a')] } };
  ok('pregnant today: asked for every result', ST.asks(p, p.longevity.bloods[0]) === true);
  const u = { profile: { sex: 'female', healthFlags: ['pregnant'] }, longevity: { bloods: [e('hb', 130, NOW - DAY, 'a')] } };
  ok('the old unclear tick counts exactly like pregnant', lifeStage(u).unclear === true && ST.asks(u, u.longevity.bloods[0]) === true && ST.readFor(u, u.longevity.bloods[0]).drive === false);
  const was = { profile: { sex: 'female', lifeStageFrom: { card: { pregnant: false, postpartum: false } } }, longevity: { bloods: [e('hb', 130, NOW - 200 * DAY, 'a')] } };
  ok('a stage recorded earlier and since ended: still asked (the sample may be from that time)', ST.asks(was, was.longevity.bloods[0]) === true);
}
/* ---------- 2. The answer is hers, stored per sample, never guessed ---------- */
{ const S = { profile: { sex: 'female', lifeStageFrom: { card: { pregnant: true } } }, longevity: { bloods: [e('prolactin', 900, NOW - DAY, 'a', { lo: 100, hi: 500 })] } }, k = ST.keyOf(S.longevity.bloods[0]);
  ok('no answer: collection stage is "unknown", not today\'s stage', ST.stageAt(S, k) === null && ST.readFor(S, S.longevity.bloods[0]).collection === 'unknown');
  ok('five answers, one of them "I don\'t know"', ST.STAGE_ANSWERS.join() === 'none,pregnant,postpartum,breastfeeding,unsure' && ST.STAGE_LABELS.unsure === 'I don\'t know');
  ok('a made-up answer is refused', ST.setStageAt(S, k, 'maybe', NOW) === false && ST.stageAt(S, k) === null);
  ok('saved apart from the profile: longevity.drawStage[key] = { stage, at }', ST.setStageAt(S, k, 'pregnant', NOW) === true && JSON.stringify(S.longevity.drawStage) === JSON.stringify({ [k]: { stage: 'pregnant', at: NOW } }) && JSON.stringify(S.profile.lifeStageFrom) === '{"card":{"pregnant":true}}');
  ok('the saved result itself is not rewritten', !('stage' in S.longevity.bloods[0]) && S.longevity.bloods[0].si === 900);
  S.profile.lifeStageFrom.card.pregnant = false; // months later: no longer pregnant
  ok('today\'s stage changing does not change the stage at collection', ST.stageAt(S, k) === 'pregnant' && ST.readFor(S, S.longevity.bloods[0]).collection === 'pregnant' && ST.readFor(S, S.longevity.bloods[0]).drive === false);
  ok('she can change her answer', ST.clearStageAt(S, k) === true && ST.stageAt(S, k) === null && ST.clearStageAt(S, k) === false);
  ok('bloods-stage never works the stage out from dates or values', !/dueDate|lmp|conceiv|weeksPregnant|hcg/i.test(readFileSync(new URL('../js/bloods-stage.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')));
}
/* ---------- 3. What each answer allows ---------- */
{ const mk = (id, x = {}) => { const S = { profile: { sex: 'female', lifeStageFrom: { card: { breastfeeding: true } } }, longevity: { bloods: [e(id, 900, NOW - DAY, 'a', { lo: 100, hi: 500, ...x })] } }; return [S, S.longevity.bloods[0], ST.keyOf(S.longevity.bloods[0])]; };
  for (const a of ['pregnant', 'postpartum', 'breastfeeding']) { const [S, en, k] = mk('prolactin'); ST.setStageAt(S, k, a, NOW); const r = ST.readFor(S, en);
    ok(`prolactin, sample taken while ${a}: not read against an adult range, drives nothing`, r.interpret === false && r.drive === false && r.rule === 's-collection-stage' && /Usual adult ranges do not apply/.test(r.note), r); }
  { const [S, en, k] = mk('hb', { si: 105, value: 105, lo: 120, hi: 160 }); ST.setStageAt(S, k, 'pregnant', NOW); const r = ST.readFor(S, en);
    ok('haemoglobin, sample taken while pregnant: the lab\'s own flag is still shown, but it drives nothing', r.interpret === true && r.drive === false && r.rule === 's-collection-stage'); }
  { const [S, en, k] = mk('prolactin'); ST.setStageAt(S, k, 'unsure', NOW); const r = ST.readFor(S, en);
    ok('"I don\'t know": saved, shown as uncertain, drives nothing', r.collection === 'unknown' && r.interpret === false && r.drive === false && r.rule === 's-collection-unknown' && /is not known\. The result is saved/.test(r.note)); }
  { const [S, en, k] = mk('prolactin'); ST.setStageAt(S, k, 'none', NOW); const r = ST.readFor(S, en);
    ok('"None of these" while breastfeeding today: an ordinary sample, read and usable', r.collection === 'none' && r.interpret === true && r.drive === true && r.rule === null); }
  for (const id of ['e2', 'progesterone', 'lh', 'fsh']) { const [S, en, k] = mk(id); ST.setStageAt(S, k, 'none', NOW); const r = ST.readFor(S, en);
    ok(`${id} with no cycle day or phase: saved, not read against a range, no change`, r.interpret === false && r.drive === false && r.rule === 's-cycle-context' && /No cycle day or phase/.test(r.note), r);
    const [S2, en2, k2] = mk(id, { cycleDay: 21 }); ST.setStageAt(S2, k2, 'none', NOW);
    ok(`${id} with her cycle day saved: read against the lab's range`, ST.readFor(S2, en2).interpret === true); }
  { const [S, en, k] = mk('progesterone', { cycleDay: 21 }); ST.setStageAt(S, k, 'pregnant', NOW);
    ok('a cycle day saved on a pregnancy-era sample does not bring cycle logic back', ST.readFor(S, en).interpret === false && ST.readFor(S, en).rule === 's-collection-stage'); }
  ok('an urgent value keeps its "see a doctor" line whatever the stage answer', (() => { const S = { profile: { sex: 'female', lifeStageFrom: { card: { pregnant: true } } }, longevity: { bloods: [e('k', 6.8, NOW - DAY, 'a', { lo: 3.5, hi: 5.1 })] } }; return B.assess(S.longevity.bloods[0], 'female').level === 'urgent' && B.safetyAlerts(S.longevity.bloods, 'female', NOW).length > 0; })());
  ok('three rules, all cautious, all labelled [J]', ST.RULES.length === 3 && ST.RULES.every(r => r.tier === 'cautious' && r.basis === 'J' && r.text));
  ok('no banned words in the question, labels or notes', !/accurate|validated|diagnos|\btreat|cure|unlock|elevate|hormone score/i.test([ST.STAGE_Q, ST.STAGE_WHY, ...Object.values(ST.STAGE_LABELS), ...Object.values(ST.NOTES)].join(' ')));
}
/* ---------- 4. Acceptance test 10 ---------- */
// A: collected 10 Mar 2026, before the pregnancy. B: collected 10 Dec 2026, typed in with no context at all.
const OLD = at(2026, 3, 10), NEW = at(2026, 12, 10);
const fresh = () => ({ profile: { sex: 'female', name: 'Ayesha Test Khan', lifeStageFrom: { card: { pregnant: true } } }, longevity: { bloods: [
  e('hba1c', 6.1, OLD, 'A', { lo: 4.0, hi: 5.6 }), e('prolactin', 380, OLD, 'A', { lo: 102, hi: 496 }), e('ldl', 4.1, OLD, 'A', { lo: null, hi: 3.0 }),
  e('hba1c', 6.3, NEW, 'B', { lo: 4.0, hi: 5.6 }), e('prolactin', 2400, NEW, 'B', { lo: 102, hi: 496 }), e('tsh', 3.9, NEW, 'B', { lo: 0.4, hi: 4.2 })],
  drawContext: { 'd:A': { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no', at: OLD + DAY }, 'd:B': { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no', at: NEW + DAY } } } });
{ const S = fresh(), of = (id, draw) => S.longevity.bloods.find(x => x.id === id && x.draw === draw);
  ok('she is pregnant today (her own card answer)', lifeStage(S).pregnant === true && BT.blocked(lifeStage(S)));
  ok('both samples are waiting for her answer, newest first', ST.pendingStage(S).map(p => p.key).join() === 'd:B,d:A');
  ok('before any answer neither sample drives the plan', ['A', 'B'].every(d => ST.readFor(S, of('hba1c', d)).drive === false));
  ST.setStageAt(S, 'd:A', 'none', NOW);
  // the old report: not reclassified by today's pregnancy
  const a1 = ST.readFor(S, of('prolactin', 'A')), a2 = ST.readFor(S, of('hba1c', 'A'));
  ok('old report, answered "None of these": NOT reclassified by the current pregnancy', a1.collection === 'none' && a1.interpret === true && a1.drive === true && a2.drive === true && a1.note === null);
  ok('old report: prolactin 380 still reads inside its lab range, as it did when saved', B.assess(of('prolactin', 'A'), 'female').level === 'within');
  ok('old report: its sample effects carry no stage hold', !C.effectsFor(S, of('hba1c', 'A')).stage && !C.effectsFor(S, of('hba1c', 'A')).hold);
  // the new report: context missing
  const b1 = ST.readFor(S, of('prolactin', 'B')), b2 = ST.readFor(S, of('hba1c', 'B')), b3 = ST.readFor(S, of('tsh', 'B'));
  ok('new report, context missing: every result is still saved', live(S).filter(x => x.draw === 'B').length === 3);
  ok('new report: collection stage is "unknown", never "pregnant" guessed from today', [b1, b2, b3].every(r => r.collection === 'unknown' && r.rule === 's-collection-unknown'));
  ok('new report: shown with its uncertainty', [b1, b2, b3].every(r => /is not known/.test(r.note)) && b1.interpret === false);
  ok('new report: prolactin 2400 is not read against the adult range', b1.interpret === false);
  ok('new report: cannot drive a plan change (held in the sample effects)', ['hba1c', 'prolactin', 'tsh'].every(id => { const fx = C.effectsFor(S, of(id, 'B')); return fx.stage === 's-collection-unknown' && !!fx.hold; }));
  ok('still one sample waiting for an answer: the new one only', ST.pendingStage(S).map(p => p.key).join() === 'd:B');
  // the live plan, with the real (empty) register and with a stand-in signature
  const w = BP.update(S, NOW);
  ok('real register: nothing joins the plan from either report', BP.applied(S.bloodPlan || w).length === 0);
  const withSig = BP.applied(S.bloodPlan || w, YES), P = reportPlan(S, NOW);
  const ch = Object.values(S.bloodPlan.changes);
  ok('every HbA1c idea is held (today by the pregnancy guard, which comes first); the "ask your doctor" line is kept', ch.filter(c => c.rule === 'hba1c' && c.area !== 'nudge').length > 0 && ch.filter(c => c.rule === 'hba1c' && c.area !== 'nudge').every(c => !!c.held) && ch.some(c => c.rule === 'hba1c' && c.area === 'nudge'), ch.map(c => [c.key, c.held]));
  ok('even if every rule were signed, the newest HbA1c (unknown stage) contributes no plan change', withSig.filter(c => c.rule === 'hba1c' && c.area !== 'nudge').length === 0, withSig.map(c => c.key));
  ok('the old, ordinary sample is NOT held by its sample (no g-sample on LDL from the March report)', ch.filter(c => c.rule === 'ldl' && c.area !== 'nudge').length > 0 && ch.filter(c => c.rule === 'ldl').every(c => c.held !== 'g-sample'), ch.filter(c => c.rule === 'ldl').map(c => [c.key, c.held]));
  ok('…but while she is pregnant today the pregnancy guard still holds any change behind her doctor or midwife', ch.filter(c => c.rule === 'ldl' && c.area !== 'nudge').every(c => c.held === 'g-pregnant') && withSig.filter(c => c.area !== 'nudge').length === 0, withSig.map(c => c.key));
  { const S2 = fresh(); S2.profile.lifeStageFrom = { card: { pregnant: false } }; ST.setStageAt(S2, 'd:A', 'none', NOW); BP.update(S2, NOW); const c2 = Object.values(S2.bloodPlan.changes);
    ok('after the pregnancy: the March LDL ideas are not held (they wait only for her yes and a signed rule); the December sample is held by g-sample until she answers', c2.filter(c => c.rule === 'ldl' && c.area !== 'nudge').length > 0 && c2.filter(c => c.rule === 'ldl').every(c => !c.held) && c2.filter(c => c.rule === 'hba1c' && c.area !== 'nudge').every(c => c.held === 'g-sample') && BP.applied(S2.bloodPlan).length === 0, c2.map(c => [c.key, c.held])); }
  ok('"Your plan from this report" marks the HbA1c ideas as held, with the reason', (() => { const it = P.items.find(i => i.rule === 'hba1c'); if (!it) return true; const st = Object.values(it.levers).flat().map(x => x.status); return st.every(s => s !== 'in-plan') && JSON.stringify(it).includes('is not known'); })(), P.items.find(i => i.rule === 'hba1c'));
  ok('no test is suggested because of either report while she is pregnant', BP.labListFor(S, NOW).discuss.every(x => !BT.TESTS[x.id].repro) && BP.labListFor(S, NOW).timed === null);

  // she answers the new sample: pregnant then
  ST.setStageAt(S, 'd:B', 'pregnant', NOW);
  ok('answered "Pregnant": kept as a maternity-era sample, apart from wellness results', ST.readFor(S, of('prolactin', 'B')).rule === 's-collection-stage' && ST.readFor(S, of('prolactin', 'B')).interpret === false && ST.readFor(S, of('hba1c', 'B')).drive === false);
  ok('…and the old report is untouched by that answer', ST.readFor(S, of('prolactin', 'A')).drive === true && ST.stageAt(S, 'd:A') === 'none');

  /* ---- the date correction: the new report was really collected on 2 Dec, not 10 Dec ---- */
  const oldBefore = JSON.stringify(S.longevity.bloods.filter(x => x.draw === 'A')), ctxA = JSON.stringify(S.longevity.drawContext['d:A']), stageA = JSON.stringify(S.longevity.drawStage['d:A']);
  const readA = JSON.stringify(['hba1c', 'prolactin', 'ldl'].map(id => [ST.readFor(S, of(id, 'A')), B.assess(of(id, 'A'), 'female')]));
  const r = ST.correctCollectionDate(S, 'd:B', '2026-12-02', NOW);
  const nb = live(S).filter(x => x.draw === 'B');
  ok('correction accepted: three results moved', r.ok === true && r.moved === 3 && r.from === 'd:B', r);
  ok('the corrected results carry the new day and keep their values, units and ranges', nb.length === 3 && nb.every(x => B.dayKey(x.at) === '2026-12-02' && x.drawDate === '2026-12-02') && nb.find(x => x.id === 'prolactin').si === 2400 && nb.find(x => x.id === 'hba1c').hi === 5.6, nb.map(x => [x.id, B.dayKey(x.at), x.si]));
  ok('the time of day is kept (08:15 in this zone)', nb.every(x => new Date(x.at).getHours() === 8 && new Date(x.at).getMinutes() === 15));
  ok('the old values are kept as history, not deleted', S.longevity.bloods.filter(x => x.draw === 'B' && !B.isLive(x)).length === 3 && S.longevity.bloods.length === 9);
  ok('ONLY the corrected sample changed: the old report is byte-for-byte the same', JSON.stringify(S.longevity.bloods.filter(x => x.draw === 'A')) === oldBefore);
  ok('the old report\'s answers are untouched', JSON.stringify(S.longevity.drawContext['d:A']) === ctxA && JSON.stringify(S.longevity.drawStage['d:A']) === stageA);
  ok('the old report\'s interpretation is the same as before the correction', JSON.stringify(['hba1c', 'prolactin', 'ldl'].map(id => [ST.readFor(S, S.longevity.bloods.find(x => x.id === id && x.draw === 'A')), B.assess(S.longevity.bloods.find(x => x.id === id && x.draw === 'A'), 'female')])) === readA);
  ok('the stage answer for the corrected sample is cleared: it was given for another date and is asked again', ST.stageAt(S, r.to) === null && ST.pendingStage(S).some(p => p.key === r.to) && ST.readFor(S, nb[0]).collection === 'unknown');
  ok('its fasting / training / illness / biotin answers stay with it', C.contextOf(S, ST.keyOf(nb[0]))?.fasted === 'yes');
  ok('only the corrected sample is waiting again', ST.pendingStage(S).length === 1);
  ok('the corrected sample still cannot drive the plan until she answers', nb.every(x => ST.readFor(S, x).drive === false));
  ok('trends show one HbA1c per sample, on the corrected day', B.trend(B.usableLog(S.longevity.bloods), 'hba1c').map(x => B.dayKey(x.at)).join() === '2026-03-10,2026-12-02');
  // bad corrections change nothing
  const snap = JSON.stringify(S.longevity);
  ok('a future date is refused and nothing changes', ST.correctCollectionDate(S, r.to, '2027-06-01', NOW).ok === false && JSON.stringify(S.longevity) === snap);
  ok('a malformed date is refused and nothing changes', ST.correctCollectionDate(S, r.to, '02/12/2026', NOW).ok === false && JSON.stringify(S.longevity) === snap);
  ok('an unknown sample is refused and nothing changes', ST.correctCollectionDate(S, 'd:nope', '2026-12-01', NOW).ok === false && JSON.stringify(S.longevity) === snap);
}
/* ---------- 5. Same input, same output ---------- */
{ const run = () => { const S = fresh(); ST.setStageAt(S, 'd:A', 'none', NOW); const r = ST.correctCollectionDate(S, 'd:B', '2026-12-02', NOW); return JSON.stringify([r, S.longevity, S.longevity.bloods.map(x => ST.readFor(S, x))]); };
  ok('the whole scenario gives the same result twice', run() === run()); }
/* ---------- 6. Blood, saliva, urine and home strips stay distinct ---------- */
{ const S = { profile: { sex: 'female' }, longevity: { bloods: [e('lh', 12, NOW - DAY, 'a', { cycleDay: 13 })] }, hormones: { strips: [{ date: '2026-12-19', kind: 'lh', result: 'positive' }] } };
  ok('a home LH strip is not a blood LH result and is stored elsewhere', S.longevity.bloods.length === 1 && !S.longevity.bloods.some(x => x.kind === 'lh') && JSON.stringify(S.hormones).includes('positive') && !('si' in S.hormones.strips[0]));
  ok('hormones-ui reads the stage through bloods-stage, and life stage only through lifestage.js', (() => { const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'); return /from '\.\/bloods-stage\.js'/.test(src('hormones-ui.js')) && /from '\.\/lifestage\.js'/.test(src('bloods-stage.js')) && !/healthFlags|food\?\.supp|\.pregnant\s*===/.test(src('bloods-stage.js')) && !/healthFlags\b.*pregnan|supp\?\.flags/.test(src('bloods-tests.js')); })());
}
console.log(fails ? `bloods2-stage: ${fails} FAILED of ${n}` : `bloods2-stage: all ${n} pass (${Intl.DateTimeFormat().resolvedOptions().timeZone})`); process.exit(fails ? 1 : 0);
