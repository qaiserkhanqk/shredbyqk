// One leading action for the whole Longevity page (26 Dec 2026, Longevity brief section 05). Before, "Your next step"
// (js/lghome.js) and the four results (js/lg-core.js nextAction) each chose their own, so a new member was told to start
// Fitness Age and to add a blood report at the same time. Pure: both answers go in, one comes out.
// Order: urgent; a result to verify; a reading worth a look; a member's own unfinished check; a check that is due.
// A missing blood marker or report is optional: it stays inside its own result and is never the leading action.
import { startHere } from './lghome.js';
import { bandShort } from './fitnessage.js';

/** The member's own private Longevity screen also knows checks saved there: the Fitness age row uses the one history. */
export function withPrivateFit(tiles, fitNow) {
  if (!fitNow || fitNow.result.status === 'hidden') return tiles;
  const ready = fitNow.history.filter(r => r.result.status === 'ready' && r.result.detail?.band), a = fitNow.record, prev = ready.filter(r => r.id !== a?.id).at(-1);
  const last = a || fitNow.previous; if (!last) return tiles;
  // A direction only between two checks with the same activity answer: a changed answer is not a change in the body.
  const same = a && prev && prev.result.detail.pa === a.result.detail.pa;
  const idx = r => ORDER.indexOf(r.result.detail.band.bands[0]), dir = same ? (idx(a) === idx(prev) ? 'same' : idx(a) > idx(prev) ? 'up' : 'down') : null;
  return tiles.map(t => (t?.id !== 'fitage' ? t : { ...t, at: last.at ?? Date.parse(`${last.day}T12:00:00Z`), value: a?.result.detail.band ? bandShort(a.result.detail.band) : t.value, unit: a ? 'group' : t.unit,
    sub: a ? `Your age ${a.result.detail.age}` : 'Previous estimate', dir, prevAt: same ? prev.at ?? null : null }));
}
const ORDER = ['20–29', '30–39', '40–49', '50–59', '60–69', '70+'];

/**
 * m: lgModel(S). tiles: js/biology.js tiles. phys: js/lg-physical.js status(S) or null when that check is off.
 * Returns { kind, id, line, why, cta, defer, go? , act? }. go: a screen. act: a view inside the four results. call: an emergency, so the screen shows links that call instead of a button.
 */
export function leadAction({ S = {}, m, tiles = [], phys = null, now = Date.now() }) {
  const deferred = S.longevity?.deferred || {}, put = id => (+deferred[id] || 0) > now, n = m?.next || {};
  const list = withPrivateFit(tiles, m?.fitNow), base = startHere(list, { now, deferred, S });
  if (n.id === 'urgent') return { kind: 'urgent', id: 'urgent', line: n.why, why: '', cta: n.label, ...(n.go ? { go: n.go, call: true } : n.source === 'bp' ? { act: 'bp', call: false } : { go: 'bloods' }), defer: false }; // call: links that ring; go: the help screen, for a place that cannot show them
  if (base?.urgent) return base;
  if (n.id === 'verify-result' || n.id === 'resolve-conflict') return { kind: 'verify', id: n.id, line: n.why, why: 'Checking a doubtful result comes before anything new.', cta: n.label, go: 'bloods', defer: false };
  if (base?.kind === 'look') return base;
  if (n.id === 'clinician-review') return { kind: 'look', id: n.id, line: `${m.met.detail.k} of the five metabolic checks are flagged.`, why: 'A clinician can go through them with you.', cta: n.label, act: 'met', defer: false };
  const f = m?.fit || {};
  if (!put('fitage')) {
    if (f.status === 'conflict') return { kind: 'confirm', id: 'fitage', line: 'You have two different Fitness Age results for one day.', why: 'Both are kept until you choose.', cta: 'Choose the right one', act: 'fit', defer: true };
    if (f.status === 'previous') return { kind: 'confirm', id: 'fitage', line: 'Your previous Fitness Age estimate is saved.', why: 'One question about your usual activity brings it up to date.', cta: 'Continue my check', act: 'fit', defer: true };
    if (f.status === 'no-data' || f.status === 'partial' || f.status === 'needs-confirmation') return { kind: 'start', id: 'fitage', line: "You haven't done your longevity check yet.", why: 'It shows which age group your aerobic fitness is closest to. You need a tape measure and your pulse: no watch and no blood test.', cta: f.status === 'no-data' ? 'Start my longevity check' : 'Continue my check', act: 'fit', defer: true };
  }
  if (phys && !put('phys')) {
    if (phys.state === 'draft') return { kind: 'continue', id: 'phys', line: `You started: ${phys.title.toLowerCase()}.`, why: 'It picks up where you stopped, after a short safety check.', cta: 'Continue my check', act: 'phys', defer: true };
    if (phys.state === 'goal' || phys.state === 'due') return { kind: phys.state === 'due' ? 'due' : 'start', id: 'phys', line: phys.line, why: phys.why, cta: phys.cta, act: 'phys', defer: true };
  }
  // The rest of the existing order. A first-ever blood test is optional, so it never leads.
  // 26 Dec 2026: a Fitness Age the member has hidden is not offered here either.
  const hid = f.status === 'hidden' || m?.fitNow?.result?.status === 'hidden';
  const rest = startHere(list.filter(t => t && !(hid && t.id === 'fitage') && (t.at || ['fitage', 'heart'].includes(t.id))), { now, deferred, S });
  if (rest && rest.id === 'fitage' && rest.kind !== 'none') return { ...rest, go: undefined, act: 'fit', cta: 'Do a new check', line: rest.line };
  return rest || { kind: 'none', id: null, line: "You're up to date.", why: '', cta: null, defer: false };
}
