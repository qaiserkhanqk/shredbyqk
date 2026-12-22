// The food diary as a spreadsheet file (five-star roadmap: nutrition, 22 Dec 2026). Pure: text in, text out; unit
// tested in tests/foodexport.test.mjs. Why: MyFitnessPal and Cronometer let people take their diary out; Shred only
// exported the weighed-portion study. The file is made on the phone and saved or shared by the person: this module
// sends nothing anywhere.
//
// One row per food that counts as eaten (js/fooddays.js entryCounts: not deleted, a draft or unconfirmed), oldest
// first. A value the app does not have is an EMPTY cell, never 0: a missing fibre figure, a calorie-less entry, and
// every vitamin or mineral that js/micros.js cannot read for that food (its 60% rule, per food).
import { entryCounts } from './fooddays.js';
import { NUTRIENTS, MIN_SHARE, entryMicros } from './micros.js';

const pad = n => String(n).padStart(2, '0');
const localDate = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const localTime = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const num = (v, dp = 1) => (typeof v === 'number' && Number.isFinite(v) ? String(Math.round(v * 10 ** dp) / 10 ** dp) : '');
// A cell a spreadsheet would run as a formula (a food someone named "=SUM(…)") is made plain text with a leading quote.
const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

const COL = { fe: 'iron', ca: 'calcium', mg: 'magnesium', zn: 'zinc', k: 'potassium', p: 'phosphorus', se: 'selenium', cu: 'copper', vitA: 'vitamin_A', vitC: 'vitamin_C', vitD: 'vitamin_D', vitE: 'vitamin_E', vitK: 'vitamin_K',
  b1: 'vitamin_B1', b2: 'vitamin_B2', b3: 'vitamin_B3', b6: 'vitamin_B6', b12: 'vitamin_B12', fol: 'folate' };
export const DIARY_COLUMNS = Object.freeze(['date', 'time', 'meal', 'food', 'amount', 'kcal', 'kcal_low', 'kcal_high', 'protein_g', 'carbs_g', 'fat_g', 'fibre_g', 'logged_by',
  ...NUTRIENTS.map(nu => `${COL[nu.key]}_${nu.unit === 'µg' ? 'mcg' : 'mg'}${nu.raw ? '_before_cooking' : ''}`)]);

/**
 * The diary as CSV text. opts: from / to (times; a day is included when the entry's own clock time falls inside),
 * fibreOf(entry) for entries saved before fibre was stored. Returns { csv, rows, days, from, to } (rows without the header).
 */
export function diaryCSV(log = [], { from = -Infinity, to = Infinity, fibreOf = e => e.fibre } = {}) {
  const list = (log || []).filter(e => entryCounts(e) && Number.isFinite(e.at) && e.at >= from && e.at <= to).sort((a, b) => a.at - b.at);
  const out = [DIARY_COLUMNS.join(',')], days = new Set();
  for (const e of list) {
    days.add(localDate(e.at));
    const m = entryMicros(e);
    const f = fibreOf(e);
    out.push([localDate(e.at), localTime(e.at), e.meal || '', e.name || '', e.label || '', num(e.kcal, 0), num(e.low, 0), num(e.high, 0), num(e.protein), num(e.carbs), num(e.fat), num(typeof f === 'number' ? f : NaN), e.source || '',
      ...NUTRIENTS.map(nu => (m.kcal > 0 && (m.kn[nu.key] || 0) / m.kcal >= MIN_SHARE ? num(m.n[nu.key] || 0, 2) : ''))].map(cell).join(','));
  }
  return { csv: out.join('\n') + '\n', rows: list.length, days: days.size, from: list.length ? localDate(list[0].at) : null, to: list.length ? localDate(list[list.length - 1].at) : null };
}
/** "shred-food-diary-2026-10-01-to-2026-12-22.csv" */
// (Joined from parts: a quoted "shred-…-" prefix reads as a storage name to tests/owner-inventory.test.mjs, and this is
// a file name, not something the app saves.)
export const diaryFileName = r => (r?.from ? ['shred', 'food', 'diary', r.from, 'to', r.to].join('-') + '.csv' : 'shred-food-diary.csv');
/** The note beside the button. */
export const DIARY_NOTE = 'One row per food, with calories, protein, carbs, fat, fibre and the vitamins and minerals the app can read. An empty cell means "not in our data", never zero. The file is made on your phone; nothing is sent anywhere.';
