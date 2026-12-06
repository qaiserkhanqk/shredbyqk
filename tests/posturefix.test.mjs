// Daily posture fix from the sign-up posture check (QK, 2026-12-03). Run: node tests/posturefix.test.mjs
import { postureRoutine, needsPhysio, streak } from '../js/posturefix.js';
import { analyse } from '../js/bodyscan.js';
import { LIB } from '../js/library.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };

const rounded = { title: 'Rounded shoulders / upper-back lean', ids: [['bandPullApart', '2×15'], ['proneThoracicExt', '2×10'], ['facePull', '2×12']] };
const head = { title: 'Forward head posture', ids: [['chinTuck', '2×10'], ['thoracicExt', '1×10']] };
const curve = { title: 'Shoulders and hips both look uneven', physio: true, why: 'A camera can\'t tell why. A physio can check it.', ids: [] };
const tilt = { title: 'Hip tilt (left hip lower)', ids: [['sideLyingAbd', '2×12 each side'], ['clamshell', '2×12 each side']] };

const r1 = postureRoutine([rounded]);
check('rounded shoulders: upper-back work, 1–2 sets', r1.length === 3 && r1[0][0] === 'bandPullApart' && r1.every(([, d]) => /^[12]×/.test(d)), JSON.stringify(r1));
const r2 = postureRoutine([tilt, rounded, head, curve]);
check('several findings: each one with exercises gets one, forward head first, max 4', r2.length === 4 && r2[0][0] === 'chinTuck' && ['bandPullApart', 'sideLyingAbd'].every(id => r2.some(x => x[0] === id)), JSON.stringify(r2));
check('uneven shoulders and hips: no exercises at all, only a physio referral', !r2.some(([id]) => ['birdDog', 'deadBug'].includes(id)) && postureRoutine([curve]).length === 0);
check('no repeats', new Set(r2.map(x => x[0])).size === r2.length);
check('balanced posture: no daily routine', postureRoutine([{ title: 'Nothing stood out in these photos', good: true, fix: [] }]).length === 0);
check('uneven shoulders and hips together: suggests a physio check, never a diagnosis', needsPhysio([curve]) && !needsPhysio([rounded]) && !/scoliosis/i.test(JSON.stringify(curve)));
check('every exercise is in the library', r2.every(([id]) => LIB[id]));

// The analyser: a side-view stance with hips ahead of the ankles and shoulders back reads as sway-back.
const P = (x, y, v = 1) => ({ x, y, v }), px = Array.from({ length: 33 }, () => P(200, 300));
Object.assign(px, { 7: P(212, 100), 8: P(212, 100), 11: P(205, 160), 12: P(205, 160), 23: P(240, 330), 24: P(240, 330), 25: P(225, 450), 26: P(225, 450), 27: P(210, 570), 28: P(210, 570), 31: P(240, 580), 32: P(240, 580), 29: P(200, 575), 30: P(200, 575) });
const sway = analyse(px, 'side');
check('side view: hips pushed forward reads as sway-back, with glute and core work', sway.findings.some(f => /sway-back/.test(f.title) && f.ids.some(([id]) => id === 'gluteBridge')), sway.findings.map(f => f.title).join(' | '));

const day = d => new Date(Date.UTC(2026, 11, d, 12)).toISOString().slice(0, 10);
check('streak counts days in a row up to today', streak([day(1), day(2), day(3)], new Date(Date.UTC(2026, 11, 3, 12))) === 3);
check('streak still counts if today is not done yet', streak([day(1), day(2)], new Date(Date.UTC(2026, 11, 3, 12))) === 2);
check('streak breaks after a missed day', streak([day(1)], new Date(Date.UTC(2026, 11, 3, 12))) === 0);
console.log(fails ? `${fails} FAILED` : 'posturefix: all pass'); process.exit(fails ? 1 : 0);
