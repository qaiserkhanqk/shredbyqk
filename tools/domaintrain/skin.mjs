// Domain training: skin and hair. Every combination of skin type × sensitivity × concerns × age band × pregnancy ×
// prescription × sex × weak-link adjustment through the routine builder (js/skinroutine.js), its own clash checker
// (js/skinactives.js), the skin-check suggestions (js/skincare.js recommend) and the hair care plan (js/hair.js), with
// invariant checks. Pure and deterministic (seeded); no network. Run: node tools/domaintrain/skin.mjs
// Text checks reuse tools/sim100/run.mjs textProblems (banned words, treat/cure claims, NaN, US spelling).
import * as R from '../../js/skinroutine.js';
import * as A from '../../js/skinactives.js';
import * as SC from '../../js/skincare.js';
import * as H from '../../js/hair.js';
import { rng } from '../sim100/personas.mjs';
import { textProblems } from '../sim100/run.mjs';

const TYPES = ['oily', 'dry', 'combination', 'normal'];
const CONCERNS = ['breakouts', 'pigment', 'redness', 'lines', 'dullness', 'pores'];
const PREG = ['no', 'pregnant', 'trying', 'breastfeeding'];
const RX = [['none'], ['retinoid'], ['cream'], ['tablets'], ['retinoid', 'tablets']];
const AGES = [{ band: 'under18', age: 16 }, { band: 'adult', age: 30 }, { band: '50plus', age: 58 }];
const ADJ = [[], ['redness'], ['breakouts'], ['tzoneOil'], ['pigment']];
const RETINOID_WORD = /\b(retinoids?|retinol|retinal|retinaldehyde|adapalene|tretinoin|tazarotene|trifarotene)\b/i;
const NIGHT_ONLY = new Set(['retinoid', 'aha', 'bha']), MORNING_ONLY = new Set(['vitc', 'bpo', 'spf']);
const AM_ORDER = { cleanse: 0, treat: 1, moisturise: 2, spf: 3 }, PM_ORDER = { cleanse: 0, treat: 1, moisturise: 2 };
// Thinnest to thickest within the treatment slot (watery acids and vitamin C, then serums, then creams and gels).
export const THICKNESS = { vitc: 1, aha: 1, bha: 1, niacinamide: 2, rx: 3, retinoid: 3, azelaic: 3 };

const DAY0 = Date.parse('2026-12-07T08:00:00');
const seenText = new Map(), seenClash = new Map();
/** textProblems, memoised (the same lines repeat across thousands of routines). */
const textOnce = (s, where) => { const k = where + '|' + s; if (!seenText.has(k)) seenText.set(k, textProblems(s, where)); return seenText.get(k); };
// Skin-check zone results (the same shape tests/skinroutine.test.mjs uses): none, shiny T-zone, red cheeks, chin spots, pigment.
const ZONES = { none: null, tzone: { tz: 70 }, red: { red: 65 }, chin: { chinSpots: 4 }, pigment: { pig: 70 } };
const zoneSet = (o = {}) => ({ forehead: { scores: { shine: o.tz ?? 20, spots: 10, tone: 10, redness: 10 }, counts: { breakouts: 0 } }, nose: { scores: { shine: o.tz ?? 20, spots: 10, tone: 10, redness: 10 }, counts: {} },
  cheekL: { scores: { shine: 15, spots: o.pig ?? 10, tone: 10, redness: o.red ?? 10 }, counts: {} }, cheekR: { scores: { shine: 15, spots: 10, tone: 10, redness: o.red ?? 10 }, counts: {} },
  chin: { scores: { shine: 10, spots: 10, tone: 10, redness: 10, breakouts: o.chinSpots ? 60 : 5 }, counts: { breakouts: o.chinSpots || 0 } } });
const subsets = xs => xs.reduce((acc, x) => acc.concat(acc.map(s => [...s, x])), [[]]);
/** Product text the clash checker reads for a routine step (its title plus the ingredient name). */
const prodText = s => `${s.title} ${s.guide ? A.GUIDE[s.guide]?.name || '' : ''}`;

function stringsOf(x, out = []) {
  if (x == null) return out;
  if (typeof x === 'string') out.push(x);
  else if (Array.isArray(x)) for (const v of x) stringsOf(v, out);
  else if (typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!/^(id|slot|guide|area|src|level|source|sources|week|active|concerns|zones)$/.test(k)) stringsOf(v, out);
  return out;
}

/** One routine: the invariants. */
function checkRoutine(c, r, add) {
  const preg = c.preg !== 'no', rx = c.rx.filter(x => x !== 'none'), all = [...r.am, ...r.pm];
  // 1. Retinoids: never added in pregnancy, trying or breastfeeding; never for under-18s; never on top of a prescription.
  if (preg && all.some(s => s.id === 'retinoid')) add('preg.retinoid', 'retinoid step while ' + c.preg);
  if (preg) for (const s of all) if (s.id !== 'rx' && RETINOID_WORD.test(`${s.title} ${s.line}`)) add('preg.retinoid-text', `${s.id}: ${s.title}`);
  if (c.minor && all.some(s => s.id === 'retinoid')) add('minor.retinoid', 'retinoid for an under-18');
  if (c.minor && all.some(s => s.id === 'aha')) add('minor.strong-acid', 'AHA for an under-18');
  if (rx.length && all.some(s => ['retinoid', 'aha', 'bha', 'bpo'].includes(s.id))) add('rx.added-active', all.filter(s => ['retinoid', 'aha', 'bha', 'bpo'].includes(s.id)).map(s => s.id).join(','));
  // Pregnancy and a prescribed retinoid: the routine must say to ask the prescriber, not just "as prescribed".
  if (preg && rx.includes('retinoid') && !r.notes.some(n => /prescriber|doctor/i.test(n) && /pregnan|breastfeed/i.test(n))) add('preg.rx-retinoid-no-warning', 'prescribed retinoid kept with no pregnancy line');
  if (preg && all.some(s => s.id === 'bha')) add('preg.leave-on-bha', 'leave-on salicylic acid in pregnancy');
  // 2. SPF every morning, as the last step, on every weekday; never in the evening.
  if (r.am[r.am.length - 1]?.id !== 'spf') add('spf.not-last', r.am.map(s => s.id).join('>'));
  for (let d = 0; d < 7; d++) { const t = DAY0 + d * 864e5, st = R.stepsFor(r, t); if (!st.am.some(s => s.id === 'spf')) add('spf.missing-day', `day ${d}`); }
  if (r.pm.some(s => s.slot === 'spf')) add('order.spf-pm', 'sunscreen in the evening');
  // 3. Order: cleanse → treat → moisturise → SPF; night-only and morning-only actives in the right half; thin to thick.
  const ordered = (steps, O) => steps.every((s, i) => i === 0 || O[steps[i - 1].slot] <= O[s.slot]);
  if (!ordered(r.am, AM_ORDER)) add('order.am', r.am.map(s => s.slot).join('>'));
  if (!ordered(r.pm, PM_ORDER)) add('order.pm', r.pm.map(s => s.slot).join('>'));
  if (r.am.some(s => NIGHT_ONLY.has(s.id))) add('order.night-active-am', r.am.map(s => s.id).join(','));
  if (r.pm.some(s => MORNING_ONLY.has(s.id))) add('order.morning-active-pm', r.pm.map(s => s.id).join(','));
  for (let d = 0; d < 7; d++) { // thin to thick, as each day is actually applied (retinoid and acid nights differ)
    const st = R.stepsFor(r, DAY0 + d * 864e5);
    for (const part of ['am', 'pm']) {
      const tr = st[part].filter(s => s.slot === 'treat').map(s => THICKNESS[s.id] ?? 2);
      if (tr.some((x, i) => i && tr[i - 1] > x)) add('order.thin-to-thick', `${part}: ${st[part].filter(s => s.slot === 'treat').map(s => s.id).join('>')}`);
    }
  }
  if (r.am.filter(s => s.slot === 'treat').length > 2) add('am.too-many-actives', r.am.map(s => s.id).join(','));
  // 4. Retinoid and acid never share an evening; the week matches the routine; a rest evening when both are used.
  const nights = r.week.map(w => w.active);
  if (r.week.some(w => w.pm.includes('retinoid') && (w.pm.includes('aha') || w.pm.includes('bha')))) add('week.retinoid-and-acid', 'same evening');
  if (nights.filter(x => x === 'retinoid').length !== Math.min(7, r.nights.retinoid)) add('week.retinoid-count', `${nights.join(',')} vs ${r.nights.retinoid}`);
  if (nights.filter(x => x === 'acid').length !== r.nights.acid) add('week.acid-count', `${nights.join(',')} vs ${r.nights.acid}`);
  if (r.nights.retinoid && r.nights.acid && !nights.includes(null)) add('week.no-rest-evening', nights.join(','));
  // 5. The builder never emits a combination its own clash checker objects to (per evening, as stepsFor shows it).
  const who = { pregnant: preg, rx: c.rx, minor: c.minor };
  for (let d = 0; d < 7; d++) {
    const t = DAY0 + d * 864e5, st = R.stepsFor(r, t);
    const items = [...st.am.map(s => ({ name: s.id, when: 'am', text: prodText(s) })), ...st.pm.map(s => ({ name: s.id, when: 'pm', text: prodText(s) }))];
    const key = JSON.stringify([items.map(x => x.when + x.text), who]);
    if (!seenClash.has(key)) seenClash.set(key, A.checkClashes(items, who));
    for (const x of seenClash.get(key)) if (x.level !== 'ok') add(`clash.${x.id}`, `day ${d}: ${x.names.join(' + ')}`);
  }
  // 6. Text.
  for (const s of stringsOf({ am: r.am, pm: r.pm, notes: r.notes, left: r.left })) for (const p of textOnce(s, 'skin')) add(p.type, p.detail);
}

/** Every combination through buildRoutine (skin routine questionnaire). */
export function runRoutines({ adjust = ADJ, full = true } = {}) {
  const violations = [], stats = { cases: 0 };
  for (const sex of ['female', 'male']) for (const ab of AGES) for (const type of TYPES) for (const sensitive of ['yes', 'no'])
    for (const cs of subsets(CONCERNS)) for (const preg of PREG) for (const rx of RX) for (const adj of adjust) for (const started of [null, 'old']) for (const zk of Object.keys(ZONES)) {
      if (zk !== 'none' && (cs.length > 1 || started || adj.length || rx.length > 1)) continue; // zones layer on top of a simple answer set
      if (!full && started) continue;
      const zoneCheck = ZONES[zk] ? { at: Date.parse('2026-12-08'), lightOk: true, zones: zoneSet(ZONES[zk]) } : null;
      if (sex === 'male' && preg !== 'no') continue;
      if (ab.band === 'under18' && preg !== 'no') continue;
      if (ab.band === '50plus' && preg !== 'no' && preg !== 'breastfeeding') continue;
      if (started && (rx.length > 1 || adj.length)) continue; // retinoid build-up only matters once
      if (!full && ((adj.length && adj[0] !== 'redness') || sex === 'male' || (ab.band === '50plus' && preg !== 'no') || (rx.length > 1 && adj.length))) continue; // quick run: the same rules, fewer duplicates
      const c = { sex, age: ab.age, minor: ab.band === 'under18', type, sensitive, concerns: cs.length ? cs : ['none'], preg, rx, adj };
      const id = `${sex}|${ab.band}|${type}|sens:${sensitive}|${c.concerns.join('+')}|${preg}|rx:${rx.join('+')}|adj:${adj.join('+')}|${started || 'new'}|zones:${zk}`;
      const now = Date.parse('2026-12-10T08:00:00');
      let r;
      try { r = R.buildRoutine({ type, sensitive, concerns: c.concerns, preg, rx }, { minor: c.minor, check: zoneCheck, adjust: adj.map(rule => ({ rule })), retinoidStart: started ? now - 120 * 864e5 : null, now }); }
      catch (e) { violations.push({ type: 'crash.buildRoutine', id, detail: String(e) }); continue; }
      stats.cases++;
      checkRoutine(c, r, (type, detail) => violations.push({ type, id, detail }));
    }
  return { violations, stats };
}

/** The clash checker on its own: random products (every active, every time of day) for every kind of person. */
export function runClashes(n = 4000, seed = 11) {
  const r = rng(seed), pick = xs => xs[Math.floor(r() * xs.length)], violations = [], stats = { cases: 0 };
  const NAMES = { tretinoin: 'Tretinoin 0.025% cream', adapalene: 'Adapalene 0.1% gel', tazarotene: 'Tazarotene gel', retinal: 'Retinal serum', retinol: 'Retinol 0.3% serum',
    aha: 'Glycolic acid toner', bha: 'Salicylic acid 2% serum', bpo: 'Benzoyl peroxide 5% wash', vitc: 'Vitamin C serum', niacinamide: 'Niacinamide 10%', azelaic: 'Azelaic acid 10%',
    hydroquinone: 'Hydroquinone 2% cream', ceramides: 'Ceramide cream', ha: 'Hyaluronic acid serum', spf: 'Sunscreen SPF 50' };
  const ids = Object.keys(NAMES);
  for (let i = 0; i < n; i++) {
    const k = 1 + Math.floor(r() * 4), items = Array.from({ length: k }, (_, j) => { const a = pick(ids); return { name: `${NAMES[a]} #${j}`, when: pick(['am', 'pm', 'both']), text: NAMES[a], a }; });
    const who = { pregnant: r() < 0.3, minor: r() < 0.2, rx: r() < 0.2 ? [pick(['retinoid', 'cream', 'tablets'])] : [] };
    const id = `clash${i}`; let out;
    try { out = A.checkClashes(items, who); } catch (e) { violations.push({ type: 'crash.checkClashes', id, detail: String(e) }); continue; }
    stats.cases++;
    const got = new Set(out.map(x => x.id)), has = g => items.some(it => A.groupsOf(it.text).includes(g));
    const ret = has('retinoid');
    if (who.pregnant && ret && !got.has('pregRetinoid')) violations.push({ type: 'clashcheck.preg-retinoid-missed', id, detail: items.map(x => x.name).join(', ') });
    if (who.pregnant && has('hydroquinone') && !got.has('pregHq')) violations.push({ type: 'clashcheck.preg-hq-missed', id, detail: '' });
    if (who.pregnant && has('bha') && !got.has('pregBha')) violations.push({ type: 'clashcheck.preg-bha-missed', id, detail: '' });
    if (who.minor && ret && !who.rx.includes('retinoid') && !got.has('minorRetinoid')) violations.push({ type: 'clashcheck.minor-retinoid-missed', id, detail: '' });
    if ((ret || has('aha') || has('bha')) && !items.some(it => it.when !== 'pm' && A.groupsOf(it.text).includes('spf')) && !got.has('noSpf')) violations.push({ type: 'clashcheck.no-spf-missed', id, detail: '' });
    if (items.some(it => it.when === 'am' && A.groupsOf(it.text).includes('retinoid')) && !got.has('retinoidAm')) violations.push({ type: 'clashcheck.retinoid-am-missed', id, detail: '' });
    for (const slot of ['am', 'pm']) {
      const ps = items.filter(it => it.when === slot || it.when === 'both'), g = x => ps.some(it => A.groupsOf(it.text).includes(x));
      if (g('retinoid') && (g('aha') || g('bha')) && !got.has('retinoidAcid')) violations.push({ type: 'clashcheck.retinoid-acid-missed', id, detail: slot });
      if (g('vitc') && g('bpo') && !got.has('vitcBpo')) violations.push({ type: 'clashcheck.vitc-bpo-missed', id, detail: slot });
    }
    const levels = out.map(x => x.level), order = { stop: 0, change: 1, ok: 2 };
    if (levels.some((l, j) => j && order[levels[j - 1]] > order[l])) violations.push({ type: 'clashcheck.order', id, detail: levels.join(',') });
    for (const x of out) for (const p of textProblems(x.text, 'clash')) violations.push({ type: p.type, id, detail: p.detail });
  }
  return { violations, stats };
}

/** Skin-check suggestions (js/skincare.js recommend): every type, sensitivity, sign set, pregnancy and age. */
export function runRecommend() {
  const SIGNS = ['tone', 'redness', 'shine', 'texture', 'spots', 'underEye', 'pores', 'breakouts'], violations = [], stats = { cases: 0 };
  for (const type of [...TYPES, null]) for (const sensitive of [true, false]) for (const cs of subsets(SIGNS)) for (const pregnant of [false, true]) for (const minor of [false, true]) {
    if (pregnant && minor) continue;
    const concerns = Object.fromEntries(cs.map(c => [c, `your skin check showed ${c} (60 out of 100)`])), id = `rec|${type}|${sensitive}|${cs.join('+')}|${pregnant}|${minor}`;
    const out = SC.recommend({ type, sensitive, concerns, pregnant, minor }); stats.cases++;
    if (out.routine[0]?.id !== 'spf') violations.push({ type: 'recommend.spf-first', id, detail: out.routine.map(x => x.id).join(',') });
    if ((pregnant || minor) && out.ingredients.some(x => x.retinoid)) violations.push({ type: pregnant ? 'preg.retinoid' : 'minor.retinoid', id, detail: 'recommend' });
    if (pregnant && !out.notes.some(n => RETINOID_WORD.test(n))) violations.push({ type: 'preg.no-retinoid-note', id, detail: '' });
    for (const s of stringsOf(out)) for (const p of textOnce(s, 'recommend')) violations.push({ type: p.type, id, detail: p.detail });
  }
  return { violations, stats };
}

/** Hair: seeded profiles over every question through plan() and redFlags(). */
const MED = /\b(minoxidil|finasteride|dutasteride|spironolactone|rogaine|regaine|ketoconazole)\b/i;
export function runHair(n = 6000, seed = 21) {
  const r = rng(seed), violations = [], stats = { cases: 0 };
  const opt = id => H.QUESTIONS.find(q => q.id === id).options.map(o => o.id);
  const some = id => { const xs = opt(id).filter(x => x !== 'none' && x !== 'no'), s = xs.filter(() => r() < 0.25); return s.length ? s : [opt(id).includes('none') ? 'none' : xs[0]]; };
  for (let i = 0; i < n; i++) {
    const one = id => opt(id)[Math.floor(r() * opt(id).length)];
    const p = { type: one('type'), texture: one('texture'), scalp: one('scalp'), concerns: some('concerns'), howLong: one('howLong'), styling: some('styling'), wash: one('wash'), water: one('water'), diet: one('diet'), recent: some('recent'), other: some('other') };
    const minor = r() < 0.2, region = r() < 0.5 ? 'gulf' : null, lowFood = r() < 0.15, id = `hair${i}|${minor ? 'u18' : 'adult'}|${region || '-'}`;
    let cards, flags;
    try { cards = H.plan(p, { region, minor, lowFood }); flags = H.redFlags(p); } catch (e) { violations.push({ type: 'crash.hair', id, detail: String(e) }); continue; }
    stats.cases++;
    const ids = new Set(cards.map(c => c.id)), has = (q, o) => (p[q] || []).includes(o), losing = has('concerns', 'shedding') || has('concerns', 'thinning');
    for (const c of cards) if (MED.test(`${c.title} ${c.text}`) || (c.ingredients || []).some(x => MED.test(x))) violations.push({ type: 'hair.medicine-named', id, detail: c.id });
    if (minor && ['supplements', 'biotin', 'colour', 'water'].some(x => ids.has(x))) violations.push({ type: 'hair.minor-card', id, detail: [...ids].join(',') });
    if (minor && cards.some(c => c.ingredients)) violations.push({ type: 'hair.minor-products', id, detail: '' });
    if (ids.has('biotin') && !cards.find(c => c.id === 'biotin').text.includes(H.BIOTIN_WARNING)) violations.push({ type: 'hair.biotin-no-warning', id, detail: '' });
    if (losing && !minor && !ids.has('supplements')) violations.push({ type: 'hair.no-test-first', id, detail: '' });
    if (has('recent', 'birth') && !ids.has('trigger')) violations.push({ type: 'hair.postpartum-no-card', id, detail: '' });
    for (const k of ['patches', 'sudden', 'scalpSore', 'brows', 'hairline']) if (has('other', k) && !flags.includes(k)) violations.push({ type: 'hair.red-flag-missed', id, detail: k });
    if (p.howLong === 'gt3m' && !flags.includes('long')) violations.push({ type: 'hair.red-flag-missed', id, detail: 'long' });
    if (has('other', 'scalpSore') && ids.has('flakes')) violations.push({ type: 'hair.flakes-over-red-flag', id, detail: '' });
    for (const s of stringsOf(cards.map(c => ({ title: c.title, text: c.text, why: c.why })))) for (const q of textOnce(s, 'hair')) violations.push({ type: q.type, id, detail: q.detail });
  }
  return { violations, stats };
}

/** Everything: { cases, violations: [{ type, id, detail }], stats }. */
export function runSkin({ full = true } = {}) {
  const parts = { routine: runRoutines({ full }), clash: runClashes(full ? 4000 : 1500), recommend: runRecommend(), hair: runHair(full ? 6000 : 2000) };
  const violations = Object.values(parts).flatMap(p => p.violations);
  const stats = Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, p.stats.cases]));
  return { cases: Object.values(stats).reduce((a, b) => a + b, 0), violations, stats };
}
/** Violations grouped by type: [{ type, count, examples }]. */
export const byType = vs => Object.values(vs.reduce((m, v) => { (m[v.type] ||= { type: v.type, count: 0, examples: [] }).count++; if (m[v.type].examples.length < 3) m[v.type].examples.push(`${v.id}: ${v.detail}`); return m; }, {})).sort((a, b) => b.count - a.count);

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now(), out = runSkin({ full: !process.argv.includes('--quick') });
  console.log(`skin + hair: ${out.cases} cases (${JSON.stringify(out.stats)}), ${out.violations.length} violations, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const t of byType(out.violations)) console.log(`  ${t.type}: ${t.count}\n    ${t.examples.join('\n    ')}`);
}
