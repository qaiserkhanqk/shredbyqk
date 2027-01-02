// Family health history (Longevity → Know your biology → Family history). QK, 12 Dec 2026; design from the
// QK-Year-Study reference (tools/yearstudy/sim/family.mjs).
//
// What it is: an optional, skippable note of conditions in close blood relatives. It is used for three things, all on
// this phone (14 Dec 2026 5/5 work (family); evidence: docs/research/family-history-evidence-2026-12-14.md):
//   1. doctorList()   a private "worth mentioning to your doctor" list: the check a NAMED guideline describes and the
//                     age it usually starts. Topics to raise, never a test the app orders.
//   2. emphasis()     ONLY when the person switched "use this for my tips" on (S.family.usePlan): general advice that
//                     suits everyone (brisk minutes, fibre, weight-bearing work, a yearly blood pressure check), put
//                     first because of what they noted. It never lowers or raises a target and gives way to any hold.
//   3. markersToAsk() blood tests worth asking a doctor about, and which of them are already saved here.
// What it is not: it never says the person has, will get or carries anything; no diagnosis, no risk figure, no score;
// no genes or DNA are inferred. It reaches the coach ONLY when the person switched sharing on (forCoach(); default
// off), and then as condition names only: never which relative, never an age. Never sent to analytics or the AI.
// Relatives are stored as roles (mother, brother...), never names. Adults only: under 18 there is no list at all.
// State S.family = { status, rows: [{ k, who, sex?, side?, type?, ageAt? }], at, kept, usePlan?, shareCoach? }.
// Pure; tests/family.test.mjs and tests/family-5of5.test.mjs.

export const CONDITIONS = Object.freeze([
  { k: 'diabetes', label: 'Diabetes' },
  { k: 'bp', label: 'High blood pressure' },
  // 14 Dec 2026 5/5 work (family): stroke is its own entry now (it was folded into 'heart'); a saved 'heart' row keeps
  // meaning what the person ticked then and is still read.
  { k: 'heart', label: 'Heart attack or heart disease' },
  { k: 'stroke', label: 'Stroke' },
  { k: 'chol', label: 'High cholesterol' },
  { k: 'cancer', label: 'Cancer' },
  { k: 'bone', label: 'Osteoporosis or a broken hip' },
  { k: 'depression', label: 'Depression' },
  { k: 'thal', label: 'Thalassaemia (including carrier)' },
  { k: 'pcos', label: 'PCOS' },
  { k: 'thyroid', label: 'Thyroid condition' },
]);
export const ROLES = Object.freeze([['mother', 'Mother'], ['father', 'Father'], ['sister', 'Sister'], ['brother', 'Brother'], ['child', 'Child'], ['grandparent', 'Grandparent'], ['other', 'Other relative'], ['unknown', 'Not sure who']]);
export const SUBTYPES = Object.freeze({
  diabetes: [['type1', 'Type 1'], ['type2', 'Type 2'], ['other', 'Other'], ['unknown', 'Not sure']],
  cancer: [['breast', 'Breast'], ['ovarian', 'Ovarian'], ['colorectal', 'Bowel'], ['prostate', 'Prostate'], ['other', 'Other'], ['unknown', 'Not sure']],
  chol: [['fh', 'Familial (inherited) high cholesterol'], ['high', 'High cholesterol'], ['unknown', 'Not sure']],
  thal: [['carrier', 'Carrier (trait)'], ['diagnosis', 'Has thalassaemia'], ['unknown', 'Not sure']],
});
export const AGE_ASKED = Object.freeze(['heart', 'stroke', 'cancer']);
/** Age bands for "their age when it started". '50plus' is the old second band, still read. The 55 and 65 lines are the
 *  ones heart guidelines use (a man affected before 55, a woman before 65). */
export const AGES = Object.freeze([['unknown', 'Not sure'], ['before50', 'Before 50'], ['50to54', '50 to 54'], ['55to59', '55 to 59'], ['60to64', '60 to 64'], ['65plus', '65 or older']]);
import { nameFoods } from './food-names.js'; // foods this member may have (1 Jan 2027)
const AGE_TEXT = Object.freeze({ before50: ', before 50', '50to54': ', at 50 to 54', '55to59': ', at 55 to 59', '60to64': ', at 60 to 64', '65plus': ', at 65 or older', '50plus': ', at 50 or older' });
export const SEXES = Object.freeze([['unknown', 'Not sure'], ['female', 'Female'], ['male', 'Male']]);
/** First-degree relatives: the ones screening guidelines mean by "close relative". */
export const FIRST_DEGREE = Object.freeze(['mother', 'father', 'sister', 'brother', 'child']);
const ROLE_SEX = Object.freeze({ mother: 'female', sister: 'female', father: 'male', brother: 'male' });
/** The relative's sex: fixed by the role when the role says it, else what was answered, else 'unknown'. */
export const sexOfRow = r => ROLE_SEX[r?.who] || (['male', 'female'].includes(r?.sex) ? r.sex : 'unknown');
export const SIDES = Object.freeze([['maternal', "Mother's side"], ['paternal', "Father's side"], ['unknown', 'Not sure']]);
/** Answers that are kept apart: nothing known is not the same as not knowing, skipping, or not wanting to say. */
export const STATUS = Object.freeze({ unanswered: 'Not answered yet', skipped: 'Skipped for now', none: 'None that you know of', unknown: "You don't know your family history", private: 'You preferred not to say', reported: 'Saved on this phone' });

const pick = (v, list) => (list.some(x => (Array.isArray(x) ? x[0] : x) === v) ? v : 'unknown');
// 25 Dec 2026 (Digital Twin brief, section 07, requirement 20): a stated age of 18 or more AND no under-18 age band.
// A missing age is not an adult (missing is never consent), and a profile whose band says under 18 is treated as under
// 18 even when the age field disagrees (the safer reading) [J].
export const isAdult = S => +S?.profile?.age >= 18 && S?.profile?.ageBand !== 'under18';

/** One row with only the fields this feature knows (13 Dec 2026 review, skin-genetics.md P1 family): a name, a note or any
 *  other field is never stored. null when the condition isn't on the list. */
export function cleanRow(r) {
  if (!CONDITIONS.some(c => c.k === r?.k)) return null;
  const o = { k: r.k, who: pick(r.who, ROLES) };
  if (['other', 'grandparent'].includes(o.who)) o.side = pick(r.side, SIDES);
  if (SUBTYPES[r.k]) o.type = pick(r.type, SUBTYPES[r.k]);
  if (AGE_ASKED.includes(r.k)) o.ageAt = Object.keys(AGE_TEXT).includes(r.ageAt) ? r.ageAt : 'unknown';
  // The relative's sex is only kept where a guideline's age line depends on it and the role doesn't already say it.
  if (r.k === 'heart' && !ROLE_SEX[o.who] && ['male', 'female'].includes(r.sex)) o.sex = r.sex;
  return o;
}
/** The cleaned, current history. Anything malformed is dropped; nothing for under-18s. */
export function history(S) {
  const f = S?.family;
  if (!isAdult(S) || !f) return { status: 'unanswered', rows: [] };
  if (['skipped', 'none', 'unknown', 'private'].includes(f.status)) return { status: f.status, rows: [], at: f.at || null };
  if (f.status !== 'reported' || !Array.isArray(f.rows) || f.kept !== true) return { status: 'unanswered', rows: [] };
  const rows = [];
  for (const r of f.rows) { const o = cleanRow(r); if (o) rows.push(o); } // two relatives with the same condition stay two rows
  return rows.length ? { status: 'reported', rows, at: f.at || null } : { status: 'unanswered', rows: [] };
}

/** Save an answer. `rows` only with status 'reported', and only when the person ticked "keep this on my phone". */
export function save(S, status, rows = [], { now = Date.now(), kept = false } = {}) {
  if (!isAdult(S)) return null;
  if (status === 'reported') { const clean = (rows || []).map(cleanRow).filter(Boolean); if (!kept || !clean.length) return null;
    const was = S.family || {}; // the two switches stay as the person left them when a row is added or removed
    S.family = { status, rows: clean, at: now, kept: true, ...(was.usePlan === true ? { usePlan: true } : {}), ...(was.shareCoach === true ? { shareCoach: true } : {}), ...(was.share ? { share: was.share } : {}) }; }
  else if (['skipped', 'none', 'unknown', 'private'].includes(status)) { const had = S.family?.share?.sent; S.family = { status, rows: [], at: now }; if (had) S.familyUnshare = true; }
  else return null;
  return history(S);
}
/** Delete everything about family history from this phone. */
export function forget(S) { if (S?.family?.share?.sent) S.familyUnshare = true; /* the coach copy is cleared at the next sync (F1) */ delete S.family; return true; }

const NAMES = Object.fromEntries(CONDITIONS.map(c => [c.k, c.label]));
const ROLE = Object.fromEntries(ROLES);
/** One plain line per row: "Mother: Diabetes (Type 2)". */
export function describe(r) {
  const type = r.type && r.type !== 'unknown' ? ` (${Object.fromEntries(SUBTYPES[r.k] || [])[r.type]})` : '';
  const side = r.side && r.side !== 'unknown' ? `, ${Object.fromEntries(SIDES)[r.side].toLowerCase()}` : '';
  const age = AGE_TEXT[r.ageAt] || '';
  return `${ROLE[r.who] || 'Relative'}${side}: ${NAMES[r.k]}${type}${age}`;
}

/* ---------- Sources: every guideline or study a line rests on (PubMed records, 14 Dec 2026) ---------- */
// [R] = the cited guideline or study says it; [J] = our judgement. Full list with findings and limits:
// docs/research/family-history-evidence-2026-12-14.md (full titles there; labels here are kept short and free of the
// app's banned claim words). A clinician signs the wording off before release.
export const SRC = Object.freeze({
  ada: 'American Diabetes Association, Standards of Care in Diabetes 2025, section 2 (PMID 39651986, doi:10.2337/dc25-S002)',
  uspstfDm: 'USPSTF (US national screening panel) 2021, prediabetes and type 2 diabetes (PMID 34427594, doi:10.1001/jama.2021.12531)',
  interact: 'InterAct Consortium 2013, family history and type 2 diabetes (PMID 23052052, doi:10.1007/s00125-012-2715-x)',
  uspstfBp: 'USPSTF (US national screening panel) 2021, high blood pressure in adults (PMID 33904861, doi:10.1001/jama.2021.4987)',
  wang: 'Wang 2008, parents\' high blood pressure, Johns Hopkins Precursors Study (PMID 18362257, doi:10.1001/archinte.168.6.643)',
  accaha: 'ACC/AHA 2019 cardiovascular guideline (PMID 30879355, doi:10.1161/CIR.0000000000000678)',
  chol: 'AHA/ACC 2018 guideline on the management of blood cholesterol (PMID 30586774, doi:10.1161/CIR.0000000000000625)',
  lloyd: 'Lloyd-Jones 2004, parents\' cardiovascular disease, Framingham (PMID 15138242, doi:10.1001/jama.291.18.2204)',
  seshadri: 'Seshadri 2010, parents\' stroke, Framingham (PMID 20212282, doi:10.1161/CIRCULATIONAHA.109.854240)',
  eas: 'European Atherosclerosis Society 2013, familial hypercholesterolaemia (PMID 23956253, doi:10.1093/eurheartj/eht273)',
  brca: 'USPSTF (US national screening panel) 2019, family history of breast and ovarian cancer (PMID 31429903, doi:10.1001/jama.2019.10987)',
  breast: 'USPSTF (US national screening panel) 2024, breast screening (PMID 38687503, doi:10.1001/jama.2024.5534)',
  crcFam: 'US Multi-Society Task Force on Colorectal Cancer 2017 (PMID 28600072, doi:10.1053/j.gastro.2017.05.013)',
  crc: 'USPSTF (US national screening panel) 2021, bowel screening (PMID 34003218, doi:10.1001/jama.2021.6238)',
  prostate: 'USPSTF (US national screening panel) 2018, prostate screening (PMID 29801017, doi:10.1001/jama.2018.3710)',
  bone: 'USPSTF (US national screening panel) 2025, osteoporosis screening (PMID 39808425, doi:10.1001/jama.2024.27154)',
  kanis: 'Kanis 2004, family history of fracture, meta-analysis (PMID 15542027, doi:10.1016/j.bone.2004.06.017)',
  thyroid: 'Villanueva 2003, autoimmune thyroid disease in brothers and sisters (PMID 14558919, doi:10.1089/105072503768499653)',
  pcos: 'Kahsar-Miller 2001, PCOS in mothers and sisters (PMID 11163816, doi:10.1016/s0015-0282(00)01662-9); 2023 international PCOS guideline (PMID 37589624, doi:10.1016/j.fertnstert.2023.07.025)',
  dep: 'USPSTF (US national screening panel) 2023, depression in adults (PMID 37338872, doi:10.1001/jama.2023.9297); Sullivan 2000, family studies (PMID 11007705, doi:10.1176/appi.ajp.157.10.1552)',
  who: 'World Health Organization 2020 guidelines on physical activity (PMID 33239350, doi:10.1136/bjsports-2020-102955)',
  dpp: 'DPP lifestyle trial 2002, randomised (PMID 11832527, doi:10.1056/NEJMoa012512)',
  fibre: 'Reynolds 2019, fibre and wholegrains, systematic reviews (PMID 30638909, doi:10.1016/S0140-6736(18)31809-9)',
  dash: 'DASH trial 1997 (PMID 9099655, doi:10.1056/NEJM199704173361601)',
  khera: 'Khera 2016, lifestyle at every level of inherited heart risk (PMID 27959714, doi:10.1056/NEJMoa1605086)',
  boneEx: 'Howe 2011, Cochrane review of exercise and bone (PMID 21735380, doi:10.1002/14651858.CD000333.pub2); LIFTMOR trial 2018 (PMID 28975661, doi:10.1002/jbmr.3284)',
  boneFood: 'Rizzoli 2018, dietary protein and bone, expert consensus (PMID 29740667, doi:10.1007/s00198-018-4534-5)',
  schuch: 'Schuch 2018, physical activity and later depression, meta-analysis (PMID 29690792, doi:10.1176/appi.ajp.2018.17111194)',
  judgement: 'Our judgement: no screening guideline for relatives; a clinician reviews this line.',
});

const close = r => FIRST_DEGREE.includes(r.who);
/** A heart row inside the guidelines' "early" line: a first-degree man affected before 55 or woman before 65. Unknown
 *  sex or age is never counted as early (unknown stays unknown). */
export function earlyHeart(r) {
  if (r?.k !== 'heart' || !close(r)) return false;
  const sex = sexOfRow(r), a = r.ageAt;
  if (sex === 'male') return a === 'before50' || a === '50to54';
  if (sex === 'female') return ['before50', '50to54', '55to59', '60to64'].includes(a);
  return false;
}

/**
 * The private "worth mentioning to your doctor" list. Topics to raise, never a test the app orders, a diagnosis or a
 * risk figure. Each line: { id, text, check, age, source }: check is the test a named guideline describes, age is
 * when it usually starts; both are null where no guideline gives one. `bloods`: marker ids already on this phone and
 * confirmed (e.g. ['hba1c','ldl']), or { id, at }.
 */
export function doctorList(S, { bloods = [] } = {}) {
  const h = history(S); if (h.status !== 'reported') return [];
  // bloods: ids, or { id, at } for saved results; with a date the line says which result (13 Dec 2026 review).
  const list = (bloods || []).map(x => (typeof x === 'string' ? { id: x } : x)).filter(x => x?.id), b = new Set(list.map(x => x.id));
  const when = (...ids) => { const at = Math.max(...list.filter(x => ids.includes(x.id) && Number.isFinite(+x.at)).map(x => +x.at)); return Number.isFinite(at) && at > 0 ? ` from ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''; };
  const rows = k => h.rows.filter(r => r.k === k), has = k => rows(k).length > 0, out = [];
  const man = S?.profile?.sex === 'male', woman = S?.profile?.sex === 'female';
  const add = (id, text, x = {}) => out.push({ id, text, check: null, age: null, source: SRC.judgement, ...x });
  if (has('diabetes')) {
    const t2 = rows('diabetes').some(r => r.type !== 'type1' && r.type !== 'other');
    if (t2) add('diabetes', b.has('hba1c') || b.has('glucose') ? `Diabetes in the family: take your latest HbA1c or glucose result${when('hba1c', 'glucose')} to your next appointment.` : 'Diabetes in the family: ask your doctor whether a blood sugar test (HbA1c or fasting glucose) makes sense for you.',
      { check: 'Blood sugar test: HbA1c or fasting glucose', age: 'American guidance: from 35 for everyone, and at any adult age for people carrying extra weight who have a parent, brother or sister with diabetes.', source: `${SRC.ada}; ${SRC.uspstfDm}` });
    else add('diabetes', 'Type 1 diabetes in the family: mention it at your next appointment.');
  }
  if (has('bp')) add('bp', 'High blood pressure in the family: mention it at your next appointment. Your doctor may suggest a blood pressure check.',
    { check: 'Blood pressure check', age: 'American guidance: all adults from 18; once a year from 40, or sooner when it runs in the family.', source: `${SRC.uspstfBp}; ${SRC.wang}` });
  if (has('heart')) {
    const early = rows('heart').some(earlyHeart);
    add('heart', b.has('ldl') ? `Heart disease in the family: take your latest cholesterol result${when('ldl')} to your next appointment, and say at what age your relative was affected.` : 'Heart disease in the family: mention it, and the age your relative was affected. Your doctor may suggest a cholesterol check.',
      { check: 'Cholesterol (lipid) test and a blood pressure check', age: early ? 'Heart guidelines ask doctors to take it into account when a father or brother was affected before 55, or a mother or sister before 65, as you noted.' : 'Heart guidelines look at whether a father or brother was affected before 55, or a mother or sister before 65. Tell your doctor the age if you can find out.', source: `${SRC.accaha}; ${SRC.chol}; ${SRC.lloyd}`, early });
  }
  if (has('stroke')) add('stroke', 'Stroke in the family: mention it, and the age it happened. Your doctor may suggest a blood pressure check.',
    { check: 'Blood pressure check', age: 'American guidance: all adults from 18; once a year from 40.', source: `${SRC.seshadri}; ${SRC.uspstfBp}` });
  if (has('chol')) {
    const fh = rows('chol').some(r => r.type === 'fh');
    add('chol', b.has('ldl') ? `High cholesterol in the family: take your latest cholesterol result${when('ldl')} to your next appointment.` : `High cholesterol in the family: ask your doctor about a cholesterol (lipid) test.${fh ? ' Say that a relative has the inherited kind: guidelines advise testing close relatives.' : ''}`,
      { check: 'Cholesterol (lipid) test', age: fh ? 'For the inherited kind, guidelines advise testing parents, brothers, sisters and children, whatever their age.' : 'Your doctor decides how often; American guidance starts adult checks from 20.', source: `${SRC.chol}; ${SRC.eas}`, fh });
  }
  if (has('cancer')) {
    const cs = rows('cancer'), type = t => cs.some(r => r.type === t);
    if (type('breast') || type('ovarian')) add('cancer-breast', 'Breast or ovarian cancer in the family: tell your doctor which relatives and at what ages. Your doctor can use a short family-history questionnaire to see whether a specialist family-history clinic is worth a visit.',
      { check: woman || !man ? 'Family-history questionnaire with your doctor; routine breast screening (mammogram)' : 'Family-history questionnaire with your doctor', age: woman || !man ? 'American guidance: routine breast screening every 2 years from 40 to 74. Your doctor may advise differently with a family history.' : null, source: `${SRC.brca}; ${SRC.breast}` });
    if (type('colorectal')) add('cancer-bowel', 'Bowel cancer in the family: tell your doctor which relative and the age it was found. Screening can start earlier with a family history.',
      { check: 'Bowel screening (a stool test or a colonoscopy; your doctor advises which)', age: 'US specialist guidance: from 40, or 10 years before the age your relative\'s was found if that is sooner, when a parent, brother, sister or child was affected. Routine screening starts at 45.', source: `${SRC.crcFam}; ${SRC.crc}` });
    if (type('prostate')) add('cancer-prostate', 'Prostate cancer in the family: tell your doctor which relative and at what age.',
      { check: man ? 'A talk with your doctor about the PSA blood test' : null, age: man ? 'American guidance: between 55 and 69 it is a personal decision made with your doctor. With a father or brother affected, ask when to have that talk.' : null, source: SRC.prostate });
    if (type('other') || type('unknown')) add('cancer', 'Cancer in the family: tell your doctor which relative, which kind and at what age. Screening advice can depend on family history.');
  }
  if (has('bone')) add('bone', 'Osteoporosis or a broken hip in the family: mention it at your next appointment.',
    { check: 'Bone density scan (DXA), when your doctor advises it', age: 'American guidance: women from 65, and sooner after the menopause for women with reasons such as a parent who broke a hip.', source: `${SRC.bone}; ${SRC.kanis}` });
  if (has('thal')) add('thal', `Thalassaemia in the family: tell your doctor. It matters for family planning${b.has('hba1c') ? ', and it can affect how an HbA1c result is read' : ''}.`);
  if (has('pcos')) add('pcos', 'PCOS in the family: mention it to your doctor.', { age: 'There is no routine test for relatives. Doctors go by symptoms such as irregular periods.', source: SRC.pcos });
  if (has('thyroid')) add('thyroid', `Thyroid condition in the family: mention it, especially if you often feel tired, cold or notice weight changes.${b.has('tsh') ? ` Take your latest TSH result${when('tsh')} with you.` : ''}`,
    { check: 'TSH blood test, if your doctor advises it', age: 'There is no routine screening age.', source: `${SRC.thyroid}; ${SRC.judgement}` });
  if (has('depression')) add('depression', 'Depression in the family: it is worth telling your doctor, as you would any other family condition. If your own mood has been low for two weeks or more, talk to your doctor or someone you trust.',
    { check: 'A few questions about mood at a routine visit', age: 'American guidance: all adults are asked.', source: SRC.dep });
  return out;
}

/* ---------- 2. Plan emphasis (opt-in) ---------- */
/** "Use this for my tips": off until the person switches it on. */
export const usesPlan = S => history(S).status === 'reported' && S?.family?.usePlan === true;
export function setUsePlan(S, on) { if (history(S).status !== 'reported') return false; if (on) S.family.usePlan = true; else delete S.family.usePlan; return true; }
const EMPH = Object.freeze({
  aerobic: { area: 'train', text: 'Keep at least 150 minutes of brisk movement a week: walking counts.', source: `${SRC.who}; ${SRC.dpp}; ${SRC.khera}` },
  fibre: { area: 'food', text: 'Have a high-fibre food at most meals: daal, chana, vegetables, fruit, wholegrain roti or oats.', source: SRC.fibre, prefer: ['fibre'] },
  dash: { area: 'food', text: 'Go easy on salt, and have plenty of vegetables, fruit and dahi or milk.', source: SRC.dash, prefer: ['veg', 'fruit', 'lowSalt'] },
  bpCheck: { area: 'check', text: 'Have your blood pressure checked once a year, at a clinic or pharmacy.', source: SRC.uspstfBp },
  bone: { area: 'train', text: 'Keep weight-bearing and strength work in your week: your Train plan already counts, and so does brisk walking.', source: SRC.boneEx },
  boneFood: { area: 'food', text: 'Have calcium-rich and protein foods most days: dahi, milk, paneer, daal, eggs or fish.', source: SRC.boneFood, prefer: ['calcium', 'protein'] },
  move: { area: 'train', text: 'Regular movement is linked with better mood in large studies. A daily walk counts.', source: SRC.schuch },
});
const FOODS_IN = Object.freeze({
  fibre: S => `Have a high-fibre food at most meals: ${nameFoods(S, [['daal'], ['chana'], ['vegetables'], ['fruit'], ['wholegrain roti', 'gluten'], ['oats', 'gluten']])}.`,
  dash: S => `Go easy on salt, and have plenty of ${nameFoods(S, [['vegetables'], ['fruit'], ['dahi or milk', 'dairy']], 'and')}.`,
  boneFood: S => `Have calcium-rich and protein foods most days: ${nameFoods(S, [['dahi', 'dairy'], ['milk', 'dairy'], ['paneer', 'dairy'], ['daal'], ['leafy greens'], ['eggs', 'egg'], ['fish', 'fish']])}.`,
});
const EMPH_FOR = Object.freeze({ diabetes: ['aerobic', 'fibre'], heart: ['aerobic', 'fibre'], stroke: ['aerobic', 'dash', 'bpCheck'], chol: ['aerobic', 'fibre'], bp: ['aerobic', 'dash', 'bpCheck'], bone: ['bone', 'boneFood'], depression: ['move'] });
export const EMPHASIS_NOTE = 'General advice that suits everyone, put first because of what you noted. It does not mean you have or will get the condition, and it never changes your targets.';
/**
 * General-advice emphasis, biggest overlap first. [] unless the person switched it on. A safety hold (injury rest, an
 * urgent blood result, illness) always wins: with hold: true the training lines are left out.
 * @returns [{ id, area: 'train'|'food'|'check', text, because: [condition labels], source, prefer? }]
 */
export function emphasis(S, { hold = false } = {}) {
  if (!usesPlan(S)) return [];
  const h = history(S), by = new Map();
  for (const r of h.rows) {
    if (r.k === 'diabetes' && (r.type === 'type1' || r.type === 'other')) continue; // lifestyle evidence is for type 2
    for (const id of EMPH_FOR[r.k] || []) { if (!by.has(id)) by.set(id, new Set()); by.get(id).add(NAMES[r.k]); }
  }
  return [...by.entries()].map(([id, set]) => ({ id, ...EMPH[id], ...(FOODS_IN[id] ? { text: FOODS_IN[id](S) } : {}), because: [...set] })).filter(x => !(hold && x.area === 'train')).sort((a, b) => b.because.length - a.because.length);
}

/* ---------- 3. Blood tests worth asking a doctor about ---------- */
const ASK = Object.freeze({ diabetes: [['hba1c', 'HbA1c'], ['glucose', 'fasting glucose']], heart: [['ldl', 'cholesterol (lipid profile)']], stroke: [['ldl', 'cholesterol (lipid profile)']], chol: [['ldl', 'cholesterol (lipid profile)']], thyroid: [['tsh', 'TSH']] });
/**
 * Blood tests worth asking a doctor about, from the conditions noted. The doctor decides; the app orders nothing.
 * bloods: saved results as ids or { id, at }. @returns [{ id, label, because: [labels], onFile: boolean, at: number|null }]
 */
export function markersToAsk(S, { bloods = [] } = {}) {
  const h = history(S); if (h.status !== 'reported') return [];
  const list = (bloods || []).map(x => (typeof x === 'string' ? { id: x } : x)).filter(x => x?.id), by = new Map();
  for (const r of h.rows) {
    if (r.k === 'diabetes' && (r.type === 'type1' || r.type === 'other')) continue;
    for (const [id, label] of ASK[r.k] || []) { if (!by.has(id)) by.set(id, { id, label, because: new Set() }); by.get(id).because.add(NAMES[r.k]); }
  }
  return [...by.values()].map(x => { const at = Math.max(0, ...list.filter(e => e.id === x.id && Number.isFinite(+e.at)).map(e => +e.at)); return { id: x.id, label: x.label, because: [...x.because], onFile: list.some(e => e.id === x.id), at: at || null }; });
}

/* ---------- 4. Sharing with the coach (opt-in) and the read-only signal for the daily brain ---------- */
// 18 Dec 2026 (department finding F1, brief §7A "Private sharing"): the switch used to save a flag and say "Your coach
// can now see the condition names" while nothing was sent. Now the person sees a preview (the exact fields and where
// they go), approves or declines, and only the approved snapshot goes through the existing coach sync (js/sync.js
// pushAll → profiles.family_share, which only the linked coach can read). Nothing is sent before approval, no free
// text ever, a condition added later waits for a new approval, withdrawing (or deleting the history) clears the coach
// copy at the next sync. S.family.share = { approved: [names], at, state: 'pending'|'delivered'|'unavailable'|
// 'withdrawing', sent?: last payload sent, sentAt?, error? }.
export const sharesCoach = S => history(S).status === 'reported' && S?.family?.shareCoach === true && Array.isArray(S.family.share?.approved);
const currentNames = S => [...new Set(history(S).rows.map(r => NAMES[r.k]))];
const coachOf = S => (typeof S?.cloud?.coach === 'string' && S.cloud.coach.trim()) || (S?.cloud?.coach ? 'your coach' : '');
export const SHARE_NOT_SENT = 'Not sent: which relative, which side of the family, the type, the age it started, and any notes.';
/** What approving would send and where. null when there is nothing to share (no history, or under 18). */
export function sharePreview(S) {
  const h = history(S); if (h.status !== 'reported') return null;
  const coach = coachOf(S), available = !!coach;
  return { fields: ['Condition names'], conditions: currentNames(S), available, notSent: SHARE_NOT_SENT,
    destination: available ? `${coach}, your linked coach, through your Shred account, the next time the app syncs` : null,
    status: available ? '' : 'Not available yet: you have no coach linked to this account. Nothing will be sent.' };
}
/** Approve the preview: a snapshot of today's names. Refused with no coach linked (nowhere to deliver). */
export function approveShare(S, now = Date.now()) {
  const p = sharePreview(S); if (!p?.available) return false;
  const sent = S.family.share?.sent; setShareCoach(S, true, now); if (sent) S.family.share.sent = sent;
  delete S.familyUnshare; return true;
}
/** Decline: nothing is set and nothing is sent. A share already delivered is withdrawn instead. */
export function declineShare(S, now = Date.now()) { if (S?.family?.share?.sent) return withdrawShare(S, now); if (S?.family) { delete S.family.shareCoach; delete S.family.share; } return true; }
/** Withdraw: off on the phone at once; the next sync clears the coach's copy. */
export function withdrawShare(S, now = Date.now()) {
  if (!S?.family) return false; delete S.family.shareCoach;
  if (S.family.share?.sent) S.family.share = { state: 'withdrawing', at: now, sent: S.family.share.sent }; else delete S.family.share;
  return true;
}
/** The bare state change (older tests use it): on = a snapshot of today's names, off = withdraw. The screen goes through
 *  sharePreview + approveShare, which also needs a linked coach. */
export function setShareCoach(S, on, now = Date.now()) {
  if (history(S).status !== 'reported') return false;
  if (!on) return withdrawShare(S, now);
  S.family.shareCoach = true; S.family.share = { approved: currentNames(S), at: now, state: 'pending' }; return true;
}
/** What the coach may see: null unless the person approved. Only approved names that are still on the list: never which
 *  relative, which side, a type or an age. */
export function forCoach(S) {
  if (!sharesCoach(S)) return null;
  const ok = new Set(S.family.share.approved);
  return { at: S.family.share.at, conditions: currentNames(S).filter(n => ok.has(n)) };
}
/** For js/sync.js: undefined = leave the coach copy alone; null = clear it; an object = send it. */
export function shareForSync(S) {
  if (S?.familyUnshare || S?.family?.share?.state === 'withdrawing') return null;
  // 25 Dec 2026: a profile that is no longer an adult's (age corrected, or unknown) must not leave an earlier copy with
  // the coach: clear it, never "leave it alone".
  if (!isAdult(S) && S?.family?.share?.sent) return null;
  const c = forCoach(S); if (!c) return undefined;
  const last = S.family.share.sent;
  return last && JSON.stringify(last) === JSON.stringify(c) && S.family.share.state === 'delivered' ? undefined : c;
}
/** After sync tried to send: ok, or the error message. A missing column means the server can't receive it yet. */
export function markShareSync(S, payload, ok, err = '', now = Date.now()) {
  if (payload === undefined) return;
  if (payload === null) { if (ok) { delete S.familyUnshare; if (S.family?.share?.state === 'withdrawing') delete S.family.share; } return; }
  const sh = S.family?.share; if (!sh) return;
  if (ok) Object.assign(sh, { state: 'delivered', sent: payload, sentAt: now }), delete sh.error;
  else if (/family_share|column|schema cache|PGRST204/i.test(err)) Object.assign(sh, { state: 'unavailable', error: 'server' });
  // anything else (offline, a timeout): still pending, tried again next sync
}
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** What the screen says about sharing, accurate to what has actually happened. */
export function shareStatus(S) {
  const sh = S?.family?.share, coach = coachOf(S) || 'your coach';
  if (S?.familyUnshare || sh?.state === 'withdrawing') return { state: 'withdrawing', text: 'Sharing is off. Your coach\'s copy will be removed the next time the app syncs.' };
  if (!sharesCoach(S)) return { state: 'off', text: 'Not shared. Nothing about your family history has been sent.' };
  const extra = currentNames(S).filter(n => !sh.approved.includes(n));
  if (extra.length) return { state: 'needs-approval', text: `You added ${extra.join(', ')}. It is not shared until you look at the preview again and approve it.` };
  if (sh.state === 'delivered') return { state: 'delivered', text: `Sent to ${coach} on ${day(sh.sentAt)}: ${sh.sent.conditions.join(', ')}.` };
  if (sh.state === 'unavailable') return { state: 'unavailable', text: 'Not available yet: your coach\'s side of the app can\'t receive this yet, so nothing was sent. It will go once it can, unless you withdraw.' };
  return { state: 'pending', text: `Approved. Waiting to send to ${coach} the next time the app syncs (it needs a connection).` };
}
/** For the daily brain: emphasis ids only (never the conditions), and only when "use this for my tips" is on. */
export function getFamilySignals(S, o = {}) {
  const e = emphasis(S, o);
  return { on: usesPlan(S), emphasis: e.map(x => x.id), food: [...new Set(e.flatMap(x => x.prefer || []))], lines: e.map(x => ({ id: x.id, area: x.area, text: x.text })) };
}

/** The Longevity tile. Counts entries (one per relative and condition): one mother with two conditions is 2 entries,
 *  never "2 relatives" (review 12 Dec 2026). */
export function tile(S) {
  // No entry point for under-18s: saving is blocked, so no tile and no "start" prompt (13 Dec 2026 review).
  // Unknown age keeps the tile (the screen asks); only a known age under 18 hides it.
  const age = S?.profile?.age; if (S?.profile?.ageBand === 'under18' || (age != null && age !== '' && Number.isFinite(+age) && +age < 18)) return null;
  const h = history(S), n = h.rows.length;
  if (h.status === 'reported') return { id: 'family', title: 'Family history', go: 'family', at: h.at, value: `${n}`, unit: n === 1 ? 'entry noted' : 'entries noted', sub: 'Private to you', dir: null };
  if (h.status === 'unanswered') return { id: 'family', title: 'Family history', go: 'family', at: null, value: null, unit: '', sub: null, dir: null };
  // "Not now", "prefer not to say", "don't know" and "none": answered, so never asked again by a re-check timer
  // (at: null keeps it out of js/lgnext.js due checks; answeredAt keeps the date). 13 Dec 2026 review.
  return { id: 'family', title: 'Family history', go: 'family', at: null, answeredAt: h.at, value: 'Answered', unit: '', sub: STATUS[h.status], dir: null };
}
