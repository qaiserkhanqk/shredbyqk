// Hearing in noise screen (Longevity → Mouth, eyes and ears). Logic and sources: js/hearing.js. Prototype flag
// hearingCheck (off by default). Results in S.hearing = { runs: [{ at, srt, practice }] }; no sound is recorded.
// Sound: Web Audio. Noise loops in both ears, in phase; the digits are played out of phase between the ears
// (antiphasic, De Sousa 2020), so headphones are needed. Files: audio/din/d0..d9.wav (no 7 used), audio/din/noise.wav.
import * as HR from './hearing.js';
import { readProtoFlags } from './proto-flags.js';
import { resultHTML } from './longevity-plan.js';

let X = null, run = null, typed = [], ctx = null, bufs = null, noiseNode = null, playing = false;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const st = () => { const s = (X.S.hearing ||= {}); s.runs ||= []; return s; };
export const hearingOn = () => !!readProtoFlags().hearingCheck;
const NOISE_GAIN = 0.2; // fixed noise level; the person sets the phone volume once with the sample [J]
const BASE = new URL('../audio/din/', import.meta.url);

let startTok = 0; // a newer start, or leaving, makes an earlier start that is still loading its sounds give up
export function initHearing(x) {
  X = x; $('#hearing').addEventListener('click', onClick);
  // The app going to the background mid-test stops the sound and drops the unfinished run, like leaving the screen
  // (ux audit 18 Dec 2026: no sound with no screen; an interrupted test stays unscored).
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || (!run && !noiseNode)) return;
    const had = !!run; leaveHearing();
    if (had) { if ($('#hearing')?.classList.contains('on')) renderHearing(); X.toast?.('The test stopped when you left the app. Start again when you are ready.'); }
  });
}
/** Leaving the screen stops the sound and drops an unfinished run. */
export function leaveHearing() { startTok++; stopNoise(); run = null; typed = []; }

/* ---------- Sound ---------- */
async function loadSound() {
  ctx ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
  if (ctx.state === 'suspended') await ctx.resume();
  if (bufs) return bufs;
  const get = async n => ctx.decodeAudioData(await (await fetch(new URL(n, BASE))).arrayBuffer());
  const names = HR.DIGITS.map(d => `d${d}.wav`);
  const [noise, ...ds] = await Promise.all([get('noise.wav'), ...names.map(get)]);
  bufs = { noise, digits: Object.fromEntries(HR.DIGITS.map((d, i) => [d, ds[i]])) };
  return bufs;
}
function startNoise() {
  if (noiseNode) return;
  const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = bufs.noise; src.loop = true;
  g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(NOISE_GAIN, ctx.currentTime + 0.3);
  src.connect(g).connect(ctx.destination); src.start(); noiseNode = { src, g };
}
function stopNoise() { try { noiseNode?.src.stop(); } catch {} noiseNode = null; }
/** Play three digits at snr dB against the noise, out of phase between the ears. Resolves when they have played. */
function playTriplet(digits, snr) {
  const gain = NOISE_GAIN * 10 ** (snr / 20), merge = ctx.createChannelMerger(2), out = ctx.createGain();
  out.gain.value = gain; out.connect(merge, 0, 0);
  const inv = ctx.createGain(); inv.gain.value = -gain; inv.connect(merge, 0, 1); merge.connect(ctx.destination);
  let t = ctx.currentTime + 0.5;
  for (const d of digits) { const s = ctx.createBufferSource(); s.buffer = bufs.digits[d]; s.connect(out); s.connect(inv); s.start(t); t += bufs.digits[d].duration + 0.25; }
  return new Promise(r => setTimeout(r, Math.max(0, (t - ctx.currentTime) * 1000)));
}

/* ---------- Screen ---------- */
export function renderHearing() {
  const on = hearingOn();
  $('#hrnOff').hidden = on; $('#hrnMain').hidden = !on;
  if (!on) { $('#hrnOff').innerHTML = '<p class="small" style="margin:0">The hearing in noise check is a prototype and is switched off.</p>'; return; }
  const s = st(), counted = s.runs.filter(r => !r.practice), first = !s.runs.length;
  const last = [...s.runs].sort((a, b) => a.at - b.at).pop();
  $('#hrnIntro').hidden = !!run;
  $('#hrnIntro').innerHTML = `<div class="card-head"><b>Hearing in noise</b><span class="muted small">about 4 minutes</span></div>
    <p class="small" style="margin:0">You hear three digits in a hiss, then type them. The hiss stays the same; the digits get softer when you get them right and louder when you don't, until the app finds the level where you hear half of them.</p>
    <ul class="sk-list"><li class="small">Wired or wireless <b>headphones in both ears</b> (the digits are played differently in each ear, so the phone speaker won't work).</li>
      <li class="small">A quiet room. Hearing aids: take the test the way you usually listen, and do it the same way each time.</li>
      <li class="small">Play the sample and set the volume so the hiss is clear but comfortable. Don't change it during the test.</li></ul>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-hrnsample>Play the sample</button>
      <button type="button" class="cta" data-hrnstart>${first ? 'Start the practice run' : 'Start'}</button></div>
    ${first ? '<p class="muted small" style="margin:0">The first run is practice: everyone improves on the second go, so it is not kept as a score.</p>' : ''}
    <p class="muted small" style="margin:0">${esc(HR.NOTE)}</p>`;
  $('#hrnRun').hidden = !run;
  if (run) renderRun();
  const base = HR.baseline(s.runs), m = last ? HR.meaning(last, s.runs) : null;
  $('#hrnResult').innerHTML = !last ? '' : resultHTML([
    { id: 'last', label: last.practice ? 'Practice run' : 'Your last score', value: last.srt, unit: 'dB', state: 'lower is better' },
    base != null && { id: 'base', label: 'Your starting point', value: base, unit: 'dB', state: `average of your first ${HR.CUT.baselineRuns} runs` },
    { id: 'runs', label: 'Runs counted', value: counted.length },
  ].filter(Boolean), { id: 'hrn', title: 'Your hearing in noise', note: 'Compared only with your own earlier runs, taken the same way.' })
    + `<div class="card ${m.book ? 'lp-doctor' : ''}" id="hrnMeaning"${m.book ? ' role="alert"' : ''}><p class="small" style="margin:0">${esc(m.text)}</p></div>`;
  $('#hrnSources').innerHTML = `<summary class="linkbtn small">How it works and sources</summary><ul class="sk-list">${['method', 'antiphasic', 'phone', 'french', 'telephone', 'audio'].map(k => `<li class="small">${esc(HR.SRC[k])}</li>`).join('')}</ul>
    <p class="muted small" style="margin:0">Published versions set each digit's loudness from tests with listeners, so their scores have norms. This one evens out loudness only, so your score is compared with your own earlier scores.</p>`;
}
function renderRun() {
  $('#hrnRun').innerHTML = `<div class="card-head"><b>${run.practice ? 'Practice run' : 'Hearing in noise'}</b><span class="muted small" id="hrnCount">${run.firstDone ? `${run.i + 1} of ${HR.TEST.triplets}` : 'getting started'}</span></div>
    <p class="small" style="margin:0" id="hrnPrompt">${playing ? 'Listen…' : 'Type the three digits you heard. Guess if you are not sure.'}</p>
    <div class="hrn-typed" id="hrnTyped" aria-live="polite">${[0, 1, 2].map(i => `<span class="hrn-slot">${typed[i] ?? ''}</span>`).join('')}</div>
    <div class="hrn-pad" role="group" aria-label="Digits">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'del', 0, 'again'].map(k => k === 'del' ? `<button type="button" class="ghost" data-hrndel ${playing ? 'disabled' : ''}>⌫</button>`
      : k === 'again' ? '<span></span>' : `<button type="button" class="hrn-key" data-hrnkey="${k}" ${playing ? 'disabled' : ''}>${k}</button>`).join('')}</div>
    <button type="button" class="linkbtn small" style="min-height:44px" data-hrnstop>Stop</button>`;
}
async function next() {
  playing = true; typed = []; renderRun();
  try { await playTriplet(run.current, run.snr); } catch { /* sound failed: the person can still answer or stop */ }
  playing = false; if (run) renderRun();
}
async function start(practice) {
  const tok = ++startTok;
  try { await loadSound(); } catch { return X.toast('Couldn\'t play the sound on this phone.'); }
  if (tok !== startTok || !$('#hearing')?.classList.contains('on') || document.hidden) return; // left while the sounds loaded
  run = HR.newRun({ practice }); startNoise(); renderHearing(); $('#hrnRun').scrollIntoView?.({ block: 'start' }); next();
}
function finish() {
  stopNoise(); const s = st();
  s.runs.push({ at: Date.now(), srt: run.srt, practice: run.practice }); if (s.runs.length > 100) s.runs.shift();
  X.persist(); run = null; typed = []; renderHearing(); $('#hrnResult').scrollIntoView?.({ block: 'start' });
}
async function onClick(e) {
  const t = e.target;
  if (t.closest('[data-hrnsample]')) { try { await loadSound(); startNoise(); setTimeout(() => { if (!run) stopNoise(); }, 3000); await playTriplet([2, 5, 8], 6); } catch { X.toast('Couldn\'t play the sound on this phone.'); } return; }
  if (t.closest('[data-hrnstart]')) return start(!st().runs.length);
  if (t.closest('[data-hrnstop]')) { stopNoise(); run = null; typed = []; return renderHearing(); }
  if (!run || playing) return;
  if (t.closest('[data-hrndel]')) { typed.pop(); return renderRun(); }
  const k = t.closest('[data-hrnkey]'); if (!k) return;
  typed.push(+k.dataset.hrnkey); renderRun();
  if (typed.length < 3) return;
  run = HR.answer(run, typed);
  if (run.done) return finish();
  setTimeout(next, 300);
}
