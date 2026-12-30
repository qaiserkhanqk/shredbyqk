// Restore from her own export file (added 22 Dec 2026, five-star roadmap: docs/roadmap/cycle.md).
//
// Why: cycle records live only on her phone, encrypted, with no account. That is stronger privacy than Clue or Flo,
// but until now a lost or replaced phone meant losing every period she had logged, where those apps restore from
// their cloud. Shred already lets her export a file ("Export my data"); this reads that file back in, on the phone,
// so moving phones does not cost her history. Nothing is uploaded: the file is read locally and never leaves the
// device. No new export, sync, analytics or log is added.
//
// How (safety first):
//   • The file is UNTRUSTED input, even though she made it. Nothing is copied across as it stands. Every record is
//     re-entered through the same model functions her own taps use (logPeriodStart, editPeriod, logDay, setCategory),
//     so every rule those enforce (valid dates, nothing in the future, no overlapping periods, known answers only)
//     applies. Anything that fails is skipped and counted, never guessed.
//   • Only into an EMPTY tracker (no periods, no day logs): a restore never overwrites or merges with records on this
//     phone. She must already have agreed to Cycle's terms on this phone; consent is not taken from a file.
//   • Restored: periods (start, end, "missed a log before", "gap is correct"), day logs (bleeding, flow, the two impact
//     answers, symptom answers, and the unwell, travelling and night notes) with the symptom categories they need switched on, and her
//     "Your cycle" answers (contraception and situation), which pause estimates and checks where they should.
//   • NOT restored, and she is told so: reminders (they need this phone's permission), wearable nights, ovulation-test
//     results (they need their own opt-in first), pregnancy and postpartum mode records, comfort records, the daily
//     0–10 impact answers, what she told Zara, the edit history of each entry and the old consent record.
// Errors carry a code only, never the data that caused them (the rule of model.js), and nothing is logged.
import { changedOn } from './fertile.js';
import { isDate } from './dates.js';
import * as M from './model.js';
import { applySetup, cleanSetup } from './status.js';
import { cleanChecks } from './symptom-score.js'; // monthly symptom checks come across too, warning signs included

export const RESTORE_VERSION = 'cycle-restore-0.1.0';
export const FORMAT = 'shred-cycle-export';
export const LIMITS = Object.freeze({ BYTES: 5e6, PERIODS: 3000, DAYS: 20000 }); // far above 40 years of logs; a guard against a wrong or damaged file
export const NOT_RESTORED = Object.freeze(['reminders', 'wearable nights', 'ovulation test results', 'pregnancy and postpartum mode records', 'comfort records', 'daily 0–10 impact answers', 'the edit history of each entry']);
const SIMPLE = ['hormonalContraception', 'pregnant', 'postpartum', 'perimenopause', 'other'];
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);

/** Parse the text of a file. Returns the export object or throws CycleError('INVALID_FILE' | 'FILE_TOO_BIG' | 'WRONG_VERSION'). */
export function parseExport(text) {
  if (typeof text !== 'string') throw new M.CycleError('INVALID_FILE');
  if (text.length > LIMITS.BYTES) throw new M.CycleError('FILE_TOO_BIG');
  let x; try { x = JSON.parse(text); } catch { throw new M.CycleError('INVALID_FILE'); }
  if (!obj(x) || x.format !== FORMAT || !obj(x.data)) throw new M.CycleError('INVALID_FILE');
  if (x.schema !== M.SCHEMA) throw new M.CycleError('WRONG_VERSION');
  if ((Array.isArray(x.data.periods) ? x.data.periods.length : 0) > LIMITS.PERIODS || (obj(x.data.days) ? Object.keys(x.data.days).length : 0) > LIMITS.DAYS) throw new M.CycleError('FILE_TOO_BIG');
  return x;
}

export const isEmptyTracker = s => !s.periods.length && !Object.keys(s.days).length;

/**
 * Re-enter the records of an export into `s` (changed in place). Throws NO_CONSENT, NOT_EMPTY or a parseExport code;
 * on a throw `s` is untouched. @param file the object from parseExport @param today local date (nothing after it is kept)
 * @returns {{version, periods, days, categories: string[], situation: boolean, skipped: {periods, days, fields, future, lh}, notRestored: string[]}}
 */
export function applyRestore(s, file, { today, at = new Date().toISOString() } = {}) {
  if (!M.hasConsent(s)) throw new M.CycleError('NO_CONSENT');
  if (!isDate(today)) throw new M.CycleError('INVALID_INPUT');
  if (!obj(file) || file.format !== FORMAT || !obj(file.data)) throw new M.CycleError('INVALID_FILE');
  if (file.schema !== M.SCHEMA) throw new M.CycleError('WRONG_VERSION');
  if (!isEmptyTracker(s)) throw new M.CycleError('NOT_EMPTY');
  const d = file.data, skipped = { periods: 0, days: 0, fields: 0, future: 0, lh: 0 };
  const w = structuredClone(s); // work on a copy: a failure part-way leaves her state as it was
  const stamp = { today, at };

  // 1. Symptom categories she had switched on (only ones this version knows).
  const cats = Object.keys(obj(d.consent) && obj(d.consent.categories) ? d.consent.categories : {}).filter(k => Object.hasOwn(M.CATEGORIES, k) && d.consent.categories[k]);
  for (const k of cats) if (!M.categoryOn(w, k)) M.setCategory(w, k, true, { at });

  // 2. Periods, oldest first.
  let periods = 0;
  const ps = (Array.isArray(d.periods) ? d.periods : []).filter(p => obj(p) && isDate(p.start)).sort((a, b) => a.start.localeCompare(b.start));
  skipped.periods += (Array.isArray(d.periods) ? d.periods.length : 0) - ps.length;
  for (const p of ps) {
    if (p.start > today) { skipped.future++; continue; }
    let rec; try { rec = M.logPeriodStart(w, p.start, stamp); } catch { skipped.periods++; continue; }
    periods++;
    const patch = { missedBefore: p.missedBefore === true, lengthConfirmed: p.lengthConfirmed === true };
    if (typeof p.end === 'string') { try { M.editPeriod(w, rec.id, { end: p.end }, stamp); } catch { skipped.fields++; } } // a bad end is dropped; the start stays
    if (patch.missedBefore || patch.lengthConfirmed) M.editPeriod(w, rec.id, patch, stamp);
  }

  // 3. Day logs, one field at a time so one unknown answer never loses the rest of the day.
  let days = 0;
  for (const [date, day] of Object.entries(obj(d.days) ? d.days : {})) {
    if (!isDate(date) || !obj(day)) { skipped.days++; continue; }
    if (date > today) { skipped.future++; continue; }
    let kept = 0;
    for (const [k, v] of Object.entries(day)) {
      if (k === 'src' || k === 'rec' || k === 'hist') continue; // entry history is not restored
      if (k === 'lh') { skipped.lh++; continue; } // ovulation-test results need their own opt-in on this phone first
      if (k === 'bleeding' && v === 'period' && w.periods.some(p => p.start === date)) continue; // the period record covers it
      try { M.logDay(w, date, { [k]: v }, stamp); if (w.days[date]?.[k] != null) kept++; } catch { skipped.fields++; }
    }
    if (kept) days++;
  }

  // 4. Her "Your cycle" answers and situations: these pause estimates and checks where they should (pregnancy,
  //    hormonal contraception...), so leaving them out would be the unsafe choice.
  let situation = false;
  if (obj(d.setup)) { try { applySetup(w, cleanSetup(d.setup, at), M.setSituation, { at }); situation = true; } catch { skipped.fields++; } }
  // The day hormones, a pregnancy or a birth last ended, from the file: fertile days wait for cycles after it (fertile.js).
  try { const since = changedOn({ setup: obj(d.setup) ? d.setup : null, situationLog: Array.isArray(d.situationLog) ? d.situationLog : [], pregnancies: Array.isArray(d.pregnancies) ? d.pregnancies : [], postpartum: obj(d.postpartum) ? d.postpartum : null }); if (since && w.setup) w.setup.naturalSince = since; } catch { /* nothing readable: no date */ }
  for (const k of SIMPLE) if (obj(d.situation) && d.situation[k] === true && !w.situation[k]) { M.setSituation(w, k, true, { at }); situation = true; }
  if (obj(d.pregnancy) && !w.situation.pregnant) { M.setSituation(w, 'pregnant', true, { at }); situation = true; } // she was in pregnancy mode: estimates stay paused

  if (obj(d.settings) && d.settings.hideEstimates === true) (w.settings ||= {}).hideEstimates = true; // she chose not to see estimates: they must not come back with a new phone
  if (obj(d.settings) && d.settings.hideTopics === true) (w.settings ||= {}).hideTopics = true; // the same for sex and pregnancy topics
  { const c = cleanChecks(d.symptomChecks, today); if (c.length) w.symptomChecks = c; }

  w.consent.log.push({ at, change: `restore:${periods}p:${days}d` }); // counts only, never the data
  for (const k of Object.keys(s)) delete s[k]; Object.assign(s, w);
  return { version: RESTORE_VERSION, periods, days, categories: cats, situation, skipped, notRestored: [...NOT_RESTORED] };
}

/** One plain sentence for the screen. */
export function restoreText(r) {
  const n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`, left = r.skipped.periods + r.skipped.days + r.skipped.fields + r.skipped.future;
  return `Restored ${n(r.periods, 'period')} and ${n(r.days, 'day log')}.${left ? ` ${n(left, 'entry')} could not be used and ${left === 1 ? 'was' : 'were'} left out (unreadable, overlapping, or dated in the future).`.replace('entrys', 'entries') : ''}${r.situation ? ' Your contraception and situation answers came across: please check them under "Your cycle".' : ''} Not restored: ${r.notRestored.join(', ')}.`;
}
