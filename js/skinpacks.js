// A simple drawn pack for a product with no clean photo (30 Dec 2026): the shape of its type, with the brand and name in
// plain text. It is plainly a drawing: no logo, no copied label, no picture passed off as the real pack.
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ANY = [
  ['pouch', /sheet|patch|\bmask(s|\(s\))?\b(?!.*(cream|clay|wash|sleep|overnight|night|pack\b))/i], ['jar', /\bjar\b|balm|cream|clay|sleeping|overnight|\bpads?\b|butter/i],
  ['dropper', /serum|ampoule|booster|concentrate|drops|face oil/i], ['pump', /\bpump\b|cleansing (oil|milk|water)|micellar|lotion|milk|emulsion|body/i], ['tube', /foam|\btube\b|scrub|\bgel\b|paste|wash/i], ['bottle', /toner|essence|water|mist|liquid|solution|tonic/i],
];
const BY_KIND = { cleanser: 'tube', toner: 'bottle', exfoliant: 'bottle', serum: 'dropper', moisturiser: 'jar', eye: 'tube', mask: 'pouch' };
/** tube | pump | dropper | jar | bottle | sun | pouch, from what the product is and what its name says. */
export function shapeOf(p) {
  const name = String(p?.name || '');
  if (p?.kind === 'sunscreen') return 'sun';
  if (p?.kind === 'mask') return /cream|clay|sleep|overnight|\bpack\b|pot|gel/i.test(name) && !/sheet|patch/i.test(name) ? 'jar' : 'pouch';
  if (p?.kind === 'serum') return 'dropper';
  if (p?.kind === 'eye') return /patch/i.test(name) ? 'jar' : 'tube';
  return ANY.find(([, r]) => r.test(name))?.[0] || BY_KIND[p?.kind] || 'bottle';
}
const TINT = { cleanser: '#cfe3ec', toner: '#d5e6df', exfoliant: '#e4dbec', serum: '#efdcc7', moisturiser: '#e9e1d6', sunscreen: '#f5e3b3', eye: '#dcdff0', mask: '#d9e8d2' };
// Each shape in a 120 × 160 box: the parts, then where the words go (middle x is always 60).
const DRAW = {
  tube: [c => `<path d="M34 12h52l-5 112H39z" fill="${c}"/><path d="M34 12h52l-.5 9h-51z" fill="#0001"/><rect x="42" y="124" width="36" height="24" rx="4" fill="#fff" stroke="#b9b6b0"/>`, 50, 42],
  sun: [c => `<path d="M34 12h52l-5 112H39z" fill="${c}"/><rect x="42" y="124" width="36" height="24" rx="4" fill="#f0b63c"/><g fill="none" stroke="#c98a12" stroke-width="2.4" stroke-linecap="round"><circle cx="60" cy="34" r="6"/><path d="M60 21v3M60 44v3M47 34h3M70 34h3M51 25l2 2M67 41l2 2M69 25l-2 2M53 41l-2 2"/></g>`, 66, 40],
  pump: [c => `<path d="M56 12h26v7H64v11h-8z" fill="#b9b6b0"/><rect x="48" y="28" width="24" height="12" rx="3" fill="#d8d5cf"/><rect x="30" y="40" width="60" height="110" rx="12" fill="${c}"/>`, 76, 52],
  dropper: [c => `<rect x="52" y="8" width="16" height="22" rx="8" fill="#6d6a66"/><rect x="46" y="28" width="28" height="16" rx="3" fill="#d8d5cf"/><path d="M48 44h24v8c12 3 16 9 16 18v68a12 12 0 0 1-12 12H44a12 12 0 0 1-12-12V70c0-9 4-15 16-18z" fill="${c}"/>`, 88, 48],
  bottle: [c => `<rect x="44" y="12" width="32" height="26" rx="4" fill="#fff" stroke="#b9b6b0"/><rect x="32" y="38" width="56" height="112" rx="12" fill="${c}"/>`, 76, 48],
  jar: [c => `<rect x="18" y="46" width="84" height="26" rx="6" fill="#fff" stroke="#b9b6b0"/><path d="M22 72h76v38a18 18 0 0 1-18 18H40a18 18 0 0 1-18-18z" fill="${c}"/>`, 90, 66],
  pouch: [c => `<rect x="22" y="10" width="76" height="140" rx="4" fill="${c}"/><path d="M22 22h76M22 138h76" stroke="#0002" stroke-dasharray="2 3"/>`, 56, 64],
};
/** Words into at most `max` lines of about `n` letters; a name that goes on ends in "…". */
export function linesOf(text, n, max) {
  const out = []; let l = '';
  for (const w of String(text || '').trim().split(/\s+/)) { if (l && (l + ' ' + w).length > n) { out.push(l); l = ''; } l = l ? l + ' ' + w : w; }
  if (l) out.push(l);
  const cut = out.map(x => (x.length > n + 3 ? x.slice(0, n + 1) + '…' : x));
  return cut.length > max ? [...cut.slice(0, max - 1), cut[max - 1].replace(/…?$/, '…')] : cut;
}
export function packSVG(p) {
  const s = shapeOf(p), [draw, y, w] = DRAW[s], n = Math.max(8, Math.round(w / 4.3));
  const brand = linesOf(p?.brand, Math.round(n * .9), s === 'jar' ? 2 : 3), name = linesOf(p?.name, n, s === 'jar' ? 4 - brand.length : 5);
  const row = (t, i, size, bold) => `<text x="60" y="${y + i}" font-size="${size}"${bold ? ' font-weight="700"' : ''}>${esc(t)}</text>`;
  return `<svg class="sp-draw" data-shape="${s}" viewBox="${s === 'jar' ? '8 32 104 110' : '0 0 120 160'}" aria-hidden="true" focusable="false">${draw(TINT[p?.kind] || '#e2e0dc')}<g class="sp-words" text-anchor="middle" fill="#2b2a28" data-no-ur>${brand.map((t, i) => row(t, i * 9, 8, true)).join('')}${name.map((t, i) => row(t, brand.length * 9 + 2 + i * 8, 6.6)).join('')}</g></svg>`;
}
