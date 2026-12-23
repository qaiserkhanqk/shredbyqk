// No automatic test list from sex, age or a goal; clinician-requested tests and "worth discussing" points; the optional
// "What should I bring?" checklist (female brief, Layer 2, 23 Dec 2026). Synthetic data only.
// Run: node tests/bloods2-tests.test.mjs
import * as BT from '../js/bloods-tests.js';
import * as BP from '../js/bloodsplan.js';
import * as B from '../js/bloods.js';
import { RULE_REVIEW, ruleApproved } from '../js/bloods-rules.js';
const approvedCount = () => Object.values(RULE_REVIEW).filter(r => r.status === 'approved').length;
import { lifeStage } from '../js/lifestage.js';
import { readFileSync } from 'node:fs';
let fails = 0, n = 0; const ok = (name, c, d = '') => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const NOW = new Date(2026, 11, 20, 9).getTime(), DAY = 864e5;
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const empty = l => l.requested.length === 0 && l.discuss.length === 0 && l.main.length === 0 && l.optional.length === 0 && l.timed === null && l.timing.length === 0 && l.fasting === false;

// 1. Nothing from sex, age or goal alone
for (const c of [{}, { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'male', age: 40, goal: 'lose' }, { sex: 'female', age: 45, goal: 'lose' }, { sex: 'female', age: 17 }, { sex: 'male', age: 70, goal: 'gain' }])
  ok(`${JSON.stringify(c)}: no test is listed`, empty(BT.testList(c)) && BT.testList(c).nothing === true, BT.testList(c));
ok('no core panel', BP.CORE_TESTS.length === 0 && ['male', 'female', undefined].every(s => { const w = BP.whatToTest(s); return !w.core.length && !w.add.length && !w.optional.length; }));
ok('a new member, any sex: labListFor is empty', ['male', 'female'].every(sex => empty(BP.labListFor({ profile: { sex, age: 38, goal: 'lose' }, longevity: {} }, NOW))));
ok('PMOS, thyroid or a period status alone lists nothing while the points are unreviewed', empty(BT.testList({ sex: 'female', conditions: ['pcos', 'thyroid'], cycle: { status: 'irregular' }, signals: { heavyPeriods: true, plantOnly: true } })));
ok('the register is empty and no discussion point is approved', approvedCount() === 0 && /^const REVIEWED = Object\.freeze\(\{\s*\}\);$/m.test(src('bloods-rules.js').replace(/\/\*.*?\*\//g, '')) && BT.DISCUSS.every(d => !ruleApproved(d.id)));
ok('the source no longer pushes tests by sex or goal', !/if \((male|female)\) ids\.push|ids\.push\('testo'|goal === 'lose'/.test(src('bloods-tests.js')));

// 2. Clinician-requested tests: only her own word
{ const S = { profile: { sex: 'female', age: 30 }, longevity: {} };
  ok('add: saved with the time', BT.addRequest(S, 'tsh', NOW) === true && BT.requestsOf(S).length === 1 && BT.requestsOf(S)[0].at === NOW);
  ok('add twice: still one', BT.addRequest(S, 'tsh', NOW + 5) === false && BT.requestsOf(S).length === 1);
  ok('an unknown test id is refused', BT.addRequest(S, 'made-up', NOW) === false && BT.requestsOf(S).length === 1);
  BT.addRequest(S, 'progesterone', NOW); BT.addRequest(S, 'insulin', NOW);
  const l = BP.labListFor(S, NOW);
  ok('requested tests are listed, in the order she added them', l.requested.map(x => x.id).join() === 'tsh,progesterone,insulin', l.requested);
  ok('the insulin request is labelled "Insulin", not "Fasting insulin"', l.requested.find(x => x.id === 'insulin').label === 'Insulin');
  ok('timing lines appear only now, and each is a question, not an instruction', l.timing.length >= 3 && l.timing.filter(t => ['fast', 'time', 'cycle'].includes(t.id)).every(t => /^Ask /.test(t.text)), l.timing);
  ok('remove: gone', BT.removeRequest(S, 'progesterone') === true && !BP.labListFor(S, NOW).requested.some(x => x.id === 'progesterone') && BT.removeRequest(S, 'progesterone') === false);
  ok('without the cycle-timed test there is no cycle line', !BP.labListFor(S, NOW).timing.some(t => t.id === 'cycle'));
  // a later result answers the request
  S.longevity.bloods = [{ id: 'tsh', si: 2, unit: 'mIU/L', value: 2, at: NOW + DAY, lo: 0.4, hi: 4.2, confirmed: true }];
  const l2 = BP.labListFor(S, NOW + 2 * DAY);
  ok('a result dated after the request closes it and moves it to "already available"', !l2.requested.some(x => x.id === 'tsh') && l2.available.some(x => x.id === 'tsh'), l2);
}
// 3. Wording of every timing line
{ const all = Object.values(BT.TIMING).join(' ');
  ok('no universal fasting instruction', !/fast for \d|10.?12 hours|8 hours|do not eat/i.test(all) && /Ask the lab if you need to fast/.test(BT.TIMING.fast));
  ok('never "stop your medicine or supplement"', /Do not stop any for a test unless your clinician says so/.test(BT.TIMING.meds) && !/^stop|\bstop (your|biotin|taking)/im.test(all.replace('Do not stop any', '')));
  ok('no cycle-day-21 or "7 days before your period" prescription', !/day 21|day-21|7 days before|mid-luteal/i.test(all + JSON.stringify(BT.DISCUSS) + BT.BRING_NOTES.join(' ')));
  ok('no fixed retest schedule in any discussion point', !/\b\d+\s*(weeks?|months?)\b|every year|annual/i.test(JSON.stringify(BT.DISCUSS.map(d => [d.reason, d.change]))));
  ok('no banned words', !/accurate|validated|diagnos|\btreat|cure|unlock|elevate|hormone score|\bBMI\b/i.test(all + JSON.stringify(BT.DISCUSS.map(d => [d.reason, d.change])) + BT.BRING_NOTES.join(' ') + Object.values(BT.BRING_TITLES).join(' ')));
  ok('sentences are short (16 words or fewer)', [...Object.values(BT.TIMING), ...BT.BRING_NOTES, ...BT.DISCUSS.flatMap(d => [d.reason, d.change])].every(t => t.split(/[.?]\s*/).filter(Boolean).every(s => s.trim().split(/\s+/).length <= 16)));
}
// 4. "Worth discussing": one reason and whether it could change anything
ok('every point has a one-line reason, a "could it change anything" line, a tier and a [J]/[Q] source', BT.DISCUSS.every(d => d.reason && !/\n/.test(d.reason) && d.change && ['cautious', 'prescriptive'].includes(d.tier) && /\[(J|Q)\]/.test(d.source)));
ok('only d-repeat is cautious (live); the rest are prescriptive (off)', BT.DISCUSS.filter(d => d.tier === 'cautious').map(d => d.id).join() === 'd-repeat' && BT.DISCUSS.filter(d => d.tier === 'prescriptive').length === 3);
{ const S = { profile: { sex: 'male', age: 41 }, longevity: { bloods: [
    { id: 'ldl', si: 4.4, unit: 'mmol/L', value: 4.4, at: NOW - 30 * DAY, lo: null, hi: 3.0, confirmed: true },
    { id: 'hdl', si: 1.3, unit: 'mmol/L', value: 1.3, at: NOW - 30 * DAY, lo: 1.0, hi: null, confirmed: true },
    { id: 'vitd', si: 80, unit: 'nmol/L', value: 80, at: NOW - 30 * DAY, lo: 50, hi: 250, confirmed: true },
    { id: 'tsh', si: 2.2, unit: 'mIU/L', value: 2.2, at: NOW - 30 * DAY, confirmed: true }] } }; // TSH: no lab range printed
  const l = BP.labListFor(S, NOW), d = l.discuss;
  ok('a result outside HER lab\'s range becomes one "worth discussing" point', d.length === 1 && d[0].id === 'lipid' && d[0].rule === 'd-repeat' && d[0].reason && d[0].change, d);
  ok('two lipid results outside range are still ONE point (one blood draw)', (() => { const S2 = JSON.parse(JSON.stringify(S)); S2.longevity.bloods[1].lo = 1.5; return BP.labListFor(S2, NOW).discuss.filter(x => x.id === 'lipid').length === 1; })());
  ok('a result inside range is "already available", not a point', l.available.some(x => x.id === 'vitd') && !d.some(x => x.id === 'vitd'));
  ok('a result with no lab range is never called out of range, and never called normal', !d.some(x => x.id === 'tsh') && l.available.some(x => x.id === 'tsh'));
  ok('nothing is added because he is a man of 41', !['testo', 'shbg', 'insulin'].some(id => [...l.requested, ...d].some(x => x.id === id)));
}
// 5. Prescriptive points: off now, on only through the register (shown with a stand-in check, never the real register)
{ const c = { sex: 'female', conditions: ['thyroid'], signals: { heavyPeriods: true, plantOnly: true }, stage: {} };
  ok('unreviewed: none shown', BT.testList(c).discuss.length === 0);
  const on = BT.testList(c, { approved: () => true }).discuss;
  ok('if a reviewer signs them: each shows with its reason and change line', on.map(x => x.rule).sort().join() === 'd-heavy-periods,d-plant-b12,d-thyroid' && on.every(x => x.reason && x.change), on);
  ok('the heavy-periods point proposes a blood count and never ferritin or iron', on.find(x => x.rule === 'd-heavy-periods').id === 'cbc' && !on.some(x => x.id === 'ferritin'));
  ok('the stand-in check did not touch the register', approvedCount() === 0 && BT.DISCUSS.every(d => !ruleApproved(d.id)));
}
// 6. Pregnant, after a birth, breastfeeding, or the old unclear tick
const stages = { pregnant: { profile: { sex: 'female', lifeStageFrom: { card: { pregnant: true } } } }, postpartum: { profile: { sex: 'female', lifeStageFrom: { card: { postpartum: true } } } },
  breastfeeding: { profile: { sex: 'female', lifeStageFrom: { card: { breastfeeding: true } } } }, 'unclear (old combined tick)': { profile: { sex: 'female', healthFlags: ['pregnant'] } } };
for (const [name, base] of Object.entries(stages)) {
  const S = { ...JSON.parse(JSON.stringify(base)), longevity: {} };
  ok(`${name}: nothing is suggested`, empty(BP.labListFor(S, NOW)));
  BT.addRequest(S, 'progesterone', NOW); BT.addRequest(S, 'cbc', NOW);
  const l = BP.labListFor(S, NOW), bring = BT.bringChecklist(l);
  ok(`${name}: a test her clinician ordered is kept, under a maternity heading`, l.requested.length === 2 && l.maternity === true && bring.groups.find(g => g.id === 'requested').title === 'Ordered by my clinician or midwife');
  ok(`${name}: no cycle-day line; the timing belongs to her clinician or midwife`, !l.timing.some(t => t.id === 'cycle') && l.timing.some(t => t.id === 'set' && /clinician or midwife sets the timing/.test(t.text)), l.timing);
  ok(`${name}: no timed progesterone suggestion`, l.timed === null && l.optional.length === 0);
  ok(`${name}: with every point switched on, no reproductive-hormone or heavy-period point appears`, BT.testList({ requested: [], stage: lifeStage(S), signals: { heavyPeriods: true }, outOfRange: ['prolactin', 'progesterone', 'testo'] }, { approved: () => true }).discuss.length === 0);
  ok(`${name}: the weekly "have a blood report?" reminder is not shown`, BP.nudgeDue({ ...S, profile: { ...S.profile, joinedAt: NOW - 30 * DAY }, createdAt: NOW - 30 * DAY }, NOW) === null);
}
ok('blocked() treats unclear exactly like pregnant', BT.blocked({ unclear: true }) && BT.blocked({ pregnant: true }) && BT.blocked({ postpartum: true }) && BT.blocked({ breastfeeding: true }) && !BT.blocked({ trying: true }) && !BT.blocked({}) && !BT.blocked(null));
ok('trying to conceive is not blocked, and still gets no automatic list', empty(BP.labListFor({ profile: { sex: 'female', lifeStageFrom: { card: { trying: true } } }, longevity: {} }, NOW)));

// 7. "What should I bring?"
{ const none = BT.bringChecklist(BT.testList({}));
  ok('nothing on file: one group, "No further information needed", and a blood test is not required', none.groups.length === 1 && none.groups[0].id === 'none' && none.groups[0].title === 'No further information needed' && /do not need a blood test/.test(none.groups[0].items[0].text));
  const l = BT.testList({ requested: ['tsh'], have: { vitd: NOW - 5 * DAY, lipid: NOW - 40 * DAY }, outOfRange: ['ldl'] }), b = BT.bringChecklist(l);
  ok('the four groups in order, only those with something in them', b.groups.map(g => g.id).join() === 'available,requested,discuss' && b.groups.map(g => g.title).join('|') === 'Already available|Requested by my clinician|Worth discussing', b.groups.map(g => g.title));
  ok('a test is never in two groups', new Set(b.groups.flatMap(g => g.items.map(i => i.id))).size === b.groups.flatMap(g => g.items).length);
  ok('"already available" gives the date of her own result', /result from \d{1,2} \w{3} 2026/.test(b.groups[0].items[0].text));
  ok('a "worth discussing" item carries its reason and its change line', /outside your lab's range\. A repeat can show if it has moved\./.test(b.groups.find(g => g.id === 'discuss').items[0].note));
  ok('the notes say what the brief asks', ['One blood draw can cover several tests.', 'A complete blood count does not include hormones.'].every(t => b.notes.includes(t)) && b.notes.some(t => /set time, another kind of sample or a second visit/.test(t)) && b.notes.some(t => /Confirm the details with the lab/.test(t)));
  ok('same input, same checklist', JSON.stringify(BT.bringChecklist(BT.testList({ requested: ['tsh'], have: { vitd: 5 }, outOfRange: ['ldl'] }))) === JSON.stringify(BT.bringChecklist(BT.testList({ requested: ['tsh'], have: { vitd: 5 }, outOfRange: ['ldl'] }))));
}
// 8. The lab card: only what her clinician requested
ok('no request: no card', BT.cardHTML(BT.testList({}), 'Ayesha') === '' );
{ const l = BT.testList({ requested: ['tsh', 'cbc'], outOfRange: ['ldl'] }), t = BT.cardText(l, 'Ayesha Test Khan');
  ok('the card lists requested tests only, never the discussion points', /Tests my clinician requested/.test(t) && /TSH/.test(t) && !/Lipid|cholesterol/i.test(t), t); }
// 9. Screens: no leftovers of the old list
{ const ui = src('bloods-ui.js'), su = src('bloods-signup.js');
  ok('Bloods page: "What should I bring?" replaces "What should I test?"', /What should I bring\?/.test(ui) && !/What should I test\?<\/summary>/.test(ui) && !/Ask the lab for:/.test(ui + su));
  ok('Bloods page no longer works out a progesterone date', !/progesteroneDate\(/.test(ui) && !/loadCycleStarts/.test(ui));
  ok('sign-up step offers no test list and no preparation steps', !/testList|labListFor|prepChecklist|cardHTML/.test(su) && /You do not need a blood test to use the app/.test(su));
  ok('sign-up step does not read life stage (it may run before the health question)', !/lifeStage|healthFlags/.test(su));
}
console.log(fails ? `bloods2-tests: ${fails} FAILED of ${n}` : `bloods2-tests: all ${n} pass`); process.exit(fails ? 1 : 0);
