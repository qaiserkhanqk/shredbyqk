// Coach dashboard: assign a client habits (daily steps, bed by a time, water, protein target, custom yes/no) and see
// how they did over the last 7 days. Rules in js/habits.js; the client's tick list is js/habits-ui.js.
// Coach → client: Supabase coach_habits when the server is connected (same path as diet plan edits); with no
// server, saved on this device (demo): habits for "this phone" reach the app here through localStorage.
// Client → coach: the client's own profile.habits (list + last 14 days of ticks), sent by the app's normal sync.
import * as H from './habits.js';
import { LOCAL_ID } from './dash.js';
import { DEMO_HABITS } from './habits-ui.js';
import { addSummaryInput } from './coach-summary.js';
import { habitCoverage, coverageText, habitCoverageText } from './weekly-summary.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DEMO_KEY = 'qk_coach_habits'; // demo: { clientId: { habits, note, at } }
const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let ctx; // { state, cloud, toast, renderDetail, render }

/** The client's own habits and ticks (what they actually did), from their synced profile. */
const progressOf = id => ctx?.state.raw?.profiles.find(p => p.id === id)?.habits || null;
/** 7-day stats for one client, or null with no habits. */
export function statsOf(id, now = Date.now()) {
  const h = progressOf(id); if (!h?.list?.length) return null;
  return H.habitStats(h.list, h.log || {}, { now, pauses: h.pauses || [] });
}
/** What QK has set for the client: an unsaved edit, else the last saved assignment, else what the client has. */
const assignedOf = id => ctx.state.hbEdit[id]?.habits || ctx.state.coachHabits[id]?.habits || progressOf(id)?.list || [];

export function initCoachHabits(c) {
  ctx = c; c.state.coachHabits ||= {}; c.state.hbEdit ||= {};
  addSummaryInput(p => { const s = statsOf(p.id); return s ? { habitStats: s } : {}; });
  $('#cdDetail').addEventListener('click', onClick);
}

export async function loadHabits(ids = []) {
  if (!ctx) return;
  if (ctx.state.demo) { ctx.state.coachHabits = read(DEMO_KEY) || {}; return; }
  ctx.state.coachHabits = {};
  for (const r of await ctx.cloud.habits(ids).catch(() => [])) ctx.state.coachHabits[r.client_id] = { habits: r.habits, note: r.note, at: r.updated_at };
}

/** Small chip next to the client in the list: "Habits 64%". */
export function habitChip(id) {
  const s = statsOf(id); if (!s || s.rate == null) return '';
  const cov = habitCoverage(s);
  return ` · <span class="sc-chip ${s.rate >= 80 ? 'good' : s.rate >= 50 ? 'mid' : 'low'}"${cov ? ` title="${coverageText(cov)}"` : ''}>Habits ${s.rate}%${cov ? ` · ${cov.n}/${cov.m} days logged` : ''}${s.streak >= 2 ? ` · ${s.streak}d streak` : ''}</span>`;
}

const kindOptions = () => Object.entries(H.KINDS).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join('');
export function habitsHTML(c) {
  if (!ctx) return '';
  const first = esc(c.name.split(' ')[0]), list = assignedOf(c.id), s = statsOf(c.id), edited = !!ctx.state.hbEdit[c.id];
  const perById = Object.fromEntries((s?.per || []).map(x => [x.id, x]));
  return `<div class="cd-food cd-habits"><span class="eyebrow">Habits${edited ? ' · unsaved changes' : ctx.state.coachHabits[c.id] ? ' · set by you' : ''}</span>
    ${s ? `<p class="small" style="margin:0"><b>${s.done} of ${s.possible}</b> done in the last 7 days (${s.rate}%)${habitCoverage(s) ? ` · ${coverageText(habitCoverage(s))}` : ''}${s.streak ? ` · streak ${s.streak} day${s.streak > 1 ? 's' : ''}` : ''}</p>${habitCoverage(s) && habitCoverage(s).n < habitCoverage(s).m ? '<p class="muted small" style="margin:0">Days with no tick or reading are unknown, not missed.</p>' : ''}` : `<p class="muted small" style="margin:0">${list.length ? 'No ticks synced yet.' : `No habits yet. Add one for ${first} below.`}</p>`}
    ${list.length ? `<div class="stack" style="gap:4px">${list.map((h, i) => { const p = perById[h.id]; return `<div class="hb-row"><span>${esc(H.habitLabel(h))}${H.STEP_DEF[h.kind] ? `<br><span class="muted small">${h.adapt === false ? 'Suggestions off' : `Suggests steps of ${esc(stepWord(h))}`} · <button type="button" class="linkbtn small" data-hbadapt="${i}">${h.adapt === false ? 'Turn suggestions on' : 'Turn suggestions off'}</button></span>` : ''}${changeLine(c, h, i)}</span><span class="muted small">${p ? `${p.done} of ${p.possible}${habitCoverageText(p) ? ` · ${habitCoverageText(p)}` : ''}` : '–'}</span><button type="button" class="cdp-x" data-hbdel="${i}" aria-label="Remove ${esc(H.habitLabel(h))}">✕</button></div>`; }).join('')}</div>` : ''}
    <div class="hb-add"><select id="hbKind" aria-label="Habit type">${kindOptions()}</select><input id="hbTarget" placeholder="8000" aria-label="Target"><input id="hbLabel" maxlength="60" placeholder="e.g. 10 min walk after dinner" aria-label="Custom habit" hidden><input id="hbStep" inputmode="decimal" placeholder="Step (optional)" aria-label="Suggestion step size (optional)"><label class="small"><input type="checkbox" id="hbAdaptOff"> Suggestions off</label><button type="button" class="ghost" data-hbadd>Add</button></div>
    <p class="muted small" style="margin:0" id="hbHint">Steps: daily target. Ticks itself when the phone has steps from Apple Health or Health Connect.</p>
    <textarea id="hbNote" maxlength="200" placeholder="A note for ${first} (optional)">${esc(ctx.state.hbEdit[c.id]?.note ?? ctx.state.coachHabits[c.id]?.note ?? '')}</textarea>
    <div class="btn-row"><button class="cta" type="button" data-hbsave ${edited ? '' : 'disabled'}>Save and send to ${first}</button>${edited ? '<button class="ghost" type="button" data-hbundo>Discard changes</button>' : ''}</div></div>`;
}

/* Habits that adapt (14 Dec 2026 5/5 work (training)): the app suggests the client's next or easier step after 2 weeks
   (js/habits.js stepOffers). The coach sets the step size, or turns suggestions off, and sees what the client chose. */
const stepWord = h => { const st = +h.step > 0 ? +h.step : H.STEP_DEF[h.kind].step; return h.kind === 'steps' ? `${st.toLocaleString('en-US')} steps` : h.kind === 'water' ? `${st} litres` : h.kind === 'protein' ? `${st} g` : `${st} minutes`; };
/** The client's own change to this habit (a suggestion they accepted), if it differs from what is set here. */
function clientChange(id, h) { const ch = progressOf(id)?.list?.find(x => x.id === h.id)?.changed; return ch?.by === 'client' && String(ch.to) !== String(h.target) ? ch : null; }
function changeLine(c, h, i) {
  const ch = clientChange(c.id, h); if (!ch) return '';
  return `<br><span class="small" data-hbchanged="${esc(h.id)}"><b>${esc(c.name.split(' ')[0])} chose ${esc(H.habitLabel({ ...h, target: ch.to }).toLowerCase())}</b> on ${esc(ch.at)} (a suggestion from the app; ${ch.dir === 'up' ? 'harder' : 'easier'} than ${esc(ch.from ?? 'before')}). <button type="button" class="linkbtn small" data-hbtake="${i}">Keep their target</button></span>`;
}
const HINT = { steps: ['8000', 'Steps: daily target. Ticks itself when the phone has steps from Apple Health or Health Connect.'], bed: ['23:00', 'Bed by: a time, e.g. 23:00. The client ticks it.'], water: ['2.5', 'Water: litres a day. The client ticks it.'], protein: ['140', 'Protein: grams a day (leave empty for their app target). Ticks itself when their food log reaches it; they can also tick it.'], custom: ['', 'Custom: a yes/no the client ticks, in your words.'] };
document.addEventListener('change', e => {
  if (e.target.id !== 'hbKind') return;
  const k = e.target.value, t = $('#hbTarget'), l = $('#hbLabel');
  t.hidden = k === 'custom'; l.hidden = k !== 'custom'; t.type = k === 'bed' ? 'time' : 'text'; t.value = ''; t.placeholder = HINT[k][0]; $('#hbHint').textContent = HINT[k][1];
});

function edit(id, fn) {
  const cur = ctx.state.hbEdit[id] || { habits: assignedOf(id).map(h => ({ ...h })), note: ctx.state.coachHabits[id]?.note || '' };
  fn(cur); cur.note = $('#hbNote')?.value ?? cur.note; ctx.state.hbEdit[id] = cur; ctx.renderDetail();
}

async function onClick(e) {
  const id = ctx.state.sel; if (!id) return;
  const del = e.target.closest('[data-hbdel]');
  if (del) return edit(id, d => d.habits.splice(+del.dataset.hbdel, 1));
  if (e.target.closest('[data-hbadd]')) {
    const kind = $('#hbKind').value, raw = { id: `${kind}-${Date.now().toString(36)}`, kind, target: $('#hbTarget').value || null, label: $('#hbLabel').value, step: $('#hbStep')?.value || null, adapt: $('#hbAdaptOff')?.checked ? false : undefined };
    const h = H.cleanHabit(raw);
    if (!h) return ctx.toast(kind === 'custom' ? 'Write the habit first.' : 'Check the target.');
    if (assignedOf(id).length >= H.MAX_HABITS) return ctx.toast(`Up to ${H.MAX_HABITS} habits.`);
    return edit(id, d => d.habits.push(h));
  }
  const ad = e.target.closest('[data-hbadapt]');
  if (ad) return edit(id, d => { const h = d.habits[+ad.dataset.hbadapt]; if (h.adapt === false) delete h.adapt; else h.adapt = false; });
  const tk = e.target.closest('[data-hbtake]');
  if (tk) return edit(id, d => { const h = d.habits[+tk.dataset.hbtake], ch = clientChange(id, h); if (ch) h.target = ch.to; });
  if (e.target.closest('[data-hbundo]')) { delete ctx.state.hbEdit[id]; return ctx.renderDetail(); }
  if (!e.target.closest('[data-hbsave]')) return;
  const draft = ctx.state.hbEdit[id], a = H.cleanAssignment({ habits: draft.habits, note: $('#hbNote').value.trim(), at: new Date().toISOString() });
  const c = ctx.state.cards.find(x => x.id === id), first = c?.name.split(' ')[0] || 'them';
  try {
    if (!ctx.state.demo) await ctx.cloud.setHabits(id, a.habits, a.note);
    else { write(DEMO_KEY, { ...(read(DEMO_KEY) || {}), [id]: a }); if (id === LOCAL_ID) write(DEMO_HABITS, a); }
    ctx.state.coachHabits[id] = a; delete ctx.state.hbEdit[id]; ctx.render();
    ctx.toast(ctx.state.demo && id !== LOCAL_ID ? `Sample mode: this would go to ${c?.name}.` : ctx.state.demo ? 'Saved. Open the app on this phone to see the habits on Home.' : `Saved. ${first} gets them next time the app syncs.`);
  } catch (err) { ctx.toast(`Couldn't save: ${err.message}`); }
}
