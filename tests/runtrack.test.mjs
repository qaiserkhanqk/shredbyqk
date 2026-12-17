// Run tracking, privacy zones, heatmaps, segments and social on synthetic GPS traces.
// Run: node tests/runtrack.test.mjs
import * as T from '../js/runtrack.js';
import * as Z from '../js/runprivacy.js';
import * as G from '../js/segments.js';
import * as SO from '../js/runsocial.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const HOME = { lat: 25.2, lng: 55.27 };
// A straight run north (bearing 0) at `v` m/s, one fix a second, with optional stops: [{ atM, secs }].
function trace({ from = HOME, metres = 5200, v = 3, stops = [], t0 = Date.UTC(2026, 11, 1, 5), climb = 0, east = 0, jitter = 0 } = {}) {
  const pts = []; let t = t0, d = 0; const st = stops.map(s => ({ ...s, done: false }));
  while (d <= metres) {
    const p = T.offset(from, d, east + (jitter ? Math.sin(d / 40) * jitter : 0)); pts.push({ t, lat: p.lat, lng: p.lng, alt: 10 + climb * d / metres, acc: 5 });
    const s = st.find(x => !x.done && d >= x.atM); if (s) { s.done = true; for (let k = 1; k <= s.secs; k++) pts.push({ t: t + k * 1000, lat: p.lat, lng: p.lng, alt: 10 + climb * d / metres, acc: 5 }); t += s.secs * 1000; }
    t += 1000; d += v;
  }
  return pts;
}
const r1 = trace({ stops: [{ atM: 2500, secs: 60 }] });
const a = T.analyse(r1);
check('distance of a 5.2 km synthetic run is right to within 0.5%', Math.abs(a.distM - 5200) / 5200 < 0.005, a.distM);
check('auto-pause: a 60-second stop adds no moving time (moving ≈ 5200/3 s)', Math.abs(a.movingSec - 5200 / 3) < 8 && a.elapsedSec - a.movingSec > 50, `${a.movingSec} ${a.elapsedSec}`);
check('the stop is listed as one pause of about 60 s', a.pauses.length === 1 && Math.abs(a.pauses[0].secs - 60) <= 2, JSON.stringify(a.pauses));
const sp = T.splits(a);
check('5 full km splits plus a 200 m part-km', sp.length === 6 && sp.slice(0, 5).every(s => !s.partial) && sp[5].partial && Math.abs(sp[5].m - 200) < 10, sp.map(s => s.m).join());
check('each km split is about 333 s (the pause is not in it)', sp.slice(0, 5).every(s => Math.abs(s.secs - 1000 / 3) < 5), sp.map(s => Math.round(s.secs)).join());
check('glitches are dropped: a 2 km jump and a 100 m-accuracy fix', T.clean([...r1.slice(0, 10), { ...r1[10], lat: r1[10].lat + 0.02 }, { ...r1[11], acc: 100 }, ...r1.slice(12, 20)]).length === 18);
// Best efforts on a run that speeds up in the middle.
const fast = [...trace({ metres: 2000, v: 3 }), ...trace({ from: T.offset(HOME, 2003, 0), metres: 1000, v: 5, t0: Date.UTC(2026, 11, 1, 5) + 668e3 }).slice(1), ...trace({ from: T.offset(HOME, 3008, 0), metres: 2500, v: 3, t0: Date.UTC(2026, 11, 1, 5) + 869e3 }).slice(1)];
const be = T.bestEfforts(T.analyse(fast));
check('best 1 km is the fast stretch (about 200 s)', Math.abs(be['1k'] - 200) <= 3, be['1k']);
check('best 5 km exists; no 10 km in a 5.5 km run', be['5k'] > 0 && !be['10k'], JSON.stringify(be));
// PR detection
const runs = [{ id: 'a', at: 1, best: { '1k': 250, '5k': 1500 } }, { id: 'b', at: 2, best: { '1k': 240 } }, { id: 'c', at: 3, best: { '1k': 230, '5k': 1550 } }];
const recs = T.recordsFor(runs[2], runs);
check('PR: 230 s is the best 1 km; 1550 s is the 2nd best 5 km', recs.find(r => r.id === '1k').place === 1 && recs.find(r => r.id === '5k').place === 2);
check('trophies give a gold for a best and silver for a second', T.trophies(runs[2], runs).map(t => t.icon).join('') === '🥇🥈');
// Elevation and grade-adjusted pace
const hill = T.analyse(trace({ metres: 2000, climb: 100 }));
check('elevation: a steady 100 m climb gives about 100 m of gain', Math.abs(T.elevation(hill.points).gain - 100) <= 4, JSON.stringify(T.elevation(hill.points)));
const gap = T.gradeAdjusted(hill), flatPace = hill.movingSec / 60 / 2;
check('grade-adjusted pace uphill is faster than the actual pace', gap && gap.paceMinKm < flatPace, `${gap?.paceMinKm} vs ${flatPace}`);
check('grade-adjusted pace is null with no altitude', T.gradeAdjusted(T.analyse(r1.map(({ alt, ...p }) => p))) === null);
check('Minetti cost on the flat is 3.6 J/kg/m', T.costOfRunning(0) === 3.6);
// Effort score
check('effort score from effort rating: RPE 6 × 40 min = 240', T.effortScore({ minutes: 40, rpe: 6 }).score === 240 && T.effortScore({ minutes: 40, rpe: 6 }).from === 'effort rating');
check('effort score from heart rate uses heart rate when present', T.effortScore({ minutes: 40, rpe: 6, hrAvg: 150, hrRest: 60, hrMax: 190 }).from === 'heart rate');
const ff = T.fitnessFreshness(Object.fromEntries(Array.from({ length: 60 }, (_, i) => [new Date(Date.UTC(2026, 10, 1) + i * 864e5).toISOString().slice(0, 10), 100])), { days: 60, end: Date.UTC(2026, 11, 30) });
check('fitness and fatigue rise with steady load, and the wording makes no prediction', ff.at(-1).fitness > 0 && ff.at(-1).fatigue > 0 && !/injur|risk/i.test(T.formWords(ff.at(-1))));
// Zones
const hz = T.hrZones(200);
check('heart-rate zones at max 200: zone 2 is 120–140', hz.length === 5 && hz[1].lo === 120 && hz[1].hi === 140);
const tz = T.timeInZones(a, hz, p => 130);
check('all moving time at 130 bpm lands in zone 2', tz[1] === Math.round(a.movingSec - 0) || Math.abs(tz[1] - a.movingSec) < 2, tz.join());
// Live recorder
const rec = T.recorder(); let kms = [], pausedSeen = false; for (const p of r1) { const s = rec.push(p); if (s.newKm) kms.push(s.newKm); if (s.paused) pausedSeen = true; }
check('live recorder: a split at each km (1–5) and the stop shows as paused', kms.join() === '1,2,3,4,5' && pausedSeen, kms.join());
// Same route, gear, weekly, challenges, year
const mk = (pts, id, at) => { const x = T.summarise(pts); return { id, at, ...x, points: x.points }; };
const A = mk(r1, 'A', 1), B = mk(trace({ jitter: 8 }), 'B', 2), C = mk(trace({ east: 600 }), 'C', 3);
check('same route: a repeat with GPS wobble matches; a parallel road 600 m away does not', T.sameRoute(A, B) && !T.sameRoute(A, C));
check('matched runs ranks this run against the earlier ones on that route', T.matchedRuns(B, [A, B, C]).of === 2);
check('shoe mileage adds runs and flags 700 km', T.gearMileage([{ id: 'g', startKm: 698 }], [{ gearId: 'g', distM: 5200 }])[0].km === 703.2 && /700 km/.test(T.gearMileage([{ id: 'g', startKm: 698 }], [{ gearId: 'g', distM: 5200 }])[0].note));
const now = Date.UTC(2026, 11, 10, 12);
check('weekly goal: 2 runs of 5 km against 15 km is 67%', T.weeklyProgress({ km: 15 }, [{ at: now - 864e5, distM: 5000, movingSec: 1500 }, { at: now - 3600e3, distM: 5000, movingSec: 1500 }], now).pct === 67);
check('monthly challenges: three, the 50 km one done at 52 km', (() => { const c = T.monthChallenges([{ at: now, distM: 52000, movingSec: 18000 }], now); return c.length === 3 && c[0].done && !c[1].done; })());
check('year in review counts runs, km and the top month', (() => { const y = T.yearInReview([{ at: now, distM: 10000, movingSec: 3000, best: {} }, { at: Date.UTC(2026, 5, 1), distM: 5000, movingSec: 1500, best: {} }], 2026); return y.runs === 2 && y.km === 15 && y.topMonth === 11; })());

// Privacy zones
let seed = 1; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const z = Z.makeZone(HOME, { rng });
check('default zone radius 500 m; offset and fade margin are fixed when made', z.radiusM === 500 && z.fadeM >= 50 && z.fadeM <= 150 && Math.hypot(z.off.n, z.off.e) <= 0.4);
check('radius is limited to 200–1000 m and a resize keeps the same offset and margin', Z.resizeZone(z, 50).radiusM === 200 && Z.resizeZone(z, 5000).radiusM === 1000 && Z.resizeZone(z, 800).off === z.off && Z.resizeZone(z, 800).fadeM === z.fadeM);
const c = Z.shownCircle(z);
check('the shaded circle is not centred on home but always contains the whole zone', T.dist(c, HOME) > 10 && T.dist(c, HOME) + z.radiusM <= c.r + 1);
const adult = { age: 30 }, teen = { age: 16 };
const sh = Z.sharedRun(A, [z], { map: true, profile: adult });
const allShared = sh.map.pieces.flat();
check('shared map: no point inside the circle plus its fade margin', allShared.every(p => T.dist(p, c) >= c.r + z.fadeM - 1), String(Math.min(...allShared.map(p => T.dist(p, c)))));
check('shared map: no line ends inside the circle', sh.map.pieces.every(pc => T.dist(pc[0], c) > c.r && T.dist(pc.at(-1), c) > c.r));
check('shared map: the route after the zone is kept and marked to fade in', allShared.length > 100 && sh.map.fades.some(f => f.end === 'start'));
check('the same zone gives the same trimmed route every time (no per-run randomness)', JSON.stringify(Z.sharedRun(A, [z], { map: true, profile: adult }).map) === JSON.stringify(sh.map));
check('stats are shared but no map unless the person turns the map on', Z.sharedRun(A, [z], { profile: adult }).map === null && Z.sharedRun(A, [z], { profile: adult }).stats.distM === A.distM);
check('under-18s never share a map, and an unknown age counts as under 18', Z.sharedRun(A, [z], { map: true, profile: teen }).map === null && Z.sharedRun(A, [z], { map: true, profile: {} }).map === null);
check('shared stats carry no distance-to-start figure', !('startDistM' in sh.stats) && !JSON.stringify(sh.stats).includes('lat'));
const S0 = {}; Z.autoZone(S0, A, rng);
check('privacy is on by default: the first run makes a zone at its start', S0.runPrivacy.zones.length === 1 && T.dist(S0.runPrivacy.zones[0], A.points[0]) < 1 && Z.autoZone(S0, B, rng) === null);
// Heatmaps
const heat = Z.personalHeat([A, B]);
check('personal heatmap: squares on the shared route count both runs', [...heat.values()].some(n => n === 2));
check('the share image drops every square inside the hidden area', [...Z.shareableHeat(heat, [z]).keys()].every(k => T.dist(Z.cellCentre(k), c) >= c.r + z.fadeM - 40));
const piece = sh.map.pieces;
const sharedRuns = [{ user: 'u1', adult: true, optIn: true, pieces: piece }, { user: 'u2', adult: true, optIn: true, pieces: piece }, { user: 'u2', adult: true, optIn: true, pieces: piece }, { user: 'teen', adult: false, optIn: true, pieces: piece }, { user: 'u4', adult: true, optIn: false, pieces: piece }];
check('community heatmap: 2 distinct adults (plus a teen and a non-opted-in) show nothing', Z.communityHeat(sharedRuns).size === 0);
check('community heatmap: a third adult who opted in makes the squares show, with a count of people only', (() => { const h = Z.communityHeat([...sharedRuns, { user: 'u3', adult: true, optIn: true, pieces: piece }]); return h.size > 0 && [...h.values()].every(n => n === 3); })());

// Segments
const seg = G.makeSegment(A, 900, 1300, 'Corniche stretch');
check('a segment from points 900–1300 of a run is about 1.2 km long', seg && Math.abs(seg.distM - (A.points[1300] ? T.dist(A.points[900], A.points[1300]) : 0)) < 20, seg?.distM);
const mA = G.matchSegment(seg, A.points), mB = G.matchSegment(seg, B.points);
check('the run it came from matches it; a wobbly repeat matches too', !!mA && !!mB, `${JSON.stringify(mA)} ${JSON.stringify(mB)}`);
check('the parallel run 600 m away does not match', !G.matchSegment(seg, C.points));
const faster = mk(trace({ v: 4 }), 'F', 4);
const eff = G.effortsOn(seg, [A, B, C, faster]);
check('efforts are ranked: the faster run is first', eff.length === 3 && eff[0].runId === 'F' && eff[0].rank === 1, JSON.stringify(eff));
check('a run in the opposite direction does not match', !G.matchSegment(seg, [...A.points].reverse().map((p, i) => ({ ...p, t: A.points[i].t }))));
check('Home Ground: most efforts in 90 days', G.homeGround(eff.map(e => ({ ...e, at: Date.now() }))).holder && !G.homeGround(eff.map(e => ({ ...e, at: Date.now() })), { others: [{ user: 'x', count: 9 }] }).holder);
check('route builder distance and suggestions from your own runs', G.routeDistance([HOME, T.offset(HOME, 1000, 0)]) === 1000 && G.suggestRoutes([A, B, C], HOME)[0].count === 2);

// Social
const S = { profile: adult, runs: [A, B] };
check('social is off by default (no server, no switch)', SO.socialOn(S) === false);
SO.giveKudos(S, 'A'); SO.giveKudos(S, 'A'); SO.addComment(S, 'A', '  nice pacing ');
check('kudos counts once per person; comments are trimmed', SO.feed(S).find(r => r.id === 'A').kudos === 1 && SO.feed(S).find(r => r.id === 'A').comments[0].text === 'nice pacing');
SO.block(S, 'troll'); check('blocked people never appear in the feed', SO.feed(S, [{ id: 'x', user: 'troll', at: 9 }]).every(r => r.user !== 'troll'));
const bc = SO.startBeacon(S, { contacts: ['Mum', 'Sis', 'Friend', 'Extra'], minutes: 60, now: 1000, rng });
check('beacon: up to 3 contacts, timed, revocable', bc.contacts.length === 3 && SO.beaconLive(S, 2000) && !SO.beaconLive(S, 1000 + 61 * 60e3) && (SO.stopBeacon(S), !SO.beaconLive(S, 2000)));
check('beacon is refused for under-18s', !!SO.startBeacon({ profile: teen }, { contacts: ['Mum'] }).error);

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
