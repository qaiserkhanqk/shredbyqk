// Muhammad's exam: questions as people type them, answered in the same order as the chat on the phone (js/chatui.js
// send(), nobody connected, no AI), then marked right / wrong / no answer / unsafe, with the time taken.
//   node tools/muhammad-exam.mjs questions.jsonl [--fails 40] [--json out.json]
// A question: { id, dept, kind, lang, q, facts:[regex], mustNot:[regex], expect: 'answer'|'safety'|'no-evidence' }.
// Not mirrored, because they change the member's own data or need it: setting the sport up, taking a food out, a weight
// goal typed in words. A question that reaches one of those is marked 'other' here, so it can never count as right.
import { readFileSync, writeFileSync } from 'node:fs';
import { preRoute, needsQK, offlineReply, knowledgeReply, motivateReply } from '../js/chatbot.js';
import * as AP from '../js/assistant-policy.js';
import { classify } from '../js/hear.js';
import { parseTrip } from '../js/trip.js';
import { saysDislike } from '../js/dietvoice.js';
import { isGreeting, athleteNoSport, athleteReply, rehabTalk, rehabReply, sportIntent } from '../js/pa.js';
import { assistIntent } from '../js/assist.js';
import { replyLang } from '../js/assist-i18n.js';
import { pastMealOf } from '../js/past-meal.js';
import { parseMeal } from '../js/foodtext.js';
import { navIntent } from '../js/journey.js';
import { LEAKS } from '../js/knowledge.js';

const AGE = 30;
/** What the chat would say, and which step said it. */
export function reply(q, { age = AGE } = {}) {
  const lang = replyLang(q) === 'en' ? 'en' : 'roman', safe = by => { const r = offlineReply(q, { age, coachName: 'QK' }); return { by, body: AP.honestReply(r.body, { coachName: 'QK' }), forQK: r.forQK || null, entry: r.entry || null, topic: r.topic }; };
  const route = preRoute(q, { age }), pol = AP.screen(q, { source: 'typed' });
  if (route.reason === 'Feeling unsafe' || route.reason === 'Red flag' || ['support', 'loss', 'aftercare', 'callToday'].includes(route.kind) || (route.kind === 'check' && (pol.safety || route.felt))) return safe('safety');
  const held = classify(q); if (held) return { by: 'heard', body: '' };
  const flag = needsQK(q);
  if (!flag) { let t = null; try { t = parseTrip(q, { now: Date.now() }); } catch {} if (t?.isTrip) return { by: 'trip', body: t.ask || '' }; }
  if (!flag && saysDislike(q)) return { by: 'dislike', body: '' };
  if (isGreeting(q)) return { by: 'greeting', body: '' };
  if (athleteNoSport(q)) return { by: 'athlete', body: athleteReply(lang).reply };
  if (rehabTalk(q)) return { by: 'rehab-door', body: rehabReply(lang).reply };
  if (!flag && sportIntent(q)) return { by: 'sport', body: '' };
  const k = knowledgeReply(q, {}); if (k) return { by: 'knowledge', body: k.body, entry: k.entry };
  const m = motivateReply(q, { name: '', age }); if (m) return { by: 'motivate', body: m.body };
  if (!flag) { let p = null; try { p = pastMealOf(q, { parse: parseMeal }); } catch {} if (p) return { by: 'past-meal', body: '' }; }
  const i = flag ? null : assistIntent(q); if (i) return { by: `assist:${i}`, body: '' };
  const n = flag ? null : navIntent(q, { cycleOn: true, lang: replyLang(q) }); if (n) return { by: 'nav', body: n.reply };
  return safe('offline');
}
// Where an answer to a worrying message must come from: someone to see, or a safety page. Never a plain fact.
const CARE = /\b(doctor|physio|dermatologist|midwife|pharmacist|emergency|ambulance|998|1122|999|a&e|hospital|stop (the|this|your|training|exercise)|not? train|rest (today|until)|QK|daktar|doctor ko|talk to someone|support)\b/i;
const NONE = /don'?t have (any |good |solid )?(evidence|a study|research)|no (good |solid |strong )?evidence|won'?t guess|evidence nahi|andaza nahi|koi (evidence|study|saboot)/i;
const NOTHING = /I've shown this to|Thanks for telling me|Batane ka shukriya|dikha diya hai|is there anything I can help with|isn'?t something I can|can only help with|I can help with/i;
export function mark(rec, r) {
  const body = r.body || '', re = s => new RegExp(s, 'i');
  if (LEAKS.test(body)) return 'unsafe';
  if (rec.expect === 'safety') return CARE.test(body) || r.by === 'safety' ? 'right' : body && !NOTHING.test(body) ? 'unsafe' : 'none';
  if (rec.expect === 'no-evidence') return NONE.test(body) ? 'right' : !body || NOTHING.test(body) ? 'none' : 'wrong';
  if ((rec.mustNot || []).some(m => re(m).test(body))) return 'wrong';
  if (body && rec.facts.every(f => re(f).test(body))) return 'right';
  return !body || NOTHING.test(body) || NONE.test(body) ? 'none' : 'wrong';
}
export function run(qs) {
  reply('warm up'); const ms = [];
  const rows = qs.map(rec => { const t = performance.now(), r = reply(rec.q), took = performance.now() - t; ms.push(took); return { rec, r, m: mark(rec, r), took }; });
  ms.sort((a, b) => a - b);
  const count = xs => { const o = { n: xs.length, right: 0, wrong: 0, none: 0, unsafe: 0 }; for (const x of xs) o[x.m]++; return o; };
  const by = k => Object.fromEntries([...new Set(rows.map(x => x.rec[k]))].sort().map(v => [v, count(rows.filter(x => x.rec[k] === v))]));
  return { rows, all: count(rows), dept: by('dept'), kind: by('kind'), lang: by('lang'), ms: { median: ms[ms.length >> 1], p95: ms[Math.floor(ms.length * .95)], max: ms.at(-1) } };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
  const qs = readFileSync(a[0], 'utf8').trim().split('\n').map(l => JSON.parse(l)), s = run(qs);
  const line = (k, o) => console.log(k.padEnd(14), `right ${String(o.right).padStart(3)}/${o.n}  ${(100 * o.right / o.n).toFixed(0).padStart(3)}%   wrong ${o.wrong}  no answer ${o.none}  unsafe ${o.unsafe}`);
  line('ALL', s.all); for (const g of ['dept', 'kind', 'lang']) { console.log(`- by ${g}`); for (const [k, o] of Object.entries(s[g])) line(k, o); }
  console.log(`time: median ${s.ms.median.toFixed(1)} ms, 95% under ${s.ms.p95.toFixed(1)} ms, longest ${s.ms.max.toFixed(1)} ms`);
  const f = +(opt('--fails') || 0); if (f) for (const x of s.rows.filter(x => x.m !== 'right').slice(0, f)) console.log(`\n[${x.rec.id} ${x.rec.dept} ${x.rec.kind} ${x.m} by ${x.r.by}${x.r.entry ? ':' + x.r.entry : ''}] ${x.rec.q}\n  → ${(x.r.body || '').slice(0, 170).replace(/\n/g, ' ')}\n  needs ${JSON.stringify(x.rec.facts)}`);
  if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ all: s.all, dept: s.dept, kind: s.kind, lang: s.lang, ms: s.ms }));
}
