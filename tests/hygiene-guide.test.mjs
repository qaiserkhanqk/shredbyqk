// Care guides structure (js/hygiene-guide.js), master brief 23 Dec 2026, section 08 D last bullet, journey 11.
// Run: TZ=Asia/Dubai node tests/hygiene-guide.test.mjs
import fs from 'node:fs';
import * as G from '../js/hygiene-guide.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 400)}`}`); };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

ok('nine topics, in the agreed order', G.TOPICS.map(t => t.id).join() === 'firstPeriods,products,changingWashing,reusable,disposal,exerciseSwimming,schoolTravel,skinIrritation,getHelp');
ok('each topic has exactly the agreed fields', G.TOPICS.every(t => Object.keys(t).sort().join() === 'body,bodyUr,id,reviewed,source,title,titleUr'));
ok('no guidance text has been written: every body is null', G.TOPICS.every(t => t.body === null && t.reviewed === null));
ok('the register is empty', Array.isArray(G.REVIEWED) && G.REVIEWED.length === 0);
const brief = read('docs/briefs/QK-Claude-Master-Prompt-2026-12-23.txt');
ok('every source is a WHO or NHS page from the brief\'s Appendix B', G.TOPICS.every(t => /^https:\/\/www\.(who\.int|nhs\.uk)\//.test(t.source) && brief.includes(t.source)), G.TOPICS.map(t => t.source));
ok('every topic has an Urdu title in Urdu script', G.TOPICS.every(t => /[\u0600-\u06FF]/.test(t.titleUr) && !/[A-Za-z]/.test(t.titleUr)));
ok('Urdu uses aap, never tum or tu', G.TOPICS.some(t => /آپ/.test(t.titleUr)) && !G.TOPICS.some(t => /(^|\s)(تم|تو|تمہیں|تمہارا|تیرا)(\s|$)/.test(t.titleUr)));

// --- Unreviewed: the pending line and the source link, never a body.
for (const t of G.TOPICS) {
  const v = G.view(t.id), h = G.render(t.id);
  ok(`${t.id}: pending line and link, no body`, v.live === false && v.body === null && v.pending === 'This guide is being checked by a health professional' && h.includes(G.PENDING_LINE) && h.includes(`href="${t.source}"`) && h.includes('rel="noopener noreferrer"'), h);
}
// 23 Dec 2026, deliberate change (journey 11): the Urdu view now shows the pending line and the link text in Urdu, and each
// topic has its own slot for reviewed Urdu wording (bodyUr). Nothing else was relaxed: still no body until a signed review.
ok('Urdu view: Urdu title, marked rtl, pending line still shown (no Urdu medical text)', G.view('products', { lang: 'ur' }).title === 'ماہواری کی مصنوعات' && /lang="ur" dir="rtl"/.test(G.render('products', { lang: 'ur' })) && G.render('products', { lang: 'ur' }).includes(G.PENDING_LINE_UR) && G.view('products', { lang: 'ur' }).body === null && !/[A-Za-z]/.test(G.render('products', { lang: 'ur' }).replace(/<[^>]+>/g, ' ')));
ok('an unknown topic shows nothing', G.view('nope') === null && G.render('nope') === '');
ok('in the register but with no wording: still pending', G.view('products', { reviewed: ['products'] }).live === false);

// --- The renderer shows a body only for a topic that is in the register AND has wording (test-only stub topic).
const real = G.TOPICS.find(t => t.id === 'products');
ok('topics are frozen: wording cannot be slipped in at run time', (() => { try { real.body = 'x'; } catch { /* strict mode throws */ } return real.body === null; })());

// --- Discreet by design.
ok('neutral screen title', G.SCREEN_TITLE === 'Care guides' && !/period|menstru/i.test(G.SCREEN_TITLE));
ok('never a notification or lock-screen line', G.NOTIFY === null);
ok('no images are requested', G.PHOTOS === false && !/<img|type="file"|capture=|<input/i.test(G.TOPICS.map(t => G.render(t.id)).join('')));
const src = read('js/hygiene-guide.js');
ok('the module stores and sends nothing', !/localStorage|indexedDB|fetch\(|Notification|persist|navigator\./.test(src.replace(/\/\/.*$/gm, '')));
ok('no topic id or title is in the sync code', !/hygiene-guide|firstPeriods|changingWashing/.test(read('js/sync.js')));
ok('the menu gives titles only', G.menu().length === 9 && G.menu({ lang: 'ur' }).every(m => /[\u0600-\u06FF]/.test(m.title)) && G.menu().every(m => Object.keys(m).join() === 'id,title'));
ok('no banned word', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*)\b/i.test(G.TOPICS.map(t => t.title).join(' ') + G.PENDING_LINE + G.SCREEN_TITLE));
const sheet = read('docs/clinical-review/cycle.md');
ok('the topics are listed for review in docs/clinical-review/cycle.md', sheet.includes('Hygiene guide topics awaiting reviewed wording') && G.TOPICS.every(t => sheet.includes('`' + t.id + '`')));

console.log(fail ? `hygiene-guide: ${fail} of ${pass + fail} FAILED` : `hygiene-guide: all ${pass} pass`);
process.exit(fail ? 1 : 0);
