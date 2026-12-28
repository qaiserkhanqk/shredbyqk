// Tests to request + how to prepare (js/bloods-tests.js) and supplements from blood results (js/supplements.js
// fromBloods, clashes). Run: node tests/bloods-supps.test.mjs
import * as BT from '../js/bloods-tests.js';
import * as SUPP from '../js/supplements.js';
import * as BP from '../js/bloodsplan.js';

let fails = 0, n = 0;
const ok = (name, cond, detail = '') => { n++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && detail ? '  — ' + JSON.stringify(detail).slice(0, 300) : ''}`); };
const ids = l => l.main.map(x => x.id);

/* ---------- What to bring up (was: "Personal test list") ---------- */
// 23 Dec 2026 (female brief, Layer 2): js/bloods-tests.js no longer builds a list from sex, age or a goal. The checks
// below replace the ones that asserted the old defaults (a nine-test core panel for everyone, testosterone and SHBG for
// men, prolactin and an optional timed progesterone for women, fasting insulin for PMOS, Free T4 for a thyroid flag,
// repeat-due tests first). Each old behaviour is asserted GONE, and the new one asserted in its place. The fuller suite
// is tests/bloods2-tests.test.mjs.
{
  const m = BT.testList({ sex: 'male', age: 30 }), f = BT.testList({ sex: 'female', age: 30, cycle: { status: 'natural' } });
  ok('no default panel: sex and age alone give no test at all', ids(m).length === 0 && ids(f).length === 0 && m.discuss.length === 0 && f.discuss.length === 0 && m.nothing && f.nothing);
  const req = BT.testList({ requested: ['cbc', 'ferritin', 'tsh'] });
  ok('lab-form names with a plain name in brackets, for tests her clinician requested', req.main.map(x => x.label).join('|') === 'CBC (complete blood count)|Serum Ferritin (iron stores)|TSH (thyroid)', req.main.map(x => x.label));
  ok('men: no default Total Testosterone or SHBG; no prolactin', !ids(m).includes('testo') && !ids(m).includes('shbg') && !ids(m).includes('prolactin'));
  ok('women: no default Prolactin, and no timed progesterone offered', !ids(f).includes('prolactin') && !ids(f).includes('testo') && f.timed === null);
  ok('no optional extras group (fasting insulin, hs-CRP, omega-3 index)', f.optional.length === 0 && BT.testList({ sex: 'male', age: 40, goal: 'lose' }).main.length === 0);
  const h = BT.testList({ sex: 'female', cycle: { status: 'hormonal' } }), pg = BT.testList({ sex: 'female', cycle: { status: 'pregnant' } });
  ok('cycle status: hormonal contraception → no progesterone timing (no ovulation to time)', !h.timed);
  ok('cycle status: pregnant → no progesterone and no testosterone', !pg.timed && !ids(pg).includes('testo'));
  const pm = BT.testList({ sex: 'female', cycle: { status: 'pmos' } });
  ok('cycle status: PMOS no longer adds testosterone, SHBG or fasting insulin by itself', !['testo', 'shbg', 'insulin'].some(x => ids(pm).includes(x)) && pm.discuss.length === 0);
  const rep = BT.testList({ sex: 'male', outOfRange: ['ferritin'], retestDue: ['vitd'] });
  ok('a result outside her lab\'s range is a point to discuss, with a reason and whether it could change anything; a fixed retest date adds nothing', ids(rep).length === 0 && rep.discuss.map(x => x.id).join() === 'ferritin' && /outside your lab/.test(rep.discuss[0].reason) && /clinician decides/.test(rep.discuss[0].change), rep);
  const thy = BT.testList({ sex: 'male', conditions: ['thyroid'] });
  ok('a declared thyroid condition adds nothing until that point is clinically reviewed', !ids(thy).includes('ft4') && thy.discuss.length === 0);
}
/* ---------- Progesterone date (plain date arithmetic; no screen offers it any more) ---------- */
{
  const starts = ['2026-10-01', '2026-10-29', '2026-11-26'];
  ok('28-day cycles: next period 24 Dec → progesterone 17 Dec', BT.progesteroneDate(starts, '2026-12-01') === '2026-12-17', BT.progesteroneDate(starts, '2026-12-01'));
  ok('…already past that date → the next cycle (14 Jan)', BT.progesteroneDate(starts, '2026-12-20') === '2027-01-14', BT.progesteroneDate(starts, '2026-12-20'));
  ok('one logged period → no date (not enough to time it)', BT.progesteroneDate(['2026-11-26'], '2026-12-01') === null);
  ok('very uneven cycles → no date', BT.progesteroneDate(['2026-08-01', '2026-08-23', '2026-09-30', '2026-10-22'], '2026-11-01') === null);
  // 23 Dec 2026 (female brief, Layer 2): the list no longer carries a suggested cycle date (no cycle-day prescription).
  const f = BT.testList({ sex: 'female', cycle: { status: 'natural', starts, today: '2026-12-01' } });
  ok('the list carries no suggested date, even with logged periods', f.timed === null && !/2026-12-17/.test(JSON.stringify(f)));
}
/* ---------- Timing lines (was: "How to prepare") ---------- */
// 23 Dec 2026 (female brief, Layer 2): no universal fasting instruction, no "stop biotin", no "go in the morning", no
// "no hard training", no "test after you recover". A timing line exists only for a test she says her clinician requested,
// and each one is a question for the lab.
{
  const withLipid = BT.testList({ requested: ['lipid', 'tsh', 'testo'] }), none = BT.testList({ sex: 'male' });
  const p1 = BT.prepChecklist(withLipid, {}), p2 = BT.prepChecklist(none, {}), all = p1.map(x => x.text).join(' ');
  ok('nothing requested → no timing line at all', p2.length === 0);
  ok('a requested lipid profile → "ask the lab if you need to fast", never a fasting instruction', p1.some(x => x.id === 'fast' && /Ask the lab if you need to fast/.test(x.text)) && !/10–12 hours|Fast for/.test(all));
  ok('no "stop biotin" line; the medicines line says not to stop anything for a test', !p1.some(x => x.id === 'biotin') && !/Stop biotin/.test(all) && /Do not stop any/.test(p1.find(x => x.id === 'meds').text));
  ok('no always-on morning, training, water or unwell lines', !['morning', 'training', 'water', 'unwell'].some(id => p1.some(x => x.id === id) || p2.some(x => x.id === id)));
  ok('requested testosterone → "ask what time of day", not "highest in the morning"', p1.some(x => x.id === 'time' && /Ask what time of day/.test(x.text)) && !/highest in the morning|before 10 am/.test(all));
  ok('a cycle line only for a requested cycle-timed test, as a question for her clinician', !p1.some(x => x.id === 'cycle') && /Ask your clinician which day/.test(BT.prepChecklist(BT.testList({ requested: ['progesterone'], cycle: { status: 'natural' } })).find(x => x.id === 'cycle').text));
}
/* ---------- "Tests my clinician requested" card (was: "Tests to request") ---------- */
{
  // 23 Dec 2026 (female brief, Layer 2): the card lists only tests she says her clinician requested, and there is no
  // card when there are none.
  const list = BT.testList({ requested: ['cbc', 'ferritin'] }), html = BT.cardHTML(list, 'Ayesha Khan Malik'), txt = BT.cardText(list, 'Ayesha Khan Malik');
  ok('card title "Tests my clinician requested" and a plain list', /Tests my clinician requested/.test(html) && /<ul/.test(html) && /CBC \(complete blood count\)/.test(html) && BT.cardHTML(BT.testList({ sex: 'female' }), 'Ayesha') === '');
  ok('no Rx symbol, no prescription wording', !/℞|\bRx\b|prescri/i.test(html + txt));
  ok('only her first name: no surname, age or other details', /Ayesha/.test(html) && !/Khan|Malik/.test(html + txt));
  ok('says the lab or doctor can advise', /lab or your doctor can advise/.test(html) && /lab or your doctor can advise/.test(txt));
}
/* ---------- Supplements from blood results ---------- */
const sig = (id, band, side, extra = {}) => ({ id, name: { vitd: 'Vitamin D', b12: 'Vitamin B12', omega3: 'Omega-3 index', mg: 'Magnesium', ferritin: 'Ferritin', tsh: 'TSH', testo: 'Testosterone', k: 'Potassium', alt: 'ALT', creat: 'Creatinine' }[id] || id, band, side, value: 1, unit: '', date: '2026-12-01', at: Date.parse('2026-12-01'), ...extra });
// 13 Dec 2026 review (clinical.md medication): a dose needs an explicit "no conditions, no regular medicines"
// (confirmedNone). Nothing ticked is not "none", so the dose tests below use a confirmed adult.
const adult = { age: 30, flags: [], confirmedNone: true };
const UL = { vitd: 4000, omega3: 2000, mg: 350, folate: 1000 };
const top = c => { const xs = (c.supplement?.dose || '').replace(/,/g, '').match(/\d+(\.\d+)?/g)?.map(Number) || []; const g = /\bg\b/.test(c.supplement?.dose || '') ? 1000 : 1; return Math.max(0, ...xs) * g; };
{
  const low = SUPP.fromBloods([sig('vitd', 'out', 'low'), sig('b12', 'borderline', 'low'), sig('omega3', 'borderline', 'low'), sig('mg', 'outside', 'below')], adult);
  ok('low result → a higher top-up dose for D, B12, omega-3 and magnesium', low.every(c => c.kind === 'topup' && c.supplement), low.map(c => c.kind));
  ok('…never above the adult upper limit', low.every(c => !UL[c.marker] || top(c) <= UL[c.marker]), low.map(c => [c.marker, top(c)]));
  // 25 Dec 2026 (Digital Twin brief 07.04): this used to expect 4,000 IU, the adult UPPER LIMIT, as the suggested dose,
  // while Food said 2,000 IU for the same result. An upper limit is not a dose: both screens now say 2,000 IU.
  ok('…vitamin D for a low result is 2,000 IU, under the upper limit of 4,000, no megadose', top(low[0]) === 2000 && /2,000 IU/.test(low[0].supplement.dose) && !/4,000/.test(low[0].supplement.dose) && low[0].supplement.dose === SUPP.VITD_LOW_DOSE && !/50,000|weekly/i.test(JSON.stringify(low)));
  ok('…each with a retest date 8–12 weeks out', low.every(c => c.retestAt - Date.parse('2026-12-01') >= 8 * 7 * 864e5 && c.retestAt - Date.parse('2026-12-01') <= 12 * 7 * 864e5));
  // 13 Dec 2026 review (clinical.md missing range and medication): an in-range result gives no card and no
  // "maintenance" dose (D 100 inside 50–250 returned a dose object); back in range after a low gives no dose either.
  const norm = SUPP.fromBloods([sig('vitd', 'optimal', null)], adult)[0];
  ok('normal result → no card, no maintenance dose', norm === undefined, norm);
  const step = SUPP.fromBloods([sig('vitd', 'optimal', null, { value: 75, previousBand: 'out', previousSide: 'low', previous: { value: 30, date: '2026-09-01' } })], adult)[0];
  ok('retest back in range → no dose, ask the pharmacist about stopping, with a Why line', step.kind === 'stepdown' && !step.supplement && /pharmacist or doctor whether to keep taking it/.test(step.line) && /up from 30/.test(step.why));
  ok('food always comes first: food actions, then the supplement as a second step', low.every(c => c.food.length && /top up faster/.test(c.supplement.lead)));
  ok('no routine doctor or pharmacist line on these cards', [...low].every(c => !c.line && !c.doctor && !/doctor|pharmacist/i.test(JSON.stringify(c.supplement))));
  ok('wording: "support"/"top up", never treat, cure or fix', !/\b(treat|cure|fix)\b/i.test(JSON.stringify([low, norm, step])));
}
{
  const red = SUPP.fromBloods([sig('ferritin', 'out', 'low'), sig('tsh', 'out', 'high'), sig('testo', 'borderline', 'low', { hormone: true }), sig('k', 'outside', 'below'), sig('alt', 'out', 'high'), sig('creat', 'out', 'high')], adult);
  ok('red zone: iron, hormones, potassium, liver, kidney → never a supplement or dose', red.length === 6 && red.every(c => !c.supplement && c.doctor), red.map(c => c.marker));
  ok('…iron: food first plus "talk to your doctor about iron"', red[0].food.length > 0 && /Talk to your doctor about iron/.test(red[0].line));
  ok('…the doctor line stays for each of them', red.every(c => /doctor/i.test(c.line)));
  const urg = SUPP.fromBloods([sig('vitd', 'urgent', 'low')], adult)[0];
  ok('urgent band → no supplement at all, doctor message only', !urg.supplement && !urg.food.length && /See your doctor soon/.test(urg.line));
}
{
  const meds = SUPP.fromBloods([sig('vitd', 'out', 'low')], { age: 30, flags: ['meds'] })[0];
  ok('declared medicine → food only, no dose, and the pharmacist line', !meds.supplement && meds.food.length && /You told the app about a regular medicine, so check supplements with your pharmacist or doctor/.test(meds.line));
  const cyc = SUPP.fromBloods([sig('b12', 'out', 'low')], { age: 30, flags: [], cycleStatus: 'pmos' })[0];
  ok('declared condition in the cycle status (PMOS) → no dosed suggestion', !cyc.supplement && /told the app about PMOS/.test(cyc.line));
  const preg = SUPP.fromBloods([sig('vitd', 'out', 'low')], { age: 30, flags: [], cycleStatus: 'pregnant' })[0];
  ok('pregnancy → no dosed suggestion', !preg.supplement && /pregnancy/.test(preg.line));
  const kid = SUPP.fromBloods([sig('vitd', 'out', 'low'), sig('ferritin', 'out', 'low')], { age: 16, flags: [] });
  ok('under 18 → food first only, "ask a parent and your doctor"', kid.every(c => !c.supplement && /Ask a parent and your doctor/.test(c.line)));
  const none = SUPP.fromBloods([sig('vitd', 'out', 'low')], { age: 30, flags: ['veg', 'lowSun'], confirmedNone: true })[0];
  ok('no condition or medicine (vegetarian, indoors are not conditions) → the tiered dose', !!none.supplement && !none.line);
}
{
  const mine = [{ name: 'Vitamin D3', dose: '2000 IU' }, { name: 'Multivitamin', contains: 'vitamin D3 1000 IU' }];
  const c = SUPP.fromBloods([sig('vitd', 'out', 'low')], { age: 30, flags: [], mine, confirmedNone: true })[0];
  // 25 Dec 2026 (Digital Twin brief 07.04): this used to expect "at most 1,000 IU more", the room left under the upper
  // limit offered as a dose. With vitamin D already taken the app now adds nothing and points to the doctor or pharmacist.
  ok('own stack: vitamin D is already taken → nothing is added, the total is said, and the doctor or pharmacist is named', /You already take 3,000 IU a day/.test(c.clash) && /adds nothing/.test(c.clash) && /doctor or pharmacist/.test(c.clash) && !/at most|up to/.test(c.clash) && !c.supplement, c.clash);
  const cl = SUPP.clashes([{ name: 'Vitamin D3', dose: '4000 IU' }, { name: 'Multivitamin', contains: 'vitamin D3 2000 IU' }]);
  ok('clash checker: duplicate vitamin D over the upper limit', cl.some(x => x.id === 'vitd' && x.level === 'warn' && /4,000 IU/.test(x.text)));
  const ic = SUPP.clashes([{ name: 'Iron', dose: '65 mg', time: 'morning' }, { name: 'Calcium', dose: '500 mg', time: 'morning' }]);
  ok('clash checker: iron with calcium → space them apart', ic.some(x => x.id === 'ironCalcium' && /2 hours apart/.test(x.text)));
  ok('clash checker: iron with tea or coffee', SUPP.clashes([{ name: 'Iron' }], { foodToday: ['Chai'] }).some(x => x.id === 'ironTea'));
  ok('clash checker: biotin before a thyroid test', SUPP.clashes([{ name: 'Hair, skin & nails', contains: 'biotin 5000 mcg' }], { testSoon: { tsh: true } }).some(x => x.id === 'biotin') && !SUPP.clashes([{ name: 'Biotin' }], {}).some(x => x.id === 'biotin'));
  ok('clash checker: St John\'s wort → check with your pharmacist', SUPP.clashes([{ name: "St John's wort" }]).some(x => x.id === 'interact' && /pharmacist/.test(x.text)));
  ok('clash checker: vitamin A over the upper limit', SUPP.clashes([{ name: 'Vitamin A', dose: '10000 IU' }, { name: 'Cod liver oil', contains: 'vitamin A 1500 µg' }]).some(x => x.id === 'vita' && x.level === 'warn'));
  ok('clash checker: pre-workout in the evening → caffeine cut-off', SUPP.clashes([{ name: 'Pre-workout', time: 'evening' }]).some(x => x.id === 'stimLate'));
  ok('partner shop link is off by default', SUPP.supplementsCommercialLink === null);
}
/* ---------- From the blood log to the cards (retest switches to maintenance) ---------- */
{
  const e = (id, si, at) => ({ id, si, unit: 'nmol/L', at: Date.parse(at), lo: 50, hi: 150 });
  const S = { profile: { sex: 'male', age: 30 }, longevity: { bloods: [e('vitd', 30, '2026-06-01')] } };
  // 22 Dec 2026: the clock is given (10 Dec 2026). Left to the real clock, the June 2026 result turned "over a year
  // old" in June 2027 and the card became a retest, not a top-up.
  const at = Date.parse('2026-12-10T12:00:00');
  let c = SUPP.fromBloods(BP.getBloodsSignals(S, at), { age: 30 })[0];
  ok('blood log: low vitamin D → top-up', c?.kind === 'topup', c);
  S.longevity.bloods.push(e('vitd', 95, '2026-09-01'));
  c = SUPP.fromBloods(BP.getBloodsSignals(S, at), { age: 30 })[0];
  // 13 Dec 2026 review (clinical.md): no previous low result authorises a dose; back in range → no dose.
  ok('…after the retest, back in range → no dose, a pharmacist line', c?.kind === 'stepdown' && !c.supplement, c);
}
/* ---------- The reminder names the personal list ---------- */
{
  const S = { profile: { sex: 'male' }, longevity: { signup: { at: Date.parse('2026-12-01') } } };
  const r = BP.nudgeDue(S, Date.parse('2026-12-08') + 3600e3);
  // 23 Dec 2026 (female brief, Layer 2): the reminder no longer names a list of tests (no default panel, no testosterone
  // and SHBG by sex). It says testing is optional. While pregnant or breastfeeding it is not shown at all.
  ok('weekly reminder lists no tests: testing is optional', /Blood tests are optional/.test(r?.text) && !/CBC|Total Testosterone|SHBG|Ask the lab for/.test(r?.text), r?.text);
  ok('…and it is not shown while pregnant, after a birth, breastfeeding or with the unclear older tick', [{ lifeStageFrom: { cycle: { pregnant: true } } }, { lifeStageFrom: { cycle: { postpartum: true } } }, { breastfeeding: true }, { healthFlags: ['pregnant'] }].every(x => BP.nudgeDue({ ...S, profile: { sex: 'female', ...x } }, Date.parse('2026-12-08') + 3600e3) === null));
}
console.log(fails ? `bloods-supps: ${fails} of ${n} FAILED` : `bloods-supps: all ${n} pass`);
process.exit(fails ? 1 : 0);
