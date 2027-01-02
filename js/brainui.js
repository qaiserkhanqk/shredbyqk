// Brain screen: Brain score, today's brain step, games (Speed Flash, Memory Grid, Colour Clash, Verse Order), reflex games,
// the reaction and attention lab, mind tools (worry time, grounding), Quran memorisation with spaced review, Sukoon,
// and 2-minute lessons. Logic lives in js/brain.js and js/mind.js.
import { renderHub } from './mind-hub.js';
import { simple } from './steps.js'; // the simple layout members see (1 Jan 2027)
import * as B from './brain.js';
import { may } from './food-names.js';
import { sleepRecent } from './daily-inputs.js';
import { MIND, stamp, realGame, realGames } from './alertness.js';
import * as M from './mind.js';
import * as RF from './reflect.js';
import { distressed } from './mood.js';
import { faithOn } from './calm.js'; // 22 Dec 2026 (five-star, Mind): faith wording only for someone who chose it
import * as RP from './readplay.js';
import { band } from './scores.js';
import { isCrisis, isDistress } from './muhammad-safety.js';
import * as AP from './assistant-policy.js'; // the one shared safety and intent policy (23 Dec 2026)
import * as JB from './journal-bounds.js'; // the four kinds of writing, the journal's opt-in, export and delete (23 Dec 2026)
import * as UN from './urgent-note.js';
import { crisisLine } from './safety.js';
import { ayahUrls, RECITERS } from './sukoon.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
let ctx; // { S, persist, toast, go }
let Q = null; // Quran data (data/quran-hifz.json), loaded on first use
let openSet = null;

const brain = () => {
  const b = (ctx.S.brain ||= {});
  b.drills ||= []; b.games ||= []; b.lessons ||= {}; b.quran ||= {}; b.reviews ||= [];
  return b;
};
const reciter = () => ctx.S.calmPrefs?.reciter || RECITERS[0].id;
async function quran() {
  if (Q) return Q;
  const r = await fetch('data/quran-hifz.json');
  Q = await r.json();
  return Q;
}
const extra = {}; // whole surahs from the reader, for memorising any surah (id "s<number>")
const setById = id => Q?.sets.find(s => s.id === id) || extra[id];
const pad3 = n => String(n).padStart(3, '0');
const surahFiles = {};
/** One surah of the full Quran (data/quran/NNN.json), cached. */
export function loadSurah(n) {
  return (surahFiles[n] ||= fetch(`data/quran/${pad3(n)}.json`).then(r => { if (!r.ok) throw new Error('surah ' + n); return r.json(); }).catch(e => { delete surahFiles[n]; throw e; }));
}
let indexP = null;
export const quranIndex = () => (indexP ||= fetch('data/quran/index.json').then(r => r.json()).catch(e => { indexP = null; throw e; }));
/** A memorisation set by id: the short-surah sets, or any whole surah loaded from the reader. */
async function getSet(id) {
  await quran();
  if (setById(id)) return setById(id);
  const m = /^s(\d+)$/.exec(id || ''); if (!m) return null;
  const d = await loadSurah(+m[1]);
  return (extra[id] = { id, s: d.s, name: d.name, meaning: d.meaning, arName: d.arName, ayahs: d.ayahs.map(({ a, ar, en }) => ({ a, ar, en })) });
}
const NICE = { 'Al-Faatiha': 'Al-Fatiha', 'Al-Ikhlaas': 'Al-Ikhlas', 'An-Naas': 'An-Nas', 'Al-Kaafiroon': 'Al-Kafirun', 'Al-Maa\'un': 'Al-Ma\'un', 'At-Takaathur': 'At-Takathur', 'Al-Qaari\'a': 'Al-Qari\'ah', 'Al-Aadiyaat': 'Al-\'Adiyat', 'Az-Zalzala': 'Az-Zalzalah', 'Ad-Dhuhaa': 'Ad-Duha', 'Quraish': 'Quraysh' };
const nice = set => NICE[set.name] || set.name;
const ref = (set, a) => `${set.s}:${a}`;

/* ---------- Audio: one element, unlocked by the tap that starts it ---------- */
let audio = null, audioStop = null;
export function playAyah(s, a, times = 1, onEnd) {
  stopAudio();
  audio ||= new Audio();
  const urls = ayahUrls(s, a, reciter());
  let left = times, u = 0, stopped = false;
  const play = () => { audio.src = urls[u]; audio.play().catch(() => {}); };
  audio.onended = () => { if (stopped) return; if (--left > 0) { u = 0; play(); } else { audioStop = null; onEnd?.(); } };
  audio.onerror = () => { if (stopped) return; if (++u < urls.length) play(); else { ctx.toast('Couldn\'t load the recitation. Check your connection.'); onEnd?.(); } };
  audioStop = () => { stopped = true; audio.pause(); };
  play();
}
export function stopAudio() { audioStop?.(); audioStop = null; }

/* ---------- Overlay (dark session screen) ---------- */
const ov = () => $('#brainPlay');
function openOverlay(title, html) {
  ov().hidden = false;
  if (run) title = `${Math.min(run.i + 1, run.ids.length)} of ${run.ids.length} · ${title}`;
  // A back button like every other test screen (QK, 2026-12-09: "the reaction test has no back button"),
  // named after the screen it returns to.
  const under = document.querySelector('.screen.on')?.id, to = under === 'brain' ? 'Mind' : /^(quran|reader)/.test(under || '') ? 'Quran' : 'Back';
  ov().innerHTML = `<div class="live-inner scroll"><button type="button" class="back" id="bpClose">‹ ${to}</button><div class="live-top"><div><span class="eyebrow">${esc(title)}</span><div class="set num" id="bpClock"></div></div><button type="button" class="linkbtn support-top" id="bpHelp">Help now</button></div><div class="stack bp-body" id="bpBody">${html}</div></div>`;
  $('#bpClose').onclick = closeOverlay;
  // Help now from every full-screen Mind tool (ux audit 18 Dec 2026): close the tool (stops its timers and audio), then Help.
  $('#bpHelp').onclick = () => { closeOverlay(); ctx.go?.('help'); };
}
let overlayCleanup = null;
function closeOverlay() { run = null; clearTimeout(runT); overlayCleanup?.(); overlayCleanup = null; stopAudio(); ov().hidden = true; ov().innerHTML = ''; renderBrain(); if ($('#quran')?.classList.contains('on')) renderQuran(); }
const body = () => $('#bpBody');

/* ---------- Three short games from one Start (27 Dec 2026; the choice and the words are in js/brain.js RUN) ----------
   Each game is the same game with its own scoring and saving. In a run, runNext() is called right after a game has
   saved its result: it takes that record and opens the next game in place of the game's own result page. Leaving at any
   time (Back, Help now) ends the run; what was finished is already saved. */
let run = null, runT = null; // { ids, i, results, before }
const RUN_START = { grid: ['#mgGo', 'click'], clash: ['#ccGo', 'click'], lights: ['#loPad', 'pointerdown'], batak: ['#bkGo', 'click'], track: ['#tkGo', 'click'], gonogo: ['#gnPad', 'pointerdown'], choice: ['#crGo', 'click'], edge: ['#egGo', 'click'], timing: ['#ttPad', 'pointerdown'] };
const RUN_GAMES = { grid: () => startGrid(), clash: () => startClash(), lights: () => startLights(), batak: () => startBatak(), track: () => startTrack(), gonogo: () => startGoNoGo(), choice: () => startChoice(), edge: () => startEdge(), timing: () => startTiming() };
function startRun() {
  run = { ids: B.runPicks(ctx.S, Date.now()).map(g => g.id), i: 0, results: [], before: [...brain().games] };
  openRunGame(true);
}
/** Opens the run's current game. The first, and any game new to this person, waits for their tap; the others start by themselves. */
function openRunGame(first = false) {
  clearTimeout(runT); overlayCleanup?.(); overlayCleanup = null;
  const mine = run, id = run.ids[run.i];
  RUN_GAMES[id]();
  if (first || !B.playedBefore(mine.before, id)) return;
  const [sel, type] = RUN_START[id], el = $(sel), clock = $('#bpClock'), end = Date.now() + B.RUN.readMs;
  let started = false; el.addEventListener(type, () => { started = true; clearTimeout(runT); }, { once: true, capture: true });
  const tick = () => {
    if (started || run !== mine || !el.isConnected) return;
    if (document.hidden) { clock.textContent = ''; return; } // away from the app: it waits for a tap
    const left = end - Date.now();
    if (left <= 0) { clock.textContent = ''; return void el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true })); }
    clock.textContent = `Starts in ${Math.ceil(left / 1000)}`; runT = setTimeout(tick, 200);
  };
  tick();
}
/** After a game has saved. True when a run is on: the caller then leaves its own result page out. */
function runNext(id) {
  if (!run || run.ids[run.i] !== id) return false;
  const mine = run, rec = brain().games.at(-1); mine.results.push(rec); mine.i++;
  const last = mine.i >= mine.ids.length, line = B.runLine(rec, mine.before);
  overlayCleanup?.(); overlayCleanup = null; $('#bpClock').textContent = '';
  body().innerHTML = `<div class="stack" role="status"><h2 class="display h2" style="margin:0">${esc(line.value)}</h2><p class="muted" style="margin:0">${esc(line.name)}</p></div>`;
  runT = setTimeout(() => { if (run === mine) last ? finishRun() : openRunGame(); }, B.RUN.pauseMs);
  return true;
}
function finishRun() {
  const lines = run.results.map(r => B.runLine(r, run.before)); run = null;
  openOverlay('Three short games', `<div class="stack" id="runDone" role="status"><h2 class="display h2" style="margin:0">All three done</h2>
    <div class="kv">${lines.map(l => `<span>${esc(l.name)}${l.best ? ' <small class="muted">· new best</small>' : ''}</span><span class="num">${esc(l.value)}</span>`).join('')}</div></div>
    <button class="cta" type="button" id="runFin">Done</button>`);
  $('#runFin').onclick = closeOverlay;
}

let quranAsked = false;
export function initBrain(c) {
  ctx = c; brain();
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-brain]'); if (!a) return;
    const [act, arg] = a.dataset.brain.split(':');
    ({ speed: startSpeed, grid: startGrid, clash: startClash, lights: startLights, batak: startBatak, track: startTrack,
      pvt: startPvt, gonogo: startGoNoGo, choice: startChoice, edge: startEdge, timing: startTiming, nback: startNback, worry: openWorryTime, ground: openGrounding, gratitude: openGratitude, journal: () => openJournal(a.dataset.jprompt), imagery: () => openImagery(arg), drills: openDrills, readplay: openReadPlay, order: () => startOrder(arg), lesson: () => openLesson(arg), recall: () => openRecall(arg),
      review: startReview, learn: () => startLearn(arg), set: () => { openSet = arg; getSet(arg).then(() => ctx.go('quran')).catch(() => ctx.toast('Couldn\'t load that surah. Check your connection.')); }, sets: () => { openSet = null; renderQuran(); },
      listen: () => listenSet(arg), play: () => { const [sid, n] = arg.split('-'); const set = setById(sid); playAyah(set.s, +n); }, reader: () => ctx.go('reader'),
      next: () => doNext(), run: startRun, games: showGames, quran: () => { openSet = null; ctx.go('quran'); } }[act] || (() => {}))();
  });
}

/* ---------- Brain hub ---------- */
const ring = (score, cls) => {
  const C = 2 * Math.PI * 42, v = score ?? 0;
  return `<svg viewBox="0 0 100 100" class="sc-ring ${cls}" role="img" aria-label="Brain score ${score ?? 'not yet'}">
    <circle cx="50" cy="50" r="42" class="trk"/><circle cx="50" cy="50" r="42" class="val" stroke-dasharray="${(C * v / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>
    <text x="50" y="50" class="num">${score ?? '–'}</text><text x="50" y="67" class="lbl">/ 100</text></svg>`;
};

export async function renderBrain() {
  const el = $('#brainMain'); if (!el) return;
  const S = ctx.S, b = brain(), now = Date.now();
  const sc = B.brainScore(S, now), bd = band(sc.score), nx = B.brainNext(S, [], now), prog = B.speedProgram(b.drills, now);
  // 27 Dec 2026: where the main button used to open one game, it now starts three in a row; on other days they are one row below it.
  const picks = nx.first ? null : B.runPicks(S, now), runMain = nx.kind === 'game' && !nx.first, runLen = picks ? `About ${B.runMinutes(picks)} min` : '';
  if (runMain) Object.assign(nx, { title: 'Three short games', sub: picks.map(g => g.name).join(', '), dur: runLen, cta: 'Start three games' });
  const best = B.bests(b.games), lastSpeed = [...b.drills].filter(d => d.kind === 'speed').sort((x, y) => y.at - x.at)[0];
  const due = B.dueCards(b.quran, now).length, lq = B.lessonQueue(b.lessons, now);
  // Draw straight away; the Quran list fills in when its data arrives (on a slow connection this used to hold the whole screen back).
  if (!Q && !quranAsked) { quranAsked = true; quran().then(() => renderBrain()).catch(() => {}); }
  const learning = Q ? Q.sets.map(s => ({ s, p: B.setProgress(s, b.quran) })).filter(x => x.p.started) : [];
  const pill = k => { const v = sc.pillars[k]; return `<div class="bs-pill"><span>${(simple() && { drill: 'Games', learn: 'Learn' }[k]) || B.PILLAR_NAMES[k]}</span><span class="bs-bar"><i style="width:${v ?? 0}%"></i></span><b class="num">${v ?? '–'}</b></div>`; };
  const dots = prog.of ? `<div class="bs-dots" role="img" aria-label="${prog.done} of ${prog.of} sessions">${Array.from({ length: prog.of }, (_, i) => `<i class="${i < prog.done ? 'on' : ''}"></i>`).join('')}</div>` : '';
  const lastTrack = [...b.games].filter(g => g.game === 'track').sort((x, y) => y.at - x.at)[0];
  const gameBest = { lights: best.lights != null ? `Best ${b.games.filter(g => g.game === 'lights' && g.best).reduce((m, g) => Math.min(m, g.best), 9999)} ms` : 'New', batak: best.batak != null ? `Best ${best.batak} hits` : 'New', track: best.track != null ? `Level ${lastTrack.score} · best ${best.track}` : 'New', speed: lastSpeed ? `Level ${lastSpeed.level}` : 'New', grid: best.grid ? `Best ${best.grid}` : 'New', clash: best.clash != null ? `Best ${best.clash}` : 'New', order: best.order != null ? `Best ${best.order}` : 'New' };
  // Lab tiles: the last result of each task (these are not .game-card, they sit in their own list).
  const lastOf = id => [...b.games].filter(g => g.game === id && realGame(g)).sort((x, y) => y.at - x.at)[0];
  const labLast = { pvt: g => `Last: median ${g.median} ms, ${g.lapses} lapse${g.lapses === 1 ? '' : 's'}`, gonogo: g => `Last: ${g.meanRT ?? '–'} ms, ${g.commissions} red tap${g.commissions === 1 ? '' : 's'}`, choice: g => `Last: ${g.meanRT ?? '–'} ms, ${g.accuracy}% right`,
    edge: g => `Last: ${g.hits} hits, ${g.centrePct ?? '–'}% of stars`, timing: g => `Last: off by ${g.meanAbs} ms`, nback: g => `Last: ${g.n}-back, ${g.net} of 100` };
  const pvtNow = B.pvtDue(b.games, now);
  const labTile = g => { const l = lastOf(g.id); return `<button type="button" class="tile lab-tile" data-brain="${g.id}"><span class="tile-ic" style="color:var(--z1)">${LAB_IC[g.id]}</span><span><b>${esc(g.name)}${g.id === 'pvt' && pvtNow ? ' · <em style="font-style:normal;color:var(--z1);font-size:.8rem">good time for it</em>' : ''}</b><span>${esc(g.sub)} ${g.minutes} min.${l ? ` <strong>${esc(labLast[g.id](l))}.</strong>` : ''}</span></span></button>`; };
  const card = g => `<button type="button" class="game-card g-${g.id}" data-brain="${g.id}"><span class="game-ic">${GAME_IC[g.id]}</span><b>${esc(g.name)}</b><span class="small">${esc(g.sub)}</span><span class="game-best">${esc(gameBest[g.id])}</span></button>`;
  const host = $('#mindToolsHost');
  const wasOpen = new Set([...el.querySelectorAll('details[open]'), ...(host ? host.querySelectorAll('details[open]') : [])].map(d => d.id)); // a redraw keeps open folds open
  // "Done for today" shows one result in context (launch brief §06): the latest thing finished today, nothing more.
  const todayKey = new Date(now).toDateString();
  const doneToday = [...realGames(b.games), ...b.drills].filter(x => new Date(x.at).toDateString() === todayKey).sort((x, y) => y.at - x.at)[0];
  const doneName = doneToday && (doneToday.kind === 'speed' ? 'Speed Flash' : (B.GAMES.find(g => g.id === doneToday.game) || B.LAB.find(g => g.id === doneToday.game))?.name);
  const doneLine = doneToday && doneName ? `Today: ${doneName}${labLast[doneToday.game] ? ` · ${labLast[doneToday.game](doneToday).replace(/^Last: /, '')}` : doneToday.kind === 'speed' && doneToday.level ? ` · level ${doneToday.level}` : ''}.` : '';
  // Mental Health part of Mind (launch brief §06): worry time, grounding, gratitude, journal, imagery.
  if (host) host.innerHTML = `
    <details class="card fold" id="mindFold"><summary><b>Mind tools</b> <span class="muted small">worry time, grounding, journal</span></summary><div id="mindTools" class="stack" style="margin-top:10px">
      <button type="button" class="tile" data-go="mindlib" id="mlOpen"><span class="tile-ic">🧰</span><span><b>Tools and programmes</b><span id="mlRowSub">Short tools and two programmes, each with its source.</span></span></button>
      <button type="button" class="tile" data-brain="worry"><span class="tile-ic">${LAB_IC.worry}</span><span><b>Worry time</b><span id="worryLine">${esc(worryLine(now))}</span></span></button>
      <button type="button" class="tile" data-brain="ground"><span class="tile-ic">${LAB_IC.ground}</span><span><b>1-minute grounding</b><span>5-4-3-2-1: a simple attention reset, one sense at a time.</span></span></button>
      <button type="button" class="tile" data-brain="gratitude"><span class="tile-ic">🙏</span><span><b>Three good things</b><span id="gratLine">${esc(distressed(ctx.S, now) ? (RF.gratitudeToday(ctx.S.reflect, now) ? 'Done today' : 'Three good things from today. Two minutes.') : RF.summary(ctx.S.reflect, now).gratitude)}</span></span></button>
      <button type="button" class="tile" data-brain="journal"><span class="tile-ic">📓</span><span><b>Journal</b><span>${esc(RF.summary(ctx.S.reflect, now).journal)}</span></span></button>
      <button type="button" class="tile" data-brain="imagery"><span class="tile-ic">🎯</span><span><b>Visualise</b><span>${esc(RF.summary(ctx.S.reflect, now).imagery)}</span></span></button></div></details>`;
  // 23 Dec 2026: the first tile opens the Mind library (js/mind-lib-ui.js); its second line is filled in by that module.
  try { ctx.afterMindTools?.(); } catch (e) { console.warn('mind library row', e); }
  // Brain Optimisation order (launch brief §06, 15 Dec 2026): today's one practice → programme progress and the
  // next scheduled practice → a labelled practice library → history, scores and methods last.
  // 1 Jan 2027 (QK: scores at the start of every screen): the score leads; it was last on the page.
  const topBox = $('#brainTop'); if (topBox) topBox.innerHTML = `
    <div class="card brain-score ${bd.id}">
      <div class="bs-top">${ring(sc.score, bd.id)}<div><span class="eyebrow">${simple() ? 'Last 7 days' : 'Brain score · last 7 days'}</span><b class="bs-band">${esc(sc.score == null ? 'Not started' : bd.label)}</b><p class="small muted" style="margin:4px 0 0">${esc(sc.fix)}</p></div></div>
      ${sc.score == null && Object.values(sc.pillars || {}).every(v => v == null || v === 0) ? '' : `<div class="bs-pills">${['move', 'sleep', 'calm', 'drill', 'learn'].map(pill).join('')}</div>`}
      <p class="muted small" style="margin:0">${simple() ? 'Scores your habits. It doesn\'t measure how well your brain works.' : 'Scores habits, not game points, and doesn\'t measure how well your brain works. Exercise counts most.'}</p>
      ${(() => { // Comparison doc fix #16: session 1 vs session 10 of the first block (display time needed; lower is quicker).
        const sp = (b.drills || []).filter(d => d.kind === 'speed' && d.ms > 0).sort((x, y) => x.at - y.at);
        return sp.length >= 10 ? `<p class="small" id="brainFirstVsTenth" style="margin:0"><b>Session 1 vs session 10:</b> you needed ${Math.round(sp[0].ms)} ms to catch the flash, then ${Math.round(sp[9].ms)} ms.${sp[9].ms < sp[0].ms ? ' Quicker.' : ''} <span class="muted">Game practice; not a test of brain health, and getting better at a game doesn't mean everyday thinking improves.</span></p>` : ''; })()}
    </div>`;
  const rest = () => `<div class="card stack" id="brainProgramme">
      <div class="card-head" style="padding:0"><b>Your programme: Speed Flash</b><span class="muted small">${prog.phase === 'block' ? 'First block' : prog.phase === 'booster' ? 'Booster' : 'Kept up'}</span></div>
      ${dots}
      <p class="small muted" style="margin:0" id="brainNextScheduled">${prog.phase === 'maintain' ? `Block done. Your next booster starts ${new Date(prog.nextAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}. Play any time for fun.` : prog.phase === 'block' ? `${prog.done} of 10 sessions · 2–3 a week, then a short booster every 3 months.` : `${prog.done} of 4 booster sessions.`}</p>
    </div>
    <h3 class="lg-sub" id="brainLibraryHead">Practice library</h3>
    <!-- UX sweep #20: "Read the Quran" and "Calm: Sukoon" tiles were the same places as the Quran and Peace buttons at the top.
         Quran memory stays: nothing else opens it. -->
    <button type="button" class="tile quran-tile" data-brain="quran"><span class="tile-ic quran-ic">${QURAN_IC}</span><span><b>Quran memory</b><span>${due ? `<strong>${due} verse${due === 1 ? '' : 's'} to review today.</strong> ` : ''}${learning.length ? `Learning ${learning.length} surah${learning.length === 1 ? '' : 's'}, ${learning.reduce((a, x) => a + x.p.memorised, 0)} verses memorised.` : 'Learn short surahs and Ayat al-Kursi: listen, fade the words, recite, review.'}</span></span></button>
    <details class="card fold" id="gamesFold"><summary><b>Focus and memory games</b> <span class="muted small">brain and reflex games</span></summary>
    <div id="brainGames" style="margin-top:10px"><div class="card-head" style="padding:0 4px"><b>Brain games</b><span class="muted small">tap to play</span></div>
      <div class="game-grid">${B.GAMES.filter(g => !g.reflex).map(g => card(g)).join('')}</div></div>
    <div id="reflexGames"><div class="card-head" style="padding:0 4px"><b>Reflex games</b><span class="muted small">reaction drills</span></div>
      <div class="game-grid">${B.GAMES.filter(g => g.reflex).map(g => card(g)).join('')}</div></div>
    </details>
    <details class="card fold" id="labFold"><summary><b>Reaction and attention lab</b> <span class="muted small">${B.LAB.length} tasks</span></summary>
      <div id="labGames" class="stack" style="margin-top:10px">${B.LAB.map(labTile).join('')}</div></details>
    ${lq.recall.length ? `<div class="card stack recall"><span class="eyebrow">Quick recall</span><p style="margin:0">Remember <b>${esc(lq.recall[0].title.toLowerCase())}</b>? Answering from memory makes it stick.</p><button class="ghost" type="button" data-brain="recall:${lq.recall[0].id}">Answer one question</button></div>` : ''}
    <details class="card fold" id="lessonFold"><summary><b>Learn your brain</b> <span class="muted small">${lq.read} of ${B.LESSONS.length} read</span></summary>
      <div class="list" style="margin-top:10px">${B.LESSONS.map((l, i) => `<button type="button" class="row lesson-row ${b.lessons[l.id] ? 'read' : ''} ${lq.next?.id === l.id ? 'next' : ''}" data-brain="lesson:${l.id}"><span class="ln num">${b.lessons[l.id] ? '✓' : i + 1}</span><div><b>${esc(l.title)}</b></div><span class="r">${l.mins} min</span></button>`).join('')}</div></details>`; // the programme, Quran memory, games, the lab and the lessons
  const six = simple() ? document.querySelector('[data-twin-practice]') : null; // drawn once by js/twin/twin-ui.js: a redraw keeps it
  el.innerHTML = `
    <div class="card stack next-brain">
      <span class="eyebrow">${nx.kind === 'done' ? 'Done for today' : 'Today\'s practice'}</span>
      <h2 class="display h2" style="margin:0">${esc(nx.title)}</h2>
      ${simple() && nx.kind !== 'done' ? '' : `<p class="muted" style="margin:0">${esc(nx.sub)}</p>`}
      ${nx.dur && !(simple() && nx.title.includes(nx.dur)) ? `<p class="small nb-meta" style="margin:0">Takes <b>${esc(nx.dur)}</b></p>` : ''}
      ${nx.kind === 'done' && doneLine ? `<p class="small" id="brainTodayResult" style="margin:0">${esc(doneLine)}</p>` : ''}
      <button class="cta" type="button" data-brain="next">${esc(nx.cta)}</button>
      ${picks && !runMain ? `<button class="ghost" type="button" data-brain="run" id="brainRun">Three short games · ${runLen.toLowerCase()}</button>` : ''}
    </div>
    ${simple() ? `<button type="button" class="ghost full" data-go="braincheck" id="brainCheckRow">Brain and mood check</button>
    <details class="card fold-more" id="brainRest"><summary><span>More practice</span>${due ? `<span class="muted small">${due} to review</span>` : ''}</summary><div class="stack fold-body">${rest()}<p class="muted small" style="margin:0 4px">None of this diagnoses or treats any condition.</p></div></details>
    <p class="muted small" style="margin:0 4px">Worried about your memory or your mood? See a doctor.</p>` : `${rest()}
    <p class="muted small" style="margin:0 4px">None of this diagnoses or treats any condition. If you're worried about your memory or your mood, see a doctor.</p>`}`;
  renderHub(S); // the front page shows the same score
  if (six) $('#brainRest .fold-body')?.append(six);
  for (const id of wasOpen) { const d = id && (el.querySelector('#' + id) || host?.querySelector('#' + id)); if (d) d.open = true; }
}

function showGames() { const f = $('#gamesFold'); if (f) f.open = true; $('#brainGames')?.scrollIntoView({ behavior: 'smooth' }); }
function doNext() {
  const nx = B.brainNext(ctx.S, [], Date.now());
  if (nx.kind === 'speed') return startSpeed();
  if (nx.kind === 'quran') return startReview();
  if (nx.kind === 'lesson') return openLesson(nx.id);
  if (nx.kind === 'game') return nx.first ? startClash() : startRun();
  if (ctx.S.prefs?.secularCalm) return showGames(); // secular by request (js/hear.js): the games, not Quran memory
  ctx.go('quran');
}

const GAME_IC = {
  lights: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="8" width="20" height="8" rx="4"/><circle cx="7" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="17" cy="12" r="1.8" fill="currentColor"/></svg>',
  batak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="4.5" r="1"/><circle cx="19.5" cy="12" r="1"/><circle cx="12" cy="19.5" r="1"/><circle cx="4.5" cy="12" r="1"/></svg>',
  track: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="6" cy="7" r="2.5" fill="currentColor"/><circle cx="17" cy="6" r="2.5"/><circle cx="9" cy="17" r="2.5"/><circle cx="18" cy="16" r="2.5" fill="currentColor"/><path d="M8 9l6 5" stroke-dasharray="2 2"/></svg>',
  speed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5" fill="currentColor"/><rect x="3" y="14" width="7" height="7" rx="1.5" fill="currentColor"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  clash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="8" cy="9" r="5"/><circle cx="16" cy="9" r="5"/><circle cx="12" cy="16" r="5"/></svg>',
  order: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="8" height="6" rx="1.5"/><rect x="13" y="14" width="8" height="6" rx="1.5"/><path d="M15 7h4l-2-2M9 17H5l2 2"/></svg>',
};
const QURAN_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="url(#zoneStroke)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5z"/><path d="M12 6v14"/></svg>';

/* ---------- Speed Flash ---------- */
const CAR = '<svg viewBox="0 0 64 40" class="veh"><path d="M6 28v-7l8-9h22l10 9h10a4 4 0 0 1 4 4v3z" fill="currentColor"/><circle cx="18" cy="30" r="6" fill="currentColor" stroke="var(--night)" stroke-width="3"/><circle cx="48" cy="30" r="6" fill="currentColor" stroke="var(--night)" stroke-width="3"/></svg>';
const TRUCK = '<svg viewBox="0 0 64 40" class="veh"><path d="M4 28V8h34v20zM40 28V14h12l8 8v6z" fill="currentColor"/><circle cx="16" cy="30" r="6" fill="currentColor" stroke="var(--night)" stroke-width="3"/><circle cx="50" cy="30" r="6" fill="currentColor" stroke="var(--night)" stroke-width="3"/></svg>';
const STAR = '<svg viewBox="0 0 24 24" class="star"><path d="M12 2l3 7 7 .6-5.4 4.7 1.7 7.2L12 17.8 5.7 21.5l1.7-7.2L2 9.6 9 9z" fill="currentColor"/></svg>';
const TRI = '<svg viewBox="0 0 24 24" class="tri"><path d="M12 4l9 16H3z" fill="currentColor"/></svg>';
const POS = Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 - Math.PI / 2; return { x: 50 + 40 * Math.cos(a), y: 50 + 40 * Math.sin(a) }; });
const frame = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));

function startSpeed() {
  const b = brain(), stair = new B.Staircase(B.speedStart(b.drills)), prog = B.speedProgram(b.drills);
  let alive = true, trial = 0, shown = [];
  const TRIALS = globalThis.__shredSpeedTrials || B.SPEED.trials; // shortened by the browser test
  overlayCleanup = () => { alive = false; };
  openOverlay('Speed Flash', `
    <div class="stack" id="sfIntro">
      <h2 class="display h2" style="margin:0">Spot the vehicle. Find the star.</h2>
      <p style="margin:0">Keep your eyes on the centre. A car or a truck flashes there, and at the same moment a star flashes somewhere around the edge.</p>
      <p style="margin:0">Then answer two things: <b>which vehicle</b>, and <b>where the star was</b>. The flashes get faster as you improve. Later, triangles appear too, to make the star harder to find.</p>
      <p class="muted small" style="margin:0">${prog.phase === 'block' ? `Session ${prog.done + 1} of 10.` : prog.phase === 'booster' ? `Booster ${prog.done + 1} of 4.` : 'Extra session.'} About 4 minutes. Hold the phone at a normal reading distance.</p>
      <button class="cta" type="button" id="sfGo">Start</button>
    </div>
    <div class="sf-arena" id="sfArena" hidden>
      <div class="sf-centre" id="sfCentre"><span class="sf-fix">+</span></div>
      ${POS.map((p, i) => `<button type="button" class="sf-spot" data-pos="${i}" style="left:${p.x}%;top:${p.y}%" aria-label="Position ${i + 1}"></button>`).join('')}
      <div class="sf-mask" id="sfMask" hidden></div>
    </div>
    <p class="sf-q" id="sfQ" hidden></p>
    <div class="sf-ans btn-row" id="sfVeh" hidden><button type="button" class="ghost" data-v="0">${CAR}<span>Car</span></button><button type="button" class="ghost" data-v="1">${TRUCK}<span>Truck</span></button></div>
    <div class="stack" id="sfDone" hidden></div>`);
  const arena = $('#sfArena'), centre = $('#sfCentre'), mask = $('#sfMask'), q = $('#sfQ'), veh = $('#sfVeh');
  const spots = [...arena.querySelectorAll('.sf-spot')];
  const ask = (sel, attr) => new Promise(res => { const h = e => { const t = e.target.closest(`[${attr}]`); if (!t) return; sel.removeEventListener('click', h); res(+t.getAttribute(attr)); }; sel.addEventListener('click', h); });
  async function run() {
    $('#sfIntro').hidden = true; arena.hidden = false;
    while (alive && trial < TRIALS) {
      trial++; $('#bpClock').textContent = `${trial} / ${TRIALS}`;
      const tr = B.speedTrial(stair.ms);
      arena.classList.remove('answer'); spots.forEach(s => { s.innerHTML = ''; s.className = 'sf-spot'; });
      centre.innerHTML = '<span class="sf-fix">+</span>'; q.hidden = true; veh.hidden = true;
      await wait(600); if (!alive) return;
      // Stimulus on for the requested time, measured by display frames.
      const others = tr.distractors ? [...Array(8).keys()].filter(i => i !== tr.pos).sort(() => Math.random() - 0.5).slice(0, tr.distractors) : [];
      await frame();
      centre.innerHTML = tr.centre ? TRUCK : CAR;
      spots[tr.pos].innerHTML = STAR; others.forEach(i => spots[i].innerHTML = TRI);
      await frame(); const t0 = performance.now();
      while (performance.now() - t0 < tr.ms - 8) await frame();
      centre.innerHTML = ''; spots.forEach(s => s.innerHTML = ''); mask.hidden = false;
      shown.push(Math.round(performance.now() - t0));
      await wait(350); mask.hidden = true; if (!alive) return;
      q.hidden = false; q.textContent = 'Which was in the centre?'; veh.hidden = false;
      const v = await ask(veh, 'data-v'); if (!alive) return;
      veh.hidden = true; q.textContent = 'Where was the star?'; arena.classList.add('answer');
      const p = await ask(arena, 'data-pos'); if (!alive) return;
      arena.classList.remove('answer');
      const ok = v === tr.centre && p === tr.pos;
      spots[tr.pos].classList.add('truth'); if (p !== tr.pos) spots[p].classList.add('wrong');
      centre.innerHTML = `<span class="sf-fb ${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'}</span>`; q.hidden = true;
      navigator.vibrate?.(ok ? 15 : [20, 40, 20]);
      stair.answer(ok);
      await wait(500);
    }
    if (!alive) return;
    const ms = stair.threshold(), level = B.speedLevel(ms), acc = stair.accuracy();
    const prev = [...brain().drills].filter(d => d.kind === 'speed').sort((x, y) => y.at - x.at)[0];
    brain().drills.push({ kind: 'speed', at: Date.now(), ms, level, acc, distractors: B.useDistractors(ms) });
    ctx.persist();
    arena.hidden = true; const done = $('#sfDone'); done.hidden = false;
    const p2 = B.speedProgram(brain().drills);
    done.innerHTML = `<h2 class="display h2" style="margin:0">Speed level ${level}</h2>
      <div class="kv"><span>Flash you can catch</span><span class="num">${ms} ms</span><span>Right answers</span><span class="num">${acc}%</span>${prev ? `<span>Last time</span><span class="num">Level ${prev.level}</span>` : ''}</div>
      <p style="margin:0">${prev ? (level > prev.level ? 'Faster than last time: you caught a shorter flash.' : level === prev.level ? 'Same as last time. Steady practice moves it.' : 'A little slower today. Sleep and stress affect speed; it evens out over sessions.') : 'Your starting point. It usually improves over the first few sessions.'}</p>
      <p class="muted small" style="margin:0">${p2.phase === 'block' ? `${p2.done} of 10 sessions in your first block.` : p2.phase === 'booster' ? `${p2.done} of 4 booster sessions.` : 'Block complete. Next booster in about 3 months.'}</p>
      <button class="cta" type="button" id="sfFin">Done</button>`;
    $('#sfFin').onclick = closeOverlay;
  }
  $('#sfGo').onclick = () => run();
}

/* ---------- Memory Grid ---------- */
function startGrid() {
  let st = { span: B.GRID.startSpan, lives: B.GRID.lives, best: 0 }, alive = true;
  overlayCleanup = () => { alive = false; };
  openOverlay('Memory Grid', `<p style="margin:0" id="mgMsg">Watch the tiles light up, then tap them in the same order.</p>
    <div class="mg-grid" id="mgGrid">${Array.from({ length: B.GRID.size }, (_, i) => `<button type="button" class="mg-t" data-t="${i}" aria-label="Tile ${i + 1}"></button>`).join('')}</div>
    <div class="mg-stat"><span>Length <b class="num" id="mgSpan">${st.span}</b></span><span>Lives <b class="num" id="mgLives">${'♥'.repeat(st.lives)}</b></span></div>
    <button class="cta" type="button" id="mgGo">Start</button>`);
  const grid = $('#mgGrid'), tiles = [...grid.children], msg = $('#mgMsg');
  async function round() {
    $('#mgGo').hidden = true; grid.classList.add('watch');
    $('#mgSpan').textContent = st.span; $('#mgLives').textContent = '♥'.repeat(st.lives);
    msg.textContent = 'Watch…';
    const seq = B.gridSequence(st.span);
    await wait(600);
    for (const t of seq) { if (!alive) return; tiles[t].classList.add('lit'); await wait(480); tiles[t].classList.remove('lit'); await wait(220); }
    grid.classList.remove('watch'); msg.textContent = 'Your turn: tap them in order.';
    let i = 0;
    const ok = await new Promise(res => {
      grid.onclick = e => {
        const t = e.target.closest('[data-t]'); if (!t) return;
        const n = +t.dataset.t;
        t.classList.add(n === seq[i] ? 'hit' : 'miss'); setTimeout(() => t.classList.remove('hit', 'miss'), 250);
        if (n !== seq[i]) { grid.onclick = null; return res(false); }
        if (++i === seq.length) { grid.onclick = null; res(true); }
      };
    });
    if (!alive) return;
    navigator.vibrate?.(ok ? 15 : [20, 40, 20]);
    st = B.gridNext(st, ok);
    msg.textContent = ok ? `Right! Now ${st.span} tiles.` : st.over ? 'Game over.' : 'Not quite. Same length again.';
    if (st.over) return finish();
    await wait(900); round();
  }
  function finish() {
    const b = brain(), prev = B.bests(b.games).grid;
    b.games.push({ game: 'grid', at: Date.now(), score: st.best }); ctx.persist(); if (runNext('grid')) return;
    body().insertAdjacentHTML('beforeend', `<div class="stack"><h2 class="display h2" style="margin:0">You remembered ${st.best} in a row</h2><p class="muted" style="margin:0">${prev && st.best > prev ? 'A new personal best!' : prev ? `Your best is ${prev}.` : 'That\'s your starting point. Play again to beat it.'}</p><div class="btn-row"><button class="ghost" type="button" id="mgAgain">Play again</button><button class="cta" type="button" id="mgFin">Done</button></div></div>`);
    $('#mgAgain').onclick = startGrid; $('#mgFin').onclick = closeOverlay;
  }
  $('#mgGo').onclick = round;
}

/* ---------- Colour Clash ---------- */
function startClash() {
  let alive = true, trials = [], cur = null, shownAt = 0, end = 0;
  overlayCleanup = () => { alive = false; };
  openOverlay('Colour Clash', `<p style="margin:0" id="ccMsg">Tap the colour of the <b>ink</b>, not the word. 45 seconds. Be fast, but right.</p>
    <div class="cc-word" id="ccWord"></div>
    <div class="cc-btns" id="ccBtns">${B.CLASH.colours.map((c, i) => `<button type="button" class="cc-b" data-c="${i}" style="--c:${c.hex}" aria-label="${c.id}"></button>`).join('')}</div>
    <div class="mg-stat"><span>Right <b class="num" id="ccRight">0</b></span><span>Wrong <b class="num" id="ccWrong">0</b></span></div>
    <button class="cta" type="button" id="ccGo">Start</button>`);
  const word = $('#ccWord');
  const show = () => { cur = B.clashTrial(); const c = B.CLASH.colours; word.textContent = c[cur.word].word; word.style.color = c[cur.ink].hex; shownAt = performance.now(); };
  const tick = () => { if (!alive) return; const left = Math.max(0, end - performance.now()); $('#bpClock').textContent = `${Math.ceil(left / 1000)} s`; if (left <= 0) return finish(); setTimeout(tick, 200); };
  $('#ccBtns').onclick = e => {
    const t = e.target.closest('[data-c]'); if (!t || !cur || !end) return;
    const ok = +t.dataset.c === cur.ink;
    trials.push({ ok, match: cur.match, rt: performance.now() - shownAt });
    $('#ccRight').textContent = trials.filter(x => x.ok).length; $('#ccWrong').textContent = trials.filter(x => !x.ok).length;
    word.classList.remove('flash-ok', 'flash-no'); void word.offsetWidth; word.classList.add(ok ? 'flash-ok' : 'flash-no');
    if (!ok) navigator.vibrate?.(30);
    show();
  };
  $('#ccGo').onclick = () => { $('#ccGo').hidden = true; $('#ccMsg').textContent = 'Ink colour, not the word!'; end = performance.now() + B.CLASH.seconds * 1000; show(); tick(); };
  function finish() {
    end = 0; cur = null; word.textContent = '';
    const s = B.clashScore(trials), b = brain(), prev = B.bests(b.games).clash;
    b.games.push({ game: 'clash', at: Date.now(), score: s.score, meanRT: s.meanRT, interference: s.interference }); ctx.persist(); if (runNext('clash')) return;
    body().insertAdjacentHTML('beforeend', `<div class="stack"><h2 class="display h2" style="margin:0">Score ${s.score}</h2>
      <div class="kv"><span>Right</span><span class="num">${s.right}</span><span>Wrong</span><span class="num">${s.wrong}</span>${s.meanRT ? `<span>Average answer</span><span class="num">${s.meanRT} ms</span>` : ''}${s.interference != null ? `<span>Slower on tricky words by</span><span class="num">${s.interference} ms</span>` : ''}</div>
      <p class="muted small" style="margin:0">${prev != null && s.score > prev ? 'A new personal best!' : prev != null ? `Your best is ${prev}.` : 'The tricky words slow everyone down: that delay is your brain overriding a habit.'}</p>
      <div class="btn-row"><button class="ghost" type="button" id="ccAgain">Play again</button><button class="cta" type="button" id="ccFin">Done</button></div></div>`);
    $('#ccAgain').onclick = startClash; $('#ccFin').onclick = closeOverlay;
  }
}


/* ---------- Lights Out (F1 start) ---------- */
function startLights() {
  let alive = true, results = [], state = 'idle', outAt = 0, timers = [];
  overlayCleanup = () => { alive = false; timers.forEach(clearTimeout); };
  openOverlay('Lights Out', `<p style="margin:0" id="loMsg">Five red lights come on, one a second. When they <b>all go out</b>, tap as fast as you can. Tap before that and it's a jump start.</p>
    <div class="lo-gantry" id="loG">${'<div class="lo-pod"><i></i><i></i></div>'.repeat(5)}</div>
    <button type="button" class="lo-pad" id="loPad">Tap here</button>
    <div class="lo-times" id="loTimes"></div>
    <div id="loEnd"></div>`);
  const pods = [...$('#loG').children], pad = $('#loPad'), msg = $('#loMsg');
  const set = n => pods.forEach((p, i) => p.classList.toggle('on', i < n));
  const later = (fn, ms) => timers.push(setTimeout(() => alive && fn(), ms));
  const drawTimes = () => { $('#loTimes').innerHTML = results.map((r, i) => `<span class="${r == null ? 'jump' : ''}">${i + 1}. ${r == null ? 'Jump start' : `${(r / 1000).toFixed(3)} s`}</span>`).join(''); $('#bpClock').textContent = `Start ${Math.min(results.length + 1, B.LIGHTS.starts)} of ${B.LIGHTS.starts}`; };
  function go() {
    state = 'lights'; set(0); pad.textContent = 'Wait for lights out…'; pad.classList.remove('ready');
    for (let n = 1; n <= 5; n++) later(() => set(n), n * B.LIGHTS.gap);
    later(() => { set(0); state = 'out'; outAt = performance.now(); }, 5 * B.LIGHTS.gap + B.lightsHold());
  }
  pad.addEventListener('pointerdown', () => {
    if (state === 'idle') { msg.textContent = 'Eyes on the lights. Tap when they go out.'; return go(); }
    if (state === 'lights') { timers.forEach(clearTimeout); timers = []; set(0); results.push(null); state = 'wait'; pad.textContent = 'Jump start! Tap for the next start'; navigator.vibrate?.([30, 40, 30]); drawTimes(); return next(); }
    if (state === 'out') {
      const rt = Math.round(performance.now() - outAt); results.push(rt < B.LIGHTS.minHuman ? null : rt); state = 'wait';
      pad.textContent = rt < B.LIGHTS.minHuman ? 'Too quick to be real: jump start' : `${(rt / 1000).toFixed(3)} s`; navigator.vibrate?.(15); drawTimes(); return next();
    }
    if (state === 'wait' && results.length < B.LIGHTS.starts) go();
  });
  function next() {
    if (results.length < B.LIGHTS.starts) { later(() => { if (state === 'wait') pad.textContent += ' · tap for the next start'; }, 400); return; }
    state = 'done';
    const s = B.lightsScore(results), b = brain(), prev = b.games.filter(g => g.game === 'lights' && g.best).reduce((m, g) => Math.min(m, g.best), Infinity);
    b.games.push({ game: 'lights', at: Date.now(), score: s.score, best: s.best, avg: s.avg, jumps: s.jumps }); ctx.persist(); if (runNext('lights')) return;
    $('#loEnd').innerHTML = `<div class="stack"><h2 class="display h2" style="margin:0">${esc(s.label)}</h2>
      <div class="kv">${s.avg != null ? `<span>Average</span><span class="num">${(s.avg / 1000).toFixed(3)} s</span><span>Best</span><span class="num">${(s.best / 1000).toFixed(3)} s</span>` : ''}<span>Jump starts</span><span class="num">${s.jumps}</span></div>
      <p class="muted small" style="margin:0">Racing drivers' start reactions are usually a few tenths of a second. A phone screen and touch add their own delay, so beat your own best on this phone.${s.best && s.best < prev ? ' <b>New personal best!</b>' : ''}</p>
      <div class="btn-row"><button class="ghost" type="button" id="loAgain">Race again</button><button class="cta" type="button" id="loFin">Done</button></div></div>`;
    $('#loAgain').onclick = startLights; $('#loFin').onclick = closeOverlay;
    pad.hidden = true;
  }
  drawTimes(); $('#bpClock').textContent = '';
}

/* ---------- Reaction Wall (Batak) ---------- */
function startBatak() {
  let alive = true, lit = -1, hits = 0, misses = 0, end = 0;
  overlayCleanup = () => { alive = false; };
  const pos = Array.from({ length: B.BATAK.lights }, (_, i) => { const a = i * 2 * Math.PI / B.BATAK.lights - Math.PI / 2; return { x: 50 + 42 * Math.cos(a), y: 50 + 42 * Math.sin(a) }; });
  openOverlay('Reaction Wall', `<p style="margin:0" id="bkMsg">A light comes on somewhere on the ring. Hit it, and the next one lights up. 30 seconds: how many can you hit?</p>
    <div class="bk-ring" id="bkRing">${pos.map((p, i) => `<button type="button" class="bk-l" data-l="${i}" style="left:${p.x}%;top:${p.y}%" aria-label="Light ${i + 1}"></button>`).join('')}<div class="bk-score"><b class="num" id="bkHits">0</b><span>hits</span></div></div>
    <button class="cta" type="button" id="bkGo">Start</button><div id="bkEnd"></div>`);
  const ls = [...$('#bkRing').querySelectorAll('.bk-l')];
  const light = () => { if (lit >= 0) ls[lit].classList.remove('on'); lit = B.batakNext(lit); ls[lit].classList.add('on'); };
  $('#bkRing').addEventListener('pointerdown', e => {
    const t = e.target.closest('[data-l]'); if (!t || !end) return;
    if (+t.dataset.l === lit) { hits++; $('#bkHits').textContent = hits; t.classList.add('hit'); setTimeout(() => t.classList.remove('hit'), 160); light(); }
    else { misses++; t.classList.add('miss'); setTimeout(() => t.classList.remove('miss'), 200); }
  });
  const tick = () => { if (!alive) return; const left = Math.max(0, end - performance.now()); $('#bpClock').textContent = `${Math.ceil(left / 1000)} s`; if (left <= 0) return finish(); setTimeout(tick, 100); };
  $('#bkGo').onclick = () => { $('#bkGo').hidden = true; $('#bkMsg').textContent = 'Go!'; end = performance.now() + (globalThis.__shredBatakSeconds || B.BATAK.seconds) * 1000; light(); tick(); };
  function finish() {
    end = 0; if (lit >= 0) ls[lit].classList.remove('on');
    const b = brain(), prev = B.bests(b.games).batak;
    b.games.push({ game: 'batak', at: Date.now(), score: hits, misses }); ctx.persist(); if (runNext('batak')) return;
    $('#bkEnd').innerHTML = `<div class="stack"><h2 class="display h2" style="margin:0">${hits} hits</h2>
      <p class="muted small" style="margin:0">${misses ? `${misses} wrong taps. ` : ''}${prev != null && hits > prev ? 'New personal best! ' : prev != null ? `Your best is ${prev}. ` : ''}That's ${(hits / B.BATAK.seconds).toFixed(1)} a second. Racing drivers use light boards like this as a reaction drill. It trains this task.</p>
      <div class="btn-row"><button class="ghost" type="button" id="bkAgain">Play again</button><button class="cta" type="button" id="bkFin">Done</button></div></div>`;
    $('#bkAgain').onclick = startBatak; $('#bkFin').onclick = closeOverlay;
  }
}

/* ---------- Tracker (multiple-object tracking) ---------- */
function startTrack() {
  const b = brain(), last = [...b.games].filter(g => g.game === 'track').sort((x, y) => y.at - x.at)[0];
  let alive = true, speed = last ? Math.max(B.TRACK.min, last.speed / B.TRACK.step) : B.TRACK.startSpeed, round = 0, bestSpeed = 0, perfectRounds = 0;
  const ROUNDS = globalThis.__shredTrackRounds || B.TRACK.rounds, SECS = globalThis.__shredTrackSeconds || B.TRACK.seconds;
  overlayCleanup = () => { alive = false; };
  openOverlay('Tracker', `<p style="margin:0" id="tkMsg">3 balls flash green. Then they all look the same and move around. Keep your eyes on the 3, then tap them when they stop.</p>
    <div class="tk-box" id="tkBox"></div><button class="cta" type="button" id="tkGo">Start</button><div id="tkEnd"></div>`);
  const box = $('#tkBox'), msg = $('#tkMsg');
  async function playRound() {
    round++; $('#bpClock').textContent = `Round ${round} of ${ROUNDS}`;
    const balls = B.trackSetup();
    box.innerHTML = balls.map((x, i) => `<button type="button" class="tk-b ${x.target ? 'tgt' : ''}" data-b="${i}"></button>`).join('');
    const els = [...box.children];
    const draw = () => balls.forEach((x, i) => { els[i].style.left = `${x.x * 100}%`; els[i].style.top = `${x.y * 100}%`; });
    draw(); msg.textContent = 'Remember the green balls…'; box.classList.remove('pick');
    await wait(1800); if (!alive) return;
    els.forEach(e => e.classList.remove('tgt')); msg.textContent = 'Follow them…';
    let t = performance.now(); const stop = t + SECS * 1000;
    while (alive && performance.now() < stop) { await frame(); const n = performance.now(); B.trackStep(balls, Math.min(0.05, (n - t) / 1000), speed); t = n; draw(); }
    if (!alive) return;
    msg.textContent = `Tap the ${B.TRACK.targets} you followed.`; box.classList.add('pick');
    const picked = await new Promise(res => { const got = new Set(); box.onclick = e => { const el = e.target.closest('[data-b]'); if (!el || got.has(+el.dataset.b)) return; got.add(+el.dataset.b); el.classList.add('picked'); if (got.size === B.TRACK.targets) { box.onclick = null; res([...got]); } }; });
    const right = picked.filter(i => balls[i].target).length, perfect = right === B.TRACK.targets;
    balls.forEach((x, i) => { if (x.target) els[i].classList.add('truth'); if (picked.includes(i) && !x.target) els[i].classList.add('wrongpick'); });
    msg.textContent = perfect ? 'All 3! Faster next round.' : `${right} of 3. A bit slower next round.`;
    navigator.vibrate?.(perfect ? 15 : [20, 40, 20]);
    if (perfect) { perfectRounds++; bestSpeed = Math.max(bestSpeed, speed); }
    speed = B.trackNext(speed, perfect);
    await wait(1300);
    if (round < ROUNDS) return playRound();
    const level = B.trackLevel(bestSpeed || B.TRACK.min), prev = B.bests(brain().games).track;
    brain().games.push({ game: 'track', at: Date.now(), score: level, speed: bestSpeed || speed, perfect: perfectRounds }); ctx.persist(); if (runNext('track')) return;
    $('#tkEnd').innerHTML = `<div class="stack"><h2 class="display h2" style="margin:0">Tracking level ${level}</h2>
      <p class="muted small" style="margin:0">${perfectRounds} of ${ROUNDS} rounds perfect. ${prev != null && level > prev ? 'New personal best! ' : ''}This trains keeping track of several moving things in this game. Studies don't show it carries over to sport or driving.</p>
      <div class="btn-row"><button class="ghost" type="button" id="tkAgain">Play again</button><button class="cta" type="button" id="tkFin">Done</button></div></div>`;
    $('#tkAgain').onclick = startTrack; $('#tkFin').onclick = closeOverlay;
  }
  $('#tkGo').onclick = () => { $('#tkGo').hidden = true; playRound(); };
}

/* ---------- Reaction and attention lab: alertness check, go / no-go, choice reaction, edge lights, timing, n-back ----------
   Logic and honest claims are in js/brain.js (LAB, PVT, GNG, CHOICE, EDGE, TTC, NBACK). Results go into the same
   brain.games history as the other games. Styles reuse the reflex-game classes plus inline styles (no new CSS).
   The browser test shortens things with globalThis.__shredLabTrials / __shredLabMaxWait / __shredPvtSeconds /
   __shredEdgeSeconds / __shredNbackBlocks. */
const LAB_IC = {
  pvt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>',
  gonogo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="7" y="2" width="10" height="20" rx="5"/><circle cx="12" cy="8" r="2"/><circle cx="12" cy="16" r="2" fill="currentColor"/></svg>',
  choice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2" fill="currentColor"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>',
  edge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="2" width="20" height="20" rx="4"/><circle cx="12" cy="12" r="2.5"/><circle cx="5.5" cy="5.5" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/><circle cx="8" cy="18.5" r="1.3" fill="currentColor"/></svg>',
  timing: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="3" fill="currentColor"/><path d="M10 12h3" stroke-dasharray="1 3"/><rect x="13" y="5" width="9" height="14" rx="2"/><path d="M19 5v14"/></svg>',
  nback: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="6" height="10" rx="1.5"/><rect x="9" y="7" width="6" height="10" rx="1.5"/><rect x="16" y="7" width="6" height="10" rx="1.5"/><path d="M5 4c3-2.5 11-2.5 14 0M19 4l-2.5-.3M19 4l-.6 2.4"/></svg>',
  worry: '<svg viewBox="0 0 24 24" fill="none" stroke="url(#zoneStroke)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M5 3L2.5 5.5M19 3l2.5 2.5"/></svg>',
  ground: '<svg viewBox="0 0 24 24" fill="none" stroke="url(#zoneStroke)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 11l4 4 4-4M4 20h16"/></svg>',
};
const capWait = ms => Math.min(ms, globalThis.__shredLabMaxWait || Infinity);
const labTrials = n => globalThis.__shredLabTrials || n;
const claim = id => `<p class="muted small" style="margin:0">${esc(B.LAB.find(g => g.id === id).claim)}</p>`;
const saveGame = rec => { brain().games.push({ at: Date.now(), ...rec }); return ctx.persist() !== false; };
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const againDone = (id, again, word = 'Again') => { $(`#${id}Again`).onclick = again; $(`#${id}Fin`).onclick = closeOverlay; };
const endRow = (id, word = 'Again') => `<div class="btn-row"><button class="ghost" type="button" id="${id}Again">${word}</button><button class="cta" type="button" id="${id}Fin">Done</button></div>`;
/** Timers that stop when the overlay closes or another game starts. */
function session() {
  overlayCleanup?.();
  const ss = { alive: true, timers: [] };
  ss.later = (fn, ms) => { const t = setTimeout(() => ss.alive && fn(), ms); ss.timers.push(t); return t; };
  overlayCleanup = () => { ss.alive = false; ss.timers.forEach(clearTimeout); };
  return ss;
}
/** Hours slept last night (or the night before, when last night is not in). */
function lastSleep() {
  return sleepRecent(ctx.S, { days: 2 }).rows.at(-1)?.h ?? null; // the one sleep reader: check-in, Sleep page or watch (1 Jan 2027)
}

/* Alertness check (PVT) */
function startPvt() {
  const ss = session(), before = B.pvtTrend(brain().games), owner = ctx.S.ownerUid || 'local';
  let trials = [], state = 'intro', sigAt = 0, endAt = 0, secs = B.PVT.seconds, waitT = null, outT = null;
  openOverlay('Alertness check', `
    <div class="stack" id="pvIntro">
      <h2 class="display h2" style="margin:0">Tap the moment the counter starts</h2>
      <p style="margin:0">Watch the box. After a wait of 2 to 10 seconds, a counter starts running. Tap as fast as you can. A tap before the counter is a false start.</p>
      <p class="small" style="margin:0">Best in the morning, on the same phone each time, so your days compare.${before.last ? ` Last check: ${before.last.median} ms.` : ''}</p>
      ${claim('pvt')}
      <div class="btn-row"><button class="cta" type="button" data-pv="${B.PVT.seconds}">Start · 3 minutes</button><button class="ghost" type="button" data-pv="${B.PVT.shortSeconds}">Start · 2 minutes</button></div>
    </div>
    <button type="button" class="lo-pad" id="pvPad" hidden style="width:100%;min-height:260px;font-variant-numeric:tabular-nums">Wait…</button>
    <div class="lo-times" id="pvLine" hidden></div>
    <div id="pvEnd"></div>`);
  const pad = $('#pvPad'), line = $('#pvLine');
  const paint = on => { pad.classList.toggle('sig', on); pad.style.background = on ? 'var(--warn)' : ''; pad.style.color = on ? 'var(--on-accent)' : ''; };
  const status = () => { const s = B.pvtScore(trials); line.innerHTML = `<span>Taps ${s.n}</span><span>Lapses ${s.lapses}</span><span class="${s.falseStarts ? 'jump' : ''}">False starts ${s.falseStarts}</span>`; };
  const clock = () => { if (state === 'done' || state === 'intro') return; $('#bpClock').textContent = mmss(endAt - performance.now()); ss.later(clock, 250); };
  function arm() {
    if (performance.now() >= endAt) return finish();
    state = 'wait'; paint(false); pad.textContent = 'Wait…';
    waitT = ss.later(() => {
      state = 'sig'; sigAt = performance.now(); paint(true);
      const tick = () => { if (!ss.alive || state !== 'sig') return; pad.textContent = String(Math.round(performance.now() - sigAt)); requestAnimationFrame(tick); };
      tick();
      outT = ss.later(() => { if (state === 'sig') record({ type: 'miss' }, 'No tap'); }, B.PVT.timeoutMs);
    }, capWait(B.pvtWait()));
  }
  function record(rt, text) {
    clearTimeout(waitT); clearTimeout(outT); trials.push(rt); state = 'show'; paint(false); pad.textContent = text; status();
    ss.later(arm, 900);
  }
  pad.addEventListener('pointerdown', () => {
    if (state === 'wait') { navigator.vibrate?.([30, 40, 30]); return record(null, 'Too soon. Wait for the counter.'); }
    if (state === 'sig') { const rt = Math.round(performance.now() - sigAt); record(rt < 100 ? null : rt, rt < 100 ? 'Too quick to be real: false start' : `${rt} ms`); }
  });
  body().querySelectorAll('[data-pv]').forEach(btn => btn.onclick = () => {
    secs = globalThis.__shredPvtSeconds || +btn.dataset.pv; endAt = performance.now() + secs * 1000;
    $('#pvIntro').hidden = true; pad.hidden = false; line.hidden = false; status(); arm(); clock();
  });
  // Leaving the app or locking the phone ends the run (26 Dec 2026): nobody could have answered. Nothing is saved.
  const left = () => {
    if (!ss.alive || state === 'done') return document.removeEventListener('visibilitychange', left);
    if (!document.hidden || state === 'intro') return;
    document.removeEventListener('visibilitychange', left); ss.alive = false; ss.timers.forEach(clearTimeout); state = 'done'; pad.hidden = true; line.hidden = true; $('#bpClock').textContent = '';
    $('#pvEnd').innerHTML = `<div class="stack"><h2 class="display h2" style="margin:0">Check stopped</h2><p style="margin:0">You left the app, so nothing was saved.</p>${endRow('pv', 'Try again')}</div>`;
    againDone('pv', startPvt);
  };
  document.addEventListener('visibilitychange', left);
  function finish() {
    state = 'done'; pad.hidden = true; line.hidden = true; $('#bpClock').textContent = ''; document.removeEventListener('visibilitychange', left);
    if ((ctx.S.ownerUid || 'local') !== owner) return closeOverlay(); // another account is signed in now: this run is not theirs
    const s = B.pvtScore(trials);
    if (s.median == null) {
      $('#pvEnd').innerHTML = `<div class="stack"><h2 class="display h2" style="margin:0">No clean taps</h2><p style="margin:0">Wait for the counter, then tap. Try again when you're ready.</p>${endRow('pv', 'Try again')}</div>`;
      return againDone('pv', startPvt);
    }
    const at = Date.now();
    if (!saveGame({ game: 'pvt', at, score: s.score, median: s.median, mean: s.mean, lapses: s.lapses, slow: s.slow, missed: s.missed, attempted: s.attempted, falseStarts: s.falseStarts, n: s.n, ...stamp(MIND, { secs, at }) })) ctx.toast('This result could not be saved on this phone.');
    const t = B.pvtTrend(brain().games), sleep = lastSleep();
    // A measurement for her own interest only (13 Dec 2026 review, mind.md M05): no sleep verdict, no training advice.
    const known = t.noise != null ? ', which is more than your normal day-to-day spread' : ' so far'; // under 4 earlier days the spread is not known, so it is not claimed
    const verdict = t.verdict === 'baseline' ? `Building your baseline: checks on ${B.PVT_BASE_DAYS + 1} different days in the last two weeks, at the same length, are needed before a comparison (${t.days.length} so far). Extra checks on the same day don't add a day.`
      : t.verdict === 'slower' ? `${t.delta} ms slower than your usual${known}. It doesn't change your training.`
      : t.verdict === 'faster' ? `${-t.delta} ms faster than your usual${known}.` : `About your usual${t.delta ? ` (${Math.abs(t.delta)} ms ${t.delta > 0 ? 'slower' : 'faster'}${t.noise != null ? ', inside your normal day-to-day spread' : ''})` : ''}.`;
    // The person's own test-to-test noise, shown so a small difference is not read as news (14 Dec 2026 5/5 work, mind and support).
    const noiseLine = t.verdict === 'baseline' ? '' : t.noise != null ? `Your checks usually move by about ±${Math.max(t.noise, 1)} ms from one day to the next. A difference under ${t.band} ms is treated as no change.`
      : `Not enough days yet to know your own day-to-day spread (4 earlier days are needed), so a difference under ${t.band} ms is treated as no change.`;
    $('#pvEnd').innerHTML = `<div class="stack"><span class="eyebrow">Today's alertness check</span><h2 class="display h2" style="margin:0">Median ${s.median} ms</h2>
      <div class="kv"><span>Median reaction time</span><span class="num">${s.median} ms</span><span>Lapses (slower than 500 ms)</span><span class="num">${s.slow}</span><span>No tap</span><span class="num">${s.missed}</span><span>False starts</span><span class="num">${s.falseStarts}</span><span>Taps counted</span><span class="num">${s.n}</span>${t.usual != null ? `<span>Your usual</span><span class="num">${t.usual} ms</span>` : ''}${sleep ? `<span>Sleep you logged</span><span class="num">${sleep} h</span>` : ''}</div>
      <p style="margin:0">${esc(verdict)}</p>
      ${noiseLine ? `<p class="small" id="pvNoise" style="margin:0">${esc(noiseLine)}</p>` : ''}
      ${t.days.length > 1 ? `<div><span class="eyebrow">Your last checks</span><div class="lo-times" id="pvTrend" style="justify-content:flex-start;margin-top:6px">${t.days.slice(-7).map(d => `<span>${new Date(d.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}: ${d.median} ms${d.lapses ? `, ${d.lapses} lapse${d.lapses === 1 ? '' : 's'}` : ''}</span>`).join('')}</div></div>` : ''}
      ${claim('pvt')}
      <p class="muted small" style="margin:0">This check is sensitive to sleep loss: after a short night, reaction times get slower and lapses go up. A phone adds its own delay, so compare with yourself, not with published numbers. It is not a medical test.</p>
      ${endRow('pv')}</div>`;
    againDone('pv', startPvt);
  }
}

/* Go / no-go */
const GN_LIGHT = 'width:150px;height:150px;margin:0 auto;display:grid;place-items:center;font:800 1.5rem/1 var(--f-display);border:3px solid var(--line-strong);transition:background .05s;';
function startGoNoGo() {
  const ss = session(), trials = B.gngTrials(Math.random, labTrials(B.GNG.trials));
  let i = -1, state = 'intro', litAt = 0, results = [], t1 = null;
  openOverlay('Go / no-go', `<p style="margin:0" id="gnMsg">Wait for the light. <b>Green: tap</b> as fast as you can. <b>Red: don't tap.</b> A tap before the light is a false start.</p>
    <div id="gnLight" style="${GN_LIGHT}border-radius:50%;background:var(--surface-2);color:var(--muted)">Ready</div>
    <button type="button" class="lo-pad" id="gnPad" style="width:100%">Tap here to start</button>
    <div class="mg-stat"><span>Greens hit <b class="num" id="gnHit">0</b></span><span>Reds tapped <b class="num" id="gnBad">0</b></span></div>
    ${claim('gonogo')}<div id="gnEnd"></div>`);
  const light = $('#gnLight'), pad = $('#gnPad');
  // Green is a circle that says GO; red is a square that says STOP, so it doesn't depend on colour alone.
  const show = k => { light.className = k; light.textContent = k === 'go' ? 'GO' : k === 'stop' ? 'STOP' : '…'; light.style.background = k === 'go' ? 'var(--good)' : k === 'stop' ? 'var(--bad)' : 'var(--surface-2)'; light.style.color = k === 'idle' ? 'var(--muted)' : 'var(--on-accent)'; light.style.borderRadius = k === 'stop' ? '16%' : '50%'; };
  function next() {
    if (++i >= trials.length) return finish();
    $('#bpClock').textContent = `${i + 1} / ${trials.length}`; state = 'wait'; show('idle'); pad.textContent = 'Tap on green only';
    t1 = ss.later(() => {
      const tr = trials[i]; state = 'lit'; litAt = performance.now(); show(tr.go ? 'go' : 'stop');
      t1 = ss.later(() => done({ go: tr.go, rt: null }, tr.go ? 'Missed that green' : 'Held back ✓'), B.GNG.windowMs);
    }, capWait(trials[i].wait));
  }
  function done(r, text) {
    clearTimeout(t1); results.push(r); state = 'show'; show('idle'); pad.textContent = text;
    const s = B.gngScore(results); $('#gnHit').textContent = s.hits; $('#gnBad').textContent = s.commissions;
    ss.later(next, 700);
  }
  pad.addEventListener('pointerdown', () => {
    if (state === 'intro') return next();
    if (state === 'wait') { navigator.vibrate?.([30, 40, 30]); return done({ go: trials[i].go, rt: null, early: true }, 'Too soon'); }
    if (state !== 'lit') return;
    const rt = Math.round(performance.now() - litAt);
    if (trials[i].go) done({ go: true, rt }, `${rt} ms`); else { navigator.vibrate?.(40); done({ go: false, rt }, 'That was red'); }
  });
  function finish() {
    state = 'done'; pad.hidden = true; light.hidden = true; $('#bpClock').textContent = '';
    const s = B.gngScore(results), prev = B.bests(brain().games).gonogo;
    saveGame({ game: 'gonogo', score: s.score, meanRT: s.meanRT, commissions: s.commissions, omissions: s.omissions, early: s.early, noGo: s.noGo }); if (runNext('gonogo')) return;
    $('#gnEnd').innerHTML = `<div class="stack"><h2 class="display h2" style="margin:0">${s.commissions === 0 && s.early === 0 ? 'Clean: no red taps' : `${s.commissions} red tap${s.commissions === 1 ? '' : 's'}`}</h2>
      <div class="kv"><span>Average reaction on green</span><span class="num">${s.meanRT != null ? `${s.meanRT} ms` : '–'}</span><span>Greens hit</span><span class="num">${s.hits} of ${s.go}</span><span>Reds tapped (commission errors)</span><span class="num">${s.commissions} of ${s.noGo}</span><span>False starts</span><span class="num">${s.early}</span><span>Score</span><span class="num">${s.score}</span></div>
      <p class="muted small" style="margin:0">${prev != null && s.score > prev ? 'New personal best. ' : prev != null ? `Your best score is ${prev}. ` : ''}Going faster usually means more red taps. The aim is fast and clean.</p>
      ${claim('gonogo')}${endRow('gn')}</div>`;
    againDone('gn', startGoNoGo);
  }
}

/* Choice reaction */
function startChoice() {
  const ss = session(), trials = B.choiceTrials(Math.random, labTrials(B.CHOICE.trials));
  let i = -1, state = 'intro', litAt = 0, results = [];
  openOverlay('Choice reaction', `<p style="margin:0" id="crMsg">Four pads. One lights up after a short wait. <b>Tap the lit pad</b> as fast as you can. A wrong pad counts as an error.</p>
    <div class="cc-btns" id="crPads">${Array.from({ length: B.CHOICE.targets }, (_, k) => `<button type="button" class="cc-b cr-b" data-k="${k}" style="--c:var(--surface-2);height:112px" aria-label="Pad ${k + 1}"></button>`).join('')}</div>
    <div class="mg-stat"><span>Right <b class="num" id="crRight">0</b></span><span>Wrong <b class="num" id="crWrong">0</b></span></div>
    <button class="cta" type="button" id="crGo">Start</button>${claim('choice')}<div id="crEnd"></div>`);
  const pads = [...$('#crPads').children];
  const lightUp = k => pads.forEach((el, n) => { el.classList.toggle('on', n === k); el.style.setProperty('--c', n === k ? 'var(--warn)' : 'var(--surface-2)'); });
  function next() {
    if (++i >= trials.length) return finish();
    $('#bpClock').textContent = `${i + 1} / ${trials.length}`; state = 'wait'; lightUp(-1);
    ss.later(() => { state = 'lit'; litAt = performance.now(); lightUp(trials[i].target); }, capWait(trials[i].wait));
  }
  $('#crPads').addEventListener('pointerdown', e => {
    const t = e.target.closest('[data-k]'); if (!t || state !== 'lit') return;
    const ok = +t.dataset.k === trials[i].target; results.push({ ok, rt: Math.round(performance.now() - litAt) }); state = 'show';
    if (!ok) navigator.vibrate?.(30);
    $('#crRight').textContent = results.filter(r => r.ok).length; $('#crWrong').textContent = results.filter(r => !r.ok).length;
    lightUp(-1); next();
  });
  $('#crGo').onclick = () => { $('#crGo').hidden = true; $('#crMsg').textContent = 'Tap the pad that lights up.'; next(); };
  function finish() {
    state = 'done'; $('#crPads').hidden = true; $('#bpClock').textContent = '';
    const s = B.choiceScore(results), last = [...brain().games].filter(g => g.game === 'choice').sort((a, b) => b.at - a.at)[0];
    saveGame({ game: 'choice', score: s.score, meanRT: s.meanRT, accuracy: s.accuracy }); if (runNext('choice')) return;
    $('#crEnd').innerHTML = `<div class="stack"><h2 class="display h2" style="margin:0">${s.meanRT != null ? `${s.meanRT} ms` : 'No right answers'}</h2>
      <div class="kv"><span>Average reaction (right pads)</span><span class="num">${s.meanRT != null ? `${s.meanRT} ms` : '–'}</span><span>Accuracy</span><span class="num">${s.accuracy}%</span><span>Wrong pads</span><span class="num">${s.errors}</span>${last?.meanRT ? `<span>Last time</span><span class="num">${last.meanRT} ms</span>` : ''}</div>
      <p class="muted small" style="margin:0">Choosing between four takes longer than reacting to one light: compare this with your Lights Out time.</p>
      ${claim('choice')}${endRow('cr')}</div>`;
    againDone('cr', startChoice);
  }
}

/* Edge lights: the Reaction Wall with a centre task that holds the eyes */
function startEdge() {
  const ss = session(), SECS = globalThis.__shredEdgeSeconds || B.EDGE.seconds;
  const P = [[9, 9], [50, 9], [91, 9], [91, 50], [91, 91], [50, 91], [9, 91], [9, 50]];
  let lit = -1, litAt = 0, rts = [], wrong = 0, shown = 0, caught = 0, starOn = false, end = 0, cT = null;
  openOverlay('Edge lights', `<p style="margin:0" id="egMsg"><b>Keep your eyes on the centre.</b> When it shows a star, tap it. Lights also come on at the edges: hit each one without looking away from the centre. ${SECS} seconds.</p>
    <div class="tk-box" id="egBox" style="user-select:none;-webkit-user-select:none">
      ${P.map(([x, y], n) => `<button type="button" class="bk-l" data-e="${n}" style="left:${x}%;top:${y}%;min-width:48px;padding:0" aria-label="Edge light ${n + 1}"></button>`).join('')}
      <button type="button" id="egC" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:26%;min-width:72px;aspect-ratio:1;border-radius:50%;border:2px solid var(--line-strong);background:var(--surface-2);color:var(--text);font:800 2rem/1 var(--f-display);padding:0;cursor:pointer" aria-label="Centre">+</button>
    </div>
    <div class="mg-stat"><span>Edge hits <b class="num" id="egHits">0</b></span><span>Stars caught <b class="num" id="egStars">0 of 0</b></span></div>
    <button class="cta" type="button" id="egGo">Start</button>${claim('edge')}<div id="egEnd"></div>`);
  const ls = [...$('#egBox').querySelectorAll('.bk-l')], c = $('#egC');
  const star = on => { starOn = on; c.classList.toggle('star', on); c.textContent = on ? '★' : '+'; c.style.background = on ? 'var(--warn)' : 'var(--surface-2)'; c.style.color = on ? 'var(--on-accent)' : 'var(--text)'; $('#egStars').textContent = `${caught} of ${shown}`; };
  const light = () => { if (lit >= 0) ls[lit].classList.remove('on'); lit = B.edgeNext(lit); ls[lit].classList.add('on'); litAt = performance.now(); };
  const centre = () => { cT = ss.later(() => { if (!end) return; shown++; star(true); cT = ss.later(() => { star(false); centre(); }, B.EDGE.windowMs); }, capWait(B.edgeGap())); };
  $('#egBox').addEventListener('pointerdown', e => {
    if (!end) return;
    if (e.target.closest('#egC')) { if (starOn) { caught++; clearTimeout(cT); star(false); centre(); } else { wrong++; navigator.vibrate?.(30); } return; }
    const t = e.target.closest('[data-e]'); if (!t) return;
    if (+t.dataset.e === lit) { rts.push(Math.round(performance.now() - litAt)); $('#egHits').textContent = rts.length; t.classList.add('hit'); setTimeout(() => t.classList.remove('hit'), 160); light(); }
    else { wrong++; t.classList.add('miss'); setTimeout(() => t.classList.remove('miss'), 200); }
  });
  const tick = () => { const left = end - performance.now(); $('#bpClock').textContent = `${Math.max(0, Math.ceil(left / 1000))} s`; if (left <= 0) return finish(); ss.later(tick, 100); };
  $('#egGo').onclick = () => { $('#egGo').hidden = true; $('#egMsg').innerHTML = '<b>Eyes on the centre.</b> Tap the star. Hit the edge lights.'; end = performance.now() + SECS * 1000; light(); centre(); tick(); };
  function finish() {
    end = 0; clearTimeout(cT); if (starOn) { shown--; star(false); } if (lit >= 0) ls[lit].classList.remove('on');
    const s = B.edgeScore({ rts, wrong, centreShown: shown, centreHit: caught }), prev = B.bests(brain().games).edge;
    saveGame({ game: 'edge', score: s.score, hits: s.hits, meanRT: s.meanRT, centrePct: s.centrePct, wrong: s.wrong }); if (runNext('edge')) return;
    $('#egBox').hidden = true; $('#bpClock').textContent = '';
    $('#egEnd').innerHTML = `<div class="stack"><h2 class="display h2" style="margin:0">${s.hits} edge hits</h2>
      <div class="kv"><span>Edge lights hit</span><span class="num">${s.hits}</span><span>Average time to hit</span><span class="num">${s.meanRT != null ? `${s.meanRT} ms` : '–'}</span><span>Centre stars caught</span><span class="num">${s.centreHit} of ${s.centreShown}</span><span>Wrong taps</span><span class="num">${s.wrong}</span><span>Score (hits × stars caught)</span><span class="num">${s.score}</span></div>
      <p class="muted small" style="margin:0">${prev != null && s.score > prev ? 'New personal best. ' : prev != null ? `Your best score is ${prev}. ` : ''}Missed stars mean your eyes left the centre, so they lower the score.</p>
      ${claim('edge')}${endRow('eg')}</div>`;
    againDone('eg', startEdge);
  }
}

/* Time to contact */
function startTiming() {
  const ss = session(), N = labTrials(B.TTC.trials);
  let k = 0, errors = [], tr = null, t0 = 0, state = 'intro', lateT = null;
  openOverlay('Time to contact', `<p style="margin:0" id="ttMsg">The ball rolls to the right and goes behind a cover. It keeps moving at the same speed. <b>Tap when it would reach the red line.</b></p>
    <div id="ttTrack" style="position:relative;height:110px;border-radius:18px;border:1px solid var(--line);background:var(--surface);overflow:hidden">
      <div id="ttBall" style="position:absolute;top:50%;left:0;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:var(--warn)"></div>
      <div id="ttCover" style="position:absolute;top:0;bottom:0;right:0;left:45%;background:var(--surface-3);border-left:1px solid var(--line-strong)"></div>
      <div aria-hidden="true" style="position:absolute;top:0;bottom:0;left:${B.TTC.line * 100}%;width:3px;margin-left:-1px;background:var(--bad)"></div>
    </div>
    <button type="button" class="lo-pad" id="ttPad" style="width:100%">Tap here to start</button>
    <div class="lo-times" id="ttLine"></div>${claim('timing')}<div id="ttEnd"></div>`);
  const ball = $('#ttBall'), cover = $('#ttCover'), pad = $('#ttPad');
  const fmt = e => e == null ? 'no tap' : `${e > 0 ? '+' : e < 0 ? '−' : ''}${Math.abs(e)} ms`;
  function go() {
    if (k >= N) return finish();
    k++; $('#bpClock').textContent = `${k} / ${N}`; tr = B.ttcTrial();
    cover.style.left = `${tr.coverAt * 100}%`; cover.style.opacity = 1; ball.style.left = '0%'; state = 'ready'; pad.textContent = 'Watch the ball…';
    ss.later(() => {
      state = 'run'; t0 = performance.now(); pad.textContent = 'Tap when it reaches the line';
      const step = () => { if (!ss.alive || state !== 'run') return; ball.style.left = `${B.ttcX(tr, performance.now() - t0) * 100}%`; requestAnimationFrame(step); };
      step();
      lateT = ss.later(() => { if (state === 'run') land(null); }, tr.travelMs + B.TTC.lateMs);
    }, 700);
  }
  function land(err) {
    clearTimeout(lateT); state = 'show'; errors.push(err);
    ball.style.left = `${B.ttcX(tr, tr.travelMs + (err ?? B.TTC.lateMs)) * 100}%`; cover.style.opacity = .25; // show where the ball really was
    pad.textContent = err == null ? 'No tap that time' : Math.abs(err) < 50 ? `Spot on (${fmt(err)})` : err < 0 ? `${-err} ms early` : `${err} ms late`;
    $('#ttLine').innerHTML = errors.map((e, n) => `<span class="${e == null ? 'jump' : ''}">${n + 1}. ${fmt(e)}</span>`).join('');
    ss.later(go, globalThis.__shredLabMaxWait ? 200 : 1100);
  }
  pad.addEventListener('pointerdown', () => {
    if (state === 'intro') return go();
    if (state === 'run') land(Math.round(performance.now() - t0 - tr.travelMs));
  });
  function finish() {
    state = 'done'; pad.hidden = true; $('#ttTrack').hidden = true; $('#bpClock').textContent = '';
    const s = B.ttcScore(errors), last = [...brain().games].filter(g => g.game === 'timing').sort((a, b) => b.at - a.at)[0];
    saveGame({ game: 'timing', score: s.score, meanAbs: s.meanAbs, bias: s.bias, missed: s.missed }); if (runNext('timing')) return;
    $('#ttEnd').innerHTML = `<div class="stack"><h2 class="display h2" style="margin:0">Off by ${s.meanAbs} ms on average</h2>
      <div class="kv"><span>Average timing error</span><span class="num">${s.meanAbs} ms</span><span>You tend to tap</span><span class="num">${Math.abs(s.bias) < 30 ? 'on time' : s.bias < 0 ? `${-s.bias} ms early` : `${s.bias} ms late`}</span><span>Closest tap</span><span class="num">${s.best} ms</span><span>No tap</span><span class="num">${s.missed}</span>${last?.meanAbs != null ? `<span>Last time</span><span class="num">${last.meanAbs} ms</span>` : ''}</div>
      ${claim('timing')}${endRow('tt')}</div>`;
    againDone('tt', startTiming);
  }
}

/* N-back */
function startNback() {
  const ss = session(), BLOCKS = globalThis.__shredNbackBlocks || B.NBACK.blocks;
  let n = B.nbackStart(brain().games), block = 0, topN = n; const allT = [], allP = [];
  const ex = k => k === 1 ? 'Example: B, <b>B</b> is a match.' : k === 2 ? 'Example: B, K, <b>B</b> is a match.' : k === 3 ? 'Example: B, K, T, <b>B</b> is a match.' : 'Example: B, K, T, M, <b>B</b> is a match.';
  openOverlay('N-back', `<div class="stack" id="nbIntro">
      <h2 class="display h2" style="margin:0">${n}-back</h2>
      <p style="margin:0">Letters appear one at a time. Press <b>Match</b> when the letter is the same as the one <b>${n} back</b>. If it isn't, do nothing.</p>
      <p class="small" style="margin:0">${ex(n)} ${BLOCKS} short blocks. It gets harder after a strong block and easier after a weak one.</p>
      ${claim('nback')}<button class="cta" type="button" id="nbGo">Start</button></div>
    <div class="stack" id="nbPlay" hidden>
      <div id="nbLetter" aria-live="off" style="height:150px;display:grid;place-items:center;font:800 5.5rem/1 var(--f-display);border-radius:22px;border:1px solid var(--line);background:var(--surface)"></div>
      <button type="button" class="lo-pad" id="nbPad" style="width:100%;min-height:130px">Match</button>
      <p class="small muted" id="nbMsg" style="margin:0;text-align:center"></p></div>
    <div id="nbEnd"></div>`);
  const letter = $('#nbLetter'), pad = $('#nbPad'), fast = ms => Math.min(ms, globalThis.__shredLabMaxWait || Infinity);
  async function runBlock() {
    block++; topN = Math.max(topN, n);
    const seq = B.nbackSeq(n), pressed = seq.items.map(() => false); let cur = -1;
    $('#nbIntro').hidden = true; $('#nbEnd').innerHTML = ''; $('#nbPlay').hidden = false; $('#nbMsg').textContent = `${n}-back · block ${block} of ${BLOCKS}`;
    pad.onpointerdown = () => {
      if (cur < 0 || pressed[cur]) return;
      pressed[cur] = true; const ok = seq.target[cur];
      pad.textContent = ok ? 'Match ✓' : 'Match ✗'; pad.style.borderColor = ok ? 'var(--good)' : 'var(--bad)'; if (!ok) navigator.vibrate?.(30);
    };
    await wait(fast(800));
    for (let i = 0; i < seq.items.length; i++) {
      if (!ss.alive) return;
      cur = i; pad.textContent = 'Match'; pad.style.borderColor = ''; $('#bpClock').textContent = `${i + 1} / ${seq.items.length}`;
      letter.textContent = seq.items[i]; await wait(fast(B.NBACK.showMs));
      letter.textContent = ''; await wait(fast(B.NBACK.gapMs));
    }
    if (!ss.alive) return;
    cur = -1; pad.onpointerdown = null;
    const s = B.nbackScore(seq.target, pressed, n), next = B.nbackNext(n, s.net);
    allT.push(...seq.target.slice(n)); allP.push(...pressed.slice(n));
    if (block >= BLOCKS) return finish(next);
    $('#nbPlay').hidden = true;
    $('#nbEnd').innerHTML = `<div class="stack"><b>Block ${block}: ${s.hits} of ${s.hits + s.misses} matches caught, ${s.falseAlarms} false alarm${s.falseAlarms === 1 ? '' : 's'}</b>
      <p style="margin:0">${next > n ? `Strong block. Next is ${next}-back: match the letter ${next} back.` : next < n ? `That was hard. Next is ${next}-back: match the letter ${next} back.` : `Next block stays at ${n}-back.`}</p>
      <button class="cta" type="button" id="nbNext">Next block</button></div>`;
    n = next; $('#nbNext').onclick = runBlock;
  }
  $('#nbGo').onclick = runBlock;
  function finish(next) {
    $('#nbPlay').hidden = true; $('#bpClock').textContent = '';
    const s = B.nbackScore(allT, allP), prev = B.bests(brain().games).nback, score = 100 * (topN - 1) + Math.max(0, s.net);
    saveGame({ game: 'nback', score, n: topN, next, net: s.net, dprime: s.dprime, hits: s.hits, misses: s.misses, falseAlarms: s.falseAlarms });
    $('#nbEnd').innerHTML = `<div class="stack"><h2 class="display h2" style="margin:0">Reached ${topN}-back</h2>
      <div class="kv"><span>Matches caught (hits)</span><span class="num">${s.hits} of ${s.hits + s.misses}</span><span>False alarms</span><span class="num">${s.falseAlarms}</span><span>Hits minus false alarms</span><span class="num">${s.net} of 100</span><span>Sensitivity (d′)</span><span class="num">${s.dprime.toFixed(2)}</span><span>Accuracy</span><span class="num">${s.accuracy}%</span><span>Next time starts at</span><span class="num">${next}-back</span></div>
      <p class="muted small" style="margin:0">${prev != null && score > prev ? 'New personal best. ' : ''}Hits minus false alarms: 100 is perfect, 0 is what guessing gets. d′ is the same idea on the scale researchers use (0 = guessing, above 2 = strong).</p>
      ${claim('nback')}${endRow('nb')}</div>`;
    againDone('nb', startNback);
  }
}

/* ---------- Mind tools: worry time and 1-minute grounding (logic in js/mind.js) ----------
   They live on the Brain screen and open in the same overlay, so any screen can open them: a button with
   data-brain="worry" or data-brain="ground" works anywhere (e.g. on the Calm screen), or call the exports. */
const TA_STYLE = 'background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-sm);padding:11px 12px;width:100%;color:var(--text);font:inherit;resize:vertical;min-height:64px';
const getWorry = () => (ctx.S.worry = { ...M.worryBlank(), ...(ctx.S.worry || {}) });
const setWorry = w => { ctx.S.worry = w; ctx.persist(); };
/** One line for a tile: what's parked and when worry time is. */
export function worryLine(now = Date.now()) {
  const st = M.worryState(ctx.S.worry, now);
  return st.phase === 'due' ? `It's worry time: ${st.open} parked ${st.open === 1 ? 'worry' : 'worries'} to look at. 15 minutes.`
    : st.phase === 'parked' ? `${st.open} parked. Worry time today at ${st.slot}.`
    : st.phase === 'done' ? (st.open ? `Done for today. ${st.open} kept for tomorrow at ${st.slot}.` : 'Worry time done for today.')
    : 'Park a worry now, look at it in one 15-minute slot later. May help you worry less.';
}
export function openWorryTime() {
  const ss = session(); let mode = 'home';
  openOverlay('Worry time', '<div class="stack" id="wtBox"></div>');
  const box = $('#wtBox');
  function home(note = '') {
    mode = 'home'; $('#bpClock').textContent = '';
    const w = getWorry(), st = M.worryState(w), open = M.openWorries(w), steps = M.worrySteps(w);
    box.innerHTML = `${note}
      <h2 class="display h2" style="margin:0">Park it now. Look at it later.</h2>
      <p style="margin:0">When a worry shows up, write it down here and carry on with your day. Then give your worries one 15-minute slot. In studies, putting worries off to a set time may help people spend less time worrying. The effect is small.</p>
      <label class="field">A worry to park<textarea id="wtText" rows="2" maxlength="${M.WORRY.maxLen}" placeholder="One line is enough" style="${TA_STYLE}"></textarea></label>
      <button class="cta" type="button" id="wtPark">Park it</button>
      <div class="card stack"><div class="card-head"><b>Parked for worry time</b><span class="muted small num" id="wtCount">${open.length}</span></div>
        ${open.length ? `<div class="list" id="wtList">${open.map(x => `<div class="row"><div>${esc(x.text)}</div><span class="r">${new Date(x.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></div>`).join('')}</div>` : '<p class="muted small" style="margin:0">Nothing parked.</p>'}
        <label class="field">Your worry time each day<input type="time" id="wtSlot" value="${st.slot}"></label>
        <p class="muted small" style="margin:0">Pick a time you can keep. Not the last hour before bed.</p>
        ${open.length ? `<button class="${st.phase === 'due' ? 'cta' : 'ghost'}" type="button" id="wtStart">${st.phase === 'due' ? 'It\'s worry time: start 15 minutes' : st.phase === 'done' ? 'Look at them again now' : 'Start worry time now'}</button>` : ''}
      </div>
      ${steps.length ? `<div class="card stack"><b>Next steps you wrote this week</b><div class="list">${steps.map(x => `<div class="row"><div><b>${esc(x.step)}</b><span class="small muted" style="display:block">${esc(x.text)}</span></div></div>`).join('')}</div></div>` : ''}
      <p class="muted small" style="margin:0">Your worries stay on this phone. This is a self-help skill, not treatment. If worry is taking over your days or your sleep, talk to a doctor or someone you trust.</p>
      <button class="ghost" type="button" id="wtClose">Close</button>`;
    $('#wtPark').onclick = () => {
      const text = $('#wtText').value.trim(); if (!text) return ctx.toast('Write the worry first.');
      // A worry that sounds unsafe gets the help card first, not "park it till later" (M1, 18 Dec 2026, js/urgent-note.js).
      const flag = UN.noteSafety(text);
      let saved = true; try { setWorry(M.parkWorry(getWorry(), text)); } catch (e) { saved = false; console.warn('worry', e); }
      if (flag) return home(UN.helpCardHTML(flag, { id: 'wtSupport', where: 'phone', text }) + (saved ? '' : '<p class="muted small" style="margin:0">It could not be saved on this phone.</p>'));
      home(`<div class="card stack" id="wtNote"><b>Parked.</b><p class="small" style="margin:0">It will be here at ${esc(M.worryState(getWorry()).slot)}. If it comes back before then, tell yourself: "Not now, later."</p></div>`);
    };
    $('#wtSlot').onchange = e => { setWorry(M.setWorrySlot(getWorry(), e.target.value)); ctx.toast(`Worry time set for ${getWorry().slot}.`); };
    $('#wtStart')?.addEventListener('click', review);
    $('#wtClose').onclick = closeOverlay;
  }
  function review() {
    mode = 'review';
    const endAt = Date.now() + (globalThis.__shredWorrySeconds || M.WORRY.minutes * 60) * 1000, queue = M.openWorries(getWorry()).map(x => x.id);
    let i = 0;
    const tick = () => { if (mode !== 'review') return; const left = endAt - Date.now(); $('#bpClock').textContent = mmss(left); if (left <= 0) return finish(true); ss.later(tick, 500); };
    const finish = timeUp => {
      setWorry(M.finishWorryTime(getWorry())); const left = M.openWorries(getWorry()).length;
      home(`<div class="card stack" id="wtNote"><b>${timeUp ? 'Time\'s up' : 'Worry time done'}</b><p class="small" style="margin:0">${left ? `${left} kept for tomorrow. ` : ''}That's it for today. If a worry comes back, park it here and leave it until tomorrow's slot.</p></div>`);
    };
    const show = () => {
      if (i >= queue.length) return finish(false);
      const x = getWorry().items.find(y => y.id === queue[i]);
      box.innerHTML = `<span class="eyebrow">Worry ${i + 1} of ${queue.length}</span>
        <h2 class="display h2" style="margin:0" id="wtCur">${esc(x.text)}</h2>
        <p style="margin:0">Give it your full attention now. Then decide: is there one thing you can do about it?</p>
        <label class="field">One next step, if there is one<input type="text" id="wtStep" maxlength="${M.WORRY.maxLen}" placeholder="e.g. Call the bank at 9 tomorrow"></label>
        <button class="cta" type="button" data-wt="step">Save this step</button>
        <div class="btn-row"><button class="ghost" type="button" data-wt="letgo">Nothing I can do: let it go</button><button class="ghost" type="button" data-wt="keep">Keep it for tomorrow</button></div>`;
      box.querySelectorAll('[data-wt]').forEach(btn => btn.onclick = () => {
        const how = btn.dataset.wt, step = $('#wtStep').value.trim();
        if (how === 'step' && !step) return ctx.toast('Write the step first, or pick another answer.');
        setWorry(M.resolveWorry(getWorry(), x.id, how, step)); i++; show();
      });
    };
    show(); tick();
  }
  home();
}

export function openGrounding() {
  const ss = session(), steps = M.GROUNDING.steps, ms = globalThis.__shredGroundMs || M.groundingStepMs();
  let i = -1, t = null;
  openOverlay('1-minute grounding', `<div class="stack" id="grBox">
    <h2 class="display h2" style="margin:0">5-4-3-2-1</h2>
    <p style="margin:0">A simple attention reset. For one minute, point your attention at what is around you, one sense at a time. Name each thing aloud or in your head.</p>
    <button class="cta" type="button" id="grGo">Start</button>
    <p class="muted small" style="margin:0">This exercise has not been tested on its own in trials, so we make no claim about what it does.</p></div>`);
  const box = $('#grBox');
  const next = () => {
    clearTimeout(t); if (++i >= steps.length) return done();
    const s = steps[i]; $('#bpClock').textContent = `${i + 1} / ${steps.length}`;
    box.innerHTML = `<div class="num" id="grN" style="font:800 6rem/1 var(--f-display);text-align:center">${s.n}</div>
      <h2 class="display h2" style="margin:0;text-align:center" id="grText">${esc(s.text)}</h2>
      <button class="ghost" type="button" id="grNext">${i === steps.length - 1 ? 'Finish' : 'Next'}</button>`;
    $('#grNext').onclick = next; t = ss.later(next, ms);
  };
  const done = () => {
    $('#bpClock').textContent = '';
    box.innerHTML = `<h2 class="display h2" style="margin:0">That's the minute</h2><p style="margin:0">Carry on with your day, or go round once more.</p>${endRow('gr')}`;
    againDone('gr', openGrounding);
  };
  $('#grGo').onclick = next;
}

/* ---------- Verse Order (Quran game) ---------- */
async function startOrder(setId) {
  await quran();
  const b = brain();
  // Default: the surah being learned most recently, else Al-Fatiha.
  const recent = Object.entries(b.quran).sort((x, y) => (y[1].last || 0) - (x[1].last || 0))[0]?.[0].split(':')[0];
  let set = null;
  try { set = await getSet(setId) || await getSet(recent); } catch {}
  set ||= Q.sets[0];
  const parts = set.ayahs.flatMap(a => B.chunks(B.words(a.ar)).map((ws, i, all) => ({ a: a.a, ws, part: all.length > 1 ? `${i + 1}/${all.length}` : '' })));
  let k = 0, firstTry = 0, total = 0, alive = true;
  overlayCleanup = () => { alive = false; };
  openOverlay(`Verse Order · ${nice(set)}`, `<p style="margin:0" class="muted">Tap the words in the right order (right to left). Tap a placed word to undo it.</p>
    <div class="vo-ref" id="voRef"></div><div class="vo-line ar" dir="rtl" id="voLine"></div><div class="vo-bank ar" dir="rtl" id="voBank"></div>
    <div class="btn-row"><button class="ghost" type="button" id="voHear">Hear it</button><button class="ghost" type="button" id="voSkip">Show answer</button></div>`);
  const line = $('#voLine'), bank = $('#voBank');
  function show() {
    if (!alive) return;
    if (k >= parts.length) return finish();
    const p = parts[k], sh = B.shuffleWords(p.ws);
    let placed = [], missed = false;
    $('#voRef').textContent = `Verse ${p.a}${p.part ? ` · part ${p.part}` : ''} · ${k + 1} of ${parts.length}`;
    $('#bpClock').textContent = `${firstTry} right first time`;
    const draw = () => {
      line.innerHTML = placed.map((n, u) => `<button type="button" class="vo-w placed" data-u="${u}">${esc(sh[n].w)}</button>`).join('') || '<span class="muted small">…</span>';
      bank.innerHTML = sh.map((x, n) => placed.includes(n) ? '' : `<button type="button" class="vo-w" data-n="${n}">${esc(x.w)}</button>`).join('');
    };
    draw();
    bank.onclick = e => {
      const t = e.target.closest('[data-n]'); if (!t) return;
      const n = +t.dataset.n;
      // Right if it's the next word (a word that appears twice in the verse can be either copy).
      if (sh[n].w !== p.ws[placed.length]) { missed = true; t.classList.add('miss'); navigator.vibrate?.(30); setTimeout(() => t.classList.remove('miss'), 300); return; }
      placed.push(n); draw();
      if (placed.length === p.ws.length) { if (!missed) firstTry++; line.classList.add('done'); setTimeout(() => { line.classList.remove('done'); k++; show(); }, 700); }
    };
    line.onclick = e => { const t = e.target.closest('[data-u]'); if (!t) return; placed = placed.slice(0, +t.dataset.u); draw(); };
    $('#voHear').onclick = () => playAyah(set.s, p.a);
    $('#voSkip').onclick = () => { missed = true; placed = p.ws.map((w, i) => sh.findIndex((x, n) => x.i === i)); draw(); setTimeout(() => { k++; show(); }, 1400); };
  }
  function finish() {
    const b2 = brain(); b2.games.push({ game: 'order', at: Date.now(), score: firstTry, set: set.id }); ctx.persist();
    body().innerHTML = `<h2 class="display h2" style="margin:0">${firstTry} of ${parts.length} right first time</h2><p class="muted" style="margin:0">${nice(set)} in order. Recite it once more aloud while it's fresh.</p><button class="cta" type="button" id="voFin">Done</button>`;
    $('#voFin').onclick = closeOverlay;
  }
  show();
}

/* ---------- Quran memory screen ---------- */
export async function renderQuran() {
  const el = $('#quranMain'); if (!el) return;
  try { await quran(); } catch { el.innerHTML = '<p class="muted">Couldn\'t load the Quran text. Check your connection and try again.</p>'; return; }
  const b = brain(), due = B.dueCards(b.quran).length;
  let set = null;
  try { set = openSet && await getSet(openSet); } catch {}
  if (!set) {
    // Whole surahs started from the reader (not in the short-surah list).
    const ids = [...new Set(Object.keys(b.quran).map(k => k.split(':')[0]))].filter(id => !Q.sets.some(x => x.id === id));
    let extraHtml = '';
    if (ids.length) {
      let idx = null; try { idx = await quranIndex(); } catch {}
      extraHtml = `<div class="card stack"><b>Also learning</b><div class="list">${ids.map(id => { const n = +id.slice(1), m = idx?.surahs[n - 1]; const started = Object.keys(b.quran).filter(k => k.startsWith(id + ':')).length; return `<button type="button" class="row q-row" data-brain="set:${id}"><span class="q-num num">${n}</span><div><b>${esc(m?.name || 'Surah ' + n)}</b> <span class="ar q-ar" dir="rtl">${esc((m?.arName || '').replace(/^سُورَةُ\s*/, ''))}</span><span class="q-sub small muted">${started} of ${m?.verses ?? '?'} verses started</span></div></button>`; }).join('')}</div></div>`;
    }
    el.innerHTML = `
      <p class="muted" style="margin:0">Learn a verse at a time: listen, read along, fade the words away, recite from memory. Then review on a schedule so it stays.</p>
      ${due ? `<div class="card stack due-card"><b>${due} verse${due === 1 ? '' : 's'} to review today</b><p class="small muted" style="margin:0">Recite each one from memory, then check yourself.</p><button class="cta" type="button" data-brain="review">Review now</button></div>` : ''}
      <div class="list q-sets">${Q.sets.map(s => { const p = B.setProgress(s, b.quran); return `<button type="button" class="row q-row" data-brain="set:${s.id}"><span class="q-num num">${s.id === 'kursi' ? '2:255' : s.id === 'baqarah-end' ? '2:285' : s.s}</span><div><b>${esc(nice(s))}</b> <span class="ar q-ar" dir="rtl">${esc(s.arName.replace(/^سُورَةُ\s*/, ''))}</span><span class="q-sub small muted">${esc(s.meaning)} · ${s.ayahs.length} verse${s.ayahs.length === 1 ? '' : 's'}</span>${p.started ? `<span class="bs-bar q-bar"><i style="width:${Math.max(4, Math.round(100 * p.started / p.total))}%" class="started"></i><i style="width:${p.pct}%"></i></span>` : ''}</div><span class="r">${p.memorised ? `${p.memorised}/${p.total}` : p.started ? 'Learning' : ''}</span></button>`; }).join('')}</div>
      ${extraHtml}
      <button type="button" class="tile" data-brain="reader"><span class="tile-ic quran-ic">${QURAN_IC}</span><span><b>Read the full Quran</b><span>All 114 surahs with translation and recitation. Memorise any surah from there.</span></span></button>
      <details class="card"><summary><b>How the review schedule works</b></summary><div class="stack small" style="margin-top:10px">
        <p style="margin:0">Each time you recite a verse well from memory, its next review moves further away: 1 day, 3 days, a week, 2 weeks, a month and beyond. Stumble, and it comes back sooner. A verse counts as memorised after 4 good reviews.</p>
        <p style="margin:0">This is spaced repetition, the most reliable method for long-term memory, and the same idea as daily muraja'ah. The Prophet ﷺ said to keep reciting the Quran, because it slips away faster than a camel from its rope (Bukhari 5033, Muslim 791).</p>
        <p style="margin:0">You mark yourself, so be honest. If you can, recite to someone who knows it, or a teacher, to check your tajweed.</p>
      </div></details>
      <p class="muted small" style="margin:0">Arabic: Tanzil Uthmani text. English: Saheeh International. Recitation: ${esc(RECITERS.find(r => r.id === reciter())?.name || 'Mishary Alafasy')} (change it in Sukoon settings).</p>`;
    return;
  }
  const p = B.setProgress(set, b.quran);
  el.innerHTML = `<button type="button" class="linkbtn" data-brain="sets" style="align-self:flex-start">‹ All surahs</button>
    <div class="card stack q-head"><div class="ar q-title" dir="rtl">${esc(set.arName)}</div><b>${esc(nice(set))} · ${esc(set.meaning)}</b>
      <span class="small muted">${p.memorised} of ${p.total} memorised${p.started > p.memorised ? `, ${p.started - p.memorised} learning` : ''}</span>
      <div class="btn-row"><button class="cta" type="button" data-brain="learn:${set.id}">${p.started ? 'Practise' : 'Start learning'}</button><button class="ghost" type="button" data-brain="listen:${set.id}">Listen ×3</button></div>
      <button class="ghost" type="button" data-brain="order:${set.id}">Play Verse Order</button></div>
    ${set.ayahs.map(a => { const c = b.quran[B.cardId(set.id, a.a)]; return `<div class="card stack ayah-card" id="ay-${set.id}-${a.a}">
      <div class="ay-top"><span class="ay-n num">${ref(set, a.a)}</span><span class="ay-st ${c ? (c.box >= B.MEMORISED_BOX ? 'mem' : 'lrn') : ''}">${c ? (c.box >= B.MEMORISED_BOX ? 'Memorised' : `Learning · next review ${new Date(c.due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`) : 'New'}</span><button type="button" class="ay-play" data-brain="play:${set.id}-${a.a}" aria-label="Play verse ${a.a}"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></button></div>
      <p class="ar ay-ar" dir="rtl" lang="ar">${esc(a.ar)}</p><p class="small muted" style="margin:0">${esc(a.en)}</p></div>`; }).join('')}`;
}

/** Listen to the whole surah, each verse three times (the classic way to start memorising). */
function listenSet(id) {
  const set = setById(id); if (!set) return;
  let i = 0;
  const nextAyah = () => {
    document.querySelectorAll('.ayah-card.playing').forEach(x => x.classList.remove('playing'));
    if (i >= set.ayahs.length) return;
    const a = set.ayahs[i++], card = $(`#ay-${set.id}-${a.a}`);
    card?.classList.add('playing'); card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    playAyah(set.s, a.a, 3, nextAyah);
  };
  nextAyah();
}

/* Practice: for each verse, listen and read → fade the words in steps → recite from first-letter cues → check → grade. */
const STEPS = ['Listen and read along', 'Some words hidden', 'More words hidden', 'Recite from the first letters'];
function ayahHtml(a, level) {
  const ws = B.words(a.ar), f = B.fade(ws, level);
  return f.map(x => x.hidden ? `<span class="fl">${esc(B.cue(x.w))}</span>` : esc(x.w)).join(' ');
}
async function startLearn(id, only) {
  let set = null; try { set = await getSet(id); } catch {}
  if (!set) return ctx.toast('Couldn\'t load that surah. Check your connection.');
  if (only) { const a = set.ayahs.find(x => x.a === only); if (a) return practise(set, [a], 'learn'); }
  const b = brain();
  // Start with verses not yet learned; if all started, practise those due first, then the rest.
  const order = [...set.ayahs].sort((x, y) => { const cx = b.quran[B.cardId(set.id, x.a)], cy = b.quran[B.cardId(set.id, y.a)]; return (cx ? cx.due : -1) - (cy ? cy.due : -1); });
  const queue = [order.find(a => !b.quran[B.cardId(set.id, a.a)]) || order[0]];
  // New learners: 1–3 new verses per sitting, depending on length.
  for (const a of order) { if (queue.length >= 3 || queue.includes(a)) continue; if (!b.quran[B.cardId(set.id, a.a)] && B.words(a.ar).length <= 12) queue.push(a); }
  queue.sort((x, y) => x.a - y.a);
  practise(set, queue, 'learn');
}
async function startReview() {
  const ids = B.dueCards(brain().quran);
  if (!ids.length) return ctx.toast('Nothing to review today.');
  const items = [];
  for (const id of ids) {
    const [sid, a] = id.split(':');
    let set = null; try { set = await getSet(sid); } catch {}
    const ay = set?.ayahs.find(x => x.a === +a); if (ay) items.push({ set, a: ay });
  }
  if (!items.length) return ctx.toast('Couldn\'t load your verses. Check your connection.');
  practise(null, items, 'review');
}
/** From the reader: memorise one verse (or the next verses) of any surah. */
export function learnVerse(s, a) { return startLearn(`s${s}`, a); }
function practise(set, list, mode) {
  let i = 0, level = mode === 'review' ? 3 : 0, revealed = false, done = 0;
  const item = () => mode === 'review' ? list[i] : { set, a: list[i] };
  openOverlay(mode === 'review' ? 'Quran review' : `Learning · ${nice(set)}`, '<div id="prBox" class="stack"></div>');
  const box = $('#prBox');
  const draw = () => {
    const { set: st, a } = item();
    $('#bpClock').textContent = `${i + 1} / ${list.length}`;
    box.innerHTML = `<span class="eyebrow">${esc(nice(st))} · verse ${a.a}${mode === 'learn' ? ` · ${STEPS[level]}` : ''}</span>
      <p class="ar pr-ar" dir="rtl" lang="ar">${revealed ? esc(a.ar) : ayahHtml(a, level)}</p>
      ${level === 0 || revealed ? `<p class="small muted" style="margin:0">${esc(a.en)}</p>` : ''}
      ${mode === 'learn' && level === 0 ? '<p class="small" style="margin:0">Listen 3 times, reading along. Then say it aloud with the recitation.</p>' : ''}
      ${level === 3 && !revealed ? '<p class="small" style="margin:0">Recite the whole verse aloud from memory, then check.</p>' : ''}
      <div class="btn-row">${revealed
        ? `<button class="ghost gr-again" type="button" data-g="again">Couldn't</button><button class="ghost gr-hard" type="button" data-g="hard">With mistakes</button><button class="cta" type="button" data-g="good">From memory</button>`
        : `<button class="ghost" type="button" id="prHear">${level === 0 ? 'Play ×3' : 'Hear it'}</button>${level < 3 ? `<button class="cta" type="button" id="prNext">${level === 0 ? 'I\'ve read it, hide words' : 'Hide more'}</button>` : '<button class="cta" type="button" id="prCheck">Check</button>'}`}</div>`;
    $('#prHear')?.addEventListener('click', () => playAyah(st.s, a.a, level === 0 ? 3 : 1));
    $('#prNext')?.addEventListener('click', () => { stopAudio(); level++; draw(); });
    $('#prCheck')?.addEventListener('click', () => { revealed = true; playAyah(st.s, a.a); draw(); });
    box.querySelectorAll('[data-g]').forEach(btn => btn.onclick = () => {
      stopAudio();
      const id = B.cardId(st.id, a.a), bq = brain().quran;
      bq[id] = B.review(bq[id], btn.dataset.g); done++;
      if (btn.dataset.g === 'again' && mode === 'learn') { level = 1; revealed = false; return draw(); } // go round again on the same verse
      i++; revealed = false; level = mode === 'review' ? 3 : 0;
      if (i >= list.length) return finish();
      draw();
    });
    if (mode === 'learn' && level === 0 && i === 0 && !revealed && !draw.started) { draw.started = true; playAyah(st.s, a.a, 3); }
  };
  const finish = () => {
    brain().reviews.push({ at: Date.now(), n: done, mode }); ctx.persist();
    const due = B.dueCards(brain().quran).length;
    box.innerHTML = `<h2 class="display h2" style="margin:0">${mode === 'review' ? 'Review done' : 'Well done'}</h2>
      <p style="margin:0">${mode === 'review' ? `You reviewed ${list.length} verse${list.length === 1 ? '' : 's'}.` : `You worked on ${list.length} verse${list.length === 1 ? '' : 's'}. They'll come back for review tomorrow.`}${due ? ` ${due} still due.` : ''}</p>
      <p class="muted small" style="margin:0">Recite them in your next salah: it's the best review there is.</p>
      <button class="cta" type="button" id="prFin">Done</button>`;
    $('#prFin').onclick = closeOverlay;
  };
  draw();
}

/* ---------- Lessons ---------- */
const GO_LABEL = { speed: 'Start Speed Flash', train: 'Go to Train', calm: 'Open Sukoon', games: 'See the games', quran: 'Open Quran memory', food: 'Open Food', vitals: 'Open Body check' };
function openLesson(id) {
  const l = B.LESSONS.find(x => x.id === id); if (!l) return;
  const b = brain();
  openOverlay(`Lesson · ${l.mins} minutes`, `<h2 class="display h2" style="margin:0">${esc(l.title)}</h2>
    ${l.body.map(p => `<p style="margin:0">${esc(p)}</p>`).join('')}
    <div class="card stack lesson-do"><span class="eyebrow">Do this</span><b>${esc(l.id === 'food' && !may(ctx.S)('nuts') ? 'Add one portion of leafy greens today.' : l.action)}</b></div>
    <div class="stack" id="lqBox"><span class="eyebrow">Check yourself</span><p style="margin:0"><b>${esc(l.quiz.q)}</b></p>
      <div class="stack quiz">${l.quiz.options.map((o, i) => `<button type="button" class="ghost" data-q="${i}">${esc(o)}</button>`).join('')}</div></div>
    <div class="btn-row">${l.go ? `<button class="ghost" type="button" id="lsGo">${GO_LABEL[l.go]}</button>` : ''}<button class="cta" type="button" id="lsDone">Done</button></div>`);
  b.lessons[l.id] ||= { read: Date.now() }; ctx.persist();
  $('#lqBox').onclick = e => {
    const t = e.target.closest('[data-q]'); if (!t) return;
    const ok = +t.dataset.q === l.quiz.answer;
    $('#lqBox').querySelectorAll('[data-q]').forEach(x => { x.disabled = true; if (+x.dataset.q === l.quiz.answer) x.classList.add('right'); });
    if (!ok) t.classList.add('wrong');
  };
  $('#lsDone').onclick = closeOverlay;
  $('#lsGo')?.addEventListener('click', () => { closeOverlay(); goTo(l.go); });
}
function goTo(go) {
  if (go === 'speed') return startSpeed();
  if (go === 'games') return $('#brainGames')?.scrollIntoView({ behavior: 'smooth' });
  ctx.go(go);
}
function openRecall(id) {
  const l = B.LESSONS.find(x => x.id === id); if (!l) return;
  openOverlay('Quick recall', `<p style="margin:0" class="muted">From "${esc(l.title)}", ${Math.max(2, Math.round((Date.now() - brain().lessons[id].read) / DAY))} days ago.</p><p style="margin:0"><b>${esc(l.quiz.q)}</b></p>
    <div class="stack quiz" id="rcBox">${l.quiz.options.map((o, i) => `<button type="button" class="ghost" data-q="${i}">${esc(o)}</button>`).join('')}</div><p id="rcMsg" style="margin:0"></p><button class="cta" type="button" id="rcDone" hidden>Done</button>`);
  $('#rcBox').onclick = e => {
    const t = e.target.closest('[data-q]'); if (!t) return;
    const ok = +t.dataset.q === l.quiz.answer;
    $('#rcBox').querySelectorAll('[data-q]').forEach(x => { x.disabled = true; if (+x.dataset.q === l.quiz.answer) x.classList.add('right'); });
    if (!ok) t.classList.add('wrong');
    $('#rcMsg').textContent = ok ? 'Right. Pulling it from memory is what makes it stick.' : `It's "${l.quiz.options[l.quiz.answer]}". You'll remember it better now.`;
    brain().lessons[id].recalled = Date.now(); ctx.persist();
    $('#rcDone').hidden = false;
  };
  $('#rcDone').onclick = closeOverlay;
}

/* ---------- Gratitude, journal, visualisation (logic in js/reflect.js). Private: kept on this phone only. ---------- */
const getRF = () => (ctx.S.reflect = { ...RF.blank(), ...(ctx.S.reflect || {}) });
const setRF = r => { ctx.S.reflect = r; ctx.persist(); };
export function openGratitude() {
  const r = getRF(), today = RF.gratitudeToday(r), back = RF.lookBack(r);
  openOverlay('Three good things', `<div class="stack" id="gtBox">
    <h2 class="display h2" style="margin:0">Three good things from today</h2>
    <p class="muted small" style="margin:0">Small counts. One line each.${faithOn(ctx.S) ? ' Alhamdulillah for…' : ''}</p>
    ${RF.GRATITUDE_PROMPTS.map((p, i) => `<label class="field">${esc(p)}<input type="text" id="gt${i}" maxlength="${RF.LIMITS.itemLen}" value="${esc(today?.items[i] || '')}" autocomplete="off"></label>`).join('')}
    <p class="err small" id="gtErr" role="alert" hidden></p>
    <button class="cta" type="button" id="gtSave">Save</button>
    ${back ? `<p class="muted small" style="margin:0">From ${new Date(back.day + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}: “${esc(back.text)}”</p>` : ''}
    <p class="muted small" style="margin:0">Only on this phone. In studies the effect on mood is small. Many people still like ending the day this way.</p></div>`);
  $('#gtSave').onclick = () => {
    try { setRF(RF.addGratitude(getRF(), [0, 1, 2].map(i => $('#gt' + i).value))); } catch (e) { $('#gtErr').textContent = e.message; $('#gtErr').hidden = false; return; }
    const st = RF.gratitudeStreak(getRF());
    // On a hard day no run of days and no "same time tomorrow" (ux audit 18 Dec 2026: no streak pressure when distressed).
    const line = distressed(ctx.S) ? 'Small things count. Come back to this whenever it helps.' : `${st > 1 ? `${st} days in a row.` : 'That is day one.'} Same time tomorrow.`;
    $('#gtBox').innerHTML = `<h2 class="display h2" style="margin:0">Saved</h2><p style="margin:0">${line}</p><button class="cta" type="button" id="gtFin">Done</button>`;
    $('#gtFin').onclick = closeOverlay;
  };
}
export function openJournal(start = 'free') { // start (22 Dec 2026, wind-down): the prompt to open on, e.g. 'tomorrow'
  let prompt = RF.JOURNAL_PROMPTS.some(p => p.id === start) ? start : 'free', justSaved = false, confirmWipe = false; // 23 Dec 2026: save state, delete-all (js/journal-bounds.js)
  const draw = () => {
    const r = getRF(), p = RF.JOURNAL_PROMPTS.find(x => x.id === prompt), notes = [...r.notes].reverse().slice(0, 20);
    openOverlay('Journal', `<div class="stack" id="jrBox">
      <div class="chips-wrap">${RF.JOURNAL_PROMPTS.map(x => `<button type="button" class="mchip ${x.id === prompt ? 'on' : ''}" data-jp="${x.id}">${esc(x.label)}</button>`).join('')}</div>
      <p class="muted small" style="margin:0">${esc(p.hint)}</p>
      <textarea id="jrText" rows="7" maxlength="${RF.LIMITS.noteLen}" style="${TA_STYLE}" placeholder="Start writing…"></textarea>
      <p class="err small" id="jrErr" role="alert" hidden></p>
      <button class="cta" type="button" id="jrSave">Save</button>
      ${JB.footerHTML({ on: JB.analysisAllowed(ctx.S), count: r.notes.length, saved: justSaved, confirmWipe })}
      <p class="muted small" style="margin:0">Only on this phone: not sent to QK or anywhere else. Writing helps some people a little and not others; a few days apart works better than every day. ${esc(RF.JOURNAL_CAUTION)}</p>
      ${notes.length ? `<span class="eyebrow">Earlier</span><div class="stack" style="gap:8px">${notes.map(n => `<div class="card stack" style="gap:4px"><span class="muted small">${new Date(n.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</span><span class="small" style="white-space:pre-wrap">${esc(n.text)}</span><button type="button" class="linkbtn" data-jdel="${n.id}" style="align-self:flex-start">Delete</button></div>`).join('')}</div>` : ''}</div>`);
    $('#jrBox').onclick = e => {
      const jp = e.target.closest('[data-jp]'), del = e.target.closest('[data-jdel]');
      const jx = e.target.closest('[data-jx]')?.dataset.jx; // 23 Dec 2026: the member's own copy, delete all, and the analysis opt-in (off by default)
      if (jx === 'export') { JB.download(JB.exportName(), JB.exportText(getRF())); ctx.toast('Copy saved to your files.'); }
      if (jx === 'wipe') { confirmWipe = true; justSaved = false; draw(); }
      if (jx === 'wipe-yes') { setRF(JB.deleteAll(getRF())); confirmWipe = false; justSaved = false; ctx.toast('All journal entries deleted from this phone.'); draw(); }
      if (e.target.id === 'jrUse') { JB.setAnalysis(ctx.S, e.target.checked); ctx.persist?.(); }
      if (jp) { prompt = jp.dataset.jp; justSaved = false; draw(); }
      if (del) { setRF(RF.deleteNote(getRF(), del.dataset.jdel)); draw(); }
      if (e.target.id === 'jrSave') { try { const txt = $('#jrText').value; setRF(RF.addNote(getRF(), txt, prompt)); ctx.toast('Saved. Only on this phone.'); justSaved = true; confirmWipe = false; draw();
        // A journal entry that sounds unsafe brings help up on the spot (launch brief §07). Nothing is sent or shared.
        // 23 Dec 2026: the same check, through the one shared policy (js/assistant-policy.js): a private entry gets the note
        // check only, is never read for intent or suggestions, and the journal says the check runs (JOURNAL_CHECK_LINE).
        const lvl = AP.screen(txt, { source: 'note', private: true, optIn: JB.analysisAllowed(ctx.S) }).safety?.level, flag = lvl === 'crisis' || lvl === 'urgent-body' ? lvl : lvl ? 'distress' : null;
        if (flag) { const n = document.createElement('div'); n.className = 'card stack mood-care'; n.id = 'jrSupport'; n.setAttribute('role', flag === 'distress' ? 'status' : 'alert');
          n.innerHTML = flag === 'crisis' ? `<b>You don't have to go through this alone</b><p class="small" style="margin:0">If you're thinking about hurting yourself or ending your life, please call now: ${esc(crisisLine('en'))}.</p><div class="btn-row"><button type="button" class="cta" data-go="help">Help now</button></div>`
            : flag === 'urgent-body' ? '<b>This may need a doctor now</b><p class="small" style="margin:0">Help now has the emergency numbers.</p><div class="btn-row"><button type="button" class="cta" data-go="help">Help now</button></div>'
            : '<b>That sounds hard</b><p class="small" style="margin:0">Support is here if you want it.</p><div class="btn-row"><button type="button" class="ghost" data-go="help">I need support</button></div>';
          body().prepend(n); n.scrollIntoView({ block: 'nearest' }); } } catch (err) { $('#jrErr').textContent = err.message; $('#jrErr').hidden = false; } }
    };
  };
  draw();
}
export function openImagery(id = null) {
  const list = RF.imageryFor({ sport: ctx.S.athlete?.sport || null, rehab: !!ctx.S.rehab?.active }), pick = id ? RF.IMAGERY.find(x => x.id === id) : null;
  if (!pick) {
    openOverlay('Visualise', `<div class="stack"><h2 class="display h2" style="margin:0">Rehearse it in your head</h2>
      <p style="margin:0">Three minutes, eyes closed, at real speed, through your own eyes. QK talks you through it.</p>
      <div class="list">${list.map(x => `<button type="button" class="row" data-brain="imagery:${x.id}"><span><b>${esc(x.name)}</b></span><span class="muted small">${RF.imageryMinutes(x)} min</span></button>`).join('')}</div>
      <p class="muted small" style="margin:0">Used alongside real practice, not instead of it: the two together did better than either alone in studies. About 10 minutes, 3 times a week.</p></div>`);
    return;
  }
  const ss = session(); let i = -1, t = null;
  openOverlay(pick.name, `<div class="stack" id="imBox"><h2 class="display h2" style="margin:0">${esc(pick.name)}</h2><p style="margin:0">Find a quiet spot. Close your eyes once you press start; QK will speak each step.</p><button class="cta" type="button" id="imGo">Start</button></div>`);
  const box = $('#imBox');
  const next = () => {
    clearTimeout(t); if (++i >= pick.steps.length) return done();
    const [sec, line] = pick.steps[i]; $('#bpClock').textContent = `${i + 1} / ${pick.steps.length}`;
    box.innerHTML = `<h2 class="display h2" style="margin:0" id="imText">${esc(line)}</h2><button class="ghost" type="button" id="imNext">${i === pick.steps.length - 1 ? 'Finish' : 'Next'}</button>`;
    $('#imNext').onclick = next; try { ctx.say?.(line, { priority: 'now' }); } catch {}
    t = ss.later(next, (globalThis.__shredImageryMs || sec * 1000));
  };
  const done = () => { $('#bpClock').textContent = ''; setRF(RF.logImagery(getRF(), pick.id)); box.innerHTML = `<h2 class="display h2" style="margin:0">Done</h2><p style="margin:0">Now go and do it for real.</p>${endRow('im')}`; againDone('im', () => openImagery(pick.id)); };
  $('#imGo').onclick = next;
}

/* ---------- React faster in your sport (js/readplay.js) ---------- */
export function openDrills() {
  const sport = ctx.S.athlete?.sport || 'all', list = RP.drillsFor(sport), WHO = { partner: 'With a partner', coach: 'With a coach', solo: 'On your own' };
  openOverlay('Reaction drills', `<div class="stack"><h2 class="display h2" style="margin:0">On-field reaction drills</h2>
    <p style="margin:0">In a match you react to a person or a ball, so that is what gives the signal here. Much of what makes good players quick is reading the opponent early.</p>
    <p class="muted small" style="margin:0">${esc(RP.DRILL_DOSE)}</p>
    ${list.map(d => `<div class="card stack" style="gap:6px"><div class="row"><b>${esc(d.name)}</b><span class="muted small">${esc(WHO[d.who])}</span></div><p class="small" style="margin:0">${esc(d.how)}</p><span class="data small">${esc(d.dose)}</span></div>`).join('')}</div>`);
}
export function openReadPlay() {
  const clips = RP.round(RP.clipsFor(ctx.S.athlete?.sport || ''), 10); if (!clips.length) return ctx.toast('No clips for your sport yet.');
  const answers = []; let i = -1, t0 = 0;
  openOverlay('Read the play', `<div class="stack" id="rpBox"><h2 class="display h2" style="margin:0">Read the play</h2><p style="margin:0">Each clip goes black just before the key moment. Tap where it is going, as fast as you are sure. Then you see what happened.</p><p class="muted small" style="margin:0">${esc(RP.CLAIM)}${RP.UNTESTED.includes(ctx.S.athlete?.sport) ? ' No study has tested this for your sport yet.' : ''}</p><ul class="small lf-todo">${RP.READ_TIPS.map(t => `<li>${esc(t)}</li>`).join('')}</ul><button class="cta" type="button" id="rpGo">Start</button></div>`);
  const box = $('#rpBox');
  const next = () => {
    if (++i >= clips.length) return done();
    const c = clips[i]; $('#bpClock').textContent = `${i + 1} / ${clips.length}`;
    box.innerHTML = `<p class="muted small" style="margin:0">${esc(c.skill || '')}</p><div class="video-frame" id="rpFrame"><video id="rpVid" src="${esc(c.url)}" playsinline muted preload="auto"></video></div><div class="chips-wrap" id="rpOpts" hidden>${c.options.map((o, k) => `<button type="button" class="mchip" data-rp="${k}">${esc(o)}</button>`).join('')}</div><p class="small" id="rpMsg" style="margin:0"></p>`;
    const v = $('#rpVid'); let cut = false;
    v.ontimeupdate = () => { if (!cut && v.currentTime >= c.cutAt) { cut = true; v.pause(); v.style.visibility = 'hidden'; $('#rpOpts').hidden = false; t0 = performance.now(); } };
    v.onerror = () => { $('#rpMsg').textContent = 'This clip would not load. Skipping.'; setTimeout(next, 900); };
    v.play().catch(() => { $('#rpMsg').textContent = 'Tap the video to start it.'; v.controls = true; });
    $('#rpOpts').onclick = e => {
      const b = e.target.closest('[data-rp]'); if (!b || answers.some(a => a.id === c.id)) return;
      const pick = +b.dataset.rp, ok = pick === c.answer; answers.push({ id: c.id, pick, ms: Math.round(performance.now() - t0) });
      $('#rpMsg').innerHTML = ok ? '<b>Right.</b> Watch how it finished.' : `<b>It went: ${esc(c.options[c.answer])}.</b> Watch what gave it away.`;
      v.style.visibility = 'visible'; v.ontimeupdate = null; v.onended = () => setTimeout(next, 700); v.play().catch(() => setTimeout(next, 900));
    };
  };
  const done = () => {
    const r = RP.score(clips, answers); $('#bpClock').textContent = '';
    brain().games.push({ game: 'readplay', at: Date.now(), score: r.pct, n: r.n, medianMs: r.medianMs, sport: ctx.S.athlete?.sport }); ctx.persist();
    box.innerHTML = `<h2 class="display h2" style="margin:0">${r.pct}%</h2><p style="margin:0">${esc(r.text)}</p>${endRow('rp')}`; againDone('rp', openReadPlay);
  };
  $('#rpGo').onclick = next;
}
