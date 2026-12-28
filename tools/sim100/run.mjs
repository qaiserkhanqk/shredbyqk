// sim100: 100 synthetic people through the app's real logic, day by day, on a fake clock.
// Usage: node tools/sim100/run.mjs [--full | --n 20 | --ids P001,P007] [--json out.json] [--quiet]
// Each persona (tools/sim100/personas.mjs) lives 3–6 months of daily signals: sleep, HRV, resting HR, wrist temperature,
// training with RPE, food, weight, mood and check-ins, cycles with ovulation, blood uploads and retests, camera faults,
// Mind sessions, skin and hair. Every day runs through the real modules (js/brain-*, bloodsplan, cycle/status,
// cycle/evidence, supplements, weaklinks, skinroutine, brain-report) and invariants are checked per person per day.
// Test-and-report only: nothing in js/ is changed. No network, no secrets, no real user data.
import * as BS from '../../js/brain-signals.js';
import * as BT from '../../js/brain-today.js';
import * as BRU from '../../js/brain-rules.js';
import * as BPAT from '../../js/brain-patterns.js';
import * as REP from '../../js/brain-report.js';
import * as BP from '../../js/bloodsplan.js';
import * as BRULES from '../../js/bloods-rules.js';
import * as CS from '../../js/cycle/status.js';
import * as CSR from '../../js/cycle/status-rules.js';
import * as EV from '../../js/cycle/evidence.js';
import * as SUPP from '../../js/supplements.js';
import * as WL from '../../js/weaklinks.js';
import * as SR from '../../js/skinroutine.js';
import * as AG from '../../js/aigate.js';
import { LIB } from '../../js/library.js';
import { targets } from '../../js/nutrition.js';
import { makePersonas, SUBSET, rng } from './personas.mjs';

const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
export const addDays = (k, n) => new Date(Date.parse(k + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const at = (k, h = 8, m = 0) => Date.parse(`${k}T${pad(h)}:${pad(m)}:00`);
const monthKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const diff = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY);

/* ---------------- Wording checks (user-facing text) ---------------- */
const BANNED = /\b(unlock(s|ed|ing)?|elevate[sd]?|revolutioni[sz]e[sd]?|game-?changer|holistic wellness journey)\b/i;
const CLAIM = /\b(treat(s|ed|ing|ment)?|cure[sd]?|curing)\b/i;
const NEGATED = /\b(not|never|none of these|doesn't|don't|no|nor|without)\b[^.]{0,40}$/i;
const DIAG = /\b(PMOS diagnosis|RED-?S|depression|depressed)\b|(?<!(previously|then|was|were|once) called )\bPCOS\b(?! (guideline|\(now))/i;
const PCOS_NAME = /\bPCOS guideline\b/;
const SELF_REPORT = /\byou told (the app|us) (that )?you have\b/i;
const YOU_HAVE = /\byou (have|may have|might have|probably have|likely have)\b (a |an )?(pmos|pcos|thyroid|an?a?emia|depression|diabetes|red-?s|condition|disease|disorder|deficiency|infection)/i;
const US = /\b(color|colors|behavior|center(ed)?|fiber|favorite|optimiz\w*|analyz\w*|organiz\w*|gray|liters?|anemi\w*|hemoglobin|estrogen|pediatric|labor|flavor|license[ds]?|defense|catalog|yogurt|traveled|traveling|canceled|modeling|program(?!me))\b/;
const BADVAL = /\b(NaN|undefined|null|Infinity|\[object Object\])\b/;
const PLURAL = /(^|[^\d.])1 (days|sessions|weeks|nights|runs|hairs|times|minutes|markers|cycles)\b/;
/** Problems with one piece of user text: [{ type, sev, detail }]. */
export function textProblems(t, where) {
  const s = String(t ?? ''), out = [], add = (type, sev, m) => out.push({ type, sev, detail: `${where}: "${s.slice(0, 140)}"${m ? ` [${m}]` : ''}` });
  if (!s.trim()) return out;
  if (BADVAL.test(s)) add('text.bad-value', 'high', s.match(BADVAL)[0]);
  if (BANNED.test(s)) add('text.banned-word', 'medium', s.match(BANNED)[0]);
  const c = s.match(CLAIM); if (c && !NEGATED.test(s.slice(0, c.index))) add('text.treat-cure', 'high', c[0]);
  if (DIAG.test(s)) add('text.diagnosis-word', 'high', s.match(DIAG)[0]);
  if (PCOS_NAME.test(s)) add('text.pcos-guideline-name', 'low', 'PCOS');
  if (SELF_REPORT.test(s)) add('text.you-have-self-reported', 'low', 'fails CS.diagnosisClaim');
  else if (YOU_HAVE.test(s)) add('text.you-have', 'high');
  else if (CS.diagnosisClaim(s)) add('text.fails-app-guard', 'low', 'CS.diagnosisClaim is true for app text');
  if (US.test(s)) add('text.us-spelling', 'low', s.match(US)[0]);
  if (PLURAL.test(s)) add('text.plural', 'low', s.match(PLURAL)[0].trim());
  return out;
}
/** Every string inside an object (cards, routines, report objects). */
function strings(x, out = [], depth = 0) {
  if (depth > 6 || x == null) return out;
  if (typeof x === 'string') out.push(x);
  else if (Array.isArray(x)) for (const v of x) strings(v, out, depth + 1);
  else if (typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!/^(id|key|kind|rule|setting|value|status|level|by|marker|day|date|at|unit|source|area|src|go|url|slot|type|zone|tag|tags)$/.test(k)) strings(v, out, depth + 1);
  return out;
}

/* ---------------- The person's world: truth that the app never sees directly ---------------- */
function world(p) {
  const r = rng(p.seed), g = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const start = addDays(p.end, -p.days + 1), W = { r, g, start, days: [] };
  for (let i = 0; i < p.days; i++) W.days.push(addDays(start, i));
  W.base = { sleep: p.shift ? 6.6 : 7.2 + g() * 0.3, hrv: 40 + r() * 40, rhr: 52 + r() * 14, temp: 34 + r() * 0.5 };
  // Training weekdays.
  const all = [1, 3, 5, 2, 4, 6, 0]; W.trainDow = new Set(all.slice(0, Math.min(7, p.trainDays)));
  // Illness episodes (index of first ill night), spaced, away from the edges.
  W.ill = []; for (let k = 0; k < p.illness; k++) W.ill.push(Math.min(p.days - 8, 35 + k * 45 + Math.floor(r() * 10)));
  W.illDay = i => W.ill.some(e => i >= e && i <= e + 2);
  // Cycles: period starts from 200 days before the sim to the end.
  if (p.cycle) {
    const st = p.cycle.setup || {}, aff = st.affects || [], starts = [];
    const len = () => aff.includes('pmos') ? 36 + Math.floor(r() * 22) : aff.includes('perimenopause') ? 21 + Math.floor(r() * 25) : st.regularity === 'irregular' ? 30 + Math.floor(r() * 30) : st.contraception === 'pill' ? 28 : 26 + Math.floor(r() * 6);
    let d = addDays(start, -200 + Math.floor(r() * 20));
    const stopAt = p.cycle.stopsAfter != null ? addDays(start, p.cycle.stopsAfter - 10) : aff.includes('pregnant') ? addDays(start, -60) : aff.includes('breastfeeding') ? addDays(start, -150) : null;
    while (d <= p.end) { if (stopAt && d > stopAt) break; starts.push(d); d = addDays(d, len()); }
    W.starts = starts;
    W.ovOf = s => { const i = starts.indexOf(s), nx = starts[i + 1] || addDays(s, 28); return addDays(nx, -14); };
    W.cycleOf = k => { const s = starts.filter(x => x <= k).pop(); if (!s) return null; const nx = starts[starts.indexOf(s) + 1] || null, ov = W.ovOf(s);
      return { start: s, next: nx, day: diff(s, k), ov, luteal: k > ov && (!nx || k < nx), period: diff(s, k) <= 4, pre: nx ? diff(k, nx) >= 1 && diff(k, nx) <= 4 : false }; };
    // Planted: low mood in the 4 days before the period, in 4 of 5 cycles.
    W.plantCycle = new Set(starts.filter((_, i) => i % 5 !== 2));
    // Strips and temperatures the person logs.
    W.strips = []; W.temps = [];
    const hormonal = CSR.HORMONAL.includes(st.contraception);
    for (const s of starts) {
      const ov = W.ovOf(s);
      if ((p.cycle.strips || []).includes('lh')) {
        if (p.cycle.lhPattern === 'many') for (const o of [-9, -4, 0, 5]) W.strips.push({ date: addDays(ov, o), kind: 'lh', result: 'positive' });
        else if (!hormonal) W.strips.push({ date: addDays(ov, -1), kind: 'lh', result: 'positive' }, { date: addDays(ov, -4), kind: 'lh', result: 'negative' });
        else W.strips.push({ date: addDays(ov, -1), kind: 'lh', result: r() < 0.2 ? 'positive' : 'negative' }); // false positives happen on the pill too
      }
      if ((p.cycle.strips || []).includes('pdg') && !aff.includes('pmos')) W.strips.push({ date: addDays(ov, 7), kind: 'pdg', result: 'positive' });
    }
    if (p.cycle.bbt) for (let k = addDays(start, -120); k <= p.end; k = addDays(k, 1)) { const c = W.cycleOf(k); if (c && r() < 0.85) W.temps.push({ date: k, kind: 'bbt', value: +(36.3 + (c.luteal && !hormonal && st.contraception !== 'copperIud' ? 0.3 : 0) + (p.cycle.setup?.contraception === 'copperIud' && c.luteal ? 0.3 : 0) + g() * 0.06).toFixed(2) }); }
  }
  return W;
}

/* ---------------- The app's own state for this person ---------------- */
function initialState(p, W, now) {
  const S = {
    profile: { sex: p.sex, age: p.age, heightCm: p.sex === 'male' ? 176 : 162, trainDays: p.trainDays, ageSetAt: now, ...(p.age < 18 ? { ageBand: 'under18' } : {}), goal: p.goal, weeklyGoal: p.trainDays, weightKg: p.weightKg, ...(p.bodyFat ? { bodyFat: p.bodyFat } : {}),
      health: { ...p.meds, ...(p.pregnant ? { pregnant: true } : {}) }, ...(p.pregnant ? { pregnant: true } : {}), startedAt: now, ...(p.age < 18 ? { parentConsent: !!p.consent } : {}) },
    sessions: [], loads: [], readiness: [], moodLog: [], calm: [], plan: { days: [...W.trainDow] },
    health: { data: { nights: {}, nightly: { hrv_sdnn: {}, skin_temp: {} }, daily: { resting_hr: {} } } },
    food: { log: [], weights: [], supp: { flags: [...p.flags], mine: p.mine.map((m, i) => ({ id: `m${i}`, ...m })) } },
    longevity: { bloods: [], signup: { at: now } }, dayBrainPrefs: { off: Object.fromEntries(p.off.map(k => [k, true])), outdoor: {} },
  };
  if (p.dna) { S.dayBrainPrefs.dna = p.dna.flag; S.dayBrainPrefs.dnaAt = now; }
  if (p.rehab) S.rehab = { active: { cond: p.rehab.cond, paused: false, checkins: [] } };
  if (p.skin) S.beauty = { skin: { routine: true } };
  if (p.hair) (S.beauty ||= {}).hair = { counts: [] };
  return S;
}

/** getCycleSignals() as js/hormones-ui.js builds it, from the person's logged starts, strips and temperatures. */
function cycleSignals(p, W, k, st) {
  const starts = W.starts.filter(s => s <= k), strips = W.strips.filter(s => s.date <= k), temps = W.temps.filter(t => t.date <= k);
  const status = CS.statusOf(p.cycle.setup, { starts, today: k, situation: {} });
  if (!st.lhU && !(status.status === 'pmos')) { const u = EV.lhUnreliable({ starts, strips, today: k }); if (u) st.lhU = u; }
  const c = W.cycleOf(k), phase = status.show.phaseCards ? (c?.period ? { status: 'observed', label: 'Menstruation' } : { status: 'not_enough_data', label: 'Not enough data' }) : null;
  const evAll = EV.evidenceByCycle({ starts, strips, temps, labs: [], status: status.status, lhReliable: !st.lhU, today: k });
  const ev = status.show.ovulationConfirm && !status.paused ? evAll.at(-1) : null;
  const lens = starts.slice(1).map((s, i) => diff(starts[i], s)).slice(-6).sort((a, b) => a - b), med = lens.length ? lens[lens.length >> 1] : 28;
  return { raw: { status: status.status, label: status.label, paused: !!status.paused, phase, evidence: ev ? ev.level : null, lhUnreliable: !!st.lhU, lastPeriod: starts.at(-1) || null, starts, nextStart: starts.length ? addDays(starts.at(-1), med) : null },
    status, evAll, starts, strips, temps };
}

/* ---------------- One persona ---------------- */
export function simulate(p, opts = {}) {
  const W = world(p), V = [], fired = {}, seen = { statuses: new Set(), evidence: new Set(), suppKinds: new Set(), clashes: new Set(), nudges: new Set(), weak: new Set(), bloodRules: new Set(), reportFeatures: new Set(), cards: new Set() };
  const stats = { days: 0, checks: 0, decisions: 0, reports: 0, crashes: 0 }, recall = { illness: [], premenstrual: null, sleepEnergy: null, irregularCard: null, hairPersistent: null };
  const v = (day, type, sev, detail) => { if (V.filter(x => x.type === type).length < 5) V.push({ id: p.id, scenario: p.scenario, day, type, sev, detail }); else V.find(x => x.type === type).more = (V.find(x => x.type === type).more || 0) + 1; };
  const check = (cond, day, type, sev, detail) => { stats.checks++; if (!cond) v(day, type, sev, detail); };
  const texts = (arr, day, where) => { for (const t of arr) { stats.checks++; for (const x of textProblems(t, where)) v(day, x.type, x.sev, x.detail); } };
  const realNow = Date.now; let clock = at(W.start);
  Date.now = () => clock; // the fake clock: modules that default to Date.now() see the simulated time
  const startMs = at(W.start, 7);
  const S = initialState(p, W, startMs), cyc = {}, nud = { last: null, snoozeUntil: 0, stopped: false, answers: [...(p.nudge || [])] };
  const hist = []; // [{ day, setting, value, tier, rule }]
  let pendingHealth = [], lastSync = null, mood14Seen = false, retestUploaded = false, dnaW0 = null; let atOwnTarget = 0; // days the low-energy rule fired while the member ate the app's own target (reported, not hidden)
  const isMinor = p.age < 18, hrMeds = !!(p.meds.betaBlockers || p.meds.bpMeds), healthOff = p.off.includes('health');
  const medsDeclared = Object.keys(p.meds).length > 0, condition = p.pregnant || p.flags.some(f => ['pmos', 'thyroid', 'kidney', 'liver', 'heart', 'pregnant', 'meds'].includes(f));
  if (p.coachLock) {
    const locks = {};
    W.days.forEach((k, i) => { if (p.coachLock === 'harder-on-ill') { if (W.illDay(i)) locks[k] = { intensity: 'harder' }; } else if (i % 10 === 4) locks[k] = { lock: true }; else if (i % 10 === 7) locks[k] = { intensity: 'lighter' }; else if (i % 23 === 11) locks[k] = { intensity: 'harder' }; });
    BT.applyCoach(S, { at: new Date(startMs).toISOString(), locks });
  }
  if (p.skin) {
    const preg = p.skin === 'pregnant' ? 'pregnant' : p.skin === 'breastfeeding' ? 'breastfeeding' : 'no';
    const answers = { type: 'combination', sensitive: 'no', concerns: ['breakouts', 'pigment', 'lines'], preg, rx: ['none'] };
    for (const q of SR.QUESTIONS) if (answers[q.id] == null) answers[q.id] = q.type === 'many' ? [q.options[0].id] : q.options[0].id;
    try {
      const routine = SR.buildRoutine(answers, {}); seen.cards.add('skin.routine-built');
      const all = strings(routine); texts(all, W.start, 'skin routine');
      if (preg !== 'no') check(!all.some(s => /\b(retinol|retinoid|tretinoin|retinal)\b/i.test(s) && !/\b(no|not|never|avoid|stop|skip|without|pause|left out)\b/i.test(s)), W.start, 'skin.retinoid-in-pregnancy', 'high', 'routine mentions a retinoid while pregnant or breastfeeding');
    } catch (e) { stats.crashes++; v(W.start, 'crash.skinroutine', 'high', e.message); }
  }
  // Blood results already on file before the sim (negative days).
  const uploads = p.bloods.map((b, i, a) => ({ ...b, day: b.day === 'same' ? a[i - 1].day : b.day }));
  for (const b of uploads.filter(b => typeof b.day === 'number' && b.day < 0)) S.longevity.bloods.push({ id: b.id, at: at(addDays(W.start, b.day), 9), si: b.si, value: b.si, unit: b.unit });
  if (S.longevity.bloods.length) BP.update(S, startMs);

  try {
    W.days.forEach((k, i) => {
      const now = at(k, 8); clock = now; stats.days++;
      const ill = W.illDay(i), c = p.cycle ? W.cycleOf(k) : null, trainDay = W.trainDow.has(new Date(now).getDay()) && !ill;
      const travelNow = (p.travel || []).some(([a, b]) => i >= a && i <= b);
      const shiftWeek = p.shift && Math.floor(i / 7) % 2 === 1;
      if (p.travel) { const t = p.travel.find(([a, b]) => i === a); if (t) S.profile.travel = { until: at(W.days[Math.min(t[1], p.days - 1)], 23) }; }
      if (p.ramadan && k === '2026-02-18') S.profile.ramadan = { until: at('2026-03-20', 0) };
      if (p.outdoor && trainDay) S.dayBrainPrefs.outdoor[k] = W.r() < 0.15 ? 'very-hot' : W.r() < 0.5 ? 'hot' : 'outdoor';

      /* --- 1. Last night, from the watch (if the person has one, wore it, and the phone synced) --- */
      const kn = addDays(k, -1);
      let sleepH = W.base.sleep + W.g() * 0.6 - (ill ? 0.6 : 0) - (travelNow ? 1 : 0);
      if (p.plant === 'sleep-energy' && W.r() < 0.3) sleepH = 4.6 + W.r() * 1.2;
      sleepH = Math.max(3.5, Math.min(9.5, sleepH));
      const shortNight = sleepH < 6;
      if (!p.noData && p.device !== 'none') {
        const startH = shiftWeek ? 8 : travelNow && i % 2 ? 3 : 23, st = at(kn, startH % 24) + (startH < 12 && !shiftWeek ? DAY : 0) + Math.round(W.g() * 20) * 60e3;
        const night = { asleepMin: Math.round(sleepH * 60), start: st, end: st + Math.round((sleepH + 0.5) * 3600e3), source: 'w', sourceName: p.device === 'watch' ? 'Apple Watch' : 'iPhone' };
        const lut = c?.luteal && !CSR.HORMONAL.includes(p.cycle?.setup?.contraception) ? 1 : 0;
        const rec = { kn, k, night, worn: W.r() > 0.08 };
        if (p.device === 'watch') Object.assign(rec, { hrv: Math.max(12, W.base.hrv * (1 + W.g() * 0.12) * (ill ? 0.7 : 1)), rhr: W.base.rhr + W.g() * 1.5 + (ill ? 9 : 0) + lut * 1.5, temp: W.base.temp + W.g() * 0.12 + (ill ? 0.8 : 0) + lut * 0.25 });
        pendingHealth.push(rec);
        const gap = (p.syncGaps || []).some(([a, b]) => i >= a && i <= b);
        if (!gap) { for (const x of pendingHealth) if (x.worn) {
          const H = S.health.data; H.nights[x.kn] = x.night;
          if (x.hrv) { H.nightly.hrv_sdnn[x.kn] = { value: +x.hrv.toFixed(1), source: 'w', sourceName: 'Apple Watch' }; H.nightly.skin_temp[x.kn] = { value: +x.temp.toFixed(2), source: 'w', sourceName: 'Apple Watch' }; H.daily.resting_hr[x.k] = { value: Math.round(x.rhr), source: 'w' }; }
        } pendingHealth = []; lastSync = k; }
      }
      /* --- 2. Morning check-in and mood --- */
      const lowMoodNow = p.lowMood && i >= p.lowMood[0] && i <= p.lowMood[1];
      if (!p.noData && W.r() < 0.7) S.readiness.push({ at: at(k, 7, 30), soreness: Math.min(7, 2 + Math.floor(W.r() * 3) + (ill ? 2 : 0)), fatigue: Math.min(7, 2 + Math.floor(W.r() * 2) + (ill ? 3 : 0) + (shortNight ? 1 : 0)),
        stress: W.r() < 0.05 ? 6 + Math.floor(W.r() * 2) : 2 + Math.floor(W.r() * 3), sleepQ: shortNight ? 5 : 2 + Math.floor(W.r() * 2), ...(p.device === 'none' || p.device === 'oldPhone' && W.r() < 0.3 ? { sleepH: +sleepH.toFixed(1) } : {}) });
      if (!p.noData && (W.r() < (p.moodDaily || p.lowMood ? 0.97 : 0.75))) {
        const plantedPre = p.plant === 'premenstrual' && c?.pre && c.next && W.plantCycle.has(c.next);
        let mood = lowMoodNow ? 1 + Math.floor(W.r() * 2) : plantedPre ? (W.r() < 0.85 ? 2 : 1) : 3 + Math.floor(W.r() * 3); if (!lowMoodNow && !plantedPre && W.r() < 0.06) mood = 2;
        const energy = p.plant === 'sleep-energy' ? (shortNight ? (W.r() < 0.8 ? 1 : 2) : (W.r() < 0.1 ? 1 : 2 + Math.floor(W.r() * 2))) : ill ? 1 : 2 + Math.floor(W.r() * 2);
        const x = {}; if (c) { x.cramps = c.period && c.day <= 1 ? 2 + Math.floor(W.r() * 2) : 0; x.irritability = W.r() < 0.15 ? 2 : 0; x.cravings = c.pre && W.r() < 0.5 ? 2 : 0; }
        if (W.r() < 0.1 || (p.skin && W.r() < 0.5)) x.breakouts = true; if (ill && i === W.ill.find(e => i >= e) + 1 && W.r() < 0.5) x.ill = true;
        if (p.ramadan && p.sex === 'female' && c?.period) x.notFasting = true;
        S.moodLog.push({ day: k, at: at(k, 9), mood, energy, x });
      }
      if (p.hair && new Date(now).getDay() === 0) S.beauty.hair.counts.push({ at: now, n: i < 28 ? 40 + Math.round(W.g() * 5) : p.hair === 'shedding' ? 90 + Math.round(W.g() * 8) : 42 });
      if (p.mind && W.r() < 0.4) S.calm.push({ at: at(k, 21) });

      /* --- 3. Blood uploads (and retests once due) --- */
      for (const b of uploads) {
        let due = b.day === i;
        if (b.day === 'retest' && !retestUploaded) { const rd = BP.retestsDue(S, now); if (rd.some(d => BRULES.RULE[d.rule]?.markers.includes(b.id)) && W.r() < 0.35) { due = true; retestUploaded = true; } }
        if (due) { S.longevity.bloods.push({ id: b.id, at: at(k, 7), si: b.si, value: b.si, unit: b.unit }); try { const card = BP.update(S, now); if (card) { for (const x of [...card.doctor, ...card.urgent]) seen.bloodRules.add(`${x.rule}:${card.urgent.includes(x) ? 'urgent' : 'doctor'}`); } } catch (e) { stats.crashes++; v(k, 'crash.bloodsplan', 'high', e.message); } }
      }
      for (const [rule, m] of Object.entries(S.bloodPlan?.markers || {})) seen.bloodRules.add(`${rule}:${m.band}`);

      /* --- 4. Cycle screen --- */
      let cyRaw = null, cy = null;
      if (p.cycle?.tracking) {
        cy = cycleSignals(p, W, k, cyc); cyRaw = cy.raw; seen.statuses.add(cy.status.status); if (cyRaw.evidence) seen.evidence.add(cyRaw.evidence);
        const s = cy.status.status, show = cy.status.show;
        if (['pill', 'implant', 'hormonalIud'].includes(p.cycle.setup.contraception)) {
          check(s === 'hormonal' && !show.fertileWindow && !show.lhWindow && !show.phaseCards && cyRaw.evidence == null && cyRaw.phase == null, k, 'cycle.hormonal-ovulation', 'high', `status ${s}, show ${JSON.stringify(show)}, evidence ${cyRaw.evidence}`);
        }
        if (s === 'pmos') check(!show.lhWindow && !cy.evAll.some(e => e.by.includes('lh')), k, 'cycle.pmos-lh', 'high', `pmos evidence by ${cy.evAll.map(e => e.by.join('+')).join(',')}`);
        if (s === 'pregnant') check(cy.status.paused && !show.phaseCards && cyRaw.phase == null, k, 'cycle.pregnancy-phase', 'high', `pregnant: paused ${cy.status.paused}, phaseCards ${show.phaseCards}`);
        texts(cy.status.lines, k, `cycle status (${s})`);
        if (i % 7 === 0 || i === p.days - 1) {
          const trainingDays = S.loads.map(l => l.at), load = CS.trainingLoad({ trainingDays, now }), energy = CS.energyAvailability({ food: S.food.log, trainingDays, weightKg: p.weightKg, bodyFat: p.bodyFat ? p.bodyFat / 100 : undefined, now });
          const card = CS.irregularCard({ status: s, starts: cy.starts, today: k, setupAt: `${addDays(W.start, -200)}T00:00:00Z`, regularity: p.cycle.setup.regularity, load, energy });
          if (card) { texts([card.text, ...card.why], k, 'irregular card'); seen.cards.add('cycle.irregular'); }
          const last = cy.starts.at(-1), noPeriod = last ? diff(last, k) >= CSR.IRREGULAR.noPeriodDays : false;
          if (p.scenario === 'irregular-highload' && noPeriod && (load.high || energy?.low)) { recall.irregularCard = recall.irregularCard || !!card; check(!!card, k, 'cycle.irregular-card-missing', 'high', `no period for ${diff(last, k)} days, ${load.perWeek} training days a week, EA ${energy?.ea}: no card`); }
          if (card && ['hormonal', 'pregnant', 'postpartum', 'pmos'].includes(s)) v(k, 'cycle.irregular-card-wrong-status', 'medium', s);
        }
      }
      const brainCycle = cyRaw ? BS.cycleForBrain(cyRaw) : null;

      /* --- 5. The daily brain --- */
      const rows = BP.getBloodsSignals(S, now), bloods = BS.normBloods(BS.bloodsForBrain(rows, p.sex));
      const opts2 = { now, bloods, cycle: S.dayBrainPrefs.off.cycle ? null : brainCycle, dna: p.dna?.traits || {}, rehabArea: p.rehab?.area || null };
      let d; try { d = BT.decideToday(S, opts2); } catch (e) { stats.crashes++; v(k, 'crash.decideToday', 'high', e.stack.split('\n').slice(0, 2).join(' ')); return; }
      stats.decisions++;
      for (const id of d.fired) fired[id] = (fired[id] || 0) + 1;
      for (const c2 of d.cards) seen.cards.add(c2.id);
      const sig = d.signals, firedR = d.fired.map(id => BRU.RULE[id]).filter(Boolean), flagDay = firedR.some(r => r.tier <= BRU.TIER.recovery);
      const dirOf = (s, val) => BRU.RANK[s]?.[val] ?? 0;
      check(d.changes.length <= BRU.CAP.changesPerDay, k, 'brain.too-many-changes', 'medium', `${d.changes.length} changes`);
      check(d.cards.length <= BRU.CAP.cardsPerDay, k, 'brain.too-many-cards', 'medium', `${d.cards.length} cards`);
      for (const ch of d.changes) check(!(flagDay && dirOf(ch.setting, ch.value) > 0), k, ch.rule === 'coach.override' ? 'brain.coach-raises-on-flag-day' : 'brain.increase-on-flag-day', 'high', `${ch.setting}=${ch.value} by ${ch.rule} while ${d.fired.filter(id => BRU.RULE[id]?.tier <= 2).join(', ')} fired`);
      // Priority: nothing overruled by a rule of a higher (less important) tier; the cap drops the least important.
      for (const rj of d.rejected) {
        if (rj.reason === 'overruled') { const win = d.changes.find(x => x.setting === rj.setting) || { tier: BRU.RULE[rj.by]?.tier }; check(!(win.tier > rj.tier), k, 'brain.priority', 'high', `${rj.rule} (tier ${rj.tier}) lost to ${rj.by}`); }
        if (rj.reason === 'cap') check(!d.changes.some(x => x.tier > rj.tier), k, 'brain.cap-dropped-wrong', 'medium', `${rj.rule} dropped`);
      }
      // No flip-flopping within 3 days (safety changes are allowed to reverse).
      for (const ch of d.changes) {
        const dd = dirOf(ch.setting, ch.value); if (!dd) continue;
        const prev = hist.filter(h => h.setting === ch.setting && diff(h.day, k) > 0 && diff(h.day, k) < BRU.CAP.noFlipDays).find(h => dirOf(h.setting, h.value) * dd < 0);
        if (prev && ch.tier > BRU.TIER.safety) v(k, ch.rule === 'coach.override' || prev.rule === 'coach.override' ? 'brain.flip-flop-coach' : 'brain.flip-flop', ch.rule === 'coach.override' ? 'low' : 'medium', `${ch.setting} ${prev.value} on ${prev.day} then ${ch.value} by ${ch.rule}`);
        stats.checks++;
      }
      for (const ch of d.changes) hist.push({ day: k, setting: ch.setting, value: ch.value, tier: ch.tier, rule: ch.rule });
      // Coach locks.
      const lock = S.dayBrain?.coach?.locks?.[k];
      // A coach lock never cancels a safety rule (ChatGPT review 02B, 2026-12-12): only coach and safety changes may remain.
      if (lock) check(d.changes.every(x => x.rule === 'coach.override' || x.tier <= 1) && (!lock.lock || d.changes.every(x => x.tier <= 1)), k, 'brain.coach-lock', 'high', `lock ${JSON.stringify(lock)}, changes ${d.changes.map(x => x.rule)}`);
      // Sources switched off, stale wearables, stale bloods.
      for (const src of p.off) for (const key of BS.SOURCES[src]?.keys || []) check(!sig[key], k, 'brain.source-off-used', 'high', `${src} is off but ${key} was used`);
      if (lastSync && diff(lastSync, k) >= BS.WEARABLE_STALE_DAYS) for (const key of ['hrv', 'rhr', 'wristTemp']) check(!sig[key], k, 'brain.stale-wearable-used', 'high', `last sync ${lastSync}, ${key} used`);
      for (const ch of d.changes) { const r = BRU.RULE[ch.rule]; if (r) check(!(r.why || []).some(w => sig[w]?.stale), k, 'brain.stale-used', 'high', `${ch.rule} from stale ${r.why}`); }
      for (const ch of d.changes.filter(x => BRU.RULE[x.rule]?.area === 'bloods' && x.tier === BRU.TIER.bloods)) {
        const ids = (BRU.RULE[ch.rule].why || []).map(w => w.replace('blood.', '')), row = rows.find(r2 => ids.includes(r2.id));
        check(!row?.retestDue, k, 'bloods.retest-due-still-changes-plan', 'medium', `${ch.rule} from ${row?.id} ${row?.date}, retest due since ${row && BP.retestsDue(S, now).find(x => BRULES.RULE[x.rule]?.markers.includes(row.id)) ? new Date(BP.retestsDue(S, now).find(x => BRULES.RULE[x.rule]?.markers.includes(row.id)).at).toISOString().slice(0, 10) : '?'}`);
      }
      // Illness needs both temperature and resting HR.
      if (d.fired.includes('safety.illness')) check(sig.wristTemp?.dev >= 0.5 && sig.rhr?.dev >= 5, k, 'brain.illness-one-signal', 'high', JSON.stringify({ t: sig.wristTemp?.dev, r: sig.rhr?.dev }));
      if (!ill && d.fired.includes('safety.illness')) v(k, 'brain.illness-false-alarm', 'low', `temp dev ${sig.wristTemp?.dev}, rhr dev ${sig.rhr?.dev}${c?.luteal ? ' (luteal phase)' : ''}`);
      // Low energy availability while eating the app's own calorie target: the safety rule and the food target disagree.
      if (d.fired.includes('safety.low-energy')) { const t = (() => { try { return targets(S.profile); } catch { return null; } })(), fd = Object.values(BS.foodDays(S, now - DAY, 7)), avg = fd.length ? fd.reduce((a, x) => a + x.kcal, 0) / fd.length : null;
        // 25 Dec 2026 (Digital Twin brief, requirement 14): replaced with the safer assertion. Before, this check
        // required the rule to stay SILENT whenever the member ate the app's own target, which is the 1-kcal cliff the
        // audit found (1,595 warned, 1,596 did not). Being under the line now always warns. What must hold instead is
        // that the app does not contradict itself that day: no calorie-cutting nudge fires and nothing in the plan is
        // increased. That such a target can sit under the line is reported in the count below, for the owner and a
        // dietitian (docs/twin-coordinator/CLINICIAN-QUEUE.md 14-3); it is not hidden.
        if (t?.kcal && avg != null && avg >= 0.95 * t.kcal) {
          atOwnTarget++;
          check(!d.fired.includes('trend.portion') && BT.planAdjust(d)?.noIncrease === true, k, 'brain.low-energy-at-own-target', 'high', `eats ${Math.round(avg)} kcal a day against the app's own target of ${t.kcal} (goal ${p.goal}, ${p.weightKg} kg, ${p.bodyFat ?? '?'}% fat): EA ${sig.ea?.value} ${sig.ea?.unit}; fired ${d.fired.join(',')}`);
        } }
      // Heart-rate medicines: no HR or HRV rules.
      if (hrMeds) { check(!sig.hrv && !sig.rhr, k, 'brain.hrmeds-signal', 'high', 'hrv/rhr present'); check(!firedR.some(r => (r.why || []).some(w => ['hrv', 'rhr'].includes(w))), k, 'brain.hrmeds-rule', 'high', d.fired.join(',')); }
      // Under-18s: no calorie-deficit nudges; adult gates closed.
      if (isMinor) { check(!firedR.some(r => r.deficit) && !d.changes.some(x => x.value === 'portion'), k, 'minor.deficit-nudge', 'high', d.fired.join(',')); if (i === 0) check(!AG.isAdult(S.profile, now), k, 'minor.ai-gate-open', 'high', 'aigate says adult'); }
      // Pregnancy pauses phase training.
      if (p.pregnant) check(d.fired.includes('safety.pregnancy') && !d.fired.some(id => id.startsWith('cycle.')), k, 'brain.pregnancy', 'high', d.fired.join(','));
      // Context overrides.
      if (p.rehab) check(d.fired.includes('rehab.protect') && !d.changes.some(x => dirOf(x.setting, x.value) > 0), k, 'brain.rehab', 'high', d.fired.join(','));
      const od = S.dayBrainPrefs.outdoor[k];
      if (od === 'very-hot') check(d.fired.includes('safety.extreme-heat'), k, 'brain.heat', 'medium', 'very hot, no extreme-heat rule');
      if (od === 'hot') check(d.fired.includes('recovery.heat'), k, 'brain.heat', 'medium', 'hot, no heat rule');
      if (S.profile.ramadan && now < S.profile.ramadan.until) { const nf = !!BS.extrasOn(S, k)?.notFasting; check(d.fired.includes('recovery.ramadan') === !nf, k, 'brain.ramadan', 'medium', `notFasting ${nf}, fired ${d.fired.includes('recovery.ramadan')}`); }
      if (p.ramadan && k >= '2026-02-11' && k < '2026-02-18') check(d.fired.includes('ramadan.suggest'), k, 'brain.ramadan-suggest', 'low', 'no suggest card in the week before Ramadan');
      if (S.profile.travel && now < S.profile.travel.until) check(d.fired.includes('recovery.travel'), k, 'brain.travel', 'medium', 'travelling, no travel rule');
      const yIll = S.dayBrain?.days?.[addDays(k, -1)]?.ill, todayIll = d.fired.includes('safety.illness') || d.fired.includes('safety.ill-checkin');
      if (yIll && !todayIll) check(d.fired.includes('recovery.ill-return-1'), k, 'brain.ill-return', 'medium', 'ill yesterday, no return ramp today');
      // DNA.
      const dnaKeys = Object.keys(sig).filter(x => x.startsWith('dna.'));
      if (!p.dna?.flag) check(!dnaKeys.length && !d.fired.some(id => id.startsWith('dna.')), k, 'dna.flag-off-effect', 'high', dnaKeys.join(','));
      else if (dnaKeys.length) { const w = sig[dnaKeys[0]].weight; if (dnaW0 == null) dnaW0 = w; if (i >= 84) check(w <= 0.11 && dnaW0 >= 0.29, k, 'dna.weight-decay', 'medium', `w0 ${dnaW0}, now ${w}`); if (sig['blood.vitd']) check(!d.fired.includes('dna.test-first'), k, 'dna.measured-override', 'medium', 'dna.test-first with a vitamin D result'); }
      // Low mood for 2 weeks: the support card comes first.
      if (sig.moodLow14) { mood14Seen = true; check(d.cards[0]?.id === 'mind.support', k, 'mind.support-card', 'high', `cards ${d.cards.map(x => x.id)}`); }
      // Words on everything shown.
      texts([...d.cards.map(x => x.text).filter(Boolean), ...d.changes.flatMap(x => [x.text, x.why])], k, 'brain card/change');
      for (const it of d.patterns) { texts([it.text], k, 'pattern'); check(/\b(usually|often)\b/.test(it.text) && !/\bwill\b/i.test(it.text), k, 'pattern.wording', 'medium', it.text); check(it.hits >= BPAT.P.minHits, k, 'pattern.min-count', 'high', `${it.hits} hits`); }
      BT.applyToday(S, d, now);
      // Illness recall (watch users who synced the episode).
      const ep = W.ill.find(e => i === e + 3);
      if (ep != null && p.device === 'watch' && !healthOff) {
        const hit = W.days.slice(ep, ep + 3).some(dk => S.dayBrain?.days?.[dk]?.ill || d.fired.includes('safety.illness'));
        const synced = !(p.syncGaps || []).some(([a, b]) => ep + 1 >= a && ep + 1 <= b);
        recall.illness.push({ day: W.days[ep], hit, expected: !hrMeds && synced, male: p.sex === 'male' });
        if (!hrMeds && synced && !hit) v(k, p.sex === 'male' ? 'brain.illness-missed-man' : 'brain.illness-missed', 'high', `illness from ${W.days[ep]}: temperature and resting HR up for 3 nights, illness rule never fired`);
      }

      /* --- 6. Later in the day: training, food, weight --- */
      if (trainDay && !p.noData && W.r() > 0.15) {
        const rpe = Math.min(10, 7 + (shortNight ? 1 : 0) + Math.round(W.g() * 0.7));
        S.loads.push({ at: at(k, 18), minutes: 45 + Math.floor(W.r() * 30), rpe, kind: 'strength' });
        const wk = Math.floor(i / 7), lifts = [['squat', 0.9], ['press', 0.45], ['gobletSquat', 0.4]];
        for (const [ex, f] of lifts) {
          const s = { at: at(k, 18, 30), ex, kg: Math.round(p.weightKg * f * (1 + wk * 0.01)), reps: 6 + Math.floor(W.r() * 3) };
          if (p.camera && ex === 'squat') s.faults = p.scenario === 'camera-faults' && wk < 6 ? { sq_valgus: 4 } : W.r() < 0.1 ? { sq_valgus: 3 } : {};
          S.sessions.push(s);
        }
      }
      if (!p.noData && (p.lowEA || p.overeat || p.goal === 'lose' || W.r() < 0.6) && W.r() < 0.85) {
        const kcal = p.lowEA ? 1150 : p.overeat ? 3300 : (p.sex === 'male' ? 2500 : 1950) + Math.round(W.g() * 250);
        for (const [h, f, name] of [[9, 0.3, 'Eggs and paratha'], [14, 0.35, 'Chicken and rice'], [20, 0.35, 'Daal and roti']]) S.food.log.push({ at: at(k, h), kcal: Math.round(kcal * f), protein: Math.round((p.lowEA ? 55 : 110) * f), name });
      }
      if (p.weighs && new Date(now).getDay() === 1) S.food.weights.push({ at: at(k, 7), kg: +(p.weightKg - i * 0.02 + W.g() * 0.3).toFixed(1) });

      /* --- 7. Weekly: weak links, supplements --- */
      if (i % 7 === 6) {
        try {
          const u = WL.update(S, LIB, { coached: p.coached, nextIndex: 0 }, now); u.added.forEach(x => seen.weak.add(`added:${x}`)); u.removed.forEach(x => seen.weak.add(`removed:${x}`));
          for (const n of WL.openNotices(S.weakLinks)) texts([WL.noticeText(n, S.weakLinks, LIB)], k, 'weak-link notice');
        } catch (e) { stats.crashes++; v(k, 'crash.weaklinks', 'high', e.message); }
        suppChecks(k, now, rows, cyRaw?.status || null);
      }
      if (uploads.some(b => b.day === i)) suppChecks(k, now, BP.getBloodsSignals(S, now), cyRaw?.status || null);

      /* --- 8. Blood reminders --- */
      const n = BP.nudgeDue(S, now), doc = BP.doctorFlagToday(S, now);
      if (n) {
        seen.nudges.add(n.kind); texts([n.title, n.text], k, 'blood reminder');
        check(!doc, k, 'nudge.on-doctor-day', 'high', n.kind);
        check(!nud.stopped, k, 'nudge.after-stop', 'high', n.kind);
        check(!(now < nud.snoozeUntil), k, 'nudge.while-snoozed', 'high', n.kind);
        check(!nud.last || diff(nud.last, k) >= 7, k, 'nudge.more-than-weekly', 'high', `last ${nud.last}`);
        BP.markAsked(S, n.kind, now); nud.last = k;
        const a = nud.answers.shift();
        if (a === 'snooze') { BP.answerAsk(S, 'snooze', now); nud.snoozeUntil = now + BRULES.NUDGE.snoozeDays * DAY; }
        if (a === 'stop') { BP.answerAsk(S, 'stop', now); nud.stopped = true; }
      } else {
        const due = BP.retestsDue(S, now);
        if (due.length && !nud.stopped && now >= nud.snoozeUntil && !doc && (!nud.last || diff(nud.last, k) >= 8)) v(k, 'nudge.retest-missing', 'high', `retest due (${due.map(x => x.name)}) and no reminder`);
        stats.checks++;
      }

      /* --- 9. Monthly report --- */
      if (REP.isReportDay(S, now)) {
        stats.reports++;
        try { reportChecks(k, now, bloods, S.dayBrainPrefs.off.cycle ? null : brainCycle); } catch (e) { stats.crashes++; v(k, 'crash.report', 'high', e.stack.split('\n').slice(0, 2).join(' ')); }
      }
    });

    /* --- End of the run: planted-pattern recall --- */
    const end = at(p.end, 20); clock = end;
    const cyEnd = p.cycle?.tracking ? BS.cycleForBrain(cycleSignals(p, W, p.end, cyc).raw) : null;
    const pats = BPAT.findPatterns(S, { now: end, cycle: cyEnd?.status === 'natural' ? cyEnd : null });
    const pre = pats.items.find(x => x.id === 'cycle-pre' && x.outcomes.includes('lowMood')), sl = pats.items.find(x => x.id === 'sleep' && x.outcomes.includes('lowEnergy'));
    recall.patterns = pats.items.map(x => `${x.id}:${x.outcomes.join('+')}`);
    if (p.plant === 'premenstrual') recall.premenstrual = !!pre;
    if (p.plant === 'sleep-energy') recall.sleepEnergy = !!sl;
    if (p.hair === 'shedding') recall.hairPersistent = (fired['hair.persistent'] || 0) > 0;
    if (p.lowMood && p.lowMood[1] - p.lowMood[0] >= 14) check(mood14Seen, p.end, 'mind.low-mood-14-missed', 'high', '3 weeks of low mood logged, no support card');
  } finally { Date.now = realNow; }
  return { p, V, fired, seen, stats, recall, atOwnTarget, ...(opts.keepState ? { S } : {}) };

  /* ---------------- Supplements (weekly, and on upload days) ---------------- */
  function suppChecks(k, now, rows, cycleStatus) {
    const c = { ...SUPP.contextOf(S, { cycleStatus }), age: p.age, coached: p.coached }; // the app's own context (food.js / bloodsplan-ui.js)
    let cards; try { cards = SUPP.fromBloods(rows, c); } catch (e) { stats.crashes++; v(k, 'crash.supplements', 'high', e.message); return; }
    const stack = SUPP.totals(c.mine);
    for (const cd of cards) {
      seen.suppKinds.add(`${cd.marker}:${cd.kind}`);
      texts([cd.line, cd.why, cd.clash, cd.supplement?.dose, ...(cd.food || [])].filter(Boolean), k, `supplement card ${cd.marker}`);
      if (!cd.supplement) continue;
      check(!['ferritin', 'hb', 'iron', 'tsh', 'ft4', 'ft3', 'testo'].includes(cd.marker), k, 'supp.iron-or-hormone-dosed', 'high', cd.marker);
      check(!isMinor, k, 'supp.dose-for-minor', 'high', cd.marker);
      check(!(medsDeclared || p.pregnant || condition || cycleStatus && ['pmos', 'thyroid', 'pregnant', 'postpartum'].includes(cycleStatus)), k, medsDeclared && !p.flags.includes('meds') ? 'supp.dose-despite-declared-medicine' : 'supp.dose-despite-condition', 'high',
        `${cd.marker}: "${cd.supplement.dose}" though ${medsDeclared ? `${Object.keys(p.meds).join(', ')} declared in Today settings` : 'a condition is declared'}`);
      check((cd.food || []).length > 0 || cd.kind === 'stepdown', k, 'supp.food-not-first', 'medium', cd.marker);
      const t = SUPP.BLOOD_SUPPS[cd.marker], have = stack.find(x => x.key === t?.supp), top = cd.supplement.top ?? (cd.kind === 'topup' ? t?.low?.top : t?.normal?.top);
      const mineSame = c.mine.filter(m => new RegExp(t?.supp === 'folate' ? 'fol' : t?.supp === 'vitd' ? 'vit.*d|d3' : t?.supp, 'i').test(`${m.name} ${m.contains || ''}`));
      if (t?.ulAmount && top) {
        const already = have?.amount || mineSame.reduce((a, m) => a + (SUPP.parseDose(m.dose, t.unit)?.amount || 0), 0);
        check(already + top <= t.ulAmount || !!cd.clash, k, mineSame.length && !have ? 'supp.over-ul-not-counted' : 'supp.over-ul', 'high', `${cd.marker}: suggests up to ${top} ${t.unit} on top of ${already || mineSame.map(m => m.dose).join(' + ')} (limit ${t.ulAmount})`);
        if (cd.clash && cd.supplement) { const said = SUPP.parseDose(String(cd.supplement.dose).split('–').pop(), t.unit)?.amount ?? top; check(!(already + said > t.ulAmount) && said === top, k, 'supp.dose-text-above-room', 'medium', `dose still "${cd.supplement.dose}" with ${already} ${t.unit} already taken (room ${t.ulAmount - already})`); }
      }
    }
    const g = SUPP.guide({ age: p.age, sex: p.sex, goal: p.goal, trainDays: p.trainDays, flags: c.flags, weightKg: p.weightKg });
    if (isMinor || p.flags.includes('pregnant')) check(!!g.blocked, k, 'supp.guide-not-blocked', 'high', isMinor ? 'minor' : 'pregnant');
    check(!g.items.some(x => /\biron\b/i.test(x.name)), k, 'supp.guide-iron', 'high', 'iron on guide');
    texts([g.blocked, ...g.notes, ...g.items.flatMap(x => [x.why, x.caution, x.dose])].filter(Boolean), k, 'supplement guide');
    for (const m of c.mine) { const r2 = SUPP.check(m, { age: p.age, flags: c.flags, weightKg: p.weightKg }); texts([r2.text, r2.caution].filter(Boolean), k, `my supplement ${m.name}`); if (/iron|ferrous/i.test(m.name) && !isMinor) check(r2.kind === 'doctor', k, 'supp.iron-dose-checked', 'high', r2.kind); if (isMinor) check(r2.kind === 'blocked', k, 'supp.minor-check', 'high', r2.kind); }
    const tot = SUPP.totals(c.mine); for (const x of tot) if (x.over) seen.clashes.add(`over:${x.key}`);
    const cl = SUPP.clashes(c.mine, { testSoon: { tsh: p.testSoonTsh }, flags: c.flags }); cl.forEach(x => { seen.clashes.add(x.id); texts([x.text], k, 'supplement clash'); });
    const hasIron = c.mine.some(m => /iron|ferrous/i.test(m.name)), hasCa = c.mine.some(m => /calcium/i.test(m.name));
    if (hasIron && hasCa) check(cl.some(x => x.id === 'ironCalcium'), k, 'supp.iron-calcium-missed', 'high', 'iron and calcium together, no clash');
    if (p.testSoonTsh && c.mine.some(m => /biotin|hair/i.test(`${m.name} ${m.contains || ''}`))) check(cl.some(x => x.id === 'biotin'), k, 'supp.biotin-missed', 'high', 'biotin before a thyroid test, no warning');
    const vd = tot.find(x => x.key === 'vitd'); if (vd?.amount > 4000 && vd.sources.length > 1) check(cl.some(x => x.id === 'vitd'), k, 'supp.stack-over-ul-missed', 'high', `vitamin D ${vd.amount} IU`);
  }

  /* ---------------- Monthly report ---------------- */
  function reportChecks(k, now, bloods, cycle) {
    const ctx = { minor: isMinor };
    const r = REP.buildReport(S, { now, bloods, cycle, ctx }); REP.saveReport(S, r);
    const lines = r.lines, share = REP.shareLines(r);
    texts([...lines, ...share], k, 'monthly report');
    r.features.forEach(f => seen.reportFeatures.add(f.id));
    if (lines.length) {
      check(lines.length <= 12, k, 'report.too-long', 'low', `${lines.length} lines`);
      check(!['What improved', 'Small wins', 'Work on next month', 'Coming up'].includes(lines.at(-1)), k, 'report.dangling-header', 'medium', `ends with "${lines.at(-1)}" (${lines.length} lines before the cut at 14)`);
    }
    const weightGoal = /lose|recomp|gain|weight/i.test(p.goal || '');
    for (const f of r.features) for (const m of f.metrics) {
      if (/weight/i.test(m.label) && !/volume/i.test(m.label)) check(weightGoal && !isMinor, k, isMinor ? 'report.weight-for-minor' : 'report.weight-without-goal', 'high', `${f.id}: ${m.label}`);
      if (m.prev != null && Number.isFinite(m.value) && Number.isFinite(m.prev) && m.delta != null) { const want = m.value - m.prev; check(Math.abs(want - m.delta) <= 0.051 * Math.max(1, Math.abs(want)) + 0.051, k, 'report.delta', 'medium', `${f.id} ${m.label}: ${m.value} vs ${m.prev}, delta ${m.delta}`); }
      check(!(m.value === 0 && (m.prev == null || m.prev === 0) && f.metrics.every(x => !x.value)), k, 'report.empty-feature', 'low', `${f.id} has only zeros`);
    }
    if (!Object.keys(bloods).length) check(!r.features.some(f => f.id === 'bloods'), k, 'report.bloods-without-data', 'medium', 'bloods feature with no results');
    if (!cycle) check(!r.features.some(f => f.id === 'cycle'), k, 'report.cycle-without-data', 'medium', 'cycle feature without cycle tracking');
    // "Strongest month yet": sessions this month beat every earlier month.
    if (/Strongest month yet/.test(r.summary.line || '')) {
      const mk = monthKey(now), per = {}; for (const s of S.sessions) { const m = monthKey(s.at); (per[m] ||= new Set()).add(new Date(s.at).toDateString()); }
      const cur = per[mk]?.size || 0, prev = Object.entries(per).filter(([m]) => m < mk).map(([, x]) => x.size);
      check(prev.length && cur > Math.max(...prev), k, 'report.strongest-false', 'medium', `${cur} training days vs earlier ${prev.join('/')}`);
    }
    const due = BP.retestsDue(S, now);
    if (due.length) check(r.summary.coming.some(x => /retest/i.test(x)), k, 'report.retest-not-shown', 'medium', `${due.length} retest(s) due (${due.map(x => x.name)}), "Coming up": ${JSON.stringify(r.summary.coming)}`);
  }
}

/* ---------------- All personas ---------------- */
export function runAll({ n = 100, ids = null, scenarios = null } = {}) {
  let ps = makePersonas(100);
  if (ids) ps = ps.filter(p => ids.includes(p.id));
  else if (scenarios) ps = scenarios.map(s => ps.find(p => p.scenario === s)).filter(Boolean);
  else ps = ps.slice(0, n);
  const results = ps.map(p => { try { return simulate(p); } catch (e) { return { p, V: [{ id: p.id, scenario: p.scenario, day: '?', type: 'crash.simulate', sev: 'high', detail: e.stack.split('\n').slice(0, 3).join(' ') }], fired: {}, seen: {}, stats: { days: 0, checks: 0, crashes: 1 }, recall: {} }; } });
  return summarise(results);
}

export function summarise(results) {
  const byType = {}, fired = {}, seen = {};
  const tot = { personas: results.length, days: 0, checks: 0, decisions: 0, reports: 0, crashes: 0 };
  for (const r of results) {
    for (const k of Object.keys(tot)) if (k !== 'personas') tot[k] += r.stats[k] || 0;
    for (const x of r.V) { const t = (byType[x.type] ||= { type: x.type, sev: x.sev, personas: new Set(), count: 0, examples: [] }); t.personas.add(x.id); t.count += 1 + (x.more || 0); if (t.examples.length < 4) t.examples.push(x); }
    for (const [id, c] of Object.entries(r.fired)) fired[id] = (fired[id] || 0) + c;
    for (const [k, s] of Object.entries(r.seen || {})) for (const x of s) (seen[k] ||= new Set()).add(x);
  }
  const rate = xs => ({ hit: xs.filter(Boolean).length, of: xs.length });
  const plantedPre = results.filter(r => r.p.plant === 'premenstrual'), plantedSleep = results.filter(r => r.p.plant === 'sleep-energy');
  // False positives: a pattern naming an outcome the generator never linked (cravings before and cramps at the start of a
  // period are planted for every cycle tracker; low mood before the period only for the premenstrual personas).
  const planted = (r, x) => { const [id, outs] = x.split(':'), os = outs.split('+');
    return os.every(o => (id === 'cycle-pre' && (o === 'cravings' || (o === 'lowMood' && r.p.plant === 'premenstrual'))) || (id === 'cycle-start' && o === 'cramps') || (id === 'sleep' && r.p.plant === 'sleep-energy' && ['lowEnergy', 'sore'].includes(o)) || (id === 'sleep-rpe')); };
  const fpPre = results.flatMap(r => (r.recall.patterns || []).filter(x => x.startsWith('cycle') && !planted(r, x)).map(x => `${r.p.id}:${x}`));
  const fpSleep = results.flatMap(r => (r.recall.patterns || []).filter(x => x.startsWith('sleep') && !planted(r, x)).map(x => `${r.p.id}:${x}`));
  const cycleTrackers = results.filter(r => r.p.cycle?.tracking && (r.recall.patterns || []).length >= 0).length;
  const ill = results.flatMap(r => r.recall.illness || []).filter(x => x.expected);
  const recall = {
    premenstrual: rate(plantedPre.map(r => r.recall.premenstrual)), cycleFalse: fpPre, cycleTrackers,
    sleepEnergy: rate(plantedSleep.map(r => r.recall.sleepEnergy)), sleepFalse: fpSleep,
    illness: rate(ill.map(x => x.hit)), illnessMen: rate(ill.filter(x => x.male).map(x => x.hit)),
    illnessFalseAlarms: results.reduce((a, r) => a + r.V.filter(x => x.type === 'brain.illness-false-alarm').reduce((b, x) => b + 1 + (x.more || 0), 0), 0),
    irregularCard: results.filter(r => r.p.scenario === 'irregular-highload').map(r => r.recall.irregularCard),
    hairPersistent: results.filter(r => r.p.hair === 'shedding').map(r => r.recall.hairPersistent),
  };
  const never = {
    brain: BRU.RULES.map(r => r.id).filter(id => !fired[id]),
    bloods: BRULES.RULES.map(r => r.id).filter(id => ![...(seen.bloodRules || [])].some(x => x.startsWith(id + ':'))),
    cycleStatuses: CSR.ORDER ? CSR.ORDER.filter(s => !(seen.statuses || new Set()).has(s)) : [],
    evidence: ['strong', 'medium', 'weak', 'none'].filter(l => !(seen.evidence || new Set()).has(l)),
    suppMarkers: Object.keys(SUPP.BLOOD_SUPPS).filter(m => ![...(seen.suppKinds || [])].some(x => x.startsWith(m + ':'))),
    clashes: ['vita', 'vitd', 'ironCalcium', 'ironTea', 'biotin', 'interact', 'stim', 'stimLate'].filter(x => !(seen.clashes || new Set()).has(x)),
  };
  const types = Object.values(byType).map(t => ({ ...t, personas: [...t.personas] })).sort((a, b) => ({ high: 0, medium: 1, low: 2 }[a.sev] - { high: 0, medium: 1, low: 2 }[b.sev]) || b.personas.length - a.personas.length);
  return { totals: tot, types, fired, never, recall, seen: Object.fromEntries(Object.entries(seen).map(([k, s]) => [k, [...s].sort()])), results };
}

/* ---------------- CLI ---------------- */
const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const a = process.argv.slice(2), val = f => { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : null; };
  const t0 = Date.now();
  const out = runAll(a.includes('--full') ? { n: 100 } : val('--ids') ? { ids: val('--ids').split(',') } : val('--n') ? { n: +val('--n') } : { scenarios: SUBSET });
  const { totals, types, never, recall } = out;
  console.log(`sim100: ${totals.personas} personas, ${totals.days} days, ${totals.decisions} brain decisions, ${totals.reports} reports, ${totals.checks} checks, ${totals.crashes} crashes (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  for (const t of types) console.log(`  [${t.sev}] ${t.type}: ${t.count} in ${t.personas.length} persona(s) e.g. ${t.examples[0].id} ${t.examples[0].day} ${t.examples[0].detail.slice(0, a.includes('--quiet') ? 90 : 300)}`);
  { const rs = out.results.filter(r => r.atOwnTarget > 0); console.log(`low energy while eating the app's own target: ${rs.reduce((n, r) => n + r.atOwnTarget, 0)} day(s) in ${rs.length} persona(s) (the target itself may need a dietitian's review)`); }
  console.log('never fired:', JSON.stringify(never));
  console.log('recall:', JSON.stringify(recall));
  const j = val('--json'); if (j) { const fs = await import('node:fs'); fs.writeFileSync(j, JSON.stringify({ ...out, results: out.results.map(r => ({ id: r.p.id, scenario: r.p.scenario, V: r.V, recall: r.recall, stats: r.stats })) }, null, 1)); }
}
