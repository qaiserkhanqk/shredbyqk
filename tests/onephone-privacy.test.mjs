// One-phone brief §4 (QK, 22 Dec 2026): lab reports, DNA, mood, cycle information and video stay out of analytics,
// debug logs and leaderboards; sensitive sharing is off until the person turns it on, and switching it off is honoured.
// One state carries a marked value in each sensitive place; every payload that can leave the phone is searched for them.
//   node tests/onephone-privacy.test.mjs
import fs from 'node:fs';
import * as U from '../js/usage.js';
import * as LB from '../js/leaderboard.js';
import * as BP from '../js/bloodsplan.js';
import * as B from '../js/bloods.js';
import * as D from '../js/studio-health-data.js';
import * as R from '../js/bloodreport.js';

let pass = 0, fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else { fail++; console.log('FAIL', n, info === '' ? '' : JSON.stringify(info).slice(0, 500)); } };
const now = new Date('2026-12-22T10:00:00+04:00').getTime(), DAY = 864e5, MARK = 'SENTINEL-4242';
const SENS = new RegExp(`${MARK}|7\\.777|rs4242|ferritin|hba1c|potassium`, 'i');
const state = () => ({
  ownerUid: 'u1', prefs: { shareUsage: true, shareUsageAt: now - 30 * DAY }, profile: { name: 'Test Patient Alpha', sex: 'female', age: 34 },
  longevity: { bloods: [{ ...B.readResult({ id: 'k', value: '7.777', unit: 'mmol/L', at: now - 2 * DAY }).entry, via: 'report', src: { line: `Potassium 7.777 ${MARK}` } }, { ...B.readResult({ id: 'hba1c', value: '5.4', unit: '%', at: now - 2 * DAY, labLow: '4', labHigh: '5.6' }).entry, via: 'typed' }],
    otherRows: [{ line: `Widal ${MARK}`, date: '2026-12-20' }], importDraft: { v: 1, id: 'imp-x', collections: [{ date: '2026-12-20', rows: [{ id: 'k', line: MARK, value: '7.777', unit: 'mmol/L', ok: false, uncertain: [] }] }], other: [] },
    genes: { file: MARK, variants: [{ rs: 'rs4242', genotype: MARK }] }, specialist: { reports: [{ kind: 'methylation', note: MARK }] }, tests: [{ id: 'vo2max', value: 49.9, at: now - DAY }] },
  brainCheck: { mood: [{ at: now - DAY, score: 3, note: MARK }] }, moods: [{ at: now - DAY, mood: 2, note: MARK }], mood: { log: [{ at: now - DAY, note: MARK }] },
  cycle: { consent: true, starts: [now - 9 * DAY], symptoms: [{ at: now - DAY, note: MARK }] }, cycleLog: [{ at: now - DAY, note: MARK }],
  clips: [{ at: now - DAY, name: `${MARK}.mp4` }], videos: [{ at: now - DAY, url: `blob:${MARK}` }], formChecks: [{ at: now - DAY, video: MARK }],
  health: { data: { vo2: [{ v: 45.2, at: now - DAY }] } }, measure: {}, history: [], days: {},
});

/* ---- 1. Usage counts: only fixed event names and numbers ever leave the phone ---- */
{
  const S = state(); U.setSharing(S, true, now - 30 * DAY, { uid: 'u1' });
  for (const k of U.KINDS) for (let d = 1; d <= 5; d++) U.track(S, k, { now: now - d * DAY, uid: 'u1' });
  for (const m of U.MILESTONES) U.milestone(S, m, now - 3 * DAY);
  const rows = U.uploadRows(S, { uid: 'u1', now }), ms = U.milestoneRows(S, { uid: 'u1' }), all = JSON.stringify([rows, ms, U.summary(S, { now })]);
  check('usage: rows exist to check', rows.length > 5, rows.length);
  check('usage: no lab, DNA, mood, cycle or video content in any row', !SENS.test(all), (all.match(SENS) || [''])[0]);
  check('usage: a row holds only id, account, period, day, kind, count, version', rows.every(r => Object.keys(r).sort().join() === 'client_id,count,day,epoch,id,kind,v'), Object.keys(rows[0] || {}));
  const names = [...U.KINDS, ...U.MILESTONES, ...U.SURFACES, ...U.REASONS, ...U.QUICK_KINDS, ...U.FUNNEL].join(' ');
  check('usage: no event is named after a lab result, DNA, mood, cycle or video', !/blood|lab\b|report_|dna|gene|mood|cycle|period|video|clip|hba1c|potassium|ferritin/i.test(names), names.match(/blood|lab\b|report_|dna|gene|mood|cycle|period|video|clip/i)?.[0]);
  const off = state(); off.prefs.shareUsage = false;
  check('usage: nothing at all without consent', U.uploadRows(off, { uid: 'u1', now }).length === 0 && U.milestoneRows(off, { uid: 'u1' }).length === 0);
}

/* ---- 2. Leaderboard: the score row carries no sensitive record ---- */
{
  const S = state(), ws = LB.weekScore(S, null, now), txt = JSON.stringify(ws);
  check('leaderboard: weekly score holds no lab, DNA, mood, cycle or video content', !SENS.test(txt) && !/45\.2|49\.9/.test(txt), (txt.match(SENS) || [''])[0]);
  check('leaderboard: no part of the score is named for a sensitive record', !Object.keys(ws.parts || ws.breakdown || ws).some(k => /blood|lab|dna|gene|mood|cycle|period|video/i.test(k)), Object.keys(ws.parts || ws.breakdown || ws));
  check('leaderboard: score parts are the fixed list only', Object.keys(LB.MAX).sort().join() === 'fitness,food,mind,recovery,sleep,steps,train', Object.keys(LB.MAX));
  const plain = state(); delete plain.longevity; delete plain.cycle; delete plain.brainCheck;
  check('leaderboard: the score is the same with and without those records', JSON.stringify(LB.weekScore(plain, null, now).score) === JSON.stringify(ws.score), [LB.weekScore(plain, null, now).score, ws.score]);
}

/* ---- 3. Coach sharing of blood results: off by default, on only by the person's own choice, revocable ---- */
{
  const S = state();
  const def = BP.forSync(S);
  check('default (no choice made): nothing about blood results is shared', def.status === 'private' && def.results.length === 0 && def.changes.length === 0 && !SENS.test(JSON.stringify(def)), def);
  S.profile.shareBloods = true; S.profile.shareBloodsAt = now;
  const on = BP.forSync(S);
  check('after the person switches it on: results are shared', on.status !== 'private', on.status);
  S.profile.shareBloods = false; S.profile.shareBloodsAt = now + 1;
  const off = BP.forSync(S);
  check('after switching it off: nothing is shared again (no names, values, dates)', off.status === 'private' && off.results.length === 0 && off.hold === null && !SENS.test(JSON.stringify(off)), off);
}

/* ---- 4. Share view and detailed share ---- */
{
  const S = state(), v = JSON.stringify(D.shareView(S, { now })) + D.shareHTML(S, { now });
  check('share view: no value of any kind (blood, watch VO2 45.2, clinic VO2 49.9)', !/7\.777|5\.4|45\.2|49\.9|mmol|mL\/kg/.test(v), (v.match(/7\.777|5\.4|45\.2|49\.9/) || [''])[0]);
  check('detailed share needs its own explicit action', D.detailedShare(S, { now }).ok === false && R.sharePlan(R.reportModel(S, undefined, { now })).ok === false);
}

/* ---- 5. Debug output: no log line is handed a sensitive record ---- */
{
  const files = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js')), hits = [];
  const noStr = l => l.replace(/`(?:\\.|[^`\\])*`/g, m => m.replace(/[^${}]/g, ' ')).replace(/'(?:\\.|[^'\\])*'/g, "''").replace(/"(?:\\.|[^"\\])*"/g, '""');
  for (const f of files) {
    const lines = fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8').split('\n');
    lines.forEach((l, i) => { for (const m of l.matchAll(/console\.(?:log|debug|info|warn|error|table|dir)\(([^;]*)/g)) {
      const args = noStr(m[1]);
      if (/\b(?:bloods|importDraft|otherRows|genes|variants|brainCheck|moods?|cycleLog|symptoms|clips|videos)\b/.test(args) || /\bS\b(?!\.)|\bS\.longevity\b|\bS\.cycle\b|JSON\.stringify\(\s*S\b/.test(args)) hits.push(`${f}:${i + 1}`);
    } });
  }
  check('no console line is given blood, DNA, mood, cycle or video records, or the whole state', hits.length === 0, hits.slice(0, 8));
  const diag = fs.readFileSync(new URL('../js/diagnostics.js', import.meta.url), 'utf8');
  check('the error log records only a message and a place, never app state', /ErrorLog\.add\(\{ type: 'error', message: e\.message, where:/.test(diag) && !/ErrorLog\.add\([^)]*\bS\b/.test(diag));
}

console.log(`onephone-privacy: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
