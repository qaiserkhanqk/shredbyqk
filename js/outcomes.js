// Validated outcome measures for rehab (comparison doc 2026-12-06, Part 1 gap #5).
//
// Clinics and payers expect standard questionnaire scores: KOOS/HOOS, ODI, NDI, QuickDASH, LEFS, VISA-A/P, ACL-RSI.
// Most of these are copyrighted and some need a paid licence (ODI, QuickDASH), so the app does NOT reproduce any
// questionnaire's items. The clinician (or the patient, on a form the clinician gave them) completes the instrument
// on paper or in the licensed tool, and enters the TOTAL score here. The app checks the score is in range, stores it
// with who entered it and when, and says whether a change is bigger than the published minimal clinically important
// difference (MCID). The free measures already in the app (PSFS, SANE, GROC, pain 0–10) stay where they are.
//
// licence: 'free' (no permission needed to use the score), 'permission' (free, but the holder must be asked before the
// form is reprinted), 'paid' (commercial licence). The form itself is never shown in the app, whatever the licence.
// Each MCID has its source in `src`. Thresholds need physiotherapist sign-off (decision D-013).

export const OUTCOME_MEASURES = {
  lefs: { name: 'Lower Extremity Functional Scale (LEFS)', min: 0, max: 80, step: 1, better: 'higher', mcid: 9,
    areas: ['Hip', 'Knee', 'Thigh', 'Ankle & foot', 'Shin', 'Pelvis'], licence: 'permission',
    src: 'Binkley et al., Phys Ther 1999;79(4):371-83 (MCID and MDC 9 points)' },
  koos: { name: 'KOOS (any subscale, 0–100)', min: 0, max: 100, step: 0.1, better: 'higher', mcid: 10,
    areas: ['Knee'], licence: 'permission', src: 'Roos & Lohmander, Health Qual Life Outcomes 2003;1:64 (8–10 points)' },
  hoos: { name: 'HOOS (any subscale, 0–100)', min: 0, max: 100, step: 0.1, better: 'higher', mcid: 10,
    areas: ['Hip', 'Pelvis'], licence: 'permission', src: 'Nilsdotter et al., BMC Musculoskelet Disord 2003;4:10' },
  odi: { name: 'Oswestry Disability Index (ODI, %)', min: 0, max: 100, step: 1, better: 'lower', mcid: 10,
    areas: ['Lower back', 'Pelvis'], licence: 'paid', src: 'Ostelo et al., Spine 2008;33(1):90-4 (10 points or 30%)' },
  ndi: { name: 'Neck Disability Index (NDI, 0–50)', min: 0, max: 50, step: 1, better: 'lower', mcid: 7.5,
    areas: ['Neck', 'Upper back'], licence: 'permission', src: 'Young et al., JOSPT 2009;39(10):A1-A2; Vernon & Mior 1991' },
  quickdash: { name: 'QuickDASH (0–100)', min: 0, max: 100, step: 0.1, better: 'lower', mcid: 15.9,
    areas: ['Shoulder', 'Elbow', 'Wrist & hand'], licence: 'paid', src: 'Franchignoni et al., JOSPT 2014;44(1):30-9' },
  visaA: { name: 'VISA-A (Achilles, 0–100)', min: 0, max: 100, step: 1, better: 'higher', mcid: 6.5,
    areas: ['Ankle & foot'], licence: 'permission', src: 'McCormack et al., JOSPT 2015;45(8):610-5; Robinson et al., BJSM 2001' },
  visaP: { name: 'VISA-P (patellar tendon, 0–100)', min: 0, max: 100, step: 1, better: 'higher', mcid: 13,
    areas: ['Knee'], licence: 'permission', src: 'Hernandez-Sanchez et al., JOSPT 2014;44(6):461-7; Visentini et al., 1998' },
  aclRsi: { name: 'ACL-RSI (readiness to return, 0–100)', min: 0, max: 100, step: 1, better: 'higher', mcid: null,
    areas: ['Knee'], licence: 'free', src: 'Webster et al., Phys Ther Sport 2008;9(1):9-15 (no published MCID)' },
};

export const LICENCE_NOTE = {
  free: 'Free to use.',
  permission: 'Ask the copyright holder before reprinting the form.',
  paid: 'Needs a commercial licence for the form.',
};

/** Measures that fit a body area (an unknown area gets none). */
export const measuresFor = area => Object.entries(OUTCOME_MEASURES).filter(([, m]) => m.areas.includes(area)).map(([id]) => id);

/** Checks a total score: number, in range, on the measure's step. Returns { ok, value } or { ok: false, why }. */
export function validateScore(id, raw) {
  const m = OUTCOME_MEASURES[id];
  if (!m) return { ok: false, why: 'Unknown measure.' };
  if (raw === '' || raw == null) return { ok: false, why: 'Enter the total score.' };
  const v = Number(raw);
  if (!Number.isFinite(v)) return { ok: false, why: 'Enter a number.' };
  if (v < m.min || v > m.max) return { ok: false, why: `${m.name} runs from ${m.min} to ${m.max}.` };
  const value = Math.round(v / m.step) * m.step;
  if (Math.abs(value - v) > 1e-9) return { ok: false, why: m.step === 1 ? 'Enter a whole number.' : `Use steps of ${m.step}.` };
  return { ok: true, value: Math.round(value * 10) / 10 };
}

/** Adds a score to the plan and the programme log. by: 'self' | { name, role } (clinician mode). */
export function recordOutcome(plan, id, raw, by = 'self', now = Date.now()) {
  const r = validateScore(id, raw);
  if (!r.ok) throw new Error(r.why);
  const m = OUTCOME_MEASURES[id], clin = by && typeof by === 'object';
  const row = { at: now, id, value: r.value, method: clin ? 'clinician' : 'self', ...(clin ? { by: by.name } : {}) };
  (plan.outcomes ||= []).push(row);
  (plan.notes ||= []).push({ at: now, text: `${clin ? `${by.name} (${by.role}, clinician mode): ` : ''}${m.name}: ${r.value}.` });
  return row;
}

/**
 * First vs latest for one measure. improved follows the measure's direction; meaningful is true only when the change
 * reaches the MCID in the better direction (null when the measure has no published MCID).
 */
export function outcomeTrend(rows = [], id) {
  const m = OUTCOME_MEASURES[id]; const own = rows.filter(r => r.id === id).sort((a, b) => a.at - b.at);
  if (!m || !own.length) return null;
  const first = own[0], latest = own[own.length - 1], change = Math.round((latest.value - first.value) * 10) / 10;
  const better = m.better === 'higher' ? change > 0 : change < 0;
  return { id, name: m.name, first: first.value, latest: latest.value, n: own.length, change, improved: own.length > 1 && better,
    worse: own.length > 1 && change !== 0 && !better, mcid: m.mcid,
    meaningful: m.mcid == null || own.length < 2 ? null : better && Math.abs(change) >= m.mcid, latestBy: latest.method };
}

/** One line per measure that has a score, for the report and the dashboard. */
export function outcomeSummary(rows = []) {
  return [...new Set(rows.map(r => r.id))].map(id => outcomeTrend(rows, id)).filter(Boolean);
}

export function trendWords(t) {
  if (!t) return '';
  if (t.n < 2) return `${t.latest} (first score)`;
  const dir = t.change === 0 ? 'no change' : `${t.change > 0 ? '+' : ''}${t.change}`;
  const mc = t.mcid == null ? 'no published threshold for a meaningful change' : t.meaningful ? `reaches the ${t.mcid}-point meaningful change` : `under the ${t.mcid}-point meaningful change`;
  return `${t.first} → ${t.latest} (${dir}; ${mc})`;
}
