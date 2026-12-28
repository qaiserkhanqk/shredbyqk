// Builds audio/din/ for the hearing in noise check (js/hearing.js) from Speech Commands v0.02 digit clips
// (Warden 2018, CC BY 4.0). Usage: node tools/build-din-audio.mjs <folder with zero/ one/ ... nine/ clips> <speakerId> <out>
// For each digit: trim to the spoken part, even out loudness (same RMS) [J], short fades, 16 kHz mono WAV.
// noise.wav: 4 s of steady noise with the average spectrum of those digits (speech-shaped noise, as in Smits 2013),
// made by giving random phases to their average magnitude spectrum. Same RMS as the digits.
import fs from 'fs';
import path from 'path';

const [, , src, speaker, out] = process.argv;
const NAMES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const USE = [0, 1, 2, 3, 4, 5, 6, 8, 9];

function readWav(f) {
  const b = fs.readFileSync(f); let o = 12, fmt = null, data = null;
  while (o < b.length - 8) { const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) }; if (id === 'data') data = b.subarray(o + 8, o + 8 + n); o += 8 + n + (n & 1); }
  if (!fmt || fmt.bits !== 16 || fmt.ch !== 1) throw new Error(`${f}: need 16-bit mono`);
  const x = new Float32Array(data.length / 2); for (let i = 0; i < x.length; i++) x[i] = data.readInt16LE(i * 2) / 32768;
  return { sr: fmt.sr, x };
}
function writeWav(f, x, sr) {
  const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF'); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(f, b);
}
const rms = x => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
/** Keep the spoken part: frames (10 ms) above 10% of the loudest frame's RMS [J], plus 30 ms either side. */
function trim(x, sr) {
  const fr = Math.round(sr / 100), e = []; for (let i = 0; i + fr <= x.length; i += fr) e.push(rms(x.subarray(i, i + fr)));
  const mx = Math.max(...e), on = e.map(v => v > 0.1 * mx), a = on.indexOf(true), z = on.lastIndexOf(true), pad = 3;
  return x.slice(Math.max(0, (a - pad) * fr), Math.min(x.length, (z + 1 + pad) * fr));
}
function fade(x, sr, ms = 10) { const n = Math.round(sr * ms / 1000); for (let i = 0; i < n; i++) { x[i] *= i / n; x[x.length - 1 - i] *= i / n; } return x; }
function fft(re, im, inv = false) { // in place, length a power of 2
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
      re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

fs.mkdirSync(out, { recursive: true });
const TARGET = 0.08, digits = [];
let sr = 0;
for (const d of USE) {
  const w = readWav(path.join(src, NAMES[d], `${speaker}_nohash_0.wav`)); sr = w.sr;
  const t = trim(w.x, sr), g = TARGET / rms(t); for (let i = 0; i < t.length; i++) t[i] *= g;
  fade(t, sr); digits.push(t); writeWav(path.join(out, `d${d}.wav`), t, sr);
  console.log(`d${d}: ${(t.length / sr).toFixed(2)} s`);
}
// Long-term average magnitude spectrum of the digits (frames of 1024, Hann window).
const N = 1024, mag = new Float64Array(N); let frames = 0;
for (const x of digits) for (let i = 0; i + N <= x.length; i += N / 2) {
  const re = new Float64Array(N), im = new Float64Array(N); for (let k = 0; k < N; k++) re[k] = x[i + k] * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / (N - 1)));
  fft(re, im); for (let k = 0; k < N; k++) mag[k] += Math.hypot(re[k], im[k]); frames++;
}
const L = 1 << Math.ceil(Math.log2(sr * 4)), re = new Float64Array(L), im = new Float64Array(L);
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
for (let k = 1; k < L / 2; k++) { const m = mag[Math.round(k * N / L)] / frames, ph = 2 * Math.PI * rnd(); re[k] = m * Math.cos(ph); im[k] = m * Math.sin(ph); re[L - k] = re[k]; im[L - k] = -im[k]; }
fft(re, im, true);
const noise = Float32Array.from(re.subarray(0, Math.round(sr * 4))), g = TARGET / rms(noise); for (let i = 0; i < noise.length; i++) noise[i] *= g;
// The loop joins end to start: cross-fade 50 ms so there is no click.
const xf = Math.round(sr * 0.05); for (let i = 0; i < xf; i++) { const a = i / xf; noise[i] = noise[i] * a + noise[noise.length - xf + i] * (1 - a); }
writeWav(path.join(out, 'noise.wav'), noise.subarray(0, noise.length - xf), sr);
console.log(`noise: ${((noise.length - xf) / sr).toFixed(2)} s, ${frames} spectrum frames, ${sr} Hz`);
