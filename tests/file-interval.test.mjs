// The frame rate is read from the video file itself, not from playing it (31 Dec 2026): the same real 25 fps walking clip gave
// 119 steps a minute on one read and 104 on the next, because a busy machine took it for 30 fps. Run: node tests/file-interval.test.mjs
import test from 'node:test'; import a from 'node:assert/strict'; import fs from 'node:fs';
import { fileInterval } from '../js/videostep.js';
const u32 = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((x, i) => b.writeUInt32BE(x, i * 4)); return b; };
const box = (kind, ...parts) => { const p = Buffer.concat(parts); return Buffer.concat([u32(p.length + 8), Buffer.from(kind), p]); };
const trak = (what, scale, runs) => box('trak', box('mdia', box('mdhd', u32(0, 0, 0, scale, 0, 0)), box('hdlr', u32(0, 0), Buffer.from(what), u32(0, 0, 0)), box('minf', box('stbl', box('stts', u32(0, runs.length, ...runs.flat()))))));
const film = (runs, { scale = 600, first = [], after = false, audio = true } = {}) => { const moov = box('moov', ...(audio ? [trak('soun', 48000, [[500, 1024]])] : []), trak('vide', scale, runs)), mdat = box('mdat', Buffer.alloc(5000)); return new Blob([box('ftyp', Buffer.from('qt  '), u32(0)), ...first, ...(after ? [mdat, moov] : [moov, mdat])]); };
const near = (x, fps) => a.ok(Math.abs(x - 1 / fps) < 1e-9, `${1 / x} is not ${fps}`);
test('24, 25, 30, 60 and 240 frames a second, with sound, and the table at either end of the file', async () => {
  near(await fileInterval(film([[217, 24]])), 25); near(await fileInterval(film([[217, 24]], { after: true })), 25);
  for (const [n, d, s] of [[24, 25, 600], [30, 20, 600], [60, 10, 600], [240, 1, 240]]) near(await fileInterval(film([[300, d]], { scale: s })), n);
  near(await fileInterval(film([[300, 1001]], { scale: 30000 })), 30); // 29.97 is stored this way
});
test('uneven phone timing gives the usual frame, and a slow-motion file its slowed part', async () => {
  near(await fileInterval(film(Array.from({ length: 200 }, (_, i) => [1, i % 5 ? 20 : 21]))), 30);
  near(await fileInterval(film([[60, 10], [400, 20], [60, 10]])), 30); // a 60 fps lead-in, then 30: the larger interval, as before
});
test('anything it cannot read is left to the old way, never guessed', async () => {
  for (const b of [null, new Blob([]), new Blob([Buffer.from('not a video at all, just some words here')]), new Blob([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(400)]), film([]), new Blob([box('ftyp', u32(0)), u32(3), Buffer.from('moov'), Buffer.alloc(40)])]) a.equal(await fileInterval(b), null);
  const whole = Buffer.from(await film([[217, 24]]).arrayBuffer()); for (let n = 9; n < whole.length; n += 37) { const v = await fileInterval(new Blob([whole.subarray(0, n)])); a.ok(v === null || Math.abs(v - .04) < 1e-9); }
});
test('the app asks the file first, then plays it only when the file cannot say', () => a.match(fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), /await fileInterval\(me\.file\) \|\| await probeInterval\(video\)/));
