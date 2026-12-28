// Play a whole surah, verse by verse, with an optional Urdu translation after each verse, and keep a surah on the
// phone to play without internet (QK's phone test, 2026-12-09: "play a full Surah at once, with Urdu translation audio.
// Why does it need internet?").
//
// Why internet: the recitations are streamed, one small file per verse, from EveryAyah (with Quran.com as backup). A
// downloaded surah is kept in the phone's Cache Storage ("shred-quran-audio") and played from there.
//
// Sources and terms (checked 9 Dec 2026):
//  - Recitation: everyayah.com/data/<reciter>/SSSAAA.mp3, backup verses.quran.com. Both allow use from other sites
//    (CORS open).
//  - Urdu translation: everyayah.com/data/translations/urdu_shamshad_ali_khan_46kbps/SSSAAA.mp3 (Shamshad Ali Khan's
//    Urdu translation, read aloud), one file per verse.
//  - EveryAyah publishes no licence or terms of use. Quran.com's developer terms say rights "vary by recitation,
//    recording, and translation edition" and developers should get permission from the rights holder. So before the
//    app is released, QK needs written permission for the Urdu translation audio (and the recitations).
// Pure parts (queue, URLs, sizes) are unit tested in tests/surahplay.test.mjs.
import { ayahUrls } from './sukoon.js';

export const AUDIO_CACHE = 'shred-quran-audio';
// The reader's name is as EveryAyah lists it; whether he is also the translator is not confirmed.
export const URDU = Object.freeze([{ id: 'urdu_shamshad_ali_khan_46kbps', name: 'Urdu meaning', reader: 'Shamshad Ali Khan' }]);
const pad3 = n => String(n).padStart(3, '0');
export const urduUrl = (s, a, set = URDU[0].id) => `https://everyayah.com/data/translations/${set}/${pad3(s)}${pad3(a)}.mp3`;

/**
 * The play order for a surah from verse `from`: each verse's recitation, then (with urdu on) its Urdu translation.
 * Items: { a, kind: 'ar' | 'ur', urls: [first choice, backups…] }.
 */
export function buildQueue(s, verses, from = 1, { urdu = false, reciter } = {}) {
  const out = [];
  for (let a = Math.max(1, from); a <= verses; a++) {
    out.push({ a, kind: 'ar', urls: ayahUrls(s, a, reciter) });
    if (urdu) out.push({ a, kind: 'ur', urls: [urduUrl(s, a)] });
  }
  return out;
}
/** Every file a downloaded surah needs (the first choice of each item). */
export const surahFiles = (s, verses, opts) => buildQueue(s, verses, 1, opts).map(i => i.urls[0]);

export const fmtMB = bytes => `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`;
/** Rough size before downloading: about 120 KB a verse recited at 128 kbps, 40 KB of Urdu (measured on Al-Fatiha). */
export const estimateBytes = (verses, urdu) => Math.round(verses * (120e3 + (urdu ? 40e3 : 0)));

const cacheApi = env => (env.caches && typeof env.caches.open === 'function' ? env.caches : null);
export const canKeepOffline = (env = globalThis) => !!cacheApi(env);

/** How much of a surah is on the phone: { have, total, bytes, done }. */
export async function offlineState(s, verses, opts = {}, env = globalThis) {
  const C = cacheApi(env), files = surahFiles(s, verses, opts);
  if (!C) return { have: 0, total: files.length, bytes: 0, done: false };
  const c = await C.open(AUDIO_CACHE);
  let have = 0, bytes = 0;
  for (const u of files) { const r = await c.match(u); if (r) { have++; bytes += +(r.headers.get('content-length') || 0) || (await r.clone().blob()).size; } }
  return { have, total: files.length, bytes, done: have === files.length };
}

/**
 * Download a surah for offline play. Files already kept are skipped. onProgress(done, total, bytes).
 * Resolves to { ok, bytes, failed }. A failed file leaves the rest kept; downloading again fills the gaps.
 */
export async function downloadSurah(s, verses, opts = {}, { onProgress, env = globalThis, fetchFn = globalThis.fetch, signal } = {}) {
  const C = cacheApi(env); if (!C) throw new Error('no cache');
  const c = await C.open(AUDIO_CACHE), files = surahFiles(s, verses, opts);
  let done = 0, bytes = 0, failed = 0;
  for (const u of files) {
    if (signal?.aborted) break;
    const have = await c.match(u);
    if (have) bytes += +(have.headers.get('content-length') || 0);
    else {
      try {
        const r = await fetchFn(u, { mode: 'cors' }); if (!r.ok) throw new Error(String(r.status));
        const blob = await r.blob(); bytes += blob.size;
        await c.put(u, new Response(blob, { headers: { 'content-type': 'audio/mpeg', 'content-length': String(blob.size) } }));
      } catch { failed++; }
    }
    done++; onProgress?.(done, files.length, bytes); // not onProgress?.(++done): with no callback the ++ would be skipped
  }
  return { ok: !failed && done === files.length, bytes, failed };
}
export async function removeSurah(s, verses, opts = {}, env = globalThis) {
  const C = cacheApi(env); if (!C) return;
  const c = await C.open(AUDIO_CACHE);
  for (const u of surahFiles(s, verses, opts)) await c.delete(u);
}

/** A playable address for an item: the kept copy when there is one (no internet needed), else the web addresses. */
export async function sourcesFor(item, env = globalThis) {
  const C = cacheApi(env);
  if (C) {
    try {
      const r = await (await C.open(AUDIO_CACHE)).match(item.urls[0]);
      if (r) return [env.URL.createObjectURL(await r.blob()), ...item.urls];
    } catch {}
  }
  return item.urls;
}

/**
 * The surah player: one audio element, verse after verse (and Urdu after each when asked), with pause and resume.
 * onItem(index, item) fires as each file starts (the reader highlights the verse); onEnd() after the last.
 * Lock screen: Media Session controls (play, pause, next, previous) where the phone supports them.
 */
export function createPlayer({ audio, queue, onItem, onEnd, onError, title = '', env = globalThis }) {
  let i = -1, stopped = false, paused = false, src = 0, list = [], blobUrl = null;
  const ms = env.navigator?.mediaSession;
  const free = () => { if (blobUrl) { try { env.URL.revokeObjectURL(blobUrl); } catch {} blobUrl = null; } };
  async function go(n) {
    if (stopped) return;
    free();
    if (n >= queue.length) { stopped = true; if (ms) ms.playbackState = 'none'; return onEnd?.(); }
    i = n; src = 0; paused = false;
    const item = queue[i];
    list = await sourcesFor(item, env);
    if (stopped || i !== n) return;
    if (list[0]?.startsWith('blob:')) blobUrl = list[0];
    onItem?.(i, item);
    if (ms) {
      try { ms.metadata = new env.MediaMetadata({ title: `${title} · ${item.kind === 'ur' ? 'Urdu, ' : ''}verse ${item.a}`, artist: item.kind === 'ur' ? URDU[0].name : 'Recitation' }); } catch {}
      ms.playbackState = 'playing';
    }
    audio.src = list[0]; audio.play?.().catch?.(() => {});
  }
  audio.onended = () => { if (!stopped && !paused) go(i + 1); };
  audio.onerror = () => {
    if (stopped) return;
    if (++src < list.length) { audio.src = list[src]; audio.play?.().catch?.(() => {}); return; }
    onError?.(queue[i]); go(i + 1); // a missing file skips to the next, it doesn't stop the surah
  };
  const me = {
    start: (n = 0) => { stopped = false; go(n); return me; },
    pause: () => { if (stopped) return; paused = true; audio.pause?.(); if (ms) ms.playbackState = 'paused'; },
    resume: () => { if (stopped || !paused) return; paused = false; audio.play?.().catch?.(() => {}); if (ms) ms.playbackState = 'playing'; },
    toggle: () => (paused ? me.resume() : me.pause()),
    next: () => { if (!stopped) go(Math.min(queue.length, i + 1)); },
    // Back: to the start of this verse when its Urdu is playing, else to the previous verse's recitation.
    prev: () => { if (stopped) return; const cur = queue[i]; if (!cur) return; const back = cur.kind === 'ur' ? cur.a : cur.a - 1, k = queue.findIndex(q => q.a === back && q.kind === 'ar'); go(k >= 0 ? k : 0); },
    stop: () => { stopped = true; paused = false; audio.pause?.(); free(); if (ms) { ms.playbackState = 'none'; ['play', 'pause', 'nexttrack', 'previoustrack'].forEach(a => { try { ms.setActionHandler(a, null); } catch {} }); } },
    get index() { return i; }, get paused() { return paused; }, get stopped() { return stopped; },
  };
  if (ms) {
    const set = (a, f) => { try { ms.setActionHandler(a, f); } catch {} };
    set('play', me.resume); set('pause', me.pause); set('nexttrack', me.next); set('previoustrack', me.prev);
  }
  return me;
}
