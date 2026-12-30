// Every save, on any page, is announced once to the other departments (QK, 29 Dec 2026: "if I add anything in one
// department… it directly communicates with all departments. Even the smallest thing").
//
// Nearly every page saves through persist() (js/app.js), so the change is noticed there and no page has to remember to
// tell the others. This file only says WHICH department moved, never what was written: a fingerprint per department is
// compared with the last one. Nothing here is stored, synced or shown, and no plan is decided here: today's decision
// (js/brain-today.js) and each department's own rules do that.
// Cycle keeps its records in its own encrypted store and announces its own saves (js/app.js cycleSaved).
// Pure except for the timer it is given. Tests: tests/announce.test.mjs.

/** Which department owns each stored record. A record that is not listed here still counts, as 'other': a page added later
 *  can never be missed (independent review, 29 Dec 2026: seven records had been left out of a list like this one). */
export const FIELDS = Object.freeze({
  checkin: ['readiness', 'checkin', 'checkins', 'checkinLog', 'feels', 'holdDays', 'habits', 'acts', 'life'],
  sleep: ['sleepLog', 'health', 'healthBody', 'vitals'],
  mind: ['moodLog', 'moodCare', 'mindLog', 'calm', 'worry', 'reflect', 'brain', 'brainCheck', 'care'],
  food: ['food', 'suppCheck', 'mine', 'bowls', 'gut'],
  training: ['sessions', 'wl', 'loads', 'classes', 'workouts', 'muscleFeel', 'weakLinks', 'jumps', 'knees', 'lab', 'gaits', 'combine', 'vbt', 'athlete', 'prehab' /* Healthy knees: beside a workout, not under 'rehab' */],
  running: ['run', 'runs', 'sprints', 'hybrid', 'runOffer', 'runRamp'],
  rehab: ['rehab', 'joints', 'jointFlags', 'jointKeep'],
  bloods: ['longevity', 'bloods', 'bloodPlan', 'hormones'],
  longevity: ['lg', 'fitage', 'family', 'senses', 'hearing'],
  skin: ['skin', 'skinCheck', 'skinHair', 'beauty'],
  body: ['scans', 'bioScan', 'posture'],
  profile: ['profile', 'goals', 'pendingGoal', 'illness', 'doctorNote'],
  schedule: ['plan', 'program', 'customPrograms', 'coachProgram', 'planChange', 'opps', 'trips', 'weather', 'prefs', 'commit', 'todaySwap', 'timeCap', 'momSince', 'mommyNo'],
});
/** The app's own notes, written BY a decision, a chat, a sync or a screen: listening to them would make one decision set
 *  off the next, or tell nobody anything. Adding a name here needs a reason. */
export const OWN_NOTES = Object.freeze(['dayBrain', 'pmodel', 'modelCoverage', 'oppLog', 'trainAsk', 'trainLearn', 'decision', 'twin', 'twinMemory', 'trials', 'validation',
  'aiChat', 'askLog', 'assistSaid', 'chatOutbox', 'chatDraft', 'coachInbox', 'coachPhoto', 'voiceNotes',
  'wear', 'healthSaved', 'weekTargets', 'wonSync', 'won', 'board', 'owner', 'ownerUid', 'acq', 'acqShareAt', 'measure', 'membership', 'reports', 'rehabReports',
  'hidWelcome', 'walkSeen', 'winsSeen', 'liftSeen', 'remindShown', 'weatherAsk', 'moodSkip', 'hybridDraft', 'privateVisit']);
/** A result here can put a hold on activity: it is never kept waiting by an open workout. */
export const SAFETY = Object.freeze(['checkin', 'rehab', 'bloods', 'longevity', 'profile', 'mind', 'other']);
const DEPT = Object.fromEntries(Object.entries(FIELDS).flatMap(([d, ks]) => ks.map(k => [k, d]))), SKIP = new Set(OWN_NOTES), NAMES = [...Object.keys(FIELDS), 'other'];
// Every record is read whole, old entries included: a correction to last year's blood result counts like today's. Only a
// stored picture is read by its length and ends: it is replaced whole, never edited.
const pictures = (k, v) => (typeof v === 'string' && v.length > 2000 && v.startsWith('data:') ? `${v.length}.${v.slice(0, 400)}.${v.slice(-400)}` : v);
function mix(h, text) { for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) | 0; return h; }
/** { department: fingerprint }. One that cannot be read gets a new value each time: a doubt counts as a change. */
export function fingerprint(S = {}) {
  const h = Object.fromEntries(NAMES.map(d => [d, [5381, 0]])), odd = {};
  for (const k of Object.keys(S || {}).sort()) {
    if (SKIP.has(k)) continue; const d = DEPT[k] || 'other';
    try { let t = JSON.stringify(S[k]); if (t && t.includes('"data:')) t = JSON.stringify(S[k], pictures); if (t === undefined) continue; h[d][0] = mix(mix(h[d][0], k), t); h[d][1] += t.length; } catch { odd[d] = `?${Math.random()}`; }
  }
  return Object.fromEntries(NAMES.map(d => [d, odd[d] || h[d].join('.')]));
}
/** Departments whose fingerprint moved. */
export const moved = (was, now) => NAMES.filter(d => was?.[d] !== now[d]);

/**
 * @param o { S(), tell(departments), working(): is a workout open now, later(fn, ms), stop(id), now() }
 * tellNow(name)  a department with its own store changed (Cycle)
 * saved()  call after every save: a burst of saves is one announcement, and nothing is lost while one is being heard
 * last()   { at, moved, n }: for the Twin's check that everyone has heard the newest information
 */
export function makeAnnouncer(o) {
  const later = o.later || ((f, ms) => setTimeout(f, ms)), stop = o.stop || (id => clearTimeout(id)), now = o.now || Date.now;
  let base = fingerprint(o.S()), timer = null, busy = false, again = false, since = 0, extra = [], last = { at: 0, moved: [], n: 0 }, recent = [];
  // [J] both: a burst of saves is one announcement but never waits more than 3 seconds; five in ten seconds is a loop, so slow down rather than stop.
  const wait = () => { recent = recent.filter(t => now() - t < 10e3); return recent.length >= 5 ? 10e3 : Math.max(0, Math.min(800, since + 3000 - now())); };
  async function run() {
    timer = null; if (busy) { again = true; return; }
    since = 0; const fp = fingerprint(o.S()), was = base; let m = moved(base, fp);
    if (o.working?.()) m = m.filter(d => SAFETY.includes(d)); // her own sets do not reshuffle a workout she is in; they are announced when it ends
    const names = [...m, ...extra]; if (!names.length) return; const asked = extra; extra = [];
    for (const d of m) base = { ...base, [d]: fp[d] };
    busy = true; recent.push(now()); last = { at: now(), moved: names, n: last.n + 1 };
    // Not heard: the change is still news, so the next save (any save) announces it again.
    try { await o.tell(names); } catch (e) { console.warn('announce', e); for (const d of m) base = { ...base, [d]: was[d] }; extra = [...new Set([...asked, ...extra])]; } finally { busy = false; }
    if (again) { again = false; saved(); }
  }
  function saved() { if (!since) since = now(); if (timer != null) stop(timer); timer = later(run, wait()); }
  /** For a department that keeps its own store and says itself that it changed (Cycle). */
  function tellNow(dept) { if (!extra.includes(dept)) extra.push(dept); if (timer != null) stop(timer); return run(); }
  return { saved, tellNow, last: () => last };
}
