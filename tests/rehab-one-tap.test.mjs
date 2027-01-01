// "None of these" on the rehab safety check (user test, 30 Dec 2026: 13 to 20 separate taps before a plan). It may only answer
// what is blank, comes after the last warning sign, and never touches age, diagnosis or surgery. Run: node tests/rehab-one-tap.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), f = app.slice(app.indexOf('function openSafety('), app.indexOf("$('#safetyGo').onclick"));
assert.match(f, /qs\.forEach\(\(f, i\) => \{ if \(!f\.fact && ans\[i\] === undefined\) \$\(`#flagList \.flag-q\[data-i="\$\{i\}"\] \.no`\)\.click\(\); \}\)/, 'only the warning signs, and only the blank ones');
const at = s => { const i = f.indexOf(s); assert.ok(i > 0, s); return i; };
assert.ok(at("${qs.map((f, i) => (f.fact ? ''") < at('id="flagNone"') && at('id="flagNone"') < at('data-i="dx"') && at('id="flagNone"') < at('id="ageBandRow"') && at('id="flagNone"') < at('data-i="op"'), 'after the warning signs, before the questions it never answers');
assert.ok(at('id="flagNone"') < at('(f.fact && i !== ki ? ynRow'), 'facts are asked after the button');
assert.ok(at('id="flagNone"') < at('id="flagAge"'), 'the age from the profile is shown after it too, never answered by it');
const { CONDITIONS } = await import('../js/rehab.js'), R = await import('../js/rehab.js');
for (const c of CONDITIONS) for (const q of (R.safetyQuestions || (x => x.redFlags || []))(c)) if (/^Are you (under \d+|pregnant, or have)/.test(q.q)) assert.equal(q.fact, true, `${c.id}: "${q.q}" is a fact, never answered by "None of these"`);
assert.match(app, /need\.some\(k => ans\[k\] === undefined\)/, 'a blank is still never read as "no"');
console.log('rehab-one-tap: all checks passed');
