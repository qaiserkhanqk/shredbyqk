// A private report per blood collection, on screen and as a PDF (QK one-phone brief §4, 22 Dec 2026).
// Synthetic reports only. node tests/bloodreport.test.mjs   (TZ=Asia/Dubai or Asia/Karachi: both must pass)
import * as B from '../js/bloods.js';
import * as I from '../js/bloodimport.js';
import * as R from '../js/bloodreport.js';
import { pdfLines } from '../js/pdftext.js';
import { PK_REPORT, UAE_REPORT } from './fixtures/synthetic-reports.mjs';
import { uae25 } from './fixtures/lab-reports.mjs';

let pass = 0, fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else { fail++; console.log('FAIL', n, info === '' ? '' : JSON.stringify(info).slice(0, 500)); } };
const now = new Date('2026-12-22T10:00:00+04:00').getTime();
// 26 Dec 2026 (launch audit E01), changed on purpose: a report with no readable name now needs her own "these are my
// results" (ownerSaid) before it saves; these cases are her own reports, so they answer it. The refusal is tested in
// tests/lf-bloods-owner.test.mjs.
const save = (S, lines, at = now) => { const d = I.draftFrom(lines, { now: at }); d.memberOk = true; d.ownerSaid = true; for (const c of d.collections) for (const r of c.rows) r.ok = true; return I.applySave(S, d, { now: at }); };
const state = () => ({ profile: { name: 'Test Patient Alpha', sex: 'male' }, longevity: { bloods: [] } });
const BANNED = /\b(accurate|validated|diagnose[sd]?|treat(s|ed|ment)?|cure[sd]?|unlock|elevate|revolutionise|game-changer|healthy|normal)\b/i;

/* ---- 1. First report, no history ---- */
{
  const S = state(); save(S, PK_REPORT);
  const cols = R.collections(S.longevity.bloods), m = R.reportModel(S, undefined, { now });
  check('one collection listed', cols.length === 1 && cols[0].date === '2026-12-12' && cols[0].time === '08:15' && cols[0].n === 9, cols);
  check('head: date, time, source, sample type', m.head.dateWords === '12 December 2026' && m.head.time === '08:15' && /lab report you added/i.test(m.head.source) && m.head.specimen === 'Serum', m.head);
  check('first report: says there is nothing to compare with', /first report/.test(m.history) && m.rows.every(r => r.previous === null && r.direction === null), m.history);
  const g = m.rows.find(r => r.id === 'glucose');
  check('units as printed (mg/dL), with the lab range as printed', g.value === '92 mg/dL' && g.labRange === '70 to 99 mg/dL' && g.where === 'within', g);
  check('one-sided ranges read in plain words', m.rows.find(r => r.id === 'hdl').labRange === '40 and above mg/dL' || /40/.test(m.rows.find(r => r.id === 'hdl').labRange), m.rows.find(r => r.id === 'hdl').labRange);
  const vd = m.rows.find(r => r.id === 'vitd');
  check('a result below the lab range is listed first and named as below', vd.where === 'below' && m.rows[0].id === 'vitd', m.rows.map(r => [r.id, r.where]));
  check('exactly one next step', typeof m.next.label === 'string' && m.next.id === 'ask-doctor', m.next);
  check('questions are built from the facts and ask, never answer', m.questions.length >= 1 && m.questions.length <= 6 && /My Vitamin D \(25-OH\) was 22 ng\/mL on 12 December 2026, below the lab's range of 30 to 100 ng\/mL/.test(m.questions[0]) && m.questions.every(q => /\?$/.test(q)), m.questions);
  check('a missing test is never implied to be fine', m.notes.some(n => /not listed was not on this report; nothing is said about it/.test(n)) && !m.rows.some(r => r.id === 'k'));
  check('the unrecognised line has a home under Other results', m.other.length === 1 && /Widal/.test(m.other[0].text), m.other);
  check('counts add up', m.counts.total === 9 && m.counts.within + m.counts.outside + m.counts.review + m.counts.urgent + m.counts.noRange === 9, m.counts);
  const html = R.reportHTML(m);
  check('screen: one next step, groups, questions, other results', /id="brNext"/.test(html) && /id="brAsk"/.test(html) && /id="brOther"/.test(html) && (html.match(/class="br-next"/g) || []).length === 1);
  check('screen: each row carries a full sentence for screen readers', /aria-label="Fasting glucose: 92 mg\/dL\. Lab range 70 to 99 mg\/dL, inside your lab&#39;s range\. No earlier result\."/.test(html), (html.match(/aria-label="Fasting[^"]*"/) || [''])[0]);
  check('wording: none of the words the app must not use', !BANNED.test(html.replace(/not a diagnosis/gi, '').replace(/<[^>]+>/g, ' ')), (html.replace(/not a diagnosis/gi, '').replace(/<[^>]+>/g, ' ').match(BANNED) || [''])[0]);
}

/* ---- 2. A second report: comparable history and direction, never "better" or "worse" ---- */
{
  const S = state();
  save(S, ['Collected: 01/06/2026', 'HbA1c 5.9 % 4.0 - 5.6', 'LDL Cholesterol 3.6 mmol/L < 3.4', 'Fasting glucose 5.2 mmol/L 3.9 - 5.5']);
  save(S, ['Collected: 01/12/2026', 'HbA1c 5.5 % 4.0 - 5.6', 'LDL Cholesterol 139 mg/dL < 130', 'Fasting glucose 5.2 mmol/L 3.9 - 5.5', 'Ferritin < 5 ug/L 30 - 400']);
  const cols = R.collections(S.longevity.bloods), m = R.reportModel(S, cols[0].key, { now }), old = R.reportModel(S, cols[1].key, { now });
  check('two collections, newest first', cols.length === 2 && cols[0].date === '2026-12-01' && cols[1].date === '2026-06-01');
  const a = m.rows.find(r => r.id === 'hba1c'), l = m.rows.find(r => r.id === 'ldl'), gl = m.rows.find(r => r.id === 'glucose'), f = m.rows.find(r => r.id === 'ferritin');
  check('HbA1c: earlier value and "down"', a.previous?.value === '5.9 %' && a.previous.date === '2026-06-01' && a.direction === 'down', a);
  check('LDL: earlier value converted into this report\'s unit before comparing', l.value === '139 mg/dL' && /^139(\.\d)? mg\/dL$/.test(l.previous.value) && l.direction === 'same', l);
  check('glucose unchanged: "about the same"', gl.direction === 'same');
  check('a result with a "<" sign keeps the sign and has no direction', f.value === '< 5 µg/L' && f.q === '<' && f.direction === null, f);
  check('the earlier report is not changed by the newer one', old.rows.find(r => r.id === 'hba1c').previous === null && old.head.date === '2026-06-01');
  check('history line counts comparable results', /3 of 4 results have an earlier result/.test(m.history), m.history);
  const words = JSON.stringify(m) + R.reportHTML(m);
  check('direction is never called better, worse, improved or worsened', !/\b(better|worse|improv|worsen|good news|bad news)/i.test(words));
  check('a direction question is offered', m.questions.some(q => /went down from 5\.9 % \(1 June 2026\) to 5\.5 %/.test(q)), m.questions);
}

/* ---- 3. Only real results: no range, conflicts, corrections, removed, demo, unconfirmed ---- */
{
  const S = state(), at = new Date('2026-12-05T12:00').getTime();
  const E = (id, v, unit, x = {}) => ({ ...B.readResult({ id, value: String(v), unit, at }).entry, via: 'typed', draw: 'dX', drawDate: '2026-12-05', ...x });
  S.longevity.bloods = [E('glucose', 4.6, 'mmol/L'), E('glucose', 6.5, 'mmol/L'), E('tsh', 2.1, 'mIU/L'), E('ldl', 3.0, 'mmol/L', { demo: true }), E('hdl', 1.2, 'mmol/L', { deletedAt: 5 }), E('tg', 1.4, 'mmol/L', { superseded: 5 }), E('chol', 4.9, 'mmol/L', { confirmed: false }), E('k', 7.2, 'mmol/L')];
  const m = R.reportModel(S, undefined, { now });
  check('only real results are rows', m.rows.map(r => r.id).sort().join() === 'k,tsh', m.rows.map(r => r.id));
  check('conflict: listed as not settled, in no row, and it is the next step after urgent', m.unresolved.some(u => u.kind === 'conflict' && /4\.6 mmol\/L and 6\.5 mmol\/L/.test(u.text)) && m.counts.conflicts === 1, m.unresolved);
  check('urgent result leads: the next step is to contact a doctor today', m.next.id === 'urgent' && /today/.test(m.next.why) && m.rows[0].id === 'k', m.next);
  check('no lab range: not compared, never "inside the range"', m.rows.find(r => r.id === 'tsh').where === null && m.rows.find(r => r.id === 'tsh').level === 'no-range' && m.unresolved.some(u => u.kind === 'no-range' && /TSH/.test(u.text)));
  S.longevity.bloods = S.longevity.bloods.filter(e => e.id !== 'k');
  check('without the urgent result the conflict is the next step', R.reportModel(S, undefined, { now }).next.id === 'resolve-conflict');
  S.longevity.bloods = [E('glucose', 4.6, 'mmol/L'), E('glucose', 6.5, 'mmol/L')];
  const only = R.reportModel(S, undefined, { now });
  check('a collection holding only a conflict still has a report that says so', only && only.rows.length === 0 && only.unresolved.length === 1 && only.next.id === 'resolve-conflict', only);
  check('nothing on file → no report', R.reportModel({ longevity: { bloods: [] } }, undefined, { now }) === null && R.reportHTML(null) === '');
}

/* ---- 4. The PDF: made on the phone, readable back, paginated, nothing split ---- */
{
  const S = state(); save(S, UAE_REPORT.map(l => l.replace('Test Patient Beta', 'Test Patient Alpha')));
  const m = R.reportModel(S, undefined, { now }), pdf = R.reportPDF(m), src = Buffer.from(pdf.bytes).toString('latin1');
  check('is a PDF with a name carrying the sample date', src.startsWith('%PDF-1.4') && src.trimEnd().endsWith('%%EOF') && pdf.name === 'blood-report-2026-12-10.pdf', pdf.name);
  const xref = +src.match(/startxref\n(\d+)/)[1], offs = [...src.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map(x => +x[1]);
  check('every object offset in the table points at its object', src.slice(xref, xref + 4) === 'xref' && offs.length > 5 && offs.every((o, i) => src.slice(o, o + `${i + 1} 0 obj`.length) === `${i + 1} 0 obj`), offs.slice(0, 4));
  const back = await pdfLines(pdf.bytes), text = back.lines.join('\n');
  check('read back with the app\'s own PDF reader: every result with its value', back.pages === pdf.pages && m.rows.every(r => text.includes(R.pdfSafe(r.name)) && text.includes(R.pdfSafe(r.value))), m.rows.filter(r => !text.includes(R.pdfSafe(r.value))).map(r => r.value));
  check('PDF: next step, questions and the not-a-diagnosis line are in it', /Next step:/.test(text) && /Questions for your doctor/.test(text) && /not a diagnosis/.test(text));
  check('PDF: symbols a standard font cannot draw are spelt out, none lost as "?"', !/\?{1}\s*g\/L|µ\?/.test(text) && R.pdfSafe('×10⁹/L ≥ 5 – 7 µg/L') === '×10^9/L >= 5 - 7 µg/L', R.pdfSafe('×10⁹/L ≥ 5 – 7 µg/L'));
  // A long report: many pages, every one numbered, no row cut in two.
  const L = state(); save(L, uae25({ collected: '12/11/2026 08:15', received: '12/11/2026 10:02', reported: '13/11/2026 16:40' }));
  const lm = R.reportModel(L, undefined, { now }), lp = R.reportPDF(lm), ls = Buffer.from(lp.bytes).toString('latin1');
  check('long report: more than 50 results over several pages', lm.rows.length > 50 && lp.pages >= 4, [lm.rows.length, lp.pages]);
  const streams = [...ls.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map(x => x[1]);
  check('every page says "Page X of N" and the sample date', streams.length === lp.pages && streams.every((s, i) => s.includes(`(Page ${i + 1} of ${lp.pages})`) && s.includes('12 November 2026')));
  const ys = streams.map(s => [...s.matchAll(/1 0 0 1 [\d.]+ ([\d.]+) Tm/g)].map(x => +x[1]));
  check('nothing is drawn outside the page or under the footer', ys.every(p => p.every(y => y >= 20 && y <= 595)));
  // The last three operations on a page are its header and footer. The one before them must never be a result's name
  // or value (bold 10.5): that would leave the name at the foot of one page and its range on the next.
  check('a result\'s name and its range line are always on the same page', streams.every(s => { const ops = s.split('\n').filter(l => l.startsWith('BT ')); return ops.length > 4 && !/^BT \/F2 10\.5 Tf/.test(ops[ops.length - 4]); }));
  check('every result row has its range line straight after it', streams.every(s => { const ops = s.split('\n').filter(l => l.startsWith('BT ')); return ops.every((o, i) => !/^BT \/F2 10\.5 Tf/.test(o) || /^BT \/F2 10\.5 Tf/.test(ops[i + 1]) || /^BT \/F1 9 Tf/.test(ops[i + 1])); }));
  const un = t => t.replace(/\\(.)/g, '$1');
  check('text lines fit the page width', streams.every(s => [...s.matchAll(/\/(F1|F2) ([\d.]+) Tf [\d. g]+ 1 0 0 1 ([\d.]+) [\d.]+ Tm \(((?:\\.|[^\\)])*)\) Tj/g)].every(x => +x[3] + R.textWidth(un(x[4]), +x[2], x[1] === 'F2') <= 419.53 - 32 + 0.5)));
  check('a name in a script the PDF font cannot draw is left out, not printed as question marks', !/For: \?/.test(Buffer.from(R.reportPDF({ ...m, head: { ...m.head, member: 'قیصر' } }).bytes).toString('latin1')));
}

/* ---- 5. Detailed sharing is a separate explicit step with a recipient preview; nothing is sent here ---- */
{
  const S = state(); save(S, PK_REPORT); const m = R.reportModel(S, undefined, { now });
  check('no explicit action → refused', R.sharePlan(m).ok === false && R.sharePlan(m).why === 'needs-explicit-action');
  check('explicit but no recipient → refused', R.sharePlan(m, { explicit: true }).why === 'needs-recipient' && R.sharePlan(m, { explicit: 'yes', recipient: 'Dr Test' }).ok === false);
  const p = R.sharePlan(m, { explicit: true, recipient: 'Dr Test (synthetic)' });
  check('with both: a preview of exactly what the file holds; not sent', p.ok && p.sent === false && p.lines.length === 9 && p.recipient === 'Dr Test (synthetic)' && p.excludes.some(x => /DNA, mood, cycle/.test(x)), p);
  const log = R.shareLogEntry(m, p, now);
  check('the share log keeps who and when, never a value', !/92|5\.4|mg\/dL/.test(JSON.stringify({ ...log, at: 0, collection: '' })) && Object.keys(log).sort().join() === 'at,collection,date,how,recipient,results' && log.recipient === 'Dr Test (synthetic)' && log.results === 9, log);
}

console.log(`bloodreport: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
