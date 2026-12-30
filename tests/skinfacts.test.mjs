// One source of product facts: the verdict, benefits, ingredients, Compare and Browse never disagree. Run: node tests/skinfacts.test.mjs
import fs from 'node:fs';
import * as P from '../js/skinproducts.js';
import * as F from '../js/skinfacts.js';
import { inGroup, splitIngredients, checkIngredients } from '../js/skincare.js';
import { isMedicine } from '../js/skin-rules.js';
let bad = 0; const ok = (n, c, d = '') => { if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  ' + d}`); };
const L = P.decode(JSON.parse(fs.readFileSync(new URL('../data/skin-products.json', import.meta.url)))), src = JSON.parse(fs.readFileSync(new URL('../data/skin-routine-sources.json', import.meta.url)));
const adult = { rx: ['none'] }, preg = { pregnant: true, rx: ['none'] }, teen = { minor: true, rx: ['none'] }, sens = { sensitive: true, rx: ['none'] };
const pad = ', Glycerin, Squalane, Panthenol, Allantoin, Betaine, Trehalose, Tocopherol, Xanthan Gum', it = (name, text, kind = 'serum', x = {}) => ({ id: name, name, brand: '', from: 'me', kind, text, ...x });
const show = l => l.slice(0, 3).map(p => p.name || p).join('; ');

// Fatty alcohols are not drying alcohol: every spelling on every pack.
const names = [...new Set(L.flatMap(P.ingredients))], fatty = names.filter(n => /\b(cetyl|stearyl|cetearyl|cetostearyl|behenyl|myristyl|arachidyl) alcohol/i.test(n) && !/denat/i.test(n));
ok('fatty alcohols are in the list to test', fatty.length >= 6); ok('no fatty alcohol is ever called drying', fatty.every(n => !inGroup(n, 'alcohol', 'dryingAlcohol')), show(fatty.filter(n => inGroup(n, 'alcohol', 'dryingAlcohol'))));
ok('a cream with only fatty alcohols: no drying alcohol, and says so', F.facts(it('C', 'Water, Cetyl Alcohol, Stearyl Alcohol, Cetearyl Alcohol, Behenyl Alcohol' + pad, 'moisturiser'), adult).checks.alcohol === false);
for (const n of ['Alcohol Denat.', 'Alcohol (Denat.)', 'alcool denat', 'SD Alcohol 40-B', 'Denatured Alcohol', 'Alcohol', 'Isopropyl Alcohol']) ok(`${n} is drying alcohol`, inGroup(n, 'alcohol'));
ok('no denatured alcohol on any pack is missed', names.filter(n => /alco\w* ?\(?denat/i.test(n)).every(n => inGroup(n, 'alcohol')));
ok('a name with a comma in it stays whole', splitIngredients('Aqua,1,2-Hexanediol, 2-Bromo-2-Nitropropane-1,3-Diol').join('|') === 'aqua|1,2-hexanediol|2-bromo-2-nitropropane-1,3-diol' && checkIngredients('Aqua, 2-Bromo-2-Nitropropane-1,3-Diol', {}).flags.some(f => f.group === 'formaldehydeReleaser'));

// Every product, for five people: the pieces agree with each other.
for (const [who, w] of [['adult', adult], ['pregnant', preg], ['under 18', teen], ['sensitive', sens], ['prescription', { rx: ['retinoid'] }]]) {
  const A = L.map(p => [p, F.facts(p, w)]);
  ok(`${who}: the word is the same decision as the lists`, A.every(([p, f]) => f.level === P.fit(p, w).level && f.word === (f.level === 'ok' && f.clash.some(c => c.id !== 'noSpf') ? 'Take care' : F.WORD[f.level])));
  ok(`${who}: benefits only when it is fine, four at most`, A.every(([, f]) => f.benefits.length <= 4 && (f.level === 'ok' || !f.benefits.length)));
  ok(`${who}: "no fragrance listed" never with a fragrance under Watch`, A.every(([, f]) => !(f.benefits.includes('No fragrance listed') && f.ingredients.some(i => /^Fragran/.test(i.line)))));
  ok(`${who}: alcohol answer matches the ingredient list`, A.every(([, f]) => f.checks.alcohol !== false || !f.ingredients.some(i => inGroup(i.name, 'alcohol'))));
  ok(`${who}: counts add up`, A.every(([, f]) => f.count.all === f.ingredients.length && f.count.watch === f.ingredients.filter(i => i.tag === 'watch').length));
}
ok('pregnant: a retinoid is Stop, under Watch, never helpful, on every pack', L.filter(p => P.groups(p).includes('retinoid')).every(p => { const f = F.facts(p, preg); return f.level === 'stop' && !f.key.some(k => k.id === 'retinoid') && !f.benefits.length; }));
ok('under 18: no retinoid or AHA is called helpful', L.every(p => !F.facts(p, teen).key.some(k => ['retinoid', 'aha'].includes(k.id))));
ok('sensitive: fragrance means Ask first', L.filter(p => P.scent(p)).every(p => F.facts(p, sens).level !== 'ok'));
ok('a medicine is always Watch', F.facts(it('X', 'Water, Hydroquinone, Azelaic Acid, Benzoyl Peroxide' + pad), adult).ingredients.filter(i => /hydroq|azel|benzoyl/i.test(i.name)).every(i => i.tag === 'watch'));
ok('no list: not checked, nothing claimed', (f => f.level === 'unknown' && !f.benefits.length && f.checks.scent === null && f.checks.alcohol === null)(F.facts(it('Rice cream', '', 'moisturiser'), adult)));
ok('a short list with fragrance says yes, without it says not known', P.scent(it('a', 'Water, Parfum')) === true && P.scent(it('b', 'Water, Glycerin')) === null);

// Wording.
const lines = [...new Set(L.flatMap(p => F.facts(p, { ...sens, itchy: true, darkMarks: true, halal: true, type: 'dry' }).ingredients.map(i => i.line)))].concat(F.HELP.flatMap(h => [h.line, h.good]), Object.values(F.WORD));
ok('no line treats, cures, heals or names a condition', !lines.some(l => /\b(treat|cure|heal|repair|prevent|diagnos|acne|eczema|rosacea|melasma|psoria|anti-?age?ing)/i.test(l)), show(lines.filter(l => /treat|cure|heal|repair|prevent|acne/i.test(l))));
ok('lines are short', lines.every(l => l.length <= 150)); ok('no medicine is listed as helpful', F.HELP.every(h => !isMedicine(h.id)));
ok('every helpful claim has a source we hold', F.HELP.every(h => h.src.length && h.src.every(s => src[s] || F.SOURCES[s])));
ok('open clinical questions get no line', ['Tranexamic Acid', 'Isobutylamido Thiazolyl Resorcinol'].every(n => F.facts(it('T', n + pad), adult).ingredients[0].line === ''));

// Clashes with the member's own products.
const night = { id: 'p1', name: 'Night', kind: 'serum', when: 'pm', text: 'Retinol' + pad }, sun = { id: 'p2', name: 'Sun', kind: 'sunscreen', when: 'am', text: 'Zinc Oxide' + pad }, acid = it('Peel', 'Glycolic Acid' + pad);
ok('acid next to a retinol: says so, with its name', (f => f.clash.some(c => c.id === 'retinoidAcid' && c.with.includes('Night')) && f.word === 'Take care')(F.facts(acid, adult, [night, sun])));
ok('a second retinol that takes the first one\'s place is no clash', !F.facts(it('Retinol 2', 'Retinol' + pad), adult, [night, sun], night).clash.length);
ok('no sunscreen yet: says add one', F.facts(acid, adult, []).clash.some(c => c.id === 'noSpf') && !F.facts(acid, adult, [sun]).clash.length);
ok('a plain cream clashes with nothing', !F.facts(it('Cream', 'Water' + pad, 'moisturiser'), adult, [night, sun]).clash.length);

// A member's correction can add a warning, never remove one.
const wrong = it('Serum', 'Water' + pad, 'serum', { was: 'Water, Retinol' + pad });
ok('corrected list without retinol: still Stop when pregnant', F.facts(wrong, preg).level === 'stop'); ok('corrected list with retinol: Stop', F.facts(it('S', 'Retinol' + pad, 'serum', { was: 'Water' + pad }), preg).level === 'stop');
ok('the page shows the corrected list', !F.facts(wrong, adult).ingredients.some(i => /retinol/i.test(i.name)));

// 29 Dec 2026, second independent check: each fault found has a test.
for (const m of ['Clobetasol Propionate', 'Hydrocortisone', 'Mercury', 'Minoxidil', 'Ketoconazole', 'Tazarotene', 'Isotretinoin']) ok(`${m}: ask first, no praise`, (f => f.level === 'ask' && !f.benefits.length && f.ingredients[0].tag === 'watch')(F.facts(it('M', m + pad), adult)));
const cut = it('S', 'Water' + pad, 'serum', { was: 'Water, Parfum, Methylisothiazolinone, Alcohol Denat.' + pad }); ok('a correction keeps fragrance, allergy and alcohol warnings', (f => f.level === 'ask' && f.react.length === 2 && f.checks.alcohol === true && f.checks.scent === true)(F.facts(cut, sens)));
for (const n of ['Retinyl Linoleate', 'Vitamin A Palmitate', 'Retinolo', 'Retinylpalmitat', 'Palmitate de rétinyle', 'Trétinoïne', 'Isotretinoin', 'Hydrochinon', 'Hidroquinona', 'Benzoylperoxid', 'Peroxyde de benzoyle']) ok(`pregnant: ${n} is not "fine", typed or saved long ago`, F.facts(it('x', P.tidyText(n + pad)), preg).level !== 'ok' && F.facts(it('x', n + pad), preg).level !== 'ok');
ok('a name in other letters: not checked', F.facts(it('x', '레티놀' + pad), preg).level === 'unknown');
ok('"<1%" does not swallow ingredients; a web tag goes', P.tidyText('Water, Peg (<1%), Retinol, Parfum, Linalool (>0.001%), <b>Glycerin</b>') === 'Water, Peg (<1%), Retinol, Parfum, Linalool (>0.001%), Glycerin');
ok('one name a line is a list', P.ingredients(it('x', P.tidyText('Aqua\nGlycerin\nParfum'))).length === 3 && P.scent(it('x', P.tidyText('Aqua\nGlycerin\nParfum'))) === true); ok('a line break inside a name is not a comma', P.tidyText('Aqua, Glycerin, Cetyl\nAlcohol, Squalane') === 'Aqua, Glycerin, Cetyl Alcohol, Squalane');
const ret2 = { id: 'p3', name: 'Second', kind: 'serum', when: 'pm', text: 'Retinol' + pad }, bpo = it('Bp', 'Benzoyl Peroxide' + pad); ok('two retinols both in use: said on the page too', F.facts(ret2, adult, [night, ret2, sun]).clash.some(c => c.id === 'twoRetinoids') && F.facts(night, adult, [night, ret2, sun]).clash.length); ok('retinol and benzoyl peroxide: said', F.facts(bpo, adult, [night, sun]).clash.some(c => c.id === 'retinoidBpo'));
ok('an old sunscreen row with no kind counts', !F.facts(acid, adult, [{ id: 'o', name: 'Sunscreen SPF 50', when: 'am', text: '' }]).clash.some(c => c.id === 'noSpf')); ok('two acids in one, next to a third: said', F.facts(it('P', 'Glycolic Acid, Salicylic Acid' + pad), adult, [{ id: 'l', name: 'L', kind: 'moisturiser', when: 'both', text: 'Lactic Acid' + pad }, sun]).clash.some(c => c.id === 'twoAcids' && c.with.includes('L')));
ok('fragrance in a long run-on piece is still found', ['obf3600524076078', 'obf3661434005534'].every(id => (p => !p || (P.scent(p) === true && F.facts(p, sens).level === 'ask' && F.facts(p, adult).react.length))(L.find(p => p.id === id))));
ok('"none listed" never when any piece says otherwise', L.every(p => P.scent(p) !== false || !/parfum|fragrance|limonene|linalool/i.test(p.text)), show(L.filter(p => P.scent(p) === false && /parfum|fragrance|limonene|linalool/i.test(p.text))));
ok('barcode search works with an own product that has no code', P.search('8801234567893', [it('mine', 'x'), ...L]).length === 0);
for (const n of ['Alcool', 'Alkohol denat', 'Alcohol 95%', 'AlcoholDenat', 'Alcohol-Denat', 'Isopropanol', 'Cetyl Alcohol Alcohol Denat']) ok(`${n}: drying`, inGroup(n, 'alcohol')); for (const n of ['Linalol', 'Duftstoffe', 'Profumo', 'Fragancia']) ok(`${n}: fragrance`, inGroup(n, 'fragrance'));
ok('pregnant: "fine" never with a pregnancy line under Watch', L.every(p => (f => f.level !== 'ok' || !f.ingredients.some(i => /pregnan/i.test(i.line)))(F.facts(p, preg))));
ok('compare says what is in it, also when it is not for you', /Retinoid/.test(F.compare(ret2, acid, preg).find(r => r.name === 'Contains').a));
ok('"Active ingredients: X Inactive ingredients:" keeps X', P.ingredients(it('x', 'Active ingredients: Hydrocortisone 1% Inactive ingredients: Water, Glycerin')).some(i => /Hydrocortisone/.test(i))); ok('after sun and SPF 15 are not sunscreens', P.guessKind('After Sun Lotion') !== 'sunscreen' && P.guessKind('Day cream SPF 15') !== 'sunscreen');

// 29 Dec 2026, seen on the real screen: the results box had the same id as the scalp scanner's, so search filled that hidden box.
{ const { readFileSync, readdirSync } = await import('node:fs'), rd = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), idsOf = t => new Set([...t.matchAll(/\bid="([A-Za-z][\w-]*)"/g)].map(m => m[1]));
  const mineIds = idsOf(rd('js/skinproducts-ui.js')), rest = idsOf(rd('index.html') + readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'skinproducts-ui.js').map(f => rd('js/' + f)).join('\n'));
  ok('no id in the product pop-up is used anywhere else in the app', mineIds.size > 4 && ![...mineIds].some(i => rest.has(i)), [...mineIds].filter(i => rest.has(i)).join()); }

// Adding by hand: other languages, the kind, and a photo of the pack.
ok('typed in French or German: the actives are still found', ['Rétinol', 'Acide salicylique', 'Glykolsäure', 'Hydroquinon', 'Acide azélaïque'].every(t => P.groups(it('x', P.tidyText('Aqua, ' + t))).length === 1));
ok('kind from the name', [['Snail Cream', 'moisturiser'], ['Foam Cleanser', 'cleanser'], ['Relief Sun SPF50', 'sunscreen'], ['Glow Serum', 'serum'], ['Eye cream', 'eye'], ['Sheet mask', 'mask'], ['Zzz', '']].every(([n, k]) => P.guessKind(n) === k));
ok('pack photo: only the ingredient part', P.packText(['Glow Cream 50 ml', 'INGREDIENTS: Aqua, Glycerin,', 'Retinol, Parfum.', 'Directions: use at night', 'Made in Korea']) === 'Aqua, Glycerin, Retinol, Parfum.');
ok('pack photo: no heading, keeps the lines that look like a list', /Retinol/.test(P.packText(['Aqua, Glycerin, Retinol, Parfum, Squalane'])) && P.packText(['Glow Cream', 'Hello']) === '');

// Compare and Browse read the same facts.
const [a, b] = [L.find(p => p.kind === 'moisturiser' && P.scent(p)), L.find(p => p.kind === 'moisturiser' && P.scent(p) === false)], rows = F.compare(a, b, adult), row = n => rows.find(r => r.name === n);
ok('compare: fragrance and the verdict match the pages', row('Fragrance').a === 'Yes' && row('Fragrance').b === 'None listed' && row('For you').a === F.facts(a, adult).word && !row('Fragrance').same);
ok('compare: nothing checked is "Not known", never "None"', F.compare(it('x', ''), a, adult).filter(r => ['Fragrance', 'Drying alcohol', 'Contains', 'To watch'].includes(r.name)).every(r => r.a === 'Not known'));
const c = F.counts(L, { kind: 'serum' }, adult); ok('browse: every count is what the filter then shows', Object.entries(c.from).every(([k, n]) => F.browse(L, { kind: 'serum', from: k }, adult).length === n) && F.HAS.every(k => F.browse(L, { kind: 'serum', has: k }, adult).length === c.has[k]) && F.browse(L, { kind: 'serum', fine: true }, adult).length === c.fine && F.browse(L, { kind: 'serum', plain: true }, adult).length === c.plain);
ok('browse: Korean first; fragrance free has none', F.browse(L, {}, adult)[0].from === 'kr' && F.browse(L, { plain: true }, adult).every(p => P.scent(p) === false));
ok('contains: each ingredient once', (k => new Set(k.map(x => x.id)).size === k.length && k.some(x => x.id === 'retinoid'))(F.contains([night, night, acid], adult)));

// Urdu (29 Dec 2026): every line these pages can say about any product, for every kind of member, has Urdu. A new English line fails here.
{ const { lookup } = await import('../js/ur-cards.js'), A = await import('../js/skinactives.js'), R = await import('../js/skinroutine.js'), said = new Set();
  const say = (...t) => t.flat().filter(Boolean).forEach(x => said.add(String(x).trim()));
  for (const w of [adult, preg, teen, sens, { rx: ['retinoid'] }, { rx: ['cream'] }, { type: 'oily', breakoutProne: true }, { itchy: true }, { held: new Set(['retinoid', 'vitc', 'bha', 'aha']) }])
    for (const p of L) { const f = F.facts(p, w); say(f.word, f.text, f.clash.map(x => x.text), f.benefits, f.ingredients.map(i => i.line)); }
  for (const type of ['oily', 'dry', 'combination', 'normal']) for (const sensitive of ['yes', 'no']) for (const pr of ['no', 'pregnant', 'trying', 'breastfeeding']) for (const minor of [false, true]) for (const cs of [['breakouts', 'pores', 'oil'], ['pigment', 'redness', 'lines', 'dullness']]) {
    const r = R.buildRoutine({ type, sensitive, preg: pr, rx: ['none'], concerns: cs }, { minor, now: Date.now() }); say([...r.am, ...r.pm].flatMap(s => [R.actionFor(s), s.short]), r.left, r.notes, r.ask); }
  say(Object.values(P.FROM), Object.values(P.KIND_NAME), F.contains(L.slice(0, 400), adult, 99).map(h => h.name), F.compare(L[0], L[5], adult).flatMap(r => [r.name]), Object.values(A.GUIDE).filter(g => !g.medicine).map(g => g.line));
  const none = [...said].filter(t => /[A-Za-z]{2}/.test(t) && lookup(t) == null); ok(`Urdu for every line the skin pages can say (${said.size})`, said.size > 100 && !none.length, none.slice(0, 5).join(' | ')); }

// 30 Dec 2026: the words promise only what was checked: no clash with what the member told the app.
{ const p = L.find(q => q.from === 'kr' && F.facts(q, adult).level === 'ok'), w = { ...adult, failed: new Set([p.id]) }, f = F.facts(p, w);
  ok('nothing says "fine"', !Object.values(F.WORD).some(x => /fine/i.test(x)) && F.WORD.ok === 'No clash found');
  ok('a fail shows her own word, no praise', f.word === 'Fail' && !f.benefits.length && F.compare(p, L[1], w)[0].a === 'Fail');
  ok('a fail that is also not safe still says Stop', F.facts({ ...p, id: 'z', text: p.text + ', Retinol' }, { ...preg, failed: new Set(['z']) }).word === 'Stop');
  ok('a fail is not counted or shown under "No clash"', !F.browse(L, { fine: true }, w).includes(p) && F.counts(L, {}, w).fine === F.counts(L, {}, adult).fine - 1);
  for (const who of [adult, sens, teen, preg]) ok('"No clash found" only with a whole list that was read', L.every(q => (g => g.word !== 'No clash found' || (g.full && P.scent(q) != null && q.text))(F.facts(q, who)))); }

console.log(bad ? `${bad} failed` : 'skin facts: all passed'); process.exit(bad ? 1 : 0);
