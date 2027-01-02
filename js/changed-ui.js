// "Something changed?" on the Today card (QK master prompt rev 3, 17 Dec 2026, "Implement one decision at the point
// of need" and "First implementation priority" §5). A quiet control the person opens themselves; never a prompt.
//   Time is short / No equipment → one preapproved option for TODAY only, "Other options" behind a tap.
//   Feeling unwell or pain → the existing pain check (Rehab) or rest today. Never a harder or longer session.
//   Just today or going forward? → "Going forward" opens a before/after review on Training (js/barrier.js review →
//   commit); nothing weekly changes from this sheet.
// "Stop" and "Help now" stay one tap away on every view. The preference "Give me your recommendation" (default) or
// "Show me alternatives too" (S.profile.choiceMode) changes only how much is shown, never the safety routes.
// What is recorded keeps four facts apart (js/opportunity.js): prescribed, the accepted adjustment, what was done, how
// it felt. A shorter version is never counted as the full session.
import * as BR from './barrier.js';
import { hasRuns, modeOn, restRuns } from './run-realign.js'; // 27 Dec 2026: rest the planned runs too, beside the same routes
import { todayKey } from './opportunity.js';
import { illOn, sayIll } from './brain-checkin.js';
import { localDay } from './local-day.js';
import { openAssistant } from './chatui.js'; // one support entry: Talk to Muhammad (journey brief §2 step 10; #chatFab is retired, 20 Dec 2026)

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let X; // { S, persist, toast, go, openSheet, closeSheet, refresh, todayChange, stop }
let view = 'menu', more = false;

export const choiceMode = S => (S?.profile?.choiceMode === 'alternatives' ? 'alternatives' : 'recommend');

export function initChanged(ctx) { X = ctx; }

const safetyRow = () => `<div class="btn-row" role="group" aria-label="Safety" style="flex-wrap:wrap">${BR.SAFETY.map(s => `<button type="button" class="ghost" data-chg="${s.go}">${esc(s.label)}</button>`).join('')}</div>`;

function html() {
  const S = X.S, mode = choiceMode(S);
  if (view === 'menu') return `<h2 class="display h2">Something changed?</h2><p class="muted small">Pick what's true today. Your usual plan stays as it is unless you choose otherwise.</p>
    <div class="ob-pick" role="group" aria-label="What changed?">${BR.CHANGED.map(o => `<button type="button" data-chg="pick:${o.id}"><b>${esc(o.label)}</b></button>`).join('')}${X.notToday?.() ? '<button type="button" data-chg="answer:rescheduled"><b>Another day</b></button><button type="button" data-chg="answer:missed"><b>Skip today</b></button>' : ''}</div>${safetyRow()}`;
  if (view === 'forward') { const wd = new Date().getDay(), ok = id => BR.proposal(S, id, { scope: 'forward', day: wd }).kind === 'change';
    const opts = [['time', 'Shorter sessions'], ['energy', 'One fewer day a week'], ['move', `Move my ${new Date().toLocaleDateString('en-GB', { weekday: 'long' })} session`]].filter(([id]) => ok(id));
    return `<h2 class="display h2">Going forward</h2><p class="muted small">Pick one. You'll see the plan before and after, and nothing changes until you accept.</p>
      ${opts.length ? `<div class="ob-pick" role="group" aria-label="Going forward">${opts.map(([id, l]) => `<button type="button" data-chg="review:${id}"><b>${esc(l)}</b></button>`).join('')}</div>` : '<p class="small">Weekly changes wait for your rehab review or QK. For today, go back and pick what changed.</p>'}
      <div class="btn-row"><button type="button" class="ghost" data-chg="menu">Back</button><button type="button" class="linkbtn" data-chg="route:coach">Talk to Muhammad</button></div>${safetyRow()}`; }
  const r = BR.somethingChanged(S, view, { mode });
  if (view === 'scope') return `<h2 class="display h2">${esc(r.ask)}</h2>
    <div class="ob-pick" role="group" aria-label="${esc(r.ask)}"><button type="button" data-chg="menu"><b>Just today</b><span class="muted small">Pick what changed and get one option for today.</span></button>
    <button type="button" data-chg="forward"><b>Going forward</b><span class="muted small">See a before and after of your weekly plan first. Nothing changes until you accept.</span></button></div>${safetyRow()}`;
  const rec = r.rec, showOthers = r.showOthers || more;
  const main = rec.kind === 'exception' ? `<button type="button" class="cta" data-chg="accept">Use this today</button>`
    : rec.go === 'pain' ? `<button type="button" class="cta" data-chg="route:pain">Tell the app what hurts</button>`
      : `<button type="button" class="cta" data-chg="route:${esc(rec.go)}">Open</button>`;
  const others = r.others.length ? (showOthers ? `<div class="stack" role="group" aria-label="Other options">${r.others.map(o => `<button type="button" class="ghost" data-chg="route:${esc(o.go)}">${esc(o.label)}</button>`).join('')}</div>`
    : '<button type="button" class="linkbtn" data-chg="more">Other options</button>') : '';
  return `<span class="eyebrow">${view === 'unwell' ? 'Look after yourself first' : 'My recommendation'}</span><p style="margin:0">${esc(rec.line)}</p>
    ${rec.kind === 'exception' ? '<p class="muted small" style="margin:0">Just for today. A shorter or different session still counts as following through; it isn\'t the same work as the full one, and the app keeps them apart.</p>' : ''}
    <div class="btn-row">${main}${view === 'unwell' ? `<button type="button" class="ghost" data-chg="ill">${illOn(S, localDay()) ? 'I feel better' : 'I\'m ill today'}</button>` : ''}<button type="button" class="ghost" data-chg="menu">Back</button></div>${view === 'time' && globalThis.__qkTimeToday ? '<button type="button" class="linkbtn" data-chg="minutes">Choose my minutes</button>' : ''}${others}${view === 'unwell' && hasRuns(S) && !['rest', 'back'].includes(modeOn(S, todayKey())) ? '<button type="button" class="ghost" data-chg="restRuns">Rest my runs until I feel better</button>' : ''}${safetyRow()}`;
}
function draw() { X.openSheet(html()); const body = document.getElementById('rsheetBody'); if (body) body.onclick = onClick; }

function onClick(e) {
  const b = e.target.closest('[data-chg]'); if (!b) return;
  const [act, arg] = b.dataset.chg.split(':'), S = X.S, now = Date.now();
  if (act === 'pick') { view = arg; more = false; return draw(); }
  if (act === 'menu') { view = 'menu'; more = false; return draw(); }
  if (act === 'more') { more = true; return draw(); }
  if (act === 'answer') { X.closeSheet(); return X.answer?.(arg); } // the card then shows the answer and its Undo
  if (act === 'minutes') { X.closeSheet(); return void globalThis.__qkTimeToday?.(); } // 23 Dec 2026: the client's own number, previewed first (js/decision-ui.js)
  if (act === 'help') { X.closeSheet(); return X.go('help'); }
  if (act === 'stop') { X.closeSheet(); return X.stop?.(); }
  if (act === 'accept') {
    const rec = BR.somethingChanged(S, view, { mode: choiceMode(S), now }).rec;
    const r = BR.applyToday(S, rec, now); if (view === 'time') BR.timeConflict(S, now); X.persist(); X.closeSheet(); X.refresh?.();
    return X.toast(r.ok ? (rec.ex.kind === 'time' ? `Today: about ${rec.ex.mins} minutes. Your usual plan stays as it is.` : 'Today: moves for the kit you have. Your usual plan stays as it is.') : 'Nothing changed.');
  }
  if (act === 'ill') { const on = !illOn(S, localDay(now)); sayIll(S, localDay(now), on); X.persist(); X.closeSheet(); X.ill?.(); return X.toast(on ? 'Rest today. The app eases you back in over the next two days.' : 'Good to hear. Today is worked out again.'); }
  if (act === 'restRuns') { restRuns(S, todayKey(now)); X.persist(); X.refresh?.(); draw(); return X.toast('Your runs are resting. Tap "I feel better" on your running week when you do.'); } // the sheet stays open: the pain and doctor route is still there
  if (act === 'forward') { view = 'forward'; return draw(); }
  if (act === 'review') { BR.review(S, BR.proposal(S, arg, { scope: 'forward', now, day: new Date(now).getDay() }), now); X.persist(); X.closeSheet(); return X.forward?.(); }
  if (act === 'route') {
    X.closeSheet();
    if (arg === 'pain') return X.go('rehab');
    if (arg === 'todayChange') return X.todayChange?.();
    if (arg === 'shortToday') { X.go('train'); return setTimeout(() => document.getElementById('planTime')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); }
    if (arg === 'equipment') { X.go('train'); return; }
    if (arg === 'coach') return openAssistant();
    return X.go(arg);
  }
}

/** Open the sheet (from the Today card). */
export function openChanged() { if (!X) return; view = 'menu'; more = false; draw(); }
