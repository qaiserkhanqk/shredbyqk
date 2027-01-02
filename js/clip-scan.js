// Teach the app, scan areas: posture, face and hair (QK, 1 Jan 2027: "build step 5, get ready to test on real people").
// The record itself is js/clip-mark.js. What is different here:
//  - A picture of a face or a scalp needs its own yes, on top of the yes to taking part. A person who agreed earlier to
//    body points or video has NOT agreed to this; they are asked again. No picture yes, no face or hair record at all.
//  - Skin tone and hair type are asked, never guessed from the picture, and "Would rather not say" is an answer. They are
//    there to see whether the scan works less well for some people.
//  - Two people mark each face and hair picture without seeing each other's marks. Where they differ, a third settles it.
//    Until then it is not truth.
//  - Nothing here trains anything. tools/learn-train.mjs leaves these areas out until the fair test has been done.
// Pure functions: no DOM, storage or clock. Tests: tests/clip-scan.test.mjs.
import { answer } from './clip-mark.js';
import { personalFor } from './bodymap.js';

export const SCAN_KINDS = Object.freeze(['posture', 'moves', 'face', 'hair']);
/** These keep a picture. Posture keeps body points only. */
export const PICTURED = Object.freeze(['face', 'hair']);
export const isScan = kind => SCAN_KINDS.includes(kind);
export const needsPicture = kind => PICTURED.includes(kind);

const NOT_SAID = ['not-said', 'Would rather not say'];
/** The ten steps of the Monk Skin Tone scale, the same one as docs/skin-tone-fairness-2026-12-11.md. */
export const TONES = Object.freeze([...Array.from({ length: 10 }, (_, i) => [`monk-${i + 1}`, `Monk ${i + 1}${i === 0 ? ' (lightest)' : i === 9 ? ' (deepest)' : ''}`]), NOT_SAID]);
export const HAIR = Object.freeze([['straight', 'Straight'], ['wavy', 'Wavy'], ['curly', 'Curly'], ['coily', 'Coily'], ['very-short', 'Very short or none'], NOT_SAID]);
export const LIGHT = Object.freeze([['daylight', 'Daylight'], ['indoor', 'Room light'], ['dim', 'Dim'], ['mixed', 'Mixed']]);
export const MARKERS = Object.freeze(['A', 'B', 'C']);
const has = (list, v) => list.some(x => x[0] === v);

/** The separate yes to pictures, with the two things asked. → { ok, person } or { ok: false, why } */
export function pictureYes(person, { pictures, tone, hair } = {}) {
  if (!person?.adult || !person?.agreed) return { ok: false, why: 'They need to agree first.' };
  if (pictures !== true) return { ok: false, why: 'Face and hair need a yes to keeping the pictures.' };
  if (!has(TONES, tone)) return { ok: false, why: 'Choose a skin tone, or Would rather not say.' };
  if (!has(HAIR, hair)) return { ok: false, why: 'Choose a hair type, or Would rather not say.' };
  return { ok: true, person: { ...person, pictures: true, tone, hair } };
}
/** Where and how it was filmed. The phone is a model name only, never the phone's own name ("Sara's iPhone"). */
export function setting({ phone, light } = {}) {
  const p = String(phone ?? '').replace(/[^\w .+()-]/g, '').trim().slice(0, 40);
  if (!p || /\b\w+s (iphone|phone|galaxy|pixel)\b/i.test(p)) return { ok: false, why: 'Type the phone model, such as iPhone 15.' };
  if (!has(LIGHT, light)) return { ok: false, why: 'Choose the light.' };
  return { ok: true, phone: p, light };
}

/* ---------- What the scan said, as answers a person can mark ---------- */
// ask: put as a plain yes or no question, without saying what the app found. blind: the app's number is not shown (1 Jan 2027, for the fair test).
const asked = a => ({ ...answer(a), ask: true }), hidden = a => ({ ...answer(a), blind: true });
const read = ok => asked({ key: 'read', label: ok ? 'The app could read this' : 'The app refused this. Was it right to?', type: 'flag', value: true });
const plain = t => String(t).replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
/** Which way it leans counts: 4° down on the left is not 4° down on the right. → [how to type it, is it the minus way] */
const LEFT = side => v => [' (minus if the left side is lower)', v.sides?.[side] === 'left'];
const WAY = { 'Shoulder tilt': LEFT('sh'), 'Hip tilt': LEFT('hp'), 'Neck angle from vertical': (v, text) => [' (minus if the head is back)', / back$/.test(text)] };
/** front, side: js/bodyscan.js analyse(). Angles need a measuring tool; what stood out can be judged by eye. */
export function fromPosture(front, side) {
  if (!front || !side) return [read(false)];
  const out = [read(true)], seen = new Set();
  for (const v of [front, side]) {
    for (const f of v.findings || []) { const side2 = /\b(left|right)\b/.exec(f.title.slice(plain(f.title).length))?.[1], key = `finding:${plain(f.title)}${side2 ? ':' + side2 : ''}`; if (f.good || /\d/.test(f.title) || seen.has(key)) continue; seen.add(key); out.push(answer({ key, label: f.title.replace(/ \((kyphosis|lordosis|flat-back) pattern\)| \(sway-back\)/, ''), type: 'flag', value: true })); }
    for (const [name, text] of v.metrics || []) { const m = /^(-?\d+(?:\.\d+)?)°/.exec(text); if (!m) continue;
      const [way, back] = WAY[name]?.(v, text) || ['', false]; out.push(hidden({ key: 'angle:' + name, label: name + way, type: 'measure', value: back ? -m[1] : +m[1], unit: '°' })); }
  }
  return out;
}
/**
 * The monthly moves (js/bodymap.js analyseBodyMap), for the fair test only. b: the map, or null when they could not be read.
 * Typed the physio's way: a straight joint is 0, where the app calls it 180. Heels and knees have no tool, so they are asked by eye.
 * Not asked: standing still, and how high the heels went (the app has no unit for it).
 */
export function fromMoves(b) {
  if (!b?.ok) return [read(false)];
  const out = [], deg = (key, label, v) => { if (v != null) out.push(hidden({ key: 'angle:' + key, label, type: 'measure', value: v, unit: '°' })); }, from = v => (v == null ? null : 180 - v), line = personalFor('squat', b)?.sqValgus;
  if (b.reps != null) out.push(hidden({ key: 'count:squats', label: 'Squats side-on', type: 'count', value: b.reps }));
  deg('Squat, knee bend', 'Deepest squat: knee bend (straight is 0)', from(b.kneeMin)); deg('Squat, back lean', 'Deepest squat: back lean forward (upright is 0)', b.leanAtDepth); deg('Squat, shin lean', 'Deepest squat: shin lean forward (upright is 0)', b.shinAtDepth);
  deg('Hinge, hip bend', 'Deepest hinge: hip bend (straight is 0)', from(b.hingeMin)); deg('Arms overhead', 'Arms overhead (by the side is 0)', b.shoulderFlex); deg('Arms out and up', 'Arms out and up, the higher arm (by the side is 0)', b.shoulderAbd);
  out.push(asked({ key: 'sign:heels', label: 'Did they rise onto their toes?', type: 'flag', value: b.calfLift != null }));
  if (b.kneeRatioBottom != null && line != null) out.push(asked({ key: 'sign:knees', label: 'Facing the phone, did their knees move inwards?', type: 'flag', value: b.kneeRatioBottom < line }));
  return out;
}
/** found: { found: [sign ids], unread: [sign ids] } (js/skincheck-ui.js faceAreas), or null when the scan refused. signs: [{ id, label }], every sign, so the list never gives away what the app found. */
export const fromFace = (f, signs = []) => (f ? [asked({ key: 'read', label: 'Is the face clear, with nothing covering it?', type: 'flag', value: true }), ...signs.filter(s => !f.unread?.includes(s.id)).map(s => asked({ key: 'sign:' + s.id, label: `${s.label}: can you see it?`, type: 'flag', value: !!f.found?.includes(s.id) }))] : [read(false)]);
/** shots: [{ view, est }]. The app reads shares of the picture; the clip-on lens reads millimetres, so they are kept as two units. */
export function fromHair(shots) {
  if (!shots?.length) return [read(false)];
  const out = [read(true)];
  for (const s of shots) {
    if (s.view === 'parting' && s.est?.width != null) out.push({ ...hidden({ key: 'width:parting', label: 'Parting width', type: 'measure', value: s.est.width, unit: '% of picture' }), toolUnit: 'mm' });
    if (s.view === 'crown' && s.est?.share != null) out.push({ ...hidden({ key: 'share:crown', label: 'Scalp showing at the crown', type: 'measure', value: s.est.share, unit: '%' }), toolUnit: '%' });
  }
  return out;
}

/* ---------- Two markers, and a third when they differ ---------- */
/** [J] Two measured values this close, as a share of the larger, count as the same. To be set with the specialists before the fair test. */
export const SAME = 0.1;
/** A refusal leaves no picture, so only the person who was there can mark it. Posture is measured by one person, at the visit. */
export const marksNeeded = (kind, answers = []) => (!needsPicture(kind) || answers.some(a => a.key === 'read' && /refused/.test(a.label)) ? 1 : 2);
const vote = t => (!t || t.verdict === 'cant-tell' ? 'cant-tell' : t.verdict === 'measured' ? +t.value : String(t.value));
const near = (a, b) => Math.abs(a - b) <= SAME * Math.max(Math.abs(a), Math.abs(b));
/**
 * marks: [{ by, truths }], one for each marker. → { truths, open, done }
 * truths: only what enough markers agreed on. open: keys still without agreement. done: nobody else is needed.
 * A sign one marker added as missed, and another did not mention, is a disagreement: leaving it out means "not there".
 */
export function settle(kind, answers = [], marks = []) {
  const need = marksNeeded(kind, answers), keys = [...new Set([...answers.map(a => a.key), ...marks.flatMap(m => m.truths.map(t => t.key))])], truths = [], open = [];
  for (const key of keys) {
    const a = answers.find(x => x.key === key), votes = marks.map(m => { const t = m.truths.find(x => x.key === key); return !t && !a ? 'false' : vote(t); }), nums = votes.filter(v => typeof v === 'number');
    let got = null;
    for (const v of new Set(votes.filter(x => typeof x !== 'number'))) if (votes.filter(x => x === v).length >= need) got = { v };
    if (!got && nums.length >= need) { if (need === 1) got = { v: nums[0] }; else { const s = [...nums].sort((p, q) => p - q); let best = null; for (let i = 1; i < s.length; i++) if (near(s[i - 1], s[i]) && (!best || s[i] - s[i - 1] < best[1] - best[0])) best = [s[i - 1], s[i]]; if (best) got = { v: (best[0] + best[1]) / 2 }; } }
    if (!got) { open.push(key); continue; }
    if (got.v === 'cant-tell') truths.push({ key, verdict: 'cant-tell', value: null, how: null });
    else if (typeof got.v === 'number') truths.push({ key, verdict: 'measured', value: Math.round(got.v * 100) / 100, how: 'tool' });
    else if (a) truths.push({ key, verdict: got.v === String(a.value) ? 'right' : 'wrong', value: got.v === 'true', how: 'eye' });
    else if (got.v === 'true') truths.push({ key, missed: true, verdict: 'wrong', value: true, how: 'eye' });
  }
  return { truths, open, done: marks.length >= need && (!open.length || marks.length >= MARKERS.length) };
}
/** Adds one marker's answers. The same marker cannot mark twice. → the new record, or null */
export function addMark(rec, by, truths, at) {
  if (!MARKERS.includes(by) || (rec.marks || []).some(m => m.by === by)) return null;
  const marks = [...(rec.marks || []), { by, at, truths }], s = settle(rec.kind, rec.answers, marks);
  return { ...rec, marks, truths: s.truths, open: s.open, settled: s.done };
}
/** Records that still need a marker other than this one. */
export const waiting = (records = [], by = null) => records.filter(r => needsPicture(r.kind) && r.settled === false && !(r.marks || []).some(m => m.by === by));

/* ---------- Who is in it so far ---------- */
/** People and settled scans for each area, and how many people in each skin tone and hair group. Counts only, no percentages. */
export function groups(records = [], people = []) {
  const out = {};
  for (const kind of SCAN_KINDS) {
    const rs = records.filter(r => r.kind === kind), codes = [...new Set(rs.map(r => r.person))], count = key => { const o = {}; for (const c of codes) { const v = people.find(p => p.code === c)?.[key] || 'not-said'; o[v] = (o[v] || 0) + 1; } return o; };
    out[kind] = { people: codes.length, scans: rs.length, settled: rs.filter(r => r.settled !== false).length, ...(needsPicture(kind) ? { tone: count('tone'), hair: count('hair') } : {}) };
  }
  return out;
}
