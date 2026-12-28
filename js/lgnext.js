// Longevity's "Your next step" card (QK, 2026-12-12; ux-benchmark cycle-longevity B5 #1): one sentence and one button,
// chosen from what the overview already knows. Pure logic; js/longevity-ui.js draws it.
// Order of priority:
//   1. a tile the app has already marked as worth a look (bloods first, then the others in screen order);
//   2. the first check never done;
//   3. the check done longest ago, once it is older than its re-check interval.
// Otherwise there is nothing to do and the card says so.
// Words describe her own readings and dates only: never good or bad health, never a cause, never a diagnosis.
const DAY = 864e5;
// How long before a check counts as due again (days). Bloods follows the bloods loop's own interval when it gives one.
// [J] Re-check intervals in days: our own judgement, no published source. Listed for review in docs/audit/2026-12-22/fixes-longevity.md.
export const RECHECK = Object.freeze({ fitage: 30, heart: 14, skin: 21, hair: 28, bloods: 90, body: 28 });

const weeks = d => (d >= 60 ? `${Math.round(d / 30)} months` : d >= 14 ? `${Math.round(d / 7)} weeks` : `${d} days`);

/** tiles: [{ id, title, go, value, at, look, soon }] from js/biology.js. Returns { line, cta, go, id, kind }. */
export function nextStep(tiles = [], now = Date.now(), recheck = RECHECK) {
  const live = tiles.filter(t => t && !t.soon && !t.info && t.go); // info rows (Genes guide) are never a step
  if (!live.length) return null;
  const name = t => String(t.title || '').toLowerCase();
  const look = live.filter(t => t.look).sort((a, b) => (b.id === 'bloods') - (a.id === 'bloods'))[0];
  if (look) return { kind: 'look', id: look.id, go: look.go, line: `${look.title}: one of your readings is worth a look.`, cta: `Open ${look.title}` };
  const never = live.find(t => t.value == null && !t.at);
  if (never) return { kind: 'start', id: never.id, go: never.go, line: `You haven't done your ${name(never)} check yet.`, cta: `Start ${never.title}` };
  const due = live.map(t => ({ t, age: Math.floor((now - (t.at || 0)) / DAY) })).filter(x => x.t.at && x.age >= (recheck[x.t.id] ?? 30)).sort((a, b) => b.age / (recheck[b.t.id] ?? 30) - a.age / (recheck[a.t.id] ?? 30))[0];
  if (due) return { kind: 'due', id: due.t.id, go: due.t.go, line: `Your ${name(due.t)} check is ${weeks(due.age)} old.`, cta: `Re-check ${due.t.title}` };
  return { kind: 'none', id: null, go: null, line: 'Your checks are up to date. Nothing to do here today.', cta: null };
}
