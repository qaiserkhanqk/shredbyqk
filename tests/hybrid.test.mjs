// Hybrid athlete week: running + gym or running + sport. Run: node tests/hybrid.test.mjs
import * as H from '../js/hybrid.js';
import * as A from '../js/run-adapter.js';
import { SPORTS } from '../js/athletes.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const all = w => w.days.flatMap(d => d.items);
const dayOf = (w, pred) => w.days.findIndex(d => d.items.some(pred));

// Every combination keeps the rules.
for (const run of A.RUN_GOALS.map(g => g.id)) for (const gym of H.GYM_GOALS.map(g => g.id)) for (const pr of ['run', 'balanced', 'strength']) for (const [rd, gd] of [[3, 2], [4, 3], [5, 2]]) for (const week of [1, 2, 4]) {
  const w = H.hybridWeek({ run: { goal: run, days: rd }, side: { kind: 'gym', goal: gym, days: gd }, priority: pr, week });
  const v = H.violations(w);
  if (v.length) check(`rules kept: ${run} ${rd} runs + ${gym} ${gd} gym, ${pr} first, week ${week}`, false, v.join('; '));
}
check('every run + gym combination (189 weeks) keeps all the rules', fails === 0);

const w = H.hybridWeek({ run: { goal: 'marathon', days: 4 }, side: { kind: 'gym', goal: 'strength', days: 3 }, priority: 'run', week: 2 });
const long = dayOf(w, s => s.type === 'long');
check('long run on Saturday by default', long === 5);
check('no heavy legs the day before the long run', !w.days[long - 1].items.some(s => s.legs === 'heavy' && s.kind === 'gym'));
check('rest day after the long run, with its reason', w.days[6].items.length === 0 && /Rest after the long run/.test(w.days[6].why[0]));
const pair = w.days.find(d => d.items.some(s => s.kind === 'run' && s.hard) && d.items.some(s => s.kind === 'gym' && s.legs === 'heavy'));
check('hard run and heavy legs share a day, run in the morning, legs in the evening (running first)', pair && pair.items[0].kind === 'run' && pair.items[0].slot === 'am' && pair.items[1].slot === 'pm' && /6 hours/.test(pair.why.join()));
// Section 4 of QK's complete brief (13 Dec 2026): no doubles until deliberately enabled on named dates. Six sessions
// on six free dates now stay apart; the morning/evening pairing is checked with a double allowed on Tuesday and five days.
const ws = H.hybridWeek({ run: { goal: 'k5', days: 3 }, side: { kind: 'gym', goal: 'muscle', days: 3 }, priority: 'strength', week: 2, prefs: { activeDays: 5, doubles: [1] } });
const ps = ws.days.find(d => d.items.some(s => s.kind === 'gym' && s.legs === 'heavy') && d.items.some(s => s.kind === 'run' && s.hard));
check('strength first: the lift is in the morning and the run later', ps && ps.items[0].kind === 'gym' && ps.items[0].slot === 'am' && /strength is your priority/.test(ps.why.join()));
check('running first allows only 1 heavy-leg gym day', H.gymSessions('strength', 3, { priority: 'run' }).filter(s => s.legs === 'heavy').length <= 1);
check('the gym side never includes the programme\'s own run days', all(H.hybridWeek({ run: { goal: 'half', days: 4 }, side: { kind: 'gym', goal: 'general', days: 3 } })).filter(s => s.kind === 'gym').every(s => !/^Run/.test(s.title)));
check('every day with sessions says why', w.days.every(d => !d.items.length || d.why.length > 0));
check('hard days are never back to back', w.days.every((d, i) => i === 6 || !(d.items.some(s => s.hard) && w.days[i + 1].items.some(s => s.hard))));
check('no more than 4 hard days a week', w.hardDays <= 4);

// Deload aligned for both sides
const dl = H.hybridWeek({ run: { goal: 'half', days: 4 }, side: { kind: 'gym', goal: 'strength', days: 3 }, week: 4 });
check('week 4 is a lighter week for running AND the gym', dl.deload && dl.kind === 'easy week' && all(dl).filter(s => s.kind === 'gym').every(s => !s.hard && /Lighter week/.test(s.detail)));
const tp = H.hybridWeek({ run: { goal: 'k5', days: 4 }, side: { kind: 'gym', goal: 'strength', days: 4 }, week: 8 });
check('taper: at most 2 gym sessions and no heavy legs', tp.taper && all(tp).filter(s => s.kind === 'gym').length <= 2 && all(tp).every(s => s.kind !== 'gym' || s.legs !== 'heavy'));

// Sport
const sw = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'sport', sport: SPORTS.find(s => s.id === 'football'), practiceDays: [1, 3], matchDay: 5 }, week: 2 });
check('sport: match and practices sit on the team\'s days', sw.days[5].items.some(s => s.type === 'match') && sw.days[1].items.some(s => s.type === 'practice') && sw.days[3].items.some(s => s.type === 'practice'));
check('sport: no long run the day after or before the match', ![4, 6].some(d => sw.days[d].items.some(s => s.type === 'long')));
check('sport: no hard run the day after the match', !sw.days[6].items.some(s => s.kind === 'run' && s.hard));
check('sport: rules kept, no heavy legs in the 2 days before the match', H.violations(sw, { matchDay: 5 }).length === 0, H.violations(sw, { matchDay: 5 }).join());
check('sport: at most 3 hard days in a match week', sw.hardDays <= 3);
for (const sp of SPORTS.slice(0, 6)) for (const md of [5, 6, 2]) { const x = H.hybridWeek({ run: { goal: 'general', days: 3 }, side: { kind: 'sport', sport: sp, practiceDays: [(md + 3) % 7, (md + 5) % 7], matchDay: md } }); const v = H.violations(x, { matchDay: md }); if (v.length) check(`sport ${sp.id} match day ${md}`, false, v.join()); }

// Speed and Hyrox-style
const sp = H.hybridWeek({ run: { goal: 'speed', days: 3 }, side: { kind: 'gym', goal: 'strength', days: 2 }, priority: 'strength', week: 2 });
check('speed: two sprint sessions with long rests and a stop rule', all(sp).filter(s => s.type === 'sprint').length === 2 && all(sp).some(s => /3–5 min rest/.test(s.detail)) && all(sp).some(s => /3%/.test(s.detail)));
check('speed: no sprinting the day after heavy legs', sp.days.every((d, i) => i === 0 || !d.items.some(s => s.type === 'sprint') || !sp.days[i - 1].items.some(s => s.legs === 'heavy' && s.kind === 'gym')));
const hx = H.hybridWeek({ run: { goal: 'hyrox', days: 4 }, side: { kind: 'gym', goal: 'general', days: 3 }, week: 6 });
check('Hyrox-style: one race-practice session (1 km + station rounds)', all(hx).filter(s => s.type === 'hyrox').length === 1 && /station/.test(all(hx).find(s => s.type === 'hyrox').detail));
check('no trademark name or promised outcome in session text', (t => !/HYROX/.test(t) && !/guarantee|will make you|prevents?|cures?/i.test(t))(JSON.stringify([w, sw, sp, hx].map(x => x.days.map(d => [d.why, d.items.map(s => [s.title, s.detail])])))) );

// Readiness
const tue = dayOf(w, s => s.hard && s.kind === 'run');
const adj = H.adjustDay(w, tue, 'adjust');
check('readiness "adjust": today\'s hard work is trimmed, nothing moves', adj.week.days[tue].items.every(s => !s.hard || /lighter/.test(s.title)) && /lighter/.test(adj.note));
const rec = H.adjustDay(w, tue, 'recover');
check('readiness "recover": hard work moves or is dropped, today is easy, rules still kept', !rec.week.days[tue].items.some(s => s.hard) && rec.week.days[tue].items.some(s => s.type === 'recovery') && H.violations(rec.week).length === 0, H.violations(rec.week).join());
check('readiness "go" changes nothing', H.adjustDay(w, tue, 'go').week === w);

// Adapter
check('adapter: every run goal gives sessions in one shape', A.RUN_GOALS.every(g => { const r = A.runWeek(g.id, { days: 3, week: 1 }); return r.sessions.length >= 2 && r.sessions.every(s => typeof s.hard === 'boolean' && s.title); }));
check('adapter: 2 runs a week works', A.runWeek('k10', { days: 2, week: 1 }).sessions.length === 2);

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
