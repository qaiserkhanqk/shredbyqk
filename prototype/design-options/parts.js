// HTML building blocks with the app's real content. Each direction arranges these its own way.
import { C } from './content.js';
import { esc } from './ui.js';

const kg = n => (Number.isInteger(n) ? n : n.toFixed(1)) + ' kg';
export const fmt = n => n.toLocaleString('en-GB');

export const greeting = () => `<div><p class="eyebrow">${esc(C.date)}</p><h1 style="margin-top:6px">Morning, ${esc(C.name)}.</h1></div>`;
export const allahCard = (cls = 'card') => `<div class="${cls} allah" data-tilt><p class="eyebrow">Name of Allah · ${C.allah.n} of 99</p>
  <div class="row" style="margin-top:8px"><span class="ar" lang="ar" style="font:600 1.9rem/1.2 'Amiri Quran',serif" data-depth="6">${C.allah.ar}</span>
  <div><b style="font-size:1.05rem">${esc(C.allah.name)}</b><p class="muted small">${esc(C.allah.meaning)}</p></div></div></div>`;

export const exerciseRow = (x, i) => `<div class="li ex" data-ex="${i}"><span class="ex-n num">${i + 1}</span>
  <div class="grow"><b>${esc(x.name)}</b><p class="muted small">${x.sets} × ${x.reps} · ${kg(x.kg)} · rest ${x.rest}</p></div>
  <span class="sets">${Array.from({ length: x.sets }, (_, s) => `<button type="button" class="set" aria-label="${esc(x.name)} set ${s + 1} done" data-set="${i}-${s}"></button>`).join('')}</span></div>`;
export const exerciseList = () => `<div class="list">${C.workout.items.map(exerciseRow).join('')}</div>`;
export const exerciseCard = (x, i, cls = 'card') => `<article class="${cls} ex-card" data-tilt data-ex="${i}"><p class="eyebrow">Exercise ${i + 1} of ${C.workout.items.length}</p>
  <h2 style="margin-top:6px" data-depth="4">${esc(x.name)}</h2><p class="num" style="font-size:2rem;margin-top:10px" data-depth="8">${x.sets}×${x.reps} <span class="muted" style="font-size:1rem">@ ${kg(x.kg)}</span></p>
  <p class="t2 small" style="margin-top:6px">${esc(x.cue)}</p><p class="muted tiny" style="margin-top:8px">Rest ${x.rest} between sets</p>
  <div class="sets" style="margin-top:12px">${Array.from({ length: x.sets }, (_, s) => `<button type="button" class="set big" aria-label="${esc(x.name)} set ${s + 1} done" data-set="${i}-${s}">${s + 1}</button>`).join('')}</div></article>`;

export const weekStrip = () => `<div class="week">${C.workout.week.map(([d, w, st], i) => `<div class="wd ${i === 2 ? 'today' : ''} ${st === 1 ? 'done' : ''}"><span class="tiny muted">${d}</span><b>${w || '·'}</b></div>`).join('')}</div>`;

export const macroRows = () => C.food.macros.map(([n, v, t, u]) => `<div class="macro"><div class="row between small"><span>${n}</span><span class="num t2">${v}/${t} ${u}</span></div>
  <div class="bar ${v > t ? 'over' : ''}"><i style="transform:scaleX(${Math.min(1, v / t)})"></i></div></div>`).join('');
export const meals = () => `<div class="list">${C.food.meals.map(([m, what, k]) => `<div class="li"><div class="grow"><p class="eyebrow">${m}</p><b class="small">${esc(what)}</b></div>
  <span class="num">${k ? fmt(k) : '—'}</span><button type="button" class="chip add" aria-label="Add to ${m}">+ Add</button></div>`).join('')}</div>`;
export const quickAdds = () => `<div class="row wrap" style="gap:8px">${C.food.quick.map(q => `<button type="button" class="chip quick">+ ${esc(q)}</button>`).join('')}</div>`;

export const boardCats = () => C.board.cats.map(([n, v, t]) => `<div class="macro"><div class="row between small"><span>${n}</span><span class="num t2">${v}/${t}</span></div><div class="bar"><i style="transform:scaleX(${v / t})"></i></div></div>`).join('');
export const boardRows = () => `<div class="list ranks">${C.board.rows.map(([r, n, s, me]) => `<div class="li rank ${me ? 'me' : ''}"><span class="rk num">${r}</span><b class="grow">${esc(n)}${me ? ' (you)' : ''}</b><span class="num">${s}</span></div>`).join('')}</div>
  <p class="muted tiny" style="margin-top:8px">Sample names. The real board shows the people in your coach's group.</p>`;
export const earnMore = () => `<div class="list">${C.board.earn.map(([t, p]) => `<div class="li"><span class="grow small">${esc(t)}</span><b class="num" style="color:var(--accent)">+${p}</b></div>`).join('')}</div>`;

/** Tick-the-set behaviour shared by all directions; onAll(i) when an exercise's sets are all done. */
export function wireSets(root, { onSet, onAll } = {}) {
  root.addEventListener('click', e => {
    const b = e.target.closest('.set'); if (!b) return;
    b.classList.toggle('done'); b.setAttribute('aria-pressed', b.classList.contains('done'));
    const [i] = b.dataset.set.split('-').map(Number); onSet?.(b, i);
    const all = [...root.querySelectorAll(`.set[data-set^="${i}-"]`)];
    if (all.length && all.every(s => s.classList.contains('done'))) onAll?.(i, b);
  });
}
