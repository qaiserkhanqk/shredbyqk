// Library gaps (17 Dec 2026): the reviewed set from free-exercise-db (public domain), behind the libraryGaps flag.
// Run: node tests/library-gaps.test.mjs
import { GAPS } from '../js/library-gaps.js';
import { PROTO_FLAGS as FLAG_DEFS, readProtoFlags as readFlags, PROTO_KEY } from '../js/proto-flags.js';
import { readFileSync } from 'node:fs';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

// Flag OFF by default: the library is unchanged.
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
check('flag exists and is ON by default', FLAG_DEFS.libraryGaps?.default === true && readFlags({ getItem: () => null }).libraryGaps === true);
globalThis.localStorage = { getItem: k => k === PROTO_KEY ? JSON.stringify({ libraryGaps: false }) : null, setItem() {} };
const off = await import('../js/library.js?off');
check('flag off: none of the new exercises are in the library', GAPS.every(g => !off.LIB[g[0]]));

// Flag ON: every new exercise appears once, with valid muscles, a guide and a source id, and no duplicate by name.
globalThis.window = globalThis; globalThis.localStorage = { getItem: k => k === PROTO_KEY ? JSON.stringify({ libraryGaps: true }) : null, setItem() {} };
const on = await import('../js/library.js?on');
check('flag on: all 10 added', GAPS.length === 10 && GAPS.every(g => on.LIB[g[0]]));
check('flag on: ids unique across the library', new Set(on.LIBRARY.map(x => x.id)).size === on.LIBRARY.length);
const norm = s => s.toLowerCase().replace(/[^a-z]/g, '');
const names = off.LIBRARY.map(x => norm(x.name));
check('no new exercise duplicates an existing name', GAPS.every(g => !names.includes(norm(g[1]))), GAPS.filter(g => names.includes(norm(g[1]))).map(g => g[1]).join(', '));
for (const [id, , muscles, , pattern, extra] of GAPS) {
  check(`${id}: known muscle groups`, muscles.every(m => on.MUSCLES.includes(m)));
  check(`${id}: voice-guided with its own guide and a free-exercise-db source id`, pattern === null && extra.guide?.length > 60 && /^[A-Z][A-Za-z_-]+$/.test(extra.src));
  check(`${id}: no banned claim words`, !/\b(diagnos\w*|treat\w*|cure\w*|accurate|validated)\b/i.test(extra.guide));
}
// Licence: the file names the public-domain source; nothing from ExRx or Physiopedia.
const src = readFileSync(new URL('../js/library-gaps.js', import.meta.url), 'utf8');
check('attribution: names free-exercise-db and the Unlicense', /free-exercise-db/.test(src) && /Unlicense/.test(src));
check('no content pulled from ExRx or Physiopedia URLs', !/exrx\.net\/|physio-pedia\.com\//i.test(src));
console.log(fails ? `\n${fails} FAILED` : '\nall library-gaps tests passed'); process.exit(fails ? 1 : 0);
