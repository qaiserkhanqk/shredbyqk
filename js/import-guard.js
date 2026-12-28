// Size limits for files a member brings into the app (build 2, backend, 23 Dec 2026). A file far larger than any real
// report, photo or backup is refused before it is read into memory: reading a 2 GB file freezes or closes the app.
// Each limit is a judgement [J], set well above real files: a lab report PDF is rarely over 5 MB, a phone photo
// rarely over 15 MB. Videos have their own limits where they are used (js/body3d.js, js/deep-clip.js).
export const LIMITS = { pdf: 25e6, image: 40e6, backup: 400e6 };
const WORDS = { pdf: 'That PDF is too large to be a lab report (over 25 MB). Type the results instead, or take a photo of the page.', image: 'That picture is too large (over 40 MB). Take a new photo, or send a smaller copy.', backup: 'That file is too large to be a Shred backup.' };
/** A plain sentence when the file must not be read, or null. A file with no size (never seen on a phone) passes. */
export function tooBig(file, kind) {
  const max = LIMITS[kind], size = Number(file?.size);
  return max && Number.isFinite(size) && size > max ? WORDS[kind] : null;
}
