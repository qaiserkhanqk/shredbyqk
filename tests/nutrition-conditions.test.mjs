// Condition-aware eating (23 Dec 2026): guards act at once and only make the app more careful; patterns act only when
// a named reviewer is recorded; no reviewer is ever recorded by default.
import * as C from '../js/nutrition-conditions.js';
import * as N from '../js/nutrition.js';
import { makePlan, refAllowed, FOODS, allowed } from '../js/dietplan.js';
import { readFileSync } from 'node:fs';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const P = { weightKg: 80, heightCm: 178, age: 35, sex: 'male', dietGoal: 'lose', job: 'desk', trainDays: 4 };
const S = (flags = [], extra = {}) => ({ profile: { ...P, healthFlags: flags, ...extra }, food: {} });
const g = (flags, extra) => C.guardsOf(S(flags, extra));

/* ---------- flags ---------- */
check('nothing declared → no guard, no line', g([]).active.length === 0 && C.planLine(S([])) === '');
check('medicines are recognised in the member\'s own words', ['insulin', 'hypoMeds', 'diabetes', 'meds'].every(f => C.foodFlags(S([], { meds: 'Lantus insulin at night' })).has(f)));
check('gliclazide → sulfonylurea → low-blood-sugar caution', C.foodFlags(S([], { meds: 'Gliclazide 80mg' })).has('hypoMeds'));
check('metformin alone → diabetes caution, but not the low-blood-sugar cap', (f => f.has('diabetes') && !f.has('hypoMeds'))(C.foodFlags(S(['diabetes'], { meds: 'metformin 500' }))));
check('diabetes with a medicine the app cannot name → treated as the cautious case', C.foodFlags(S(['diabetes'], { meds: 'sugar tablet from hospital' })).has('hypoMeds'));
check('the diabetes-medicine tick under Home settings counts too', C.foodFlags(S([], { health: { diabetesMeds: true } })).has('hypoMeds'));
check('type 1 diabetes always carries the caution', C.foodFlags(S(['diabetesT1'])).has('hypoMeds'));
check('losartan → blood pressure, and the potassium caution', (f => f.has('bp') && f.has('bpMedsK'))(C.foodFlags(S([], { meds: 'losartan 50' }))));
check('amlodipine → blood pressure without the potassium caution', (f => f.has('bp') && !f.has('bpMedsK'))(C.foodFlags(S([], { meds: 'amlodipine' }))));
check('warfarin and levothyroxine are recognised', C.foodFlags(S([], { meds: 'warfarin, Eltroxin' })).has('warfarin') && C.foodFlags(S([], { meds: 'warfarin, Eltroxin' })).has('levothyroxine'));
check('pregnancy said on the Cycle screen counts', C.foodFlags(S([]), { cycleStatus: 'pregnant' }).has('pregnant'));

/* ---------- tier 1: guards ---------- */
check('insulin: the calorie cut is capped and no fasting plan is built', g(['insulin']).cutCap === C.HYPO_CUT_CAP && g(['insulin']).noFastingPlan === true);
check('…until the member says their doctor agreed the plan', g(['insulin'], { doctorAgreedCut: true }).cutCap === null);
check('…and even then diabetes keeps the fast with the doctor', g(['insulin'], { doctorAgreedCut: true }).noFastingPlan === true);
const tFree = N.targets(P), tIns = N.targets({ ...P, healthFlags: ['insulin'] }), tOk = N.targets({ ...P, healthFlags: ['insulin'], doctorAgreedCut: true });
check('targets: with insulin the cut is no more than 10% under the daily burn', tIns.kcal >= Math.floor(tIns.tdee * 0.9 / 10) * 10 && tIns.kcal > tFree.kcal && tIns.condHeld === 'hypoMeds' && /doctor/.test(tIns.condWhy), `${tFree.kcal} → ${tIns.kcal} of ${tIns.tdee}`);
check('targets: doctor agreed → the usual cut returns', tOk.kcal === tFree.kcal && !tOk.condHeld);
check('targets: a guard never lowers anyone\'s calories', tIns.kcal >= tFree.kcal && N.targets({ ...P, dietGoal: 'maintain', healthFlags: ['insulin'] }).kcal === N.targets({ ...P, dietGoal: 'maintain' }).kcal);
check('kidney: no protein boost, no creatine, no potassium push, no salt drinks, fluid limit', (x => x.noProteinBoost && x.noCreatine && x.noPotassiumPush && x.noSaltDrinks && x.fluidLimit)(g(['kidney'])));
// 25 Dec 2026 (Digital Twin brief 07.04): this used to expect an automatic 0.8 g/kg (64 g). No number is set now:
// the protein target is withheld on whichever screen the condition was told, and the calories stay.
check('kidney: the protein target is withheld (no automatic 0.8 g/kg), whichever screen it was told on', [N.targets({ ...P, health: { kidney: true } }), N.targets({ ...P, healthFlags: ['kidney'] })].every(t => t.protein === null && t.carbs === null && t.proteinHeld === 'declared' && t.kcal > 0 && t.fat > 0));
check('coeliac: gluten and ordinary oats are kept out', g(['coeliac']).avoid.includes('gluten') && g(['coeliac']).noTags.includes('oats'));
check('gout: organ meats and shellfish are kept out; red meat is moved back', g(['gout']).noTags.includes('organ') && g(['gout']).noTags.includes('shellfish') && g(['gout']).later.includes('beef'));
check('pregnancy: liver dishes are kept out', g(['pregnant']).noTags.includes('liver'));
check('blood pressure: salty dishes go later, no salt drinks', g(['bp']).later.includes('biryani') && g(['bp']).noSaltDrinks);
check('every active guard has a sentence and a source', C.GUARDS.every(x => x.text && x.src && typeof x.when === 'function'));
check('no guard text uses a banned word', !C.GUARDS.some(x => /\b(accurate|validated|diagnos\w*|treats?|cures?|unlock|elevate|revolutionise|game-changer)\b/i.test(x.text)), C.GUARDS.filter(x => /\b(accurate|validated|diagnos\w*|treats?|cures?)\b/i.test(x.text)).map(x => x.id).join());

// the guards reach the plan and every one-tap suggestion
const rules = C.applyToRules({ diet: 'all', avoid: [], noTags: [] }, S(['gout', 'coeliac', 'pregnant']));
check('gout: kaleji and prawn karahi are never suggested', !refAllowed({ t: 'dish', id: 'kaleji' }, rules) && !refAllowed({ t: 'dish', id: 'prawn_karahi' }, rules));
check('coeliac: roti and oatmeal are never suggested; rice is', !refAllowed({ t: 'dish', id: 'oatmeal' }, rules) && !refAllowed({ t: 'ing', id: 'atta' }, rules) && refAllowed({ t: 'ing', id: 'rice' }, rules));
check('with nothing declared the same foods are allowed', refAllowed({ t: 'dish', id: 'kaleji' }, C.applyToRules({ diet: 'all' }, S([]))));
const a = C.applyToAnswers({ avoid: ['dairy'] }, S(['coeliac']));
check('a guard never removes a rule the member set', a.avoid.includes('dairy') && a.avoid.includes('gluten'));
const plan = makePlan(a, N.targets(P));
check('coeliac plan: no wheat, no oats anywhere', plan.meals.every(m => m.options.every(o => o.items.every(it => !FOODS[it.id].tags.includes('gluten') && it.id !== 'oats'))), plan.meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.id))).filter(id => FOODS[id].tags.includes('gluten') || id === 'oats').join());
check('…and every item passes the plan\'s own rule check', plan.meals.every(m => m.options.every(o => o.items.every(it => allowed(FOODS[it.id], a)))));
const bpPlan = C.rankPlan(makePlan({}, N.targets(P)), S(['bp']));
const firstSalty = bpPlan.meals.filter(m => m.options.length > 1).filter(m => m.options[0].items.some(i => g(['bp']).later.includes(i.id)) && m.options.some(o => !o.items.some(i => g(['bp']).later.includes(i.id))));
check('blood pressure: a saltier option never leads while a less salty one exists', firstSalty.length === 0, firstSalty.map(m => m.name).join());
const before = makePlan({}, N.targets(P)), after = C.rankPlan(makePlan({}, N.targets(P)), S(['bp']));
check('re-ordering never changes an amount', JSON.stringify(before.meals.map(m => m.options.map(o => o.total.kcal).sort())) === JSON.stringify(after.meals.map(m => m.options.map(o => o.total.kcal).sort())));

/* ---------- the one line on the plan ---------- */
check('honest about what changed: diabetes alone changes no meal, and the line says so; blood pressure does', /^Your meals are not changed for type 2 diabetes\./.test(C.planLine(S(['diabetesT2']))) && !/takes into account/.test(C.planLine(S(['diabetesT2']))) && /takes into account: high blood pressure\. Your meals are not changed for type 2 diabetes/.test(C.planLine(S(['diabetesT2', 'bp']))), C.planLine(S(['diabetesT2', 'bp'])));
{ const ins = S(['insulin']), ok = S(['insulin']); ok.profile.doctorAgreedCut = true;
  check('insulin: taken into account until her doctor has agreed the cut, and not claimed after', /takes into account/.test(C.planLine(ins)) && !/takes into account/.test(C.planLine(ok)), C.planLine(ok));
  check('an accepted blood-result change moves foods: the line never says "not changed"', !/not changed/.test(C.planLine(S(['cholesterol']), { bloods: true })) && /blood results already move some foods/.test(C.planLine(S(['cholesterol']), { bloods: true })) && /not changed/.test(C.planLine(S(['cholesterol']))));
  check('nothing declared: no line, blood results or not', C.planLine(S([]), { bloods: true }) === ''); }
check('the plan says which conditions it took into account', /type 2 diabetes/.test(C.planLine(S(['diabetesT2', 'bp']))) && /high blood pressure/.test(C.planLine(S(['diabetesT2', 'bp']))) && /doctor or dietitian/.test(C.planLine(S(['bp']))));

/* ---------- tier 2: patterns wait for a named review ---------- */
check('every pattern has a rule, a source and a review record', C.PATTERNS.every(p => p.rule && p.src && C.RULE_REVIEW[p.id]));
check('no pattern is approved by default: no reviewer is recorded', C.PATTERNS.every(p => !C.ruleApproved(p.id) && C.RULE_REVIEW[p.id].by === null));
const src = readFileSync(new URL('../js/nutrition-conditions.js', import.meta.url), 'utf8');
check('the review register in the file is empty (nobody may be invented)', /const REVIEWED = Object\.freeze\(\{\s*\/\*[^*]*\*\/\s*\}\);/.test(src));
check('unreviewed patterns change nothing in the plan', (t => !t.first.length && !t.later.length && !t.ids.length)(C.approvedTweaks(S(['diabetes', 'bp', 'cholesterol', 'gout']))));
check('a reviewed pattern would lead with its foods, but never past a guard', (t => t.ids.includes('cholesterol.pattern') && t.first.includes('daal') && !t.first.some(id => g(['cholesterol', 'gout']).later.includes(id)))(C.approvedTweaks(S(['cholesterol', 'gout']), {}, id => id === 'cholesterol.pattern')));
check('patterns are shown as general information with the not-reviewed line', C.patternsFor(S(['bp'])).some(p => p.id === 'bp.pattern' && p.approved === false) && /Ask your doctor or dietitian/.test(C.NOT_REVIEWED));
const doc = readFileSync(new URL('../docs/clinical-review/nutrition.md', import.meta.url), 'utf8');
check('every pattern and every guard is listed in docs/clinical-review/nutrition.md', [...C.PATTERNS, ...C.GUARDS].every(x => doc.includes('`' + x.id + '`')), [...C.PATTERNS, ...C.GUARDS].filter(x => !doc.includes('`' + x.id + '`')).map(x => x.id).join());

/* ---------- the detail chips ---------- */
const s1 = S([]);
check('ticking a detail stores it in the shared health profile and ends an earlier "None"', (C.setDetail({ ...s1, profile: Object.assign(s1.profile, { healthConfirmedNone: true }) }, 'gout', true), s1.profile.healthFlags.includes('gout') && s1.profile.healthConfirmedNone === false));
check('unticking removes it', (C.setDetail(s1, 'gout', false), !s1.profile.healthFlags.includes('gout')));
check('an unknown id is refused', C.setDetail(s1, 'made-up', true) === false);
check('insulin is offered only once diabetes is declared', !C.detailChips(S([])).some(d => d.id === 'insulin') && C.detailChips(S(['diabetes'])).some(d => d.id === 'insulin'));

console.log(fails ? `\n${fails} failed` : '\nnutrition-conditions: all pass');
process.exit(fails ? 1 : 0);
