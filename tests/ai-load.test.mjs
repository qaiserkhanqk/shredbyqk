// 12 people at once, then 1,000, through the whole Supabase chat function (sign-in, profile, claims, model, save) with a
// pretend company that takes 100 ms (27 Dec 2026). Everything is in one process: the times are this computer's, not a
// phone's and not a real AI company's. Pass or fail is on correctness only; times are printed.
//   node tests/ai-load.test.mjs [--json]      AI_LOAD_N=200 for a smaller second run
import { makeHandler } from '../supabase/functions/chat/handler.js';
import { world, KEYS, SUPA, adult, coach, envOf, checker } from './ai-fakes.lib.mjs';
const { ok, finish } = checker('ai-load'), report = {};
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))]); };
async function run(n, { failShare = 0, width = n } = {}) {
  const ids = Array.from({ length: n }, (_, i) => `p${i}`), people = Object.fromEntries(ids.map(id => [id, adult(id)])); people['coach-1'] = coach();
  const atModel = {}, start = {}, done = {}; let failed = 0;
  const w = world({ people, aiDelay: 100, on: c => { const id = /ref (p\d+)\b/.exec(JSON.stringify(c.body))?.[1]; atModel[id] ??= performance.now(); }, ai: c => { const id = /ref (p\d+)\b/.exec(JSON.stringify(c.body))[1]; if (failShare && (+id.slice(1) % Math.round(1 / failShare)) === 0 && !w.seen?.has(id)) { (w.seen ||= new Set()).add(id); failed++; return new Response('{}', { status: 529 }); } return JSON.stringify({ reply: `Theek hai. ref ${id}`, handover: false, reason: '' }); } });
  const H = [0, 1].map(() => makeHandler({ env: envOf({ ...SUPA, ...KEYS, CHAT_AI: 'claude' }), fetch: w.fetch, log: () => {} })); // two server instances
  for (const id of ids) w.say(id, `can you give me an idea for tomorrow please ref ${id}`);
  const t0 = performance.now(), queue = [...ids], ask = (id, k) => H[k](new Request('https://proj.supabase.co/functions/v1/chat', { method: 'POST', headers: { authorization: `Bearer token-${id}` }, body: '{}' }));
  const lane = async () => { for (;;) { const id = queue.shift(); if (!id) return; start[id] = performance.now(); const twice = +id.slice(1) % 10 === 3; await Promise.all([ask(id, 0), twice ? ask(id, 1) : null]); done[id] = performance.now(); } }; // one in ten taps twice, on two servers
  await Promise.all(Array.from({ length: Math.min(width, n) }, lane));
  const replies = id => w.replies(id), all = ids.map(id => replies(id));
  ok(`${n}: everyone answered exactly once`, all.every(r => r.length === 1), all.filter(r => r.length !== 1).length);
  ok(`${n}: nobody got anyone else's reply`, ids.every((id, i) => (JSON.stringify(all[i]).match(/ref p\d+/g) || []).every(x => x === `ref ${id}`)), ids.filter((id, i) => (JSON.stringify(all[i]).match(/ref p\d+/g) || []).some(x => x !== `ref ${id}`)).slice(0, 3));
  // A reply that is not the AI's must be the hand-over to QK, and only for someone whose answer truly passed the 20-second limit
  // (a very busy computer can do that). It is counted and printed, never hidden. 27 Dec 2026: this was one check with the line above.
  const late = ids.filter((id, i) => all[i][0]?.body !== `Theek hai. ref ${id}`), LIMIT = 20e3;
  ok(`${n}: a reply went to QK only when the 20 s limit had really passed`, late.every(id => done[id] - start[id] >= LIMIT - 50 && /QK/.test(replies(id)[0]?.body || '')), late.slice(0, 5).map(id => [id, Math.round(done[id] - start[id]), replies(id)[0]?.body]));
  ok(`${n}: one model request each, plus one for each failed try`, w.out.length === n + failed, { out: w.out.length, n, failed });
  const e2e = ids.map(id => done[id] - start[id]), wait = ids.map(id => atModel[id] - start[id]);
  return { clients: n, atOnce: Math.min(width, n), completed: all.filter(r => r.length === 1).length, lost: all.filter(r => !r.length).length, duplicates: all.filter(r => r.length > 1).length, handedToQkForTime: late.length, companyFailures: failed, totalMs: Math.round(performance.now() - t0), beforeModelMs: { p50: pct(wait, 0.5), p95: pct(wait, 0.95) }, endToEndMs: { p50: pct(e2e, 0.5), p95: pct(e2e, 0.95) }, pretendCompanyMs: 100 };
}
report.twelve = await run(12); report.thousand = await run(Math.max(20, +process.env.AI_LOAD_N || 1000), { failShare: 0.05, width: 100 });
for (const r of Object.values(report)) console.log(`${r.clients} people, ${r.atOnce} at once: ${r.completed} answered, ${r.lost} lost, ${r.duplicates} doubled, ${r.handedToQkForTime} passed to QK because this computer took over 20 s, ${r.companyFailures} company failures retried; before the model p50 ${r.beforeModelMs.p50} / p95 ${r.beforeModelMs.p95} ms; whole answer p50 ${r.endToEndMs.p50} / p95 ${r.endToEndMs.p95} ms (100 ms of it is the pretend company); ${r.totalMs} ms in all`);
if (process.argv.includes('--json')) console.log(JSON.stringify(report));
finish();
