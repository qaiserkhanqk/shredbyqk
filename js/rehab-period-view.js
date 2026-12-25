// Injury & Recovery reports: the words (Injury & Recovery brief 02, 25 Dec 2026).
//
// Turns the read model (js/rehab-period.js buildRehabPeriod) into what a member reads: three plain answers first, then
// eight technical sections. One structure feeds the screen, the printable page and the private export, so the three can
// never disagree. Fixed wording only: no language model writes or rewrites any of it, and a sentence appears only when
// the record behind it exists. Nothing here changes a plan.
//
// Every figure carries where it came from (SOURCES). "Unknown" and "not recorded" are said plainly; a missing answer is
// never drawn as 0. The words "accurate", "validated", "diagnose", "treat" and "cure" are not used.
// Urdu for every sentence here: js/ur-cards-dict.js (the "reports" block); tests/ur-coverage.test.mjs checks it.
import { DOMAINS, SENSITIVE_DOMAINS, addDays } from './rehab-period.js';
import { realChange } from './assess.js';

const t = (s, ...a) => { let i = 0; return s.replace(/\{\}/g, () => String(a[i++] ?? '')); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
/** '2026-12-30' → '30 Dec 2026'. Local dates are formatted by hand, so the phone's own zone can never shift them. */
export const dayText = d => (d ? `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}` : '');
const shortDay = d => (d ? `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]}` : '');
/** The period as a member reads it: '28 Dec 2026 to 3 Jan 2027', or 'December 2026'. */
export const rangeText = r => (r.cadence === 'month' ? `${MONTHS[+r.start.slice(5, 7) - 1]} ${r.start.slice(0, 4)}` : `${dayText(r.start)} – ${dayText(addDays(r.end, -1))}`);
/** An instant as a date and time in the reporting zone. */
export function stampText(at, zone) {
  try { return new Intl.DateTimeFormat('en-GB', { timeZone: zone, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at); } catch { return new Date(at).toISOString(); }
}

/** Where a figure came from. Shown beside every figure. */
export const SOURCES = Object.freeze({
  member: 'Member-reported', camera: 'Camera estimate', sensor: 'Phone sensor estimate', clinician: 'Clinician-measured',
  device: 'Imported device', calculated: 'Calculated', order: 'Verified order', plan: 'Programme record', mode: 'Entered in clinician mode',
});
export const DOMAIN_TITLES = Object.freeze({
  goal: 'Goal and daily function', symptoms: 'Symptoms and response', movement: 'Movement and camera', plan: 'Plan and what was done',
  clinical: 'Clinical status', decisions: 'Safety and decisions', connected: 'Connected factors', next: 'Next week',
});
const AREA_SIDE = e => (!e.area ? (e.condName || 'Programme') : e.side === 'L' ? t('Left {}', String(e.area).toLowerCase()) : e.side === 'R' ? t('Right {}', String(e.area).toLowerCase()) : e.area);
const sided = (name, side) => (side === 'L' ? t('{}, left side', name) : side === 'R' ? t('{}, right side', name) : name);
const row = (label, value, source = '', note = '') => ({ label, value, source, note });
const range = r => (r.min === r.max ? t('Every answer was {}/10. Answers: {}.', r.min, r.n) : t('Lowest {}/10, highest {}/10. Answers: {}.', r.min, r.max, r.n));

/* ---------- The eight sections for one episode ---------- */
function goalRows(e, rec) {
  const g = e.domains.goal, out = [], wk = rec.cadence === 'week';
  out.push(row('Your goal', g.text || 'Not set.', SOURCES.member, g.fromActivity ? 'Taken from the first activity you listed.' : ''));
  for (const a of g.activities) {
    const v = [];
    if (a.now?.value != null) { v.push(t('Rated {}/10 on {}.', a.now.value, dayText(a.now.day))); if (a.previous?.value != null) v.push(t('Before: {}/10 on {}.', a.previous.value, dayText(a.previous.day))); }
    else if (a.previous?.value != null) v.push(wk ? 'No rating this week.' : 'No rating this month.', t('Last rated {}/10 on {}.', a.previous.value, dayText(a.previous.day)));
    else v.push('Not rated yet.');
    if (a.baseline?.value != null && a.baseline.day !== (a.now || a.previous)?.day) v.push(t('At the start: {}/10 on {}.', a.baseline.value, dayText(a.baseline.day)));
    out.push(row(a.name, v.join(' '), SOURCES.member, 'Higher means easier.'));
  }
  if (!g.activities.length) out.push(row('Everyday activities', 'None listed.', SOURCES.member));
  out.push(row('Activity ratings in this period', String(g.ratings), SOURCES.calculated));
  if (g.sane) out.push(row('Overall rating of the injured part', g.sane.now ? t('Rated {}% on {}.', g.sane.now.value, dayText(g.sane.now.day)) : t('Not rated in this period. Last: {}% on {}.', g.sane.last.value, dayText(g.sane.last.day)), SOURCES.member, '100% means normal.'));
  if (g.groc) out.push(row('Change since you started', g.groc.now ? t('{} on a scale from -7 to +7, on {}.', g.groc.now.value, dayText(g.groc.now.day)) : t('Not rated in this period. Last: {} on {}.', g.groc.last.value, dayText(g.groc.last.day)), SOURCES.member));
  return out;
}
function symptomRows(e, rec) {
  const s = e.domains.symptoms, out = [], wk = rec.cadence === 'week', none = wk ? 'Not recorded this week.' : 'Not recorded this month.';
  out.push(row('Check-ins', String(s.checkins), SOURCES.calculated, 'A check-in is not a session.'));
  for (const [k, label] of [['during', 'Pain during exercise'], ['after', 'Pain after exercise'], ['nextMorning', 'Pain or stiffness next morning']]) {
    const r = s.pain[k], p = s.previous[k];
    out.push(row(label, r ? range(r) : none, SOURCES.member, p ? (wk ? t('Week before: {}', range(p)) : t('Month before: {}', range(p))) : wk ? 'Week before: not recorded.' : 'Month before: not recorded.'));
  }
  if (s.pain.before) out.push(row('Pain before exercise', range(s.pain.before), SOURCES.member));
  if (s.pain.later) out.push(row('Pain later that day', range(s.pain.later), SOURCES.member));
  out.push(row('Your pain limit', s.limit != null ? t('{}/10', s.limit) : 'Not set.', SOURCES.plan));
  if (s.usualMorning != null) out.push(row('Your usual morning level', t('{}/10', s.usualMorning), SOURCES.member));
  out.push(row('Days over your limit', !s.pain.during ? 'Unknown: pain during exercise was not recorded.' : s.flareDays.length ? t('Days: {}. Dates: {}.', s.flareDays.length, s.flareDays.map(shortDay).join(', ')) : 'None recorded.', SOURCES.calculated, 'From your own answers and your pain limit.'));
  return out;
}
const est = r => r.source === 'camera' || r.source === 'sensor';
const reading = (r, x) => (est(r) ? t('About {}{} on {}.', x.value, r.unit, dayText(x.day)) : t('Measured {}{} on {}.', x.value, r.unit, dayText(x.day)));
function movementRows(e, rec) {
  const m = e.domains.movement, out = [], wk = rec.cadence === 'week', noRetest = wk ? 'No comparable retest this week.' : 'No comparable retest this month.';
  for (const r of [...m.tests, ...m.strength]) {
    const v = [], label = sided(r.name, r.side);
    if (r.retested) {
      const now = r.inPeriod[r.inPeriod.length - 1]; v.push(reading(r, now));
      const prev = r.previous || (r.inPeriod.length > 1 ? r.inPeriod[0] : null);
      if (prev) { v.push(est(r) ? t('Before: about {}{} on {}.', prev.value, r.unit, dayText(prev.day)) : t('Before: {}{} on {}.', prev.value, r.unit, dayText(prev.day)));
        let c = null; try { c = r.kind === 'test' ? realChange(r.test, { value: prev.value, method: r.method }, { value: now.value, method: r.method }) : null; } catch { c = null; }
        if (c) v.push(c.real ? 'The change is larger than this measurement\'s usual error.' : 'The change is within this measurement\'s usual error.'); }
      else v.push('First reading: nothing earlier to compare it with.');
    } else v.push(est(r) ? t('Last measured: about {}{} on {}.', r.last.value, r.unit, dayText(r.last.day)) : t('Last measured: {}{} on {}.', r.last.value, r.unit, dayText(r.last.day)), noRetest);
    out.push(row(label, v.join(' '), SOURCES[r.source] || SOURCES.member, t('Readings in this period: {}', r.inPeriod.length)));
  }
  if (!out.length) out.push(row('Movement measurements', ['No measurement on record.', noRetest].join(' '), ''));
  out.push(row('How to read these', 'Camera and phone figures are estimates. A figure is compared only with the same test, side and method.', ''));
  if ([...m.tests, ...m.strength].some(r => r.source === 'clinician')) out.push(row('Clinician figures', 'Entered in clinician mode on this phone. The app cannot check who entered them.', ''));
  return out;
}
function sessionsLine(x) {
  if (x.reason === 'schedule-unavailable') return 'Schedule unavailable: no sessions per week is set.';
  if (x.reason === 'on-hold') return 'None planned: the programme was on hold.';
  if (x.reason === 'none-scheduled') return 'No sessions were scheduled in these days.';
  return t('{} of {} completed.', x.towardPlan, x.planned);
}
function planRows(e) {
  const p = e.domains.plan, x = p.sessions, out = [];
  out.push(row('Phase', p.phase ? t('Phase {} of {}: {}. Since {}.', p.phase.index, p.phase.count, p.phase.name, dayText(p.phase.since)) : 'Unknown.', SOURCES.plan, 'As the plan stands today.'));
  out.push(row('Sessions completed', x.completed ? t('Sessions: {}. Dates: {}.', x.completed, x.days.map(d => shortDay(d.day)).join(', ')) : '0', SOURCES.calculated, 'A session is a day with a pain answer for your exercises, or logged rehab sets.'));
  out.push(row('Planned sessions', sessionsLine(x), SOURCES.calculated, x.perWeek ? (x.scheduleSource === 'reminder-days' ? t('Planned days are your reminder days, {} a week, as the plan is set now.', x.perWeek) : t('Planned days are the usual spread for {} a week, as the plan is set now.', x.perWeek)) : ''));
  if (x.extra > 0) out.push(row('Extra sessions', String(x.extra), SOURCES.calculated, 'Beyond the plan. Not counted towards it.'));
  if (x.whileHeld > 0) out.push(row('Sessions recorded while on hold', String(x.whileHeld), SOURCES.calculated, 'Listed apart. Not counted towards the plan.'));
  if (x.stopped > 0) out.push(row('Sessions stopped early', t('Sessions: {}. Dates: {}.', x.stopped, x.stoppedDays.map(shortDay).join(', ')), SOURCES.plan));
  out.push(row('Days on hold', t('{} of {} days.', p.coverage.heldDays, p.coverage.days), SOURCES.calculated));
  if (p.painLimit != null) out.push(row('Pain limit used', t('{}/10', p.painLimit), SOURCES.plan));
  out.push(row('Exercise swaps and skipped exercises', 'Not recorded by this version of the app.', ''));
  return out;
}
function clinicalRows(e) {
  const c = e.domains.clinical, out = [];
  out.push(row('Status', e.open ? (c.paused ? t('Paused since {}.', dayText(c.paused.day)) : 'Active.') : e.discharged ? t('Completed on {}.', dayText(e.ended)) : t('Ended on {}.', dayText(e.ended)), SOURCES.plan));
  if (!c.holds.length) out.push(row('Holds in this period', 'None.', SOURCES.plan));
  for (const h of c.holds) out.push(row('Hold', h.to ? t('From {} until {}.', dayText(h.from), dayText(h.to)) : t('From {}, still on.', dayText(h.from)), SOURCES.plan));
  out.push(row('Recorded instruction', c.restrictions ? `${c.restrictions.text}${/[.!?]$/.test(c.restrictions.text) ? '' : '.'}` : 'None on record.', c.restrictions ? SOURCES.mode : '', c.restrictions?.day ? t('Entered on {}.', dayText(c.restrictions.day)) : ''));
  out.push(row('Verified order', 'None on file.', '', 'This app has no link to a clinic system yet.'));
  if (c.needsReview) out.push(row('Review', 'A physio review of this plan is advised.', SOURCES.plan));
  if (c.surgeonLed) out.push(row('After surgery', 'Your surgeon\'s instructions come first.', SOURCES.plan));
  if (!c.signOffs.length) out.push(row('Clinician sign-offs', 'None recorded.', ''));
  for (const s of c.signOffs) out.push(row('Clinician sign-off', t('{}. Recorded on {}.', s.label, dayText(s.day)), SOURCES.mode));
  out.push(row('Scans and documents', c.documents ? t('{} on file. Latest added {}.', c.documents.count, dayText(c.documents.lastDay)) : e.open ? 'None on file.' : 'Not kept with an ended programme.', c.documents ? SOURCES.member : '', c.documents ? 'Uploaded by you. The app does not read a scan as a clinician would.' : ''));
  out.push(row('Care team', c.clinicians.length ? c.clinicians.map(x => x.name).join(', ') : 'None recorded.', c.clinicians.length ? SOURCES.mode : ''));
  return out;
}
const LOG_TYPE = { hold: 'Safety hold', phase: 'Phase', flare: 'Flare-up', clinician: 'Clinician entry', log: 'Programme log' };
function decisionRows(e, rec) {
  const d = e.domains.decisions, out = [];
  for (const l of d.log) out.push(row(dayText(l.day), l.text, SOURCES.plan, LOG_TYPE[l.type] || LOG_TYPE.log));
  if (!d.log.length) out.push(row('Safety events and plan changes', rec.cadence === 'week' ? 'None recorded this week.' : 'None recorded this month.', SOURCES.plan));
  if (e.open) out.push(row('Phase', d.phaseMoved ? 'The phase changed in this period. See the entries above.' : d.stayedBecause.length ? t('No change. Still to reach: {}', d.stayedBecause.join('; ')) : 'No change in this period.', SOURCES.calculated));
  return out;
}
function connectedRows(e) {
  const c = e.domains.connected, out = [];
  out.push(row('Other training days', String(c.trainingDays), SOURCES.calculated));
  out.push(row('Runs', String(c.runs), SOURCES.calculated, c.runHeld ? 'Running is paused under your programme.' : ''));
  if (c.sessionsWhileHeld) out.push(row('Exercise recorded while on hold', String(c.sessionsWhileHeld), SOURCES.calculated));
  out.push(row('Sleep, recovery and food', 'Not linked to this report.', ''));
  out.push(row('How to read these', 'Shown side by side only. The app does not say one caused the other.', ''));
  return out;
}
function nextRows(e) {
  const n = e.domains.next, out = [];
  if (!n.open) return [row('This programme', 'It has ended. Nothing is scheduled.', SOURCES.plan)];
  out.push(row('Goal', n.goal || 'Not set.', SOURCES.member));
  out.push(row('Focus', n.paused ? 'On hold. Exercises stay hidden until the hold is cleared.' : n.focus ? `${n.focus.name}. ${n.focus.goal}`.trim() : 'Unknown.', SOURCES.plan));
  if (n.restrictions) out.push(row('Instruction that still applies', n.restrictions, SOURCES.mode));
  out.push(row('Next weekly check-in', n.checkDue ? t('Due now. It fell due on {}.', dayText(n.nextCheck)) : n.nextCheck ? t('Due on {}.', dayText(n.nextCheck)) : 'Not scheduled.', SOURCES.plan));
  out.push(row('What would change the plan', 'Pain over your limit, a warning sign, or an instruction from your clinician.', ''));
  return out;
}
const ROWS = { goal: goalRows, symptoms: symptomRows, movement: movementRows, plan: planRows, clinical: clinicalRows, decisions: decisionRows, connected: connectedRows, next: nextRows };

/* ---------- The three plain answers ---------- */
function summary(e, rec) {
  const d = e.domains, wk = rec.cadence === 'week', changed = [], attention = [], next = [];
  const a = d.goal.activities.find(x => x.now?.value != null && x.previous?.value != null);
  if (a) {
    changed.push(a.now.value > a.previous.value ? t('By your own rating, {} felt easier.', a.name) : a.now.value < a.previous.value ? t('By your own rating, {} felt harder.', a.name) : t('By your own rating, {} felt about the same.', a.name));
    changed.push(t('You rated it {}/10 on {} and {}/10 on {}.', a.now.value, shortDay(a.now.day), a.previous.value, shortDay(a.previous.day)));
  } else if (d.goal.activities.some(x => x.now?.value != null)) changed.push('You gave your first activity rating. There is nothing earlier to compare it with yet.');
  else changed.push(wk ? 'No activity rating this week, so a change cannot be shown.' : 'No activity rating this month, so a change cannot be shown.');
  const x = d.plan.sessions;
  changed.push(x.reason ? `${t('Sessions completed: {}.', x.completed)} ${sessionsLine(x)}` : t('You completed {} of {} planned sessions.', x.towardPlan, x.planned));

  if (d.clinical.paused) attention.push(t('Your programme has been on hold since {}.', dayText(d.clinical.paused.day)));
  if (d.symptoms.flareDays.length) attention.push(t('Pain went over your limit on {} of your session days.', d.symptoms.flareDays.length));
  if (!d.symptoms.pain.during && e.open) attention.push(wk ? 'Pain during exercise was not recorded this week.' : 'Pain during exercise was not recorded this month.');
  if (d.symptoms.pain.during && !d.symptoms.pain.nextMorning) attention.push('No next-morning answer was recorded.');
  if (![...d.movement.tests, ...d.movement.strength].some(r => r.retested)) attention.push(wk ? 'No comparable movement retest this week.' : 'No comparable movement retest this month.');
  if (d.clinical.restrictions) attention.push('Your recorded instruction still applies.');
  if (d.connected.runHeld) attention.push('Running is still paused under your programme.');
  if (d.clinical.needsReview) attention.push('A physio review of this plan is advised.');
  if (!attention.length) attention.push('Nothing new needs attention from these records.');

  if (!e.open) next.push(e.discharged ? t('This programme was completed on {}.', dayText(e.ended)) : t('This programme ended on {}.', dayText(e.ended)), 'Nothing is scheduled.');
  else if (d.clinical.paused) next.push('Follow the advice on your Injury & Recovery screen.', 'Exercises stay hidden until the hold is cleared.');
  else { if (d.next.focus) next.push(t('Keep to your plan: {}.', d.next.focus.name)); if (d.next.checkDue) next.push('Your weekly check-in is due now.'); else if (d.next.nextCheck) next.push(t('Your next weekly check-in is due on {}.', dayText(d.next.nextCheck))); if (!next.length) next.push('Open Injury & Recovery to see today\'s plan.'); }
  return { changed, attention, next };
}

/**
 * The report as a member reads it. record: buildRehabPeriod's result. entry: the saved index entry, if any (for the
 * real generation time and any revision). Returns { title, range, status, made, revised, episodes: [{ id, title,
 * sub, summary: { changed, attention, next }, domains: [{ id, title, rows, sensitive }] }], totals, weeks }.
 */
export function reportView(record, { entry = null } = {}) {
  const wk = record.cadence === 'week', final = record.status === 'final', made = entry?.generatedAt ?? record.generatedAt;
  const last = entry?.revisions?.length > 1 ? entry.revisions[entry.revisions.length - 1] : null, first = entry?.revisions?.[0];
  return {
    cadence: record.cadence, start: record.start, end: record.end, zone: record.zone,
    title: wk ? 'Weekly rehab report' : 'Injury & Recovery', range: rangeText(record),
    status: final ? 'Final' : wk ? 'This week so far' : 'Month to date',
    made: final ? t('Made on this phone on {}, when the app was opened.', stampText(made, record.zone)) : t('Worked out just now, on {}. It can still change.', stampText(record.generatedAt, record.zone)),
    revised: last ? t('Updated on {}: a late or corrected entry changed it. Before that it showed {} sessions and {} check-ins.', stampText(last.at, record.zone), first.sessions, first.checkins) : '',
    zoneLine: t('Dates use the {} time zone.', record.zone),
    totals: record.totals,
    weeks: (record.weeks || []).filter(w => w.begun && w.active).map(w => ({ start: w.start, label: `${shortDay(w.from)} – ${shortDay(addDays(w.to, -1))}`, sessions: w.sessions, closed: w.closed, note: w.spansMonths ? 'This week runs across two months. Only its days in this month are counted here.' : '' })),
    episodes: record.episodes.map(e => ({
      id: e.episode, title: AREA_SIDE(e), name: e.condName || 'A programme this version of the app does not know',
      sub: e.domains.plan.phase && e.open ? t('{} · Phase {} of {}', e.domains.plan.phase.name, e.domains.plan.phase.index, e.domains.plan.phase.count) : e.open ? '' : e.discharged ? t('Completed on {}', dayText(e.ended)) : t('Ended on {}', dayText(e.ended)),
      span: e.startedInPeriod ? t('Started on {}.', dayText(e.started)) : '',
      summary: summary(e, record),
      domains: DOMAINS.map(id => ({ id, title: DOMAIN_TITLES[id], sensitive: SENSITIVE_DOMAINS.includes(id), rows: ROWS[id](e, record) })),
    })),
  };
}

/* ---------- On screen ---------- */
const QUESTIONS = { changed: 'What changed in my everyday activity', attention: 'What still needs attention', next: 'My next step and when' };
const rowHtml = r => `<div class="rr-row"><div class="rr-k">${esc(r.label)}</div><div class="rr-v">${esc(r.value)}</div>${r.source || r.note ? `<div class="rr-src">${r.source ? `<span class="rr-tag">${esc(r.source)}</span>` : ''}${r.note ? `<span>${esc(r.note)}</span>` : ''}</div>` : ''}</div>`;
/**
 * The technical sections of one episode as HTML: one native "View technical details" fold (keyboard and screen-reader
 * operable without script), a heading and plain rows per section. Never a chart alone; every figure is text.
 */
export function renderRehabDetails(episode, { open = false, sections = null } = {}) {
  const ds = episode.domains.filter(d => !sections || sections.includes(d.id));
  return `<details class="rr-tech"${open ? ' open' : ''}><summary>View technical details</summary>${ds.map(d => `<section class="rr-dom" data-rr-dom="${d.id}"><h4>${esc(d.title)}</h4>${d.rows.map(rowHtml).join('')}</section>`).join('')}</details>`;
}
const answers = s => Object.keys(QUESTIONS).map(k => `<div class="rr-q"><h4>${esc(QUESTIONS[k])}</h4>${s[k].map(x => `<p>${esc(x)}</p>`).join('')}</div>`).join('');
const head = v => `<p class="rr-meta"><span class="rr-tag">${esc(v.status)}</span> <span class="num" data-no-ur>${esc(v.range)}</span></p><p class="rr-made">${esc(v.made)}</p>${v.revised ? `<p class="rr-made">${esc(v.revised)}</p>` : ''}`;
const episodeHtml = (e, opts) => `<section class="rr-ep" data-rr-episode="${esc(e.id)}"><h3>${esc(e.title)}</h3><p class="rr-sub">${esc(e.name)}</p>${e.sub ? `<p class="rr-sub">${esc(e.sub)}</p>` : ''}${e.span ? `<p class="rr-sub">${esc(e.span)}</p>` : ''}${answers(e.summary)}${renderRehabDetails(e, opts)}</section>`;
const FOOT = 'This report repeats your own records. It is not a diagnosis and it does not change your plan.';
/** The weekly rehab report: the three answers first, technical details one tap away. One section per injury. */
export function weeklyHtml(v, opts = {}) {
  return `<div class="rr" id="rrReport" data-rr-cadence="week" data-rr-start="${esc(v.start)}"><h2 class="display h2" id="rrTitle">${esc(v.title)}</h2>${head(v)}${v.episodes.map(e => episodeHtml(e, opts)).join('')}<p class="rr-foot">${esc(v.zoneLine)}</p><p class="rr-foot">${esc(FOOT)}</p></div>`;
}
/** The "Injury & Recovery" chapter of the monthly report, at full depth: every injury, every section, week by week. */
export function chapterHtml(v, opts = {}) {
  const weeks = v.weeks.length ? `<section class="rr-weeks"><h4>Week by week</h4>${v.weeks.map(w => `<div class="rr-row"><div class="rr-k"><span class="num" data-no-ur>${esc(w.label)}</span></div><div class="rr-v">${esc(t('Sessions completed: {}.', w.sessions))}</div><div class="rr-src">${w.closed ? `<button type="button" class="linkish" data-rr-week="${esc(w.start)}">Open this week's report</button>` : '<span>This week is still running.</span>'}${w.note ? `<span>${esc(w.note)}</span>` : ''}</div></div>`).join('')}</section>` : '';
  return `<section class="rr rr-chapter" id="rrChapter" data-rr-cadence="month" data-rr-start="${esc(v.start)}"><h3 class="display" id="rrChapterTitle">${esc(v.title)}</h3>${head(v)}<p class="rr-sub">${esc([t('Rehab sessions completed: {}.', v.totals.sessions), t('Check-ins: {}.', v.totals.checkins)].join(' '))}</p>${weeks}${v.episodes.map(e => episodeHtml(e, opts)).join('')}<p class="rr-foot">${esc(v.zoneLine)}</p><p class="rr-foot">${esc(FOOT)}</p></section>`;
}

/* ---------- Private export ---------- */
/** The sections ticked by default in an export: the sensitive ones start unticked. */
export const defaultSections = () => DOMAINS.filter(d => !SENSITIVE_DOMAINS.includes(d));
/**
 * Plain text of exactly what the member chose: these sections, these injuries, this period. `recipient` is whatever
 * the member typed; it is written at the top and sent nowhere. Returns the text that the preview shows and the file holds.
 */
export function exportText(v, { sections = defaultSections(), episodes = null, summary: withSummary = true, recipient = '' } = {}) {
  const L = [`${v.title} · ${v.range} · ${v.status}`, v.made];
  if (v.revised) L.push(v.revised);
  if (recipient.trim()) L.push(t('Prepared by the member for: {}', recipient.trim()));
  L.push(v.zoneLine, '');
  for (const e of v.episodes) {
    if (episodes && !episodes.includes(e.id)) continue;
    L.push(`== ${e.title} · ${e.name} ==`); if (e.sub) L.push(e.sub);
    if (withSummary) for (const k of Object.keys(QUESTIONS)) { L.push('', QUESTIONS[k]); for (const x of e.summary[k]) L.push(`- ${x}`); }
    for (const d of e.domains) { if (!sections.includes(d.id)) continue; L.push('', `-- ${d.title} --`); for (const r of d.rows) L.push(`${r.label}: ${r.value}${r.source ? ` [${r.source}]` : ''}${r.note ? ` (${r.note})` : ''}`); }
    L.push('');
  }
  L.push(FOOT);
  return L.join('\n');
}
/** A file name with no name, condition or body part in it. */
export const exportName = v => `recovery-report-${v.cadence}-${v.start}.txt`;
