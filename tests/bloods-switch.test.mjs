// Blood results change the plan (js/bloods-switch.js, 27 Dec 2026): each rule, each gate, undo, and "one edit turns it
// all off". Made-up results only. Run: TZ=Asia/Dubai node tests/bloods-switch.test.mjs
import fs from 'node:fs';
import * as BP from '../js/bloodsplan.js';
import * as RP from '../js/bloods-report-plan.js';
import * as B from '../js/bloods.js';
import * as SW from '../js/bloods-switch.js';
import * as OFFP from './helpers/bloods-off.mjs';
import { RULES, RULE, RULE_REVIEW, ruleApproved } from '../js/bloods-rules.js';
import { GUARDS } from '../js/bloods-guards.js';
import { DISCUSS } from '../js/bloods-tests.js';
import { setContext } from '../js/bloods-context.js';
import { reportPlanHTML } from '../js/bloods-report-plan-ui.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== undefined ? ' — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const src = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const DAY = 864e5, NOW = Date.now(), AT = NOW - 3 * DAY;
const e = (id, si, x = {}) => ({ id, si, unit: B.marker(id).units[0], value: si, at: AT, draw: 's1', confirmed: true, via: 'typed', ...x });
const OUT = { hb: e('hb', 110, { lo: 120, hi: 150 }), vitd: e('vitd', 40, { lo: 50, hi: 250 }), b12: e('b12', 120, { lo: 148, hi: 664 }), hba1c: e('hba1c', 6.8, { hi: 6.4 }),
  glucose: e('glucose', 7.5, { lo: 3.9, hi: 6.9 }), ldl: e('ldl', 4.2, { hi: 3.4 }), hdl: e('hdl', 0.9, { lo: 1.3 }), tg: e('tg', 2.4, { hi: 1.7 }), crp: e('hscrp', 5, { hi: 3 }), omega3: e('omega3', 3, { lo: 4 }) };
const NONE = { food: { supp: { confirmedNone: true, flags: [] } } };
/** One made-up member: results in, questions answered, update, accept everything. */
function member(rows, { profile = {}, food = NONE.food, answers = { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no' }, accept = true, extra = {} } = {}) {
  const S = { profile: { sex: 'female', age: 35, ...profile }, longevity: { bloods: rows.map(r => ({ ...r })) }, food: structuredClone(food), ...extra };
  if (answers) setContext(S, 'd:s1', answers, NOW);
  BP.update(S, NOW); if (accept) BP.decide(S, 'accept', null, {}, NOW); return S;
}
const acts = S => BP.applied(S.bloodPlan).filter(c => c.area !== 'nudge').map(c => c.key).sort();
const saved = S => Object.values(S.bloodPlan.changes).filter(c => c.area !== 'nudge').map(c => c.key).sort();

/* 1. What the switch says, and does not say */
ok('it is on, with only the owner\'s statement and its date', SW.isOn() && JSON.stringify(SW.BLOOD_PLAN_SWITCH) === JSON.stringify({ on: true, statement: 'QK states signed pages are held offline', stated: '2026-12-27' }));
ok('the clinical register is still empty and no rule counts as reviewed', RULES.every(r => !ruleApproved(r.id) && RULE_REVIEW[r.id].by === null) && /REVIEWED = Object\.freeze\(\{ \/\*[^*]*\*\/ \}\)/.test(src('../js/bloods-rules.js')));
ok('points about which test to ask for did not switch on with it', DISCUSS.every(d => !ruleApproved(d.id)));

/* 2. Each rule: exactly these ideas join the plan */
const EXPECT = { hb: ['lighterDay', 'watchFatigue'], vitd: ['daylight', 'vitDFoods'], b12: ['b12Foods'], hba1c: ['easyCardio', 'fibreFoods', 'lessSugar', 'walkAfterMeals'], glucose: ['easyCardio', 'fibreFoods', 'lessSugar', 'walkAfterMeals'],
  ldl: ['easyCardio', 'fibreFoods', 'lessFried'], hdl: ['oilyFish'], tg: ['easyCardio', 'lessSugar', 'oilyFish', 'walkAfterMeals'], crp: [], omega3: ['oilyFish'] };
for (const [id, want] of Object.entries(EXPECT)) {
  const S = member([OUT[id]]);
  ok(`${id}: the plan gets ${want.join(', ') || 'nothing'}`, JSON.stringify(acts(S)) === JSON.stringify(want.map(a => `${id}:${a}`).sort()), acts(S));
  ok(`${id}: an idea left off is not even suggested`, saved(S).every(k => !SW.leftOff(...k.split(':'))), saved(S));
  ok(`${id}: each change carries its reason, and Undo takes it out for this result`, BP.applied(S.bloodPlan).every(c => c.why && c.why.length < 140) && (acts(S)[0] ? BP.undo(S, acts(S)[0]) && (BP.update(S, NOW), acts(S).length === want.length - 1) : true));
  for (const a of want) { const k = `${id}:${a}`, s = RP.PAIR_SOURCES[k] || RP.ACTION_INFO[a].source; ok(`${k}: has a paper or a judgement label`, (s.basis === 'P' && /PMID \d+/.test(s.ref)) || (s.basis === 'J' && /judgement/i.test(s.text)), s); }
}
ok('every left-off entry names a real rule and action, with a reason', Object.entries(SW.LEFT_OFF).every(([k, why]) => { const [r, a] = k.split(':'); return RULE[r] && (!a || [...(RULE[r].low?.out || []), ...(RULE[r].high?.out || [])].some(x => x.id === a)) && /PMID \d+/.test(why); }));
ok('doctor-only results change nothing', acts(member([e('tsh', 6, { lo: 0.4, hi: 4 }), e('alt', 80, { hi: 41 }), e('testo', 5, { lo: 8, hi: 30 }), e('ferritin', 8, { lo: 13, hi: 150 })], { profile: { sex: 'male' } })).length === 0);

ok('the fibre idea cites blood-sugar trials for sugar results, not cholesterol ones', ['hba1c', 'glucose'].every(r => /32142510/.test(RP.PAIR_SOURCES[`${r}:fibreFoods`].ref)));

/* 3. The member decides */
{
  const S = member([OUT.hba1c], { accept: false });
  ok('nothing joins the plan before the member says yes', acts(S).length === 0 && BP.preview(S).infoOnly === false && BP.preview(S).count === 4);
  BP.decide(S, 'decline', null, {}, NOW); BP.update(S, NOW); ok('"No thanks" stays no for the same result', acts(S).length === 0 && !BP.preview(S));
}
{ // switching on: a lighter day kept as a note is offered again, not lost, while old ferritin ideas are retired
  const S = member([OUT.hb]); Object.assign(S.bloodPlan, { changes: {}, markers: {} }); OFFP.update(S, NOW); BP.decide(S, 'accept', null, {}, NOW); for (const c of Object.values(S.bloodPlan.changes)) delete c.agreed;
  S.bloodPlan.changes['ferritin:lighterDay'] = { rule: 'ferritin', key: 'ferritin:lighterDay' }; BP.update(S, NOW);
  ok('a lighter day kept as a note is offered again, not lost', !!S.bloodPlan.changes['hb:lighterDay']?.pending && !S.bloodPlan.changes['ferritin:lighterDay']);
}
{ // ideas kept as notes while the switch was off are asked again, never turned into changes
  const S = { profile: { sex: 'female', age: 35 }, longevity: { bloods: [{ ...OUT.vitd }] }, ...structuredClone(NONE) };
  OFFP.update(S, NOW); BP.decide(S, 'accept', null, {}, NOW); for (const c of Object.values(S.bloodPlan.changes)) delete c.agreed;
  ok('an old "note" does not act, even before the next update', acts(S).length === 0);
  BP.update(S, NOW); ok('it is offered again', acts(S).length === 0 && BP.pendingChanges(S.bloodPlan).length === 2);
  BP.decide(S, 'accept', null, {}, NOW); BP.update(S, NOW); ok('and joins once agreed', acts(S).length === 2);
}

/* 4. People: conditions, life stage, age, medicines */
const ALL = Object.values(OUT).filter(x => !['hb'].includes(x.id)), foodOf = xs => xs.filter(k => ['lessSugar', 'fibreFoods', 'lessFried', 'oilyFish', 'vitDFoods', 'b12Foods'].includes(k.split(':')[1]));
const has = (o, food) => acts(member(ALL, { ...o, ...(food ? { food } : {}) }));
const base = has({});
ok('fixture: a member with nothing declared gets changes', base.length >= 14, base);
for (const f of ['pregnant', 'breastfeeding']) ok(`${f}: nothing changes`, has({ profile: { healthFlags: [f] } }).length === 0, has({ profile: { healthFlags: [f] } }));
ok('under 18: no food, no preview', (() => { const S = member(ALL, { profile: { age: 16 } }); return BP.foodBias(S).prefer.size === 0 && BP.preview(S) === null; })());
for (const f of ['kidney', 'liver', 'warfarin']) ok(`${f}: no food change`, foodOf(has({ profile: { healthFlags: [f] } })).length === 0);
ok('an unseen kidney result: no food change', foodOf(acts(member([...ALL, e('egfr', 50, { lo: 60 })]))).length === 0);
for (const f of ['heart', 'bpMeds']) ok(`${f}: no new cardio`, !has({ profile: { healthFlags: [f] } }).some(k => /easyCardio/.test(k)));
for (const f of ['diabetes', 'insulin', 'sulfonylurea', 'meds']) ok(`${f}: no sugar, walk or cardio change from HbA1c, glucose or triglycerides`, !has({ profile: { healthFlags: [f] } }).some(k => /^(hba1c|glucose|tg):/.test(k)), has({ profile: { healthFlags: [f] } }));
ok('gout: no fish, meat or kaleji', !has({ profile: { healthFlags: ['gout'] } }).some(k => /oilyFish|b12Foods|vitDFoods/.test(k)));
for (const f of ['ibs', 'coeliac', 'gut']) ok(`${f}: no extra oats and beans`, !has({ profile: { healthFlags: [f] } }).some(k => /fibreFoods/.test(k)));
ok('an eating disorder on record: no "eat less" idea', !has({ profile: { healthFlags: ['eatingDisorder'] } }).some(k => /less(Sugar|Fried)/.test(k)));
ok('regular medicine: no "more sun"', !has({ profile: { healthFlags: ['meds'] } }).some(k => /daylight/.test(k)));
ok('health questions not answered: only the careful changes', (() => { const S = member([...ALL, OUT.hb], { food: {} }); return acts(S).length === 2 && acts(S).every(k => BP.CAREFUL.includes(k.split(':')[1])); })(), acts(member([...ALL, OUT.hb], { food: {} })));
{ const S = member([OUT.ldl]); S.profile.healthFlags = ['kidney']; ok('a condition added later stops food changes at once, before any update', BP.foodBias(S).prefer.size === 0); }
{ const S = member([OUT.ldl]); const n = () => (BP.holdNow(S), BP.applied(S.bloodPlan)).filter(c => c.area === 'training').length; const was = n(); S.profile.healthFlags = ['heart']; ok('…and new cardio at once too, before any update', was === 1 && n() === 0); }
ok('every holding guard only ever takes changes away', GUARDS.filter(g => g.hold).every(g => g.flags.every(f => has({ profile: { healthFlags: [f] } }).every(k => base.includes(k)))));

/* 5. Results: old, no range, wrong unit, unanswered, disagreeing */
ok('over a year old: nothing', acts(member([{ ...OUT.ldl, at: NOW - 400 * DAY }])).length === 0);
ok('no lab range: nothing', acts(member([e('ldl', 4.2)])).length === 0);
for (const [id, v, r] of [['ldl', 160, { hi: 130 }], ['glucose', 126, { hi: 99 }], ['tg', 210, { hi: 150 }], ['hba1c', 51, { hi: 47 }], ['hb', 11, { lo: 12, hi: 15 }]]) ok(`${id} ${v} saved in the wrong unit: no change`, acts(member([e(id, v, r)])).length === 0, acts(member([e(id, v, r)])));
ok('sample questions unanswered: sugar and triglycerides wait', acts(member([OUT.glucose, OUT.tg], { answers: null })).length === 0);
ok('not a fasting sample: glucose waits', acts(member([OUT.glucose], { answers: { fasted: 'no', training: 'no', ill: 'no', biotin: 'no' } })).length === 0);
ok('HbA1c high, fasting glucose inside its range: both wait', acts(member([OUT.hba1c, e('glucose', 5, { lo: 3.9, hi: 6.9 })])).length === 0);
ok('…and the other way round', acts(member([OUT.glucose, e('hba1c', 5.2, { hi: 6.4 })])).length === 0);
ok('…both high: both act', acts(member([OUT.glucose, OUT.hba1c])).length === 8);
ok('…months apart is not a disagreement', acts(member([OUT.hba1c, e('glucose', 5, { lo: 3.9, hi: 6.9, at: NOW - 90 * DAY, draw: 's0' })])).length === 4);
ok('low haemoglobin with a high HbA1c: HbA1c waits', !acts(member([OUT.hba1c, OUT.hb])).some(k => /^hba1c/.test(k)));
ok('two different values for one sample: neither acts', acts(member([OUT.ldl, { ...OUT.ldl, si: 2.1, value: 2.1 }])).length === 0);
ok('a "less than" result is not read as high', acts(member([{ ...OUT.ldl, q: '<' }])).length === 0);
{ const S = member([OUT.vitd]); S.longevity.bloods.push(e('vitd', 90, { lo: 50, hi: 250, at: NOW - DAY, draw: 's2' })); BP.update(S, NOW); ok('back in range: the changes come out', acts(S).length === 0); }

/* 6. Urgent results still stop the plan */
{
  const S = member([OUT.ldl, OUT.hb, e('k', 7.2, { lo: 3.5, hi: 5.1 })]);
  ok('an open urgent result: only the lighter day and the tiredness line stay', JSON.stringify(acts(S)) === JSON.stringify(['hb:lighterDay', 'hb:watchFatigue']) && BP.holdActive(S.bloodPlan), acts(S));
  ok('no added sets', BP.adjust({ setDelta: 1, load: 1 }, S.bloodPlan).setDelta === 0);
  const U = member([e('glucose', 25, { lo: 3.9, hi: 6.9 })]); ok('an urgent sugar result: see a doctor, no idea', acts(U).length === 0 && RP.reportPlan(U, NOW).items[0].kind === 'urgent');
}

/* 7. What the screen says */
{
  const S = member([OUT.ldl]), P = RP.reportPlan(S, NOW), html = reportPlanHTML(S, NOW);
  ok('the card says "In your plan"', P.items[0].levers.food.every(x => x.status === 'plan') && /In your plan/.test(html));
  ok('no claim about a review or a clinician\'s name, and no left-off idea', !/reviewed|signed off|approved/i.test(html.replace(/<[^>]+>/g, ' ')) && !/Oily fish/.test(html));
  const K = member([OUT.ldl], { profile: { healthFlags: ['kidney'] }, accept: false }), it = BP.preview(K).groups.flatMap(g => g.items);
  ok('a change that waits says why in one line, and is not offered as a change', it.filter(i => /ghee|oats/i.test(i.text)).every(i => i.infoOnly && i.waits.length === 1) && it.find(i => i.action === 'easyCardio').infoOnly === false);
  const banned = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
  ok('no banned words in the new lines', ![...Object.values(BP.WAITS), ...GUARDS.map(g => g.text), BP.PLAN_LINE.text, RP.CHOICE_LINE].some(t => banned.test(t)));
}

/* 8. One edit turns it all off */
{
  const S = member(ALL); ok('switch off: an agreed plan stops acting at once', acts(S).length > 0 && OFFP.applied(S.bloodPlan).length === 0 && OFFP.foodBias(S).prefer.size === 0 && OFFP.todayNotes(S.bloodPlan).length === 0);
  ok('switch off: no rule and no action is allowed', RULES.every(r => Object.keys(RP.ACTION_INFO).every(a => !SW.switchAllows(r.id, a, OFFP.OFF))));
  const files = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js')), body = Object.fromEntries(files.map(f => [f, src(`../js/${f}`)]));
  ok('only the switch file holds the setting', files.filter(f => /BLOOD_PLAN_SWITCH = /.test(body[f])).join() === 'bloods-switch.js');
  ok('no screen passes its own switch', files.filter(f => !['bloods-switch.js', 'bloodsplan.js', 'bloods-report-plan.js'].includes(f)).every(f => !/\bsw:|allowedBy\(|switchAllows\(/.test(body[f]) || f === 'sw.js'), files.filter(f => /allowedBy\(|switchAllows\(/.test(body[f])));
}
console.log(`bloods-switch: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
