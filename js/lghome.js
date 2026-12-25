// Longevity's starting point (15 Dec 2026, launch brief §06): one next step, at most two changes, then the records.
// Pure; js/longevity-ui.js draws it, tests/lghome.test.mjs checks it.
// Wording rules (as js/biology.js and js/lgnext.js): the person's own readings and dates only. No health score, no
// age estimate, no "better" or "worse", no cause, no diagnosis. Arrows show direction only.
import { nextStep, RECHECK } from './lgnext.js';
import { ago } from './biology.js';
import { GUT_FLAGS } from './gut.js';
import { openUrgent } from './senses.js'; // 25 Dec 2026: also a Yes taken back to blank (a blank is not a No)
const sensesUrgency = (_, S) => openUrgent(S);
import { cycleRowShown } from './cycle/visibility.js';

const DAY = 864e5;
// A change older than this is history, not "what changed". [J] our judgement, for a clinician to review.
export const FRESH_DAYS = 120;
// How long "Not now" hides a step. [J] our judgement. A reading worth a look (safety) can't be put off.
export const DEFER_DAYS = 3;

const date = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const WHY = {
  look: 'A reading is outside its range, so it comes first. Your doctor decides what it means.',
  start: 'You have not done this check yet.',
  due: 'It is past its usual re-check time.',
};

/**
 * "Your next step": one reason, one action, and "Not now" unless it is a reading worth a look.
 * A new account (no check done) gets one start that needs only the phone: no watch, no blood test.
 * Nothing due: "You're up to date", with the date the next check falls due when one is known.
 * deferred: { [id]: until } from S.longevity.deferred.
 * S (19 Dec 2026, journey brief checks 16-17): with the app state, a saved urgent eye or ear answer (js/senses.js
 * urgency, the reviewed rule and wording) is the next step before anything else, and it has no "Not now". It is read
 * from the saved answers every time, so it survives a reload and goes away only when that answer is changed.
 */
export function startHere(tiles = [], { now = Date.now(), deferred = {}, recheck = RECHECK, S = null } = {}) {
  const u = S ? sensesUrgency(S.senses?.answers || {}, S) : { items: [] };
  // The existing urgent route, first and without deferral. The reviewed heading only: no symptom detail on this card.
  if (u.items.length) return { kind: 'look', id: 'senses', go: 'senses', line: u.items[0].head,
    why: 'From your saved answer in Mouth, eyes and ears. It stays first until you change that answer.', cta: 'Open', defer: false, urgent: u.level };
  const live = tiles.filter(t => t && !t.soon && !t.info && t.go); // info rows (Genes guide) are never a step
  if (!live.length) return null;
  const put = id => (+deferred[id] || 0) > now;
  if (!live.some(t => t.at)) {
    // Phone-only checks first (fitness age, then the pulse); "Not now" moves to the next one, and after those the
    // page simply waits: no nagging, any check can still be opened from the records below.
    const phone = ['fitage', 'heart'].map(id => live.find(t => t.id === id)).filter(Boolean).filter(t => !put(t.id));
    const first = phone[0];
    if (!first) return { kind: 'none', id: null, go: null, line: 'Start any check below whenever you like.', why: '', cta: null, defer: false, nextAt: null };
    return { kind: 'start', id: first.id, go: first.go, line: `You haven't done your ${String(first.title).toLowerCase()} check yet.`,
      why: 'It needs only your phone: no watch and no blood test.', cta: `Start ${first.title}`, defer: true };
  }
  const ns = nextStep(live.filter(t => t.look || !put(t.id)), now, recheck);
  if (ns && ns.kind !== 'none') return { ...ns, why: WHY[ns.kind] || '', defer: ns.kind !== 'look' };
  // Up to date: when the next check falls due (the soonest re-check among checks already done).
  const due = live.filter(t => t.at).map(t => t.at + (recheck[t.id] ?? 30) * DAY).filter(x => x > now).sort((a, b) => a - b)[0];
  return { kind: 'none', id: null, go: null, line: "You're up to date.", why: due ? `Next check due ${date(due)}.` : '', cta: null, defer: false, nextAt: due || null };
}

/** When the eye and ear answers were last given: the last answer tap (answeredAt), else the last Save (at). Any saved
 * answer with neither date (very old data) reads "Answered", never "Not checked yet". {} when nothing is answered. */
export function sensesWhen(se) {
  const answered = Object.values(se?.answers || {}).some(v => typeof v === 'boolean');
  if (!answered) return {};
  const at = Math.max(+se.answeredAt || 0, +se.at || 0);
  return { when: at ? ago(at) : 'Answered', at: at || null };
}

/**
 * "What changed": at most two directions, newest first, each with the comparison period, how fresh it is and where the
 * readings came from. Only checks with two comparable readings (the tile's own rule: skin only in similar light) and
 * a reading inside FRESH_DAYS. With none, says what is missing so the person can carry on.
 */
export function whatChanged(tiles = [], now = Date.now()) {
  // A change runs between the two compared readings (changeAt, when the tile has other, newer activity such as a scalp
  // photo or an HRV reading), never from an unrelated newer record (19 Dec 2026, journey brief checks 20-21).
  const end = t => t.changeAt || t.at;
  const xs = tiles.filter(t => t && t.dir && end(t) && t.prevAt && now - end(t) <= FRESH_DAYS * DAY).sort((a, b) => end(b) - end(a)).slice(0, 2);
  if (!xs.length) return { items: [], missing: 'A change shows once the same check has two readings, a few weeks apart.' };
  const word = { up: 'Up', down: 'Down', same: 'About the same' };
  return { items: xs.map(t => ({ id: t.id, title: t.title, go: t.go, dir: t.dir, word: word[t.dir], value: t.value, unit: t.unit,
    period: `${date(t.prevAt)} to ${date(end(t))}`, fresh: ago(end(t), now), source: t.source || 'Your checks in the app' })), missing: null };
}

/**
 * "Your health records": the destinations as labelled rows, in a fixed order. Every Longevity destination stays
 * reachable (route map in docs/launch-brief-progress.md). Cycle only when it applies; family history follows its
 * own under-18 rule (no tile, no row). Genes has no data in the app: it never appears here as an action.
 */
export function records(tiles = [], S = {}, { cycleTracking = false } = {}) {
  const by = id => tiles.find(t => t && t.id === id);
  // Cycle follows the one visibility rule (js/cycle/visibility.js, journey brief check 19, 19 Dec 2026): a hidden
  // feature, a man or anyone under 18 gets no row. "Hide details on Home" is separate and keeps this row.
  const cycle = cycleRowShown(S, { tracking: cycleTracking });
  const row = (id, label, go, t) => ({ id, bio: t?.id || id, label, go, value: t?.value != null ? `${t.value} ${t.unit || ''}`.trim() : null, sub: t?.sub || null, when: t?.at ? ago(t.at) : 'Not checked yet', look: !!t?.look });
  const out = [
    // The Body check screen holds resting pulse and HRV, so the row says so; sleep itself is logged in the morning
    // check-in on Home (no sleep record screen yet, launch-brief-progress.md).
    row('sleep', 'Heart and recovery', 'vitals', by('heart')),
    row('bloods', 'Blood work and metabolic health', 'bloods', by('bloods')),
    ...(cycle ? [{ id: 'cycle', bio: null, label: 'Cycle', go: 'cycle', value: null, sub: 'Private to you', when: null, look: false }] : []),
    ...(by('family') ? [row('family', 'Family history', 'family', by('family'))] : []),
    row('skin', 'Skin', 'skin', by('skin')),
    row('hair', 'Hair', 'hair', by('hair')),
    ...(GUT_FLAGS.digestionView ? [row('gut', 'Gut and digestion', 'gut', by('gut'))] : []),
    row('braincheck', 'Brain and mood', 'braincheck', by('braincheck')),
    // A saved urgent eye or ear answer stays visible on the way in (QK final brief §3, 19 Dec 2026); never an all-clear.
    // 19 Dec 2026 (journey brief check 17): the row's date is when the answers were last given (sensesAnswered), not a
    // tile it never had, so a saved and flagged record is never also "Not checked yet".
    ((r, u) => (u.items.length ? { ...r, sub: u.items[0].head, look: true } : r))({ ...row('senses', 'Mouth, eyes and ears', 'senses', by('senses')), ...sensesWhen(S.senses) }, sensesUrgency(S.senses?.answers || {}, S)),
    ...(by('fitage') ? [row('fitage', 'Fitness age', 'fitage', by('fitage'))] : []),
    ...(by('body') ? [row('body', 'Body composition', 'bodycomp', by('body'))] : []),
  ];
  return out;
}
