// Hindi letters → Roman Urdu letters. Why: no iPhone can listen in Urdu, so the app listens in Hindi (the same spoken
// language), but the iPhone then writes the words in Hindi letters (found on a real phone, 2026-11-30: "खाए हैं").
// A client who chose Urdu reads Roman Urdu, and the food and coach code understand Roman Urdu, so it's turned back here.
const C = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'w', 'श': 'sh', 'ष': 'sh',
  'स': 's', 'ह': 'h', 'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'फ़': 'f', 'ड़': 'r', 'ढ़': 'rh', 'य़': 'y' };
const NUKTA = { 'क': 'क़', 'ख': 'ख़', 'ग': 'ग़', 'ज': 'ज़', 'फ': 'फ़', 'ड': 'ड़', 'ढ': 'ढ़', 'य': 'य़' };
const V = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri', 'ऑ': 'o', 'ऍ': 'e' };
const M = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'oo', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॉ': 'o', 'ॅ': 'e' }; // ॉ/ॅ: English "o"/"e" (डॉक्टर, इनटॉलरेंट)
const DIGIT = '०१२३४५६७८९';
// Words people spell one way in Roman Urdu, whatever the letters say.
// English food words the iPhone writes in Hindi letters when listening in Hindi ("पैनकेक" → "painkek").
const LOAN = { kaint: 'cant', kaant: 'cant', marathi: 'paratha', marathe: 'parathe', aais: 'ice', aice: 'ice', alloo: 'aloo', allu: 'aloo', aaloo: 'aloo', chinaee: 'chanay', chinai: 'chanay', chine: 'chanay', phroots: 'fruits', phruts: 'fruits', phroot: 'fruit', phrut: 'fruit', glooten: 'gluten', glutan: 'gluten', glooton: 'gluten', elarji: 'allergy', elarjee: 'allergy', ailarji: 'allergy', elargi: 'allergy', laiktoj: 'lactose', laiktos: 'lactose', laiktoz: 'lactose', inatolarent: 'intolerant', intolarent: 'intolerant', inatolrent: 'intolerant', dairee: 'dairy', deyari: 'dairy', aaee: 'i', aai: 'i', laik: 'like', laaik: 'like', dont: 'dont', daunt: 'dont', egs: 'eggs', eggs: 'eggs', egg: 'egg', swits: 'sweets', svits: 'sweets', swit: 'sweet', svit: 'sweet', dejart: 'dessert', dijart: 'dessert', mithaee: 'mithai', mithae: 'mithai', mitha: 'meetha', mithi: 'meethi', hait: 'hate', vant: 'want', dait: 'diet', plan: 'plan', plain: 'plan', painkek: 'pancake', painkeks: 'pancakes', phrench: 'french', phrainch: 'french', tost: 'toast', tosta: 'toast', brai: 'bread', bred: 'bread', barger: 'burger', bargar: 'burger', pijja: 'pizza', pija: 'pizza', saindvich: 'sandwich', sainduich: 'sandwich', sandvich: 'sandwich', chikan: 'chicken', chiken: 'chicken', bif: 'beef', phish: 'fish', amlet: 'omelette', aamlet: 'omelette', omlet: 'omelette', jus: 'juice', joos: 'juice', kauphi: 'coffee', kophi: 'coffee', kek: 'cake', biskit: 'biscuit', biskut: 'biscuit', nudals: 'noodles', nudls: 'noodles', pasta: 'pasta', rais: 'rice', salad: 'salad', chij: 'cheese', chiz: 'cheese', batar: 'butter', makkhan: 'makhan', phrais: 'fries', phraij: 'fries', shek: 'shake', milkashek: 'milkshake', ots: 'oats', banana: 'banana', aipal: 'apple', sepal: 'apple', eg: 'egg', protin: 'protein', vhe: 'whey', ve: 'whey', yogart: 'yogurt', grenola: 'granola', kraisant: 'croissant', donat: 'donut', vaphal: 'waffle', vaiphal: 'waffle', stek: 'steak', kabab: 'kebab', nagets: 'nuggets', ais: 'ice', krim: 'cream', mayonij: 'mayo', sos: 'sauce', ketchap: 'ketchup', ti: 'tea', mafin: 'muffin', brauni: 'brownie' };
const FIX = { 'hain': 'hain', 'hai': 'hai', 'ghi': 'ghee', 'chay': 'chai', 'chaay': 'chai', 'dahi': 'dahi', 'aur': 'aur', 'main': 'main', 'mein': 'mein', 'nahin': 'nahi', 'kya': 'kya', 'kyaa': 'kya', 'men': 'mein', 'aip': 'app', 'achchha': 'acha', 'achchhi': 'achi', 'khaee': 'khai', 'paee': 'pai', 'gaee': 'gai', 'hun': 'hoon', 'hoon': 'hoon' };

function word(w) {
  const u = []; // units: { c: consonant | null, v: vowel | null (inherent a), dead: virama }
  const chars = [...w.normalize('NFC')];
  for (let i = 0; i < chars.length; i++) {
    let ch = chars[i];
    if (chars[i + 1] === '़' && NUKTA[ch]) { ch = NUKTA[ch]; i++; }
    if (C[ch]) u.push({ c: C[ch], v: null });
    else if (V[ch]) u.push({ c: '', v: V[ch] });
    else if (M[ch] && u.length) u[u.length - 1].v = M[ch];
    else if (ch === '्' && u.length) u[u.length - 1].dead = true;
    else if ((ch === 'ं' || ch === 'ँ') && u.length) u[u.length - 1].nasal = true;
    else if (ch === 'ः' && u.length) u[u.length - 1].v = (u[u.length - 1].v || 'a') + 'h';
    else if (DIGIT.includes(ch)) u.push({ raw: String(DIGIT.indexOf(ch)) });
    else u.push({ raw: ch });
  }
  // Hindi drops the written "a" at the end of a word and between a vowel-consonant and consonant-vowel (kar-na, not ka-ra-na).
  const sounds = x => x && !x.raw && (x.v != null || !x.dead);
  for (let i = u.length - 1; i >= 0; i--) {
    const x = u[i]; if (x.raw || !x.c || x.v != null || x.dead) continue;
    const next = u[i + 1], prev = u[i - 1];
    if (!next || next.raw) { if (i > 0) x.dead = true; continue; } // last letter (a one-letter word keeps it: "na")
    if (prev && !prev.raw && !prev.drop && next.c && sounds(next) && !next.dead && !next.drop) x.drop = true;
  }
  let out = '';
  for (const x of u) {
    if (x.raw) { out += x.raw; continue; }
    out += x.c + (x.dead || x.drop ? '' : x.v ?? 'a') + (x.nasal ? 'n' : '');
  }
  return FIX[out] || LOAN[out] || out;
}

/** "2 kebab खाए हैं" → "2 kebab khae hain". Text without Hindi letters comes back unchanged. */
export function hindiToRoman(text) {
  const t = String(text || '');
  if (!/[ऀ-ॿ]/.test(t)) return t;
  return t.replace(/[ऀ-ॿ]+/g, word).replace(/।/g, '.');
}
