// Read a lab report (QK, 2026-12-02: "people can just upload their reports"): the phone reads the text of a photo or a
// PDF of the report (native/ios/TextScanPlugin.swift: every page, the PDF's own text first, the text reader only for
// scanned pages). This finds each known test on those lines, with its value, unit and the lab's own printed range, and
// checks it with bloods.readResult; it also finds the date the sample was taken (findReportDate) so results are saved
// under that date, not the upload day. Nothing is saved until the person confirms. Pure; tests/bloodread.test.mjs and
// tests/labs.test.mjs.
import { MARKERS, readResult, unitFor } from './bloods.js';
import { looksGenetic, geneticLine } from './blood-upload-guard.js'; // 23 Dec 2026: a DNA file is refused before anything is read

const INSULIN_NOT = /antibod|resistance|homa|peptide|igf|like|tolerance|ratio/i;
const INSULIN_FED = /\b(random|non\s*-?\s*fasting|not\s+fasting|post\s*-?\s*prandial|post\s*-?\s*meal|after\s+(food|meal|glucose)|pp|\d\s*-?\s*h(ou)?rs?)\b/i;
// How each test is written on Pakistani, Gulf and UK/US reports. x: lines with these words are a different test.
const NAMES = {
  hba1c: [/\b(hb\s*a1c|hba1c|a1c|glycated\s+ha?emoglobin|glycosylated\s+ha?emoglobin)\b/i],
  glucose: [/\b(fasting\s+(blood\s+|plasma\s+|serum\s+)?(glucose|sugar)|glucose[,\s(-]+fasting|f\.?b\.?s\.?|fbg|fpg)\b/i],
  rglucose: [/\b(glucose|blood\s+sugar|rbs|r\.b\.s)\b/i, /fasting|\bfbs\b|\bfbg\b|\bfpg\b|tolerance|post\s*-?\s*prandial|\bpp\b|\d\s*h(ou)?r|average|\bmean\b|estimated|\beag\b|\bmbg\b|a1c|load|challenge/i],
  // 23 Dec 2026 (female brief, Layer 2): "Insulin" alone is NOT a fasting insulin. Three ids, by what the row itself
  // prints: finsulin (the row says fasting), rinsulin (the row says random, non-fasting, post-prandial or timed after
  // food), insulin (the row says neither: "fasting not stated"). A page heading or the time of day never decides it.
  insulin: [/\binsulin\b/i, INSULIN_NOT],
  finsulin: [/\bfasting\b[^\d]{0,24}\binsulin\b|\binsulin\b[^\d]{0,24}\bfasting\b/i, l => INSULIN_NOT.test(l) || INSULIN_FED.test(l)],
  rinsulin: [/\binsulin\b/i, l => INSULIN_NOT.test(l) || !INSULIN_FED.test(l)],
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
  [/\bmg\s*\/\s*dl\b/i, 'mg/dL'], [/\bmg\s*%/i, 'mg/dL'], [/\bgm?s?\s*%/i, 'g/dL'], [/(µ|\bu|\bmc)g\s*\/\s*dl\b/i, 'µg/dL'], [/\bng\s*\/\s*dl\b/i, 'ng/dL'], [/\bgm?s?\s*\/\s*dl\b/i, 'g/dL'],
  [/\bmg\s*\/\s*l\b/i, 'mg/L'], [/(µ|\bu|\bmc)g\s*\/\s*l\b/i, 'µg/L'], [/\bng\s*\/\s*l\b/i, 'ng/L'], [/\bg\s*\/\s*l\b/i, 'g/L'], [/\bl\s*\/\s*l\b/i, 'L/L'],
  [/\bng\s*\/\s*ml\b/i, 'ng/mL'], [/\bpg\s*\/\s*ml\b/i, 'pg/mL'],
  [/(µ|\bu|\bmicro)\s*iu\s*\/\s*ml\b/i, 'µIU/mL'], [/\bmiu\s*\/\s*ml\b/i, 'mIU/mL'], [/\bmiu\s*\/\s*l\b/i, 'mIU/L'], [/\biu\s*\/\s*l\b/i, 'IU/L'], [/\bu\s*\/\s*l\b/i, 'U/L'],
  [/\bfl\b/i, 'fL'], [/\bpg\b(?!\s*\/)/i, 'pg'], [/(cells\s*)?\/\s*(µl|ul|cmm|cumm|mm3|mm³)/i, '/µL'], [/%/, '%'],
];
const P10 = '(?:x|×|\\*)?\\s*10\\s*(?:\\^|\\*|e|x)?\\s*';
/** Same text, with units that contain digits rewritten so those digits are never read as a result. */
// 23 Dec 2026 (build 2, item 7): Pakistani and Indian reports print platelets in lakh ("2.1 lakh/cmm", range "1.5 - 4.5").
// One lakh is 100,000, so 2.1 lakh/cmm is 210 x10^3/µL. Every number on such a line is in lakh (the value and its
// range), so all are converted together and the row is marked `lakh` for the person to check. Arithmetic only.
const LAKH = /\blakhs?\s*\/\s*(?:µl|ul|cmm|cumm|mm3|mm³)/i;
export const isLakh = line => LAKH.test(String(line || ''));
const lakhLine = line => line.replace(LAKH, ' X3UL ').replace(/(^|[\s:(\[<>=-])(\d{1,2}(?:\.\d{1,2})?)(?![\d.,])/g, (_, a, n) => a + String(Math.round(+n * 1000) / 10));
export function norm(line) {
  if (isLakh(line)) line = lakhLine(String(line));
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
  // "7,500" and "2,10,000" (Pakistani grouping, last group three digits) are whole numbers. "5,7" or "5,70" is a
  // decimal comma (22 Dec 2026, one-phone brief §3: it was read as 5): read as 5.7 and marked `comma`, so the screen
  // asks the person to confirm it. Never drafted as the whole number.
  const out = [], re = /\d{1,3}(?:,\d{2})*,\d{3}(?![\d,])(?:\.\d+)?|\d{1,4},\d{1,2}(?![\d,.])|\d{1,6}(?:\.\d+)?/g; let m;
  while ((m = re.exec(text))) {
    const b1 = text[m.index - 1] || ' ', b2 = text[m.index - 2] || ' ';
    if (/[A-Za-z.\d]/.test(b1) || (b1 === '-' && /[A-Za-z]/.test(b2))) continue;
    const comma = /^\d{1,4},\d{1,2}$/.test(m[0]);
    out.push({ v: comma ? parseFloat(m[0].replace(',', '.')) : num(m[0]), at: m.index, ...(comma ? { comma: true } : {}), raw: m[0] });
  }
  return out;
}
/** "70 - 110", "70–110", "(3.5-5.0)": the lab's range. "< 200" or "Up to 200": high only. "> 40": low only. */
function rangeIn(text) {
  // Numbers are read the same way as results (22 Dec 2026): "4,000 - 11,000" and "1,50,000 - 4,00,000" are thousands,
  // "3,9 - 5,5" is a decimal comma. Before this a range of 4,000 to 11,000 was stored as 4 to 11.
  const N = '(\\d{1,3}(?:,\\d{2})*,\\d{3}(?![\\d,])(?:\\.\\d+)?|\\d{1,4},\\d{1,2}(?![\\d,.])|\\d+(?:\\.\\d+)?)';
  const n = x => (/^\d{1,3}(?:,\d{2})*,\d{3}(?:\.\d+)?$/.test(x) ? +x.replace(/,/g, '') : +x.replace(',', '.'));
  let r = text.match(new RegExp(N + '\\s*(?:-|–|—|to)\\s*' + N));
  if (r) return { lo: n(r[1]), hi: n(r[2]), at: r.index };
  r = text.match(new RegExp('(?:<|≤|less than|up to|upto|below)\\s*=?\\s*' + N, 'i')); if (r) return { hi: n(r[1]), at: r.index };
  r = text.match(new RegExp('(?:>|≥|more than|above|greater than)\\s*=?\\s*' + N, 'i')); if (r) return { lo: n(r[1]), at: r.index };
  return null;
}
// 23 Dec 2026 (build 2, item 7): a line can print MORE than one range. Before this the first one was taken for
// everyone, so "Male 13 - 17  Female 12 - 15" gave a woman the men's range, and decision bands such as
// "Non-diabetic < 5.7  Pre-diabetic 5.7 - 6.4" gave 5.7 to 6.4 as "the lab range". Now:
//   - ranges labelled by sex: the one for the member's sex is used; with no sex known, none is used (`range-by-sex`);
//   - bands labelled in words: the band the lab itself labels normal (normal, non-diabetic, sufficient, desirable,
//     optimal, adequate, reference) is used and the row is marked `range-from-bands` so she checks it; with no such
//     label no range is used (`range-bands`);
//   - two ranges with no words between them (one result printed in two units) keep the old rule: the first.
// The lab's own printed range is still the only range saved. No range is invented here.
const RANGE_N = '(?:\\d{1,3}(?:,\\d{2})*,\\d{3}(?![\\d,])(?:\\.\\d+)?|\\d{1,4},\\d{1,2}(?![\\d,.])|\\d+(?:\\.\\d+)?)';
const RANGE_ANY = new RegExp(`${RANGE_N}\\s*(?:-|–|—|to)\\s*${RANGE_N}|(?:<|≤|>|≥|less than|up to|upto|below|more than|above|greater than)\\s*=?\\s*${RANGE_N}`, 'gi');
const SEX_M = /(?:^|[^a-z])(m|male|males|men|man)\s*[:=)]?\s*$/i, SEX_F = /(?:^|[^a-z])(f|female|females|women|woman)\s*[:=)]?\s*$/i;
const NORMAL_BAND = /(?<!near\s|above\s|below\s|sub[\s-]?)\b(normal|non[\s-]?diabetic|sufficient|sufficiency|desirable|optimal|adequate|reference|adults?)\b/i;
export function rangePick(text, sex = null) {
  const all = []; RANGE_ANY.lastIndex = 0; let m;
  while ((m = RANGE_ANY.exec(text))) { const r = rangeIn(m[0]); if (r) all.push({ ...r, at: m.index, end: m.index + m[0].length, text: m[0] }); }
  const first = rangeIn(text);
  if (all.length < 2) return first;
  const at = Math.min(first ? first.at : Infinity, all[0].at);
  // The words that label a range: between two ranges, or after the result's own number for the first one. Units are not labels.
  const label = k => { let t = text.slice(k ? all[k - 1].end : 0, all[k].at); if (!k) t = t.replace(/^.*\d/, ''); return unitsIn(t).sort((x, y) => y.at - x.at).reduce((s, u) => s.slice(0, u.at) + ' ' + s.slice(u.at + u.len), t); };
  const labels = all.map((_, k) => label(k));
  const male = all.findIndex((_, k) => SEX_M.test(labels[k])), female = all.findIndex((_, k) => SEX_F.test(labels[k]));
  if (male >= 0 || female >= 0) {
    const k = sex === 'female' ? female : sex === 'male' ? male : -1;
    return k >= 0 ? { lo: all[k].lo, hi: all[k].hi, at, flag: null, bySex: sex } : { at, none: true, flag: 'range-by-sex' };
  }
  const wordy = labels.some(t => /[a-z]{3,}/i.test(t));
  if (!wordy) return first;
  const k = all.findIndex((_, i) => NORMAL_BAND.test(labels[i]));
  return k >= 0 ? { lo: all[k].lo, hi: all[k].hi, at, flag: 'range-from-bands', band: labels[k].replace(/[^A-Za-z -]/g, ' ').trim().split(/\s+/).slice(-2).join(' ') } : { at, none: true, flag: 'range-bands' };
}
/** How each test may be printed (the patterns this reader matches), for the coverage table (tools/bloods-coverage.mjs). */
export const namePatterns = id => { const [re, x] = NAMES[id] || []; return re ? { match: re.source, not: x ? (typeof x === 'function' ? 'see the note in js/bloodread.js' : x.source) : '' } : null; };
const matchName = (id, line) => {
  const [re, x] = NAMES[id] || []; if (!re) return null;
  const m = line.match(re); if (!m) return null;
  if (x && (typeof x === 'function' ? x(line) : x.test(line))) return null;
  return m;
};
// A few digits in test names that are never the result.
const NAME_DIGITS = { b12: [12], hba1c: [1], vitd: [25], egfr: [1.73], apob: [100] };

// ---------- Column headings (QK one-phone brief, Edition 2, appendix case A; 22 Dec 2026) ----------
// A results table may print more than one number per test: "Previous | Current", or one column per visit date. Before
// this, the first number on the row was taken as the result, so a "Previous | Current" table gave today's date to the
// old value. Now each number stays tied to the heading of its own column. With no heading to go by, two numbers side
// by side are not guessed: the row is held and the person picks the one printed as the result.
const PREV_COL = /previous(?:\s+(?:results?|values?|visit|report))?|prev\.?(?:\s+results?)?|prior(?:\s+(?:results?|values?|visit))?|last\s+(?:results?|visit|values?|report)|earlier(?:\s+(?:results?|values?|visit))?|old\s+(?:results?|values?)/gi;
const CUR_COL = /current(?:\s+(?:results?|values?|visit|report))?|this\s+(?:visit|report)|latest(?:\s+(?:results?|values?))?|present(?:\s+(?:results?|values?))?|observed(?:\s+values?)?|results?|values?/gi;
const HEAD_WORD = /\b(tests?|test\s+name|parameters?|investigations?|analytes?|examinations?|description|units?|reference|ref\.?|range|flag|biological)\b/gi;
const squash = x => String(x).replace(/\s+/g, ' ').trim();
/** The table heading on this line, or null. { kind:'prevcur', header, roles:[{ role:'previous'|'current', name }] } or
 *  { kind:'dates', header, roles:[{ role:'date', name, date }] }, roles in printed order. */
export function headingOf(line, now = Date.now()) {
  const text = String(line || ''); if (text.length > 140 || !/[A-Za-z]/.test(text)) return null;
  const ds = datesIn([text], now);
  if (ds.length >= 2 && ds.every(d => d.kind === 'other')) {
    // One column per visit date: a heading word first (or nothing but dates), and no other figures on the line.
    let bare = text; for (const d of ds) bare = bare.replace(d.text, ' ');
    if (!/\d/.test(bare) && (/^\s*(tests?|parameters?|investigations?|analytes?|examinations?|description|name)\b/i.test(text) || !/[A-Za-z]{3,}/.test(bare.replace(/\b(units?|reference|ref|range|flag)\b/gi, ''))) && new Set(ds.map(d => d.date)).size === ds.length)
      return { kind: 'dates', header: squash(text), roles: ds.map(d => ({ role: 'date', name: d.text, date: d.date })) };
    return null;
  }
  if (/\d/.test(text)) return null;
  const roles = []; let rest = text;
  for (const [re, role] of [[PREV_COL, 'previous'], [CUR_COL, 'current']]) {
    re.lastIndex = 0; let m;
    while ((m = re.exec(rest))) { if (/[A-Za-z]/.test(rest[m.index - 1] || ' ') || /[A-Za-z]/.test(rest[m.index + m[0].length] || ' ')) continue; roles.push({ role, name: squash(m[0]), at: m.index }); }
    rest = rest.replace(re, x => ' '.repeat(x.length));
  }
  HEAD_WORD.lastIndex = 0; const words = (rest.match(HEAD_WORD) || []).length;
  const cur = roles.filter(r => r.role === 'current'), prev = roles.filter(r => r.role === 'previous');
  // A heading has exactly one result column, and either a previous column beside it or two more heading words.
  if (cur.length !== 1 || prev.length > 1 || (!prev.length && words < 2) || (prev.length && words < 1)) return null;
  return { kind: 'prevcur', header: squash(text), roles: roles.sort((a, b) => a.at - b.at).map(({ role, name }) => ({ role, name })) };
}

/** Every result row on the lines: one hit per test per line, with the original line kept beside the proposed value.
 *  `resets`: line numbers where a new section starts (a collection date line), so a table heading never carries over. */
function rowsIn(raw, L, { now = Date.now(), resets = null, sex = null } = {}) {
  const hits = [], unreadable = [], needUnit = []; let cols = null;
  for (let i = 0; i < L.length; i++) {
    if (resets?.has(i)) cols = null;
    { const h = headingOf(raw[i], now); if (h) { cols = h; continue; } }
    if (SKIP_LINE.test(L[i])) continue;
    for (const m of MARKERS) {
      const nm = matchName(m.id, L[i]); if (!nm) continue;
      if (m.id === 'crp' && matchName('hscrp', L[i])) continue;
      if (m.id === 'rglucose' && matchName('glucose', L[i])) continue;
      if (m.id === 'insulin' && (matchName('finsulin', L[i]) || matchName('rinsulin', L[i]))) continue; // the row itself says which
      const after = L[i].slice(nm.index + nm[0].length);
      // The rest of this line if it has a number; otherwise the wrapped line below (tables often wrap).
      const wrapped = !numbersIn(after).length, ctx = wrapped ? [after, L[i + 1] || ''].join('  ') : after;
      const units = unitsIn(ctx);
      // A test name far along a line with no unit is prose ("... seen in patients with low iron"), not a result.
      if (nm.index > 15 && !units.length) continue;
      // "> 90" or "< 0.5" right where the result goes is the result, not a range.
      const qm = ctx.match(/^\s*(?:\([^)]*\))?[\s:=*-]*(<=?|>=?|≤|≥)\s*(\d+(?:[.,]\d{1,2}(?!\d))?|\d+(?:\.\d+)?)/);
      const rest = qm ? ctx.slice(qm[0].length) : ctx, range = rangePick(rest, sex), hasRange = !!range && (range.lo != null || range.hi != null);
      const skip = NAME_DIGITS[m.id] || [];
      const qComma = !!qm && qm[2].includes(',');
      const nums = qm ? [{ v: parseFloat(qm[2].replace(',', '.')), at: 0, ...(qComma ? { comma: true } : {}), raw: qm[2] }] : numbersIn(ctx).filter(n => !(range && n.at >= range.at) && !skip.includes(n.v));
      if (!nums.length) { if (nm.index <= 15) unreadable.push({ name: m.name, li: i }); continue; }
      // The numbers printed side by side where the result goes (only spaces or a flag letter between them). A number
      // with its own unit after it ("18 ng/mL (45 nmol/L)") ends the run: that is one result in two units.
      const run = [nums[0]];
      if (!qm) for (let k = 1; k < nums.length; k++) { const a = run[run.length - 1]; if (/^\s*(?:\*|h|l|hh|ll|high|low|↑|↓)?\s*$/i.test(ctx.slice(a.at + a.raw.length, nums[k].at))) run.push(nums[k]); else break; }
      // Which of them is the result: by the column heading in force, never by position alone.
      let pick = 0, previous = null, column = null, choices = null, dated = null; const colFlags = [];
      if (cols?.kind === 'prevcur') {
        const ci = cols.roles.findIndex(r => r.role === 'current'), pi = cols.roles.findIndex(r => r.role === 'previous');
        if (run.length === cols.roles.length) {
          pick = ci; column = { header: cols.header, name: cols.roles[ci].name, index: ci };
          if (pi >= 0) { previous = { value: run[pi].v, raw: run[pi].raw, column: cols.roles[pi].name }; colFlags.push('previous-column'); }
        } else if (run.length === 1) { column = { header: cols.header, name: cols.roles[ci].name, index: ci }; if (cols.roles.length > 1) colFlags.push('one-value-two-columns'); }
        else choices = run;
      } else if (cols?.kind === 'dates') {
        if (run.length === cols.roles.length) dated = cols.roles.map((r, k) => ({ n: run[k], date: r.date, column: { header: cols.header, name: r.name, index: k } }));
        else if (run.length === 1) { dated = [{ n: run[0], date: '', column: { header: cols.header, name: '', index: -1 }, dateChoices: cols.roles.map(r => ({ date: r.date, name: r.name })) }]; }
        else choices = run;
      } else if (run.length > 1) choices = run;
      const value = nums[pick].v, valAt = qm ? qm[0].length - qm[2].length : nums[pick].at;
      // Unit: the one printed right after the number (reports often print both: "18 ng/mL (45 nmol/L)"), else any on the line.
      // norm() writes powers of ten as X12L, X9L, X6UL and X3UL: a digit inside one of those is not the next number.
      const unitAfter = at => unitsIn(ctx.slice(at).replace(/^[\d,]+(?:\.\d+)?/, '').split(/(?<!\bX1?)\d/)[0])[0];
      const near = unitAfter(valAt) || (run.length > 1 ? unitAfter(run[run.length - 1].at) : undefined);
      let unit = near ? unitFor(m, near.u) : null;
      // 28 Dec 2026 (independent check): a test printed with a unit the app does not take is named as not read, never
      // dropped in silence. A percentage beside a count is a different measure, not a misread one.
      const oddUnit = us => { if (nm.index <= 15 && us.some(u => u !== '%')) unreadable.push({ name: m.name, li: i, oddUnit: true }); };
      if (near && !unit) { oddUnit([near.u]); continue; }
      if (!unit) unit = units.map(x => unitFor(m, x.u)).find(Boolean) || null;
      const rg = { ...(range?.lo != null ? { labLow: range.lo } : {}), ...(range?.hi != null ? { labHigh: range.hi } : {}) };
      // No unit printed for this test: the app no longer assumes the stored one (13 Dec 2026 review, clinical.md). The
      // number goes to needUnit, so the person picks the unit from their report before it can be saved.
      if (!unit) { if (!units.length && !m.strict && !qm) needUnit.push({ id: m.id, name: m.name, group: m.group, value, unit: '', units: [...m.units], ...rg, li: i, line: raw[i].slice(0, 160) }); else oddUnit(units.map(u => u.u)); continue; }
      const lineText = (wrapped && raw[i + 1] ? raw[i] + ' ⏎ ' + raw[i + 1] : raw[i]).slice(0, 160);
      const flagsFor = n => [...(n?.comma ? ['decimal-comma'] : []), ...(wrapped ? ['wrapped-line'] : []), ...(!near ? ['unit-not-beside-value'] : []), ...(hasRange ? [] : ['no-lab-range']), ...(range?.flag ? [range.flag] : []), ...(isLakh(raw[i]) ? ['lakh'] : [])];
      // Two or more numbers and no heading that says which is the result: held, with the printed numbers to pick from.
      if (choices) { hits.push({ id: m.id, name: m.name, group: m.group, value: null, unit, ...rg, entry: null, li: i, line: lineText, rawValue: '', uncertain: ['pick-value', ...flagsFor(null)],
        choices: choices.map(n => ({ value: n.v, raw: n.raw })), ...(cols ? { column: { header: cols.header, name: '', index: -1 } } : {}) }); continue; }
      const q = qm ? qm[1].replace('≤', '<=').replace('≥', '>=') : null;
      // One column per visit date: one hit per column, each with its own date (colDate '' = which date is not known).
      const each = dated || [{ n: nums[pick], column }];
      let bad = false; const made = [];
      for (const d of each) {
        const r = readResult({ id: m.id, value: d.n.v, unit, labLow: range?.lo ?? '', labHigh: range?.hi ?? '' });
        if (!r.ok) { bad = true; break; }
        if (q) r.entry.q = q;
        made.push({ id: m.id, name: m.name, group: m.group, value: d.n.v, unit, ...(q ? { q } : {}), ...rg, entry: r.entry, li: i, line: lineText, rawValue: d.n.raw ?? String(d.n.v),
          uncertain: [...flagsFor(d.n), ...colFlags, ...(dated ? [d.date ? 'date-column' : 'pick-date'] : [])],
          ...(d.column ? { column: d.column } : {}), ...(previous ? { previous } : {}), ...(dated ? { colDate: d.date } : {}), ...(d.dateChoices ? { dateChoices: d.dateChoices } : {}) });
      }
      if (bad) { unreadable.push({ name: m.name, li: i }); continue; }
      hits.push(...made);
    }
  }
  return { hits, unreadable, needUnit };
}
// The same result in two units: each printed number stands for the range that rounds to it (5.7 means 5.65 to 5.75).
// If the two ranges, put in the same unit, overlap, the lab printed one result twice. Rounding arithmetic only [no threshold].
const halfDigit = h => 0.5 * 10 ** -((String(h.rawValue ?? h.value).replace(',', '.').split('.')[1] || '').replace(/\D.*$/, '').length);
function siSpan(h) { const at = v => { const r = readResult({ id: h.id, value: v, unit: h.unit, labLow: '', labHigh: '' }); return r.ok ? r.entry.si : null; }, e = halfDigit(h), a = at(h.value - e), b = at(h.value + e);
  return a == null || b == null ? null : [Math.min(a, b), Math.max(a, b)]; }
function sameInTwoUnits(a, b) {
  if (a.unit === b.unit || !a.unit || !b.unit || (a.q || '') !== (b.q || '')) return false;
  const x = siSpan(a), y = siSpan(b); return !!x && !!y && x[0] <= y[1] && y[0] <= x[1];
}
const sameHit = (a, b) => a.value === b.value && a.unit === b.unit && (a.q || '') === (b.q || '');
/** One specimen's rows: identical repeats dropped; the same test with two different values is a conflict (both kept,
 *  smallest first, so the state is the same whatever order the report printed them in). A later line with a qualifier
 *  ("HbA1c > 6.5 %: diabetes range") after a plain result is interpretation text, not a second result. */
function settle(hits) {
  const rows = [], conflicts = [];
  for (const h of hits) {
    if (h.value == null) { rows.push(h); continue; } // held for a pick: never compared, never a conflict by itself
    const peers = rows.filter(r => r.id === h.id && r.value != null);
    if (peers.some(r => sameHit(r, h))) continue;
    if (peers.length && h.q && !peers.some(r => r.q)) continue;
    // 22 Dec 2026 (QK, first run on his iPhone): many labs print one result in two units (HbA1c 5.7 % and 39 mmol/mol).
    // That is one result, not two: the row in the app's main unit is kept and the other printing is noted beside it.
    const twin = peers.find(r => sameInTwoUnits(r, h));
    if (twin) { const main = MARKERS.find(m => m.id === h.id)?.units?.[0], also = x => ({ value: x.value, unit: x.unit, raw: x.rawValue ?? String(x.value), line: x.line });
      if (h.unit === main && twin.unit !== main) { const i = rows.indexOf(twin); rows[i] = { ...h, also: [...(twin.also || []), also(twin)] }; }
      else twin.also = [...(twin.also || []), also(h)];
      continue; }
    rows.push(h); if (peers.length && !conflicts.includes(h.id)) conflicts.push(h.id);
  }
  rows.sort((a, b) => (a.id === b.id && conflicts.includes(a.id) ? a.value - b.value : 0));
  return { rows, conflicts: conflicts.sort() };
}
const clean = x => String(x ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim().slice(0, 300);

/**
 * Find known tests in the report's text lines (one specimen assumed; js/bloodimport-ui.js uses readSections).
 * @param lines string[] in reading order (all pages)
 * @returns {{ found: {id, name, group, value, unit, q?, labLow?, labHigh?, entry, line, uncertain}[], needUnit, unreadable: string[], conflicts: string[], date }}
 *   needUnit: results printed without a unit; nothing is assumed, the person picks one (B.readResult refuses a missing unit).
 *   conflicts: tests printed with two different values; they are left out of `found` (never first-one-wins).
 */
export function readReport(lines = [], now = Date.now()) {
  if (looksGenetic(lines).genetic) return { found: [], needUnit: [], unreadable: [], conflicts: [], date: null, rejected: 'genetic' }; // nothing is read or kept
  const raw = lines.map(clean).filter(Boolean).slice(0, 6000), L = raw.map(norm);
  const { hits, unreadable, needUnit } = rowsIn(raw, L, { now, resets: new Set(datesIn(raw, now).filter(d => d.kind === 'collected').map(d => d.li)) }), s = settle(hits);
  // This one-specimen reader has one date for the whole document, so it keeps only rows that need no pick and are not
  // from a dated column; the rest are named in `unreadable` to be typed in. (The import screen uses readSections.)
  const held = s.rows.filter(r => r.value == null || r.colDate !== undefined);
  const found = s.rows.filter(r => !s.conflicts.includes(r.id) && !held.includes(r)).map(({ li, ...r }) => r);
  // A test read without a unit (needUnit) is also named in `unreadable`, so a screen that has no unit picker yet still
  // tells the person to type that one in with its unit, rather than dropping it silently.
  const pickUnit = needUnit.filter((x, i) => !found.some(f => f.id === x.id) && needUnit.findIndex(y => y.id === x.id) === i).map(({ li, line, ...x }) => x);
  const names = [...unreadable.map(u => u.name), ...held.map(h => h.name), ...pickUnit.map(x => x.name), ...s.conflicts.map(id => MARKERS.find(m => m.id === id).name)];
  return { found, needUnit: pickUnit, unreadable: [...new Set(names)].filter(n => !found.some(f => f.name === n)), conflicts: s.conflicts, date: findReportDate(raw, now) };
}

export const NOT_BLOOD = /\b(saliva|salivary|urine|urinary|stool|faec|fec|semen|hair|swab|sputum|csf|breath)/i;
const TIME_RE = /\b(\d{1,2})[:.](\d{2})(?::\d{2})?\s*(am|pm)?\b/i;
const NOT_ROW = /\b(tel|phone|fax|mobile|page\s+\d|mr\s*no|mrn|invoice|passport|cnic|emirates\s+id|address|p\.?o\.?\s*box|d\.?o\.?b|age)\b/i;
/**
 * The whole report, split into blood collections (22 Dec 2026, one-phone brief §3). A collection is one sample date and
 * time. A header repeated on a later page joins its collection; two sample times on one day stay two collections; two
 * dates stay two collections. Rows that look like results but are not a test the app knows are kept in `other` for the
 * person to review. The printed patient name is returned for the person to confirm and is never trusted.
 * Report text is untrusted data: it is only ever matched and shown as text.
 * @returns {{ collections: [{ key, date, time, dateKind, dateLine, specimen, corrected, rows, needUnit, unreadable, conflicts }], other: [{ line, key }], patient: { name, line }|null, lines: number }}
 */
// A patient-name label (strict: "Doctor Name:", "Test Name:", "Lab Name:" are not patients).
// 23 Dec 2026 (audit item 3, master12-a A09 to A11): the name may be printed in Urdu or Arabic script, with an English,
// Urdu ("مریض کا نام", "نام") or Arabic ("اسم المريض") label. Before, only Latin letters were read, so a relative's page
// with an Urdu-script name was not seen as another person and her result was saved to the member.
const PATIENT_RE = /(?:^|[^A-Za-z])(?:patient(?:'s)?\s*name|name\s+of\s+(?:the\s+)?patient|patient)\s*[:\-]\s*(\p{L}[\p{L}\p{M} .'-]{1,60})|^\s*(?:name|مریض\s*کا\s*نام|نام\s*مریض|اسم\s*المريض|مریض|نام)\s*[:\-]\s*(\p{L}[\p{L}\p{M} .'-]{1,60})/iu;
// A hospital record number ("MR No: 100234", "MRN 100234", "Patient ID: ..."). A sample or lab number is not one: it
// changes with every sample. [J] judgement: the labels below are the ones seen on Pakistani and UAE reports.
const RECORD_RE = /(?:^|[^A-Za-z])(?:mr\s*(?:no\.?|number|#)|mrn|medical\s+record\s*(?:no\.?|number|#)?|patient\s*id|uhid)\s*[:#\-]?\s*([A-Za-z0-9][A-Za-z0-9\/-]{2,19})/i;
const recordIn = line => { const m = RECORD_RE.exec(line); return m && /\d/.test(m[1]) ? m[1].toUpperCase() : ''; };
const nameWords = n => String(n || '').toLowerCase().replace(/[^\p{L}\p{M} ]/gu, ' ').split(/\s+/).filter(w => w.length > 1 && !/^(mr|mrs|ms|miss|dr|mst|master|md|bin|bint|binte|s\/o|d\/o|w\/o)$/.test(w));
/** Two printed names are one person only when they hold the same words once titles are set aside ("Ms Test Member Alpha" /
 *  "TEST MEMBER ALPHA"). 23 Dec 2026 (master brief 12 A, tests/master12-a-labs.test.mjs A04 to A08): "every word of the
 *  shorter is in the longer" made "Ali Khan" and "Ali Ahmed Khan" one person, so a relative's result could be saved to the
 *  member. A name with a word added in the middle or changed is now a different person until she says which name is hers; a name
 *  the page cut short (its leading words only) is still the same person. This only ever asks. */
export const samePerson = (a, b) => {
  const x = nameWords(a), y = nameWords(b), [sh, lo] = x.length <= y.length ? [x, y] : [y, x];
  if (!sh.length) return false;
  // The same words in the same order, or a name cut short by the page layout ("TEST" for "Test Member Alpha": the
  // leading words only). A word missing from the middle ("Ali Khan" / "Ali Ahmed Khan") is another person.
  return sh.every((w, i) => w === lo[i]);
};
/**
 * @param {{ pageOf?: number[] }} [opts] pageOf[i] = the page (1-based) that lines[i] came from, when known. Each row then
 *   keeps its page, and a page that prints one patient name belongs to that person whatever order the pages arrive in.
 */
export function readSections(lines = [], now = Date.now(), { pageOf = null, sex = null } = {}) {
  const EMPTY = { collections: [], other: [], patient: null, members: [], lines: 0, rejected: 'genetic' };
  if (looksGenetic(lines).genetic) return EMPTY; // a raw DNA file: no row, no line and no name is read or kept
  const kept = lines.map((l, i) => [clean(l), i]).filter(x => x[0]).slice(0, 6000);
  const raw = kept.map(x => x[0]), L = raw.map(norm), pageAt = i => (pageOf && pageOf[kept[i][1]] != null ? pageOf[kept[i][1]] : null);
  const dates = datesIn(raw, now), heads = dates.filter(d => d.kind === 'collected');
  const fallback = heads.length ? null : findReportDate(raw, now);
  // The header in force on each line.
  const ctxAt = [], groupsBy = [new Map()], members = [], nameAt = []; let lastName = -1, ctx = null, specimen = '', corrected = false, patient = null, member = 0;
  const firstHead = heads[0] || null;
  const timeOf = h => { const m = TIME_RE.exec(raw[h.li].slice(raw[h.li].indexOf(h.text) + h.text.length)); if (!m) return ''; let hh = +m[1]; const ap = (m[3] || '').toLowerCase(); if (ap === 'pm' && hh < 12) hh += 12; if (ap === 'am' && hh === 12) hh = 0; return hh < 24 && +m[2] < 60 ? `${String(hh).padStart(2, '0')}:${m[2]}` : ''; };
  for (let i = 0; i < raw.length; i++) {
    const h = heads.find(x => x.li === i); if (h) ctx = { date: h.date, time: timeOf(h), kind: 'collected', line: h.line, ...(h.shortYear ? { shortYear: true } : {}) };
    const sp = /\b(?:specimen|sample)(?:\s+type)?\s*[:\-]\s*([A-Za-z][A-Za-z /()-]{1,40})/i.exec(raw[i]); if (sp && !/date|time|collect/i.test(sp[1])) specimen = sp[1].trim().split(/\s{2,}/)[0];
    if (/\b(corrected|amended|revised)\s+(report|result|copy)/i.test(raw[i])) corrected = true;
    if (!patient) { const pm = /\b(?:patient(?:'s)?\s*name|name\s+of\s+patient|patient|name)\s*[:\-]\s*([A-Za-z][A-Za-z .'-]{1,60})/i.exec(raw[i]); if (pm) patient = { name: pm[1].split(/\s{2,}|\b(?:age|sex|gender|mr\b|mrn|dob|ref|date)\b/i)[0].trim(), line: raw[i].slice(0, 160) }; }
    // Every patient name printed, in order (QK one-phone brief Edition 2, §4A step 6): a file may hold pages of two people.
    { const pm = PATIENT_RE.exec(raw[i]), nm = pm && (pm[1] || pm[2] || '').split(/\s{2,}|\b(?:age|sex|gender|mrn|dob|ref|date|id|no)\b/i)[0].trim();
      // 23 Dec 2026 (audit item 3, master12-a A12, A13): the same name with two different record numbers is two people
      // until she says which is hers. A page with no record number joins the person of that name.
      const rec = recordIn(raw[i]), fits = (m, r) => !m.rec || !r || m.rec === r;
      const turn = mi => { if (mi !== member) { member = mi; if (members.length > 1) { ctx = h ? ctx : null; specimen = sp ? specimen : ''; corrected = false; } } }; // another person: the first person's date does not carry over
      if (nm && nameWords(nm).length) { let mi = members.findIndex(m => samePerson(m.name, nm) && fits(m, rec)); if (mi < 0) { members.push({ name: nm, rec, line: raw[i].slice(0, 160), pages: [] }); mi = members.length - 1; } else if (rec && !members[mi].rec) members[mi].rec = rec;
        turn(mi); nameAt[i] = mi; lastName = i; }
      // The record number on its own line, under the name.
      else if (rec && members[member] && lastName >= 0 && i - lastName <= 6 && nameAt[lastName] === member) {
        const cur = members[member];
        if (!cur.rec) cur.rec = rec;
        else if (cur.rec !== rec) { let mi = members.findIndex(m => samePerson(m.name, cur.name) && m.rec === rec); if (mi < 0) { members.push({ name: cur.name, rec, line: raw[lastName].slice(0, 160), pages: [] }); mi = members.length - 1; }
          nameAt[lastName] = mi; for (let k = lastName; k < i; k++) if (ctxAt[k]) ctxAt[k].member = mi; turn(mi); }
      } }
    ctxAt.push({ c: ctx, specimen, corrected, member });
  }
  // Two people with one name: each is shown with her record number, so the two can be told apart and neither is taken as
  // the member until she says which is hers.
  for (const m of members) if (m.rec && members.some(o => o !== m && samePerson(o.name, m.name))) m.label = `${m.name} (record ${m.rec})`;
  for (const m of members) if (m.label) m.name = m.label;
  // With page numbers, a page that prints exactly one name is that person's page from its first line (pages may arrive reversed).
  if (pageOf && members.length > 1) {
    const onPage = new Map(); nameAt.forEach((mi, i) => { const p = pageAt(i); if (p == null) return; (onPage.get(p) || onPage.set(p, new Set()).get(p)).add(mi); });
    ctxAt.forEach((x, i) => { const set = onPage.get(pageAt(i)); if (set && set.size === 1) { const mi = [...set][0]; if (x.member !== mi) { x.member = mi; const first = heads.find(hd => pageAt(hd.li) === pageAt(i)); x.c = x.c && pageAt(heads.find(hd => hd.line === x.c.line)?.li ?? -1) === pageAt(i) ? x.c : first ? { date: first.date, time: timeOf(first), kind: 'collected', line: first.line, ...(first.shortYear ? { shortYear: true } : {}) } : null; } } });
  }
  if (!patient && members.length) patient = { name: members[0].name, line: members[0].line };
  const multi = members.length > 1;
  const NONE = { date: '', time: '', kind: 'none', line: '' };
  const start = firstHead ? { date: firstHead.date, time: timeOf(firstHead), kind: 'collected', line: firstHead.line, ...(firstHead.shortYear ? { shortYear: true } : {}) } : fallback ? { date: fallback.date, time: '', kind: fallback.kind, line: fallback.line, ...(fallback.shortYear ? { shortYear: true } : {}) } : NONE;
  const groupFor = i => {
    // One set of samples per person: a second person's rows never join the first person's sample, even on the same date,
    // and never borrow a date printed on the other person's page.
    const mi = multi ? ctxAt[i].member : 0, groups = (groupsBy[mi] ||= new Map());
    const c = ctxAt[i].c || (multi && firstHead && ctxAt[firstHead.li].member !== mi ? NONE : start);
    let key = `${c.date}|${c.time}`;
    // A header without a time joins the only collection already found on that date (a repeated page header).
    if (!c.time) { const sameDay = [...groups.keys()].filter(k => k.startsWith(c.date + '|')); if (sameDay.length === 1) key = sameDay[0]; }
    else if (groups.has(`${c.date}|`) && [...groups.keys()].filter(k => k.startsWith(c.date + '|')).length === 1) { const g = groups.get(`${c.date}|`); groups.delete(`${c.date}|`); g.key = key; g.time = c.time; groups.set(key, g); }
    if (!groups.has(key)) groups.set(key, { key, date: c.date, time: c.time, dateKind: c.kind, dateLine: c.line, specimen: '', corrected: false, hits: [], needUnit: [], unreadable: [], mi, ...(c.shortYear ? { shortYear: true } : {}) });
    const g = groups.get(key); if (ctxAt[i].specimen && !g.specimen) g.specimen = ctxAt[i].specimen; if (ctxAt[i].corrected) g.corrected = true;
    return g;
  };
  const { hits, unreadable, needUnit } = rowsIn(raw, L, { now, sex, resets: new Set(heads.map(h => h.li)) }), usedLines = new Set();
  // A value from a dated column belongs to that column's date, not to the date in force on its line. When the column
  // is not known (one number under two dated columns) it gets no date at all: the person picks it.
  const columnGroup = h => { const key = h.colDate ? `${h.colDate}|` : `|col${h.li}`, mi = multi ? ctxAt[h.li].member : 0, groups = (groupsBy[mi] ||= new Map());
    if (!groups.has(key)) groups.set(key, { mi, key, date: h.colDate || '', time: '', dateKind: h.colDate ? 'collected' : 'none', dateLine: h.column?.header || '', specimen: '', corrected: false, hits: [], needUnit: [], unreadable: [], ...(h.dateChoices ? { dateChoices: h.dateChoices } : {}) });
    return groups.get(key); };
  for (const h of hits) { const pg = pageAt(h.li); if (pg != null) h.page = pg; (h.colDate !== undefined ? columnGroup(h) : groupFor(h.li)).hits.push(h); usedLines.add(h.li); if (h.uncertain.includes('wrapped-line')) usedLines.add(h.li + 1); }
  for (const n of needUnit) { groupFor(n.li).needUnit.push(n); usedLines.add(n.li); }
  const dateLines = new Set(dates.map(d => d.li)), other = [];
  // A known test the app could not read is kept as its printed line, so the person can type it in beside the original.
  // One read properly on another line of the same sample keeps no name here, so it still counts as not supported.
  for (const u of unreadable) { const g = groupFor(u.li); g.unreadable.push(u.name); if (!usedLines.has(u.li)) other.push({ line: raw[u.li].slice(0, 160), key: g.key, ...(u.oddUnit && g.hits.some(h => h.name === u.name) ? {} : { name: u.name }) }); usedLines.add(u.li); }
  // Results given in words ("Negative", "No growth") are kept as text too. They are never scored or interpreted.
  const WORD_RESULT = /\b(?:negative|positive|non[- ]?reactive|reactive|not detected|detected|no growth|absent|present|trace|nil|normal|abnormal)\b/i;
  for (let i = 0; i < raw.length; i++) {
    if (usedLines.has(i) || dateLines.has(i) || geneticLine(raw[i]) || NOT_ROW.test(raw[i]) || !/[A-Za-z]{3,}/.test(raw[i]) || headingOf(raw[i], now)) continue;
    const tail = L[i].replace(/^[^\d<>]*/, ''), words = !numbersIn(L[i]).length;
    if (words ? !(WORD_RESULT.test(raw[i]) && raw[i].length <= 90 && /^[A-Za-z]/.test(raw[i]) && !/[.!?]\s*$/.test(raw[i])) : (!unitsIn(tail).length && !rangeIn(tail))) continue;
    other.push({ line: raw[i].slice(0, 160), key: groupsBy.some(m => m && m.size) ? groupFor(i).key : `${start.date}|${start.time}`, ...(multi ? { member: members[ctxAt[i].member]?.name || '' } : {}) });
  }
  const collections = groupsBy.flatMap(m => (m ? [...m.values()] : [])).map(g => {
    const s = settle(g.hits), have = new Set(s.rows.map(r => r.id));
    const nu = g.needUnit.filter((x, i) => !have.has(x.id) && g.needUnit.findIndex(y => y.id === x.id) === i);
    return { key: g.key + (g.mi ? `|m${g.mi}` : ''), date: g.date, time: g.time, dateKind: g.dateKind, dateLine: g.dateLine, specimen: g.specimen, corrected: g.corrected, ...(g.dateChoices ? { dateChoices: g.dateChoices } : {}),
      ...(members.length ? { member: members[g.mi || 0]?.name || '' } : {}), ...(g.shortYear ? { shortYear: true } : {}), rows: s.rows, conflicts: s.conflicts,
      needUnit: nu, unreadable: [...new Set(g.unreadable)].filter(n => !s.rows.some(r => r.name === n) && !nu.some(x => x.name === n)) };
  }).filter(c => c.rows.length || c.needUnit.length || c.unreadable.length).sort((a, b) => (a.key < b.key ? -1 : 1));
  // 23 Dec 2026 (female brief, Layer 2): blood, saliva, urine and other samples stay apart. A collection whose printed
  // specimen is not blood is never read as blood results: its rows are kept as text ("not supported"), never scored.
  for (const c of collections) if (NOT_BLOOD.test(c.specimen || '')) { for (const r of c.rows) other.push({ line: String(r.line || '').slice(0, 160), key: c.key, notBlood: true }); c.rows = []; c.conflicts = []; c.needUnit = []; c.unreadable = []; }
  for (let i = collections.length - 1; i >= 0; i--) if (!collections[i].rows.length && !collections[i].needUnit.length && !collections[i].unreadable.length) collections.splice(i, 1);
  // An interpreted genetic report with no blood test on it is refused whole (js/blood-upload-guard.js).
  if (!collections.length && looksGenetic(lines, { knownTests: 0 }).genetic) return EMPTY;
  for (const c of collections) { const m = members.find(x => x.name === c.member); if (m) for (const r of c.rows) if (r.page != null && !m.pages.includes(r.page)) m.pages.push(r.page); }
  return { collections, other, patient, members: members.map(m => ({ name: m.name, line: m.line, pages: m.pages.sort((a, b) => a - b) })), lines: raw.length };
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
    for (const [re, f] of DATE_RES) { re.lastIndex = 0; let m; while ((m = re.exec(s))) if (!hits.some(h => m.index < h.end && h.at < m.index + m[0].length)) hits.push({ at: m.index, end: m.index + m[0].length, text: m[0], ...f(m) }); }
    hits.sort((a, b) => a.at - b.at);
    hits.forEach((h, k) => {
      let y = h.y; if (y < 100) y += y > (new Date(now).getFullYear() % 100) + 1 ? 1900 : 2000;
      const d = new Date(y, h.mo - 1, h.d, 12);
      if (!(h.mo >= 1 && h.mo <= 12) || d.getDate() !== h.d || y < 1990 || d.getTime() > now + 864e5) return;
      // What the date is: the label just before it on the line, else a label alone on the line above ("Collected on" / date).
      let label = s.slice(k ? hits[k - 1].end : 0, h.at).slice(-40);
      if (!KIND.some(([, re]) => re.test(label)) && !k && li && !/\d/.test(lines[li - 1] || '')) label = String(lines[li - 1]).slice(-40);
      const kind = (KIND.find(([, re]) => re.test(label)) || ['other'])[0];
      out.push({ kind, at: d.getTime(), date: `${y}-${pad(h.mo)}-${pad(h.d)}`, line: s.trim().slice(0, 90), li, text: h.text, ...(h.y < 100 ? { shortYear: true } : {}) });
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

/** When to ask again: a month after the report (QK: "follow up after one month, ask if they've done their blood work").
 *  [Q] 30 days is QK's rule, quoted above. Reminder timing only. */
export const FOLLOW_UP_DAYS = 30;
export const followUpDue = (lastAt, now = Date.now()) => !!lastAt && now - lastAt >= FOLLOW_UP_DAYS * 864e5;
