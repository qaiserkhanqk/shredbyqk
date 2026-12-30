// Athlete season planner: macro (the season), meso (3–6 week blocks) and micro (this week around match day).
// Spec and sources: docs/research/athlete-periodisation-2026-11-29.md. In short:
//   season    transition → off-season (general prep → max strength) → pre-season (strength-speed → speed-strength →
//             speed) → in-season (maintain; taper before a key event)
//   blocks    each has one emphasis; the 4th week of a block is a deload (about 60% of the sets, same weight)
//   in-season never fewer than one strength session a week: once a week held strength and sprint speed for 12 weeks,
//             once a fortnight lost both (Rønnestad 2011, small study)
//   taper     cut the amount of work by about half over the last 2 weeks and keep the weights heavy (Bosquet 2007)
//   match week (football research): heavy session 4 days before, power 2 days before, a 15-minute primer the day before
// Intensity is given as reps in reserve (most athletes here have no bar-speed device).
// The athlete's own Combine result picks what the next block should be. Pure; tested by tests/periodise.test.mjs.
const DAY = 864e5, WEEK = 7 * DAY;

// dose: [sets, reps, rest seconds]; rir: reps left in the tank; plyo: ground contacts a session.
export const BLOCKS = Object.freeze({
  transition: { name: 'Transition', emphasis: 'Recover and stay active', weeks: [2, 4], days: 2, rir: 4, plyo: 0,
    dose: { strength: [2, '10-12', 90], power: [2, '5', 90], trunk: [2, '10/side', 45], protect: [2, '8', 45], condition: [1, '20 min easy', 0] }, why: 'Two to four easy weeks after the season: other sports, light lifting, no testing.' },
  gpp: { name: 'General prep', emphasis: 'Muscle, work capacity and sound movement', weeks: [3, 6], days: 3, rir: 3, plyo: 40,
    dose: { strength: [4, '8-10', 120], power: [3, '5', 90], trunk: [3, '10/side', 60], protect: [3, '8', 60], condition: [1, '20 min', 0] }, why: 'Higher reps build the muscle and tendon base that heavier blocks need.' },
  maxStrength: { name: 'Max strength', emphasis: 'Heavy lifting, long rests', weeks: [3, 6], days: 3, rir: 2, plyo: 50,
    dose: { strength: [4, '3-5', 180], power: [3, '4', 120], trunk: [3, '8/side', 60], protect: [3, '6', 60], condition: [1, '15 min', 0] }, why: 'Force first: the stronger you are, the more speed work pays back.' },
  strengthSpeed: { name: 'Strength-speed', emphasis: 'Moving heavy weights fast', weeks: [3, 4], days: 3, rir: 3, plyo: 70,
    dose: { strength: [3, '3-4', 180], power: [4, '3-5', 150], trunk: [3, '8/side', 60], protect: [2, '6', 60], condition: [1, '15 min', 0] }, why: 'Heavy but fast: loaded jumps, Olympic-lift variations, heavy sled work.' },
  speedStrength: { name: 'Speed-strength', emphasis: 'Light and explosive, jumps and throws', weeks: [3, 4], days: 2, rir: 4, plyo: 90,
    dose: { strength: [3, '3', 180], power: [4, '3', 150], trunk: [2, '8/side', 45], protect: [2, '6', 45], condition: [1, '12 min', 0] }, why: 'Rate of force development: how quickly you can produce force, not how much.' },
  speed: { name: 'Speed and agility', emphasis: 'Sprints, cuts and stops at full effort, fully rested', weeks: [2, 4], days: 2, rir: 4, plyo: 80,
    dose: { strength: [2, '3', 180], power: [3, '3', 150], trunk: [2, '8/side', 45], protect: [2, '5', 45], condition: [1, '10 min', 0] }, why: 'Acceleration, top speed, slowing down and changing direction, done fresh.' },
  maintain: { name: 'In-season', emphasis: 'Stay strong and fresh for games', weeks: [4, 40], days: 2, rir: 3, plyo: 40,
    dose: { strength: [2, '3-5', 150], power: [3, '3', 120], trunk: [2, '8/side', 45], protect: [2, '5', 45], condition: [1, '10 min', 0] }, why: 'Short, heavy sessions keep what you built. Never less than one strength session a week.' },
  // Return to play (2026-12-06): after time out with an injury, once a physio or doctor has cleared training.
  rtp: { name: 'Return to play', emphasis: 'Rebuild strength, then movement back in order', weeks: [2, 6], days: 3, rir: 4, plyo: 20,
    dose: { strength: [3, '8-10', 90], power: [2, '3', 90], trunk: [2, '8/side', 45], protect: [3, '8', 60], condition: [1, '15 min easy', 0] }, why: 'Straight running before cutting, landing before jumping, and each step only when the last one felt fine the next day.' },
  taper: { name: 'Taper', emphasis: 'Half the work, same weights', weeks: [1, 2], days: 2, rir: 3, plyo: 30,
    dose: { strength: [2, '2-3', 180], power: [2, '3', 150], trunk: [1, '8/side', 45], protect: [1, '5', 45], condition: [1, '8 min', 0] }, why: 'About half the usual amount of work, weights kept heavy, so you arrive fresh and sharp.' },
});
export const MACRO = Object.freeze({ transition: ['transition'], off: ['gpp', 'maxStrength'], pre: ['strengthSpeed', 'speedStrength', 'speed'], in: ['maintain'], peak: ['taper'], rtp: ['rtp'] });
/* Which blocks each sport uses before its season (29 Dec 2026). No study opened compares block orders by sport, so the order
   is coaching JUDGEMENT [J]; blocks shift the emphasis and always keep some heavy and some fast work, because
   single-quality blocks raised fitness but not sport results in combat and team sports [C] PMID 26573916.
   Runners and HYROX: heavy lifting with a few small jumps, no speed-strength or speed block; heavy and combined training
   improve running performance [E] 38627351, leaving the speed blocks out is [J]; HYROX has no training trial and borrows this.
   Grapplers keep max strength longer; strikers finish on speed-strength. Field, racket and cricket use the full order. */
const PRE = Object.freeze({
  marathon: ['maxStrength'], hyrox: ['maxStrength'],
  wrestling: ['maxStrength', 'strengthSpeed'], bjj: ['maxStrength', 'strengthSpeed'],
  mma: ['maxStrength', 'strengthSpeed', 'speedStrength'],
  boxing: ['strengthSpeed', 'speedStrength'], muayThai: ['strengthSpeed', 'speedStrength'], taekwondo: ['strengthSpeed', 'speedStrength'],
});
/** The blocks of a phase for a sport. novice: new to lifting, so general strength first in the off- and pre-season
 *  (weaker athletes build strength first [C] 29372481); their few low jumps stay in. */
export function blocksFor(phase, { sport, novice = false } = {}) {
  if (novice && (phase === 'off' || phase === 'pre')) return ['gpp', 'maxStrength'];
  return (phase === 'pre' && PRE[sport]) || MACRO[phase] || MACRO.off;
}
export const DELOAD = Object.freeze({ every: 4, sets: 0.6, note: 'Deload week: about 60% of the sets at the same weights. This is where the block\'s work turns into fitness.' });
const clampWeeks = (n, [lo, hi]) => Math.max(lo, Math.min(hi, n));

/**
 * The season laid out block by block.
 * @param o { phase: 'transition'|'off'|'pre'|'in', start: ms, weeks?: number (weeks available in this phase), event?: ms (key match or competition) }
 * @returns [{ block, name, emphasis, why, start, end, weeks, deloads: [week numbers], taper?: true, fitted?: true, review? }]
 * With an event, nothing is planned past it: the taper ends on the event day (13 Dec 2026 review, training.md T05: events
 * one to three weeks away got a four-week plan with the taper after the event). When the weeks left can't hold every block
 * of the phase plus a taper, the plan keeps the blocks nearest the event (the most event-specific) and marks them
 * fitted, with a note asking for a coach review. Two weeks or less: taper only (matches nextBlock).
 */
export function seasonPlan({ phase = 'off', start = Date.now(), weeks, event, sport, novice } = {}) {
  let ids = blocksFor(phase, { sport, novice });
  const hasEvent = event != null && event > start;
  const toEvent = hasEvent ? Math.floor((event - start) / WEEK) : null; // whole weeks before the event
  let total = weeks || (hasEvent ? Math.max(1, toEvent) : ids.reduce((a, id) => a + Math.round((BLOCKS[id].weeks[0] + Math.min(BLOCKS[id].weeks[1], 6)) / 2), 0));
  if (hasEvent) total = Math.max(1, Math.min(total, toEvent || 1));
  const tapers = hasEvent && phase !== 'transition' && !ids.includes('taper');
  const taperWeeks = !tapers ? 0 : total <= 2 ? total : Math.min(2, Math.max(1, Math.floor(total / 6)));
  let train = total - taperWeeks, review = null;
  if (hasEvent && train < ids.length) {
    const keep = ids.slice(ids.length - train); // the blocks nearest the event
    review = `Your event is ${total <= 1 ? 'within a week' : `in ${total} weeks`}: too close for the full ${ids.map(id => BLOCKS[id].name.toLowerCase()).join(' → ')} sequence. ${keep.length ? `This plan keeps ${keep.map(id => BLOCKS[id].name.toLowerCase()).join(', ')}, then a taper` : 'This plan is a taper only'}. Worth checking with your coach.`;
    ids = keep;
  }
  if (!ids.length) train = 0; else train = Math.max(ids.length, train);
  // Share the weeks between blocks, each kept inside its own range; any remainder goes to the last block.
  const out = []; let left = train, t = start;
  ids.forEach((id, i) => {
    const b = BLOCKS[id], after = ids.length - 1 - i; // blocks still to come each need at least one week
    const n = Math.max(1, Math.min(i === ids.length - 1 ? clampWeeks(left, [1, Math.max(b.weeks[1], left)]) : clampWeeks(Math.round(left / (ids.length - i)), b.weeks), left - after));
    const deloads = []; for (let w = DELOAD.every; w <= n; w += DELOAD.every) deloads.push(w);
    out.push({ block: id, name: b.name, emphasis: b.emphasis, why: b.why, start: t, end: t + n * WEEK, weeks: n, deloads, ...(review ? { fitted: true, review } : {}) });
    t += n * WEEK; left -= n;
  });
  if (taperWeeks) { const b = BLOCKS.taper; out.push({ block: 'taper', name: b.name, emphasis: b.emphasis, why: b.why, start: t, end: t + taperWeeks * WEEK, weeks: taperWeeks, deloads: [], taper: true, ...(review ? { fitted: true, review } : {}) }); }
  // The last block finishes on the event day itself (a part week is taken up by the taper, never planned past it).
  if (hasEvent && out.length && !weeks) out[out.length - 1].end = event;
  return out;
}
/** Where the athlete is now: { index, block, week (1-based), of, deload, done } */
export function position(plan, now = Date.now()) {
  if (!plan.length) return null;
  const i = plan.findIndex(b => now < b.end), idx = i < 0 ? plan.length - 1 : i, b = plan[idx];
  const week = Math.min(b.weeks, Math.max(1, Math.floor((now - b.start) / WEEK) + 1));
  return { index: idx, block: b.block, name: b.name, week, of: b.weeks, deload: b.deloads.includes(week), done: i < 0 };
}
/** Sets × reps for a category in a block and week (deload weeks cut the sets). */
export function dose(blockId, cat, week = 1) {
  const b = BLOCKS[blockId] || BLOCKS.maintain, d = b.dose[cat] || b.dose.strength;
  const deload = week % DELOAD.every === 0 && !['taper', 'transition'].includes(blockId);
  return [Math.max(1, Math.round(d[0] * (deload ? DELOAD.sets : 1))), d[1], d[2]];
}

/* ---------- Micro: this week around match day ---------- */
const DAYNAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const S_TXT = { A: 'Strength (heavy, short)', B: 'Power and speed (fast, low volume)', P: 'Primer: 15 minutes, a few fast reps, no fatigue', R: 'Recovery: easy movement, mobility', X: 'Match day' };
/**
 * The week's sessions. matchDays: weekdays (0–6) with a game; trainDays: the athlete's usual training weekdays.
 * No game: the block's own days. One game: heavy 4 days before, power 2 days before, primer the day before.
 * Two games: one reduced strength session at least 2 days before the next game, primers the day before each.
 * @returns [{ day: 0–6, name, kind: 'A'|'B'|'P'|'R'|'X', text, md?: 'MD-4' }] in week order from Monday
 */
export function microcycle({ matchDays = [], trainDays = [1, 3, 5], block = 'maintain' } = {}) {
  const md = [...new Set(matchDays)].sort((a, b) => a - b), out = new Map();
  const put = (day, kind, tag) => { day = ((day % 7) + 7) % 7; if (!out.has(day) || kind === 'X') out.set(day, { day, name: DAYNAMES[day], kind, text: S_TXT[kind], ...(tag ? { md: tag } : {}) }); };
  if (!md.length) { const kinds = ['A', 'B', 'A', 'B', 'A', 'B']; [...trainDays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).slice(0, BLOCKS[block]?.days || 3).forEach((d, i) => put(d, kinds[i])); }
  else {
    for (const m of md) put(m, 'X', 'MD');
    for (const m of md) put(m + 1, 'R', 'MD+1');
    if (md.length === 1) { put(md[0] - 4, 'A', 'MD-4'); put(md[0] - 2, 'B', 'MD-2'); put(md[0] - 1, 'P', 'MD-1'); }
    else {
      for (const m of md) put(m - 1, 'P', 'MD-1');
      // One strength session: the free day furthest from the next game (at least 2 days before it).
      let best = null;
      for (let d = 0; d < 7; d++) { if (out.has(d)) continue; const toNext = Math.min(...md.map(m => ((m - d) % 7 + 7) % 7 || 7)); if (toNext >= 2 && (!best || toNext > best.toNext)) best = { d, toNext }; }
      if (best) put(best.d, 'A', `MD-${best.toNext}`);
    }
  }
  return [...out.values()].sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7));
}

/* ---------- The app reads the situation: what the next block should be ---------- */
// Combine limiter categories (js/combine/): strength, power, speed, agility, engine. Readiness: 'go' | 'adjust' | 'recover'.
/**
 * @param s { phase, limiter?: 'strength'|'power'|'speed'|'agility'|'engine', readiness?, weeksToEvent?, lastBlock? }
 * @returns { block, reason }
 */
export function nextBlock({ phase = 'off', limiter, readiness, weeksToEvent, lastBlock, sport, novice } = {}) {
  const order = blocksFor(phase, { sport, novice });
  if (weeksToEvent != null && weeksToEvent <= 2 && weeksToEvent >= 0) return { block: 'taper', reason: `Your event is ${weeksToEvent <= 1 ? 'next week' : 'in 2 weeks'}: cut the work by about half and keep the weights heavy.` };
  if (readiness === 'recover') return { block: lastBlock || order[0], deload: true, reason: 'Your check-ins say you are run down: a deload week first, then carry on.' };
  if (phase === 'in') return { block: 'maintain', reason: 'In season the job is to stay strong and fresh: two short sessions, never fewer than one.' };
  if (phase === 'transition') return { block: 'transition', reason: 'Two to four easy weeks before the next build.' };
  let pick = { strength: ['maxStrength', 'Your Combine shows force is the limiter: get stronger first, and speed follows.'], engine: ['gpp', 'Your Combine shows your engine is the limiter: build work capacity first.'],
    power: ['strengthSpeed', 'Your Combine shows power is the limiter: move heavy weights fast.'], speed: ['speed', 'Your Combine shows speed is the limiter: sprint fresh, with full rests.'], agility: ['speed', 'Your Combine shows change of direction is the limiter: stops, cuts and re-acceleration.'] }[limiter];
  if (novice && (phase === 'off' || phase === 'pre')) return { block: lastBlock === 'gpp' ? 'maxStrength' : order[0], reason: 'You are new to lifting: build strength first, with a few low jumps. The faster blocks come later.' };
  if (pick && PRE[sport] && phase === 'pre' && !order.includes(pick[0])) pick = null; // a block this sport does not use
  if (pick) { const allowed = phase === 'off' && ['speed'].includes(pick[0]) ? 'maxStrength' : pick[0]; return { block: allowed, reason: allowed === pick[0] ? pick[1] : `${pick[1]} In the off-season that starts with strength, the base that speed is built on.` }; }
  const i = order.indexOf(lastBlock);
  return { block: order[Math.min(order.length - 1, i + 1)] || order[0], reason: i < 0 ? 'The usual order for this part of the season.' : 'The next block in the usual order.' };
}
