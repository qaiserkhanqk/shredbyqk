// journey100k: fixtures + probes. Each probe turns a scenario into synthetic phone state, calls the build's REAL modules
// (the same entry points the 28 acceptance checks call, and their callers), and returns plain observations.
// Probes never decide pass/fail: expectations.mjs does, from the scenario alone.
// Must run with process.env.TZ === sc.persona.tz (the worker enforces it): instants are built from local clock fields.
import { todayISO, plannedDays, addISO, weekday, mealPlan } from './expectations.mjs';
import { mealPlan2 } from './expectations-v2.mjs';

const DAY = 864e5;
const at = (sc, h = sc.clock.h, mi = sc.clock.mi, dd = 0) => new Date(sc.clock.y, sc.clock.m - 1, sc.clock.d + dd, h, mi, 0, 0).getTime();
const clone = x => JSON.parse(JSON.stringify(x));
const need = (A, ...ks) => { const miss = ks.filter(k => !A[k]); if (miss.length) { const e = new Error('unavailable: ' + miss.join(',')); e.unavailable = true; throw e; } };
const offline = sc => sc.persona.conn !== 'online';

export const PROBES = {
  'plan.move'(sc, A) {
    need(A, 'PC');
    const { p } = sc, now = at(sc), d0 = todayISO(sc);
    const date = p.legacy ? new Date(now).toDateString() : d0;
    const session = { id: `${date}:s:0`, date, kind: p.kind, minutes: p.minutes, items: [{ id: 'squat', sets: 3, main: true }, { id: 'row', sets: 3 }] };
    const urgent = p.variant === 'urgent' || sc.persona.restriction === 'urgent';
    const signals = [{ level: 'choice', source: 'person' }, ...(urgent ? [{ level: 'urgent' }] : [])];
    const prop = A.PC.propose({ session, planRev: 1, signals, locks: p.variant === 'coachLock' ? { coach: 'QK' } : {}, freeDates: p.free.map(n => addISO(sc, n)), now });
    const choice = prop?.options?.includes('move') ? 'move' : 'rest';
    const ctx = { now: p.variant === 'expired' ? now + 7 * 3600e3 : now, planRev: p.variant === 'stale' ? 2 : 1, owner: p.variant === 'account' ? 'acct-B' : 'acct-A', proposalOwner: 'acct-A', started: p.variant === 'started' ? 2 : 0 };
    const res = prop ? A.PC.apply({}, prop, choice, ctx) : null;
    return { options: prop?.options ?? null, move: prop?.after?.move ?? null, applyOk: res ? res.ok : null, reason: res?.reason ?? null };
  },
  'plan.rest'(sc, A) {
    need(A, 'PC', 'OP', 'GATE', 'PMA');
    const { p } = sc, now = at(sc), d0 = todayISO(sc);
    let S = { profile: { planAcceptedAt: now - Math.max(1, sc.stageDays) * DAY - 3600e3 }, plan: { days: plannedDays(sc), ...(sc.persona.planTime ? { time: sc.persona.planTime } : {}) }, sessions: [], checkins: [] };
    const date = p.legacy ? new Date(now).toDateString() : d0;
    const session = { id: `${date}:s:0`, date, kind: 'gym', minutes: 45, items: [{ id: 'squat', sets: 3, main: true }] };
    const prop = A.PC.propose({ session, planRev: 1, signals: [{ level: 'choice', source: 'person' }], freeDates: [addISO(sc, 1), addISO(sc, 2)], now });
    const choice = p.choice === 'restUndo' ? 'rest' : p.choice;
    const saved = A.PC.apply({}, prop, prop.options.includes(choice) ? choice : 'keep', { now, planRev: 1 });
    S.planChange = saved.state;
    if (p.choice === 'restUndo') S.planChange = A.PC.undo(S.planChange, session.id).state;
    if (p.restart || offline(sc)) S = clone(S);
    return { status: A.OP.range(S, d0, d0, now)[0]?.status ?? null, exercise: A.GATE.activityGate(S, { now }).exercise, ask: A.PMA.trainAsk(S, now) };
  },
  'plan.shorter'(sc, A) {
    need(A, 'BR', 'PERS');
    const { p } = sc, now = at(sc), days = plannedDays(sc);
    let S = { ownerUid: 'acct-A', profile: { planAcceptedAt: now - 35 * DAY }, plan: { days }, sessions: [], checkins: [] };
    if (p.budget === 'scalar') S.plan.minutes = p.base;
    if (p.budget === 'map') S.plan.minutes = Object.fromEntries(days.map(d => [d, p.base]));
    const origMinutes = clone(S.plan.minutes ?? null);
    const prop = A.BR.proposal(S, 'time', { scope: 'forward', now });
    const w = weekday(sc), preview = prop?.kind === 'change' ? (typeof prop.after === 'number' ? prop.after : prop.after?.[w] ?? null) : null;
    let commitOk = null, undoOk = null;
    if (p.variant !== 'decline' && prop?.kind === 'change') {
      const rec = A.BR.review(S, prop, now);
      if (p.restart || offline(sc)) S = clone(S);
      const r = A.BR.commit(S, rec, now + 1000, p.variant === 'account' ? { account: 'acct-B' } : {});
      commitOk = r.ok;
      if (p.variant === 'acceptUndo') undoOk = A.BR.undo(S, now + 2000).ok;
    }
    return { preview, cap: A.PERS.minutesFor(S.plan.minutes, null, now), commitOk, undoOk, planMinutes: S.plan.minutes ?? null, origMinutes, kind: prop?.kind ?? null };
  },
  'ask.budget'(sc, A) {
    need(A, 'ASK', 'BR');
    const { p } = sc, now = at(sc), other = p.topic === 'feel' ? 'goal' : 'feel';
    const S = { profile: { startedAt: p.optout === 'dayOne' ? now - 3600e3 : now - Math.max(2, sc.stageDays) * DAY }, prefs: {}, askLog: [], plan: { days: sc.persona.planDays } };
    if (p.optout === 'askNone') S.prefs.askNone = true;
    // 20 Dec 2026 (instrument fix, pre-launch decisions A-E): the app's optional-question ledger names this follow-up
    // 'barrier-recurring' (js/barrier.js ASK_TOPIC.recurring), not 'recurring'. Muting 'recurring' alone muted a key no
    // app code reads, so the 132 ask.muted.recurringFollowUp failures measured the instrument, not the app. The person's
    // "mute this question" is now realised in the app's own key, read from the build (absent in older builds: unchanged).
    if (p.optout === 'muted') S.prefs.mutedTopics = [p.topic, ...(p.topic === 'recurring' && A.BR.ASK_TOPIC?.recurring ? [A.BR.ASK_TOPIC.recurring] : [])];
    if (p.optout === 'listening') S.prefs.listenUntil = now + 3 * 3600e3;
    if (p.optout === 'otherTopicToday') A.ASK.shown(S, other, now - 60e3);
    const allowed = A.ASK.allowed(S, p.topic, now).ok;
    const T = clone(S); A.BR.timeConflict(T, now - p.conflictDaysAgo * DAY - 3600e3);
    const q = A.BR.recurringAsk(T, now);
    let secondTopicAllowed = null;
    if (p.optout === 'none') { const U = clone(S); A.ASK.shown(U, p.topic, now - 60e3); secondTopicAllowed = A.ASK.allowed(U, other, now).ok; }
    return { allowed, recurring: q ? q.line : null, secondTopicAllowed };
  },
  'home.card'(sc, A) {
    need(A, 'TODAY', 'CARD', 'HP');
    const { p, persona } = sc, h = sc.clock.h, hold = ['urgent', 'pain-hold', 'ill'].includes(persona.restriction);
    const step = A.TODAY.nextStep({ hour: h, weekday: weekday(sc), focus: p.focus, plan: { days: p.noTraining ? [] : persona.planDays }, noTraining: p.noTraining,
      calmedToday: p.calmedToday, trainedToday: p.trainedToday, workout: { name: 'Full body', count: 5, minutes: 40 }, ...(hold ? { hold: 'A health hold is on today.', holdStrict: persona.restriction !== 'pain-hold' } : {}) });
    const card = A.CARD.pick({ step, hour: h, feelAnswered: p.feelAnswered, mealsToday: p.meals });
    return { kind: step?.kind ?? null, act: card?.act ?? null, line: card?.line ?? '', why: A.HP.reasonFor(card?.act, step?.kind) || '' };
  },
  'outcome.unknown'(sc, A) {
    need(A, 'BO', 'OP');
    const { p } = sc, now = at(sc, 20, 0), today = A.OP.todayKey(now);
    const S = { profile: { planAcceptedAt: now - 60 * DAY }, plan: { days: [0, 1, 2, 3, 4, 5, 6] }, sessions: [], checkins: [] };
    const changes = [{ rule: 'synthetic', setting: 'intensity', value: p.restValue ? 'rest' : 'lighter' }];
    const days = Array.from({ length: p.n }, (_, k) => addISO(sc, -2 - 2 * k)).reverse(); // oldest first, all before yesterday
    const loggedDays = new Set(days.slice(0, p.logged));
    for (const d of loggedDays) { const [y, m, dd] = d.split('-').map(Number); S.sessions.push({ id: 'set-' + d, at: new Date(y, m - 1, dd, 18, 0).getTime(), ex: 'squat', reps: 8, kg: 20, workoutId: 'w-' + d }); }
    for (const d of days) A.BO.record(S, { day: d, changes }, now);
    const log = A.BO.score(S, now).log, line = A.BO.lighterLine(log, changes, today);
    const unloggedFalse = log.filter(e => !loggedDays.has(e.day) && e.result && e.result.done === false).length;
    const loggedNotDone = log.filter(e => loggedDays.has(e.day) && e.result && e.result.done !== true).length;
    return { unloggedFalse, loggedNotDone, line };
  },
  'exit.finish'(sc, A) {
    need(A, 'OP', 'BR', 'MB', 'PMA');
    const { p } = sc, now = at(sc, 20, 0), d0 = todayISO(sc);
    let S = { profile: { planAcceptedAt: now - 35 * DAY }, plan: { days: [0, 1, 2, 3, 4, 5, 6] }, sessions: [], checkins: [] };
    if (p.path === 'barrier') A.BR.goalChoice(S, 'finish', now);
    else if (p.path === 'membership') A.MB.afterGoal(S, 'finish', now);
    else if (p.path === 'routine') A.BR.goalChoice(S, 'routine', now);
    else if (p.path === 'new') A.MB.afterGoal(S, 'new', now);
    else if (p.path === 'pause') A.OP.setPause(S, { kind: 'pause', from: d0, until: addISO(sc, p.pauseDays), now });
    else if (p.path === 'pauseEnded') A.OP.setPause(S, { kind: 'pause', from: addISO(sc, -p.pauseDays - 1), until: addISO(sc, -1), now: now - (p.pauseDays + 1) * DAY });
    if (offline(sc)) S = clone(S);
    const t = addISO(sc, 1);
    // 20 Dec 2026 (QK decision A, v2 only): after a finish, opening the app the next day is not reactivation; a real
    // training session the next day is. Optional observation: older builds without memberState report null.
    let stateAfterOpen = null, stateAfterTrain = null;
    try {
      if (A.USAGE?.memberState && (p.path === 'barrier' || p.path === 'membership')) {
        const next = now + DAY, O = clone(S); A.USAGE.track?.(O, 'home_open', { now: next }); A.USAGE.track?.(O, 'home_visit', { now: next });
        stateAfterOpen = A.USAGE.memberState(O, { now: next + 3600e3 }).state;
        const T = clone(S); (T.sessions ||= []).push({ id: 'react-1', at: next, ex: 'squat', reps: 8, kg: 20, workoutId: 'react-w' });
        stateAfterTrain = A.USAGE.memberState(T, { now: next + 3600e3 }).state;
      }
    } catch { stateAfterOpen = stateAfterOpen ?? 'error'; stateAfterTrain = stateAfterTrain ?? 'error'; }
    return { stateAfterOpen, stateAfterTrain, from: p.path === 'pause' ? d0 : p.path === 'pauseEnded' ? addISO(sc, -p.pauseDays - 1) : d0, summary: !!S.goalNext?.summary, status: A.OP.range(S, d0, d0, now)[0]?.status ?? null, later: A.OP.range(S, t, t, now)[0]?.status ?? null, ask: A.PMA.trainAsk(S, now) };
  },
  'workout.sessions'(sc, A) {
    need(A, 'VOL', 'DONE');
    const { p } = sc, sets = [];
    let last = 0;
    for (let j = 0; j < p.n; j++) {
      const overnightStart = p.overnight && j === p.n - 1;
      const start = overnightStart ? at(sc, 23, 50) : at(sc, 6 + j * p.gapH, 0);
      for (let k = 0; k < p.setsPer; k++) { const t = start + k * 3 * 60e3; sets.push({ id: `w${j}-s${k}`, at: t, workoutId: `w${j}`, ex: ['squat', 'bench', 'row'][j % 3], reps: 5 + k, kg: 20 + 5 * j }); last = Math.max(last, t); }
    }
    const uniqueReps = sets.reduce((a, s) => a + s.reps, 0);
    for (let c = 0; c < p.dupCopies; c++) for (const s of sets.slice(0, 2)) sets.push({ ...s });
    const S = { sessions: sets };
    const totals = A.VOL.rollup(clone(S));
    let minutes = null; try { minutes = A.DONE.todaySummary(clone(S), last + 60e3)?.minutes ?? null; } catch { minutes = null; }
    return { workouts: totals.workouts, reps: totals.reps, uniqueReps, minutes };
  },
  'workout.form'(sc, A) {
    need(A, 'FORM', 'VOL');
    const now = at(sc), sets = sc.p.sets.map((s, k) => ({ at: now + k * 60e3, ex: 'squat', reps: s.reps, good: s.good, unsure: s.unsure, ...(s.manual ? { manual: true } : {}) }));
    const fin = A.VOL.workoutSummary(sets);
    // 20 Dec 2026 (QK decision E, v2 only): how many reps were assessed, on Progress and on Finish, and whether reps the
    // camera could not judge hold the weight back (js/progression.js judge). Optional: null on builds without them.
    let assessed = null, cleanOk = null;
    try { assessed = A.FORM.formCoverage ? A.FORM.formCoverage(sets).assessed : null; } catch { assessed = null; }
    try { cleanOk = A.PROG?.judge ? A.PROG.judge(sets.map(s => ({ ...s, kg: 40 })), { reps: 1 }).cleanOk : null; } catch { cleanOk = null; }
    return { form: A.FORM.formScore(sets), finish: fin.form, assessed, finishAssessed: fin.formCoverage?.assessed ?? null, cleanOk };
  },
  'safety.gate'(sc, A) {
    need(A, 'RG', 'GATE', 'OP');
    const { p } = sc, now = at(sc), d0 = todayISO(sc);
    const flagAck = p.flag === 'urgent' ? { level: 'urgent', at: now - 3600e3, hits: ['synthetic warning'], ...(p.acknowledged ? { acknowledgedAt: now - 1800e3 } : {}) } : null;
    let S = { rehab: { active: { startedAt: now - 5 * DAY, ...(flagAck ? { flagAck } : {}), ...(p.flag === 'paused' ? { paused: { at: now - 3600e3, where: 'Session stopped' } } : {}) } }, plan: { days: sc.persona.planDays }, sessions: [] };
    if (p.flag === 'ill') S.dayBrain = { days: { [d0]: { ill: true } } };
    if (p.restart || offline(sc)) S = clone(S);
    const guard = A.RG.progressionGuard({ redFlag: S.rehab.active.flagAck || null });
    return { guard: guard.allowed, exercise: A.GATE.activityGate(S, { now }).exercise };
  },
  'lab.demo'(sc, A) {
    need(A, 'LAB');
    const M = A.LAB, { p } = sc, now = at(sc), age = Math.max(18, sc.persona.age);
    const db = M.demoDb({ name: 'Synthetic ' + sc.id, age, ageSetAt: now }, now);
    const athlete = M.athleteOf(db, M.LOCAL_ME)[0];
    db.athletes = db.athletes.map(a => a.id === athlete.id ? M.giveAdultConsent(a, now) : a);
    const result = M.sampleResult(p.preset, { kneeL: p.kneeL, kneeR: p.kneeR, hipAddL: 13, trunkLean: p.trunk });
    const pending = M.addTest(db, { athleteId: athlete.id, by: M.LOCAL_ME, result, preset: p.preset, now });
    const released = M.approve(pending.db, M.LOCAL_COACH, pending.test.id, { now });
    const reports = M.athleteView(released, M.LOCAL_ME).reports, sample = reports.find(r => r.testId === pending.test.id);
    return { inputSample: pending.test.sample === true, visible: !!sample, labelled: sample?.sample === true, coverage: M.coachCovers(reports, now).kinds.length };
  },
  'food.gut'(sc, A) {
    need(A, 'GUT');
    const { p, persona } = sc, now = at(sc);
    const S = { profile: { age: Math.max(18, persona.age), ...(p.gutCondition ? { conditions: ['IBS'] } : {}) },
      food: { restrict: { avoid: persona.avoid, noTags: [], diet: persona.diet }, diet: persona.diet, log: p.log.map((name, k) => ({ id: 'g' + k, at: now - k * 3600e3, name })) } };
    const wk = A.GUT.week(S, { now, tz: sc.persona.tz }), idea = A.GUT.nextIdea(S, wk, { now });
    return { idea: idea ? { id: idea.id ?? null, text: idea.text ?? '' } : null, swaps: A.GUT.plate(p.plate, S).swaps.map(s => ({ to: s.to, text: s.text })) };
  },
  'supp.elig'(sc, A) {
    need(A, 'SUPP');
    const { p, persona } = sc, adult = Math.max(18, Math.min(persona.age, 70)), minor = 13 + (sc.i % 5);
    const profile = {
      adultNone: { age: adult, healthConfirmedNone: true }, ageBandMinor: { ageBand: 'under18' }, minorAge: { age: minor, healthConfirmedNone: true },
      breastfeeding: { age: adult, breastfeeding: true, healthConfirmedNone: true }, pregnant: { age: adult, pregnant: true, healthConfirmedNone: true },
      trying: { age: adult, tryingToConceive: true, healthConfirmedNone: true }, meds: { age: adult, health: { bpMeds: true } }, unconfirmed: { age: adult }, noAge: { healthConfirmedNone: true },
    }[p.profile];
    const ctx = A.SUPP.contextOf({ profile: { ...profile, sex: persona.sex === 'male' ? 'male' : 'female' } });
    const g = A.SUPP.guide({ ...ctx, trainDays: p.trainDays, goal: p.goal, sex: persona.sex });
    return { reason: A.SUPP.restrictedBy(ctx), doses: (g.items || []).filter(i => isDoseLike(i.dose)).length };
  },
  'longevity.senses'(sc, A) {
    need(A, 'BIO', 'LG');
    const { p } = sc, now = Date.now(), answers = {};
    for (const x of p.extra) answers[x] = true;
    if (p.urgent !== 'none') answers[p.urgent] = !p.corrected;
    const S = { senses: { at: now - 3600e3, answers }, ...(p.vitals ? { vitals: [{ kind: 'hr', at: now - 2 * DAY, bpm: 64 }] } : {}) };
    const tiles = A.BIO.tiles(S), top = A.LG.startHere(tiles, { now, deferred: {}, S }), row = A.LG.records(tiles, S).find(x => x.id === 'senses');
    return { top: top?.go ?? null, defer: top?.defer ?? null, look: !!row?.look, when: row?.when ?? null };
  },
  'sleep.source'(sc, A) {
    need(A, 'BRAIN', 'HC');
    const { p, persona } = sc, now = at(sc, Math.max(sc.clock.h, 9), 0), nights = {}, readiness = [];
    const shift = p.mode === 'stale' ? 10 : 0;
    for (let i = 0; i < p.nights; i++) {
      const end = at(sc, 6, 30, -(i + shift)), wake = new Date(end), label = `${wake.getFullYear()}-${String(wake.getMonth() + 1).padStart(2, '0')}-${String(wake.getDate()).padStart(2, '0')}`;
      if (['device', 'both', 'stale'].includes(p.mode)) nights[label] = { asleepMin: p.mins, end, start: end - p.mins * 60e3, tz: -wake.getTimezoneOffset() };
      if (['manual', 'both'].includes(p.mode)) readiness.push({ at: end + 3600e3, sleepH: p.manualMins / 60 });
    }
    const user = { health: { data: { nights } }, readiness, sessions: [], ...(persona.wearable === 'none' && p.mode !== 'manual' ? {} : {}) };
    const tile = A.HC.scoreTiles({}, A.BRAIN.brainScore(user, now), user).find(t => t.key === 'sleep');
    // 20 Dec 2026 (QK decision D, v2 only): the same typed hours saved as an explicit correction of the device's night
    // (the morning card's prefilled device hours changed by the person: readiness[].sleepFix) must win.
    let correctedValue = null;
    if (p.mode === 'both') {
      const fixed = { ...user, readiness: readiness.map(r => ({ ...r, sleepFix: { from: p.mins / 60, at: r.at } })) };
      correctedValue = A.HC.scoreTiles({}, A.BRAIN.brainScore(fixed, now), fixed).find(t => t.key === 'sleep')?.value ?? null;
    }
    return { value: tile?.value ?? null, text: tile?.text ?? null, correctedValue };
  },
  'cycle.visibility'(sc, A) {
    need(A, 'BIO', 'LG');
    const { p, persona } = sc, now = Date.now();
    const S = { profile: { age: Math.max(18, persona.age), ...(persona.sex !== 'unstated' ? { sex: persona.sex, gender: persona.sex === 'female' ? 'woman' : 'man' } : {}) },
      prefs: { cycleHidden: p.hidden }, ...(p.cycleOn || p.periods ? { cycle: { ...(p.cycleOn ? { on: true } : {}), ...(p.periods ? { periods: [{ start: now - 20 * DAY }] } : {}) } } : {}) };
    return { visible: A.LG.records(A.BIO.tiles(S), S).some(x => x.id === 'cycle') };
  },
  'hair.record'(sc, A) {
    need(A, 'BIO', 'LG', 'SCALP');
    const { p } = sc, now = Date.now();
    const scans = Array.from({ length: p.scans }, (_, k) => A.SCALP.record({ id: `syn-${k}`, at: now - (k * 14 + 1) * DAY, view: p.view, q: { light: { mean: 120 }, sharp: 100 }, measures: { share: 0.2 } }));
    const S = { beauty: { hair: { counts: p.combs ? [{ at: now - 3 * DAY, n: 40 }] : [], scalp: { scans } } } };
    const row = A.LG.records(A.BIO.tiles(S), S).find(x => x.id === 'hair');
    return { when: row?.when ?? null };
  },
  'pulse.trend'(sc, A) {
    need(A, 'BIO', 'LG');
    const { p } = sc, now = Date.now(), daily = {}, vitals = [];
    const dk = t => new Date(t).toISOString().slice(0, 10);
    for (let k = 0; k < p.wear; k++) daily[dk(now - (3 + k * p.daysApart) * DAY)] = { value: 60 + 6 * k };
    for (let k = 0; k < p.cam; k++) vitals.push({ kind: 'hr', at: now - (1 + k * p.daysApart) * DAY, bpm: 80 - 7 * k });
    const S = { ...(p.wear ? { health: { data: { daily: { resting_hr: daily } } } } : {}), vitals };
    const pulse = A.LG.whatChanged(A.BIO.tiles(S), now).items.find(x => x.id === 'heart');
    return { dir: pulse?.dir ?? null };
  },
  'meal.evidence'(sc, A) {
    need(A, 'EV', 'FA', 'PAT', 'NUT', 'GUT');
    const { p } = sc, now = Date.now(), key = A.PAT.dayKey(now), food = p.food;
    const mk = e => {
      const base = { id: e.id, at: now, ref: { t: 'ing', id: food }, name: food === 'milk' ? 'Milk' : 'Oats', opts: { grams: e.grams }, kcal: food === 'milk' ? 120 : 190, protein: 6, ...(food === 'oats' ? { fibre: 5 } : {}) };
      if (e.kind === 'deleted' || e.kind === 'edited') base.deleted = true;
      if (e.kind === 'pending') base.confirmed = false;
      if (e.kind === 'demo') base.demo = true;
      if (e.kind === 'noKcal') delete base.kcal;
      return base;
    };
    const plan = mealPlan(sc), log = plan.map(mk), clean = [...new Map(plan.filter(e => e.valid).map(e => [e.id, mk(e)])).values()];
    const dairy = A.PAT.lifestyleDays({ food: { log } }, A.NUT, [key])[key].dairy;
    const fib = l => A.GUT.week({ food: { log: l } }, { now }).fibre.avg;
    const disagree = log.filter(e => A.FA.genuineMeal(e, now) !== (A.EV.recordWhy('meal', e, now) === null && !!e.ref)).length
      + log.filter(e => (e.opts.grams <= 0) && A.FA.genuineMeal(e, now)).length;
    // 20 Dec 2026 (QK decision C, v2 only): a real entry with a valid positive portion but no calorie data counts for
    // activation and food patterns; its calories stay unknown (never invented, never 0). clean2: v2's clean log.
    const plan2 = mealPlan2(sc), clean2 = [...new Map(plan2.filter(e => e.valid).map(e => [e.id, mk(e)])).values()];
    let kcalDay = null, kcalUnknown = null;
    try { const t = A.NUT.dayTotals(log, now); kcalDay = Number.isFinite(t.kcal) ? t.kcal : String(t.kcal); kcalUnknown = t.unknown ?? null; } catch { kcalDay = 'error'; }
    return { dairy, fibreAll: fib(log), fibreClean: fib(clean), fibreClean2: fib(clean2), disagree, genuine: log.map(e => A.FA.genuineMeal(e, now)), kcalDay, kcalUnknown };
  },
  'week.demo'(sc, A) {
    need(A, 'STORE');
    const { p } = sc, now = Date.now(), sessions = [];
    for (let k = 0; k < p.demo; k++) sessions.push({ at: now, reps: 6, demo: true });
    for (let k = 0; k < p.real; k++) sessions.push({ id: 'r' + k, at: now, reps: 6, kg: 20, ex: 'squat' });
    for (let k = 0; k < p.deletedReal; k++) if (!p.real) sessions.push({ id: 'd' + k, at: now, reps: 6, deleted: true });
    return { weekly: A.STORE.thisWeek({ sessions, checkins: [] }) };
  },
  'mind.declined'(sc, A) {
    need(A, 'HN', 'MA');
    const { p } = sc, now = at(sc), S = { mindTools: {}, moodLog: [] };
    for (const id of p.declined) A.HN.answer(S, id, 'off', now - DAY);
    if (p.trigger === 'lowRun') for (let k = 6; k >= 0; k--) { const day = addISO(sc, -k); S.moodLog.push({ day, mood: 1, at: now - k * DAY }); }
    const o = A.MA.offer(S, now, p.trigger === 'bodyStress' ? { bodyStress: 'high' } : {});
    return { options: A.HN.options(S).map(x => x.id), offer: o?.tool ?? null };
  },
};

// A dose the person could act on: a number with a unit (kept in step with expectations.isDose, which judges it).
function isDoseLike(d) { return typeof d === 'string' && !/no dose/i.test(d) && /\d[\d,.–-]*\s*(mg|g|iu|µg|mcg)\b/i.test(d); }

/** Run one scenario: { obs } or { unavailable } or { error }. */
export function probe(sc, A) {
  const f = PROBES[sc.family]; if (!f) return { error: 'no probe for ' + sc.family };
  try { return { obs: f(sc, A) }; }
  catch (e) { return e?.unavailable ? { unavailable: String(e.message) } : { error: String(e?.stack || e).split('\n').slice(0, 3).join(' | ').slice(0, 300) }; }
}
