// Audit A02, A03, A04, A10 and A12 (26 Dec 2026): an empty hair count is refused, "Copied" is said only after it worked,
// the first photo is the earliest picture that exists, two photos are paired only when taken the same way, and a gene
// note cannot hold a day that does not exist. Invented records.
// Run: node tests/lf-coach-hair.test.mjs   (TZ=Asia/Dubai and TZ=Asia/Karachi)
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import * as H from '../js/hair.js';
import * as C from '../js/skin-compare.js';
import * as G from '../js/genes.js';
let fails = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass ? '  — ' + JSON.stringify(got)?.slice(0, 400) : ''}`); };
const T = (d, h = 9) => new Date(2026, 11, d, h).getTime(), ui = readFileSync(new URL('../js/hair-ui.js', import.meta.url), 'utf8');

// A02
const had = H.logCount([], 17, T(22));
ok('empty, spaces, null, undefined and true are not counts', ['', '  ', '\n', null, undefined, true, [], NaN].every(v => H.logCount(had, v, T(23)) === null));
ok('the count of 17 is untouched', had.length === 1 && had[0].n === 17, had);
ok('0 is a count, as a number and as typed', H.logCount(had, 0, T(23)).at(-1).n === 0 && H.logCount(had, '0', T(23)).at(-1).n === 0);
ok('17 and 500 are saved, 501 and -1 are refused', H.logCount([], '17', T(23))[0].n === 17 && H.logCount([], '500', T(23))[0].n === 500 && H.logCount([], '501', T(23)) === null && H.logCount([], '-1', T(23)) === null);
ok('saving twice in one week keeps one reading, and it reloads the same', JSON.stringify(JSON.parse(JSON.stringify(H.logCount(H.logCount([], '17', T(22)), '17', T(23))))) === JSON.stringify([{ at: T(23), n: 17 }]));
ok('the screen goes back to the box when it is refused', /if \(!next\) \{ \$\('#hrCount'\)\.focus\(\)/.test(ui));

// A03
let wrote = '';
ok('copied: true only after the phone accepted it', await H.copyText('note', { writeText: async t => { wrote = t; } }) === true && wrote === 'note');
ok('refused by the phone: false', await H.copyText('note', { writeText: async () => { throw new Error('denied'); } }) === false);
ok('no clipboard at all: false', await H.copyText('note', null) === false && await H.copyText('note', {}) === false);
ok('the hair screen says "Copied" in one place, after that check, and has a box to copy from', (ui.match(/'Copied/g) || []).length === 1 && /if \(await H\.copyText\(text\)\) \{[^\n]*'Copied/.test(ui) && /id="hrLbText"[^>]*readonly/.test(ui) && !/clipboard\?*\.writeText/.test(ui));

// A04
const ph = (id, d, light, view, kept = true) => ({ id, at: T(d), light, ...(view ? { view } : {}), kept }), on = (...ids) => p => ids.includes(p.id);
ok('no photos: nothing to show', (r => !r.first && !r.last && !r.guard && r.lost === 0)(C.hairPair([], () => true)) && !C.hairPair(undefined).last);
const a = C.hairPair([ph('a', 1, 110, 'parting', false), ph('b', 10, 112, 'parting')], on('b'));
ok('a first photo that was never saved is not the baseline; one photo is no pair', a.last.id === 'b' && a.first === null && a.guard === null && a.lost === 0, a);
const b = C.hairPair([ph('a', 1, 110, 'parting', false), ph('b', 10, 112, 'parting'), ph('c', 20, 111, 'parting')], on('b', 'c'));
ok('with two saved after it, the earliest saved one is first', b.first.id === 'b' && b.last.id === 'c' && b.guard.ok, b);
const l = C.hairPair([ph('b', 10, 112, 'parting'), ph('c', 20, 111, 'parting'), ph('d', 24, 111, 'parting')], on('c', 'd'));
ok('a picture lost from the phone is skipped and counted', l.first.id === 'c' && l.last.id === 'd' && l.lost === 1, l);
ok('all pictures lost: none shown', (r => !r.last && r.lost === 2)(C.hairPair([ph('b', 10, 112), ph('c', 20, 111)], () => false)));
ok('records out of order still give the earliest', C.hairPair([ph('c', 20, 111, 'crown'), ph('b', 10, 112, 'crown')], () => true).first.id === 'b');

// A10
const g = (x, y) => C.hairPair([x, y], () => true).guard;
ok('view not recorded: not compared, and it says why', !g(ph('a', 1, 110), ph('b', 9, 110, 'parting')).ok && g(ph('a', 1, 110), ph('b', 9, 110, 'parting')).reasons.includes(C.REASONS.viewUnknown));
ok('light changed: not compared', (r => !r.ok && r.reasons.join() === C.REASONS.light)(g(ph('a', 1, 110, 'parting'), ph('b', 9, 175, 'parting'))));
ok('another view: not compared', g(ph('a', 1, 110, 'crown'), ph('b', 9, 110, 'parting')).reasons.join() === C.REASONS.view);
ok('same view and light: compared', g(ph('a', 1, 110, 'parting'), ph('b', 9, 114, 'parting')).ok);
const v = C.hairPair([ph('a', 1, 110, 'crown'), ph('b', 5, 110, 'parting'), ph('c', 9, 112, 'parting')], () => true);
ok('the latest is put next to the earliest of the same view', v.first.id === 'b' && v.guard.ok && v.saved.length === 3, v);
ok('the screen pairs two only behind that check, and keeps every saved photo to look at', /pr\.first && pr\.guard\.ok \? `<div class="sk-pair">/.test(ui) && /id="hrGallery"/.test(ui) && /data-hrview/.test(ui));

// A12
const note = date => G.validateNote({ lab: 'Test', date, text: 'Made-up note' }, { consent: true, adult: true, today: new Date(2028, 5, 1) });
ok('31 February, 30 February, month 13, month 00, day 00 and 31 April are refused', ['2026-02-31', '2026-02-30', '2026-13-01', '2026-00-10', '2026-04-00', '2026-04-31'].every(d => note(d).ok === false), ['2026-02-31', '2026-13-01'].map(note));
ok('29 February: refused in 2026, kept in 2028; 28 February kept in both', !note('2026-02-29').ok && note('2028-02-29').note?.date === '2028-02-29' && note('2026-02-28').ok && note('2028-02-28').ok);
ok('a pasted date in another form is refused, not dropped without a word', !note('31/02/2026').ok && !note('2026-2-3').ok && !note('tomorrow').ok);
ok('no date is still allowed, and a future date is still refused', note('').ok && note('').note.date === '' && /future/.test(note('2028-06-02').error || ''));
const store = G.geneStore({ backend: G.memoryBackend(), subtle: webcrypto.subtle, random: k => webcrypto.getRandomValues(new Uint8Array(k)) });
await store.save({ lab: 'Test', date: '2026-02-31', test: '', text: 'Made-up' }, { consent: true });
const back = await store.read(); ok('an entry saved earlier with an impossible date comes back without the date, and nothing else is lost', back.note.date === '' && back.note.text === 'Made-up' && !!back.consent, back);
console.log(`\nlf-coach-hair: ${n - fails} PASS, ${fails} FAIL`); process.exitCode = fails ? 1 : 0;
