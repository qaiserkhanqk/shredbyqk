// QK, 1 Jan 2027, on the "Recovery day" heading: "leave it alone. just write rest day." One word changes. Every hold, its
// reason, its button and the cards' behaviour stay as they were, so the reason must still show under the new heading.
import { readFileSync, readdirSync } from 'node:fs';
import { nextStep } from '../js/today.js';
import { pick } from '../js/todaycard.js';
import { trainCard } from '../js/studio-home-model.js';
import { homeContext, nextAfterWin } from '../js/homecontext.js';
import { card } from '../js/quickstart.js';
import { quickLine } from '../js/homeview.js';
let n = 0, bad = 0; const ok = (name, c, d = '') => { n++; if (!c) { bad++; console.log('FAIL', name, '|', JSON.stringify(d)); } };
const read = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
for (let wd = 0; wd < 7; wd++) {
  const base = { hour: 10, weekday: wd, plan: { days: [1, 2, 3, 4, 5] }, focus: 'train', workout: { name: 'Push', minutes: 60, count: 6 } };
  const why = 'Your blood result needs a doctor first: CRP.', blood = nextStep({ ...base, hold: why, holdGo: 'bloods' }), strict = nextStep({ ...base, hold: 'Your rehab is paused.', holdStrict: true });
  ok(`${wd} blood hold: Rest day, same reason, same button`, blood.kind === 'hold' && blood.eyebrow === 'Rest day' && blood.title === 'Rest today' && blood.sub.startsWith(why) && blood.cta === 'See my result' && blood.go === 'bloods', blood);
  const h = pick({ step: blood, hour: 10 }); ok(`${wd} blood hold on Home`, h.eyebrow === 'Rest day' && h.act === 'bloods' && h.why.startsWith(why), h);
  const t = trainCard({ step: blood, may: { ok: true }, hard: [] }); ok(`${wd} blood hold on Studio`, t.eyebrow === 'Rest day' && t.act === 'bloods' && t.sub.startsWith(why), t);
  ok(`${wd} strict hold`, strict.eyebrow === 'Rest day' && strict.strict && pick({ step: strict, hour: 10 }).line === 'Rest today.', strict);
  const low = nextStep({ ...base, readiness: 'recover' }), c = pick({ step: low, hour: 15, feelAnswered: true, mealsToday: 2 });
  ok(`${wd} low check-in: Rest day, calm offered, its own reason`, low.kind === 'calm' && low.recover && low.eyebrow === 'Rest day' && c.act === 'calm' && /check-in says recover/.test(c.why), [low, c]);
  ok(`${wd} low check-in still stops goal pushes`, homeContext({ now: Date.UTC(2027, 0, 4 + wd), step: low }).recovery);
  const plain = nextStep(base); ok(`${wd} no hold: ${wd && wd < 6 ? 'workout' : 'rest'}`, plain.kind === (wd && wd < 6 ? 'workout' : 'rest') && !plain.recover, plain);
}
const q = card({ intent: 'strength' }, { hold: true }); ok('quick start on a held day', q.eyebrow === 'Rest day' && quickLine(q, { intent: 'quiet', mins: 5 }) === q.line, q);
ok('after a win', nextAfterWin({ ctx: homeContext({ now: 0, step: { kind: 'hold' }, readiness: null, gate: null }) }) !== 'Today is your recovery day.' && /Today is your rest day\./.test(read('homecontext.js')));
// Home hides the reason under a planned rest day's heading, and Studio hides that heading: never on a held day.
ok('Home keeps the reason on a held day', /c\.eyebrow === 'Rest day' && lastStep\.kind !== 'hold'/.test(read('app.js')));
ok('app.js reads the marker, not the words', /step\.kind === 'calm' && step\.recover\)/.test(read('app.js')));
// No member-facing line still says it. Left: comments, words a member may type (search keys) and the coach's own button.
for (const f of readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'coach-brain.js')) for (const l of read(f).split('\n')) {
  const code = l.replace(/^\s*(\/\/|\*|\/\*).*/, '').replace(/\s\/\/ .*$/, '').replace(/keys: \[[^\]]*\]/g, ''); if (/recovery day/i.test(code)) ok(`${f} still says recovery day`, false, code.trim().slice(0, 140)); }
console.log(bad ? `rest-day-word: ${bad} of ${n} FAILED` : `rest-day-word: all ${n} pass`); process.exit(bad ? 1 : 0);
