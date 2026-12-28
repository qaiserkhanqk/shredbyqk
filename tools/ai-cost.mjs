// AI cost model (25 Dec 2026, Implementation Brief 01 section 6).
// Prices come from a DATED price sheet (tools/ai-pricing/*.json), never from this file. Volumes come from a scenario.
// Two kinds of result are kept apart and labelled:
//   modelled  cost(sheet, scenario)      what a month WOULD cost at the sheet's prices if usage matched the scenario
//   observed  observedCost(sheet, snap)  what the counts this server actually recorded (tools/ai-policy.mjs meter)
//                                        would cost at the sheet's prices
// Neither is an invoice. No message text, ids, media or keys are read here: only counts.
//   node tools/ai-cost.mjs                      every scenario on the frozen fixture and on the planning sheet
//   node tools/ai-cost.mjs views                the three separate views at 20, 100 and 1,000 clients
//   node tools/ai-cost.mjs --sheet <file> --json
import { readFileSync, existsSync } from 'node:fs';
import { routeFor } from '../supabase/functions/_shared/ai-policy.js';
import { LIMITS } from '../supabase/functions/_shared/ai-limits.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ai-pricing');
export const FIXTURE = path.join(DIR, 'fixture-brief01.json');
export const PLANNING = path.join(DIR, 'planning-current.json');
const M = 1e6, num = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Read and check a price sheet. Throws with every problem named: a sheet with a missing or negative price never prices anything. */
export function loadSheet(file) {
  const s = JSON.parse(readFileSync(file, 'utf8')), bad = [];
  if (!s.id) bad.push('id'); if (!['fixture', 'planning'].includes(s.kind)) bad.push('kind (fixture or planning)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.asOf || '')) bad.push('asOf (a date)'); if (s.currency !== 'USD') bad.push('currency (USD)');
  if (!num(s.fx?.PKR) || !s.fx?.source || !s.fx?.asOf) bad.push('fx.PKR with its source and date');
  for (const [k, m] of Object.entries(s.models || {})) { if (!num(m.inputPerM) || !num(m.outputPerM)) bad.push(`models.${k} input and output price`); if (!m.source) bad.push(`models.${k}.source`); }
  for (const [k, v] of Object.entries(s.routing || {})) if (!s.models?.[v]) bad.push(`routing.${k} names a model the sheet does not price: ${v}`);
  for (const k of ['chatRoutine', 'chatComplex', 'report', 'caption', 'photo']) if (!s.routing?.[k]) bad.push(`routing.${k}`);
  if (!num(s.stt?.perBilledHour) || !s.stt?.source) bad.push('stt.perBilledHour with its source'); if (!num(s.tts?.perMChars) || !s.tts?.source) bad.push('tts.perMChars with its source');
  if (bad.length) throw new Error(`price sheet ${path.basename(file)} is not usable: ${bad.join('; ')}`);
  return Object.freeze(s);
}

/** The brief's 30-day scenario for 1,000 active clients. Every number is an ASSUMPTION until measured usage replaces it. */
export const BASE = Object.freeze({
  name: 'brief-01 base', days: 30, clients: 1000, billingAccounts: 1,
  perClient: Object.freeze({ chats: 100, complexChats: 5, photos: 90, photoRecheckShare: 0.2, photoRechecks: 2, captions: 50, reports: 5, voiceBilledMinutes: 30, voiceClips: 0, spokenChars: 20000, searches: 0 }),
  tokens: Object.freeze({ routine: { in: 3000, out: 300 }, complex: { in: 6000, out: 1000 }, report: { in: 6000, out: 1000 }, caption: { in: 1000, out: 200 }, photo: { fixed: 14000, variable: 2000, out: 300 } }),
  // Reuse of the fixed (non-personal) part of the photo request across calls. mode 'cache': the reused share is a cache
  // read and the rest is a cache write. mode 'none': no caching at all, every token is ordinary input.
  photoReuse: Object.freeze({ mode: 'cache', share: 0.85 }),
  retryShare: 0,                    // extra calls from retries, as a share of model calls
  available: Object.freeze({ chat: true, photo: true, captions: true, reports: true, voiceIn: true, voiceOut: true }),
  routing: null,                    // null = the sheet's own routing
});
const merge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? merge(a[k], v) : v; return o; };
export const scenario = (over = {}) => merge(BASE, over);
/** The variations the brief asks for. "premium" is a judgement about what premium means here and says so. */
export const SCENARIOS = Object.freeze({
  base: { name: '85% reuse of the fixed photo input (base)' },
  zeroReuse: { name: 'zero reuse (no caching at all)', photoReuse: { mode: 'none', share: 0 } },
  writesNoHits: { name: 'cache writes without hits (worst case of caching)', photoReuse: { mode: 'cache', share: 0 } },
  reuse50: { name: '50% reuse', photoReuse: { mode: 'cache', share: 0.5 } },
  reuse85: { name: '85% reuse', photoReuse: { mode: 'cache', share: 0.85 } },
  photosDoubled: { name: 'photos doubled', perClient: { photos: 180 } },
  voiceDoubled: { name: 'voice doubled (minutes and spoken characters)', perClient: { voiceBilledMinutes: 60, spokenChars: 40000 } },
  // [J] "premium usage": every chat, report and caption on the stronger model; photos unchanged. A judgement, not a plan.
  premium: { name: 'premium usage [J: every language call on the stronger model]', routing: { chatRoutine: 'strong', report: 'strong', caption: 'strong' } },
});
/** Planning figures from the brief. A warning line only: nothing here switches a feature off or lowers a check. */
export const BUDGET_PKR = Object.freeze({ targetLow: 100000, targetHigh: 120000, reserve: 150000 });

/** Modelled monthly cost. Returns { kind:'modelled', sheet, lines:[…], totals:{…}, budget:{…} }. */
export function cost(sheet, sc = BASE) {
  const s = scenario(sc), n = s.clients, P = s.perClient, T = s.tokens, R = { ...sheet.routing, ...(s.routing || {}) }, A = s.available, lines = [];
  const model = (feature, route, calls, parts) => {
    const m = sheet.models[route]; if (!m) throw new Error(`no price for ${route}`);
    const price = { input: m.inputPerM, output: m.outputPerM, cacheWrite: m.cacheWritePerM, cacheRead: m.cacheReadPerM };
    let usd = 0; const tokens = {};
    for (const [k, perCall] of Object.entries(parts)) {
      if (!perCall) { tokens[k] = 0; continue; }
      if (!num(price[k])) throw new Error(`${sheet.id}: ${route} has no ${k} price, but the scenario for ${feature} needs one`);
      tokens[k] = calls * perCall; usd += tokens[k] / M * price[k];
    }
    const extra = usd * s.retryShare;
    lines.push({ feature, route, label: m.label || route, calls, retryCalls: Math.round(calls * s.retryShare), tokens, usd: usd + extra });
  };
  const chats = A.chat ? n * P.chats : 0, complex = A.chat ? Math.min(chats, n * P.complexChats) : 0; // the complex ones REPLACE routine ones
  model('chat (routine)', R.chatRoutine, chats - complex, { input: T.routine.in, output: T.routine.out });
  model('chat (complex)', R.chatComplex, complex, { input: T.complex.in, output: T.complex.out });
  model('report rewrites', R.report, A.reports ? n * P.reports : 0, { input: T.report.in, output: T.report.out });
  model('recipe captions', R.caption, A.captions ? n * P.captions : 0, { input: T.caption.in, output: T.caption.out });
  const photoCalls = A.photo ? Math.round(n * P.photos * (1 + P.photoRecheckShare * P.photoRechecks)) : 0, share = Math.max(0, Math.min(1, s.photoReuse.share));
  model('meal photos (first read and further checks)', R.photo, photoCalls, s.photoReuse.mode === 'none'
    ? { input: T.photo.fixed + T.photo.variable, output: T.photo.out }
    : { cacheRead: T.photo.fixed * share, cacheWrite: T.photo.fixed * (1 - share), input: T.photo.variable, output: T.photo.out });
  // Speech in: billed time, with a minimum per clip where the service has one (minimum × clips is the floor).
  const minutes = A.voiceIn ? n * P.voiceBilledMinutes : 0, floorMin = A.voiceIn ? n * P.voiceClips * (sheet.stt.minimumSecondsPerClip || 0) / 60 : 0, billedMin = Math.max(minutes, floorMin);
  lines.push({ feature: 'speech to text', route: 'stt', label: sheet.stt.label || 'transcription', calls: A.voiceIn ? n * P.voiceClips : 0, billedHours: billedMin / 60, usd: billedMin / 60 * sheet.stt.perBilledHour });
  // Speech out: the free allowance is applied ONCE per billing account, not once per client.
  const chars = A.voiceOut ? n * P.spokenChars : 0, free = Math.min(chars, (sheet.tts.freeCharsPerBillingAccount || 0) * s.billingAccounts);
  lines.push({ feature: 'reading replies aloud', route: 'tts', label: sheet.tts.label || 'voice', calls: 0, chars, freeChars: free, billedChars: chars - free, usd: (chars - free) / M * sheet.tts.perMChars });
  const searches = n * P.searches; if (searches) lines.push({ feature: 'paid searches', route: 'search', label: 'search', calls: searches, usd: searches * (sheet.search?.perCall || 0) });
  const usd = lines.reduce((a, l) => a + l.usd, 0), modelCalls = lines.filter(l => l.tokens).reduce((a, l) => a + l.calls, 0), pkr = usd * sheet.fx.PKR;
  return { kind: 'modelled', scenario: s.name, sheet: { id: sheet.id, kind: sheet.kind, asOf: sheet.asOf, fx: sheet.fx }, lines,
    totals: { modelCalls, photoCalls, usd, pkr, usdPerClient: n ? usd / n : 0, pkrPerClient: n ? pkr / n : 0 }, budget: budget(pkr) };
}
/** Where a PKR figure sits against the planning target and the reserve. Words for the owner; no behaviour hangs on it. */
export function budget(pkr, b = BUDGET_PKR) {
  const state = pkr > b.reserve ? 'over the reserve' : pkr > b.targetHigh ? 'over the planning target, inside the reserve' : pkr >= b.targetLow ? 'inside the planning target' : 'under the planning target';
  return { state, warn: pkr > b.targetHigh, ...b, line: pkr > b.targetHigh ? `WARNING: ${state}. Tell the owner. Do not lower accuracy, remove a safety check or limit an essential feature to fit a budget.` : `${state[0].toUpperCase()}${state.slice(1)}.` };
}
/** Every scenario in SCENARIOS on one sheet. */
export const allScenarios = (sheet, base = {}) => Object.fromEntries(Object.entries(SCENARIOS).map(([k, v]) => [k, cost(sheet, merge(scenario(base), v))]));
/** A sheet's own named scenarios (the planning sheet's "current state"), each with the reason for its settings. */
export const sheetScenarios = sheet => Object.fromEntries(Object.entries(sheet.scenarios || {}).map(([k, v]) => { const { why, ...over } = v; return [k, { ...cost(sheet, scenario(over)), why }]; }));

/**
 * Price what the server actually counted. snap = meter.snapshot() (rows by day, feature, provider and model).
 * priceOf(row) → the sheet's model key for that row, or null when the sheet has no price for it (reported, never guessed).
 */
export function observedCost(sheet, snap, { priceOf = () => null } = {}) {
  const lines = [], unpriced = [];
  for (const r of snap?.rows || []) {
    if (r.provider === 'local' || r.provider === 'mock') continue;
    const key = priceOf(r), m = key && sheet.models[key];
    const speech = (r.sttBilledSeconds || 0) / 3600 * sheet.stt.perBilledHour, voice = (r.ttsChars || 0) / M * sheet.tts.perMChars; // the free voice allowance is NOT taken off here: it is per billing account, per month
    if (!m && (r.tokensIn || r.tokensOut || r.cacheRead || r.cacheWrite)) { unpriced.push({ feature: r.feature, provider: r.provider, model: r.model, calls: r.calls }); continue; }
    const usd = (m ? (r.tokensIn / M * m.inputPerM + r.tokensOut / M * m.outputPerM + (r.cacheWrite || 0) / M * (m.cacheWritePerM || 0) + (r.cacheRead || 0) / M * (m.cacheReadPerM || 0)) : 0) + speech + voice;
    lines.push({ day: r.day, feature: r.feature, provider: r.provider, model: r.model, calls: r.calls, failed: r.failed, retries: r.retries, usd });
  }
  const usd = lines.reduce((a, l) => a + l.usd, 0);
  return { kind: 'observed', sheet: { id: sheet.id, kind: sheet.kind, asOf: sheet.asOf }, lines, unpriced, totals: { calls: lines.reduce((a, l) => a + (l.calls || 0), 0), usd, pkr: usd * sheet.fx.PKR } };
}

/**
 * Three separate answers to "what will it cost", never mixed (27 Dec 2026, QK's AI scope):
 *   example     the brief's frozen example prices and volumes
 *   configured  only the routes that are really switched on in these settings (env). Nothing on = nothing to pay
 *   pilot       the plan: Claude for text and photos, no paid voice, prompt sizes from today's code
 * A route on a model the sheet has no price for is listed as unknown; its cost is never guessed.
 */
export function views({ env = {}, clients = 1000, example = loadSheet(FIXTURE), sheet = loadSheet(PLANNING) } = {}) {
  const { why: note, name, ...plan } = sheet.scenarios.pilot, keyOf = m => Object.entries(sheet.models).find(([, x]) => m && x.label.includes(`(${m})`))?.[0] || ({ 'gemini-3.1-flash-lite': 'gemini-flash-lite', 'gemini-3.8-flash': 'gemini-flash' })[m] || null;
  const R = f => routeFor(f, env), at = { chatRoutine: R('chat'), chatComplex: R('chat-complex'), report: R('report-reword'), photo: R('food-photo') }, unknown = [], routing = {};
  if (at.chatRoutine.ok && !at.chatComplex.ok) at.chatComplex = at.chatRoutine; // the routine model answers those too
  for (const [k, r] of Object.entries(at)) if (r.ok) { const key = keyOf(r.model); if (key) routing[k] = key; else unknown.push(`${r.feature}: ${r.provider}/${r.model}`); }
  const extra = ['voice-text', 'chat-voice', 'recipe-text', 'food-voice-parse'].map(R).filter(r => r.ok).map(r => `${r.feature}: ${r.provider}/${r.model} is on and is not in this estimate`);
  const cached = routing.photo && num(sheet.models[routing.photo].cacheReadPerM);
  const configured = cost(sheet, merge(scenario(plan), { name: 'routes switched on in these settings', clients, routing: { ...sheet.routing, ...routing }, ...(cached ? {} : { photoReuse: { mode: 'none', share: 0 } }), available: { chat: !!routing.chatRoutine, photo: !!routing.photo, reports: !!routing.report, captions: false, voiceIn: false, voiceOut: false } }));
  return { clients, example: cost(example, scenario({ clients })), configured: { ...configured, unknown: [...unknown, ...extra] }, pilot: { ...cost(sheet, merge(scenario(plan), { name, clients })), why: note } };
}

/** The most the monthly limits allow (supabase/functions/_shared/ai-limits.js): every client uses every allowance. reuse false = Claude never reuses the dish list. */
export function ceiling({ clients = 1000, sheet = loadSheet(PLANNING), limits = LIMITS, reuse = true } = {}) {
  const { why, name, ...plan } = sheet.scenarios.pilot, L = k => limits[k].month, reads = L('photo') + 2 * L('look') + L('food-text'); // a second look is two reads; meal words are priced as a photo, which is dearer
  return cost(sheet, merge(scenario(plan), { name: 'every client uses every allowance', clients, perClient: { chats: L('chat') + L('translate'), complexChats: L('complex'), photos: reads, photoRecheckShare: 0 }, ...(reuse ? {} : { photoReuse: { mode: 'none', share: 0 } }) }));
}

const fmt = (v, d = 2) => v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
export function table(results, sheet) {
  const out = [`Price sheet: ${sheet.id} (${sheet.kind}, dated ${sheet.asOf}); 1 USD = ${sheet.fx.PKR} PKR (${sheet.fx.source}, ${sheet.fx.asOf})`, sheet.kind === 'fixture' ? 'FROZEN EXAMPLE PRICES. Not current prices, not an invoice.' : 'MODELLED from a planning price sheet. Not an invoice; usage is assumed, not measured.'];
  for (const r of Object.values(results)) out.push(`  ${r.scenario.padEnd(64)} USD ${fmt(r.totals.usd, 3).padStart(11)}   PKR ${fmt(r.totals.pkr, 0).padStart(9)}   ${fmt(r.totals.modelCalls, 0)} model calls   ${r.budget.line}`);
  return out.join('\n');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  if (process.argv[2] === 'views') { // node tools/ai-cost.mjs views            reads which routes are on from this window's settings (names only)
    for (const clients of [20, 100, 1000]) { const v = views({ env: process.env, clients }); console.log(`\n${clients} clients, a month`);
      for (const [k, t] of [['example', "1. The brief's frozen example"], ['configured', '2. Switched on in these settings'], ['pilot', '3. Pilot plan']]) console.log(`  ${t.padEnd(36)} USD ${fmt(v[k].totals.usd).padStart(8)}   PKR ${fmt(v[k].totals.pkr, 0).padStart(8)}   ${k === 'configured' && v[k].unknown.length ? 'NOT KNOWN: ' + v[k].unknown.join('; ') : v[k].budget.warn ? v[k].budget.line : ''}`);
      if (clients === 1000) for (const l of v.pilot.lines.filter(l => l.usd)) console.log(`       pilot: ${l.feature.padEnd(44)} USD ${fmt(l.usd).padStart(8)}`); }
    for (const [reuse, t] of [[true, 'The most the limits allow, 1,000 clients'], [false, '  the same, if Claude reuses nothing']]) { const c = ceiling({ reuse }); console.log(`  ${t.padEnd(42)} USD ${fmt(c.totals.usd).padStart(8)}   PKR ${fmt(c.totals.pkr, 0).padStart(9)}`); }
    console.log('\nEstimates, not invoices. What the server really counted is in GET /health and is priced separately (observedCost).'); process.exit(0); }
  const files = arg('--sheet') ? [path.resolve(arg('--sheet'))] : [FIXTURE, PLANNING].filter(f => existsSync(f));
  const all = files.map(f => { const sheet = loadSheet(f); return { sheet, results: { ...allScenarios(sheet), ...sheetScenarios(sheet) } }; });
  if (process.argv.includes('--json')) console.log(JSON.stringify(all.map(a => ({ sheet: a.sheet.id, results: a.results })), null, 1));
  else for (const a of all) { console.log(table(a.results, a.sheet)); for (const l of a.results.base.lines) console.log(`      ${l.feature.padEnd(46)} ${String(l.calls).padStart(8)} calls   USD ${fmt(l.usd, 3).padStart(9)}   (${l.label})`);
    for (const r of Object.values(a.results)) if (r.why) { console.log(`    ${r.scenario}: ${r.why}`); for (const l of r.lines) console.log(`      ${l.feature.padEnd(46)} ${String(l.calls).padStart(8)} calls   USD ${fmt(l.usd, 3).padStart(9)}   (${l.label})`); }
    if (a.sheet.kind === 'planning') for (const [k, m] of Object.entries({ ...a.sheet.models, stt: a.sheet.stt, tts: a.sheet.tts })) console.log(`    price row ${k}: ${m.status}`);
    console.log(''); }
}
