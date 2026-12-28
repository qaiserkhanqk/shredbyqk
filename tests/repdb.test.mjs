// RepDB pictures and the "How to do it" lines for camera lifts (2026-12-11). Run: node tests/repdb.test.mjs
import fs from 'node:fs';
import { LIBRARY, LIB } from '../js/library.js';
import { HOWTO } from '../js/library-howto.js';
import { EX_IMG, IMG_DIR } from '../js/library-img.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const root = new URL('..', import.meta.url).pathname;

const unknown = [...Object.keys(HOWTO), ...Object.keys(EX_IMG)].filter(id => !LIB[id]);
check('every how-to and picture belongs to a library exercise', !unknown.length, unknown.join(', '));
const noHow = LIBRARY.filter(x => !x.guide && !x.rehab);
check('every non-rehab exercise now has a "How to do it" line', !noHow.length, noHow.map(x => x.id).join(', '));
const rehabHow = Object.keys(HOWTO).filter(id => LIB[id].rehab);
check('no unreviewed wording for rehab exercises (existing guides: Physio-approved, signed off by QK 12 Dec 2026)', !rehabHow.length, rehabHow.join(', '));
check('an exercise\'s own guide is never replaced', LIB.nordic.guide.startsWith('Lower yourself as slowly') && LIB.squat.guide === HOWTO.squat);
const texts = Object.values(HOWTO);
check('how-to lines are short (under 170 characters)', texts.every(t => t.length >= 40 && t.length < 170), texts.filter(t => t.length >= 170).join(' | '));
check('no banned words, medical claims or promises', !texts.some(t => /unlock|elevate|revolutionis|game.?changer|guarantee|\bcures?\b|\btreats?\b|\bprevents?\b|in \d+ (days|weeks)/i.test(t)));
check('British spelling in how-to lines', !texts.some(t => /\b(center|color|favorite)\b/i.test(t)));

const files = Object.values(EX_IMG).flat();
const missing = files.filter(f => !fs.existsSync(`${root}${IMG_DIR}${f}.webp`));
check(`every picture file is in ${IMG_DIR}`, !missing.length, missing.slice(0, 5).join(', '));
const onDisk = fs.readdirSync(root + IMG_DIR).filter(f => f.endsWith('.webp'));
const used = new Set(files.map(f => `${f}.webp`));
check('no unused RepDB pictures shipped (in-app use only)', onDisk.every(f => used.has(f)), onDisk.filter(f => !used.has(f)).slice(0, 5).join(', '));
check('library items carry picture paths, start pose first', LIB.squat.img?.[0] === `${IMG_DIR}squat-start.webp` && LIB.squat.img.length === 2);

const html = fs.readFileSync(root + 'index.html', 'utf8');
check('RepDB credit is visible in the app with a link', /Exercise data by <a href="https:\/\/repdb\.co"[^>]*>RepDB \(repdb\.co\)<\/a>/.test(html));
check('native build copies the pictures', /'img'/.test(fs.readFileSync(root + 'tools/build-native-web.mjs', 'utf8')));
const sw = fs.readFileSync(root + 'sw.js', 'utf8');
check('service worker shell lists the new modules', ['js/library-howto.js', 'js/library-img.js'].every(f => sw.includes(`'${f}'`)));
const app = fs.readFileSync(root + 'js/app.js', 'utf8');
check('workout log shows the pictures lazily with alt text', /class="ex-pics"/.test(app) && /loading="lazy"/.test(app) && /start position/.test(app));

if (fails) { console.log(`\n${fails} failing`); process.exit(1); }
console.log('\nall passed');
