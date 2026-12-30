// 26 Dec 2026, launch fixes, Team C (audit M16 M17 M18). The app's own functions, run on a small fake page. Synthetic data only.
//   M16: the weight field belongs to one lift. M17: a corrected count shows no old clean count or score.
//   M18: a corrected set works out the next target again and keeps the answer about spare reps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { LIB } from '../js/library.js';
import * as prog from '../js/progression.js';
import { lastLoad } from '../js/share.js';
import { formScore } from '../js/formscore.js';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const cut = (from, to) => { const i = app.indexOf(from); assert.ok(i >= 0, from); const j = app.indexOf(to, i); assert.ok(j > i, to); return app.slice(i, j); };
let n = 0; const t = (name, fn) => { fn(); n++; };
const line = from => cut(from, '\n');

function page({ sessions = [], exKey = 'hipThrust', lastSet = null } = {}) {
  const dom = {}, attrs = o => Object.assign(o, { setAttribute: (k, v) => { o.a[k] = v; }, getAttribute: k => o.a[k] });
  const make = id => attrs({ id, value: '', hidden: false, textContent: '', innerHTML: '', a: {}, classList: { toggle() {}, remove() {} }, querySelector: () => null, querySelectorAll: () => [] });
  const $ = s => dom[s] ||= make(s);
  const arc = attrs({ a: { 'stroke-dasharray': '314' } }), txt = { textContent: '80%' }, ring = $('#scoreRing'); ring.querySelector = () => txt; ring.querySelectorAll = () => [{}, arc]; ring.a['aria-label'] = 'Form score 80 percent';
  const rir = ['0', '1.5', '3.5', '6'].map(v => ({ dataset: { rir: v }, on: false, classList: { toggle(c, x) { this.o.on = x; }, remove() {}, o: null } })); rir.forEach(b => { b.classList.o = b; });
  const ctx = { $, $$: s => (s === '#rirSeg button' ? rir : []), S: { profile: { age: 30 }, sessions, prog: {} }, exKey, lastSet, wasRight: null, LIB, prog, saves: 0, unit: () => 'kg', inPlan: () => true, dayItems: () => [], personal: { bwTarget: () => null },
    programScheme: () => null, lightWeek: () => false, isYouth: () => false, TG: { isBeginner: () => false }, setsToday: () => 0, warm: { warmupSets: () => [], warmupLine: () => '' }, acc: {}, console, Date };
  ctx.persist = () => { ctx.saves++; }; ctx.rxFor = k => prog.nextFor(LIB[k], ctx.S.sessions, { unit: 'kg' });
  ctx.todayKey = () => new Date().toDateString();
  ctx.waveFor = () => ({}); ctx.nextTurn = () => Date.now() + 864e5; // 29 Dec 2026: not on the weekly build-up (tested in loadplan)
  ctx.stepFor = () => false; // 29 Dec 2026: small steps for a new lifter or a new Olympic lift are tested in programs.test and rise-in-workout
  ctx.mayAdd = () => false; // 28 Dec 2026: the bigger dumbbell step is tested in beginnerstart and beginner-starts-ui
  ctx.liftOf = k => LIB[k]; // 28 Dec 2026: only the split squat differs (tested in joint-hold-weight)
  ctx.jointKg = (k, kg) => kg; // 27 Dec 2026: no joint pain on this page (the hold has its own test, joint-hold-weight)
  // let → var, so the test can read them from the page's context
  // 28 Dec 2026: a corrected set also passes through buildSet and keepRise (js/app.js), so the app's own two come along
  const code = [line('const rxLine = r =>'), cut('let curRx = null', "$('#rxEdit').onclick"), cut('function showNext(', '// Lines for the weekly message'), cut('function fixReps(d)', "let restLeft = 120"), line('function loadFromRow('),
    cut('function buildSet(s)', 'function wlStay('), cut('function risesToday()', 'function upMark(')].join('\n').replace(/^let curRx = null, curRxFor = null;/m, 'var curRx = null, curRxFor = null;').replace(/^let loadFor/m, 'var loadFor').replace(/^const (loadNow|rxNow)/gm, 'var $1');
  runInNewContext(code, ctx); ctx.dom = dom; ctx.rir = rir; ctx.txt = txt; ctx.arc = arc; return ctx;
}
const now = new Date(); now.setHours(12, 0, 0, 0); const T = now.getTime(), DAY = 864e5;
const set = (ex, kg, reps, at, x = {}) => ({ ex, kg, reps, good: reps, at, ...x });

/* ---------- M16 ---------- */
t('hip thrust at 80 kg, then a first bench press: the field is empty and nothing of the hip thrust is saved', () => {
  const c = page({ sessions: [set('hipThrust', 80, 8, T - 3 * DAY)] });
  c.showRx('hipThrust'); assert.ok(+c.$('#loadKg').value > 0); assert.ok(c.loadNow('hipThrust') > 0);
  c.exKey = 'benchPress'; c.showRx('benchPress'); assert.equal(c.$('#loadKg').value, ''); assert.equal(c.loadNow('benchPress'), null); assert.equal(c.rxNow('benchPress'), null);
});
t('a body-weight lift, the camera from the workout list and a recognised lift never read another lift\'s weight', () => {
  const c = page({ sessions: [set('hipThrust', 80, 8, T - 3 * DAY)] }); c.showRx('hipThrust');
  assert.equal(c.loadNow('benchPress'), null); assert.equal(c.loadNow(null), null); // recognised or opened without its set-up
  assert.equal(c.rxNow('benchPress'), null); assert.equal(c.rxNow('hipThrust').kg, c.curRx.kg);
  c.dom['#wlList .wl-row.wl-next[data-wlk="benchPress"] [data-wlf="kg"]'] = { value: '42.5' }; c.loadFromRow('benchPress'); assert.equal(c.loadNow('benchPress'), 42.5); assert.equal(c.loadNow('hipThrust'), null);
  c.showRx('hipThrust'); c.loadFromRow('row'); assert.equal(c.$('#loadKg').value, '');
  c.showRx('hipThrust'); c.showRx('pushUp'); assert.equal(c.$('#loadKg').value, '');
});
t('the same lift keeps the weight typed for it', () => {
  const c = page({ exKey: 'benchPress' }); c.showRx('benchPress'); c.$('#loadKg').value = '45'; c.showRx('benchPress'); assert.equal(c.loadNow('benchPress'), 45);
});
t('the summary, the recording and the bar-speed card all ask for this lift\'s weight', () => {
  assert.match(app, /const typed = loadNow\(exKey\), preKg = typed \?/); assert.match(app, /loadKg: mode === 'form' \? loadNow\(exKey\)/); assert.match(app, /load = loadNow\(exKey\);/);
  assert.match(app, /const rx = mode === 'form' && !auto \? rxNow\(exKey\) : null;/); assert.match(app, /loadFromRow\(exKey\); return startLive/);
  assert.equal((app.match(/\$\('#loadKg'\)/g) || []).length, 2); // written once in setLoad, read once in loadNow, nowhere else
});

/* ---------- M17, M18 ---------- */
const bench = (reps = 8) => { const rows = [0, 1, 2].map(i => set('benchPress', 80, 8, T + i * 6e4)); rows[2].reps = reps; return rows; };
t('a rep taken off or put back: the clean count, score, medal and spoken label go', () => {
  const rows = bench(), c = page({ sessions: rows, exKey: 'benchPress', lastSet: rows[2] }); c.$('#sClean').textContent = '8 clean';
  c.$('#repMinus').onclick();
  assert.equal(c.$('#sReps').textContent, 7); assert.ok(!/clean/.test(c.$('#sClean').textContent)); assert.equal(c.txt.textContent, '–'); assert.equal(c.arc.a['stroke-dashoffset'], '314');
  assert.match(c.$('#scoreRing').a['aria-label'], /hidden/); assert.equal(c.$('#sReward').hidden, true); assert.ok(rows[2].edited && rows[2].good <= rows[2].reps); assert.equal(formScore([rows[2]]), null);
  c.$('#repPlus').onclick(); assert.equal(c.$('#sReps').textContent, 8); assert.equal(c.txt.textContent, '–'); assert.ok(c.saves >= 2);
});
t('8, 8, 8 corrected to 8, 8, 7: the next target is worked out again at once', () => {
  const rows = bench(), c = page({ sessions: rows, exKey: 'benchPress', lastSet: rows[2] }); c.showNext(); const before = c.$('#sNextLine').textContent + c.$('#sNextWhy').textContent; assert.ok(before);
  c.$('#repMinus').onclick(); const shown = c.$('#sNextLine').textContent + c.$('#sNextWhy').textContent, r = prog.nextFor(LIB.benchPress, bench(7), { unit: 'kg' });
  assert.equal(shown, c.rxLine ? c.rxLine(r) + r.why : shown); c.showNext(); assert.equal(c.$('#sNextLine').textContent + c.$('#sNextWhy').textContent, shown); assert.notEqual(shown, before);
});
t('a question still open stays open; an answer given is kept, and the weight picked from the old numbers is dropped', () => {
  const s = set('benchPress', 40, 8, T), c = page({ sessions: [s], exKey: 'benchPress', lastSet: s }); c.showNext(); assert.equal(c.$('#rirBox').hidden, false);
  c.$('#repMinus').onclick(); assert.equal(c.$('#rirBox').hidden, false); assert.ok(!c.rir.some(b => b.on));
  s.rir = 3.5; s.nextLoad = { kg: 45 }; c.setLoad('benchPress', 45); c.$('#repPlus').onclick();
  assert.equal(s.rir, 3.5); assert.equal(s.nextLoad, undefined); assert.equal(c.loadNow('benchPress'), 40); assert.equal(c.$('#rirBox').hidden, false); assert.deepEqual(c.rir.filter(b => b.on).map(b => b.dataset.rir), ['3.5']); assert.match(c.$('#rirNote').textContent, /Tap your answer again/);
  c.showNext(); assert.equal(c.$('#rirBox').hidden, true);
});
t('a corrected weight is the one the next set starts from', () => {
  const s = set('benchPress', 80, 8, T), c = page({ sessions: [s], exKey: 'benchPress', lastSet: s }); c.setLoad('benchPress', 80); c.$('#setKg').onchange({ target: { value: '85' } });
  assert.equal(s.kg, 85); assert.equal(c.loadNow('benchPress'), 85); assert.equal(lastLoad([s], 'benchPress').kg, 85); assert.equal(c.curRxFor, null);
});
t('a corrected set is in no clean-rep rate', () => { assert.match(line('const cleanRate ='), /!x\.edited/); });
console.log(`lf-training-reps: ${n} checks passed`);
