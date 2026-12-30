// The coach's check sheet: the new numbers QK checks, from the app's own data so it cannot differ from the app.
// Run: node tools/programmes/blocks-sheet.mjs out.html   then print to PDF. No network, no member data. It records nothing.
import fs from 'node:fs';
import { WEEKS } from '../../js/meetprep.js'; import { BLOCKS, blocksFor } from '../../js/periodise.js'; import { TECH, LIMITS } from '../../js/techniques.js';
import { byId, liftSets } from '../../js/programs.js'; import { LIB } from '../../js/library.js'; import { RULES, typedMax, weekKg, ahead } from '../../js/loadplan.js';
import { forecast } from '../../js/strengthforecast.js'; import { scheme } from '../../js/programs.js';
const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])), pct = v => `${+(v * 100).toFixed(1)}%`, cut = v => `${Math.round((1 - v) * 100)}%`;
const T = (h, rows) => `<table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const tick = '<p class="tick">☐ Fine as it is &nbsp;&nbsp; ☐ Change: <span></span></p>', max = typedMax({ kg: 100, reps: 5 }), B = LIB.benchPress;
const at = 1.8e12, f = (lift, sex, weightKg, kg, reps) => forecast({ lift, sex, age: 30, weightKg, typed: { kg, reps, at }, now: at }), fr = x => (x.ok ? x.points.map(p => `${Math.round(p.low)} to ${Math.round(p.high)}`) : ['none', 'none', 'none']);
const ex = [['Squat, man 80 kg', 'squat', 'male', 80, 120, 5], ['Bench press, man 80 kg', 'benchPress', 'male', 80, 85, 5], ['Deadlift, woman 62 kg', 'deadlift', 'female', 62, 90, 5], ['Bench press, lighter lifter, man 80 kg', 'benchPress', 'male', 80, 55, 5]];
const split = byId('bodySplit'), sports = [['Football, rugby, cricket, racket sports', 'football'], ['Wrestling, jiu-jitsu', 'wrestling'], ['MMA', 'mma'], ['Boxing, Muay Thai, taekwondo', 'boxing'], ['Running, HYROX', 'marathon']];
const html = `<!doctype html><html lang="en-GB"><meta charset="utf-8"><title>Coach check sheet</title><style>
@page{size:A4;margin:12mm 13mm}*{box-sizing:border-box}body{font:9.8pt/1.45 Arial,Helvetica,sans-serif;color:#17212b;margin:0}h1{font-size:19pt;margin:0 0 4px}h2{font-size:13.5pt;margin:15px 0 5px;padding-bottom:3px;border-bottom:2px solid #17212b;break-after:avoid}table{border-collapse:collapse;width:100%;margin:6px 0}tr{break-inside:avoid}th,td{text-align:left;padding:3.5px 7px;border-bottom:1px solid #cfd6dd;vertical-align:top}th{background:#eef2f5}.tick{border:1px solid #17212b;padding:7px 9px;margin:8px 0;break-inside:avoid}.tick span{display:inline-block;border-bottom:1px solid #17212b;width:55%;height:12px}.note{background:#fff6de;padding:7px 9px;margin:8px 0;break-inside:avoid}p{margin:5px 0}</style>
<h1>Coach check sheet</h1><p>For QK, as strength and conditioning coach. 29 December 2026. Tick each part, or write the change. Every number comes from the app.</p>
<p class="note">This is a coach's check, not a clinician's review. Section 7 needs a clinician. Nothing here has been signed.</p>
<h2>1. Weekly weights for the main lifts</h2>
${T(['Week', 'Reps left', 'Sets of 5 after typing 100 kg × 5', '3 rep sets', '8 rep sets'], [1, 2, 3, 4].map(w => [w === 4 ? '4, easy' : w, [3, 2, 1, 'many'][w - 1], ...[5, 3, 8].map(r => `${weekKg(max, r, w, B)} kg`)]))}
<p>After each session:</p>${T(['What happened', 'What the plan does'], [['All sets done, 4 or more reps left', `Up ${pct(RULES.up['big-upper'])} (upper) or ${pct(RULES.up['big-lower'])} (lower), once a week`], ['The hard week done as planned', `Up ${pct(RULES.clean)}`], ['2 or more reps missed', `Down ${cut(RULES.miss)}; missed again next time, down ${cut(RULES.twice)} more`], [`${RULES.breakDays} days without the lift`, `${cut(RULES.breakCut)} lighter on the first day back`], [`${RULES.longDays} days without the lift`, `${cut(RULES.longCut)} lighter`], ['Typed set far too heavy', 'Sent back if the estimated max is over 3 × body weight (upper) or 4 × (lower)']])}
${tick}
<h2>2. The strength forecast</h2><p>Always a range, called an estimate and not a promise. Examples, age 30:</p>
${T(['Example', 'Typed', '4 weeks', '8 weeks', '12 weeks'], ex.map(([n, l, s, bw, kg, r]) => [n, `${kg} kg × ${r}`, ...fr(f(l, s, bw, kg, r)).map(x => (x === 'none' ? x : `${x} kg`))]))}
<p>Shown to intermediate and advanced lifters. At the lighter level, bench press only: squat and deadlift failed the test on lifters it had not seen. From one typed set the range is wide, because one set says little; it moves with what they log.</p>${tick}
<h2>3. Powerlifting: the 16 weeks to a meet</h2>${T(['Weeks to go', 'Block', '% of best', 'Reps', 'Squat sets', 'Bench sets', 'Deadlift sets', 'Heavier single first'], [...WEEKS].map((w, i) => [i || 'Meet week', w.name, pct(w.pct), w.reps, ...w.sets, w.single ? pct(w.single) : '']).reverse())}
<p>Suggested attempts: 91%, 96%, then 100% of the estimated best.</p>${tick}
<h2>4. Bodybuilding Split</h2><p>${esc(split.level)}, ${split.weeks} weeks, ${Math.round(liftSets(split, LIB))} lifting sets a week. ${esc(split.progress)}</p>
${T(['Day', 'Exercises'], split.plan.map(d => [`<b>${esc(d.name)}</b>`, d.items.map(i => `${esc(LIB[i[0]].name)} ${i[1]} × ${esc(i[2])}`).join(', ')]))}${tick}
<h2>5. Set techniques</h2><p>Month 1: control. Month 2: clusters and rest-pause. Month 3: drop sets. At most ${LIMITS.day} a day and ${LIMITS.week} a week.</p>
${T(['Technique', 'What the member reads', 'Hard?'], Object.values(TECH).map(t => [t.name, esc(t.text), t.hard ? 'Yes: machines, cables and small moves only' : 'No']))}${tick}
<h2>6. Sport blocks</h2>${T(['Sport', 'Before the season, in order'], sports.map(([n, id]) => [n, blocksFor('pre', { sport: id }).map(b => BLOCKS[b].name).join(' → ')]))}
${T(['Block', 'Weeks', 'Strength', 'Power', 'Jump contacts a session'], ['gpp', 'maxStrength', 'strengthSpeed', 'speedStrength', 'speed', 'maintain', 'taper'].map(id => { const b = BLOCKS[id]; return [b.name, b.weeks.join(' to '), `${b.dose.strength[0]} × ${b.dose.strength[1]}`, `${b.dose.power[0]} × ${b.dose.power[1]}`, b.plyo]; }))}
<p>No study we opened compares block orders sport by sport, so the order is coaching judgement: yours to change.</p>${tick}
<h2>7. For a clinician, not this check</h2><p>These people never get the build-up weights, forecast, meet countdown or hard techniques. Whether the list is right, and what each may do instead, needs a clinician:</p>
<ul><li>Under 18, or no age given</li><li>Pregnant, or recently gave birth</li><li>Pain, an injury, a limitation, or in rehab</li><li>High blood pressure, a heart condition, or another condition that rules out all-out effort</li><li>Beginners</li></ul><p>People back from a long break miss the build-up weights and forecast only. Which exercises load which sore area still needs a physio.</p></html>`;
fs.writeFileSync(process.argv[2], html); console.log('check sheet written');
