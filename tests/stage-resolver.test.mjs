// The one life-stage resolver, its rule register, the decision record and the live day card (QK female brief, 23 Dec 2026).
// Run: TZ=Asia/Dubai node tests/stage-resolver.test.mjs   (also TZ=Asia/Karachi). Synthetic people only.
import { readFileSync } from 'node:fs';
import * as SR from '../js/stage-resolver.js';
import * as SP from '../js/stage-plan.js';
import * as LC from '../js/lifestage-card.js';
import * as LS from '../js/lifestage.js';
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
const NOW = Date.parse('2026-12-23T09:00:00+04:00'), src = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const W = (picks, extra = {}) => { const S = { profile: { gender: 'woman', age: 30, goal: 'lose', ...extra }, food: { supp: { flags: [] } } }; if (picks) LC.applyCard(S, { picks, use: true }, NOW); return S; };

/* ---- the register ---- */
const reg = SR.register(), sheet = src('docs/clinical-review/life-stage.md'), rulesSrc = src('js/stage-rules.js');
ok('every rule has an id, a version, a tier, a rule text and a source', reg.length >= 20 && reg.every(r => /^LS-[A-Z0-9-]+$/.test(r.id) && r.version >= 1 && ['safer', 'prescriptive'].includes(r.tier) && r.rule.length > 20 && r.source.length > 5));
ok('rule ids are unique', new Set(reg.map(r => r.id)).size === reg.length);
ok('every evidence label is "guideline" or "J"', reg.every(r => ['guideline', 'J'].includes(r.evidence)));
ok('the review list is empty in code: nobody is named', /const REVIEWED = Object\.freeze\(\{\}\);/.test(rulesSrc));
ok('so no prescriptive rule is live, and every cautious rule is', reg.filter(r => r.tier === 'prescriptive').every(r => !SR.ruleLive(r.id) && !SR.ruleApproved(r.id) && /preview only/.test(r.status)) && reg.filter(r => r.tier === 'safer').every(r => SR.ruleLive(r.id)));
ok('every rule version has a sign-off sheet with blank reviewer lines', reg.every(r => sheet.includes(`### ${r.key}`)) && (sheet.match(/Reviewer name: _{10,}/g) || []).length === reg.length);
ok('the sheet names no reviewer and says it is unreviewed', /Nothing here has been reviewed by a clinician/.test(sheet) && !/Reviewer name: [A-Za-z]/.test(sheet));
ok('a cautious rule only blocks: no restriction key ever switches something on', Object.keys(SR.resolve(W(['pregnant']), { now: NOW }).restrictions).every(k => /^(no|urgentFirst|careLimit|moderateLoad|supplementsFoodOnly|avoidProducts|pauseCycleForecast)/.test(k)));

/* ---- resolve ---- */
const none = SR.resolve(W(null), { now: NOW });
ok('nothing declared: no restriction, no rule except the privacy one, not "known"', Object.values(none.restrictions).every(v => !v) && none.rules.join() === 'LS-PRIV-1' && none.known === false && none.generalCheck === true);
ok('a man with nothing declared: no general check either', SR.resolve({ profile: { gender: 'man', age: 30 } }, { now: NOW }).generalCheck === false);
const preg = SR.resolve(W(['pregnant']), { now: NOW });
ok('pregnant: the full set', ['urgentFirst', 'noCalorieCut', 'noWeightCountdown', 'noFastingPrompt', 'noMaxTest', 'moderateLoad', 'noSupine', 'noImpact', 'noAddedSets', 'supplementsFoodOnly', 'avoidProducts', 'noCycleTimedTest', 'pauseCycleForecast'].every(k => preg.restrictions[k]) && !preg.restrictions.noRun && !preg.restrictions.careLimit);
ok('pregnant: rules carry their versions in the record form', preg.rules.includes('LS-PREG-1') && SR.ruleKey('LS-PP-1') === 'LS-PP-1@2');
ok('every input says where it came from, under which permission, and that it is self-reported', preg.inputs.length === 1 && preg.inputs[0].sources.join() === 'health' && preg.inputs[0].permission === 'plan' && preg.inputs[0].reliability === 'self-reported');
const bf = SR.resolve(W(['breastfeeding']), { now: NOW });
ok('breastfeeding only: no cut, food first, no exercise block', bf.restrictions.noCalorieCut && bf.restrictions.supplementsFoodOnly && !bf.restrictions.noMaxTest && !bf.restrictions.noImpact && !bf.restrictions.noSupine);
const pp = SR.resolve(W(['postpartum']), { now: NOW });
ok('recovering: no run, no impact, no cut, no all-out test; supine is not blocked', pp.restrictions.noRun && pp.restrictions.noImpact && pp.restrictions.noCalorieCut && pp.restrictions.noMaxTest && !pp.restrictions.noSupine && !pp.restrictions.pauseCycleForecast);
const tr = SR.resolve(W(['trying']), { now: NOW });
ok('trying: food first and product care only; goals stay', tr.restrictions.supplementsFoodOnly && tr.restrictions.avoidProducts && !tr.restrictions.noCalorieCut && !tr.restrictions.noMaxTest);
for (const k of ['perimenopause', 'menopause', 'regular', 'irregular', 'noPeriods', 'unsure']) {
  const r = SR.resolve(W([k]), { now: NOW });
  ok(`${k}: no restriction at all (nothing is assumed from it)`, Object.values(r.restrictions).every(v => !v), r.restrictions);
}
ok('one plain sentence of reason, and when it is looked at again', /pregnant/.test(preg.reason) && preg.reason.split('. ').length <= 2 && /care team|pregnancy has ended/.test(preg.next));
ok('reasons never name a hormone, a phase or a number of weeks', [preg, pp, bf, tr].every(r => !/hormone|phase|week \d|\d+ weeks/i.test(r.reasons.join(' '))));
ok('same inputs, same hash; a different answer, a different hash', SR.resolve(W(['pregnant']), { now: NOW }).hash === preg.hash && pp.hash !== preg.hash && bf.hash !== none.hash);
ok('the clock alone never changes the hash', SR.resolve(W(['pregnant']), { now: NOW + 400 * 864e5 }).hash === preg.hash);
// Cycle and Skin as sources
{ const S = W(null); LS.setLifeStage(S.profile, 'cycle', { pregnant: true }, NOW); LS.setLifeStage(S.profile, 'skin', { pregnant: true }, NOW); const r = SR.resolve(S, { now: NOW });
  ok('two screens saying the same thing: one input, both sources listed', r.inputs.length === 1 && r.inputs[0].sources.join() === 'cycle,skin');
  LS.dropLifeStage(S.profile, 'cycle');
  ok('withdrawing one source leaves the other standing (her Skin answer is its own)', SR.resolve(S, { now: NOW }).restrictions.noCalorieCut === true && SR.resolve(S, { now: NOW }).inputs[0].sources.join() === 'skin'); }
{ const S = W(null); LC.applyCard(S, { picks: ['pregnant'], use: false }, NOW); const r = SR.resolve(S, { now: NOW });
  ok('declined: private only, no restriction, the general check is still asked', r.privateOnly && Object.values(r.restrictions).every(v => !v) && r.generalCheck && r.rules.includes('LS-PRIV-1')); }
{ const S = W(null); LC.applyNone(S, NOW); const r = SR.resolve(S, { now: NOW });
  ok('"None of these" is an answer: known, no general check, no restriction', r.known && !r.generalCheck && Object.values(r.restrictions).every(v => !v)); }

/* ---- the decision record ---- */
{ const S = W(null);
  ok('nothing declared: no record is kept', SR.record(S, NOW) === null && !S.profile.stageDecisions?.length);
  LC.applyCard(S, { picks: ['pregnant'], use: true }, NOW); const a = SR.record(S, NOW);
  ok('a change writes one record', !!a && S.profile.stageDecisions.length === 1 && a.added.includes('noCalorieCut') && a.lifted.length === 0);
  ok('the same state writes nothing more', SR.record(S, NOW + 1) === null && S.profile.stageDecisions.length === 1);
  LC.applyCard(S, { picks: ['breastfeeding'], use: true }, NOW + 2); const b = SR.record(S, NOW + 2);
  ok('a later change records what was added and what was lifted', b.lifted.includes('noSupine') && b.blocked.includes('noCalorieCut'));
  ok('a record keeps keys, sources, rule versions and one sentence: no date of hers, no free text, no week', Object.keys(b).sort().join() === 'added,at,blocked,hash,inputs,lifted,next,reason,rules,v' && !/due|birth|week|lmp/i.test(JSON.stringify(b.inputs)));
  for (let i = 0; i < 80; i++) { LC.applyCard(S, { picks: [i % 2 ? 'pregnant' : 'breastfeeding'], use: true }, NOW + 10 + i); SR.record(S, NOW + 10 + i); }
  ok('at most 30 records are kept', S.profile.stageDecisions.length === 30);
  ok('erasing removes them all', SR.eraseRecords(S) && !S.profile.stageDecisions); }

/* ---- the trace ---- */
{ const t = SR.trace(none, preg), names = t.map(x => x.dept);
  ok('the trace covers the thirteen departments the brief lists', ['Nutrition', 'Fasting and Ramadan', 'Training', 'Performance Lab', 'Rehab', 'Cycle', 'Bloods', 'Supplements', 'Skin and Hair', 'Home', 'Sleep', 'Mental health', 'Coach chat'].every(n => names.includes(n)));
  ok('it says what changed, what did not, and why', t.find(x => x.dept === 'Nutrition').changed && !t.find(x => x.dept === 'Sleep').changed && /nothing in your answers/.test(t.find(x => x.dept === 'Sleep').why) && /pregnant/.test(t.find(x => x.dept === 'Training').why));
  ok('no change, no trace of change', SR.trace(preg, preg).every(x => !x.changed)); }

/* ---- the live day card ---- */
const D = (S, o = {}) => SP.dayPlan(S, { day: '2026-12-23', now: NOW, session: { planned: true }, ...o });
ok('nothing declared or skipped: no card', D(W(null)) === null && D((() => { const S = W(null); LC.skipCard(S, NOW); return S; })()) === null);
{ const d = D(W(['pregnant']));
  ok('one action, one alternative, one reason, the paused list, the rule versions', d.action.text && d.alt.text && d.reason && d.paused.length && d.rules.includes('LS-PREG-1@1') && !d.urgent);
  ok('the feel question is asked once, and not after a morning check-in', d.ask === true && D(W(['pregnant']), { checkedIn: true }).ask === false);
  const S = W(['pregnant']); LC.setFeel(S, 'easier', '2026-12-23', NOW);
  ok('"I need an easier day": a shorter session, and the question is not asked again', /shorter/i.test(D(S).action.text) && D(S).ask === false);
  LC.setFeel(S, 'skip', '2026-12-23', NOW);
  ok('Skip on the feel question: nothing changes and it is not asked again today', D(S).ask === false && !/shorter/i.test(D(S).action.text)); }
ok('no planned session: a walk or rest, never a new workout', /walk/i.test(D(W(['pregnant']), { session: null }).action.text) && D(W(['pregnant']), { session: null }).action.act === null);
ok('the live card never adds load: no text asks for more', ['pregnant', 'postpartum', 'breastfeeding', 'trying', 'perimenopause', 'regular'].every(k => !/add|extra|more sets|harder|push/i.test(JSON.stringify([D(W([k])).action, D(W([k])).alt]))));
ok('breastfeeding with no session planned does not ask how she feels (nothing would change)', D(W(['breastfeeding']), { session: null }).ask === false);
ok('the live card is built from cautious rules only', ['pregnant', 'postpartum', 'breastfeeding', 'perimenopause'].every(k => D(W([k])).rules.every(key => SR.ruleLive(key.split('@')[0]))));
ok('the live plan file draws nothing from the previews', !/previewWeek\(|nextWeek\(|PATHS\[/.test(src('js/stage-plan.js').replace(/\/\/[^\n]*/g, '').replace(/export \{[^}]*\} from[^\n]*/g, '')) && !/stage-preview|previewWeek|nextWeek\(/.test(src('js/lifestage-card-ui.js') + src('js/app.js')));
{ const w = SP.previewWeek('prenatal', { weekBand: 'unknown' });
  ok('preview: an unknown week uses the middle template and says so', w.key === 't2' && /week unknown/.test(w.trace[0].effect));
  ok('preview: a care-team limit overrides every day', SP.previewWeek('postnatal', { step: 'strength', careLimit: true }).days.every(d => /care team/.test(d.main)));
  ok('preview: easier days twice or more make one strength day easier, undoable', SP.nextWeek(SP.previewWeek('postnatal', { step: 'strength' }), { easierDays: 2 }).days.some(d => (d.notes || []).some(n => /undo/.test(n))));
  ok('preview: unknown kind returns nothing', SP.previewWeek('other') === null && SP.nextWeek(null) === null); }

/* ---- 27 Dec 2026: the question before an all-out test. OK must read as "yes, go"; Cancel or closing the box must skip ---- */
for (const tap of [true, false]) {
  let asked = ''; globalThis.confirm = t => { asked = t; return tap; };
  const ui = await import('../js/lifestage-card-ui.js?tap=' + tap), S = { profile: { gender: 'woman', age: 30 } };
  ui.initLifeCard({ S: () => S, persist() {}, toast() {}, changed() {} });
  const r = ui.generalCheck();
  ok(`all-out question: ${tap ? 'OK starts the test' : 'Cancel skips it'}`, r.ok === tap, r);
  ok('all-out question: OK is labelled Yes, Cancel is labelled No, and pregnancy, birth and a doctor are named', /OK: Yes, .*Cancel: No, skip it/s.test(asked) && /pregnant/.test(asked) && /gave birth/.test(asked) && /doctor/.test(asked) && !/reason to hold back/.test(asked), asked);
  const again = ui.generalCheck(); ok('all-out question: the same answer holds for the day', again.ok === tap, again);
}

console.log(`stage-resolver (${process.env.TZ || 'no TZ'}): ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
