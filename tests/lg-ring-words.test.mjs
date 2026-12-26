// Two small additions to the simpler Longevity (QK, 26 Dec 2026): a word that says how much of a ring is measured, so a full
// ring is not read as "healthy", and one short caution inside the Biological Age view. Made-up people only.
// Run: TZ=Asia/Dubai node tests/lg-ring-words.test.mjs
import { homeRings, overviewHTML, renderLgFour, openView, BIO_CAVEAT, RING_WORDS, ringWord } from '../js/lg-ui.js';
import { lgModel } from '../js/lg-model.js';
import { UR } from '../js/ur-cards-dict.js';
import { setContext } from '../js/bloods-context.js';
let fails = 0, n = 0; const ok = (name, c, d) => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== undefined ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); };
const DAY = 864e5, NOW = Date.now(), at = NOW - 5 * DAY, tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const NINE = [['albumin', 43, 'g/L'], ['creat', 88.4, 'µmol/L'], ['glucose', 5, 'mmol/L'], ['crp', 2, 'mg/L'], ['lymphpct', 30, '%'], ['mcv', 90, 'fL'], ['rdw', 13, '%'], ['alp', 70, 'U/L'], ['wbc', 6, '×10⁹/L']];
const rows = list => list.map(([id, v, unit]) => ({ id, value: v, si: v, unit, at, draw: 'g1', drawConfirmed: true, confirmed: true }));
const who = (list = [], lg = {}, x = {}) => ({ profile: { sex: 'female', age: 50, tz }, longevity: { bloods: rows(list) }, lg: { drawAge: { g1: 50 }, ...lg }, readiness: [], ...x });
const ring = (S, k) => homeRings(S, NOW).find(r => r.key === k);

/* ---- the word on the rings ---- */
{ const r = homeRings(who(), NOW);
  ok('nothing measured: no word on any ring', r.length === 4 && r.every(x => !x.word && !/done/i.test(x.label)), r); }
{ const full = ring(who(NINE), 'bio'), part = ring(who(NINE.slice(0, 5)), 'bio');
  ok('Biological Age with all nine results: Done, on the ring and in its spoken name', full.fill === 1 && full.word === 'Done' && / Done\.$/.test(full.label), full);
  ok('Biological Age with five of nine: Part done, on the ring and in its spoken name', part.fill > 0 && part.fill < 1 && part.word === 'Part done' && / Part done\.$/.test(part.label), part); }
{ const f = (fill, status = 'ready') => ringWord('fit', { status }, { fill });
  ok('Fitness Age: Done when full, Part done in between, nothing when empty', f(1) === 'Done' && f(0.4) === 'Part done' && f(0) === ''); }
{ const m = (k, parts = []) => ringWord('met', { detail: { n: k } }, { parts });
  ok('Metabolic counts the five checks: 0 none, 1 to 4 part, 5 done', m(0) === '' && [1, 2, 3, 4].every(k => m(k) === 'Part done') && m(5) === 'Done');
  ok('Metabolic withheld (no parts drawn): no word', ringWord('met', { detail: { n: 5 } }, { fill: 0 }) === ''); }
{ const S = who(NINE); S.lg.metab = {}; S.longevity.bloods.push({ id: 'k', value: 7.2, si: 7.2, unit: 'mmol/L', at, draw: 'g1', drawConfirmed: true, confirmed: true });
  const r = ring(S, 'bio'); ok('an urgent result open: Biological Age is withheld and never says Done', r.fill === 0 && !r.word && !/done/i.test(r.label), r); }
ok('Recovery keeps its score and never gets a word', ringWord('rec', { status: 'ready', value: 100 }, { fill: 1 }) === '' && !ring(who(NINE), 'rec').word);
ok('the words never judge health', Object.values(RING_WORDS).every(w => !/good|healthy|normal|clear|great|safe/i.test(w)));

/* ---- the caution ---- */
const draw = S => { const el = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, dataset: {} }; openView('bio'); renderLgFour(el, { S, now: NOW, tz }); return el.innerHTML; };
let html = ''; try { html = draw(who(NINE)); } catch (e) { html = 'ERR ' + e.message; }
ok('Biological Age view: the line is there once', html.split(BIO_CAVEAT).length === 2 && /lg4-cmp/.test(html), html.slice(0, 300));
ok('it is one short sentence naming illness and hard training', /^Illness or a hard training week can throw this off\.$/.test(BIO_CAVEAT));
{ const S = who(NINE); ok('not on the main Longevity page, and not in the ring on Home', !overviewHTML(lgModel(S, { now: NOW, tz }), { S }).includes('throw this off') && !JSON.stringify(homeRings(S, NOW)).includes('throw this off')); }
{ const S = who(NINE); setContext(S, 'd:g1', { fasted: 'yes', training: 'no', ill: 'yes', biotin: 'no' }, NOW); const h = draw(S); ok('sample already set aside for illness: its own reason shows, not both', /lg4BioSample/.test(h) && !h.includes(BIO_CAVEAT), h.slice(0, 300)); }
{ const S = who(NINE); S.longevity.bloods.push({ id: 'k', value: 7.2, si: 7.2, unit: 'mmol/L', at, draw: 'g1', drawConfirmed: true, confirmed: true }); const h = draw(S); ok('an urgent result leads alone', /needs attention first/.test(h) && !h.includes(BIO_CAVEAT), h.slice(0, 300)); }

/* ---- Urdu drafts ---- */
ok('every new phrase has an Urdu draft', [BIO_CAVEAT, ...Object.values(RING_WORDS)].every(t => /[\u0600-\u06FF]/.test(UR[t] || '')));
console.log(fails ? `lg-ring-words: ${fails} of ${n} FAILED` : `lg-ring-words: all ${n} pass`); process.exit(fails ? 1 : 0);
