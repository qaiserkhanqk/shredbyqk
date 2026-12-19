// Owner preview (11 Dec 2026): personas laid over a copy of the state, their demo cycle data, and the 7-tap unlock
// (js/ownerpreview-personas.js, js/ownerpreview.js). In Node there is no localStorage, so no sandbox is installed.
import { PERSONAS, personaById, applyPersona, personaFlags, demoCycle, localDay } from '../js/ownerpreview-personas.js';
import { previewOn, previewScenario, sandboxHealth, countTap, bannerHTML, cardHTML, TAPS_TO_REVEAL } from '../js/ownerpreview.js';
import { statusOf } from '../js/cycle/status.js';
import { pregnancyToday, postpartumToday } from '../js/cycle/pregnancy.js';
import { hasConsent } from '../js/cycle/model.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

ok('the asked-for personas are all there', ['regular', 'pill', 'pmos', 'pregnant', 'breastfeeding', 'perimenopause', 'teen'].every(personaById), PERSONAS.map(p => p.id));
ok('no banned words in the labels', !PERSONAS.some(p => /unlock|elevate|revolution|game-changer/i.test(p.label)));

/* ---- The state copy ---- */
const real = { profile: { name: 'QK', sex: 'male', gender: 'man', age: 38, heightCm: 180 }, plan: { days: [1, 3, 5] }, food: { log: [{ kcal: 500 }] }, cloud: { session: 'x' } };
const before = JSON.stringify(real);
const s = applyPersona(real, 'regular');
ok('the real state is not changed', JSON.stringify(real) === before);
ok('the copy is a woman with cycle tracking', s.profile.sex === 'female' && s.profile.gender === 'woman' && s.food.cycleOn === true, s.profile);
ok('everything else is kept (plan, food, name)', s.plan.days.join() === '1,3,5' && s.food.log.length === 1 && s.profile.name === 'QK' && s.profile.heightCm === 180);
ok('no coach-server session in the copy', !('cloud' in s));
const teen = applyPersona(real, 'teen');
ok('teen is 15 and under 18, cycle tracking off', teen.profile.age === 15 && teen.profile.ageBand === 'under18' && teen.food.cycleOn === false);
ok('pregnant persona says pregnant', applyPersona(real, 'pregnant').profile.pregnant === true);
ok('breastfeeding persona says breastfeeding', applyPersona(real, 'breastfeeding').profile.breastfeeding === true);
const now = Date.now(), ram = applyPersona(real, 'ramadan', now);
ok('Ramadan persona has Ramadan mode on', ram.profile.ramadan && ram.profile.ramadan.until > now && ram.profile.ramadan.start < now, ram.profile.ramadan);
ok('other personas have Ramadan mode off', !(applyPersona({ profile: { ramadan: { until: now + 9e9 } } }, 'regular', now).profile.ramadan.until > now));
let threw = false; try { applyPersona(real, 'nobody'); } catch { threw = true; }
ok('an unknown persona is refused', threw);
ok('flags: only period tracking changes', JSON.stringify(personaFlags({ cycleTracking: false, companion: true }, 'pill')) === '{"cycleTracking":true,"companion":true}' && personaFlags({ cycleTracking: true }, 'teen').cycleTracking === false);

/* ---- Demo cycle data, built with the real cycle model ---- */
const today = localDay(), expect = { regular: 'natural', ramadan: 'natural', pill: 'hormonal', pmos: 'pmos', pregnant: 'pregnant', breastfeeding: 'postpartum', perimenopause: 'perimenopause' };
for (const [id, st] of Object.entries(expect)) {
  const c = demoCycle(id, today);
  const got = statusOf(c.setup, { starts: c.periods.map(p => p.start), today, situation: c.situation }).status;
  ok(`${id}: consented demo data with the right cycle status`, hasConsent(c) && got === st, got);
  ok(`${id}: nothing logged in the future`, Object.keys(c.days).every(d => d <= today) && c.periods.every(p => p.start <= today));
}
ok('regular: six periods about 28 days apart', demoCycle('regular', today).periods.length === 6);
ok('pregnant: about 20 weeks', pregnancyToday(demoCycle('pregnant', today), today)?.week === 20, pregnancyToday(demoCycle('pregnant', today), today));
ok('breastfeeding: after-birth mode on', !!postpartumToday(demoCycle('breastfeeding', today), today));
ok('teen: no cycle data', demoCycle('teen', today) === null);

/* ---- Module state with no preview on ---- */
ok('no preview in Node', previewOn() === false && previewScenario() === null && bannerHTML() === '');
const P = { saveWeight: () => 'real' };
ok('Apple Health is passed through untouched when no preview is on', sandboxHealth(P) === P && sandboxHealth(null) === null);
ok('the card shows only the switch while it is off', /Owner preview/.test(cardHTML({ on: false })) && !/opPick/.test(cardHTML({ on: false })));
ok('the card shows the picker with every persona once on', PERSONAS.every(p => cardHTML({ on: true }).includes(p.label)));
ok('the banner names the persona and says the data is not changed', /viewing as <b>Pregnant \(about 20 weeks\)<\/b>\. Your data isn't changed\./.test(bannerHTML(personaById('pregnant'))));

/* ---- 7 quick taps ---- */
let list = [], hits = 0, t0 = 1e6;
for (let i = 0; i < TAPS_TO_REVEAL - 1; i++) { const r = countTap(list, t0 + i * 300); list = r.list; hits += r.hit; }
ok('6 taps are not enough', hits === 0 && TAPS_TO_REVEAL === 7);
ok('the 7th tap reveals it', countTap(list, t0 + 2000).hit === true);
list = []; for (let i = 0; i < 7; i++) list = countTap(list, t0 + i * 1500).list;
ok('slow taps (over 4 s apart overall) do not add up', countTap([t0, t0 + 1000], t0 + 6000).list.length === 1);

console.log(`ownerpreview: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
