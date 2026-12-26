// Launch fixes, food team (audit J07, J10, J14; 26 Dec 2026): habit targets during a hold, one pause for every
// reminder, and past days put right. The real js/habits-ui.js with stand-in nodes and a stand-in phone reminder.
// Synthetic people only. Run: node tests/lf-habits-holds.test.mjs
import * as H from '../js/habits.js';
let fail = 0, pass = 0;
const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); ok ? pass++ : fail++; };
let NOW = new Date(2026, 11, 26, 21, 0).getTime(); const DAY = 864e5; Date.now = () => NOW;
const back = n => H.daysBack(NOW, n), HAB = { steps: { id: 's', kind: 'steps', target: 8000, text: 'Walk' }, protein: { id: 'p', kind: 'protein', target: 100, text: 'Protein' }, water: { id: 'w', kind: 'water', target: 2, text: 'Water' } };
const storeFor = (kinds, more = {}) => ({ list: kinds.map(k => ({ ...HAB[k], since: back(40) })), at: back(40), note: '', log: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [back(i + 1), Object.fromEntries(kinds.map(k => [HAB[k].id, true]))])), remind: { on: false, time: '20:00' }, ...more });

/* ---- J07, the rule ---- */
for (const k of ['steps', 'protein', 'water']) {
  const s = storeFor([k]), free = H.stepOffers(s, { now: NOW, weightKg: 70 }), held = H.stepOffers(s, { now: NOW, weightKg: 70, holds: { [k]: true } });
  check(`J07 ${k}: a harder step is offered without a hold (control) and never with one`, free.length === 1 && free[0].dir === 'up' && held.length === 0, { free, held });
  check(`J07 ${k}: an offer drawn before the hold changes nothing when tapped after it`, H.acceptStep(s, free[0], NOW, { holds: { [k]: true } }) === s && H.acceptStep(s, free[0], NOW).list[0].target === free[0].to);
}
{ const s = storeFor(['steps']); for (const d of Object.keys(s.log)) s.log[d] = { s: false }; const o = H.stepOffers(s, { now: NOW, holds: { steps: true } });
  check('J07 an easier step is still offered during a hold', o.length === 1 && o[0].dir === 'down', o); }

/* ---- the real card ---- */
const box = { on: {}, addEventListener(t, f) { (this.on[t] ||= []).push(f); } }, calls = [];
globalThis.document = { hidden: false, querySelector: k => (k === '#habitsCard' ? box : null), addEventListener() {} };
globalThis.localStorage = { getItem: () => null, setItem() {} };
let slow = 0; const wait = () => new Promise(r => setImmediate(r)), settle = async () => { for (let i = 0; i < 40; i++) await wait(); };
globalThis.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { LocalNotifications: {
  async cancel() { for (let i = 0; i < slow; i++) await wait(); calls.push('off'); }, async checkPermissions() { return { display: 'granted' }; }, async schedule(x) { calls.push(`on ${x.notifications[0].schedule.on.hour}`); } } } };
const { initHabits, renderHabits, holdsFor, reminderHeld } = await import('../js/habits-ui.js');
const ctx = { persist() {}, toast() {}, cloud: () => null, S: null }, st = globalThis.setTimeout;
const P = { age: 34, sex: 'female', weightKg: 70, heightCm: 165, trainDays: 3 };
const person = (kinds, profile = {}, more = {}) => (ctx.S = { profile: { ...P, ...profile }, food: { log: [], steps: {} }, habits: storeFor(kinds, more.habits), sessions: [], ...more.S });
person(['steps']); globalThis.setTimeout = () => 0; initHabits(ctx); globalThis.setTimeout = st;
const click = (sel, dataset = {}) => { for (const f of box.on.click) f({ target: { closest: s => (s === sel ? { dataset } : null) } }); };
const offered = () => [...box.innerHTML.matchAll(/data-hboffer="([^"]+)"/g)].map(m => m[1]);

person(['steps']); renderHabits(); check('J07 card control: a well adult is offered the next step', offered().join() === 's', offered());
const STOP = { rehab: { active: { paused: { where: 'Session stopped', at: NOW } } } };
person(['steps'], {}, { S: STOP }); renderHabits(); check('J07 card: rehab paused after a stopped session: no more steps', !offered().length && holdsFor(ctx.S, NOW).steps === true, [offered(), holdsFor(ctx.S, NOW)]);
person(['protein'], { healthFlags: ['kidney'] }); renderHabits(); check('J07 card: a kidney condition: no more protein', !offered().length && holdsFor(ctx.S, NOW).protein === true, [offered(), holdsFor(ctx.S, NOW)]);
person(['water'], { healthFlags: ['kidney'] }); renderHabits(); check('J07 card: a kidney condition: no more water', !offered().length && holdsFor(ctx.S, NOW).water === true, [offered(), holdsFor(ctx.S, NOW)]);
person(['steps']); renderHabits(); Object.assign(ctx.S, STOP); click('[data-hbstep]', { hbstep: 's', hbans: 'yes' });
check('J07 card: the hold is read again at the tap', ctx.S.habits.list[0].target === 8000, ctx.S.habits.list[0]);
person(['steps']); renderHabits(); click('[data-hbstep]', { hbstep: 's', hbans: 'yes' });
check('J07 card control: without a hold the tap raises the target', ctx.S.habits.list[0].target === 9000, ctx.S.habits.list[0]);

/* ---- J10: one pause check, web and phone ---- */
const rem = { habits: { remind: { on: true, time: '20:00' } } };
person(['steps'], {}, rem); check('J10 control: not held', reminderHeld(ctx.S, NOW) === false);
ctx.S.habits.pauses = [{ from: back(0) }]; check('J10 a pause of the habits holds the reminder', reminderHeld(ctx.S, NOW) === true);
person(['steps'], {}, { ...rem, S: { membership: { status: 'paused' } } }); check('J10 a paused membership holds it', reminderHeld(ctx.S, NOW) === true);
const last = () => calls[calls.length - 1];
person(['steps'], {}, rem); renderHabits(); await settle();
for (const f of box.on.change) f({ target: { id: 'hbRemind', checked: true } }); await settle(); check('J10 phone: the reminder is set', last() === 'on 20', calls);
click('#hbPause'); await settle(); check('J10 phone: "Pause (travel, ill)" cancels it', last() === 'off', calls);
click('#hbPause'); await settle(); check('J10 phone: resuming sets it again', last() === 'on 20', calls);
{ const n = calls.length; renderHabits(); renderHabits(); await settle(); check('J10 phone: drawing the card again changes nothing', calls.length === n, calls.slice(n)); }
slow = 6; click('#hbPause'); slow = 0; click('#hbPause'); click('#hbPause'); await settle(); check('J10 phone: quick pause, resume, pause ends paused', last() === 'off', calls); click('#hbPause'); await settle();
ctx.S.membership = { status: 'paused' }; renderHabits(); await settle(); check('J10 phone: a membership paused elsewhere cancels it at the next draw', last() === 'off', calls);
ctx.S.membership = null; renderHabits(); await settle(); ctx.S.habits.list = []; renderHabits(); await settle(); check('J10 phone: no habits left, no reminder', last() === 'off', calls);
{ let shown = 0; const LN = globalThis.Capacitor; globalThis.Capacitor = undefined; ctx.toast = t => { if (/Habits left today/.test(t)) shown++; };
  person(['steps'], {}, rem); ctx.S.habits.pauses = [{ from: back(0) }]; renderHabits(); const p = shown; ctx.S.habits.pauses = []; renderHabits();
  check('J10 web: no prompt while paused, one when not', p === 0 && shown === 1, [p, shown]); globalThis.Capacitor = LN; }

/* ---- J14: earlier days ---- */
const meal = (n, g, id = 'm' + n) => ({ id, at: NOW - n * DAY - 6 * 3600e3, name: 'x', meal: 'Lunch', kcal: 500, protein: g });
const run = (store, log, extra = {}) => H.autoTick(store, { protein: H.proteinByDay(log, NOW), steps: {}, proteinTarget: null, ...extra }, NOW);
const empty = { ...storeFor(['protein']), log: {} };
const a = run(empty, [meal(2, 120), meal(0, 10)]); check('J14 a meal added to an earlier day ticks that day', a.store.log[back(2)]?.p === 'food' && !a.store.log[back(0)], a.store.log);
const b = run(a.store, [meal(2, 30), meal(0, 10)]); check('J14 editing it below the target takes the app\'s own tick back', !b.store.log[back(2)] && b.past.length === 1, b.past);
check('J14 deleting the only meal of that day does too', !run(a.store, []).store.log[back(2)]);
check('J14 a tick she tapped herself is never touched', run({ ...a.store, log: { [back(2)]: { p: true } } }, []).store.log[back(2)].p === true);
check('J14 her own "not done" is never overwritten', run({ ...a.store, log: { [back(2)]: { p: false } } }, [meal(2, 200)]).store.log[back(2)].p === false);
{ const raised = { ...a.store, list: a.store.list.map(h => ({ ...h, target: 150, was: [{ until: back(1), target: 100 }], changed: { at: back(1), from: 100, to: 150, dir: 'up' } })) };
  check('J14 a day before the target rose is judged by the target it had', run(raised, [meal(2, 120), meal(0, 120)]).store.log[back(2)]?.p === 'food' && !run(raised, [meal(0, 120)]).store.log[back(0)]); }
check('J14 the coach gets the corrected days', H.forSync(b.store, NOW).log?.[back(2)]?.p == null, H.forSync(b.store, NOW));
{ const again = run(b.store, [meal(2, 30), meal(0, 10)]); check('J14 a second pass changes nothing', !again.changed && again.store === b.store); }

console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
