// Journey 11 (docs/founder/2026-12-23/acceptance-journeys.md): menstrual product guidance in Urdu on a shared phone.
// BLOCKED ON A CLINICIAN: no guide wording has been reviewed (js/hygiene-guide.js REVIEWED is empty, every body is null),
// so the success path "reviewed content shows in Urdu" cannot happen yet. This file walks every prerequisite that is
// safe to prove today, as two synthetic members ("account A" and "account B") on one phone, through the real modules:
// js/hygiene-guide.js, js/skin-entry-ui.js (the Care guides screen, driven with a small stand-in for the page),
// js/skin-entry.js, js/cycle/setup-ui.js, js/cycle/store.js + model.js (the encrypted cycle record), js/owner.js,
// js/scanprivacy.js. No browser, no network.
// 23 Dec 2026, deliberate change (journey 11): the Urdu view now shows the pending line and the link text in Urdu, and each
// topic has its own slot for reviewed Urdu wording (bodyUr). Nothing else was relaxed: still no body until a signed review.
// Checks whose name starts with GAP: are things the journey requires that the code does not do today. They fail on purpose.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/journey-11-urdu-guide-shared-phone.test.mjs
//      and the same with TZ=Asia/Karachi.
import fs from 'node:fs';

/* ---- A stand-in for the page and for device storage, set up before the screen module is loaded ---- */
const handlers = {}, root = { innerHTML: '', addEventListener: (type, fn) => { handlers[type] = fn; } };
globalThis.document = { querySelector: q => (q === '#shRoot' ? root : null) };
const lsLog = [], lsData = new Map();
const ls = {
  getItem: k => { lsLog.push(['get', k]); return lsData.has(k) ? lsData.get(k) : null; },
  setItem: (k, v) => { lsLog.push(['set', k]); lsData.set(k, String(v)); },
  removeItem: k => { lsLog.push(['remove', k]); lsData.delete(k); },
  key: i => [...lsData.keys()][i] ?? null, get length() { return lsData.size; },
};
Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true, writable: true });
const net = []; globalThis.fetch = async (...a) => { net.push(a); throw new Error('no network in this test'); };

lsData.set('shred_proto_flags_v1', '{"urduScreens":true}'); // 30 Dec 2026: Urdu screens ship paused (js/urdu-pause.js); this journey is about them
const G = await import('../js/hygiene-guide.js');
const UI = await import('../js/skin-entry-ui.js');
const E = await import('../js/skin-entry.js');
const CS = await import('../js/cycle/setup-ui.js');
const { cleanSetup } = await import('../js/cycle/status.js');
const { REGULARITY } = await import('../js/cycle/status-rules.js');
const ST = await import('../js/cycle/store.js');
const M = await import('../js/cycle/model.js');
const O = await import('../js/owner.js');
const P = await import('../js/scanprivacy.js');

let pass = 0, fail = 0, gaps = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; if (!c && /^GAP:/.test(n)) gaps++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 500)}`}`); };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const URDU = /[\u0600-\u06FF]/, LATIN = /[A-Za-z]/;
const DISRESPECT = /(^|\s)(تم|تو|تمہیں|تمہارا|تمہاری|تمہارے|تیرا|تیری|تجھے)(\s|$)/;
const PERIOD_WORDS = /period|menstru|ماہواری|حیض/i;

/** Tap a button the screen has drawn. Fails loudly if that button is not on the screen. */
function tap(attr, value) {
  if (!root.innerHTML.includes(`data-${attr}="${value}"`)) throw new Error(`button data-${attr}="${value}" is not on the screen`);
  const hit = { dataset: { [attr]: value, ...(attr === 'shyes' ? { v: 'yes' } : {}) } };
  handlers.click({ target: { closest: sel => (sel === `[data-${attr}]` ? hit : null), dataset: {} } });
}
const visible = () => root.innerHTML;

/* ================= 1. The guide's structure, in English and in Urdu ================= */
ok('nine topics, and "Period products" is one of them', G.TOPICS.length === 9 && G.topicOf('products')?.title === 'Period products');
ok('every topic has an English title and an Urdu title in Urdu script', G.TOPICS.every(t => t.title && LATIN.test(t.title) && URDU.test(t.titleUr) && !LATIN.test(t.titleUr)), G.TOPICS.map(t => t.titleUr));
ok('Urdu titles and the Urdu screen title never use tum or tu', [...G.TOPICS.map(t => t.titleUr), G.SCREEN_TITLE_UR].every(t => !DISRESPECT.test(t)));
ok('where a pronoun is used it is aap', G.TOPICS.filter(t => /آپ/.test(t.titleUr)).length >= 1);
ok('topic ids are unique and titles are unique in both languages (no topic listed twice)', [t => t.id, t => t.title, t => t.titleUr].every(f => new Set(G.TOPICS.map(f)).size === G.TOPICS.length));
const menuEn = G.menu({ lang: 'en' }), menuUr = G.menu({ lang: 'ur' });
ok('the menu carries titles only, in the same order in both languages', menuEn.length === 9 && menuUr.map(m => m.id).join() === menuEn.map(m => m.id).join() && [...menuEn, ...menuUr].every(m => Object.keys(m).join() === 'id,title'));
ok('the Urdu menu is in Urdu script', menuUr.every(m => URDU.test(m.title) && !LATIN.test(m.title)));

/* ================= 2. Titles only until reviewed wording exists ================= */
ok('BLOCKED ON A CLINICIAN: the reviewed register is empty', Array.isArray(G.REVIEWED) && G.REVIEWED.length === 0, G.REVIEWED);
ok('BLOCKED ON A CLINICIAN: no guidance wording exists in the code, in either language', G.TOPICS.every(t => t.body === null && t.reviewed === null));
for (const lang of ['en', 'ur']) {
  const vs = G.TOPICS.map(t => G.view(t.id, { lang }));
  ok(`${lang}: every topic shows the pending line and no body`, vs.every(v => v.live === false && v.body === null && v.pending === (lang === 'ur' ? G.PENDING_LINE_UR : G.PENDING_LINE) && v.lang === lang), vs.filter(v => v.live));
  const htmls = G.TOPICS.map(t => G.render(t.id, { lang }));
  ok(`${lang}: each topic card is its title, the pending line and one link to WHO or NHS`, htmls.every((h, i) => h.includes('data-guide-pending') && (h.match(/<a /g) || []).length === 1 && /href="https:\/\/www\.(who\.int|nhs\.uk)\//.test(h) && h.includes(lang === 'ur' ? G.TOPICS[i].titleUr : G.TOPICS[i].title)));
  ok(`${lang}: no card holds advice (nothing beyond title, pending line and link text)`, htmls.every((h, i) => { const text = h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); const t = G.TOPICS[i]; const who = /who\.int/.test(t.source); return text === (lang === 'ur' ? `${t.titleUr} ${G.PENDING_LINE_UR}۔ ${who ? 'عالمی ادارۂ صحت' : 'این ایچ ایس'} کا صفحہ پڑھیں` : `${t.title} ${G.PENDING_LINE}. Read the ${who ? 'WHO' : 'NHS'} page`); }), htmls[1]);
}
ok('a topic put in the register with no wording still shows the pending line', G.view('products', { lang: 'ur', reviewed: ['products'] }).live === false && G.view('products', { lang: 'ur', reviewed: ['products'] }).body === null);
ok('wording cannot be slipped into a topic at run time', (() => { const t = G.topicOf('products'); try { t.body = 'x'; } catch { /* frozen */ } return t.body === null && Object.isFrozen(t) && Object.isFrozen(G.TOPICS) && Object.isFrozen(G.REVIEWED); })());
ok('the Urdu title is marked right-to-left', /<b lang="ur" dir="rtl">ماہواری کی مصنوعات<\/b>/.test(G.render('products', { lang: 'ur' })));
// The success path needs somewhere to put reviewed Urdu wording. Today a topic has ONE body field for both languages.
ok('GAP: each topic can hold reviewed wording in Urdu as well as in English (a second body field, or a body per language)', G.TOPICS.every(t => Object.keys(t).some(k => /^body.?ur$/i.test(k)) || (t.body && typeof t.body === 'object')), Object.keys(G.TOPICS[1]));
ok('GAP: in the Urdu view the "being checked" line and the link text are in Urdu too', (() => { const text = G.render('products', { lang: 'ur' }).replace(/<[^>]+>/g, ' '); return !LATIN.test(text); })(), G.render('products', { lang: 'ur' }).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());

/* ================= 3. Account A opens Care guides on the shared phone and picks the products topic in Urdu ================= */
const A = 'acct-a-synthetic', B = 'acct-b-synthetic';
const S = { profile: { name: '', sex: 'female' }, food: { lang: 'ur' } }; // Urdu is the language she chose in the app (Food screen switch, S.food.lang)
const calls = { persist: 0, toast: [], go: [], tell: [] };
const ctxFor = (state, owner) => ({ S: state, persist: () => { calls.persist++; }, toast: t => calls.toast.push(t), go: to => calls.go.push(to), cycleOn: () => true, tellCycle: cyc => { calls.tell.push(cyc); CS.holdAlso(cyc, owner); } });
UI.initSkinEntry(ctxFor(S, A)); UI.renderSkinEntry();
const S0 = JSON.stringify(S), ls0 = lsLog.length, keys0 = O.personalKeys(S).join();
ok('the screen opens on its four choices, with a neutral "Care guides" button', /id="shChoices"/.test(visible()) && />Care guides</.test(visible()) && !PERIOD_WORDS.test(G.SCREEN_TITLE) && !PERIOD_WORDS.test(G.SCREEN_TITLE_UR));
ok('the home screen of Skin and hair does not show the word period or a guide topic', !PERIOD_WORDS.test(visible()) && !G.TOPICS.some(t => visible().includes(t.titleUr) || (t.id !== 'getHelp' && visible().includes(t.title))));
tap('sh', 'guides');
ok('Care guides shows nine topic buttons and a language choice', (visible().match(/data-shtopic="/g) || []).length === 9 && /data-shlang="en"/.test(visible()) && /data-shlang="ur"/.test(visible()));
ok('GAP: with Urdu already chosen in the app (S.food.lang = "ur"), Care guides opens in Urdu without asking her language again', visible().includes(G.SCREEN_TITLE_UR) && /aria-pressed="true" data-shlang="ur"/.test(visible()), visible().slice(0, 260));
tap('shlang', 'ur');
ok('after she taps Urdu: the screen title and all nine topics are in Urdu, right-to-left', visible().includes(`<b lang="ur" dir="rtl">${G.SCREEN_TITLE_UR}</b>`) && G.TOPICS.every(t => visible().includes(`>${t.titleUr}</button>`)) && (visible().match(/data-shtopic="[a-zA-Z]+" aria-pressed="false" lang="ur" dir="rtl"/g) || []).length === 9, visible().slice(0, 300));
tap('shtopic', 'products');
const topicHTML = visible().slice(visible().indexOf('id="shTopic"'));
ok('the products topic opens with its Urdu title', /id="shTopic"/.test(visible()) && topicHTML.includes('ماہواری کی مصنوعات') && /data-shtopic="products" aria-pressed="true"/.test(visible()));
ok('refusal path (today\'s real state): "This guide is being checked by a health professional", and no advice', (topicHTML.includes(`${G.PENDING_LINE_UR}۔`) || topicHTML.includes(`${G.PENDING_LINE}.`)) && topicHTML.includes('data-guide-pending') && !/white-space:pre-wrap/.test(topicHTML));
ok('only one topic is open at a time', (visible().match(/data-guide="/g) || []).length === 1);
ok('no photo is asked for, accepted or shown anywhere on Care guides', G.PHOTOS === false && !/<img|<input|type="file"|capture=|<video|<canvas|getUserMedia/i.test(visible()), visible().match(/<img|<input|type="file"|capture=/i));
ok('no question is asked on the guide (no form, no yes/no, no text box)', !/<form|<textarea|<select|data-shyes|role="radio"/i.test(visible()));
ok('the outside link opens without passing where she came from', /rel="noopener noreferrer"/.test(topicHTML) && !/[?&](topic|id|uid|lang)=/.test(topicHTML));

/* ---- Expected data writes: none ---- */
ok('reading the guide wrote nothing to her record', JSON.stringify(S) === S0, JSON.stringify(S));
ok('reading the guide did not save, toast, navigate or tell the cycle diary', calls.persist === 0 && calls.toast.length === 0 && calls.go.length === 0 && calls.tell.length === 0, calls);
ok('reading the guide did not touch device storage', lsLog.length === ls0, lsLog.slice(ls0));
ok('reading the guide made no network request', net.length === 0, net);
ok('reading a guide adds no personal record to the phone (nothing new for the owner check to protect)', O.personalKeys(S).join() === keys0 && !('skinHair' in S), O.personalKeys(S));

/* ---- No duplicate questions ---- */
tap('sh', 'home');
tap('sh', 'guides');
ok('GAP: back and into Care guides again in the same visit: her Urdu choice is kept, she is not asked her language twice', visible().includes(G.SCREEN_TITLE_UR), visible().slice(0, 200));
ok('coming back shows no topic left open from before', !/id="shTopic"/.test(visible()) && !/aria-pressed="true" data-shtopic|data-shtopic="[a-zA-Z]+" aria-pressed="true"/.test(visible()));
ok('each language button and each topic button appears exactly once', ['en', 'ur'].every(l => (visible().match(new RegExp(`data-shlang="${l}"`, 'g')) || []).length === 1) && G.TOPICS.every(t => (visible().match(new RegExp(`data-shtopic="${t.id}"`, 'g')) || []).length === 1));
ok('the report form asks a shared follow-up once, not once per concern', E.followUpsFor(['shedding', 'thinning']).length === 1 && E.followUpsFor(['irritation', 'scalpDiscomfort']).length === 1 && Object.keys(E.FOLLOW_UPS).length === new Set(Object.values(E.FOLLOW_UPS)).size);
const setupHTML = CS.setupHTML({});
ok('the cycle set-up asks its three questions once each', (setupHTML.match(/class="about-q"/g) || []).length === 3 && ['contraception', 'affects', 'regularity'].every(q => new Set((setupHTML.match(new RegExp(`data-cysetup="${q}" data-val="[^"]+"`, 'g')) || [])).size === (setupHTML.match(new RegExp(`data-cysetup="${q}"`, 'g')) || []).length));

/* ================= 4. A's cycle answers wait for A only ================= */
// A reports irregular periods on the Skin and hair screen and taps "Tell my cycle diary" (her own tap).
UI.renderSkinEntry(); tap('sh', 'log'); tap('sharea', 'cycle'); tap('shconcern', 'irregularPeriods'); tap('sh', 'save');
ok('A\'s report is saved on this phone, with the offer to tell her cycle diary', S.skinHair?.reports?.length === 1 && calls.persist === 1 && /data-sh="tellcycle"/.test(visible()) && visible().includes(E.CYCLE_TELL.title));
ok('nothing is passed to the cycle diary before her tap', calls.tell.length === 0 && CS.takePending(A) === null);
tap('sh', 'tellcycle');
ok('her tap passes one answer only: cycle is usually irregular', calls.tell.length === 1 && JSON.stringify(calls.tell[0]) === '{"regularity":"irregular"}' && calls.go.at(-1) === 'cycle');
ok('the held answer was not written to device storage', !lsLog.some(([op, k]) => op === 'set' && k === CS.PENDING_KEY) && !lsData.has(CS.PENDING_KEY), lsLog);
// A's sign-up answers and the skin-screen answer are one hold for A; the cycle diary then shows the answer, so it is not asked again.
CS.holdPending({ contraception: Object.keys((await import('../js/cycle/status-rules.js')).CONTRACEPTION)[0], affects: [] }, A);
CS.holdAlso({ ...E.CYCLE_TELL.setup }, A);
const mineA = CS.takePending(A);
ok('A gets her own held answers, joined, once', mineA && mineA.regularity === 'irregular' && !!mineA.contraception, mineA);
ok('a second read gives nothing (held once, then gone)', CS.takePending(A) === null);
ok('the cycle set-up shows "Irregular" already chosen, so she is not asked what she already said', 'irregular' in REGULARITY && /class="mchip on" data-cysetup="regularity" data-val="irregular" aria-pressed="true"/.test(CS.setupHTML(cleanSetup(mineA))));

/* ---- The second account never receives the first one's answers ---- */
CS.holdAlso({ ...E.CYCLE_TELL.setup }, A);
ok('account B asks for held cycle answers and gets nothing', CS.takePending(B) === null);
ok('A\'s held answers were discarded by that, not kept for later', CS.takePending(A) === null);
CS.holdPending({ regularity: 'irregular', affects: ['none'] }, A); CS.holdAlso({ regularity: 'regular' }, B);
const mineB = CS.takePending(B);
ok('B\'s own answer replaces A\'s hold and is never mixed with it', JSON.stringify(mineB) === '{"regularity":"regular"}', mineB);
CS.holdPending({ regularity: 'irregular' }, null);
ok('answers held with no account are given to nobody', CS.takePending(B) === null && CS.takePending(A) === null);
CS.holdAlso({ regularity: 'irregular' }, null);
ok('an answer with no account is not held at all', CS.takePending(A) === null);
lsData.set(CS.PENDING_KEY, JSON.stringify({ regularity: 'irregular', contraception: 'pill' }));
const legacy = CS.takePending(B);
ok('an old unowned answer left in device storage is dropped unread, never attached to whoever opens Cycle next', legacy === null && !lsData.has(CS.PENDING_KEY) && !lsLog.some(([op, k]) => op === 'get' && k === CS.PENDING_KEY));

/* ---- The encrypted cycle record is per account ---- */
const storage = ST.memoryStorage(), keys = ST.memoryKeys();
const repoA = await ST.openCycleRepo({ storage, keys, userId: A });
await repoA.update(s => { M.giveConsent(s, '2026-12-20T08:00:00.000Z'); M.logPeriodStart(s, '2026-12-18', { today: '2026-12-23', at: '2026-12-20T08:01:00.000Z', source: 'typed' }); });
ok('A\'s cycle record holds her consent and her period', M.hasConsent(repoA.read()) && repoA.read().periods.length === 1);
const repoB = await ST.openCycleRepo({ storage, keys, userId: B });
const seenB = repoB.read();
ok('B opens Cycle on the same phone: no consent, no periods, no days, nothing of A\'s', !M.hasConsent(seenB) && seenB.periods.length === 0 && Object.keys(seenB.days).length === 0 && seenB.owner === B && !JSON.stringify(seenB).includes('2026-12-18'), seenB.consent);
ok('B is asked for her own permission (A\'s yes does not carry over)', seenB.consent.core === null && seenB.consent.version === null);
ok('what is stored for A cannot be read as text', [...storage.raw.values()].every(v => !String(v).includes('2026-12-18') && !/irregular|period/i.test(String(v))));
await repoB.update(s => { M.giveConsent(s, '2026-12-23T09:00:00.000Z'); });
await repoA.refresh();
ok('B\'s own record did not change A\'s', repoA.read().periods.length === 1 && repoA.read().owner === A && repoB.read().periods.length === 0);

/* ================= 5. The second account on the shared phone ================= */
S.ownerUid = A;
ok('while A\'s report is on the phone, B\'s account is not connected to it', O.check(S, B) === 'other' && O.personalKeys(S).includes('skinHair'), O.personalKeys(S));
ok('the refusal names nobody and says nothing about what is stored', !/period|cycle|skin|hair|irregular|urdu/i.test(O.OTHER_TEXT) && /another person/.test(O.OTHER_TEXT));
ok('a phone that holds only A\'s encrypted cycle record still stays with A', O.check({ ownerUid: A }, B, { vault: true }) === 'other');
ok('a choice A made about sending data does not count for B', O.consentOf(O.consentSet(null, A, true, 1), B) === 'unconfirmed' && O.consentOf(O.consentSet(null, A, true, 1), A) === 'yes');
// A deletes her data; B is connected and opens the same screen.
const SB = { profile: { name: '', sex: 'female' }, ownerUid: null };
await O.openVisit({}); // 26 Dec 2026 (audit E09): the emptied phone starts a new visit, and what B types in it is hers. Entries from an earlier visit are now asked about (tests/lf-privacy-guest.test.mjs)
ok('after A\'s data is deleted, B can be connected', O.claim(SB, B) === 'ok' && SB.ownerUid === B);
const before = { persist: calls.persist, toast: calls.toast.length };
UI.initSkinEntry(ctxFor(SB, B)); UI.renderSkinEntry();
ok('B sees no note of A\'s on the Skin and hair screen', !/id="shReports"/.test(visible()) && !visible().includes('Irregular periods'));
tap('sh', 'guides');
ok('B sees Care guides from the start: no topic open, nothing marked as chosen by A', !/id="shTopic"/.test(visible()) && (visible().match(/data-shtopic="[a-zA-Z]+" aria-pressed="false"/g) || []).length === 9 && !/data-guide=/.test(visible()));
ok('B is not shown A\'s language choice as hers', /aria-pressed="true" data-shlang="en"/.test(visible()) && /aria-pressed="false" data-shlang="ur"/.test(visible()));
ok('B reading the guide writes nothing either', JSON.stringify(SB) === JSON.stringify({ profile: { name: '', sex: 'female' }, ownerUid: B }) && calls.persist === before.persist && calls.toast.length === before.toast);
ok('there is nowhere a guide choice could be kept: the module has no storage, clock or network', !/localStorage|sessionStorage|indexedDB|fetch\(|Notification|persist|navigator\.|Date\.now|new Date/.test(read('js/hygiene-guide.js').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')));
const uiSrc = read('js/skin-entry-ui.js');
ok('the screen keeps the open topic and language in memory only and starts again each time it opens (source check)', /export function renderSkinEntry\(\) \{ ui = fresh\(\); draw\(\); \}/.test(uiSrc) && /lang: keptLang \|\| \(ctx\?\.S\?\.food\?\.lang === 'ur' \? 'ur' : 'en'\), topic: null/.test(uiSrc) && /ctx = c; keptLang = null; ui = fresh\(\);/.test(uiSrc) && !/ui\.(lang|topic)[^\n]*persist/.test(uiSrc) && !/localStorage|sessionStorage/.test(uiSrc));

/* ================= 6. Nothing on a lock screen, badge or notification; nothing to a coach ================= */
ok('the guide has no notification text at all', G.NOTIFY === null);
const titles = [...G.TOPICS.flatMap(t => [t.titleUr]), G.SCREEN_TITLE_UR, G.PENDING_LINE, 'Period products', 'Reusable products', 'Changing and washing'];
const notifyFiles = ['js/localnotify.js', 'js/push.js', 'js/rehab-remind.js', 'js/habits-ui.js', 'js/cycle/reminders.js', 'js/cycle/nudges.js', 'sw.js'].filter(f => fs.existsSync(new URL('../' + f, import.meta.url)));
ok('the files that raise notifications exist to be checked', notifyFiles.length >= 4, notifyFiles);
ok('no notification, push or reminder code mentions a guide title or imports the guide', notifyFiles.every(f => { const s = read(f); return !titles.some(t => s.includes(t)) && !/import[^;\n]*hygiene-guide/.test(s); }), notifyFiles.filter(f => titles.some(t => read(f).includes(t))));
ok('the service worker names the guide only as a file to keep for offline use', (read('sw.js').match(/hygiene-guide/g) || []).length === 1 && /'js\/hygiene-guide\.js',/.test(read('sw.js')));
const users = fs.readdirSync(new URL('../js/', import.meta.url), { recursive: true }).filter(f => String(f).endsWith('.js')).map(f => `js/${f}`).filter(f => /hygiene-guide/.test(read(f)) && f !== 'js/hygiene-guide.js');
ok('only the Skin and hair screen uses the guide', users.join() === 'js/skin-entry-ui.js', users);
ok('the guide is not in the sync code or the visit summary', !/hygiene-guide|firstPeriods|changingWashing|Care guides/.test(read('js/sync.js')) && !/hygiene-guide|Care guides/.test(read('js/visit-summary.js')));
ok('a visit summary built from A\'s record has no trace of which guide she read', (src => Object.keys(src).sort().join() === 'captures,concerns,products,reports,symptoms' && src.products.length === 0 && !/Care guides|Period products|firstPeriods|changingWashing/.test(JSON.stringify(src)) && !URDU.test(JSON.stringify(src)))(E.summarySources(S)), E.summarySources(S));
ok('the Skin and hair screen and the cycle screen sit behind the app lock areas', P.lockAreaFor('skinhair') === 'photos' && P.lockAreaFor('cycle') === 'cycle');
ok('the cycle record keeps lock-screen detail off unless she turns it on', M.blankState(A).settings.lockScreenDetail === false);
ok('no network request was made at any point', net.length === 0, net);

console.log(`\njourney-11-urdu-guide-shared-phone: ${pass} passed, ${fail} failed${gaps ? ` (${gaps} marked GAP)` : ''}`);
console.log('Blocked on a clinician: no reviewed guide wording exists in English or Urdu (js/hygiene-guide.js REVIEWED is empty), so the success path cannot be shown.');
process.exit(fail ? 1 : 0);
