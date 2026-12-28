// Care guides: menstrual and personal hygiene (master brief 23 Dec 2026, section 08 D last bullet, journey 11).
// STRUCTURE ONLY. Pure: no DOM, storage or clock. Tested in tests/hygiene-guide.test.mjs.
//
// - No guidance text is written here. Every topic has body: null and reviewed: null, and the REVIEWED register is
//   empty. A topic's body is shown only when its id is in REVIEWED; until then the screen says a health professional
//   is checking it and links to the WHO or NHS page named in Appendix B of the master brief.
// - Urdu: titles only, written with "aap" where a pronoun is needed. No Urdu medical text until it is reviewed.
// - Discreet by design: the screen title is "Care guides"; nothing here is ever used as notification or lock-screen
//   text (NOTIFY is null on purpose); no photo is requested (PHOTOS is false); nothing is kept about which topic was
//   opened (render() has no side effect), so there is nothing to sync, back up or show a coach.
const WHO = 'https://www.who.int/news-room/fact-sheets/detail/menstrual-health';
const NHS = 'https://www.nhs.uk/conditions/periods/';

export const SCREEN_TITLE = 'Care guides';
export const SCREEN_TITLE_UR = 'دیکھ بھال کی رہنمائی';
export const NOTIFY = null;   // never a notification, badge or lock-screen line
export const PHOTOS = false;  // never asks for, accepts or stores an image
export const PENDING_LINE = 'This guide is being checked by a health professional';
// Interface wording only, not health guidance. Written 23 Dec 2026 and still to be read by a native Urdu reader.
export const PENDING_LINE_UR = 'یہ رہنمائی ایک ماہرِ صحت سے چیک کروائی جا رہی ہے';
const SOURCE_UR = { NHS: 'این ایچ ایس', WHO: 'عالمی ادارۂ صحت' };

const T = (id, title, titleUr, source) => Object.freeze({ id, title, titleUr, body: null, bodyUr: null, source, reviewed: null }); // bodyUr: the reviewed Urdu wording, its own text (23 Dec 2026)
export const TOPICS = Object.freeze([
  T('firstPeriods', 'First periods', 'پہلی ماہواری', NHS),
  T('products', 'Period products', 'ماہواری کی مصنوعات', NHS),
  T('changingWashing', 'Changing and washing', 'تبدیل کرنا اور دھونا', WHO),
  T('reusable', 'Reusable products', 'دوبارہ استعمال ہونے والی مصنوعات', WHO),
  T('disposal', 'Disposal', 'استعمال کے بعد پھینکنا', WHO),
  T('exerciseSwimming', 'Exercise and swimming', 'ورزش اور تیراکی', NHS),
  T('schoolTravel', 'School and travel', 'اسکول اور سفر', WHO),
  T('skinIrritation', 'Skin irritation', 'جلد کی جلن', NHS),
  T('getHelp', 'When to get help', 'آپ مدد کب لیں', NHS),
]);
/** Topic ids whose wording a health professional has signed. Empty until then: never fill this without a signed sheet. */
export const REVIEWED = Object.freeze([]);

export const topicOf = id => TOPICS.find(t => t.id === id) || null;
const hostOf = url => (/who\.int/.test(url) ? 'WHO' : 'NHS');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * What to show for a topic. The body appears only for a topic in the register that also has reviewed wording.
 * @param {string} id @param {{ lang?: 'en'|'ur', reviewed?: string[] }} o  reviewed: the register (tests pass a stub).
 */
export function view(id, { lang = 'en', reviewed = REVIEWED } = {}) {
  const t = topicOf(id); if (!t) return null;
  const ur = lang === 'ur', body = ur ? t.bodyUr : t.body; // Urdu shows Urdu wording or the pending line, never the English text
  const live = reviewed.includes(t.id) && typeof body === 'string' && body.trim() !== '';
  return { id: t.id, title: ur ? t.titleUr : t.title, lang: ur ? 'ur' : 'en', live,
    body: live ? body : null, pending: live ? null : ur ? PENDING_LINE_UR : PENDING_LINE, source: t.source, sourceName: hostOf(t.source) };
}
/** The topic list for the screen: titles only. */
export const menu = ({ lang = 'en' } = {}) => TOPICS.map(t => ({ id: t.id, title: lang === 'ur' ? t.titleUr : t.title }));

/** HTML for one topic. No images, no form, nothing stored. */
export function render(id, o = {}) {
  const v = view(id, o); if (!v) return '';
  const head = `<b${v.lang === 'ur' ? ' lang="ur" dir="rtl"' : ''}>${esc(v.title)}</b>`;
  const ur = v.lang === 'ur', rtl = ur ? ' lang="ur" dir="rtl"' : '';
  const link = `<a class="linkbtn small" href="${esc(v.source)}" target="_blank" rel="noopener noreferrer"${rtl}>${ur ? `${SOURCE_UR[v.sourceName]} کا صفحہ پڑھیں` : `Read the ${esc(v.sourceName)} page`}</a>`;
  return `<div class="card stack" data-guide="${esc(v.id)}">${head}
    ${v.live ? `<p class="small" style="margin:0;white-space:pre-wrap"${rtl}>${esc(v.body)}</p>` : `<p class="small" style="margin:0" data-guide-pending${rtl}>${esc(v.pending)}${ur ? '۔' : '.'}</p>`}
    ${link}</div>`;
}
