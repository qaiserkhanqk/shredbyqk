// Performance Lab personalisation: what to TEST for a sport and role, and what to TRAIN from what was measured.
// (Movement brief, 15 Dec 2026, part A.)
//
// Two separate questions, kept apart on purpose:
//   1. assessmentLayers(): the sport and role decide what we investigate (foundations every athlete does, then the
//      sport's and the role's demands, then follow-ups held back by restrictions or the return-to-play ladder).
//   2. priorities(): only the person's own measured results decide what is developed. A role never creates a deficit;
//      missing or poor-quality evidence is never "developed", it is tested first; strengths are maintained; and power
//      hitters get no automatic extra trunk volume.
//
// Data comes from the existing registries (js/sportdepth.js DEPTH and js/athletes.js SPORTS), enumerated at run time,
// never hand-listed here. Roles are keyed `${sport}:${role}` because role ids repeat across sports (football:gk,
// hockey:gk). A sport that is not in the registry gets the foundations only, with unsupported: true: demands are never
// borrowed from another sport.
//
// Pure: no DOM, no storage, no clock. Every threshold here is labelled [J] (our judgement) or convention.
// Wording: coaching and screening language only.
import { DEPTH, DIRECTIONS, rtpOpen } from './sportdepth.js';
import { SPORTS } from './athletes.js';

export const RULE_VERSION = 'sport-priority-1';

/**
 * A measured gap (person's result short of their own reference, in %) at or above this produces Develop.
 * [J] reuses the 10% gap the app already uses for a meaningful left/right difference (sportdepth.js slHop "under 10%";
 * perflab-rules.js asymmetry rules pct: 10). Not a validated cut-off for every quality.
 */
export const GAP_DEVELOP_PCT = 10;
/** Most qualities developed at once in one block. [J] keeps a block focused; the rest are maintained or watched. */
export const MAX_DEVELOP = 2;
/** A role "asks for" a movement direction when its need is at the top of the 0–3 scale in sportdepth.js. [J] */
export const ROLE_ASK_MIN = 3;
/** A test is a foundation when at least this share of the active registered sports use it. [J] */
export const FOUNDATION_SHARE = 0.5;

/**
 * Qualities the field tests measure. Classification of tests (not of sports or roles), so it does not need to change
 * when a sport or role is added. A test id not listed here is treated as its own quality.
 */
export const QUALITIES = Object.freeze({
  accel: { name: 'acceleration', dir: 'linear', tests: ['sprint10'] },
  topSpeed: { name: 'top speed', dir: 'linear', tests: ['fly10'] },
  aerobic: { name: 'aerobic running speed', dir: null, tests: ['mas2k'] },
  cod: { name: 'change of direction', dir: 'cod', tests: ['s505', 'codDeficit', 'runTwo'] },
  lateral: { name: 'side-to-side movement', dir: 'lateral', tests: [] },
  lowerPower: { name: 'lower-body power', dir: 'vertical', tests: ['cmj'] },
  singleLeg: { name: 'single-leg power and left/right balance', dir: 'vertical', tests: ['slHop'] },
  reactive: { name: 'springy ankles (quick ground contacts)', dir: 'vertical', tests: ['hops'] },
  repeatEffort: { name: 'repeat-effort fitness', dir: null, tests: ['yoyo'] },
  trunk: { name: 'trunk endurance', dir: null, tests: ['sidePlank'] },
  upperPush: { name: 'upper-body pushing endurance', dir: null, tests: ['pushups'] },
  grip: { name: 'grip', dir: null, tests: ['deadHang'] },
  hamstring: { name: 'hamstring strength', dir: null, tests: ['nordic'] },
  groin: { name: 'groin strength', dir: null, tests: ['copenhagen'] },
  rotation: { name: 'rotational power', dir: null, tests: [] },
});

/**
 * Which quality a programme exercise (js/athletes.js role picks) trains. Used only to say what a role's programme
 * leans on, so the matching test is explained ("the Grappler programme trains grip"). [J] classification.
 */
const EXERCISE_QUALITY = Object.freeze({
  jumpSquat: 'lowerPower', trapBarJump: 'lowerPower', yFrontBoxJump: 'lowerPower', hyroxSledPush: 'lowerPower',
  yLateralBound: 'lateral', skaterBounds: 'lateral', lateralLunge: 'lateral', cossack: 'lateral',
  pogoJumps: 'reactive', calfRaise: 'reactive', singleCalf: 'reactive', seatedCalf: 'reactive', dropStick: 'reactive',
  mbShotPut: 'rotation', landminePunch: 'rotation', cableChop: 'rotation', landmineRotation: 'rotation', woodChop: 'rotation', yMedicineBallScoopThrow: 'rotation',
  pallof: 'trunk', sidePlank: 'trunk', suitcaseCarry: 'trunk', backExtHold: 'trunk', backExt: 'trunk', deadBug: 'trunk',
  towelPullUp: 'grip', pullUp: 'grip', farmerCarry: 'grip', platePinch: 'grip', chinUp: 'grip',
  yPlyoPushUp: 'upperPush', landminePress: 'upperPush',
  nordic: 'hamstring', rdl: 'hamstring', singleLegRdl: 'hamstring',
  copenhagen: 'groin',
  bulgarian: 'singleLeg', stepUp: 'singleLeg', reverseLunge: 'singleLeg',
  runSprints: 'accel', turn505: 'cod', runIntervals: 'repeatEffort', bikeIntervals: 'repeatEffort',
});

const TEST_QUALITY = Object.freeze(Object.fromEntries(Object.entries(QUALITIES).flatMap(([q, v]) => v.tests.map(t => [t, q]))));
export const qualityOfTest = id => TEST_QUALITY[id] || id;
export const qualityName = q => QUALITIES[q]?.name || q;

/**
 * Martial-arts profiles asked for in the brief that the registry does not have. Listed so they show up as missing,
 * never active: each needs a reviewed sport profile (directions, tests, programme) before it can be offered.
 */
export const PENDING_SPORTS = Object.freeze([
  { id: 'wrestling', name: 'Wrestling' },
  { id: 'bjj', name: 'Brazilian jiu-jitsu' },
  { id: 'taekwondo', name: 'Taekwondo' },
  { id: 'muayThai', name: 'Muay Thai' },
].map(s => Object.freeze({ ...s, active: false, status: 'reviewed-pending', roles: [] })));

const DEFAULT_SOURCE = { depth: DEPTH, sports: SPORTS, pending: PENDING_SPORTS };
const src = s => ({ ...DEFAULT_SOURCE, ...(s || {}) });
const uniq = a => [...new Set(a)];

/* ---------- Registry ---------- */

/**
 * Every sport and role, read from the existing data. Pass { depth, sports } to inject another registry (tests add a
 * new fake sport this way). Returns { sports: [...], roles: { 'sport:role': {...} } }.
 */
export function registry(source) {
  const { depth, sports, pending } = src(source);
  const ids = uniq([...Object.keys(depth || {}), ...(sports || []).map(s => s.id)]);
  const out = { sports: [], roles: {} };
  for (const id of ids) {
    const d = depth?.[id] || null, a = (sports || []).find(s => s.id === id) || null;
    const roleIds = uniq([...Object.keys(d?.roles || {}), ...(a?.roles || []).map(r => r.id)]);
    const roles = roleIds.map(rid => {
      const ar = a?.roles?.find(r => r.id === rid) || null;
      const picks = ar ? ['power', 'strength', 'trunk', 'protect'].flatMap(k => ar[k] || []).concat(ar.condition ? [ar.condition] : []) : [];
      const entry = {
        key: `${id}:${rid}`, sport: id, id: rid, name: ar?.name || rid,
        directions: { ...(d?.directions || {}), ...(d?.roles?.[rid] || {}) }, picks,
        inDepth: !!d?.roles?.[rid], inAthletes: !!ar, active: true,
      };
      out.roles[entry.key] = entry;
      return entry;
    });
    out.sports.push({ id, name: a?.name || id, active: !!d, tests: (d?.tests || []).map(t => t.id), roles, inDepth: !!d, inAthletes: !!a, ...(d ? {} : { note: 'No sport-depth profile, so no sport tests.' }) });
  }
  for (const p of pending || []) if (!ids.includes(p.id)) out.sports.push({ ...p, tests: [], inDepth: false, inAthletes: false });
  return out;
}

/** Tests shared by at least FOUNDATION_SHARE of the active sports, as plain test descriptions (no sport-specific reference values). */
export function foundations(source) {
  const reg = registry(source), active = reg.sports.filter(s => s.active);
  const { depth } = src(source);
  const count = {};
  for (const s of active) for (const t of s.tests) count[t] = (count[t] || 0) + 1;
  const ids = Object.keys(count).filter(t => count[t] >= Math.ceil(active.length * FOUNDATION_SHARE));
  return ids.map(id => {
    const first = active.map(s => depth[s.id].tests.find(t => t.id === id)).find(Boolean);
    return { id, name: first?.name || id, unit: first?.unit || '', quality: qualityOfTest(id) };
  });
}

/* ---------- What to test ---------- */

const restrictedIds = restrictions => new Set((restrictions || []).flatMap(r => (typeof r === 'string' ? [r] : r && r.active !== false ? r.blocks || [] : [])));

/** Why a role asks for a quality: { by: 'direction', dir } or { by: 'programme', exercise }. */
function roleAsks(role) {
  const asks = {};
  for (const [q, v] of Object.entries(QUALITIES)) if (v.dir && (role.directions[v.dir] || 0) >= ROLE_ASK_MIN) asks[q] = { by: 'direction', dir: v.dir };
  for (const ex of role.picks) { const q = EXERCISE_QUALITY[ex]; if (q && !asks[q]) asks[q] = { by: 'programme', exercise: ex }; }
  return asks;
}

/**
 * The test layers for one athlete.
 * input: { sport, roles: [roleId…], dominantSide: 'L'|'R'|null, season: 'off'|'pre'|'in'|'peak'|'rtp'|{ phase, week },
 *          restrictions: [testOrQualityId | { blocks: [...], active }], goals: [qualityId…] }
 * Returns { sport, supported, unsupported?, roles: [key…], foundations, demands, followUps, notes, dominantSide }.
 */
export function assessmentLayers(input = {}, source) {
  const { sport, roles = [], dominantSide = null, season = null, restrictions = [], goals = [] } = input;
  const reg = registry(source), sp = reg.sports.find(s => s.id === sport);
  const { depth } = src(source);
  const notes = [], followUps = [];
  const blocked = restrictedIds(restrictions);
  const phase = typeof season === 'string' ? season : season?.phase || null;
  const open = phase === 'rtp' ? rtpOpen(typeof season === 'object' && season?.week ? season.week : 1) : null;
  const known = (sp?.roles || []).filter(r => roles.includes(r.id));
  const unknown = roles.filter(r => !known.some(k => k.id === r));
  if (!roles.length || unknown.length || !known.length) notes.push('role not set');
  if (unknown.length) notes.push(`Not a ${sp?.name || sport} role here: ${unknown.join(', ')}. Sport-level tests only for that.`);
  const asks = known.map(r => ({ role: r, asks: roleAsks(r) }));
  const askedBy = q => asks.filter(x => x.asks[q]).map(x => ({ key: x.role.key, name: x.role.name, ...x.asks[q] }));

  const hold = (t, reason, note) => { followUps.push({ test: t.id, name: t.name, quality: t.quality, reason, note }); return false; };
  const keep = t => {
    if (blocked.has(t.id) || blocked.has(t.quality)) return hold(t, 'restricted', 'Held back by an active restriction until it is lifted.');
    const dir = QUALITIES[t.quality]?.dir;
    if (open && dir && !open.includes(dir)) return hold(t, 'return-to-play', 'Opens when your return-to-play step allows this kind of movement.');
    return true;
  };
  const tag = t => ({ ...t, askedBy: askedBy(t.quality), ...(goals.includes(t.quality) ? { goal: true } : {}) });

  const base = foundations(source).map(tag);
  if (!sp || !sp.active) {
    const out = { sport, supported: false, unsupported: true, roles: [], foundations: base.filter(keep).map(t => ({ ...t, askedBy: [] })), demands: [], followUps, notes: [...notes.filter(n => n === 'role not set'), sp ? `${sp.name} is not reviewed yet, so only the common tests apply.` : 'This sport is not in the app yet, so only the common tests apply.'], dominantSide };
    return out;
  }
  const fIds = new Set(base.map(t => t.id));
  const own = depth[sport].tests;
  const withRef = t => { const o = own.find(x => x.id === t.id); return o ? { ...t, ref: o.ref, src: o.src } : t; };
  const demands = own.filter(t => !fIds.has(t.id)).map(t => tag({ id: t.id, name: t.name, unit: t.unit, quality: qualityOfTest(t.id), ref: t.ref, src: t.src }));
  // Qualities a role asks for that this sport has no field test for: watched by the coach, never invented as a test.
  for (const x of asks) for (const q of Object.keys(x.asks)) {
    const tested = [...base, ...demands].some(t => t.quality === q);
    if (!tested && !followUps.some(f => f.quality === q && f.reason === 'no-test')) followUps.push({ test: null, quality: q, name: qualityName(q), reason: 'no-test', askedBy: askedBy(q), note: `No ${sp.name} field test for ${qualityName(q)} yet: coach observation only.` });
  }
  if (dominantSide === 'L' || dominantSide === 'R') {
    for (const t of [...base, ...demands].filter(t => t.quality === 'singleLeg')) followUps.push({ test: t.id, name: t.name, quality: t.quality, reason: 'both-sides', note: `Test both legs. Your dominant side is recorded as ${dominantSide === 'L' ? 'left' : 'right'}.` });
  }
  return {
    sport, supported: true, roles: known.map(r => r.key),
    foundations: base.filter(keep).map(withRef), demands: demands.filter(keep), followUps, notes, dominantSide,
  };
}

/* ---------- What to develop ---------- */

const EXPOSURE = { low: 0, medium: 1, high: 2 };
const expo = v => (typeof v === 'number' ? v : EXPOSURE[v] ?? 1);

/**
 * Per relevant quality: Develop | Maintain | Monitor | Deprioritize, with a rationale.
 * measured: { [quality]: { value, baseline, gapPct: number|null, validity: 'ok'|'low'|'missing', recentExposure } }
 *   gapPct = how far short of the person's own reference, in % (0 or less = at or above it).
 * budget: { maxDevelop } (default MAX_DEVELOP).
 * Relevance is sport-wide (every test of the sport and every quality any of its roles asks for), so changing role
 * never adds or removes a deficit: roles only break ties between equal gaps.
 */
export function priorities({ sport, roles = [], measured = {}, budget = {} } = {}, source) {
  const reg = registry(source), sp = reg.sports.find(s => s.id === sport);
  const layers = assessmentLayers({ sport, roles }, source);
  const relevant = new Set([...layers.foundations, ...layers.demands, ...layers.followUps].map(t => t.quality));
  if (sp?.active) for (const r of sp.roles) for (const q of Object.keys(roleAsks(r))) relevant.add(q);
  const chosen = (sp?.roles || []).filter(r => roles.includes(r.id));
  const need = q => Math.max(0, ...chosen.map(r => (roleAsks(r)[q] ? (r.directions[QUALITIES[q]?.dir] || 1) : 0)));
  const max = Number.isInteger(budget.maxDevelop) && budget.maxDevelop >= 0 ? budget.maxDevelop : MAX_DEVELOP;
  const rows = [];
  for (const q of uniq([...relevant, ...Object.keys(measured)])) {
    const m = measured[q], name = qualityName(q);
    const row = { quality: q, name, roleNeed: need(q) };
    if (!relevant.has(q)) { rows.push({ ...row, status: 'Deprioritize', rationale: `${cap(name)} is not a demand of this sport, so it is not a focus.` }); continue; }
    if (!m || m.validity === 'missing' || m.validity == null) { rows.push({ ...row, status: 'Monitor', action: 'test', rationale: `${cap(name)} has not been measured, so we test it before training it.` }); continue; }
    if (m.validity !== 'ok') { rows.push({ ...row, status: 'Monitor', action: 'test', rationale: `The ${name} result was not clear enough to act on, so we test it again before training it.` }); continue; }
    if (m.gapPct == null || !Number.isFinite(+m.gapPct)) { rows.push({ ...row, status: 'Monitor', rationale: `${cap(name)} was measured, but there is no earlier result or reference to compare it with yet.` }); continue; }
    const gap = +m.gapPct;
    if (gap >= GAP_DEVELOP_PCT) rows.push({ ...row, status: 'Develop', gapPct: gap, exposure: expo(m.recentExposure), rationale: `Your measured ${name} gap (about ${Math.round(gap)}%) moves this up.` });
    else if (gap <= 0) rows.push({ ...row, status: 'Maintain', gapPct: gap, rationale: `Your measured ${name} is a strength, so it is kept, not added to.` });
    else rows.push({ ...row, status: 'Monitor', gapPct: gap, rationale: `Your measured ${name} is a little short (about ${Math.round(gap)}%), below the ${GAP_DEVELOP_PCT}% gap we act on.` });
  }
  // Fit the Develop list inside the budget: biggest measured gap first, then the role's need, then least recent work.
  const dev = rows.filter(r => r.status === 'Develop').sort((a, b) => b.gapPct - a.gapPct || b.roleNeed - a.roleNeed || a.exposure - b.exposure);
  dev.slice(max).forEach(r => { r.status = 'Monitor'; r.overBudget = true; r.rationale = `Your measured ${r.name} gap (about ${Math.round(r.gapPct)}%) is real, but this block already develops ${max}; it comes next.`; });
  for (const r of dev.slice(0, max)) if (r.exposure >= EXPOSURE.high) r.rationale += ' You have trained it a lot recently, so the change is in how it is trained, not more volume.';
  const order = { Develop: 0, Maintain: 1, Monitor: 2, Deprioritize: 3 };
  rows.sort((a, b) => order[a.status] - order[b.status] || (b.gapPct ?? -1e9) - (a.gapPct ?? -1e9));
  // No extra volume is ever added automatically (power hitters included): statuses only, never sets.
  return { sport, roles: chosen.map(r => r.key), maxDevelop: max, extraVolume: 0, items: rows };
}

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- Plain-English explanation ---------- */

/**
 * Lines like "Tested because the Winger role leans on linear speed" and "Your measured lower-body power gap moves this
 * up". input: { sport, roles, dominantSide, measured, budget, restrictions, season }.
 */
export function explainSelection(input = {}, source) {
  const layers = assessmentLayers(input, source), lines = [];
  const reg = registry(source), sp = reg.sports.find(s => s.id === input.sport);
  if (layers.unsupported) lines.push(layers.notes[layers.notes.length - 1]);
  if (layers.notes.includes('role not set')) lines.push('Your role is not set, so these are the common tests plus what your sport needs.');
  for (const t of [...layers.foundations, ...layers.demands]) {
    for (const a of t.askedBy || []) {
      if (a.by === 'direction') lines.push(`${t.name}: tested because the ${a.name} role leans on ${DIRECTIONS[a.dir].name.toLowerCase()} (${DIRECTIONS[a.dir].sub.toLowerCase()}).`);
      else lines.push(`${t.name}: tested because the ${a.name} programme trains ${qualityName(t.quality)}.`);
    }
  }
  for (const f of layers.followUps) lines.push(f.reason === 'no-test' ? f.note : `${f.name}: ${f.note}`);
  if (sp?.id === 'padel' && (input.roles || []).some(r => ['left', 'right'].includes(r)))
    lines.push(`Left or right here is your side of the court, not your hand.${input.dominantSide ? ` Your hand stays as you set it (${input.dominantSide === 'L' ? 'left' : 'right'}-handed).` : ''}`);
  if (input.measured) for (const r of priorities(input, source).items) if (r.status !== 'Deprioritize') lines.push(r.rationale);
  lines.push('Your role only decides what we test first. Your own results decide what you train, and they override the role.');
  return uniq(lines);
}
