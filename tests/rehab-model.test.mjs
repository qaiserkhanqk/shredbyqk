// On-device rehab form models (js/rehab-model.js, weights js/rehab-model-weights.js, trained by
// tools/rehab-eval/train.mjs). Checks the stored models, how model and rules are combined, that the rules stay as the
// fallback, that nothing leaves the phone, speed, and that the model card covers every model.
// Run: node tests/rehab-model.test.mjs
import { readFileSync } from 'node:fs';
import { REHAB_MODELS } from '../js/rehab-model-weights.js';
import { SIGNALS, frameSignals, repFeatures, featureNames, predict, judgeRep, modelFor, MODEL_FLAG } from '../js/rehab-model.js';
import { RepEngine } from '../js/exercises.js';
import { exFor } from '../js/library.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

/* ---------- stored models ---------- */
const models = Object.entries(REHAB_MODELS.models || {}), nf = featureNames().length;
check('weights carry a version and the feature list they were trained on', /^rehab-form-/.test(REHAB_MODELS.version) && JSON.stringify(REHAB_MODELS.features) === JSON.stringify(featureNames()));
check('at least the rehab raises and sit to stand have a model', ['sitToStand', 'shoulderAbdRaise', 'shoulderScapRaise', 'shoulderFlexRaise'].every(k => REHAB_MODELS.models[k]));
for (const [k, m] of models) {
  const d = nf + (m.rule ? 1 : 0);
  check(`${k}: mode ${m.mode}, sizes match (${d} inputs)`, ['rules', 'model', 'stack', 'or'].includes(m.mode) && m.mu.length === d && m.sd.length === d && m.b.length === d + 1
    && m.sd.every(v => v > 0) && m.b.every(Number.isFinite) && m.lo < m.thr && m.thr < m.hi);
  check(`${k}: library exercise exists`, !!exFor(k.split(':')[0]));
}
const src = readFileSync(new URL('../tools/rehab-eval/train.mjs', import.meta.url), 'utf8');
check('weights version matches the training script (retrain after changing it)', src.includes(`VERSION = '${REHAB_MODELS.version}'`));

/* ---------- combining model and rules (on a stand-in model) ---------- */
const rows = Array.from({ length: 20 }, (_, i) => Object.fromEntries(SIGNALS.map(s => [s, i])));
const fake = (mode, z) => ({ mode, thr: 0.5, lo: 0.15, hi: 0.85, rule: false, mu: new Array(nf).fill(0), sd: new Array(nf).fill(1), b: [z, ...new Array(nf).fill(0)] });
const keep = REHAB_MODELS.models.__t;
const J = (mode, z, rule) => { REHAB_MODELS.models.__t = fake(mode, z); return judgeRep('__t', 'side', rows, rule); };
const sure0 = -4, mild0 = -1, mild1 = 1, sure1 = 4; // p ≈ 0.02, 0.27, 0.73, 0.98
check('no model: nothing changes (rules decide)', judgeRep('noSuchExercise', 'side', rows, true) === null);
check('too few frames: no model verdict', (() => { REHAB_MODELS.models.__t = fake('model', sure1); return judgeRep('__t', 'side', rows.slice(0, 3), false) === null; })());
check("'rules' mode: the model is only logged", (() => { const a = J('rules', sure0, true), b = J('rules', sure1, false); return a.flagged && !a.unsure && !a.demote && !b.flagged && !b.unsure; })());
check("'model' mode: model flags → fault even with no rule fault", (() => { const a = J('model', mild1, false); return a.flagged && !a.unsure; })());
check("'model' mode: model mildly clears a rule fault → rule fault demoted to a replay note", (() => { const a = J('model', mild0, true); return !a.flagged && a.demote && !a.unsure; })());
check('strong disagreement → "not sure", never clean, never a fault', (() => { const a = J('model', sure0, true), b = J('model', sure1, false), c = J('or', sure0, true);
  return a.unsure && !a.flagged && b.unsure && !b.flagged && c.unsure; })());
check("'or' mode: a rule fault stays a fault when the model mildly disagrees", (() => { const a = J('or', mild0, true); return a.flagged && !a.demote; })());
check('agreement: both clean → clean; both flag → fault', (() => { const a = J('model', sure0, false), b = J('model', sure1, true); return !a.flagged && !a.unsure && b.flagged && !b.unsure; })());
check('model flag has a cue, reason and label', !!(MODEL_FLAG.cue && MODEL_FLAG.why && MODEL_FLAG.wrong && MODEL_FLAG.tag));
if (keep) REHAB_MODELS.models.__t = keep; else delete REHAB_MODELS.models.__t;

/* ---------- rules stay the fallback; model only where it belongs ---------- */
const P = libId => new RepEngine(exFor(libId), 'side');
check('gym curl outside a rehab plan: no model', !P('curl').modelOn);
check('curl inside a rehab plan: model on when one is stored', new RepEngine(exFor('curl'), 'side', { rehab: true }).modelOn === !!modelFor('curl', 'side'));
check('rehab exercise: model on', P('sitToStand').modelOn && P('shoulderFlexRaise').modelOn);
check('training and the rules baseline can switch the model off (pure rules)', !new RepEngine(exFor('sitToStand'), 'side', null, { model: false }).modelOn);
check('exercise with no model in a rehab plan: rules only', !new RepEngine(exFor('benchPress'), 'side', { rehab: true }).modelOn);

/* ---------- on the phone: nothing sent, fast, small ---------- */
const code = readFileSync(new URL('../js/rehab-model.js', import.meta.url), 'utf8');
check('model code makes no network calls', !/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|navigator\.|supabase/i.test(code));
const wbytes = readFileSync(new URL('../js/rehab-model-weights.js', import.meta.url)).length;
check(`weights are small (${(wbytes / 1024).toFixed(1)} KB, under 60 KB)`, wbytes < 60 * 1024);
const M0 = REHAB_MODELS.models.sitToStand, rep = Array.from({ length: 120 }, (_, i) => Object.fromEntries(SIGNALS.map((s, j) => [s, 50 + 40 * Math.sin(i / 20 + j)])));
const t0 = performance.now(); for (let i = 0; i < 2000; i++) predict(M0, repFeatures(rep), 1); const ms = (performance.now() - t0) / 2000;
check(`one rep judged in ${ms.toFixed(3)} ms (under 2 ms, once per rep)`, ms < 2);
check('frame signals come from the landmarks the camera already gives', frameSignals({ knee: 90, px: Array.from({ length: 33 }, (_, i) => ({ x: 0.4 + i / 100, y: 0.2 + i / 50, v: 1 })) }, 'side', 'left')?.knee === 90);

/* ---------- model card ---------- */
const card = readFileSync(new URL('../docs/rehab-model-card.md', import.meta.url), 'utf8');
check('model card names every stored model', models.every(([k]) => card.includes(`\`${k}\``)), models.filter(([k]) => !card.includes(`\`${k}\``)).map(([k]) => k).join(','));
check('model card states the version, licences and limits', card.includes(REHAB_MODELS.version) && /CC BY 4\.0/.test(card) && /Public Domain/.test(card) && /## Limits/.test(card));
check('model card avoids claim words', !/\b(accurate|validated|diagnos\w*|cures?|treats?)\b/i.test(card.replace(/balanced accuracy/gi, '')));

console.log(fails ? `${fails} FAILED` : 'rehab-model: all pass');
process.exit(fails ? 1 : 0);
