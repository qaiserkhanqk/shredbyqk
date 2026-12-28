// Share a week, four weeks or a family history as a PDF (js/share-report.js). Run: node tests/share-report.test.mjs
import { readFileSync } from 'node:fs';
import * as R from '../js/share-report.js';
import * as F from '../js/family.js';
import { buildReport, lastWeekStart } from '../js/report.js';
import { weekStart } from '../js/leaderboard.js';
let fails = 0;
const check = (n, ok, d = "") => { if (!ok) fails++; console.log(`${ok ? "ok  " : "FAIL"} ${n}${ok || d === "" ? "" : ` (${typeof d === "string" ? d : JSON.stringify(d)})`}`); };
const src = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const text = m => m.sections.flatMap(s => [s.title, ...R.linesOf(s)]).join('\n');
const pdfText = p => Buffer.from(p.bytes).toString('latin1');
const shown = p => [...pdfText(p).matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map(m => m[1].replace(/\\(.)/g, '$1')).join(' ').replace(/\s+/g, ' ');
const now = new Date(2026, 11, 27, 12).getTime(), lw = lastWeekStart(now);
const base = () => ({ profile: { name: 'Sam Test', age: 34, weightKg: 80, heightCm: 178, sex: 'male', goal: 'fit' }, sessions: [], classes: [], calm: [], readiness: [], scans: [], food: { log: [], weights: [], water: {}, steps: {} }, plan: { days: [] }, prog: {} });

/* the week */
const empty = buildReport(base(), lw, { now }), m = R.weekModel([empty], { name: 'Sam Test', now });
check('a week with nothing logged still makes a page', !!m && m.title === 'Week in review');
check('gaps are words, never zero', /Weight lifted: Nothing logged/.test(text(m)) && /Average night: Nothing logged/.test(text(m)) && !/: 0\b/.test(text(m)), text(m));
const off = R.startOff(m);
check('mood starts left out, the rest starts in', off.has('mood') && off.size === 1);
check('mood is not in the file by default', !/Mood|Stress|Calm/.test(shown(R.modelPDF(R.chosen(m, off)))));
check('mood goes in when ticked', /Mood and stress/.test(shown(R.modelPDF(R.chosen(m, new Set())))));
check('cycle, bloods, genes and rehab are never offered', !/cycle|blood|gene|rehab|period/i.test(text(m)));
check('nothing is made with every section left out', R.chosen(m, new Set(['training', 'scores', 'sleep', 'food', 'mood'])) === null);
const full = { ...empty, training: { ...empty.training, days: 3, planned: 4, kg: 12345.6, sets: 40, form: 82 }, running: { runs: 1, km: 5.2 }, mind: { ...empty.mind, sleepH: 7.25, checkDays: 5, moodDays: 2, mood: 4, stress: 2, calm: 1 } };
const fm = R.weekModel([full], { now });
check('figures match the review', /Days trained: 3 of 4 planned/.test(text(fm)) && /Weight lifted: 12,346 kg/.test(text(fm)) && /Running: 1 run, 5.2 km/.test(text(fm)) && /Clean form: 82%/.test(text(fm)), text(fm));
{ const p = R.modelPDF(fm), s = shown(p);
  check('every previewed line is in the PDF', fm.sections.every(x => s.includes(x.title) && x.rows.every(([l, v]) => s.includes(l) && (!v || s.includes(v)))) && fm.notes.every(n => s.includes(n)), s);
  check('one page', p.pages === 1); }

/* four weeks */
const weeks = [lw]; while (weeks.length < R.WEEKS) weeks.push(weekStart(weeks.at(-1) - 3 * 864e5));
check('four different Mondays', new Set(weeks).size === 4 && weeks.every(w => new Date(w).getDay() === 1 && new Date(w).getHours() === 0));
const mm = R.weekModel([full, ...weeks.slice(1).map(w => buildReport(base(), w, { now }))], { now });
check('four weeks: an empty week is its own gap line, never averaged in', mm.title === '4 weeks in review' && (text(mm).match(/Week of [^:]+: Nothing logged/g) || []).length >= 9 && /Week of 14 Dec: 3 of 4 planned/.test(text(mm)), text(mm));
{ const p = R.modelPDF(mm); check('four weeks: whole text in the PDF', mm.sections.every(x => x.rows.every(([l, v]) => shown(p).includes(l) && (!v || shown(p).includes(v)))) && p.pages <= 3, p.pages); }

/* the PDF itself */
{ const p = R.modelPDF(fm), s = pdfText(p), at = +s.match(/startxref\n(\d+)/)[1], offs = [...s.slice(at).matchAll(/^(\d{10}) 00000 n/gm)].map(x => +x[1]);
  check('valid PDF shape: header, xref offsets, end', s.startsWith('%PDF-1.4') && s.slice(at, at + 4) === 'xref' && offs.every((o, i) => s.startsWith(`${i + 1} 0 obj`, o)) && s.trimEnd().endsWith('%%EOF')); 
  check('stream lengths are right', [...s.matchAll(/<< \/Length (\d+) >>\nstream\n/g)].every(x => s.startsWith('\nendstream', x.index + x[0].length + +x[1]))); }
check('a name the font cannot draw is left out, not printed as ????', R.nameSection('قیصر') === null && R.nameSection('  ') === null && R.nameSection('José (Sam)').rows[0][0] === 'José (Sam)');

/* family */
const S = { profile: { age: 40 } };
F.save(S, 'reported', [{ k: 'diabetes', who: 'mother', type: 'type2', name: 'Ayesha', note: 'private words' }, { k: 'heart', who: 'grandparent', side: 'paternal', ageAt: 'before50', sex: 'male' }], { kept: true });
const h = F.history(S), groups = F.CONDITIONS.map(c => ({ id: c.k, title: c.label, lines: h.rows.filter(r => r.k === c.k).map(r => F.describe(r).replace(`: ${c.label}`, '') + (r.sex ? `, ${r.sex}` : '')) }));
const fam = R.familyModel(groups, { name: 'Sam Test', now }), fs = shown(R.modelPDF(fam));
check('family: relation and condition only', /Diabetes Mother \(Type 2\)/.test(fs) && /Grandparent, father's side, before 50, male/.test(fs), fs);
check('family: never a relative\'s name or a note', !/Ayesha|private words/.test(fs));
check('family: only what was entered', fam.sections.length === 3);
check('family: says it is what the member reported', /This is what I reported myself/.test(fs));
check('family: one page', R.modelPDF(fam).pages === 1);
{ const many = R.familyModel(F.CONDITIONS.map(c => ({ id: c.k, title: c.label, lines: ['Mother', 'Father', 'Sister', 'Grandparent, mother\'s side'] })), { now });
  check('family: every condition with four relatives still fits one page', R.modelPDF(many).pages === 1, R.modelPDF(many).pages); }
check('family: nothing entered, no page', R.familyModel([], { now }) === null);

/* the screens */
const ui = src('js/share-report-ui.js'), rep = src('js/report-ui.js'), famUi = src('js/family-ui.js');
check('the app sends nothing itself: only the share sheet or a saved file', /navigator\.share\(/.test(ui) && !/fetch\(|XMLHttpRequest|sendBeacon|\bpost\(/.test(ui + src('js/share-report.js')));
check('both screens use the one preview', [rep, famUi].every(s => /panelHTML\(/.test(s) && /sharePDF\(/.test(s)));
check('typed text is escaped in the preview', (ui.match(/\$\{esc\(/g) || []).length >= 8);
check('no banned words', !/\b(accurate|validated|diagnos|treat|cure|unlock|elevate|revolutioni|game-changer)/i.test([m, mm, fam].map(x => text(x) + x.notes.join(' ')).join(' ')));
process.exit(fails ? 1 : 0);
