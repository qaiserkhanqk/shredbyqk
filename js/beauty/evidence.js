// Shared beauty module (skin and hair): evidence levels, the evidence card, and the product / "Sponsored" model.
// Pure (returns HTML strings, no DOM). Used by js/skincheck-ui.js; built to be reused by the hair feature.
//
// API
//   LEVELS                      { strong, moderate, guidance, limited, none } → { label, rank, text }
//   rank(recs)                  sorts recommendations by evidence (strong first), then by relevance (rec.weight).
//                               Sponsored products are NEVER passed through here: they can't change the order.
//   evidenceCard(rec)           HTML for one recommendation: title and one short line; why, cautions and sources folded under "More" (no level label shown),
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

// Shown to the user (QK 2026-12-10): one short line, the rest folded under "More". No evidence-level label on screen;
// rec.level still orders the cards (rank) and stays in the data for QK and the docs.
const firstSentence = t => { const m = String(t || '').match(/^.*?[.!?](\s|$)/); return m ? m[0].trim() : String(t || ''); };
const SAFETY = /pregnan|breastfeed|under 18|parent or carer|prescription/i;
export function evidenceCard(rec) {
  const line = firstSentence(rec.body), rest = String(rec.body || '').slice(line.length).trim();
  const keep = (rec.cautions || []).filter(c => SAFETY.test(c)), fold = (rec.cautions || []).filter(c => !SAFETY.test(c));
  const more = rest || rec.why?.length || fold.length || rec.sources?.length;
  return `<article class="ev-card" data-rec="${esc(rec.id)}">
    <b>${esc(rec.title)}</b>
    ${line ? `<p class="small" style="margin:0">${esc(line)}</p>` : ''}
    ${keep.map(c => `<p class="small plan-short ev-caution" style="margin:0">${esc(c)}</p>`).join('')}
    ${more ? `<details class="ev-src"><summary class="linkbtn small">More</summary><div class="stack" style="gap:4px;margin-top:4px">
      ${rest ? `<p class="small" style="margin:0">${esc(rest)}</p>` : ''}
      ${rec.why?.length ? `<p class="muted small ev-why" style="margin:0">Why: ${rec.why.map(esc).join('; ')}.</p>` : ''}
      ${fold.map(c => `<p class="small ev-caution" style="margin:0">${esc(c)}</p>`).join('')}
      ${rec.sources?.length ? `<ul class="sk-list">${rec.sources.map(x => `<li class="muted small">${esc(x.text)}</li>`).join('')}</ul>` : ''}</div></details>` : ''}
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
// QK, 18 Dec 2026: "switch on each and every feature of the app", sponsored placement included (owner's decision,
// against the 9 Dec compliance hold above; still never with a doctor card or on NO_SPONSOR cards).
// 23 Dec 2026 (audit 04, finding 6): the two notes above are resolved like this. The owner's switch stays ON, but a
// sponsored product can only show when BOTH exist: a catalogue (PRODUCTS is empty today) and a recorded advertising
// approval for the disclosure wording. Until then the effective switch is off, so shipping a catalogue by itself can
// never start paid placement. Fill SPONSORED_APPROVAL only with a real approval reference; never to pass a test.
export const SPONSORED_OWNER_SWITCH = true;
export const SPONSORED_APPROVAL = Object.freeze({ ref: null, on: null }); // e.g. { ref: 'UAE Media Council permit no. ...', on: '2027-01-15' }
export const sponsoredAllowed = (catalogue = PRODUCTS, approval = SPONSORED_APPROVAL, owner = SPONSORED_OWNER_SWITCH) => !!(owner && catalogue?.length > 0 && approval?.ref && approval?.on);
export const SPONSORED_ON = sponsoredAllowed();
/** Cards that must never carry a sponsored product (health-adjacent: shedding, supplements, food, flakes). */
export const NO_SPONSOR = Object.freeze(['flakes', 'trigger', 'supplements', 'biotin', 'ironFood', 'vitD', 'eatEnough']);
export function sponsoredFor(recs = [], catalogue = PRODUCTS, { doctorCard = false, on = SPONSORED_ON } = {}) {
  if (!on || doctorCard) return [];
  const want = new Set(recs.filter(r => !NO_SPONSOR.includes(r.id)).flatMap(r => r.ingredients || []));
  const out = new Map();
  for (const ing of want) for (const p of productsFor(ing, catalogue)) if (p.sponsored === true && !p.ingredients.some(i => MEDICINE_INGREDIENTS.includes(i))) out.set(p.id, { ...p, label: 'Sponsored' });
  return [...out.values()];
}
