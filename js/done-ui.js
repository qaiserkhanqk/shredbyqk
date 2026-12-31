// "Workout complete": the moment right after the last set, and the reward loop around it (QK, 2026-12-04: "the
// appreciation loop or the motivation and reward loop to be extremely strong"). Total kg (counting up), what that
// weighs as a real object (a camel, an F1 car, Big Ben's bell: js/lift-compare.js), personal bests, badges earned
// today, streak and weekly goal, what this session unlocked, the month and lifetime in objects, walking journeys
// (js/walk-rewards.js), a spoken line from QK and a teaser for next time (js/reward-loop.js).
// Confetti only for something real (a personal best or a badge), so it keeps meaning something. Maths: volume.js.
import { FEEL, overall } from './musclefeel.js';
import { AREAS } from './jointflag.js';
import { workoutSummary, rollup, milestones, dayKey, monthKey, workoutsIn } from './volume.js';
import { fmtKg } from './report.js';
import { buildRewards } from './reward-loop.js';
import { noteSafety, helpCardHTML } from './urgent-note.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let ctx; // { S, persist, say, lib, rewardsLine, unit: () => 'kg'|'lb', toUnit, rewardFacts: () => facts for reward-loop.js }

const markOverall = v => $('#feelSeg')?.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.feelr === v));

export function initDone(c) {
  ctx = c;
  $('#doneClose').onclick = () => close();
  $('#doneShare').onclick = share;
  $('#doneBody').addEventListener('click', e => {
    const mf = e.target.closest('[data-feelm]');
    if (mf && rateCtx) { // one muscle's answer; the overall rating follows from all of them
      mf.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === mf));
      (rateCtx.answers ||= {})[mf.dataset.feelm] = +mf.dataset.v; rateCtx.onMuscle?.(mf.dataset.feelm, +mf.dataset.v);
      // The overall rating follows from the muscles only while the person hasn't tapped one themselves (A-to-Z #6).
      const o = overall(rateCtx.answers); if (o && !rateCtx.rated) { rateCtx.onRate?.(o); markOverall(o); } return;
    }
    const jf = e.target.closest('[data-jf]');
    if (jf && rateCtx) { // joint pain on one exercise: one tap on the area; the same tap again takes it off
      const on = !jf.classList.contains('on');
      jf.parentElement.querySelectorAll('button').forEach(x => { x.classList.toggle('on', on && x === jf); x.setAttribute('aria-pressed', String(on && x === jf)); });
      const msg = rateCtx.onJoint?.(jf.dataset.jf, on ? jf.dataset.area : null);
      const n = $('#jfNote'); if (n) { n.textContent = msg || ''; n.hidden = !msg; }
      return;
    }
    const ra = e.target.closest('[data-restask]');
    if (ra && rateCtx?.restAsk) { const f = rateCtx.restAsk; rateCtx.restAsk = null; $('#doneRestAsk')?.remove(); return f(ra.dataset.restask === 'yes'); }
    const b = e.target.closest('[data-feelr]');
    if (b && rateCtx) { rateCtx.rated = true; markOverall(b.dataset.feelr); return rateCtx.onRate?.(b.dataset.feelr); }
    // Liking is kept apart from effort (QK master prompt rev 3, 17 Dec 2026): done but disliked is not a success.
    const dl = e.target.closest('[data-dislike]');
    if (dl && rateCtx?.onDislike) { dl.setAttribute('aria-pressed', 'true'); dl.textContent = 'Noted. We\'ll ask what to change.'; dl.disabled = true; return rateCtx.onDislike(); }
    if (e.target.closest('#doneStretch') && rateCtx) { const go = rateCtx.onStretch; close(); go?.(); }
  });
}
let after = null, last = null, lastR = null, helpUp = false;
function close() {
  const r = rateCtx; rateCtx = null; const note = $('#doneNote')?.value || '';
  // The note for QK is checked with the reviewed rules first (M1, 18 Dec 2026). If it sounds unsafe, the help card
  // replaces the celebration and the share button, and what comes next (an invitation, the next screen) waits until
  // the person taps Continue. A save that fails still shows the help.
  let saveFailed = false;
  try { r?.onNote?.(note); } catch (e) { saveFailed = true; console.warn('workout note', e); }
  const flag = !helpUp && noteSafety(note);
  if (flag) {
    helpUp = true;
    $('#doneShare') && ($('#doneShare').hidden = true);
    $('#doneBody').innerHTML = `${helpCardHTML(flag, { id: 'doneNoteSupport', where: 'phone', text: note })}${saveFailed ? '<p class="muted small" style="margin:0">Your note could not be saved on this phone.</p>' : ''}`;
    $('#doneClose') && ($('#doneClose').textContent = 'Continue');
    $('#done').scrollTop = 0; return;
  }
  helpUp = false;
  $('#done').hidden = true; document.body.classList.remove('no-scroll'); const f = after; after = null; f?.();
}

/** A finished workout may still be summarised this long after its last set [J] (one that ran past midnight). */
export const RECENT_MS = 6 * 36e5;
/**
 * The summary of ONE workout: the one with `workoutId` (js/worklog.js identity), else the latest workout. A workout is
 * its durable id, not its date (journey brief check 08, 19 Dec 2026): a morning and an evening session are two
 * summaries, never one 542-minute session; a session that crossed midnight keeps all its sets. Older sets without an
 * id: today's sets are one workout, as before. Null when that workout is neither from today nor finished in the last
 * RECENT_MS. Earlier workouts (including earlier today) are its history.
 */
export function todaySummary(S, now = Date.now(), { workoutId = null } = {}) {
  const today = dayKey(now), all = (S.sessions || []).filter(s => !s.demo && s.at <= now);
  const ws = workoutsIn(all), fresh = x => !!x && (x.day === today || dayKey(x.end) === today || (!x.id.startsWith('legacy:') && now - x.end < RECENT_MS));
  // A stale identity (an older workout) never hides the one just finished.
  const g = [workoutId && ws.find(x => x.id === workoutId), ws.at(-1)].find(fresh);
  if (!g) return null;
  const mine = new Set(g.sets), sets = g.sets, history = all.filter(s => !mine.has(s) && s.at < g.start);
  const T = rollup(S), workoutsBefore = Math.max(0, T.workouts - 1);
  const w = workoutSummary(sets, history, { lib: ctx?.lib || {}, workoutsBefore });
  const ms = milestones({ workouts: workoutsBefore, kg: T.kg - w.kg }, { workouts: T.workouts, kg: T.kg });
  const sessionsToday = ws.filter(x => x.day === today).length;
  return { ...w, workoutId: g.id.startsWith('legacy:') ? null : g.id, day: g.day, sessionsToday, milestones: ms, workoutsTotal: T.workouts, lifetimeKg: Math.round(T.kg), weekKg: Math.round(T.weeks[Object.keys(T.weeks).sort().pop()]?.kg || 0), monthKg: Math.round(T.months[monthKey(now)]?.kg || 0) };
}

/** Show the screen. then: what happens after "Continue". rate (after a workout): { stretch, onRate, onNote, onStretch }
 *  puts "How was today's workout?", a note for QK and the cool-down on this one screen (Everfit-style, 2026-12-04). */
let rateCtx = null;
/* 27 Dec 2026 (QK: "way too crowded"): the total, a personal best if there is one, then how it went and any joint pain.
   Calories, the object, badges, streak, totals, walking and each muscle wait behind "See everything". Placement only. */
const allOpen = () => { try { return ['qk_doneall', 'qk_unfold', 'qk_openfolds'].some(k => localStorage.getItem(k) === '1'); } catch { return false; } };
export function showDone({ then, replay = false, rate = null, burn = null } = {}) {
  const S = ctx.S, w = todaySummary(S, Date.now(), { workoutId: S.wl?.identity?.workoutId || null });
  if (!w) { then?.(); return false; }
  after = then; last = w; rateCtx = replay ? null : rate;
  helpUp = false; if ($('#doneShare')) $('#doneShare').hidden = false;
  if (!replay) {
    S.workouts ||= [];
    // One row per WORKOUT (19 Dec 2026): keyed by its id; a legacy workout (no id) keeps the one-row-per-day rule.
    const row = { at: Date.now(), day: w.day || dayKey(Date.now()), ...(w.workoutId ? { workoutId: w.workoutId } : {}), kg: w.kg, sets: w.sets, reps: w.reps, prs: w.prs.length, minutes: w.minutes, number: w.number };
    const i = S.workouts.findIndex(x => w.workoutId ? x.workoutId === w.workoutId : (!x.workoutId && x.day === row.day)); if (i >= 0) S.workouts[i] = row; else S.workouts.push(row);
    ctx.persist();
  }
  const u = ctx.unit(), kgTxt = v => `${Math.round(ctx.toUnit(v, u)).toLocaleString()}`;
  let facts = {}; try { facts = ctx.rewardFacts?.() || {}; } catch (e) { console.warn('reward facts', e); }
  const r = buildRewards({ ...facts, name: S.profile?.name, kg: w.kg, number: w.number, prs: w.prs, milestones: w.milestones, weekKg: w.weekKg, monthKg: w.monthKg, lifetimeKg: w.lifetimeKg, workoutsTotal: w.workoutsTotal, recent: replay ? (S.liftSeen || []).slice(0, -3) : S.liftSeen || [] });
  lastR = r;
  if (!replay) { S.liftSeen = r.seen; ctx.persist(); }
  const walk = facts.walk;
  const badges = [...r.badges, ...(walk?.badges || []), ...(walk?.justReached || []).map(j => ({ icon: j.emoji || '🚶', name: j.from ? `Walked ${j.from} → ${j.to}` : `Walked ${j.name}`, why: 'Distance from your steps' }))];
  const big = w.prs.length || badges.length;
  const title = w.milestones.find(m => m.kind === 'workouts')?.text || (w.prs.length ? `${w.prs.length} new personal best${w.prs.length > 1 ? 's' : ''}!` : ['Workout complete', 'Session smashed', 'Done and dusted', 'That\'s the work'][w.number % 4]);
  const medal = p => (p.kind === 'weight' ? '🥇' : p.kind === 'e1rm' ? '💪' : '🔁');
  const cmp = (c, label, kg) => c ? `<div class="done-tot"><span class="e" aria-hidden="true">${c.emoji}</span><span><span class="eyebrow">${label}</span><b>${esc(c.text)}</b><span class="muted small">${kgTxt(kg)} ${u}</span></span></div>` : '';
  const T = r.today;
  $('#doneBody').innerHTML = `
    <span class="eyebrow">Workout #${w.number}${w.minutes ? ` · ${w.minutes} min` : ''}</span>
    <h1 class="display h1 done-title">${esc(title)}</h1>
    ${w.kg > 0 ? `<div class="done-kg"><span class="num" id="doneKg" data-to="${Math.round(ctx.toUnit(w.kg, u))}">0</span><span>${u} lifted ${w.sessionsToday > 1 ? 'this session' : 'today'}</span></div>` : `<div class="done-kg"><span class="num">${w.reps}</span><span>reps ${w.sessionsToday > 1 ? 'this session' : 'today'}</span></div>`}
    ${w.prs.length ? `<div class="done-prs"><span class="eyebrow">Personal bests</span>${w.prs.map(p => `<div class="done-pr"><span class="m">${medal(p)}</span><span><b>${esc(p.name)}</b><br><span class="small">${esc(p.text)}${p.was ? ` (was ${p.was}${p.kind === 'reps' ? '' : ' kg'})` : ''}</span></span></div>`).join('')}</div>` : ''}
    ${rateCtx ? `<div class="done-rate stack">
      <span class="eyebrow">How was today's workout?</span>
      <div class="seg" id="feelSeg">${[['easy', 'Too easy'], ['right', 'Just right'], ['hard', 'Too hard']].map(([v, l]) => `<button type="button" data-feelr="${v}">${l}</button>`).join('')}</div>
      ${rateCtx.joints?.length ? `<details class="fold jf"><summary class="small"><b>Any joint pain?</b> <span class="muted">Optional</span></summary>
        <p class="muted small" style="margin:6px 0">Tap where, on the exercise it happened. Next time the app offers a similar exercise that loads that joint differently. You can always keep the original.</p>
        <div class="jf-rows">${rateCtx.joints.map(j => `<div class="jf-row"><span class="small">${esc(j.name)}</span><div class="jf-areas" role="group" aria-label="Joint pain on ${esc(j.name)}">${AREAS.map(a => `<button type="button" data-jf="${esc(j.id)}" data-area="${a.key}" aria-pressed="false">${a.label}</button>`).join('')}</div></div>`).join('')}</div>
        <p class="muted small jf-note" id="jfNote" role="status" hidden></p></details>` : ''}
      <label class="field"><span class="small">A note for QK <span class="muted">(optional)</span></span><textarea id="doneNote" rows="2" maxlength="500" placeholder="e.g. left shoulder felt tight on bench"></textarea></label>
      ${rateCtx.restAsk ? `<div class="done-restask" id="doneRestAsk"><span class="small"><b>Alert me when rest is over?</b> Handy when the phone is locked between sets.</span>
        <div class="btn-row"><button type="button" class="ghost" data-restask="yes">Yes</button><button type="button" class="linkbtn" data-restask="no">Not now</button></div></div>` : ''}
    </div>` : ''}
    <details class="fold done-all" id="doneAll"${allOpen() ? ' open' : ''}><summary><b>See everything</b></summary><div class="stack">
    <div class="done-burn" id="doneBurn"${burn ? '' : ' hidden'}>${burn ? burnHTML(burn) : ''}</div>
    ${T ? `<div class="done-obj" title="${esc(T.thing.source)}"><span class="e" aria-hidden="true">${T.emoji}</span><p class="done-eq">That's ${esc(T.text)}</p><span class="muted small">${T.count} × ${T.kg.toLocaleString()} kg${T.count === 1 ? '' : ' each'}${T.count * T.kg < w.kg ? ' · and then some' : ''}</span></div>` : ''}
    <div class="done-stats">
      <div><b class="num">${w.sets}</b><span>sets</span></div>
      <div><b class="num">${w.reps}</b><span>reps</span></div>
      ${w.form != null ? `<div><b class="num">${w.form}%</b><span>clean form${w.formCoverage && w.formCoverage.assessed < w.formCoverage.counted ? ` · ${w.formCoverage.assessed} of ${w.formCoverage.counted} reps assessed` : ''}</span></div>` : w.formCoverage && w.formCoverage.counted > 0 ? `<div title="Form % hidden: the camera could not see enough of the reps. That is about the view, not your technique."><b class="num">–</b><span>form · ${w.formCoverage.assessed} of ${w.formCoverage.counted} reps assessed</span></div>` : `<div><b class="num">${w.exercises}</b><span>exercises</span></div>`}
      ${w.change != null && w.change > 0 ? `<div class="up"><b class="num">+${w.change}%</b><span>vs last time</span></div>` : ''}
    </div>
    ${badges.length ? `<div class="done-badges"><span class="eyebrow">Earned today</span><div class="done-badge-row">${badges.map(b => `<div class="done-badge"><span class="e" aria-hidden="true">${b.icon}</span><b>${esc(b.name)}</b><span class="muted small">${esc(b.why)}</span></div>`).join('')}</div></div>` : ''}
    <div class="done-loop">
      ${r.quiet ? '' : `<div class="done-streak"><span class="e" aria-hidden="true">🌱</span><span><b class="num">${r.streak || 1}</b><span class="muted small">${r.streakLabel}</span></span></div>`}
      <div class="done-goal" aria-label="${Math.min(r.week.done, r.week.goal)} of ${r.week.goal} sessions this week"><span class="dots" aria-hidden="true">${Array.from({ length: r.week.goal }, (_, i) => `<i class="${i < r.week.done ? 'on' : ''}"></i>`).join('')}</span><span class="muted small">${r.week.hit ? 'Weekly goal hit ✓' : `${r.week.done} of ${r.week.goal} this week`}</span></div>
    </div>
    ${r.unlocked.length ? `<ul class="done-unlock">${r.unlocked.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${r.month || r.life ? `<div class="done-tots">${cmp(r.month, 'This month', w.monthKg)}${cmp(r.life, 'Lifetime', w.lifetimeKg)}</div>` : ''}
    ${walk ? `<div class="done-walk"><span class="eyebrow">Walking</span><b>${esc(walk.headline)}</b>${walk.nextLine ? `<div class="bar" aria-hidden="true"><i style="width:${walk.progress.pct}%"></i></div><span class="muted small">${esc(walk.nextLine)}</span>` : ''}${walk.lines[0] ? `<span class="muted small">${esc(walk.lines[0])}</span>` : ''}</div>` : ''}
    ${r.next ? `<div class="done-teaser"><span class="eyebrow">Next time</span><b>${esc(r.next.replace(/^Next (up|session): /, ''))}</b></div>` : ''}
    <p class="muted small done-next">This week: ${kgTxt(w.weekKg)} ${u} · lifetime: ${esc(w.lifetimeKg >= 10000 ? fmtKg(w.lifetimeKg) : `${kgTxt(w.lifetimeKg)} ${u}`)}</p>
    ${rateCtx ? `<div class="done-rate stack">
      ${rateCtx.muscles?.length ? `<details class="fold mf"><summary class="small"><b>How did each muscle feel?</b> <span class="muted">Optional</span></summary>
      <p class="muted small" style="margin:6px 0">One tap each. The app adds or takes away a set for that muscle next time.</p>
      <div class="mf-rows" id="mfRows">${rateCtx.muscles.map(m => `<div class="mf-row"><span>${esc(m)}</span><div class="seg">${FEEL.map(f => `<button type="button" data-feelm="${esc(m)}" data-v="${f.v}">${f.label}</button>`).join('')}</div></div>`).join('')}</div></details>` : ''}
      ${rateCtx.onDislike ? '<button type="button" class="linkbtn small" data-dislike aria-pressed="false">It didn\'t feel right for me</button>' : ''}
    </div>` : ''}
    </div></details>
    ${rateCtx?.stretch ? `<button type="button" class="ghost" id="doneStretch">Cool-down stretch · ${esc(rateCtx.stretch)}</button>` : ''}`;
  $('#done').classList.toggle('big', !!big);
  $('#done').hidden = false; document.body.classList.add('no-scroll');
  $('#done').scrollTop = 0;
  if (big) confetti();
  countUp($('#doneKg'));
  ctx.say(r.say, { id: 'done_' + w.number, priority: 'high' });
  try { navigator.vibrate?.(big ? [60, 40, 60, 40, 120] : 80); } catch {}
  return true;
}

function countUp(el) {
  if (!el) return;
  const to = +el.dataset.to, t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900;
  const step = t => { const k = dur ? Math.max(0, Math.min(1, (t - t0) / dur)) : 1, e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = $('#doneConfetti'); box.innerHTML = '';
  const colors = ['var(--z1)', 'var(--z2)', 'var(--z3)', 'var(--good)', 'var(--text-2)'];
  for (let i = 0; i < 60; i++) {
    const p = document.createElement('i');
    p.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-delay:${Math.random() * 0.4}s;animation-duration:${1.6 + Math.random() * 1.2}s;transform:rotate(${Math.random() * 360}deg)`;
    box.appendChild(p);
  }
  setTimeout(() => (box.innerHTML = ''), 3400);
}
async function share() {
  const w = last; if (!w) return;
  const lines = lastR?.share || [`Workout #${w.number} done 💪`, `${w.reps} reps`];
  const text = [...lines, 'Trained with QK'].join('\n');
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); ctx.toast?.('Copied. Paste it anywhere.'); } } catch {}
}

/** Calories for this workout: the number, and where it came from (watch, heart rate or estimate). */
const burnHTML = b => `<span class="e" aria-hidden="true">🔥</span><span><b><span class="num">about ${b.kcal.toLocaleString()}</span> kcal</b><span class="muted small">${esc(b.line)}</span></span>`;
/** A better source arrived after the screen opened (Apple Health answers a moment later). */
export function updateBurn(b) { const el = document.querySelector('#doneBurn'); if (!el || !b) return; el.innerHTML = burnHTML(b); el.hidden = false; }
