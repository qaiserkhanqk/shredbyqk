// Entry links (owner's brief §3, 17 Dec 2026: "Acquire clients by demonstrating useful coaching"). Pure: no DOM,
// storage, network or clock reads, so every rule here is unit tested (tests/entry-links.test.mjs). The screens are in
// js/entry-ui.js; the contract is written up in docs/launch/link-contract.md.
//
// A link carries at most three things, all allowlisted and none of them personal:
//   go  where it opens (a key from DESTINATIONS, never a URL)
//   c   an opaque campaign code (QK's short videos, a partner's QR code, or a member's invitation)
//   l   the language of the preview: en, ur or roman
// Everything else is dropped on arrival and removed from the address bar. A member ID, symptom, diagnosis, plan,
// result, coach access code, email or phone number is never read, kept or passed on, whatever it is called.
// The public address is not hard-coded: buildLink takes a base, and the app uses ENTRY.publicBase. 18 Dec 2026 (V300
// audit, Phase 3): the app no longer falls back to the address it was opened from. On the phone that is capacitor://
// or a localhost address, which nobody else can open, so a "shared" invitation went nowhere and still used up the
// day's offer. publicBase() below accepts only a public https address; with none configured, invitations stay off.

export const LINK_VERSION = 1;
export const ENTRY = { publicBase: '' }; // set once QK confirms the public domain; empty = invitations off (never guessed)
export const PARAMS = Object.freeze(['go', 'c', 'l']);
export const LANGS = Object.freeze(['en', 'ur', 'roman']);

// Where a link may open. `safety` marks the routes that ask the short exercise safety check before anything starts.
export const DESTINATIONS = Object.freeze({
  try: { safety: false },     // the "Try something now" choices (strength, a quiet break, easy movement)
  plan: { safety: false },    // "Build my plan" (the sign-up asks about pain and limits itself)
  strength: { safety: true }, // a short strength session today
  move: { safety: true },     // a walk or easy movement today
  calm: { safety: false },    // a quiet break: slow breathing
  meal: { safety: false },    // log one meal or estimate one portion; no diet, weight or target needed
});

// Campaign codes: a channel prefix and an opaque tail. Nothing in a code says who made it or who it is for.
//   v-xxxxxx   QK's short videos (registered in CAMPAIGNS)
//   qr-xxxxxx  a partner's QR code (registered in CAMPAIGNS)
//   m<day36>-xxxxxx  a member's invitation, made on their phone: the day it was made (days since 1 Jan 1970, base 36)
//                    and six random characters. No member ID, so it cannot be traced back to the person who shared it.
export const CHANNELS = Object.freeze({ v: 'video', qr: 'partner', m: 'invite' });
export const INVITE_DAYS = 60; // [J] a member's invitation stops counting as one after 60 days; the link still opens
const CODE_RE = /^(?:(v|qr)-([a-z0-9]{4,12})|(m)([a-z0-9]{3,5})-([a-z0-9]{6}))$/;
const DAY = 864e5;

// QK's registered campaigns: { code, channel, from, until } (ISO dates, inclusive). Empty until QK publishes some;
// js/entry-ui.js passes this list, and the tests pass their own. A code not listed here still opens the destination
// but credits nothing.
export const CAMPAIGNS = Object.freeze([]);

// Parameter names that may carry something personal or clinical. If any arrive, the link still opens its destination
// (when allowlisted), but its campaign code is not credited, because the sender may have built it by hand.
const SENSITIVE = /^(?:uid|user(?:_?id)?|member(?:_?id)?|id|email|e-?mail|phone|tel|mobile|name|symptoms?|diagnos[ie]s|condition|injury|pain|plan|program(?:me)?|results?|report|score|weight|bloods?|coach(?:_?code)?|invite(?:_?code)?|code|token|access|password|dob|age|sex|gender|lat|lng|city|country)$/i;

const clean = v => String(v ?? '').trim().toLowerCase();

/** The channel of a well-formed code ('video' | 'partner' | 'invite'), or null for anything else. */
export function channelOf(code) {
  const m = CODE_RE.exec(clean(code)); if (!m) return null;
  return CHANNELS[m[1] || m[3]];
}

/** A member's invitation code for today: m<day36>-<6 random>. rand() is injected so tests are repeatable. */
export function inviteCode(now = Date.now(), rand = Math.random) {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789'; // no 0/o or 1/l: easier to read out loud
  let tail = ''; for (let i = 0; i < 6; i++) tail += abc[Math.floor(rand() * abc.length) % abc.length];
  return `m${Math.floor(now / DAY).toString(36)}-${tail}`;
}

/** Is a known campaign or invitation in date? Returns 'ok' | 'expired' | 'unknown' | 'invalid'. Dates are whole UTC
 *  days, so Karachi (UTC+5) and Dubai (UTC+4) agree on when a code ends. */
export function codeStatus(code, { now = Date.now(), campaigns = CAMPAIGNS } = {}) {
  const c = clean(code), m = CODE_RE.exec(c);
  if (!m) return 'invalid';
  const today = Math.floor(now / DAY);
  if (m[3]) {
    const made = parseInt(m[4], 36);
    if (!Number.isFinite(made) || made > today + 1) return 'invalid'; // a code from the future was made up
    return today - made > INVITE_DAYS ? 'expired' : 'ok';
  }
  const reg = campaigns.find(x => clean(x.code) === c);
  if (!reg) return 'unknown';
  const d = s => Math.floor(Date.parse(s + 'T00:00:00Z') / DAY);
  if (reg.from && today < d(reg.from)) return 'unknown'; // not started yet: treated as not issued
  if (reg.until && today > d(reg.until)) return 'expired';
  return 'ok';
}

/**
 * Read a link. Accepts a full URL, a query string or URLSearchParams.
 * Returns { present, dest, code, channel, status, lang, dropped, sensitive }:
 *   present   false when the address has no entry-link parameters at all (an ordinary open)
 *   dest      an allowlisted destination, or null
 *   status    'ok' | 'none' (no code) | 'unknown' | 'expired' | 'invalid' | 'withheld' (sensitive extras arrived)
 *   dropped   names of the parameters removed (never their values)
 */
export function parseEntry(input, { now = Date.now(), campaigns = CAMPAIGNS } = {}) {
  let q;
  try {
    if (input instanceof URLSearchParams) q = input;
    else { const s = String(input ?? ''); q = new URLSearchParams(/^[a-z]+:\/\//i.test(s) ? new URL(s).search : s.replace(/^[^?]*\?/, '').replace(/#.*$/, '')); }
  } catch { q = new URLSearchParams(); }
  const keys = [...new Set([...q.keys()])];
  const present = keys.includes('go') || keys.includes('c');
  const dropped = present ? keys.filter(k => !PARAMS.includes(k)) : [];
  const sensitive = dropped.some(k => SENSITIVE.test(k));
  const out = { present, dest: null, code: null, channel: null, status: 'none', lang: 'en', dropped, sensitive };
  if (!present) return out;
  const go = clean(q.get('go'));
  out.dest = Object.hasOwn(DESTINATIONS, go) ? go : null;
  const l = clean(q.get('l')); out.lang = LANGS.includes(l) ? l : 'en';
  const raw = q.get('c');
  if (raw != null && raw !== '') {
    const st = codeStatus(raw, { now, campaigns });
    out.status = st;
    if (st !== 'invalid') { out.code = clean(raw); out.channel = channelOf(raw); }
  }
  if (!out.dest && go) out.status = 'invalid'; // an unknown destination: nothing opens from it
  if (!out.dest && !go && out.code) out.dest = 'try'; // a bare code opens the gentle start
  if (sensitive) { out.status = 'withheld'; out.code = null; out.channel = null; }
  return out;
}

/** The address bar after arrival: the same page with the entry parameters (and anything dropped) removed. */
export function cleanedSearch(search) {
  const q = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  if (!q.has('go') && !q.has('c')) return null; // nothing to clean
  return ''; // every parameter on an entry link is either used once or dropped, so none stays
}

// Host names that only work on this device or a private network, or are reserved and never public (RFC 2606, 6761,
// 6762, 8375). A single-label name ("shred") or an IP literal is never a configured public address either.
const PRIVATE_HOST = /(?:^|\.)(?:localhost|local|internal|intranet|lan|home|home\.arpa|corp|test|invalid|example|onion|localdomain)$/i;
/**
 * The public address invitations and campaign links may be built on, or null. Accepts only https with a public DNS
 * name: no localhost, device-only or private address, IP literal, capacitor://, file:, ionic:// or other app scheme,
 * user name or password. A query or fragment is dropped. Never throws.
 */
export function publicBase(candidate) {
  const raw = String(candidate ?? '').trim(); if (!raw) return null;
  let u; try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  const h = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!h || !h.includes('.') || PRIVATE_HOST.test(h)) return null;
  if (/^[\d.]+$/.test(h) || h.startsWith('[') || h.includes(':')) return null; // IPv4 or IPv6 literal
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) || h.split('.').some(p => !p || p.startsWith('-') || p.endsWith('-'))) return null;
  return `${u.origin}${u.pathname}`;
}

/** Build a link. Throws on anything outside the contract, so a bad link is never shared. The base must pass
 *  publicBase (18 Dec 2026: an http, localhost or device-only base used to be accepted). */
export function buildLink({ base, dest, code = null, lang = null } = {}) {
  const b = publicBase(base);
  if (!b) throw new Error('buildLink: base must be a public https address');
  if (!Object.hasOwn(DESTINATIONS, dest)) throw new Error(`buildLink: unknown destination "${dest}"`);
  if (code != null && !channelOf(code)) throw new Error('buildLink: the campaign code is not in the contract format');
  if (lang != null && !LANGS.includes(lang)) throw new Error('buildLink: lang must be en, ur or roman');
  const q = new URLSearchParams({ go: dest }); if (code) q.set('c', clean(code)); if (lang && lang !== 'en') q.set('l', lang);
  return `${b}?${q}`;
}

/* ---------- Words: English, Urdu and Roman Urdu. Written by Claude; a native speaker should check them. ---------- */
const W = {
  en: {
    try: ['Try something now', 'A short strength session, a quiet break or easy movement. No account, weight or watch needed.'],
    plan: ['Build my plan', 'A few short questions, then a weekly plan for training, food and recovery. You can skip most of them.'],
    strength: ['A short strength session', 'About 10 to 20 minutes with no equipment, today only. QK counts your reps and talks you through it.'],
    move: ['Easy movement', 'A walk or gentle mobility, today only.'],
    calm: ['A quiet break', 'A few minutes of slow breathing.'],
    meal: ['Log one meal', 'Take a photo or type what you ate and see a portion estimate. No diet, weight or target needed.'],
    from: { video: 'From one of QK\'s short videos', partner: 'From a partner\'s QR code', invite: 'Someone invited you' },
    ended: 'This link\'s offer has ended, but you can still start.',
    unknown: 'This link opens normally.',
    invalid: 'This link wasn\'t recognised, so nothing was changed. You can still look around.',
    withheld: 'This link had extra details, so they were removed and not kept.',
    offline: 'You\'re offline. This still works, and nothing on this phone changes until you choose.',
    returning: 'You already have a plan. This opens without changing it.',
    replaceAsk: 'You already have a plan. Keep it, or build a new one?',
    keep: 'Keep my plan', rebuild: 'Build a new plan', go: 'Continue', notNow: 'Not now',
    remember: 'Remember which link brought me here (optional). It stays on this phone and only counts which kind of link helped.',
    opens: 'This opens:',
    safetyQ: 'Before you move: has a doctor told you not to exercise, or do you have chest pain, fainting or sharp pain right now?',
    safetyNo: 'No, I\'m fine to move', safetyYes: 'Yes, or not sure',
    safetyHold: 'Then nothing starts today. Please check with a doctor or physio first. A quiet break is fine if you\'d like one.',
    shareTitle: 'Invite someone to try a session', shareDefault: 'Try a short session with me',
    shareNote: 'Optional. Edit the words first. The link opens the gentle start, with nothing about you or your training in it.',
    shareBtn: 'Share…', copyBtn: 'Copy', copied: 'Copied. Paste it wherever you like.', previewLabel: 'They\'ll see:',
  },
  ur: {
    try: ['ابھی کچھ آزمائیں', 'مختصر طاقت کی ورزش، سکون کا وقفہ یا ہلکی حرکت۔ اکاؤنٹ، وزن یا گھڑی کی ضرورت نہیں۔'],
    plan: ['میرا پلان بنائیں', 'چند مختصر سوال، پھر ورزش، کھانے اور آرام کا ہفتہ وار پلان۔ زیادہ تر سوال چھوڑے جا سکتے ہیں۔'],
    strength: ['مختصر طاقت کی ورزش', 'بغیر سامان کے تقریباً 10 سے 20 منٹ، صرف آج۔'],
    move: ['ہلکی حرکت', 'چہل قدمی یا ہلکی موبلٹی، صرف آج۔'],
    calm: ['سکون کا وقفہ', 'چند منٹ آہستہ سانس۔'],
    meal: ['ایک کھانا درج کریں', 'تصویر لیں یا لکھیں کہ کیا کھایا، اور مقدار کا اندازہ دیکھیں۔ کوئی ڈائٹ، وزن یا ہدف ضروری نہیں۔'],
    from: { video: 'QK کی ایک مختصر ویڈیو سے', partner: 'ایک پارٹنر کے QR کوڈ سے', invite: 'کسی نے آپ کو دعوت دی ہے' },
    ended: 'اس لنک کی پیشکش ختم ہو چکی ہے، لیکن آپ پھر بھی شروع کر سکتے ہیں۔',
    unknown: 'یہ لنک معمول کے مطابق کھلتا ہے۔',
    invalid: 'یہ لنک پہچانا نہیں گیا، اس لیے کچھ نہیں بدلا۔',
    withheld: 'اس لنک میں اضافی تفصیلات تھیں، وہ ہٹا دی گئیں اور محفوظ نہیں کی گئیں۔',
    offline: 'آپ آف لائن ہیں۔ یہ پھر بھی چلتا ہے، اور جب تک آپ نہ چنیں اس فون پر کچھ نہیں بدلتا۔',
    returning: 'آپ کا پلان پہلے سے موجود ہے۔ یہ اسے بدلے بغیر کھلتا ہے۔',
    replaceAsk: 'آپ کا پلان پہلے سے موجود ہے۔ اسے رکھیں یا نیا بنائیں؟',
    keep: 'میرا پلان رکھیں', rebuild: 'نیا پلان بنائیں', go: 'جاری رکھیں', notNow: 'ابھی نہیں',
    remember: 'یاد رکھیں کہ کس لنک سے آیا (اختیاری)۔ یہ اسی فون پر رہتا ہے۔',
    opens: 'یہ کھلے گا:',
    safetyQ: 'شروع کرنے سے پہلے: کیا کسی ڈاکٹر نے آپ کو ورزش سے منع کیا ہے، یا ابھی سینے میں درد، چکر یا تیز درد ہے؟',
    safetyNo: 'نہیں، میں ٹھیک ہوں', safetyYes: 'ہاں، یا یقین نہیں',
    safetyHold: 'تو آج کچھ شروع نہیں ہوگا۔ پہلے ڈاکٹر یا فزیو سے مشورہ کریں۔ چاہیں تو سکون کا وقفہ لے سکتے ہیں۔',
    shareTitle: 'کسی کو ایک سیشن آزمانے کی دعوت دیں', shareDefault: 'میرے ساتھ ایک مختصر سیشن آزمائیں',
    shareNote: 'اختیاری۔ پہلے الفاظ بدل لیں۔ لنک میں آپ یا آپ کی ورزش کے بارے میں کچھ نہیں۔',
    shareBtn: 'شیئر کریں…', copyBtn: 'کاپی کریں', copied: 'کاپی ہو گیا۔', previewLabel: 'انہیں یہ نظر آئے گا:',
  },
  roman: {
    try: ['Abhi kuch try karein', 'Chhota strength session, sukoon ka break ya halki movement. Account, weight ya watch ki zaroorat nahi.'],
    plan: ['Mera plan banayein', 'Kuch chhote sawal, phir training, khane aur recovery ka weekly plan. Zyada tar sawal skip ho sakte hain.'],
    strength: ['Chhota strength session', 'Baghair saman ke taqreeban 10 se 20 minute, sirf aaj.'],
    move: ['Halki movement', 'Walk ya halki mobility, sirf aaj.'],
    calm: ['Sukoon ka break', 'Kuch minute aahista saans.'],
    meal: ['Ek khana likhein', 'Photo lein ya likhein kya khaya, aur portion ka andaza dekhein. Koi diet, weight ya target zaroori nahi.'],
    from: { video: 'QK ki ek short video se', partner: 'Ek partner ke QR code se', invite: 'Kisi ne aap ko invite kiya hai' },
    ended: 'Is link ki offer khatam ho gayi hai, lekin aap phir bhi shuru kar sakte hain.',
    unknown: 'Yeh link normal tareeqe se khulta hai.',
    invalid: 'Yeh link pehchana nahi gaya, is liye kuch nahi badla.',
    withheld: 'Is link mein extra details thin, woh hata di gayin aur save nahi huin.',
    offline: 'Aap offline hain. Yeh phir bhi chalta hai, aur jab tak aap na chunein is phone par kuch nahi badalta.',
    returning: 'Aap ka plan pehle se hai. Yeh usay badle baghair khulta hai.',
    replaceAsk: 'Aap ka plan pehle se hai. Usay rakhein ya naya banayein?',
    keep: 'Mera plan rakhein', rebuild: 'Naya plan banayein', go: 'Aage chalein', notNow: 'Abhi nahi',
    remember: 'Yaad rakhein kis link se aaye (optional). Yeh isi phone par rehta hai.',
    opens: 'Yeh khulega:',
    safetyQ: 'Shuru karne se pehle: kya kisi doctor ne exercise se mana kiya hai, ya abhi seene mein dard, chakkar ya tez dard hai?',
    safetyNo: 'Nahi, main theek hoon', safetyYes: 'Haan, ya pakka nahi',
    safetyHold: 'To aaj kuch shuru nahi hoga. Pehle doctor ya physio se mashwara karein. Chahein to sukoon ka break le sakte hain.',
    shareTitle: 'Kisi ko ek session try karne ka invite dein', shareDefault: 'Mere saath ek chhota session try karo',
    shareNote: 'Optional. Pehle alfaaz badal lein. Link mein aap ya aap ki training ke baare mein kuch nahi.',
    shareBtn: 'Share karein…', copyBtn: 'Copy karein', copied: 'Copy ho gaya.', previewLabel: 'Unhein yeh dikhega:',
  },
};
export const words = (lang = 'en') => W[LANGS.includes(lang) ? lang : 'en'];

/** What the preview says, before anything happens. ctx = { joined, hasPlan, offline }.
 *  Returns { title, body, source, notes[], ask: 'go'|'replace'|'none', dest }. */
export function preview(entry, { joined = false, hasPlan = false, offline = false } = {}) {
  const w = words(entry?.lang), dest = entry?.dest;
  const notes = [];
  if (entry?.status === 'expired') notes.push(w.ended);
  if (entry?.status === 'invalid') notes.push(w.invalid);
  if (entry?.status === 'withheld') notes.push(w.withheld);
  if (offline) notes.push(w.offline);
  if (!dest) return { title: w.try[0], body: w.try[1], source: null, notes, ask: 'none', dest: null };
  const [title, body] = w[dest];
  let ask = 'go';
  if (joined && hasPlan && dest === 'plan') { ask = 'replace'; notes.push(w.replaceAsk); }
  else if (joined && hasPlan) notes.push(w.returning);
  return { title, body, source: entry.channel ? w.from[entry.channel] : null, notes, ask, dest };
}

/** Does this destination need the short exercise safety check first? Not for someone already signed up and answered. */
export const needsSafety = (dest, { answeredToday = false } = {}) => !!DESTINATIONS[dest]?.safety && !answeredToday;

/** May the optional "invite someone" fold be offered after this success? Never during distress, a safety hold, an
 *  unresolved adverse session (pain or a joint flag), or for a demo; at most once a day.
 *  f = { success, hold, distress, adverse, demo, lastOffered, now } */
export function shareAllowed(f = {}) {
  const now = f.now ?? Date.now();
  if (!f.success || f.hold || f.distress || f.adverse || f.demo) return false;
  if (f.lastOffered && now - f.lastOffered < DAY) return false;
  return true;
}

/** The invitation text: the person's own words (trimmed, no more than 200 characters) and the link on its own line. */
export function inviteText(words, link) {
  const t = String(words ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return t ? `${t}\n${link}` : link;
}
