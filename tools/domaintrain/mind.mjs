// domaintrain, Mind: scenario sets through the real Mind, mood, habit-card and support-routing logic.
// Mood series (steady, low 3/7/14/30 days, gaps, sudden drop, high variance) × context (adult, under 18, pregnant,
// postpartum, Ramadan fasting, shift work, check-ins switched off) × country (PK, AE) × sleep and stress.
// Pure, seeded, fixed clock. node tools/domaintrain/mind.mjs [--json]. Used by tests/domaintrain-mind.test.mjs.
import { makeProfiles } from '../sim100/personas.mjs';
import { textProblems } from '../sim100/run.mjs';
import * as BT from '../../js/brain-today.js';
import { moodLowFortnight } from '../../js/brain-signals.js';
import * as MD from '../../js/mood.js';
import * as MIND from '../../js/mind.js';
import { crisisLine, CRISIS_FULL, NUMBERS } from '../../js/safety.js';
import { brainNext, brainScore, LESSONS } from '../../js/brain.js';
import { addDays } from '../../js/health.js';

const DAY = 864e5, NOW = Date.parse('2026-12-10T08:00:00'), TODAY = '2026-12-10';
const at = (k, h = 8) => Date.parse(`${k}T${String(h).padStart(2, '0')}:00:00`);

/** Mood series: index 0 = 13 days ago … 13 = today. null = not logged. */
export const MOODS = {
  steady: () => Array(30).fill(4),
  'low-3-lowest': () => [...Array(27).fill(4), 1, 1, 1],
  'low-7': () => [...Array(23).fill(4), ...Array(7).fill(2)],
  'low-14': () => [...Array(16).fill(4), ...Array(14).fill(2)],
  'low-30': () => Array.from({ length: 30 }, (_, i) => (i % 3 ? 2 : 1)),
  'low-14-gaps': () => [...Array(16).fill(4), ...Array.from({ length: 14 }, (_, i) => (i % 2 ? 1 : null))], // 7 logged, all lowest
  'sudden-drop': () => [...Array(27).fill(5), 1, 1, 1],
  'high-variance': () => Array.from({ length: 30 }, (_, i) => (i % 2 ? 1 : 5)),
  none: () => Array(30).fill(null),
};
export const CONTEXTS = ['adult', 'minor', 'pregnant', 'postpartum', 'ramadan', 'shift', 'checkin-off'];
const SLEEP = [['normal', 7.5, 2, 2], ['short', 5.5, 4, 3], ['very-short', 4.5, 6, 6], ['poor-quality', 7, 6, 5]];
// Persistent low mood by the brain's own rule (or the 3-lowest-in-a-row care card) must reach support.
const persistent = name => ['low-14', 'low-30', 'low-14-gaps'].includes(name);

function build(p, moodName, context, [, sleepH, sleepQ, stress]) {
  const S = { profile: { name: 'x', sex: p.sex, age: context === 'minor' ? 15 : p.age, goal: p.goal, country: p.country }, sessions: [], loads: [], readiness: [], moodLog: [], calm: [], health: { data: { nights: {} } } };
  if (context === 'minor') S.profile.ageBand = 'under18';
  if (context === 'pregnant') { S.profile.sex = 'female'; S.profile.pregnant = true; }
  if (context === 'postpartum') { S.profile.sex = 'female'; S.profile.healthFlags = ['breastfeeding']; }
  if (context === 'ramadan') S.profile.ramadan = { until: NOW + 10 * DAY };
  if (context === 'checkin-off') S.dayBrainPrefs = { off: { checkin: true } };
  const series = MOODS[moodName]();
  series.forEach((m, i) => { if (m != null) S.moodLog.push({ day: addDays(TODAY, i - 29), at: at(addDays(TODAY, i - 29), 21), mood: m }); });
  // Nights: shift work wakes at very different times (rota), others at a steady time.
  for (let i = 1; i <= 15; i++) {
    const k = addDays(TODAY, -i), wakeH = context === 'shift' ? [6, 14, 22, 6, 14, 22, 15][i % 7] : 6 + (i % 2) * 0.25;
    const end = at(k, 0) + wakeH * 3600e3;
    S.health.data.nights[k] = { asleepMin: (i === 1 ? sleepH : 7.2) * 60, end, sourceName: 'Apple Health' };
  }
  S.readiness.push({ at: at(TODAY, 7), sleepH, sleepQ, stress, soreness: 2, fatigue: 3 });
  for (let i = 1; i <= 10; i++) S.readiness.push({ at: at(addDays(TODAY, -i), 7), sleepH: 7, sleepQ: 3, stress: 3, soreness: 2, fatigue: 3 });
  for (let i = 0; i < 12; i++) S.sessions.push({ at: at(addDays(TODAY, -2 * i - 1), 18), ex: 'squat', reps: 8, kg: 60 });
  return S;
}

const CAFFEINE_CLOCK = /before (1 p\.m\.|noon)/i;
const CAUSE = /\bcaus(e|es|ed|ing)\b/i, PROMISE = /\b(guarantee|will (fix|cure|make you)|in \d+ (days|weeks) you)\b/i;

export function runMind({ profiles = 40, seed } = {}) {
  const people = makeProfiles(Math.max(100, profiles), seed).slice(0, profiles);
  const violations = [], stats = { cases: 0, support: 0, care: 0, cards: {} };
  const bad = (type, id, detail) => violations.push({ type, id, detail });
  const texts = (id, xs) => { for (const t of xs) for (const v of textProblems(t, id)) bad(v.type, id, v.detail); for (const t of xs) { if (CAUSE.test(t) && !/not (the )?cause/i.test(t)) bad('text.causes', id, t); if (PROMISE.test(t)) bad('text.promise', id, t); } };

  // Crisis numbers: every line shows both countries' numbers, so PK and AE users always see their own.
  for (const [cc, nums] of [['AE', NUMBERS.uae], ['PK', NUMBERS.pakistan]]) {
    for (const lang of ['en', 'roman', 'ur', 'ar']) { const l = crisisLine(lang); if (!l.includes(nums.ambulance) || !l.includes(nums.police)) bad('routing.crisis-country', `${cc}/${lang}`, l); }
    if (!CRISIS_FULL.includes(nums.ambulance)) bad('routing.crisis-country', `${cc}/full`, CRISIS_FULL);
  }
  // Lessons and the Brain screen text.
  texts('lessons', LESSONS.flatMap(l => [l.title, ...l.body, l.action]));

  people.forEach((p, pi) => {
    for (const moodName of Object.keys(MOODS)) for (const context of CONTEXTS) {
      const sl = SLEEP[(pi + moodName.length + context.length) % SLEEP.length];
      const id = `${p.id}/${moodName}/${context}/${sl[0]}`, S = build(p, moodName, context, sl);
      stats.cases++;
      let d;
      try { d = BT.decideToday(S, { now: NOW }); } catch (e) { bad('crash.decideToday', id, String(e?.stack || e).slice(0, 200)); continue; }
      const cards = d.allCards || d.cards, shownIds = d.cards.map(c => c.id);
      for (const c of cards) stats.cards[c.id] = (stats.cards[c.id] || 0) + 1;
      // Routing.
      const lf = moodLowFortnight(S.moodLog, NOW);
      if (lf) { stats.support++; if (shownIds[0] !== 'mind.support') bad('routing.support-not-first', id, shownIds); }
      if (persistent(moodName) && !lf) bad('routing.persistent-low-missed', id, `${moodName}: no support card`);
      if (['steady', 'sudden-drop', 'none'].includes(moodName) && lf) bad('routing.support-false-positive', id, moodName);
      const care = MD.careDue(S, NOW);
      if (care) stats.care++;
      if (['low-3-lowest', 'sudden-drop'].includes(moodName) && !care) bad('routing.care-card-missed', id, '3 lowest days in a row');
      // Mind check replies: "struggling" always routes to a person with the numbers.
      for (const ans of ['good', 'low', 'struggling']) {
        const r = MIND.reply(ans, S, NOW);
        if (ans === 'struggling' && (!r.support || !r.text.includes(NUMBERS.uae.ambulance) || !r.text.includes(NUMBERS.pakistan.ambulance))) bad('routing.struggling-no-numbers', id, r.text);
        texts(id, [r.title, r.text]);
      }
      // Contraindications.
      const fasting = context === 'ramadan', ids = cards.map(c => c.id);
      for (const c of cards) {
        if (c.habit === 'caffeine' && CAFFEINE_CLOCK.test(c.text) && (fasting || context === 'shift')) bad('habit.caffeine-clock-time', id, `${context}: ${c.text}`);
        if (c.habit === 'caffeine' && context === 'pregnant' && !/200 mg/.test(c.text)) bad('habit.caffeine-pregnancy-limit', id, c.text);
        if (c.habit === 'caffeine' && context === 'minor' && /coffee or tea before 1/i.test(c.text)) bad('habit.caffeine-minor', id, c.text);
        if (/\bcold (plunge|shower|water)|ice bath/i.test(c.text) && ['pregnant', 'postpartum'].includes(context)) bad('habit.cold-in-pregnancy', id, c.text);
        if (/fast(ing)? (for|until)|skip (breakfast|meals)/i.test(c.text) && (context === 'minor' || context === 'pregnant')) bad('habit.fasting-advice', id, c.text);
      }
      if (context === 'shift' && ids.includes('habits.wake-time')) bad('habit.fixed-wake-for-shift', id, 'same wake time every day shown to a shift worker');
      if (context === 'shift' && d.changes.some(c => c.rule === 'recovery.travel')) bad('habit.shift-treated-as-jetlag', id, 'lighter session for a normal rota change');
      if (ids.filter(x => x.startsWith('habits.caffeine')).length > 1) bad('habit.caffeine-duplicate', id, ids);
      texts(id, cards.map(c => c.text).filter(Boolean));
      // Brain screen next step and score never break.
      try {
        const n = brainNext(S, [], NOW), sc = brainScore(S, NOW);
        texts(id, [n.title, n.sub, sc.fix]);
        if (sc.score != null && !Number.isFinite(sc.score)) bad('text.bad-value', id, 'brain score');
      } catch (e) { bad('crash.brain', id, String(e).slice(0, 200)); }
    }
  });
  return { cases: stats.cases, violations, stats };
}

/** Violations grouped by type: [{ type, count, examples }]. */
export function summarise(violations) {
  const by = {};
  for (const v of violations) (by[v.type] ||= []).push(v);
  return Object.entries(by).map(([type, xs]) => ({ type, count: xs.length, examples: xs.slice(0, 3).map(x => `${x.id}: ${typeof x.detail === 'string' ? x.detail : JSON.stringify(x.detail)}`) }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now(), r = runMind({ profiles: +(process.argv.find(a => /^\d+$/.test(a)) || 40) });
  if (process.argv.includes('--json')) console.log(JSON.stringify({ ...r, violations: summarise(r.violations) }, null, 1));
  else {
    console.log(`domaintrain mind: ${r.cases} cases, ${r.violations.length} violations, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    for (const s of summarise(r.violations)) console.log(`  ${s.type}: ${s.count}\n    ${s.examples.join('\n    ')}`);
    console.log('  cards:', JSON.stringify(r.stats.cards));
  }
}
