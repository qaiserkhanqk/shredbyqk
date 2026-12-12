// OA class, rheumatoid arthritis and axial spondyloarthritis programmes (js/rheum.js, js/rehab.js classState).
// Run: node tests/rheum-programmes.test.mjs
import { readFileSync } from 'node:fs';
import { RHEUM_CONDITIONS, CLASS_SESSIONS, CLASS_LEVEL_DOSE, BEFORE_YOU_START, safetyCardText, flareOn, todayKey } from '../js/rheum.js';
import { COND, CONDITIONS, classState, phaseExercises, evaluatePhase, carePlan, FLAG_ADVICE } from '../js/rehab.js';
import { LIB } from '../js/library.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const D = 864e5, now = Date.now();
const ids = ['oaClass', 'raExercise', 'axspa'];

check('the three programmes are ordinary rehab conditions', ids.every(id => COND[id] && CONDITIONS.includes(COND[id])));
check('every exercise (phases and flare versions) is in the exercise library',
  RHEUM_CONDITIONS.every(c => c.phases.every(p => [...p.exercises, ...(p.flare || [])].every(([id]) => LIB[id]))) && CLASS_SESSIONS.every(s => s.circuit.every(id => LIB[id])));
check('each has red flags with advice, 3 phases, evidence, and a pain check in every phase',
  ids.every(id => { const c = COND[id]; return c.flags.length >= 5 && c.flags.every(f => FLAG_ADVICE[f.level]) && c.phases.length === 3 && c.evidence.length > 100 && c.phases.every(p => p.criteria.some(k => k.type === 'pain')); }));
check('RA and axSpA need a diagnosis; the OA class keeps the under-45 check', COND.raExercise.needsDiagnosis && COND.axspa.needsDiagnosis && COND.oaClass.flags.some(f => /under 45/.test(f.q)));
check('axSpA leaves out the "worth a check for inflammatory back pain" question but keeps cauda equina', !COND.axspa.flags.some(f => /inflammatory back pain/.test(f.why || '')) && COND.axspa.flags.some(f => /bladder|bowel/.test(f.q) && f.level === 'emergency'));
check('axSpA asks about a red painful eye (uveitis) and pain after a fall', COND.axspa.flags.some(f => /eye/.test(f.q)) && COND.axspa.flags.some(f => /fall or a knock/.test(f.q)));
check('RA asks about a hot swollen joint and neck pain with tingling', COND.raExercise.flags.some(f => /hot, red and very swollen/.test(f.q)) && COND.raExercise.flags.some(f => /neck pain/.test(f.q)));
check('the OA class also lists under Hip; RA under Wrist & hand; axSpA under Upper back',
  COND.oaClass.alsoAreas.includes('Hip') && COND.raExercise.alsoAreas.includes('Wrist & hand') && COND.axspa.alsoAreas.includes('Upper back'));

// Wording rules (UAE health advertising): no treat/cure/prevent/heal, no promises, no ESCAPE-pain name or text.
const shown = JSON.stringify([RHEUM_CONDITIONS.map(c => ({ ...c, flags: c.flags, evidence: undefined })), CLASS_SESSIONS.map(s => [s.topic, s.text]), BEFORE_YOU_START]);
check('no "treat", "cure", "prevent", "heal" or "guarantee" in what users see', !/\b(treat|treats|treatment|treatments|cure|cures|prevent|prevents|heal|heals|guarantee)\b/i.test(shown), (shown.match(/\b(treat\w*|cure\w*|prevent\w*|heal\w*)/gi) || []).join());
check('no "accurate" or "validated" claims', !/\b(accurate|validated)\b/i.test(shown));
check('the ESCAPE-pain name is not in any user-facing text', !/escape/i.test(shown) && !/escape/i.test(JSON.stringify(RHEUM_CONDITIONS.map(c => c.evidence))));
const ui = readFileSync(new URL('../js/programmes-ui.js', import.meta.url), 'utf8');
check('the programme screen text avoids treat/cure/prevent', !/\b(treat|cure|prevent)/i.test(ui.replace(/^\s*\/\/.*$/gm, '')));

// Safety card.
check('every programme and the walking plan has a "talk to your doctor or physio before starting if…" card',
  [...ids, 'walking'].every(id => BEFORE_YOU_START[id]?.length >= 3 && /^Talk to your doctor or physio before starting if /.test(safetyCardText(id))));
check('the safety card shows before starting (programme notices)', ids.every(id => carePlan(COND[id], { irritability: 'moderate', sessionsPerWeek: 2, goal: 'daily' }).notices.some(n => n.kind === 'preStart' && /Talk to your doctor or physio/.test(n.text))));

// OA class: 12 sessions, each with an education topic and a source.
check('12 sessions, each with a topic, text, source and an 8-station circuit', CLASS_SESSIONS.length === 12 && CLASS_SESSIONS.every((s, i) => s.n === i + 1 && s.topic && s.text.length > 60 && /NICE|OARSI/.test(s.src) && s.circuit.length === 8));
check('two sessions a week at least', carePlan(COND.oaClass, { irritability: 'moderate', sessionsPerWeek: 1, goal: 'daily' }).sessionsPerWeek >= 2);
const plan = (checkins, extra = {}) => ({ startedAt: now - 30 * D, phaseStartedAt: now - 30 * D, checkins, ...extra });
const day = (n, during, nextMorning) => ({ at: now - n * D, during, ...(nextMorning != null ? { nextMorning } : {}) });
let st = classState(COND.oaClass, plan([]));
check('a new class starts at session 1, level 1, topic "What osteoarthritis is"', st.session === 1 && st.level === 1 && st.done === 0 && /What osteoarthritis is/.test(st.current.topic));
check('the circuit dose follows the level', phaseExercises(COND.oaClass, 0, plan([])).every(([, d]) => d === CLASS_LEVEL_DOSE[1]));
st = classState(COND.oaClass, plan([day(9, 2, 1), day(6, 3, 2)]));
check('pain within the limit and settled next morning → up a level each session', st.done === 2 && st.session === 3 && st.level === 3);
st = classState(COND.oaClass, plan([day(9, 2, 1), day(6, 2)]));
check('no next-morning answer yet → the level holds', st.level === 2);
st = classState(COND.oaClass, plan([day(9, 2, 1), day(6, 2, 1), day(3, 8, 6)]));
check('a flare-up (red) → down a level', st.level === 2 && st.light === 'red');
st = classState(COND.oaClass, plan([day(9, 2, 1), day(6, 5, 2)]));
check('a little over the limit (amber) → the level holds', st.level === 2 && st.light === 'amber');
st = classState(COND.oaClass, plan([day(9, 2, 1), { ...day(9, 6), at: now - 9 * D + 60e3 }]));
check('two check-ins on one day count as one session (the worst pain counts)', st.done === 1 && st.level === 1);
st = classState(COND.oaClass, plan(Array.from({ length: 14 }, (_, i) => day(28 - 2 * i, 1, 0))));
check('after 12 sessions the class is finished and stays on session 12', st.finished && st.done === 12 && st.session === 12 && st.level === 3);
check('sessions from before the programme started don\'t count', classState(COND.oaClass, plan([day(40, 1, 0)])).done === 0);
check('sessions 9–12 use the third circuit', phaseExercises(COND.oaClass, 2, plan(Array.from({ length: 9 }, (_, i) => day(20 - 2 * i, 1, 0)))).some(([id]) => id === 'bandedWalk'));
const ev = evaluatePhase(COND.oaClass, 0, plan([day(9, 2, 1), day(6, 2, 1), day(3, 2, 1), day(1, 2, 1)]));
check('phase 1 needs 4 class sessions, and 4 done meets it', ev.items.some(i => /4 class sessions done/.test(i.label) && i.met));
check('classState is null for programmes that are not classes', classState(COND.kneeOA, plan([])) === null);

// Flare days.
check('RA and axSpA have a lighter flare-day version in every phase', ['raExercise', 'axspa'].every(id => COND[id].flareVersion && COND[id].phases.every(p => p.flare?.length >= 4 && p.flare.length < p.exercises.length)));
check('flare day swaps the list; a normal day does not', JSON.stringify(phaseExercises(COND.raExercise, 1, {}, { flare: true })) === JSON.stringify(COND.raExercise.phases[1].flare) && phaseExercises(COND.raExercise, 1, {}).length === COND.raExercise.phases[1].exercises.length);
check('the flare list is gentle (no strength or loaded exercises)', ['raExercise', 'axspa'].every(id => COND[id].phases.every(p => p.flare.every(([x]) => !['gobletSquat', 'dbRow', 'stepUp', 'sidePlank', 'proneThoracicExt'].includes(x)))));
check('programmes without a flare version ignore the flag', JSON.stringify(phaseExercises(COND.kneeOA, 0, {}, { flare: true })) === JSON.stringify(phaseExercises(COND.kneeOA, 0, {})));

// flareOn: a safe getter.
check('flareOn: nothing set → false', flareOn({}) === false && flareOn(undefined) === false && flareOn(null, null) === false);
check('flareOn: odd shapes → false', flareOn({ flare: 'yes' }) === false && flareOn({ flare: 1 }) === false && flareOn({ flare: { on: 'true' } }) === false && flareOn({ flare: [] }) === false);
check('flareOn: S.flare === true → true', flareOn({ flare: true }) === true);
check('flareOn: { on | active | today: true } → true', flareOn({ flare: { on: true } }) && flareOn({ flare: { active: true } }) && flareOn({ flare: { today: true } }));
check('flareOn: a diary keyed by today\'s date → true; another date → false', flareOn({ flare: { [todayKey()]: true } }) && !flareOn({ flare: { '2000-01-01': true } }));
check('flareOn: the programme\'s own flare-day switch counts only for today', flareOn({}, { flareDay: todayKey() }) && !flareOn({}, { flareDay: todayKey(now - 2 * D) }));
check('flareOn: a getter that throws → false', flareOn({ get flare() { throw new Error('x'); } }) === false);

console.log(fails ? `${fails} FAILED` : 'rheum-programmes: all pass'); if (fails) process.exit(1);

// Flare diary link: an open flare in S.joints.flares turns on the flare-day version.
{
  const { flareOn: fo } = await import('../js/rheum.js');
  const today = new Date(); const k = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const ok1 = fo({ joints: { flares: [{ start: k }] } }) === true;
  const ok2 = fo({ joints: { flares: [{ start: '2020-01-01', end: '2020-01-05' }] } }) === false;
  console.log((ok1 && ok2 ? 'ok   ' : 'FAIL ') + 'flare diary: an open flare turns on flare-day programmes; a closed one does not');
  if (!(ok1 && ok2)) process.exitCode = 1;
}
