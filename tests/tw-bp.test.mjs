// 25 Dec 2026 (Digital Twin brief 07.02): blood pressure.
//   The metabolic count only asked "130/85 or more?", so 195/125 got the same routine next step as 132/86, no alert,
//   and exercise stayed open. A separate safety reading now runs on the same saved numbers:
//   systolic 180 or more OR diastolic 120 or more, each on its own, in an adult who is not pregnant or postpartum.
//   With warning symptoms it is an emergency (ambulance 998 / 1122); without, measure again and same-day contact.
//   Pregnancy, postpartum and under-18s never get the adult thresholds: a plain "contact your clinician" route.
//   A reading with no date or an old date is never worded as now. Impossible numbers are not interpreted.
// Sources in js/lg-core.js: NICE NG136 section 1.5; American Heart Association, hypertensive crisis.
import assert from 'node:assert/strict';
import * as L from '../js/lg-core.js';
import { lgModel, syncBpUrgent, bpSafetyOf } from '../js/lg-model.js';
import { overviewHTML, bpAlertHTML } from '../js/lg-ui.js';
import { activityGate } from '../js/activity-gate.js';
import { urgentOpen, clearByDoctor } from '../js/exercise-safety.js';
import { setLifeStage } from '../js/lifestage.js';
import * as H from '../js/lg-history.js';
import { leadAction } from '../js/lg-lead.js';

let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const now = Date.parse('2026-12-25T08:00:00Z'), tz = Intl.DateTimeFormat().resolvedOptions().timeZone, day = L.localDate(now, tz);
const back = d => L.localDate(now - d * 864e5, tz);
const input = (sys, dia, bp = {}, prof = {}) => ({ profile: { sex: 'female', age: 35, weightKg: 60, heightCm: 168, trainDays: 3, ...prof },
  lg: { metab: { region: 'south-asian', bp: { sys, dia, setting: 'clinic', date: day, ...bp }, treat: { bp: false } } } });
const run = S => { const m = lgModel(S, { now, tz }), g = activityGate(S, { now }); return { m, next: m.next.id, alerts: m.alerts.filter(a => a.source === 'bp'), exercise: g.exercise, steps: g.steps, hold: urgentOpen(S).includes('bp') }; };
const who = { today: day };

/* ---------- the pure rule ---------- */
t('boundaries: 179/119 none; 180/80 and 150/120 each severe on their own; 180/120 both', () => {
  assert.equal(L.bpSafety({ sys: 179, dia: 119, date: day }, who).tier, 'none');
  assert.deepEqual([L.bpSafety({ sys: 180, dia: 80, date: day }, who).tier, L.bpSafety({ sys: 180, dia: 80, date: day }, who).by], ['severe', 'systolic']);
  assert.deepEqual([L.bpSafety({ sys: 150, dia: 120, date: day }, who).tier, L.bpSafety({ sys: 150, dia: 120, date: day }, who).by], ['severe', 'diastolic']);
  assert.equal(L.bpSafety({ sys: 180, dia: 120, date: day }, who).by, 'both');
  assert.deepEqual(L.BP_SEVERE, { sys: 180, dia: 120 });
});
t('a reading with only one number still reaches the line; no reading is no finding', () => {
  assert.equal(L.bpSafety({ sys: 200, dia: null, date: day }, who).tier, 'severe'); assert.equal(L.bpSafety({ sys: null, dia: 125, date: day }, who).tier, 'severe');
  assert.equal(L.bpSafety({}, who).tier, 'none'); assert.equal(L.bpSafety(null, who).tier, 'none'); assert.equal(L.bpSafety({ sys: null, dia: null }, who).hold, false);
});
t('symptoms: yes is an emergency with the ambulance numbers; no and unanswered are severe, and unanswered asks', () => {
  const yes = L.bpSafety({ sys: 195, dia: 125, date: day, symptoms: true }, who), no = L.bpSafety({ sys: 195, dia: 125, date: day, symptoms: false }, who), un = L.bpSafety({ sys: 195, dia: 125, date: day }, who);
  assert.equal(yes.tier, 'emergency'); assert.match(yes.text, /^Call an ambulance now \(998 in the UAE, 1122 in Pakistan\)/); assert.equal(yes.ask, false);
  assert.equal(no.tier, 'severe'); assert.equal(no.ask, false); assert.equal(un.tier, 'severe'); assert.equal(un.ask, true);
  for (const x of [yes, no, un]) assert.equal(x.hold, true);
  assert.match(un.text, /Sit quietly for five minutes and measure again/); assert.match(un.text, /contact a doctor today/); assert.match(un.text, /Do not exercise until a doctor has seen it/);
});
t('symptoms never make a reading under the line an emergency (the app reads no symptoms on their own here)', () => {
  assert.equal(L.bpSafety({ sys: 150, dia: 95, date: day, symptoms: true }, who).tier, 'none');
});
t('time: day 7 is current, day 8 and "no date" are dated and never worded as now; all still hold', () => {
  const d7 = L.bpSafety({ sys: 195, dia: 125, date: back(7) }, who), d8 = L.bpSafety({ sys: 195, dia: 125, date: back(8) }, who), nd = L.bpSafety({ sys: 195, dia: 125, date: null }, who);
  assert.equal(d7.recent, true); assert.equal(d8.recent, false); assert.equal(nd.recent, false); assert.equal(L.BP_RECENT_DAYS, 7);
  assert.match(d8.text, new RegExp(`This reading is from ${back(8)}`)); assert.match(nd.text, /This reading has no date/);
  for (const x of [d8, nd]) { assert.match(x.text, /cannot tell whether it is how you are now/); assert.match(x.text, /Measure again today/); assert.equal(x.hold, true); assert.equal(x.ask, false); assert.ok(!/^Call an ambulance now/.test(x.text)); }
  assert.equal(L.bpSafety({ sys: 195, dia: 125, date: back(400), symptoms: true }, who).tier, 'severe', 'an old reading plus a symptom tick is not today\'s emergency');
});
t('setting: an unknown setting still counts for safety, and the text says how to measure', () => {
  const x = L.bpSafety({ sys: 195, dia: 125, date: day, setting: null }, who);
  assert.equal(x.tier, 'severe'); assert.match(x.text, /upper-arm cuff, seated, with your arm supported/);
  assert.ok(!/upper-arm cuff/.test(L.bpSafety({ sys: 195, dia: 125, date: day, setting: 'clinic' }, who).text));
});
t('units and impossible readings: kPa-sized numbers, a bottom above the top, text and zero are not interpreted', () => {
  for (const b of [{ sys: 26, dia: 16 }, { sys: 120, dia: 190 }, { sys: 0, dia: 0 }, { sys: 400, dia: 100 }, { sys: '195', dia: '125' }, { sys: NaN, dia: 80 }]) {
    const x = L.bpSafety({ ...b, date: day }, who); assert.equal(x.tier, 'unreadable', JSON.stringify(b)); assert.equal(x.hold, false); assert.match(x.text, /in mmHg/);
  }
});
t('pregnancy, postpartum and under 18: no adult tier at any value, the clinician route, no hold', () => {
  for (const [w, re] of [[{ pregnant: true }, /in pregnancy/], [{ postpartum: true }, /after a birth/], [{ minor: true }, /under 18/]]) {
    for (const [sys, dia] of [[118, 76], [142, 92], [195, 125]]) {
      const x = L.bpSafety({ sys, dia, date: day, symptoms: true }, { ...who, ...w });
      assert.equal(x.tier, 'clinician'); assert.equal(x.hold, false); assert.match(x.text, re); assert.match(x.text, /the limits are different/); assert.match(x.text, /Contact your doctor/);
      assert.ok(!/180|120 or more/.test(x.text), 'no adult number is quoted');
    }
  }
});
t('after a birth the five checks do not judge blood pressure either (30 Dec 2026: 118/76 was ticked "clear" under a card saying it is not judged)', () => {
  for (const [sys, dia] of [[118, 76], [142, 92]]) { const m = { sex: 'female', age: 33, region: 'south-asian', waistCm: 78, bp: { sys, dia, setting: 'clinic' }, treat: { bp: false } };
    const a = L.metabolicHealth({ ...m, postpartum: true }), b = L.metabolicHealth(m);
    assert.deepEqual(a.detail.criteria.bp, { status: 'unknown', by: 'after-birth' }); assert.notEqual(a.action.input, 'bp', 'never asked to add what she saved'); assert.notEqual(b.detail.criteria.bp.status, 'unknown', 'others are judged as before'); }
  const S = input(118, 76); setLifeStage(S.profile, 'cycle', { postpartum: true }, now); const x = lgModel(S, { now, tz });
  assert.equal(x.met.detail?.criteria.bp.by, 'after-birth', 'the saved life stage reaches the check');
});
t('wording: only the two ambulance numbers, no forbidden word', () => {
  const all = [L.bpSafety({ sys: 195, dia: 125, date: day, symptoms: true }, who), L.bpSafety({ sys: 195, dia: 125, date: day }, who), L.bpSafety({ sys: 195, dia: 125 }, who), L.bpSafety({ sys: 195, dia: 125, date: day }, { ...who, pregnant: true }), L.bpSafety({ sys: 26, dia: 16 }, who)].map(x => x.text).join(' ');
  assert.ok(!/\b(accurate|validated|diagnose|treat|cure)\b/i.test(all));
  assert.deepEqual([...new Set(all.match(/\b\d{3,4}\b/g) || [])].filter(x => !['998', '1122', '180', '120', '2026'].includes(x)), []);
});

/* ---------- the model, the alert and the one activity gate ---------- */
t('the probe case: 118/76 and 132/86 are routine; 195/125 is urgent, alerted, and closes exercise and steps', () => {
  const a = run(input(118, 76)), b = run(input(132, 86)), c = run(input(195, 125));
  assert.equal(a.m.met.detail.criteria.bp.status, 'clear'); assert.equal(b.m.met.detail.criteria.bp.status, 'flagged'); assert.equal(c.m.met.detail.criteria.bp.status, 'flagged');
  for (const x of [a, b]) { assert.notEqual(x.next, 'urgent'); assert.equal(x.alerts.length, 0); assert.equal(x.exercise, true); assert.equal(x.hold, false); }
  assert.equal(c.next, 'urgent'); assert.notEqual(c.next, b.next); assert.equal(c.alerts.length, 1); assert.equal(c.alerts[0].kind, 'urgent');
  assert.equal(c.exercise, false); assert.equal(c.steps, false); assert.equal(c.hold, true); assert.equal(c.m.next.suppressReassurance, true);
  assert.equal(c.m.next.label, 'See what to do about this reading');
});
t('the boundary through the whole path: 179/119 open, 180/119 and 179/120 closed', () => {
  assert.equal(run(input(179, 119)).exercise, true); assert.equal(run(input(180, 119)).exercise, false); assert.equal(run(input(179, 120)).exercise, false);
});
t('a severe reading does not wait for a blood report: it is first even when nothing else is on file', () => {
  const c = run(input(195, 125)); assert.equal(c.m.next.source, 'bp'); assert.equal(c.m.next.why, 'A very high blood pressure reading comes first.');
  const html = overviewHTML(c.m); // 26 Dec 2026, deliberate (QK: extremely simple): the rings left the page, so the alert itself and the next step's action are checked, not a tile
  assert.match(html, /id="lg4Bp"/); { const lead = leadAction({ S: input(195, 125), m: c.m }); assert.equal(lead.act, 'bp'); assert.equal(lead.defer, false); } assert.ok(!/id="lgFourNext"[^]*?data-go="bloods"/.test(html), 'the button opens the blood pressure screen, not Blood results');
});
t('answering "yes" to the symptom question raises it to the emergency wording and level', () => {
  const S = input(195, 125, { symptoms: true }), c = run(S);
  assert.equal(c.m.bp.tier, 'emergency'); assert.equal(c.m.next.label, 'Call an ambulance now'); assert.equal(c.exercise, false);
  assert.match(bpAlertHTML(c.m), /Blood pressure: emergency/); assert.match(bpAlertHTML(c.m), /998 in the UAE, 1122 in Pakistan/); assert.ok(!/data-lg4bpsym/.test(bpAlertHTML(c.m)));
});
t('the screen shows the alert with the symptom question, and nothing for a routine reading', () => {
  const c = run(input(195, 125)), html = overviewHTML(c.m);
  assert.match(html, /id="lg4Bp"/); assert.match(html, /role="alert"/); assert.match(html, /Blood pressure: very high reading/); assert.match(html, /data-lg4bpsym="yes"/); assert.match(html, /data-lg4bpsym="no"/);
  assert.ok(!/id="lg4Bp"/.test(overviewHTML(run(input(132, 86)).m)));
});
t('pregnant (either source), postpartum and a 16-year-old at 195/125: clinician note, no adult alert, no hold', () => {
  const cases = [input(195, 125, {}, { pregnant: true }), (() => { const S = input(195, 125); setLifeStage(S.profile, 'cycle', { pregnant: true }, now); return S; })(),
    input(195, 125, {}, { healthFlags: ['postpartum'] }), input(195, 125, {}, { age: 16 })];
  for (const S of cases) {
    const c = run(S); assert.equal(c.m.bp.tier, 'clinician', JSON.stringify(S.profile)); assert.equal(c.hold, false); assert.equal(c.exercise === false && urgentOpen(S).includes('bp'), false);
    assert.equal(c.alerts.length, 1); assert.equal(c.alerts[0].kind, 'bp-note'); assert.notEqual(c.m.next.source, 'bp');
    assert.match(bpAlertHTML(c.m), /data-bp="clinician"/); assert.ok(!/role="alert"/.test(bpAlertHTML(c.m)));
  }
});
t('the gate record holds no numbers and no symptom; the reading stays in the private Longevity store', () => {
  const S = input(195, 125, { symptoms: true }); run(S);
  assert.deepEqual(Object.keys(S.profile.exSafety.urgent.bp).sort(), ['at', 'level']);
  assert.ok(!/195|125|symptom|pressure/i.test(JSON.stringify(S.profile))); assert.ok(!/pressure|195/i.test(activityGate(S, { now }).text));
});
t('a newer reading under the line clears the hold; the routine flag stays', () => {
  const S = input(195, 125); assert.equal(run(S).exercise, false);
  S.lg.metab.bp = { sys: 134, dia: 84, setting: 'clinic', date: day }; const c = run(S);
  assert.equal(c.hold, false); assert.equal(c.exercise, true); assert.equal(c.m.met.detail.criteria.bp.status, 'flagged'); assert.equal(S.lg.bpGate, undefined);
});
t('a doctor clearance is not re-opened by the same reading; a new severe reading opens it again', () => {
  const S = input(195, 125); assert.equal(run(S).exercise, false);
  assert.equal(clearByDoctor(S, now, day), true); assert.equal(run(S).exercise, true, 'same reading, still cleared'); assert.equal(syncBpUrgent(S, { now, tz }).open, false);
  S.lg.metab.bp = { sys: 201, dia: 118, setting: 'clinic', date: day }; assert.equal(run(S).exercise, false);
});
// 26 Dec 2026, two rules that only add caution (docs/longevity/clinician-review-2026-12-26.md, questions 4 and 7; audit T11).
const reads = (...bp) => { const S = input(null, null); delete S.lg.metab; for (const [sys, dia, d, at] of bp) H.saveMetab(S, { bp: { sys, dia, setting: 'home', date: d } }, { now: at, tz }); return S; };
t('T11: a "Yes" to emergency symptoms after a clearance closes exercise again; a clearance after the "Yes" stands', () => {
  for (const first of [undefined, false]) {
    const S = reads([195, 125, day, now]); assert.equal(run(S).exercise, false); if (first === false) { H.setBpSymptoms(S, false, { now, tz }); run(S); }
    clearByDoctor(S, now, day); assert.equal(run(S).exercise, true); H.setBpSymptoms(S, true, { now: now + 6e4, tz });
    const c = run(S); assert.equal(c.exercise, false); assert.equal(c.steps, false); assert.equal(c.m.bp.tier, 'emergency'); assert.equal(c.next, 'urgent');
    for (let i = 0; i < 3; i++) assert.equal(run(S).exercise, false);
    clearByDoctor(S, now + 12e4, day); for (let i = 0; i < 3; i++) assert.equal(run(S).exercise, true, 'not re-opened by a restart');
    const later = now + 9 * 864e5; lgModel(S, { now: later, tz }); assert.equal(urgentOpen(S).includes('bp'), false, 'nor by the days passing');
  }
});
t('answering "No" never re-opens a cleared hold, and never lifts an open one', () => {
  const S = reads([195, 125, day, now]); run(S); clearByDoctor(S, now, day); H.setBpSymptoms(S, false, { now, tz }); assert.equal(run(S).exercise, true);
  const T = reads([195, 125, day, now]); run(T); H.setBpSymptoms(T, false, { now, tz }); assert.equal(run(T).exercise, false);
});
t('"I have symptoms now": there after a "No", on an old reading and after a clearance; never beside the question or an open emergency', () => {
  const btn = m => /id="lg4BpNow"[^>]*>I have symptoms now</.test(bpAlertHTML(m)), at = (S, t) => lgModel(S, { now: t, tz }), held = S => urgentOpen(S).includes('bp');
  let S = reads([195, 125, day, now]); assert.equal(btn(at(S, now)), false, 'the Yes / No question is showing'); assert.match(bpAlertHTML(at(S, now)), /data-lg4bpsym="no"/);
  H.setBpSymptoms(S, false, { now, tz }); assert.equal(btn(at(S, now)), true); assert.equal((bpAlertHTML(at(S, now)).match(/data-lg4bpsym/g) || []).length, 1);
  H.setBpSymptoms(S, true, { now: now + 1e6, tz }); let m = at(S, now + 1e6); assert.equal(m.bp.tier, 'emergency'); assert.equal(held(S), true); assert.equal(btn(m), false);
  clearByDoctor(S, now + 2e6, day); m = at(S, now + 2e6); assert.equal(held(S), false); assert.equal(btn(m), true, 'new symptoms can be reported after the clearance');
  H.setBpSymptoms(S, true, { now: now + 3e6, tz }); m = at(S, now + 3e6); assert.equal(held(S), true, 'a second "Yes" ends the second clearance too'); assert.equal(btn(m), false);
  // An old and an undated reading: "now" is about today, so it is an emergency today, and no longer once that day is old.
  for (const d of [back(60), null]) {
    S = reads([195, 125, d, now - 60 * 864e5]); m = at(S, now); assert.equal(m.bp.tier, 'severe'); assert.equal(btn(m), true);
    H.setBpSymptoms(S, true, { now, tz }); m = at(S, now); assert.equal(m.bp.tier, 'emergency'); assert.equal(m.next.label, 'Call an ambulance now'); assert.equal(held(S), true);
    m = at(S, now + 9 * 864e5); assert.equal(m.bp.tier, 'severe'); assert.equal(held(S), true, 'the hold does not lapse with time');
  }
  for (const calm of [[118, 76], [150, 95]]) assert.equal(btn(at(reads([...calm, day, now]), now)), false);
  S = reads([195, 125, day, now]); S.profile.pregnant = true; assert.equal(btn(at(S, now)), false, 'no adult alert, no adult button');
  S = reads([195, 125, day, now]); at(S, now); H.setBpSymptoms(S, true, { now: now + 1e6, tz }); at(S, now + 1e6); assert.ok(!/symptom/i.test(JSON.stringify(S.profile)), 'nothing about symptoms leaves the private store');
});
t('T01: in an emergency the ambulance button calls; it never opens a form, and no crisis line stands in for an ambulance', () => {
  const S = reads([195, 125, day, now]); H.setBpSymptoms(S, true, { now, tz }); const m = lgModel(S, { now, tz });
  const tels = (h) => [...h.matchAll(/href="tel:(\d+)"/g)].map(x => x[1]), want = { undefined: ['998', '1122', '15'], UAE: ['998'], Lahore: ['1122', '15'], UK: ['999'], USA: ['911'], France: [] };
  for (const [c, nums] of Object.entries(want)) { S.profile.country = c === 'undefined' ? undefined : c; assert.deepEqual(tels(bpAlertHTML(m, S)), nums, c); }
  assert.match(bpAlertHTML(m, S), /Call your local emergency number now/, 'no number for that country: said, never guessed'); delete S.profile.country;
  assert.deepEqual(tels(bpAlertHTML(m)), want.undefined, 'no profile at all: both, as on the help screen');
  const l = leadAction({ S, m, now }); assert.equal(l.kind, 'urgent'); assert.equal(l.call, true); assert.equal(l.defer, false);
  const h = overviewHTML(m, '', { S }); assert.ok(!/data-lg4act="bp"|id="lgFourNext"/.test(h)); assert.deepEqual(tels(h), want.undefined);
  const T = reads([195, 125, day, now]), n = lgModel(T, { now, tz }); assert.deepEqual(tels(bpAlertHTML(n, T)), [], 'no symptoms: a doctor today, not an ambulance'); assert.equal(leadAction({ S: T, m: n, now }).call, false);
});
t('pregnancy, a birth or an under-18 age never lifts an open hold; a clearance or deleting the reading does', () => {
  const into = { pregnant: S => { S.profile.pregnant = true; }, stage: S => setLifeStage(S.profile, 'cycle', { pregnant: true }, now), postpartum: S => { S.profile.healthFlags = [...(S.profile.healthFlags || []), 'postpartum']; }, minor: S => { S.profile.age = 16; } };
  for (const [name, f] of Object.entries(into)) {
    const mk = () => { const S = reads([195, 125, day, now]); assert.equal(run(S).exercise, false); f(S); return S; };
    let S = mk(), c = run(S); assert.equal(c.hold, true, name); assert.equal(c.exercise, false, name); assert.equal(c.m.bp.tier, 'clinician'); assert.equal(c.next, 'urgent'); assert.equal(c.m.next.source, 'bp');
    assert.match(bpAlertHTML(c.m), /exercise stays paused until you record that a doctor has cleared you/); assert.ok(!/180|120 or more/.test(c.m.bp.text), 'no adult number is quoted');
    H.saveMetab(S, { bp: { sys: 150, dia: 95, setting: 'home', date: day } }, { now: now + 6e4, tz }); assert.equal(run(S).hold, true, `${name}: the app has no line to call a lower reading safe`);
    clearByDoctor(S, now + 12e4, day); for (let i = 0; i < 3; i++) assert.equal(run(S).hold, false, `${name}: cleared stays cleared`);
    S = mk(); H.deleteMetab(S, H.bpHistory(S, { now, tz })[0].id, { now, tz }); assert.equal(run(S).hold, false, `${name}: a deleted reading holds nothing`); assert.equal(S.lg.bpGate, undefined);
  }
});
t('a cleared hold survives a pregnancy and its end without coming back by itself', () => {
  const S = reads([195, 125, day, now]); run(S); clearByDoctor(S, now, day); run(S); S.profile.pregnant = true; assert.equal(run(S).hold, false); S.profile.pregnant = false; assert.equal(run(S).hold, false);
});
t('the earlier-counts list reads old days on a copy: it never touches the live hold', () => {
  const S = reads([118, 76, back(9), now - 9 * 864e5], [195, 125, day, now]); run(S); const before = JSON.stringify([S.profile, S.lg.bpGate]);
  H.metEarlier(S, (X, o) => lgModel(X, o).met, { now, tz }); assert.equal(JSON.stringify([S.profile, S.lg.bpGate]), before); assert.equal(run(S).exercise, false);
});
t('syncBpUrgent alone (startup) re-derives the hold, is idempotent, and writes nothing when there is nothing to say', () => {
  const S = input(195, 125); assert.deepEqual(syncBpUrgent(S, { now, tz }), { open: true }); assert.deepEqual(syncBpUrgent(S, { now, tz }), { open: true }); assert.equal(activityGate(S, { now }).exercise, false);
  const calm = input(118, 76), before = JSON.stringify(calm); assert.deepEqual(syncBpUrgent(calm, { now, tz }), { open: false }); assert.equal(JSON.stringify(calm), before);
  const none = { profile: {} }; assert.deepEqual(syncBpUrgent(none, { now, tz }), { open: false }); assert.deepEqual(none, { profile: {} }); assert.deepEqual(syncBpUrgent(null), { open: false });
});
t('an old severe reading with no newer one holds, dated; missing numbers are never read as normal', () => {
  const c = run(input(195, 125, { date: back(60) })); assert.equal(c.m.bp.recent, false); assert.equal(c.exercise, false); assert.match(c.m.bp.text, /Measure again today/);
  const empty = run(input(null, null)); assert.equal(empty.m.bp.tier, 'none'); assert.equal(empty.m.met.detail.criteria.bp.status, 'unknown');
});
t('bpSafetyOf reads who the member is from the profile and the life stage', () => {
  assert.equal(bpSafetyOf(input(195, 125), { now, tz }).tier, 'severe'); assert.equal(bpSafetyOf(input(195, 125, {}, { ageBand: 'under18', age: undefined }), { now, tz }).tier, 'clinician');
});
console.log(`tw-bp: all ${n} pass`);
