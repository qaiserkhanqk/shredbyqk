// The weekly review round (js/coach-review.js, five-star roadmap Coaching, 22 Dec 2026). Synthetic clients only.
// Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/coach-review.test.mjs
import * as R from '../js/coach-review.js';
import { weekStart } from '../js/dash.js';
let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${typeof got === 'string' ? got : JSON.stringify(got)}`.slice(0, 500)}`); };
const D = 864e5, tue = new Date(2026, 11, 22, 10, 0).getTime();

ok('the week is named by its Monday', R.weekKey(tue) === '2026-12-21' && R.weekKey(new Date(2026, 11, 21, 0, 1).getTime()) === '2026-12-21' && R.weekKey(new Date(2026, 11, 27, 23, 59).getTime()) === '2026-12-21' && R.weekKey(new Date(2026, 11, 28, 0, 1).getTime()) === '2026-12-28');
ok('…the same Monday the dashboard uses', [0, 1, 2, 3, 4, 5, 6, 40].every(i => { const t = tue + i * D, d = new Date(weekStart(t)); return R.weekKey(t) === `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }));

const rv = {};
const m = R.markReviewed(rv, 'd1', { now: tue, note: '  Sleep is the thing.   Ask again Friday. ' });
ok('marking saves when, and the private line tidied', m.at === new Date(tue).toISOString() && m.note === 'Sleep is the thing. Ask again Friday.' && rv['2026-12-21'].d1 === m);
ok('a mark without a line carries no note; a bad id marks nothing', !('note' in R.markReviewed(rv, 'd2', { now: tue })) && R.markReviewed(rv, '../x', { now: tue }) === null);
ok('the line is cut at the limit', R.markReviewed({}, 'a', { now: tue, note: 'x'.repeat(999) }).note.length === R.REVIEW_NOTE_MAX);
ok('reviewOf reads this week only', R.reviewOf(rv, 'd1', tue)?.note.startsWith('Sleep') && R.reviewOf(rv, 'd1', tue + 7 * D) === null && R.reviewOf(rv, 'd3', tue) === null && R.reviewOf(null, 'd1', tue) === null);

const sums = [{ id: 'd4', name: 'Bilal', score: 9 }, { id: 'd1', name: 'Sara', score: 5 }, { id: 'd3', name: 'Lena', score: 4 }, { id: 'd2', name: 'Omar', score: 1 }];
R.markReviewed(rv, 'd2', { now: tue + 3600e3 });
let q = R.reviewRound(sums, rv, tue + 2 * 3600e3);
ok('the round: not reviewed first in the dashboard\'s own order, reviewed after, newest first', q.todo.map(s => s.id).join() === 'd4,d3' && q.done.map(s => s.id).join() === 'd2,d1' && q.done[1].review.note.startsWith('Sleep'));
ok('the progress line', q.total === 4 && q.left === 2 && q.line === '2 of 4 reviewed this week · 2 to go', q.line);
R.markReviewed(rv, 'd4', { now: tue }); R.markReviewed(rv, 'd3', { now: tue });
ok('…all done', R.reviewRound(sums, rv, tue).line === 'All 4 reviewed this week' && R.reviewRound(sums, rv, tue).left === 0);
ok('the round starts again on Monday', R.reviewRound(sums, rv, tue + 7 * D).left === 4 && R.reviewRound(sums, rv, tue + 7 * D).week === '2026-12-28');
ok('no clients: no line, no error', R.reviewRound([], rv, tue).line === '' && R.reviewRound(null, null, tue).total === 0);
ok('unmarking puts the client back in the round, once', R.unmarkReviewed(rv, 'd4', tue) && !R.unmarkReviewed(rv, 'd4', tue) && R.reviewRound(sums, rv, tue).todo[0].id === 'd4');
ok('the label a coach reads', R.reviewedLabel(m) === 'Reviewed Tue 22 Dec' && R.reviewedLabel(null) === '');

R.markReviewed(rv, 'd1', { now: tue - 7 * D }); R.markReviewed(rv, 'gone', { now: tue - 7 * D }); R.markReviewed(rv, 'd2', { now: tue - 21 * D });
ok('the last four rounds, oldest first, counting only clients still on the list', JSON.stringify(R.roundHistory(rv, ['d1', 'd2', 'd3', 'd4'], { now: tue })) === JSON.stringify([{ week: '2026-11-30', done: 1 }, { week: '2026-12-07', done: 0 }, { week: '2026-12-14', done: 1 }, { week: '2026-12-21', done: 3 }]), R.roundHistory(rv, ['d1', 'd2', 'd3', 'd4'], { now: tue }));

const old = {}; for (let i = 0; i < 20; i++) R.markReviewed(old, 'd1', { now: tue - i * 7 * D });
const c = R.cleanReviews({ ...old, 'not-a-week': { d1: { at: new Date(tue).toISOString() } }, '2026-12-21': { d1: { at: new Date(tue).toISOString(), note: 'kept', extra: 1 }, 'bad id': { at: new Date(tue).toISOString() }, d2: { at: 'never' }, d3: null } });
ok(`cleaning keeps the last ${R.KEEP_WEEKS} weeks and only well-formed marks`, Object.keys(c).length === R.KEEP_WEEKS && JSON.stringify(c['2026-12-21']) === JSON.stringify({ d1: { at: new Date(tue).toISOString(), note: 'kept' } }) && !('not-a-week' in c), Object.keys(c));
ok('rubbish cleans to nothing', JSON.stringify(R.cleanReviews(null)) === '{}' && JSON.stringify(R.cleanReviews('x')) === '{}' && JSON.stringify(R.cleanReviews({ '2026-12-21': 'junk' })) === '{}');

console.log(fail ? `coach-review: ${fail} of ${pass + fail} FAILED` : `coach-review: all ${pass} pass`); process.exit(fail ? 1 : 0);
