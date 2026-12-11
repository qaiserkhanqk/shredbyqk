// Body composition summary (Longevity → Body composition, QK 2026-12-11: the tile opened the food log). Pure, so it
// is unit tested (tests/bodycomp.test.mjs). Reads only what the app already stores:
//   weigh-ins   S.food.weights (typed, or from Apple Health / a smart scale) and weights saved with a body-fat entry
//   body fat    S.scans entries with bf (tape method or a device reading), with lean, muscle, water and tape sizes
//   Apple Health  S.healthBody.fat / .lean: body fat and lean mass a smart scale saved (js/healthsync.js readBody)
//   waist       the newest of a body-fat entry's waist and the Longevity waist test (S.longevity.tests id 'waist')
// Fat-free mass is weight × (1 − body fat %): the saved value when there is one, else worked out from the body-fat
// entry's own weight, else the nearest weigh-in within 14 days. Arrows are direction only, never "better" or "worse".
import { allWeights } from './adapt.js';
import { dir } from './biology.js';

const DAY = 864e5;
const r1 = v => Math.round(v * 10) / 10;
const sorted = xs => xs.filter(x => x && Number.isFinite(+x.at)).sort((a, b) => a.at - b.at);

export function bodyComp(S = {}, now = Date.now()) {
  const weights = sorted(allWeights(S).filter(w => +w.kg > 0)).map(w => ({ at: w.at, kg: +w.kg, src: w.src || null, srcName: w.srcName || null }));
  // Smart-scale body fat from Apple Health joins the body-fat entries; its lean mass is the one measured within an hour.
  const hLean = S.healthBody?.lean || [];
  const fromHealth = (S.healthBody?.fat || []).map(x => ({ at: x.at, bf: +x.pct, bfFrom: 'health', srcName: x.source,
    lean: hLean.find(l => Math.abs(l.at - x.at) <= 3600e3)?.kg }));
  const scans = sorted([...(S.scans || []), ...fromHealth].filter(x => +x.bf > 0));
  const w = weights[weights.length - 1] || null, w0 = weights[weights.length - 2] || null;
  const s = scans[scans.length - 1] || null, s0 = scans[scans.length - 2] || null;
  const nearKg = at => { const c = weights.filter(x => Math.abs(x.at - at) <= 14 * DAY).sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0]; return c ? c.kg : null; };
  const ffmOf = x => { if (!x) return null; if (+x.lean > 0) return +x.lean; const kg = +x.weight > 0 ? +x.weight : nearKg(x.at); return kg ? kg * (1 - x.bf / 100) : null; };
  const ffm = ffmOf(s), ffm0 = ffmOf(s0);
  const waists = sorted([
    ...(S.scans || []).filter(x => +x.waistCm > 0).map(x => ({ at: x.at, cm: +x.waistCm })),
    ...(S.longevity?.tests || []).filter(x => x.id === 'waist' && +x.value > 0).map(x => ({ at: x.at, cm: +x.value })),
  ]);
  const wa = waists[waists.length - 1] || null, wa0 = waists[waists.length - 2] || null;
  const lastWith = k => scans.filter(x => +x[k] > 0).pop() || null;
  const mu = lastWith('muscle'), wt = lastWith('water');
  // Weight over the last 30 days: the first weigh-in in that window against the newest (needs 2 and 7+ days apart).
  const recent = weights.filter(x => now - x.at <= 30 * DAY);
  const span = recent.length >= 2 ? (recent[recent.length - 1].at - recent[0].at) / DAY : 0;
  const trend30 = span >= 7 ? { kg: r1(recent[recent.length - 1].kg - recent[0].kg), days: Math.round(span) } : null;
  return {
    any: !!(w || s || wa),
    weight: w ? { kg: r1(w.kg), at: w.at, health: w.src === 'health', srcName: w.srcName, dir: w0 ? dir(w0.kg, w.kg, 0.2) : null } : null,
    bodyFat: s ? { pct: r1(s.bf), at: s.at, from: s.bfFrom === 'device' || s.bfFrom === 'health' ? s.bfFrom : 'tape', srcName: s.srcName || null, dir: s0 ? dir(s0.bf, s.bf, 0.3) : null } : null,
    ffm: ffm ? { kg: r1(ffm), at: s.at, dir: ffm0 ? dir(ffm0, ffm, 0.2) : null } : null,
    waist: wa ? { cm: r1(wa.cm), at: wa.at, dir: wa0 ? dir(wa0.cm, wa.cm, 0.5) : null } : null,
    muscle: mu ? { kg: r1(+mu.muscle), at: mu.at } : null,
    water: wt ? { pct: r1(+wt.water), at: wt.at } : null,
    trend30,
    series: weights.slice(-12).map(x => ({ at: x.at, kg: r1(x.kg) })),
    bfSeries: scans.slice(-12).map(x => ({ at: x.at, pct: r1(+x.bf) })),
  };
}
