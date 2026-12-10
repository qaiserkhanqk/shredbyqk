// Food-photo comparison across providers on the same photos, prompt, schema and dish list (the app's 384 dishes).
//
//   node tools/eval-food-photos.mjs fetch <dir>                    # extra South Asian / Gulf photos from Wikimedia Commons (free licences)
//   node tools/eval-food-photos.mjs run <dir> [<dir2>] [--models a,b] [--cap 3] [--skip f1,f2]
//
// Each <dir> holds manifest.json + img/ (the format of tools/eval-food-claude.mjs). Models without a key are skipped.
// Claude: tools/food-claude.mjs (cached system prompt, structured output). Gemini and OpenAI: the server's own request
// shape (tools/food-vision-server.mjs), with the fixed prompt first so their automatic caching applies.
// "cascade" is scored from the Haiku and Sonnet runs on the same photos: Haiku's answer is kept when the server's own
// sureEnough() says it is clear; otherwise Sonnet's answer (and both costs) count. Results: <dir>/photo-compare.json.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

process.env.FOOD_AI ||= 'mock';
const { makeClaudeFood, CLAUDE_MODELS } = await import('./food-claude.mjs');
const { evalHooks: H, checkAnswer, sureEnough, toGeminiSchema } = await import('./food-vision-server.mjs');

// Commons category → dish ids that count as right. Added 2026-12-10 to weight the set to Shred's users.
const SET2 = [
  ['Seekh kebabs', ['seekh_kebab', 'reshmi_kebab', 'gola_kebab'], 2], ['Chapli kebab', ['chapli_kebab'], 2], ['Shami kebab', ['shami_kebab'], 1],
  ['Chicken tikka', ['chicken_tikka', 'chicken_tikka_chest', 'malai_boti', 'chicken_boti'], 2], ['Tandoori chicken', ['chicken_tikka', 'chargha', 'chicken_tikka_chest'], 2],
  ['Halwa puri', ['halwa_puri', 'puri', 'suji_halwa', 'cholay'], 2], ['Paya (food)', ['paye'], 1], ['Rajma', ['rajma'], 1], ['Sarson da saag', ['sarson_saag'], 1],
  ['Pulao', ['chicken_pulao', 'beef_pulao', 'kabuli_pulao', 'matar_pulao', 'uzbek_plov'], 2], ['Korma', ['chicken_qorma', 'mutton_qorma'], 2],
  ['Masala dosa', ['masala_dosa'], 2], ['Knafeh', ['kunafa'], 1], ['Kunafa', ['kunafa'], 1], ['Pani puri', ['gol_gappay'], 2], ['Luqaimat', ['luqaimat'], 1],
  ['Harees', ['harees', 'hareesa', 'haleem'], 1], ['Machboos', ['chicken_machboos', 'lamb_machboos', 'fish_machboos', 'chicken_kabsa'], 2],
  ['Manakish', ['manakish_zaatar', 'manakish_cheese', 'manakish_meat'], 2], ['Fattoush', ['fattoush'], 1], ['Shish taouk', ['shish_tawook'], 1],
  ['Baba ghanoush', ['mutabbal'], 1], ['Ful medames', ['foul_medames'], 1], ['Kibbeh', ['kibbeh'], 1], ['Baklava', ['baklava'], 1], ['Umm Ali', ['umm_ali'], 1],
  ['Gajar ka halwa', ['gajar_halwa'], 1], ['Aloo gobi', ['aloo_gobi'], 1], ['Kachori', ['kachori'], 1], ['Kulfi', ['kulfi'], 1], ['Medu vada', ['medu_vada'], 1],
  ['Dahi vada', ['dahi_bhalla'], 1], ['Chole bhature', ['cholay', 'puri'], 1], ['Masala chai', ['chai', 'karak_chai', 'kashmiri_chai'], 1], ['Falooda', ['falooda'], 1],
];
const FREE = /^(cc[- ]by|cc0|public domain|pd)/i;
// The names Commons actually files these under (the first names above found no photos).
SET2.push(
  ['Seekh kabab', ['seekh_kebab', 'reshmi_kebab', 'gola_kebab'], 2], ['Sarson ka saag', ['sarson_saag'], 1], ['Masala Dosa', ['masala_dosa'], 2],
  ['Kanafeh', ['kunafa'], 1], ['Pani Puri', ['gol_gappay'], 1], ['Panipuri', ['gol_gappay'], 1], ['Gajar ka halwa', ['gajar_halwa'], 1],
  ['Dahi vadas', ['dahi_bhalla'], 1], ['Dahi Bhalla', ['dahi_bhalla'], 1], ['Medu Vada', ['medu_vada'], 1], ['Chhole bhature', ['cholay', 'puri'], 1],
);
const UA = { 'user-agent': 'shred-food-eval/1.0 (offline accuracy test)' };
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
const wait = ms => new Promise(r => setTimeout(r, ms));

async function fetchSet(dir, start = 46) {
  fs.mkdirSync(path.join(dir, 'img'), { recursive: true });
  const mf = path.join(dir, 'manifest.json'), out = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : [];
  const getJSON = async u => { for (let t = 0; t < 5; t++) { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30e3) }).catch(() => ({ text: async () => '' })); const x = await r.text(); try { return JSON.parse(x); } catch { await wait(20e3 * (t + 1)); } } throw new Error('commons busy'); };
  for (const [cat, ids, n] of SET2) {
    if (out.some(o => o.category === cat)) continue;
    const q = new URL('https://commons.wikimedia.org/w/api.php');
    Object.entries({ action: 'query', format: 'json', generator: 'categorymembers', gcmtitle: 'Category:' + cat, gcmtype: 'file', gcmlimit: '40', prop: 'imageinfo', iiprop: 'url|extmetadata|mime|size', iiurlwidth: '1000' }).forEach(([k, v]) => q.searchParams.set(k, v));
    const j = await getJSON(q);
    const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.title.localeCompare(b.title));
    let got = 0;
    for (const p of pages) {
      const ii = p.imageinfo?.[0], md = ii?.extmetadata || {}, lic = md.LicenseShortName?.value || '';
      if (got >= n || ii?.mime !== 'image/jpeg' || !FREE.test(lic) || ii.width < 500) continue;
      const file = `${String(start + out.length).padStart(2, '0')}.jpg`, dest = path.join(dir, 'img', file);
      await wait(4000);
      const get = () => fetch(ii.thumburl, { headers: UA, signal: AbortSignal.timeout(30e3) }).catch(() => ({ ok: false, status: 0 })); let r = await get(); if (r.status === 429) { await wait(45e3); r = await get(); } if (!r.ok) continue;
      fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
      execFileSync('sips', ['-Z', '1000', dest], { stdio: 'ignore' });
      out.push({ file, category: cat, expect: ids, title: p.title, source: ii.descriptionurl, licence: lic, licenceUrl: md.LicenseUrl?.value || '', author: strip(md.Artist?.value), credit: strip(md.Credit?.value) });
      got++;
    }
    console.log(`${cat}: ${got}`); fs.writeFileSync(mf, JSON.stringify(out, null, 2));
  }
  console.log(`${out.length} photos → ${dir}`);
}

/* ---------- providers ---------- */
// $ per 1M tokens, fetched 2026-12-10 (URLs in the report).
const PRICE = {
  'gemini-4-hydrogen': { in: 1.5, cached: 0.075, out: 7.5 }, 'gemini-3.8-flash': { in: 0.75, cached: 0.075, out: 3.75 }, 'gemini-3.5-flash-lite': { in: 0.30, cached: 0.03, out: 2.5 },
  'gemini-4-carbon': { in: 4, cached: 0.2, out: 20 }, 'gemini-3.1-pro-preview': { in: 2, cached: 0.2, out: 12 },
  'gpt-6.2-sol': { in: 2, cached: 0.1, out: 10 }, 'gpt-6.1-terra': { in: 1, cached: 0.05, out: 5 }, 'gpt-5.4-mini': { in: 0.75, cached: 0.075, out: 4.5 }, 'gpt-5.4-nano': { in: 0.2, cached: 0.02, out: 1.25 },
};
const MODELS = {
  'haiku-medium': { kind: 'claude', model: CLAUDE_MODELS.haiku, effort: 'medium', key: 'ANTHROPIC_API_KEY' },
  'sonnet-medium': { kind: 'claude', model: CLAUDE_MODELS.sonnet, effort: 'medium', key: 'ANTHROPIC_API_KEY' },
  'gemini-3.8-flash': { kind: 'gemini', model: 'gemini-3.8-flash', key: 'GEMINI_API_KEY' },
  'gemini-4-hydrogen': { kind: 'gemini', model: 'gemini-4-hydrogen', key: 'GEMINI_API_KEY' },
  'gemini-3.5-flash-lite': { kind: 'gemini', model: 'gemini-3.5-flash-lite', key: 'GEMINI_API_KEY' },
  'gemini-4-carbon': { kind: 'gemini', model: 'gemini-4-carbon', key: 'GEMINI_API_KEY' },
  'gpt-6.2-sol': { kind: 'openai', model: 'gpt-6.2-sol', key: 'OPENAI_API_KEY' },
  'gpt-5.4-mini': { kind: 'openai', model: 'gpt-5.4-mini', key: 'OPENAI_API_KEY' },
};
const cost = (m, inTok, cached, out) => { const p = PRICE[m]; return ((inTok - cached) * p.in + cached * p.cached + out * p.out) / 1e6; };

async function askGemini(model, image, stat, text) {
  const [, mime, data] = image.match(/^data:(image\/[a-z]+);base64,(.+)$/);
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(90e3), headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: stat }, { text }, { inline_data: { mime_type: mime, data } }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: toGeminiSchema(H.claudeSchema(H.IDS)), thinkingConfig: { thinkingLevel: process.env.GEMINI_THINKING_LEVEL || 'low' } } }) });
  if (!r.ok) throw Object.assign(new Error(`gemini ${r.status} ${(await r.text()).slice(0, 200)}`), { status: r.status });
  const j = await r.json(), u = j.usageMetadata || {};
  return { a: JSON.parse(j.candidates[0].content.parts.map(p => p.text || '').join('')), usd: cost(model, u.promptTokenCount || 0, u.cachedContentTokenCount || 0, (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) };
}
async function askOpenAI(model, image, stat, text) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(90e3), headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: JSON.stringify({ model, reasoning_effort: process.env.OPENAI_REASONING || 'low', response_format: { type: 'json_schema', json_schema: { name: 'plate', strict: true, schema: H.claudeSchema(H.IDS) } }, messages: [{ role: 'user', content: [{ type: 'text', text: stat }, { type: 'text', text }, { type: 'image_url', image_url: { url: image } }] }] }) });
  if (!r.ok) throw Object.assign(new Error(`openai ${r.status} ${(await r.text()).slice(0, 200)}`), { status: r.status });
  const j = await r.json(), u = j.usage || {};
  return { a: JSON.parse(j.choices[0].message.content), usd: cost(model, u.prompt_tokens || 0, u.prompt_tokens_details?.cached_tokens || 0, u.completion_tokens || 0) };
}

const summary = rows => { const n = rows.length, ms = rows.map(r => r.ms).sort((a, b) => a - b); return { n, top1: rows.filter(r => r.top1).length / n, any: rows.filter(r => r.any).length / n, usdPer: rows.reduce((a, r) => a + r.usd, 0) / n, p50: ms[Math.floor(n / 2)], errors: rows.filter(r => r.err).length }; };

async function run(dirs, { models, cap, skip }) {
  const photos = dirs.flatMap(d => JSON.parse(fs.readFileSync(path.join(d, 'manifest.json'), 'utf8')).map(p => ({ ...p, dir: d, key: path.basename(d) + '/' + p.file }))).filter(p => !skip.includes(p.key) && !skip.includes(p.file));
  const stat = H.STATIC_PHOTO(H.CATALOGUE), text = H.PHOTO_CONTEXT({}), schema = H.claudeSchema(H.IDS);
  const img = p => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(p.dir, 'img', p.file)).toString('base64');
  const outFile = path.join(dirs[dirs.length - 1], 'photo-compare.json');
  const res = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : { results: {} };
  let spent = 0;
  for (const name of models) {
    const M = MODELS[name];
    if (!M) { console.log(`${name}: unknown`); continue; }
    if (!process.env[M.key]) { console.log(`${name}: skipped, no ${M.key}`); continue; }
    const prev = res.results[name]?.rows || [], done = new Set(prev.map(r => r.key)), rows = [...prev];
    const claude = M.kind === 'claude' ? makeClaudeFood({ model: M.model, effort: M.effort, onUsage: () => {}, log: () => {} }) : null;
    const one = async p => {
      if (done.has(p.key) || spent >= cap) return;
      const t0 = Date.now();
      try {
        let a, usd;
        if (claude) { let c = 0; const cl = makeClaudeFood({ model: M.model, effort: M.effort, onUsage: (u, x) => { c += x; }, log: () => {} }); a = await cl.askPhoto({ image: img(p), stat, text, schema, model: M.model, effort: M.effort, timeout: 90e3 }); usd = c; }
        else ({ a, usd } = await (M.kind === 'gemini' ? askGemini : askOpenAI)(M.model, img(p), stat, text));
        a = checkAnswer(a, H.IDS); spent += usd;
        const dishes = (a.items || []).map(i => i.dish);
        rows.push({ key: p.key, cat: p.category, said: dishes.join('+') || '-', top1: p.expect.includes(dishes[0]), any: dishes.some(d => p.expect.includes(d)), sure: sureEnough(a), conf: (a.items || []).map(i => +(+i.confidence).toFixed(2)), usd, ms: Date.now() - t0 });
      } catch (e) { rows.push({ key: p.key, cat: p.category, said: 'ERR ' + String(e.code || e.status || e.message).slice(0, 80), top1: false, any: false, sure: false, usd: 0, ms: Date.now() - t0, err: true }); }
    };
    void claude;
    const todo = photos.filter(p => !done.has(p.key));
    if (todo.length) { await one(todo[0]); for (let i = 1; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(one)); }
    res.results[name] = { rows: rows.sort((a, b) => a.key.localeCompare(b.key)) };
    fs.writeFileSync(outFile, JSON.stringify(res, null, 2));
    console.log(`${name}: spent so far $${spent.toFixed(3)}`);
  }
  // Report on the photos asked about now (so a rerun with --skip scores the cleaned set).
  const keys = new Set(photos.map(p => p.key)), table = {};
  for (const [name, r] of Object.entries(res.results)) { const rows = r.rows.filter(x => keys.has(x.key)); if (rows.length) table[name] = summary(rows); }
  const hk = res.results['haiku-medium']?.rows, sn = res.results['sonnet-medium']?.rows;
  if (hk && sn) {
    const S = Object.fromEntries(sn.map(r => [r.key, r]));
    const rows = hk.filter(h => keys.has(h.key) && S[h.key]).map(h => h.sure ? { ...h } : { ...S[h.key], usd: h.usd + S[h.key].usd, ms: h.ms + S[h.key].ms, escalated: true });
    table['cascade (Haiku, Sonnet if unsure)'] = { ...summary(rows), escalated: rows.filter(r => r.escalated).length / rows.length };
  }
  const pc = x => (x * 100).toFixed(0) + '%';
  for (const [k, v] of Object.entries(table)) console.log(`${k.padEnd(36)} n ${v.n}  top-1 ${pc(v.top1)}  any ${pc(v.any)}  $${v.usdPer.toFixed(5)}/photo  p50 ${(v.p50 / 1000).toFixed(1)} s${v.escalated != null ? `  escalated ${pc(v.escalated)}` : ''}${v.errors ? `  errors ${v.errors}` : ''}`);
  res.table = table; res.date = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(outFile, JSON.stringify(res, null, 2));
  return table;
}

const args = process.argv.slice(2), cmd = args[0];
const opt = k => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
const dirs = args.slice(1).filter((a, i, all) => !a.startsWith('--') && !(all[i - 1] || '').startsWith('--'));
if (import.meta.url === `file://${process.argv[1]}`) {
  const repo = path.resolve(new URL('..', import.meta.url).pathname);
  if (!dirs.length || dirs.some(d => path.resolve(d).startsWith(repo))) { console.log('usage: node tools/eval-food-photos.mjs fetch|run <dir outside the repo> [...]'); process.exit(1); }
  if (cmd === 'fetch') await fetchSet(dirs[0]);
  else if (cmd === 'run') await run(dirs, { models: (opt('models') || 'haiku-medium,sonnet-medium,gemini-3.8-flash,gemini-4-hydrogen,gemini-4-carbon,gpt-6.2-sol,gpt-5.4-mini').split(','), cap: +(opt('cap') || 3), skip: (opt('skip') || '').split(',').filter(Boolean) });
}
