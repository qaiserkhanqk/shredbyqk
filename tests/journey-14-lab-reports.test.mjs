// Acceptance journey 14 (docs/founder/2026-12-23/acceptance-journeys.md): "Lab reports: mixed patient, qualified
// value, corrected urgent result, unconfirmed draft", walked as ONE synthetic member through the real modules:
//   js/bloodread.js (through js/bloodimport.js draftFrom) -> js/bloodimport.js (draft, tick, save) -> js/bloods.js
//   (assess, alerts, merge, correction) -> js/bloodalerts-ui.js (the banner model) -> js/bloodsplan.js -> js/twin/records.js
//
// Left out on purpose (owned by another session): Urdu-script names and record numbers, master12 A09 to A13.
// Not asserted on purpose (a clinician's ruling, see tests/master12-a-labs.test.mjs A-U-*): which urgent results
// hold the blood plan or a workout start. This file asserts only that the urgent WARNING shows, and prints the hold
// state it observed as INFO.
//
// A check whose name starts "GAP:" states what the journey requires where the product does not do it today. Those
// fail honestly. Every name, value and report here is invented and belongs to no real person.
//
// Run in both zones:
//   TZ=Asia/Dubai   node tests/journey-14-lab-reports.test.mjs
//   TZ=Asia/Karachi node tests/journey-14-lab-reports.test.mjs
import * as B from '../js/bloods.js';
import * as I from '../js/bloodimport.js';
import * as BA from '../js/bloodalerts-ui.js';
import * as BP from '../js/bloodsplan.js';
import { observationsFrom } from '../js/twin/records.js';

const tz = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
let pass = 0, fail = 0, gaps = 0;
const ok = (name, cond, got) => {
  if (cond) { pass++; return; }
  fail++; if (/^GAP:/.test(name)) gaps++;
  console.log('FAIL ' + name + (got === undefined ? '' : '\n     got: ' + (typeof got === 'string' ? got : JSON.stringify(got))));
};
const info = s => console.log('INFO ' + s);

const ME = 'Sana Mirza', OTHER = 'Sana Noor Mirza'; // similar Latin names: the other is not this member
const now = new Date(2026, 11, 23, 10, 0).getTime(), HOUR = 3600e3;
const S = { profile: { name: ME, sex: 'female' }, longevity: { bloods: [] } };
const sex = S.profile.sex;
const log = () => S.longevity.bloods;
const lineOf = e => `${e.id} ${e.q || ''}${e.value} ${e.unit}`;
const twin = at => observationsFrom(S, { subject: 'journey-14', day: B.dayKey(at), now: at });
/** What the import screen's "They all match" button does (js/bloodimport-ui.js data-lgball): tick every readable row
 *  that is not on a page set aside for another person. */
const tickAll = (draft, name) => {
  const aside = new Set(I.setAside(draft, name).map(x => x.ci)); let n = 0;
  draft.collections.forEach((c, ci) => { if (aside.has(ci)) return; for (const r of c.rows) if (!r.uncertain.includes('pick-value') && I.rowCheck(r, c, now).ok) { r.ok = true; n++; } });
  return n;
};
/** Everything a saved or unsaved report could change, in one comparable string. */
const footprint = at => { BP.update(S, at); return JSON.stringify({ log: log().map(lineOf), usable: B.usableLog(log()).length, twin: twin(at), signals: BP.getBloodsSignals(S, at).map(s => s.id), changes: Object.keys(S.bloodPlan?.changes || {}), hold: BP.holdActive(S.bloodPlan, at), other: S.longevity.otherRows || [], reports: (S.longevity.reports || []).length }); };

console.log(`Journey 14 · lab reports · ${tz}`);

/* ------------------------------------------------------------------------------------------------------------- *
 * 1. One file, two people. Page 1 is hers, page 2 belongs to someone with a similar name.
 * ------------------------------------------------------------------------------------------------------------- */
const REPORT = [
  `Patient Name: ${ME}`, 'Collection Date: 10/12/2026',
  'HbA1c >14.0 % (4.0 - 5.6)',
  'CRP <0.5 mg/L (0.0 - 5.0)',
  'Vitamin B12 >1476 pmol/L (145 - 569)',
  'Potassium 6.9 mmol/L (3.5 - 5.1)',
  'Vitamin K 1.2 nmol/L (0.2 - 3.2)', // a test the app does not chart: kept as her "other row"
  `Patient Name: ${OTHER}`, 'Collection Date: 10/12/2026',
  'Potassium 7.2 mmol/L (3.5 - 5.1)',
  'Sodium 118 mmol/L (135 - 145)',
  'Vitamin K 9.9 nmol/L (0.2 - 3.2)',
];
const PAGE_OF = [1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2];
const before = footprint(now);
const draft = I.draftFrom(REPORT, { now, source: 'pdf', pages: 2, pageOf: PAGE_OF });
I.keepDraft(S, draft);

ok('1.1 two names are read as two people', JSON.stringify((draft.members || []).map(m => m.name)) === JSON.stringify([ME, OTHER]), draft.members);
ok('1.2 every collection says whose page it is', draft.collections.length === 2 && draft.collections[0].member === ME && draft.collections[1].member === OTHER, draft.collections.map(c => c.member));
ok('1.3 each person keeps their own page number', JSON.stringify(draft.members.map(m => m.pages)) === '[[1],[2]]', draft.members.map(m => m.pages));
const aside0 = I.setAside(draft, ME);
ok('1.4 the other person\'s page is set aside, hers is not', aside0.length === 1 && aside0[0].member === OTHER && aside0[0].ci === 1, aside0);
ok('1.5 no row starts ticked', draft.collections.every(c => c.rows.every(r => r.ok === false)));

/* ------------------------------------------------------------------------------------------------------------- *
 * 2. The draft is open and NOT confirmed. Nothing may change.
 * ------------------------------------------------------------------------------------------------------------- */
ok('2.1 an open draft writes no result', log().length === 0, log());
ok('2.2 an open draft changes nothing the plan, the signals or the twin record read', footprint(now) === before, footprint(now));
const reloaded = I.savedDraft(JSON.parse(JSON.stringify(S)));
ok('2.3 the draft survives a reload as a draft (still unticked)', !!reloaded && reloaded.id === draft.id && reloaded.collections.every(c => c.rows.every(r => !r.ok)), reloaded && reloaded.id);
const refused = I.applySave(S, draft, { now });
ok('2.4 Save with nothing ticked is refused with a reason', refused.ok === false && refused.problems.length > 0, refused.problems);
ok('2.5 the refused Save wrote nothing and kept the draft', log().length === 0 && footprint(now) === before && !!I.savedDraft(S), footprint(now));
const m0 = BA.alertModel(S, { now });
ok('2.6 her unconfirmed 6.9 potassium asks her to check it: a "verify" notice, not a confirmed urgent result', m0.urgent.length === 0 && m0.verify.some(a => a.entry.id === 'k' && a.entry.value === 6.9 && a.reason === 'unconfirmed'), m0.verify.map(a => [a.entry.id, a.entry.value, a.reason]));
ok('2.7 the verify notice never uses the confirmed-result sentence', m0.verify.every(a => !/far outside the usual range/.test(a.text) && /not confirmed/.test(a.text)), m0.verify.map(a => a.text));
// 23 Dec 2026: closed (js/bloodimport.js pendingEntries skips a page set aside as another person's), so no longer marked GAP.
ok('2.8 no notice is raised on her screens from the other person\'s page (7.2 potassium, 118 sodium) while the draft is open',
  !m0.verify.some(a => (a.entry.id === 'k' && a.entry.value === 7.2) || a.entry.id === 'na'), m0.verify.map(a => [a.entry.id, a.entry.value, a.reason]));

/* ------------------------------------------------------------------------------------------------------------- *
 * 3. Refusal and recovery: a profile that cannot be matched to either name.
 * ------------------------------------------------------------------------------------------------------------- */
{ const S2 = { profile: { name: 'Sana', sex: 'female' }, longevity: { bloods: [] } };
  const d2 = I.draftFrom(REPORT, { now, source: 'pdf', pages: 2, pageOf: PAGE_OF });
  for (const c of d2.collections) for (const r of c.rows) r.ok = true; d2.memberOk = true; // everything ticked, "this is mine" ticked
  const r1 = I.applySave(S2, d2, { now });
  ok('3.1 a first name alone matches neither person: Save is refused even with every row ticked', r1.ok === false && S2.longevity.bloods.length === 0, { problems: r1.problems, saved: S2.longevity.bloods.length });
  ok('3.2 the refusal says to choose a name', r1.problems.some(p => /more than one person/i.test(p)), r1.problems);
  ok('3.3 a name that is not printed on the report cannot be claimed', I.claimMember(d2, 'Somebody Else') === false);
  ok('3.4 she says which printed name is hers', I.claimMember(d2, ME) === true);
  const r2 = I.applySave(S2, d2, { now });
  ok('3.5 then only that name\'s rows are saved, though the other page was ticked too', r2.ok === true && S2.longevity.bloods.length === 4 && !S2.longevity.bloods.some(e => e.value === 7.2 || e.id === 'na'), S2.longevity.bloods.map(lineOf)); }

/* ------------------------------------------------------------------------------------------------------------- *
 * 4. She confirms her rows and saves.
 * ------------------------------------------------------------------------------------------------------------- */
const ticked = tickAll(draft, ME);
ok('4.1 "They all match" ticks her four rows and none on the other page', ticked === 4 && draft.collections[1].rows.every(r => !r.ok), { ticked, other: draft.collections[1].rows.map(r => r.ok) });
// Even if the other page were ticked by hand, it is not hers to save:
for (const r of draft.collections[1].rows) r.ok = true;
const saved = I.applySave(S, draft, { now });
ok('4.2 Save succeeds', saved.ok === true && saved.problems.length === 0, saved.problems);
ok('4.3 exactly her four results are written', JSON.stringify(log().map(lineOf)) === JSON.stringify(['hba1c >14 %', 'crp <0.5 mg/L', 'b12 >1476 pmol/L', 'k 6.9 mmol/L']), log().map(lineOf));
ok('4.4 nothing printed for the other person is in her record', !log().some(e => e.value === 7.2 || e.id === 'na') && !JSON.stringify(S.longevity).includes('9.9') && !JSON.stringify(S.longevity).includes(OTHER), JSON.stringify(S.longevity).slice(0, 400));
ok('4.5 her uncharted line is kept as hers; the other person\'s is not', (S.longevity.otherRows || []).length === 1 && /1\.2/.test(S.longevity.otherRows[0].line), S.longevity.otherRows);
ok('4.6 the Save says whose page was left out', (saved.setAside || []).length === 1 && saved.setAside[0].member === OTHER, saved.setAside);
ok('4.7 the draft is gone after the Save', I.savedDraft(S) === null);
ok('4.8 every saved row is marked confirmed and carries its printed line', log().every(e => e.confirmed === true && typeof e.src?.line === 'string' && REPORT.includes(e.src.line)), log().map(e => [e.confirmed, e.src?.line]));
ok('4.9 the confirmed Save is what changes the downstream readers', footprint(now) !== before);

/* ------------------------------------------------------------------------------------------------------------- *
 * 5. Qualified values stay qualified.
 * ------------------------------------------------------------------------------------------------------------- */
const crp = log().find(e => e.id === 'crp'), b12 = log().find(e => e.id === 'b12'), a1c = log().find(e => e.id === 'hba1c');
ok('5.1 "<0.5" is stored with its sign', crp?.q === '<' && crp.value === 0.5, crp);
ok('5.2 ">1476" is stored with its sign', b12?.q === '>' && b12.value === 1476, b12);
ok('5.3 ">14.0 %" is stored with its sign', a1c?.q === '>' && a1c.value === 14, a1c);
ok('5.4 an exact value has no sign', log().find(e => e.id === 'k').q == null, log().find(e => e.id === 'k'));
{ // A plain 0.5 for the same sample is a DIFFERENT result from "<0.5": never merged into it, never replacing it.
  const plain = B.readResult({ id: 'crp', value: '0.5', unit: 'mg/L', labLow: '0', labHigh: '5', at: crp.at, draw: crp.draw }).entry;
  const mg = B.mergeResults(log(), [plain]);
  ok('5.5 a plain 0.5 is not treated as the same result as "<0.5"', mg.same === 0 && mg.updated === 0 && mg.conflicts === 1, { same: mg.same, updated: mg.updated, conflicts: mg.conflicts, added: mg.added });
  const again = B.mergeResults(log(), [{ ...plain, q: '<' }]);
  ok('5.6 the same "<0.5" again is recognised as already saved', again.same === 1 && again.log.length === log().length, { same: again.same, n: again.log.length }); }
ok('GAP: 5.7 the twin record does not hold ">14.0 %" as the plain number 14', !twin(now).some(o => o.key === 'a1c' && o.value === 14 && !o.q && o.ok !== false), twin(now).filter(o => o.key === 'a1c'));
{ const sig = BP.getBloodsSignals(S, now).find(s => s.id === 'crp'), lb = B.latestBlood(log(), 'crp', sex);
  ok('GAP: 5.8 the reading handed to other features says it is "<0.5", not 0.5', !!(sig && (sig.q === '<' || /</.test(String(sig.value)))) && !!(lb && (lb.q === '<' || /</.test(String(lb.value)))), { signal: sig && { value: sig.value, q: sig.q }, latestBlood: lb && { value: lb.value, q: lb.q } }); }

/* ------------------------------------------------------------------------------------------------------------- *
 * 6. The urgent result: the warning shows.
 * ------------------------------------------------------------------------------------------------------------- */
const k0 = log().find(e => e.id === 'k');
ok('6.1 6.9 mmol/L potassium is past the urgent line', B.assess(k0, sex).level === 'urgent', B.assess(k0, sex));
const m1 = BA.alertModel(S, { now });
ok('6.2 one confirmed urgent warning, for her potassium', m1.urgent.length === 1 && m1.urgent[0].entry === k0 && m1.verify.length === 0, { urgent: m1.urgent.map(a => lineOf(a.entry)), verify: m1.verify.length });
ok('6.3 the warning says to contact a doctor today and gives the ambulance numbers', /doctor/.test(m1.urgent[0].text) && /today/.test(m1.urgent[0].text) && /998/.test(m1.urgent[0].text) && /1122/.test(m1.urgent[0].text), m1.urgent[0].text);
{ const html = BA.alertsHTML(S, { now });
  ok('6.4 the banner is an alert and shows her value, not the other person\'s', /role="alert"/.test(html) && /data-ba="urgent"/.test(html) && /6\.9 mmol\/L/.test(html) && !/7\.2/.test(html), html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
  ok('6.5 the share view prints the warning without the number', !/6\.9/.test(BA.alertsHTML(S, { now, values: false })) && /Potassium/.test(BA.alertsHTML(S, { now, values: false }))); }
BP.update(S, now);
info(`6.x hold state observed beside the urgent potassium warning (not asserted, clinician's ruling): bloodsplan holdActive=${BP.holdActive(S.bloodPlan, now)}, urgentOpen=${JSON.stringify(Object.keys(S.bloodPlan.urgentOpen || {}))}. Any hold listed is the rule named in urgentOpen (her HbA1c), not potassium: no potassium hold exists.`);

/* ------------------------------------------------------------------------------------------------------------- *
 * 7. The lab reissues the report: potassium corrected to 4.4.
 * ------------------------------------------------------------------------------------------------------------- */
const CORRECTED = [`Patient Name: ${ME}`, 'CORRECTED REPORT', 'Collection Date: 10/12/2026', 'Potassium 4.4 mmol/L (3.5 - 5.1)'];
const t2 = now + HOUR;
const d3 = I.draftFrom(CORRECTED, { now: t2, source: 'pdf' });
ok('7.1 the reader notices the words "corrected report"', d3.collections[0].corrected === true && d3.collections[0].isCorrection === false, d3.collections.map(c => [c.corrected, c.isCorrection]));
tickAll(d3, ME);
const asked = I.planSave(log(), d3, { now: t2, profileName: ME });
ok('7.2 before she answers, the app asks: corrected report or another sample?', asked.matches.length === 1 && /corrected report/i.test(asked.matches[0].text) && /6\.9/.test(asked.matches[0].text) && /4\.4/.test(asked.matches[0].text), asked.matches.map(m => m.text));
{ // Recovery path: she saves without saying it is a correction. The old value is NOT silently replaced.
  const S3 = JSON.parse(JSON.stringify(S)), d4 = JSON.parse(JSON.stringify(d3));
  const r = I.applySave(S3, d4, { now: t2 }), ks = S3.longevity.bloods.filter(e => e.id === 'k'), m = BA.alertModel(S3, { now: t2 });
  ok('7.3 unanswered, both values are kept and neither is silently dropped', r.ok === true && ks.length === 2 && ks.every(e => !e.superseded), ks.map(e => [e.value, !!e.superseded]));
  ok('7.4 unanswered, neither value is used and she is asked to choose', B.usableLog(S3.longevity.bloods).filter(e => e.id === 'k').length === 0 && m.conflicts.length === 1 && m.urgent.length === 0 && m.verify.some(a => a.entry.value === 6.9 && a.reason === 'conflict'), { conflicts: m.conflicts.length, urgent: m.urgent.length, verify: m.verify.map(a => [a.entry.value, a.reason]) }); }
d3.collections[0].isCorrection = true; // "This is a corrected report" ticked (js/bloodimport-ui.js data-bicorr)
const nBefore = log().length, others = JSON.stringify(log().filter(e => e.id !== 'k'));
const fixed = I.applySave(S, d3, { now: t2 });
const ks = log().filter(e => e.id === 'k'), live = ks.filter(B.isLive);
ok('7.5 the corrected Save is one update, not a new result', fixed.ok === true && fixed.updated === 1 && fixed.added === 0 && fixed.conflicts === 0, { updated: fixed.updated, added: fixed.added, conflicts: fixed.conflicts });
ok('7.6 exactly one potassium value is in force: 4.4', live.length === 1 && live[0].value === 4.4, ks.map(e => [e.value, !!e.superseded]));
ok('7.7 the old 6.9 is kept once as history, marked corrected', ks.length === 2 && ks.filter(e => e.value === 6.9 && e.superseded === t2 && e.supersededWhy === 'corrected').length === 1 && log().length === nBefore + 1, ks.map(e => [e.value, e.superseded, e.supersededWhy]));
ok('7.8 the new value points back at the sample it corrects', live[0].corrects === k0.at, live[0]);
ok('7.9 her other results are untouched by the correction', JSON.stringify(log().filter(e => e.id !== 'k')) === others);
const m2 = BA.alertModel(S, { now: t2 });
ok('7.10 the urgent warning is gone and nothing is left in conflict', m2.urgent.length === 0 && m2.verify.length === 0 && m2.conflicts.length === 0, { urgent: m2.urgent.length, verify: m2.verify.length, conflicts: m2.conflicts.length });
ok('7.11 the corrected value is the one every reader uses', B.usableLog(log()).filter(e => e.id === 'k').map(e => e.value).join() === '4.4' && B.latestBlood(log(), 'k', sex).value === 4.4 && B.assess(live[0], sex).level === 'within', B.latestBlood(log(), 'k', sex));
// The same corrected report imported a second time (opened again from email).
const t3 = t2 + HOUR, d5 = I.draftFrom(CORRECTED, { now: t3, source: 'pdf' });
tickAll(d5, ME); d5.collections[0].isCorrection = true;
const snap = JSON.stringify(log());
const twice = I.applySave(S, d5, { now: t3 });
ok('7.12 importing the corrected report again replaces nothing a second time', twice.ok === true && twice.same === 1 && twice.added === 0 && twice.updated === 0 && twice.conflicts === 0 && JSON.stringify(log()) === snap, { same: twice.same, added: twice.added, updated: twice.updated, conflicts: twice.conflicts });
// The ORIGINAL (uncorrected) report opened again after the correction: the old 6.9 must not come back by itself.
const t4 = t3 + HOUR, d6 = I.draftFrom(REPORT, { now: t4, source: 'pdf', pages: 2, pageOf: PAGE_OF });
tickAll(d6, ME);
const stale = I.planSave(log(), d6, { now: t4, profileName: ME });
ok('7.13 the old report opened again does not quietly bring 6.9 back: it is flagged as differing', stale.added === 0 && stale.updated === 0 && stale.conflicts === 1 && stale.matches.some(m => /6\.9/.test(m.text) && /4\.4/.test(m.text)), { added: stale.added, updated: stale.updated, conflicts: stale.conflicts, matches: stale.matches.map(m => m.text) });
ok('7.14 looking at that plan saved nothing', JSON.stringify(log()) === snap);
BP.update(S, t4);
info(`7.x hold state observed after the correction (not asserted, clinician's ruling): bloodsplan holdActive=${BP.holdActive(S.bloodPlan, t4)}, urgentOpen=${JSON.stringify(Object.keys(S.bloodPlan.urgentOpen || {}))}. Any hold listed is the rule named in urgentOpen (her HbA1c), not potassium: no potassium hold exists.`);

/* ------------------------------------------------------------------------------------------------------------- *
 * 8. A later report whose qualified values only border a line. A sign must not be dropped when the value is placed.
 * ------------------------------------------------------------------------------------------------------------- */
const t5 = new Date(2027, 0, 20, 10, 0).getTime();
const LATER = [`Patient Name: ${ME}`, 'Collection Date: 18/01/2027', 'Ferritin <15 ng/mL (13 - 150)', 'Haemoglobin <7.0 g/dL (12.0 - 15.5)'];
const d7 = I.draftFrom(LATER, { now: t5, source: 'pdf' });
const tickedLater = (() => { let n = 0; for (const c of d7.collections) for (const r of c.rows) if (I.rowCheck(r, c, t5).ok) { r.ok = true; n++; } return n; })();
const later = I.applySave(S, d7, { now: t5 });
const fer = log().find(e => e.id === 'ferritin'), hb = log().find(e => e.id === 'hb');
ok('8.1 both bounded values are read and saved with their sign', tickedLater === 2 && later.ok === true && fer?.q === '<' && fer.value === 15 && hb?.q === '<' && hb.value === 7, log().filter(e => e.at > t2).map(lineOf));
ok('GAP: 8.2 "<15" against a 13 to 150 range is not called "within": the true value may be under 13', fer && B.assess(fer, sex).level !== 'within', fer && B.assess(fer, sex));
ok('GAP: 8.3 "<7.0 g/dL" haemoglobin is under the urgent line (below 70 g/L), so the urgent warning shows', hb && B.assess(hb, sex).level === 'urgent' && BA.alertModel(S, { now: t5 }).urgent.some(a => a.entry === hb), hb && { level: B.assess(hb, sex).level, urgentAlerts: BA.alertModel(S, { now: t5 }).urgent.length });

info('Not in this file: Urdu-script names and record numbers (A09 to A13, another session); a report with no name at all (A14, still a GAP in tests/master12-a-labs.test.mjs); which urgent lines hold the blood plan or a workout start (A-U-*, QK\'s clinicians).');
console.log(`\njourney-14-lab-reports (${tz}): ${pass} passed, ${fail} failed (${gaps} marked GAP) of ${pass + fail} checks`);
process.exit(fail ? 1 : 0);
