// Clean-and-easy pass, round 2 (QK, 11 Dec 2026): show less at once, move the rest into one fold.
// Display only. Every card is still built by its own module, into its own container (same id), and that container is
// moved, never copied, so each module keeps rendering and handling clicks exactly as before.
//
//  • Home: the brain card, today's workout and at most 2 other cards. Everything else goes under "More for today".
//    The 2 are picked by priority, so a safety or "please confirm" card is never the one folded away.
//  • Other screens (FOLDS): named blocks always sit under one "More" fold at the end of the screen.
// Tests and screenshots that need everything open set localStorage qk_unfold = 1 (as for the other folds).

import { HOME_ORDER, homeOrder, extraOrder } from './homeplan.js';
const $ = q => document.querySelector(q);
// qk_openfolds opens these folds without the rest of qk_unfold (for browser tests that check a card on Home).
/** Browser tests that need every section of the deeper screens open (tests/browser.cjs sets qk_meopen). Never set for a member. */
export const testOpen = () => { try { return unfold() || localStorage.getItem('qk_meopen') === '1'; } catch { return false; } };
const unfold = () => { try { return localStorage.getItem('qk_unfold') === '1' || localStorage.getItem('qk_openfolds') === '1'; } catch { return false; } };

// Home slots, most important first. Only these move; the greeting, workout line, Start button and quick tools stay.
// Scores, then how you feel, lead Home (QK, 2026-12-04), so they are the 2 kept on a normal day.
// 16 Dec 2026: one list, shared with the Home decision rules (js/homeplan.js).
// 26 Dec 2026 (QK: extremely simple): the wins, body stress, food and training lines wait in the fold too.
// 27 Dec 2026 ("way too crowded"): the day's suggestions wait there as well, unless they changed the plan or offer support.
const HOME_LATE = ['brainHome', 'homeWins', 'bodyLoadHome', 'homeWorkout', 'bsHome', 'trainAsk', 'coachMsgHome'].filter(id => !HOME_ORDER.includes(id));
const HOME_PRIORITY = [...HOME_ORDER, 'guideSlot', ...HOME_LATE];
// Safety first: Muhammad's low-mood card is never folded and does not count towards the 2.
// The daily name of Allah (#faithCard) is not in this list at all: it sits first on Home and is never folded (QK, 2026-12-11).
// The first-day tour is never folded either: in the evening the mood check-in used to take its place and push it into
// "More", so a new user never saw it (UX sweep #26; found 2026-12-12).
// Cycle sits on the front of Home for women who track (QK, 13 Dec 2026: five tabs, Cycle on Home), so it never folds.
const ALWAYS = el => !!el.querySelector?.('.alert.urgent') || el.id === 'coachMsgHome' || (el.id === 'moodHome' && !!el.querySelector('#moodCareHome')) || el.id === 'guideSlot' || el.id === 'homeCycle' || (el.id === 'brainHome' && !!el.querySelector('[data-bxcard=plan]:not(:has(#bxTipsNote)), [data-bxcard=support]')); // tips that change nothing can wait in the fold
const HOME_KEEP = 2;
// Brain card: the first card stays; any further daily-brain cards (habit, report…) go into the fold.

// Each fold: a screen, its label, the blocks it holds (selectors, page order kept) and where it sits (before a
// selector, or at the end of the screen).
const FOLDS = [
  // 27 Dec 2026 (QK: simplify Training): the day, the session and the programme stay; where you train, tools and changing programme wait here.
  // Later the same day ("way too crowded"): + Add, Change goal and history join them. "Something hurts?" (#painLink) sits right under today's card.
  { screen: 'train', id: 'trainRest', label: 'Plan, history and equipment', before: '#trainEnd', q: ['#flowRow', '#histLine', '#setupRow', '#trainMore', '#prehabOffer', '#progSwitch'] },
  // 26 Dec 2026 (QK: extremely simple, laid out as the best food and mind apps do): today and logging first, the rest here.
  { screen: 'food', id: 'foodRest', label: 'Plan, vitamins and weight', // its own id: #foodMore is the weight and targets section inside it
    q: ['#foodPlanCard', '#foodIg', '#foodMicros', '#foodMore', '#foodTags'], each: { foodPlanCard: 'My diet plan', foodIg: 'My week of meals' } },
  // 28 Dec 2026 (QK: "it comes twice"): a page reached only from the supplements card on Nutrition, so its closed row is not drawn (css #suppPage).
  { screen: 'food', id: 'suppPage', label: 'Supplements', q: ['#foodSupp', '#suppCheck'] },
  // 27 Dec 2026 (QK: "way too crowded"): one home for every food setting: targets, halal, health details, voice and photo AI, bowls, what the app learned.
  { screen: 'food', id: 'foodSettings', label: 'Food settings', q: ['#foodTargets', '#foodShow', '#foodPrefs', '#foodVoiceEn', '#foodCloudVoice', '#foodCloudAI', '#foodBowls', '#foodMemory'] },
  { screen: 'brain', label: 'Week, journal and tools', inside: '#mindMental', q: ['#moodCheckGo', '#mindPlus', '#mindToolsHost'] },
  { screen: 'skin', label: 'More for your skin', q: ['#skSun', '#skRate', '#skPhotos', '#skDoctor'] },
  { screen: 'hair', label: 'More for your hair', q: ['#hrFood', '#hrComb', '#hrPull', '#hrLinks', '#hrDoctor'] },
  { screen: 'progress', id: 'meCharts', label: 'Strength and charts', before: '[data-go="report"]', q: ['#statsEmpty', '#statsWrap'] },
  { screen: 'progress', label: 'Rewards, photos and more', before: '#settingsHead',
    q: ['#rewardsCard', '#photoCard', '#learnCard', '#lifeCard'], each: { rewardsCard: 'Rewards', photoCard: 'Progress photos', learnCard: 'Personal to you', lifeCard: 'Your journey' } }, // 27 Dec 2026: the charts have their own name above
];

const anchors = new Map();
const shown = el => el && !el.hidden && (el.childElementCount > 0 || el.textContent.trim() !== '' || el.tagName === 'BUTTON');

function makeFold(id, label) {
  const d = document.createElement('details');
  d.className = 'card fold-more'; d.id = id;
  d.innerHTML = `<summary><span>${label}</span><span class="muted small fold-n"></span></summary><div class="stack fold-body"></div>`;
  if (unfold()) d.open = true;
  return d;
}
function park(el) { // remember where a container lives, so it can go back to exactly that place
  if (!anchors.has(el.id)) { const a = document.createComment(`slot ${el.id}`); el.before(a); anchors.set(el.id, a); }
}
function restore(el) { const a = anchors.get(el.id); if (a && a.nextSibling !== el) a.after(el); }

/* ---------- Home ---------- */
let homeFold, homeBody, brainMore, brainEarly, obs, busy = false;
const EARLY = '[data-bxcard="recovery.early-signal"]', WARN = '.alert, [data-bxcard=support], [data-bxkind=doctor]'; // help and warnings
function arrangeHome() {
  if (busy || !homeFold) return; busy = true;
  try {
    // Brain card: first card stays in #brainHome, the rest move to #brainHomeMore inside the fold.
    // A fresh render puts every card back in #brainHome; only then do the extras move (and replace the old ones).
    const bh = $('#brainHome');
    // The first card is marked once split; an unmarked first card means the module drew #brainHome afresh.
    // The early illness offer has a place of its own (2 Jan 2027), so it can lead Home's one extra card and bring nothing with it.
    if (!bh || bh.hidden) brainEarly.replaceChildren();
    else if (bh.firstElementChild && !bh.firstElementChild.hasAttribute('data-ux-split')) { const e = bh.querySelector(EARLY); brainEarly.replaceChildren(...(e ? [e] : [])); }
    brainEarly.hidden = !brainEarly.childElementCount;
    if (!bh || bh.hidden || !bh.childElementCount) brainMore.replaceChildren();
    else if (!bh.firstElementChild.hasAttribute('data-ux-split')) {
      // A plan change (with its Undo) or the support card always stays on Home, wherever it sits.
      brainMore.replaceChildren(...[...bh.children].slice(1).filter(c => !c.matches('[data-bxcard=plan], [data-bxcard=support]')));
      bh.firstElementChild.setAttribute('data-ux-split', '');
    }
    brainMore.hidden = !brainMore.childElementCount;
    let kept = 0, folded = brainMore.childElementCount + brainEarly.childElementCount;
    for (const id of [...homeOrder(new Date().getHours()), 'guideSlot', ...HOME_LATE]) { // order fits the time of day (js/homeplan.js)
      const el = document.getElementById(id); if (!el || !el.closest('#today')) continue; // only Home's own cards: the posture routine lives on Training (27 Dec 2026)
      park(el);
      if (!shown(el)) { restore(el); continue; }
      if (ALWAYS(el)) restore(el);
      else if (kept < HOME_KEEP) { kept++; restore(el); }
      else { homeBody.appendChild(el); folded++; }
    }
    // Inside the fold, cards keep the order they have on the page.
    for (const id of anchors.keys()) { const el = document.getElementById(id); if (el?.parentElement === homeBody) homeBody.appendChild(el); }
    homeFold.hidden = folded < 1;
    homeFold.querySelector('.fold-n').textContent = folded ? String(folded) : '';
    if (!testOpen()) simpleMore();
  } finally { obs?.takeRecords(); busy = false; }
}
/* 1 Jan 2027 (QK: "it opens with 7 different things... very overwhelming"): no list. Home shows ONE card under the check-in,
   the next one that wants an answer, and "Show another" steps through the rest, so nothing is lost. Today's workout and food
   are in their own tabs. Cards that matter most come first; the ones that only ever wait (a tip, a backup) come last. */
const ON_TOP = ['homeWorkout', 'homeFood'];
const LAST = ['memCard', 'healthNudge', 'brainHome', 'brainHomeMore', 'backupNudge', 'bsHome', 'readyHrv'];
let showing = null;
function simpleMore() {
  const hrv = $('#readyHrv'); if (hrv) { park(hrv); homeBody.append(hrv); }
  let all = [...homeBody.children].filter(el => el.id && !ON_TOP.includes(el.id) && shown(el)), at = el => LAST.indexOf(el.id);
  all.sort((a, b) => at(a) - at(b)); // not in LAST is -1: first, in Home's own order (Array.sort keeps ties in place)
  all = extraOrder(all.map(el => ({ el, early: el === brainEarly, warn: !!el.querySelector(WARN) }))).map(c => c.el);
  const now = all.find(el => el.id === showing) || all[0]; /* only her own tap holds a card; otherwise the first in line leads */
  for (const el of homeBody.children) { if (el === now) delete el.dataset.homewait; else if (el.id) el.dataset.homewait = '1'; }
  homeFold.hidden = !now;
  let next = $('#homeNext');
  if (!next) { next = document.createElement('button'); next.type = 'button'; next.id = 'homeNext'; next.className = 'linkbtn'; next.textContent = 'Show another'; homeFold.append(next); }
  next.hidden = all.length < 2;
  next.onclick = () => { showing = all[(all.indexOf(now) + 1) % all.length].id; arrangeHome(); };
}
function initHome() {
  if (!testOpen()) { document.documentElement.dataset.homesimple = '1'; const mine = $('#bMine'), list = $('#bList')?.closest('.card'), wins = $('#homeWins'); if (mine && list) { mine.before(list); if (wins) mine.after(wins); } } // wins and how points work sit on the leaderboard they explain
  const today = $('#today'), quick = today?.querySelector('.quick'); if (!today || !quick) return;
  homeFold = testOpen() ? makeFold('homeMore', 'More for today') : Object.assign(document.createElement('div'), { id: 'homeMore', className: 'home-one', innerHTML: '<span class="fold-n" hidden></span><div class="stack fold-body"></div>' }); /* an open fold is a page of its own, so the one card has a plain slot */ homeBody = homeFold.querySelector('.fold-body');
  brainMore = document.createElement('div'); brainMore.className = 'stack'; brainMore.id = 'brainHomeMore'; brainMore.hidden = true;
  brainEarly = document.createElement('div'); brainEarly.className = 'stack'; brainEarly.id = 'brainEarly'; brainEarly.hidden = true;
  homeBody.append(brainEarly, brainMore);
  quick.before(homeFold);
  // Remember every slot's place in the page order before anything moves.
  for (const el of today.querySelectorAll(':scope > [id]')) if (HOME_PRIORITY.includes(el.id)) park(el);
  let t = 0;
  const later = () => { clearTimeout(t); t = setTimeout(arrangeHome, 30); };
  obs = new MutationObserver(later);
  obs.observe(today, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  arrangeHome();
}

/* ---------- Other screens ---------- */
/** A named page is offered only while its card is. */
function hideWith(page, card) { const sync = () => { page.hidden = !shown(card); }; sync(); new MutationObserver(sync).observe(card, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true }); }
function initFolds() {
  for (const f of FOLDS) {
    const sec = document.getElementById(f.screen); if (!sec) continue;
    const els = f.q.flatMap(q => [...document.querySelectorAll(q)]); if (!els.length) continue;
    const d = makeFold(f.id || `${f.screen}More`, f.label), body = d.querySelector('.fold-body');
    const at = f.before && sec.querySelector(f.before);
    if (at) at.before(d); else (f.inside && sec.querySelector(f.inside) || sec).appendChild(d);
    // 28 Dec 2026 (QK: short pages): a long list of cards is a list of names, each opening its own card.
    els.forEach(e => { const name = f.each?.[e.id]; if (!name) return body.appendChild(e); const x = makeFold(`${e.id}Page`, name); x.dataset.inner = ''; x.open = testOpen(); x.lastElementChild.append(e); body.append(x); hideWith(x, e); });
  }
}

/** 28 Dec 2026 (QK: short pages): the weekly report is a page of its own inside "Weight and weekly report". */
function initWeekPage() { const w = $('#foodWeek'); if (!w || !w.closest('#foodMore')) return; const x = makeFold('foodWeekPage', 'Weekly report'); x.dataset.inner = ''; x.open = testOpen(); w.before(x); x.lastElementChild.append(w); hideWith(x, w); }

// Something inside a closed fold was opened by a link or a button elsewhere: open the fold around it too.
const openAround = el => { for (let d = el?.closest?.('details.fold-more'); d; d = d.parentElement?.closest('details.fold-more')) d.open = true; };
// The weekly note is drawn already open when it is due (js/food.js); that is not a tap, so it must not open "More" (27 Dec 2026).
export function initUxFold() { document.addEventListener('toggle', e => { if (e.target.open && !e.target.matches('.wk-note, [data-inner]')) openAround(e.target.parentElement); }, true); try { initHome(); initFolds(); initWeekPage(); } catch (e) { console.warn('ux fold', e); } }
