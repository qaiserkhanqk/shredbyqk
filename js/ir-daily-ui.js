// Injury & Recovery brief §01 and §03 (QK, 25 Dec 2026), care helper: draws the one daily card and its sheets.
// Called once by js/app.js after renderRehabDashboard has filled #rehabActive and js/rehab-now-ui.js has placed the
// hold notice (mountDaily). It is not a second dashboard: it re-heads the "Today's session" card the dashboard already
// drew (same ids: #rehabSession, #rsStart, #rsWeek, #rsList), or, when no session is offered, adds one card that names
// the single next step. All rules are in js/ir-daily.js and js/ir-care.js; this file only moves and adds DOM, and
// saves through the functions it is given. Browser test: tests/ir-daily-ui.cjs.
import { permit } from './ir-permit.js';
import { T, fmt } from './ir-text.js';
import { UR } from './ur-cards-dict.js';
import { dailyCard, whyPlan } from './ir-daily.js';
import * as CARE from './ir-care.js';
import * as LOAD from './ir-load.js';
import { openEpisodes } from './ir-episodes.js';
import { flagAdvice, pauseForFlag } from './rehab.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const html = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };
let LANG = 'en';
/** Text for a key, in the member's language, with its values filled in. A line with no Urdu yet shows in English. */
export const tr = (key, ...a) => { const en = T[key] ?? key; return fmt(LANG === 'ur' ? (UR[en] ?? en) : en, ...a); };
const trText = s => (LANG === 'ur' ? (UR[s] ?? s) : s); // catalogue text the app already had (phase names, advice)
const dirAttr = () => (LANG === 'ur' ? ' dir="rtl" lang="ur"' : '');
const cap = s => (LANG === 'ur' ? s : s.charAt(0).toUpperCase() + s.slice(1));

/* ---------- Answer chips: nothing is selected until the member taps ---------- */
const chips = (name, opts, { multi = false } = {}) => `<div class="ir-chips" role="group" data-chips="${name}"${multi ? ' data-multi="1"' : ''}>${opts.map(([v, l]) => `<button type="button" class="ir-chip" data-v="${esc(v)}" aria-pressed="false">${esc(l)}</button>`).join('')}</div>`;
function bindChips(root) {
  root.querySelectorAll('[data-chips]').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('.ir-chip'); if (!b) return;
    if (g.dataset.multi) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    else g.querySelectorAll('.ir-chip').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    const inp = g.dataset.input && root.querySelector('#' + g.dataset.input); if (inp) inp.value = b.dataset.v;
    g.dispatchEvent(new CustomEvent('ir:pick', { bubbles: true }));
  }));
}
const chosen = (root, name) => root.querySelector(`[data-chips="${name}"] .ir-chip[aria-pressed="true"]`)?.dataset.v ?? null;
const chosenAll = (root, name) => [...root.querySelectorAll(`[data-chips="${name}"] .ir-chip[aria-pressed="true"]`)].map(b => b.dataset.v);
const yn = v => (v === 'yes' ? true : v === 'no' ? false : null);

/* ---------- The 0-10 picker used by the session and morning check-ins (no preselected answer) ---------- */
/** Same element id as the slider it replaces (#pd, #pa, #pm), so the saving code reads `+$('#pd').value` as before. */
export function pick(id, label) {
  return `<div class="field ir-pick" data-no-ur${dirAttr()}><span id="${id}l">${esc(trText(label))}</span><input type="hidden" id="${id}" value="">
    <div class="ir-chips ir-nums" role="group" aria-labelledby="${id}l" data-chips="${id}" data-input="${id}">${Array.from({ length: 11 }, (_, n) => `<button type="button" class="ir-chip" data-v="${n}" aria-pressed="false" aria-label="${n}">${n}</button>`).join('')}</div></div>`;
}
/** Wire the pickers inside `root` and hold `saveBtn` back (aria-disabled, with a hint) until each has an answer. */
export function bindPicks(root, ids, saveBtn) {
  bindChips(root);
  const hint = html(`<p class="muted small ir-hint" id="irPickHint" role="status" data-no-ur${dirAttr()}>${esc(tr('ckPick'))}</p>`);
  saveBtn.before(hint);
  const sync = () => { const ok = ids.every(id => root.querySelector('#' + id)?.value !== ''); saveBtn.setAttribute('aria-disabled', ok ? 'false' : 'true'); saveBtn.setAttribute('aria-describedby', 'irPickHint'); hint.hidden = ok; return ok; };
  ids.forEach(id => root.querySelector(`[data-chips="${id}"]`)?.addEventListener('ir:pick', sync)); sync();
}
/** True (and the hint flashes) while any picker has no answer. The save handler asks this first. */
export function unpicked(root, ids) {
  const missing = ids.some(id => root.querySelector('#' + id)?.value === '');
  if (missing) { const h = root.querySelector('#irPickHint'); if (h) { h.hidden = false; h.classList.add('ir-flash'); setTimeout(() => h.classList.remove('ir-flash'), 1200); } }
  return missing;
}

/* ---------- The card ---------- */
function headLines(m) {
  const where = [];
  if (m.place.area) { const a = tr(m.place.area); where.push(m.place.side === 'left' ? tr('placeL', a) : m.place.side === 'right' ? tr('placeR', a) : cap(a)); }
  if (m.phase) { where.push(trText(m.phase.name)); where.push(tr('phaseOf', m.phase.index, m.phase.count)); }
  const size = [];
  if (m.size.n) {
    size.push(m.size.n === 1 ? tr('sizeEx1') : tr('sizeEx', m.size.n));
    if (m.size.minutes) size.push(tr('sizeMin', m.size.minutes));
    const eq = m.size.equipment; size.push(!eq.length ? tr('noEquip') : eq.length <= 2 ? eq.map(k => tr(k)).join(', ') : tr('equipMore', tr(eq[0]), eq.length - 1));
  }
  return { where: where.join(' · '), size: size.join(' · ') };
}
const linksHtml = () => `<div class="ir-links"><button type="button" class="linkbtn" id="irChanged">${esc(tr('changed'))}</button><button type="button" class="linkbtn" id="irWhy">${esc(tr('why'))}</button></div>
  <button type="button" class="linkbtn ir-help" id="irHelp">${esc(tr('stopHelp'))}</button>`;

/**
 * ctx: everything js/ir-daily.js dailyCard takes, plus
 *   lang, openSheet(html), closeSheet(), persist(), rerender(), toast(text), safety() (repeat the safety check),
 *   stop() (the existing "Stop: something feels wrong" sheet), unmet: [labels], multi: boolean (irEpisodes switch).
 * Returns the card's model (for tests), or null when there is no programme.
 */
export function mountDaily(root, ctx = {}) {
  LANG = ctx.lang === 'ur' ? 'ur' : 'en';
  const m = dailyCard(ctx); if (!root || !m) return null;
  const p = ctx.S.rehab.active, h = headLines(m);
  const goalHtml = m.goal ? `<span class="ir-goal" id="irGoal">${esc(tr('goalIs', m.goal.text))}</span>` : `<button type="button" class="linkbtn ir-goal" id="irGoalSet">${esc(tr('goalSet'))}</button>`;
  const head = `<span class="eyebrow" id="irTitle" role="heading" aria-level="2">${esc(tr('title'))}</span>
    ${h.where ? `<b class="ir-where" id="irWhere">${esc(h.where)}</b>` : ''}${goalHtml}`;
  let card = root.querySelector('#rehabSession');
  const startBtn = card?.querySelector('#rsStart');
  // A prompt the dashboard already drew for this state is moved into the card and stays the same element (same id,
  // same handler), so there is one of it on the page and it is the card's main action.
  const own = m.state === 'first-test' ? root.querySelector('#testFirstCard') : m.state === 'morning' ? root.querySelector('#morningBtn') : m.state === 'weekly' ? root.querySelector('#reassessBtn') : null;
  const alertish = m.state === 'urgent' || m.state === 'paused' || m.state === 'held';
  const title = m.state === 'urgent' ? tr('sUrgentTitle') : m.state === 'paused' ? tr('sPausedTitle') : null;
  const stateHtml = `${title ? `<b class="ir-state" id="irStateTitle">${esc(title)}</b>` : ''}${m.line ? `<span class="${alertish ? '' : 'muted '}small" id="irLine">${esc(tr(m.line))}</span>` : ''}`;
  const mainHtml = own || m.main.kind === 'start' ? '' : `<button type="button" class="${m.state === 'urgent' ? 'stop' : m.state === 'resting' ? 'ghost full' : 'cta'} ir-main" id="irMain" data-kind="${m.main.kind}" data-no-ur>${esc(tr(m.main.key))}</button>`;
  if (card) {
    // A session is offered: re-head the card the dashboard drew. Its Start button, week line and list link are the
    // same elements as before. When a quick answer comes first, that prompt leads and Start steps back to an outline.
    card.querySelectorAll(':scope > .eyebrow, :scope > b').forEach(x => x.remove());
    card.prepend(html(`<div class="stack ir-head" data-no-ur${dirAttr()}>${head}<span class="muted small ir-size" id="irSize">${esc(h.size)}</span>${m.limit != null ? `<span class="muted small" id="irLimit">${esc(tr('limit', m.limit))}</span>` : ''}${m.state === 'ordinary' ? '' : stateHtml}</div>`));
    const slot = html('<div class="ir-own"></div>'); card.querySelector('.ir-head').after(slot);
    if (own) { own.classList.add('ir-adopted'); slot.append(own); }
    if (startBtn) { startBtn.textContent = tr('start'); startBtn.setAttribute('data-no-ur', ''); startBtn.classList.add('ir-main'); if (m.state !== 'ordinary') { startBtn.classList.remove('cta'); startBtn.classList.add('ghost', 'full'); } }
    if (mainHtml && !startBtn) slot.after(html(mainHtml));
    card.append(html(`<div class="stack ir-foot" data-no-ur${dirAttr()}>${linksHtml()}</div>`));
  } else {
    // No session to start: one card that names the single next step.
    const fallback = m.main.kind === 'start' ? `<button type="button" class="cta ir-main" id="irMain" data-kind="help" data-no-ur>${esc(tr('sNoneBtn'))}</button>` : mainHtml;
    card = html(`<div class="card stack ir-daily" id="irDaily"><div class="stack ir-head" data-no-ur${dirAttr()}>${head}${stateHtml}</div>
      <div class="ir-own"></div>${fallback}<div class="stack ir-foot" data-no-ur${dirAttr()}>${linksHtml()}</div></div>`);
    if (own) { own.classList.add('ir-adopted'); card.querySelector('.ir-own').append(own); }
  }
  card.classList.add('ir-daily'); card.dataset.irDaily = '1'; card.dataset.state = m.state; card.setAttribute('aria-labelledby', 'irTitle'); card.setAttribute('role', 'region');
  // Place: straight after the hold notice when one leads (js/rehab-now-ui.js put it first), otherwise first.
  const lead = root.dataset.hold ? root.firstElementChild : null;
  if (lead && lead !== card) lead.after(card); else root.prepend(card);
  if (LANG === 'ur') { const w = card.querySelector('#rsWeek'), l = card.querySelector('#rsList'); if (w && m.week) { w.textContent = tr('weekOf', m.week.done, m.week.want); w.dir = 'rtl'; } if (l) l.textContent = tr('seeAll', m.size.n); }
  if (ctx.multi) { const others = openEpisodes(ctx.S).filter(e => !e.primary); if (others.length) card.querySelector('.ir-head').append(html(`<span class="muted small" id="irOther">${esc(tr('epOther', others.map(e => e.name || e.cond).join(', ')))}</span>`)); }

  const q = s => card.querySelector(s), holdText = m.hold ? [m.hold.title, m.hold.text].filter(Boolean).join('. ') : '';
  const main = q('#irMain');
  if (main) main.onclick = () => (m.main.kind === 'progress' ? (root.querySelector('#rhAdherence') || root.querySelector('#progCards') || root.querySelector('.patient-file'))?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) : openHelp(ctx, m, holdText));
  q('#irChanged').onclick = () => openChanged(ctx, m, holdText);
  q('#irWhy').onclick = () => openWhy(ctx, holdText);
  q('#irHelp').onclick = () => openHelp(ctx, m, holdText);
  q('#irGoalSet') && (q('#irGoalSet').onclick = () => openGoal(ctx));
  mountPreTest(root, ctx);
  return m;
}

/* ---------- Sheets ---------- */
const sheet = (ctx, title, body, lead = '') => { ctx.openSheet(`<div class="stack ir-sheet" data-no-ur${dirAttr()}><h2 class="display h2" id="rsheetTitle" style="font-size:1.3rem">${esc(title)}</h2>${lead ? `<p class="muted small" style="margin:0">${esc(lead)}</p>` : ''}${body}</div>`); const el = document.querySelector('#rsheetBody .ir-sheet'); bindChips(el); return el; };
const need = el => { const h = el.querySelector('.ir-need'); if (h) { h.hidden = false; h.classList.add('ir-flash'); setTimeout(() => h.classList.remove('ir-flash'), 1200); } };
const needHtml = key => `<p class="small ir-need" role="alert" hidden>${esc(tr(key))}</p>`;
const done = (ctx, key, ...a) => { ctx.persist(); ctx.closeSheet(); ctx.rerender(); ctx.toast(tr(key, ...a)); };

function openWhy(ctx, holdText) {
  const lines = whyPlan({ ...ctx, holdText });
  const li = lines.map(([k, ...a]) => {
    if (k === 'whyNext') return `<li>${esc(tr('whyNext'))}<ul>${a.map(x => `<li>${esc(trText(x))}</li>`).join('')}</ul></li>`;
    if (k === 'whyUnknown') return `<li>${esc(tr('whyUnknown', tr(a[0])))}</li>`;
    if (k === 'whyPhase') return `<li>${esc(tr('whyPhase', a[0], a[1], trText(a[2])))}</li>`;
    if (k === 'whyHold') return `<li>${esc(tr('whyHold', trText(a[0])))}</li>`;
    return `<li>${esc(tr(k, ...a))}</li>`; }).join('');
  const el = sheet(ctx, tr('whyTitle'), `<ul class="ir-why small" id="irWhyList">${li}</ul><button type="button" class="ghost full" id="irClose">${esc(tr('hpClose'))}</button>`);
  el.querySelector('#irClose').onclick = ctx.closeSheet;
}

function openHelp(ctx, m, holdText) {
  const p = ctx.S.rehab.active, level = m.hold?.level === 'emergency' ? 'emergency' : m.state === 'urgent' ? 'urgent' : null;
  const a = level ? flagAdvice(level) : null, em = flagAdvice('emergency');
  const el = sheet(ctx, tr('hpTitle'), `
    ${holdText ? `<div class="alert ${level === 'emergency' ? 'emergency' : 'urgent'}" id="irHold"><span class="small">${esc(trText(holdText))}</span></div>` : ''}
    ${a ? `<div class="alert ${level}" id="irAdvice"><b>${esc(trText(a.title))}</b><span class="small">${esc(trText(a.text))}</span>${a.number ? `<span class="emergency-num">${esc(a.number)}</span><span class="small">${esc(trText(a.numberNote || ''))}</span>` : ''}</div>` : ''}
    ${!p.paused && m.showStart ? `<button type="button" class="stop" id="irStop">${esc(tr('hpStop'))}</button><span class="muted small">${esc(tr('hpStopSub'))}</span>` : ''}
    <button type="button" class="ghost full" id="irSafety">${esc(tr('hpSafety'))}</button>
    ${level === 'emergency' ? '' : `<details class="ir-em"><summary class="small">${esc(trText(em.title))}</summary><p class="small" id="irEmText">${esc(trText(em.text))}</p>${em.number ? `<span class="emergency-num">${esc(em.number)}</span>` : ''}</details>`}
    <p class="muted small" id="irUnmon">${esc(tr('unmonitored'))}</p>
    <button type="button" class="ghost full" id="irClose">${esc(tr('hpClose'))}</button>`);
  el.querySelector('#irStop') && (el.querySelector('#irStop').onclick = () => { ctx.closeSheet(); ctx.stop(); });
  el.querySelector('#irSafety').onclick = () => { ctx.closeSheet(); ctx.safety(); };
  el.querySelector('#irClose').onclick = ctx.closeSheet;
}

function openChanged(ctx, m, holdText) {
  const c = ctx.cond, rheum = ['raExercise', 'axspa'].includes(c.id) || !!c.rheum;
  const row = (id, key, sub) => `<button type="button" class="ir-row" id="${id}"><b>${esc(tr(key))}</b>${sub ? `<span class="muted small">${esc(tr(sub))}</span>` : ''}</button>`;
  const el = sheet(ctx, tr('chTitle'), `${row('chSymptom', 'chSymptom', 'chSymptomSub')}${row('chMissed', 'chMissed', 'chMissedSub')}${row('chGoal', 'chGoal', 'chGoalSub')}
    ${row('chSport', 'chSport', 'chSportSub')}${row('chWork', 'chWork')}${row('chFeel', 'chFeel', 'chFeelSub')}${rheum ? row('chRheum', 'chRheum') : ''}${row('chHelp', 'chHelp')}`, tr('chLead'));
  const on = (id, fn) => { const b = el.querySelector('#' + id); if (b) b.onclick = fn; };
  on('chSymptom', () => { ctx.closeSheet(); ctx.safety(); });
  on('chMissed', () => openMissed(ctx)); on('chGoal', () => openGoal(ctx)); on('chSport', () => openSport(ctx));
  on('chWork', () => openWork(ctx)); on('chFeel', () => openFeel(ctx)); on('chRheum', () => openRheum(ctx)); on('chHelp', () => openHelp(ctx, m, holdText));
}

function openMissed(ctx) {
  const p = ctx.S.rehab.active, opts = [['time', tr('missTime')], ['equipment', tr('missEquip')], ['unsure', tr('missUnsure')], ['symptoms', tr('missSymptoms')], ['other', tr('missOther')]];
  const el = sheet(ctx, tr('missTitle'), `${chips('missed', opts)}<p class="small" id="irMissOut" role="status" hidden></p><button type="button" class="ghost full" id="irSkip">${esc(tr('missSkip'))}</button>`, tr('missOptional'));
  el.querySelector('#irSkip').onclick = () => { CARE.recordMissed(p, null); done(ctx, 'missSaved'); };
  el.addEventListener('ir:pick', () => {
    const reason = chosen(el, 'missed'); CARE.recordMissed(p, reason); ctx.persist();
    const next = CARE.missedNext(p, reason, { cond: ctx.cond });
    if (next.next === 'safety-check') { ctx.toast(tr('missSymptomsGo')); ctx.closeSheet(); ctx.safety(); return; }
    const line = next.next === 'short' ? tr('missTimeYes', next.short.exercises.map(([id, d]) => `${id} ${d}`).join(', ')) : next.next === 'no-short' ? tr('missTimeNo') : next.next === 'no-swap' ? tr('missEquipNo') : next.next === 'how-to' ? tr('missUnsureTip') : tr('missSaved');
    const out = el.querySelector('#irMissOut'); out.textContent = `${line} ${next.next === 'noted' ? '' : tr('missSaved')}`.trim(); out.hidden = false;
    el.querySelectorAll('.ir-chip').forEach(b => { b.disabled = true; });
    const skip = el.querySelector('#irSkip'); skip.textContent = tr('hpClose'); skip.onclick = () => { ctx.closeSheet(); ctx.rerender(); };
  }, { once: true });
}

function openGoal(ctx) {
  const p = ctx.S.rehab.active;
  const el = sheet(ctx, tr('goalTitle'), `<label class="field"><span class="sr-only">${esc(tr('goalTitle'))}</span><input type="text" id="irGoalIn" maxlength="${CARE.GOAL_MAX}" autocomplete="off" placeholder=""></label>${needHtml('goalEmpty')}<button type="button" class="cta" id="irSave">${esc(tr('goalSave'))}</button>`, tr('goalHint'));
  el.querySelector('#irSave').onclick = () => { const r = CARE.setGoal(p, el.querySelector('#irGoalIn').value); if (!r.ok) return need(el); done(ctx, 'goalSaved'); };
}

function openSport(ctx) {
  const S = ctx.S, p = S.rehab.active, n = (id, key, max) => `<label class="field ir-num"><span>${esc(tr(key))}</span><input type="number" inputmode="numeric" min="0" max="${max}" id="${id}"></label>`;
  const ynOpts = [['yes', tr('spYes')], ['no', tr('spNo')]];
  const el = sheet(ctx, tr('spTitle'), `
    <span class="small">${esc(tr('spSport'))}</span>${chips('sport', [['cricket', tr('spCricket')], ['other', tr('spAnother')]])}
    <label class="field" id="irSpNameRow" hidden><span>${esc(tr('spName'))}</span><input type="text" id="irSpName" maxlength="40" autocomplete="off"></label>
    <span class="small">${esc(tr('spKind'))}</span>${chips('kind', [['nets', tr('spNets')], ['match', tr('spMatch')], ['training', tr('spTraining')], ['other', tr('spOther')]])}
    ${n('irSpMin', 'spMinutes', 600)}
    <span class="small">${esc(tr('spIntensity'))}</span>${chips('intensity', [['easy', tr('spEasy')], ['moderate', tr('spModerate')], ['hard', tr('spHard')]])}
    <div class="stack" id="irCricket" hidden>
      <span class="small">${esc(tr('spRole'))}</span>${chips('role', [['batter', tr('roleBatter')], ['pace-bowler', tr('rolePace')], ['spin-bowler', tr('roleSpin')], ['all-rounder', tr('roleAll')], ['wicketkeeper', tr('roleKeeper')]])}
      <span class="small">${esc(tr('spBowler'))}</span>${chips('bowled', ynOpts)}
      <div class="stack" id="irBowl" hidden><span class="small">${esc(tr('spRunUp'))}</span>${chips('runUp', [['short', tr('spRunShort')], ['full', tr('spRunFull')]])}
        ${n('irSpDel', 'spDeliveries', 600)}${n('irSpSpells', 'spSpells', 30)}${n('irSpBalls', 'spBalls', 120)}${n('irSpRest', 'spRest', 60)}</div></div>
    <span class="small">${esc(tr('spConcussion'))}</span>${chips('head', ynOpts)}
    <div class="alert urgent" id="irHeadGo" role="alert" hidden><span class="small">${esc(tr('spConcussionGo'))}</span></div>
    <p class="muted small">${esc(tr('spNote'))}</p>${needHtml('spNeed')}
    <button type="button" class="cta" id="irSave">${esc(tr('spSave'))}</button>`);
  el.addEventListener('ir:pick', () => { const sp = chosen(el, 'sport'); el.querySelector('#irSpNameRow').hidden = sp !== 'other'; el.querySelector('#irCricket').hidden = sp !== 'cricket'; el.querySelector('#irBowl').hidden = chosen(el, 'bowled') !== 'yes'; el.querySelector('#irHeadGo').hidden = chosen(el, 'head') !== 'yes'; });
  const num = id => { const v = el.querySelector('#' + id).value; return v === '' ? null : +v; };
  el.querySelector('#irSave').onclick = () => {
    const sp = chosen(el, 'sport'), sport = sp === 'cricket' ? 'cricket' : sp === 'other' ? el.querySelector('#irSpName').value : '';
    const r = LOAD.addExternal(S, { sport, kind: chosen(el, 'kind'), minutes: num('irSpMin'), intensity: chosen(el, 'intensity'),
      cricket: { role: chosen(el, 'role'), bowled: yn(chosen(el, 'bowled')), runUp: chosen(el, 'runUp'), deliveries: num('irSpDel'), spells: num('irSpSpells'), ballsPerSpell: num('irSpBalls'), restDays: num('irSpRest') } },
    { episode: p.episodeId || null });
    if (!r.ok) return need(el);
    if (chosen(el, 'head') === 'yes') {
      // A knock to the head: the medical route, through the same pause every other warning sign uses. No same-day return.
      LOAD.reportHeadKnock(S); if (!p.paused) pauseForFlag(p, 'urgent', [{ q: T.spConcussion }], 'Sport report');
      ctx.persist(); ctx.closeSheet(); ctx.rerender(); ctx.toast(tr('spConcussionGo')); return;
    }
    done(ctx, 'spSaved');
  };
}

function openWork(ctx) {
  const p = ctx.S.rehab.active, key = { sitting: 'wkSitting', standing: 'wkStanding', lifting: 'wkLifting', shifts: 'wkShifts', driving: 'wkDriving', manual: 'wkManual' };
  const el = sheet(ctx, tr('wkTitle'), `${chips('work', CARE.WORK_DUTIES.map(d => [d, tr(key[d])]), { multi: true })}<p class="muted small">${esc(tr('wkNote'))}</p><button type="button" class="cta" id="irSave">${esc(tr('wkSave'))}</button>`, tr('wkLead'));
  el.querySelector('#irSave').onclick = () => { CARE.setWork(p, chosenAll(el, 'work')); done(ctx, 'wkSaved'); };
}

function openFeel(ctx) {
  const p = ctx.S.rehab.active;
  const el = sheet(ctx, tr('cfTitle'), `<span class="small">${esc(tr('cfConfidence'))}</span>${chips('conf', [['low', tr('cfLow')], ['some', tr('cfSome')], ['most', tr('cfMost')], ['full', tr('cfFull')]])}
    <span class="small">${esc(tr('cfPressure'))}</span>${chips('press', [['no', tr('cfNo')], ['a-bit', tr('cfABit')], ['a-lot', tr('cfALot')]])}
    <p class="muted small">${esc(tr('cfPressureNote'))}</p>${needHtml('anyFirst')}<button type="button" class="cta" id="irSave">${esc(tr('cfSave'))}</button>`, tr('cfLead'));
  el.querySelector('#irSave').onclick = () => { const r = CARE.setFeeling(p, { confidence: chosen(el, 'conf'), pressure: chosen(el, 'press') }); if (!r.ok) return need(el); done(ctx, 'cfSaved'); };
}

function openRheum(ctx) {
  const p = ctx.S.rehab.active, three = [['yes', tr('rhYes')], ['no', tr('rhNo')]];
  const el = sheet(ctx, tr('rhTitle'), `<div class="field ir-pick"><span id="irFatl">${esc(tr('rhFatigue'))}</span><input type="hidden" id="irFat" value="">
      <div class="ir-chips ir-nums" role="group" aria-labelledby="irFatl" data-chips="irFat" data-input="irFat">${Array.from({ length: 11 }, (_, n) => `<button type="button" class="ir-chip" data-v="${n}" aria-pressed="false">${n}</button>`).join('')}</div></div>
    <span class="small">${esc(tr('rhStiff'))}</span>${chips('stiff', [['none', tr('rhNone')], ['under30', tr('rhUnder30')], ['30to60', tr('rh30to60')], ['over60', tr('rhOver60')]])}
    <span class="small">${esc(tr('rhFlare'))}</span>${chips('flare', three)}
    <span class="small">${esc(tr('rhHot'))}</span>${chips('hot', [...three, ['unsure', tr('rhUnsure')]])}
    <p class="muted small">${esc(tr('rhMedNote'))}</p>${needHtml('anyFirst')}<button type="button" class="cta" id="irSave">${esc(tr('rhSave'))}</button>`);
  el.querySelector('#irSave').onclick = () => {
    const fat = el.querySelector('#irFat').value, hot = chosen(el, 'hot'), flare = chosen(el, 'flare'), stiff = chosen(el, 'stiff');
    if (fat === '' && !hot && !flare && !stiff) return need(el);
    const r = CARE.recordRheum(p, { fatigue: fat === '' ? null : +fat, stiffness: stiff, flare: yn(flare), hotJoint: hot === 'unsure' ? 'unsure' : yn(hot) });
    if (r.route === 'urgent') { if (!p.paused) pauseForFlag(p, 'urgent', [{ q: CARE.HOT_JOINT_Q }], 'Flare report'); ctx.persist(); ctx.closeSheet(); ctx.rerender(); ctx.toast(tr('rhHotGo')); return; }
    done(ctx, 'rhSaved');
  };
}

/* ---------- Before a balance, hop or single-leg test ---------- */
function mountPreTest(root, ctx) {
  if (root._irPre) root.removeEventListener('click', root._irPre, true);
  const passed = new Set();
  root._irPre = e => {
    const b = e.target.closest?.('[data-strength], [data-romtest]'); if (!b || !root.contains(b)) return;
    const id = b.dataset.strength || b.dataset.romtest; if (!CARE.needsPreTest(id) || passed.has(id)) return;
    e.stopPropagation(); e.preventDefault();
    const o = [['yes', tr('ptYes')], ['no', tr('ptNo')]];
    const el = sheet(ctx, tr('ptTitle'), `<span class="small">${esc(tr('ptSpace'))}</span>${chips('space', o)}<span class="small">${esc(tr('ptSupport'))}</span>${chips('support', o)}
      <span class="small">${esc(tr('ptFall'))}</span>${chips('unsteady', o)}<span class="small">${esc(tr('ptAlone'))}</span>${chips('nearby', o)}
      ${needHtml('ptAnswer')}<div class="alert assess" id="irDefer" role="alert" hidden><span class="small">${esc(tr('ptDefer'))}</span></div>
      <button type="button" class="cta" id="irSave">${esc(tr('ptGo'))}</button><button type="button" class="ghost full" id="irClose">${esc(tr('hpClose'))}</button>`);
    el.querySelector('#irClose').onclick = ctx.closeSheet;
    el.querySelector('#irSave').onclick = () => {
      const ans = { space: yn(chosen(el, 'space')), support: yn(chosen(el, 'support')), unsteady: yn(chosen(el, 'unsteady')), nearby: yn(chosen(el, 'nearby')) };
      if (CARE.preTestCheck(ans).why === 'unanswered') return need(el);
      const r = CARE.recordPreTest(ctx.S.rehab.active, id, ans);
      ctx.persist();
      if (!r.ok) { el.querySelector('#irDefer').hidden = false; el.querySelector('#irSave').hidden = true; return; }
      passed.add(id); ctx.closeSheet(); b.click();
    };
  };
  root.addEventListener('click', root._irPre, true);
}

/** js/app.js asks this where it builds the exercise list. Off (the default) returns the list untouched. */
export const permitList = (list, plan, cond, on) => (on ? permit(list, { plan, cond }).list : list);
