// Blood tests: what a clinician asked for, what is worth discussing, and what to bring (QK, 2026-12-10; rewritten
// 23 Dec 2026 for the female brief, Layer 2). Used by the weekly reminder (js/bloodsplan.js), the sign-up bloods step
// (js/bloods-signup.js) and the Bloods page (js/bloods-ui.js).
// What changed on 23 Dec 2026, and why:
//   - No list is built from sex, age or a fat-loss goal. The old defaults (testosterone and SHBG for every man, prolactin
//     for every woman, fasting insulin for a cut from age 35, a nine-test core panel for everyone, an optional progesterone
//     for every woman) are gone. A test appears only because her clinician asked for it (she says so: addRequest), or as
//     a "worth discussing" point with a one-line reason and whether the result could change anything.
//   - No instruction to fast, to stop a medicine or supplement, to test on a cycle day, or to repeat on a fixed
//     schedule. Timing lines exist only for a test she says was requested, and each one is a question for the lab.
//   - Pregnant, recently gave birth, breastfeeding, or an unclear "pregnant or breastfeeding" tick: no cycle-timed line
//     and no optional reproductive-hormone point. Requested tests are shown as ordered by her clinician or midwife.
// Life stage comes only from lifeStage(S) in js/lifestage.js, passed in as c.stage. Nothing here guesses it.
// The card is not a prescription: no Rx symbol, no doctor-style header, and nothing about her except her first name.
// Pure apart from cardPNG (canvas). Tests: tests/bloods2-tests.test.mjs, tests/bloods-supps.test.mjs.
import { ruleApproved } from './bloods-rules.js';
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)

export const TESTS = Object.freeze({
  cbc: { lab: 'CBC', plain: 'complete blood count' },
  ferritin: { lab: 'Serum Ferritin', plain: 'iron stores' },
  vitd: { lab: '25-OH Vitamin D', plain: '' },
  b12: { lab: 'Vitamin B12', plain: '' },
  hba1c: { lab: 'HbA1c', plain: '3-month blood sugar' },
  lipid: { lab: 'Lipid Profile', plain: 'cholesterol', ask: 'fast' },
  lft: { lab: 'LFT', plain: 'liver' },
  rft: { lab: 'RFT / Creatinine', plain: 'kidney' },
  tsh: { lab: 'TSH', plain: 'thyroid' },
  ft4: { lab: 'Free T4', plain: 'thyroid' },
  ft3: { lab: 'Free T3', plain: 'thyroid' },
  testo: { lab: 'Total Testosterone', plain: '', ask: 'time', repro: true },
  ftesto: { lab: 'Free Testosterone', plain: '', ask: 'time', repro: true },
  shbg: { lab: 'SHBG', plain: 'sex hormone binding globulin', repro: true },
  prolactin: { lab: 'Prolactin', plain: '', ask: 'time', repro: true },
  progesterone: { lab: 'Progesterone', plain: '', ask: 'cycle', repro: true },
  e2: { lab: 'Oestradiol', plain: '', ask: 'cycle', repro: true },
  lh: { lab: 'LH', plain: '', ask: 'cycle', repro: true },
  fsh: { lab: 'FSH', plain: '', ask: 'cycle', repro: true },
  amh: { lab: 'AMH', plain: '', repro: true },
  dheas: { lab: 'DHEA-S', plain: '', repro: true },
  cortisol: { lab: 'Cortisol', plain: '', ask: 'time' },
  insulin: { lab: 'Insulin', plain: '', ask: 'fast' },
  glucose: { lab: 'Blood Glucose', plain: 'sugar', ask: 'fast' },
  hscrp: { lab: 'hs-CRP', plain: 'inflammation' },
  omega3: { lab: 'Omega-3 Index', plain: '' },
});
export const label = id => { const t = TESTS[id]; return t ? (t.plain ? `${t.lab} (${t.plain})` : t.lab) : id; };
// Marker ids in the blood log (js/bloods.js) → the test that measures them.
export const FROM_MARKER = Object.freeze({ hb: 'cbc', wbc: 'cbc', plt: 'cbc', rbc: 'cbc', hct: 'cbc', mcv: 'cbc', ferritin: 'ferritin', vitd: 'vitd', b12: 'b12', hba1c: 'hba1c', chol: 'lipid', ldl: 'lipid', hdl: 'lipid', tg: 'lipid',
  alt: 'lft', ast: 'lft', ggt: 'lft', creat: 'rft', egfr: 'rft', tsh: 'tsh', ft4: 'ft4', ft3: 'ft3', testo: 'testo', ftesto: 'ftesto', shbg: 'shbg', prolactin: 'prolactin', progesterone: 'progesterone',
  e2: 'e2', lh: 'lh', fsh: 'fsh', amh: 'amh', dheas: 'dheas', cortisol: 'cortisol', insulin: 'insulin', finsulin: 'insulin', rinsulin: 'insulin', glucose: 'glucose', rglucose: 'glucose', hscrp: 'hscrp', crp: 'hscrp', omega3: 'omega3' });

/* ---------- Tests her clinician asked for (her own word; nothing is assumed) ---------- */
/** S.longevity.testRequests: [{ id, at }]. A request is hers to add and remove. */
export const requestsOf = S => (Array.isArray(S?.longevity?.testRequests) ? S.longevity.testRequests.filter(r => r && TESTS[r.id] && Number.isFinite(r.at)) : []);
export function addRequest(S, id, now = Date.now()) {
  if (!S || !TESTS[id]) return false;
  const lg = (S.longevity ||= {}), xs = requestsOf(S); if (xs.some(r => r.id === id)) return false;
  lg.testRequests = [...xs, { id, at: now }].slice(-40); return true;
}
export function removeRequest(S, id) {
  const xs = requestsOf(S); if (!xs.some(r => r.id === id)) return false;
  S.longevity.testRequests = xs.filter(r => r.id !== id); return true;
}

/* ---------- "Worth discussing" points ---------- */
// Each point: a reason from HER record, and whether a result could change anything. Tier:
//   cautious      shown now. It only points at a result she already has that sat outside her own lab's range.
//   prescriptive  proposes a test she has not had. Shown only when its id is in the REVIEWED register of
//                 js/bloods-rules.js (empty today), so these are preview-only. Sign-off rows: docs/clinical-review/bloods.md §13.
export const DISCUSS = Object.freeze([
  { id: 'd-repeat', tier: 'cautious', basis: 'J', source: '[J] coaching judgement: a result outside the lab\'s own range is worth raising with the clinician who ordered it. No interval is set.',
    reason: 'Your last result was outside your lab\'s range.', change: 'A repeat can show if it has moved. Your clinician decides if and when.' },
  { id: 'd-thyroid', tier: 'prescriptive', basis: 'J', tests: ['tsh'], when: c => has(c, 'thyroid'), source: '[J] no interval or panel is implied; [Q] for the reviewer: is a prompt needed at all when she is already under care?',
    reason: 'You told us about a thyroid condition.', change: 'Your clinician uses it to check your care. The app does not change your plan from it.' },
  { id: 'd-heavy-periods', tier: 'prescriptive', basis: 'Q', tests: ['cbc'], when: c => c.signals?.heavyPeriods === true && !blocked(c.stage), source: '[Q] NICE NG88 (heavy menstrual bleeding) is understood to advise a full blood count and no routine ferritin: section and current version to be checked by the reviewer before this is switched on.',
    reason: 'You logged heavy periods.', change: 'A low blood count is one for your doctor. The app does not change your plan from the test alone.' },
  { id: 'd-plant-b12', tier: 'prescriptive', basis: 'J', tests: ['b12'], when: c => c.signals?.plantOnly === true, source: '[J] B12 comes almost only from animal foods and fortified foods; whether to test is a clinical decision.',
    reason: 'You eat little or no animal food.', change: 'A low result could change your food suggestions.' },
]);
const has = (c, f) => (c.conditions || []).includes(f) || c.cycle?.status === f;
/** No cycle-timed line and no optional reproductive-hormone point: pregnant, after a birth, breastfeeding, or unclear. */
export const blocked = st => !!st && !!(st.pregnant || st.postpartum || st.breastfeeding || st.unclear);
const DAY = 864e5;

/**
 * 23 Dec 2026: NOT shown as advice any more (no cycle-day prescription). Kept as plain date arithmetic for a clinician
 * who has asked for a mid-luteal sample and for the existing tests; no screen calls it.
 * The suggested progesterone date: about 7 days before the next expected period, from her logged starts.
 * @returns 'YYYY-MM-DD' or null (fewer than 2 starts, or cycles too uneven to time it)
 */
export function progesteroneDate(starts = [], today = localDay()) {
  const xs = [...new Set(starts)].sort().map(d => Date.parse(d + 'T00:00:00Z')).filter(Number.isFinite);
  if (xs.length < 2) return null;
  const gaps = xs.slice(1).map((x, i) => (x - xs[i]) / DAY).filter(g => g >= 21 && g <= 45).slice(-6);
  if (!gaps.length || Math.max(...gaps) - Math.min(...gaps) > 9) return null;
  const len = Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length), t = Date.parse(today + 'T00:00:00Z');
  let next = xs.at(-1) + len * DAY;
  while (next - 7 * DAY < t) next += len * DAY;
  return new Date(next - 7 * DAY).toISOString().slice(0, 10);
}

export const TIMING = Object.freeze({
  fast: 'Ask the lab if you need to fast for this test, and for how long.',
  time: 'Ask what time of day the sample should be taken.',
  cycle: 'Ask your clinician which day of your cycle to test.',
  set: 'Your clinician or midwife sets the timing for this test.',
  meds: 'Tell the lab about every medicine and supplement you take. Do not stop any for a test unless your clinician says so.',
  lab: 'Confirm the details with the lab before you go.',
});
/**
 * What to bring up, built from her own record. Nothing here comes from sex, age or a goal alone.
 * @param c { requested: test ids she says her clinician asked for, have: { testId: latest sample time } results on file,
 *            outOfRange: marker ids last outside the lab's own range, stage: lifeStage(S) result, cycle: { status },
 *            conditions: declared flags, signals: { heavyPeriods, plantOnly } }
 * @param o { approved } the register check for prescriptive points (default: the live register, empty today)
 * @returns { requested: [{ id, label }], discuss: [{ id, label, rule, reason, change }], available: [{ id, label, at }],
 *            nothing: boolean, maternity: boolean, timing: [{ id, text }],
 *            main, optional, timed, fasting } main = requested; the last three are kept empty for older callers.
 */
export function testList(c = {}, { approved = ruleApproved } = {}) {
  const hold = blocked(c.stage), have = c.have || {};
  const requested = [...new Set((c.requested || []).filter(id => TESTS[id]))].map(id => ({ id, label: label(id) }));
  const asked = new Set(requested.map(x => x.id)), discuss = [];
  const add = (rule, id) => { if (asked.has(id) || discuss.some(x => x.id === id) || (hold && TESTS[id]?.repro)) return; discuss.push({ id, label: label(id), rule: rule.id, reason: rule.reason, change: rule.change }); };
  for (const m of c.outOfRange || []) { const id = FROM_MARKER[m]; if (id) add(DISCUSS[0], id); }
  for (const rule of DISCUSS.slice(1)) if (approved(rule.id) && rule.when(c)) for (const id of rule.tests) add(rule, id);
  const shown = new Set([...asked, ...discuss.map(x => x.id)]);
  const available = Object.entries(have).filter(([id, at]) => TESTS[id] && Number.isFinite(at) && !shown.has(id)).map(([id, at]) => ({ id, label: label(id), at })).sort((a, b) => b.at - a.at);
  // Timing: only for a test she says was requested. Each line is a question for the lab or her clinician.
  const timing = [], kinds = new Set(requested.map(x => TESTS[x.id].ask).filter(Boolean));
  const natural = !hold && !['hormonal', 'menopause', 'perimenopause'].includes(c.cycle?.status || '');
  if (kinds.has('fast')) timing.push({ id: 'fast', text: TIMING.fast });
  if (kinds.has('time')) timing.push({ id: 'time', text: TIMING.time });
  if (kinds.has('cycle')) timing.push(natural ? { id: 'cycle', text: TIMING.cycle } : { id: 'set', text: TIMING.set });
  if (requested.length) timing.push({ id: 'meds', text: TIMING.meds }, { id: 'lab', text: TIMING.lab });
  return { requested, discuss, available, nothing: !requested.length && !discuss.length, maternity: hold && requested.length > 0, timing,
    main: requested, optional: [], timed: null, fasting: false };
}

/** Timing lines for the requested tests (none when nothing was requested). Kept under its old name for callers. */
export const prepChecklist = list => [...(list?.timing || [])];

export const BRING_NOTES = Object.freeze([
  'One blood draw can cover several tests.',
  'A complete blood count does not include hormones.',
  'Some tests need a set time, another kind of sample or a second visit.',
  'Ask only for results that could change a decision. More tests are not better.',
]);
export const BRING_TITLES = Object.freeze({ available: 'Already available', requested: 'Requested by my clinician', discuss: 'Worth discussing', none: 'No further information needed' });
const dayOf = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/**
 * The optional "What should I bring?" checklist, in four groups. A partial report is fine: nothing is required.
 * @returns { groups: [{ id, title, items: [{ id, text, note? }] }], notes: string[] } the `none` group is listed only
 *          when there is nothing requested and nothing to discuss.
 */
export function bringChecklist(list) {
  const groups = [
    { id: 'available', title: BRING_TITLES.available, items: (list?.available || []).map(x => ({ id: x.id, text: `${x.label}: result from ${dayOf(x.at)}` })) },
    { id: 'requested', title: list?.maternity ? 'Ordered by my clinician or midwife' : BRING_TITLES.requested, items: (list?.requested || []).map(x => ({ id: x.id, text: x.label })) },
    { id: 'discuss', title: BRING_TITLES.discuss, items: (list?.discuss || []).map(x => ({ id: x.id, text: x.label, note: `${x.reason} ${x.change}` })) },
  ].filter(g => g.items.length);
  if (list?.nothing) groups.push({ id: 'none', title: BRING_TITLES.none, items: [{ id: 'none', text: 'You do not need a blood test to use the app.' }] });
  return { groups, notes: [...BRING_NOTES, TIMING.lab] };
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const firstName = n => String(n || '').trim().split(/\s+/)[0].slice(0, 30);
/** Plain text for WhatsApp or the share sheet. */
export function cardText(list, name) {
  const who = firstName(name);
  return [`Tests my clinician requested${who ? ` for ${who}` : ''}`, ...list.main.map(x => `- ${x.label}`), '', 'The lab or your doctor can advise on these.'].join('\n');
}
/** The "show at the lab" card: only tests she says her clinician requested. '' when there are none. Not a
 *  prescription: no Rx, no doctor header, only her first name. */
export function cardHTML(list, name) {
  const who = firstName(name); if (!list?.main?.length) return '';
  return `<div class="card stack bd-labcard" id="bdLabCard" style="gap:6px"><b style="font-size:1.15em">Tests my clinician requested</b>${who ? `<span class="small" id="bdLabName">For ${esc(who)}</span>` : ''}
    <ul class="small" style="margin:0;padding-left:18px">${list.main.map(x => `<li>${esc(x.label)}</li>`).join('')}</ul>
    <p class="muted small" style="margin:0">The lab or your doctor can advise on these.</p>
    <div class="btn-row"><button type="button" class="ghost" data-bdcard="share">Share or WhatsApp</button><button type="button" class="ghost" data-bdcard="image">Save as image</button></div></div>`;
}
/** A clean PNG of the card (browser canvas). Returns a Blob, or null. */
export async function cardPNG(list, name) {
  if (typeof document === 'undefined') return null;
  const lines = cardText(list, name).split('\n'), w = 720, lh = 34, h = 60 + lines.length * lh, cv = document.createElement('canvas');
  cv.width = w; cv.height = h; const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#111111';
  lines.forEach((t, i) => { g.font = i === 0 ? 'bold 30px system-ui, sans-serif' : '24px system-ui, sans-serif'; g.fillText(t, 32, 52 + i * lh); });
  return new Promise(r => cv.toBlob(b => r(b), 'image/png'));
}
