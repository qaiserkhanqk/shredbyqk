// The nudity checker itself (js/community/photo-model.js, 1 Jan 2027), run here on plain made-up pictures: coloured shapes,
// never a person, and only two looks, because this runs without a graphics chip and is slow. This shows that the files are whole, load and answer. It does NOT measure how well it finds nudity: no
// explicit picture is used in this project, so that rests on its makers' own figures (models/photo-check/LICENCE.md).
// Run: TZ=Asia/Dubai node tests/photo-check.test.mjs (the limits and the fail-closed rules: tests/friends.test.mjs)
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { load } from '../js/community/photo-model.js';
import { checkPhoto } from '../js/community/photo-check.js';
globalThis.require = createRequire(import.meta.url); // TensorFlow.js looks for this when it runs in Node; a browser never does
let pass = 0, fail = 0; const ok = (n, c, got) => { if (c) pass++; else { fail++; console.log('FAIL', n, got === undefined ? '' : JSON.stringify(got)); } };
const at = f => new URL(`../models/photo-check/${f}`, import.meta.url), read = async f => { const b = readFileSync(at(f)); return f.endsWith('.json') ? JSON.parse(b) : b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const notes = readFileSync(at('LICENCE.md'), 'utf8'), sha = p => createHash('sha256').update(readFileSync(p)).digest('hex');
ok('the files are the ones written down', ['weights.bin', 'model.json'].every(f => notes.includes(sha(at(f)))) && notes.includes(sha(new URL('../vendor/tf.fesm.min.mjs', import.meta.url))));
const W = 300, H = 200, pic = f => { const data = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) data.set([...f(x, y), 255], (y * W + x) * 4); return { data, width: W, height: H }; };
const court = pic((x, y) => (Math.abs(x - 150) < 3 || Math.abs(y - 100) < 3 ? [255, 255, 255] : y < 100 ? [40, 90, 170] : [50, 130, 80])), ball = pic((x, y) => ((x - 150) ** 2 + (y - 100) ** 2 < 2500 ? [210, 230, 60] : [235, 235, 235]));
const look = await load(read);
for (const [n, p] of [['a drawn court', court], ['a drawn ball', ball]]) {
  const s = await look(p), v = Object.values(s); console.log(n, JSON.stringify(Object.fromEntries(Object.entries(s).map(([k, x]) => [k, +x.toFixed(3)]))));
  ok(`${n}: five shares that add up to one`, Object.keys(s).sort().join() === 'drawing,hentai,neutral,porn,sexy' && v.every(x => x >= 0 && x <= 1) && Math.abs(v.reduce((a, b) => a + b, 0) - 1) < 0.01, s);
  ok(`${n}: may be shared`, await checkPhoto(p, async () => async () => s).then(() => true, e => e.message) === true);
}
ok('a file that cannot be read stops the photo', await checkPhoto(ball, () => load(async () => { throw new Error('404'); })).then(() => 'shared', e => e.message) === 'no-check');
console.log(`photo-check: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
