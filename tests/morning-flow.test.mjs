// One morning flow (23 Dec 2026): each thing asked once, period rows only on a period day, nothing changes the plan.
// Run: TZ=Asia/Dubai node tests/morning-flow.test.mjs
import fs from 'fs';
import * as MF from '../js/morning-flow.js';
import * as O from '../js/owner.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ids = rs => rs.map(r => r.id).join(',');

ok('a man, or a woman not on her period: body and mood only', ids(MF.rows({})) === 'feel,mood');
ok('a period day: body, mood, flow, pain, in that order', ids(MF.rows({ period: { painOn: true } })) === 'feel,mood,flow,pain');
ok('pain tracking off in Cycle: the pain row is not asked', ids(MF.rows({ period: { painOn: false } })) === 'feel,mood,flow');
ok('she hides Cycle details on Home: no period rows on Home\'s sheet', ids(MF.rows({ period: { painOn: true }, discreet: true })) === 'feel,mood');
ok('answered anywhere today counts as done', MF.left(MF.rows({ feel: { feel: 'ok' }, mood: { mood: 3 }, period: { flow: 'light', pain: null, painOn: true } })).join() === 'pain');
ok('a four-question check-in counts as the body answer', MF.left(MF.rows({ feel: { sleep: 7 } })).join() === 'mood');

const rs = MF.rows({ feel: { feel: 'ok' } });
ok('after the one tap it opens when mood is still open', MF.autoOpen({ rows: rs, shownDay: null, day: '2026-12-23' }) === true);
ok('only once a day', MF.autoOpen({ rows: rs, shownDay: '2026-12-23', day: '2026-12-23' }) === false);
ok('a new day opens again', MF.autoOpen({ rows: rs, shownDay: '2026-12-22', day: '2026-12-23' }) === true);
ok('mood skipped today and no period: it does not open', MF.autoOpen({ rows: rs, shownDay: null, day: '2026-12-23', moodSkipped: true }) === false);
ok('mood skipped, period still open: it opens for the period rows', MF.autoOpen({ rows: MF.rows({ feel: { feel: 'ok' }, period: { painOn: true } }), shownDay: null, day: '2026-12-23', moodSkipped: true }) === true);
ok('everything answered: it does not open', MF.autoOpen({ rows: MF.rows({ feel: { feel: 'ok' }, mood: { mood: 4 } }), shownDay: null, day: '2026-12-23' }) === false);
ok('no day given: closed (fails safe)', MF.autoOpen({ rows: rs }) === false);

ok('Home link: mood', MF.moreLabel(rs) === 'Add today\'s mood');
ok('Home link: period', MF.moreLabel(MF.rows({ feel: {}, mood: { mood: 3 }, period: { painOn: true } })) === 'Add today\'s period');
ok('Home link: both', MF.moreLabel(MF.rows({ feel: {}, period: { painOn: true } })) === 'Add today\'s mood and period');
ok('Home link: nothing left, no link', MF.moreLabel(MF.rows({ feel: {}, mood: { mood: 3 } })) === '');
ok('Home link: a skipped mood is not asked for again', MF.moreLabel(rs, { moodSkipped: true }) === '');

// A poor answer only ever offers: the sheet never touches the plan, and says so.
const ui = src('js/morning-flow-ui.js'), rules = src('js/morning-flow.js');
ok('it never accepts an easier session or changes the plan', !/readyOffer|acceptOffer|readyEasier|todayAdjust|S\.program|S\.plan/.test(ui + rules));
ok('no store of its own: answers go through the mood handler and the Cycle log', !/\bS\.\w+\s*(=|\.push)/.test(ui) && /data-mood="set:/.test(ui) && /morningLog\(/.test(ui));
ok('no filled button of its own: Home keeps one', !/class="cta/.test(ui));
ok('it never repeats Home\'s body question (no data-feel buttons)', !/data-feel/.test(ui));
ok('the "Not now" mark is a date only, and is registered for erase', O.STORES.harmless.includes(MF.SHOWN_KEY) && /localStorage\.setItem\(MF\.SHOWN_KEY, day\)/.test(ui));
// The Cycle side: today's two fields only, through logDay; nothing leaves the encrypted store.
const cy = src('js/cycle/ui.js'), mi = cy.slice(cy.indexOf('export async function morningInfo'), cy.indexOf('/** For the skin check'));
ok('Cycle gives the sheet only today\'s flow and pain', /flow: d\.flow \|\| null/.test(mi) && /pain: painOn \? d\.pain/.test(mi) && !/periods:|days:|s\.days\b(?!\?\.\[today\])/.test(mi.replace('s.days?.[today]', '')));
ok('it asks nothing without consent, in pregnancy mode, or when the period was left open for 10 days', /return forOutside\('morningInfo'/.test(mi) /* consent is checked there for every reader: tests/cycle-outside.test.mjs */ && /situation\?\.pregnant/.test(mi) && /MORNING_OPEN_DAYS = 10/.test(cy));
ok('it saves through logDay for today only', /M\.logDay\(s, t, f, \{ today: t \}\)/.test(mi) && /for \(const k of \['flow', 'pain'\]\)/.test(mi));
console.log(`\n${fail ? fail + ' FAILED' : 'ALL PASS'} (${pass + fail})`); process.exit(fail ? 1 : 0);
