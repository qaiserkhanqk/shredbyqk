// Progress photos: one per pose per day, resizing, and which two to compare.
import * as P from '../js/photos.js';
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const D = (y, m, d) => new Date(y, m, d, 9).getTime();
check('one photo per pose per day', P.photoKey('front', D(2026, 11, 4)) === '2026-12-04_front' && P.photoKey('front', D(2026, 11, 4) + 3600e3) === P.photoKey('front', D(2026, 11, 4)));
check('big photos shrink to 720 wide, same shape; small ones stay', JSON.stringify(P.fitSize(3024, 4032)) === '{"w":720,"h":960}' && P.fitSize(600, 800).w === 600);
const L = [
  { key: '2026-10-01_front', pose: 'front', at: D(2026, 9, 1) }, { key: '2026-12-04_front', pose: 'front', at: D(2026, 11, 4) },
  { key: '2026-11-01_front', pose: 'front', at: D(2026, 10, 1) }, { key: '2026-11-01_side', pose: 'side', at: D(2026, 10, 1) },
];
const p = P.pair(L, 'front');
check('compare: the first against the newest', p.first.key === '2026-10-01_front' && p.last.key === '2026-12-04_front' && p.days === 64, JSON.stringify(p));
check('compare: a chosen older date against the newest', P.pair(L, 'front', '2026-11-01_front').first.key === '2026-11-01_front');
check('one photo only: nothing to compare yet', P.pair(L, 'side').same === true);
check('no photo for a pose: nothing', P.pair(L, 'back') === null);
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('photos: all pass');
