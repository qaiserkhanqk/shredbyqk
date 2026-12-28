// The one card for js/run-realign.js, drawn the same on the running plan (js/run-ui.js) and the hybrid week
// (js/hybrid-ui.js). `at` says which screen drew it ('run' | 'hy'), so only that screen answers the tap.
import * as RR from './run-realign.js';
import { somethingChanged } from './barrier.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const btn = (at, act, label, cls = 'ghost', extra = '') => `<button type="button" class="${cls}" data-rr="${act}" data-rrat="${at}"${extra} style="min-height:44px">${esc(label)}</button>`;
// The existing "look after that first … see a doctor or physio" line, word for word from js/barrier.js, and its way in.
const unwellLine = S => { try { return somethingChanged(S, 'unwell').rec.line; } catch { return 'If you feel unwell, rest today and see a doctor.'; } };
const hurts = at => btn(at, 'hurts', 'Tell the app what hurts', 'linkbtn');

/** o: RR.realignNow's answer (or null). ask: show the quiet "Not feeling well?" link when there is nothing else. */
export function realignHtml(S, o, at, { ask = true } = {}) {
  const box = (title, body) => `<div class="run-sess stack" data-realign="${o.kind}" role="group" aria-label="${esc(title)}" style="gap:8px"><b>${esc(title)}</b>${body}</div>`;
  const row = (...b) => `<div class="btn-row">${b.join('')}</div>`, line = t => `<span class="small">${esc(t)}</span>`;
  const undo = RR.canUndo(S) ? btn(at, 'undo', 'Undo', 'linkbtn') : '';
  const since = o?.since ? ` data-since="${esc(o.since)}"` : '';
  switch (o?.kind) {
    case 'unwell': return box('Rest your runs?', `${line(unwellLine(S))}${row(btn(at, 'rest', 'Rest my runs', 'cta'), btn(at, 'keep', 'Not now'))}${hurts(at)}`);
    case 'rest': return box('Your runs are resting', `${line(unwellLine(S))}${row(btn(at, 'better', 'I feel better'))}${hurts(at)}${undo}`);
    case 'back': return box('Good to have you back', `${row(btn(at, 'ease', 'Ease back in', 'cta', since), btn(at, 'carry', 'Carry on from here', 'ghost', since))}${btn(at, 'rest', 'Still unwell', 'linkbtn')}${hurts(at)}`);
    case 'gap': return box('Pick up where you are', `${row(btn(at, 'ease', 'Ease back in', 'cta', since), btn(at, 'carry', 'Carry on from here', 'ghost', since))}`);
    case 'ease': return box('Easier runs for now', `${line('Shorter and at easy pace.')}${undo}${ask ? btn(at, 'ask', 'Not feeling well?', 'linkbtn') : ''}`);
    case 'carried': return box('Carrying on from here', `${undo}${ask ? btn(at, 'ask', 'Not feeling well?', 'linkbtn') : ''}`);
    default: return ask ? btn(at, 'ask', 'Not feeling well?', 'linkbtn') : '';
  }
}
const SAID = { rest: 'Your runs are resting.', keep: 'Your plan stays as it is.', better: '', ease: 'Easier runs from today.', carry: 'Your plan carries on. Nothing is added.', undo: 'Undone.' };
/** Apply a tap. Returns { ask } (draw the unwell card), { go: 'rehab' }, or { say } after a saved change. */
export function realignTap(S, act, today, since = null) {
  if (act === 'ask') return { ask: true };
  if (act === 'hurts') return { go: 'rehab' };
  if (act === 'rest') RR.restRuns(S, today);
  else if (act === 'keep') RR.keepRuns(S, today);
  else if (act === 'better') RR.feelBetter(S, today);
  else if (act === 'ease' || act === 'carry') RR.restart(S, act, today, since);
  else if (act === 'undo') RR.undoRealign(S);
  else return null;
  return { saved: true, say: SAID[act] };
}
