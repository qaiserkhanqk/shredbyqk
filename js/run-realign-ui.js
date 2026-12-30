// The one card for js/run-realign.js, drawn the same on the running plan (js/run-ui.js) and the hybrid week
// (js/hybrid-ui.js). `at` says which screen drew it ('run' | 'hy'), so only that screen answers the tap.
import * as RR from './run-realign.js';
import { somethingChanged } from './barrier.js';
import { SAFETY_ITEMS, answerSafety, picksOf } from './exercise-safety.js';
import { todayKey } from './opportunity.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const btn = (at, act, label, cls = 'ghost', extra = '') => `<button type="button" class="${cls}" data-rr="${act}" data-rrat="${at}"${extra} style="min-height:44px">${esc(label)}</button>`;
// The doctor sentence of js/barrier.js's line, on its own (29 Dec 2026: fewer words). The button below it says "what hurts". If that line ever loses it, the whole line shows.
const unwellLine = S => { try { const l = somethingChanged(S, 'unwell').rec.line, i = l.indexOf('If it\'s sharp'); return i < 0 ? l : l.slice(i).replace('If it\'s sharp', 'If pain is sharp'); } catch { return 'If you feel unwell, rest today and see a doctor.'; } };
const hurts = at => btn(at, 'hurts', 'Tell the app what hurts', 'linkbtn');

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], dm = k => `${+k.slice(8)} ${MON[+k.slice(5, 7) - 1]}`;
/** The two warning signs asked before anything else, in the app's own words (js/exercise-safety.js). */
const SIGNS = SAFETY_ITEMS.filter(i => ['exertional', 'fever'].includes(i.id));
/** The holiday already set for the gym (Me → Travel) fills in the end date, so it is not typed twice. */
const travelEnd = (S, today) => { const u = +S?.profile?.travel?.until; const k = u > 0 ? todayKey(u) : ''; return k > today ? k : ''; };

/**
 * o: RR.realignNow's answer (or null). ask: draw the two plan buttons, "Not feeling 100%?" and "Going on holiday?".
 * They stay in view beside an answer already given, except while one of them is being answered or the runs are resting.
 */
export function realignHtml(S, o, at, { ask = true, today = todayKey() } = {}) {
  const box = (title, body) => `<div class="run-sess stack" data-realign="${o.kind}" role="group" aria-label="${esc(title)}" style="gap:8px"><b>${esc(title)}</b>${body}</div>`;
  const row = (...b) => `<div class="btn-row">${b.join('')}</div>`, line = t => `<span class="small">${esc(t)}</span>`;
  const undo = RR.canUndo(S) ? btn(at, 'undo', 'Undo', 'linkbtn') : '';
  const since = o?.since ? ` data-since="${esc(o.since)}"` : '';
  const pair = ask ? row(btn(at, 'ask', 'Not feeling 100%?'), btn(at, 'trip', 'Going on holiday?')) : '';
  switch (o?.kind) {
    case 'signs': return box('Any of these now?', `${SIGNS.map(i => btn(at, `sign-${i.id}`, i.label)).join('')}${btn(at, 'nosign', 'None of these', 'cta')}`);
    case 'unwell': return box('Rest your runs?', `${line(unwellLine(S))}${row(btn(at, 'rest', 'Rest my runs', 'cta'), o.easier ? btn(at, 'ease', 'Easier runs') : '', btn(at, 'keep', 'Not now'))}${hurts(at)}`);
    case 'rest': return box('Your runs are resting', `${line(unwellLine(S))}${row(btn(at, 'better', 'I feel better'))}${hurts(at)}${undo}`);
    case 'back': return box('Good to have you back', `${row(btn(at, 'ease', 'Ease back in', 'cta', since), btn(at, 'carry', 'Carry on from here', 'ghost', since))}${btn(at, 'rest', 'Still unwell', 'linkbtn')}${hurts(at)}`);
    case 'tripAsk': { const t = RR.tripNow(S, today), max = RR.tripMax(today), f = (id, l, v) => `<label class="field">${l}<input type="date" data-rrf="${id}" min="${today}" max="${max}" value="${esc(v)}"></label>`;
      return box('Going on holiday?', `<div class="grid2">${f('from', 'From', t?.from || today)}${f('until', 'Until', t?.until || travelEnd(S, today))}</div>${row(btn(at, 'trip-ease', 'Easier runs', 'cta'), btn(at, 'trip-rest', 'No runs'))}${btn(at, 'trip-keep', 'Keep my plan', 'linkbtn')}`); }
    case 'trip': { const t = o.trip, on = today >= t.from;
      return `${box(on ? `Away until ${dm(t.until)}` : `Away ${dm(t.from)} to ${dm(t.until)}`, `${line(t.runs === 'rest' ? 'No runs on these days.' : 'Shorter, easy runs on these days.')}${btn(at, 'trip-end', on ? 'I\'m back' : 'Cancel', 'linkbtn')}`)}${pair}`; }
    case 'gap': return `${box('Pick up where you are', `${row(btn(at, 'ease', 'Ease back in', 'cta', since), btn(at, 'carry', 'Carry on from here', 'ghost', since))}`)}${pair}`;
    case 'ease': return `${box('Easier runs for now', `${line('Shorter and at easy pace.')}${undo}`)}${pair}`;
    case 'carried': return `${box('Carrying on from here', undo)}${pair}`;
    default: return pair;
  }
}
/** The dates typed in the holiday card the tapped button sits in. */
export const tripForm = el => { const v = f => el?.closest?.('[data-realign]')?.querySelector(`[data-rrf="${f}"]`)?.value || ''; return { from: v('from'), until: v('until') }; };
const SAID = { rest: 'Your runs are resting.', keep: 'Your plan stays as it is.', better: '', ease: 'Easier runs from today.', carry: 'Your plan carries on. Nothing is added.', undo: 'Undone.', 'trip-ease': 'Easier runs while you are away.', 'trip-rest': 'No runs while you are away.', 'trip-end': 'Your runs are back to the plan.' };
/**
 * Apply a tap. Returns { ask } (what to draw next: 'signs', true or 'trip'), { go: 'rehab' }, { say } after a saved change, or
 * { saved, stop } for a warning sign: it is saved with the app's own safety check, which holds exercise, and `stop` is the
 * line for the urgent-help page the caller opens. form: tripForm, for the holiday.
 */
export function realignTap(S, act, today, since = null, form = null) {
  if (act === 'ask') return { ask: 'signs' };
  if (act === 'nosign') return { ask: true };
  if (act === 'trip') return { ask: 'trip' };
  if (act === 'trip-keep') return { ask: null };
  if (act === 'sign-exertional' || act === 'sign-fever') {
    const id = act.slice(5); answerSafety(S, [...new Set([...picksOf(S, today), id])], Date.now(), today);
    return id === 'fever' ? { saved: true, say: 'No run today.' } : { saved: true, stop: SIGNS.find(i => i.id === id).label };
  }
  if (act === 'trip-ease' || act === 'trip-rest') {
    if (!RR.setTrip(S, { ...form, runs: act.slice(5) }, today)) return { ask: 'trip', say: 'Pick the day you leave and the day you are back.', keep: true };
    return { saved: true, say: SAID[act] };
  }
  if (act === 'trip-end') return RR.endTrip(S) ? { saved: true, say: SAID[act] } : null;
  if (act === 'hurts') return { go: 'rehab' };
  if (act === 'rest') RR.restRuns(S, today);
  else if (act === 'keep') RR.keepRuns(S, today);
  else if (act === 'better') RR.feelBetter(S, today);
  else if (act === 'ease' || act === 'carry') RR.restart(S, act, today, since);
  else if (act === 'undo') RR.undoRealign(S);
  else return null;
  return { saved: true, say: SAID[act] };
}
