// Resumable, chunked upload for Deep analysis videos (built for patchy mobile data, for example in Pakistan).
//
// - The video is sent in 4 MB pieces. After a dropped connection the phone asks the server how much arrived and
//   carries on from there; it never starts again from zero.
// - Waits for the connection to come back (the 'online' event) and retries with growing pauses.
// - The file's SHA-256 is sent first, so the server can tell if the joined video arrived damaged.
// - Transport is swappable: `modalTransport` talks to server/deep (test mode). When Supabase is switched on, a
//   transport for Supabase Storage's resumable (TUS) uploads can replace it without touching the rest.
// - The upload lives in memory while the app is open. iOS pauses web pages in the background; true background
//   uploads need a native URLSession task (left for the native integration).

export const CHUNK = 4 * 1024 * 1024;

/** SHA-256 of a Blob as hex (WebCrypto). Returns null where WebCrypto isn't available. */
export async function sha256Hex(blob, subtle = globalThis.crypto?.subtle) {
  if (!subtle) return null;
  const buf = await (blob.arrayBuffer ? blob.arrayBuffer() : new Response(blob).arrayBuffer());
  const h = new Uint8Array(await subtle.digest('SHA-256', buf));
  return Array.from(h, b => b.toString(16).padStart(2, '0')).join('');
}

/** Talks to server/deep's /uploads endpoints. */
export function modalTransport({ endpoint, key, fetchFn = globalThis.fetch }) {
  const base = endpoint.replace(/\/$/, '');
  const h = extra => ({ 'x-shred-key': key, ...extra });
  const check = async r => { if (r.ok) return r.json(); let d = ''; try { d = (await r.json())?.detail || ''; } catch {} const e = new Error(d || `Upload failed (${r.status}).`); e.status = r.status; throw e; };
  return {
    create: async ({ size, type, sha256 }) => check(await fetchFn(`${base}/uploads`, { method: 'POST', headers: h({ 'content-type': 'application/json' }), body: JSON.stringify({ size, type, sha256 }) })),
    status: async id => check(await fetchFn(`${base}/uploads/${encodeURIComponent(id)}`, { headers: h() })),
    put: async (id, offset, chunk) => check(await fetchFn(`${base}/uploads/${encodeURIComponent(id)}?offset=${offset}`, { method: 'PUT', headers: h({ 'content-type': 'application/octet-stream' }), body: chunk })),
    // 26 Dec 2026 (launch audit M15): says whether the server confirmed it. Only its own receipt ({ deleted: true }) counts:
    // no signal, an error, an unreadable reply or "unknown upload" (404: gone, or held under another key) does not.
    remove: async id => {
      try {
        const r = await fetchFn(`${base}/uploads/${encodeURIComponent(id)}`, { method: 'DELETE', headers: h() });
        if (!r.ok) return { deleted: false, status: r.status };
        return { deleted: (await r.json())?.deleted === true, status: r.status };
      } catch { return { deleted: false, status: null }; }
    },
  };
}

const PERMANENT = new Set([400, 401, 403, 404, 413, 415, 422]);

/**
 * Upload one Blob. Resolves to the upload id. onProgress(sentBytes, totalBytes).
 * waitOnline(): resolves when the connection is back (default: the 'online' event, or at once if already online).
 */
export async function uploadResumable(blob, { transport, type = blob.type || 'video/mp4', onProgress, chunk = CHUNK, maxRetries = 40,
  sleep = ms => new Promise(r => setTimeout(r, ms)), waitOnline = defaultWaitOnline, sha256 = null, signal = null } = {}) {
  const size = blob.size;
  if (!size) throw new Error('The video is empty.');
  const digest = sha256 ?? await sha256Hex(blob);
  const { id } = await retry(() => transport.create({ size, type, sha256: digest }), { maxRetries, sleep, waitOnline, signal });
  let offset = 0, fails = 0;
  onProgress?.(0, size);
  while (offset < size) {
    if (signal?.aborted) { await transport.remove(id); throw new Error('Upload cancelled.'); }
    try {
      const r = await transport.put(id, offset, blob.slice(offset, Math.min(size, offset + chunk)));
      offset = r.received; fails = 0;
      onProgress?.(offset, size);
    } catch (e) {
      if (e.status === 409) { offset = (await retry(() => transport.status(id), { maxRetries, sleep, waitOnline, signal })).received; continue; } // resume where the server is
      if (e?.stale || PERMANENT.has(e.status)) throw e; // stale: the account changed (js/owner.js pin), never retried
      if (++fails > maxRetries) throw new Error('The connection kept dropping. Try again on Wi-Fi.');
      await waitOnline(); await sleep(backoff(fails));
      try { offset = (await transport.status(id)).received; } catch {}
    }
  }
  return id;
}

export const backoff = n => Math.min(30000, 1000 * 2 ** Math.min(n - 1, 5));

async function retry(fn, { maxRetries, sleep, waitOnline, signal }) {
  for (let n = 1; ; n++) {
    try { return await fn(); }
    catch (e) {
      if (e?.stale || PERMANENT.has(e.status) || n > maxRetries || signal?.aborted) throw e;
      await waitOnline(); await sleep(backoff(n));
    }
  }
}

function defaultWaitOnline() {
  if (typeof navigator === 'undefined' || navigator.onLine !== false || typeof window === 'undefined') return Promise.resolve();
  return new Promise(r => window.addEventListener('online', () => r(), { once: true }));
}
