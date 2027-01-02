// Resting heart rate by week of pregnancy (js/cycle/pregnancy-heart.js): built, and OFF until a clinician has signed it.
// Made-up readings only. 1 Jan 2027.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../js/cycle/model.js';
import * as PG from '../js/cycle/pregnancy.js';
import { heartWeeks, heartLive, REVIEW_ITEM, TREND, HEART } from '../js/cycle/pregnancy-heart.js';
import { pregnancyHeartHTML } from '../js/cycle/overview-ui.js';
import { addDays } from '../js/cycle/dates.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const T = '2027-01-01', src = f => readFileSync(new URL('../js/cycle/' + f, import.meta.url), 'utf8');
const preg = week => { const s = M.blankState('t'); M.giveConsent(s, '2026-01-01T00:00:00.000Z'); PG.startPregnancy(s, { dueDate: addDays(T, 280 - week * 7), today: T }); return s; };
const body = (fn = () => 70, held = false, days = 112) => ({ held, health: { daily: { resting_hr: Object.fromEntries(Array.from({ length: days }, (_, i) => addDays(T, -i)).map(d => [d, fn(d)]).filter(([, v]) => v != null).map(([d, v]) => [d, { value: v, source: 'watch', n: 1 }])) } } });

// OFF: nobody has signed it, so nothing is drawn for anyone.
eq(heartLive(), false); ok(/const REVIEWED = Object\.freeze\(\{\}\);/.test(src('pregnancy-heart.js')), 'the app never fills it');
ok(REVIEW_ITEM.id && REVIEW_ITEM.version >= 1 && REVIEW_ITEM.tier === 'prescriptive' && /10\.1016\/j\.xagr\.2024\.100388/.test(REVIEW_ITEM.source) && REVIEW_ITEM.status === 'not-reviewed (off)');
for (const w of [6, 20, 38]) eq(heartWeeks(preg(w), body(), T), null, `off at week ${w}`);
ok(/pregnancyHeartHTML\(heartWeeks\(s, body, today\)\)/.test(src('ui.js')), 'the page never switches it on itself');

// What a clinician would see: the same function with live passed by the preview.
const see = (s, b) => heartWeeks(s, b, T, { live: true });
{ const r = see(preg(30), body(d => (d > addDays(T, -60) ? 76 : 72))); eq(r.weeks.at(-1).week, 29, 'week 30 has one day of readings so far'); eq(r.weeks.at(-1).value, 76); eq(r.weeks[0].value, 72); ok(r.weeks.every(w => w.week >= 0 && w.week <= 30)); }
eq(TREND.map(t => [t.from, t.value]), [[0, 67], [14, 72], [28, 75.5]], 'the study\'s own middle value for each trimester');
{ let i = 0; const r = see(preg(20), body(() => (i++ % 4 === 0 ? 70 : null))); eq(r, null, `under ${HEART.MIN_DAYS} readings a week: no weeks, no card`); }
eq(see(preg(5), body(() => 70, false, 10)), null, 'one or two weeks is not a trend');
// It steps aside for anything that needs help, and when the app does not know.
eq(see(preg(20), body(() => 70, true)), null); eq(see(preg(20), { ...body(), held: undefined }), null); eq(see(preg(20), null), null);
{ const s = preg(20); s.days[T] = { ...(s.days[T] || {}), unwell: true }; eq(see(s, body()), null, 'an unwell day'); }
{ const s = M.blankState('t'); M.giveConsent(s, '2026-01-01T00:00:00.000Z'); eq(see(s, body()), null, 'not pregnant'); }
// Words: no alarm, and nothing that could reassure.
{ const h = pregnancyHeartHTML(see(preg(30), body(() => 110))); ok(/cannot tell you if you or your baby are well/.test(h) && /call your maternity unit/i.test(h)); ok(!/normal|healthy|fine|on track|good|too high|high|low|warning|usual/i.test(h.replace(/<svg[\s\S]*<\/svg>/, '')), h); eq(pregnancyHeartHTML(null), ''); }
{ const s = preg(30), b = body(), was = JSON.stringify([s, b]); pregnancyHeartHTML(see(s, b)); eq(JSON.stringify([s, b]), was); }
console.log(`cycle-pregnancy-heart: ${n} passed`);
