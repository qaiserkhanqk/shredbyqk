// Leaderboard state rules (js/boardstate.js, brief §3, 15 Dec 2026). Run: TZ=Asia/Dubai node tests/boardstate.test.mjs
import assert from 'node:assert/strict';
import { boardPeriod, boardPrivacy, saveStanding, usable, gapText, requestGuard } from '../js/boardstate.js';
import { standing } from '../js/homecard.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const T = new Date('2026-12-15T14:00:00+04:00').getTime();

// Periods: week W-monday; current-season month by the Thursday rule; next season calendar month.
ok(boardPeriod('week', T).id === 'W2026-12-14', 'week id');
ok(/^LM2026-12$/.test(boardPeriod('month', T).id), 'current season month id');
ok(boardPeriod('month', T, { season: 'calendar' }).id === 'M2026-12', 'calendar month id');
// 1 Jan 2027 is a Friday: the Thursday rule still puts that week in December's board.
ok(boardPeriod('month', new Date('2027-01-01T10:00:00+04:00').getTime()).id === 'LM2026-12', 'Thursday rule at a month edge');

// Privacy defaults: new = private; people already on the board stay on; explicit choices are kept.
let S = { profile: {} }; ok(boardPrivacy(S).joined === false && S.profile.compConsentVia === 'default-private', 'new members start private (provenance field renamed 16 Dec 2026)');
// Changed deliberately 16 Dec 2026 (UX & retention brief, competition integrity 3): uploads are not consent.
S = { profile: {}, cloud: { sentScores: { '2026-12-07': 1 } } }; ok(boardPrivacy(S).joined === false, 'uploaded scores are not consent: private');
S = { profile: { boardJoin: true, boardJoinVia: 'existing' } }; { const b = boardPrivacy(S); ok(!b.joined && b.needsAsk, 'a member placed on the board without asking is private and asked once'); ok(!boardPrivacy(S).needsAsk || S.profile.compConsentVia === 'ask-existing', 'migration is stable on rerun'); }
S = { profile: { boardJoin: true, boardJoinVia: 'default-private', boardJoinAt: 5, boardHidden: true } }; ok(boardPrivacy(S).joined && boardPrivacy(S).anonymous, 'an earlier tap to join (boardJoinAt) is kept, anonymous');
S = { profile: { boardJoin: false }, cloud: { sentScores: { a: 1 } } }; ok(boardPrivacy(S).joined === false, 'a choice to leave is kept');
S = { profile: { boardJoin: true }, prefs: { hideRank: true } }; ok(boardPrivacy(S).hideRank, 'hide rank');

// Saved standings belong to one period and one account.
S = {}; saveStanding(S, 'month', { rank: 4, players: 30, score: 61, me: true }, { period: 'LM2026-12', uid: 'u1', now: T });
ok(usable(S.board.month, { period: 'LM2026-12', uid: 'u1' }), 'same period, same account: usable');
ok(!usable(S.board.month, { period: 'LM2027-01', uid: 'u1' }), 'last month\'s rank is not shown in a new month');
ok(!usable(S.board.month, { period: 'LM2026-12', uid: 'u2' }), 'another account\'s rank is never shown');
ok(standing(S.board.month, 'LM2027-01', T).why === 'new-period', 'Home card agrees: new period');
saveStanding(S, 'week', null, { period: 'W2026-12-14', uid: 'u1', now: T }); ok(!usable(S.board.week, { period: 'W2026-12-14' }), 'not on the board: no rank kept');
saveStanding(S, 'week', { rank: 'x', me: true }, { period: 'W2026-12-14' }); ok(S.board.week.rank === null, 'nonsense rank is not kept');

// Gap text: facts only.
const rows = [{ rank: 1, name: 'A', score: 80 }, { rank: 2, name: 'B', score: 71 }, { rank: 3, name: 'C', score: 65 }, { rank: 4, name: 'D', score: 60 }, { rank: 5, name: 'Me', score: 52.5, me: true }];
ok(gapText(rows) === '7.5 points behind #4. Top 3 starts at 65 points.', gapText(rows));
ok(!/training day|gets you there/.test(gapText(rows)), 'no promise');
ok(gapText([{ rank: 1, score: 80, me: true }]) === "You're #1 right now.", '#1');
ok(gapText([{ rank: 2, score: 70 }, { rank: 2, score: 70, me: true }]) === null, 'tie: no gap');
ok(gapText([{ rank: 1, score: 'x' }, { rank: 2, score: 70, me: true }]) === null, 'bad data: no gap');
ok(gapText([{ rank: 1, score: 80 }]) === null, 'not on board: no gap');
ok(gapText([{ rank: 2, score: 70, me: true }, { rank: 1, score: 75 }], { unit: 'points a week' }) === '5 points a week behind #1.', 'month unit');

// Late replies: only the newest request for the visible tab renders.
const g = requestGuard(); const a = g.take('week'); const b = g.take('month');
ok(!g.current(a, 'month') && g.current(b, 'month') && !g.current(b, 'week'), 'late week reply ignored; switching tab ignores the month reply');
console.log(`boardstate: all pass (${n})`);
