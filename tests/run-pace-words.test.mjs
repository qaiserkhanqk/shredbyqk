// One word for one pace (30 Dec 2026). A threshold run's main block said "Steady" while My paces gives "Steady" a slower
// pace, so a runner could go out at the wrong one. Fails if a block's word and its pace range ever come from different
// paces. Run: node tests/run-pace-words.test.mjs
import * as R from '../js/running.js';
import * as RV from '../js/run-view.js';
import { readFileSync } from 'node:fs';
import { PACE_UR, runLookup } from '../js/run-ur.js';
import { runScreens, pieces } from './lib/run-screens.mjs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : '  — ' + JSON.stringify(d).slice(0, 700)}`); };
const V = 38.3, P = R.paces(V), NAMES = Object.fromEntries(Object.entries(R.BANDS).map(([k, b]) => [b.name, k]));
const NOPACE = new Set(['Warm up', 'Cool down', 'Rest', 'Run', 'Station', 'Fast']); // these name no pace on My paces
const flat = x => RV.stepsOf(x).flatMap(b => b.parts || [b]);
const all = []; // every run of every plan
for (const [id, t] of Object.entries(R.TEMPLATES)) for (const days of t.days) for (const level of t.levels ? Object.keys(R.MARATHON_LEVELS) : [null]) for (const weeklyKm of [10, 30, 65]) {
  const p = R.plan(id, { days, level, weeklyKm, longest30Km: Math.max(6, weeklyKm / 3), v: V, vdot: V, paces: P, test: { vdot: V } }); for (const w of p.weeks) for (const x of w.sessions) all.push({ ...x, kind: 'run', at: `${id} ${days} ${level || ''} week ${w.week}` }); }
const S = { profile: { age: 30 }, run: { test: { vdot: V, distM: 5000, secs: 1500, at: Date.now() }, done: {}, log: [], plan: null } }, shown = [];
for (const [id, t] of Object.entries(R.TEMPLATES)) { S.run.plan = { id, days: t.days[0], startedAt: Date.now(), weeklyKm: 45, longestKm: 18, level: t.levels ? 'intermediate' : undefined };
  for (let w = 1; w <= R.planFor(S).weeks.length; w++) for (const d of R.runningWeek(S, w).days) for (const x of d.items) if (x.kind === 'run') shown.push({ ...x, at: `${id} week ${w}` }); }

check('every block word is a pace on My paces, or names no pace', [...all, ...shown].every(x => flat(x).every(b => NAMES[RV.STEP[b.k]] || NOPACE.has(RV.STEP[b.k]))), [...new Set(all.flatMap(flat).map(b => `${b.k}:${RV.STEP[b.k]}`))]);
// The main block: the pace range printed on the card must be the range My paces gives for that word.
const EASY = new Set(['easy', 'warm', 'cool', 'rest', 'race', 'strides']), bad = [], seen = {};
for (const x of shown) for (const b of flat(x)) { const word = RV.STEP[b.k], band = NAMES[word]; if (!band || EASY.has(b.k)) continue; if (x.type === 'long') { if (word !== 'Steady' || !x.detail.includes(P.marathon.text)) bad.push([x.at, x.title, word, x.detail]); continue; }
  seen[word] = (seen[word] || 0) + 1; if (x.target?.pace !== P[band].text || x.band !== band) bad.push([x.at, x.title, word, P[band].text, x.target?.pace]); }
check(`a block's word and the card's pace range are the same pace (${JSON.stringify(seen)})`, !bad.length && seen.Threshold > 5 && seen.Interval > 5 && seen.Steady > 0, bad.slice(0, 4));
// (First 5K's brisk walking is a walk, not a run pace.) Titles, details and notes: no second name for a pace, and a pace word in a title is the run's own pace.
const words = [...all, ...shown], second = words.filter(x => x.type !== 'runwalk' && /marathon[- ]pace|race pace|brisk|min hard/i.test(`${x.title} ${x.detail || ''}`));
check('no second name for a pace (hard, brisk, marathon pace, race pace)', !second.length, second.slice(0, 3).map(x => [x.at, x.title]));
const wrong = words.filter(x => { const m = /\b(steady|threshold|interval)/i.exec(x.title); return m && x.type !== 'long' && R.BANDS[x.band]?.name.toLowerCase() !== m[1].toLowerCase(); });
check('the pace word in a title is the run\'s own pace', !wrong.length, wrong.slice(0, 3).map(x => [x.at, x.title, x.band]));
const strides = words.flatMap(flat).filter(b => /stride/i.test(b.text) || b.k === 'strides'); check('strides are called strides, not "Fast"', strides.length > 5 && strides.every(b => RV.STEP[b.k] === 'Strides' && !/stride/i.test(b.text)), strides[0]);
// The chart key names what the colour really covers.
const keyOf = id => { S.run.plan = { id, days: R.TEMPLATES[id].days[0], startedAt: Date.now(), weeklyKm: 45, longestKm: 18, level: R.TEMPLATES[id].levels ? 'intermediate' : undefined }; const weeks = R.planFor(S).weeks.map(w => R.runningWeek(S, w.week)); return { key: RV.planBars(weeks).kinds, runs: weeks.flatMap(w => w.days.flatMap(d => d.items.filter(x => x.kind === 'run'))) }; };
const off = []; for (const id of Object.keys(R.TEMPLATES)) { const { key, runs } = keyOf(id), sized = runs.some(x => x.km > 0) ? runs.filter(x => x.km > 0) : runs;
  for (const [k, label] of key) if (k === 'steady' || k === 'fast') { const real = [...new Set(sized.filter(x => RV.kindOf(x) === k).map(x => R.BANDS[x.band]?.name || 'Fast'))].sort().join(), said = label.split(' / ').sort().join(); if (real !== said) off.push([id, k, { real, said }]); } }
check('each colour in the chart key names exactly the paces it covers', !off.length, off);
// Urdu (30 Dec 2026): each pace has one Urdu word, the same on the blocks, My paces, the chart key, run titles and sentences.
const UW = { easy: PACE_UR.Easy, steady: PACE_UR.Steady, threshold: PACE_UR.Threshold, interval: PACE_UR.Interval, stride: PACE_UR.Strides };
check('five paces, five different Urdu words, and none of them is the English', new Set(Object.values(PACE_UR)).size === 5 && Object.keys(PACE_UR).sort().join() === Object.keys(NAMES).sort().join() && Object.values(PACE_UR).every(w => !/[A-Za-z]/.test(w)), PACE_UR);
check('blocks, My paces and the chart key all say that word in Urdu', Object.entries(PACE_UR).every(([en, ur]) => runLookup(en) === ur) && RV.PACE_STEPS.every(k => runLookup(RV.STEP[k]) === PACE_UR[RV.STEP[k]]) && runLookup('Steady / Threshold') === `${PACE_UR.Steady} / ${PACE_UR.Threshold}`);
check('nothing on the page stops them being translated', !/data-no-ur/.test(readFileSync(new URL('../js/run-ui.js', import.meta.url), 'utf8')));
const { screens } = await runScreens(), said = [...new Set(screens.flatMap(([, h]) => pieces(h)))].map(en => [en, runLookup(en) || '']);
const NOTPACE = /steady (rhythm|progress)|something steady|fast stride|running stride|each stride|strides get|springy running strides|until the strides/i; // the everyday word, not the pace
const miss = said.filter(([en, ur]) => !NOTPACE.test(en) && ['steady', 'threshold', 'interval', 'stride'].some(w => new RegExp(`\\b${w}`, 'i').test(en) && !ur.includes(UW[w])));
check(`every line that names a pace uses its one Urdu word (${said.length} lines)`, said.length > 2500 && !miss.length, miss.slice(0, 5));
const extra = said.filter(([en, ur]) => ['steady', 'threshold', 'interval', 'stride'].some(w => ur.includes(UW[w]) && !new RegExp(`\\b${w}`, 'i').test(en)));
check('and no other line borrows a pace word', !extra.length, extra.slice(0, 5));
const easy = said.filter(([en, ur]) => /\bkm easy\b|easy pace|Easy run\b|easy running/.test(en) && !ur.includes(UW.easy)); check('an easy run is always the same easy', !easy.length, easy.slice(0, 5));
console.log(fails ? `${fails} failing` : 'all passed'); process.exit(fails ? 1 : 0);
