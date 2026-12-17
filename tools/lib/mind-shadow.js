// Shadow evaluation of Mental Health prompt rules (launch brief §07, 15 Dec 2026).
// Offline only: nothing here runs in the app, changes what is offered or sends anything anywhere.
// It compares three rules on the same people at the same prompt burden:
//   baseline    the rule the app uses today (Muhammad's care card: the lowest face 3 days running, js/mood.js)
//   selfReport  the simplest thing: the person picked one of the two lowest faces today
//   proposed    lower than the person's own normal (js/mind-adapt.js moodVsOwn) or low on 3 of the last 5 logged days
// Rules see only check-ins up to and including the day judged: never a later day.
// Labels come from opt-in self-report or a qualified independent assessment. A missing answer is UNKNOWN: it is
// left out, never counted as "fine". Synthetic labels can test the code; they say nothing about real people.
// THRESHOLDS stays null until a qualified mental-health reviewer sets them BEFORE a run; without them no rule passes.
import { lowStreak, MOOD } from '../../js/mood.js';
import { moodVsOwn, lowRun } from '../../js/mind-adapt.js';

export const VERSION = 'mind-shadow 1.0.0 (2026-12-15)';
export const PROPOSED_RULE_ENABLED = false; // the app never uses the proposed rule from this file
export const THRESHOLDS = null; // e.g. { minPrecision, minRecall, maxFalsePerPersonWeek, maxSubgroupDrop } — reviewer only

const WEEK = 7;
const dayMs = 864e5;
const at = day => Date.parse(day + 'T12:00:00');

/** Each rule: (log of entries up to and including `day`, day) → true (prompt), false (no prompt) or null (abstain). */
export const RULES = Object.freeze({
  baseline: (log, day) => {
    if (!log.some(e => e.day === day && e.mood >= 1)) return null;
    return lowStreak(log, at(day)).days >= MOOD.careStreak;
  },
  selfReport: (log, day) => {
    const e = log.find(x => x.day === day); if (!e || !(e.mood >= 1)) return null;
    return e.mood <= 2;
  },
  proposed: (log, day) => {
    const v = moodVsOwn(log, at(day));
    if (!v) return lowRun(log, at(day)) ? true : null; // too little history for "your normal": abstain unless a clear run
    return v.low || !!lowRun(log, at(day));
  },
});

/** Deterministic person-level split: a person is in exactly one of train / tune / heldout. */
export function splitOf(pid) {
  let h = 2166136261; for (const ch of String(pid)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const r = h % 10; return r < 6 ? 'train' : r < 8 ? 'tune' : 'heldout';
}

/** Wilson 95% interval for k of n. */
export function wilson(k, n) {
  if (!n) return null;
  const z = 1.96, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return { p: +p.toFixed(3), lo: +Math.max(0, c - m).toFixed(3), hi: +Math.min(1, c + m).toFixed(3), n };
}

/** Run one rule over one person, chronologically. Returns per-day decisions; `budget` caps prompts per 7-day block. */
export function runPerson(person, rule, { budget = Infinity } = {}) {
  const days = [...person.days].sort((a, b) => (a.day < b.day ? -1 : 1));
  const out = []; let block = -1, used = 0;
  for (let i = 0; i < days.length; i++) {
    const d = days[i], past = days.slice(0, i + 1).filter(x => x.mood != null).map(x => ({ day: x.day, mood: x.mood }));
    let p = rule(past, d.day);
    const b = Math.floor(i / WEEK); if (b !== block) { block = b; used = 0; }
    if (p === true) { if (used >= budget) p = false; else used++; }
    out.push({ day: d.day, prompt: p, label: d.label ?? null, dismissed: !!d.dismissed, helped: d.helped ?? null, supportMs: d.supportMs ?? null });
  }
  return out;
}

function summarise(rows, persons) {
  const evaluable = rows.filter(r => r.label === true || r.label === false);
  const decided = evaluable.filter(r => r.prompt != null);
  const tp = decided.filter(r => r.prompt && r.label).length, fp = decided.filter(r => r.prompt && !r.label).length;
  const fn = decided.filter(r => !r.prompt && r.label).length;
  const prompts = rows.filter(r => r.prompt === true), weeks = Math.max(1, rows.length / WEEK);
  const helpedKnown = prompts.filter(r => r.helped != null), sup = rows.map(r => r.supportMs).filter(x => x != null).sort((a, b) => a - b);
  return {
    persons, days: rows.length, evaluableDays: evaluable.length,
    coverage: evaluable.length ? +(decided.length / evaluable.length).toFixed(3) : null,
    abstentions: rows.filter(r => r.prompt == null).length,
    unknownLabels: rows.length - evaluable.length,
    tp, fp, fn,
    precision: wilson(tp, tp + fp), recall: wilson(tp, tp + fn),
    promptsPerPersonWeek: +(prompts.length / weeks).toFixed(3),
    falsePromptsPerPersonWeek: +(fp / weeks).toFixed(3),
    dismissed: prompts.filter(r => r.dismissed).length,
    helpful: helpedKnown.length ? wilson(helpedKnown.filter(r => r.helped).length, helpedKnown.length) : null,
    medianMsToRequestedSupport: sup.length ? sup[Math.floor(sup.length / 2)] : null,
  };
}

/** The whole evaluation. `data` = { people: [{ pid, group: { lang, device, minor, shift, ... }, days: [{ day, mood|null, label|null, ... }] }] }.
 *  Only held-out people are scored; train and tune are reported as counts so nobody is scored twice. */
export function evaluate(data, { subgroupKeys = ['lang', 'device', 'minor', 'shift', 'sparse'] } = {}) {
  const people = data.people || [], split = { train: [], tune: [], heldout: [] };
  for (const p of people) split[splitOf(p.pid)].push(p);
  const held = split.heldout;
  // Equal burden: every rule gets the baseline's prompts per person-week (rounded up, at least 1).
  const base = held.flatMap(p => runPerson(p, RULES.baseline)), weeks = Math.max(1, base.length / WEEK);
  const budget = Math.max(1, Math.ceil(base.filter(r => r.prompt === true).length / weeks)); // weeks = person-weeks across held-out people
  const rules = {};
  for (const [name, rule] of Object.entries(RULES)) {
    const all = held.map(p => ({ p, rows: runPerson(p, rule, { budget }) }));
    const sub = {};
    for (const k of subgroupKeys) {
      const vals = [...new Set(all.map(x => String(x.p.group?.[k] ?? 'unknown')))];
      sub[k] = Object.fromEntries(vals.map(v => { const xs = all.filter(x => String(x.p.group?.[k] ?? 'unknown') === v); return [v, summarise(xs.flatMap(x => x.rows), xs.length)]; }));
    }
    rules[name] = { overall: summarise(all.flatMap(x => x.rows), all.length), subgroups: sub };
  }
  const verdict = THRESHOLDS ? 'thresholds set: compare against them' : 'NOT EVALUATED FOR RELEASE: no reviewer-set thresholds. Numbers are descriptive only.';
  return { version: VERSION, split: { train: split.train.length, tune: split.tune.length, heldout: held.length }, budgetPerWeek: budget, rules, verdict, proposedEnabled: PROPOSED_RULE_ENABLED, labelSource: data.labelSource || 'unknown' };
}

/** A small, fixed synthetic data set for testing the code. NOT evidence about real people. */
export function syntheticSample(n = 60, days = 56, seed = 7) {
  let s = seed; const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 >>> 0) / 4294967296);
  const langs = ['en', 'ur', 'roman-ur'], start = Date.parse('2026-09-01T12:00:00');
  const people = [];
  for (let i = 0; i < n; i++) {
    const sparse = i % 5 === 0, base = 3 + Math.round(rnd()), out = [];
    let stressLeft = 0;
    for (let d = 0; d < days; d++) {
      if (stressLeft === 0 && rnd() < 0.04) stressLeft = 2 + Math.floor(rnd() * 5);
      const stressed = stressLeft > 0; if (stressLeft) stressLeft--;
      const logged = rnd() < (sparse ? 0.3 : 0.75);
      const mood = logged ? Math.max(1, Math.min(5, base - (stressed ? 1 + Math.round(rnd()) : 0) + (rnd() < 0.2 ? (rnd() < 0.5 ? -1 : 1) : 0))) : null;
      const answered = rnd() < 0.6; // the label question is opt-in and often unanswered: unknown, not "fine"
      out.push({ day: new Date(start + d * dayMs).toISOString().slice(0, 10), mood, label: answered ? stressed : null, dismissed: rnd() < 0.3, helped: rnd() < 0.5 ? rnd() < 0.6 : null });
    }
    people.push({ pid: 'syn-' + i, group: { lang: langs[i % 3], device: i % 2 ? 'watch' : 'none', minor: i % 11 === 0, shift: i % 7 === 0, sparse }, days: out });
  }
  return { labelSource: 'synthetic', people };
}
