// Ovulation evidence ladder (js/cycle/evidence.js): strong / medium / weak / none per cycle, LH-unreliable detection,
// the manual basal-temperature "3 over 6" rule with "maybe off" readings left out, the coverline chart, the opt-in
// morning reminder, and the honest no-evidence state. Run: node tests/cycle-evidence.test.mjs
import * as EV from '../js/cycle/evidence.js';
import { contraceptionClaim, levelClaim } from '../js/hormones.js';
import { diagnosisClaim } from '../js/cycle/status.js';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 300)}` : ''}`); } else console.log(`ok   ${name}`); };
const add = (k, d) => new Date(Date.parse(k + 'T12:00Z') + d * 864e5).toISOString().slice(0, 10);
const T = '2026-12-10';
/** Typed basal temperatures: `low` for days 0..lowDays-1 after `from`, then `high`. */
const temps = (from, lowDays, highDays, { low = 36.3, high = 36.65, kind = 'bbt', off = {} } = {}) => Array.from({ length: lowDays + highDays }, (_, i) => ({ date: add(from, i), kind, value: (i < lowDays ? low + (i % 3) * 0.03 : high), source: 'typed', ...(off[i] ? { off: off[i] } : {}) }));

/* ---------- Manual BBT "3 over 6" ---------- */
{
  const ts = temps('2026-11-01', 12, 4);
  const r = EV.threeOverSix(ts, '2026-11-01', '2026-11-29');
  ok('3 over 6: three readings above the highest of the 6 before', r && r.date === '2026-11-13' && r.kind === 'bbt' && r.highs.length === 3, r);
  ok('coverline is the highest of those 6 (36.36)', r.coverline === 36.36);
  ok('only 2 high days: no rise', EV.threeOverSix(temps('2026-11-01', 12, 2), '2026-11-01', '2026-11-29') === null);
  ok('a gap in the 3 high days: no rise', EV.threeOverSix(temps('2026-11-01', 12, 4).filter(t => t.date !== '2026-11-14'), '2026-11-01', '2026-11-29') === null);
  const offOne = temps('2026-11-01', 12, 4, { off: { 13: 'alcohol' } });
  ok('a high reading marked "maybe off" (alcohol) is left out, so no rise', EV.threeOverSix(offOne, '2026-11-01', '2026-11-29') === null);
  const spike = temps('2026-11-01', 12, 4); spike[8] = { ...spike[8], value: 37.2, off: 'ill' };
  ok('a feverish low-phase reading marked "unwell" does not raise the coverline', EV.threeOverSix(spike, '2026-11-01', '2026-11-29')?.coverline === 36.36);
  ok('wrist temperature (a watch) works the same way when there is no basal reading', EV.threeOverSix(temps('2026-11-01', 12, 4, { kind: 'wrist', low: 34.5, high: 34.9 }), '2026-11-01', '2026-11-29')?.kind === 'wrist');
  const svg = EV.chartSVG(offOne, '2026-11-01', '2026-11-29');
  ok('chart: an SVG with the readings, "maybe off" drawn hollow', /<svg/.test(svg) && /bbt-off/.test(svg));
  ok('chart: coverline drawn when there is a rise', /bbt-cover/.test(EV.chartSVG(ts, '2026-11-01', '2026-11-29')) && /coverline 36.36/.test(EV.chartSVG(ts, '2026-11-01', '2026-11-29')));
}

/* ---------- The ladder ---------- */
{
  const starts = ['2026-07-01', '2026-07-29', '2026-08-26', '2026-09-23', '2026-10-21', '2026-11-18'];
  const strips = [
    { date: '2026-07-14', kind: 'lh', result: 'positive' }, // cycle 1: LH only → weak
    { date: '2026-08-18', kind: 'pdg', result: 'positive' }, // cycle 2: PdG only → medium
    { date: '2026-10-08', kind: 'pdg', result: 'positive' }, // cycle 4: rise + PdG → strong
  ];
  const ts = [...temps('2026-09-23', 13, 4), ...temps('2026-08-26', 13, 4).map(t => ({ ...t })), ...temps('2026-09-23', 0, 0)];
  // cycle 3 (26 Aug): rise only → medium; cycle 4 (23 Sep): rise + PdG → strong
  const labs = [{ date: '2026-11-11', value: 35, lo: 16, hi: 60 }]; // cycle 5 (21 Oct → 18 Nov): 7 days before → strong
  const rows = EV.evidenceByCycle({ starts, strips, temps: ts, labs, status: 'natural', today: T });
  const lv = Object.fromEntries(rows.map(r => [r.start, r.level]));
  // 25 Dec 2026 (Twin brief 07): these seven used to expect weak / medium / strong and "Ovulation confirmed". The app no
  // longer grades or confirms ovulation (a strip on any day plus a temperature pattern gave "strong" in 280 of 280
  // synthetic cases; a lab value at the lab's low bound gave "strong" with no collection context). The safer outcome is
  // asserted instead: each cycle lists what was logged, at one level, and says it confirms nothing.
  const row = k => rows.find(r => r.start === k);
  ok('LH positive only → logged, and the line says it confirms nothing', lv['2026-07-01'] === 'logged' && row('2026-07-01').by.join() === 'lh' && /does not confirm ovulation/.test(rows[0].text), rows[0]);
  ok('PdG positive only → logged', lv['2026-07-29'] === 'logged' && row('2026-07-29').by.join() === 'pdg');
  ok('temperature pattern only → logged', lv['2026-08-26'] === 'logged' && row('2026-08-26').by.join() === 'temperature');
  ok('temperature pattern + PdG → still only logged, never strong', lv['2026-09-23'] === 'logged' && row('2026-09-23').by.join() === 'temperature,pdg');
  ok('a lab progesterone value with a range but no "Bloods can read it" mark is not used at all', lv['2026-10-21'] === 'none' && !row('2026-10-21').by.includes('lab'));
  ok('…and one Bloods can read is listed as a blood test on file, with no reading of its value', (() => { const r = EV.evidenceByCycle({ starts, strips, temps: ts, labs: [{ date: '2026-11-11', readable: true }], status: 'natural', today: T }).find(x => x.start === '2026-10-21'); return r.level === 'logged' && r.by.join() === 'lab' && /see Blood results/.test(r.text) && !/\d/.test(r.text); })());
  ok('nothing but bleeds → none, with the honest line', lv['2026-11-18'] === 'none' && rows.at(-1).text === EV.NONE_TEXT && /does not confirm ovulation/.test(EV.NONE_TEXT));
  ok('no row and no level name ever says confirmed, strong, medium or likely', rows.every(r => !/confirmed|strong|medium|likely/i.test(r.text + r.level)) && Object.keys(EV.LEVELS).join() === 'logged,none');
  ok('…and the record-keeping option is offered without a promise', /basal thermometer/.test(EV.CHEAPEST) && /PdG/.test(EV.CHEAPEST) && !/confirm/i.test(EV.CHEAPEST));
  ok('a lab test 2 days before the period does not count', EV.evidenceByCycle({ starts: ['2026-10-21', '2026-11-18'], labs: [{ date: '2026-11-16', value: 35, lo: 16 }], today: T })[0].level === 'none');
  ok('a lab result below the lab\'s range does not count', EV.evidenceByCycle({ starts: ['2026-10-21', '2026-11-18'], labs: [{ date: '2026-11-11', value: 5, lo: 16 }], today: T })[0].level === 'none');
  ok('PMOS: an LH positive alone gives no evidence (not weak)', EV.evidenceByCycle({ starts, strips, temps: ts, status: 'pmos', today: T })[0].level === 'none');
  ok('LH unreliable: an LH positive alone gives no evidence', EV.evidenceByCycle({ starts, strips, temps: ts, lhReliable: false, today: T })[0].level === 'none');
}

/* ---------- LH unreliable ---------- */
{
  ok('3 positives not in a row in one cycle → odd', EV.lhOddInCycle(['2026-11-05', '2026-11-08', '2026-11-12']));
  ok('positives spread over more than 5 days → odd', EV.lhOddInCycle(['2026-11-05', '2026-11-11']));
  ok('2 or 3 positives on days in a row (a normal surge) → fine', !EV.lhOddInCycle(['2026-11-12', '2026-11-13']) && !EV.lhOddInCycle(['2026-11-12', '2026-11-13', '2026-11-14']));
  const strips = ['2026-11-22', '2026-11-25', '2026-11-30'].map(date => ({ date, kind: 'lh', result: 'positive' }));
  const u = EV.lhUnreliable({ starts: ['2026-11-18'], strips, today: T });
  ok('detected in the cycle where it happened', u?.start === '2026-11-18', u);
  ok('the same positives split across two cycles are not flagged', EV.lhUnreliable({ starts: ['2026-11-01', '2026-11-24'], strips: strips.slice(0, 2), today: T }) === null);
  ok('the one line, no cause named', EV.lhLine(false) === 'Your strips showed several positives this cycle. Strips can be less reliable for some women, so we\'re using temperature and progesterone instead.');
  ok('with irregular cycles: "Talk to your doctor." added', EV.lhLine(true).endsWith('Talk to your doctor.'));
  ok('never mentions PMOS or PCOS', !/PMOS|PCOS|polycystic/i.test(EV.lhLine(true) + EV.LH_UNRELIABLE_TEXT));
}

/* ---------- Morning reminder (opt-in) ---------- */
{
  const now = new Date('2026-12-10T05:00:00').getTime();
  ok('off by default: no reminders', EV.bbtReminders({ now }).length === 0);
  const r = EV.bbtReminders({ on: true, now });
  ok('on: the next 7 mornings at 06:30, future only', r.length === 7 && r.every(x => x.at > now && new Date(x.at).getHours() === 6 && new Date(x.at).getMinutes() === 30));
}

/* ---------- Wording ---------- */
{
  const all = [EV.NONE_TEXT, EV.CHEAPEST, EV.LH_UNRELIABLE_TEXT, EV.lhLine(true), ...Object.values(EV.OFF_REASONS),
    ...EV.evidenceByCycle({ starts: ['2026-09-23', '2026-10-21', '2026-11-18'], strips: [{ date: '2026-10-08', kind: 'pdg', result: 'positive' }, { date: '2026-11-01', kind: 'lh', result: 'positive' }], temps: temps('2026-09-23', 13, 4), today: T }).map(r => r.text)];
  ok('no diagnosis, no contraception, no hormone level claims', all.every(t => !diagnosisClaim(t) && !contraceptionClaim(t) && !levelClaim(t)), all.filter(t => diagnosisClaim(t) || contraceptionClaim(t) || levelClaim(t)));
}

console.log(fails ? `cycle-evidence: ${fails} of ${n} FAILED` : `cycle-evidence: all ${n} pass`);
process.exit(fails ? 1 : 0);
