// Mind library, what shows first, and the programmes (js/mind-lib.js, js/mind-learn.js, js/mind-paths.js). 23 Dec 2026.
// Synthetic data only. Run: TZ=Asia/Dubai node tests/mind-lib.test.mjs
import fs from 'fs';
import * as L from '../js/mind-lib.js';
import * as LN from '../js/mind-learn.js';
import * as P from '../js/mind-paths.js';
import { LEARN } from '../js/mind-adapt.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const at = (day, h, m = 0) => new Date(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`).getTime();
const src = f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
const DAY = 864e5;

/* ---------- the library ---------- */
const ids = L.TOOLS.map(t => t.id);
ok('every tool the brief names is there', ['breath', 'activate', 'thought', 'reframe', 'worry', 'ground', 'pmr', 'solve', 'gratitude', 'values', 'winddown'].every(x => ids.includes(x)), ids);
ok('ids are unique', new Set(ids).size === ids.length);
ok('each tool says what it is, how long, its steps and why', L.TOOLS.every(t => t.name && t.what && t.minutes > 0 && t.steps.length >= 2 && t.why && ['cited', 'judgement'].includes(t.basis)));
ok('a cited tool names a source; every source key exists', L.TOOLS.every(t => (t.basis !== 'cited' || t.sources.length) && t.sources.every(k => L.SOURCES[k])));
ok('a tool with no trial behind it says so in its Why', L.TOOLS.filter(t => t.basis === 'judgement').every(t => /our judgement|ours/.test(t.why) && /judgement/.test(L.whyLines(t).join(' '))));
ok('every source has a PMID, a DOI and what it found', Object.values(L.SOURCES).every(s => /^\d{7,8}$/.test(s.pmid) && /^10\.\d{4,}\//.test(s.doi) && s.found.length > 40 && s.cite));
ok('the two sources the brief names are used for slow breathing', L.toolById('breath').sources.join() === 'laborde2022,fincham2023' && L.SOURCES.laborde2022.pmid === '35623448' && L.SOURCES.fincham2023.pmid === '36624160');
ok('the Why fold lists the reason first, then each source with its PMID', (() => { const w = L.whyLines(L.toolById('breath')); return w.length === 3 && w[0] === L.toolById('breath').why && /PMID 35623448/.test(w[1]) && /PMID 36624160/.test(w[2]); })());
{ const words = [...L.TOOLS.flatMap(t => [t.name, t.what, t.why, t.stop || '', ...(t.outline || []), ...t.steps.map(s => s.text)]),
    ...Object.values(P.PATHS).flatMap(p => [p.name, p.about, ...p.steps.flatMap(s => [s.title, s.text])]), LN.suggest({}, at('2026-12-23', 9)).reason].join(' \n ');
  // Study summaries (SOURCES.found) sit behind the Why fold: checked for banned words, not for sentence length.
  const hit = L.BANNED.filter(w => new RegExp(`\\b${w}`, 'i').test(words + ' ' + Object.values(L.SOURCES).map(s => s.found).join(' ')));
  ok('no banned word in any member text (accurate, validated, diagnose, treat, cure, streak and the rest)', hit.length === 0, hit);
  const long = words.split(/(?<=[.?!])\s+|\n/).filter(s => s.trim().split(/\s+/).length > 26);
  ok('sentences stay short', long.length === 0, long.slice(0, 3)); }
ok('the faith tool is opt-in: hidden unless she chose faith content', !L.toolsFor({}).some(t => t.kind === 'faith') && L.toolsFor({ faith: true }).some(t => t.id === 'dhikr') && L.toolsFor({}).length === L.TOOLS.length - 1);
ok('tools that tense or hold say when to stop', ['breath', 'pmr', 'thought'].every(id => L.toolById(id).stop));
ok('the thought record points to Help now for thoughts of self-harm, and changes nothing there', /Help now/.test(L.toolById('thought').stop) && !/helpnow|mood\.js/.test(src('mind-lib.js').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')));
ok('muscle relaxation: 7 areas, 5 s tense, 15 s release', (() => { const s = L.toolById('pmr').steps; return s.filter(x => x.sec === L.T.tense).length === 7 && s.filter(x => x.sec === L.T.release).length === 7; })());
ok('guide length is the sum of the timed steps', L.guideSeconds(L.toolById('pmr')) === 10 + 7 * 20 + 20 && L.guideSeconds(L.toolById('ground')) === 0);
ok('timed tools: the stated minutes are within a minute and a half of the guide', L.TOOLS.filter(t => t.kind === 'timed').every(t => Math.abs(t.minutes * 60 - L.guideSeconds(t)) <= 90), L.TOOLS.filter(t => t.kind === 'timed').map(t => [t.id, t.minutes * 60, L.guideSeconds(t)]));

/* ---------- the timed guide ---------- */
{ const t0 = at('2026-12-23', 20); let r = L.guideStart('pmr', t0);
  ok('a run starts on step 1 with its seconds', L.guideView(r, t0).i === 0 && L.guideView(r, t0).left === 10 && L.guideView(r, t0).n === 16);
  ok('an unknown tool starts nothing', L.guideStart('nope') === null && L.guideView(null) === null);
  ok('the clock counts down and never goes below zero', L.guideView(r, t0 + 4200).left === 6 && L.guideView(r, t0 + 99000).left === 0);
  ok('a timed step that ran out moves on by itself; one that has time left stays', L.guideTick(r, t0 + 3000) === r && L.guideTick(r, t0 + 10000).i === 1);
  let p = L.guidePause(r, t0 + 4000);
  ok('pause keeps the seconds left, however long the pause', L.guideView(p, t0 + 60000).left === 6 && L.guideTick(p, t0 + 60000) === p);
  p = L.guideResume(p, t0 + 60000);
  ok('resume carries on from where it stopped', L.guideView(p, t0 + 61000).left === 5);
  r = L.guideNext(r, t0 + 1000);
  ok('her tap moves on and restarts the seconds; Back goes one step back', r.i === 1 && L.guideView(r, t0 + 1000).left === L.T.tense && L.guideBack(r, t0 + 2000).i === 0 && L.guideBack(L.guideStart('pmr', t0), t0).i === 0);
  for (let k = 0; k < 20; k++) r = L.guideNext(r, t0 + 2000 + k);
  ok('the last step ends the run, and a finished run stays finished', r.done && L.guideView(r).done && L.guideNext(r) === r && L.guideTick(r) === r); }
{ let r = L.guideStart('reframe', 0);
  ok('an untimed wait never happens in a timed tool; a step with no seconds waits for her', L.guideView(r, 0).left === 40);
  const g = { id: 'breath', i: 0, at: 0, stepAt: 0, paused: null, done: false };
  ok('a step with no seconds shows no clock and never moves by itself', L.guideView(g, 999999).left === null && L.guideTick(g, 999999) === g); }

/* ---------- what shows first ---------- */
ok('four parts of the day; night matches the wind-down hours', LN.slotOf(at('2026-12-23', 7)) === 'morning' && LN.slotOf(at('2026-12-23', 13)) === 'day' && LN.slotOf(at('2026-12-23', 19)) === 'evening' && LN.slotOf(at('2026-12-23', 21)) === 'night' && LN.slotOf(at('2026-12-23', 3, 59)) === 'night' && LN.slotOf(at('2026-12-23', 4)) === 'morning');
ok('the three numbers are the existing ones, not new ones', LN.RULES.minAnswers === LEARN.minAnswers && LN.RULES.minBetterShare === LEARN.minBetterShare && LN.RULES.worseMin === LEARN.worseMin);
{ const S = {}, eve = at('2026-12-23', 19), s = LN.suggest(S, eve);
  ok('a new person gets a time-of-day pick, said plainly, not called learned', s && s.basis === 'time' && !s.learned && s.tool.when.includes('evening') && s.reason === 'A common pick for the evening.', s);
  ok('nothing is suggested while the care card is up', LN.suggest(S, eve, { careUp: true }) === null);
  ok('today\'s programme step comes first and says so', LN.suggest(S, eve, { pathTool: 'thought' }).id === 'thought' && LN.suggest(S, eve, { pathTool: 'thought' }).basis === 'path');
  ok('the faith tool is never the default pick, and never appears without her choice', LN.suggest(S, eve, { faith: true }).tool.kind !== 'faith' && LN.ordered(S, L.toolsFor({}), eve).tools.every(t => t.kind !== 'faith')); }
{ const S = {}; let t = at('2026-12-10', 19);
  for (const a of ['better', 'better', 'same']) { LN.used(S, 'pmr', t); LN.answer(S, 'pmr', a, t); t += DAY; }
  ok('uses are stored with the part of the day and her answer', S.mindLib.uses.length === 3 && S.mindLib.uses.every(u => u.slot === 'evening' && u.ans));
  const y = LN.tally(S, 'pmr', 'evening');
  ok('tally counts answers, and answers in this part of the day', y.n === 3 && y.better === 2 && y.slotBetter === 2 && y.slotN === 3, y);
  ok('2 of 3 is enough (3 answers, 6 in 10)', LN.helpedTool(S, 'pmr'));
  const s = LN.suggest(S, at('2026-12-23', 19));
  ok('what helped in the evening comes first in the evening, with one line saying why', s.id === 'pmr' && s.learned && s.reason === 'You said it helped on 2 of 3 evenings.', s);
  const m = LN.suggest(S, at('2026-12-23', 9));
  ok('in the morning the same tool is still first, and the line does not claim mornings', m.id === 'pmr' && m.reason === 'You said it helped 2 of 3 times.', m);
  ok('the list puts it first and keeps every other tool once', (() => { const o = LN.ordered(S, L.toolsFor({}), at('2026-12-23', 19)); return o.tools[0].id === 'pmr' && o.tools.length === L.toolsFor({}).length && new Set(o.tools).size === o.tools.length; })());
  ok('undo: with learning off the usual time-of-day pick is back, and her answers are kept', (LN.setLearning(S, false), LN.suggest(S, at('2026-12-23', 9)).basis === 'time' && S.mindLib.uses.length === 3 && S.mindAdapt.learnOff === true));
  LN.setLearning(S, true);
  ok('"Not this one" hides it for a week, then it returns; bringBack undoes at once', (LN.notThisOne(S, 'pmr', at('2026-12-23', 19)), LN.suggest(S, at('2026-12-24', 19)).id !== 'pmr' && LN.suggest(S, at('2026-12-31', 19)).id === 'pmr' && LN.bringBack(S, 'pmr') && LN.suggest(S, at('2026-12-24', 19)).id === 'pmr'));
  ok('personalisation switched off in the profile turns learning off too', LN.suggest({ ...S, profile: { personalise: false } }, at('2026-12-23', 19)).basis === 'time');
  ok('the summary is in plain words', LN.summary(S)[0].line === 'Muscle relaxation: helped 2 of 3 times.', LN.summary(S)); }
{ const S = {}; let t = at('2026-12-10', 9);
  for (const a of ['worse', 'worse']) { LN.used(S, 'breath', t); LN.answer(S, 'breath', a, t); t += DAY; }
  ok('a tool she said felt worse twice is never put first, not even as the time-of-day pick', LN.avoided(S, 'breath') && LN.suggest(S, at('2026-12-23', 9)).id !== 'breath' && LN.summary(S)[0].avoided);
  ok('it is still in the library for her to open', L.toolsFor({}).some(x => x.id === 'breath')); }
{ const S = { mindTools: { rest: { better: 3, same: 1, worse: 0 } } };
  ok('answers given in Help now count for the same tool here', LN.helpedTool(S, 'breath') && LN.suggest(S, at('2026-12-23', 15)).id === 'breath' && LN.suggest(S, at('2026-12-23', 15)).reason === 'You said it helped 3 of 4 times.'); }
{ const S = {}, t = at('2026-12-23', 10); LN.used(S, 'solve', t);
  ok('a use waits for "Did that help?" for 6 hours, once', LN.pending(S, t + 1000) === 'solve' && LN.pending(S, t + 7 * 36e5) === null && LN.answer(S, 'solve', 'skip', t) && LN.pending(S, t + 2000) === null && LN.tally(S, 'solve').n === 0);
  ok('bad input changes nothing', !LN.answer(S, 'solve', 'great') && !LN.answer(S, 'nope', 'better') && LN.used(S, 'nope') === null && !LN.notThisOne(S, 'nope'));
  for (let k = 0; k < 260; k++) LN.used(S, 'ground', t + k);
  ok('only the last 200 uses are kept', S.mindLib.uses.length === LN.RULES.keep); }
ok('this file reads moods only through careDue and touches no trigger', !/moodLog|PHQ|phq|careStreak/.test(src('mind-learn.js').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')));

/* ---------- programmes ---------- */
ok('two programmes: 7 steps and 14 steps', P.PATH_IDS.join() === 'stress7,sleep14' && P.PATHS.stress7.steps.length === 7 && P.PATHS.sleep14.steps.length === 14);
ok('every step that names a tool names a real one', Object.values(P.PATHS).every(p => p.steps.every(s => !s.tool || L.toolById(s.tool))));
ok('the sleep reset has its four parts: one wake time, a wind-down, bed is for sleep, a diary', (() => { const t = P.PATHS.sleep14.steps.map(s => s.title).join('|'); return /wake time/.test(t) && /wind-down/.test(t) && /Bed is for sleep/.test(t) && /sleep diary/.test(t); })());
ok('each programme lists sources that exist', Object.values(P.PATHS).every(p => p.sources.length && P.pathWhy(p).length === p.sources.length && P.pathWhy(p).every(w => /PMID \d+/.test(w))));
{ const S = {}, d1 = at('2026-12-01', 9);
  ok('no programme: nothing to show', P.today(S, d1) === null && !P.complete(S, d1) && P.todayTool(S, d1) === null);
  ok('start', P.start(S, 'stress7', d1) && P.today(S, d1).i === 0 && P.today(S, d1).line === 'Step 1 of 7 is ready when you are.' && !P.start(S, 'nope', d1));
  ok('today\'s tool feeds "what shows first"', P.todayTool(S, d1) === 'breath');
  ok('a step done', P.complete(S, d1) && P.today(S, d1).doneToday && P.today(S, d1).line.startsWith('That is today\'s step.'));
  ok('one step a day: a second tap the same day changes nothing', !P.complete(S, d1 + 3600e3) && S.mindLib.path.done.length === 1 && P.todayTool(S, d1 + 3600e3) === null);
  ok('undo today\'s step', P.undoToday(S, d1 + 3600e3) && P.today(S, d1 + 3600e3).i === 0 && !P.undoToday(S, d1 + 3600e3));
  P.complete(S, d1);
  ok('next day: step 2', P.today(S, d1 + DAY).i === 1 && P.today(S, d1 + DAY).line === 'Step 2 of 7 is ready when you are.');
  const back = P.today(S, d1 + 40 * DAY);
  ok('40 days away (ill, resting, period, travel): the place is kept and the line is a welcome', back.i === 1 && back.line === 'Welcome back. Step 2 of 7 is where you left it.', back.line);
  ok('yesterday\'s step cannot be undone today', !P.undoToday(S, d1 + DAY));
  const all = [];
  for (let k = 1; k <= 60; k++) { const t = P.today(S, d1 + k * 3 * DAY); if (!t.finished) { all.push(t.line); P.complete(S, d1 + k * 3 * DAY); all.push(P.today(S, d1 + k * 3 * DAY).line); } }
  const fin = P.today(S, d1 + 400 * DAY);
  ok('finishing every third day still finishes: all 7 done', fin.finished && fin.line === 'All 7 steps done. Keep the ones that helped.' && S.mindLib.pathsDone.length === 1);
  ok('no line ever counts days missed or uses pressure words', all.every(l => !/missed|behind|broke|streak|lost|late|in a row|days? off/i.test(l)), all);
  ok('nothing in the stored path counts days in a row', !/streak|run|missed/.test(JSON.stringify(S.mindLib.path)));
  ok('a finished programme takes no more steps', !P.complete(S, d1 + 401 * DAY)); }
{ const S = {}, t = at('2026-12-05', 8);
  P.start(S, 'stress7', t); P.complete(S, t); P.start(S, 'sleep14', t + DAY);
  ok('starting another programme keeps the first one\'s place', P.today(S, t + DAY).path.id === 'sleep14' && P.shelved(S, 'stress7') === 1);
  P.start(S, 'stress7', t + 2 * DAY);
  ok('and picking it up again carries on from there', P.today(S, t + 2 * DAY).i === 1 && P.shelved(S, 'sleep14') === 0 && P.shelved(S, 'stress7') === null);
  ok('putting a programme away keeps its place', P.putAway(S) && P.today(S, t + 3 * DAY) === null && P.shelved(S, 'stress7') === 1 && !P.putAway(S));
  ok('wake time: stored as HH:MM, nonsense refused', P.setWake(S, '6:30') && P.wake(S) === '06:30' && !P.setWake(S, '25:00') && !P.setWake(S, '') && P.wake(S) === '06:30' && P.wake({}) === null); }

/* ---------- limiting time in bed: built, switched off ---------- */
ok('the review register lists the rule and names no reviewer', Object.keys(P.RULE_REVIEW).join() === 'mind.sleep.restriction' && Object.keys(P.REVIEWED).length === 0 && !P.ruleApproved('mind.sleep.restriction') && P.ruleApproved('some.other.rule'));
ok('members never see the held step', P.stepsFor('sleep14').length === 14 && !P.stepsFor('sleep14').some(s => s.restriction) && !/time in bed/i.test(JSON.stringify(P.PATHS)));
ok('the plan is held, whatever the diary says', P.restrictionPlan(Array(10).fill({ h: 6 }), { wake: '06:30', age: 30 }).status === 'held');
{ const n = Array(8).fill({ h: 6.1 }), o = { wake: '06:30', age: 30, approved: true };
  const r = P.restrictionPlan(n, o);
  ok('once approved: window is her average sleep, to the quarter hour, ending at her wake time', r.status === 'ready' && r.windowH === 6 && r.bed === '00:30' && r.wake === '06:30', r);
  ok('the window never goes under the floor or over the ceiling', P.restrictionPlan(Array(8).fill({ h: 3 }), o).windowH === P.RESTRICT.floorH && P.restrictionPlan(Array(8).fill({ h: 11 }), o).windowH === P.RESTRICT.ceilingH);
  ok('fewer than 7 diary nights: no window', P.restrictionPlan(n.slice(0, 6), o).status === 'few');
  ok('no wake time chosen: no window', P.restrictionPlan(n, { ...o, wake: null }).status === 'no-wake');
  ok('under 18, or age unknown: left out', P.restrictionPlan(n, { ...o, age: 17 }).status === 'left-out' && P.restrictionPlan(n, { ...o, age: null }).status === 'left-out');
  ok('pregnancy, epilepsy, bipolar, sleep apnoea, shift work, driving for work: each left out', P.RESTRICT.leftOut.every(f => P.restrictionPlan(n, { ...o, flags: [f] }).status === 'left-out'));
  ok('once approved the step appears, after "Read your week"', P.stepsFor('sleep14', { approved: true }).length === 15 && P.stepsFor('sleep14', { approved: true })[11].restriction === true && P.stepsFor('stress7', { approved: true }).length === 7); }
ok('the screen file only shows steps from stepsFor, so the held step cannot leak', /P\.stepsFor\(id\)/.test(src('mind-lib-ui.js')) && !/restrictionPlan/.test(src('mind-lib-ui.js')));
ok('the clinical review sheet lists the rule with the reviewer left blank', (() => { const d = fs.readFileSync(new URL('../docs/clinical-review/mind.md', import.meta.url), 'utf8'); return /mind\.sleep\.restriction/.test(d) && /Reviewer:\s*_+/.test(d); })());

console.log(fail ? `mind-lib: ${fail} of ${pass + fail} FAILED` : `mind-lib: all ${pass} pass`);
process.exit(fail ? 1 : 0);
