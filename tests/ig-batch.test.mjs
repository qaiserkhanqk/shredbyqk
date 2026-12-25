// QK brief 02 (25 Dec 2026), sections 4 and 8: a batch of 50 webhook events, from the signed delivery to the phone's
// list, and the phone-side store. The counts are produced by running the events through the real code; the
// expected figures (43, 25, 0, and the six groups) come from the brief and are compared at the end.
// Locally signed fixtures and a made-up member. No real Instagram account is involved.
import { makeIntake, memStore, sign } from '../supabase/functions/_shared/igshare.js';
import * as IG from '../js/ig-store.js';
import * as W from '../js/weekplan.js';
import * as RF from '../js/recipe-ref.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const SECRET = 'batch-secret', ACCOUNT = '17840000000000002', UID = 'member-1', SENDER = '555000111';
const NOW = new Date(2026, 11, 28, 9, 0).getTime();
// The member: halal by default (nothing set), allergic to nuts and peanuts.
const member = () => ({ ownerUid: UID, profile: { sex: 'male', age: 30, weightKg: 80, heightCm: 178, goal: 'cut', trainDays: 3, job: 'desk' }, plan: { days: [1, 3, 5] }, food: { log: [], prefs: {}, style: 'home', planAnswers: null, restrict: { avoid: ['nuts', 'peanut'] } } });

/* ---------- The 43 different posts ---------- */
const complete = [ // 15: everything needed is written in the caption
  ['Chicken karahi', 4, ['1 kg boneless chicken', '300 g tomatoes', '400 g dahi', '280 g onion', '40 g oil']],
  ['Lemon chicken', 2, ['400 g boneless chicken', '20 g oil', '2 onions']],
  ['Chicken and rice bowl', 3, ['600 g boneless chicken', '300 g raw rice', '30 g oil', '150 g tomatoes']],
  ['Beef bhuna', 4, ['800 g boneless beef', '3 onions', '4 tomatoes', '45 g oil']],
  ['Masoor daal', 4, ['250 g dry masoor daal', '1 onion', '2 tomatoes', '25 g ghee']],
  ['Egg bhurji', 2, ['4 eggs', '1 onion', '1 tomato', '10 g oil']],
  ['Yoghurt chicken', 4, ['900 g boneless chicken', '500 g dahi', '30 g oil']],
  ['Tomato chicken', 5, ['1 kg boneless chicken', '600 g tomatoes', '50 g oil', '300 g onion']],
  ['Mutton stew', 4, ['700 g boneless mutton', '400 g onion', '300 g tomatoes', '40 g oil']],
  ['Chicken pulao', 6, ['750 g boneless chicken', '500 g raw rice', '60 g oil', '200 g onion', '200 g dahi']],
  ['Garlic chicken', 2, ['350 g boneless chicken', '15 g oil', '6 cloves garlic', '100 g dahi']],
  ['Beef and rice', 3, ['450 g boneless beef', '240 g raw rice', '25 g oil', '120 g onion']],
  ['Daal chawal', 4, ['200 g dry masoor daal', '300 g raw rice', '20 g ghee', '100 g onion']],
  ['Egg fried rice', 2, ['3 eggs', '2 cups cooked rice', '15 g oil', '1 onion']],
  ['Chicken tomato rice', 4, ['500 g boneless chicken', '350 g raw rice', '250 g tomatoes', '35 g oil']],
].map(([name, n, lines]) => `${name} serves ${n}\n${lines.join('\n')}`);
const incomplete = [ // 10: a dish QK has a measured recipe for, but the caption gives no amounts
  'Chicken karahi 😍 chicken, tomatoes and green chillies. So good', 'Mutton karahi the Lahori way 🔥 full video on my page', 'The best chicken biryani you will make this Eid', 'Chicken tikka on the grill tonight',
  'Seekh kebab, juicy every time', 'Shami kebab like ammi makes', 'Chicken qeema in 20 minutes', 'Cholay for Sunday breakfast', 'Rajma chawal comfort food', 'Moong daal tadka, simple and light',
];
const unclear = [ // 8: Instagram passed on no caption (4), or the caption does not say what to cook (4)
  null, null, null, null,
  'Best protein bowl ever 😍 recipe in bio', 'What I eat in a day as a busy mum', 'High protein dinner idea, so filling, save for later', 'You need to try this, trust me…',
];
const nonFood = ['New drop Friday 👟 sizes 6 to 12, limited pairs', 'Sunset in Hunza 🏔️ take me back', 'Monday motivation: discipline beats mood', 'Leg day done. 5 sets, no excuses', 'My cat judging me again 😹'];
const incompatible = [ // 5: against this member's rules (not halal as written, or nuts and peanuts)
  'Bacon pasta serves 2\n200 g bacon\n200 g pasta\n20 g oil', 'Pepperoni pizza toast serves 2\n4 slices bread\n60 g pepperoni', 'Pesto chicken serves 2\n300 g boneless chicken\n3 tbsp pesto',
  'Satay chicken serves 2\n300 g boneless chicken\n2 tbsp satay sauce\n20 g oil', 'Peanut chicken serves 2\n300 g boneless chicken\n50 g peanuts\n20 g oil',
];
const posts = [...complete, ...incomplete, ...unclear, ...nonFood, ...incompatible].map((title, i) => ({ code: `POST${String(i + 1).padStart(6, '0')}`, title, type: i % 3 === 0 ? 'ig_post' : 'ig_reel' }));

/* ---------- 50 events: the 43 posts, 4 retried deliveries, 3 posts sent a second time ---------- */
function setup() {
  const clock = { t: NOW }, store = memStore(), k = makeIntake({ store, now: () => clock.t, cfg: { enabled: true, verifyToken: 'v', appSecrets: [SECRET], accountId: ACCOUNT, pepper: 'p', sharesPerHour: 100 } });
  const deliver = async (sender, mid, message) => { const raw = new TextEncoder().encode(JSON.stringify({ object: 'instagram', entry: [{ id: ACCOUNT, time: clock.t, messaging: [{ sender: { id: sender }, recipient: { id: ACCOUNT }, timestamp: clock.t, message: { mid, ...message } }] }] })); return (await k.webhook(new Request('https://qk.test/ig', { method: 'POST', body: raw, headers: { 'x-hub-signature-256': await sign(SECRET, raw) } }))).status; };
  const attach = p => ({ type: p.type, payload: { url: `https://www.instagram.com/${p.type === 'ig_reel' ? 'reel' : 'p'}/${p.code}/`, ...(p.title == null ? {} : { title: p.title }) } });
  const connect = async (uid, sender) => { const c = await k.pairStart(uid); await deliver(sender, `pair-${uid}`, { text: c.code }); return k.pairConfirm(uid, true); };
  return { clock, store, k, deliver, attach, connect };
}
const events = [
  ...posts.map((p, i) => ({ mid: `mid-${i + 1}`, p })),
  ...[2, 17, 30, 41].map(i => ({ mid: `mid-${i + 1}`, p: posts[i] })),            // 4: Meta delivering the same message again
  ...[0, 16, 39].map((i, n) => ({ mid: `mid-again-${n + 1}`, p: posts[i] })),      // 3: the member sending the same post again
];
check('the batch is 50 events over 43 different posts', events.length === 50 && new Set(posts.map(p => p.code)).size === 43);

async function run(list, S) {
  const w = setup(); await w.connect(UID, SENDER);
  let ok200 = 0; for (const e of list) { if ((await w.deliver(SENDER, e.mid, { attachments: [w.attach(e.p)] })) === 200) ok200++; w.clock.t += 1000; }
  let worked = 0, n; while ((n = await w.k.work({ max: 20 }))) worked += n;
  IG.setConsent(S, UID, true, NOW); IG.setLink(S, UID, { state: 'connected', hint: '…111' }, NOW);
  const sync = IG.applySync(S, await w.k.list(UID), { uid: UID, c: W.constraints(S), now: w.clock.t });
  return { w, ok200, worked, sync };
}
const S = member(), R = await run(events, S), g = IG.groups(S, UID), pool = IG.pool(S, UID), counts = R.w.k.counts();
check('all 50 deliveries are answered 200', R.ok200 === 50);
check(`43 unique inputs are stored (${R.w.store._t.shares.size})`, R.w.store._t.shares.size === 43);
check(`7 deliveries are recognised as duplicates (${counts.duplicate})`, counts.duplicate === 7);
check('only captions that exist are queued for reading (43 less the 4 with none)', R.worked === 39 && counts.unavailable === 4);
check(`15 complete unique recipes (${g.ready.length})`, g.ready.length === 15, g.ready.map(s => s.title).join());
check(`10 incomplete posts with a measured QK alternative (${g.versions.length})`, g.versions.length === 10, JSON.stringify(g.versions.map(s => s.o.foodId)));
check(`5 incompatible with this member's rules (${g.blocked.length})`, g.blocked.length === 5, JSON.stringify(g.blocked.map(s => [s.x?.dishEvidence, s.o.reason])));
const notFood = g.ideas.filter(s => s.o.reason === 'not-food').length;
check(`5 non-food (${notFood}) and 8 inaccessible or unclear (${g.ideas.length - notFood})`, notFood === 5 && g.ideas.length - notFood === 8, JSON.stringify(g.ideas.map(s => s.o.reason)));
check('nothing is left waiting', g.waiting.length === 0);
check(`25 eligible choices for the planner (${pool.length})`, pool.length === 25);
const fps = pool.filter(p => p.k === 'A').map(p => p.ref.fp), foods = pool.filter(p => p.k === 'B').map(p => p.foodId);
check('0 duplicates: every choice is a different share, every recipe a different recipe, every QK version a different dish', new Set(pool.map(p => p.sid)).size === 25 && new Set(fps).size === 15 && new Set(foods).size === 10);
check('every measured recipe checks, and none is allowed that the rules forbid', pool.filter(p => p.k === 'A').every(p => RF.checkRecipeRef(p.ref)) && g.blocked.every(s => !pool.some(p => p.sid === s.sid)));
const planned = W.planWeek(S, { now: NOW, start: '2026-12-28', pool });
if (!(planned.ok && planned.draft.meetsTargets)) console.log(JSON.stringify(planned.ok ? planned.draft.keys.map(k => [k, planned.draft.days[k].status, planned.draft.days[k].fit, Math.round(planned.draft.days[k].plan.day.kcal), planned.draft.days[k].target.kcal, Math.round(planned.draft.days[k].plan.day.protein), planned.draft.days[k].target.protein, planned.draft.days[k].plan.meals.map(m => m.options[0]?.title + (m.from ? '*' : ''))]) : planned));
check('the batch can be planned: a week built from it meets the targets and uses only eligible choices', planned.ok && planned.draft.meetsTargets && planned.draft.placed.length > 0 && planned.draft.placed.every(sid => pool.some(p => p.sid === sid)));
check('the same batch delivered twice over gives the same 43 and the same 25', await (async () => { const S2 = member(), r2 = await run([...events, ...events.map(e => ({ ...e, mid: e.mid + '-x' }))], S2); return r2.w.store._t.shares.size === 43 && IG.pool(S2, UID).length === 25; })());

/* ---------- Edge batches ---------- */
{
  const S0 = member(), r0 = await run([], S0);
  check('an empty batch: nothing stored, nothing eligible, and a week is still planned from QK\'s own meals', r0.w.store._t.shares.size === 0 && IG.pool(S0, UID).length === 0 && W.planWeek(S0, { now: NOW, start: '2026-12-28', pool: [] }).draft.notes.some(n => n.why === 'no-usable-share'));
  const S1 = member(), r1 = await run([events[0]], S1);
  check('a batch of one complete recipe: one eligible choice', r1.w.store._t.shares.size === 1 && IG.pool(S1, UID).length === 1 && IG.pool(S1, UID)[0].k === 'A');
  const SU = member(), bad = events.filter(e => [...unclear, ...nonFood, ...incompatible].includes(e.p.title)), rU = await run(bad, SU);
  check('a batch with nothing usable: no eligible choice, and the week says no share could be used', IG.pool(SU, UID).length === 0 && rU.w.store._t.shares.size === 18 && W.planWeek(SU, { now: NOW, start: '2026-12-28', pool: IG.pool(SU, UID) }).draft.placed.length === 0);
}

/* ---------- The phone's store ---------- */
{
  const first = structuredClone(S), again = IG.applySync(S, await R.w.k.list(UID), { uid: UID, c: W.constraints(S), now: NOW });
  check('syncing the same list again changes nothing', again.ok && again.added === 0 && again.changed === 0 && same(S.food.ig.shares, first.food.ig.shares));
  check('another account on this phone sees none of these shares and cannot merge into them', IG.groups(S, 'someone-else').ready.length === 0 && IG.pool(S, 'someone-else').length === 0 && IG.applySync(S, await R.w.k.list(UID), { uid: 'someone-else', c: W.constraints(S), now: NOW }).ok === false && IG.exportData(S, 'someone-else') === null);
  check('without consent nothing is merged', (() => { const X = member(); return IG.applySync(X, { shares: [] }, { uid: UID, c: W.constraints(X), now: NOW }).ok === false; })());
  check('"no" from one account stays a no, and is not a yes for another', (() => { const X = member(); IG.setConsent(X, UID, false, NOW); return IG.consentState(X, UID) === 'no' && IG.consentState(X, 'other') === 'unconfirmed'; })());
  check('a made-up or malformed entry from the server is ignored', (() => { const X = member(); IG.setConsent(X, UID, true, NOW); const r = IG.applySync(X, { shares: [null, { sid: '../x', ver: 1 }, { sid: 'ok1', ver: 'one' }, { sid: 'ok2', ver: 1, state: 'extracted', src: { type: 'ig_reel', link: 'javascript:alert(1)' }, x: null }] }, { uid: UID, c: W.constraints(X), now: NOW }); return r.added === 1 && X.food.ig.shares.ok2.src.link === null && X.food.ig.shares.ok2.o.k === 'C'; })());

  // A late import never changes an approved week or an open preview.
  const SW = member(); const rw = await run(events.slice(0, 3), SW), draft = W.planWeek(SW, { now: NOW, start: '2026-12-28', pool: IG.pool(SW, UID) }).draft;
  SW.food.weekDraft = structuredClone(draft); W.approve(SW, structuredClone(draft), { now: NOW }); SW.food.weekDraft = structuredClone(draft);
  const wk = structuredClone(SW.food.week), dr = structuredClone(SW.food.weekDraft);
  for (const e of events.slice(3, 20)) await rw.w.deliver(SENDER, e.mid, { attachments: [rw.w.attach(e.p)] });
  while (await rw.w.k.work()) ;
  const late = IG.applySync(SW, await rw.w.k.list(UID), { uid: UID, c: W.constraints(SW), now: NOW + 60000 });
  check('shares that arrive later are listed as ready for the NEXT plan', late.added === 17 && late.newReady.length > 0 && IG.pool(SW, UID).length > 3);
  check('…and the approved week and the open preview are exactly as they were', same(SW.food.week, wk) && same(SW.food.weekDraft, dr));

  // Rules change → decided again.
  const before = IG.counts(S, UID); S.food.restrict = { avoid: ['nuts', 'peanut', 'dairy'] };
  const changed = IG.resolveAgain(S, W.constraints(S)), afterC = IG.counts(S, UID);
  check('a dairy allergy added later: every share is decided again, and recipes with dahi move to "Not for your plan"', changed > 0 && afterC.ready < before.ready && afterC.blocked > before.blocked && IG.pool(S, UID).every(p => p.k === 'B' || !p.ref.ings.some(([id]) => id === 'dahi' || id === 'ghee')), JSON.stringify([before, afterC]));
  check('deciding again with unchanged rules does nothing', IG.resolveAgain(S, W.constraints(S)) === 0);
  S.food.restrict = { avoid: ['nuts', 'peanut'] }; IG.resolveAgain(S, W.constraints(S));
  check('lifting the rule brings them back', same(IG.counts(S, UID), before));

  // What the member says about a share.
  const a = g.ready[0].sid, b = g.ready[1].sid, c2 = g.versions[0].sid, idea = g.ideas[0].sid;
  IG.setFav(S, a, true); IG.setPin(S, b, true);
  check('a favourite and a pin are kept, and reach the planner', IG.pool(S, UID).find(p => p.sid === a).fav && IG.pool(S, UID).find(p => p.sid === b).pin && W.rankPool(IG.pool(S, UID), { start: '2026-12-28' })[0].sid === b);
  check('an idea cannot be pinned into a plan', IG.setPin(S, idea, true) === false);
  IG.feedback(S, c2, 'never', { now: NOW });
  check('"never suggest" keeps it out of every future plan, and can be undone', !W.rankPool(IG.pool(S, UID), { start: '2026-12-28' }).some(p => p.sid === c2) && IG.undoNever(S, c2) && W.rankPool(IG.pool(S, UID), { start: '2026-12-28' }).some(p => p.sid === c2));
  IG.feedback(S, a, 'not-this-week', { now: NOW, weekStart: '2026-12-28' });
  check('"not this week" leaves it out of that week only', !W.rankPool(IG.pool(S, UID), { start: '2026-12-28' }).some(p => p.sid === a) && W.rankPool(IG.pool(S, UID), { start: '2027-01-04' }).some(p => p.sid === a));
  IG.feedback(S, b, 'made-it', { now: NOW }); IG.feedback(S, b, 'made-it', { now: NOW + 1 });
  check('"I made it" counts as cooked (a save alone does not)', IG.pool(S, UID).find(p => p.sid === b).cooked === 2 && IG.pool(S, UID).find(p => p.sid === g.ready[2].sid).cooked === 0);
  IG.feedback(S, b, 'could-not-cook', { now: NOW + 2 });
  check('"could not cook it" takes one back and unpins it', IG.pool(S, UID).find(p => p.sid === b).cooked === 1 && IG.pool(S, UID).find(p => p.sid === b).pin === false);
  const prod = RF.productOf(g.ready[2].o.ref); S.food.log.push({ id: 'l1', at: NOW, meal: 'Dinner', ref: { t: 'bc', id: prod.code } }, { id: 'l2', at: NOW + 3600e3, meal: 'Dinner', ref: { t: 'bc', id: prod.code } });
  check('logging a recipe from the plan counts as cooked once per day, however many entries', IG.pool(S, UID).find(p => p.sid === g.ready[2].sid).cooked === 1);
  check('an unknown kind of feedback is refused', IG.feedback(S, a, 'loved-it', { now: NOW }) === false);
  check('a new version of a post keeps what the member said about it', (() => { const s = S.food.ig.shares[b], next = { sid: b, ver: s.ver + 1, fp: 'new', state: 'extracted', src: s.src, at: s.at, x: s.x, updatedAt: s.updatedAt + 1 }; IG.setFav(S, b, true); const r = IG.applySync(S, { shares: [next] }, { uid: UID, c: W.constraints(S), now: NOW }); return r.changed === 1 && S.food.ig.shares[b].fav === true && S.food.ig.shares[b].fb.length === 3; })());
  check('a share removed on the server leaves the phone\'s list', (() => { const r = IG.applySync(S, { shares: [{ sid: idea, ver: 1, state: 'removed', updatedAt: 9e15 }] }, { uid: UID, c: W.constraints(S), now: NOW }); return r.removed === 1 && !S.food.ig.shares[idea]; })());
  const ex = IG.exportData(S, UID);
  check('the member\'s own export lists every share with its outcome and what they said', ex.shares.length === 42 && ex.shares.every(s => 'outcome' in s && 'feedback' in s) && ex.link.state === 'connected' && !JSON.stringify(ex).includes(SENDER));
  check('products for the measured recipes are ready to register for logging', IG.products(S, UID).length === IG.groups(S, UID).ready.length && IG.products(S, UID).every(p => p.kind === 'igrecipe' && /^igr-/.test(p.code)));
  check('disconnect keeps the recipes; disconnect-and-delete forgets them', (() => { const X = structuredClone(S); IG.disconnect(X); const kept = Object.keys(X.food.ig.shares).length; IG.disconnect(X, { deleteShares: true }); return kept === 42 && X.food.ig.link.state === 'none' && Object.keys(X.food.ig.shares).length === 0; })());
  check('a code on screen is only good until it expires, and belongs to the account that asked', (() => { const X = member(); IG.setConsent(X, UID, true, NOW); IG.setLink(X, UID, { state: 'code', code: 'QK-ABCDEFGH', expiresAt: NOW + 1000 }, NOW); return !!IG.liveCode(X, NOW) && !IG.liveCode(X, NOW + 1001) && IG.setLink(X, 'other', { state: 'connected' }, NOW) === false; })());
}

console.log(fails ? `\n${fails} failed` : '\nall batch and store checks pass (50 events → 43 unique → 25 eligible, 0 duplicates)');
process.exit(fails ? 1 : 0);
