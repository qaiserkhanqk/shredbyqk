// The member's own daily items (js/journal.js, js/daytags.js; 1 Jan 2027): made by typing to Muhammad or by the Add button, had it
// yes/no, how many and when, and what usually follows the next morning. Run: TZ=Asia/Dubai node tests/journal.test.mjs
import * as J from '../js/journal.js';
import * as T from '../js/daytags.js';
import { preRoute } from '../js/chatbot.js';
import { routeClear } from '../js/assist-own.js';
import { dayKey } from '../js/weekly.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  — ' + JSON.stringify(got)}`); };
const lab = t => J.journalOf(t)?.label ?? null;
// Typed to Muhammad.
for (const [t, want] of [["I've been having a ginger shot every morning. Can I track that?", 'Ginger shot'], ['Can I track a cold shower every day?', 'Cold shower'], ['track my ginger shot', 'Ginger shot'], ['Add green tea to my journal', 'Green tea'],
  ['I have been drinking beetroot juice daily, can you track it', 'Beetroot juice'], ['please log a magnesium bath every night in my journal', 'Magnesium bath'], ['ginger shot track karna hai', 'Ginger shot'], ['kya main adrak wali chai track kar sakta hoon?', 'Adrak wali chai']]) ok(`"${t}" → ${want}`, lab(t) === want, lab(t));
for (const t of ['track my weight', 'can I track my sleep?', 'track my steps', 'track my period', 'I want to track my calories', 'track my water', 'log 2 rotis and daal', 'I had a ginger shot', 'track', 'can I track that?', 'I lost track of time', 'I am on track this week', 'add chicken to my lunch', 'track my workout', 'how do I track my progress?', 'running track near me', 'keep track of my blood pressure'])
  ok(`"${t}" is not a journal item`, lab(t) === null, lab(t));
// A medicine, alcohol, a drug or self-harm: never an item; the safety answers come first.
for (const t of ["I've been taking ibuprofen every morning. Can I track that?", 'track my metformin', 'track my beers', 'can I track my whisky every night', 'track sharab', 'track my weed', 'track my steroid injection', 'track how often I cut myself', 'track my laxatives every day', 'track vomiting after meals', 'track my sleeping pills', 'track my vape', 'track my ozempic shot', 'track my dawai'])
  ok(`never an item: "${t}"`, J.journalOf(t) === null, J.journalOf(t));
ok('the Add button uses the same rule', ['Ibuprofen', 'Beer', 'Hashish', 'Cutting myself', 'Laxative', ''].every(x => !J.allowed(x)) && ['Ginger shot', 'Cold shower', 'Creatine', 'Headache', 'Prayer', 'Whole milk'].every(J.allowed), ['Ginger shot', 'Cold shower', 'Creatine', 'Headache', 'Prayer', 'Whole milk'].filter(x => !J.allowed(x)));
ok('a plain item passes the chat\'s safety check first', routeClear(preRoute("I've been having a ginger shot every morning. Can I track that?", {})));
ok('a self-harm message never gets past the safety check', !routeClear(preRoute('I want to hurt myself, can I track it', {})));
// Stored where the day tags already are.
const day = '2026-12-31', F = {};
ok('added once, the same name twice is one item', T.addCustom(F, 'Ginger shot').id === 'c:ginger-shot' && T.addCustom(F, 'ginger  shot').id === 'c:ginger-shot' && F.customTags.length === 1, F);
T.markItem(F, day, 'c:ginger-shot', { n: 2, at: '08:00' });
ok('had it, how many and when', F.dayTags[day].includes('c:ginger-shot') && F.dayNotes[day]['c:ginger-shot'].n === 2 && F.dayNotes[day]['c:ginger-shot'].at === '08:00');
T.markItem(F, day, 'c:ginger-shot', { n: 0 }); ok('none: not had, and nothing left behind', !F.dayTags[day] && !F.dayNotes[day], F);
T.markItem(F, day, 'c:ginger-shot', { n: 500, at: 'late' }); ok('a silly count or time is not stored', F.dayNotes[day]['c:ginger-shot'].n === 20 && F.dayNotes[day]['c:ginger-shot'].at == null, F.dayNotes);
for (let i = 0; i < 7; i++) T.addCustom(F, `Thing ${i}`); ok('at most eight', F.customTags.length === T.MAX_CUSTOM && T.addCustom(F, 'One more') === null);
T.toggleTag(F.dayTags, day, 'dawat'); T.removeCustom(F, 'c:ginger-shot'); ok('an item can be taken out, with its marks; other marks stay', !F.customTags.some(c => c.id === 'c:ginger-shot') && F.dayTags[day].join() === 'dawat' && !F.dayNotes[day], F);
// What follows: resting heart rate the next morning.
const now = new Date('2026-12-31T10:00:00').getTime(), ago = n => dayKey(now - n * 864e5);
const state = (drop, every = 3, days = 40, profile = {}) => { const S = { profile, food: { customTags: [{ id: 'c:ginger-shot', label: 'Ginger shot' }], dayTags: {}, log: [] }, readiness: [], health: { data: { daily: { resting_hr: {} } } } };
  for (let n = days; n >= 1; n--) { const had = n % every === 0; if (had) S.food.dayTags[ago(n)] = ['c:ginger-shot']; S.health.data.daily.resting_hr[ago(n - 1)] = { value: 60 + (n % 2) - (had ? drop : 0), source: 'w' }; } return S; };
const p = T.patternsFromState(state(4), { now }).insights[0];
ok('lower resting heart rate after: shown as a pattern, never a cause', p?.outcome === 'rhr' && /usually \d bpm lower/.test(p.line) && !/caus|because|makes|helps|improv/i.test(p.line), p);
ok('a tiny difference is not shown', !T.patternsFromState(state(1), { now }).insights.length);
ok('under five days with it: nothing yet', !T.patternsFromState(state(6, 3, 12), { now }).insights.length);
ok('a medicine that slows the heart: resting heart rate is not read', !T.patternsFromState(state(6, 3, 40, { health: { betaBlockers: true } }), { now }).insights.length);
console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0;
