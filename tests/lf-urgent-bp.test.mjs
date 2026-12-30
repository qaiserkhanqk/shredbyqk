/**
 * Launch fixes, Team A (26 Dec 2026): blood pressure. Audit T01 (the emergency button opened a form), T11 (an earlier
 * clearance survived a new emergency answer) and T02 (saving the form dropped the symptom answer).
 * Synthetic records. Nothing dials: the links on the Help now screen are read as text and compared with their exact target.
 * Run: TZ=Asia/Dubai node tests/lf-urgent-bp.test.mjs, and again with TZ=Asia/Karachi.
 */
import assert from 'node:assert/strict';
import * as XS from '../js/exercise-safety.js';
import * as LG from '../js/lg-model.js';
import * as LUI from '../js/lg-ui.js';
import * as H from '../js/lg-history.js';
import * as HELP from '../js/helpnow.js';
import { activityGate } from '../js/activity-gate.js';
import { leadAction } from '../js/lg-lead.js';
import { localDate } from '../js/lg-core.js';

let n = 0, bad = 0; const t = (name, fn) => { try { fn(); n++; console.log('ok', name); } catch (e) { bad++; console.log('FAIL', name, '·', e.message.split('\n')[0]); } };
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone, now = Date.now(), day = localDate(now, tz);
const person = (bp, profile = {}) => ({ profile: { age: 35, sex: 'male', ...profile }, food: { log: [] }, longevity: { bloods: [] }, lg: { metab: { bp: { sys: 195, dia: 125, date: day, setting: 'clinic', ...bp } } } });
const sync = (S, at = now) => LG.syncBpUrgent(S, { now: at, tz });
const exercise = S => activityGate(S, { now }).exercise, steps = S => activityGate(S, { now }).steps;
const host = (input = {}) => ({ querySelector: k => (k in input ? { value: input[k] } : null), innerHTML: '' });
// 30 Dec 2026: the whole text was searched for "195" and "125", so a time such as 1798631259000 failed it by chance. Times under
// the name `at` are set aside; every other name, number and word is still searched.
const leaks = o => /195|125|sympt|pressure/i.test(JSON.stringify(o, (k, v) => (k === 'at' && Number.isInteger(v) && v > 1e12 ? undefined : v)));
const tap = (h, dataset) => h.onclick({ target: { closest: k => (k === 'button' ? { dataset } : null) } });

/* ---------- T01 ---------- */
// 26 Dec 2026, deliberate and stronger: the emergency now shows links that ring, instead of a button to the help screen.
t('T01: with a Yes answer the screen has a link that calls an ambulance, and nothing opens the metabolic form', () => {
  const S = person({ symptoms: true }), h = host(); LUI._resetView(); LUI.renderLgFour(h, { S, now, tz });
  assert.match(h.innerHTML, /<a class="cta help-call" href="tel:(998|1122)"/, 'the call is on the screen');
  assert.ok(!/data-lg4act="bp"/.test(h.innerHTML)); assert.ok(!/<button[^>]*>Call an ambulance now/.test(h.innerHTML), 'no button that only looks like a call');
});
t('T01: the page\'s one leading action goes to Help now too', () => {
  const S = person({ symptoms: true }), m = LG.lgModel(S, { now, tz }), a = leadAction({ S, m, now });
  assert.equal(a.cta, 'Call an ambulance now'); assert.equal(a.go, 'help'); assert.equal(a.call, true); assert.equal(a.act, undefined); assert.equal(a.defer, false);
});
t('T01: the emergency alert itself has the call links, also inside Metabolic Health', () => {
  const S = person({ symptoms: true }), m = LG.lgModel(S, { now, tz }); assert.match(LUI.bpAlertHTML(m, S), /href="tel:(998|1122)"/);
});
t('T01 control: a very high reading without symptoms still opens the reading itself', () => {
  const S = person({ symptoms: false }), h = host(); LUI._resetView(); LUI.renderLgFour(h, { S, now, tz });
  // 26 Dec 2026, deliberate (QK: one next step on the page): the button is the page's own next step (js/longevity-ui.js), checked in the next line; the reading's advice shows straight away here.
  assert.match(h.innerHTML, /id="lg4Bp"/, 'the reading\'s own advice, not the form (26 Dec 2026)'); { const lead = leadAction({ S, m: LG.lgModel(S, { now, tz }), now }); assert.equal(lead.cta, 'See what to do about this reading'); assert.equal(lead.defer, false); }
  LUI._resetView(); assert.equal(leadAction({ S, m: LG.lgModel(S, { now, tz }), now }).act, 'bp');
});
t('T01: Help now has the exact call target for her country, both when none is known, and words for an unlisted one', () => {
  const links = country => HELP.countriesFor({ profile: { country } }).flatMap(c => c.lines.map(([, x]) => HELP.tel(x)));
  assert.equal(links('UAE')[0], 'tel:998'); assert.equal(links('Pakistan')[0], 'tel:1122'); assert.equal(links('Lahore')[0], 'tel:1122');
  const none = links(undefined); assert.ok(none.includes('tel:998') && none.includes('tel:1122'));
  const other = HELP.countriesFor({ profile: { country: 'Norway' } }); assert.equal(other[0].lines.length, 0); assert.match(other[0].note, /Call your local emergency number now/);
});

/* ---------- T11 ---------- */
const cleared = bp => { const S = person(bp); sync(S); assert.equal(exercise(S), false); XS.clearByDoctor(S, now + 1, day); sync(S, now + 2); assert.equal(exercise(S), true, 'the clearance counts for what it was given for'); return S; };
t('T11: cleared while unanswered, then Yes: held again at once, training and steps', () => {
  const S = cleared({}); H.setBpSymptoms(S, true, { now: now + 3, tz }); sync(S, now + 3);
  assert.equal(exercise(S), false); assert.equal(steps(S), false); assert.equal(S.profile.exSafety.urgent.bp.level, 'emergency');
});
t('T11: cleared after No, then Yes: held again', () => { const S = cleared({ symptoms: false }); S.lg.metab.bp.symptoms = true; sync(S, now + 3); assert.equal(exercise(S), false); });
t('T11: the Yes arrives before the clearance was noticed (no redraw in between): still held', () => {
  const S = person({}); sync(S); XS.clearByDoctor(S, now + 1, day); S.lg.metab.bp.symptoms = true; sync(S, now + 2); assert.equal(exercise(S), false);
});
t('T11: a clearance given for the Yes stays for the same Yes, through redraws and a restart', () => {
  let S = cleared({ symptoms: true }); for (let i = 0; i < 3; i++) sync(S, now + 10 + i); S = JSON.parse(JSON.stringify(S)); LG.lgModel(S, { now, tz }); assert.equal(exercise(S), true);
});
t('T11: No after a clearance is not worse and changes nothing; a Yes after that is a new answer', () => {
  const S = cleared({ symptoms: true }); S.lg.metab.bp.symptoms = false; sync(S, now + 3); assert.equal(exercise(S), true);
  S.lg.metab.bp.symptoms = true; sync(S, now + 4); assert.equal(exercise(S), false);
});
t('T11: another very high reading on another day, or other numbers, is a new fact', () => {
  for (const bp of [{ sys: 196 }, { dia: 121 }, { date: localDate(now - 864e5, tz) }]) { const S = cleared({}); Object.assign(S.lg.metab.bp, bp); sync(S, now + 3); assert.equal(exercise(S), false, JSON.stringify(bp)); }
});
t('T11: a clearance saved by an older build is kept for an unchanged reading, and not for a Yes it never recorded', () => {
  const old = sym => { const S = person(sym === undefined ? {} : { symptoms: sym }); S.lg.bpGate = { key: `${day}|195|125`, state: 'cleared', set: false }; S.profile.exSafety = { clearedAt: now - 1 }; sync(S); return exercise(S); };
  assert.equal(old(undefined), true); assert.equal(old(false), true); assert.equal(old(true), false);
});
t('T11: another department\'s finding is not touched by the blood pressure answer', () => {
  const S = cleared({}); XS.setUrgent(S, 'bloods', { now: now + 3 }); S.lg.metab.bp.symptoms = false; sync(S, now + 4); assert.deepEqual(XS.urgentOpen(S), ['bloods']);
});
t('T11: the shared record still holds no number and no symptom', () => {
  const S = cleared({}); S.lg.metab.bp.symptoms = true; sync(S, now + 3); assert.ok(!leaks(S.profile));
});
t('T11 control: the check still catches a reading or a symptom, as a number, in words or beside a time', () => {
  for (const x of [{ sys: 195 }, { a: [{ dia: 125 }] }, { what: 'was 195/125' }, { at: 1798631259000, sys: 195 }, { symptoms: true }, { note: 'blood pressure' }]) assert.ok(leaks({ exSafety: x }), JSON.stringify(x));
  assert.ok(!leaks({ exSafety: { urgent: { bp: { at: 1798631259000, level: 'emergency' } } } }), 'a time is not a reading');
});

/* ---------- T02 ---------- */
const form = o => ({ region: null, waistCm: 81, waistDate: day, treat: {}, bp: { sys: 195, dia: 125, date: day, setting: 'clinic', ...o } });
const saveWith = o => { const S = person({ symptoms: true }); H.saveMetab(S, form(o), { now: now + 5, tz }); sync(S, now + 5); return LG.lgModel(S, { now, tz }).bp; };
t('T02: a waist-only change keeps the Yes and the emergency alert', () => assert.equal(saveWith({}).tier, 'emergency'));
t('T02: only the setting changed on the same reading: the Yes is kept', () => assert.equal(saveWith({ setting: 'home-protocol' }).tier, 'emergency'));
t('T02 control: a different reading asks again', () => { const b = saveWith({ sys: 201 }); assert.equal(b.tier, 'severe'); assert.equal(b.ask, true); assert.equal(b.hold, true); });
console.log(`lf-urgent-bp: ${n} passed, ${bad} failed · ${tz}`);
process.exit(bad ? 1 : 0);
