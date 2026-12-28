// Home's scores, standing and wins (QK final brief §4, 19 Dec 2026). Home's order is: the daily name, then this score
// grid, then "My standing", then today's priorities; today's wins and the details sit below the priorities.
//  • renderScores: one compact grid of eight tappable tiles (js/homecard.js scoreTiles). A tap opens one panel with the
//    source, the time window, one reason, one action and where to correct it. A dash for missing data, never a 0.
//  • renderStanding: competition points and ranks, labelled with their period, never mixed with the health scores.
//  • renderScoreCard: draws all three into their own containers (#scoreCard, #homeStanding, #homeWins).
// Before (15–18 Dec): one card held a large health ring, the wins, the standings and a hidden detail grid; Brain and
// Fitness Age showed only after "Details", and Sleep not at all. The turning helix background is gone (no decoration).
// 19 Dec 2026 (QK client-journey brief §2 step 4): Home is now the daily name, the date, ONE current action, then a
// compact strip of at most three measures with usable data (js/homestrip.js; a new client gets an invitation, never
// empty rings). The eight tiles and their explanations are one tap away under "All scores" (#hsAll), and My standing
// shows only on request (#hsStandBtn), or as a compact link for a member with a current rank.
import { scoreTiles, standingView } from './homecard.js';
import { MAX as WMAX } from './leaderboard.js';
import { brainScore } from './brain.js';
import { sleepNeed } from './health.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let standOpen = false, lastStand = null; // My standing: closed until asked for

/* Every score in one place, as small rings (QK, 26 Dec 2026: "all scores should be on the home page... so everyone knows
   what their score is from home"). A tap opens the page it belongs to; no explanation panel. Steps are in Training. The
   four Longevity results are private: js/longevity-ui.js gives them for drawing only and nothing here keeps them. */
let lgMod = null, lgWait = false;
const RINGS = { nutrition: ['Nutrition', 'data-tabgo="food"'], workout: ['Workout', 'data-tabgo="train"'], sleep: ['Sleep', 'data-go="sleep"'], brain: ['Brain', 'data-tabgo="brain"'], recovery: ['Recovery', 'data-scrollto="#readyCard"'], fitness: ['Fitness Age', 'data-go="fitage"'] };
const R = 26, C = 2 * Math.PI * R;
// 27 Dec 2026 (QK: "way too crowded"): one bright empty ring at a time, the next easy one to fill. The other empty rings stay
// quiet, with no plus. Blood, cycle, mood and genes are never the one that asks.
const NEXT = ['nutrition', 'sleep', 'workout', 'rec', 'recovery', 'fit', 'fitness', 'brain'];
export function markNext(list) { const e = r => r.mid === '+', n = NEXT.map(k => list.find(r => r.key === k && e(r))).find(Boolean); return list.map(r => (!e(r) ? r : r === n ? { ...r, cls: ' next' } : { ...r, cls: ' empty', mid: '' })); }
const ringHTML = r => `<button type="button" class="hs-metric${r.cls || ''}" data-score="${r.key}" ${r.attr} aria-label="${esc(r.label)}"><span class="hs-ring"><svg viewBox="0 0 64 64" aria-hidden="true">${r.parts
  ? r.parts.map((p, i) => `<circle cx="32" cy="32" r="${R}" class="hs-part" data-s="${p}" stroke-dasharray="${(C / 5 - 6).toFixed(1)} ${(C * 4 / 5 + 6).toFixed(1)}" transform="rotate(${-90 + i * 72 + 6} 32 32)"/>`).join('')
  : `<circle cx="32" cy="32" r="${R}" class="hs-trk"/>${r.fill > 0 ? `<circle cx="32" cy="32" r="${R}" class="hs-val" stroke-dasharray="${(C * Math.min(1, r.fill)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/>` : ''}`}</svg><b class="num${String(r.mid).length > 3 ? ' long' : ''}">${esc(r.mid)}</b></span><span class="hs-name">${esc(r.name)}${r.word ? `<span class="hs-word">${esc(r.word)}</span>` : ''}</span></button>`;
/** meta = { pending, standing: link label|null, cycle: null (no link) | 'on' | 'off' (hidden while "Hide details on Home" is on) }. */
export function renderScores(el, S, now = Date.now(), pre = null, meta = {}) {
  if (!el) return;
  let br = {}; try { br = brainScore(S, now) || {}; } catch (e) { console.warn('brain score', e); }
  const by = new Map(scoreTiles(pre || {}, br, S).map(t => [t.key, t]));
  const own = k => { const t = by.get(k); if (!t) return null; const [name, attr] = RINGS[k], v = t.value;
    const fill = v == null ? 0 : k === 'sleep' ? v / sleepNeed(S.profile?.age, { minor: S.profile?.ageBand === 'under18' }).minH : k === 'fitness' ? 1 : v / 100;
    return { key: k, name, attr, mid: v == null ? '+' : k === 'sleep' ? `${v}h` : t.text, fill, label: t.label }; };
  let four = null; try { four = lgMod ? lgMod.ringsForHome(S) : undefined; } catch (e) { console.warn('longevity rings', e); four = null; }
  const again = () => renderScores(el, S, Date.now(), pre, meta);
  if (four === undefined && !lgWait) { lgWait = true; import('./longevity-ui.js').then(m => { lgMod = m; again(); }).catch(e => { console.warn('longevity rings', e); }).finally(() => { lgWait = false; }); }
  const top = four === undefined ? [['fit', 'Fitness Age'], ['bio', 'Biological Age'], ['met', 'Metabolic'], ['rec', 'Recovery']].map(([key, name]) => ({ key, name, attr: `data-lgring="${key}"`, mid: '', fill: 0, label: name }))
    : four ? four.map(r => ({ ...r, attr: `data-lgring="${r.key}"` })) : [own('fitness'), own('recovery')];
  // 27 Dec 2026 (QK): the daily four first (Nutrition, Workout, Sleep, Recovery), then the four long-term ones.
  const isRec = r => r?.key === 'rec' || r?.key === 'recovery';
  const list = [own('nutrition'), own('workout'), own('sleep'), top.find(isRec), ...top.filter(r => !isRec(r)), own('brain')].filter(Boolean);
  const act = document.activeElement, focused = el.contains(act) ? act?.dataset?.score || act?.id : null;
  el.innerHTML = `<div class="hs-grid" role="group" aria-label="Your scores">${markNext(list).map(ringHTML).join('')}</div>${meta.pending ? `<span class="small muted">${esc(meta.pending)}</span>` : ''}
    ${meta.standing || meta.cycle === 'on' ? `<div class="hs-links">${meta.standing ? `<button type="button" class="linkbtn small hs-standbtn" id="hsStandBtn" aria-expanded="${standOpen}" aria-controls="homeStanding">${esc(meta.standing)}</button>` : ''}${meta.cycle ? `<button type="button" class="linkbtn small" id="hsCycleBtn" data-go="cycle"${meta.cycle === 'on' ? '' : ' hidden'}>Cycle</button>` : ''}</div>` : ''}`;
  el.onclick = e => {
    if (e.target.closest('#hsStandBtn')) { standOpen = !standOpen; again(); if (lastStand) renderStanding(lastStand.el, lastStand.st, lastStand.opts); return el.querySelector('#hsStandBtn')?.focus({ preventScroll: true }); }
    const lg = e.target.closest('[data-lgring]'); if (lg) { lgMod?.openFromHome(lg.dataset.lgring); document.querySelector('.tabs [data-tab=longevity]')?.click(); setTimeout(() => { const h = document.querySelector('#lgFour h2'); h?.setAttribute('tabindex', '-1'); h?.focus({ preventScroll: true }); }, 60); }
  };
  if (focused) (el.querySelector(`[data-score="${focused}"]`) || el.querySelector('#' + focused))?.focus({ preventScroll: true });
}
/** Sleep and brain results the member already has, in words, for the twin's list (js/twin-home3d.js). Same tiles as the rings. */
export function ownResults(S, pre, now = Date.now()) {
  let br = {}; try { br = brainScore(S, now) || {}; } catch { /* no result */ } const by = new Map(scoreTiles(pre || {}, br, S).map(t => [t.key, t])), v = k => by.get(k)?.value ?? null, hr = (S.vitals || []).filter(x => x?.kind === 'hr' && +x.bpm > 0).at(-1);
  return [v('sleep') != null && { id: 'sleep', text: `${v('sleep')} h` }, v('brain') != null && { id: 'brain', text: `Your last score: ${by.get('brain').text}` }, hr && { id: 'heart', text: `Last pulse: ${Math.round(hr.bpm)} a minute` }].filter(Boolean);
}
/** The compact My standing link: shown when competition is on; names the weekly rank only when it is current. */
export function standingLink(st) {
  const v = standingView(st); if (!v) return null;
  return v.state === 'current' && /^#\d+/.test(v.week.line) ? `My standing · ${v.week.line.split(' · ')[0]} this week` : 'My standing';
}

/** "My standing": this week's and this month's points and rank together. st = homeSummary().standings. */
export function renderStanding(el, st, opts = {}) {
  if (!el) return;
  const v = standingView(st);
  lastStand = { el, st, opts };
  el.hidden = !v || !standOpen; if (!v) { el.innerHTML = ''; return; } // on request only (journey brief, 19 Dec 2026)
  const focused = el.contains(document.activeElement) ? document.activeElement?.dataset?.board : null;
  el.dataset.state = v.state;
  el.innerHTML = `<div class="hs-head"><h2 class="eyebrow hs-title" id="hsStandTitle">My standing</h2><span class="small muted hs-cap">Points, not health scores</span></div>
    <div class="hs-stand" role="group" aria-labelledby="hsStandTitle">
      <button type="button" class="hs-st" data-board="week" aria-label="${esc(`This week (${v.week.head}): ${v.week.points}, ${v.week.line}${v.week.gap ? `, ${v.week.gap}` : ''}. Open the weekly leaderboard`)}">
        <span class="hs-st-h small muted">${esc(v.week.head)}</span><span class="small"><b>${esc(v.week.points)}</b> · ${esc(v.week.line)}</span>${v.week.gap ? `<span class="small muted">${esc(v.week.gap)}</span>` : ''}</button>
      <button type="button" class="hs-st" data-board="month" aria-label="${esc(`This month (${v.month.head}): ${v.month.line}. Open the monthly leaderboard`)}">
        <span class="hs-st-h small muted">${esc(v.month.head)}</span><span class="small">${esc(v.month.line)}</span></button>
    </div>${v.note ? `<p class="small muted hs-note">${esc(v.note)}</p>` : ''}`;
  el.onclick = e => { const b = e.target.closest('[data-board]'); if (b && el.contains(b)) opts.onBoard?.(b.dataset.board); };
  if (focused) el.querySelector(`[data-board="${focused}"]`)?.focus({ preventScroll: true });
}

const WLABEL = { train: 'Training', food: 'Food plan', steps: 'Steps', fitness: 'Fitness Age', recovery: 'Recovery', sleep: 'Sleep', mind: 'Stress & mind' };
const child = (el, cls) => { let c = el.querySelector(':scope > .' + cls); if (!c) { c = document.createElement('div'); c.className = cls; el.appendChild(c); } return c; };

/**
 * Home's scores (brief §4). sum = homecard.homeSummary(), opts = { scores, week, standEl, winsEl, onBoard(range),
 * onToggle(open), onPref(key, value), cheer (a win id celebrated now) }. el is #scoreCard; standEl and winsEl are
 * #homeStanding and #homeWins (when missing, they are drawn inside el). Each part is drawn on its own: a failing part
 * leaves the others in place.
 */
export function renderScoreCard(el, S, sum, opts = {}) {
  if (!el || !sum) return;
  const part = (name, f) => { try { return f(); } catch (e) { console.warn('score card ' + name, e); return ''; } };
  const r = sum.ring, w = sum.wins || { count: 0, line: '', top: [] };
  const cheer = opts.cheer && w.top.find(x => x.id === opts.cheer);
  el.classList.remove('dna-card'); el.classList.add('home-score');
  const gridEl = opts.standEl || opts.winsEl ? el : child(el, 'hs-scores');
  const caption = r.state === 'score' ? `Last 7 days · ${r.coverage}` : r.title; // the first step lives in each tile's panel
  part('grid', () => renderScores(gridEl, S, Date.now(), opts.scores || {}, { caption, pending: r.pending ? `${r.pending} new entr${r.pending === 1 ? 'y' : 'ies'} waiting for the phone's clock` : '', standing: part('link', () => standingLink(sum.standings)) || null, cycle: opts.cycle || null }));
  part('standing', () => renderStanding(opts.standEl || child(el, 'hs-standing'), sum.standings, { onBoard: opts.onBoard }));
  const wl = opts.winsEl || child(el, 'hs-winbox');
  wl.hidden = false;
  const focusKey = wl.contains(document.activeElement) ? document.activeElement?.dataset?.hs : null;
  wl.innerHTML = `<button type="button" class="hs-wins${cheer ? ' hs-cheer' : ''}${S.prefs?.celebrations === false ? ' no-anim' : ''}" data-hs="wins" aria-expanded="${!!opts.winsOpen}"><span class="hs-wins-n" aria-hidden="true">${w.count ? '✓' : '·'}</span><span>${esc(w.line)}</span><span class="hs-see small muted">${opts.winsOpen ? 'Hide my wins' : 'See my wins'}</span></button>
    ${cheer ? `<span class="sr-only" role="status">Win: ${esc(cheer.title)}</span>` : ''}
    ${sum.ack && !w.top.some(x => x.title === sum.ack.text) ? `<div class="hs-ack"><p class="small" style="margin:0" data-hs-ack="${esc(sum.ack.key || '')}">${esc(sum.ack.text)}</p>
      ${sum.ack.why ? `<details class="hs-why small"><summary>Why?</summary><span class="muted">${esc(sum.ack.why)}</span></details>` : ''}
      ${sum.ack.action ? `<button type="button" class="ghost small" data-hs="act:${esc(sum.ack.action.id)}">${esc(sum.ack.action.label)}</button>` : ''}</div>`
      : sum.ack && (sum.ack.why || sum.ack.action) ? `<div class="hs-ack">${sum.ack.why ? `<details class="hs-why small"><summary>Why?</summary><span class="muted">${esc(sum.ack.why)}</span></details>` : ''}${sum.ack.action ? `<button type="button" class="ghost small" data-hs="act:${esc(sum.ack.action.id)}">${esc(sum.ack.action.label)}</button>` : ''}</div>` : ''}
    <div class="hs-winlist" ${opts.winsOpen ? '' : 'hidden'}>${(opts.history ? [] : w.top).map(x => `<div class="hs-win"><b>${esc(x.title)}</b><span class="small muted">${esc(x.why)}${x.selfReport ? ' Self-reported.' : ''}</span></div>`).join('')}
      ${opts.winsOpen && opts.history ? part('history', () => opts.history()) : ''}</div>
    ${sum.next ? `<p class="hs-next small"><span class="eyebrow">Next</span> ${esc(sum.next.line)}</p>` : ''}
    <button type="button" class="linkbtn small hs-more" data-hs="open" aria-expanded="${!!sum.open}">${sum.open ? 'Hide points and settings' : 'How points work and settings'}</button>
    <div class="hs-detail" ${sum.open ? '' : 'hidden'}>
      ${part('points', () => opts.week ? `<div class="hs-points"><span class="eyebrow">How my points were earned · this week</span>
        <p class="small muted" style="margin:2px 0 6px">Points reward actions in your control. They are not a measure of who is healthiest. Your private scores above can go up and down; your points only count what you did.</p>
        ${Object.entries(opts.week.parts).map(([k, v]) => `<div class="hs-pt"><span>${WLABEL[k] || k}</span><b>${v}/${WMAX[k]}</b></div>`).join('')}
        <p class="small muted" style="margin:6px 0 0">Brain, mood, symptoms and cycle stay private and add no points.</p></div>` : '')}
      <div class="hs-prefs small"><label class="check"><input type="checkbox" data-hpref="celebrations" ${S.prefs?.celebrations === false ? '' : 'checked'}> Celebrate wins</label>
        <label class="check"><input type="checkbox" data-hpref="hideCompetition" ${S.prefs?.hideCompetition ? 'checked' : ''}> Hide competition on Home</label>
        <label class="check"><input type="checkbox" data-hpref="shareUsage" ${S.prefs?.shareUsage === true ? 'checked' : ''}> Share usage counts with Shred (linked to your account; how often screens are opened, from today on; never health data or what you log)</label>
        <span class="muted">Coach voice and sounds: the speaker button at the top.</span></div>
    </div>`;
  wl.onclick = e => {
    if (opts.onHistory?.(e)) return; // "See my wins" history: log, move or delete a walk (js/winstory-ui.js)
    const b = e.target.closest('[data-hs]'); if (!b || !wl.contains(b)) return;
    if (b.dataset.hs.startsWith('act:')) return opts.onAction?.(b.dataset.hs.slice(4));
    if (b.dataset.hs === 'open') return opts.onToggle?.(!sum.open);
    if (b.dataset.hs === 'wins') { opts.winsOpen = !opts.winsOpen; opts.onWins?.(opts.winsOpen); renderScoreCard(el, S, sum, opts); wl.querySelector('[data-hs=wins]')?.focus(); }
  };
  wl.onchange = e => { if (opts.onHistory?.(e)) return; const i = e.target.closest('[data-hpref]'); if (i) opts.onPref?.(i.dataset.hpref, i.checked); };
  wl.onsubmit = e => { opts.onHistory?.(e); };
  if (focusKey) wl.querySelector(`[data-hs="${focusKey}"]`)?.focus({ preventScroll: true });
}

/** One line for the coach: chips coloured by band. */
export function scoreChips(raw) {
  if (!raw || typeof raw !== 'object') return '–';
  const num = v => Number.isFinite(v) ? Math.round(v) : null;
  const sc = Object.fromEntries(['health', 'nutrition', 'recovery', 'activity', 'workout', 'fitnessAge', 'age'].map(k => [k, num(raw[k])]));
  const c = v => v == null ? 'none' : v >= 75 ? 'good' : v >= 50 ? 'mid' : 'low';
  const chip = (label, v) => `<span class="sc-chip ${c(v)}">${label} ${v ?? '–'}</span>`;
  return [chip('Health', sc.health), chip('Nutrition', sc.nutrition), chip('Recovery', sc.recovery), chip('Activity', sc.activity), chip('Workout', sc.workout),
    sc.fitnessAge != null ? `<span class="sc-chip ${sc.fitnessAge <= sc.age ? 'good' : sc.fitnessAge - sc.age <= 5 ? 'mid' : 'low'}">Fitness age ${sc.fitnessAge}${sc.age ? ` (${sc.age})` : ''}</span>` : ''].join(' ');
}
