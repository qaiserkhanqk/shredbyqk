// Coach dashboard: text and numbers a CLIENT controls must not become page markup (privacy and security build-out,
// 22 Dec 2026). A client writes their own rows on the server (rehab_records.record, menu_submissions.items,
// profiles.plan, sessions.faults are free-form JSON), and the coach page used to print some of those values as they
// came: a client could put markup into the coach's screen. The coach page's Content-Security-Policy stops scripts, but
// not fake forms, links or overlays. Synthetic data only. Run: node tests/coach-escape.test.mjs
import { initCoachRehab, rehabHTML, selfLogHTML } from '../js/coach-rehab.js';
import { clientCard } from '../js/dash.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${String(got).slice(0, 300)}`}`); };
const X = '<img src=x onerror=alert(1)>', Q = '"><form action=https://evil.invalid><input name=p>';
const clean = h => !/<img|<form|<input name=p|"><f/i.test(h); // the text may still be shown, escaped

globalThis.document ??= { querySelector: () => ({ addEventListener() {} }), addEventListener() {} };
// 1. A shared rehab record where every value the client can set is markup.
const state = {}; initCoachRehab({ state, cloud: null, toast() {} });
state.rehab = { c1: { consent_at: new Date().toISOString(), updated_at: new Date().toISOString(), record: { cond: X, log: [{ kind: 'safety', at: Date.now(), text: X }],
  report: { condition: X, phase: X, phases: X, phaseName: X, injured: X, diagnosed: true, confirmedBy: X, painLimit: X, doseLevel: X, flareUps: X,
    painDays: [{ during: X }, { during: 3 }], psfs: { first: X, latest: X }, outcomes: [], paused: { at: Date.now(), reason: X },
    measurements: [{ name: X, side: X, first: X, latest: X, unit: X, methods: [X] }] } } } };
const rh = rehabHTML({ id: 'c1' });
ok('rehab summary: no client value becomes markup', clean(rh), (rh.match(/.{30}<img.{30}/) || [])[0]);
ok('rehab summary: ordinary numbers still show', /phase 2 of 4/.test((() => { state.rehab.c2 = { consent_at: new Date().toISOString(), updated_at: new Date().toISOString(), record: { cond: 'lbp', report: { condition: 'Lower back', phase: 2, phases: 4, painLimit: 3, flareUps: 1, painDays: [{ during: 2 }], psfs: { first: 4, latest: 7 } } } }; return rehabHTML({ id: 'c2' }); })()));
const sl = selfLogHTML({ diary: [{ date: X, pain: X, stiffMin: X, fatigue: X, swelling: X, sleep: X, stress: X }], flares: [{ start: X, end: X }], joints: [{ date: X, label: X, marks: [X] }] });
ok('symptom diary: no client value becomes markup', clean(sl), (sl.match(/.{30}<img.{30}/) || [])[0]);

// 2. The client card: numbers worked out from client-written JSON are numbers.
const now = Date.now();
const card = clientCard({ id: 'c1', name: 'Synthetic', weekly_goal: null, plan: { days: { length: X } } }, [{ at: now - 3600e3, ex: 'squat', reps: 5, kg: 60, faults: { depth: X, knees: 2 } }, { at: now - 7200e3, ex: 'squat', reps: 5, kg: 60, faults: { knees: '3' } }], [], [], { now });
ok('weekly goal from a client-written plan is a number', typeof card.weeklyGoal === 'number' && Number.isFinite(card.weeklyGoal), card.weeklyGoal);
ok('the most repeated fault count is a number', card.topFault == null || (typeof card.topFault.n === 'number' && Number.isFinite(card.topFault.n)), JSON.stringify(card.topFault));
ok('…and real counts still add up (2 + 3 knees)', card.topFault?.id === 'knees' && card.topFault.n === 5, JSON.stringify(card.topFault));
const usual = clientCard({ id: 'c2', name: 'S', weekly_goal: 4, plan: { days: [1, 2, 3] } }, [], [], [], { now });
ok('a normal weekly goal is unchanged', usual.weeklyGoal === 4 && clientCard({ id: 'c3', name: 'S', plan: { days: [1, 2, 3] } }, [], [], [], { now }).weeklyGoal === 3 && clientCard({ id: 'c4', name: 'S' }, [], [], [], { now }).weeklyGoal === 3);

// 3. Menus sent for review: the calories box is an attribute.
const { _test } = await import('../js/coach-menus.js');
const mh = _test.subHTML({ id: 'm1', name: 'Cafe', items: [{ name: X, kcal: Q, price: Q, dish: Q }] });
ok('menu review: a client-written calorie value cannot break out of its box', clean(mh), (mh.match(/.{20}<form.{40}/) || [])[0]);

console.log(fail ? `coach-escape: ${fail} of ${pass + fail} FAILED` : `coach-escape: all ${pass} pass`); process.exit(fail ? 1 : 0);
