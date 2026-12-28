// QK 4.7 brief, Batch 1 item 5 (21 Dec 2026): the Brain page's sleep tile and the rehab page's region.
// Reproduced on claude/studio 2b12b641 before the fix:
//   - a night that woke three days ago was titled "Last night"; a corrected night read "Recorded by your device";
//   - a shoulder plan showed knee controls and kept single-leg squat recordings (see tests/rehab-region-b15.cjs);
//   - a clinician-mode clearance carried no mark that the name is unverified.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/rehab-sleep-b15.test.mjs   (and TZ=Asia/Karachi)
import * as D from '../js/studio-health-data.js';
import { regionOf, COND } from '../js/rehab.js';
import * as RF from '../js/rehab-flow.js';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : `  — ${JSON.stringify(got)}`}`); if (!cond) fails++; };
const DAY = 864e5, H = 3600e3;
const NOW = new Date(2026, 11, 21, 15, 0).getTime(); // 21 Dec 2026, 15:00 local
const at = (dAgo, hour) => { const d = new Date(NOW - dAgo * DAY); d.setHours(hour, 0, 0, 0); return d.getTime(); };
const key = t => D.brainWeek({}, { now: t })[6].day;
const night = (dAgo, wakeHour, hours, extra = {}) => { const end = at(dAgo, wakeHour); return [key(end - DAY), { end, asleepMin: hours * 60, sourceName: 'Apple Watch', ...extra }]; };
const tile = S => D.sleepTile(D.brainWeek(S, { now: NOW }), { now: NOW });

/* ---------- Sleep tile ---------- */
{
  const S = { health: { data: { nights: Object.fromEntries([night(3, 7, 6.5)]) } } };
  const t = tile(S);
  ok('a night that woke three days ago is not "Last night"', t && t.title !== 'Last night' && t.ago === 3 && t.day === key(at(3, 7)), t);
  ok('…its wake date is the one shown, with the device as the source', t?.src === 'recorded' && /Recorded by your device \(Apple Watch\)/.test(t.by), t);
}
{
  const S = { health: { data: { nights: Object.fromEntries([night(0, 7, 7)]) } } };
  const t = tile(S);
  ok('a night that woke today is "Last night"', t?.title === 'Last night' && t.ago === 0 && t.latest, t);
}
{ // corrected: the device said 4 h, the person changed it to 7 h 30 min on the morning card
  const S = { health: { data: { nights: Object.fromEntries([night(0, 7, 4)]) } }, readiness: [{ at: at(0, 8), sleepH: 7.5, sleepFix: { from: 4, at: at(0, 8) } }] };
  const t = tile(S);
  ok('a corrected night says "Corrected by you", not device-recorded', t?.src === 'corrected' && t.by === 'Corrected by you' && t.h === 7.5, t);
  ok('…and keeps the device figure beside it', /The device recorded 4 h 00 min/.test(t?.also || ''), t);
}
{ // reported only
  const S = { readiness: [{ at: at(1, 9), sleepH: 6 }] };
  const t = tile(S);
  ok('a typed night says "You reported" and is dated yesterday', t?.src === 'reported' && t.by === 'You reported' && t.ago === 1, t);
}
{ // delayed sync: typed 6 h at 08:00 (no correction mark), the watch night (7 h) synced at noon
  const S = { readiness: [{ at: at(0, 8), sleepH: 6 }], health: { data: { nights: Object.fromEntries([night(0, 7, 7)]) } } };
  const t = tile(S);
  ok('delayed sync: the device night wins a plain typed figure (resolver rule 1)', t?.src === 'recorded' && t.h === 7, t);
  ok('…and the typed figure is named, not merged or added', /You typed 6 h 00 min; the device's figure is used/.test(t?.also || '') && t.h !== 13, t);
}
{ // shift work: slept 08:00–14:30 after a night shift; wake day is today
  const S = { health: { data: { nights: Object.fromEntries([night(0, 14, 6.5)]) } } };
  const t = tile(S);
  ok('shift work: a day sleep that woke today at 14:00 is today\'s', t?.day === key(at(0, 14)) && t.ago === 0, t);
}
{ // missing nights: 5 days ago only → shown with its date; an 8-day-old night is outside the week → none
  const t5 = tile({ readiness: [{ at: at(5, 8), sleepH: 7 }] }), t8 = tile({ readiness: [{ at: at(8, 8), sleepH: 7 }] });
  ok('missing nights: a 5-day-old night keeps its date and age', t5?.ago === 5 && t5.title === 'Latest night saved', t5);
  ok('missing nights: nothing in the week shows nothing (never 0)', t8 === null, t8);
}
{ // a future-dated device night is dropped, not shown as last night
  const end = NOW + 6 * H; const S = { health: { data: { nights: { [key(NOW)]: { end, asleepMin: 420 } } } } };
  ok('a night that ends in the future is not shown', tile(S) === null, tile(S));
}

/* ---------- Rehab region ---------- */
const knee = regionOf(COND.pfp), sh = regionOf(COND.cuff), ham = regionOf(COND.hamstring), ank = regionOf(COND[Object.keys(COND).find(k => COND[k].area === 'Ankle & foot')]);
ok('knee plan: knee readings and leg tests', knee.knee && knee.leg, knee);
ok('shoulder plan: no knee readings, no leg tests', !sh.knee && !sh.leg, sh);
ok('hamstring plan keeps its knee bend reading', ham.knee && ham.leg, ham);
ok('ankle plan: leg tests, no knee bend tile', ank.leg && !ank.knee, ank);

/* ---------- Restrictions persist across knee → shoulder → knee; clearance ---------- */
{
  const S = { rehab: { active: { cond: 'pfp', startedAt: NOW - 10 * DAY, notes: [] }, history: [] } };
  RF.recordWarning(S.rehab, 'urgent', ['Sudden swelling'], { now: NOW - 2 * DAY, where: 'start' });
  S.rehab.active.flagAck = { at: NOW - 2 * DAY, level: 'urgent', hits: ['Sudden swelling'] };
  // Switch to a shoulder programme (the knee one ends), then back to a knee programme on a later day.
  const prev = S.rehab.active; S.rehab.history.push({ ...prev, endedAt: NOW - DAY });
  S.rehab.active = { cond: 'cuff', startedAt: NOW - DAY, notes: [], flagAck: RF.carryFlag(prev, null, { now: NOW - DAY }) };
  ok('switch to shoulder: the open warning still holds activity back', !!RF.openWarning(S), RF.openWarning(S));
  const sh2 = S.rehab.active; S.rehab.history.push({ ...sh2, endedAt: NOW });
  S.rehab.active = { cond: 'pfp', startedAt: NOW, notes: [], flagAck: RF.carryFlag(sh2, null, { now: NOW }) };
  ok('switch back to knee on a later day: still held', !!RF.openWarning(S), RF.openWarning(S));
  // 21 Dec 2026: origin/claude/studio a5c0ce5d switched SELF_CLEAR on for review (unsigned). Then clean start answers
  // on a later day resolve the PROGRAMME's acknowledgement (carryFlag, 'safety-recheck'), but the PERSON's warning
  // (S.rehab.warning) stays open until resolveWarning: activity is still held. Both modes are asserted.
  // 23 Dec 2026 (Codex regression brief, Phase 2), deliberate change: the question is now "can a client's re-answer
  // clear?" (RF.selfClearOn), which is false while the protocol is unsigned. So the stricter branch runs.
  if (RF.selfClearOn()) {
    ok('self-clear on: the new programme carries a self-recheck resolution, never a clinician one', S.rehab.history[1].flagAck?.resolved?.how === 'safety-recheck' && !S.rehab.active.flagAck, S.rehab.history[1].flagAck);
    ok('self-clear on: the person-level warning still holds activity back', !!RF.openWarning(S) && RF.openWarning(S) === S.rehab.warning, RF.openWarning(S));
  } else ok('clean answers on a later day do not clear it (self-clearance not approved)', RF.resolveFlag(S.rehab.active, 'safety-recheck', { now: NOW, level: null }).ok === false && !!RF.openWarning(S));
  ok('a coach\'s "received" mark is not a clearance route', RF.resolveWarning(S.rehab, 'ack', { now: NOW }).ok === false && RF.resolveWarning(S.rehab, 'coach', { by: 'Coach' }).ok === false && !!RF.openWarning(S));
  ok('clinician mode with no name clears nothing', RF.resolveWarning(S.rehab, 'clinician', { now: NOW, by: '  ' }).ok === false && !!RF.openWarning(S));
  const forged = { ...S.rehab.warning, resolved: { at: NOW, how: 'pin' } };
  ok('a forged resolution with an unknown route stays open', RF.flagOpen(forged), forged);
  // 23 Dec 2026 (Codex P2): the programme now still carries the open warning, so the clinician marks both records, as
  // the app's own button does (js/app.js #clFlag: resolveFlag + resolveWarning).
  RF.resolveFlag(S.rehab.active, 'clinician', { now: NOW, by: 'A. Physio (Physiotherapist)' });
  const r2 = RF.resolveWarning(S.rehab, 'clinician', { now: NOW, by: 'A. Physio (Physiotherapist)' });
  ok('clinician mode clears it and the record says the name is unverified', r2.ok && S.rehab.warning.resolved.verified === false && !RF.openWarning(S), S.rehab.warning);
  ok('the warning history is kept after clearance', S.rehab.history.length === 2 && S.rehab.history[0].flagAck?.level === 'urgent', S.rehab.history.map(h => h.flagAck));
}

console.log(`\n${fails ? `${fails} FAILED` : 'ALL PASS'} (${n} checks)`);
process.exit(fails ? 1 : 0);
