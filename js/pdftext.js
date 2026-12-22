// Read the text of a lab-report PDF on the phone, in plain JavaScript (no library, nothing uploaded). For the web app;
// the iPhone app reads PDFs natively (native/ios/TextScanPlugin.swift), including scanned pages.
// Handles text PDFs: plain and Flate-compressed streams, object streams, literal and hex strings, fonts with a
// ToUnicode map (what Chrome, Word and most lab systems write). A scanned (image-only) PDF has no text to read: the
// result says so (image: true) and the screen asks for a photo instead. Lines are rebuilt from the text positions
// (top of the page first, then left to right), like the native reader, so js/bloodread.js reads them the same way.
// Pure apart from DecompressionStream (browsers and Node 18+); tests/pdftext.test.mjs.

const latin1 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return s; };
const bytes = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };

async function inflate(u8) {
  for (const fmt of ['deflate', 'deflate-raw']) {
    try {
      const ds = new DecompressionStream(fmt), w = ds.writable.getWriter(); w.write(u8).catch(() => {}); w.close().catch(() => {});
      const out = new Uint8Array(await new Response(ds.readable).arrayBuffer()); if (out.length) return out;
    } catch { /* try the next format */ }
  }
  return null;
}

/** Every object: { num: { dict, stream (latin1 string, decoded) | null, body } } including those in object streams. */
async function objects(src) {
  const objs = {}, re = /(\d+)\s+(\d+)\s+obj\b/g; let m;
  const starts = []; while ((m = re.exec(src))) starts.push({ num: +m[1], at: m.index + m[0].length });
  for (let i = 0; i < starts.length; i++) {
    const end = src.indexOf('endobj', starts[i].at), body = src.slice(starts[i].at, end < 0 ? (starts[i + 1]?.at ?? src.length) : end);
    const si = body.search(/\bstream\r?\n/);
    let dict = si < 0 ? body : body.slice(0, si), stream = null;
    if (si >= 0) {
      const from = body.indexOf('\n', si) + 1, lenM = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict);
      let raw = lenM ? body.slice(from, from + +lenM[1]) : body.slice(from, body.lastIndexOf('endstream'));
      if (!lenM || raw.length < +lenM[1]) raw = body.slice(from, body.lastIndexOf('endstream')).replace(/\r?\n$/, '');
      stream = raw;
      if (/\/FlateDecode/.test(dict)) { const out = await inflate(bytes(raw)); stream = out ? latin1(out) : null; }
      else if (/\/Filter/.test(dict)) stream = null; // images (DCT, JBIG2…): not text
    }
    objs[starts[i].num] = { dict, stream, body };
  }
  // Object streams: "num offset num offset …" then the objects.
  for (const o of Object.values(objs)) {
    if (!/\/Type\s*\/ObjStm/.test(o.dict) || !o.stream) continue;
    const n = +(/\/N\s+(\d+)/.exec(o.dict)?.[1] || 0), first = +(/\/First\s+(\d+)/.exec(o.dict)?.[1] || 0);
    const head = o.stream.slice(0, first).trim().split(/\s+/).map(Number);
    for (let k = 0; k < n; k++) { const num = head[2 * k], off = head[2 * k + 1], next = k + 1 < n ? head[2 * k + 3] : o.stream.length - first;
      if (!(num in objs)) objs[num] = { dict: o.stream.slice(first + off, first + next), stream: null, body: '' }; }
  }
  return objs;
}
const ref = (s, key) => { const m = new RegExp(`/${key}\\s+(\\d+)\\s+\\d+\\s+R`).exec(s || ''); return m ? +m[1] : null; };

/** A ToUnicode CMap → { width: bytes per code, map: Map(code → text) }. */
export function parseCMap(s) {
  const map = new Map(); let width = 1;
  const cs = /begincodespacerange\s*<([0-9a-fA-F]+)>/.exec(s); if (cs) width = cs[1].length / 2;
  const hex = h => { let t = ''; for (let i = 0; i + 4 <= h.length; i += 4) t += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return t; };
  for (const blk of s.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const p of blk[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) map.set(parseInt(p[1], 16), hex(p[2]));
  for (const blk of s.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const p of blk[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
      const a = parseInt(p[1], 16), b = parseInt(p[2], 16);
      if (p[3][0] === '[') { const xs = [...p[3].matchAll(/<([0-9a-fA-F]*)>/g)].map(x => x[1]); for (let c = a; c <= b && c - a < xs.length; c++) map.set(c, hex(xs[c - a])); }
      else { const base = p[3].slice(1, -1), last = parseInt(base.slice(-4), 16); for (let c = a; c <= b && c - a < 65536; c++) map.set(c, hex(base.slice(0, -4)) + String.fromCharCode(last + c - a)); }
    }
  }
  return { width, map };
}

// Tokeniser for content streams: numbers, names, strings (as byte strings), arrays, operators.
function* tokens(s) {
  let i = 0; const n = s.length;
  while (i < n) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '%') { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    if (c === '(') {
      let depth = 1, out = ''; i++;
      while (i < n && depth) {
        const d = s[i++];
        if (d === '\\') { const e = s[i++]; const esc = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
          if (e in esc) out += esc[e]; else if (/[0-7]/.test(e)) { let o = e; while (o.length < 3 && /[0-7]/.test(s[i])) o += s[i++]; out += String.fromCharCode(parseInt(o, 8) & 255); } else if (e === '\r' || e === '\n') { if (e === '\r' && s[i] === '\n') i++; } else out += e; }
        else if (d === '(') { depth++; out += d; } else if (d === ')') { if (--depth) out += d; } else out += d;
      }
      yield { t: 'str', v: out }; continue;
    }
    if (c === '<' && s[i + 1] === '<') { i += 2; yield { t: 'op', v: '<<' }; continue; }
    if (c === '>' && s[i + 1] === '>') { i += 2; yield { t: 'op', v: '>>' }; continue; }
    if (c === '<') { const j = s.indexOf('>', i); let h = s.slice(i + 1, j).replace(/\s/g, ''); if (h.length % 2) h += '0'; let v = ''; for (let k = 0; k < h.length; k += 2) v += String.fromCharCode(parseInt(h.slice(k, k + 2), 16)); i = j + 1; yield { t: 'str', v, hex: true }; continue; }
    if (c === '[' || c === ']') { i++; yield { t: c }; continue; }
    if (c === '/') { let j = i + 1; while (j < n && !/[\s/\[\]()<>{}%]/.test(s[j])) j++; yield { t: 'name', v: s.slice(i + 1, j) }; i = j; continue; }
    let j = i; while (j < n && !/[\s/\[\]()<>{}%]/.test(s[j])) j++; if (j === i) j++;
    const w = s.slice(i, j); i = j;
    yield /^[+-]?(\d+\.?\d*|\.\d+)$/.test(w) ? { t: 'num', v: +w } : { t: 'op', v: w };
  }
}

/** Text fragments of one content stream: [{ x, y, size, text }]. fonts: { name: { width, map } | null }. */
// 22 Dec 2026 (QK one-phone brief Edition 2, §4A): two things real lab-portal PDFs do that the first version missed.
//   1. The page's own transform (`cm`): browsers and many report tools flip the y-axis, so text further down the page has
//      a LARGER y in text space. Without the transform the lines came out bottom-to-top, and a sample date was then read
//      after the results printed under it. Positions are now taken through the transform, so the top of the page is first.
//   2. Real glyph widths (/Widths, /W): the width of a run was guessed as half the font size per letter, so wide capitals
//      were split ("BRA VO"). With the font's own widths a space is added only where the page leaves a real gap.
export function fragments(content, fonts = {}) {
  const out = []; let tm = [1, 0, 0, 1, 0, 0], tlm = tm.slice(), font = null, size = 10, leading = 0, stack = [], arr = null;
  let ctm = [1, 0, 0, 1, 0, 0]; const saved = [];
  const mul = (m, c) => [m[0] * c[0] + m[1] * c[2], m[0] * c[1] + m[1] * c[3], m[2] * c[0] + m[3] * c[2], m[2] * c[1] + m[3] * c[3], m[4] * c[0] + m[5] * c[2] + c[4], m[4] * c[1] + m[5] * c[3] + c[5]];
  // Width of a shown string in text space (font units → size), from the font's own widths when it has them.
  const widthOf = (str, text) => { const f = fonts[font];
    if (!f || !f.gw) return text.length * size * 0.5;
    let w = 0; for (let i = 0; i + f.width <= str.length; i += f.width) { let code = 0; for (let k = 0; k < f.width; k++) code = code * 256 + str.charCodeAt(i + k); w += f.gw.get(code) ?? f.dw; }
    return w / 1000 * size; };
  const decode = str => {
    const f = fonts[font]; if (!f || !f.map.size) return str;
    let t = ''; for (let i = 0; i + f.width <= str.length; i += f.width) { let code = 0; for (let k = 0; k < f.width; k++) code = code * 256 + str.charCodeAt(i + k); t += f.map.get(code) ?? ''; } return t;
  };
  const advance = w => { tm = [...tm.slice(0, 4), tm[4] + w * tm[0], tm[5] + w * tm[1]]; };
  const show = str => { const text = decode(str), w = widthOf(str, text), m = mul(tm, ctm), sx = Math.hypot(m[0], m[1]) || 1, sy = Math.hypot(m[2], m[3]) || 1;
    if (text) out.push({ x: m[4], y: m[5], size: size * sy, text, w: w * sx, measured: !!fonts[font]?.gw }); advance(w); };
  const newline = (tx, ty) => { tlm = [tlm[0], tlm[1], tlm[2], tlm[3], tlm[4] + tx * tlm[0] + ty * tlm[2], tlm[5] + tx * tlm[1] + ty * tlm[3]]; tm = tlm.slice(); };
  for (const k of tokens(content)) {
    if (k.t === '[') { arr = []; continue; }
    if (k.t === ']') { stack.push({ t: 'arr', v: arr }); arr = null; continue; }
    if (arr) { arr.push(k); continue; }
    if (k.t !== 'op') { stack.push(k); continue; }
    const a = stack.map(x => x.v); stack = [];
    switch (k.v) {
      case 'q': saved.push(ctm); break;
      case 'Q': if (saved.length) ctm = saved.pop(); break;
      case 'cm': { const m = a.slice(-6).map(Number); if (m.length === 6 && m.every(Number.isFinite)) ctm = mul(m, ctm); break; }
      case 'BT': tm = [1, 0, 0, 1, 0, 0]; tlm = tm.slice(); break;
      case 'Tf': font = a[a.length - 2]; size = +a[a.length - 1] || size; break;
      case 'Tm': tm = a.slice(-6).map(Number); tlm = tm.slice(); break;
      case 'Td': newline(+a[0] || 0, +a[1] || 0); break;
      case 'TD': leading = -(+a[1] || 0); newline(+a[0] || 0, +a[1] || 0); break;
      case 'TL': leading = +a[0] || 0; break;
      case 'T*': newline(0, -leading); break;
      case 'Tj': if (typeof a[0] === 'string') show(a[0]); break;
      case "'": newline(0, -leading); if (typeof a[0] === 'string') show(a[0]); break;
      case '"': newline(0, -leading); if (typeof a[2] === 'string') show(a[2]); break;
      case 'TJ': { const xs = a[0] || [];
        if (fonts[font]?.gw) { for (const x of xs) { if (x.t === 'str') show(x.v); else if (x.t === 'num') advance(-x.v / 1000 * size); } break; } // real widths: every piece sits where the page puts it
        let s = ''; for (const x of xs) { if (x.t === 'str') s += x.v; else if (x.t === 'num' && x.v < -200 && s) { show(s); s = ''; } } if (s) show(s); break; }
      default: break;
    }
  }
  return out;
}

/** A font's own glyph widths, in 1/1000 of the font size: { gw: Map(code → width), dw, simple } or null when it has none.
 *  Simple fonts: /FirstChar + /Widths. Composite (Type0) fonts: /DW and /W on the descendant font. */
export function glyphWidths(objs, dict) {
  const deref = v => { const r = /^\s*(\d+)\s+\d+\s+R/.exec(v || ''); return r ? (objs[+r[1]]?.dict || '') : (v || ''); };
  const gw = new Map();
  const desc = /\/DescendantFonts\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/.exec(dict)?.[1];
  if (desc) {
    const first = /(\d+)\s+\d+\s+R/.exec(desc[0] === '[' ? desc : deref(desc)), cid = first ? (objs[+first[1]]?.dict || '') : '';
    const dw = +(/\/DW\s+(-?[\d.]+)/.exec(cid)?.[1] ?? 1000);
    let w = /\/W\s*(\[[\s\S]*\]|\d+\s+\d+\s+R)/.exec(cid)?.[1] || ''; if (/^\d+\s+\d+\s+R/.test(w)) w = deref(w);
    // /W [ c [w w ...]  c_first c_last w ... ]: read with a small scanner so nested brackets are right.
    const toks = (w.match(/\[|\]|-?\d*\.?\d+/g) || []); let i = toks[0] === '[' ? 1 : 0;
    while (i < toks.length && toks[i] !== ']') {
      const c = +toks[i++];
      if (toks[i] === '[') { i++; let k = 0; while (i < toks.length && toks[i] !== ']') gw.set(c + k++, +toks[i++]); i++; }
      else { const last = +toks[i++], wv = +toks[i++]; if (!Number.isFinite(last) || !Number.isFinite(wv)) break; for (let k = c; k <= last && k - c < 70000; k++) gw.set(k, wv); }
    }
    return gw.size || /\/DW/.test(cid) ? { gw, dw, simple: false } : null;
  }
  const fc = /\/FirstChar\s+(\d+)/.exec(dict), wm = /\/Widths\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/.exec(dict);
  if (!fc || !wm) return null;
  const arr = (/^\d+\s+\d+\s+R/.test(wm[1]) ? deref(wm[1]) : wm[1]).match(/-?\d*\.?\d+/g) || [];
  arr.forEach((v, k) => gw.set(+fc[1] + k, +v));
  return gw.size ? { gw, dw: 0, simple: true } : null;
}

/** Fragments → lines: top of the page first, then left to right; a gap between fragments becomes a space. */
export function toLines(frags) {
  const rows = [];
  for (const f of [...frags].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const r = rows.find(r => Math.abs(r.y - f.y) <= Math.max(2, f.size * 0.35));
    if (r) r.items.push(f); else rows.push({ y: f.y, items: [f] });
  }
  return rows.sort((a, b) => b.y - a.y).map(r => {
    const xs = r.items.sort((a, b) => a.x - b.x); let line = '', end = -1e9;
    for (const f of xs) { if (line && f.x - end > f.size * 0.2 && !/\s$/.test(line) && !/^\s/.test(f.text)) line += ' '; line += f.text; end = f.x + (f.w != null ? f.w : f.text.length * f.size * 0.5); }
    return line.replace(/\s+/g, ' ').trim();
  }).filter(Boolean);
}

/**
 * The lines of a PDF, page by page.
 * @returns {{ lines: string[], pages: number, textPages: number, image: boolean, error?: string }}
 * image: true when no page has readable text (a scan): ask for a photo instead.
 */
export async function pdfLines(buf, { maxPages = 60 } = {}) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const src = latin1(u8);
  if (!src.startsWith('%PDF')) return { lines: [], pages: 0, textPages: 0, image: false, error: 'not-pdf' };
  if (/\/Encrypt\s/.test(src)) return { lines: [], pages: 0, textPages: 0, image: false, error: 'locked' };
  const objs = await objects(src);
  const fontOf = {}, cmapCache = {};
  const fontsFor = res => {
    let r = res; const rr = /^\s*(\d+)\s+\d+\s+R/.exec(r || ''); if (rr) r = objs[+rr[1]]?.dict || '';
    let fd = /\/Font\s*<<([\s\S]*?)>>/.exec(r || '')?.[1]; const fref = ref(r, 'Font'); if (!fd && fref != null) fd = objs[fref]?.dict || '';
    const out = {};
    for (const m of (fd || '').matchAll(/\/([^\s/<>\[\]()]+)\s+(\d+)\s+\d+\s+R/g)) {
      const num = +m[2]; if (!(num in fontOf)) { const tu = ref(objs[num]?.dict, 'ToUnicode'); const cm = tu != null && objs[tu]?.stream ? (cmapCache[tu] ||= parseCMap(objs[tu].stream)) : null;
        const gw = glyphWidths(objs, objs[num]?.dict || ''); fontOf[num] = cm ? { ...cm, ...(gw || {}) } : gw && gw.simple ? { width: 1, map: new Map(), ...gw } : null; }
      out[m[1]] = fontOf[num];
    }
    return out;
  };
  // Pages in document order: follow the page tree from the root when possible, else every /Type /Page object.
  const isPage = o => /\/Type\s*\/Page(?!s)/.test(o.dict);
  const order = [], seen = new Set();
  const walk = num => { const o = objs[num]; if (!o || seen.has(num)) return; seen.add(num); if (isPage(o)) { order.push(num); return; }
    const kids = /\/Kids\s*\[([^\]]*)\]/.exec(o.dict)?.[1] || ''; for (const k of kids.matchAll(/(\d+)\s+\d+\s+R/g)) walk(+k[1]); };
  const root = ref(src.slice(src.lastIndexOf('trailer')), 'Root') ?? Object.keys(objs).map(Number).find(n => /\/Type\s*\/Catalog/.test(objs[n].dict));
  if (root != null) walk(ref(objs[root]?.dict, 'Pages'));
  if (!order.length) for (const [n, o] of Object.entries(objs)) if (isPage(o)) order.push(+n);
  const lines = [], pageOf = []; let textPages = 0, pageNo = 0; // pageOf[i]: the page (1-based) lines[i] is printed on
  for (const pn of order.slice(0, maxPages)) {
    pageNo++;
    const pd = objs[pn].dict;
    let res = /\/Resources\s*(<<[\s\S]*>>|\d+\s+\d+\s+R)/.exec(pd)?.[1] || '';
    if (!res) { const parent = ref(pd, 'Parent'); res = /\/Resources\s*(<<[\s\S]*>>|\d+\s+\d+\s+R)/.exec(objs[parent]?.dict || '')?.[1] || ''; }
    const fonts = fontsFor(res);
    const cs = /\/Contents\s*\[([^\]]*)\]/.exec(pd)?.[1], ids = cs ? [...cs.matchAll(/(\d+)\s+\d+\s+R/g)].map(x => +x[1]) : [ref(pd, 'Contents')].filter(x => x != null);
    const content = ids.map(i => objs[i]?.stream || '').join('\n');
    const ls = toLines(fragments(content, fonts)).filter(l => /[A-Za-z]{2}/.test(l));
    if (ls.length) textPages++;
    lines.push(...ls); for (let k = 0; k < ls.length; k++) pageOf.push(pageNo);
  }
  return { lines, pageOf, pages: Math.min(order.length, maxPages), textPages, image: !textPages };
}

/**
 * The page pictures inside a scanned PDF (22 Dec 2026, one-phone brief §3): most scanners store each page as one JPEG.
 * Returned as raw JPEG bytes so the screen can show the page beside the typing form. Nothing is decoded or uploaded.
 * Small pictures (logos, stamps) are left out. Other picture formats (JBIG2, CCITT, Flate) are not handled: [] then.
 * @returns {Uint8Array[]}
 */
export function pdfJpegs(buf, { max = 20, minSide = 500 } = {}) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf), src = latin1(u8), out = [];
  if (!src.startsWith('%PDF') || /\/Encrypt\s/.test(src)) return out;
  const re = /(\d+)\s+\d+\s+obj\b/g; let m;
  while ((m = re.exec(src)) && out.length < max) {
    const start = m.index + m[0].length, end = src.indexOf('endobj', start), si = src.indexOf('stream', start);
    if (si < 0) break; if (end >= 0 && si > end) continue;
    const dict = src.slice(start, si);
    if (!/\/Subtype\s*\/Image/.test(dict) || !/\/Filter\s*(?:\[\s*)?\/DCTDecode\s*\]?/.test(dict)) continue;
    const w = +(/\/Width\s+(\d+)/.exec(dict)?.[1] || 0), h = +(/\/Height\s+(\d+)/.exec(dict)?.[1] || 0);
    if (Math.max(w, h) < minSide) continue;
    let from = si + 6; if (src[from] === '\r') from++; if (src[from] === '\n') from++;
    const lenM = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict), to = lenM ? from + +lenM[1] : src.indexOf('endstream', from);
    if (to <= from || to > u8.length) continue;
    const b = u8.subarray(from, to);
    if (b[0] === 0xFF && b[1] === 0xD8) { out.push(b); re.lastIndex = to; }
  }
  return out;
}
