// Weight and food in Apple Health (js/healthsync.js) with a FAKE native Health plugin, plus resting heart rate in the
// readiness score (js/load.js). Synthetic data only. Run: node tests/healthsync.test.mjs
import * as HS from '../js/healthsync.js';
import { readiness, rhrAdjust, recommendToday } from '../js/load.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const DAY = 864e5, now = new Date(2026, 11, 9, 20, 0).getTime(), at = (d, h) => new Date(2026, 11, 9 - d, h, 0).getTime();

/** A fake Apple Health: keeps samples by sync identifier, replacing only with a higher version, like HealthKit. */
function fakeHealthKit({ allowWrite = true, weights = [] } = {}) {
  const store = new Map(), calls = [];
  const P = {
    calls, store,
    async requestAuthorization(o) { calls.push(['ask', o]); return { granted: null }; },
    async writeStatus({ types }) { return { status: Object.fromEntries(types.map(t => [t, allowWrite ? 'authorized' : 'denied'])) }; },
    async read({ types }) { calls.push(['read', types]); return { samples: types.includes('body_mass') ? weights : [] }; },
    async saveWeight({ kg, at }) { if (!allowWrite) throw new Error('permission'); calls.push(['weight', kg, at]); return { saved: true }; },
    async saveMeals({ meals }) {
      if (!allowWrite) throw new Error('permission');
      calls.push(['save', meals.map(m => m.id)]);
      for (const m of meals) for (const t of HS.FOOD_TYPES) {
        const id = `shred-meal-${m.id}-${t}`, cur = store.get(id);
        if (!cur || cur.version < m.version) store.set(id, { meal: m.id, type: t, version: m.version, value: m[{ diet_kcal: 'kcal', diet_protein: 'protein', diet_carbs: 'carbs', diet_fat: 'fat' }[t]], at: m.at });
      }
      return { saved: meals.length * 4 };
    },
    async deleteMeals({ ids }) { calls.push(['delete', ids]); let n = 0; for (const [k, v] of store) if (ids.includes(v.meal)) { store.delete(k); n++; } return { deleted: n }; },
  };
  return P;
}
const ios = P => { globalThis.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { Health: P } }; };
const android = P => { globalThis.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { Health: P } }; };
const web = () => { delete globalThis.Capacitor; };

/* ---- Weight from a smart scale ---- */
{
  const src = { name: 'Withings', bundleId: 'com.withings' };
  const raw = [
    { type: 'body_mass', value: 80.46, unit: 'kg', start: at(1, 7), source: src },
    { type: 'body_mass', value: 80.1, unit: 'kg', start: at(0, 7), source: src },
    { type: 'body_mass', value: 80.1, unit: 'kg', start: at(0, 7), source: src },            // resend
    { type: 'body_mass', value: 79.9, unit: 'kg', start: at(2, 7), source: src, mine: true }, // typed in Shred: skip
    { type: 'body_mass', value: 800, unit: 'kg', start: at(3, 7), source: src },              // impossible
    { type: 'body_mass', value: 80, unit: 'lb', start: at(4, 7), source: src },               // wrong unit
    { type: 'body_mass', value: 80, unit: 'kg', start: now + DAY, source: src },              // future
  ];
  const list = HS.normaliseWeights(raw, { now });
  check('scale weights: checked, rounded, own and odd ones dropped', list.length === 2 && list[0].kg === 80.5 && list[1].source === 'Withings', JSON.stringify(list));
  const weights = [{ at: at(5, 8), kg: 81 }], seen = [];
  const added = HS.importWeights(weights, list, seen);
  check('scale weigh-ins join the weekly check-in weigh-ins, marked from Apple Health', added.length === 2 && weights.length === 3 && weights.every((w, i) => !i || w.at > weights[i - 1].at) && weights[2].src === 'health');
  check('the newest one is shown as "from Apple Health"', HS.healthWeighIn(weights, now)?.kg === 80.1);
  weights[2].kg = 80.4; weights[2].edited = true; weights.splice(1, 1); // the person changed one and deleted another
  check('a changed or deleted scale weigh-in never comes back', HS.importWeights(weights, list, seen).length === 0 && weights.length === 2 && weights[1].kg === 80.4);
  const typed = [{ at: at(0, 7) + 3 * 60e3, kg: 80.1 }];
  check('a reading within minutes of a typed weigh-in is the same weigh-in', HS.importWeights(typed, list.slice(1), []).length === 0);
  check('an old weigh-in from Health is not shown as today\'s', HS.healthWeighIn([{ at: now - 3 * DAY, kg: 80, src: 'health' }], now) === null);
}

/* ---- Meals ---- */
const log = [
  { id: 'a', at: at(0, 8), meal: 'breakfast', kcal: 320.4, protein: 18.26, carbs: 30, fat: 12 },
  { id: 'b', at: at(0, 8) + 60e3, meal: 'breakfast', kcal: 100, protein: 2, carbs: 20, fat: 1 },
  { id: 'c', at: at(0, 13), meal: 'lunch', kcal: 650, protein: 40, carbs: 70, fat: 20 },
  { id: 'd', at: at(1, 20), meal: 'dinner', kcal: 700, protein: 35, carbs: 80, fat: 25 },
];
{
  const g = HS.mealGroups(log, { now });
  check('one total per meal per day', g.length === 3 && g.find(x => x.meal === 'breakfast').kcal === 420 && g.find(x => x.meal === 'breakfast').protein === 20.3, JSON.stringify(g.map(x => [x.id, x.kcal])));
  check('meal ids are stable: day and meal', g[0].id === '2026-12-08-dinner' && g[2].id === '2026-12-09-lunch');
}
{
  const P = fakeHealthKit(); ios(P);
  const state = { on: true, since: at(1, 0), synced: {} };
  let r = await HS.syncFood(log, state, { now, P });
  check('first sync: every meal saved once, 4 samples each', r.saved === 3 && P.store.size === 12, JSON.stringify(r));
  r = await HS.syncFood(log, state, { now: now + 1000, P });
  check('nothing changed: nothing sent again', r.saved === 0 && r.removed === 0 && P.calls.filter(c => c[0] === 'save').length === 1);
  const edited = log.map(e => e.id === 'c' ? { ...e, kcal: 500 } : e);
  r = await HS.syncFood(edited, state, { now: now + 2000, P });
  const lunch = P.store.get('shred-meal-2026-12-09-lunch-diet_kcal');
  check('an edited meal replaces its samples (no duplicate)', r.saved === 1 && P.store.size === 12 && lunch.value === 500, JSON.stringify(lunch));
  const added = [...edited, { id: 'e', at: at(0, 13) + 5 * 60e3, meal: 'lunch', kcal: 50, protein: 1, carbs: 10, fat: 0 }];
  await HS.syncFood(added, state, { now: now + 3000, P });
  check('adding food to a meal updates that meal\'s total', P.store.get('shred-meal-2026-12-09-lunch-diet_kcal').value === 550 && P.store.size === 12);
  const gone = added.filter(e => e.meal !== 'lunch');
  r = await HS.syncFood(gone, state, { now: now + 4000, P });
  check('deleting a meal in Shred deletes its samples in Apple Health', r.removed === 1 && P.store.size === 8 && ![...P.store.keys()].some(k => k.includes('lunch')) && !state.synced['2026-12-09-lunch']);
  const old = [{ id: 'z', at: at(3, 9), meal: 'lunch', kcal: 400, protein: 20, carbs: 40, fat: 10 }, ...gone];
  r = await HS.syncFood(old, state, { now: now + 5000, P });
  check('meals from before food saving was turned on are left out', r.saved === 0 && !state.synced['2026-12-06-lunch']);
  r = await HS.syncFood(log, { ...state, on: false }, { now, P });
  check('turned off: nothing is sent', r.status === 'off');
}
{
  const P = fakeHealthKit({ allowWrite: false }); ios(P);
  const state = { on: true, since: 0, synced: {} };
  const r = await HS.syncFood(log, state, { now, P });
  check('writing food not allowed: says so, remembers nothing as sent', r.status === 'permission' && !Object.keys(state.synced).length);
  check('writing weight not allowed: false, no error', (await HS.saveWeight(80, now, P)) === false);
  check('write status is read from Apple', (await HS.writeStatus(['body_mass'], P)).body_mass === 'denied');
}
{
  const P = fakeHealthKit({ weights: [{ type: 'body_mass', value: 79.8, unit: 'kg', start: at(0, 7), source: { name: 'Eufy' } }] }); ios(P);
  check('asking for weight: read and write body mass, and read body fat and lean mass, in one sheet', (await HS.askWeight(P)).ok && JSON.stringify(P.calls[0][1]) === JSON.stringify({ types: ['body_mass', 'body_fat_pct', 'lean_mass'], write: ['body_mass'] }));
  check('asking for food: write only, the four food types', (await HS.askFood(P)).ok && P.calls[1][1].write.length === 4 && !P.calls[1][1].types.length);
  const ws = await HS.readWeights({ today: '2026-12-09', now, P });
  check('reading weights through the plugin', ws.length === 1 && ws[0].kg === 79.8 && P.calls.some(c => c[0] === 'read' && c[1][0] === 'body_mass'));
  check('a typed weight goes to Apple Health', (await HS.saveWeight(80.2, now, P)) && P.calls.some(c => c[0] === 'weight' && c[1] === 80.2));
}
for (const [name, set] of [['website', web], ['Android', () => android(fakeHealthKit())]]) {
  set();
  const state = { on: true, since: 0, synced: {} };
  check(`${name}: hidden and silent`, !HS.canSyncHealth() && !(await HS.askWeight()).ok && !(await HS.askFood()).ok && (await HS.readWeights()).length === 0
    && (await HS.saveWeight(80)) === false && (await HS.syncFood(log, state, { now })).status === 'off' && !Object.keys(await HS.writeStatus(['body_mass'])).length);
}
web();

/* ---- Resting heart rate in the readiness score ---- */
{
  const c = { sleepQ: 2, stress: 2, fatigue: 2, soreness: 2, sleepH: 7.5 }, base = readiness(c, []).score;
  check('no Health data: score unchanged', readiness(c, [], {}).score === base);
  const learning = readiness(c, [], { rhr: { value: 70, day: '2026-12-09', n: 5 } });
  check('learning your normal (under 14 days): score unchanged, marked learning', learning.score === base && learning.rhr.learning);
  check('2 bpm above normal: no change', readiness(c, [], { rhr: { value: 57, normal: 55 } }).score === base);
  check('5 bpm above normal: 6 points lower', readiness(c, [], { rhr: { value: 60, normal: 55 } }).score === Math.max(0, base - 6));
  check('far above normal: at most 15 points lower', rhrAdjust({ value: 90, normal: 55 }).points === -15);
  check('below normal adds nothing', rhrAdjust({ value: 48, normal: 55 }).points === 0);
  const rec = recommendToday({ check: c, history: [], band: { rhr: { value: 59, normal: 55, high: false }, lighter: false, reasons: [] }, now });
  check('the reason is said as a pattern in plain words', rec.reasons.some(r => /Resting heart rate is 4 bpm above your normal, so readiness is 4 points lower/.test(r)) && !rec.reasons.some(r => /caus/i.test(r)), rec.reasons.join(' | '));
}

console.log(fails ? `healthsync: ${fails} failed` : 'healthsync: all pass');
process.exit(fails ? 1 : 0);
