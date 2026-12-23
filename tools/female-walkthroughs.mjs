// Prints the two client walkthroughs for docs/founder/2026-12-23-female/ (QK female brief, 23 Dec 2026): the Karachi
// prenatal client and the Dubai postpartum client, each with the live day-one decision, the decision record, the
// per-department trace, and the PREVIEW week (unsigned, for the clinician). Synthetic people only.
// Run: TZ=Asia/Karachi node tools/female-walkthroughs.mjs > docs/founder/2026-12-23-female/walkthroughs.md
import * as LC from '../js/lifestage-card.js';
import * as SR from '../js/stage-resolver.js';
import * as SP from '../js/stage-plan.js';
import * as TG from '../js/train-guard.js';
import * as N from '../js/nutrition.js';
const NOW = Date.parse('2026-12-23T09:00:00+05:00'), out = [], say = s => out.push(s);
const LIB = { squat: { id: 'squat', name: 'Back Squat', kind: 'gym' }, bench: { id: 'bench', name: 'Bench Press', kind: 'gym', pattern: 'bench' }, jump: { id: 'jump', name: 'Box Jump', kind: 'plyo' }, sprint: { id: 'sprint', name: 'Sprint intervals', kind: 'run' }, run: { id: 'run', name: 'Easy run', kind: 'run' }, walk: { id: 'walk', name: 'Walk', kind: 'cardio' } };
const table = (head, rows) => { say(`| ${head.join(' | ')} |`); say(`|${head.map(() => '---').join('|')}|`); rows.forEach(r => say(`| ${r.map(c => String(c).replace(/\|/g, '/')).join(' | ')} |`)); say(''); };
const week = w => { say(`Status: **${w.status}**. Rule: \`${w.rule}\`. Template used: \`${w.key}\`.`); say('');
  table(['Day', 'Main option', 'Easier option', 'Busy-day minimum'], w.days.map(d => [d.day, d.main + (d.notes?.length ? ` (${d.notes.join('; ')})` : ''), d.alt, d.busy]));
  if (w.notes.length) { say('Notes for the week:'); w.notes.forEach(n => say(`- ${n}`)); say(''); }
  if (w.food.length) { say('Food:'); w.food.forEach(n => say(`- ${n}`)); say(''); }
  say(`Who it is for: ${w.path.eligibility}`); say(''); say(`Who it is not for: ${w.path.exclusions}`); say(''); say(`Stop and get help: ${w.path.stop}`); say(''); say(`Looked at again: ${w.path.review}`); say('');
  say('What each input changed:'); say(''); table(['Input', 'Effect'], w.trace.map(t => [t.input, t.effect])); };
const live = (S, title) => { const d = SP.dayPlan(S, { day: '2026-12-23', now: NOW, session: { planned: true } }), g = TG.conditionGuards(S, { now: NOW });
  say(`**${title}** (live, cautious rules only)`); say('');
  say(`- One action: ${d.action.text}`); say(`- Easier option: ${d.alt?.text || 'none'}`); say(`- Reason shown to her: ${d.reason}`); say(`- Paused, as listed on her card: ${d.paused.join('; ')}`);
  say(`- Calorie cut: ${N.deficitHeld(S.profile) ? 'held (' + N.deficitHeld(S.profile) + ')' : 'allowed'}`); say(`- Left out of the workout builder (sample library): ${g.avoid(LIB).join(', ') || 'nothing'}`); say(`- All-out tests: ${g.noMax ? 'off' : 'allowed'}; smallest set: ${g.minReps || 'no floor'} reps; sets added by the app: ${g.noAdd ? 'none' : 'as usual'}`); say(`- Rules behind it: ${d.rules.join(', ')}`); say(''); };

say('# Two client walkthroughs'); say('');
say('Made by `tools/female-walkthroughs.mjs` from the same rule code the app runs. The people are invented. The "live" parts are what the app does today. The weeks are **previews for the clinician**: unsigned, and not shown in the app. Nothing here is clinical validation.'); say('');

/* ---------- 1. Karachi, prenatal ---------- */
say('## 1. Karachi: fat-loss goal, an old interval workout, pregnant, nausea, takeaway lunch only'); say('');
{ const S = { profile: { gender: 'woman', age: 29, goal: 'lose', city: 'Karachi' }, food: { supp: { flags: [] } } };
  const before = SR.resolve(S, { now: NOW }), gb = TG.conditionGuards(S, { now: NOW });
  say('**Before she answers** (live)'); say(''); say(`- Calorie cut: ${N.deficitHeld(S.profile) ? 'held' : 'allowed, as her fat-loss goal asks'}`); say(`- Left out of the workout builder: ${gb.avoid(LIB).join(', ') || 'nothing (sprint intervals and box jumps are in)'}`); say(`- All-out tests: ${gb.noMax ? 'off' : 'allowed after one general question ("is there any reason to hold back today?")'}`); say('');
  LC.applyCard(S, { picks: ['pregnant'], use: true }, NOW); LC.answerFollowUp(S, 'restrictions', 'no', NOW); LC.answerFollowUp(S, 'pregWeek', 't2', NOW, 'clinician');
  const rec = SR.record(S, NOW), after = SR.resolve(S, { now: NOW });
  say('She ticks "I\'m pregnant", taps "Use for my plan", says her doctor has set no activity limit and that her doctor told her she is 14 to 27 weeks.'); say('');
  live(S, 'Day one after her answer');
  say('**Decision record kept on her phone**'); say(''); say('```json'); say(JSON.stringify({ ...rec, at: '(time of the change)' }, null, 1)); say('```'); say('');
  say('**Trace: what changed in each department, and why**'); say(''); table(['Department', 'Changed?', 'Now', 'Why'], SR.trace(before, after).map(t => [t.dept, t.changed ? 'yes' : 'no', t.now, t.why]));
  say('**The prenatal week (PREVIEW, rule LS-PRE-WEEK, not signed)**'); say(''); const w = SP.previewWeek('prenatal', { weekBand: 't2', nausea: true, takeawayLunch: true }); week(w);
  say('**The week after, when she asked for an easier day twice (PREVIEW)**'); say(''); const n = SP.nextWeek(w, { easierDays: 2 });
  table(['Day', 'Main option'], n.days.map(d => [d.day, d.main + (d.notes?.length ? ` (${d.notes.join('; ')})` : '')])); say(`Last trace line: ${n.trace.at(-1).input} → ${n.trace.at(-1).effect}`); say(''); }

/* ---------- 2. Dubai, postpartum ---------- */
say('## 2. Dubai: recovering after a caesarean, sleeping in fragments, pumping, wants to run'); say('');
{ const S = { profile: { gender: 'woman', age: 33, goal: 'lose', city: 'Dubai', exerciseCleared: true }, food: { supp: { flags: [] } } };
  const before = SR.resolve(S, { now: NOW });
  LC.applyCard(S, { picks: ['postpartum', 'breastfeeding'], use: true }, NOW); LC.answerFollowUp(S, 'restrictions', 'no', NOW); LC.answerFollowUp(S, 'ppSince', 'w6-12', NOW); LC.answerFollowUp(S, 'feeding', 'pumping', NOW);
  const rec = SR.record(S, NOW), after = SR.resolve(S, { now: NOW });
  say('She ticks "I\'m recovering after birth" and "I\'m breastfeeding or pumping", taps "Use for my plan", says 6 to 12 weeks and pumping. Her profile already holds a general "a doctor has cleared me to exercise".'); say('');
  live(S, 'Day one');
  say('**She tries to get running back** (live)'); say('');
  const row = (step, S2 = S, t = NOW) => { const r = LC.impactReady(S2, t), g = TG.conditionGuards(S2, { now: t }); return [step, g.avoid(LIB).includes('run') ? 'gated' : 'open', r.why, g.noMax ? 'off' : 'allowed']; };
  const rows = [row('General exercise clearance already on file')];
  LC.setRunOk(S, true, NOW + 1); rows.push(row('She says her physio approved running for this recovery', S, NOW + 2));
  LC.setReadiness(S, ['leak'], NOW + 3); rows.push(row('Readiness check: she ticks "leaking"', S, NOW + 4));
  LC.setReadiness(S, [], NOW + 5); rows.push(row('Readiness check repeated: nothing ticked', S, NOW + 6));
  LC.setFeel(S, 'wrong', '2026-12-24', NOW + 864e5); rows.push(row('Next day: "Something feels wrong"', S, NOW + 864e5));
  table(['Step', 'Running and jumping', 'Why (code)', 'All-out tests'], rows);
  say('**Decision record kept on her phone**'); say(''); say('```json'); say(JSON.stringify({ ...rec, at: '(time of the change)' }, null, 1)); say('```'); say('');
  say('**Trace**'); say(''); table(['Department', 'Changed?', 'Now', 'Why'], SR.trace(before, after).map(t => [t.dept, t.changed ? 'yes' : 'no', t.now, t.why]));
  say('**The postnatal week, pumping (PREVIEW, rules LS-POST-GRADE and LS-LACT-1, not signed)**'); say(''); const w = SP.previewWeek('postnatal', { step: 'impact', csection: true, brokenSleep: true, pumping: true }); week(w);
  say('**The same client with no lactation (PREVIEW)**: the days are the same and running stays gated; only the feeding support differs.'); say(''); const w2 = SP.previewWeek('postnatal', { step: 'impact', csection: true, brokenSleep: true, pumping: false });
  say(`- Food lines with pumping: ${w.food.length}. Without: ${w2.food.length}.`); say(`- Days identical: ${JSON.stringify(w.days) === JSON.stringify(w2.days) ? 'yes' : 'no'}. Template in both: \`${w2.key}\` (she asked for the impact step; it was held).`); say('');
  say('**The week after she reports new pain (PREVIEW)**'); say(''); const n = SP.nextWeek(SP.previewWeek('postnatal', { step: 'impact', runApproved: true, readinessClear: true, pumping: true }), { newPain: true });
  table(['Day', 'Main option'], n.days.map(d => [d.day, d.main])); say(`Last trace line: ${n.trace.at(-1).input} → ${n.trace.at(-1).effect}`); say(''); }
console.log(out.join('\n'));
