// QK, 31 Dec 2026: "Yes, main lifts": ask for one tap (Easy, Good, Hard, Max) after the last set of each main lift. Before, the
// question said "optional", had "Good" already chosen and went away with the next set, so a hard set was easily missed and the
// weight went up (tests/hard-set-holds.test.mjs).
import fs from 'node:fs';
import { effortLifts } from '../js/sessioncap.js';
import { liftClass } from '../js/progression.js';
import { PROGRAMS } from '../js/programs.js';
import { BIG3 } from '../js/corework.js';
import { LIB } from '../js/library.js';
let fail = 0, n = 0; const check = (name, ok, x = '') => { n++; if (!ok) { fail++; console.log('FAIL', name, JSON.stringify(x)); } };
const day = [...BIG3, ['squat', 3, '5', 180], ['benchPress', 3, '5', 180], ['deadlift', 1, '5', 180], ['rdl', 3, '8', 120], ['lateralRaise', 3, '12', 60]];
check('the main lifts are asked about, never the small ones or the core opener', effortLifts(day, LIB).join() === 'squat,benchPress,deadlift', effortLifts(day, LIB));
check('a small exercise is never a main lift, even second in a short workout', effortLifts([['squat', 3, '5', 180], ['lateralRaise', 3, '12', 60]], LIB).join() === 'squat' && PROGRAMS.every(p => p.plan.every(d => effortLifts(d.items, LIB).every(id => liftClass(LIB[id]) !== 'small'))));
check('three taps a workout at most', PROGRAMS.every(p => p.plan.every(d => effortLifts(d.items, LIB).length <= 3)));
check('only lifts with a weight', PROGRAMS.every(p => p.plan.every(d => effortLifts(d.items, LIB).every(id => liftClass(LIB[id])))));
check('a heavy barbell lift later in the day is asked about too', effortLifts([['hackSquat', 3, '10', 90], ['legPress', 3, '10', 90], ['deadlift', 3, '5', 180]], LIB).includes('deadlift'));
check('nothing to ask on an empty or bodyweight day', !effortLifts([], LIB).length && !effortLifts([['plank', 3, '30s', 30]], LIB).length);
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), css = fs.readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
check('the question stays until it is answered', /const main = r\.done && wl\.ask\?\.\[e\.k\] === r\.at/.test(app) && /delete wl\.ask\[k\]/.test(app));
check('the view stays on the question, and the answer moves on', /\(\$\('#wlList \.wl-feel\.main'\) \|\| nextRow\)\.scrollIntoView/.test(app) && /delete wl\.ask\[k\]; wl\.justTicked = true/.test(app));
check('no answer is chosen for her on a main lift', /!main && r\.rir === v/.test(app));
check('buttons a tired thumb can hit', /\.wl-feel\.main button \{[^}]*min-height: 44px/.test(css));
console.log(fail ? `${fail} of ${n} FAILED` : `effort-ask: ${n} checks passed`); process.exit(fail ? 1 : 0);
