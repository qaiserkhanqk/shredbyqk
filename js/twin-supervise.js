// The Twin as supervisor (QK, 29 Dec 2026: "a supervisor that checks that if everything is running properly, and if
// every department is communicating properly… and if the plan is being run properly").
// It checks; it never writes a plan and adds no rule. Pure: no storage, clock or DOM. Tests: tests/twin-supervise.test.mjs.
//
// Why "followed" matters most: on 29 Dec "No hard intervals today" was decided and shown on Home, and the run plan never
// heard of it. Every department had answered; one page had simply not done what was decided. So each page that acts
// reports what it shows now, and that is compared with the decision.
import { DEPTS, PRIVATE_DEPTS } from './dept-verdicts.js';

const CAUTIOUS = ['see-doctor', 'hold', 'ease'];
/**
 * @param o.verdicts  js/dept-verdicts.js verdicts().list
 * @param o.rev       the newest announcement (js/announce.js last().n)
 * @param o.want      today's decision: { hold, load, setDelta, noIncrease } (js/brain-today.js planAdjust) or null
 * @param o.flags     js/brain-hooks.js todayHooks()
 * @param o.allow     private departments she allowed (js/twin-consent.js permission().results): only these are expected to answer
 * @param o.shown     what each page shows now: { training: { open, load, setDelta, own }, running: { hard, easy, stopped }, food: { over }, sleep: { earlier } }
 *                    food and sleep are what the open page last drew; a page that is not open is left out (it draws afresh when opened); one that could not be read is null
 * @param o.week      js/motivate.js weekStatus() or null
 * @returns { ok, asked: [departments to ask again], found: [{ check, dept }], clash: null | { careful, raise }, plan }
 */
export function supervise({ verdicts = [], rev = 0, allow = {}, want = null, flags = null, shown = {}, week = null } = {}) {
  const found = [], add = (check, dept) => { if (!found.some(f => f.check === check && f.dept === dept)) found.push({ check, dept }); };
  for (const dept of [...DEPTS, ...PRIVATE_DEPTS.filter(x => allow?.[x] === true)]) { const v = verdicts.find(x => x.dept === dept); if (!v) add('silent', dept); else if (v.rev !== rev) add('old-answer', dept); }
  for (const p of Object.keys(shown)) if (shown[p] === null) add('cannot-read', p); // unread is never "fine"
  const t = shown.training, r = shown.running, f = shown.food, s = shown.sleep;
  if (t) {
    if (want?.hold && t.open) add('not-followed', 'training');
    // Lighter than asked is fine: another reason counts too. A weight she set herself is hers (a hold still counts above).
    if (want && !want.hold && !t.own && ((want.load < 1 && !(t.load <= want.load + 1e-9)) || (want.setDelta < 0 && !(t.setDelta <= want.setDelta)))) add('not-followed', 'training');
    if (want?.noIncrease && t.setDelta > 0) add('not-followed', 'training');
  }
  if (r && r.hard && !r.easy && !r.stopped && (want?.hold || want?.load < 1 || flags?.training?.noHardIntervals)) add('not-followed', 'running');
  if (f && f.over && (flags?.food?.eatEnough || flags?.food?.noCaloriePressure)) add('not-followed', 'food');
  if (s && flags?.sleep?.bedEarlier && !s.earlier) add('not-followed', 'sleep');
  // One says ease, another says more: the careful one stands. The decision already does this; here it is checked.
  const careful = verdicts.filter(v => CAUTIOUS.includes(v.result)).map(v => v.dept), raise = verdicts.filter(v => v.result === 'raise').map(v => v.dept);
  const clash = careful.length && raise.length ? { careful, raise } : null;
  // Only when more work is really on the page: with training closed, or no set added, the careful one already stood.
  if (clash && (!t || (t.open && t.setDelta > 0))) for (const dept of raise) add('raised-on-a-careful-day', dept);
  return { ok: !found.length, asked: [...new Set(found.map(x => x.dept))], found, clash, plan: week ? { state: week.state, done: week.done, target: week.target } : null };
}

/** Run the check after each announcement. A fault is put to the departments once more, then kept as found: no loop.
 *  look(): the facts for supervise(); again(): decide and draw once more. The result stays in memory: not saved or sent. */
export function makeSupervisor({ look, again }) {
  let last = null;
  return {
    async check() { let r = supervise(look()); if (!r.ok) { try { await again(r.asked); } catch (e) { console.warn('twin', e); } r = { ...supervise(look()), retried: true }; } if (!r.ok) console.warn('twin check', r.found.map(f => `${PRIVATE_DEPTS.includes(f.dept) ? 'private page' : f.dept}: ${f.check}`).join(', ')); return (last = r); },
    last: () => last,
    /** Her choice changed: what was worked out under the old one goes at once. */
    forget() { last = null; },
  };
}
