// Me → Settings as a short list of sections that open (audit 2026-12-22, journey finding 10; 23 Dec 2026).
//
// Before: about twenty cards and rows in one column under "Settings". Now: six rows, most-used first. Display only:
// each card, row and control is MOVED (never copied) into its section, so every id, handler and module keeps working
// exactly as before, and nothing is removed. Anything this list does not name stays where it was, after the sections.
//
// Opening: a tap on the row. A link or message elsewhere that opens a card inside a closed section (the quick links at
// the top of Me, "Change my days" on the welcome-back card, the one-question card) opens its section too, then brings
// the card into view. Tests and screenshots that need every section open set localStorage qk_meopen = 1 (or qk_unfold).
const $ = q => document.querySelector(q);
export const SECTIONS = Object.freeze([
  { id: null, q: ['#remindersCard'] }, // 27 Dec 2026: one place for reminders
  { id: 'meSecPlan', title: 'Training days', q: ['#planCard', '#learnAdjSetting', '#choiceModeSetting'] },
  { id: 'meSecHealth', title: 'Health and devices', q: ['#hpCard', '#healthCard', '#wearCloud', '#sourcesCard'] },
  { id: 'meSecYou', title: 'You and your coach', q: ['#profileCard', '#meCard', '#rememberCard', '#coachDashLink', '#coachLink', '#studioCard', '#sendWeekCard'] },
  { id: null, q: ['#memberCard'] }, // one card: it is its own row, not a section with one row inside
  { id: 'meSecPrefs', title: 'Preferences', q: ['#faithSetting', '#askNoneSetting', '#aiChatCard'] },
  { id: 'meSecData', title: 'Your data and privacy', q: ['#backupCard', '#privacyLink', '#wipeCard', '#diagCard', '#deepKeyCard', '#ownerPreviewCard', '#creditsLine'] },
]);
const openAll = () => { try { return localStorage.getItem('qk_meopen') === '1' || localStorage.getItem('qk_unfold') === '1'; } catch { return false; } };
const flat = () => { try { return localStorage.getItem('qk_meflat') === '1'; } catch { return false; } }; // the old layout, for the before/after measurement only

/* 27 Dec 2026 (QK: "way too crowded"): Me has two halves. Everything above "Settings" is Progress. Only containers move. */
let halves = null;
export function showHalf(which) {
  if (!halves) return; const all = openAll();
  halves.progress.hidden = !all && which !== 'progress'; halves.settings.hidden = !all && which !== 'settings';
  for (const b of document.querySelectorAll('[data-mehalf]')) b.setAttribute('aria-pressed', String(b.dataset.mehalf === which));
}
const halfOf = el => (halves?.settings.contains(el) ? 'settings' : halves?.progress.contains(el) ? 'progress' : null);
function initHalves(root, head) {
  const box = id => { const d = document.createElement('div'); d.className = 'stack me-half'; d.id = id; return d; };
  const a = box('meProgress'), b = box('meSettings'), nav = root.querySelector('.me-index');
  const before = []; for (let e = nav.nextElementSibling; e && e !== head; e = e.nextElementSibling) before.push(e);
  const after = []; for (let e = head; e; e = e.nextElementSibling) after.push(e);
  nav.after(a, b); a.append(...before); b.append(...after); halves = { progress: a, settings: b };
  root.addEventListener('click', e => { const s = e.target.closest('[data-mehalf]'); if (s) { showHalf(s.dataset.mehalf); globalThis.scrollTo?.(0, 0); } });
  showHalf('progress');
}
/** The reminder switches, moved here from the training, food, coach and diagnostics settings. Each keeps its id and handler. */
function initReminders() {
  const body = $('#remindersBody'); if (!body) return;
  const lab = id => $(id)?.closest('label');
  const put = (title, els) => { const list = els.filter(Boolean); if (!list.length) return; const d = document.createElement('div'); d.className = 'stack-s'; d.innerHTML = '<b></b>'; d.firstChild.textContent = title; d.append(...list); body.append(d); };
  put('Training', [$('#remindCal')?.closest('.btn-row'), $('#remindNote')]);
  put('Food', [lab('#tNotify'), lab('#tMealRemind'), $('#mealRemindInfo')]);
  put('Check-ins and blood tests', [lab('#pCareOn'), lab('#flagBloodRemind')]);
  const lock = lab('#tLockDetail'); put('Lock screen', [lock, lock?.nextElementSibling]);
  const d = document.createElement('div'); d.className = 'stack-s'; d.innerHTML = '<b>Set where you use them</b><div class="chips-wrap"><button type="button" class="mchip" data-go="rehab">Rehab and medicines</button><button type="button" class="mchip" data-go="calm">Peace</button><button type="button" class="mchip" data-meto="#moreOpts">Prayer times</button></div>';
  body.append(d);
}

/** Open every section (details) above an element, and the half of Me it sits in. Safe on anything. */
export function reveal(el) { const half = halfOf(el); if (half) showHalf(half); for (let d = el?.parentElement?.closest?.('details.me-sec'); d; d = d.parentElement?.closest('details.me-sec')) d.open = true; }

export function initMeSections() {
  const head = $('#settingsHead'), root = $('#progress');
  if (!head || !root || flat() || root.querySelector('details.me-sec')) return;
  const sendWeek = $('#sendWeek')?.closest('.card'); if (sendWeek && !sendWeek.id) sendWeek.id = 'sendWeekCard';
  try { initReminders(); } catch (e) { console.warn('reminders', e); }
  let at = head;
  for (const s of SECTIONS) {
    const els = s.q.map($).filter(el => el && el.closest('#progress') && !el.parentElement.closest('details.card'));
    if (!els.length) continue;
    if (!s.id) { for (const el of els) { at.after(el); at = el; } continue; }
    const d = document.createElement('details');
    d.className = 'card me-sec'; d.id = s.id;
    d.innerHTML = '<summary></summary><div class="stack me-sec-body"></div>';
    d.querySelector('summary').textContent = s.title;
    if (openAll()) d.open = true;
    at.after(d); at = d;
    const body = d.lastElementChild;
    for (const el of els) body.append(el);
  }
  initHalves(root, head);
  // A card opened from elsewhere while its section is closed: open the section and bring the card into view.
  new MutationObserver(list => {
    for (const m of list) {
      if (m.attributeName === 'open' && m.target.open && halves?.[halfOf(m.target)]?.hidden) showHalf(halfOf(m.target)); // opened from elsewhere: its half comes with it
      const el = m.target, sec = el.parentElement?.closest?.('details.me-sec');
      if (!sec || sec.open) continue;
      if ((m.attributeName === 'open' && el.open) || (m.attributeName === 'hidden' && !el.hidden && el.id === 'coachLink' && el.open)) { reveal(el); el.scrollIntoView({ block: 'start' }); }
    }
  }).observe(root, { subtree: true, attributes: true, attributeFilter: ['open', 'hidden'] });
}
