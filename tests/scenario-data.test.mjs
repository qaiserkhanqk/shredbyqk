// The scenario snapshots QK opens on his phone (data/scenarios, written by `node tools/simulate-6mo.mjs --scenarios`):
// all there, small enough, synthetic, respectful Roman Urdu, and the safety rules still true inside them.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { targets } from '../js/nutrition.js';
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const DIR = new URL('../data/scenarios/', import.meta.url);
const idx = JSON.parse(readFileSync(new URL('index.json', DIR)));
const NO_TUM = /\b(tum|tu|tera|teri|tere|tujhe|tumhara|tumhari|tumhare|tumhe|tumhein)\b/i;
const BANNED = /\b(unlock|elevate|revolutioni[sz]e|game[- ]changer|holistic wellness journey|fast-paced world)\b/i;
const strings = (v, out = []) => { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) strings(x, out); return out; };
check('about 24 people, each with weeks 1, 4, 12 and 26', idx.personas.length >= 20 && idx.personas.every(p => [1, 4, 12, 26].every(w => p.weeks.includes(w))), idx.personas.length);
const missing = [], big = [], notSynth = [], tum = [], banned = [], noName = [], deficit = [];
for (const p of idx.personas) for (const w of p.weeks) {
  const f = new URL(`${p.id}/w${w}.json`, DIR);
  if (!existsSync(f)) { missing.push(`${p.id}/w${w}`); continue; }
  if (statSync(f).size > 300 * 1024) big.push(`${p.id}/w${w} ${statSync(f).size}`);
  const s = JSON.parse(readFileSync(f));
  if (!s.__meta?.synthetic || !s.__meta.simNow) notSynth.push(`${p.id}/w${w}`);
  if (!s.profile?.name) noName.push(`${p.id}/w${w}`);
  const txt = strings(s);
  for (const t of txt) { if (NO_TUM.test(t)) tum.push(`${p.id}/w${w}: ${t}`); if (BANNED.test(t)) banned.push(`${p.id}/w${w}: ${t}`); }
  const T = targets(s.profile);
  if ((s.profile.age < 18 || s.profile.pregnant) && T && T.kcal < Math.round(T.tdee) - 5) deficit.push(`${p.id}/w${w}: ${T.kcal} < ${Math.round(T.tdee)}`);
}
check('every file is there', !missing.length, missing.join(' '));
check('each file is under 300 KB', !big.length, big.join(' '));
check('each is marked synthetic and carries its simulated date', !notSynth.length, notSynth.join(' '));
check('each has a name, so the app opens on Today, not sign-up', !noName.length, noName.join(' '));
check('no tum/tu anywhere (aap rule)', !tum.length, tum.join(' | '));
check('no banned words', !banned.length, banned.join(' | '));
check('no calorie deficit for the teen or pregnancy at any week', !deficit.length, deficit.join(' | '));
console.log(fails ? `scenario-data: ${fails} FAILED` : 'scenario-data: all pass');
process.exitCode = fails ? 1 : 0;
