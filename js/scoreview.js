// The score card on Today: health score ring, fitness age, and four scores. Tap one to see why and the one fix.
// Since 15 Dec 2026 (Home, daily wins and leaderboard brief §2) the card is always on Home, straight under the
// greeting: a compact summary (renderScoreCard) on top, and these details one tap away.
import { allScores, band } from './scores.js';
import { standingsText } from './homecard.js';
import { MAX as WMAX } from './leaderboard.js';
import { brainScore } from './brain.js';
import { heroScan } from './hero.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NAMES = { nutrition: 'Nutrition', recovery: 'Recovery', activity: 'Activity', workout: 'Workout', brain: 'Brain' };
let open = null;

const ring = (score, cls) => {
  const C = 2 * Math.PI * 42, v = score ?? 0;
  return `<svg viewBox="0 0 100 100" class="sc-ring ${cls}" role="img" aria-label="Health score ${score ?? 'not yet'}">
    <circle cx="50" cy="50" r="42" class="trk"/><circle cx="50" cy="50" r="42" class="val" stroke-dasharray="${(C * v / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>
    <text x="50" y="50" class="num">${score ?? '–'}</text><text x="50" y="67" class="lbl">/ 100</text></svg>`;
};

export function renderScores(el, S, now = Date.now(), pre = null) {
  if (!el) return;
  const s = pre || allScores(S, now), h = s.health, fa = s.fitness;
  // The Brain score sits beside the others on the main page. It is shown, not mixed into the Health score.
  const br = brainScore(S, now), bd = br.detail;
  s.brain = { score: br.score, band: band(br.score), fix: br.fix, why: br.score == null ? 'No brain training yet.' : `This week: moved on ${bd.moveDays} day${bd.moveDays === 1 ? '' : 's'}${bd.sleepH != null ? `, about ${bd.sleepH} hours of sleep` : ''}, ${bd.calm} calm session${bd.calm === 1 ? '' : 's'}, ${bd.speed + bd.games} brain drill${bd.speed + bd.games === 1 ? '' : 's'}.` };
  const tile = (key, v) => `<button type="button" class="sc-tile ${v.band.id} ${open === key ? 'open' : ''}" data-score="${key}" aria-expanded="${open === key}">
      <span class="sc-name">${NAMES[key]}</span><b class="num">${v.score ?? '–'}</b><span class="sc-band">${esc(v.band.label)}</span></button>`;
  const detail = key => {
    const v = key === 'health' ? h : s[key];
    return `<div class="sc-detail ${v.band.id}"><b>${key === 'health' ? 'Health score' : NAMES[key]}: ${esc(v.band.label)}</b><p class="small">${esc(v.why)}</p><p class="small"><b>${v.score != null && v.score < 50 ? 'Fix first: ' : 'Next step: '}</b>${esc(v.fix)}</p></div>`;
  };
  if (fa.hidden && open==='fitness') open=null;
  const faLabel = fa.tested ? 'Fitness age · ' + new Date(fa.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Fitness age';
  // Dark "genes" hero (QK, 2026-11-30): fitness age glowing in front of a turning particle helix, scores as glass tiles.
  el.classList.add('dna-card');
  const faBig = fa.age != null ? `<b class="num">${fa.age}</b><span>${fa.diff <= -3 ? `${-fa.diff} years younger than you are` : fa.diff >= 3 ? `${fa.diff} years older than you are` : 'about your real age'}</span>` : `<b class="num">?</b><span>Add your ${esc(fa.missing.join(' and '))}</span>`;
  el.innerHTML = `<canvas class="hero-canvas" data-hero="helix" aria-hidden="true"></canvas>
    <div class="dna-top"><button type="button" class="dna-age" ${fa.hidden ? 'hidden' : ''} data-score="fitness" aria-expanded="${open === 'fitness'}"><span class="sc-name">${esc(faLabel)}</span>${faBig}</button>
      <span class="dna-when">Your scores · last 7 days</span></div>
    <div class="sc-top">
      <button type="button" class="sc-health ${h.band.id}" data-score="health" aria-expanded="${open === 'health'}">${ring(h.score, h.band.id)}<span><span class="sc-name">Health score</span><span class="sc-band">${esc(h.band.label)}</span></span></button>
    </div>
    ${(() => { const has = Object.keys(NAMES).filter(k => s[k].score != null), none = Object.keys(NAMES).filter(k => s[k].score == null);
      const list = n => n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0];
      // Only scores with data get a tile; the rest are one line, so the card isn't a wall of "not enough data".
      return `${has.length ? `<div class="sc-grid">${has.map(k => tile(k, s[k])).join('')}</div>` : ''}${none.length ? `<p class="dna-wait small">${esc(list(none.map(k => NAMES[k])))} fill${none.length === 1 ? 's' : ''} in as you train and log.</p>` : ''}`; })()}
    ${open === 'fitness' ? `<div class="sc-detail mid"><b>${esc(faLabel)}</b><p class="small">${fa.tested ? 'This estimates aerobic fitness from your last confirmed details. It cannot measure cellular age.' : 'Confirm your measurements and activity to get a fitness estimate.'} ${fa.needsUpdate ? 'Would you like to update it?' : ''} <button type="button" class="linkbtn" data-go="fitage">Review fitness age</button></p></div>` : open ? detail(open) : ''}`;
  heroScan(el);
  el.onclick = e => { const b = e.target.closest('[data-score]'); if (!b) return; open = open === b.dataset.score ? null : b.dataset.score; renderScores(el, S, now); };
}

const WLABEL = { train: 'Training', food: 'Food plan', steps: 'Steps', fitness: 'Fitness Age', recovery: 'Recovery', sleep: 'Sleep', mind: 'Stress & mind' };
const ringSmall = (r) => {
  const C = 2 * Math.PI * 42, v = r.score ?? 0;
  return `<svg viewBox="0 0 100 100" class="sc-ring hs-ring-svg ${r.band}" aria-hidden="true"><circle cx="50" cy="50" r="42" class="trk"/>${v > 0 ? `<circle cx="50" cy="50" r="42" class="val" stroke-dasharray="${(C * v / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}<text x="50" y="52" class="num">${r.score ?? '–'}</text></svg>`;
};

/**
 * Home's score card (brief §2): summary always visible, details behind one tap. sum = homecard.homeSummary(),
 * opts = { scores, week, onBoard(range), onToggle(open), onPref(key, value), cheer (a win id celebrated now) }.
 * Each part is drawn on its own: a failing part leaves the shell, the wins and the next action in place.
 */
export function renderScoreCard(el, S, sum, opts = {}) {
  if (!el || !sum) return;
  const part = (name, f) => { try { return f(); } catch (e) { console.warn('score card ' + name, e); return ''; } };
  const r = sum.ring, w = sum.wins || { count: 0, line: '', top: [] }, st = sum.standings, txt = part('standings', () => standingsText(st)) || null;
  const cheer = opts.cheer && w.top.find(x => x.id === opts.cheer);
  const ringLabel = r.state === 'score' ? `Your progress over the last 7 days: ${r.score} out of 100, ${r.coverage}${r.updated ? `, updated ${r.updated}` : ''}` : `${r.title}. ${r.start}`;
  el.classList.remove('dna-card'); el.classList.add('home-score');
  el.innerHTML = `<button type="button" class="hs-sum" data-hs="open" aria-expanded="${!!sum.open}" aria-label="${esc(ringLabel)}. ${sum.open ? 'Hide' : 'Show'} details">
      <span class="hs-ring">${ringSmall(r)}</span>
      <span class="hs-txt"><span class="eyebrow">${esc(r.title)}</span>
        ${r.state === 'score' ? `<span class="hs-meta small muted">${esc(r.coverage)}${r.updated ? ` · updated ${esc(r.updated)}` : ''}</span>` : `<span class="hs-start small">${esc(r.start)}</span>`}
        ${r.pending ? `<span class="hs-meta small muted">${r.pending} new entr${r.pending === 1 ? 'y' : 'ies'} waiting for the phone's clock</span>` : ''}</span>
      <span class="hs-chev small muted" aria-hidden="true"><span class="hs-chev-t">${sum.open ? 'Less' : 'Details'}</span> ${sum.open ? '▴' : '▾'}</span>
    </button>
    <button type="button" class="hs-wins${cheer ? ' hs-cheer' : ''}${S.prefs?.celebrations === false ? ' no-anim' : ''}" data-hs="wins" aria-expanded="${!!opts.winsOpen}"><span class="hs-wins-n" aria-hidden="true">${w.count ? '✓' : '·'}</span><span>${esc(w.line)}</span><span class="hs-see small muted">${opts.winsOpen ? 'Hide my wins' : 'See my wins'}</span></button>
    ${cheer ? `<span class="sr-only" role="status">Win: ${esc(cheer.title)}</span>` : ''}
    ${sum.ack && !w.top.some(x => x.title === sum.ack.text) ? `<div class="hs-ack"><p class="small" style="margin:0" data-hs-ack="${esc(sum.ack.key || '')}">${esc(sum.ack.text)}</p>
      ${sum.ack.why ? `<details class="hs-why small"><summary>Why?</summary><span class="muted">${esc(sum.ack.why)}</span></details>` : ''}
      ${sum.ack.action ? `<button type="button" class="ghost small" data-hs="act:${esc(sum.ack.action.id)}">${esc(sum.ack.action.label)}</button>` : ''}</div>`
      : sum.ack && (sum.ack.why || sum.ack.action) ? `<div class="hs-ack">${sum.ack.why ? `<details class="hs-why small"><summary>Why?</summary><span class="muted">${esc(sum.ack.why)}</span></details>` : ''}${sum.ack.action ? `<button type="button" class="ghost small" data-hs="act:${esc(sum.ack.action.id)}">${esc(sum.ack.action.label)}</button>` : ''}</div>` : ''}
    <div class="hs-winlist" ${opts.winsOpen ? '' : 'hidden'}>${(opts.history ? [] : w.top).map(x => `<div class="hs-win"><b>${esc(x.title)}</b><span class="small muted">${esc(x.why)}${x.selfReport ? ' Self-reported.' : ''}</span></div>`).join('')}
      ${opts.winsOpen && opts.history ? part('history', () => opts.history()) : ''}</div>
    ${txt ? `<div class="hs-stand" role="group" aria-label="Your standings">
      <button type="button" class="hs-st" data-board="week" aria-label="${esc(txt.week)}. Open this week's leaderboard">${esc(txt.week)}</button>
      <button type="button" class="hs-st" data-board="month" aria-label="${esc(txt.month)}. Open this month's leaderboard">${esc(txt.month)}</button></div>` : ''}
    ${sum.next ? `<p class="hs-next small"><span class="eyebrow">Next</span> ${esc(sum.next.line)}</p>` : ''}
    <div class="hs-detail" ${sum.open ? '' : 'hidden'}><div class="hs-scores"></div>
      ${part('points', () => opts.week ? `<div class="hs-points"><span class="eyebrow">How my points were earned · this week</span>
        <p class="small muted" style="margin:2px 0 6px">Points reward actions in your control. They are not a measure of who is healthiest. Your private scores above can go up and down; your points only count what you did.</p>
        ${Object.entries(opts.week.parts).map(([k, v]) => `<div class="hs-pt"><span>${WLABEL[k] || k}</span><b>${v}/${WMAX[k]}</b></div>`).join('')}
        <p class="small muted" style="margin:6px 0 0">Brain, mood, symptoms and cycle stay private and add no points.</p></div>` : '')}
      <div class="hs-prefs small"><label class="check"><input type="checkbox" data-hpref="celebrations" ${S.prefs?.celebrations === false ? '' : 'checked'}> Celebrate wins</label>
        <label class="check"><input type="checkbox" data-hpref="hideCompetition" ${S.prefs?.hideCompetition ? 'checked' : ''}> Hide competition on Home</label>
        <label class="check"><input type="checkbox" data-hpref="shareUsage" ${S.prefs?.shareUsage === true ? 'checked' : ''}> Share usage counts with Shred (linked to your account; how often screens are opened, from today on; never health data or what you log)</label>
        <span class="muted">Coach voice and sounds: the speaker button at the top.</span></div>
    </div>
    ${sum.open ? '<button type="button" class="linkbtn small hs-more" data-hs="open" aria-expanded="true">Hide details</button>' : ''}`;
  if (sum.open) part('details', () => renderScores(el.querySelector('.hs-scores'), S, Date.now(), opts.scores));
  el.onclick = e => {
    if (opts.onHistory?.(e)) return; // "See my wins" history: log, move or delete a walk (js/winstory-ui.js)
    const b = e.target.closest('[data-hs],[data-board]'); if (!b || !el.contains(b) || b.closest('.hs-scores')) return;
    if (b.dataset.hs?.startsWith('act:')) return opts.onAction?.(b.dataset.hs.slice(4));
    if (b.dataset.board) return opts.onBoard?.(b.dataset.board);
    if (b.dataset.hs === 'open') return opts.onToggle?.(!sum.open);
    if (b.dataset.hs === 'wins') { opts.winsOpen = !opts.winsOpen; opts.onWins?.(opts.winsOpen); renderScoreCard(el, S, sum, opts); el.querySelector('[data-hs=wins]')?.focus(); }
  };
  el.onchange = e => { if (opts.onHistory?.(e)) return; const i = e.target.closest('[data-hpref]'); if (i) opts.onPref?.(i.dataset.hpref, i.checked); };
  el.onsubmit = e => { opts.onHistory?.(e); };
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
