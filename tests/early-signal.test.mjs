// The early signal (1 Jan 2027, QK: switched on): a small change from the member's own normal, two nights running, offers
// an easier day. It never holds a session, never says anyone is ill, and never reaches a coach.
// Run: TZ=Asia/Dubai node tests/early-signal.test.mjs
import { readFileSync } from 'node:fs';
import * as E from '../js/early-signal.js';
import * as BT from '../js/brain-today.js';
import { RULE } from '../js/brain-rules.js';
import { LAUNCH_FLAGS, LAUNCH_KEY } from '../js/launch-flags.js';
import { addDays } from '../js/health.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const NOW = Date.parse('2026-12-10T08:00:00'), TODAY = '2026-12-10', LAST = '2026-12-09', ID = 'recovery.early-signal';
const at = (k, h) => Date.parse(`${k}T${String(h).padStart(2, '0')}:00:00`);
// Steady nights with a small wobble. rhr / hrv / temp: how far the last `run` nights sit from that normal.
function health({ days = 40, run = 2, rhr = 0, hrv = 0, temp = 0, src = () => 'w', noTemp = false } = {}) {
  const nights = {}, hr = {}, v = {}, t = {};
  for (let i = 0; i < days; i++) {
    const k = addDays(LAST, -i), w = (i % 3) - 1, on = i < run ? 1 : 0, source = src(i);
    nights[k] = { asleepMin: 450 + w * 15, start: at(k, 23), end: at(addDays(k, 1), 7), source, sourceName: 'Apple Watch' };
    hr[addDays(k, 1)] = { value: 55 + w + on * rhr, source };
    v[k] = { value: 60 + w * 4 + on * hrv, source };
    if (!noTemp) t[k] = { value: 34 + w * 0.1 + on * temp, source };
  }
  return { data: { nights, daily: { resting_hr: hr }, nightly: { hrv_rmssd: v, skin_temp: t } } };
}
const person = (h, extra = {}) => ({ profile: { sex: 'male', age: 32, goal: 'muscle' }, sessions: [], loads: [], readiness: [], moodLog: [], health: health(h), ...extra });
const SMALL = { rhr: 4, temp: 0.35 };                   // under the illness rule's +5 bpm and +0.5 °C
const decide = (S, o = {}) => BT.decideToday(S, { now: NOW, ...o });
const card = d => d.cards.find(c => c.id === ID), fires = (S, o) => !!card(decide(S, o));

/* ---------- When it speaks ---------- */
{
  const S = person(SMALL), d = decide(S);
  ok('two signs off for two nights: the offer shows', !!card(d), d.cards.map(c => c.id));
  ok('it is an offer with three answers', JSON.stringify(card(d)?.offer) === JSON.stringify(['keep', 'easier', 'skip']), card(d));
  ok('nothing in the plan changes by itself', !d.changes.length && !d.hold && !d.ill && BT.planAdjust(d) === null, d.changes);
  ok('an ordinary fortnight: silent', !fires(person({})));
  ok('one night only: silent', !fires(person({ ...SMALL, run: 1 })));
  ok('one sign only: silent', !fires(person({ rhr: 4 })) && !fires(person({ temp: 0.35 })));
  ok('the good direction never counts', !fires(person({ rhr: -6, hrv: 25, temp: -0.5 })));
  ok('changes the size of the reel\'s averages: silent', !fires(person({ rhr: 0.11, hrv: -0.19, temp: 0.18 })));
  ok('too few own nights (13 before the two): silent', !fires(person({ ...SMALL, days: 15 })));
  ok('14 own nights before the two: may speak', fires(person({ ...SMALL, days: 16 })));
  ok('a new watch is never compared with the old one', !fires(person({ ...SMALL, src: i => (i < 2 ? 'new' : 'old') })));
  ok('a missing night is not filled in', (() => { const s = person(SMALL); delete s.health.data.nightly.skin_temp[addDays(LAST, -1)]; return !fires(s); })());
  ok('heart rate not in yet today: the last two mornings are read', (() => { const s = person({ ...SMALL, run: 3 }); delete s.health.data.daily.resting_hr[TODAY]; return fires(s); })());
}
/* ---------- When something else should speak, or nothing ---------- */
{
  ok('the illness rule fires: this stays quiet', (() => { const d = decide(person({ rhr: 8, temp: 0.8 })); return d.fired.includes('safety.illness') && !card(d) && !d.fired.includes(ID); })());
  ok('they said they are ill: quiet', !fires(person(SMALL, { moodLog: [{ day: TODAY, at: NOW, mood: 3, x: { ill: true } }] })));
  ok('heart-rate medicine: quiet', !fires(person(SMALL, { profile: { sex: 'male', age: 50, health: { betaBlockers: true } } })) && !fires(person(SMALL, { profile: { sex: 'male', age: 50, health: { bpMeds: true } } })));
  ok('under 18: quiet', !fires(person(SMALL, { profile: { sex: 'male', age: 16 } })));
  ok('pregnant: quiet', !fires(person(SMALL, { profile: { sex: 'female', age: 30, pregnant: true } })));
  ok('watch data switched off in Settings: quiet', !fires(person(SMALL, { dayBrainPrefs: { off: { health: true } } })));
  ok('training stopped by a doctor hold: no session offer', !fires(person(SMALL, { profile: { sex: 'male', age: 32, exSafety: { answeredAt: NOW, doctorNo: true } } })));
  ok('today is already lighter: nothing to offer', (() => { const d = decide(person({ rhr: 7, temp: 0.35 })); return d.changes.some(c => c.rule === 'recovery.rhr-high') && !card(d); })());
  ok('never two offers on one day', (() => { const s = person(SMALL, { dayBrain: { bodyLoad: { days: Object.fromEntries([1, 2, 3, 4].map(i => [addDays(TODAY, -i), { s: 70, l: 'high', m: 'watch' }])) } } }); return decide(s).cards.filter(c => c.offer).length <= 1; })());
}
/* ---------- The cycle moves the same signs ---------- */
{
  const woman = (x, h = SMALL) => person(h, { profile: { sex: 'female', age: 30, goal: 'muscle', ...x } });
  ok('a woman whose cycle the app does not know: a cycle-sized change is silent', !fires(woman({})));
  ok('natural cycle, second half: silent', !fires(woman({}), { cycle: { status: 'natural', phase: 'luteal', evidence: 'logged' } }));
  ok('a change clearly bigger than a cycle still speaks', fires(woman({}, { rhr: 5.2, temp: 0.65 })));
  ok('a hormonal method is no exception', !fires(woman({}), { cycle: { status: 'hormonal' } }));
  ok('a logged period: the change is not the second half', fires(woman({}), { cycle: { status: 'natural', phase: 'menstrual', evidence: 'observed' } }));
  ok('past the age of cycles: read as anyone else', fires(woman({ age: 62 })));
}
/* ---------- The answer ---------- */
{
  const S = person(SMALL);
  ok('"easier" is theirs, for today', BT.chooseOffer(S, TODAY, ID, 'easier') && (() => { const d = decide(S), c = d.changes.find(x => x.rule === ID); return c?.value === 'lighter' && !card(d) && !d.hold; })());
  ok('and can be undone', BT.undoOffer(S, TODAY, ID) && !decide(S).changes.length && fires(S));
  BT.chooseOffer(S, TODAY, ID, 'keep');
  ok('answered: not asked again today', !fires(S));
  const later = n => { const s = person(SMALL); s.dayBrain = JSON.parse(JSON.stringify(S.dayBrain)); const mv = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [addDays(k, n), v])); const h = s.health.data; h.nights = mv(h.nights); h.daily.resting_hr = mv(h.daily.resting_hr); h.nightly.hrv_rmssd = mv(h.nightly.hrv_rmssd); h.nightly.skin_temp = mv(h.nightly.skin_temp); return fires(s, { now: NOW + n * 864e5 }); };
  ok('nor for the next two days; after that it may ask', !later(1) && !later(2) && later(3), [later(1), later(2), later(3)]);
}
/* ---------- Words, privacy, the switch ---------- */
{
  const t = RULE[ID].card.text, d = decide(person(SMALL)), sync = JSON.stringify(BT.forSync(person(SMALL), d));
  ok('never says ill, sick, infection or what will happen', !/\b(ill|illness|sick|infection|virus|covid|fever|will|getting|coming)\b/i.test(t), t);
  ok('none of the banned words', !/accurate|validated|diagnos|treat|cure|unlock|elevate|revolutionis|game-changer/i.test(t), t);
  ok('points to a doctor in the app\'s own words', /ask a doctor about anything that worries you/i.test(t), t);
  ok('a coach never sees it', !/early|sign/i.test(sync), sync);
  ok('ships switched on (QK, 1 Jan 2027)', LAUNCH_FLAGS.earlySignal === true);
  globalThis.localStorage = { getItem: k => (k === LAUNCH_KEY ? '{"earlySignal":false}' : null) };
  ok('and can be switched off', !fires(person(SMALL))); delete globalThis.localStorage;
  const doc = readFileSync(new URL('../docs/clinical-review/early-signal.md', import.meta.url), 'utf8');
  ok('on the clinician list, unsigned', /Nobody has reviewed these rules yet/.test(doc) && doc.split('\n').filter(l => /^\| `early\./.test(l)).length >= 5 && doc.split('\n').filter(l => /^\| `early\./.test(l)).every(l => /\|\s*\|$/.test(l)));
}
/* ---------- How often it speaks to people with nothing going on (made-up people, seeded) ---------- */
{
  let s = 7; const u = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; }, g = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
  // Night-to-night carry-over 0.4 and a shared daily swing (r about 0.3): signs that move together, the harder case.
  let asks = 0, days = 0;
  for (let p = 0; p < 150; p++) {
    const hr = {}, v = {}, t = {}; let a = 0, b = 0, c = 0, z = 0; const k = 0.4, q = Math.sqrt(1 - k * k);
    for (let i = 0; i < 120; i++) {
      const day = addDays('2026-08-01', i); z = k * z + q * g(); a = k * a + q * g(); b = k * b + q * g(); c = k * c + q * g();
      const m = x => 0.55 * z + 0.835 * x;
      hr[addDays(day, 1)] = { value: 56 + 2.2 * m(a), source: 'w' }; v[day] = { value: Math.exp(4 - 0.14 * m(b)), source: 'w' }; t[day] = { value: 34 + 0.2 * m(c), source: 'w' };
    }
    let quiet = 0;
    for (let i = 31; i < 120; i++) { days++; if (quiet-- > 0) continue; if (E.earlySignal({ rhr: hr, hrv: v, temp: t }, addDays('2026-08-01', i)).on) { asks++; quiet = E.EARLY.quietDays - 1; } }
  }
  const per = days / asks;
  console.log(`info healthy made-up people: one offer every ${Math.round(per)} days`);
  ok('a well person is asked no more than about once in two months', per >= 60, per);
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
