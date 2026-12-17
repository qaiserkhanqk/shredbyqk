// HTML building blocks with the app's real content. Each direction arranges these its own way.
import { C } from './content.js';
import { esc, sparkline } from './ui.js';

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

/* ---------- interactive versions (17 Dec 2026) ---------- */
/** One card per day of the week; swipe sideways between them. Today (Wed) is in the middle. */
export const dayDeck = (cls = 'card') => `<div class="days" id="days" aria-label="This week, one day per card. Swipe to change day.">${C.days.map((x, i) => `
  <article class="${cls} day ${x.status}" data-day="${i}" aria-label="${x.d}: ${esc(x.name)}">
    <div class="row between"><span class="eyebrow">${x.d.toUpperCase()} · ${esc(x.name.toUpperCase())}</span><span class="tag">${{ done: 'DONE ✓', rest: 'REST', today: 'TODAY', next: 'NEXT' }[x.status]}</span></div>
    <b style="display:block;margin-top:6px">${esc(x.focus)}</b>
    <ul class="small t2" style="margin:8px 0 0;padding-left:18px">${x.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
    <p class="muted tiny" style="margin-top:8px">${esc(x.note)}</p></article>`).join('')}</div>`;
/** Wire the week strip and the day deck together: swipe the deck or tap a day. */
export function wireDays(strip, deck, onDay) {
  const cards = [...deck.children];
  const mark = i => { strip.querySelectorAll('.wd').forEach((w, k) => w.classList.toggle('sel', k === i)); onDay?.(i); };
  strip.querySelectorAll('.wd').forEach((w, i) => { w.tabIndex = 0; w.setAttribute('role', 'button'); w.setAttribute('aria-label', `Show ${C.days[i].d}`);
    w.onclick = () => (cur = i, mark(i), cards[i].scrollIntoView({ behavior: document.documentElement.classList.contains('rm') ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }));
    w.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); w.click(); } }; });
  let cur = -1, t = 0;
  const pickCentre = () => { const mid = deck.scrollLeft + deck.clientWidth / 2; let best = 0, bd = 1e9;
    cards.forEach((c, k) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = k; } });
    if (best !== cur) { cur = best; mark(best); } };
  deck.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(pickCentre, 90); }, { passive: true });
  // centre on today the first time the deck is actually on screen (it is measured as 0 wide while hidden)
  const centre = () => { deck.scrollLeft = cards[2].offsetLeft - (deck.clientWidth - cards[2].offsetWidth) / 2; };
  new ResizeObserver((_, ro) => { if (deck.clientWidth) { centre(); cur = 2; mark(2); ro.disconnect(); } }).observe(deck);
}
/** Details under a macro row: what's left, and which meal it came from. */
export function macroMore(name) {
  const [n, v, t, u] = C.food.macros.find(m => m[0] === name), split = C.food.split[name], left = t - v;
  return `<p class="small t2">${left >= 0 ? `${left} ${u} left to reach ${t} ${u}.` : `${-left} ${u} over ${t} ${u}. One day over is fine; the week counts.`}</p>
    <div class="comp" style="height:10px">${split.map(([m, g], i) => `<i style="flex:${g};background:var(--split${i + 1})" title="${m}"></i>`).join('')}</div>
    <div class="row wrap tiny muted" style="gap:10px;margin-top:6px">${split.map(([m, g], i) => `<span><span style="color:var(--split${i + 1})">■</span> ${m} ${g} ${u}</span>`).join('')}</div>
    <p class="muted tiny" style="margin-top:4px">Estimated split by meal.</p>`;
}
/** Details under a leaderboard row: points by day, and the gap to the next person. */
export function rankMore(name) {
  const rows = C.board.rows, i = rows.findIndex(r => r[1] === name), d = C.board.days[name], max = 35;
  const ahead = rows[i - 1];
  return `<div class="row" style="gap:10px;align-items:flex-end;height:64px">${['Mon', 'Tue', 'Wed'].map((day, k) => `<div class="grow center"><div style="height:${d[k] / max * 44}px;border-radius:4px;background:var(--${rows[i][3] ? 'accent' : 'line'})"></div><p class="tiny muted" style="margin-top:4px">${day} ${d[k]}</p></div>`).join('')}</div>
    <p class="small t2" style="margin-top:6px">${ahead ? `${ahead[2] - rows[i][2]} pts behind ${esc(ahead[1])}.` : 'Top of the group this week.'}${rows[i][3] ? ' Train once more this week for +10.' : ''}</p>`;
}
/** A measure in a sheet: value, what it means, a small trend and where it comes from. */
export function measureSheet([label, val, unit, note]) {
  const t = C.trends[label];
  return `<p class="eyebrow">${esc(label.toUpperCase())}</p><p class="kcal" style="margin-top:8px">${esc(val)}<span class="muted" style="font-size:1rem">${esc(unit)}</span></p>
    <p class="t2 small" style="margin-top:8px">${esc(note)}</p>
    ${sparkline(t.v, { unit: t.unit, lowerIsBetter: t.lower, labels: t.span })}
    <p class="muted tiny" style="margin-top:10px">${esc(t.src)} Sample history for this prototype.</p>`;
}
