// Scalp scan wording and reading rules (js/scalp.js). QK final brief §5 "Scalp", 19 Dec 2026.
// SCALP_MODULE lets the same checks run against an older copy of js/scalp.js to show the defects before the fix.
const mod = process.env.SCALP_MODULE || '../js/scalp.js';
const SC = await import(new URL(mod, import.meta.url));
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log('ok', name); } else { fail++; console.log('FAIL', name); } };
const MEDS = /shampoo|zinc|selenium|ketoconazole|ciclopirox|salicylic|coal tar|medicated|anti-dandruff/i;
const cardsOf = plan => ['care', 'food', 'habits', 'moves'].flatMap(k => plan[k] || []);
const text = c => `${c.title || ''} ${c.body || c.text || ''} ${c.why || ''} ${c.because || ''}`;

// 1. Specks seen only in the photo: an observation and a daylight check, never medicated care.
const plan = SC.scalpPlan({ skin: { flakes: 6, shine: 9, red: 12 }, ratings: {} }, {}, {});
const photoCards = cardsOf(plan).filter(c => /^photo/.test(c.id));
ok('P1 photo specks never suggest a shampoo or medicated product', photoCards.length > 0 && photoCards.every(c => !MEDS.test(text(c))));
ok('P2 the specks card says what is visible and how to check it', photoCards.some(c => text(c).includes('Light specks are visible near your part. Check this spot in daylight.')));
ok('P3 specks wording names the look-alikes (lint, residue, glare)', /lint/.test(SC.SPECKS_LIMIT || '') && /residue/.test(SC.SPECKS_LIMIT || '') && /glare/.test(SC.SPECKS_LIMIT || ''));
ok('P4 no pixel counts or percentages in photo cards', photoCards.every(c => !/per 1000|pixels|\d+%/.test(text(c))));

// 2. The result: no density-like or inflammation numbers.
const ro = SC.readout('parting', { share: 31, width: 12 }, { flakes: 6, shine: 9, red: 14 }, {});
ok('R1 no "scalp showing" or "parting width" line in the result', !ro.lines.some(l => ['share', 'width'].includes(l.id)));
ok('R2 no redness reading in the result', !ro.lines.some(l => l.id === 'red'));
ok('R3 specks are called light specks, shine is "Visible shine"', ro.lines.some(l => l.label === 'Light specks') && ro.lines.some(l => l.label === 'Visible shine'));
ok('R4 the summary never says flaking or dandruff from a photo', !/flaking|dandruff/i.test(ro.summary));
ok('R5 no density, loss or regrowth words in the readout', !/density|thinning|loss|regrow/i.test(JSON.stringify(ro)));

// 3. Change between two scans: words only, no redness.
const ch = SC.skinChange({ skin: { flakes: 1, shine: 2, red: 10 }, cast: null }, { skin: { flakes: 6, shine: 9, red: 20 }, cast: null });
ok('C1 no redness change line', !ch.some(c => c.id === 'red'));
ok('C2 no pixel counts in change lines', ch.length > 0 && ch.every(c => !/\d/.test(c.text)));

// 4. Never merge an older readable area into an unreadable new scan.
const old = { id: 'a', view: 'crown', at: 1, skin: { flakes: 2, shine: 3 } }, now = { id: 'b', view: 'crown', at: 2, skin: null, skinWhy: 'far' };
const sn = typeof SC.skinNow === 'function' ? SC.skinNow([old, now]) : null;
ok('M1 the newest scan is unreadable, so nothing is shown from the older one', !!sn && sn.skin === null && sn.why === 'far' && sn.scan === now);
ok('M2 a readable newest scan is used as is', typeof SC.skinNow === 'function' && SC.skinNow([old]).skin === old.skin);
const p2 = { id: 'c', view: 'parting', at: 3, skin: { flakes: 1, shine: 1 } };
ok('M3 comparison is like-for-like: same view only', typeof SC.skinBefore === 'function' && SC.skinBefore([old, p2], p2) === null && SC.skinBefore([old, now, { id: 'd', view: 'crown', at: 4, skin: { flakes: 1 } }], { id: 'd', view: 'crown', at: 4, skin: { flakes: 1 } }) === old);

// 5. Hair against scalp must be confirmed by the person before scalp skin is read.
ok('T1 there is a "tell us your hair against your scalp" reason', typeof SC.SKIN_WHY?.tone === 'string');
const roTone = SC.readout('crown', null, { why: 'tone' }, {});
ok('T2 the readout says to answer the tone question instead of guessing', roTone.lines.some(l => l.id === 'tone'));

console.log(`\nscanscalp: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
