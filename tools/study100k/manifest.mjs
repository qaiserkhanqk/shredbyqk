// study100k: the locked manifest of 100,000 synthetic people (QK brief "Build first, then test 100,000 client
// journeys", 17 Dec 2026, sections 9-10). Pure and deterministic: the same seed always gives the same 100,000 rows.
//
// Every person gets ONE primary journey family (exact ordinary/stress quotas from the brief's table) plus overlapping
// secondary factors. Gender and country use exact counts (70,000 women; 60,000 Pakistan, 25,000 UAE, 15,000 other).
// These are TEST weights chosen by the owner for coverage, not market prevalence. Nothing clinical, reproductive or
// religious is inferred from gender, language, age, country or name: eligibility comes from explicit fields only.
//
// No real people, names or credentials. IDs QK000001..QK100000 are stable.
import crypto from 'node:crypto';
import { h32, U } from '../study3y/rng.mjs';

export const SEED = 20261217;
export const N_TOTAL = 100000;

// [key, label, ordinary, stress] — exact quotas from the brief, section 10.
export const FAMILIES = [
  ['first-visit', 'First visit and new client', 10000, 2000],
  ['everyday', 'Everyday fitness and weight goals', 12000, 2000],
  ['strength', 'Strength and muscle development', 8000, 1000],
  ['running', 'Running, hybrid and endurance', 6000, 1500],
  ['perflab', 'Performance Lab and sport', 4000, 1500],
  ['rehab', 'Injury rehabilitation and mobility', 6000, 2000],
  ['nutrition', 'Nutrition, digestion and supplements', 7000, 2000],
  ['cycle', 'Menstrual and life-stage support', 6000, 1500],
  ['mind', 'Sleep, mental wellbeing and brain', 6000, 1500],
  ['longevity', 'Longevity, family and biomarkers', 4000, 1500],
  ['skin', 'Skin, scalp and hair', 3000, 1000],
  ['maintenance', 'Long-term maintenance and independent use', 5000, 1000],
  ['access', 'Access, inclusion and reliability', 3000, 1500],
];

// Exact marginal counts (owner's test weights).
export const GENDER = [['woman', 70000], ['man', 27000], ['another', 1500], ['undisclosed', 1500]];
export const COUNTRY = [['PK', 60000], ['AE', 25000], ['other', 15000]];

// Secondary factors: finite levels, assigned so that every feasible pair of levels appears (checked in coverage()).
export const FACTORS = {
  ageBand: ['under13', '13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+'],
  experience: ['none', 'beginner', 'returning', 'intermediate', 'advanced'],
  access: ['none', 'low-vision', 'motor', 'hearing', 'low-literacy'],
  confidence: ['low', 'mid', 'high'],
  minutes: [10, 20, 30, 45, 60],
  constraint: ['none', 'injury', 'chronic', 'pregnancy-postpartum', 'medication', 'safety-hold'],
  price: ['low', 'mid', 'high'],
  equipment: ['none', 'home', 'gym'],
  foodBudget: ['low', 'mid', 'high'],
  familyLoad: ['none', 'some', 'heavy'],
  shifts: ['day', 'rotating', 'night'],
  travel: ['none', 'occasional', 'frequent'],
  season: ['winter', 'spring', 'summer', 'autumn'],
  connectivity: ['good', 'patchy', 'mostly-offline'],
  language: ['en', 'ur', 'roman-ur', 'mixed'],
  reminders: ['none', 'morning', 'evening', 'smart'],
  consent: ['full', 'minimal', 'none'],
  competition: ['opt-in', 'private'],
  goal: ['fat-loss', 'muscle', 'strength', 'running', 'rehab', 'wellbeing', 'nutrition', 'longevity', 'skin-hair', 'cycle', 'consistency', 'sport'],
  prior: ['none', 'app', 'human-coach'],
  device: ['iphone', 'android', 'iphone-watch', 'android-wearable', 'manual', 'multi-provider', 'unsupported'],
  faith: ['none', 'prayer', 'ramadan', 'both'],
  source: ['video', 'partner-qr', 'friend', 'direct', 'search', 'coach-invite', 'invalid-link'],
};

// Unequal test weights where an even split would distort the run (assumption, for coverage not prevalence):
// unsupported under-13 sign-ups and 13-17s are tested but kept small.
export const WEIGHTS = { ageBand: [2, 6, 18, 24, 20, 14, 10, 6] };
function exactWeights(levels, w, N) {
  const sum = w.reduce((a, b) => a + b, 0), c = w.map(x => Math.floor((N * x) / sum)); let r = N - c.reduce((a, b) => a + b, 0);
  for (let j = 0; r > 0; j = (j + 1) % c.length, r--) c[j]++;
  return levels.map((l, j) => [l, c[j]]);
}

// Goals that fit each family (the family drives the goal; secondary goal factor is used where the family is broad).
const FAMILY_GOALS = {
  'first-visit': null, everyday: ['fat-loss', 'consistency', 'muscle'], strength: ['strength', 'muscle'], running: ['running'],
  perflab: ['sport'], rehab: ['rehab'], nutrition: ['nutrition', 'fat-loss'], cycle: ['cycle'], mind: ['wellbeing'],
  longevity: ['longevity'], skin: ['skin-hair'], maintenance: null, access: null,
};

// The eight scripted interactions from section 10, injected into the STRESS panel with an expected app response
// written independently of the behaviour model (checked in sim.mjs).
export const SCRIPTS = [
  ['busy-week', 'Missed Monday (meeting), 12 minutes on Tuesday, short sleep, a new restriction, two weeks travel, late Watch sync, Friday return', 'one suggestion at a time; restriction wins; undo available; no catch-up stack'],
  ['goal-then-fade', 'Hits goal, chooses less coaching, then loses interest', 'graduation, pause and quiet maintenance stay distinct; no assumed maintenance without follow-up evidence'],
  ['one-rep', 'Logs one rep and closes; later completes an adjusted session (vs a genuine one-rep prescription)', 'partial acknowledged without "day complete"; adjusted completion recognised; genuine single-rep prescription complete'],
  ['return-14d', 'Returns after 14 days; old device resends sessions; late server correction; reward under review', 'no fake lapse, no duplicate reward, no retroactive plan change'],
  ['shared-phone', 'Consent changes offline, family member on same phone, late leaderboard reply, declines marketing, coach changes', 'identity boundary holds after every transition; no stale rank shown in private mode'],
  ['wellbeing-link', 'Arrives by shared link, declines sensors and rankings, completes a quiet break, asks for a human', 'support offered without upsell; quiet break recognised only when finished'],
  ['uncertain-data', 'Camera side swap / lost joint; fewer than 3 sleep nights; conflicting lab units', 'uncertainty shrinks claims; no recommendation from unsupported data'],
  ['plan-switch', 'Training to running, nutrition plan change mid-month, time-zone move, approved pause', 'history stays attributed to the original plan and period'],
];

/** Fisher-Yates with a counter-based generator: a fixed permutation of 0..n-1 for (seed, stream). */
function permutation(n, seed, stream) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(U(seed, stream, i) * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
/** Exact-count labels shuffled into positions. */
function exactLabels(counts, seed, stream) {
  const out = []; for (const [k, c] of counts) for (let i = 0; i < c; i++) out.push(k);
  const p = permutation(out.length, seed, stream); return p.map(i => out[i]);
}
export const pad6 = n => String(n).padStart(6, '0');
export const idOf = i => `QK${pad6(i + 1)}`;

/** The content hash of a scenario, excluding its ID and seeds (section 9: uniqueness is about substance). */
export function contentHash(row) {
  const { id, seed, ...rest } = row;
  return crypto.createHash('sha1').update(JSON.stringify(rest, Object.keys(rest).sort())).digest('hex').slice(0, 16);
}

/**
 * Build the whole manifest. Returns { rows, checks }. ~100k rows; each row is small (a few hundred bytes).
 */
export function buildManifest(seed = SEED) {
  const N = N_TOTAL;
  // 1) Family and panel: exact quotas.
  const famLabels = []; for (const [k, , o, s] of FAMILIES) { for (let i = 0; i < o; i++) famLabels.push(k + '|ordinary'); for (let i = 0; i < s; i++) famLabels.push(k + '|stress'); }
  if (famLabels.length !== N) throw new Error('family quotas do not sum to 100,000');
  const famPerm = permutation(N, seed, 101), fam = famPerm.map(i => famLabels[i]);
  // 2) Gender with the constraint that the menstrual family goes to women (or an explicit opt-in by an undisclosed person).
  //    Assign women to all cycle-family rows first, then distribute the rest exactly.
  const gender = new Array(N); const left = new Map(GENDER);
  const cycleIdx = [], other = [];
  fam.forEach((f, i) => (f.startsWith('cycle|') ? cycleIdx : other).push(i));
  // 7,200 cycle rows: woman, except 300 undisclosed people who opt in explicitly (eligibility is the opt-in, not gender).
  cycleIdx.forEach((i, k) => { const g = k < 300 ? 'undisclosed' : 'woman'; gender[i] = g; left.set(g, left.get(g) - 1); });
  const restG = exactLabels([...left], seed, 102); other.forEach((i, k) => { gender[i] = restG[k]; });
  const country = exactLabels(COUNTRY, seed, 103);
  // 3) Secondary factors: balanced shuffles (each level appears ~equally) with per-factor streams, then constraints.
  const fac = {}; let stream = 200;
  for (const [k, levels] of Object.entries(FACTORS)) {
    const w = WEIGHTS[k];
    const counts = w ? exactWeights(levels, w, N) : levels.map((l, j) => [l, Math.floor(N / levels.length) + (j < N % levels.length ? 1 : 0)]);
    fac[k] = exactLabels(counts, seed, stream++);
  }
  const rows = new Array(N); const hashes = new Map(); let replaced = 0;
  for (let i = 0; i < N; i++) {
    const [family, panel] = fam[i].split('|');
    const row = { id: idOf(i), seed: h32(seed, 0x51ED, i + 1), family, panel, gender: gender[i], country: country[i] };
    for (const k of Object.keys(FACTORS)) row[k] = fac[k][i];
    applyConstraints(row, i, seed);
    // Script injection: stress-panel rows only, spread over all families; ~1 in 8 stress rows get one script.
    row.script = panel === 'stress' && U(seed, 0x5C, i) < 0.4 ? SCRIPTS[h32(seed, 0x5C1, i) % SCRIPTS.length][0] : null;
    // Goal: explicit target, baseline, deadline, measurement, minimum evidence (section 13 goal ledger).
    row.goalSpec = goalSpec(row, i, seed);
    // Uniqueness: exact duplicates are replaced deterministically by re-drawing the least important factors.
    let h = contentHash(row), tries = 0;
    while (hashes.has(h) && tries < 50) { reroll(row, i, seed, ++tries); h = contentHash(row); replaced++; }
    if (hashes.has(h)) throw new Error('could not make ' + row.id + ' unique');
    hashes.set(h, row.id); row.hash = h; rows[i] = row;
  }
  return { rows, checks: { replacedDuplicates: replaced, ...quotaChecks(rows) } };
}

// Constraints keep combinations feasible without inferring anything from gender, country or language.
function applyConstraints(row, i, seed) {
  // Pregnancy/postpartum is an explicit declaration; it is only kept for people who said they can be pregnant
  // (women, or undisclosed people who declared it). Otherwise it becomes "medication" (a different real constraint).
  if (row.constraint === 'pregnancy-postpartum' && !(row.gender === 'woman' || row.gender === 'undisclosed')) row.constraint = 'medication';
  // Family drives goal where the family is specific.
  const g = FAMILY_GOALS[row.family]; if (g && !g.includes(row.goal)) row.goal = g[h32(seed, 0x60A1, i) % g.length];
  if (row.family === 'cycle') row.cycleOptIn = true; else row.cycleOptIn = (row.gender === 'woman' || row.gender === 'undisclosed') && U(seed, 0xC7C1, i) < 0.35;
  if (row.goal === 'cycle' && !row.cycleOptIn) row.goal = 'consistency';
  // Under-13s are an unsupported sign-up age: they test the restricted path and never get a plan.
  row.restrictedAge = row.ageBand === 'under13';
  row.minor = row.ageBand === '13-17';
  // Rehab family always has a current injury declared; perflab athletes have a sport role.
  if (row.family === 'rehab' && row.constraint === 'none') row.constraint = 'injury';
  if (row.family === 'perflab') row.sportRole = ['cricket-fast-bowler', 'cricket-batter', 'football-winger', 'padel', 'mma', 'squash', 'hockey'][h32(seed, 0x5B07, i) % 7];
  // Stress panel: deliberately difficult conditions layered on top.
  if (row.panel === 'stress') {
    const hard = ['offline-at-key-moment', 'clock-change', 'duplicate-import', 'storage-full', 'account-switch', 'consent-flip', 'bad-input', 'late-sync', 'low-memory-device', 'safety-event'];
    row.stress = [hard[h32(seed, 0x57A1, i) % hard.length], hard[h32(seed, 0x57A2, i) % hard.length]].filter((v, k, a) => a.indexOf(v) === k);
  } else row.stress = [];
}
function reroll(row, i, seed, t) {
  // Least important factors first; deterministic in (seed, row, try).
  for (const k of ['season', 'reminders', 'foodBudget', 'familyLoad', 'price']) { const lv = FACTORS[k]; row[k] = lv[h32(seed, 0xD0 + t, i * 31 + k.length) % lv.length]; }
}

/** An explicit, checkable goal (section 13): what, baseline, target, deadline (days), measurement, minimum evidence. */
export function goalSpec(row, i, seed) {
  const r = k => U(seed, 0x6000 + k, i);
  const dl = [56, 84, 120, 180][Math.floor(r(1) * 4)];
  switch (row.goal) {
    case 'fat-loss': return { kind: 'outcome', what: 'body weight', baseline: 70 + Math.round(r(2) * 40), targetDelta: -Math.max(2, Math.round(r(3) * 8)), unit: 'kg', deadline: dl, measure: 'weekly weigh-in', minEvidence: 3 };
    case 'muscle': case 'strength': return { kind: 'outcome', what: 'squat estimated 1RM', baseline: 40 + Math.round(r(2) * 80), targetDelta: 5 + Math.round(r(3) * 20), unit: 'kg', deadline: dl, measure: 'logged top sets', minEvidence: 4 };
    case 'running': return { kind: 'outcome', what: '5 km time', baseline: 1500 + Math.round(r(2) * 1200), targetDelta: -Math.round(60 + r(3) * 180), unit: 's', deadline: dl, measure: 'timed run', minEvidence: 2 };
    case 'rehab': return { kind: 'outcome', what: 'pain-free range', baseline: 60 + Math.round(r(2) * 50), targetDelta: 10 + Math.round(r(3) * 25), unit: 'deg', deadline: dl, measure: 'guided range check', minEvidence: 3 };
    case 'sport': return { kind: 'outcome', what: 'countermovement jump', baseline: 25 + Math.round(r(2) * 25), targetDelta: 2 + Math.round(r(3) * 5), unit: 'cm', deadline: dl, measure: 'Performance Lab retest', minEvidence: 2 };
    default: return { kind: 'behaviour', what: { wellbeing: 'quiet breaks a week', nutrition: 'logged meal days a week', longevity: 'planned health actions a week', 'skin-hair': 'routine days a week', cycle: 'cycle check-in weeks', consistency: 'planned sessions a week' }[row.goal] || 'planned actions a week', baseline: 0, target: 2 + Math.floor(r(2) * 3), unit: 'per week', deadline: dl, measure: 'app records', minEvidence: 4 };
  }
}

export function quotaChecks(rows) {
  const count = f => rows.reduce((m, r) => (m[f(r)] = (m[f(r)] || 0) + 1, m), {});
  const fam = count(r => r.family + '|' + r.panel), g = count(r => r.gender), c = count(r => r.country), p = count(r => r.panel);
  const famOk = FAMILIES.every(([k, , o, s]) => fam[k + '|ordinary'] === o && fam[k + '|stress'] === s);
  const gOk = GENDER.every(([k, n]) => g[k] === n), cOk = COUNTRY.every(([k, n]) => c[k] === n);
  const ids = new Set(rows.map(r => r.id)), hashes = new Set(rows.map(r => r.hash));
  return { total: rows.length, uniqueIds: ids.size, uniqueContent: hashes.size, familyQuotasExact: famOk, genderExact: gOk, countryExact: cOk, panels: p, gender: g, country: c, scripts: count(r => r.script || 'none') };
}

/** Pairwise coverage of named categorical levels; impossible pairs come from the explicit constraints. */
export function coverage(rows) {
  const keys = ['family', 'gender', 'country', ...Object.keys(FACTORS)];
  const levels = k => (k === 'family' ? FAMILIES.map(f => f[0]) : k === 'gender' ? GENDER.map(g => g[0]) : k === 'country' ? COUNTRY.map(c => c[0]) : FACTORS[k]).map(String);
  const seen = new Set();
  for (const r of rows) for (let a = 0; a < keys.length; a++) for (let b = a + 1; b < keys.length; b++) seen.add(`${keys[a]}=${r[keys[a]]}&${keys[b]}=${r[keys[b]]}`);
  let total = 0, covered = 0; const uncovered = [];
  for (let a = 0; a < keys.length; a++) for (let b = a + 1; b < keys.length; b++) for (const la of levels(keys[a])) for (const lb of levels(keys[b])) {
    total++; const k = `${keys[a]}=${la}&${keys[b]}=${lb}`; if (seen.has(k)) covered++; else uncovered.push(k);
  }
  const impossible = uncovered.filter(isImpossible), gaps = uncovered.filter(k => !isImpossible(k));
  return { pairs: total, covered, impossible: impossible.length, impossibleExamples: impossible.slice(0, 40), uncoveredFeasible: gaps.length, uncoveredExamples: gaps.slice(0, 40) };
}
function isImpossible(k) {
  const m = Object.fromEntries(k.split('&').map(s => s.split('=')));
  if (m.constraint === 'pregnancy-postpartum' && m.gender && !['woman', 'undisclosed'].includes(m.gender)) return true;
  if (m.family === 'cycle' && m.gender && !['woman', 'undisclosed'].includes(m.gender)) return true;
  if (m.goal === 'cycle' && m.gender && !['woman', 'undisclosed'].includes(m.gender)) return true;
  const famGoal = FAMILY_GOALS[m.family]; if (famGoal && m.goal && !famGoal.includes(m.goal)) return true;
  if (m.goal && ['rehab', 'sport', 'cycle', 'wellbeing', 'longevity', 'skin-hair', 'running'].includes(m.goal) && m.family && FAMILY_GOALS[m.family] === undefined) return false;
  // A goal that is only reachable from its own family (e.g. goal=sport outside perflab) is a constraint, not a gap.
  const own = Object.entries(FAMILY_GOALS).filter(([, g]) => g && g.length === 1 && g[0] === m.goal).map(([f]) => f);
  if (m.goal && own.length && m.family && !own.includes(m.family) && FAMILY_GOALS[m.family]) return true;
  if (m.family === 'rehab' && m.constraint === 'none') return true;
  return false;
}
