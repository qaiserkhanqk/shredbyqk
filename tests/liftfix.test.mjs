import * as LF from '../js/liftfix.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
// A rep: 1 s down from y=100 to y=300, then up with a chosen slow zone. slow = [from, to] as a fraction of the way up.
function rep(slow = null, fps = 30) {
  const pts = []; let t = 0;
  for (let i = 0; i <= fps; i++) { pts.push({ t, y: 100 + 200 * i / fps }); t += 1000 / fps; }
  let y = 300; while (y > 100) { const frac = (300 - y) / 200, v = slow && frac >= slow[0] && frac < slow[1] ? 60 : 260; y -= v / fps; pts.push({ t, y: Math.max(100, y) }); t += 1000 / fps; }
  return pts;
}
check('slow just out of the bottom is found', LF.stickingPoint(rep([0, 0.25])).third === 'bottom');
check('slow halfway up is found', LF.stickingPoint(rep([0.4, 0.6])).third === 'middle', JSON.stringify(LF.stickingPoint(rep([0.4, 0.6]))));
check('slow near the top is found', LF.stickingPoint(rep([0.75, 1])).third === 'top');
check('an even lift has no sticking point', LF.stickingPoint(rep(null)).even === true);
check('too few points: no answer', LF.stickingPoint(rep(null).slice(0, 5)) === null);
const set = [rep(null), rep(null), rep([0, 0.25]), rep([0, 0.25]), rep([0, 0.3])];
check('across a set, the later reps decide', LF.setSticking(set).third === 'bottom' && LF.setSticking(set).reps >= 2, JSON.stringify(LF.setSticking(set)));
check('a set of even reps reports no sticking point', LF.setSticking([rep(null), rep(null), rep(null)]).even === true);
let d = LF.diagnose({ pattern: 'rdl', faults: { dl_hips_first: 4 }, reps: 5, sticking: { third: 'top', reps: 2, of: 3, even: false }, drift: 0.1 });
check('deadlift: hips shooting up in 4 of 5 reps comes first, then the slow finish with glute work', d.length === 2 && d[0].id === 'dl_hips_first' && /hips shoot up/.test(d[0].title) && d[1].id === 'stick_top' && d[1].add.includes('hipThrust'), JSON.stringify(d.map(x => x.id)));
d = LF.diagnose({ pattern: 'bench', faults: {}, reps: 5, sticking: { third: 'top', reps: 3, of: 3, even: false } });
check('bench: slow at lockout points to triceps work (close-grip bench)', d[0].add.includes('closeGrip') && /triceps/.test(d[0].often));
d = LF.diagnose({ pattern: 'squat', faults: { sq_valgus: 1 }, reps: 8, sticking: { even: true }, drift: 0.1 });
check('a fault in 1 of 8 reps and an even lift: nothing to fix', d.length === 0);
d = LF.diagnose({ pattern: 'squat', faults: { sq_heels: 5 }, reps: 6, drift: 0.4 });
check('squat: heels lifting → ankles and stance; a wandering bar is the second point', d[0].id === 'sq_heels' && /ankle/i.test(d[0].often) && d[1].id === 'drift');
check('only exercises the lifter can do are suggested', LF.diagnose({ pattern: 'bench', faults: {}, reps: 5, sticking: { third: 'top', reps: 3, of: 3, even: false }, have: id => id === 'xTricepsDip' })[0].add.join() === 'xTricepsDip');
check('other exercises get no lift diagnosis', LF.diagnose({ pattern: 'curl', faults: { x: 3 }, reps: 5 }).length === 0);
check('every entry has what it shows, what is often behind it, a cue and a drill', [...Object.values(LF.FAULTS), ...Object.values(LF.STICKING).flatMap(Object.values)].every(f => f.shows && /^Often/.test(f.often) && f.cue && f.drill));
check('the app is honest that it sees joints, not muscles', /not your muscles/.test(LF.HONEST) && !/\b(proven|guarantee|will fix)\b/i.test(JSON.stringify([LF.FAULTS, LF.STICKING, LF.HONEST])));
{ const { LIB } = await import('../js/library.js'); const ids = [...new Set([...Object.values(LF.FAULTS), ...Object.values(LF.STICKING).flatMap(Object.values)].flatMap(f => f.add))]; check('every suggested exercise exists in the library', ids.every(id => LIB[id]), ids.filter(id => LIB[id] == null).join()); }
{ const E = await import('../js/exercises.js'); const ids = [...new Set(Object.values(E.EXERCISES).flatMap(E.allRules).map(r => r.id))];
  check('every form rule the camera checks has a coaching possibility (' + ids.length + ' rules)', ids.every(id => LF.MAYBE[id]), ids.filter(id => LF.MAYBE[id] == null).join());
  check('each one is said as a possibility ("may"), with something to do', Object.values(LF.MAYBE).every(t => /\bmay\b/.test(t) && t.length > 50));
  const rules = E.allRules(E.EXERCISES.curl || Object.values(E.EXERCISES).find(x => /Curl/.test(x.name)));
  check('a fault in 4 of 10 reps gives one tip with the cue and the possibility', (() => { const t = LF.tipFor(rules, { cu_swing: 4, cu_body: 1 }, 10); return t && t.id === 'cu_swing' && /momentum/.test(t.maybe) && t.seen === '4 of 10 reps'; })());
  check('a clean set, or a fault in 1 or 2 of 10 reps, gives no tip: the lifter is left alone', LF.tipFor(rules, {}, 10) === null && LF.tipFor(rules, { cu_swing: 1 }, 10) === null && LF.tipFor(rules, { cu_swing: 2 }, 10) === null);
  check('praise lines are short and plain', LF.GOOD_SET.every(x => x.length < 45)); }
console.log(fails ? `${fails} FAILED` : 'liftfix: all pass'); if (fails) process.exit(1);
