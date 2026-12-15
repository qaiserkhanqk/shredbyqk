// Grey-card command end to end on synthetic BMP/PNG files (launch brief §08). Run: node tests/greycard-cli.test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { run, readBmp, parseCsv } from '../tools/greycard-analyse.mjs';
import { synthCapture } from '../tools/lib/greycard.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); if (!ok) fails++; };

function writeBmp(file, { rgba, width: w, height: h }) {
  const stride = Math.ceil(w * 3 / 4) * 4, size = 54 + stride * h, b = Buffer.alloc(size);
  b.write('BM', 0); b.writeUInt32LE(size, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14); b.writeInt32LE(w, 18); b.writeInt32LE(h, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28); b.writeUInt32LE(stride * h, 34);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, d = 54 + y * stride + x * 3; b[d] = rgba[s + 2]; b[d + 1] = rgba[s + 1]; b[d + 2] = rgba[s]; }
  fs.writeFileSync(file, b);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-test-')), out = path.join(dir, 'out');
const rows = ['capture_id,participant_id,consent,series_id,condition,file,device,camera,os,app_version,lux,iso,exposure_s,roi_x,roi_y,roi_w,roi_h,notes'];
const add = (id, cond, series, opts, consent = 'yes') => { const c = synthCapture(opts); writeBmp(path.join(dir, id + '.bmp'), c); rows.push([id, 'P001', consent, series, cond, id + '.bmp', 'iPhone 12 Pro Max', 'wide', 'iOS 27.2', 'v258', '', '', '', c.roi.x, c.roi.y, c.roi.w, c.roi.h, ''].join(',')); };
for (let i = 0; i < 4; i++) add('d' + i, 'dim', 'S1', { level: 70, sd: 2.5, seed: 3 + i * 5 });
for (let i = 0; i < 3; i++) add('b' + i, 'bright', 'S2', { level: 170, sd: 1, seed: 40 + i * 5 });
add('b3', 'bright', 'S2', { level: 170, sd: 1, glare: 85, seed: 99 });
add('x0', 'dim', 'S1', { level: 70, sd: 2.5, seed: 77 }, 'no');
// One capture through the macOS converter (PNG), when sips is present.
let sips = true; try { execFileSync('sips', ['-s', 'format', 'png', path.join(dir, 'd3.bmp'), '--out', path.join(dir, 'd3.png')], { stdio: 'ignore' }); rows[4] = rows[4].replace('d3.bmp', 'd3.png'); } catch { sips = false; }
fs.writeFileSync(path.join(dir, 'sheet.csv'), rows.join('\n') + '\n');

check('collection sheet parses with every column', Object.keys(parseCsv(rows.join('\n'))[0]).length === 18);
check('BMP reader round-trips', (() => { const c = synthCapture({ seed: 5 }), f = path.join(dir, 'rt.bmp'); writeBmp(f, c); const r = readBmp(fs.readFileSync(f)); return r.width === c.width && r.rgba[(20 * c.width + 30) * 4] === c.rgba[(20 * c.width + 30) * 4]; })());
const { report, md, stem } = run(path.join(dir, 'sheet.csv'), dir, out);
const dim = report.series.find(s => s.condition === 'dim'), bright = report.series.find(s => s.condition === 'bright');
check('dim series measured near the known 2.5', dim.ok && Math.abs(dim.repeatNoiseSd - 2.5) < 0.4, JSON.stringify(dim));
check('bright series measured lower than dim', bright.ok && bright.repeatNoiseSd < dim.repeatNoiseSd);
check('capture with a reflection is rejected with a reason, not silently used', bright.rejected.some(x => x.id === 'b3' && /Reflection/.test(x.reasons.join(' '))));
check('capture without recorded consent is skipped', report.skipped.some(x => x.id === 'x0' && /consent/.test(x.reason)));
check(`PNG through macOS converter works${sips ? '' : ' (sips missing: skipped)'}`, !sips || dim.accepted === 4);
check('report and summary files written, stamped with code version and input hash', fs.existsSync(stem + '.json') && fs.existsSync(stem + '.md') && /greycard 1\.0\.0/.test(md) && /^[0-9a-f]{16}$/.test(report.inputHash));
check('labelled preliminary, single device', report.preliminary && report.singleDevice && /preliminary, single device/.test(md));
check('same inputs → same report', JSON.stringify(run(path.join(dir, 'sheet.csv'), dir, path.join(dir, 'out2')).report) === JSON.stringify(report));
check('temporary converted files are cleaned up', !fs.readdirSync(os.tmpdir()).some(f => f.startsWith('greycard-') && fs.statSync(path.join(os.tmpdir(), f)).mtimeMs > Date.now() - 60e3));
fs.rmSync(dir, { recursive: true, force: true });
process.exit(fails ? 1 : 0);
