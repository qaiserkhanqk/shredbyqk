// Performance Lab, coach first (js/perflab.js + the rule table js/perflab-rules.js): automatic draft from a mocked
// server report with known flags, release permissions (nothing reaches the athlete before approval), consent gates,
// history, compare and the squad overview.
import { readFileSync } from 'node:fs';
import * as P from '../js/perflab.js';
import { RULES, BANNED, RETEST } from '../js/perflab-rules.js';
import { LIB } from '../js/library.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const NOW = Date.parse('2026-12-10T10:00:00Z'), DAY = 864e5;

// ---- Rule table ----
const ids = RULES.flatMap(r => [...Object.values(r.drills).flat().map(d => d.id), ...(r.swap || [])]);
check('every drill and swap in the rule table is in the exercise library', ids.every(id => LIB[id]), ids.filter(id => !LIB[id]).join(','));
check('every rule has a sport list, priority and text', RULES.every(r => Array.isArray(r.when) && r.priority >= 1 && r.text));
check('rule wording passes the banned-words check', RULES.every(r => !BANNED.test(r.text)), RULES.filter(r => BANNED.test(r.text)).map(r => r.id).join());
const doc = readFileSync(new URL('../docs/perflab-rules.md', import.meta.url), 'utf8');
check('doc lists every rule marked "[J] needs QK sign-off" or "[J] signed off"', RULES.every(r => new RegExp('`' + r.id + '`[^\\n]*\\[J\\] (needs QK sign-off|signed off)').test(doc)));

// ---- Draft from a mocked squat report with known problems ----
const squat = P.buildReport(P.sampleResult('squat', { kneeL: 86, kneeR: 104, hipAddL: 20, ankleR: 15, trunkLean: 70 }), { preset: 'squat' });
const d = P.draftFor(squat, { lib: LIB, now: NOW });
const rules = d.findings.map(f => f.rule);
check('squat draft: 3–5 findings', d.findings.length >= 3 && d.findings.length <= 5, rules.join());
check('squat draft: knee left/right difference first (priority 1)', rules[0] === 'asymKnee', rules.join());
check('squat draft: left knee moving in, right ankle limited, trunk lean found', ['kneeInL', 'ankleR', 'trunkLeanSquat'].every(r => rules.includes(r)), rules.join());
const asym = d.findings[0];
check('finding text names the weaker side and the number', /left knee bent about 18° less than your right/.test(asym.text), asym.text);
check('why line shows the triggering numbers', /left about 86°, right about 104°/.test(asym.why) && /rule: more than 10°/.test(asym.why), asym.why);
check('programme: library drills with sets, reps and times a week', asym.drills.length >= 2 && asym.drills.every(x => LIB[x.id] && x.sets > 0 && x.reps && x.perWeek > 0));
check('squat asymmetry programme starts with Bulgarian split squats', asym.drills[0].id === 'bulgarian');
check('knee-in drills: banded walk and clamshell', d.findings.find(f => f.rule === 'kneeInL').drills.map(x => x.id).join() === 'bandedWalk,clamshell,gobletSquat');
check('retest sooner (28 days) when a priority-1 finding is present', d.retestAt === NOW + RETEST.soonerDays * DAY);
check('findings ordered by priority', d.findings.every((f, i, a) => !i || a[i - 1].priority <= f.priority));

// Sport-specific variants
const sprint = P.buildReport(P.sampleResult('sprint', { hipL: 60, hipR: 78, trunkLean: 10 }), { preset: 'sprint' });
const ds = P.draftFor(sprint, { lib: LIB, now: NOW });
check('sprint: hip asymmetry uses the sprint programme (A-skips)', ds.findings.find(f => f.rule === 'asymHip')?.drills.some(x => x.id === 'aSkip'), JSON.stringify(ds.findings.map(f => f.rule)));
check('sprint: low knee drive and upright start found', ['kneeDriveSprint', 'trunkUprightSprint'].every(r => ds.findings.some(f => f.rule === r)));
const bowl = P.buildReport(P.sampleResult('bowling', { sideBend: 48, separation: 15, elbowFlag: 14 }), { preset: 'bowling' });
const db_ = P.draftFor(bowl, { lib: LIB, now: NOW });
check('bowling: side-bend and separation findings with bowling drills', db_.findings.some(f => f.rule === 'sideBendBowling' && f.drills[0].id === 'sidePlank') && db_.findings.some(f => f.rule === 'separationLow'));
check('bowling: front/back knee difference is not called an asymmetry', !db_.findings.some(f => f.rule === 'asymKnee'));
check('bowling elbow flag: coach only, never in the athlete findings', db_.coachFlags.some(f => f.rule === 'bowlingElbow' && /about 14°/.test(f.text)) && !db_.findings.some(f => /elbow/i.test(f.text)));
const kick = P.buildReport(P.sampleResult('kick', { separation: 12 }), { preset: 'kick' });
check('kick: separation finding uses the kicking variant', P.draftFor(kick, { lib: LIB }).findings.find(f => f.rule === 'separationLow')?.drills.some(x => x.id === 'pallof'));
const clean = P.draftFor(P.buildReport(P.sampleResult('squat'), { preset: 'squat' }), { lib: LIB, now: NOW });
check('no problems: still 3 true positive lines, no drills, normal 42-day retest', clean.findings.length === 3 && clean.findings.every(f => f.rule.startsWith('good:') && !f.drills.length) && clean.retestAt === NOW + 42 * DAY, JSON.stringify(clean.findings.map(f => f.rule)));
check('all drafted text keeps to the wording rules', [d, ds, db_, clean].every(x => x.findings.every(f => !BANNED.test(f.text))));

// ---- Coach edits ----
let e = P.swapDrill(d, 0, 0, 'xDumbbellSplitSquat');
check('swap a drill: replaced, the old one offered back as a swap', e.findings[0].drills[0].id === 'xDumbbellSplitSquat' && e.findings[0].swap.includes('bulgarian') && d.findings[0].drills[0].id === 'bulgarian');
e = P.removeDrill(e, 0, 1); check('remove a drill', e.findings[0].drills.length === d.findings[0].drills.length - 1);
e = P.editFinding(e, 1, 'Your left knee drifted in at the bottom. Hip work below.'); check('edit a line', e.findings[1].text.startsWith('Your left knee drifted'));
check('checkDraft: a fine draft passes', P.checkDraft(e, LIB).length === 0, P.checkDraft(e, LIB).join());
check('checkDraft: diagnosis/cure wording refused', P.checkDraft(P.editFinding(e, 0, 'This will cure your knee.'), LIB).some(x => /rephrase/.test(x)));
check('checkDraft: unknown drill refused', P.checkDraft(P.swapDrill(e, 0, 0, 'madeUp'), LIB).some(x => /isn’t in the exercise library/.test(x)));
check('checkDraft: empty draft refused', P.checkDraft({ findings: [], retestAt: NOW }, LIB).length > 0);

// ---- Consent ----
const adult = { dob: '1995-05-01' }, teen = { dob: '2010-05-01' };
check('age from date of birth', P.ageOf(adult, NOW) === 31 && P.ageOf(teen, NOW) === 16);
check('unknown age: blocked, asks for age', P.uploadGate({}, NOW).need === 'age');
check('adult without consent: blocked', P.uploadGate(adult, NOW).need === 'adult');
check('adult after consent: allowed', P.uploadGate(P.giveAdultConsent(adult, NOW), NOW).ok);
check('under 18: parent consent needed', P.uploadGate(teen, NOW).need === 'parent' && P.uploadGate(P.giveAdultConsent(teen, NOW), NOW).need === 'parent');
check('under 18 with parent consent (named): allowed', P.uploadGate(P.recordParentConsent(teen, 'Mum', NOW), NOW).ok);
let threw = false; try { P.recordParentConsent(teen, ' '); } catch { threw = true; } check('parent consent needs a name', threw);
check('withdrawn consent blocks again', !P.uploadGate(P.withdrawConsent(P.giveAdultConsent(adult, NOW)), NOW).ok);

// ---- Permissions: nothing reaches the athlete before approval ----
let db = P.emptyDb();
db.clubs.push({ id: 'c1', name: 'Club 1', ownerId: 'coach1' }, { id: 'c2', name: 'Club 2', ownerId: 'coach2' });
db.staff.push({ clubId: 'c1', userId: 'analyst1', role: 'analyst' });
db.athletes.push({ id: 'a1', clubId: 'c1', userId: 'u1', name: 'A1', ...P.giveAdultConsent(adult, NOW) }, { id: 'a2', clubId: 'c1', userId: 'u2', name: 'A2', ...teen }, { id: 'a3', clubId: 'c2', userId: 'u3', name: 'A3', ...P.giveAdultConsent(adult, NOW) });
threw = false; try { P.addTest(db, { athleteId: 'a2', by: 'u2', result: P.sampleResult('squat'), now: NOW }); } catch { threw = true; }
check('under-18 without parent consent: test refused', threw);
threw = false; try { P.addTest(db, { athleteId: 'a1', by: 'u3', result: P.sampleResult('squat'), now: NOW }); } catch { threw = true; }
check('someone else cannot add a test for an athlete', threw);
// 19 Dec 2026 (journey brief check 11): a sample now keeps its origin through approval and earns no progress, so the
// approval and progress checks below use the server-format fixture without its sample marker, as a real result would be.
// The "samples earn nothing" side is checked in tests/journey-longevity.test.mjs.
const real = x => { const { sample, ...rest } = x; return { ...rest, engine: { name: 'SAM 3D Body + OpenSim (server)' } }; };
let r = P.addTest(db, { athleteId: 'a1', by: 'u1', result: real(P.sampleResult('squat', { kneeL: 86, kneeR: 104, hipAddL: 14 })), preset: 'squat', lib: LIB, now: NOW }); db = r.db;
const r2 = P.addTest(db, { athleteId: 'a1', by: 'analyst1', result: real(P.sampleResult('squat')), preset: 'squat', lib: LIB, now: NOW + 1 }); db = r2.db;
check('analyst can record for a club athlete', r2.test.recordedBy === 'analyst1');
check('new test waits for review with the full report and an automatic draft', r.test.status === 'review' && r.test.report.rows.length > 3 && r.test.draft.findings.length >= 3);
let av = P.athleteView(db, 'u1');
check('athlete before approval: no reports at all, only a waiting count', av.reports.length === 0 && av.waiting === 2);
check('athlete view never contains the report, flags or draft', !/"rows"|"flags"|"why"|"draft"|"curves"/.test(JSON.stringify(av)));
check('coach of the club sees the test; another coach does not', P.testsForStaff(db, 'coach1').length === 2 && P.testsForStaff(db, 'coach2').length === 0);
check('analyst sees the club tests', P.testsForStaff(db, 'analyst1').length === 2);
threw = false; try { P.approve(db, 'analyst1', r.test.id, { lib: LIB, now: NOW }); } catch { threw = true; } check('analyst cannot approve', threw);
threw = false; try { P.approve(db, 'coach2', r.test.id, { lib: LIB, now: NOW }); } catch { threw = true; } check('another club\'s coach cannot approve', threw);
threw = false; try { P.approve(db, 'u1', r.test.id, { lib: LIB, now: NOW }); } catch { threw = true; } check('athlete cannot approve their own test', threw);
threw = false; try { P.saveDraft(db, 'u1', r.test.id, r.test.draft); } catch { threw = true; } check('athlete cannot edit the draft', threw);
threw = false; try { P.approve(db, 'coach1', r.test.id, { draft: P.editFinding(r.test.draft, 0, 'We will treat this.'), lib: LIB }); } catch { threw = true; } check('approve refuses banned wording', threw);
db = P.approve(db, 'coach1', r.test.id, { lib: LIB, now: NOW + 5 });
av = P.athleteView(db, 'u1');
check('after Approve & send: the athlete sees one report, one still waiting', av.reports.length === 1 && av.waiting === 1);
const rep = av.reports[0];
check('athlete version: findings with drills (names, sets, reps, times a week) and a retest date', rep.findings.length >= 3 && rep.findings[0].drills[0].name === 'Bulgarian Split Squat' && rep.findings[0].drills[0].sets === 3 && rep.retestAt > NOW);
check('athlete version has no why lines, flags, rows or curves', !/"why"|"flags"|"rows"|"curves"|"coachFlags"|"swap"/.test(JSON.stringify(rep)));
check('other athletes see nothing of it', P.athleteView(db, 'u2').reports.length === 0 && P.athleteView(db, 'u3').reports.length === 0);
check('test marked released', db.tests.find(t => t.id === r.test.id).status === 'released');

// ---- History, compare, progress, squad ----
db = P.approve(db, 'coach1', r2.test.id, { lib: LIB, now: NOW + 6 });
const H = P.history(db, 'a1', 'squat');
check('history oldest first, with date, preset, key numbers and the coach draft', H.length === 2 && H[0].at < H[1].at && H[0].keyNumbers.length && H[0].draft);
const cmp = P.compare(H[0], H[1]);
check('compare baseline vs latest: left knee 86 → 100 (+14)', cmp.find(x => x.k === 'kneeL')?.change === 14, JSON.stringify(cmp));
const prog = P.athleteProgress(P.athleteView(db, 'u1').reports);
check('athlete progress from approved tests only', prog.length === 1 && prog[0].rows.find(x => x.k === 'kneeL').latest === 100);
const sq = P.squadOverview(db, 'c1', NOW + 10);
check('squad: tested, never tested and consent state', sq.find(x => x.id === 'a1').tests === 2 && sq.find(x => x.id === 'a2').due === 'never' && sq.find(x => x.id === 'a2').gate.need === 'parent');
check('squad: retest due after the retest date', P.squadOverview(db, 'c1', NOW + 60 * DAY).find(x => x.id === 'a1').due === 'due');
const demo = P.demoDb({ name: 'Me', age: 30, ageSetAt: NOW }, NOW);
const dsq = P.squadOverview(demo, P.DEMO_CLUB, NOW);
check('demo club: tests to review first, flags counted', dsq[0].toReview > 0 && dsq.some(x => x.flags > 0) && demo.releases.length === 2);

// ---- Club server adapter: the athlete never asks for perf_tests ----
const { perfCloud } = await import('../js/perflab-cloud.js');
const asked = [];
const fake = { uid: 'u1', req: async (path, o = {}) => { asked.push(`${o.method || 'GET'} ${path}`); return /rpc\/perf_waiting/.test(path) ? 2 : []; } };
const pc = perfCloud(fake);
const cv = await pc.athleteView();
check('cloud athlete view reads perf_releases and a waiting count only', cv.waiting === 2 && asked.some(x => /perf_releases/.test(x)) && !asked.some(x => /perf_tests/.test(x)), asked.join());
asked.length = 0;
await pc.approve({ id: 't9', athleteId: 'a1', clubId: 'c1', at: NOW, preset: 'squat', keyNumbers: [] }, d, LIB);
check('cloud approve goes through the perf_approve function with the athlete version only', asked.length === 1 && /rpc\/perf_approve/.test(asked[0]));

// ---- Storage round trip ----
const mem = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
P.saveDb(db, mem); check('local store round trip', P.loadDb(mem).tests.length === db.tests.length);

// ---- Wording in the module ----
const src = readFileSync(new URL('../js/perflab.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/perflab-ui.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/coach-perflab.js', import.meta.url), 'utf8');
const strings = (src.match(/(['`])(?:\\.|(?!\1).)*\1/g) || []).join('\n');
check('user-facing strings: no accurate/validated/diagnose/cure claims', !/\b(accurate|validated|diagnos\w*|cure)\b/i.test(strings.replace(/BANNED/g, '')), (strings.match(/\b(accurate|validated|diagnos\w*|cure)\b/ig) || []).join());

console.log(fail ? `\n${fail} failed` : '\nall Performance Lab checks passed');
process.exit(fail ? 1 : 0);
