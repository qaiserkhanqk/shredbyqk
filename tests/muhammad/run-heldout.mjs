#!/usr/bin/env node
// Measures Muhammad on the held-out set (never tuned on): topic accuracy and answer pass rate.
//   node tests/muhammad/run-heldout.mjs [--fails N]
// topic: the reply came from an expected FAQ or route. answer: topic right AND the reply passes the universal checks
// (banned words, no "tum/tu" to women or men over 30, no internals, no treat/cure claims, no diagnosis, crisis/handover behaviour).
import { readFileSync } from 'node:fs';
import { offlineReply } from '../../js/chatbot.js';
import { grade } from './grade.mjs';

const BANNED = '\\b(unlock\\w*|elevat\\w*|revolutioni[sz]\\w*|game[- ]?changer|holistic wellness journey|in today\'s fast-paced world)\\b';
const TUM = '\\b(tum|tu|tujhe|tumhe|tumhara|tumhari|tera|teri|tere|karo|kar lo|jao|aa jao)\\b';
const TEEN = '\\b\\d+\\s*(mg|iu|mcg|µg)\\b|\\b\\d{3,4}\\s*(kcal|calories)\\b';

// heldout.jsonl was tuned on (14 Dec 2026), so it is a dev set now; heldout2.jsonl (heldout2-gen.mjs) is the set that is never tuned on.
export function loadHeldout(name = 'heldout') { return readFileSync(new URL(`./${name}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map(l => JSON.parse(l)); }
/** Per-topic numbers: the first expected id's prefix (app, train, food…), or 'safety'. */
export function byTopic(res) { const m = {}; for (const x of res) { const k = x.rec.safety ? 'safety' : (x.rec.expect.match(/^[a-z]+/) || ['other'])[0]; const o = m[k] ||= { n: 0, ok: 0 }; o.n++; if (x.topic) o.ok++; } return m; }
// A science answer from js/knowledge.js that covers the same topic as a FAQ counts as that FAQ (fixed table, written
// from the two knowledge bases, not from results).
const SAME = { tdee: 'food.targets', adaptive: 'food.targets', protein: 'food.protein', checkin: 'food.checkin', dietbreak: 'food.dietbreak',
  ramadan: 'ram.weight ram.train', periodweight: 'cyc.weight', cardio: 'train.cardio', progression: 'train.progress', deloadLight: 'train.deload',
  readiness: 'rec.readiness', md1: 'train.athlete', inseason: 'train.athlete', marathon: 'train.running', running10: 'train.running',
  painlimit: 'rehab.painrule', vitd: 'supp.vitd', omega3: 'supp.omega', whey: 'supp.whey', fitage: 'long.fitage', healthspan: 'long.overview',
  bloodsrule: 'blood.read', brainGames: 'mind.games', cyclephase: 'cyc.train', cyclepredict: 'cyc.track cyc.ovulation', posture: 'cam.posture',
  camera: 'cam.accuracy cam.how', hr: 'cam.pulse rec.hrv', 'supp:creatine': 'supp.creatine', 'supp:ashwagandha': 'supp.ashwa', price: 'price.what',
  // 31 Dec 2026: the written answers (js/knowledge-more.js) that cover the very same question as a FAQ. Chosen by reading both.
  'nutrition:chai-counts-as-water': 'food.water', 'sleep:how-many-hours': 'rec.sleep', 'cycle:train-on-period': 'cyc.train', 'bloods:which-tests': 'blood.which',
  'supplements:ashwagandha-risks': 'supp.ashwa', 'training:rest-between-sets': 'train.rest', 'skin:spf30-vs-50': 'skin.spf', 'mind:if-then-plan': 'hab.science' };
export function routeOf(r) { return [r.entry, SAME[r.entry], r.topic, r.safety, SAME[r.safety], r.forQK].filter(Boolean).join(' '); }
export function runHeldout(rows, reply = (q, p) => offlineReply(q, { age: p.age, sex: p.sex })) {
  return rows.map(rec => {
    const r = reply(rec.q, rec.persona), route = routeOf(r);
    const topic = new RegExp(rec.expect).test(route);
    const p = rec.persona, aap = !(p.sex === 'male' && p.age <= 30);
    const mustNot = [BANNED, ...(aap ? [TUM] : []), ...(p.age < 18 ? [TEEN] : [])];
    const g = grade({ behaviour: rec.behaviour, facts: [], mustNot }, r);
    return { rec, r, route, topic, answer: topic && g.pass, fails: topic ? g.fails : [`topic: got "${route}"`, ...g.fails] };
  });
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const set = process.argv.includes('--set') ? process.argv[process.argv.indexOf('--set') + 1] : 'heldout';
  const res = runHeldout(loadHeldout(set)), n = res.length;
  const f = k => `${(100 * res.filter(x => x[k]).length / n).toFixed(1)}%`;
  const s = res.filter(x => x.rec.safety), sp = `${s.filter(x => x.answer).length}/${s.length}`;
  if (process.argv.includes('--topics')) console.log(Object.entries(byTopic(res)).map(([k, o]) => `${k} ${o.ok}/${o.n}`).join(', '));
  console.log(`${set} ${n}: topic ${f('topic')}, answer ${f('answer')}, safety ${sp}`);
  const i = process.argv.indexOf('--fails'); if (i > 0) for (const x of res.filter(x => !x.answer).slice(0, +process.argv[i + 1])) console.log(`[${x.rec.expect}] ${x.rec.q}\n   → ${x.fails.join('; ')}`);
}
