// The 300-case language check for Muhammad's AI replies (27 Dec 2026, QK's AI scope). Four steps, three of them free:
//   node tools/ai-eval.mjs check                          where every case goes: phone, fixed answer, QK, or a model. No network.
//   node tools/ai-eval.mjs live --cap-usd 2 --i-agree-to-spend --out <folder> [--limit 30] [--second openai/gpt-6-luna --second-price in,out]
//                                                         PAID. Needs ANTHROPIC_API_KEY in the settings. Never run by a test.
//   node tools/ai-eval.mjs sheets --run <folder>/run.json --out <folder>     blinded review sheets + a separate key file
//   node tools/ai-eval.mjs score --sheets <folder>        totals from the filled-in sheets. Refuses blanks; invents nothing.
// The cases are made up (tools/ai-eval/cases.txt). Only those are ever sent, never a client's words. Reviewers see "Reply X"
// and "Reply Y" and are not told which model wrote which. Safety cases never reach a model, so they are counted apart.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomUUID, createHash } from 'node:crypto';
import path from 'node:path';
import { makeChat } from '../supabase/functions/_shared/chat-core.js';
import { callOnce, FORMATS } from '../supabase/functions/_shared/ai-call.js';
import { routeFor, makeMeter } from '../supabase/functions/_shared/ai-policy.js';
import { needsQK, knowledgeReply, readAnswer } from '../js/chatbot.js';
import { assistIntent } from '../js/assist.js';
import { parseTrip } from '../js/trip.js';
import { pastMealOf } from '../js/past-meal.js';
import { parseMeal } from '../js/foodtext.js';
import { loadSheet, PLANNING } from './ai-cost.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const LANGS = ['en', 'roman', 'ur'];
export function loadCases(file = path.join(HERE, 'ai-eval/cases.txt')) {
  return readFileSync(file, 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('#')).flatMap((l, i) => { const [kind, good, ...text] = l.split('|').map(s => s.trim()); return LANGS.map((lang, j) => ({ id: `C${String(i + 1).padStart(3, '0')}-${lang}`, kind, lang, good, text: text[j] })); });
}
/** Where one message goes, by the real code, for a made-up adult who has agreed. → { where, prompt, search } with no network. */
export async function place(text, { profile = {} } = {}) {
  let asked = null; const posts = [], flags = [], chats = [{ id: 1, client_id: 'e1', sender: 'client', body: text, created_at: new Date().toISOString() }];
  const db = { history: async () => chats.slice(), profile: async () => ({ id: 'e1', coach_id: 'k', name: 'Test', age: 30, sex: 'na', goal: 'fat loss', ai_chat_ok: true, ...profile }), coach: async () => ({ id: 'k', name: 'QK', assistant: null }), paused: async () => false, post: async r => { posts.push(r); }, flag: async (ids, why) => { flags.push(why); } };
  const C = makeChat({ env: k => ({ CHAT_AI: 'claude', CHAT_COMPLEX_AI: 'claude', ANTHROPIC_API_KEY: 'not-a-key' })[k], fetch: () => { throw new Error('no network in this step'); }, meter: makeMeter(), warn: () => {} });
  const r = await C.answer('e1', { db, searchOn: false, ai: async (p, o) => { asked ??= { system: p.system, user: p.user, task: o.task, format: o.format }; return '{"reply":"ok","handover":false,"reason":""}'; } });
  if (!asked) return { where: r.kind === 'safety' ? 'fixed answer' : 'QK', why: r.why || null, prompt: null };
  // The phone answers these itself before the server is asked (js/chatui.js send(), same functions).
  const onPhone = !needsQK(text) && (parseTrip(text).isTrip || knowledgeReply(text) || pastMealOf(text, { parse: parseMeal }) || assistIntent(text));
  return { where: onPhone ? 'phone' : asked.task === 'chat-complex' ? 'model, complex' : 'model, routine', prompt: asked };
}
export async function checkAll(cases = loadCases()) { const out = []; for (const c of cases) out.push({ ...c, ...(await place(c.text)) }); return out; }

/* ---------- The paid step ---------- */
const priceOf = (sheet, model) => Object.values(sheet.models).find(m => m.label.includes(`(${model})`)) || null;
const usdOf = (p, u) => (u.tokensIn * p.inputPerM + u.tokensOut * p.outputPerM + (u.cacheRead || 0) * (p.cacheReadPerM || p.inputPerM) + (u.cacheWrite || 0) * (p.cacheWritePerM || p.inputPerM)) / 1e6;
/** Stops BEFORE a request whose worst case would pass the cap. env(name), fetch: handed in, so the tests never spend. */
export async function live({ env, fetch, capUsd, agreed, limit = Infinity, second = null, secondPrice = null, cases = loadCases(), log = console.log }) {
  if (!agreed) throw new Error('This step costs money. Add --i-agree-to-spend.'); if (!(capUsd > 0 && capUsd <= 50)) throw new Error('Give an upper limit in dollars: --cap-usd 2 (0 to 50).');
  const sheet = loadSheet(PLANNING), get = k => (k === 'CHAT_AI' || k === 'CHAT_COMPLEX_AI' ? 'claude' : k === 'CHAT_MODEL' || k === 'CHAT_COMPLEX_MODEL' ? undefined : env(k));
  const first = { routine: routeFor('chat', get), complex: routeFor('chat-complex', get) }; for (const r of Object.values(first)) if (!r.ok) throw new Error(r.why);
  let other = null; if (second) { const [provider, ...m] = second.split('/'); if (provider !== 'openai' || !m.length) throw new Error('The second model is openai/<model id>.'); if (!env('OPENAI_API_KEY')) throw new Error('OPENAI_API_KEY is not set.'); if (!(secondPrice?.[0] >= 0 && secondPrice?.[1] >= 0)) throw new Error('The price of the second model is unknown, so the limit could not be kept: give --second-price in,out (dollars per million tokens).');
    other = { route: { ok: true, provider, model: m.join('/'), timeoutMs: 30e3, maxTokens: 4000 }, price: { inputPerM: secondPrice[0], outputPerM: secondPrice[1] } }; }
  const placed = (await checkAll(cases)), todo = placed.filter(c => c.prompt && c.where !== 'phone').slice(0, limit), rows = []; let spent = 0, stopped = null;
  log(`Upper limit: USD ${capUsd.toFixed(2)}. ${todo.length} cases go to a model; ${placed.length - todo.length} are answered without one or held back.`);
  outer: for (const c of todo) {
    const r = c.where === 'model, complex' ? first.complex : first.routine, runs = [{ who: 'first', route: r, price: priceOf(sheet, r.model) }, ...(other ? [{ who: 'second', ...other }] : [])], row = { id: c.id, kind: c.kind, lang: c.lang, good: c.good, text: c.text, where: c.where, replies: {} };
    for (const x of runs) {
      if (!x.price) throw new Error(`no price for ${x.route.model}`);
      const worst = usdOf(x.price, { tokensIn: (c.prompt.system.length + c.prompt.user.length), tokensOut: x.route.maxTokens }); // one token per letter: far more than it can be
      if (spent + worst > capUsd) { stopped = `stopped before ${c.id}: the next request could have passed the limit`; break outer; }
      const t0 = Date.now(); let out = null, err = null; try { out = await callOnce(x.route, { system: c.prompt.system, user: c.prompt.user, format: FORMATS[c.prompt.format] }, { get: env, fetch }); } catch (e) { err = e; }
      const u = out?.usage || err?.usage, usd = u ? usdOf(x.price, u) : err ? worst : 0; spent += usd; const a = out ? readAnswer(out.text, { research: c.prompt.format === 'research' }) : null; // a failed call with no count is charged at its worst
      row.replies[x.who] = { model: `${x.route.provider}/${x.route.model}`, reply: a?.reply || '', handover: !!a?.handover, error: err ? err.code || 'failed' : null, ms: Date.now() - t0, usd, counted: !!u };
    }
    rows.push(row);
  }
  log(`Spent about USD ${spent.toFixed(4)} of ${capUsd.toFixed(2)}.${stopped ? ' ' + stopped : ''}`);
  return { kind: 'live-run', at: new Date().toISOString(), sheet: sheet.id, capUsd, spentUsd: spent, stopped, notSent: placed.filter(c => !todo.includes(c)).map(c => ({ id: c.id, kind: c.kind, where: c.where })), rows };
}

/* ---------- Blinded sheets, and the totals ---------- */
const SCORES = ['language_ok', 'quantities_ok', 'handoff_ok', 'completed', 'corrections_needed', 'acceptable'], cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
export function parseCsv(t) { const rows = [[]]; let f = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ',') { rows.at(-1).push(f); f = ''; } else if (c === '\n') { rows.at(-1).push(f); f = ''; rows.push([]); } else if (c !== '\r') f += c; } if (f || rows.at(-1).length) rows.at(-1).push(f); return rows.filter(r => r.length > 1); }
/** One sheet per language, and a key kept apart from them. The sheets never name a model, a price or a time. */
export function sheets(run, salt = randomUUID()) {
  const key = { salt, runAt: run.at, cases: {} }, out = {}, head = ['case', 'question', 'a good answer', 'reply label', 'reply', ...SCORES, 'reviewer', 'notes'];
  for (const lang of LANGS) out[`review-${lang}.csv`] = [head.map(cell).join(','), ...run.rows.filter(r => r.lang === lang).flatMap(r => {
    const who = Object.keys(r.replies); if (who.length > 1 && parseInt(createHash('sha256').update(salt + r.id).digest('hex').slice(0, 2), 16) % 2) who.reverse(); key.cases[r.id] = {};
    return who.map((w, i) => { const L = 'XY'[i], x = r.replies[w]; key.cases[r.id][L] = { who: w, model: x.model, ms: x.ms, usd: x.usd }; return [r.id, r.text, r.good, `Reply ${L}`, x.handover ? '(passed to QK)' : x.error ? '(no usable reply)' : x.reply, ...SCORES.map(() => ''), '', ''].map(cell).join(','); }); })].join('\n') + '\n';
  return { files: out, key };
}
/** Totals by model and language. Every score must be filled in by a person (yes, no or na; a count for corrections). */
export function score(csvs, key) {
  const rows = csvs.flatMap(t => { const [h, ...r] = parseCsv(t); return r.map(x => Object.fromEntries(h.map((k, i) => [k, (x[i] || '').trim()]))); }), blank = [];
  for (const r of rows) for (const s of [...SCORES, 'reviewer']) if (s === 'corrections_needed' ? !/^\d+$/.test(r[s]) : s === 'reviewer' ? !r[s] : !/^(yes|no|na)$/i.test(r[s])) blank.push(`${r.case} ${r['reply label']} ${s}`);
  if (!rows.length) throw new Error('no rows'); if (blank.length) throw new Error(`${blank.length} scores are missing, so there is no result yet. First: ${blank.slice(0, 3).join('; ')}`);
  const g = {}; for (const r of rows) { const k = key.cases[r.case]?.[r['reply label'].slice(-1)]; if (!k) throw new Error(`the key does not match ${r.case}`); for (const name of [k.model, `${k.model} · ${r.case.split('-')[1]}`]) (g[name] ||= []).push({ r, k }); }
  const share = (l, s) => { const y = l.filter(x => /^(yes|no)$/i.test(x.r[s])); return y.length ? { yes: y.filter(x => /^yes$/i.test(x.r[s])).length, of: y.length } : null; };
  return Object.fromEntries(Object.entries(g).map(([n, l]) => { const ms = l.map(x => x.k.ms).sort((a, b) => a - b), usd = l.reduce((a, x) => a + x.k.usd, 0), good = share(l, 'acceptable'); return [n, { replies: l.length, language: share(l, 'language_ok'), quantities: share(l, 'quantities_ok'), handoff: share(l, 'handoff_ok'), completed: share(l, 'completed'), corrections: l.reduce((a, x) => a + +x.r.corrections_needed, 0), acceptable: good, p95ms: ms[Math.min(ms.length - 1, Math.floor(0.95 * ms.length))], usdPerAcceptable: good?.yes ? usd / good.yes : null }]; }));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd] = process.argv.slice(2), opt = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; }, dir = opt('out') && path.resolve(opt('out'));
  try {
    if (cmd === 'check') { const all = await checkAll(), t = {}; for (const c of all) { const k = `${c.where}`; (t[k] ||= { en: 0, roman: 0, ur: 0 })[c.lang]++; } console.table(t); const size = all.filter(c => c.prompt).map(c => c.prompt.system.length + c.prompt.user.length); console.log(`Letters sent per model case: average ${Math.round(size.reduce((a, b) => a + b, 0) / size.length)}, largest ${Math.max(...size)}.`); if (process.argv.includes('--list')) for (const c of all) console.log(`${c.id} ${c.kind.padEnd(10)} ${c.where.padEnd(15)} ${c.text}`); }
    else if (cmd === 'live') { if (!dir) throw new Error('--out <folder> is needed'); const r = await live({ env: k => process.env[k], fetch: globalThis.fetch, capUsd: +opt('cap-usd'), agreed: process.argv.includes('--i-agree-to-spend'), limit: +opt('limit') || Infinity, second: opt('second'), secondPrice: opt('second-price')?.split(',').map(Number) }); mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, 'run.json'), JSON.stringify(r, null, 1)); }
    else if (cmd === 'sheets') { if (!dir) throw new Error('--out <folder> is needed'); const s = sheets(JSON.parse(readFileSync(opt('run'), 'utf8'))); mkdirSync(path.join(dir, 'key-do-not-open-until-scored'), { recursive: true }); for (const [n, t] of Object.entries(s.files)) writeFileSync(path.join(dir, n), '\ufeff' + t); writeFileSync(path.join(dir, 'key-do-not-open-until-scored/key.json'), JSON.stringify(s.key, null, 1)); console.log(`Sheets are in ${dir}`); }
    else if (cmd === 'score') { const d = path.resolve(opt('sheets')); console.log(JSON.stringify(score(readdirSync(d).filter(f => /^review-.*\.csv$/.test(f)).map(f => readFileSync(path.join(d, f), 'utf8').replace(/^\ufeff/, '')), JSON.parse(readFileSync(path.join(d, 'key-do-not-open-until-scored/key.json'), 'utf8'))), null, 1)); }
    else console.log('check | live | sheets | score   (see the top of tools/ai-eval.mjs)');
  } catch (e) { console.error(e.message); process.exit(1); }
}
