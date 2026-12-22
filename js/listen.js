// One-shot speech-to-text that never gets stuck. Found on a real iPhone in the store app (2026-11-30): food voice
// worked once and then never again. On iOS WebKit a recogniser can fail or stop without ever firing "end", so code
// that waited for "end" to clear its state kept a dead recogniser and every later tap only "stopped" it.
// Here every outcome (end, error, a final result, or nothing at all for a while) cleans up, and a new tap always
// starts a fresh recogniser.
const SR = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
// In the store app the iPhone's own recogniser is used (native/ios/SpeechPlugin.swift): the web one did not start at
// all inside the app on a real iPhone (2026-11-30).
const NATIVE = () => (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.Speech) || null;
export const canListen = () => !!(NATIVE() || SR());
let cur = null; // { rec, done }

/** Of the last words heard and the final words, the fuller one (same number of words, more letters → the final cut a word short). */
export function fuller(heard, fin) {
  const w = x => String(x || '').trim().split(/\s+/).filter(Boolean);
  if (!heard) return fin; if (!fin) return heard;
  return w(heard).length >= w(fin).length && heard.length > fin.length + 2 ? heard : fin;
}
function listenNative(P, o) {
  let heard = false, done = false, handles = [], last = '', firstLang = null;
  const me = {
    native: true, rec: { stop: () => P.stop(), abort: () => P.stop() }, done: false,
    finish(silent = false) {
      if (done) return; done = me.done = true;
      handles.forEach(h => h?.remove?.()); handles = [];
      if (cur === me) cur = null;
      if (!silent) o.onEnd?.(heard);
    },
  };
  cur = me;
  // Safety: if the iPhone goes silent (no words, no "end") for 20 s, close this listen so the mic never stays stuck
  // and every later tap doesn't just "stop" it.
  let dog = null; const pet = () => { clearTimeout(dog); dog = setTimeout(() => { try { P.stop(); } catch {} me.finish(); }, o.manual ? 200000 : 20000); };
  const fin0 = me.finish; me.finish = s2 => { clearTimeout(dog); fin0(s2); }; pet();
  const on = (ev, fn) => Promise.resolve(P.addListener(ev, fn)).then(h => { if (done) h?.remove?.(); else handles.push(h); });
  Promise.all([
    on('partial', d => { pet(); heard = true; last = d.text || last; o.onText?.(last, false, [last]); }),
    // iOS sometimes "corrects" the last guess for the worse (QK's phone, 2026-11-30: heard "do parathe khaya", final
    // "do Par khaya"). Keep the fuller one, and pass both on so the food page can pick the one that names more foods.
    // Two languages at once (native/ios/SpeechPlugin.swift): d.text is the one iOS was surest of, d.alts has both.
    // The "fuller" check (a word cut short in the final guess) only applies when the winner is the language whose
    // words were showing while speaking.
    on('final', d => {
      heard = true; const fin = d.text || last, sameLane = !d.lang || d.lang === firstLang, pick = sameLane ? fuller(last, fin) : fin;
      // nbest: the recogniser's other guesses for the same words (native/ios/SpeechPlugin.swift), for "Did you mean".
      const alts = [...new Set([pick, ...(d.alts || []), fin, ...(d.nbest || [])])];
      // 22 Dec 2026 (privacy build-out): the words themselves are no longer written to the device log, only how much was
      // heard. A spoken meal or note is personal; the log can be read with a cable (tests/privacy-logs.test.mjs).
      console.log(`[voice] final (${d.lang || '?'}): ${String(pick || '').length} characters, ${alts.length} guesses`);
      o.onText?.(pick, true, alts); last = pick;
    }),
    on('error', d => { console.warn(`[voice] error: ${d.code}`); if (!heard) o.onError?.(d.code); }),
    on('end', () => me.finish()),
  ]).then(() => P.listen({ lang: o.lang || 'en-IN', interim: o.interim !== false, pauseMs: o.manual ? 0 : o.pauseMs || 1500, dual: o.dual !== false, english: !!o.english, ...(o.hints ? { hints: o.hints } : {}) }))
    .then(r => { firstLang = r?.lang; console.log(`[voice] listening in ${(r?.langs || [r?.lang]).join(' + ')}`); })
    .catch(e => { const code = String(e?.message || e); console.warn(`[voice] could not start: ${code}`); o.onError?.(code); me.finish(); });
  return true;
}

// Languages to try in order when the phone can't do the one asked for. Urdu → Hindi in English letters (the same
// spoken language, written the way Roman Urdu is), then Hindi, then English. Found on a real iPhone, 2026-11-30.
const phoneEn = () => (/^en-/i.test(globalThis.navigator?.language || '') ? navigator.language : 'en-US');
const CHAIN = { 'ur-PK': ['hi-IN-translit', 'hi-IN', 'en-IN'], 'pa-IN': ['hi-IN-translit', 'hi-IN', 'en-IN'], 'en-IN': ['en-AE', 'en-GB', 'en-US'], 'ar-AE': ['ar-SA'], 'hi-IN': ['hi-IN-translit', 'en-IN'] };
const BAD_KEY = 'qk_voice_bad';
const bad = () => { try { return JSON.parse(localStorage.getItem(BAD_KEY) || '[]'); } catch { return []; } };
const markBad = l => { try { localStorage.setItem(BAD_KEY, JSON.stringify([...new Set([...bad(), l])])); } catch {} };
const chainOf = want => [want, ...(CHAIN[want] || []), phoneEn(), 'en-US'].filter((x, i, a) => a.indexOf(x) === i);
/** The first language in the chain this phone hasn't refused. */
export const usable = want => chainOf(want).find(l => !bad().includes(l)) || phoneEn();
const next = (want, l) => { const c = chainOf(want), i = c.indexOf(l); return c.slice(i + 1).find(x => !bad().includes(x)) || null; };

/** Is a recogniser listening right now? */
export const listening = () => !!cur;
/** Stop listening (keeps what was heard so far). */
export function stopListening() {
  if (!cur) return;
  const me = cur;
  try { me.rec.stop(); } catch {}
  // The iPhone sends the last words, then "end": wait for them (at most 1.5 s) instead of dropping them.
  if (me.native) setTimeout(() => me.finish(), 1500); else me.finish();
}

/**
 * Listen once.
 * @param o { lang, interim (default true), alternatives (default 3), quietMs (give up after this long with no
 *            result, default 8000), maxMs (hard stop, default 25000),
 *            onText(text, isFinal, alternatives[]), onEnd(heardSomething), onError(code) }
 * @returns false when this phone has no speech recognition.
 */
export function listen(o = {}) {
  if (cur) { try { cur.rec.abort(); } catch {} cur.finish(true); }
  const P = NATIVE(); if (P) return listenNative(P, o);
  const Ctor = SR(); if (!Ctor) return false;
  const want = o.lang || 'en-IN', lang = usable(want), started = Date.now();
  const rec = new Ctor();
  rec.lang = lang; rec.interimResults = o.interim !== false; rec.maxAlternatives = o.alternatives || 3; rec.continuous = false;
  let heard = false, quiet = null, hard = null;
  const me = {
    rec, done: false,
    finish(silent = false) {
      if (me.done) return; me.done = true; clearTimeout(quiet); clearTimeout(hard);
      if (cur === me) cur = null;
      if (!silent) o.onEnd?.(heard);
    },
  };
  const armQuiet = () => { clearTimeout(quiet); quiet = setTimeout(() => { try { rec.stop(); } catch {} setTimeout(() => me.finish(), 1200); }, o.quietMs || 8000); };
  rec.onresult = e => {
    heard = true; armQuiet();
    const last = e.results[e.results.length - 1];
    const text = [...e.results].map(r => r[0].transcript).join(' ');
    o.onText?.(text, !!last?.isFinal, [...(last || [])].map(a => a.transcript));
    // iOS sometimes sends the final result and then never ends: finish shortly after a final result.
    if (last?.isFinal) setTimeout(() => { try { rec.stop(); } catch {} me.finish(); }, 700);
  };
  rec.onerror = e => {
    const code = e?.error || 'unknown';
    console.warn(`[voice] ${lang} error: ${code}`);
    // The phone has no recogniser for this language (iPhone has none for Urdu: "Cannot make recognizer for ur-PK"):
    // remember it and try the next language straight away.
    if (!heard && Date.now() - started < 3000 && !['aborted', 'no-speech', 'not-allowed'].includes(code) && next(want, lang)) {
      markBad(lang); me.finish(true); listen(o); return;
    }
    if (code !== 'aborted' && code !== 'no-speech') o.onError?.(code);
    me.finish();
  };
  rec.onend = () => me.finish();
  cur = me; armQuiet(); hard = setTimeout(() => { try { rec.abort(); } catch {} me.finish(); }, o.maxMs || 25000);
  try { rec.start(); } catch { me.finish(); return true; }
  return true;
}
