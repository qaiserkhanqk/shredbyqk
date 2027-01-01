// The emergency button in Muhammad's chat: always there, with the right country's number (QK, 1 Jan 2027).
import fs from 'node:fs';
import { chatEmergencyHTML as html, initChatEmergency } from '../js/chat-emergency.js';
import { COUNTRIES, emergencyCalls } from '../js/helpnow.js';
import { NUMBERS } from '../js/safety.js';
let n = 0, bad = 0;
const ok = (v, m) => { n++; if (!v) { bad++; console.error('FAIL', m); } };
const tels = h => [...h.matchAll(/href="tel:([^"]+)"/g)].map(m => m[1]);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const text = h => h.replace(/<[^>]+>/g, '');

ok(same(tels(html({ help: { country: 'uae' } })), ['998']), 'UAE: 998 only');
ok(text(html({ help: { country: 'uae' } })) === 'Emergency? Call 998', 'UAE wording');
ok(same(tels(html({ help: { country: 'pakistan' } })), ['1122', '15']), 'Pakistan: 1122, and 15 because 1122 is not everywhere');
ok(same(tels(html({ profile: { country: 'Pakistan' } })), ['1122', '15']), 'the profile country counts');
ok(same(tels(html({ help: { country: 'uk' } })), [NUMBERS.uk.emergency]), 'UK: the emergency number, not Samaritans');
ok(same(tels(html({ help: { country: 'us' } })), [NUMBERS.us.emergency]), 'USA: the emergency number, not the crisis line');
for (const z of ['Asia/Dubai', 'Asia/Karachi', '']) for (const S of [{}, null, undefined, { help: {}, profile: {} }]) {
  ok(same(tels(html(S, z)), ['998', '1122', '15']), 'no country: UAE and Pakistan');
  ok(/UAE 998/.test(text(html(S, z))) && /Pakistan 1122/.test(text(html(S, z))) && /Pakistan police 15/.test(text(html(S, z))), 'no country: each number has its country');
}
// Written out, not read from the list, so a wrong number in the list fails here too.
const WANT = { uae: ['998'], pakistan: ['1122', '15'], uk: ['999'], us: ['911'], canada: ['911'], australia: ['000'], germany: ['112'], india: [], singapore: ['995'] };
for (const c of COUNTRIES) ok(same(tels(html({ help: { country: c.id } })), WANT[c.id]), `${c.id}: ${tels(html({ help: { country: c.id } }))}`);
// What the app saves at sign-up is a guess from the time zone, so it must agree with where the phone is now.
const DXB = 'Asia/Dubai', KHI = 'Asia/Karachi', at = (shopsIn, zone) => html({ profile: { shopsIn } }, zone);
ok(same(tels(at('ae', DXB)), ['998']), 'UAE then and now: 998 only');
ok(same(tels(at('pk', KHI)), ['1122', '15']), 'Pakistan then and now');
for (const [w, z] of [['pk', DXB], ['ae', KHI], ['ae', ''], ['pk', '']]) ok(same(tels(at(w, z)), ['998', '1122', '15']), `${w} in "${z}": both countries, never only the wrong one`);
for (const [w, z] of [['gulf', 'Asia/Riyadh'], ['uk', 'Europe/London'], ['uk', 'Europe/Paris'], ['na', 'America/New_York'], ['other', 'Asia/Tokyo'], ['ae', 'Europe/London'], ['uk', DXB], [undefined, 'Europe/Paris']])
  ok(!tels(at(w, z)).length && /data-chatsos/.test(at(w, z)), `${w} in ${z}: Help now, no guessed number`);
ok(same(tels(html({ help: { country: 'uk' }, profile: { shopsIn: 'ae' } })), ['999']), 'a country chosen on Help now wins');
ok(/data-chatsos/.test(html({ help: { country: 'india' } })), 'India: Help now, no unchecked number');
const other = html({ profile: { country: 'Atlantis' } });
ok(!tels(other).length && /data-chatsos/.test(other), 'unknown country: Help now, never another country\'s number');

// Started on a stand-in page: drawn at once, redrawn when the chat opens, and the Help now button closes the chat first.
{
  let seen, tap; const did = [], sheetEl = { hidden: true }, box = { innerHTML: '', addEventListener: (_, f) => { tap = f; } };
  globalThis.document = { getElementById: id => ({ chatSheet: sheetEl, chatSos: box, chatClose: { click: () => did.push('close') } })[id] };
  globalThis.MutationObserver = class { constructor(f) { seen = f; } observe() {} };
  const S = { help: { country: 'uae' } };
  initChatEmergency({ S, go: id => did.push(id) });
  ok(same(tels(box.innerHTML), ['998']), 'drawn at start');
  S.help = { country: 'pakistan' }; sheetEl.hidden = false; seen();
  ok(same(tels(box.innerHTML), ['1122', '15']), 'redrawn when the chat opens after a country change');
  tap({ target: { closest: q => q === '[data-chatsos]' } }); ok(same(did, ['close', 'help']), 'closes the chat, opens Help now');
  tap({ target: { closest: () => null } }); ok(did.length === 2, 'a number link does nothing else');
}

// On the page: inside the chat, never hidden, loaded, and saved for offline use.
const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sheet = page.slice(page.indexOf('id="chatSheet"'), page.indexOf('id="chatForm"'));
const tag = sheet.match(/<div[^>]*id="chatSos"[^>]*>/)?.[0] || '';
ok(tag && !/hidden|display/.test(tag), 'in the chat and not hidden');
ok(sheet.indexOf('chatSos') < sheet.indexOf('chatThread'), 'above the messages, so it does not scroll away');
const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
ok(/\.chat-sos \{[^}]*position: sticky; top: 0/.test(read('css/styles.css')), 'stays in view when the keyboard scrolls the chat');
ok(/initChatEmergency\(\{/.test(read('js/app.js')), 'the app starts it');
ok(/'js\/chat-emergency\.js'/.test(read('sw.js')), 'saved for offline use');
console.log(bad ? `${bad} of ${n} failed` : `chat-emergency: ${n} checks passed`);
process.exit(bad ? 1 : 0);
