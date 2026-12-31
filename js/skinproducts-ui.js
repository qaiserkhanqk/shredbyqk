// Skin products on screen: one pop-up with a back trail. Pages: step, product, ingredient, browse, filters, compare, add,
// something wrong, My products. Opened from Your routine (js/skinroutine-ui.js). Asked for by QK, 29 Dec 2026.
// What a page SAYS about a product comes only from facts() in js/skinfacts.js; which products to show is js/skinproducts.js.
import * as P from './skinproducts.js';
import * as K from './skinfacts.js';
import { GUIDE } from './skinactives.js';
import { packSVG } from './skinpacks.js';
import { canScanNative, scanNative, lookupBeauty } from './barcode.js';

const EMPTY = { q: '', kind: '', from: '', has: '', fine: false, plain: false };
let C = null, B = null, L = null, loading = null, trail = [], F = { ...EMPTY }, max = 30, busy = false;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = q => document.querySelector(q);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/** ctx: { store() (S.beauty.skin.routine), who(), persist(), toast(), changed(), label(id), clash(name), tick(part, short), skip(part, short) } */
export function initSkinProducts(ctx) { C = ctx; }
export const loadProducts = () => (L ? Promise.resolve(L) : (loading ||= fetch('data/skin-products.json').then(r => { if (!r.ok) throw new Error('products'); return r.json(); }).then(f => { B = P.decode(f); return build(); }).catch(e => { loading = null; throw e; })));

const mine = () => C.store().products || [];
const own = () => (C.store().own ||= []); // products the member typed in: { id, code, name, brand, kind, text, pic, from: 'me' }
const fixes = () => (C.store().fix ||= {}); // corrections to our list: { productId: { text, nopic } }
const shelf = () => (C.store().shelf ||= {}); // { productId: 'fav' | 'no' | 'wish' }
/** The list with this member's own products and corrections in it, and their routine brought in line, so no page has an older copy. */
function build() {
  const fx = fixes(); L = [...own().map(o => ({ ...o })), ...B.map(p => { const x = fx[p.id]; return x ? { ...p, ...(x.text != null ? { text: x.text, was: p.text } : {}), ...(x.nopic ? { pic: null } : {}) } : p; })];
  let moved = false; const s = C.store();
  s.products = mine().map(m => {
    const p = m.pid && L.find(x => x.id === m.pid); if (!p) return m;
    const row = { ...m, name: P.checkName(p).slice(0, 90), kind: p.kind, brand: p.brand, pic: p.pic, text: p.text.slice(0, 3000) }; delete row.clean; if (p.was) row.was = p.was; else delete row.was;
    if (JSON.stringify(row) === JSON.stringify(m)) return m; moved = true; return row; // a new object: what was read from the old one is not reused
  });
  if (moved) { C.persist(); C.changed(); }
  return L;
}
/** A product by its id: from the list, or the member's own row when the list no longer has it. */
/** What the member already has or marked: these stay in their lists even without a full ingredient list. */
const kept = () => new Set([...mine().map(m => m.pid || m.id), ...Object.keys(shelf())]);
const find = id => L.find(p => p.id === id) || (m => m && { ...m, id, brand: m.brand || '', from: 'me' })(mine().find(m => m.id === id || m.pid === id));
/** From a step, the product p would take the place of; otherwise nothing is swapped. */
const swapFor = p => { const at = trailStep(), old = at && P.mineFor(at.step, at.part, mine()); return old && old.pid !== p.id && P.replaces(p, old, who()) ? old : null; };
/** The member, with what they marked as a fail. */
const who = () => ({ ...C.who(), failed: new Set(Object.entries(shelf()).filter(([, k]) => k === 'no').map(([id]) => id)) });
const facts = p => K.facts(p, who(), mine(), swapFor(p));

// A message shown inside the pop-up: the app's own toast sits behind an open dialog.
let note = null, undo = null;
const noteHTML = () => { if (!note) return ''; const n = note; note = null; return `<div class="small sp-note" role="status">${esc(n.text)}${n.act ? ` <button type="button" class="linkbtn small" data-sp="${n.act}">${n.label}</button>` : ''}</div>`; };
const suits = m => P.fit(m, who()).level !== 'stop';
/** The cut-out picture that comes with the app, or a drawn pack. Never a photo from outside (an old saved row may still name one). */
const picOf = p => (/^img\/skin\/[\w-]+\.webp$/.test(p?.pic || '') ? p.pic : '');
export const picHTML = (p, big = '') => `<span class="sp-pic ${big}" aria-hidden="true">${picOf(p) ? `<img src="${picOf(p)}" alt="" loading="lazy">` : packSVG(p)}</span>`;
/** The member's own product for a step, or null when there is none or it does not suit now. */
export const productFor = (step, part, products) => { const m = P.mineFor(step, part, products); return m && suits(m) ? m : null; };
/** The app's choice for a step: the best product that suits this person, or null. Needs loadProducts() first. */
export const choiceFor = step => (L && step.id !== 'rx' && P.forStep(step, who(), L, 1)[0]) || null;
export const loaded = () => !!L;
export const fitRoutine = P.fitRoutine;
/** The small picture beside a step on Your routine: the member's own product, else the app's choice with a plus. */
export function stepButton(step, part, products, name = step.short) {
  if (step.id === 'rx') return '';
  const m = productFor(step, part, products), c = m ? null : choiceFor(step);
  if (c) return `<button type="button" class="sp-btn sp-choice" data-srprod="${part}|${esc(step.short)}" data-choice="${esc(c.id)}" aria-label="${esc(name)}: ${esc(P.checkName(c))}">${picHTML(c)}<i aria-hidden="true">+</i></button>`;
  return `<button type="button" class="sp-btn" data-srprod="${part}|${esc(step.short)}" aria-label="${esc(name)}: ${m ? esc(m.name) : 'choose a product'}">${m ? picHTML(m) : '<span class="sp-pic" aria-hidden="true"><b>+</b></span>'}</button>`;
}

const link = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-no-ur>${esc(text)}</a>`;
const dataPage = p => (p.label ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${p.label}` : `https://world.openbeautyfacts.org/product/${p.code}`);
/** Where the facts and the photo come from, with their licences: both must be named and linked (CC BY-SA 3.0, ODbL 1.0). */
const creditHTML = p => {
  if (p.from === 'me' || !(p.label || p.code)) return '';
  const ph = picOf(p) && p.photo, data = `${link(dataPage(p), p.label ? 'US FDA' : 'Open Beauty Facts')}${p.label ? '' : `, ${link('https://opendatacommons.org/licenses/odbl/1-0/', 'ODbL')}`}${p.date ? `, <span data-no-ur>${esc(p.date)}</span>` : ''}.`;
  return ` <span>Data:</span> ${data} ${ph ? `<span>${ph.edited ? 'Photo (edited):' : 'Photo:'}</span> ${link(ph.by === 'open' ? dataPage(p) : ph.url, ph.name)}${ph.by === 'open' ? `, ${link(ph.url, ph.licence)}` : ''}.` : '<span>Drawing, not the real pack.</span>'}`;
};
const cardHTML = (p, extra = '') => { const f = facts(p); return `<button type="button" class="sp-card" data-sp="open" data-id="${esc(p.id)}">${picHTML(p)}<span class="muted small" data-no-ur>${esc(p.brand)}</span><b class="small" data-no-ur>${esc(p.name)}</b>${extra ? `<span class="muted small">${esc(extra)}</span>` : ''}<span class="small sp-v lv-${f.tone}">${f.word}</span></button>`; };
const gridHTML = (list, extra) => `<div class="sp-grid">${list.map(x => cardHTML(x.p || x, extra ? extra(x) : '')).join('')}</div>`;
const head = (title, eyebrow = '', own = false) => `<div class="sp-head">${trail.length > 1 ? '<button type="button" class="linkbtn" data-sp="back">‹ Back</button>' : '<span></span>'}<button type="button" class="linkbtn" data-sp="close">Close</button></div>${eyebrow ? `<span class="eyebrow">${esc(eyebrow)}</span>` : ''}<h2 class="display h2" tabindex="-1"${own ? ' data-no-ur' : ''}>${esc(title)}</h2>`;
const btn = (act, text, cls = 'ghost full', data = '') => `<button type="button" class="${cls}" data-sp="${act}" ${data}>${text}</button>`;
const chip = (act, on, text, data) => `<button type="button" class="chip ${on ? 'on' : ''}" data-sp="${act}" aria-pressed="${!!on}" ${data}>${text}</button>`;
const seg = (act, list, on, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(([k, t]) => `<button type="button" class="${k === on ? 'on' : ''}" aria-pressed="${k === on}" data-sp="${act}" data-k="${k}">${t}</button>`).join('')}</div>`;
const USE = { cleanser: 'Massage on damp skin, then rinse.', toner: 'A few drops on clean skin.', serum: 'A few drops on clean skin, before moisturiser.', moisturiser: 'A thin layer, last at night, before sunscreen in the morning.', sunscreen: GUIDE.spf.line, eye: 'A little around the eye, not in it.', mask: 'Follow the time on the pack, then rinse or remove.', exfoliant: 'Evenings only. Start once a week.' };
const how = p => { const g = P.groups(p).find(x => ['retinoid', 'aha', 'bha', 'vitc'].includes(x)); return p.kind !== 'cleanser' && g && P.fit(p, who()).level === 'ok' ? GUIDE[g].line : USE[p.kind] || ''; };

/** Verdict and every warning, always open: does it suit me, does it clash with mine, what can skin react to. */
const verdictHTML = f => `<p class="sp-verdict lv-${f.tone}" data-level="${f.level}" ${f.tone === 'ok' || f.failed ? '' : 'role="alert"'}><b>${f.word}</b>${f.text ? ` <span class="small">${esc(f.text)}</span>` : ''}</p>
  ${f.clash.map(c => `<p class="small sp-say lv-ask" role="alert" data-clash="${c.id}">${c.with.length ? `<b>With ${esc(c.with.join(', '))}.</b> ` : ''}${esc(c.text)}</p>`).join('')}
  ${f.react.length ? `<p class="small sp-say" data-react><b>Allergies:</b> contains ${esc(f.react.slice(0, 6).join(', '))}${f.react.length > 6 ? ` and ${f.react.length - 6} more` : ''}.</p>` : ''}`;
function ingredientsHTML(f, t) {
  if (!f.count.all) return '';
  const tab = t.tab || 'all', rows = f.ingredients.filter(i => tab === 'all' || i.tag === tab), n = t.more || tab !== 'all' ? rows.length : 6;
  return `<b>Ingredients</b>${seg('tab', [['all', `All <i>${f.count.all}</i>`], ['helpful', `Helpful <i>${f.count.helpful}</i>`], ['watch', `Watch <i>${f.count.watch}</i>`]], tab, 'Ingredients')}
    <ul class="sp-ings">${rows.slice(0, n).map(i => `<li class="${i.tag || ''}"><b class="small" data-no-ur>${esc(i.name)}</b>${i.line ? `<span class="muted small">${esc(i.line)}</span>` : ''}</li>`).join('') || '<li class="small">None.</li>'}</ul>
    ${rows.length > n ? btn('more', `Show all ${rows.length}`, 'linkbtn') : ''}`;
}

const VIEWS = {
  step({ step, part, title }) {
    const raw = P.mineFor(step, part, mine()), bad = raw && !suits(raw) ? raw : null, m = bad ? null : raw, list = P.forStep(step, who(), L).filter(p => p.id !== m?.pid), one = m || list[0];
    return `${head(title || step.short, part === 'am' ? 'Morning' : 'Evening')}
      ${noteHTML()}${bad ? `<p class="small sp-say lv-stop" role="alert"><b>Stop: ${esc(bad.name)}.</b> ${esc(P.fit(bad, who()).text)}</p>` : ''}
      ${one ? `<div class="sp-mine" data-pick="${esc(one.pid || one.id)}">${picHTML(one, 'big')}<b data-no-ur>${esc(m ? m.name : P.checkName(one))}</b>${btn('open', 'See product', 'linkbtn small', `data-id="${esc(one.pid || one.id)}"`)}</div>` : '<p class="small">Nothing here suits you now. Ask a pharmacist.</p>'}
      ${m || !one ? '' : btn('take', 'Use this', 'cta', `data-id="${esc(one.id)}"`)}${list.length > (m ? 0 : 1) ? btn('others', 'Similar') : ''}
      ${btn('done', 'Done', m || !one ? 'cta' : 'ghost full')}${btn('skip', 'Skip today')}${btn('add', 'Add my own', 'linkbtn')}`;
  },
  // One tap from the step: the next best for this person, best first.
  others() {
    const { step, part, title } = trailStep(), m = P.mineFor(step, part, mine()), list = P.forStep(step, who(), L).filter(p => p.id !== m?.pid).slice(m ? 0 : 1);
    return `${head('Similar', title || step.short)}${noteHTML()}${list.length ? gridHTML(list) : '<p class="small">Nothing here suits you now. Ask a pharmacist.</p>'}`;
  },
  product(t) {
    const { id } = t, p = find(id); if (!p) return `${head('Product')}<p class="small">This product is no longer here.</p>`;
    const f = facts(p), using = mine().some(m => m.pid === id || m.id === id), sim = P.similar(p, who(), L), sh = shelf()[id], swap = swapFor(p);
    const mark = (k, text) => chip('mark', sh === k, text, `data-k="${k}"`);
    return `${head(p.name, [p.brand, P.KIND_NAME[p.kind]].filter(Boolean).join(' · '), true)}${picHTML(p, 'huge')}${noteHTML()}${verdictHTML(f)}
      ${f.benefits.length ? `<ul class="sp-good">${f.benefits.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>` : ''}
      ${using ? btn('drop', 'Remove from my routine') : btn('use', f.level === 'ok' ? (swap ? 'Use this instead' : 'Use this') : 'I already use it', f.level === 'ok' && !f.failed ? 'cta' : 'ghost full')}
      ${btn('compare', 'Compare')}
      <div class="chip-wrap" role="group" aria-label="Keep in My products">${mark('fav', 'Favourite')}${mark('no', 'Fail')}${mark('wish', 'Wishlist')}</div>
      ${f.level === 'stop' || !how(p) ? '' : `<p class="small" style="margin:0">${esc(how(p))}</p>`}
      ${ingredientsHTML(f, t)}
      ${P.groups(p).length ? `<b>More with</b><div class="chip-wrap">${P.groups(p).map(g => chip('ing', false, esc(cap(C.label(g))), `data-g="${g}"`)).join('')}</div>` : ''}
      ${sim.length ? `<b>Similar products</b>${gridHTML(sim, x => `${x.same} of ${x.of} ingredients shared`)}` : ''}
      ${p.from === 'me' ? btn('edit', 'Change or delete') : btn('wrong', 'Something wrong?')}
      <p class="muted small" style="margin:0">Check your own pack: recipes change.${creditHTML(p)}</p>`;
  },
  wrong(t) {
    const p = find(t.id), x = fixes()[t.id] || {}, back = x.text != null || x.nopic;
    return `${head('Something wrong?', p.name)}${noteHTML()}
      ${t.fix ? `<label class="small" for="spFix">Ingredients on your pack</label><textarea id="spFix" rows="7" maxlength="3000">${esc(t.draft ?? p.text)}</textarea>${readBtn()}${btn('savefix', 'Save', 'cta')}`
    : `${btn('fix', 'Ingredients')}${p.pic || x.nopic ? btn('pic', x.nopic ? 'Show the picture again' : 'Picture: hide it') : ''}<a class="ghost full" href="${p.label ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${esc(p.label)}` : `https://world.openbeautyfacts.org/product/${esc(p.code)}`}" target="_blank" rel="noopener noreferrer">Something else</a>${back ? btn('unfix', 'Undo my changes', 'linkbtn') : ''}<p class="muted small" style="margin:0">Changes are for you only.</p>`}`;
  },
  compare({ a, b }) {
    const x = find(a), y = b && find(b);
    if (!y) { const same = mine().map(m => find(m.pid || m.id)).filter(p => p && p.id !== a && p.kind === x.kind), sim = P.similar(x, who(), L).map(s => s.p).filter(p => !same.some(q => q.id === p.id));
      return `${head('Compare with', x.name)}${btn('find', 'Search', 'ghost full', `data-kind="${esc(x.kind || '')}" data-pick="1"`)}${same.length ? `<b>I use</b>${gridHTML(same)}` : ''}${sim.length ? `<b>Similar</b>${gridHTML(sim)}` : ''}`; }
    const top = p => `<th scope="col"><button type="button" class="sp-card" data-sp="open" data-id="${esc(p.id)}">${picHTML(p)}<span class="muted small" data-no-ur>${esc(p.brand)}</span><b class="small" data-no-ur>${esc(p.name)}</b></button></th>`;
    return `${head('Compare')}<table class="sp-cmp"><thead><tr>${top(x)}${top(y)}</tr></thead>${K.compare(x, y, who(), mine()).map(r => `<tbody class="${r.same ? '' : 'diff'}"><tr><th colspan="2" scope="rowgroup" class="muted small">${r.name}</th></tr><tr><td>${esc(r.a)}</td><td>${esc(r.b)}</td></tr></tbody>`).join('')}</table>${btn('other', 'Compare with another')}`;
  },
  ing({ g }) {
    const list = P.withIngredient(g, who(), L);
    return `${head(cap(C.label(g)), 'Ingredient')}${list.length && GUIDE[g] && !GUIDE[g].medicine ? `<p class="small" style="margin:0">${esc(GUIDE[g].line)}</p>` : ''}${list.length ? gridHTML(list) : '<p class="small">Nothing here suits you now. Ask a pharmacist.</p>'}`;
  },
  find() {
    const n = active().length;
    return `${head('Products')}${noteHTML()}<input id="spQ" type="search" placeholder="Name or barcode" aria-label="Search products" value="${esc(F.q)}" maxlength="80">
      <div class="btn-row">${canScanNative() ? btn('scan', 'Barcode', 'ghost') : ''}${btn('filters', `Filter${n ? ` (${n})` : ''}`, 'ghost')}</div>
      ${n ? `<div class="chip-wrap" role="group" aria-label="Chosen filters">${active().map(([k, , text]) => chip('unfilter', true, `${esc(text)} ×`, `data-f="${k}" aria-label="Remove ${esc(text)}"`)).join('')}</div>` : ''}
      <div id="spResults" class="stack">${foundHTML()}</div>`;
  },
  filters() {
    const c = K.counts(offersAnd(), F, who()), group = (title, f, names) => `<b>${title}</b><div class="chip-wrap" role="group" aria-label="${title}">${Object.entries(names).filter(([k]) => c[f][k] || F[f] === k).map(([k, text]) => chip('filter', F[f] === k, `${esc(text)} <span class="muted">${c[f][k]}</span>`, `data-f="${f}" data-k="${k}"`)).join('')}</div>`;
    return `${head('Filter')}<div class="chip-wrap" role="group" aria-label="For me">${chip('filter', F.fine, `No clash <span class="muted">${c.fine}</span>`, 'data-f="fine"')}${chip('filter', F.plain, `No fragrance <span class="muted">${c.plain}</span>`, 'data-f="plain"')}</div>
      ${group('From', 'from', P.FROM)}${group('Kind', 'kind', P.KIND_NAME)}${group('Contains', 'has', Object.fromEntries(K.HAS.map(k => [k, HAS_NAME[k]])))}
      <div class="sp-foot">${btn('back', `Show ${K.browse(offersAnd(), F, who()).length}`, 'cta')}${active().length ? btn('clear', 'Clear', 'linkbtn') : ''}</div>`;
  },
  add(t) {
    const d = t.d;
    return `${head(t.edit ? 'Change product' : 'Add my own')}${noteHTML()}
      <input id="spName" type="text" placeholder="Name" aria-label="Product name" maxlength="80" value="${esc(d.name)}">
      <div class="chip-wrap" role="group" aria-label="What is it?">${Object.entries(P.KIND_NAME).map(([k, text]) => chip('kind', d.kind === k, text, `data-k="${k}"`)).join('')}</div>
      <textarea id="spText" rows="5" placeholder="Ingredients from the pack" aria-label="Ingredients" maxlength="3000">${esc(d.text)}</textarea>${readBtn()}
      ${btn('save', t.edit ? 'Save' : 'Add to my routine', 'cta')}${t.edit ? btn('del', 'Delete') : btn('keep', 'Only check it')}`;
  },
  shelf() {
    const by = k => L.filter(p => shelf()[p.id] === k), row = (t, l) => (l.length ? `<b>${t}</b>${gridHTML(l)}` : ''), use = mine().map(m => find(m.pid || m.id)).filter(Boolean), used = new Set(use.map(p => p.id));
    const all = [row('I use', use), row('Wishlist', by('wish')), row('Favourites', by('fav')), row('Fails', by('no')), row('Added by me', L.filter(p => p.from === 'me' && !used.has(p.id) && !shelf()[p.id]))].join('');
    return `${head('My products')}${noteHTML()}${btn('find', 'Find a product', 'cta')}${btn('add', 'Add my own')}${all || '<p class="muted small" style="margin:0">Nothing here yet.</p>'}`;
  },
};
const HAS_NAME = { ...Object.fromEntries(K.HELP.map(h => [h.id, h.name])) };
const readBtn = () => (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.TextScan ? btn('read', 'Read the pack with the camera') : '');
const offersAnd = () => { const k = kept(); return L.filter(p => P.shown(p, k)); }; // also what failed: the member may be looking for it. Without a full ingredient list: only what they already have (30 Dec 2026)
const active = () => [F.fine && ['fine', '', 'No clash'], F.plain && ['plain', '', 'No fragrance'], F.from && ['from', F.from, P.FROM[F.from]], F.kind && ['kind', F.kind, P.KIND_NAME[F.kind]], F.has && ['has', F.has, HAS_NAME[F.has]]].filter(Boolean);
const barcode = q => { const d = String(q).replace(/\s/g, ''); return /^\d{8,14}$/.test(d) ? d : ''; };
function foundHTML() {
  const l = K.browse(offersAnd(), F, who());
  if (!l.length) return `<p class="small" style="margin:0">Not in the list.</p>${barcode(F.q) ? btn('online', 'Look it up online') : ''}${active().length ? btn('clear', 'Clear filters') : ''}${btn('add', 'Add my own')}`;
  return `<span class="muted small" role="status">${l.length} product${l.length === 1 ? '' : 's'}</span>${gridHTML(l.slice(0, max))}${l.length > max ? btn('page', 'Show more') : ''}`;
}
const trailStep = () => [...trail].reverse().find(t => t.view === 'step') || null;

function dlg() {
  let d = $('#spDlg'); if (d) return d;
  d = document.createElement('dialog'); d.id = 'spDlg'; d.className = 'body-ask sp-dlg'; document.body.appendChild(d);
  d.addEventListener('click', onClick); d.addEventListener('input', onInput); d.addEventListener('close', () => { trail = []; note = undo = null; });
  return d;
}
// A picture that does not load leaves the letter behind it, never a broken picture.
document.addEventListener('error', e => { const el = e.target; if (el?.matches?.('.sp-pic > img')) el.remove(); }, true); // a picture that cannot load leaves a plain tile
document.addEventListener('error', e => { if (e.target?.closest?.('.sp-pic')) e.target.remove(); }, true);
/** focus: true = a new page (top, title read out); a selector = stay where you are and keep the focus there. */
function draw(focus = true) {
  const d = dlg(), t = trail[trail.length - 1]; if (!t) return; const at = d.scrollTop;
  d.innerHTML = `<div class="stack" data-view="${t.view}">${VIEWS[t.view](t)}</div>`; d.setAttribute('aria-label', d.querySelector('h2')?.textContent || 'Products');
  if (!d.open) { try { d.showModal(); } catch { d.setAttribute('open', ''); } }
  if (focus === true) { d.scrollTop = 0; d.querySelector('h2')?.focus?.({ preventScroll: true }); } else { d.scrollTop = at; if (focus) d.querySelector(focus)?.focus?.({ preventScroll: true }); }
}
const go = t => { const was = trail[trail.length - 1]; if (was) { was.at = dlg().scrollTop; if (was.view === 'find') was.F = { ...F }; } trail.push(t); draw(); };
const back = () => { const from = trail.pop(), t = trail[trail.length - 1]; if (t?.view === 'find' && t.F && from.view !== 'filters') F = { ...t.F }; draw(); if (t?.at) dlg().scrollTop = t.at; };
async function open(t) { try { await loadProducts(); } catch { return C.toast('Products could not load. Try again.'); } trail = []; go(t); }
/** day: the day on screen when it was opened, so Done just after midnight still belongs to that evening. */
export const openStep = (step, part, day, title) => open({ view: 'step', step, part, day, title });
export const openShelf = () => open({ view: 'shelf' });
export const openFind = () => { F = { ...EMPTY }; max = 30; return open({ view: 'find' }); };
export const openProduct = id => open({ view: 'product', id });
export const openAdd = () => open({ view: 'add', d: { name: '', kind: '', text: '' } });
const close = () => { const d = dlg(); try { d.close(); } catch { d.removeAttribute('open'); } trail = []; };

export const MAX_MINE = 20, MAX_OWN = 60;
const FULL = `${MAX_MINE} products is the most. Remove one first.`;
/** Put a product in the routine. From a step, it takes the place of the one that filled that step. */
function use(p) {
  const s = C.store(), at = trailStep(), was = at ? P.mineFor(at.step, at.part, s.products) : null, old = P.replaces(p, was, who()) ? was : null;
  if (!old && s.products.length >= MAX_MINE) { note = { text: FULL }; return draw(); }
  const row = { id: `p${Date.now()}`, name: P.checkName(p).slice(0, 90), when: P.whenFor(p, at?.part, old), text: p.text.slice(0, 3000), at: Date.now(), pid: p.id, kind: p.kind, brand: p.brand, pic: p.pic, ...(p.was ? { was: p.was } : {}) };
  if (old) s.products[s.products.indexOf(old)] = row; else s.products.push(row);
  const mark = shelf()[p.id]; if (mark === 'wish' || mark === 'no') delete shelf()[p.id];
  undo = { row, old, mark }; C.persist(); C.changed();
  note = { text: [old ? `Swapped for ${old.name}.` : 'Added to your routine.', C.clash(row.name)].filter(Boolean).join(' '), act: 'undo', label: 'Undo' };
  if (at) trail = trail.slice(0, trail.indexOf(at) + 1); draw();
}
function takeBack() {
  const s = C.store(), i = undo ? s.products.findIndex(m => m.id === undo.row.id) : -1; if (i < 0) return draw();
  if (undo.old) s.products[i] = undo.old; else s.products.splice(i, 1);
  if (undo.mark) shelf()[undo.row.pid] = undo.mark;
  undo = null; C.persist(); C.changed(); note = { text: 'Undone.' }; draw();
}
const drop = id => { const s = C.store(); s.products = s.products.filter(m => m.pid !== id && m.id !== id); C.persist(); C.changed(); };
/** Save the form. inRoutine: also add it to the routine, whatever it is: the member already uses it, and the warnings then show. */
function saveOwn(t, inRoutine) {
  const d = t.d, typed = d.name.trim(), b = d.brand ? `${d.brand} `.toLowerCase() : '', name = b && typed.length > b.length && typed.toLowerCase().startsWith(b) ? typed.slice(b.length).trim() : typed, kind = d.kind || P.guessKind(typed), s = C.store(); // the brand has its own line
  if (!name) { note = { text: 'Add a name.' }; return draw('#spName'); }
  if (!kind) { note = { text: 'Choose what it is.' }; return draw('[data-sp=kind]'); }
  if (inRoutine && !t.edit && s.products.length >= MAX_MINE) { note = { text: FULL }; return draw(false); }
  if (!t.edit && own().length >= MAX_OWN) { note = { text: `${MAX_OWN} of your own is the most. Delete one first.` }; return draw(false); }
  const old = t.edit && own().find(o => o.id === t.edit), row = { id: old?.id || `me${Date.now()}${Math.random().toString(36).slice(2, 5)}`, ...(d.code || old?.code ? { code: d.code || old.code } : {}), from: 'me', brand: d.brand || old?.brand || '', name: name.slice(0, 80), kind, pic: d.pic ?? old?.pic ?? null, text: P.tidyText(d.text) };
  const was = old && old.text !== row.text ? [old.text, old.was].filter(Boolean).join(', ').slice(0, 6000) : old?.was; if (was) row.was = was; // a changed list never removes a warning; delete and add again to start clean
  if (old) Object.assign(old, row); else own().push(row);
  // A product typed in before this page existed has only a routine row: join the two.
  const legacy = t.edit && !old && s.products.find(m => m.id === t.edit || m.pid === t.edit); if (legacy) legacy.pid = row.id;
  build(); C.persist(); C.changed();
  if (t.edit) { trail.pop(); const p = trail[trail.length - 1]; if (p?.view === 'product') p.id = row.id; note = { text: 'Saved.' }; return draw(); }
  trail[trail.length - 1] = { view: 'product', id: row.id };
  if (inRoutine) return use(find(row.id)); draw();
}
async function online(code) {
  if (busy) return; busy = true; note = { text: 'Looking it up…' }; draw(false);
  const t = trail[trail.length - 1]; let got = null, failed = false;
  try { got = P.fromOBF(await lookupBeauty(code)); } catch { failed = true; } busy = false;
  if (trail[trail.length - 1] !== t || !dlg().open) return; // closed or moved on while waiting
  note = { text: got ? (got.text ? 'Found. Check it against your pack.' : 'Found, without ingredients. Add them from the pack.') : failed ? 'No connection. You can add it yourself.' : 'Not found. You can add it yourself.' };
  go({ view: 'add', d: { name: got ? P.checkName(got).slice(0, 80) : '', brand: got?.brand || '', kind: got?.kind || '', text: got?.text || '', code } });
}
async function readPack(t) {
  try { const r = await globalThis.Capacitor.Plugins.TextScan.scan(), text = P.packText(r.lines || []); if (trail[trail.length - 1] !== t) return;
    if (!text) note = { text: 'Could not find the ingredients. Try closer, in good light.' };
    else { if (t.view === 'add') t.d.text = text; else t.draft = text; note = { text: 'Check it against the pack.' }; } draw(false);
  } catch (e) { if (!/cancel/i.test(String(e?.message || e))) { note = { text: 'Could not read that. Try closer, in good light.' }; draw(false); } }
}
/** Our copy of a product is wrong: the member's own list is used everywhere from now on. The old one still counts for warnings. */
function saveFix(t) {
  const text = P.tidyText($('#spFix').value); if (!text) { note = { text: 'Add the ingredients from your pack.' }; return draw('#spFix'); }
  (fixes()[t.id] ||= {}).text = text; refresh('Saved. Used on every page now.');
}
function refresh(text) { build(); C.persist(); C.changed(); trail.pop(); note = { text }; draw(); }

let timer = 0;
function onInput(e) {
  const t = trail[trail.length - 1], { id, value } = e.target;
  if (id === 'spName') t.d.name = value; if (id === 'spText') t.d.text = value; if (id === 'spFix') t.draft = value;
  if (id !== 'spQ') return; F.q = value; max = 30; clearTimeout(timer); timer = setTimeout(() => { const el = $('#spResults'); if (el) el.innerHTML = foundHTML(); }, 150);
}
const ACT = {
  close, back, undo: takeBack,
  open(t, d) {
    // Choosing the second product for Compare: from its own page, or from the search it opened.
    const i = trail.length - 1 - (t.pick ? 1 : 0), c = trail[i]; if (c?.view === 'compare' && !c.b) { if (d.id === c.a) return; trail = trail.slice(0, i + 1); c.b = d.id; c.at = 0; return draw(); }
    go({ view: 'product', id: d.id });
  },
  ing: (t, d) => go({ view: 'ing', g: d.g }),
  find(t, d) { F = { ...EMPTY, kind: d.kind || '' }; max = 30; go({ view: 'find', pick: !!d.pick }); },
  filters: () => go({ view: 'filters' }),
  filter(t, { f, k }) { F[f] = k ? (F[f] === k ? '' : k) : !F[f]; max = 30; draw(`[data-sp=filter][data-f="${f}"]${k ? `[data-k="${k}"]` : ''}`); },
  unfilter(t, { f }) { F[f] = EMPTY[f]; max = 30; draw('[data-sp=filters]'); },
  clear() { F = { ...EMPTY, q: F.q }; max = 30; draw(); },
  page() { max += 30; const n = document.querySelectorAll('#spResults .sp-card').length; $('#spResults').innerHTML = foundHTML(); document.querySelectorAll('#spResults .sp-card')[n]?.focus({ preventScroll: true }); },
  done(t) { C.tick(t.part, t.step.short, t.day); close(); },
  skip(t) { C.skip(t.part, t.step.short, t.day); close(); },
  use: t => use(find(t.id)), take: (t, d) => use(find(d.id)), others: () => go({ view: 'others' }),
  drop(t) { drop(t.id); draw('[data-sp=use]'); },
  mark(t, { k }) {
    const sh = shelf(); if (sh[t.id] === k) delete sh[t.id]; else sh[t.id] = k; C.persist();
    if (sh[t.id] === 'no' && mine().some(m => m.pid === t.id || m.id === t.id)) note = { text: 'Still in your routine.', act: 'drop', label: 'Take it out' };
    draw(note ? true : `[data-sp=mark][data-k="${k}"]`);
  },
  compare: t => go({ view: 'compare', a: t.id }),
  other(t) { delete t.b; draw(); },
  tab(t, { k }) { t.tab = k; draw(`[data-sp=tab][data-k="${k}"]`); },
  more(t) { t.more = true; draw('[data-sp=tab].on'); },
  wrong: t => go({ view: 'wrong', id: t.id }),
  fix(t) { t.fix = true; draw('#spFix'); }, savefix: saveFix,
  pic(t) { const x = (fixes()[t.id] ||= {}); if (x.nopic) delete x.nopic; else x.nopic = true; if (!Object.keys(x).length) delete fixes()[t.id]; refresh('Saved.'); },
  unfix(t) { delete fixes()[t.id]; refresh('Back to our list.'); },
  add(t) { const q = t.view === 'find' ? F.q.trim() : '', code = barcode(q); go({ view: 'add', d: { name: code ? '' : q, kind: P.guessKind(q), text: '', code } }); },
  edit(t) { const p = find(t.id); go({ view: 'add', edit: t.id, d: { name: p.name, brand: p.brand, kind: p.kind || P.guessKind(p.name), text: p.text || '' } }); },
  kind(t, { k }) { t.d.kind = t.d.kind === k ? '' : k; draw(`[data-sp=kind][data-k="${k}"]`); },
  save: t => saveOwn(t, true), keep: t => saveOwn(t, false),
  del(t) { const s = C.store(); s.own = own().filter(o => o.id !== t.edit); drop(t.edit); delete shelf()[t.edit]; build(); C.persist(); trail = trail.filter(x => x !== t && x.id !== t.edit && x.a !== t.edit && x.b !== t.edit); note = { text: 'Deleted.' }; if (!trail.length) trail = [{ view: 'shelf' }]; draw(); },
  read: readPack,
  online: () => online(barcode(F.q)),
  async scan(t) {
    try { const code = await scanNative(); if (!code || trail[trail.length - 1] !== t) return; const hit = P.search(code, offersAnd())[0]; if (hit) return ACT.open(t, { id: hit.id }); F = { ...EMPTY, q: code }; draw(); if (barcode(code)) await online(code); }
    catch { note = { text: 'Allow the camera in Settings to scan.' }; draw(); }
  },
};
function onClick(e) {
  if (e.target === dlg()) return close();
  const b = e.target.closest('[data-sp]'); if (!b) return;
  return ACT[b.dataset.sp]?.(trail[trail.length - 1], b.dataset);
}
