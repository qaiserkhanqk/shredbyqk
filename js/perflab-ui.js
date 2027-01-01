// Performance Lab, the athlete's side (screen #perflab): consent, film one side-on video, send it. The result goes to
// the coach, never shown here; the athlete sees "Sent to your coach for review", then only what the coach approved:
// findings, the programme, the retest date and their own progress. Logic: js/perflab.js. Rules: js/perflab-rules.js.
// The video is passed straight to the upload and never kept by the app; the server deletes it after reading.
// Storage: the local fallback (one device, demo) unless the app is signed in to the club server (js/perflab-cloud.js).
import * as P from './perflab.js';
import { ANGLE_LINE } from './perflab-history.js';
import { SERVER3D_CONFIG, submitJob, pollJob } from './server3d.js';
import { LIB } from './library.js';
import { perfCloud } from './perflab-cloud.js';
import { moveFlag } from './move-contract.js';
import { deepOffered } from './deep.js';
import { deepCard, keptBlock, wireDeep, findingCardsHtml, trendHtml } from './deep-ui.js';
import { isStudio } from './studio-shell.js';
import * as OWN from './owner.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
let sentLocal = false; // the last thing was saved on this phone only (no coach server): never worded as sent (23 Dec 2026)
let ctx = null, busy = false, sent = false, sentSample = false; // sentSample: the last thing saved was a sample (never sent)

export function initPerfLab(c) { ctx = c; }

const serverOn = () => !!(SERVER3D_CONFIG.feature && SERVER3D_CONFIG.endpoint);
// Each draw is tied to the account signed in when it started (js/owner.js pin, 19 Dec 2026): everything sent from this
// screen goes through that pin, so after a sign-out, another account or "Delete all my data" nothing more is sent and
// no answer is shown or saved. `anon`: the on-phone demo (nobody signed in) ends when someone signs in.
const pinNow = () => OWN.pin(ctx?.cloud?.() || null, { anon: true });
const remote = p => (p.cloud?.signedIn ? perfCloud(p.cloud) : null);

/** Local db with this phone's user as an athlete in the demo club; name and age kept in step with the profile. */
function localDb() {
  const p = ctx.S.profile || {};
  let db = P.loadDb() || P.demoDb(p);
  db = { ...db, athletes: db.athletes.map(a => (a.userId === P.LOCAL_ME ? { ...a, name: p.name || a.name, age: p.age ?? null, ageSetAt: p.ageSetAt ?? null, dob: null /* the profile's age is the only age for this phone's own athlete: a restored date of birth must not outrank it (23 Dec 2026) */ } : a)) };
  P.saveDb(db);
  return db;
}

/** Everything the screen needs: { me, view: { reports, waiting }, mode } */
async function load(p) {
  const r = remote(p);
  if (r) { const me = (await r.myAthletes())[0] || null; return { me, view: me ? await r.athleteView() : { reports: [], waiting: 0 }, mode: 'cloud', r, p }; }
  const db = localDb();
  return { me: P.athleteOf(db, P.LOCAL_ME)[0], view: P.athleteView(db, P.LOCAL_ME), mode: 'local', db, p };
}

export async function renderPerfLab() {
  const root = $('#perfRoot'); if (!root || !ctx) return;
  const p = pinNow();
  let st; try { st = await load(p); } catch (e) { if (!p.live()) return renderPerfLab(); root.innerHTML = `<div class="card"><p class="small">Couldn’t reach the club server: ${esc(e.message)}</p></div>`; return; }
  if (!p.live()) return renderPerfLab(); // the account changed while loading: draw for the account signed in now
  const { me, view, mode } = st;
  // The weak links the coach's programme covers: the app's own correctives for them stand down (js/weaklinks.js).
  const cov = P.coachCovers(view.reports);
  if (JSON.stringify(cov) !== JSON.stringify(ctx.S.perflabCovers || { kinds: [], until: 0 })) { ctx.S.perflabCovers = cov; ctx.persist?.(); }
  if (!me) { const k = keptBlock(ctx.S.deep); root.innerHTML = joinCard() + (k && `<div class="card stack" id="dpKept">${k}</div>`); wireJoin(st); wireDeep({ ctx: { ...ctx, rerender: () => renderPerfLab() }, me, status }); return; }
  const gate = P.uploadGate(me);
  // Movement brief (athleteReceipt switch, off): "Your coach is reviewing your assessment." until approval, then a
  // plain-words receipt with the next check date. The screen code loads only when the switch is on.
  let receipt = '';
  if (moveFlag('athleteReceipt')) {
    try {
      const [ui, ps] = await Promise.all([import('./move-ui.js'), import('./pair-session.js')]);
      ui.ensureCss(document);
      receipt = `<div class="stack" id="pfReceipt">${ui.athleteReceiptHtml({ view, me, payload: ps.athletePayload, reviewing: ps.REVIEWING })}</div>`;
    } catch (e) { console.warn('receipt:', e.message); }
  }
  // 1 Jan 2027 (QK: scores at the start of every screen): the coach's notes and progress lead once there are some.
  root.innerHTML = `${view.reports.length ? `<div class="stack" id="pfReports">${view.reports.map(reportCard).join('')}</div>
    ${progressCard(view.reports)}
    ${trendHtml(view.reports)}` : ''}
    ${isStudio() ? studioSteps(gate) : ''}
    ${mode === 'local' ? '<p class="muted small" style="margin:0"><b>Demo on this phone.</b> No club server yet: the coach review is on this device at <code>coach.html</code> (Performance Lab).</p>' : ''}
    ${receipt}
    <div class="card stack" id="pfRecord">${recordCard(gate, me)}</div>
    ${gate.ok && deepOffered() ? deepCard(ctx.S.deep) : keptBlock(ctx.S.deep) && `<div class="card stack" id="dpKept"><span class="eyebrow">Deep analysis · kept videos</span>${keptBlock(ctx.S.deep)}</div>`}
    <p class="muted small" id="pfStatus" role="status" ${sent ? '' : 'hidden'}>${sent ? (sentSample ? P.SAMPLE_LINE : sentLocal ? P.LOCAL_LINE : P.SENT_LINE + ' You’ll see their notes here once they’ve looked at it.') : ''}</p>
    ${view.waiting ? `<div class="card"><p class="small" style="margin:0" id="pfWaiting">${mode === 'cloud' ? `<b>${view.waiting} test${view.waiting > 1 ? 's' : ''} with your coach.</b> ${P.SENT_LINE}` : `<b>${view.waiting} test${view.waiting > 1 ? 's' : ''} saved.</b> ${P.LOCAL_LINE}`}</p></div>` : ''}
    ${view.reports.length ? '' : '<div class="stack" id="pfReports"><div class="card"><p class="muted small" style="margin:0">No notes from your coach yet.</p></div></div>'}`;
  wire(st, gate);
}

// QK Studio (20 Dec 2026, brief §06): the club test in four plain steps, with where this athlete is. A person (the coach)
// reviews every club test; the app never shows a result before that.
function studioSteps(gate) {
  const steps = [['Agree', 'You (or a parent, under 18) agree before any video is sent.'], ['Film', 'One side-on video, whole body in view, under 20 seconds.'], ['Read', 'The server reads it, then deletes the video. A poor view is sent back with the reason.'], ['Coach review', 'Your coach checks the reading and sends you notes. Only then do you see it.']];
  const at = gate.ok ? 1 : 0;
  return `<details class="card st-capture" id="pfSteps"><summary><b>How the club test works</b></summary>
    <ol class="st-steps">${steps.map(([h, t], i) => `<li${i === at ? ' aria-current="step"' : ''}><span class="st-step-n" aria-hidden="true">${i + 1}</span><span><b>${esc(h)}</b><span>${esc(t)}</span></span></li>`).join('')}</ol></details>`;
}

function recordCard(gate, me) {
  const head = '<span class="eyebrow">Club test</span><h2 class="display h2" style="margin:0">Film one side-on video</h2>';
  if (gate.need === 'age') return `${head}<p class="small" style="margin:0">Add your age in Me → Profile first. Under-18s need a parent or guardian to agree before a video is sent.</p>`;
  if (gate.need === 'parent') return `${head}<p class="small" style="margin:0">${esc(P.PARENT_CONSENT)}</p>
    <label class="field">Parent or guardian’s name<input id="pfParent" maxlength="80" autocomplete="off"></label>
    <label class="check"><input type="checkbox" id="pfParentOk"> I am this athlete’s parent or guardian and I agree.</label>
    <div class="btn-row"><button type="button" class="cta" id="pfParentGo">Record agreement</button></div>`;
  if (gate.need === 'adult') return `${head}<p class="small" style="margin:0">${esc(P.ADULT_CONSENT)}</p><div class="btn-row"><button type="button" class="cta" id="pfAgree">I agree</button></div>`;
  return `${head}
    <ol class="small" style="margin:0;padding-left:18px"><li>Phone on a tripod at hip height, 3–5 m away, side-on.</li><li>Whole body in view the whole time; 3–5 reps, deliveries, kicks or one sprint start.</li><li>Under 20 seconds.</li></ol>
    <div class="grid2"><label class="field">Movement<select id="pfPreset">${Object.entries(P.PRESETS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
      <label class="field" id="pfArmWrap" hidden>Bowling arm<select id="pfArm"><option value="R">Right</option><option value="L">Left</option></select></label></div>
    ${serverOn() ? `<label class="field">Side-on video<input id="pfFile" type="file" accept="video/*"></label>
      <div class="btn-row"><button type="button" class="cta" id="pfSend">Send to my coach</button></div>`
      : isStudio() ? `<p class="small" style="margin:0" id="pfOff"><b>Not available yet.</b> The analysis server isn’t switched on, so a club test can’t be read or sent. Nothing here is a sample or a guess.</p>` // QK Studio (20 Dec 2026): no invented numbers in the Studio look
      : `<p class="muted small" style="margin:0">The analysis server isn’t switched on yet. A sample shows how it works. Its numbers are invented and are not yours.</p>
      <div class="btn-row"><button type="button" class="cta" id="pfSample">Try a sample (invented numbers)</button></div>`}
    <p class="muted small" style="margin:0">Your video is deleted after reading. Your coach sees the full report and sends you a short plan.${gate.minor ? ` Parent or guardian agreement recorded${me.parentConsentBy ? ` (${esc(me.parentConsentBy)})` : ''}.` : ''} <button type="button" class="ghost" style="padding:2px 8px;font-size:12px" id="pfWithdraw">Withdraw agreement</button></p>`;
}

function reportCard(r) {
  return `<div class="card stack pf-report"><span class="eyebrow">${r.sample ? 'Sample · invented numbers · ' : ''}${esc(r.presetName)} · ${day(r.at)}${r.manualReview?.label ? ` · ${esc(r.manualReview.label)}` : ''}</span><h3 class="display h3" style="margin:0">From your coach</h3>
    ${findingCardsHtml(r)}
    <p class="muted small" style="margin:0">Retest around ${day(r.retestAt)}. Coaching estimates, not a medical test. ${esc(ANGLE_LINE)}</p></div>`;
}

function progressCard(reports) {
  const prog = P.athleteProgress(reports);
  if (!prog.length) return reports.length ? '<div class="card"><p class="muted small" style="margin:0">Your progress shows here after your second approved test of the same movement.</p></div>' : '';
  return `<div class="card stack" id="pfProgress"><span class="eyebrow">Your progress</span>${prog.map(p => `<div><b class="small">${esc(p.presetName)}</b> <span class="muted small">${day(p.from)} → ${day(p.to)}, ${p.tests} tests</span>
    ${p.rows.map(x => `<div class="lab-row"><span>${esc(x.label)}</span><span>about ${x.base}°</span><span>about ${x.latest}°</span><span class="muted">${x.change > 0 ? '+' : ''}${x.change}°</span></div>`).join('')}</div>`).join('')}</div>`;
}

const joinCard = () => `<div class="card stack"><span class="eyebrow">Club test</span><p class="small" style="margin:0">Your club or QK gives you a club code.</p>
  <div class="grid2"><label class="field">Club code<input id="pfCode" maxlength="12" autocomplete="off"></label><label class="field">Date of birth<input id="pfDob" type="date"></label></div>
  <div class="btn-row"><button type="button" class="cta" id="pfJoin">Join the club</button></div></div>`;
function wireJoin(st) {
  $('#pfJoin').onclick = async () => {
    try { await st.r.joinClub($('#pfCode').value.trim(), ctx.S.profile?.name || 'Athlete', $('#pfDob').value || null); renderPerfLab(); }
    catch (e) { if (OWN.isStale(e)) return renderPerfLab(); ctx.toast(`Couldn’t join: ${e.message}`); }
  };
}

const status = t => { const el = $('#pfStatus'); if (el) { el.textContent = t; el.hidden = !t; } };

function wire(st, gate) {
  const { me, mode } = st;
  const save = async fn => {
    try {
      st.p.guard(); // drawn for another session: nothing is sent or changed
      if (mode === 'cloud') await fn.cloud();
      else { const db = P.loadDb(); P.saveDb({ ...db, athletes: db.athletes.map(a => (a.id === me.id ? fn.local(a) : a)) }); }
    } catch (e) { if (!OWN.isStale(e)) throw e; }
    renderPerfLab();
  };
  const agree = $('#pfAgree'); if (agree) agree.onclick = () => save({ local: a => P.giveAdultConsent(a), cloud: () => st.r.giveConsent() });
  const pg = $('#pfParentGo');
  if (pg) pg.onclick = () => {
    if (!$('#pfParentOk').checked) return ctx.toast('Tick the box to agree.');
    try { const name = $('#pfParent').value; P.recordParentConsent(me, name); save({ local: a => P.recordParentConsent(a, name), cloud: () => st.r.parentConsent(me.id, name) }); }
    catch (e) { ctx.toast(e.message); }
  };
  const wd = $('#pfWithdraw'); if (wd) wd.onclick = () => save({ local: a => P.withdrawConsent(a), cloud: () => st.r.withdrawConsent() });
  const pre = $('#pfPreset'); if (pre) pre.onchange = () => { $('#pfArmWrap').hidden = pre.value !== 'bowling'; };
  const send = async getResult => {
    if (busy) return;
    if (!P.uploadGate(me).ok || !st.p.live()) return renderPerfLab(); // re-check consent (and the account) at the moment of sending
    busy = true; sent = false;
    const btn = $('#pfSend') || $('#pfSample'); if (btn) btn.disabled = true;
    const preset = pre.value, arm = $('#pfArm').value;
    try {
      const result = await getResult(preset, arm, st.p);
      st.p.guard(); // the account changed while it was worked out: nothing is saved or sent for anyone
      if (result?.saved) { /* the server saved it for the coach; nothing comes back to this phone */ }
      // A sample stays on this phone: invented numbers never go to the coach's server (review 04E).
      else if (mode === 'cloud' && !result?.sample) await st.r.addTest(me, { result, preset, arm, lib: LIB });
      else { const { db } = P.addTest(P.loadDb(), { athleteId: me.id, by: P.LOCAL_ME, result, preset, arm, lib: LIB }); P.saveDb(db); }
      sentLocal = !result?.saved && (mode !== 'cloud' || !!result?.sample);
      sent = true; sentSample = !!result?.sample; busy = false; await renderPerfLab(); // the result itself is never shown here
    } catch (e) { busy = false; if (btn) btn.disabled = false; if (OWN.isStale(e) || !st.p.live()) return renderPerfLab(); status(e.message || 'Sending failed. Try again.'); }
  };
  const go = $('#pfSend');
  if (go) go.onclick = () => {
    const file = $('#pfFile').files?.[0];
    if (!file) return ctx.toast('Add a side-on video first.');
    // 23 Dec 2026 (acceptance journey 08): a club test is an all-out effort, so the same guard as the gym test is asked
    // before anything is sent (js/train-guard.js maxTestAllowed). It only ever blocks, and says why.
    { let g = null; try { g = ctx.maxTest?.(); } catch { g = null; } if (g && !g.ok) return ctx.toast(g.why || 'Testing is off for now.'); }
    SERVER3D_CONFIG.getToken = () => ctx.cloud?.()?.session?.access_token || null;
    send(async (preset, arm) => {
      status('Uploading the video…');
      const p = ctx.S.profile || {};
      const net = { fetchFn: st.p.fetch() }; // every request to the 3D server re-checks the account (js/owner.js)
      const id = await submitJob(file, { preset, arm, heightCm: p.heightCm, massKg: p.weightKg, perfAthlete: mode === 'cloud' ? me.id : null }, net);
      $('#pfFile').value = ''; // the app keeps no copy
      status('Uploaded. The server reads it, then deletes the video. This takes a minute or two.');
      return pollJob(id, { ...net, onProgress: (s, f) => status(s === 'queued' ? 'Waiting for the server…' : `Working it out: ${Math.round(f * 100)}%`) });
    });
  };
  wireDeep({ ctx: { ...ctx, rerender: () => renderPerfLab() }, me, send, status });
  const sample = $('#pfSample');
  if (sample) sample.onclick = () => send(async preset => P.sampleResult(preset, preset === 'squat' ? { kneeL: 88, kneeR: 102, hipAddL: 13, trunkLean: 48 } : {}));
}

// Test hook (browser tests): the module's own state.
if (typeof window !== 'undefined') window.__qkPerf = { render: () => renderPerfLab(), db: () => P.loadDb() };
