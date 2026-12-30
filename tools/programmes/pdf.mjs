// The coaching review document: every programme, day by day, from the app's own data (so it cannot drift from the app).
// Run: node tools/programmes/pdf.mjs out.html   then print the page to PDF. No network, no member data.
import fs from 'node:fs';
import { LIB } from '../../js/library.js';
import { byId, liftSets, equipmentOf } from '../../js/programs.js';
import { plannedMuscles } from '../../js/program-check.js';
import { MAIN_LIFTS, mainLoad } from '../../js/goalplans.js';
import { adapt } from '../../js/frequency.js';
import { fullSession, EASY_DAYS } from './full-session.mjs';
import { isOpener } from '../../js/corework.js';
import * as R from '../../js/running.js';

const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// [id, split, status, who it suits, who it does not]
export const SECTIONS = [
  ['Build muscle', [
    ['gainsEngine', 'Lower and upper, one easy day', 'Existed', 'New to lifting, wants size and strength', 'Anyone already adding weight more slowly than every week'],
    ['massMonster', 'Upper / lower', 'Existed', 'A year or more of lifting', 'Beginners, or anyone short on sleep or food'],
    ['hypertrophyLab', 'Push, pull, legs, upper, lower', 'Existed', 'Regular lifter who wants size', 'Beginners'],
    ['elitePhysique', 'Body parts', 'Existed', 'Regular lifter chasing shape', 'Beginners, or strength as the main goal'],
    ['bodySplit', 'Body parts, one a day', 'New', 'Regular lifter who likes a bodybuilding split', 'Beginners, or anyone who often misses days'],
    ['pushPullLegs', 'Push, pull, legs, twice a week', 'New', 'Advanced lifter who recovers well from high volume', 'Beginners and intermediates, or anyone who often misses days'],
    ['inferno', 'German Volume Training', 'Changed', 'Advanced lifter, one month, wants a change', 'Everyone else; anyone with sore joints or eating less'],
  ]],
  ['Lose fat', [
    ['firstSteps', 'Lower and upper, one easy day, dumbbells', 'Existed', 'First-timers', 'Regular lifters'],
    ['strengthFirst', 'Lower and upper, one easy day', 'Existed', 'Beginners who like lifting', 'Advanced lifters'],
    ['liftWalk', 'Lifting days and walking days', 'Existed', 'Anyone who wants gentle extra movement', 'Lifters who need more sets'],
    ['shredCircuit', 'Circuits', 'Existed', 'Wants short rests and variety', 'Anyone whose main aim is strength'],
    ['leanUpperLower', 'Upper / lower', 'New', 'Regular lifter keeping muscle while losing fat', 'Beginners'],
    ['leanPushPullLegs', 'Push, pull, legs, cardio, full body', 'New', 'Advanced lifter', 'Beginners, or anyone eating very little'],
  ]],
  ['Body recomposition', [
    ['foundation', 'Lower and upper, one easy day', 'Existed', 'Beginners', 'Advanced lifters'],
    ['threeDayBalance', 'Lower and upper, one easy day', 'Existed', 'Most people', 'Advanced lifters'],
    ['upperLower', 'Upper / lower', 'Existed', 'Regular and advanced lifters', 'Beginners'],
    ['strengthBase', 'Strength and easy cardio', 'Existed', 'Regular lifter who also wants fitness', 'Beginners'],
  ]],
  ['Powerlifting', [
    ['firstThreeLifts', 'Lower and upper, one easy day', 'New', 'Learning the three lifts', 'Anyone preparing for a meet'],
    ['bigThreeBuilder', 'One main lift on each heavy day', 'New', 'Knows the lifts, wants bigger numbers', 'Beginners'],
    ['platformPrep', 'Competition lifts', 'Existed', 'Advanced, preparing for a meet', 'Beginners and intermediates'],
  ]],
  ['Power building', [
    ['heavyThree', 'Heavy lift days, one lighter arms day', 'New', 'Regular lifter who likes heavy lifts', 'Beginners (they start on Gains Engine)'],
    ['powerPump', 'Heavy days and volume days', 'Existed', 'Regular lifter who wants strength and size', 'Beginners'],
    ['heavyFive', 'Heavy days, then pull, push, legs', 'New', 'Advanced lifter', 'Beginners and intermediates'],
  ]],
  ['Olympic lifting', [
    ['liftSchool', 'Learn the positions', 'New', 'New to the snatch and clean; a coach nearby helps', 'Anyone who cannot squat without pain'],
    ['barSpeed', 'Snatch, clean and jerk, both', 'Changed', 'Can power clean and snatch safely', 'Beginners'],
    ['fullLifts', 'Both lifts, twice a week', 'New', 'Catches both lifts in a full squat', 'Beginners and intermediates, sore knees or shoulders'],
  ]],
  ['At home', [
    ['homeStart', 'Lower and upper, one easy day, no kit', 'New', 'First-timers at home', 'Regular lifters'],
    ['anywhereBurn', 'Circuits, no kit (fat loss)', 'Existed', 'Fit enough for jumps and burpees', 'First-timers and sore knees'],
    ['bodyBuild', 'Upper / lower, no kit (muscle)', 'Existed', 'Can do ten good push-ups', 'First-timers'],
    ['bodyweightHard', 'Upper / lower, no kit (muscle)', 'New', 'Advanced, strong at bodyweight moves', 'Beginners, sore knees, shoulders or wrists'],
    ['dumbbellStart', 'Lower and upper, one easy day, dumbbells', 'New', 'First-timers with dumbbells', 'Regular lifters'],
    ['homeProgression', 'Lower and upper, one easy day, dumbbells (recomposition)', 'Existed', 'Most people with dumbbells', 'Advanced lifters'],
    ['dumbbellDen', 'Upper / lower, dumbbells (muscle)', 'Existed', 'Regular lifter at home', 'First-timers'],
    ['dumbbellHard', 'Upper / lower, dumbbells (muscle)', 'New', 'Advanced lifter with dumbbells only', 'Beginners'],
    ['bandStrong', 'Lower and upper, one easy day, bands', 'Existed', 'Beginners with bands', 'Advanced lifters'],
    ['bandBuild', 'Upper / lower, bands (muscle)', 'Existed', 'Regular lifter with bands', 'First-timers'],
  ]],
];
const RUNS = [
  ['HYROX', 'hyrox', 'beginner', 4, 'New', 'Can run or run-walk 30 minutes; first race', 'Anyone chasing a time'],
  ['HYROX', 'hyrox', 'intermediate', 4, 'Changed', 'Runs and lifts every week', 'First-timers'],
  ['HYROX', 'hyrox', 'advanced', 5, 'New', 'Has raced; runs 25 km a week or more', 'Anyone running less than that'],
  ['Marathon', 'marathon', 'beginner', 4, 'Changed', 'Runs about 35 km a week or more', 'Anyone running less: half marathon first'],
  ['Marathon', 'marathon', 'intermediate', 4, 'Changed', 'Runs 30–50 km a week, has run a half', 'New runners'],
  ['Marathon', 'marathon', 'advanced', 5, 'Changed', 'Runs 60 km or more a week', 'Everyone else'],
];
const rest = s => (s >= 120 ? `${s / 60} min` : s ? `${s} s` : '–');
const badge = s => `<span class="b ${s.toLowerCase()}">${s}</span>`;
const kit = p => ({ gym: 'Gym', none: 'No kit', dumbbells: 'Dumbbells', bands: 'Bands' })[equipmentOf(p)];
const load = (p, it) => { const l = ['Powerlifting', 'Power building'].includes(p.goal) && MAIN_LIFTS.includes(it[0]) && mainLoad(it[2]); return l ? `About ${l.lo === l.hi ? l.lo : `${l.lo}–${l.hi}`}% of your best single` : ''; };
const effortOf = p => p.effort || (p.goal === 'Olympic lifting' ? 'Fast lifts never grind; squats and pulls keep 1–3 good reps.' : 'Sets of 6 or fewer: 2–3 good reps left. Sets of 8 or more: 1–3 left.');

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
/** The 4 and 3-day versions, one line a day. A circuit plan turns the same sessions round. */
function shortWeek(p, n) {
  if (p.plan.length !== n) return `<div class="day"><h4>${n} days a week</h4><p>The same sessions take turns, ${n} a week.</p></div>`;
  return `<div class="day"><h4>${n} days a week <span>${Math.round(liftSets(p, LIB))} lifting sets</span></h4><p class="alt">${p.plan.map((d, i) => `<b>${i + 1}. ${esc(d.name)}:</b> ${esc(d.items.map(it => `${LIB[it[0]].name} ${it[1]} × ${it[2]}`).join(', '))}.`).join('<br>')}</p></div>`;
}
function planBlock([id, split, status, yes, no]) {
  const own = byId(id), p = adapt(own, 5, LIB), per = plannedMuscles(p, LIB).filter(m => m.planned > 0 && m.muscle !== 'Core').map(m => `${m.muscle} ${m.planned}`).join(' · ');
  return `<section class="plan"><h3>${esc(p.name)} ${badge(status)}</h3>
  <p class="meta">${esc(p.level)} · Monday to Friday · ${p.weeks} weeks · ${esc(split)} · ${kit(p)} · ${Math.round(liftSets(p, LIB))} lifting sets a week</p>
  <p><b>Suits:</b> ${esc(yes)}. <b>Not for:</b> ${esc(no)}.<br><b>Effort:</b> ${esc(effortOf(p))}${p.progress ? `<br><b>Going up:</b> ${esc(p.progress)}` : ''}</p>
  <p class="sets"><b>Sets a week:</b> ${esc(per)}</p>
  ${(p.plan.length === 5 ? p.plan : Array.from({ length: 5 }, (_, i) => p.plan[i % p.plan.length])).map((d, i) => { const s = fullSession(d, i); if (EASY_DAYS.has(d.kind) || !s.core.length && !s.stretch.length) return `<div class="day"><h4>${DAYS[i]}. ${esc(d.name)}</h4><p>${d.items.map(it => `${esc(LIB[it[0]].name)}, ${esc(it[2])}. ${esc(it[4] || '')}`).join('<br>')}</p></div>`;
    return `<div class="day"><h4>${DAYS[i]}. ${esc(d.name)} <span>${esc(d.focus)} · about ${s.minutes.total} min in all</span></h4>
    <table><thead><tr><th>Exercise</th><th>Sets × reps</th><th>Rest</th><th>Note</th></tr></thead><tbody>${s.lifts.map((it, k) => `<tr class="${k < 2 ? 'main' : ''}"><td>${esc(LIB[it[0]].name)}${it[5] ? ` <i>(pair ${it[5]})</i>` : ''}</td><td>${it[1]} × ${esc(it[2])}</td><td>${rest(it[3])}</td><td>${esc([load(p, it), it[4]].filter(Boolean).join('. '))}</td></tr>`).join('')}</tbody></table>
    <p class="extra"><b>First:</b> ${esc(s.warmup.map(m => m.name).join(', '))}, then ${esc(s.core.filter(isOpener).map(it => `${LIB[it[0]].name} ${it[1]} × ${it[2]}`).join(', '))}. <b>Abs:</b> ${esc(s.core.filter(it => !isOpener(it)).map(it => `${LIB[it[0]].name} ${it[1]} × ${it[2]}`).join(', ') || 'in the list above')}. <b>Stretch:</b> ${esc(s.stretch.filter(m => m.id !== 'breathe').map(m => m.name).join(', '))}.</p></div>`; }).join('')}${[4, 3].map(n => shortWeek(adapt(own, n, LIB), n)).join('')}</section>`;
}
function runBlock([goal, id, level, days, status, yes, no]) {
  const base = goal === 'Marathon' ? { beginner: [36, 13], intermediate: [38, 16], advanced: [60, 22] }[level] : { beginner: [10, 5], intermediate: [18, 8], advanced: [28, 12] }[level];
  const p = R.plan(id, { level, days, weeklyKm: base[0], longest30Km: base[1], division: 'men' }), peak = Math.max(...p.weeks.map(w => w.km)), longest = Math.max(...p.weeks.flatMap(w => w.sessions.filter(s => s.type === 'long').map(s => s.km)));
  // Beginners: the app turns any hard run into an easy one (js/run-adapter.js fitRuns), so that is what is printed.
  const name = s => (level === 'beginner' && ['interval', 'threshold', 'steady', 'fartlek'].includes(s.type) ? `${Math.max(3, Math.min(10, Math.round(s.km * 8.5) / 10))} km easy` : s.title);
  const easy = p.weeks.reduce((a, w) => a + w.sessions.reduce((b, s) => b + (level === 'beginner' || s.band === 'easy' ? (s.km || 0) - (s.mpKm || 0) : Math.max(0, (s.km || 0) - (s.work ?? Math.max(0, (s.km || 0) - 3.5)))), 0), 0) / p.weeks.reduce((a, w) => a + w.sessions.reduce((b, s) => b + (s.km || 0), 0), 0);
  return `<section class="plan"><h3>${goal}: ${level[0].toUpperCase() + level.slice(1)} ${badge(status)}</h3>
  <p class="meta">${p.weeks.length} weeks · ${days} sessions a week shown · peak ${peak} km a week · longest run ${longest} km · about ${Math.round(easy * 100)}% easy running</p>
  <p><b>Suits:</b> ${esc(yes)}. <b>Not for:</b> ${esc(no)}. Shown for someone starting at ${base[0]} km a week with a longest run of ${base[1]} km; the app starts from the runner's own numbers.</p>
  <table class="run"><thead><tr><th>Week</th><th>Type</th><th>Km</th><th>Sessions, in order</th><th>Strength</th></tr></thead><tbody>${p.weeks.map(w => `<tr class="${w.kind === 'build' ? '' : 'soft'}"><td>${w.n}</td><td>${w.kind === 'easy week' ? 'Lighter' : w.kind === 'taper' ? 'Taper' : 'Build'}</td><td>${level === 'beginner' ? Math.round(w.sessions.reduce((a, s) => a + (parseFloat(name(s)) && /km/.test(name(s)) ? parseFloat(name(s)) : s.km || 0), 0) * 10) / 10 : w.km}</td><td>${esc(w.sessions.map(name).join(' · '))}</td><td>${w.strength.perWeek || '–'}</td></tr>`).join('')}</tbody></table>
  <p class="extra"><b>Strength days:</b> ${esc(p.weeks[4].strength.items.map(x => x.name).join(', '))}. <b>Core:</b> McGill's Big Three after up to two easy runs a week and at the start of gym days. <b>Stretch:</b> after every run: calves, hamstrings, quads, hips.</p></section>`;
}
const rows = [...SECTIONS.flatMap(([g, l]) => l.map(([id, split, st]) => { const p = byId(id); return [g, p.name, p.level, '3–5', p.weeks, `${split}`, st]; })),
  ...RUNS.map(([g, id, lv, , st]) => { const w = id === 'hyrox' ? R.HYROX_LEVELS[lv] : R.MARATHON_LEVELS[lv]; return [g, `${g} ${lv}`, w.name, id === 'hyrox' ? '3–5' : [...w.days].sort().join('–').replace(/^(\d).*(\d)$/, '$1–$2'), w.weeks, id === 'hyrox' ? 'Runs, stations, strength' : 'Easy, quality and long runs', st]; })];
const doc = fs.readFileSync(new URL('./review-notes.html', import.meta.url), 'utf8').split('<!--SPLIT-->');
const count = s => rows.filter(r => r[6] === s).length;
const html = `<!doctype html><html lang="en-GB"><meta charset="utf-8"><title>Training programmes</title><style>
@page{size:A4;margin:13mm 12mm}*{box-sizing:border-box}body{font:9.4pt/1.4 Arial,Helvetica,sans-serif;color:#17212b;margin:0}h1{font-size:19pt;margin:0 0 4px}h2{font-size:14.5pt;margin:0 0 8px;padding:0 0 4px;border-bottom:2px solid #1f6feb;break-after:avoid}h3{font-size:12pt;margin:0 0 2px;break-after:avoid}h4{font-size:9.8pt;margin:9px 0 3px;break-after:avoid}h4 span{font-weight:400;color:#51606f}p{margin:3px 0}.meta{color:#51606f}table{width:100%;border-collapse:collapse;margin:3px 0}th,td{text-align:left;padding:2.4px 6px;border-bottom:1px solid #dde3ea;vertical-align:top}th{font-size:8.2pt;color:#51606f;font-weight:700}.day{break-inside:avoid}.day td:nth-child(1){width:38%}.day td:nth-child(2){width:15%}.day td:nth-child(3){width:10%}tr.main td:first-child{font-weight:700}tr.soft td{background:#eef4fb}.meta,.sets,.plan>p{break-after:avoid}.extra{font-size:8.5pt;color:#3c4a58}.plan{margin:0 0 17px;padding-top:2px}.goal{break-before:page}.b{font-size:7.6pt;font-weight:700;padding:1px 7px;border-radius:9px;vertical-align:2px}.new{background:#d8f0df;color:#14532d}.changed{background:#fdeccb;color:#7a4300}.existed{background:#e6eaef;color:#3c4a58}.over{font-size:8.1pt;line-height:1.22}.over td,.over th{padding:1.65px 5px}.over .g td{border-top:1.6px solid #8a98a8}li{margin:3px 0}ul,ol{margin:4px 0;padding-left:18px}.src{font-size:8.6pt}.page{break-before:page}</style>
<h1>Training programmes</h1><p class="meta">29 December 2026 · ${rows.length} plans: ${count('New')} new, ${count('Changed')} changed, ${count('Existed')} already in the app · Now Monday to Friday, with 4 and 3-day versions. These new weeks are waiting for QK's review. Not on your phone yet.</p>
<table class="over"><thead><tr><th>Goal</th><th>Plan</th><th>Level</th><th>Days</th><th>Weeks</th><th>Split</th><th></th></tr></thead><tbody>${rows.map((r, i) => `<tr class="${!i || rows[i - 1][0] !== r[0] ? 'g' : ''}"><td><b>${!i || rows[i - 1][0] !== r[0] ? r[0] : ''}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${r[3]}</td><td>${r[4]}</td><td>${esc(r[5])}</td><td>${badge(r[6])}</td></tr>`).join('')}</tbody></table>
<div class="page">${doc[0]}</div>
${SECTIONS.map(([g, l]) => `<div class="goal"><h2>${g}</h2>${l.map(planBlock).join('')}</div>`).join('')}
${['HYROX', 'Marathon'].map(g => `<div class="goal"><h2>${g}</h2>${RUNS.filter(r => r[0] === g).map(runBlock).join('')}</div>`).join('')}
<div class="page">${doc[1]}</div></html>`;
fs.writeFileSync(process.argv[2], html); console.log(`${rows.length} plans, ${count('New')} new, ${count('Changed')} changed`);
