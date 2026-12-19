// Five rehab fixes from the 17 Dec 2026 guideline research (docs/scan-rules-evidence.html, "Problems found").
// Run: node tests/rehab-fixes-1217.test.mjs
import { COND, testGate } from '../js/rehab.js';
import fs from 'fs';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5, NOW = new Date('2026-12-17T10:00:00Z').getTime();

// 1. Meniscus repair: hop tests from 20 weeks (HSS: week 21+)
const mr = COND.postMeniscusRepair;
check('meniscus repair: single hop shut at 18 weeks', !testGate(mr, 'hopSingle', { surgeryAt: NOW - 18 * 7 * DAY, phase: 3 }, NOW).ok);
check('meniscus repair: single hop open at 21 weeks', testGate(mr, 'hopSingle', { surgeryAt: NOW - 21 * 7 * DAY, phase: 3 }, NOW).ok);

// 2. MCL: complete or combined tear asked every time; hops wait for phase 3 and 3 weeks
const mcl = COND.mcl;
const mclQ = mcl.flags.find(f => /grade 3/.test(f.q));
check('MCL: complete/combined tear question, asked even with a diagnosis', mclQ?.level === 'assess' && mclQ.alwaysAsk === true);
check('MCL: hop test shut in phase 2', !testGate(mcl, 'hopSingle', { injuryAt: NOW - 30 * DAY, phase: 1 }, NOW).ok);
check('MCL: hop test shut in phase 3 before 3 weeks', !testGate(mcl, 'hopSingle', { injuryAt: NOW - 14 * DAY, phase: 2 }, NOW).ok);
check('MCL: hop test open in phase 3 after 3 weeks', testGate(mcl, 'hopSingle', { injuryAt: NOW - 25 * DAY, phase: 2 }, NOW).ok);

// 3. Meniscus from an injury: specialist first
const mq = COND.meniscus.flags.find(f => /clear injury/.test(f.q));
check('meniscus: injury-onset question sends to a specialist, asked even with a diagnosis', mq?.level === 'assess' && mq.alwaysAsk === true && /specialist/.test(mq.why));

// 4. Ankle evidence cites the guideline
const doc = fs.readFileSync(new URL('../docs/rehab-evidence/shoulder-arm-ankle-foot.md', import.meta.url), 'utf8');
check('ankle note cites PMID 33789434, not 33789430', doc.includes('33789434') && !doc.includes('33789430'));

// 5. Ankle sprain: no hops before the last phase; high ankle sprain question
const sp = COND.ankleSprain;
check('ankle sprain: no hop exercise in phases 1-2', !sp.phases.slice(0, 2).some(ph => ph.exercises.some(([id]) => /hop/i.test(id))));
check('ankle sprain: side hop test shut in phase 2', !testGate(sp, 'sideHop', { phase: 1 }, NOW).ok);
check('ankle sprain: side hop test open in phase 3', testGate(sp, 'sideHop', { phase: 2 }, NOW).ok);
check('ankle sprain: phase 3 still has the full hop drills', ['sideHopDrill', 'hopDrill', 'figure8HopDrill'].every(id => sp.phases[2].exercises.some(([x]) => x === id)));
const hi = sp.flags.find(f => /shin bones together/.test(f.q));
check('ankle: high ankle sprain question, asked even with a diagnosis', hi?.level === 'assess' && hi.alwaysAsk === true);

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
