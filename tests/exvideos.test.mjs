// Exercise demo videos (js/exvideos.js): every mapped exercise exists, nothing shows until a hosting address is set,
// the credit the licence asks for is always shown with the video, and no MP4 is stored in the repository.
// Run: node tests/exvideos.test.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { EX_VIDEOS, VIDEO_CREDIT, videoFor, videoHtml } from '../js/exvideos.js';
import { MEDIA } from '../js/cloud-config.js';
import { LIB } from '../js/library.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ids = Object.keys(EX_VIDEOS);
check('20 exercises have a video', ids.length === 20, `${ids.length}`);
check('every mapped exercise is in the library', ids.every(k => LIB[k]), ids.filter(k => !LIB[k]).join(','));
check('no rehab exercise is mapped (gym demos only)', ids.every(k => !LIB[k]?.rehab));
check('each file is used once, plain lower-case names', new Set(Object.values(EX_VIDEOS)).size === ids.length && Object.values(EX_VIDEOS).every(f => /^[a-z0-9-]+$/.test(f)));
check('no hosting address set: nothing shown', MEDIA.exerciseVideos === '' && videoFor('squat') === null && videoHtml('squat', 'Back Squat', esc) === '');
check('with an address: the right file', videoFor('squat', 'https://media.example/ex/') === 'https://media.example/ex/barbell-back-squat.mp4');
check('exercise without a clip: nothing shown', videoFor('benchDip', 'https://media.example/ex') === null);
const html = videoHtml('legPress', 'Leg Press', esc, 'https://media.example/ex');
check('video comes with the credit and link the licence asks for', html.includes('Exercise video by Your Move') && html.includes('href="https://ymove.app"') && VIDEO_CREDIT.url === 'https://ymove.app');
check('video does not autoplay or preload (data)', /preload="none"/.test(html) && !/autoplay/.test(html));
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => (['node_modules', '.git', 'ios', 'android'].includes(e.name) ? [] : e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
check('no Your Move MP4 is stored in the repository', !walk(root).some(f => f.endsWith('.mp4') && Object.values(EX_VIDEOS).some(n => f.endsWith(`/${n}.mp4`))));
check('app shows the video in "How to do it"', readFileSync(new URL('../js/app.js', import.meta.url), 'utf8').includes('videoHtml(e.k, it.name, esc)'));
console.log(fails ? `${fails} FAILED` : 'exvideos: all pass');
process.exit(fails ? 1 : 0);
