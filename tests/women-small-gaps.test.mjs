// Smaller gaps for pregnancy, after a birth, PCOS, menopause and contraception (29 Dec 2026). Made-up women only.
// Run: TZ=Asia/Dubai node tests/women-small-gaps.test.mjs
import * as LC from '../js/lifestage-card.js';
import * as H from '../js/hair.js';
import * as BP from '../js/bloodsplan.js';
import * as ST from '../js/bloods-stage.js';
import * as FQ from '../js/fit-ui-parts.js';
import { birthNow, maternalNow } from '../js/lifestage.js';
import { combinePlan } from '../js/localnotify.js';
import { checkinLine } from '../js/cycle-care.js';
import { resolve } from '../js/stage-resolver.js';
import { offlineReply } from '../js/chatbot.js';
let n = 0, fails = 0; const ok = (name, c, got) => { n++; if (!c) { fails++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const now = Date.now(), DAY = 864e5, WEEK = 7 * DAY;
const her = (picks = [], since = null, at = now) => { const S = { profile: { sex: 'female', sexGiven: true, age: 33 } }; if (picks.length) LC.applyCard(S, { picks, use: true }, at); if (since) LC.answerFollowUp(S, 'ppSince', since, at); return S; };

// Hair knows what she already said
const P = { concerns: ['shedding'], recent: ['stress'], other: [] }, told = (S, o) => H.withTold(P, S, { now, ...o });
ok('a recent birth reaches the hair plan', told(her(['postpartum'], 'w6-12')).recent.join() === 'stress,birth');
ok('birth, time not given: counts', told(her(['postpartum'])).recent.includes('birth'));
ok('birth over 6 months ago: not a recent one', !told(her(['postpartum'], 'm6-12', now - 2 * WEEK)).recent.includes('birth') && !told(her(['postpartum'], 'm3-6', now - 15 * WEEK)).recent.includes('birth'));
ok('irregular periods and PCOS send hair loss to a doctor', H.redFlags(told(her(['irregular']))).includes('hormone') && H.redFlags(told({ profile: { sex: 'female', age: 30, healthFlags: ['pmos'] } })).includes('hormone') && H.redFlags(told(her(), { cycleSaid: ['pmos'] })).includes('hormone'));
ok('PCOS without hair loss: no doctor card', !H.redFlags(H.withTold({ concerns: [] }, { profile: { sex: 'female', age: 30, healthFlags: ['pmos'] } }, { now })).includes('hormone'));
ok('nobody else changes, and her own answers are never written to', told(her()).recent.join() === 'stress' && !H.redFlags(told(her())).length && P.recent.length === 1 && P.other.length === 0 && H.withTold(P, { profile: { sex: 'male', age: 30, healthFlags: ['pmos'] } }, { now }) === P);

// Reminders
const old = now - 200 * DAY, due = S => { S.longevity = { signup: { at: old }, bloods: [{ id: 'ldl', value: 150, unit: 'mg/dL', si: 3.9, at: old, draw: 'x' }] }; S.bloodPlan = { markers: { ldl: { retestAt: now - DAY, sampleAt: old } }, ask: {} }; return BP.nudgeDue(S, now); };
const plain = due(her()); ok('a repeat blood test is still raised for others', plain?.kind === 'retest', plain);
for (const p of ['pregnant', 'postpartum', 'breastfeeding']) ok(`…and not while ${p}`, due(her([p])) === null);
const combine = { ready: true, results: { a: 1 }, history: { a: [{ at: now - DAY }] } }, off = S => !!resolve(S, { now }).restrictions.noMaxTest;
ok('all-out re-test reminder: off in pregnancy and early after a birth, on for others', !combinePlan(combine, { off: off(her(['pregnant'])) }).length && !combinePlan(combine, { off: off(her(['postpartum'], 'w0-6')) }).length && combinePlan(combine, { off: off(her()) }).length === 1);

// Period wording
const line = S => checkinLine({ cravings: true }, { female: true, paused: maternalNow(S) }), all = ['pregnant', 'postpartum', 'breastfeeding'].map(p => line(her([p])));
ok('no period wording in pregnancy, after a birth or while breastfeeding', all.every(l => !/period/i.test(l || '')), all);

// Hormones on contraception
ok('a contraception note beside reproductive hormones', /contraception/.test(ST.contraceptionNote(['testo'], 'hormonal') || '') && ST.contraceptionNote(['tsh'], 'hormonal') === null && ST.contraceptionNote(['testo'], 'natural') === null && ST.contraceptionNote(['testo'], undefined) === null);

// Fitness estimate
const i = { sex: 'female', age: 33, waistCm: 80, rhr: 60, activity: {} };
ok('no new fitness estimate after a birth', birthNow(her(['postpartum'])) && /after a birth/.test(FQ.problem(i, { postpartum: true })) && !/birth/.test(FQ.problem(i) || '') && /during pregnancy/.test(FQ.problem(i, { pregnant: true, postpartum: true })));

// Muhammad
const say = t => { const r = offlineReply(t, {}); return String(r.reply || r.text || r.body || JSON.stringify(r)); };
for (const t of ['bleeding after menopause', 'i had no period for two years and now im bleeding', 'spotting after menopause is it normal']) ok(`see a doctor: ${t}`, /see a doctor/.test(say(t)), say(t));
for (const t of ['what is menopause', 'hot flushes keep waking me up', 'is my workout ok in menopause']) ok(`menopause: ${t}`, /Menopause is when/.test(say(t)), say(t));
for (const t of ['my period is late', 'my period is 5 days late', 'missed my period']) ok(`late period: ${t}`, /take a test/.test(say(t)) && !/3 months/.test(say(t)), say(t));
ok('Roman Urdu is answered in Roman Urdu', /doctor/.test(say('menopause ke baad khoon aa raha hai')) && /test kar lein/.test(say('period late ho gaya hai')), say('menopause ke baad khoon aa raha hai'));
console.log(`women-small-gaps: ${n - fails} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
