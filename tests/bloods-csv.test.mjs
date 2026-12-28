// A spreadsheet file of confirmed blood results, made on the phone (five-star roadmap, Longevity gap 8, 25 Dec 2026).
// js/bloods-csv.js. Run: TZ=Asia/Dubai node tests/bloods-csv.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as B from '../js/bloods.js';
import { bloodsCSV, csvRows, csvCell, CSV_COLUMNS, CSV_NOTE } from '../js/bloods-csv.js';
import { LAUNCH_FLAGS, launchFlag, LAUNCH_KEY } from '../js/launch-flags.js';

let n = 0, fail = 0;
const t = (name, f) => { try { f(); n++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n')[0]}`); } };
const now = Date.parse('2026-12-25T08:00:00Z'), D = 864e5;
const lab = (id, value, unit, lo, hi, ago = 0, more = {}) => { const r = B.readResult({ id, value, unit, labLow: lo, labHigh: hi, at: now - ago * D }); assert.ok(r.ok, r.error); return { ...r.entry, confirmed: true, ...more }; };
const S0 = bloods => ({ profile: { sex: 'female', age: 34 }, longevity: { bloods } });
const parse = text => text.replace(/^\ufeff/, '').trimEnd().split('\r\n').map(line => { const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; }
  out.push(cur); return out; });

t('nothing confirmed: no file', () => { assert.equal(bloodsCSV(S0([])), null); assert.equal(bloodsCSV({}), null); assert.equal(bloodsCSV(null), null); });
t('one row per confirmed result, with the header first', () => {
  const f = bloodsCSV(S0([lab('glucose', 92, 'mg/dL', 70, 99, 10), lab('ferritin', 22, 'µg/L', 15, 150, 10)]), { now });
  const rows = parse(f.text); assert.deepEqual(rows[0], [...CSV_COLUMNS]); assert.equal(rows.length, 3); assert.equal(f.rows, 2);
  assert.equal(f.name, 'blood-results-2026-12-25.csv'); assert.match(f.mime, /text\/csv/);
});
t('the number and unit are the ones printed on the report, not the stored unit', () => {
  const r = csvRows(S0([lab('glucose', 92, 'mg/dL', 70, 99)]))[0];
  assert.equal(r.result, 92); assert.equal(r.unit, 'mg/dL'); assert.equal(r.from, 70); assert.equal(r.to, 99); assert.equal(r.test, B.marker('glucose').name);
});
t('a result with no printed range has empty range cells (the app\'s typical range is never written)', () => {
  const r = csvRows(S0([lab('glucose', 5.1, 'mmol/L', '', '')]))[0]; assert.equal(r.from, ''); assert.equal(r.to, '');
});
t('a "<" or ">" sign has its own column', () => {
  const e = { ...lab('hscrp', 0.3, 'mg/L', 0, 5), q: '<' }, r = csvRows(S0([e]))[0]; assert.equal(r.sign, '<'); assert.equal(r.result, 0.3);
});
t('the file carries no reading of any result', () => {
  const f = bloodsCSV(S0([lab('k', 6.8, 'mmol/L', 3.5, 5.1), lab('ferritin', 4, 'µg/L', 15, 150)]), { now });
  assert.ok(!/\b(low|high|urgent|outside|within|above|below|steady|improving|worsening|normal)\b/i.test(f.text), f.text);
});
t('left out: unconfirmed, removed, corrected-away and demo values, and both sides of an unsettled conflict', () => {
  const keep = lab('hb', 13.1, 'g/dL', 12, 15.5, 5);
  const a = lab('k', 4.1, 'mmol/L', 3.5, 5.1, 3, { draw: 'd1' }), b = lab('k', 5.9, 'mmol/L', 3.5, 5.1, 3, { draw: 'd1' });
  const log = [keep, { ...lab('glucose', 90, 'mg/dL', 70, 99, 5), confirmed: false }, { ...lab('ldl', 3, 'mmol/L', 0, 3, 5), deletedAt: now }, { ...lab('hdl', 1.2, 'mmol/L', 1, 2, 5), superseded: now }, { ...lab('tg', 1.2, 'mmol/L', 0, 1.7, 5), demo: true }, a, b];
  assert.ok(B.conflictsIn(log).length === 1, 'the fixture must hold a real conflict');
  assert.deepEqual(csvRows(S0(log)).map(r => r.test), [B.marker('hb').name]);
});
t('a corrected value is in the file once, marked as corrected', () => {
  const old = lab('hb', 11.3, 'g/dL', 12, 15.5, 5), log = B.correctEntry([old], old, { ...old, si: B.toSI(B.marker('hb'), 'g/dL', 13.1), value: 13.1 }, now);
  const rows = csvRows(S0(log)); assert.equal(rows.length, 1); assert.equal(rows[0].result, 13.1); assert.equal(rows[0].corrected, 'yes');
});
t('oldest sample first; the collection date is the one on the report when it was saved', () => {
  const rows = csvRows(S0([lab('hb', 13, 'g/dL', 12, 15.5, 2), lab('hb', 12.5, 'g/dL', 12, 15.5, 90, { drawDate: '2026-09-20', drawTime: '08:15', draw: 'x' })]));
  assert.equal(rows[0].date, '2026-09-20'); assert.equal(rows[0].time, '08:15'); assert.ok(rows[0].date < rows[1].date);
});
t('how each result was added is said in plain words', () => {
  const rows = csvRows(S0([lab('hb', 13, 'g/dL', 12, 15.5, 2, { via: 'report' }), lab('ldl', 2.5, 'mmol/L', 0, 3, 2, { via: 'typed' })]));
  assert.deepEqual(rows.map(r => r.source).sort(), ['Lab report, checked by you', 'Typed in by you']);
});
t('CSV rules: commas and quotes are quoted, a formula is never left as a formula, control characters go', () => {
  assert.equal(csvCell('a,b'), '"a,b"'); assert.equal(csvCell('say "hi"'), '"say ""hi"""'); assert.equal(csvCell('line\nbreak'), '"line\nbreak"');
  for (const bad of ['=1+1', '+cmd', '-2+3', '@SUM(A1)']) assert.equal(csvCell(bad)[0] === '"' ? csvCell(bad)[1] : csvCell(bad)[0], "'", bad);
  assert.equal(csvCell('a\u0000b'), 'a b'); assert.equal(csvCell(null), ''); assert.equal(csvCell(undefined), '');
  assert.equal(csvCell(4.2), '4.2'); assert.equal(csvCell(NaN), ''); assert.equal(csvCell(Infinity), '');
});
t('the file starts with a byte-order mark and uses CRLF, so a spreadsheet reads µ correctly', () => {
  const f = bloodsCSV(S0([lab('ferritin', 22, 'µg/L', 15, 150)]), { now });
  assert.equal(f.text.charCodeAt(0), 0xfeff); assert.ok(f.text.includes('µg/L')); assert.ok(f.text.endsWith('\r\n')); assert.ok(!/[^\r]\n/.test(f.text));
});
t('every line has the same number of fields as the header', () => {
  const f = bloodsCSV(S0([lab('glucose', 92, 'mg/dL', 70, 99, 10), lab('ferritin', 22, 'µg/L', 15, 150, 10), lab('k', 4.4, 'mmol/L', 3.5, 5.1, 400)]), { now });
  for (const r of parse(f.text)) assert.equal(r.length, CSV_COLUMNS.length);
});
t('the module is pure: no network, no storage, no DOM', () => {
  const s = readFileSync(new URL('../js/bloods-csv.js', import.meta.url), 'utf8').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|document\.|navigator\./.test(s));
});
t('the button is behind the bloodCsv switch, which ships on for everyone (26 Dec 2026, QK), and the download is a local file (no request)', () => {
  assert.equal(LAUNCH_FLAGS.bloodCsv, true);
  const mem = v => ({ getItem: k => (k === LAUNCH_KEY ? v : null), setItem() {} });
  assert.equal(launchFlag('bloodCsv', mem(null)), true); assert.equal(launchFlag('bloodCsv', mem('{"bloodCsv":false}')), false);
  const ui = readFileSync(new URL('../js/bloods-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /launchFlag\('bloodCsv'\) && latest\.length \?/);
  const h = ui.slice(ui.indexOf("closest('[data-bdcsv]')"), ui.indexOf("closest('[data-bdcsv]')") + 700);
  assert.match(h, /if \(!launchFlag\('bloodCsv'\)\) return;/); assert.match(h, /URL\.createObjectURL\(new Blob\(/); assert.ok(!/fetch\(|sendBeacon|XMLHttpRequest/.test(h));
});
t('the note beside the button promises only what the file does', () => { assert.match(CSV_NOTE, /sends it nowhere/); assert.ok(!/\b(accurate|validated|diagnose|treat|cure)\b/i.test(CSV_NOTE)); });

console.log(`bloods-csv: ${n} passed, ${fail} failed`); if (fail) process.exit(1);
