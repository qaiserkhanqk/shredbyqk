// Community for the coach (Implementation Brief 03 §05), one collapsed section at the end of the existing coach
// dashboard. Loaded only when a community switch is on for this browser (js/coach-page.js imports it on demand).
//
// The coach can: open one optional weekly question, see its protected totals after it closes, write a response from an
// allowlisted template, preview how it reads for different member situations, publish, correct (a new version),
// withdraw, see the protected summary after the observation window, and write a follow-up.
// The coach never sees: who answered, who used a response, anyone's option, a member list, or any number the server
// withheld. Authority is decided on the server every time (clubx.publisher); nothing in this browser grants it.
import * as C from './club.js';
import { makeApi, cloudTransport } from './api.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SAY = { off: 'Community is switched off on the server. Nothing was published.', 'not-publisher': 'You are not a verified publisher for this club.', 'one-poll': 'A question is already open. Close or withdraw it first.', dates: 'Check the dates: closing must be after opening, within 14 days.',
  text: 'Plain words only: no links, no markup.', 'not-draft': 'That one is already published. Use "Correct" to make a new version.', rate: 'Too many in a short time. Please wait.', unknown: 'That did not work. Nothing was changed.' };
const say = e => (e?.offline ? 'Could not reach the server. Nothing was changed.' : SAY[e?.code] || SAY.unknown);
const when = iso => { const d = new Date(iso); return Number.isFinite(+d) ? d.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; };
let X, api, clubs = [], cur = null, data = null, extra = {}, msg = '';

export function initCoachClub(ctx) {
  X = ctx; if (!X.cloud) return;
  api = makeApi(cloudTransport(X.cloud));
  const main = document.querySelector('main.cd') || document.body;
  if (document.getElementById('clubCoach')) return;
  const box = document.createElement('details'); box.className = 'card'; box.id = 'clubCoach';
  box.innerHTML = '<summary><b>Community</b> <span class="muted small">question, response, summary</span></summary><div class="stack" id="clubCoachBody" style="margin-top:10px"></div>';
  main.append(box);
  box.addEventListener('toggle', () => { if (box.open) load(); });
  box.addEventListener('click', click);
  globalThis.__coachClub = { load };
}
async function load() {
  const body = document.getElementById('clubCoachBody');
  if (!X.cloud.signedIn) { body.innerHTML = '<p class="muted small">Sign in to manage your club.</p>'; return; }
  try { clubs = await api.publishable(); cur = clubs.find(c => c.id === cur)?.id || clubs[0]?.id || null; data = cur ? await api.coachHome(cur) : null; } catch (e) { msg = say(e); data = null; }
  draw();
}
/** How one response reads for four made-up members. Worked out here with invented facts; no real member is involved. */
function examples(template) {
  const day = '2026-01-05', S = { plan: { days: [1, 3, 5], minutes: 45 }, sessions: [] }, sess = { id: 'x', planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false };
  const f = o => ({ now: Date.parse(day + 'T09:00:00'), day, member: 'example', planRev: '1', gate: { exercise: true }, brain: null, session: sess, items: [], also: [], ...o });
  const r = { id: 'example', template, template_v: 1, state: 'live' };
  const rows = [['A 45-minute session, 20 minutes free', C.option(S, f(), r, 20)], ['Only 10 minutes free', C.option(S, f(), r, 10)], ['A rest day', C.option(S, f({ session: null }), r, 20)], ['A session their own coach set', C.option(S, f({ brain: { locked: true } }), r, 20)], ['Training on hold', C.option(S, f({ gate: { exercise: false } }), r, 20)]];
  return rows.map(([who, o]) => `<div class="lr-row"><span class="small" style="flex:1"><b>${esc(who)}:</b> ${esc(o.kind === 'preview' ? o.changes[0] : o.kind === 'words' ? 'Reads the words; nothing to do.' : o.kind === 'routes' ? 'Opens screens they already have.' : o.kind === 'challenge' ? 'Sees their own plan as their part.' : o.text)}</span></div>`).join('');
}
function draw() {
  const body = document.getElementById('clubCoachBody'); if (!body) return;
  const note = msg ? `<p class="small" role="status">${esc(msg)}</p>` : ''; msg = '';
  if (!clubs.length) { body.innerHTML = `${note}<p class="muted small">You have no club to publish to. A club and its publisher are set up on the server by QK.</p>`; return; }
  const d = data; if (!d) { body.innerHTML = `${note}<button type="button" class="ghost" data-cc="reload">Try again</button>`; return; }
  const openPoll = d.polls.find(p => !p.withdrawn && Date.parse(p.closes_at) > Date.now()), lastPoll = d.polls.find(p => !p.withdrawn && Date.parse(p.closes_at) <= Date.now());
  const tpl = Object.entries(C.TEMPLATES).map(([k, t]) => `<option value="${k}">${esc(t.label)}</option>`).join('');
  const res = extra.poll ? `<p class="small" style="margin:0">${esc(C.pollLine(extra.poll))}</p>${C.pollCells(extra.poll).map(c => `<div class="lr-row"><span class="small" style="flex:1">${esc(c.label)}</span><span class="small">${esc(c.text)}</span></div>`).join('')}` : '';
  body.innerHTML = `${note}
    ${clubs.length > 1 ? `<label class="field">Club<select data-ccsel>${clubs.map(c => `<option value="${c.id}" ${c.id === cur ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : `<p class="small" style="margin:0"><b>${esc(d.club.name)}</b></p>`}
    <p class="muted small" style="margin:0">Club clock: ${esc(d.club.tz)}. ${d.members == null ? 'Fewer than 10 members: no totals are shown, and you can still publish a response on a topic you choose.' : `${d.members} members.`} ${!d.on.a1 ? 'Responses are switched off on the server.' : ''}</p>
    <div class="btn-row" style="flex-wrap:wrap"><button type="button" class="ghost" data-cc="invite">New join code</button>${extra.code ? `<span class="small" role="status">Code: <b style="letter-spacing:.08em">${esc(extra.code)}</b> (one person, three days)</span>` : ''}</div>

    <span class="eyebrow">This week's question</span>
    ${openPoll ? `<p class="small" style="margin:0">"${esc(C.QUESTIONS[openPoll.question])}" is open until ${esc(when(openPoll.closes_at))} (shown here in your own time). Totals show after it closes.</p><button type="button" class="ghost" data-cc="pollwd:${openPoll.id}">Withdraw the question</button>`
      : `<p class="small" style="margin:0">"${esc(C.QUESTIONS['next-week-barrier'])}" Answers: ${esc(C.POLL_CHOICES.map(c => c.label).join(', '))}. Optional, private, one answer each. It never changes a plan.</p>
        <div class="btn-row" style="flex-wrap:wrap"><label class="small">Open for <select id="ccPollDays"><option value="2">2 days</option><option value="3" selected>3 days</option><option value="5">5 days</option></select></label><button type="button" class="ghost" data-cc="pollopen">Open the question now</button></div>`}
    ${lastPoll ? `<button type="button" class="ghost" data-cc="pollres:${lastPoll.id}">Result of the last question (closed ${esc(when(lastPoll.closes_at))})</button>` : ''}${res}

    <span class="eyebrow">Write a response</span>
    <label class="field">Kind<select id="ccTpl">${tpl}</select></label>
    <label class="field">Title (90 characters)<input id="ccTitle" maxlength="90"></label>
    <label class="field">Your words (600 characters, no links)<textarea id="ccBody" maxlength="600" rows="4"></textarea></label>
    <div class="btn-row" style="flex-wrap:wrap"><button type="button" class="ghost" data-cc="examples">Preview for different members</button><button type="button" class="ghost" data-cc="save">Save as a draft</button></div>
    ${extra.examples ? `<div class="stack" style="gap:4px" id="ccExamples">${extra.examples}<p class="muted small" style="margin:0">These five are made-up situations. Each member's real option is worked out on their own phone, and you never see it.</p></div>` : ''}

    <span class="eyebrow">Responses</span>
    ${d.responses.length ? d.responses.map(r => `<div class="lr-row" data-ccr="${r.id}"><span class="small" style="flex:1"><b>${esc(r.title)}</b> · ${esc(C.TEMPLATES[r.template]?.label || r.template)} · ${esc(r.state)}${r.version > 1 ? ` · version ${r.version}` : ''}${r.publish_at ? ` · ${esc(when(r.publish_at))}` : ''}</span>
      ${r.state === 'draft' ? `<button type="button" class="ghost" data-cc="publish:${r.id}">Publish for 7 days</button>` : ''}${r.state === 'live' || r.state === 'scheduled' ? `<button type="button" class="ghost" data-cc="correct:${r.id}">Correct</button><button type="button" class="ghost" data-cc="withdraw:${r.id}">Withdraw</button>` : ''}
      ${r.state === 'expired' || r.state === 'live' ? `<button type="button" class="ghost" data-cc="summary:${r.id}">Summary</button>` : ''}</div>${extra.summary?.id === r.id ? `<div class="stack" style="gap:2px">${C.summaryLines(extra.summary.s).map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}</div>` : ''}`).join('') : '<p class="muted small" style="margin:0">Nothing written yet.</p>'}
    <p class="muted small" style="margin:0">Publishing shows your words to members of this club only. A response can name one allowed action; it cannot change anyone's plan. You never see who used it.${d.open_reports ? ` ${d.open_reports} reported item${d.open_reports === 1 ? '' : 's'} to review.` : ''}</p>`;
}
async function act(p, ok) { try { const v = await p; if (ok) msg = ok; await load(); return v; } catch (e) { msg = say(e); draw(); return null; } }
async function click(e) {
  const sel = e.target.closest('[data-ccsel]'); if (sel) { sel.onchange = async () => { cur = sel.value; extra = {}; await load(); }; return; }
  const b = e.target.closest('[data-cc]'); if (!b) return;
  const [a, id] = b.dataset.cc.split(':'), val = i => (document.getElementById(i)?.value || '').trim();
  if (a === 'reload') return void load();
  if (a === 'invite') { try { extra.code = await api.invite(cur); } catch (er) { msg = say(er); } return draw(); }
  if (a === 'pollopen') { const days = +val('ccPollDays') || 3; return void act(api.pollOpen(cur, new Date().toISOString(), new Date(Date.now() + days * 864e5).toISOString()), 'The question is open.'); }
  if (a === 'pollwd') return void act(api.pollWithdraw(id), 'The question was withdrawn.');
  if (a === 'pollres') { try { extra.poll = await api.pollResult(id); } catch (er) { msg = say(er); } return draw(); }
  if (a === 'examples') { const keep = { t: val('ccTpl'), ti: val('ccTitle'), bo: document.getElementById('ccBody')?.value || '' }; extra.examples = examples(keep.t); draw(); document.getElementById('ccTpl').value = keep.t; document.getElementById('ccTitle').value = keep.ti; document.getElementById('ccBody').value = keep.bo; return; }
  if (a === 'save') { const t = val('ccTpl'), title = val('ccTitle'), body = val('ccBody'); if (!title || !body) { msg = 'Add a title and your words first.'; return draw(); }
    const kind = t === 'consistency-30' ? 'challenge' : 'response'; return void act(api.responseSave({ club: cur, kind, template: t, title, body, ...(kind === 'challenge' ? { starts_on: new Date().toISOString().slice(0, 10) } : {}) }), 'Saved as a draft. Members cannot see it yet.'); }
  if (a === 'publish') { if (!confirm('Publish this to the club now?')) return; return void act(api.responsePublish(id, null, new Date(Date.now() + 7 * 864e5).toISOString()), 'Published.'); }
  if (a === 'withdraw') { if (!confirm('Withdraw it? Members stop seeing it at once.')) return; return void act(api.responseWithdraw(id), 'Withdrawn.'); }
  if (a === 'correct') { const r = data.responses.find(x => x.id === id), title = prompt('Corrected title', r.title); if (title == null) return; const body = prompt('Corrected words', r.body); if (body == null) return; return void act(api.responseCorrect(id, title, body), 'Corrected. Members now see the new version.'); }
  if (a === 'summary') { try { extra.summary = { id, s: await api.summary(id) }; } catch (er) { msg = say(er); } return draw(); }
}
