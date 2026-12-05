// Day-tag patterns and the check-in note reach Muhammad on the phone (js/foodsync.js foodNotes → chatFoodToday().notes,
// which js/app.js assistCtx carries as food → js/assist.js), and the coach even with no food logged
// (foodWeekSummary sends a minimal week instead of null). Run: node tests/foodnotes.test.mjs
import { foodNotes, foodWeekSummary, foodCard } from '../js/foodsync.js';
import { assistIntent, answer } from '../js/assist.js';
import { profileBrief } from '../js/chatbot.js';
import { readFileSync } from 'node:fs';
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };
const D = 864e5, NOW = new Date(2026, 10, 27, 9, 0).getTime();
const key = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

// 30 days of weigh-ins; every 4th evening tagged "late dinner", the next morning 0.6 kg higher (as in the food e2e).
function tagged() {
  const dayTags = {}, weights = [];
  for (let n = 30; n >= 1; n--) if (n % 4 === 0) dayTags[key(NOW - n * D)] = ['late-dinner'];
  for (let n = 30; n >= 0; n--) { const d = new Date(NOW - n * D); d.setHours(7, 0, 0, 0); const prev = (dayTags[key(d.getTime() - D)] || []).includes('late-dinner'); weights.push({ at: d.getTime(), kg: 80 + (prev ? 0.6 : 0) + (n % 3) * 0.05 }); }
  return { dayTags, weights };
}
const P = { weightKg: 80, heightCm: 178, age: 30, sex: 'female', dietGoal: 'lose', job: 'desk', trainDays: 4 };

// ---- Muhammad offline: the context carries the pattern lines and this week's note, never "period week"
{
  const S = { profile: P, sessions: [], food: { log: [], ...tagged(), adapt: { note: { reasons: ['travel', 'period'], text: 'Karachi trip', at: NOW - D } } } };
  const N = foodNotes(S, NOW);
  check('offline context: top pattern lines', N.patterns.length >= 1 && /On late-dinner days, your next-morning weight was usually [\d.]+ kg higher/.test(N.patterns[0]), N.patterns);
  check('offline context: this week\'s note, reasons and text', N.weekNote?.reasons.join() === 'travel' && N.weekNote.labels.join() === 'Travelling' && N.weekNote.text === 'Karachi trip', N.weekNote);
  check('offline context: never the period reason', !JSON.stringify(N).includes('period') && !/period/i.test(JSON.stringify(N.weekNote.labels)));
  const c = { food: { target: null, eaten: { kcal: 0, protein: 0, count: 0 }, notes: N }, week: { done: 0, goal: 3 }, now: new Date(NOW) };
  check('"any patterns in my tags?" is Muhammad\'s to answer', assistIntent('any patterns in my tags?') === 'patterns' && assistIntent('what patterns do you see') === 'patterns');
  const a = answer('patterns', c).reply;
  check('…he gives the lines, as patterns not causes, and the week\'s note', /patterns, not causes/.test(a) && /On late-dinner days/.test(a) && /This week was marked travelling, so the app kept your targets the same\. Your note: "Karachi trip"\./.test(a) && !/\bcause[sd]? (your|the)\b/i.test(a), a);
  check('"how am I doing?" mentions the unusual week first', /^This week was marked travelling/.test(answer('check', c).reply), answer('check', c).reply);
  const none = answer('patterns', { food: { notes: { patterns: [], weekNote: null } } }).reply;
  check('no patterns yet: says how they appear', /No patterns in your tags yet/.test(none) && /5 tagged and 5 untagged days/.test(none), none);
  const period = foodNotes({ profile: P, food: { log: [], adapt: { note: { reasons: ['period'], text: '', at: NOW - D } } } }, NOW);
  check('a period-only note gives Muhammad no note at all', period.weekNote === null);
  const after = foodNotes({ profile: P, food: { log: [], adapt: { history: [{ at: NOW - 2 * D, day: key(NOW - 2 * D), kind: 'unusual', choice: 'keep', note: { reasons: ['sick'], text: 'flu', at: NOW - 3 * D } }] } } }, NOW);
  check('after the check-in: the note saved on it this week', after.weekNote?.labels.join() === 'Sick' && after.weekNote.text === 'flu', after.weekNote);
  check('…but not a note from an older week', foodNotes({ profile: P, food: { adapt: { history: [{ at: NOW - 9 * D, note: { reasons: ['sick'], at: NOW - 10 * D } }] } } }, NOW).weekNote === null);
  // assistCtx (js/app.js) carries chatFoodToday() as `food`; chatFoodToday adds `notes: foodNotes(ctx.S)`.
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), food = readFileSync(new URL('../js/food.js', import.meta.url), 'utf8');
  const ctxBody = app.slice(app.indexOf('function assistCtx()'), app.indexOf('function coachCtx()'));
  const today = food.slice(food.indexOf('export function chatFoodToday()'), food.indexOf('function planFromWords'));
  check('assistCtx carries chatFoodToday(), which carries the notes', /food: chatFoodToday\(\)/.test(ctxBody) && /notes: \(\(\) => \{ try \{ return foodNotes\(ctx\.S\)/.test(today));
}

// ---- Coach: no food logged, but a note and patterns → a minimal week (same keys as a full one), not null
{
  const S = { profile: P, sessions: [], food: { log: [], ...tagged(), adapt: { note: { reasons: ['family', 'period'], text: 'Shaadi', at: NOW - D } } } };
  const wk = foodWeekSummary(S, NOW);
  check('no food logged: still a week for the coach', wk && wk.logged === 0 && wk.enough === false, wk && { logged: wk.logged });
  check('…with this week\'s note (no period)', wk.checkin?.note?.labels.join() === 'Family event / shaadi' && wk.checkin.note.text === 'Shaadi' && !JSON.stringify(wk).includes('period'), wk.checkin);
  check('…and the patterns', wk.patterns.length >= 1 && wk.patterns[0].tag === 'late-dinner' && /On late-dinner days/.test(wk.patterns[0].line));
  const full = foodWeekSummary({ ...S, food: { ...S.food, log: [{ at: NOW - 3600e3, meal: 'Lunch', kcal: 600, protein: 30, name: 'Roti', ref: { t: 'dish', id: 'roti' }, opts: {} }] } }, NOW);
  check('same keys as a full summary (old readers keep working)', JSON.stringify(Object.keys(wk).sort()) === JSON.stringify(Object.keys(full).sort()), Object.keys(full).filter(k => !(k in wk)));
  check('number fields are null, lists empty', wk.kcal === null && wk.target === null && wk.weightPerWeek === null && Array.isArray(wk.wins) && !wk.wins.length && Array.isArray(wk.focus));
  const card = foodCard(wk, [], NOW);
  check('dashboard card: no days logged, the note and patterns carried', card.daysLogged === 0 && card.avgKcal === null && card.checkin.note.text === 'Shaadi' && card.patterns.length >= 1);
  check('Muhammad (server) reads the note and patterns', /This week's check-in note: Family event \/ shaadi: Shaadi/.test(profileBrief({ name: 'Sara', food_week: wk })) && /Patterns in their day tags/.test(profileBrief({ name: 'Sara', food_week: wk })));
  check('nothing to say and no log: still null (as before)', foodWeekSummary({ profile: P, food: { log: [] } }, NOW) === null && foodWeekSummary({ profile: P }, NOW) === null);
  check('a period-only note with no log: null (nothing leaves the phone)', foodWeekSummary({ profile: P, food: { log: [], adapt: { note: { reasons: ['period'], at: NOW - D } } } }, NOW) === null);
}

console.log(fails ? `\n${fails} failed` : '\nall food-notes checks pass');
process.exit(fails ? 1 : 0);
