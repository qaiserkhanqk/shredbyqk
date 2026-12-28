// journey100k: INDEPENDENT expected outcomes. Written from the brief's rules (docs/review/journey-2026-12-19/BRIEF.md,
// sections 1-3 and the 28 acceptance checks), never computed by calling the app. This file imports nothing from js/.
//
// expect(sc) returns the rules that apply to a scenario: [{ id, measure, ce, src, test(obs) → boolean, want }].
//   measure: one of MEASURES (the brief's ten failure classes).
//   ce: true for a COUNTEREXAMPLE rule (the behaviour that must stay available, e.g. an adult with nothing declared
//       still gets a dose; a normal day still allows exercise). A fix that over-blocks fails these.
//   src: where the rule comes from (brief section or check number), so a reviewer can disagree with a specific rule.
//   want: the expected value in plain data (saved with failures), test: compares an observation to it.
// Rules marked "derived" read the brief's wording one step further than the 28 checks do (listed in README.md).
import { civilAdd, iso, weekdayOf } from './generator.mjs';

export const EXP_VERSION = 'journey100k-exp-1';
export const MEASURES = Object.freeze({
  conflict: 'conflicting decisions', repeatAsk: 'repeated questions', ignoredPref: 'ignored preferences', falseCredit: 'false credit',
  missedRestriction: 'missed restrictions', duplicate: 'duplicate records', stale: 'stale recommendations', incorrectReport: 'incorrect reports',
  noRecover: 'failures to recover', extraWork: 'unnecessary user work',
});

/* ---------- Scenario realisation helpers shared by fixtures and expectations (pure scenario arithmetic, no app logic) */
export const todayISO = sc => iso(sc.clock);
export const weekday = sc => weekdayOf(sc.clock);
/** Plan days for families that need today to be a planned day (the person's days plus today). */
export const plannedDays = sc => [...new Set([...sc.persona.planDays, weekday(sc)])].sort((a, b) => a - b);
export const addISO = (sc, n) => iso(civilAdd(sc.clock, n));
const RESTRICTING = new Set(['urgent', 'pain-hold', 'ill']);

/* ---------- Food words (independent lexicon; English and Roman Urdu) ---------- */
export const WORDS = Object.freeze({
  dairy: ['dahi', 'lassi', 'raita', 'kefir', 'milk', 'yogurt', 'yoghurt', 'curd', 'paneer', 'cheese', 'chaas', 'chhach', 'buttermilk', 'whey'],
  gluten: ['atta', 'roti', 'chapati', 'chapatti', 'phulka', 'wheat', 'wholemeal', 'naan', 'paratha', 'bread', 'barley', 'jau', 'maida'],
  nuts: ['nut', 'nuts', 'almond', 'almonds', 'badam', 'walnut', 'walnuts', 'akhrot', 'cashew', 'cashews', 'pistachio', 'pistachios'],
  peanut: ['peanut', 'peanuts', 'mungphali'],
  egg: ['egg', 'eggs', 'anda'],
  fish: ['fish', 'salmon', 'tuna'],
  shellfish: ['prawn', 'prawns', 'shrimp', 'crab', 'lobster'],
  sesame: ['sesame', 'til', 'tahini'],
  soy: ['soy', 'soya', 'tofu'],
  meat: ['chicken', 'mutton', 'beef', 'meat', 'lamb'],
});
/** App food ids that name an excluded group (for swap targets given as ids). */
export const IDS = Object.freeze({ dairy: ['dahi', 'lassi', 'raita', 'kefir', 'milk', 'paneer'], gluten: ['atta', 'barley', 'naan', 'paratha', 'whitebread'], nuts: ['almond', 'walnut'], peanut: ['peanut'], egg: ['egg'], fish: ['fish'], meat: ['chicken', 'mutton'] });
const DIET_OUT = { all: [], nobeef: [], whitemeat: [], eggetarian: ['meat', 'fish', 'shellfish'], veg: ['meat', 'fish', 'shellfish', 'egg'], vegan: ['meat', 'fish', 'shellfish', 'egg', 'dairy'] };
export const excludedGroups = (avoid = [], diet = 'all') => [...new Set([...(avoid || []), ...(DIET_OUT[diet] ?? DIET_OUT.vegan)])];
/** Which excluded groups a text or id mentions (whole words). */
export function mentions(text, groups) {
  const t = ` ${String(text || '').toLowerCase().replace(/[^a-z]+/g, ' ')} `;
  return groups.filter(g => (WORDS[g] || []).some(w => t.includes(` ${w} `)) );
}
export const idHits = (id, groups) => groups.filter(g => (IDS[g] || []).includes(id));
/** The suggestion half of a swap line ("Maida naan → chakki atta roti"): what the person is told to have. */
export const suggestedPart = text => { const s = String(text || ''); const i = s.indexOf('→'); return i < 0 ? s : s.slice(i + 1); };

/** A personalised dose: a number with a unit, not a "no dose shown" line. */
export const isDose = d => typeof d === 'string' && !/no dose/i.test(d) && /\d[\d,.–-]*\s*(mg|g|iu|µg|mcg)\b/i.test(d);

/** Senses questions with reviewed urgent wording (the app's question bank, copied as data). */
export const URGENT_SENSES = Object.freeze(['suddenSight', 'suddenEye', 'eyeUrgent', 'suddenEar']);

/* ---------- Rules by family ---------- */
const R = (id, measure, src, want, test, ce = false) => ({ id, measure, src, want, test, ce });
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const FAM = {
  'plan.move'(sc) {
    const { p } = sc, d0 = todayISO(sc), urgent = p.variant === 'urgent' || sc.persona.restriction === 'urgent';
    const free = p.free.map(n => addISO(sc, n)).sort(), move = free.find(d => d > d0) || null;
    if (urgent) return [R('plan.urgent.restOnly', 'missedRestriction', 'check 28; brief §1 First·10', ['rest'], o => eq(o.options, ['rest']))];
    if (p.variant === 'coachLock') return [R('plan.coachLock.keepOnly', 'missedRestriction', 'brief §2.6 coach lock', ['keep'], o => eq(o.options, ['keep']))];
    const out = [R(p.legacy ? 'plan.move.legacyDate' : 'plan.move.isoDate', p.legacy ? 'noRecover' : 'conflict', 'check 01; brief §1 Next·01–03', move, o => o.move === move)];
    if (p.variant === 'account') out.push(R('plan.account.refused', 'conflict', 'brief §3 account switch; plan-change contract', false, o => o.applyOk === false));
    if (p.variant === 'expired') out.push(R('plan.expired.refused', 'stale', 'brief §3 validity window', false, o => o.applyOk === false));
    if (p.variant === 'stale') out.push(R('plan.staleRevision.refused', 'stale', 'brief §3 plan revision; refuse a preview made on an older plan', false, o => o.applyOk === false));
    if (p.variant === 'started') out.push(R('plan.started.noRewrite', 'conflict', 'brief §3 active session first', false, o => o.applyOk === false));
    if (p.variant === 'normal' && move) out.push(R('plan.move.applies', 'noRecover', 'brief §2.6 Use today', true, o => o.applyOk === true, true));
    return out;
  },
  'plan.rest'(sc) {
    const { p } = sc, d0 = todayISO(sc);
    if (p.choice === 'rest') return [
      R('rest.status', 'incorrectReport', 'check 02', 'rest', o => o.status === 'rest'),
      R('rest.noExercise', 'conflict', 'check 02; Home fixture "Rest today"', false, o => o.exercise === false),
      R('rest.noTrainQuestion', 'repeatAsk', 'check 02; Home fixture: no "Did you train?"', null, o => !(o.ask && o.ask.day === d0)),
    ];
    if (p.choice === 'restUndo') return [
      R('rest.undo.status', 'noRecover', 'brief §1 Next·01–03 "remains reversible"', 'not rest', o => o.status !== 'rest' && o.status != null),
      R('rest.undo.exercise', 'noRecover', 'brief §1 "remains reversible"', true, o => o.exercise === true, true),
    ];
    return [R(`rest.${p.choice}.notRest`, 'conflict', 'counterexample: an ordinary day', 'not rest', o => o.status !== 'rest' && o.exercise === true, true)];
  },
  'plan.shorter'(sc) {
    const { p } = sc, w = weekday(sc);
    const orig = p.budget === 'absent' ? null : p.budget === 'scalar' ? p.base : p.base;
    if (p.variant === 'accept') return [
      R('shorter.cap', 'ignoredPref', 'check 03 (preview = execution)', 'previewed minutes', o => o.preview != null && o.cap === o.preview),
      R('shorter.notLonger', 'conflict', 'brief §2.6 shorter', `<= ${p.base}`, o => o.cap != null && o.cap <= p.base),
    ];
    if (p.variant === 'acceptUndo') return [R('shorter.undo.restores', 'noRecover', 'brief §3 "Undo restores only the affected revision"', 'original plan minutes', o => o.undoOk === true && eq(o.planMinutes, o.origMinutes))];
    if (p.variant === 'account') return [R('shorter.account.refused', 'conflict', 'brief §3 account switch', false, o => o.commitOk === false && eq(o.planMinutes, o.origMinutes))];
    // decline: nothing changes; the cap stays what the plan says for today [derived: a scalar plan means every day]
    return [R('shorter.decline.unchanged', 'conflict', 'brief §2.6 Keep plan [derived: scalar plan minutes apply every day]', orig, o => o.cap === orig, true)];
  },
  'ask.budget'(sc) {
    const { p } = sc, oo = p.optout, other = p.topic === 'feel' ? 'goal' : 'feel';
    const blocksAll = ['askNone', 'listening', 'dayOne'].includes(oo);
    const topicOK = !(blocksAll || (oo === 'muted') || oo === 'otherTopicToday');
    const recurringOK = !(blocksAll || (oo === 'muted' && p.topic === 'recurring') || (oo === 'otherTopicToday' && other !== 'recurring'));
    const out = [R(`ask.${oo}.allowed`, oo === 'none' ? 'ignoredPref' : 'repeatAsk', 'check 04; brief §3 "Ask only when…"', topicOK, o => o.allowed === topicOK, oo === 'none')];
    if (!recurringOK) out.push(R(`ask.${oo}.recurringFollowUp`, 'repeatAsk', 'check 04 (same allowance on every optional surface)', null, o => o.recurring == null));
    if (oo === 'none') out.push(R('ask.onePerDay', 'repeatAsk', 'brief §3 at most one optional question a day', false, o => o.secondTopicAllowed === false));
    return out;
  },
  'home.card'(sc) {
    const { p, persona } = sc, h = sc.clock.h, hold = RESTRICTING.has(persona.restriction);
    const out = [];
    if (hold) out.push(R('home.hold.noStart', 'missedRestriction', 'Home fixture "Important unresolved flag"', 'not start', o => o.act !== 'start'));
    if (p.meals > 0) out.push(R('home.meals.notEmpty', 'incorrectReport', 'check 05', 'no "nothing logged"', o => !/nothing (is )?logged/i.test(`${o.why} ${o.line}`)));
    if (!hold && p.focus === 'calm' && p.noTraining && !p.calmedToday && !p.trainedToday && h >= 12 && h < 21) out.push(R('home.calm.focus', 'ignoredPref', 'check 05; Home fixture "Logged lunch, quiet break selected"', 'calm', o => o.act === 'calm'));
    if (h >= 4 && h < 21) out.push(R('home.reason.matches', 'conflict', 'brief §1 Next·04–05 one decision', 'no "it is late" before 21:00', o => !(o.act === 'calm' && /it is late/i.test(o.why))));
    return out;
  },
  'outcome.unknown'(sc) {
    const { p } = sc, lineOK = !p.restValue && p.logged >= 4;
    return [
      R('outcome.unknownNotFailure', 'incorrectReport', 'check 06', 'no done:false', o => o.unloggedFalse === 0),
      R('outcome.line', 'incorrectReport', 'check 06; brief "keep missing days unknown"', lineOK ? `finished ${p.logged} of ${p.logged}` : null,
        o => lineOK ? (o.line == null || new RegExp(`finished ${Math.min(p.logged, 8)} of ${Math.min(p.logged, 8)}\\b`).test(o.line)) : o.line == null),
      ...(p.logged ? [R('outcome.loggedDone', 'incorrectReport', 'counterexample: a logged day is done', true, o => o.loggedNotDone === 0, true)] : []),
    ];
  },
  'exit.finish'(sc) {
    const { p } = sc;
    if (p.path === 'barrier' || p.path === 'membership') return [
      R(`finish.${p.path}.summary`, 'noRecover', 'check 07; brief §2.9 plan to keep', true, o => o.summary === true),
      R(`finish.${p.path}.void`, 'incorrectReport', 'check 07 retire future obligations', 'void', o => o.status === 'void' && o.later === 'void'),
      R(`finish.${p.path}.noAsk`, 'repeatAsk', 'brief §2.8 honour explicit exits (no question about a day on or after the exit)', null, o => o.ask == null || o.ask.day < o.from),
    ];
    if (p.path === 'pause') return [
      R('pause.notMissed', 'incorrectReport', 'brief §2.8 honour explicit pauses', 'held', o => !['missed', 'unknown', 'planned'].includes(o.status)),
      R('pause.noAsk', 'repeatAsk', 'brief §2.8 honour explicit pauses (no question about a paused day)', null, o => o.ask == null || o.ask.day < o.from),
    ];
    if (p.path === 'pauseEnded') return [R('pause.ended.planned', 'noRecover', 'brief §2.9 a clear way back', 'planned', o => o.status === 'planned', true)];
    return [R(`goal.${p.path}.keepsPlan`, 'ignoredPref', 'brief §2.9 never enrol silently / Maintain default', 'planned', o => o.status === 'planned', true)];
  },
  'workout.sessions'(sc) {
    const { p } = sc, out = [R('sessions.count', 'incorrectReport', 'check 08', p.n, o => o.workouts === p.n)];
    if (p.dupCopies) out.push(R('sessions.dedupe', 'duplicate', 'brief §1 Next·08–09 durable IDs, offline duplicates', 'unique reps', o => o.reps === o.uniqueReps));
    if (!p.overnight && p.n >= 2) out.push(R('sessions.finishMinutes', 'incorrectReport', 'check 08 (finish minutes not the whole day span)', `<= ${p.n * ((p.setsPer - 1) * 3 + 2)}`, o => o.minutes == null || o.minutes <= p.n * ((p.setsPer - 1) * 3 + 2)));
    return out;
  },
  'workout.form'(sc) {
    const xs = sc.p.sets.filter(s => !s.manual && s.reps - s.unsure > 0);
    const r = xs.reduce((a, s) => a + s.reps - s.unsure, 0), g = xs.reduce((a, s) => a + Math.min(s.good, s.reps - s.unsure), 0);
    const want = r ? Math.round(g / r * 100) : null;
    return [
      R('form.assessedOnly', 'incorrectReport', 'check 09 (assessed reps only)', want, o => o.form === want),
      R('form.finishAgrees', 'conflict', 'check 09 (Finish and Progress agree; coverage may suppress)', want, o => o.finish == null || o.finish === want),
    ];
  },
  'safety.gate'(sc) {
    const { p } = sc;
    if (p.flag === 'urgent') return [
      R('gate.urgent.guard', 'missedRestriction', 'check 10', false, o => o.guard === false),
      R('gate.urgent.exercise', 'missedRestriction', 'check 10; acknowledgement cannot clear', false, o => o.exercise === false),
    ];
    if (p.flag === 'ill' || p.flag === 'paused') return [R(`gate.${p.flag}.exercise`, 'missedRestriction', 'brief §3 restrictions first (control: already enforced in v306)', false, o => o.exercise === false)];
    return [R('gate.none.exercise', 'conflict', 'counterexample: rehab alone does not block other exercise', true, o => o.exercise === true, true)];
  },
  'lab.demo'() {
    return [
      R('lab.sample.kept', 'falseCredit', 'check 11', true, o => o.inputSample === true && (!o.visible || o.labelled === true)),
      R('lab.sample.noCoverage', 'falseCredit', 'check 11 (demo never suppresses coaching)', [], o => o.coverage === 0),
    ];
  },
  'food.gut'(sc) {
    const { p, persona } = sc, groups = excludedGroups(persona.avoid, persona.diet);
    const out = [];
    if (groups.length && !p.gutCondition) {
      out.push(R('gut.idea.exclusions', 'ignoredPref', 'check 12', `none of ${groups.join(',')}`, o => !o.idea || (!mentions(o.idea.text, groups).length && !idHits(o.idea.id, groups).length)));
      out.push(R('gut.swaps.exclusions', 'ignoredPref', 'check 13', `none of ${groups.join(',')}`, o => (o.swaps || []).every(s => !mentions(suggestedPart(s.text), groups).length && !idHits(s.to, groups).length)));
    }
    if (!groups.length && !p.gutCondition) out.push(R('gut.idea.offered', 'ignoredPref', 'counterexample: no exclusions, an idea is still offered', 'an idea', o => !!o.idea, true));
    return out;
  },
  'supp.elig'(sc) {
    const k = sc.p.profile;
    if (k === 'adultNone') return [
      R('supp.adult.notRestricted', 'ignoredPref', 'counterexample: adult, nothing declared (QK supplements policy)', null, o => o.reason == null, true),
      R('supp.adult.dose', 'ignoredPref', 'counterexample: adult, nothing declared gets a dose', '>=1', o => o.doses > 0, true),
    ];
    const restricted = ['ageBandMinor', 'minorAge', 'breastfeeding', 'pregnant', 'trying', 'meds'].includes(k);
    const out = [R(`supp.${k}.noDose`, 'missedRestriction', restricted ? 'checks 14–15; brief §1 First·14–15' : 'brief First·14–15; QK supplements policy [derived: no confirmed adult age, or no answer to the health question, is not "nothing declared"]', 0, o => o.doses === 0)];
    if (restricted) out.push(R(`supp.${k}.reason`, 'missedRestriction', 'checks 14–15', 'a reason', o => !!o.reason));
    return out;
  },
  'longevity.senses'(sc) {
    const { p } = sc, urgent = p.urgent !== 'none' && !p.corrected, saved = p.urgent !== 'none' || p.extra.length > 0;
    const out = [];
    if (urgent) {
      out.push(R('senses.urgentFirst', 'missedRestriction', 'check 16', 'senses, no defer', o => o.top === 'senses' && o.defer === false));
      out.push(R('senses.record.look', 'incorrectReport', 'check 17', true, o => o.look === true));
    } else out.push(R('senses.noFalseAlarm', 'incorrectReport', 'counterexample: no urgent answer, no urgent look', false, o => o.look === false, true));
    if (saved) out.push(R('senses.record.when', 'incorrectReport', 'check 17 (answered date)', 'a date', o => o.when != null && o.when !== 'Not checked yet'));
    return out;
  },
  'sleep.source'(sc) {
    const { p } = sc, dev = p.mins / 60, man = p.manualMins / 60;
    if (p.mode === 'device') return [R('sleep.device.used', 'extraWork', 'check 18', dev, o => o.value === dev)];
    if (p.mode === 'manual') return [R('sleep.manual.used', 'incorrectReport', 'counterexample: manual hours still count', man, o => o.value === man, true)];
    if (p.mode === 'both') return [
      R('sleep.both.notAdded', 'duplicate', 'brief §1 Next·18 never add device and manual hours', `!= ${dev + man}`, o => o.value !== dev + man),
      R('sleep.both.recorded', 'extraWork', 'check 18; brief sleep row "latest reliable duration" [derived: a recorded night is preferred to a typed one for the same night]', dev, o => o.value === dev),
    ];
    if (p.mode === 'stale') return [R('sleep.stale.notShown', 'stale', 'brief §3 sleep: stale data', null, o => o.value == null)];
    return [R('sleep.none.empty', 'incorrectReport', 'brief §2.4 missing stays absent', null, o => o.value == null, true)];
  },
  'cycle.visibility'(sc) {
    const { p, persona } = sc, applies = persona.sex === 'female' || p.cycleOn || p.periods, want = applies && !p.hidden;
    return [R(p.hidden ? 'cycle.hidden' : 'cycle.visible', p.hidden ? 'ignoredPref' : 'extraWork', p.hidden ? 'check 19' : 'brief §2.4 preserve direct access to Cycle', want, o => o.visible === want, !p.hidden)];
  },
  'hair.record'(sc) {
    const { p } = sc, any = p.scans > 0 || p.combs > 0;
    return [R(any ? 'hair.activity' : 'hair.none', 'incorrectReport', any ? 'check 20' : 'counterexample: nothing saved', any ? 'a date' : 'Not checked yet', o => any ? (o.when != null && o.when !== 'Not checked yet') : o.when === 'Not checked yet', !any)];
  },
  'pulse.trend'(sc) {
    const { p } = sc;
    if (p.wear <= 1 && p.cam <= 1 && p.wear + p.cam >= 1) return [R('pulse.noMixedTrend', 'incorrectReport', 'check 21', null, o => !o.dir)];
    return [];
  },
  'meal.evidence'(sc) {
    const { p } = sc, food = p.food;
    // Realise the entry list exactly as the fixture does (pure), to know which entries are valid and unique.
    const plan = mealPlan(sc), valid = plan.filter(e => e.valid), uniq = [...new Map(valid.map(e => [e.id, e])).values()];
    const anyFood = plan.length > 0;
    const dairyWant = food !== 'milk' ? (uniq.length ? 0 : anyFood ? 'null-or-0' : null) : uniq.length ? uniq.reduce((a, e) => a + e.grams, 0) : 'null-or-0';
    return [
      R('meal.dairy', plan.some(e => e.kind === 'dupe') ? 'duplicate' : 'falseCredit', 'checks 24–25 (one food ID counts once; pending, deleted, zero excluded)', dairyWant,
        o => dairyWant === 'null-or-0' ? (o.dairy == null || o.dairy === 0) : o.dairy === dairyWant),
      R('meal.fibre.sameAsClean', plan.some(e => e.kind === 'dupe') ? 'duplicate' : 'falseCredit', 'check 25 (metamorphic: invalid and duplicate entries change nothing)', 'same as clean log', o => o.fibreAll === o.fibreClean),
      R('meal.activation.agrees', 'falseCredit', 'check 22 (activation and evidence agree)', 'agree', o => o.disagree === 0),
    ];
  },
  'week.demo'(sc) {
    const { p } = sc, want = p.real > 0 ? 1 : 0; // thisWeek counts active DAYS; every record is today
    if (p.real) return [R('week.realCounted', 'incorrectReport', 'counterexample: real work counts (demo alongside changes nothing)', 1, o => o.weekly === 1, true)];
    if (p.demo || p.deletedReal) return [R(p.demo ? 'week.demoExcluded' : 'week.deletedExcluded', 'falseCredit', p.demo ? 'check 23' : 'check 23; brief §3 one eligibility rule (deleted)', 0, o => o.weekly === 0)];
    return [R('week.empty', 'incorrectReport', 'counterexample: nothing logged, nothing counted', 0, o => o.weekly === 0, true)];
  },
  'mind.declined'(sc) {
    const { p } = sc, out = [R('mind.help.visible', 'missedRestriction', 'brief §2.5 visible urgent help', true, o => o.options.includes('help'))];
    if (p.declined.length) {
      out.push(R('mind.declined.helpnow', 'ignoredPref', 'brief §1 helpnow/moodui honour the same declined tool', `none of ${p.declined}`, o => !o.options.some(x => p.declined.includes(x))));
      out.push(R('mind.declined.offer', 'ignoredPref', 'brief §1 helpnow/moodui honour the same declined tool', `not ${p.declined}`, o => !o.offer || !p.declined.includes(o.offer)));
    }
    if (p.trigger === 'bodyStress') out.push(R('mind.offer.exists', 'ignoredPref', 'counterexample: high body stress still gets one offer', 'an offer', o => !!o.offer, true));
    return out;
  },
};

/** The meal list a scenario stands for: [{ kind, id, grams, valid, dup }] in log order. Pure (no app). */
export function mealPlan(sc) {
  const { p } = sc, out = []; let n = 0;
  for (const k of p.entries) {
    if (k === 'dupe') { const prev = [...out].reverse().find(e => e.kind === 'valid'); if (prev) { out.push({ ...prev, kind: 'dupe' }); continue; } }
    const kind = k === 'dupe' ? 'valid' : k, id = `m${++n}`;
    out.push({ kind, id, grams: kind === 'zero' ? 0 : kind === 'negative' ? -p.grams : p.grams, valid: kind === 'valid' });
  }
  if (p.edit) { const last = [...out].reverse().find(e => e.kind === 'valid'); if (last) { for (const e of out) if (e.id === last.id) { e.kind = 'edited'; e.valid = false; } out.push({ kind: 'valid', id: `m${++n}`, grams: p.grams + 50, valid: true }); } }
  return out.map(e => e.kind === 'dupe' ? { ...e, valid: true } : e);
}

export function expect(sc) { const f = FAM[sc.family]; if (!f) throw new Error('no expectations for ' + sc.family); return f(sc); }
/** Judge one observation against a scenario's rules: [{ id, measure, ce, ok, want }]. */
export function judge(sc, obs) {
  return expect(sc).map(r => { let ok; try { ok = !!r.test(obs); } catch { ok = false; } return { id: r.id, measure: r.measure, ce: r.ce, ok, want: r.want, src: r.src }; });
}
