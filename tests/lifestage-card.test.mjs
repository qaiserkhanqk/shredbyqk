// The "Cycle & life stage" card: its words, chips, consent, follow-ups and storage (QK female brief, 23 Dec 2026).
// Run: TZ=Asia/Dubai node tests/lifestage-card.test.mjs (also TZ=Asia/Karachi). Synthetic people only.
// The screens are tested in tests/female-signup-ui.cjs; the wider scenarios in tests/female-acceptance.test.mjs.
import * as LC from '../js/lifestage-card.js';
import * as LS from '../js/lifestage.js';
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
const NOW = Date.parse('2026-12-23T09:00:00+04:00');
const W = () => ({ profile: { gender: 'woman', age: 30 }, food: { supp: { flags: [] } } });

/* ---- the words the brief fixes ---- */
ok('title, question and hint are the brief\'s own', LC.TITLE === 'Cycle & life stage' && LC.QUESTION === 'What should your plan take into account?' && LC.HINT === 'Select all that apply. You can skip this and change it later.');
ok('the eleven answers, in the brief\'s order', LC.OPTIONS.map(o => o.id).join() === 'regular,irregular,noPeriods,trying,pregnant,postpartum,breastfeeding,perimenopause,menopause,unsure,none');
ok('"Use for my plan" and "Don\'t save" are the two choices, with Skip and Continue', LC.USE_LABEL === 'Use for my plan' && LC.DONT_LABEL === 'Don\'t save' && LC.SKIP_LABEL === 'Skip for now' && LC.CONTINUE_LABEL === 'Continue');
ok('the consent lines say what changes and what stays private', LC.CONSENT_LINES.length === 2 && /work around these answers/.test(LC.CONSENT_LINES[0]) && /stay on this phone/.test(LC.CONSENT_LINES[1]) && /Cycle tracking is separate/.test(LC.CONSENT_LINES[1]));
const words = JSON.stringify([LC.OPTIONS, LC.CONSENT_LINES, LC.FOLLOW_UPS.map(f => [f.q, f.options, f.then]), LC.READINESS_ITEMS, LC.FEEL]);
ok('no label, verdict or pressure in any word on the card', !/normal|abnormal|should|must|fertil|ovulat|infertil|risk|baby weight|bounce|overdue|late\b/i.test(words));
ok('no question asks for a loss, intimate history or details of a baby', !/miscarr|loss|abort|sex\b|intercourse|baby'?s (name|weight|sex)|how many (children|pregnanc)/i.test(words));
ok('every follow-up can be declined: a "skip", "not sure", "don\'t know" or "no" answer, or it is multi-select', LC.FOLLOW_UPS.every(f => f.multi || f.options.some(o => /skip|unsure|unknown|^no$/.test(o.v))));

/* ---- who is asked ---- */
ok('adult by age, or by the 18+ band when no age is held', LC.isAdult({ age: 18 }) && !LC.isAdult({ age: 17 }) && LC.isAdult({ ageBand: '18+' }) && !LC.isAdult({}));
ok('offered by itself: Female and adult; or sex "female" she gave herself; never to a man', LC.autoOffer({ gender: 'woman', age: 25 }) && LC.autoOffer({ gender: 'other', sex: 'female', sexGiven: true, age: 25 }) && !LC.autoOffer({ gender: 'other', sex: 'female', age: 25 }) && !LC.autoOffer({ gender: 'man', sex: 'female', sexGiven: true, age: 25 }));

/* ---- states ---- */
{ const S = W();
  ok('starts unasked', LC.cardState(S) === 'unasked' && LC.picksOf(S).length === 0 && LC.summary(S) === 'Not answered yet.');
  LC.skipCard(S, NOW); LC.skipCard(S, NOW + 1);
  ok('skip counts how often, stores nothing else', S.profile.lifeCard.n === 2 && Object.keys(S.profile.lifeCard).sort().join() === 'at,consent,n,state,v');
  LC.applyCard(S, { picks: [], use: true }, NOW);
  ok('Continue with nothing ticked is a skip, not an answer', LC.cardState(S) === 'skipped');
  LC.applyCard(S, { picks: ['bogus', 'pregnant'], use: true }, NOW);
  ok('unknown ids are ignored', LC.picksOf(S).join() === 'pregnant');
  ok('the card version and a dated permission are stored', S.profile.lifeCard.v === LC.CARD_VERSION && S.profile.lifeCard.consent.plan === NOW && S.profile.lifeCard.consent.log.at(-1).change === 'plan:on');
  ok('summary reads back her own words', LC.summary(S) === 'Pregnant.');
  LC.applyCard(S, { picks: ['pregnant', 'breastfeeding', 'irregular', 'unsure'], use: true }, NOW + 5);
  ok('several answers at once are all kept', LC.picksOf(S).join() === 'irregular,pregnant,breastfeeding,unsure' && S.profile.lifeCard.episodes.filter(e => !e.to).length === 2);
  ok('permission is logged once, not on every edit', S.profile.lifeCard.consent.log.filter(l => l.change === 'plan:on').length === 1);
  LC.applyNone(S, NOW + 9);
  ok('"None of these" clears everything and logs the withdrawal', LC.cardState(S) === 'none' && !S.profile.lifeCard.stages && !S.profile.lifeStageFrom?.health && S.profile.lifeCard.consent.log.at(-1).change === 'plan:withdrawn'); }
{ const S = W(); S.profile.healthFlags = ['pregnant', 'asthma']; S.food.supp.flags = ['pregnant'];
  LC.applyCard(S, { picks: ['unsure'], use: true }, NOW);
  ok('"unsure" alone leaves the older tick and its safeguards', S.profile.healthFlags.includes('pregnant') && LS.lifeStage(S).unclear === true);
  LC.applyCard(S, { picks: ['regular'], use: true }, NOW + 1);
  ok('a clear answer replaces the older tick and keeps her other conditions', !S.profile.healthFlags.includes('pregnant') && S.profile.healthFlags.includes('asthma') && !S.food.supp.flags.includes('pregnant') && !LS.lifeStage(S).any); }

/* ---- follow-ups ---- */
{ const S = W(); LC.applyCard(S, { picks: ['pregnant', 'regular'], use: true }, NOW);
  const order = []; for (let i = 0, f; i < 9 && (f = LC.nextFollowUp(S)); i++) { order.push(f.id); LC.answerFollowUp(S, f.id, f.options[0].v, NOW + i, f.then?.options[0].v); }
  ok('one at a time, care limits first, each asked once', order.join() === 'restrictions,pregWeek,tracking' && LC.nextFollowUp(S) === null, order);
  ok('the week is kept as a band with who gave it, never a date', S.profile.lifeCard.detail.pregnancy.weekBand === 't1' && S.profile.lifeCard.detail.pregnancy.weekSource === 'clinician' && !/\d{4}-\d\d-\d\d/.test(JSON.stringify(S.profile.lifeCard.detail)));
  ok('an answer outside the options is not stored', (LC.answerFollowUp(S, 'pregWeek', '40 weeks', NOW), S.profile.lifeCard.detail.pregnancy.weekBand === 't1'));
  LC.applyCard(S, { picks: ['regular'], use: true }, NOW + 20);
  ok('when she unticks a stage its details go with it', !S.profile.lifeCard.detail.pregnancy && S.profile.lifeCard.detail.care); }
{ const S = W(); LC.applyCard(S, { picks: ['pregnant'], use: false }, NOW);
  ok('no permission: no follow-up, no feel answer, no offer is stored', LC.nextFollowUp(S) === null && LC.answerFollowUp(S, 'restrictions', 'yes', NOW) === false && LC.setFeel(S, 'easier', '2026-12-23', NOW) === false && LC.answerOffer(S, 'lighterWeek', 'yes', '2026-12-23', NOW) === false && LC.setRunOk(S, true, NOW) === false); }

/* ---- daily feedback ---- */
{ const S = W(); LC.applyCard(S, { picks: ['regular'], use: true }, NOW);
  LC.setFeel(S, 'easier', '2026-12-21', NOW); LC.setFeel(S, 'easier', '2026-12-21', NOW); LC.setFeel(S, 'easier', '2026-12-22', NOW);
  ok('one answer a day; two easier days are not yet a pattern', S.profile.lifeCard.feelLog.length === 2 && LC.patternOffer(S, '2026-12-23') === null);
  LC.setFeel(S, 'easier', '2026-12-05', NOW);
  ok('three easier days, but one older than 14 days: still no offer', LC.patternOffer(S, '2026-12-23') === null);
  LC.setFeel(S, 'easier', '2026-12-23', NOW);
  const o = LC.patternOffer(S, '2026-12-23');
  ok('three in 14 days: an offer that shows the days and gives no cause', o?.days.length === 3 && /3 of the last 14 days/.test(o.text) && /undo/.test(o.text) && !/because|hormone|cycle|period/i.test(o.text));
  LC.answerOffer(S, 'lighterWeek', 'yes', '2026-12-23', NOW);
  ok('accepted: on for seven days, then asked once whether it helped', LC.lighterWeekOn(S, '2026-12-29') && !LC.lighterWeekOn(S, '2026-12-30') && LC.askHelped(S, '2026-12-30') && (LC.setHelped(S, 'no', NOW), !LC.askHelped(S, '2026-12-31')));
  ok('a skipped feel answer is not logged against her', (LC.setFeel(S, 'skip', '2026-12-24', NOW), !S.profile.lifeCard.feelLog.some(x => x.day === '2026-12-24')));
  ok('the feel log is capped', (() => { for (let i = 0; i < 100; i++) LC.setFeel(S, 'usual', new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), NOW); return S.profile.lifeCard.feelLog.length === 60; })()); }

console.log(`lifestage-card (${process.env.TZ || 'no TZ'}): ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
