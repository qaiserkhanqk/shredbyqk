// Longevity round 2 (QK 2026-12-10): Know your biology tiles (js/biology.js), the skin zone map (js/skinzones.js),
// the bloods screen grouping (js/bloods-ui.js) and Back navigation (js/backnav.js). Run: node tests/longevity2.test.mjs
import * as BIO from '../js/biology.js';
import * as Z from '../js/skinzones.js';
import * as BU from '../js/bloods-ui.js';
import * as B from '../js/bloods.js';
import * as NAV from '../js/backnav.js';
import { recommend } from '../js/skincare.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const NOW = new Date(2026, 11, 10, 12).getTime(), DAY = 864e5;

/* ---------- Know your biology ---------- */
const empty = BIO.tiles({});
check('tiles in order: fitness age, heart, skin, hair, bloods, family history, genes (no body tile without data)', empty.map(t => t.id).join() === 'fitage,heart,skin,hair,bloods,family,genes', empty.map(t => t.id).join());
check('empty tiles have no value and no arrow', empty.every(t => t.value == null && t.dir == null));
// 23 Dec 2026: deliberate change (audit 04 finding 2). The Genes row was a dead "coming soon" tile; it now opens a guide
// (what a gene report can and cannot tell you). Still information only: never a value, never a check.
check('genes row opens the guide: information only, never a value', (t => !t.soon && t.info && t.go === 'genes' && t.value == null && /can and cannot/.test(t.sub))(empty.find(t => t.id === 'genes')));
check('genes can be left out', !BIO.tiles({}, { genes: false }).some(t => t.id === 'genes'));
const S = {
  profile: { sex: 'male', age: 40 },
  fitage: [{ at: NOW - 60 * DAY, fitnessAge: 44, age: 40 }, { at: NOW - 2 * DAY, fitnessAge: 41, age: 40 }],
  vitals: [{ at: NOW - 9 * DAY, kind: 'hr', bpm: 66 }, { at: NOW - DAY, kind: 'hrv', bpm: 61, rmssd: 48.4 }],
  // Both checks carry matching light: only checks in similar light get an arrow (13 Dec 2026 review (skin-genetics.md SK-L42)).
  skinCheck: { checks: [{ at: NOW - 30 * DAY, light: { L: 60, side: 0, warm: 0 }, zones: { nose: { scores: { shine: 80 } } } }, { at: NOW - DAY, light: { L: 61, side: 1, warm: 0 }, zones: { nose: { scores: { shine: 30 } } } }] },
  beauty: { hair: { counts: [{ at: NOW - 14 * DAY, n: 60 }, { at: NOW - 7 * DAY, n: 62 }] } },
  longevity: { bloods: [{ id: 'hba1c', si: 6.1, unit: '%', at: NOW - 20 * DAY }, { id: 'hdl', si: 1.4, unit: 'mmol/L', at: NOW - 20 * DAY }] },
  scans: [{ at: NOW - 40 * DAY, bf: 22 }, { at: NOW - 3 * DAY, bf: 20.5 }],
};
const T = Object.fromEntries(BIO.tiles(S).map(t => [t.id, t]));
// 23 Dec 2026: deliberate change (audit 04 finding 8, one Fitness Age method). The row shows the nearest age group, as the four
// results do, not a whole-year age; 44 to 41 is inside one group, so the arrow says "about the same". Was: '41', down.
check('fitness age: the latest estimate as an age group; a move inside one group is "same"', T.fitage.value === '40–49' && T.fitage.unit === 'group' && T.fitage.dir === 'same' && T.fitage.go === 'fitage', JSON.stringify(T.fitage));
check('fitness age: the arrow moves when the group changes', BIO.tiles({ profile: { sex: 'male', age: 40 }, fitage: [{ at: NOW - 60 * DAY, fitnessAge: 52, age: 40 }, { at: NOW - 2 * DAY, fitnessAge: 44, age: 40 }] }).find(t => t.id === 'fitage').dir === 'down');
check('heart: resting pulse with HRV beside it, opens the heart screen', T.heart.value === '61' && /HRV 48 ms/.test(T.heart.sub) && T.heart.dir === 'down' && T.heart.go === 'vitals', JSON.stringify(T.heart));
check('heart: Apple Health resting heart rate is used too', BIO.tiles({ health: { data: { daily: { resting_hr: { '2026-12-09': { value: 58.2 } } } } } }).find(t => t.id === 'heart').value === '58');
check('skin: number of checks, visible signs went down', T.skin.value === '2' && T.skin.dir === 'down' && T.skin.go === 'skin');
// 13 Dec 2026 review (skin-genetics.md SK-L42): checks with no light record are not compared, so no arrow.
check('skin: no light record, no arrow', (t => t.dir == null && /same light/.test(t.sub))(BIO.tiles({ skinCheck: { checks: S.skinCheck.checks.map(({ light, ...c }) => c) } }).find(t => t.id === 'skin')));
check('hair: comb count, a change of 2 is "about the same"', T.hair.value === '62' && T.hair.dir === 'same');
check('bloods: 2 tests, 1 to look at (HbA1c above the typical range), opens the bloods screen', T.bloods.value === '2' && T.bloods.look === 1 && /1 to look at/.test(T.bloods.sub) && T.bloods.go === 'bloods', JSON.stringify(T.bloods));
check('body composition shown when there is data: body fat, arrow down', T.body.value === '20.5' && T.body.dir === 'down' && T.body.go === 'bodycomp');
check('body composition falls back to weight', BIO.tiles({ food: { weights: [{ at: NOW - DAY, kg: 80.24 }] } }).find(t => t.id === 'body').value === '80.2');
const words = JSON.stringify(BIO.tiles(S)) + JSON.stringify(BIO.ARROWS);
check('wording: no score, grade, "better/worse", diagnosis or genes claims', !/score|grade|better|worse|healthy|diagnos|gene(?!s")/i.test(words.replace(/"Genes"/g, '')), words.match(/score|grade|better|worse|healthy|diagnos/i)?.[0]);
check('dates: today, yesterday, days ago, then a date', BIO.ago(NOW, NOW) === 'Today' && BIO.ago(NOW - DAY, NOW) === 'Yesterday' && BIO.ago(NOW - 5 * DAY, NOW) === '5 days ago' && /\d+ \w{3}/.test(BIO.ago(NOW - 40 * DAY, NOW)) && BIO.ago(null) === 'Not checked yet');

/* ---------- Skin zone map ---------- */
const zones = { forehead: { scores: { shine: 70, tone: 10, spots: 20, redness: 5, breakouts: 0 }, counts: { breakouts: 0 } }, cheekL: { scores: { shine: 10, tone: 60, spots: 30, redness: 45, breakouts: 30 }, counts: { breakouts: 2 } },
  cheekR: { scores: { shine: 12, tone: 20, spots: 55, redness: 20, breakouts: 10 }, counts: { breakouts: 1 } }, nose: { scores: { shine: 90 } }, underEyeL: { scores: { underEye: 60 } } };
const tb = Z.zoneTable(zones);
check('four zones: forehead, nose, cheeks, chin', Object.keys(tb).join() === 'forehead,nose,cheeks,chin');
// 1 Jan 2027, deliberate change: dark spots and uneven tone are not shown to anyone (js/skinheld.js).
check('cheeks = the stronger of left and right; no pigmentation reading', !('pigment' in tb.cheeks) && !Z.COLS.some(c => c.id === 'pigment') && tb.cheeks.redness === 45 && tb.cheeks.breakoutCount === 3);
check('oil comes from shine', tb.nose.oil === 90 && tb.forehead.oil === 70);
check('a zone the photo did not show is null', tb.chin === null);
check('words: Low / Some / Medium / High', Z.word(10) === 'Low' && Z.word(30) === 'Some' && Z.word(60) === 'Medium' && Z.word(80) === 'High' && Z.word(null) === '–');
const st = Z.standout(tb);
check('stand-outs: oil, redness and 3 small red spots, never pigmentation', st.oil && !st.pigment && st.redness && st.breakouts);
const ua = Z.useAvoid(recommend({ type: 'oily' }), tb, { type: 'oily' });
check('use: sunscreen first, short titles', /Sunscreen every morning/.test(ua.use[0]) && ua.use.every(x => x.length < 60), ua.use.join(' | '));
check('avoid: oils, picking, scrubs, fragrance', ['Heavy oils', 'Picking', 'Harsh scrubs', 'Fragrance'].every(w => ua.avoid.some(a => a.startsWith(w))), ua.avoid.join(' | '));
check('pregnant: retinoids on the avoid list', Z.useAvoid(recommend({ pregnant: true }), null, { pregnant: true }).avoid.some(a => /Retinoids/.test(a)));

/* ---------- Bloods screen ---------- */
check('groups in lab-report order', BU.GROUPS.slice(0, 9).map(g => g[0]).join('|') === 'Full blood count|Sugar|Kidney|Liver|Lipids|Thyroid|Vitamins and minerals|Iron|Salts and minerals');
check('every marker belongs to a listed group', B.MARKERS.every(m => BU.GROUPS.some(g => g[0] === m.group)));
const latest = B.latestAll([{ id: 'hba1c', si: 6.1, unit: '%', at: NOW }, { id: 'glucose', si: 5, unit: 'mmol/L', at: NOW }, { id: 'hb', si: 60, unit: 'g/L', at: NOW }], 'male');
const gs = BU.groupSummary(latest), sugar = gs.find(g => g.id === 'Sugar');
check('group line: "N of M entered · K to look at"', BU.groupLine(sugar) === `2 of ${sugar.total} entered · 1 to look at`, BU.groupLine(sugar));
check('group line without anything to look at', BU.groupLine(gs.find(g => g.id === 'Kidney')) === `0 of ${gs.find(g => g.id === 'Kidney').total} entered`);
check('latest results: urgent first, then outside, then within', BU.latestOrdered(latest).map(r => r.entry.id).join() === 'hb,hba1c,glucose');

/* ---------- Back navigation ---------- */
check('edge swipe: from the left edge, right and flat → back', NAV.isEdgeSwipe({ x: 8, y: 300, t: 0 }, { x: 120, y: 320, t: 300 }));
check('not a back swipe: starts mid-screen, too short, too steep or too slow', !NAV.isEdgeSwipe({ x: 80, y: 300, t: 0 }, { x: 220, y: 300, t: 200 }) && !NAV.isEdgeSwipe({ x: 5, y: 300, t: 0 }, { x: 50, y: 300, t: 200 }) && !NAV.isEdgeSwipe({ x: 5, y: 300, t: 0 }, { x: 100, y: 420, t: 200 }) && !NAV.isEdgeSwipe({ x: 5, y: 300, t: 0 }, { x: 200, y: 300, t: 1200 }));
const calls = []; globalThis.scrollTo = (x, y) => calls.push(y);
NAV.leave('longevity', 840);
check('going forward starts at the top', NAV.arrive('longevity') === 0 && calls.at(-1) === 0);
NAV.markBack();
check('Back returns to the remembered scroll position', NAV.arrive('longevity') === 840 && calls.at(-1) === 840);
check('a screen never visited goes to the top even after Back', (NAV.markBack(), NAV.arrive('bloods')) === 0);
await new Promise(r => setTimeout(r, 400));

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
