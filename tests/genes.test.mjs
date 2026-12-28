// Genes guide and the private note (js/genes.js). Run: node tests/genes.test.mjs
import fs from 'node:fs';
import * as G from '../js/genes.js';
import * as BIO from '../js/biology.js';
import { startHere } from '../js/lghome.js';
import { nextStep } from '../js/lgnext.js';
import * as O from '../js/owner.js';
import { SAFEGUARDS, gate } from '../js/specialist.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const adult = { age: 30, ageBand: '18+' };

// ---- The guide ----
const lines = [...G.EXPLAIN.can, ...G.EXPLAIN.cannot, ...G.EXPLAIN.before];
check('guide: can, cannot and before-you-buy lists, every line with a source', G.EXPLAIN.can.length >= 3 && G.EXPLAIN.cannot.length >= 4 && G.EXPLAIN.before.length >= 3 && lines.every(l => l.text && /PMID \d+|Decree-Law/.test(l.source)));
const words = JSON.stringify([G.EXPLAIN, G.NEVER, G.SEE, G.CONSENT]);
check('guide: no banned word', !/\b(accurate|validated|diagnose[sd]?|treat(s|ed|ment)?|cure[sd]?|unlock|elevate|revolutionise|game-changer)\b/i.test(words), (words.match(/\b(accurate|validated|diagnose|treat|cure)\w*/i) || [])[0]);
check('guide: names no gene or variant and gives no personal risk', !/\b(BRCA|APOE|MTHFR|ACTN3|FTO|rs\d+)\b/.test(words) && !/your risk is|you have a|you carry/i.test(words));
check('guide: says who explains a result, and what the app never does', /genetic counsellor or your doctor/.test(G.SEE) && /does not order gene tests, read DNA files, explain variants or give risk scores/.test(G.NEVER));
check('a gene note carries zero weight', G.WEIGHT === 0);

// ---- The Longevity row: a guide, never a check or a step ----
const tile = BIO.tiles({}).find(t => t.id === 'genes');
check('Genes row opens the guide: not "coming soon", no value, information only', tile.go === 'genes' && tile.soon === false && tile.info === true && tile.value == null && tile.at == null && !/DNA report/.test(tile.sub));
check('Genes is never the next step', nextStep([tile], Date.now()) === null && !/genes/i.test(JSON.stringify(startHere(BIO.tiles({})) || {})));
check('Genes can still be left out', !BIO.tiles({}, { genes: false }).some(t => t.id === 'genes'));

// ---- The note: adults, consent, no raw data ----
const N = { lab: 'City Hospital genetics clinic', date: '2026-11-02', test: 'A heart panel my cardiologist ordered', text: 'They said nothing needs action now and to come back in two years.' };
check('adults only', G.isAdult(adult) && !G.isAdult({ age: 16 }) && !G.isAdult({ ageBand: 'under18' }) && !G.isAdult({}) && !G.validateNote(N, { adult: false, consent: true }).ok);
check('consent is needed', !G.validateNote(N, { adult: true, consent: false }).ok && /Tick all three/.test(G.validateNote(N, { adult: true, consent: false }).error));
const v = G.validateNote(N, { adult: true, consent: true });
check('a plain note is accepted as typed, nothing added', v.ok && JSON.stringify(v.note) === JSON.stringify(N));
check('a lab name is needed, and something about the result', !G.validateNote({ ...N, lab: ' ' }, { adult: true, consent: true }).ok && !G.validateNote({ lab: 'X', text: '', test: '' }, { adult: true, consent: true }).ok);
check('a future date is refused', !G.validateNote({ ...N, date: '2031-01-01' }, { adult: true, consent: true, today: new Date('2026-12-23') }).ok);
check('pasted raw genetic data is refused', [
  'rs429358\t19\t45411941\tCT\nrs7412\t19\t45412079\tCC', '##fileformat=VCFv4.2\n#CHROM POS', 'my results: rs1801133 rs1801131 rs4680 are all there', 'ACGTACGTACGTACGTACGTACGTACGTACGT',
].every(t => !G.validateNote({ ...N, text: t }, { adult: true, consent: true }).ok));
check('ordinary words are not mistaken for raw data', G.validateNote({ ...N, text: 'The counsellor said one change was found and my sister could be checked too.' }, { adult: true, consent: true }).ok);
check('long text is cut to the limits', G.validateNote({ ...N, text: 'a'.repeat(5000) }, { adult: true, consent: true }).note.text.length === G.LIMITS.text);

// ---- The encrypted store ----
const backend = G.memoryBackend(), store = G.geneStore({ backend });
check('empty store reads as nothing', (await store.read()) === null && !(await store.has()));
let threw = null; try { await store.save(v.note, { consent: false }); } catch (e) { threw = e.code; }
check('save without consent is refused', threw === 'NO_CONSENT' && backend.raw.size === 0);
const saved = await store.save(v.note, { consent: true, now: 1000 });
check('save keeps the note with the consent record', saved.consent.version === G.CONSENT_VERSION && saved.consent.at === 1000 && (await store.has()));
const rawStored = JSON.stringify(backend.raw.get('note'));
check('what is stored is ciphertext: no word of the note in it', !/City Hospital|cardiologist|two years/.test(rawStored) && /"iv"/.test(rawStored));
check('the key cannot be exported', backend.raw.get('key').extractable === false);
check('read returns exactly what was saved', JSON.stringify((await store.read()).note) === JSON.stringify(N));
check('another key cannot read it', await (async () => { const b2 = G.memoryBackend(); b2.raw.set('note', backend.raw.get('note')); const s2 = G.geneStore({ backend: b2 }); await s2.save({ lab: 'x', text: 'y' }, { consent: true }); b2.raw.set('note', backend.raw.get('note')); try { await s2.read(); return false; } catch { return true; } })());
check('delete removes the note AND the key, and says so', (await store.remove()) === true && backend.raw.size === 0 && (await store.read()) === null);
let noCrypto = null; try { await G.geneStore({ backend: G.memoryBackend(), subtle: null }).save(v.note, { consent: true }); } catch (e) { noCrypto = e.code; }
check('no WebCrypto → nothing is saved (no plain-text fallback)', noCrypto === 'CRYPTO_UNAVAILABLE' && G.geneStore({ backend: G.memoryBackend(), subtle: null }).available() === false);

// ---- Kept apart from the main record ----
const src = read('js/genes.js') + read('js/genes-ui.js');
check('the note never touches the main record, the network or a file', !/X\.S\.\w+\s*(\|\|)?=|S\.gene|persist\(|fetch\(|XMLHttpRequest|sendBeacon|type="file"|localStorage/.test(src.replace(/\/\/.*$/gm, '')));
check('the database is classified as personal and deleted by "Delete all my data"', O.STORES['personal-db'].includes(G.DB_NAME) && new RegExp(`const APP_DBS = \\[[^\\]]*'${G.DB_NAME}'`).test(read('js/app.js')));
check('no gene key in the main record inventory', !Object.values(O.PERSONAL).flat().some(k => /gene/i.test(k)));
check('specialist safeguards are untouched: all still off, raw files still refused', SAFEGUARDS.every(s => s.ok === false) && gate({ name: 'genome_data.txt' }).accept === false && gate({ name: 'report.pdf' }).accept === false);
check('new files are in the service worker precache', /'js\/genes\.js'/.test(read('sw.js')) && /'js\/genes-ui\.js'/.test(read('sw.js')));

// ---- The review pack matches the code ----
const pack = read('docs/clinical-review/genes.md');
check('pack: every guide line and consent line is in docs/clinical-review/genes.md', [...lines.map(l => l.text), ...G.CONSENT, G.SEE, G.NEVER].every(t => pack.includes(t)));
check('pack: blank reviewer lines, none filled in', (pack.match(/Reviewed by: _{10,}/g) || []).length >= 2 && !/Reviewed by: [A-Za-z]/.test(pack));

// Home and pharmacy kits (build 2, item 11; 23 Dec 2026)
{ const K = G.HOME_KIT, all = [...K.can, ...K.cannot, ...K.here, ...K.next], text = JSON.stringify(K);
  check('kits: can, cannot, in this app and what to do, every line with a source', K.can.length >= 2 && K.cannot.length >= 3 && K.here.length >= 2 && K.next.length >= 2 && all.every(l => l.text && /PMID \d+|Decree-Law|Product rule/.test(l.source)));
  check('kits: the 4 in 10 figure cites the paper it comes from', K.cannot.some(l => /4 in 10/.test(l.text) && /29565420/.test(l.source)));
  check('kits: the UAE line cites the Decree-Law and makes no promise about any seller', K.next.some(l => /written consent, counselling and a licensed lab/.test(l.text) && /Decree-Law No\. 49 of 2023/.test(l.source)) && !/illegal|banned|approved|legal\b/i.test(text));
  check('kits: says raw data files are never read here, and why', K.here.some(l => /does not read kit results or raw data files/.test(l.text)));
  check('kits: every sentence is 20 words or fewer', all.every(l => l.text.split(/[.!?]\s+/).every(x => x.trim().split(/\s+/).length <= 20)), all.map(l => l.text).find(t => t.split(/[.!?]\s+/).some(x => x.trim().split(/\s+/).length > 20)));
  check('kits: no banned word, no gene or variant named, no personal risk', !/\b(accurate|validated|diagnose[sd]?|treat(s|ed|ment)?|cure[sd]?|unlock|elevate|revolutionise|game-changer)\b/i.test(text) && !/\b(BRCA|APOE|MTHFR|ACTN3|FTO|rs\d+)\b/.test(text) && !/your risk is|you have a|you carry/i.test(text));
  check('kits: pasted raw DNA is still refused', G.looksRaw('rs429358 rs7412 rs1801133') && !G.validateNote({ lab: 'A lab', text: 'rs429358 CT rs7412 CC rs1801133 AG' }, { adult: true, consent: true }).ok);
  check('kits: the wording is in the review sheet, reviewer blank', all.every(l => pack.includes(l.text)) && /genes\.kit\.cannot\.1/.test(pack));
  check('kits: the Genes screen shows the section, folded', /id="gnKits"/.test(read('js/genes-ui.js')));
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
