// Skin routine: the key ingredients ("actives"), how to use each one, finding them in what a user types, and the
// clash checker. Pure; tested by tests/skinroutine.test.mjs. Cosmetic guidance only: nothing here finds, names or
// treats a condition. Sources are ids in data/skin-routine-sources.json (written up in docs/skin-routines-sources.md);
// they are deliberately not shown as evidence labels in the app (QK, 2026-12-10).
// 23 Dec 2026: entries marked medicine: true (benzoyl peroxide, azelaic acid) are medicines in the UAE. The app never
// suggests them (js/skin-rules.js). They stay here only so the clash checker can read a product the member already
// owns, and so someone given one by a pharmacist can see how it sits with the rest of the routine.

/* ---------- The ingredient guide: what it is for and how to use it ---------- */
// short: the name used on tick boxes. line: one short line. how: the "More" detail. src: source ids.
export const GUIDE = Object.freeze({
  retinoid: { name: 'Retinoid (retinol or retinal)', short: 'Retinoid', when: 'pm',
    line: 'At night only, on dry skin, a pea-sized amount for the whole face.',
    how: [
      'Wash, then wait until your face is completely dry (about 10–20 minutes): damp skin takes it up faster and stings more.',
      'Use a pea-sized amount for the whole face. Dot it on forehead, cheeks and chin, then spread thinly. Keep it off the eye corners, nostrils and lips.',
      'Start 2–3 nights a week. Add a night every 2 weeks if your skin is comfortable, up to every night or every other night.',
      'Sandwich if it stings or peels: a thin layer of moisturiser, the retinoid, then moisturiser again.',
      'Some dryness and peeling in the first weeks is common. If it burns or stays red, go back to fewer nights.',
      'Sunscreen every morning: retinoids make skin more sensitive to the sun.',
      'Not on the same night as AHA or BHA acids or benzoyl peroxide.',
      'Not when pregnant, trying to get pregnant or breastfeeding.',
      'Retinol and retinal are the cosmetic forms. Stronger retinoids are medicines: a pharmacist or dermatologist can advise on those.',
      'Face products sold in the EU now have at most 0.3% retinol (0.05% in body lotions); a lower strength is a fine place to start.',
    ], src: ['aadRetinoid', 'yaleAcneHome', 'leyden2017', 'kafi2007', 'nice198', 'aadAcne2024', 'euVitA2024'] },
  aha: { name: 'AHA exfoliating acid (glycolic, lactic or mandelic)', short: 'AHA acid', when: 'pm',
    line: 'Evenings, 1–2 times a week to start, never on retinoid nights.',
    lineAlone: 'Evenings, 1–2 times a week to start.',
    how: [
      'Apply to clean, dry skin and leave on (or rinse, if it is a wash-off product).',
      'Lactic and mandelic acid are gentler than glycolic.',
      'Skip it on retinoid nights and if your skin is red, stinging or peeling.',
      'Sunscreen every morning: acids make skin more sensitive to the sun.',
    ], src: ['kornhauser2010', 'aadSensitive'] },
  bha: { name: 'Salicylic acid (BHA, 0.5–2%)', short: 'Salicylic acid', when: 'pm',
    line: 'Works inside pores; 2–3 evenings a week to start, not on retinoid nights.',
    lineAlone: 'Works inside pores; 2–3 evenings a week to start.',
    how: [
      'As a leave-on toner or serum on clean, dry skin, only where you get shine, blackheads or spots.',
      'Or as a wash: leave the lather on for about a minute, then rinse.',
      'Start 2–3 times a week; it can dry and sting.',
      'Not on the same night as a retinoid.',
    ], src: ['aadAcne2024', 'kornhauser2010', 'yaleAcneHome'] },
  bpo: { name: 'Benzoyl peroxide (a pharmacy medicine)', short: 'Benzoyl peroxide wash', when: 'am', medicine: true,
    line: 'A wash in the morning: lather, leave about 1–2 minutes, rinse.',
    how: [
      '2.5% is as useful as stronger washes for most people and kinder to skin.',
      'Start every other morning; daily once your skin is used to it.',
      'It bleaches towels, pillowcases and clothes: use white ones.',
      'It can break down tretinoin, so keep them apart (benzoyl peroxide in the morning, tretinoin at night). Adapalene is stable with it.',
      'Sold in pharmacies.',
    ], src: ['aadAcne2024', 'aadBpo', 'martin1998', 'yaleAcneHome'] },
  vitc: { name: 'Vitamin C serum (ascorbic acid)', short: 'Vitamin C', when: 'am',
    line: 'Mornings, after cleansing and before moisturiser and sunscreen.',
    how: [
      'A few drops on dry skin, then moisturiser and sunscreen.',
      'It can sting: start with a lower strength (around 10%) or every other morning.',
      'Keep it closed and out of the light; if it turns dark orange or brown, replace it.',
      'Not at the same time as benzoyl peroxide or exfoliating acids.',
    ], src: ['alniaimi2017'] },
  niacinamide: { name: 'Niacinamide (2–5%)', short: 'Niacinamide', when: 'any',
    line: 'Gentle; once or twice a day, morning or night.',
    how: [
      'In a serum or moisturiser, on clean skin.',
      'Small trials found less visible shine and more even-looking tone with daily use. Results vary.',
      'Goes with most other ingredients, including retinoids and vitamin C.',
    ], src: ['bissett2005', 'draelos2006'] },
  azelaic: { name: 'Azelaic acid (a pharmacy medicine)', short: 'Azelaic acid', when: 'any', medicine: true,
    line: 'Once a day to start, on clean, dry skin; also an option in pregnancy.',
    how: [
      'A thin layer on the whole area, not just single spots.',
      'It can tingle for the first weeks; once a day at first, then twice if comfortable.',
      'Stronger versions (15–20%) are prescription products in many countries: ask a pharmacist.',
      'One of the few options considered acceptable in pregnancy: still check with your doctor.',
    ], src: ['aadAcne2024', 'chien2016', 'harvardMelasma'] },
  ceramides: { name: 'Ceramides', short: 'Moisturise', when: 'any',
    line: 'In a moisturiser: help skin hold water and feel less tight.',
    how: ['Apply to slightly damp skin after cleansing, morning and night.', 'Good on retinoid nights and when skin feels tight.'], src: ['aadMoist'] },
  ha: { name: 'Hyaluronic acid (or glycerin)', short: 'Hydrating serum', when: 'any',
    line: 'Draws water into the top layer of skin; on damp skin, then moisturiser on top.',
    how: ['A few drops on slightly damp skin, then moisturiser to seal it in.', 'Suits every skin type.'], src: ['aadMoist'] },
  spf: { name: 'Sunscreen: broad-spectrum SPF 30 or higher', short: 'Sunscreen (SPF 30+)', when: 'am',
    line: 'Every morning, last step. Two finger-lengths for face and neck.',
    how: [
      'Broad-spectrum (UVA and UVB), SPF 30 or higher; look for a UVA circle, 4–5 UVA stars or PA+++.',
      'How much: two finger-lengths (about a quarter of a teaspoon) for face and neck. Most people use half of that.',
      'When: as the last morning step, about 15 minutes before you go out.',
      'Reapply every 2 hours outside, and after swimming, sweating or towelling.',
      'In Dubai the UV is high most of the year and very high from spring to autumn: use SPF 50 for long time outside, with shade and a hat.',
      'Every day, also when it is cloudy or you sit near windows.',
      'For dark spots or patches, a tinted sunscreen with iron oxides also blocks some visible light.',
    ], src: ['aadSunApply', 'badSun', 'hopkinsSun', 'yaleSun', 'hughes2013', 'boukari2015'] },
});

/* ---------- Finding actives in what the user types (product name or ingredient list) ---------- */
// Plain names and INCI names. Lower-case text; word boundaries keep "retinal" out of "retinaldehyde"-style traps.
export const DETECT = Object.freeze([
  { id: 'tretinoin', group: 'retinoid', re: /\b((iso)?tretinoin|retinoic acid|retin-?a)\b/ },
  { id: 'adapalene', group: 'retinoid', re: /\b(adapalen\w*|differin)\b/ },
  { id: 'tazarotene', group: 'retinoid', re: /\b(tazarotene|trifarotene)\b/ },
  { id: 'retinal', group: 'retinoid', re: /\b(retinal|retinaldehyde)\b/ },
  { id: 'retinol', group: 'retinoid', re: /\b(retinol|retinyl[ -]?\w+|vitamin a( palmitate| acetate)?|hydroxypinacolone retinoate|granactive retinoid)\b/ },
  { id: 'aha', group: 'aha', re: /\b(glycolic( acid)?|lactic acid|mandelic( acid)?|ammonium lactate|aha|alpha[- ]hydroxy)\b/ },
  { id: 'bha', group: 'bha', re: /\b(\w*salicylic( acid)?|salicyloyl \w+|bha|beta[- ]hydroxy|betaine salicylate)\b/ },
  { id: 'bpo', group: 'bpo', re: /\b(benzoyl ?peroxide|bpo)\b/ },
  { id: 'vitc', group: 'vitc', re: /\b((l-)?ascorbic acid|vitamin c|vit c|ascorbyl ?glucoside|(sodium|magnesium) ascorbyl[ /]phosphate|(3-[o0]-)?ethyl ?ascorbic( acid)?|tetrahexyldecyl ascorbate)\b/ },
  { id: 'niacinamide', group: 'niacinamide', re: /\b(niacinamide|nicotinamide|vitamin b3)\b/ },
  { id: 'azelaic', group: 'azelaic', re: /\b(azelaic( acid)?|potassium azeloyl diglycinate)\b/ },
  { id: 'hydroquinone', group: 'hydroquinone', re: /\bhydroquinone\b/ },
  { id: 'ceramides', group: 'ceramides', re: /\bceramides?\b/ },
  { id: 'ha', group: 'ha', re: /\b(hyaluronic( acid)?|sodium hyaluronate|hyaluronan)\b/ },
  { id: 'spf', group: 'spf', re: /\b(spf ?\d*|sunscreen|sun ?block|zinc oxide|titanium dioxide|avobenzone|octocrylene|homosalate|bemotrizinol|tinosorb|uvinul|ethylhexyl (methoxycinnamate|triazone|salicylate))\b/ },
]);
/** Key actives in a product's name and ingredient text: [{ id, group }] (one per id). */
export function findActives(text) {
  const t = String(text || '').toLowerCase().replace(/\s+/g, ' ');
  return DETECT.filter(d => d.re.test(t)).map(d => ({ id: d.id, group: d.group }));
}
/** Actives in one product. A catalogue product (it has a kind) counts as sunscreen only if it is one: many day creams list UV filters or say SPF 15. */
export function activesOf(p) {
  const acts = findActives(`${p.name || ''} ${p.text || ''}`); if (!p.kind) return acts;
  const rest = acts.filter(a => a.group !== 'spf'); return p.kind === 'sunscreen' ? [...rest, { id: 'spf', group: 'spf' }] : rest;
}
export const groupsOf = text => [...new Set(findActives(text).map(a => a.group))];

/* ---------- Clash checker ---------- */
// items: [{ name, when: 'am' | 'pm' | 'both', text }] (text = what they typed: name + ingredients)
// who: { pregnant: bool, rx: [ids], minor: bool }
// Returns [{ level: 'stop' | 'change' | 'ok', id, text, names: [string], src: [ids] }], most serious first.
// "stop": not for you now. "change": move one to another time. "ok": a pair people worry about that is fine.
const ACID = ['aha', 'bha'];
export const CLASH_RULES = Object.freeze([
  { id: 'twoRetinoids', level: 'change', src: ['aadRetinoid'], text: 'Two retinoids: use one, not both.' },
  { id: 'retinoidAcid', level: 'change', src: ['aadRetinoid', 'kornhauser2010'], text: 'Retinoid and an exfoliating acid at the same time: too irritating. Use the acid on other nights.' },
  { id: 'tretBpo', level: 'change', src: ['martin1998', 'aadAcne2024'], text: 'Benzoyl peroxide can break down tretinoin. Benzoyl peroxide in the morning, tretinoin at night.' },
  { id: 'retinoidBpo', level: 'change', src: ['aadRetinoid', 'aadAcne2024'], text: 'Retinoid and benzoyl peroxide at the same time can be too drying. Benzoyl peroxide in the morning, the retinoid at night.' },
  { id: 'adapaleneBpo', level: 'ok', src: ['martin1998', 'aadAcne2024'], text: 'Adapalene and benzoyl peroxide are fine together: adapalene stays stable (they are even sold as one gel). Start slowly.' },
  { id: 'twoAcids', level: 'change', src: ['kornhauser2010'], text: 'Two exfoliating acids at once is a lot for most skin. Pick one per evening.' },
  { id: 'acidBpo', level: 'change', src: ['aadAcne2024', 'kornhauser2010'], text: 'Exfoliating acid and benzoyl peroxide together can over-dry. Use them at different times of day.' },
  { id: 'vitcBpo', level: 'change', src: ['alniaimi2017'], text: 'Benzoyl peroxide can break down vitamin C. Vitamin C in the morning, benzoyl peroxide at another time.' },
  { id: 'vitcAcid', level: 'change', src: ['alniaimi2017', 'kornhauser2010'], text: 'Vitamin C with an exfoliating acid tends to sting. Vitamin C in the morning, acids in the evening.' },
  { id: 'retinoidAm', level: 'change', src: ['aadRetinoid'], text: 'Retinoids go on at night: sunlight breaks some down and skin is more sun-sensitive.' },
  { id: 'noSpf', level: 'change', src: ['aadRetinoid', 'kornhauser2010', 'aadSunApply'], text: 'You use a retinoid or an acid: add a broad-spectrum SPF 30+ sunscreen every morning.' },
  { id: 'vitcNiacinamide', level: 'ok', src: ['bissett2005', 'alniaimi2017'], text: 'Vitamin C and niacinamide are fine together.' },
  { id: 'pregRetinoid', level: 'stop', src: ['nice198', 'aadRetinoid', 'chien2016'], text: 'Retinoids are not for use when pregnant, trying to get pregnant or breastfeeding. Stop it and ask your doctor what to use instead.' },
  { id: 'pregHq', level: 'stop', src: ['chien2016', 'harvardMelasma'], text: 'Hydroquinone: check with your doctor before using it when pregnant or breastfeeding.' },
  // [J] Domain training, 10 Dec 2026: salicylic acid in pregnancy is acceptable at low strength on small areas or as a
  // wash; broad, high-strength or occluded use (peels) is best avoided (Chien 2016; Mayo Clinic; Kutlu 2023 review).
  { id: 'pregBha', level: 'change', src: ['chien2016', 'mayoPregAcne'], text: 'Salicylic acid when pregnant or breastfeeding: a wash-off product, or 2% or less on small areas only, and no salicylic acid peels. Check with your doctor or pharmacist.' },
  { id: 'rxTablets', level: 'stop', src: ['aadAcne2024'], text: 'You take tablets for your skin: check with your prescriber before adding retinoids, acids or benzoyl peroxide.' },
  { id: 'minorRetinoid', level: 'stop', src: ['yaleKids'], text: 'Under 18: retinoids only with a doctor\'s advice.' },
  { id: 'hq', level: 'change', src: ['harvardMelasma'], text: 'Hydroquinone is a prescription product in many countries: use it only as a doctor told you.' },
]);
const RULE = Object.fromEntries(CLASH_RULES.map(r => [r.id, r]));

export function checkClashes(items = [], who = {}) {
  const prods = items.map(p => ({ name: p.name || 'Product', when: p.when || 'both', acts: activesOf(p) }));
  const out = [], seen = new Set();
  const add = (id, names) => { const key = id + '|' + [...new Set(names)].sort().join('|'); if (seen.has(key)) return; seen.add(key); out.push({ ...RULE[id], names: [...new Set(names)] }); };
  const has = (p, g) => p.acts.some(a => a.group === g), hasId = (p, id) => p.acts.some(a => a.id === id);
  for (const slot of ['am', 'pm']) {
    const ps = prods.filter(p => p.when === slot || p.when === 'both');
    const withG = g => ps.filter(p => has(p, g));
    const ret = withG('retinoid'), acids = ps.filter(p => ACID.some(g => has(p, g))), bpo = withG('bpo'), vitc = withG('vitc');
    if (ret.length > 1) add('twoRetinoids', ret.map(p => p.name)); // one product listing two retinoid forms is fine
    if (ret.length && acids.length && !(ret.length === 1 && acids.length === 1 && ret[0] === acids[0])) add('retinoidAcid', [...ret, ...acids].map(p => p.name));
    if (bpo.length && ret.length) {
      for (const r of ret) {
        if (hasId(r, 'tretinoin')) add('tretBpo', [r.name, ...bpo.map(p => p.name)]);
        else if (r.acts.filter(a => a.group === 'retinoid').every(a => a.id === 'adapalene')) add('adapaleneBpo', [r.name, ...bpo.map(p => p.name)]);
        else add('retinoidBpo', [r.name, ...bpo.map(p => p.name)]);
      }
    }
    const acidGroups = new Set(acids.flatMap(p => p.acts.filter(a => ACID.includes(a.group)).map(a => a.group)));
    if (acids.length > 1 || acidGroups.size > 1) add('twoAcids', acids.map(p => p.name));
    if (acids.length && bpo.length && !acids.every(p => bpo.includes(p))) add('acidBpo', [...acids, ...bpo].map(p => p.name));
    if (vitc.length && bpo.length) add('vitcBpo', [...vitc, ...bpo].map(p => p.name));
    if (vitc.length && acids.length && !(vitc.length === 1 && acids.length === 1 && vitc[0] === acids[0])) add('vitcAcid', [...vitc, ...acids].map(p => p.name));
    if (vitc.length && withG('niacinamide').length) add('vitcNiacinamide', [...vitc, ...withG('niacinamide')].map(p => p.name));
    if (slot === 'am' && prods.some(p => p.when === 'am' && has(p, 'retinoid'))) add('retinoidAm', prods.filter(p => p.when === 'am' && has(p, 'retinoid')).map(p => p.name));
  }
  const all = g => prods.filter(p => has(p, g));
  if ((all('retinoid').length || all('aha').length || all('bha').length) && !prods.some(p => p.when !== 'pm' && has(p, 'spf'))) add('noSpf', [...all('retinoid'), ...all('aha'), ...all('bha')].map(p => p.name));
  if (who.pregnant && all('retinoid').length) add('pregRetinoid', all('retinoid').map(p => p.name));
  if (who.pregnant && all('hydroquinone').length) add('pregHq', all('hydroquinone').map(p => p.name));
  else if (all('hydroquinone').length) add('hq', all('hydroquinone').map(p => p.name));
  if (who.pregnant && all('bha').length) add('pregBha', all('bha').map(p => p.name));
  if ((who.rx || []).includes('tablets') && ['retinoid', 'aha', 'bha', 'bpo'].some(g => all(g).length)) add('rxTablets', ['retinoid', 'aha', 'bha', 'bpo'].flatMap(g => all(g)).map(p => p.name));
  if (who.minor && all('retinoid').length && !(who.rx || []).includes('retinoid')) add('minorRetinoid', all('retinoid').map(p => p.name));
  const order = { stop: 0, change: 1, ok: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}
