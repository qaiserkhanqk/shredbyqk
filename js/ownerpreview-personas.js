// Owner preview personas (QK, 2026-12-11): "View as" a woman, someone pregnant, a teen and so on, so the owner can see
// the screens his own (male) profile hides. Pure functions only: nothing here reads or writes storage. js/ownerpreview.js
// puts the result in an in-memory copy of the state; the real data is never touched.
// Every person here is made up. The cycle logs are demo data built with the real cycle model, so the screens behave
// exactly as they would for a woman who logged the same things.
import { blankState, giveConsent, setCategory, setSituation, logPeriodStart, logPeriodEnd, logDay } from './cycle/model.js';
import { applySetup } from './cycle/status.js';
import { startPregnancy, startPostpartum } from './cycle/pregnancy.js';
import { addDays } from './cycle/dates.js';

const DAY = 864e5;

/** The people QK can view the app as. cycle: whether period tracking is on for them (the app keeps it off under 18). */
export const PERSONAS = Object.freeze([
  { id: 'regular', label: 'Woman, regular cycle', age: 28, cycle: true },
  { id: 'pill', label: 'Woman on the pill', age: 26, cycle: true },
  { id: 'pmos', label: 'Woman with PMOS (previously called PCOS)', age: 30, cycle: true },
  { id: 'pregnant', label: 'Pregnant (about 20 weeks)', age: 31, cycle: true, pregnant: true },
  { id: 'breastfeeding', label: 'Breastfeeding (baby about 3 months old)', age: 32, cycle: true, breastfeeding: true },
  { id: 'perimenopause', label: 'Perimenopause', age: 49, cycle: true },
  { id: 'teen', label: 'Teen girl (15)', age: 15, cycle: false, minor: true },
  { id: 'ramadan', label: 'Woman in Ramadan (regular cycle)', age: 29, cycle: true, ramadan: true },
  // QK 2026-12-12: "I want to start my whole sign up again": an empty app in the sandbox, so sign-up starts from the
  // welcome screen and nothing he enters touches his real data.
  { id: 'fresh', label: 'New person: sign up from scratch', fresh: true, cycle: false },
]);
/** 30 Dec 2026: "Marking videos" (js/clip-mark-ui.js). Not a person to view as, so not in the picker: an empty adult record in which
 * other people's videos are read and corrected. The owner's height, injuries, history and plan are NOT carried in, so they
 * neither colour a stranger's result nor collect it. Age 30 only answers "is this an adult"; it is never saved with a clip. */
export const TEACH = { id: 'teach', label: 'Marking videos', age: 30, cycle: false, teach: true };
export const personaById = id => (id === TEACH.id ? TEACH : PERSONAS.find(p => p.id === id) || null);

/** A local calendar date 'YYYY-MM-DD' for an instant. */
export const localDay = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** The real state with this persona's profile laid over it. Returns a NEW object; `real` is never changed. */
export function applyPersona(real, id, now = Date.now()) {
  const p = personaById(id); if (!p) throw new Error('unknown persona');
  if (p.fresh) return {}; // no profile: the welcome screen and the whole sign-up show
  if (p.teach) return { profile: { signedUp: true, startedAt: now, age: p.age, ageBand: '18+' } };
  const s = structuredClone(real && typeof real === 'object' ? real : {});
  delete s.cloud; // no coach-server session in a preview
  const pr = s.profile = { ...(s.profile || {}) };
  Object.assign(pr, {
    sex: 'female', gender: 'woman', age: p.age, ageBand: p.minor ? 'under18' : '18+',
    pregnant: !!p.pregnant, breastfeeding: !!p.breastfeeding, breastfeedingFrom: p.breastfeeding ? { cycle: true } : {},
  });
  if (p.ramadan) { const d0 = new Date(now); d0.setHours(0, 0, 0, 0); pr.ramadan = { start: d0.getTime() - 5 * DAY, until: d0.getTime() + 25 * DAY }; }
  else if (pr.ramadan) pr.ramadan = { ...pr.ramadan, until: Math.min(pr.ramadan.until || 0, now - 1) };
  s.food = { ...(s.food || {}), cycleOn: !!p.cycle };
  return s;
}

/** The cycle feature flags for this persona, starting from the real ones (only period tracking itself changes). */
export const personaFlags = (flags, id) => ({ ...(flags || {}), cycleTracking: !!personaById(id)?.cycle });

const CATS = ['pain', 'energy', 'mood', 'cravings', 'sleep', 'bloating', 'breasts', 'headache', 'appetite', 'training'];
const GROUP_CATS = { pregnant: ['nausea', 'heartburn', 'swelling', 'backPain'], breastfeeding: ['afterBirthBleeding', 'healingPain'], perimenopause: ['hotFlushes', 'focus', 'aches'] };
/** Days before today of each period start, oldest first, and the period length. */
const STARTS = {
  regular: { back: [162, 134, 106, 77, 49, 21], len: 5 },
  ramadan: { back: [160, 132, 104, 76, 48, 20], len: 5 },
  pill: { back: [158, 130, 102, 74, 46, 18], len: 4 },
  pmos: { back: [231, 193, 145, 104, 52, 17], len: 6 },
  perimenopause: { back: [220, 196, 151, 120, 58, 31], len: 5 },
  pregnant: { back: [220, 191, 163], len: 5 },
  breastfeeding: { back: [], len: 5 },
};
const SETUP = {
  regular: { contraception: 'no', regularity: 'regular', affects: ['none'] },
  ramadan: { contraception: 'no', regularity: 'regular', affects: ['none'] },
  pill: { contraception: 'pill', regularity: 'regular', affects: ['none'] },
  pmos: { contraception: 'no', regularity: 'irregular', affects: ['pmos'] },
  perimenopause: { contraception: 'no', regularity: 'irregular', affects: ['perimenopause'] },
  pregnant: { contraception: 'no', affects: ['pregnant'] },
  breastfeeding: { contraception: 'no', affects: ['breastfeeding'] },
};

/** Demo cycle data for this persona as of `today` ('YYYY-MM-DD'), or null when period tracking is off for them. */
export function demoCycle(id, today, owner = 'owner-preview') {
  const p = personaById(id); if (!p?.cycle) return null;
  const at = `${addDays(today, -240)}T09:00:00.000Z`, opt = { today, at };
  const s = giveConsent(blankState(owner), at);
  for (const c of [...CATS, ...(GROUP_CATS[id] || [])]) setCategory(s, c, true, { at });
  const plan = STARTS[id], starts = plan.back.map(n => addDays(today, -n));
  for (const st of starts) {
    const per = logPeriodStart(s, st, opt);
    logPeriodEnd(s, per.id, addDays(st, plan.len - 1), opt);
    // Her own logs: pain on the first days, lower energy and bloating in the days before (a repeating pattern).
    logDay(s, st, { pain: 'moderate', energy: 'low', mood: 'okay', bloating: 'mild' }, opt);
    logDay(s, addDays(st, 1), { pain: 'mild', energy: 'low', sleep: 'ok' }, opt);
    for (const b of [2, 3, 4]) logDay(s, addDays(st, -b), { energy: 'low', cravings: 'some', bloating: 'moderate', breasts: 'mild', mood: b === 2 ? 'irritable' : 'okay' }, opt);
  }
  // Recent days, so Home and the Cycle screen have something from this week.
  for (const b of [3, 2, 1]) logDay(s, addDays(today, -b), { energy: b === 1 ? 'usual' : 'low', sleep: 'good', mood: 'good', training: 'usual' }, opt);
  applySetup(s, { ...SETUP[id], at }, setSituation, { at });
  if (id === 'pregnant') {
    startPregnancy(s, { dueDate: addDays(today, 140), today, at });
    for (const b of [6, 4, 2, 1]) logDay(s, addDays(today, -b), { nausea: b > 3 ? 'moderate' : 'mild', heartburn: 'mild', backPain: b === 1 ? 'mild' : 'none' }, opt);
  }
  if (id === 'breastfeeding') {
    startPostpartum(s, { birthDate: addDays(today, -95), today, at });
    for (const b of [5, 3, 1]) logDay(s, addDays(today, -b), { afterBirthBleeding: 'none', healingPain: b > 3 ? 'mild' : 'none', sleep: 'poor' }, opt);
  }
  if (id === 'perimenopause') for (const b of [9, 6, 4, 2, 1]) logDay(s, addDays(today, -b), { hotFlushes: b % 2 ? 'moderate' : 'mild', focus: 'mild', aches: 'mild', sleep: 'poor' }, opt);
  return s;
}
