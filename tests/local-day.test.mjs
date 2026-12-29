// The member's own calendar day (25 Dec 2026, five-star batch 4: Pakistan and UAE fit).
// Dubai is 4 hours ahead of UTC and Karachi 5. Screens that made a day key in UTC had "yesterday" from midnight until
// 04:00 or 05:00. Every check here uses a time just after local midnight, where the UTC day and the local day differ.
// Run under BOTH zones:
//   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai   node tests/local-day.test.mjs
//   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Karachi node tests/local-day.test.mjs
import { readFileSync } from 'node:fs';
import { localDay, localMonth, addDay } from '../js/local-day.js';
import * as DIN from '../js/daily-inputs.js';
import { streak } from '../js/posturefix.js';
import { validateNote } from '../js/genes.js';
import { monthChallenges, yearInReview, fitnessFreshness } from '../js/runtrack.js';
import { progesteroneDate } from '../js/bloods-tests.js';
import * as goals from '../js/goals.js';
import { addGratitude } from '../js/reflect.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const src = f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
const tzMin = -new Date(2026, 11, 25, 12).getTimezoneOffset();
console.log(`time zone: ${process.env.TZ || '(system)'} · ${tzMin / 60} h ahead of UTC`);
check('this run is in a zone ahead of UTC (Dubai +4 or Karachi +5), so the two days can differ', tzMin >= 240, tzMin);

/* ---------- the helper ---------- */
const NIGHT = new Date(2026, 11, 25, 1, 30).getTime(); // 01:30 on 25 Dec, local: still 24 Dec in UTC
check('01:30 local on 25 Dec is still 24 Dec in UTC (the case that went wrong)', new Date(NIGHT).toISOString().slice(0, 10) === '2026-12-24');
check('localDay gives the phone\'s own day', localDay(NIGHT) === '2026-12-25', localDay(NIGHT));
check('one minute before and after local midnight are different days', localDay(new Date(2026, 11, 24, 23, 59).getTime()) === '2026-12-24' && localDay(new Date(2026, 11, 25, 0, 1).getTime()) === '2026-12-25');
check('a Date works as well as a number', localDay(new Date(NIGHT)) === '2026-12-25');
check('a known zone offset is used when given (a reading taken 5 h ahead of UTC)', localDay(Date.UTC(2026, 11, 24, 20, 30), 300) === '2026-12-25' && localDay(Date.UTC(2026, 11, 24, 20, 30), 0) === '2026-12-24');
check('localMonth: 00:30 on 1 January is January', localMonth(new Date(2027, 0, 1, 0, 30).getTime()) === '2027-01');
check('addDay moves a key across a month and a year end', addDay('2026-12-31', 1) === '2027-01-01' && addDay('2026-03-01', -1) === '2026-02-28' && addDay('2026-12-25', 0) === '2026-12-25');
check('js/daily-inputs.js shares the same helper (one rule, not two)', DIN.localDay === localDay && DIN.addDay === addDay);

/* ---------- posture streak ---------- */
check('posture: today and yesterday done, read at 01:30 = 2 days in a row', streak(['2026-12-24', '2026-12-25'], new Date(NIGHT)) === 2, streak(['2026-12-24', '2026-12-25'], new Date(NIGHT)));
check('posture: only yesterday done, read at 01:30 = 1 (the streak is still alive)', streak(['2026-12-24'], new Date(NIGHT)) === 1);
check('posture: last done two days ago = 0', streak(['2026-12-23'], new Date(NIGHT)) === 0);
check('posture: a fix ticked at 01:30 counts for that day at 13:00 the same day', streak([localDay(NIGHT)], new Date(2026, 11, 25, 13)) === 1);
{ const app = src('app.js');
  check('Home posture card writes the local day', /const P = S\.posture, today = localDay\(\);/.test(app)); }

/* ---------- gene note date ---------- */
{ const ok = { adult: true, consent: true, today: new Date(NIGHT) }, note = d => validateNote({ lab: 'City Lab', date: d, test: 'A test', text: 'What I was told.' }, ok);
  check('gene note dated today, entered at 01:30: accepted (it was refused as "in the future")', note('2026-12-25').ok === true, note('2026-12-25'));
  check('gene note dated tomorrow: still refused', note('2026-12-26').ok === false && /future/.test(note('2026-12-26').error)); }

/* ---------- run days ---------- */
{ const run = (y, m, d, h, mi, km = 5) => ({ at: new Date(y, m, d, h, mi).getTime(), distM: km * 1000, movingSec: km * 360 });
  // 23:30 on the 5th and 00:30 on the 6th are one UTC day in both zones, and two local days.
  const two = [run(2027, 0, 5, 23, 30), run(2027, 0, 6, 0, 30)];
  const jan = monthChallenges(two, new Date(2027, 0, 20, 12).getTime()).find(c => c.kind === 'days');
  check('two runs either side of midnight are two run days', jan.have === 2, jan.have);
  const early = monthChallenges([run(2027, 0, 1, 0, 30, 6)], new Date(2027, 0, 20, 12).getTime());
  check('a run at 00:30 on 1 January counts in January (it was left out of every month)', early.find(c => c.kind === 'km').have === 6 && early.find(c => c.kind === 'days').have === 1, early.map(c => c.have));
  const dec = monthChallenges([run(2027, 0, 1, 0, 30, 6)], new Date(2026, 11, 20, 12).getTime());
  check('and not in December', dec.find(c => c.kind === 'km').have === 0);
  check('the year card counts the same two days', yearInReview(two, 2027).days === 2, yearInReview(two, 2027)?.days);
  const end = new Date(2026, 11, 25, 1, 30).getTime(), ff = fitnessFreshness({ '2026-12-25': 50, '2026-12-24': 20 }, { days: 3, end });
  check('training load: the last day of the chart is the local today, read at 01:30', ff.at(-1).day === '2026-12-25' && ff.at(-1).load === 50 && ff.at(-2).day === '2026-12-24' && ff.at(-2).load === 20 && ff[0].day === '2026-12-23', ff.map(x => x.day));
  check('the load map is keyed by the local day too (Hybrid progress)', /const k = localDay\(l\.at\); out\[k\]/.test(src('hybrid-ui.js'))); }

/* ---------- small daily steps: three good things written after midnight ---------- */
{ const r = addGratitude({}, ['A good walk'], NIGHT), S = { profile: { goal: 'recomp', also: ['mind'] }, reflect: { gratitude: r.gratitude.map(g => ({ day: g.day, items: g.items })) }, calm: [] };
  check('three good things saved at 01:30 are filed under the local day', r.gratitude[0].day === '2026-12-25', r.gratitude[0].day);
  const step = goals.plan(S.profile, S, NIGHT + 60e3).today.find(x => x.id === 'mind'), done = step?.done;
  check('and tick the Mind step for that day (matched by day key alone)', done === true, goals.plan(S.profile, S, NIGHT + 60e3)); }

/* ---------- blood test timing, date pickers, report dates ---------- */
{ const realNow = Date.now; Date.now = () => NIGHT; const RealDate = Date;
  // progesteroneDate's default "today" is read from the clock: freeze it at 01:30 local.
  globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [NIGHT])); } static now() { return NIGHT; } };
  let got; try { got = progesteroneDate(['2026-10-19', '2026-11-16', '2026-12-14']); } finally { globalThis.Date = RealDate; Date.now = realNow; }
  // 28-day cycles: next start 11 Jan 2027, so the date is 4 Jan 2027 on either reading of today; the default must be a local key.
  check('progesterone date still works with the clock at 01:30', got === '2027-01-04', got);
  check('its default "today" is the local day', /today = localDay\(\)\)/.test(src('bloods-tests.js'))); }
for (const [f, re, what] of [
  ['bloods-ui.js', /\$\('#lgbDate'\)\.value = localDay\(\);/, 'the blood result date starts on the local today'],
  ['rehab-scan-ui.js', /max="\$\{localDay\(\)\}"/, 'rehab scan details: today can be picked after midnight'],
  ['app.js', /id="aDate" max="\$\{localDay\(\)\}"/, 'surgery or injury date at rehab start: today can be picked after midnight'],
  ['app.js', /id="clDate" aria-label="Date" max="\$\{localDay\(\)\}"/, 'surgery or injury date in clinician mode: the same'],
  ['rehab.js', /const d8 = at => localDay\(at\);/, 'rehab report dates are the local day'],
  ['bioscan-ui.js', /key = localDay\(d\);/, 'the body-scan reminder is keyed by the local day'],
  ['goals.js', /g\.day === localDay\(now\)/, 'the Mind step matches the local day'],
  ['sync.js', /last_food: lastFood \? localDay\(lastFood\) : null/, 'last food day sent to the coach is the local day'],
  ['sync.js', /last_train: lastT \? localDay\(lastT\) : null/, 'last training day sent to the coach is the local day'],
  ['backup-ui.js', /shred-backup-\$\{localDay\(now\)\}/, 'the backup file is named for the local day'],
]) check(what, re.test(src(f)));

// 26 Dec 2026, deliberate change: the Injury & Recovery upload (three buttons) replaced the scan form that had its own date
// box, so there is no max to read there. The date is asked in rehab-scan-ui.js, checked above. If a box comes back, this
// fails until it uses the local day.
for (const f of ['rehab-imaging-ui.js', 'rehab-report-intake.js']) check(`${f}: no date box of its own, or one that ends on the local day`, !/type="date"/.test(src(f)) || /max="\$\{localDay\(\)\}"/.test(src(f)));

/* ---------- nothing member-facing still reads "now" as a UTC day ---------- */
{ // What may still use a UTC key, and why. Everything else in js/ must not build a day key from the clock in UTC.
  const ALLOWED = {
    'bloods.js': 'the day of an older typed result, read back from its stored noon, and the days one moment can be on earth: never "today"',
  // 26 Dec 2026 (Longevity brief): both read once and are sums on a day key, never on the clock.
  'lg-history.js': 'checks that a saved day key is a real date', 'lg-month.js': 'the Monday of the week a day key falls in',
    'assess.js': 'clinician CSV export of saved pairs', 'calibrate.js': 'food-photo calibration CSV (owner tool)', 'squad.js': 'coach squad CSV', 'coach-squad.js': 'coach squad CSV file name',
    'coach-page.js': 'coach query window (14 days back)', 'coach-perflab.js': 'retest date stored and read at 09:00 UTC, consistently', 'dash.js': 'coach demo data',
    'rehab-share.js': 'clinician report file name', 'reliability.js': 'unreadable-copy file name', 'talk-ui.js': 'export file names', 'vitals.js': 'CSV file name',
    'app.js': 'season event (stored at local noon, so the UTC date is the same date) and one CSV file name',
    'cycle-care.js': 'arithmetic on a day key at noon UTC', 'daily-inputs.js': 'none left (moved to local-day.js)', 'health.js': 'zone-adjusted key and key arithmetic', 'hormones-ui.js': 'zone-adjusted',
    'hormones.js': 'zone-adjusted key and key arithmetic', 'lg-core.js': 'key arithmetic', 'personal-model-app.js': 'key validation', 'personal-model.js': 'index to key',
    'scenarios.js': 'key arithmetic', 'walking.js': 'zone-adjusted', 'wear-cloud.js': 'zone-adjusted', 'workout-evidence.js': 'key validation', 'local-day.js': 'the helper itself (zone-adjusted, and key arithmetic)',
    'bloods-tests.js': 'key arithmetic on the cycle dates', 'rehab-period.js': 'arithmetic on day keys at midnight UTC; the day itself comes from calendar(zone)', 'runtrack.js': 'none left',
  };
  const { readdirSync } = await import('node:fs');
  const files = readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js'));
  const hits = files.filter(f => /toISOString\(\)\.slice\(0, ?10\)/.test(src(f)));
  const unknown = hits.filter(f => !(f in ALLOWED));
  check('every file that still makes a UTC date string is on the reviewed list', unknown.length === 0, unknown);
  const bare = files.filter(f => /new Date\(\)\.toISOString\(\)\.slice\(0, ?10\)/.test(src(f)) && !['app.js', 'vitals.js', 'coach-squad.js'].includes(f));
  check('no module reads "today" from the clock as a UTC day (file names in three files aside)', bare.length === 0, bare);
  check('app.js: the only "today in UTC" left is a CSV file name', (src('app.js').match(/new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/g) || []).length === 1 && /shred-accuracy-pairs-\$\{new Date\(\)\.toISOString\(\)\.slice\(0, 10\)\}/.test(src('app.js'))); }
check('the new module is in the offline file list', /'js\/local-day\.js'/.test(readFileSync(new URL('../sw.js', import.meta.url), 'utf8')));

console.log(fails ? `\n${fails} of ${n} failed` : `\nlocal-day: all ${n} pass`);
process.exit(fails ? 1 : 0);
