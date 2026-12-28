// Audit J18 and J19 (26 Dec 2026), the coach screen's side: the join date and qualifying weeks decide eligibility, and
// both published tie-breaks reach the choice. A figure nobody sent is "not known", never zero, and is left to QK.
// The server's side of J17 and J18 is tests/lf-coach-rank.pglite.mjs. Invented members only.
// Run: node tests/lf-coach-awards.test.mjs   (TZ=Asia/Dubai and TZ=Asia/Karachi)
import * as C from '../js/coach-extra.js';
import { proposeAwards } from '../js/awards.js';
import { cleanProfile } from '../js/clean.js';
import { planUploads, markSent } from '../js/scoresync.js';

let fails = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass && got !== undefined ? '  — ' + JSON.stringify(got)?.slice(0, 500) : ''}`); };
const now = Date.parse('2027-01-05T12:00:00+05:00'); Date.now = () => now;
const els = {}, el = k => (els[k] ||= { dataset: {}, value: '', innerHTML: '', textContent: '', hidden: false, closest: () => null, scrollIntoView() {}, addEventListener() {}, dispatchEvent() {} });
globalThis.document = { querySelector: el, querySelectorAll: () => [], addEventListener() {} };
const WEEKS = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'];
let scores = [], joins = [], tz = 'Asia/Dubai';
const people = ['Alpha', 'Bravo', 'Charlie'].map((name, i) => cleanProfile({ id: 'id' + i, role: 'client', name: `${name} Example`, board_opt_in: true, board_hidden: false }));
C.initCoachExtra({ toast() {}, state: { demo: false, raw: { profiles: people, sets: [] }, cards: [] }, cloud: { uid: 'c', scores: async () => scores, rewards: async () => [], prizeOffers: async () => null, me: async () => ({ community_tz: tz }), boardMembers: async () => joins } });
const wk = (i, pts, plan = null) => pts.map((score, j) => ({ client_id: 'id' + i, week: WEEKS[j], score, parts: plan?.[j] ? { planDone: plan[j][0], planOf: plan[j][1] } : {} })).filter(r => r.score != null);
const screen = async (s, j = {}) => { scores = s.flat(); joins = people.map((p, i) => ({ client_id: p.id, display: 'named', joined_at: j[i] || '2026-10-01T08:00:00Z' })); await C.loadBoard(); return el('#cbAwards').innerHTML; };
const first = (h, i) => h.includes(`data-award="id${i}" data-place="1">Confirm`);

let h = await screen([wk(0, [50, 50, 50, 50, 50]), wk(1, [100, 100, 50, 0, 0])]);
ok('equal averages: more weeks with points comes first', first(h, 0) && !h.includes('Tie on'), h);
h = await screen([wk(0, [70, 70, 70, 70, 70], Array(5).fill([2, 4])), wk(1, [70, 70, 70, 70, 70], Array(5).fill([3, 4]))]);
ok('equal averages and weeks: the larger share of planned training comes first', first(h, 1) && !h.includes('Tie on'), h);
h = await screen([wk(0, [70, 70, 70, 70, 70], [[2, 4], [2, 4], null, [2, 4], [2, 4]]), wk(1, [70, 70, 70, 70, 70], Array(5).fill([3, 4]))]);
ok('one share is missing: a tie, said plainly, left to the coach', h.includes('Tie on 70') && /Alpha Example not known, Bravo Example 75%/.test(h) && /A figure is missing/.test(h) && !h.includes('>Confirm'), h);
h = await screen([wk(0, [70, 70, 70, 70, 70], Array(5).fill([3, 4])), wk(1, [70, 70, 70, 70, 70], Array(5).fill([3, 4]))]);
ok('a genuine tie: level on everything, left to the coach', h.includes('Tie on 70') && /They are level on all of these/.test(h), h);

// Eligibility: the board month of December 2026 ends on Monday 4 January 2027; 14 days before is 21 December.
const two = [wk(0, [null, null, null, 60, 60]), wk(1, [40, 40, 40, 40, 40])];
h = await screen(two, { 0: '2026-12-21T19:59:00Z' }); ok('joined 14 days before the end (23:59 on the 21st in Dubai): eligible', first(h, 0), h);
h = await screen(two, { 0: '2026-12-21T20:00:00Z' }); ok('joined 13 days before (00:00 on the 22nd): not eligible', !h.includes('data-award="id0"') && /Joined less than 14 days/.test(h), h);
tz = 'Asia/Karachi'; h = await screen(two, { 0: '2026-12-21T19:30:00Z' }); ok('the same evening is already the 22nd in a Karachi community: not eligible', !h.includes('data-award="id0"'), h); tz = 'Asia/Dubai';
h = await screen([wk(0, [null, null, null, null, 90]), two[1]], { 0: '2026-12-01T08:00:00Z' }); ok('joined in time but first scored in the last week: one week is not enough', !h.includes('data-award="id0"') && /fewer than 2 weeks/.test(h), h);
h = await screen([wk(0, [90, 90, 90, 60, 60]), two[1]], { 0: '2026-12-15T08:00:00Z' });
ok('rejoined: only the weeks since the present join count', />70</.test(h.split('Alpha')[1].slice(0, 80)) && first(h, 0), h);

// The pure rule, and the figure the phone sends.
const m = { a: { optedIn: true, joinedKey: '2026-11-01', activeWeeks: 5 }, b: { optedIn: true, joinedKey: '2026-11-01', activeWeeks: 5 }, c: { optedIn: true, joinedKey: '2026-11-01', activeWeeks: 5 } };
const p = rows => proposeAwards(rows, m, 'LM2026-12').slots;
let s = p([{ client_id: 'a', score: 70, weeks: 5, planShare: 0 }, { client_id: 'b', score: 70, weeks: 5 }]);
ok('a known 0% and an unknown share are not ordered', s[0].state === 'tie' && s[0].unknown === 'planShare', s);
s = p([{ client_id: 'a', score: 70, weeks: 5 }, { client_id: 'b', score: 70, weeks: 4, planShare: 1 }, { client_id: 'c', score: 80 }]);
ok('a missing figure matters only where it would decide', s.map(x => x.client_id).join() === 'c,a,b', s);
ok('nobody eligible: no places, no error', p([]).length === 0);
const S = { profile: {}, plan: { days: [1, 3, 5] }, sessions: [{ ex: 'squat', reps: 5, at: now - 36e5 }] };
const row = planUploads(S, { now, uid: 'u' }).rows[0];
ok('the upload carries planned training done, beside the points', row.parts.planDone === 1 && row.parts.planOf === 3 && row.parts.train === 10, row);
ok('and is not sent again when nothing changed', planUploads(S, { now, uid: 'u', sent: markSent({}, [row]) }).rows.length === 0);
ok('a week sent before this version is left alone', planUploads(S, { now, uid: 'u', sent: { [row.week]: { score: row.score, rev: 1 } } }).rows.length === 0);
ok('no weeks, or a week without the figure: not known', C.planShare([]) === null && C.planShare([{ parts: { planDone: 1, planOf: 2 } }, { parts: {} }]) === null && C.planShare([{ parts: { planDone: 1, planOf: 2 } }, { parts: { planDone: 2, planOf: 2 } }]) === 0.75);
console.log(`\nlf-coach-awards: ${n - fails} PASS, ${fails} FAIL`); process.exitCode = fails ? 1 : 0;
