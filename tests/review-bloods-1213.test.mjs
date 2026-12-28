// Regression tests for the 13 Dec 2026 review (clinical.md, QK-Nutrient-Review.md): bloods units, validation, missing
// lab range, unknown medicines, corrections, aging, shared exclusions, the overview tile and the coach copy.
// Run: node tests/review-bloods-1213.test.mjs
import * as B from '../js/bloods.js';
import * as P from '../js/bloodsplan.js';
import * as SUPP from '../js/supplements.js';
import { tiles } from '../js/biology.js';
import { statusOf } from '../js/bloods-ui.js';
import { bloodsForBrain } from '../js/brain-signals.js';
import { diagnosisClaim } from '../js/cycle/status.js';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && got !== undefined ? '  — ' + JSON.stringify(got).slice(0, 300) : ''}`); };
const DAY = 864e5, T = Date.parse('2026-07-01T12:00:00Z');
const read = (id, value, lo, hi, unit = B.marker(id).units[0], at = T) => B.readResult({ id, value, unit, labLow: lo, labHigh: hi, at });
const person = (entries, extra = {}) => ({ profile: { age: 32, sex: 'female', ...(extra.profile || {}) }, ...(extra.food ? { food: extra.food } : {}), longevity: { bloods: entries } });
const confirmed = { food: { supp: { flags: [], confirmedNone: true } } };
const cards = S => SUPP.fromBloods(P.getBloodsSignals(S, T).filter(x => x.id !== 'ferritin'), SUPP.contextOf(S));
const state = (S, now = T) => { P.update(S, now); return { actions: P.active(S.bloodPlan).map(c => c.key).sort(), doses: SUPP.fromBloods(P.getBloodsSignals(S, now).filter(x => x.id !== 'ferritin'), SUPP.contextOf(S)).filter(c => c.supplement?.dose).map(c => c.marker), hold: P.holdActive(S.bloodPlan, now) }; };

/* 1. Units: the number shown is the number typed, with its own unit */
{
  const d = read('vitd', 12, 16, 100, 'ng/mL'); ok('vitamin D 12 ng/mL is accepted', d.ok, d);
  const S = person([d.entry], confirmed); P.update(S, T);
  const sig = P.getBloodsSignals(S, T)[0];
  ok('signal: 12 ng/mL, not 29.952 "ng/mL"', sig.value === 12 && sig.unit === 'ng/mL' && Math.abs(sig.si - 29.952) < 1e-6 && sig.siUnit === 'nmol/L', sig);
  const c = cards(S)[0];
  ok('supplement card Why: "12 ng/mL"', /Vitamin D \(25-OH\) 12 ng\/mL on/.test(c?.why) && !/29\.9/.test(c?.why), c?.why);
  const b = read('b12', 150, 180, 900, 'pg/mL'), SB = person([b.entry], confirmed); P.update(SB, T);
  ok('B12 150 pg/mL shows as 150 pg/mL (not 110.7)', P.getBloodsSignals(SB, T)[0].value === 150 && /150 pg\/mL/.test(cards(SB)[0]?.why), cards(SB)[0]?.why);
  const p = read('vitd', 20, 15, 100, 'ng/mL'), SP = person([p.entry]); P.update(SP, T);
  const ps = P.getBloodsSignals(SP, T)[0];
  ok('"preferred" signal: 20 ng/mL, not 49.92 "ng/mL"', ps.band === 'preferred' && ps.value === 20 && ps.unit === 'ng/mL', ps);
  ok('the Why line on the plan reads 20 ng/mL with the lab range in ng/mL', /Vitamin D 20 ng\/mL \(lab range 15–100\)/.test(SP.bloodPlan.markers.vitd.why), SP.bloodPlan.markers.vitd.why);
  const prev = { ...read('vitd', 30, 50, 250, 'nmol/L', T - 90 * DAY).entry }, S2 = person([prev, d.entry]);
  const s2 = P.getBloodsSignals(S2, T)[0];
  ok('previous result is shown in the latest result\'s unit', s2.unit === 'ng/mL' && Math.abs(s2.previous.value - 12) < 0.1 && s2.previous.si === 30, s2.previous);
  ok('B.shown keeps the typed number and unit', JSON.stringify(B.shown(d.entry)) === JSON.stringify({ value: 12, unit: 'ng/mL' }));
}
/* 2. Validation */
{
  ok('omitted unit is refused, not read as the default', !B.readResult({ id: 'vitd', value: 40, at: T }).ok && /unit/.test(B.readResult({ id: 'vitd', value: 40, at: T }).error));
  ok('every vitamin and mineral row refuses an omitted unit', ['ferritin', 'folate', 'b12', 'vitd', 'ca', 'cl', 'mg', 'phos', 'k', 'na', 'zinc'].every(id => { const m = B.marker(id); return !B.readResult({ id, value: (m.plausible[0] + m.plausible[1]) / 2, at: T }).ok; }));
  const good = read('vitd', 40, 50, 250).entry, bad = { ...good, unit: 'unrecognised' };
  ok('validEntry: a good record passes, an unknown unit fails', B.validEntry(good) && !B.validEntry(bad) && !B.validEntry({ ...good, si: NaN }) && !B.validEntry({ ...good, lo: 300, hi: 250 }));
  const S = person([bad], confirmed);
  ok('a malformed stored record produces no actions and no cards', JSON.stringify(state(S)) === JSON.stringify({ actions: [], doses: [], hold: false }) && cards(S).length === 0, state(S));
  ok('…and the Bloods page asks to check it', statusOf({ entry: bad, marker: B.marker('vitd'), ...B.assess(bad, 'female') }, 'female').word === 'Check this result');
}
/* 3. Missing printed range; in-range values */
{
  const miss = read('vitd', 60).entry, S = person([miss], confirmed);
  ok('vitamin D 60 with no lab range: no plan actions, no dose', JSON.stringify(state(S)) === JSON.stringify({ actions: [], doses: [], hold: false }), state(S));
  ok('…no card at all, band "none"', cards(S).length === 0 && P.getBloodsSignals(S, T)[0].band === 'none');
  ok('…nothing reaches the brain (no Today food change)', bloodsForBrain(P.getBloodsSignals(S, T), 'female').length === 0);
  ok('…the Why says it needs its lab range; the typical range is for information only', /needs its lab range; typical range 50–250, for information only/.test(S.bloodPlan.markers.vitd.why), S.bloodPlan.markers.vitd.why);
  ok('…the overview never says "All within range"', !/All within/.test(tiles(S).find(t => t.id === 'bloods').sub) && /needs the lab's range/.test(tiles(S).find(t => t.id === 'bloods').sub), tiles(S).find(t => t.id === 'bloods').sub);
  const low = read('vitd', 40).entry, SL = person([low], confirmed);
  ok('vitamin D 40 with no lab range (typical range would say low): still no action or dose', JSON.stringify(state(SL)) === JSON.stringify({ actions: [], doses: [], hold: false }), state(SL));
  const mgNo = read('mg', 0.5).entry, SM = person([mgNo], confirmed);
  ok('magnesium 0.5 with no lab range: no card (typical range is not used)', cards(SM).length === 0);
  for (const v of [60, 100]) {
    const SI = person([read('vitd', v, 50, 250).entry], confirmed);
    ok(`vitamin D ${v} inside 50–250: no top-up, no maintenance dose, no card`, JSON.stringify(state(SI)) === JSON.stringify({ actions: [], doses: [], hold: false }) && cards(SI).length === 0, cards(SI));
  }
  const all = person([read('vitd', 100, 50, 250).entry]);
  ok('overview: all inside their lab ranges → says so', tiles(all).find(t => t.id === 'bloods').sub === 'All within your lab\'s ranges');
}
/* 4. Unknown medicines are not "none" */
{
  const lowD = () => [read('vitd', 30, 50, 250).entry];
  ok('nothing ticked, not confirmed: food only, no dose', state(person(lowD())).doses.length === 0 && cards(person(lowD()))[0]?.needsConfirm);
  ok('confirmed none, adult: a dose within the limit', state(person(lowD(), confirmed)).doses.join() === 'vitd');
  ok('confirmed none but no age: no dose', state(person(lowD(), { ...confirmed, profile: { age: null } })).doses.length === 0);
  ok('confirmed none but breastfeeding: no dose', state(person(lowD(), { ...confirmed, profile: { breastfeeding: true } })).doses.length === 0);
  ok('confirmed none but pregnant (profile): no dose', state(person(lowD(), { ...confirmed, profile: { pregnant: true } })).doses.length === 0);
  const tryS = { ...person(lowD(), confirmed), beauty: { skin: { routine: { answers: { preg: 'trying' } } } } };
  ok('confirmed none but trying for a baby (skin routine): no dose', state(tryS).doses.length === 0);
  ok('confirmed none but a declared medicine: no dose', state(person(lowD(), { food: { supp: { flags: ['meds'], confirmedNone: true } } })).doses.length === 0);
  const mgS = r => person([read('mg', 0.6, 0.7, 1.1).entry, read('folate', 6, 8, 45).entry], r);
  ok('magnesium and folate low, not confirmed: cards without a dose', cards(mgS()).length === 2 && cards(mgS()).every(c => !c.supplement));
  ok('…confirmed: doses within their limits', cards(mgS(confirmed)).every(c => c.supplement?.top <= { mg: 350, folate: 1000 }[c.marker]));
  ok('the general guide is "ask first" until confirmed', SUPP.guide({ age: 30, flags: [], trainDays: 3 }).items.every(i => i.askFirst) && SUPP.guide({ age: 30, flags: [], trainDays: 3, confirmedNone: true }).items.every(i => !i.askFirst));
  ok('the new food-only and "ask first" lines pass the app\'s own diagnosis guard', !diagnosisClaim(cards(person(lowD()))[0].line) && SUPP.guide({ age: 30, flags: [], trainDays: 3 }).items.every(i => !diagnosisClaim(i.caution)));
  ok('no "diagnose/treat/cure/optimal" wording on the cards', !/diagnos|\btreat|\bcure|optimal|validated|accurate/i.test(JSON.stringify([cards(person(lowD())), cards(person(lowD(), confirmed))])));
  ok('iron is never dosed, even confirmed', cards(person([read('ferritin', 10, 30, 400).entry, read('iron', 5, 10, 30).entry], confirmed)).every(c => !c.supplement));
}
/* 5. Corrections and deletion */
{
  const first = read('vitd', 40, 50, 250).entry, second = read('vitd', 40, 30, 250).entry;
  const m = B.mergeResults([first], [second]);
  ok('same day and value, lower bound 50 → 30: replaced, not counted as the same', m.same === 0 && m.updated === 1 && m.log.length === 1 && m.log[0].lo === 30, m);
  const S = person([first], confirmed); const before = state(S);
  S.longevity.bloods = m.log; const after = state(S);
  const clean = state(person([second], confirmed));
  ok('…the plan recomputes: old actions go, equal to a clean evaluation', before.actions.length > 0 && JSON.stringify(after) === JSON.stringify(clean) && after.actions.length === 0, { before, after, clean });
  ok('a re-saved identical result is still "the same"', B.mergeResults([first], [{ ...first }]).same === 1);
  const D = person([read('vitd', 30, 50, 250).entry], confirmed); state(D);
  D.longevity.bloods = [];
  ok('deleting the result clears its actions and doses', JSON.stringify(state(D)) === JSON.stringify({ actions: [], doses: [], hold: false }));
}
/* 6. Aging and the urgent hold */
{
  const old = now => { const S = person([read('vitd', 30, 50, 250).entry, read('b12', 120, 150, 900).entry], confirmed); return S; };
  const S = old(); state(S, T); const at366 = state(S, T + 366 * DAY), fresh = state(old(), T + 366 * DAY);
  ok('day 366: retained state equals a fresh evaluation (no actions left)', JSON.stringify(at366) === JSON.stringify(fresh) && at366.actions.length === 0, { at366, fresh });
  const at364 = state(old(), T + 364 * DAY);
  ok('day 364: still current', at364.actions.length > 0);
  const G = person([read('glucose', 15, 3.9, 6.9).entry]); state(G, T);
  ok('glucose 15: urgent hold on', P.holdActive(G.bloodPlan, T + DAY));
  state(G, T + 366 * DAY);
  ok('…still on when the record is a year old (until resolved)', P.holdActive(G.bloodPlan, T + 366 * DAY));
  ok('…the person resolves it', P.resolveUrgent(G, 'glucose', T + 367 * DAY) && !P.holdActive(G.bloodPlan, T + 367 * DAY) && (state(G, T + 368 * DAY), !P.holdActive(G.bloodPlan, T + 368 * DAY)));
  const G2 = person([read('glucose', 15, 3.9, 6.9).entry]); state(G2, T); G2.longevity.bloods = [];
  ok('…deleting the urgent result ends its hold', !state(G2, T + 2 * DAY).hold);
}
/* 7. Shared exclusions */
{
  const a = SUPP.clashes([{ name: 'Vitamin A' }, { name: 'Retinol' }]).find(x => x.id === 'vita');
  ok('two vitamin A products with unknown amounts: "amount isn\'t known", never "under the limit"', a && /isn't known/.test(a.text) && !/stay under|under the adult/i.test(a.text), a);
  const b = SUPP.clashes([{ name: 'Hair and nails biotin' }], { testSoon: { tsh: true } }).find(x => x.id === 'biotin');
  ok('biotin before a thyroid test: tell the lab, no fixed pause time', b && /Tell the lab/.test(b.text) && !/\bdays?\b|hours?/i.test(b.text), b);
  const mb = SUPP.clashes([{ name: 'Biotin' }], { meds: ['thyroidMeds'] }).find(x => x.id === 'medBiotin');
  ok('biotin with thyroid medicine: no fixed pause time', mb && !/\bdays?\b/i.test(mb.text), mb);
}
/* 8. No interval: the overview never says "All within range" */
{
  const e2 = read('e2', 300).entry, S = { profile: { sex: 'female' }, longevity: { bloods: [e2] } };
  ok('oestradiol in a woman, no range: not "All within range"', !/All within/.test(tiles(S).find(t => t.id === 'bloods').sub), tiles(S).find(t => t.id === 'bloods').sub);
}
/* 9. Coach copy: off until the client switches it on (QK, 22 Dec 2026; was on by default, 13 Dec), nothing when switched off */
{
  const S = person([read('vitd', 100, 50, 250).entry, read('glucose', 15, 3.9, 6.9).entry, read('ferritin', 10, 30, 400).entry]); P.update(S, T);
  const out = JSON.stringify(P.forSync({ ...S, profile: { ...S.profile, shareBloods: false } }));
  ok('coach copy switched off: no marker names, values, ranges or hold', out === JSON.stringify({ status: 'private', results: [], changes: [], hold: null }) && !/vitd|Vitamin|glucose|100|250|ferritin/i.test(out), out);
  // 22 Dec 2026 (QK one-phone brief §4: "default sensitive sharing to off and honor revocation"): expected behaviour
  // changed. Was "by default: results go" (13 Dec). Now nothing goes until the person switches sharing on themselves.
  ok('by default (no choice made): nothing goes', JSON.stringify(P.forSync(S)) === JSON.stringify({ status: 'private', results: [], changes: [], hold: null }), JSON.stringify(P.forSync(S)));
  const shared = P.forSync({ ...S, profile: { ...S.profile, shareBloods: true, shareBloodsAt: T } });
  ok('switched on by the person: results go, never ferritin', shared.results.length > 0 && !JSON.stringify(shared).includes('erritin'), shared.results.map(r => r.rule));
}
console.log(fails ? `review-bloods-1213: ${fails} of ${n} FAILED` : `review-bloods-1213: all ${n} pass`);
process.exit(fails ? 1 : 0);
