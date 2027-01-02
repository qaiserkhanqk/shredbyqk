// The workout log's next step. A file of its own: the log uses it in both looks, and the classic look must not load the Studio page.
/**
 * The workout log's next exercise (1 Jan 2027). cards: [{ k, left }] in list order, timed moves and cardio included; onEx: the
 * one just logged. Stay on it while it has sets left, then go forward, then back for anything skipped. null = all done.
 */
export function nextInLog(cards = [], onEx = null) {
  const i = cards.findIndex(c => c.k === onEx);
  return (i < 0 ? cards : [...cards.slice(i), ...cards.slice(0, i)]).find(c => c.left)?.k ?? null;
}
