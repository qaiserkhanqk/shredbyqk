// The food diary as a CSV file (js/foodexport.js). 22 Dec 2026, five-star roadmap: nutrition.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/foodexport.test.mjs
import { diaryCSV, diaryFileName, DIARY_COLUMNS, DIARY_NOTE } from '../js/foodexport.js';
import { DISH, ING, estimateDish } from '../js/nutrition.js';
import { entryMicros } from '../js/micros.js';
let fails = 0, n = 0;
const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };
const at = (y, mo, d, h, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const roti = (() => { const opts = { servings: 2, style: 'home' }, e = estimateDish(DISH.roti, opts); return { id: 'a', at: at(2026, 12, 21, 8, 5), meal: 'Breakfast', source: 'search', ref: { t: 'dish', id: 'roti' }, opts, name: DISH.roti.name, label: '2 roti', kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fibre: e.fibre, low: e.low, high: e.high }; })();
const tea = { id: 'b', at: at(2026, 12, 21, 16, 30), meal: 'Snack', source: 'voice', ref: { t: 'indb', id: 'ASC001' }, opts: { servings: 1 }, name: 'Hot tea (Garam Chai)', label: '1 × tea cup', kcal: 34, protein: 0.8, carbs: 5.5, fat: 1.1, low: 30, high: 40 };
const packet = { id: 'c', at: at(2026, 12, 22, 0, 10), meal: 'Snack', source: 'barcode', ref: { t: 'bc', id: '1' }, opts: {}, name: 'Biscuits, "family" pack', label: '1 pack', kcal: 150, protein: null, carbs: 20, fat: 7, unknown: ['protein'] };
const log = [packet, roti, tea,
  { ...roti, id: 'd', deleted: true }, { ...roti, id: 'e', draft: true }, { ...roti, id: 'f', status: 'unconfirmed' }, { ...roti, id: 'g', demo: true },
  { ...tea, id: 'h', at: at(2026, 12, 20, 9), name: '=HYPERLINK("http://x","tap")', kcal: undefined, protein: undefined, carbs: undefined, fat: undefined, low: undefined, high: undefined }];
const r = diaryCSV(log), lines = r.csv.trimEnd().split('\n'), cols = lines[0].split(',');
// A small CSV reader for the checks (quoted cells, doubled quotes).
const parse = line => { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };
const row = i => Object.fromEntries(parse(lines[i]).map((v, j) => [cols[j], v]));

check('header: the fixed columns, then one per nutrient with its unit', cols.join(',') === DIARY_COLUMNS.join(',') && cols.slice(0, 13).join(',') === 'date,time,meal,food,amount,kcal,kcal_low,kcal_high,protein_g,carbs_g,fat_g,fibre_g,logged_by' && cols.includes('iron_mg') && cols.includes('vitamin_B12_mcg') && cols.includes('vitamin_C_mg_before_cooking') && cols.includes('vitamin_B1_mg_before_cooking') && cols.includes('folate_mcg_before_cooking') && cols.includes('vitamin_D_mcg') && cols.length === 13 + 19, cols);
check('every nutrient has a named column', cols.slice(13).every(c => /^[a-z]+(_[A-Z]\d*)?_(mg|mcg)(_before_cooking)?$/.test(c)), cols.slice(13));
check('no sodium column', !cols.some(c => /sodium|^na_/.test(c)));
check('only foods that count as eaten: 4 rows from 8 entries', r.rows === 4 && lines.length === 5, r.rows);
check('oldest first', row(1).date === '2026-12-20' && row(2).time === '08:05' && row(3).time === '16:30' && row(4).date === '2026-12-22');
check('dates and times are the phone\'s own clock (00:10 stays on the 22nd)', row(4).date === '2026-12-22' && row(4).time === '00:10');
check('every row has the same number of cells as the header', lines.slice(1).every(l => parse(l).length === cols.length));
{ const x = row(2);
  check('a dish row: its name, meal, amount, calories and macros', x.food === DISH.roti.name && x.meal === 'Breakfast' && x.amount === '2 roti' && x.kcal === String(Math.round(roti.kcal)) && x.protein_g === String(Math.round(roti.protein * 10) / 10) && x.logged_by === 'search', x);
  check('…and the vitamins and minerals js/micros.js reads for it', x.iron_mg === String(Math.round(entryMicros(roti).n.fe * 100) / 100) && x.calcium_mg !== '' && x.vitamin_B12_mcg === '0', [x.iron_mg, x.vitamin_B12_mcg]); }
{ const x = row(3);
  check('a databank recipe: macros filled, every vitamin and mineral cell empty', x.kcal === '34' && x.protein_g === '0.8' && cols.slice(13).every(c => x[c] === ''), x);
  check('fibre the app does not have is empty, not 0', x.fibre_g === ''); }
{ const x = row(4);
  check('a packaged food with no protein on its label: the protein cell is empty', x.protein_g === '' && x.carbs_g === '20' && x.kcal === '150', x);
  check('commas and quotes in a name are quoted correctly', x.food === 'Biscuits, "family" pack' && lines[4].includes('"Biscuits, ""family"" pack"')); }
{ const x = row(1);
  check('an entry with no calorie data: empty cells, never 0', x.kcal === '' && x.protein_g === '' && x.kcal_low === '');
  check('a name that looks like a formula is made plain text', x.food.startsWith("'=HYPERLINK") && !/^,*=/.test(lines[1].split(',')[3])); }
check('summary: rows, days and the range', r.days === 3 && r.from === '2026-12-20' && r.to === '2026-12-22');
check('file name carries the range', diaryFileName(r) === 'shred-food-diary-2026-12-20-to-2026-12-22.csv' && diaryFileName(diaryCSV([])) === 'shred-food-diary.csv');
check('a range: only entries inside it', diaryCSV(log, { from: at(2026, 12, 21, 0), to: at(2026, 12, 21, 23, 59) }).rows === 2);
check('an empty diary is just the header', diaryCSV([]).csv === DIARY_COLUMNS.join(',') + '\n' && diaryCSV(null).rows === 0);
check('fibreOf fills fibre for older entries', diaryCSV([tea], { fibreOf: () => 0.4 }).csv.split('\n')[1].split(',')[11] === '0.4');
check('a negative number is not mistaken for a formula', diaryCSV([{ ...tea, name: '-5', label: '-5' }]).csv.split('\n')[1].split(',')[3] === '-5' && diaryCSV([{ ...tea, name: '-cmd' }]).csv.split('\n')[1].split(',')[3] === "'-cmd");
check('the note says what an empty cell means and that nothing is sent', /never zero/.test(DIARY_NOTE) && /nothing is sent/.test(DIARY_NOTE) && !/accura|validat|diagnos/i.test(DIARY_NOTE));
check('an ingredient row is read too', (x => x.split(',')[13] === '3.26')(diaryCSV([{ id: 'i', at: at(2026, 12, 1, 9), meal: 'Lunch', ref: { t: 'ing', id: 'masoor' }, opts: { grams: 50 }, name: ING.masoor[0].replace(/,/g, ''), label: '50 g', kcal: ING.masoor[1] / 2, protein: 12, carbs: 30, fat: 0.5 }]).csv.split('\n')[1]));
console.log(fails ? `foodexport: ${fails} of ${n} FAILED` : `foodexport: all ${n} pass`);
process.exitCode = fails ? 1 : 0;
