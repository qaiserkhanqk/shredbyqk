// The Cycle page's one picture (QK, 1 Jan 2027: as simple as the other pages): this cycle as a ring, today on it, the day
// in the middle. Pure. It is drawn only when js/cycle/fertile.js already estimates this cycle (never on hormonal
// contraception, in pregnancy, with irregular or late periods, under 18 or with estimates hidden), from the same four parts
// as the strip it replaces. On a possibly fertile day it says so, never "before" or "after": that could read as safe.
import { diffDays, human } from './dates.js';
import { cycleParts, partToday } from './fertile.js';

export const DIAL_NOTE = 'Any day can be fertile.'; // the page's own banner, always there, says the rest
const WORD = { period: 'Period', before: 'Before ovulation', fertile: 'Fertile days', possible: 'Possibly fertile', after: 'After ovulation' };
const R = 84, GAP = 2.4, pt = deg => { const a = (deg - 90) * Math.PI / 180; return `${(100 + R * Math.cos(a)).toFixed(1)} ${(100 + R * Math.sin(a)).toFixed(1)}`; };
const arc = (from, to) => `M${pt(from)}A${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${pt(to)}`;

/** @returns null | { day, word, parts: [{ id, from, to }] in degrees, at, next: [from, to] | null, fertile: [from, to] } */
export function dial(f, { period = null, today, bleeding = false, est = null } = {}) {
  const p = cycleParts(f, period); if (!p || today < f.current.start) return null;
  const day = diffDays(f.current.start, today) + 1, total = Math.max(p.length, day), deg = n => n / total * 360; let n = 0;
  const parts = ['period', 'before', 'fertile', 'after'].map(id => { const d = id === 'after' ? total - n : p[id], r = { id, from: deg(n), to: deg(n + d) }; n += d; return r; }).filter(r => r.to - r.from > .1);
  return { day, word: WORD[partToday(f, today, bleeding)] || '', parts, at: deg(day - .5), next: est?.rangeStart && !est.overdue ? [est.rangeStart, est.rangeEnd || est.rangeStart] : null, fertile: [f.current.likely.from, f.current.likely.to] };
}
export const span = ([a, b]) => { const [x, y] = [human(a), human(b)], m = x.split(' ')[1]; return a === b ? x : m && m === y.split(' ')[1] ? `${x.split(' ')[0]} to ${y}` : `${x} to ${y}`; };
export function dialHTML(d) {
  if (!d) return '';
  const label = `Day ${d.day}, estimated. ${d.word ? `${d.word}. ` : ''}${d.next ? `Next period ${span(d.next)}. ` : ''}Most fertile ${span(d.fertile)}.`;
  return `<div class="cy-dial" role="img" aria-label="${label}"><svg viewBox="0 0 200 200" aria-hidden="true">${d.parts.map(p => `<path class="${p.id}" d="${arc(p.from + GAP, Math.max(p.from + GAP + .1, p.to - GAP))}"/>`).join('')}<circle class="now" cx="${pt(d.at).split(' ')[0]}" cy="${pt(d.at).split(' ')[1]}" r="11"/></svg>
      <div aria-hidden="true"><span class="small muted">Day</span><b class="num">${d.day}</b><span>${d.word}</span></div></div>
    <div class="cy-dates">${d.next ? `<span><span class="small muted">Next period</span><b>${span(d.next)}</b></span>` : ''}<span><span class="small muted">Most fertile</span><b>${span(d.fertile)}</b></span></div>
    <p class="muted small cy-dial-note">${DIAL_NOTE}</p>`;
}
/* ---------- Home's row (QK, 1 Jan 2027: "visible on the home page so they can just tap from there") ---------- */
/** x: homeSummary() or null. Says only what Home's Cycle card already said: the day, and the next period. Never fertile days. */
export function homeRow(x, { state = 'on' } = {}) {
  if (state === 'start') return { mid: '', text: 'Start', fill: 0 };
  if (state === 'off' || !x?.short) return { mid: '', text: 'Open', fill: 0 };
  return { mid: x.short.day ? String(x.short.day) : '', text: x.short.text || 'Open', fill: x.short.day && x.short.length ? Math.min(1, x.short.day / x.short.length) : 0 };
}
const DROP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5c3.4 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.1-6 5.5-10z"/></svg>';
export const homeRowHTML = r => `<span class="hs-cy-ring" aria-hidden="true"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19"/>${r.fill ? `<circle class="on" cx="22" cy="22" r="19" pathLength="100" stroke-dasharray="${Math.round(r.fill * 100)} 100"/>` : ''}</svg>${r.mid ? `<b class="num">${r.mid}</b>` : DROP}</span><span class="hs-cy-t"><b>Menstrual cycle</b><span class="small muted">${r.mid ? `<span class="sr-only">Day ${r.mid}. </span>` : ''}${r.text}</span></span><i aria-hidden="true">›</i>`;
