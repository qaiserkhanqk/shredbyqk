// The note on the weekly check-in (js/weeknote.js, like Carbon): reasons + text, an unusual week holds the targets,
// the note moves onto the check-in, the coach sees it (no period reason), and Muhammad reads it. Run: node tests/weeknote.test.mjs
import * as N from '../js/nutrition.js';
import * as W from '../js/weeknote.js';
import { evaluate, applyChoice } from '../js/adapt.js';
import { foodWeekSummary, foodCard } from '../js/foodsync.js';
import { profileBrief } from '../js/chatbot.js';
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };
const DAY = 864e5, NOW = Date.UTC(2026, 10, 27, 8);
const series = (start, perWeek, days = 18) => Array.from({ length: Math.floor(days / 3.5) + 1 }, (_, i) => ({ at: NOW - days * DAY + i * 3.5 * DAY, kg: +(start + perWeek * i * 0.5 + (i % 2 ? 0.3 : -0.3)).toFixed(1) }));
const P = { weightKg: 80, heightCm: 178, age: 30, sex: 'male', dietGoal: 'lose', job: 'desk', trainDays: 4 };
const T = N.targets(P);

// ---- Reasons and the note itself
check('reasons: sick, travelling, family event / shaadi, injury, Ramadan, period week, other', ['sick', 'travel', 'family', 'injury', 'ramadan', 'period', 'other'].every(id => W.REASONS.some(r => r.id === id)));
check('period week only offered when female', !W.reasonsFor({ sex: 'male' }).some(r => r.id === 'period') && W.reasonsFor({ sex: 'female' }).some(r => r.id === 'period'));
const A = {};
W.toggleReason(A, 'travel', NOW - DAY);
check('a tap saves the reason', W.currentNote(A, NOW)?.reasons.join() === 'travel');
W.setText(A, '  Away in   Lahore for a wedding ', NOW - DAY);
check('text is kept (trimmed), reasons stay', W.currentNote(A, NOW).text === 'Away in Lahore for a wedding' && W.currentNote(A, NOW).reasons.join() === 'travel');
W.toggleReason(A, 'travel', NOW - DAY);
check('text alone is context only: not an unusual week', !W.isUnusual(W.currentNote(A, NOW)) && W.currentNote(A, NOW).text);
W.setText(A, '', NOW - DAY);
check('empty note is removed', !A.note && W.currentNote(A, NOW) === null);
check('unknown reasons are dropped', W.cleanNote({ reasons: ['party', 'sick'] }).reasons.join() === 'sick');
check('a note from before the last check-in does not count', W.currentNote({ note: { reasons: ['sick'], at: NOW - 3 * DAY }, lastAt: NOW - 2 * DAY }, NOW) === null);
check('a note older than 10 days does not count', W.currentNote({ note: { reasons: ['sick'], at: NOW - 11 * DAY } }, NOW) === null);
check('hold line wording', W.holdLine({ reasons: ['travel'] }) === 'This week was marked travelling, so the app kept your targets the same.', W.holdLine({ reasons: ['travel'] }));
check('two reasons read naturally', W.holdLine({ reasons: ['sick', 'travel'] }) === 'This week was marked sick and travelling, so the app kept your targets the same.');

// ---- The check-in holds steady on an unusual week (where it would otherwise change the targets)
const stalled = series(80, 0);
const normal = evaluate({ weights: stalled, goal: 'lose', target: T, adapt: {}, now: NOW });
check('without a note: a stall offers changes', normal.kind === 'stalled' && normal.choices.some(c => c.delta || c.steps), normal.kind);
const held = evaluate({ weights: stalled, goal: 'lose', target: T, adapt: {}, now: NOW, note: { reasons: ['travel'], at: NOW - DAY } });
check('travelling week: kind "unusual", only "keep"', held.kind === 'unusual' && held.choices.length === 1 && held.choices[0].id === 'keep', held.choices);
check('message says it in one line', /This week was marked travelling, so the app kept your targets the same\.$/.test(held.message), held.message);
check('no "QK" on an automatic change', !/QK/.test(held.message + held.title));
const fast = evaluate({ weights: series(80, -1.2), goal: 'lose', target: T, adapt: {}, now: NOW, note: { reasons: ['sick'], at: NOW } });
check('sick week with a fast drop: still held (no change on unusual data)', fast.kind === 'unusual', fast.kind);
const textOnly = evaluate({ weights: stalled, goal: 'lose', target: T, adapt: {}, now: NOW, note: { reasons: [], text: 'busy at work', at: NOW } });
check('a note with only text does not hold the check-in', textOnly.kind === 'stalled', textOnly.kind);
const typo = evaluate({ weights: [...series(80, 0), { at: NOW - 3600e3, kg: 95 }], goal: 'lose', target: T, adapt: {}, now: NOW, note: { reasons: ['travel'], at: NOW } });
check('a likely typo is still flagged first', typo.kind === 'check', typo.kind);

// ---- applyChoice moves the note onto the check-in and clears it; targets unchanged
const prof = { ...P }, ad = { note: { reasons: ['family'], text: 'Shaadi in the family', at: NOW - DAY } };
const before = N.targets(prof).kcal;
applyChoice({ profile: prof, adapt: ad, decision: held, choiceId: 'keep', weight: 80, now: NOW });
check('targets unchanged after an unusual week', N.targets(prof).kcal === before);
check('note saved on the check-in history, then cleared', ad.history.at(-1).note?.reasons.join() === 'family' && ad.history.at(-1).note.text === 'Shaadi in the family' && !ad.note, ad.history.at(-1));
check('next week starts clean', W.currentNote(ad, NOW + DAY) === null);

// ---- Coach summary: the note (no period), and Muhammad's context
const log = [{ at: NOW - 3600e3, meal: 'Lunch', kcal: 700, protein: 30, ref: { t: 'dish', id: 'roti' }, opts: {}, name: 'Roti' }];
{
  const S = { profile: { ...P, sex: 'female' }, sessions: [], food: { log, weights: stalled, water: {}, steps: {}, adapt: { note: { reasons: ['travel', 'period'], text: 'Karachi trip', at: NOW - DAY } } } };
  const wk = foodWeekSummary(S, NOW);
  check('coach sees this week\'s note before the check-in', wk.checkin?.note?.reasons.join() === 'travel' && wk.checkin.note.text === 'Karachi trip', wk.checkin);
  check('period reason stays on the phone', !JSON.stringify(wk).includes('period'));
  check('dashboard card carries it', foodCard(wk, [], NOW).checkin.note.labels.join() === 'Travelling');
  const brief = profileBrief({ name: 'Sara', food_week: wk });
  check('Muhammad reads the note', /This week's check-in note: Travelling: Karachi trip \(an unusual week, so the app kept their targets the same\)/.test(brief), brief.split('\n').find(l => /note/.test(l)));
}
{
  // After the check-in: the history entry keeps the note; a period-only hold reads as a plain steady week to the coach.
  const S = { profile: { ...P, sex: 'female' }, sessions: [], food: { log, weights: stalled, water: {}, steps: {}, adapt: { history: [{ at: NOW, day: '2026-11-27', kind: 'unusual', choice: 'keep', delta: 0, note: { reasons: ['period'], text: '', at: NOW } }] } } };
  const wk = foodWeekSummary(S, NOW);
  check('period-only week: coach sees "steady", no note', wk.checkin.last.kind === 'steady' && !wk.checkin.last.note && !wk.checkin.note && !JSON.stringify(wk).includes('period'), wk.checkin);
  S.food.adapt.history[0].note = { reasons: ['sick'], text: 'flu', at: NOW };
  const wk2 = foodWeekSummary(S, NOW);
  check('after the check-in the coach still sees the note on it', wk2.checkin.last.kind === 'unusual' && wk2.checkin.last.note.labels.join() === 'Sick' && wk2.checkin.last.note.text === 'flu', wk2.checkin.last);
}

check('Period week: for a woman, never in pregnancy, kept after a birth', [null, 'pregnant', 'unclear', 'breastfeeding', 'recovery'].map(x => +W.reasonsFor({ sex: 'female' }, x).some(r => r.id === 'period')).join('') === '10011' && !W.reasonsFor({ sex: 'male' }).some(r => r.id === 'period'));
console.log(fails ? `\n${fails} failed` : '\nall week-note checks pass');
process.exit(fails ? 1 : 0);
