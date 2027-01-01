// Dark spots and uneven tone are hidden wherever a saved scan is read, and the saved scan itself never changes (1 Jan 2027).
// Uses made-up numbers only.
globalThis.document ||= { addEventListener() {}, querySelector: () => null };
const H = await import('../js/skinheld.js'), K = await import('../js/skincheck.js'), Z = await import('../js/skinzones.js'), SC = await import('../js/skinscan.js'), C = await import('../js/skincare.js'), R = await import('../js/skinroutine.js'), SS = await import('../js/skin-summary.js'), B = await import('../js/biology.js'), E = await import('../js/skin-entry.js'), G = await import('../js/studio-gaps-data.js'), P = await import('../js/picture.js'), U = await import('../js/skin-ui.js');
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${typeof d === 'string' ? d : JSON.stringify(d)}`}`); };
const DAY = 864e5, NOW = Date.UTC(2027, 0, 1, 9), light = { L: 60, side: 2, warm: 0 };
const zone = v => ({ scores: { tone: v, spots: v, redness: 12, shine: 30, texture: 10, breakouts: 0, pores: 0 }, counts: { breakouts: 0, pores: 0 }, grain: 0.2 });
const scan = (id, ago, v) => ({ id, at: NOW - ago * DAY, light, lightOk: true, v: 99, zones: Object.fromEntries(['forehead', 'nose', 'cheekL', 'cheekR', 'chin'].map(z => [z, zone(v)])) });
const S = { profile: { age: 34, ageBand: '18+', healthFlags: [] }, skinCheck: { checks: [scan('a', 60, 90), scan('b', 12, 92), scan('c', 1, 95)], worries: {} }, skin: {}, food: {}, scans: [],
  beauty: { skin: { chosen: { type: 'normal', sensitive: false }, routine: { answers: { type: 'normal', sensitive: 'no', concerns: [], preg: 'no', rx: ['none'] }, adjust: [], products: [] } }, hair: {} } };
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const before = JSON.stringify(S.skinCheck), xs = S.skinCheck.checks, last = xs[2]; freeze(S.skinCheck); // any write now throws
const BAD = /pigment|dark (spots|marks|patches)|uneven tone/i, text = x => JSON.stringify(x ?? null);

/* 1. Every reader, on scans where both readings are very high. */
const seen = {
  'face scores': Object.entries(K.faceScores(last.zones)).filter(([, v]) => v != null).map(([k]) => K.SIGNS.find(s => s.id === k).label), 'what stood out': K.summary(last.zones), 'change since last': K.trend(xs)?.rows, 'change since the first, and the graph': [K.sinceStart(xs).rows, K.sinceStart(xs).series],
  'zone table': Z.zoneTable(last.zones), 'zone table headings': Z.COLS, 'stand-outs': Object.entries(Z.standout(Z.zoneTable(last.zones))).filter(([, v]) => v), 'zone notes': ['forehead', 'cheekL', 'nose'].map(z => SC.zoneNote(z, last.zones[z])), 'result lines': SC.resultLines(last.zones), 'areas to work on': SC.workAreas(last.zones), 'one-line history': SC.shortLine(last.zones), 'views': SC.VIEWS, 'not-read views': SC.unreadViews(last.zones),
  'reasons for a suggestion': C.concernsFrom(last.zones), 'routine findings': R.findings(last), 'routine offer': R.nextAdjustment(xs, S.beauty.skin.routine.answers, {}, NOW), 'routine concerns': [...R.concernSet(S.beauty.skin.routine.answers, { check: last })], 'the Twin and body map tiles': B.tiles(S, NOW), 'visit summary': E.summarySources(S), 'compare': E.compareTargets(S), 'studio card': G.default ? '' : Object.values(G).filter(v => typeof v === 'object' && typeof v?.skincheck === 'function').map(v => v.skincheck(S, NOW)),
};
for (const [n, v] of Object.entries(seen)) check(`hidden in: ${n}`, !BAD.test(text(v)), text(v).match(BAD)?.input.slice(0, 200));
const sum = SS.skinSummary({ checks: xs, answers: S.beauty.skin.routine.answers, adjust: [], now: NOW }); check('hidden in: the Skin summary', !BAD.test(text([sum.see, sum.since, sum.learned, sum.doctor])), text([sum.see, sum.since]));
check('hidden in: use and avoid on the Skin page', !/lemon|vitamin c/i.test(text(U.useAvoidFor(S, last, null))), text(U.useAvoidFor(S, last, null)));
check('the other readings are still there', K.faceScores(last.zones).shine === 30 && K.faceScores(last.zones).redness === 12 && SC.workAreas(last.zones).some(a => a.sign === 'shine'));
check('the app says it gives no result for them', K.CAN_SEE.cant.some(x => /Dark spots or uneven tone/.test(x)) && !BAD.test(text(K.CAN_SEE.can)));

/* 2. The member's own record. */
check('after every reader the saved scans are byte for byte the same', JSON.stringify(S.skinCheck) === before);
check('the saved numbers are still in there', xs.every(c => c.zones.cheekL.scores.spots >= 90 && c.zones.cheekL.scores.tone >= 90));

/* 3. What the member said, or said yes to, is not a camera reading. */
const mine = { ...S.beauty.skin.routine.answers, concerns: ['pigment'] }, adj = { id: 'x', rule: 'pigment', area: 'face', at: NOW - 40 * DAY, recheckAt: NOW - 5 * DAY, undone: false, offered: true };
const ids = r => [...r.am, ...r.pm].map(s => s.id), has = r => ids(r).includes('niacinamide') || ids(r).includes('vitc');
check('dark marks ticked by the member still shape the routine and products', has(R.buildRoutine(mine, { check: last, now: NOW })) && R.concernSet(mine, { check: last }).has('pigment'), ids(R.buildRoutine(mine, { check: last, now: NOW })));
check('an accepted tinted-sunscreen step stays', has(R.buildRoutine(S.beauty.skin.routine.answers, { check: last, adjust: [adj], now: NOW })) && R.concernSet(S.beauty.skin.routine.answers, { check: last, adjust: [adj] }).has('pigment'));
const rv = R.review(adj, xs, NOW); check('its five-week check asks for no photo and claims no change', rv.text === H.HELD_REVIEW && !rv.due && !rv.done && !rv.still, rv);
const ln = SS.skinSummary({ checks: xs, answers: mine, adjust: [adj], now: NOW }); check('the Skin summary says the same, with a way to take it out', ln.learned[0]?.result === 'yours' && ln.learned[0].undo && !ln.doctor.some(d => /still showing/.test(d)), ln.learned);
const red = { ...adj, rule: 'redness' }; check('other changes keep their five-week check', R.review(red, xs, NOW).done === true);
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
