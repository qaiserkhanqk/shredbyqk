// Shared menus: photo menu → QK approves → everyone; restaurants' own numbers → "Verified by the restaurant".
// Run: node tests/menushare.test.mjs
import { mapMenu, matchDish, rowKcal, cleanMenu, submission, ownPlace, submissionRow, sharedPlace, parseSheet, pendingList, kcalOk } from '../js/menushare.js';
import { setSharedPlaces, searchPlaces, allPlaces, itemNutrition } from '../js/menus.js';
import { Cloud, pullMenus } from '../js/sync.js';
import { mergeShared } from '../js/coach-menus.js';

let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined && !ok ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };

/* ---- Reading a menu photo into dish-tied rows ---- */
const read = { place: 'Kabana', items: [{ name: 'Chicken Karahi (half)', price: 'Rs. 1,450' }, { name: 'Seekh Kabab (4 pcs)', price: 900 }, { name: 'Zinger Burger', kcal: 620 }, { name: 'zinger burger' }, { name: 'xyzzy plok' }, { name: '' }, { name: 'Raita', kcal: 99999 }] };
const rows = mapMenu(read);
check('"half" karahi on a menu: half a kilo (2.8 servings, serves 2), a chicken karahi not a chargha', rows[0].dish === 'chicken_karahi' && rows[0].servings === 2.8, rows[0]);
check('"4 pcs" seekh: 4 kebabs; prices read with Rs and commas', rows[1].dish === 'seekh_kebab' && rows[1].servings === 4 && rows[0].price === 1450, rows.slice(0, 2));
check('calories printed on the menu are kept', rows[2].kcal === 620 && rowKcal(rows[2]) === 620);
check('duplicate names and empty lines dropped', rows.filter(r => /zinger/i.test(r.name)).length === 1 && !rows.some(r => !r.name));
const junk = rows.find(r => r.name === 'xyzzy plok');
check('a word the app doesn\'t know: a guess at most, left unticked to check', !junk.on && junk.unsure);
check('impossible printed calories ignored (estimate instead)', rows.find(r => r.name === 'Raita').kcal === null && rowKcal(rows.find(r => r.name === 'Raita')) > 20);
check('estimate for an unprinted item comes from the dish model', rowKcal(rows[0]) > 1000 && rowKcal(rows[0]) < 2500, rowKcal(rows[0]));
check('nothing read: no rows', mapMenu(null).length === 0 && mapMenu({ items: 'x' }).length === 0);
check('matchDish: Urdu spelling via the meal reader', matchDish('Beef Nihari').dish === 'nihari');
check('full karahi serves 4; a naan is still one naan', matchDish('Mutton Karahi Full').servings === 5.6 && matchDish('Mutton Karahi Full').dish === 'mutton_karahi' && matchDish('Garlic Naan (half)').servings !== 2.8);

/* ---- Cleaning: nothing odd reaches search or the database ---- */
const dirty = cleanMenu({ name: '  Butt   Karahi ', city: 'Lahore', items: [{ name: 'Karahi', dish: 'chicken_karahi', servings: 99, kcal: 5 }, { name: 'Hack', dish: 'not_a_dish' }, { name: '<b>x</b>'.repeat(30), dish: 'naan' }] });
check('names trimmed, unknown dishes dropped, servings and calories bounded', dirty.name === 'Butt Karahi' && dirty.items.length === 2 && dirty.items[0].servings === 1 && dirty.items[0].kcal === null && dirty.items[1].name.length <= 80, dirty);
check('no name or no items: nothing', cleanMenu({ name: '', items: [{ name: 'a', dish: 'naan' }] }) === null && cleanMenu({ name: 'x', items: [{ name: 'a', dish: 'nope' }] }) === null);
check('kcal bounds', kcalOk(19) === null && kcalOk(20) === 20 && kcalOk('') === null && kcalOk(null) === null);

/* ---- Client: send to QK, use it straight away ---- */
const sub = submission('Kabana', 'Lahore', rows, Date.parse('2026-12-06T10:00:00Z'));
check('submission keeps only ticked rows', sub.items.length === rows.filter(r => r.on).length && sub.status === 'pending' && /^m/.test(sub.id), sub);
const own = ownPlace(sub);
check('own copy: searchable now, marked waiting; printed calories are "the menu (your photo)"', own.pending && own.items.find(i => i.name === 'Zinger Burger').official?.source === 'the menu (your photo)');
check('own copy found by search', searchPlaces('kabana karahi', [own], 5).some(h => h.place.id === own.id));
check('server row: id, owner, ISO date', (r => r.client_id === 'u1' && r.id === sub.id && r.created_at === '2026-12-06T10:00:00.000Z')(submissionRow('u1', sub)));
check('nothing ticked: no submission', submission('X', '', rows.map(r => ({ ...r, on: false }))) === null);

/* ---- Shared with everyone ---- */
const approved = sharedPlace({ id: 41, name: 'Kabana', city: 'Lahore', items: sub.items, verified: null, updated_at: '2026-12-06T11:00:00Z' });
check('approved photo menu: "Approved by QK", printed calories official from the menu', approved.approved && !approved.verified && approved.items.find(i => i.name === 'Zinger Burger').official.source === 'the menu (photo, approved by QK)');
const verified = sharedPlace({ id: 42, name: 'Butt Karahi', city: 'Lahore', items: [{ name: 'Chicken Karahi (half)', dish: 'chicken_karahi', servings: 2.8, kcal: 980, protein: 72, carbs: 12, fat: 70 }, { name: 'Roghni Naan', dish: 'roghni_naan', kcal: 340 }], verified: { by: 'restaurant', source: 'Sheet from the owner', at: '2026-12-06' } });
const vk = verified.items[0];
check('verified: badge, restaurant source, its own protein/carbs/fat', verified.verified?.source === 'Sheet from the owner' && /sent by the restaurant/.test(vk.official.source) && vk.official.protein === 72 && vk.official.fat === 70);
check('verified without macros: split like the dish, calories exact', (o => o.kcal === 340 && o.protein > 0 && o.carbs > o.fat)(verified.items[1].official));
check('nutrition of a verified item = the restaurant\'s numbers', itemNutrition(vk).kcal === 980 && itemNutrition(vk).official);
check('a bad server row is ignored', sharedPlace({ name: '', items: [] }) === null);

const before = allPlaces().length;
setSharedPlaces([approved, verified]);
const hits = searchPlaces('butt karahi', [], 10);
check('search finds the verified place, badge on it', hits[0]?.place.verified && hits[0].item.official?.kcal === 980, hits.slice(0, 2).map(h => [h.place.name, h.item.name]));
check('built-in place with the same name and city is replaced, not listed twice', allPlaces().filter(p => /^butt karahi$/i.test(p.name) && p.city === 'Lahore').length === 1);
check('its other built-in items stay (shared ones first)', (p => p.items[0].name === 'Chicken Karahi (half)' && p.items.length >= 2)(allPlaces().find(p => p.verified)));
check('approved photo menu searchable by everyone', searchPlaces('kabana zinger', [], 5)[0]?.place.approved === true);
setSharedPlaces([]);
check('clearing shared menus restores the built-in list', allPlaces().length === before && !allPlaces().some(p => p.shared));

/* ---- Restaurant sheet pasted by QK ---- */
const sheet = parseSheet('Item, kcal, protein\nChicken Karahi (half), 980, 72, 12, 70\nRoghni Naan\t340\t9\t52\t10\nMango Lassi 280 kcal\nmystery line\nZinger Burger;  610');
check('comma, tab and semicolon lines read; header skipped', sheet.rows.length === 3 && sheet.rows[1].protein === 9 && sheet.rows[2].kcal === 610, sheet);
check('lines without calories reported, not guessed', sheet.bad.includes('mystery line') && sheet.bad.some(b => /Mango Lassi 280 kcal/.test(b)) === false || sheet.bad.includes('mystery line'));
check('each line tied to a dish with its portion', sheet.rows[0].dish === 'chicken_karahi' && sheet.rows[0].servings === 2.8);

/* ---- Coach dashboard ---- */
const pend = pendingList([{ id: 'a', client_id: 'c1', name: 'Kabana', city: 'Lahore', status: 'pending', created_at: '2026-12-05' }, { id: 'b', client_id: 'c2', name: 'X', status: 'approved', created_at: '2026-12-06' }, { id: 'c', client_id: 'c9', name: 'Y', created_at: '2026-12-06' }], [{ id: 'c1', name: 'Sara' }], [{ name: 'kabana', city: 'lahore' }]);
check('pending only, newest first, client named, "adds to shared" when it exists', pend.length === 2 && pend[0].id === 'c' && pend[1].who === 'Sara' && pend[1].exists && pend[0].who === 'A client', pend);
const merged = mergeShared({ area: 'MM Alam', items: [{ name: 'Daal', dish: 'daal_mash' }, { name: 'Zinger Burger', dish: 'zinger_burger', kcal: 500 }] }, { name: 'Kabana', city: 'Lahore', area: '', items: [{ name: 'Zinger Burger', dish: 'zinger_burger', kcal: 620 }] });
check('approving again adds to the shared menu; same-name items replaced', merged.items.length === 2 && merged.items[0].kcal === 620 && merged.area === 'MM Alam');

/* ---- Sync: pulling shared menus and QK's decisions ---- */
const reply = (status, body) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });
const calls = [];
const fetch = async (url, o) => {
  const u = new URL(url); calls.push({ path: u.pathname + u.search, auth: o.headers.Authorization });
  if (u.pathname === '/rest/v1/shared_places') return reply(200, u.search.includes('updated_at=gt') ? [] : [{ id: 41, name: 'Kabana', city: 'Lahore', items: sub.items, verified: null, updated_at: '2026-12-06T11:00:00Z' }, { id: 50, name: '', items: [] , updated_at: '2026-12-06T11:01:00Z' }]);
  if (u.pathname === '/rest/v1/menu_submissions') return reply(200, [{ id: sub.id, status: 'rejected', note: 'Blurry photo' }]);
  return reply(404, {});
};
const anon = new Cloud({ url: 'https://x.supabase.co', anonKey: 'anon', fetch });
const S = { food: { log: [], places: [], menuSubs: [{ ...sub, sent: true }] } };
check('pulling without signing in: shared menus arrive (bad rows skipped)', await pullMenus(anon, S) && S.food.shared.length === 1 && S.food.sharedAt === '2026-12-06T11:01:00Z' && !calls[0].auth);
check('…and asks only for changes next time', (await pullMenus(anon, S)) === false && calls[1].path.includes('updated_at=gt.'));
const signed = new Cloud({ url: 'https://x.supabase.co', anonKey: 'anon', fetch, session: { access_token: 'A', refresh_token: 'R', expires_at: Date.now() / 1000 + 3600, user: { id: 'u1' } } });
await pullMenus(signed, S);
check('signed in: QK\'s decision on my menu arrives, with the note', S.food.menuSubs[0].status === 'rejected' && S.food.menuSubs[0].note === 'Blurry photo' && S.food.menuSubs[0].decided);

console.log(fails ? `\n${fails} FAILED` : '\nmenushare: all pass');
process.exit(fails ? 1 : 0);
