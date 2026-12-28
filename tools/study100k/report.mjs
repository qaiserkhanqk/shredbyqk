// study100k report: reads finished run folders and writes the founder report, CSV tables and an offline dashboard.
// Usage: TZ=Asia/Dubai node tools/study100k/report.mjs --runs baseline-central-365,candidate-central-365,... [--pair baseline-central-365:candidate-central-365] [--dest <dir>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { FAMILIES } from './manifest.mjs';
import { PARAMS } from './model.mjs';
import { pathToFileURL } from 'node:url';
import { measureText } from '../../js/cohort.js'; // 23 Dec 2026: a withheld measure prints as words, never "null"

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const OUT = path.resolve(arg('out', path.join(os.homedir(), 'shredbyqk-study100k')));
const DEST = path.resolve(arg('dest', path.join(OUT, 'report')));
fs.mkdirSync(DEST, { recursive: true });
const runs = (arg('runs', '') || '').split(',').filter(Boolean);
const pairs = (arg('pair', '') || '').split(',').filter(Boolean).map(x => x.split(':'));
const CHK = [1, 7, 30, 90, 180, 365, 730, 1095];
const STATUSES = ['never-started', 'started-not-activated', 'active-plan', 'active-maintenance', 'paused', 'graduated', 'left', 'inactive-no-exit', 'unknown'];
const MIN_CELL = 10; // [J] small cells suppressed in breakdowns

async function* rowsOf(tag) {
  const dir = path.join(OUT, 'runs', tag);
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.ndjson.gz')).sort()) {
    const rl = readline.createInterface({ input: fs.createReadStream(path.join(dir, f)).pipe(zlib.createGunzip()) });
    for await (const l of rl) if (l) yield JSON.parse(l);
  }
}
const pct = (n, d) => (d ? ((100 * n) / d).toFixed(1) + '%' : '—');
const fmt = n => Number(n).toLocaleString('en-GB');

function blank() { return { n: 0, harness: 0, started: 0, accepted: 0, deferred: 0, first24: 0, firstAny: 0, status: {}, goal: {}, exitLatent: {}, exitDeclared: {}, exitUnknown: 0, returns: 0, returnedPeople: 0, ora: {}, crash: 0, subs: 0, renewals: 0, falseWins: 0, correctWins: 0, achievers: 0, recognised: 0, byFam: {}, inactive14: {}, inactive60: {}, retAfter: { 7: 0, 14: 0, 30: 0, 60: 0 }, graduated: 0 }; }
function add(a, o) {
  a.n++; if (o.harnessError) { a.harness++; return; }
  const f = o.funnel || {}; a.started += f.started || 0; a.accepted += f.accepted || 0; a.deferred += f.deferred || 0;
  if (o.firstActionHours != null) { a.firstAny++; if (o.firstActionHours <= 24) a.first24++; } // true elapsed time from entry (inclusive at 24h00m)
  for (const [c, s] of Object.entries(o.status || {})) { a.status[c] = a.status[c] || {}; a.status[c][s] = (a.status[c][s] || 0) + 1; }
  if (o.goal) a.goal[o.goal.outcome] = (a.goal[o.goal.outcome] || 0) + 1; else a.goal['no-goal-set'] = (a.goal['no-goal-set'] || 0) + 1;
  if (o.goal?.achievedDay != null) { a.achievers++; if (o.goal.recognisedDay != null) a.recognised++; }
  if (o.exit) { a.exitLatent[o.exit.latent] = (a.exitLatent[o.exit.latent] || 0) + 1; if (o.exit.declared) a.exitDeclared[o.exit.declared] = (a.exitDeclared[o.exit.declared] || 0) + 1; else a.exitUnknown++; }
  a.returns += o.returns || 0; if (o.returns) a.returnedPeople++;
  for (const g of o.returnDays || []) for (const k of [7, 14, 30, 60]) if (g >= k) a.retAfter[k]++;
  for (const [k, v] of Object.entries(o.ora || {})) a.ora[k] = (a.ora[k] || 0) + v;
  a.crash += o.crash || 0; if (o.subscribed) a.subs++; a.renewals += o.billing?.renewals || 0; a.falseWins += o.falseWins || 0; a.correctWins += o.correctWins || 0;
  if (o.graduatedDay != null) a.graduated++;
  for (const [c, v] of Object.entries(o.inactive14 || {})) a.inactive14[c] = (a.inactive14[c] || 0) + v;
  for (const [c, v] of Object.entries(o.inactive60 || {})) a.inactive60[c] = (a.inactive60[c] || 0) + v;
  const fk = o.family + '|' + o.panel; const b = (a.byFam[fk] ||= { n: 0, started: 0, active30: 0, active365: 0, achieved: 0, left: 0 });
  b.n++; b.started += f.started || 0; if (/^active/.test(o.status?.[30] || '')) b.active30++; if (/^active/.test(o.status?.[365] || '')) b.active365++;
  if (o.goal?.outcome === 'achieved') b.achieved++; if (o.exit) b.left++;
}
const active = (a, c) => (a.status[c]?.['active-plan'] || 0) + (a.status[c]?.['active-maintenance'] || 0);

const dk = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
async function summarise(tag) {
  const all = blank(), ord = blank(), str = blank(), members = [];
  for await (const o of rowsOf(tag)) {
    add(all, o); add(o.panel === 'stress' ? str : ord, o);
    if (o.entryAt && o.funnel?.started) members.push({ start: dk(o.entryAt), startAt: o.entryAt, firstActionAt: o.firstActionHours == null ? null : o.entryAt + o.firstActionHours * 3600e3, days: (o.actDays || []).map(d => dk(o.entryAt - (o.entryAt % 864e5) + d * 864e5 + 15 * 3600e3)), route: o.funnel.route || 'unknown', onboarded: !!(o.funnel.accepted || o.funnel.deferred), at: o.entryAt, firstH: o.firstActionHours });
  }
  // The app's own measure (its real js/cohort.js) next to the true elapsed-time answer.
  const config = JSON.parse(fs.readFileSync(path.join(OUT, 'runs', tag, 'config.json')));
  let appMeasure = null;
  try {
    const root = arg('root-' + config.arm); if (root) {
      const CO = await import(pathToFileURL(path.join(path.resolve(root), 'js', 'cohort.js')).href);
      const rep = CO.cohortReport(members, { now: Date.parse('2027-01-04T00:00:00+04:00') + (config.days + 1) * 864e5, tz: 'Asia/Dubai', minCohort: 10 });
      const truth = members.filter(m => m.firstH != null && m.firstH <= 24).length;
      appMeasure = { activation24h: rep.activation24h, D7: rep.D7, D30: rep.D30, truthActivation24h: { num: truth, den: members.length }, definitions: rep.definitions };
    }
  } catch (e) { appMeasure = { error: String(e.message || e) }; }
  all.appMeasure = appMeasure;
  return { tag, config: JSON.parse(fs.readFileSync(path.join(OUT, 'runs', tag, 'config.json'))), progress: JSON.parse(fs.readFileSync(path.join(OUT, 'runs', tag, 'progress.json'))), all, ord, str };
}
async function pairOf(a, b) {
  const m = new Map(); for await (const o of rowsOf(a)) m.set(o.id, o);
  const J = {}; const key = (o, c) => /^active/.test(o.status?.[c] || '') ? 1 : 0;
  let matched = 0;
  for await (const o of rowsOf(b)) {
    const x = m.get(o.id); if (!x) continue; matched++;
    for (const c of [30, 90, 365]) { const t = (J['active' + c] ||= { both: 0, gained: 0, lost: 0, neither: 0 }); const k = key(x, c) * 2 + key(o, c); t[['neither', 'gained', 'lost', 'both'][k]]++; }
    const g1 = x.goal?.outcome === 'achieved' ? 1 : 0, g2 = o.goal?.outcome === 'achieved' ? 1 : 0; const tg = (J.goal ||= { both: 0, gained: 0, lost: 0, neither: 0 }); tg[['neither', 'gained', 'lost', 'both'][g1 * 2 + g2]]++;
    const e1 = x.status?.[30] === 'started-not-activated' || x.status?.[30] === 'never-started' ? 1 : 0, e2 = o.status?.[30] === 'started-not-activated' || o.status?.[30] === 'never-started' ? 1 : 0;
    const te = (J.earlyAbandon ||= { both: 0, gained: 0, lost: 0, neither: 0 }); te[['neither', 'gained', 'lost', 'both'][e1 * 2 + e2]]++;
    // Divergence: first event that differs (where behaviour changed because the app behaved differently).
    if (JSON.stringify(x.ev) !== JSON.stringify(o.ev)) J.diverged = (J.diverged || 0) + 1;
  }
  return { a, b, matched, J };
}

function ledgerTable(a, label) {
  const cols = CHK.filter(c => a.status[c]);
  let s = `| Status (${label}) | ${cols.map(c => `day ${c}`).join(' | ')} |\n|---|${cols.map(() => '---:').join('|')}|\n`;
  for (const st of STATUSES) { const vals = cols.map(c => a.status[c]?.[st] || 0); if (vals.every(v => !v)) continue; s += `| ${st} | ${vals.map((v, i) => `${fmt(v)} (${pct(v, a.n - a.harness)})`).join(' | ')} |\n`; }
  const tot = cols.map(c => Object.values(a.status[c] || {}).reduce((x, y) => x + y, 0)); s += `| **total** | ${tot.map(fmt).join(' | ')} |\n`;
  return s;
}
const tbl = (obj, head, den) => { const e = Object.entries(obj).sort((x, y) => y[1] - x[1]); return `| ${head} | people | share |\n|---|---:|---:|\n` + e.map(([k, v]) => `| ${k} | ${fmt(v)} | ${pct(v, den)} |`).join('\n') + '\n'; };

const R = []; for (const t of runs) R.push(await summarise(t));
const P = []; for (const [a, b] of pairs) P.push(await pairOf(a, b));
let md = `# QK 100,000-journey simulation — founder report\n\n**Synthetic simulation.** Every person here is invented. Counts are what the app's real code did for invented people, plus a behaviour model whose numbers are assumptions (listed at the end). They are not forecasts, not real retention and not clinical results.\n\nGenerated ${new Date().toISOString()}.\n\n`;
for (const r of R) {
  const a = r.all, n = a.n - a.harness;
  md += `## Run \`${r.tag}\` (arm ${r.config.arm}, build ${r.progress.build || 'not recorded'}, js ${r.config.js}, assumptions: ${r.config.set}, ${r.config.days} days)\n\n`;
  md += `Of ${fmt(a.n)} synthetic entrants, ${fmt(a.started)} started, ${fmt(a.first24)} completed a first action within 24 hours, ${fmt(active(a, 30))} were meaningfully active at day 30, ${fmt(a.status[Math.min(r.config.days, 365)]?.left || 0)} had explicitly left and ${fmt(a.status[Math.min(r.config.days, 365)]?.['inactive-no-exit'] || 0)} were inactive without an explained exit at day ${Math.min(r.config.days, 365)}, and ${fmt(a.goal.achieved || 0)} achieved their primary goal by its deadline. These are modelled scenarios under the "${r.config.set}" assumptions.\n\n`;
  md += `Completion: ${fmt(r.progress.people)} people, ${r.progress.complete ? 'all shards complete' : r.progress.missingShards + ' shards missing'}, harness errors ${fmt(a.harness)}, app exceptions ${fmt(a.crash)}, run time ${Math.round(r.progress.seconds)} s.\n\n`;
  md += `### Funnel\n\n| Step | people | of previous |\n|---|---:|---:|\n| Exposed (intentional first visit) | ${fmt(a.n)} | |\n| Started setup | ${fmt(a.started)} | ${pct(a.started, a.n)} |\n| Accepted a plan | ${fmt(a.accepted)} | ${pct(a.accepted, a.started)} |\n| Chose "decide later" | ${fmt(a.deferred)} | ${pct(a.deferred, a.started)} |\n| First meaningful action (any time) | ${fmt(a.firstAny)} | ${pct(a.firstAny, a.accepted + a.deferred)} |\n| First action within 24 h of entry | ${fmt(a.first24)} | ${pct(a.first24, a.accepted + a.deferred)} |\n| Active at day 30 | ${fmt(active(a, 30))} | ${pct(active(a, 30), a.firstAny)} of activated |\n| Active at day 365 | ${fmt(active(a, 365))} | ${pct(active(a, 365), a.firstAny)} of activated |\n\n`;
  if (a.appMeasure) md += `### The app's own activation measure vs the truth\n\nApp (js/cohort.js) activation24h: ${measureText(a.appMeasure.activation24h)}; true elapsed-time first action within 24 h: ${fmt(a.appMeasure.truthActivation24h?.num ?? 0)} of ${fmt(a.appMeasure.truthActivation24h?.den ?? 0)} starters. A difference here is a MEASUREMENT question, not a change in behaviour.\n\n`;
  md += `### Status ledger (one status per person per day; all panels)\n\n${ledgerTable(a, 'all')}\n`;
  md += `Inactivity sensitivity (people with an earlier meaningful action but none in the last N days): ${CHK.filter(c => a.inactive14[c] != null).map(c => `day ${c}: 14-day ${fmt(a.inactive14[c] || 0)}, 60-day ${fmt(a.inactive60[c] || 0)}`).join('; ')}.\n\n`;
  md += `Separate dimensions: ${fmt(a.returnedPeople)} people came back at least once after leaving (${fmt(a.returns)} returns; after a break of 7+ days ${fmt(a.retAfter[7])}, 14+ ${fmt(a.retAfter[14])}, 30+ ${fmt(a.retAfter[30])}, 60+ ${fmt(a.retAfter[60])}); ${fmt(a.graduated)} graduated; ${fmt(a.subs)} subscribed under the SYNTHETIC billing adapter (${fmt(a.renewals)} monthly renewals). No real payment data exists.\n\n`;
  md += `### Goal ledger\n\n${tbl(a.goal, 'Outcome', n)}\nApp recognition: of ${fmt(a.achievers)} people whose hidden goal was reached, the app recognised it for ${fmt(a.recognised)} (only weight goals have an app check today; other goal kinds have no recognition function — a gap, not a failure of the person).\n\n`;
  md += `### Why people left (model's latent cause — an ASSUMPTION, not something people said)\n\n${tbl(a.exitLatent, 'Latent cause', Object.values(a.exitLatent).reduce((x, y) => x + y, 0))}\nOnly ${fmt(Object.values(a.exitDeclared).reduce((x, y) => x + y, 0))} leavers gave a reason through the optional exit question; ${fmt(a.exitUnknown)} left with no stated reason (the app cannot know why).\n\n`;
  md += `### What the app's real code did (observed software behaviour against the independent oracle)\n\n| Check | count |\n|---|---:|\n${Object.entries(a.ora).sort().map(([k, v]) => `| ${k} | ${fmt(v)} |`).join('\n')}\n\n`;
  md += `### Panels\n\n| Panel | people | started | active day 30 | active day 365 | goal achieved |\n|---|---:|---:|---:|---:|---:|\n` + [['ordinary (80,000)', r.ord], ['stress (20,000, oversampled hard cases)', r.str]].map(([l, x]) => `| ${l} | ${fmt(x.n)} | ${fmt(x.started)} | ${fmt(active(x, 30))} | ${fmt(active(x, 365))} | ${fmt(x.goal.achieved || 0)} |`).join('\n') + '\n\n';
  md += `### By journey family\n\n| Family | panel | people | started | active d30 | active d365 | achieved | left |\n|---|---|---:|---:|---:|---:|---:|---:|\n` + Object.entries(a.byFam).sort().map(([k, b]) => { const [f, p] = k.split('|'); const sup = v => (v > 0 && v < MIN_CELL ? '<10' : fmt(v)); return `| ${FAMILIES.find(x => x[0] === f)?.[1] || f} | ${p} | ${fmt(b.n)} | ${sup(b.started)} | ${sup(b.active30)} | ${sup(b.active365)} | ${sup(b.achieved)} | ${sup(b.left)} |`; }).join('\n') + '\n\n';
}
for (const p of P) {
  md += `## Paired comparison: \`${p.a}\` → \`${p.b}\` (${fmt(p.matched)} matched people)\n\nSame people, same outside events, same assumptions. "gained" = active only on the second build; "lost" = only on the first. Arms are not added together.\n\n| Outcome | both | gained | lost | neither | net per 1,000 |\n|---|---:|---:|---:|---:|---:|\n`;
  for (const [k, t] of Object.entries(p.J)) if (typeof t === 'object') md += `| ${k} | ${fmt(t.both)} | ${fmt(t.gained)} | ${fmt(t.lost)} | ${fmt(t.neither)} | ${(((t.gained - t.lost) / p.matched) * 1000).toFixed(1)} |\n`;
  md += `\nPeople whose journey diverged between builds: ${fmt(p.J.diverged || 0)}.\n\n`;
}
md += `## Assumptions (behaviour model)\n\n| Parameter | conservative | central | favourable | source | note |\n|---|---:|---:|---:|---|---|\n` + Object.entries(PARAMS).map(([k, x]) => `| ${k} | ${x.v.conservative ?? '—'} | ${x.v.central ?? JSON.stringify(x.v)} | ${x.v.favourable ?? '—'} | ${x.src} | ${x.note} |`).join('\n') + '\n\nThe neutral set gives every app-quality effect zero weight (control). The outside world (illness, travel, life) is identical across builds and sets.\n';
fs.writeFileSync(path.join(DEST, 'report.md'), md);
fs.writeFileSync(path.join(DEST, 'summary.json'), JSON.stringify({ runs: R.map(r => ({ tag: r.tag, config: r.config, progress: r.progress, all: { ...r.all, byFam: r.all.byFam }, ordinary: r.ord, stress: r.str })), pairs: P }, null, 1));
// CSV: status ledger per run.
const csv = ['run,panel,day,status,people']; for (const r of R) for (const [lab, a] of [['all', r.all], ['ordinary', r.ord], ['stress', r.str]]) for (const [c, m] of Object.entries(a.status)) for (const [s, v] of Object.entries(m)) csv.push([r.tag, lab, c, s, v].join(','));
fs.writeFileSync(path.join(DEST, 'status-ledger.csv'), csv.join('\n') + '\n');
console.log('wrote', DEST);
