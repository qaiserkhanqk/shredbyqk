// Read a lab report (QK, 2026-12-02: "people can just upload their reports"): the phone reads the text of a photo or a
// PDF of the report (native/ios/TextScanPlugin.swift: every page, the PDF's own text first, the text reader only for
// scanned pages). This finds each known test on those lines, with its value, unit and the lab's own printed range, and
// checks it with bloods.readResult; it also finds the date the sample was taken (findReportDate) so results are saved
// under that date, not the upload day. Nothing is saved until the person confirms. Pure; tests/bloodread.test.mjs and
// tests/labs.test.mjs.
import { MARKERS, readResult, unitFor } from './bloods.js';

// How each test is written on Pakistani, Gulf and UK/US reports. x: lines with these words are a different test.
const NAMES = {
  hba1c: [/\b(hb\s*a1c|hba1c|a1c|glycated\s+ha?emoglobin|glycosylated\s+ha?emoglobin)\b/i],
  glucose: [/\b(fasting\s+(blood\s+|plasma\s+|serum\s+)?(glucose|sugar)|glucose[,\s(-]+fasting|f\.?b\.?s\.?|fbg|fpg)\b/i],
  rglucose: [/\b(glucose|blood\s+sugar|rbs|r\.b\.s)\b/i, /fasting|\bfbs\b|\bfbg\b|\bfpg\b|tolerance|post\s*-?\s*prandial|\bpp\b|\d\s*h(ou)?r|average|\beag\b|a1c|load|challenge/i],
  insulin: [/\binsulin\b/i, /antibod|resistance|homa|peptide|igf|like/i],
  chol: [/\b(total\s+cholesterol|cholesterol[,\s(-]+total|s\.?\s*cholesterol|serum\s+cholesterol)\b|^[\s\d.)*-]*cholesterol\b/i, /\b(hdl|ldl|vldl|non[\s-]*hdl)\b/i],
  ldl: [/\b(ldl|low\s+density\s+lipoprotein)\b/i, /\bvldl\b(?!.*\bldl\b)|non[\s-]*hdl|particle|small\s+dense/i],
  hdl: [/\b(hdl|high\s+density\s+lipoprotein)\b/i, /non[\s-]*hdl/i],
  nonhdl: [/\bnon[\s-]*hdl\b/i],
  tg: [/\b(triglycerides?|tg|trigs?)\b/i],
  apob: [/\b(apo\s*-?\s*b|apolipoprotein\s+b)\b/i, /a\s*-?\s*1\b|a-?i\b/i],
  vitd: [/\b(vitamin\s*d\d?|vit\.?\s*d\d?|25\s*-?\s*(oh|hydroxy)\s*(vitamin\s*)?d?\d?)\b/i, /1\s*,\s*25|di-?hydroxy/i],
  b12: [/\b(vitamin\s*b\s*-?\s*12|vit\.?\s*b\s*-?\s*12|b12|cobalamin)\b/i, /\bactive\b|holo/i],
  folate: [/\b(folate|folic\s+acid)\b/i],
  mg: [/\bmagnesium\b|^[\s\d.)*-]*mg\+*(?=\s*:?\s*\d)/i, /\brbc\b|red\s+cell/i],
  zinc: [/\b(zinc|zn)\b/i],
  ferritin: [/\bferritin\b/i],
  iron: [/\b(serum\s+iron|iron)\b/i, /binding|tibc|uibc|satur|ferritin|studies|profile|panel/i],
  tibc: [/\b(tibc|total\s+iron\s+binding\s+capacity|iron\s+binding\s+capacity)\b/i, /unsaturated|uibc/i],
  tsat: [/\b(transferrin\s+sat\w*|iron\s+sat\w*|tsat|t\.\s*sat)\b|^[\s\d.)*-]*%?\s*saturation\b/i, /oxygen|o2/i],
  transferrin: [/\btransferrin\b/i, /satur|receptor/i],
  hb: [/\b(ha?emoglobin|hgb)\b|^[\s\d.)*-]*hb\b(?!\s*a1c)/i, /a1c|glycated|glycosylated|corpuscular|mean\s+cell|\bmchc?\b|concentration|distribution|electrophoresis|variant/i],
  wbc: [/\b(wbc|w\.b\.c|white\s+(blood\s+)?cells?(\s+count)?|total\s+leu[ck]ocyte(\s+count)?|tlc|leu[ck]ocytes?(\s+count)?)\b/i, /differential|esterase/i],
  rbc: [/\b(rbc|r\.b\.c|red\s+(blood\s+)?cells?(\s+count)?|erythrocytes?(\s+count)?)\b/i, /distribution|\brdw\b|folate|morphology|sedimentation|\besr\b|indices|magnesium|zinc/i],
  hct: [/\b(hct|ha?ematocrit|pcv|packed\s+cell\s+volume)\b/i],
  mcv: [/\b(mcv|mean\s+(corpuscular|cell)\s+volume)\b/i],
  mch: [/\b(mch|mean\s+(corpuscular|cell)\s+ha?emoglobin)\b/i, /concentration|\bmchc\b/i],
  mchc: [/\b(mchc|mean\s+(corpuscular|cell)\s+ha?emoglobin\s+conc\w*)\b/i],
  rdw: [/\b(rdw(\s*-?\s*cv)?|red\s+(cell\s+)?distribution\s+width)\b/i, /\bsd\b/i],
  plt: [/\b(platelets?(\s+count)?|plt|thrombocytes?)\b/i, /mean\s+platelet|\bmpv\b|\bpdw\b|plateletcrit|\bpct\b|large|distribution|volume/i],
  neut: [/\b(neutrophils?|neut|anc)\b/i, /lymph/i],
  lymph: [/\b(lymphocytes?|lymph)\b/i, /atypical|reactive|neutro/i],
  // 21 Dec 2026: the same name with a % unit is the percentage (Biological Age input); the count keeps its own id.
  lymphpct: [/\b(lymphocytes?|lymph)\b/i, /atypical|reactive|neutro/i],
  tsh: [/\b(tsh|thyroid\s+stimulating\s+hormone)\b/i, /receptor|antibod|\btrab\b/i],
  ft4: [/\b(free\s+t4|ft4|f\.\s*t4|free\s+thyroxine)\b/i],
  ft3: [/\b(free\s+t3|ft3|f\.\s*t3|free\s+tri-?iodothyronine)\b/i, /reverse/i],
  alt: [/\b(alt|sgpt|s\.g\.p\.t|alanine\s+(amino)?transferase)\b/i],
  ast: [/\b(ast|sgot|s\.g\.o\.t|aspartate\s+(amino)?transferase)\b/i],
  alp: [/\b(alp|alk\.?\s*phos\w*|alkaline\s+phosphatase)\b/i, /bone|isoenzyme/i],
  ggt: [/\b(ggt|g\.g\.t|gamma[\s-]*(glutamyl[\s-]*(transferase|transpeptidase)|gt))\b/i],
  bili: [/\bbilirubin\b/i, l => /\b(direct|indirect|conjugated|unconjugated|neonatal)\b/i.test(l) && !/total/i.test(l)],
  albumin: [/\balbumin\b/i, /globulin|micro|creatinine|a\s*\/\s*g|pre-?albumin/i],
  tprot: [/\b(total\s+proteins?|proteins?[,\s(-]+total|serum\s+proteins?)\b/i, /c[\s-]*reactive|electrophoresis/i],
  creat: [/\bcreatinine\b/i, /clearance|kinase|albumin/i],
  egfr: [/\b(e\s*-?\s*gfr|estimated\s+gfr|glomerular\s+filtration)\b/i],
  urea: [/\b(blood\s+urea|s\.?\s*urea|urea)\b/i, /nitrogen|\bbun\b|breath/i],
  bun: [/\b(bun|b\.u\.n|blood\s+urea\s+nitrogen|urea\s+nitrogen)\b/i],
  urate: [/\b(uric\s+acid|urate)\b/i],
  na: [/\bsodium\b|^[\s\d.)*-]*na\+?(?=\s*:?\s*\d)/i],
  k: [/\bpotassium\b|^[\s\d.)*-]*k\+?(?=\s*:?\s*\d)/i],
  cl: [/\bchloride\b|^[\s\d.)*-]*cl-?(?=\s*:?\s*\d)/i],
  bicarb: [/\b(bicarbonate|hco3|total\s+co2|co2[,\s]+total|tco2)\b/i],
  ca: [/\bcalcium\b/i, /ioni[sz]ed|corrected|score|channel|\bmagnesium\b/i],
  phos: [/\b(phosphorus|phosphate|inorganic\s+phosph\w*)\b/i, /alkaline/i],
  crp: [/\b(crp|c[\s-]*reactive\s+protein)\b/i, /\bhs[\s-]*c[\s-]*r[\s-]*p\b|sensitiv/i],
  hscrp: [/\bhs[\s-]*c[\s-]*r[\s-]*p\b|(high|ultra)[\s-]*sensitiv\w*\s+(crp|c[\s-]*reactive)|(crp|c[\s-]*reactive\s+protein)[\s,(-]*(high|ultra)[\s-]*sensitiv/i],
  ck: [/\b(ck|cpk|c\.p\.k|creatine\s+(phospho)?kinase)\b/i, /\bmb\b|ck[\s-]*mb|isoenzyme/i],
  testo: [/\btestosterone\b/i, /free|bio-?available|index/i],
  ftesto: [/\bfree\s+testosterone\b/i, /index|calculated\s+bio/i],
  progesterone: [/\bprogesterone\b/i, /17|hydroxy/i],
  amh: [/\b(amh|anti[\s-]*m[uü]llerian\s+hormone)\b/i],
  dheas: [/\b(dhea[\s-]*s(o4)?|dhea\s+sulph?ate|dehydroepiandrosterone\s+sulph?ate)\b/i],
  omega3: [/\bomega[\s-]*3\s+index\b/i],
  shbg: [/\b(shbg|sex\s+hormone[\s-]+binding\s+globulin)\b/i],
  e2: [/\b(o?estradiol|e2)\b/i],
  lh: [/\b(lh|luteini[sz]ing\s+hormone)\b/i],
  fsh: [/\b(fsh|follicle[\s-]+stimulating\s+hormone)\b/i],
  prolactin: [/\b(prolactin|prl)\b/i, /macro/i],
  cortisol: [/\bcortisol\b/i, /saliva|free/i],
};
// Lines that are never a blood result Shred tracks: ratios (LDL/HDL ratio, BUN/creatinine ratio) and urine tests.
const SKIP_LINE = /\bratio\b|\burine\b|\burinary\b|\b24\s*-?\s*h(ou)?r?\b/i;

// Unit spellings on reports → canonical names. Powers of ten are rewritten first (norm) so their digits aren't read as results.
const UNITS = [
  [/\bX12L\b/, '×10¹²/L'], [/\bX9L\b/, '×10⁹/L'], [/\bX6UL\b/, '×10⁶/µL'], [/\bX3UL\b/, '×10³/µL'], [/\bMLMIN\b/, 'mL/min/1.73m²'],
  [/mmol\s*\/\s*mol/i, 'mmol/mol'], [/mmol\s*\/\s*l\b/i, 'mmol/L'], [/meq\s*\/\s*l\b/i, 'mEq/L'], [/(µ|u|mc|micro)mol\s*\/\s*l\b/i, 'µmol/L'],
  [/nmol\s*\/\s*l\b/i, 'nmol/L'], [/pmol\s*\/\s*l\b/i, 'pmol/L'],
  [/\bmg\s*\/\s*dl\b/i, 'mg/dL'], [/(µ|\bu|\bmc)g\s*\/\s*dl\b/i, 'µg/dL'], [/\bng\s*\/\s*dl\b/i, 'ng/dL'], [/\bg\s*\/\s*dl\b/i, 'g/dL'],
  [/\bmg\s*\/\s*l\b/i, 'mg/L'], [/(µ|\bu|\bmc)g\s*\/\s*l\b/i, 'µg/L'], [/\bng\s*\/\s*l\b/i, 'ng/L'], [/\bg\s*\/\s*l\b/i, 'g/L'], [/\bl\s*\/\s*l\b/i, 'L/L'],
  [/\bng\s*\/\s*ml\b/i, 'ng/mL'], [/\bpg\s*\/\s*ml\b/i, 'pg/mL'],
  [/(µ|\bu|\bmicro)\s*iu\s*\/\s*ml\b/i, 'µIU/mL'], [/\bmiu\s*\/\s*ml\b/i, 'mIU/mL'], [/\bmiu\s*\/\s*l\b/i, 'mIU/L'], [/\biu\s*\/\s*l\b/i, 'IU/L'], [/\bu\s*\/\s*l\b/i, 'U/L'],
  [/\bfl\b/i, 'fL'], [/\bpg\b(?!\s*\/)/i, 'pg'], [/(cells\s*)?\/\s*(µl|ul|cmm|cumm|mm3|mm³)/i, '/µL'], [/%/, '%'],
];
const P10 = '(?:x|×|\\*)?\\s*10\\s*(?:\\^|\\*|e|x)?\\s*';
/** Same text, with units that contain digits rewritten so those digits are never read as a result. */
export function norm(line) {
  return String(line || '').replace(/μ/g, 'µ')
    .replace(new RegExp(P10 + '(?:12|¹²)\\s*\\/\\s*l\\b', 'gi'), ' X12L ')
    .replace(new RegExp(P10 + '(?:9|⁹)\\s*\\/\\s*l\\b', 'gi'), ' X9L ')
    .replace(new RegExp(P10 + '(?:6|⁶)\\s*\\/\\s*(?:µl|ul|mm3|mm³|cmm|cumm)', 'gi'), ' X6UL ')
    .replace(new RegExp(P10 + '(?:3|³)\\s*\\/\\s*(?:µl|ul|mm3|mm³|cmm|cumm)', 'gi'), ' X3UL ')
    .replace(/\b(?:k|thou)\s*\/\s*(?:µl|ul|cmm|cumm|mm3)/gi, ' X3UL ')
    .replace(/\b(?:mill(?:ion)?s?|m)\s*\/\s*(?:µl|ul|cmm|cumm|mm3)/gi, ' X6UL ')
    .replace(/ml\s*\/\s*min(?:\s*\/\s*1[.,]73\s*(?:m2|m²|m\^2|sq\.?\s*m|m))?/gi, ' MLMIN ');
}
/** Every unit in the text, in order of where it is printed. */
export function unitsIn(text) {
  const out = [];
  for (const [re, u] of UNITS) { const m = re.exec(text); if (m) out.push({ u, at: m.index, len: m[0].length }); }
  return out.sort((a, b) => a.at - b.at || b.len - a.len);
}
const num = s => parseFloat(String(s).replace(/,/g, ''));
/** Numbers that stand alone (not the 12 in "B12", the 2 in "CO2" or the 100 in "B-100"). */
function numbersIn(text) {
  // "7,500" and "2,10,000" (Pakistani grouping) are whole numbers; a lone "4,5" is read as 4.
  const out = [], re = /\d{1,3}(?:,\d{2,3})+(?![\d,])(?:\.\d+)?|\d{1,6}(?:\.\d+)?/g; let m;
  while ((m = re.exec(text))) {
    const b1 = text[m.index - 1] || ' ', b2 = text[m.index - 2] || ' ';
    if (/[A-Za-z.\d]/.test(b1) || (b1 === '-' && /[A-Za-z]/.test(b2))) continue;
    out.push({ v: num(m[0]), at: m.index });
  }
  return out;
}
/** "70 - 110", "70–110", "(3.5-5.0)": the lab's range. "< 200" or "Up to 200": high only. "> 40": low only. */
function rangeIn(text) {
  const t = text.replace(/(\d),(\d)/g, '$1.$2');
  let r = t.match(/(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?)/);
  if (r) return { lo: +r[1], hi: +r[2], at: r.index };
  r = t.match(/(?:<|≤|less than|up to|upto|below)\s*=?\s*(\d+(?:\.\d+)?)/i); if (r) return { hi: +r[1], at: r.index };
  r = t.match(/(?:>|≥|more than|above|greater than)\s*=?\s*(\d+(?:\.\d+)?)/i); if (r) return { lo: +r[1], at: r.index };
  return null;
}
const matchName = (id, line) => {
  const [re, x] = NAMES[id] || []; if (!re) return null;
  const m = line.match(re); if (!m) return null;
  if (x && (typeof x === 'function' ? x(line) : x.test(line))) return null;
  return m;
};
// A few digits in test names that are never the result.
const NAME_DIGITS = { b12: [12], hba1c: [1], vitd: [25], egfr: [1.73], apob: [100] };

/**
 * Find known tests in the report's text lines.
 * @param lines string[] in reading order (all pages)
 * @returns {{ found: {id, name, group, value, unit, q?, labLow?, labHigh?, entry}[], needUnit: {id, name, group, value, unit: '', units, labLow?, labHigh?}[], unreadable: string[], date: object|null }}
 *   needUnit: results printed without a unit; nothing is assumed, the person picks one (B.readResult refuses a missing unit).
 */
export function readReport(lines = [], now = Date.now()) {
  const raw = lines.map(x => String(x || '').trim()).filter(Boolean), L = raw.map(norm), found = [], seen = new Set(), unreadable = [], needUnit = [];
  for (let i = 0; i < L.length; i++) {
    if (SKIP_LINE.test(L[i])) continue;
    for (const m of MARKERS) {
      if (seen.has(m.id)) continue;
      const nm = matchName(m.id, L[i]); if (!nm) continue;
      if (m.id === 'crp' && matchName('hscrp', L[i])) continue;
      if (m.id === 'rglucose' && matchName('glucose', L[i])) continue;
      const after = L[i].slice(nm.index + nm[0].length);
      // The rest of this line if it has a number; otherwise the wrapped line below (tables often wrap).
      const ctx = numbersIn(after).length ? after : [after, L[i + 1] || ''].join('  ');
      const units = unitsIn(ctx);
      // A test name far along a line with no unit is prose ("... seen in patients with low iron"), not a result.
      if (nm.index > 15 && !units.length) continue;
      // "> 90" or "< 0.5" right where the result goes is the result, not a range.
      const qm = ctx.match(/^\s*(?:\([^)]*\))?[\s:=*-]*(<=?|>=?|≤|≥)\s*(\d+(?:\.\d+)?)/);
      const rest = qm ? ctx.slice(qm[0].length) : ctx, range = rangeIn(rest);
      const skip = NAME_DIGITS[m.id] || [];
      const nums = qm ? [{ v: num(qm[2]), at: 0 }] : numbersIn(ctx).filter(n => !(range && n.at >= range.at) && !skip.includes(n.v));
      if (!nums.length) { if (nm.index <= 15) unreadable.push(m.name); continue; }
      const value = nums[0].v, valAt = qm ? qm[0].length - qm[2].length : nums[0].at;
      // Unit: the one printed right after the number (reports often print both: "18 ng/mL (45 nmol/L)"), else any on the line.
      const near = unitsIn(ctx.slice(valAt).replace(/^[\d,]+(?:\.\d+)?/, '').split(/\d/)[0])[0];
      let unit = near ? unitFor(m, near.u) : null;
      if (near && !unit) continue; // a different measure (a percentage where the count was wanted)
      if (!unit) unit = units.map(x => unitFor(m, x.u)).find(Boolean) || null;
      // No unit printed for this test: the app no longer assumes the stored one (13 Dec 2026 review, clinical.md). The
      // number goes to needUnit, so the person picks the unit from their report before it can be saved.
      if (!unit) {
        if (!units.length && !m.strict && !qm && !needUnit.some(x => x.id === m.id)) needUnit.push({ id: m.id, name: m.name, group: m.group, value, unit: '', units: [...m.units], ...(range?.lo != null ? { labLow: range.lo } : {}), ...(range?.hi != null ? { labHigh: range.hi } : {}) });
        continue;
      }
      const r = readResult({ id: m.id, value, unit, labLow: range?.lo ?? '', labHigh: range?.hi ?? '' });
      if (!r.ok) { unreadable.push(m.name); continue; }
      seen.add(m.id);
      const q = qm ? qm[1].replace('≤', '<=').replace('≥', '>=') : null;
      if (q) r.entry.q = q;
      found.push({ id: m.id, name: m.name, group: m.group, value, unit, ...(q ? { q } : {}), ...(range?.lo != null ? { labLow: range.lo } : {}), ...(range?.hi != null ? { labHigh: range.hi } : {}), entry: r.entry });
    }
  }
  // A test read without a unit (needUnit) is also named in `unreadable`, so a screen that has no unit picker yet still
  // tells the person to type that one in with its unit, rather than dropping it silently.
  const pickUnit = needUnit.filter(x => !found.some(f => f.id === x.id));
  return { found, needUnit: pickUnit, unreadable: [...new Set([...unreadable, ...pickUnit.map(x => x.name)])].filter(n => !found.some(f => f.name === n)), date: findReportDate(raw, now) };
}

// ---------- The date the sample was taken ----------
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const MONRE = 'jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec';
const DATE_RES = [
  [new RegExp(`\\b(\\d{4})[\\/.-](\\d{1,2})[\\/.-](\\d{1,2})\\b`, 'g'), m => ({ y: +m[1], mo: +m[2], d: +m[3] })],
  [new RegExp(`\\b(\\d{1,2})([\\/.-])(\\d{1,2})\\2(\\d{4}|\\d{2})\\b`, 'g'), m => {
    if (m[2] === '.' && m[4].length === 2) return { y: 0, mo: 0, d: 0 }; // "1.2.26" is more likely a version than a date
    const a = +m[1], b = +m[3]; // UAE and Pakistani reports are day/month; month/day only when the day can't be a month
    return a > 12 || b <= 12 ? { y: +m[4], mo: b, d: a } : { y: +m[4], mo: a, d: b };
  }],
  [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s/.-]*(${MONRE})[a-z]*\\.?[\\s/.,-]*(\\d{4}|\\d{2})\\b`, 'gi'), m => ({ y: +m[3], mo: MON[m[2].toLowerCase()], d: +m[1] })],
  [new RegExp(`\\b(${MONRE})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'gi'), m => ({ y: +m[3], mo: MON[m[1].toLowerCase()], d: +m[2] })],
];
const KIND = [
  ['birth', /\b(d\.?\s*o\.?\s*b|date\s+of\s+birth|birth|born)\b/i],
  ['received', /\b(receiv\w*|registered|registration|reg\.?\s*(date|on)|booked|booking|accession\w*)\b/i],
  ['reported', /\b(report(ed)?|authori[sz]\w*|validated|verified|approved|released|result\s+date|printed|print\s+date|issued)\b/i],
  ['collected', /\b(collect\w*|sample|specimen|drawn|draw\s+date|taken|sampling|visit\s+date|test\s+date)\b/i],
];
const RANK = { collected: 0, received: 1, reported: 2, other: 3 };
const pad = n => String(n).padStart(2, '0');

/** Every date on the lines, with what it is (collected / received / reported / birth / other). */
export function datesIn(lines = [], now = Date.now()) {
  const out = [];
  lines.forEach((line, li) => {
    const s = String(line || ''), hits = [];
    for (const [re, f] of DATE_RES) { re.lastIndex = 0; let m; while ((m = re.exec(s))) if (!hits.some(h => m.index < h.end && h.at < m.index + m[0].length)) hits.push({ at: m.index, end: m.index + m[0].length, ...f(m) }); }
    hits.sort((a, b) => a.at - b.at);
    hits.forEach((h, k) => {
      let y = h.y; if (y < 100) y += y > (new Date(now).getFullYear() % 100) + 1 ? 1900 : 2000;
      const d = new Date(y, h.mo - 1, h.d, 12);
      if (!(h.mo >= 1 && h.mo <= 12) || d.getDate() !== h.d || y < 1990 || d.getTime() > now + 864e5) return;
      // What the date is: the label just before it on the line, else a label alone on the line above ("Collected on" / date).
      let label = s.slice(k ? hits[k - 1].end : 0, h.at).slice(-40);
      if (!KIND.some(([, re]) => re.test(label)) && !k && li && !/\d/.test(lines[li - 1] || '')) label = String(lines[li - 1]).slice(-40);
      const kind = (KIND.find(([, re]) => re.test(label)) || ['other'])[0];
      out.push({ kind, at: d.getTime(), date: `${y}-${pad(h.mo)}-${pad(h.d)}`, line: s.trim().slice(0, 90) });
    });
  });
  return out;
}
/**
 * The day the blood was taken: the collection / sample date if printed, else the received date, else the report date,
 * else the date printed most often (never a date of birth or a future date).
 * @returns {{ at, date: 'YYYY-MM-DD', kind: 'collected'|'received'|'reported'|'other', line } | null}
 */
export function findReportDate(lines = [], now = Date.now()) {
  const ds = datesIn(lines, now).filter(d => d.kind !== 'birth'); if (!ds.length) return null;
  const count = d => ds.filter(x => x.date === d.date).length;
  return ds.slice().sort((a, b) => RANK[a.kind] - RANK[b.kind] || count(b) - count(a) || a.at - b.at)[0];
}

/** When to ask again: a month after the report (QK: "follow up after one month, ask if they've done their blood work"). */
export const FOLLOW_UP_DAYS = 30;
export const followUpDue = (lastAt, now = Date.now()) => !!lastAt && now - lastAt >= FOLLOW_UP_DAYS * 864e5;
