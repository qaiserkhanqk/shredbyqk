// Longevity's starting point (15 Dec 2026, launch brief §06): js/lghome.js. Synthetic tiles only.
// Run: node tests/lghome.test.mjs
import { startHere, whatChanged, records, FRESH_DAYS, DEFER_DAYS } from '../js/lghome.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 15, 12).getTime();
const T = (id, o = {}) => ({ id, title: { fitage: 'Fitness age', heart: 'Heart', skin: 'Skin', hair: 'Hair', bloods: 'Blood results', body: 'Body composition', family: 'Family history' }[id], go: { heart: 'vitals', body: 'bodycomp' }[id] || id, at: null, value: null, unit: '', dir: null, ...o });
const fresh = [T('fitage'), T('heart'), T('skin'), T('hair'), T('bloods'), T('family'), { id: 'genes', title: 'Genes', go: null, soon: true }];

// --- next step
const s0 = startHere(fresh, { now: NOW });
check('new account: one useful start that needs no watch or blood test (fitness age)', s0.kind === 'start' && s0.id === 'fitage' && /no watch and no blood test/.test(s0.why) && s0.defer, JSON.stringify(s0));
check('the Genes placeholder is never the next step', !/genes/i.test(JSON.stringify(s0)));
const s1 = startHere(fresh, { now: NOW, deferred: { fitage: NOW + DEFER_DAYS * DAY } });
check('new account, Not now: the next phone-only check (pulse)', s1.kind === 'start' && s1.id === 'heart', JSON.stringify(s1));
const s2 = startHere(fresh, { now: NOW, deferred: { fitage: NOW + DAY, heart: NOW + DAY } });
check('new account, both put off: the page waits quietly, nothing pushed', s2.kind === 'none' && !s2.cta, JSON.stringify(s2));
const look = startHere([T('fitage', { at: NOW - 5 * DAY, value: '31' }), T('bloods', { at: NOW - 2 * DAY, value: '8', look: 2 })], { now: NOW });
check('a reading worth a look comes first, with its reason, and cannot be put off', look.kind === 'look' && look.id === 'bloods' && /outside its range/.test(look.why) && !look.defer, JSON.stringify(look));
const lookDeferred = startHere([T('fitage', { at: NOW - 5 * DAY }), T('bloods', { at: NOW - 2 * DAY, look: 1 })], { now: NOW, deferred: { bloods: NOW + 2 * DAY } });
check('…"Not now" never hides a reading worth a look', lookDeferred.id === 'bloods');
const due = startHere([T('fitage', { at: NOW - 40 * DAY }), T('heart', { at: NOW - 2 * DAY }), T('skin', { at: NOW - 2 * DAY }), T('hair', { at: NOW - 2 * DAY }), T('bloods', { at: NOW - 10 * DAY })], { now: NOW });
check('a check past its re-check time: reason and Not now', due.kind === 'due' && due.id === 'fitage' && /re-check time/.test(due.why) && due.defer, JSON.stringify(due));
const put = startHere([T('fitage', { at: NOW - 40 * DAY }), T('heart', { at: NOW - 2 * DAY }), T('skin', { at: NOW - 2 * DAY }), T('hair', { at: NOW - 2 * DAY }), T('bloods', { at: NOW - 10 * DAY })], { now: NOW, deferred: { fitage: NOW + DEFER_DAYS * DAY } });
check('Not now: the deferred step steps aside for the time being', put.id !== 'fitage', JSON.stringify(put));
const none = startHere([T('fitage', { at: NOW - 2 * DAY }), T('heart', { at: NOW - 2 * DAY }), T('skin', { at: NOW - 2 * DAY }), T('hair', { at: NOW - 2 * DAY }), T('bloods', { at: NOW - 2 * DAY })], { now: NOW });
check('nothing due: "You\'re up to date" with the next check date', none.kind === 'none' && /up to date/.test(none.line) && /Next check due/.test(none.why) && none.nextAt > NOW, JSON.stringify(none));

// --- what changed
const ch = whatChanged([
  T('heart', { at: NOW - 3 * DAY, prevAt: NOW - 20 * DAY, dir: 'down', value: '58', unit: 'bpm resting pulse', source: 'Apple Health' }),
  T('hair', { at: NOW - 10 * DAY, prevAt: NOW - 40 * DAY, dir: 'same', value: '60', unit: 'hairs' }),
  T('body', { at: NOW - 1 * DAY, prevAt: NOW - 8 * DAY, dir: 'up', value: '81', unit: 'kg' }),
  T('fitage', { at: NOW - (FRESH_DAYS + 5) * DAY, prevAt: NOW - 200 * DAY, dir: 'down' }),
], NOW);
check('what changed: at most two, newest first', ch.items.length === 2 && ch.items[0].id === 'body' && ch.items[1].id === 'heart', JSON.stringify(ch.items.map(x => x.id)));
check('…each with its comparison period, freshness and source', ch.items.every(x => / to /.test(x.period) && x.fresh && x.source), JSON.stringify(ch.items));
check('…direction words only, never better or worse', ch.items.every(x => ['Up', 'Down', 'About the same'].includes(x.word)) && !/better|worse|good|bad/i.test(JSON.stringify(ch)));
check('…a stale change (older than the freshness window) is left out', !ch.items.some(x => x.id === 'fitage'));
const nothing = whatChanged([T('heart', { at: NOW - DAY, dir: null })], NOW);
check('not enough readings: says what is missing, lists nothing', nothing.items.length === 0 && /two readings/.test(nothing.missing));
check('a single reading with no earlier one never shows a change', whatChanged([T('skin', { at: NOW - DAY, dir: 'up' })], NOW).items.length === 0);

// --- records
const rows = records([...fresh, T('body', { at: NOW - DAY, value: '80', unit: 'kg' })], { profile: { sex: 'female' } });
check('records: sleep and recovery, blood work, cycle, family history, skin, hair in order', rows.map(r => r.id).slice(0, 6).join(',') === 'sleep,bloods,cycle,family,skin,hair', rows.map(r => r.id).join(','));
check('records: other destinations stay reachable (fitness age, body composition)', rows.some(r => r.id === 'fitage') && rows.some(r => r.go === 'bodycomp'));
check('records: no Genes row', !rows.some(r => /genes/i.test(r.id + r.label)));
check('records: cycle only when it applies', !records(fresh, { profile: { sex: 'male' } }).some(r => r.id === 'cycle'));
check('records: family history follows its own under-18 rule (no tile, no row)', !records(fresh.filter(t => t.id !== 'family'), {}).some(r => r.id === 'family'));
check('records: never a score or an age estimate in a label', rows.every(r => !/score|biological age|years younger/i.test(r.label)));

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
