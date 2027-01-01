// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// QK Studio: Coach, Help, Reader, Quran and Performance Lab (20 Dec 2026). Pure checks: the trial log keeps practice,
// failed and accepted attempts apart; the Studio stylesheet is fully scoped and registered once; Help keeps its
// numbers without Coach, AI or an account; the coach desk opens the Studio look only through the same gate.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/studio-coach.test.mjs   (also TZ=Asia/Karachi)
import { readFileSync } from 'node:fs';
import * as T from '../js/trials.js';
import { PAGE_CSS, studioChoice } from '../js/studio-shell.js';
import * as HN from '../js/helpnow.js';

let fails = 0, n = 0;
const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && d ? '  — ' + String(d).slice(0, 300) : ''}`); };
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-20T10:00:00+04:00');

/* ---------- Trial log ---------- */
const S = {};
check('nonsense is not stored', T.logTrial(S, { test: 'cmj', status: 'maybe', at: NOW }) === null && T.logTrial(null, { test: 'cmj', status: 'accepted' }) === null && !S.trials);
T.logTrial(S, { test: 'cmj', status: 'practice', at: NOW - 3000, confidence: 80 });
T.logTrial(S, { test: 'cmj', status: 'failed', reason: '  The recording quality was too low.  Keep your feet in view. ', at: NOW - 2000, confidence: 22 });
T.logTrial(S, { test: 'cmj', status: 'held', reason: 'Higher than expected: please re-test.', at: NOW - 1500 });
T.logTrial(S, { test: 'cmj', status: 'accepted', at: NOW - 1000, confidence: 140 });
T.logTrial(S, { test: 'hops', status: 'accepted', at: NOW });
const g = T.groupTrials(S, 'cmj');
check('practice, failed, held and accepted stay in separate groups', g.practice.length === 1 && g.failed.length === 1 && g.held.length === 1 && g.accepted.length === 1, JSON.stringify(g));
check('a failed attempt keeps its reason, tidied', g.failed[0].reason === 'The recording quality was too low. Keep your feet in view.', g.failed[0].reason);
check('confidence is clamped to 0–100', g.accepted[0].confidence === 100);
check('all tests, newest first', T.groupTrials(S).accepted.map(t => t.test).join() === 'hops,cmj');
check('status from a result: practice wins, then accepted, held, failed',
  T.statusOf({ ok: true }, { practice: true }) === 'practice' && T.statusOf({ ok: true }) === 'accepted' && T.statusOf({ ok: false }, { held: true }) === 'held' && T.statusOf({ ok: false }) === 'failed' && T.statusOf(null) === 'failed');
check('confidence words describe the view, not accuracy', T.confidenceWord(80) === 'good view' && T.confidenceWord(50) === 'fair view' && T.confidenceWord(10) === 'poor view' && T.confidenceWord(undefined) === 'not rated');
for (let i = 0; i < 80; i++) T.logTrial(S, { test: 'x', status: 'failed', at: NOW + i });
check(`the log keeps the newest ${T.KEEP}`, S.trials.length === T.KEEP && S.trials[S.trials.length - 1].at === NOW + 79);

/* ---------- Practice never counts (combine/ui.js wiring) ---------- */
const cui = read('js/combine/ui.js');
check('practice restores combine and jump records after the reading', /practice \? JSON\.stringify\(\{ combine: H\.S\.combine/.test(cui) && /H\.S\.combine = b\.combine/.test(cui) && /H\.S\.jumps = b\.jumps/.test(cui));
check('practice is Studio-only', /const practice = practiceOn && isStudio\(\)/.test(cui));
check('app.js routes combine recordings through the trial log', /finishCombineTrial\(mode, frames/.test(read('js/app.js')) && /logCombineRefusal\(mode, out\.say, q\.score\)/.test(read('js/app.js')));

/* ---------- 3D Lab: an assumed camera set-up is never "Two-camera 3D" ---------- */
const lui = read('js/lab-ui.js');
check('calibration passes only when measured, not assumed', /calibPassed = calib => !!calib && calib\.method !== 'assumed'/.test(lui));
check('the viewer label uses the same check', /const calibrated = mine\.meta\.cameras >= 2 && calibPassed\(/.test(lui));
check('Studio withholds a two-camera result when calibration failed, before anything is saved', (() => { const i = lui.indexOf('return withhold('), j = lui.indexOf('(S.lab ||= []).push(sum)'); return i > 0 && j > i; })());

/* ---------- Performance Lab: no invented numbers in Studio ---------- */
check('Studio hides the sample test (invented numbers)', /isStudio\(\) \? `<p class="small" style="margin:0" id="pfOff">/.test(read('js/perflab-ui.js')));

check('ask from Coach itself: back closes the answer and stays on Coach', /from === 'talk' \? \(ask\?\.from \|\| 'talk'\)/.test(read('js/talk-ui.js')) && /if \(a\?\.from === 'talk'\) \{ renderTalk\(\);/.test(read('js/talk-ui.js')) && /talk: 'Coach'/.test(read('js/talk-ui.js')));

check('coach desk: the current section keeps dark text on its ivory pill', /\.cd-nav a\[aria-current="true"\] \{ background: var\(--st-ivory\); color: var\(--st-ink\)/.test(read('css/studio-coach.css')));

/* ---------- Body scan: no clinical pattern names in Studio ---------- */
const { plainTitle } = await import('../js/bodyscan.js');
check('scan: pattern names are left out of what Studio shows', plainTitle('Upper back looks more rounded than most (kyphosis pattern)') === 'Upper back looks more rounded than most' && plainTitle('Lower back looks more curved than most (lordosis pattern)') === 'Lower back looks more curved than most' && plainTitle('Back looks flatter than most (flat-back pattern)') === 'Back looks flatter than most' && plainTitle('Hips pushed forward (sway-back)') === 'Hips pushed forward' && plainTitle('Forward head posture') === 'Forward head posture');
check('scan: app.js uses it only in Studio, shown and spoken', /isStudio\(\) \? plainTitle\(f\.title\) : f\.title/.test(read('js/app.js')) && /isStudio\(\) \? plainTitle\(issues\[0\]\.title\)/.test(read('js/app.js')));

/* ---------- Stylesheet ---------- */
const css = read('css/studio-coach.css');
const flat = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '').replace(/@media[^{]*\{/g, '');
const top = x => { const out = []; let d = 0, cur = ''; for (const ch of x) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } return out.concat(cur); };
const sel = [...flat.matchAll(/([^{}]+)\{[^{}]*\}/g)].map(m => m[1].trim()).filter(Boolean);
check('every studio-coach.css rule is scoped to html[data-qk-theme="studio"]', sel.length > 40 && sel.every(x => top(x).every(p => /html\[data-qk-theme="studio"\]/.test(p))), sel.filter(x => !top(x).every(p => /data-qk-theme/.test(p))).slice(0, 3).join(' | '));
check('the orb stops under reduced motion', /prefers-reduced-motion: reduce[\s\S]*\.st-orb \{ animation: none/.test(css));
check('no image, font or video is fetched from this stylesheet', !/url\(/.test(css));
check('registered once in PAGE_CSS', PAGE_CSS.filter(h => h === 'css/studio-coach.css').length === 1);
check('the reader keeps its own size setting (no fixed font size on verses)', !/\.rd-ar \{[^}]*font-size/.test(css) && !/\.rd-en \{[^}]*font-size/.test(css));

/* ---------- Coach desk gate ---------- */
const cp = read('js/coach-page.js');
check('coach.html uses the same gate (studioChoice → applyStudio)', /if \(studioChoice\(location\.search\) === 'studio'\) applyStudio\(document\)/.test(cp));
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
// 21 Dec 2026: QK "Turn on everything" (20 Dec): this switch now ships ON; the checks follow the new default.
check('the gate is open by default, ?qkTheme=studio opens it and any other value forces classic', studioChoice('', mem()) === 'studio' && studioChoice('?qkTheme=studio', mem()) === 'studio' && studioChoice('?qkTheme=other', mem()) === 'classic');

/* ---------- Help: local numbers, no Coach, AI or account ---------- */
const hui = read('js/helpnow-ui.js'), studioHelp = hui.slice(hui.indexOf('function studioHelpHTML'), hui.indexOf('/* An open request'));
const both = HN.countriesFor({}).map(c => c.id);
check('with no country set, UAE and Pakistan both show', both.includes('uae') && both.includes('pakistan'), both.join());
const nums = HN.COUNTRIES.flatMap(c => c.lines.map(l => l[1]));
check('998 (UAE ambulance) and 1122 (Pakistan rescue) are in the reviewed list', nums.includes('998') && nums.includes('1122'), nums.join());
check('Studio Help uses the same reviewed list and tel links', /H\.helpCountries\(S\)/.test(hui) && /href="\$\{H\.tel\(n\)\}"/.test(studioHelp));
check('Studio Help never calls the assistant, the network or the paywall', !/assistant|fetch\(|paywall|membership|openAssistant/i.test(studioHelp));
check('Studio Help offers few choices: one call block, one message, one grounding, one "let QK know"', (studioHelp.match(/class="card/g) || []).length === 4, (studioHelp.match(/class="card/g) || []).length);

/* ---------- Coach: Ask Muhammad wiring ---------- */
const tui = read('js/talk-ui.js');
check('Ask Muhammad reads the account at answer time', /AQ\.answer\(X\.S, ask\.ref, \{ uid: uidNow\(\)/.test(tui) && /uid: \(\) => \(cloud\?\.signedIn \? cloud\.uid : null\)/.test(read('js/app.js')));
check('permission for a private record is for this question only', /ask\.allow = true; renderTalk\(\); \} return; \} \/\/ this question only; never stored/.test(tui) && /allow: false \};/.test(tui));
check('Back returns through the app\'s own back stack', /const back = document\.querySelector\('#talk > \.back'\);\s*if \(back\) back\.click\(\)/.test(tui));
check('day questions appear only for real records (no sample text)', /if \(meals\[0\]\)/.test(tui) && /stDayEmpty/.test(tui) && !/sample|example meal|lorem/i.test(tui.slice(tui.indexOf('function dayQuestions'), tui.indexOf('const ICON'))));
check('a coach message is marked as written by a person', /A person · written by your coach, not the app/.test(tui));

/* ---------- Combine: practice is worked out, shown and thrown away; real attempts are kept (behaviour) ---------- */
{
  globalThis.document ||= { addEventListener() {} };
  const SS = await import('../js/studio-shell.js'), C = await import('../js/combine/ui.js');
  const box = () => ({ innerHTML: '', hidden: true, setAttribute() {}, addEventListener() {}, scrollIntoView() {}, dataset: {} });
  const S = { profile: { age: 31, weightKg: 62 }, combine: { sport: 'cricket', role: 'fastSide', sex: 'f', age: 31, massKg: 62, ready: true, results: {}, history: {}, checks: {} }, jumps: [] };
  C.initCombine({ $: () => box(), $$: () => [], esc: s => String(s), S, persist() {}, say() {}, toast() {}, startTest() {}, openProgram() {}, lib: {} });
  SS.applyStudio({ documentElement: { setAttribute() {} }, getElementById: () => null, createElement: () => ({ setAttribute() {}, dataset: {} }), head: { append() {} }, querySelector: () => null }, {});
  // A stand-in for the analysis: stores a result and a jump the way finishCombine does, then reports ok or a failure.
  const runner = ok => () => { S.combine.results.cmj = { value: 41 }; S.jumps.push({ cm: 41 }); return ok ? { ok: true, html: '<b>41 cm</b>', say: '41 cm' } : { ok: false, html: 'no', say: 'The recording quality was too low.' }; };
  C.setPractice(true);
  let o = C.finishCombineTrial('c_cmj', [], { score: 80 }, {}, runner(true));
  check('practice: the result is shown, marked "not saved"', /Practice · not saved/.test(o.html) && /41 cm/.test(o.html) && /^Practice:/.test(o.say));
  check('practice: nothing it stored is kept (results and jumps put back)', !S.combine.results.cmj && S.jumps.length === 0, JSON.stringify({ r: S.combine.results, j: S.jumps }));
  check('practice: logged as practice only', S.trials.length === 1 && S.trials[0].status === 'practice' && S.trials[0].confidence === 80, JSON.stringify(S.trials));
  C.setPractice(false);
  o = C.finishCombineTrial('c_cmj', [], { score: 70 }, {}, runner(true));
  check('real attempt: kept and logged as accepted', S.combine.results.cmj?.value === 41 && S.jumps.length === 1 && S.trials.at(-1).status === 'accepted', JSON.stringify(S.trials.at(-1)));
  o = C.finishCombineTrial('c_cmj', [], { score: 20 }, {}, runner(false));
  check('failed attempt: logged with its reason', S.trials.at(-1).status === 'failed' && /quality was too low/.test(S.trials.at(-1).reason), JSON.stringify(S.trials.at(-1)));
  C.logCombineRefusal('c_hops', 'The recording quality was too low. Film side-on.', 12);
  check('a refused recording (quality gate in app.js) is logged as failed', S.trials.at(-1).test === 'hops' && S.trials.at(-1).status === 'failed', JSON.stringify(S.trials.at(-1)));
}

console.log(`\n${n - fails}/${n} passed`);
if (fails) process.exit(1);
