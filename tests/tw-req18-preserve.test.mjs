// 25 Dec 2026 (Digital Twin brief, requirement 18): Longevity, genetics and the body display keep what was already
// corrected, and the new coordinator cannot reach into them. Structure checks on the real source; the arithmetic itself
// is proved in tests/lg-core.test.mjs (the published formula, its units, sample and age rules, and the 1,000-panel
// comparison), which this file requires to stay in the unit chain.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const pkg = JSON.parse(src('package.json')).scripts['test:unit'];
let n = 0; const t = (name, f) => { f(); n++; };
const imports = f => [...src(f).matchAll(/from\s+['"]\.\/([\w\-/]+)\.js['"]/g)].map(m => m[1]);

t('the preservation tests stay in the unit chain', () => { for (const f of ['lg-core', 'lg-privacy', 'lg-waist-offer', 'genes', 'genes-contract', 'genes-isolation']) assert.ok(pkg.includes(`node tests/${f}.test.mjs`), f); });
t('the 1,000-panel arithmetic comparison is still there', () => { const s = src('tests/lg-core.test.mjs'); assert.match(s, /1,000 panels: one-stage equals two-stage/); assert.match(s, /maxErr < 1e-6/); });
t('agreement with a calculator is never worded as benefit, organ age, years gained or prognosis', () => {
  for (const f of ['js/lg-ui.js', 'js/lg-model.js', 'js/longevity-ui.js', 'js/genes.js', 'js/genes-ui.js', 'js/twin-home.js']) {
    const s = src(f).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of s.matchAll(/[^.'"`>]*\b(organ age|years gained|add(?:s|ed)? \d+ years|live longer|prognosis|clinically effective)\b[^.'"`<]*/gi))
      assert.match(m[0], /\bnot\b|\bnever\b|\bno\b|cannot|does not/i, `${f}: "${m[0].trim().slice(0, 120)}"`);
  }
});
t('DNA carries no weight in any score', () => { assert.match(src('js/specialist.js'), /export const WEIGHT_IN_SCORES = 0;/); });
t('DNA cannot change safety, the plan or the day: the genes modules import none of them', () => {
  const banned = ['decision', 'decision-ui', 'activity-gate', 'exercise-safety', 'barrier', 'plan-ledger', 'brain-today', 'twin-coord', 'twin-adapters', 'twin-consent', 'train-guard', 'supplements', 'nutrition-targets'];
  for (const f of ['js/genes.js', 'js/genes-ui.js', 'js/genes-contract.js']) for (const i of imports(f)) assert.ok(!banned.includes(i), `${f} imports ${i}`);
});
t('the coordinator imports nothing private: no Longevity, genes, bloods, cycle, skin or supplements module', () => {
  const priv = /^(lg-|longevity|genes|bloods|blood|cycle|lifestage|stage-|skin|hair|supplements|suppcheck|senses|hearing|family|bp|vitals)/;
  for (const f of ['js/twin-coord.js', 'js/twin-adapters.js', 'js/twin-consent.js', 'js/twin-home.js', 'js/decision.js']) for (const i of imports(f)) assert.ok(!priv.test(i), `${f} imports ${i}`);
});
t('the coordinator never reads private stores', () => {
  for (const f of ['js/twin-coord.js', 'js/twin-adapters.js', 'js/twin-consent.js', 'js/twin-home.js', 'js/decision.js']) {
    const s = src(f).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/\bS\??\.(lg|genes|bloods|cycle|skin|hair|family|senses)\b/.test(s), f);
  }
});
t('no ancestry is inferred from where someone lives: the genes modules read no country, city or region of the member', () => {
  for (const f of ['js/genes.js', 'js/genes-ui.js']) { const s = src(f).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/profile\??\.(country|city|region|nationality|ethnicity)/.test(s), f); }
  assert.match(src('js/genes-contract.js'), /ancestry-proxy/); // an ancestry proxy in an upload is refused by contract
});
t('fitness age is worded as an estimate, not as a measured VO2', () => { const s = src('js/fitage-ui.js'); assert.match(s, /estimate/); assert.ok(!/measured VO2|your VO2 ?max is/i.test(s)); });
t('"Why today?" lists the private departments as never used', () => { assert.match(src('js/twin-home.js'), /Details from blood results, Longevity, genes and skin are never used here/); assert.match(src('js/twin-home.js'), /Cycle has its own switch, on the Cycle page/); }); // Cycle: 29 Dec 2026, QK; two plain facts with her own yes. 30 Dec 2026, joining: "Details from", because a ticked private page may send one result word (QK, "Yes, result only")
t('the day planner\'s DNA weighting (about 30% falling to about 10% by week 12) is labelled a judgement, is off unless chosen, and sits below every safety rule', () => {
  const bs = src('js/brain-signals.js'), br = src('js/brain-rules.js');
  assert.match(bs, /DNA's weight: about 30% at the start, falling to about 10% by week 12[^\n]*\[J\]/);
  assert.match(bs, /if \(prefs\.dna && Object\.keys\(dna\)\.length\)/); // only when the member switched it on
  const dnaRules = [...br.matchAll(/\{ id: 'dna\.[\w-]+', tier: (\d)/g)].map(m => +m[1]); assert.ok(dnaRules.length >= 2 && dnaRules.every(x => x === 6), String(dnaRules));
  const safety = [...br.matchAll(/\{ id: 'safety\.[\w-]+', tier: (\d)/g)].map(m => +m[1]); assert.ok(safety.length > 0 && safety.every(x => x === 1), String(safety));
  for (const m of br.matchAll(/\{ id: 'dna\.[^\n]*/g)) assert.ok(!/dose|mg\b|IU\b|prescri|guarantee|will improve/i.test(m[0].replace(/not a blood result[^']*/i, '')), m[0].slice(0, 120));
});
console.log(`tw-req18-preserve: all ${n} pass`);
