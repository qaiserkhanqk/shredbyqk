// "Why this exercise" (js/rehab-why.js): every word comes from the programme or the library; no new claim.
// Five-star build-out, rehab, 22 Dec 2026. Synthetic data only.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/rehab-why.test.mjs
import assert from 'node:assert/strict';
import { whyLine, whyLines } from '../js/rehab-why.js';
import { CONDITIONS, COND, phaseExercises, classState } from '../js/rehab.js';
import { LIB } from '../js/library.js';
import { rangeProfile, adaptExercises } from '../js/rehab-range.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok   ' + m); };
const BANNED = /\b(accurate|accuracy|validated|diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|heal(s|ed|ing)?|prevent\w*|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
const PROMISE = /\b(will (fix|reduce|remove|stop|improve)|guarantee\w*|recover in|in \d+ (days|weeks)|pain[- ]free)\b/i;

ok(whyLine(null) === null && whyLine({ id: 'x', name: 'X', muscles: [] }) === null, 'nothing known: no line (never a made-up one)');
{ const ph = COND.lbp.phases[0], [id] = ph.exercises[0], w = whyLine(LIB[id], { phase: ph, phaseNo: 1 });
  ok(w && w.sources.includes('phase') && w.text.includes(ph.name), 'the line names the phase it belongs to');
  ok(w.text.toLowerCase().includes(String(ph.goal).toLowerCase().replace(/\.$/, '')), 'the phase goal is the programme\'s own words, unchanged apart from the first capital');
  if (LIB[id].muscles?.length) ok(w.sources.includes('muscles') && w.text.toLowerCase().includes(LIB[id].muscles[0].toLowerCase()), 'muscles come from the exercise library'); }
{ const w = whyLine({ id: 'a', name: 'A', muscles: ['Quads', 'Glutes', 'Calves'] }, {});
  ok(w.text === 'Works your quads, glutes and calves.' && w.sources.join() === 'muscles', 'three muscles read as a list'); }

// range: a real swap from the range rules carries the rule's own reason
{ let found = null;
  for (const c of CONDITIONS) { for (let i = 0; i < c.phases.length && !found; i++) { const prof = rangeProfile(c, [], {}); if (!prof.length) break; const r = adaptExercises(phaseExercises(c, i, {}), prof); const ch = r.changes.find(x => x.kind === 'swap' || x.kind === 'note'); if (ch) found = { c, i, r, ch }; } if (found) break; }
  ok(!!found, 'some programme has a range change when nothing is measured yet');
  const lines = whyLines(found.r.list, LIB, { phase: found.c.phases[found.i], phaseNo: found.i + 1, changes: found.r.changes });
  const id = found.ch.kind === 'swap' ? found.ch.to : found.ch.from;
  ok(lines[id]?.sources.includes('range') && lines[id].text.includes(found.ch.why.replace(/\.$/, '')), `the changed exercise (${id}) gives the range rule's own reason`);
  const other = found.r.list.find(([x]) => x !== id && !found.r.changes.some(c => c.to === x || c.from === x));
  if (other) ok(!lines[other[0]]?.sources.includes('range'), 'an unchanged exercise does not claim a range reason'); }

// surgeon limit, flare, class
{ const w = whyLine(LIB.heelSlide, { phase: COND.postTKR.phases[0], phaseNo: 1, limitDeg: 90, dose: '3 x 10 (bend the knee no further than 90°)' });
  ok(w.sources.includes('surgeon') && /bend limit \(90°\) is applied/.test(w.text), 'the surgeon\'s limit is named when the dose carries it');
  ok(!whyLine(LIB.quadSet, { phase: COND.postTKR.phases[0], limitDeg: 90, dose: '3 x 10' }).sources.includes('surgeon'), 'and only then');
  ok(whyLine(LIB.quadSet, { phase: COND.postTKR.phases[0], flare: true }).sources.includes('flare'), 'a flare-day list says so');
  const cls = CONDITIONS.find(c => c.classSessions?.length);
  if (cls) { const st = classState(cls, { startedAt: 0, checkins: [] }), id = st.current.circuit[0], w2 = whyLine(LIB[id], { phase: cls.phases[0], cls: st });
    ok(w2.sources.includes('class') && !w2.sources.includes('phase') && /level \d/.test(w2.text), 'a class programme names its circuit level instead of a phase goal'); } }

// every exercise of every phase of every programme: a line, clean wording
{ let rows = 0, bad = [];
  for (const c of CONDITIONS) c.phases.forEach((ph, i) => { const l = whyLines(ph.exercises, LIB, { phase: ph, phaseNo: i + 1 }); for (const [id] of ph.exercises) { rows++; const t = l[id]?.text || '', added = (l[id]?.parts || []).map(x => (x.source === 'phase' ? x.text.split(' is for: ')[0] : x.text)).join(' '); /* the goal is the programme's own reviewed text; this checks the words this file adds */ if (!t || BANNED.test(added) || PROMISE.test(added)) bad.push(`${c.id}/${i}/${id}`); } });
  ok(!bad.length, `all ${rows} exercise rows across ${CONDITIONS.length} programmes get a line with no banned word and no promise in the words this file adds${bad.length ? ' — ' + bad.slice(0, 5).join(', ') : ''}`);
  const own = JSON.stringify([whyLine({ id: 'a', muscles: ['Quads'] }, { cls: { level: 2 }, flare: true }), whyLine(LIB.heelSlide, { limitDeg: 90, dose: '(bend the knee no further than 90°)' })]);
  ok(!BANNED.test(own) && !PROMISE.test(own), 'the fixed wording itself is clean'); }
console.log(`\nrehab-why: ${n} passed, 0 failed`);
