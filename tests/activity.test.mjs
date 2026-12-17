// Steps read from Apple Health / Health Connect, never typed in. Run: node tests/activity.test.mjs
import * as A from '../js/activity.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const day = i => { const d = new Date(); d.setDate(d.getDate() - i); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fake = (platform, impl) => { globalThis.Capacitor = { isNativePlatform: () => true, getPlatform: () => platform, Plugins: { Steps: impl } }; };

delete globalThis.Capacitor;
check('website: no health store, and it says steps come in by themselves in the app', !A.canSyncSteps() && A.healthStore() === null && /come in by themselves/.test(A.stepsHelp('web')));
check('website: sync does nothing and says so', (await A.syncSteps({})).status === 'web');

fake('ios', { dailySteps: async ({ days }) => ({ days: Array.from({ length: days }, (_, i) => ({ date: day(days - 1 - i), steps: 5000 + i })) }) });
let store = {}, r = await A.syncSteps(store, 14);
check('iPhone: reads 14 days from Apple Health', A.healthStore() === 'ios' && A.storeName() === 'Apple Health' && r.status === 'ok' && r.n === 14 && store[day(0)] === 5013);
store[day(0)] = 9000; await A.syncSteps(store, 14);
check('a later read never lowers a day already counted (a partial sync)', store[day(0)] === 9000);

fake('ios', { dailySteps: async () => ({ days: [{ date: day(1), steps: 0 }, { date: day(0), steps: 0 }] }) });
r = await A.syncSteps({});
check('iPhone, every day 0: treated as "probably not allowed", with how to allow it', r.status === 'empty' && /Settings → Health/.test(A.stepsHelp('empty')));

fake('android', { dailySteps: async () => { throw new Error('permission'); }, requestPermission: async () => ({ granted: true }) });
r = await A.syncSteps({});
check('Android before allowing: "permission", and a button opens Health Connect', A.storeName() === 'Health Connect' && r.status === 'permission' && await A.askPermission() === true);
fake('android', { dailySteps: async () => { throw new Error('Health Connect unavailable'); } });
check('Android without Health Connect: says to install it', (await A.syncSteps({})).status === 'unavailable' && /Health Connect app/.test(A.stepsHelp('unavailable')));

fake('ios', { dailySteps: async () => ({ days: [{ date: 'bad', steps: 5 }, { date: day(0), steps: -3 }, { date: day(1), steps: 999999 }, { date: day(2), steps: 4000 }] }) });
store = {}; await A.syncSteps(store);
check('nonsense from the health store is ignored (bad dates, negative or impossible counts)', Object.keys(store).join() === day(2));

check('reads again when opened if the last read is over 10 minutes old, or failed', A.syncDue({}, Date.now()) && !A.syncDue({ at: Date.now() - 60e3, status: 'ok' }) && A.syncDue({ at: Date.now() - 11 * 60e3, status: 'ok' }) && A.syncDue({ at: Date.now() - 60e3, status: 'empty' }));
delete globalThis.Capacitor;
check('the website never reads (nothing to read)', !A.syncDue({}));
check('average needs 3 days with steps', A.avgSteps({ a: 6000, b: 8000 }, ['a', 'b']) === null && A.avgSteps({ a: 6000, b: 8000, c: 7000 }, ['a', 'b', 'c']) === 7000);
console.log(fails ? `${fails} FAILED` : 'activity: all pass'); if (fails) process.exit(1);
