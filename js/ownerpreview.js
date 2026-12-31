// Owner preview (QK only, 2026-12-11): "I need to see the menstrual cycle because I'm building the app."
// QK's own profile is male, so cycle, hormone and other women-only screens are hidden from him. This lets him view the
// app as one of the made-up people in js/ownerpreview-personas.js.
//
// How it is turned on: Me → Settings → "App health & diagnostics", tap the "App version" line 7 times. An "Owner
// preview" switch appears; once switched on it stays in Settings until switched off. Both settings live in
// localStorage, never in S, so they never sync to the server or the coach.
//
// Sandbox: this module is the FIRST import of js/app.js, so it runs before anything reads storage. While a preview is
// on it lays an in-memory layer over localStorage (every write goes to memory and is thrown away; reads see the
// persona's copy of the state), sends every IndexedDB database to a separate preview copy, gives the cycle screen the
// persona's demo cycle in its own store, and blocks Apple Health writes, lock-screen notifications and the coach
// server. Turning it off reloads the app, and the real data, which was never written, is exactly as before.
import { PERSONAS, personaById, applyPersona, personaFlags, demoCycle, localDay } from './ownerpreview-personas.js';
import { readFlags } from './cycle/flags.js';
import { imagingOn, setImagingFlag, readImagingFlags } from './rehab-imaging.js';
import { signedOff, SCAN_REVIEW } from './rehab-scan-rules.js';
import { readLgFlags, setLgFlag } from './lg-flags.js'; // QK Longevity four results (21 Dec 2026, default off)
// 21 Dec 2026: the switch can be used while the rules run for review (unsigned); the label says which.
const scanRulesApproved = () => signedOff() || SCAN_REVIEW.on;
import { readProtoFlags, setProtoFlag, PROTO_KEY } from './proto-flags.js';
import { launchFlag, setLaunchFlag } from './launch-flags.js'; // studioShell: QK Studio preview shell (20 Dec 2026)

const PREVIEW = 'shred_owner_preview', SWITCH = 'shred_owner_preview_on';
const PASS = new Set([PREVIEW, SWITCH, 'shred_imaging_flags_v1', PROTO_KEY]); // the preview's own settings are real, so turning it off works; owner test switches too
const MAIN = 'shred_qk_v1', FLAGS = 'shred_flags_v2';
const IDB_SUFFIX = '__ownerpreview';
const HEALTH_WRITES = new Set(['saveWorkout', 'saveWeight', 'saveMeals', 'deleteMeals']);

let LS = null; try { LS = typeof window !== 'undefined' ? window.localStorage || null : null; } catch { LS = null; } // none in Node tests
const rawGet = k => { try { return LS ? Storage.prototype.getItem.call(LS, k) : null; } catch { return null; } };

/** The persona being viewed, or null. Read once at start: a change always reloads the app. */
const ACTIVE = (() => { try { const v = JSON.parse(rawGet(PREVIEW) || 'null'); return personaById(v?.id) ? v.id : null; } catch { return null; } })();
export const previewOn = () => !!ACTIVE;
export const teaching = () => ACTIVE === 'teach'; // marking other people's videos (js/clip-mark-ui.js, 30 Dec 2026)
export const previewPersona = () => personaById(ACTIVE);

/* ---------- The storage layer (only while a preview is on) ---------- */
let SCENARIO = null;
if (ACTIVE && LS && typeof Storage !== 'undefined') install(ACTIVE);

function install(id) {
  const P = Storage.prototype, og = { get: P.getItem, set: P.setItem, rm: P.removeItem, clear: P.clear, key: P.key };
  const mem = new Map(), gone = new Set();
  let real = {}; try { real = JSON.parse(og.get.call(LS, MAIN) || '{}') || {}; } catch { real = {}; }
  mem.set(MAIN, JSON.stringify(applyPersona(real, id)));
  mem.set(FLAGS, JSON.stringify(personaFlags(readFlags(LS), id)));
  gone.add('shred_scenario'); // a loaded scenario does not mix with a preview
  const mine = s => s === LS;
  P.getItem = function (k) { k = String(k); if (!mine(this) || PASS.has(k)) return og.get.call(this, k); if (mem.has(k)) return mem.get(k); return gone.has(k) ? null : og.get.call(this, k); };
  P.setItem = function (k, v) { k = String(k); if (!mine(this) || PASS.has(k)) return og.set.call(this, k, v); mem.set(k, String(v)); gone.delete(k); };
  P.removeItem = function (k) { k = String(k); if (!mine(this) || PASS.has(k)) return og.rm.call(this, k); mem.delete(k); gone.add(k); };
  P.clear = function () { if (!mine(this)) return og.clear.call(this); for (let i = 0, k; (k = og.key.call(this, i)) != null; i++) if (!PASS.has(k)) gone.add(k); mem.clear(); };
  // IndexedDB (photos, skin, hair, voice recordings, the cycle store): a separate preview copy of each database.
  const F = globalThis.IDBFactory?.prototype;
  if (F) {
    const open = F.open, del = F.deleteDatabase, to = n => (String(n) === 'shred_learn' /* the marked clips are what this mode is for */ || String(n).endsWith(IDB_SUFFIX) ? String(n) : String(n) + IDB_SUFFIX);
    F.open = function (name, ...v) { return open.call(this, to(name), ...v); };
    F.deleteDatabase = function (name) { return del.call(this, to(name)); };
  }
  const p = personaById(id), today = localDay();
  let cycle = null; try { cycle = demoCycle(id, today); } catch (e) { console.warn('owner preview: demo cycle', e); }
  SCENARIO = { id: `owner-preview-${id}`, week: today, title: p.label, cycle };
}

/** For js/cycle/ui.js: the demo cycle to load into its own scenario store, or null when no preview is on. */
export const previewScenario = () => SCENARIO;

/** Apple Health with every write switched off while a preview is on (reads still work). */
export function sandboxHealth(P) {
  if (!ACTIVE || !P) return P;
  return new Proxy(P, { get(t, k) { if (HEALTH_WRITES.has(k)) return async () => ({ preview: true }); const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
}

/* ---------- Turning it on and off ---------- */
const set = (k, v) => { try { v == null ? LS.removeItem(k) : LS.setItem(k, v); } catch { /* storage blocked */ } };
export const switchOn = () => rawGet(SWITCH) === '1';
export function enterPreview(id, reload = () => location.reload()) { if (!personaById(id)) return; set(SWITCH, '1'); set(PREVIEW, JSON.stringify({ id })); reload(); }
export function enterTeach(reload = () => location.reload()) { set(PREVIEW, JSON.stringify({ id: 'teach' })); reload(); }
export function exitPreview(reload = () => location.reload()) { set(PREVIEW, null); reload(); }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The banner at the top of every screen while a preview is on. Tapping it exits. */
export function bannerHTML(p = previewPersona()) {
  if (!p) return '';
  if (p.teach) return `<button type="button" class="scen-banner op-banner" data-op="exit" aria-label="Marking videos. Nothing here is saved to your own record. Back to my data."><span><b>Marking videos</b>. Nothing here is saved to your own record.</span><span>Back to my data</span></button>`;
  return `<button type="button" class="scen-banner op-banner" data-op="exit" aria-label="Owner preview: viewing as ${esc(p.label)}. Your data isn't changed. Back to my data."><span>Owner preview: viewing as <b>${esc(p.label)}</b>. Your data isn't changed.</span><span class="op-exit" aria-hidden="true">Back to my data</span></button>`;
}

/** The Settings card: the switch, and the "View as" picker while the switch is on. */
export function cardHTML({ on = switchOn(), active = ACTIVE } = {}) {
  return `<span class="eyebrow">Owner preview · QK only</span>
    <label class="check"><input type="checkbox" id="opSwitch" ${on ? 'checked' : ''}> Owner preview</label>
    ${on ? `<label class="field">View as<select id="opPick"><option value="">Choose a person</option>${PERSONAS.map(p => `<option value="${p.id}" ${p.id === active ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select></label>
    <p class="muted small" style="margin:0">See every screen and card this person would see, filled with made-up data. Your own data, plan and Apple Health are not changed, and nothing is sent to the coach server.</p>
    ${active ? '<button type="button" class="ghost full" data-op="exit">Back to my data</button>' : ''}` : ''}
    <label class="check"><input type="checkbox" id="opImaging" ${imagingOn() ? 'checked' : ''}> Scan reports in rehab (test, this phone only)</label>
    <label class="check"><input type="checkbox" id="opScalp" ${readProtoFlags().scalpScanner ? 'checked' : ''}> Scalp scanner on the Hair page (prototype, this phone only)</label>
    <label class="check"><input type="checkbox" id="opBody" ${readProtoFlags().bodyReview ? 'checked' : ''}> Review my body on Progress (prototype, this phone only)</label>
    <label class="check"><input type="checkbox" id="opLab" ${readProtoFlags().twinLab ? 'checked' : ''}> Body lab extras in Review my body (prototype, this phone only)</label>
    <label class="check"><input type="checkbox" id="opViewer" ${readProtoFlags().viewerLarge ? 'checked' : ''}> Larger anatomy viewer (prototype, this phone only)</label>
    <label class="check"><input type="checkbox" id="opKnee" ${readProtoFlags().kneeModel ? 'checked' : ''}> Articulated knee drawing (needs physio review, this phone only)</label>
    <label class="check"><input type="checkbox" id="opHomeCal" ${readProtoFlags().homeCalendar ? 'checked' : ''}> Week calendar on Home (prototype, this phone only)</label>
    <label class="check"><input type="checkbox" id="opLgFour" ${readLgFlags().overview ? 'checked' : ''}> Four Longevity results: Biological Age, Fitness Age, Metabolic and Recovery Health (preview, this phone only)</label>
    <label class="check"><input type="checkbox" id="opStudio" ${launchFlag('studioShell') ? 'checked' : ''}> QK Studio look and five tabs (preview, this phone only; the app reloads)</label>
    <label class="check"><input type="checkbox" id="opScanRules" ${!scanRulesApproved() ? 'disabled' : readImagingFlags().scanRules ? 'checked' : ''}> Scan tick-list rules ${signedOff() ? '(requires scan reports on this phone)' : scanRulesApproved() ? '(draft, on for review: not yet signed by QK and the physiotherapist)' : '(off pending QK and physiotherapist approval)'}</label>`;
}

/* ---------- On screen ---------- */
let revealed = false, taps = [];
export const TAPS_TO_REVEAL = 7;
/** Counts quick taps (within 4 s of each other); true on the tap that reaches the count. Pure, for tests. */
export function countTap(list, t, need = TAPS_TO_REVEAL) { const next = [...list.filter(x => t - x < 4000), t]; return next.length >= need ? { list: [], hit: true } : { list: next, hit: false }; }

function renderCard() {
  const box = document.getElementById('ownerPreviewCard'); if (!box) return;
  box.hidden = !(revealed || switchOn() || ACTIVE); if (box.hidden) { box.innerHTML = ''; return; }
  box.innerHTML = cardHTML();
}
function renderBanner() {
  let b = document.getElementById('opBanner'); const html = bannerHTML();
  if (!html) { b?.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'opBanner'; b.setAttribute('role', 'status'); document.body.prepend(b); }
  b.innerHTML = html;
}

export function initOwnerPreview({ toast = () => {} } = {}) {
  renderBanner(); renderCard();
  document.addEventListener('click', e => {
    // While a preview is on, "Delete all my data" must not reach the real phone data.
    if (ACTIVE && e.target.closest('#wipeBtn')) { e.preventDefault(); e.stopImmediatePropagation(); toast('Turn off Owner preview first. Nothing was deleted.'); return; }
    if (e.target.closest('[data-appver]')) {
      const r = countTap(taps, Date.now()); taps = r.list;
      if (r.hit && !revealed && !switchOn()) { revealed = true; renderCard(); toast('Owner preview switch is now in Settings.'); }
      return;
    }
    if (e.target.closest('[data-op="exit"]')) exitPreview();
  }, true);
  document.addEventListener('change', e => {
    if (e.target.id === 'opSwitch') {
      if (e.target.checked) { set(SWITCH, '1'); renderCard(); return; }
      set(SWITCH, null); revealed = false;
      if (ACTIVE) return exitPreview();
      renderCard();
    }
    if (e.target.id === 'opPick' && e.target.value) enterPreview(e.target.value);
    if (e.target.id === 'opLab') { setProtoFlag('twinLab', e.target.checked); toast(e.target.checked ? 'Body lab extras on. They show inside Review my body.' : 'Body lab extras off.'); }
    if (e.target.id === 'opViewer') { setProtoFlag('viewerLarge', e.target.checked); toast(e.target.checked ? 'Larger anatomy viewer on for this phone.' : 'Larger anatomy viewer off.'); }
    if (e.target.id === 'opKnee') { setProtoFlag('kneeModel', e.target.checked); toast(e.target.checked ? 'Knee drawing on for this phone. It shows on knee rehab plans.' : 'Knee drawing off.'); }
    if (e.target.id === 'opHomeCal') { setProtoFlag('homeCalendar', e.target.checked); toast(e.target.checked ? 'Week calendar on Home for this phone.' : 'Week calendar off.'); }
    if (e.target.id === 'opBody') { setProtoFlag('bodyReview', e.target.checked); toast(e.target.checked ? 'Review my body on for this phone. Open Progress.' : 'Review my body off.'); }
    if (e.target.id === 'opScalp') { setProtoFlag('scalpScanner', e.target.checked); toast(e.target.checked ? 'Scalp scanner on for this phone. Open Longevity, then Hair.' : 'Scalp scanner off.'); }
    if (e.target.id === 'opImaging') { setImagingFlag('imagingReport', e.target.checked); toast(e.target.checked ? 'Scan reports on for this phone. Open Rehab to see it.' : 'Scan reports off.'); }
    if (e.target.id === 'opStudio') { setLaunchFlag('studioShell', e.target.checked); toast(e.target.checked ? 'Studio preview on. Reloading.' : 'Classic look. Reloading.'); setTimeout(() => location.reload(), 600); }
    if (e.target.id === 'opLgFour') { setLgFlag('overview', e.target.checked); toast(e.target.checked ? 'Four results on for this phone. Open Longevity.' : 'Four results off.'); }
    if (e.target.id === 'opScanRules') {
      if (!scanRulesApproved()) { e.target.checked = false; return; }
      setImagingFlag('scanRules', e.target.checked);
      toast(e.target.checked ? 'Scan rules require scan reports to be on.' : 'Scan rules off.');
    }
  });
}
