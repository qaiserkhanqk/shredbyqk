// Sign-up draft (js/signup-draft.js), QK complete brief 13 Dec 2026 section 2. Run: node tests/signup-draft.test.mjs
import assert from 'node:assert/strict';
import * as D from '../js/signup-draft.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const T = 1_800_000_000_000;

let d = D.blankDraft('dev-a', T);
ok(d.route === null && d.food.allergies.state === 'unknown', 'a new draft knows nothing: allergies unknown, not none');
ok(D.loadDraft(JSON.stringify(d), 'dev-a')?.owner === 'dev-a', 'the same account resumes its draft');
ok(D.loadDraft(JSON.stringify(d), 'dev-b') === null, 'a second account cannot resume the first account\'s draft');
ok(D.loadDraft({ ...d, v: 0 }, 'dev-a') === null && D.loadDraft('{bad', 'dev-a') === null, 'an old or broken draft is dropped, not guessed');

// Route change: padel → hybrid clears padel-only answers, keeps shared ones.
d = D.chooseRoute(d, 'sport', { now: T });
d = D.setAnswer(d, 'plan', 'sport', 'padel', { now: T }); d = D.setAnswer(d, 'plan', 'role', 'left', { now: T });
d = D.setAnswer(d, 'about', 'heightCm', 172, { now: T }); d = D.setAnswer(d, 'lifestyle', 'work', 'seated', { now: T });
d = D.setAllergies(d, 'known', ['nuts'], { now: T });
d = D.chooseRoute(d, 'hybrid', { now: T });
ok(D.answer(d, 'plan', 'sport') === undefined && D.answer(d, 'plan', 'role') === undefined, 'switching to hybrid removes the padel sport and role');
ok(D.answer(d, 'about', 'heightCm') === 172 && D.answer(d, 'lifestyle', 'work') === 'seated', '…keeps height and work');
ok(d.food.allergies.state === 'known' && d.food.allergies.items[0] === 'nuts', '…and keeps a known allergy');
d = D.setAnswer(d, 'plan', 'minutes', 45, { now: T });
const same = D.chooseRoute(d, 'hybrid');
ok(same === d, 'choosing the same route again changes nothing');
d = D.chooseRoute(d, 'physical', { now: T });
ok(D.answer(d, 'plan', 'minutes') === 45, 'answers both routes use (minutes) carry over hybrid → physical');

// Unknown, declined, deferred and none stay different.
ok(D.topicState(d, 'about', 'weightKg') === 'unknown', 'weight not given: unknown');
d = D.markTopic(d, 'about', 'weightKg', 'declined', { now: T });
ok(D.topicState(d, 'about', 'weightKg') === 'declined' && D.answer(d, 'about', 'weightKg') === undefined, 'declined weight: no value, never zero');
ok(D.topicState(D.markTopic(d, 'health', 'devices', 'deferred'), 'health', 'devices') === 'deferred', 'deferred is its own state');
assert.throws(() => D.setAllergies(d, 'known', []), /at least one/); n++;

// Allergy checks: never "safe" on missing information.
const curry = { contains: ['nuts', 'dairy'], labelled: true }, unlabelled = { contains: [] };
ok(D.mealAllergyCheck(curry, { state: 'known', items: ['nuts'] }) === 'excluded', 'a known nut allergy removes a nut dish');
ok(D.mealAllergyCheck(unlabelled, { state: 'known', items: ['nuts'] }) === 'unknown', 'an unlabelled dish is not called nut-free');
ok(D.mealAllergyCheck(curry, { state: 'unknown', items: [] }) === 'unknown', 'skipped allergy question: nothing is called allergy-safe');
ok(D.mealAllergyCheck(curry, { state: 'none', items: [] }) === 'ok', 'explicit "none": fine');

// Commit once.
d = D.setAnswer(d, 'plan', 'goal', 'recomp', { now: T });
const preview = { rev: d.rev, programId: 'threeDayBalance', summary: '3 days, 30 min' };
const c1 = D.commit(d, preview, { owner: 'dev-a', now: T + 1 });
ok(c1.ok && !c1.already && c1.accepted.programId === 'threeDayBalance', 'Use my plan commits the reviewed plan');
const c2 = D.commit(c1.draft, preview, { owner: 'dev-a', now: T + 2 });
ok(c2.ok && c2.already && c2.accepted.at === T + 1, 'a double tap or restart keeps one plan (same acceptance)');
ok(D.commit(d, preview, { owner: 'dev-b' }).reason === 'owner', 'another account cannot commit it');
const edited = D.setAnswer(d, 'plan', 'days', 3, { now: T });
ok(D.commit(edited, preview, { owner: 'dev-a' }).reason === 'stale', 'editing after the preview: the stale preview cannot be accepted');
ok(D.commit(d, preview, { owner: 'dev-a', liveWorkout: true }).reason === 'live-workout', 'an active workout is never overwritten');
ok(!D.stagesFor('wellbeing').includes('food') && D.stagesFor('physical').length === 7, 'progress is route-aware (wellbeing skips food)');
ok(D.ROUTES.find(r => r.id === 'wellbeing').sub === 'Mind, sleep or everyday wellbeing', 'the wellbeing route says who it is for');
const words = D.ROUTES.map(r => r.label + ' ' + r.sub).join(' ').toLowerCase();
for (const w of ['accurate', 'validated', 'diagnos', 'cure', 'treat']) ok(!words.includes(w), `wording: no "${w}"`);
console.log(`signup-draft: all ${n} pass`);
