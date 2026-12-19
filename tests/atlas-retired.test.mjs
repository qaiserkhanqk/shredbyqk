// QK Atlas and the generic skin/scalp cross-section are retired for clients (QK final brief, 19 Dec 2026: "Remove Atlas
// comprehensively"). Nothing in the client may open them: no flag, no ?atlas=1, no sessionStorage latch, no owner-preview
// toggle, no Explore button, no offline-cache entry and no copy in the iPhone bundle. The shared skeleton, muscle and heart
// models used by movement replay, Performance Lab, rehab and data review stay.
// Browser check that an upgraded phone makes zero requests for retired files: tests/atlas-retired-ui.cjs.
// Run: node tests/atlas-retired.test.mjs
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PROTO_FLAGS, readProtoFlags, atlasOn, retireLegacyFlags, RETIRED_FLAGS } from '../js/proto-flags.js';
import { ASSETS, usable, RETIRED_PATHS, isRetiredPath } from '../js/asset-registry.js';

let fails = 0, count = 0;
const ok = (name, cond, detail = '') => { count++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && detail ? '  — ' + detail : ''}`); };
const mem = (init = {}) => { const m = { ...init }; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; };
const ROOT = new URL('..', import.meta.url).pathname;
const read = f => readFileSync(join(ROOT, f), 'utf8');

// --- Gate: always off, whatever an old phone, link or tab says.
ok('A1 no atlasV2 or skinTissue3D switch remains', !('atlasV2' in PROTO_FLAGS) && !('skinTissue3D' in PROTO_FLAGS));
ok('A2 an old saved "atlasV2: true" is ignored', readProtoFlags(mem({ shred_proto_flags_v1: '{"atlasV2":true,"skinTissue3D":true}' })).atlasV2 === undefined);
ok('A3 ?atlas=1 does not turn it on', atlasOn({ search: '?atlas=1' }, mem(), mem()) === false);
ok('A4 a sessionStorage latch does not turn it on', atlasOn({ search: '' }, mem(), mem({ qk_atlas: '1' })) === false);
ok('A5 an old saved switch does not turn it on', atlasOn({ search: '' }, mem({ shred_proto_flags_v1: '{"atlasV2":true}' }), mem()) === false);
ok('A6 atlasOn with no arguments is off', atlasOn() === false);
const ls = mem({ shred_proto_flags_v1: '{"atlasV2":true,"skinTissue3D":true,"scalpScanner":true}' }), ss = mem({ qk_atlas: '1' });
retireLegacyFlags(ls, ss);
const after = JSON.parse(ls.m.shred_proto_flags_v1);
ok('A7 start-up clean-up removes the retired switches and keeps the rest', !('atlasV2' in after) && !('skinTissue3D' in after) && after.scalpScanner === true, ls.m.shred_proto_flags_v1);
ok('A8 start-up clean-up clears the tab latch', !('qk_atlas' in ss.m));
ok('A9 clean-up survives blocked storage', (() => { try { retireLegacyFlags({ getItem() { throw new Error('x'); } }, { removeItem() { throw new Error('x'); } }); return true; } catch { return false; } })());
ok('A10 the retired names are listed in one place', RETIRED_FLAGS.includes('atlasV2') && RETIRED_FLAGS.includes('skinTissue3D'));

// --- No client entry points.
const CLIENT = ['js/app.js', 'js/move-ui.js', 'js/brain-today-ui.js', 'js/twin/twin-ui.js', 'js/twin/view.js', 'js/ownerpreview.js', 'js/skin-ui.js', 'js/hair-ui.js', 'js/skincheck-ui.js', 'js/scalp-ui.js', 'index.html'];
for (const f of CLIENT) {
  const t = read(f);
  ok(`B ${f}: no Atlas import, gate, button or cross-section mount`, !/atlas-v2|atlasOn\(|data-qk-atlas|atlasBox|opAtlas|skin3d|mountTissue|skTissue|hrTissue|Explore (skin|the scalp|body systems|reference anatomy)/.test(t),
    (t.match(/atlas-v2|atlasOn\(|data-qk-atlas|atlasBox|opAtlas|skin3d|mountTissue|skTissue|hrTissue|Explore (skin|the scalp|body systems|reference anatomy)/g) || []).join(' '));
}
ok('B app.js clears retired switches at start-up', /retireLegacyFlags\(/.test(read('js/app.js')));
// No JS module anywhere still imports a retired file.
const jsFiles = []; (function walk(d) { for (const n of readdirSync(join(ROOT, d))) { const p = join(d, n); if (statSync(join(ROOT, p)).isDirectory()) walk(p); else if (/\.m?js$/.test(n)) jsFiles.push(p); } })('js');
const importers = jsFiles.filter(f => /import\(?\s*['"][^'"]*(atlas-v2|skin3d)/.test(read(f)));
ok('B no module under js/ imports a retired file', !importers.length, importers.join(' '));
ok('B retired modules are gone from the source tree', !existsSync(join(ROOT, 'js/atlas-v2')) && !existsSync(join(ROOT, 'js/skin3d.js')) && !existsSync(join(ROOT, 'js/skin3d-worker.js')));

// --- Offline cache, service worker and iPhone bundle.
const sw = read('sw.js'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
ok('C SHELL lists no retired file', !/atlas-v2|skin3d/.test(shell));
ok('C SHELL lists only files that exist', [...shell.matchAll(/'([^']+)'/g)].map(m => m[1]).filter(p => p !== './').every(p => existsSync(join(ROOT, p))),
  [...shell.matchAll(/'([^']+)'/g)].map(m => m[1]).filter(p => p !== './' && !existsSync(join(ROOT, p))).join(' '));
ok('C the service worker refuses retired paths without a network request (a cached old build cannot load them)', /RETIRED\s*=/.test(sw) && /RETIRED\.test\(/.test(sw));
const swRetired = new RegExp(sw.match(/RETIRED\s*=\s*\/(.+)\/;/)?.[1] || 'x^');
ok('C the service worker pattern covers every retired path', RETIRED_PATHS.every(p => swRetired.test('https://x.test/' + p)) && !swRetired.test('https://x.test/models/skeleton/skeleton-low.glb') && !swRetired.test('https://x.test/models/heart/heart.glb'));
const nb = read('tools/build-native-web.mjs');
ok('C the iPhone bundle builder skips retired paths', /isRetiredPath/.test(nb) && /filter/.test(nb));
ok('C isRetiredPath matches models and modules but not shared models', isRetiredPath('models/atlas-v2/body.bin') && isRetiredPath('js/atlas-v2/host.js') && isRetiredPath('js/skin3d.js') && !isRetiredPath('models/skeleton/skeleton-low.glb') && !isRetiredPath('models/heart/heart.glb') && !isRetiredPath('js/skincheck.js'));

// --- Asset registry: retired assets are never usable and serve no department; shared ones stay.
const retired = ASSETS.filter(a => a.gate === 'retired');
ok('D the Atlas model packs are marked retired and serve no department', ['atlas-body', 'atlas-brain'].every(id => retired.some(a => a.id === id && !a.usedBy.length)));
ok('D a retired asset is never usable', retired.every(a => !usable(a.id)));
ok('D no skin cross-section entry remains', !ASSETS.some(a => a.id === 'skin-block'));
ok('D shared models stay usable for training, Performance Lab and rehab', usable('skeleton') && usable('muscles') && usable('heart') && ASSETS.find(a => a.id === 'skeleton').usedBy.includes('perflab') && ASSETS.find(a => a.id === 'skeleton').usedBy.includes('rehab'));
ok('D the shared skeleton, muscle and heart files are still on disk', ['models/skeleton/skeleton-low.glb', 'models/skeleton/muscles-low.glb', 'models/heart/heart.glb'].every(f => existsSync(join(ROOT, f))));

console.log(`\natlas-retired: ${count - fails} passed, ${fails} failed`);
if (fails) process.exit(1);
