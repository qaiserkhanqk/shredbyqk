// Sleep insight: one plain takeaway for the week, sleep owed against HER OWN usual night, and a short-night offer.
// 23 Dec 2026 (software build-out, Sleep). Pure. It reads the one sleep figure everyone uses (js/daily-inputs.js via
// js/sleep-core.js) and adds no second figure.
//
// WHAT THIS FILE NEVER DOES. It does not change the weekly Recovery number (QK, 22 Dec 2026: full check-ins only; usual
// week and sleep as separate lines), any weight, or today's plan. A short night leads to an OFFER: the member is sent
// to the morning check-in, where the existing "Make today easier" choice and its Undo live (js/checkin-entry.js).
// Nothing is applied from here.
import * as C from './sleep-core.js';
import { localDay } from './daily-inputs.js';

/** Numbers, and where each comes from.
 *  Sleep owed is counted against her own usual night, not a fixed 8 hours: the 2021 consensus on athlete sleep says a
 *  one-size target is unlikely to fit and advice should follow the person's own need (Walsh 2021, PMID 33144349).
 *  owedMinH: under 1 hour owed across the week is not mentioned [J].
 *  shortByH: last night at least 1 hour under her usual counts as short for her [J]; with no usual yet, the app's
 *  existing short-sleep line is used (js/sleep-core.js RULES.shortH, 6 h). Regularity groups: js/sleep-core.js RULES.spread.
 *  Why regularity is shown first when uneven: steadier sleep timing went with better long-term health in a large
 *  wrist-device study, more strongly than sleep length (Windred 2024, PMID 37738616). A link, not a cause. */
export const RULES = Object.freeze({ owedMinH: 1, shortByH: 1 });
export const SOURCES = Object.freeze([
  'Sleep owed is counted against your own usual night, not a fixed 8 hours: Walsh and others 2021, expert consensus, British Journal of Sports Medicine (PMID 33144349).',
  'Steady sleep and wake times: Windred and others 2024, Sleep 47(1) (PMID 37738616). A link seen in 60,977 adults, not proof of cause.',
  'The 1-hour marks for "short for you" and "sleep owed" are this app\'s own choices, not from a study.',
]);

const fin = v => Number.isFinite(v);
/**
 * Sleep owed this week: the sum of how far each recorded night fell under her usual. Nights over her usual are not
 * taken off it here (they show in the "against your usual" line already). A night with no record adds nothing.
 * @returns { status: 'ready' | 'learning' | 'few', owedH, nights (how many fell short), n }
 */
export function owed(rows7, usual) {
  const hs = (rows7 || []).filter(r => r.h != null).map(r => r.h);
  if (usual?.status !== 'ready') return { status: 'learning', owedH: null, nights: 0, n: hs.length };
  if (hs.length < C.RULES.weekMinNights) return { status: 'few', owedH: null, nights: 0, n: hs.length };
  const short = hs.map(h => usual.h - h).filter(d => d > C.RULES.aboutUsualMin / 60);
  return { status: 'ready', owedH: Math.round(short.reduce((a, b) => a + b, 0) * 100) / 100, nights: short.length, n: hs.length };
}

/**
 * The week in one plain sentence. { id, line } or null when there is nothing to go on.
 * Order: not enough nights → sleep owed → uneven timing → a steady week. One line only; the details stay below it.
 */
export function takeaway(week) {
  if (!week || !week.n) return null;
  const need = C.RULES.weekMinNights;
  if (week.n < need) return { id: 'few', line: `${need - week.n} more ${need - week.n === 1 ? 'night' : 'nights'} and this week has something to say.` };
  const o = owed(week.rows, week.usual), reg = week.reg;
  if (o.status === 'ready' && o.owedH >= RULES.owedMinH) return { id: 'owed', line: `You are about ${C.fmtDur(o.owedH)} short of your own usual this week. An earlier night or two brings it back.` };
  // 25 Dec 2026 (twin brief 15): reg.label is now the less steady of bed and wake time, so the line says which moved.
  const uneven = l => l === 'Uneven' || l === 'Very uneven';
  if (reg?.status === 'ready' && uneven(reg.bedLabel ?? reg.label)) return { id: 'uneven', line: 'Your bed time moved around this week. One steady wake time is the simplest place to start.' };
  if (reg?.status === 'ready' && uneven(reg.wakeLabel)) return { id: 'uneven', line: 'Your wake time moved around this week. One steady wake time is the simplest place to start.' };
  if (o.status === 'learning') return { id: 'learning', line: 'Keep adding nights. Soon this week can be set against your own usual.' };
  if (reg?.status === 'ready') return { id: 'steady', line: 'A steady week, close to your own usual.' };
  return { id: 'usual', line: 'About your own usual this week.' };
}

/**
 * Was last night short FOR HER? An offer only. { short, h, usualH, line } with short false when it was not, or unknown.
 */
export function shortNight(S, { now = Date.now() } = {}) {
  const today = localDay(now), row = C.nights(S, { now, days: 1 }).find(r => r.day === today);
  if (!row || row.h == null) return { short: false, h: null };
  const usual = C.usualNight(S, { now });
  const short = usual.status === 'ready' ? usual.h - row.h >= RULES.shortByH : row.h < C.RULES.shortH;
  if (!short) return { short: false, h: row.h, usualH: usual.h ?? null };
  const line = usual.status === 'ready' ? `Last night was short for you: ${C.fmtDur(row.h)}, against your usual ${C.fmtDur(usual.h)}. An easier session is there if you want it.`
    : `Last night was short: ${C.fmtDur(row.h)}. An easier session is there if you want it.`;
  return { short: true, h: row.h, usualH: usual.h ?? null, line };
}

/** One line: why the weekly Recovery number and today's offer can point different ways. */
export const WHY_DIFFER = 'Recovery looks back over your week of full check-ins. Today\'s offer looks at this morning only. So the two can differ.';
/** Sleep owed as one line for the week list, or null. */
export function owedLine(rows7, usual) {
  const o = owed(rows7, usual);
  return o.status === 'ready' && fin(o.owedH) && o.owedH >= RULES.owedMinH ? `Sleep owed against your own usual: about ${C.fmtDur(o.owedH)}, from ${o.nights} ${o.nights === 1 ? 'night' : 'nights'}.` : null;
}
