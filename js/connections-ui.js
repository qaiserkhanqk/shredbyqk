// How things connect, on screen (js/connections.js). First slice: a lab-flagged low ferritin.
//  #cnHome   on Today: one short card. With reports: the invitation. Without: "worth asking your doctor; nothing in
//            your training changes". "Not now" hides it until the next ferritin result.
//  #cnBloods on the Bloods page: "How this connects": the "Noticed any of these lately?" chips (private), what links
//            and what doesn't (no acne alert, no mood link), what we can't tell, the private timeline, and the choices:
//            a summary for the doctor (editable, copy), food ideas, and a lighter day only if the person asked for it.
// A change to the ticks, or a new result, starts the summary again, so it never keeps a link that is gone.
// Nothing here is sent to the coach, analytics or AI. The coach sees the result and a chosen lighter day, not reports.
import { openTo } from './pages.js';
import * as C from './connections.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtDay = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
let H = null; // { S(), persist(), go(tab), toast(t), onChange() }
const open = { summary: false, food: false };

export function initConnections(host) {
  H = host;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cn]'); if (!b || !H) return;
    const S = H.S(), how = b.dataset.cn, f = C.ferritin(S);
    if (how === 'open') { H.go?.('bloods'); setTimeout(() => { const p = document.getElementById('cnPanel'); openTo(p); p?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 400); return; }
    if (how === 'close' && f) { (S.reported ||= { items: {}, none: null }).homeClosed = f.entry.at; }
    else if (how === 'tick') { const id = b.dataset.id, on = b.getAttribute('aria-pressed') !== 'true'; C.report(S, id, on); delete S.reported.summaryText; dropUnsupported(S); }
    else if (how === 'summary' || how === 'food') open[how] = !open[how];
    else if (how === 'lighter') { const on = !S.bloodPlan?.changes?.['ferritin:lighterDay']; if (C.chooseLighter(S, on)) H.toast?.('One lighter day a week, while this is looked at.'); else if (!on) H.toast?.('Your normal training is back.'); }
    else if (how === 'copy') { const t = document.getElementById('cnSummary')?.value || ''; navigator.clipboard?.writeText(t).then(() => H.toast?.('Copied. Paste it into a note or message.'), () => H.toast?.('Select the text and copy it.')); return; }
    else if (how === 'reset') { if (S.reported) delete S.reported.summaryText; }
    else return;
    H.persist(); render(); H.onChange?.();
  });
  document.addEventListener('input', e => {
    if (e.target.id !== 'cnSummary' || !H) return;
    const S = H.S(), f = C.ferritin(S); if (!f) return;
    Object.assign(S.reported ||= { items: {}, none: null }, { summaryText: e.target.value, summaryAt: f.entry.at }); H.persist();
  });
}
/** Unticking the last reason for a chosen lighter day takes the lighter day out too. */
function dropUnsupported(S) {
  const r = C.reported(S);
  if (S.bloodPlan?.changes?.['ferritin:lighterDay'] && !(r.tired || r.harder)) { C.chooseLighter(S, false); H.toast?.('Your normal training is back.'); }
}

function homeHTML() {
  const S = H.S(), f = C.ferritin(S);
  if (!f?.flagged || S.reported?.homeClosed === f.entry.at) return '';
  return `<div class="card stack cn-card" id="cnCard"><b>From your blood results</b>
    <p style="margin:0">${esc(f.todayCard)}</p>
    <div class="btn-row"><button type="button" class="cta" data-cn="open">${f.invitation ? 'Make a summary' : 'See how this connects'}</button><button type="button" class="linkbtn" data-cn="close">Not now</button></div></div>`;
}

export function connectionsHTML() {
  if (!H) return '';
  const S = H.S(), f = C.ferritin(S); if (!f?.flagged) return '';
  const rep = C.reported(S), none = !!S.reported?.none;
  const chips = C.NOTICED.filter(n => !n.periods || (C.periodsRelevant(S) && S.profile?.cycleLinks !== false))
    .map(n => `<button type="button" class="mchip ${rep[n.id] ? 'on' : ''}" data-cn="tick" data-id="${n.id}" aria-pressed="${!!rep[n.id]}">${esc(n.label)}</button>`).join('')
    + `<button type="button" class="mchip ${none ? 'on' : ''}" data-cn="tick" data-id="none" aria-pressed="${none}">None of these</button>`;
  const lighterOn = !!S.bloodPlan?.changes?.['ferritin:lighterDay'];
  const choice = c => c.id === 'lighter'
    ? `<button type="button" class="ghost" data-cn="lighter" aria-pressed="${lighterOn}">${lighterOn ? 'Back to my normal training' : esc(c.label)}</button>`
    : `<button type="button" class="ghost" data-cn="${c.id}" aria-expanded="${open[c.id]}">${esc(c.label)}</button>`;
  const mine = S.reported?.summaryAt === f.entry.at ? S.reported.summaryText : null; // an edit belongs to one result
  const draft = open.summary ? (mine ?? C.summaryDraft(S)) : '';
  return `<div class="card stack" id="cnPanel"><b>How this connects: ferritin</b>
    <p style="margin:0">${esc(f.invitation || f.todayCard)}</p>
    <div class="stack" style="gap:6px"><span class="small"><b>Noticed any of these lately?</b></span>
      <div class="chips-wrap" role="group" aria-label="Noticed lately">${chips}</div>
      <span class="muted small">Only what you tick is used. It stays on this phone.</span></div>
    <ul class="bp-list" id="cnLinks">${f.links.map(l => `<li class="small">${esc(l.text)}</li>`).join('')}</ul>
    <details class="more-list" id="cnNot"><summary>What this doesn't mean</summary>
      <ul class="bp-list">${f.excluded.map(x => `<li class="small">${esc(x.why)}</li>`).join('')}</ul></details>
    <details class="more-list" id="cnUnsure"><summary>What we can't tell</summary>
      <ul class="bp-list">${f.uncertain.map(u => `<li class="small">${esc(u)}</li>`).join('')}</ul></details>
    <details class="more-list" id="cnTime"><summary>Your timeline</summary>
      <ul class="bp-list">${f.timeline.map(t => `<li class="small"><b>${fmtDay(t.at)}</b> ${esc(t.what)}</li>`).join('')}</ul></details>
    <div class="stack" style="gap:8px" id="cnChoices">${f.choices.map(choice).join('')}</div>
    ${open.summary ? `<label class="stack" style="gap:4px"><span class="small"><b>Your summary</b> (edit anything)</span>
      <textarea id="cnSummary" rows="12">${esc(draft)}</textarea></label>
      <div class="btn-row"><button type="button" class="cta" data-cn="copy">Copy</button><button type="button" class="linkbtn" data-cn="reset">Start again</button></div>` : ''}
    ${open.food ? `<ul class="bp-list" id="cnFood">${C.FOOD_IDEAS.map(t => `<li class="small">${esc(t)}</li>`).join('')}</ul>
      <p class="muted small" style="margin:0">Everyday food ideas, not a treatment. Talk to your doctor about this result before taking any iron.</p>` : ''}
    <p class="muted small" style="margin:0">Not a diagnosis. Your coach does not see this result or what you tick here.</p></div>`;
}

export function render() {
  if (!H) return;
  const home = document.getElementById('cnHome');
  if (home) { const h = homeHTML(); home.innerHTML = h; home.hidden = !h; }
  const bl = document.getElementById('cnBloods'); if (bl) bl.innerHTML = connectionsHTML();
}
