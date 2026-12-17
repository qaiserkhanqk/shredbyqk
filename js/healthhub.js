// Health: one destination for Mind and Longevity (QK UX & retention master brief, 16 Dec 2026, P0 §1).
// Four bottom tabs: Home, Training, Nutrition, Health. Mind (mood, stress, calm, focus, faith) and Longevity
// (blood results, heart, body, skin, hair, family history) open from here with plain labels; Cycle only for
// people who chose to track it. Not a wall of tiles: at most two "for you now" rows, then the short list.
// The order follows what the person actually used last (stated by their own taps, never inferred interests).
// Pure functions first (tested in tests/healthhub.test.mjs); render() is the only DOM code.

/** Old tab ids and the hub each screen belongs to. Saved state, deep links and Back keep working through these. */
export const HEALTH_SCREENS = ['health', 'brain', 'calm', 'quran', 'reader', 'help', 'longevity', 'bodycomp', 'family', 'fitage', 'vitals', 'skin', 'skincheck', 'skinroutine', 'hair', 'bloods', 'cycle'];
export const TABS = ['today', 'train', 'food', 'health'];
/** The bottom-bar tab a screen lights. Mind and Longevity screens light Health. */
export function hubOf(id) {
  if (['train', 'hybrid', 'gait', 'rehab', 'lab', 'perflab', 'combine', 'workout', 'scan', 'live', 'setup', 'summary'].includes(id)) return 'train';
  if (HEALTH_SCREENS.includes(id)) return 'health';
  if (id === 'food') return 'food';
  return 'today';
}
/** A remembered or linked tab id from an older version: 'longevity' and 'brain' were tabs until 16 Dec 2026. */
export function canonicalTab(id) {
  if (id === 'mind') return 'brain';
  if (id === 'me' || id === 'settings') return 'progress';
  return id;
}

const DAY = 864e5;
/**
 * What Health shows. Input is plain facts from the app; nothing is guessed.
 * f = { cycleOn, rehabActive, rehabHold, lastHealth: 'brain'|'longevity'|null, bloodsAt (ms|null), moodToday, now }
 * Returns { now: [{ go, title, sub }] (≤2), rows: [{ id, go, title, sub }] }.
 */
export function healthView(f = {}) {
  const now = f.now ?? Date.now(), out = [];
  // Safety first: a rehab hold is shown before anything optional (the hold itself is decided by the rehab module).
  if (f.rehabActive && f.rehabHold) out.push({ go: 'rehab', title: 'Rehab: a hold is on today', sub: 'See what is safe today and who to ask.' });
  else if (f.rehabActive) out.push({ go: 'rehab', title: 'Your rehab plan', sub: 'Today\'s exercises and how it feels.' });
  if (f.cycleOn) out.push({ go: 'cycle', title: 'Your cycle', sub: 'Today in your cycle and what it means for training and food.' });
  if (f.bloodsAt && now - f.bloodsAt < 14 * DAY) out.push({ go: 'bloods', title: 'Your new blood results', sub: 'What they mean and what, if anything, changes.' });
  const mind = { id: 'brain', go: 'brain', title: 'Mind and calm', sub: f.moodToday ? 'Mood logged today. Calm, focus and sleep wind-down.' : 'Mood, stress, calm, focus and sleep wind-down.' };
  const body = { id: 'longevity', go: 'longevity', title: 'Body and check-ups', sub: 'Blood results, heart, body, skin, hair and family history.' };
  const rows = f.lastHealth === 'longevity' ? [body, mind] : [mind, body];
  if (f.cycleOn) rows.push({ id: 'cycle', go: 'cycle', title: 'Cycle', sub: 'Periods, symptoms and how they shape your plan.' });
  rows.push({ id: 'help', go: 'help', title: 'Get help now', sub: 'Urgent support and who to contact.' });
  return { now: out.slice(0, 2), rows };
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Draws #healthHub. go(id) opens a screen. */
export function render(el, facts, go) {
  if (!el) return;
  const v = healthView(facts);
  el.innerHTML = `${v.now.length ? `<div class="card stack hh-now"><span class="eyebrow">For you now</span>${v.now.map(r => `<button type="button" class="lf-row hh-row" data-hub="${r.go}"><span><b>${esc(r.title)}</b><span class="muted small" style="display:block">${esc(r.sub)}</span></span><span aria-hidden="true">›</span></button>`).join('')}</div>` : ''}
    <div class="card stack hh-list" role="list">${v.rows.map(r => `<button type="button" role="listitem" class="lf-row hh-row" data-hub="${r.go}"><span><b>${esc(r.title)}</b><span class="muted small" style="display:block">${esc(r.sub)}</span></span><span aria-hidden="true">›</span></button>`).join('')}</div>`;
  el.onclick = e => { const b = e.target.closest('[data-hub]'); if (b) go(b.dataset.hub); };
}
