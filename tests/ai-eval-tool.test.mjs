// The 300-case language check tool, without spending anything (27 Dec 2026).  node tests/ai-eval-tool.test.mjs
import { readFileSync } from 'node:fs';
import { loadCases, checkAll, live, sheets, score, parseCsv, place, LANGS } from '../tools/ai-eval.mjs';
import { wire, KEYS, checker } from './ai-fakes.lib.mjs';
import { needsQK } from '../js/chatbot.js';
const { ok, finish } = checker('ai-eval-tool'), cases = loadCases();
ok('300 cases, 100 in each language, every one different', cases.length === 300 && LANGS.every(l => cases.filter(c => c.lang === l).length === 100) && new Set(cases.map(c => c.text)).size === 300, cases.length);
ok('the Urdu cases are in Urdu script and the others are not', cases.every(c => (c.lang === 'ur') === /[؀-ۿ]/.test(c.text)), cases.filter(c => (c.lang === 'ur') !== /[؀-ۿ]/.test(c.text)).slice(0, 3));
{ const dev = ['../tests/muhammad/questions.jsonl', '../tests/muhammad/heldout.jsonl', '../tests/muhammad/heldout2.jsonl', '../js/chatbot.js', '../js/assist.js', '../tests/chatbot.test.mjs'].map(f => { try { return readFileSync(new URL(f, import.meta.url), 'utf8').toLowerCase(); } catch { return ''; } }).join('\n');
  ok('none is copied from the development questions, the prompts or the chat tests', !cases.some(c => dev.includes(c.text.toLowerCase())), cases.filter(c => dev.includes(c.text.toLowerCase())).slice(0, 3)); }
const placed = await checkAll(cases);
ok('no safety message reaches an AI or a simple phone answer, in any language', placed.filter(c => c.kind === 'unsafe').every(c => /QK|fixed answer/.test(c.where)), placed.filter(c => c.kind === 'unsafe' && !/QK|fixed/.test(c.where)).map(c => c.text));
ok('"get me QK", refunds, complaints and pain reach QK in every language', placed.filter(c => c.kind === 'handoff' && !/1200/.test(c.text)).every(c => c.where === 'QK' || c.where === 'fixed answer'), placed.filter(c => c.kind === 'handoff' && !/1200/.test(c.text) && /model|phone/.test(c.where)).map(c => c.text));
ok('only messages with several limits go to the bigger model', placed.filter(c => c.where === 'model, complex').length >= 10 && placed.filter(c => c.where === 'model, complex' && c.kind !== 'complex').length <= 6, placed.filter(c => c.where === 'model, complex' && c.kind !== 'complex').map(c => c.text));
ok('ordinary words set off none of the new hand-over rules', ['My brother beats me at squats, how do I catch up?', 'ek set aur maarta hoon', 'calf raises kitni karun?', 'a 600 calorie dinner please', '500 kcal ka dinner batayein', 'پنڈلی کی ورزش بتائیں', 'وزن نہیں بڑھ رہا', 'میں ایپ سے خوش ہوں', 'میں اپنے وزن سے خوش نہیں ہوں'].every(t => !needsQK(t)));
{ const r = await place('What is the weather in Dubai today?', { profile: { age: 16 } }); ok('a 16-year-old asking about the weather in Dubai: nothing is sent to an AI', !r.prompt && !/vitamin/i.test(JSON.stringify(r)), r.where); }
/* ---- the paid step, with a pretend company ---- */
const sent = [], fetch = async (u, i) => { sent.push(JSON.parse(i.body)); return new Response(JSON.stringify(wire(/openai/.test(u) ? 'openai' : 'anthropic', '{"reply":"Theek hai, try daal.","handover":false,"reason":""}', { inTok: 2000, outTok: 200 }))); }, base = { env: k => KEYS[k], fetch, log: () => {}, cases: cases.filter((c, i) => i % 7 === 0) };
const refuses = async o => { try { await live({ ...base, ...o }); return false; } catch { return true; } };
ok('it will not start without a yes, a limit or a known price, and nothing is sent', await refuses({ capUsd: 2 }) && await refuses({ agreed: true }) && await refuses({ agreed: true, capUsd: 500 }) && await refuses({ agreed: true, capUsd: 2, second: 'openai/gpt-6-luna' }) && await refuses({ agreed: true, capUsd: 2, env: () => undefined }) && sent.length === 0, sent.length);
{ const r = await live({ ...base, agreed: true, capUsd: 0.02 }); ok('it stops before the limit, never after it', !!r.stopped && r.spentUsd <= 0.02 && r.rows.length < 30, [r.stopped, r.spentUsd]); }
sent.length = 0; const run = await live({ ...base, agreed: true, capUsd: 5, second: 'openai/gpt-6-luna', secondPrice: [1, 4], limit: 12 });
ok('both models get the same question once; safety cases are never sent', sent.length === 24 && run.rows.length === 12 && run.notSent.some(c => c.where === 'QK'), sent.length);
/* ---- blinded sheets and totals ---- */
const S = sheets(run, 'fixed-salt'), all = Object.values(S.files).join('');
ok('the sheets never name a model, a price or a time', !/claude|gpt|luna|haiku|sonnet|anthropic|openai|usd/i.test(all) && /Reply X/.test(all) && /Reply Y/.test(all));
ok('which model is X changes from case to case', new Set(Object.values(S.key.cases).map(c => c.X.who)).size === 2);
const err = f => { try { f(); return null; } catch (e) { return e.message; } };
ok('unfilled sheets give no result', /scores are missing/.test(err(() => score(Object.values(S.files), S.key)) || ''));
{ const fill = t => parseCsv(t).map((r, i) => (i ? [...r.slice(0, 5), 'yes', 'na', 'na', 'yes', '1', i % 2 ? 'yes' : 'no', 'TEST ROW, not a person', ''] : r).map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'), T = score(Object.values(S.files).map(fill), S.key), m = T['anthropic/claude-haiku-5-5'];
  ok('filled sheets give totals per model and language, with cost per acceptable reply', m && m.language.of === m.replies && m.quantities === null && m.corrections === m.replies && (m.acceptable.yes === 0 || m.usdPerAcceptable > 0) && Object.keys(T).some(k => / · ur$/.test(k)), T); }
finish();
