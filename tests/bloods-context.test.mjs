// 26 Dec 2026, deliberate (QK: "all scores on the home page", "Longevity is the assessments", "extremely simple"): studies stay in the page source for reviewers, in a fold members no longer see (css/styles.css data-srcs).
// Four questions about a blood sample, asked before its results are read (build 2, item 7; 23 Dec 2026).
// Run: node tests/bloods-context.test.mjs
import * as C from '../js/bloods-context.js';
import * as B from '../js/bloods.js';
import * as BP from '../js/bloodsplan.js';
import { reportPlan } from '../js/bloods-report-plan.js';
import { reportPlanHTML, contextHTML } from '../js/bloods-report-plan-ui.js';
import { readFileSync } from 'node:fs';
let fails = 0; const ok = (n, c, d = '') => { if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 20, 9).getTime(), AT = NOW - 3 * DAY;
const e = (id, si, x = {}) => ({ id, si, unit: B.marker(id).units[0], value: si, at: AT, draw: 'r1', confirmed: true, ...x });
const S0 = (bloods, extra = {}) => ({ profile: { sex: 'female' }, longevity: { bloods }, ...extra });
const KEY = 'd:r1';
const item = (P, rule) => P.items.find(i => i.rule === rule);
const statuses = i => Object.values(i.levers).flat().map(x => x.status);

// The questions
ok('four questions, each with a plain why and a source', C.QUESTIONS.length === 4 && C.QUESTIONS.every(q => q.q.endsWith('?') || /supplements\.$/.test(q.q)) && C.QUESTIONS.every(q => q.why && q.source.text));
ok('questions are short (20 words or fewer)', C.QUESTIONS.every(q => q.q.split(/[.?]\s*/).filter(Boolean).every(s => s.trim().split(/\s+/).length <= 20)), C.QUESTIONS.map(q => q.q));
ok('every research source names a PubMed id; judgement is labelled', C.QUESTIONS.every(q => (q.source.basis === 'P' ? /PMID \d{7,8}/.test(q.source.text) : q.source.basis === 'J')));
ok('no banned words', !/accurate|validated|diagnose|\btreat\b|cure|unlock|elevate/i.test(JSON.stringify(C.QUESTIONS) + Object.values(C.MARKER_EFFECTS).map(f => ['yes', 'no', 'unsure'].map(a => (f.hold?.(a) || '') + (f.caution?.(a) || '')).join(' ')).join(' ')));

// Saving
{ const S = S0([e('glucose', 7.5, { lo: 3.9, hi: 6.9 })]);
  ok('nothing saved: no context, and the sample is pending', C.contextOf(S, KEY) === null && C.pendingContext(S, NOW)[0]?.key === KEY);
  ok('a bad key or a bad answer is refused or dropped', C.setContext(S, '__proto__', { fasted: 'yes' }, NOW) === false && C.setContext(S, KEY, { fasted: 'maybe', hack: 'x' }, NOW) && C.contextOf(S, KEY).fasted === undefined && !('hack' in C.contextOf(S, KEY)));
  C.setContext(S, KEY, { fasted: 'no' }, NOW);
  ok('partly answered is still pending', !C.answered(C.contextOf(S, KEY)) && C.pendingContext(S, NOW).length === 1);
  C.setContext(S, KEY, { training: 'no', ill: 'no', biotin: 'no' }, NOW);
  ok('all four answered: no longer pending; earlier answers are kept', C.answered(C.contextOf(S, KEY)) && C.contextOf(S, KEY).fasted === 'no' && !C.pendingContext(S, NOW).length);
  ok('plain lines for the report', C.contextLines(C.contextOf(S, KEY)).join('|') === 'Fasted 8 hours or more: no|Hard training in the 7 days before: no|Unwell in the 2 weeks before: no|Biotin in the 2 days before: no');
  ok('skip counts as answered, and unanswered questions read as not sure', (() => { const T = S0([e('glucose', 7.5)]); C.setContext(T, KEY, { skipped: true }, NOW); return C.answered(C.contextOf(T, KEY)) && C.answerOf(C.contextOf(T, KEY), 'fasted') === 'unsure'; })());
  ok('a sample older than 120 days is not asked about', !C.pendingContext(S0([e('glucose', 7.5, { at: NOW - 200 * DAY })]), NOW).length);
  ok('at most 60 samples keep answers', (() => { const T = S0([]); for (let i = 0; i < 70; i++) C.setContext(T, `d:x${i}`, { fasted: 'yes' }, NOW + i); return Object.keys(T.longevity.drawContext).length === 60 && T.longevity.drawContext['d:x69']; })());
}

// Fasting glucose
{ const S = S0([e('glucose', 7.5, { lo: 3.9, hi: 6.9 })]);
  let P = reportPlan(S, NOW), g = item(P, 'glucose');
  ok('not answered: glucose ideas wait behind "answer the questions first"', g.needsContext === true && statuses(g).every(s => s === 'ask') && Object.values(g.levers).flat().every(x => x.ask === C.GATE_TEXT), g);
  ok('…the doctor line and the re-test line are still shown', g.doctor.length > 0 && /Re-test/.test(g.retest.text));
  ok('…and the plan lists the sample to ask about', P.context[0]?.key === KEY && P.contextQuestions.length === 4);
  C.setContext(S, KEY, { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no' }, NOW); P = reportPlan(S, NOW); g = item(P, 'glucose');
  ok('fasted: ideas show as notes as before', statuses(g).every(s => s === 'note') && !g.needsContext && !P.context.length);
  C.setContext(S, KEY, { fasted: 'no' }, NOW); g = item(reportPlan(S, NOW), 'glucose');
  ok('not fasted: every glucose idea is held, with "repeat it after an 8-hour fast"', statuses(g).every(s => s === 'ask') && Object.values(g.levers).flat().every(x => /not fasting.*Repeat it after an 8-hour fast/.test(x.ask)));
  C.setContext(S, KEY, { fasted: 'unsure' }, NOW); g = item(reportPlan(S, NOW), 'glucose');
  ok('not sure: held too', statuses(g).every(s => s === 'ask'));
}
// Urgent results are never hidden behind a question
{ const S = S0([e('glucose', 12, { lo: 3.9, hi: 6.9 })]), g = item(reportPlan(S, NOW), 'glucose');
  ok('urgent glucose: "see your doctor soon" shows with no answers given', g.kind === 'urgent' && /see your doctor soon/i.test(g.doctor[0]));
}
// CRP and illness
{ const S = S0([e('hscrp', 5, { lo: 0, hi: 3 })]);
  ok('CRP not answered: ideas wait', statuses(item(reportPlan(S, NOW), 'crp')).every(s => s === 'ask'));
  C.setContext(S, KEY, { fasted: 'yes', training: 'no', ill: 'yes', biotin: 'no' }, NOW);
  const c = item(reportPlan(S, NOW), 'crp');
  ok('unwell near the sample: CRP ideas are held, "repeat it when you are well"', statuses(c).every(s => s === 'ask') && Object.values(c.levers).flat().every(x => /Repeat it when you are well/.test(x.ask)));
  C.setContext(S, KEY, { ill: 'no' }, NOW);
  ok('well: CRP ideas show as notes', statuses(item(reportPlan(S, NOW), 'crp')).every(s => s === 'note'));
}
// Triglycerides: non-fasting is acceptable (a note, never a hold)
{ const S = S0([e('tg', 2.4, { lo: 0, hi: 1.7 })]); C.setContext(S, KEY, { fasted: 'no', training: 'no', ill: 'no', biotin: 'no' }, NOW);
  const t = item(reportPlan(S, NOW), 'tg');
  ok('not fasted: triglyceride ideas still show, with a caution', statuses(t).every(s => s === 'note') && t.cautions.some(c => /acceptable for fats/.test(c)));
}
// Doctor-only results: a caution is added, the doctor line stays
{ const S = S0([e('alt', 80, { lo: 0, hi: 41 }), e('tsh', 0.2, { lo: 0.27, hi: 4.2 })]); C.setContext(S, KEY, { fasted: 'yes', training: 'yes', ill: 'no', biotin: 'yes' }, NOW);
  const P = reportPlan(S, NOW), a = item(P, 'alt'), t = item(P, 'tsh');
  ok('hard training: ALT keeps "see your doctor" and gains "repeat after an easy week"', /see your doctor/i.test(a.doctor[0]) && a.cautions.some(c => /repeat after an easy week/.test(c)));
  ok('biotin: TSH keeps "see your doctor" and gains the biotin line', /see your doctor/i.test(t.doctor[0]) && t.cautions.some(c => /biotin.*falsely low/i.test(c)));
  ok('no answer: no caution is invented', (() => { const T = S0([e('alt', 80, { lo: 0, hi: 41 })]); return !item(reportPlan(T, NOW), 'alt').cautions.some(c => /trained hard/.test(c)); })());
}
// HbA1c with abnormal red cells: computed, never asked
{ const S = S0([e('hba1c', 6.8, { hi: 6.4 }), e('hb', 105, { lo: 120, hi: 150 })]); C.setContext(S, KEY, { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no' }, NOW);
  ok('haemoglobin outside its lab range: HbA1c carries "can mislead"', C.redCellFlag(S, KEY) && item(reportPlan(S, NOW), 'hba1c').cautions.includes(C.RED_CELL_NOTE));
  ok('red cells in range: no such line', !C.redCellFlag(S0([e('hba1c', 6.8, { hi: 6.4 }), e('hb', 130, { lo: 120, hi: 150 })]), KEY));
}
// The hold reaches the plan itself, even for a reviewed rule (stand-in reviewer; the real register is untouched)
{ const S = S0([e('glucose', 7.5, { lo: 3.9, hi: 6.9 })]); BP.update(S, NOW); BP.decide(S, 'accept', null, {}, NOW);
  const YES = () => true;
  ok('questions not answered: an accepted glucose change does not reach the plan', BP.applied(S.bloodPlan, YES).filter(c => c.area !== 'nudge').length === 0 && Object.values(S.bloodPlan.changes).filter(c => c.area !== 'nudge').every(c => c.held === 'g-sample'));
  C.setContext(S, KEY, { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no' }, NOW); BP.update(S, NOW + 1000);
  ok('fasted: the hold clears', BP.applied(S.bloodPlan, YES).filter(c => c.area !== 'nudge').length > 0 && Object.values(S.bloodPlan.changes).every(c => !c.held));
  C.setContext(S, KEY, { fasted: 'no' }, NOW); BP.update(S, NOW + 2000);
  ok('not fasted: held again', BP.applied(S.bloodPlan, YES).filter(c => c.area !== 'nudge').length === 0);
  ok('with the real register nothing is applied either way', BP.applied(S.bloodPlan).filter(c => c.area !== 'nudge').length === 0);
}
// Biological Age hold
{ const S = S0([e('glucose', 5)]); C.setContext(S, KEY, { ill: 'yes' }, NOW);
  ok('unwell: Biological Age is held for that sample', /unwell/.test(C.bioAgeHold(S, KEY)));
  C.setContext(S, KEY, { ill: 'no', training: 'yes' }, NOW);
  ok('hard training: held', /trained hard/.test(C.bioAgeHold(S, KEY)));
  C.setContext(S, KEY, { training: 'no' }, NOW);
  ok('neither: not held', C.bioAgeHold(S, KEY) === null);
}
// The card
{ const S = S0([e('glucose', 7.5, { lo: 3.9, hi: 6.9 })]); let h = reportPlanHTML(S, NOW);
  ok('card: the questions card with 12 answer buttons, one filled button and a Skip link', /id="bcCard"/.test(h) && (h.match(/data-bca=/g) || []).length === 12 && (h.match(/class="cta"/g) || []).length === 1 && /data-bcskip/.test(h));
  // 28 Dec 2026 (QK: no explanations on screens): the sentence is gone from the card; saving still says it (js/bloods-report-plan-ui.js).
  ok('card: no explanation above the questions', !/Your answers change/.test(h));
  ok('card: the science sits behind a "Why?" fold', /<summary data-srcs>Why\?<\/summary>/.test(h) && /PMID 17764474/.test(h) && /PMID 32118725/.test(h));
  C.setContext(S, KEY, { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no' }, NOW); h = reportPlanHTML(S, NOW);
  ok('answered: one line with a Change link replaces the questions', !/id="bcCard"/.test(h) && /id="bcDone"/.test(h) && /data-bcedit="d:r1"/.test(h));
  ok('report text is escaped', !/<script/.test(contextHTML(S0([e('glucose', 7.5, { lo: 3.9, hi: 6.9, draw: 'r1' })]), { context: [{ key: 'd:"><script>', date: '2026-12-17' }], items: [] })));
}
// Privacy: the answers are not in any upload list
{ const sync = readFileSync(new URL('../js/sync.js', import.meta.url), 'utf8');
  ok('js/sync.js never mentions drawContext', !/drawContext/.test(sync));
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
