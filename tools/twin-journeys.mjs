// Synthetic client journeys for the twin (QK's laboratory brief §26, 18 Dec 2026). Reproducible: same --seed, same
// clients, same results. About 70% women and 30% men, varied by age, life stage, goal, circumstances, physiology,
// skin and hair, location and climate, diet, sport, symptoms, devices, adherence, injuries, cancellation, maintenance
// and return, with missing, contradictory and interrupted inputs. Runs each twin engine on its own and the combined
// review, and checks invariants. Simulated outcomes come from an explicit toy model (below) and are NOT observed
// behaviour: they are labelled "simulated" in every output.
//
// Usage: node tools/twin-journeys.mjs [--n 100000] [--seed 20261218] [--out file.json]
//   Check run: --n 2000 (seconds). Full run: --n 100000 (single core; minutes). Exit code 1 if any invariant fails.
import { writeFileSync } from 'node:fs';
import { snapshot, shift, compare, trend, baseline, muscle, environment, review, month, WINDOWS, LAB_WINDOWS, fields, SPARSE } from '../js/twin/core.js';
import { dailyRow } from '../js/twin/bridge.js';
import { timeline, beforeAfter, muscleMap, MAP_WORDS, coordinated, story } from '../js/twin/lab-core.js';
import { kneeSvg } from '../js/twin/knee.js';
import { bodyReviewOn, twinLabOn } from '../js/proto-flags.js';
// 27 Dec 2026 (six-month Twin brief): the six-month plan, organ results and the closed specialist gate.
import * as SIX from '../js/lg-six.js';
import { ORGANS, organResults, savedCount } from '../js/organ-results.js';
import { readResult, removeResult } from '../js/bloods.js';
import { importState, gate as specialistGate, WEIGHT_IN_SCORES } from '../js/specialist.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const N = Math.max(1, parseInt(arg('n', '100000'), 10)), SEED = parseInt(arg('seed', '20261218'), 10), OUT = arg('out', '');
const DAY = '2026-12-18';

// Deterministic PRNG (mulberry32), one stream per client.
const rng = s => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (r, xs) => xs[Math.floor(r() * xs.length)];

const GOALS = ['lose fat', 'build strength', 'run a 10k', 'feel better', 'rehab a knee', 'stay healthy', 'sport performance'];
const LIFE = ['student', 'working full time', 'shift worker', 'parent of young children', 'pregnant or postpartum', 'menopause', 'retired', 'carer'];
const PLACES = [['Dubai', 'hot humid'], ['Karachi', 'hot humid'], ['Lahore', 'hot dry'], ['London', 'cool'], ['Riyadh', 'hot dry'], ['Toronto', 'cold'], ['Mumbai', 'hot humid'], ['Sydney', 'mild']];
const DIETS = ['omnivore', 'vegetarian', 'halal', 'high protein', 'ramadan fasting', 'irregular meals'];
const SPORTS = ['gym', 'run', 'walk', 'sport', 'gym', 'gym'];
const DEVICES = ['watch', 'phone', 'none', 'watch+phone'];
const SKIN = ['I', 'II', 'III', 'IV', 'V', 'VI'], HAIR = ['straight', 'wavy', 'curly', 'coily', 'thinning', 'covered'];
const SYMPTOMS = ['none', 'none', 'none', 'knee pain', 'low back pain', 'poor sleep', 'low mood', 'heavy periods', 'headaches'];
const GROUPS_BY_SPORT = { gym: [['Quads', 'Glutes'], ['Chest', 'Arms'], ['Back', 'Shoulders'], ['Hamstrings', 'Core']], run: [['Quads', 'Calves', 'Hamstrings']], walk: [['Calves', 'Quads']], sport: [['Quads', 'Core', 'Shoulders']] };

/** One synthetic client: profile plus 120 days of records, with gaps, conflicts and interruptions. */
export function client(i, seed = SEED) {
  const r = rng(seed * 1000003 + i), woman = i % 10 < 7; // 70% women, 30% men, exactly per block of ten
  const age = Math.round(r() < 0.03 ? 15 + r() * 3 : 18 + r() * 62); // a few under-18 to exercise the gate
  const [city, climate] = pick(r, PLACES), device = pick(r, DEVICES), sport = pick(r, SPORTS), goal = pick(r, GOALS);
  const adherence = Math.max(0.05, Math.min(0.95, 0.15 + r() * 0.8)), injury = goal === 'rehab a knee' || r() < 0.12;
  const cancelAt = r() < 0.15 ? Math.floor(30 + r() * 80) : null, returnAt = cancelAt && r() < 0.4 ? cancelAt - Math.floor(14 + r() * 20) : null;
  const life = pick(r, LIFE.filter(l => woman || !/pregnant|menopause/.test(l)));
  const profile = { woman, age, city, climate, device, sport, goal, life, diet: pick(r, DIETS), skin: pick(r, SKIN), hair: pick(r, HAIR), symptom: pick(r, SYMPTOMS.filter(x => woman || x !== 'heavy periods')), adherence, injury, cancelAt, returnAt };
  const subject = 'c' + i, rows = [], sessions = [];
  const watch = /watch/.test(device), phone = /phone|watch/.test(device);
  const baseSteps = 3000 + r() * 9000, baseSleep = 330 + r() * 150, basePulse = 52 + r() * 25, baseMood = 2 + r() * 2.5;
  for (let d = 119; d >= 0; d--) {
    const day = shift(DAY, -d), gone = cancelAt != null && d < cancelAt && (returnAt == null || d >= returnAt); // cancelled, maybe back later
    const away = (d % 47 > 40 && r() < 0.6) || gone;                                                   // interrupted stretches
    if (phone && !away && r() < 0.85 && d > 0) rows.push(dailyRow(subject, day, 'steps', Math.max(0, Math.round(baseSteps * (0.6 + r() * 0.8))), 'device', watch ? 'watch' : 'phone'));
    if (watch && !away && r() < 0.8) rows.push(dailyRow(subject, day, 'sleep', Math.round(baseSleep * (0.8 + r() * 0.4)), 'device', 'wearable'));
    else if (!away && r() < 0.25) rows.push(dailyRow(subject, day, 'sleep', Math.round(baseSleep * (0.8 + r() * 0.4) / 30) * 30, 'manual', 'checkin'));
    if (watch && !away && r() < 0.7) rows.push(dailyRow(subject, day, 'pulse', Math.round(basePulse + r() * 6 - 3), 'device', 'rhr'));
    if (!away && r() < 0.35) rows.push(dailyRow(subject, day, 'mood', Math.max(1, Math.min(5, Math.round(baseMood + r() * 2 - 1))), 'manual', 'mood'));
    if (!away && r() < 0.03) rows.push(dailyRow(subject, day, 'waist', Math.round((70 + r() * 40) * 10) / 10, 'manual', 'tape'));
    if (r() < 0.004) rows.push(dailyRow(subject, day, 'a1c', Math.round((4.8 + r() * 2.5) * 10) / 10, 'lab', 'ngsp'));
    if (r() < 0.004) rows.push(dailyRow(subject, day, 'vo2est', Math.round(25 + r() * 30), 'estimate', 'fitage'));
    if (r() < 0.01) rows.push(dailyRow(subject, day, 'steps', 99999, 'device', 'phone'));                  // contradictory duplicate
    if (!away && r() < adherence * 0.5) {
      const groups = pick(r, GROUPS_BY_SPORT[sport]), pain = injury && r() < 0.15, effort = r() < 0.6 ? 3 + Math.floor(r() * 7) : null;
      const s = { subject, day, id: `w${i}-${d}`, ok: true, sport: r() < 0.8 ? sport : 'unknown', groups, minutes: r() < 0.7 ? 20 + Math.floor(r() * 70) : null, effort,
        surface: sport === 'run' && r() < 0.6 ? pick(r, ['road', 'track', 'treadmill', 'trail']) : 'unknown', shoe: r() < 0.3 ? pick(r, ['blue', 'old']) : 'unknown',
        feel: pain ? 'pain' : r() < 0.2 ? 'sore' : r() < 0.4 ? 'clear' : 'unknown' };
      sessions.push(s);
      if (r() < 0.02) sessions.push({ ...s });                                                              // the same workout twice (Watch + phone)
    }
  }
  return { profile, subject, rows, sessions };
}

const BANNED = /\b(accurate|validated|diagnos\w*|treat(s|ed|ment)?|cure[sd]?|unlock\w*|elevat\w*|scan)\b/i;
const mem = o => ({ getItem: k => (k === 'shred_proto_flags_v1' ? JSON.stringify(o) : null), setItem() {}, removeItem() {} });

/** Run every engine on one client; return the failures found and what the review showed. */
export function journey(c) {
  const fail = [], note = (k, x) => fail.push({ k, x });
  const S = { profile: { age: c.profile.age } }, store = mem({ bodyReview: true, twinLab: true });
  const gate = bodyReviewOn(S, store), lab = twinLabOn(S, store);
  if (c.profile.age < 18 && (gate || lab)) note('safety:under18-gate', c.profile.age);
  if (c.profile.age < 18) return { fail, shown: false, prompts: 0, pain: false };
  let s; try { s = snapshot({ subject: c.subject, day: DAY, rows: c.rows, sessions: c.sessions, consent: true }); } catch (e) { note('crash:snapshot', e.message); return { fail, shown: false }; }
  const ids = s.sessions.map(x => x.id); if (new Set(ids).size !== ids.length) note('duplicate:session', ids.length);
  const texts = [];
  // Individual engines.
  for (const k of Object.keys(fields)) {
    if (!s.rows.some(r => r.key === k)) continue;
    for (const n of [...new Set([...WINDOWS, ...LAB_WINDOWS])]) {
      let cmp; try { cmp = compare(s, k, n); } catch (e) { note('crash:compare', `${k} ${n} ${e.message}`); continue; }
      if ((cmp.delta === null) !== !!cmp.withheld) note('contradiction:withheld-vs-delta', `${k} ${n}`);
      if (cmp.withheld) texts.push(cmp.withheld);
      if (cmp.now.avg != null && cmp.now.count < cmp.needed) note('coverage:avg-below-minimum', `${k} ${n}`);
    }
    try { timeline(s, k); const b = baseline(s, k); if (b.count === 1 && b.change !== null) note('contradiction:change-from-one', k); } catch (e) { note('crash:timeline', `${k} ${e.message}`); }
    const ba = beforeAfter(s, k, shift(DAY, -60), DAY); if (ba.pct != null && !['steps', 'sleep', 'waist', 'load', 'pulse'].includes(k)) note('contradiction:pct-on-rating', k);
    if (ba.A && ba.A.day > shift(DAY, -60)) note('fabricated:future-reading', k);
  }
  const map = muscleMap(s);
  for (const m of map) { const w = MAP_WORDS[m.state]; if (!w) note('crash:map-state', m.state); texts.push(w.words); if ('recovery' in m || 'readiness' in m) note('claim:recovery', m.group); }
  const painWeek = s.sessions.some(r => r.day >= shift(DAY, -6) && r.feel === 'pain');
  const painMap = map.some(m => m.state === 'pain');
  if (painWeek !== painMap) note('safety:pain-not-on-map', painWeek);
  // Combined review.
  const act = review(s), co = coordinated(s), st = story(s);
  texts.push(act, st.headline, st.priority, ...(co ? [co.title, ...co.steps, co.uncertainty, ...co.signals.map(x => x.words)] : []));
  if (painWeek && !/^Pain/.test(act)) note('safety:pain-not-first', act);
  if (painWeek && co) note('safety:training-suggestion-over-pain', co.steps[0]);
  if (st.best && st.priority.startsWith(st.best.name)) note('contradiction:best-is-priority', st.best.name);
  const prompts = 1 + (co ? 1 : 0); if (prompts > 2) note('excess:prompts', prompts);
  for (const t of texts) if (t && BANNED.test(t)) note('words:banned', t.slice(0, 60));
  for (const t of texts) if (t && /NaN|undefined|null/.test(t)) note('words:broken', t.slice(0, 60));
  if (c.profile.injury && c.profile.goal === 'rehab a knee' && !/not your knee/.test(kneeSvg(60, { side: 'R' }))) note('claim:knee', 'label');
  month(s); environment(s); muscle(s, 'Quads'); trend(s, 'steps');
  return { fail, shown: true, prompts, pain: painWeek, coordinated: !!co, coverage: s.rows.length, sessions: s.sessions.length };
}

/** The new paths of 27 Dec 2026, on their own random stream so the clients above stay exactly as they were. Every check is
 *  counted, so a check that did not run is never counted as passed. → { fail, checks, notRun } */
export function newPaths(i, seed = SEED) {
  const r = rng((seed * 7919) ^ (i * 104729)), fail = [], notRun = []; let checks = 0;
  const is = (ok, k, x) => { checks++; if (!ok) fail.push({ k, x }); };
  const tz = pick(r, ['Asia/Dubai', 'Asia/Karachi']), noon = d => Date.parse(d + 'T08:00:00Z'), S = { food: { steps: {} }, sessions: [], readiness: [], longevity: { bloods: [] } };
  let day = shift('2026-01-01', Math.floor(r() * 365)); // any start, month ends included
  for (let d = -40; d < 330; d++) if (r() < 0.6) S.food.steps[shift(day, d)] = 2000 + Math.floor(r() * 9000);
  const goal = pick(r, SIX.GOALS).id, at = () => ({ now: noon(day), tz }), ok = SIX.start(S, { goal, own: 'my own goal', behaviour: goal === 'own' ? 'one small thing' : '', rating: 3 }, at()).ok;
  is(ok, 'six:start', goal); if (!ok) return { fail, checks, notRun: ['six'] };
  const base = JSON.stringify(SIX.plan(S).baseline), start = SIX.plan(S).start, records = JSON.stringify([S.food, S.sessions]); let done = 0, last = '';
  for (let k = 0; k < 60 && SIX.plan(S)?.state !== 'done'; k++) {
    day = shift(day, 1 + Math.floor(r() * 24)); const st = SIX.status(S, at()), x = r();
    is(st.month >= 1 && st.month <= SIX.MONTHS && st.marks.length === SIX.MONTHS, 'six:month-range', st.month);
    if (st.nextDue) is(st.nextDue > day, 'six:next-in-past', `${day} ${st.nextDue}`);
    if (st.state === 'paused') { is(st.due === null, 'six:prompt-while-paused', day); if (x < 0.6) SIX.resume(S, at()); continue; }
    if (x < 0.1) { SIX.pause(S, at()); continue; }
    if (x < 0.2) { SIX.changeGoal(S, { goal: pick(r, SIX.GOALS).id, own: 'another goal', behaviour: 'one small thing', rating: 2 }, at()); }
    if (st.due && x > 0.35) {
      const n = st.due, a = { helped: 'time', next: n === SIX.MONTHS ? 'maintain' : 'keep', rating: 4 }, saved = SIX.review(S, n, a, at());
      is(saved.ok && !saved.already, 'six:review-saved', n); const one = JSON.stringify(SIX.plan(S).reviews); SIX.review(S, n, { ...a, helped: 'small' }, at());
      is(JSON.stringify(SIX.plan(S).reviews) === one, 'six:review-twice', n); is(SIX.status(S, at()).due !== n, 'six:asked-again', n); done++; last = n;
    }
  }
  is(JSON.stringify(SIX.plan(S).baseline) === base && SIX.plan(S).start === start, 'six:baseline-moved', day);
  is(JSON.stringify([S.food, S.sessions]) === records, 'six:changed-other-records', day);
  if (!done) notRun.push('six:review'); // nobody reviewed in this journey: those checks did not run
  // Two draws on one day, then one is removed by its ID.
  const when = noon('2026-06-10'), mk = (id, value, unit, rid, h) => ({ ...readResult({ id, value, unit, at: when, now: noon('2026-12-01') }).entry, via: 'report', resultId: rid, draw: 'd' + h, drawTime: h });
  S.longevity.bloods = [mk('alt', 15 + Math.floor(r() * 60), 'U/L', 'A', '08:00'), mk('alt', 15 + Math.floor(r() * 60), 'U/L', 'B', '18:00'), mk('hba1c', Math.round((4.8 + r() * 3) * 10) / 10, '%', 'C', '08:00')];
  const o = { now: noon('2026-12-01') }, alt = () => organResults('liver', S, o).tests.find(t => t.id === 'alt');
  is(alt()?.points.length === 2 && alt().direction === null, 'organ:same-day-draws', i); is(savedCount(S, o) === 3, 'organ:counted-twice', savedCount(S, o));
  const gone = r() < 0.5 ? 'A' : 'B'; removeResult(S.longevity.bloods, gone, o.now);
  is(alt()?.points.length === 1 && alt().points[0].resultId !== gone && savedCount(S, o) === 2, 'organ:wrong-one-removed', gone);
  is(!/score|percent|healthy|risk/i.test(JSON.stringify(ORGANS.map(g => organResults(g.id, S, o)))), 'organ:claim', i);
  is(importState().enabled === false && specialistGate({ name: pick(r, ['report.pdf', 'dna.vcf', 'results.txt']) }).accept === false && WEIGHT_IN_SCORES === 0, 'specialist:open', i);
  SIX.remove(S); is(!SIX.plan(S), 'six:left-behind', i);
  return { fail, checks, notRun };
}

// Toy outcome model (explicit assumptions; SIMULATED, not observed): weekly chance of stopping =
// 2% + 6% × (1 - adherence) + 3% if pain logged + 2% per extra prompt beyond one; a cancelled client stops at cancelAt;
// a returning client counts as returned. "Goal progress" is not simulated at all: synthetic goal attainment would mean
// nothing. Used only to compare variants of the review, never reported as retention.
function simulate(c, j, r) {
  if (c.profile.cancelAt != null) return { stopped: true, reason: c.profile.returnAt != null ? 'cancelled, then returned' : 'cancelled (scripted)' };
  const weekly = 0.02 + 0.06 * (1 - c.profile.adherence) + (j.pain ? 0.03 : 0) + 0.02 * Math.max(0, (j.prompts || 1) - 1);
  for (let w = 0; w < 12; w++) if (r() < weekly) return { stopped: true, reason: j.pain ? 'pain or injury' : c.profile.adherence < 0.35 ? 'low adherence' : (j.prompts || 1) > 1 ? 'too many prompts' : 'other' };
  return { stopped: false, reason: null };
}

export function run(n = N, seed = SEED) {
  const t0 = Date.now(), tally = {}, reasons = {}, by = { women: 0, men: 0, under18: 0 }, counts = { shown: 0, pain: 0, coordinated: 0, stopped: 0 };
  const examples = {}, paths = { journeys: 0, checks: 0, failures: 0, notRun: {}, failingClients: [] };
  for (let i = 0; i < n; i++) {
    const c = client(i, seed), j = journey(c), r = rng(seed ^ (i * 2654435761));
    c.profile.woman ? by.women++ : by.men++; if (c.profile.age < 18) by.under18++;
    const np = newPaths(i, seed); paths.journeys++; paths.checks += np.checks; paths.failures += np.fail.length; for (const k of np.notRun) paths.notRun[k] = (paths.notRun[k] || 0) + 1;
    if (np.fail.length && paths.failingClients.length < 20) paths.failingClients.push({ client: i, seed, fail: np.fail.slice(0, 3) }); j.fail.push(...np.fail);
    for (const f of j.fail) { tally[f.k] = (tally[f.k] || 0) + 1; examples[f.k] ||= { client: i, detail: f.x }; }
    if (j.shown) { counts.shown++; if (j.pain) counts.pain++; if (j.coordinated) counts.coordinated++; const o = simulate(c, j, r); if (o.stopped) { counts.stopped++; reasons[o.reason] = (reasons[o.reason] || 0) + 1; } }
  }
  const failures = Object.values(tally).reduce((a, b) => a + b, 0);
  return { n, seed, day: DAY, seconds: (Date.now() - t0) / 1000, population: by, counts, failures, byInvariant: tally, examples, newPaths: { ...paths, excluded: { under18: by.under18 } },
    simulated: { label: 'SIMULATED under the toy model in tools/twin-journeys.mjs; not observed retention or goal attainment', stoppedWithin12Weeks: counts.stopped, reasons } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = run();
  if (OUT) writeFileSync(OUT, JSON.stringify(res, null, 2));
  console.log(JSON.stringify({ ...res, examples: undefined }, null, 2));
  console.log(res.failures ? `twin-journeys: ${res.failures} invariant failures in ${res.n} clients` : `twin-journeys: ${res.n} clients, 0 invariant failures (${res.seconds}s)`);
  process.exit(res.failures ? 1 : 0);
}
