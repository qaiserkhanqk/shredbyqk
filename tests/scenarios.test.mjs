// Scenario viewer: simulated snapshots are moved so their "today" is the real today.
import { shiftTimes, pickerHTML, bannerHTML } from '../js/scenarios.js';
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${JSON.stringify(got)}`}`); if (!ok) fails++; };
const DAY = 864e5, simNow = Date.UTC(2026, 0, 31, 12), now = Date.UTC(2026, 11, 3, 12);
const snap = { profile: { age: 30, heightCm: 178, weightKg: 82.5 }, sessions: [{ at: simNow - 2 * DAY, reps: 10 }],
  food: { steps: { '2026-01-30': 9000 } }, cycleStart: '2026-01-20', count: 1234567, big: 99999999999999 };
const out = shiftTimes(snap, simNow, now), dDays = Math.round((now - simNow) / DAY);
check('timestamps move by the gap to today', out.sessions[0].at === now - 2 * DAY, out.sessions[0].at);
check('date keys move by whole days', Object.keys(out.food.steps)[0] === new Date(Date.UTC(2026, 0, 30 + dDays)).toISOString().slice(0, 10), out.food.steps);
check('date values move too', out.cycleStart === new Date(Date.UTC(2026, 0, 20 + dDays)).toISOString().slice(0, 10), out.cycleStart);
check('ordinary numbers are left alone (age, height, weight, counts)', out.profile.age === 30 && out.profile.heightCm === 178 && out.profile.weightKg === 82.5 && out.count === 1234567 && out.big === 99999999999999, out);
check('no simNow: nothing moves', shiftTimes(snap, 0, now) === snap);
const idx = { personas: [{ id: 'cricket-cut', title: 'Cricketer <cutting>', summary: 'Fast bowler, 24', weeks: [1, 26] }] };
const html = pickerHTML(idx, null);
check('picker lists people (escaped) and their weeks', /Cricketer &lt;cutting&gt;/.test(html) && /Week 1/.test(html) && /Week 26/.test(html) && !/Week 4/.test(html), html);
check('banner only while a scenario is loaded', bannerHTML(null) === '' && /Back to my data/.test(bannerHTML({ id: 'x', week: 4, title: 'X' })));
console.log(fails ? `scenarios: ${fails} FAILED` : 'scenarios: all pass');
process.exitCode = fails ? 1 : 0;
