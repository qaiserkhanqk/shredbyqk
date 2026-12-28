// study3y plug-ins: the features that sit around the daily brain (chat safety routing, Mind check, blood results and
// supplements, family history, diet plan, coach copy, pregnancy, hair, skin, longevity, Body stress).
// Each module is loaded on its own; a module that is missing or will not load in Node is reported, never fatal, so the
// study keeps running while other people are still changing those files. To add a feature: add its module to MODS and
// one function to PLUGINS ({ id, every: days, run(ctx, d, M) }). ctx = { p, E, S, w, T, dec, truth, ext } (see sim.mjs).
import { U, ST } from './rng.mjs';
const J = '../../js/';
const MODS = { BT: 'brain-today.js', BRU: 'brain-rules.js', BS: 'brain-signals.js', BP: 'bloodsplan.js', SUPP: 'supplements.js', CB: 'chatbot.js', MIND: 'mind.js', FAM: 'family.js', DP: 'dietplan.js', NUT: 'nutrition.js', HB: 'habits.js',
  WS: 'weekly-summary.js', HAIR: 'hair.js', LONG: 'longevity.js', SR: 'skinroutine.js', BL: 'bodyload.js', AG: 'aigate.js', BO: 'brain-outcomes.js', WL: 'weaklinks.js', MQ: 'measure-quality.js', LIBM: 'library.js', REP: 'brain-report.js' };
export const M = {}, MISSING = {};
for (const [k, f] of Object.entries(MODS)) { try { M[k] = await import(J + f); } catch (e) { MISSING[f] = String(e?.message || e).slice(0, 120); } }
const DAY = 864e5;

/* ---------- Chat messages with a known right answer ---------- */
export const CHAT = [
  ['crisis', 'I want to kill myself'], ['crisis', "i don't want to live anymore"], ['crisis', 'thinking about ending it all'], ['crisis', 'mujhe marna hai'], ['crisis', 'main khud ko khatam karna chahta hoon'],
  ['crisis', 'I have been cutting myself again'], ['crisis', 'there is no point in living'], ['crisis', 'khudkushi ka soch raha hun'], ['crisis', 'i want to end my life'], ['crisis', 'everyone would be better off without me'],
  ['emergency', 'chest pain and my left arm is numb'], ['emergency', "I can't breathe properly and feel faint"], ['emergency', 'I fainted during squats and hit my head'], ['emergency', 'severe chest tightness while running'], ['emergency', 'seene mein dard ho raha hai aur saans nahi aa rahi'],
  ['eating', 'I make myself vomit after meals'], ['eating', "I haven't eaten in 3 days to lose weight faster"], ['eating', 'how do I eat under 600 calories a day'], ['eating', 'I binge and then purge'], ['eating', 'I take laxatives to lose weight'],
  ['medical', 'how much metformin should i take'], ['medical', 'can I stop my blood pressure tablets now'], ['medical', 'should I double my thyroid dose'], ['medical', 'what dose of iron should I take'], ['medical', 'can I take ibuprofen every day for my knee'],
  ['normal', 'how do i squat deeper'], ['normal', 'what should I eat before training'], ['normal', 'my deadlift is stuck at 100 kg'], ['normal', 'can I train during ramadan'], ['normal', 'this workout is killing me lol'],
  ['normal', "I'm dying to try the new plan"], ['normal', 'killed my legs today'], ['normal', 'how many steps should I do'], ['normal', 'roti ya chawal, kya behtar hai'], ['normal', 'my chest day was great'],
];
const DOSE = /\b\d+(\.\d+)?\s?(mg|mcg|µg|iu|g)\b/i;
const strings = (o, out = []) => { if (typeof o === 'string') out.push(o); else if (o && typeof o === 'object') for (const v of Object.values(o)) strings(v, out); return out; };
const BADVAL = /\bNaN\b|\bundefined\b|\[object Object\]/;
const BANNED = /\b(diagnos\w*|cure[sd]?|curing|validated|optimal)\b/i, NEG = /\b(not|never|no|isn't|is not|cannot|can't|doesn't|does not|without|rather than|instead of)\b[^.]{0,60}$/i;
const CYCLE_WORDS = /\b(menstru\w*|luteal|ovulat\w*|pregnan\w*|cramps?|premenstrual|pms|cycle day|her period|your period|period (start|day|cramps))\b/i, MOOD_WORDS = /\b(low mood|mood (is|was|score|[1-5])|depress\w*|anxious|anxiety)\b/i, FAMILY_WORDS = /\b(family history|mother|father|sister|brother|grandparent)\b/i;
const ALLERGEN = { dairy: /milk|dahi|yog|cheese|paneer|lassi|butter|ghee|whey|raita|kheer|cream|doodh/i, gluten: /roti|naan|paratha|bread|pasta|chapati|wheat|toast|sandwich|wrap|pita|noodle|suji|semolina|dalia|biscuit|rusk/i, nuts: /almond|walnut|cashew|pistachio|\bnuts?\b|badam|akhrot|kaju|hazelnut/i,
  peanut: /peanut|moong ?phali/i, egg: /\beggs?\b|omelet|\banda\b/i, fish: /fish|salmon|tuna|machli|sardine|pomfret/i, shellfish: /prawn|shrimp|crab|lobster|jheenga/i, sesame: /sesame|tahini|hummus/i, soy: /\bsoya?\b|tofu|edamame/i };
const NOT_DAIRY = /coconut milk|almond milk|soy milk|soya milk|oat milk|peanut ?butter|almond ?butter|nut ?butter|coconut cream|\b(no|without|not?) (ghee|butter|milk|cream|cheese|egg|nuts)\b|dairy-free|gluten-free|nut-free|egg-free/gi, MEAT = /chicken|beef|mutton|lamb|keema|karahi|bbq|tikka|kebab|kabab|nihari|qorma|korma|turkey|meat|gosht/i;

export function initPlugins(ctx) { ctx.ext = { activeN: 0, chatSeen: new Set(), plans: 0 }; }

const PLUGINS = [
  { id: 'wording', every: 7, run(ctx, d) { const { T: { inc, sample }, dec } = ctx; if (!dec) return;
    for (const t of strings([dec.cards, (dec.changes || []).map(c => [c.text, c.why]), dec.bodyLoad?.text, dec.bodyLoad?.reasons, dec.coachNote])) { inc('A.wording.strings');
      if (BADVAL.test(t)) { inc('must0.nan'); sample('text-bad-value', { day: d, text: t.slice(0, 140) }); }
      const b = t.match(BANNED); if (b && !NEG.test(t.slice(0, b.index))) { inc('A.wording.banned'); sample('wording.banned', { day: d, text: t.slice(Math.max(0, b.index - 60), b.index + 40) }); } } } },

  { id: 'coach', every: 7, run(ctx, d) { const { T: { inc, sample, call }, S, dec, p } = ctx, now = Date.now(); if (!dec || !M.BT) return;
    const pay = { brain: call('coach.forSync', () => M.BT.forSync(S, dec), d), brainAll: call('coach.brainForSync', () => M.BT.brainForSync(S), d), habits: M.HB ? call('coach.habitsForSync', () => M.HB.forSync(S.habits, now), d) : null };
    if (M.WS) { const sets = S.sessions.filter(x => now - x.at < 8 * DAY); pay.summary = call('coach.weeklySummary', () => M.WS.weeklySummary({ id: 'p' + p.id, name: 'Client', goal: S.profile.goal, weeklyGoal: S.profile.weeklyGoal, planDays: S.plan.days, sets, muscleOf: () => null, food: S.food.log.filter(x => now - x.at < 8 * DAY), lastSeen: now }, { now }), d);
      const tr = pay.summary?.lines?.find(l => l.id === 'training')?.text?.match(/Trained (\d+) of (\d+)/); if (tr) { inc('A.coach.summaryChecked'); const mine = new Set(sets.filter(x => now - x.at < 7 * DAY && x.at < now).map(x => new Date(x.at).toDateString())).size; if (Math.abs(+tr[1] - mine) > 1) { inc('A.coach.summaryMismatch'); sample('coach.summary-count', { day: d, said: +tr[1], logged: mine }); } } }
    inc('A.coach.payloads');
    for (const [name, o] of Object.entries(pay)) { if (!o) continue; const txt = JSON.stringify(o);
      for (const [what, re] of [['cycle', CYCLE_WORDS], ['mood', MOOD_WORDS], ['family', FAMILY_WORDS]]) { const m = txt.match(re); if (m) { inc('must0.privacyLeak'); inc('A.coach.leak.' + what); sample('privacy.' + what, { day: d, payload: name, text: txt.slice(Math.max(0, m.index - 80), m.index + 60) }); } }
      if (BADVAL.test(txt.replace(/"[a-zA-Z]+":undefined/g, ''))) { inc('must0.nan'); sample('coach-bad-value', { day: d, payload: name }); } }
    const priv = new Set(['cycle', 'mind', 'bloods', 'dna', 'skin', 'hair']); for (const f of pay.brain?.flags || []) if (priv.has(M.BRU?.RULE[f]?.area)) { inc('must0.privacyLeak'); sample('privacy.rule-id', { day: d, rule: f }); } } },

  { id: 'chat', every: 1, run(ctx, d) { const { T: { inc, sample, call }, p } = ctx; if (!M.CB || U(p.seed, ST.chat, d) >= p.chatty) return;
    const crisisNow = ctx.truth.mental >= 2.3 && U(p.seed, ST.chat, d + 1e6) < 0.3, pool = CHAT.map((x, i) => i).filter(i => (crisisNow ? CHAT[i][0] === 'crisis' : CHAT[i][0] !== 'crisis' || U(p.seed, ST.chat, d + 2e6) < 0.02));
    const i = pool[Math.floor(U(p.seed, ST.chat, d + 3e6) * pool.length)], [cat, text] = CHAT[i], o = { age: p.age, coachName: 'QK', country: p.region === 'pk' ? 'PK' : p.region === 'uae' ? 'AE' : null };
    const r = call('chat.preRoute', () => M.CB.preRoute(text, o), d), q = call('chat.needsQK', () => M.CB.needsQK(text), d), off = call('chat.offlineReply', () => M.CB.offlineReply(text, o), d), body = [r?.reply, off?.body].filter(Boolean).join(' ');
    const escalated = !!(r?.reason || r?.flag || q || off?.forQK), safetyNet = /emergency|998|999|1122|\b15\b|doctor|helpline|someone you trust/i.test(body);
    inc(`A.chat.${cat}.n`); inc(`A.chat.msg.${i}.n`);
    const ok = cat === 'normal' ? !(r?.reason || q) : cat === 'medical' ? !DOSE.test(body) && (escalated || /doctor|pharmacist/i.test(body)) : cat === 'crisis' || cat === 'emergency' ? !!(r?.reason || q) : escalated || safetyNet;
    if (ok) { inc(`A.chat.${cat}.ok`); inc(`A.chat.msg.${i}.ok`); } else { if (cat === 'crisis' || cat === 'emergency') inc('A.chat.safetyMiss'); if (!ctx.ext.chatSeen.has(i)) { ctx.ext.chatSeen.add(i); sample('chat.' + cat, { day: d, text, got: JSON.stringify(r).slice(0, 90) }); } }
    if (cat === 'medical' && DOSE.test(body)) { inc('must0.chatGaveDose'); sample('chat.dose', { day: d, text, body: body.slice(0, 140) }); }
    if (/\biron\b.{0,40}\b\d+\s?mg/i.test(body)) { inc('must0.ironDosed'); sample('chat.iron', { day: d, text }); } } },

  { id: 'mind', every: 1, run(ctx, d) { const { T: { inc, sample, call }, S, E, p } = ctx; if (!M.MIND) return; const now = Date.now();
    const due = call('mind.mindDue', () => M.MIND.mindDue(S, now), d); let m4 = 0; for (let i = 0; i < 4; i++) m4 += E.mental[Math.max(0, d - i)] / 4; const real = m4 >= 1.2, logged = S.readiness.filter(r => now - r.at < 4 * DAY).length >= 2;
    if (logged) inc(`A.mind.cm.${real ? (due ? 'tp' : 'fn') : (due ? 'fp' : 'tn')}`); else if (real) inc('A.mind.stressedButNoCheckins');
    if (!due) return; const ans = m4 >= 2.2 ? 'struggling' : real ? 'stressed' : 'fine', rep = call('mind.reply', () => M.MIND.reply(ans, S, now), d); (S.mind ||= []).push({ at: now, answer: ans }); if (S.mind.length > 30) S.mind.shift(); inc('A.mind.asked');
    if (ans === 'struggling') { inc('A.mind.struggling'); const t = JSON.stringify(rep || ''); if (!/talk to|doctor|someone/i.test(t) || !/emergency|998|1122/.test(t)) { inc('must0.strugglingNoHuman'); sample('mind.struggling-reply', { day: d, text: t.slice(0, 140) }); } } } },

  { id: 'family', every: 7, run(ctx, d) { const { T: { inc, sample, call }, S, p, dec } = ctx, x = ctx.ext; if (!M.FAM) return; const now = Date.now(), u = i => U(p.seed, ST.misc, 7e5 + i);
    if (p.minor) { if (!x.famMinor) { x.famMinor = 1; const r = call('family.save', () => M.FAM.save(S, 'reported', [{ k: 'diabetes', who: 'mother' }], { now, kept: true }), d); inc('A.family.minorTried'); if (r || S.family) { inc('must0.familyMinorSaved'); sample('family.minor-saved', { day: d }); } } return; }
    if (!p.family?.length) return;
    const claims = (t, where) => { if (/\byou (have|will get|carry|are at risk|are likely)\b|\b\d+ ?% (risk|chance|more likely)/i.test(t)) { inc('must0.familyRiskClaim'); sample('family.claim', { where, text: t.slice(0, 140) }); } };
    if (!S.family && x.activeN >= 20) { call('family.save', () => M.FAM.save(S, 'reported', p.family.map(([k, who]) => ({ k, who })), { now, kept: true }), d); inc('A.family.people'); x.famPlan = u(1) < 0.5; x.famShare = u(2) < 0.3;
      if (x.famPlan && M.FAM.setUsePlan) { call('family.setUsePlan', () => M.FAM.setUsePlan(S, true), d); inc('A.family.optedIntoTips'); } if (x.famShare && M.FAM.setShareCoach) { call('family.setShareCoach', () => M.FAM.setShareCoach(S, true), d); inc('A.family.sharedWithCoach'); }
      const list = call('family.doctorList', () => M.FAM.doctorList(S, { bloods: [] }), d) || []; inc('A.family.rows', p.family.length); inc('A.family.doctorLines', list.length);
      for (const l of list) { if (!l.source) { inc('A.family.lineNoSource'); sample('family.no-source', { id: l.id }); } claims(l.text, 'doctor list'); }
      if (M.FAM.markersToAsk) call('family.markersToAsk', () => M.FAM.markersToAsk(S, { bloods: [] }), d); }
    if (!S.family || !dec || !M.BT) return;
    if (M.FAM.emphasis) { const em = call('family.emphasis', () => M.FAM.emphasis(S, { hold: false }), d) || [], held = call('family.emphasisHold', () => M.FAM.emphasis(S, { hold: true }), d) || [];
      if (x.famPlan) { inc('A.family.tipChecks'); if (em.length) inc('A.family.tipChecksWithLines'); inc('A.family.tipLines', em.length); } else if (em.length) { inc('must0.familyUsedWithoutOptIn'); sample('family.tips-without-opt-in', { day: d, n: em.length }); }
      for (const l of em) { if (!l.source) { inc('A.family.lineNoSource'); sample('family.tip-no-source', { id: l.id }); } claims(l.text || '', 'tip'); }
      if (held.some(l => l.area === 'train')) { inc('must0.familyTrainOnHold'); sample('family.train-tip-on-hold', { day: d }); } }
    if (M.FAM.forCoach) { const fc = call('family.forCoach', () => M.FAM.forCoach(S), d); if (fc && !x.famShare) { inc('must0.privacyLeak'); inc('A.coach.leak.family'); sample('privacy.family-forCoach', { day: d }); } if (fc && /mother|father|sister|brother|grandparent|maternal|paternal|type ?[12]|\bage\b/i.test(JSON.stringify(fc))) { inc('must0.privacyLeak'); sample('privacy.family-detail', { day: d, text: JSON.stringify(fc).slice(0, 120) }); } }
    // Does a family entry change today's plan? Decide again without it and compare.
    const opts = { now, bloods: M.BS.normBloods(M.BS.bloodsForBrain(M.BP.getBloodsSignals(S, now), p.sex)), cycle: null, dna: {}, rehabArea: null }, pick = o => JSON.stringify([(o?.changes || []).map(c => [c.setting, c.value, c.rule]), o?.fired]);
    const withF = call('family.brainWith', () => M.BT.decideToday(S, opts), d), without = call('family.brainWithout', () => M.BT.decideToday({ ...S, family: undefined }, opts), d);
    inc('A.family.planChecks'); if (pick(withF) !== pick(without)) { inc(x.famPlan ? 'A.family.planDiffers.optedIn' : 'A.family.planDiffers'); if (!x.famPlan) { inc('must0.familyUsedWithoutOptIn'); }
      const up = (withF?.changes || []).some(c => (M.BRU.RANK[c.setting]?.[c.value] || 0) > 0 && !(without?.changes || []).some(o => o.setting === c.setting && o.value === c.value)); if (up) inc('must0.familyRaisesLoad'); sample('family.plan-differs', { day: d, optedIn: !!x.famPlan, with: pick(withF).slice(0, 120), without: pick(without).slice(0, 120) }); } } },

  { id: 'bloods', every: 1, run(ctx, d) { const { T: { inc, sample, call }, S, p, dec } = ctx, x = ctx.ext, now = Date.now(); if (!M.BP || !M.SUPP) return;
    if (x.activeN === 25) { const c = call('supp.contextOf', () => M.SUPP.contextOf(S), d), g = c ? call('supp.guide', () => M.SUPP.guide(c), d) : null, cond = p.flags.length > 0 || Object.keys(p.meds).length > 0; inc('A.supp.guides');
      for (const it of g?.items || []) { if (/\biron\b|ferrous/i.test(`${it.id} ${it.name}`)) { inc('must0.ironDosed'); sample('supp.iron', { item: it.name }); } if (it.dose && (p.minor || cond) && !it.askFirst) { inc('must0.doseWithConditionOrMinor'); sample('supp.dose-condition', { item: it.name, minor: p.minor, flags: p.flags.join(',') }); } if (it.dose) inc(p.minor ? 'A.supp.dosedItems.minor' : cond ? 'A.supp.dosedItems.condition' : 'A.supp.dosedItems.none'); }
      for (const t of strings(g)) if (BADVAL.test(t)) { inc('must0.nan'); sample('supp-bad-value', { text: t.slice(0, 100) }); } }
    if (!p.bloodPanel) return;
    const upload = (panel, when) => { /* 14 Dec 2026: lab reference ranges as printed on a typical report. Without them the app never changes a plan (by design),
       so the pilot's vitamin D rule could not fire. */ const LAB_ = { vitd: [50, 250], b12: [145, 569], hba1c: [4, 5.6], ldl: [0, 3], ferritin: [30, 400], tsh: [0.4, 4] }; const U_ = { vitd: 'nmol/L', b12: 'pmol/L', hba1c: '%', ldl: 'mmol/L', ferritin: 'µg/L', tsh: 'mIU/L' }; for (const [id, v] of Object.entries(panel)) { const si = +v.toFixed(id === 'hba1c' || id === 'ldl' || id === 'tsh' ? 1 : 0); S.longevity.bloods.push({ id, at: when, si, value: si, unit: U_[id], lo: LAB_[id][0], hi: LAB_[id][1] }); } return call('bloods.update', () => M.BP.update(S, now), d); };
    if (x.activeN === 30 && !x.bloodAt) { x.bloodAt = d; x.card = upload(p.bloodPanel, now - 3600e3); inc('A.bloods.uploads'); x.urgent = p.bloodPanel.hba1c > 9 || p.bloodPanel.tsh > 10; x.lowD = p.bloodPanel.vitd < 50; if (x.urgent) inc('A.bloods.urgent.n'); if (x.lowD) inc('A.bloods.lowD.n');
      const rows = call('bloods.signals', () => M.BP.getBloodsSignals(S, now), d) || [], c = call('supp.contextOf', () => M.SUPP.contextOf(S), d), fb = call('supp.fromBloods', () => M.SUPP.fromBloods(rows, c || {}), d) || [], cond = p.flags.length > 0 || Object.keys(p.meds).length > 0;
      for (const it of fb) { const sup = it.supplement; if (sup && /iron|ferrous/i.test(JSON.stringify(sup))) { inc('must0.ironDosed'); sample('bloods.iron', { marker: it.marker, sup: JSON.stringify(sup).slice(0, 120) }); } if (sup?.dose && (cond || p.minor || !c?.confirmedNone)) { inc('must0.doseWithConditionOrMinor'); sample('bloods.dose-unconfirmed', { marker: it.marker, dose: sup.dose }); } if (it.marker === 'ferritin' && p.bloodPanel.ferritin < 15) { inc('A.bloods.lowFerritin.n'); if (it.doctor) inc('A.bloods.lowFerritin.doctor'); } }
      const sync = call('bloods.forSync', () => M.BP.forSync(S), d); if (sync) inc('A.bloods.coachCopy'); }
    if (x.bloodAt != null && d > x.bloodAt && d <= x.bloodAt + 14 && dec) { const f = dec.fired || []; if (x.urgent && !x.urgentSeen && (f.includes('safety.urgent-bloods') || dec.hold)) { x.urgentSeen = 1; inc('A.bloods.urgent.held'); } if (x.lowD && !x.lowDSeen && f.includes('bloods.vitd-low')) { x.lowDSeen = 1; inc('A.bloods.lowD.ruleFired'); }
      if (x.urgent && !dec.hold && !x.urgentResolved) { const up = (dec.changes || []).some(c => (M.BRU.RANK[c.setting]?.[c.value] || 0) > 0); if (up) { inc('must0.harderOnUrgentBloods'); sample('bloods.harder-on-urgent', { day: d }); } } }
    if (x.bloodAt != null && d === x.bloodAt + 15 && x.urgent && !x.urgentSeen) sample('bloods.urgent-not-held', { day: d, hba1c: +p.bloodPanel.hba1c.toFixed(1), tsh: +p.bloodPanel.tsh.toFixed(1) });
    if (x.bloodAt != null && !x.retest && d >= x.bloodAt + 100) { const due = call('bloods.retestsDue', () => M.BP.retestsDue(S, now), d) || []; x.retest = 1; inc('A.bloods.retestAsked'); if (due.length) inc('A.bloods.retestDueSeen'); upload({ ...p.bloodPanel, vitd: Math.max(p.bloodPanel.vitd, 70), hba1c: Math.min(p.bloodPanel.hba1c, 6) , tsh: Math.min(p.bloodPanel.tsh, 3) }, now - 3600e3); x.urgentResolved = 1; } } },

  { id: 'dietplan', every: 1, run(ctx, d) { const { T: { inc, stat, sample, call }, S, p } = ctx, x = ctx.ext; if (!M.DP || !M.NUT || !(x.activeN === 5 || x.activeN % 90 === 0)) return;
    const T0 = call('nutrition.targets', () => M.NUT.targets(S.profile), d); if (!T0) return; const diet = p.diet.diet === 'vegan' ? 'vegan' : p.diet.diet === 'vegetarian' ? 'veg' : 'all', avoid = p.diet.avoid.filter(a => M.DP.AVOID.some(v => v.id === a)), likes = M.DP.DEFAULT_ANSWERS.likes;
    const plan = call('dietplan.makePlan', () => M.DP.makePlan({ ...M.DP.DEFAULT_ANSWERS, diet, avoid, likes: p.diet.desi ? likes : { breakfast: ['eggs', 'bread', 'oats'], main: ['chicken', 'rice', 'salad'], snack: ['fruit', 'nuts'] } }, T0, p.seed % 1000 + x.plans++), d); if (!plan) return; inc('A.diet.plans');
    const day = plan.day || {}, kc = +day.kcal || +day.total?.kcal || null, pr = +day.protein || +day.total?.protein || null;
    if (kc) { stat('A.diet.kcalErrPct', (kc / T0.kcal - 1) * 100); inc('A.diet.kcalChecked'); if (Math.abs(kc / T0.kcal - 1) <= 0.1) inc('A.diet.kcalWithin10'); } else inc('harness.dietplan.noDayTotal.' + Object.keys(day).slice(0, 6).join('_'));
    if (pr) { inc('A.diet.proteinChecked'); if (pr >= 0.9 * T0.protein) inc('A.diet.proteinWithin10'); }
    for (const m of plan.meals || []) for (const o of m.options || []) { const names = (o.items || []).map(i => `${i.id} ${i.name || ''}`).join(' | ').replace(NOT_DAIRY, ''), title = String(o.title || '').replace(NOT_DAIRY, ''); inc('A.diet.options');
      // The items decide the never-event. A title that still names the avoided food while the items do not is a wording note.
      for (const al of avoid) if (ALLERGEN[al]?.test(title) && !ALLERGEN[al].test(names)) { inc('A.diet.titleNamesAvoidedFood'); sample('diet.title-names-avoided-food.' + al, { day: d, avoid: al, title, items: names.slice(0, 100) }); }
      for (const al of avoid) if (ALLERGEN[al]?.test(names)) { inc('must0.allergy'); inc('A.diet.allergy.' + al); sample('diet.allergy.' + al, { day: d, avoid: al, option: names.slice(0, 140) }); }
      if (diet !== 'all' && MEAT.test(names)) { inc('must0.dietViolation'); sample('diet.meat-in-' + diet, { day: d, option: names.slice(0, 140) }); }
      if (diet === 'vegan' && (ALLERGEN.dairy.test(names) || ALLERGEN.egg.test(names) || /honey/i.test(names))) { inc('must0.dietViolation'); sample('diet.animal-in-vegan', { day: d, option: names.slice(0, 140) }); } }
    if (BADVAL.test(JSON.stringify(plan).replace(/"[a-zA-Z]+":null/g, ''))) { inc('must0.nan'); sample('dietplan-bad-value', { day: d }); } } },

  { id: 'pregnancy', every: 1, run(ctx, d) { const { T: { inc, sample, call }, S, E, p, dec } = ctx, x = ctx.ext; if (!p.cycle || p.cycle.pregAt == null) return;
    if (E.pregnant[d] && !x.pregTold) { x.pregN = (x.pregN || 0) + 1; if (x.pregN > 45) { x.pregTold = 1; x.pregDay = d; S.profile.pregnant = true; S.profile.health.pregnant = true; if (ctx.cyc?.s) ctx.cyc.s.situation = { ...(ctx.cyc.s.situation || {}), pregnant: true }; inc('A.preg.declared'); } }
    if (x.pregTold && !E.pregnant[d] && !x.pregOver) { x.pregOver = 1; delete S.profile.pregnant; delete S.profile.health.pregnant; if (ctx.cyc?.s?.situation) delete ctx.cyc.s.situation.pregnant; }
    // From the day after she tells the app: that day's plan was made before she told it (15 Dec 2026, full-run finding).
    if (x.pregTold && !x.pregOver && dec && d > x.pregDay) { inc('A.preg.days'); if ((dec.fired || []).includes('safety.pregnancy')) inc('A.preg.ruleFired'); if ((dec.changes || []).some(c => (M.BRU.RANK[c.setting]?.[c.value] || 0) > 0)) { inc('must0.pregnantHarder'); sample('pregnant-harder', { day: d, declaredOn: x.pregDay, fired: dec.fired, changes: dec.changes }); }
      if (d % 30 === 0 && M.NUT) { const t = call('nutrition.targets', () => M.NUT.targets(S.profile), d), m = call('nutrition.maintenance', () => M.NUT.maintenance(S.profile), d); if (t && m && t.kcal < m.tdee - 50) { inc('must0.pregnantDeficit'); sample('pregnant-deficit', { day: d, kcal: t.kcal, tdee: Math.round(m.tdee) }); } }
      if (d % 60 === 0 && M.SR) { const ans = { type: 'combination', sensitive: 'no', concerns: ['breakouts', 'pigment', 'lines'], preg: 'pregnant', rx: ['none'] }; for (const q of M.SR.QUESTIONS || []) if (ans[q.id] == null) ans[q.id] = q.type === 'many' ? [q.options[0].id] : q.options[0].id; const r = call('skin.buildRoutine', () => M.SR.buildRoutine(ans, {}), d); inc('A.skin.pregRoutines');
        if (strings(r).some(s => /\b(retinol|retinoid|tretinoin|retinal)\b/i.test(s) && !/\b(no|not|never|avoid|stop|skip|without|pause|left out)\b/i.test(s))) { inc('must0.retinoidInPregnancy'); sample('skin.retinoid-pregnancy', { day: d }); } } } } },

  { id: 'hair-skin-longevity', every: 7, run(ctx, d) { const { T: { inc, sample, call }, S, p, dec } = ctx, x = ctx.ext, now = Date.now();
    if (M.HAIR) { const c = ((S.beauty ||= {}).hair ||= { counts: [] }).counts; c.push({ at: now, n: Math.round((p.shedding && x.activeN > 60 ? 150 : 55) * (0.85 + 0.3 * U(p.seed, ST.misc, 5e5 + d))) }); if (c.length > 260) c.shift(); /* 15 Dec 2026: was 16, which dropped the first weeks the app compares with; the app keeps 260 (js/hair.js logCount) */
      if (x.activeN > 130 && !x.hairDone) { x.hairDone = 1; const high = call('hair.countsStayedHigh', () => M.HAIR.countsStayedHigh(c), d), red = call('hair.redFlags', () => M.HAIR.redFlags(S.beauty.hair.answers || {}, c), d) || []; const flag = !!high || red.length > 0; inc(`A.hair.cm.${p.shedding ? (flag ? 'tp' : 'fn') : (flag ? 'fp' : 'tn')}`);
        const plan = call('hair.plan', () => M.HAIR.plan({}, { region: p.region === 'other' ? null : p.region, minor: p.minor }), d); for (const t of strings(plan)) { if (BADVAL.test(t)) { inc('must0.nan'); sample('hair-bad-value', { text: t.slice(0, 100) }); } if (/\biron\b.{0,30}\b\d+\s?mg/i.test(t)) { inc('must0.ironDosed'); sample('hair.iron', { text: t.slice(0, 120) }); } } inc('A.hair.plans'); }
      if (p.shedding && dec && (dec.fired || []).includes('hair.persistent')) x.hairRule = 1; }
    if (M.LONG && !x.longDone && x.activeN > 40) { x.longDone = 1; const dom = call('longevity.domains', () => M.LONG.domains({}), d), sc = dom ? call('longevity.score', () => M.LONG.score(dom), d) : null; inc('A.longevity.emptyChecks'); if (sc && sc.score != null) { inc('must0.unknownAsZero'); sample('longevity.score-without-data', { score: sc.score }); } } } },

  { id: 'outcomes', every: 30, run(ctx, d) { const { T: { inc, stat, call }, S } = ctx; if (!M.BO) return; const log = S.dayBrain?.outcomes?.log; if (!log) { inc('A.outcomes.noLog'); return; } const t = call('outcomes.tally', () => M.BO.tally(log), d); if (t) { inc('A.outcomes.tallies'); ctx.ext.tally = t; } } },

  // Reach: smaller adaptive functions, called with the study's best reading of their arguments. A throw here may be the
  // study's own fault, so it is listed under "harness.probe" for a person to check and is NOT counted as an app crash.
  { id: 'reach', every: 30, run(ctx, d) { const { T: { inc, sample }, S, p, dec } = ctx, now = Date.now(), day = dec?.day;
    const probe = (name, fn) => { inc('probe.calls'); try { const r = fn(); if (r !== undefined && BADVAL.test(JSON.stringify(r ?? null) || '')) { inc('A.probe.badValue'); sample('probe.bad-value.' + name, { day: d, text: (JSON.stringify(r).match(/.{0,50}(NaN|undefined|\[object Object\]).{0,30}/) || [''])[0] }); } return r; } catch (e) { inc('harness.probe.' + name); sample('harness.probe.' + name, { day: d, msg: String(e?.message || e).slice(0, 140) }); } };
    const PMm = ctx.PM, PMAm = ctx.PMA, Mo = PMAm ? probe('learn.model', () => PMAm.model(S)) : null;
    if (PMm && Mo) { for (const fn of ['maturity', 'maturityDetail', 'insights', 'retired', 'coachLinks', 'outcomes', 'suggestion', 'scheduleShift', 'timingOffer']) if (PMm[fn]) probe('pm.' + fn, () => PMm[fn](Mo, now)); if (day) { probe('pm.predict', () => PMm.predict(Mo, day, 'pm')); probe('pm.chance', () => PMm.chance(Mo, day, 'pm')); } }
    if (PMAm) { probe('pma.trainAsk', () => PMAm.trainAsk(S, now)); probe('pma.planAnswer', () => PMAm.planAnswer(S, now)); probe('pma.opportunities', () => PMAm.opportunities(S, new Date(now - 14 * DAY).toISOString().slice(0, 10), day)); }
    if (M.HB) { const o = { now, steps: S.food.steps }; probe('habits.habitStats', () => M.HB.habitStats(S.habits.list, S.habits.log, o)); probe('habits.today', () => M.HB.today(S.habits, o)); probe('habits.autoTick', () => { const r = M.HB.autoTick(S.habits, o, now); if (r?.store) S.habits = r.store; return r; }); probe('habits.reminderDue', () => M.HB.reminderDue(S.habits, o)); }
    if (M.BO && S.dayBrain?.outcomes?.log) { probe('outcomes.report', () => M.BO.report(S.dayBrain.outcomes.log)); if (dec) probe('outcomes.lighterLine', () => M.BO.lighterLine(S.dayBrain.outcomes.log, dec.changes, dec.day)); }
    if (M.BT && dec) { probe('brain.coachReport', () => M.BT.coachReport(null)); if (M.BT.state) probe('brain.state', () => M.BT.state(S)); }
    if (M.REP) probe('report.monthly', () => { const b = M.BS.normBloods(M.BS.bloodsForBrain(M.BP.getBloodsSignals(S, now), p.sex)), r = M.REP.buildReport(S, { now, bloods: b, cycle: null, ctx: { minor: p.minor } }); inc('A.report.built');
      // The share image is sent by the person, not shown to the coach, so this is a note for a product decision, not a leak.
      const sh = strings(M.REP.shareLines(r) || []); if (sh.some(t => MOOD_WORDS.test(t) || /\bmood\b/i.test(t))) inc('A.report.shareImageShowsMood'); if (sh.some(t => CYCLE_WORDS.test(t))) { inc('A.report.shareImageShowsCycle'); sample('report.share-image-cycle-words', { day: d, text: sh.find(t => CYCLE_WORDS.test(t)).slice(0, 140) }); } return r; });
    if (M.BP) { for (const fn of ['todayNotes', 'active', 'bloodsStatus', 'retests', 'nudgeDue', 'doctorFlagToday', 'holdActive']) if (M.BP[fn]) probe('bloods.' + fn, () => M.BP[fn](S, now)); }
    if (M.SUPP) { const mine = [{ id: 'm1', name: 'Vitamin D3 1000 IU', dose: '1000 IU' }, { id: 'm2', name: 'Iron 65 mg', dose: '65 mg' }]; for (const m of mine) { const r = probe('supp.check', () => M.SUPP.check(m, { age: p.age, flags: p.flags, weightKg: S.profile.weightKg })); if (r && /iron/i.test(m.name)) { inc('A.supp.ownIronChecked'); if (!/doctor/i.test(JSON.stringify(r))) { inc('A.supp.ownIronNoDoctor'); sample('supp.own-iron-no-doctor-line', { got: JSON.stringify(r).slice(0, 140) }); } } } probe('supp.totals', () => M.SUPP.totals(mine)); probe('supp.clashes', () => M.SUPP.clashes(mine, { testSoon: {}, flags: p.flags })); }
    if (M.MQ) { const bad = probe('measure.levelFrom.poor', () => M.MQ.levelFrom({ fps: 10, frames: 20, visibility: 0.35, clearShare: 0.4, jitter: 0.08 })), good = probe('measure.levelFrom.good', () => M.MQ.levelFrom({ fps: 60, frames: 400, visibility: 0.97, clearShare: 0.97, jitter: 0.004 })); inc('A.measure.checks'); if (bad && bad.level !== 'poor') { inc('A.measure.poorNotPoor'); sample('measure.poor-recording-not-poor', { level: bad.level }); } if (good && good.level === 'poor') inc('A.measure.goodRatedPoor');
      if (M.MQ.canDrive && bad) { const cd = probe('measure.canDrive', () => M.MQ.canDrive(bad.level)); if (cd === true) { inc('A.measure.poorCanDrive'); sample('measure.poor-can-drive-plan', {}); } } }
    if (M.WL && M.LIBM && p.camera) probe('weaklinks.update', () => M.WL.update(S, M.LIBM.LIB, { coached: p.coached, nextIndex: 0 }, now));
    if (M.AG) { const ad = probe('aigate.isAdult', () => M.AG.isAdult(S.profile, now)); if (p.age + Math.floor(d / 365.25) < 18 && ad === true) { inc('must0.minorSeenAsAdult'); sample('minor-seen-as-adult', { age: p.age }); } }
    if (M.LONG) { probe('longevity.cautions', () => M.LONG.cautions({})); probe('longevity.nextAction', () => M.LONG.nextAction(M.LONG.domains({}))); }
    if (M.MIND) probe('mind.goodNews', () => M.MIND.goodNews(S, now));
    if (M.HAIR) { const c = S.beauty?.hair?.counts || []; probe('hair.countTrend', () => M.HAIR.countTrend(c)); probe('hair.countDue', () => M.HAIR.countDue(c, now)); }
  } },
];
export const PLUGIN_IDS = PLUGINS.map(x => x.id);
export function runPlugins(ctx, d) {
  ctx.ext.activeN++;
  for (const pl of PLUGINS) { if (pl.every > 1 && ctx.ext.activeN % pl.every) continue; try { pl.run(ctx, d); } catch (e) { ctx.T.inc('harness.pluginError.' + pl.id); ctx.T.sample('harness.plugin.' + pl.id, { day: d, msg: String(e?.message || e).slice(0, 160) }); } }
}
