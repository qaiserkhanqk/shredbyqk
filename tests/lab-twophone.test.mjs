// Two paired phones (js/lab-twophone.js): reading the clip, lining up, tilts and plain messages.
// Run: node tests/lab-twophone.test.mjs
import { readPairClip, pairError, pairLags, pairTilts, twoPhone, PAIR_PLACES } from '../js/lab-twophone.js';

let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

// A stand-in plugin holding 10 MB, read back in chunks.
const bytes = new Uint8Array(10 * 1024 * 1024 + 123); for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 31) & 255;
const reads = [];
const P = { readFile: async ({ offset, length }) => { reads.push(offset); return { size: bytes.length, data: Buffer.from(bytes.subarray(offset, offset + length)).toString('base64') }; } };
const prog = [];
const f = await readPairClip(P, 'c1', { onProgress: x => prog.push(x) });
const back = new Uint8Array(await f.arrayBuffer());
check('readPairClip: every byte comes back, in 4 MB chunks', back.length === bytes.length && back.every((v, i) => v === bytes[i]) && reads.length === 3, `${back.length} ${reads}`);
check('readPairClip: progress ends at 100%', prog.at(-1) === 1);
let big = null; try { await readPairClip({ readFile: async () => ({ size: 400 * 1024 * 1024, data: 'AAAA' }) }, 'x'); } catch (e) { big = e.message; }
check('readPairClip: a huge clip gives a plain message', /too large/.test(big || ''), big);

check('pairLags: clock sync used when it worked', JSON.stringify(pairLags({ lag: 0.042, syncMs: 3.4 })?.lags) === '[0,0.042]' && /within about 3 ms/.test(pairLags({ lag: 0.042, syncMs: 3.4 }).text));
check('pairLags: falls back (clap or movement) when the clocks were not compared', pairLags({ lag: 0, syncMs: -1 }) === null && pairLags({}) === null);
check('pairTilts: sensor tilt passed through, missing ones are null', JSON.stringify(pairTilts({ main: { tiltDeg: 4, rollDeg: -1 }, helper: { tiltDeg: null, rollDeg: null } })) === '[{"tiltDeg":4,"rollDeg":-1},null]');
check('pairError: closing the screen says nothing', pairError(new Error('cancelled')) === null);
check('pairError: camera refused points to Settings', /Settings › Shred › Camera/.test(pairError('camera-denied')));
check('pairError: a lost connection keeps the native plain message', pairError(new Error('The second phone disconnected.')) === 'The second phone disconnected.');
check('twoPhone: null off the iPhone app', twoPhone() === null);
check('places: this phone is a side camera, the helper behind or in front', PAIR_PLACES.me.every(([v]) => /^side/.test(v)) && PAIR_PLACES.helper.map(([v]) => v).join() === 'back,front');

console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`);
process.exit(fails ? 1 : 0);
