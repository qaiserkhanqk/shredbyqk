// "Who needs me today" (js/coach-triage.js, five-star roadmap Coaching, 22 Dec 2026): one ranked row per client from
// data the dashboard already has. Synthetic clients only.
// Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/coach-triage.test.mjs
import { triage, reasonsFor, TRIAGE_RULES, RECOVERY_LOW, PROGRAMME_WAIT_DAYS, HELD_OK, doneMark, isDone, pruneDone, triageCount } from '../js/coach-triage.js';
import { clientCard, demoData, MISSED_MIN, QUIET_ASK_DAYS } from '../js/dash.js';
import { alertsFor } from '../js/coachperf.js';
import fs from 'fs';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${typeof got === 'string' ? got : JSON.stringify(got)}`.slice(0, 500)}`); };
const D = 864e5, now = new Date(2026, 11, 22, 18, 0).getTime(); // Tuesday evening
const card = (o = {}) => ({ id: 'c1', name: 'Test Client', care: null, form: null, formPrev: null, prs: [], lastSeen: now - 3600e3, daysAway: 0, program: null, ...o });
const rules = c => reasonsFor(c.card, c.x || {}, now).map(r => r.rule);

// ---- the rule table ----
ok('15 rules, ranked 0..14 in order, each with a label, an action and a sentence', TRIAGE_RULES.length === 15 && TRIAGE_RULES.every((r, i) => r.rank === i && r.label && r.action && r.rule.length > 20));
ok('support is first and a cheer is last', TRIAGE_RULES[0].id === 'support' && TRIAGE_RULES.at(-1).id === 'cheer');
ok('every judgement threshold in the rule text is labelled [J]', TRIAGE_RULES.filter(r => /\d/.test(r.rule) && !['support'].includes(r.id)).every(r => /\[J\]/.test(r.rule)), TRIAGE_RULES.filter(r => /\d/.test(r.rule) && !/\[J\]/.test(r.rule)).map(r => r.id));
ok('rule text quotes the real thresholds', new RegExp(`under ${RECOVERY_LOW} out of 100`).test(TRIAGE_RULES.find(r => r.id === 'recovery').rule) && new RegExp(`${PROGRAMME_WAIT_DAYS} or more days`).test(TRIAGE_RULES.find(r => r.id === 'programme').rule) && new RegExp(`${MISSED_MIN} or more planned`).test(TRIAGE_RULES.find(r => r.id === 'missed').rule) && new RegExp(`${QUIET_ASK_DAYS} days or more`).test(TRIAGE_RULES.find(r => r.id === 'quiet').rule));
const banned = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
ok('no banned word in any rule, label or action', !TRIAGE_RULES.some(r => banned.test(`${r.rule} ${r.label} ${r.action}`)));

// ---- one rule at a time ----
ok('nothing to say: no reasons', rules({ card: card() }).length === 0);
ok('asked for support', rules({ card: card({ care: { support: { at: now - D, state: 'delivered' } } }) })[0] === 'support');
ok('…a request already marked as seen is no longer listed', !rules({ card: card({ care: { support: { at: now - D, state: 'acknowledged' } } }) }).includes('support'));
ok('a chat message handed to the coach, with the topic', (() => { const r = reasonsFor(card(), { waiting: { n: 2, topic: 'Pain or injury' } }, now)[0]; return r.rule === 'handed' && /2 messages handed to you: Pain or injury/.test(r.why); })());
ok('a physio review request', rules({ card: card(), x: { review: true } })[0] === 'review');
ok('sore area', (() => { const r = reasonsFor(card({ care: { pain: ['knee'] } }), {}, now)[0]; return r.rule === 'care' && /sore knee/.test(r.why); })());
ok('1 rough day is not listed, 2 are', !rules({ card: card({ care: { rough7: 1 } }) }).includes('care') && rules({ card: card({ care: { rough7: 2 } }) }).includes('care'));
ok('low mood days only when the count was shared', rules({ card: card({ care: { moodLow: 3 } }) }).includes('care'));
ok('perf alerts map to their own rules, once each', JSON.stringify(rules({ card: card(), x: { alerts: [{ kind: 'readiness', title: 'R', why: 'r' }, { kind: 'load', title: 'L', why: 'l' }, { kind: 'jump', title: 'J', why: 'j' }, { kind: 'checkin', title: 'C1', why: 'c1' }, { kind: 'checkin', title: 'C2', why: 'c2' }] } })) === JSON.stringify(['readiness', 'load', 'jump', 'checkin']));
ok(`confirmed skips: ${MISSED_MIN - 1} no, ${MISSED_MIN} yes`, !rules({ card: card({ care: { missed: MISSED_MIN - 1 } }) }).includes('missed') && rules({ card: card({ care: { missed: MISSED_MIN } }) }).includes('missed'));
ok('form: a 10-point drop yes, 9 no; a waiting form review yes', rules({ card: card({ form: 70, formPrev: 80 }) }).includes('form') && !rules({ card: card({ form: 71, formPrev: 80 }) }).includes('form') && rules({ card: card({ care: { formReview: true } }) }).includes('form'));
ok(`Recovery ${RECOVERY_LOW - 1} is listed with the number, ${RECOVERY_LOW} is not`, (() => { const r = reasonsFor(card(), { recovery: RECOVERY_LOW - 1 }, now); return r[0]?.rule === 'recovery' && new RegExp(`Recovery score ${RECOVERY_LOW - 1} out of 100`).test(r[0].why) && !rules({ card: card(), x: { recovery: RECOVERY_LOW } }).length; })());
ok('…a stale score (no sync for 3+ days) or a missing one is never listed', !rules({ card: card({ daysAway: 3 }), x: { recovery: 20 } }).includes('recovery') && !rules({ card: card(), x: { recovery: null } }).length && !rules({ card: card(), x: {} }).length);
const sentAgo = d => ({ id: 'gluteLab', at: new Date(now - d * D).toISOString(), acceptedAt: null, label: 'Glute Lab' });
ok(`a programme waiting ${PROGRAMME_WAIT_DAYS - 1} days is not listed, ${PROGRAMME_WAIT_DAYS} is, a started one never`, !rules({ card: card(), x: { program: sentAgo(PROGRAMME_WAIT_DAYS - 1) } }).length && /Glute Lab has waited 3 days/.test(reasonsFor(card(), { program: sentAgo(PROGRAMME_WAIT_DAYS) }, now)[0]?.why || '') && !rules({ card: card(), x: { program: { ...sentAgo(9), acceptedAt: new Date(now).toISOString() } } }).length);
ok('not started → hello', rules({ card: card({ lastSeen: null, daysAway: null }) })[0] === 'hello');
ok(`quiet: ${QUIET_ASK_DAYS - 1} days is never listed, ${QUIET_ASK_DAYS} is, and it does not assume they stopped`, !rules({ card: card({ daysAway: QUIET_ASK_DAYS - 1 }) }).length && /phone, travel or a break/.test(reasonsFor(card({ daysAway: QUIET_ASK_DAYS }), {}, now)[0].why));
ok('a personal best → cheer, with the lift', /1 personal best this week: Back Squat/.test(reasonsFor(card({ prs: [{ name: 'Back Squat' }] }), {}, now)[0].why));

// ---- several reasons, a chosen pause ----
const many = reasonsFor(card({ care: { pain: ['knee'], missed: 2, support: { at: now, state: 'pending' } }, prs: [{ name: 'Squat' }] }), { recovery: 30, waiting: { n: 1 } }, now);
ok('several reasons come most urgent first', JSON.stringify(many.map(r => r.rule)) === JSON.stringify(['support', 'handed', 'care', 'missed', 'recovery', 'cheer']), many.map(r => r.rule));
const paused = o => card({ care: { paused: { kind: 'pause', until: '2026-12-30' }, missed: 3, pain: ['back'], ...o }, daysAway: 20 });
ok('a client on a pause they chose gets no nudges at all', rules({ card: paused(), x: { recovery: 10, alerts: [{ kind: 'checkin', title: 'x', why: 'y' }], program: sentAgo(9) } }).length === 0);
ok('…but a support request, a handed message and a review request still reach the coach', JSON.stringify(rules({ card: paused({ support: { at: now, state: 'pending' } }), x: { waiting: { n: 1 }, review: true } })) === JSON.stringify(HELD_OK));
ok('…a pause that ended yesterday no longer holds', rules({ card: card({ care: { paused: { kind: 'pause', until: '2026-12-21' }, missed: 3 } }) }).includes('missed'));
ok('…finished by choice holds with no end date', rules({ card: card({ care: { paused: { kind: 'finished' }, missed: 3 } }) }).length === 0);

// ---- the list ----
const cards = [card({ id: 'a', name: 'Zed', prs: [{ name: 'Squat' }] }), card({ id: 'b', name: 'Amy', care: { missed: 2 } }), card({ id: 'c', name: 'Bo', care: { support: { at: now, state: 'pending' } } }), card({ id: 'd', name: 'Cy' }), card({ id: 'e', name: 'Di', care: { missed: 2, pain: ['hip'] } })];
let t = triage(cards, { now });
ok('one row per client with a reason; clients with none are left out', t.open.length === 4 && !t.open.some(r => r.id === 'd'));
ok('order: support, then care, then skips, then the cheer', t.open.map(r => r.id).join() === 'c,e,b,a', t.open.map(r => r.id).join());
ok('a row carries its top reason and the rest', t.open[1].top.rule === 'care' && t.open[1].more.map(r => r.rule).join() === 'missed');
ok('counts and the corner text', t.counts.open === 4 && t.counts.clients === 5 && t.counts.byRule.support === 1 && triageCount(t) === '4 to look at · 1 asked for support', triageCount(t));
ok('same top rule: more reasons first, then name', triage([card({ id: 'x', name: 'Bea', care: { missed: 2 } }), card({ id: 'y', name: 'Abe', care: { missed: 2 } }), card({ id: 'z', name: 'Zoe', care: { missed: 2 }, prs: [{ name: 'S' }] })], { now }).open.map(r => r.id).join() === 'z,y,x');
ok('empty input is an empty list, not an error', triage(null).open.length === 0 && triage([], {}).counts.open === 0 && triageCount(triage([])) === '');

// ---- done for today ----
const rowB = t.open.find(r => r.id === 'b'), done = { b: doneMark(rowB, now) };
t = triage(cards, { now, done });
ok('ticking a row off moves it to handled for today', t.handled.map(r => r.id).join() === 'b' && !t.open.some(r => r.id === 'b') && /3 to look at · 1 asked for support · 1 done today/.test(triageCount(t)), triageCount(t));
ok('…it is back the next morning', triage(cards, { now: now + D, done }).open.some(r => r.id === 'b'));
const worse = cards.map(c => (c.id === 'b' ? { ...c, care: { missed: 2, pain: ['knee'] } } : c));
ok('…and back the same day if something more urgent appears', triage(worse, { now, done }).open.some(r => r.id === 'b'));
const lesser = cards.map(c => (c.id === 'b' ? { ...c, prs: [{ name: 'S' }] } : c));
ok('…a less urgent new reason does not bring it back', triage(lesser, { now, done }).handled.some(r => r.id === 'b'));
ok('a support request can never be ticked off', doneMark(t.open.find(r => r.id === 'c'), now) === null && !isDone({ day: '2026-12-22', rank: 0 }, t.open.find(r => r.id === 'c'), now));
ok('old marks are pruned, today\'s kept, rubbish dropped', JSON.stringify(pruneDone({ a: { day: '2026-12-21', rank: 3 }, b: { day: '2026-12-22', rank: 5, extra: 1 }, c: null, d: { day: '2026-12-22' } }, now)) === JSON.stringify({ b: { day: '2026-12-22', rank: 5 } }));

// ---- the dashboard's own sample clients, through the real card and alert code ----
const raw = demoData(now), by = (rows, id) => rows.filter(r => r.client_id === id);
const demoCards = raw.profiles.map(p => clientCard(p, by(raw.sets, p.id), by(raw.opens, p.id), [], { now }));
const alerts = Object.fromEntries(raw.profiles.map(p => [p.id, alertsFor(p.perf, { now })]));
t = triage(demoCards, { now, alerts, waiting: { d4: { n: 1, topic: 'Pain or injury' } } });
const row = id => t.open.find(r => r.id === id);
ok('sample clients: Bilal first (handed message, sore knee, readiness, form, and his heavier squat to cheer)', t.open[0].id === 'd4' && t.open[0].reasons.map(r => r.rule).join() === 'handed,care,readiness,form,cheer', t.open[0]?.reasons.map(r => r.rule).join());
ok('…Omar for load and jump, Lena for check-ins, Jon to say hello', row('d2')?.reasons.map(r => r.rule).join() === 'load,jump' && row('d3')?.top.rule === 'checkin' && row('d6')?.top.rule === 'hello', [row('d2')?.reasons.map(r => r.rule).join(), row('d3')?.top.rule, row('d6')?.top.rule]);
ok('…every sample row quotes a number or a plain fact, and none uses a banned word', t.open.every(r => r.reasons.every(x => x.why && !banned.test(x.why))));

// ---- privacy: the module reads only what the dashboard already has ----
const src = fs.readFileSync(new URL('../js/coach-triage.js', import.meta.url), 'utf8');
ok('the module never touches storage, the network or the sync code', !/localStorage|fetch\(|sync\.js|XMLHttpRequest|indexedDB/.test(src));
ok('it reads no cycle, blood, Longevity or mood-detail field', !/cycle|blood|\blg\b|moodLog|journal/i.test(src.replace(/low mood/gi, '').replace(/moodLow/g, '')));

console.log(fail ? `coach-triage: ${fail} of ${pass + fail} FAILED` : `coach-triage: all ${pass} pass`); process.exit(fail ? 1 : 0);
