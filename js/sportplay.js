// Level 2 of sign-up (QK, 2026-12-06): people who play a sport regularly but aren't competitive athletes keep their
// goal programme (fat loss, muscle...) and the days they chose. The sport work goes INSIDE those days, not on an extra
// day, because they already play 1-4 times a week and more days on top would pile up fatigue:
//   - the sport's protect exercises (athletes.js SPORTS[].protect) as a short finisher on every day;
//   - one power exercise for the sport opening the first day of the week, done fresh.
// Pure functions, unit tested (tests/sportplay.test.mjs).
import { SPORTS, sportById } from './athletes.js';

/** Sport items carry this note (item[4]): shown under the exercise, and skipped as the day's main lift (js/personal.js). */
export const SPORT_TAG = 'Sport · ';
export const isSportItem = it => typeof it?.[4] === 'string' && it[4].startsWith(SPORT_TAG);
export const PER_WEEK = Object.freeze([1, 2, 3, 4]); // 4 = "4 or more"
export const playSports = () => SPORTS.map(s => ({ id: s.id, name: s.name, icon: s.icon || '' }));

/** Clean what sign-up saved: a known sport and 1-4 times a week, or null. */
export function cleanPlay(p) {
  if (!p || !sportById(p.sport)) return null;
  const n = Math.round(+p.perWeek);
  const days = [...new Set((Array.isArray(p.days) ? p.days : []).map(Number).filter(d => d >= 0 && d <= 6 && Number.isInteger(d)))].sort((a, b) => a - b); // the weekdays played (Sunday 0), when given (27 Dec 2026)
  return { sport: p.sport, perWeek: days.length ? Math.min(4, days.length) : PER_WEEK.includes(n) ? n : 2, ...(days.length ? { days } : {}) };
}

/** The extra work for a sport: up to two prevention exercises and one opener, all present in the library. */
export function sportExtras(sportId, lib) {
  const sp = sportById(sportId); if (!sp) return null;
  const protect = (sp.protect || []).filter(id => lib[id]).slice(0, 2);
  const power = sp.roles.flatMap(r => r.power || []).find(id => lib[id]) || null;
  return { sport: sp.id, name: sp.name, protect, opener: power };
}

const finisher = (id, lib, name) => [id, 2, lib[id].hold ? `${lib[id].hold}s` : '6', 45, `${SPORT_TAG}${name.toLowerCase()} finisher`];

/**
 * The goal programme with the sport work added. Returns the same object when there is nothing to add
 * (no sport, an athlete or rehab programme). Never adds a day and never repeats an exercise inside a day.
 */
export function addSportWork(program, play, lib) {
  const pl = cleanPlay(play);
  if (!program || !pl || program.athlete || !Array.isArray(program.plan) || !program.plan.length) return program;
  const x = sportExtras(pl.sport, lib); if (!x || (!x.protect.length && !x.opener)) return program;
  const plan = program.plan.map((d, i) => {
    const have = new Set((d.items || []).map(it => it[0]));
    const items = [...(d.items || [])];
    if (i === 0 && x.opener && !have.has(x.opener)) { items.unshift([x.opener, 3, '3-5', 90, `${SPORT_TAG}${x.name.toLowerCase()} power, done fresh`]); have.add(x.opener); }
    for (const id of x.protect) if (!have.has(id)) { items.push(finisher(id, lib, x.name)); have.add(id); }
    return { ...d, items };
  });
  const note = `For your ${x.name.toLowerCase()}: ${x.opener ? 'one power exercise opens the first day of the week, and ' : ''}a short finisher ends every session: strength work for the areas most often injured in your sport. You already play ${pl.perWeek >= 4 ? '4 or more times' : pl.perWeek === 1 ? 'once' : `${pl.perWeek} times`} a week, so no extra day is added.`;
  return { ...program, plan, sportPlay: { sport: x.sport, name: x.name, perWeek: pl.perWeek }, method: [program.method, note].filter(Boolean).join(' ') };
}
