// Navigation inventory (UX & retention master brief, 16 Dec 2026, P0 §1). Static and code-level, so it is repeatable:
// every .screen in index.html, every way into it found in index.html and js/ (data-go, data-tab, data-hub, data-back,
// tab('…') calls, ?tab= deep links), sheets and dialogs, and the bottom bar. It does not invent usage data: frequency
// is "unknown" unless a measured source exists. Run: node tools/nav-inventory.mjs [ref]  → stdout JSON
//   ref (optional) = a git ref to read instead of the working tree, e.g. 6dc7480 for the baseline map.
import { readFileSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
const ref = process.argv[2];
const read = f => ref ? execSync(`git show ${ref}:${f}`, { encoding: 'utf8', maxBuffer: 64e6 }) : readFileSync(f, 'utf8');
const list = ref ? execSync(`git ls-tree --name-only ${ref} js/`, { encoding: 'utf8' }).trim().split('\n').map(f => f.replace(/^js\//, '')) : readdirSync('js');
const html = read('index.html');
const js = Object.fromEntries(list.filter(f => f.endsWith('.js')).map(f => [f, read('js/' + f)]));
const screens = [...html.matchAll(/<section class="screen[^"]*" id="([^"]+)"/g)].map(m => m[1]);
const tabs = [...html.slice(html.indexOf('<div class="tabs">'), html.indexOf('</nav>', html.indexOf('<div class="tabs">'))).matchAll(/data-tab="([^"]+)"[^>]*>(?:<svg[\s\S]*?<\/svg>)?([^<]*)</g)].map(m => ({ id: m[1], label: m[2].trim() }));
const sheets = [...html.matchAll(/<(?:div|dialog|section)[^>]*class="(?:sheet-wrap|sheet|modal)[^"]*"[^>]*id="([^"]+)"/g)].map(m => m[1]);
const out = {};
for (const id of screens) {
  const re = [new RegExp(`data-go=\\\\?"${id}\\\\?"`, 'g'), new RegExp(`data-tab=\\\\?"${id}\\\\?"`, 'g'), new RegExp(`data-hub=\\\\?"${id}\\\\?"`, 'g'), new RegExp(`data-back=\\\\?"${id}\\\\?"`, 'g'), new RegExp(`\\btab\\(['"\`]${id}['"\`]\\)`, 'g'), new RegExp(`go: ['"]${id}['"]`, 'g')];
  const where = [];
  const scan = (name, text) => { let n = 0; for (const r of re) n += (text.match(r) || []).length; if (n) where.push(`${name}×${n}`); };
  scan('index.html', html); for (const [f, t] of Object.entries(js)) scan('js/' + f, t);
  out[id] = { entryPoints: where, count: where.reduce((a, w) => a + +w.split('×')[1], 0), tab: tabs.some(t => t.id === id) };
}
console.log(JSON.stringify({ ref: ref || 'working tree', tabs, screens: out, sheets, deepLinkTabs: (read('js/app.js').match(/\[([^\]]+)\]\.includes\(new URLSearchParams\(location\.search\)\.get\('tab'\)\)/) || [, ''])[1] }, null, 1));
