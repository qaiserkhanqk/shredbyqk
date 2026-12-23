// Private timeline and visit summary (js/visit-summary.js), master brief 23 Dec 2026, section 08 E, journey 09.
// The last part runs a full coach sync on a synthetic member (as tests/privacy-payloads.test.mjs does) and proves that
// the notes, the summary, the link choice and the condition record never appear in any request.
// Run: TZ=Asia/Dubai node tests/visit-summary.test.mjs
import fs from 'node:fs';
import * as V from '../js/visit-summary.js';
import * as E from '../js/skin-entry.js';
import * as A from '../js/condition-alias.js';
import * as O from '../js/owner.js';
import { Cloud, pushAll } from '../js/sync.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 500)}`}`); };
const NOW = new Date(2026, 11, 23, 10).getTime(), DAY = 864e5;

/* The section 08 E example: an adult with acne, thinning hair and irregular periods, PCOS already on record under the older name. */
function member() {
  const S = { profile: { sex: 'female', age: 29, healthFlags: ['pcos'], conditionRecords: A.declare({}, 'PCOS', { at: NOW - 400 * DAY }).records },
    skinCheck: { checks: [{ id: 11, at: NOW - 30 * DAY, zones: {}, lightOk: true, quality: 'ok', photo: true }, { id: 12, at: NOW - DAY, zones: {}, lightOk: true, quality: 'ok' }] },
    beauty: { hair: { scalp: { scans: [{ id: 's1', at: NOW - 20 * DAY, view: 'crown' }] } }, skin: { routine: { products: [{ id: 'p1', name: 'Gentle cleanser', at: NOW - 60 * DAY }] } } } };
  E.addReport(S, { concerns: ['acne', 'thinning', 'irregularPeriods'], note: 'Skin worse this month', at: NOW - 2 * DAY });
  return S;
}
const S = member();
const before = JSON.stringify({ flags: S.profile.healthFlags, recs: S.profile.conditionRecords, food: S.food, plan: S.plan });

// --- The link is off by default; each tool works alone.
ok('the link is off by default', V.linkOn(S.skinHair) === false && V.linkOn({}) === false && V.linkOn(undefined) === false);
let items = V.gather(E.summarySources(S), S.skinHair);
ok('link off: skin and hair items are all there', items.filter(i => i.type === 'capture').length === 3 && items.some(i => i.text === 'Acne') && items.some(i => i.text === 'Thinning') && items.some(i => i.text === 'Gentle cleanser'));
ok('link off: no cycle item and no condition record', !items.some(i => i.source) && !items.some(i => /period|PCOS/i.test(i.text)), items.filter(i => i.source));

// --- Nothing is chosen for her.
const empty = V.build(items, {}, { at: NOW });
ok('nothing ticked: nothing in the summary', empty.count === 0 && empty.sections.length === 0 && /Nothing chosen yet/.test(empty.text));
ok('the label is on the first and last line', empty.text.split('\n')[0] === V.LABEL && empty.text.split('\n').at(-1) === V.LABEL && V.LABEL === 'Private export. Not sent to anyone. Not reviewed by a professional.');

// --- She turns the link on: one timeline, her own words, the existing status respected.
S.skinHair = V.setLink(S.skinHair, true, NOW);
items = V.gather(E.summarySources(S), S.skinHair);
const cond = items.find(i => i.source === 'condition'), per = items.find(i => i.source === 'cycle');
ok('link on: the period note and the condition record join the list', !!cond && !!per && per.text === 'Irregular periods');
ok('the condition shows in her own older wording, with its status, once', cond.text === 'PCOS (i have it (my own report))' && items.filter(i => i.source === 'condition').length === 1, cond);
ok('no second condition was added and the status was not changed', Object.keys(S.profile.conditionRecords).join() === 'pmos' && S.profile.conditionRecords.pmos.status === 'self-reported' && S.profile.healthFlags.join() === 'pcos');
const tl = V.timeline(items);
ok('one timeline, newest first', tl.length === items.length && tl.every((x, i) => i === 0 || (tl[i - 1].at ?? -Infinity) >= (x.at ?? -Infinity)));

// --- She ticks some, leaves others out.
const picks = Object.fromEntries(items.filter(i => i.text !== 'Thinning' && i.id !== 'face-12').map(i => [i.key, true]));
const sum = V.build(items, picks, { images: { 'face-11': true }, at: NOW });
ok('only ticked items are in', sum.count === items.length - 2 && !/Thinning/.test(sum.text) && !/face-12/.test(sum.text));
ok('a photo is listed by date and id', /Face photo check, front \(photo id face-11, picture to attach\)/.test(sum.text) && /Scalp photo, crown \(photo id scalp-s1, picture not included\)/.test(sum.text), sum.text);
ok('a picture is named only when its own box is ticked and it was kept', sum.imageIds.join() === 'face-11' && V.build(items, picks, { images: { 'face-12': true, 'scalp-s1': false }, at: NOW }).imageIds.length === 0);
ok('the summary never holds image bytes', !/data:image|blob:|base64/i.test(JSON.stringify(sum)));
ok('every kind of item can be left out', items.every(i => { const p = { ...picks }; delete p[i.key]; return !V.build(items, p, { at: NOW }).sections.some(s => s.items.some(x => x.key === i.key)); }));
ok('no cause, no condition named by the app, no food or supplement advice', !/\b(because|caused by|due to|linked to|likely|may have|suggests|calorie|supplement|diet|eat less)\b/i.test(sum.text.replace(V.NO_CAUSE, '')) && sum.text.includes(V.NO_CAUSE), sum.text);
ok('no banned word', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*)\b/i.test(sum.text + V.LINK_ASK + V.LINK_DETAIL + V.WHO_SEES + V.AFTER_SHARE));
ok('building a summary changes no health record, plan or food', JSON.stringify({ flags: S.profile.healthFlags, recs: S.profile.conditionRecords, food: S.food, plan: S.plan }) === before);

// --- States stay distinct: exported is never sent, delivered or reviewed.
ok('a new summary is a draft', sum.state === 'draft');
const ex = V.markExported(sum, NOW);
ok('after copying it is exported, and nothing else', ex.state === 'exported' && V.STATES.join() === 'draft,exported');
ok('there is no sent, delivered or reviewed state', ['sent', 'delivered', 'reviewed', 'shared'].every(s => !V.isState(s)) && !/\b(sent to|delivered|reviewed by)\b/i.test(Object.values(V.STATE_WORDS).join(' ').replace('Not sent.', '')));
ok('the exported words say it was not sent', /Not sent/.test(V.STATE_WORDS.exported));
ok('what is kept about an export is a time and a count, never the text', JSON.stringify(V.exportNote(ex)) === JSON.stringify({ at: NOW, state: 'exported', count: sum.count }) && V.exportNote(sum) === null);
ok('who can see it, and what happens to a shared copy, are stated', /Only you/.test(V.WHO_SEES) && /cannot take that copy back/.test(V.AFTER_SHARE));

// --- She withdraws: the joined view and anything worked out from it go; each diary stays.
S.skinHair.linked = { rows: ['x'] }; S.skinHair.linkedHint = 'y';
const reportsBefore = JSON.stringify(S.skinHair.reports);
S.skinHair = V.setLink(S.skinHair, false, NOW + 1);
ok('withdrawn: link off, joined view and derived hint removed', V.linkOn(S.skinHair) === false && !('linked' in S.skinHair) && !('linkedHint' in S.skinHair));
ok('withdrawn: her notes are untouched', JSON.stringify(S.skinHair.reports) === reportsBefore && S.skinHair.reports.length === 1);
ok('withdrawn: the condition record is untouched', S.profile.conditionRecords.pmos.wording === 'PCOS');
const after = V.gather(E.summarySources(S), S.skinHair);
ok('withdrawn: cycle and condition items leave the list; skin and hair still work', !after.some(i => i.source) && after.some(i => i.text === 'Acne') && after.filter(i => i.type === 'capture').length === 3);
ok('a stale tick for a withdrawn item cannot bring it back', !/PCOS|Irregular periods/.test(V.build(after, picks, { at: NOW }).text));
ok('declining from the start leaves the tools working', V.gather(E.summarySources(member()), V.setLink({}, false)).length === after.length);

// --- Never in the coach sync: a full sync on a synthetic member carrying marked records.
ok('the key is in the phone-only inventory', O.PERSONAL['skin, scalp and hair'].includes('skinHair'));
const M = JSON.parse(fs.readFileSync(new URL('../data/scenarios/general-fitness/w26.json', import.meta.url), 'utf8')); delete M.__meta;
const MARK = 'ZQvisitQZ';
M.profile = { ...M.profile, sex: 'female', age: 29, healthFlags: ['pcos'], conditionRecords: { pmos: { id: 'pmos', wording: `${MARK}COND PCOS`, status: 'self-reported', at: NOW, alsoSaid: [`${MARK}ALSO`] } } };
E.addReport(M, { concerns: ['acne', 'thinning', 'irregularPeriods'], note: `${MARK}NOTE`, at: NOW - DAY });
M.skinHair = V.setLink(M.skinHair, true, NOW);
const mi = V.gather(E.summarySources(M), M.skinHair), ms = V.markExported(V.build(mi, Object.fromEntries(mi.map(i => [i.key, true])), { at: NOW }), NOW);
M.skinHair.exports = [V.exportNote(ms)]; M.skinHair.lastText = ms.text; // even if a later change kept the text, it must not leave
M.ownerUid = 'synth-1'; M.cloud = { coach: 'QK' };
const calls = [];
const fetch = async (url, o = {}) => { const u = new URL(url); calls.push(`${o.method || 'GET'} ${u.pathname}${decodeURIComponent(u.search)} ${o.body || ''}`);
  const rpc = u.pathname.startsWith('/rest/v1/rpc/'); const body = u.pathname.endsWith('/sync_sets') ? '[]' : u.pathname.endsWith('/my_community_tz') ? '"Asia/Dubai"' : u.pathname.endsWith('/board_consent') ? '"left"' : rpc ? 'null' : '[]';
  return { ok: true, status: 200, text: async () => body }; };
const cloud = new Cloud({ url: 'https://synthetic.invalid', anonKey: 'anon', fetch, session: { access_token: 'T', refresh_token: 'R', expires_at: Math.floor(NOW / 1000) + 3600, user: { id: 'synth-1' } } });
const real = { log: console.log, warn: console.warn, error: console.error, info: console.info, debug: console.debug }, logged = [];
for (const k of Object.keys(real)) console[k] = (...a) => logged.push(a.map(String).join(' '));
let err = null; try { await pushAll(cloud, M, {}); } catch (e) { err = e; }
Object.assign(console, real);
const sent = calls.join('\n');
ok('the sync ran to the end and sent requests', !err && calls.length > 20, err?.stack || calls.length);
ok('no note, summary, condition wording or link choice is in any request', !sent.includes(MARK), (sent.match(new RegExp(`.{80}${MARK}.{40}`)) || [])[0]);
ok('the summary label and its lines are in no request', !sent.includes('Private export') && !sent.includes('Irregular periods') && !/skinHair|conditionRecords|linkedHint/.test(sent));
ok('the older and newer condition names are in no request', !/\bPCOS\b|\bPMOS\b|\bpcos\b|\bpmos\b|polycystic/i.test(sent), (sent.match(/.{60}(pcos|pmos|polycystic).{40}/i) || [])[0]);
ok('nothing marked was written to the console', !logged.some(l => l.includes(MARK)));
const feed = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => /^(sync|coach|feed|care-summary|share)[\w-]*\.js$/.test(f));
ok('no sync, coach, feed or share module reads the key or the summary', feed.length > 0 && feed.every(f => !/skinHair|visit-summary|skin-entry|conditionRecords/.test(fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'))), feed);

console.log(fail ? `visit-summary: ${fail} of ${pass + fail} FAILED` : `visit-summary: all ${pass} pass`);
process.exit(fail ? 1 : 0);
