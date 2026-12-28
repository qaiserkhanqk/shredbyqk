// Athlete Combine: what happens after a test (QK, 2026-12-10: "reactive hops recorded but didn't ask to add the
// exercise… explain the flow to me"). Every test now ends the same way:
//   result → what it means (plain English, guide band for the position) → "Add to my programme" with the exercises
//   the limiter logic picks (combine.js LIMITER_WORK) and exactly what will change → the athlete confirms → done.
// Also: filming tips shown before a jump is recorded, and a plausibility check so an implausibly low jump (a missed
// take-off or landing, e.g. 6.7 cm saved for a 92 kg adult) asks for a re-test instead of being saved silently.
// Pure (no DOM): unit tested in tests/combine-flow.test.mjs. Whole flow in plain English: docs/combine-flow.md.
import { QUALITIES, TESTS, LIMITER_WORK, profile, scoreTest, bandName } from './combine.js';

/** The 3-step line at the top of the Combine screen. */
export const HOW_IT_WORKS = [
  'Do a test: film it with your phone, or type in a result.',
  'See what it means: your result against guide bands for your position, and your #1 limiter.',
  'Choose: add the matching exercises to your programme, or keep it as it is. Nothing changes unless you say yes.',
];

/** Filming tips shown before a jump test is recorded (and inside its card). side: 'L' | 'R' for the single-leg hop. */
export function filmTips(test, side = null) {
  const leg = side === 'R' ? 'right' : side === 'L' ? 'left' : 'chosen';
  return [
    'Phone propped upright on the floor or a low step (about knee height), 2–3 metres away.',
    'Your whole body in the picture the whole time, feet included. If your feet touch the edge, step back.',
    test === 'slHop' ? `Hop on your ${leg} leg, hands on hips. Side-on with that leg nearest the phone is best; facing the phone also works.` : 'Side-on to the phone is best; facing it also works.',
    'Ordinary clothes are fine. Trousers that leave your ankles visible, and good light, help the camera find your feet.',
    test === 'hops' ? 'Stand still for a second, then 10 quick hops without stopping.' : 'Stand still for a second before each jump, then jump straight up and land on the same spot.',
    'The back camera at 60 fps, or a slow-motion video you upload, gives a more precise result. 30 fps still works, less precisely.',
  ];
}

/**
 * Is a jump height believable? A countermovement jump under about 12 cm (a single-leg jump under about 4 cm) is far
 * below what adults who can jump usually reach, so it's far more likely a missed take-off or landing than a real jump.
 * Under-16s and unknown ages are not judged. Returns null if fine, else a plain-English message.
 */
export const PLAUSIBLE_MIN_CM = { cmj: 12, slHop: 4 };
export function jumpCheck(test, cm, { age = null } = {}) {
  const min = PLAUSIBLE_MIN_CM[test];
  if (!min || !(cm >= 0) || !(+age >= 16) || cm >= min) return null;
  const kind = test === 'slHop' ? 'single-leg jump' : 'jump';
  return `${cm.toFixed(1)} cm is ${+age < 18 ? `a very low reading for a ${kind}` : `much lower than an adult ${kind} usually reads`}, so the camera probably missed the take-off or the landing. It hasn't been saved. Please re-test: feet in view the whole time, hands on hips, jump as high as you can.`;
}

const names = (ids, lib) => ids.map(id => lib?.[id]?.name || id);
const listOf = a => a.length <= 1 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;

/**
 * What a result means and what can be added to the programme.
 * @param c the combine state; @param testId; @param lib exercise library (names); @param applied the focus in use
 * @returns { quality, score, band, meaning, limiterLine, offer: { kind, quality, name, cat, ex, exNames, change } | null }
 *   kind: 'limiter' (work for the new #1 limiter), 'extra' (work for this quality alongside), 'have' (already in it),
 *   'none' (strong result: nothing to add).
 */
export function nextStep(c, testId, lib = {}, applied = c?.focusApplied) {
  const t = TESTS[testId]; if (!t) return null;
  const q = t.quality, Q = QUALITIES[q], p = profile(c);
  const row = p.qualities.find(x => x.test === testId), value = row?.value, score = p.youth ? null : row?.score ?? (value != null ? scoreTest(testId, value, c.sex) : null); // 26 Dec 2026 (audit M12): under 18 there is no adult score, here or anywhere
  const band = score == null ? null : bandName(score);
  const meaning = p.youth ? `${Q.name}: compared with your own last test, not adult bands (under 18).`
    : band ? `${Q.name}: ${band.toLowerCase()} against the provisional guide band for your position. ${Q.why}`
    : `${Q.name}: recorded. ${Q.why}`;
  const lim = p.limiter, limQ = lim?.quality;
  const limiterLine = lim ? `Your #1 limiter right now: ${QUALITIES[limQ].name.toLowerCase()}${lim.self ? ' (from your own rating)' : ''}.` : '';
  const work = LIMITER_WORK[q];
  const inUse = (applied?.limiter?.name === Q.name) || (applied?.extra || []).some(x => x.quality === q);
  let kind;
  if (!work || p.youth) kind = null;
  else if (inUse) kind = 'have';
  else if (limQ === q) kind = 'limiter';
  else if (score != null && score >= 70) kind = 'none';
  else kind = 'extra';
  if (!kind) return { quality: q, score, band, meaning, limiterLine, offer: null };
  const exNames = names(work.ex, lib);
  const change = kind === 'limiter'
    ? `Each gym session of your programme will start with ${listOf(exNames)}, for your #1 limiter. The rest of each session stays the same.`
    : `${listOf(exNames)} will be added near the start of each gym session. The rest of each session stays the same, and you can remove it here any time.`;
  return { quality: q, score, band, meaning, limiterLine, offer: { kind, quality: q, name: Q.name, cat: work.cat, ex: work.ex, exNames, change } };
}

/** The focus after the athlete says yes to an offer. focusNow: the limiter/fixes focus the tests point to now. */
export function applyOffer(applied, offer, focusNow) {
  const extra = (applied?.extra || []).filter(x => x.quality !== offer.quality);
  if (offer.kind === 'limiter') return { ...(focusNow || { limiter: null, fixes: [] }), extra: extra.length ? extra : undefined };
  return { limiter: applied?.limiter ?? focusNow?.limiter ?? null, fixes: applied?.fixes ?? focusNow?.fixes ?? [], extra: [...extra, { quality: offer.quality, name: offer.name, cat: offer.cat, ex: offer.ex }] };
}
/** Remove one quality's added work. */
export function removeExtra(applied, quality) {
  if (!applied) return applied;
  const extra = (applied.extra || []).filter(x => x.quality !== quality);
  return { ...applied, extra: extra.length ? extra : undefined };
}
