// Whole-body athlete report (QK, 15 Dec 2026: "I don't want to be an app for padel that improves their padel
// technique… I just want to improve their whole body. If their whole muscles are producing that force in their
// specific sport.").
//
// Each sport movement the athlete films (screens.js) is a WINDOW INTO THE BODY. Every fault names the physical capacity
// behind it (FAULTS[id].capacity). That capacity is then cross-checked against the athlete's own test results:
//   fault + a weak matching test  → 'confirmed': a physical weakness, trained in the gym;
//   fault + normal matching tests → 'technique': strength is there, so it goes to the coach as technique/coordination;
//   fault + no matching test yet  → 'possible': do the named test first; no gym work until then;
//   weak test, no movement fault  → 'test': a physical weakness shown by the test alone.
// Weaknesses are ranked by how much the athlete's sport and role need that quality (combine.js WEIGHTS).
// The report becomes a Performance Lab draft (preset 'body'): nothing reaches the athlete until the coach approves.
//
// Lines used here (all 'our judgement', for QK to review): a test counts as weak below 45 points (under "Solid" on the
// provisional guide bands); 6 weeks of 2 sessions a week, then retest (RETEST.days in perflab-rules.js).
// Wording: screening estimates, never a diagnosis; faults describe movement, never injury.
import { TESTS, QUALITIES, LIMITER_WORK, profile, weightsFor, valueOf, scoreTest, bandName } from './combine.js';
import { FAULTS, SCREENS, screensFor } from './screens.js';
import { RETEST, FINDINGS, BANNED } from '../perflab-rules.js';

export const BODY_VERSION = 1;
export const WEAK_BELOW = 45;       // score under this = a weak test (our judgement)
export const PLAN_WEEKS = 6;        // then retest; up to 8 if sessions are missed
export const SESSIONS_PER_WEEK = 2;
const DAY = 864e5;

/**
 * The physical capacities a movement can reveal. quality: the combine quality whose role weight ranks it.
 * tests: the battery tests that cross-check it (none = it can't be confirmed by a test; always for the coach).
 * proxy: true when the tests measure it only indirectly, said in the coach's detail.
 */
export const CAPACITIES = {
  legBrake: { name: 'Leg braking strength', plain: 'how well your legs absorb force and hold firm when you plant', coach: 'Eccentric quad and glute strength (braking)', quality: 'power', tests: ['slHop', 'cmj'], proxy: true },
  singleLeg: { name: 'Single-leg control', plain: 'how steady and strong you are on one leg', coach: 'Single-leg strength and control; left–right balance', quality: 'symmetry', tests: ['slHop'] },
  hipLateral: { name: 'Hip side strength', plain: 'the hip muscles that keep your knee in line and push you sideways', coach: 'Hip abductors and adductors (glute med, groin)', quality: 'groin', tests: ['copenhagen', 'groinF'] },
  trunkLateral: { name: 'Trunk side strength', plain: 'the trunk muscles that stop you tipping sideways', coach: 'Lateral trunk strength (obliques, quadratus lumborum)', quality: 'trunk', tests: ['sidePlank'] },
  hamstringHip: { name: 'Hamstring and hip drive', plain: 'the muscles at the back of your legs that pull the ground back', coach: 'Hamstring strength at length; hip extension', quality: 'hamstring', tests: ['nordic', 'nordicF'] },
  legSpring: { name: 'Leg spring', plain: 'how springy your calves and ankles are on short contacts', coach: 'Reactive strength; calf and Achilles stiffness', quality: 'reactive', tests: ['hops'] },
  hipFlexSpeed: { name: 'Hip flexor speed', plain: 'how fast you bring your knee through when sprinting', coach: 'Hip flexor power and switching speed', quality: 'speed', tests: ['fly10'], proxy: true },
  legPower: { name: 'Leg power', plain: 'how much force your legs produce fast', coach: 'Lower-body power (CMJ)', quality: 'power', tests: ['cmj'] },
  accelPower: { name: 'Speed and leg drive', plain: 'how much speed and leg drive you bring into the movement', coach: 'Sprint speed and lower-body strength (Kiely 2021: 10–30 m split and mid-thigh pull went with ball speed)', quality: 'speed', tests: ['fly10', 'cmj', 'imtp'] },
  legEndurance: { name: 'Leg strength-endurance', plain: 'how well your legs keep their strength as you tire', coach: 'Repeat-effort capacity of the legs', quality: 'aerobic', tests: ['yoyo'], proxy: true },
  hipMobility: { name: 'Hip mobility', plain: 'how freely your hips move', coach: 'Hip range of motion (not tested in the battery)', quality: 'agility', tests: [] },
};

const DOSE = { power: '3×5', strength: '3×6', protect: '3×6', trunk: '3×30–40 s', condition: '2 sessions' };
const firstSentence = t => String(t).split(/(?<=\.)\s/)[0];

/** One test as cross-check evidence, or null when not done / not scorable (under-16s have no band scores). */
function testEvidence(c, id) {
  const t = TESTS[id], res = c.results?.[id], v = valueOf(id, res);
  if (!t || v == null) return null;
  const youth = c.age > 0 && c.age < 16;
  const score = youth ? null : scoreTest(id, v, c.sex);
  const extra = id === 'slHop' && res?.L > 0 && res?.R > 0 ? { weaker: res.L < res.R ? 'L' : res.R < res.L ? 'R' : null } : {};
  return { test: id, name: t.name, value: v, unit: t.unit, score, band: score == null ? null : bandName(score), ...extra };
}

/**
 * Cross-check one movement fault against the athlete's tests.
 * @returns { verdict: 'confirmed'|'technique'|'possible', capacity, tests: [evidence], reason }
 */
export function crossCheck(fault, c) {
  const cap = CAPACITIES[fault.capacity];
  if (!cap) return { verdict: 'possible', capacity: fault.capacity, tests: [], reason: 'No physical capacity is linked to this fault.' };
  const ev = cap.tests.map(id => testEvidence(c, id)).filter(Boolean), scored = ev.filter(e => e.score != null);
  if (!cap.tests.length) return { verdict: 'possible', capacity: fault.capacity, tests: [], need: [], reason: `${cap.name} isn't measured by any test in the battery, so the coach judges whether this is the body or technique.` };
  if (!scored.length) {
    const youth = c.age > 0 && c.age < 16;
    return { verdict: 'possible', capacity: fault.capacity, tests: ev, need: cap.tests.filter(id => TESTS[id]?.kind !== 'lab'),
      reason: youth ? 'Under 16: tests are compared with the athlete\'s own last result, not adult bands, so the coach decides.' : `Not tested yet: do ${cap.tests.filter(id => TESTS[id]?.kind !== 'lab').map(id => TESTS[id].name).join(' or ')} to confirm.` };
  }
  const weak = scored.filter(e => e.score < WEAK_BELOW);
  if (weak.length) return { verdict: 'confirmed', capacity: fault.capacity, tests: ev, reason: `${weak.map(e => `${e.name} ${e.band.toLowerCase()} (${e.value} ${e.unit})`).join('; ')} backs up the movement.` };
  return { verdict: 'technique', capacity: fault.capacity, tests: ev, reason: `${scored.map(e => `${e.name} ${e.band.toLowerCase()}`).join('; ')}: the strength is there, so this looks like technique or coordination.` };
}

const evLine = e => `${e.name}: ${e.value}${e.unit === '%' || e.unit === '% gap' ? '%' : ' ' + e.unit}${e.band ? ` (${e.band.toLowerCase()})` : ''}${e.weaker ? `, weaker leg ${e.weaker === 'L' ? 'left' : 'right'}` : ''}`;

/**
 * The whole-body report for one athlete. c: the combine state { sport, role, sex, age, results, checks }.
 * Returns a plain object (stored as the Performance Lab test's report): strengths, ranked weaknesses with their evidence,
 * technique items for the coach, the 6-week focus and the retest date.
 */
export function bodyReport(c, { now = Date.now() } = {}) {
  const p = profile(c), w = weightsFor(c.sport, c.role);
  const checks = Object.fromEntries(screensFor(c.sport, c.role).filter(id => c.checks?.[id]?.ok).map(id => [id, c.checks[id]]));
  // 1) Movement faults, cross-checked.
  const byCap = {}, technique = [], possible = [];
  for (const [sid, r] of Object.entries(checks)) for (const f of r.faults || []) {
    const fault = { ...FAULTS[f.id], ...f, capacity: f.capacity || FAULTS[f.id]?.capacity };
    const x = crossCheck(fault, c);
    const mv = { screen: sid, screenName: SCREENS[sid]?.name || sid, fault: f.id, title: fault.title, value: f.value, unit: f.unit, basis: fault.basis, side: f.side || null };
    if (x.verdict === 'technique') technique.push({ ...mv, capacity: fault.capacity, reason: x.reason, cue: fault.cue, tests: x.tests });
    else if (x.verdict === 'possible') possible.push({ ...mv, capacity: fault.capacity, reason: x.reason, need: x.need || [], tests: x.tests });
    else (byCap[fault.capacity] ||= { tests: x.tests, moves: [], ex: [] }).moves.push(mv), byCap[fault.capacity].ex.push(...fault.ex);
  }
  // 2) Weaknesses: confirmed capacities, then weak tests the movements didn't already explain.
  const weaknesses = [];
  for (const [id, g] of Object.entries(byCap)) {
    const cap = CAPACITIES[id], low = Math.min(...g.tests.filter(e => e.score != null).map(e => e.score));
    weaknesses.push({ id, kind: 'capacity', verdict: 'confirmed', name: cap.name, quality: cap.quality, score: low, weight: w[cap.quality] || 0,
      evidence: [...g.tests.map(e => ({ kind: 'test', text: evLine(e) })), ...g.moves.map(m => ({ kind: 'movement', text: `${m.screenName}: ${m.title.toLowerCase()} (${m.value}${m.unit ? ' ' + m.unit : ''})` }))],
      plain: `${cap.name}: ${cap.plain}. Your ${g.moves.map(m => m.screenName.split(' ·')[0].toLowerCase()).filter((v, i, a) => a.indexOf(v) === i).join(' and ')} and your test results both point here.`,
      coach: `${cap.coach}. ${cap.proxy ? 'Cross-checked against a related test (no direct test in the battery). ' : ''}${g.moves.map(m => `${m.screenName}: ${m.title} (${m.basis === 'study' ? 'study line' : 'coaching guide'})`).join('; ')}.`,
      ex: dedupeEx(g.ex).slice(0, 3) });
  }
  const covered = new Set(weaknesses.map(x => x.quality));
  for (const q of p.qualities) {
    if (q.self || q.score == null || q.score >= WEAK_BELOW || covered.has(q.quality) || !TESTS[q.test]) continue;
    covered.add(q.quality);
    const t = TESTS[q.test], lw = LIMITER_WORK[q.quality];
    weaknesses.push({ id: q.quality, kind: 'quality', verdict: 'test', name: QUALITIES[q.quality].name, quality: q.quality, score: q.score, weight: w[q.quality] || 0,
      evidence: [{ kind: 'test', text: evLine({ name: t.name, value: q.value, unit: t.unit, band: bandName(q.score) }) }],
      plain: `${QUALITIES[q.quality].name}: ${QUALITIES[q.quality].why}`, coach: `${t.name} ${bandName(q.score).toLowerCase()} (${q.value} ${t.unit}); no movement check flagged it.`,
      ex: (lw?.ex || []).map(id => [id, DOSE[lw.cat] || '3×6']) });
  }
  // Rank: role weight (unweighted qualities still count a little) × how far below the line × how sure we are.
  const sure = { confirmed: 1, test: 0.8 };
  for (const x of weaknesses) x.rank = +((Math.max(0.5, x.weight)) * ((100 - x.score) / 100) * sure[x.verdict]).toFixed(3);
  weaknesses.sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name));
  // 3) Strengths: strong tests, and movement checks with nothing flagged.
  const strengths = [
    ...p.qualities.filter(q => !q.self && q.score >= 70 && TESTS[q.test]).sort((a, b) => (w[b.quality] || 0) - (w[a.quality] || 0) || b.score - a.score)
      .map(q => ({ kind: 'test', quality: q.quality, name: QUALITIES[q.quality].name, text: `${QUALITIES[q.quality].name}: ${TESTS[q.test].name} ${bandName(q.score).toLowerCase()} (${q.value} ${TESTS[q.test].unit}).` })),
    ...Object.entries(checks).filter(([, r]) => !(r.faults || []).length).map(([sid]) => ({ kind: 'movement', name: SCREENS[sid].name, text: `${SCREENS[sid].name}: nothing flagged in what the camera could see.` })),
  ];
  // 4) Focus for the next 6 weeks: the top 3 weaknesses the body report is sure about.
  const top = weaknesses.slice(0, 3);
  const focus = { weeks: PLAN_WEEKS, sessionsPerWeek: SESSIONS_PER_WEEK, blocks: top.map(x => ({ name: x.name, ex: x.ex })) };
  const missing = [...new Set(possible.flatMap(x => x.need))];
  return { version: BODY_VERSION, at: now, sport: c.sport, role: c.role, youth: p.youth, mode: p.mode,
    strengths, weaknesses, technique, possible, missingTests: missing, focus, retestAt: now + RETEST.days * DAY,
    notes: ['A performance screen, not a medical assessment. Camera angles are estimates and are not yet checked against lab equipment.',
      'Guide bands are provisional ranges from published team-sport testing, not a population norm.',
      ...(p.youth ? ['Under 16: tests are compared with the athlete\'s own earlier results, not adult bands, so movement flags go to the coach.'] : [])] };
}

function dedupeEx(ex) { const seen = new Set(); return ex.filter(([id]) => !seen.has(id) && seen.add(id)); }

/**
 * The movement checks cut to confirmed body weaknesses, for the weekly programme (combine.js programFocus via
 * screens.js topFixes). A fault whose matching tests are all normal is coaching, not gym work; a fault with no test yet
 * waits for the test (the card says which). Faults with no capacity (drop-jump screen) keep their correctives.
 */
export function gymLab(lab, c) {
  return Object.fromEntries(Object.entries(lab || {}).map(([id, r]) => [id, { ...r, faults: (r?.faults || []).filter(f => {
    const cap = f.capacity || FAULTS[f.id]?.capacity;
    // Gym work only for a fault the athlete's own tests back up ("confirmed"). Technique goes to the coach; a fault
    // with no test yet asks for the test first (the brief: fault + no test = suggest the test).
    return !cap || crossCheck({ capacity: cap }, c).verdict === 'confirmed';
  }) }]));
}

/** "3×8 front leg, 3 s down" → { sets: 3, reps: '8 front leg, 3 s down' }. */
export function parseDose(dose) {
  const m = String(dose || '').match(/^(\d+)\s*[×x]\s*(.+)$/);
  return m ? { sets: +m[1], reps: m[2].trim() } : { sets: 1, reps: String(dose || '').trim() || 'as written' };
}

/**
 * A Performance Lab draft from the body report (same shape as perflab.draftFor), so the coach reviews, edits and approves
 * it with the existing flow. Athlete findings: the ranked weaknesses (plain English + gym work). Coach-only flags:
 * technique items and unconfirmed movements. Short lists are topped up with strengths (no drills).
 */
export function bodyDraft(report, { lib = null } = {}) {
  const findings = report.weaknesses.slice(0, FINDINGS.max).map((x, i) => ({
    rule: `body:${x.id}`, priority: i + 1, text: clip(x.plain), why: [x.coach, ...x.evidence.map(e => `${e.kind === 'test' ? 'Test' : 'Movement'}: ${e.text}`)].join(' '),
    drills: x.ex.filter(([id]) => !lib || lib[id]).slice(0, 4).map(([id, dose]) => ({ id, ...parseDose(dose), perWeek: SESSIONS_PER_WEEK })), swap: [],
  }));
  for (const s of report.strengths) { if (findings.length >= FINDINGS.min) break; findings.push({ rule: `good:body:${s.quality || s.name}`, priority: 9, text: clip(`Strength: ${s.text}`), why: 'From your tests and movement checks.', drills: [], swap: [] }); }
  if (!findings.length) findings.push({ rule: 'good:body:none', priority: 9, text: 'Do the tests for your sport so your coach can build your body report.', why: 'No test results yet.', drills: [], swap: [] });
  const coachFlags = [
    ...report.technique.map(t => ({ rule: `tech:${t.fault}`, text: `Technique, not strength: ${t.screenName} showed "${t.title.toLowerCase()}" (${t.value}${t.unit ? ' ' + t.unit : ''}). Cue: ${t.cue}`, why: t.reason })),
    ...report.possible.map(t => ({ rule: `unconfirmed:${t.fault}`, text: `Not yet confirmed: ${t.screenName} showed "${t.title.toLowerCase()}".`, why: t.reason })),
  ];
  return { findings, coachFlags, retestAt: report.retestAt, rulesVersion: 1, body: true };
}
const clip = t => { const s = String(t).trim(); return s.length <= 280 ? s : s.slice(0, 277).replace(/\s+\S*$/, '') + '…'; };

/** Key numbers to track from the body report: every scored test, so the coach and athlete see change at the retest. */
export function bodyKeyNumbers(c) {
  return Object.keys(c.results || {}).filter(id => TESTS[id] && valueOf(id, c.results[id]) != null).map(id => ({ k: id, label: TESTS[id].name + (TESTS[id].unit ? ` (${TESTS[id].unit})` : ''), v: valueOf(id, c.results[id]) }));
}

/** Every athlete-facing line in a body draft that would break the wording rules (empty = fine). */
export const bannedIn = draft => (draft?.findings || []).map(f => String(f.text).match(BANNED)?.[0]).filter(Boolean);

/** Coach view of the report (the full detail, never shown to the athlete). */
export function bodyReportHTML(r, esc = null, name = id => id) {
  esc = esc || (s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])));
  if (!r) return '';
  const d = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const verdict = { confirmed: 'test + movement', test: 'test only' };
  return `<div class="stack body-report" style="gap:6px">
    <span class="eyebrow">Strengths</span>${r.strengths.length ? `<ul class="small" style="margin:0">${r.strengths.map(s => `<li>${esc(s.text)}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:0">None stand out yet.</p>'}
    <span class="eyebrow">Weaknesses, ranked for this sport and role</span>${r.weaknesses.length ? `<ol class="small stack" style="margin:0;padding-left:18px;gap:6px">${r.weaknesses.map(x => `<li><b>${esc(x.name)}</b> <span class="pill">${esc(verdict[x.verdict])}</span> <span class="muted">role weight ${x.weight}/3 · score ${x.score}</span><br>${esc(x.coach)}<ul>${x.evidence.map(e => `<li>${esc(e.kind === 'test' ? 'Test' : 'Movement')}: ${esc(e.text)}</li>`).join('')}</ul></li>`).join('')}</ol>` : '<p class="muted small" style="margin:0">No physical weakness shown yet.</p>'}
    ${r.technique.length ? `<span class="eyebrow">Technique, for you (strength tested normal)</span><ul class="small" style="margin:0">${r.technique.map(t => `<li>${esc(t.screenName)}: ${esc(t.title)} (${esc(t.value)}${t.unit ? ' ' + esc(t.unit) : ''}). ${esc(t.reason)}</li>`).join('')}</ul>` : ''}
    ${r.possible.length ? `<span class="eyebrow">Not yet confirmed</span><ul class="small" style="margin:0">${r.possible.map(t => `<li>${esc(t.screenName)}: ${esc(t.title)}. ${esc(t.reason)}</li>`).join('')}</ul>` : ''}
    <span class="eyebrow">Next ${r.focus.weeks} weeks · ${r.focus.sessionsPerWeek} sessions a week</span>${r.focus.blocks.length ? `<ul class="small" style="margin:0">${r.focus.blocks.map(b => `<li><b>${esc(b.name)}</b>: ${b.ex.map(([id, dose]) => `${esc(name(id))} ${esc(dose)}`).join(', ')}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:0">Keep the usual sport programme.</p>'}
    <p class="small" style="margin:0">Retest around ${d(r.retestAt)}.</p>
    ${r.notes.map(n => `<p class="muted small" style="margin:0">${esc(n)}</p>`).join('')}</div>`;
}
