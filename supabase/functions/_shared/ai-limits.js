// How much AI one client may use (27 Dec 2026, QK: about 100 photos and 150 AI chats a month each). The ONE copy, used by
// the chat and food functions and the Node servers. Web-standard JavaScript only.
// Only requests that would really go to an AI company are counted. The phone's own answers, fixed safety replies, food
// search, barcode and the phone's own voice matching are never counted and never limited.
// If the count cannot be read or written the answer is no: a spending limit that opens when it breaks is not a limit.
//
// kind → a day, a month, and the settings that change them (whole numbers; 0 = none at all).
export const LIMITS = Object.freeze({
  photo: { day: 6, month: 100, env: 'AI_PHOTOS' },          // a meal, menu or label photo
  look: { day: 3, month: 20, env: 'AI_SECOND_LOOKS' },      // the second check of an unsure photo (two more reads) [J]
  'food-text': { day: 5, month: 30, env: 'AI_MEAL_TEXTS' }, // meal words the phone could not match by itself [J]
  chat: { day: 15, month: 150, env: 'AI_CHATS' },           // one AI answer in the chat
  complex: { day: 1, month: 5, env: 'AI_COMPLEX_CHATS' },   // of those, on the bigger model; after that the everyday one answers
  translate: { day: 5, month: 20, env: 'AI_TRANSLATIONS' }, // a "QK will reply" note put into another language; English after that [J]
});
/** This kind's limits with the owner's settings: AI_PHOTOS_DAY, AI_PHOTOS_MONTH, … Anything but a whole number is ignored. */
export function limitOf(kind, env = () => undefined) {
  const l = LIMITS[kind]; if (!l) throw new Error('unknown AI kind ' + kind);
  const n = (part, d) => { const v = String(env(`${l.env}_${part}`) ?? '').trim(); return /^\d{1,5}$/.test(v) ? +v : d; };
  return { day: n('DAY', l.day), month: n('MONTH', l.month) };
}
/** The counts in the database (supabase/migrations/20261227_ai_usage.sql), reached with the service key only. */
export function dbCounts(url, key, f = globalThis.fetch) {
  const rpc = async (name, body) => {
    const r = await f(`${String(url).replace(/\/$/, '')}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(`supabase ${r.status} ${name}`);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  return { aiTake: (id, kind, { day, month }) => rpc('ai_take', { p_client: id, p_kind: kind, p_day_cap: day, p_month_cap: month }), aiGiveBack: (id, kind) => rpc('ai_give_back', { p_client: id, p_kind: kind }) };
}
/** The same counts in memory, for a practice server with no service key. A restart forgets them. UTC days. */
export function memoryCounts(now = () => Date.now()) {
  const m = new Map(), key = (id, kind, part) => `${id}|${kind}|${part}`, iso = () => new Date(now()).toISOString();
  const add = (id, kind, by) => { for (const p of [iso().slice(0, 10), iso().slice(0, 7)]) { const k = key(id, kind, p); m.set(k, Math.max(0, (m.get(k) || 0) + by)); } while (m.size > 50000) m.delete(m.keys().next().value); };
  return {
    aiTake: async (id, kind, { day, month }) => { if ((m.get(key(id, kind, iso().slice(0, 7))) || 0) >= month) return 'month'; if ((m.get(key(id, kind, iso().slice(0, 10))) || 0) >= day) return 'day'; add(id, kind, 1); return 'ok'; },
    aiGiveBack: async (id, kind) => add(id, kind, -1),
  };
}
/** take(id, kind) → { ok, why: null | 'day' | 'month' | 'count' }. 'count' = the counter did not answer. Never throws. */
export function makeLimiter({ env, counts, warn = console.warn }) {
  let warned = false;
  return {
    async take(id, kind) {
      try { const a = await counts.aiTake(id, kind, limitOf(kind, env)); if (a === 'ok') return { ok: true, why: null }; if (a === 'day' || a === 'month') return { ok: false, why: a }; throw new Error('no answer'); }
      catch (e) { if (!warned) { warned = true; warn(`AI use cannot be counted (${String(e?.message).slice(0, 60)}), so nothing is sent. Has 20261227_ai_usage.sql been run?`); } return { ok: false, why: 'count' }; }
    },
    async giveBack(id, kind) { try { await counts.aiGiveBack(id, kind); } catch { /* the client keeps one fewer; never an error for them */ } },
  };
}
/** The AI company turned the request away (busy, down, bad key), so nothing was charged. A timeout or a cut-off answer may have been. */
export const notCharged = e => (typeof e?.unbilled === 'boolean' ? e.unbilled : +e?.status >= 400 && !e.final && !e.withdrawn);

const BACK = { day: { en: 'tomorrow', roman: 'kal', ur: 'کل', ar: 'غدًا' }, month: { en: 'on the 1st', roman: 'agle mahine ki 1 tareekh ko', ur: 'اگلے مہینے کی 1 تاریخ کو', ar: 'في أول الشهر القادم' } };
/** What Muhammad says when the AI replies are used up: when they come back, and how to reach the coach. */
export function limitReply(lang, why, coachName = 'QK') {
  const L = BACK.day[lang] ? lang : 'en', back = BACK[why === 'month' ? 'month' : 'day'][L];
  return { en: `Your AI replies are used up for ${why === 'month' ? 'this month' : 'today'}. They come back ${back}. For ${coachName}, start your message with "${coachName}".`,
    roman: `${why === 'month' ? 'Is mahine' : 'Aaj'} ke AI jawab poore ho gaye. Yeh ${back} wapas aa jayenge. ${coachName} se baat ke liye apna message "${coachName}" se shuru karein.`,
    ur: `${why === 'month' ? 'اس مہینے' : 'آج'} کے AI جواب پورے ہو گئے۔ یہ ${back} واپس آ جائیں گے۔ ${coachName} سے بات کے لیے اپنا پیغام "${coachName}" سے شروع کریں۔`,
    ar: `انتهت ردود الذكاء الاصطناعي ${why === 'month' ? 'لهذا الشهر' : 'لهذا اليوم'}. ستعود ${back}. للتحدث مع ${coachName}، ابدأ رسالتك بـ "${coachName}".` }[L];
}
/** Does the message name the coach? Then it goes to them even when the AI replies are used up. */
export const namesCoach = (text, coachName = 'QK') => { const t = ` ${String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `; return ['qk', String(coachName).toLowerCase()].some(n => n && t.includes(` ${n} `)); };
