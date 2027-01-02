// Mood check-in on screen: the card on Mind (faces, energy, a one-line note), the 7/30-day chart, the patterns card
// (14+ days) and Muhammad's care card after three lowest days in a row; on Home, the evening prompt or the care card.
// Logic in js/mood.js. Crisis numbers come from js/safety.js, never typed here.
import { renderHub } from './mind-hub.js';
import { simple } from './steps.js'; // the simple layout members see (1 Jan 2027)
import { maternalNow } from './lifestage.js';
import { checkinLine } from './cycle-care.js'; // what she taps under "Anything else today?" gets one line back (23 Dec 2026)
import * as MD from './mood.js';
import { crisisLine, NUMBERS } from './safety.js';
import * as BC from './brain-checkin.js';
import { noteSafety, guardedSave } from './urgent-note.js';
import { declined, decline } from './helpnow.js';
import { openAssistant } from './chatui.js'; // one support entry: Talk to Muhammad (journey brief §2 step 10; #chatFab is retired, 20 Dec 2026)

/** What a saved note said about safety, checked on the phone with the same rules as Muhammad's chat (launch brief §07).
 *  The note itself never leaves the phone and nobody is notified: the person is shown help, nothing more.
 *  18 Dec 2026: the check now lives in js/urgent-note.js so every note box shares it (M1); same rules, same answers. */
export { noteSafety };
export const skippedToday = (S, now = Date.now()) => S?.moodSkip === MD.dayKey(now);

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let ctx; // { S, persist, toast }
let range = 7;
let noteFlag = null; // 'crisis' | 'distress' after a saved note that sounds unsafe; cleared on the next note
let noteFlagUid = null; // the account it belongs to: another account signed in on this phone never sees it (18 Dec 2026)

export function initMood(c) {
  ctx = c;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mood]'); if (!b) return;
    const [act, arg] = b.dataset.mood.split(':'), S = ctx.S, now = Date.now();
    if (act === 'set') {
      const first = !MD.todayEntry(S.moodLog, now);
      S.moodLog = MD.logMood(S.moodLog, { mood: +arg }, now); BC.moveIll(S, MD.dayKey(now));
      ctx.persist(); ctx.toast(first ? 'Saved for today. You can change it until midnight.' : 'Updated.');
    } else if (act === 'energy') {
      const cur = MD.todayEntry(S.moodLog, now); if (!cur) return;
      S.moodLog = MD.logMood(S.moodLog, { energy: cur.energy === +arg ? null : +arg }, now); ctx.persist();
    } else if (act === 'note') {
      const inp = b.closest('.mood-card')?.querySelector('.mood-note'); if (!inp || !MD.todayEntry(S.moodLog, now)) return;
      S.moodLog = MD.logMood(S.moodLog, { note: inp.value }, now); const g = guardedSave(inp.value, ctx.persist); noteFlag = g.flag; noteFlagUid = S.ownerUid || 'local';
      if (!g.saved) ctx.toast('The note could not be saved on this phone.'); else if (!noteFlag) ctx.toast(inp.value.trim() ? 'Note saved. It stays on this phone.' : 'Note removed.');
    } else if (act === 'skip') {
      // Skip is "not answered", never "fine": nothing goes into the mood log, and Home won't ask again today.
      S.moodSkip = MD.dayKey(now); ctx.persist(); ctx.toast('Skipped for today. You can still check in any time.');
    } else if (act === 'decline') {
      if (decline(S, arg, true, now)) { ctx.persist(); ctx.toast('Okay. It won\'t be suggested again. Turn it back on in Help now.'); }
    } else if (act === 'unflag') {
      noteFlag = null;
    } else if (act === 'x') {
      const [k, v] = arg.split('='), day = MD.todayEntry(S.moodLog, now)?.day; if (!day) return;
      S.moodLog = BC.setExtra(S.moodLog, day, k, v); ctx.persist(); ctx.onExtras?.();
    } else if (act === 'range') {
      range = +arg === 30 ? 30 : 7;
    } else if (act === 'qk') {
      openAssistant();
    } else if (act === 'help') {
      window.open(`https://${NUMBERS.helplines}`, '_blank', 'noopener');
    } else if (act === 'close') {
      MD.closeCare(S, now); ctx.persist();
    } else if (act === 'open') {
      ctx.go?.('brain');
    }
    renderMood(); renderMoodHome();
  });
}

const faces = (cur, where) => `<div class="mood-faces" role="group" aria-label="How is your mood today?">${MD.MOODS.map(m =>
  `<button type="button" class="mood-face${cur?.mood === m.v ? ' on' : ''}" data-mood="set:${m.v}" aria-pressed="${cur?.mood === m.v}" id="${where}Face${m.v}"><span aria-hidden="true">${m.face}</span><span>${esc(m.word)}</span></button>`).join('')}</div>`;

/* One matching next step after a mood tap (QK, 2026-12-12; ux-benchmark mental health 3.4 #1). An exercise, easy to
   ignore, never advice about a condition. Muhammad's care card keeps priority: when it shows, this does not. */
export const NEXT_STEP = Object.freeze({
  low: { tool: 'breath', line: 'A few minutes of slow breathing is here if you want it.', cta: 'Calm now', attr: 'data-go="calm-now"' },
  mid: { tool: 'ground', line: 'One minute of grounding is here if you want it.', cta: 'Start grounding', attr: 'data-brain="ground"' },
  high: { tool: 'gratitude', line: 'A good day is worth noting: three good things.', cta: 'Three good things', attr: 'data-brain="gratitude"' },
});
// 19 Dec 2026 (journey brief, additional paths): a tool the person declined anywhere in Mind ("Don't suggest this
// again" in Help now, or here) is never offered as the next step. A low day whose breathing was declined gets
// grounding instead (it uses no breathing); with that declined too, nothing is offered. Help now stays on the card.
const FALLBACK = Object.freeze({ low: ['mid'], mid: [], high: [] });
export function nextStepFor(mood, S = null) {
  const k = mood <= 2 ? 'low' : mood === 3 ? 'mid' : 'high';
  return [k, ...FALLBACK[k]].map(x => NEXT_STEP[x]).find(n => !declined(S, n.tool)) || null;
}
function nextStepHTML(mood) {
  const n = nextStepFor(mood, ctx?.S); if (!n) return '';
  return `<div class="mood-next" id="moodNext">${simple() ? '' : `<span class="small">${esc(n.line)}</span>`}<button type="button" class="ghost" id="moodNextBtn" ${n.attr}>${esc(n.cta)}</button>${n.tool !== 'gratitude' ? `<button type="button" class="linkbtn small" data-mood="decline:${n.tool}" id="moodNextOff">Don't suggest this</button>` : ''}</div>`;
}

/** Muhammad's card after three lowest days in a row, or (23 Dec 2026) a sustained stretch of Low or Very low days
 *  (js/mood.js careDue). The second kind is a count of her own check-ins and says so; the coach is sent nothing for it. */
function careCard(st) {
  const linked = !!ctx.S.cloud?.coach && ctx.S.profile?.shareMoodLow === true; // a coach link alone is not consent (QK brief 12 Dec)
  return `<div class="card stack mood-care" id="moodCare" role="region" aria-label="A message from Muhammad">
    <span class="eyebrow">Muhammad</span>
    <b>${st.kind === 'sustained' ? `Low on ${st.low} of the last ${st.logged} days you checked in` : `The last ${st.days} days have felt really low`}</b>
    <p class="small" style="margin:0">Thank you for being honest about it. You don't have to carry this on your own. Talking to someone you trust today, a friend, family or a doctor, is a good next step. QK is here too.</p>
    <p class="small" style="margin:0"><b>If you ever feel unsafe, call now:</b> ${esc(crisisLine('en'))}.</p>
    ${linked && st.kind !== 'sustained' ? '<p class="muted small" style="margin:0">QK can see that your mood has been low for a few days in a row. He never sees your notes.</p>' : ''}
    <div class="btn-row"><button type="button" class="cta" data-mood="qk">Message QK</button><button type="button" class="ghost" data-mood="help">Find a helpline</button><button type="button" class="linkbtn" data-mood="close">Thanks</button></div>
  </div>`;
}

function chart(log, days, now) {
  const s = MD.series(log, days, now), W = 320, H = 110, pad = 6, bw = (W - pad * 2) / days, y = v => H - 14 - (v - 1) * (H - 30) / 4;
  const bars = s.map((d, i) => {
    const x = pad + i * bw + bw * 0.15, w = Math.max(2, bw * 0.7);
    return d.mood ? `<rect x="${x.toFixed(1)}" y="${y(d.mood).toFixed(1)}" width="${w.toFixed(1)}" height="${(H - 14 - y(d.mood) + 4).toFixed(1)}" rx="2" class="mb m${d.mood}"><title>${d.day}: ${MD.MOODS[d.mood - 1].word}</title></rect>`
      : `<circle cx="${(x + w / 2).toFixed(1)}" cy="${H - 12}" r="1.5" class="mb-none"/>`;
  }).join('');
  const lab = days === 7 ? s.map((d, i) => `<text x="${(pad + i * bw + bw / 2).toFixed(1)}" y="${H}" class="mb-lab">${new Date(d.day + 'T12:00').toLocaleDateString('en-GB', { weekday: 'narrow' })}</text>`).join('') : '';
  const a = MD.seriesAverage(s);
  return { svg: `<svg viewBox="0 0 ${W} ${H + 2}" class="mood-chart" role="img" aria-label="Mood over the last ${days} days: ${a.n} days logged${a.avg != null ? `, average ${a.avg} out of 5` : ''}">${bars}${lab}</svg>`, a };
}

const flagNow = () => (noteFlag && noteFlagUid === (ctx.S.ownerUid || 'local') ? noteFlag : null);
function noteSupportHTML(flag) {
  if (!flag) return '';
  return flag === 'crisis'
    ? `<div class="card stack mood-care" id="moodNoteSupport" role="alert"><b>You don't have to go through this alone</b>
        <p class="small" style="margin:0">If you're thinking about hurting yourself or ending your life, please call now: ${esc(crisisLine('en'))}.</p>
        <p class="muted small" style="margin:0">Your note stays on this phone. Nobody has been told.</p>
        <div class="btn-row"><button type="button" class="cta" data-go="help">Help now</button><button type="button" class="linkbtn" data-mood="unflag">Close</button></div></div>`
    : `<div class="card stack" id="moodNoteSupport" role="status"><b>That sounds hard</b>
        <p class="small" style="margin:0">Support is here if you want it, any time.</p>
        <div class="btn-row"><button type="button" class="ghost" data-go="help">I need support</button><button type="button" class="linkbtn" data-mood="unflag">Not now</button></div></div>`;
}

export function renderMood() {
  const el = $('#moodMind'); if (!el || !ctx) return;
  const S = ctx.S, now = Date.now(), cur = MD.todayEntry(S.moodLog, now), st = MD.careDue(S, now), pt = MD.patterns(S, now);
  const logged = (S.moodLog || []).length, c = chart(S.moodLog, range, now);
  // 1 Jan 2027 (QK: scores at the start of every screen). While the care card is due, support leads and the chart waits below the check-in.
  const easy = simple(), moreOpen = !!$('#moodMore')?.open;
  const charts = !logged ? '' : `<div class="card stack" id="moodChartCard">
      <div class="card-head"><b>Your mood</b><div class="seg" role="group" aria-label="Chart range"><button type="button" class="${range === 7 ? 'on' : ''}" data-mood="range:7" aria-pressed="${range === 7}">7 days</button><button type="button" class="${range === 30 ? 'on' : ''}" data-mood="range:30" aria-pressed="${range === 30}">30 days</button></div></div>
      ${c.svg}
      <p class="small muted" style="margin:0" id="moodAvg"${easy && c.a.n ? ' hidden' : ''}>${c.a.n ? `${c.a.n} of ${range} days logged · average ${c.a.avg} out of 5` : `Nothing logged in the last ${range} days yet.`}</p>
      ${!pt && !easy ? `<p class="muted small" style="margin:0">Patterns show here after ${MD.MOOD.patternDays} days of check-ins (${logged} so far).</p>` : ''}
    </div>` + `${pt ? `<div class="card stack" id="moodPatterns">
      <div class="card-head"><b>Patterns</b><span class="muted small">from ${pt.days} days you logged</span></div>
      ${pt.items.length ? pt.items.map(i => `<p class="small" style="margin:0" data-pattern="${i.id}">${esc(i.line)}</p>`).join('') : '<p class="small muted" style="margin:0">Not enough days on each side to compare yet. Keep logging training and your morning sleep.</p>'}
      <p class="muted small" style="margin:0">These are patterns in your own log, not causes. Lots of things affect mood, and they can change as you log more.</p>
    </div>` : ''}`;
  const top = $('#moodTop'); if (top) top.innerHTML = st ? '' : charts;
  el.innerHTML = `${st ? careCard(st) : ''}
    <div class="card stack mood-card" id="moodCard">
      <div class="card-head"><b>How are you feeling?</b><span class="muted small">${cur ? easy ? 'Saved' : 'Saved · change it until midnight' : skippedToday(S, now) ? easy ? 'Skipped' : 'Skipped today · you can still answer' : easy ? '' : 'Optional · one tap'}</span></div>
      ${faces(cur, 'mind')}
      ${!cur ? `<div class="btn-row mood-optout">${skippedToday(S, now) ? '' : '<button type="button" class="linkbtn" data-mood="skip" id="moodSkip">Skip</button>'}<button type="button" class="ghost" data-go="help" id="moodNeedSupport">Help now</button></div>` : ''}
      ${cur ? `<div class="mood-energy" role="group" aria-label="Energy (optional)"><span class="muted small">Energy</span>${MD.ENERGY.map(x => `<button type="button" class="mood-chip${cur.energy === x.v ? ' on' : ''}" data-mood="energy:${x.v}" aria-pressed="${cur.energy === x.v}">${esc(x.word)}</button>`).join('')}</div>
      ${easy ? `<details class="mood-more" id="moodMore"${moreOpen ? ' open' : ''}><summary>Add more</summary>` : ''}<div class="mood-note-row"><input type="text" class="mood-note" id="moodNote" maxlength="${MD.MOOD.noteMax}" placeholder="One line about today (optional)" aria-label="Note about today (optional)" value="${esc(cur.note || '')}"><button type="button" class="ghost" data-mood="note">Save</button></div>
      <p class="muted small" style="margin:0">Your note stays on this phone.</p>${BC.extrasHTML(cur, ctx.extras?.() || {})}${easy ? '</details>' : ''}${(l => (l ? `<p class="muted small" style="margin:0" id="moodCareLine">${esc(l)}</p>` : ''))(checkinLine(cur.x, { female: S.profile?.sex === 'female', paused: maternalNow(S) }))}` : ''}
      ${cur && !st && !flagNow() ? nextStepHTML(cur.mood) : ''}
    </div>
    ${noteSupportHTML(flagNow())}
    ${!logged && !easy ? '<p class="muted small" style="margin:0 4px" id="moodChartEmpty">Your mood chart and patterns start after your first check-in.</p>' : ''}${st || !top ? charts : ''}`;
  renderHub(S);
}

/** Home: Muhammad's care card when due; otherwise, in the evening, the one-tap check-in if today isn't logged. */
export function renderMoodHome() {
  const el = $('#moodHome'); if (!el || !ctx) return;
  const S = ctx.S, now = Date.now(), st = MD.careDue(S, now);
  if (st) { el.hidden = false; el.innerHTML = careCard(st).replace('id="moodCare"', 'id="moodCareHome"'); return; }
  const cur = MD.todayEntry(S.moodLog, now), justSet = cur && now - (cur.edited || cur.at) < 10 * 60e3 && el.dataset.shown === MD.dayKey(now);
  if ((!MD.eveningDue(S, now) || skippedToday(S, now)) && !justSet) { el.hidden = true; el.innerHTML = ''; return; } // a skip means no second ask today
  el.hidden = false; el.dataset.shown = MD.dayKey(now);
  el.innerHTML = cur
    ? `<div class="card stack mood-card"><span class="eyebrow">Mood</span><b>Saved: ${esc(MD.MOODS[cur.mood - 1].word)}</b><span class="muted small">Add energy or a note, and see your week, on Mind.</span><button type="button" class="ghost" data-mood="open">Open Mind</button></div>`
    : `<div class="card stack mood-card"><span class="eyebrow">Evening check-in</span><b>How was your mood today?</b>${faces(null, 'home')}</div>`;
}
