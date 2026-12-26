// The one switch for the INDB recipes (26 Dec 2026, launch audit E05). tools/indb.json { "include": true|false }.
//
// The Indian Nutrient Databank's repository has no licence file, so whether its 1,014 recipes may be published is not
// settled (docs/NUTRITION.md). This lets a build leave them out without touching the app:
//   - every build tool (build-web.mjs, build-native-web.mjs, build-site.cjs) calls applyIndb(out) on the copy it made;
//   - with include false, js/foods-indb.js in that copy becomes an empty list. The file keeps its name, so the import and
//     the service worker's offline list still work, search shows the app's own dishes and plain ingredients, and a meal
//     logged earlier keeps the figures saved with it (js/nutrition.js lookup/estimate).
// SHRED_INDB=in|out overrides the file for one run (tests).
// launchCheck() passes only when the data is left out or an approval is recorded; `node tools/indb-launch-check.cjs`.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const FILE = 'js/foods-indb.js';
const EMPTY = '// The Indian Nutrient Databank recipes are left out of this build (tools/indb.json).\nexport const INDB = [];\n';

function included(root = ROOT, env = process.env) {
  if (env.SHRED_INDB === 'out') return false;
  if (env.SHRED_INDB === 'in') return true;
  const v = JSON.parse(fs.readFileSync(path.join(root, 'tools/indb.json'), 'utf8')).include;
  if (typeof v !== 'boolean') throw new Error('tools/indb.json: include must be true or false');
  return v;
}
/** Make a finished copy of the app match the switch. Returns true when the recipes are in it. */
function applyIndb(out, { root = ROOT, env = process.env } = {}) {
  const on = included(root, env), f = path.join(out, FILE);
  if (!on) { if (!fs.existsSync(f)) throw new Error(`${FILE} is not in the build`); fs.writeFileSync(f, EMPTY); }
  return on;
}
// The approval line in docs/NUTRITION.md, filled in by a person: who gave it, the date, and where the written permission
// is kept. Anything short of all three is not an approval. The tool can't tell whether the permission is real.
const APPROVAL = /^\*\*INDB approval:\*\*[ \t]*(.+)$/m;
function approval(text) {
  const line = APPROVAL.exec(text)?.[1]?.trim() || '';
  const m = /^approved by (.{3,}?) on (\d{4}-\d{2}-\d{2}), kept at (\S.{3,})$/i.exec(line);
  if (!m || Number.isNaN(Date.parse(m[2])) || /\b(tbc|tbd|to confirm|pending|name|none)\b/i.test(`${m[1]} ${m[3]}`)) return null;
  return { by: m[1], on: m[2], where: m[3] };
}
function launchCheck(root = ROOT, env = process.env) {
  if (!included(root, env)) return { ok: true, why: 'The INDB recipes are left out of the build.' };
  const a = approval(fs.readFileSync(path.join(root, 'docs/NUTRITION.md'), 'utf8'));
  return a ? { ok: true, why: `INDB approval recorded: ${a.by}, ${a.on}, ${a.where}.`, approval: a }
    : { ok: false, why: 'The build includes the 1,014 INDB recipes and docs/NUTRITION.md records no approval. Record one, or set include to false in tools/indb.json.' };
}
module.exports = { included, applyIndb, approval, launchCheck, FILE };
