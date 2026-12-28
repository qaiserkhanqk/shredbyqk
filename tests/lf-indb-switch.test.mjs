// Launch fixes, food team (audit E05; 26 Dec 2026): the INDB recipes can be left out of a build with one switch, and the
// launch check passes only when they are out or an approval is recorded. No licence is claimed here.
// A copy of the app's own code with the recipes switched out is made in a temporary folder and really run.
// Run: node tests/lf-indb-switch.test.mjs
import { mkdtempSync, cpSync, rmSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sw from '../tools/lib/indb-switch.cjs';
import site from '../tools/build-site.cjs';
import * as N from '../js/nutrition.js';
import { INDB } from '../js/foods-indb.js';
let fail = 0, pass = 0;
const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); ok ? pass++ : fail++; };
const ROOT = new URL('..', import.meta.url).pathname, tmp = mkdtempSync(join(tmpdir(), 'indb-'));
try {
  /* ---- the launch check ---- */
  const root = (include, doc) => { const r = mkdtempSync(join(tmp, 'r-')); mkdirSync(join(r, 'tools')); mkdirSync(join(r, 'docs')); writeFileSync(join(r, 'tools/indb.json'), JSON.stringify({ include })); writeFileSync(join(r, 'docs/NUTRITION.md'), doc); return r; };
  const ok = (inc, doc) => sw.launchCheck(root(inc, doc), {}).ok, LINE = '**INDB approval:** ';
  check('in the build with no approval line: the launch check fails', !ok(true, 'nothing here'));
  check('in the build with "none recorded yet": fails', !ok(true, LINE + 'none recorded yet'));
  for (const bad of ['approved', 'yes', 'approved by  on 2027-01-05, kept at x', 'approved by <name> on 2027-01-05, kept at to confirm', 'approved by pending on 2027-01-05, kept at records folder', 'approved by Example Person on 2027-13-45, kept at records folder', 'approved by Example Person'])
    check(`not an approval: "${bad}"`, !ok(true, LINE + bad));
  check('a full record (who, when, where it is kept) passes', ok(true, LINE + 'approved by Example Person on 2027-01-05, kept at records folder 12'));
  check('left out of the build: passes with no approval', ok(false, 'nothing here'));
  let threw = false; try { sw.launchCheck(root('yes', ''), {}); } catch { threw = true; } check('a switch that is neither true nor false stops the check', threw);
  const real = sw.launchCheck(undefined, {}), rec = sw.approval(readFileSync(join(ROOT, 'docs/NUTRITION.md'), 'utf8')), inc = sw.included(undefined, {});
  check('this repository: the check agrees with the switch and the record', real.ok === (!inc || !!rec), real);

  /* ---- a real build, both ways ---- */
  const src = join(tmp, 'src'); mkdirSync(src); cpSync(join(ROOT, 'js'), join(src, 'js'), { recursive: true }); cpSync(join(ROOT, 'sw.js'), join(src, 'sw.js'));
  const plain = { transformSync: code => ({ code }) }; // the comment remover is not what is tested here
  const make = (name, v) => { const was = process.env.SHRED_INDB; process.env.SHRED_INDB = v; try { return { dir: join(tmp, name), sum: site.build({ root: src, out: join(tmp, name), fromDisk: true, esbuild: plain }) }; } finally { if (was === undefined) delete process.env.SHRED_INDB; else process.env.SHRED_INDB = was; } };
  const load = async (dir, f) => import(pathToFileURL(join(dir, 'js', f)).href);
  writeFileSync(join(src, 'package.json'), '{"type":"module"}');
  const with_ = make('with', 'in'), out = make('out', 'out');
  check('switched in: the file is as committed', readFileSync(join(with_.dir, sw.FILE), 'utf8') === readFileSync(join(ROOT, sw.FILE), 'utf8') && with_.sum.indb === true);
  const O = await load(out.dir, 'nutrition.js'), OF = await load(out.dir, 'foods-indb.js'), text = readFileSync(join(out.dir, sw.FILE), 'utf8');
  check('switched out: no recipe is in the build', OF.INDB.length === 0 && out.sum.indb === false && text.length < 300 && !INDB.some(r => text.includes(r[1])));
  const shell = [...readFileSync(join(out.dir, 'sw.js'), 'utf8').match(/const SHELL = \[([\s\S]*?)\n\];/)[1].matchAll(/'(js\/[^']+)'/g)].map(m => m[1]);
  check('the offline list still names only files that are there', shell.includes(sw.FILE) && shell.every(f => existsSync(join(out.dir, f))), shell.filter(f => !existsSync(join(out.dir, f))));
  check('search works: the app\'s own dishes, no INDB rows, nothing thrown', ['biryani', 'daal', 'dhokla', 'roti', 'zzz'].every(q => O.search(q).every(e => e.ref.t !== 'indb')) && O.search('biryani').length > 0);

  /* ---- a meal logged from a recipe before it was left out ---- */
  const now = Date.now(), old = { id: 'o', at: now, /* 28 Dec 2026: was an hour ago, which is yesterday when the test runs between midnight and 1 am */ meal: 'Snack', source: 'search', ref: { t: 'indb', id: 'ASC001' }, opts: { servings: 2 }, name: 'Hot tea (Garam Chai)', label: '2 × tea cup', kcal: 68, protein: 2, carbs: 8, fat: 3 };
  check('control: the recipe is known in the usual build', !!N.lookup(old.ref) && N.estimate(old.ref, old.opts).kcal > 0);
  const t = O.dayTotals([old], now); check('old meal: its saved figures still count', t.kcal === 68 && t.protein === 2 && t.items[0].name === old.name, t);
  check('old meal: looking it up says "not known", and an estimate is "no figures", not a crash or 0 kcal', !O.lookup(old.ref) && (e => e.kcal === null && e.protein === null)(O.estimate(old.ref, old.opts)), O.estimate(old.ref, old.opts));
  const M = await load(out.dir, 'micros-main.js'), W = await load(out.dir, 'weekly.js'), FS = await load(out.dir, 'foodsync.js'), D = await load(out.dir, 'dietplan.js');
  let err = null; try { M.dayMicros?.([old]); W.weekReport({ log: [old], profile: { age: 30, sex: 'female', weightKg: 60, heightCm: 165 }, now, sessions: [], weights: [] }); FS.foodDayRows('u', { food: { log: [old] } }, now); D.refAllowed(old.ref, { avoid: ['peanut'] }); O.ingredientsOf(old.ref, old.opts); } catch (e) { err = e.stack; }
  check('old meal: vitamins, weekly report, coach row and diet rules all still run', err === null, err);
  const H2 = await load(out.dir, 'halal.js'); check('old meal: a recipe tagged non-halal stays tagged', H2.nonHalal('anything', { t: 'indb', id: 'ASC035' }) === 'pork');
} finally { rmSync(tmp, { recursive: true, force: true }); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
