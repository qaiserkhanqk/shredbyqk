// Sukoon screen and live session. Flow: pick a goal → rate tension → breathe (tones optional) → listen → dua → rate again.
import { simple } from './steps.js';
import { measureCamera } from './vitals.js';
import { wellTime } from './signup-uses.js';
import { CRISIS_FULL } from './safety.js';
import { mindPlan, syncChannel, showDue, askPermission } from './localnotify.js';
import { notifyLevel } from './signals.js';
import { PATTERNS } from './sukoon.js';
import { HOLD_CAUTION, hasHold, patternNote } from './mind-breath.js'; // 22 Dec 2026 (five-star, Mind): more patterns, with a caution where the breath is held
import { GOALS, GOAL, EVIDENCE, RECITERS, SURAH, silentWav, playlist, passageLabel, quranComUrl, breathAt, breathsPerMin, needsSupport, summarize, fourWeeks, SukoonTones, toneSpec, buzzAt, vibrateList, phoneBuzz, stopBuzz } from './sukoon.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let ctx; // { S, persist, toast }
let goalId = 'anxiety';
const tones = new SukoonTones();
let run = null; // the live session
let player = null; // one audio element, unlocked during the Begin tap and reused for every verse
/** If no recitation has started this long after a verse begins (and the phone isn't waiting for her tap), she is
 *  offered the passage on Quran.com. Some browsers (Firefox, 2026-11-27) never report an undecodable file as an error,
 *  which left her in silence. A UI choice, not a measured value. */
export const STALL_MS = 8000;

function unlockPlayer() {
  player ||= new Audio();
  try {
    player.src = URL.createObjectURL(new Blob([silentWav()], { type: 'audio/wav' }));
    player.play().then(() => player.pause()).catch(() => {});
  } catch {}
}

// 5 minutes is the shortest breathing dose linked to a clear benefit (SCIENCE.md §10).
// Faith content is an equal choice (13 Dec 2026 review, mind.md M04): a new person starts with no recitation, no dua and
// no background tone, and is offered "recitation and dua" or "quiet" side by side after the breathing. quran: null =
// not chosen yet; true = recitation and dua; false = quiet. Older saved settings (no v) keep what they had, dua included.
const prefs = () => {
  const p = (ctx.S.calmPrefs ||= { v: 2, tones: 'off', mode: 'binaural', minutes: 5, reciter: RECITERS[0].id, quran: null, dua: null, cue: true, breath: 'slow', hr: false });
  if (!p.v) { p.v = 2; if (p.dua == null) p.dua = true; } // saved before 13 Dec 2026: the dua step was always shown
  return p;
};
/** Did the person ask to keep calm secular (js/hear.js "leave faith out")? Then no faith text anywhere in Sukoon. */
export const secular = S => S?.prefs?.secularCalm === true;
/** Recitation: only when chosen, never for a secular choice. */
export const recitationOn = (S, p = S?.calmPrefs || {}) => !secular(S) && p.quran === true;
/** The dua step: with the recitation choice, or kept on its own; never for a secular choice. */
export const duaOn = (S, p = S?.calmPrefs || {}) => !secular(S) && (p.dua === true || (p.dua == null && p.quran === true));
/** Not chosen yet (and not secular): the session offers the two options side by side after the breathing. */
export const faithUnchosen = (S, p = S?.calmPrefs || {}) => !secular(S) && p.quran == null && p.dua == null;
/** Any faith wording (verse, hadith, Alhamdulillah) may be shown only to someone who chose it. */
export const faithOn = (S, p = S?.calmPrefs || {}) => recitationOn(S, p) || duaOn(S, p);
const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function initCalm(c) {
  ctx = c; ctx.S.calm ||= [];
  goalId = GOAL[prefs().lastGoal] ? prefs().lastGoal : goalId;
  $('#calmGoals').onclick = e => { const b = e.target.closest('[data-goal]'); if (b) { goalId = prefs().lastGoal = b.dataset.goal; ctx.persist(); renderCalm(); } };
  $('#calmStart').onclick = () => { once = null; askBefore(); };
  $('#calmNow').onclick = () => { once = null; askBefore(); };
  // The screen lock is released whenever the page is hidden: take it again when the user comes back.
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) stopBuzz(); // no late taps when the app comes back
    if (!document.hidden && run && run.step !== 'listen') try { run.lock = await navigator.wakeLock?.request('screen'); } catch {}
  });
  $('#calmSupportLink').onclick = () => showSupport();
  // The same sheet from the top of Peace and Mind (the sheet sits outside both screens).
  document.addEventListener('click', e => { if (e.target.closest('[data-support]')) showSupport(); });
  $('#calmSheet').onclick = e => { if (e.target.id === 'calmSheet' || e.target.closest('[data-sheetback]')) closeSheet(); };
  $('#calmEnd').onclick = () => finish(true);
  $('#calmSkip').onclick = () => run && next();
  $('#calmNotSafe').onclick = () => showSupport();
  syncMindReminder(); setInterval(syncMindReminder, 5 * 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncMindReminder(); });
}

/* ---------- Daily reminder (feature-flow comparison 2026-12-06: Calm asks straight after the first session) ---------- */
const todayKey = t => new Date(t).toDateString();
async function syncMindReminder() {
  const S = ctx.S, items = mindPlan(S.calmRemind, { doneToday: S.calm.some(x => todayKey(x.at) === todayKey(Date.now())), off: notifyLevel(S) === 'off' });
  await syncChannel('mind', items);
  const shown = S.calmRemind?.shown || [], next = await showDue('mind', items, shown);
  if (next !== shown) { S.calmRemind.shown = next; ctx.persist(); }
}
const nowHHMM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes() < 30 ? 0 : 30).padStart(2, '0')}`; };
async function setMindReminder(on, time) {
  ctx.S.calmRemind = { ...(ctx.S.calmRemind || {}), on, time: time || ctx.S.calmRemind?.time || wellTime(ctx.S.profile) || nowHHMM() }; // sign-up's "best time" first (js/signup-uses.js)
  ctx.persist();
  const ok = on ? await askPermission() : true;
  await syncMindReminder();
  ctx.toast(!on ? 'Sukoon reminder off' : ok ? `Reminder set for ${ctx.S.calmRemind.time} every day` : 'Saved. Notifications are off for Shred, so turn them on in Settings to get the reminder.');
}
function offerReminder() {
  if (ctx.S.calmRemind || run || !$('#calm')?.classList.contains('on') || !$('#calmSheet').hidden) return; // a session running, left Sukoon, or another sheet open
  openSheet(`<div><span class="eyebrow">First session done</span><h2 class="display h2" id="calmSheetTitle" style="margin-top:6px;font-size:1.3rem">Same time tomorrow?</h2></div>
    <p class="muted small" style="margin:0">A short reminder each day makes it easier to keep going. Change the time or turn it off any time under Sukoon settings.</p>
    <label class="field">Time<input id="cRemTime" type="time" value="${wellTime(ctx.S.profile) || nowHHMM()}"></label>
    <button class="cta" type="button" id="cRemYes">Remind me daily</button><button class="linkbtn" type="button" id="cRemNo">No thanks</button>`);
  $('#cRemYes').onclick = () => { const t = $('#cRemTime').value; closeSheet(); setMindReminder(true, t); };
  $('#cRemNo').onclick = () => { ctx.S.calmRemind = { on: false, time: null, asked: true }; ctx.persist(); closeSheet(); renderCalm(); };
}

// Opened from the home-screen shortcut or a ?calm=now link: go straight to the first question.
// o.minutes (17 Dec 2026, quick start): this session's length only. A quick-start "5 minutes" runs five minutes even when
// the saved default is 10, and the saved default is not rewritten. Lengths the breathing offers: 2, 3, 5 and 10.
export const CALM_MINUTES = Object.freeze([2, 3, 5, 10]);
let once = null; // minutes for the next session only
// o.goal (22 Dec 2026, wind-down): the goal for this visit, e.g. 'sleep' for the dimmed night screen. The saved goal is not rewritten.
export function startCalmNow(o = {}) { once = CALM_MINUTES.includes(o?.minutes) ? o.minutes : null; if (GOAL[o?.goal]) { goalId = o.goal; try { renderCalm(); } catch {} } askBefore(); }

export function renderCalm() {
  if (simple() && !$('#calmMore')) { // 1 Jan 2027: the four tools are on Mind too, so here they wait under one row
    const d = document.createElement('details'); d.className = 'card fold-more'; d.id = 'calmMore'; d.innerHTML = '<summary><span>More tools</span></summary><div class="stack fold-body"></div>';
    $('#calmTools').before(d); d.lastElementChild.append($('#calmTools'), $('#calmTools2'));
  }
  const g = GOAL[goalId], p = prefs();
  $('#calmGoals').innerHTML = GOALS.map(x => `<button type="button" class="goal ${x.id === goalId ? 'on' : ''}" data-goal="${x.id}" aria-pressed="${x.id === goalId}"><b>${esc(x.name)}</b><span>${esc(x.blurb)}</span></button>`).join('');
  const sec = secular(ctx.S), rec = recitationOn(ctx.S, p), du = duaOn(ctx.S, p), open = faithUnchosen(ctx.S, p);
  const breathTxt = `${p.minutes} min ${p.breath === 'sigh' ? 'cyclic sighing' : PATTERNS[p.breath]?.short || 'slow breathing'}`;
  // Secular: no surah, verse or dua anywhere. Not chosen yet: the recitation is shown as one of two equal options.
  $('#calmDetail').innerHTML = sec ? `
    <div><span class="eyebrow">${esc(g.name)}</span><h2 class="display h2" style="margin-top:4px">Breathing</h2></div>
    <p class="muted small" style="margin:0">${breathTxt}${p.hr ? ' · heart rate before and after' : ''}</p>` : `
    <div><span class="eyebrow">${esc(g.name)}</span><h2 class="display h2" style="margin-top:4px">${esc(passageLabel(g))}</h2></div>
    <p class="verse">${g.why ? `<span class="muted small">Why this surah: </span>` : ''}“${esc(g.meaning)}” <span class="muted small">(${esc(g.key)})</span></p>
    <p class="muted small" style="margin:0">${breathTxt} · ${open ? 'then your choice: recitation and dua, or quiet' : `${rec ? 'recitation' : 'no recitation'}${du ? ' · dua' : ''}`}${p.hr ? ' · heart rate before and after' : ''}</p>`;
  $('#calmSettings').innerHTML = `
    <label class="field">Breathing style<select id="cBreath">${Object.entries(PATTERNS).map(([k, v]) => `<option value="${k}" ${(p.breath || 'slow') === k ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
    ${patternNote(p.breath) ? `<p class="muted small" id="cBreathNote" style="margin:0">${esc(patternNote(p.breath))}</p>` : ''}
    ${hasHold(PATTERNS[p.breath]) ? `<p class="small" id="cBreathCaution" style="margin:0">${esc(HOLD_CAUTION)}</p>` : ''}
    <label class="check"><input type="checkbox" id="cHr" ${p.hr ? 'checked' : ''}> Measure my heart rate before and after (30 s each, fingertip on the camera)</label>
    <label class="check"><input type="checkbox" id="cCue" ${p.cue !== false ? 'checked' : ''}> Breath sound and vibration, so you can close your eyes</label>
    <label class="field">Background tone<select id="cTones">
      <option value="before" ${p.tones === 'before' ? 'selected' : ''}>On while breathing (plain tone, no music or instruments)</option>
      <option value="off" ${p.tones === 'off' ? 'selected' : ''}>Off</option></select></label>
    <label class="field">Tone type<select id="cMode">
      <option value="binaural" ${p.mode === 'binaural' ? 'selected' : ''}>Binaural (headphones)</option>
      <option value="isochronic" ${p.mode === 'isochronic' ? 'selected' : ''}>Pulsing (phone speaker)</option></select></label>
    <p class="ev ${g.evidence}"><b>${g.band} ${g.beat} Hz on a ${g.carrier} Hz tone. Evidence: ${g.evidence}.</b> ${esc(EVIDENCE[g.evidence])}</p>
    ${p.tones === 'off' ? '' : `<p class="small" id="cToneSpec" style="margin:0">${esc(toneSpec(g, p.mode).text)} Each goal has its own pitch so you can tell them apart. The pitch is not chosen to treat or ease anything. Don’t use while driving or when you need to stay alert. Keep the volume low.</p>
    <button type="button" class="ghost sm" id="cHear">Play a 6-second sample</button>`}
    <label class="field">Breathing<select id="cMin">${[[2, '2 minutes (quick, less effect)'], [3, '3 minutes'], [5, '5 minutes (recommended)'], [10, '10 minutes']].map(([m, l]) => `<option value="${m}" ${p.minutes === m ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${sec ? `<p class="small" style="margin:0" id="cSecular">Faith content is off, as you asked. <button type="button" class="linkbtn small" id="cFaithBack">Show the recitation and dua options again</button></p>` : `
    <label class="field">Reciter<select id="cRec">${RECITERS.map(r => `<option value="${r.id}" ${p.reciter === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" id="cQuran" ${rec ? 'checked' : ''}> Play the recitation (needs internet)</label>
    <label class="check"><input type="checkbox" id="cDua" ${du ? 'checked' : ''}> End with a dua</label>`}
    <label class="check"><input type="checkbox" id="cRemind" ${ctx.S.calmRemind?.on ? 'checked' : ''}> Remind me every day</label>
    ${ctx.S.calmRemind?.on ? `<label class="field">Reminder time<input id="cRemindTime" type="time" value="${esc(ctx.S.calmRemind.time || '')}"></label>` : ''}`;
  const bind = (id, k, f = v => v) => $(id).onchange = e => { p[k] = f(e.target.type === 'checkbox' ? e.target.checked : e.target.value); ctx.persist(); renderCalm(); };
  bind('#cBreath', 'breath'); bind('#cHr', 'hr'); bind('#cCue', 'cue'); bind('#cTones', 'tones'); bind('#cMode', 'mode'); bind('#cMin', 'minutes', Number);
  if (!sec) {
    bind('#cRec', 'reciter');
    // Ticking either box is a choice; the other stays as it was (an unchosen dua follows the recitation choice).
    $('#cQuran').onchange = e => { p.quran = e.target.checked; if (p.dua == null) p.dua = e.target.checked; ctx.persist(); renderCalm(); };
    $('#cDua').onchange = e => { p.dua = e.target.checked; if (p.quran == null) p.quran = false; ctx.persist(); renderCalm(); };
  } else $('#cFaithBack').onclick = () => { (ctx.S.prefs ||= {}).secularCalm = false; ctx.persist(); renderCalm(); };
  $('#cHear') && ($('#cHear').onclick = () => { const t = toneSpec(g, p.mode); tones.start({ beat: t.beat, carrier: t.carrier, mode: t.mode, volume: 0.6, seconds: 6 }); });
  $('#cRemind').onchange = e => setMindReminder(e.target.checked).then(renderCalm);
  $('#cRemindTime') && ($('#cRemindTime').onchange = e => e.target.value && setMindReminder(true, e.target.value));
  renderHistory();
}

function renderHistory() {
  const list = ctx.S.calm, sum = summarize(list), fw = fourWeeks(list);
  $('#calmHistory').hidden = !list.length;
  if (!list.length) return;
  $('#calmTrend').innerHTML = sum.avgDrop === null ? '' : `
    <div class="kv"><span>Sessions</span><span class="num">${sum.count}</span>
    <span>Average tension drop (last 7)</span><span class="num">${sum.avgDrop > 0 ? '−' : ''}${Math.abs(sum.avgDrop)} / 10</span>
    <span>Sessions that helped</span><span class="num">${sum.helpedPct}%</span>
    ${sum.hrDrop != null ? `<span>Average heart-rate change</span><span class="num">${sum.hrDrop > 0 ? '−' : '+'}${Math.abs(sum.hrDrop)} bpm</span>` : ''}
    ${sum.bestGoal ? `<span>Works best for you</span><span>${esc(GOAL[sum.bestGoal].name)}</span>` : ''}</div>
    ${fw ? `<p class="small" id="calmFourWeeks" style="margin:8px 0 0"><b>Last 4 weeks.</b> Average tension before a session, week by week: ${fw.map(w => w.before ?? '–').join(' → ')} <span class="muted">(${fw.reduce((a, w) => a + w.n, 0)} sessions). A pattern in your own ratings, not a measurement.</span></p>` : ''}`;
  $('#calmList').innerHTML = list.slice(-6).reverse().map(s => `<div class="row"><span>${esc(GOAL[s.goal]?.name || s.goal)} · ${new Date(s.at).toLocaleDateString()}</span><span class="num">${s.before ?? '–'} → ${s.after ?? '–'}${s.hr?.after ? ` · ${s.hr.before}→${s.hr.after} bpm` : ''}</span></div>`).join('');
}

/* ---------- Sheets ---------- */
// Every sheet starts with the same "‹ Back" bar as the others (UX sweep, 2026-12-05: this one closed only on a tap outside it).
const openSheet = html => { $('#calmSheetBody').innerHTML = '<button type="button" class="sheet-back" data-sheetback>&#8249; Back</button>' + html; $('#calmSheet').hidden = false; };
const closeSheet = () => { $('#calmSheet').hidden = true; };
// One tap on a number answers and moves on: easier than a slider for a shaky hand, and nothing is pre-set,
// so the answer isn't anchored. Skip is always allowed.
const scale = id => `<div class="scale" id="${id}" role="group" aria-label="Tension from 0 (calm) to 10 (the worst it gets)">${Array.from({ length: 11 }, (_, n) => `<button type="button" data-v="${n}">${n}</button>`).join('')}</div>
  <div class="scale-ends muted small"><span>0 calm</span><span>10 the worst it gets</span></div>`;
const onScale = (id, fn) => { $('#' + id).onclick = e => { const b = e.target.closest('[data-v]'); if (b) fn(+b.dataset.v); }; };

function askBefore() {
  const g = GOAL[goalId], p = prefs(), mins = once ?? p.minutes;
  openSheet(`<div><span class="eyebrow">${esc(g.name)} · ${mins} min</span><h2 class="display h2" id="calmSheetTitle" style="margin-top:6px;font-size:1.3rem">How tense do you feel right now?</h2></div>
    ${scale('cBefore')}
    ${p.tones !== 'off' ? `<p class="muted small" style="margin:0">${p.mode === 'binaural' && !g.pulse ? 'Headphones in for the background tone. ' : ''}Keep the volume low. If pulsing sounds or lights have ever caused you a seizure, turn the tone off.</p>` : ''}
    <button class="linkbtn" type="button" id="cGo">Skip and start</button>`);
  const start = async before => {
    unlockAudio(); // inside the tap: phones only allow sound that a tap started
    let hr0 = null;
    if (p.hr) { closeSheet(); hr0 = (await measureCamera({ mode: 'hr', title: 'Heart rate before you start' }))?.bpm ?? null; }
    closeSheet(); begin(before, hr0, mins);
  };
  const go = before => {
    if (needsSupport(before)) return showSupport(() => start(before));
    start(before);
  };
  onScale('cBefore', go);
  $('#cGo').onclick = () => go(null);
}

function showSupport(onContinue) {
  openSheet(`<div><span class="eyebrow" style="color:var(--warn)">You don't have to handle this alone</span><h2 class="display h2" id="calmSheetTitle" style="margin-top:6px;font-size:1.3rem">Get support now</h2></div>
    <div class="finding"><b>If you might hurt yourself or someone else, or you feel unsafe, call your emergency number now.</b>
      <p>${CRISIS_FULL}</p></div>
    <p class="muted small" style="margin:0">Sukoon is a short calming exercise. It isn't treatment for an anxiety disorder, depression or panic attacks. If you feel like this often, please talk to your doctor.${faithOn(ctx.S, prefs()) ? ' Seeking treatment is part of tawakkul, not a lack of it: "Make use of medical treatment, for Allah has not made a disease without appointing a remedy for it." (Sunan Abi Dawud 3855)' : ''}</p>
    <div class="btn-row"><a class="ghost" href="https://findahelpline.com" target="_blank" rel="noopener">Find a helpline</a>${onContinue ? '<button class="cta" type="button" id="cCont">Continue to breathing</button>' : '<button class="cta" type="button" id="cCont">Close</button>'}</div>`);
  $('#cCont').onclick = () => { closeSheet(); onContinue?.(); };
}

/* ---------- Live session ---------- */
function unlockAudio() {
  const p = prefs();
  if (p.tones !== 'off' || p.cue !== false) tones.unlock();
  if (recitationOn(ctx.S, p) || faithUnchosen(ctx.S, p)) unlockPlayer();
}

async function begin(before, hr0 = null, minutes = null) {
  const g = GOAL[goalId], p = prefs();
  unlockAudio(); // also runs inside a tap (the heart-rate Done button) when there was a measurement first
  // minutes: this session's length (a quick-start choice), else the saved default. breathDone: the timer ran to its end.
  run = { g, p, before, hr0, at: Date.now(), step: null, t0: 0, raf: 0, audio: null, list: [], idx: 0, tonesOn: false, minutes: minutes || p.minutes, breathDone: false };
  once = null;
  $('#calmLive').hidden = false;
  $('#calmLive').classList.toggle('night', g.id === 'sleep'); // dim, warm and no countdown for winding down
  try { run.lock = await navigator.wakeLock?.request('screen'); } catch {}
  breathe();
}

function setStep(step, eyebrow, title) {
  run.step = step;
  $('#calmEyebrow').textContent = eyebrow; $('#calmTitle').textContent = title;
  $('#calmPacer').hidden = step !== 'breathe';
  $('#calmVerse').hidden = step !== 'listen';
  $('#calmDua').hidden = step !== 'dua';
  $('#calmSkip').textContent = step === 'dua' ? 'Finish' : 'Next';
}

function breathe() {
  const { g, p } = run;
  const cue = p.cue !== false, still = reducedMotion();
  setStep('breathe', `${g.name}${stepsOf(p) > 1 ? ` · step 1 of ${stepsOf(p)}` : ''}`, cue ? 'Breathe with the sound, eyes closed if you like' : 'Breathe with the circle');
  if (p.tones !== 'off') { const t = toneSpec(g, p.mode); run.tonesOn = tones.start({ beat: t.beat, carrier: t.carrier, mode: t.mode, volume: 0.6 }); } // g.pulse: too fast to hear as a binaural beat (toneSpec)
  const total = run.minutes * 60, start = performance.now(), pat = PATTERNS[p.breath] || PATTERNS.slow, sigh = pat === PATTERNS.sigh;
  const WORD = { in: sigh ? 'Breathe in through your nose' : 'Breathe in', top: 'Top up: one more short breath in', out: sigh ? 'Long, slow breath out' : 'Breathe out', hold: 'Hold' };
  let phase = null, held = 0;
  const tick = now => {
    if (!run || run.step !== 'breathe') return;
    const t = (now - start) / 1000, b = breathAt(t, pat);
    // Reduced motion: the circle brightens and fades instead of growing and shrinking.
    if (still) $('#calmCircle').style.opacity = 0.35 + 0.65 * b.scale;
    else $('#calmCircle').style.transform = `scale(${0.55 + 0.45 * b.scale})`;
    if (b.phase !== phase) {
      phase = b.phase;
      $('#calmWord').textContent = WORD[phase];
      // A hold has no chime (the falling tone means "breathe out"): one short buzz, and the seconds left are shown.
      // 31 Dec 2026: the pulses are the goal's own (js/sukoon.js FEEL), inside this breath's existing length.
      const pulses = buzzAt(g.id, phase, pat.steps.find(([ph]) => ph === phase)[1]), buzz = vibrateList(pulses);
      if (cue && phase === 'hold') { try { navigator.vibrate?.(buzz); } catch {} }
      else if (cue) { tones.cue(phase); try { navigator.vibrate?.(buzz); } catch {} }
      if (cue) phoneBuzz(pulses); // the iPhone app
    }
    if (phase === 'hold' && b.left !== held) { held = b.left; $('#calmWord').textContent = `${WORD.hold} · ${b.left}`; }
    const left = Math.max(0, Math.ceil(total - t));
    $('#calmClock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (t >= total) { run.breathDone = true; return next(); }
    run.raf = requestAnimationFrame(tick);
  };
  run.raf = requestAnimationFrame(tick);
}

// Steps in this session: breathing, then the recitation and/or dua the person chose (or the choice itself).
const stepsOf = p => faithUnchosen(ctx.S, p) ? 2 : 1 + (recitationOn(ctx.S, p) ? 1 : 0) + (duaOn(ctx.S, p) ? 1 : 0);

// Not chosen yet: two equal options, side by side, same size and style. Nothing is pre-selected; the choice is kept
// and can be changed any time under Sukoon settings.
function choose() {
  const { g, p } = run;
  setStep('listen', `${g.name} · step 2 of 2`, 'What would you like now?');
  $('#calmVerseRef').textContent = ''; $('#calmVerseText').textContent = '';
  $('#calmAyah').textContent = 'You can change this later in Sukoon settings.';
  $('#calmLinks').innerHTML = `<div class="btn-row"><button class="ghost" type="button" id="calmChooseQuran">Quran recitation and dua</button><button class="ghost" type="button" id="calmChooseQuiet">Quiet, no recitation</button></div>`;
  $('#calmChooseQuran').onclick = () => { p.quran = true; p.dua = true; ctx.persist(); $('#calmLinks').innerHTML = ''; listen(); };
  $('#calmChooseQuiet').onclick = () => { p.quran = false; p.dua = false; ctx.persist(); $('#calmLinks').innerHTML = ''; finish(false); };
}

function listen() {
  const { g, p } = run;
  tones.stop(3); // the Quran is listened to in silence (7:204)
  if (faithUnchosen(ctx.S, p)) return choose();
  if (!recitationOn(ctx.S, p)) return dua(); // "leave faith out" (js/hear.js) or quiet chosen: no recitation
  setStep('listen', `${g.name} · step 2 of ${stepsOf(p)}`, 'Listen');
  run.list = playlist(g, p.reciter); run.idx = 0;
  $('#calmVerseRef').textContent = passageLabel(g);
  $('#calmVerseText').textContent = `“${g.meaning}” (${g.key})`;
  $('#calmLinks').innerHTML = '';
  if (ctx.linkOnly) return showLinks('Open the recitation, listen, then come back and tap Next.');
  // Offline: the recitation can't stream, so say so at once instead of waiting for it to stall. The choice is kept.
  if (globalThis.navigator?.onLine === false) return showLinks(`You're offline, so the recitation can't play now. ${duaOn(ctx.S, p) ? 'Tap Next for the dua, or' : 'You can'} open it on Quran.com when you're back online.`);
  playAyah();
}

// Fallback when the audio can't stream (offline, or a page that blocks outside audio): open the passage on Quran.com.
function showLinks(msg) {
  $('#calmAyah').textContent = msg;
  $('#calmLinks').innerHTML = run.g.passages.map(p => `<a class="ghost" href="${quranComUrl(p)}" target="_blank" rel="noopener">Listen to ${esc(passageLabel({ passages: [p] }))} on Quran.com</a>`).join('');
}

function playAyah() {
  if (!run || run.step !== 'listen') return;
  if (run.idx >= run.list.length) return dua();
  const it = run.list[run.idx];
  $('#calmAyah').textContent = it.basmala ? 'Bismillah' : `Verse ${it.s}:${it.a} · ${run.idx + 1} of ${run.list.length}`;
  // Shows the surah and reciter on the lock screen, with play/pause there.
  try { if (globalThis.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: it.basmala ? 'Bismillah' : `${SURAH[it.s]} ${it.s}:${it.a}`, artist: RECITERS.find(r => r.id === run.p.reciter)?.name || '', album: 'Sukoon' }); } catch {}
  const a = run.audio = player ||= new Audio();
  let src = 0;
  const idx = run.idx, me = run;
  // Safety net: nothing playing after STALL_MS (and not waiting for her tap) → the Quran.com fallback.
  const arm = () => { clearTimeout(me.stall); me.stall = setTimeout(() => { if (run === me && run.step === 'listen' && run.idx === idx && run.audio === a) giveUp(); }, STALL_MS); };
  const giveUp = () => {
    clearTimeout(me.stall); a.onerror = a.onended = a.onplaying = null;
    try { a.pause(); } catch {}
    showLinks('Couldn\'t load the recitation. Check your internet, or open it on Quran.com and tap Next when you\'re done.');
  };
  a.onplaying = () => clearTimeout(me.stall);
  const load = () => { a.src = it.urls[src]; a.play().catch(blocked); };
  // The phone refused to start sound without a tap: ask for one instead of skipping the recitation.
  const blocked = err => {
    if (err?.name !== 'NotAllowedError' || !run || run.step !== 'listen') return;
    clearTimeout(me.stall); // waiting for her tap, not stalled
    $('#calmLinks').innerHTML = '<button class="cta" type="button" id="calmPlay"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>Play recitation</button>';
    $('#calmPlay').onclick = () => { $('#calmLinks').innerHTML = ''; arm(); a.play().catch(() => {}); };
  };
  a.onended = () => { clearTimeout(me.stall); run.idx++; playAyah(); };
  // If one audio server can't be reached, try the next; after the last, link to Quran.com.
  a.onerror = () => {
    if (++src < it.urls.length) return load();
    giveUp();
  };
  arm(); load();
}

function dua() {
  clearTimeout(run.stall); if (run.audio) { run.audio.onended = run.audio.onerror = run.audio.onplaying = null; run.audio.pause(); }
  tones.stop(2);
  if (!duaOn(ctx.S, run.p)) return finish(false); // secular by request, or quiet chosen: no dua step
  const { g, p } = run, d = g.dua;
  setStep('dua', `${g.name} · step ${stepsOf(p)} of ${stepsOf(p)}`, 'Make dua');
  $('#calmDua').innerHTML = `<p class="dua-t">${esc(d.t)}</p><p>${esc(d.m)}</p><span class="muted small">${esc(d.src)}</span>${d.also ? `<p class="muted small" style="margin:8px 0 0">${esc(d.also)}</p>` : ''}`;
}

function next() {
  cancelAnimationFrame(run.raf); stopBuzz();
  if (run.step === 'breathe') return listen();
  if (run.step === 'listen') return dua();
  finish(false);
}

function finish(early) {
  if (!run) return;
  cancelAnimationFrame(run.raf); stopBuzz();
  clearTimeout(run.stall); if (run.audio) { run.audio.onended = run.audio.onerror = run.audio.onplaying = null; run.audio.pause(); }
  tones.stop(1.5);
  try { run.lock?.release(); } catch {}
  const r = run; run = null;
  $('#calmLive').hidden = true;
  if (r.hr0) {
    openSheet(`<div><span class="eyebrow">Before: ${r.hr0} bpm</span><h2 class="display h2" id="calmSheetTitle" style="margin-top:6px;font-size:1.3rem">Measure your heart rate again</h2></div>
      <p class="muted small" style="margin:0">Same as before: fingertip over the flash and the lens beside it, 30 seconds.</p>
      <button class="cta" type="button" id="cHrAfter">Measure</button><button class="linkbtn" type="button" id="cHrSkip">Skip</button>`);
    $('#cHrAfter').onclick = async () => { closeSheet(); const m = await measureCamera({ mode: 'hr', title: 'Heart rate after' }); rateAfter(r, early, m?.bpm ?? null); };
    $('#cHrSkip').onclick = () => rateAfter(r, early, null);
    return;
  }
  rateAfter(r, early, null);
}

function rateAfter(r, early, hr1) {
  openSheet(`<div><span class="eyebrow">${early ? 'Ended early' : 'Done'}${hr1 ? ` · heart rate ${r.hr0} → ${hr1} bpm` : ''}</span><h2 class="display h2" id="calmSheetTitle" style="margin-top:6px;font-size:1.3rem">How tense do you feel now?</h2></div>
    ${scale('cAfter')}
    <button class="linkbtn" type="button" id="cSave">Skip</button>`);
  const save = after => {
    const minutes = Math.round((Date.now() - r.at) / 6000) / 10;
    // 17 Dec 2026: a breathing timer stopped or skipped before its end is kept in the history but marked aborted, so it
    // earns no win, goal tick or active day (js/evidence.js validRecord leaves aborted records out).
    ctx.S.calm.push({ at: r.at, goal: r.g.id, before: r.before, after, minutes, planned: r.minutes, early, ...(r.breathDone ? {} : { aborted: true }), breath: r.p.breath, hr: r.hr0 && hr1 ? { before: r.hr0, after: hr1 } : undefined });
    ctx.persist(); closeSheet(); renderCalm();
    const d = r.before != null && after != null ? r.before - after : null;
    const hrTxt = r.hr0 && hr1 ? ` Heart rate ${r.hr0} → ${hr1}.` : '';
    ctx.toast((r.breathDone ? '' : 'Stopped before the end, so it is not counted. ') + (d > 0 ? `Tension down ${d} point${d > 1 ? 's' : ''}.${faithOn(ctx.S, r.p) ? ' Alhamdulillah.' : ''}` : d === null ? 'Saved.' : 'Saved. Some days it takes longer, and that\'s normal.') + hrTxt);
    if (after >= 9) showSupport();
    else if (r.breathDone && !ctx.S.calmRemind) setTimeout(offerReminder, 2200); // after the toast has gone; asked again next time if she has moved on
  };
  onScale('cAfter', save);
  $('#cSave').onclick = () => save(null);
}
