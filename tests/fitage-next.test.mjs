// Fitness Age: one next step under the result (31 Dec 2026). Run: TZ=Asia/Dubai node tests/fitage-next.test.mjs
import fs from 'node:fs';
import * as FQ from '../js/fit-ui-parts.js';
import { currentFit, setFitHidden } from '../js/lg-history.js';
import { FIT_Q, FIT_WINDOW } from '../js/lg-core.js';
import { activityGate, GATE_TEXT } from '../js/activity-gate.js';
import { UR } from '../js/ur-cards-dict.js';
let n = 0, f = 0; const ok = (name, c, x) => { n++; if (!c) { f++; console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x)); } };
const now = Date.parse('2026-12-31T08:00:00Z'), tz = 'Asia/Dubai';
const S = (waistCm, rhr, pick, extra = {}, sex = 'male') => ({ profile: { sex, age: 42 }, ...extra, lg: { fitLog: [{ id: 'r', at: now, savedAt: now, day: '2026-12-31', inputs: { age: 42, sex, waistCm, rhr, rhrProtocol: 'seated-rest', activity: pick ? { q: FIT_Q, window: FIT_WINDOW, pick } : null } }] } });
const gate = (...reasons) => ({ reasons, reason: reasons[0] || null, exercise: !reasons.some(r => r !== 'rehab'), steps: !reasons.length });
const step = (s, g = gate()) => FQ.fitStep?.(s, currentFit(s, { now, tz }), g) ?? null;
const seen = []; const is = (name, s, g, id, go) => { const x = step(s, g); if (x) seen.push(x); ok(name, x?.id === id && (x?.go || x?.at || null) === go, x); };

is('activity is the weakest: Training', S(90, 58, 'neither'), gate(), 'activity', 'train');
is('waist is the weakest: Nutrition', S(110, 62, 'moderate'), gate(), 'waist', 'food');
is('pulse is the weakest: Training', S(90, 80, 'moderate'), gate(), 'rhr', 'train');
is('a woman is read with her own line for waist', S(92, 62, 'moderate', {}, 'female'), gate(), 'waist', 'food');
is('the biggest shortfall wins, not the first', S(108, 70, 'neither'), gate(), 'waist', 'food');
is('nothing weak: keep going', S(85, 55, 'vigorous'), gate(), 'keep', 'train');
is('a very high pulse is measured again, never sent to train', S(110, 104, 'neither'), gate(), 'recheck', 'rhr');
is('an eating problem declared: waist is never the step', S(110, 62, 'moderate', { profile: { sex: 'male', age: 42, healthFlags: ['eating'] } }), gate(), 'rhr', 'train');
for (const x of [{ profile: { sex: 'male', age: 42, healthFlags: ['eating'] } }, { prefs: { mutedTopics: ['weight'] } }]) {
  const t = step(S(115, 58, 'moderate', x)); ok('waist is the weak part but not to be named: nothing untrue is said', t?.id === 'plain' && !/weak|waist/i.test(t.line), t); if (t) seen.push(t);
  const m = step(S(null, 60, 'moderate', x)); ok('waist missing but not to be named: no tape', m?.id !== 'need-waist' && !/waist/i.test(m?.line || ''), m); }
ok('a high pulse names a doctor', /doctor/.test(step(S(110, 104, 'neither')).line));
{ const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8').split('\n').filter(l => /initFitAge\(\{|initLongevity\(\{/.test(l)); ok('both screens pass today\'s check-in, so a "recover" morning counts', app.length === 2 && app.every(l => /gate: \(\) => gateNow\(Date\.now\(\), readyLevelNow\(\)\)/.test(l)), app.length); }
is('activity missing: that question', S(90, 60, null), gate(), 'need-activity', 'activity');
is('waist missing: the tape', S(null, 60, 'moderate'), gate(), 'need-waist', 'waist');
is('pulse missing: the pulse', S(90, null, 'moderate'), gate(), 'need-rhr', 'rhr');
is('an older estimate: the activity question', { profile: { sex: 'male', age: 42 }, fitage: [{ at: now - 864e5, sex: 'male', age: 42, waist: 95, rhr: 70, active: false, fitnessAge: 50, vo2: 40 }] }, gate(), 'need-activity', 'activity');

for (const r of ['doctor', 'safety-stop', 'medical', 'warning', 'ill', 'hold']) for (const s of [S(90, 58, 'neither'), S(110, 62, 'moderate'), S(85, 55, 'vigorous'), S(90, null, 'moderate')]) is(`held (${r}): the result waits, no button`, s, gate(r), 'wait', null);
is('no answer from the safety check is a hold', S(90, 58, 'neither'), null, 'wait', null);
is('a real ill day through the real gate', S(90, 58, 'neither'), activityGate({ profile: {}, holdDays: [], rehab: { active: { paused: { where: 'Session stopped' } } } }, { now, tz }), 'wait', null);
for (const r of ['rest', 'recover', 'pause', 'finished']) is(`${r}: no push to train`, S(90, 58, 'neither'), gate(r), 'wait', null);
is('a rest day still allows the food step', S(110, 62, 'moderate'), gate('rest'), 'waist', 'food');
is('a rehab plan comes first', S(90, 58, 'neither'), gate('rehab'), 'rehab', 'rehab');
ok('every hold has its own text in the gate (list above is complete)', ['doctor', 'safety-stop', 'medical', 'warning', 'ill', 'hold'].every(k => GATE_TEXT[k]));

ok('no result: no step', step({ profile: { sex: 'male', age: 42 } }) === null);
{ const s = S(90, 58, 'neither'); setFitHidden(s, true); ok('hidden: no step', step(s) === null); }
{ const s = S(90, 58, 'neither', { profile: { sex: 'female', age: 30, pregnant: true } }, 'female'); ok('pregnancy: no step', step(s) === null, step(s)); }

const words = t => t.trim().split(/\s+/).length;
ok('every line is 12 words or fewer', seen.length > 20 && seen.every(x => words(x.line) <= 12), seen.filter(x => words(x.line) > 12));
ok('no promise, date or medical claim', !seen.some(x => /\b(younger|older|lower your|years?|weeks|months?|by \d|accurate|validated|unlock|elevate|diagnos\w*|treat|cure|risk)\b/i.test(x.line)), seen.map(x => x.line));
ok('each line and button has respectful Urdu', seen.every(x => /[\u0600-\u06FF]/.test(UR[x.line] || '') && (!x.cta || /[\u0600-\u06FF]/.test(UR[x.cta] || ''))), seen.filter(x => !UR[x.line] || (x.cta && !UR[x.cta])));

{ const s = S(90, 58, 'neither'), before = JSON.stringify(s), c = currentFit(s, { now, tz }), h = FQ.resultHTML(c, step(s)), old = FQ.resultHTML(c), text = x => x.replace(/<button.*?<\/button>/g, '').replace(/<[^>]+>/g, ' ');
  ok('drawn once, with one button', (h.match(/data-fitnext/g) || []).length === 1 && (h.match(/<button/g) || []).length === 1 && /data-go="train"/.test(h), h);
  ok('it takes the place of the line that repeated the group', !/data-fitline/.test(h) && /data-fitband/.test(h) && (h.match(/<p/g) || []).length === (old.match(/<p/g) || []).length, h);
  ok('nothing is stored', JSON.stringify(s) === before);
  const held = FQ.resultHTML(c, step(s, gate('ill'))); ok('held: a line and no button', /will wait/.test(text(held)) && !/<button/.test(held), held);
  const s90 = S(90, 58, 'neither'); s90.lg.fitLog[0].inputs.age = 93; ok('over 90, the note that there is no comparison stays', /not available over 90/.test(FQ.resultHTML(currentFit(s90, { now, tz }), step(s90)))); }
const src = p => fs.readFileSync(new URL('../js/' + p, import.meta.url), 'utf8');
ok('both Fitness Age screens draw it', /FQ\.resultHTML\(c, FQ\.fitStep\(/.test(src('fitage-ui.js')) && /FQ\.resultHTML\(c, FQ\.fitStep\(/.test(src('lg-ui.js')));
ok('both screens answer the button that stays on the page', /dataset\.fitstep/.test(src('fitage-ui.js')) && /dataset\.fitstep/.test(src('lg-ui.js')));
console.log(f ? `${f} of ${n} FAILED` : `fitage-next: all ${n} pass`); process.exit(f ? 1 : 0);
