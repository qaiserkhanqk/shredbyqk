// "Signatures alone switch the blood rules on" (build 2, item 8; 23 Dec 2026).
// The proof uses a test-only reviewer stub (tests/helpers/reviewer-stub.mjs). The real register in js/bloods-rules.js is
// never touched: this file checks that too, before and after. Run: node tests/bloods-signature.test.mjs
// 27 Dec 2026, deliberate: blood results may now change the plan (js/bloods-switch.js). This file keeps testing the switched-off
// app through tests/helpers/bloods-off.mjs, with every assertion unchanged. The switched-on app: tests/bloods-switch.test.mjs.
import fs from 'node:fs';
import * as B from '../js/bloods.js';
import * as BP from './helpers/bloods-off.mjs';
import { RPOFF as RP } from './helpers/bloods-off.mjs';
import { RULES, RULE, RULE_REVIEW, ruleApproved, reviewTable, approvedIn } from '../js/bloods-rules.js';
import { LEVER_OF, GUARDS } from '../js/bloods-guards.js';
import { setContext } from '../js/bloods-context.js';
import { reportPlanHTML } from '../js/bloods-report-plan-ui.js';
import { STUB_MARK, stubRegister } from './helpers/reviewer-stub.mjs';
let fails = 0; const ok = (n, c, d = '') => { if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 20, 9).getTime(), AT = NOW - 3 * DAY;
const e = (id, si, x = {}) => ({ id, si, unit: B.marker(id).units[0], value: si, at: AT, draw: 'sig1', confirmed: true, via: 'typed', ...x });
// One made-up result outside its lab range (and short of "urgent") for every rule that can change the plan.
const OUT = { hb: e('hb', 110, { lo: 120, hi: 150 }), vitd: e('vitd', 40, { lo: 50, hi: 250 }), b12: e('b12', 120, { lo: 148, hi: 664 }), hba1c: e('hba1c', 6.8, { hi: 6.4 }),
  glucose: e('glucose', 7.5, { lo: 3.9, hi: 6.9 }), ldl: e('ldl', 4.2, { hi: 3.4 }), hdl: e('hdl', 0.9, { lo: 1.3 }), tg: e('tg', 2.4, { hi: 1.7 }), crp: e('hscrp', 5, { hi: 3 }), omega3: e('omega3', 3, { lo: 4 }) };
const PLAN_RULES = RULES.filter(r => !r.privateReview && (r.low?.out?.length || r.high?.out?.length) && !r.men);
const fresh = (extra = {}) => { const S = { profile: { sex: 'female' }, longevity: { bloods: Object.values(OUT).map(x => ({ ...x })) }, food: { supp: { confirmedNone: true, flags: [] } }, ...extra };
  setContext(S, 'd:sig1', { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no' }, NOW); BP.update(S, NOW); BP.decide(S, 'accept', null, {}, NOW); return S; };
const LIB = { cardio10: { hold: 600 }, cardio20: { hold: 1200 }, squat: {}, press: {}, row: {}, curl: {} }, ITEMS = [['squat', 4, '5', 120], ['press', 4, '5', 120], ['row', 3, '8', 90], ['curl', 3, '10', 60]];
const sideOf = r => (r.low?.out?.length ? 'low' : 'high'), actsOf = r => r[sideOf(r)].out.filter(a => a.area !== 'nudge');
const nonNudge = xs => xs.filter(c => c.area !== 'nudge');
const src = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');

/* ---- 0. the fixture covers every plan rule ---- */
ok('a made-up out-of-range result exists for every rule that can change the plan', PLAN_RULES.every(r => OUT[r.id]) && PLAN_RULES.length === 10, PLAN_RULES.map(r => r.id));

/* ---- 1. today: the real register is empty and nothing reaches the plan ---- */
const realBefore = JSON.stringify(RULE_REVIEW);
{ const S = fresh(), P = RP.reportPlan(S, NOW);
  ok('real register: every rule is "not-reviewed", with no name and no date', RULES.every(r => RULE_REVIEW[r.id].status === 'not-reviewed' && RULE_REVIEW[r.id].by === null && RULE_REVIEW[r.id].on === null && !ruleApproved(r.id)));
  ok('real register: the card lists all ten results', PLAN_RULES.every(r => P.items.some(i => i.rule === r.id && i.kind === 'plan')), P.items.map(i => `${i.rule}:${i.kind}`));
  ok('real register: every idea is "Idea to discuss"; none is "In your plan"', P.items.flatMap(i => Object.values(i.levers).flat()).every(x => x.status === 'note') && P.items.every(i => /Waiting for clinical review/.test(i.review.text)) && P.allReviewed === false);
  ok('real register: accepted changes change nothing (no session, meal or note)', nonNudge(BP.applied(S.bloodPlan)).length === 0 && BP.foodBias(S).prefer.size === 0 && BP.todayNotes(S.bloodPlan).length === 0 && [0, 1, 2, 3].every(d => !BP.forSession(ITEMS, S.bloodPlan, LIB, { dayIndex: d, planLen: 4 }).lighter && !BP.forSession(ITEMS, S.bloodPlan, LIB, { dayIndex: d, planLen: 4 }).cardio));
}

/* ---- 2. the card is complete: nothing but a signature is missing ---- */
{ const S = fresh(), P = RP.reportPlan(S, NOW);
  for (const r of PLAN_RULES) {
    const i = P.items.find(x => x.rule === r.id), levers = Object.values(i.levers).flat(), want = actsOf(r).map(a => a.id).sort();
    ok(`${r.id}: every action of the rule is on the card, each with a lever, a why, a source and a status`, JSON.stringify(levers.map(x => x.id).sort()) === JSON.stringify(want) && levers.every(x => LEVER_OF[x.id] && x.why && x.source && ['P', 'J'].includes(x.basis) && x.text), { got: levers.map(x => x.id), want });
    ok(`${r.id}: result line, doctor line, re-test date, range source and review status are all present`, i.result && i.doctor.length > 0 && /Re-test .* \(\d+ weeks after the sample\)/.test(i.retest.text) && i.sources.range?.text && i.review.text);
  }
  ok('every rule id has a row a clinician can sign', RP.reviewRows().length >= RULES.length && RULES.every(r => RP.reviewRows().some(x => x.id === r.id || x.id.startsWith(r.id + '.'))));
}

/* ---- 3. a signature, and only a signature, switches a rule on (one rule at a time) ---- */
for (const r of PLAN_RULES) {
  const S = fresh(), table = reviewTable(stubRegister([r.id])), approved = approvedIn(table), mine = nonNudge(BP.applied(S.bloodPlan, approved)), want = actsOf(r);
  ok(`${r.id}: signed → exactly this rule's ${want.length} changes join the plan, no other rule's`, mine.length === want.length && mine.every(c => c.rule === r.id), mine.map(c => c.key));
  const P = RP.reportPlan(S, NOW, { review: table }), i = P.items.find(x => x.rule === r.id), others = P.items.filter(x => x.rule !== r.id);
  ok(`${r.id}: its ideas read "In your plan" with the reviewer line; the others stay ideas`, Object.values(i.levers).flat().every(x => x.status === 'plan') && i.review.approved && i.review.text.includes(STUB_MARK) && others.every(o => Object.values(o.levers).flat().every(x => x.status === 'note') && !o.review.approved));
  if (want.some(a => a.area === 'food')) { const b = BP.foodBias(S, { approved }); ok(`${r.id}: signed → the meal plan order changes (food)`, b.prefer.size + b.less.size > 0, [...b.prefer, ...b.less]); }
  if (want.some(a => a.area === 'training')) { const days = [0, 1, 2, 3].map(d => BP.forSession(ITEMS, S.bloodPlan, LIB, { approved, dayIndex: d, planLen: 4, have: ['bodyweight', 'dumbbell', 'barbell'] })); ok(`${r.id}: signed → a coming session changes (training)`, days.some(x => x.lighter || x.cardio || x.notes.length), days.map(x => [x.lighter, x.cardio, x.notes.length])); }
  if (want.some(a => a.area === 'recovery')) ok(`${r.id}: signed → a recovery line shows on the day`, BP.todayNotes(S.bloodPlan, approved).length > 0);
  ok(`${r.id}: the plan preview stops calling it "for information"`, (() => { const T = { profile: { sex: 'female' }, longevity: { bloods: [{ ...OUT[r.id] }] } }; setContext(T, 'd:sig1', { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no' }, NOW); BP.update(T, NOW); const a = BP.preview(T), b = BP.preview(T, { approved }); return !!a && a.groups.flatMap(g => g.items).every(x => x.infoOnly) && b.groups.flatMap(g => g.items).every(x => !x.infoOnly); })());
}
{ const S = fresh(), all = reviewTable(stubRegister(PLAN_RULES.map(r => r.id))), P = RP.reportPlan(S, NOW, { review: all });
  ok('all ten signed: the whole card is in the plan and the "once a clinician has reviewed" line can go', P.allReviewed === true && P.items.filter(i => i.kind === 'plan').flatMap(i => Object.values(i.levers).flat()).every(x => x.status === 'plan'));
  ok('all ten signed: the count of applied changes equals every action of every rule', nonNudge(BP.applied(S.bloodPlan, approvedIn(all))).length === PLAN_RULES.reduce((t, r) => t + actsOf(r).length, 0));
}

/* ---- 4. what does NOT count as a signature ---- */
{ const half = (rec) => approvedIn(reviewTable({ vitd: rec }))('vitd');
  ok('a record with no name is not a review', !half({ on: '2027-01-15' }) && !half({ by: '', on: '2027-01-15' }) && !half({ by: '   ', on: '2027-01-15' }));
  ok('a record with no date, or a date that is not a date, is not a review', !half({ by: STUB_MARK }) && !half({ by: STUB_MARK, on: 'soon' }) && !half({ by: STUB_MARK, on: 20270115 }));
  ok('a name and a date is', half({ by: STUB_MARK, on: '2027-01-15' }));
  ok('a record for a rule that does not exist changes nothing', Object.keys(reviewTable({ nosuchrule: { by: STUB_MARK, on: '2027-01-15' } })).length === RULES.length && !approvedIn(reviewTable({ nosuchrule: { by: STUB_MARK, on: '2027-01-15' } }))('nosuchrule'));
  ok('no register, or nonsense, means nothing is approved', [undefined, null, 'x', 7, []].every(reg => RULES.every(r => reviewTable(reg)[r.id].status === 'not-reviewed')));
  ok('the table is frozen: a review cannot be edited in afterwards', (() => { const t = reviewTable(stubRegister(['vitd'])); try { t.hb = { status: 'approved' }; t.vitd.status = 'x'; } catch {} return Object.isFrozen(t) && t.hb.status === 'not-reviewed' && t.vitd.status === 'approved'; })());
}

/* ---- 5. stored data and app state cannot stand in for a signature ---- */
{ const S = fresh();
  for (const c of Object.values(S.bloodPlan.changes)) { c.approved = true; c.reviewed = true; c.status = 'approved'; }
  S.bloodPlan.approved = true; S.bloodPlan.REVIEWED = stubRegister(['vitd']); S.longevity.REVIEWED = { vitd: { by: 'x', on: '2027-01-01' } }; S.RULE_REVIEW = { vitd: { status: 'approved' } };
  ok('flags written into the saved state approve nothing', nonNudge(BP.applied(S.bloodPlan)).length === 0 && RP.reportPlan(S, NOW).items.every(i => !i.review.approved));
  const fromStorage = JSON.parse(JSON.stringify(reviewTable(stubRegister(PLAN_RULES.map(r => r.id)))));
  ok('a review table read back from storage (a plain object) is ignored by the card', RP.reportPlan(S, NOW, { review: fromStorage }).items.every(i => !i.review.approved));
  ok('a non-function "approved" (as stored data would be) is ignored by sessions and the preview', !BP.forSession(ITEMS, S.bloodPlan, LIB, { approved: true, dayIndex: 0, planLen: 4 }).lighter && [0, 1, 2, 3].every(d => !BP.forSession(ITEMS, S.bloodPlan, LIB, { approved: 'yes', dayIndex: d, planLen: 4 }).cardio) && (BP.preview(S, { approved: true }) === null || BP.preview(S, { approved: true }).groups.flatMap(g => g.items).every(x => x.infoOnly)));
}

/* ---- 6. safety lines do not depend on, and are not loosened by, a signature ---- */
{ const all = reviewTable(stubRegister(RULES.map(r => r.id))), approved = approvedIn(all);
  const P1 = RP.reportPlan({ profile: { sex: 'female' }, longevity: { bloods: [e('glucose', 12, { lo: 3.9, hi: 6.9 })] } }, NOW, { review: all });
  ok('urgent result, every rule signed: still "see your doctor soon" and no ideas', P1.items[0].kind === 'urgent' && Object.values(P1.items[0].levers).flat().length === 0);
  const P2 = RP.reportPlan({ profile: { sex: 'female' }, longevity: { bloods: [e('tsh', 6, { lo: 0.27, hi: 4.2 }), e('alt', 80, { hi: 41 }), e('ferritin', 8, { lo: 13, hi: 150 })] } }, NOW, { review: all });
  ok('thyroid and liver, signed: still doctor only; ferritin still makes no suggestion', P2.items.every(i => i.kind === 'doctor' && Object.values(i.levers).flat().length === 0) && !P2.items.some(i => i.rule === 'ferritin'));
  const P3 = RP.reportPlan({ profile: { sex: 'female' }, longevity: { bloods: [e('vitd', 40)] } }, NOW, { review: all });
  ok('no lab range printed, signed: still no suggestion', P3.items.length === 0 && P3.waiting.some(w => w.rule === 'vitd'));
  const Sp = fresh({ profile: { sex: 'female', healthFlags: ['pregnant'] } });
  const flagged = GUARDS.find(g => g.id === 'g-pregnant') && RP.reportPlan(Sp, NOW, { review: all }).declared.length > 0;
  if (flagged) ok('pregnant, every rule signed: every idea still waits behind "ask first" and none reaches the plan', RP.reportPlan(Sp, NOW, { review: all }).items.filter(i => i.kind === 'plan').flatMap(i => Object.values(i.levers).flat()).every(x => x.status === 'ask') && nonNudge(BP.applied(Sp.bloodPlan, approved)).length === 0);
  else ok('pregnant guard: fixture could not declare the condition (check health-profile)', false);
  const Sn = { profile: { sex: 'female' }, longevity: { bloods: [e('glucose', 7.5, { lo: 3.9, hi: 6.9 })] } }; BP.update(Sn, NOW); BP.decide(Sn, 'accept', null, {}, NOW);
  ok('sample questions not answered, glucose signed: the change still waits', nonNudge(BP.applied(Sn.bloodPlan, approved)).length === 0);
}

/* ---- 7. the real register was never touched, and the stub cannot leak into the app ---- */
{ const rules = src('../js/bloods-rules.js'), lit = /const REVIEWED = Object\.freeze\(\{([\s\S]*?)\}\);/.exec(rules);
  ok('js/bloods-rules.js: REVIEWED holds only a comment (no entry)', !!lit && lit[1].replace(/\/\*[\s\S]*?\*\//g, '').trim() === '', lit && lit[1]);
  ok('the real review table is the same after this test as before', JSON.stringify(RULE_REVIEW) === realBefore && RULES.every(r => !ruleApproved(r.id)));
  const files = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js')), body = Object.fromEntries(files.map(f => [f, src(`../js/${f}`)]));
  ok('nothing under js/ imports from tests/ or names the stub', files.every(f => !/from\s+['"][^'"]*tests\//.test(body[f]) && !body[f].includes(STUB_MARK) && !/reviewer-stub/.test(body[f])));
  ok('only js/bloods-rules.js builds a review table', files.filter(f => /reviewTable\(|approvedIn\(/.test(body[f])).join() === 'bloods-rules.js', files.filter(f => /reviewTable\(|approvedIn\(/.test(body[f])));
  const calls = /\b(?:BP\.)?(?:foodBias|forSession|todayNotes|applied|notesOnly|preview|reportPlan|reportPlanHTML)\(([^\n]*)/g, bad = [];
  for (const f of files.filter(x => !['bloodsplan.js', 'bloods-report-plan.js', 'bloods-rules.js'].includes(x))) { let m; while ((m = calls.exec(body[f]))) if (/\bapproved\b|\breview\s*:|RULE_REVIEW/.test(m[1])) bad.push(`${f}: ${m[0].slice(0, 80)}`); }
  ok('no app call passes its own "approved" or "review" to the plan functions', bad.length === 0, bad);
  ok('the member-facing card never shows the stub', !reportPlanHTML(fresh(), NOW).includes(STUB_MARK));
  const docs = ['../docs/clinical-review/bloods.md'].map(src).join('\n');
  ok('the sign-off sheet has no reviewer filled in and does not name the stub', !docs.includes(STUB_MARK) && !/Reviewed by:\s*[A-Za-z]/.test(docs));
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
