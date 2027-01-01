// Personal skin routine (Longevity > Skin > Your routine): the short questionnaire, the morning and evening routine
// built from skin type + concerns + what the skin check's zones showed, how often each step happens (and how a
// retinoid builds up), the daily tracker helpers, the user's own patterns, and the "weak-link" loop: when the same
// zone finding shows on 2+ checks in a row, the routine is adjusted once, said in one line, with Undo, and re-checked
// after 5 weeks. Pure (no DOM); tested by tests/skinroutine.test.mjs. Ingredient how-to and the clash checker:
// js/skinactives.js. Every rule and its sources: docs/skin-routines-sources.md (source ids in
// data/skin-routine-sources.json). Cosmetic guidance only: nothing here names a condition or promises a result.
// 23 Dec 2026 (audit 04, fixes 3 and 4): no medicine is ever suggested (js/beauty/evidence.js MEDICINE_INGREDIENTS:
// benzoyl peroxide, adapalene, azelaic acid and the rest). Where one might help the routine says "a pharmacist or
// dermatologist can advise on ..." (routine.ask). A photo reading alone never adds a product: nextAdjustment() makes an
// offer the member accepts or declines; only the calming change (which removes actives) applies by itself.
// Rules and their review status: js/skin-rules.js; the pack a dermatologist signs: docs/clinical-review/skin-hair.md.
import * as Z from './skinzones.js';
import { HELD_RULE, HELD_REVIEW } from './skinheld.js';
import { GUIDE } from './skinactives.js';
import { ASK, ACTIVE_NAME } from './skin-rules.js';
import { fisherP, fdr } from './beauty/patterns.js';

const DAY = 864e5;
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------- 1. Questions ---------- */
// Plain descriptions, not a proprietary typing system. Type comes from the person (or the 5-question quiz on the
// skin check screen, js/skincare.js), never from the camera alone.
export const QUESTIONS = Object.freeze([
  { id: 'type', type: 'one', q: 'Which sounds most like your skin?', options: [
    { id: 'oily', label: 'Oily: shiny most of the day' },
    { id: 'dry', label: 'Dry: tight or flaky' },
    { id: 'combination', label: 'Combination: oily T-zone, normal or dry cheeks' },
    { id: 'normal', label: 'Normal: rarely oily or dry' }] },
  { id: 'sensitive', type: 'one', q: 'Do new products often sting, burn or make your skin red?', options: [
    { id: 'yes', label: 'Yes, often' }, { id: 'no', label: 'No, rarely' }] },
  { id: 'concerns', type: 'many', q: 'What would you like help with?', options: [
    { id: 'breakouts', label: 'Breakouts' }, { id: 'pigment', label: 'Pigmentation (dark spots or patches)' },
    { id: 'redness', label: 'Redness' }, { id: 'lines', label: 'Early lines' }, { id: 'dullness', label: 'Dullness' },
    { id: 'pores', label: 'Large-looking pores' }, { id: 'none', label: 'Just the basics' }] },
  { id: 'preg', type: 'one', q: 'Are you pregnant, trying to get pregnant or breastfeeding?', options: [
    { id: 'no', label: 'No' }, { id: 'pregnant', label: 'Pregnant' }, { id: 'trying', label: 'Trying to get pregnant' }, { id: 'breastfeeding', label: 'Breastfeeding' }] },
  { id: 'rx', type: 'many', q: 'Do you use anything a doctor prescribed for your skin?', options: [
    { id: 'none', label: 'No' }, { id: 'retinoid', label: 'A retinoid cream or gel (such as tretinoin)' },
    { id: 'cream', label: 'Another cream or gel for spots or patches' }, { id: 'tablets', label: 'Tablets for my skin' }] },
]);
export const TYPE_NAME = Object.freeze({ oily: 'Oily', dry: 'Dry', combination: 'Combination', normal: 'Normal' });
/** Missing answers (ids). Concerns and rx count once anything is ticked. */
export const missing = (a = {}) => QUESTIONS.filter(q => (q.type === 'many' ? !(a[q.id] || []).length : !a[q.id])).map(q => q.id);
/** Toggle a 'many' answer ('none' clears the rest; anything else clears 'none'). */
export function toggleMany(list = [], opt) {
  const s = new Set(list); if (s.has(opt)) s.delete(opt); else { if (opt === 'none') s.clear(); else s.delete('none'); s.add(opt); }
  return [...s];
}

/* ---------- 2. What the skin check's zones showed ---------- */
// Usable checks only (light and angle fine). Thresholds are the skin-check scale (0–100): 50 = "Medium" or more;
// breakouts = 3+ small red spots counted in that zone.
export const ZONE_RULES = Object.freeze([
  { id: 'redness', concern: 'redness', label: 'redness on your cheeks', test: t => (t.cheeks?.redness ?? 0) >= 50, area: 'cheeks' },
  // Observation only (19 Dec 2026, QK final brief §5): red spots counted in a photo never add a concern, a product or an
  // automatic adjustment; a camera cannot tell what a red spot is. Only the person's own "Breakouts" answer does that.
  { id: 'breakouts', concern: 'breakouts', observeOnly: true, label: 'small red spots', test: t => Object.values(t).some(r => (r?.breakoutCount ?? 0) >= 3), area: t => Z.MAP_ZONES.filter(z => (t[z.id]?.breakoutCount ?? 0) >= 3).map(z => z.label.toLowerCase()).join(' and ') },
  { id: 'tzoneOil', concern: 'oil', label: 'shine on your T-zone (forehead and nose)', test: t => Math.max(t.forehead?.oil ?? 0, t.nose?.oil ?? 0) >= 50, area: 'T-zone' },
  { id: 'pigment', concern: 'pigment', label: 'pigmentation', test: t => Object.values(t).some(r => (r?.pigment ?? 0) >= 50), area: 'face' },
]);
/** Was the figure a rule rests on read at all in this check's table? (a gap is unknown, never "not there") */
const RULE_READ = Object.freeze({
  redness: t => t.cheeks?.redness != null,
  breakouts: t => Object.values(t).some(r => r?.breakoutCount != null),
  tzoneOil: t => t.forehead?.oil != null || t.nose?.oil != null,
  pigment: t => Object.values(t).some(r => r?.pigment != null),
});
export const usable = (checks = []) => checks.filter(c => c && c.zones && c.lightOk !== false).sort((a, b) => a.at - b.at);
/** Findings in one check: { ruleId: areaText }. */
export function findings(check) {
  if (!check?.zones) return {};
  const t = Z.zoneTable(check.zones), out = {};
  for (const R of ZONE_RULES) if (R.test(t)) out[R.id] = typeof R.area === 'function' ? R.area(t) : R.area;
  return out;
}

/* ---------- 3. The routine ---------- */
export const ADJUST_MIN_CHECKS = 2, RECHECK_DAYS = 35, UNDO_HOLD_DAYS = 42, FRESH_DAYS = 21;

/**
 * Builds the routine.
 * @param a   answers { type, sensitive:'yes'|'no', concerns:[], preg:'no'|'pregnant'|'trying'|'breastfeeding', rx:[] }
 * @param ctx { minor, check (latest usable check or null), adjust: [active adjustments], retinoidStart, irritatedAt, now, done: the ticks by day,
 *              noAcid: no acid product in the list suits this person, so the step is left out (30 Dec 2026),
 *              held: Set of GUIDE ids held for a declared condition or medicine (js/skin-rules.js heldActives) }
 * @returns { am:[step], pm:[step], nights:{ retinoid, acid }, week:[{ day, pm:[stepId] }], notes:[string], left:[string],
 *            ask:[string] ("a pharmacist or dermatologist can advise on ..." lines; never a product name),
 *            concerns:{ id: 'you'|'zone' }, guide:[ingredientId] }
 *   step: { id, slot, title, short, line, freq: { per: 7|n, text }, area?, guide?, look? }
 */
export function buildRoutine(a = {}, ctx = {}) {
  const now = ctx.now ?? Date.now(), type = a.type || 'normal', sensitive = a.sensitive === 'yes';
  const preg = a.preg && a.preg !== 'no', rx = (a.rx || []).filter(x => x !== 'none'), minor = !!ctx.minor;
  const adj = new Set((ctx.adjust || []).filter(x => !x.undone).map(x => x.rule));
  const notes = [], left = [], ask = [], held = ctx.held instanceof Set ? ctx.held : new Set(), heldUsed = new Set();
  const hold = id => { if (held.has(id)) { heldUsed.add(id); return true; } return false; };
  // Concerns: what they ticked, plus what the latest usable check showed by zone.
  const concerns = {};
  for (const c of a.concerns || []) if (c !== 'none') concerns[c] = 'you';
  const zf = findings(ctx.check);
  for (const R of ZONE_RULES) if (zf[R.id] && !R.observeOnly && !concerns[R.concern]) concerns[R.concern] = 'zone';
  const want = id => !!concerns[id];
  const tzoneOnly = zf.tzoneOil && !(Z.zoneTable(ctx.check?.zones || {}).cheeks?.oil >= 50);

  // Which actives are allowed for this person.
  const noRetinoid = preg || minor || rx.length > 0;
  const noAha = minor || rx.length > 0 || (sensitive && !want('dullness'));
  const noBha = rx.length > 0;
  if (preg) left.push('Retinoids are left out: not for use when pregnant, trying to get pregnant or breastfeeding.');
  if (minor) left.push('Retinoids and strong acids are left out for under-18s unless a doctor advises them.');
  if (rx.includes('tablets')) notes.push('You take tablets for your skin: your prescriber\'s plan comes first. This routine keeps to gentle basics; check anything new with them.');
  else if (rx.length) notes.push('You use a prescription product: use it exactly as your prescriber told you. No other retinoids or acids are added here.');
  // [J] Domain training, 10 Dec 2026: a prescribed retinoid and pregnancy, trying or breastfeeding. NICE NG198 and AAD:
  // topical retinoids are not for use in pregnancy or when planning one; the prescriber decides what replaces it.
  // 13 Dec 2026 review (skin-genetics.md P0): the app never tells anyone to stop a prescribed medicine; the prescriber decides.
  if (preg && rx.includes('retinoid')) notes.push('You said you are pregnant, trying to get pregnant or breastfeeding and you use a prescribed retinoid. Please ask your prescriber or pharmacist about it soon: they will tell you what to do with it and what to use instead.');

  const am = [], pm = [];
  const G = id => GUIDE[id];
  // Morning
  // 23 Dec 2026: the morning wash is always a gentle cleanser. A benzoyl peroxide wash and azelaic acid used to be
  // suggested here; both are medicines in the UAE, so they are replaced by a pharmacist or dermatologist line.
  am.push(cleanser(type, sensitive, 'am'));
  if (!rx.length && (want('breakouts') || adj.has('breakouts'))) ask.push(ASK.breakouts);
  if (!rx.length && (want('pigment') || adj.has('pigment'))) ask.push(ASK.pigment);
  if (preg && !rx.length) ask.push(ASK.pregnant);
  const amTreat = [];
  if ((want('pigment') || want('dullness') || want('lines')) && !ctx.noVitc && !sensitive && !rx.length && !hold('vitc')) amTreat.push('vitc');
  if (want('oil') || want('pores') || want('redness') || want('pigment') || want('breakouts') || adj.has('redness') || adj.has('pigment') || (adj.has('tzoneOil') && preg)) amTreat.push('niacinamide');
  amTreat.sort((x, y) => THICKNESS[x] - THICKNESS[y]); // thinnest to thickest [J] (domain training, 10 Dec 2026)
  for (const id of amTreat) am.push({ id, slot: 'treat', title: G(id).name, short: G(id).short, line: G(id).line, guide: id, freq: id === 'vitc' && sensitive ? { per: 4, text: 'every other morning' } : { per: 7, text: 'every morning' },
    area: id === 'niacinamide' && (adj.has('tzoneOil') || zf.tzoneOil) && tzoneOnly ? 'T-zone' : null });
  am.push(moisturiser(type, sensitive, want('dullness') || type === 'dry', 'am', adj.has('tzoneOil') || tzoneOnly));
  am.push(sunscreen(type, want('pigment'), adj.has('pigment')));

  // Evening: cleanse, the scheduled actives, moisturise.
  pm.push(cleanser(type, sensitive, 'pm'));
  let retinoid = null, acid = null;
  if (rx.includes('retinoid') || rx.includes('cream')) pm.push({ id: 'rx', slot: 'treat', title: 'Your prescription cream or gel', short: 'Prescription', line: preg && rx.includes('retinoid') ? 'Ask your prescriber before using it again: prescribed retinoids are not for pregnancy, trying to get pregnant or breastfeeding.' : 'As your prescriber told you, on the nights they said.', freq: { per: 7, text: 'as prescribed' } });
  if (!noRetinoid && (want('lines') || want('breakouts') || want('pores') || want('pigment') || want('dullness')) && !hold('retinoid')) {
    const base = sensitive || type === 'dry' ? 2 : 3;
    // 31 Dec 2026 (90-day run): the build-up waits while the routine is calmed and over a break, or "fewer nights" was every night again by week 10.
    const n = retinoidNights(base, ctx.retinoidStart ? ctx.retinoidStart + waitTime(ctx.adjust, ctx.done, ctx.retinoidStart, now) : null, ctx.irritatedAt, now, adj.has('redness') ? -1 : 0, sensitive ? 4 : 7);
    retinoid = { id: 'retinoid', slot: 'treat', title: 'Retinoid: low-strength retinol (or retinal)', short: G('retinoid').short, line: G('retinoid').line, guide: 'retinoid',
      freq: { per: n, text: n >= 7 ? 'every night' : `${n} night${n === 1 ? '' : 's'} a week${ctx.retinoidStart && now - ctx.retinoidStart >= 14 * DAY ? '' : ' to start'}` } };
    pm.push(retinoid);
  }
  // Exfoliating acid: BHA for oil, pores and breakouts; AHA for dullness and pigmentation. One per evening.
  const bhaWanted = !ctx.noAcid && !noBha && !preg && (want('oil') || want('pores') || want('breakouts') || adj.has('tzoneOil')) && !hold('bha');
  const ahaWanted = !ctx.noAcid && !noAha && !bhaWanted && (want('dullness') || want('pigment') && !sensitive) && !hold('aha');
  if ((bhaWanted || ahaWanted) && !adj.has('redness')) {
    const free = 7 - (retinoid?.freq.per || 0) - 1; // keep at least one evening with no actives
    let n = bhaWanted ? (adj.has('tzoneOil') ? 3 : 2) : (sensitive ? 1 : 2);
    n = Math.max(0, Math.min(n, free));
    if (n > 0) {
      const id = bhaWanted ? 'bha' : 'aha';
      acid = { id, slot: 'treat', title: bhaWanted ? 'Salicylic acid (BHA) toner or serum' : (sensitive ? 'Lactic or mandelic acid (gentle AHA)' : 'Glycolic or lactic acid (AHA)'), short: G(id).short, line: G(id).line, guide: id,
        freq: { per: n, text: `${n} evening${n > 1 ? 's' : ''} a week${retinoid ? ', not on retinoid nights' : ''}` }, ...(retinoid ? {} : { line: G(id).lineAlone || G(id).line }), area: bhaWanted && (adj.has('tzoneOil') || tzoneOnly) ? 'T-zone' : null };
      pm.push(acid);
    } else if (retinoid) notes.push('Your retinoid now uses most evenings, so the exfoliating acid is left out: the two together are too much.');
  }
  if (preg && (want('oil') || want('pores') || want('breakouts'))) notes.push('Pregnant or breastfeeding: a salicylic acid wash (rinsed off) is the gentler choice over leave-on acids. Check new products with your doctor or pharmacist.');
  if (adj.has('redness')) notes.push('Your routine is calmer for now: acids are paused and the retinoid is on fewer nights.');
  const sandwich = !!retinoid && (sensitive || type === 'dry' || !ctx.retinoidStart || now - ctx.retinoidStart < 28 * DAY);
  pm.push({ ...moisturiser(type, sensitive, type === 'dry' || want('dullness'), 'pm', false), line: sandwich ? 'On retinoid nights, sandwich it: a thin layer before the retinoid and again after.' : moisturiser(type, sensitive, false, 'pm').line });

  if (heldUsed.size) ask.push(`${ASK.condition} ${[...heldUsed].map(id => ACTIVE_NAME[id]).join(', ')}.`);
  if (minor) notes.push('Under 18: check any new product with a parent or carer.');
  if (sensitive) notes.push('Sensitive skin: one new product at a time, and patch-test it for a few days first.');
  const week = schedule(retinoid?.freq.per || 0, acid?.freq.per || 0).map((k, day) => ({ day, pm: pm.filter(s => s.slot !== 'treat' || s.id === 'rx' || s.id === k).map(s => s.id), active: k }));
  const guide = [...new Set([...am, ...pm].map(s => s.guide).filter(Boolean))];
  return { am, pm, nights: { retinoid: retinoid?.freq.per || 0, acid: acid?.freq.per || 0 }, week, notes, left, ask: [...new Set(ask)], held: [...heldUsed], concerns, zones: zf, guide };
}

// Treatment steps go on thinnest first: watery acids and vitamin C, then serums, then creams and gels.
const THICKNESS = { vitc: 1, aha: 1, bha: 1, niacinamide: 2 };
function cleanser(type, sensitive, part) {
  const kind = sensitive || type === 'dry' ? 'Gentle cream or non-foaming cleanser' : type === 'oily' || type === 'combination' ? 'Gentle gel or foaming cleanser' : 'Gentle cleanser';
  return { id: 'cleanse', slot: 'cleanse', title: kind, short: 'Cleanse', freq: { per: 7, text: part === 'am' ? 'every morning (a rinse with water is enough for dry skin)' : 'every evening' },
    line: part === 'pm' ? 'Lukewarm water, fingertips, no scrubbing. If you wore sunscreen or make-up, wash twice.' : 'Lukewarm water, fingertips, no scrubbing.', src: ['aadWash'] };
}
function moisturiser(type, sensitive, hydrate, part, tzoneGel) {
  const look = type === 'dry' ? 'a richer cream with ceramides or glycerin' : type === 'oily' ? 'a light, oil-free gel or lotion marked "non-comedogenic"' : type === 'combination' ? 'a light lotion; a little richer cream only on dry areas' : 'a light lotion';
  return { id: 'moisturise', slot: 'moisturise', title: `Moisturiser${sensitive ? ', fragrance-free' : ''}`, short: 'Moisturise', freq: { per: 7, text: part === 'am' ? 'every morning' : 'every evening' },
    line: `Look for ${look}${hydrate ? '; a hyaluronic acid serum underneath helps' : ''}.${tzoneGel && type !== 'oily' ? ' Use a gel on your T-zone.' : ''}`, guide: hydrate ? 'ha' : 'ceramides' };
}
function sunscreen(type, pigment, adjPigment) {
  const tex = type === 'oily' || type === 'combination' ? 'a light fluid or gel' : type === 'dry' ? 'a moisturising cream' : 'a lotion or fluid';
  return { id: 'spf', slot: 'spf', title: 'Sunscreen: broad-spectrum SPF 30 or higher', short: GUIDE.spf.short, guide: 'spf', freq: { per: 7, text: 'every morning; reapply every 2 hours outside' },
    line: `Two finger-lengths for face and neck, as the last step. Look for ${tex}${pigment || adjPigment ? ', tinted with iron oxides' : ''}. SPF 50 for long time outside in Dubai.` };
}

/**
 * Retinoid nights a week: start at base (2 or 3), add one every 2 weeks while comfortable, up to max.
 * A "red or stinging" day logged in the last 7 days steps back one night (never below 1).
 */
export function retinoidNights(base, startedAt, irritatedAt, now = Date.now(), shift = 0, max = 7) {
  let n = base;
  if (startedAt) n = base + Math.floor(Math.max(0, now - startedAt) / (14 * DAY));
  if (irritatedAt && now - irritatedAt < 7 * DAY) n -= 1;
  return Math.max(1, Math.min(max, n + shift));
}
export const IDLE_DAYS = 7; // [J] this long without a single tick counts as a break from the routine
/** How long, since the retinoid was started, the build-up has waited (ms): while calmed for redness, and over a break. */
export function waitTime(adjust = [], done = {}, start = 0, now = Date.now()) {
  const spans = (adjust || []).filter(x => x?.rule === 'redness' && !x.declined).map(x => [x.at, x.undone ? x.undoneAt || x.at : now]);
  const days = Object.keys(done || {}).filter(k => done[k]?.am?.length || done[k]?.pm?.length).map(k => new Date(`${k}T12:00`).getTime()).filter(t => t >= start - DAY && t <= now + DAY).sort((a, b) => a - b);
  // Someone who never ticks is not taken to have stopped; a gap counts only between ticks, or since the last one.
  days.forEach((t, i) => { const next = days[i + 1] ?? now; if (next - t >= IDLE_DAYS * DAY) spans.push([t, next]); });
  let wait = 0, end = start; for (const [a, b] of spans.sort((x, y) => x[0] - y[0])) { wait += Math.max(0, Math.min(b, now) - Math.max(a, end)); end = Math.max(end, b); }
  return wait;
}
/** Spread retinoid and acid evenings across Mon–Sun (index 0 = Monday) so they never share a night. */
export function schedule(r, acid) {
  const out = Array(7).fill(null);
  const spread = n => { const idx = []; for (let i = 0; i < n; i++) idx.push(Math.floor(i * 7 / n)); return idx; };
  for (const i of spread(Math.min(7, r))) out[i] = 'retinoid';
  let left = acid;
  for (let i = 0; i < 7 && left > 0; i++) { const j = (i * 3 + 1) % 7; if (!out[j]) { out[j] = 'acid'; left--; } }
  return out; // 'retinoid' | 'acid' | null (a rest evening)
}
const DOW = d => (new Date(d).getDay() + 6) % 7; // Monday = 0
/** Steps for one day: { am:[step], pm:[step] } (acids and retinoid only on their evenings; every-other-morning steps on alternate days). */
export function stepsFor(routine, t = Date.now()) {
  const k = routine.week[DOW(t)]?.active, evenDay = Math.floor(t / DAY) % 2 === 0;
  const am = routine.am.map(s => (s.freq.per < 7 && s.slot === 'cleanse' && !evenDay ? { ...s, id: 'cleanse', title: 'Gentle cleanser', short: 'Cleanse' } : s))
    .filter(s => !(s.slot === 'treat' && s.freq.per < 7 && !evenDay));
  const pm = routine.pm.filter(s => s.slot !== 'treat' || s.id === 'rx' || (s.id === 'retinoid' && k === 'retinoid') || ((s.id === 'aha' || s.id === 'bha') && k === 'acid'));
  return { am, pm };
}

/* ---------- 4. Weak-link loop ---------- */
/**
 * Rule ids whose finding showed on each of the last ADJUST_MIN_CHECKS usable checks (and the latest is recent).
 * Returns [{ rule, area, checks }].
 */
export function persistent(checks = [], now = Date.now(), min = ADJUST_MIN_CHECKS) {
  const xs = usable(checks); if (xs.length < min) return [];
  const lastN = xs.slice(-min); if (now - lastN[lastN.length - 1].at > FRESH_DAYS * DAY) return [];
  const fs = lastN.map(findings);
  return ZONE_RULES.filter(R => !R.observeOnly && fs.every(f => f[R.id])).map(R => ({ rule: R.id, area: fs[fs.length - 1][R.id], checks: min }));
}
export const ADJUST_TEXT = Object.freeze({
  redness: 'so your routine is calmer: acids paused, retinol on fewer nights, niacinamide in the morning.',
  tzoneOil: 'Try salicylic acid there 3 evenings a week, with a gel moisturiser?',
  tzoneOilPreg: 'Try niacinamide there in the morning, with a gel moisturiser?',
  pigment: 'Switch to a tinted sunscreen and add niacinamide in the morning?',
});
/** What each accepted offer did, for the one-line note. */
export const ACCEPTED_TEXT = Object.freeze({
  tzoneOil: 'Added: salicylic acid on your T-zone 3 evenings a week, with a gel moisturiser there.',
  tzoneOilPreg: 'Added: niacinamide on your T-zone in the morning, with a gel moisturiser there.',
  pigment: 'Added: a tinted sunscreen and niacinamide in the morning.',
});
const ORDER = ['redness', 'tzoneOil', 'pigment'];
/** Rules that only remove or reduce actives: applied at once (safer by default), with Undo. Everything else is an offer. */
export const AUTO_RULES = Object.freeze(['redness']);
/**
 * One step of the loop. state: { adjust: [ { id, rule, area, at, recheckAt, undone, undoneAt, review } ] }.
 * Returns { add, line, offer }. Pure: the caller persists.
 *   add    an adjustment to apply now. Only the calming change (redness), which adds no product.
 *   offer  { rule, area, text, adjustment } for a change that would add a product. Nothing changes until the member
 *          accepts it; "Not now" is stored as an undone adjustment, so it is not offered again for 6 weeks.
 * 23 Dec 2026 (audit 04 fix 4): a photo reading alone never adds a product. Before this, shine or pigmentation on two
 * checks added salicylic or azelaic acid by itself.
 * Never with a prescription (the prescriber decides), never two at once, never a rule undone or declined in the last
 * 6 weeks, never one already active, never acids on top of active redness, never an active held for a declared
 * condition (ctx.held).
 */
export function nextAdjustment(checks, answers = {}, state = {}, now = Date.now(), ctx = {}) {
  const none = { add: null, line: null, offer: null };
  const rx = (answers.rx || []).filter(x => x !== 'none'), preg = answers.preg && answers.preg !== 'no';
  if (rx.length) return none;
  const adj = state.adjust || [], live = adj.filter(x => !x.undone);
  const blocked = rule => adj.some(x => x.rule === rule && (!x.undone || now - (x.undoneAt || x.at) < UNDO_HOLD_DAYS * DAY));
  const calm = live.some(x => x.rule === 'redness'), held = ctx.held instanceof Set ? ctx.held : new Set();
  for (const p of persistent(checks, now).sort((a, b) => ORDER.indexOf(a.rule) - ORDER.indexOf(b.rule))) {
    if (blocked(p.rule)) continue;
    if (calm && p.rule === 'tzoneOil') continue;
    const adds = { tzoneOil: preg ? 'niacinamide' : 'bha', pigment: 'niacinamide' }[p.rule];
    if (adds && held.has(adds)) continue; // held behind "ask a pharmacist or dermatologist"
    if (p.rule === 'tzoneOil' && preg && (ctx.has || []).includes('niacinamide')) continue; // nothing would change
    const R = ZONE_RULES.find(r => r.id === p.rule);
    const adjustment = { id: `adj${now}`, rule: p.rule, area: p.area, at: now, recheckAt: now + RECHECK_DAYS * DAY, undone: false };
    const key = p.rule === 'tzoneOil' && preg ? 'tzoneOilPreg' : p.rule;
    if (AUTO_RULES.includes(p.rule)) return { add: adjustment, line: `Your last ${p.checks} checks showed ${R.label}, ${ADJUST_TEXT[key]}`, offer: null };
    return { add: null, line: null, offer: { rule: p.rule, area: p.area, key, text: `Your last ${p.checks} checks showed ${R.label}. ${ADJUST_TEXT[key]}`, accepted: ACCEPTED_TEXT[key], adjustment } };
  }
  return none;
}
/** What the products are chosen for: ticked, seen on the latest check, or a tinted sunscreen already said yes to (31 Dec 2026). */
export function concernSet(answers = {}, { check = null, adjust = [] } = {}) {
  const out = new Set(Object.keys(buildRoutine(answers, { check }).concerns)); if (adjust.some(x => x?.rule === 'pigment' && !x.undone)) out.add('pigment'); return out;
}
/** The member's answer to an offer. yes → the adjustment goes in; no → kept as undone for the 6-week hold. */
export function answerOffer(state, offer, yes, now = Date.now()) {
  if (!offer?.adjustment) return null;
  const a = { ...offer.adjustment, at: now, recheckAt: now + RECHECK_DAYS * DAY, ...(yes ? { offered: true } : { undone: true, undoneAt: now, declined: true }) };
  (state.adjust ||= []).push(a); if (state.adjust.length > 30) state.adjust.shift();
  return a;
}
/** Re-check after 5 weeks: { due, text } for one adjustment, from checks taken since recheckAt. */
export function review(adjustment, checks = [], now = Date.now()) {
  if (!adjustment || adjustment.undone) return null;
  if (now < adjustment.recheckAt) return { due: false, text: null };
  if (adjustment.rule === HELD_RULE) return { due: false, held: true, text: HELD_REVIEW }; // the camera has nothing to say about it, now or later
  const after = usable(checks).filter(c => c.at >= adjustment.recheckAt - 3 * DAY);
  if (!after.length) return { due: true, text: 'It has been about 5 weeks: take a skin photo to see how this zone looks now.' };
  // 25 Dec 2026 (Digital Twin brief, requirement 16): a zone the last photo could not read is unknown, not improved.
  const t = Z.zoneTable(after[after.length - 1].zones), read = RULE_READ[adjustment.rule];
  if (read && !read(t)) return { due: true, text: 'Your last photo could not read this zone, so nothing is said about it. Take another in even light.' };
  const still = !!findings(after[after.length - 1])[adjustment.rule];
  return { due: false, done: true, still, text: still ? 'Still showing after about 5 weeks. A pharmacist or dermatologist can suggest what to try next.' : 'Less of it showing than when this was added. Keep going.' };
}
/** Undo: marks it undone (kept for the 6-week hold, so it is not added straight back). */
export const undo = (state, id, now = Date.now()) => { const x = (state.adjust || []).find(a => a.id === id); if (x) { x.undone = true; x.undoneAt = now; } return x || null; };

/* ---------- 5. Daily tracker and the user's own patterns ---------- */
export const FEEL = Object.freeze([{ v: 0, label: 'Good' }, { v: 1, label: 'OK' }, { v: 2, label: 'Not great' }]);
export const FEEL_TAGS = Object.freeze([{ id: 'spots', label: 'Breakouts' }, { id: 'oily', label: 'Oily' }, { id: 'dry', label: 'Dry or tight' }, { id: 'irritated', label: 'Red or stinging' }]);
/** Last day a "red or stinging" tag was logged (for the retinoid step-back). */
export const lastIrritated = (feel = {}) => { const ks = Object.keys(feel).filter(k => feel[k]?.tags?.includes('irritated')).sort(); return ks.length ? new Date(`${ks[ks.length - 1]}T12:00:00`).getTime() : null; };
/** Days in the last 7 (ending today) where every step of that day was ticked. */
export function doneDays(done = {}, routine, now = Date.now()) {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const t = now - i * DAY, d = done[dayKey(t)], s = stepsFor(routine, t);
    if (d && s.am.every(x => d.am?.includes(x.short)) && s.pm.every(x => d.pm?.includes(x.short))) n++;
  }
  return n;
}
export const PATTERN_MIN = Object.freeze({ days: 10, span: 14, side: 4 });
const PFACT = { water: { more: 'more water', less: 'less water' }, glycaemic: { more: 'more refined grains and sugar', less: 'less' }, dairy: { more: 'more dairy', less: 'less dairy' }, sleep: { more: 'better sleep', less: 'poorer sleep' } };
/**
 * Days rated "not great" next to their own logs. feel: { dayKey: { v } }, life: { dayKey: { water, glycaemic, dairy, sleep } }
 * (js/beauty/patterns.js lifestyleDays), tags: { dayKey: 'premenstrual'|'period'|'other' } or null.
 * Returns { lines:[{ factor, text }], basis } or null below the minimum. Patterns only; never a cause.
 */
export function feelPatterns(feel = {}, life = {}, tags = null) {
  const days = Object.keys(feel).filter(k => feel[k]?.v != null).sort();
  if (days.length < PATTERN_MIN.days) return null;
  const span = Math.round((new Date(days[days.length - 1]) - new Date(days[0])) / DAY) + 1;
  if (span < PATTERN_MIN.span) return null;
  const prev = k => dayKey(new Date(`${k}T12:00:00`).getTime() - DAY);
  const bad = k => feel[k].v === 2, lines = [];
  const med = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  for (const f of Object.keys(PFACT)) {
    const val = k => { if (f === 'sleep') return life[k]?.sleep ?? null; const v = [life[k]?.[f], life[prev(k)]?.[f]].filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const xs = days.map(k => ({ k, x: val(k) })).filter(o => o.x != null); if (xs.length < 2 * PATTERN_MIN.side) continue;
    const m = med(xs.map(o => o.x));
    const hi = f === 'sleep' ? xs.filter(o => o.x < m) : xs.filter(o => o.x > m), lo = f === 'sleep' ? xs.filter(o => o.x >= m) : xs.filter(o => o.x <= m);
    if (hi.length < PATTERN_MIN.side || lo.length < PATTERN_MIN.side) continue;
    const a = hi.filter(o => bad(o.k)).length, b = lo.filter(o => bad(o.k)).length;
    lines.push({ factor: f, p: fisherP(a, hi.length, b, lo.length), text: `Skin "not great" on ${a} of ${hi.length} days after ${PFACT[f].more}, and ${b} of ${lo.length} after ${f === 'glycaemic' ? 'less' : PFACT[f].less}.` });
  }
  if (tags) {
    const pre = days.filter(k => tags[k] === 'premenstrual'), rest = days.filter(k => tags[k] && tags[k] !== 'premenstrual');
    if (pre.length >= 3 && rest.length >= 3) lines.unshift({ factor: 'cycle', p: fisherP(pre.filter(bad).length, pre.length, rest.filter(bad).length, rest.length), text: `Skin "not great" on ${pre.filter(bad).length} of ${pre.length} days in the week before a period, and ${rest.filter(bad).length} of ${rest.length} at other times.` });
  }
  if (!lines.length) return null;
  // 14 Dec 2026 5/5 work (skin): the counts are always shown; "clear" is said only when the gap passes the
  // false-discovery rule over every comparison the app can try (the four factors and the cycle).
  fdr(lines, Object.keys(PFACT).length + 1);
  for (const l of lines) { l.clear = !!l.pass; l.text += l.clear ? ' A clear gap in your records.' : ' Not a clear gap: this could be chance.'; }
  return { lines, basis: `Based on ${days.length} days you rated over ${span} days. Patterns in your own records, not proof that one causes the other.` };
}

/* ---------- 6. When to see a doctor (red flags; plain, never a finding of the app) ---------- */
/** What each line below rests on (same order), keys of js/beauty/focus.js RED_FLAG_SOURCES.skin. */
export const RED_FLAG_KEYS = Object.freeze(['mole', 'acne', 'rash', 'product']);
export const RED_FLAGS = Object.freeze([
  'A mole or spot that changes size, shape or colour, itches or bleeds.',
  'Breakouts that are painful, deep, leave scars, or don\'t settle after a few months of care.',
  'A sudden rash, especially one that spreads, blisters or comes with a fever.',
  'Burning, swelling or a rash after a new product: stop it and get advice.',
]);
export const FOOTER = 'Cosmetic guidance, not a diagnosis.';

/** A step as something to do. The saved ticks still use the step's short name, which must not change. */
const ACTION = { cleanse: 'Wash your face', vitc: 'Apply vitamin C', niacinamide: 'Apply niacinamide', moisturise: 'Moisturise', spf: 'Put on sunscreen', retinoid: 'Apply retinoid', bha: 'Apply salicylic acid', aha: 'Apply AHA acid' };
export const actionFor = step => ACTION[step?.id] || step?.short || '';
/** Which half of the day to open on. [J] From 15:00 it is the evening routine. */
export const partNow = t => (new Date(t).getHours() >= 15 ? 'pm' : 'am');
