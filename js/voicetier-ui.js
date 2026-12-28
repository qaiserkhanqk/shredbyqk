// The English voice tiers on the "Check your plate" card (js/food.js draws the card; js/voicetier.js decides the tiers).
// SURE foods are listed with a tick. UNSURE ones show up to three "Did you mean" choices and are never added unless one
// is tapped. NOT CAUGHT words are shown as heard, with "type or search". Nothing is saved until "Log it".
import { tierText, cloudVerdict, loadMishears } from './voicetier.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let picks = new Map();   // group key → chosen item, or 'skip'
let hints = new Map();   // group key → a choice the cloud suggested (shown first)
let alts = [];           // the recogniser's other guesses for the whole sentence
let asked = new Set();   // group keys already sent to the cloud
loadMishears();

export function reset() { picks = new Map(); hints = new Map(); alts = []; asked = new Set(); }
export function setAlts(a) { alts = (a || []).filter(Boolean).slice(0, 6); }

/** Each group gets a key from its words and how many times the same words came before ("roti … roti"). */
function keyed(groups) {
  const n = {};
  return groups.map(g => { const h = g.heard.toLowerCase(); n[h] = (n[h] || 0) + 1; return { ...g, key: `${h}#${n[h]}` }; });
}

/**
 * Words heard → { items: what goes on the card (SURE and chosen), ask: groups still waiting, places, any }.
 * Meal items carry `sure: true` (a tick) or `picked: true`.
 */
export function read(text) {
  const r = tierText(text, { alts }), groups = keyed(r.groups), items = [], ask = [];
  for (const g of groups) {
    const p = picks.get(g.key);
    if (g.tier === 'sure') { items.push(...g.items); continue; }
    if (p === 'skip') continue;
    if (p) { items.push(p); continue; }
    const h = hints.get(g.key);
    const choices = h ? [h, ...g.choices.filter(c => c.ref.id !== h.ref.id)].slice(0, 3) : g.choices;
    ask.push({ ...g, choices, tier: choices.length ? 'unsure' : 'none' });
  }
  return { items, ask, places: r.places, any: groups.length > 0 };
}

/** The questions under the list: "Did you mean" chips, or the words not caught. */
export function html(res) {
  if (!res.ask.length) return '';
  return `<div class="tier-ask stack">${res.ask.map(g => g.tier === 'unsure'
    ? `<div class="tier-q" data-tierkey="${esc(g.key)}"><p class="small" style="margin:0">Not sure about <mark>“${esc(g.heard)}”</mark>. Did you mean:</p>
        <div class="chips-scroll">${g.choices.map(c => `<button type="button" class="mchip" data-tierpick="${esc(g.key)}|${esc(c.ref.id)}">${esc(c.name)}</button>`).join('')}</div>
        <p class="small" style="margin:0"><button type="button" class="linkbtn" data-tiersearch="${esc(g.key)}">Search instead</button> · <button type="button" class="linkbtn" data-tierskip="${esc(g.key)}">Leave it out</button></p></div>`
    : `<div class="tier-q" data-tierkey="${esc(g.key)}"><p class="small" style="margin:0">Didn’t catch <mark>“${esc(g.heard)}”</mark>. <button type="button" class="linkbtn" data-tiersearch="${esc(g.key)}">Type or search</button> · <button type="button" class="linkbtn" data-tierskip="${esc(g.key)}">Leave it out</button></p></div>`).join('')}
    <p class="muted small" style="margin:0">Foods with a question aren’t added unless you pick one.</p></div>`;
}

/**
 * A tap on the card. → null (not ours), { redraw: true }, or { search: words } (put the words in the search box).
 * `res` is the last read() result; `lookup` gives a dish's name.
 */
export function click(target, res) {
  const pk = target.closest?.('[data-tierpick]'), sk = target.closest?.('[data-tierskip]'), se = target.closest?.('[data-tiersearch]');
  if (pk) {
    const v = pk.dataset.tierpick, i = v.lastIndexOf('|'), key = v.slice(0, i), id = v.slice(i + 1);
    const g = res?.ask.find(x => x.key === key), c = g?.choices.find(x => x.ref.id === id);
    if (!c) return { redraw: true };
    picks.set(key, { ref: c.ref, opts: { servings: g.amount || 1 }, name: c.name, picked: true, said: g.heard });
    return { redraw: true };
  }
  if (sk) { picks.set(sk.dataset.tierskip, 'skip'); return { redraw: true }; }
  if (se) { const g = res?.ask.find(x => x.key === se.dataset.tiersearch); return { search: g ? g.heard : '' }; }
  return null;
}

/**
 * Online, with the server set up: send the open questions (words only) to the existing Claude fallback, one group at a
 * time (at most three). An answer naming exactly one dish in the app's database, with no heard food word against it,
 * makes that food SURE; otherwise its dish becomes the first choice. `ask(group)` → cloud items or null.
 */
export async function askCloud(res, ask) {
  let changed = false;
  for (const g of res.ask.filter(x => !asked.has(x.key)).slice(0, 3)) {
    asked.add(g.key);
    let items = null;
    try { items = await ask(g); } catch { items = null; }
    if (!items?.length) continue;
    const v = cloudVerdict(g, items);
    if (v.sure) { picks.set(g.key, v.sure); changed = true; }
    else if (v.choice) { hints.set(g.key, v.choice); changed = true; }
  }
  return changed;
}
