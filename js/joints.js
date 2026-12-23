// Joints, flares and medicines: the self-management tools arthritis charity apps share (research note
// RESEARCH-NHS-RHEUM-APPS-2026-12-10: Arthritis UK "My Arthritis", NRAS, REMORA, ROS risk checker, EULAR points).
// Pure functions over one plain object J (stored as S.joints). No DOM, no storage, no clock unless passed `now`.
// The screens are in js/joints-ui.js.
//
// What it is NOT, by design (UAE health-advertising rules and the rehab compliance review):
// - no disease-activity score (no DAS28, CDAI or "joint count" index): the joint map is a self-reported log only;
// - no predictions and no causes: the flare "build-up" view shows patterns in the person's own past logs;
// - no medicine advice: names and doses are free text the person types; no drug database, no dose checks;
// - the bone-health check never gives a percentage or a diagnosis, only "worth asking your doctor" or "none listed".

import { underRange } from './whtr.js';
export const DAY = 864e5;
export const VERSION = 1;

/** Local date key YYYY-MM-DD. */
export const dateKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Local midday of a date key, as a time. */
export const keyTime = k => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
export const addDays = (k, n) => dateKey(keyTime(k) + n * DAY);
const validKey = k => /^\d{4}-\d{2}-\d{2}$/.test(String(k || '')) && dateKey(keyTime(k)) === k;
const validTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || ''));

/** The empty store. Anything missing in an older object is filled in. */
export function ensure(J) {
  J ||= {};
  J.v ||= VERSION; J.diary ||= {}; J.flares ||= []; J.jointLog ||= {}; J.meds ||= []; J.doses ||= [];
  J.fn ||= []; J.oxford ||= []; J.reviews ||= []; J.bone ||= null;
  for (const r of J.reviews) normaliseReview(r);
  return J;
}

/* ---------------------------------------------------------------- Feature flags ---------------------------------- */
// Licensed questionnaires and wording stay off until the licence is in place (owner, 10 Dec 2026: "build it, licences
// later"). Not health data, so plain localStorage under their own key, like js/cycle/flags.js.
// QK, 18 Dec 2026: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included).
export const JOINT_FLAGS = Object.freeze({
  oxfordScores: { default: true, label: 'Oxford Knee and Hip Scores', licence: 'licence confirmed by QK, 18 Dec 2026 (Oxford University Innovation)' },
  fraxWording: { default: true, label: 'FRAX and Royal Osteoporosis Society risk-checker wording', licence: 'licence confirmed by QK, 18 Dec 2026 (FRAX: University of Sheffield and IOF; ROS: Royal Osteoporosis Society)' },
  functionRating: { default: true, label: 'Knee and hip function rating (0 to 10)', licence: 'free: the app\'s own question' },
});
const FLAG_KEY = 'shred_joint_flags_v1';
export function readJointFlags(storage = globalThis.localStorage) {
  let saved = {}; try { saved = JSON.parse(storage?.getItem(FLAG_KEY) || '{}') || {}; } catch { saved = {}; }
  return Object.fromEntries(Object.entries(JOINT_FLAGS).map(([k, d]) => [k, typeof saved[k] === 'boolean' ? saved[k] : d.default]));
}
export function setJointFlag(name, on, storage = globalThis.localStorage) {
  if (!(name in JOINT_FLAGS)) throw new Error('Unknown flag: ' + name);
  const f = readJointFlags(storage); f[name] = !!on;
  try { storage.setItem(FLAG_KEY, JSON.stringify(f)); } catch { /* storage blocked */ }
  return f;
}

/* ---------------------------------------------------------------- 1. Flare diary --------------------------------- */
export const DIARY_FIELDS = Object.freeze([
  { key: 'pain', label: 'Pain', kind: 'scale', lo: 'none', hi: 'worst' },
  { key: 'stiffMin', label: 'Morning stiffness', kind: 'minutes' },
  { key: 'fatigue', label: 'Tiredness', kind: 'scale', lo: 'none', hi: 'worst' },
  { key: 'swelling', label: 'Swelling', kind: 'yesno' },
  { key: 'sleep', label: 'Sleep', kind: 'scale', lo: 'very poor', hi: 'very good' },
  { key: 'stress', label: 'Stress', kind: 'scale', lo: 'none', hi: 'very high' },
]);
const scale = (v, name) => {
  if (v === '' || v == null) return null;
  const n = Number(v); if (!Number.isInteger(n) || n < 0 || n > 10) throw new Error(`${name} must be a whole number from 0 to 10.`);
  return n;
};

/** Save (or replace) the diary entry for one day. Returns the entry. */
export function logDay(J, input, now = Date.now()) {
  ensure(J);
  const date = input.date || dateKey(now);
  if (!validKey(date)) throw new Error('Pick a valid date.');
  if (keyTime(date) > now + DAY) throw new Error('You can\'t log a day in the future.');
  let stiffMin = null;
  if (input.stiffMin !== '' && input.stiffMin != null) {
    stiffMin = Number(input.stiffMin);
    if (!Number.isInteger(stiffMin) || stiffMin < 0 || stiffMin > 720) throw new Error('Morning stiffness: minutes from 0 to 720.');
  }
  const note = String(input.note || '').trim().slice(0, 500);
  const e = { date, at: now, pain: scale(input.pain, 'Pain'), stiffMin, fatigue: scale(input.fatigue, 'Tiredness'),
    swelling: input.swelling == null || input.swelling === '' ? null : !!input.swelling, sleep: scale(input.sleep, 'Sleep'), stress: scale(input.stress, 'Stress'), ...(note ? { note } : {}) };
  if (['pain', 'stiffMin', 'fatigue', 'swelling', 'sleep', 'stress'].every(k => e[k] == null) && !note) throw new Error('Fill in at least one thing.');
  J.diary[date] = e;
  return e;
}

/** The open flare (started, not ended), or null. */
export const openFlare = J => (ensure(J).flares.find(f => !f.end) || null);

/** Mark a flare as started on `date` (today by default). */
export function startFlare(J, date = dateKey(), now = Date.now()) {
  ensure(J);
  if (!validKey(date) || keyTime(date) > now + DAY) throw new Error('Pick a valid date.');
  if (openFlare(J)) throw new Error('A flare is already marked as started. Mark it as ended first.');
  if (J.flares.some(f => date >= f.start && date <= (f.end || f.start))) throw new Error('That day is already inside a flare you marked.');
  const f = { start: date, end: null, at: now };
  J.flares.push(f); J.flares.sort((a, b) => (a.start < b.start ? -1 : 1));
  return f;
}

/** Mark the open flare as ended on `date`. */
export function endFlare(J, date = dateKey(), now = Date.now()) {
  const f = openFlare(J); if (!f) throw new Error('No flare is marked as started.');
  if (!validKey(date) || keyTime(date) > now + DAY) throw new Error('Pick a valid date.');
  if (date < f.start) throw new Error('A flare can\'t end before it started.');
  f.end = date; f.endAt = now;
  return f;
}

const mean = a => (a.length ? Math.round((a.reduce((s, x) => s + x, 0) / a.length) * 10) / 10 : null);
export const BUILDUP_DAYS = 7;
export const BUILDUP_MIN_FLARES = 2;
export const BUILDUP_MIN_DAYS_EACH = 3;
export const BASELINE_MIN_DAYS = 7;
const MEASURES = [
  { key: 'pain', label: 'Pain', unit: '/10', diff: 1 },
  { key: 'stiffMin', label: 'Morning stiffness', unit: ' min', diff: 15 },
  { key: 'fatigue', label: 'Tiredness', unit: '/10', diff: 1 },
  { key: 'swelling', label: 'Days with swelling', unit: '%', diff: 20, share: true },
  { key: 'sleep', label: 'Sleep', unit: '/10', diff: 1 },
  { key: 'stress', label: 'Stress', unit: '/10', diff: 1 },
];

/**
 * "Build-up": the days before past flares, next to the person's usual days. Patterns in their own logs only: never a
 * cause, never a forecast. Needs at least 2 flares with 3+ logged days in the week before each, and 7+ usual days.
 * Usual days = logged days not in the week before a flare and not during one.
 */
export function buildUp(J, { now = Date.now(), days = BUILDUP_DAYS } = {}) {
  ensure(J);
  const today = dateKey(now);
  const inFlareOrBefore = k => J.flares.some(f => k >= addDays(f.start, -days) && k <= (f.end || today));
  const used = [];
  const byOffset = Array.from({ length: days }, () => []);
  for (const f of J.flares) {
    const win = [];
    for (let i = days; i >= 1; i--) { const k = addDays(f.start, -i), e = J.diary[k]; if (e) { win.push(e); byOffset[days - i].push(e); } }
    if (win.length >= BUILDUP_MIN_DAYS_EACH) used.push({ start: f.start, days: win });
  }
  const usual = Object.values(J.diary).filter(e => !inFlareOrBefore(e.date));
  const ready = used.length >= BUILDUP_MIN_FLARES && usual.length >= BASELINE_MIN_DAYS;
  const avg = (list, m) => {
    const v = list.map(e => e[m.key]).filter(x => x != null);
    return m.share ? (v.length ? Math.round(100 * v.filter(Boolean).length / v.length) : null) : mean(v);
  };
  const before = used.flatMap(u => u.days);
  const measures = MEASURES.map(m => {
    const b = avg(before, m), u = avg(usual, m);
    const dir = b == null || u == null ? null : b - u >= m.diff ? 'higher' : u - b >= m.diff ? 'lower' : 'similar';
    return { key: m.key, label: m.label, unit: m.unit, before: b, usual: u, dir, byDay: byOffset.map(list => avg(list, m)) };
  });
  return { ready, flaresMarked: J.flares.length, flaresUsed: used.length, usualDays: usual.length, days, measures,
    need: ready ? null : `Needs at least ${BUILDUP_MIN_FLARES} flares with ${BUILDUP_MIN_DAYS_EACH} or more logged days in the week before each, and ${BASELINE_MIN_DAYS} ordinary logged days. So far: ${used.length} flare${used.length === 1 ? '' : 's'} with enough days, ${usual.length} ordinary day${usual.length === 1 ? '' : 's'}.` };
}

/** One plain sentence per measure that differed. Pattern words only. */
export function buildUpWords(b) {
  if (!b.ready) return [];
  return b.measures.filter(m => m.dir && m.dir !== 'similar').map(m =>
    `${m.label} was ${m.dir} than on your usual days (about ${m.before}${m.unit} against ${m.usual}${m.unit}).`);
}
export const BUILDUP_NOTE = 'These are patterns in your own past logs. They don\'t show what causes a flare, and they can\'t tell you when the next one will come. Talk them over with your physio or doctor.';

/* ---------------------------------------------------------------- 2. Joint body map ------------------------------ */
// Front view: the person faces you, so their right is on your left. Back view: their right is on your right.
// Coordinates are in a 200 x 400 figure. Hands and feet are grouped (knuckles and finger joints together; toes and the
// ball of the foot together), because people can't reliably tap single finger joints on a phone.
const J2 = (id, label, front, back) => ({ id, label, front, back });
const pair = (key, label, frontR, backR) => [
  J2(`${key}_R`, `Right ${label}`, frontR && { x: frontR[0], y: frontR[1] }, backR && { x: 200 - backR[0], y: backR[1] }),
  J2(`${key}_L`, `Left ${label}`, frontR && { x: 200 - frontR[0], y: frontR[1] }, backR && { x: backR[0], y: backR[1] }),
];
export const JOINTS = Object.freeze([
  ...pair('jaw', 'jaw', [90, 52], null),
  J2('neck', 'Neck', { x: 100, y: 74 }, { x: 100, y: 74 }),
  ...pair('shoulder', 'shoulder', [66, 98], [66, 98]),
  J2('upperback', 'Upper back', null, { x: 100, y: 120 }),
  ...pair('elbow', 'elbow', [52, 160], [52, 160]),
  J2('lowerback', 'Lower back', null, { x: 100, y: 186 }),
  ...pair('wrist', 'wrist', [46, 212], [46, 212]),
  ...pair('hand', 'hand: knuckles and finger joints', [36, 246], null),
  ...pair('thumb', 'thumb', [58, 236], null),
  ...pair('hip', 'hip', [82, 206], [82, 210]),
  ...pair('knee', 'knee', [84, 284], [84, 284]),
  ...pair('ankle', 'ankle', [86, 360], [86, 360]),
  ...pair('foot', 'foot: toes and ball of the foot', [84, 384], null),
  ...pair('heel', 'heel', null, [86, 384]),
]);
export const JOINT_BY_ID = Object.freeze(Object.fromEntries(JOINTS.map(j => [j.id, j])));
export const MARKS = Object.freeze([
  { id: 'tender', label: 'Tender' },
  { id: 'swollen', label: 'Swollen' },
  { id: 'painful', label: 'Painful' },
]);
const MARK_IDS = MARKS.map(m => m.id);

/** Set the marks for one joint on one day (empty list clears it). Returns the day's map. */
export function setJointMarks(J, date, jointId, marks, now = Date.now()) {
  ensure(J);
  if (!validKey(date) || keyTime(date) > now + DAY) throw new Error('Pick a valid date.');
  if (!JOINT_BY_ID[jointId]) throw new Error('Unknown joint.');
  const clean = MARK_IDS.filter(m => (marks || []).includes(m));
  const day = { ...(J.jointLog[date] || {}) };
  if (clean.length) day[jointId] = clean; else delete day[jointId];
  if (Object.keys(day).length) J.jointLog[date] = day; else delete J.jointLog[date];
  return day;
}
export const marksOn = (J, date) => ensure(J).jointLog[date] || {};

/** Plain words for one day: "Left knee (tender, swollen)". */
export function dayWords(day) {
  return JOINTS.filter(j => day[j.id]).map(j => `${j.label} (${day[j.id].join(', ')})`);
}

/** How many of the last `days` days each joint was marked. { jointId: n } for joints marked at least once. */
export function heat(J, { now = Date.now(), days = 28 } = {}) {
  ensure(J);
  const out = {}, today = dateKey(now);
  for (let i = 0; i < days; i++) { const day = J.jointLog[addDays(today, -i)]; if (day) for (const id of Object.keys(day)) out[id] = (out[id] || 0) + 1; }
  return out;
}

/** The heatmap grid: rows are joints marked in the period (body order), columns the dates, oldest first. */
export function heatGrid(J, { now = Date.now(), days = 28 } = {}) {
  ensure(J);
  const today = dateKey(now), dates = Array.from({ length: days }, (_, i) => addDays(today, i - days + 1));
  const h = heat(J, { now, days });
  const rows = JOINTS.filter(j => h[j.id]).map(j => ({ id: j.id, label: j.label, days: h[j.id], cells: dates.map(d => J.jointLog[d]?.[j.id] || []) }));
  return { dates, rows };
}

/* ---------------------------------------------------------------- 3. Medicine reminders ---------------------------- */
// The person types what their own doctor or pharmacist told them. Nothing is looked up, checked or suggested.
export const MEDS_MAX = 12;
export const ALL_DAYS = Object.freeze([0, 1, 2, 3, 4, 5, 6]); // Sunday = 0, as Date.getDay()
export const WEEKDAY_NAMES = Object.freeze(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);

export function cleanMed(input) {
  const name = String(input.name || '').trim().slice(0, 60);
  if (!name) throw new Error('Type the medicine\'s name as it is on the box or prescription.');
  const dose = String(input.dose || '').trim().slice(0, 80);
  const times = [...new Set((input.times || []).map(t => String(t).trim()).filter(Boolean))].sort();
  if (!times.length) throw new Error('Add at least one time.');
  if (times.length > 6) throw new Error('Up to 6 times a day.');
  if (!times.every(validTime)) throw new Error('Times look like 08:00.');
  const days = [...new Set((input.days || ALL_DAYS).map(Number))].filter(d => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  if (!days.length) throw new Error('Pick at least one day.');
  return { name, dose, times, days };
}

export function addMed(J, input, now = Date.now()) {
  ensure(J);
  if (J.meds.length >= MEDS_MAX) throw new Error(`Up to ${MEDS_MAX} reminders.`);
  const m = { id: 'm' + now.toString(36) + J.meds.length, ...cleanMed(input), on: true, createdAt: now };
  J.meds.push(m); return m;
}
export function updateMed(J, id, input) {
  const m = ensure(J).meds.find(x => x.id === id); if (!m) throw new Error('Reminder not found.');
  Object.assign(m, cleanMed({ ...m, ...input })); if (typeof input.on === 'boolean') m.on = input.on; return m;
}
export function removeMed(J, id) { ensure(J); J.meds = J.meds.filter(m => m.id !== id); }

export const doseKey = (medId, date, time) => `${medId}|${date}|${time}`;
const atOn = (date, hhmm) => { const [h, m] = hhmm.split(':').map(Number); const t = new Date(keyTime(date)); t.setHours(h, m, 0, 0); return t.getTime(); };

/** Every dose on one day, in time order, with what the person marked. */
export function dosesOn(J, date) {
  ensure(J);
  const wd = new Date(keyTime(date)).getDay(), marked = Object.fromEntries(J.doses.map(d => [d.key, d]));
  return J.meds.filter(m => m.on !== false && m.days.includes(wd)).flatMap(m => m.times.map(time => {
    const key = doseKey(m.id, date, time);
    return { key, medId: m.id, name: m.name, dose: m.dose, date, time, at: atOn(date, time), status: marked[key]?.status || null };
  })).sort((a, b) => a.at - b.at || a.name.localeCompare(b.name));
}

/** Mark one dose taken or skipped (or clear it with null). */
export function markDose(J, key, status, now = Date.now()) {
  ensure(J);
  if (status != null && !['taken', 'skipped'].includes(status)) throw new Error('Taken or skipped.');
  const [medId, date, time] = String(key).split('|');
  if (!J.meds.some(m => m.id === medId) || !validKey(date) || !validTime(time)) throw new Error('Unknown dose.');
  J.doses = J.doses.filter(d => d.key !== key);
  if (status) J.doses.push({ key, medId, date, time, status, at: now });
  J.doses = J.doses.filter(d => keyTime(d.date) > now - 120 * DAY); // keep 4 months
  return status;
}

/** Last `days` days per medicine: taken, skipped and not marked (past doses only). No judgement attached. */
export function doseSummary(J, { now = Date.now(), days = 14 } = {}) {
  ensure(J);
  const today = dateKey(now), out = {};
  for (let i = 0; i < days; i++) for (const d of dosesOn(J, addDays(today, -i))) {
    if (d.at > now) continue;
    const s = (out[d.medId] ||= { name: d.name, taken: 0, skipped: 0, unmarked: 0 });
    s[d.status || 'unmarked']++;
  }
  return out;
}

/** Local notification items for the next `days` days (js/localnotify.js channel "meds"). The lock screen only says
 *  "Reminder": a medicine's name is private. */
export function medPlan(J, { now = Date.now(), days = 7 } = {}) {
  ensure(J);
  const today = dateKey(now), out = [];
  for (let i = 0; i < days; i++) for (const d of dosesOn(J, addDays(today, i))) {
    if (d.at <= now || d.status) continue;
    out.push({ key: `med:${d.key}`, at: d.at, url: './?tab=rehab', title: 'Reminder', body: 'A reminder you set in Shred.' });
  }
  return out.sort((a, b) => a.at - b.at);
}
export const MEDS_NOTE = 'Type your medicines exactly as your doctor or pharmacist told you. Shred doesn\'t check names, doses or interactions, and it doesn\'t give medicine advice. If you are unsure about a medicine, ask your pharmacist or doctor.';

/* ---------------------------------------------------------------- 4. Bone-health check ---------------------------- */
// Risk factors from NICE guidance CG146 (assessing fracture risk) and the questions the Royal Osteoporosis Society's
// public risk checker asks. The result is never a number: only "worth asking your doctor about a bone-health check"
// or "no listed risk factors". Not for people already diagnosed with osteoporosis (as the ROS checker says).
export const BONE_QS = Object.freeze([
  { id: 'diagnosed', q: 'Has a doctor already told you that you have osteoporosis?' },
  { id: 'fracture50', q: 'Since the age of 50, have you broken a bone after a minor fall or bump (from standing height or less)?' },
  { id: 'parentHip', q: 'Did either of your parents break a hip?' },
  { id: 'steroids', q: 'Have you taken steroid tablets (such as prednisolone) for 3 months or more?' },
  { id: 'smoker', q: 'Do you smoke now?' },
  { id: 'alcohol', q: 'Do you usually drink more than 14 units of alcohol a week?' },
  { id: 'ra', q: 'Has a doctor told you that you have rheumatoid arthritis?' },
  { id: 'falls', q: 'Have you had a fall in the past year?' },
]);
export const BONE_RESULT = Object.freeze({
  ask: 'Worth asking your doctor about a bone-health check.',
  none: 'No listed risk factors.',
  diagnosed: 'This check is for people who haven\'t been diagnosed. Keep following your own doctor\'s plan.',
});
export const BONE_NOTE = 'This is not a test and it can\'t tell you if you have osteoporosis. It only lists common risk factors, so you know whether to raise bone health with your doctor.';

/** answers: { age, sex: 'female'|'male', menopauseAge?: number|'none', heightCm?, weightKg?, lowBmi?: bool, ...yes/no ids } */
export function boneCheck(a) {
  const age = Math.floor(+a.age);
  if (!(age > 0 && age < 120)) throw new Error('Enter your age.');
  if (age < 18) throw new Error('This check is for adults.');
  if (!['female', 'male'].includes(a.sex)) throw new Error('Choose female or male (bone risk differs).');
  if (a.diagnosed) return { result: 'diagnosed', text: BONE_RESULT.diagnosed, factors: [] };
  const f = [];
  // NICE CG146: assess fracture risk in all women aged 65 and over and all men aged 75 and over.
  if ((a.sex === 'female' && age >= 65) || (a.sex === 'male' && age >= 75)) f.push(a.sex === 'female' ? 'Woman aged 65 or over' : 'Man aged 75 or over');
  if (a.sex === 'female' && a.menopauseAge !== 'none' && a.menopauseAge != null && a.menopauseAge !== '' && +a.menopauseAge > 0 && +a.menopauseAge < 45) f.push('Menopause before 45');
  // Low body weight for height (index under 18.5) is a listed bone risk factor. A waist cannot replace this check, so
  // the calculation stays; 23 Dec 2026: the member reads plain words, with no index name or number.
  const low = +a.heightCm > 0 && +a.weightKg > 0 ? underRange(a) : null;
  if (a.lowBmi === true || low === true) f.push('Low body weight for your height');
  const words = { fracture50: 'Broken bone after a minor fall since 50', parentHip: 'A parent broke a hip', steroids: 'Steroid tablets for 3 months or more', smoker: 'Smoking', alcohol: 'More than 14 units of alcohol a week', ra: 'Rheumatoid arthritis', falls: 'A fall in the past year' };
  for (const [k, w] of Object.entries(words)) if (a[k] === true) f.push(w);
  return { result: f.length ? 'ask' : 'none', text: f.length ? BONE_RESULT.ask : BONE_RESULT.none, factors: f, lowWeight: low };
}

/* ---------------------------------------------------------------- 6. Knee and hip function ------------------------- */
export const FN_JOINTS = Object.freeze([
  { id: 'knee_L', label: 'Left knee' }, { id: 'knee_R', label: 'Right knee' },
  { id: 'hip_L', label: 'Left hip' }, { id: 'hip_R', label: 'Right hip' },
]);
export const FN_QUESTION = 'How well does it work for everyday things today? 0 = I can\'t use it at all, 10 = as well as it ever has.';
export function rateFunction(J, joint, value, now = Date.now()) {
  ensure(J);
  if (!FN_JOINTS.some(j => j.id === joint)) throw new Error('Pick a knee or hip.');
  const v = scale(value, 'Rating'); if (v == null) throw new Error('Pick a rating from 0 to 10.');
  const r = { at: now, joint, value: v }; J.fn.push(r); return r;
}
export const fnSeries = (J, joint) => ensure(J).fn.filter(r => r.joint === joint).sort((a, b) => a.at - b.at);

/** Oxford Knee / Hip Score total (modern 0–48 scoring: 12 items scored 0–4, 48 is best). Published rule: up to 2
 *  unanswered items are filled with the mean of the answered ones; more than 2 missing gives no score. */
export function oxfordTotal(answers) {
  const v = (answers || []).slice(0, 12);
  const got = v.filter(x => Number.isInteger(x) && x >= 0 && x <= 4);
  if (v.length !== 12 && got.length < 10) return null;
  const missing = 12 - got.length; if (missing > 2) return null;
  const sum = got.reduce((s, x) => s + x, 0);
  return Math.round(sum + missing * (sum / got.length));
}
export function recordOxford(J, kind, side, answers, now = Date.now()) {
  ensure(J);
  if (!['knee', 'hip'].includes(kind)) throw new Error('Knee or hip.');
  const total = oxfordTotal(answers); if (total == null) throw new Error('Answer at least 10 of the 12 questions.');
  const r = { at: now, kind, side: side === 'L' || side === 'R' ? side : null, total, answered: answers.filter(x => Number.isInteger(x)).length };
  J.oxford.push(r); return r;
}

/* ---------------------------------------------------------------- 5. Ask my physio to review me -------------------- */
// 19 Dec 2026 (follow-up brief, Phase 3): each request has an identity that never changes (id) and a revision (rev)
// that goes up with every edit. The server's acceptance of an upload acknowledges only the revision that upload
// carried (ackRev), so a reason edited while an earlier wording is uploading stays waiting and is sent again as the
// same request, never a duplicate. "Sent" means the server took the latest wording; it never means the physio read it.
// Older saved requests (no id) read as revision 1, sent if they had a sent date.
function normaliseReview(r) {
  if (!r.id) r.id = `rv_${Number(r.at || 0).toString(36)}`;
  if (!(r.rev >= 1)) r.rev = 1;
  if (r.ackRev == null) r.ackRev = r.sentAt ? r.rev : 0;
  if (r.createdAt == null) r.createdAt = r.at;
  return r;
}
const waiting = r => r.rev > (r.ackRev || 0);
export function requestReview(J, reason, now = Date.now()) {
  ensure(J);
  const text = String(reason || '').trim().slice(0, 300);
  const pending = J.reviews.find(waiting);
  if (pending) { // one request waiting at a time: an edit is a new revision of it, a repeated tap changes nothing
    if (pending.reason !== text) { pending.reason = text; pending.at = now; pending.rev += 1; pending.sentAt = null; }
    return pending;
  }
  const r = { id: `rv_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`, createdAt: now, at: now, reason: text, rev: 1, ackRev: 0, sentAt: null };
  J.reviews.push(r); J.reviews = J.reviews.slice(-20); return r;
}
export const pendingReview = J => ensure(J).reviews.find(waiting) || null;
const newestReview = J => [...ensure(J).reviews].sort((a, b) => b.at - a.at)[0] || null;
/** What goes to the coach server (profiles.review_request): the newest request, with its id and revision, or null. */
export function reviewForSync(J) {
  const r = newestReview(J);
  return r ? { id: r.id, rev: r.rev, at: new Date(r.at).toISOString(), reason: r.reason || '' } : null;
}
/** The upload to make now: the waiting request's payload and the revision it carries, or null when nothing waits. */
export function reviewToSend(J) {
  const p = pendingReview(J); if (!p) return null;
  return { id: p.id, rev: p.rev, payload: { id: p.id, rev: p.rev, at: new Date(p.at).toISOString(), reason: p.reason || '' } };
}
/** The server took `sent` ({ id, rev }): acknowledge that revision only. A late or obsolete acknowledgement never
 *  undoes a newer one, and a newer wording stays waiting. Returns true when the latest wording is now sent. */
export function ackReview(J, sent, now = Date.now()) {
  const r = ensure(J).reviews.find(x => x.id === sent?.id); if (!r || !(sent.rev >= 1)) return false;
  if (sent.rev > (r.ackRev || 0)) { r.ackRev = Math.min(sent.rev, r.rev); r.ackAt = now; }
  if (!waiting(r) && !r.sentAt) r.sentAt = now;
  return !waiting(r);
}
/** Older callers: mark everything sent. Sync no longer uses this (it cannot tell which wording got through). */
export function markReviewsSent(J, now = Date.now()) { for (const r of ensure(J).reviews) if (waiting(r)) ackReview(J, { id: r.id, rev: r.rev }, now); }
/** Delivery status in plain words, for the "Ask my physio" screen. Never says the physio has seen or read it. */
export function reviewStatus(J, { linked = true, fmt = t => new Date(t).toLocaleDateString() } = {}) {
  const p = pendingReview(J);
  if (p) {
    const earlier = p.ackRev > 0 ? ` An earlier version reached the server on ${fmt(p.ackAt || p.at)}; your latest change is not sent yet.` : '';
    return { state: 'waiting', text: `Saved on this phone on ${fmt(p.at)}, waiting to send.${earlier}${linked ? ' It goes at the next sync.' : ' The coach server isn\'t connected on this phone, so it can\'t reach your physio yet. It goes automatically once you sign in and join your physio in Settings.'}` };
  }
  const last = [...ensure(J).reviews].filter(r => r.sentAt).sort((a, b) => b.at - a.at)[0];
  return last ? { state: 'sent', text: `Sent to your physio on ${fmt(last.sentAt)}. That means it reached the app's server; it does not mean your physio has read it yet.` } : { state: 'none', text: '' };
}
export const REVIEW_NOTE = 'This is not urgent care. Your physio may not see it for a few days.';

/* ---- Three separate states (QK decision F, 20 Dec 2026) ----
 * received   the coach pressed "Mark as received" on the dashboard (public.review_acks, written only by ack_review()
 *            for the coach's own client and the request id and revision the server holds). It means a person saw that
 *            the request arrived. It is NOT a clinical review and NOT clearance.
 * reviewed   a clinician did something in clinician mode on the running programme after the request (an entry logged
 *            under their name). The app never infers it from the coach's acknowledgement.
 * cleared    a clinician marked a warning sign checked, or restarted a paused programme. Only clinician mode does that.
 * None of the three implies another; nothing here changes what the app allows (js/activity-gate.js). */
/** Apply the server's acknowledgement row ({ review_id, review_rev, acked_at }) to the matching request. Only an
 *  acknowledgement of a revision the phone actually sent counts; a later edit is a new revision, not yet acknowledged. */
export function applyReviewAck(J, row) {
  const r = row && ensure(J).reviews.find(x => x.id === row.review_id); if (!r) return false;
  const rev = Number(row.review_rev), at = Date.parse(row.acked_at);
  if (!(rev >= 1) || rev > (r.ackRev || 0) || !Number.isFinite(at)) return false; // never ahead of what reached the server
  if (r.coachAck && r.coachAck.rev >= rev) return false;
  r.coachAck = { rev, at }; return true;
}
/** { received, reviewed, cleared } for the newest request, each from its own record. plan: the running programme. */
export function reviewStates(J, plan = null) {
  const r = [...ensure(J).reviews].sort((a, b) => b.at - a.at)[0]; if (!r) return { received: false, reviewed: false, cleared: false };
  const t0 = r.createdAt ?? r.at, after = x => x && x.at >= t0;
  const received = !!(r.coachAck && r.coachAck.rev === r.rev);
  const reviewed = !!(plan?.notes || []).some(n => n.by && after(n));
  const cleared = !!((plan?.flagAck?.resolved?.how === 'clinician' && plan.flagAck.resolved.at >= t0)
    || (plan?.notes || []).some(n => n.by && after(n) && /restart/i.test(n.text)));
  return { received, reviewed, cleared };
}
/** The acknowledgement line for the "Ask my physio" screen, or ''. Never says reviewed, seen by a physio, or cleared. */
export function ackLine(J, { fmt = t => new Date(t).toLocaleDateString() } = {}) {
  const r = [...ensure(J).reviews].sort((a, b) => b.at - a.at)[0];
  if (!r?.coachAck || r.coachAck.rev !== r.rev) return '';
  return `Your coach marked your request as received on ${fmt(r.coachAck.at)}. That only means it arrived. It is not a review by your physio, and it does not clear you to train.`;
}

/* ---------------------------------------------------------------- Export into the rehab record ------------------- */
/** What the physio sees in the shared rehab record and the report export. Medicines are never included. */
export function selfLogSummary(J, { now = Date.now(), days = 90 } = {}) {
  ensure(J);
  const from = addDays(dateKey(now), -days + 1);
  const diary = Object.values(J.diary).filter(e => e.date >= from).sort((a, b) => (a.date < b.date ? -1 : 1))
    .map(({ date, pain, stiffMin, fatigue, swelling, sleep, stress, note }) => ({ date, pain, stiffMin, fatigue, swelling, sleep, stress, ...(note ? { note } : {}) }));
  const joints = Object.entries(J.jointLog).filter(([d]) => d >= from).sort(([a], [b]) => (a < b ? -1 : 1))
    .flatMap(([date, day]) => Object.entries(day).map(([id, marks]) => ({ date, id, label: JOINT_BY_ID[id]?.label || id, marks })));
  const flares = J.flares.filter(f => (f.end || dateKey(now)) >= from).map(({ start, end }) => ({ start, end }));
  const b = buildUp(J, { now });
  return { v: VERSION, from, generatedAt: now, diary, flares, joints, buildUp: b.ready ? buildUpWords(b) : [],
    function: J.fn.filter(r => r.at >= keyTime(from) - DAY / 2).map(({ at, joint, value }) => ({ at, joint, value })),
    oxford: J.oxford.map(({ at, kind, side, total }) => ({ at, kind, side, total })),
    reviews: J.reviews.map(({ id, rev, at, reason, sentAt }) => ({ id, rev, at, reason, sentAt })) };
}

/** CSV rows (same columns as js/rehab-share.js recordRows) for the self-log. */
export function selfLogRows(s) {
  if (!s) return [];
  const rows = [];
  for (const e of s.diary || []) {
    const at = keyTime(e.date);
    for (const [k, item] of [['pain', 'diary pain'], ['stiffMin', 'diary morning stiffness minutes'], ['fatigue', 'diary tiredness'], ['sleep', 'diary sleep'], ['stress', 'diary stress']])
      if (e[k] != null) rows.push({ at, type: 'diary', item, side: '', value: e[k], method: 'self', by: '' });
    if (e.swelling != null) rows.push({ at, type: 'diary', item: 'diary swelling', side: '', value: e.swelling ? 'yes' : 'no', method: 'self', by: '' });
    if (e.note) rows.push({ at, type: 'diary', item: 'diary note', side: '', value: '', method: 'self', by: '', detail: e.note });
  }
  for (const f of s.flares || []) {
    rows.push({ at: keyTime(f.start), type: 'flare', item: 'flare started', side: '', value: '', method: 'self', by: '' });
    if (f.end) rows.push({ at: keyTime(f.end), type: 'flare', item: 'flare ended', side: '', value: '', method: 'self', by: '' });
  }
  for (const j of s.joints || []) rows.push({ at: keyTime(j.date), type: 'joint map', item: j.label, side: '', value: j.marks.join(' '), method: 'self', by: '' });
  for (const r of s.function || []) rows.push({ at: r.at, type: 'function rating', item: r.joint, side: '', value: r.value, method: 'self', by: '' });
  for (const r of s.oxford || []) rows.push({ at: r.at, type: 'questionnaire', item: r.kind === 'knee' ? 'OKS' : 'OHS', side: r.side || '', value: r.total, method: 'self', by: '' });
  for (const r of s.reviews || []) rows.push({ at: r.at, type: 'review request', item: '', side: '', value: '', method: 'self', by: '', detail: r.reason || '' });
  return rows;
}

/* ---------------------------------------------------------------- 7. About this app (EULAR points) ---------------- */
// EULAR points to consider for self-management apps (Najm et al., RMD Open 2019;5:e001014): say who made it, how it
// is funded, who was involved, what evidence there is, how data are used, how to get in touch, and that it doesn't
// replace care. Owner to confirm the funding line before release.
export const TRANSPARENCY = Object.freeze([
  { h: 'Who made it', p: 'Shred is made by QK, a strength and conditioning coach. A physiotherapist is joining to review the rehab content; they will be named here once they agree.' },
  { h: 'Who pays for it', p: 'The developer pays for it. There is no advertising, and no drug or device company pays for or shapes this content.' },
  { h: 'What it is based on', p: 'The diary, joint map and medicine reminders follow what arthritis charity and NHS apps offer (for example Arthritis UK\'s My Arthritis and the REMORA study). The bone-health questions follow NICE guidance CG146. Sources are listed in the app\'s research notes.' },
  { h: 'Evidence', p: 'These tools have not been tested in a clinical study. The camera measurements have not been checked against lab equipment on real people. Treat everything as a record to discuss with your clinician.' },
  { h: 'Your data', p: 'Everything stays on this phone. Your diary, joint map and review requests are shared only if you turn on sharing with your physio, and medicines are never shared. Nothing is sold. You can delete everything in Profile.' },
  { h: 'How to contact us', p: 'Message QK through Chat in the app.' },
  { h: 'Not a replacement for care', p: 'Shred doesn\'t diagnose or treat any condition, and it doesn\'t give medicine advice. Keep seeing your doctor and physio.' },
]);

/* ---------------------------------------------------------------- Age ------------------------------------------- */
/** Medicine reminders and the bone check are for adults only (owner, 10 Dec 2026). `adult` from js/aigate.js isAdult. */
export const ADULT_ONLY = Object.freeze(['meds', 'bone']);
