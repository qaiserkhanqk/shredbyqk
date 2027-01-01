// 15 Dec 2026: the P0 findings of the independent audit (master brief, sections 3–7), reproduced, then fixed.
import { consensus, PORTION } from '../js/foodphoto.js';
import { replay } from '../js/workoutsync.js';
import * as K from '../js/skincheck.js';
import { analyseGait, simulateWalker } from '../js/gait.js';
import * as E from '../js/energy.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const naan = sv => ({ items: [{ dish: 'naan', servings: sv, confidence: 0.9 }], setting: 'home' });

// --- Food: agreeing on the dish is not agreeing on the amount ---
let c = consensus([naan(0.5), naan(1), naan(4)]);
check('food: 0.5 / 1 / 4 naan → dish agreed', c.agreement === 1 && c.items[0].dish === 'naan', JSON.stringify(c));
check('food: … but the portion is NOT agreed', c.portionAgreed === false && c.items[0].portionUnsure === true && c.items[0].portionSpread === 8, JSON.stringify(c.items[0]));
c = consensus([naan(1), naan(1), naan(1.5)]);
check('food: 1 / 1 / 1.5 naan → portion agreed', c.portionAgreed === true && c.items[0].portionUnsure === false, JSON.stringify(c.items[0]));
c = consensus([naan(2)]);
check('food: one answer alone never counts as an agreed portion', c.samples === 1 && c.portionAgreed === false && c.items[0].portionSpread === null);
c = consensus([{ items: [{ dish: 'naan', servings: 1, confidence: 0 }] }, naan(1), naan(1)]);
check('food: an explicit 0 confidence is not read as 50%', c.items[0].support === 2 && c.items[0].confidence === 0.9, JSON.stringify(c.items[0]));
check('food: the disagreement threshold is one named, tunable value', PORTION.maxSpread > 1 && PORTION.maxSpread < 2);

// --- Watch: a finished workout stays finished; two records of one set are reconciled, not silently dropped ---
const o = (seq, type, f = {}, device = 'watch') => ({ opId: `${device}-${seq}-${type}`, seq, at: 1e12 + seq * 1000, device, account: 'A', workoutId: 'W1', type, ...f });
let W = replay([o(1, 'start'), o(2, 'finish'), o(3, 'rest', { deadline: 1e12 + 9e5 })]).W1;
check('watch: late rest timer after finish → no timer', W.status === 'finished' && W.rest === null, JSON.stringify({ s: W.status, r: W.rest }));
W = replay([o(1, 'start'), o(2, 'logSet', { exId: 'e', setId: 's1', kg: 20, reps: 8 }), o(3, 'logSet', { exId: 'e', setId: 's1', kg: 40, reps: 8 }, 'phone')]).W1;
check('watch: 20 kg then 40 kg for one set → later kept, other kept as a conflict', W.sets.s1.kg === 40 && W.conflicts.some(c => c.field === 'kg' && c.lost === 20 && c.kept === 40), JSON.stringify(W.conflicts));
W = replay([o(1, 'start'), o(2, 'logSet', { exId: 'e', setId: 's1', kg: 20, reps: 8 }), { ...o(2, 'logSet', { exId: 'e', setId: 's1', kg: 20, reps: 8 }) }]).W1;
check('watch: the same operation delivered twice → no conflict', W.conflicts.length === 0 && W.sets.s1.kg === 20);
W = replay([o(1, 'start'), o(2, 'logSet', { exId: 'e', setId: 's1', kg: 20, reps: 8 }), o(3, 'logSet', { exId: 'e', setId: 's2', kg: 20, reps: 8 })]).W1;
check('watch: two genuine sets with the same numbers stay two sets', Object.keys(W.sets).length === 2);
W = replay([o(1, 'start'), o(2, 'finish'), o(3, 'logSet', { exId: 'e', setId: 's9', kg: 50, reps: 5 })]).W1;
check('watch: a valid set arriving after finish is kept', !!W.sets.s9 && W.status === 'finished');
W = replay([o(3, 'logSet', { exId: 'e', setId: 's1', kg: 40, reps: 8 }, 'phone'), o(1, 'start'), o(2, 'logSet', { exId: 'e', setId: 's1', kg: 20, reps: 8 })]).W1;
check('watch: same result in any arrival order', W.sets.s1.kg === 40);

// --- Skin: the long-term line only joins checks taken in light similar to today's ---
{
  const L = { L: 60, side: 2, warm: 0 }, D = { L: 20, side: 20, warm: 5 }, z = v => ({ cheekL: { scores: { tone: v, redness: 20, shine: v, texture: 30, spots: v } } });
  const xs = [0, 1, 2, 3].map(i => ({ id: i, at: Date.UTC(2026, 0, 1) + i * 30 * 864e5, light: i === 1 ? D : L, lightOk: true, zones: z(70 - i * 10) }));
  const ss = K.sinceStart(xs), tone = ss.series.find(x => x.id === 'shine'); // 1 Jan 2027, deliberate change: dark spots and uneven tone are not shown to anyone (js/skinheld.js), so the line read here is shine
  check('skin: a check in very different light is not a point on the line', tone.points.length === 3 && !tone.points.some(pt => pt.at === xs[1].at), JSON.stringify(tone?.points));
  check('skin: …but it still counts as a dated check', ss.count === 4 && ss.sameLight === 3);
  const allDark = [{ ...xs[0], light: D }, { ...xs[1], light: D }, xs[3]];
  check('skin: no earlier check in similar light → no line and no "more/less visible"', K.sinceStart(allDark).series.length === 0 && K.sinceStart(allDark).rows.length === 0);
}

// --- Walking: a hidden leg means "not assessed", never a ticked left/right comparison ---
{
  const walk = (farVis, asym) => analyseGait(Array.from({ length: 240 }, (_, i) => ({ t: i / 30 * 1000, px: simulateWalker(i / 30, { farVis, asym }) })), { mode: 'walk' });
  const hid = walk(0.59, true), seen2 = walk(0.61, true);
  const sl = r => r.metrics.find(m => m.label === 'Step length');
  check('walking: far leg at 0.59 → one leg, step length "not assessed" (no tick)', hid.ok && hid.legs !== 'both' && sl(hid).ok === null && /not assessed/.test(sl(hid).norm), JSON.stringify([hid.legs, sl(hid)]));
  check('walking: …no row carries a symmetry figure, and no "balanced" verdict', hid.metrics.every(m => m.si == null) && !hid.findings.some(f => /Balanced/.test(f.title)));
  check('walking: …and it says the other leg was not seen clearly', hid.findings.some(f => /Only your (left|right) leg was seen clearly/.test(f.title)));
  check('walking: far leg at 0.61 → both legs compared as before', seen2.ok && seen2.legs === 'both' && sl(seen2).ok !== null, JSON.stringify([seen2.legs, sl(seen2)]));
}

// --- Plans: unconfirmed, uncertain photo portions never drive a calorie change ---
{
  const DAY = 864e5, now = Date.UTC(2026, 11, 15, 12), log = [], weights = [];
  for (let d = 27; d >= 0; d--) {
    const at = now - d * DAY;
    log.push({ at: at - 5 * 3600e3, kcal: 900, source: 'search' }, { at: at - 2 * 3600e3, kcal: 1100, source: 'photo', ...(d < 10 ? { askPortion: true } : {}) });
    if (d % 2 === 0) weights.push({ at, kg: 80 - (27 - d) * 0.02 });
  }
  const unsure = E.estimateExpenditure({ log, weights, now });
  check('plans: many unconfirmed photo portions → no burn estimate, reason "unsure"', !unsure.known && unsure.reason === 'unsure', JSON.stringify(unsure));
  check('plans: …and the plain reason tells them what to do', /amount checked/.test(E.burnText(unsure).text));
  const confirmed = E.estimateExpenditure({ log: log.map(e => ({ ...e, askPortion: undefined })), weights, now });
  check('plans: the same log with amounts confirmed → the estimate is made', confirmed.known === true, JSON.stringify(confirmed).slice(0, 200));
}

console.log(fail ? `${fail} failed` : 'ALL PASS');
process.exit(fail ? 1 : 0);
