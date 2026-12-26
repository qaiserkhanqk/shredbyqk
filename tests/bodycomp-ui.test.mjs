// The Body composition screen (js/bodycomp-ui.js). 25 Dec 2026, five-star batch 4: Pakistan and UAE fit. The audit
// found this file had no test. It draws into #bcRoot; here it draws into a stand-in for that element and the text it
// wrote is checked. Every weight and reading is invented for the test.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/bodycomp-ui.test.mjs
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400)}`); if (!ok) fails++; };
// A stand-in page: one element, #bcRoot. It keeps what was written and has no buttons to find.
const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
let present = true;
globalThis.document = { querySelector: q => (q === '#bcRoot' && present ? root : null), getElementById: () => null };
const { renderBodyComp } = await import('../js/bodycomp-ui.js');
const { bodyComp } = await import('../js/bodycomp.js');
const text = () => root.innerHTML.replace(/<svg[\s\S]*?<\/svg>/g, ' [chart] ').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const DAY = 864e5, NOW = new Date(2026, 11, 25, 12).getTime();
const realNow = Date.now; Date.now = () => NOW;

/* ---------- nothing recorded yet ---------- */
renderBodyComp({});
let t = text();
check('an empty account draws the four tiles', ['Weight', 'Body fat', 'Fat-free mass', 'Waist'].every(k => t.includes(k)), t);
check('and says "Not checked yet" rather than a number or a blank', (t.match(/Not checked yet/g) || []).length >= 4 && !/\bundefined\b|\bNaN\b|\bnull\b/.test(t), t);
check('the trend says what is needed: two weigh-ins', /Two weigh-ins and the line appears here\./.test(t) && !t.includes('[chart]'));
check('two ways on: measure body fat, log a weigh-in', /id="bcMeasure"[^>]*data-go="scan"/.test(root.innerHTML) && /id="bcWeigh"[^>]*data-go="food"/.test(root.innerHTML));
check('it says where the numbers come from and that it is not a diagnosis', /Patterns from your own readings\. Not a diagnosis\./.test(t));

/* ---------- with weigh-ins ---------- */
const S = { profile: { sex: 'female', age: 34, heightCm: 162 }, food: { weights: [{ at: NOW - 28 * DAY, kg: 68.4 }, { at: NOW - 14 * DAY, kg: 67.6 }, { at: NOW - 1 * DAY, kg: 66.9 }] } };
const b = bodyComp(S, NOW);
renderBodyComp(S);
t = text();
if (b.weight) {
  check('the newest weight the logic holds is the one on the tile', t.includes(String(b.weight.kg)) && /kg/.test(t), [b.weight, t.slice(0, 200)]);
  check('with two or more weigh-ins the trend line is drawn', b.series.length >= 2 ? t.includes('[chart]') && !/Two weigh-ins and the line appears here/.test(t) : true, b.series.length);
  if (b.trend30) check('the change is said in plain words, with its days', new RegExp(`(Up|Down) ${Math.abs(b.trend30.kg)} kg over ${b.trend30.days} days|About the same over ${b.trend30.days} days`).test(t), [b.trend30, t]);
} else check('the seeded weigh-ins are read by the logic (the test\'s own premise)', false, b);
check('nothing unreadable reaches the screen', !/\bundefined\b|\bNaN\b|\bnull\b|\[object Object\]/.test(t), t);

/* ---------- a device's own figures, named as the device's ---------- */
renderBodyComp({ ...S, healthBody: { fat: [{ at: NOW - DAY, pct: 27.5, source: 'A scale' }], lean: [{ at: NOW - DAY, kg: 48.5 }] } });
t = text();
check('body fat from Apple Health says where it came from', /27\.5/.test(t) && /From Apple Health/.test(t), t.slice(0, 300));

/* ---------- words and safety of what is drawn ---------- */
check('no word the app never uses, no promise', !/accurate|validated|diagnose\b|\btreat\b|\bcure|unlock|elevate|revolutionis|game-changer|guarantee/i.test(t), t);
renderBodyComp({ food: { weights: [{ at: NOW - DAY, kg: 70, srcName: '<img src=x onerror=1>' }] }, healthBody: { fat: [{ at: NOW - DAY, pct: 20, source: '<script>x</script>' }] } });
check('a source name with markup in it is never drawn as markup', !/<script>|<img src=x/.test(root.innerHTML));

/* ---------- the screen is not open ---------- */
present = false; const before = root.innerHTML;
let threw = false; try { renderBodyComp(S); } catch { threw = true; }
check('with no #bcRoot on the page it does nothing and does not fail', !threw && root.innerHTML === before);

Date.now = realNow;
console.log(fails ? `\n${fails} of ${n} failed` : `\nbodycomp-ui: all ${n} pass`);
process.exit(fails ? 1 : 0);
