// QK's own video classes (reformer Pilates, mat Pilates, anything filmed as one session).
// The videos are hosted on a video service (YouTube unlisted, Vimeo or Cloudflare Stream) or as an .mp4 link; the
// app only plays them. Add one line per video below. Until there is at least one, the app shows nothing.
//   { id, title, kind: 'reformer' | 'mat' | 'strength' | 'mobility', minutes, level, url, note? }
export const VIDEOS = [
  // { id: 'reformer-full-1', title: 'Reformer: full body', kind: 'reformer', minutes: 45, level: 'All levels', url: 'https://youtu.be/XXXXXXXXXXX' },
];
export const KIND_LABEL = { reformer: 'Reformer Pilates', mat: 'Mat Pilates', strength: 'Strength', mobility: 'Mobility' };

/** How to play a link: { type: 'iframe' | 'video', src } or null when the link isn't a video the app can play. */
export function player(url) {
  let u; try { u = new URL(String(url)); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const h = u.hostname.replace(/^www\./, '');
  if (h === 'youtu.be' && /^\/[\w-]{6,}$/.test(u.pathname)) return { type: 'iframe', src: `https://www.youtube-nocookie.com/embed${u.pathname}?rel=0&playsinline=1` };
  if (h === 'youtube.com' || h === 'm.youtube.com') { const id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,})/) || [])[1]; return id ? { type: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1` } : null; }
  if (h === 'vimeo.com' || h === 'player.vimeo.com') { const id = (u.pathname.match(/(\d{6,})/) || [])[1]; return id ? { type: 'iframe', src: `https://player.vimeo.com/video/${id}?playsinline=1` } : null; }
  if (/\.cloudflarestream\.com$/.test(h) || h === 'iframe.videodelivery.net') return { type: 'iframe', src: u.href };
  if (/\.(mp4|m4v|mov|webm)$/i.test(u.pathname)) return { type: 'video', src: u.href };
  return null;
}
export const playable = (list = VIDEOS) => list.filter(v => v && v.id && v.title && player(v.url));
