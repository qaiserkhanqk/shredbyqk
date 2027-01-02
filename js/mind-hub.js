// Mind's front page (QK, 1 Jan 2027: "more interactive and simple... I am pretty lost where to go"). Two scores, the five
// faces (js/moodui.js, with its care card untouched), then four buttons that each start something. The full Mood and Brain
// pages are one tap away on their score (js/mindview.js). Help now stays the first button, above all of it.
import { simple } from './steps.js';
import { ringSvg } from './scoreview.js';
import { applyView } from './mindview.js';
import * as B from './brain.js';
import * as MD from './mood.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Today's mood and the Brain score, or what fills an empty ring. Never an invented number. */
export function hubScores(S, now = Date.now()) {
  const m = MD.todayEntry(S.moodLog, now), sc = B.brainScore(S, now).score;
  return [
    { view: 'mental', name: 'Mood', mid: m ? String(m.mood) : '', fill: m ? m.mood / 5 : 0, sub: m ? 'out of 5' : 'Tap a face' },
    { view: 'brain', name: 'Brain', mid: sc == null ? '' : String(sc), fill: sc == null ? 0 : sc / 100, sub: sc == null ? 'Play a game' : 'out of 100' },
  ];
}
const IC = {
  peace: '<span class="mdh-breath" aria-hidden="true"><i></i></span>',
  quran: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13"/></svg>',
  brain: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/></svg>',
  write: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/></svg>',
};
export function hubTiles(S, now = Date.now()) {
  const nx = B.brainNext(S, [], now);
  return [
    { id: 'peace', attr: 'data-go="calm-now"', name: 'Peace', sub: 'Breath and vibration' },
    { id: 'quran', attr: 'data-go="reader"', name: 'Quran', sub: 'Listen or read' },
    { id: 'brain', attr: 'data-brain="next"', name: 'Brain game', sub: nx.kind === 'done' ? 'Done today' : nx.dur || 'Start' },
    { id: 'write', attr: 'data-brain="journal"', name: 'Write', sub: 'Clear your head' },
  ];
}
export function renderHub(S) {
  const top = document.getElementById('mindHub'), low = document.getElementById('mindTiles'), page = document.getElementById('brain');
  if (!top || !low || !page || !simple()) return;
  if (!page.dataset.mv) applyView();
  top.innerHTML = hubScores(S).map(r => `<button type="button" class="mdh-score" data-mindview="${r.view}" aria-label="${esc(`${r.name}: ${r.mid ? `${r.mid} ${r.sub}` : r.sub}`)}"><span class="mdh-ring">${ringSvg(r)}<b class="num">${esc(r.mid || '+')}</b></span><span><b>${r.name}</b><span class="small muted">${esc(r.sub)}</span></span></button>`).join('');
  low.innerHTML = `<div class="mdh-grid">${hubTiles(S).map(t => `<button type="button" class="mdh-tile t-${t.id}" ${t.attr}><span class="mdh-ic">${IC[t.id]}</span><b>${t.name}</b><span class="small muted">${esc(t.sub)}</span></button>`).join('')}</div>`;
  document.getElementById('mindMore').hidden = false;
}
