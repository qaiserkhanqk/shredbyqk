// One leaderboard for everyone in the app: Home's card and the phone's side (js/homeboard.js, js/appboard.js, js/board-ui.js;
// QK, 1 Jan 2027). Made-up people, a made-up server. node tests/homeboard.test.mjs
import assert from 'node:assert/strict';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const el = () => ({ addEventListener() {}, classList: { toggle() {} }, dataset: {} });
globalThis.document = { querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, documentElement: { dataset: { homesimple: '1' } } };
const { boardCard, topRows } = await import('../js/homeboard.js'), A = await import('../js/appboard.js'), B = await import('../js/board-ui.js');
const st = (state, week = {}) => ({ state, week: { points: 31, rank: null, ...week } });
const rows = [[1, 'Sana', 88], [2, 'Bilal', 74], [3, 'Omar', 67], [4, 'Hina', 65], [5, 'Zara', 61, true]].map(([rank, name, score, me]) => ({ rank, name, score, me: !!me, players: 5 }));
for (const s of ['signin', 'private', 'joined']) { const h = boardCard(st(s), rows); ok(!/#\d/.test(h) && !/Sana/.test(h) && /<b>31<\/b>/.test(h), `${s}: her own points, no rank`); ok(/data-hb="join"/.test(h) === (s !== 'joined') && !/coach/i.test(h), `${s}: joining never needs a coach`); }
ok(!/#4/.test(boardCard(st('private', { rank: 4 }))), 'left: an old rank stays hidden');
ok(boardCard({ hidden: true }) === '' && boardCard(null) === '', 'competition hidden: nothing');
const r = st('joined', { points: 61, rank: 5, players: 5, gap: '4 points behind #4.' });
ok(/#5/.test(boardCard(r)) && /4 points behind #4/.test(boardCard(r, rows)), 'a real rank, and the gap');
ok(topRows(rows).map(x => x.rank).join() === '1,2,3,5' && !topRows(null).length, 'top three and the member'); ok(!/<img/.test(boardCard(r, [{ rank: 1, name: '<img src=x>', score: 9 }])), 'names are escaped');
// Names and ages.
ok(A.isAdult({ age: 30 }) && A.isAdult({ ageBand: '18+' }) && !A.isAdult({ age: 16 }) && !A.isAdult({}) && !A.isAdult({ age: 30, ageBand: 'under18' }), 'only a known adult may show a name');
for (const x of ['a', 'call 0501234567', 'site.com', 'Coach', '<b>x</b>', 'me@x.com', '']) ok(A.nameProblem(x), `name refused: ${x}`); for (const x of ['Sana', 'بلال', 'Omar K.', 'Zoë-2']) ok(!A.nameProblem(x), `name fine: ${x}`);
// The choice and the sync. No coach anywhere.
const now = Date.now(), calls = []; let answer = 'joined', fail = null;
const cloud = { uid: 'u1', signedIn: true, appBoardChoose: async x => { calls.push(x); if (fail) throw Object.assign(new Error('x'), { status: fail }); return answer; }, appBoard: async p => { calls.push(p); return rows.map(x => ({ ...x, period: p })); }, upsert: async (t, rs) => { calls.push([t, rs]); } };
const fresh = (p = {}) => ({ profile: { age: 30, ...p }, prefs: {}, cloud: {}, sessions: [], food: { log: [] }, readiness: [] });
let S = fresh({ compConsent: 'named', compConsentVia: 'choice' }); ok(!A.joined(S, 'u1') && await A.syncBoard(cloud, S) === '' && !calls.length, 'a yes to a coach\'s board is not a yes here; nothing is sent without a choice');
ok(A.standing(S, { points: 9 }).state === 'signin' && A.standing(S, { uid: 'u1' }).state === 'private', 'signed out, then signed in');
A.choose(S, 'named', { name: ' Zara  K ', uid: null, now }); ok(await A.syncBoard(cloud, S) === '' && calls[0].name === 'Zara K' && calls[0].adult === true && S.profile.appBoard.sent && S.profile.appBoard.uid === 'u1', 'joined with the name she typed');
ok(calls.every(c => !Array.isArray(c) || (c[0] === 'scores' && c[1].every(x => !('parts' in x)))), 'only the weekly score is sent, never what it is made of');
ok(!A.joined(S, 'u2'), 'another account on this phone is not joined by it');
A.keepRank(S, rows, { uid: 'u1' }); let s1 = A.standing(S, { uid: 'u1', points: 61 }); ok(s1.week.rank === 5 && s1.week.players === 5 && /behind #4/.test(s1.week.gap), 'her place'); ok(A.standing(S, { uid: 'u1', now: now + 8 * 864e5 }).week.rank === null && A.standing(S, { uid: 'u2' }).week.rank === null, 'never last week\'s place, never another account\'s');
A.choose(S, 'private', { uid: 'u1' }); ok(!A.joined(S, 'u1') && S.appRank === null, 'leaving holds at once'); answer = 'left'; await A.syncBoard(cloud, S); ok(S.profile.appBoard.sent && calls.at(-1).state === 'private', 'and the server is told');
S = fresh({ age: 15 }); A.choose(S, 'named', { name: 'Kid', uid: 'u1' }); ok(S.profile.appBoard.state === 'anonymous' && !S.profile.appBoard.name, 'under 18: Anonymous, whatever was asked');
S = fresh(); A.choose(S, 'named', { name: 'Zara', uid: 'u1' }); answer = 'stale'; ok(await A.syncBoard(cloud, S) === 'changed' && !A.joined(S, 'u1'), 'a later leave on another phone wins');
A.choose(S, 'named', { name: 'Zara', uid: 'u1' }); fail = 404; ok(await A.syncBoard(cloud, S) === 'off' && !S.profile.appBoard.sent, 'no board on the server yet: the choice waits'); fail = 500; await assert.rejects(A.syncBoard(cloud, S)); ok(!S.profile.appBoard.sent, 'a failed try is not counted as sent'); fail = null; answer = 'joined';
// The quiet refresh for Home.
await A.syncBoard(cloud, S); let saved = 0, who = cloud; B.initBoard({ S, persist: () => { saved++; }, toast() {}, cloud: () => who }); calls.length = 0;
ok(await B.refreshHome() && calls.length === 1 && saved === 1 && B.homeRows().length === 5 && B.appStanding(61).week.rank === 5, 'asked once, kept, and what Home reads'); ok(!(await B.refreshHome()) && calls.length === 1, 'not again within 30 minutes');
who = { ...cloud, uid: 'u2' }; ok(B.homeRows() === null && B.appStanding(1).week.rank === null, 'another account sees none of it'); who = cloud;
const p = B.refreshHome({ force: true }); A.choose(S, 'private', { uid: 'u1' }); saved = 0; ok(await p === false && saved === 0 && B.homeRows() === null && S.appRank === null, 'she left while it loaded: nothing kept');
calls.length = 0; await B.refreshHome({ force: true }); ok(!calls.length, 'not joined: Home asks for nothing');
console.log(`homeboard: all ${n} pass`);
