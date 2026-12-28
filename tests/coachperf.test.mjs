// Coach view of readiness, load, jumps and Combine (js/coachperf.js): alert rules with fixed numbers, the synced
// summary carries no free text, untrusted input is rebuilt, and programme assignments. Plus the sync call (fake server).
import * as P from '../js/coachperf.js';
import { Cloud, pushAll } from '../js/sync.js';
import { cleanProfile } from '../js/clean.js';
import { demoData } from '../js/dash.js';

let fail = 0, n = 0;
const check = (name, ok, extra = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const D = 864e5, NOW = new Date(2026, 11, 9, 12, 0).getTime(); // Wed 9 Dec 2026, noon
const key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ago = d => key(NOW - d * D);
const perf = o => P.cleanPerf({ at: ago(0), days: [], weeks: [], jumps: [], load: null, ...o });
const kinds = p => P.alertsFor(p, { now: NOW }).map(a => a.kind);

/* ---- 1. readiness well below their own usual, 3 days running ---- */
const usual = Array.from({ length: 10 }, (_, i) => ({ d: ago(13 - i), r: 70 })); // 10 days at 70, days 13..4 ago
const lowRun = [{ d: ago(2), r: 50 }, { d: ago(1), r: 54 }, { d: ago(0), r: 55 }];
let a = P.alertsFor(perf({ days: [...usual, ...lowRun] }), { now: NOW });
check('readiness 50, 54, 55 vs usual 70 three days running → alert', a.length === 1 && a[0].kind === 'readiness', JSON.stringify(a));
check('…and it says why, with the numbers and the threshold', /Readiness 50, 54, 55/.test(a[0]?.why) && /usual 70/.test(a[0]?.why) && /15\+ points below/.test(a[0]?.why), a[0]?.why);
check('one day only 14 below (56) → no alert', !kinds(perf({ days: [...usual, lowRun[0], lowRun[1], { d: ago(0), r: 56 }] })).includes('readiness'));
check('a gap in the run (no check-in yesterday) → no alert', !kinds(perf({ days: [...usual, { d: ago(3), r: 50 }, { d: ago(2), r: 50 }, { d: ago(0), r: 50 }] })).includes('readiness'));
check('run that ended 3 days ago → no alert (old news)', !kinds(perf({ days: [...usual.map(x => ({ ...x, d: ago(16 - usual.indexOf(x)) })), { d: ago(5), r: 40 }, { d: ago(4), r: 40 }, { d: ago(3), r: 40 }] })).includes('readiness'));
check('fewer than 7 days of baseline → no alert', !kinds(perf({ days: [...usual.slice(-6), ...lowRun] })).includes('readiness'));

/* ---- 2. load spike ---- */
a = P.alertsFor(perf({ load: { week: 1600, chronic: 1000, acwr: 1.6 } }), { now: NOW });
check('acute:chronic 1.6 → load alert with both loads and the ratio', a.length === 1 && a[0].kind === 'load' && /1,600 training points/.test(a[0].why) && /usual 1,000/.test(a[0].why) && /1\.60/.test(a[0].why) && /above ×1\.3/.test(a[0].why) && /change in load/i.test(a[0].why) && !/injur|risk/i.test(a[0].why), JSON.stringify(a)); // 23 Dec 2026 (build 2), deliberate: shown as ×1.3, named a change in load, never injury or risk
// 23 Dec 2026, deliberate: the coach alert now uses the app's ONE load threshold (js/loadone.js SPIKE, 1.3; was 1.5), the
// stricter of the three the app had. The boundary case moves with it.
check('exactly 1.3 → no alert', !kinds(perf({ load: { week: 1300, chronic: 1000, acwr: 1.3 } })).includes('load'));
check('1.5 → alert (was the old boundary)', kinds(perf({ load: { week: 1500, chronic: 1000, acwr: 1.5 } })).includes('load'));
check('no ratio yet (under 3 weeks of history) → no alert', !kinds(perf({ load: { week: 900, chronic: 10, acwr: null } })).includes('load'));

/* ---- 3. jump height vs their own last 3 ---- */
const J = cms => cms.map(([d, cm]) => ({ d: ago(d), cm }));
a = P.alertsFor(perf({ jumps: J([[20, 40], [14, 42], [7, 41], [1, 36]]) }), { now: NOW });
check('36 cm vs 41 cm average of the 3 before (12% lower) → jump alert', a.length === 1 && a[0].kind === 'jump' && /36\.0 cm/.test(a[0].why) && /41\.0 cm/.test(a[0].why) && /12% lower/.test(a[0].why) && /alert at 10%/.test(a[0].why), JSON.stringify(a));
check('37 cm (9.8% lower) → no alert', !kinds(perf({ jumps: J([[20, 40], [14, 42], [7, 41], [1, 37]]) })).includes('jump'));
check('only the 3 just before count (an old high jump is ignored)', !kinds(perf({ jumps: J([[30, 60], [20, 40], [14, 40], [7, 40], [1, 37]]) })).includes('jump'));
check('a drop measured 3 weeks ago → no alert', !kinds(perf({ jumps: J([[40, 40], [35, 42], [30, 41], [21, 30]]) })).includes('jump'));
check('fewer than 4 jumps → no alert', !kinds(perf({ jumps: J([[14, 42], [7, 41], [1, 30]]) })).includes('jump'));

/* ---- 4. missed check-ins ---- */
const habit = Array.from({ length: 10 }, (_, i) => ({ d: ago(14 - i), r: 70 })); // daily until 5 days ago
a = P.alertsFor(perf({ days: habit }), { now: NOW });
check('checked in 10 days running, then nothing for 5 → "Morning check-ins stopped"', a.some(x => x.kind === 'checkin' && /No morning check-in for 5 days/.test(x.why) && /They did 10/.test(x.why)), JSON.stringify(a));
check('occasional check-ins (3 in 2 weeks), then a gap → no alert', !kinds(perf({ days: [{ d: ago(12), r: 70 }, { d: ago(9), r: 70 }, { d: ago(6), r: 70 }] })).includes('checkin'));
check('weekly check-in due 4 days ago → "Weekly check-in missed, 4 days ago"', P.alertsFor(perf({ weekly: { due: ago(4) } }), { now: NOW }).some(x => /4 days ago/.test(x.why)));
check('weekly check-in due yesterday → no alert yet', !kinds(perf({ weekly: { due: ago(1) } })).includes('checkin'));

/* ---- wording rules on every alert ---- */
const every = P.alertsFor(perf({ days: [...usual, ...lowRun], load: { week: 1600, chronic: 1000, acwr: 1.6 }, jumps: J([[20, 40], [14, 42], [7, 41], [1, 36]]), weekly: { due: ago(4) } }), { now: NOW });
check('all four alert kinds can fire together', ['readiness', 'load', 'jump', 'checkin'].every(k => every.some(x => x.kind === k)), JSON.stringify(every.map(x => x.kind)));
check('no alert diagnoses, names a cause or promises anything', every.every(x => !/diagnos|injur|overtrain|caus|risk|fatigue|accurate|validated|cure|treat|prevent/i.test(x.title + x.why)), every.map(x => x.why).join(' | '));

/* ---- the client's summary: numbers, dates and fixed ids only ---- */
const S = {
  profile: { name: 'Sara Ahmed', notes: 'secret' },
  readiness: Array.from({ length: 20 }, (_, i) => ({ at: NOW - (19 - i) * D - 3600e3, sleepH: 7, sleepQ: 3, fatigue: 3, stress: i % 3 + 2, soreness: 2, feel: 'ok', note: 'felt awful, argued with my boss' })),
  loads: Array.from({ length: 25 }, (_, i) => ({ at: NOW - i * D, rpe: 6, minutes: i < 7 ? 90 : 45, note: 'free text' })),
  jumps: [{ at: NOW - 9 * D, cm: 38.04, fps: 240, quality: 0.9 }, { at: NOW - 2 * D, cm: 39.11 }],
  combine: { sport: 'football', role: 'st', sex: 'm', age: 24, results: { cmj: { value: 39.1, at: NOW - 2 * D, note: 'windy' }, hops: { value: 2.1, at: NOW - 3 * D } } },
  food: { weights: [{ at: NOW - 10 * D, kg: 80 }], adapt: {} },
};
const sum = P.perfSummary(S, NOW);
const strings = []; (function walk(v, k) { if (typeof v === 'string') strings.push([k, v]); else if (v && typeof v === 'object') for (const [kk, vv] of Object.entries(v)) walk(vv, kk); })(sum, '');
const SAFE = /^(\d{4}-\d{2}-\d{2}|[A-Za-z][A-Za-z0-9_-]{0,39})$/;
check('summary has today\'s readiness and its four contributors', sum.today && Number.isFinite(sum.today.r) && ['sq', 'fa', 'st', 'so'].every(k => Number.isInteger(sum.today[k])) && sum.today.sh === 7, JSON.stringify(sum.today));
check('6 weekly loads with a ratio once 3 weeks exist', sum.weeks.length === 6 && sum.load.acwr > 1.5 && sum.weeks.at(-1).acwr === sum.load.acwr, JSON.stringify(sum.load));
check('jumps rounded to 0.1 cm, no camera details', sum.jumps.length === 2 && sum.jumps[1].cm === 39.1 && !('fps' in sum.jumps[0]));
check('Combine scores by test id with the limiter', sum.combine?.sport === 'football' && sum.combine.scores.some(s => s.t === 'cmj' && s.v === 39.1 && Number.isFinite(s.s)));
check('weekly check-in due date included', /^\d{4}-\d{2}-\d{2}$/.test(sum.weekly?.due || ''));
check('sync payload has no free text: every string is a date or a fixed id', strings.length > 0 && strings.every(([, v]) => SAFE.test(v)), JSON.stringify(strings.filter(([, v]) => !SAFE.test(v))));
check('…and none of the client\'s notes, names or feelings', !/secret|boss|awful|free text|windy|Sara|ok\b/.test(JSON.stringify(sum)), JSON.stringify(sum).slice(0, 200));
check('nothing to send → null', P.perfSummary({ profile: {} }, NOW) === null);

/* ---- coach side: untrusted input is rebuilt ---- */
const evil = P.cleanPerf({ at: '<script>', days: [{ d: ago(0), r: 999, sq: 'x', note: 'hi' }, { d: 'bad' }], load: { week: -5, acwr: 'NaN' }, jumps: [{ d: ago(1), cm: 39, x: '<img>' }], combine: { sport: '<b>', scores: [] }, extra: 'drop me' });
check('cleanPerf: bad dates, out-of-range numbers and unknown fields are dropped', evil.at === null && evil.days.length === 1 && evil.days[0].r === null && evil.days[0].sq === null && !('note' in evil.days[0]) && evil.load.week === null && evil.load.acwr === null && !('x' in evil.jumps[0]) && evil.combine === null && !('extra' in evil), JSON.stringify(evil));
check('cleanProfile runs it on the synced profile', cleanProfile({ id: 'u', name: 'A', perf: { days: [{ d: ago(0), r: 50, x: 1 }] } }).perf.days[0].x === undefined);
check('chips: "Ready 55", "Load ×1.60" (flagged), latest jump', JSON.stringify(P.perfChips(perf({ days: [{ d: ago(0), r: 55 }], load: { acwr: 1.6 }, jumps: J([[1, 36]]) }), NOW).map(c => c.text)) === '["Ready 55","Load ×1.60","Jump 36.0 cm"]');

/* ---- demo clients show every alert kind ---- */
const demo = demoData(Date.now()).profiles.map(cleanProfile), dk = demo.flatMap(p => P.alertsFor(p.perf));
check('demo: sample clients carry the new numbers and all four alert kinds', ['readiness', 'load', 'jump', 'checkin'].every(k => dk.some(x => x.kind === k)) && demo.filter(p => p.perf).length >= 4, JSON.stringify(dk.map(x => x.kind)));

/* ---- programmes QK assigns ---- */
check('gym and sport programme ids are valid; made-up ones are not', P.validProgramId('gluteLab') === 'gluteLab' && P.validProgramId('ath-cricket-spin-pre') && !P.validProgramId('ath-cricket-spin-xx') && !P.validProgramId('ath-cricket-goalie-pre') && !P.validProgramId('drop table'));
check('label reads like a person would say it', P.programLabel('ath-cricket-spin-pre') === 'Cricket: Spin bowler · Pre-season' && P.programLabel('gluteLab') === 'Glute Lab');
const as = { program_id: 'gluteLab', note: 'x'.repeat(500), assigned_at: '2026-12-09T08:00:00Z', accepted_at: null };
check('assignment cleaned (note capped at 200)', P.cleanAssign(as)?.note.length === 200 && P.cleanAssign({ program_id: 'nope', assigned_at: '2026-12-09T08:00:00Z' }) === null);
check('pending until accepted, put aside, or already on it', P.assignPending(as, {})?.id === 'gluteLab' && !P.assignPending({ ...as, accepted_at: '2026-12-09T09:00:00Z' }, {}) && !P.assignPending(as, { coachProgram: { at: as.assigned_at, later: true } }) && !P.assignPending(as, { program: { id: 'gluteLab' } }) && !!P.assignPending(as, { coachProgram: { at: '2026-12-01T00:00:00Z', later: true } }));

/* ---- sync: perf goes on the client's own profile; programme calls ---- */
const calls = [];
const reply = (status, body) => ({ ok: status < 400, status, text: async () => (body == null ? '' : JSON.stringify(body)) });
const fetch = async (url, o) => { const u = new URL(url); calls.push({ path: u.pathname + u.search, method: o.method, body: o.body ? JSON.parse(o.body) : null }); if (u.pathname === '/rest/v1/coach_programs' && o.method === 'GET') return reply(200, [{ program_id: 'gluteLab', note: 'Go', assigned_at: '2026-12-09T08:00:00Z', accepted_at: null }]); if (u.pathname === '/rest/v1/rpc/accept_program') return reply(200, 'gluteLab'); return reply(o.method === 'GET' ? 200 : 204, o.method === 'GET' ? [] : null); };
const cl = new Cloud({ url: 'https://x.supabase.co', anonKey: 'anon', fetch, session: { access_token: 'A', refresh_token: 'R', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u1' } } });
// 22 Dec 2026: for this upload the same 20 check-ins are moved to end at the real clock. pushAll (js/sync.js) takes no
// clock, and the summary it sends keeps only recent days counted from the real one; ending on 9 Dec 2026 (NOW above)
// they would have aged out within weeks and "perf.days.length > 0" would have failed.
const shift = Date.now() - NOW;
await pushAll(cl, { ...S, readiness: S.readiness.map(c => ({ ...c, at: c.at + shift })), sessions: [], checkins: [] });
const pc = calls.find(c => c.method === 'PATCH' && c.path.startsWith('/rest/v1/profiles?id=eq.u1') && c.body?.perf);
check('pushAll writes perf to the client\'s own profile', !!pc && pc.body.perf.days.length > 0, calls.map(c => c.path).join(' '));
check('coachProgram() reads my row; acceptProgram() calls the RPC', (await cl.coachProgram()).program_id === 'gluteLab' && (await cl.acceptProgram()) === 'gluteLab' && calls.some(c => c.path === '/rest/v1/rpc/accept_program' && c.method === 'POST'));
calls.length = 0; await cl.setProgram('c9', 'gluteLab', 'Hips first');
check('coach setProgram upserts one row for the client, acceptance reset', calls[0].path === '/rest/v1/coach_programs?on_conflict=client_id' && calls[0].body[0].client_id === 'c9' && calls[0].body[0].coach_id === 'u1' && calls[0].body[0].accepted_at === null);

// 27 Dec 2026: a programme the coach writes. Everything a server row holds is untrusted.
{ const id = P.newOwnId(NOW), good = { name: 'Strength 1', plan: [{ name: 'Lower', items: [['squat', 5, '5', 150]] }, { name: 'Empty', items: [] }] }, at = new Date(NOW).toISOString();
  const row = P.cleanAssign({ program_id: id, plan: good, note: 'Go', assigned_at: at });
  check('own programme: read back whole, an empty day dropped', row?.own?.name === 'Strength 1' && row.own.plan.length === 1 && row.own.plan[0].items[0].join() === 'squat,5,5,150' && row.own.custom === true, JSON.stringify(row));
  check('own programme: the id fits the database rule', /^[A-Za-z][A-Za-z0-9_-]{0,59}$/.test(id));
  const bad = (d, i = id) => P.cleanAssign({ program_id: i, assigned_at: at, plan: d }) === null;
  check('own programme: refused with an unknown exercise, wild sets, odd reps, no name or no days', bad({ ...good, plan: [{ name: 'x', items: [['constructor', 3, '8', 60]] }] }) && bad({ ...good, plan: [{ name: 'x', items: [['squat', 99, '8', 60]] }] }) && bad({ ...good, plan: [{ name: 'x', items: [['squat', 3, 'lots', 60]] }] }) && bad({ ...good, name: ' ' }) && bad({ ...good, plan: [] }) && bad(null) && bad({ ...good, plan: [{ name: 'x', items: ['squat'] }] }));
  check('own programme: too many days or a made-up id are refused', bad({ ...good, plan: Array.from({ length: 8 }, () => good.plan[0]) }) && bad(good, 'coach-<b>'));
  const odd = P.cleanAssign({ program_id: id, assigned_at: at, plan: { ...good, name: '<img src=x>Hi', evil: 1, plan: [{ name: 'A', items: [['squat', 3, '8', 1e9, 'note', 'grp']], extra: 2 }] } }).own;
  check('own programme: markup, extra fields and huge rests do not come through', !/[<>]/.test(odd.name) && !('evil' in odd) && !('extra' in odd.plan[0]) && odd.plan[0].items[0].length === 4 && odd.plan[0].items[0][3] === 600, JSON.stringify(odd));
  check('own programme: offered until started or put aside', P.assignPending({ program_id: id, plan: good, assigned_at: at }, {})?.own && !P.assignPending({ program_id: id, plan: good, assigned_at: at }, { coachProgram: { at, later: true } }));
  const old = new Cloud({ url: 'https://x', anonKey: 'k' }, { access_token: 't', user: { id: 'u1' } }); const seen = [];
  old.upsert = async (t, rows) => { seen.push(rows[0]); if ('plan' in rows[0]) { const e = new Error('no column'); e.status = 400; throw e; } };
  await old.setProgram('c9', 'gluteLab'); let threw = false; try { await old.setProgram('c9', id, '', row.own); } catch { threw = true; }
  check('a server without the plan column: the app\'s own programmes still go; a written one says it could not send', seen.length === 3 && !('plan' in seen[1]) && threw, JSON.stringify(seen.map(x => Object.keys(x)))); }

console.log(fail ? `\n${fail} of ${n} FAILED` : `\nall ${n} coachperf checks passed`);
process.exit(fail ? 1 : 0);
