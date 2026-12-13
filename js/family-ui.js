// Family history screen (#family), opened from the Longevity "Family history" tile (QK 12 Dec 2026). Logic in
// js/family.js. Private to this phone: nothing here is synced, sent to the coach or read by the daily brain.
import * as F from './family.js';

let X = null, open = false;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opts = list => list.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('');

const ANSWERS = [['none', 'None that I know of'], ['unknown', "I don't know my family history"], ['private', 'Prefer not to say'], ['skipped', 'Skip for now']];

function formHTML(first) {
  return `<div class="card stack" id="famForm">
    <div class="card-head" style="margin:0"><div><span class="eyebrow">Add</span><h2 class="display h2">A relative's condition</h2></div></div>
    <div class="grid2">
      <label class="field">Condition<select id="famK">${F.CONDITIONS.map(c => `<option value="${c.k}">${esc(c.label)}</option>`).join('')}</select></label>
      <label class="field">Relative<select id="famWho">${opts(F.ROLES)}</select></label>
    </div>
    <label class="field" id="famSideF" hidden>Which side<select id="famSide">${opts(F.SIDES)}</select></label>
    <label class="field" id="famTypeF">Type<select id="famType"></select></label>
    <label class="field" id="famAgeF" hidden>Their age when it started<select id="famAge"><option value="unknown">Not sure</option><option value="before50">Before 50</option><option value="50plus">50 or older</option></select></label>
    ${first ? '<label class="check"><input type="checkbox" id="famKeep"> Keep this on my phone. It is not sent to your coach or anyone else.</label>' : ''}
    <div class="btn-row"><button type="button" class="cta" data-famsave>Save</button><button type="button" class="ghost" data-famcancel>Cancel</button></div>
    <p class="muted small" id="famErr" role="alert" style="margin:0"></p>
  </div>`;
}

/** Show only the follow-up questions that apply to the chosen condition and relative. */
function syncForm() {
  const k = $('#famK')?.value, who = $('#famWho')?.value; if (!k) return;
  const sub = F.SUBTYPES[k];
  $('#famTypeF').hidden = !sub; if (sub) $('#famType').innerHTML = opts(sub);
  $('#famAgeF').hidden = !F.AGE_ASKED.includes(k);
  $('#famSideF').hidden = !['grandparent', 'other'].includes(who);
}

export function initFamily(x) {
  X = x;
  document.addEventListener('change', e => { if (e.target.closest?.('#famForm') && ['famK', 'famWho'].includes(e.target.id)) syncForm(); });
  document.addEventListener('click', e => {
    const t = e.target.closest?.('#famRoot [data-famadd],#famRoot [data-famans],#famRoot [data-famsave],#famRoot [data-famcancel],#famRoot [data-famdel],#famRoot [data-famchange],#famRoot [data-famforget]');
    if (!t) return;
    const S = X.S, h = F.history(S);
    if (t.dataset.famadd != null || t.dataset.famchange != null) { open = t.dataset.famadd != null; if (t.dataset.famchange != null) { delete S.family; X.persist(); } return renderFamily(); }
    if (t.dataset.famcancel != null) { open = false; return renderFamily(); }
    if (t.dataset.famans) { F.save(S, t.dataset.famans); open = false; X.persist(); return renderFamily(); }
    if (t.dataset.famsave != null) {
      const k = $('#famK').value, row = { k, who: $('#famWho').value };
      if (!$('#famSideF').hidden) row.side = $('#famSide').value;
      if (F.SUBTYPES[k]) row.type = $('#famType').value;
      if (F.AGE_ASKED.includes(k)) row.ageAt = $('#famAge').value;
      const first = h.status !== 'reported';
      if (first && !$('#famKeep')?.checked) { $('#famErr').textContent = 'Tick "Keep this on my phone" to save.'; return; }
      F.save(S, 'reported', [...h.rows, row], { kept: true }); open = false; X.persist(); X.toast?.('Saved on this phone'); return renderFamily();
    }
    if (t.dataset.famdel != null) {
      const rows = h.rows.filter((_, i) => i !== +t.dataset.famdel);
      if (rows.length) F.save(S, 'reported', rows, { kept: true }); else delete S.family;
      X.persist(); return renderFamily();
    }
    if (t.dataset.famforget != null) {
      if (!confirm('Delete your family history from this phone? This cannot be undone.')) return;
      F.forget(S); open = false; X.persist(); X.toast?.('Family history deleted'); return renderFamily();
    }
  });
}

export function renderFamily() {
  const root = $('#famRoot'); if (!root || !X) return;
  const S = X.S;
  if (!F.isAdult(S)) {
    root.innerHTML = `<div class="card"><p style="margin:0" id="famAdult">${+S.profile?.age ? 'Family history is for adults (18 and over).' : 'Add your age under Me → Profile first. Family history is for adults.'}</p></div>`;
    return;
  }
  const h = F.history(S), bloods = (S.longevity?.bloods || []).filter(b => b?.id).map(b => ({ id: b.id, at: b.at })), todo = F.doctorList(S, { bloods }); // saved results, with their dates
  const intro = `<div class="card stack" id="famIntro">
    <p style="margin:0">Some conditions run in families. Note the ones in your close blood relatives (parents, brothers and sisters, children, grandparents) and you get a short list to mention to your doctor.</p>
    <p class="muted small" style="margin:0">Optional. Stays on this phone, and in any backup file you download yourself. Not sent to your coach or the AI, and it does not change your training or food plan.</p>
  </div>`;
  let body;
  if (h.status === 'reported') {
    body = `<div class="card stack" id="famRows">
      <div class="card-head" style="margin:0"><div><span class="eyebrow">Your family</span><h2 class="display h2">What you've noted</h2></div></div>
      ${h.rows.map((r, i) => `<div class="kv"><span>${esc(F.describe(r))}</span><button type="button" class="linkbtn del" data-famdel="${i}" aria-label="Remove ${esc(F.describe(r))}">Remove</button></div>`).join('')}
      ${open ? '' : '<div class="btn-row"><button type="button" class="ghost" data-famadd>Add another relative</button></div>'}
    </div>`;
  } else if (h.status === 'unanswered' || h.status === 'skipped') {
    body = open ? '' : `<div class="card stack" id="famAsk">
      <p style="margin:0"><b>Does anyone in your close family have one of these?</b> Diabetes, high blood pressure, heart disease or stroke, cancer, thalassaemia, PCOS or a thyroid condition.</p>
      ${h.status === 'skipped' ? '<p class="muted small" style="margin:0">You skipped this for now.</p>' : ''}
      <div class="btn-row"><button type="button" class="cta" data-famadd>Yes, add a condition</button></div>
      <div class="chip-wrap">${ANSWERS.filter(([v]) => v !== h.status).map(([v, l]) => `<button type="button" class="chip" data-famans="${v}">${esc(l)}</button>`).join('')}</div>
    </div>`;
  } else {
    body = `<div class="card stack" id="famAnswered"><p style="margin:0">You answered: <b>${esc(F.STATUS[h.status])}</b>.</p>
      <div class="btn-row"><button type="button" class="ghost" data-famchange>Change answer</button></div></div>`;
  }
  const doctor = todo.length ? `<div class="card stack" id="famDoctor">
      <div class="card-head" style="margin:0"><div><span class="eyebrow">For your next appointment</span><h2 class="display h2">Worth mentioning to your doctor</h2></div></div>
      <ul class="small" style="margin:0;padding-left:1.1em">${todo.map(x => `<li data-famtodo="${x.id}">${esc(x.text)}</li>`).join('')}</ul>
      <p class="muted small" style="margin:0">Family history alone is not a diagnosis, and this app does not give you a risk score. Your doctor will ask the details that matter.</p>
    </div>` : '';
  const forget = S.family ? '<p style="margin:0"><button type="button" class="linkbtn del" data-famforget>Delete my family history</button></p>' : '';
  root.innerHTML = intro + body + (open ? formHTML(h.status !== 'reported') : '') + doctor + forget;
  if (open) syncForm();
}
