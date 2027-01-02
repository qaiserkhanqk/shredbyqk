// Before a photo can be added to a moment, this phone checks it for nudity (1 Jan 2027; Apple guideline 1.2 asks for a
// filter on what people post). The picture and the answer stay on the phone. It fails closed: no checker, a fault, or an
// answer that makes no sense stops the photo. It is a first net, not proof: a changed app could skip it, so reports and
// moderators stay. The checker itself is js/community/photo-model.js.
const KINDS = ['neutral', 'drawing', 'sexy', 'porn', 'hentai'];
/** [J] Starting limits, a judgement: nobody has measured them on this app's photos. Shirtless and swim photos are normal
 *  here, so "sexy" alone stops a photo only when the checker is nearly certain. */
export const LIMITS = Object.freeze({ explicit: 0.5, revealing: 0.9 });
/** s: the checker's five shares, which add up to about 1. */
export function refused(s) {
  if (!s || KINDS.some(k => !Number.isFinite(s[k]) || s[k] < 0) || KINDS.reduce((n, k) => n + s[k], 0) < 0.5) return true;
  const explicit = s.porn + s.hentai;
  return explicit >= LIMITS.explicit || explicit + s.sexy >= LIMITS.revealing;
}
/** Resolves when the photo may be added. Otherwise throws 'refused' or 'no-check'. pic: a canvas. */
export async function checkPhoto(pic, load = async () => (await import('./photo-model.js')).load()) {
  let s; try { s = await (await load())(pic); } catch { throw new Error('no-check'); }
  if (refused(s)) throw new Error('refused');
}
