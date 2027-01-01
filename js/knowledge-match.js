// Finding the answer a question means, for the written answers in js/knowledge-more.js (31 Dec 2026).
// The first matcher (js/knowledge.js) needs the exact phrase. People type "cheeni se daane", "suger acne" and "does
// sugar cause pimples" for one question. Here every word is first turned into a plain idea (pimple, daane, zits →
// acne), one slip in spelling is forgiven, and rare ideas count for more than common ones. Everything runs on the phone.
// Nothing here decides safety: js/chatbot.js reads the message for that before any answer is looked for. Pure.
const IDEAS = {
  acne: 'pimple pimples zit zits breakout breakouts spots daana daane danay dane muhase mohase keel acnes akne', skin: 'jild chehra chehre face rang', dry: 'khushk khushki rookhi dryness flaky', red: 'redness lal surkh laali',
  dark: 'pigmentation melasma daag dhabbe nishan jhaiyan chaiyan', sun: 'dhoop sunlight', sunscreen: 'spf sunblock', moisturiser: 'moisturizer moisturise moisturize cream lotion',
  hair: 'baal balon baalon bal', loss: 'shedding shed fall falling falls girna girte gir jharna jharte jhar losing hairfall thinning', scalp: 'sir', dandruff: 'khushki_sir sikri',
  sugar: 'cheeni chini meetha meethi sweets sweet mithai suger', milk: 'doodh dairy', water: 'pani paani hydration hydrate hydrated', food: 'khana khane khaana diet eat eating foods meal meals', eggs: 'anda anday ande egg', meat: 'gosht', tea: 'chai', coffee: 'kofi',
  sleep: 'neend nind sona sone soya soyi soye sleeping slept sleepy', night: 'raat', early: 'jaldi', late: 'der', nap: 'naps qailula',
  stress: 'tension stressed pareshan pareshani tanao', mood: 'mizaj udaas udas sad low', anxiety: 'anxious ghabrahat bechaini', breathing: 'saans breath breathe', phone: 'screen screens mobile',
  pain: 'dard dukhta dukhti dukhna painful hurt hurts hurting ache aches', sore: 'soreness doms akra', injury: 'chot injured injuries injure', knee: 'ghutna ghutne ghutnay knees', back: 'kamar', shoulder: 'kandha kandhe shoulders', ankle: 'takhna takhne', neck: 'gardan',
  muscle: 'muscles gains patthay pathay', weight: 'wazan weights', fat: 'charbi', run: 'running runs daur daurna bhagna bhaagna jog jogging', walk: 'walking chalna sair', lift: 'lifting lifts', strength: 'taqat strong stronger', workout: 'workouts exercise exercises training train warzish varzish kasrat gym', rest: 'aaram araam', warmup: 'warm-up warm_up',
  period: 'periods mahwari menses haiz menstrual menstruation', pregnancy: 'pregnant hamla hamal', cramps: 'cramp cramping', menopause: 'perimenopause', breastfeeding: 'breastfeed nursing', pmos: 'pcos pcod',
  blood: 'khoon bloods', iron: 'ferritin faulad aayran', thyroid: 'tsh', cholesterol: 'ldl cholestrol colesterol', heart: 'dil', pressure: 'bp', doctor: 'daktar dr', fast: 'fasting roza rozay rozey ramadan ramzan ramadhan', heat: 'garmi hot', cold: 'thanda thandi ice', ill: 'illness sick bimar bukhar fever flu', older: 'buzurg ageing aging old elderly senior 65 60 70 70yr 75 80 walid walida dad dads father dada dadi nana nani abbu parents', age: 'umar umr', brain: 'dimagh dimaag memory yaddasht', kids: 'child children bacha bache bachay teen teens teenager',
  protein: 'protien protin proteen', creatine: 'creatin kreatine creatinine_supp', caffeine: 'caffine caffein', supplement: 'supplements suppliment', stretching: 'stretch stretches', tendon: 'tendons tendinopathy tendonitis',
};
const IDEA = new Map(); for (const [k, v] of Object.entries(IDEAS)) { IDEA.set(k, k); for (const w of v.split(' ')) if (!IDEA.has(w)) IDEA.set(w, k); }
const DROP = new Set(('the a an is are am was were be been to of in on for and or my me i it its this that with do does did doing you your yours why what whats how about app shred muhammad please pls plz tell explain evidence science scientific research study studies source sources proof proven backing behind there any so much many can could should would will shall if when then than too also really actually just get got make makes have has had im ive dont not no yes ok hey hi bhai yaar yar sir_ jee ji ap aap apko aapko mujhe mujhay mera meri mere main mein mai me se sey ka ki ke ko kya kia kyun kyu kyon kaise kese hai hain hy he ho hota hoti hote hoga hogi tha thi raha rahi rahe karna karne karta karti karte karun karoon kar karo kru krna lena leni chahiye chahye wala wali bhi aur ya na nahi nahin nai per par pe liye lye baat batao batayein bata koi kuch sab jo ye yeh wo woh us is_ which who whose from by at as up out one some more most less very good bad better best thing things need want use used using work works help helps cause causes causing affect affects effect effects true myth say says said think know mean means actually safe ok okay wrks wrk wat wats gud legit worth buying thinking anything something evry every still b4 4 2 n r u y ur wid wit abt bout into onto about new real paper guideline guidelines paper stdy evidnce sorce found find showed shows wali kis kaun kaunsi kaunsa kab kitna kitne kitni kahan sirf bas waqai jata jati jate achi acha accha achay behtar zyada kam theek liya lia de do dun doon karke kar ab phir toh agar jab tak wajah asal honestly lol tbh fr ngl whole kind type sort question questions quick salam salaam assalam asalam walaikum hello muhamad muhmamad mohammad thanks shukriya sorry bother plaese please plzz pleas coach qk free name chance idea wondering curious friend friends says saying told forever today tomorrow yesterday now day days week weeks month months mahine hafte din aaj kal thing stuff lot lots bit little big small high low difference vs versus well right okay erm hmm actually basically mean kinda sorta hope sorry long message all').split(' '));
export const wordsOf = t => String(t || '').toLowerCase().replace(/\b(?:vitamin|vit|viatmin) ?-?(a|b12|b|c|d3|d|e|k)\b/g, (_, x) => `vitamin${x === 'd3' ? 'd' : x}`).replace(/\bb ?12\b/g, 'vitaminb12').replace(/\bhemo/g, 'haemo').replace(/\banemi/g, 'anaemi').replace(/\bfiber/g, 'fibre').replace(/\byogurt/g, 'yoghurt').replace(/\bcolor/g, 'colour').replace(/\bestrogen/g, 'oestrogen').replace(/\bbmi\b/g, 'waist').replace(/[’`]/g, "'").replace(/'(s|m|re|ve|ll|d|t)\b/g, '').replace(/[^a-z0-9؀-ۿ -]/g, ' ').split(/[\s]+/).map(w => w.replace(/^-+|-+$/g, '')).filter(Boolean);
const stem = w => (w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1') : w);
const near = (a, b) => { // one slip: a letter wrong, missing, extra or swapped
  if (a === b) return true; const n = a.length, m = b.length; if (Math.abs(n - m) > 1) return false;
  let i = 0; while (i < n && i < m && a[i] === b[i]) i++; let j = 0; while (j < n - i && j < m - i && a[n - 1 - j] === b[m - 1 - j]) j++;
  return n === m ? n - i - j <= 1 || (n - i - j === 2 && a[i] === b[i + 1] && a[i + 1] === b[i]) : Math.max(n, m) - i - j <= 1;
};
/** The ideas in a message, common words left out. `known` (a Set) lets a misspelt word find the word it is one slip from. */
export function ideas(text, known = null) {
  const out = [];
  for (const w of wordsOf(text)) {
    if (DROP.has(w)) continue;
    let k = IDEA.get(w) || IDEA.get(stem(w)) || stem(w);
    if (known && !known.has(k) && w.length >= 5) { let hit = null; for (const [v, idea] of IDEA) if (v.length >= 4 && v[0] === w[0] && near(w, v)) { hit = idea; break; } if (!hit) for (const v of known) if (v.length >= 5 && v[0] === w[0] && near(k, v)) { hit = v; break; } if (hit) k = hit; }
    if (k.length > 1 || /\d/.test(k)) out.push(k);
  }
  return [...new Set(out)];
}
/** Index a list of { keys } once. */
export function index(list) {
  const rows = list.map(e => { const sets = e.keys.map(k => ideas(k)).filter(x => x.length), n = {}; for (const s of sets) for (const k of s) n[k] = (n[k] || 0) + 1; return { e, sets, n, core: Object.keys(n).filter(k => n[k] / sets.length >= 0.5), /* what every way of asking it mentions: "creatine and kidneys" is not the answer to "creatine?" */ size: sets.length || 1, said: new Set(ideas(`${e.a || ''} ${e.more || ''}`)) }; });
  const df = {}; for (const r of rows) for (const k of Object.keys(r.n)) df[k] = (df[k] || 0) + 1;
  const N = rows.length, idf = k => Math.log(1 + N / (df[k] || 0.7)); // a word no answer knows is the rarest: it pulls every score down
  return { rows, idf, known: new Set(Object.keys(df)) };
}
/** Best answers for a question, 0 to 1: how much of the question the answer covers, and how central that is to the answer. */
export function find(ix, text, limit = 3) {
  const q = ideas(text, ix.known); if (!q.length) return [];
  const all = q.reduce((a, k) => a + ix.idf(k), 0), out = [], odd = q.some(k => !ix.known.has(k)); // odd: a word no answer knows
  for (const r of ix.rows) {
    const exact = r.sets.some(x => x.length === q.length && x.every(k => q.includes(k))); // asked in exactly those words
    let got = 0; for (const k of q) if (r.n[k]) got += ix.idf(k) * Math.min(1, 0.45 + 0.55 * Math.sqrt(r.n[k] / r.size) * 1.6); else if (r.said.has(k)) /* only said in the answer itself: half weight */ got += ix.idf(k) * 0.5;
    if (!got) continue;
    let phrase = 0; for (const s of r.sets) { let w = 0, h = 0; for (const k of s) { const i = ix.idf(k); w += i; if (q.includes(k)) h += i; } const f = h / w * Math.min(1, s.length / 2); if (f > phrase) phrase = f; }
    out.push({ e: r.e, s: 0.55 * got / all + 0.45 * phrase + (exact ? 0.12 : 0) - Math.min(0.14, 0.07 * r.core.filter(k => !q.includes(k)).length), cover: got / all, odd, lone: q.length === 1 && !exact }); // lone: one shared word is all there is
  }
  return out.sort((a, b) => b.s - a.s).slice(0, limit);
}
