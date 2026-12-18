// study100k: load one build of the app (a folder holding js/) and expose the real modules the simulator calls.
// No parallel implementation: every function here is the app's own export.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

export const MODULES = { SD: 'signup-draft', W: 'wins', EV: 'evidence', SUPP: 'supplements', CR: 'comprules', BST: 'boardstate', US: 'usage', CO: 'cohort', HH: 'healthhub', MB: 'membership', BR: 'barrier', AD: 'adapt', AG: 'aigate', RG: 'rehab-guard', OPP: 'opportunity', WE: 'workout-evidence', WL: 'worklog', LB: 'leaderboard', AW: 'awards' };

export async function loadApp(root) {
  const A = {};
  for (const [k, f] of Object.entries(MODULES)) {
    const file = path.join(root, 'js', f + '.js');
    A[k] = fs.existsSync(file) ? await import(pathToFileURL(file).href) : null;
  }
  return A;
}
/** Fingerprint of every js/ file of a build (the run records which exact code it used). */
export function jsDigest(root) {
  const h = crypto.createHash('sha1');
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => (x.name < y.name ? -1 : 1))) { const q = path.join(d, e.name); if (e.isDirectory()) walk(q); else if (e.name.endsWith('.js')) { h.update(path.relative(root, q)); h.update(fs.readFileSync(q)); } } };
  walk(path.join(root, 'js')); return h.digest('hex').slice(0, 16);
}
