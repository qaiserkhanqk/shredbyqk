// Every skin type with every concern: does the app's choice change where it should, and stay safe always? Run: node tests/skin-picks.test.mjs
import fs from 'node:fs';
import * as P from '../js/skinproducts.js';
import * as R from '../js/skinroutine.js';
import { PICK_RULES, traits } from '../js/skin-picks.js';
let bad = 0; const ok = (n, c, d = '') => { if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  ' + d}`); };
const L = P.decode(JSON.parse(fs.readFileSync(new URL('../data/skin-products.json', import.meta.url)))).filter(p => P.shown(p));
const TYPES = ['oily', 'dry', 'combination', 'normal'], CONCERNS = ['none', 'breakouts', 'pigment', 'redness', 'lines', 'dullness', 'pores'];
const me = (type, concern, x = {}) => { const a = { type, sensitive: x.sensitive ? 'yes' : 'no', concerns: [concern], preg: x.pregnant ? 'pregnant' : 'no', rx: x.rx || ['none'] }, r = R.buildRoutine(a, { minor: !!x.minor, held: x.held });
  return { r, w: { type, pregnant: !!x.pregnant, minor: !!x.minor, rx: a.rx, held: x.held, sensitive: !!x.sensitive, careful: !!x.careful, breakoutProne: concern === 'breakouts', concerns: new Set(Object.keys(r.concerns)) } }; };
const each = (x, f) => { for (const t of TYPES) for (const c of CONCERNS) { const { r, w } = me(t, c, x), seen = new Set(); for (const s of [...r.am, ...r.pm]) { if (s.id === 'rx' || seen.has(s.id)) continue; seen.add(s.id); f(s, P.forStep(s, w, L), w, `${t}, ${c}`); } } };
const PEOPLE = { adult: {}, sensitive: { sensitive: true }, pregnant: { pregnant: true }, 'under 18': { minor: true }, prescription: { rx: ['retinoid'] }, condition: { careful: true, held: new Set(['retinoid', 'aha', 'bha', 'vitc']) }, 'other condition': { careful: true } };
const first = (t, c, slot, x) => { const { r, w } = me(t, c, x), s = [...r.am, ...r.pm].find(y => y.slot === slot || y.id === slot); return s && P.forStep(s, w, L)[0]; };
for (const [name, x] of Object.entries(PEOPLE)) {
  const empty = new Set(), unsafe = []; let n = 0;
  each(x, (s, l, w, who) => { n++; if (!l.length) empty.add(s.id); for (const p of l) { const g = P.groups(p);
    if (P.fit(p, w).level !== 'ok' || !P.listed(p) || g.some(a => ['azelaic', 'bpo', 'hydroquinone'].includes(a)) || (P.careful(w) && !P.checked(p)) || ((w.pregnant || w.minor) && g.includes('retinoid')) || (w.sensitive && P.scent(p) !== false)) unsafe.push(`${who}: ${p.name}`); } });
  ok(`${name}: ${n} steps, every choice is safe, listed and no medicine`, n > 80 && !unsafe.length, unsafe.slice(0, 3).join('; '));
  // The step page says so when nothing suits. Only the acid steps may be empty: most people do not need one.
  ok(`${name}: no everyday step is empty`, ![...empty].some(id => ['cleanse', 'moisturise', 'spf'].includes(id)), [...empty].join());
  if (empty.size) console.log(`     (${name}: nothing suits for ${[...empty].join(', ')})`);
}
const kinds = slot => TYPES.map(t => first(t, 'none', slot)?.id);
ok('moisturiser: dry, oily and normal skin each get their own', new Set([kinds('moisturise')[0], kinds('moisturise')[1], kinds('moisturise')[3]]).size === 3, kinds('moisturise').join());
ok('cleanser: dry and oily skin differ', kinds('cleanse')[0] !== kinds('cleanse')[1]);
ok('dry skin: glycerin or urea high in the first choice', P.pickWhy(first('dry', 'none', 'moisturise'), me('dry', 'none').w).some(y => y.id === 'pick.dry.humectant'));
ok('oily skin: the first moisturiser is a light one', P.pickWhy(first('oily', 'none', 'moisturise'), me('oily', 'none').w).some(y => y.id === 'pick.oily.light' && y.p > 0));
// 30 Dec 2026: "Aqua Rich Watery Essence" was scored as a rich cream because of one word in its name. Real products, by name.
{ const T = s => { const p = L.find(x => P.checkName(x).includes(s)); if (!p) throw new Error('not in the list: ' + s); const i = P.ingredients(p); return traits({ kind: p.kind, name: p.name, all: i, first: i.slice(0, Math.ceil(i.length / 3)), has: () => false }); };
  const is = (s, light, rich) => ok(`${s}: ${rich ? 'rich' : light ? 'light' : 'neither light nor rich'}`, T(s).light === light && T(s).rich === rich, JSON.stringify(T(s)));
  is('Aqua Rich Watery Essence SPF50+', true, false); is('Goku Jyun Hydrating Lotion Rich', true, false); is('Eucerin Intensive Repair Lotion Fragrance Free', false, false);
  is('CeraVe Intensive Moisturizing Lotion', false, true); is('CeraVe Intensive Moisturizing Cream', false, true); is('CeraVe Advanced Repair Balm', false, true);
  ok('drying alcohol high in the list is seen, fatty alcohols are not', T('Aqua Rich Watery Essence SPF50+').dryHigh && T('Aquatica Cooling Sunscreen').dryHigh && !T('CeraVe Intensive Moisturizing Cream').dryHigh);
  ok('dry skin: no first choice has drying alcohol high in its list', CONCERNS.every(c => [{}, { sensitive: true }, { pregnant: true }, { minor: true }].every(x => ['cleanse', 'moisturise', 'spf'].every(s => !P.pickWhy(first('dry', c, s, x), me('dry', c, x).w).some(y => y.id === 'pick.dry.alcohol'))))); }
{ const bare = L.map(p => ({ ...p, pic: null })), pts = (p, w) => P.pickWhy(p, w).reduce((n, y) => n + y.p, 0), worse = []; let photo = 0, n = 0;
  for (const x of [{}, { sensitive: true }, { pregnant: true }, { minor: true }]) each(x, (s, l, w, who) => { if (!['cleanse', 'moisturise', 'spf'].includes(s.id)) return; n++; photo += !!l[0].pic; if (pts(l[0], w) < pts(P.forStep(s, w, bare)[0], w)) worse.push(`${who} ${s.id}`); });
  ok(`a real photo never makes the first choice worse for the skin (${photo} of ${n} have one)`, n === 336 && !worse.length, worse.join('; ')); }
ok('dark marks: the first sunscreen is tinted', P.pickWhy(first('normal', 'pigment', 'spf'), me('normal', 'pigment').w).some(y => y.id === 'pick.pigment.tint'));
ok('sensitive: no fragrance', P.scent(first('normal', 'none', 'moisturise', { sensitive: true })) === false);
ok('redness: no fragrance', P.scent(first('normal', 'redness', 'moisturise')) === false);
ok('retinoid: never a strong one first', TYPES.every(t => !/\b(1|0\.5|0\.7|1\.0) ?%/.test(first(t, 'lines', 'retinoid')?.name || '')));
ok('a product whose list is not checked comes after every checked one', TYPES.every(t => { const { r, w } = me(t, 'none'), l = P.forStep(r.am.at(-1), w, L, 9999).map(P.checked); return l.lastIndexOf(true) < (l.indexOf(false) + 1 || 1e9); }));
ok('the app never picks one product for two steps of the same morning or evening', (() => { const twice = [];
  for (const x of [{}, { sensitive: true }, { pregnant: true }, { minor: true }]) for (const t of TYPES) for (const c of CONCERNS) { const { r, w } = me(t, c, x);
    for (const half of ['am', 'pm']) { const ids = r[half].map(s => P.forStep(s, w, L)[0]?.id).filter(Boolean); if (new Set(ids).size < ids.length) twice.push(`${t}, ${c}, ${half}`); } }
  if (twice.length) console.log('     ', twice.slice(0, 5).join(' | ')); return !twice.length; })());
// 31 Dec 2026: poor first choices seen in the real app. Real products, by barcode.
{ const by = c => { const p = L.find(x => x.code === c); if (!p) throw new Error('not in the list: ' + c); return p; }, T = c => { const p = by(c), i = P.ingredients(p); return traits({ kind: p.kind, name: p.name, all: i, first: i.slice(0, Math.ceil(i.length / 3)), has: () => false }); };
  const PONDS = ['8961014263596', '8961014262674'], SPICULE = '8809670683313', PAD = '8809936747469', every = [];
  for (const x of [{}, { sensitive: true }, { pregnant: true }, { minor: true }, { careful: true }]) for (const t of TYPES) for (const c of CONCERNS) { const { r, w } = me(t, c, x); for (const s of [...r.am, ...r.pm]) if (s.id !== 'rx') every.push({ s, w, who: `${t}, ${c}`, l: P.forStep(s, w, L, 9999) }); }
  const never = (c, step) => every.every(e => (step && e.s.id !== step) || !e.l.some(p => p.code === c));
  ok('liquid paraffin and wax make a lotion rich, not light', PONDS.every(c => T(c).rich && !T(c).light));
  ok('body lotions are never in a face step', every.every(e => !e.l.some(p => p.use === 'body')) && PONDS.every(c => by(c).use === 'body' && never(c)));
  ok('a face and body cream stays: CeraVe and Cetaphil Moisturizing Lotion', ['0065519928436', '0772618078008'].every(c => !by(c).use));
  ok('body lotions can still be found by name, and are not "Similar" to a face cream', P.search('ponds triple vitamin', L).some(p => p.code === PONDS[1]) && !P.similar(by('0065519928436'), { rx: ['none'] }, L, 99).some(x => x.p.use === 'body'));
  ok('oily with breakouts: a Korean light cream', (p => p.from === 'kr' && P.pickWhy(p, me('oily', 'breakouts').w).some(y => y.id === 'pick.oily.light' && y.p > 0))(first('oily', 'breakouts', 'moisturise')));
  ok('vitamin C and niacinamide steps: the ingredient is high in the list, a name is not enough', never(PAD, 'vitc') && every.filter(e => ['vitc', 'niacinamide'].includes(e.s.id)).every(e => e.l.every(p => P.high(p, e.s.id))));
  ok('vitamin C: an adult still gets one', P.high(first('dry', 'lines', 'vitc'), 'vitc'));
  ok('spicules are never picked for a step', never(SPICULE) && P.spicules(by(SPICULE)) && L.filter(P.spicules).length < 10);
  ok('retinoid: moisturiser points do not count; the first is a serum', TYPES.every(t => first(t, 'lines', 'retinoid').kind === 'serum'));
  ok('retinoid: a checked serum with a photo comes first', [{}, { sensitive: true }].every(x => TYPES.every(t => ['breakouts', 'lines', 'pigment', 'dullness'].every(c => (p => p.kind === 'serum' && !!p.pic && P.checked(p))(first(t, c, 'retinoid', x))))));
  // Treatment steps: a photo outranks only the small extras (up to half a point, and where a brand is from), never a skin rule, a safety rule or a checked list.
  { const bad = []; for (const x of [{}, { sensitive: true }, { pregnant: true }, { minor: true }]) for (const t of TYPES) for (const c of CONCERNS) { const { r, w } = me(t, c, x); for (const s of [...r.am, ...r.pm]) { const n = p => P.pickWhy(p, w, s.guide).reduce((a, y) => a + y.p, 0); if (s.slot !== 'treat') continue; const l = P.forStep(s, w, L, 9999), a = l[0]; if (!a || a.pic) continue; if (l.some(p => p.pic && P.checked(p) === P.checked(a) && p.kind === a.kind && n(p) >= n(a))) bad.push(`${t}, ${c}, ${s.id}: ${P.checkName(a)}`); } }
    ok('treatment steps: no first choice is without a photo when an equally suitable one has it', !bad.length, bad.slice(0, 4).join(' | ')); }
  ok('a strength without a % sign is read: The Retinol 0.5 Oil; Retinol 24 is not a strength', T('8809598454644').strength === .5 && T('4902430917896').strength === null);
  const oil = p => traits({ kind: p.kind, name: p.name, all: [], first: [], has: () => false }).oilBase;
  ok('Wash your face: no first choice is a cleansing oil or balm', every.filter(e => e.s.id === 'cleanse').every(e => !oil(e.l[0])) && oil(by('8809082392292')) && !oil({ name: 'Oil-Free Foam', kind: 'cleanser' }));
  // The routine as the app builds it: a treatment nothing suits is left out, so no step is empty.
  let halves = 0; const gaps = [];
  for (const x of [{}, { sensitive: true }, { pregnant: true }, { minor: true }]) for (const t of TYPES) for (const c of CONCERNS) { const { w } = me(t, c, x), a = { type: t, sensitive: x.sensitive ? 'yes' : 'no', concerns: [c], preg: x.pregnant ? 'pregnant' : 'no', rx: ['none'] };
    const r = P.fitRoutine(no => R.buildRoutine(a, { minor: !!x.minor, ...no }), s => P.forStep(s, w, L).length > 0);
    for (const h of ['am', 'pm']) { halves++; const ids = r[h].map(s => P.forStep(s, w, L)[0]?.id); if (ids.some(i => !i) || new Set(ids).size < ids.length) gaps.push(`${t}, ${c}, ${h}`); } }
  ok('224 mornings and evenings: no empty step and no product twice', halves === 224 && !gaps.length, gaps.slice(0, 5).join(' | ')); }
{ const names = JSON.parse(fs.readFileSync(new URL('../tools/skin-names.json', import.meta.url), 'utf8')), all = P.decode(JSON.parse(fs.readFileSync(new URL('../data/skin-products.json', import.meta.url)))), by = c => all.find(p => p.code === c);
  const FOREIGN = /\b(tegen|voor|met|rimpel|vlekjes|reiniger|verzorging|herstellend|gerichte|getöntes?|waschgel|waschst\w+|seifenfrei\w*|pickel|falten|haut\w*|creme|crème|limpi\w+|limpeza|piel|rostro|rosto|contra|para|protección|serumu|temizleme|etkili|makyaj|solution micellaire|gel lavant|nettoyant\w*|démaquillant\w*|demaquillant\w*|visage|peau|corps|douceur|apaisant\w*|purifiant\w*|matifiant\w*|vitamine|vitamina|fluide|niacinamida|avec|tissuemasker|navulling)\b/i;
  const left = all.filter(p => FOREIGN.test(p.name) && !/Creme|CREME|Water ?Fluide/.test(p.name));
  ok('no product shows a foreign name', !left.length, left.slice(0, 8).map(p => p.name).join(' | '));
  ok('every changed name shows the English one and is still found by the old one', Object.entries(names).every(([c, x]) => c === 'about' || (x.drop ? !by(c) : by(c)?.name === x.n && by(c).aka === x.was && P.search(x.was, all, { max: 9999 }).some(p => p.code === c))));
  ok('CeraVe Retinol Serum has no claim in its name', by('3337875829007').name === 'Retinol Serum'); }
ok('the points never let a product in or keep one out', (() => { const { r, w } = me('oily', 'breakouts'), s = r.am.find(y => y.slot === 'moisturise'), a = P.forStep(s, w, L, 9999), b = P.forStep(s, { rx: ['none'] }, L, 9999); return a.length === b.length; })());
ok('every rule has a label, says what it rests on and what it does not show', PICK_RULES.length > 15 && PICK_RULES.every(r => ['independent', 'judgement'].includes(r.label) && r.limit && r.when && r.prefer && Array.isArray(r.refs) && r.refs.every(x => /^\d{7,8}$/.test(x))) && new Set(PICK_RULES.map(r => r.id)).size === PICK_RULES.length);
{ const doc = fs.readFileSync(new URL('../docs/research/skin-picks-evidence-2026-12-30.md', import.meta.url), 'utf8'), pack = fs.readFileSync(new URL('../docs/clinical-review/skin-hair.md', import.meta.url), 'utf8');
  ok('every study used is in the evidence file with who paid', PICK_RULES.flatMap(r => r.refs).every(x => doc.includes(x)), PICK_RULES.flatMap(r => r.refs).filter(x => !doc.includes(x)).join());
  ok('every rule is in the dermatologist\'s pack, unsigned', PICK_RULES.every(r => pack.includes(`\`${r.id}\``))); }
if (process.env.SHOW) for (const slot of ['cleanse', 'moisturise', 'spf']) for (const t of TYPES) console.log(slot, '|', t, '|', CONCERNS.map(c => { const p = first(t, c, slot); return p ? `${c}: ${P.checkName(p)}` : `${c}: -`; }).join(' · '));
console.log(bad ? `${bad} failed` : 'skin picks: all passed'); process.exit(bad ? 1 : 0);
