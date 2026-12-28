// Quantities and ingredient safety (owner's brief §1A, 17 Dec 2026). One tokenizer (js/quantity.js) reads every
// supplement amount and ingredient list in js/supplements.js and js/suppcheck.js.
// Reproduced defect: "Vitamin D3 5,000 IU" was read as 5 IU (the comma was taken as an ingredient separator), so the
// daily totals and the over-the-upper-limit warning went wrong.
// Run: node tests/supp-quantities.test.mjs
import * as SU from '../js/supplements.js';
import * as SC from '../js/suppcheck.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const Q = await import('../js/quantity.js').catch(() => null);
ok(Q, 'js/quantity.js exists (one tokenizer for every split path)');

// ---- 1. the reproduced case ----
{
  const grouped = SU.contents('Vitamin D3 5,000 IU'), plain = SU.contents('Vitamin D3 5000 IU');
  eq(grouped, [{ key: 'vitd', amount: 5000 }], 'label contents: "Vitamin D3 5,000 IU" is 5,000 IU, not 5');
  eq(grouped, plain, 'label contents: grouped and ungrouped give the same');
  const multi = g => [{ name: 'Multivitamin', dose: '1 tablet', contains: `Vitamin D3 ${g} IU, magnesium 100 mg` }];
  const tg = SU.totals(multi('5,000')), tp = SU.totals(multi('5000'));
  eq(tg.find(x => x.key === 'vitd')?.amount, 5000, 'totals: the multivitamin adds 5,000 IU of vitamin D');
  ok(tg.find(x => x.key === 'vitd')?.over, 'totals: 5,000 IU is above the 4,000 IU upper limit');
  eq(tg, tp, 'totals: grouped and ungrouped give identical rows');
  eq(tg.find(x => x.key === 'magnesium')?.amount, 100, 'totals: the second ingredient is still split off');
  const both = g => [{ name: 'Vitamin D3', dose: '2000 IU' }, ...multi(g)];
  ok(SU.clashes(both('5,000')).some(x => x.id === 'vitd' && x.level === 'warn'), 'clashes: grouped 5,000 IU + 2,000 IU warns');
  eq(SU.clashes(both('5,000')), SU.clashes(both('5000')), 'clashes: grouped and ungrouped give identical lines');
  // suppcheck (Check what I take)
  const a = SC.parseLabel('Vitamin D3 5,000 IU, magnesium 100 mg'), b = SC.parseLabel('Vitamin D3 5000 IU, magnesium 100 mg');
  eq(a.map(i => [i.name, i.amount, i.unit]), [['Vitamin D3', 5000, 'IU'], ['magnesium', 100, 'mg']], 'parseLabel: 5,000 IU stays one amount and the list still splits');
  eq(a.map(i => [i.name, i.amount, i.unit]), b.map(i => [i.name, i.amount, i.unit]), 'parseLabel: grouped = ungrouped');
  const P = ings => [{ id: 'm', product: 'Multi', reason: 'general', perDay: 1, confirmed: true, ingredients: ings }];
  const ADULT = { age: 30, sex: 'male', flags: [], confirmedNone: true, trains: true };
  const ra = SC.assess(P(a), ADULT), rb = SC.assess(P(b), ADULT);
  eq(ra.products[0].rows[0].verdict, 'over', 'assess: 5,000 IU of vitamin D is above the upper level');
  eq(JSON.stringify(ra), JSON.stringify(rb), 'assess: grouped and ungrouped give identical results, warnings and summaries');
  eq(SC.counts(ra), SC.counts(rb), 'assess: the verdict summary is identical');
  for (const [g, u] of [['5,000 IU', '5000 IU'], ['5 000 IU', '5000 IU'], ['5 000 IU', '5000 IU'], ['1,000 mcg', '1000 mcg']]) {
    const c = { age: 30, flags: [] };
    eq(SU.check({ name: 'Vitamin D3', dose: g }, c), SU.check({ name: 'Vitamin D3', dose: u }, c), `check: "${g.replace(' ', '·')}" and "${u}" give the same verdict`);
  }
  eq(SU.check({ name: 'Vitamin D3', dose: '5,000 IU' }, { age: 30, flags: [] }).kind, 'above', 'check: 5,000 IU is above the usual dose');
  eq(JSON.stringify(SC.fromMine(multi('5,000')).map(p => p.ingredients.map(i => [i.amount, i.unit]))), JSON.stringify(SC.fromMine(multi('5000')).map(p => p.ingredients.map(i => [i.amount, i.unit]))), 'fromMine: grouped = ungrouped');
}

// ---- 1b. the guide's own dose wording (a range) keeps its old reading; the same range typed by a person is unclear ----
{
  // 20 Dec 2026 (QK's final decision, pre-launch brief §4): a verdict needs the health question answered, so this reading
  // test uses a confirmed adult; the unanswered case is in tests/supp-eligibility.test.mjs.
  const c = { age: 30, flags: [], confirmedNone: true }, dose = '1,000–2,000 IU (25–50 µg) a day';
  eq(SU.check({ name: 'Vitamin D3', dose, guide: true }, c).kind, 'ok', 'guide item: its range reads as before (no correction asked for)');
  eq(SU.totals([{ name: 'Vitamin D3', dose, guide: true }]).find(x => x.key === 'vitd')?.amount, 1000, 'guide item: counted at the low end, as before');
  eq(SU.check({ name: 'Vitamin D3', dose }, c).kind, 'unclear', 'typed range: the app asks for one amount');
}

// ---- 2. grouping forms that are not ambiguous ----
for (const [txt, want] of [['5,000 IU', 5000], ['5 000 IU', 5000], ['5 000 IU', 5000], ['5 000 IU', 5000], ['5 000 IU', 5000],
  ['1,000.5 mg', 1000.5], ['1.000,5 mg', 1000.5], ['1 000,5 mg', 1000.5], ['1,000,000 IU', 1000000], ['2000iu', 2000], ['0.4 g', 0.4], ['1.5 mg', 1.5]]) {
  const q = Q?.readQuantity(txt);
  eq([q?.status, q?.amount], ['ok', want], `readQuantity "${txt.replace(/[   ]/g, '·')}"`);
}
for (const [txt, unit] of [['50 mcg', 'µg'], ['50 µg', 'µg'], ['50 μg', 'µg'], ['50 ug', 'µg'], ['1000 I.U.', 'IU'], ['100 MG', 'mg'], ['5 g', 'g']])
  eq(Q?.readQuantity(txt)?.unit, unit, `label abbreviation "${txt}" → ${unit}`);

// ---- 3. real lists still split; names keep their digits ----
{
  const p = SC.parseLabel('Vitamin D3 2000 IU, magnesium 100 mg');
  eq(p.map(i => [i.name, i.amount, i.unit]), [['Vitamin D3', 2000, 'IU'], ['magnesium', 100, 'mg']], 'a real list splits on ", "');
  const q = SC.parseLabel('Vitamin D3 2000 IU,magnesium 100 mg;Zinc 15 mg\nVitamin B12 500 mcg\nOmega-3 1,000 mg\nMK-7 100 mcg\n5-MTHF 400 mcg');
  eq(q.map(i => [i.amount, i.unit]), [[2000, 'IU'], [100, 'mg'], [15, 'mg'], [500, 'µg'], [1000, 'mg'], [100, 'µg'], [400, 'µg']], 'mixed separators; digits in names (D3, B12, Omega-3, MK-7, 5-MTHF) are not amounts');
  eq(SC.parseLabel('Vitamin D 5 000 IU')[0].amount, 5000, '"Vitamin D 5 000 IU": space-grouped thousands');
  eq(SC.parseLabel('Omega-3 1000 mg (EPA 300 mg, DHA 200 mg)').length, 1, 'a comma inside brackets does not split (no double counting of EPA/DHA)');
  eq(SU.contents('Vitamin D3 1000 IU, omega-3 500 mg'), [{ key: 'vitd', amount: 1000 }, { key: 'omega3', amount: 500 }], 'contents: "D3" is not read as 3 IU (kept)');
  const dbl = SC.parseLabel('Vitamin D3 25 µg (1000 IU)')[0];
  ok(dbl.amount != null && !dbl.unclear && SC.toUnit(SC.match(dbl.name), dbl.amount, dbl.unit) === 25, 'µg and IU for the same vitamin D agree: one amount, counted once');
  ok(SC.parseLabel('Vitamin D3 25 µg (2000 IU)')[0].unclear, 'µg and IU that disagree: flagged, not guessed');
}

// ---- 4. ambiguous forms: flagged, never guessed ----
for (const txt of ['Zinc 1,5 mg', 'Vitamin D3 5,000', 'Vitamin C 1.000 mg', 'Vitamin B 12 500 mcg', 'Magnesium 200-400 mg', 'Magnesium 2 x 200 mg', 'Zinc 2 capsules 15 mg']) {
  const p = SC.parseLabel(txt);
  ok(p.length === 1 && p[0].amount == null && typeof p[0].unclear === 'string' && p[0].raw === txt, `"${txt}" is one ingredient, flagged unclear with its original text kept (${JSON.stringify(p)})`);
}
ok(SU.contents('Zinc 1,5 mg, magnesium 1,5 mg').length === 0, 'contents: "1,5 mg" is not read as 15 mg or as two ingredients');
ok(SU.parseDose('1,5 mg', 'mg') === null, 'parseDose: "1,5 mg" is not 15 mg');
ok(SU.parseDose('5,000', 'IU') === null, 'parseDose: "5,000" with no unit could be 5 or 5,000: not guessed');
eq(SU.parseDose('5,000 IU', 'IU')?.amount, 5000, 'parseDose: "5,000 IU" is 5,000');
eq(SU.parseDose('2,000 IU', 'IU')?.amount, 2000, 'parseDose: kept: "2,000 IU" → 2,000');
eq(SU.parseDose('300', 'mg')?.amount, 300, 'parseDose: kept: a bare number takes the item unit');
ok(SU.parseDose('1 tablet', 'mg') === null, 'parseDose: "1 tablet" is not 1 mg');
eq(Q?.readQuantity('1/2 tablet')?.amount, 0.5, 'fraction "1/2 tablet" → 0.5');
eq(Q?.readQuantity('½ tablet')?.amount, 0.5, 'fraction "½ tablet" → 0.5');
eq(Q?.readQuantity('1 1/2 tablets')?.amount, 1.5, 'mixed number "1 1/2 tablets" → 1.5');
ok(SU.parseDose('1/2 tablet', 'mg') === null, 'parseDose: half a tablet is not an amount in mg');

// ---- 5. the check says it is incomplete and names the item; never zero ----
{
  const v = SU.check({ name: 'Zinc', dose: '1,5 mg' }, { age: 30, flags: [] }); // zinc is not in the guide table: unknown, untouched
  eq(v.kind, 'unknown', 'check: an ingredient outside the guide stays "unknown"');
  const d = SU.check({ name: 'Magnesium', dose: '1,5 mg' }, { age: 30, flags: [] });
  eq(d.kind, 'unclear', 'check: an ambiguous dose asks for a correction');
  ok(/1,5 mg/.test(d.text) && /again/.test(d.text), 'check: it quotes what was typed and asks to type it again');
  const mine = [{ name: 'Vitamin D3', dose: '3000 IU' }, { name: 'Multivitamin', contains: 'Vitamin D3 1,5 µg, magnesium 100 mg' }];
  const t = SU.totals(mine).find(x => x.key === 'vitd');
  eq(t.amount, 3000, 'totals: the readable amount is counted');
  ok(t.unresolved?.length === 1 && t.unresolved[0].source === 'Multivitamin' && t.complete === false, 'totals: the unreadable one is named, and the total says it is not complete');
  const nod = SU.totals([{ name: 'Vitamin D3' }, { name: 'Multivitamin', contains: 'vitamin D3 1000 IU' }]).find(x => x.key === 'vitd');
  ok(nod.amount === 1000 && nod.unresolved?.[0]?.source === 'Vitamin D3', 'totals: a product with no dose is not zero: it is named as unknown');
  ok(SU.clashes([{ name: 'Vitamin D3', dose: '3000 IU' }, { name: 'Multi', contains: 'vitamin D3 1,5 µg' }]).some(x => x.id === 'vitd' && /Multi/.test(x.text) && /can't/.test(x.text)), 'clashes: vitamin D in two products with one unreadable says the app cannot check the total');
  const vA = SU.clashes([{ name: 'Vitamin A', dose: '10,000 IU' }, { name: 'Cod liver oil', contains: 'vitamin A 10,000 IU, omega-3 500 mg' }]).find(x => x.id === 'vita');
  ok(vA?.level === 'warn' && /6,000/.test(vA.text), 'clashes: vitamin A "10,000 IU" in a contents list is 3,000 µg, not 3 µg (two products → 6,000 µg)');
  const vU = SU.clashes([{ name: 'Vitamin A', dose: '1000 IU' }, { name: 'Cod liver oil', contains: 'vitamin A 1,5 mg' }]).find(x => x.id === 'vita');
  ok(vU && /Cod liver oil/.test(vU.text) && !/under the adult upper limit/.test(vU.text), 'clashes: an unreadable vitamin A amount is named and never "under the limit"');
  // a direct ingredient is never dropped because the label lists other things
  const g = SU.totals([{ name: 'Magnesium glycinate', dose: '300 mg', contains: 'zinc 10 mg, vitamin B6 2 mg' }]).find(x => x.key === 'magnesium');
  eq(g?.amount, 300, 'totals: a magnesium product whose contents list other things still counts its own 300 mg');
  const dd = SU.totals([{ name: 'Vitamin D3', dose: '2000 IU', contains: 'Vitamin D3 2000 IU, vitamin K2 100 µg' }]).find(x => x.key === 'vitd');
  eq(dd?.amount, 2000, 'totals: the same vitamin D in the dose and the contents is counted once');

  // suppcheck: the result says the check is incomplete and names the item
  const ADULT = { age: 30, sex: 'male', flags: [], confirmedNone: true, trains: true };
  const S = {};
  SC.add(S, { product: 'Vitamin D3', ingredients: [{ name: 'Vitamin D3', amount: 3000, unit: 'IU' }], src: 'list' });
  SC.add(S, { product: 'Multi', ingredients: SC.parseLabel('Vitamin D3 1,5 µg, zinc 10 mg'), label: 'Vitamin D3 1,5 µg, zinc 10 mg', src: 'typed' });
  const r = SC.assess(SC.list(S), ADULT);
  const un = r.products[1].rows.find(x => x.key === 'vitd');
  eq(un.verdict, 'unclear', 'assess: the unreadable amount gets "needs checking", not a verdict');
  ok(r.incomplete?.some(x => x.product === 'Multi' && /1,5/.test(x.raw)), 'assess: the result lists the incomplete item with its original text');
  ok(r.notes.some(n => /not complete/i.test(n) && /Multi/.test(n)), 'assess: a note says the check is not complete and names the product');
  const other = r.products[0].rows[0];
  ok(other.notes.some(n => /not complete/i.test(n) && /Multi/.test(n)), 'assess: the other vitamin D product is told its total is not complete');
  eq(SC.list(S)[1].label, 'Vitamin D3 1,5 µg, zinc 10 mg', 'add: the original label text is kept');
  eq(SC.list(S)[1].ingredients[0].raw, 'Vitamin D3 1,5 µg', 'add: each ingredient keeps its original text');
  ok(SC.list(S)[1].ingredients[0].amount === null, 'add: never 0 for a missing or unclear amount');
}

// ---- 6. saved old records on reopening: re-read, never overwritten ----
{
  const old = [{ id: 'a', name: 'Multivitamin', dose: '1 tablet', contains: 'Vitamin D3 5,000 IU, magnesium 100 mg', time: 'morning', at: 1 }];
  const before = JSON.stringify(old);
  const t = SU.totals(old); SU.clashes(old); SU.check(old[0], { age: 30, flags: [] });
  eq(JSON.stringify(old), before, 'old "My supplements" record is not changed by totals, clashes or check');
  eq(t.find(x => x.key === 'vitd')?.amount, 5000, 'old record with "5,000 IU" is re-read correctly on reopening');
  const m = SC.fromMine(old);
  eq(JSON.stringify(old), before, 'fromMine does not change the old record');
  eq(m[0].ingredients.map(i => i.amount), [5000, 100], 'fromMine: 5,000 IU and 100 mg');
  eq(m[0].label, old[0].contains, 'fromMine: the original label text travels with the import');
  const mg = SC.fromMine([{ name: 'Magnesium glycinate', dose: '300 mg', contains: 'zinc 10 mg' }])[0];
  ok(mg.ingredients.some(i => SC.match(i.name)?.id === 'magnesium' && i.amount === 300) && mg.ingredients.some(i => SC.match(i.name)?.id === 'zinc'), 'fromMine: the product itself is never dropped when its contents list other things');
  // an old Check-what-I-take item saved before this change (no raw text): kept as it was, assessed without rewriting
  const S = { suppCheck: { items: [{ id: 'x', product: 'Old multi', reason: 'general', perDay: 1, src: 'typed', confirmed: true, at: 1, ingredients: [{ name: 'Vitamin D3', amount: null, unit: '' }, { name: 'Zinc', amount: 10, unit: 'mg' }] }] } };
  const sBefore = JSON.stringify(S);
  const r = SC.assess(SC.list(S), { age: 30, sex: 'male', flags: [], confirmedNone: true });
  eq(JSON.stringify(S), sBefore, 'old saved item is not overwritten by assess');
  ok(r.products[0].rows[0].amount !== 0 && r.totals.every(x => x.amount > 0), 'old item with no amount is never counted as 0');
  ok(r.incomplete?.some(x => x.product === 'Old multi'), 'old item with no vitamin D amount: the check says it is incomplete');
  // 18 Dec 2026 (brief §1A): an OLD Check-what-I-take item saved by the old reader, with its label line kept: the line
  // "Vitamin D3 5,000 IU" was stored as 5 IU. On reopening the line is read again for the check (125 µg, over the
  // 100 µg upper level), the saved record is left exactly as it was, and the result says which line was re-read.
  const O = { suppCheck: { items: [{ id: 'y', product: 'Old D3', reason: 'general', perDay: 1, src: 'typed', confirmed: true, at: 1, label: 'Vitamin D3 5,000 IU', ingredients: [{ name: 'Vitamin D3', amount: 5, unit: 'IU', raw: 'Vitamin D3 5,000 IU' }] }] } };
  const oBefore = JSON.stringify(O);
  const ro = SC.assess(SC.list(O), { age: 30, sex: 'male', flags: [], confirmedNone: true });
  const d = ro.totals.find(x => x.key === 'vitd');
  eq(d?.amount, 125, 'old saved label "Vitamin D3 5,000 IU" (stored as 5 IU) is re-read on reopening: 125 µg');
  ok(d?.over === true, 'the re-read amount is checked against the upper level (125 µg is over 100 µg)');
  eq(JSON.stringify(O), oBefore, 'the old saved item is not overwritten by the re-read');
  ok(ro.reread?.length === 1 && ro.reread[0].product === 'Old D3' && ro.reread[0].raw === 'Vitamin D3 5,000 IU' && /5 IU/.test(ro.reread[0].saved) && /5000 IU/.test(ro.reread[0].read), `the result names the re-read line (${JSON.stringify(ro.reread)})`);
  // A saved amount that agrees with its own line, or a line with no readable unit, is left alone.
  const A2 = { suppCheck: { items: [{ id: 'z', product: 'New D3', reason: 'general', perDay: 1, src: 'typed', confirmed: true, at: 2, ingredients: [{ name: 'Vitamin D3', amount: 1000, unit: 'IU', raw: 'Vitamin D3 1,000 IU' }, { name: 'Zinc', amount: 10, unit: 'mg', raw: 'zinc 10' }] }] } };
  const ra = SC.assess(SC.list(A2), { age: 30, sex: 'male', flags: [], confirmedNone: true });
  ok(!ra.reread?.length && ra.totals.find(x => x.key === 'vitd')?.amount === 25 && ra.totals.find(x => x.key === 'zinc')?.amount === 10, 'agreeing or unit-less lines keep the saved amount');
}

console.log(`supp-quantities: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
