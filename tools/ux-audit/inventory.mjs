#!/usr/bin/env node
// Static control inventory (overnight UX audit, 18 Dec 2026). Reads index.html and coach.html as they are now and lists
// every screen section and every control in the markup: buttons, inputs, selects, summaries, links and text areas, with
// the area (screen) they sit in, hidden ancestry, template ancestry, accessible-name sources and data-* routing
// attributes. Then compares the index.html rows with QK's starter sheet (QK-Control-Inventory.csv, written for ceec89a)
// and lists what was added, removed and moved. No dependencies: a small tag tokenizer, enough for this hand-written HTML.
//
//   node tools/ux-audit/inventory.mjs [--csv <starter.csv>] [--out <dir>]
//   default out: docs/review/ux-audit-2026-12-18/coverage   (static-inventory.json/.csv, inventory-diff.json/.md)
// Exports parseControls() for the route graph and the runtime audit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'param']);
const CONTROLS = new Set(['button', 'input', 'select', 'summary', 'a', 'textarea']);
// Elements whose end tag may be omitted in valid HTML; closing them implicitly keeps the stack honest.
const AUTO_CLOSE = { p: new Set(['p', 'div', 'section', 'ul', 'ol', 'table', 'form', 'details', 'h1', 'h2', 'h3', 'h4', 'header', 'nav', 'footer']), li: new Set(['li']), option: new Set(['option', 'optgroup']) };

function attrsOf(s) {
  const out = {}; const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g; let m;
  while ((m = re.exec(s))) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return out;
}
const decode = t => t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&#8217;/g, '’').replace(/&rsaquo;/g, '›').replace(/&lsaquo;/g, '‹').replace(/&times;/g, '×').replace(/&middot;/g, '·').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
const squash = t => decode(t).replace(/\s+/g, ' ').trim();

/** Every control in one HTML file. app: 'client' | 'coach'. */
export function parseControls(file, app) {
  const html = fs.readFileSync(file, 'utf8');
  const lineAt = (() => { const starts = [0]; for (let i = 0; i < html.length; i++) if (html[i] === '\n') starts.push(i + 1);
    return pos => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= pos) lo = mid; else hi = mid - 1; } return lo + 1; }; })();
  const stack = [], controls = [], sections = [], ids = new Map();
  const re = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/?([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g; let m;
  const open = []; // controls whose text is still being collected
  while ((m = re.exec(html))) {
    const tok = m[0];
    if (tok.startsWith('<!--') || m[1]) continue;
    if (m[4] !== undefined) { for (const c of open) c._text += m[4]; continue; }
    const name = m[2].toLowerCase(), closing = tok[1] === '/';
    for (const c of open) c._text += ' '; // element boundaries separate words, as textContent read aloud would
    if (closing) {
      const i = stack.map(e => e.name).lastIndexOf(name); if (i < 0) continue;
      for (const e of stack.splice(i)) { const k = open.indexOf(e.control); if (k >= 0) open.splice(k, 1); }
      continue;
    }
    const a = attrsOf(m[3] || '');
    for (const [inner, closers] of Object.entries(AUTO_CLOSE)) if (closers.has(name) && stack.length && stack.at(-1).name === inner) { const e = stack.pop(); const k = open.indexOf(e.control); if (k >= 0) open.splice(k, 1); }
    const line = lineAt(m.index);
    const el = { name, id: a.id || '', cls: a.class || '', hidden: 'hidden' in a, line, attrs: a };
    if (a.id) ids.set(a.id, (ids.get(a.id) || 0) + 1);
    const isScreen = name === 'section' && /(^|\s)screen(\s|$)/.test(a.class || '');
    if (isScreen || (app === 'coach' && name === 'section' && a.id)) sections.push({ app, id: a.id, line, kind: isScreen ? 'screen' : 'section', hidden: el.hidden || stack.some(e => e.hidden) });
    const anc = [...stack];
    const screen = [...anc, el].reverse().find(e => e.name === 'section' && /(^|\s)screen(\s|$)/.test(e.cls));
    const tpl = anc.find(e => e.name === 'template');
    let area;
    if (app === 'client') area = tpl ? (tpl.id || 'template') : screen ? screen.id : anc.some(e => e.name === 'header') ? 'header' : anc.some(e => e.name === 'nav') ? 'nav' : 'Outside screens';
    else area = (anc.slice().reverse().find(e => e.name === 'section' && e.id) || {}).id || 'page';
    const container = (anc.slice().reverse().find(e => e.id && !(screen && e === screen)) || {}).id || '';
    if (CONTROLS.has(name) && !(name === 'input' && (a.type || '').toLowerCase() === 'hidden')) {
      const data = Object.fromEntries(Object.entries(a).filter(([k]) => k.startsWith('data-') && k !== 'data-t'));
      const labelFor = anc.slice().reverse().find(e => e.name === 'label');
      const c = { app, file: path.basename(file), line, area, container, element: name, id: a.id || '', class: a.class || '', type: a.type || '',
        ariaLabel: a['aria-label'] || '', title: a.title || '', placeholder: a.placeholder || '', href: a.href || '', data,
        hiddenAncestry: el.hidden || anc.some(e => e.hidden), inTemplate: !!tpl, inClosedDetails: anc.some(e => e.name === 'details' && !('open' in e.attrs)) && name !== 'summary',
        insideLabel: !!labelFor, disabled: 'disabled' in a, _text: '' };
      el.control = c; controls.push(c); if (!VOID.has(name)) open.push(c);
      if (labelFor) c._labelEl = labelFor;
    }
    // text inside a <label> names its input
    if (name === 'label') { el.labelText = ''; el.control = el.control || null; }
    if (!VOID.has(name) && !tok.endsWith('/>')) stack.push(el);
  }
  for (const c of controls) { c.text = squash(c._text).replace(/<[^>]*>/g, '').slice(0, 120); delete c._text; delete c._labelEl; }
  return { controls, sections, duplicateIds: [...ids].filter(([, n]) => n > 1).map(([id, n]) => ({ id, n })) };
}

/** The routing attributes of a control, written the way the starter sheet writes them ("data-go=talk; data-back=brain"). */
export const routeOf = c => Object.entries(c.data).filter(([k]) => /^data-(go|back|tab|tabgo|mindview|to|home|scrollto|brain|panel|chatgo)$/.test(k)).map(([k, v]) => `${k}=${v}`).concat(c.href ? [`href=${c.href}`] : []).join('; ');

const norm = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 40);
const keyOf = (el, id, cls, text, route) => id ? `${el}#${id}` : `${el}.${norm(cls)}|${norm(text)}|${norm(route)}`;

function readCsv(file) {
  const s = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''); const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) { const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; } else cell += ch; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows; return body.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const csvCell = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** Compares the current client controls with the starter sheet. Returns { added, removed, moved, matched }. */
export function diffWithStarter(controls, starterRows) {
  const cur = controls.filter(c => c.app === 'client');
  const pool = new Map(); // key -> [rows]
  for (const r of starterRows) { const k = keyOf(r.Element, r.ID, r.Class, r['Static text excerpt'], r['Route or attributes'].replace(/=None/g, '=')); (pool.get(k) || pool.set(k, []).get(k)).push(r); }
  const matched = [], added = [], moved = [];
  for (const c of cur) {
    const k = keyOf(c.element, c.id, c.class, c.text, routeOf(c)); const list = pool.get(k);
    let r = list && list.length ? list.shift() : null;
    if (!r) { // looser: same element, id-less, same text and area
      for (const [kk, l] of pool) if (l.length && l[0].Element === c.element && !l[0].ID && !c.id && norm(l[0]['Static text excerpt']) === norm(c.text) && norm(l[0].Class) === norm(c.class)) { r = l.shift(); break; }
    }
    if (!r) { added.push(c); continue; }
    matched.push({ c, r });
    if (r.Area !== c.area) moved.push({ element: c.element, id: c.id, class: c.class, text: c.text, from: r.Area, to: c.area, oldLine: +r['index.html line at ceec89a'], line: c.line });
  }
  const removed = [...pool.values()].flat();
  return { matched, added, removed, moved };
}

function main() {
  const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const out = path.resolve(ROOT, opt('--out') || 'docs/review/ux-audit-2026-12-18/coverage');
  const starter = opt('--csv') || '/Users/qaiserkhan/Downloads/QK-Control-Inventory.csv';
  const client = parseControls(path.join(ROOT, 'index.html'), 'client'), coach = parseControls(path.join(ROOT, 'coach.html'), 'coach');
  const controls = [...client.controls, ...coach.controls];
  const count = (list, f) => list.reduce((o, c) => { const k = f(c); o[k] = (o[k] || 0) + 1; return o; }, {});
  const summary = {
    generatedAt: new Date().toISOString(),
    client: { screens: client.sections.length, screenIds: client.sections.map(s => s.id), controls: client.controls.length, byElement: count(client.controls, c => c.element),
      hiddenAncestry: client.controls.filter(c => c.hiddenAncestry).length, inTemplate: client.controls.filter(c => c.inTemplate).length, duplicateIds: client.duplicateIds },
    coach: { sections: coach.sections.length, sectionIds: coach.sections.map(s => s.id), controls: coach.controls.length, byElement: count(coach.controls, c => c.element),
      hiddenAncestry: coach.controls.filter(c => c.hiddenAncestry).length, duplicateIds: coach.duplicateIds },
  };
  let diff = null;
  if (fs.existsSync(starter)) {
    const rows = readCsv(starter), d = diffWithStarter(controls, rows);
    diff = { starter: path.basename(starter), starterRows: rows.length, matched: d.matched.length, added: d.added.length, removed: d.removed.length, moved: d.moved.length,
      addedRows: d.added.map(c => ({ line: c.line, area: c.area, element: c.element, id: c.id, class: c.class, text: c.text, route: routeOf(c) })),
      removedRows: d.removed.map(r => ({ oldLine: +r['index.html line at ceec89a'], area: r.Area, element: r.Element, id: r.ID, class: r.Class, text: r['Static text excerpt'], route: r['Route or attributes'] })),
      movedRows: d.moved };
    summary.starterDiff = { starterRows: rows.length, matched: d.matched.length, added: d.added.length, removed: d.removed.length, moved: d.moved.length };
  } else summary.starterDiff = `starter sheet not found at ${starter}`;
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'static-inventory.json'), JSON.stringify({ summary, sections: [...client.sections, ...coach.sections], controls }, null, 1));
  const cols = ['app', 'file', 'line', 'area', 'container', 'element', 'id', 'class', 'type', 'ariaLabel', 'text', 'route', 'hiddenAncestry', 'inTemplate', 'inClosedDetails', 'disabled'];
  fs.writeFileSync(path.join(out, 'static-inventory.csv'), [cols.join(','), ...controls.map(c => cols.map(k => csvCell(k === 'route' ? routeOf(c) : c[k])).join(','))].join('\n') + '\n');
  if (diff) {
    fs.writeFileSync(path.join(out, 'inventory-diff.json'), JSON.stringify(diff, null, 1));
    const md = [`# Static inventory vs the starter sheet (${diff.starter}, written for ceec89a)`, '', `Generated by \`node tools/ux-audit/inventory.mjs\` on ${summary.generatedAt.slice(0, 10)}. Matching is by element + id, else element + class + text + route; line numbers are not used.`, '',
      `| | count |`, `|---|---|`, `| starter rows | ${diff.starterRows} |`, `| current index.html controls | ${summary.client.controls} |`, `| matched | ${diff.matched} |`, `| added since ceec89a | ${diff.added} |`, `| removed since ceec89a | ${diff.removed} |`, `| moved to another area | ${diff.moved} |`, '',
      '## Added', '', ...(diff.addedRows.length ? ['| line | area | element | id | text | route |', '|---|---|---|---|---|---|', ...diff.addedRows.map(r => `| ${r.line} | ${r.area} | ${r.element} | ${r.id} | ${r.text.replace(/\|/g, '/')} | ${r.route} |`)] : ['None.']), '',
      '## Removed', '', ...(diff.removedRows.length ? ['| old line | area | element | id | text | route |', '|---|---|---|---|---|---|', ...diff.removedRows.map(r => `| ${r.oldLine} | ${r.area} | ${r.element} | ${r.id} | ${r.text.replace(/\|/g, '/')} | ${r.route} |`)] : ['None.']), '',
      '## Moved', '', ...(diff.movedRows.length ? ['| element | id | text | from | to | line |', '|---|---|---|---|---|---|', ...diff.movedRows.map(r => `| ${r.element} | ${r.id} | ${r.text} | ${r.from} | ${r.to} | ${r.line} |`)] : ['None.']), ''];
    fs.writeFileSync(path.join(out, 'inventory-diff.md'), md.join('\n'));
  }
  console.log(JSON.stringify(summary, null, 1));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
