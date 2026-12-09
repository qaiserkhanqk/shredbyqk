// Shared beauty module (skin and hair): evidence levels, the evidence card, and the product / "Sponsored" model.
// Pure (returns HTML strings, no DOM). Used by js/skincheck-ui.js; built to be reused by the hair feature.
//
// API
//   LEVELS                      { strong, moderate, guidance, limited, none } → { label, rank, text }
//   rank(recs)                  sorts recommendations by evidence (strong first), then by relevance (rec.weight).
//                               Sponsored products are NEVER passed through here: they can't change the order.
//   evidenceCard(rec)           HTML for one recommendation: title, "Why you're seeing this", evidence level,
//                               cautions, source(s). rec = { id, title, body, why:[string], level, sources:[{ text, url? }],
//                               cautions:[string] }
//   productsFor(ingredientId, catalogue)  products that list this ingredient (catalogue = PRODUCTS by default)
//   sponsoredSlot(product)      HTML for ONE clearly labelled "Sponsored" product, shown under the evidence, apart from it
//   valid(rec)                  a hair-style card has id, title, text (or body), a known level and a source
//   sponsoredFor(recs, catalogue, { doctorCard, on })  sponsored products for the shown cards; OFF (SPONSORED_ON = false)
//                               until UAE advertising approval; never with a doctor card or on NO_SPONSOR cards
//   PRODUCTS                    the brand catalogue: empty in this version. Shape: { id, brand, name, ingredients:[id],
//                               sponsored:boolean, url? }. A brand product is mapped to ingredient ids, never the reverse:
//                               recommendations are made for ingredients only.
export const LEVELS = Object.freeze({
  strong: { label: 'Strong evidence', rank: 3, text: 'Several good-quality trials or a guideline agree.' },
  moderate: { label: 'Moderate evidence', rank: 2, text: 'Some trials support it; results are not all consistent.' },
  guidance: { label: 'Expert advice', rank: 2, text: 'Advice from dermatology bodies; sensible, but not tested in trials as such.' },
  limited: { label: 'Limited evidence', rank: 1, text: 'Small or few studies. It may help; it may not.' },
  none: { label: 'No good evidence', rank: 0, text: 'No reliable studies show it works for this.' },
  ifLow: { label: 'No evidence it helps unless a test shows you are low', rank: 0, text: 'Only studied in people who were low in it. Test first, through a doctor.' },
});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Evidence first, then relevance. Never includes sponsorship. */
export const rank = recs => [...recs].sort((a, b) => (LEVELS[b.level]?.rank ?? 0) - (LEVELS[a.level]?.rank ?? 0) || (b.weight ?? 0) - (a.weight ?? 0));

export function evidenceCard(rec) {
  const L = LEVELS[rec.level] || LEVELS.limited;
  return `<article class="ev-card" data-rec="${esc(rec.id)}">
    <div class="card-head"><b>${esc(rec.title)}</b><span class="ev-level ev-${esc(rec.level)}" title="${esc(L.text)}">${esc(L.label)}</span></div>
    ${rec.body ? `<p class="small" style="margin:0">${esc(rec.body)}</p>` : ''}
    ${rec.why?.length ? `<p class="muted small ev-why" style="margin:0"><b>Why you're seeing this:</b> ${rec.why.map(esc).join('; ')}.</p>` : ''}
    ${(rec.cautions || []).map(c => `<p class="small plan-short ev-caution" style="margin:0">${esc(c)}</p>`).join('')}
    ${rec.sources?.length ? `<details class="ev-src"><summary class="linkbtn small">Source${rec.sources.length > 1 ? 's' : ''}</summary><ul class="sk-list">${rec.sources.map(s => `<li class="small">${esc(s.text)}</li>`).join('')}</ul></details>` : ''}
  </article>`;
}

export const PRODUCTS = Object.freeze([]);
/** Ingredients that are medicines (or prescription-strength) in the UAE: never mapped to a sponsored product. */
export const MEDICINE_INGREDIENTS = ['bpo', 'adapalene', 'tretinoin', 'azelaic', 'minoxidil', 'ketoconazole', 'coal-tar'];
export const productsFor = (ingredientId, catalogue = PRODUCTS) => catalogue.filter(p => p.ingredients?.includes(ingredientId) && !(p.sponsored && p.ingredients.some(i => MEDICINE_INGREDIENTS.includes(i))));
/** One sponsored product, labelled, separate from the evidence list. Returns '' when there is none. */
export function sponsoredSlot(product) {
  if (!product) return '';
  return `<aside class="ev-sponsored" aria-label="Sponsored"><span class="eyebrow">Sponsored</span>
    <p class="small" style="margin:0"><b>${esc(product.brand)}</b> ${esc(product.name)}</p>
    <p class="muted small" style="margin:0">Paid placement by ${esc(product.brand)}. Shred has not tested it. It does not change the evidence or the order above.</p></aside>`;
}

// ---- Added by the hair feature ----
export const valid = c => !!(c && c.id && c.title && (c.text || c.body) && LEVELS[c.level] && (c.source || c.sources?.length));
// Compliance review, 9 Dec 2026: no paid placement until UAE advertising approval is confirmed (EDE / Media Council).
export const SPONSORED_ON = false;
/** Cards that must never carry a sponsored product (health-adjacent: shedding, supplements, food, flakes). */
export const NO_SPONSOR = Object.freeze(['flakes', 'trigger', 'supplements', 'biotin', 'ironFood', 'vitD', 'eatEnough']);
export function sponsoredFor(recs = [], catalogue = PRODUCTS, { doctorCard = false, on = SPONSORED_ON } = {}) {
  if (!on || doctorCard) return [];
  const want = new Set(recs.filter(r => !NO_SPONSOR.includes(r.id)).flatMap(r => r.ingredients || []));
  const out = new Map();
  for (const ing of want) for (const p of productsFor(ing, catalogue)) if (p.sponsored === true && !p.ingredients.some(i => MEDICINE_INGREDIENTS.includes(i))) out.set(p.id, { ...p, label: 'Sponsored' });
  return [...out.values()];
}
