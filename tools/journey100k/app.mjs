// journey100k: load one build's real js/ modules (any --root). No stand-ins: a module that is missing or fails to load
// is null, and the families that need it report "unavailable" for that build (counted, never a pass).
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

export const MODULES = {
  PC: 'plan-change', OP: 'opportunity', BR: 'barrier', BO: 'brain-outcomes', GATE: 'activity-gate', PMA: 'personal-model-app',
  ASK: 'askbudget', TODAY: 'today', CARD: 'todaycard', HP: 'homeplan', PERS: 'personal', MB: 'membership', VOL: 'volume',
  FORM: 'formscore', RG: 'rehab-guard', LAB: 'perflab', DONE: 'done-ui', GUT: 'gutguide', DIET: 'dietplan', SUPP: 'supplements',
  BIO: 'biology', LG: 'lghome', SEN: 'senses', SCALP: 'scalp', DI: 'daily-inputs', BRAIN: 'brain', HC: 'homecard', EV: 'evidence',
  FA: 'firstaction', STORE: 'store', PAT: 'beauty/patterns', NUT: 'nutrition', HN: 'helpnow', MA: 'mind-adapt',
  // 20 Dec 2026 (QK decisions A and E, approved v2 expectations): optional observations only; no v1 rule reads them.
  PROG: 'progression', USAGE: 'usage',
};
export async function loadApp(root) {
  const A = {}, errors = {};
  for (const [k, f] of Object.entries(MODULES)) {
    const file = path.join(root, 'js', f + '.js');
    try { A[k] = fs.existsSync(file) ? await import(pathToFileURL(file).href) : null; if (!A[k]) errors[k] = 'missing'; }
    catch (e) { A[k] = null; errors[k] = String(e?.message || e).slice(0, 160); }
  }
  A.__errors = errors;
  return A;
}
/** Fingerprint of every js/ file of a build (recorded with each run). */
export function jsDigest(root) {
  const h = crypto.createHash('sha1');
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => (x.name < y.name ? -1 : 1))) { const q = path.join(d, e.name); if (e.isDirectory()) walk(q); else if (e.name.endsWith('.js')) { h.update(path.relative(root, q)); h.update(fs.readFileSync(q)); } } };
  walk(path.join(root, 'js')); return h.digest('hex').slice(0, 16);
}
