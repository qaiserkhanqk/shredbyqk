#!/usr/bin/env node
// Route graph (overnight UX audit, 18 Dec 2026). Where every navigation control is meant to go, from three sources:
//   1. markup: data-go, data-back, data-tab, data-tabgo, data-home, data-mindview, data-scrollto and href in index.html
//      and coach.html (via tools/ux-audit/inventory.mjs);
//   2. JS: tab('x') / go('x') calls with the control they are wired to where the code names one ($('#id').onclick),
//      data-go / data-back / data-tabgo written into templates, and object routes (go: 'x') such as hub tiles;
//   3. entry points: ?tab= deep links, ?calm, ?food=, ?start=, #link-preview, notification urls (sw.js, js/localnotify.js),
//      and coach.html's own anchors.
// Each edge gets an expected destination after the app's alias rules (js/healthhub.js canonicalTab) and a status:
// 'screen' (a real screen), 'alias' (renamed, still valid), 'view' (an in-screen switch), 'scroll', 'external',
// 'dynamic' (computed at runtime) or 'unknown' (no such screen: tab() falls back to Home).
//
//   node tools/ux-audit/route-graph.mjs [--out <dir>]   → <dir>/route-graph.json and route-graph.md
// Exports buildRouteGraph() and expectedFor() for the runtime audit (tests/ux-audit-runtime.cjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseControls, routeOf } from './inventory.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// Mirrors js/healthhub.js canonicalTab (read from the file below so a change there is picked up).
function aliasRules() {
  const src = fs.readFileSync(path.join(ROOT, 'js/healthhub.js'), 'utf8');
  const body = src.slice(src.indexOf('export function canonicalTab'), src.indexOf('}', src.indexOf('export function canonicalTab')) + 1);
  const map = {}; for (const m of body.matchAll(/id === '(\w+)'(?:\s*\|\|\s*id === '(\w+)')?\) return '(\w+)'/g)) { map[m[1]] = m[3]; if (m[2]) map[m[2]] = m[3]; }
  return map;
}
export function hubOfFactory() {
  const src = fs.readFileSync(path.join(ROOT, 'js/healthhub.js'), 'utf8');
  const hs = JSON.parse(src.match(/HEALTH_SCREENS = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  const train = JSON.parse(src.match(/if \((\[[^\]]*\])\.includes\(id\)\) return 'train'/)[1].replace(/'/g, '"'));
  const brain = JSON.parse(src.match(/if \((\[[^\]]*\])\.includes\(id\)\) return 'brain'/)[1].replace(/'/g, '"'));
  return id => train.includes(id) ? 'train' : brain.includes(id) ? 'brain' : hs.includes(id) ? 'longevity' : id === 'food' ? 'food' : 'today';
}

export function buildRouteGraph() {
  const client = parseControls(path.join(ROOT, 'index.html'), 'client'), coach = parseControls(path.join(ROOT, 'coach.html'), 'coach');
  const screens = new Set(client.sections.map(s => s.id)), alias = aliasRules(), hubOf = hubOfFactory();
  const coachIds = new Set(); for (const m of fs.readFileSync(path.join(ROOT, 'coach.html'), 'utf8').matchAll(/id="([^"]+)"/g)) coachIds.add(m[1]);
  const classify = (to, app = 'client') => {
    if (to == null) return { to: null, status: 'dynamic' };
    if (/^\$\{|^'\s*\+|\$\{/.test(to)) return { to, status: 'dynamic' };
    if (app === 'coach') return { to, status: to.startsWith('#') ? (coachIds.has(to.slice(1)) ? 'scroll' : 'unknown') : /^https?:/.test(to) ? 'external' : 'page' };
    if (to === 'calm-now') return { to: 'calm', status: 'screen', note: 'starts the breathing session' };
    if (alias[to]) return { to: alias[to], status: 'alias', from: to };
    return screens.has(to) ? { to, status: 'screen' } : { to: 'today', status: 'unknown', asked: to };
  };
  const edges = [];
  const add = e => edges.push(e);
  // 1. markup
  for (const c of [...client.controls, ...coach.controls]) {
    const d = c.data, base = { app: c.app, source: `${c.file}:${c.line}`, origin: c.area, element: c.element, id: c.id, text: c.text.slice(0, 60), selector: c.id ? `#${c.id}` : null, hiddenAncestry: c.hiddenAncestry };
    const sel = k => c.id ? `#${c.id}` : `[${k}="${d[k]}"]`;
    if ('data-go' in d) add({ ...base, kind: 'data-go', selector: sel('data-go'), ...classify(d['data-go']) });
    if ('data-tab' in d) add({ ...base, kind: 'tab', selector: sel('data-tab'), ...classify(d['data-tab']) });
    if ('data-tabgo' in d) add({ ...base, kind: 'data-tabgo', selector: sel('data-tabgo'), ...classify(d['data-tabgo']) });
    if ('data-back' in d) add({ ...base, kind: 'back', selector: c.id ? `#${c.id}` : `#${c.area} > .back[data-back]`, ...classify(d['data-back'] || null), originAware: true,
      note: d['data-back'] ? 'setBacks(): goes to the screen you came from when it lights another tab, else here' : 'no static target: hidden unless the screen was opened from another tab' });
    if ('data-home' in d) add({ ...base, kind: 'data-home', ...classify('today') });
    if ('data-mindview' in d) add({ ...base, kind: 'view', selector: sel('data-mindview'), to: `brain:${d['data-mindview']}`, status: 'view' });
    if ('data-scrollto' in d) add({ ...base, kind: 'scroll', to: d['data-scrollto'], status: 'scroll' });
    if (c.element === 'a' && c.href) add({ ...base, kind: 'href', selector: c.id ? `#${c.id}` : `a[href="${c.href}"]`, ...(c.app === 'coach' || c.href.startsWith('#') ? classify(c.href, 'coach') : { to: c.href, status: /^(tel|mailto|sms):/.test(c.href) ? 'external' : /^https?:/.test(c.href) ? 'external' : 'page' }) });
  }
  // 2. JS
  const jsFiles = [];
  const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { if (!/vendor|node_modules/.test(f.name)) walk(p); } else if (/\.m?js$/.test(f.name)) jsFiles.push(p); } };
  walk(path.join(ROOT, 'js'));
  for (const f of jsFiles) {
    const rel = path.relative(ROOT, f), lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((ln, i) => {
      const src = `${rel}:${i + 1}`;
      const wired = ln.match(/\$\('#([\w-]+)'\)(?:\?)?\.(?:onclick|addEventListener\('click')/)?.[1] || null;
      const seen = new Set();
      for (const m of ln.matchAll(/\b(tab|go|\.go\??\.?)\(\s*'([\w-]+)'\s*\)/g)) { if (seen.has(m[2])) continue; seen.add(m[2]);
        const r = classify(m[2]); if (r.status === 'unknown' && m[1] !== 'tab') Object.assign(r, { to: m[2], status: 'action', note: 'a module-local go(), not the screen router' });
        add({ app: 'client', source: src, kind: wired ? 'js-onclick' : 'js-call', origin: null, selector: wired ? `#${wired}` : null, id: wired || '', ...r, code: ln.trim().slice(0, 140) }); }
      for (const m of ln.matchAll(/data-(go|tabgo|back)=\\?["']?(\$\{[^}]*\}|[\w-]+)/g)) add({ app: 'client', source: src, kind: `template-data-${m[1]}`, origin: null, selector: m[2].startsWith('$') ? `[data-${m[1]}]` : `[data-${m[1]}="${m[2]}"]`, ...classify(m[2].startsWith('$') ? m[2] : m[2]), code: ln.trim().slice(0, 140) });
      for (const m of ln.matchAll(/\bgo:\s*'([\w-]+)'/g)) { const r = classify(m[1]); if (r.status === 'unknown') Object.assign(r, { to: m[1], status: 'action', note: 'an action id read by its module (not passed to tab())' });
        add({ app: 'client', source: src, kind: 'js-object-go', origin: null, selector: `[data-go="${m[1]}"]`, ...r, code: ln.trim().slice(0, 140) }); }
      for (const m of ln.matchAll(/url:\s*'\.\/\?tab=(\w+)'/g)) add({ app: 'client', source: src, kind: 'notification', origin: 'notification', ...classify(m[1]), code: ln.trim().slice(0, 140) });
    });
  }
  // 3. entry points (deep links, notifications)
  const app = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8').split('\n');
  app.forEach((ln, i) => {
    const src = `js/app.js:${i + 1}`;
    const list = ln.match(/\[((?:'\w+',\s*)+'\w+')\]\.includes\(new URLSearchParams\(location\.search\)\.get\('tab'\)\)/);
    if (list) for (const t of list[1].match(/\w+/g)) add({ app: 'client', source: src, kind: 'deep-link', origin: 'url', selector: `?tab=${t}`, ...classify(t), note: 'only once signed up (joined())' });
    if (/has\('calm'\)/.test(ln)) add({ app: 'client', source: src, kind: 'deep-link', origin: 'url', selector: '?calm | #calm', ...classify('calm') });
    if (/get\('food'\)\)/.test(ln) && /tab\('food'\)/.test(ln)) add({ app: 'client', source: src, kind: 'deep-link', origin: 'url', selector: '?food=snap|shared', ...classify('food') });
    if (/get\('start'\) === 'today'/.test(ln)) add({ app: 'client', source: src, kind: 'deep-link', origin: 'url', selector: '?start=today', ...classify('today'), note: 'starts the session flow when a programme is active' });
  });
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  for (const m of sw.matchAll(/url:\s*d\.url \|\| '\.\/\?tab=(\w+)'/g)) add({ app: 'client', source: 'sw.js (push)', kind: 'notification', origin: 'notification', ...classify(m[1]) });
  return { generatedAt: new Date().toISOString(), screens: [...screens], aliases: alias, hubs: Object.fromEntries([...screens].map(s => [s, hubOf(s)])), edges };
}

/** What a control is expected to do, from its routing attributes (runtime audit). origin: the screen it was tapped on. */
export function expectedFor(attrs, origin, g) {
  const alias = g.aliases, screens = new Set(g.screens);
  const canon = t => t === 'calm-now' ? 'calm' : alias[t] || t;
  const ok = t => screens.has(canon(t)) ? canon(t) : 'today';
  if (attrs['data-go'] != null) return { kind: 'data-go', to: ok(attrs['data-go']) };
  if (attrs['data-tab'] != null) return { kind: 'tab', to: ok(attrs['data-tab']) };
  if (attrs['data-tabgo'] != null) return { kind: 'data-tabgo', to: ok(attrs['data-tabgo']) };
  if (attrs['data-back'] != null) return { kind: 'back', to: ok(attrs['data-to'] || attrs['data-back'] || 'today') };
  if (attrs['data-home'] != null) return { kind: 'data-home', to: 'today' };
  return null;
}

function main() {
  const args = process.argv.slice(2), i = args.indexOf('--out');
  const out = path.resolve(ROOT, i >= 0 ? args[i + 1] : 'docs/review/ux-audit-2026-12-18/coverage');
  const g = buildRouteGraph();
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'route-graph.json'), JSON.stringify(g, null, 1));
  const by = (f) => g.edges.reduce((o, e) => { const k = f(e); o[k] = (o[k] || 0) + 1; return o; }, {});
  const unknown = g.edges.filter(e => e.status === 'unknown');
  const inbound = {}; for (const e of g.edges) if (e.app === 'client' && (e.status === 'screen' || e.status === 'alias')) (inbound[e.to] ||= new Set()).add(e.kind);
  const orphan = g.screens.filter(s => !inbound[s]);
  const md = ['# Route graph', '', `Generated by \`node tools/ux-audit/route-graph.mjs\` (${g.generatedAt.slice(0, 10)}). ${g.edges.length} edges. Aliases: ${Object.entries(g.aliases).map(([a, b]) => `${a} → ${b}`).join(', ')}.`, '',
    '## Edges by kind', '', '| kind | edges |', '|---|---|', ...Object.entries(by(e => e.kind)).sort((a, b) => b[1] - a[1]).map(([k, n]) => `| ${k} | ${n} |`), '',
    '## Edges by status', '', '| status | edges |', '|---|---|', ...Object.entries(by(e => e.status)).map(([k, n]) => `| ${k} | ${n} |`), '',
    '## Inbound routes per screen (client)', '', '| screen | lights tab | inbound kinds |', '|---|---|---|', ...g.screens.map(s => `| ${s} | ${g.hubs[s]} | ${inbound[s] ? [...inbound[s]].join(', ') : '**none found**'} |`), '',
    '## Targets that are not screens (tab() falls back to Home)', '', ...(unknown.length ? ['| source | kind | asked for | code |', '|---|---|---|---|', ...unknown.map(e => `| ${e.source} | ${e.kind} | ${e.asked} | \`${(e.code || e.text || '').replace(/\|/g, '/').slice(0, 90)}\` |`)] : ['None.']), '',
    '## Screens with no static inbound route', '', orphan.length ? orphan.map(s => `- ${s}`).join('\n') : 'None.', '',
    'Back buttons are origin-aware at runtime (js/app.js setBacks): the static target above is the fallback when the screen was opened from the same tab or directly. The runtime audit checks the real destination and the round trip.', ''];
  fs.writeFileSync(path.join(out, 'route-graph.md'), md.join('\n'));
  console.log(`edges ${g.edges.length}; unknown targets ${unknown.length}; screens without inbound ${orphan.length}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
