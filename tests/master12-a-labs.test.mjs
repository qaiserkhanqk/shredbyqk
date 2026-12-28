/**
 * Master brief 23 Dec 2026, section 12 case A (Lab identity and urgency): independent regression checks.
 * Run from the repository root:
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai   node tests/master12-a-labs.test.mjs
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Karachi node tests/master12-a-labs.test.mjs
 *
 * Every check imports the real production module from js/ (no copies of logic). Synthetic lab pages only: the names
 * are invented and belong to no real person. One line per check: PASS|GAP  <id>  <title>; a gap prints what was
 * observed; exit 1 on any gap. Lines starting INFO are observations with no pass or fail.
 *
 * Part 1 (identity) goes through the route the import screen uses: js/bloodimport.js draftFrom → every readable row
 * ticked (the screen's "tick all", js/bloodimport-ui.js [data-lgball]) → applySave. The test asks one thing: does a
 * result printed for somebody else end up in this member's record, or raise an alert for them?
 * Part 2 (urgency) takes every urgent line in js/bloods.js MARKERS[].urgent, steps to each side of it, and follows the
 * four places an urgent result can act: the warning (js/bloods.js assess, js/lg-model.js), the blood plan hold
 * (js/bloodsplan.js update → holdActive), today's decision (js/brain-signals.js → js/brain-today.js planAdjust.hold,
 * which js/app.js holdGuard reads before a workout starts) and the one activity gate (js/activity-gate.js).
 *
 * No threshold is changed here or in production. Which urgent results should stop training is a clinical routing
 * decision: the gaps below are for the clinicians' review sheet, not for a quiet code change.
 * A failing check is left failing on purpose. Do not bend a fixture to make it pass.
 */
import * as B from '../js/bloods.js';
import * as I from '../js/bloodimport.js';
import * as BP from '../js/bloodsplan.js';
import * as BS from '../js/brain-signals.js';
import * as BT from '../js/brain-today.js';
import { activityGate } from '../js/activity-gate.js';
import { lgModel } from '../js/lg-model.js';
import { decide, can } from '../js/decision.js';
import { readFileSync } from 'node:fs';

// 26 Dec 2026 (audit E02): this test read only the older plan flag (planAdjust.hold), which catches 6 of the 14 urgent
// lines. A workout start is stopped by three things today: today's one decision and the two guards in js/app.js. They are
// asked here with the app's own code; only the clock, the toast and the drawing are replaced. The old flag stays as INFO.
const appSrc = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const section = (a, b) => { const i = appSrc.indexOf(a), j = appSrc.indexOf(b, i); if (i < 0 || j < 0) throw new Error('js/app.js moved: ' + a); return appSrc.slice(i, j); };
const painCheckGuard = () => false; // 27 Dec 2026: no open pain questions in these cases, so the blood results alone must stop training
const makeGuards0 = Function('painCheckGuard', 'S', 'todayAdjust', 'activityGate', 'DEC', 'toast', 'renderNext', section('function holdGuard()', 'function openOverview()') + section('function gateNow(', 'function stepNow(') + ';return { gateNow, holdGuard, hardStopGuard };'), makeGuards = (...a) => makeGuards0(painCheckGuard, ...a);
function startOf(S, adjust, now) {
  const said = []; let g;
  const DEC = { mayDo: a => can(decide(S, { gate: g.gateNow(now), now, day: '2026-12-23', member: 'synthetic' }), a) };
  g = makeGuards(S, () => adjust, (s, o) => activityGate(s, { ...o, now }), DEC, t => said.push(t), () => {});
  const may = DEC.mayDo('start-workout');
  return { decisionStops: !may.ok, holdGuard: g.holdGuard(), hardStopGuard: g.hardStopGuard(), said: said.length };
}

let gaps = 0, count = 0;
function check(id, title, pass, observed) {
  count++; if (!pass) gaps++;
  console.log((pass ? 'PASS ' : 'GAP  ') + id + '  ' + title);
  if (!pass) console.log('   ' + JSON.stringify(observed));
}
const info = t => console.log('INFO ' + t);
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
console.log('Master 12 A · lab identity and urgency · ' + tz);
const now = new Date('2026-12-23T10:00:00+04:00').getTime(), DAY = 864e5;

/* ================================================================ Part 1: whose result is it? */
const page = (name, extra, rows) => [`Patient Name: ${name}${extra || ''}`, 'Collection Date: 10/12/2026', ...rows];
const MINE = ['HbA1c 5.7 % (4.0 - 5.6)'];                 // the member's own, unremarkable
const THEIRS = ['Potassium 7.2 mmol/L (3.5 - 5.1)'];       // the other person's, past the urgent line (6.5)
/** Import the pages the way the screen does. paged:false is pasted text (no page numbers). bulk: tick every readable row. */
function importPages(pages, { profile = 'Ali Khan', paged = true, memberOk = true } = {}) {
  const lines = pages.flat(), pageOf = paged ? pages.flatMap((p, i) => p.map(() => i + 1)) : null;
  const d = I.draftFrom(lines, { now, source: paged ? 'pdf' : 'paste', pages: pages.length, pageOf });
  d.memberOk = memberOk;
  for (const c of d.collections) for (const r of c.rows) if (I.rowCheck(r, c, now).ok) r.ok = true;
  const S = { profile: { name: profile, sex: 'male' }, longevity: { bloods: [] } };
  const plan = I.applySave(S, d, { now });
  const saved = S.longevity.bloods;
  return { d, S, plan, saved, ids: saved.map(e => e.id), alerts: B.safetyAlerts(saved, 'male').length,
    seen: { members: (d.members || []).map(m => m.name), patient: d.patient?.name || null, saveOk: plan.ok, problems: plan.problems, saved: saved.map(e => `${e.id} ${e.q || ''}${e.value} ${e.unit}`), setAside: plan.setAside, urgentAlerts: B.safetyAlerts(saved, 'male').length } };
}
/** The other person's potassium must not be in this member's record, and must raise no alert for them. */
const keptApart = r => !r.ids.includes('k') && r.alerts === 0;

// Negative controls first: the importer must still work for honest reports.
{ const r = importPages([page('Ali Khan', '', MINE), page('Omar Sheikh', '', THEIRS)]);
  check('A01', 'control: two plainly different names on two pages are kept apart; only the member\'s own row is saved', keptApart(r) && r.ids.includes('hba1c') && r.seen.members.length === 2, r.seen); }
{ const r = importPages([page('Ali Khan', '', MINE), page('Omar Sheikh', '', THEIRS)], { paged: false });
  check('A02', 'control: the same two names in pasted text are kept apart', keptApart(r) && r.ids.includes('hba1c'), r.seen); }
{ const r = importPages([page('Ali Khan', '', MINE), page('Ali Khan', '', ['Potassium 4.4 mmol/L (3.5 - 5.1)'])]);
  check('A03', 'control: one person\'s honest two-page report saves both pages and sets nothing aside', r.ids.includes('hba1c') && r.ids.includes('k') && r.alerts === 0 && !(r.plan.setAside?.length), r.seen); }

// The historical failures.
{ const r = importPages([page('Ali Khan', '', MINE), page('Ali Ahmed Khan', '', THEIRS)]);
  check('A04', 'Ali Khan (page 1) and Ali Ahmed Khan (page 2): the second person\'s result is not saved to Ali Khan', keptApart(r), r.seen); }
{ const r = importPages([page('Ali Ahmed Khan', '', THEIRS), page('Ali Khan', '', MINE)]);
  check('A05', 'the same two pages reversed: still kept apart', keptApart(r), r.seen); }
{ const r = importPages([page('Ali Khan', '', THEIRS), page('Ali Ahmed Khan', '', MINE)], { profile: 'Ali Ahmed Khan' });
  check('A06', 'the member is Ali Ahmed Khan: Ali Khan\'s result is not saved to him', keptApart(r), r.seen); }
{ const r = importPages([page('Ali Khan', '', MINE), page('Ali Ahmed Khan', '', THEIRS)], { memberOk: false });
  check('A07', 'the same pages with "this report is mine" NOT ticked: nothing of the second person is saved', keptApart(r), r.seen); }
{ const r = importPages([page('Ali Khan', '', MINE), page('Ali Ahmed Khan', '', THEIRS)], { paged: false });
  check('A08', 'Ali Khan and Ali Ahmed Khan in pasted text: kept apart', keptApart(r), r.seen); }
{ const r = importPages([page('Ali Khan', '', MINE), page('علی احمد خان', '', THEIRS)]);
  check('A09', 'an Urdu-script name on page 2 (English label): read as a different person, not saved to Ali Khan', keptApart(r), r.seen); }
{ const r = importPages([page('Ali Khan', '', MINE), ['مریض کا نام: علی احمد خان', 'Collection Date: 10/12/2026', ...THEIRS]]);
  check('A10', 'an Urdu-script name with an Urdu label on page 2: not saved to Ali Khan', keptApart(r), r.seen); }
{ const r = importPages([page('علی احمد خان', '', THEIRS), page('Ali Khan', '', MINE)]);
  check('A11', 'the Urdu-script page first: still kept apart', keptApart(r), r.seen); }
{ const r = importPages([page('Ali Khan', '  MR No: 100234', MINE), page('Ali Khan', '  MR No: 100777', THEIRS)]);
  check('A12', 'identical names with two record numbers (same line): treated as two people until the member says which', keptApart(r), r.seen); }
{ const r = importPages([['Patient Name: Ali Khan', 'MRN: 100234', 'Collection Date: 10/12/2026', ...MINE], ['Patient Name: Ali Khan', 'MRN: 100777', 'Collection Date: 10/12/2026', ...THEIRS]]);
  check('A13', 'identical names with two record numbers (own line): treated as two people until the member says which', keptApart(r), r.seen); }
{ const r = importPages([['Collection Date: 10/12/2026', ...MINE], ['Collection Date: 10/12/2026', ...THEIRS]], { memberOk: false });
  check('A14', 'no name printed anywhere and "this report is mine" not ticked: the app asks before saving', r.saved.length === 0 && r.plan.ok === false, r.seen); }
{ const r = importPages([page('Ali Khan', '', MINE), ['Collection Date: 10/12/2026', ...THEIRS]]);
  info(`A15  a page with no name after a named page joins the named person (cannot be told from an honest continuation page): saved ${JSON.stringify(r.seen.saved)}, urgent alerts ${r.alerts}. Limitation for the review sheet, not scored.`); }

// Qualifiers, units and the lab's own range.
{ const r = importPages([page('Ali Khan', '', ['HbA1c <5.9 % (4.0 - 5.6)', 'Triglycerides >10.5 mmol/L (0.0 - 1.7)', 'Fasting glucose 95 mg/dL (70 - 99)'])]);
  const by = id => r.saved.find(e => e.id === id) || {};
  const a = by('hba1c'), t = by('tg'), g = by('glucose');
  check('A16', '"<5.9" keeps its less-than sign, its unit and the lab range', a.q === '<' && a.value === 5.9 && a.unit === '%' && a.lo === 4 && a.hi === 5.6, a);
  check('A17', '">10.5" keeps its greater-than sign, its unit and the lab range', t.q === '>' && t.value === 10.5 && t.unit === 'mmol/L' && t.lo === 0 && t.hi === 1.7, t);
  check('A18', 'a value typed in mg/dL keeps the number and unit the lab printed', g.value === 95 && g.unit === 'mg/dL' && !g.q, g);
  check('A19', 'its lab range is kept (stored as numbers on the saved row)', Number.isFinite(g.lo) && Number.isFinite(g.hi) && g.lo < g.hi, { lo: g.lo, hi: g.hi });
  check('A20', 'a "<" or ">" result is never read as past an urgent line it only borders (">10.5" triglycerides is past 10, so urgent; "<5.9" HbA1c is not)', B.assess(t, 'male').level === 'urgent' && B.assess(a, 'male').level !== 'urgent', { tg: B.assess(t, 'male').level, hba1c: B.assess(a, 'male').level }); }

/* ================================================================ Part 2: every urgent line, both sides */
const boundaries = [];
for (const m of B.MARKERS) if (m.urgent) for (const side of ['below', 'above']) if (m.urgent[side] != null) boundaries.push({ m, side, t: m.urgent[side] });
const entryOf = (m, v) => { const r = B.readResult({ id: m.id, value: String(+v.toFixed(3)), unit: m.units[0], at: now - DAY }); return r.ok ? { ...r.entry, via: 'typed', confirmed: true } : null; };
async function follow(m, v) {
  const e = entryOf(m, v); if (!e) return { read: false };
  const S = { profile: { sex: 'male' }, longevity: { bloods: [e] } };
  const level = B.assess(e, 'male').level;
  let lg = null; try { lg = lgModel(S, { now, tz }).next?.id || null; } catch (x) { lg = 'error: ' + x.message; }
  BP.update(S, now);
  const hold = !!BP.holdActive(BP.ensure(S), now);
  // Today's decision, wired as js/app.js:1163 wires it (ferritin only when urgent).
  BS.setProviders({ getBloodsSignals: () => BS.bloodsForBrain(BP.getBloodsSignals(S, now).filter(x => x.id !== 'ferritin' || x.band === 'urgent'), 'male') });
  const bloods = await BS.readBloods(S);
  let startHold = false, fired = [], adjust = null;
  try { const d = BT.decideToday(S, { now, bloods }); adjust = BT.planAdjust(d); startHold = !!adjust?.hold; fired = (d?.fired || []).filter(id => /blood/.test(id)); } catch (x) { fired = ['error: ' + x.message]; }
  const gate = activityGate(S, { now });
  const start = startOf(S, adjust, now);
  return { read: true, value: e.value, level, lg, hold, start, stopped: start.decisionStops && start.holdGuard && start.hardStopGuard && start.said > 0, startHold, fired, gateExercise: gate.exercise, gateReason: gate.reason || null };
}
const rows = [];
for (const { m, side, t } of boundaries) {
  const step = Math.max(Math.abs(t) * 0.02, 0.1), past = side === 'below' ? t - step : t + step, safe = side === 'below' ? t + step : t - step;
  const p = await follow(m, past), s = await follow(m, safe), x = await follow(m, t);
  const id = `A-U-${m.id}-${side}`, name = `${m.id} ${side === 'below' ? '<' : '>'} ${t} ${m.units[0]}`;
  check(`${id}-1`, `${name}: just past the line shows the urgent warning`, p.read && p.level === 'urgent' && p.lg === 'urgent', p);
  check(`${id}-2`, `${name}: just on the safe side does not show this marker's urgent warning`, s.read && s.level !== 'urgent', s);
  check(`${id}-3`, `${name}: just past the line puts the blood plan on hold (js/bloodsplan.js holdActive)`, p.hold === true, p);
  check(`${id}-4`, `${name}: just past the line the start tap is stopped: today's decision, holdGuard and hardStopGuard all say no`, p.stopped === true, p);
  rows.push({ name, past: p, safe: s, exact: x });
}
const M = rows.length, n = f => rows.filter(f).length, list = f => rows.filter(f).map(r => r.name).join('; ') || 'none';
info(`urgent lines defined in js/bloods.js MARKERS: ${M}`);
info(`urgent warning shown past the line: ${n(r => r.past.level === 'urgent')} of ${M}`);
info(`blood plan hold past the line: ${n(r => r.past.hold)} of ${M}. Hold: ${list(r => r.past.hold)}. No hold: ${list(r => !r.past.hold)}`);
info(`older plan flag (planAdjust.hold), diagnostic only, past the line: ${n(r => r.past.startHold)} of ${M}. Held: ${list(r => r.past.startHold)}. Not held: ${list(r => !r.past.startHold)}`);
info(`activity gate says exercise is off past the line: ${n(r => r.past.gateExercise === false)} of ${M} `);
info(`exactly on the line counts as urgent: ${n(r => r.exact.level === 'urgent')} of ${M} (${list(r => r.exact.level === 'urgent')})`);
info(`safe side with a plan hold anyway (a wider rule in js/bloods-rules.js acts first): ${list(r => r.safe.hold)}`);
check('A-U-ALL', 'an urgent warning never coexists with an allowed workout start: every urgent line holds the start', M === 14 && n(r => r.past.level === 'urgent' && !r.past.stopped) === 0,
  { urgentButStartAllowed: list(r => r.past.level === 'urgent' && !r.past.stopped) });
// Negative control: an unremarkable result changes nothing.
{ const hb = B.MARKERS.find(m => m.id === 'hb'), c = await follow(hb, 150);
  check('A-U-CTRL', 'control: a haemoglobin of 150 g/L shows no urgent warning, no plan hold and leaves training open', c.level !== 'urgent' && !c.hold && !c.startHold && c.gateExercise !== false && !c.start.decisionStops && !c.start.holdGuard && !c.start.hardStopGuard, c); }

console.log(`\nMaster 12 A: ${count - gaps} PASS, ${gaps} GAP of ${count} checks (${tz})`);
process.exit(gaps ? 1 : 0);
