// Health: one destination for Mind and Longevity (QK UX & retention master brief, 16 Dec 2026, P0 §1).
// Four bottom tabs: Home, Training, Nutrition, Health. Mind (mood, stress, calm, focus, faith) and Longevity
// (blood results, heart, body, skin, hair, family history) open from here with plain labels; Cycle only for
// people who chose to track it. Not a wall of tiles: at most two "for you now" rows, then the short list.
// The order follows what the person actually used last (stated by their own taps, never inferred interests).
// Pure functions first (tested in tests/healthhub.test.mjs); render() is the only DOM code.

/** Old tab ids and the hub each screen belongs to. Saved state, deep links and Back keep working through these. */
export const HEALTH_SCREENS = ['health', 'brain', 'calm', 'quran', 'reader', 'help', 'longevity', 'bodycomp', 'family', 'fitage', 'vitals', 'skin', 'skincheck', 'skinroutine', 'hair', 'scalp', 'bloods', 'cycle'];
export const TABS = ['train', 'food', 'today', 'longevity', 'brain']; // QK's five tabs, Home in the middle (restored 17 Dec 2026)
/** The bottom-bar tab a screen lights. Mind and Longevity screens light Health. */
export function hubOf(id) {
  if (['train', 'hybrid', 'gait', 'rehab', 'lab', 'perflab', 'combine', 'workout', 'scan', 'live', 'setup', 'summary'].includes(id)) return 'train';
  // 17 Dec 2026: five tabs again (QK): Mind screens light Mind, Longevity screens (and cycle) light Longevity.
  if (['brain', 'calm', 'quran', 'reader', 'help'].includes(id)) return 'brain';
  if (HEALTH_SCREENS.includes(id)) return 'longevity';
  if (id === 'food') return 'food';
  return 'today';
}
/** A remembered or linked tab id from an older version: 'longevity' and 'brain' were tabs until 16 Dec 2026. */
export function canonicalTab(id) {
  if (id === 'mind') return 'brain';
  if (id === 'health') return 'longevity'; // the Health tab existed 16–17 Dec 2026; a remembered or linked 'health' opens Longevity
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

/**
 * Recent changes (UX & retention brief P0 §2, 17 Dec 2026): Health starts with the person's priorities, then what
 * changed. This week (today and the 6 days before) against the 7 days before that, from what was logged:
 *   moods [{ day: 'YYYY-MM-DD', mood: 1–5 }] (their own check-ins, so labelled as such)
 *   sleep [{ day, h }] (hours; the app passes the same nightly figure the monthly report uses)
 * A line needs at least 3 days in each week [J], so a trend is never drawn from one or two days. No better/worse
 * words: a change is stated as a number, and "about the same" is said plainly. At most two lines.
 */
export const RECENT_MIN_DAYS = 3; // [J] judgement, the same floor the monthly report uses for its averages
const dayNum = k => { const [y, m, d] = String(k).split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
export function recentChanges({ moods = [], sleep = [], today } = {}) {
  if (!today) return [];
  const t = dayNum(today), weekOf = k => { const a = t - dayNum(k); return a >= 0 && a <= 6 ? 0 : a >= 7 && a <= 13 ? 1 : -1; };
  const split = (xs, v) => { const byDay = [new Map(), new Map()]; for (const x of xs) { const w = weekOf(x.day), n = +x[v]; if (w >= 0 && Number.isFinite(n) && n > 0) byDay[w].set(x.day, n); } return byDay.map(m => [...m.values()]); };
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length, f1 = n => n.toFixed(1);
  const out = [];
  const line = (xs, v, name, unit, src, tiny) => {
    const [now, before] = split(xs, v); if (now.length < RECENT_MIN_DAYS || before.length < RECENT_MIN_DAYS) return;
    const a = mean(now), b = mean(before), d = a - b;
    const head = Math.abs(d) < tiny ? `${name} about the same: ${f1(a)}${unit}` : `${name} ${d > 0 ? 'up' : 'down'} to ${f1(a)}${unit}`;
    out.push({ title: `${head} this week`, sub: `${f1(b)}${unit} the week before · ${src}` });
  };
  line(moods, 'mood', 'Mood', '/5', 'from your mood check-ins', 0.25);
  line(sleep, 'h', 'Sleep', ' h', 'average a night', 0.25);
  return out.slice(0, 2);
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** The Recent changes card, or '' when there is not enough data for a line. */
export function recentHTML(recent) {
  const rc = recentChanges(recent || {});
  return rc.length ? `<div class="card stack hh-recent" role="group" aria-label="Recent changes"><span class="eyebrow">Recent changes</span>${rc.map(r => `<p class="hh-rc" style="margin:0"><b>${esc(r.title)}</b><span class="muted small" style="display:block">${esc(r.sub)}</span></p>`).join('')}</div>` : '';
}
/** Draws the Recent changes card into Mind (#mindRecent, 17 Dec 2026, QK: "move the recent changes panel into Mind"),
 *  since the five tabs came back and the Health screen has no tab. Hidden when there is nothing to show. */
export function renderRecent(el, recent) {
  if (!el) return;
  el.innerHTML = recentHTML(recent); el.hidden = !el.innerHTML;
}
/** Draws #healthHub. go(id) opens a screen. */
export function render(el, facts, go) {
  if (!el) return;
  const v = healthView(facts), recent = recentHTML(facts.recent);
  el.innerHTML = `${v.now.length ? `<div class="card stack hh-now"><span class="eyebrow">For you now</span>${v.now.map(r => `<button type="button" class="lf-row hh-row" data-hub="${r.go}"><span><b>${esc(r.title)}</b><span class="muted small" style="display:block">${esc(r.sub)}</span></span><span aria-hidden="true">›</span></button>`).join('')}</div>` : ''}
    ${recent}<div class="card stack hh-list" role="list">${v.rows.map(r => `<button type="button" role="listitem" class="lf-row hh-row" data-hub="${r.go}"><span><b>${esc(r.title)}</b><span class="muted small" style="display:block">${esc(r.sub)}</span></span><span aria-hidden="true">›</span></button>`).join('')}</div>`;
  el.onclick = e => { const b = e.target.closest('[data-hub]'); if (b) go(b.dataset.hub); };
}
