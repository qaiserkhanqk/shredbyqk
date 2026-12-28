// Injury & Recovery brief, section G (camera helper, 25 Dec 2026): "Add a scan or report". Optional.
// Ported from the brief's implementation kit (injury-kit/report-intake/report-intake.mjs) into the app's own design
// system: the app's buttons, chips and folds, no separate style sheet and no shadow root. The flow and every state
// below are the kit's: three ways to add a file, one question, plain chips, "Skip for now", and urgent help that stays
// reachable while a save is running. What is new here: ids carry an "ri-" prefix (they share the page with the app),
// `side` may be a function (the side is chosen on the same form), and a refused save can say why in plain words.
//
// It keeps nothing and sends nothing by itself. onHold writes the person's answer to their limits (js/rehab-limits.js),
// separately from any file; onSave keeps the file on this phone. Both must be safe to call twice with the same id.
import { accept, checkSelection, statement } from './rehab-report-policy.js';

const glyph = {
  camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  gallery: 'M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M17 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  folder: 'M2 6a1 1 0 0 1 1-1h6l2 2h10v12H2z M2 10h19',
};
const icon = name => '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="' + glyph[name] + '"/></svg>';
const picker = (id, label, attrs) => '<button type="button" class="ghost full ri-pick" data-pick="' + id + '">' + icon(id) + '<span>' + label + '</span></button><input hidden type="file" data-input="' + id + '" ' + attrs + '>';
const option = (v, l) => '<label class="ri-chip"><input type="checkbox" value="' + v + '"><span>' + l + '</span></label>';
const radio = (name, v, l, on = false) => '<label class="ri-chip"><input type="radio" name="' + name + '" value="' + v + '"' + (on ? ' checked' : '') + '><span>' + l + '</span></label>';

/** The component's own small layout rules, in the app's colours. Added to the page once. */
export const INTAKE_CSS = `.ri{display:flex;flex-direction:column;gap:10px}.ri-pick{display:flex;align-items:center;gap:10px;justify-content:flex-start;min-height:52px;text-align:start}
.ri-pick svg{flex-shrink:0;color:var(--z1)}.ri-row{display:flex;flex-wrap:wrap;gap:8px}.ri-chip{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:8px 12px;border:1px solid var(--line,rgba(127,127,127,.35));border-radius:12px;cursor:pointer;font-size:.95rem}
.ri-chip input{width:18px;height:18px;flex-shrink:0;accent-color:var(--z1)}.ri-chip:has(:checked){border-color:var(--z1)}.ri-chip:focus-within{outline:2px solid var(--z1);outline-offset:2px}
.ri fieldset{border:0;padding:0;margin:0;min-width:0}.ri legend{font-weight:650;margin-bottom:8px;padding:0}.ri-bar{display:flex;justify-content:space-between;align-items:center;gap:10px}
.ri [hidden]{display:none!important}.ri-preview{width:100%;max-height:160px;object-fit:contain;border-radius:10px;background:rgba(127,127,127,.12)}.ri-notice{color:var(--warn);margin:0;min-height:1.2em}.ri-help{min-height:44px}`;

export function intakeHtml() {
  return `<div class="ri">
  <div class="ri-bar"><span class="eyebrow">Add a scan or report · optional</span><button type="button" class="linkbtn ri-help" id="ri-help">Urgent help</button></div>
  <span class="muted small" id="ri-context"></span>
  <p class="small" style="margin:0">A photo of the written page is enough. You can also add a picture of your MRI or X-ray.</p>
  <div id="ri-pickers" class="stack">
  ${picker('camera', 'Take a photo', 'accept="image/*" capture="environment"')}
  ${picker('gallery', 'Choose from photos', 'accept="' + accept.split(',').slice(0, -1).join(',') + '"')}
  ${picker('folder', 'Choose a file', 'accept="' + accept + '"')}
  <span class="muted small">Photo or PDF, up to 10 MB. One file at a time.</span></div>
  <div hidden id="ri-picked" class="stack">
  <img id="ri-preview" class="ri-preview" hidden alt="Your chosen picture"><div class="ri-bar"><b class="small" id="ri-meta"></b><button type="button" class="linkbtn ri-help" id="ri-remove">Remove</button></div>
  <span class="muted small" id="ri-fallback"></span>
  <details class="fold"><summary class="small">Label this file (optional)</summary><fieldset style="margin-top:8px"><legend class="small">What are you adding?</legend><div class="ri-row">
  ${radio('ri-kind', 'report', 'Written report')}${radio('ri-kind', 'image', 'Scan picture')}${radio('ri-kind', 'letter', 'Care instructions')}${radio('ri-kind', 'unknown', 'I’m not sure', true)}</div></fieldset></details>
  <label class="ri-chip"><input id="ri-consent" type="checkbox"><span>Keep this file on this phone. Nothing will be sent.</span></label>
  </div>
  <fieldset id="ri-answer"><legend class="small">Did your doctor or physio ask you to avoid anything?</legend><div class="ri-row">
  ${radio('ri-advice', 'yes', 'Yes')}${radio('ri-advice', 'no', 'No')}${radio('ri-advice', 'unsure', 'I’m not sure')}</div></fieldset>
  <fieldset hidden id="ri-limits"><legend class="small">What did they mention?</legend><div class="ri-row">
  ${option('running', 'Running')}${option('jumping', 'Jumping')}${option('turning', 'Twisting')}${option('lifting', 'Lifting')}${option('weight-bearing', 'Putting weight on it')}${option('other', 'Something else')}</div></fieldset>
  <span class="muted small" id="ri-adviceHelp">Any limits you share stay in your plan even if you remove the file.</span>
  <details class="fold"><summary class="small">How does this affect my plan?</summary><p class="small" style="margin:6px 0 0">We use what you tell us to pause affected activities. Only a clinician can confirm when to restart. The app can’t read scans or reports.</p></details>
  <p class="ri-notice small" id="ri-notice" role="status" aria-live="polite"></p>
  <button type="button" class="cta" id="ri-next">Continue</button>
  <button type="button" class="linkbtn ri-help" id="ri-skip">Skip for now</button>
  </div>`;
}

export function mountIntake(root, { episode, side, bodyLabel, onHold, onSave, onFinish, onUrgent }) {
  // callbacks for hold and file must be idempotent on eventId. Resolve only after commit.
  const sideNow = () => (typeof side === 'function' ? side() : side);
  statement({ episode, side: sideNow(), answer: 'no' });
  const token = () => globalThis.crypto.randomUUID();
  if (!root || [onHold, onSave, onFinish, onUrgent].some(f => typeof f !== 'function')) throw Error('Provide all host callbacks');
  const scope = root.shadowRoot || root; // the kit's test double passes a shadow root; the app passes a plain element
  scope.innerHTML = intakeHtml();
  const q = s => scope.querySelector(s), all = s => [...scope.querySelectorAll(s)];
  let file = null, url = null, busy = false, done = false, locked = false, disposed = false, eventId = token(), fileId = token();
  const msg = x => { q('#ri-notice').textContent = x; };
  const reset = () => {
    if (url) URL.revokeObjectURL(url);
    url = null; file = null; fileId = token();
    const im = q('#ri-preview'); im.onerror = null; im.hidden = true; im.removeAttribute('src');
    q('#ri-consent').checked = false; q('[value="unknown"]').checked = true;
    q('#ri-picked').hidden = true; q('#ri-pickers').hidden = false;
    all('[data-input]').forEach(i => { i.value = ''; });
    q('#ri-next').textContent = 'Continue';
  };
  const chosen = () => q('[name=ri-advice]:checked')?.value;
  const sync = () => {
    q('#ri-limits').hidden = chosen() !== 'yes';
    q('#ri-next').hidden = !chosen() && !file;
    q('#ri-skip').hidden = !!file || !!chosen() || locked;
    q('#ri-answer').disabled = q('#ri-limits').disabled = locked || busy || done;
    all('button:not(#ri-help),#ri-consent,[data-input],[name=ri-kind]').forEach(b => { b.disabled = busy || done; });
  };
  const select = f => {
    if (!f || disposed || done || busy) return;
    reset();
    const res = checkSelection(f);
    if (res.error) { msg(res.error); sync(); return; }
    file = f; msg(''); q('#ri-picked').hidden = false; q('#ri-pickers').hidden = true;
    q('#ri-meta').textContent = res.format + ' · ' + Math.max(1, Math.ceil(res.bytes / 1024)) + ' KB';
    q('#ri-fallback').textContent = 'File selected. Contents haven’t been checked.';
    if (res.type.startsWith('image/')) {
      const im = q('#ri-preview');
      try {
        url = URL.createObjectURL(f);
        im.onerror = () => { if (file === f) { im.hidden = true; q('#ri-fallback').textContent = 'Preview unavailable. Check the original or choose another photo.'; } };
        im.hidden = false; im.src = url;
      } catch { im.hidden = true; }
    }
    q('#ri-next').textContent = 'Save and continue'; sync(); q('#ri-remove').focus();
  };
  for (const b of all('[data-pick]')) {
    const i = q('[data-input=' + b.dataset.pick + ']');
    b.onclick = () => i.click();
    i.onchange = () => select(i.files?.[0]);
  }
  q('#ri-remove').onclick = () => { reset(); msg('File removed. Your answers are still here.'); sync(); q('[data-pick]').focus(); };
  q('#ri-answer').onchange = () => { msg(''); sync(); };
  q('#ri-help').onclick = () => onUrgent();
  let held = false;
  const finish = async skip => {
    if (busy || done || disposed) return;
    if (skip && (file || chosen() || locked)) return;
    const answer = chosen();
    if (!skip && !answer) { msg('Choose an answer. It’s okay to be unsure.'); return; }
    const rec = skip ? null : statement({ answer, episode, side: sideNow(), limits: all('#ri-limits input:checked').map(i => i.value) });
    busy = true; sync(); msg('Checking your answers…');
    let stage = 'hold', why = '';
    try {
      if (rec && !held) {
        // Failure must block the host’s affected actions until reconciled.
        locked = true;
        if ((await onHold({ eventId, ...rec }))?.committed !== true) throw Error('unconfirmed');
        held = true;
      }
      if (disposed) return;
      if (file) {
        stage = 'file';
        if (!q('#ri-consent').checked) { msg('Choose whether to keep this file or remove it to continue.'); return; }
        const saved = await onSave({ fileId, episode, side: sideNow(), kind: q('[name=ri-kind]:checked').value, consentedAt: Date.now(), file });
        if (saved?.committed !== true || saved?.where !== 'device') { why = typeof saved?.why === 'string' ? saved.why : ''; throw Error('unconfirmed'); }
      }
      if (disposed) return;
      const attached = !!file;
      if (attached) reset();
      done = true; stage = 'done'; msg(attached ? 'Saved on this phone only. No one has received this.' : 'Ready for the next step.');
      await onFinish({ attached, held, skipped: skip });
    } catch {
      if (!disposed) msg(stage === 'hold' ? 'We couldn’t confirm your limits. Pause the affected activity and retry or speak with your clinician.' : stage === 'file' ? (why ? why + ' Your limits stay in place.' : 'We couldn’t confirm the file was saved. Try again or remove it. Your limits stay in place.') : 'Reopen your plan to check the latest status.');
    } finally { busy = false; if (!disposed) sync(); }
  };
  q('#ri-next').onclick = () => finish(false); q('#ri-skip').onclick = () => finish(true);
  q('#ri-context').textContent = bodyLabel;
  sync();
  return () => { if (!disposed) { disposed = true; reset(); scope.replaceChildren(); } };
}
