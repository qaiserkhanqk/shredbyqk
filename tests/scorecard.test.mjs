// Launch scorecard rules (launch brief §10). Run: node tests/scorecard.test.mjs
import fs from 'node:fs';
import { validate, score, definitionsHash } from '../tools/scorecard.mjs';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); if (!ok) fails++; };
const m = JSON.parse(fs.readFileSync(new URL('../docs/launch/scorecard.json', import.meta.url)));
check('the matrix is well formed (20 distinct criteria each, evidence on every pass)', !validate(m).length, validate(m).join('; '));
check('definitions unchanged since they were locked', m.locked?.hash === definitionsHash(m));
check('UX and Retention need 20/20, the rest 19/20', m.departments.every(d => d.required === (['ux', 'ret'].includes(d.id) ? 20 : 19)));
check('no human or external check is passed by Claude', m.departments.every(d => d.criteria.every(c => c.kind === 'auto' || c.status !== 'pass')));
const mk = (n, extra = {}) => ({ required: 19, criteria: Array.from({ length: 20 }, (_, i) => ({ id: 'x' + i, critical: i === 0, status: i < n ? 'pass' : 'pending', ...extra })) });
check('pending earns nothing', score(mk(0)).points === 0);
check('19 passes but a critical pending → blocked', (() => { const d = mk(20); d.criteria[0].status = 'pending'; d.criteria[1].status = 'pending'; const s = score(d); return s.passed === 18 && s.blocked && !s.ready; })());
check('a critical fail blocks even at 19/20', (() => { const d = mk(20); d.criteria[0].status = 'fail'; const s = score(d); return s.passed === 19 && s.blocked && !s.ready; })());
check('19/20 with every critical passed is ready for a 19 department', score(mk(19)).ready);
check('no rounding: 19 passes = 9.5 points', score(mk(19)).points === 9.5);
check('a pass without evidence is rejected', validate({ departments: [{ id: 't', required: 19, criteria: mk(20).criteria.map((c, i) => ({ ...c, dim: ['correctness', 'useful action', 'personalisation', 'accessibility', 'reliability', 'data integrity', 'privacy', 'validation', 'failure handling', 'observed usability'][i % 10], kind: 'auto', text: 'c' + i })) }] }).some(e => /needs evidence/.test(e)));
process.exit(fails ? 1 : 0);
