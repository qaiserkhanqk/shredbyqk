// Organ ages (31 Dec 2026). Every person here is made up. The two worked examples are the CDC's (MMWR 2015, mm6434a6).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { heartAge, heartYears, providerAge, REF, COEF, BP_DAYS } from '../js/organ-ages.js';
import { organAgesHTML } from '../js/organ-ages-ui.js';
import { organsHTML } from '../js/organ-list-ui.js';
import { heartInputs } from '../js/lg-model.js';
import { readResult } from '../js/bloods.js';
import { ORGANS } from '../js/organ-results.js';
import { importState } from '../js/specialist.js';
import { LG_FLAGS } from '../js/lg-flags.js';
let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const today = '2026-12-31', now = Date.parse('2026-12-31T08:00:00Z'), tz = 'Asia/Dubai';
const P = (o = {}) => ({ sex: 'male', age: 50, sys: 140, bpDate: '2026-12-20', today, treated: false, heightCm: 180, weightKg: 97.2, smoker: true, diabetes: false, ...o }); // BMI 30

t('ships on (QK, 31 Dec 2026: "Switch it on")', () => assert.equal(LG_FLAGS.organAges, true));
t('the CDC worked examples: man 72, woman 74', () => {
  const x = { age: 50, sys: 140, bmi: 30, smoker: true };
  assert.equal(heartAge(P()).value, 72); assert.ok(Math.abs(heartYears({ ...x, sex: 'male' }) - 72) <= 0.5);
  assert.ok(Math.abs(heartYears({ ...x, sex: 'female' }) - 74) <= 0.55, String(heartYears({ ...x, sex: 'female' })));
});
t('the Framingham study\'s own calculator: same reference, same numbers', () => {
  // gencardio_bmi.xls, framinghamheartstudy.org, read 31 Dec 2026. NORMAL column: 125 mmHg, BMI 22.5. Row "Heart Age", age 30 on blood pressure medicine.
  assert.deepEqual({ ...REF }, { sys: 125, bmi: 22.5 }); const x = { age: 30, sys: 125, bmi: 22.5 };
  assert.ok(Math.abs(heartYears({ ...x, sex: 'male', treated: true }) - 33.525743857299965) < 1e-9); assert.ok(Math.abs(heartYears({ ...x, sex: 'female', treated: true }) - 33.95311946625494) < 1e-9);
  // Its formula, written out as it stands there (risk first, then the age with that risk at the reference), over the whole range.
  const K = { male: [0.88431, 23.9388], female: [0.94833, 26.0145] }; let n = 0;
  for (const sex of ['male', 'female']) for (let age = 30; age <= 74; age += 4) for (const sys of [90, 125, 150, 179]) for (const bmi of [16, 22.5, 30, 45]) for (const treated of [false, true]) for (const smoker of [false, true]) for (const diabetes of [false, true]) {
    const c = COEF[sex], [s0, k] = K[sex], lp = c.age * Math.log(age) + c.bmi * Math.log(bmi) + (treated ? c.sysTreated : c.sys) * Math.log(sys) + (smoker ? c.smoker : 0) + (diabetes ? c.diabetes : 0), risk = 1 - s0 ** Math.exp(lp - k);
    const consti = Math.exp((k - c.sys * Math.log(125) - c.bmi * Math.log(22.5)) / c.age) * (1 / -Math.log(s0)) ** (1 / c.age), official = consti * (-Math.log(1 - risk)) ** (1 / c.age);
    assert.ok(Math.abs(official - heartYears({ sex, age, sys, bmi, treated, smoker, diabetes })) < 1e-6, JSON.stringify({ sex, age, sys, bmi, treated, smoker, diabetes, official })); n++;
  }
  assert.equal(n, 3072);
});
t('the CDC "what if" figures: not smoking, 120 mmHg, or both (whole years as printed)', () => {
  const y = (sex, o) => Math.round(heartYears({ sex, age: 50, sys: 140, bmi: 30, smoker: true, ...o }));
  for (const [sex, quit, bp, both] of [['male', 14, 6, 19], ['female', 15, 10, 23]]) for (const [o, by] of [[{ smoker: false }, quit], [{ sys: 120 }, bp], [{ smoker: false, sys: 120 }, both]]) assert.ok(Math.abs(y(sex, {}) - y(sex, o) - by) <= 1, `${sex} ${JSON.stringify(o)} ${y(sex, {}) - y(sex, o)} vs ${by}`);
});
t('a person at the reference gets their own age back, at every age and for both sexes', () => { for (const sex of ['male', 'female']) for (let age = 30; age <= 74; age++) assert.ok(Math.abs(heartYears({ sex, age, sys: 125, bmi: 22.5 }) - age) < 1e-9); });
t('each risk factor only ever raises the number', () => { for (const sex of ['male', 'female']) { const b = { sex, age: 45, sys: 125, bmi: 22.5 }, y = heartYears(b); for (const f of [{ sys: 135 }, { bmi: 27 }, { smoker: true }, { diabetes: true }, { treated: true }]) assert.ok(heartYears({ ...b, ...f }) > y, JSON.stringify(f)); } });
t('a younger heart is never a number, and past the study ages is not a number', () => {
  const y = heartAge(P({ sys: 108, weightKg: 70, smoker: false })); assert.equal(y.status, 'ready'); assert.equal(y.value, null); assert.equal(y.detail.show, 'not-older');
  const o = heartAge(P({ age: 60 })); assert.equal(o.detail.show, 'over'); assert.equal(o.value, null);
});
t('no number for anyone outside the method, and urgent comes first', () => {
  for (const [o, why] of [[{ minor: true, age: 16 }, 'under-18'], [{ pregnant: true }, 'pregnancy'], [{ postpartum: true }, 'postpartum'], [{ heartDisease: true }, 'heart-disease'], [{ age: 29 }, 'age-range'], [{ age: 75 }, 'age-range'], [{ acuteIllness: true }, 'acute-illness'], [{ urgent: true }, 'urgent-result'], [{ urgent: true, minor: true }, 'urgent-result']]) { const r = heartAge(P(o)); assert.equal(r.reason, why); assert.equal(r.value, null); }
});
t('a missing answer is named, never guessed', () => {
  for (const [o, id] of [[{ sys: null }, 'bp'], [{ bpDate: null }, 'bp'], [{ bpDate: '2027-01-02' }, 'bp'], [{ treated: undefined }, 'treated'], [{ weightKg: null }, 'body'], [{ diabetes: undefined }, 'health'], [{ smoker: undefined }, 'smoker'], [{ sex: undefined }, 'sex'], [{ age: null }, 'age']]) { const r = heartAge(P(o)); assert.equal(r.status, 'partial'); assert.deepEqual(r.detail.missing, [id]); assert.equal(r.value, null); }
  const d = k => new Date(Date.parse(`${today}T12:00:00Z`) - k * 864e5).toISOString().slice(0, 10);
  assert.equal(heartAge(P({ bpDate: d(BP_DAYS) })).status, 'ready'); assert.equal(heartAge(P({ bpDate: d(BP_DAYS + 1) })).detail.oldBp, true);
  assert.equal(heartAge(P({ weightKg: 9.7 })).reason, 'check:body'); assert.equal(heartAge(P({ sys: 14 })).reason, 'check:bp'); assert.equal(heartAge(P({ sys: 180 })).reason, 'check:bp');
});

const S0 = (o = {}) => ({ profile: { sex: 'male', age: 43, heightCm: 178, weightKg: 88, healthConfirmedNone: true, ...o.profile }, longevity: { bloods: [] }, readiness: [], lg: { smokes: { v: false, at: now }, metab: { region: null, treat: { bp: false }, bp: { sys: 138, dia: 84, setting: 'clinic', date: '2026-12-20' } }, ...o.lg } });
const inp = S => heartInputs(S, { now, tz });
const html = (S, o) => organAgesHTML(S, inp(S), { now, ...o }), words = h => h.replace(/<[^>]+>/g, ' ');
t('it uses what the app already holds, and writes nothing', () => { const S = S0(), was = JSON.stringify(S), r = heartAge(inp(S)); assert.equal(r.status, 'ready'); assert.ok(r.value > 43); assert.equal(JSON.stringify(S), was); });
t('conditions come from the shared health answers', () => {
  const f = healthFlags => inp(S0({ profile: { healthConfirmedNone: false, healthFlags } }));
  assert.equal(f(['diabetesT2']).diabetes, true); assert.equal(f(['cardiac', 'heart']).heartDisease, true); assert.equal(f(['bp', 'heart']).heartDisease, false); assert.equal(f(['heart']).heartDisease, true);
  assert.equal(f([]).diabetes, undefined); assert.equal(f(['pregnant']).pregnant, true); assert.equal(inp(S0({ profile: { age: 16 } })).minor, true); assert.equal(inp(S0({ profile: { ageBand: 'under18', age: null } })).minor, true);
});
t('a very high blood pressure, an urgent blood result and illness all hold it', () => {
  assert.equal(inp(S0({ lg: { metab: { treat: { bp: false }, bp: { sys: 190, dia: 100, date: '2026-12-31' } } } })).urgent, 'bp');
  const S = S0(); S.longevity.bloods.push({ id: 'k', value: 7.2, unit: 'mmol/L', si: 7.2, at: now - 864e5, confirmed: true, via: 'typed' }); assert.equal(inp(S).urgent, 'blood'); assert.equal(heartAge(inp(S)).value, null); assert.match(html(S), /alert urgent[\s\S]*data-go="bloods"/);
  assert.equal(heartAge(inp(S0({ lg: { acuteIllness: true } }))).reason, 'acute-illness');
  const sym = S0(); sym.lg.exertionalSymptom = true; assert.equal(inp(sym).urgent, 'symptom'); assert.equal(heartAge(inp(sym)).value, null); assert.match(html(sym), /Your symptom needs attention first[\s\S]*data-go="help"/); assert.ok(!/about \d|Not older/.test(html(sym)));
});

const fold = (h, id) => h.match(new RegExp(`<details class="fold" data-organ="${id}"[\\s\\S]*?(?=<details class="fold" data-organ=|<button type="button" class="linkbtn" data-go="bloods">)`))?.[0] || '';
// Changed 31 Dec 2026 on QK's word ("Remove those labels and show only age for heart"): it used to check a "No age" label on every other organ.
t('the screen: only the heart has an age; every other organ is exactly the old page', () => {
  const S = S0(); S.longevity.bloods.push(...[['ldl', 118, 'mg/dL'], ['alt', 25, 'U/L']].map(([id, value, unit]) => ({ ...readResult({ id, value, unit, at: now - 864e5, now }).entry, via: 'report', source: 'Example lab (made up)', resultId: id })));
  const h = html(S), old = organsHTML(S, { now }); assert.match(words(h), /You are\s+43/); assert.match(fold(h, 'heart'), /about \d\d/); assert.ok(!/NaN|undefined|null/.test(h));
  assert.ok(!/No age|give an age|special test|lungs/i.test(h));
  for (const { id } of ORGANS.filter(o => o.id !== 'heart')) { assert.ok(fold(old, id), id); assert.equal(fold(h, id).trim(), fold(old, id).trim(), id); }
});
t('LDL is not beside the heart age, which does not use it', () => {
  const S = S0(), was = heartAge(inp(S)).value; S.longevity.bloods.push({ ...readResult({ id: 'ldl', value: 118, unit: 'mg/dL', at: now - 864e5, now }).entry, via: 'report', source: 'Example lab (made up)', resultId: 'L' });
  const h = html(S); assert.ok(!/LDL|cholesterol|mg\/dL|blood test/i.test(fold(h, 'heart'))); assert.match(fold(h, 'arteries'), /LDL/); assert.equal(heartAge(inp(S)).value, was);
});
t('two missing details at a time, and never one that is saved', () => {
  const asks = S => { const f = fold(html(S), 'heart'); return [...[...f.matchAll(/class="ghost" data-(?:lg4|go)=[^>]*>([^<]+)</g)].map(m => m[1]), ...(/Do you smoke/.test(f) ? ['smoke'] : [])]; };
  assert.deepEqual(asks(S0({ profile: { heightCm: null, weightKg: null }, lg: { metab: null, smokes: null } })), ['Blood pressure', 'Height']);
  assert.match(html(S0({ profile: { heightCm: null, weightKg: null }, lg: { metab: null } })), /start with/); assert.deepEqual(asks(S0({ profile: { weightKg: null }, lg: { smokes: null } })), ['Weight', 'smoke']);
  const noMed = { metab: { treat: {}, bp: { sys: 138, dia: 84, setting: 'clinic', date: '2026-12-20' } } };
  assert.deepEqual(asks(S0({ lg: noMed })), []); // "no conditions, no regular medicines" already answers it
  assert.deepEqual(asks(S0({ lg: noMed, profile: { healthConfirmedNone: false, healthFlags: ['asthma'] } })), ['Blood pressure medicine: yes or no']); assert.deepEqual(asks(S0()), []);
  const w = S0({ profile: { weightKg: null } }); w.food = { weights: [{ at: now - 9e8, kg: 90 }, { at: now - 864e5, kg: 88 }] }; assert.deepEqual(asks(w), []); assert.equal(inp(w).weightKg, 88);
});
t('switch on: every hold leaves no age anywhere on the page', () => {
  const bp = (sys, date = '2026-12-31') => ({ metab: { treat: { bp: false }, bp: { sys, dia: 80, setting: 'clinic', date } } }), flags = healthFlags => ({ profile: { healthConfirmedNone: false, healthFlags } });
  const birth = S0({ profile: { sex: 'female' } }); birth.profile.healthFlags = ['postpartum']; birth.profile.healthConfirmedNone = false;
  const cases = { pregnancy: { ...S0({ profile: { sex: 'female', healthConfirmedNone: false, healthFlags: ['pregnant'] } }) }, postpartum: birth, 'heart-disease': S0(flags(['cardiac', 'heart'])), 'acute-illness': S0({ lg: { acuteIllness: true } }), 'urgent-result': S0({ lg: bp(190) }) };
  for (const [why, S] of Object.entries(cases)) { assert.equal(heartAge(inp(S)).reason, why, why); assert.ok(!/about \d|over 74|Not older|You are/.test(html(S)), why); }
  for (const age of [18, 29, 75, 90]) { const S = S0({ profile: { age } }); assert.equal(heartAge(inp(S)).reason, 'age-range'); assert.ok(!/about \d|over 74|Not older/.test(html(S))); }
});
t('the words that are never used, on every state', () => {
  for (const S of [S0(), S0({ profile: { weightKg: 70 }, lg: { metab: { treat: { bp: false }, bp: { sys: 110, dia: 70, date: '2026-12-20' } } } }), S0({ lg: { metab: null, smokes: null } }), S0({ profile: { age: 80 } }), S0({ profile: { healthFlags: ['cardiac'] } }), S0({ lg: { acuteIllness: true } })])
    assert.ok(!/accura|validat|diagnos|\btreat|\bcure|unlock|elevate|revolution|game-?changer|lifespan|years gained|prevent|predict|detect|\brisk\b|PMID|doi/i.test(words(html(S))), words(html(S)));
});
t('urgent: the warning is first and there is no age anywhere', () => { const h = html(S0({ lg: { metab: { treat: { bp: false }, bp: { sys: 190, dia: 100, date: '2026-12-31' } } } })); assert.ok(h.indexOf('alert urgent') > 0 && h.indexOf('alert urgent') < h.indexOf('data-organ=')); assert.ok(!/about \d/.test(h)); });
t('smoking is asked once, only when it is missing', () => { assert.match(html(S0({ lg: { smokes: null } })), /data-lgsmoke="yes"/); assert.ok(!/Do you smoke/.test(html(S0()))); assert.match(html(S0()), /data-lgsmoke="ask"/); });
t('a provider report stays shut while the specialist safeguards are missing, and is never mixed with ours', () => {
  const r = { organ: 'liver', value: '39.4', provider: 'Example Lab (made up)', method: 'Example method', date: '2026-11-02' };
  assert.equal(importState().enabled, false); assert.equal(providerAge(r), null); assert.equal(providerAge(r, { allowed: importState().enabled }), null);
  assert.equal(providerAge(r, { allowed: true }).value, '39.4'); assert.equal(providerAge({ ...r, method: '' }, { allowed: true }), null); assert.equal(providerAge({ ...r, value: '' }, { allowed: true }), null);
  const S = S0({ lg: { ...S0().lg, organReports: [r] } }); assert.ok(!html(S).includes('Example Lab')); const h = html(S, { reports: [providerAge(r, { allowed: true })] }); assert.match(h, /39\.4[\s\S]*Example Lab/);
});
t('it changes no plan: nothing about food, training or supplements imports it', () => {
  const users = fs.readdirSync('js').filter(f => f.endsWith('.js') && /from '\.\/organ-ages(-ui)?\.js'/.test(fs.readFileSync('js/' + f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''))); assert.deepEqual(users.sort(), ['lg-ui.js', 'organ-ages-ui.js']);
});
console.log(`organ-ages: all ${n} pass`);
