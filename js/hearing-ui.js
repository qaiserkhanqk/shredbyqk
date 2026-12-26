// Listening practice screen (Longevity → Eye and ear symptoms → Listening practice). Logic and sources: js/hearing.js.
// Switch listeningPractice: ON by default since 20 Dec 2026 (QK: "Turn on everything"); a phone can switch it off.
// It was off for clients from 19 to 20 Dec 2026 (QK final brief §3). Practice only, never a hearing test. No microphone;
// no sound recorded.
// Sound: Web Audio. Noise loops in both ears, in phase; the digits are played out of phase between the ears
// (antiphasic, De Sousa 2020), so stereo headphones are needed. Files: audio/din/d0..d9.wav (no 7), audio/din/noise.wav.
//
// Guards (19 Dec 2026): the route shows nothing to start when the switch is off, and shows the urgent action instead
// when an urgent eye or ear answer is saved. A run needs three confirmations first (headphones in both ears, a
// comfortable volume, a quiet place). Stop, Back (leaveHearing from the router), the app going to the background,
// pagehide, interrupted audio or a new urgent answer cancel every timer and sound. Failed playback, a fourth tap, a stale
// callback or an incomplete run never stores anything. A complete run is stored for internal validation only and the
// person sees no score (reviewed from ref/wellness-patch 28bc5749 hearing-ui.js; generation token and onended waits
// ported, its dB result tiles and "first two sessions" average rejected).
import * as HR from './hearing.js';
import { urgency, openUrgent, listeningGate, pendingUrgent, URGENT, PENDING_TEXT, LISTEN_ASK } from './senses.js';
import { readProtoFlags } from './proto-flags.js';

let X = null, run = null, typed = [], ctx = null, bufs = null, noiseNode = null, playing = false;
let gen = 0, timer = null, ready = { phones: false, volume: false, quiet: false };
const active = new Set();
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const st = () => { const s = (X.S.hearing ||= {}); s.runs ||= []; return s; };
export const hearingOn = () => !!readProtoFlags().listeningPractice;
const urgentNow = () => urgency(X?.S?.senses?.answers || {}).items;
// 25 Dec 2026 (Digital Twin brief, requirement 20): one gate for every way in and every step of a run. Closed while an
// urgent answer is open, while a Yes was taken back to blank, and until the sudden-hearing question has an explicit No.
const gate = () => listeningGate(X?.S, hearingOn());
const blocked = () => !gate().ok;
const allReady = () => ready.phones && ready.volume && ready.quiet;
const NOISE_GAIN = 0.2; // fixed noise level; the person sets the phone volume once with the sample [J]
const BASE = new URL('../audio/din/', import.meta.url);
const READY = [['phones', 'Stereo headphones are in both ears (not the phone speaker, mono audio off)'], ['volume', 'I played the sample and the volume is comfortable'], ['quiet', 'I am somewhere quiet and will not change the volume']];

export function initHearing(x) {
  X = x; $('#hearing').addEventListener('click', onClick);
  const away = () => { if (run || playing || noiseNode) interrupt('Listening practice stopped when you left the app. Nothing was saved.'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  globalThis.addEventListener?.('pagehide', away);
}

/** Cancel everything: a sound still loading, the gap timer, every scheduled digit and the noise. Nothing is saved. */
function stopAll() {
  gen++; clearTimeout(timer); timer = null;
  for (const s of active) { try { s.stop(); } catch {} }
  active.clear();
  try { noiseNode?.stop(); } catch {}
  noiseNode = null; run = null; typed = []; playing = false;
}
/** Leaving the screen (router): stop, and ask for the three confirmations again next time. */
export function leaveHearing() { stopAll(); ready = { phones: false, volume: false, quiet: false }; }
function interrupt(msg = 'Listening practice stopped. Nothing was saved.') {
  const had = !!run; leaveHearing();
  if ($('#hearing')?.classList?.contains('on')) renderHearing();
  if (had || msg) X?.toast?.(msg);
}

/* ---------- Sound ---------- */
async function loadSound() {
  if (!ctx || ctx.state === 'closed') {
    ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    ctx.onstatechange = () => { if ((run || playing) && ctx.state !== 'running') interrupt('The sound was interrupted. Nothing was saved.'); };
  }
  if (ctx.state !== 'running') await ctx.resume?.();
  if (ctx.state !== 'running' || ctx.destination?.maxChannelCount === 1) throw Error('Stereo audio unavailable');
  if (bufs) return;
  const get = async name => { const r = await fetch(new URL(name, BASE)); if (!r.ok) throw Error('Audio missing'); return ctx.decodeAudioData(await r.arrayBuffer()); };
  const [noise, ...ds] = await Promise.all([get('noise.wav'), ...HR.DIGITS.map(d => get(`d${d}.wav`))]);
  bufs = { noise, digits: Object.fromEntries(HR.DIGITS.map((d, i) => [d, ds[i]])) };
}
function startNoise() {
  const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = bufs.noise; src.loop = true;
  g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(NOISE_GAIN, ctx.currentTime + 0.3);
  src.connect(g).connect(ctx.destination); src.start(); noiseNode = src;
}
/** Play three digits at snr dB against the noise. Resolves only when every digit has played (onended), never on a
 *  timer alone; a digit that never ends within its time plus 2 s counts as failed playback. */
async function playTriplet(digits, snr) {
  if (ctx.state !== 'running') throw Error('Playback unavailable');
  const gain = NOISE_GAIN * 10 ** (snr / 20), merge = ctx.createChannelMerger(2), out = ctx.createGain();
  out.gain.value = gain; out.connect(merge, 0, 0);
  const inv = ctx.createGain(); inv.gain.value = -gain; inv.connect(merge, 0, 1); merge.connect(ctx.destination);
  let t = ctx.currentTime + 0.5;
  const played = digits.map(d => {
    const s = ctx.createBufferSource(); s.buffer = bufs.digits[d]; s.connect(out); s.connect(inv);
    const done = new Promise(res => { s.onended = () => { active.delete(s); res(); }; });
    active.add(s); s.start(t); t += s.buffer.duration + 0.25;
    return done;
  });
  let guard;
  const late = new Promise((_, rej) => { guard = setTimeout(() => rej(Error('Playback did not finish')), Math.max(0, (t - ctx.currentTime) * 1000) + 2000); });
  try { await Promise.race([Promise.all(played), late]); } finally { clearTimeout(guard); try { merge.disconnect(); } catch {} }
  if (ctx.state !== 'running') throw Error('Playback interrupted');
}

/* ---------- Screen ---------- */
export function renderHearing() {
  const off = $('#hrnOff'), urg = urgentNow(), g = gate();
  if (!g.ok) {
    stopAll();
    off.hidden = false; $('#hrnMain').hidden = true;
    if (urg.length) {
      off.setAttribute('role', 'alert'); off.setAttribute('tabindex', '-1');
      off.innerHTML = openUrgent(X.S).items.map(x => `<b class="se-urgent-head">${esc(x.head)}</b><p class="small" style="margin:0">${esc(x.body)}</p>`).join('')
        + '<button type="button" class="ghost" data-go="help">Emergency numbers</button>';
      off.focus?.({ preventScroll: true });
    } else if (g.why === 'pending' || g.why === 'ask') {
      off.setAttribute('role', 'status'); off.removeAttribute('tabindex');
      off.innerHTML = (g.why === 'pending' ? `<b class="se-urgent-head">${esc(pendingUrgent(X.S).map(id => URGENT[id].head).join(' '))}</b><p class="small" style="margin:0">${esc(PENDING_TEXT)}</p>` : `<p class="small" style="margin:0">${esc(LISTEN_ASK)}</p>`)
        + '<button type="button" class="ghost" data-go="senses">Eye and ear symptoms</button>';
    } else {
      off.removeAttribute('role');
      off.innerHTML = '<p class="small" style="margin:0">Listening practice is not available.</p><button type="button" class="ghost" data-go="senses">Eye and ear symptoms</button>';
    }
    return;
  }
  off.hidden = true; off.removeAttribute('role'); off.innerHTML = ''; $('#hrnMain').hidden = false;
  const s = st(), done = s.runs.filter(r => Number.isFinite(r.at)), last = [...done].sort((a, b) => a.at - b.at).pop();
  $('#hrnIntro').hidden = !!run;
  $('#hrnIntro').innerHTML = `<div class="card-head"><b>Listening practice</b><span class="muted small">about 4 minutes</span></div>
    <p class="small" style="margin:0">Practice only. It cannot check your hearing and shows no score. You hear three digits in a hiss, then type them.</p>
    <fieldset class="stack" style="gap:6px;border:0;padding:0;margin:0"><legend class="small"><b>Before you start</b></legend>
      ${READY.map(([k, t]) => `<label class="row small" style="gap:8px;min-height:44px;align-items:center"><input type="checkbox" data-hrnready="${k}" ${ready[k] ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</fieldset>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-hrnsample>Play the sample</button>
      <button type="button" class="cta" data-hrnstart ${allReady() ? '' : 'disabled'}>${done.length ? 'Start' : 'Start practice'}</button></div>
    <p class="muted small" style="margin:0">${esc(HR.NOTE)}</p>`;
  $('#hrnRun').hidden = !run;
  if (run) renderRun();
  // No number, no comparison, no referral, also for runs saved before 19 Dec 2026 (they keep their stored value for
  // internal review, but nothing reads it here).
  $('#hrnResult').innerHTML = !last || run ? '' : `<div class="card" id="hrnMeaning" role="status"><p class="small" style="margin:0">${esc(HR.meaning(last))}</p>
    <span class="muted small">Sessions finished: ${done.length} · last ${esc(new Date(last.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</span></div>`;
  $('#hrnSources').innerHTML = `<summary data-srcs class="linkbtn small">Method and sources</summary>
    <p class="small">These recordings have no norms, so a run cannot be compared with published results or with your own earlier runs in a way that means anything about hearing.</p>
    <ul class="sk-list">${Object.values(HR.SRC).map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>`;
}
function renderRun() {
  $('#hrnRun').innerHTML = `<div class="card-head"><b>${run.practice ? 'Practice' : 'Listening practice'}</b><span class="muted small" id="hrnCount">${run.firstDone ? `${run.i + 1} of ${HR.TEST.triplets}` : 'Getting started'}</span></div>
    <p class="small" style="margin:0" id="hrnPrompt">${playing ? 'Listen…' : 'Type the three digits you heard. Guess if you are not sure.'}</p>
    <div class="hrn-typed" id="hrnTyped" aria-live="polite">${[0, 1, 2].map(i => `<span class="hrn-slot">${typed[i] ?? ''}</span>`).join('')}</div>
    <div class="hrn-pad" role="group" aria-label="Digits">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'del', 0, 'gap'].map(k => k === 'del' ? `<button type="button" class="ghost" aria-label="Delete digit" data-hrndel ${playing ? 'disabled' : ''}>⌫</button>`
      : k === 'gap' ? '<span></span>' : `<button type="button" class="hrn-key" data-hrnkey="${k}" ${playing ? 'disabled' : ''}>${k}</button>`).join('')}</div>
    <button type="button" class="linkbtn small" style="min-height:44px" data-hrnstop>Stop</button>`;
}
async function next(token) {
  if (gen !== token || !run) return;
  playing = true; typed = []; renderRun();
  try { await playTriplet(run.current, run.snr); } catch { if (gen === token) interrupt('The sound did not play. Nothing was saved.'); return; }
  if (gen !== token || !run) return; // stopped, left or restarted while the digits played: a stale callback does nothing
  playing = false; renderRun();
}
async function start(sample) {
  if (playing || run || blocked()) return renderHearing();
  if (!sample && !allReady()) { X.toast('Tick the three checks first.'); return; }
  stopAll(); const token = gen; playing = true;
  for (const b of $('#hrnIntro').querySelectorAll('button')) b.disabled = true;
  try {
    await loadSound();
    if (gen !== token) return;
    if (document.hidden || blocked() || !$('#hearing')?.classList?.contains('on')) return interrupt('');
    startNoise();
    if (sample) { await playTriplet([2, 5, 8], 6); if (gen === token) { stopAll(); renderHearing(); } return; }
    run = HR.newRun({ practice: !st().runs.length }); playing = false;
    renderHearing(); $('#hrnRun').scrollIntoView?.({ block: 'start' }); next(token);
  } catch { if (gen === token) interrupt('Couldn\'t play the sound on this phone. Nothing was saved.'); }
}
function finish(token) {
  if (gen !== token || !HR.isComplete(run) || blocked() || document.hidden) return interrupt();
  const s = st(), r = run;
  s.runs.push({ at: Date.now(), srt: r.srt, practice: r.practice, internal: true }); if (s.runs.length > 100) s.runs.shift();
  leaveHearing(); X.persist(); renderHearing(); $('#hrnResult').scrollIntoView?.({ block: 'start' });
}
function onClick(e) {
  const t = e.target;
  const rd = t.closest('[data-hrnready]');
  if (rd) { ready[rd.dataset.hrnready] = !!rd.checked; const b = $('#hrnIntro')?.querySelector?.('[data-hrnstart]'); if (b) b.disabled = !allReady(); return; }
  if (t.closest('[data-hrnsample]')) return start(true);
  if (t.closest('[data-hrnstart]')) return start(false);
  if (t.closest('[data-hrnstop]')) { leaveHearing(); return renderHearing(); }
  if (!run || playing) return;
  if (ctx?.state !== 'running' || blocked()) return interrupt();
  if (t.closest('[data-hrndel]')) { typed.pop(); return renderRun(); }
  const k = t.closest('[data-hrnkey]'); if (!k || typed.length >= 3) return; // a fourth tap does nothing
  typed.push(+k.dataset.hrnkey);
  if (typed.length < 3) return renderRun();
  const token = gen;
  run = HR.answer(run, typed);
  if (run.done) return finish(token);
  playing = true; renderRun(); // keypad locked until the next digits have played
  timer = setTimeout(() => next(token), 300);
}
