// String literals in the app's JS (for the wording tests): every '…', "…" and the text parts of `…` (not the ${…}
// expressions), with comments skipped. Pure; used by tests/wording-sweep.test.mjs.
export function literals(src) {
  const out = []; let i = 0; const n = src.length;
  const readQuoted = q => { let s = ''; i++; while (i < n && src[i] !== q) { if (src[i] === '\\') { s += src[i + 1] || ''; i += 2; continue; } if (src[i] === '\n') break; s += src[i++]; } i++; return s; };
  function readTemplate() { let s = ''; i++; while (i < n && src[i] !== '`') { if (src[i] === '\\') { s += src[i + 1] || ''; i += 2; continue; } if (src[i] === '$' && src[i + 1] === '{') { i += 2; s += ' … '; code(1); continue; } s += src[i++]; } i++; out.push(s); }
  function code(depth) {
    while (i < n) {
      const c = src[i], d = src[i + 1];
      if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
      if (c === "'" || c === '"') { out.push(readQuoted(c)); continue; }
      if (c === '`') { readTemplate(); continue; }
      if (c === '/' && /[=(,:;!&|?{}\[\n]\s*$/.test(src.slice(Math.max(0, i - 20), i))) { // a regex literal: skip it
        i++; let cls = false; while (i < n && src[i] !== '\n') { if (src[i] === '\\') { i += 2; continue; } if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; else if (src[i] === '/' && !cls) break; i++; } i++; continue; }
      if (depth && c === '{') { depth++; i++; continue; }
      if (depth && c === '}') { depth--; i++; if (!depth) return; continue; }
      i++;
    }
  }
  code(0);
  return out;
}
/** Prose a person reads: HTML tags, CSS declarations and URLs removed; null when it isn't words. */
export function prose(s) {
  const t = String(s).replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/[\w-]+\s*:\s*[^;]*;/g, ' ');
  return /[A-Za-z]{3,} [A-Za-z]{2,}/.test(t) ? t : null;
}
