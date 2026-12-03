// Reads a body-weight goal from what someone says or types to Muhammad:
//   "I want to lose 10 kg in 3 weeks" · "get me to 75 kg by 20 January" · "fight on 14 Feb at 70 kg" · "10 kilo kam karna hai 2 mahine mein"
// Returns numbers only; js/goalweight.js decides whether the goal is sensible. Pure, unit tested.
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chay: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10 };
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY = 864e5, KG_PER_LB = 0.45359237;
const num = s => (s == null ? null : NUM[s.toLowerCase()] ?? (isFinite(+s.replace(',', '.')) ? +s.replace(',', '.') : null));
const N = '(\\d+(?:[.,]\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|ek|do|teen|cha?ar|pa+nch|chay|che|saat|aath|nau|das)';
const UNIT = '(kgs?|kilos?|kilograms?|kg\\.|lbs?|pounds?|کلو|किलो)';

/** A date said in words: "20 January", "Jan 20", "20/1", "2027-01-20", "in 3 weeks", "2 mahine mein", "next month". */
export function parseWhen(text, now = Date.now()) {
  const t = String(text).toLowerCase(), today = new Date(now); today.setHours(12, 0, 0, 0);
  let m = t.match(new RegExp(`(?:in|within|next|agle|اگلے)?\\s*${N}\\s*(days?|din|weeks?|wks?|hafte|hafton|hafta|ہفتے|हफ्ते|months?|mahine|mahina|mahino|مہینے|महीने)`, 'i'));
  if (m) { const n = num(m[1]), u = m[2]; const days = /day|din/.test(u) ? n : /week|wk|haft|ہفت|हफ्त/.test(u) ? n * 7 : n * 30.44; return { at: today.getTime() + Math.round(days) * DAY, days: Math.round(days), said: m[0].trim() }; }
  if (/next month|agle mahine/.test(t)) return { at: today.getTime() + 30 * DAY, days: 30, said: 'next month' };
  if (/next week|agle hafte/.test(t)) return { at: today.getTime() + 7 * DAY, days: 7, said: 'next week' };
  const mk = (d, mo, y) => { let x = new Date(y ?? today.getFullYear(), mo, d, 12); if (y == null && x.getTime() < today.getTime() - DAY) x = new Date(today.getFullYear() + 1, mo, d, 12); return x.getDate() === d && x.getMonth() === mo ? x : null; };
  let d = null;
  if ((m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/))) d = mk(+m[3], +m[2] - 1, +m[1]);
  else if ((m = t.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+(\d{4}))?/))) d = mk(+m[1], MONTHS.indexOf(m[2]), m[3] ? +m[3] : null);
  else if ((m = t.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/))) d = mk(+m[2], MONTHS.indexOf(m[1]), m[3] ? +m[3] : null);
  else if ((m = t.match(/\b(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?\b/))) d = mk(+m[1], +m[2] - 1, m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : null); // day/month, as written in the UAE and Pakistan
  if (!d) return null;
  return { at: d.getTime(), days: Math.round((d.getTime() - today.getTime()) / DAY), said: m[0].trim() };
}

/**
 * @returns null when the text is not a weight goal, else
 *   { kind: 'lose'|'gain'|'reach', kg (amount to change, when said), targetKg (when said), when: {at, days}|null, fight: bool }
 */
export function parseGoal(text, { now = Date.now(), currentKg = null } = {}) {
  const t = String(text || '').toLowerCase().replace(/\s+/g, ' ');
  const fight = /\b(fight|bout|weigh[- ]?in|weight cut|cut weight|make weight|weight class|tournament|competition|muqabla|fight camp)\b/.test(t);
  const wants = /\b(lose|drop|shed|cut|reduce|get down|come down|be|reach|get to|get me to|bring me|want to be|weigh|gain|put on|bulk|add|kam|ghata|barha|badha|target|goal)\b|کم|बढ़|कम/.test(t);
  if (!wants && !fight) return null;
  const kgOf = (v, u) => (/lb|pound/.test(u) ? v * KG_PER_LB : v);
  const all = [...t.matchAll(new RegExp(`${N}\\s*${UNIT}`, 'gi'))].map(m => ({ kg: Math.round(kgOf(num(m[1]), m[2]) * 10) / 10, i: m.index, raw: m[0] })).filter(x => x.kg > 0);
  if (!all.length) return null;
  const when = parseWhen(t.replace(new RegExp(`${N}\\s*${UNIT}`, 'gi'), ' '), now);
  const before = i => t.slice(Math.max(0, i - 28), i), after = (i, raw) => t.slice(i + raw.length, i + raw.length + 26);
  let kind = null, kg = null, targetKg = null;
  for (const x of all) {
    const b = before(x.i), a = after(x.i, x.raw);
    if (/(lose|drop|shed|cut|reduce|down by|less|minus)\s*(about|around|another)?\s*$/.test(b) || /^\s*(kam|ghata|down|lighter|less|کم|कम)/.test(a)) { kind = 'lose'; kg = x.kg; }
    else if (/(gain|put on|add|bulk)\s*(about|around|another)?\s*$/.test(b) || /^\s*(barha|badha|heavier|up|more|زیادہ|बढ़)/.test(a)) { kind = 'gain'; kg = x.kg; }
    else if (/(to|at|be|reach|weigh|target|goal|under|below|class|make)\s*(about|around|of)?\s*$/.test(b) || /^\s*(tak|par|pe|weight class|class|limit)/.test(a)) targetKg = x.kg;
    else if (kind == null && targetKg == null) { if (x.kg >= 35) targetKg = x.kg; else { kg = x.kg; kind = /gain|bulk|barha|badha/.test(t) ? 'gain' : 'lose'; } }
  }
  if (targetKg != null && currentKg) { kind = targetKg < currentKg ? 'lose' : targetKg > currentKg ? 'gain' : 'reach'; kg = Math.round(Math.abs(currentKg - targetKg) * 10) / 10; }
  else if (kg != null && currentKg && targetKg == null) targetKg = Math.round((currentKg + (kind === 'gain' ? kg : -kg)) * 10) / 10;
  if (kind == null) kind = targetKg != null ? 'reach' : 'lose';
  return { kind, kg, targetKg, when, fight };
}
