// Nutrient inventory (QK review, 12 Dec 2026, section 3A): every vitamin and mineral the app touches, reconciled
// against the app's ACTUAL data files, one record each. Food intake, lab findings and diagnoses are kept apart.
// Nothing here changes app behaviour: it reads the live modules and writes the review documents.
//
//   node tools/nutrient-inventory.mjs          → writes docs/review/nutrient-inventory.md and nutrient-register.json
//   node tools/nutrient-inventory.mjs --check  → fails if a marker, food nutrient or supplement in the code has no record
//
// The 29 names come from the earlier draft list (docs/review/nutrients-handoff-draft.json). A record says what the app
// really supports; "none" means no supported path, which is a valid, honest answer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = await import(path.join(ROOT, 'js/bloods.js'));
const R = await import(path.join(ROOT, 'js/bloods-rules.js'));
const FP = await import(path.join(ROOT, 'js/foodplus.js'));
const SU = await import(path.join(ROOT, 'js/supplements.js'));
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/review/nutrients-handoff-draft.json'), 'utf8'));

// Hand mapping from each draft name to the app's own ids. Every id is checked against the live modules below.
const MAP = {
  'Iron': { food: 'iron', markers: ['ferritin', 'iron', 'tibc', 'tsat', 'transferrin'], supp: 'iron' },
  'Vitamin A': {}, 'Vitamin B1 · Thiamin': {}, 'Vitamin B2 · Riboflavin': {}, 'Vitamin B3 · Niacin': {},
  'Vitamin B5 · Pantothenic acid': {}, 'Vitamin B6': {}, 'Vitamin B7 · Biotin': {},
  'Vitamin B9 · Folate': { markers: ['folate'], supp: 'folate' },
  'Vitamin B12': { food: 'b12', markers: ['b12'], supp: 'b12' },
  'Vitamin C': {}, 'Vitamin D': { food: 'vitd', markers: ['vitd'], supp: 'vitd' }, 'Vitamin E': {}, 'Vitamin K': {},
  'Calcium': { food: 'calcium', markers: ['ca'] }, 'Chloride': { markers: ['cl'] }, 'Chromium': {}, 'Copper': {},
  'Fluoride': {}, 'Iodine': {}, 'Magnesium': { markers: ['mg'], supp: 'magnesium' }, 'Manganese': {}, 'Molybdenum': {},
  'Phosphorus': { markers: ['phos'] }, 'Potassium': { markers: ['k'] }, 'Selenium': {}, 'Sodium': { markers: ['na'] },
  'Zinc': { markers: ['zinc'] }, 'Choline': {},
};
// Food items the finder has that are not vitamins or minerals (kept so --check sees every finder entry).
const NON_MICRO_FOOD = new Set(['fibre']);
// Lab markers that are not a vitamin or mineral measure. They are listed separately as descriptive-only or rule-backed.
const supported = new Set(Object.values(MAP).flatMap(m => m.markers || []));

const ruleOf = id => R.RULES.find(r => r.markers.includes(id)) || null;
// The supplement card a low blood result shows (js/supplements.js fromBloods, on screen via js/bloodsplan-ui.js
// suppCards). Reported here so the register never says "describe only" for a marker that does show a dose
// (department audit, 17 Dec 2026). Read from the live table; nothing is added.
function suppCard(markers) {
  const ids = markers.filter(id => SU.BLOOD_SUPPS[id]);
  return ids.map(id => { const t = SU.BLOOD_SUPPS[id];
    return ` Supplement card from a low blood result (${id}): food first (${t.food.length} ideas); then ${t.name}, ${t.low.dose}, upper limit ${t.ul} (${t.src}), only for an adult who has confirmed no health condition and no regular medicine; food only when under 18, pregnant, breastfeeding, trying for a baby, with a declared condition or medicine, or with no age on file. A result over a year old gives a retest card only.`; }).join('');
}
function allowed(markers) {
  const rules = [...new Set(markers.map(ruleOf).filter(Boolean))];
  if (!rules.length) return markers.length ? `${suppCard(markers) ? 'No plan change from the lab rules.' : 'Describe only: the value, unit and the lab\'s own range. No automatic change.'}${suppCard(markers)}` : 'None: no supported path.';
  return rules.map(r => r.privateReview ? `${r.name}: private flag against the lab's own range and an editable appointment summary. Nothing changes in training, meals or Today on its own.`
    : `${r.name}: below the lab's own range, the plan offers ${[...new Set([...(r.low?.out || [])].map(a => a.text?.split(':')[0] || a.id))].join('; ') || 'a doctor note'} (each can be undone). Inside the lab's range but under the app's preferred target: described only, nothing changes. Above range: ${(r.doctorOnly || []).includes('high') ? 'see your doctor, no plan change' : 'plan actions as written'}.`).join(' ') + suppCard(markers);
}
export function build() {
  const rows = draft.map(([name, , diet, lab, reported]) => {
    const m = MAP[name];
    if (!m) throw new Error(`No mapping for "${name}"`);
    const markers = (m.markers || []).map(id => { const x = B.marker(id); if (!x) throw new Error(`${name}: unknown marker ${id}`); return { id, name: x.name, units: x.units, rule: ruleOf(id)?.id || null }; });
    const food = m.food ? FP.NUTRIENTS[m.food] : null; if (m.food && !food) throw new Error(`${name}: food finder has no ${m.food}`);
    const supp = m.supp ? SU.match(m.supp === 'vitd' ? 'vitamin d' : m.supp === 'b12' ? 'b12' : m.supp) : null; if (m.supp && !supp) throw new Error(`${name}: supplements has no ${m.supp}`);
    const status = markers.length || food || supp ? 'supported (partial)' : 'not supported';
    return {
      name, status,
      dietaryInput: food ? `Foods-high-in finder: ${food.foods.length} desi foods, ${food.unit} per portion (USDA FDC SR Legacy), daily amount from NIH ODS adults 19–50. Not tracked per meal: the food log holds energy, protein, carbs, fat and fibre only.` : 'None. The food log does not track it.',
      reportedSymptom: name === 'Iron' ? 'Tiredness, workouts feeling harder, hair shedding, heavier periods: ticked by the person, dated, untick removes it (js/connections.js). Collected for the appointment summary only, never a cause.' : 'None.',
      measuredTest: markers.length ? markers.map(x => `${x.name} (${x.id}; ${x.units.join(', ')})`).join('; ') : 'None.',
      acceptedUnits: [...new Set(markers.flatMap(x => x.units))],
      intervalSource: markers.length ? 'The lab\'s own printed range when entered; otherwise the app\'s typical range, labelled as such.' : 'n/a',
      exclusions: markers.some(x => x.rule === 'ferritin') ? 'Under 18, pregnant or breastfeeding: no ferritin evaluation (js/connections.js).' : markers.length ? 'Hormone and doctor-only sides give no plan change.' : 'n/a',
      supplement: supp ? (supp.ironRule ? 'Iron: doctor-only. The app never suggests or doses iron.' : `${supp.name}: checked against the safe upper limit where one is set (js/supplements.js LIMITS); suggestions only for people with no declared condition or medicine.`) : 'None.',
      uncertainty: 'Lab methods and ranges differ; one result is one moment. No accuracy or diagnostic claim.',
      allowedAction: allowed(markers.map(x => x.id)),
      draftDiet: diet, draftLab: lab, draftReported: reported,
      reviewOwner: 'QK (coach) and a registered dietitian or clinician', reviewStatus: 'NOT REVIEWED', version: 'draft-2026-12-12',
    };
  });
  // Lab markers in the code that are not one of the 29 nutrients: listed so nothing is silently out of scope.
  const otherMarkers = B.MARKERS.map(x => x.id).filter(id => !supported.has(id)).map(id => ({ id, name: B.marker(id).name, rule: ruleOf(id)?.id || null }));
  return { rows, otherMarkers };
}
export function check() {
  const problems = [];
  for (const k of Object.keys(FP.NUTRIENTS)) if (!NON_MICRO_FOOD.has(k) && !Object.values(MAP).some(m => m.food === k)) problems.push(`food finder nutrient "${k}" has no record`);
  for (const c of [...SU.CHOICES.map(c => c.id), 'iron']) if (['vitd', 'b12', 'folate', 'magnesium', 'iron'].includes(c) && !Object.values(MAP).some(m => m.supp === c)) problems.push(`supplement "${c}" has no record`);
  for (const id of Object.keys(SU.BLOOD_SUPPS)) if (!['omega3'].includes(id) && !Object.values(MAP).some(m => (m.markers || []).includes(id) || m.supp === id)) problems.push(`blood-linked supplement "${id}" has no record`);
  if (draft.length !== Object.keys(MAP).length) problems.push(`draft has ${draft.length} names, map has ${Object.keys(MAP).length}`);
  build(); // throws on an unknown id
  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes('--check')) { const p = check(); if (p.length) { console.error(p.join('\n')); process.exit(1); } console.log('nutrient inventory: every food, marker and supplement has a record'); process.exit(0); }
  const { rows, otherMarkers } = build();
  fs.writeFileSync(path.join(ROOT, 'docs/review/nutrient-register.json'), JSON.stringify({ version: 'draft-2026-12-12', rows, otherMarkers }, null, 1) + '\n');
  const sup = rows.filter(r => r.status !== 'not supported');
  const md = [`# Nutrient inventory (draft, 12 Dec 2026)`, '',
    `Generated by \`node tools/nutrient-inventory.mjs\` from the live code. **Not reviewed**: every row needs QK and a registered dietitian or clinician before any wording or action changes.`, '',
    `Of the ${rows.length} vitamins and minerals in the earlier draft list, **${sup.length}** have some supported path in the app and **${rows.length - sup.length}** have none. "None" is reported as none, not filled in.`, '',
    '| Nutrient | Food (diet) | Lab test | Supplement | What the app may do |', '|---|---|---|---|---|',
    ...rows.map(r => `| ${r.name} | ${r.dietaryInput.startsWith('None') ? '—' : 'Finder only'} | ${r.measuredTest === 'None.' ? '—' : r.measuredTest.replace(/\|/g, '/')} | ${r.supplement === 'None.' ? '—' : r.supplement.split(':')[0]} | ${r.allowedAction.replace(/\|/g, '/')} |`), '',
    '## Rules kept separate', '',
    '- Food intake, lab findings and diagnoses are separate. Logging food never produces a lab conclusion, and a lab result never produces a diagnosis.',
    '- The ferritin rule is not copied onto other nutrients. Inside the lab\'s printed range, a preferred target is described only, for every rule (tests/preferred-target.test.mjs).',
    '- Iron is never suggested or dosed by the app.', '',
    `## Other lab markers in the code (${otherMarkers.length})`, '',
    otherMarkers.map(m => `${m.name}${m.rule ? ` (rule: ${m.rule})` : ''}`).join(' · '), '',
    'Full records, including the draft wording for each row: `docs/review/nutrient-register.json`.', ''].join('\n');
  fs.writeFileSync(path.join(ROOT, 'docs/review/nutrient-inventory.md'), md);
  console.log(`wrote ${rows.length} records (${sup.length} supported), ${otherMarkers.length} other markers`);
}
