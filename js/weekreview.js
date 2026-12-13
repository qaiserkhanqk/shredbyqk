// The weekly review (QK intelligence brief, area 21): readable in under a minute. Four short lines: what changed,
// what helped, what is uncertain, and one optional next step. Built only from what the app already holds; when the
// data cannot support a line, the line says so instead of guessing. Pure; tested by tests/weekreview.test.mjs.
//   • "What helped" only names something the person actually did and kept (a lighter day they did not undo, sessions
//     done after a short-on-time choice). Never a cause it cannot show.
//   • The next step is optional and singular. No step at all is a valid answer ("keep the same week").
//   • At most 110 words in total (about 30 seconds at a normal reading speed).
const DAY = 864e5;
export const MAX_WORDS = 110;
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const real = (S, from, to) => [...(S.sessions || []).filter(s => !s.demo), ...(S.classes || []), ...(S.checkins || [])].filter(s => s && s.at >= from && s.at < to);
const days = list => new Set(list.map(s => dk(s.at))).size;
export const words = t => String(t).trim().split(/\s+/).filter(Boolean).length;

/** Weekly weight change from weigh-ins in the last 21 days, or null when there are too few to say. */
function weightPerWeek(points, now) {
  const p = (points || []).filter(x => x.kg > 0 && x.at > now - 21 * DAY && x.at <= now).sort((a, b) => a.at - b.at);
  if (p.length < 3 || p[p.length - 1].at - p[0].at < 10 * DAY) return null;
  const xs = p.map(x => x.at / (7 * DAY)), ys = p.map(x => x.kg), mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  return xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
}

/**
 * @param S app state; o = { now, weights: [{at, kg}], planned: sessions planned per week }
 * @returns { changed, helped, uncertain, next, text, words }
 */
export function review(S = {}, o = {}) {
  const now = o.now ?? Date.now(), from = now - 7 * DAY, prevFrom = now - 14 * DAY;
  const tw = days(real(S, from, now)), lw = days(real(S, prevFrom, from)), planned = Math.max(0, +o.planned || 0);
  const bdays = Object.entries(S.dayBrain?.days || {}).filter(([k]) => k >= dk(from) && k <= dk(now));
  const adj = bdays.filter(([, d]) => Object.keys(d.set || {}).length), kept = adj.filter(([, d]) => Object.keys(d.set).some(s => !d.undone?.[s]));
  const short = (S.firstChoices || []).filter(c => c.at >= from && c.mins && c.mins <= 20).length;
  const wpw = weightPerWeek(o.weights, now), sleeps = (S.mindLog || []).filter(m => m.at >= from && m.sleep != null).length;

  const changed = [`${tw} training day${tw === 1 ? '' : 's'} this week${lw || tw ? ` (${lw} the week before)` : ''}${planned ? `, ${planned} planned` : ''}.`,
    adj.length ? `The plan was adjusted on ${adj.length} day${adj.length === 1 ? '' : 's'}.` : '',
    wpw != null ? `Weight ${Math.abs(wpw) < 0.1 ? 'held steady' : `${wpw > 0 ? 'rose' : 'fell'} about ${Math.abs(Math.round(wpw * 10) / 10)} kg a week`}.` : ''].filter(Boolean).join(' ');

  const helpedBits = [kept.length ? `You kept ${kept.length} of ${adj.length} adjusted day${adj.length === 1 ? '' : 's'}.` : '',
    short && tw ? `Short sessions still counted: you chose 20 minutes or less ${short === 1 ? 'once' : `${short} times`}.` : ''].filter(Boolean);
  const helped = helpedBits.join(' ') || 'Not enough this week to say what helped.';

  const gaps = [wpw == null && /lose|gain|recomp/.test(S.profile?.goal || '') ? 'weight (fewer than 3 weigh-ins over 10 days)' : '',
    sleeps < 3 ? 'sleep (logged on fewer than 3 nights)' : '', !tw && !lw ? 'training (nothing logged for two weeks)' : ''].filter(Boolean);
  const uncertain = gaps.length ? `Not sure yet about ${gaps.join(' and ')}.` : 'Nothing important is missing.';

  let next = 'Nothing to change: keep the same week.';
  // Below the healthy range for their height: point to a doctor, never "nothing to change" (compliance review, 2026-12-12).
  let doctor = '';
  { const w = +S.profile?.weightKg, h = +S.profile?.heightCm / 100; if (w && h && !(+S.profile?.age < 18) && w / (h * h) < 18.5) doctor = 'Your weight is below the healthy range for your height. Please talk to your doctor before changing anything else.'; }
  // Under 18 the adult cut-off does not apply; a steady fall is enough to point to a parent and a doctor.
  if (+S.profile?.age < 18 && wpw != null && wpw <= -0.25) doctor = 'Your weight has been going down. Please tell a parent and check with your doctor before changing anything else.';
  if (S.dayBrain?.days?.[dk(now)]?.ill || (S.profile?.pregnant && !S.profile?.pregnancyCleared)) next = 'Nothing to add this week. Rest and recovery come first.';
  else if (planned && tw < planned) { const d = new Date(now + DAY); next = `Optional: one short session on ${WD[d.getDay()]}, even 10 minutes.`; }
  else if (gaps[0]?.startsWith('weight')) next = 'Optional: weigh in on two mornings this week, same time, after the toilet.';
  else if (gaps.some(g => g.startsWith('sleep'))) next = 'Optional: tap how you slept on three mornings.';
  if (doctor) next = doctor; // a doctor prompt is never replaced by an optional tip

  const text = [`What changed: ${changed}`, `What helped: ${helped}`, `Uncertain: ${uncertain}`, `Next: ${next}`].join('\n');
  return { changed, helped, uncertain, next, text, words: words(text) };
}
