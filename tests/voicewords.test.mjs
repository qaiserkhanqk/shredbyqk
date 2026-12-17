// What QK's phone actually heard (2026-11-30), through the same Urdu → Roman step the app uses.
// Run: node tests/voicewords.test.mjs
import { hindiToRoman } from '../js/translit.js';
import { parseMeal } from '../js/foodtext.js';
import { prefsFromText } from '../js/dietvoice.js';
import { searchPlaces } from '../js/menus.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const meal = t => { const p = parseMeal(hindiToRoman(t)); return { ids: p.items.map(i => `${i.opts.servings}×${i.ref.id}`), unknown: p.unknown }; };
// A menu read out with no "aur": every food heard is logged, nothing invented.
const menu = meal('वन्य हरित फ्रेंच टोस्ट तो पराठे लस्सी नमकीन लस्सी चाय फ्रेश');
check('menu read out in one go: french toast, paratha, 2 lassi, chai', ['french_toast', 'paratha', 'salted_lassi', 'sweet_lassi', 'chai'].every(id => menu.ids.some(x => x.endsWith('×' + id))), JSON.stringify(menu));
const long = meal('यार में चाहे खाना गया था भी वाहन मैंने दो पराठे खायें हैं एक कमा खाया उसके बाद मेरे भारी खाई है मैंने दो खाई है एक वो खाए टोस्ट खा एक चाय');
check('"do parathe khayen": 2 parathas', long.ids.includes('2×paratha'), JSON.stringify(long));
check('misheard words are asked about, not guessed (no lassi from "chahe", no behari boti from "bhari")', !long.ids.some(x => /lassi|behari/.test(x)), JSON.stringify(long));
check('"wan nihari" = one nihari', meal('वन निहारी').ids.join() === '1×nihari');
// Typed into the search box in Hindi script (no mic): read the same way.
const typed = parseMeal('मैंने एक प्लेट निहारी खाई, एक पराठा खाया, 2 पैनकेक खाया, एक फ्रेंच टोस्ट खाया, lassi, meaty lassi');
check('typed in Hindi script: nihari, paratha, pancakes, french toast, 2 lassi, nothing missed', typed.items.length === 6 && !typed.unknown.length, JSON.stringify(typed.items.map(i => i.ref.id)) + JSON.stringify(typed.unknown));
// "pancakes" in search: pancakes only, no soft drinks ("pepsi coke" glued together is not a typo of it).
const pc = searchPlaces('pancakes', [], 8).map(r => r.item.name);
check('search "pancakes": no soft drinks or sodas', pc.length && !pc.some(n => /drink|soda/i.test(n)), pc.join(' | '));
for (const [t, id] of [['चिकन कढ़ाई', 'chicken_karahi'], ['चिकन कड़ाही', 'chicken_karahi'], ['chicken kadahi', 'chicken_karahi'], ['alwa puri', 'halwa_puri']])
  check(`"${t}" → ${id}`, meal(t).ids.some(x => x.endsWith('×' + id)), JSON.stringify(meal(t)));
// QK's phone, 14:33: a long sentence with pauses, all kept; ice cream shake is one drink.
{ const r = meal('मैंने एक पराठे खाया एक कचौड़ी खाई एक अल्लू मुझे खाई एक चिनाई की प्लेट खाई खायें मैंने फ्रेंच टोस्ट खाया टी फ्रेंच टोस्ट मैंने आइस क्रीम शेक पिया और मैंने चाय पी');
  check('long spoken meal: paratha, kachori, cholay, french toast, milkshake, chai', ['paratha', 'kachori', 'cholay', 'french_toast', 'milkshake', 'chai'].every(id => r.ids.some(x => x.endsWith('×' + id))) && !r.unknown.length, JSON.stringify(r)); }
{ const r = meal('मैंने एक मराठी खाया है एक अल्लू की भी एक रोटी निहारी फ्रेंच पैनकेक चाय और लस्सी');
  check('"मराठी" heard for paratha; "french" alone asked about, not fries', r.ids.includes('1×paratha') && !r.ids.some(x => /fries/.test(x)) && r.unknown.includes('french'), JSON.stringify(r)); }
const said = t => prefsFromText(/[ऀ-ॿ]/.test(t) ? hindiToRoman(t) : t).heard.join(' | ');
for (const t of ['मुझे अंडे पसंद नहीं हैं चिकन पसंद है मीठा पसंद है', 'मैं अंडे नहीं खाता मुझे चिकन और मिठाई पसंद है', 'आई डोंट लाइक एग्स आई लाइक चिकन आई लाइक स्वीट्स', "I don't like eggs, I like chicken, I like sweets"]) {
  const h = said(t); check(`plan: "${t}" → likes chicken and sweets, not eggs`, /likes: .*chicken.*sweet/.test(h) && /not: eggs|can't have: egg/.test(h) && !/not: .*chicken/.test(h), h);
}
check('plan: "not a fan of daal" → not daal', /not: daal/.test(said('not a fan of daal')));
{ const h = said('मुझे मिल्स चाहिए मुझे नहीं पसंद आई डोंट लाइक आई डोंट आई डोंट इस चना कैंट इसे ताँत तो ग्लूटेन');
  check('"i dont is chana" (eat misheard as is) → no chana; gluten heard', /not: .*cholay/.test(h) && /gluten/.test(h), h); }
console.log(fails ? `${fails} FAILED` : 'voicewords: all pass'); if (fails) process.exit(1);
