// Home: "QK set your programme". QK picks a programme for the client on the coach dashboard (js/coach-perf.js); it
// arrives the same way his habit and diet plan edits do: from the coach server when connected (coach_programs,
// supabase/schema.sql), or, with no server, from the dashboard demo on this same device (localStorage). The client
// sees the name and QK's note, and starts it with one tap or puts it aside. Starting it tells QK (accepted_at).
import { assignPending, programLabel, DEMO_PROGRAM } from './coachperf.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let ctx, pending = null; // ctx: { S, persist, toast, cloud: () => Cloud|null, start: id => void }

export function initAssign(c) {
  ctx = c;
  const box = $('#assignCard'); if (!box) return;
  box.addEventListener('click', e => { if (e.target.closest('[data-asgo]')) accept(); else if (e.target.closest('[data-aslater]')) later(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setTimeout(refresh, 0); // the app's server connection is set up later in app.js
}

/** Pick up the programme QK assigned, then draw. Offline or a server error keeps what's on the phone. */
export async function refresh() {
  if (!ctx) return;
  let a = null, cloud;
  try { cloud = ctx.cloud?.(); } catch { setTimeout(refresh, 500); return; }
  try {
    if (cloud) a = cloud.signedIn && ctx.S.cloud?.coach && cloud.coachProgram ? await cloud.coachProgram() : null;
    else a = JSON.parse(localStorage.getItem(DEMO_PROGRAM) || 'null');
  } catch { a = pending ? { id: pending.id, note: pending.note, at: pending.at } : null; }
  pending = assignPending(a, ctx.S);
  render();
}

export function render() {
  const box = $('#assignCard'); if (!box || !ctx) return;
  if (!pending) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = `<div><span class="eyebrow">From your coach</span><b class="hb-title">QK set your programme: ${esc(programLabel(pending.id))}</b></div>
    ${pending.note ? `<p class="muted small" style="margin:0">QK: “${esc(pending.note)}”</p>` : ''}
    ${ctx.S.program?.id ? '<p class="muted small" style="margin:0">Starting it replaces the programme you are on now.</p>' : ''}
    <div class="btn-row"><button type="button" class="cta" data-asgo>Start it</button><button type="button" class="ghost" data-aslater>Not now</button></div>`;
}

async function accept() {
  const a = pending; if (!a) return;
  ctx.start(a.id);
  ctx.S.coachProgram = { id: a.id, at: a.at, accepted: true }; ctx.persist();
  pending = null; render();
  const cloud = ctx.cloud?.();
  try {
    if (cloud) await cloud.acceptProgram();
    else localStorage.setItem(DEMO_PROGRAM, JSON.stringify({ ...a, acceptedAt: new Date().toISOString() }));
  } catch (e) { console.warn('accept programme:', e.message); }
}

function later() {
  const a = pending; if (!a) return;
  ctx.S.coachProgram = { id: a.id, at: a.at, later: true }; ctx.persist();
  pending = null; render();
  ctx.toast('OK. QK can send it again any time.');
}
