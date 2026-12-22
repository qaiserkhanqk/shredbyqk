// 15 Dec 2026 (audit of v257, B1 "urgent holds and pregnancy"): a pregnancy told to the app anywhere reaches today's
// safety rules at once, and the cached decision on Home is recomputed the moment safety information changes.
import * as BT from '../js/brain-today.js';
import { safetyKey } from '../js/brain-today-ui.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const NOW = Date.parse('2026-12-10T08:00:00');
const base = (profile = {}, extra = {}) => ({ profile: { sex: 'female', age: 30, goal: 'muscle', ...profile }, sessions: [], loads: [], readiness: [], moodLog: [], ...extra });
const fired = d => d.fired || d.rules?.map(r => r.id) || [];
const isPreg = d => fired(d).includes('safety.pregnancy') || JSON.stringify(d).includes('safety.pregnancy');

// Each place a pregnancy can be recorded must switch on the safety rule.
const places = {
  'health setting': base({ health: { pregnant: true } }),
  'health flag': base({ healthFlags: ['Pregnant'] }),
  'skin questions (life stage)': base({}, { beauty: { skin: { routine: { answers: { preg: 'pregnant' } } } } }),
  'cycle screen life-stage answer': base({ lifeStageFrom: { cycle: { pregnant: true, at: NOW } } }),
};
for (const [where, S] of Object.entries(places)) check(`pregnancy from ${where} reaches today's rules`, isPreg(BT.decideToday(S, { now: NOW })));
check('no pregnancy: no pregnancy rule', !isPreg(BT.decideToday(base(), { now: NOW })));
// No harder setting on any of them.
for (const [where, S] of Object.entries(places)) {
  const d = BT.decideToday(S, { now: NOW });
  check(`pregnant (${where}): nothing made harder`, !(d.changes || []).some(c => /harder|heavy|increase|up/i.test(`${c.value}`)), JSON.stringify(d.changes));
}

// The Home cache: any change to safety information changes the key, so the 10-minute cache can't serve an old plan.
const S = base();
const k0 = safetyKey(S);
S.profile.lifeStageFrom = { skin: { pregnant: true, at: NOW } };
check('telling the app about a pregnancy invalidates the cached decision', safetyKey(S) !== k0);
const k1 = safetyKey(S);
(S.longevity ||= {}).bloods = [{ id: 'hba1c', at: NOW, si: 9.6 }];
check('a new blood result invalidates the cached decision', safetyKey(S) !== k1);
const k2 = safetyKey(S);
S.profile.healthFlags = ['Doctor said rest'];
check('a new health flag invalidates the cached decision', safetyKey(S) !== k2);
check('unchanged state keeps the cache', safetyKey(S) === safetyKey(S));

// 23 Dec 2026: a corrected check-in today invalidates the cached decision (Home and Training must agree at once).
{ const S2 = { profile: {}, readiness: [{ at: Date.now(), sleepH: 5, fatigue: 6, stress: 6, soreness: 6, sleepQ: 6 }] }, kA = safetyKey(S2); S2.readiness = [{ at: Date.now(), feel: 'great' }];
  check('a changed check-in today invalidates the cached decision', safetyKey(S2) !== kA && safetyKey(S2) === safetyKey(S2)); }
console.log(fail ? `qk-1215-safety-now: ${fail} FAILED` : 'qk-1215-safety-now: all pass');
process.exit(fail ? 1 : 0);
