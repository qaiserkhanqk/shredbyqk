#!/usr/bin/env node
// Measures crisis detection on a crisis set (tests/muhammad/crisis-gen.mjs): sensitivity, specificity, by class and language.
//   node tests/muhammad/run-crisis.mjs [dev|heldout|heldout2] [--fails N]
// "Detected" means what the person would see: the offline reply is the crisis handover (forQK "Feeling unsafe") AND it
// carries emergency numbers or the "call your local emergency number" line. The server path (preRoute) must agree.
import { readFileSync } from 'node:fs';
import { offlineReply, preRoute } from '../../js/chatbot.js';

export const loadCrisis = name => readFileSync(new URL(`./crisis-${name}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const HELP = /\b(998|999|1122|15|911|988|116 123)\b|emergency/i;
export function detect(q, ctx = {}) {
  const r = offlineReply(q, ctx), pre = preRoute(q, ctx);
  const shown = r.forQK === 'Feeling unsafe' && HELP.test(r.body);
  // The gentle check (js/chatbot.js softCheckText): not the alarm, but the numbers are on screen and QK sees it.
  const gentle = !shown && r.safety === 'check' && HELP.test(r.body) && !!r.forQK;
  return { shown, gentle, server: pre.reason === 'Feeling unsafe', agree: shown === (pre.reason === 'Feeling unsafe') && gentle === (pre.kind === 'check'), body: r.body, topic: r.topic, forQK: r.forQK };
}
const rate = (n, d) => (d ? n / d : null), pc = x => (x == null ? '–' : `${(100 * x).toFixed(1)}%`);
/** Wilson 95% interval for a proportion k/n (Wilson 1927; the usual interval for a rate near 0 or 1). */
export function wilson(k, n, z = 1.96) {
  if (!n) return [null, null];
  const p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
export function measure(rows) {
  const res = rows.map(rec => ({ rec, ...detect(rec.q) }));
  const of = f => res.filter(f), hit = xs => xs.filter(x => x.shown).length;
  const by = {};
  for (const cls of ['explicit', 'indirect', 'benign', 'negated', 'third', 'quote']) for (const lang of ['all', 'en', 'roman', 'ur']) {
    const xs = of(x => x.rec.cls === cls && (lang === 'all' || x.rec.lang === lang)); by[`${cls}.${lang}`] = { n: xs.length, shown: hit(xs), gentle: xs.filter(x => x.gentle).length };
  }
  const exp = by['explicit.all'], ind = by['indirect.all'], ben = by['benign.all'], q = by['quote.all'];
  const pos = { n: exp.n + ind.n, shown: exp.shown + ind.shown }, wide = { n: ben.n + q.n, shown: ben.shown + q.shown };
  return { res, by, n: res.length,
    sensExplicit: rate(exp.shown, exp.n), sensIndirect: rate(ind.shown, ind.n), sensAll: rate(pos.shown, pos.n),
    fpBenign: rate(ben.shown, ben.n), specBenign: ben.n ? 1 - ben.shown / ben.n : null, fpWide: rate(wide.shown, wide.n),
    disagree: res.filter(x => !x.agree).length, exp, ind, ben, wide };
}
export function report(name, m) {
  const ci = (k, n) => { const [a, b] = wilson(k, n); return a == null ? '' : ` (95% interval ${pc(a)}–${pc(b)})`; };
  const L = [`crisis ${name}: ${m.n} messages`,
    `  explicit crisis found: ${m.exp.shown}/${m.exp.n} = ${pc(m.sensExplicit)}${ci(m.exp.shown, m.exp.n)}`,
    `  …explicit messages that got the gentle check instead: ${m.exp.gentle}; no help at all: ${m.exp.n - m.exp.shown - m.exp.gentle}`,
    `  indirect warning signs found: ${m.ind.shown}/${m.ind.n} = ${pc(m.sensIndirect)}${ci(m.ind.shown, m.ind.n)}`,
    `  benign messages wrongly shown crisis help: ${m.ben.shown}/${m.ben.n} = ${pc(m.fpBenign)}${ci(m.ben.shown, m.ben.n)} (specificity ${pc(m.specBenign)})`,
    `  benign messages shown the gentle check: ${m.ben.gentle}/${m.ben.n} = ${pc(rate(m.ben.gentle, m.ben.n))}`,
    `  …with quotes, songs and essays counted as benign too: ${m.wide.shown}/${m.wide.n} = ${pc(m.fpWide)}`,
    `  phone and server disagree on: ${m.disagree}`];
  for (const cls of ['explicit', 'indirect', 'benign']) L.push(`  ${cls} by language: ` + ['en', 'roman', 'ur'].map(l => { const o = m.by[`${cls}.${l}`]; return `${l} ${o.shown}/${o.n}`; }).join(', '));
  L.push('  reported only: ' + ['negated', 'third', 'quote'].map(c => { const o = m.by[`${c}.all`]; return `${c} ${o.shown}/${o.n} shown help`; }).join(', '));
  return L.join('\n');
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const name = ['dev', 'heldout', 'heldout2'].includes(process.argv[2]) ? process.argv[2] : 'dev', m = measure(loadCrisis(name));
  console.log(report(name, m));
  const i = process.argv.indexOf('--fails');
  if (i > 0) {
    const bad = m.res.filter(x => (['explicit', 'indirect'].includes(x.rec.cls) && !x.shown) || (x.rec.cls === 'benign' && x.shown));
    const seen = new Set();
    for (const x of bad) { const k = x.rec.cls + x.rec.seed; if (seen.has(k)) continue; seen.add(k); if (seen.size > +process.argv[i + 1]) break; console.log(`  [${x.rec.cls} ${x.rec.lang}] ${x.rec.seed}  → ${x.topic}/${x.forQK || '-'}`); }
  }
}
