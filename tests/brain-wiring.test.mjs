// The daily brain wired to the real Bloods page and cycle screen (js/app.js setBrainProviders):
// Bloods log → getBloodsSignals → bloodsForBrain → readBloods; cycle screen shape → cycleForBrain → readCycle;
// then decideToday and the Why sheet. Low ferritin + luteal estimate + a very short night: recovery first, then bloods,
// and the Why sheet shows all three.
import * as BS from '../js/brain-signals.js';
import * as BT from '../js/brain-today.js';
import * as BP from '../js/bloodsplan.js';
import * as B from '../js/bloods.js';
import { addDays, normaliseHealth, summariseHealth, mergeHealth } from '../js/health.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const DAY = 864e5, NOW = Date.parse('2026-12-10T08:00:00'), TODAY = '2026-12-10', LAST = '2026-12-09';
const at = (k, h = 8) => Date.parse(`${k}T${String(h).padStart(2, '0')}:00:00`);
const back = n => addDays(TODAY, -n);

/** 28 normal nights, then last night as given. */
function health({ sleepH = 7.5, hrv = 60, rhr = 55, temp = 34.0 } = {}) {
  const nights = {}, nightly = { hrv_sdnn: {}, skin_temp: {} }, daily = { resting_hr: {} };
  for (let i = 1; i <= 28; i++) {
    const k = back(i + 1), wob = (i % 3) - 1;
    nights[k] = { asleepMin: (7.5 + wob * 0.3) * 60, start: at(k, 23), end: at(addDays(k, 1), 7), source: 'w', sourceName: 'Apple Watch' };
    nightly.hrv_sdnn[k] = { value: 60 + wob * 4, source: 'w' };
    nightly.skin_temp[k] = { value: 34 + wob * 0.1, source: 'w' };
    daily.resting_hr[addDays(k, 1)] = { value: 55 + wob, source: 'w' };
  }
  nights[LAST] = { asleepMin: sleepH * 60, start: at(LAST, 23), end: at(TODAY, 7), source: 'w', sourceName: 'Apple Watch' };
  nightly.hrv_sdnn[LAST] = { value: hrv, source: 'w' };
  nightly.skin_temp[LAST] = { value: temp, source: 'w' };
  daily.resting_hr[TODAY] = { value: rhr, source: 'w' };
  return { data: { nights, nightly, daily } };
}
const ferritin = (si, agoDays) => ({ id: 'ferritin', si, unit: B.marker('ferritin').units[0], at: NOW - agoDays * DAY, lo: 30, hi: 400 });
// 13 Dec 2026 review (clinical.md missing range): only a result with its lab range can drive a Today change, so the
// low vitamin D fixture carries the printed range.
const vitd = (si, agoDays) => ({ id: 'vitd', si, unit: B.marker('vitd').units[0], at: NOW - agoDays * DAY, lo: 50, hi: 125 });
const person = ({ sleepH = 4.5, bloods = [ferritin(18, 3), vitd(30, 3)] } = {}) => ({ profile: { sex: 'female', age: 29, goal: 'muscle' }, sessions: [], loads: [], readiness: [], moodLog: [], health: health({ sleepH }), longevity: { bloods } });
/** What js/hormones-ui.js getCycleSignals returns for a natural cycle on the after-ovulation estimate. */
const cycleScreen = (o = {}) => ({ status: 'natural', label: 'Natural cycle', paused: false, phase: { status: 'estimate', label: 'Possibly after ovulation (estimate)' }, evidence: 'strong', lhUnreliable: false, lastPeriod: '2026-11-20', starts: ['2026-09-26', '2026-10-24', '2026-11-20'], nextStart: '2026-12-18', ...o });

/* ---------- Translators ---------- */
{
  const rows = BP.getBloodsSignals(person(), NOW);
  const b = BS.bloodsForBrain(rows, 'female');
  ok('ferritin 18 (lab 30–400) → out, low', b[0]?.id === 'ferritin' && b[0].band === 'out' && b[0].dir === 'low' && b[0].label === 'Ferritin', b);
  ok('not a doctor-only side → no doctor flag', b[0].doctorFlag === false, b);
  ok('fresh result → not stale', b[0].stale === false, b);
  const t = BS.bloodsForBrain([{ id: 'tsh', name: 'TSH', band: 'out', side: 'high', date: TODAY }], 'female');
  ok('TSH out high (doctor-only) → doctor flag', t[0]?.doctorFlag === true, t);
  const h = BS.bloodsForBrain([{ id: 'oestradiol', name: 'Oestradiol', band: 'within' }, { id: 'x', band: 'none' }, { id: 'lh', band: 'outside', side: 'high' }], 'female');
  ok('hormone bands: within → optimal, outside → out, none dropped', h.length === 2 && h[0].band === 'optimal' && h[1].band === 'out', h);
  ok('urgent → doctor flag', BS.bloodsForBrain([{ id: 'hb', band: 'urgent', side: 'low' }], 'female')[0].doctorFlag === true);
  ok('retest due → stale', BS.bloodsForBrain([{ id: 'vitd', band: 'out', side: 'low', retestDue: true }], 'female')[0].stale === true);

  const c = BS.cycleForBrain(cycleScreen());
  ok('estimate → luteal, strong → high evidence', c.phase === 'luteal' && c.evidence === 'high' && c.ovulationEvidence === 'strong', c);
  ok('starts and nextStart pass through', c.starts.length === 3 && c.nextStart === '2026-12-18', c);
  const m = BS.cycleForBrain(cycleScreen({ phase: { status: 'observed', label: 'Menstruation' } }));
  ok('logged period → menstrual, observed', m.phase === 'menstrual' && m.evidence === 'observed', m);
  ok('not enough data → no phase', BS.cycleForBrain(cycleScreen({ phase: { status: 'not_enough_data', label: 'Not enough data' } })).phase === null);
  ok('paused → no phase', BS.cycleForBrain(cycleScreen({ paused: true })).phase === null);
  ok('off → null', BS.cycleForBrain(null) === null);
}

/* ---------- Through the providers, as js/app.js wires them ---------- */
const S = person();
let screen = cycleScreen();
BS.setProviders({ getBloodsSignals: s => BS.bloodsForBrain(BP.getBloodsSignals(s, NOW), s.profile?.sex), getCycleSignals: async () => BS.cycleForBrain(screen) });
const inputs = async s => ({ bloods: await BS.readBloods(s), cycle: await BS.readCycle(s) });
const decide = async (s, o = {}) => BT.decideToday(s, { now: NOW, ...(await inputs(s)), ...o });

{
  const d = await decide(S);
  const tiers = d.changes.map(c => c.tier), rules = d.changes.map(c => c.rule);
  ok('very short sleep fires (recovery)', d.fired.includes('recovery.very-short-sleep'), d.fired);
  // Ferritin is private review only since the 12 Dec handoff patch: it never reaches the daily brain. Vitamin D carries the ranking checks.
  ok('low ferritin never fires; low vitamin D does (bloods)', !d.fired.includes('bloods.ferritin-low') && d.fired.includes('bloods.vitd-low'), d.fired);
  ok('recovery change comes first', d.changes[0]?.rule.startsWith('recovery.'), rules);
  // Sleep takes both of today's change slots (CAP.changesPerDay); the iron change is ranked after it and capped, not lost.
  const iron = d.changes.find(c => c.rule === 'bloods.vitd-low') || d.rejected.find(r => r.rule === 'bloods.vitd-low');
  ok('the bloods change ranks after recovery (kept or capped)', iron && iron.tier > d.changes[0].tier && (d.changes.includes(iron) || ['cap', 'overruled'].includes(iron.reason)), { changes: rules, rejected: d.rejected });
  ok('changes ordered by tier', tiers.every((t, i) => !i || tiers[i - 1] <= t), tiers);
  const sig = Object.fromEntries(d.explain.signals.map(x => [x.key, x]));
  ok('cycle seen as luteal (private)', sig.cycle?.value === 'luteal' && sig.cycle.private === true, sig.cycle);
  ok('ferritin seen as out (low)', sig['blood.ferritin']?.value === 'out' && /low/.test(sig['blood.ferritin'].say), sig['blood.ferritin']);
  ok('sleep seen at 4.5 h', sig.sleep?.value === 4.5, sig.sleep);

  // The Why sheet (js/brain-today-ui.js explainHTML), with a stub page.
  globalThis.document = { addEventListener() {} }; globalThis.location = { search: '' };
  const UI = await import('../js/brain-today-ui.js');
  UI.initBrainToday({ S: () => S, persist() {}, toast() {}, go() {}, openSheet() {}, cycleOn: () => true });
  const html = UI.explainHTML(d);
  ok('Why: sleep row', /Sleep last night/.test(html), html.slice(0, 200));
  ok('Why: ferritin row', /Ferritin/.test(html));
  ok('Why: cycle row, marked private', /Cycle<\/td>|Cycle <span class="muted small">\(private\)/.test(html) && /luteal/.test(html));
  ok('Why: the sleep change and the vitamin D rule both listed, no ferritin rule', /very-short-sleep/.test(html) && /vitd-low/.test(html) && !/ferritin-low/.test(html));

  // A logged period with cramps: the cycle rule fires too, and ranks below recovery and bloods.
  screen = cycleScreen({ phase: { status: 'observed', label: 'Menstruation' } });
  const S2 = person(); S2.moodLog.push({ day: TODAY, at: NOW, mood: 3, x: { cramps: 3 } });
  const d2 = await decide(S2);
  ok('period + cramps fires the cycle rule', d2.fired.includes('cycle.period-cramps'), d2.fired);
  const tierOf = id => d2.explain.fired.find(f => f.id === id)?.tier;
  ok('tiers: recovery < bloods < cycle', tierOf('recovery.very-short-sleep') < tierOf('bloods.vitd-low') && tierOf('bloods.vitd-low') < tierOf('cycle.period-cramps'), d2.explain.fired);

  // Old ferritin (retest due) is shown but not acted on.
  screen = cycleScreen();
  const d3 = await decide(person({ bloods: [ferritin(18, 200)] }));
  ok('stale ferritin → no bloods change', !d3.changes.some(c => c.rule === 'bloods.ferritin-low'), d3.changes);
}

/* ---------- Wrist temperature from Apple Health reaches S.health (the illness rule's input) ---------- */
{
  const src = { name: 'Apple Watch', bundleId: 'com.apple.health' }, raw = [];
  for (let i = 1; i <= 29; i++) {
    // 22 Dec 2026: 19:00 on the machine's own clock, with the machine's own offset on each sample (a watch and phone
    // in the same zone). It was "23:00 on the machine's clock minus 4 hours" with a fixed +4 offset: right on a Dubai
    // machine, but at UTC+14 the samples sat mid-morning at +4 and last night ended after NOW, so both checks failed.
    const k = back(i), t0 = at(k, 19), off = -new Date(t0).getTimezoneOffset();
    raw.push({ type: 'sleep', stage: 'core', start: t0, end: t0 + 7.5 * 3600e3, tzOffsetMin: off, source: src });
    raw.push({ type: 'skin_temp', value: i === 1 ? 34.8 : 34 + ((i % 3) - 1) * 0.1, unit: 'degC', start: t0 + 3600e3, end: t0 + 6 * 3600e3, tzOffsetMin: off, source: src, tempKind: 'absolute' });
  }
  const { samples } = normaliseHealth(raw, { now: NOW });
  const h = mergeHealth({}, summariseHealth(samples), { today: TODAY });
  ok('wrist temperature kept per night', Object.keys(h.nightly.skin_temp).length === 29 && h.nightly.skin_temp[LAST]?.value === 34.8, h.nightly.skin_temp[LAST]);
  const P = person({ sleepH: 7.5, bloods: [] }); P.health.data.nightly.skin_temp = h.nightly.skin_temp; P.health.data.daily.resting_hr[TODAY] = { value: 63, source: 'w' };
  BS.setProviders({ getBloodsSignals: null, getCycleSignals: null });
  const d = await decide(P);
  ok('temperature +0.8 °C and resting heart rate up → illness rule', d.fired.includes('safety.illness'), { fired: d.fired, t: d.signals.wristTemp, r: d.signals.rhr });
}

/* ---------- Illness check for everyone (QK, 2026-12-10: "Yes, everyone") ---------- */
{
  BS.setProviders({ getBloodsSignals: null, getCycleSignals: null }); // no cycle tracking at all
  const man = ({ temp = 34.8, rhr = 63, meds } = {}) => {
    const P = { profile: { sex: 'male', age: 34, goal: 'muscle', ...(meds ? { health: meds } : {}) }, sessions: [], loads: [], readiness: [], moodLog: [], health: health({ temp, rhr }) };
    return P;
  };
  const d = await decide(man());
  ok('man, no cycle tracking: temperature + resting heart rate up → illness rule', d.fired.includes('safety.illness') && !d.signals.cycle, d.fired);
  ok('…and today becomes a rest day', d.changes.some(c => c.rule === 'safety.illness' && c.setting === 'intensity' && c.value === 'rest'), d.changes);
  ok('temperature up alone → no illness rule', !(await decide(man({ rhr: 55 }))).fired.includes('safety.illness'));
  ok('resting heart rate up alone → no illness rule', !(await decide(man({ temp: 34.0 }))).fired.includes('safety.illness'));
  const bb = await decide(man({ meds: { betaBlockers: true } }));
  ok('beta-blockers: heart-rate part not used, so no illness rule', !bb.fired.includes('safety.illness') && !bb.signals.rhr && bb.explain.ignored.some(i => /heart rate/.test(i.why)), { fired: bb.fired, ignored: bb.explain.ignored });
}

/* ---------- Providers missing → those rules simply don't fire ---------- */
{
  BS.setProviders({ getBloodsSignals: null, getCycleSignals: null });
  const d = await decide(person());
  ok('no providers → no bloods or cycle signals', !d.explain.signals.some(x => x.key.startsWith('blood.') || x.key === 'cycle'), d.explain.signals.map(x => x.key));
}

console.log(fail ? `brain-wiring: ${pass} passed, ${fail} FAILED` : `brain-wiring: all ${pass} pass`);
if (fail) process.exit(1);
