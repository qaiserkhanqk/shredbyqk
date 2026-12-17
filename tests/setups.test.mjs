// Equipment setups: Gym / Home / Travel (js/setups.js, personal.js equipNow). Run: node tests/setups.test.mjs
import { LIB } from '../js/library.js';
import { SETUPS, ITEMS, setupKey, setupOf, setupEquip, maxKgFor, saveSetup, summary } from '../js/setups.js';
import { equipNow, personalDay, canDo, capLoad } from '../js/personal.js';
import { byId } from '../js/programs.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };

check('three setups: Gym, Home, Travel', SETUPS.map(s => s.label).join() === 'Gym,Home,Travel');
check('equipment to pick includes barbell, dumbbells, bands, bench, pull-up bar, cable, machines', ['barbell', 'dumbbells', 'bands', 'bench', 'pullup', 'cable', 'machines'].every(k => ITEMS.some(i => i.key === k)));
// Default Gym: nothing changes for existing users.
const old = { equip: ['barbell', 'bench'], maxKg: { dumbbells: 30 } };
check('no setup picked = Gym', setupKey({}) === 'gym' && setupKey({ setup: 'moon' }) === 'gym');
check('Gym keeps the existing equipment list exactly', JSON.stringify(equipNow(old)) === JSON.stringify(old.equip) && equipNow({}) === undefined);
check('Gym keeps the existing heaviest dumbbells', maxKgFor(old).dumbbells === 30);
check('Gym with nothing ticked reads "Full gym"', summary({}) === 'Full gym');
// Home and Travel.
check('Home starts with dumbbells and bands', JSON.stringify(setupEquip({ setup: 'home' })) === '["dumbbells","bands"]');
check('Travel starts as bodyweight only', JSON.stringify(setupEquip({ setup: 'travel' })) === '["none"]' && summary({ setup: 'travel' }) === 'Bodyweight only');
const home = { ...old, setup: 'home', setups: saveSetup({}, 'home', { equip: ['dumbbells', 'bench'], dbMax: 20 }) };
check('a saved Home setup is used today', JSON.stringify(equipNow(home)) === '["dumbbells","bench"]' && summary(home) === 'Dumbbells up to 20 kg, Bench');
check('…its heaviest dumbbells cap the weights, not the gym\'s', maxKgFor(home).dumbbells === 20 && capLoad(LIB, 'dbBench', 26, maxKgFor(home))?.kg === 20);
check('…Home without dumbbells has no dumbbell cap', !maxKgFor({ setup: 'home', setups: { home: { equip: ['bands'], dbMax: 20 } } }).dumbbells);
check('…unknown items are dropped on save', saveSetup({}, 'home', { equip: ['dumbbells', 'jetpack'] }).home.equip.join() === 'dumbbells');
check('…saving Gym through saveSetup does nothing (Gym is the profile list)', !saveSetup({}, 'gym', { equip: ['bands'] }).gym);
check('a travel trip still wins while it lasts', JSON.stringify(equipNow({ ...home, travel: { kind: 'none', until: Date.now() + 864e5 } })) === '["none"]');
check('setupOf Gym reads the profile fields', setupOf(old, 'gym').equip.join() === 'barbell,bench' && setupOf(old, 'gym').dbMax === 30);
// Today's session re-maps exercises that need missing equipment to the closest one for the same muscles.
const prog = byId('strengthBuilder'), day = prog.plan[0].items;
const pd = personalDay(day, LIB, { have: equipNow(home) });
check('Home (dumbbells + bench): every exercise today can be done with that equipment', pd.items.every(it => canDo(LIB, it[0], equipNow(home))), pd.items.map(x => LIB[x[0]]?.equipment).join());
check('…barbell lifts are swapped for the same main muscle', pd.swaps.filter(s => s.why === 'equipment' && s.to).every(s => LIB[s.to].muscles[0] === LIB[s.from].muscles[0]) && pd.swaps.some(s => LIB[s.from].equipment === 'Barbell'), JSON.stringify(pd.swaps));
const bw = personalDay(day, LIB, { have: equipNow({ setup: 'travel' }) });
check('Travel (bodyweight): nothing in today\'s list needs equipment', bw.items.every(it => canDo(LIB, it[0], ['none'])), bw.items.map(x => LIB[x[0]]?.equipment).join());
const gym = personalDay(day, LIB, { have: equipNow({}) });
check('Gym: the session is unchanged', JSON.stringify(gym.items) === JSON.stringify(day) && !gym.swaps.length);

console.log(fails ? `setups: ${fails} FAILED` : 'setups: all pass');
process.exitCode = fails ? 1 : 0;
