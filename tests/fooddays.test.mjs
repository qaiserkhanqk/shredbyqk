// Phase 5 (QK follow-up brief, 19 Dec 2026): nutrition data integrity. ONE definition of a food day's completeness
// (js/fooddays.js) used by the food sync, the coach dashboard card, the coach's weekly summary, the member's weekly
// report and Muhammad's coach brief. Run: TZ=Asia/Dubai node tests/fooddays.test.mjs (and TZ=Asia/Karachi).
// Written first against 74e95c67 to reproduce: the coach card averaged a day marked "I didn't log everything" into
// the daily intake, printed "(0%)" with no value, never re-sent an older day edited offline, and counted a deleted
// (tombstoned) entry as eaten.
import { readFileSync, existsSync } from 'node:fs';
import { foodDayRows, foodWeekSummary, foodCard } from '../js/foodsync.js';
import { weeklySummary } from '../js/weekly-summary.js';
import { weekReport } from '../js/weekly.js';
import { profileBrief } from '../js/chatbot.js';
import { pushAll } from '../js/sync.js';
import { recordWhy } from '../js/evidence.js';
import { estimateExpenditure } from '../js/energy.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : '  — ' + detail}`); if (!ok) fails++; };
const D = 864e5;
const NOW = new Date(2026, 11, 19, 20, 0).getTime(); // Saturday 19 Dec 2026, 20:00 on this device's clock
const key = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const atDay = (daysAgo, h = 13) => { const d = new Date(NOW - daysAgo * D); d.setHours(h, 0, 0, 0); return d.getTime(); };
const A = key(atDay(1)), B = key(atDay(2));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The module under test (absent before the fix: every check that needs it fails instead of crashing the run).
let FD = null; try { FD = await import('../js/fooddays.js'); } catch { /* before the fix */ }
// The coach dashboard's food block: js/coach-food.js after the fix; before it, the same function lifted from
// js/coach-page.js (which cannot be imported in Node), so the "before" output is the real one.
async function foodHTML(f) {
  if (existsSync(new URL('../js/coach-food.js', import.meta.url))) return (await import('../js/coach-food.js')).foodHTML(f);
  const src = readFileSync(new URL('../js/coach-page.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('const nf = v =>'), src.indexOf('/* ---- QK edits a client'));
  return new Function('esc', `${body}; return foodHTML;`)(esc)(f);
}

/* ---------- Acceptance case: Day A complete 2,000 kcal / 120 g; Day B 200 kcal / 10 g marked incomplete ---------- */
const rowA = { client_id: 'u1', at: A, kcal: 2000, protein: 120, carbs: 0, fat: 0, water: 0, steps: null, incomplete: false,
  items: [{ meal: 'Breakfast', name: 'Paratha', kcal: 600 }, { meal: 'Lunch', name: 'Chicken karahi', kcal: 800 }, { meal: 'Dinner', name: 'Daal chawal', kcal: 600 }] };
const rowB = { client_id: 'u1', at: B, kcal: 200, protein: 10, carbs: 0, fat: 0, water: 0, steps: null, incomplete: true, items: [{ meal: 'Breakfast', name: 'Chai and rusk', kcal: 200 }] };
const week = { target: { kcal: 2000, protein: 120 }, focus: [], wins: [] };
// The phone sends every one of the last 8 days, empty ones as kcal 0 (js/foodsync.js foodDayRows): the same here.
const synced = (...rows) => [...rows, ...Array.from({ length: 8 }, (_, i) => key(atDay(i))).filter(k => !rows.some(r => r.at === k))
  .map(k => ({ client_id: 'u1', at: k, kcal: 0, protein: 0, carbs: 0, fat: 0, water: 0, steps: null, items: [], incomplete: false }))];
const card = foodCard(week, synced(rowA, rowB), NOW);
check('acceptance: the coach card averages the complete day only (2,000 kcal, 120 g)', card?.avgKcal === 2000 && card?.avgProtein === 120, `got ${card?.avgKcal} kcal, ${card?.avgProtein} g`);
check('acceptance: 1 complete day, 1 partly logged day', card?.completeDays === 1 && card?.partialDays === 1, JSON.stringify({ c: card?.completeDays, p: card?.partialDays }));
check('acceptance: coverage line in plain words', card?.coverage === '1 complete day · 1 partly logged day · Average from 1 complete day', card?.coverage);
check('acceptance: the partial day stays visible, labelled, with what was logged', card?.days?.some(d => d.at === B && d.status === 'partial' && d.kcal === 200 && d.label === 'Partly logged'), JSON.stringify(card?.days));
const html = await foodHTML(card);
check('acceptance: the dashboard shows the coverage line', html.includes('1 complete day · 1 partly logged day · Average from 1 complete day'));
check('acceptance: the dashboard lists the partly logged day with its 200 kcal', /Partly logged/.test(html) && /200 kcal/.test(html), html.slice(0, 400));
check('acceptance: calories line reads 2,000 against the 2,000 target (100%)', /2,000 \/ 2,000 target \(100%\)/.test(html.replace(/<[^>]+>/g, '')), html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
// The coach's weekly summary and the member's weekly report already use complete days: keep them so (no regression).
const ws = weeklySummary({ id: 'u1', name: 'Sara', food: [rowA, rowB], target: { kcal: 2000, protein: 120 }, lastSeen: NOW }, { now: NOW });
const fp = ws.lines.find(l => l.id === 'food-partial');
check('coach weekly summary: Day B listed as partly logged, never compared', fp && fp.facts.some(([k, v]) => k === 'Partly logged' && v.includes(String(new Date(atDay(2)).getDate()))), JSON.stringify(fp));
// Entries carry a dish ref (the member's report reads food groups from it) and the acceptance case's own numbers.
const ref = { t: 'dish', id: 'roti' };
const mkLog = () => [
  { at: atDay(1, 8), ref, meal: 'Breakfast', name: 'Paratha', kcal: 600, protein: 20 }, { at: atDay(1, 13), ref, meal: 'Lunch', name: 'Karahi', kcal: 800, protein: 60 },
  { at: atDay(1, 20), ref, meal: 'Dinner', name: 'Daal chawal', kcal: 600, protein: 40 }, { at: atDay(2, 8), ref, meal: 'Breakfast', name: 'Chai and rusk', kcal: 200, protein: 10 }];
const prof = { weightKg: 70, heightCm: 170, age: 30, sex: 'male', goal: 'maintain' };
const rep = weekReport({ log: mkLog(), profile: prof, now: NOW, incomplete: { [B]: true } });
check('member weekly report: Day A counted, Day B left out as marked incomplete', rep.counted.includes(A) && rep.excluded.some(x => x.day === B && x.why === 'marked incomplete'));
check('member weekly report: carries the same coverage line', rep.coverage?.line === '1 complete day · 1 partly logged day · Average from 1 complete day', rep.coverage?.line);
// Sync: the phone's rows for the same log, and the summary on the profile.
const S1 = { profile: prof, sessions: [], food: { log: mkLog(), incomplete: { [B]: true }, water: {}, steps: {} } };
const r1 = foodDayRows('u1', S1, NOW), wk1 = foodWeekSummary(S1, NOW);
check('sync rows: Day B carries incomplete: true, Day A false', r1.find(r => r.at === B)?.incomplete === true && r1.find(r => r.at === A)?.incomplete === false);
check('weekly summary on the profile carries the coverage counts', wk1.coverage?.complete === 1 && wk1.coverage?.partial === 1, JSON.stringify(wk1.coverage));
const brief = profileBrief({ name: 'Sara Khan', food_week: wk1 });
check('Muhammad\'s coach brief: average from complete days, partial day named as such', /1 complete day/.test(brief) && /1 partly logged day/.test(brief) && !/averaging 1,?100/.test(brief), brief);

/* ---------- All days incomplete ---------- */
const allInc = foodCard(week, synced(rowB, { ...rowB, at: key(atDay(3)), kcal: 350, protein: 15 }), NOW);
check('all days incomplete: no average (unknown, never the partial numbers)', allInc?.avgKcal == null && allInc?.avgProtein == null, `${allInc?.avgKcal}`);
check('all days incomplete: coverage says there is no average', allInc?.coverage === '2 partly logged days · No average: no complete day yet', allInc?.coverage);
const allIncHtml = (await foodHTML(allInc)).replace(/<[^>]+>/g, ' ');
check('all days incomplete: no percentage printed for a missing value', !/\(\d+%\)/.test(allIncHtml), allIncHtml.replace(/\s+/g, ' ').slice(0, 300));

/* ---------- Only water or steps recorded ---------- */
const S2 = { profile: prof, sessions: [], food: { log: [], water: { [A]: 6 }, steps: { [A]: 9000 } } };
const r2 = foodDayRows('u1', S2, NOW);
check('only water/steps: the day row has no food (kcal 0, no items)', r2.find(r => r.at === A)?.kcal === 0 && r2.find(r => r.at === A)?.items.length === 0);
const c2 = foodCard({ ...week, logged: 0 }, r2, NOW);
check('only water/steps: no average, not a 0 kcal day', c2?.avgKcal == null && c2?.completeDays === 0, JSON.stringify(c2 && { a: c2.avgKcal, c: c2.completeDays }));
check('only water/steps: classified "none", not "complete"', FD?.classifyRow(r2.find(r => r.at === A)).status === 'none');
const c2html = (await foodHTML(c2)).replace(/<[^>]+>/g, ' ');
check('only water/steps: the card never shows 0 kcal or 0%', !/\b0 kcal\b/.test(c2html) && !/\(0%\)/.test(c2html), c2html.replace(/\s+/g, ' ').slice(0, 300));

/* ---------- Missing nutrition targets ---------- */
const noT = foodCard({ target: null, focus: [], wins: [] }, synced(rowA, rowB), NOW);
const noThtml = (await foodHTML(noT)).replace(/<[^>]+>/g, ' ');
check('no targets: averages still from the complete day, no % or target shown', noT?.avgKcal === 2000 && !/%/.test(noThtml) && !/target/.test(noThtml.replace(/Partly logged.*$/, '')), noThtml.replace(/\s+/g, ' ').slice(0, 300));
check('no targets: the whole-day rule uses a stand-in only to judge completeness', FD?.classifyRow(rowA, { target: null }).status === 'complete' && FD?.classifyRow({ ...rowB, incomplete: false }, { target: null }).status === 'uncertain');

/* ---------- Deleted final meal ---------- */
const S3 = { profile: prof, sessions: [], food: { log: [{ at: atDay(0, 9), ref, meal: 'Breakfast', name: 'Omelette', kcal: 300, protein: 20, deleted: true }, ...mkLog().slice(0, 3)], water: {}, steps: {} } };
const r3 = foodDayRows('u1', S3, NOW), today = r3.find(r => r.at === key(NOW));
check('deleted final meal: a tombstoned entry is not sent as eaten', today?.kcal === 0 && today?.items.length === 0, JSON.stringify(today));
check('deleted final meal: phone-side state is "deleted", never a 0 kcal day', FD?.classifyDay([S3.food.log[0]]).status === 'deleted' && FD?.classifyDay([S3.food.log[0]]).kcal === null);
const c3 = foodCard(week, r3, NOW);
check('deleted final meal: "latest day" is the last day with food, not the emptied one', c3?.lastDay?.at === A, c3?.lastDay?.at);
// Spliced deletion (the app's ✕): the emptied day is sent as an empty row (existing rule) and reads as "none".
const r3b = foodDayRows('u1', { ...S3, food: { ...S3.food, log: mkLog().slice(0, 3) } }, NOW);
check('spliced deletion: the emptied day is still sent (clears the coach copy)', r3b.find(r => r.at === key(NOW))?.kcal === 0);

/* ---------- Older server without the incomplete column ---------- */
const old = ({ incomplete, ...r }) => r;
const c4 = foodCard(week, [old(rowA), old(rowB)], NOW);
check('older server: the small day is uncertain, not averaged in', c4?.avgKcal === 2000 && c4?.uncertainDays === 1, JSON.stringify(c4 && { a: c4.avgKcal, u: c4.uncertainDays }));
check('older server: coverage says the mark is not stored', /not stored on this server/.test(c4?.coverage || ''), c4?.coverage);
const calls4 = [];
const cloud4 = { uid: 'u1', upsert: async (t, rows) => { if (t === 'food_days' && rows.some(r => 'incomplete' in r)) throw new Error('column "incomplete" of relation "food_days" does not exist'); calls4.push({ t, rows }); }, updateMe: async () => {} };
await pushAll(cloud4, structuredClone(S1), {});
check('older server: the day rows still sync without the column', calls4.some(c => c.t === 'food_days' && c.rows.length >= 8 && c.rows.every(r => !('incomplete' in r))));

/* ---------- Partial record corrected later ---------- */
const S5 = structuredClone(S1);
check('partial: Day B is partial while marked', FD && FD.classifyRow(foodDayRows('u1', S5, NOW).find(r => r.at === B)).status === 'partial');
// The client finishes logging Day B and unticks "I didn't log everything".
S5.food.log.push({ at: atDay(2, 13), ref, meal: 'Lunch', name: 'Biryani', kcal: 900, protein: 45 }, { at: atDay(2, 20), ref, meal: 'Dinner', name: 'Roti and sabzi', kcal: 700, protein: 30 });
delete S5.food.incomplete[B];
const r5 = foodDayRows('u1', S5, NOW), c5 = foodCard(week, r5, NOW);
check('corrected later: Day B is complete and now counts (2 complete days)', c5?.completeDays === 2 && c5?.partialDays === 0 && c5?.avgKcal === 1900, JSON.stringify(c5 && { c: c5.completeDays, p: c5.partialDays, a: c5.avgKcal }));

/* ---------- Historical food entry edited offline (older than the 8 re-sent days) ---------- */
// 22 Dec 2026: this section's "12 and 20 days back" count from the real clock. pushAll (js/sync.js) takes no clock: it
// reads the real one and re-sends changed days up to 60 days back (js/foodsync.js HISTORY_DAYS). Counted from the fixed
// NOW above (19 Dec 2026), these days would have left that window in February 2027 and the checks would have failed.
const atReal = (daysAgo, h = 13) => { const d = new Date(Date.now() - daysAgo * D); d.setHours(h, 0, 0, 0); return d.getTime(); };
const old12 = key(atReal(12));
// 29 Dec 2026: on this date "12 days back" is 17 December, a day mkLog() already fills, so its food is left out of that one day.
const S6 = { profile: prof, sessions: [], food: { log: [...mkLog().filter(e => key(e.at) !== old12), { id: 'h1', at: atReal(12, 13), ref, meal: 'Lunch', name: 'Pulao', kcal: 700, protein: 25 }], water: {}, steps: {} } };
const sent6 = [];
const cloud6 = { uid: 'u1', upsert: async (t, rows) => { if (t === 'food_days') sent6.push(rows); }, updateMe: async () => {} };
await pushAll(cloud6, S6, {});
S6.food.log.find(e => e.id === 'h1').kcal = 450; // edited on the phone while offline, 12 days back
sent6.length = 0;
await pushAll(cloud6, S6, {});
const row12 = sent6.flat().find(r => r.at === old12);
check('historical edit: a day older than 8 days that changed is re-sent with its new total', row12?.kcal === 450, JSON.stringify(row12));
sent6.length = 0; await pushAll(cloud6, S6, {});
check('historical edit: an unchanged older day is not re-sent again', !sent6.flat().some(r => r.at === old12));
// The historical edit is deleted entirely: the empty day must reach the server too.
S6.food.log = S6.food.log.filter(e => e.id !== 'h1'); sent6.length = 0; await pushAll(cloud6, S6, {});
check('historical delete: the emptied older day is sent as empty', sent6.flat().find(r => r.at === old12)?.kcal === 0);
check('historical: a failed send is retried (signatures saved only after the server accepts)', await (async () => {
  const S7 = structuredClone(S6); S7.food.log.push({ id: 'h2', at: atReal(20, 13), ref, meal: 'Lunch', name: 'Nihari', kcal: 800, protein: 40 });
  const bad = { uid: 'u1', upsert: async t => { if (t === 'food_days') throw new Error('offline'); }, updateMe: async () => {} };
  await pushAll(bad, S7, {}).catch(() => {});
  const got = []; await pushAll({ uid: 'u1', upsert: async (t, rows) => { if (t === 'food_days') got.push(...rows); }, updateMe: async () => {} }, S7, {});
  return got.some(r => r.at === key(atReal(20)) && r.kcal === 800);
})());

/* ---------- Device time zones: a day is the device's local calendar day ---------- */
const late = new Date(NOW - D); late.setHours(23, 59, 0, 0);
const early = new Date(NOW); early.setHours(0, 1, 0, 0);
const S8 = { profile: prof, sessions: [], food: { log: [{ at: late.getTime(), ref, meal: 'Dinner', name: 'Late karahi', kcal: 900, protein: 50 }, { at: early.getTime(), ref, meal: 'Snack', name: 'Rusk', kcal: 100, protein: 2 }], water: {}, steps: {} } };
const r8 = foodDayRows('u1', S8, NOW);
check(`time zone ${Intl.DateTimeFormat().resolvedOptions().timeZone}: 23:59 stays on its day, 00:01 starts the next`, r8.find(r => r.at === key(NOW - D))?.kcal === 900 && r8.find(r => r.at === key(NOW))?.kcal === 100);
// A coach in another zone reads the client's dated rows as dated; a day the client has not reached is "not synced".
// Rows dated by the client's phone up to yesterday (its last sync); the coach's clock already shows today.
const ahead = foodCard(week, [rowA, rowB], NOW);
check('client not synced since yesterday: today is "not synced", never zero or "nothing logged"', ahead?.days?.find(d => d.at === key(NOW))?.status === 'unavailable' && ahead?.avgKcal === 2000, JSON.stringify(ahead?.days));
// An older app sent only days with food: a gap before the newest row is "nothing logged", not "not synced".
check('a gap before the newest synced row reads as nothing logged (older apps sent only food days)', !ahead?.days?.some(d => d.at === key(atDay(3))) && /not synced/.test(ahead?.coverage || '') && /^1 complete day · 1 partly logged day · 1 day not synced/.test(ahead?.coverage || ''), ahead?.coverage);

/* ---------- No misleading percentages ---------- */
check('pctOf: unknown value → null (no "0%")', FD?.pctOf(null, 2000) === null && FD?.pctOf(undefined, 2000) === null);
check('pctOf: no target or a zero target → null', FD?.pctOf(1500, null) === null && FD?.pctOf(1500, 0) === null);
check('pctOf: real numbers → whole %', FD?.pctOf(1500, 2000) === 75);

/* ---------- One definition: parity with the shared eligibility rule (js/evidence.js recordWhy) ---------- */
const base = { at: atDay(1), meal: 'Lunch', name: 'Daal', kcal: 300, protein: 15 };
const flags = [{ deleted: true }, { deletedAt: 1 }, { status: 'deleted' }, { draft: true }, { status: 'draft' }, { unconfirmed: true }, { confirmed: false }, { status: 'pending' }, { demo: true }, { preview: true }, {}];
check('entryCounts agrees with recordWhy on deleted/draft/unconfirmed/demo/preview', !!FD && flags.every(f => FD.entryCounts({ ...base, ...f }) === (recordWhy('meal', { ...base, ...f }, NOW) === null)));
check('six named states', FD && ['complete', 'partial', 'uncertain', 'none', 'deleted', 'unavailable'].every(s => Object.values(FD.STATUS).includes(s) && FD.LABEL[s]));

/* ---------- Plan adjustment never moves on partial days ---------- */
const parts = [], ws9 = [];
for (let i = 1; i <= 28; i++) { parts.push({ at: atDay(i, 13), ref, meal: 'Lunch', kcal: 900, protein: 40 }); ws9.push({ at: atDay(i, 7), kg: 80 - i * 0.02 }); }
const incAll = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [key(atDay(i)), true]));
const en = estimateExpenditure({ log: parts, incomplete: incAll, weights: ws9, formulaTdee: 2400, now: NOW });
check('energy estimate: every day marked incomplete → unknown (no calorie change from it)', en.known === false, JSON.stringify(en).slice(0, 120));

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
