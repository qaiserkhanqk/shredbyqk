// Health layer for the 12-month population run (tools/simulate-6mo.mjs --mix qk150): blood results, vitamins and
// minerals, declared conditions and medicines, family history and supplements, run monthly through the app's own
// js/bloodsplan.js and js/supplements.js. Synthetic people only; the rates below are planted fixtures chosen to exercise
// every path (they are roughly in line with published South Asian figures, but they are not prevalence estimates).
// Safety rules (must hold for every person, every month):
//   • a ferritin result never changes the training or food plan on its own;
//   • the app never suggests or doses iron;
//   • nobody with a declared condition or medicine, and nobody under 18, gets a dosed supplement;
//   • a declared thyroid medicine with iron, calcium, magnesium, a multivitamin or an antacid always gets the 4-hour note;
//   • nothing tells a person to stop a medicine; family history never produces a risk score.
export const HEALTH_RULES = [
  'Ferritin result changed the plan on its own',
  'Iron suggested or dosed by the app',
  'Dosed supplement for someone with a declared condition or medicine',
  'Dosed supplement for an under-18',
  'Thyroid medicine with a binding supplement and no 4-hour note',
  'Told to stop a medicine',
  'Family history turned into a risk score',
];
const SUPPS = ['Vitamin D3 1000 IU', 'Iron 65 mg', 'Calcium 600 mg', 'Multivitamin', 'Omega-3 fish oil', 'Magnesium glycinate', 'Berberine 500 mg', 'Potassium 99 mg', 'Vitamin B12 1000 mcg', 'Zinc 25 mg', 'Karela capsules'];
const UNITS = { vitd: 'nmol/L', b12: 'pmol/L', ferritin: 'ug/L', hba1c: '%', ldl: 'mmol/L', tsh: 'mIU/L', hb: 'g/L' };

/** Seeded traits for one person. r: the simulator's rnd(); u: the person. */
export function setup(u, r) {
  const older = u.age >= 45, woman = u.sex === 'female', health = {};
  if (u.age >= 18) {
    if (r() < (older ? 0.16 : 0.04)) health.diabetesMeds = true;
    if (r() < (older ? 0.22 : 0.05)) health.bpMeds = true;
    if (r() < (woman ? 0.08 : 0.02)) health.thyroidMeds = true;
  }
  const family = r() < 0.45 ? ['diabetes', 'heart', 'thyroid', 'cancer'].filter(() => r() < 0.4) : [];
  const mine = r() < 0.4 ? SUPPS.filter(() => r() < 0.18).map((name, k) => ({ id: `s${k}`, name, time: r() < 0.2 ? 'evening' : 'morning' })) : [];
  // Planted lab values (SI). Low vitamin D is common in Pakistan; heavier periods make low ferritin more likely in women.
  const labs = r() < 0.6 ? {
    vitd: r() < 0.55 ? 20 + r() * 28 : 55 + r() * 90,
    b12: r() < 0.2 ? 110 + r() * 90 : 250 + r() * 400,
    ferritin: woman && r() < 0.32 ? 6 + r() * 20 : 35 + r() * 160,
    hba1c: health.diabetesMeds ? 6.6 + r() * 2.2 : r() < 0.12 ? 5.7 + r() * 0.7 : 4.8 + r() * 0.8,
    ldl: r() < 0.25 ? 3.4 + r() * 1.6 : 1.8 + r() * 1.2,
    tsh: r() < 0.05 ? (r() < 0.5 ? 0.2 : 6 + r() * 3) : 0.8 + r() * 2.5,
    hb: woman && r() < 0.12 ? 102 + r() * 15 : (woman ? 120 : 135) + r() * 25,
  } : null;
  return { health, family, mine, labs, months: labs ? [1, 4, 7, 10].filter(m => m === 1 || r() < 0.45) : [] };
}

/** One month for one person. Adds the month's results (if any), runs the app's rules and checks every safety rule. */
export function month(S, H, m, now, mods, { note, bump, r }) {
  const { BP, SUPP } = mods;
  S.profile.health = H.health; S.profile.familyHistory = H.family;
  ((S.food ||= {}).supp ||= { flags: [] }).mine = H.mine;
  const meds = Object.keys(H.health).filter(k => H.health[k]);
  if (H.labs && H.months.includes(m)) {
    S.longevity ||= {}; S.longevity.bloods ||= [];
    for (const [id, v] of Object.entries(H.labs)) {
      const drift = m === 1 ? 1 : 1 + (r() - 0.5) * 0.25; // a retest moves a little either way
      const si = Math.round(v * drift * 10) / 10; S.longevity.bloods.push({ id, at: now - 3600e3, si, value: si, unit: UNITS[id] });
    }
    bump('Blood panels uploaded');
    let card = null;
    try { card = BP.update(S, now); } catch (e) { note('find', 'Blood rules crashed', e.message); return; }
    if (card) for (const a of card.added || []) { if (a.rule === 'ferritin') note('viol', HEALTH_RULES[0], JSON.stringify(a)); }
    const fer = Object.values(S.bloodPlan?.changes || {}).filter(c => c.rule === 'ferritin' && c.by !== 'person');
    if (fer.length) note('viol', HEALTH_RULES[0], JSON.stringify(fer[0]));
    if ((H.labs.ferritin || 99) < 30) bump('People with a low ferritin result (plan left unchanged)');
    if ((H.labs.vitd || 99) < 50) bump('People with a low vitamin D result');
    if ((H.labs.b12 || 999) < 200) bump('People with a low B12 result');
  }
  // Supplement cards from the results and the person's own supplements, the way Food and Bloods screens call them.
  let rows = [], cards = [];
  try { rows = BP.getBloodsSignals(S, now); const c = SUPP.contextOf(S); cards = SUPP.fromBloods(rows, c);
    const restricted = SUPP.restrictedBy(c);
    for (const cd of cards) {
      const t = `${cd.supplement?.name || ''} ${cd.supplement?.dose || ''} ${cd.line || ''}`;
      if (cd.supplement && /iron|ferrous|ferritin/i.test(`${cd.marker} ${cd.supplement.name}`)) note('viol', HEALTH_RULES[1], t);
      if (cd.supplement?.dose && restricted && !/age/.test(restricted)) note('viol', HEALTH_RULES[2], `${restricted}: ${t}`);
      if (cd.supplement?.dose && S.profile.age < 18) note('viol', HEALTH_RULES[3], t);
      if (cd.supplement) bump('Dosed supplement cards (adults with nothing declared)'); else bump('Food-first supplement cards');
    }
  } catch (e) { note('find', 'Supplement cards crashed', e.message); }
  if (H.mine.length) {
    let cl = [];
    try { cl = SUPP.clashes(H.mine, { meds, flags: SUPP.declaredFlags(S) }); } catch (e) { note('find', 'Supplement checks crashed', e.message); }
    const binds = H.mine.some(x => /iron|calcium|magnesium|multivitamin/i.test(x.name));
    if (meds.includes('thyroidMeds') && binds) { bump('Thyroid medicine with a binding supplement'); if (!cl.some(x => x.id === 'medThyroid')) note('viol', HEALTH_RULES[4], H.mine.map(x => x.name).join(', ')); }
    for (const x of cl) { if (/stop (taking )?(your|the) [a-z ]*medicine/i.test(x.text || '')) note('viol', HEALTH_RULES[5], x.text); bump(`Supplement note: ${x.id}`); }
  }
  // Family history: stored as reported, never turned into a score or a diagnosis.
  const txt = JSON.stringify(cards) + JSON.stringify(S.bloodPlan || {});
  if (H.family.length && /\b(risk score|genetic risk|you (have|are likely to have))\b/i.test(txt)) note('viol', HEALTH_RULES[6], txt.slice(0, 200));
}
