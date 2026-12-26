// The short guided physical check (26 Dec 2026, Longevity brief section 04). Pure: rules, records and comparison. The
// screen is js/lg-phys-ui.js. Private: records live in S.lg.physical and never leave the phone (tests/lg-privacy).
//
// Reused: the 30-second chair count (js/rom.js chairStand30), Timed up and go (js/assess.js tug), the pre-test questions
// (js/ir-care.js preTestCheck) and the one safety decision (js/activity-gate.js). This is a self-guided adaptation of
// clinic tests: it gives no risk grade, no norm and no prediction, and it is not the Short Physical Performance Battery.
//   Chair rise: CDC STEADI "30-Second Chair Stand": straight-back chair without arm rests, seat about 43 cm (17 in),
//   against a wall; arms crossed on the chest; count full stands in 30 seconds. The CDC form is for a trained person and
//   scores 0 when the arms are used. Here a trial with arms or help is kept as its own kind and never compared.
//   Usual walking speed: measured metres divided by seconds. OFF until a clinician reviews it (guidedWalk).
import { activityGate } from './activity-gate.js';
import { preTestCheck } from './ir-care.js';
import { lifeStage } from './lifestage.js';
import { localDate } from './lg-core.js';
import { deviceTz } from './lg-history.js';
import { launchFlag } from './launch-flags.js';
import { safetyAnswered } from './exercise-safety.js';

const DAY = 864e5, isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
export const PHYS_V = 'phys-1';
export const RETEST_DAYS = 28; // [J] four weeks, our judgement; listed for clinician review
export const REAL_CHANGE = Object.freeze({ chair: 2, tug: null, walk4: null, own: null }); // [J] fewer than 2 rises is called "about the same"
export const GOALS = Object.freeze([
  { id: 'stairs', label: 'Climb stairs', test: 'chair', why: 'Standing up from a chair uses the same leg muscles as stairs.' },
  { id: 'walk', label: 'Walk without help', test: 'walk4', alt: 'tug', why: 'This times a short walk at your usual pace.' },
  { id: 'shopping', label: 'Carry my shopping', test: 'chair', why: 'Leg strength helps you lift and carry. This gives you a starting point.' },
  { id: 'floor', label: 'Get up from the floor', test: 'chair', why: 'Leg strength helps here. A chair is a steadier place to start than the floor.' },
  { id: 'sport', label: 'Keep up my sport', test: 'own', why: 'A task you already know and can repeat tells you more than an easy test.' },
  { id: 'custom', label: 'Something else', test: 'chair', why: 'A chair is a simple place to start for most everyday goals.' },
]);
export const TESTS = Object.freeze({
  chair: { title: '30-second chair rise', unit: 'times', min: 0, max: 60, whole: true, timer: 30,
    how: ['Use a firm chair with no arms, against a wall.', 'Sit in the middle, feet flat, arms crossed on your chest.', 'On Start, stand up fully and sit back down, as many times as is comfortable in 30 seconds.', 'Count each full stand. Stop at any time.'] },
  tug: { title: 'Timed up and go', unit: 'seconds', min: 3, max: 180, lower: true,
    how: ['Put a mark 3 metres from the front of a firm chair.', 'Start sitting. On Start, stand, walk to the mark at your usual pace, turn, walk back and sit down.', 'Use your walking aid if you normally use one.', 'Stop the timer when you are sitting again.'] },
  walk4: { title: 'Usual walking speed', unit: 'm/s', min: 0.05, max: 3,
    how: ['Measure 4 metres in a straight, clear line with a tape and mark both ends.', 'Stand still with your toes on the first mark.', 'Ask a helper to time you: start when you start to move, stop when your first foot crosses the end mark.', 'Walk at your usual pace, as if walking down the street.'] },
  own: { title: 'A task you already know', unit: '', min: 0, max: 100000,
    how: ['Pick something you do often and can repeat in the same way, such as a time over a known route or a number of repetitions.', 'Do it as you normally would. This is not a maximum effort test.'] },
});
export const STOPS = Object.freeze([['none', 'I finished it'], ['tired', 'I got tired'], ['unsteady', 'I felt unsteady'], ['pain', 'Pain'], ['unwell', 'I felt unwell'], ['other', 'Another reason']]);
export const PRE = Object.freeze([['space', 'Is the space around you clear and the floor dry?'], ['support', 'Is there a wall, worktop or person close enough to hold?'], ['unsteady', 'Have you fallen in the past year, or do you feel unsteady or unwell today?']]);

export const physOn = () => launchFlag('guidedCheck');
export const walkOn = () => physOn() && launchFlag('guidedWalk');
const tzOf = S => S?.profile?.tz || deviceTz();
const box = S => { const lg = (S.lg ||= {}); if (!isObj(lg.physical)) lg.physical = {}; return lg.physical; };
export const peek = S => (isObj(S?.lg?.physical) ? S.lg.physical : {});
export const history = S => (Array.isArray(peek(S).log) ? peek(S).log.filter(r => isObj(r) && !r.deleted && r.id && r.at) : []).sort((a, b) => a.at - b.at);
/** The test for a goal: only one that is switched on. */
export const testFor = goal => { const g = GOALS.find(x => x.id === goal) || GOALS.at(-1); return g.test === 'walk4' && !walkOn() ? g.alt : g.test; };
export const choices = () => ['chair', 'tug', ...(walkOn() ? ['walk4'] : []), 'own'];

/**
 * May a physical test start now? Asked before offering, at every start and at every resume. Never cached.
 * answers: the three pre-test answers, given fresh each time. → { ok, why, text }.
 */
export function mayStart(S, { now = Date.now(), tz = tzOf(S), answers = null } = {}) {
  const no = (why, text) => ({ ok: false, why, text });
  let g; try { g = activityGate(S, { now, tz }); } catch { return no('unknown', 'We could not check whether a physical test suits you today, so none is offered.'); }
  if (!g.exercise) return no(g.reason || 'gate', g.text);
  if (S?.rehab?.active) return no('rehab', 'You have a rehab plan. Do any movement tests inside it, or ask your physio. Nothing here changes that plan.');
  const p = S?.profile || {}, a = +p.age;
  if (p.ageBand === 'under18' || (a > 0 && a < 18)) return no('minor', 'This check is for adults. Ask a parent and a physio or doctor about movement tests.');
  if (!(a > 0)) return no('age', 'Add your age under Me, Profile first.');
  let st; try { st = lifeStage(S); } catch { return no('unknown', 'We could not check whether a physical test suits you today, so none is offered.'); }
  if (st.pregnant || p.pregnant) return no('pregnancy', 'This check is not offered during pregnancy. Your midwife or doctor can advise on movement tests.');
  if (st.postpartum) return no('postpartum', 'This check is not offered after a recent birth. Your midwife, physio or doctor can advise when to start.');
  // 26 Dec 2026: the sign-up safety check (chest pain, fainting, breathlessness) can be skipped. A skip is not an answer, so no test starts on it.
  if (!safetyAnswered(S)) return no('safety-check', 'First answer one safety check about chest pain, fainting and what a doctor has told you. It is in your health profile and takes a few seconds.');
  if (!answers) return { ok: true, why: 'ask', text: '' };
  const r = preTestCheck(answers);
  if (r.ok) return { ok: true, why: null, text: '' };
  return no(r.why, { unanswered: 'Answer the three questions first.', unsteady: 'Do not do this test alone today. A physio or doctor can do it with you beside them. If you feel unwell now, get help.',
    'no-space': 'Clear the space and dry the floor first, or leave it for another day.', 'no-support': 'Set up next to a wall or worktop, or have someone beside you, then start.' }[r.why]);
}

export function setGoal(S, id, text = '', now = Date.now()) { const b = box(S); b.goal = { id, text: id === 'custom' ? String(text).trim().slice(0, 80) : '', at: now }; delete b.goalSkipped; return b.goal; }
export function skipGoal(S, now = Date.now()) { box(S).goalSkipped = now; }
export const goalText = g => (!g ? '' : g.id === 'custom' ? g.text || 'Something else' : GOALS.find(x => x.id === g.id)?.label || '');
export function saveDraft(S, d, now = Date.now()) { box(S).draft = { test: d.test, setup: { ...(d.setup || {}) }, at: now }; } // no safety answer is ever kept in a draft: it is asked again
export const dropDraft = S => { if (isObj(S?.lg?.physical)) delete S.lg.physical.draft; };

/** Checks one trial. → { value, kind } or { error }. A blank is never a zero; a real zero is kept as zero. */
export function readTrial(test, x = {}) {
  const T = TESTS[test]; if (!T) return { error: 'Choose a test.' };
  const s = x.setup || {}, n = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  if (test === 'walk4') {
    const m = n(s.metres), t = n(s.secs);
    if (m === null || !s.measured) return { error: 'Measure the distance with a tape and confirm it. Without that there is no speed.' };
    if (m !== 4) return { error: 'This test uses exactly 4 metres.' };
    if (t === null || t <= 0 || !s.timedByHelper) return { error: 'Ask a helper to time you with a stopwatch. Without a reliable time there is no speed.' };
    const v = m / t; if (v < T.min || v > T.max) return { error: 'That time does not fit a walk over 4 metres. Please check it.' };
    return { value: v, kind: s.assisted ? 'assisted' : 'usual' };
  }
  const v = n(x.value); if (v === null) return { error: test === 'chair' ? 'Enter how many times you stood up. If you could not stand once, enter 0.' : 'Enter your result.' };
  if (v < T.min || v > T.max || (T.whole && !Number.isInteger(v))) return { error: 'Please check that number.' };
  if (test === 'own' && !(String(s.task || '').trim() && String(s.unit || '').trim())) return { error: 'Write what you did and what the number counts.' };
  return { value: v, kind: s.assisted || s.arms ? 'assisted' : 'usual' };
}
/** Save a finished trial. stop other than 'none': kept as a stopped attempt with no value. */
export function saveTrial(S, { test, value = null, setup = {}, stop = 'none', src = 'manual' }, { now = Date.now(), tz = tzOf(S) } = {}) {
  const base = { id: `pc-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, at: now, day: localDate(now, tz), tz, test, v: PHYS_V, setup: { ...setup }, src, rev: 1 };
  const b = box(S); if (!Array.isArray(b.log)) b.log = [];
  if (stop !== 'none') { const rec = { ...base, status: 'stopped', stop, value: null }; b.log.push(rec); delete b.draft; return { rec }; }
  const r = readTrial(test, { value, setup }); if (r.error) return r;
  const twin = b.log.find(x => isObj(x) && !x.deleted && x.test === test && x.status === 'done' && x.value === r.value && Math.abs(now - x.at) < 6e4 && JSON.stringify(x.setup) === JSON.stringify(setup));
  if (twin) return { rec: twin, duplicate: true };
  const rec = { ...base, status: 'done', kind: r.kind, stop: 'none', value: r.value }; b.log.push(rec); delete b.draft; return { rec };
}
export function correctTrial(S, id, { value = null, setup = {} }, now = Date.now()) {
  const r = history(S).find(x => x.id === id); if (!r || r.status !== 'done') return { error: 'That check is not there any more.' };
  const t = readTrial(r.test, { value, setup }); if (t.error) return t;
  (r.trail ||= []).push({ at: now, was: { value: r.value, setup: r.setup, kind: r.kind } }); Object.assign(r, { value: t.value, kind: t.kind, setup: { ...setup }, rev: (r.rev || 1) + 1 }); return { rec: r };
}
export function deleteTrial(S, id, now = Date.now()) { const l = peek(S).log, i = Array.isArray(l) ? l.findIndex(x => x?.id === id) : -1; if (i < 0) return false; l[i] = { id, at: l[i].at, deleted: true, deletedAt: now }; return true; }
/** How stairs (or the member's goal) felt in daily life. Its own observation: never mixed with a test result. */
export function saveDaily(S, ans, { now = Date.now(), tz = tzOf(S) } = {}) { const b = box(S), day = localDate(now, tz); b.daily = (Array.isArray(b.daily) ? b.daily : []).filter(d => d?.day !== day); if (ans) b.daily.push({ day, at: now, goal: b.goal?.id || null, ans }); }
export const lastDaily = S => (Array.isArray(peek(S).daily) ? peek(S).daily.filter(isObj) : []).at(-1) || null;

/** Two trials may be compared only when the test, its version and the whole set-up are the same. An unknown chair height is
 *  only the same as another unknown one when nothing else differs, and it is said so. */
export function sameSetup(a, b) {
  if (!a || !b || a.test !== b.test || a.v !== b.v || a.kind !== b.kind || a.src !== b.src) return false;
  const k = ['chairCm', 'arms', 'assisted', 'aid', 'metres', 'task', 'unit'], n = v => (v === undefined || v === '' || v === false ? null : typeof v === 'string' ? v.trim().toLowerCase() : v);
  return k.every(x => n(a.setup?.[x]) === n(b.setup?.[x]));
}
/** The newest finished trial against the one before it with the same set-up. */
export function compare(S, rec = history(S).filter(r => r.status === 'done').at(-1)) {
  if (!rec) return null;
  const before = history(S).filter(r => r.status === 'done' && r.at < rec.at && r.test === rec.test), prev = before.filter(r => sameSetup(r, rec)).at(-1);
  if (!prev) return { rec, prev: null, changed: before.length > 0 };
  const d = rec.value - prev.value, line = REAL_CHANGE[rec.test], lower = !!TESTS[rec.test].lower;
  const word = line == null ? null : Math.abs(d) < line ? 'same' : (d > 0) !== lower ? 'better' : 'lower';
  return { rec, prev, d, word };
}
export const show = r => (!r ? '' : r.status === 'stopped' ? 'Stopped early, no result' : r.test === 'chair' ? `${r.value} time${r.value === 1 ? '' : 's'} in 30 seconds` : r.test === 'walk4' ? `${r.value.toFixed(2)} m/s over ${r.setup.metres} metres` : r.test === 'tug' ? `${r.value} seconds` : `${r.value} ${r.setup.unit}`);

/** What the page's one leading action needs to know. */
export function status(S, { now = Date.now(), tz = tzOf(S) } = {}) {
  if (!physOn()) return null;
  const may = mayStart(S, { now, tz }); if (!may.ok && may.why !== 'safety-check') return { state: 'held' }; // the check is still offered; its first screen then asks for the safety answers
  const p = peek(S), done = history(S).filter(r => r.status === 'done').at(-1), last = history(S).at(-1);
  if (p.draft && TESTS[p.draft.test] && now - p.draft.at < 7 * DAY) return { state: 'draft', title: TESTS[p.draft.test].title };
  if (!last && !p.goalSkipped) return { state: 'goal', line: p.goal ? `Next: a first check for "${goalText(p.goal).toLowerCase()}".` : 'What do you want to keep doing easily as you get older?', why: 'Choose one thing, and we suggest one short check for it.', cta: p.goal ? 'Continue my check' : 'Choose a goal' };
  if (done && now - done.at >= RETEST_DAYS * DAY) return { state: 'due', line: `Your ${TESTS[done.test].title.toLowerCase()} is ${Math.floor((now - done.at) / (7 * DAY))} weeks old.`, why: 'Do it again with the same set-up to compare.', cta: 'Do it again' };
  return { state: 'none', nextAt: done ? done.at + RETEST_DAYS * DAY : null };
}
