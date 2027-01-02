// Quran reader: all 114 surahs, Arabic (Tanzil Uthmani) with optional English (Saheeh International),
// verse-by-verse recitation that plays on through the surah, "continue reading", bookmarks, text size,
// and "Memorise" on any verse (it joins the spaced review in Brain → Quran memory).
// Text is bundled in data/quran/ (built by tools/fetch-quran.mjs) so it opens fast and works offline once seen.
import { simple } from './steps.js';
import { silentWav } from './sukoon.js';
import { loadSurah, quranIndex, playAyah, stopAudio, learnVerse } from './brainui.js';
import { RECITERS } from './sukoon.js';
import { buildQueue, createPlayer, offlineState, downloadSurah, removeSurah, canKeepOffline, estimateBytes, fmtMB, URDU } from './surahplay.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
let ctx, view = { s: null, jump: null }, query = '', playing = null, saveTimer = null, observer = null;

const prefs = () => (ctx.S.reader ||= { size: 1, translation: true, bookmarks: [] });
const reciterId = () => calmPrefs().reciter || RECITERS[0].id;
const audioOpts = () => ({ urdu: !!prefs().urduAudio, reciter: reciterId() });
let player = null, playerAudio = null, dl = null;
const calmPrefs = () => (ctx.S.calmPrefs ||= {});

export function initReader(c) {
  ctx = c;
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-rd]'); if (!t) return;
    const [act, arg] = t.dataset.rd.split(':');
    const P = prefs();
    if (act === 'open') { const [s, a] = arg.split('-'); return openSurah(+s, a ? +a : null); }
    if (act === 'listen') return listenNow(...arg.split('-').map(Number));
    if (act === 'list') { view.s = null; stopPlay(); return renderReader(); }
    if (act === 'play') return playFrom(+arg);
    if (act === 'stop') return stopPlay();
    if (act === 'pause') { player?.toggle(); return drawPlayer(); }
    if (act === 'pnext') return player?.next();
    if (act === 'pprev') return player?.prev();
    if (act === 'urdu') { P.urduAudio = !P.urduAudio; ctx.persist(); t.setAttribute('aria-pressed', P.urduAudio); const was = playing && player?.index >= 0 ? currentVerse() : null; if (was) playFrom(was); return drawOffline(); }
    if (act === 'dl') return downloadNow();
    if (act === 'dlrm') return removeNow();
    if (act === 'size') { P.size = Math.max(0.8, Math.min(1.8, +(P.size + (+arg)).toFixed(2))); ctx.persist(); return applySize(); }
    if (act === 'tr') { P.translation = !P.translation; ctx.persist(); $('#readerMain')?.classList.toggle('no-tr', !P.translation); t.setAttribute('aria-pressed', P.translation); return; }
    if (act === 'mark') return toggleMark(view.s, +arg, t);
    if (act === 'learn') { stopPlay(); return learnVerse(view.s, +arg); }
    if (act === 'prev' || act === 'next') { const n = view.s + (act === 'next' ? 1 : -1); if (n >= 1 && n <= 114) openSurah(n); }
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'rdSearch') { query = e.target.value; drawList(); }
    if (e.target.id === 'rdReciter') { calmPrefs().reciter = e.target.value; ctx.persist(); drawOffline(); }
  });
}

function openSurah(s, a = null) { view = { s, jump: a }; stopPlay(); renderReader(); }

export async function renderReader() {
  const el = $('#readerMain'); if (!el) return;
  observer?.disconnect();
  if (!view.s) return renderList(el);
  el.innerHTML = '<p class="muted">Loading…</p>';
  let d; try { d = await loadSurah(view.s); } catch { el.innerHTML = `<p class="muted">Couldn't load this surah. Check your connection and try again.</p><button class="ghost" type="button" data-rd="list">‹ All surahs</button>`; return; }
  const P = prefs(), marks = new Set(P.bookmarks.filter(b => b.s === d.s).map(b => b.a));
  const mem = ctx.S.brain?.quran || {};
  el.classList.toggle('no-tr', !P.translation);
  el.innerHTML = `<button type="button" class="linkbtn" data-rd="list" style="align-self:flex-start">‹ All surahs</button>
    <div class="card stack rd-head">
      <div class="ar rd-title" dir="rtl">${esc(d.arName)}</div>
      <b>${d.s}. ${esc(d.name)} · ${esc(d.meaning)}</b>
      <span class="small muted">${d.type === 'Meccan' ? 'Makki' : 'Madani'} · ${d.verses} verses · Juz ${d.juz}</span>
      <div class="rd-tools">
        <button class="cta" type="button" data-rd="play:1" id="rdPlayAll"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>Play whole surah</button>
        <button class="ghost sm" type="button" data-rd="urdu" aria-pressed="${!!P.urduAudio}">Urdu meaning after each verse</button>
        <div class="rd-offline small" id="rdOffline"></div>
        <div class="rd-row">
          <button class="ghost sm" type="button" data-rd="size:-0.15" aria-label="Smaller text">A−</button>
          <button class="ghost sm" type="button" data-rd="size:0.15" aria-label="Larger text">A+</button>
          <button class="ghost sm" type="button" data-rd="tr" aria-pressed="${P.translation}">Translation</button>
        </div>
        <label class="field small">Reciter<select id="rdReciter">${RECITERS.map(r => `<option value="${r.id}" ${r.id === (calmPrefs().reciter || RECITERS[0].id) ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      </div>
    </div>
    ${d.basmala ? '<p class="ar rd-basmala" dir="rtl" lang="ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>' : ''}
    <div class="rd-verses">${d.ayahs.map(v => { const c = mem[`s${d.s}:${v.a}`]; return `<div class="rd-v" id="rv-${v.a}" data-a="${v.a}">
      <p class="ar rd-ar" dir="rtl" lang="ar">${esc(v.ar)} <span class="rd-no">${arNum(v.a)}</span></p>
      <p class="rd-en small">${esc(v.en)}</p>
      <div class="rd-acts"><span class="num rd-ref">${d.s}:${v.a}</span>${c ? '<span class="rd-mem">In memory</span>' : ''}
        <button type="button" class="rd-b" data-rd="play:${v.a}" aria-label="Play from verse ${v.a}"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></button>
        <button type="button" class="rd-b ${marks.has(v.a) ? 'on' : ''}" data-rd="mark:${v.a}" aria-label="Bookmark verse ${v.a}" aria-pressed="${marks.has(v.a)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg></button>
        <button type="button" class="rd-b txt" data-rd="learn:${v.a}">Memorise</button></div></div>`; }).join('')}</div>
    <div class="rd-nav">${d.s > 1 ? `<button class="ghost" type="button" data-rd="prev">‹ Surah ${d.s - 1}</button>` : '<span></span>'}${d.s < 114 ? `<button class="ghost" type="button" data-rd="next">Surah ${d.s + 1} ›</button>` : ''}</div>
    <p class="muted small" style="margin:0">Arabic: Tanzil Uthmani text. English: Saheeh International (a translation of the meaning). Recitation: EveryAyah / Quran.com.</p>
    <p class="muted small" style="margin:0">Urdu audio: a translation of the meaning, read by ${esc(URDU[0].reader)}, from EveryAyah. Verses stream one at a time, so you need internet unless you keep the surah on this phone.</p>
    <div class="rd-player" id="rdPlayer" hidden><button type="button" class="linkbtn" data-rd="pprev" aria-label="Previous verse">‹</button><span id="rdNow" aria-live="polite"></span><button type="button" class="linkbtn" data-rd="pause" id="rdPause">Pause</button><button type="button" class="linkbtn" data-rd="pnext" aria-label="Next verse">›</button><button type="button" class="linkbtn" data-rd="stop">Stop</button></div>`;
  applySize();
  const target = view.jump && $(`#rv-${view.jump}`);
  if (target) target.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0);
  view.jump = null;
  trackPosition(d);
  drawOffline(d);
}

function applySize() { const el = $('#readerMain'); if (el) el.style.setProperty('--rd-size', prefs().size); }

// "Continue reading": remember the first verse on screen, a moment after scrolling stops.
function trackPosition(d) {
  if (!('IntersectionObserver' in globalThis)) return;
  const seen = new Map();
  observer = new IntersectionObserver(es => {
    for (const e of es) seen.set(+e.target.dataset.a, e.isIntersecting);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const top = [...seen].filter(([, v]) => v).map(([a]) => a).sort((x, y) => x - y)[0];
      if (top && view.s === d.s) { ctx.S.reader.last = { s: d.s, a: top, name: d.name, at: Date.now() }; ctx.persist(); }
    }, 800);
  }, { rootMargin: '-20% 0px -50% 0px' });
  document.querySelectorAll('.rd-v').forEach(v => observer.observe(v));
}

function toggleMark(s, a, btn) {
  const P = prefs(), i = P.bookmarks.findIndex(b => b.s === s && b.a === a);
  if (i >= 0) P.bookmarks.splice(i, 1); else P.bookmarks.unshift({ s, a, at: Date.now() });
  ctx.persist();
  btn.classList.toggle('on', i < 0); btn.setAttribute('aria-pressed', i < 0);
  ctx.toast(i < 0 ? `Bookmarked ${s}:${a}` : 'Bookmark removed');
}

/* Recitation: the whole surah from the chosen verse, verse by verse (js/surahplay.js), with the Urdu translation after
   each verse when that's on. Pause keeps the place; the lock screen shows play/pause where the phone allows. A surah
   kept on the phone plays without internet. */
let curD = null;
const currentVerse = () => player && player.index >= 0 ? player.queueItem?.a || null : null;
async function playFrom(a) {
  const d = await loadSurah(view.s);
  stopPlay();
  curD = d;
  const token = playing = { s: d.s };
  stopAudio(); // anything the Brain screen was playing
  playerAudio ||= new Audio();
  const queue = buildQueue(d.s, d.verses, a, audioOpts());
  player = createPlayer({ audio: playerAudio, queue, title: `${d.name}`,
    onItem: (i, item) => {
      if (playing !== token) return;
      player.queueItem = item;
      document.querySelectorAll('.rd-v.playing').forEach(x => x.classList.remove('playing'));
      const v = $(`#rv-${item.a}`); v?.classList.add('playing'); if (item.kind === 'ar') v?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      drawPlayer();
    },
    onError: () => { if (!navigator.onLine) ctx.toast('No internet: keep this surah on the phone to play it offline.'); },
    onEnd: () => { if (playing === token) stopPlay(); } });
  player.start(0);
}
function drawPlayer() {
  const pl = $('#rdPlayer'); if (!pl || !player || !curD) return;
  const it = player.queueItem; pl.hidden = false;
  if (it) $('#rdNow').textContent = `${curD.name} · verse ${it.a} of ${curD.verses}${it.kind === 'ur' ? ' · Urdu' : ''}${player.paused ? ' · paused' : ''}`;
  const b = $('#rdPause'); if (b) b.textContent = player.paused ? 'Resume' : 'Pause';
}

/* Keep a surah on this phone (Cache Storage), with its size, so it plays without internet. */
async function drawOffline(d) {
  const box = $('#rdOffline'); if (!box) return;
  d ||= view.s ? await loadSurah(view.s).catch(() => null) : null; if (!d || d.s !== view.s) return;
  if (!canKeepOffline()) { box.innerHTML = '<span class="muted">This phone can’t keep recitations offline.</span>'; return; }
  if (dl?.s === d.s) { box.innerHTML = `<span class="muted">Keeping on this phone… ${dl.done} of ${dl.total} files · ${fmtMB(dl.bytes)}</span>`; return; }
  const st = await offlineState(d.s, d.verses, audioOpts());
  if (view.s !== d.s) return;
  box.innerHTML = st.done
    ? `<span>Kept on this phone · plays offline · ${fmtMB(st.bytes)}</span> <button type="button" class="linkbtn" data-rd="dlrm">Remove</button>`
    : `<button type="button" class="ghost sm" data-rd="dl">Keep this surah for offline use · about ${fmtMB(Math.max(st.bytes, estimateBytes(d.verses, !!prefs().urduAudio)))}</button>${st.have ? ` <span class="muted">${st.have} of ${st.total} files kept</span>` : ''}`;
}
async function downloadNow() {
  const d = await loadSurah(view.s); if (dl) return;
  dl = { s: d.s, done: 0, total: 0, bytes: 0 }; drawOffline(d);
  let r;
  try { r = await downloadSurah(d.s, d.verses, audioOpts(), { onProgress: (done, total, bytes) => { Object.assign(dl, { done, total, bytes }); drawOffline(d); } }); }
  catch { r = { ok: false, failed: 1, bytes: 0 }; }
  dl = null; drawOffline(d);
  ctx.toast(r.ok ? `${d.name} is on this phone (${fmtMB(r.bytes)}). It plays without internet.` : 'Some verses didn’t download. Check your connection and tap again to finish.');
}
async function removeNow() { const d = await loadSurah(view.s); await removeSurah(d.s, d.verses, audioOpts()); ctx.toast('Removed from this phone'); drawOffline(d); }
/** Leaving the reader stops its recitation. */
// Open a surah at a verse from elsewhere in the app (e.g. the daily card on Home). Call before tab('reader').
export function openReaderAt(s, a = null) { view = { s, jump: a }; }
export function leaveReader() { if (playing) stopPlay(); }
function stopPlay() {
  player?.stop(); player = null;
  playing = null;
  document.querySelectorAll('.rd-v.playing').forEach(x => x.classList.remove('playing'));
  const pl = $('#rdPlayer'); if (pl) pl.hidden = true;
}

/** One tap from the list: opens the surah and plays it (QK, 1 Jan 2027). The player is woken inside the tap, as phones ask. */
async function listenNow(s, a) {
  stopPlay(); playerAudio ||= new Audio();
  const wake = URL.createObjectURL(new Blob([silentWav()], { type: 'audio/wav' }));
  playerAudio.src = wake; playerAudio.play().then(() => { if (playerAudio.src === wake) playerAudio.pause(); }).catch(() => {});
  view = { s, jump: a > 1 ? a : null }; await renderReader();
  if (view.s === s && $('#reader')?.classList.contains('on')) playFrom(a);
}

/* ---------- Surah list ---------- */
let index = null;
async function renderList(el) {
  try { index = await quranIndex(); } catch { el.innerHTML = '<p class="muted">Couldn\'t load the Quran. Check your connection and try again.</p>'; return; }
  const P = prefs(), last = P.last;
  el.classList.remove('no-tr');
  el.innerHTML = `
    ${simple() ? `<button type="button" class="cta full" id="rdListen" data-rd="listen:${last ? `${last.s}-${last.a}` : '1-1'}">▶ Listen: ${esc(last?.name || index.surahs[0].name)}</button>` : ''}
    ${last ? `<button type="button" class="card rd-continue" data-rd="open:${last.s}-${last.a}"><span class="eyebrow">Continue reading</span><b>${esc(last.name)} · verse ${last.a}</b></button>` : ''}
    ${P.bookmarks.length ? `<div class="card stack"><b>Bookmarks</b><div class="rd-marks">${P.bookmarks.slice(0, 12).map(b => `<button type="button" class="chip" data-rd="open:${b.s}-${b.a}">${esc(index.surahs[b.s - 1].name)} ${b.s}:${b.a}</button>`).join('')}</div></div>` : ''}
    <label class="field"><span class="sr-only">Find a surah</span><input id="rdSearch" type="search" placeholder="Find a surah: name, number or meaning" value="${esc(query)}" autocomplete="off"></label>
    <div class="list rd-list" id="rdList"></div>
    <p class="muted small" style="margin:0">114 surahs, 6,236 verses. Arabic: Tanzil Uthmani text. English: Saheeh International.</p>`;
  drawList();
}
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
function drawList() {
  const box = $('#rdList'); if (!box || !index) return;
  const q = norm(query);
  const hits = index.surahs.filter(m => !q || String(m.s) === q || norm(m.name).includes(q) || norm(m.meaning).includes(q) || norm(m.name.replace(/^(al|an|at|as|ar|az|ad|ash)-/i, '')).includes(q));
  box.innerHTML = hits.map(m => `<button type="button" class="row q-row" data-rd="open:${m.s}"><span class="rd-num num">${m.s}</span><div><b>${esc(m.name)}</b><span class="q-sub small muted">${esc(m.meaning)} · ${m.verses} verses · ${m.type === 'Meccan' ? 'Makki' : 'Madani'}</span></div><span class="ar rd-arname" dir="rtl">${esc(m.arName.replace(/^سُورَةُ\s*/, ''))}</span></button>`).join('') || '<p class="muted small" style="padding:12px 0;margin:0">No surah matches that.</p>';
}
