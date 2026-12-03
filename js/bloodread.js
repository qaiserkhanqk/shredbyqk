// Read a lab report (QK, 2026-12-02: "people can just upload their reports"): the phone's text reader turns a photo or
// PDF of the report into lines of text (native/ios/TextScanPlugin.swift); this finds each known test on those lines, with
// its value, unit and the lab's own range, and checks it with bloods.readResult. Nothing is saved until the person
// confirms. Pure; tests/bloodread.test.mjs.
import { MARKERS, readResult } from './bloods.js';

// How each test is written on Pakistani, Gulf and UK/US reports.
const NAMES = {
  hba1c: /\b(hb\s*a1c|hba1c|a1c|glycated\s+ha?emoglobin|glycosylated\s+ha?emoglobin)\b/i,
  glucose: /\b(fasting\s+(blood\s+|plasma\s+)?(glucose|sugar)|glucose[,\s]+fasting|f\.?b\.?s\.?|fbg)\b/i,
  chol: /\b(total\s+cholesterol|cholesterol[,\s]+total|s\.?\s*cholesterol|serum\s+cholesterol)\b|^\s*cholesterol\b/i,
  ldl: /\b(ldl|low\s+density\s+lipoprotein)\b/i,
  hdl: /\b(hdl|high\s+density\s+lipoprotein)\b/i,
  tg: /\b(triglycerides?|tg)\b/i,
  apob: /\b(apo\s*-?\s*b|apolipoprotein\s+b)\b/i,
  vitd: /\b(vitamin\s*d|vit\.?\s*d|25\s*-?\s*(oh|hydroxy)\s*(vitamin\s*)?d?)\b/i,
  b12: /\b(vitamin\s*b\s*-?\s*12|vit\.?\s*b\s*-?\s*12|b12|cobalamin)\b/i,
  ferritin: /\bferritin\b/i,
  hb: /\b(ha?emoglobin|hgb)\b(?!\s*a1c)|^\s*hb\b(?!\s*a1c)/i,
  tsh: /\b(tsh|thyroid\s+stimulating\s+hormone)\b/i,
  crp: /\b(hs-?crp|crp|c\s*-?\s*reactive\s+protein)\b/i,
  alt: /\b(alt|sgpt|alanine\s+(amino)?transferase)\b/i,
  creat: /\b(creatinine)\b(?!\s*(clearance|kinase))/i,
  egfr: /\b(e\s*-?\s*gfr|estimated\s+gfr|glomerular\s+filtration)\b/i,
  testo: /\b(testosterone)\b/i,
};
// Unit spellings on reports → the app's unit names.
const UNITS = [
  [/mmol\s*\/\s*mol/i, 'mmol/mol'], [/mmol\s*\/\s*l/i, 'mmol/L'], [/mg\s*\/\s*dl/i, 'mg/dL'], [/g\s*\/\s*dl/i, 'g/dL'],
  [/g\s*\/\s*l\b/i, 'g/L'], [/nmol\s*\/\s*l/i, 'nmol/L'], [/ng\s*\/\s*ml/i, 'ng/mL'], [/pmol\s*\/\s*l/i, 'pmol/L'],
  [/pg\s*\/\s*ml/i, 'pg/mL'], [/(µ|u|mc)g\s*\/\s*l|ng\s*\/\s*ml/i, 'µg/L'], [/(µ|u)mol\s*\/\s*l/i, 'µmol/L'],
  [/m?iu\s*\/\s*l|µ?iu\s*\/\s*ml|uiu\s*\/\s*ml/i, 'mIU/L'], [/mg\s*\/\s*l\b/i, 'mg/L'], [/u\s*\/\s*l\b|iu\s*\/\s*l\b/i, 'U/L'],
  [/ml\s*\/\s*min/i, 'mL/min/1.73m²'], [/ng\s*\/\s*dl/i, 'ng/dL'], [/%/, '%'],
];
const num = s => parseFloat(String(s).replace(/,/g, ''));
const NUMBER = /(\d{1,5}(?:[.,]\d+)?)/g;

/** The unit printed right after the result (up to the next number), so "18 ng/mL (45 nmol/L)" reads as ng/mL. */
function unitAfter(text, at, m) {
  const seg = text.slice(at).replace(/^\d{1,5}(?:[.,]\d+)?/, '').split(/\d/)[0];
  return unitIn(seg, m);
}
function unitIn(text, m) {
  for (const [re, u] of UNITS) if (re.test(text) && m.units.includes(u)) return u;
  // Ferritin's ng/mL is the same number as µg/L.
  if (m.id === 'ferritin' && /ng\s*\/\s*ml/i.test(text)) return 'µg/L';
  if (m.id === 'tsh' && /(µ|u)iu\s*\/\s*ml/i.test(text)) return 'mIU/L';
  return null;
}
/** "70 - 110", "70–110", "(3.5-5.0)": the lab's range. "< 200" or "Up to 200": high only. "> 40": low only. */
function rangeIn(text) {
  const t = text.replace(/,/g, '.');
  let r = t.match(/(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?)/);
  if (r) return { lo: +r[1], hi: +r[2], at: r.index };
  r = t.match(/(?:<|less than|up to|upto|below)\s*=?\s*(\d+(?:\.\d+)?)/i); if (r) return { hi: +r[1], at: r.index };
  r = t.match(/(?:>|more than|above|greater than)\s*=?\s*(\d+(?:\.\d+)?)/i); if (r) return { lo: +r[1], at: r.index };
  return null;
}

/**
 * Find known tests in the report's text lines.
 * @param lines string[] in reading order
 * @returns {{ found: {id, name, value, unit, labLow?, labHigh?, entry}[], unreadable: string[] }}
 */
export function readReport(lines = []) {
  const L = lines.map(x => String(x || '').trim()).filter(Boolean), found = [], seen = new Set(), unreadable = [];
  for (let i = 0; i < L.length; i++) {
    for (const m of MARKERS) {
      if (seen.has(m.id) || !NAMES[m.id]?.test(L[i])) continue;
      // HDL/LDL lines also say "cholesterol": total cholesterol is only the line without them.
      if (m.id === 'chol' && /\b(hdl|ldl|vldl|non-?hdl|ratio)\b/i.test(L[i])) continue;
      if (m.id === 'hb' && /a1c|glycated|glycosylated/i.test(L[i])) continue;
      if (m.id === 'ldl' && /\b(vldl|non-?hdl)\b/i.test(L[i]) && !/\bldl\b.*\d/i.test(L[i].replace(/vldl/ig, ''))) continue;
      // Value: the first number after the name on the line, else on the next line or two (tables often wrap).
      const after = L[i].slice(L[i].search(NAMES[m.id]) + (L[i].match(NAMES[m.id])?.[0].length || 0));
      // The rest of this line if it has the number; otherwise the wrapped line(s) below (and never the next test's range).
      const ctx = /\d/.test(after.replace(/\b(b\s*-?\s*12|a1c|25\s*-?\s*oh|1\.73)\b/ig, '')) ? after : [after, L[i + 1] || ''].join('  ');
      const range = rangeIn(ctx);
      const nums = [...ctx.matchAll(NUMBER)].map(x => ({ v: num(x[1]), at: x.index }))
        .filter(n => !(range && n.at >= range.at)) // numbers inside the range aren't the result
        .filter(n => !(m.id === 'b12' && n.v === 12) && !(m.id === 'hba1c' && n.v === 1) && !(m.id === 'vitd' && n.v === 25) && !(m.id === 'egfr' && n.v === 1.73));
      if (!nums.length) { unreadable.push(m.name); continue; }
      // Reports often print both units ("18 ng/mL (45 nmol/L)"): take the unit next to the number first.
      const unit = unitAfter(ctx, nums[0].at, m) || unitIn(ctx, m) || m.units[0];
      const value = nums[0].v;
      const r = readResult({ id: m.id, value, unit, labLow: range?.lo ?? '', labHigh: range?.hi ?? '' });
      if (!r.ok) { unreadable.push(m.name); continue; }
      seen.add(m.id);
      found.push({ id: m.id, name: m.name, value, unit, ...(range?.lo != null ? { labLow: range.lo } : {}), ...(range?.hi != null ? { labHigh: range.hi } : {}), entry: r.entry });
    }
  }
  return { found, unreadable: [...new Set(unreadable)].filter(n => !found.some(f => f.name === n)) };
}

/** When to ask again: a month after the report (QK: "follow up after one month, ask if they've done their blood work"). */
export const FOLLOW_UP_DAYS = 30;
export const followUpDue = (lastAt, now = Date.now()) => !!lastAt && now - lastAt >= FOLLOW_UP_DAYS * 864e5;
