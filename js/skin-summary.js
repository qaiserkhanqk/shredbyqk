// Skin: one short, ranked summary (Longevity > Skin), 23 Dec 2026 (audit 04, findings 3-5 and 16).
//   What we see            visible signs in the latest usable photo, and whether each changed since a comparable photo
//   What may be contributing  from the member's own logs and answers: cycle, sleep, stress, food, sun, declared conditions
//   Try for 4 weeks        at most 3 things, cosmetic and everyday only; then a new photo in the same light
//   See a dermatologist if the standing red-flag lines, plus what the re-checks found
//   What your skin responded to  each accepted change, what the next photos showed, and a way to take it out
//
// Rules
//  - Visible signs only. A photo is read with hand-set pixel rules, with no trained model: nothing here names a
//    condition, and "may" never becomes "is". Unknown stays unknown and is listed, never treated as bad.
//  - No medicine is suggested (js/skin-rules.js). Blood results and declared conditions lead to "ask your doctor" only.
//  - Learning is small, explained and reversible: one accepted change at a time (js/skinroutine.js), reviewed after
//    about 5 weeks against a new photo, and each has Undo. It never overrides pregnancy, prescription or condition holds.
//  - Cut-offs here are OUR JUDGEMENT [J] unless a source is given; they are listed in docs/clinical-review/skin-hair.md.
// Pure (no DOM, no storage). Tested by tests/skin-summary.test.mjs.
import { summary as seen, trend, SIGNS } from './skincheck.js';
import { usable, review, RED_FLAGS, ZONE_RULES } from './skinroutine.js';
import { SRC } from './beauty/focus.js';
import { HELD_RULE, HELD_REVIEW } from './skinheld.js';

const DAY = 864e5;
export const RECHECK_DAYS = 28;   // [J] "try for 4 weeks", then a new photo. No study sets this interval for a phone photo.
export const MAX = Object.freeze({ see: 3, may: 3, try: 3, doctor: 3 }); // [J] short on purpose
export const NOT_DIAGNOSIS = 'From a phone photo and your own answers. Visible signs only: not a diagnosis.';
const fmt = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const SIGN_OF = Object.freeze({ breakouts: ['breakouts', 'pores'], pigment: ['tone', 'spots'], tired: ['underEye', 'tone'], red: ['redness'], oil: ['shine'] });

/** Candidate "may be contributing" lines. weight is our judgement [J]; rank adds 3 when the line matches a sign seen. */
const MAY = [
  { id: 'cycle', group: 'breakouts', weight: 5, basis: 'R', source: SRC.cycleSkin, when: i => i.cycle && Number.isFinite(i.cycle.daysToNext) && i.cycle.daysToNext >= 0 && i.cycle.daysToNext <= 7,
    text: 'The week before your period: many women notice more spots then.' },
  { id: 'sleep', group: 'tired', weight: 4, basis: 'R', source: SRC.sleepSkin, when: i => i.sleepPoor === true,
    text: 'A short or poor night: faces look more tired and darker under the eyes after lost sleep.' },
  { id: 'stress', group: 'breakouts', weight: 4, basis: 'R', source: SRC.stressSkin, when: i => i.stress === 'run' || i.stress === 'high',
    text: 'A demanding stretch: in one study, spots were worse around exams.' },
  { id: 'sun', group: 'pigment', weight: 4, basis: 'R', source: `${SRC.sunscreen}; ${SRC.uvBands}`, when: i => i.uv != null && i.uv >= 6,
    text: 'Strong sun today: sun is the main everyday driver of uneven tone and dark marks.' },
  { id: 'gl', group: 'breakouts', weight: 3, basis: 'R', source: SRC.gl, when: i => i.glycaemicHigh === true,
    text: 'More sweet and refined food than your usual: in a 12-week trial, a lower-sugar diet went with fewer spots.' },
  { id: 'dairy', group: 'breakouts', weight: 2, basis: 'R', source: SRC.dairy, when: i => i.dairyHigh === true,
    text: 'More dairy than your usual: studies link milk with spots in some people, but cannot show cause.' },
  { id: 'water', group: null, weight: 0, basis: 'R', source: SRC.water, when: i => i.waterLow === true,
    text: 'Less water than your usual yesterday. Evidence that water changes skin is weak.' },
];
const TRY_FOR = Object.freeze({
  cycle: 'Keep your routine steady the week before your period. No new products that week.',
  sleep: 'Two earlier nights this week.',
  stress: 'Keep to your usual routine. Do not add products to make up for a hard week.',
  sun: 'Shade and a hat around midday, as well as sunscreen.',
  gl: 'Swap one sweet drink or white-flour item a day.',
  dairy: 'Note the days you have a lot of milk, and see whether your own records show a pattern.',
});

/**
 * @param o { checks, inputs (js/beauty/focus.js gather() plus { cycle }), answers (routine answers or null),
 *            routine (buildRoutine() output or null), flags (Set, js/health-profile.js), minor, adjust: [adjustments], now }
 */
export function skinSummary({ checks = [], inputs = {}, answers = null, routine = null, flags = new Set(), minor = false, adjust = [], now = Date.now() } = {}) {
  const xs = usable(checks), latest = xs[xs.length - 1] || null, i = inputs || {};
  // What we see
  const tr = latest ? trend(checks) : null, changeOf = Object.fromEntries((tr?.rows || []).map(r => [r.id, r.word]));
  const see = latest ? seen(latest.zones).filter(s => s.id).slice(0, MAX.see).map(s => ({ id: s.id, text: s.text, change: changeOf[s.id] || null })) : [];
  const seenIds = new Set(see.map(s => s.id)), concerns = new Set((answers?.concerns || []).filter(c => c !== 'none'));
  const matches = group => !!group && ((SIGN_OF[group] || []).some(id => seenIds.has(id)) || (group === 'breakouts' && concerns.has('breakouts')) || (group === 'pigment' && concerns.has('pigment')));
  // What may be contributing
  const may = MAY.filter(m => m.when(i)).map(m => ({ id: m.id, text: m.text, basis: m.basis, source: m.source, rank: m.weight + (matches(m.group) ? 3 : 0) }))
    .sort((a, b) => b.rank - a.rank).slice(0, MAX.may).map(({ rank, ...m }) => m);
  const unknown = [];
  if (i.sleepPoor == null) unknown.push('sleep');
  if (i.stress == null) unknown.push('stress');
  if (i.glycaemicHigh == null) unknown.push('food');
  if (i.uv == null) unknown.push('sun');
  if (i.cycle === null) unknown.push('cycle');
  // Try for 4 weeks: sunscreen first, then the routine's first treatment step, then one everyday change.
  const tries = [{ id: 'spf', text: 'Sunscreen every morning (SPF 30 or higher).', basis: 'R', source: SRC.sunscreen }];
  const treat = routine ? [...(routine.am || []), ...(routine.pm || [])].find(s => s.slot === 'treat' || s.id === 'retinoid' || s.id === 'bha' || s.id === 'aha') : null;
  if (routine && treat) tries.push({ id: 'routine', text: `Your routine as written, including ${treat.short || treat.title}. One new product at a time.`, basis: 'J', source: SRC.judgement });
  else if (routine) tries.push({ id: 'routine', text: 'Your routine as written: cleanse, moisturise, sunscreen.', basis: 'J', source: SRC.judgement });
  else tries.push({ id: 'build', text: 'Answer 5 questions to get a routine for your skin.', basis: 'J', source: SRC.judgement, go: 'skinroutine' });
  const habit = may.find(m => TRY_FOR[m.id]); if (habit) tries.push({ id: `habit-${habit.id}`, text: TRY_FOR[habit.id], basis: habit.basis, source: habit.source });
  // When to see a dermatologist: what the re-checks found first, then declared conditions, then the standing lines.
  const doctor = [], learned = [];
  for (const a of (adjust || []).filter(x => !x.undone)) {
    if (a.rule === HELD_RULE) { learned.push({ id: a.id, rule: a.rule, result: 'yours', text: `${cap(CHANGE_NAME[a.rule] || a.rule)}: ${HELD_REVIEW}`, undo: true }); continue; }
    const v = review(a, checks, now), label = ZONE_RULES.find(r => r.id === a.rule)?.label || a.rule;
    if (v?.done && v.still) { doctor.push(`${label[0].toUpperCase()}${label.slice(1)} is still showing after about 5 weeks of a change. A pharmacist or dermatologist can advise on what to try next.`);
      learned.push({ id: a.id, rule: a.rule, result: 'same', text: `${cap(CHANGE_NAME[a.rule] || a.rule)}: no visible change after about 5 weeks.`, undo: true }); }
    else if (v?.done) learned.push({ id: a.id, rule: a.rule, result: 'less', text: `${cap(CHANGE_NAME[a.rule] || a.rule)}: less ${label} showing after about 5 weeks. Kept.`, undo: true });
    else if (v?.due) learned.push({ id: a.id, rule: a.rule, result: 'due', text: `${cap(CHANGE_NAME[a.rule] || a.rule)}: time for a new photo to see what changed.`, undo: true });
    else learned.push({ id: a.id, rule: a.rule, result: 'waiting', text: `${cap(CHANGE_NAME[a.rule] || a.rule)}: checked against a new photo after ${fmt(a.recheckAt)}.`, undo: true });
  }
  if (!minor && flags.has('pmos') && (seenIds.has('breakouts') || concerns.has('breakouts'))) doctor.push('You told us about PCOS. Spots can be linked with it: your doctor can advise.');
  if (!minor && (flags.has('meds') || flags.has('thyroidMeds') || flags.has('bpMeds') || flags.has('betaBlockers'))) doctor.push('Some medicines affect the skin. Ask your pharmacist whether yours can.');
  const standing = RED_FLAGS.filter(x => !doctor.includes(x));
  const doctorTop = [...doctor, ...standing].slice(0, Math.max(MAX.doctor, doctor.length)), doctorMore = [...doctor, ...standing].slice(doctorTop.length);
  // Tracked re-checks
  const dueAt = latest ? latest.at + RECHECK_DAYS * DAY : null;
  const recheck = !latest ? { due: true, dueAt: null, count: 0, text: 'Take a first skin photo to start tracking.' }
    : now >= dueAt ? { due: true, dueAt, count: xs.length, text: `Last photo ${fmt(latest.at)}. Time for a new one, in the same spot and light.` }
      : { due: false, dueAt, count: xs.length, text: `Next photo: ${fmt(dueAt)}, in the same spot and light.` };
  const changes = (tr?.rows || []).filter(r => r.word !== 'about the same').map(r => `${r.label.toLowerCase()} ${r.word}`);
  const since = tr?.prev ? `Since ${fmt(tr.prev.at)}: ${changes.length ? changes.join('; ') : 'about the same'}.` : (tr?.note || null);
  return { empty: !latest, see, since, may, unknown, try: tries.slice(0, MAX.try), doctor: doctorTop, doctorMore, recheck, learned, footer: NOT_DIAGNOSIS };
}
const cap = s => s[0].toUpperCase() + s.slice(1);
const CHANGE_NAME = Object.freeze({ redness: 'calmer routine', tzoneOil: 'salicylic acid or niacinamide on your T-zone', pigment: 'tinted sunscreen and niacinamide' });
export const SIGN_IDS = SIGNS.map(s => s.id);
export const MAY_RULES = Object.freeze(MAY.map(({ id, text, basis, source, weight }) => ({ id, text, basis, source, weight })));
