// Rehab reminders and the phase-1 stall fix (comparison doc 2026-12-06, Part 1 gaps #7 and #10). Requirement IDs
// RM-* and PS-* are traced in docs/rehab-design-history.md. Run: node tests/rehab-reminders.test.mjs
import { rehabReminders, reminderDue, defaultDays, validRemind, remindWords, REMIND_ID_BASE, REMIND_MAX } from '../js/rehab-remind.js';
import { COND, evaluatePhase, recordReading, applyClinician, reportData, reportText } from '../js/rehab.js';
import { errorBand } from '../js/assess.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const DAY = 864e5;
const local = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const NOW = local(2026, 12, 6, 12); // Sunday noon
const base = { startedAt: NOW - DAY, checkins: [], remind: { on: true, days: [1, 3, 5], time: '18:00' } };
const hm = t => { const d = new Date(t); return `${d.getDay()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

// RM-1 settings
check('RM-1 3 sessions a week default to Mon, Wed, Fri', defaultDays(3).join() === '1,3,5' && defaultDays(1).join() === '1' && defaultDays(7).length === 7);
check('RM-1 no days or a bad time is refused with a reason', !validRemind({ days: [], time: '18:00' }).ok && /day/.test(validRemind({ days: [], time: '18:00' }).why) && !validRemind({ days: [1], time: '25:00' }).ok);
check('RM-1 days are de-duplicated and sorted', validRemind({ days: [5, 1, 5], time: '07:30' }).value.days.join() === '1,5');
check('RM-1 settings read back in words', remindWords({ on: true, days: [1, 3, 5], time: '18:00' }) === 'Mon, Wed, Fri at 18:00' && remindWords({ on: false }) === 'off');

// RM-2 schedule
const list = rehabReminders(base, { now: NOW });
const sessions = list.filter(r => r.kind === 'session'), mornings = list.filter(r => r.kind === 'morning');
check('RM-2 session reminders fall on the chosen days at the chosen time', sessions.length >= 6 && sessions.every(r => ['1 18:00', '3 18:00', '5 18:00'].includes(hm(r.at))), sessions.map(r => hm(r.at)).join());
check('RM-2 a morning check at 08:00 follows each session day', mornings.length >= 6 && mornings.every(r => ['2 08:00', '4 08:00', '6 08:00'].includes(hm(r.at))), mornings.map(r => hm(r.at)).join());
check('RM-2 the weekly check-in is reminded when it falls due', list.some(r => r.kind === 'weekly' || /weekly check-in is due/.test(r.body)));
check('RM-2 soonest first, ids in the reserved block, never more than the cap', list.every((r, i) => !i || r.at >= list[i - 1].at) && list.every(r => r.id >= REMIND_ID_BASE && r.id < REMIND_ID_BASE + REMIND_MAX) && list.length <= REMIND_MAX);
check('RM-2 nothing is scheduled in the past', list.every(r => r.at > NOW));
const mon = local(2026, 12, 7, 10);
check('RM-2 a day already checked in gets no session reminder', !rehabReminders({ ...base, checkins: [{ at: mon, during: 2 }] }, { now: local(2026, 12, 7, 11) }).some(r => r.kind === 'session' && sameDay(r.at, mon)));
check('RM-2 a check-in waiting for its morning answer gets a morning reminder', rehabReminders({ ...base, remind: { on: true, days: [3], time: '18:00' }, checkins: [{ at: local(2026, 12, 6, 9), during: 2 }] }, { now: NOW }).some(r => r.kind === 'morning' && hm(r.at) === '1 08:00'));
const tue7 = local(2026, 12, 8, 7, 30);
check('RM-2 no morning reminder once that morning has been answered', !rehabReminders({ ...base, checkins: [{ at: mon, during: 2, nextMorning: 1 }] }, { now: tue7 }).some(r => r.kind === 'morning' && r.at === local(2026, 12, 8, 8)));
check('RM-2 no "yesterday\'s load" reminder after a missed session day', !rehabReminders(base, { now: tue7 }).some(r => r.kind === 'morning' && r.at === local(2026, 12, 8, 8)));
const merged =rehabReminders({ ...base, startedAt: local(2026, 12, 7, 18) - 7 * DAY }, { now: NOW });
check('RM-2 a weekly check-in due at a session reminder is folded into it, not sent twice', !merged.some(r => r.kind === 'weekly' && merged.some(x => x.kind === 'session' && x.at === r.at)));

// RM-3 safety and privacy
check('RM-3 a paused programme gets no reminders', rehabReminders({ ...base, paused: { at: NOW, level: 'urgent' } }, { now: NOW }).length === 0);
check('RM-3 reminders off, or no programme, gives none', rehabReminders({ ...base, remind: { ...base.remind, on: false } }, { now: NOW }).length === 0 && rehabReminders(null).length === 0);
const words = list.map(r => r.title + ' ' + r.body).join(' ');
check('RM-3 the lock screen never names a condition, body part or symptom', !Object.values(COND).some(c => words.includes(c.name)) && !/knee|shoulder|back|ankle|hip|neck|tendon|pain|injur/i.test(words));

// RM-4 web: show what is due, once
const due = reminderDue(base, { now: local(2026, 12, 7, 18, 30) });
check('RM-4 web shows the reminder that fell due in the last 3 hours', due?.kind === 'session');
check('RM-4 and not again once shown', reminderDue(base, { now: local(2026, 12, 7, 18, 30), shown: [`${due.kind}:${due.at}`] })?.kind !== 'session');
check('RM-4 nothing due long after the time has passed', reminderDue(base, { now: local(2026, 12, 7, 23) }) === null);

// PS-1 a typed-in reading: validated, stored with who and how, logged
const p = { cond: 'acl', phase: 0, injured: 'L', startedAt: 0, phaseStartedAt: 0, checkins: [], tests: [], psfs: [], notes: [] };
let err = ''; try { recordReading(p, { test: 'kneeFlexion', value: '', side: 'L' }); } catch (e) { err = e.message; }
check('PS-1 a blank or impossible angle is refused with the range', /degrees/.test(err) && (() => { try { recordReading(p, { test: 'kneeFlexion', value: 400 }); return false; } catch { return true; } })() && p.tests.length === 0);
recordReading(p, { test: 'kneeFlexion', value: 112, side: 'L', name: 'Knee bend' }, 1000);
check('PS-1 the patient\'s entry is stored as entered, with the time and side', p.tests[0].method === 'entered' && p.tests[0].at === 1000 && p.tests[0].side === 'L' && p.tests[0].value === 112);
check('PS-1 and logged as not measured by the app', /entered by the patient.*Knee bend.*112°.*Not measured by the app/.test(p.notes.slice(-1)[0].text));

// PS-2 entered readings count where camera readings count
const ev = evaluatePhase(COND.acl, 0, p, 2000).items.find(i => i.test === 'kneeFlexion');
check('PS-2 an entered knee bend meets an ordinary phase-1 check', ev.met, JSON.stringify(ev));
check('PS-2 its working margin is the camera\'s, since the instrument is unknown', errorBand('kneeFlexion', 'entered') === errorBand('kneeFlexion', 'camera'));

// PS-3 not where only measured readings count; the clinician's goniometer does
const cuff = { cond: 'cuff', phase: 1, injured: 'R', startedAt: 0, phaseStartedAt: 0, checkins: [], tests: [], psfs: [], notes: [] };
recordReading(cuff, { test: 'shoulderFlexion', value: 170, side: 'R' }, 1000);
const g1 = evaluatePhase(COND.cuff, 1, cuff, 2000).items.find(i => i.test === 'shoulderFlexion');
check('PS-3 a typed-in reading does not pass a phone-or-clinician-only check, and says so', !g1.met && /nor do readings you type in/.test(g1.detail), JSON.stringify(g1));
applyClinician(cuff, { type: 'rom', test: 'shoulderFlexion', name: 'Shoulder forward raise', value: 165, side: 'R' }, { name: 'Dr C', role: 'Physiotherapist' }, 3000);
const g2 = evaluatePhase(COND.cuff, 1, cuff, 4000).items.find(i => i.test === 'shoulderFlexion');
check('PS-3 the clinician\'s goniometer reading does pass it', g2.met, JSON.stringify(g2));
check('PS-3 stored and logged under the clinician\'s name', cuff.tests[1].method === 'clinician' && cuff.tests[1].by === 'Dr C' && /Dr C \(Physiotherapist\): goniometer reading, Shoulder forward raise \(right\): 165°/.test(cuff.notes.slice(-1)[0].text));
check('PS-3 the clinician\'s margin is tighter than the camera\'s', errorBand('kneeFlexion', 'clinician') < errorBand('kneeFlexion', 'camera'));

// PS-4 the report says how each reading was taken
const txt = reportText(reportData({ ...cuff, sane: [], groc: [], strength: [], kneeTests: [] }, { name: 'A' }, 5000));
check('PS-4 the report names the clinician goniometer and the typed-in reading', /clinician goniometer/.test(txt) && /entered by the patient/.test(txt), txt.split('\n').filter(l => /Shoulder|shoulder/.test(l)).join(' | '));

function sameDay(a, b) { return new Date(a).toDateString() === new Date(b).toDateString(); }
console.log(fails ? `${fails} FAILED` : 'rehab-reminders: all pass'); if (fails) process.exit(1);
