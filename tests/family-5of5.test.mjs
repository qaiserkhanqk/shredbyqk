// Family history, 14 Dec 2026 5/5 work (family): guideline-cited doctor list, opt-in plan emphasis, blood tests to ask
// about, opt-in coach sharing, under-18s, and the link to the Bloods screen. Run: node tests/family-5of5.test.mjs
import * as F from '../js/family.js';
import * as BP from '../js/bloodsplan.js';
import * as B from '../js/bloods.js';
import { forSync } from '../js/brain-today.js';
import { readFileSync, readdirSync } from 'node:fs';

let pass = 0, fail = 0;
const check = (name, ok, info = '') => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}  — ${typeof info === 'string' ? info : JSON.stringify(info).slice(0, 500)}`); } };
const NOW = new Date('2026-12-14T10:00:00').getTime(), DAY = 864e5;
// 1 Jan 2027 (QK's allergy question): not answered no longer reads as "no allergies", so this member has answered None.
const adult = (rows, sex = 'female', x = {}) => { const S = { profile: { age: 40, sex }, food: { allergyState: 'none', allergyAt: 1 } }; F.save(S, 'reported', rows, { now: NOW, kept: true }); Object.assign(S.family, x); return S; };
const item = (S, id, o) => F.doctorList(S, o).find(x => x.id === id);

/* ---------- the data model: every condition asked for, and the answers kept apart ---------- */
{
  const ks = F.CONDITIONS.map(c => c.k);
  check('conditions: heart, stroke, diabetes, blood pressure, cholesterol, cancer, bone, thyroid, PCOS, depression (and thalassaemia)', ['heart', 'stroke', 'diabetes', 'bp', 'chol', 'cancer', 'bone', 'thyroid', 'pcos', 'depression', 'thal'].every(k => ks.includes(k)), ks);
  check('cancer kinds: breast, ovarian, bowel, prostate', ['breast', 'ovarian', 'colorectal', 'prostate'].every(t => F.SUBTYPES.cancer.some(([k]) => k === t)), F.SUBTYPES.cancer);
  check('cholesterol can be marked as the inherited kind', F.SUBTYPES.chol.some(([k]) => k === 'fh'));
  const st = s => { const S = { profile: { age: 40 } }; F.save(S, s, [], { now: NOW, kept: true }); return S; };
  for (const s of ['none', 'unknown', 'private']) {
    const S = st(s);
    check(`"${s}" is stored as itself, with no rows`, F.history(S).status === s && F.history(S).rows.length === 0);
    check(`"${s}": no doctor list, no emphasis, no blood tests, nothing for the coach, even with the switches forced on`, (() => { S.family.usePlan = true; S.family.shareCoach = true; return F.doctorList(S).length === 0 && F.emphasis(S).length === 0 && F.markersToAsk(S).length === 0 && F.forCoach(S) === null && F.getFamilySignals(S).on === false; })());
  }
  check('the three "no detail" answers are three different states', new Set(['none', 'unknown', 'private'].map(s => F.history(st(s)).status)).size === 3);
  check('nothing saved → unanswered, not "none"', F.history({}).status === 'unanswered');
}

/* ---------- heart: the early line is men before 55, women before 65; unknown is never early ---------- */
{
  const h = (who, ageAt, sex) => F.earlyHeart(F.cleanRow({ k: 'heart', who, ageAt, sex }));
  check('father at 50–54 → early', h('father', '50to54') === true);
  check('father at 55–59 → not early', h('father', '55to59') === false);
  check('mother at 60–64 → early', h('mother', '60to64') === true);
  check('mother at 65 or over → not early', h('mother', '65plus') === false);
  check('brother before 50 → early; sister at 55–59 → early', h('brother', 'before50') && h('sister', '55to59'));
  check('age not known → not counted as early', h('father', 'unknown') === false);
  check('grandparent → not first-degree, not counted', h('grandparent', 'before50', 'male') === false);
  check('child with the sex given', h('child', '50to54', 'male') === true && h('child', '55to59', 'male') === false && h('child', '55to59', 'female') === true);
  check('child with the sex not given → unknown, not early', h('child', 'before50') === false);
  const S = adult([{ k: 'heart', who: 'father', ageAt: '50to54' }]);
  const it = item(S, 'heart');
  check('the doctor line names the test, the age line and the guideline', /Cholesterol/.test(it.check) && /before 55/.test(it.age) && /before 65/.test(it.age) && /30879355/.test(it.source) && it.early === true, it);
  check('late or unknown age: asks to find out, does not call it early', item(adult([{ k: 'heart', who: 'father', ageAt: 'unknown' }]), 'heart').early === false && /if you can find out/.test(item(adult([{ k: 'heart', who: 'father', ageAt: 'unknown' }]), 'heart').age));
}

/* ---------- each condition: a named test and age from a named guideline, or an honest "no routine test" ---------- */
{
  const all = adult([{ k: 'diabetes', who: 'mother', type: 'type2' }, { k: 'bp', who: 'father' }, { k: 'heart', who: 'father', ageAt: 'before50' }, { k: 'stroke', who: 'mother', ageAt: '60to64' },
    { k: 'chol', who: 'father', type: 'fh' }, { k: 'cancer', who: 'mother', type: 'breast', ageAt: 'before50' }, { k: 'cancer', who: 'father', type: 'colorectal', ageAt: '50to54' }, { k: 'cancer', who: 'father', type: 'prostate' },
    { k: 'bone', who: 'mother' }, { k: 'thyroid', who: 'sister' }, { k: 'pcos', who: 'sister' }, { k: 'depression', who: 'mother' }, { k: 'thal', who: 'father' }]);
  const list = F.doctorList(all), by = Object.fromEntries(list.map(x => [x.id, x]));
  check('one line per condition and cancer kind', list.length === 13, list.map(x => x.id));
  check('diabetes: blood sugar test, from 35, ADA and USPSTF', /HbA1c/.test(by.diabetes.check) && /35/.test(by.diabetes.age) && /39651986/.test(by.diabetes.source) && /34427594/.test(by.diabetes.source));
  check('blood pressure: check from 18, yearly from 40, USPSTF', /18/.test(by.bp.age) && /40/.test(by.bp.age) && /33904861/.test(by.bp.source));
  check('stroke: blood pressure check, Framingham', /Blood pressure/.test(by.stroke.check) && /20212282/.test(by.stroke.source));
  check('inherited cholesterol: relatives tested whatever their age', /whatever their age/.test(by.chol.age) && by.chol.fh === true && /23956253/.test(by.chol.source));
  check('breast or ovarian: family-history questionnaire and mammogram from 40', /questionnaire/.test(by['cancer-breast'].check) && /40/.test(by['cancer-breast'].age) && /31429903/.test(by['cancer-breast'].source));
  check('bowel: from 40 or 10 years before the relative', /from 40/.test(by['cancer-bowel'].age) && /10 years before/.test(by['cancer-bowel'].age) && /28600072/.test(by['cancer-bowel'].source));
  check('prostate: a woman is not told to have a PSA talk', by['cancer-prostate'].check === null && by['cancer-prostate'].age === null);
  check('prostate: a man gets the 55–69 shared decision', /PSA/.test(item(adult([{ k: 'cancer', who: 'father', type: 'prostate' }], 'male'), 'cancer-prostate').check) && /55 and 69/.test(item(adult([{ k: 'cancer', who: 'father', type: 'prostate' }], 'male'), 'cancer-prostate').age));
  check('a man with breast cancer in the family is not given a mammogram age', item(adult([{ k: 'cancer', who: 'mother', type: 'breast' }], 'male'), 'cancer-breast').age === null);
  check('bone: DXA, women from 65', /DXA/.test(by.bone.check) && /65/.test(by.bone.age) && /39808425/.test(by.bone.source));
  check('PCOS and thyroid: say there is no routine test for relatives', /no routine test/.test(by.pcos.age) && /no routine screening age/.test(by.thyroid.age));
  check('depression: neutral, with a line for low mood', /two weeks/.test(by.depression.text) && /37338872/.test(by.depression.source));
  check('thalassaemia and type 1 diabetes: marked as our judgement, no invented test', by.thal.check === null && /Our judgement/.test(by.thal.source) && item(adult([{ k: 'diabetes', who: 'mother', type: 'type1' }]), 'diabetes').check === null);
  check('every line has a source; every research source a PMID', list.every(x => x.source && (/PMID \d{7,8}/.test(x.source) || /Our judgement/.test(x.source))));
  const shown = JSON.stringify(list.map(x => [x.text, x.check, x.age]));
  check('NEVER assumes the person has it: no "you have / you will / your risk / likely / %"', !/you have (?!a result)|you will|your risk|risk of|likely to|chance of|\d\s?%|per cent|times (more|higher)/i.test(shown), shown.match(/you have (?!a result)|you will|your risk|risk of|likely to|chance of|\d\s?%|times (more|higher)/i));
  check('no diagnosis, cure, treat, prevent, validated, accurate, optimal', !/diagnos|\bcure|\btreat|prevent|validated|accurate|optimal/i.test(shown), shown.match(/diagnos|\bcure|\btreat|prevent|validated|accurate|optimal/i));
  check('no iron anywhere', !/\biron\b|ferritin/i.test(JSON.stringify([list, F.SRC])));
  check('with saved bloods the line points at the result and its date', /take your latest HbA1c or glucose result from 1 Dec 2026/.test(item(all, 'diabetes', { bloods: [{ id: 'hba1c', at: new Date('2026-12-01T09:00').getTime() }] }).text));
}

/* ---------- under 18: nothing at all ---------- */
{
  const kid = { profile: { age: 16 } };
  check('under 18: cannot save', F.save(kid, 'reported', [{ k: 'diabetes', who: 'mother' }], { now: NOW, kept: true }) === false || F.history(kid).status !== 'reported', F.history(kid));
  const forced = { profile: { age: 16 }, family: { status: 'reported', rows: [{ k: 'diabetes', who: 'mother', type: 'type2' }], at: NOW, kept: true, usePlan: true, shareCoach: true } };
  check('under 18 with data forced in: no doctor list, no screening ages, no emphasis, no blood tests, nothing for the coach', F.doctorList(forced).length === 0 && F.emphasis(forced).length === 0 && F.markersToAsk(forced).length === 0 && F.forCoach(forced) === null && F.getFamilySignals(forced).emphasis.length === 0, [F.doctorList(forced), F.emphasis(forced)]);
  const band = { profile: { ageBand: 'under18' }, family: forced.family };
  check('the same for the under-18 age band', F.doctorList(band).length === 0 && F.emphasis(band).length === 0);
}

/* ---------- plan emphasis: off until switched on; general advice only; a hold wins ---------- */
{
  const S = adult([{ k: 'diabetes', who: 'mother', type: 'type2' }, { k: 'heart', who: 'father', ageAt: 'before50' }, { k: 'bone', who: 'mother' }, { k: 'bp', who: 'father' }]);
  check('off by default: no emphasis and an empty brain signal', F.emphasis(S).length === 0 && F.usesPlan(S) === false && F.getFamilySignals(S).on === false && F.getFamilySignals(S).emphasis.length === 0);
  check('switching it on is saved; saving the list again keeps the switch', F.setUsePlan(S, true) && S.family.usePlan === true && (F.save(S, 'reported', F.history(S).rows, { now: NOW }), S.family.usePlan === true));
  const em = F.emphasis(S), ids = em.map(x => x.id);
  check('diabetes + heart → aerobic minutes and fibre', ids.includes('aerobic') && ids.includes('fibre'), ids);
  check('bone → weight-bearing and calcium / protein FOODS', ids.includes('bone') && ids.includes('boneFood') && /dahi|milk/.test(em.find(x => x.id === 'boneFood').text));
  check('blood pressure → salt and vegetables, and a yearly check', ids.includes('dash') && ids.includes('bpCheck'));
  check('the advice shared by most conditions comes first', em[0].id === 'aerobic' && em[0].because.length >= 3, em[0]);
  check('each line says which conditions it is because of, and its source', em.every(x => x.because.length && /PMID \d+/.test(x.source)));
  check('aerobic rests on WHO 2020 and the DPP trial; fibre on Reynolds 2019; bone on Howe 2011', /33239350/.test(em.find(x => x.id === 'aerobic').source) && /11832527/.test(em.find(x => x.id === 'aerobic').source) && /30638909/.test(em.find(x => x.id === 'fibre').source) && /21735380/.test(em.find(x => x.id === 'bone').source));
  check('a safety hold removes every training line and keeps food and checks', F.emphasis(S, { hold: true }).every(x => x.area !== 'train') && F.emphasis(S, { hold: true }).some(x => x.area === 'food'));
  const txt = JSON.stringify(em.map(x => x.text));
  check('general advice only: no target, dose, tablet, calorie or weight-loss line', !/\bkcal|calorie|supplement|tablet|\bmg\b|lose weight|weight loss|\bdiet\b/i.test(txt), txt);
  check('the note says it does not mean you have or will get it, and never changes targets', /does not mean you have or will get/.test(F.EMPHASIS_NOTE) && /never changes your targets/.test(F.EMPHASIS_NOTE));
  check('type 1 diabetes alone → no lifestyle emphasis', (() => { const T = adult([{ k: 'diabetes', who: 'mother', type: 'type1' }], 'female', { usePlan: true }); return F.emphasis(T).length === 0; })());
  check('thyroid, PCOS, cancer, thalassaemia → no emphasis (no evidence for one)', F.emphasis(adult([{ k: 'thyroid', who: 'mother' }, { k: 'pcos', who: 'sister' }, { k: 'cancer', who: 'mother', type: 'breast' }, { k: 'thal', who: 'father' }], 'female', { usePlan: true })).length === 0);
  const sig = F.getFamilySignals(S);
  check('the brain signal carries emphasis ids and food preferences, never the conditions or relatives', sig.on && sig.emphasis.includes('aerobic') && sig.food.includes('fibre') && !/diabetes|heart|mother|father|osteoporosis|blood pressure in/i.test(JSON.stringify(sig)), sig);
  F.setUsePlan(S, false);
  check('switching it off again removes it', F.emphasis(S).length === 0 && !('usePlan' in S.family));
}

/* ---------- blood tests to ask about ---------- */
{
  const S = adult([{ k: 'diabetes', who: 'mother', type: 'type2' }, { k: 'heart', who: 'father', ageAt: 'before50' }, { k: 'chol', who: 'father' }, { k: 'thyroid', who: 'sister' }, { k: 'bone', who: 'mother' }]);
  const ask = F.markersToAsk(S, { bloods: [{ id: 'ldl', at: NOW - 30 * DAY }] });
  check('diabetes → HbA1c and glucose; heart / cholesterol → lipids; thyroid → TSH', ask.map(a => a.id).sort().join() === 'glucose,hba1c,ldl,tsh', ask.map(a => a.id));
  check('one line per test, listing every condition behind it', ask.find(a => a.id === 'ldl').because.length === 2);
  check('saved result is recognised with its date; missing ones are "not on file"', ask.find(a => a.id === 'ldl').onFile && ask.find(a => a.id === 'ldl').at === NOW - 30 * DAY && ask.find(a => a.id === 'tsh').onFile === false && ask.find(a => a.id === 'tsh').at === null);
  check('never ferritin or iron', !ask.some(a => /ferritin|iron/i.test(a.id + a.label)));
}

/* ---------- private: the coach sees nothing unless the client opts in ---------- */
{
  const S = adult([{ k: 'diabetes', who: 'mother', type: 'type2' }, { k: 'heart', who: 'grandparent', side: 'paternal', ageAt: 'before50', sex: 'male' }, { k: 'depression', who: 'mother' }]);
  check('default: forCoach() is null', F.forCoach(S) === null && F.sharesCoach(S) === false);
  F.setUsePlan(S, true);
  check('using it for tips does NOT share it', F.forCoach(S) === null);
  F.setShareCoach(S, true);
  const c = F.forCoach(S);
  check('opted in: condition names only', c && c.conditions.length === 3 && c.conditions.includes('Diabetes'), c);
  check('…never which relative, which side, the type or the age', !/mother|grandparent|father|paternal|before|type ?2|male/i.test(JSON.stringify(c)), c);
  F.setShareCoach(S, false);
  check('switched off again → null', F.forCoach(S) === null && !('shareCoach' in S.family));
  check('no switch works before anything is reported', F.setShareCoach({ profile: { age: 40 } }, true) === false && F.setUsePlan({ profile: { age: 40 } }, true) === false);
  // What actually leaves the phone today from the daily brain: its coach copy.
  const full = { ...S, family: { ...S.family, usePlan: true }, sessions: [], food: { log: [] }, readiness: [] };
  let sync = ''; try { sync += JSON.stringify(forSync(full, { day: '2026-12-14', signals: {}, changes: [], reasons: [] }) || {}); } catch (e) { sync += ''; }
  check('the daily brain\'s coach copy contains no family history', !/famil|grandparent|Diabetes|depression/i.test(sync), sync.slice(0, 300));
  const js = readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js'));
  const senders = js.filter(f => /sync|cloud|coach|chat|muhammad/.test(f)).filter(f => /family\.js|S\.family|forCoach/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8')));
  // 18 Dec 2026: F1 wired it behind the opt-in: sync.js sends only family.js shareForSync() (the approved preview
  // snapshot; tests/family-share.test.mjs). No other sync, cloud, coach or chat file reads the family note.
  check('only sync.js reads the family share, and only through shareForSync (the approved preview)', senders.join() === 'sync.js' && !/S\.family|forCoach/.test(readFileSync(new URL('../js/sync.js', import.meta.url), 'utf8')), senders);
}

/* ---------- bloods ↔ family ↔ food emphasis (phone only) ---------- */
{
  const e = (id, si, ago, x = {}) => ({ id, si, unit: B.marker(id).units[0], at: NOW - ago * DAY, ...x });
  const S = adult([{ k: 'diabetes', who: 'mother', type: 'type2' }, { k: 'chol', who: 'father' }], 'female', { usePlan: true });
  S.longevity = { bloods: [e('ldl', 4.4, 120, { lo: 0, hi: 3.4 }), e('ldl', 3.9, 5, { lo: 0, hi: 3.4 })] };
  BP.update(S, NOW);
  // 18 Dec 2026 (L1): bloods changes apply only after the person accepts the plan preview; "already in your plan" needs that.
  check('before accepting, a proposed bloods change is not called "already in your plan"', BP.familyLink(S, { ask: [], emphasis: F.emphasis(S) }).overlap.length === 0);
  BP.decide(S, 'accept', null, {}, NOW);
  const bloods = S.longevity.bloods.map(b => ({ id: b.id, at: b.at }));
  const link = BP.familyLink(S, { ask: F.markersToAsk(S, { bloods }), emphasis: F.emphasis(S) });
  const ldl = link.ask.find(a => a.id === 'ldl'), hb = link.ask.find(a => a.id === 'hba1c');
  check('a family-flagged marker with two results shows its direction', ldl && ldl.trend && ldl.trend.dir === 'improving', ldl);
  check('a family-flagged marker with no result has no trend and is "not on file"', hb && hb.trend === null && hb.onFile === false);
  check('where the bloods plan already added the same food change, it says so', link.overlap.length >= 1 && /already in your plan/.test(link.overlap[0]) && /also fits what you noted about your family/.test(link.overlap[0]), [link.overlap, Object.values(S.bloodPlan?.changes || {}).map(c => c.action)]);
  check('family history alone never changes the bloods plan', (() => { const T = adult([{ k: 'diabetes', who: 'mother', type: 'type2' }], 'female', { usePlan: true }); T.longevity = { bloods: [] }; BP.update(T, NOW); return !Object.keys(T.bloodPlan?.changes || {}).length; })());
  check('bloodsplan.js does not read the family note itself', !/S\.family|from '\.\/family\.js'/.test(readFileSync(new URL('../js/bloodsplan.js', import.meta.url), 'utf8')));
}

console.log(`family-5of5: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
