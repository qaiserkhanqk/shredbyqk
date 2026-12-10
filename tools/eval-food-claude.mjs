// Comparison test: Claude models on meal photos and voice logs, with real token counts and cost.
//
//   node tools/eval-food-claude.mjs fetch  <dir>          # ~50 labelled meal photos from Wikimedia Commons (free licences)
//   node tools/eval-food-claude.mjs run    <dir> [--cap 5] [--models haiku-low,haiku-medium,sonnet-medium] [--report file]
//   node tools/eval-food-claude.mjs dry    <dir>          # no API: checks the set and the scoring with a mocked client
//
// <dir> must be outside the repo (photos are never committed). Every photo's source, licence and author are written
// to <dir>/manifest.json and into the report. Labels come from the Commons category the photo is filed in, so they say
// which dish it is, not how much: portion error can't be scored on this set.
// Before any paid call: count_tokens for each model, a cost estimate, and a stop if it would pass the cap. While
// running, it stops as soon as the real spend (from response.usage) reaches the cap.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

process.env.FOOD_AI ||= 'mock';
const { makeClaudeFood, costOf, CLAUDE_MODELS, VOICE_SYSTEM, voiceContext } = await import('./food-claude.mjs');
const { evalHooks: H, checkAnswer } = await import('./food-vision-server.mjs');
const N = await import('../js/nutrition.js');
const { parseMeal } = await import('../js/foodtext.js');
const C = await import('../js/foodcloud.js');

// Commons category → app dish ids that count as a correct answer. Weighted to Pakistani / Indian / Gulf food.
const SET = [
  ['Biryani', ['chicken_biryani', 'mutton_biryani', 'hyderabadi_biryani', 'sindhi_biryani', 'bombay_biryani'], 3],
  ['Nihari', ['nihari', 'mutton_nihari'], 2], ['Haleem', ['haleem', 'khichda', 'harees', 'hareesa'], 2],
  ['Karahi', ['chicken_karahi', 'mutton_karahi', 'white_karahi'], 2], ['Samosas', ['samosa', 'keema_samosa'], 2],
  ['Naan', ['naan', 'garlic_naan', 'roghni_naan', 'cheese_naan', 'kulcha'], 2], ['Paratha', ['paratha', 'lachha_paratha', 'aloo_paratha', 'kerala_parotta'], 2],
  ['Chapati', ['roti', 'chapati_thin', 'tandoori_roti'], 2], ['Dal', ['daal_chana', 'daal_masoor', 'daal_moong', 'daal_mash', 'daal_makhani'], 2],
  ['Chana masala', ['cholay'], 2], ['Gulab jamun', ['gulab_jamun'], 2], ['Jalebi', ['jalebi'], 2],
  ['Seekh kebab', ['seekh_kebab'], 2], ['Pakora', ['pakora'], 2], ['Kheer', ['kheer'], 1],
  ['Lassi', ['sweet_lassi', 'salted_lassi', 'mango_lassi'], 1], ['Masala dosa', ['masala_dosa'], 2], ['Idli', ['idli'], 1],
  ['Mandi (food)', ['chicken_mandi', 'lamb_mandi'], 2], ['Kabsa', ['chicken_kabsa', 'chicken_machboos', 'lamb_machboos', 'chicken_mandi'], 2],
  ['Hummus', ['hummus'], 1], ['Falafel', ['falafel', 'falafel_sandwich'], 1], ['Shawarma', ['shawarma', 'doner_kebab'], 2],
  ['Knafeh', ['kunafa'], 1], ['Butter chicken', ['butter_chicken'], 2], ['Palak paneer', ['palak_paneer'], 1],
  ['Pav bhaji', ['pav_bhaji'], 1], ['Pani puri', ['gol_gappay'], 1], ['Rasmalai', ['ras_malai'], 1],
  ['Tabbouleh', ['tabbouleh'], 1], ['Pancakes', ['pancakes'], 1],
];
const FREE = /^(cc[- ]by|cc0|public domain|pd)/i;
const UA = { 'user-agent': 'shred-food-eval/1.0 (offline accuracy test; contact via Wikimedia talk page)' };
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);

async function fetchSet(dir) {
  fs.mkdirSync(path.join(dir, 'img'), { recursive: true });
  const mf = path.join(dir, 'manifest.json'), out = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : [];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const getJSON = async u => { for (let t = 0; t < 5; t++) { const r = await fetch(u, { headers: UA }); const x = await r.text(); try { return JSON.parse(x); } catch { await wait(15e3 * (t + 1)); } } throw new Error('commons busy'); };
  for (const [cat, ids, n] of SET) {
    if (out.some(o => o.category === cat)) continue; // resumable
    const q = new URL('https://commons.wikimedia.org/w/api.php');
    Object.entries({ action: 'query', format: 'json', generator: 'categorymembers', gcmtitle: 'Category:' + cat, gcmtype: 'file', gcmlimit: '40', prop: 'imageinfo', iiprop: 'url|extmetadata|mime|size', iiurlwidth: '1000' }).forEach(([k, v]) => q.searchParams.set(k, v));
    const j = await getJSON(q);
    const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.title.localeCompare(b.title));
    let got = 0;
    for (const p of pages) {
      const ii = p.imageinfo?.[0], md = ii?.extmetadata || {};
      const lic = md.LicenseShortName?.value || '';
      if (got >= n || ii?.mime !== 'image/jpeg' || !FREE.test(lic) || ii.width < 500) continue;
      const file = `${String(out.length + 1).padStart(2, '0')}.jpg`, dest = path.join(dir, 'img', file);
      await wait(2500);
      let r = await fetch(ii.thumburl, { headers: UA }); if (r.status === 429) { await wait(30e3); r = await fetch(ii.thumburl, { headers: UA }); } if (!r.ok) continue;
      fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
      execFileSync('sips', ['-Z', '1000', dest], { stdio: 'ignore' }); // long side ≤ 1000 px, as asked for the eval
      out.push({ file, category: cat, expect: ids, title: p.title, source: ii.descriptionurl, licence: lic, licenceUrl: md.LicenseUrl?.value || '', author: strip(md.Artist?.value), credit: strip(md.Credit?.value) });
      got++;
    }
    console.log(`${cat}: ${got}`); fs.writeFileSync(mf, JSON.stringify(out, null, 2));
  }
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(out, null, 2));
  console.log(`${out.length} photos → ${dir}`);
}

/* ---------- voice set: 100 synthetic transcripts from the app's own dish names ---------- */
const NUM = [['ek', 1], ['do', 2], ['teen', 3], ['aadha', 0.5], ['aik', 1], ['', 1]];
function voiceSet() {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const desi = N.DISHES.filter(d => !/latte|cappuccino|frapp|espresso|macchiato|mocha|americano|cortado|pour_over|cold_brew/.test(d.id));
  const sound = w => w.replace(/ee/g, 'i').replace(/aa/g, 'a').replace(/oo/g, 'u'); // how a recogniser often spells it
  const out = [];
  for (let i = 0; i < 100; i++) {
    const k = 1 + Math.floor(rnd() * 3), dishes = [];
    while (dishes.length < k) { const d = pick(desi); if (!dishes.includes(d)) dishes.push(d); }
    const parts = dishes.map(d => { const [w] = pick(NUM), name = d.name.split(/[(/]/)[0].trim().toLowerCase(); return [w, i % 3 === 0 ? sound(name) : name].filter(Boolean).join(' '); });
    const text = parts.join(pick([' aur ', ', ', ' and ', ' ke saath '])) + pick(['', ' khaya', ' khaye', ' liya']);
    out.push({ text, expect: dishes.map(d => 'dish:' + d.id) });
  }
  return out;
}

const VARIANTS = {
  'haiku-low': [CLAUDE_MODELS.haiku, 'low'], 'haiku-medium': [CLAUDE_MODELS.haiku, 'medium'],
  'sonnet-medium': [CLAUDE_MODELS.sonnet, 'medium'], 'opus-medium': [CLAUDE_MODELS.opus, 'medium'],
};
const OUT_GUESS = { low: 700, medium: 1800 }; // output tokens per photo incl. thinking, for the estimate only

function score(rows) {
  const n = rows.length, top1 = rows.filter(r => r.top1).length, any = rows.filter(r => r.any).length;
  const usd = rows.reduce((a, r) => a + r.usd, 0), ms = rows.map(r => r.ms).sort((a, b) => a - b);
  return { n, top1: top1 / n, any: any / n, usdPer: usd / n, usd, p50: ms[Math.floor(n / 2)], refused: rows.filter(r => r.err).length };
}

async function run(dir, { cap = 5, models = ['haiku-low', 'haiku-medium', 'sonnet-medium'], report, mock = null, voice = true } = {}) {
  const set = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const stat = H.STATIC_PHOTO(H.CATALOGUE), text = H.PHOTO_CONTEXT({}), schema = H.claudeSchema(H.IDS);
  const img = f => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(dir, 'img', f)).toString('base64');
  let spent = 0;
  const clients = {};
  for (const v of models) { const [m, e] = VARIANTS[v]; clients[v] = makeClaudeFood({ client: mock, model: m, effort: e, onUsage: (u, c) => { spent += c; }, log: () => {} }); }

  // 1. Estimate with count_tokens before spending anything.
  let est = 0;
  const vs = voiceSet();
  for (const v of models) {
    const [m, e] = VARIANTS[v];
    const sys = await clients[v].countTokens({ stat, content: [{ type: 'text', text: '.' }], m });
    const one = await clients[v].countTokens({ stat, content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img(set[0].file).split(',')[1] } }, { type: 'text', text }], m });
    const per = one - sys;
    const e1 = costOf(m, { cache_creation_input_tokens: sys, input_tokens: per, output_tokens: OUT_GUESS[e] }) + (set.length - 1) * costOf(m, { cache_read_input_tokens: sys, input_tokens: per, output_tokens: OUT_GUESS[e] });
    console.log(`${v}: system ${sys} tok (cached), photo+question ${per} tok → est $${e1.toFixed(3)} for ${set.length} photos`);
    est += e1;
  }
  if (voice) { const vsys = await clients[models[0]].countTokens({ stat: VOICE_SYSTEM(H.CATALOGUE_TEXT), content: [{ type: 'text', text: '.' }], m: CLAUDE_MODELS.haiku }); const ve = costOf(CLAUDE_MODELS.haiku, { cache_creation_input_tokens: vsys, input_tokens: 300 * vs.length, cache_read_input_tokens: vsys * vs.length, output_tokens: 600 * vs.length }); console.log(`voice (Haiku low, ${vs.length}): est $${ve.toFixed(3)}`); est += ve; }
  console.log(`estimate $${est.toFixed(2)} (cap $${cap})`);
  if (est > cap) { console.log('over the cap: stopped before any paid call'); return null; }

  // 2. Photos.
  const results = {};
  for (const v of models) {
    const [m, e] = VARIANTS[v], rows = [];
    const one = async ph => {
      if (spent >= cap) return;
      const t0 = Date.now(), before = spent;
      try {
        const a = checkAnswer(await clients[v].askPhoto({ image: img(ph.file), stat, text, schema, model: m, effort: e, timeout: 90e3 }), H.IDS);
        const dishes = (a.items || []).map(i => i.dish);
        rows.push({ file: ph.file, cat: ph.category, said: dishes.join('+') || '-', top1: ph.expect.includes(dishes[0]), any: dishes.some(d => ph.expect.includes(d)), usd: spent - before, ms: Date.now() - t0 });
      } catch (err) { rows.push({ file: ph.file, cat: ph.category, said: 'ERR ' + (err.code || err.status || err.message), top1: false, any: false, usd: spent - before, ms: Date.now() - t0, err: true }); }
    };
    await one(set[0]); // first call writes the cache; the rest read it
    for (let i = 1; i < set.length; i += 4) await Promise.all(set.slice(i, i + 4).map(one));
    results[v] = { rows: rows.sort((a, b) => a.file.localeCompare(b.file)), ...score(rows) };
    console.log(`${v}: top-1 ${(results[v].top1 * 100).toFixed(0)}%, any ${(results[v].any * 100).toFixed(0)}%, $${results[v].usdPer.toFixed(5)}/photo, spent so far $${spent.toFixed(3)}`);
  }

  // 3. Voice: the phone's matcher alone, then the matcher + Claude fallback when it was unsure.
  let vres = null;
  if (voice && spent < cap) {
    const cf = makeClaudeFood({ client: mock, model: CLAUDE_MODELS.haiku, effort: 'low', onUsage: (u, c) => { spent += c; }, log: () => {} });
    const dishKeys = H.IDS.map(i => 'dish:' + i), rows = [];
    const item = async x => {
      const local = parseMeal(x.text), found = local.items.map(i => `${i.ref.t}:${i.ref.id}`);
      const unsure = C.needsCloud(local);
      let cloud = [], usd = 0, ms = 0;
      if (unsure && spent < cap) {
        const sl = H.resolveShortlist(C.shortlistFor(local, N.search)), allowed = new Set([...dishKeys, ...sl.map(s => s.key)]);
        const t0 = Date.now(), b = spent;
        try { cloud = (await cf.parseVoice({ text: x.text, shortlist: sl, catalogueText: H.CATALOGUE_TEXT, allowed, model: CLAUDE_MODELS.haiku })).items.filter(i => i.id !== 'other' && i.confidence >= 0.4).map(i => i.id); } catch {}
        usd = spent - b; ms = Date.now() - t0;
      }
      const hit = list => x.expect.filter(e => list.includes(e)).length;
      const merged = [...new Set([...found, ...cloud])];
      rows.push({ text: x.text, expect: x.expect, local: found, cloud, unsure, rLocal: hit(found) / x.expect.length, rBoth: hit(merged) / x.expect.length, pLocal: found.length ? hit(found) / found.length : 1, pBoth: merged.length ? hit(merged) / merged.length : 1, usd, ms });
    };
    for (let i = 0; i < vs.length; i += 5) await Promise.all(vs.slice(i, i + 5).map(item));
    const avg = k => rows.reduce((a, r) => a + r[k], 0) / rows.length, called = rows.filter(r => r.unsure);
    vres = { rows, n: rows.length, called: called.length, recallLocal: avg('rLocal'), recallBoth: avg('rBoth'), precLocal: avg('pLocal'), precBoth: avg('pBoth'), usd: rows.reduce((a, r) => a + r.usd, 0), usdPerCall: called.length ? called.reduce((a, r) => a + r.usd, 0) / called.length : 0, p50: called.map(r => r.ms).sort((a, b) => a - b)[Math.floor(called.length / 2)] || 0 };
    console.log(`voice: recall ${(vres.recallLocal * 100).toFixed(0)}% → ${(vres.recallBoth * 100).toFixed(0)}% with Claude on ${vres.called} unsure logs, $${vres.usdPerCall.toFixed(5)}/call`);
  }
  console.log(`total spent $${spent.toFixed(3)}`);
  const res = { date: new Date().toISOString().slice(0, 10), set, results, voice: vres, spent, est, cap };
  if (report) fs.writeFileSync(report.replace(/\.md$/, '.json'), JSON.stringify(res, null, 2));
  return res;
}

const [cmd, dir, ...rest] = process.argv.slice(2);
const opt = k => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : undefined; };
if (import.meta.url === `file://${process.argv[1]}`) {
  if (!dir) { console.log('usage: node tools/eval-food-claude.mjs fetch|run|dry <dir outside the repo>'); process.exit(1); }
  if (path.resolve(dir).startsWith(path.resolve(new URL('..', import.meta.url).pathname))) { console.log('the photo folder must be outside the repo'); process.exit(1); }
  if (cmd === 'fetch') await fetchSet(dir);
  else if (cmd === 'run') await run(dir, { cap: +(opt('cap') || 5), models: (opt('models') || 'haiku-low,haiku-medium,sonnet-medium').split(','), report: opt('report'), voice: !rest.includes('--no-voice') });
  else if (cmd === 'dry') {
    // A mocked client that answers with the first expected dish: proves scoring, budgeting and the report path without cost.
    const set = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const create = async p => { const t = JSON.stringify(p.messages); const ph = set.find(s => t.length > 0 && Math.random() < 2) ; return { model: p.model, stop_reason: 'end_turn', usage: { input_tokens: 1200, cache_read_input_tokens: 9000, output_tokens: 400 }, content: [{ type: 'text', text: p.output_config.format.schema.properties.scene ? JSON.stringify({ setting: 'home', scene: 'plate', items: [{ dish: ph.expect[0], alternative: 'none', other_name: '', servings: 1, meat_share: 'na', oil: 'na', confidence: 0.9, grams: 250 }] }) : '{"items":[]}' }] }; };
    const mock = { messages: { create, countTokens: async () => ({ input_tokens: 9000 }) }, beta: { messages: { create } } };
    await run(dir, { mock, models: ['haiku-low'], cap: 5 });
  }
}
export { voiceSet, score, run };
