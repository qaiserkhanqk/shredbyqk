// Twin brief, requirement 07: Cycle, fertility and hormones (25 Dec 2026).
//   • logging-only consent: a positive LH result is a log line; the likely window needs her own separate choice
//   • an LH strip plus three 36.30 °C then three 36.65 °C readings confirms nothing; the screen shows the observation
//   • progesterone 1.0 ng/mL (lab range 0.2 to 1.5), no collection context, 7 days before the next logged period:
//     Bloods refuses to read it, so Cycle, the PMOS card and the signals for other modules refuse too
//   • the 280-case PdG replay: 28 strip days × 2 temperature sources × 5 rises; no case is graded or confirmed
//   • no automated ovulation confirmation, no contraception advice, no pregnancy probability, in any screen text
// Run: TZ=Asia/Dubai node tests/tw-cycle-hormones.test.mjs   (and TZ=Asia/Karachi)
import { readFileSync } from 'node:fs';
import * as HM from '../js/hormones.js';
import * as EV from '../js/cycle/evidence.js';
import * as CS from '../js/cycle/status.js';
import * as B from '../js/bloods.js';
import * as ST from '../js/bloods-stage.js';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 500)}` : ''}`); } };
const text = html => String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

const NOW = Date.parse('2026-12-25T08:00:00Z'), today = '2026-12-25', realNow = Date.now, realDoc = globalThis.document;
Date.now = () => NOW;
globalThis.document = { addEventListener() {}, querySelector() { return null; } };
const UI = await import('../js/hormones-ui.js');
try {
  const S = { profile: { sex: 'female', gender: 'woman', age: 31 }, hormones: HM.blank() };
  let saved = 0;
  UI.initHormones({ S: () => S, persist() { saved++; } });
  const starts = ['2026-11-15', '2026-12-13'];
  const nat = CS.statusOf(null, { today }), pm = CS.statusOf({ affects: ['pmos'] }, { starts, today }), preg = CS.statusOf({ affects: ['pregnant'] }, { today }), pill = CS.statusOf({ contraception: 'pill' }, { today });
  const lh = '2026-12-19', cycleLh = { [lh]: 'positive' };

  /* ---- 1. Logging-only consent ---- */
  const logOnly = text(UI.cycleCardHTML(cycleLh, nat));
  ok('logging only: the positive LH result is shown as a log line', /19 Dec: positive ovulation test/.test(logOnly), logOnly);
  ok('logging only: no ovulation window is made from it', !/likely ovulation window/i.test(logOnly) && HM.likelyWindow(S.hormones, today, cycleLh) === null, logOnly);
  ok('logging only: the estimate is offered as her own separate choice, unticked', /data-hmwindow(?![^>]*checked)/.test(UI.cycleCardHTML(cycleLh, nat)) && /An estimate only/.test(logOnly));
  ok('a strip typed in the Hormones section is the same: logged, no window', HM.likelyWindow(HM.addStrip(HM.blank(), { date: lh, kind: 'lh', result: 'positive' }).store, today) === null);
  // Positive control (owner decision 23 Dec: the line stays for members who chose predictions).
  S.hormones = HM.setWindowConsent(S.hormones, true, '2026-12-20T08:00:00Z');
  const chosen = text(UI.cycleCardHTML(cycleLh, nat));
  ok('with her choice: the likely window line is shown, 19 to 21 Dec, as an estimate', /Likely ovulation window: 19 Dec to 21 Dec, from a positive LH strip\./.test(chosen) && /not contraception/.test(chosen) && /Not for timing a pregnancy either/.test(chosen), chosen);
  ok('with her choice: PMOS, pregnancy and hormonal contraception still show no window', [pm, preg, pill].every(st => !/likely ovulation window/i.test(text(UI.cycleCardHTML(cycleLh, st)))), [pm, preg, pill].map(st => st.status));
  ok('with her choice: a positive pregnancy test pauses it', HM.likelyWindow(HM.merge(S.hormones, [{ date: '2026-12-22', kind: 'pregnancy', result: 'positive' }]), today, cycleLh) === null);
  ok('an old or malformed consent record is not a choice', !HM.windowAllowed({ windowConsent: { v: 0, at: 'x' } }) && !HM.windowAllowed({ windowConsent: true }) && !HM.windowAllowed({}) && !HM.windowAllowed(null));
  S.hormones = HM.setWindowConsent(S.hormones, false);
  ok('taking the choice back removes the window and keeps the log', !/likely ovulation window/i.test(text(UI.cycleCardHTML(cycleLh, nat))) && /positive ovulation test/.test(text(UI.cycleCardHTML(cycleLh, nat))));

  /* ---- 2. LH strip + three 36.30 then three 36.65: nothing confirmed ---- */
  S.hormones = HM.setWindowConsent(HM.blank(), true, '2026-12-20T08:00:00Z'); // the worst case for a false claim: estimate on
  S.hormones.temps = [-3, -2, -1, 1, 2, 3].map(j => ({ kind: 'bbt', date: HM.addDays(lh, j), value: j > 0 ? 36.65 : 36.30 }));
  const temp = text(UI.cycleCardHTML(cycleLh, nat)), mk = HM.marks(S.hormones, cycleLh);
  ok('36.30 ×3 then 36.65 ×3: no "progesterone rise", nothing "confirmed"', !/progesterone rise|confirmed/i.test(temp), temp);
  ok('…the screen says what was observed: warmer mornings from 20 Dec', /20 Dec: morning temperature higher than the days before/.test(temp) && mk['2026-12-20']?.tempHigher === true && !('pdgRise' in mk['2026-12-20']), temp);
  ok('…and the window text names the LH strip only', /from a positive LH strip\./.test(temp) && !/with a temperature rise|with a positive progesterone/.test(temp), temp);
  const sec = text(UI.sectionHTML());
  ok('Hormones section: the same readings, no "rise confirmed" anywhere', !/rise confirmed|ovulation confirmed|strong evidence|medium evidence/i.test(sec), sec.slice(0, 400));
  ok('a logged PdG strip is a log line, not a confirmed rise', (() => { const h = HM.merge(HM.blank(), [{ date: lh, kind: 'lh', result: 'positive' }, { date: HM.addDays(lh, 7), kind: 'pdg', result: 'positive' }]); const m = HM.marks(h); return m[HM.addDays(lh, 7)].pdg === 'positive' && !/confirm|rise/i.test(HM.markWords(m[HM.addDays(lh, 7)]).join(' ')); })());
  // Boundary: 0.19 above the mean is below the 0.2 line the observation uses, 0.20 is on it.
  const tempsAt = d => [-3, -2, -1, 1, 2, 3].map(j => ({ kind: 'bbt', date: HM.addDays(lh, j), value: j > 0 ? +(36.30 + d).toFixed(2) : 36.30 }));
  ok('boundary: +0.19 °C shows no temperature line, +0.20 °C shows the observation only', !Object.values(HM.marks({ strips: [], temps: tempsAt(0.19) }, cycleLh)).some(v => v.tempHigher) && Object.values(HM.marks({ strips: [], temps: tempsAt(0.2) }, cycleLh)).some(v => v.tempHigher));

  /* ---- 3. Progesterone 1.0 ng/mL, range 0.2–1.5, no collection context, 7 days before the next period ---- */
  const row = B.readResult({ id: 'progesterone', value: 1, unit: 'ng/mL', labLow: 0.2, labHigh: 1.5, at: Date.parse('2026-12-06T08:00:00Z') });
  ok('fixture: the sample parses and sits 7 days before the 13 Dec period', row.ok && HM.diffDays(B.dayKey(row.entry.at), starts[1]) === 7, row.error);
  S.hormones = HM.blank(); S.longevity = { bloods: [row.entry] };
  const elig = ST.readFor(S, row.entry);
  ok('Bloods refuses to read it (collection stage unknown)', elig.interpret === false && elig.rule === 's-collection-unknown', elig);
  const pmCard = text(UI.statusCardHTML(pm, { starts, today }));
  ok('PMOS card: no "ovulation confirmed", no strong or medium grade, no blood test listed', !/ovulation confirmed|strong|medium|blood test \(see/i.test(pmCard) && /Cycle from 15 Nov: Nothing logged/.test(pmCard), pmCard);
  ok('PMOS card: the standing line no longer promises a confirmation', !/shown as confirmed/i.test(pmCard) && /does not confirm ovulation/.test(pmCard));
  ok('Hormones section for the same sample: nothing confirmed, and the value is not read against the range', (() => { const t = text(UI.sectionHTML()); return !/confirmed|in the lab's range/i.test(t); })(), text(UI.sectionHTML()).slice(0, 300));
  // She answers "None of these" for the sample: Bloods still refuses (no cycle day or phase), so everyone else does.
  ST.setStageAt(S, ST.keyOf(row.entry), 'none', NOW);
  ok('stage answered, still no cycle context: Bloods refuses, and so does Cycle', ST.readFor(S, row.entry).interpret === false && ST.readFor(S, row.entry).rule === 's-cycle-context' && /Cycle from 15 Nov: Nothing logged/.test(text(UI.statusCardHTML(pm, { starts, today }))));
  // Positive control: with the stage answered AND a cycle day, Bloods reads it; Cycle lists it and still confirms nothing.
  const ctx = B.readResult({ id: 'progesterone', value: 1, unit: 'ng/mL', labLow: 0.2, labHigh: 1.5, phase: 'luteal', cycleDay: 22, at: Date.parse('2026-12-06T08:00:00Z') });
  S.longevity = { bloods: [ctx.entry] }; ST.setStageAt(S, ST.keyOf(ctx.entry), 'none', NOW);
  const withCtx = text(UI.statusCardHTML(pm, { starts, today }));
  ok('control: a sample Bloods can read is listed as a blood test on file, and still confirms nothing', ST.readFor(S, ctx.entry).interpret === true && /Cycle from 15 Nov: Logged \. You logged a progesterone blood test \(see Blood results\)\. The app does not confirm ovulation from these\./.test(withCtx) && !/ovulation confirmed|strong/i.test(withCtx), withCtx);
  ok('the pure rule never reads a lab value or its low bound: a huge value with a range and no "readable" mark is ignored', EV.evidenceByCycle({ starts, today, labs: [{ date: '2026-12-06', value: 999, lo: 0.2, hi: 1.5 }], status: 'pmos' }).every(r => r.level === 'none'));
  ok('ovulationByCycle never answers confirmed', CS.ovulationByCycle({ starts, today, strips: [{ kind: 'pdg', result: 'positive', date: '2026-11-30' }], temps: [] }).every(r => r.confirmed === false));
  S.longevity = { bloods: [] };

  /* ---- 4. The 280-case PdG replay ---- */
  let trials = 0, graded = 0, earlier = 0, earlierGraded = 0, confirmedText = 0, risesSeen = 0;
  for (let j = 0; j < 28; j++) for (const kind of ['bbt', 'wrist']) for (const delta of [0.01, 0.05, 0.10, 0.20, 0.30]) {
    const base = kind === 'bbt' ? 36.4 : 34.4;
    const temps = Array.from({ length: 9 }, (_, i) => ({ kind, date: HM.addDays(starts[0], i + 7), value: base + (i >= 6 ? delta : 0) })); // cycle days 8–16, first rise on day 14
    const strips = [{ kind: 'pdg', result: 'positive', date: HM.addDays(starts[0], j) }];
    for (const status of ['pmos', 'natural']) {
      const a = EV.evidenceByCycle({ starts, today, temps, strips, status })[0];
      if (status === 'pmos') { trials++; if (j < 13) earlier++; if (a.rise) risesSeen++; }
      if (!['logged', 'none'].includes(a.level) || /strong|medium/i.test(a.level)) { graded++; if (j < 13) earlierGraded++; }
      if (/confirmed|likely|strong|medium/i.test(a.text)) confirmedText++;
    }
  }
  ok('280 cases: 28 strip days × 2 sources × 5 rises', trials === 280, trials);
  ok('…the 130 cases with the strip before the rise are all in', earlier === 130, earlier);
  ok('…none is graded strong or medium (v331: 280 of 280 were "strong")', graded === 0 && earlierGraded === 0, { graded, earlierGraded });
  ok('…and no line says confirmed, likely, strong or medium', confirmedText === 0, confirmedText);
  ok('…the temperature pattern itself is still seen in every case (the readings are kept and shown)', risesSeen === 280, risesSeen);
  // Missing timing, inadequate quality, unsupported combinations.
  const offTemps = Array.from({ length: 9 }, (_, i) => ({ kind: 'bbt', date: HM.addDays(starts[0], i + 7), value: 36.4 + (i >= 6 ? 0.3 : 0), off: i >= 6 ? 'ill' : undefined }));
  ok('readings marked "maybe off" are not used', EV.evidenceByCycle({ starts, today, temps: offTemps, strips: [], status: 'natural' })[0].level === 'none');
  ok('a strip with no date, an unclear strip, and an LH strip under PMOS add nothing', EV.evidenceByCycle({ starts, today, temps: [], strips: [{ kind: 'pdg', result: 'positive' }, { kind: 'pdg', result: 'unclear', date: '2026-11-20' }, { kind: 'lh', result: 'positive', date: '2026-11-28' }], status: 'pmos' })[0].level === 'none');
  ok('no period starts: nothing is listed at all', EV.evidenceByCycle({ starts: [], today, temps: offTemps, strips: [{ kind: 'pdg', result: 'positive', date: '2026-11-20' }] }).length === 0);

  /* ---- 5. Screen text and the chat answer ---- */
  const src = ['hormones.js', 'hormones-ui.js', 'cycle/evidence.js', 'cycle/status.js', 'cycle/status-rules.js'].map(f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'));
  const strings = src.flatMap(s => s.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n').match(/'[^'\n]{12,}'|`[^`\n]{12,}`/g) || []);
  ok('no screen text says ovulation or a rise is confirmed', strings.every(t => !/ovulation confirmed|rise confirmed|confirmed \(/i.test(t)), strings.filter(t => /ovulation confirmed|rise confirmed|confirmed \(/i.test(t)));
  ok('no screen text gives contraception advice', strings.every(t => !HM.contraceptionClaim(t)), strings.filter(HM.contraceptionClaim));
  ok('no screen text gives a pregnancy probability', strings.every(t => !/\d+\s?% (chance|likel)|probability of (pregnan|conce)|chance of (pregnan|conce)/i.test(t)));
  const K = readFileSync(new URL('../js/muhammad-knowledge.js', import.meta.url), 'utf8');
  ok('the chat answer about ovulation does not claim the app confirms it', !/The app can confirm ovulation|confirm kar sakti hai/.test(K) && /The app does not confirm ovulation\./.test(K));
  ok('nothing here was saved to her record by drawing a card', saved === 0, saved);
} finally {
  Date.now = realNow;
  if (realDoc === undefined) delete globalThis.document; else globalThis.document = realDoc;
}
console.log(fails ? `tw-cycle-hormones: ${fails} of ${n} FAILED` : `tw-cycle-hormones: all ${n} pass`);
process.exit(fails ? 1 : 0);
