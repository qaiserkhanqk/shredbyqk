// "Inspect turn": the key moments of a 90° cut, found in a per-frame series (QK movement brief, P10).
// Each event keeps the ORIGINAL source time of the frame it was found on (never a resampled time), the leg, how sure
// we are ('detected' | 'ambiguous' | 'not-detected') and who set it ('auto' | 'manual'). When the data cannot show a
// moment, it is reported as not detected: nothing is filled in. The video views, avatar, graph and export all read
// the same record through eventAt(), so they can never disagree about when or which side.
// Pure functions: no DOM, storage or clock reads. Thresholds marked [J] are our judgement.

export const EVENT_NAMES = ['approach', 'penultimate', 'plant', 'maxKneeBend', 'redirection', 'pushOff', 'exit'];
const MIN_VIS = 0.5;         // [J] landmark visibility below this makes a nearby event ambiguous
const NEAR = 2;              // [J] frames either side of an event checked for missing contact or low visibility
const MOVING = 0.5;          // [J] m/s: the approach starts when the body's centre moves at least this fast
const MIN_TURN = 30;         // [J] degrees: less total heading change than this does not count as a cut
const EXIT_WITHIN = 10;      // [J] degrees: exit is the first frame after push-off within 10° of the final heading
const PLANT_SEARCH_S = 0.3;  // [J] seconds either side of the redirection searched for the plant contact
const ENDS = 3;              // [J] frames averaged at each end of the clip for start and final heading

const fin = v => v != null && Number.isFinite(+v);
const other = s => (s === 'L' ? 'R' : 'L');
const wrap = d => { let x = ((d + 180) % 360 + 360) % 360 - 180; if (x === -180) x = 180; return x; };
const contact = (f, s) => { const c = f?.footContact?.[s]; return c === true ? true : c === false ? false : null; };

function record(name, frames, i, side, confidence) {
  if (i == null || confidence === 'not-detected') return { name, t: null, frame: null, side: side ?? null, confidence: 'not-detected', provenance: 'auto' };
  return { name, t: frames[i].t, frame: i, side: side ?? null, confidence, provenance: 'auto' };
}

/** Contact flags missing or the leg poorly seen within NEAR frames of i: the moment is ambiguous. */
function unclear(frames, i, side) {
  for (let k = Math.max(0, i - NEAR); k <= Math.min(frames.length - 1, i + NEAR); k++) {
    if (contact(frames[k], side) === null) return true;
    const v = frames[k]?.vis?.[side]; if (!fin(v) || v < MIN_VIS) return true;
  }
  return false;
}

/** Index where the contact run containing i began, and whether the frame before it clearly showed no contact. */
function onsetOf(frames, i, side) {
  let k = i; while (k > 0 && contact(frames[k - 1], side) === true) k--;
  return { i: k, clean: k > 0 && contact(frames[k - 1], side) === false };
}

/**
 * frames: [{ t (source ms), heading (deg|null), comSpeed (m/s|null), footContact: { L, R } (bool|null),
 * kneeBend: { L, R } (deg|null), vis: { L, R } (0..1) }]. opts: { fps, side ('L'|'R', the plant leg) }.
 * Returns the seven events in order (see EVENT_NAMES).
 */
export function turnEvents(frames = [], { fps = 30, side = null } = {}) {
  const n = frames.length, ev = {};
  const win = Math.max(1, Math.round(PLANT_SEARCH_S * (fin(fps) && fps > 0 ? fps : 30)));
  // Approach: first frame moving.
  const ap = frames.findIndex(f => fin(f.comSpeed) && f.comSpeed >= MOVING);
  ev.approach = record('approach', frames, ap >= 0 ? ap : null, null, 'detected');
  // Heading, unwrapped over frames that have one.
  const hu = new Array(n).fill(null); let last = null, acc = null;
  for (let i = 0; i < n; i++) { const h = frames[i].heading; if (!fin(h)) continue; acc = acc == null ? +h : acc + wrap(+h - last); last = +h; hu[i] = acc; }
  const idx = hu.map((v, i) => (v == null ? -1 : i)).filter(i => i >= 0);
  const avg = is => is.reduce((s, i) => s + hu[i], 0) / is.length;
  const h0 = idx.length >= 2 * ENDS ? avg(idx.slice(0, ENDS)) : null, h1 = idx.length >= 2 * ENDS ? avg(idx.slice(-ENDS)) : null;
  const total = h0 != null ? h1 - h0 : null;
  let red = null;
  if (total != null && Math.abs(total) >= MIN_TURN) red = idx.find(i => Math.abs(hu[i] - h0) >= Math.abs(total) / 2) ?? null;
  const headingGap = i => { for (let k = Math.max(0, i - NEAR); k <= Math.min(n - 1, i + NEAR); k++) if (hu[k] == null) return true; return false; };
  ev.redirection = record('redirection', frames, red, null, red == null ? 'not-detected' : headingGap(red) ? 'ambiguous' : 'detected');
  // Plant leg: given, or the only leg clearly on the ground at the redirection.
  let s = side === 'L' || side === 'R' ? side : null;
  if (!s && red != null) { const l = contact(frames[red], 'L'), r = contact(frames[red], 'R'); if (l === true && r === false) s = 'L'; else if (r === true && l === false) s = 'R'; }
  // Plant: the contact of the plant leg nearest the redirection.
  let plant = null;
  if (s && red != null) {
    for (let d = 0; d <= win && plant == null; d++) for (const k of [red - d, red + d]) if (k >= 0 && k < n && contact(frames[k], s) === true) { plant = k; break; }
  }
  let plantOn = null;
  if (plant != null) { const o = onsetOf(frames, plant, s); plantOn = o.i; ev.plant = record('plant', frames, o.i, s, o.clean && !unclear(frames, o.i, s) ? 'detected' : 'ambiguous'); }
  else ev.plant = record('plant', frames, null, s, 'not-detected');
  // Push-off: the plant foot leaves the ground.
  let push = null, pushConf = 'not-detected';
  if (plantOn != null) {
    let j = plantOn; while (j < n && contact(frames[j], s) === true) j++;
    if (j < n && contact(frames[j], s) === false) { push = j; pushConf = unclear(frames, j, s) ? 'ambiguous' : 'detected'; }
    else { while (j < n && contact(frames[j], s) !== false) j++; if (j < n) { push = j; pushConf = 'ambiguous'; } }
  }
  ev.pushOff = record('pushOff', frames, push, s, pushConf);
  // Penultimate contact: the last time the other foot landed before the plant.
  let pen = null, penConf = 'not-detected';
  if (plantOn != null) {
    const o2 = other(s);
    for (let k = plantOn - 1; k >= 0; k--) {
      if (contact(frames[k], o2) === true) { const o = onsetOf(frames, k, o2); pen = o.i; penConf = o.clean && !unclear(frames, o.i, o2) ? 'detected' : 'ambiguous'; break; }
    }
    ev.penultimate = record('penultimate', frames, pen, o2, penConf);
  } else ev.penultimate = record('penultimate', frames, null, s ? other(s) : null, 'not-detected');
  // Largest knee bend seen on the plant leg while it is on the ground.
  let kb = null, kbConf = 'not-detected';
  if (plantOn != null && push != null) {
    let gaps = false;
    for (let k = plantOn; k < push; k++) { const v = frames[k]?.kneeBend?.[s]; if (!fin(v)) { gaps = true; continue; } if (kb == null || v > frames[kb].kneeBend[s]) kb = k; }
    if (kb != null) kbConf = gaps || unclear(frames, kb, s) ? 'ambiguous' : 'detected';
  }
  ev.maxKneeBend = kb != null ? { ...record('maxKneeBend', frames, kb, s, kbConf), valueDeg: frames[kb].kneeBend[s] } : record('maxKneeBend', frames, null, s, 'not-detected');
  // Exit: heading has settled on the new direction after push-off.
  let ex = null;
  if (push != null && h1 != null) ex = idx.find(i => i > push && Math.abs(hu[i] - h1) <= EXIT_WITHIN) ?? null;
  ev.exit = record('exit', frames, ex, null, ex == null ? 'not-detected' : headingGap(ex) ? 'ambiguous' : 'detected');
  return EVENT_NAMES.map(k => ev[k]);
}

/** A coach moves an event. The automatic value is kept in `auto`. Returns a new list. */
export function correctEvent(events, name, { t, frame = null, side = undefined, by = null, now = null } = {}) {
  return events.map(e => {
    if (e.name !== name) return e;
    const auto = e.provenance === 'manual' ? e.auto : { t: e.t, frame: e.frame, side: e.side, confidence: e.confidence };
    return { ...e, t, frame, ...(side !== undefined ? { side } : {}), confidence: 'detected', provenance: 'manual', auto, by, at: now };
  });
}

/** The one record every consumer (video views, avatar, graph, export) reads for an event. null when unknown name. */
export function eventAt(events, name) {
  const e = (events || []).find(x => x.name === name);
  return e ? Object.freeze({ ...e, ...(e.auto ? { auto: Object.freeze({ ...e.auto }) } : {}) }) : null;
}
