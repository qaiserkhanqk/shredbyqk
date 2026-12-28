// One page to take to a doctor (build 2, item 7; 23 Dec 2026). Made-up results only. Run: node tests/doctor-summary.test.mjs
import * as DS from '../js/doctor-summary.js';
import * as B from '../js/bloods.js';
import { setContext } from '../js/bloods-context.js';
let fails = 0; const ok = (n, c, d = '') => { if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 20, 9).getTime();
const e = (id, value, ago, draw, x = {}) => { const m = B.marker(id), unit = x.unit || m.units[0]; return { id, value, unit, si: B.toSI(m, unit, value), at: NOW - ago * DAY, draw, confirmed: true, via: 'report', ...x, ...(x.lo != null ? { lo: B.toSI(m, unit, x.lo) } : {}), ...(x.hi != null ? { hi: B.toSI(m, unit, x.hi) } : {}) }; };
const S = { profile: { sex: 'female', name: 'Test Member', healthFlags: ['thyroid'] }, longevity: { bloods: [
  e('ferritin', 9, 200, 'a', { lo: 13, hi: 150 }), e('hb', 11.2, 200, 'a', { unit: 'g/dL', lo: 12, hi: 15.5 }), e('vitd', 14, 200, 'a', { unit: 'ng/mL', lo: 30, hi: 100 }), e('tsh', 2.1, 200, 'a', { lo: 0.4, hi: 4 }),
  e('ferritin', 12, 100, 'b', { lo: 13, hi: 150 }), e('hb', 11.8, 100, 'b', { unit: 'g/dL', lo: 12, hi: 15.5 }), e('vitd', 26, 100, 'b', { unit: 'ng/mL', lo: 30, hi: 100 }),
  e('ferritin', 12.1, 5, 'c', { lo: 15, hi: 200 }), e('hb', 12.6, 5, 'c', { unit: 'g/dL', lo: 12, hi: 15.5 }), e('vitd', 41, 5, 'c', { unit: 'ng/mL', lo: 30, hi: 100 }), e('alt', 80, 5, 'c', { hi: 41 }), e('chol', 4.6, 5, 'c'), e('k', 6.9, 5, 'c', { lo: 3.5, hi: 5.1 }),
] } };
setContext(S, 'd:c', { fasted: 'yes', training: 'yes', ill: 'no', biotin: 'no' }, NOW);
const m = DS.summaryModel(S, { now: NOW });
const row = id => [...m.flagged, ...m.within, ...m.noRange].find(r => r.id === id);

ok('no results: no summary', DS.summaryModel({ longevity: { bloods: [] } }, { now: NOW }) === null && DS.summaryHTML(null) === '');
ok('one row per test, from the newest sample of each', m.counts.total === 7 && row('tsh').date === B.dayKey(NOW - 200 * DAY) && row('hb').date === B.dayKey(NOW - 5 * DAY));
ok('outside the lab range first; urgent before the rest', m.flagged[0].id === 'k' && m.flagged.map(r => r.id).sort().join() === 'alt,ferritin,k', m.flagged.map(r => r.id));
ok('each is compared with ITS OWN lab range (ferritin 12.1 against 15 to 200)', row('ferritin').labRange === '15 to 200 µg/L' && row('ferritin').where === 'below');
ok('the value is shown as printed, in the printed unit', row('hb').value === '12.6 g/dL' && row('vitd').value === '41 ng/mL');
ok('two earlier values, newest first', row('vitd').earlier.map(x => x.value).join() === '26 ng/mL,14 ng/mL');
ok('direction is the number only: up, down or about the same', row('vitd').direction === 'up' && row('ferritin').direction === 'about the same' && !/better|worse|improv/i.test(JSON.stringify(m)));
ok('says when the lab range was different on the earlier report', row('ferritin').rangeChanged === true && row('hb').rangeChanged === false && DS.rowLines(row('ferritin')).some(l => /lab range was different then/.test(l)));
ok('inside the range: within list; no range printed: its own list, compared with nothing', m.within.map(r => r.id).sort().join() === 'hb,tsh,vitd' && m.noRange.map(r => r.id).join() === 'chol' && row('chol').where === null);
ok('the urgent line is carried word for word from the existing rule', /Contact a doctor or go to an emergency department today/.test(row('k').levelText));
ok('how the sample was taken is listed, and a hard-training week is noted beside ALT', m.samples[0].context.includes('Hard training in the 7 days before: yes') && row('alt').cautions.some(c => /repeat after an easy week/.test(c)));
ok('samples with no answers say so', DS.summaryHTML(m).includes('Questions about this sample not answered.'));
ok('conditions are left out unless ticked in', m.conditions === null && !/dsCond/.test(DS.summaryHTML(m)) && DS.summaryModel(S, { now: NOW, conditions: true }).conditions.length === 1 && /dsCond/.test(DS.summaryHTML(DS.summaryModel(S, { now: NOW, conditions: true }))));
ok('at most three questions; they ask and never answer', m.questions.length <= 3 && m.questions.every(q => q.endsWith('?')));
ok('no score, no banned words, "not a diagnosis" kept', !/score|accurate|validated|diagnose\b|\bcure|\btreat\b/i.test(JSON.stringify(m)) && m.notes.some(n => /not a diagnosis/.test(n)));
ok('a conflicted test is left out and counted', (() => { const T = { profile: { sex: 'male' }, longevity: { bloods: [e('hb', 14, 5, 'z', { unit: 'g/dL', lo: 13, hi: 17 }), e('hb', 11, 5, 'z', { unit: 'g/dL', lo: 13, hi: 17 }), e('tsh', 2, 5, 'z', { lo: 0.4, hi: 4 })] } }; const x = DS.summaryModel(T, { now: NOW }); return x.open === 1 && x.counts.total === 1; })());
ok('an unconfirmed or deleted result never appears', (() => { const T = { profile: {}, longevity: { bloods: [e('tsh', 2, 5, 'z', { lo: 0.4, hi: 4 }), e('k', 7, 5, 'z', { confirmed: false }), e('na', 110, 5, 'z', { deleted: true })] } }; const x = DS.summaryModel(T, { now: NOW }); return x.counts.total === 1; })());

// The screen
const h = DS.summaryHTML(m);
ok('screen: flagged rows, the within line, samples, questions and the footer', /id="dsFlagged"/.test(h) && /id="dsWithin"/.test(h) && /id="dsSamples"/.test(h) && /id="dsAsk"/.test(h) && /not a diagnosis/.test(h));
ok('screen: text from a report is escaped', (() => { const T = JSON.parse(JSON.stringify(S)); T.profile.name = '<img src=x onerror=1>'; return !/<img/.test(DS.summaryHTML(DS.summaryModel(T, { now: NOW }))); })());

// The PDF: exactly one A4 page, whatever is on file
const pdf = DS.summaryPDF(m), text = new TextDecoder('latin1').decode(pdf.bytes);
ok('PDF: a real PDF with one A4 page', text.startsWith('%PDF-1.4') && text.trimEnd().endsWith('%%EOF') && pdf.pages === 1 && (text.match(/\/Type \/Page /g) || []).length === 1 && /MediaBox \[0 0 595.28 841.89\]/.test(text));
ok('PDF: holds the flagged results, the sample context and the questions', /Potassium/.test(text) && /Hard training in the 7 days before: yes/.test(text) && /My questions/.test(text) && /not a diagnosis/.test(text));
ok('PDF: nothing is drawn below the footer line', pdf.lowestY > 60, pdf.lowestY);
ok('PDF: the file name says what it is and carries no name', pdf.name === `blood-summary-for-doctor-${B.dayKey(NOW)}.pdf`);
{ // a very large file: 55 tests, most outside range
  const many = { profile: { sex: 'male' }, longevity: { bloods: B.MARKERS.filter(x => !x.phase && x.typical !== null).map(x => { const t = Array.isArray(x.typical) ? x.typical : x.typical.male, lo = t[0] ?? x.plausible[0], hi = t[1] ?? x.plausible[1]; return { id: x.id, unit: x.units[0], value: Math.min(x.plausible[1], hi * 1.05 + 0.01), si: Math.min(x.plausible[1], hi * 1.05 + 0.01), lo, hi, at: NOW - 5 * DAY, draw: 'big', confirmed: true }; }) } };
  const mm = DS.summaryModel(many, { now: NOW }), p = DS.summaryPDF(mm), t = new TextDecoder('latin1').decode(p.bytes);
  ok(`very large file (${mm.counts.total} tests, ${mm.counts.flagged} outside range): still one page, nothing below the footer`, p.pages === 1 && (t.match(/\/Type \/Page /g) || []).length === 1 && p.lowestY > 60, p.lowestY);
  ok('…and the page says how many were left to the full reports, and still ends with the questions', p.left.flagged > 0 && new RegExp(`${p.left.flagged} more outside the lab's range`).test(t) && /My questions/.test(t));
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
