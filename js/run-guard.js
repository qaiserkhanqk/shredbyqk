// The run plan reads what the gym plan reads (audit 02 fix 9/11, 23 Dec 2026). Before this file the stand-alone run plan
// was a fixed calendar: it ignored a paused rehab programme, a sore leg, the day's check-in, Ramadan and the heat.
// Pure: no DOM, storage or clock. Tested in tests/run-guard.test.mjs.
//
// What it does to TODAY's run, most serious first. A hold and a work-around act at once (they only remove). Everything
// else is an OFFER in words: the plan's sessions are not rewritten, the person decides (QK, 22 Dec 2026: a poor
// check-in offers a lighter session, it does not force one). Every line is [J] coaching judgement unless it says
// otherwise, and is listed in docs/clinical-review/training-rehab.md. None of it predicts injury.

const LEG = ['knee', 'ankle', 'shin', 'calf', 'hamstring', 'groin', 'hip'];
const NAME = { knee: 'knee', ankle: 'ankle or foot', shin: 'shin', calf: 'calf', hamstring: 'hamstring', groin: 'groin', hip: 'hip' };
export const RUN_SWAP = 'a bike, a swim or a walk at the same easy effort';

/**
 * @param ctx { gate: js/activity-gate.js result | null, areas: string[] (js/train-guard.js painAreas),
 *              guards: js/train-guard.js conditionGuards result | null, level: 'go'|'adjust'|'recover'|null,
 *              rehabLight: 'green'|'amber'|'red'|null, ramadan: boolean, heat: 'outdoor'|'hot'|'extreme'|null }
 * @param items today's plan items from js/running.js runningDay (may be empty)
 * @returns { hold, swap, easy, lines: string[], tone: 'stop'|'swap'|'offer'|'' }
 *   hold  no run today
 *   swap  the run is swapped for low-impact cardio
 *   (a run she does anyway can still be logged: the log stays honest)
 *   easy  the hard part is offered as easy
 */
export function runAdjust(ctx = {}, items = []) {
  const runs = (items || []).filter(x => x.kind === 'run'), hard = runs.some(x => x.band && x.band !== 'easy' && x.type !== 'long'), lines = [];
  const g = ctx.gate;
  if (g && g.exercise === false && !['rest', 'recover'].includes(g.reason)) return { hold: true, swap: false, easy: false, tone: 'stop', lines: [g.text || 'No run today.'] };
  const sore = (ctx.areas || []).filter(a => LEG.includes(a)), avoidRun = !!ctx.guards?.active?.some(id => id === 'joint-replacement.low-impact');
  if (sore.length || avoidRun) {
    return { hold: false, swap: true, easy: false, tone: 'swap', lines: [sore.length
      ? `Your plan is working around your ${sore.map(a => NAME[a]).slice(0, 2).join(' and ')}, so today's run becomes ${RUN_SWAP}. Running comes back when that area is clear.`
      : `With a replaced joint the app leaves running out: ${RUN_SWAP} instead. Your surgeon decides what you can go back to.`] };
  }
  let easy = false;
  if (ctx.guards?.active?.includes('pregnancy.safer') || ctx.guards?.active?.includes('postpartum.safer') || ctx.guards?.active?.includes('bp-heart.no-max')) { easy = hard; if (hard) lines.push('Keep today at an easy, talking pace: no all-out efforts for now.'); }
  if (ctx.rehabLight === 'red') { easy = easy || hard; lines.push('Your rehab pain went over its limit last time. An easier, shorter run is the better choice today.'); }
  if (ctx.level === 'recover') { easy = easy || hard; lines.push(runs.length ? 'Your check-in says recover. You could swap today for 20 to 30 easy minutes, or rest.' : ''); }
  else if (ctx.level === 'adjust' && hard) { easy = true; lines.push('Your check-in says go lighter. You could run today\'s session at easy pace and keep the hard one for later this week.'); }
  if (ctx.heat === 'extreme') { easy = easy || hard; lines.push('Extreme heat: run indoors or before sunrise, and skip the hard part today.'); }
  else if (ctx.heat === 'hot' && runs.length) lines.push('Hot outside: run early or indoors, by effort, not pace.');
  if (ctx.ramadan && runs.length) lines.push(hard ? 'Ramadan: keep fasted runs easy and short. Hard sessions fit better after iftar.' : 'Ramadan: an easy run shortly before iftar, or after it, is easiest to fuel.');
  if (ctx.guards?.active?.includes('diabetes.hypo-aware') && runs.length) lines.push('Keep fast sugar with you on the run.');
  const out = lines.filter(Boolean);
  return { hold: false, swap: false, easy, tone: out.length ? 'offer' : '', lines: out.slice(0, 3) };
}
