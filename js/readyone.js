// One readiness answer a day, kept in one place: S.readiness, the Home card's "How do you feel today?" (Great / OK /
// Rough, or the detailed morning check-in). Optimise pass 2026-12-10: the workout start sheet used to ask three other
// questions (sleep, soreness, energy) and kept them in a second list, S.checkinLog, so the app had two scales and two
// stores for one thing. The start sheet now shows today's Home answer, with a Change link; the old list is moved into
// S.readiness once (migrateCheckins), keeping its details, so nothing already recorded is lost.

/** One tap → four 1–7 answers (1 = very good … 7 = very bad), as the Home card has always stored it.
 *  [J] The numbers behind Great / OK / Rough are a judgement, not measured answers and not taken from a paper (audit
 *  2026-12-22, journey finding 8). They are marked as an estimate where they are saved and are left out of trends,
 *  baselines and the weekly Recovery number (js/checkin-entry.js), so a one-tap answer steers today only. */
export const FEEL = Object.freeze({
  great: { sleepQ: 2, fatigue: 2, stress: 2, soreness: 2 },
  ok: { sleepQ: 4, fatigue: 4, stress: 3, soreness: 3 },
  rough: { sleepQ: 6, fatigue: 6, stress: 5, soreness: 6 },
});
export const FEEL_WORD = Object.freeze({ great: 'Great', ok: 'OK', rough: 'Rough' });
// The old start-sheet result (js/personal.js readiness levels) → the one-tap answer closest to it.
const LEVEL_FEEL = { rest: 'rough', easy: 'rough', normal: 'ok', ready: 'great' };

/** Today's answer from a one-tap. The four numbers are an estimate for today's plan only, marked est: true and
 *  source 'one-tap', so trends, baselines, patterns, reports and the coach summary leave them out (ChatGPT review 02C,
 *  2026-12-12). The person's actual answer is `feel`. */
export const feelEntry = (feel, at = Date.now()) => ({ at, sleepH: null, feel, source: 'one-tap', est: true, ...FEEL[feel] });
/** The hours of sleep on today's earlier entry, with where they came from, so that a later one-tap never wipes them (28 Dec 2026). */
export const keptSleep = had => (+had?.sleepH > 0 ? Object.fromEntries(['sleepH', 'sleepFrom', 'choice', 'sleepFix', 'sleepFixes'].filter(k => had[k] != null).map(k => [k, had[k]])) : {});
/** True when an entry's four numbers were not entered by the person: a one-tap answer, including ones saved before the
 *  est flag existed (a `feel` with exactly that answer's numbers and no detailed check-in). */
export function isEstimate(r) {
  if (!r) return false;
  if (r.est) return true;
  if (r.detailed || !r.feel || !FEEL[r.feel]) return false;
  const f = FEEL[r.feel];
  return ['sleepQ', 'fatigue', 'stress', 'soreness'].every(k => r[k] === f[k]);
}
/** Only answers the person actually gave (for trends, baselines, patterns, reports and the coach). */
export const measured = list => (list || []).filter(r => !isEstimate(r));

/** One old start-sheet check-in as a readiness entry. Its own answers (sleep, sore, energy, level) stay on it, so
 *  everything that read them (Muhammad's care notes, supplements, the coach's rough-day count) still can. */
export function fromCheckin(c) {
  const feel = LEVEL_FEEL[c.level] || 'ok';
  const out = { ...feelEntry(feel, c.at), from: 'workout' };
  for (const k of ['sleep', 'sore', 'energy', 'level']) if (c[k] != null) out[k] = c[k];
  return out;
}

/** Move S.checkinLog into S.readiness, once. A day with a Home answer keeps that answer and gains the old details.
 *  Returns how many days were added. Safe to call on every start. */
export function migrateCheckins(S, dayKey) {
  const log = S.checkinLog;
  if (!Array.isArray(log)) { if (log !== undefined) delete S.checkinLog; return 0; }
  S.readiness = Array.isArray(S.readiness) ? S.readiness : [];
  const byDay = new Map(S.readiness.filter(r => r?.at > 0).map(r => [dayKey(r.at), r]));
  let added = 0;
  for (const c of [...log].sort((a, b) => (a?.at || 0) - (b?.at || 0))) {
    if (!(c?.at > 0)) continue;
    const k = dayKey(c.at), have = byDay.get(k);
    if (have) { for (const f of ['sleep', 'sore', 'energy', 'level']) if (c[f] != null && have[f] == null) have[f] = c[f]; continue; }
    const e = fromCheckin(c); S.readiness.push(e); byDay.set(k, e); added++;
  }
  S.readiness.sort((a, b) => a.at - b.at);
  delete S.checkinLog;
  return added;
}

/** A rough day, by either kind of answer. */
export const isRough = r => ['rest', 'easy'].includes(r?.level) || /rough/.test(r?.feel || '');

/** Today's answer in a few words, for the start sheet: "Great", "Rough", or "Detailed check-in". */
export function feelWord(r) {
  if (!r) return null;
  if (FEEL_WORD[r.feel]) return FEEL_WORD[r.feel];
  return 'Morning check-in done';
}

/** Earlier three-tap answers (sleep, soreness, energy, all three given) for the personal readiness score
 *  (js/personal.js readiness, history option), oldest first, leaving out the day `excludeDay` (today). Only answers the
 *  person tapped count; a one-tap "Great / OK / Rough" has no three answers and is not guessed into them
 *  (14 Dec 2026 5/5 work (training)). */
export function tapHistory(list, { excludeDay = null, dayKey = null } = {}) {
  const ok = v => typeof v === 'string' && v;
  return (Array.isArray(list) ? list : []).filter(r => r?.at > 0 && ok(r.sleep) && ok(r.sore) && ok(r.energy) && !(excludeDay && dayKey && dayKey(r.at) === excludeDay))
    .sort((a, b) => a.at - b.at).map(r => ({ at: r.at, sleep: r.sleep, sore: r.sore, energy: r.energy }));
}
