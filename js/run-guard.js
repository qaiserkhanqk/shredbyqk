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

// 26 Dec 2026 (launch audit M01): a "no running" limit takes out EVERY run (easy, long and hard), on every day of the
// plan, not only today's hard one. js/train-guard.js conditionGuards decides it (noRun); it lifts only when that does,
// so a fresh, matching approval brings the saved plan back as it was. Nothing is deleted from the plan.
export const UNCHECKED_RUN = 'Today\'s safety check could not be read, so no run is offered yet. Logging and your history are open. Close and reopen the app.';
export function runBan(guards) {
  const A = guards?.active || [];
  if (A.includes('stage.care-limit')) return { id: 'care', line: 'Your care team has limited your activity, so the app leaves running out. Follow what they told you.' };
  if (A.includes('joint-replacement.low-impact')) return { id: 'joint', line: `With a replaced joint the app leaves running out: ${RUN_SWAP} instead. Your surgeon decides what you can go back to.` };
  if (guards?.noRun) return { id: 'postpartum', line: 'After a birth the app leaves running out. It comes back when your care team has approved it and your readiness check is clear.' };
  return null;
}
/** Why no run may start now: a hard stop, a check that could not be read, or a "no running" limit. '' when it may. */
export function runStop(ctx = {}) {
  if (ctx.gate === null || ctx.guards === null) return UNCHECKED_RUN;
  if (ctx.gate && ctx.gate.exercise === false && !['rest', 'recover', 'pause', 'finished'].includes(ctx.gate.reason)) return ctx.gate.text || 'No run today.';
  if (ctx.painDue) return `A few safety questions about your ${String(ctx.painDue.area).toLowerCase()} come first. Open Home to answer them.`; // 27 Dec 2026: js/pain-check.js
  return runBan(ctx.guards)?.line || '';
}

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
  if (g === null || ctx.guards === null) return { hold: true, swap: false, easy: false, tone: 'stop', lines: [UNCHECKED_RUN] }; // asked and not answered: never read as "clear"
  if (g && g.exercise === false && !['rest', 'recover'].includes(g.reason)) return { hold: true, swap: false, easy: false, tone: 'stop', lines: [g.text || 'No run today.'] };
  const sore = (ctx.areas || []).filter(a => LEG.includes(a));
  const ban = runBan(ctx.guards);
  if (ban) return { hold: false, swap: true, ban: ban.id, easy: false, tone: 'swap', lines: [ban.line] };
  if (sore.length) {
    return { hold: false, swap: true, easy: false, tone: 'swap', lines: [`Your plan is working around your ${sore.map(a => NAME[a]).slice(0, 2).join(' and ')}, so today's run becomes ${RUN_SWAP}. Running comes back when that area is clear.`] };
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
