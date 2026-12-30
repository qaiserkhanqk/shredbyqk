// What the rehab screen adds on top of the dashboard js/app.js draws (five-star build-out, rehab, 22 Dec 2026).
// One call after the dashboard's HTML is in place (mountRehabNow), one on the start screen (mountPast), and two
// helpers for the report sheet (recordHtml, recordText). All logic is in the pure modules this file imports:
//   js/rehab-stop.js       which hold leads, and whether exercises are offered at all
//   js/rehab-adherence.js  sessions planned against done, week by week
//   js/rehab-trend.js      pain and function as dated points
//   js/rehab-why.js        why each exercise is in today's list
// This file only moves and adds DOM. It saves nothing and changes no rule. Browser test: tests/rehab-now-ui.cjs.
import { rehabHolds, sessionOffered, startIsMain } from './rehab-stop.js';
import { adherence, adherenceWords, adherenceRows, WEEK_WORDS } from './rehab-adherence.js';
import { trendView, trendText, trendCsv, SCALES } from './rehab-trend.js';
import { whyLines } from './rehab-why.js';
import { LIB } from './library.js';
import { seePhysioWhen, NO_CLEARANCE } from './rehab-progress.js';
import { COND, classState } from './rehab.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const isoShort = iso => { const [y, m, d] = String(iso).split('-').map(Number); return day(new Date(y, m - 1, d).getTime()); };
const html = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };

function adherenceCard(plan, now, S) {
  const a = adherence(plan, { now, S }); if (!a) return '';
  const w = adherenceWords(a), shown = a.weeks.slice(-8);
  const mark = x => `<li class="rh-wk ${x.state}"><span aria-hidden="true">${x.state === 'paused' ? '–' : `${x.done}/${x.planned}`}</span><span class="sr-only">Week of ${esc(day(x.first ? Math.max(x.start, a.since) : x.start))}: ${x.done} of ${x.planned} planned, ${WEEK_WORDS[x.state]}</span><small aria-hidden="true">${esc(day(x.first ? Math.max(x.start, a.since) : x.start))}</small></li>`;
  return `<div class="card stack" id="rhAdherence"><span class="eyebrow">Sessions: planned and done</span><b id="rhAdhHead">${esc(w.headline)}</b>
    ${a.weeks.length > 1 || a.total ? `<ul class="rh-weeks" aria-label="Sessions done out of sessions planned, by week">${shown.map(mark).join('')}</ul>` : ''}
    ${w.lines.map(l => `<span class="muted small">${esc(l)}</span>`).join('')}
    <span class="muted small">A session counts on a day you check in after it. Planned is the ${a.want} a week set for this programme.</span></div>`;
}

function trendTables(plan, limit) {
  const v = trendView(plan, { limit });
  const pain = v.pain.total ? `<table class="rp" id="rhPainTable"><caption class="small muted">Pain by session day. ${esc(SCALES.pain.scale)}${v.painLimit != null ? ` Programme pain limit during exercise: ${v.painLimit}/10.` : ''}</caption>
    <tr><th scope="col">Date</th><th scope="col">During</th><th scope="col">After</th><th scope="col">Next morning</th></tr>
    ${v.pain.rows.map(r => `<tr><td>${esc(isoShort(r.date))}</td><td>${r.during}/10</td><td>${r.after == null ? '–' : r.after + '/10'}</td><td>${r.nextMorning == null ? '–' : r.nextMorning + '/10'}</td></tr>`).join('')}</table>
    ${v.pain.total > v.pain.rows.length ? `<p class="muted small">Latest ${v.pain.rows.length} of ${v.pain.total} session days. The data export has all of them.</p>` : ''}` : '';
  const func = v.func.total ? `<table class="rp" id="rhFuncTable"><caption class="small muted">Function ratings. Daily activities: ${esc(SCALES.psfs.scale)}</caption>
    <tr><th scope="col">Date</th><th scope="col">Rating</th><th scope="col">Value</th></tr>
    ${v.func.rows.map(r => `<tr><td>${esc(isoShort(r.date))}</td><td>${esc(r.name)}</td><td>${esc(r.text)}${r.by === 'clinician mode' ? ' <small>(clinician mode)</small>' : ''}</td></tr>`).join('')}</table>` : '';
  return { v, pain, func };
}

/**
 * Called once after renderRehabDashboard has filled `root` (#rehabActive).
 * ctx: { S, scan, list: [[id, dose]], changes, flare, now, save(name, text, type), fileName() }
 */
export function mountRehabNow(root, ctx = {}) {
  const S = ctx.S || {}, p = S.rehab?.active; if (!root || !p) return null;
  const c = COND[p.cond], now = ctx.now ?? Date.now();
  const holds = rehabHolds(S, { scan: ctx.scan || null }), top = holds[0] || null, offered = sessionOffered(S, { scan: ctx.scan || null });
  root.dataset.hold = top ? top.id : '';

  // 1. The hold leads. A pause or a scan stop already has its own notice lower down: move that same notice to the top
  //    (no second wording). A review or an open warning already leads. The other two get one short line.
  if (top) {
    const own = top.id === 'paused' ? root.querySelector('#rehabPaused') : top.id === 'scan-stop' ? root.querySelector('#scanStop') : null;
    if (own) root.prepend(own);
    else if (top.id === 'restrictions' || top.id === 'ease') root.prepend(html(`<div class="alert ${top.id === 'restrictions' ? 'assess' : 'urgent'}" id="rhHold" data-hold="${top.id}"><b>${esc(top.title)}</b><span class="small">${esc(top.text)}</span></div>`));
  }
  // 2. No exercise is offered under a stop: the rows stay readable but do not open, and Start is not shown.
  if (!offered) {
    root.querySelectorAll('#rehabExList [data-train], #rsStart').forEach(b => { b.removeAttribute('data-train'); b.disabled = true; b.setAttribute('aria-disabled', 'true'); b.classList.add('rh-held'); });
    root.querySelector('#rehabSession')?.remove();
    const ex = root.querySelector('#rehabExList');
    // 25 Dec 2026 (requirement 11): an open emergency or urgent warning sign is a stop too; the tests and classes on this
    // screen are exercise as well, so their buttons go with the rows. Check-in, Stop, the report and Clinician mode stay.
    root.querySelectorAll('[data-romtest], [data-strength], #goKneeTest, #tfDash').forEach(b => { b.disabled = true; b.setAttribute('aria-disabled', 'true'); b.classList.add('rh-held'); });
    const heldWhy = top?.id === 'warning' ? 'The exercises and tests can\'t be started until a physio or doctor has checked the warning sign and marked it in Clinician mode.' : 'The exercises can\'t be started until a physio or doctor has checked you and restarted the programme.';
    if (ex && !ex.querySelector('#rhHeldNote')) ex.querySelector('.eyebrow')?.after(html(`<p class="small" id="rhHeldNote" style="margin:6px 0 0"><b>On hold.</b> ${esc(heldWhy)}</p>`));
  } else if (!startIsMain(S, { scan: ctx.scan || null })) {
    const s = root.querySelector('#rsStart'); if (s) { s.classList.remove('cta'); s.classList.add('ghost'); s.dataset.demoted = top.id; } // the advice above is the main thing; Start stays available
  }

  // 3. Sessions planned and done, after the programme card.
  const file = root.querySelector('.patient-file'), adh = adherenceCard(p, now, ctx.S);
  if (file && adh) file.after(html(adh));

  // 4. Why these exercises, under the list.
  const exList = root.querySelector('#rehabExList');
  if (exList && c && offered && ctx.list?.length) {
    const lines = whyLines(ctx.list, LIB, { phase: c.phases[p.phase], phaseNo: p.phase + 1, changes: ctx.changes || [], flare: !!ctx.flare, cls: classState(c, p), limitDeg: p.restrictions?.fields?.flexionLimitDeg });
    const items = ctx.list.filter(([id]) => lines[id]).map(([id]) => `<li><b>${esc(LIB[id].name)}.</b> ${esc(lines[id].text)}</li>`).join('');
    if (items) (exList.querySelector('.ex-row')?.parentElement || exList).after(html(`<details class="fold" id="rhWhy" style="margin-top:8px"><summary class="small">Why these exercises</summary><ul class="small" style="margin:6px 0 0;padding-left:18px">${items}</ul><p class="muted small" style="margin:6px 0 8px">From your programme's phase and the exercise library. It is not a diagnosis.</p></details>`));
  }

  // 5. Pain and function by date, before "Tests and scores".
  const { v, pain, func } = trendTables(p, 14), more = root.querySelector('#rehabMore');
  const trend = html(`<details class="card fold" id="rhTrend"><summary>Pain and function by date</summary>
    ${v.empty ? '<p class="muted small" id="rhTrendEmpty" style="margin:8px 0">Nothing to show yet. Each session check-in and weekly check-in adds a dated row here.</p>' : `${pain}${func}
    <p class="muted small" style="margin:8px 0 0">These are the numbers you entered, by date. The app gives no verdict on them here: read them with your physio or doctor.</p>
    <button class="ghost" type="button" id="rhTrendCsv" style="margin:8px 0">Export these rows (CSV)</button>`}</details>`);
  if (more) more.before(trend); else root.append(trend);
  // 6. When to see a physio (build 2, 23 Dec 2026). Always there, folded: the app never clears anyone for sport.
  const see = seePhysioWhen(p, c, { flagOpen: !!ctx.flagOpen, review: !!ctx.review });
  trend.after(html(`<details class="card fold" id="rhSeePhysio"><summary>When to see a physio</summary><ul class="small" style="margin:8px 0 0;padding-left:18px">${see.map(l => `<li>${esc(l)}</li>`).join('')}</ul><p class="muted small" id="rhNoClear" style="margin:8px 0">${esc(NO_CLEARANCE)}</p></details>`));
  const csvBtn = trend.querySelector('#rhTrendCsv');
  if (csvBtn && ctx.save) csvBtn.onclick = () => ctx.save(`${ctx.fileName?.() || 'rehab-record'}-by-date.csv`, trendCsv(p), 'text/csv');
  return { holds, offered };
}

/** A programme id this version does not know (an older or newer build wrote it): say so, offer nothing, keep the record. */
export const unknownHtml = () => '<div class="alert assess" id="rhUnknown"><b>This programme can\'t be opened</b><span class="small">This version of the app does not know this programme, so it shows no exercises for it. Your records are kept. Update the app, or ask your physio or doctor what to do in the meantime.</span></div>';

/** Extra sections for the printed / shared report: the dated rows and the week-by-week sessions. */
export function recordHtml(plan, { now = Date.now(), S = null } = {}) {
  if (!plan) return '';
  const { v, pain, func } = trendTables(plan, 28), rows = adherenceRows(adherence(plan, { now, S }));
  if (v.empty && !rows.length) return '';
  return `<div class="report" id="rhRecord">${pain ? `<h4>Pain by date</h4>${pain}` : ''}${func ? `<h4>Function ratings by date</h4>${func}` : ''}
    ${rows.length ? `<h4>Sessions by week</h4><table class="rp" id="rhWeeksTable"><tr><th scope="col">Week of</th><th scope="col">Planned</th><th scope="col">Done</th><th scope="col">Note</th></tr>${rows.slice(0, 26).map(r => `<tr><td>${esc(isoShort(r.weekOf))}</td><td>${r.planned}</td><td>${r.done}</td><td>${esc(r.note)}</td></tr>`).join('')}</table>
    <p class="small muted">A session is a day with a finished session. A stopped one is not counted. Planned is the programme's sessions per week as now set.</p>` : ''}</div>`;
}
export function recordText(plan, { now = Date.now(), S = null } = {}) {
  if (!plan) return '';
  const t = trendText(plan), rows = adherenceRows(adherence(plan, { now, S })), L = [];
  if (t) L.push(t);
  if (rows.length) { if (L.length) L.push(''); L.push('Sessions by week (week of · planned · done):'); for (const r of rows.slice(0, 26).reverse()) L.push(`${r.weekOf} · ${r.planned} · ${r.done}${r.note ? ` · ${r.note}` : ''}`); }
  return L.join('\n');
}
export { trendCsv };

/** Start screen: ended programmes keep a report the person can still open, print or export. open(plan) shows it. */
export function mountPast(root, { S, open } = {}) {
  const past = (S?.rehab?.history || []).filter(h => h && COND[h.cond] && Number.isFinite(h.startedAt));
  if (!root || !past.length || !open) return 0;
  const shown = [...past].sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0)).slice(0, 6);
  const card = html(`<div class="card stack" id="rhPast"><span class="eyebrow">Your past programmes</span>
    ${shown.map((h, i) => `<div class="row"><div><b class="small">${esc(COND[h.cond].name)}</b><br><span class="muted small">${esc(day(h.startedAt))} to ${h.endedAt ? esc(day(h.endedAt)) : 'ended'}</span></div><button type="button" class="ghost" data-past="${i}">Report</button></div>`).join('')}
    <span class="muted small">Your records are kept. Open one to print it or export it for your physio.</span></div>`);
  root.append(card);
  card.querySelectorAll('[data-past]').forEach(b => { b.onclick = () => open(shown[+b.dataset.past]); });
  return shown.length;
}
