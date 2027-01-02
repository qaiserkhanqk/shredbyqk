// Teach the app: the one record of "what the app said" beside "what was right" (QK, 30 Dec 2026: "yes, add the video
// correction screen", then "Do this for injury rehab as well, for performance lab, and for normal live training").
// Every camera feature uses this same record, so a model can later be trained and tested on it. The app itself does NOT
// learn on the phone: corrections are exported, a model is trained away from the app, tested on people it never saw, and
// only then shipped.
//
// Rules this file enforces:
//  - No consent, no record. The person filmed agrees first; keeping their video is a separate yes. Adults only.
//  - No names: a person is a code (P01, P02 …). Withdrawing deletes everything saved for that code.
//  - A count or a visible fault can be corrected by eye. A measured number (an angle, a height, a time) cannot: it needs
//    a value from a measuring tool, or the answer "can't tell".
//  - "Can't tell" is never turned into right or wrong, and is never used as truth.
//  - The app's own answer is never saved as the truth. If a person agrees with it, that is recorded as their judgement.
//  - One person's clips are all for training or all for testing, never both.
// Pure functions: no DOM, storage or clock. Screen: js/clip-mark-ui.js. Tests: tests/clip-mark.test.mjs.

export const LEARN_VERSION = 'learn/1';
export const AREAS = { training: 'Training', rehab: 'Injury rehab', performance: 'Performance Lab', posture: 'Posture', moves: 'Movement', face: 'Face', hair: 'Hair' };
const SCAN = ['posture', 'moves', 'face', 'hair'], PICTURES = ['face', 'hair']; // 1 Jan 2027: the scan areas, rules in js/clip-scan.js
/** Which part of the app a recording came from (the recorder's own kind: js/diagnostics.js meta.kind). */
export const areaOf = kind => (kind === 'form' || kind === 'bodymap' ? 'training' : kind === 'rom' ? 'rehab' : SCAN.includes(kind) ? kind : kind ? 'performance' : null);

const EYE = new Set(['count', 'flag', 'choice']);     // a person can see these
const TOOL = new Set(['measure']);                    // these need a goniometer, tape, timer or other tool
export const byEye = type => EYE.has(type);
const fin = v => v !== '' && v != null && Number.isFinite(+v);
const clean = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 120);

/** One thing the app said. type: count | flag | choice | measure. */
export function answer({ key, label, type, value, unit = '', reps = null }) {
  if (!key || !(EYE.has(type) || TOOL.has(type))) throw new Error('Unknown answer type ' + type);
  return { key: String(key), label: clean(label || key), type, value: value ?? null, ...(unit ? { unit } : {}), ...(reps ? { reps: [...reps] } : {}) };
}

/** A person who agreed. Without an adult's yes there is no person, so nothing can be saved for them. */
export function consentFor({ code, adult, agreed, video = false, at }) {
  if (adult !== true) return { ok: false, why: 'Only people aged 18 or over can be included.' };
  if (agreed !== true) return { ok: false, why: 'They need to agree first.' };
  if (!/^P\d{2,6}$/.test(code || '')) return { ok: false, why: 'Pick a person.' };
  return { ok: true, person: { code, adult: true, agreed: true, video: video === true, at } };
}
// 31 Dec 2026: random, not P01, P02…: a removed person's code came back for the next one, and two phones gave different people the same code.
const digits = () => 1e5 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9e5);
export function nextCode(people, rnd = digits) { const had = new Set(people.map(p => p.code)); let c; do c = 'P' + rnd(); while (had.has(c)); return c; }

/** Fixed side for one person: about 1 in 5 people are kept back for testing. [J] The share is a judgement. */
export function sideOf(code) {
  let h = 2166136261;
  for (const c of 'clip-side:' + code) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) % 5 === 0 ? 'test' : 'train';
}

/** Check one correction against the answer it corrects. → { ok, truth } or { ok: false, why } */
export function correction(ans, { verdict, value = null, how = 'eye', reps = null } = {}) {
  if (verdict === 'cant-tell') return { ok: true, truth: { key: ans.key, verdict, value: null, how: null } };
  if (ans.type === 'measure') {
    if (how !== 'tool' || !fin(value)) return { ok: false, why: 'Type the value you measured with a tool, or choose Can\'t tell.' };
    return { ok: true, truth: { key: ans.key, verdict: 'measured', value: +value, how: 'tool' } };
  }
  if (verdict === 'right') return { ok: true, truth: { key: ans.key, verdict, value: ans.value, how: 'eye', ...(ans.reps ? { reps: [...ans.reps] } : {}) } };
  if (verdict !== 'wrong') return { ok: false, why: 'Choose Right, Wrong or Can\'t tell.' };
  if (ans.type === 'count') {
    if (!fin(value) || +value < 0 || !Number.isInteger(+value)) return { ok: false, why: 'Type the number you counted.' };
    if (+value === +ans.value) return { ok: false, why: 'That is the same number the app gave.' };
    return { ok: true, truth: { key: ans.key, verdict, value: +value, how: 'eye' } };
  }
  if (ans.type === 'flag') return { ok: true, truth: { key: ans.key, verdict, value: !ans.value, how: 'eye', ...(reps ? { reps: cleanReps(reps) } : {}) } };
  if (!clean(value) || clean(value) === ans.value) return { ok: false, why: 'Choose the right one.' };
  return { ok: true, truth: { key: ans.key, verdict, value: clean(value), how: 'eye' } };
}
/** "3, 4, 5" or [3,4,5] → sorted whole rep numbers from 1. */
export function cleanReps(x) {
  const a = Array.isArray(x) ? x : String(x ?? '').split(/[^0-9]+/);
  return [...new Set(a.filter(v => v !== '').map(Number).filter(n => Number.isInteger(n) && n > 0 && n < 500))].sort((p, q) => p - q);
}

/** The whole record for one clip. Throws without a consenting adult: there is no path that saves around it. */
export function record({ id, at, person, kind, session, answers = [], truths = [], readings = [], marker = 'coach', source = 'camera', file = null, allFaults = false }) {
  if (!person?.agreed || !person?.adult || !/^P\d{2,6}$/.test(person.code || '')) throw new Error('No consent, no record');
  if (PICTURES.includes(kind) && person.pictures !== true) throw new Error('No yes to pictures, no record');
  const area = areaOf(kind); if (!area) throw new Error('Unknown recording');
  const keys = new Set(answers.map(a => a.key));
  // A fault the app missed has no answer to correct: it is added with missed: true.
  const t = truths.filter(x => keys.has(x.key) || x.missed === true);
  const { ua, ...meta } = session?.meta || {}; // the phone's browser string is not needed and could help identify someone
  return { v: LEARN_VERSION, id, at, person: person.code, side: sideOf(person.code), area, kind, source, ...(person.fair === true ? { fair: true } : {}) /* said yes to testing, not to training */, ...(file && person.video ? { file: { size: file.size || null, type: clean(file.type) || null } } : {}),
    ...(allFaults ? { allFaults: true } : {}), marker, answers, truths: t, readings, session: { meta, frames: session?.frames || [] } };
}

/** How far two models' readings of the same clip are apart, 0 to 1. Fewer than two readings: null, not "they agree". */
export function disagreement(readings = []) {
  const got = readings.filter(r => r && r.answers); if (got.length < 2) return null;
  const keys = new Set(got.flatMap(r => Object.keys(r.answers))); let sum = 0, n = 0;
  for (const k of keys) {
    const vs = got.map(r => r.answers[k]); if (vs.some(v => v == null)) { sum += 1; n++; continue; } // one saw it, one did not
    if (vs.every(fin) && vs.every(v => typeof v !== 'boolean')) { const a = vs.map(Number), hi = Math.max(...a.map(Math.abs)), gap = Math.max(...a) - Math.min(...a); sum += hi ? Math.min(1, gap / hi) : 0; }
    else sum += new Set(vs.map(String)).size > 1 ? 1 : 0;
    n++;
  }
  return n ? sum / n : null;
}
/** Which clips to mark first: where models disagree, then where the app was unsure. [J] The order is a judgement. */
export function queue(items = []) {
  const s = x => (disagreement(x.readings) ?? 0) * 2 + (x.unsure ? 1 : 0) + (x.quality != null && x.quality < 60 ? 0.5 : 0);
  return [...items].filter(x => !x.marked).sort((a, b) => s(b) - s(a) || (a.at || 0) - (b.at || 0));
}

/** Per area: clips, people, and how often the app was right. No percentage under 20 marked answers [J]. */
export function summary(records = []) {
  const out = {};
  for (const [area, name] of Object.entries(AREAS)) {
    const rs = records.filter(r => r.area === area), judged = rs.flatMap(r => r.truths).filter(t => t.verdict === 'right' || t.verdict === 'wrong');
    const right = judged.filter(t => t.verdict === 'right').length;
    out[area] = { name, clips: rs.length, people: new Set(rs.map(r => r.person)).size, judged: judged.length, right, pct: judged.length >= 20 ? Math.round(100 * right / judged.length) : null };
  }
  return out;
}

export const withdraw = (records, code) => records.filter(r => r.person !== code);

/** The file for training. Lifting clips also carry the label tools/eval-motion-real.mjs already reads. */
/** removed: codes taken off this phone, so the training folder drops their earlier clips too (tools/clip-mark-import.mjs). */
export function exportPack(records = [], people = [], at = null, removed = [], pictures = []) {
  const ok = new Map(people.filter(p => p.agreed && p.adult).map(p => [p.code, p]));
  const clips = records.filter(r => ok.has(r.person) && (!PICTURES.includes(r.kind) || ok.get(r.person).pictures === true)).map(r => ({ ...r, label: r.kind === 'form' ? liftLabel(r) : null }));
  return { v: LEARN_VERSION, at, clips, people: [...new Set(clips.map(c => c.person))].map(code => { const p = ok.get(code); return { code, side: sideOf(code), ...(p.fair === true ? { fair: true } : {}), ...(p.pictures === true ? { tone: p.tone, hair: p.hair } : {}) }; }), removed: [...removed],
    ...(pictures.length ? { pictures: pictures.filter(x => ok.get(x.person)?.pictures === true && clips.some(c => c.id === x.clip && c.person === x.person)) } : {}) }; // pictures: [{ clip, person, view, data }]
}
/** → { file, exercise, reps, faults } or null when the rep count was not settled by a person. */
export function liftLabel(r) {
  const reps = r.truths.find(t => t.key === 'reps'); if (!reps || !Number.isInteger(reps.value)) return null;
  const ex = r.truths.find(t => t.key === 'exercise' && t.verdict === 'wrong')?.value || r.session?.meta?.exercise; if (!ex) return null;
  const faults = {}, open = [];
  for (const t of r.truths) {
    if (!t.key.startsWith('fault:')) continue;
    const id = t.key.slice(6);
    if (t.verdict === 'cant-tell') { open.push(id); continue; }
    if (t.value === true) { if (t.reps?.length) faults[id] = cleanReps(t.reps); else open.push(id); } // seen, but on which reps was not said
  }
  return { file: `${r.id}.json`, exercise: ex, reps: reps.value, faults, ...(open.length ? { unsettled: open } : {}), ...(r.allFaults && ex === r.session?.meta?.exercise ? { allFaults: true } : {}), person: r.person, side: r.side };
}

/* ---------- What the app said, as answers a person can mark ---------- */
const READ = ok => answer({ key: 'read', label: ok ? 'The app could read this clip' : 'The app could not read this clip', type: 'flag', value: true });
export function fromSet({ exercise, name, reps, hold = false, faults = [] }) {
  return [answer({ key: 'exercise', label: name || exercise, type: 'choice', value: exercise }),
    hold ? answer({ key: 'hold', label: 'Seconds held', type: 'measure', value: reps, unit: 's' }) : answer({ key: 'reps', label: 'Reps', type: 'count', value: reps }),
    ...faults.map(f => answer({ key: 'fault:' + f.id, label: f.label, type: 'flag', value: true }))];
}
export function fromRom(rec, { name, unit = '°' } = {}) {
  const row = (k, side, v) => answer({ key: `${rec.test}${side ? ':' + side : ''}`, label: `${name || rec.test}${side ? (side === 'L' ? ', left' : ', right') : ''}`, type: 'measure', value: v, unit });
  return rec.value != null ? [row('v', rec.side || null, rec.value)] : [['L', rec.L], ['R', rec.R]].filter(x => x[1] != null).map(([sd, v]) => row('v', sd, v));
}
/** Walking, running, jump, landing, bowling, single-leg squat and Combine results. */
export function fromTest(mode, r = {}) {
  if (!r?.ok) return [READ(false)];
  const out = [READ(true)], m = (key, label, value, unit) => { if (fin(value)) out.push(answer({ key, label, type: 'measure', value: +value, unit })); };
  if (mode === 'gait') m('cadence', 'Steps a minute', r.cadence, '/min');
  if (mode === 'jump') { if (r.jumps?.length) out.push(answer({ key: 'jumps', label: 'Jumps', type: 'count', value: r.jumps.length })); m('height', 'Best jump', r.best?.heightCm, 'cm'); }
  if (mode === 'land') { m('kneeL', 'Left knee', r.L, '°'); m('kneeR', 'Right knee', r.R, '°'); }
  if (mode === 'sls') { m('kneeL', 'Left knee', r.legs?.L?.meanFppa, '°'); m('kneeR', 'Right knee', r.legs?.R?.meanFppa, '°'); }
  // A result with a number in it is a measurement, so it cannot be waved through by eye.
  if (r.say) out.push(answer({ key: 'result', label: r.say, type: /\d/.test(r.say) ? 'measure' : 'flag', value: /\d/.test(r.say) ? null : true }));
  // 31 Dec 2026: the same for a finding whose title holds a number ("moves inward (12°)"); the number stays out of its key.
  for (const f of r.findings || []) { const num = /\d/.test(f.title), key = 'finding:' + clean(String(f.title).replace(/\s*\([^)]*\d[^)]*\)/g, '').replace(/[\d.,]+\s*[°%]?/g, '#')); out.push(answer({ key, label: f.title, type: num ? 'measure' : 'flag', value: num ? null : true })); }
  return out;
}
