// The short sign-up pages (QK, 1 Jan 2027): cycle answers and permission on one page, nothing saved before "Use for my
// plan", a man is not shown Cycle, the bar moves on every page, everyone starts on Home. Run: node tests/signup-simple.test.mjs
import fs from 'node:fs';
const root = { dataset: { homesimple: '1' } };
globalThis.document = { documentElement: root, getElementById: () => null, querySelector: () => null, createElement: () => ({ setAttribute() {} }), body: { appendChild() {} }, addEventListener() {} };
const LC = await import('../js/lifestage-card.js'), UI = await import('../js/lifestage-card-ui.js');
let fails = 0; const ok = (n, c, d = '') => { if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? ' — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const ids = LC.OPTIONS.map(o => o.id);
ok('every answer has a short label, and each sits in one group', ids.every(i => LC.SHORT[i]) && LC.SHORT_GROUPS.flatMap(g => g[1]).sort().join() === [...ids].sort().join());
ok('short labels keep the card\'s word rules', !/normal|abnormal|should|must|fertil|ovulat|infertil|risk|late\b/i.test(JSON.stringify(LC.SHORT)));

let S, bars, left;
const person = (gender = 'woman', age = 30) => { S = { profile: { gender, sex: gender === 'man' ? 'male' : 'female', sexGiven: gender !== 'other', age, ageBand: age >= 18 ? '18+' : 'under18' } }; bars = []; left = 0; UI.initLifeCard({ S: () => S, persist() {}, toast() {}, bar: k => bars.push(k) }); };
const box = () => ({ innerHTML: '', dataset: {}, closest: () => null, querySelector: () => null });
/** A tap on the element carrying these data attributes. */
const tap = (b, data) => b.onclick({ target: { closest: sel => sel.split(',').some(s => { const m = s.trim().match(/^\[data-([\w-]+)(?:=(\w+))?\]$/); return m && m[1] in data && (!m[2] || data[m[1]] === m[2]); }) ? { dataset: data } : null } });
const open = () => { const b = box(); UI.drawSignup(b, () => { left++; }); return b; };

person(); let b = open();
ok('first look: eleven short answers, a skip and the urgent link; no permission text yet', (b.innerHTML.match(/data-lcp=/g) || []).length === 11 && /data-lc="skip"/.test(b.innerHTML) && /data-lc="urgent"/.test(b.innerHTML) && !/data-lc="use"/.test(b.innerHTML) && !/Select all that apply/.test(b.innerHTML));
tap(b, { lcp: 'pregnant' });
ok('an answer brings the full permission text and both buttons onto the same page', LC.CONSENT_LINES.every(l => b.innerHTML.includes(l.replace(/"/g, '&quot;'))) && /data-lc="use"/.test(b.innerHTML) && /data-lc="dont"/.test(b.innerHTML) && /data-lc="urgent"/.test(b.innerHTML));
ok('nothing is saved before she chooses', !S.profile.lifeCard && !S.profile.lifeStage && left === 0, S.profile);
tap(b, { lcp: 'regular' }); ok('two answers that clash are asked about', /Keep both\?/.test(b.innerHTML));
tap(b, { lcp: 'regular' }); tap(b, { lc: 'use' });
ok('"Use for my plan" saves the answer with her dated permission', S.profile.lifeCard?.state === 'answered' && S.profile.lifeCard.stages.pregnant === true && !!S.profile.lifeCard.consent.plan, S.profile.lifeCard);
ok('the follow-up question is the heading, said once', (b.innerHTML.match(/Has your doctor or midwife told you to limit activity\?<\/(h2|b)>/g) || []).length === 1 && /<h2[^>]*>Has your doctor/.test(b.innerHTML), b.innerHTML.slice(0, 300));
ok('the bar was told about each page', bars[0] === 1 && bars.at(-1) === 2, bars);

person(); b = open(); tap(b, { lcp: 'pregnant' }); tap(b, { lc: 'dont' });
ok('"Don\'t save" keeps no answer and moves on', S.profile.lifeCard?.state === 'declined' && !S.profile.lifeCard.stages && left === 1, S.profile.lifeCard);
person(); b = open(); tap(b, { lcp: 'none' });
ok('"None of these" is one tap: her answer, and on to the next page', S.profile.lifeCard?.state === 'none' && left === 1);
person(); b = open(); tap(b, { lc: 'skip' });
ok('Skip is "not answered", never "none"', S.profile.lifeCard?.state === 'skipped' && left === 1);

person('man'); ok('a man is not offered Cycle at sign-up, by card or by link', !UI.signupDue() && UI.manualLink(S) === '');
person('other'); ok('"other" keeps the quiet link', /hpLife/.test(UI.manualLink(S)));
person('woman', 16); ok('under 18: no card and no link', !UI.signupDue() && UI.manualLink(S) === '');

delete root.dataset.homesimple; person(); b = open();
ok('the long layout is as it was', b.innerHTML.includes(LC.HINT) && /data-lc="continue"/.test(b.innerHTML) && b.innerHTML.includes('I&#39;m pregnant'));
person('man'); ok('…and so is its link', /hpLife/.test(UI.manualLink(S)));

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
ok('the bar moves by page, also inside the health step', /obHealthBar = k => \{ obHk = k; obBar\(k, 4\)/.test(app) && (app.match(/bar: k => obHealthBar\(k\)/g) || []).length === 2 /* called later, never read early: it is defined further down, and reading it early stopped the health step */);
ok('"Yes, show me" ends on Home, where her Cycle row asks for consent first', /shortPlan\(\) && simpleLook\(\) && obCycleNext === 'explore' \? null/.test(app) && /#hsCyRow\[data-state=start\]'\)\) exploreCycle\(\)/.test(app));
ok('the last page never tells a new person what is missing', /brief && !t/.test(app));
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
