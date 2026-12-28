// Imaging reports in rehab intake (js/rehab-imaging.js): flag off by default, the person's words required, every item
// "needs clinician review", and nothing here can change a programme.
// Run: node tests/rehab-imaging.test.mjs
import * as IM from '../js/rehab-imaging.js';
import fs from 'fs';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const NOW = new Date('2026-12-17T10:00:00Z').getTime();

// Flag
const st = mem();
// ON by default since 18 Dec 2026 (QK: "the image reporting in Rehab, I approve of that. Do it.").
check('flag is ON by default (QK approved 18 Dec 2026)', IM.imagingOn(st) === true && IM.IMAGING_FLAGS.imagingReport.default === true);
IM.setImagingFlag('imagingReport', true, st); check('flag can be switched on', IM.imagingOn(st) === true);
IM.setImagingFlag('imagingReport', false, st); check('and off again', IM.imagingOn(st) === false);
check('broken storage falls back to the default (on)', IM.imagingOn({ getItem: () => '{bad' }) === true);
let threw = false; try { IM.setImagingFlag('autoRead', true, st); } catch { threw = true; }
check('unknown flag refused', threw);

// Files
check('PDF accepted', IM.checkFile({ type: 'application/pdf', size: 2e5 }).ok);
check('phone photo accepted', IM.checkFile({ type: 'image/heic', size: 3e6 }).ok);
check('DICOM / other types refused', !IM.checkFile({ type: 'application/dicom', size: 1e6 }).ok);
check('over 10 MB refused', !IM.checkFile({ type: 'image/jpeg', size: 11 * 1024 * 1024 }).ok);
check('empty file refused', !IM.checkFile({ type: 'image/jpeg', size: 0 }).ok);

// New item
const good = { kind: 'mri', takenOn: '2026-11-30', restrictions: '  No running for six weeks.  No deep squats. ', area: 'Knee', condId: 'meniscus', consent: true, file: { name: 'report.pdf', type: 'application/pdf', size: 1000 } };
const r = IM.newImagingItem(good, NOW);
check('valid item built', !!r.item && !r.error, r.error);
check('item needs clinician review', r.item.status === IM.STATUS.needsReview && r.item.review === null);
check('item never affects the plan', r.item.affectsPlan === false);
check('own words kept (spaces tidied, not rewritten)', r.item.restrictions === 'No running for six weeks. No deep squats.');
check('only file details kept, not the file', JSON.stringify(r.item.file) === JSON.stringify({ name: 'report.pdf', type: 'application/pdf', size: 1000 }));
check('consent time recorded', r.item.consent.at === NOW);
// 25 Dec 2026 (Injury & Recovery brief, section G, baseline finding): was `check('own words required', …error)`. Typed
// words are no longer compulsory (10 to 600 characters were demanded even with a file). The 600 limit and the "at
// least something" rule stay.
check('typed words are optional when there is a file', !!IM.newImagingItem({ ...good, restrictions: '' }, NOW).item && !!IM.newImagingItem({ ...good, restrictions: 'knee' }, NOW).item);
check('an answer alone is enough (verbal advice, no file, no typing)', !!IM.newImagingItem({ area: 'Knee', answer: 'yes' }, NOW).item && IM.newImagingItem({ area: 'Knee', answer: 'yes' }, NOW).item.consent === null);
check('nothing at all is refused', !!IM.newImagingItem({ area: 'Knee' }, NOW).error);
check('over 600 characters still refused', !!IM.newImagingItem({ ...good, restrictions: 'x'.repeat(601) }, NOW).error);
// Same-day scan before noon: the old check compared the date at 12:00 with the clock and refused it.
{ const z = n => String(n).padStart(2, '0'), at = new Date(2026, 11, 24, 8, 30).getTime(), today = `2026-12-${z(24)}`, late = new Date(2026, 11, 24, 23, 59).getTime(), early = new Date(2026, 11, 24, 0, 1).getTime();
  check('a scan dated today is accepted at 08:30 local time', !!IM.newImagingItem({ ...good, takenOn: today }, at).item, IM.newImagingItem({ ...good, takenOn: today }, at).error);
  check('and at one minute past midnight, and one minute before', !!IM.newImagingItem({ ...good, takenOn: today }, early).item && !!IM.newImagingItem({ ...good, takenOn: today }, late).item);
  check('tomorrow is still refused, even at 23:59', !!IM.newImagingItem({ ...good, takenOn: '2026-12-25' }, late).error);
  check('yesterday is accepted at 00:01', !!IM.newImagingItem({ ...good, takenOn: '2026-12-23' }, early).item);
  check('localDay is the phone\'s calendar day', IM.localDay(early) === today && IM.localDay(late) === today); }
check('a file is "on this phone only"; nothing more is ever claimed', r.item.delivery === 'phone' && IM.imagingLine(r.item).delivery === 'On this phone only. No one has received this.' && IM.newImagingItem({ area: 'Knee', answer: 'no' }, NOW).item.delivery === 'none');
check('consent required', !!IM.newImagingItem({ ...good, consent: false }, NOW).error);
check('future scan date refused', !!IM.newImagingItem({ ...good, takenOn: '2027-01-05' }, NOW).error);
check('no file is fine (words only)', !!IM.newImagingItem({ ...good, file: null }, NOW).item);
check('bad file type blocks the item', !!IM.newImagingItem({ ...good, file: { type: 'text/html', size: 10 } }, NOW).error);
check('unknown kind becomes other', IM.newImagingItem({ ...good, kind: 'pet' }, NOW).item.kind === 'other');

// List, delete
let list = IM.addImaging(undefined, r.item); check('added to list', list.length === 1);
list = IM.removeImaging(list, r.item.id); check('deleted from list', list.length === 0);

// Review: named clinician only, never changes the plan
check('review needs a name and role', !!IM.markReviewed(r.item, { name: 'A. Physio' }).error);
const rv = IM.markReviewed(r.item, { name: 'A. Physio', role: 'DPT physiotherapist', note: 'Matches report.' }, NOW + 1000).item;
check('reviewed item records who and when', rv.status === 'reviewed' && rv.review.name === 'A. Physio' && rv.review.at === NOW + 1000);
check('reviewed item still never affects the plan', rv.affectsPlan === false);
check('line says needs review', IM.imagingLine(r.item, () => 'd').status === 'Needs clinician review');
check('line quotes their words as theirs', IM.imagingLine(r.item).words.startsWith('You wrote: "'));

// Record for the physio: text only
const rec = IM.imagingForRecord([r.item])[0];
check('record holds no file bytes or file name', rec.hasFile === true && !('file' in rec) && !JSON.stringify(rec).includes('report.pdf'));

// Structural guarantees: no export touches a programme, and no words the app must not use.
const src = fs.readFileSync(new URL('../js/rehab-imaging.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../js/rehab-imaging-ui.js', import.meta.url), 'utf8');
check('no code path edits a plan (phase, exercises, dose)', !/\.(phase|doseLevel|exercises|limit|rangeCautious)\s*=/.test(src));
check('nothing sent over the network', !/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(src));
const strings = (src.match(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g) || []).join(' ');
check('no banned clinical words in user-facing text', !/\b(diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|accurate|validated)\b/i.test(strings), strings.match(/\b(diagnos\w*|treat\w*|cure[sd]?|accurate|validated)\b/i)?.[0]);

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
