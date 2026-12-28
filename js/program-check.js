// The plan, checked against the 2026 ACSM resistance-training position stand, and shown per muscle (build 2, 23 Dec 2026).
//
// According to PubMed, the stand (Med Sci Sports Exerc 2026, PMID 41843416, doi 10.1249/MSS.0000000000003897, an
// overview of 137 systematic reviews that updates the 2009 stand) found, in its abstract:
//   strength: heavier loads, 80% of the one-rep max or more, through a full range, 2 to 3 sets, 2 or more sessions a week
//   size:     10 or more sets a week per muscle group
//   power:    30 to 70% of the one-rep max, moved fast
//   training to failure, equipment type and periodisation did not consistently change the result.
// The check below reads a programme and says, in plain words, where it meets those lines and where it does not.
// It changes nothing in the plan. "80% is about 8 reps or fewer" is a common conversion and is [J].
// Sets per muscle are counted the way js/history.js counts logged sets (1 for the main muscle, 0.5 for the others),
// so planned and done can sit side by side. Pure: no DOM, no storage. Tested in tests/program-check.test.mjs.
import { MUSCLES } from './history.js';

export const ACSM = Object.freeze({ STRENGTH_PCT: 80, STRENGTH_SETS: [2, 3], SESSIONS: 2, SIZE_SETS: 10, POWER_PCT: [30, 70],
  SOURCE: 'ACSM position stand 2026, PMID 41843416', HEAVY_REPS: 8 /* [J]: about 80% of a one-rep max */ });
const AEROBIC_DAY = new Set(['walk', 'run', 'cardio', 'aerobic', 'rest']);
const lifting = (p, lib) => (p?.plan || []).filter(d => !AEROBIC_DAY.has(d.kind)).map(d => ({ ...d, items: (d.items || []).filter(it => { const x = lib?.[it[0]]; return x && x.kind !== 'run' && x.kind !== 'cardio' && !x.rehab; }) }));
const lowRep = reps => { const m = /^(\d+)/.exec(String(reps ?? '').trim()); return m ? +m[1] : null; };
const r1 = v => Math.round(v * 10) / 10;
const n = v => (v ? (v % 1 ? v.toFixed(1) : String(v)) : '–');

/** Planned sets a week per muscle, and how many sessions a week train it. [{ muscle, planned, sessions }] */
export function plannedMuscles(p, lib) {
  const days = lifting(p, lib), per = days.length && p?.plan?.length ? (p.days || p.plan.length) / p.plan.length : 0;
  const sets = Object.fromEntries(MUSCLES.map(m => [m, 0])), sess = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  for (const d of days) {
    const hit = new Set();
    for (const it of d.items) { const ms = (lib[it[0]].muscles || []).filter(m => MUSCLES.includes(m)); ms.forEach((m, i) => { sets[m] += (i === 0 ? 1 : 0.5) * (+it[1] || 0) * per; hit.add(m); }); }
    for (const m of hit) sess[m] += per;
  }
  return MUSCLES.map(m => ({ muscle: m, planned: r1(sets[m]), sessions: r1(sess[m]) }));
}

/** What the programme is for, from its own goal words. */
export function goalKind(p) {
  const g = String(p?.goal || '').toLowerCase();
  if (/power ?build/.test(g)) return 'both';
  if (/powerlift|strength|gains/.test(g)) return 'strength';
  if (/muscle|hypertrophy|glute/.test(g)) return 'size';
  if (/power|plyo|olympic|speed|jump/.test(g)) return 'power';
  return 'general';
}

/**
 * The plan against the ACSM 2026 lines. Nothing is changed; each finding is one plain sentence.
 * @returns { kind, muscles, sessions (lifting sessions a week), findings: [{ id, ok, text }], under: [muscle names under 10 sets] }
 */
export function programCheck(p, lib) {
  if (!p?.plan?.length) return null;
  const kind = goalKind(p), muscles = plannedMuscles(p, lib), trained = muscles.filter(m => m.planned > 0);
  const big = trained.filter(m => !['Forearms', 'Calves', 'Core'].includes(m.muscle));
  const under = big.filter(m => m.planned < ACSM.SIZE_SETS).map(m => m.muscle);
  const liftDays = lifting(p, lib).filter(d => d.items.length).length, sessions = r1(liftDays * (p.days || p.plan.length) / p.plan.length);
  const items = lifting(p, lib).flatMap(d => d.items), heavy = items.filter(it => { const lo = lowRep(it[2]); return lo != null && lo <= ACSM.HEAVY_REPS && !/s$/.test(String(it[2])); });
  const heavySets = heavy.length ? heavy.every(it => +it[1] >= ACSM.STRENGTH_SETS[0]) : false;
  const list = a => (a.length > 3 ? `${a.slice(0, 3).join(', ')} and ${a.length - 3} more` : a.join(', '));
  const f = [];
  if (kind === 'size' || kind === 'both')
    f.push(under.length ? { id: 'size-sets', ok: false, text: `Under ${ACSM.SIZE_SETS} sets a week: ${list(under)}. For size, ${ACSM.SIZE_SETS} or more per muscle is the line.` }
      : { id: 'size-sets', ok: true, text: `Every main muscle gets ${ACSM.SIZE_SETS} or more sets a week, the line for size.` });
  if (kind === 'strength' || kind === 'both')
    f.push(heavy.length && heavySets ? { id: 'strength-load', ok: true, text: `It has heavy sets (${ACSM.HEAVY_REPS} reps or fewer, about ${ACSM.STRENGTH_PCT}% of your best), ${ACSM.STRENGTH_SETS[0]} sets or more each.` }
      : { id: 'strength-load', ok: false, text: `For strength the line is ${ACSM.STRENGTH_PCT}% of your best or more, ${ACSM.STRENGTH_SETS.join(' to ')} sets. This plan has ${heavy.length ? 'too few sets on its heavy lifts' : 'no sets that heavy'}.` });
  f.push(sessions >= ACSM.SESSIONS ? { id: 'twice', ok: true, text: `${n(sessions)} lifting sessions a week. The line is ${ACSM.SESSIONS} or more.` } : { id: 'twice', ok: false, text: `${n(sessions)} lifting session a week. For strength the line is ${ACSM.SESSIONS} or more.` });
  return { kind, muscles, sessions, findings: f, under };
}

/** Planned beside done, one row per muscle, for the History view. done: js/history.js weekMuscles rows. */
export function musclesView(planned, done) {
  const d = Object.fromEntries((done || []).map(x => [x.muscle, x.sets]));
  return (planned || MUSCLES.map(m => ({ muscle: m, planned: 0, sessions: 0 }))).map(m => ({ muscle: m.muscle, planned: m.planned, done: d[m.muscle] || 0, sessions: m.sessions }));
}

/** One line each. Deload timing is [J]: experts agree on its purpose, trials on timing are few (Bell 2023, PMID 37730925). */
export const EXPLAIN = Object.freeze({
  progression: 'Progress: hit every rep with good form and the next session goes up a little. Miss, and it holds.',
  deload: 'Lighter week: week 4 of each month keeps the weights and drops about a third of the sets. You come back fresh.',
  variety: 'Exercises: the main lifts stay for the month so you can see progress. Swapping one for a like one is fine.',
});
export const EXPLAIN_WHY = `Set and load lines: ${ACSM.SOURCE}. It found the kind of equipment and training to failure change little. When to take a lighter week is a coach's judgement: experts agree on why, trials on when are few (PMID 37730925).`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** HTML for the History sheet: the plan's sets per muscle beside this week's, then the three lines, then the check. */
export function planHtml(p, lib, done) {
  const c = programCheck(p, lib); if (!c) return '';
  const rows = musclesView(c.muscles, done).filter(r => r.planned > 0 || r.done > 0);
  return `<details class="fold" id="planCheck"><summary>Your plan: sets per muscle</summary>
    <table class="rp" id="pcTable"><caption class="small muted">Sets a week. Planned by ${esc(p.name || 'your plan')}; done since Monday.</caption>
      <tr><th scope="col">Muscle</th><th scope="col">Planned</th><th scope="col">Done</th><th scope="col">Days a week</th></tr>
      ${rows.map(r => `<tr${r.planned > 0 && r.planned < ACSM.SIZE_SETS ? ' data-under="1"' : ''}><td>${esc(r.muscle)}</td><td>${n(r.planned)}</td><td>${n(r.done)}</td><td>${n(r.sessions)}</td></tr>`).join('')}</table>
    <ul class="small" id="pcExplain" style="margin:8px 0 0;padding-left:18px">${Object.values(EXPLAIN).map(l => `<li>${esc(l)}</li>`).join('')}</ul>
    <ul class="small" id="pcFindings" style="margin:8px 0 0;padding-left:18px">${c.findings.map(x => `<li data-ok="${x.ok ? 1 : 0}">${esc(x.text)}</li>`).join('')}</ul>
    <details class="small" id="pcWhy"><summary>Why?</summary><p class="muted small" style="margin:4px 0 8px">${esc(EXPLAIN_WHY)}</p></details></details>`;
}
