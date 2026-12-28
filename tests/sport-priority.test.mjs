// Performance Lab personalisation (js/sport-priority.js): movement brief 15 Dec 2026, scenarios P04, P05, P06.
// Synthetic data only. Run: NODE_PATH=… TZ=Asia/Dubai node tests/sport-priority.test.mjs
import assert from 'node:assert/strict';
import * as SP from '../js/sport-priority.js';
import { DEPTH } from '../js/sportdepth.js';
import { SPORTS } from '../js/athletes.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const BANNED = /\b(accurate|accuracy|validated|diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|unlock|elevate|revolutionise|game-changer)\b/i;
const clean = (lines, where) => { for (const l of lines) ok(!BANNED.test(l), `${where}: no banned word in "${l}"`); };
const status = (p, q) => p.items.find(i => i.quality === q)?.status;
const reg = SP.registry();
const missing = [];
const need = (sport, role) => { const k = `${sport}:${role}`; if (!reg.roles[k]) { missing.push(k); console.log(`MISSING from registry: ${k}`); return false; } return true; };

// ---------- P05: every registered sport and role, read from the registry ----------
ok(reg.sports.filter(s => s.active).length === Object.keys(DEPTH).length, 'every sport-depth sport is registered and active');
for (const s of SPORTS) for (const r of s.roles) ok(reg.roles[`${s.id}:${r.id}`], `athletes.js role ${s.id}:${r.id} is in the registry`);
for (const [sid, d] of Object.entries(DEPTH)) for (const rid of Object.keys(d.roles)) ok(reg.roles[`${sid}:${rid}`], `sportdepth role ${sid}:${rid} is in the registry`);
for (const s of reg.sports.filter(x => x.active)) {
  for (const r of s.roles) {
    const L = SP.assessmentLayers({ sport: s.id, roles: [r.id] });
    const sportTests = new Set(DEPTH[s.id].tests.map(t => t.id)), fIds = new Set(L.foundations.map(t => t.id));
    ok(L.supported && L.roles.join() === r.key && !L.notes.includes('role not set'), `${r.key}: supported, role recognised`);
    ok(L.demands.every(t => sportTests.has(t.id)), `${r.key}: demands come only from ${s.id}'s own tests (no cross-sport leakage)`);
    ok([...sportTests].every(id => fIds.has(id) || L.demands.some(t => t.id === id)), `${r.key}: every ${s.id} test is a foundation or a demand`);
    ok(L.demands.every(t => t.askedBy.every(a => a.key.startsWith(`${s.id}:`))), `${r.key}: only ${s.id} roles ask for its demands`);
    clean(SP.explainSelection({ sport: s.id, roles: [r.id] }), r.key);
  }
}
// 18 Dec 2026, deliberate change: QK asked for the four martial-arts profiles (wrestling, BJJ, taekwondo, Muay Thai).
// Martial-arts profiles: now real, active sports with their own demands (none borrowed from MMA), nothing pending.
ok(SP.PENDING_SPORTS.length === 0, 'no sport is pending');
for (const id of ['wrestling', 'bjj', 'taekwondo', 'muayThai']) {
  const s = reg.sports.find(x => x.id === id);
  ok(s && s.active !== false && s.status !== 'reviewed-pending' && DEPTH[id], `${id} is an active sport with its own profile`);
  const roleId = s?.roles?.[0]?.id ?? s?.roles?.[0];
  const L = SP.assessmentLayers({ sport: id, roles: [roleId] });
  ok(!L.unsupported && L.demands.every(t => t.askedBy.every(a => a.key.startsWith(`${id}:`))), `${id}: its own demands, none borrowed from MMA`);
}
// Reused role ids are separate roles.
ok(reg.roles['football:gk'] && reg.roles['hockey:gk'] && reg.roles['football:gk'] !== reg.roles['hockey:gk'], 'gk exists in football and hockey as two keys');
const fgk = SP.assessmentLayers({ sport: 'football', roles: ['gk'] }), hgk = SP.assessmentLayers({ sport: 'hockey', roles: ['gk'] });
ok(fgk.demands.some(t => t.id === 'nordic') && !hgk.demands.some(t => t.id === 'nordic'), 'hockey:gk does not inherit football demands (Nordic)');
ok(JSON.stringify(reg.roles['football:gk'].directions) !== JSON.stringify(reg.roles['hockey:gk'].directions), 'each gk keeps its own sport profile');
// Multiple roles merge without duplicates.
const multi = SP.assessmentLayers({ sport: 'cricket', roles: ['batPower', 'keeper'] });
const ids = [...multi.foundations, ...multi.demands].map(t => t.id);
ok(ids.length === new Set(ids).size, 'two roles: no duplicate tests');
ok(multi.roles.length === 2 && multi.foundations.some(t => t.askedBy.length >= 1), 'two roles: both recorded, tests say which role asked');
// Unknown and missing role.
for (const roles of [[], ['notARole']]) {
  const L = SP.assessmentLayers({ sport: 'football', roles });
  ok(L.notes.includes('role not set') && L.foundations.length > 0 && L.demands.length === DEPTH.football.tests.filter(t => !L.foundations.some(f => f.id === t.id)).length, `role ${JSON.stringify(roles)}: foundations + sport demands + "role not set"`);
  ok(L.demands.every(t => t.askedBy.length === 0), `role ${JSON.stringify(roles)}: no role-specific emphasis invented`);
}
// A role id from another sport is not borrowed.
const borrowed = SP.assessmentLayers({ sport: 'tennis', roles: ['wide'] });
ok(borrowed.notes.includes('role not set') && borrowed.roles.length === 0, 'football role "wide" is not accepted for tennis');
// Unknown sport.
const un = SP.assessmentLayers({ sport: 'curling', roles: ['skip'] });
ok(un.unsupported && un.demands.length === 0 && un.foundations.every(t => !t.ref && !t.src), 'sport not in registry: foundations only, unsupported, no borrowed reference values');
// Newly added fake sport injected via an argument.
const fake = { depth: { ...DEPTH, kabaddi: { directions: { linear: 2, cod: 3, lateral: 3, vertical: 1 }, roles: { raider: { linear: 3, cod: 3, lateral: 3, vertical: 1 }, defender: { lateral: 2, cod: 2, vertical: 1, linear: 1 } }, tests: [{ id: 's505', name: '5-0-5 change of direction', unit: 's', ref: 'own trend', src: 'none' }, { id: 'kabaddiBreath', name: 'Raid breath-hold', unit: 's', ref: 'own trend', src: 'none' }] } },
  sports: [...SPORTS, { id: 'kabaddi', name: 'Kabaddi', roles: [{ id: 'raider', name: 'Raider', power: ['skaterBounds'], strength: [], trunk: [], protect: [] }, { id: 'gk', name: 'Not a real kabaddi role' }] }] };
const freg = SP.registry(fake);
ok(freg.roles['kabaddi:raider'] && freg.roles['kabaddi:gk'] && freg.roles['football:gk'], 'injected sport and its roles are registered, keyed by sport');
const kab = SP.assessmentLayers({ sport: 'kabaddi', roles: ['raider'] }, fake);
// 18 Dec 2026, deliberate change: with four combat sports added, 5-0-5 is no longer used by half the sports, so it is a
// demand of the sports that list it rather than a foundation. Was: demands === 'kabaddiBreath' only.
ok(kab.supported && kab.demands.some(t => t.id === 'kabaddiBreath') && kab.demands.every(t => fake.depth.kabaddi.tests.some(x => x.id === t.id)), 'injected sport: its own new test is a demand, and only its own tests are');
ok(kab.demands.every(t => fake.depth.kabaddi.tests.some(x => x.id === t.id) && (t.id === 's505' || !DEPTH.football.tests.some(f => f.id === t.id))), 'injected sport: no football tests leak in (5-0-5 is its own, 18 Dec 2026)');
ok(!SP.assessmentLayers({ sport: 'kabaddi', roles: ['raider'] }).supported, 'without the injected source the fake sport is unsupported');
ok(SP.assessmentLayers({ sport: 'football', roles: ['wide'] }, fake).demands.every(t => t.id !== 'kabaddiBreath'), 'football never picks up the injected sport\'s test');

// ---------- P04: two explosive batters ----------
if (need('cricket', 'batPower')) {
  const A = { lowerPower: { value: 38, baseline: 45, gapPct: 15, validity: 'ok', recentExposure: 'low' }, rotation: { value: 9, baseline: 8.5, gapPct: -6, validity: 'ok', recentExposure: 'medium' }, trunk: { value: 95, baseline: 90, gapPct: -5, validity: 'ok' } };
  const B = { lowerPower: { value: 47, baseline: 45, gapPct: -4, validity: 'ok' }, rotation: { value: 7, baseline: 8.5, gapPct: 18, validity: 'ok', recentExposure: 'low' }, trunk: { value: 95, baseline: 90, gapPct: -5, validity: 'ok' } };
  const pA = SP.priorities({ sport: 'cricket', roles: ['batPower'], measured: A }), pB = SP.priorities({ sport: 'cricket', roles: ['batPower'], measured: B });
  ok(status(pA, 'lowerPower') === 'Develop' && status(pA, 'rotation') === 'Maintain', 'P04 batter A: lower-body gap → Develop; rotation strength → Maintain');
  ok(status(pB, 'rotation') === 'Develop' && status(pB, 'lowerPower') === 'Maintain', 'P04 batter B (opposite): rotation → Develop; lower body → Maintain');
  ok(status(pA, 'trunk') === 'Maintain' && status(pB, 'trunk') === 'Maintain', 'P04: no blanket trunk prescription for power hitters');
  ok(pA.extraVolume === 0 && pB.extraVolume === 0, 'P04: no automatic extra volume');
  ok(status(SP.priorities({ sport: 'cricket', roles: ['batPower'], measured: {} }), 'trunk') === 'Monitor', 'P04: unmeasured trunk is tested, not developed');
  const lines = SP.explainSelection({ sport: 'cricket', roles: ['batPower'], measured: A });
  ok(lines.some(l => /measured lower-body power gap .* moves this up/.test(l)), 'P04: "Your measured lower-body gap moves this up"');
  clean(lines, 'P04');
  // Changing role alone never creates a deficit.
  for (const s of reg.sports.filter(x => x.active)) for (const r of s.roles) {
    const m = { lowerPower: { gapPct: 3, validity: 'ok' }, trunk: { gapPct: -2, validity: 'ok' }, cod: { gapPct: 0, validity: 'ok' } };
    const p = SP.priorities({ sport: s.id, roles: [r.id], measured: m });
    ok(!p.items.some(i => i.status === 'Develop'), `${r.key}: no measured gap ≥ ${SP.GAP_DEVELOP_PCT}% → nothing to Develop`);
  }
  const before = SP.priorities({ sport: 'cricket', roles: ['batPower'], measured: A }), after = SP.priorities({ sport: 'cricket', roles: ['keeper'], measured: A });
  const st = p => JSON.stringify(p.items.map(i => [i.quality, i.status]).sort());
  ok(st(before) === st(after), 'P04: switching batPower → keeper changes no status (role alone never creates a deficit)');
}
// Evidence rules.
const ev = SP.priorities({ sport: 'football', roles: ['wide'], measured: { accel: { gapPct: 30, validity: 'low' }, topSpeed: { gapPct: 25, validity: 'missing' }, cod: { gapPct: null, validity: 'ok' }, hamstring: { gapPct: 6, validity: 'ok' } } });
ok(status(ev, 'accel') === 'Monitor' && ev.items.find(i => i.quality === 'accel').action === 'test', 'low-validity big gap → Monitor (test), never Develop');
ok(status(ev, 'topSpeed') === 'Monitor', 'missing evidence → Monitor');
ok(status(ev, 'cod') === 'Monitor', 'measured but no reference (gap null) → Monitor, not zero');
ok(status(ev, 'hamstring') === 'Monitor', `gap under ${SP.GAP_DEVELOP_PCT}% → Monitor`);
// Budget.
const many = { accel: { gapPct: 20, validity: 'ok' }, cod: { gapPct: 15, validity: 'ok' }, hamstring: { gapPct: 12, validity: 'ok' } };
const b2 = SP.priorities({ sport: 'football', roles: ['wide'], measured: many });
ok(b2.items.filter(i => i.status === 'Develop').length === SP.MAX_DEVELOP && b2.items.find(i => i.quality === 'hamstring').overBudget, 'Develop fits the default budget; the next one waits');
ok(SP.priorities({ sport: 'football', roles: ['wide'], measured: many, budget: { maxDevelop: 1 } }).items.filter(i => i.status === 'Develop').map(i => i.quality).join() === 'accel', 'budget of 1: the biggest measured gap wins');
ok(status(SP.priorities({ sport: 'marathon', roles: ['first'], measured: { grip: { gapPct: 40, validity: 'ok' } } }), 'grip') === 'Deprioritize', 'a quality outside the sport is deprioritised');

// ---------- P06: contrasting roles explain their test selection ----------
const pair = (sport, a, b, check) => {
  if (!need(sport, a) || !need(sport, b)) return;
  const la = SP.assessmentLayers({ sport, roles: [a] }), lb = SP.assessmentLayers({ sport, roles: [b] });
  const ea = SP.explainSelection({ sport, roles: [a] }), eb = SP.explainSelection({ sport, roles: [b] });
  ok(JSON.stringify(ea) !== JSON.stringify(eb), `P06 ${sport}: ${a} and ${b} get different explanations`);
  for (const e of [ea, eb]) ok(e.some(l => /tested because/.test(l)) && e.some(l => /Your own results decide what you train, and they override the role/.test(l)), `P06 ${sport}: test selection explained, and findings override emphasis`);
  clean([...ea, ...eb], `P06 ${sport}`);
  check(la, lb, ea, eb);
};
const asked = (L, key) => [...L.foundations, ...L.demands].filter(t => t.askedBy.some(x => x.key === key)).map(t => t.id);
pair('football', 'gk', 'wide', (gk, w) => {
  ok(asked(gk, 'football:gk').includes('cmj') && !asked(gk, 'football:gk').includes('fly10'), 'P06 goalkeeper: jump asked for, top speed not');
  ok(asked(w, 'football:wide').includes('fly10') && asked(w, 'football:wide').includes('sprint10'), 'P06 winger: sprints asked for');
});
pair('padel', 'left', 'right', (l, r, el) => {
  const byDir = (L, key, id) => [...L.foundations, ...L.demands].find(t => t.id === id)?.askedBy.find(x => x.key === key)?.by;
  ok(byDir(l, 'padel:left', 'cmj') === 'direction' && byDir(r, 'padel:right', 'cmj') !== 'direction', 'P06 padel: left side needs the jump for overheads; right side only through its programme');
  const withHand = SP.assessmentLayers({ sport: 'padel', roles: ['left'], dominantSide: 'R' });
  ok(withHand.dominantSide === 'R', 'P06 padel: left court side keeps a right-handed player right-handed');
  ok(SP.assessmentLayers({ sport: 'padel', roles: ['left'] }).dominantSide === null, 'P06 padel: court side never invents a hand');
  ok(el.some(l => /side of the court, not your hand/.test(l)), 'P06 padel: says court side is not handedness');
});
pair('mma', 'grappler', 'striker', (g, s) => {
  ok(asked(g, 'mma:grappler').includes('deadHang') && !asked(s, 'mma:striker').includes('deadHang'), 'P06 MMA: grappler asked for grip, striker not');
});
pair('boxing', 'out', 'power', (o, p) => {
  ok(asked(o, 'boxing:out').includes('hops'), 'P06 boxing: out-boxer asked for springy ankles (hops)');
  ok(asked(p, 'boxing:power').includes('cmj') && !asked(o, 'boxing:out').includes('cmj'), 'P06 boxing: power puncher asked for the jump, out-boxer not');
});
// Individual findings override emphasis: a goalkeeper with a measured sprint gap develops sprinting.
ok(status(SP.priorities({ sport: 'football', roles: ['gk'], measured: { accel: { gapPct: 20, validity: 'ok' } } }), 'accel') === 'Develop', 'P06: a goalkeeper\'s measured sprint gap is developed even though the role does not emphasise it');
// Restrictions and the return-to-play ladder hold tests back.
const rs = SP.assessmentLayers({ sport: 'football', roles: ['wide'], restrictions: ['cmj', { blocks: ['topSpeed'] }] });
ok(!rs.foundations.some(t => t.id === 'cmj') && !rs.demands.some(t => t.id === 'fly10') && rs.followUps.filter(f => f.reason === 'restricted').length === 2, 'restricted tests move to follow-ups');
const rtp = SP.assessmentLayers({ sport: 'football', roles: ['wide'], season: { phase: 'rtp', week: 1 } });
ok(!rtp.foundations.some(t => t.id === 's505') && rtp.demands.some(t => t.id === 'sprint10'), 'return to play week 1: straight running only (sportdepth rtpOpen)');

console.log(missing.length ? `Missing from the registry (recorded, not invented): ${[...new Set(missing)].join(', ')}` : 'No scenario sport or role missing.');
console.log(`sport-priority: ${n} checks passed`);
