// What other pages may read from Cycle (QK, 29 Dec 2026: after a no, only pregnancy, breastfeeding and a recent birth, for safety). One rule in js/cycle/outside.js,
// and a list of every reader, so a new one cannot skip it. Made-up data. Run: node tests/cycle-outside.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as M from '../js/cycle/model.js';
import { applySetup } from '../js/cycle/status.js';
import { READERS, outsideLevel, share, safetySaid, safetyOnly, stageAfterNo } from '../js/cycle/outside.js';
import { cycleForBrain } from '../js/brain-signals.js';
import * as LS from '../js/lifestage.js';
import * as N from '../js/nutrition.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const T = '2026-12-29', at = '2026-12-01T00:00:00.000Z';
const woman = (setup = { contraception: 'no', affects: ['none'] }) => { const s = M.blankState('t'); M.giveConsent(s, at); applySetup(s, { ...setup, at }, M.setSituation, { at }); M.setCategory(s, 'cravings', true); M.logPeriodStart(s, '2026-12-27', { today: T }); M.logDay(s, T, { cravings: 'strong', flow: 'heavy' }, { today: T }); return s; };

// The rule.
{ const s = woman(); eq(outsideLevel(null), 'off'); eq(outsideLevel(M.blankState('t')), 'off', 'not agreed to Cycle'); eq(outsideLevel(s), 'all', 'never asked: as before'); M.setPlanPermission(s, true); eq(outsideLevel(s), 'all'); M.setPlanPermission(s, false); eq(outsideLevel(s), 'safety'); }
const how = { full: s => s, safety: () => 'safety', off: () => 'off' };
for (const name of Object.keys(READERS)) {
  const s = woman(); eq(share(name, s, how), s); M.setPlanPermission(s, false); eq(share(name, s, how), null, `${name}: a no, none of the three: nothing`);
  const p = woman({ contraception: 'no', affects: ['pregnant'] }); M.setPlanPermission(p, false); eq(share(name, p, how), 'safety'); eq(share(name, M.blankState('t'), how), 'off');
}
assert.throws(() => share('newReader', woman(), how), /not listed/); n++;
for (const affects of [['pmos'], ['thyroid'], ['perimenopause'], ['none']]) { const s = woman({ contraception: 'no', affects }); M.setPlanPermission(s, false); eq([safetySaid(s), stageAfterNo(s)], [{ pregnant: false, breastfeeding: false, postpartum: false }, { permission: 'no', breastfeeding: false, urgent: false, stage: { pregnant: false, breastfeeding: false, postpartum: false } }], `${affects}: not passed on`); }
{ const s = woman(); M.setSituation(s, 'pregnant', true); ok(safetySaid(s).pregnant, 'a tick counts as well as the set-up answer'); }
{ const s = woman(); M.setSituation(s, 'postpartum', true); eq(safetySaid(s), { pregnant: false, breastfeeding: false, postpartum: true }); }
{ const s = woman({ contraception: 'no', affects: ['breastfeeding'] }); s.postpartum = { birthDate: '2026-12-01' }; eq(safetySaid(s), { pregnant: false, breastfeeding: true, postpartum: true }, 'breastfeeding, and she entered a birth date'); }

// "Pregnant" and nothing else: no trace of what else she told Cycle, and the safety checks still act on it.
{ const p = woman({ contraception: 'no', affects: ['pregnant', 'pmos'] }); const x = safetyOnly(p, T); eq(x.status.status, 'pregnant'); eq([x.starts, x.lh, x.symptoms, x.training, x.setup, x.phase], [[], {}, {}, {}, null, null]); ok(!/2026-|crav|heavy|pmos/i.test(JSON.stringify(x)));
  const b = cycleForBrain({ status: x.status.status, label: x.status.label, paused: x.status.paused, phase: null, starts: [], nextStart: null }); eq([b.status, b.phase, b.starts, b.nextStart, b.lastPeriod], ['pregnant', null, [], null, null]);
  const s = woman({ contraception: 'no', affects: ['pregnant'] }); M.setPlanPermission(s, false); const o = stageAfterNo(s), P = { sex: 'female', age: 30, weightKg: 70, heightCm: 165, goal: 'lose', dietGoal: 'lose', activity: 'moderate' };
  eq(o, { permission: 'no', breastfeeding: false, urgent: false, stage: { pregnant: true, breastfeeding: false, postpartum: false } });
  LS.setLifeStage(P, 'cycle', o.stage); eq([LS.lifeStage({ profile: P }).pregnant, LS.lifeStage({ profile: P }).breastfeeding, N.deficitHeld(P)], [true, false, 'pregnant'], 'no calorie cut in pregnancy, after a no too'); LS.dropLifeStage(P, 'cycle'); eq(N.deficitHeld(P), null); }
for (const [affects, key, held] of [['breastfeeding', 'breastfeeding', 'pregnant'], ['recentBaby', 'postpartum', 'recovery']]) {
  const s = woman({ contraception: 'pill', affects: [affects, 'pmos'] }); M.setPlanPermission(s, false); const o = stageAfterNo(s), x = safetyOnly(s, T);
  eq(o.stage, { pregnant: false, breastfeeding: false, postpartum: false, [key]: true }); eq(o.urgent, false); eq([x.status.status, x.status.breastfeeding, x.status.recentBirth], ['postpartum', key === 'breastfeeding', key === 'postpartum']); ok(!/2026-|crav|heavy|pmos|pill/i.test(JSON.stringify({ o, x })));
  const P = { sex: 'female', age: 30, weightKg: 70, heightCm: 165, goal: 'lose', dietGoal: 'lose', activity: 'moderate' }; LS.setLifeStage(P, 'cycle', o.stage); eq(N.deficitHeld(P), held, `${affects}: no calorie cut after a no`);
}

// Endings: a chip ticked in the set-up goes with the ending, whichever way she says it, and nothing stale is passed on.
{ const PG = await import('../js/cycle/pregnancy.js'), CS = await import('../js/cycle/status.js'); const none = { pregnant: false, breastfeeding: false, postpartum: false };
  const preg = (affects = ['pregnant']) => { const s = M.blankState('t'); M.giveConsent(s, at); applySetup(s, { contraception: 'no', affects, at }, M.setSituation, { at }); PG.startPregnancy(s, { dueDate: '2027-02-10', today: '2026-08-01', at }); return s; };
  { const s = preg(), r = PG.endPregnancy(s, { outcome: 'ended', date: '2026-12-20', today: T }); eq(safetySaid(s), none, 'after a loss she is not pregnant anywhere'); ok(CS.statusFor(s, T).status !== 'pregnant'); for (const v of [true, false]) { M.setPlanPermission(s, v); eq([stageAfterNo(s).permission, stageAfterNo(s).stage], ['no', none]); } ok(/so sorry/.test(r.message) && !/congrat|well done|!/i.test(r.message), 'kind words, nothing celebrates'); }
  { const s = preg(['pregnant', 'pmos']); PG.endPregnancy(s, { outcome: 'birth', date: '2026-12-20', today: T }); eq(safetySaid(s), { ...none, postpartum: true }, 'after a birth: recovering, not pregnant'); eq(s.setup.affects, ['pmos'], 'her other answers stay'); PG.finishPostpartum(s); eq(safetySaid(s), none); }
  { const s = woman({ contraception: 'no', affects: ['recentBaby', 'breastfeeding'] }); PG.finishPostpartum(s); eq(safetySaid(s), { ...none, breastfeeding: true }, 'recovery over, still breastfeeding'); }
  { const s = preg(); PG.deletePregnancyRecords(s); eq(safetySaid(s), none); } }

// While the plan question is still waiting, the three answers protect her as well (pregnancy mode sets no set-up chip).
{ const PG = await import('../js/cycle/pregnancy.js'); const s = M.blankState('t'); M.giveConsent(s, at); PG.startPregnancy(s, { dueDate: '2027-06-20', today: T, at }); eq([M.planPermission(s), s.setup || null, safetySaid(s).pregnant], ['new', null, true]); }

// Every reader is on the list and goes through the one door.
const ROOT = new URL('../js', import.meta.url).pathname, files = []; (function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.js$/.test(f) && files.push(p); } })(ROOT);
const ui = readFileSync(join(ROOT, 'cycle/ui.js'), 'utf8');
// Her own actions and Cycle's own page: these give nothing to another page (true/false for "saved" at most).
const OWN = ['initCycle', 'renderCycle', 'exploreCycle', 'lighterToday', 'energyAnswer', 'helpTry', 'helpAnswer', 'homeAct', 'morningLog'];
const exported = [...ui.matchAll(/^export (?:async )?function (\w+)/gm)].map(m => m[1]).concat([...ui.matchAll(/^export \{ ([^}]+) \}/gm)].flatMap(m => m[1].split(',').map(x => x.trim())));
eq(exported.filter(x => !OWN.includes(x)).sort(), Object.keys(READERS).sort(), 'js/cycle/ui.js: a function that is not on a list. Add a reader to READERS in js/cycle/outside.js and read through forOutside()');
const body = name => { const i = ui.search(new RegExp(`^export async function ${name}\\(`, 'm')); return ui.slice(i, ui.indexOf('\n}\n', i)); };
for (const name of Object.keys(READERS)) ok(new RegExp(`(forOutside|share)\\('${name}'`).test(body(name)), `${name} reads through the one door`);
for (const name of OWN.filter(x => /Answer|help|Act|Log$/.test(x))) ok(!/return (?!true|false|void)[^;]*\brepo\.read/.test(body(name)), `${name} hands nothing out`);
ok(!/repo\.read\(\)/.test(Object.keys(READERS).filter(x => !['careAccess', 'homeSummary'].includes(x)).map(body).join('\n')), 'no reader opens the record by itself');
// The store: outside js/cycle only its two harmless helpers are used (an id, and "is there a record").
for (const f of files.filter(f => !f.includes('/cycle/'))) { const t = readFileSync(f, 'utf8'); for (const m of t.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/cycle\/store\.js'/g)) ok(m[1].split(',').every(x => ['localUserId', 'hasCycleRecord'].includes(x.trim().split(' as ')[0])), `${f}: opens the Cycle store`); ok(!/\bopenCycleRepo\b/.test(t), f); }
// What the Cycle page sends by itself.
ok(/else \{ const said = safetySaid\(s\); onLifeStage\(\{ permission: null, breastfeeding: said\.breastfeeding, stage: said, answered: !!s\.setup \}\); \}/.test(ui), 'never asked: the same three answers'); // 30 Dec 2026: also says whether she answered the set-up questions, so unasked noes are not stored (js/lifestage.js nothingSaid)
ok(/if \(planPerm === 'no'\) onLifeStage\(\{ \.\.\.stageAfterNo\(s\), answered: !!s\.setup \}\)/.test(ui)); ok(/link: planPerm !== 'no' &&/.test(ui) && /gapUse: planPerm !== 'no' &&/.test(ui), 'hungry days and the long gap stop as well');
// The words are true.
for (const f of files) ok(!/Nothing leaves Cycle|Only a yes or no leaves|Only a yes or no goes/.test(readFileSync(f, 'utf8')), f);
ok(/Only pregnancy, birth and breastfeeding are used, to keep you safe/.test(ui)); const ur = readFileSync(join(ROOT, 'ur-cards-dict.js'), 'utf8'); ok(/"Off\. Only pregnancy, birth and breastfeeding are used, to keep you safe\.": "[^"]*حمل/.test(ur) && !/(تم|تو) /.test(ur.match(/"Off\. Only pregnancy[^\n]+/)[0]));
// Hungry days never say why on Food, the check-in or its reasons.
{ const { HUNGER_TEXT } = await import('../js/nutrition-targets.js'), { guardsHolding } = await import('../js/adapt-reason.js'); const said = [HUNGER_TEXT, ...guardsHolding({ held: 'hunger', kcal: 2000, floor: 1200 }, { kind: 'cycle' }).map(x => x.text)].join(' '); ok(!/hung|period|cycle|crav/i.test(said), said); }
console.log(`cycle-outside: ${n} passed`);
