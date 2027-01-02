// Activities on the training day panel (1 Jan 2027): add one by hand, and open one to see its time, steps and heart rate.
// The list and the sums are js/acts.js activities() and js/outside.js. Nothing read here from Apple Health is stored.
import * as O from './outside.js';
import { activities, logActivity, removeActivity } from './acts.js';
import { readWorkout, readStepSamples } from './health.js';
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let D = null; // { S(), persist(), openSheet(html), closeSheet(), toast(m), redraw() }
export const initActivities = deps => { D = deps; };
const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const pad = n => String(n).padStart(2, '0'), hm = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const PICK = Object.entries(O.ACTIVITIES).filter(([k]) => !['other', 'strength', 'recovery'].includes(k)).sort((a, b) => a[1].label.localeCompare(b[1].label));

/** The day's activities as rows to tap. '' when there are none. */
export function rowsHtml(list, kg) {
  return list.length ? `<div class="ac-list">${list.map(w => { const b = O.burnOf(w, kg); return `<button type="button" class="or-row" data-actopen="${esc(w.id)}"><span>${esc(w.label)}<span class="muted small">${hm(w.start)}${b ? ` · ${b.how === 'estimate' ? 'about ' : ''}${b.kcal} kcal` : ''}</span></span><b>${w.mins} min</b></button>`; }).join('')}</div>` : '';
}
export function openAdd(key) {
  const now = Date.now(), today = dayOf(now), day = key && key <= today ? key : today;
  const from = day === today ? Math.max(new Date(`${day}T00:00`).getTime(), now - 30 * 60e3) : new Date(`${day}T18:00`).getTime();
  D.openSheet(`<div class="stack" id="acAdd"><h2 class="display h2" id="rsheetTitle" style="font-size:1.4rem">Add activity</h2>
    <label class="field">Activity<select id="acKind">${PICK.map(([k, a]) => `<option value="${k}"${k === 'walking' ? ' selected' : ''}>${esc(a.label)}</option>`).join('')}</select></label>
    <div class="grid2"><label class="field">Minutes<input id="acMins" type="number" inputmode="numeric" min="3" max="720" value="30"></label><label class="field">Started<input id="acAt" type="time" value="${hm(from)}"></label></div>
    <p class="small" id="acBad" role="alert" style="margin:0" hidden></p><button type="button" class="cta" id="acSave">Save</button></div>`);
  $('#acSave').onclick = () => {
    const e = logActivity(D.S(), { activity: $('#acKind').value, start: new Date(`${day}T${$('#acAt').value}`).getTime(), mins: $('#acMins').value, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
    if (!e) { $('#acBad').textContent = 'Check the minutes and the start time.'; $('#acBad').hidden = false; return; }
    D.persist(); D.closeSheet(); D.redraw();
  };
}
const tile = (v, l) => (v == null ? '' : `<div><b>${esc(v)}</b><span class="muted small">${l}</span></div>`);
export async function openOne(id) {
  const S = D.S(), w = activities(S).find(x => x.id === id); if (!w) return;
  const p = S.profile || {}, b = O.burnOf(w, p.weightKg), draw = (steps, hr) => {
    const most = Math.max(1, ...(hr?.zones || []));
    return `<div class="ac-tiles">${tile(`${w.mins} min`, 'time')}${tile(steps?.toLocaleString('en-GB'), 'steps')}${tile(hr && `${hr.avg} bpm`, 'average heart rate')}${tile(hr && `${hr.max} bpm`, 'highest')}${tile(b && `${b.kcal} kcal`, b?.how === 'estimate' ? 'estimate' : 'calories')}</div>
    ${hr?.zones ? `<div class="ac-zones"><span class="eyebrow">Heart rate zones</span>${hr.zones.map((m, i) => `<div><span class="small">${i + 1}</span><span class="ac-bar"><i style="width:${Math.round(m / most * 100)}%"></i></span><span class="small">${m} min</span></div>`).reverse().join('')}</div>` : ''}`;
  };
  D.openSheet(`<div class="stack" id="acOne" data-id="${esc(id)}"><div><span class="eyebrow">${esc(new Date(w.start).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}, ${hm(w.start)}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.4rem">${esc(w.label)}</h2></div><div class="stack" id="acFacts">${draw(null, null)}</div>${w.hand ? '<button type="button" class="ghost" id="acGone">Remove</button>' : ''}</div>`);
  if (w.hand) $('#acGone').onclick = () => { removeActivity(D.S(), id); D.persist(); D.closeSheet(); D.redraw(); };
  if (S.health?.off) return; // disconnected from Health: nothing is read
  const [hs, st] = await Promise.all([readWorkout(w.start, w.end), readStepSamples(dayOf(w.start), dayOf(w.end))]), box = $('#acOne');
  if (box?.dataset.id !== id) return; // closed, or another one opened while Health answered
  $('#acFacts').innerHTML = draw(O.stepsIn(st.samples, w), O.heartIn(hs, w, { age: p.age, hrMeds: !!(p.health?.betaBlockers || p.health?.bpMeds) }));
}
