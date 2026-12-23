// "Check my results": the coverage line shown before anything is saved (female brief, Layer 2, 23 Dec 2026). Pure.
// Example: "18 results ready to check · 2 need help · 1 page couldn't be read". Every number is counted from the draft
// in front of her; nothing is estimated and nothing is rounded up. Three different things are never mixed:
//   Not found in this report   a test she looked for is not printed on these pages
//   Couldn't read              a test the app knows is printed, but its value could not be read with confidence
//   Not supported              a row that is not a test the app knows; kept as text, never scored
// A test that is missing, unreadable or unsupported is never counted as a result and never reads as normal.
// "Ready to check" is not "confirmed": every row still needs her own tick (js/bloodimport.js keeps ok: false).
// Works on the draft from js/bloodimport.js draftFrom, or on plain counts (the sign-up step). Tests: tests/bloods2-coverage.test.mjs.
import * as B from './bloods.js';

export const STATUS_WORDS = Object.freeze({ found: 'Ready to check', help: 'Needs your help', 'not-found': 'Not found in this report', unreadable: 'Couldn\'t read', 'not-supported': 'Not supported' });
const int = n => (Number.isFinite(+n) && +n > 0 ? Math.floor(+n) : 0);
/** Counts → the same counts, cleaned. total: rows she can act on (ready + help). */
export function coverage({ ready = 0, help = 0, pagesUnread = 0, notSupported = 0, setAside = 0 } = {}) {
  const c = { ready: int(ready), help: int(help), pagesUnread: int(pagesUnread), notSupported: int(notSupported), setAside: int(setAside) };
  return { ...c, total: c.ready + c.help };
}
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** The line. Parts with a zero count are left out, except "ready", which is always stated (even "0 results"). */
export function coverageLine(c) {
  return [pl(c.ready, 'result ready to check', 'results ready to check'), c.help ? pl(c.help, 'needs help', 'need help') : '', c.pagesUnread ? pl(c.pagesUnread, 'page couldn\'t be read', 'pages couldn\'t be read') : '',
    c.notSupported ? pl(c.notSupported, 'row not supported', 'rows not supported') : '', c.setAside ? pl(c.setAside, 'result set aside for another name', 'results set aside for another name') : ''].filter(Boolean).join(' · ');
}
/** Does this draft row need her help before it can be ticked? (An absent lab range alone is not "help": it is shown, not blocking.) */
export const needsHelp = row => !row || row.value === '' || row.value == null || !row.unit || (row.uncertain || []).some(u => u !== 'no-lab-range');
/**
 * Count a draft. meta: { pageCount: pages in the file, textPages: pages that gave text (null when not known),
 * truncated: the file had more pages than were read, aside: Set of collection indexes printed under another name }.
 */
export function draftCoverage(draft, { pageCount = null, textPages = null, aside = null } = {}) {
  let ready = 0, help = 0, setAside = 0; const unreadable = new Set();
  (draft?.collections || []).forEach((c, ci) => {
    if (aside?.has?.(ci)) { setAside += c.rows.length; return; }
    for (const r of c.rows) needsHelp(r) ? help++ : ready++;
    for (const n of c.unreadable || []) if (!c.rows.some(r => r.name === n)) unreadable.add(`${ci}|${n}`);
  });
  const pages = int(pageCount ?? draft?.pages), read = textPages == null ? pages : int(textPages);
  return { ...coverage({ ready, help: help + unreadable.size, pagesUnread: Math.max(0, pages - read), notSupported: (draft?.other || []).filter(o => !o.name).length, setAside }), couldntRead: unreadable.size };
}
/**
 * For tests she is looking for (marker ids from js/bloods.js): what this draft holds for each.
 * @returns [{ id, name, status: 'found'|'help'|'unreadable'|'not-found'|'not-supported', words }] a missing test is
 *          'not-found' (or 'not-supported' for an id the app does not know). It never has a value and never a range reading.
 */
export function lookFor(draft, ids = []) {
  const rows = (draft?.collections || []).flatMap(c => c.rows), unread = new Set((draft?.collections || []).flatMap(c => c.unreadable || []));
  return ids.map(id => {
    const m = B.marker(id); if (!m) return { id, name: String(id), status: 'not-supported', words: STATUS_WORDS['not-supported'] };
    const mine = rows.filter(r => r.id === id);
    const status = mine.some(r => !needsHelp(r)) ? 'found' : mine.length ? 'help' : unread.has(m.name) ? 'unreadable' : 'not-found';
    return { id, name: m.name, status, words: STATUS_WORDS[status] };
  });
}
/** Uncertain rows first, then the rest, each group in printed order. Returns a new array; the draft is not changed. */
export const helpFirst = (rows = []) => [...rows.filter(needsHelp), ...rows.filter(r => !needsHelp(r))];
