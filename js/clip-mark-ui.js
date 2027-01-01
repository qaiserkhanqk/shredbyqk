// "Correct this": the screen for js/clip-mark.js (30 Dec 2026). Off for members; switched on in Settings > App health.
// After any camera result (lifting, rehab test, Performance Lab) a small button offers to mark it: watch, right / wrong /
// can't tell, save. Everything stays on this phone (IndexedDB 'shred_learn') until the owner exports it.
//  - The member's own results are marked in the normal app.
//  - Someone else's videos are marked in "Marking videos" (js/ownerpreview.js TEACH): nothing there reaches the owner's own
//    history, plan, Apple Health or the server. Uploads only: the app cannot safety-check a person it knows nothing about.
import * as L from './clip-mark.js';
import { teaching, enterTeach, exitPreview, previewOn, switchOn } from './ownerpreview.js';

const ON = 'qk_learn_on', DB = 'shred_learn';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const learnOn = () => { if (teaching()) return true; if (previewOn()) return false; try { return localStorage.getItem(ON) === '1'; } catch { return false; } };

/* ---------- Storage ---------- */
const db = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('clips', { keyPath: 'id' }); r.result.createObjectStore('people', { keyPath: 'code' }); }; r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
async function tx(stores, mode, f) { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction(stores, mode); let out; const q = f(t); if (q) q.onsuccess = () => { out = q.result; }; t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('not saved')); }); } finally { d.close(); } }
export const clips = () => tx(['clips'], 'readonly', t => t.objectStore('clips').getAll());
const everyone = () => tx(['people'], 'readonly', t => t.objectStore('people').getAll());
/** People on file. A removed person leaves only their code (gone: true), so an export can tell the training folder. */
export const people = async () => (await everyone()).filter(p => !p.gone);
export const removedCodes = async () => (await everyone()).filter(p => p.gone).map(p => p.code);
/** The clip is written only if its person is still on file: checked inside the same transaction. */
export const saveClip = (rec, person, isNew) => tx(['clips', 'people'], 'readwrite', t => {
  const ps = t.objectStore('people'); if (isNew) { ps.add(person); t.objectStore('clips').put(rec); return; }
  const q = ps.get(person.code); q.onsuccess = () => { if (!q.result || q.result.gone) t.abort(); else t.objectStore('clips').put(rec); };
});
export const removePerson = async code => { let n = 0; await tx(['clips', 'people'], 'readwrite', t => {
  t.objectStore('people').put({ code, gone: true }); const cs = t.objectStore('clips'), q = cs.getAll();
  q.onsuccess = () => { for (const c of q.result) if (c.person === code) { cs.delete(c.id); n++; } };
}); return n; };

/* ---------- The button after a result ---------- */
let H = { toast: () => {}, download: () => {}, faultsFor: () => [], startFile: null }, now = null, batch = null;
const pill = () => document.getElementById('clipMarkPill');
export function clearNote() { if (now?.url) URL.revokeObjectURL(now.url); now = null; pill()?.remove(); }
/** Called when a camera result is on the page. session: recorder JSON, copied here because the recorder is reused. */
export function note({ kind, session, answers, exercise = null, file = null, source = 'camera', quality = null }) {
  if (!learnOn() || source === 'demo' || !answers?.length) return;
  clearNote();
  const copy = structuredClone(session); if (exercise) copy.meta = { ...copy.meta, exercise }; // which lift the marks are about
  now = { kind, session: copy, answers, exercise, file, source, quality, url: null };
  const b = document.createElement('button'); b.type = 'button'; b.id = 'clipMarkPill'; b.className = 'cta clipmark-pill'; b.textContent = 'Correct this'; b.onclick = open;
  document.body.append(b);
}

/** A second reading of the same answer (js/two-check.js) joins the result being marked; it is never saved as the truth. */
export function addReadings(key, readings, take) { if (now && now.kind === 'rom' && take && now.take === take && now.answers.some(a => a.key === key)) now.readings = readings; }
/** Which recording the result on the page came from, so a later phone reading cannot join another clip. */
export function tagTake(take) { if (now?.kind === 'rom') now.take = take || null; }

/* ---------- The marking screen ---------- */
const nameOf = p => (p.self ? 'Me' : `${p.code}, added ${new Date(p.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`);
const row = (a, i) => `<fieldset class="clipmark-row" data-i="${i}"><legend>${esc(a.label)}${a.value != null && a.value !== true && a.type !== 'choice' ? ` <b>${esc(a.value)}${a.unit ? ' ' + esc(a.unit) : ''}</b>` : ''}</legend>
  <div class="btn-row">${(a.type === 'measure' ? [['measured', 'I measured it'], ['cant-tell', 'Can\'t tell']] : [['right', 'Right'], ['wrong', 'Wrong'], ['cant-tell', 'Can\'t tell']]).map(([v, t]) => `<label class="clipmark-opt"><input type="radio" name="lr${i}" value="${v}"><span>${t}</span></label>`).join('')}</div>
  ${a.type === 'count' ? '<label class="field" data-for="wrong" hidden>You counted<input type="number" inputmode="numeric" min="0" step="1" data-val></label>' : ''}
  ${a.type === 'measure' ? `<label class="field" data-for="measured" hidden>Measured with a tool${a.unit ? ` (${esc(a.unit)})` : ''}<input type="number" inputmode="decimal" step="any" data-val></label>` : ''}
  ${a.type === 'choice' ? `<label class="field" data-for="wrong" hidden>It was<select data-val><option value="">Choose</option>${(H.exercises?.() || []).map(x => `<option value="${esc(x.id)}">${esc(x.label)}</option>`).join('')}</select></label>` : ''}
  ${a.key.startsWith('fault:') ? '<label class="field" data-for="right" hidden>On which reps?<input type="text" inputmode="numeric" placeholder="3, 4" data-reps></label>' : ''}</fieldset>`;

async function open() {
  if (!now || document.getElementById('clipMarkDialog')) return;
  const n = now; let ps = []; try { ps = await people(); } catch (e) { console.warn('learn', e); return H.toast('This phone could not open the saved clips.'); }
  if (now !== n || document.getElementById('clipMarkDialog')) return;
  if (n.file && !n.url) n.url = URL.createObjectURL(n.file);
  // In the normal app the result is the member's own; someone else's belongs in Marking videos, where the person is always
  // chosen by hand (31 Dec 2026): a remembered choice put a new person's body points under somebody else's yes.
  const mine = !teaching(), self = ps.find(p => p.self), others = mine ? [] : ps.filter(p => !p.self);
  const who0 = [...(mine ? [] : [['', 'Choose']]), [self ? self.code : 'me', 'Me'], ...others.map(p => [p.code, nameOf(p)]), ...(mine ? [] : [['new', 'New person']])];
  const seen = new Set(n.answers.map(a => a.key)), missed = n.kind === 'form' ? H.faultsFor(n.exercise).filter(f => !seen.has('fault:' + f.id)) : [];
  const d = document.createElement('dialog'); d.id = 'clipMarkDialog'; d.className = 'clipmark'; d.setAttribute('aria-labelledby', 'clipMarkTitle');
  d.innerHTML = `<form method="dialog" class="stack"><div class="clipmark-top"><h2 class="display h2" id="clipMarkTitle">Correct this</h2><button class="ghost" type="button" data-x aria-label="Close">Close</button></div>
    ${n.url ? `<video src="${n.url}" controls playsinline muted></video>` : ''}
    <label class="field">Person<select id="clipMarkWho">${who0.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>
    <div class="stack" id="clipMarkConsent"><label class="check"><input type="checkbox" id="lcAdult"> <span data-me="I am 18 or over" data-new="They are 18 or over"></span></label>
      <label class="check"><input type="checkbox" id="lcAgree"> <span data-me="I agree that the body points can train the app" data-new="They agreed in writing that the body points can train the app"></span></label>
      <label class="check"><input type="checkbox" id="lcVideo"> The video may be used too</label></div>
    ${n.answers.map(row).join('')}
    ${missed.length ? `<fieldset class="clipmark-row"><legend>Everything it missed</legend><div class="stack" data-missrow><label class="field">Fault<select id="clipMarkMiss" data-miss><option value="">Nothing missed</option>${missed.map(f => `<option value="${esc(f.id)}">${esc(f.label)}</option>`).join('')}</select></label><label class="field" id="clipMarkMissReps" data-missreps hidden>On which reps?<input type="text" inputmode="numeric" placeholder="3, 4"></label></div></fieldset>` : ''}
    <p class="small" id="clipMarkErr" role="alert" hidden></p><button class="cta" type="button" id="clipMarkSave">Save</button></form>`;
  document.body.append(d);
  const $ = s => d.querySelector(s), who = $('#clipMarkWho'), fresh = () => who.value === 'me' || who.value === 'new', sync = () => { $('#clipMarkConsent').hidden = !fresh(); d.querySelectorAll('#clipMarkConsent input').forEach(x => { x.checked = false; }); if (fresh()) d.querySelectorAll('#clipMarkConsent span').forEach(x => { x.textContent = x.dataset[who.value]; }); };
  who.onchange = sync; sync();
  d.addEventListener('change', e => {
    if (e.target.type === 'radio') e.target.closest('fieldset').querySelectorAll('[data-for]').forEach(x => { x.hidden = x.dataset.for !== e.target.value; });
    // 31 Dec 2026: every fault it missed can be added. A fault left out here is taken as "not there" when the app is taught.
    if (e.target.matches('[data-miss]')) { const b = e.target.closest('[data-missrow]'); b.querySelector('[data-missreps]').hidden = !e.target.value;
      if (e.target.value && !b.nextElementSibling) { const c = b.cloneNode(true); c.querySelector('[data-miss]').removeAttribute('id'); c.querySelector('[data-missreps]').removeAttribute('id'); c.querySelector('[data-missreps]').hidden = true; c.querySelector('input').value = ''; c.querySelector('[data-miss]').value = ''; b.after(c); } }
  });
  $('[data-x]').onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  const err = m => { const p = $('#clipMarkErr'); p.textContent = m; p.hidden = false; p.scrollIntoView({ block: 'center' }); };
  $('#clipMarkSave').onclick = async () => {
    if (!who.value) return err('Choose the person first.');
    let person = ps.find(p => p.code === who.value); const isNew = !person;
    if (!person) { const c = L.consentFor({ code: L.nextCode(ps), adult: $('#lcAdult').checked, agreed: $('#lcAgree').checked, video: $('#lcVideo').checked, at: Date.now() }); if (!c.ok) return err(c.why); person = { ...c.person, ...(who.value === 'me' ? { self: true } : {}) }; }
    const truths = [];
    for (const [i, a] of n.answers.entries()) {
      const f = d.querySelector(`fieldset[data-i="${i}"]`), verdict = f.querySelector('input[type=radio]:checked')?.value;
      const r = L.correction(a, { verdict, value: f.querySelector('[data-val]')?.value, how: verdict === 'measured' ? 'tool' : 'eye' });
      if (!r.ok) return err(`${a.label}: ${r.why}`);
      const reps = L.cleanReps(f.querySelector('[data-reps]')?.value); if (verdict === 'right' && reps.length) r.truth.reps = reps;
      truths.push(r.truth);
    }
    for (const b of d.querySelectorAll('[data-missrow]')) { const miss = b.querySelector('[data-miss]').value; if (!miss || truths.some(t => t.key === 'fault:' + miss)) continue;
      const reps = L.cleanReps(b.querySelector('[data-missreps] input').value); truths.push({ key: 'fault:' + miss, missed: true, verdict: 'wrong', value: true, how: 'eye', ...(reps.length ? { reps } : {}) }); }
    const btn = $('#clipMarkSave'); btn.disabled = true;
    try {
      await saveClip(L.record({ id: `${n.kind}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), person, kind: n.kind, session: n.session, answers: n.answers, truths, readings: n.readings || [], allFaults: n.kind === 'form', source: n.source, file: n.file }), person, isNew);
    } catch (e) { console.warn('learn save', e); btn.disabled = false; return err('Not saved. The person may have been removed, or the phone is full.'); }
    d.close(); clearNote(); H.toast('Saved'); renderCard(); nextInBatch(n.file);
  };
  d.showModal();
}

/* ---------- Several videos, one after another ---------- */
/** Any other recording ends the row: its videos belong to the exercise they were picked for (31 Dec 2026). */
export function started(file) { if (batch && file !== batch.files[batch.i]) batch = null; }
function nextInBatch(done) {
  if (!batch || done !== batch.files[batch.i]) return;
  if (H.exercise?.() !== batch.exercise) { batch = null; H.toast('The exercise changed. Pick the other videos again.'); return; }
  batch.i++;
  if (batch.i >= batch.files.length) { H.toast(`All ${batch.files.length} videos marked`); batch = null; return; }
  H.toast(`Video ${batch.i + 1} of ${batch.files.length}`); H.startFile(batch.files[batch.i]);
}
/** Several videos picked for one exercise: the first starts now, the rest follow each Save. True when it took them. */
export function takeFiles(files) { batch = null; if (!learnOn() || !(files?.length > 1)) return false; batch = { files: [...files], i: 0, exercise: H.exercise?.() }; H.startFile(batch.files[0]); return true; }

/* ---------- Settings card ---------- */
async function renderCard() {
  const box = document.getElementById('clipMarkCard'); if (!box) return;
  const t = teaching(), on = learnOn(); box.hidden = !(on || t || switchOn()); // members never see it: it comes with the owner preview switch (7 taps on the app version)
  let cs = [], ps = []; if (on) { try { [cs, ps] = await Promise.all([clips(), people()]); } catch (e) { console.warn('learn', e); } }
  const s = L.summary(cs);
  box.innerHTML = `<label class="check"><input type="checkbox" id="clipMarkSwitch" ${on ? 'checked' : ''} ${t ? 'disabled' : ''}> Teach the app (for coaches)</label>
    ${on ? `<div class="kv">${Object.values(s).map(a => `<span>${a.name}</span><span>${a.clips} clip${a.clips === 1 ? '' : 's'}${a.pct != null ? ` · app right ${a.pct}%` : ''}</span>`).join('')}</div>
    <div class="btn-row"><button class="ghost" type="button" id="clipMarkTeach">${t ? 'Back to my data' : 'Mark other people\'s videos'}</button><button class="ghost" type="button" id="clipMarkExport" ${cs.length ? '' : 'disabled'}>Export clips</button></div>
    ${ps.length ? `<label class="field">Remove a person and all their clips<select id="clipMarkRemove"><option value="">Choose</option>${ps.map(p => `<option value="${esc(p.code)}">${esc(nameOf(p))}</option>`).join('')}</select></label>` : ''}` : ''}`;
  for (const f of document.querySelectorAll('#videoFile')) f.multiple = on;
}
export function initLearn(host) {
  H = { ...H, ...host };
  const at = document.getElementById('ownerPreviewCard'); if (!at) return;
  const box = document.createElement('div'); box.id = 'clipMarkCard'; box.className = 'card stack'; at.before(box); renderCard();
  at.addEventListener('change', () => setTimeout(renderCard, 0)); // the owner preview switch shows or hides this card
  box.addEventListener('change', async e => {
    if (e.target.id === 'clipMarkSwitch') { try { e.target.checked ? localStorage.setItem(ON, '1') : localStorage.removeItem(ON); } catch {} if (!e.target.checked) clearNote(); renderCard(); }
    if (e.target.id === 'clipMarkRemove' && e.target.value) { const code = e.target.value; if (!confirm(`Delete ${e.target.selectedOptions[0].textContent} and all their clips? This cannot be undone.`)) { e.target.value = ''; return; } try { const k = await removePerson(code); H.toast(`Removed, with ${k} clip${k === 1 ? '' : 's'}`); } catch { H.toast('Not removed. Try again.'); } renderCard(); }
  });
  box.addEventListener('click', async e => {
    if (e.target.id === 'clipMarkTeach') teaching() ? exitPreview() : enterTeach();
    if (e.target.id === 'clipMarkExport') { try { H.download(`clips-to-train-${Date.now()}.json`, L.exportPack(await clips(), await people(), new Date().toISOString(), await removedCodes())); } catch { H.toast('Could not read the clips.'); } }
  });
}
