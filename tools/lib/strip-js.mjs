// Makes a JavaScript file smaller without changing what it does (build 2, backend, 23 Dec 2026): comments and line
// indentation are removed, nothing else. No names are shortened and no code is rearranged, so a stripped file reads
// the same as the original, line for line. Used by tools/build-web.mjs for the copy of the app that is put on the web.
//
// It reads the file token by token so that text which only looks like a comment is left alone: inside "…", '…',
// `…${ }…` (nested to any depth) and /regular expressions/. A line break is always kept where one stood (a line
// comment's own, and one for a block comment that spanned lines), so automatic semicolons fall where they did.
// tests/build-web.test.mjs proves it on awkward cases and on every file of the app.
export function strip(src) {
  let out = '', i = 0, n = src.length, last = ''; // last: last significant token kind for regex detection
  const stack = []; // template nesting: entries are brace depth counters
  let depth = 0;
  const regexAllowed = () => last === '' || /[(,=:[!&|?{};+\-*%<>~^]$/.test(last) || /(?:^|[^\w$.])(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/.test(last);
  const trimEnd = () => { let k = out.length; while (k > 0 && (out[k - 1] === ' ' || out[k - 1] === '\t')) k--; if (k < out.length) out = out.slice(0, k); };
  const push = s => { out += s; const t = s.trim(); if (t) last = (last + t).slice(-24); };
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); i = e < 0 ? n : e; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); const body = src.slice(i, e < 0 ? n : e + 2); i = e < 0 ? n : e + 2;
      if (body.includes('\n')) { trimEnd(); if (out && !out.endsWith('\n')) out += '\n'; while (i < n && (src[i] === ' ' || src[i] === '\t')) i++; }
      else if (out && !/\s$/.test(out[out.length - 1]) && i < n && !/\s/.test(src[i])) out += ' ';
      else if (out.endsWith('\n') || !out) while (i < n && (src[i] === ' ' || src[i] === '\t')) i++;
      continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; } push(src.slice(i, j + 1)); i = j + 1; continue; }
    if (c === '`') { let j = i + 1; while (j < n) { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '`') break; if (src[j] === '$' && src[j + 1] === '{') { stack.push(depth); depth = 0; j += 2; out += src.slice(i, j); i = j; last = '{'; break; } j++; }
      if (i === j) continue; out += src.slice(i, j + 1); last = '`x'; i = j + 1; continue; }
    if (c === '{') { depth++; push(c); i++; continue; }
    if (c === '}') { if (depth === 0 && stack.length) { depth = stack.pop(); // resume template text
        let j = i + 1; let resumed = false; while (j < n) { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '`') { out += src.slice(i, j + 1); i = j + 1; last = '`x'; resumed = true; break; } if (src[j] === '$' && src[j + 1] === '{') { stack.push(depth); depth = 0; j += 2; out += src.slice(i, j); i = j; last = '{'; resumed = true; break; } j++; }
        if (!resumed) { out += src.slice(i); i = n; } continue; }
      depth--; push(c); i++; continue; }
    if (c === '/' && regexAllowed()) { let j = i + 1, cls = false; while (j < n && (cls || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '\n') { j = -1; break; } j++; }
      if (j > 0) { j++; while (j < n && /[a-z]/i.test(src[j])) j++; out += src.slice(i, j); last = 'x'; i = j; continue; } }
    if (c === '\n') { // drop trailing spaces before, leading indentation after
      trimEnd(); let j = i + 1; while (j < n && (src[j] === ' ' || src[j] === '\t')) j++; if (!out.endsWith('\n') && out) out += '\n'; i = j; continue; }
    if (/[\w$]/.test(c)) { let j = i; while (j < n && /[\w$]/.test(src[j])) j++; const w = src.slice(i, j); out += w; last = (/[\w$.]$/.test(last) && out.length > w.length && /[\w$.]/.test(out[out.length - w.length - 1]) ? last : last + ' ').slice(-16) + w; i = j; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { out += c; i++; continue; }
    if (c === ')' || c === ']') { out += c; last = 'x)'; i++; continue; }
    push(c); i++;
  }
  trimEnd();
  return out;
}

/** CSS: block comments and indentation out. Strings and url(…) are left as they are. */
export function stripCss(src) {
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; } out += src.slice(i, j + 1); i = j + 1; continue; }
    if (c === '\n') { out = out.replace(/[ \t]+$/, ''); let j = i + 1; while (j < n && (src[j] === ' ' || src[j] === '\t')) j++; if (out && !out.endsWith('\n')) out += '\n'; i = j; continue; }
    out += c; i++;
  }
  return out;
}
