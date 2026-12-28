// Brain: three short games from one Start (js/brain.js RUN, js/brainui.js startRun). Run: node tests/brain-run.test.mjs
import fs from 'node:fs';
import * as B from '../js/brain.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const D = 864e5, now = new Date(2026, 11, 27, 18, 0).getTime();
const S = games => ({ brain: { games } });
const ids = p => p.map(g => g.id);

const days = Array.from({ length: 60 }, (_, i) => now + i * D);
for (const last of ['clash', 'grid', null]) {
  const all = days.map(t => B.runPicks(S(last ? [{ game: last, at: now - D, score: 3 }] : []), t));
  check(`last ${last}: always three different games`, all.every(p => new Set(ids(p)).size === 3));
  check(`last ${last}: four or five minutes`, all.every(p => { const m = B.runMinutes(p); return m === (last === 'clash' ? 5 : 4); }), all.map(B.runMinutes).slice(0, 7));
  check(`last ${last}: starts with the game whose turn it is`, all.every(p => p[0].id === (last === 'clash' ? 'grid' : 'clash')));
  check(`last ${last}: never Speed Flash, Verse Order, n-back or the alertness check`, all.every(p => !ids(p).some(x => ['speed', 'order', 'nback', 'pvt'].includes(x))));
}
check('the same day gives the same three', ids(B.runPicks(S([]), now)).join() === ids(B.runPicks(S([]), now + 3600e3)).join());
const seen = new Set(days.slice(0, 7).flatMap(t => ids(B.runPicks(S([{ game: 'clash', at: now - D, score: 1 }]), t))));
check('a week of runs brings in every one-minute game', ['batak', 'gonogo', 'lights', 'choice', 'edge', 'timing'].every(x => seen.has(x)), [...seen]);
{ const first = B.runPicks(S([{ game: 'clash', at: now - D, score: 1 }]), now), played = [{ game: 'grid', at: now, score: 4 }, { game: 'clash', at: now, score: 5 }, ...ids(first).slice(1).map(g => ({ game: g, at: now, score: 5, hits: 5, meanRT: 300, meanAbs: 90, missed: 0 }))];
  const second = B.runPicks(S(played), now);
  check('a second run the same day prefers games not played today', !ids(first).slice(1).some(x => ids(second).includes(x)), [ids(first), ids(second)]); }
check('missing data is safe', B.runPicks({}, now).length === 3 && B.runPicks(null, now).length === 3);

check('a new game waits for a tap, a known one starts by itself', !B.playedBefore([], 'clash') && B.playedBefore([{ game: 'clash', at: 1, score: 2 }], 'clash'));
const L = (r, b) => B.runLine(r, b);
check('lines read as the game scored them', L({ game: 'grid', score: 6 }).value === '6 in a row' && L({ game: 'lights', score: 700, avg: 300, jumps: 0 }).value === '300 ms' && L({ game: 'lights', score: 0, avg: null, jumps: 5 }).value === '5 jump starts'
  && L({ game: 'gonogo', score: 5, meanRT: 300, commissions: 1 }).value === '1 red tap' && L({ game: 'timing', score: 400, meanAbs: 100, missed: 0 }).value === 'Off by 100 ms' && L({ game: 'batak', score: 1 }).value === '1 hit');
check('nothing tapped says so, and is never a best', L({ game: 'timing', score: 0, meanAbs: 1500, missed: 10 }).value === 'No taps' && L({ game: 'gonogo', score: 5, meanRT: null, commissions: 0 }, [{ game: 'gonogo', score: 1 }]).best === false);
check('new best only against an earlier score', L({ game: 'clash', score: 9 }, []).best === false && L({ game: 'clash', score: 9 }, [{ game: 'clash', score: 8 }]).best === true && L({ game: 'clash', score: 8 }, [{ game: 'clash', score: 8 }]).best === false);

// The screen: every game a run can pick has a start control and hands over right after its own save.
const ui = fs.readFileSync(new URL('../js/brainui.js', import.meta.url), 'utf8');
const can = ['grid', 'clash', ...B.RUN.rest];
check('each game in a run saves first, then hands over', can.every(id => new RegExp(`game: '${id}'[^\\n]*?; if \\(runNext\\('${id}'\\)\\) return;`).test(ui)), can.filter(id => !new RegExp(`game: '${id}'[^\\n]*?; if \\(runNext\\('${id}'\\)\\) return;`).test(ui)));
check('each has a start control that exists in its screen', can.every(id => { const m = new RegExp(`RUN_START = .*?\\b${id}: \\['#(\\w+)'`).exec(ui); return m && ui.includes(`id="${m[1]}"`); }));
check('leaving ends the run', /function closeOverlay\(\) \{ run = null;/.test(ui));
check('single games still open by themselves', can.every(id => new RegExp(`\\b${id}: start[A-Z]`).test(ui)));
const said = ui.slice(ui.indexOf('function startRun'), ui.indexOf('let quranAsked')).replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
check('no claim about the mind or memory', !/sharper|smarter|memory|protect|improve/i.test(said));

if (fails) { console.log(`${fails} FAILED`); process.exit(1); }
console.log('brain-run: all pass');
