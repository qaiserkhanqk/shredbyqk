// Injury & Recovery brief, section G (camera helper, 25 Dec 2026): what a chosen file really is.
// A file name or the type the phone reports is not enough, so the first bytes are read on the phone. Nothing is sent.
// It recognises the kinds the app keeps (JPG, PNG, WebP, HEIC/HEIF, PDF) and the two it must turn away with human
// instructions: hospital scan files (DICOM) and archives or folders (ZIP). It does not read the contents.
// Pure (sniff) plus one small reader (sniffFile). Tested by tests/rehab-report-file.test.mjs.

const at = (b, i, s) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
/** bytes: the first 140 or so bytes. Returns a MIME type, 'dicom', 'zip', 'locked-pdf' is not detectable here, or null. */
export function sniff(b) {
  if (!b || b.length < 4) return null;
  if (b.length >= 132 && at(b, 128, 'DICM')) return 'dicom';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && at(b, 1, 'PNG')) return 'image/png';
  if (at(b, 0, '%PDF')) return 'application/pdf';
  if (at(b, 0, 'RIFF') && b.length >= 12 && at(b, 8, 'WEBP')) return 'image/webp';
  if (b.length >= 12 && at(b, 4, 'ftyp')) { const brand = String.fromCharCode(b[8], b[9], b[10], b[11]); return /^(heic|heix|hevc|hevx)$/.test(brand) ? 'image/heic' : /^(mif1|msf1|heim|heis)$/.test(brand) ? 'image/heif' : null; }
  if (b[0] === 0x50 && b[1] === 0x4b) return 'zip';
  return null;
}

export const FILE_WORDS = Object.freeze({
  dicom: 'This looks like a hospital scan file. The app can\'t open those. Ask your imaging centre for the written report, or take a photo of the picture on a screen.',
  zip: 'This looks like a folder or an archive. Choose one photo or one PDF. For a full scan folder, ask your imaging centre for the written report.',
  mismatch: 'This file is not the photo or PDF it says it is. Choose a different file, or take a photo of the page.',
  unreadable: 'The phone could not read this file. Try a different file, or take a photo of the page.',
});

/** Read the first bytes of a File/Blob and say whether it may be kept. { ok, type } or { ok: false, why }. */
export async function sniffFile(file) {
  let b; try { b = new Uint8Array(await file.slice(0, 140).arrayBuffer()); } catch { return { ok: false, why: FILE_WORDS.unreadable }; }
  const t = sniff(b), said = String(file.type || '').toLowerCase();
  if (t === 'dicom' || t === 'zip') return { ok: false, why: FILE_WORDS[t] };
  if (!t) return { ok: false, why: FILE_WORDS.mismatch };
  const same = t === said || (['image/heic', 'image/heif'].includes(t) && ['image/heic', 'image/heif'].includes(said));
  return same ? { ok: true, type: t } : { ok: false, why: FILE_WORDS.mismatch };
}
