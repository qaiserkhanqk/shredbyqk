// 26 Dec 2026 (Mind and Digital Twin brief, item 4): when a mood rating was given or changed, what stays unknown, and
// which day a focus rating belongs to. Synthetic data only. Run: TZ=Asia/Dubai node tests/mind-times.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { logMood } from '../js/mood.js';
import { moodByDay, localDay, addDay } from '../js/daily-inputs.js';
import { contributions } from '../js/twin-adapters.js';
import { collect } from '../js/twin-coord.js';
import * as D from '../js/studio-health-data.js';
import { fields } from '../js/twin/core.js';
import { observationsFrom } from '../js/twin/records.js';
let n = 0, bad = 0; const t = (name, f) => { try { f(); n++; console.log('ok  ', name); } catch (e) { bad++; console.log('FAIL', name, '—', String(e.message).slice(0, 300)); } };
const H = 3600e3, at14 = new Date(2026, 11, 25, 14).getTime(), at15 = at14 + H, at16 = at14 + 2 * H, today = localDay(at14);
const perm = { version: 1, on: true, cats: { mind: true } };
const read = (log, now) => { const m = moodByDay(log, { now }).moods.find(x => x.day === localDay(now)); return m ? { score: m.mood, at: m.at, changedAt: m.changedAt } : null; };
const mind = (log, now) => contributions({ now, member: 'u1', mood: read(log, now) }).find(c => c.dept === 'mind');
const twin = (log, now, permission = perm) => collect(contributions({ now, member: 'u1', mood: read(log, now) }), { subject: 'u1', now, permission });

const first = logMood([], { mood: 1, note: 'private words' }, at14), changed = logMood(first, { mood: 5 }, at15);
t('1/5 at 14:00 changed to 5/5 at 15:00: new value, new time, new revision, and 14:00 is kept', () => {
  const a = mind(first, at16), b = mind(changed, at16);
  assert.equal(b.value, 5); assert.equal(b.at, at15); assert.notEqual(a.rev, b.rev); assert.equal(b.sampleAt, at14); assert.equal(changed[0].at, at14);
  assert.notEqual(twin(first, at16).vector.mind, twin(changed, at16).vector.mind);
});
t('changing only the note or the energy does not move the revision', () => {
  const e = logMood(first, { note: 'other words', energy: 2 }, at15); assert.equal(mind(e, at16).rev, mind(first, at16).rev); assert.equal(mind(e, at16).at, at14);
  const later = logMood(changed, { note: 'again' }, at16); assert.equal(mind(later, at16).rev, mind(changed, at16).rev);
});
t('tapping the same face again is not a change', () => assert.equal(mind(logMood(first, { mood: 1 }, at15), at16).rev, mind(first, at16).rev));
t('no time saved: unknown on every read, never "now", and the revision stands still', () => {
  const log = [{ day: today, mood: 3 }], a = mind(log, at14), b = mind(log, at16);
  assert.equal(a.atKnown, false); assert.equal(a.rev, b.rev); assert.equal(twin(log, at14).vector.mind, twin(log, at16).vector.mind); assert.doesNotMatch(a.rev, /^\d+$/);
});
t('a change time in the future is not believed; an entry in the future is left out', () => {
  assert.equal(mind([{ day: today, at: at14, moodAt: at16 + 48 * H, mood: 3 }], at16).at, at14);
  assert.equal(read([{ day: today, at: at16 + 48 * H, mood: 3 }], at16), null);
});
t('deleted, or from yesterday: missing, not an old rating', () => {
  assert.equal(mind([], at16).kind, 'missing'); assert.equal(mind(first, at14 + 24 * H).kind, 'missing');
});
t('permission taken back: nothing of the rating is left in the answer', () => {
  const r = twin(changed, at16, { version: 2, on: false, cats: {} }); assert.equal(r.byDept.mind.withheld, true); assert.equal(r.byDept.mind.facts.length, 0); assert.equal(r.vector.mind, undefined);
});
t('ids and revisions hold no note and no "score" text', () => { const c = mind(changed, at16); assert.equal(c.id, 'mood'); assert.equal(c.rev, String(at15)); assert.doesNotMatch(JSON.stringify(c), /private|words/); });
t('app.js hands over the time as saved, never the present', () => {
  const s = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), line = s.split('\n').find(l => l.includes('permission.cats.mind) { try'));
  assert.doesNotMatch(line, /\?\? now/); assert.match(line, /changedAt/);
});

const before = new Date(2026, 11, 25, 23, 59, 57).getTime(), after = before + 6000;
t('focus tapped at 00:00:03 belongs to the new day and yesterday stays', () => {
  const f = D.setFocus(D.setFocus([], 4, before), 7, after);
  assert.deepEqual(f.map(x => [x.day, x.v]), [[localDay(before), 4], [localDay(after), 7]]);
});
t('a chosen past day shows the night that ended that day, or says none was saved', () => {
  const now = at14, S = { readiness: [], health: { data: { nights: {} } } };
  const week = D.brainWeek(S, { now }).map(d => ({ ...d })); week[3].sleepH = 6; week[3].sleepSrc = 'recorded'; week[6].sleepH = 8; week[6].sleepSrc = 'recorded';
  const a = D.sleepTile(week, { now, day: week[3].day }); assert.equal(a.h, 6); assert.equal(a.day, week[3].day); assert.equal(a.title, 'Sleep that night');
  assert.equal(D.sleepTile(week, { now, day: week[2].day }), null); assert.equal(D.sleepTile(week, { now }).h, 8);
});
t('a rating of 0 is a rating; no rating is a gap', () => { const f = D.setFocus([], 0, at14); assert.equal(D.focusOn(f, today), 0); assert.equal(D.focusOn(f, addDay(today, -1)), null); });
t('self-rated focus (0–10) and choice accuracy (%) have different names and are never converted', () => {
  assert.equal(fields.focus, undefined); assert.deepEqual(fields.choiceAccuracy.slice(0, 2), ['Choice accuracy', '%']);
  const rows = observationsFrom({ brainCheck: { focus: [{ day: today, at: at14, v: 7 }] } }, { subject: 'local', day: today, now: at16 });
  assert.doesNotMatch(JSON.stringify(rows), /focus|choiceAccuracy/);
});
console.log(`mind-times: ${n} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
