// Home and navigation (QK final brief §4, 19 Dec 2026). Run: node tests/home-order.test.mjs
// Pure checks: Home's order in index.html, no permanent "Get help now" card, the eight-tile score grid as data
// (js/homecard.js scoreTiles), "My standing" states (standingView), the one primary card on recovery and held days
// (js/homeplan.js primaryCard, js/todaycard.js pick) and the wide-screen rail. Browser checks: tests/home-final-ui.cjs.
import { readFileSync } from 'node:fs';
import { homeSummary, scoreTiles, standingView, TILE_KEYS } from '../js/homecard.js';
import { primaryCard } from '../js/homeplan.js';
import { pick } from '../js/todaycard.js';
import { nextStep } from '../js/today.js';
import { weekOf, legacyMonthOf } from '../js/periods.js';

let fails = 0, n = 0;
const ok = (name, c, d = '') => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d ? '  — ' + d : ''}`); };
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('index.html'), home = html.slice(html.indexOf('id="today"'), html.indexOf('<section class="screen" id="train"'));
const at = id => home.indexOf(`id="${id}"`);

// 1. Order (19 Dec 2026, journey brief): daily name, date, one action, measures strip, My standing. Nothing above the daily name.
ok('1a the daily name is the first card on Home (no greeting or card above it)', at('faithCard') > 0 && ['heroOrb', 'hello', 'scoreCard', 'qkToday', 'todayCard', 'guideSlot', 'homeCal'].every(id => at(id) > at('faithCard')));
// 19 Dec 2026 (QK client-journey brief §2 step 4): deliberate order change. Home is now the daily name, the date, ONE
// current action, then a compact strip of measures (#scoreCard) with My standing (#homeStanding) after it, on request.
// Was: 1b score grid straight after the daily name; 1c My standing before today's priorities.
ok('1b the date comes straight after the daily name, before the one action', at('dateLine') > at('faithCard') && at('dateLine') < at('qkToday') && at('dateLine') < at('todayCard'));
// 27 Dec 2026 (QK: "the digital twin will be on the home page"): deliberate order change. The twin with the rings beside it
// (#twinHome holds #scoreCard) stands after the date and before the one action. Was: the action before the measures strip.
// On a hold day js/app.js paintTwinHome puts the action above the twin (tests/twin-on-home-ui.cjs).
ok('1c the twin and its rings come after the date, then the one action, then My standing on request', at('dateLine') < at('twinHome') && at('twinHome') < at('scoreCard') && at('scoreCard') < at('qkToday') && at('scoreCard') < at('todayCard') && at('scoreCard') < at('homeStanding'));
ok('1c2 urgent blood results stay above the twin', at('baToday') > 0 && at('baToday') < at('twinHome'));
ok('1d finishing set-up sits with the priorities, above the tour', at('obFinishSetup') > at('todayCard') && at('obFinishSetup') < at('guideSlot'));
ok('1e today\'s wins sit under the priorities', at('homeWins') > at('todayCard'));

// 2. No permanent "Get help now" card on ordinary Home, and no DOM writes for it; help stays reachable.
ok('2a no Get help now card in Home', !/qkHelp|Get help now/.test(home));
ok('2b no start-up writes for it in js/app.js', !/qkHelpLine|qkHelpUr/.test(read('js/app.js')));
ok('2c Mind still has Help now', /data-go="help"[^>]*>[^<]*Help now/.test(html));
ok('2d the Help screen keeps the Urdu line', /id="helpUr"[^>]*dir="rtl"[^>]*lang="ur"/.test(html) && /localHelp\('ur'\)/.test(read('js/app.js')));
ok('2e Membership "Get help" opens the Help screen, not Home', /r === 'help'\) \{ X\.go\?\.\('help'\)/.test(read('js/talk-ui.js')) && !/#qkHelp/.test(read('js/talk-ui.js')));

// 3. The score grid as data.
const none = scoreTiles({ health: { score: null }, nutrition: { score: null }, recovery: { score: null }, activity: { score: null }, workout: { score: null }, fitness: { missing: true } }, {}, {});
ok('3a eight tiles in the brief\'s order', none.map(t => t.key).join() === TILE_KEYS.join() && none.length === 8, none.map(t => t.key).join());
ok('3b missing data is a dash, never 0', none.every(t => t.value === null && t.text === '–' && !/\b0\b/.test(t.text)));
ok('3c missing data is said in words for screen readers', none.every(t => /no data yet|no estimate yet/.test(t.label)));
ok('3d every tile has a source, a time window, an action and a correction route', none.every(t => t.source && t.window && t.action?.label && t.action?.attr && t.fix), JSON.stringify(none.find(t => !(t.source && t.window && t.action && t.fix))));
ok('3e every tile has one reason or a next step', none.every(t => t.reason || t.action?.line || t.key === 'health' || t.key === 'nutrition' || t.key === 'activity' || t.key === 'workout' || t.key === 'recovery') );
const zero = scoreTiles({ activity: { score: 0, band: { id: 'low' }, why: '0 steps recorded today.' } }, {}, {});
ok('3f an observed 0 shows as 0', zero.find(t => t.key === 'activity').text === '0' && /0 out of 100/.test(zero.find(t => t.key === 'activity').label));
const full = scoreTiles({ health: { score: 70, weakest: 'recovery' }, fitness: { age: 34, group: '30–39', tested: true, diff: -4, at: Date.UTC(2026, 11, 1) } }, { score: 58, detail: { sleepH: 6.8 } }, {});
const sl = full.find(t => t.key === 'sleep'), br = full.find(t => t.key === 'brain'), fa = full.find(t => t.key === 'fitness');
ok('3g Sleep shows hours and is labelled as duration', sl.text === '6.8' && sl.unit === 'h' && /Sleep duration/.test(sl.label) && /Duration only/.test(sl.source));
ok('3h Brain is labelled a habit measure, not a test', /habits/i.test(br.label) && /habit measure/.test(br.source) && /does not test/.test(br.source));
// 26 Dec 2026, deliberate change (Longevity brief, sections 02 and 05): the nearest age group, never a whole-year age.
ok('3i Fitness Age is an age group, never a whole-year age', fa.text === '30–39' && fa.unit === 'group' && /estimate, similar to the 30–39 age group/.test(fa.label) && !/\b34\b/.test(JSON.stringify({ ...fa, value: 0 })));
ok('3j Health\'s action goes to its weakest area', full[0].action.attr === 'data-scrollto="#readyCard"');
ok('3k hiding Fitness Age removes its tile', scoreTiles({ fitness: { hidden: true } }, {}, {}).every(t => t.key !== 'fitness'));
ok('3l no tile claims accuracy, diagnosis or treatment', !/accurate|validated|diagnos|treat|cure|unlock|elevate/i.test(JSON.stringify(full) + JSON.stringify(none)));

// 4. My standing: states are distinct; never a made-up rank; never another member's name; gap only with a usable rank.
const NOW = Date.UTC(2026, 11, 19, 8), wk = weekOf(NOW).id, mo = legacyMonthOf(NOW).id, H = 3600e3;
const base = (extra = {}) => ({ profile: { compConsent: 'named' }, cloud: { coach: 'team' }, board: { week: { period: wk, rank: 4, players: 30, score: 41, uid: 'u1', coach: 'team', gap: '12 points behind #3.', at: NOW - H }, month: { period: mo, rank: 9, players: 30, score: 38, uid: 'u1', coach: 'team', at: NOW - H } }, ...extra });
const view = (S, x = {}) => standingView(homeSummary({ S, scores: {}, week: { score: 41 }, now: NOW, connected: true, uid: 'u1', ...x }).standings);
let v = view(base());
ok('4a joined and current: weekly and monthly rank with points', v.state === 'current' && /#4 of 30/.test(v.week.line) && v.week.points === '41 points' && /#9 of 30/.test(v.month.line), JSON.stringify(v));
ok('4b periods are labelled with their dates', /^Week · \d+–\d+ \w{3}$/.test(v.week.head) && /^Month · \w{3}$/.test(v.month.head), v.week.head + ' | ' + v.month.head);
ok('4c the gap comes only with a usable rank', v.week.gap === '12 points behind #3.');
v = view(base(), { uid: 'someone-else' });
ok('4d a rank saved under another account is not shown (and nor is its gap)', v.state === 'unavailable' && !/#4|#9|behind/.test(JSON.stringify(v)), JSON.stringify(v));
v = view({ ...base(), cloud: { coach: 'other' } });
ok('4e a rank from another coach community is not shown', !/#4|#9/.test(JSON.stringify(v)));
v = view(base({ prefs: { hideRank: true } }));
ok('4f rank hidden: says so, no rank or gap', v.state === 'rank-hidden' && !/#4|#9|behind/.test(JSON.stringify(v)));
v = view(base({ profile: { compConsent: 'private' } }));
ok('4g private: points only', v.state === 'private' && /Private/.test(v.week.line));
v = standingView(homeSummary({ S: base(), scores: {}, now: NOW, connected: false, uid: 'u1' }).standings);
ok('4h not linked to a coach: says how to join', v.state === 'unlinked' && /Join/.test(v.note));
v = view(base(), { online: false });
ok('4i offline with a saved rank: shown as saved, labelled offline', v.state === 'offline' && /saved, offline/.test(v.week.line) && /shown offline/.test(v.note));
v = view({ ...base(), board: {} }, { online: false });
ok('4j offline with nothing saved: offline, not a rank', v.state === 'offline' && /Offline/.test(v.week.line) && !/#/.test(v.week.line));
v = view({ ...base(), board: {} });
ok('4k joined, nothing saved yet: unavailable, not a rank', v.state === 'unavailable' && /not available yet/.test(v.week.line));
v = view(base(), { now: NOW + 7 * H });
ok('4l a rank older than 6 hours is stale and says when', v.state === 'stale' && /as of/.test(v.week.line) && /Saved rank, as of/.test(v.note));
ok('4m hidden competition: nothing on Home', standingView(homeSummary({ S: base({ prefs: { hideCompetition: true } }), scores: {}, now: NOW, uid: 'u1' }).standings) === null);
const named = base(); named.board.week.name = 'Another Member'; named.board.week.rows = [{ name: 'Another Member' }];
ok('4n another member\'s name never reaches Home', !/Another Member/.test(JSON.stringify(homeSummary({ S: named, scores: {}, now: NOW, connected: true, uid: 'u1' }).standings)));
ok('4o points are called points, not a score', /points/.test(view(base()).week.points));

// 5. One primary card: a recovery day or a restriction never lets the quick-start card (with its Start) lead.
ok('5a quick-start member on a recovery day: the Today card leads', primaryCard({ qkShown: true, kind: 'calm', recovery: true }) === 'todayCard');
ok('5b quick-start member under a restriction (gate): the Today card leads', primaryCard({ qkShown: true, kind: 'workout', restricted: true }) === 'todayCard');
ok('5c an ordinary quick-start day: the quick-start card still leads', primaryCard({ qkShown: true, kind: 'workout' }) === 'qkToday');
const strict = nextStep({ hold: 'Your rehab programme is paused.', holdStrict: true, weekday: 1, hour: 9 });
const tc = pick({ step: strict, hour: 9 });
ok('5d a strict medical hold: the Today card suggests no walk or mobility', !/walk|mobility/i.test(tc.line), tc.line);
const soft = pick({ step: nextStep({ hold: 'Your check-in says rest today.', weekday: 1, hour: 9 }), hour: 9 });
ok('5e an ordinary hold keeps the gentle option', /walk or gentle mobility/.test(soft.line));

// 6. Navigation: five labelled tabs, Me for settings, a labelled left rail from 900 px, no drawer.
const tabs = html.slice(html.indexOf('<div class="tabs">'), html.indexOf('</nav>', html.indexOf('<div class="tabs">')));
ok('6a five main tabs in order: Training, Nutrition, Home, Longevity, Mind', (tabs.match(/data-tab="(\w+)"/g) || []).filter(x => !/cycle/.test(x)).join() === ['train', 'food', 'today', 'longevity', 'brain'].map(t => `data-tab="${t}"`).join(), tabs.match(/data-tab="(\w+)"/g)?.join());
const css = read('css/styles.css');
ok('6b a left rail from 900 px restyles the same nav (no second navigation)', /@media \(min-width: 900px\)\s*\{\s*\.tabs \{[^}]*width: 112px/.test(css) && (html.match(/<nav aria-label="Main"/g) || []).length === 1);
ok('6c no hidden drawer', !/id="drawer"|class="drawer"|hamburger/i.test(html));

console.log(fails ? `home-order: ${fails} of ${n} failed` : `home-order: all ${n} pass`);
process.exit(fails ? 1 : 0);
