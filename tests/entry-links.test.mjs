// Entry links, the allowlist and acquisition events (owner's brief §3, 17 Dec 2026). docs/launch/link-contract.md.
// Run: TZ=Asia/Dubai node tests/entry-links.test.mjs   (and TZ=Asia/Karachi: the results must not change)
import * as EL from '../js/entry-links.js';
import * as ACQ from '../js/acquisition.js';
import * as FA from '../js/firstaction.js';
import { readFileSync } from 'node:fs';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const NOW = Date.parse('2026-12-17T10:00:00Z');
const CAMPAIGNS = [
  { code: 'v-squat01', channel: 'video', from: '2026-12-01', until: '2027-01-31' },
  { code: 'qr-gym22', channel: 'partner', from: '2026-11-01', until: '2026-12-10' },
];
const P = (s, o = {}) => EL.parseEntry(s, { now: NOW, campaigns: CAMPAIGNS, ...o });

// Parser and allowlist
ok('an ordinary open is not an entry link', P('https://x.test/').present === false && P('?tab=food').present === false);
const v = P('https://x.test/?go=strength&c=v-squat01');
ok('video link: destination, channel and status', v.dest === 'strength' && v.channel === 'video' && v.status === 'ok' && v.code === 'v-squat01', v);
ok('partner QR after its end date: expired, still opens', P('?go=try&c=qr-gym22').status === 'expired' && P('?go=try&c=qr-gym22').dest === 'try');
ok('a well-formed code that is not registered: unknown, opens, credits nothing', P('?go=calm&c=v-zzzz99').status === 'unknown' && P('?go=calm&c=v-zzzz99').dest === 'calm');
ok('a malformed code: invalid, kept nowhere', P('?go=try&c=DROP TABLE').status === 'invalid' && P('?go=try&c=DROP TABLE').code === null);
ok('an unknown destination opens nothing', P('?go=https://evil.test&c=v-squat01').dest === null && P('?go=https://evil.test').status === 'invalid');
ok('a destination is a key, never a URL (javascript: refused)', P('?go=javascript:alert(1)').dest === null);
ok('a bare code opens the gentle start', P('?c=v-squat01').dest === 'try');
const s = P('?go=plan&c=v-squat01&member_id=123&symptoms=knee&coach=QK7F3A&utm_source=ig');
ok('sensitive extras: dropped, and the code is not credited', s.sensitive && s.status === 'withheld' && s.code === null && s.channel === null && s.dest === 'plan', s);
ok('dropped parameters are reported by name only, never value', s.dropped.includes('member_id') && s.dropped.includes('symptoms') && !JSON.stringify(s).includes('knee') && !JSON.stringify(s).includes('QK7F3A'));
ok('utm tags are dropped but not treated as sensitive', P('?go=try&c=v-squat01&utm_source=ig').sensitive === false && P('?go=try&c=v-squat01&utm_source=ig').status === 'ok');
ok('location is never read (city and country dropped, no faith or medical guess)', P('?go=try&country=PK&city=Lahore').sensitive === true && !('country' in P('?go=try&country=PK')));
ok('language: ur and roman kept, anything else English', P('?go=try&l=ur').lang === 'ur' && P('?go=try&l=roman').lang === 'roman' && P('?go=try&l=fr').lang === 'en');
ok('upper case and spaces are tidied', P('?go=STRENGTH&c= V-SQUAT01 ').dest === 'strength' && P('?go=STRENGTH&c= V-SQUAT01 ').status === 'ok');
ok('accepts URLSearchParams and a bare query', EL.parseEntry(new URLSearchParams('go=meal')).dest === 'meal' && EL.parseEntry('go=meal').dest === 'meal');
ok('garbage input does not throw', EL.parseEntry('%%%?go=%E0%A4%A').present !== undefined && EL.parseEntry(null).present === false);
ok('the address bar keeps nothing from an entry link', EL.cleanedSearch('?go=try&c=v-squat01&x=1') === '' && EL.cleanedSearch('?tab=food') === null);

// Invitation codes: no member ID, expire after 60 days, a code from the future is refused
const inv = EL.inviteCode(NOW, () => 0.5);
ok('invite code has the contract shape and channel', /^m[a-z0-9]{3,5}-[a-z0-9]{6}$/.test(inv) && EL.channelOf(inv) === 'invite', inv);
ok('invite codes differ with the random source', EL.inviteCode(NOW, () => 0.1) !== EL.inviteCode(NOW, () => 0.9));
ok('a fresh invite is ok', EL.codeStatus(inv, { now: NOW }) === 'ok');
ok('an invite older than 60 days is expired', EL.codeStatus(inv, { now: NOW + 61 * 864e5 }) === 'expired');
ok('an invite dated in the future is invalid', EL.codeStatus(EL.inviteCode(NOW + 10 * 864e5), { now: NOW }) === 'invalid');
// UTC+5 vs UTC+4: code dates are whole UTC days, so Karachi and Dubai agree at the edge of a campaign
const edge = Date.parse('2027-01-31T20:30:00Z'); // 01:30 on 1 Feb in Karachi, 00:30 on 1 Feb in Dubai
ok('a campaign ends on the same instant for Karachi and Dubai', EL.codeStatus('v-squat01', { now: edge, campaigns: CAMPAIGNS }) === 'ok' && EL.codeStatus('v-squat01', { now: Date.parse('2027-02-01T00:00:00Z'), campaigns: CAMPAIGNS }) === 'expired');

// Building links: a configurable base, no hard-coded domain, nothing outside the contract
// 18 Dec 2026 (V300 audit, Phase 3): buildLink now takes only a public https base, so the fixture base moved from
// http://localhost:8080 (refused now) to a reserved public example name.
const link = EL.buildLink({ base: 'https://shred.example.com/index.html', dest: 'try', code: inv, lang: 'roman' });
ok('buildLink uses the given base and only go, c and l', link.startsWith('https://shred.example.com/index.html?') && [...new URL(link).searchParams.keys()].join() === 'go,c,l', link);
ok('a built link parses back to the same thing', EL.parseEntry(link, { now: NOW }).dest === 'try' && EL.parseEntry(link, { now: NOW }).channel === 'invite');
let threw = 0; for (const bad of [{ base: 'ftp://x', dest: 'try' }, { base: 'https://x.test', dest: 'nowhere' }, { base: 'https://x.test', dest: 'try', code: 'QK7F3A' }, { base: '', dest: 'try' }]) { try { EL.buildLink(bad); } catch { threw++; } }
ok('buildLink refuses a bad base, destination or a coach-style code', threw === 4, threw);
ok('no public domain is hard-coded', EL.ENTRY.publicBase === '' && !/https?:\/\/(?!localhost)[a-z0-9.-]+\.[a-z]{2,}/i.test(readFileSync(new URL('../js/entry-links.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')));

// Preview: the real destination, a returning client keeps their plan, offline says so
const pv = EL.preview(v);
ok('preview names the destination and its source', pv.title === 'A short strength session' && /no equipment/.test(pv.body) && pv.source === "From one of QK's short videos" && pv.ask === 'go', pv);
ok('a returning client asked before replacing a plan, keep is the default', EL.preview(P('?go=plan'), { joined: true, hasPlan: true }).ask === 'replace');
ok('a returning client opening a session is told the plan stays', EL.preview(P('?go=calm'), { joined: true, hasPlan: true }).notes.some(n => /without changing it/.test(n)));
ok('offline is said plainly', EL.preview(P('?go=try'), { offline: true }).notes.some(n => /offline/i.test(n)));
ok('expired and invalid links explain themselves', EL.preview(P('?go=try&c=qr-gym22')).notes.some(n => /ended/.test(n)) && EL.preview(P('?go=nowhere')).notes.some(n => /recognised/.test(n)));
ok('Urdu and Roman Urdu previews exist for every destination', Object.keys(EL.DESTINATIONS).every(d => EL.words('ur')[d]?.[0] && EL.words('roman')[d]?.[0]));
ok('the meal route asks for no diet, weight or target', /No diet, weight or target/.test(EL.preview(P('?go=meal')).body));
ok('safety check only before strength or movement', EL.needsSafety('strength') && EL.needsSafety('move') && !EL.needsSafety('calm') && !EL.needsSafety('meal') && !EL.needsSafety('plan'));
const allWords = JSON.stringify([EL.words('en'), EL.words('ur'), EL.words('roman')]);
ok('no banned words in any language', !/\b(accurate|validated|diagnose|treat|cure|unlock|elevate)\b/i.test(allWords));
ok('no religious words in link copy', !/\b(allah|insha|masha|prayer|namaz|ramadan|halal)\b/i.test(allWords));

// Sharing: generic words, editable, suppressed in distress, holds and adverse sessions
ok('default invitation words are generic', EL.words('en').shareDefault === 'Try a short session with me');
ok('inviteText keeps the person\'s words and the link on its own line', EL.inviteText('  Come   train ', 'https://x.test/?go=try') === 'Come train\nhttps://x.test/?go=try');
ok('inviteText caps the words at 200 characters', EL.inviteText('a'.repeat(500), 'L').length === 202);
ok('share allowed after a real success', EL.shareAllowed({ success: true, now: NOW }));
ok('share suppressed during distress, a hold, an adverse session or a demo', ['distress', 'hold', 'adverse', 'demo'].every(k => !EL.shareAllowed({ success: true, [k]: true, now: NOW })));
ok('share offered at most once a day', !EL.shareAllowed({ success: true, lastOffered: NOW - 3600e3, now: NOW }) && EL.shareAllowed({ success: true, lastOffered: NOW - 25 * 3600e3, now: NOW }));
ok('no success, no offer', !EL.shareAllowed({ success: false, now: NOW }));

// Acquisition events
const S = {};
ok('a new link is one exposure; the same code again is a repeat, not counted twice', ACQ.arrive(S, v, { now: NOW }) === 'new' && ACQ.arrive(S, v, { now: NOW + 1000 }) === 'repeat' && ACQ.summary(S)['exposure|-|video|guest'] === 1, ACQ.summary(S));
ok('only permitted kinds and values are recorded', !ACQ.record(S, 'email', { now: NOW }) && !ACQ.record(S, 'route', { value: 'diet', now: NOW }) && !ACQ.record(S, 'payment', { value: 'paid', now: NOW }) && !ACQ.record(S, 'landing', { role: 'admin', now: NOW }));
ok('nothing identifying is stored in the counts', !/squat01|member|uid/.test(JSON.stringify(S.acq.days)));
ACQ.consent(S, v, false, { owner: null, now: NOW });
ok('without consent no source is remembered', S.acq.src === null && ACQ.summary(S)['consent|no|video|guest'] === 1);
ACQ.consent(S, v, true, { owner: null, now: NOW });
ok('with consent the channel only (not the code) is remembered', S.acq.src?.channel === 'video' && !JSON.stringify(S.acq.src).includes('squat'));
ok('an expired or withheld code is never remembered', (() => { const T = {}; ACQ.consent(T, P('?go=try&c=qr-gym22'), true, { now: NOW }); const a = T.acq.src; ACQ.consent(T, s, true, { now: NOW }); return a === null && T.acq.src === null; })());
// 26 Dec 2026: the owner is kept as this phone's opaque tag, never the account id (29e829dc), so the check reads the tag.
{ const src = ACQ.sourceFor(S, 'uid-A', NOW + 60e3, { visitStart: NOW - 1 });
  ok('a guest signing up in the same visit keeps their own source', src?.channel === 'video' && !!src.owner && src.owner === ACQ.ownerTag(S, 'uid-A') && src.owner !== ACQ.ownerTag(S, 'uid-B'), src);
  ok('…and the account id itself is stored nowhere in the record', !JSON.stringify(S.acq).includes('uid-A')); }
ok('another account on the same phone is never credited', ACQ.sourceFor(S, 'uid-B', NOW + 120e3) === null && S.acq.src === null);
{ const T = {}; ACQ.arrive(T, v, { now: NOW }); ACQ.consent(T, v, true, { now: NOW });
  ok('a guest source is not claimed by a sign-in on a later visit', ACQ.sourceFor(T, 'uid-C', NOW + 864e5, { visitStart: NOW + 864e5 - 1000 }) === null); }
{ const T = {}; ACQ.arrive(T, v, { now: NOW }); ACQ.consent(T, v, true, { owner: 'uid-A', now: NOW });
  ok('signed out, an account\'s source is not used', ACQ.sourceFor(T, null, NOW + 1000) === null && T.acq.src !== null); }
{ const T = {}; ACQ.arrive(T, v, { now: NOW }); ACQ.consent(T, v, true, { now: NOW });
  ok('a remembered source is forgotten after 30 days', ACQ.sourceFor(T, null, NOW + 31 * 864e5) === null); }
// 18 Dec 2026 (V300 audit, Phase 3): acquisition.firstSuccessIn was replaced by the shared selector
// js/firstaction.js firstEligibleAction. The fixture's sets now carry reps and its meal names a food (ref), because the
// shared selector counts real work only (the old check took any non-demo entry, aborted or empty ones included).
{ const T = { sessions: [{ at: NOW - 1000, ex: 'squat', reps: 5 }, { at: NOW + 5000, ex: 'squat', reps: 5, demo: true }], food: { log: [{ at: NOW + 6000, ref: { t: 'dish' } }] } };
  ok('no success counted before anyone arrived', ACQ.success(T, 'meal', { now: NOW + 7000 }) === false);
  ACQ.begin(T, NOW);
  ok('first success found from the phone\'s own records (demo sets and earlier sets ignored)', FA.firstEligibleAction(T, { since: NOW, now: NOW + 7000 })?.kind === 'meal');
  ok('first success counted once per person', ACQ.success(T, FA.firstEligibleAction(T, { since: NOW, now: NOW + 7000 }), { now: NOW + 7000 }) === true && ACQ.success(T, 'workout', { now: NOW + 8000 }) === false);
  ok('acquisition.firstSuccessIn is gone (one selector only)', !('firstSuccessIn' in ACQ)); }
ok('roles: guest, member, payer only with a billing record', ACQ.roleOf({}) === 'guest' && ACQ.roleOf({ signedIn: true }) === 'member' && ACQ.roleOf({ signedIn: true, billing: { source: 'fixture', status: 'active' } }) === 'member' && ACQ.roleOf({ billing: { source: 'billing', status: 'active' } }) === 'payer');
ok('payment is unknown without billing, confirmed only with it', ACQ.paymentStatus(null) === 'unknown' && ACQ.paymentStatus({ source: 'billing', status: 'active' }) === 'confirmed');
ok('Karachi (UTC+5) and Dubai (UTC+4) can fall on different days', ACQ.dayIn(Date.parse('2026-12-16T19:30:00Z'), 'Asia/Karachi') === '2026-12-17' && ACQ.dayIn(Date.parse('2026-12-16T19:30:00Z'), 'Asia/Dubai') === '2026-12-16');
{ const T = {}; ACQ.record(T, 'landing', { now: Date.parse('2026-12-16T19:30:00Z'), tz: 'Asia/Karachi' }); ACQ.record(T, 'landing', { now: Date.parse('2026-12-16T19:30:00Z'), tz: 'Asia/Dubai' });
  ok('daily counts follow the zone they are given', Object.keys(T.acq.days).sort().join() === '2026-12-16,2026-12-17'); }
{ const T = {}; ACQ.record(T, 'landing', { now: NOW }); ACQ.record(T, 'landing', { now: NOW + 91 * 864e5 });
  ok('counts older than 90 days are dropped', Object.keys(T.acq.days).length === 1); }

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
