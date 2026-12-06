import * as E from '../js/eatout.js';
import * as D from '../js/dietplan.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const FRI = new Date('2026-12-04T19:00').getTime(), T = { kcal: 2200, protein: 150, carbs: 230, fat: 65 };
let ev = E.parseEvents('dinner out on Saturday and a wedding on Sunday night', FRI);
check('"dinner out on Saturday and a wedding on Sunday night"', ev.length === 2 && ev[0].day === '2026-12-05' && ev[0].meal === 'dinner' && ev[1].day === '2026-12-06' && ev[1].kind === 'wedding', JSON.stringify(ev));
check('"lunch meeting tomorrow"', (ev = E.parseEvents('I have a lunch meeting tomorrow', FRI)).length === 1 && ev[0].meal === 'lunch' && ev[0].kind === 'meeting' && ev[0].day === '2026-12-05', JSON.stringify(ev));
check('Roman Urdu: "kal raat shaadi hai"', (ev = E.parseEvents('kal raat shaadi hai', FRI))[0]?.kind === 'wedding' && ev[0].meal === 'dinner' && ev[0].day === '2026-12-05', JSON.stringify(ev));
check('"no plans" means nothing to change', E.parseEvents('no plans this weekend', FRI).length === 0 && E.parseEvents('what should I eat', FRI).length === 0);
const split = D.splitFor(4), shape = E.dayShape(split, { meal: 'dinner', kind: 'restaurant' }, T), sum = k => Math.round(shape.reduce((a, s) => a + s[k], 0) * 1000) / 1000;
check('the day still adds up: calories, protein, carbs and fat all 100%', ['kcal', 'protein', 'carbs', 'fat'].every(k => Math.abs(sum(k) - 1) < 0.01), JSON.stringify(['kcal', 'protein', 'carbs', 'fat'].map(sum)));
check('dinner out gets half the day; breakfast, lunch and snack shrink', shape[3].kcal === 0.5 && shape[0].kcal < 0.25 && shape[1].kcal < 0.3 && !!shape[3].out);
check('every other meal keeps its usual protein', shape.slice(0, 3).every((s, i) => Math.abs(s.protein - split[i].share) < 1e-9));
const b = E.budget(T, shape);
check('the meal out gets a budget and one plain tip', b.kcal === 1100 && b.protein >= 40 && /grilled|tandoori/.test(b.tip), JSON.stringify(b));
check('a wedding gets a bigger share than a restaurant', E.dayShape(split, { meal: 'dinner', kind: 'wedding' }, T)[3].kcal === 0.55);
const plan = D.makePlan({ ...structuredClone(D.DEFAULT_ANSWERS), shape }, T, 0);
check('the plan for that day: three lighter meals, dinner left as a budget', plan.meals[3].out === 'restaurant' && plan.meals[3].options.length === 0 && plan.meals[0].options.length > 0 && plan.meals[0].options[0].total.kcal < 0.22 * T.kcal, JSON.stringify(plan.meals.map(m => Math.round(m.options[0]?.total.kcal || 0))));
check('…the day still totals within 8% of the calories and keeps 90% of the protein', Math.abs(plan.day.kcal - T.kcal) < 0.08 * T.kcal && plan.day.protein >= 0.9 * T.protein, `${Math.round(plan.day.kcal)} kcal, ${Math.round(plan.day.protein)} g`);
check('the lighter meals are still protein-heavy', plan.meals.slice(0, 3).reduce((a, m) => a + m.options[0].total.protein, 0) >= 0.6 * T.protein, String(Math.round(plan.meals.slice(0, 3).reduce((a, m) => a + m.options[0].total.protein, 0))));
check('a normal day is unchanged when no shape is given', D.makePlan(structuredClone(D.DEFAULT_ANSWERS), T, 0).meals.every(m => !m.out && m.options.length));
// Friday question
check('asked on Friday evening and Saturday morning, once', E.weekendAskDue(FRI) === '2026-12-04' && E.weekendAskDue(new Date('2026-12-05T09:00').getTime()) === '2026-12-04' && E.weekendAskDue(FRI, '2026-12-04') === null);
check('not asked on Friday morning or midweek', E.weekendAskDue(new Date('2026-12-04T10:00').getTime()) === null && E.weekendAskDue(new Date('2026-12-02T19:00').getTime()) === null);
// Night eating, from the diary
const NOW = new Date('2026-12-04T20:30').getTime(), log = [];
for (let d = 1; d <= 10; d++) { const base = new Date(NOW - d * 864e5); const at = h => { const x = new Date(base); x.setHours(h, 0, 0, 0); return x.getTime(); }; log.push({ at: at(9), kcal: 500 }, { at: at(14), kcal: 700 }, { at: at(22), kcal: d % 2 ? 1400 : 300 }); }
const np = E.nightPattern(log, 2200, NOW);
check('a diary with big late-night eating on half the days shows the pattern', np.pattern && np.overLateDays === 5 && np.usualHour === 22, JSON.stringify(np));
check('the check-in comes an hour before their usual time, once a day', E.eveningCheckDue(np, new Date('2026-12-04T21:10').getTime()) && !E.eveningCheckDue(np, new Date('2026-12-04T20:00').getTime()) && !E.eveningCheckDue(np, new Date('2026-12-04T21:10').getTime(), '2026-12-04'));
const clean = log.map(e => ({ ...e, kcal: new Date(e.at).getHours() === 22 ? 150 : e.kcal }));
check('someone without the pattern is never asked', !E.nightPattern(clean, 2200, NOW).pattern && !E.eveningCheckDue(E.nightPattern(clean, 2200, NOW), new Date('2026-12-04T22:00').getTime()));
check('too little diary: no judgement', E.nightPattern(log.slice(0, 6), 2200, NOW).pattern === false);
const words = JSON.stringify(E.EVENING) + E.WEEKEND_ASK;
check('the wording never shames ("ruin", "cheat", "binge", "bad", "guilty")', !/\b(ruin|cheat|binge|guilt|naughty|fail)/i.test(words.replace('feel bad afterwards', '')));
check('stress points to Calm, and there is a line about getting help', E.EVENING.choices.find(c => c.id === 'stressed').go === 'calm' && /doctor or therapist/.test(E.EVENING.support));
// QK's phone (Saturday 2026-12-05): "Shadi in 3 days" was planned for today. "in N days", "parso", "N din baad" now count.
const SAT = new Date('2026-12-05T15:00').getTime();
check('"Shadi in 3 days" on a Saturday → Tuesday', (ev = E.parseEvents('Shadi in 3 days, fix my diet plan', SAT))[0]?.day === '2026-12-08' && ev[0].kind === 'wedding', JSON.stringify(ev));
check('"shaadi in three days" → Tuesday', E.parseEvents('shaadi in three days', SAT)[0]?.day === '2026-12-08');
check('"parso dawat hai" → Monday', E.parseEvents('parso dawat hai', SAT)[0]?.day === '2026-12-07');
check('"5 din baad walima" → Thursday', E.parseEvents('5 din baad walima', SAT)[0]?.day === '2026-12-10');
check('"Shadi tomorrow" → Sunday', E.parseEvents('Shadi tomorrow, build my plan', SAT)[0]?.day === '2026-12-06');
console.log(fails ? `${fails} FAILED` : 'eatout: all pass'); if (fails) process.exit(1);
