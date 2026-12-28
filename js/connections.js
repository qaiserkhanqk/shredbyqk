// How things connect (QK brief, 12 Dec 2026, section D): a small, versioned register of relationships that developers
// and clinical reviewers can read, and the first one evaluated end to end: a lab-flagged low ferritin.
//
// Rules: medical evidence, the person's own reports and their preferences stay separate. Only what THIS person reported
// is used. A link is never a cause ("A goes with B" is never "A causes B"). "Do nothing" and "insufficient evidence" are
// real outcomes. Nothing here changes training by itself: a lighter day is a choice the person makes. Never a dose,
// never a diagnosis, never a risk score. Reports and summaries stay on this phone: not in the coach copy, analytics or AI.
// Every entry is reviewer: 'pending' until a clinician signs it off (docs/review/implementation-ledger.md).
import * as B from './bloods.js';
import { maternalNow } from './lifestage.js';
import { band, ensure } from './bloodsplan.js';
import { RULE } from './bloods-rules.js';

export const REGISTER_VERSION = 1;
const ACTIONS = ['do nothing', 'insufficient evidence', 'ask if useful', 'offer a choice', 'professional review', 'urgent help'];
const base = { reviewer: 'pending', version: 1, expires: '2027-06-30', consent: 'the person reported it in this app', population: 'adults' };
export const REGISTER = Object.freeze([
  { id: 'ferritin.lowFlag', input: 'ferritin below the lab range on a confirmed report', consequence: 'worth raising with a doctor', direction: 'none implied', lag: 'none', evidence: 'WHO ferritin guidance (who.int/tools/elena/interventions/ferritin-concentrations)', uncertainty: 'Low ferritin alone does not show anaemia, its cause or the right treatment.', competing: ['diet', 'blood loss', 'pregnancy', 'absorption', 'blood donation'], minQuality: 'value, unit, lab range and collection date confirmed', contraindications: [], wording: 'Your report flags low ferritin.', action: 'professional review', ...base },
  { id: 'ferritin.heavyPeriods', input: 'low ferritin + the person reported heavier periods', consequence: 'one possible source of iron loss to discuss with a clinician', direction: 'periods → iron loss (possible)', lag: 'months', evidence: 'womenshealth.gov iron-deficiency anaemia', uncertainty: 'Not every heavy period causes low iron; other causes are possible.', competing: ['diet', 'other blood loss'], minQuality: 'a report from the person, not an estimate', contraindications: [], wording: 'You mentioned heavier periods. That can be one possible source of iron loss, worth raising.', action: 'ask if useful', ...base, consent: 'reported by the person; ignored if cycle links are switched off' },
  { id: 'ferritin.tired', input: 'low ferritin + the person reported tiredness or workouts feeling harder', consequence: 'organise observations for a medical review; a lighter day only if the person chooses', direction: 'none implied', lag: 'unknown', evidence: 'WHO ferritin guidance', uncertainty: 'Tiredness has many causes.', competing: ['sleep', 'stress', 'illness', 'training load'], minQuality: 'a report from the person', contraindications: [], wording: 'You mentioned tiredness.', action: 'offer a choice', ...base },
  { id: 'ferritin.shedding', input: 'low ferritin + the person reported diffuse hair shedding', consequence: 'worth raising with a doctor', direction: 'none implied', lag: 'weeks to months', evidence: 'Systematic review, ferritin and non-scarring hair loss (pubmed 35415182)', uncertainty: 'The link is debated; illness, stress and other causes are common.', competing: ['recent illness (2–4 months before)', 'stress', 'thyroid', 'hairstyle'], minQuality: 'a report from the person; never from a photo', contraindications: [], wording: 'You mentioned hair shedding.', action: 'ask if useful', ...base },
  { id: 'ferritin.acne', input: 'low ferritin', consequence: 'acne', direction: 'not established', lag: '—', evidence: 'Only a small study (pubmed 23351097); not enough to act on', uncertainty: 'No reliable link.', competing: [], minQuality: '—', contraindications: [], wording: null, action: 'insufficient evidence', ...base },
  { id: 'ferritin.mood', input: 'low ferritin', consequence: 'low mood, irregular periods, poor mental health', direction: 'not established', lag: '—', evidence: 'not established for this use', uncertainty: '—', competing: [], minQuality: '—', contraindications: [], wording: null, action: 'do nothing', ...base },
]);
for (const r of REGISTER) if (!ACTIONS.includes(r.action)) throw new Error(`register ${r.id}: unknown action`);
const R = Object.fromEntries(REGISTER.map(r => [r.id, r]));

/* ---------- What the person reported (private, on this phone) ---------- */
export const NOTICED = Object.freeze([
  { id: 'tired', label: 'More tired than usual' },
  { id: 'harder', label: 'Workouts feel harder' },
  { id: 'shedding', label: 'More hair shedding' },
  { id: 'heavy', label: 'Heavier periods', periods: true },
]);
const reportsOf = S => (S.reported ||= { items: {}, none: null });
/** Tick or untick one thing. Each is dated; untick removes it at once (and every link built on it). */
export function report(S, id, on, now = Date.now()) {
  const r = reportsOf(S);
  if (id === 'none') { r.items = {}; r.none = on ? now : null; return r; }
  if (!NOTICED.some(n => n.id === id)) return null;
  if (on) { r.items[id] = { at: now }; r.none = null; } else delete r.items[id];
  return r;
}
/** Asking about periods only makes sense for someone who has them; cycle links can be switched off. */
export const periodsRelevant = S => S?.profile?.sex === 'female' || !!S?.profile?.cycleTracking;
// Either switch withdraws cycle links: the Connections toggle or "What the brain uses" → cycle off.
const cycleLinksOff = S => S?.profile?.cycleLinks === false || !!S?.dayBrainPrefs?.off?.cycle;
export function reported(S) {
  const items = { ...(S?.reported?.items || {}) };
  if (cycleLinksOff(S) || !periodsRelevant(S)) delete items.heavy;
  return items;
}

/* ---------- The ferritin evaluation ---------- */
const sexOf = S => S?.profile?.sex;
// Only readable results (13 Dec 2026 review, clinical.md validation: a malformed stored record never drives anything).
const latest = (S, id) => B.validLog(S?.longevity?.bloods || []).filter(e => e.id === id).sort((a, b) => b.at - a.at)[0] || null;
const fmtDay = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const show = e => { const x = B.shown(e); return `${x.value} ${x.unit}`; };

/**
 * Everything about a low ferritin for this person, decided once. Returns null when there is no confirmed ferritin.
 * { flagged, entry, range, links:[{id,text}], excluded:[{id,why}], uncertain:[...], invitation, choices, todayCard, timeline }
 */
const notForThisPerson = S => S?.profile?.ageBand === 'under18' || (+S?.profile?.age > 0 && +S.profile.age < 18)
  || (S?.profile?.healthFlags || []).some(f => /pregnan|breastfeed/i.test(f)) || S?.profile?.pregnant === true || S?.beauty?.pregnant === true || S?.profile?.breastfeeding === true || maternalNow(S); // any screen (25 Dec 2026, Twin brief 05)
export function ferritin(S, now = Date.now()) {
  const e = latest(S, 'ferritin'); if (!e || !B.marker('ferritin')) return null;
  // Adults only, and not in pregnancy or while breastfeeding (the register's population; js/bloods.js: typical ranges
  // are "not for children or pregnancy"). They keep the plain "Ask your doctor about this result" line from
  // js/bloods-rules.js, with no food ideas, lighter-day offer or links (compliance review, 2026-12-12).
  if (notForThisPerson(S)) return null;
  const b = band(RULE.ferritin, e, sexOf(S));
  const flagged = (b.band === 'out' || b.band === 'urgent') && b.side === 'low';
  const rep = reported(S), has = k => !!rep[k];
  const hb = latest(S, 'hb'), crp = latest(S, 'crp');
  const illRecently = Object.entries(S?.dayBrain?.days || {}).some(([k, d]) => d?.ill && now - Date.parse(`${k}T12:00:00`) < 30 * 864e5);
  const out = { flagged, entry: e, range: b.range, links: [], excluded: [], uncertain: [], invitation: null, choices: [], todayCard: null, timeline: [] };
  out.timeline.push({ at: e.at, what: `Ferritin ${show(e)} (${b.range.source === 'lab' ? 'lab range' : 'typical range'} ${b.range.lo ?? '–'}–${b.range.hi ?? '–'})${flagged ? ': below the range' : ''}` });
  for (const n of NOTICED) if (rep[n.id]) out.timeline.push({ at: rep[n.id].at, what: `You noted: ${n.label.toLowerCase()}` });
  out.timeline.sort((a, b2) => a.at - b2.at);
  if (!flagged) return out; // within range: nothing to connect, no invitation, no plan change
  out.links.push({ id: 'ferritin.lowFlag', text: R['ferritin.lowFlag'].wording });
  if (has('heavy')) out.links.push({ id: 'ferritin.heavyPeriods', text: R['ferritin.heavyPeriods'].wording });
  if (has('tired') || has('harder')) out.links.push({ id: 'ferritin.tired', text: has('tired') && has('harder') ? 'You mentioned tiredness and that workouts feel harder.' : has('tired') ? R['ferritin.tired'].wording : 'You mentioned that workouts feel harder.' });
  if (has('shedding')) out.links.push({ id: 'ferritin.shedding', text: R['ferritin.shedding'].wording });
  out.excluded.push({ id: 'ferritin.acne', why: 'There is no reliable evidence linking low ferritin to acne, so no acne alert.' }, { id: 'ferritin.mood', why: 'Ferritin is not used to explain mood, periods or mental health.' });
  out.uncertain.push(R['ferritin.lowFlag'].uncertainty);
  out.uncertain.push(hb ? `Haemoglobin on ${fmtDay(hb.at)}: ${show(hb)}. Your doctor can say what the two mean together.` : 'No haemoglobin result on this phone. Your doctor may want a full blood count.');
  if (crp || illRecently) out.uncertain.push('Illness or inflammation can change ferritin readings, so the timing matters.');
  if (has('shedding')) out.uncertain.push(R['ferritin.shedding'].uncertainty);
  // One invitation, built only from what this person reported.
  const said = [has('tired') && 'tiredness', has('harder') && 'workouts feeling harder', has('shedding') && 'hair shedding', has('heavy') && 'heavier periods'].filter(Boolean);
  const list = said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}` : said[0];
  // Only say "your report flags" when the report's own range did; with the app's typical range, say so.
  const lead = b.range.source === 'lab' ? 'Your report flags low ferritin.' : 'Your ferritin is below the typical range. Your lab\'s own range may differ.';
  out.invitation = said.length ? `${lead} You also mentioned ${list}. Would you like a short summary to take to your doctor?` : null;
  out.todayCard = out.invitation || `${lead} Worth asking your doctor about it. Nothing in your training changes.`;
  out.choices.push({ id: 'summary', label: 'Make a summary for my doctor' }, { id: 'food', label: 'Show food ideas' });
  if (has('tired') || has('harder')) out.choices.push({ id: 'lighter', label: 'A lighter day each week, while this is looked at' });
  return out;
}

/** The editable appointment summary (private; sharing is a separate action). */
export function summaryDraft(S, now = Date.now()) {
  const f = ferritin(S, now); if (!f?.flagged) return null;
  const rep = reported(S), e = f.entry, hb = latest(S, 'hb');
  const lines = ['For my appointment', '', 'Results', `- Ferritin ${show(e)} on ${fmtDay(e.at)}${e.lab ? ` (${e.lab})` : ''}; ${f.range.source === 'lab' ? 'lab range' : 'typical range'} ${f.range.lo ?? '–'}–${f.range.hi ?? '–'}. Flagged below the range.`];
  if (hb) lines.push(`- Haemoglobin ${show(hb)} on ${fmtDay(hb.at)}.`);
  const noted = NOTICED.filter(n => rep[n.id]);
  if (noted.length) { lines.push('', 'What I have noticed'); for (const n of noted) lines.push(`- ${n.label} (noted ${fmtDay(rep[n.id].at)})`); }
  lines.push('', 'Questions', '- What could explain a low ferritin for me?', '- Do I need any other tests, for example a full blood count?');
  if (rep.heavy) lines.push('- Could heavier periods be part of this?');
  if (rep.tired || rep.harder) lines.push('- Should I change anything in my training while this is looked at?');
  lines.push('', 'Written by me with the Shred app. Not a diagnosis.');
  return lines.join('\n');
}
export const FOOD_IDEAS = Object.freeze(['Red meat such as qeema a few times a week, if you eat meat', 'Daal, cholay or rajma with lemon, guava or an orange on the side', 'Palak with something rich in vitamin C', 'Chai or coffee an hour away from meals, not with them']);

/** The person's choice: a lighter training day each week while the low ferritin is looked at (never automatic). */
export function chooseLighter(S, on, now = Date.now()) {
  const f = ferritin(S, now), w = ensure(S), key = 'ferritin:lighterDay';
  if (!on) { delete w.changes[key]; return false; }
  if (!f?.flagged || !(reported(S).tired || reported(S).harder)) return false;
  w.changes[key] = { key, by: 'person', rule: 'ferritin', action: 'lighterDay', area: 'training', kind: 'lighterDay', text: 'One lighter day a week: one set fewer on the extra exercises', why: 'You chose this while your ferritin result is looked at', band: 'out', side: 'low', sampleAt: f.entry.at, since: now, perWeek: 1, startIndex: 0, chosen: true };
  return true;
}
