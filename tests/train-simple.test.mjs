// Training, simple (QK, 1 Jan 2027: scores first, easy, few words). js/train-scores.js. Screens: tests/train-simple-ui.cjs.
import { readFileSync } from 'node:fs';
import { trainTiles, tilesHTML, strengthLines, strengthAll, strengthHTML, stepsHTML, pct, movementChecks, checksHTML } from '../js/train-scores.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'); let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; if (!c) console.log('FAIL', n); };
const DAY = 864e5, now = Date.parse('2027-01-01T10:00:00+04:00'), LIB = { squat: { name: 'Squat' }, row: { name: 'Row' } };
const set = (ago, kg, ex = 'squat', x = {}) => ({ at: now - ago * DAY, ex, kg, reps: 8, ...x });
const key = t => new Date(t + 4 * 36e5).toISOString().slice(0, 10), by = t => Object.fromEntries(t.map(x => [x.id, x]));
const gate = { restricted: false, steps: true };

let t = by(trainTiles({ profile: {}, sessions: [] }, { now, gate, lib: LIB, fig: { steps: null, stepGoal: 8000 } }));
ok('a new member sees no made-up number', t.strength.mid === '' && t.strength.line.length === 0 && t.steps.mid === '' && t.steps.fill === 0 && /^0\//.test(t.week.mid));
ok('an unread step count is a dash, never 0', /–/.test(tilesHTML([t.steps])) && !/>0</.test(tilesHTML([t.steps])));
ok('nothing tells a member on a hold to train or lift', !/log|train/i.test([t.strength.sub, strengthHTML([], null)].join(' ').replace(/Your line starts after your first weights/, '')));
const up = [set(60, 50), set(40, 53), set(10, 56), set(2, 45)]; // the last one is the planned easy week
ok('an easy week does not read as lost strength', pct(strengthLines(up, LIB, now)[0].change) === '+12%');
ok('a real drop is shown as a drop', strengthLines([set(60, 60), set(10, 54), set(3, 54)], LIB, now)[0].change < 0);
ok('one week only: nothing to compare', strengthLines([set(3, 50)], LIB, now)[0].change === null);
ok('demo and guided sets never count', strengthLines([set(60, 50, 'squat', { demo: true }), set(3, 50, 'squat', { guided: true })], LIB, now).length === 0);
ok('a lift with a line leads one without', strengthLines([set(3, 50, 'row'), set(3, 50, 'row'), set(3, 50, 'row'), set(40, 50), set(3, 52)], LIB, now)[0].ex === 'squat');
t = by(trainTiles({ profile: {}, sessions: [] }, { now, gate: { restricted: true, steps: false, reason: 'doctor' }, lib: LIB, fig: { steps: 3000, stepGoal: null } }));
ok('steps held: the count, no goal, no ring to fill', t.steps.mid === '3,000' && t.steps.sub === '' && t.steps.fill === 0);
ok('steps held: the page has no goal and asks for nothing', !/goal|Allow/.test(stepsHTML({}, null, { now, key })));
const s = stepsHTML({ [key(now)]: 4000, [key(now - DAY)]: 9000 }, 8000, { now, key });
ok('steps: seven days, the goal day marked, empty days stay empty', (s.match(/<i class/g) || []).length === 7 && (s.match(/"hit"/g) || []).length === 1 && (s.match(/height:0px/g) || []).length === 5);
ok('names are escaped', !/<img/.test(strengthHTML([{ ex: 'a', name: '<img>', points: [{}], best: 1, change: null }], 'a')));

const css = read('css/styles.css'), app = read('js/app.js'), home = read('js/studio-home.js'), chg = read('js/changed-ui.js');
ok('a hold or a pain check stays above the scores', /#nextCard:is\(\[data-kind=hold\], \[data-kind=pain-check\], \[data-kind\^=rehab\]\) \{ order: -2; \}/.test(css) && /#trainFigs\.ts \{ order: -1; \}/.test(css));
ok('help for pain is always a button; "This hurts" returns once the workout has begun', /pb\.textContent = begun \? 'Pain or injury help' : 'Something hurts\?'/.test(home) && /\(!simple\(\) \|\| begun\)/.test(home));
ok('"Another day" and "Skip today" moved, not lost', /answer:rescheduled/.test(chg) && /answer:missed/.test(chg) && /answer: v => answerToday\(v\)/.test(app));
ok('the card keeps its own two answers when "Something changed?" is not there', /#train:has\(#stChanged:not\(\[hidden\]\)\) \.plan-ans-d/.test(css));
ok('offline copy includes the new file', read('sw.js').includes("'js/train-scores.js'"));
// Later the same day: three camera checks at the end of the page.
const ck = (S, o) => movementChecks(S, o).map(x => x.sub).join('|'), html = read('index.html');
ok('not done yet: how long each takes', ck({}) === '1 minute|Walk, run, jump|2 photos');
ok('done: the last date; a demo never counts', ck({ profile: { body: { ok: true, at: now } }, gaits: [{ at: now - 9 * DAY }, { at: now, demo: true }], posture: { at: now - DAY } }) === '1 Jan|23 Dec|31 Dec');
ok('the monthly scan says when it is due', ck({ profile: { body: { ok: true, at: now } } }, { due: true }).startsWith('Due again'));
ok('three buttons, last on the page', (checksHTML(movementChecks({})).match(/data-tscheck=/g) || []).length === 3 && /id="trainChecks" hidden><\/div>\s*<\/section>/.test(html));
ok('the lift shown is the one logged most in the last 3 months', strengthLines([...Array(9)].map((_, i) => set(200 + i, 50, 'row')).concat([set(50, 40, 'row'), set(2, 41, 'row'), set(50, 50), set(49, 50), set(2, 52)]), LIB, now)[0].ex === 'squat');
// QK, 1 Jan 2027: "Yes, average": the tile is one average across all their lifts, so no single lift is picked.
{ const LIB3 = { ...LIB, curl: { name: 'Curl' } }, two = [set(60, 100), set(3, 110), set(60, 20, 'curl'), set(3, 24, 'curl')], all = l => strengthAll(strengthLines(l, LIB3, now)), at = l => trainTiles({ profile: {}, sessions: l }, { now, gate, lib: LIB3, fig: null })[1];
  ok('+10% and +20% make +15%: a heavy lift counts the same as a light one', pct(all(two).change) === '+15%' && all(two).n === 2);
  ok('the tile says how many lifts', at(two).mid === '+15%' && at(two).sub === '2 lifts');
  ok('one lift: its own number and name', at([set(60, 50), set(3, 55)]).sub === 'Squat' && at([set(60, 50), set(3, 55)]).mid === '+10%');
  ok('a lift with nothing to compare is left out', all([...two, set(3, 50, 'row')]).n === 2);
  ok('a lift started later never drags the line down', all([set(60, 100), set(30, 110), set(20, 20, 'curl'), set(3, 20, 'curl'), set(3, 110)]).points.every((p, i, l) => !i || p.v >= l[i - 1].v - 1e-9));
  ok('a lift that fell pulls the average down: nothing is hidden', all([set(60, 100), set(3, 110), set(60, 50, 'row'), set(3, 40, 'row')]).change < 0);
  ok('only first weeks so far: no average, no number', all([set(3, 50), set(3, 50, 'row')]) === null && at([set(3, 50), set(3, 50, 'row')]).sub === 'First week' && at([set(3, 50), set(3, 50, 'row')]).mid === '');
  const h = strengthHTML(strengthLines(two, LIB3, now), null, { chart: () => '<svg></svg>' });
  ok('the page opens on all lifts, with each lift one tap away', /All lifts/.test(h) && /average of 2 lifts/i.test(h) && /data-tslift="all" aria-pressed="true"/.test(h) && /data-tslift="squat" aria-pressed="false"/.test(h) && /data-tslift="curl"/.test(h));
  ok('one lift can still be opened', /data-tslift="curl" aria-pressed="true"/.test(strengthHTML(strengthLines(two, LIB3, now), 'curl', { chart: () => '' }))); }
console.log(`train-simple: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
