#!/usr/bin/env node
// Grey-card calibration: analyse a collection sheet of iPhone captures, privately, on this Mac (launch brief §08).
//   node tools/greycard-analyse.mjs <sheet.csv> <photosDir> <outDir>
// Photos are converted with macOS `sips` (HEIC/JPEG/PNG → BMP) into a temporary folder that is deleted afterwards.
// Nothing is uploaded. Output: <outDir>/greycard-<date>-<hash>.json and .md, stamped with the code version and a hash of
// every input file, so the same inputs always give the same report. This never edits js/skincheck.js.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { analyseSeries, summarise, VERSION } from './lib/greycard.js';

export const COLUMNS = ['capture_id', 'participant_id', 'consent', 'series_id', 'condition', 'file', 'device', 'camera', 'os', 'app_version', 'lux', 'iso', 'exposure_s', 'roi_x', 'roi_y', 'roi_w', 'roi_h', 'notes'];

export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(c => c !== '')) rows.push(row); row = []; } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.some(c => c !== '')) rows.push(row); }
  const [head, ...body] = rows; return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

/** Minimal BMP reader (24- or 32-bit, uncompressed, as `sips` writes). Returns { rgba, width, height }. */
export function readBmp(buf) {
  if (buf.toString('ascii', 0, 2) !== 'BM') throw new Error('not a BMP');
  const off = buf.readUInt32LE(10), w = buf.readInt32LE(18), hRaw = buf.readInt32LE(22), bpp = buf.readUInt16LE(28), h = Math.abs(hRaw);
  if (bpp !== 24 && bpp !== 32) throw new Error(`unsupported BMP: ${bpp} bits`);
  const bytes = bpp / 8, stride = Math.ceil(w * bytes / 4) * 4, rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) { const sy = hRaw > 0 ? h - 1 - y : y; for (let x = 0; x < w; x++) { const s = off + sy * stride + x * bytes, d = (y * w + x) * 4; rgba[d] = buf[s + 2]; rgba[d + 1] = buf[s + 1]; rgba[d + 2] = buf[s]; rgba[d + 3] = 255; } }
  return { rgba, width: w, height: h };
}

function defaultRoi(w, h) { const rw = Math.round(w * 0.4), rh = Math.round(h * 0.4); return { x: Math.round((w - rw) / 2), y: Math.round((h - rh) / 2), w: rw, h: rh }; }

export function run(sheetPath, photosDir, outDir) {
  const rows = parseCsv(fs.readFileSync(sheetPath, 'utf8'));
  const missing = COLUMNS.filter(c => !(rows[0] && c in rows[0]));
  if (rows.length && missing.length) throw new Error(`sheet is missing columns: ${missing.join(', ')}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'greycard-')), skipped = [], hashes = crypto.createHash('sha256'), bySeries = new Map();
  try {
    for (const r of rows) {
      if (r.consent.toLowerCase() !== 'yes') { skipped.push({ id: r.capture_id, reason: 'no recorded consent' }); continue; }
      const src = path.join(photosDir, r.file);
      if (!fs.existsSync(src)) { skipped.push({ id: r.capture_id, reason: 'file not found' }); continue; }
      const raw = fs.readFileSync(src); hashes.update(r.capture_id).update(raw);
      let img;
      if (/\.bmp$/i.test(src)) img = readBmp(raw);
      else { const out = path.join(tmp, r.capture_id + '.bmp'); execFileSync('sips', ['-s', 'format', 'bmp', src, '--out', out], { stdio: 'ignore' }); img = readBmp(fs.readFileSync(out)); }
      const roi = r.roi_w ? { x: +r.roi_x, y: +r.roi_y, w: +r.roi_w, h: +r.roi_h } : defaultRoi(img.width, img.height);
      const key = r.series_id; if (!bySeries.has(key)) bySeries.set(key, { condition: r.condition, device: r.device, caps: [] });
      bySeries.get(key).caps.push({ id: r.capture_id, ...img, roi });
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const series = [...bySeries.entries()].map(([id, s], i) => ({ series: id, device: s.device, ...analyseSeries(s.caps, { condition: s.condition, seed: 1 + i }) }));
  const devices = [...new Set(series.map(s => s.device).filter(Boolean))];
  const report = { ...summarise(series, { sheet: path.basename(sheetPath), devices, captures: rows.length }), skipped, inputHash: hashes.digest('hex').slice(0, 16) };
  fs.mkdirSync(outDir, { recursive: true });
  const stem = path.join(outDir, `greycard-${new Date().toISOString().slice(0, 10)}-${report.inputHash}`);
  const md = [`# Grey-card calibration report`, ``, `${VERSION} · inputs ${report.inputHash} · devices: ${devices.join(', ') || 'none'} · **preliminary${report.singleDevice ? ', single device' : ''}**`, ``,
    `| Series | Condition | Accepted | Repeat noise (code values) | 95% interval | Light gradient | Card texture | Why not measured |`, `|---|---|---|---|---|---|---|---|`,
    ...series.map(s => `| ${s.series} | ${s.condition} | ${s.accepted}/${s.captures} | ${s.ok ? s.repeatNoiseSd : '—'} | ${s.ci95 ? s.ci95.join('–') : '—'} | ${s.ok ? s.lightGradient : '—'} | ${s.ok ? s.textureSd : '—'} | ${s.ok ? '' : s.reason} |`),
    ``, ...series.flatMap(s => s.rejected.map(x => `- Retake ${x.id}: ${x.reasons.join(' ')}`)), ...skipped.map(x => `- Skipped ${x.id}: ${x.reason}`), ``,
    `Current NOISE_SD: ${report.currentNoiseSd}. Suggested from the dim series: ${report.suggestedNoiseSd ? `${report.suggestedNoiseSd.value} (${report.suggestedNoiseSd.ci95?.join('–')})` : 'none yet'}.`, ``, report.note].join('\n');
  fs.writeFileSync(stem + '.json', JSON.stringify(report, null, 2)); fs.writeFileSync(stem + '.md', md + '\n');
  return { report, md, stem };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [sheet, dir, out = '.'] = process.argv.slice(2);
  if (!sheet || !dir) { console.error('usage: node tools/greycard-analyse.mjs <sheet.csv> <photosDir> <outDir>'); process.exit(2); }
  console.log(run(sheet, dir, out).md);
}
