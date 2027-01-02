// Biomechanics Scan on screen (logic: js/bioscan.js). Three places:
//  #bsHome    Home card while a scan is due. Right after sign-up it is the "now or later" offer.
//  #bsRemind  Train card after the first logged set of a session, when the scan is due ("You're warmed up").
//  results    the Biomechanics section of the scan's result sheet: scan + training sets together, change since
//             last month, and the 3D body (from the server analysis when it is switched on).
import * as BS from './bioscan.js';
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAY = 864e5;
let H = null; // { S(), LIB, persist(), startScan(), whole?(), startWhole?(), say?(text) }   whole: this member has One Scan
const whole = () => { try { return H?.whole?.() === true; } catch { return false; } };

export function initBioScan(host) {
  H = host;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-bs]'); if (!b || !H) return;
    const S = H.S(), a = b.dataset.bs;
    if (a === 'start') { hide(); if (whole()) H.startWhole(); else H.startScan(); return; }
    if (a === 'later-home') { (S.bioScan ||= {}).homeLaterAt = Date.now(); }
    if (a === 'later-gym') BS.skip(S);
    H.persist(); render(); hide('#bsRemind');
  });
}
const hide = (sel = '#bsRemind') => { const el = document.querySelector(sel); if (el) el.hidden = true; };

/** Home card: due, and not put off in the last 7 days. all: for the whole scan (One Scan) instead of the moves alone. Pure, for tests. */
export function homeCard(S, now = Date.now(), all = false) {
  if (!(all ? BS.isWholeDue(S, now) : BS.isDue(S, now))) return null;
  const later = S.bioScan?.homeLaterAt || 0; if (now - later < 7 * DAY) return null;
  const first = !BS.lastScan(S) && !S.bioScan?.fullAt;
  if (all) return { eyebrow: first ? 'Your first step' : 'Monthly', title: first ? 'Your first scan' : 'Ready for your monthly scan?', body: 'Pulse, posture, face and hair in one go.', later: 'Later' };
  return {
    eyebrow: first ? 'Your first step · 1 minute' : 'Monthly · 1 minute',
    title: first ? 'Your Biomechanics Scan' : 'Your monthly Biomechanics Scan is due',
    body: first
      ? 'About a minute of guided movements on camera. We find the joints and patterns to work on and put the right exercises into your plan. Do it now, or later at the gym once you\'re warmed up.'
      : 'The same guided movements as last month. See what changed, and your plan updates to match.',
    later: first ? 'Later at the gym' : 'Later',
  };
}

export function render() {
  if (!H) return;
  const el = document.querySelector('#bsHome'); if (!el) return;
  const c = homeCard(H.S(), Date.now(), whole());
  el.hidden = !c;
  if (c) el.innerHTML = `<span class="eyebrow">${esc(c.eyebrow)}</span><b>${esc(c.title)}</b><span class="muted small">${esc(c.body)}</span>
    <div class="btn-row"><button type="button" class="ghost" data-bs="later-home">${esc(c.later)}</button><button type="button" class="cta" data-bs="start" id="bsStartHome">Start the scan</button></div>`;
}

/** After a set is logged (camera or quick log). Shows the gym reminder once per session when the scan is due. */
export function afterSet() {
  if (!H || whole()) return; // One Scan: its one reminder is the Home card
  const S = H.S(), d = new Date(); d.setHours(0, 0, 0, 0);
  const n = (S.sessions || []).filter(s => !s.demo && s.at >= +d).length, key = localDay(d);
  if (!BS.shouldRemind(S, { sessionKey: key, setsThisSession: n })) return;
  BS.markReminded(S, key); H.persist();
  const el = document.querySelector('#bsRemind'); if (!el) return;
  el.innerHTML = `<span class="eyebrow">${BS.NAME} · 1 minute</span><b>You're warmed up. Time for your Biomechanics Scan?</b>
    <span class="muted small">About a minute of guided movements, then your plan updates with what we find. Your workout carries on after.</span>
    <div class="btn-row"><button type="button" class="ghost" data-bs="later-gym">Later</button><button type="button" class="cta" data-bs="start" id="bsStartGym">Start the scan</button></div>`;
  el.hidden = false;
}

const VERDICT_TAG = { agree: ['Scan + sets agree', 'warn'], underLoad: ['Shows under load', 'warn'], scanOnly: ['Seen in scan', 'warn'], setsOnly: ['Seen in sets', 'warn'], watch: ['Watching', ''], clean: ['Steady', 'good'] };

/** The Biomechanics section of the result sheet. */
export function resultsHTML(S, LIB, now = Date.now()) {
  const scan = BS.lastScan(S); if (!scan || scan.fromBodyMap) return '';
  const rows = BS.reconcile(S, LIB, scan, now), prev = BS.previousOf(S, scan), diff = BS.compare(prev, scan);
  const work = rows.filter(r => r.verdict !== 'clean' && r.verdict !== 'watch'), rest = rows.filter(r => r.verdict === 'clean' || r.verdict === 'watch');
  const camSets = rows.reduce((m, r) => Math.max(m, r.sets.total), 0);
  const tag = r => { const [t, c] = VERDICT_TAG[r.verdict]; return `<span class="pill ${c}">${esc(t)}</span>`; };
  return `<div class="card stack bs-result" style="padding:12px 14px;gap:10px">
    <span class="eyebrow">Biomechanics · ${work.length ? `${work.length} thing${work.length === 1 ? '' : 's'} to work on` : 'nothing to work on'}</span>
    ${camSets ? `<span class="muted small">Read together with ${camSets === 1 ? 'your filmed set' : 'your filmed sets'} from the last 4 weeks, so the scan and your daily tracking tell the same story.</span>` : ''}
    ${work.map(r => `<div class="bs-row"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b class="small">${esc(r.short)}</b>${tag(r)}</div><span class="muted small">${esc(r.line)}</span></div>`).join('')}
    ${rest.length ? `<div class="muted small">${rest.map(r => `${esc(r.short)}: ${r.verdict === 'clean' ? 'steady' : 'watching'}`).join(' · ')}</div>` : ''}
    ${diff.length ? `<div><span class="eyebrow">Since your last scan</span>${diff.map(d => `<div class="small">${esc(d.label)}: ${d.from}° → <b>${d.to}°</b> ${d.better === true ? '<span class="pill good">better</span>' : d.better === false ? '<span class="pill warn">less</span>' : '<span class="muted">same</span>'}</div>`).join('')}</div>` : ''}
    ${scan.server3d ? `<div class="small"><b>3D body:</b> measured with ${esc(scan.server3d.engine || 'the server analysis')}.</div>` : '<span class="muted small">Your 3D body view is added when the server analysis is switched on for your account.</span>'}
    <span class="muted small">Patterns to train, not a diagnosis. Next scan from ${new Date(BS.dueAt(S)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}.</span>
  </div>`;
}
