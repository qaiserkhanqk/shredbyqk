// 26 Dec 2026 (Mind and Digital Twin brief, item 6): what leaves in a coach's report copy or a social card is built from
// approved typed fields (js/report-share.js), never from saved sentences. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/report-share.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coachReport, brainForSync } from '../js/brain-today.js';
import * as BR from '../js/brain-report.js';
let n = 0, bad = 0; const t = (name, f) => { try { f(); n++; console.log('ok  ', name); } catch (e) { bad++; console.log('FAIL', name, '—', String(e.message).slice(0, 300)); } };
const m = (label, value, text = String(value), prev = null) => ({ label, value, prev, delta: prev == null ? null : value - prev, unit: '', arrow: '→', good: null, text, change: 'new' });
const card = (id, title, ...metrics) => ({ id, title, headline: metrics[0], metrics });
const FOUR = ['Median reaction time 326 ms', 'Sequence memory 4 digits', 'Focus 2/10', 'Alertness slower than usual'];
const training = card('training', 'Training', m('Sessions', 14, '14 of 16', 10), m('Total volume', 52000), m('Best squat', 120, '120 kg', 115));
const rep = (features = [training], lines = []) => ({ month: '2026-11', title: 'November 2026', features, lines });
const out = r => JSON.stringify(coachReport(r)), LEAK = /326|Sequence|Focus|Alert|reaction|digit/i;

t('the four sample lines do not survive, with or without a Mind card', () => { assert.doesNotMatch(out(rep([training], FOUR)), LEAK); assert.doesNotMatch(out(rep([training, card('mind', 'Mind', m('Average mood', 2))], FOUR)), /326|Mind|mood/i); });
t('translated lines do not survive (Urdu, Arabic, Roman Urdu)', () => { const xs = ['توجہ 2/10', 'زمن رد الفعل 326', 'Tawajjo 2/10', 'نیند 5 گھنٹے']; const o = out(rep([training], xs)); for (const x of xs) assert.ok(!o.includes(x)); });
t('a private figure inside an approved card is left out, and so is text hidden in an approved figure', () => {
  const mixed = { ...training, title: 'Training (low mood)', headline: m('Focus', 2, '2/10'), metrics: [m('Focus', 2, '2/10'), { ...m('Sessions', 14, 'Focus 2/10', 10), change: 'Alertness slower' }, m('Best my anxious lift', 3), { ...m('Total volume', 'Focus 2'), text: 'Focus 2' }] };
  const r = coachReport(rep([mixed])); assert.doesNotMatch(JSON.stringify(r), /Focus|Alert|mood|anxious/i);
  assert.equal(r.features[0].title, 'Training'); assert.deepEqual(r.features[0].metrics.map(x => x.label), ['Sessions']); assert.equal(r.features[0].headline.text, '14');
});
t('approved figures still arrive, with the change worked out from the numbers', () => {
  const f = coachReport(rep()).features[0]; assert.equal(f.headline.text, '14 of 16'); assert.equal(f.headline.change, '+4'); assert.equal(f.metrics[1].text, '52,000 kg'); assert.equal(f.metrics[2].text, '120 kg'); assert.equal(f.metrics[2].change, '+5 kg');
});
t('the coach lines are made from the approved figures only', () => assert.deepEqual(coachReport(rep([training], FOUR)).lines, ['Sessions: 14 of 16, +4']));
t('resting heart rate comes from the phone\'s health app and is never sent (privacy page)', () => {
  assert.match(readFileSync(new URL('../privacy.html', import.meta.url), 'utf8'), /Never sent to a coach:<\/b>[^<]*heart rate/);
  const c = coachReport(rep([card('cardio', 'Conditioning and cardio', m('Resting heart rate', 58), m('Runs', 6))])); assert.doesNotMatch(JSON.stringify(c), /heart/i); assert.equal(c.features[0].headline.label, 'Runs');
  assert.equal(coachReport(rep([card('cardio', 'Conditioning and cardio', m('Resting heart rate', 58))])).features.length, 0);
});
t('a report saved by an older version is rebuilt on the way out; an odd month or title carries nothing', () => {
  const S = { dayBrain: { reports: { '2026-11': { at: 1, title: 'Focus 2/10', lines: FOUR, features: [training, card('mind', 'Mind', m('Average mood', 2))] } } } };
  const j = JSON.stringify(brainForSync(S, { now: new Date(2026, 11, 1).getTime() })); assert.doesNotMatch(j, LEAK); assert.match(j, /November 2026/); assert.equal(coachReport({ ...rep(), month: 'Focus 2/10' }), null);
});
t('Mind permission given, then taken back: the coach copy is the same and holds nothing of Mind', () => {
  const base = { dayBrain: { reports: { '2026-11': { ...rep([training, card('mind', 'Mind', m('Average mood', 2))], ['Average mood: 2/5']) } } } }, now = new Date(2026, 11, 1).getTime();
  const on = brainForSync({ ...structuredClone(base), twin: { plan: { v: 1, cats: { mind: true } } } }, { now }), off = brainForSync({ ...structuredClone(base), twin: { plan: { v: 1, cats: {} } } }, { now });
  assert.deepEqual(on, off); assert.doesNotMatch(JSON.stringify(on), /mood|mind/i);
});
t('the social card uses the same fields, minus weight and calories, whatever area is asked for', () => {
  const r = { ...rep([{ ...training, headline: m('Focus', 2, '2/10') }, card('nutrition', 'Nutrition', m('Average calories', 2100), m('Weight change', -2), m('Average protein', 150)), card('mind', 'Mind', m('Average mood', 2))], FOUR) };
  const s = JSON.stringify(BR.shareCard(r, { areas: ['training', 'nutrition', 'mind'] })); assert.doesNotMatch(s, /Focus|mood|326|calor|weight/i); assert.match(s, /Sessions: 14 of 16/); assert.match(s, /Average protein: 150 g/);
});
t('no keyword blacklist decides what is sent', () => { const s = readFileSync(new URL('../js/brain-today.js', import.meta.url), 'utf8'); assert.doesNotMatch(s, /COACH_LINE_DENY/); });
console.log(`report-share: ${n} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
