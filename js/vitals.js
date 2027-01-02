// Body check: heart rate and HRV from a fingertip on the phone camera, and a 3-minute alertness test.
// Everything stays on the phone. Maths lives in hr.js (unit tested); this file is the camera, timing and screens.
import { simple } from './steps.js';
import { VITALS, stamp } from './alertness.js';
import { col } from './theme.js';
import { readProtoFlags } from './proto-flags.js';
import { checkStarted, checkEnded, reportCutOffs } from './cut-off.js';
import { ErrorLog } from './diagnostics.js';
import { buildId } from './build.js';
import { createBeatFinder } from './heartbeat.js';
import { mountHeart3D, heartSize } from './heart3d.js';
import { heartState, heartTiles, heartPlan } from './heartplan.js';
import { planHTML, resultHTML, holdActivity } from './longevity-plan.js';
// The larger replay heart on the result screen (js/heart3d.js replay), stopped when the result closes.
let replayHeart = null;
import { fingerSeen, fingerCheck, torchSaturated, ppgHeartRate, ppgHrv, ppgBest, createPulseTracker, rollingHrv, fitCorrection, applyCorrection, validationCsv, MIN_PAIRS, vsBaseline, pvtScore, pvtCompare, nextDelay, PVT } from './hr.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let ctx; // { S, persist, toast }
/** The 1-minute HRV reading, started from elsewhere (Home's readiness card). Resolves when it is saved or cancelled. */
export let morningHrv = async () => null;

/** Home's readiness card offers the 1-minute HRV in the morning (before noon) until one is taken today. */
export function hrvDueThisMorning(vitals = [], now = new Date()) {
  if (now.getHours() < 4 || now.getHours() >= 12) return false;
  const d = now.toDateString();
  return !vitals.some(v => v.kind === 'hrv' && new Date(v.at).toDateString() === d);
}
export function initVitals(c) {
  ctx = c; ctx.S.vitals ||= [];
  reportCutOffs({ ends: async () => (await nativeCam()?.pageEnds?.())?.ends, add: e => ErrorLog.add(e) }).catch(() => {});
  $('#vHr').onclick = async () => { const r = await measureCamera({ mode: 'hr' }); if (r) { save({ kind: 'hr', bpm: r.bpm, source: r.source || 'camera' }); renderVitals(); } };
  // When HRV couldn't be given (less than a minute of good signal), the heart rate from the same reading is kept.
  const hrvRun = mode => async () => { const r = await measureCamera({ mode }); if (r?.hrOnly) { save({ kind: 'hr', bpm: r.bpm, source: r.source || 'camera' }); renderVitals(); } else if (r) { save({ kind: 'hrv', rmssd: r.rmssd, ln: r.ln, bpm: r.bpm, raw: r.raw, corrected: r.corrected || undefined, secs: r.secs || (mode === 'hrv2' ? 120 : 60), level: r.confidence?.level || undefined }); renderVitals(); } return r; };
  morningHrv = hrvRun('hrv');
  $('#vHrv').onclick = hrvRun('hrv');
  $('#vHrv2').onclick = hrvRun('hrv2');
  // Checking the phone against a chest strap (SCIENCE.md §11): pairs of readings taken at the same moment.
  ctx.S.validation ||= { on: false, useFix: false, pairs: [] };
  $('#valOn').onchange = e => { ctx.S.validation.on = e.target.checked; ctx.persist(); renderValidation(); };
  $('#valFix').onchange = e => { ctx.S.validation.useFix = e.target.checked; ctx.persist(); renderValidation(); };
  $('#valExport').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([validationCsv(ctx.S.validation.pairs)], { type: 'text/csv' }));
    a.download = `shred-camera-vs-strap-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };
  $('#vPvt').onclick = () => runPvt();
}
const save = v => { ctx.S.vitals.push({ at: Date.now(), source: 'camera', ...v }); return ctx.persist() !== false; };

/* ---------- Screen ---------- */
const fmtDay = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
function trendLine(kind, key, fmt) {
  // 26 Dec 2026: alertness lines use valid results of the same check, length and version only, one a day (js/hr.js pvtCompare).
  const cmp = kind === 'pvt' ? pvtCompare(ctx.S.vitals) : null, list = kind === 'pvt' ? cmp?.days || [] : ctx.S.vitals.filter(v => v.kind === kind);
  if (!list.length) return '<span class="muted small">No readings yet.</span>';
  const last = list.at(-1), b = cmp?.baseline || vsBaseline(last[key], list.slice(0, -1).map(v => ({ at: v.at, value: v[key] })), { now: last.at + 1 });
  const word = { low: kind === 'pvt' ? 'Slower than your normal' : 'Below your normal', high: kind === 'pvt' ? 'Faster than your normal' : 'Above your normal', normal: 'In your normal range', building: `${b.need} more until your normal range is set` }[b.status];
  return `<div class="vital-last"><span class="num">${fmt(last)}</span><span class="chip-note ${b.status}">${word}</span></div><span class="muted small">${fmtDay(last.at)} · ${list.length} reading${list.length > 1 ? 's' : ''}</span>`;
}
const gateNow = () => { try { return ctx.gate?.() ?? null; } catch { return null; } }; // audit A06: not readable = no activity card
/** 1 Jan 2027 (QK: simple): name, time and one Start. The full words stay as the button's own name for a screen reader. */
function easyCards() {
  if (!simple()) return;
  for (const [id, label] of [['vHr', 'Start'], ['vHrv', 'Start'], ['vHrv2', '2 min'], ['vPvt', 'Start']]) { const b = $('#' + id); if (!b || b.dataset.easy) continue; b.dataset.easy = '1'; b.setAttribute('aria-label', `${b.closest('.vital-card').querySelector('h2').textContent}: ${b.textContent}`); b.textContent = label; }
  const names = ['Heart rate', 'HRV', 'Reaction time']; document.querySelectorAll('#vitals .vital-card h2').forEach((h, i) => { h.textContent = names[i] || h.textContent; });
  const strap = $('#valCard'); if (strap && !strap.closest('#vAbout')) { const d = document.createElement('details'), clinic = strap.nextElementSibling; d.className = 'card'; d.id = 'vAbout'; d.innerHTML = '<summary><b>About these readings</b></summary><div class="stack" style="margin-top:10px"></div>'; strap.before(d); d.lastElementChild.append(strap); if (clinic?.matches('details')) d.lastElementChild.append(clinic); }
  for (const e of document.querySelectorAll('#vitals .vital-card .eyebrow')) e.textContent = e.textContent.split('·').pop().trim();
}
export function renderVitals() {
  easyCards();
  $('#vHrLast').innerHTML = trendLine('hr', 'bpm', v => `${v.bpm} bpm`);
  const avg = rollingHrv(ctx.S.vitals);
  // The 7-day average is the number to watch; a single morning moves around a lot.
  $('#vHrvLast').innerHTML = trendLine('hrv', 'ln', v => `${v.rmssd} ms`) + (avg ? `<div class="hrv-avg"><b class="num">${avg.rmssd} ms</b> <span class="muted small">7-day average · the number to watch</span></div>` : '');
  renderValidation();
  $('#vPvtLast').innerHTML = trendLine('pvt', 'speed', v => `${v.meanRT} ms`);
  const hs = heartState(ctx.S.vitals), el = $('#vResultPlan'), top = $('#vTop');
  if (top) top.innerHTML = resultHTML(heartTiles(hs), { id: 'v', title: 'Your heart today', note: simple() ? '' : 'Camera readings, compared with your own normal.' });
  if (simple()) for (const [id, q] of [['#vHrLast', 'hr'], ['#vHrvLast', 'hrv']]) $(id).hidden = [...top.querySelectorAll('[data-lpres]')].some(e => e.dataset.lpres.startsWith(q === 'hr' ? 'r' : 'hrv')) || !ctx.S.vitals.some(v => v.kind === q); // said once, at the top
  if (el) el.innerHTML = planHTML(holdActivity(heartPlan(hs, { minor: ctx.S.profile?.ageBand === 'under18' }), gateNow()), { id: 'v', title: 'Your heart plan', lead: hs.rhrN ? 'Built from your readings.' : 'The basics for every heart. Measure your heart rate to fit it to you.' });
}

/* ---------- Camera measurement ---------- */
// Fingertip over the back camera (and flash, where it can be switched on). Each heartbeat darkens the image slightly.
// Returns the result, or null if cancelled or failed (the overlay explains why and offers a retry).
// mode: 'hr' (30 s), 'hrv' (1 min) or 'hrv2' (2 min, the steadiest HRV estimate).
const DURATION = { hr: 30, hrv: 60, hrv2: 120 };
// No fingertip after this long: say why (too dark, too bright, moving, or the camera uncovered).
const ADVICE_AFTER = 10;
// Movement never starts a reading over (QK, 27 Dec 2026: "even if there's a slight movement in the hand, the bar drops,
// and then you have to start over"). The bar counts seconds in which a pulse was seen (js/hr.js createPulseTracker): it
// waits while there is none, and carries on after a slip. All [J] judgement:
const SLIP = 0.4;          // finger off this long (s) = paused
const STEADIED = 0.5;      // iPhone app: brightness is already set and held when it says ready
const RESETTLE = 2;        // finger back on: this long before measuring carries on (the camera settles again)
const GIVE_UP_PAUSE = 20;  // still off after this long: give what there is, or start fresh if there is nothing
const QUIET = 14;          // no pulse for this long: say what to change (a pulse takes about 11 s to confirm)
const LONGEST = secs => secs * 1.5 + 30; // stop waiting for a full bar, and give what there is
// In the native app (native/README.md) a plugin reads the camera directly: flash on iPhone too, and up to 240 fps.
export const HRV_NATIVE_FPS = 120;
// Torch level used if the lit fingertip burns out (red pinned at 255 for a second before measuring starts): slightly
// below full power. Full power stays the default; this only applies when the frame is saturated.
export const DIM_TORCH = 0.7;
const nativeCam = () => globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.PulseCamera;

// iPhones with three cameras in a triangle and one of them just below the light: 11 Pro to 16 Pro and their Max sizes.
// Checked on a 12 Pro Max only; the others from Apple's layouts [J]. Any other phone gets "next to the light".
export const LENS_BELOW_LIGHT = /^iPhone(12,[35]|13,[34]|14,[23]|15,[23]|16,[12]|17,[12])$/;
export function measureCamera({ mode = 'hr', title } = {}) {
  const secs = DURATION[mode] || 15, settle = 3, hrv = mode !== 'hr';
  return new Promise(async resolve => {
    const ov = $('#measure'), wave = $('#mWave'), g = wave.getContext('2d');
    let stream = null, track = null, done = false, samples = [], fingerSince = null, lostSince = null, raf = 0, stopNative = null, nat = null, torch = false, waveRaf = 0, noSignal = 0, natInfo = null;
    $('#mTitle').textContent = title || (mode === 'hrv2' ? 'HRV · 2 minutes' : mode === 'hrv' ? 'HRV · 1 minute' : 'Heart rate · 30 seconds');
    $('#mResult').hidden = true; $('#mLive').hidden = false; $('#mRetry').hidden = true;
    $('#mTip').textContent = 'Shaky hands? Rest them in your lap.';
    $('#mBpm').textContent = '';
    // One screen (QK, 27 Dec 2026). The ring never moves or swaps: place = the camera to cover, hold = finger seen,
    // read = measuring, back = finger off. "No pulse yet" only changes the line of words. A view has to last a moment before
    // it shows, so a finger coming and going can't make the screen jump.
    const HEAD = { place: () => (torch || nat ? 'Cover this camera' : 'Cover the back camera'), hold: () => 'Got it. Hold there', read: () => 'Reading your pulse', back: () => 'Put your finger back' };
    const LINE = { place: () => (torch || nat ? `Lay a fingertip flat on the camera ${$('#mRing').dataset.light === 'below' ? 'just below' : 'next to'} the light. Touch the light too.` : 'Lay one fingertip flat over it.'), hold: () => '', read: () => '', back: () => 'Nothing is lost. It carries on.' };
    let view = '', nextView = '', nextSince = 0;
    const show = (v, now = 0, wait = 0) => { if (v === view) { nextView = ''; return; } if (nextView !== v) { nextView = v; nextSince = now; } if (now - nextSince < wait) return; // seconds, camera time
      view = v; nextView = ''; $('#mRing').dataset.view = v; $('#mHead').textContent = HEAD[v](); $('#mStatus').textContent = LINE[v](); };
    const say = t => { if ($('#mStatus').textContent !== t) $('#mStatus').textContent = t; };
    g.clearRect(0, 0, wave.width, wave.height);
    checkStarted('pulse check', buildId()); // taken away in stopAll, however the check ends
    setProg(0); ov.hidden = false;
    // Beating-heart drawing (prototype, OFF unless the heartIllustration flag is on): one contraction per pulse beat the
    // live beat finder confirms. It only draws; the saved numbers still come from js/hr.js.
    // The heart is the BodyParts3D anatomical model (js/heart3d.js), or the flat drawing in js/heartbeat.js without WebGL.
    const h3 = $('#mHeart'); if (h3) h3.hidden = true; const heartOn = !!readProtoFlags().heartIllustration; let heart = null, finder = null, lastBeat = null, beatLog = [], camBase = 0, camT0 = null, camN = 0;
    // After the check the result screen replays these beat times (ms) on a larger heart: the "4D" view (QK 17 Dec 2026).
    replayHeart?.stop(); replayHeart = null;
    show('place');
    // A short log of what the camera saw, kept on the phone so a failed reading can be looked at afterwards.
    const log = [], note = (pn, what, rgb) => { log.push({ s: Math.round((pn - firstAt) / 100) / 10, what, ...(rgb && { r: Math.round(rgb.r), g: Math.round(rgb.g), b: Math.round(rgb.b) }), locked, ...(lens && { lens }), ...(seen.bpm && { bpm: seen.bpm }), ...(seen.secs && { secs: Math.round(seen.secs) }) }); if (log.length > 600) log.shift(); };
    const keepLog = how => { try {
      // The last 5 attempts stay on the phone (one was not enough to see why readings kept failing).
      const entry = { at: new Date().toISOString(), mode, fps, torch, native: !!nat, cam: natInfo, how, log };
      let all = []; try { all = JSON.parse(localStorage.getItem('pulseLogs') || '[]'); } catch {}
      localStorage.setItem('pulseLogs', JSON.stringify([...all, entry].slice(-5))); localStorage.setItem('pulseLog', JSON.stringify(entry));
    } catch {} };
    const stopAll = () => { checkEnded(); heart?.stop(); heart = null; cancelAnimationFrame(raf); cancelAnimationFrame(waveRaf); clearTimeout(noSignal); stream?.getTracks().forEach(t => t.stop()); stopNative?.(); };
    const finish = r => {
      if (done) return; done = true; stopAll();
      keepLog(r === undefined ? 'cancelled' : r.ok ? 'ok' : r.reason);
      if (r === undefined) { ov.hidden = true; resolve(null); }
      else if (r.ok || r.hrOnly) {
        r = showResult(mode, r);
        // Replay the beats the live heart showed; if the live beat finder confirmed too few (a slow camera), use the
        // beat-to-beat intervals the reading itself was worked out from.
        const rr = Array.isArray(r.rr) ? r.rr : [], beats = beatLog.length >= 3 ? beatLog : rr.length >= 2 ? rr.reduce((a, x) => (a.push(a[a.length - 1] + x), a), [0]) : [];
        if (heartOn && beats.length >= 3) { replayHeart = mountHeart3D($('#mHeartReplay'), { size: heartSize(globalThis.innerWidth, 340) }); replayHeart.ready.then(okd => okd && replayHeart?.replay(beats)); }
        $('#mDone').onclick = () => { replayHeart?.stop(); replayHeart = null; ov.hidden = true; saveValidation(mode, r); resolve(r); };
      }
      else { $('#mHead').textContent = 'No reading this time'; $('#mStatus').textContent = r.reason; $('#mTap').hidden = false; $('#mTap').onclick = tapAlong; $('#mRetry').hidden = false; $('#mRetry').onclick = () => { ov.hidden = true; measureCamera({ mode, title }).then(resolve); }; $('#mCancel').onclick = () => { ov.hidden = true; resolve(null); }; }
    };
    const retryLater = msg => {
      $('#mHead').textContent = 'No picture from the camera'; $('#mStatus').textContent = msg;
      $('#mTap').hidden = false; $('#mTap').onclick = tapAlong; // tap-along needs no camera
      $('#mRetry').hidden = false; $('#mRetry').onclick = () => { ov.hidden = true; measureCamera({ mode, title }).then(resolve); };
      $('#mCancel').onclick = () => { ov.hidden = true; resolve(null); };
    };
    $('#mCancel').onclick = () => finish(undefined);
    $('#mTap').hidden = true;
    // Hand over to tap-along: stop the camera without ending the measurement, then return the tap result instead.
    // Offered for HRV too (27 Dec 2026): it gives the heart rate, never an HRV.
    const tapAlong = () => { done = true; stopAll(); ov.hidden = true; tapPulse().then(r => resolve(r && hrv ? { ...r, hrOnly: true } : r)); };
    $('#mTap').onclick = () => { if (!done) tapAlong(); };
    $('#mTap').textContent = 'Can\'t get a reading? Tap along with your pulse instead';

    let frames = 0, firstAt = performance.now(), locked = false, lastQ = 0, lastSig = 0, lastLog = 0, fps = 0, lens = '';
    // The last second or so of frames (camera time), to tell "moving" from "too dark/bright" when no fingertip is seen.
    let recent = [], wasOn = false, camStart = null, dimmed = false;
    let firstSample = 0, resumedAt = -Infinity, pulse = createPulseTracker(), seen = pulse.update([]), bar = 0, pausedAt = null, tryAgainAt = 0, retunes = 0;
    // Exposure frozen (native app: by the plugin; browser: Android Chrome only) once the fingertip has been on for 1.5 s,
    // and back to automatic when it comes off, so the camera can adjust to the lit fingertip next time.
    const lock = () => { locked = true; if (nat) nat.lock?.().catch?.(() => {}); else lockCamera(track); };
    const unlock = () => { if (!locked) return; locked = false; if (nat) nat.unlock?.().catch?.(() => {}); };
    // Nothing from the camera at all: say so instead of waiting for ever (QK's iPhone, 2026-12-04).
    // Started once the camera is running, so a first-time "allow camera access?" question doesn't count against it.
    const watchNoSignal = () => { clearTimeout(noSignal); noSignal = setTimeout(() => { if (!done && !frames) { done = true; stopAll(); retryLater('The camera started but sent no picture. Close any other app using the camera, then try again.'); } }, 5000); };
    // One camera frame's average colour → progress, live quality and, at the end, the result.
    // ready === false (iPhone app, 27 Dec 2026): the app is still finding the lens the finger lights up, or setting its brightness.
    const onSample = (now, rgb, ready, covered) => {
      if (done) return;
      frames++;
      const pn = performance.now();
      camStart ??= now;
      recent.push({ t: now, ...rgb }); while (recent.length > 2 && recent[0].t < now - 1.2) recent.shift();
      // Native app, before measuring: a burnt-out fingertip (red pinned at the top) can't show a pulse, so dim the
      // torch once and let the fingertip settle again under the softer light.
      if (nat && torch && !natInfo?.auto && !dimmed && !samples.length && torchSaturated(recent)) {
        dimmed = true; note(pn, 'torch dimmed', rgb);
        nat.torchLevel?.({ level: DIM_TORCH }).then?.(r => { if (natInfo) natInfo.torchLevel = r?.torchLevel; }).catch?.(() => {});
        if (fingerSince != null) { fingerSince = null; unlock(); }
        recent = [];
      }
      const on = wasOn = fingerSeen(rgb, covered, { torch, wasOn });
      if (pn - lastLog > 500) { lastLog = pn; note(pn, on ? (fingerSince != null && now - fingerSince >= settle ? 'measuring' : 'finger') : 'no finger', rgb); }
      if (on && ready === false) { lostSince = null; fingerSince = null; show(samples.length ? 'read' : 'hold', now, 0.2); if (samples.length) pausedAt ??= now; return; }
      if (on) {
        lostSince = null;
        if (fingerSince == null) note(pn, 'finger found', rgb);
        show(samples.length ? 'read' : 'hold', now, 0.2);
        fingerSince ??= now;
        const t = now - fingerSince;
        // Once the finger is on, stop the camera re-adjusting brightness and colour: those adjustments look like pulse waves.
        if (!locked && t > 1.5) lock();
        if (t >= (natInfo?.auto ? STEADIED : samples.length ? RESETTLE : settle)) {
          if (!samples.length) firstSample = now;
          show('read');
          if (pausedAt != null) { pausedAt = null; resumedAt = now; say(''); }
          samples.push({ t: now, r: rgb.r, g: rgb.g });
          const before = seen; seen = pulse.update(samples);
          if (heartOn && seen.bpm) {
            // Camera guard (see camPace in js/heart3d.js): the best frame rate this camera has managed is the yardstick;
            // once a second the heart hears how the camera is doing now, and draws less if it is falling behind.
            if (!heart) { $('#mHeart').hidden = false; heart = mountHeart3D($('#mHeart')); camBase = recent.length > 2 ? (recent.length - 1) / (recent.at(-1).t - recent[0].t) : 0; camT0 = now; camN = 0; }
            else if (camT0 == null) { camT0 = now; camN = 0; } // finger back on: start a fresh one-second window
            else if (++camN && now - camT0 >= 1) { const rate = camN / (now - camT0); camBase = Math.max(camBase, rate); if (camBase) { heart.camera?.(rate / camBase); } camT0 = now; camN = 0; }
            finder ||= createBeatFinder();
            const b = finder.push(now, rgb.r > 245 ? rgb.g : rgb.r);
            if (b != null) { heart.beat(lastBeat != null ? (b - lastBeat) * 1000 : 1000); lastBeat = b; beatLog.push(b * 1000); }
          }
          // Until the first pulse is confirmed (about 8 s) the bar may lead by up to 6 s, then it counts seconds with a pulse.
          bar = Math.max(bar, Math.min(0.97, (seen.secs || Math.min(6, now - firstSample)) / secs)); setProg(bar);
          waveRaf ||= requestAnimationFrame(() => { waveRaf = 0; if (!done) drawWave(g, wave, samples, rgb.r > 245 ? 'g' : 'r'); });
          if (seen !== before) {
            $('#mBpm').textContent = seen.bpm ?? '';
            const quiet = Math.min(seen.secs ? seen.quietFor : now - fingerSince, now - resumedAt) >= QUIET;
            if (quiet) $('#mTap').hidden = false;
            // iPhone app: still no pulse, so try the picture at half the light, then at twice the first level.
            if (quiet && !seen.secs && natInfo?.auto && nat.retune && retunes < 2) { nat.retune({ scale: retunes++ ? 4 : 0.5 }).catch?.(() => {}); resumedAt = now; samples = []; pulse = createPulseTracker(); seen = pulse.update([]); return; }
            // Before the first pulse only the last 8 s are worth keeping (a look needs 7.5): older ones would spoil what follows.
            if (!seen.secs && now - firstSample > QUIET) { samples = samples.filter(x => x.t > now - 8); firstSample = samples[0].t; }
            say(quiet ? 'No pulse yet. Press more lightly, and rest your hand.' : bar >= 0.97 ? 'Nearly done.' : '');
          }
          const tooLong = now - firstSample > LONGEST(secs);
          if (tooLong || (seen.secs >= secs && now >= tryAgainAt)) {
            globalThis.__shredLastPulse = samples.map(s => ({ t: s.t, v: s.r })); // read by tests/camera-pulse.cjs
            const r = ppgBest(samples, hrv ? ppgHrv : ppgHeartRate);
            // HRV needs a full steady minute: if a bump spoiled part of this one, carry on for a little rather than end without it.
            if (!tooLong && hrv && !r.ok && !r.lowFps && !r.noWait) { tryAgainAt = now + 8; return; }
            return finish(r);
          }
        } else if (pn - lastQ > 500) {
          // A fingertip that keeps coming and going never settles: after 10 s, say it is moving.
          lastQ = pn; const c = now - camStart > ADVICE_AFTER ? fingerCheck(recent, torch) : null;
          if (c?.why === 'moving' && !samples.length) say(c.text);
        }
      } else if (fingerSince != null && !samples.length) {
        // Not measuring yet: a fingertip that comes and goes doesn't count. It has to stay put for the settle time.
        lostSince ??= now;
        if (now - lostSince > 0.25) { fingerSince = null; lostSince = null; unlock(); }
        show('place', now, 0.9);
      } else if (fingerSince != null) {
        lostSince ??= now;
        if (now - lostSince > SLIP) { // paused: the bar and everything recorded stay
          note(pn, 'finger lost', rgb);
          pausedAt ??= lostSince; fingerSince = null; lostSince = null; unlock();
          finder = null; lastBeat = null; beatLog = []; camT0 = null;
        }
      } else if (samples.length) {
        pausedAt ??= now; show('back', now, 0.4);
        if (now - pausedAt > GIVE_UP_PAUSE) {
          const have = samples.at(-1).t - samples[0].t, r = ppgBest(samples, hrv ? ppgHrv : ppgHeartRate);
          if (r.ok || r.hrOnly) return finish({ ...r, secs: Math.round(have) });
          samples = []; pulse = createPulseTracker(); seen = pulse.update([]); bar = 0; pausedAt = null; $('#mBpm').textContent = ''; setProg(0); show('place');
        }
      } else if (show('place', now, 0.9), now - camStart > ADVICE_AFTER && pn - lastQ > 500 && view === 'place') {
        lastQ = pn;
        say(natInfo?.auto ? LINE.place() : fingerCheck(recent, torch).text);
        $('#mTap').hidden = false;
      }
    };

    // Native app: the plugin streams colour averages with the flash on and a high frame rate.
    nat = nativeCam() || null;
    if (nat) {
      try {
        // Listen first, so no early frames are lost.
        const h = await nat.addListener('samples', d => { if (d.lens) lens = d.lens; for (let i = 0; i < d.t.length; i++) onSample(d.t[i], { r: d.r[i], g: d.g[i], b: d.b[i] }, d.ready, d.covered); });
        stopNative = () => { h?.remove?.(); nat.stop().catch(() => {}); };
        // HRV asks for 120 fps, not 240: at 240 each frame gets at most 1/240 s of light, so the fingertip image is
        // darker and noisier (likely, not proven, cause of dark frames: needs trying on the phone). The plugin falls back to
        // the fastest rate the phone has up to 120, and to 60 if the torch won't light; hr.js needs 55+ for HRV.
        const info = await nat.start({ fps: hrv ? HRV_NATIVE_FPS : 60 });
        if (done) { nat.stop().catch(() => {}); return; } // cancelled while the camera was starting
        fps = Math.round(info?.fps || 0); torch = info?.torch !== false; natInfo = info || null; $('#mLight').hidden = true; $('#mVideo').hidden = true;
        $('#mRing').dataset.light = LENS_BELOW_LIGHT.test(info?.model) ? 'below' : 'beside';
        if (view === 'place') { view = ''; show('place'); }
        watchNoSignal(); // the clock starts once the camera is running
        return;
      } catch { stopNative?.(); stopNative = null; nat = null; /* fall back to the browser camera */ }
    }

    try {
      // 60 fps where the phone allows it: beats are timed twice as finely as at 30 fps.
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 60 } }, audio: false });
    } catch { clearTimeout(noSignal); if (done) return; return retryLater('The camera isn\'t available. Allow camera access for this app in Settings, then try again.'); }
    if (done) { stream.getTracks().forEach(t => t.stop()); return; } // cancelled while the camera was opening: it must not stay on (1 Jan 2027)
    track = stream.getVideoTracks()[0];
    fps = Math.round(track.getSettings?.().frameRate || 0);
    try { if (track.getCapabilities?.().torch) { await track.applyConstraints({ advanced: [{ torch: true }] }); torch = true; } } catch {}
    $('#mLight').hidden = torch; if (view === 'place') { view = ''; show('place'); }
    const v = $('#mVideo'); v.hidden = false; v.srcObject = stream; await v.play().catch(() => {});
    watchNoSignal();
    // iPhone: frames read before the camera has started are blank, so wait until the video has a size.
    if (!v.videoWidth) await new Promise(res => { const t = setTimeout(res, 3000); v.addEventListener('loadeddata', () => { clearTimeout(t); res(); }, { once: true }); });
    // Average many pixels: each pixel is noisy, the mean of thousands is not.
    const PW = 64, PH = 48, c = document.createElement('canvas'); c.width = PW; c.height = PH; const cx = c.getContext('2d', { willReadFrequently: true }); cx.imageSmoothingQuality = 'high';
    // Time each frame by when the camera captured it, not when the browser handed it over: callback timing
    // jitters by several ms, which would add false beat-to-beat variability (inflating HRV).
    // Safari and Chrome report these differently, so the capture time is used only when it is clearly on the same clock.
    let lastFrameAt = firstAt, useRaf = !v.requestVideoFrameCallback;
    const next = () => useRaf ? requestAnimationFrame(frame) : v.requestVideoFrameCallback(frame);
    // If the browser's per-frame callback never fires (seen on some iPhones), fall back to the screen refresh loop.
    const watchdog = setInterval(() => { if (done) return clearInterval(watchdog); if (!useRaf && performance.now() - lastFrameAt > 1500) { useRaf = true; raf = requestAnimationFrame(frame); } }, 500);
    const frame = (cbNow, meta) => {
      if (done) return;
      const pn = performance.now(), ct = meta?.captureTime;
      lastFrameAt = pn;
      if (!v.videoWidth) { raf = next(); return; }
      cx.drawImage(v, 0, 0, PW, PH);
      const d = cx.getImageData(0, 0, PW, PH).data; let r = 0, gg = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
      const px = d.length / 4;
      onSample((Number.isFinite(ct) && Math.abs(ct - pn) < 1000 ? ct : pn) / 1000, { r: r / px, g: gg / px, b: b / px });
      raf = next();
    };
    raf = next();
  });
}

// Lock exposure, white balance and focus where the browser allows it (Chrome on Android). Safari ignores this.
async function lockCamera(track) {
  try {
    const cap = track?.getCapabilities?.() || {}, want = {};
    for (const k of ['exposureMode', 'whiteBalanceMode', 'focusMode']) if (cap[k]?.includes?.('manual')) want[k] = 'manual';
    if (Object.keys(want).length) await track.applyConstraints({ advanced: [want] });
  } catch {}
}

// Backup when the camera can't see a pulse: feel your pulse (wrist or neck) and tap the screen on every beat for 15 s.
// Counting your own pulse is how nurses measure it, so this is accurate if you tap every beat.
function tapPulse() {
  return new Promise(resolve => {
    const ov = $('#tapPulse'), area = $('#tpArea'); let taps = [], timer = 0;
    $('#tpCount').textContent = 'Tap to start'; $('#tpDone').hidden = true; area.hidden = false; ov.hidden = false;
    const done = r => { clearTimeout(timer); ov.hidden = true; resolve(r); };
    $('#tpCancel').onclick = () => done(null);
    area.onpointerdown = e => {
      e.preventDefault(); taps.push(e.timeStamp);
      try { navigator.vibrate?.(15); } catch {}
      if (taps.length === 1) timer = setTimeout(() => {
        area.hidden = true;
        const ibi = taps.slice(1).map((t, i) => t - taps[i]).filter(x => x > 300 && x < 2000);
        if (ibi.length < 8) { $('#tpCount').textContent = 'Not enough taps. Try again, tapping every beat.'; setTimeout(() => done(null), 2000); return; }
        const bpm = Math.round(60000 / (ibi.sort((a, b) => a - b)[ibi.length >> 1]));
        $('#tpCount').textContent = `${bpm} bpm`; $('#tpDone').hidden = false;
        $('#tpDone').onclick = () => done({ ok: true, bpm, source: 'taps' });
      }, 15000);
      $('#tpCount').textContent = `${taps.length} beat${taps.length > 1 ? 's' : ''}`;
    };
  });
}

function setProg(f) { $('#mArc').style.strokeDashoffset = 289 * (1 - Math.max(0, Math.min(1, f))); }
// Last 4 s of the colour channel being measured (samples are {t, r, g}). Only the tail is scanned: a 2-minute
// reading at 240 fps holds nearly 30,000 samples.
function drawWave(g, cv, s, ch = 'r') {
  const W = cv.width, H = cv.height, end = s.at(-1).t, last = [];
  for (let i = s.length - 1; i >= 0 && s[i].t > end - 4; i--) last.push({ t: s[i].t, v: s[i][ch] });
  last.reverse();
  if (last.length < 3) return;
  const m = last.reduce((a, p) => a + p.v, 0) / last.length, span = Math.max(1, ...last.map(p => Math.abs(p.v - m)));
  g.clearRect(0, 0, W, H); g.strokeStyle = col('accent'); g.lineWidth = 2; g.beginPath();
  last.forEach((p, i) => { const x = (p.t - last[0].t) / 4 * W, y = H / 2 + (p.v - m) / span * H * 0.4; i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.stroke();
}
const pairsOf = kind => (ctx.S.validation?.pairs || []).filter(p => p.kind === kind);
function showResult(mode, r) {
  const hrv = mode !== 'hr';
  // If enough chest-strap comparisons exist and the client turned the correction on, show the corrected HRV (raw is kept).
  const fit = hrv && ctx.S.validation?.useFix ? fitCorrection(pairsOf('hrv')) : null;
  if (hrv && !r.hrOnly) { r = { ...r, raw: r.rmssd }; if (fit?.ok) { r.rmssd = applyCorrection(r.raw, fit); r.ln = Math.log(r.rmssd); r.corrected = true; } }
  $('#mLive').hidden = true; $('#mResult').hidden = false;
  // HRV needs a full minute of good signal; otherwise the same reading gives heart rate only, and says why.
  if (r.hrOnly) {
    $('#mValue').textContent = `${r.bpm} bpm`;
    $('#mWhat').textContent = `${r.reason} An estimate for your own tracking, not a medical reading.`;
    $('#mRef').hidden = true; $('#mStatus').textContent = '';
    return r;
  }
  $('#mValue').textContent = hrv ? `${r.rmssd} ms` : `${r.bpm} bpm`;
  $('#mWhat').textContent = hrv
    ? `HRV estimate (RMSSD), heart rate about ${r.bpm} bpm. RMSSD: how much the gap between heartbeats varies. Higher usually means better recovered. Compare with your own readings.${r.corrected ? ` Corrected using ${fit.n} chest-strap comparisons (camera read ${r.raw} ms).` : ''} Not a medical reading.`
    : 'Heart rate estimate from your fingertip, for your own tracking. Not a medical reading.';
  if (r.secs) $('#mWhat').textContent += ` From the first ${r.secs} seconds, before your finger came off.`;
  // 14 Dec 2026 5/5 work (measurement): say how much to trust this reading (good / fair / poor from hr.js hrvConfidence).
  const lvl = hrv && r.confidence?.level;
  // The body-pose practiceNote talks about filming the whole body, so the fingertip reading has its own wording.
  if (lvl) $('#mWhat').textContent += ` Reading quality: ${lvl}.` + (lvl === 'good' ? '' : ` ${r.confidence.reasons.length ? r.confidence.reasons.join('; ').replace(/^./, c => c.toUpperCase()) + '. ' : ''}${lvl === 'poor' ? 'Use this as a rough guide only, not a number to track. Rest your hand on a table, keep your fingertip still over the lens and light, and try again.' : 'Use this as a guide.'}`);
  const val = !!ctx.S.validation?.on && r.source !== 'taps';
  $('#mRef').hidden = !val; $('#mRefVal').value = '';
  $('#mRefLbl').textContent = hrv ? 'Chest strap HRV (RMSSD, ms) for the same minute' : 'Chest strap heart rate (bpm) right now';
  $('#mStatus').textContent = '';
  return r;
}
function saveValidation(mode, r) {
  const ref = parseFloat($('#mRefVal').value);
  if (!ctx.S.validation?.on || !(ref > 0)) return;
  const hrv = mode !== 'hr';
  ctx.S.validation.pairs.push({ at: Date.now(), kind: hrv ? 'hrv' : 'hr', cam: hrv ? r.raw : r.bpm, ref, secs: r.secs || DURATION[mode] });
  ctx.persist(); renderValidation();
}
function renderValidation() {
  const v = ctx.S.validation; if (!v || !$('#valOn')) return;
  $('#valOn').checked = v.on; $('#valBody').hidden = !v.on;
  const hr = pairsOf('hr'), hv = pairsOf('hrv'), fit = fitCorrection(hv);
  const hrErr = hr.length ? (hr.reduce((s, p) => s + Math.abs(p.cam - p.ref), 0) / hr.length).toFixed(1) : null;
  $('#valStats').innerHTML = `<span>Heart-rate comparisons</span><span class="num">${hr.length}${hrErr ? ` · off by ${hrErr} bpm on average` : ''}</span>
    <span>HRV comparisons</span><span class="num">${hv.length}${fit.ok ? ` · off by ${fit.maeBefore} ms → ${fit.maeAfter} ms corrected (checked on readings left out of the fit)` : ''}</span>`;
  $('#valFixWrap').hidden = !fit.ok; $('#valFix').checked = !!v.useFix && fit.ok;
  $('#valNeed').textContent = fit.ok ? '' : `${fit.need} more HRV comparison${fit.need > 1 ? 's' : ''} before a correction can be worked out.`;
  $('#valExport').disabled = !v.pairs.length;
}

/* ---------- Alertness test (3-minute PVT-B) ---------- */
function runPvt() {
  const ov = $('#pvt'), area = $('#pvtArea'), num = $('#pvtNum');
  const seconds = globalThis.__shredPvtSeconds || PVT.seconds;
  const trials = [], owner = ctx.S.ownerUid || 'local'; let shownAt = null, timer = 0, tick = 0, start = 0, running = false;
  $('#pvtIntro').hidden = false; $('#pvtResult').hidden = true; num.textContent = ''; area.classList.remove('live');
  ov.hidden = false;
  const stop = () => { running = false; clearTimeout(timer); cancelAnimationFrame(tick); document.removeEventListener('visibilitychange', left); };
  // Leaving the app or locking the phone ends the run: time passed that nobody could have answered in. Nothing is saved.
  const left = () => { if (!running || !document.hidden) return; stop(); area.classList.remove('live', 'go'); num.textContent = ''; ov.hidden = true; ctx.toast('The test stopped because you left the app. Nothing was saved. Try again when you are ready.'); };
  const schedule = () => { timer = setTimeout(show, nextDelay()); };
  const show = () => {
    if (!running) return;
    if (performance.now() - start >= seconds * 1000) return end();
    requestAnimationFrame(ts => { shownAt = ts; num.textContent = '0'; area.classList.add('go'); count(); });
  };
  const count = () => { tick = requestAnimationFrame(ts => { if (shownAt == null) return; num.textContent = Math.round(ts - shownAt); if (ts - shownAt >= VITALS.timeoutMs) { trials.push({ type: 'miss' }); reset(); } else count(); }); };
  const reset = () => { shownAt = null; cancelAnimationFrame(tick); area.classList.remove('go'); setTimeout(() => { num.textContent = ''; }, 300); schedule(); };
  area.onpointerdown = e => {
    if (!running) return;
    e.preventDefault();
    if (shownAt == null) { trials.push({ falseStart: true }); clearTimeout(timer); num.textContent = 'Too early'; setTimeout(() => { if (shownAt == null) num.textContent = ''; }, 500); return schedule(); }
    trials.push({ rt: e.timeStamp - shownAt }); reset();
  };
  const end = () => {
    stop(); area.classList.remove('live', 'go'); num.textContent = '';
    if ((ctx.S.ownerUid || 'local') !== owner) { ov.hidden = true; return; } // another account is signed in now: this run is not theirs
    const s = pvtScore(trials);
    if (!s.ok) { ctx.toast('No responses recorded. Try again when you can give it your full attention.'); ov.hidden = true; return; }
    const at = Date.now(), kept = save({ kind: 'pvt', source: 'touch', ...s, ok: undefined, ...stamp(VITALS, { secs: seconds, at }), at });
    if (!kept) ctx.toast('This result could not be saved on this phone.');
    const b = pvtCompare(ctx.S.vitals).baseline;
    $('#pvtResult').hidden = false;
    $('#pvtSummary').innerHTML = `<div class="kv"><span>Average reaction</span><span class="num">${s.meanRT} ms</span>
      <span>Slow taps (355 ms or more)</span><span class="num">${s.slow}</span><span>No tap</span><span class="num">${s.missed}</span><span>Early taps</span><span class="num">${s.falseStarts}</span></div>
      <p class="muted small" style="margin:0">${b.status === 'building' ? `Do this test on ${b.need} more day${b.need > 1 ? 's' : ''}, ideally in the morning, and Shred will show how today compares with your normal.` : b.status === 'low' ? `${Math.abs(b.pct)}% slower than your normal.` : 'In line with your normal alertness, or better.'} Always use the same phone: screens add their own delay.</p>`;
    renderVitals();
  };
  $('#pvtStart').onclick = () => {
    $('#pvtIntro').hidden = true; area.classList.add('live'); running = true; document.addEventListener('visibilitychange', left); start = performance.now();
    $('#pvtClock').textContent = ''; schedule();
    const clock = () => { if (!running) return; const left = Math.max(0, seconds - (performance.now() - start) / 1000); const tot = Math.ceil(left); $('#pvtClock').textContent = `${Math.floor(tot / 60)}:${String(tot % 60).padStart(2, '0')}`; if (left <= 0 && shownAt == null) return end(); setTimeout(clock, 250); };
    clock();
  };
  $('#pvtClose').onclick = $('#pvtDone').onclick = () => { stop(); ov.hidden = true; };
}
