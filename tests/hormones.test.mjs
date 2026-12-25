// Hormone tracking (js/hormones.js, js/bloods.js hormones): Apple Health mapping (mocked rows), manual strips,
// calendar marks, the likely window, the pregnancy pause, phase-dependent lab ranges, "no plan change" on hormones,
// "your patterns", the never-estimate-hormone-levels guard and the no-contraception wording.
// Run: node tests/hormones.test.mjs
import * as HM from '../js/hormones.js';
import * as B from '../js/bloods.js';
import * as BP from '../js/bloodsplan.js';
import { readFileSync } from 'node:fs';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 300)}` : ''}`); } else console.log(`ok   ${name}`); };
const at = (k, h = 9) => Date.parse(`${k}T0${h}:00:00Z`);

/* ---------- Apple Health mapping (mocked plugin rows) ---------- */
const rows = [
  { type: 'ovulation_test', valueRaw: 2, start: at('2026-11-14'), tzOffsetMin: 0 },
  { type: 'ovulation_test', valueRaw: 1, start: at('2026-11-12'), tzOffsetMin: 0 },
  { type: 'ovulation_test', valueRaw: 4, start: at('2026-11-11'), tzOffsetMin: 0 },
  { type: 'progesterone_test', valueRaw: 2, start: at('2026-11-21'), tzOffsetMin: 0 },
  { type: 'pregnancy_test', valueRaw: 1, start: at('2026-11-30'), tzOffsetMin: 0 },
  { type: 'basal_temp', value: 36.4, start: at('2026-11-10'), tzOffsetMin: 0 },
  { type: 'skin_temp', value: 34.9, start: at('2026-11-11', 2), tzOffsetMin: 240 },
  { type: 'ovulation_test', valueRaw: 9, start: at('2026-11-13'), tzOffsetMin: 0 },
];
const mapped = rows.map(HM.fromHealthRow);
ok('HealthKit ovulation test 2 (LH surge) → LH positive', mapped[0].kind === 'lh' && mapped[0].result === 'positive' && mapped[0].date === '2026-11-14');
ok('…1 → negative, 4 (oestrogen surge) → unclear, never positive', mapped[1].result === 'negative' && mapped[2].result === 'unclear');
ok('HealthKit progesterone test 2 → PdG positive', mapped[3].kind === 'pdg' && mapped[3].result === 'positive');
ok('pregnancy test is read (kind pregnancy) and nothing else', mapped[4].kind === 'pregnancy' && mapped[4].result === 'negative');
ok('basal body temperature → bbt °C', mapped[5].kind === 'bbt' && mapped[5].value === 36.4);
ok('sleeping wrist temperature → the night it belongs to', mapped[6].kind === 'wrist' && mapped[6].date === '2026-11-10');
ok('unknown raw value → ignored', mapped[7] === null);
ok('the plugin asks for every hormone type', ['ovulation_test', 'progesterone_test', 'pregnancy_test', 'basal_temp', 'skin_temp'].every(t => HM.HEALTH_TYPES.includes(t)));
const swift = readFileSync(new URL('../ios/App/App/HealthPlugin.swift', import.meta.url), 'utf8');
ok('native: ovulation, progesterone (guarded to iOS 15.4) and pregnancy test types, and basal temperature', /ovulationTestResult/.test(swift) && /#available\(iOS 15\.4, \*\) \{ return HKObjectType\.categoryType\(forIdentifier: \.progesteroneTestResult\)/.test(swift) && /pregnancyTestResult/.test(swift) && /basalBodyTemperature/.test(swift));
ok('Info.plist explains the new reads', /ovulation, progesterone and pregnancy test results/.test(readFileSync(new URL('../ios/App/App/Info.plist', import.meta.url), 'utf8')));

/* ---------- Manual strips, marks and the window ---------- */
let h = HM.merge(HM.blank(), mapped);
ok('typed strip saved', HM.addStrip(h, { date: '2026-11-15', kind: 'lh', result: 'negative' }).ok && !HM.addStrip(h, { date: 'x', kind: 'lh', result: 'positive' }).ok);
h = HM.addStrip(h, { date: '2026-11-12', kind: 'lh', result: 'positive' }).store;
ok('a typed result wins over Apple Health for the same day', h.strips.find(x => x.date === '2026-11-12' && x.kind === 'lh').result === 'positive');
h = HM.merge(h, [{ date: '2026-11-12', kind: 'lh', result: 'negative', source: 'health' }]);
ok('…and a later Health read does not overwrite it', h.strips.find(x => x.date === '2026-11-12').source === 'typed');
const mk = HM.marks(h);
ok('calendar: positive LH days marked', mk['2026-11-14']?.lh === 'positive' && mk['2026-11-12']?.lh === 'positive');
// 25 Dec 2026 (Twin brief 07): this used to expect `pdgRise === 'strip'` ("progesterone rise confirmed") and a window
// "confirmed by the PdG strip". A home strip cannot confirm a hormone rise or ovulation, so the safer outcome is asserted:
// the strip is a logged observation, nothing is called confirmed, and a logged LH result gives no window until she chooses it.
ok('calendar: the positive PdG strip is shown as logged, never as a confirmed rise', mk['2026-11-21']?.pdg === 'positive' && !('pdgRise' in mk['2026-11-21']) && !/confirm/i.test(HM.markWords(mk['2026-11-21']).join(' ')));
ok('logging alone gives no window: she has not chosen to see the estimate', HM.likelyWindow(h, '2026-11-25') === null && !HM.windowAllowed(h));
h = HM.setWindowConsent(h, true, '2026-11-20T08:00:00Z');
const w = HM.likelyWindow(h, '2026-11-25');
ok('with her choice, the likely window is 14–16 Nov from the latest positive LH, and nothing is "confirmed"', w.from === '2026-11-14' && w.to === '2026-11-16' && !('confirmed' in w) && !/confirm|progesterone|temperature/i.test(w.text), w);
ok('taking the choice back removes the window again', HM.likelyWindow(HM.setWindowConsent(h, false), '2026-11-25') === null);
ok('…says it is an estimate and not contraception', /not contraception/.test(w.text));
// 23 Dec 2026 (research R3): the standing line now also says the window is not for timing a pregnancy.
ok('…and not for timing a pregnancy, every time the window is shown', /Not for timing a pregnancy either/.test(w.text) && /estimate/i.test(w.text));
ok('cycle-page LH entries count too (one calendar)', HM.marks(HM.blank(), { '2026-10-03': 'positive' })['2026-10-03']?.lh === 'positive');
// Temperature rise
const temps = [];
for (let i = 0; i < 6; i++) temps.push({ date: HM.addDays('2026-09-04', i), kind: 'bbt', value: 36.3 });
for (let i = 0; i < 4; i++) temps.push({ date: HM.addDays('2026-09-12', i), kind: 'bbt', value: 36.65 });
const ht = HM.merge({ strips: [{ date: '2026-09-10', kind: 'lh', result: 'positive', source: 'typed' }] }, temps);
// 25 Dec 2026 (Twin brief 07): was `pdgRise === 'temperature'`. Warmer mornings are an observation, not a progesterone rise.
ok('calendar: warmer mornings after a positive LH are marked as an observation only', HM.marks(ht)['2026-09-12']?.tempHigher === true && !('pdgRise' in HM.marks(ht)['2026-09-12']) && !/progesterone|confirm/i.test(HM.MARK_WORDS.tempHigher));
ok('no positive LH: no window (nothing guessed from dates)', HM.likelyWindow(HM.merge(HM.blank(), temps), '2026-09-20') === null);
const preg = HM.merge(h, [{ date: '2026-11-28', kind: 'pregnancy', result: 'positive' }]); // h carries her window choice here, so the pause is what removes the window
ok('a positive pregnancy test pauses the window and phase information', HM.phasePaused(preg, '2026-12-01') && HM.likelyWindow(preg, '2026-11-29') === null);

/* ---------- Lab hormones: phase-dependent ranges, no plan change ---------- */
const prog = B.readResult({ id: 'progesterone', value: 30, unit: 'nmol/L', labLow: 16, labHigh: 60, phase: 'luteal', cycleDay: 21 });
ok('female sex hormone keeps its cycle phase and day', prog.entry.phase === 'luteal' && prog.entry.cycleDay === 21);
ok('…and is read against the lab\'s range for that phase', B.assess(prog.entry, 'female').level === 'within');
const fol = B.readResult({ id: 'progesterone', value: 30, unit: 'nmol/L', labLow: 0.2, labHigh: 2.8, phase: 'follicular' });
ok('the same value against a follicular-phase lab range is above it', B.assess(fol.entry, 'female').where === 'above');
const noRange = B.readResult({ id: 'e2', value: 300, unit: 'pmol/L' });
ok('no lab range: never one range for all phases (no typical range for women)', B.rangeFor(noRange.entry, 'female').source === 'none' && B.assess(noRange.entry, 'female').level === 'none');
ok('cortisol keeps the time of the test', B.readResult({ id: 'cortisol', value: 400, unit: 'nmol/L', time: 'morning' }).entry.time === 'morning');
// 23 Dec 2026 (female brief, Layer 2): the notes no longer tell her WHEN to test (a timing line is shown only for a test her clinician
// requested, js/bloods-tests.js). They now say what limits the reading, and that one cortisol value does not measure stress.
ok('cortisol and prolactin carry a note on what limits the reading, with no timing instruction', /time of the sample/.test(B.marker('cortisol').when) && /does not measure stress/.test(B.marker('cortisol').when) && /stress, sleep/.test(B.marker('prolactin').when) && !/test (in|at|around)|8 to 9|usually around/i.test(B.marker('cortisol').when + B.marker('prolactin').when));
ok('all the asked-for hormones are markers, total testosterone kept', ['progesterone', 'cortisol', 'prolactin', 'e2', 'lh', 'fsh', 'amh', 'shbg', 'dheas', 'ftesto', 'insulin', 'testo'].every(id => B.marker(id)?.hormone));
const S = { profile: { sex: 'female' }, longevity: { bloods: [fol.entry, { ...B.readResult({ id: 'amh', value: 2, unit: 'pmol/L', labLow: 5, labHigh: 40 }).entry }, { ...B.readResult({ id: 'cortisol', value: 900, unit: 'nmol/L', labLow: 140, labHigh: 500, time: 'morning' }).entry }] } };
ok('hormones out of range: no plan change', BP.update(S) === null && !Object.keys(S.bloodPlan?.changes || {}).length);
ok('…only "Talk to your doctor about this result."', S.longevity.bloods.every(e2 => B.assess(e2, 'female').text.endsWith('Talk to your doctor about this result.')));

/* ---------- Your patterns ---------- */
const starts = ['2026-06-01', '2026-06-29', '2026-07-27', '2026-08-24', '2026-09-21'];
const hrv = {}, rhr = {}, cr = {};
for (const s0 of starts.slice(0, -1)) for (let i = 0; i < 28; i++) { const d = HM.addDays(s0, i), pre = i >= 23; hrv[d] = pre ? 40 : 50; rhr[d] = 60; if (pre && i % 2) cr[d] = true; }
const ps = HM.patterns(starts, { hrv, rhr }, { cravings: cr });
ok('patterns: "your HRV dips and cravings rise in the 5 days before your period"', ps[0].text === 'Your HRV dips and cravings rise in the 5 days before your period.', ps.map(p => p.text));
ok('patterns: a steady signal (resting HR) gives no pattern', !ps.some(p => p.key === 'rhr'));
ok('patterns: fewer than 3 cycles → nothing', !HM.patterns(starts.slice(0, 3), { hrv }, {}).length);

/* ---------- Guards ---------- */
ok('never-estimate guard catches level claims', ['Your progesterone is probably low this week.', 'Oestrogen levels are rising.', 'High cortisol tonight', 'your hormones are likely dropping'].every(HM.levelClaim));
ok('…and passes plain observations', !HM.levelClaim('Your HRV is lower in the 5 days before your period.') && !HM.levelClaim(ps[0].text));
ok('every pattern text passes the guard', ps.every(p => !HM.levelClaim(p.text)));
const src = ['../js/hormones.js', '../js/hormones-ui.js'].map(f => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
ok('no function estimates a hormone level', !/export (async )?function (estimate|predict|guess)\w*(Level|Hormone)/i.test(src));
ok('no-contraception guard catches the wrong wording', ['Safe days this week', 'Use this to avoid pregnancy', 'your fertile days', 'best day to conceive', 'plan your pregnancy'].every(HM.contraceptionClaim));
const ui = [w.text, HM.NOT_CONTRACEPTION, HM.FERTILITY_LINE, HM.WINDOW_ASK, HM.WINDOW_ASK_SUB, ...ps.map(p => p.text), ...src.match(/'[^'\n]{12,}'|`[^`\n]{12,}`/g)];
ok('no screen text offers safe days or pregnancy planning or prevention', ui.every(t => !HM.contraceptionClaim(t)), ui.filter(HM.contraceptionClaim));
ok('fertility questions: "talk to your doctor"', /talk to your doctor/.test(HM.FERTILITY_LINE));

console.log(fails ? `hormones: ${fails} of ${n} FAILED` : `hormones: all ${n} pass`);
process.exit(fails ? 1 : 0);
