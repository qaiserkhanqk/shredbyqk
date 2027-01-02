// QK, 1 Jan 2027: rest days next, and simple. "just write rest day": the card says Rest day once, then the next workout and
// its day. A low check-in keeps its reason on the card. Nothing about holds changes, and a rest day never blocks a start.
import { readFileSync } from 'node:fs';
import { nextStep } from '../js/today.js';
import { trainCard } from '../js/studio-home-model.js';
import { restCard } from '../js/homeview.js';
let n = 0, bad = 0; const ok = (name, c, d = '') => { n++; if (!c) { bad++; console.log('FAIL', name, '|', JSON.stringify(d)); } };
const read = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const base = { hour: 10, weekday: 0, plan: { days: [1, 2, 3, 4, 5] }, focus: 'train', workout: { name: 'Push', minutes: 60, count: 6 } };
const plain = nextStep(base), low = nextStep({ ...base, weekday: 1, readiness: 'recover' }), play = nextStep({ ...base, playToday: 'Football' });
ok('a planned rest day is titled Rest day', plain.kind === 'rest' && plain.title === 'Rest day', plain);
const a = restCard(plain, { name: 'Push', day: 'tomorrow' }), b = restCard(low, { name: 'Push', day: 'tomorrow' }), c = restCard(play, { name: 'Push', day: 'Monday' });
ok('one heading, one line, one start', a.title === 'Rest day' && a.sub === 'Next: Push, tomorrow.' && a.cta === 'Train anyway' && a.kind === 'restTrain', a);
ok('a low check-in keeps its reason', b.title === 'Rest day' && b.sub === 'Your check-in says rest today.' && b.recover === true && b.cta === 'Train anyway', b);
ok('another sport today keeps its own title', c.title === 'Football today' && c.sub === 'Next: Push, Monday.', c);
ok('no next day known: the workout only', restCard(plain, { name: 'Push' }).sub === 'Next: Push.' && restCard(plain, {}).sub === '', restCard(plain, {}));
ok('the step given is not changed', plain.kind === 'rest');
const t = trainCard({ step: a, may: { ok: true }, hard: [] }); ok('Studio: same card, start offered', t.kind === 'rest' && t.title === 'Rest day' && t.label === 'Train anyway' && t.act === 'train', t);
const held = nextStep({ ...base, hold: 'Your blood result needs a doctor first: CRP.', holdGo: 'bloods' }), th = trainCard({ step: held, may: { ok: true }, hard: [] });
ok('a hold keeps its words, its button and no start', held.title === 'Rest today' && th.kind === 'held' && /needs a doctor first: CRP/.test(th.sub) && th.act === 'bloods' && th.label === 'See my result', th);
const app = read('app.js'), sv = read('scoreview.js');
ok('the small heading hides when the title says the same', /nextEyebrow'\)\.hidden = [^;]*step\.eyebrow === step\.title/.test(app));
ok('Home\'s empty Workout ring says Rest day, not Train, and is never the one that asks', /rest: /.test(app.slice(app.indexOf('function renderHomeScore'), app.indexOf('function renderHomeScore') + 9000)) && /meta\.rest/.test(sv) && /opts\.rest/.test(sv));
const { markNext, fillWord, foodWord } = await import('../js/scoreview.js');
const rings = [{ key: 'nutrition', mid: '60' }, { key: 'sleep', mid: '7h' }, { key: 'workout', mid: '+' }, { key: 'brain', mid: '+' }];
const r = markNext(rings, true).map(x => fillWord(x, true)), u = markNext(rings).map(x => fillWord(x));
ok('rest day rings', r[2].word === 'Rest day' && r[2].cls === ' empty' && r[3].cls === ' next', r);
ok('training day rings as before', u[2].word === 'Train' && u[2].cls === ' next', u);
{ const w = (S, k = fillWord(markNext([{ key: 'nutrition', mid: '+' }])[0], false, foodWord(S, 1e12))) => k.word, meal = { log: [{ at: 1e12 - 36e5, kcal: 290 }] };
  ok('no meal yet: the ring says log one', w({ food: {} }) === 'Log a meal');
  ok('a meal is logged but no weight given: it never asks for a meal again', w({ profile: { age: 30 }, food: meal }) === 'Your details');
  ok('a meal and her details, and no target to score: no word', !w({ profile: { age: 30, weightKg: 60, heightCm: 165 }, food: meal })); }
ok('a ring with a score is left alone', markNext([{ key: 'workout', mid: '80' }], true).map(x => fillWord(x, true))[0].word === undefined);
console.log(bad ? `rest-day-simple: ${bad} of ${n} FAILED` : `rest-day-simple: all ${n} pass`); process.exit(bad ? 1 : 0);
