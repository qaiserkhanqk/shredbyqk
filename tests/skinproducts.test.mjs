// Skin products: what may be offered, to whom, similar products, ingredient links. Run: node tests/skinproducts.test.mjs
import fs from 'node:fs';
import * as P from '../js/skinproducts.js';
import { packSVG, shapeOf } from '../js/skinpacks.js';
import { checkClashes } from '../js/skinactives.js';
let bad = 0; const ok = (n, c, d = '') => { if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  ' + d}`); };
const file = JSON.parse(fs.readFileSync(new URL('../data/skin-products.json', import.meta.url))), L = P.decode(file);
const none = { rx: ['none'] }, preg = { pregnant: true, rx: ['none'] }, teen = { minor: true, rx: ['none'] };
ok('list: over 1,000, Korean over 150, ids unique', L.length > 1000 && L.filter(p => p.from === 'kr').length > 150 && new Set(L.map(p => p.id)).size === L.length, `${L.length} ${new Set(L.map(p => p.id)).size}`);
ok('credit and licence travel with the file', /Open Beauty Facts/.test(file.source) && /ODbL/.test(file.licence));
ok('no price, star or review is stored', file.products.every(p => Object.keys(p).every(k => 'c o b n k t f s d w v u a'.split(' ').includes(k))));
// 30 Dec 2026 (QK: no hands, no shelves). A picture is one we looked at, in the app; everything else is a drawn pack.
{ const cuts = JSON.parse(fs.readFileSync(new URL('../tools/skin-cutouts.json', import.meta.url))), dir = new URL('../img/skin/', import.meta.url), files = fs.readdirSync(dir).filter(f => f.endsWith('.webp')), picked = new Set(cuts.clean), pics = L.filter(p => p.pic);
  ok('every picture is a chosen file in the app', pics.length > 500 && pics.every(p => p.pic === `img/skin/${p.code}.webp` && picked.has(p.code) && files.includes(`${p.code}.webp`)), pics.find(p => !files.includes(`${p.code}.webp`))?.name);
  ok('no picture file without a product', files.every(f => pics.some(p => p.pic.endsWith(f))));
  ok('pictures stay light: under 90 KB each, 24 MB in all', files.every(f => fs.statSync(new URL(f, dir)).size < 90e3) && files.reduce((n, f) => n + fs.statSync(new URL(f, dir)).size, 0) < 24e6);
  ok('the credit says where from, which licence, and what was changed', /Open Beauty Facts/.test(fs.readFileSync(new URL('CREDITS.txt', dir), 'utf8')) && /CC BY-SA 3\.0/.test(fs.readFileSync(new URL('CREDITS.txt', dir), 'utf8')) && /What was changed/.test(fs.readFileSync(new URL('CREDITS.txt', dir), 'utf8')));
  ok('a photo that is not face care takes the product off the list', cuts.notface.every(c => !L.some(p => p.code === c)));
  const drawn = L.filter(p => !p.pic).map(packSVG); ok('every other product has a drawn pack with its words, and no picture inside', drawn.every(s => /<text /.test(s) && !/<image|href|undefined|NaN/.test(s)));
  ok('each type has its own shape', [['cleanser', 'Foam', 'tube'], ['cleanser', 'Cleansing oil', 'pump'], ['serum', 'X', 'dropper'], ['moisturiser', 'Cream', 'jar'], ['sunscreen', 'Sun cream', 'sun'], ['mask', 'Sheet mask', 'pouch'], ['toner', 'Toner', 'bottle']].every(([kind, name, s]) => shapeOf({ kind, name }) === s));
  ok('a name cannot break out of the drawing', !/<img/.test(packSVG({ kind: 'serum', brand: '<img src=x>', name: '"><img src=x>' }))); }
// Each photo says what it is, where it came from and why we may show it. A brand's or a partner's photo is new data, not a new screen.
{ const src = { open: { may: 'open licence' }, acme: { may: 'brand' }, feed: { may: 'partner feed' }, shop: { may: '' } }, one = f => P.decode({ photoSources: src, products: [{ c: '1', o: 'kr', b: 'B', n: 'N', k: 'serum', d: '2026-12-30', f }] })[0], ph = (m, p = m + '.webp') => ({ p, m });
  ok('the best permitted photo is shown: brand, then partner feed, then open licence', one([ph('open'), ph('feed'), ph('acme')]).photo.by === 'acme' && one([ph('open'), ph('feed')]).photo.by === 'feed' && one([ph('open')]).photo.by === 'open');
  ok('a photo without permission, or from nobody we know, is never shown', one([ph('shop')]).pic === null && one([ph('nobody')]).pic === null && one([ph('shop'), ph('open')]).photo.by === 'open' && one().pic === null);
  ok('a photo is a file in the app, never an address or a path out of the folder', ['https://x.test/a.webp', '../a.webp', 'a.svg'].every(p => one([ph('open', p)]).pic === null));
  ok('every photo in the list names a source that has permission, a licence and a link', file.products.flatMap(p => p.f || []).every(x => (s => s && ['brand', 'partner feed', 'open licence'].includes(s.may) && s.name && s.licence && /^https:/.test(s.url))(file.photoSources[x.m]))); }
ok('every product says where it is from and when it was read', L.every(p => /^20\d\d-\d\d-\d\d$/.test(p.date) && p.date <= file.built && (p.code || p.label)));
ok('US FDA rows: whole list, their own link, no barcode', (f => f.length > 40 && f.every(p => /^[0-9a-f-]{36}$/.test(p.label) && !p.code && !p.pic && P.listed(p)))(L.filter(p => p.label)));
ok('more Korean brands', new Set(L.filter(p => p.from === 'kr').map(p => p.brand)).size >= 80);
ok('a looked-up barcode never brings a photo', !('pic' in P.fromOBF({ product: { product_name: 'Rice cream', image_front_small_url: 'https://images.openbeautyfacts.org/images/products/1.jpg' } })));
const steps = [{ slot: 'cleanse', id: 'cleanse' }, { slot: 'moisturise', id: 'moisturise' }, { slot: 'spf', id: 'spf' }, ...['niacinamide', 'vitc', 'retinoid', 'bha', 'aha'].map(g => ({ slot: 'treat', id: g, guide: g }))];
for (const s of steps) { const r = P.forStep(s, none, L); ok(`step ${s.id}: has products`, r.length >= 3, String(r.length)); }
ok('Korean first', P.forStep(steps[0], none, L)[0].from === 'kr');
const everyOffer = who => [...steps.flatMap(s => P.forStep(s, who, L, 9999)), ...['retinoid', 'aha', 'bha', 'vitc', 'azelaic', 'bpo', 'niacinamide'].flatMap(g => P.withIngredient(g, who, L, 9999)), ...L.filter((p, i) => i % 9 === 0).flatMap(p => P.similar(p, who, L, 99).map(x => x.p))];
const g = (p, x) => P.groups(p).includes(x);
ok('pregnant: no retinoid or salicylic acid offered anywhere', everyOffer(preg).every(p => !g(p, 'retinoid') && !g(p, 'bha')));
ok('under 18: no retinoid or AHA offered anywhere', everyOffer(teen).every(p => !g(p, 'retinoid') && !g(p, 'aha')));
ok('a medicine is never offered', everyOffer(none).every(p => !['azelaic', 'bpo', 'hydroquinone'].some(x => g(p, x))));
ok('no ingredient list: never offered', everyOffer(none).every(P.listed));
ok('prescription: no strong active offered', everyOffer({ rx: ['retinoid'] }).every(p => !['retinoid', 'aha', 'bha', 'vitc'].some(x => g(p, x))));
ok('held active is not offered', everyOffer({ rx: [], held: new Set(['retinoid']) }).every(p => !g(p, 'retinoid')));
const ret = L.find(p => p.brand === 'COSRX' && /Retinol/.test(p.name));
ok('fit: retinol and pregnant says stop', P.fit(ret, preg).level === 'stop'); ok('fit: retinol for an adult is fine', P.fit(ret, none).level === 'ok');
ok('fit: name alone still stops ("Retinol", no list)', P.fit({ name: 'Retinol cream', kind: 'moisturiser', text: '' }, preg).level === 'stop');
ok('fit: no list says not checked', P.fit({ name: 'Rice cream', kind: 'moisturiser', text: '' }, none).level === 'unknown');
const src = L.find(p => p.brand === 'Torriden' && p.kind === 'serum' && P.listed(p)), sim = P.similar(src, none, L);
ok('similar: same kind, not itself, best first', sim.length > 0 && sim.every(x => x.p.kind === 'serum' && x.p.id !== src.id && x.same <= x.of) && sim.every((x, i) => !i || Math.round(sim[i - 1].score * 20) >= Math.round(x.score * 20)), JSON.stringify(sim[0]));
ok('similar to a retinol product keeps retinol', P.similar(ret, none, L).every(x => g(x.p, 'retinoid')));
const tinted = { name: 'Day cream', brand: '', kind: 'moisturiser', text: 'Water, Glycerin, Titanium Dioxide, Zinc Oxide, Squalane, Tocopherol' }, night = { name: 'Night', when: 'pm', text: 'retinol' };
ok('titanium dioxide in a cream does not hide "add a sunscreen"', checkClashes([night, { name: tinted.name, when: 'am', text: tinted.text, kind: 'moisturiser' }], {}).some(c => c.id === 'noSpf'));
ok('a real sunscreen does', !checkClashes([night, { name: 'Sun', when: 'am', text: tinted.text, kind: 'sunscreen' }], {}).some(c => c.id === 'noSpf'));
ok('search: words in any order, accents folded', P.search('serum torriden', L).length > 0 && P.search('biore', L).length > 0);
ok('search: barcode, with or without a leading zero', P.search(ret.code, L)[0]?.id === ret.id && P.search('0' + ret.code, L)[0]?.id === ret.id);
ok('search: nothing found is an empty list', P.search('zzqq', L).length === 0);
ok('mine: a cleanser fills Cleanse, a retinol fills only the retinoid step', P.mineFor(steps[0], 'am', [{ ...L.find(p => p.kind === 'cleanser'), when: 'both' }]) && !P.mineFor(steps[3], 'pm', [{ ...ret, when: 'pm' }]) && P.mineFor(steps[5], 'pm', [{ ...ret, when: 'pm' }]));
ok('prescription step never gets a product', P.forStep({ slot: 'treat', id: 'rx' }, none, L).length === 0);
ok('sunscreen names under SPF 30 are not sunscreens', L.filter(p => p.kind === 'sunscreen').every(p => { const m = p.name.match(/SPF\s*(\d+)/i); return !m || +m[1] >= 30; }));
// 29 Dec 2026, independent check: each fault found gets a test over the whole list, not one example.
const all3 = [...everyOffer(none), ...everyOffer(preg), ...everyOffer(teen)], textOf = p => `${p.name} ${p.text}`;
const missed = L.filter(p => /\bretin(?!a\b|ue|oid-free)|adapalen|tretin|tazarot|trifarot/i.test(textOf(p)) && !g(p, 'retinoid')); ok('no retinoid name is missed', !missed.length, missed.slice(0, 4).map(p => p.name + ': ' + (textOf(p).match(/\S*(?:retin|adapalen|tretin|tazarot)\S*/i) || [])[0]).join('; '));
ok('adapalenate reads as a retinoid', P.fit({ name: 'Gel cream', kind: 'moisturiser', text: 'Water, Oleyl Adapalenate' }, preg).level === 'stop');
const loud = L.filter(p => p.kind !== 'sunscreen' && !checkClashes([night, { ...p, when: 'both' }], {}).some(c => c.id === 'noSpf')); ok('no cream or cleanser silences "add a sunscreen"', !loud.length, loud.slice(0, 3).map(p => p.name).join('; '));
ok('every sunscreen does count', L.filter(p => p.kind === 'sunscreen').every(p => P.groups(p).includes('spf')));
ok('no hair dye or lightener is in the list', !L.some(p => /toluene-2,5-diamine|phenylenediamine|resorcinol|hydrogen peroxide/i.test(p.text)));
const hairy = all3.filter(p => /elvital|nutrisse|shav|rasier|scrub|leave.?in|lash|doposole|cheek/i.test(p.name)); ok('no hair, shaving, scrub or make-up product is offered', !hairy.length, hairy[0]?.name);
ok('a short "active ingredients" box is not a full list', !P.listed({ name: 'x', text: 'Avobenzone 3%, Homosalate 10%, Octisalate 5%, Octocrylene 7%' }));
ok('a treat step offers products led by that ingredient', steps.filter(s => s.guide).every(s => P.forStep(s, none, L, 999).every(p => P.leads(p, s.guide))));
const it = (kind, name, text, when = 'both') => ({ id: name, name, kind, brand: '', text, when }), pad = ', Water, Glycerin, Squalane, Panthenol, Allantoin, Betaine, Trehalose, Tocopherol';
const cream = it('moisturiser', 'Panthenol cream', 'Niacinamide' + pad), nia = it('serum', 'Niacinamide 15', 'Niacinamide' + pad, 'am'), rets = it('serum', 'Retinol serum', 'Retinol' + pad), retc = it('moisturiser', 'Retinol night cream', 'Retinol' + pad, 'pm'), duo = it('serum', 'C and B3', 'Ascorbic acid, Niacinamide' + pad);
ok('a niacinamide cream stays the moisturiser: the serum does not take its place', !P.replaces(nia, cream, none) && P.mineFor(steps[1], 'am', [cream, nia]) === cream && P.mineFor(steps[3], 'am', [cream, nia]) === nia);
ok('a retinol serum never takes the niacinamide place, and is always evening', !P.replaces(rets, nia, none) && P.whenFor(rets, 'am', nia) === 'pm');
ok('a retinol cream fills the retinoid step, not Moisturise', !P.mineFor(steps[1], 'pm', [retc]) && P.mineFor(steps[5], 'pm', [retc]) === retc);
ok('a two-in-one is not swapped for a product that covers one', !P.replaces(nia, duo, none) && P.replaces(duo, nia, none));
ok('a product that does not suit never swaps anything out', !P.replaces(rets, { ...rets, id: 'o' }, preg));
ok('same kind swaps', P.replaces(it('cleanser', 'B', 'Water' + pad), it('cleanser', 'A', ''), none));
ok('old products saved by hand are never touched', !P.mineFor(steps[5], 'pm', [{ id: 'p1', name: 'Retinol', when: 'pm', text: 'retinol' }]));
const odd = L.filter(p => /shampoo|toothpaste|deodor|mascara|lipstick|diaper|mouthwash/i.test(p.name)); ok('no hair, teeth, make-up or baby products', !odd.length, odd.slice(0, 5).map(p => p.name).join('; '));
// 30 Dec 2026. What the member marked as a fail is never offered again, and never called fine.
{ const w = { ...none, failed: new Set([sim[0].p.id]) }, night = { slot: 'treat', guide: 'retinoid', short: 'Retinoid' }, off = P.forStep(night, none, L);
  ok('a fail is not offered in Similar products', !P.similar(src, w, L).some(x => x.p.id === sim[0].p.id));
  ok('a fail is not offered for a step', off.length > 1 && !P.forStep(night, { ...none, failed: new Set([off[0].id]) }, L).some(p => p.id === off[0].id));
  ok('a fail is not offered under an ingredient', (l => !P.withIngredient('niacinamide', { ...none, failed: new Set([l[0].id]) }, L).some(p => p.id === l[0].id))(P.withIngredient('niacinamide', none, L))); }
// A list that is only partly there, or mixed up with other text, is never "no clash found".
{ const full = 'Water, Glycerin, Squalane, Panthenol, Allantoin, Betaine, Trehalose, Tocopherol, Xanthan Gum, Carbomer', it = text => ({ id: 'x' + text.length, name: 'Cream', brand: '', from: 'me', kind: 'moisturiser', text }), lv = (t, w = none) => P.fit(it(t), w).level;
  ok('a whole list can be checked', lv(full) === 'ok');
  for (const [n, t] of [['none', ''], ['three names', 'Water, Glycerin, Squalane'], ['cut short with dots', full + ', Sodium...'], ['cut at a comma', full + ','], ['cut in a bracket', full + ', Olea (Olive'], ['key ingredients only', 'Key ingredients: ' + full], ['active ingredients only', 'Active ingredients: ' + full], ['starts in the directions', 'Massage gently over the face, rinse with warm water, ' + full], ['a long piece we cannot read', full + ', ' + 'abcdefghi '.repeat(10)]])
    for (const [m, w] of [['anyone', none], ['sensitive', { ...none, sensitive: true }], ['under 18', { ...none, minor: true }]]) ok(`${n}, ${m}: not checked`, lv(t, w) === 'unknown', lv(t, w));
  ok('a warning in a part list still counts', lv('Water, Retinol', { ...none, pregnant: true }) === 'stop' && lv('Water, Parfum, Glycerin', { ...none, sensitive: true }) === 'ask');
  ok('active and inactive parts together are a whole list', lv('Active ingredients: Zinc Oxide 10% Inactive ingredients: ' + full) === 'ok'); }
{   const [a, b] = [{ ...src, id: 'a', brand: 'A', pic: null }, { ...src, id: 'b', brand: 'B', pic: 'x' }], far = { ...src, id: 'c', brand: 'C', pic: 'x', text: src.text.split(',').slice(0, Math.ceil(src.text.split(',').length * .7)).join(',') + ', Snail Secretion Filtrate, Honey Extract, Rice Extract, Kaolin' };
  ok('equal products: the one with a picture first; a closer match still beats a picture', P.similar(src, none, [a, b, far]).map(x => x.p.id).join('') === 'bac', P.similar(src, none, [a, b, far]).map(x => x.p.id + x.score).join());
  ok('nothing that is not skincare', !L.some(p => /colorista|nail (polish|colou?r|varnish)/i.test(p.name))); }
// 30 Dec 2026: label text once ran on after some lists (A'pieu 8806185780285 ended in "DIRECTIONS"). The build tool cuts it or drops the list.
{ const HEADING = /\b(ingr[eé]dients?|directions?|how to use|other information|warnings?|cautions?|precautions?|questions?|comments|purpose|made in|distributed|manufactured|keep out|please be aware|trademark|read more|rinse|drug facts)\b|www|https?:|\.com\b/i, bad = file.products.filter(p => HEADING.test(p.t || ''));
  ok('no ingredient list holds a label heading or a web address', !bad.length, bad.map(p => `${p.b} ${p.c}`).join(', '));
  const at = c => file.products.find(p => p.c === c);
  ok("A'pieu coffee mask: only its ingredients", /^WATER/.test(at('8806185780285').t) && /HYDROLYZED COLLAGEN$/.test(at('8806185780285').t));
  ok('Thank You Farmer sunscreen: filters and the rest as one list', /^Homosalate, Ethylhexyl salicylate, WATER/.test(at('3009df84-4ca7-e170-e063-6294a90a1578').t));
  ok('a list that cannot be cut out cleanly is left out: not checked', !at('3606000559950').t && P.fit(L.find(p => p.code === '3606000559950'), none).level === 'unknown'); }
// A medicine is never offered: benzoyl peroxide and azelaic acid products are in the list only so a member who owns one can find it.
{ const med = L.filter(p => P.fit(p, none).text === 'Ask a pharmacist first.'), ids = new Set(med.map(p => p.id));
  ok('the CeraVe benzoyl peroxide wash and the azelaic acid products ask a pharmacist', ['3606000512238', '8809640737190', '8800307373157', '8809640739019', '3337875920742'].every(c => ids.has('obf' + c)), [...ids].join());
  const whos = [none, { ...none, sensitive: true }, { ...none, type: 'oily', breakoutProne: true }, { ...none, darkMarks: true }], steps = ['cleanse', 'moisturise', 'spf'].map(slot => ({ slot, id: slot })).concat(['retinoid', 'aha', 'bha', 'vitc', 'niacinamide', 'azelaic', 'bpo'].map(g => ({ slot: 'treat', id: g, guide: g })));
  const shown = whos.flatMap(w => [...steps.flatMap(s => P.forStep(s, w, L, 9999)), ...['retinoid', 'aha', 'bha', 'vitc', 'niacinamide', 'azelaic', 'bpo'].flatMap(g => P.withIngredient(g, w, L, 9999)), ...med.flatMap(m => P.similar(m, w, L, 9999).map(x => x.p)), ...L.filter(p => med.some(m => m.kind === p.kind)).slice(0, 150).flatMap(p => P.similar(p, w, L, 9999).map(x => x.p))]);
  ok('no medicine in any step, ingredient or similar list, for anyone', shown.length > 500 && !shown.some(p => ids.has(p.id)), shown.length); }
// Members rarely type the apostrophe: "loreal" once found 2 products.
for (const [q, b] of [['loreal', "L'Oréal Paris"], ["l'oréal", "L'Oréal Paris"], ['l oreal', "L'Oréal Paris"], ['ponds', "Pond's"], ['kiehls', "Kiehl's"], ['apieu', "A'pieu"]]) { const all = L.filter(p => p.brand === b).length, got = P.search(q, L, { max: 9999 }).filter(p => p.brand === b).length; ok(`search "${q}" finds every ${b}`, all > 0 && got === all, `${got} of ${all}`); }
// If a brand objects, one switch turns photos into drawn packs.
{ const n = off => P.decode({ ...file, photosOff: off }).filter(p => p.pic), all = n(false).length;
  ok('photosOff: true hides every photo, a brand name only that brand', all > 500 && !n(true).length && n(['CeraVe']).length < all && !n(['CeraVe']).some(p => p.brand === 'CeraVe')); }
console.log(bad ? `${bad} failed` : 'skin products: all passed'); process.exit(bad ? 1 : 0);
