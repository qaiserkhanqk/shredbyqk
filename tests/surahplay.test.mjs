// Whole-surah playback with Urdu after each verse, pause/resume, and a surah kept on the phone for offline play.
// Run: node tests/surahplay.test.mjs
import { buildQueue, surahFiles, urduUrl, createPlayer, downloadSurah, offlineState, removeSurah, sourcesFor, estimateBytes, fmtMB, AUDIO_CACHE } from '../js/surahplay.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const tick = () => new Promise(r => setTimeout(r, 0));

// Playlist sequencing
const q = buildQueue(1, 7, 1, { urdu: true });
check('Al-Fatiha with Urdu: 14 items, recitation then Urdu for each verse', q.length === 14 && q.every((it, i) => it.a === (i >> 1) + 1 && it.kind === (i % 2 ? 'ur' : 'ar')));
check('recitation files are SSSAAA.mp3 with Quran.com backups', q[0].urls[0].endsWith('/001001.mp3') && q[0].urls.length === 3);
check('Urdu files come from the EveryAyah Urdu set', q[1].urls[0] === urduUrl(1, 1) && /translations\/urdu_shamshad_ali_khan_46kbps\/001001\.mp3$/.test(q[1].urls[0]));
check('without Urdu: recitation only', buildQueue(114, 6).length === 6 && buildQueue(114, 6).every(i => i.kind === 'ar'));
check('from verse 5 of 7: verses 5–7', buildQueue(1, 7, 5).map(i => i.a).join() === '5,6,7');
check('files to keep: one per item, first choice', surahFiles(112, 4, { urdu: true }).length === 8);
check('size estimate grows with Urdu, shown in MB', estimateBytes(30, true) > estimateBytes(30, false) && fmtMB(3.61e6) === '3.6 MB');

// A fake audio element and Cache Storage.
function fakeAudio() { const a = { src: '', played: [], paused: false, play() { a.played.push(a.src); a.paused = false; return Promise.resolve(); }, pause() { a.paused = true; } }; return a; }
function fakeCaches() {
  const stores = new Map();
  return { stores, open: async n => { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n);
    return { match: async u => m.get(u)?.clone() || undefined, put: async (u, r) => { m.set(u, r); }, delete: async u => m.delete(u) }; } };
}
const env = { caches: null, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, navigator: {} };

{ const audio = fakeAudio(), seen = []; let ended = false;
  const p = createPlayer({ audio, queue: buildQueue(112, 4, 1, { urdu: true }), env, onItem: (i, it) => seen.push(`${it.a}${it.kind}`), onEnd: () => { ended = true; } }).start(0);
  await tick();
  check('player starts on verse 1 recitation', audio.src.endsWith('112001.mp3') && seen[0] === '1ar');
  audio.onended(); await tick();
  check('…then the Urdu of verse 1', audio.src === urduUrl(112, 1) && seen[1] === '1ur');
  p.pause(); audio.onended?.(); await tick();
  check('pause holds the place (an "ended" while paused does not move on)', p.paused && audio.paused && seen.length === 2);
  p.resume(); check('resume plays the same file again', !p.paused && audio.played.at(-1) === urduUrl(112, 1));
  audio.onended(); await tick(); check('then verse 2 recitation', seen[2] === '2ar');
  audio.onerror(); check('a failed file tries the Quran.com backup', /verses\.quran\.com/.test(audio.src));
  audio.onerror(); audio.onerror(); await tick(); check('all copies failed: skips on, doesn\'t stop', seen[3] === '2ur' && !p.stopped);
  p.prev(); await tick(); check('back from verse 2 Urdu → verse 2 recitation', seen.at(-1) === '2ar');
  p.next(); p.next(); p.next(); p.next(); p.next(); p.next(); await tick(); for (let i = 0; i < 5; i++) { audio.onended?.(); await tick(); }
  check('the end of the surah ends playback', ended && p.stopped); }

// Offline: download, state, play from the kept copy, remove.
{ const caches = fakeCaches(), e = { ...env, caches };
  let calls = 0; const fetchFn = async u => { calls++; return { ok: true, blob: async () => new Blob([new Uint8Array(1000)]) }; };
  const prog = []; const r = await downloadSurah(112, 4, { urdu: true }, { env: e, fetchFn, onProgress: (d, t, b) => prog.push([d, t, b]) });
  check('download keeps all 8 files and reports the size', r.ok && r.bytes === 8000 && calls === 8 && prog.at(-1)[0] === 8, JSON.stringify(r));
  const st = await offlineState(112, 4, { urdu: true }, e);
  check('the surah shows as kept, with its size', st.done && st.have === 8 && st.bytes === 8000);
  const again = await downloadSurah(112, 4, { urdu: true }, { env: e, fetchFn });
  check('downloading again fetches nothing new', calls === 8 && again.ok, `calls ${calls} ${JSON.stringify(again)}`);
  const src = await sourcesFor(buildQueue(112, 4)[0], e);
  check('a kept verse plays from the phone first (no internet needed)', src[0] === 'blob:x' && src[1].startsWith('https://'));
  check('kept in its own cache that survives app updates', caches.stores.has(AUDIO_CACHE));
  await removeSurah(112, 4, { urdu: true }, e);
  check('remove takes it off the phone', !(await offlineState(112, 4, { urdu: true }, e)).have);
  let n = 0; const flaky = async () => { if (++n === 3) throw new Error('offline'); return { ok: true, blob: async () => new Blob([new Uint8Array(10)]) }; };
  const part = await downloadSurah(112, 4, {}, { env: e, fetchFn: flaky });
  check('a failed file is reported and the rest are kept', !part.ok && part.failed === 1 && (await offlineState(112, 4, {}, e)).have === 3); }
console.log(fails ? `${fails} FAILED` : 'surahplay: all pass'); process.exit(fails ? 1 : 0);
