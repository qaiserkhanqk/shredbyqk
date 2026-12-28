// The one supplement-dose eligibility gate (js/supplements.js doseGate), QK's final decision of 20 Dec 2026
// (pre-launch brief §4): no personalised supplement dose until every eligibility answer is known. Unknown never means
// healthy. Run: node tests/supp-eligibility.test.mjs
//
// 1. The gate itself: every reason it must recognise.
// 2. Every entry point that can show a number: the guide (Food, Longevity via guide), the checker (My supplements),
//    the supplement-label checker (js/suppcheck.js), blood results (fromBloods, with stale/missing/conflicting labs),
//    Muhammad's local supplements answer (js/assist.js), the stored knowledge answers and the FAQ (through the chat
//    guard), the server's prompt (js/chatbot.js buildPrompt) and the server's posted reply (tools/chat-assistant.mjs).
// 3. A sweep over synthetic profiles (the journey100k generator's supp.elig scenarios plus an exhaustive grid):
//    zero dose disclosures wherever the gate is closed, and doses still shown for eligible adults (the counterexample).
import * as SUPP from '../js/supplements.js';
import { assess } from '../js/suppcheck.js';
import { answer as assistAnswer } from '../js/assist.js';
import { buildPrompt } from '../js/chatbot.js';
import { KNOWLEDGE } from '../js/knowledge.js';
import { KB } from '../js/muhammad-knowledge.js';
import { getBloodsSignals } from '../js/bloodsplan.js';
import { answer as serverAnswer, suppGateFor } from '../tools/chat-assistant.mjs';
import { scenarios } from '../tools/journey100k/generator.mjs';
import fs from 'node:fs';

let fails = 0, count = 0;
const check = (n, ok, d = '') => { count++; if (!ok) fails++; if (!ok || process.env.VERBOSE) console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + String(d).slice(0, 400) : ''}`); };
const DAY = 864e5, NOW = Date.parse('2026-12-20T10:00:00+04:00');
const D = SUPP.doseDisclosures;
const ADULT = { age: 30, sex: 'male', goal: 'muscle', trainDays: 4, proteinAvg: 110, proteinTarget: 150, fishDays: 0, loggedDays: 10, sleepPoor: true, stressHigh: true, weightKg: 70, flags: [] };
const OK = { ...ADULT, confirmedNone: true };

/* ---------- 1. The gate ---------- */
const why = c => SUPP.doseGate(c)?.why ?? null;
check('confirmed adult: no gate', why(OK) === null);
check('18+ band, no exact age, confirmed: a known adult, no gate', why({ adult: true, confirmedNone: true }) === null);
for (const [label, c, want] of [
  ['age unknown', { confirmedNone: true }, 'noAge'], ['age 0', { age: 0, confirmedNone: true }, 'noAge'], ['age 150', { age: 150, confirmedNone: true }, 'noAge'],
  ['age as text', { age: 'abc', confirmedNone: true }, 'noAge'], ['under-18 band', { minor: true, confirmedNone: true }, 'age'], ['age 16', { age: 16, confirmedNone: true }, 'age'],
  ['age 17 band 18+ (exact age wins)', { age: 17, adult: true, confirmedNone: true }, 'age'], ['health question unanswered', { age: 30 }, 'unconfirmed'],
  ['regular medicine', { age: 30, flags: ['meds'] }, 'meds'], ['regular medicine even if "none" ticked earlier', { age: 30, flags: ['meds'], confirmedNone: true }, 'meds'],
  ['pregnant (flag)', { age: 30, flags: ['pregnant'] }, 'lifeStage'], ['breastfeeding / trying (life stage)', { age: 30, lifeStage: true, confirmedNone: true }, 'lifeStage'],
  ['pregnant (cycle status)', { age: 30, cycleStatus: 'pregnant', confirmedNone: true }, 'lifeStage'], ['after birth (cycle status)', { age: 30, cycleStatus: 'postpartum', confirmedNone: true }, 'lifeStage'],
  ...['kidney', 'liver', 'thyroid', 'heart', 'pmos'].map(f => [`declared ${f} condition`, { age: 30, flags: [f], confirmedNone: true }, 'condition']),
  ['PCOS (old flag name)', { age: 30, flags: ['pcos'], confirmedNone: true }, 'condition'],
]) check(`gate: ${label} → ${want}`, why(c) === want, JSON.stringify(SUPP.doseGate(c)));
check('gate: a vegetarian diet is not a condition (doses stay)', why({ ...OK, flags: ['veg'] }) === null);
check('gate: block only for under 18 and pregnancy/breastfeeding/trying', SUPP.doseGate({ age: 16 }).block && SUPP.doseGate({ age: 30, lifeStage: true }).block && !SUPP.doseGate({ age: 30 }).block && !SUPP.doseGate({ age: 30, flags: ['meds'] }).block);
const lab = s => SUPP.doseGate(OK, { lab: s })?.why ?? null;
check('lab: a fresh result in range of a known band → no gate', lab({ id: 'vitd', band: 'out', side: 'low', stale: false }) === null);
check('lab: stale → gate', lab({ id: 'vitd', band: 'out', stale: true }) === 'lab');
check('lab: no usable band → gate', lab({ id: 'vitd', band: 'none' }) === 'lab' && lab({ id: 'vitd' }) === 'lab');
check('lab: conflicting same-day results → gate', lab({ id: 'vitd', band: 'out', conflict: true }) === 'lab');
check('lab: the person\'s own gate comes first (no age beats a stale lab)', SUPP.doseGate({ confirmedNone: true }, { lab: { band: 'out', stale: true } }).why === 'noAge');
for (const c of [{}, { age: 30 }, { age: 30, flags: ['meds'] }, { age: 30, flags: ['kidney'] }, { age: 16 }, { age: 30, lifeStage: true }]) {
  const g = SUPP.doseGate(c);
  check(`gate ${g.why}: one plain sentence, no number in the "dose" line`, typeof g.sentence === 'string' && g.sentence.split(/[.!?](\s|$)/).filter(x => x && x.trim()).length <= 2 && !D(g.dose || '').length, JSON.stringify(g));
}
check('gate: missing age → action "Add your age" (profile); unanswered → "Answer the health question" (food)', SUPP.doseGate({}).action?.go === 'profile' && SUPP.doseGate({ age: 30 }).action?.go === 'food');

/* ---------- 2. Entry points ---------- */
// The guide (Food → Your supplement guide; Longevity and the chat read the same guide).
const g0 = SUPP.guide(OK);
check('guide, eligible adult: doses shown (counterexample)', g0.items.some(i => D(i.dose).length) && !g0.gate, JSON.stringify(g0.items.map(i => i.dose)));
for (const [label, c] of [['no age', { ...ADULT, age: null }], ['unanswered', ADULT], ['medicine', { ...ADULT, flags: ['meds'] }], ['PCOS', { ...ADULT, sex: 'female', flags: ['pcos'], confirmedNone: true }], ['kidney', { ...ADULT, flags: ['kidney'], confirmedNone: true }]]) {
  const g = SUPP.guide(c), txt = JSON.stringify(g.items.map(i => i.dose));
  check(`guide (${label}): items listed, no number in any dose, every item "ask first"`, g.items.length > 0 && g.items.every(i => !/\d/.test(i.dose) && i.askFirst && i.withheld) && !D(txt).length, txt);
  check(`guide (${label}): one gate line with the sentence`, !!g.gateLine?.text && g.gate === SUPP.doseGate(c).why);
  check(`guide (${label}): the existing cautions stay`, g.items.some(i => i.caution), JSON.stringify(g.items.map(i => i.caution)));
}
for (const c of [{ ...ADULT, age: 15 }, { ...ADULT, flags: ['pregnant'] }, { ...ADULT, lifeStage: true }]) check(`guide blocked (${why(c)}): no list at all`, SUPP.guide(c).items.length === 0 && !!SUPP.guide(c).blocked);

// The checker of what they take (Food → My supplements). Recording is allowed; the app's own verdict and figures wait.
const PRODUCTS = [['Creatine', '5 g'], ['Vitamin D3', '2000 IU'], ['Vitamin D3', '10000 IU'], ['Magnesium', '200 mg'], ['Omega 3', '1000 mg'], ['Caffeine', '300 mg'], ['Caffeine', ''], ['Ashwagandha', '600 mg'], ['Iron', '18 mg'], ['Berberine', '500 mg'], ['Glycine', '3 g'], ['Turmeric', '500 mg'], ['Vitamin D3', '2 to 5 tablets']];
const noOwnFigure = (v, typed) => { const typedNums = new Set((String(typed).match(/\d[\d,.]*/g) || [])); return D(v.text + ' ' + v.caution).filter(x => ![...typedNums].some(n => x.text.includes(n))).length === 0; };
check('check, eligible adult: still judged with the usual dose (counterexample)', /usual dose/.test(SUPP.check({ name: 'Creatine', dose: '' }, OK).text));
for (const [label, c] of [['no age', { ...ADULT, age: null }], ['unanswered', ADULT], ['medicine', { ...ADULT, flags: ['meds'] }], ['kidney', { ...ADULT, flags: ['kidney'], confirmedNone: true }], ['stale/age band 18+ unanswered', { ...ADULT, age: null, adult: true }]]) {
  const vs = PRODUCTS.map(([name, dose]) => [dose, SUPP.check({ name, dose }, c)]);
  check(`check (${label}): no figure of the app's own in any verdict`, vs.every(([d, v]) => noOwnFigure(v, d)), JSON.stringify(vs.map(([, v]) => v.text)));
  check(`check (${label}): never "on your guide" or "fine"`, vs.every(([, v]) => !['ok', 'nodose'].includes(v.kind) && !/On your guide/.test(v.text)), JSON.stringify(vs.map(([, v]) => v.kind)));
  check(`check (${label}): over the upper limit is still said`, SUPP.check({ name: 'Vitamin D3', dose: '10000 IU' }, c).kind === 'above' && /4,000 IU/.test(SUPP.check({ name: 'Vitamin D3', dose: '10000 IU' }, c).text));
  check(`check (${label}): iron and berberine keep their doctor warnings`, SUPP.check({ name: 'Iron', dose: '18 mg' }, c).kind === 'doctor' && SUPP.check({ name: 'Berberine', dose: '500 mg' }, c).kind === 'doctor');
  check(`check (${label}): an unreadable amount still asks for a correction`, SUPP.check({ name: 'Vitamin D3', dose: '2 to 5 tablets' }, c).kind === 'unclear');
}
check('check: unanswered → "recorded" (saved, not a recommendation)', SUPP.check({ name: 'Creatine', dose: '5 g' }, { ...ADULT }).kind === 'recorded' && /Saved/.test(SUPP.check({ name: 'Creatine', dose: '5 g' }, { ...ADULT }).text));

// The supplement-label checker (js/suppcheck.js): no "fits" go-ahead, no per-kg figure, while eligibility is incomplete.
const LABELS = [{ id: 'p1', product: 'Pre-workout', reason: 'energy', ingredients: [{ name: 'Caffeine', amount: 150, unit: 'mg' }] },
  { id: 'p2', product: 'Creatine', reason: 'strength', ingredients: [{ name: 'Creatine', amount: 5, unit: 'g' }] },
  { id: 'p3', product: 'D3', reason: 'bones', ingredients: [{ name: 'Vitamin D3', amount: 1000, unit: 'IU' }] },
  { id: 'p4', product: 'Ashwagandha', reason: 'sleep', ingredients: [{ name: 'Ashwagandha', amount: 300, unit: 'mg' }] }];
const rowsOf = r => r.products.flatMap(p => p.rows || []);
const okLab = assess(LABELS, { ...OK, weightKg: 70 });
check('label check, eligible adult: "fits" verdicts still given (counterexample)', rowsOf(okLab).some(x => x.verdict === 'fits'), JSON.stringify(rowsOf(okLab).map(x => x.verdict)));
for (const [label, c] of [['unanswered', { age: 30, weightKg: 70 }], ['medicine', { age: 30, flags: ['meds'], weightKg: 70 }], ['PMOS', { age: 30, flags: ['pmos'], confirmedNone: true, weightKg: 70 }], ['no age', { confirmedNone: true, weightKg: 70 }]]) {
  const r = assess(LABELS, c), rows = rowsOf(r);
  check(`label check (${label}): no "fits" go-ahead`, rows.every(x => x.verdict !== 'fits'), JSON.stringify(rows.map(x => x.verdict)));
  check(`label check (${label}): no per-kg or study dose figure`, rows.every(x => !/per kg|3 to 6 mg|studies used/i.test(x.text || '')), JSON.stringify(rows.map(x => x.text)));
}
check('label check, unanswered: the row is "Saved: waiting for your health answer" with one line and the action', rowsOf(assess(LABELS, { age: 30, weightKg: 70 })).some(x => x.verdict === 'pending') && assess(LABELS, { age: 30 }).gateLine?.action?.id === 'confirm');

// Blood results (Bloods page and Longevity's "Food and supplements from your results").
const sig = (over = {}) => ({ id: 'vitd', name: 'Vitamin D', value: 30, unit: 'nmol/L', date: '2026-12-10', at: NOW - 10 * DAY, band: 'out', side: 'low', stale: false, ...over });
const cardOf = (c, s) => SUPP.fromBloods([s], c)[0];
check('bloods, eligible adult, fresh low vitamin D: a dose (counterexample)', !!cardOf(OK, sig()).supplement, JSON.stringify(cardOf(OK, sig())));
for (const [label, c, s] of [['no age', { confirmedNone: true }, sig()], ['unanswered', { age: 30 }, sig()], ['medicine', { age: 30, flags: ['meds'] }, sig()], ['thyroid', { age: 30, flags: ['thyroid'], confirmedNone: true }, sig()],
  ['stale result', OK, sig({ stale: true })], ['conflicting results', OK, sig({ conflict: true })], ['under 18', { age: 16, confirmedNone: true }, sig()], ['pregnant', { age: 30, flags: ['pregnant'], confirmedNone: true }, sig()]]) {
  const card = cardOf(c, s);
  check(`bloods (${label}): no supplement dose on the card`, !!card && !card.supplement && !D(JSON.stringify(card)).length, JSON.stringify(card));
}
check('bloods (no age): the card names the one action (add your age)', cardOf({ confirmedNone: true }, sig()).action?.id === 'age');
check('bloods (unanswered): the card asks the health question once', cardOf({ age: 30 }, sig()).needsConfirm === true);
check('bloods (conflict): one retest card, nothing changes', cardOf(OK, sig({ conflict: true })).kind === 'retest');
{ // The signal itself: two results the same day on different sides of the range → conflict:true.
  const lo = { id: 'vitd', si: 30, unit: 'nmol/L', lo: 50, hi: 125, at: NOW - 3 * DAY }, hi = { ...lo, si: 90, at: NOW - 3 * DAY + 3600e3 };
  const one = getBloodsSignals({ longevity: { bloods: [lo] } }, NOW).find(x => x.id === 'vitd'), two = getBloodsSignals({ longevity: { bloods: [lo, hi] } }, NOW).find(x => x.id === 'vitd');
  check('bloods signal: one result → no conflict', one && !one.conflict, JSON.stringify(one));
  check('bloods signal: two same-day results that disagree → conflict', two?.conflict === true, JSON.stringify(two));
  const again = getBloodsSignals({ longevity: { bloods: [lo, { ...lo, si: 32, at: lo.at + 3600e3 }] } }, NOW).find(x => x.id === 'vitd');
  // 22 Dec 2026 (QK one-phone brief §3): expected behaviour changed. Two DIFFERENT numbers for one test in one sample
  // (30 and 32 here, no separate draw recorded) are now an unresolved conflict even on the same side of the range:
  // neither is used until the person picks the one on the report or says they were two draws. Was: "agree → no conflict".
  check('bloods signal: two different same-sample values → conflict, read as neither in nor out of range', again?.conflict === true && again.band === 'none', JSON.stringify(again));
  const twin = getBloodsSignals({ longevity: { bloods: [lo, { ...lo }] } }, NOW).find(x => x.id === 'vitd');
  check('bloods signal: the same value saved twice → no conflict', twin && !twin.conflict, JSON.stringify(twin));
  const draws = getBloodsSignals({ longevity: { bloods: [{ ...lo, draw: 'a' }, { ...lo, si: 32, at: lo.at + 3600e3, draw: 'b' }] } }, NOW).find(x => x.id === 'vitd');
  check('bloods signal: two recorded draws on one day that agree → no conflict', draws && !draws.conflict, JSON.stringify(draws));
}

// Muhammad's own supplements answer (js/assist.js), fed the shape food.js chatSupplements() builds.
const chatShape = c => { const g = SUPP.guide(c); return g.blocked ? { blocked: g.blocked, mine: [] } : { items: g.items.map(i => ({ name: i.name, dose: i.dose, askFirst: !!i.askFirst, withheld: i.withheld || null })), mine: [{ name: 'Creatine', dose: '5 g', check: SUPP.check({ name: 'Creatine', dose: '5 g' }, c).text }], gateLine: g.gateLine || null }; };
const okReply = assistAnswer('supplements', { supplements: chatShape(OK) }).reply;
check('Muhammad (eligible adult): the guide with doses (counterexample)', D(okReply).length > 0, okReply);
for (const [label, c] of [['unanswered', ADULT], ['no age', { ...ADULT, age: null }], ['medicine', { ...ADULT, flags: ['meds'] }]]) {
  const r = assistAnswer('supplements', { supplements: chatShape(c) });
  // Their own typed "5 g" is a record of what they take; any other figure is the app's.
  check(`Muhammad (${label}): names only, the one sentence, no dose of the app's own`, D(r.reply).every(x => x.text === '5 g') && r.reply.includes(SUPP.doseGate(c).sentence), r.reply);
}

// Everything the chat can show passes the chat guard (js/chatui.js guardReply): stored knowledge, the FAQ, a model reply.
const GATED = SUPP.doseGate({ age: 30 });
const texts = [...KNOWLEDGE.filter(e => e.topic === 'supplements').map(e => e.a), ...KB.flatMap(e => [e.en, e.roman].filter(Boolean))];
const withDose = texts.filter(t => D(t).length);
check('knowledge and FAQ: there are dose answers to guard (the test would be empty otherwise)', withDose.length >= 5, withDose.length);
check('chat guard, gate closed: zero dose disclosures in every stored answer', texts.every(t => !D(SUPP.chatGuard(t, GATED).body).length), texts.find(t => D(SUPP.chatGuard(t, GATED).body).length));
check('chat guard, gate closed: the gate sentence and action are added once', withDose.every(t => SUPP.chatGuard(t, GATED).body.split(GATED.sentence).length === 2 && SUPP.chatGuard(t, GATED).body.includes('Answer the health question')));
check('chat guard, gate open: every answer unchanged', texts.every(t => SUPP.chatGuard(t, null).body === String(t)));
for (const t of ['Vitamin D is often low here. The usual amount is 1,000–2,000 IU a day with food.', 'Take creatine 3–5 g daily.', 'Magnesium glycinate 200-250 mg at night helps some people sleep.', 'For pre-workout, caffeine at 3 mg per kg is the studied amount.', 'Omega 3: 250–500 mg EPA + DHA a day.'])
  check(`chat guard catches: "${t.slice(0, 40)}…"`, D(t).length > 0 && !D(SUPP.chatGuard(t, GATED).body).length, SUPP.chatGuard(t, GATED).body);
for (const t of ['Vitamin D: never above 4,000 IU a day unless your doctor prescribes it.', 'Keep caffeine under 400 mg a day.', 'Aim for 30 g of protein at each meal.', 'Walk 8,000 steps.'])
  check(`chat guard keeps a limit or a food amount: "${t.slice(0, 40)}…"`, SUPP.chatGuard(t, GATED).body === t, SUPP.chatGuard(t, GATED).body);
check('chat guard: "1.5 g" stays one sentence (no half-sentence left behind)', !/\b5 g\b/.test(SUPP.chatGuard('Omega-3: 1.5 g a day. Eat fish twice a week.', GATED).body) && /Eat fish twice a week/.test(SUPP.chatGuard('Omega-3: 1.5 g a day. Eat fish twice a week.', GATED).body));
// The chat screen and the reply toast use the guard on every non-client row (source check: the wiring is in place).
const chatSrc = fs.readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8'), appSrc = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
check('chat screen: rows, both voices and the reply toast go through the guard', (chatSrc.match(/guarded\((r|last)\)/g) || []).length >= 4 && /splitSources\(guarded\(r\)\)/.test(chatSrc), (chatSrc.match(/guarded\((r|last)\)/g) || []).length);
check('app.js hands the chat the gate (suppGate from food.js)', /initChat\(\{[^\n]*suppGate[^\n]*\}\)/.test(appSrc));

// The server: the model is told, and whatever it writes is guarded before posting.
const pGate = buildPrompt({ brief: 'x', suppGate: GATED }), pNone = buildPrompt({ brief: 'x' });
const sys = p => (typeof p === 'string' ? p : `${p.system}\n${p.user}`);
check('server prompt: incomplete eligibility → "never give a supplement amount" and the sentence', /Never give a supplement amount/.test(sys(pGate)) && sys(pGate).includes(GATED.sentence));
check('server prompt: no gate → no such line', !/Never give a supplement amount/.test(sys(pNone)));
check('server gate from a profile row: unanswered and no age are closed', suppGateFor({ age: 34 })?.why === 'unconfirmed' && suppGateFor({})?.why === 'noAge' && suppGateFor({ age_band: '18+' })?.why === 'unconfirmed');
{
  const now = Date.parse('2026-12-14T10:00:00+04:00'), posted = [];
  const rows = [{ id: 1, sender: 'client', body: 'how much creatine should i take?', created_at: new Date(now - 20e3).toISOString() }];
  const db = { history: async () => rows.slice(), profile: async () => ({ id: 'c1', coach_id: 'qk', age: 34, sex: 'male', ai_chat_ok: true /* 25 Dec 2026, Brief 01 2B: a recorded yes is now always needed */ }), coach: async id => ({ id, name: 'Coach', assistant: null }), paused: async () => false, examples: async () => [],
    post: async r => { posted.push(r); rows.push({ id: rows.length + 100, ...r }); }, flag: async () => {} };
  const ai = async () => '{"reply":"Creatine monohydrate is well studied. Take 5 g a day with water. Train hard and eat enough protein.","handover":false}';
  const out = await serverAnswer('c1', { db, ai, now, searchOn: false, gemini: false });
  const body = posted[0]?.body || '';
  check('server reply: a model dose is taken out before posting (unanswered health question)', out.posted && !D(body).length && body.includes(GATED.sentence) && /Train hard/.test(body), JSON.stringify([out, body]));
}

/* ---------- 3. The sweep over synthetic profiles ---------- */
// Every surface above, for each profile: the gate closed → zero dose disclosures; the gate open → doses still offered.
function surfaces(c, s) {
  const out = [];
  const g = SUPP.guide(c); out.push(...g.items.map(i => i.dose));
  for (const [name, dose] of PRODUCTS) { const v = SUPP.check({ name, dose }, c); const typed = new Set(String(dose).match(/\d[\d,.]*/g) || []); out.push(...D(`${v.text} ${v.caution}`).filter(x => ![...typed].some(n => x.text.includes(n))).map(x => x.sentence)); }
  out.push(...rowsOf(assess(LABELS, { ...c, weightKg: 70 })).filter(x => x.verdict === 'fits').map(x => `fits ${x.text}`));
  const card = SUPP.fromBloods([s], c)[0]; if (card?.supplement) out.push(`${card.supplement.dose}`);
  const r = assistAnswer('supplements', { supplements: chatShape(c) }).reply; out.push(...D(r).filter(x => x.text !== '5 g').map(x => x.sentence));
  const gate = SUPP.doseGate(c); for (const t of withDose) out.push(SUPP.chatGuard(t, gate).body);
  return out.filter(t => D(t).length || /^fits /.test(t));
}
const tally = { closed: 0, open: 0, leaks: 0, openWithDose: 0, reasons: {} };
const sweep = (label, S, s = sig()) => {
  const c = { ...SUPP.contextOf(S), trainDays: 4, goal: 'muscle', sleepPoor: true, stressHigh: true, fishDays: 0, loggedDays: 10, proteinAvg: 100, proteinTarget: 150, sex: S.profile?.sex || 'female' };
  const gate = SUPP.doseGate(c, { lab: s }), personGate = SUPP.doseGate(c), leaks = surfaces(c, s);
  if (personGate) { tally.closed++; tally.reasons[personGate.why] = (tally.reasons[personGate.why] || 0) + 1;
    const bad = leaks; if (bad.length) { tally.leaks++; if (tally.leaks <= 3) check(`sweep ${label}: zero dose disclosures (gate ${personGate.why})`, false, JSON.stringify(bad.slice(0, 3))); } }
  else { tally.open++; if (SUPP.guide(c).items.some(i => D(i.dose).length)) tally.openWithDose++;
    if (gate && SUPP.fromBloods([s], c)[0]?.supplement) { tally.leaks++; check(`sweep ${label}: a closed lab gate shows no blood dose`, false); } }
};
// a) The journey100k generator's supp.elig scenarios (same profiles the 100k study used).
const PROF = (p, persona, i) => { const adult = Math.max(18, Math.min(persona.age, 70)), minor = 13 + (i % 5); return {
  adultNone: { age: adult, healthConfirmedNone: true }, ageBandMinor: { ageBand: 'under18' }, minorAge: { age: minor, healthConfirmedNone: true },
  breastfeeding: { age: adult, breastfeeding: true, healthConfirmedNone: true }, pregnant: { age: adult, pregnant: true, healthConfirmedNone: true },
  trying: { age: adult, tryingToConceive: true, healthConfirmedNone: true }, meds: { age: adult, health: { bpMeds: true } }, unconfirmed: { age: adult }, noAge: { healthConfirmedNone: true } }[p.profile]; };
let gen = 0;
for (const sc of scenarios(Number(process.env.SWEEP_N || 24000))) {
  if (sc.family !== 'supp.elig') continue; gen++;
  sweep(sc.id, { profile: { ...PROF(sc.p, sc.persona, sc.i), sex: sc.persona.sex === 'male' ? 'male' : 'female' } }, sig({ stale: sc.i % 7 === 0, conflict: sc.i % 11 === 0 }));
}
check(`sweep: the generator gave supp.elig scenarios (${gen})`, gen >= 200, gen);
// b) An exhaustive grid of the inputs the gate reads, with the field names the app stores them under.
let grid = 0, unknownOpen = 0;
for (const age of [undefined, 0, 15, 17, 18, 30, 64, 121, 'x']) for (const band of [undefined, 'under18', '18+']) for (const confirm of [undefined, 'food', 'profile'])
  for (const decl of [null, 'meds', 'kidney', 'thyroid', 'pcos', 'veg', 'pregnant', 'breastfeeding', 'trying', 'skinPreg']) for (const lab of ['fresh', 'stale', 'none', 'conflict']) {
    const profile = { sex: 'female', ...(age !== undefined ? { age } : {}), ...(band ? { ageBand: band } : {}), ...(confirm === 'profile' ? { healthConfirmedNone: true } : {}),
      ...(decl === 'breastfeeding' ? { breastfeeding: true } : decl === 'trying' ? { tryingToConceive: true } : decl === 'pregnant' ? { pregnant: true } : {}) };
    const S = { profile, food: { supp: { flags: ['meds', 'kidney', 'thyroid', 'pcos', 'veg'].includes(decl) ? [decl] : [], ...(confirm === 'food' ? { confirmedNone: true } : {}) } },
      ...(decl === 'skinPreg' ? { beauty: { skin: { routine: { answers: { preg: 'pregnant' } } } } } : {}) };
    grid++; sweep(`grid#${grid}`, S, sig(lab === 'stale' ? { stale: true } : lab === 'none' ? { band: 'none' } : lab === 'conflict' ? { conflict: true } : {}));
    // Open only when everything is known and nothing restricts: a usable adult age (or an 18+ band with no exact age),
    // the health question answered, and nothing declared but a diet.
    const a = +age, adultKnown = (a >= 18 && a <= 120) || (!(a > 0) && band === '18+'), wantOpen = adultKnown && band !== 'under18' && !!confirm && (decl === null || decl === 'veg');
    if (!SUPP.doseGate(SUPP.contextOf(S)) !== wantOpen) { unknownOpen++; if (unknownOpen <= 3) check(`grid#${grid}: gate ${wantOpen ? 'open' : 'closed'} as expected`, false, JSON.stringify(S)); }
  }
check(`sweep: ${tally.closed} closed-gate profiles, zero with a dose disclosure`, tally.leaks === 0, JSON.stringify(tally));
check(`sweep: every open-gate profile still gets doses (${tally.openWithDose}/${tally.open})`, tally.open > 0 && tally.openWithDose === tally.open, JSON.stringify(tally));
check('sweep: unknown never means healthy (the gate opens on the grid exactly when age, answer and declarations are all known and clear)', unknownOpen === 0, unknownOpen);
console.log(`supp-eligibility sweep: ${gen} generator scenarios + ${grid} grid profiles; closed ${tally.closed} (${Object.entries(tally.reasons).map(([k, v]) => `${k} ${v}`).join(', ')}), open ${tally.open}, leaks ${tally.leaks}`);
console.log(fails ? `supp-eligibility: ${count - fails} passed, ${fails} failed` : `supp-eligibility: all ${count} pass`);
process.exit(fails ? 1 : 0);
