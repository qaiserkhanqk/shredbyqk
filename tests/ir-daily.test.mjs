// Injury & Recovery brief §01 (25 Dec 2026, care helper): what the one daily card says and offers (js/ir-daily.js).
// Run: TZ=Asia/Dubai node tests/ir-daily.test.mjs   (and again with TZ=Asia/Karachi)
import fs from 'fs';
import { dailyCard, whyPlan, placeOf, equipmentOf, minutesOf, STATES, MAY_BLOCKS } from '../js/ir-daily.js';
import { T, fmt } from '../js/ir-text.js';
import { COND, CONDITIONS, phaseExercises, pauseForFlag } from '../js/rehab.js';
import { flagAck } from '../js/rehab-flow.js';
import { LIB } from '../js/library.js';
import { LAUNCH_FLAGS, launchFlag } from '../js/launch-flags.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600) : ''}`); };
const NOW = new Date(2026, 11, 25, 10, 0, 0).getTime(), DAY = 864e5;
const plan = (cond = 'mcl', over = {}) => ({ cond, startedAt: NOW - 10 * DAY, phase: 0, phaseStartedAt: NOW - 10 * DAY, injured: 'L', diagnosed: true, acts: ['Walk downstairs comfortably'], psfs: [], checkins: [], tests: [], kneeTests: [], notes: [], consult: { irritability: 'low', goal: 'daily', duration: 'recent' }, painLimit: 4, sessionsPerWeek: 3, lastReassessAt: NOW, ...over });
const ctxOf = (p, over = {}) => { const c = COND[p.cond]; return { S: { rehab: { active: p }, profile: { age: 30 } }, cond: c, list: phaseExercises(c, p.phase, p, {}), limit: p.painLimit, week: { done: 0, want: 3 }, may: { ok: true }, now: NOW, ...over }; };

// ---------- an ordinary day ----------
let p = plan(), m = dailyCard(ctxOf(p));
ok('ordinary day: Start is the one main action', m.state === 'ordinary' && m.main.kind === 'start' && m.showStart && !m.demoted && T[m.main.key] === 'Start today\'s session', m);
ok('body part and side come from the plan', m.place.area === 'aKnee' && m.place.side === 'left' && fmt(T.placeL, T.aKnee) === 'Left knee');
ok('phase name and count are the programme\'s own', m.phase.name === COND.mcl.phases[0].name && m.phase.index === 1 && m.phase.count === COND.mcl.phases.length);
ok('the goal is the member\'s own activity from intake', m.goal.text === 'Walk downstairs comfortably' && m.goal.source === 'intake-activity');
ok('session size is the real list: count, a minutes estimate, equipment', m.size.n === phaseExercises(COND.mcl, 0, p, {}).length && m.size.minutes > 0 && Array.isArray(m.size.equipment));
ok('the card never implies anyone is watching', m.unmonitored === true);
ok('a later phase shows its own index', dailyCard(ctxOf(plan('mcl', { phase: 1 }))).phase.index === 2);
ok('right side, and no side for a back programme', dailyCard(ctxOf(plan('mcl', { injured: 'R' }))).place.side === 'right' && dailyCard(ctxOf(plan('lbp'))).place.side === null && dailyCard(ctxOf(plan('lbp'))).place.area === 'aLowerBack');
ok('no side recorded: none shown (never guessed)', dailyCard(ctxOf(plan('mcl', { injured: null }))).place.side === null);
ok('no goal recorded: none shown (never invented)', dailyCard(ctxOf(plan('mcl', { acts: [], consult: null }))).goal === null);
ok('every programme in the catalogue gets a place key and a phase', CONDITIONS.every(c => { const x = dailyCard(ctxOf(plan(c.id))); return x && x.place.area && T[x.place.area] && x.phase?.name; }), CONDITIONS.filter(c => !dailyCard(ctxOf(plan(c.id)))?.place.area).map(c => c.id));
ok('no programme, or one this build does not know: no card', dailyCard({ S: { rehab: { active: null } } }) === null && dailyCard({ S: { rehab: { active: plan('nope') } }, cond: COND.nope }) === null);

// ---------- the single next step ----------
ok('first movement check comes before Start', (x => x.state === 'first-test' && x.main.kind === 'tests' && !x.showStart)(dailyCard(ctxOf(p, { firstTest: true }))));
ok('a morning answer that is due leads', (x => x.state === 'morning' && x.main.kind === 'morning' && !x.showStart)(dailyCard(ctxOf(p, { morningDue: true }))));
ok('then the weekly check-in', (x => x.state === 'weekly' && x.main.kind === 'weekly' && !x.showStart)(dailyCard(ctxOf(p, { weeklyDue: true }))));
ok('morning comes before weekly when both are due', dailyCard(ctxOf(p, { morningDue: true, weeklyDue: true })).state === 'morning');
ok('checked in today: resting, the next step is progress, not Start', (x => x.state === 'resting' && x.main.kind === 'progress' && !x.showStart && x.line === 'sDoneLine')(dailyCard(ctxOf(p, { doneToday: true }))));
ok('the week\'s sessions are done: a rest day, no make-up Start', (x => x.state === 'resting' && !x.showStart && x.line === 'sWeekDoneLine')(dailyCard(ctxOf(p, { week: { done: 3, want: 3 } }))));
ok('nothing fits the current limits: a clear review step, not an empty Start', (x => x.state === 'none' && x.main.kind === 'help' && !x.showStart)(dailyCard(ctxOf(p, { list: [] }))));

// ---------- anything that stops exercise: never Start ----------
const paused = plan(); pauseForFlag(paused, 'assess', [{ q: 'The knee gave way.' }], 'Session stop', NOW);
m = dailyCard(ctxOf(paused));
ok('paused: the next step is help; Start is not offered', m.state === 'paused' && m.main.kind === 'help' && !m.showStart && m.hold.id === 'paused', m);
ok('paused wins over a due check-in, a finished week and a first test', ['morningDue', 'weeklyDue', 'firstTest', 'doneToday'].every(k => dailyCard(ctxOf(paused, { [k]: true })).state === 'paused'));
const urgent = plan('mcl', { flagAck: flagAck('urgent', [{ q: 'Calf is hot and swollen.' }], NOW) });
m = dailyCard(ctxOf(urgent));
ok('an open urgent warning sign: urgent, help is the action, never Start', m.state === 'urgent' && m.main.kind === 'help' && !m.showStart && T[m.main.key] === 'See what to do now', m);
const emerg = plan('mcl', { flagAck: flagAck('emergency', [{ q: 'Chest pain.' }], NOW) });
ok('an open emergency sign: "Get help now"', (x => x.state === 'urgent' && T[x.main.key] === 'Get help now' && !x.showStart)(dailyCard(ctxOf(emerg))));
const sWarn = ctxOf(plan()); sWarn.S.rehab.warning = flagAck('urgent', [{ q: 'New numbness.' }], NOW);
ok('a warning sign held on the member (not on the plan) stops Start too', (x => x.state === 'urgent' && !x.showStart)(dailyCard(sWarn)));
for (const r of MAY_BLOCKS) ok(`today's decision says no (${r}): held, never Start`, (x => x.state === 'held' && !x.showStart && x.main.kind === 'help')(dailyCard(ctxOf(p, { may: { ok: false, reason: r, text: 'Exercise is off for now.' } }))));
ok('today\'s decision could not be read (null): treated as a no', (x => x.state === 'held' && !x.showStart && x.line === 'sCheckLine')(dailyCard(ctxOf(p, { may: null }))));
ok('a decision reason that does not stop rehab (rest day) leaves Start', dailyCard(ctxOf(p, { may: { ok: false, reason: 'rest-day' } })).state === 'ordinary');
ok('the activity gate naming a medical reason stops Start', (x => x.state === 'held' && !x.showStart)(dailyCard(ctxOf(p, { gate: { reasons: ['medical'], reason: 'medical', text: 'Exercise is off.' } }))));
// Every state except 'ordinary' has showStart false, across every stop combination tried above.
{ const all = [ctxOf(paused), ctxOf(urgent), ctxOf(emerg), sWarn, ctxOf(p, { firstTest: true }), ctxOf(p, { morningDue: true }), ctxOf(p, { weeklyDue: true }), ctxOf(p, { doneToday: true }), ctxOf(p, { list: [] }), ctxOf(p, { may: null })].map(dailyCard);
  ok('Start is offered in the ordinary state only', all.every(x => x.state !== 'ordinary' && !x.showStart && x.main.kind !== 'start') && STATES.includes('ordinary'), all.map(x => x.state)); }
// A hold that does not stop exercise keeps Start but not as the filled button.
const flare = plan('mcl', { checkins: [{ at: NOW - 2 * DAY, during: 9, after: 8, nextMorning: 8 }, { at: NOW - DAY, during: 9, after: 8, nextMorning: 8 }], usualMorning: 1 });
m = dailyCard(ctxOf(flare));
ok('two flare-ups in a row: Start stays but steps back; the review notice leads', m.state === 'ordinary' && m.demoted === true && m.hold?.id === 'review', m.hold);

// ---------- helpers ----------
ok('minutes: sets count a minute each, holds their time plus rest, stated minutes as given', minutesOf([['a', '3×10'], ['b', '5×30 s'], ['c', '20–30 min daily'], ['d', 'as able']]) === 30 && minutesOf([]) === null);
ok('equipment: household things left out, real kit named by text key', (e => e.includes('eBand') && !e.includes('eWall'))(equipmentOf([['x', ''], ['y', ''], ['z', '']], { x: { equipment: 'Band' }, y: { equipment: 'Wall' }, z: { equipment: 'Bodyweight' } })) && equipmentOf([['q', '']], { q: { equipment: 'None' } }).length === 0);
ok('every equipment name in the rehab catalogue maps to a text key', (() => { const seen = new Set(); for (const c of CONDITIONS) for (const ph of c.phases) for (const [id] of ph.exercises) seen.add(id); return equipmentOf([...seen].map(id => [id, '']), LIB).every(k => typeof T[k] === 'string'); })());
ok('placeOf: a sided part with no side recorded', placeOf(COND.mcl, {}).side === null);

// ---------- "Why this plan?" ----------
let w = whyPlan(ctxOf(p, { unmet: ['Pain 4/10 or less on 3 days'] })).map(x => x[0]);
ok('why: source, phase, pain rule, what is still needed, unknowns, unmonitored, sources', ['whyFromYou', 'whyPhase', 'whyPain', 'whyNext', 'whyUnknown', 'whyNobody', 'whyNobody2', 'whySources'].every(k => w.includes(k)), w);
ok('why: a clinician-mode confirmation is named as unverified', whyPlan(ctxOf(plan('mcl', { confirmedBy: 'A. Physio' })))[0][0] === 'whyConfirmed' && /has not verified who that is/.test(T.whyConfirmed));
ok('why: a self-picked programme says nobody confirmed it', whyPlan(ctxOf(plan('mcl', { diagnosed: false })))[0][0] === 'whyFromPick');
ok('why: persistent pain adds the two lines that do not equate pain with harm', (x => x.includes('ppLine') && x.includes('ppLine2'))(whyPlan(ctxOf(plan('lbp', { consult: { duration: 'persistent' } }))).map(x => x[0])) && /Hurting does not mean you are harming it/.test(T.ppLine2));

// ---------- wording ----------
const BANNED = /\b(accurate|accuracy|validated|diagnos(e|es|ed|ing)|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
const all = Object.entries(T);
ok('no banned word in any line', all.every(([, v]) => !BANNED.test(v)), all.filter(([, v]) => BANNED.test(v)).map(([k]) => k));
ok('no line says a doctor, physio or clinic is reviewing or watching', all.every(([, v]) => !/(is|are|will be) (reviewing|watching|monitoring)/i.test(v) || /No clinician is reviewing|no clinician is reviewing/.test(v)), all.filter(([, v]) => /(is|are|will be) (reviewing|watching|monitoring)/i.test(v)).map(([k]) => k));
ok('no line promises a result or clears anyone', all.every(([, v]) => !/\b(guarantee|will fix|will heal|you are cleared|safe to return|fully recovered)\b/i.test(v)));
ok('no long dash in member text', all.every(([, v]) => !/—/.test(v)));
ok('"unmonitored" is said in plain words', /Unmonitored: no clinician is reviewing this plan\./.test(T.unmonitored));

// ---------- wiring and the switch ----------
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), ui = fs.readFileSync(new URL('../js/ir-daily-ui.js', import.meta.url), 'utf8'), sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
ok('one call, after the dashboard and the hold notice are drawn, behind the switch', /REHABNOW\.mountRehabNow\([^\n]+\n(?:  \/\/[^\n]*\n)+  if \(launchFlag\('irDailyCard'\)\) \{ try \{ IRD\.mountDaily\(/.test(app));
ok('the card is given today\'s decision and the activity gate, asked again at draw time', /may: DEC\.mayDo\('start-rehab'\)/.test(app) && /gate: gateNow\(\)/.test(app));
ok('the UI builds no Start of its own: the only Start is the dashboard\'s #rsStart, shown in the ordinary state', !/id="irStart"/.test(ui) && /startBtn\.textContent = tr\('start'\)/.test(ui) && (ui.match(/tr\('start'\)/g) || []).length === 1);
ok('irDailyCard ships on; the four automation switches ship off', LAUNCH_FLAGS.irDailyCard === true && ['irEpisodes', 'irRoutes', 'irSportLoadRules', 'irService'].every(k => LAUNCH_FLAGS[k] === false && launchFlag(k, { getItem: () => null }) === false));
ok('the shipped files are in the offline list; the cache name line is untouched by this helper', ['ir-text', 'ir-daily', 'ir-daily-ui', 'ir-care', 'ir-load', 'ir-episodes'].every(f => sw.includes(`'js/${f}.js'`)) && /const CACHE = 'shred-qk-v349';/.test(sw));
// tests/sw.test.mjs requires every file in js/ to be in the offline list, so the catalogue, route list and service model
// are cached. They are never loaded: no file the app runs imports them (also held in tests/ir-catalogue.test.mjs).
ok('kit fixtures and synthetic data are not shipped to phones', !/synthetic\.mjs|injury-kit|fixtures\//.test(sw));
ok('the daily card\'s own modules do not load the proposal catalogue or the service model', ['ir-daily', 'ir-daily-ui', 'ir-care', 'ir-load', 'ir-episodes', 'ir-permit', 'ir-text'].every(f => !/ir-(catalogue|routes-data|service)/.test(fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8').split('\n').filter(l => /^\s*import\b|import\(/.test(l)).join('\n'))));
// 27 Dec 2026, layout changed on purpose: one short title for each screen, so the name is on Training's own row that opens it, no longer above the page title too.
ok('the destination is named Injury & Recovery', (html.match(/Injury &amp; Recovery/g) || []).length >= 1 && !/Shred Rehab<\/span>/.test(html));
ok('check-ins ask with no preselected answer when the card is on', /irPick \? IRD\.pick\('pd'/.test(app) && /irPick \? IRD\.pick\('pm'/.test(app) && /if \(irPick && IRD\.unpicked\(/.test(app));

console.log(fail ? `${fail} FAILED (${pass + fail})` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
// 25 Dec 2026 (join): the coordinator bumped the cache name once, to v334, when the four helpers were joined; the check above follows it.
