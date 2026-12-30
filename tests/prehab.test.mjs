// "Healthy knees" (js/prehab.js, js/prehab-ui.js, 29 Dec 2026): an optional plan for adults with no knee pain.
// Run: node tests/prehab.test.mjs
import fs from 'node:fs';
import * as P from '../js/prehab.js';
import { mountCard } from '../js/prehab-ui.js';
import { stepsOf } from '../js/rehab-session.js';
import { mediaFor } from '../js/rehab-media.js';
import { conditionGuards, painAreas } from '../js/train-guard.js';
import { personalKeys } from '../js/owner.js';
import { LIB } from '../js/library.js';

let fails = 0, n = 0; const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && d ? '  — ' + d : ''}`); };
const DAY = 864e5, MON = new Date(2026, 11, 28, 9).getTime(), at = d => new Date(2026, 11, 28 + d, 9).getTime();
const free = { avoid: [], noImpact: false, bone: false }, ids = r => r.map(x => x.id).join();
const rows = (step, lim = free) => P.rowsFor(step, { lib: LIB, ...lim });

// The approved plan, word for word (healthy-knees-physio-draft-2026-12-29.pdf).
check('step 1 as approved', rows(0).map(x => `${x.id} ${x.dose}`).join('|') === 'xBodyweightSquat 2×10|gluteBridge 2×10|sideLyingAbd 2×10 each side|stepUp 2×8 each leg|singleLegBalance 2×30 s each leg|sidePlank 2×20 s each side');
check('step 2 as approved', rows(1).map(x => `${x.id} ${x.dose}`).join('|') === 'reverseLunge 2×8 each leg|singleLegBridge 2×8 each leg|jumpSquat 2×6|dropStick 2×5 each leg|singleLegBalance 2×30 s each leg|sidePlank 2×30 s each side');
check('every exercise has its written steps', [0, 1].every(s => rows(s).every(x => x.guide.length > 20)));
const st = [0, 1].map(s => stepsOf(rows(s)));
check('the session can count every row', st.flat().every(x => ['reps', 'hold'].includes(x.kind) && x.sets === 2) && st.flat().filter(x => x.kind === 'hold').every(x => x.sides === 2));
check('low step, no weights: said in the name, and no drawing of a high box or dumbbells', /low step/.test(rows(0)[3].name) && /no weights/.test(rows(1)[0].name) && !mediaFor(st[0][3], { lib: LIB }) && !mediaFor(st[1][0], { lib: LIB }) && !!mediaFor(st[0][0], { lib: LIB }));

// Limits. The app's own list keeps jumping in for low bone density, so the plan drops landing itself.
check('no impact: no landing', ids(rows(1, { ...free, noImpact: true })) === 'reverseLunge,singleLegBridge,singleLegBalance,sidePlank');
check('low bone density: no landing', ids(rows(1, { ...free, bone: true })) === 'reverseLunge,singleLegBridge,singleLegBalance,sidePlank');
check('limits that could not be read: no landing', ids(P.rowsFor(1, { lib: LIB })) === 'reverseLunge,singleLegBridge,singleLegBalance,sidePlank');
const limitsFor = profile => { const S = { profile: { age: 35, ...profile } }, g = conditionGuards(S, { now: MON }); return P.limitsOf(S, g, LIB); };
check('a replaced joint: no landing', ids(rows(1, limitsFor({ healthFlags: ['jointReplacement'] }))) === 'reverseLunge,singleLegBridge,singleLegBalance,sidePlank');
check('osteoporosis: no landing', !/jumpSquat|dropStick/.test(ids(rows(1, limitsFor({ healthFlags: ['osteoporosis'] })))));
check('pregnant: nothing lying on the back and no landing, in either step', ids(rows(0, limitsFor({ sex: 'female', pregnant: true }))) === 'xBodyweightSquat,sideLyingAbd,stepUp,singleLegBalance,sidePlank' && ids(rows(1, limitsFor({ sex: 'female', pregnant: true }))) === 'reverseLunge,singleLegBalance,sidePlank');
check('recent birth: no landing, even once running is approved', P.limitsOf({ profile: {} }, { active: ['postpartum.safer'], noImpact: false, avoid: () => [] }, LIB).noImpact === true);
check('low-impact setting for a larger body: no landing', !/jumpSquat|dropStick/.test(ids(rows(1, limitsFor({ heightCm: 170, height: 170, weightKg: 110, weight: 110, kg: 110 })))));
check('nothing to limit: the whole plan', ids(rows(1, limitsFor({}))) === ids(rows(1)));

// Who sees it.
const who = (profile, x = {}) => P.whoCan({ profile, ...x }, { painAreas });
check('an adult with no pain', who({ age: 30 }) === 'ok' && who({ ageBand: '18+' }) === 'ok');
check('under 18, or age not known: not shown', who({ age: 16 }) === 'no' && who({ ageBand: 'under18' }) === 'no' && who({}) === 'no');
check('on a rehab programme: not shown', who({ age: 30 }, { rehab: { active: { cond: 'pfp' } } }) === 'no');
check('a sore knee on file: the knee questions instead', who({ age: 30, pain: ['knee'] }) === 'pain' && who({ age: 30, injuryArea: 'Knee' }) === 'pain');
check('pregnant, just after a birth, or on such a plan: not shown', P.whoCan({ profile: { age: 30 } }, { painAreas, careful: true }) === 'no');
{ // the app's own answer, run on real profiles (30 Dec 2026, joining the Cycle plans)
  const appSrc = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), body = /\n  careful: \(\) => (\{[\s\S]*?\}), \/\/ cannot be read/.exec(appSrc)?.[1];
  const SRES = await import('../js/stage-resolver.js'), MOM = await import('../js/mommyplans.js'), now = Date.now();
  const careful = (S, R = SRES) => new Function('S', 'SRES', 'MOM', body)(S, R, MOM), LS = await import('../js/lifestage.js'), her = said => { const S = { profile: { age: 30, sex: 'female' } }; LS.setLifeStage(S.profile, 'health', said, now); return S; };
  check('careful: pregnant', careful(her({ pregnant: true })) === true);
  check('careful: a birth 3 weeks ago', careful(her({ postpartum: true, birthDate: new Date(now - 21 * 864e5).toISOString().slice(0, 10) })) === true);
  check('careful: on a pregnancy or after-birth plan, whatever else is on file', careful({ profile: { age: 30 }, program: { id: 'mom-preg-gym2' } }) === true && careful({ profile: { age: 30 }, program: { id: 'mom-first' } }) === true);
  check('not careful: nobody pregnant, and Getting Ready is before a pregnancy', careful({ profile: { age: 30 } }) === false && careful({ profile: { age: 30 }, program: { id: 'mom-ready-gym2' } }) === false);
  check('careful when it cannot be read', careful({ profile: { age: 30 } }, { resolve() { throw new Error('x'); } }) === true); }
check('a sore shoulder does not block it', who({ age: 30, pain: ['shoulder'] }) === 'ok');

// The week and the record.
let p = P.start(MON);
check('a new plan: step 1, nothing done', p.step === 0 && P.weekCount(p, MON) === 0 && P.today(p, MON) === 'ready');
p = P.finish(p, { now: at(0) });
check('done today: not offered again today', P.today(p, at(0) + 3600e3) === 'done' && P.weekCount(p, at(0)) === 1);
p = P.finish(p, { now: at(0) + 5 * 3600e3 }); check('twice in one day counts once', P.weekCount(p, at(0)) === 1);
p = P.finish(P.finish(p, { now: at(2) }), { now: at(4) });
check('three a week and no more', P.weekCount(p, at(5)) === 3 && P.today(p, at(5)) === 'week');
check('a new week starts on Monday', P.weekCount(p, at(7)) === 0 && P.today(p, at(7)) === 'ready');
check('yesterday\'s knee is asked about once', P.askMorning(p, at(7)) && !P.askMorning(P.morning(p, false), at(7)) && !P.askMorning(P.finish(P.start(MON), { now: at(0) }), at(0) + 3600e3) && !P.askMorning(P.start(MON), at(3)));

// Moving on.
const run = (weeks, per = 3) => { let q = P.start(MON); for (let w = 0; w < weeks; w++) for (let i = 0; i < per; i++) q = P.morning(P.finish(q, { now: at(w * 7 + i * 2) }), false); return q; };
check('4 weeks of 3: the balance question', P.canMoveOn(run(4), at(28)));
check('not before 4 weeks', !P.canMoveOn(run(4), at(27)) && !P.canMoveOn(run(3), at(22)));
check('not on time alone', !P.canMoveOn(run(4, 2), at(28)) && !P.canMoveOn(P.start(MON), at(60)));
check('not until the last session\'s next morning is known', !P.canMoveOn(P.finish(run(4), { now: at(28) }), at(30)));
check('steady balance moves on, once', P.moveOn(run(4)).step === 1 && !P.canMoveOn(P.moveOn(run(4)), at(60)));

// Pain.
const hurt = P.pause(run(4), at(30));
check('pain pauses it', P.today(hurt, at(30)) === 'paused' && P.today(hurt, at(40)) === 'paused' && !P.canMoveOn(hurt, at(40)));
check('pain at the end or next morning pauses it too', P.today(P.finish(p, { now: at(7), hurt: true }), at(7)) === 'paused' && P.today(P.morning(p, true, at(7)), at(7)) === 'paused');
check('a session that hurt is not counted as done', P.weekCount(P.finish(P.start(MON), { now: at(0), hurt: true }), at(0)) === 0);
check('not restarted the same day', !P.canRestart(hurt, at(30) + 3600e3) && P.canRestart(hurt, at(31)));
const again = P.start(at(31), hurt);
check('restarting goes back to step 1 with no landing, and keeps the record', again.step === 0 && !again.paused && again.past.length === 1 && again.past[0].sessions === 12 && !P.canMoveOn(again, at(33)));

// Private, and nothing else in the app changes.
check('it belongs to the member: kept apart for another person on the phone', personalKeys({ prehab: P.start(MON) }).includes('prehab'));
const mod = fs.readFileSync(new URL('../js/prehab.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../js/prehab-ui.js', import.meta.url), 'utf8'), app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const wire = /const prehabCtx = [\s\S]*?\n\};/.exec(app)?.[0] || '';
check('it never ticks a gym day or adds workout sets', wire && !/logGuidedSet|logProgramDay|S\.sessions/.test(wire + mod));
check('every start and every step asks the app\'s holds', /guard: holdGuard/.test(wire));
check('nothing is sent anywhere', !/prehab/.test(fs.readFileSync(new URL('../js/sync.js', import.meta.url), 'utf8')) && !/fetch\(/.test(mod));
const words = Object.values(P.TEXT).flat().join(' ');
check('no promise in the words', !/prevent|protect|accurate|validated|diagnos|treat|cure|unlock|elevate|physio.approved/i.test(words) && !/arthritis/i.test(words));
check('every line has its Urdu draft', Object.values(P.TEXT).every(t => t.length === 2 && /[\u0600-\u06FF]/.test(t[1])));
check('Urdu says aap, never tum', !/(?<![\u0600-\u06FF])(تم|تمہیں|تمہار[اےی]|تیر[اےی])(?![\u0600-\u06FF])/.test(Object.values(P.TEXT).map(t => t[1]).join(' ')));
check('Urdu picks no gender for the reader', !/رہا\/|\/رہی/.test(Object.values(P.TEXT).map(t => t[1]).join(' ')));
check('offline list', ["'js/prehab.js'", "'js/prehab-ui.js'"].every(f => fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes(f)));

// The card, tapped through with a small stand-in page.
function page(S, over = {}) {
  let now = MON, sheet = null, calls = [], held = false;
  const el = html => { const o = { innerHTML: html, hidden: false, style: {}, onclick: null }; return o; };
  const host = el('');
  const ctx = { S: () => S, persist: () => calls.push('save'), now: () => now, painAreas, careful: () => false, limits: () => free, guard: () => held, lib: LIB, lang: 'en', esc: s => String(s),
    ask: (title, body, options) => { sheet = { title, body, options }; }, closeSheet: () => { sheet = null; }, session: x => { calls.push('session'); page.last = x; }, kneeQuestions: () => calls.push('knee'), kneeHelp: () => calls.push('kneeHelp'), whereHurts: () => calls.push('where'), ...over };
  const m = mountCard(host, ctx);
  return { host, m, calls, ctx, get sheet() { return sheet; }, tap: a => m.act(a), pick: k => { const o = sheet?.options.find(x => x.id === k); if (!o) throw new Error(`no option ${k}: ${sheet?.options.map(x => x.id)}`); sheet = null; o.go(); }, to: t => { now = t; m.draw(); }, hold: v => { held = v; } };
}
let S = { profile: { age: 30 } }, g = page(S);
check('the card offers it', !g.host.hidden && /Healthy knees/.test(g.host.innerHTML) && !S.prehab);
g.tap('start'); g.pick('no'); g.pick('no');
check('two questions, then the session', S.prehab?.step === 0 && g.calls.includes('session'));
page.last.checkin(); g.pick('ok');
check('finished, no pain: 1 of 3', P.weekCount(S.prehab, MON) === 1 && /1 of 3/.test(g.host.innerHTML) && !/data-pre="start"/.test(g.host.innerHTML));
g.to(at(2)); g.tap('start'); check('two days later: last time\'s knee first', !!g.sheet); g.pick('hurt');
check('it hurt: paused, and on to the knee questions', !!S.prehab.paused && g.calls.includes('knee') && !/data-pre="start"/.test(g.host.innerHTML));
S = { profile: { age: 30 } }; g = page(S); g.tap('start'); g.pick('yes');
check('a sore knee at the start: no plan, the knee questions', !S.prehab && g.calls.includes('knee') && !g.calls.includes('session'));
S = { profile: { age: 30 } }; g = page(S); g.tap('start'); g.pick('no'); g.pick('yes');
check('past surgery with no agreement: nothing starts', !S.prehab && !g.calls.includes('session'));
S = { profile: { age: 30 } }; g = page(S); g.hold(true); g.tap('start');
check('a hold in the app: nothing opens', !g.sheet && !S.prehab);
S = { profile: { age: 30 }, prehab: P.start(MON) }; g = page(S); g.tap('start'); page.last.stop(); g.pick('knee');
check('Stop, my knee hurts: paused, knee questions', !!S.prehab.paused && g.calls.includes('knee'));
S = { profile: { age: 30 }, prehab: P.start(MON) }; g = page(S); g.tap('start'); page.last.stop(); g.pick('other');
check('Stop, something else hurts: paused, asked where', !!S.prehab.paused && g.calls.includes('where'));
S = { profile: { age: 30 }, prehab: P.start(MON) }; g = page(S); g.tap('start'); page.last.stop(); g.pick('done');
check('just stopping: not paused and not counted', !S.prehab.paused && P.weekCount(S.prehab, MON) === 0);
S = { profile: { age: 30 }, prehab: run(4) }; g = page(S); g.to(at(28)); g.tap('start'); g.pick('notYet');
check('balance not steady: step 1 again', S.prehab.step === 0 && page.last.rows()[0].id === 'xBodyweightSquat');
g.tap('start'); g.pick('steady'); check('steady: step 2', S.prehab.step === 1 && page.last.rows().some(x => x.id === 'jumpSquat'));
S = { profile: { age: 30, pain: ['knee'] }, prehab: P.start(MON) }; g = page(S);
check('a sore knee ticked later: no start button', !/data-pre="start"/.test(g.host.innerHTML) && (g.tap('start'), !g.calls.includes('session')));
g = page({ profile: { age: 16 } }); check('under 18: no card', g.host.hidden && !g.host.innerHTML);
S = { profile: { age: 30 }, prehab: P.start(MON) }; g = page(S); g.tap('end'); g.pick('end'); check('it can be ended', !S.prehab || P.today(S.prehab, MON) === 'ended');
// After the independent review, 29 Dec 2026: each of these failed first.
const active = extra => ({ profile: { age: 30, ...extra }, prehab: run(3) }), shown = g => g.host.innerHTML;
S = active({ painSince: { knee: at(20) }, pain: ['knee'] }); g = page(S); g.to(at(20)); S.profile = { age: 30, painCleared: { knee: at(20) + 3600e3 } }; g.to(at(20) + 7200e3);
check('knee marked sore, then cleared the same day: still paused today', S.prehab.paused && !/data-pre="start"/.test(shown(g)));
g.to(at(21)); g.tap('start'); g.pick('no'); g.pick('no'); check('...and it starts again at step 1 from nothing', S.prehab.step === 0 && S.prehab.total === 0 && !S.prehab.paused);
g.to(at(22)); check('...and is not paused again by the old pain', !S.prehab.paused);
S = active({ painCleared: { knee: at(18) } }); g = page(S); g.to(at(19)); check('marked and cleared without opening Training: paused', !!S.prehab.paused);
S = active({ painCheck: { Knee: { at: at(18) } } }); g = page(S); g.to(at(19)); check('knee questions answered elsewhere: paused', !!S.prehab.paused);
S = active({ painCleared: { knee: MON - DAY } }); g = page(S); g.to(at(19)); check('knee pain from before the plan: not paused', !S.prehab.paused);
S = { ...active({}), rehab: { active: null, history: [{ cond: 'pfp', startedAt: at(20), endedAt: at(80) }] } }; g = page(S); g.to(at(81)); check('a rehab programme since: back to the start', !!S.prehab.paused);
S = { profile: { age: 30 }, prehab: P.start(MON) }; g = page(S); g.tap('start'); page.last.stop(); g.pick('other'); g.tap('end'); g.pick('end');
check('ended after pain: not offered again the same day', !/data-pre="start"/.test(shown(g)) && (g.tap('start'), !g.sheet));
g.to(at(1)); check('...but the next day', /data-pre="start"/.test(shown(g)));
S = { profile: { age: 30 }, prehab: P.start(MON) }; g = page(S); g.tap('start'); page.last.stop(); g.pick('other'); g.calls.length = 0; g.tap('help');
check('something else hurt: help asks where, and never marks the knee', g.calls.includes('where') && !g.calls.includes('knee'));
S = { profile: { age: 30, pain: ['knee'] }, prehab: P.start(MON) }; g = page(S); g.tap('help'); check('a knee already marked: its own questions, not marked anew', g.calls.includes('kneeHelp') && !g.calls.includes('knee'));
for (const [end, title] of [['stopped', P.TEXT.askStop[0]], ['finished', P.TEXT.askEnd[0]]]) {
  S = { profile: { age: 30 }, prehab: run(4) }; g = page(S); g.to(at(28)); g.tap('start'); g.pick('notYet'); const w = page.last.where();
  page.last.set({ ...w, startedAt: at(28), sets: {}, skipped: [], end }); g.tap('start');
  check(`${end}, question closed: asked again before the balance question`, g.sheet?.title === title);
}
S = { profile: { age: 30 }, prehab: P.start(MON) }; g = page(S); g.tap('start');
check('mid-session: free to go on', page.last.blocked() === false);
g.hold(true); check('mid-session: a hold blocks the next exercise', page.last.blocked() === true); g.hold(false);
S.profile.pain = ['knee']; check('mid-session: a knee marked sore blocks the next exercise', page.last.blocked() === true);
console.log(fails ? `\n${fails} of ${n} failed` : `\nall ${n} passed`); process.exit(fails ? 1 : 0);
