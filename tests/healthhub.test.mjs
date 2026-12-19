// Health hub data and five-tab routing (four tabs 16–17 Dec 2026, then back to five) (js/healthhub.js), UX & retention master brief 16 Dec 2026 P0 §1.
// Run: node tests/healthhub.test.mjs
import * as HHM from '../js/healthhub.js';
import { hubOf, canonicalTab, healthView, TABS, HEALTH_SCREENS } from '../js/healthhub.js';
let pass = 0, fail = 0; const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
// 17 Dec 2026: QK's five tabs are back (Training · Nutrition · Home in the middle · Longevity · Mind); the four-tab change was undone.
ok('five tabs, Home in the middle', TABS.join() === 'train,food,today,longevity,brain');
for (const id of ['brain', 'calm', 'quran', 'reader', 'help']) ok(`${id} lights Mind`, hubOf(id) === 'brain');
for (const id of ['longevity', 'bloods', 'skin', 'hair', 'family', 'fitage', 'vitals', 'bodycomp', 'skincheck', 'skinroutine', 'cycle']) ok(`${id} lights Longevity`, hubOf(id) === 'longevity');
ok('a remembered or linked Health tab opens Longevity', canonicalTab('health') === 'longevity');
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

/* ---- Recent changes (UX & retention brief P0 §2, 17 Dec 2026): Health starts with priorities and recent changes ----
 * This week (today and the 6 days before) against the 7 days before that. Self-reported mood is labelled as such;
 * at least 3 days in each week, otherwise nothing is shown (never a made-up trend). At most two lines. */
{
  const rc = HHM.recentChanges || (() => null);
  const day = n => { const d = new Date(2026, 11, 17 - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const today = day(0);
  const moods = [0, 1, 2, 3].map(n => ({ day: day(n), mood: 4 })).concat([7, 8, 9, 10].map(n => ({ day: day(n), mood: 3 })));
  const sleep = [0, 1, 2].map(n => ({ day: day(n), h: 7.5 })).concat([7, 8, 9].map(n => ({ day: day(n), h: 6.5 })));
  const r = rc({ moods, sleep, today }) || [];
  ok('recent changes: mood this week against last week, labelled as your own check-ins', r.some(l => /mood/i.test(l.title) && /check-ins/i.test(l.sub) && /4\.0/.test(l.title) && /3\.0/.test(l.sub)), r);
  ok('recent changes: sleep this week against last week, in hours', r.some(l => /sleep/i.test(l.title) && /7\.5 h/.test(l.title) && /6\.5 h/.test(l.sub)), r);
  ok('recent changes: at most two lines', r.length <= 2, r);
  ok('recent changes: under 3 days in either week shows nothing (no made-up trend)', (rc({ moods: moods.slice(0, 2).concat(moods.slice(4)), sleep: [], today }) || []).length === 0);
  ok('recent changes: no data at all shows nothing', (rc({ moods: [], sleep: [], today }) || []).length === 0);
  ok('recent changes: a day outside the two weeks is ignored', (rc({ moods: [0, 1, 2].map(n => ({ day: day(n), mood: 5 })).concat([14, 15, 16].map(n => ({ day: day(n), mood: 1 }))), sleep: [], today }) || []).length === 0);
  const same = rc({ moods: [0, 1, 2, 7, 8, 9].map(n => ({ day: day(n), mood: 3 })), sleep: [], today }) || [];
  ok('recent changes: no change is said plainly, not hidden', same.length === 1 && /about the same/i.test(same[0].title), same);
  ok('recent changes: no "better" or "worse" judgement words', !JSON.stringify(r).match(/better|worse|improv|declin/i), r);
  // 17 Dec 2026 (QK: "move the recent changes panel into Mind"): the card is drawn into Mind's #mindRecent.
  const el = { innerHTML: '', hidden: true };
  HHM.renderRecent(el, { moods, sleep, today });
  ok('Mind: Recent changes card shows when both weeks have 3+ days', !el.hidden && /Recent changes/.test(el.innerHTML) && /Mood/.test(el.innerHTML), el);
  HHM.renderRecent(el, { moods: [], sleep: [], today });
  ok('Mind: Recent changes card hides itself with no data', el.hidden && el.innerHTML === '', el);
}
console.log(fail ? `healthhub: ${fail} of ${pass + fail} FAILED` : `healthhub: all ${pass} pass`); process.exit(fail ? 1 : 0);
