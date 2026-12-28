// Safety and privacy build-out (22 Dec 2026): the under-18 rules, at the gate functions, in one place.
// The rule as the code states it (js/aigate.js, js/perflab.js; QK decision "Performance Lab minors"): the Performance
// Lab, and Deep analysis inside it, may be used under 18 with a named parent's or guardian's agreement; every other
// feature that sends a person's data to an AI or video server is for known adults only. Age unknown counts as under 18.
// tests/aigate.test.mjs proves the food and chat paths call-by-call; tests/perflab.test.mjs the Lab's own gate. This
// file adds Deep analysis and the 3D server, and checks that no file names an AI endpoint without a gate beside it.
// Run: node tests/privacy-minor-gates.test.mjs
import fs from 'node:fs';
import { isAdult, aiAllowed, setAgeSource, requireAdult } from '../js/aigate.js';
import * as P from '../js/perflab.js';
import * as D from '../js/deep.js';
import { server3dOffered } from '../js/server3d.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${String(got).slice(0, 400)}`}`); };
const NOW = Date.UTC(2026, 11, 22), dob = y => `${2026 - y}-01-15`;
const teen = { id: 't', name: 'Synthetic Teen', dob: dob(16) }, adult = { id: 'a', name: 'Synthetic Adult', dob: dob(30) }, unknown = { id: 'u', name: 'No Age' };
const deepOn = D.deepConsentOn(NOW);

// Performance Lab and Deep analysis.
ok('Lab, 16, no parent: refused, a parent is needed', P.uploadGate(teen, NOW).ok === false && P.uploadGate(teen, NOW).need === 'parent');
ok('Lab, 16, the teenager ticking the adult box changes nothing', P.uploadGate(P.giveAdultConsent(teen, NOW), NOW).ok === false);
const teenOk = P.recordParentConsent(teen, 'Synthetic Parent', NOW);
ok('Lab, 16, named parent agreed: allowed, and marked as a minor', P.uploadGate(teenOk, NOW).ok === true && P.uploadGate(teenOk, NOW).minor === true);
ok('Lab, age unknown: refused until the age is given', P.uploadGate(unknown, NOW).ok === false && P.uploadGate(unknown, NOW).need === 'age');
ok('Lab, adult without consent: refused', P.uploadGate(adult, NOW).ok === false && P.uploadGate(adult, NOW).need === 'adult');
ok('Lab: withdrawing consent closes the gate again', P.uploadGate(P.withdrawConsent(teenOk), NOW).ok === false);
ok('Deep, 16, Deep consent ticked but no parent: refused', D.deepGate(teen, deepOn, NOW).ok === false && D.deepGate(teen, deepOn, NOW).need === 'parent');
ok('Deep, 16, parent agreed but Deep consent not ticked: refused', D.deepGate(teenOk, null, NOW).ok === false && D.deepGate(teenOk, null, NOW).need === 'deep');
ok('Deep, 16, both: allowed, as a minor', D.deepGate(teenOk, deepOn, NOW).ok === true && D.deepGate(teenOk, deepOn, NOW).minor === true);
ok('Deep, age unknown: refused', D.deepGate(unknown, deepOn, NOW).ok === false);
ok('Deep: the server is told the age and that a parent agreed', (() => { const c = D.consentPayload(teenOk, {}, NOW); return c.ageYears === 16 && c.parentConsent === true && c.keepVideo === false; })());
ok('Deep: an adult is never sent as "parent agreed"', D.consentPayload(P.giveAdultConsent(adult, NOW), {}, NOW).parentConsent === false);

// Everything else: adults only.
const cfg = { feature: true, endpoint: 'https://synthetic.invalid' };
ok('3D server: not offered at 16, at 17, or with age unknown', !server3dOffered({ profile: { age: 16, ageSetAt: NOW }, config: cfg, now: NOW }) && !server3dOffered({ profile: { age: 17, ageSetAt: NOW }, config: cfg, now: NOW }) && !server3dOffered({ profile: {}, config: cfg, now: NOW }));
ok('3D server: offered to an adult', server3dOffered({ profile: { age: 30, ageSetAt: NOW }, config: cfg, now: NOW }));
ok('a parent\'s agreement in the Lab does not open the other AI features', (() => { setAgeSource(() => ({ age: 16, ageSetAt: NOW, parentConsentAt: NOW, parentConsentBy: 'Synthetic Parent' })); let threw = null; try { requireAdult(NOW); } catch (e) { threw = e.code; } const r = !aiAllowed(NOW) && threw === 'under-18'; setAgeSource(null); return r; })());
ok('age unknown is treated as under 18', !isAdult({}, NOW) && !isAdult(null, NOW));

// Source check: a file that names an AI endpoint has a gate in it.
const dir = new URL('../js/', import.meta.url), src = f => fs.readFileSync(new URL(f, dir), 'utf8');
const AI = /functions\/v1\/(food-[a-z-]+|chat[a-z-]*|coach-[a-z-]+|assistant[a-z-]*|tts[a-z-]*|voice[a-z-]*)|chatEndpoint|generativelanguage|api\.openai\.com|api\.anthropic\.com/;
const GATE = /requireAdult\(|aiAllowed\(|isAdult\(|uploadGate\(|deepGate\(/;
const naming = fs.readdirSync(dir).filter(f => f.endsWith('.js') && !/-config\.js$|^cloud-config\.js$/.test(f) && AI.test(src(f)));
// js/summary-reword.js is a sender with no screen of its own: its one caller (the coach page) decides per client.
const VIA_CALLER = { 'summary-reword.js': 'coach-summary.js' };
const callers = fs.readdirSync(dir).filter(f => f.endsWith('.js') && /from '\.\/summary-reword\.js'/.test(src(f)));
ok('the coach-side rewording sender has one caller, and it skips clients under 18 or of unknown age', callers.join() === 'coach-summary.js' && /aiOk: isAdult\(\{ age: p\.age \}, now\)/.test(src('coach-summary.js')) && /if \(!s\.aiOk \|\|/.test(src('coach-summary.js')), callers.join());
const ungated = naming.filter(f => !GATE.test(src(f)) && !(VIA_CALLER[f] && GATE.test(src(VIA_CALLER[f]))));
ok(`every file that names an AI endpoint (${naming.length}) has an age gate in it`, naming.length > 0 && !ungated.length, ungated.join(', '));
ok('the Deep analysis sender takes its gate from the Performance Lab', /import \{[^}]*uploadGate[^}]*\} from '\.\/perflab\.js'/.test(src('deep.js')));

console.log(fail ? `privacy-minor-gates: ${fail} of ${pass + fail} FAILED` : `privacy-minor-gates: all ${pass} pass`); process.exit(fail ? 1 : 0);
