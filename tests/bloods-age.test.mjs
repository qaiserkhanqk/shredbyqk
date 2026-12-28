// Under-18s on the blood screens (five-star roadmap, Longevity gap 5, 25 Dec 2026). js/bloods-age.js and its callers.
// A member known to be under 18 is not shown an adult reading of a blood result and gets no plan idea from one; the
// urgent line, the urgent record the activity gate reads and any training hold all stay exactly as they are for adults.
// The gate sits behind no switch. Run: TZ=Asia/Dubai node tests/bloods-age.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as B from '../js/bloods.js';
import * as BP from '../js/bloodsplan.js';
import { bloodsMinor, minorPageHTML, minorRows, MINOR_TEXT, MINOR_TITLE, MINOR_KEPT, MINOR_URGENT, MINOR_HOLD, MINOR_SHORT } from '../js/bloods-age.js';
import { alertsHTML, alertModel } from '../js/bloodalerts-ui.js';
import { activityGate } from '../js/activity-gate.js';
import { urgentOpen } from '../js/exercise-safety.js';
import { tiles } from '../js/biology.js';
import { LAUNCH_FLAGS } from '../js/launch-flags.js';

let n = 0, fail = 0;
const t = (name, f) => { try { f(); n++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n')[0]}`); } };
const now = Date.parse('2026-12-25T08:00:00Z'), D = 864e5, YEAR = 365.2425 * D;
const lab = (id, value, unit, lo, hi, ago = 0) => { const r = B.readResult({ id, value, unit, labLow: lo, labHigh: hi, at: now - ago * D }); assert.ok(r.ok, r.error); return { ...r.entry, confirmed: true }; };
const make = (profile, bloods = []) => ({ profile: { sex: 'female', heightCm: 160, weightKg: 55, healthConfirmedNone: true, ...profile }, longevity: { bloods }, food: { log: [] } });
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const code = f => src(f).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');

/* ---------- who counts as under 18 ---------- */
t('a stored age under 18 is under 18; 18 is not', () => {
  assert.equal(bloodsMinor({ age: 17, ageSetAt: now }, now), true);
  assert.equal(bloodsMinor({ age: 15, ageSetAt: now }, now), true);
  assert.equal(bloodsMinor({ age: 18, ageSetAt: now }, now), false);
  assert.equal(bloodsMinor({ age: 42 }, now), false);
});
t('the age is counted forward from when it was entered: a 17-year-old stops being gated after their birthday year', () => {
  assert.equal(bloodsMinor({ age: 17, ageSetAt: now - 0.5 * YEAR }, now), true);
  assert.equal(bloodsMinor({ age: 17, ageSetAt: now - 1.01 * YEAR }, now), false);
});
t('no number stored: the sign-up band decides', () => {
  assert.equal(bloodsMinor({ ageBand: 'under18' }, now), true);
  assert.equal(bloodsMinor({ ageBand: '18+' }, now), false);
});
t('a corrected age wins over an old band', () => {
  assert.equal(bloodsMinor({ ageBand: 'under18', age: 19, ageSetAt: now }, now), false);
  assert.equal(bloodsMinor({ ageBand: '18+', age: 16, ageSetAt: now }, now), true);
});
t('age unknown is not treated as under 18 (the screen a member already had is kept), and bad input never throws', () => {
  for (const p of [undefined, null, {}, { age: '' }, { age: 'abc' }, { age: 0 }, { age: -3 }]) assert.equal(bloodsMinor(p, now), false);
});

/* ---------- the page an under-18 sees ---------- */
const BANNED = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
t('the wording uses none of the words the app must not use, and promises nothing', () => {
  for (const s of [MINOR_TITLE, MINOR_TEXT, MINOR_KEPT, MINOR_URGENT, MINOR_HOLD]) assert.ok(!BANNED.test(s), s);
  assert.match(MINOR_TEXT, /18 and over/); assert.match(MINOR_TEXT, /doctor/); assert.match(MINOR_TEXT, /parent or guardian/);
});
t('no helpline is listed in the gate text', () => { assert.ok(!/\b(998|999|1122|15|112|helpline)\b/.test(MINOR_TITLE + MINOR_TEXT + MINOR_KEPT + MINOR_HOLD)); });
t('the page with nothing saved: the notice, no list, no way to add', () => {
  const h = minorPageHTML({});
  assert.match(h, /id="bdMinor"/); assert.ok(!/id="bdMinorSaved"/.test(h));
  assert.ok(!/data-bdup|data-lgbadd|data-bdcsv|id="bdAdd"|type="file"|<input/.test(h), 'no control that adds or exports a result');
});
t('saved numbers are listed with the date and unit only: no range, no low or high, no direction', () => {
  const h = minorPageHTML({ rows: [{ name: 'Haemoglobin', value: '11.2 g/dL', date: '3 Dec 2026' }, { name: 'Ferritin', value: '9 µg/L', date: '3 Dec 2026' }] });
  assert.match(h, /Haemoglobin/); assert.match(h, /11\.2 g\/dL/); assert.match(h, /3 Dec 2026/); assert.match(h, /Nothing has been deleted/);
  const body = h.replace(MINOR_TEXT, '');
  assert.ok(!/\b(low|high|good|within|above|below|normal|steady|improving|worsening)\b/i.test(body.replace(/<[^>]+>/g, ' ')), 'no reading of a value');
  assert.ok(!/[↑↓→]/.test(h));
});
t('text in a saved row is escaped', () => { assert.ok(!minorPageHTML({ rows: [{ name: '<img src=x onerror=1>', value: '1', date: '' }] }).includes('<img')); });
t('rows with no name or value are dropped', () => { assert.equal(minorRows([null, {}, { name: 'A' }, { name: 'A', value: 1, date: 'd' }]).length, 1); });
t('an urgent banner is kept, and the notice says it still applies', () => {
  const h = minorPageHTML({ alerts: '<div class="alert urgent" role="alert">X</div>' });
  assert.match(h, /class="alert urgent"/); assert.match(h, /id="bdMinorUrgent"/);
  assert.ok(!/id="bdMinorUrgent"/.test(minorPageHTML({})));
});
t('an open training hold is said, with the button to lift it only when there is a result to lift it for', () => {
  assert.match(minorPageHTML({ hold: true, canResolve: true }), /data-bp="resolve"/);
  const h = minorPageHTML({ hold: true, canResolve: false }); assert.match(h, /id="bdMinorHold"/); assert.ok(!/data-bp="resolve"/.test(h));
  assert.ok(!/id="bdMinorHold"/.test(minorPageHTML({})));
});

/* ---------- safety stays on for an under-18 ---------- */
const teen = { age: 16, ageSetAt: now }, adult = { age: 31, ageSetAt: now };
t('an urgent potassium result still alerts and still closes exercise for a 16-year-old', () => {
  const S = make(teen, [lab('k', 6.8, 'mmol/L', 3.5, 5.1)]);
  BP.update(S, now);
  assert.equal(urgentOpen(S).includes('bloods'), true);
  const g = activityGate(S, { now }); assert.equal(g.exercise, false);
  assert.equal(alertModel(S, { now }).urgent.length, 1); assert.ok(alertsHTML(S, { now, where: 'bloods' }).includes('role="alert"'));
  assert.equal(BP.holdActive(S.bloodPlan, now), true);
});
t('the same result gives an adult the same alert and the same hold (the gate removes nothing from safety)', () => {
  const a = make(adult, [lab('k', 6.8, 'mmol/L', 3.5, 5.1)]), k = make(teen, [lab('k', 6.8, 'mmol/L', 3.5, 5.1)]);
  BP.update(a, now); BP.update(k, now);
  assert.equal(alertsHTML(a, { now, where: 'bloods' }), alertsHTML(k, { now, where: 'bloods' }));
  assert.equal(urgentOpen(a).includes('bloods'), urgentOpen(k).includes('bloods'));
  assert.equal(activityGate(a, { now }).exercise, activityGate(k, { now }).exercise);
});

/* ---------- no adult plan idea for an under-18 ---------- */
const lowFerritin = () => [lab('ferritin', 8, 'µg/L', 15, 150), lab('vitd', 20, 'nmol/L', 50, 125), lab('ldl', 4.6, 'mmol/L', 0, 3)];
t('an adult with out-of-range results gets a plan preview; a 16-year-old with the same results gets none', () => {
  const a = make(adult, lowFerritin()), k = make(teen, lowFerritin());
  BP.update(a, now); BP.update(k, now);
  assert.ok(BP.preview(a), 'the adult control must have something to preview, or this test proves nothing');
  assert.equal(BP.preview(k), null);
});
t('blood results never re-order an under-18\'s meals, even with a change already accepted before the gate existed', () => {
  const a = make(adult, lowFerritin()), k = make(teen, lowFerritin());
  for (const S of [a, k]) { BP.update(S, now); for (const c of Object.values(S.bloodPlan.changes)) delete c.pending; }
  const all = () => true, ba = BP.foodBias(a, { approved: all }), bk = BP.foodBias(k, { approved: all });
  assert.ok(ba.prefer.size + ba.dishes.length + ba.tips.length > 0, 'adult control');
  assert.equal(bk.prefer.size + bk.less.size + bk.dishes.length + bk.avoid.length + bk.tips.length, 0);
});
t('nothing read from an adult rule goes to a coach for an under-18, even with sharing left on; the training hold still does', () => {
  const a = make({ ...adult, shareBloods: true }, [...lowFerritin(), lab('hb', 8.5, 'g/dL', 12, 15.5)]), k = make({ ...teen, shareBloods: true }, [...lowFerritin(), lab('hb', 8.5, 'g/dL', 12, 15.5)]);
  BP.update(a, now); BP.update(k, now);
  const sa = BP.forSync(a), sk = BP.forSync(k);
  assert.ok(sa.results.length > 0 && sa.changes.length > 0 && sa.hold, 'adult control: the coach copy holds results, changes and the hold');
  assert.deepEqual(sk.results, []); assert.deepEqual(sk.changes, []); assert.equal(sk.status, 'private'); assert.equal(sk.hold, sa.hold);
  assert.ok(!/ferritin|vitamin|ldl|haemoglobin|\d+\.\d/i.test(JSON.stringify({ ...sk, hold: 0 })), 'no marker name or value');
  assert.equal(BP.forSync(make(teen, lowFerritin())).hold, null, 'sharing off: nothing at all');
});
t('no "upload your results" or "repeat this test" reminder for an under-18', () => {
  const start = now - 30 * D;
  const a = make(adult), k = make(teen);
  for (const S of [a, k]) { S.longevity.signup = { at: start }; }
  assert.ok(BP.nudgeDue(a, now), 'adult control: a reminder is due');
  assert.equal(BP.nudgeDue(k, now), null); assert.deepEqual(BP.nudgePlan(k, now), []);
});
t('the Longevity row counts an under-18\'s tests and reads none of them', () => {
  const k = tiles(make(teen, lowFerritin())).find(x => x.id === 'bloods'), a = tiles(make(adult, lowFerritin())).find(x => x.id === 'bloods');
  assert.equal(k.value, '3'); assert.equal(k.look, 0); assert.equal(k.sub, 'For your doctor to read');
  assert.ok(a.look > 0, 'adult control');
});

/* ---------- wiring (read from the source, because these screens need a browser) ---------- */
t('the Bloods page checks the age before it reads a single result', () => {
  const s = code('bloods-ui.js'), body = s.slice(s.indexOf('export function renderBloods()'));
  assert.ok(body.indexOf('bloodsMinor(X.S.profile)') > 0 && body.indexOf('bloodsMinor(X.S.profile)') < body.indexOf('B.latestAll('));
});
t('a tap on the Bloods page does nothing for an under-18 (first line of the handler)', () => {
  const s = code('bloods-ui.js'), h = s.slice(s.indexOf('function onClick(e) {'));
  assert.ok(h.indexOf('bloodsMinor(X.S.profile)') > 0 && h.indexOf('bloodsMinor(X.S.profile)') < h.indexOf("closest('[data-bdcard]')"));
});
t('Home, the workout note, the plan card, supplements and the reminder all ask the same question', () => {
  const s = code('bloodsplan-ui.js');
  for (const fn of ['export function forToday(items)', 'function homeHTML()', 'function trainHTML()', 'export function bloodsHTML()', 'export function suppsHTML()', 'export async function syncReminder()']) {
    const body = s.slice(s.indexOf(fn), s.indexOf(fn) + 900); assert.ok(/minor\(\)/.test(body), fn);
  }
});
t('Home keeps the "see your doctor, no increase in training" message for an under-18 while a hold is open', () => {
  const s = code('bloodsplan-ui.js'), h = s.slice(s.indexOf('function homeHTML()'), s.indexOf('function trainHTML()'));
  assert.match(h, /if \(minor\(\)\) return BP\.holdActive\(H\.S\(\)\.bloodPlan\) \?/); assert.match(h, /Please see your doctor about your blood result/); assert.match(h, /MINOR_HOLD/);
});
t('the urgent hold is NOT gated: adjust() and holding() are the same for everyone', () => {
  const s = code('bloodsplan-ui.js');
  for (const fn of ['export const adjust', 'export const holding']) { const line = s.slice(s.indexOf(fn)).split('\n')[0]; assert.ok(!/minor/.test(line), line); }
  const u = code('bloodsplan.js'), sync = u.slice(u.indexOf('export function syncBloodsUrgent'), u.indexOf('export const RENAL_REVIEW_EGFR'));
  assert.ok(!/bloodsMinor/.test(sync));
  assert.ok(!/bloodsMinor/.test(code('bloodalerts-ui.js')), 'the safety banner never asks the age');
});
t('the Studio blood page asks the same question first: no body map, no range reading, no share view for an under-18', () => {
  const s = code('studio-health.js'), body = s.slice(s.indexOf('function bloodsPage(box, ctx) {'));
  assert.ok(body.indexOf('bloodsMinor(ctx.S.profile)') > 0 && body.indexOf('bloodsMinor(ctx.S.profile)') < body.indexOf('D.bloodBody('));
  const gate = body.slice(body.indexOf('bloodsMinor(ctx.S.profile)'), body.indexOf('D.bloodBody('));
  assert.match(gate, /alertsHTML\(ctx\.S, \{ now: ctx\.now, where: 'studio', values: true \}\)/, 'the safety banner stays, with its values');
  assert.ok(!/data-stfocus|data-st="share"|st-body/.test(gate)); assert.ok(!BANNED.test(MINOR_SHORT)); assert.match(MINOR_SHORT, /18 and over/);
  // 26 Dec 2026, deliberate (QK: extremely simple): Studio adds nothing to Longevity now, and the page's own list never invites anyone to add results.
  assert.match(s, /function longevityPage\(box\) \{ box\.innerHTML = ''; \}/); assert.ok(!/Add blood results/.test(code('longevity-ui.js')), 'Longevity never invites an under-18 to add results');
  // 27 Dec 2026, layout changed on purpose: the repeated "Add blood results" button is gone (the form is on the same page, with its own age check). So nothing
  // that adds results may stand before the gate or inside it; a button that comes back after it is still fine.
  const toGate = body.slice(0, body.indexOf('return wire(box, ctx)')); assert.ok(toGate.includes('bloodsMinor(ctx.S.profile)') && !/Add blood results|#lgBloods|<button/.test(toGate), 'no way to add results before or inside the under-18 gate');
});
t('sign-up skips the optional blood step for an under-18, and the day plan gets only an urgent result', () => {
  const s = code('app.js');
  assert.match(s, /const afterHealth = \(\) => \(shortPlan\(\) \|\| bloodsMinor\(S\.profile\) \? toPlan\(\) : obStep\('obBloods'\)\)/);
  assert.match(s, /!bloodsMinor\(S\.profile\) \|\| x\.band==="urgent"/);
});
t('the gate has no switch: it does not read the launch switches, and no switch names it', () => {
  assert.ok(!/launch-flags|launchFlag/.test(src('bloods-age.js')));
  // 26 Dec 2026: one rehab switch (js/ir-safety.js, an approved list for ages 13 to 17, off) has "Minor" in its name. It is
  // not this gate, and no blood file may read it. Every other such name still fails here.
  assert.ok(!Object.keys(LAUNCH_FLAGS).some(k => k !== 'irMinorApprovedPaths' && /minor|under18|adult/i.test(k)));
  for (const f of ['bloods-age.js', 'bloods-ui.js', 'bloodreport-ui.js', 'bloods-stage.js']) assert.ok(!/irMinorApprovedPaths/.test(src(f)), f);
});

console.log(`bloods-age: ${n} passed, ${fail} failed`); if (fail) process.exit(1);
