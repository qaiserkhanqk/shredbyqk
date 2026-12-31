// Tracker test screens (Settings → App health; for testers). Rules and storage: js/trackertest.js. Three steps: pick,
// film, type what a person counted or measured. Loaded only when opened.
import * as T from './trackertest.js';
import { exFor } from './library.js';

/** The exercises the 3D tracker reads by default (js/tracker-table.js), one of each kind. */
export const EXERCISES = [['squat', 'Back squat'], ['frontSquat', 'Front squat'], ['gobletSquat', 'Goblet squat'], ['reverseLunge', 'Reverse lunge'], ['bulgarian', 'Split squat'], ['rdl', 'Romanian deadlift'], ['deadlift', 'Deadlift']];

let last = { ex: 'squat', kind: 'reps', joint: 'knee', side: 'L', person: 1 };
const opts = (list, on) => list.map(([v, l]) => `<option value="${v}"${String(v) === String(on) ? ' selected' : ''}>${l}</option>`).join('');

/** H: { $, esc, openSheet, closeSheet, toast, start(cfg) } from js/app.js. */
export function open(H) {
  const { $, esc } = H, list = T.results(T.load());
  H.openSheet(`<div><span class="eyebrow">For testing</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Tracker test</h2></div>
    <label class="field">Exercise<select id="ttEx">${opts(EXERCISES, last.ex)}</select></label>
    <label class="field">Test<select id="ttKind">${opts([['reps', 'Count reps'], ['hold', 'Hold one position']], last.kind)}</select></label>
    <div class="stack" id="ttHold"${last.kind === 'hold' ? '' : ' hidden'}>
      <label class="field">Joint<select id="ttJoint">${opts(Object.entries(T.JOINTS), last.joint)}</select></label>
      <label class="field">Side nearest the phone<select id="ttSide">${opts([['L', 'Left'], ['R', 'Right']], last.side)}</select></label></div>
    <label class="field">Person number<input id="ttPerson" type="number" inputmode="numeric" min="1" max="99" value="${last.person}"></label>
    <p class="small" id="ttHow" style="margin:0"></p>
    <button class="cta" type="button" id="ttGo">Film</button>
    ${list.length ? `<div class="stack" id="ttResults" style="gap:8px">${list.map(r => `<div><b class="small">${esc(r.name)}${r.joint ? ` · ${esc(T.JOINTS[r.joint])}` : ''}</b><div class="muted small">${r.sets} set${r.sets === 1 ? '' : 's'}, ${r.people} ${r.people === 1 ? 'person' : 'people'}${r.enough ? '' : ' · too few to say'}</div>${Object.entries(T.MODELS).map(([m, n]) => `<div class="small">${n}: ${esc(T.lineOf(r, m))}</div>`).join('')}</div>`).join('')}</div>` : ''}
    <p class="muted small" style="margin:0">Only numbers are kept, on this phone. No video.</p>`);
  const how = () => { const hold = $('#ttKind').value === 'hold'; $('#ttHold').hidden = !hold; $('#ttHow').textContent = hold ? 'Hold the position still for 5 seconds, then tap End set. Stay there while someone measures it.' : 'Do your set while someone else counts, then tap End set.'; };
  $('#ttKind').onchange = how; how();
  $('#ttGo').onclick = () => {
    last = { ex: $('#ttEx').value, kind: $('#ttKind').value, joint: $('#ttJoint').value, side: $('#ttSide').value, person: +$('#ttPerson').value || 1 };
    H.closeSheet(); H.start({ ...last, name: EXERCISES.find(e => e[0] === last.ex)[1] });
  };
}

/** The two counters for one set, made as filming starts. */
export const counters = cfg => (cfg.kind === 'reps' ? { arkit: new T.SideCount(exFor(cfg.ex)), standard: new T.SideCount(exFor(cfg.ex)) } : null);

/** After the set. cmp: the CompareLog, or null when only one tracker ran. The trackers' numbers come after the person's, so they cannot sway the count. */
export function finish(H, cfg, cmp, at = Date.now()) {
  const { $, esc } = H, reps = cfg.kind === 'reps', c = cmp?.count;
  const held = !reps && cmp ? T.heldAngle(cmp.pairs(), cfg.joint, cfg.side) : null;
  const missing = !cmp ? 'Only one tracker ran, so there is nothing to compare. Use the back camera of an iPhone with 3D tracking.' : reps ? (!T.fair(c) ? 'One tracker did not see enough of the set to compare them fairly. Step back and film it again.' : '') : !held ? 'The position was not still for long enough. Hold it for 5 seconds.' : '';
  if (missing) { H.openSheet(`<div><span class="eyebrow">Tracker test</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Not saved</h2></div><p class="small" style="margin:0">${esc(missing)}</p><button class="cta" type="button" id="ttAgain">Try again</button>`); $('#ttAgain').onclick = () => open(H); return; }
  H.openSheet(`<div><span class="eyebrow">Tracker test · ${esc(cfg.name)}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${reps ? 'How many reps did the person count?' : `${esc(T.JOINTS[cfg.joint])}: what did you measure?`}</h2></div>
    <label class="field">${reps ? 'Reps' : 'Degrees of bend (straight is 0)'}<input id="ttRef" type="number" inputmode="numeric" min="0" max="${reps ? 100 : 180}"></label>
    ${reps ? '' : `<label class="field">Measured with<select id="ttWith">${opts([['goniometer', 'Goniometer'], ['phone', 'Phone on the limb']], 'goniometer')}</select></label>`}
    <p class="small" id="ttErr" role="alert" style="margin:0" hidden>Type the number first.</p>
    <button class="cta" type="button" id="ttSave">Save</button><button class="ghost" type="button" id="ttDrop">Don't save</button>`);
  $('#ttSave').onclick = () => {
    const raw = $('#ttRef').value.trim(), v = raw === '' ? NaN : +raw;
    const rec = T.record({ ...cfg, at, counts: reps ? { arkit: c.arkit.answers(), standard: c.standard.answers() } : null, held, ref: reps ? { reps: v } : { angle: v, how: $('#ttWith').value } });
    if (!rec) { $('#ttErr').hidden = false; return; }
    H.toast(T.save(rec) ? 'Saved' : 'Could not save on this phone.'); open(H);
  };
  $('#ttDrop').onclick = () => open(H);
}
