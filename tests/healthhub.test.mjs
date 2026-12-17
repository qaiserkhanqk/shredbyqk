// Health hub and four-tab routing (js/healthhub.js), UX & retention master brief 16 Dec 2026 P0 §1.
// Run: node tests/healthhub.test.mjs
import { hubOf, canonicalTab, healthView, TABS, HEALTH_SCREENS } from '../js/healthhub.js';
let pass = 0, fail = 0; const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
ok('four destinations: Home, Training, Nutrition, Health', TABS.join() === 'today,train,food,health');
for (const id of ['brain', 'calm', 'quran', 'reader', 'help', 'longevity', 'bloods', 'skin', 'hair', 'family', 'fitage', 'vitals', 'bodycomp', 'skincheck', 'skinroutine', 'cycle']) ok(`${id} lights Health`, hubOf(id) === 'health');
for (const id of ['train', 'rehab', 'lab', 'perflab', 'combine', 'hybrid', 'workout', 'gait', 'scan']) ok(`${id} lights Training`, hubOf(id) === 'train');
ok('food lights Nutrition', hubOf('food') === 'food');
for (const id of ['today', 'progress', 'board', 'report', 'unknown']) ok(`${id} lights Home (Progress, Competition and reports open from Home)`, hubOf(id) === 'today');
ok('old ids keep working: mind → brain, me/settings → progress; longevity and brain stay valid screens', canonicalTab('mind') === 'brain' && canonicalTab('me') === 'progress' && canonicalTab('longevity') === 'longevity' && canonicalTab('brain') === 'brain');
ok('every Health screen id is unique', new Set(HEALTH_SCREENS).size === HEALTH_SCREENS.length);
const base = healthView({});
ok('default: Mind first, then Body and check-ups, then Get help now; nothing "for you now"', base.rows.map(r => r.id).join() === 'brain,longevity,help' && !base.now.length, base);
ok('plain labels, no internal names or acronyms', base.rows.every(r => !/HRV|ROM|PerfLab|BMI|module/i.test(r.title + r.sub)));
ok('last used Longevity: it comes first (the person\'s own taps, nothing inferred)', healthView({ lastHealth: 'longevity' }).rows[0].id === 'longevity');
ok('cycle row only for people who chose to track it', !base.rows.some(r => r.id === 'cycle') && healthView({ cycleOn: true }).rows.some(r => r.id === 'cycle'));
const hold = healthView({ rehabActive: true, rehabHold: true, cycleOn: true, bloodsAt: Date.now() - 864e5 });
ok('a rehab hold is first, and "for you now" never exceeds two rows', hold.now[0].go === 'rehab' && /hold/.test(hold.now[0].title) && hold.now.length === 2, hold.now);
ok('old blood results are not "new"', !healthView({ bloodsAt: Date.now() - 30 * 864e5 }).now.length);
ok('support is always in the list', [base, hold, healthView({ cycleOn: true })].every(v => v.rows.some(r => r.go === 'help')));
console.log(fail ? `healthhub: ${fail} of ${pass + fail} FAILED` : `healthhub: all ${pass} pass`); process.exit(fail ? 1 : 0);
