// "Correct this": the screen for js/clip-mark.js (30 Dec 2026). Off for members; switched on in Settings > App health.
// After any camera result (lifting, rehab test, Performance Lab) a small button offers to mark it: watch, right / wrong /
// can't tell, save. Everything stays on this phone (IndexedDB 'shred_learn') until the owner exports it.
//  - The member's own results are marked in the normal app.
//  - Someone else's videos are marked in "Marking videos" (js/ownerpreview.js TEACH): nothing there reaches the owner's own
//    history, plan, Apple Health or the server. Uploads only: the app cannot safety-check a person it knows nothing about.
import * as L from './clip-mark.js';
import * as Z from './clip-scan.js'; // posture, face and hair (1 Jan 2027)
import { VIEWS as SIGNS } from './skinscan.js';
import { teaching, enterTeach, exitPreview, previewOn, switchOn } from './ownerpreview.js';

const FAIR = 'qk_learn_fair'; export const fairOn = () => { try { return teaching() && localStorage.getItem(FAIR) === '1'; } catch { return false; } }; // the fair test (docs/fair-test.md): these people are never trained on
const ON = 'qk_learn_on', DB = 'shred_learn';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const learnOn = () => { if (teaching()) return true; if (previewOn()) return false; try { return localStorage.getItem(ON) === '1'; } catch { return false; } };

/* ---------- Storage ---------- */
const db = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 2); r.onupgradeneeded = () => { for (const [n, k] of [['clips', 'id'], ['people', 'code'], ['pics', 'id']]) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: k }); }; /* 2: pictures of a face or scalp, 1 Jan 2027 */ r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
async function tx(stores, mode, f) { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction(stores, mode); let out; const q = f(t); if (q) q.onsuccess = () => { out = q.result; }; t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('not saved')); }); } finally { d.close(); } }
export const clips = () => tx(['clips'], 'readonly', t => t.objectStore('clips').getAll());
const everyone = () => tx(['people'], 'readonly', t => t.objectStore('people').getAll());
/** People on file. A removed person leaves only their code (gone: true), so an export can tell the training folder. */
export const people = async () => (await everyone()).filter(p => !p.gone);
export const removedCodes = async () => (await everyone()).filter(p => p.gone).map(p => p.code);
/** The clip is written only if its person is still on file: checked inside the same transaction. */
export const saveClip = (rec, person, isNew, pics = []) => tx(['clips', 'people', 'pics'], 'readwrite', t => {
  const ps = t.objectStore('people'), put = () => { t.objectStore('clips').put(rec); for (const p of pics) t.objectStore('pics').put({ id: `${rec.id}:${p.view}`, clip: rec.id, person: person.code, view: p.view, blob: p.blob }); };
  if (isNew) { ps.add(person); put(); return; }
  const q = ps.get(person.code); q.onsuccess = () => { if (!q.result || q.result.gone) return t.abort(); if (person.pictures === true && !q.result.pictures) ps.put({ ...q.result, pictures: true, tone: person.tone, hair: person.hair }); put(); };
});
const pictures = () => tx(['pics'], 'readonly', t => t.objectStore('pics').getAll());
/** A second or third marker's answers, added to the record as it is stored now. False when it has gone or they already marked it. */
export const saveMark = (id, by, truths, at) => { let ok = false; return tx(['clips'], 'readwrite', t => { const cs = t.objectStore('clips'), q = cs.get(id); q.onsuccess = () => { const r = q.result && Z.addMark(q.result, by, truths, at); if (r) { cs.put(r); ok = true; } }; }).then(() => ok); };
export const removePerson = async code => { let n = 0; await tx(['clips', 'people', 'pics'], 'readwrite', t => {
  t.objectStore('people').put({ code, gone: true }); const ps = t.objectStore('pics'), pq = ps.getAll(); pq.onsuccess = () => { for (const p of pq.result) if (p.person === code) ps.delete(p.id); }; const cs = t.objectStore('clips'), q = cs.getAll();
  q.onsuccess = () => { for (const c of q.result) if (c.person === code) { cs.delete(c.id); n++; } };
}); return n; };

/* ---------- The button after a result ---------- */
let H = { toast: () => {}, download: () => {}, faultsFor: () => [], startFile: null }, now = null, batch = null;
const pill = () => document.getElementById('clipMarkPill');
export function clearNote() { if (now?.url) URL.revokeObjectURL(now.url); for (const u of now?.shown || []) URL.revokeObjectURL(u); now = null; pill()?.remove(); }
/* ---------- One Scan: posture, face and hair, one after another ---------- */
let queued = [], sameScan = null; // sameScan: { of, code } the person chosen for an earlier part of this very scan
const PART = { posture: 'posture', moves: 'movement', face: 'face', hair: 'hair' };
export function clearScan() { queued = []; sameScan = null; if (Z.isScan(now?.kind) && !document.getElementById('clipMarkDialog')) clearNote(); }
/** parts: { posture, moves, face, hair } as js/onescan-ui.js offerMarks() gives them. Pictures are copied now, in memory only, because the scan clears its own. */
export async function noteScan(of, parts) {
  if (!learnOn()) return; if (sameScan?.of !== of) { queued = []; sameScan = { of, code: null }; }
  const shot = (view, canvas) => new Promise(ok => { if (!canvas?.width) return ok(null); canvas.toBlob(blob => ok(blob && { view, blob }), 'image/jpeg', 0.9); }), made = [];
  const { posture: p, moves: m, face: f, hair: h } = parts, add = (kind, answers, frames = [], pics = []) => made.push(Promise.all(pics).then(x => ({ kind, answers, session: { meta: { kind }, frames }, pics: x.filter(Boolean), wanted: pics.length, source: 'camera' })));
  if (p) add('posture', Z.fromPosture(p.front, p.side), p.points ? Object.entries(p.points).map(([view, x]) => ({ view, ...x })) : []);
  if (m) add('moves', Z.fromMoves(m.refused ? null : m.map));
  if (f) add('face', Z.fromFace(f.refused ? null : f.areas || { found: [] }, SIGNS), [], f.refused ? [] : [shot('face', f.canvas)]);
  if (h) add('hair', Z.fromHair(h.refused ? null : h.shots), [], h.refused ? [] : (h.shots || []).map(s => shot(s.view, s.canvas)));
  const got = (await Promise.all(made)).filter(x => x.pics.length === x.wanted); if (sameScan?.of !== of) return; // they left meanwhile
  // A part is only ever scanned again after a refusal. The refusal stays in the list: dropped, wrong refusals would never be counted.
  if (now && Z.isScan(now.kind)) { queued.unshift(now); now = null; pill()?.remove(); } queued.push(...got); nextPart();
}
function nextPart() { if (now || !queued.length) return; now = { ...queued.shift(), exercise: null, file: null, url: null, shown: [] }; showPill(`Correct this: ${PART[now.kind]}`); }
/** Called when a camera result is on the page. session: recorder JSON, copied here because the recorder is reused. */
export function note({ kind, session, answers, exercise = null, file = null, source = 'camera', quality = null }) {
  if (!learnOn() || source === 'demo' || !answers?.length) return;
  clearNote();
  const copy = structuredClone(session); if (exercise) copy.meta = { ...copy.meta, exercise }; // which lift the marks are about
  now = { kind, session: copy, answers, exercise, file, source, quality, url: null };
  showPill('Correct this');
}
function showPill(text) { pill()?.remove(); const b = document.createElement('button'); b.type = 'button'; b.id = 'clipMarkPill'; b.className = 'cta clipmark-pill'; b.textContent = text; b.onclick = open; document.body.append(b); }

/** A second reading of the same answer (js/two-check.js) joins the result being marked; it is never saved as the truth. */
export function addReadings(key, readings, take) { if (now && now.kind === 'rom' && take && now.take === take && now.answers.some(a => a.key === key)) now.readings = readings; }
/** Which recording the result on the page came from, so a later phone reading cannot join another clip. */
export function tagTake(take) { if (now?.kind === 'rom') now.take = take || null; }

/* ---------- The marking screen ---------- */
const nameOf = p => (p.self ? 'Me' : `${p.code}, added ${new Date(p.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}${p.fair ? ', fair test' : ''}`);
const row = (a, i) => `<fieldset class="clipmark-row" data-i="${i}"><legend>${esc(a.label)}${a.value != null && a.value !== true && a.type !== 'choice' && !a.ask && !a.blind ? ` <b>${esc(a.value)}${a.unit ? ' ' + esc(a.unit) : ''}</b>` : ''}</legend>
  <div class="btn-row">${(a.type === 'count' && a.blind ? [['counted', 'I counted'], ['cant-tell', 'Can\'t tell']] : a.type === 'measure' ? [['measured', 'I measured it'], ['cant-tell', 'Can\'t tell']] : a.ask ? [[a.value ? 'right' : 'wrong', 'Yes'], [a.value ? 'wrong' : 'right', 'No'], ['cant-tell', 'Can\'t tell']] : [['right', 'Right'], ['wrong', 'Wrong'], ['cant-tell', 'Can\'t tell']]).map(([v, t]) => `<label class="clipmark-opt"><input type="radio" name="lr${i}" value="${v}"><span>${t}</span></label>`).join('')}</div>
  ${a.type === 'count' ? `<label class="field" data-for="${a.blind ? 'counted' : 'wrong'}" hidden>You counted<input type="number" inputmode="numeric" min="0" step="1" data-val></label>` : ''}
  ${a.type === 'measure' ? `<label class="field" data-for="measured" hidden>Measured with a tool${a.toolUnit || a.unit ? ` (${esc(a.toolUnit || a.unit)})` : ''}<input type="number" inputmode="decimal" step="any" data-val></label>` : ''}
  ${a.type === 'choice' ? `<label class="field" data-for="wrong" hidden>It was<select data-val><option value="">Choose</option>${(H.exercises?.() || []).map(x => `<option value="${esc(x.id)}">${esc(x.label)}</option>`).join('')}</select></label>` : ''}
  ${a.key.startsWith('fault:') ? '<label class="field" data-for="right" hidden>On which reps?<input type="text" inputmode="numeric" placeholder="3, 4" data-reps></label>' : ''}</fieldset>`;

const pick = (id, label, list, v = '') => `<label class="field">${label}<select id="${id}"><option value="">Choose</option>${list.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const pictured = (n, blobs) => blobs.map(p => { const u = URL.createObjectURL(p.blob); (n.shown ||= []).push(u); return `<img src="${u}" alt="${esc(p.view === 'face' ? 'The face' : p.view === 'crown' ? 'The crown' : 'The parting')}">`; }).join('');
/** Every answer on the screen. → { truths } or { why } */
function readMarks(d, answers) {
  const truths = [];
  for (const [i, a] of answers.entries()) {
    const f = d.querySelector(`fieldset[data-i="${i}"]`), said = f.querySelector('input[type=radio]:checked')?.value, num = f.querySelector('[data-val]')?.value, verdict = said === 'counted' ? (num && +num === a.value ? 'right' : 'wrong') : said, r = L.correction(a, { verdict, value: f.querySelector('[data-val]')?.value, how: verdict === 'measured' ? 'tool' : 'eye' });
    if (!r.ok) return { why: !said && a.type === 'count' && a.blind ? `${a.label}: type your count, or choose Can't tell.` : a.ask ? `${a.label} Choose Yes, No or Can't tell.` : `${a.label}: ${r.why}` }; const reps = L.cleanReps(f.querySelector('[data-reps]')?.value); if (verdict === 'right' && reps.length) r.truth.reps = reps; truths.push(r.truth);
  }
  return { truths };
}
const openValue = e => { if (e.target.type === 'radio') e.target.closest('fieldset').querySelectorAll('[data-for]').forEach(x => { x.hidden = x.dataset.for !== e.target.value; }); };

/** The next picture another marker should look at. Nothing says what the first one answered. */
async function secondLook() {
  if (document.getElementById('clipMarkDialog')) return; const by = document.getElementById('clipMarkBy')?.value; if (!by) return H.toast('Choose which marker you are first.');
  let rec, pics; try { rec = Z.waiting(await clips(), by)[0]; pics = rec ? (await pictures()).filter(p => p.clip === rec.id) : []; } catch (e) { console.warn('learn', e); return H.toast('This phone could not open the saved clips.'); }
  if (!rec) return H.toast('Nothing left for you to mark'); const n = { shown: [] }, d = document.createElement('dialog'); d.id = 'clipMarkDialog'; d.className = 'clipmark'; d.setAttribute('aria-labelledby', 'clipMarkTitle');
  d.innerHTML = `<form method="dialog" class="stack"><div class="clipmark-top"><h2 class="display h2" id="clipMarkTitle">Marker ${esc(by)}</h2><button class="ghost" type="button" data-x aria-label="Close">Close</button></div>${pictured(n, pics)}${rec.answers.map(row).join('')}
    <p class="small" id="clipMarkErr" role="alert" hidden></p><button class="cta" type="button" id="clipMarkSave">Save</button></form>`;
  document.body.append(d); d.addEventListener('change', openValue); d.querySelector('[data-x]').onclick = () => d.close(); d.addEventListener('close', () => { n.shown.forEach(u => URL.revokeObjectURL(u)); d.remove(); });
  d.querySelector('#clipMarkSave').onclick = async () => { const say = t => { const p = d.querySelector('#clipMarkErr'); p.textContent = t; p.hidden = false; p.scrollIntoView({ block: 'center' }); }, r = readMarks(d, rec.answers); if (r.why) return say(r.why);
    try { if (!(await saveMark(rec.id, by, r.truths, Date.now()))) return say('Not saved. This person may have been removed.'); } catch (e) { console.warn('learn save', e); return say('Not saved. Try again.'); } d.close(); H.toast('Saved'); await renderCard(by); };
  d.showModal();
}

async function open() {
  if (!now || document.getElementById('clipMarkDialog')) return;
  const n = now; let ps = []; try { ps = await people(); } catch (e) { console.warn('learn', e); return H.toast('This phone could not open the saved clips.'); }
  if (now !== n || document.getElementById('clipMarkDialog')) return;
  if (n.file && !n.url) n.url = URL.createObjectURL(n.file);
  // In the normal app the result is the member's own; someone else's belongs in Marking videos, where the person is always
  // chosen by hand (31 Dec 2026): a remembered choice put a new person's body points under somebody else's yes.
  const mine = !teaching(), self = ps.find(p => p.self), fair = fairOn(), others = mine ? [] : ps.filter(p => !p.self && !!p.fair === fair);
  const scan = Z.isScan(n.kind), face = Z.needsPicture(n.kind), same = scan && sameScan?.code && ps.some(p => p.code === sameScan.code) ? sameScan.code : '';
  const who0 = [...(mine ? [] : [['', 'Choose']]), ...(fair ? [] : [[self ? self.code : 'me', 'Me']]), ...others.map(p => [p.code, nameOf(p)]), ...(mine ? [] : [['new', 'New person']])];
  const answers = fair ? n.answers.filter(a => !a.key.startsWith('finding:')) : n.answers; // naming what stood out would tell the physio what the app saw
  const seen = new Set(answers.map(a => a.key)), missed = n.kind === 'form' ? H.faultsFor(n.exercise).filter(f => !seen.has('fault:' + f.id)) : [];
  const d = document.createElement('dialog'); d.id = 'clipMarkDialog'; d.className = 'clipmark'; d.setAttribute('aria-labelledby', 'clipMarkTitle');
  d.innerHTML = `<form method="dialog" class="stack"><div class="clipmark-top"><h2 class="display h2" id="clipMarkTitle">Correct this</h2><button class="ghost" type="button" data-x aria-label="Close">Close</button></div>
    ${n.url ? `<video src="${n.url}" controls playsinline muted></video>` : ''}
    <label class="field">Person<select id="clipMarkWho">${who0.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>
    <div class="stack" id="clipMarkConsent"><label class="check"><input type="checkbox" id="lcAdult"> <span data-me="I am 18 or over" data-new="They are 18 or over"></span></label>
      <label class="check"><input type="checkbox" id="lcAgree"> <span data-me="I agree that the body points can train the app" data-new="${fair ? 'They agreed in writing that the body points can be kept to test the app, never to train it' : 'They agreed in writing that the body points can train the app'}"></span></label>
      ${fair ? '<label class="field">Code from the other phone, if they have one<input type="text" id="lcCode" maxlength="7" placeholder="P123456" autocomplete="off" autocapitalize="characters"></label>' : ''}
      <label class="check"><input type="checkbox" id="lcVideo"> The video may be used too</label></div>
    ${face ? `<div class="stack" id="clipMarkPics"><label class="check"><input type="checkbox" id="lcPics"> <span>${mine ? 'I agree that my face and hair pictures can be kept, seen by our markers, and used to test and improve the app. I can say stop at any time.' : `They agreed in writing that their face and hair pictures can be kept, seen by our markers, ${fair ? 'and used to test the app, never to train it' : 'and used to test and improve the app'}. They can say stop at any time.`}</span></label>${pick('lcTone', mine ? 'Skin tone' : 'Skin tone (ask them)', Z.TONES)}${pick('lcHair', mine ? 'Hair type' : 'Hair type (ask them)', Z.HAIR)}</div>` : ''}
    ${scan ? `<label class="field">Phone model<input type="text" id="lcPhone" maxlength="40" placeholder="iPhone 15" autocomplete="off" value="${esc(sameScan?.phone || '')}"></label>${pick('lcLight', 'Light', Z.LIGHT, sameScan?.light)}${face ? pick('lcBy', 'Who is marking', Z.MARKERS.map(m => [m, `Marker ${m}`]), sameScan?.by) : ''}` : ''}
    ${n.pics?.length ? pictured(n, n.pics) : ''}
    ${answers.map(row).join('')}
    ${missed.length ? `<fieldset class="clipmark-row"><legend>Everything it missed</legend><div class="stack" data-missrow><label class="field">Fault<select id="clipMarkMiss" data-miss><option value="">Nothing missed</option>${missed.map(f => `<option value="${esc(f.id)}">${esc(f.label)}</option>`).join('')}</select></label><label class="field" id="clipMarkMissReps" data-missreps hidden>On which reps?<input type="text" inputmode="numeric" placeholder="3, 4"></label></div></fieldset>` : ''}
    <p class="small" id="clipMarkErr" role="alert" hidden></p><button class="cta" type="button" id="clipMarkSave">Save</button></form>`;
  document.body.append(d);
  const $ = s => d.querySelector(s), who = $('#clipMarkWho'), fresh = () => who.value === 'me' || who.value === 'new', sync = () => { $('#clipMarkConsent').hidden = !fresh(); d.querySelectorAll('#clipMarkConsent input').forEach(x => { x.checked = false; }); if (fresh()) d.querySelectorAll('#clipMarkConsent span').forEach(x => { x.textContent = x.dataset[who.value]; }); const b = $('#clipMarkPics'); if (b) { b.hidden = ps.find(p => p.code === who.value)?.pictures === true; b.querySelector('#lcPics').checked = false; b.querySelectorAll('select').forEach(x => { x.value = ''; }); } };
  if (scan) $('#lcVideo').closest('label').hidden = true; if (same) who.value = same; who.onchange = sync; sync();
  d.addEventListener('change', e => {
    openValue(e);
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
    const typed = isNew && fair ? $('#lcCode').value.trim().toUpperCase() : ''; if (typed && !/^P\d{6}$/.test(typed)) return err('Type the code as P and six numbers.'); if (typed && ps.some(p => p.code === typed)) return err('That code is on this phone. Choose it under Person.');
    if (!person) { const c = L.consentFor({ code: typed || L.nextCode(ps), adult: $('#lcAdult').checked, agreed: $('#lcAgree').checked, video: $('#lcVideo').checked, at: Date.now() }); if (!c.ok) return err(c.why); person = { ...c.person, ...(who.value === 'me' ? { self: true } : {}), ...(fair ? { fair: true } : {}) }; }
    if (face && person.pictures !== true) { const c = Z.pictureYes(person, { pictures: $('#lcPics').checked, tone: $('#lcTone').value, hair: $('#lcHair').value }); if (!c.ok) return err(c.why); person = c.person; }
    const where = scan ? Z.setting({ phone: $('#lcPhone').value, light: $('#lcLight').value }) : null, by = face ? $('#lcBy').value : ''; if (where && !where.ok) return err(where.why); if (face && !by) return err('Choose who is marking.');
    const marks = readMarks(d, answers); if (marks.why) return err(marks.why); const { truths } = marks;
    for (const b of d.querySelectorAll('[data-missrow]')) { const miss = b.querySelector('[data-miss]').value; if (!miss || truths.some(t => t.key === 'fault:' + miss)) continue;
      const reps = L.cleanReps(b.querySelector('[data-missreps] input').value); truths.push({ key: 'fault:' + miss, missed: true, verdict: 'wrong', value: true, how: 'eye', ...(reps.length ? { reps } : {}) }); }
    const btn = $('#clipMarkSave'); btn.disabled = true;
    try {
      const rec = L.record({ id: `${n.kind}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), person, kind: n.kind, session: n.session, answers, truths, readings: n.readings || [], allFaults: n.kind === 'form', source: n.source, file: n.file });
      if (where) Object.assign(rec.session.meta, { phone: where.phone, light: where.light });
      await saveClip(face ? Z.addMark({ ...rec, truths: [] }, by, truths, rec.at) : rec, person, isNew, n.pics || []);
      if (scan && sameScan) Object.assign(sameScan, { code: person.code, phone: where.phone, light: where.light, by: by || sameScan.by });
    } catch (e) { console.warn('learn save', e); btn.disabled = false; return err('Not saved. The person may have been removed, or the phone is full.'); }
    d.close(); clearNote(); H.toast(isNew && fair ? `Saved. Code ${person.code}` : 'Saved'); renderCard(); nextInBatch(n.file); nextPart();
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
async function renderCard(by = '') {
  const box = document.getElementById('clipMarkCard'); if (!box) return;
  const t = teaching(), on = learnOn(); box.hidden = !(on || t || switchOn()); // members never see it: it comes with the owner preview switch (7 taps on the app version)
  let cs = [], ps = []; if (on) { try { [cs, ps] = await Promise.all([clips(), people()]); } catch (e) { console.warn('learn', e); } }
  const s = L.summary(cs), left = cs.filter(c => Z.needsPicture(c.kind) && c.settled === false).length;
  box.innerHTML = `<label class="check"><input type="checkbox" id="clipMarkSwitch" ${on ? 'checked' : ''} ${t ? 'disabled' : ''}> Teach the app (for coaches)</label>
    ${on ? `<div class="kv">${Object.values(s).map(a => `<span>${a.name}</span><span>${a.clips} clip${a.clips === 1 ? '' : 's'}${a.pct != null ? ` · app right ${a.pct}%` : ''}</span>`).join('')}</div>
    <div class="btn-row"><button class="ghost" type="button" id="clipMarkTeach">${t ? 'Back to my data' : 'Mark other people\'s videos'}</button><button class="ghost" type="button" id="clipMarkExport" ${cs.length || (await removedCodes()).length ? '' : 'disabled'}>Export clips</button></div>
    ${t ? `<label class="check"><input type="checkbox" id="clipMarkFair" ${fairOn() ? 'checked' : ''}> Fair test: never used for training</label>` : ''}
    ${t ? '<button class="ghost" type="button" id="clipMarkScan">Scan a person</button>' : ''}
    ${left ? `<div class="stack">${pick('clipMarkBy', 'I am', Z.MARKERS.map(m => [m, `Marker ${m}`]), by)}<button class="ghost" type="button" id="clipMarkSecond">Second look (${left} waiting)</button></div>` : ''}
    ${ps.length ? `<label class="field">Remove a person, their clips and pictures<select id="clipMarkRemove"><option value="">Choose</option>${ps.map(p => `<option value="${esc(p.code)}">${esc(nameOf(p))}</option>`).join('')}</select></label>` : ''}` : ''}`;
  for (const f of document.querySelectorAll('#videoFile')) f.multiple = on;
}
export function initLearn(host) {
  H = { ...H, ...host };
  const at = document.getElementById('ownerPreviewCard'); if (!at) return;
  const box = document.createElement('div'); box.id = 'clipMarkCard'; box.className = 'card stack'; at.before(box); renderCard();
  at.addEventListener('change', () => setTimeout(renderCard, 0)); // the owner preview switch shows or hides this card
  box.addEventListener('change', async e => {
    if (e.target.id === 'clipMarkSwitch') { try { e.target.checked ? localStorage.setItem(ON, '1') : localStorage.removeItem(ON); } catch {} if (!e.target.checked) clearNote(); renderCard(); }
    if (e.target.id === 'clipMarkFair') { try { e.target.checked ? localStorage.setItem(FAIR, '1') : localStorage.removeItem(FAIR); } catch {} clearScan(); }
    if (e.target.id === 'clipMarkRemove' && e.target.value) { const code = e.target.value; if (!confirm(`Delete ${e.target.selectedOptions[0].textContent} and all their clips and pictures from this phone? This cannot be undone. Delete exported files too.`)) { e.target.value = ''; return; } try { const k = await removePerson(code); H.toast(`Removed, with ${k} clip${k === 1 ? '' : 's'}`); } catch { H.toast('Not removed. Try again.'); } renderCard(); }
  });
  box.addEventListener('click', async e => {
    if (e.target.id === 'clipMarkTeach') teaching() ? exitPreview() : enterTeach();
    if (e.target.id === 'clipMarkScan') H.scanPerson?.(); if (e.target.id === 'clipMarkSecond') secondLook();
    if (e.target.id === 'clipMarkExport') { const data = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
      try { const pics = []; for (const p of await pictures()) pics.push({ clip: p.clip, person: p.person, view: p.view, data: await data(p.blob) }); if (pics.length && !confirm(`This file holds ${pics.length} face or hair picture${pics.length === 1 ? '' : 's'}. Keep it private.`)) return; H.download(`clips-to-train-${Date.now()}.json`, L.exportPack(await clips(), await people(), new Date().toISOString(), await removedCodes(), pics)); } catch { H.toast('Could not read the clips.'); } }
  });
}
