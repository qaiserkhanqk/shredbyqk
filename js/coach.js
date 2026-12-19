// "QK" coach: the avatar + voice layer. Every spoken line goes through here.
//
// Voice sources, best first:
//   0. A clip recorded in this phone's Studio (IndexedDB), heard immediately by the person who recorded it.
//   1. A clip QK recorded and published: audio/cues/<file> listed in audio/cues/manifest.json
//      ({id: filename}). Cues are a fixed list, so recording them once gives his real voice for free.
//   2. A cloned-voice TTS endpoint (e.g. ElevenLabs) behind YOUR server — set CONFIG.ttsEndpoint.
//      Never put a TTS API key in the app itself.
//   3. The device's built-in speech voice (works offline, default).

export const CONFIG = {
  coachName: 'QK',
  ttsEndpoint: null,          // e.g. '/api/tts' -> POST {text} returns audio/mpeg
  sameCueCooldownMs: 8000,    // don't nag with the same correction
  anyCueGapMs: 2200,          // minimum gap between corrections
};

import { toUrdu } from './coach-ur.js';
import { getClip, textId, recordable } from './studio.js';
let manifest = {};
fetch('audio/cues/manifest.json').then(r => r.ok ? r.json() : {}).then(m => { manifest = Array.isArray(m) ? Object.fromEntries(m.map(id => [id, id + '.mp3'])) : m; }).catch(() => {});

const lastSaid = {};
let lastAny = 0;
let speaking = false;
let queued = null;
let gen = 0, currentAudio = null, currentId = null;
const retries = new Set(); // delayed 'high' lines (sayKeyed), so hush() can drop them too
let avatarEls = [];
let muted = false;

export function registerAvatar(el) { avatarEls.push(el); }
export function setMuted(v) { muted = v; if (v) { globalThis.speechSynthesis?.cancel(); try { currentAudio?.pause(); currentAudio?._done?.(); } catch {} } } // `speechSynthesis?.` alone throws where the API does not exist
// Coaching language: 'ur' speaks the short workout cues in Urdu when the phone has an Urdu voice.
let lang = 'en';
export const setLang = l => { lang = l === 'ur' ? 'ur' : 'en'; };
export const urduVoice = () => (typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices().find(v => /^ur/i.test(v.lang)) : null) || null;

function setTalking(on) {
  speaking = on;
  avatarEls.forEach(el => el.classList.toggle('talking', on));
}

function pickVoice() {
  const voices = speechSynthesis.getVoices();
  const saved = localStorage.getItem('qk_voice');
  return voices.find(v => v.name === saved)
    || voices.find(v => /en-(GB|AU)/.test(v.lang) && /male|daniel|google uk english male/i.test(v.name))
    || voices.find(v => v.lang.startsWith('en'));
}

async function play(text, id) {
  // Urdu: only lines with an Urdu version, and only with an Urdu voice; everything else stays English.
  let voice = null;
  let ids = [id, textId(text)];
  if (lang === 'ur') { const ur = toUrdu(text), v = ur && urduVoice(), rid = ur && textId(ur); if (ur && rid && (manifest[rid] || await getClip(rid).catch(() => null))) { text = ur; ids = [rid]; } else if (v) { text = ur; ids = []; voice = v; } }
  const my = ++gen;
  currentId = id || null;
  setTalking(true);
  showCaption(text);
  try {
    for (const cid of ids.filter(Boolean)) {
      const local = await getClip(cid).catch(() => null);
      if (local) return await playUrl(URL.createObjectURL(local));
      if (manifest[cid]) return await playUrl(`audio/cues/${manifest[cid]}`);
    }
    noteHeard(text);
    if (CONFIG.ttsEndpoint) {
      const r = await fetch(CONFIG.ttsEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      if (r.ok) return await playUrl(URL.createObjectURL(await r.blob()));
    }
    await new Promise(res => {
      if (!('speechSynthesis' in window)) return setTimeout(res, 1500);
      const u = new SpeechSynthesisUtterance(text);
      const v = voice || pickVoice(); if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = 1.02; u.pitch = 0.95;
      u.onend = u.onerror = res;
      speechSynthesis.speak(u);
      setTimeout(res, 9000); // safety net if onend never fires
    });
  } finally {
    // An interruption started a newer line: leave the talking state to it.
    if (my === gen) {
      setTalking(false);
      if (queued) { const q = queued; queued = null; say(q.text, q.opts); }
    }
  }
}

/** On QK's own phone (Studio switched on), remember fixed lines that have no recording, so the Studio can list them. */
export const HEARD_KEY = 'qk_heard';
function noteHeard(text) {
  try {
    if (localStorage.getItem('qk_studio') !== '1' || !recordable(text)) return;
    const a = JSON.parse(localStorage.getItem(HEARD_KEY) || '[]'); if (a.includes(text)) return;
    a.push(text); localStorage.setItem(HEARD_KEY, JSON.stringify(a.slice(-300)));
  } catch {}
}
export const heard = () => { try { return JSON.parse(localStorage.getItem(HEARD_KEY) || '[]'); } catch { return []; } };

function playUrl(url) {
  return new Promise(res => { const a = currentAudio = new Audio(url); a._done = res; a.onended = a.onerror = res; a.play().catch(res); });
}

let captionTimer;
function showCaption(text) {
  document.querySelectorAll('[data-coach-caption]').forEach(el => {
    el.textContent = text; el.classList.add('show');
  });
  clearTimeout(captionTimer);
  captionTimer = setTimeout(() => document.querySelectorAll('[data-coach-caption]').forEach(el => el.classList.remove('show')), 4500);
}

/**
 * Speak a line as the coach.
 * opts.id       cue id (enables recorded clips + per-cue cooldown)
 * opts.event    optional cooldown key for a one-off event (e.g. one rest period), so the recording id stays fixed
 *               (ChatGPT review 04F, 2026-12-12: timer ids used to carry Date.now(), so recordings never matched)
 * opts.priority 'now' (live correction: interrupts the current line and speaks at once)
 *              | 'high' (corrections, queued if busy) | 'low' (counts/praise, dropped if busy)
 */
export function say(text, opts = {}) {
  if (muted) { showCaption(text); return; }
  if (opts.event) { const { event, ...rest } = opts; return sayKeyed(text, rest, event); }
  return sayKeyed(text, opts, opts.id);
}
function sayKeyed(text, opts, key) {
  const now = Date.now();
  if (opts.priority === 'now') {
    // Same fault again within 1.5 s is the same moment, not a new mistake.
    if (key && lastSaid[key] && now - lastSaid[opts.id] < 1500) return;
    stopSpeaking(); queued = null;
    if (key) lastSaid[key] = now;
    lastAny = now;
    play(text, opts.id);
    return;
  }
  if (key && lastSaid[key] && now - lastSaid[opts.id] < CONFIG.sameCueCooldownMs) return;
  if (opts.priority === 'high' && !speaking && now - lastAny < CONFIG.anyCueGapMs) {
    const r = { id: opts.id, t: null }; retries.add(r);
    r.t = setTimeout(() => { retries.delete(r); sayKeyed(text, opts, key); }, CONFIG.anyCueGapMs - (now - lastAny));
    return;
  }
  if (speaking) {
    if (opts.priority === 'high') queued = { text, opts };
    return;
  }
  if (key) lastSaid[key] = now;
  if (opts.priority === 'high') lastAny = now;
  play(text, opts.id);
}

function stopSpeaking() {
  if (!speaking) return;
  gen++; // the interrupted play() won't clear the talking state of the new line
  try { speechSynthesis?.cancel(); } catch {}
  if (currentAudio) { currentAudio.pause(); currentAudio._done?.(); currentAudio = null; }
}

/**
 * Drop every line whose cue id starts with `prefix` (queued, waiting or playing) and clear its caption. Used when the
 * account changes or signs out, so one person's coach message is never heard or seen after they left
 * (follow-up brief, 19 Dec 2026, Phase 4).
 */
export function hush(prefix) {
  const hit = id => typeof id === 'string' && id.startsWith(prefix);
  for (const r of [...retries]) if (hit(r.id)) { clearTimeout(r.t); retries.delete(r); }
  if (queued && hit(queued.opts?.id)) queued = null;
  if (speaking && hit(currentId)) { stopSpeaking(); setTalking(false); }
  if (typeof document !== 'undefined') { clearTimeout(captionTimer); document.querySelectorAll('[data-coach-caption]').forEach(el => { el.textContent = ''; el.classList.remove('show'); }); }
}

export function greeting(name) {
  const h = new Date().getHours();
  const part = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
  return `Good ${part}${name ? ', ' + name : ''}.`;
}

const PRAISE = ['Good rep.', 'That\'s it.', 'Perfect, keep going.', 'Strong.', 'Lovely, same again.'];
export const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const countWord = n => NUM[n] || String(n);
