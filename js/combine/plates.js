// Results from lab equipment (QK, 2026-12-06): a club that owns force plates (VALD ForceDecks, Hawkin Dynamics),
// a NordBord or a ForceFrame can bring its numbers into the Athlete Combine, by CSV export or typed in from a printout.
// The result then counts in the profile and the #1 limiter exactly like a camera result, tagged "lab".
//
// Column names below are matched loosely from vendors' public descriptions of their exports. They have NOT been checked
// against real export files yet (no club data on 2026-12-06), so unknown files fall back to "pick the column".
// Pure functions, unit tested (tests/plates.test.mjs).

/** What the file is. test = the Combine test it fills (js/combine/combine.js TESTS). */
export const LAB_KINDS = Object.freeze([
  { id: 'cmj', label: 'Countermovement jump', device: 'Force plates', test: 'cmj', sides: false },
  { id: 'hops', label: 'Hop test (RSI)', device: 'Force plates', test: 'hops', sides: false },
  { id: 'slj', label: 'Single-leg jump, left and right', device: 'Force plates', test: 'slHop', sides: true },
  { id: 'nordbord', label: 'Nordic hamstring strength', device: 'NordBord', test: 'nordicF', sides: true },
  { id: 'forceframe', label: 'Groin squeeze strength', device: 'ForceFrame', test: 'groinF', sides: true },
  { id: 'imtp', label: 'Mid-thigh pull (IMTP)', device: 'Force plates', test: 'imtp', sides: false },
]);
export const kindById = id => LAB_KINDS.find(k => k.id === id) || null;

/* ---------- CSV ---------- */
/** Parse CSV text: quoted fields, "" escapes, comma / semicolon / tab delimiters (whichever the header uses most). */
export function parseCsv(text) {
  const src = String(text || '').replace(/^﻿/, '');
  const first = src.split(/\r?\n/, 1)[0] || '';
  const delim = [',', ';', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const out = []; let row = [], cell = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) { if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  const lines = out.filter(r => r.some(c => c.trim() !== ''));
  if (!lines.length) return { headers: [], rows: [] };
  const headers = lines[0].map(h => h.trim());
  return { headers, rows: lines.slice(1).map(r => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()]))) };
}

/** A number from a cell: "41.2", "41,2" (comma decimal), "1 234". */
export function num(v) {
  if (v == null) return null;
  let s = String(v).trim().replace(/\s/g, '');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); // 2,345 = two thousand
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.'); // 41,5 = comma decimal
  const n = parseFloat(s.replace(/[^\d.\-eE]/g, ''));
  return Number.isFinite(n) ? n : null;
}

/* ---------- columns ---------- */
const LEFT = /(^|[^a-z])(l|left)([^a-z]|$)/i, RIGHT = /(^|[^a-z])(r|right)([^a-z]|$)/i;
const find = (headers, ok, prefer = []) => {
  const all = headers.filter(ok);
  for (const p of prefer) { const h = all.find(x => p.test(x)); if (h) return h; }
  return all[0] || null;
};
const isHeight = h => /jump\s*height/i.test(h);
const isMaxForce = h => /(max|peak)(\W+[a-z]+)?\W*force/i.test(h) && !/(\/\s*(bm|kg)|n\/kg|relative|rel\b|time|rfd|impulse)/i.test(h);
const sideOf = h => LEFT.test(h) && !RIGHT.test(h) ? 'L' : RIGHT.test(h) && !LEFT.test(h) ? 'R' : null;

/** The columns a kind needs in these headers: { value } or { L, R }, plus name / date / limb when present. */
export function findColumns(kindId, headers) {
  const H = headers || [];
  const name = find(H, h => /^((athlete|player)\s*)?(full\s*)?name$|^athlete$|^player$/i.test(h));
  const date = find(H, h => /date|recorded|test\s*time|^time$/i.test(h) && !/birth|dob/i.test(h));
  const limb = find(H, h => /^(limb|side|leg)$/i.test(h));
  const cols = { name, date, limb };
  if (kindId === 'cmj') cols.value = find(H, h => isHeight(h) && !sideOf(h), [/imp.?mom/i, /flight\s*time/i]);
  else if (kindId === 'hops') cols.value = find(H, h => /(^|[^a-z])rsi([^a-z]|$)/i.test(h) && !/mod/i.test(h));
  else if (kindId === 'imtp') cols.value = find(H, h => isMaxForce(h) && !sideOf(h), [/peak\s*(vertical\s*)?force/i]);
  else {
    const want = kindId === 'slj' ? isHeight : isMaxForce;
    const prefer = kindId === 'forceframe' ? [/inner|squeeze|add/i] : [];
    cols.L = find(H, h => want(h) && sideOf(h) === 'L', prefer);
    cols.R = find(H, h => want(h) && sideOf(h) === 'R', prefer);
    // One value column plus a limb column (one row per leg).
    if ((!cols.L || !cols.R) && limb) cols.value = find(H, h => want(h) && !sideOf(h), prefer);
  }
  return cols;
}

/* ---------- picking the athlete's result ---------- */
const dayKey = s => {
  if (!s) return '';
  const iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  const dmy = /(\d{1,2})[/.](\d{1,2})[/.](\d{4})/.exec(s); if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`; // day first, as in Pakistan and the UAE
  return '';
};
const toCm = (v, header) => v == null ? null : /inch|\(in\)|\[in\]/i.test(header) ? Math.round(v * 25.4) / 10 : (/\(m\)|\[m\]|\bm$/i.test(header) || v < 1.5 ? Math.round(v * 1000) / 10 : v);
const best = xs => { const v = xs.filter(x => x != null); return v.length ? Math.max(...v) : null; };

/** Athlete names in the file, for "which one is you?". */
export const namesIn = (rows, cols) => cols.name ? [...new Set(rows.map(r => r[cols.name]).filter(Boolean))].sort() : [];

/**
 * Read one athlete's result from an exported file.
 * @returns { ok, test, res, date, names?, issues: [] }   res is what the Combine stores: { value } or { L, R, value }
 */
export function importLab(kindId, text, { name = null, device = '' } = {}) {
  const k = kindById(kindId); if (!k) return { ok: false, issues: ['Pick what the file contains first.'] };
  const { headers, rows } = parseCsv(text);
  if (!rows.length) return { ok: false, issues: ['That file has no rows. Export it as CSV from the device software and try again.'] };
  const cols = findColumns(kindId, headers);
  const need = k.sides ? (cols.L && cols.R) || (cols.value && cols.limb) : cols.value;
  if (!need) return { ok: false, issues: [`Couldn't find the ${k.sides ? 'left and right ' : ''}result column for ${k.label.toLowerCase()}. Columns found: ${headers.slice(0, 12).join(', ')}. You can type the numbers in instead.`] };
  const names = namesIn(rows, cols);
  if (names.length > 1 && !name) return { ok: false, needName: true, names, issues: ['This file has more than one athlete. Pick which one is you.'] };
  let mine = name && cols.name ? rows.filter(r => r[cols.name] === name) : rows;
  if (!mine.length) return { ok: false, issues: [`No rows for ${name} in this file.`] };
  // The latest test day, then the best trial that day.
  const days = mine.map(r => dayKey(cols.date && r[cols.date])), last = days.filter(Boolean).sort().pop() || '';
  if (last) mine = mine.filter((r, i) => days[i] === last);
  let res;
  if (!k.sides) {
    let v = best(mine.map(r => num(r[cols.value])));
    if (kindId === 'cmj') v = toCm(v, cols.value);
    if (v == null) return { ok: false, issues: ['The result column is empty for this athlete.'] };
    res = { value: Math.round(v * 100) / 100 };
  } else {
    const side = s => cols.L && cols.R ? best(mine.map(r => num(r[s === 'L' ? cols.L : cols.R])))
      : best(mine.filter(r => (/^l/i.test(r[cols.limb]) ? 'L' : /^r/i.test(r[cols.limb]) ? 'R' : null) === s).map(r => num(r[cols.value])));
    let L = side('L'), R = side('R');
    if (kindId === 'slj') { L = toCm(L, cols.L || cols.value); R = toCm(R, cols.R || cols.value); }
    if (L == null || R == null) return { ok: false, issues: ['Need both a left and a right result.'] };
    res = { L: Math.round(L * 10) / 10, R: Math.round(R * 10) / 10 };
    if (k.test !== 'slHop') res.value = Math.min(res.L, res.R); // force tests score the weaker leg
  }
  return { ok: true, test: k.test, res: { ...res, source: 'lab', device: device || k.device, testDate: last || null }, date: last || null, issues: [] };
}

/** A typed-in result from a printout: { value } or { L, R }. */
export function manualLab(kindId, { value, L, R } = {}, device = '') {
  const k = kindById(kindId); if (!k) return { ok: false, issues: ['Pick what the result is first.'] };
  if (k.sides) {
    const l = num(L), r = num(R);
    if (!(l > 0) || !(r > 0)) return { ok: false, issues: ['Enter both the left and the right result.'] };
    const res = { L: l, R: r }; if (k.test !== 'slHop') res.value = Math.min(l, r);
    return { ok: true, test: k.test, res: { ...res, source: 'lab', device: device || k.device } };
  }
  const v = num(value); if (!(v > 0)) return { ok: false, issues: ['Enter the result first.'] };
  return { ok: true, test: k.test, res: { value: v, source: 'lab', device: device || k.device } };
}

/** The unit a kind is entered in, for labels. */
export const unitFor = kindId => ({ cmj: 'cm', hops: 'RSI', slj: 'cm', nordbord: 'N', forceframe: 'N', imtp: 'N' })[kindId] || '';
