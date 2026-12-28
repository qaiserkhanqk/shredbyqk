// Reading amounts and ingredient lists from supplement labels and typed text (17 Dec 2026, owner's brief §1A).
// ONE tokenizer for every split path: js/supplements.js (dose, label contents, daily totals, clashes) and
// js/suppcheck.js (parseLabel, the pick form, older "My supplements" rows). Pure functions; nothing is stored here.
//
// Why: "Vitamin D3 5,000 IU" used to be split at the comma and read as 5 IU, so totals and the upper-limit warning
// went wrong. Rules:
//   * A comma between two digits belongs to the number. It is never an ingredient separator.
//   * Thousands grouping is kept: "5,000 IU", "1,000.5 mg", "1.000,5 mg", "5 000 IU" with an ordinary, non-breaking
//     or thin space.
//   * When a number can honestly be read two ways, the app does not guess. The ingredient is "unclear" and the screen
//     asks for a correction: "1,5 mg" (1.5, or two numbers?), "5,000" with no unit (5 or 5,000?), "1.000 mg" (1 in
//     English, 1,000 in much of Europe) [J], "Vitamin B 12 500 mcg" (B12 500 µg, or B 12,500 µg?), a range
//     ("200-400 mg"), a multiplication ("2 x 200 mg"), or a count of tablets next to an amount ("2 capsules 15 mg").
//   * A missing amount is null, never 0. The original text always travels with the result (raw).
//   * Unit conversion is NOT done here: it is ingredient-specific and stays with the callers (settle() takes their
//     converter).

const SPACES = /[    ]/;
const FRACTION = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8 };
const UNIT = /^(?:(mcg|µg|μg|ug)|(mg)|(g)|(i\.?u\.?|ui|ie)|(ml)|(tablets?|tabs?|capsules?|caps?|softgels?|gumm(?:y|ies)|scoops?|drops?|sachets?|servings?|cups?|mugs?|shots?|pills?|lozenges?))(?![\p{L}µμ])/iu;
const UNIT_NAMES = ['µg', 'mg', 'g', 'IU', 'ml', 'count'];
/** Units that are an amount of the nutrient (as opposed to a count of tablets or a volume). */
export const DOSE_UNITS = Object.freeze(['µg', 'mg', 'g', 'IU']);
// A number right after one of these words is usually part of the name: "Vitamin B 12", "Omega 3", "K 2", "MK 7".
const NAME_NUMBERS = { b: [1, 2, 3, 5, 6, 7, 9, 12], d: [2, 3], k: [1, 2], omega: [3, 6, 7, 9], mk: [4, 7], q: [10], coq: [10] };
const AGREE = 0.02; // [J] two amounts for one ingredient ("25 µg (1,000 IU)") count as the same within 2%

/** Normalise a unit as written on a label: "mcg" → "µg", "I.U." → "IU". Unknown text gives ''. */
export function unitOf(u = '') {
  const m = String(u).trim().match(UNIT);
  if (!m || m[0].length !== String(u).trim().length) return '';
  return UNIT_NAMES[m.slice(1).findIndex(Boolean)];
}

/**
 * Split an ingredient list into parts, keeping each part's original text.
 * Separators: new line, ";" and ",", except a comma between two digits ("5,000") and anything inside brackets
 * ("Omega-3 1000 mg (EPA 300 mg, DHA 200 mg)" is one ingredient, so EPA and DHA are not counted twice).
 * words: also split on "+" and the word "and" outside brackets (the older "My supplements" contents box did).
 */
export function splitList(text = '', { words = false } = {}) {
  const s = String(text ?? ''), out = [];
  let depth = 0, start = 0;
  const push = end => { const p = s.slice(start, end).trim(); if (p) out.push(p); };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\n' || c === ';') { push(i); start = i + 1; depth = 0; continue; }
    if (c === '(' || c === '[') { depth++; continue; }
    if ((c === ')' || c === ']') && depth > 0) { depth--; continue; }
    if (depth) continue;
    if (c === ',' && !(/\d/.test(s[i - 1] || '') && /\d/.test(s[i + 1] || ''))) { push(i); start = i + 1; continue; }
    if (words && c === '+') { push(i); start = i + 1; continue; }
    if (words && /^and\b/i.test(s.slice(i, i + 4)) && !/\p{L}/u.test(s[i - 1] || '')) { push(i); start = i + 3; i += 2; }
  }
  push(s.length);
  return out;
}

/* ---------- numbers inside one part ---------- */
const lastWord = before => (before.match(/(\p{L}+)\s+$/u) || [])[1]?.toLowerCase() || null;
const nameNumber = (before, n) => { const w = lastWord(before); return !!w && (NAME_NUMBERS[w] || []).includes(n); };

/** Raw number tokens with their unit and flags. Interpretation of separators happens in readNumber(). */
function scan(p) {
  const toks = [];
  let i = 0;
  while (i < p.length) {
    const ch = p[i];
    if (!/\d/.test(ch) && !(ch in FRACTION)) { i++; continue; }
    const prev = p[i - 1] || '', prev2 = p[i - 2] || '';
    // Part of a name: "D3", "B12", "5HTP", "Omega-3", "MK-7".
    if (/[\p{L}\d]/u.test(prev) || (/[-–]/.test(prev) && /\p{L}/u.test(prev2))) { while (i < p.length && /\d/.test(p[i])) i++; continue; }
    const start = i, groups = [], seps = [];
    let frac = 0;
    if (ch in FRACTION) { frac = FRACTION[ch]; groups.push('0'); i++; }
    else {
      const g = p.slice(i).match(/^\d+/)[0]; groups.push(g); i += g.length;
      for (;;) {
        const s = p[i], d = (p.slice(i + 1).match(/^\d+/) || [])[0];
        if (!d) break;
        if (s === ',' || s === '.') { seps.push(s); groups.push(d); i += 1 + d.length; continue; }
        // Space grouping: only a group of exactly three digits after a lead of one to three, not after a decimal mark.
        if (SPACES.test(s) && d.length === 3 && groups[0].length <= 3 && seps.every(x => SPACES.test(x)) && !/^\s*\//.test(p.slice(i + 4))) {
          seps.push(s); groups.push(d); i += 4; continue;
        }
        break;
      }
      if (p[i] in FRACTION) { frac = FRACTION[p[i]]; i++; }
    }
    const tok = { start, groups, seps, frac, raw: '', unit: '', value: null, why: null };
    // A fraction: "1/2", "3 / 4".
    const f = !seps.length && !frac && p.slice(i).match(/^\s*\/\s*(\d+)/);
    if (f) { tok.den = +f[1]; i += f[0].length; }
    // Percent of a reference intake ("500%") is not an amount: it is skipped.
    const rest = p.slice(i), pct = rest.match(/^\s*%/);
    if (pct) { i += pct[0].length; tok.percent = true; }
    else {
      const sp = rest.match(/^[\s   ]*/)[0], u = rest.slice(sp.length).match(UNIT);
      if (u) { tok.unit = UNIT_NAMES[u.slice(1).findIndex(Boolean)]; i += sp.length + u[0].length; }
      const after = p.slice(i);
      if (/^\s*[x×*]\s*\d/i.test(after)) tok.times = true;                        // "2 x 200 mg"
      if (/^\s*(?:-|–|—|to\b)\s*\d/i.test(after)) tok.rangeStart = true;          // "200-400 mg", "500 mg to 1 g"
    }
    if (/[x×*]\s*$/i.test(p.slice(0, start)) && toks.length) tok.times = true;   // "200 mg x 2"
    tok.end = i; tok.raw = p.slice(start, i).trim();
    toks.push(tok);
  }
  // Mixed numbers: "1 1/2".
  for (let k = toks.length - 1; k > 0; k--) {
    const a = toks[k - 1], b = toks[k];
    if (b.den && !a.unit && !a.seps.length && !a.den && !a.frac && /^\s$/.test(p.slice(a.end, b.start))) {
      b.whole = +a.groups[0]; b.start = a.start; b.raw = p.slice(a.start, b.end).trim(); toks.splice(k - 1, 1);
    }
  }
  // A range's first number takes the unit of its second ("1,000–2,000 IU").
  for (let k = 0; k < toks.length - 1; k++) if (toks[k].rangeStart) { toks[k + 1].rangeEnd = true; if (!toks[k].unit) toks[k].unit = toks[k + 1].unit; }
  return toks;
}

/** The value of one token, or why it cannot be read for sure. */
function readNumber(t, p) {
  const { groups, seps } = t, before = p.slice(0, t.start);
  const unclear = why => { t.value = null; t.why = why; return t; };
  const shown = t.raw.replace(/\s*(?:mcg|µg|μg|ug|mg|g|i\.?u\.?|ui|ie|ml)$/i, '');
  if (t.den != null) { if (!t.den) return unclear(`"${t.raw}" divides by zero`); t.value = (t.whole || 0) + +groups[0] / t.den; return t; }
  const lead = seps.filter(s => SPACES.test(s)).length, int0 = +groups[0];
  // "Vitamin B 12 500 mcg": B12 500 µg, or B 12,500 µg? A leftover of 000 ("Vitamin D 3 000 IU") can only be 3,000.
  if (nameNumber(before, int0)) {
    if (lead && +groups.slice(1, lead + 1).join('') > 0) return unclear(`"${shown}" could be part of the name or one number`);
    if (!lead) { t.name = true; if (t.unit) return unclear(`"${t.raw}" could be part of the name or an amount`); return t; }
  }
  const intPart = groups.slice(0, lead + 1).join(''), rs = seps.slice(lead), rg = groups.slice(lead + 1);
  let value;
  if (!rs.length) value = +intPart;
  else if (lead) { // space grouping sets the thousands, so one remaining mark is the decimal
    if (rs.length !== 1) return unclear(`"${shown}" mixes too many separators`);
    value = +`${intPart}.${rg[0]}`;
  } else {
    const grouped = gs => gs[0].length <= 3 && gs.slice(1).every(g => g.length === 3);
    const commas = rs.filter(s => s === ',').length, dots = rs.length - commas;
    if (!dots) { // commas only
      if (commas > 1) { if (!grouped(groups)) return unclear(`"${shown}" is not a number the app can read`); value = +groups.join(''); }
      else if (!grouped(groups)) return unclear(`"${shown}" could mean ${groups[0]}.${groups[1]} or two separate numbers`);
      else if (!t.unit) return unclear(`"${shown}" could mean ${groups[0]} or ${groups.join('')} because there is no unit`);
      else value = +groups.join('');
    } else if (!commas) { // dots only
      if (dots > 1) { if (!grouped(groups)) return unclear(`"${shown}" is not a number the app can read`); value = +groups.join(''); }
      else if (groups[1].length === 3 && groups[0].length <= 3 && groups[0] !== '0') return unclear(`"${shown}" could mean ${groups[0]} or ${groups.join(',')}`); // [J]
      else value = +`${groups[0]}.${groups[1]}`;
    } else { // both: the last mark is the decimal, the other one groups thousands ("1,000.5", "1.000,5")
      const dec = rs[rs.length - 1];
      if (rs.slice(0, -1).some(s => s === dec) || !grouped(groups.slice(0, -1))) return unclear(`"${shown}" is not a number the app can read`);
      value = +`${groups.slice(0, -1).join('')}.${groups[groups.length - 1]}`;
    }
  }
  t.value = value + (t.frac || 0);
  return t;
}

/**
 * Read the amount in one ingredient (or a dose box).
 * @param text  "Vitamin D3 5,000 IU", "1/2 tablet", "300"
 * @param o.unit      the unit a bare number takes ("300" → 300 mg). Without it a bare number is not an amount.
 * @param o.needUnit  a bare number is "unclear" (the person typed an amount but no unit)
 * @param o.range     'low': take the low end of a range. ONLY for the guide's own dose wording, never for typed text.
 * @returns { status: 'ok'|'count'|'missing'|'unclear', amount, unit, doses: [{ amount, unit }], raw, why, at, end }
 *   'ok': amount is in a dose unit (µg, mg, g, IU). 'count': "1/2 tablet" (amount 0.5, unit "tablet"), never a dose.
 *   'missing': no amount. 'unclear': why says what to correct. amount is null for 'missing' and 'unclear'.
 *   doses lists every amount with a dose unit, for settle().
 */
export function readQuantity(text = '', { unit = '', needUnit = false, range = null } = {}) {
  const raw = String(text ?? ''), toks = scan(raw).map(t => readNumber(t, raw)).filter(t => !t.percent && !t.name);
  const base = { raw, amount: null, unit: '', doses: [], why: null, at: toks[0]?.start ?? null, end: toks[0]?.end ?? null };
  const unclear = (why, t) => ({ ...base, status: 'unclear', why, at: t?.start ?? base.at, end: t?.end ?? base.end });
  const ranged = toks.filter(t => t.rangeStart || t.rangeEnd);
  if (range === 'low' && ranged.length) {
    const lo = toks.find(t => t.rangeStart);
    if (lo && lo.value > 0 && DOSE_UNITS.includes(lo.unit)) return { ...base, status: 'ok', amount: lo.value, unit: lo.unit, doses: [{ amount: lo.value, unit: lo.unit }], at: lo.start, end: lo.end };
  }
  const bad = toks.find(t => t.why);
  if (bad) return unclear(bad.why, bad);
  if (ranged.length) return unclear('it gives a range, not one amount', ranged[0]);
  if (toks.some(t => t.times)) return unclear('it multiplies two numbers, so the amount per serving is not clear', toks.find(t => t.times));
  const doses = toks.filter(t => DOSE_UNITS.includes(t.unit)), counts = toks.filter(t => t.unit === 'count' || t.unit === 'ml'), bare = toks.filter(t => !t.unit);
  const zero = [...doses, ...bare].find(t => !(t.value > 0));
  if (zero) return unclear(`the amount reads as ${zero.raw}`, zero);
  if (doses.length) {
    if (counts.some(t => t.unit === 'count' && t.value !== 1)) return unclear('it gives a number of tablets or capsules as well as an amount', counts[0]);
    const d = doses[0];
    return { ...base, status: 'ok', amount: d.value, unit: d.unit, doses: doses.map(x => ({ amount: x.value, unit: x.unit })), at: d.start, end: d.end };
  }
  if (bare.length && !counts.length) {
    if (bare.length > 1) return unclear('it has more than one number and no unit', bare[0]);
    if (needUnit) return unclear('it has no unit (mg, µg or IU)', bare[0]);
    if (unit) return { ...base, status: 'ok', amount: bare[0].value, unit, doses: [{ amount: bare[0].value, unit }], bare: true, at: bare[0].start, end: bare[0].end };
  }
  // "1/2 tablet", "2 capsules", "5 ml": a count or a volume, not an amount of the nutrient.
  if (counts.length === 1 && !bare.length && counts[0].value > 0) return { ...base, status: 'count', amount: counts[0].value, unit: counts[0].raw.replace(/^[\d\s.,/½¼¾⅓⅔⅛]+/, ''), at: counts[0].start, end: counts[0].end };
  return { ...base, status: 'missing' };
}

/**
 * Several amounts for one ingredient ("Vitamin D3 25 µg (1,000 IU)"): fine when they agree once converted with the
 * caller's ingredient-specific converter conv(amount, unit) → number|null. Amounts it cannot convert are left out.
 * When the convertible ones disagree, the ingredient is "unclear": the app does not pick one.
 */
export function settle(q, conv) {
  if (q?.status !== 'ok' || (q.doses || []).length < 2) return q;
  const vals = q.doses.map(d => ({ d, v: conv(d.amount, d.unit) })).filter(x => x.v != null && x.v > 0);
  if (!vals.length) return q;
  if (!vals.every(x => Math.abs(x.v - vals[0].v) <= AGREE * vals[0].v)) {
    return { ...q, status: 'unclear', amount: null, unit: '', why: `it gives amounts that do not match (${q.doses.map(d => `${d.amount.toLocaleString('en')} ${d.unit}`).join(' and ')})` };
  }
  return { ...q, amount: vals[0].d.amount, unit: vals[0].d.unit };
}
