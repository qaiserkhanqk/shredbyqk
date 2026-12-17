// Studio: QK records his own voice for every fixed coaching line, inside the app.
//
// Pipeline (zero cost):
//   1. Studio screen lists every recordable cue with its text. Tap record, speak, save.
//   2. Clips are stored on this phone (IndexedDB), so QK hears his own voice immediately.
//   3. "Export recordings" saves one JSON file. On a computer:
//        node tools/import-cues.mjs shred-voice.json
//      writes audio/cues/<id>.<ext> + manifest.json. Push to GitHub and every client hears QK's real voice.
// Lines with live numbers ("Set done. 10 reps, 7 clean") stay synthetic: they can't be pre-recorded.
import { EXERCISES, allRules } from './exercises.js';
import { SPOKEN } from './studio-lines.js';
import { toUrdu } from './coach-ur.js';
import { fixedLines } from './assist-i18n.js';

/** A stable id for a line with no cue id, from its words (case, spaces, emoji and end punctuation don't matter). */
export function textId(text) {
  const t = String(text || '').toLowerCase().replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/\s+/g, ' ').replace(/[.!?۔।\s]+$/u, '').trim();
  if (!t) return null;
  let h1 = 0x811c9dc5, h2 = 5381;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = (Math.imul(h2, 33) + c) >>> 0; }
  return 't_' + h1.toString(36) + h2.toString(36);
}
/** A line with a live number or name in it can't be pre-recorded. */
export const recordable = text => !!text && !/\d/.test(text) && String(text).trim().length >= 4 && String(text).length <= 220;

const FIXED = [
  ['not_visible', 'I can\'t see you. Step back so your whole body is in the frame.'],
  ['wrong_view', 'Turn side-on to the camera for this one.'],
  ['wrong_view_front', 'Face the camera for this one.'],
  ['ask_none', 'Do a couple of reps and ask me again.'],
  ['vl25', 'It\'s getting hard now. Two more strong reps.'],
  ['vl40', 'Your reps have slowed right down. That\'s a great place to end the set. Quality over quantity.'],
  ['tempo_ecc', 'Control the way down. Take two seconds.'],
  ['rest10', 'Ten seconds. Get set up.'],
  ['rest0', 'Rest over. Go when you\'re ready.'],
  ['hold_go', 'Go. Hold it.'],
  ['hold_half', 'Halfway. Breathe.'],
  ['hold_10', 'Ten seconds left.'],
  ['checkin', 'Logged. Keep showing up.'],
  ['greet', 'Right, let\'s get to work.'],
  ['praise1', 'Good rep.'], ['praise2', 'That\'s it.'], ['praise3', 'Perfect, keep going.'], ['praise4', 'Strong.'], ['praise5', 'Lovely, same again.'],
  ...Array.from({ length: 20 }, (_, i) => [`n${i + 1}`, ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'][i]]),
];

/** Every recordable line: fixed phrases, rep counts, and each form correction plus its praise. */
export function cueList(extra = []) {
  const seen = new Set(), out = [];
  const add = (id, text, group) => { if (!seen.has(id)) { seen.add(id); out.push({ id, text, group }); } };
  FIXED.forEach(([id, t]) => add(id, t, /^n\d+$/.test(id) ? 'Rep counts' : /^praise/.test(id) ? 'Praise' : 'Coaching'));
  for (const [key, ex] of Object.entries(EXERCISES)) for (const r of allRules(ex)) { add(r.id, r.cue, ex.name); if (r.yes) add('yes_' + r.id, r.yes, ex.name); }
  // Lines matched by their words: other spoken instructions, Muhammad, slang, and the Urdu version of every line that has one.
  // A line already listed under a fixed id is not listed again under its words (review 04F: "Ten seconds" twice).
  const byText = (text, group) => { const id = textId(text); if (id && recordable(text) && !out.some(c => c.text === text)) add(id, text, group); };
  const english = out.map(c => c.text);
  for (const [t, g] of SPOKEN) byText(t, g);
  for (const l of fixedLines()) byText(l.text, l.kind === 'slang' ? 'Slang' : l.lang === 'ur' ? 'Muhammad (Urdu)' : l.lang === 'hi' ? 'Muhammad (Hindi)' : 'Muhammad');
  for (const t of [...english, ...SPOKEN.map(x => x[0])]) { const ur = toUrdu(t); if (ur) byText(ur, 'Urdu: coaching'); }
  for (const t of extra) byText(t, 'Heard in the app');
  return out;
}

// ---------- local storage of clips (IndexedDB) ----------
const DB = 'shred-studio', STORE = 'cues';
function db() {
  return new Promise((res, rej) => {
    if (!('indexedDB' in globalThis)) return rej(new Error('no indexedDB'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode), s = t.objectStore(STORE); const q = fn(s); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); };
export const saveClip = (id, blob) => tx('readwrite', s => s.put(blob, id));
export const getClip = id => tx('readonly', s => s.get(id)).catch(() => null);
export const deleteClip = id => tx('readwrite', s => s.delete(id));
export const listClipIds = () => tx('readonly', s => s.getAllKeys()).catch(() => []);

/** Record from the microphone until stop() is called. */
export async function startRecording() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('recording_unsupported'); // the caller shows a message
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const rec = new MediaRecorder(stream), chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.start();
  return {
    stop: () => new Promise(res => { rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); res(new Blob(chunks, { type: rec.mimeType || 'audio/webm' })); }; rec.stop(); }),
  };
}

/** One JSON file containing every clip (base64) — imported with tools/import-cues.mjs. */
export async function exportClips() {
  const ids = await listClipIds(), clips = {};
  for (const id of ids) {
    const b = await getClip(id); if (!b) continue;
    const buf = new Uint8Array(await b.arrayBuffer()); let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    clips[id] = { type: b.type, data: btoa(bin) };
  }
  return { format: 'shred-voice-1', exportedAt: new Date().toISOString(), clips };
}
