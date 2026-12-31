// The fonts are kept in the app: no page waits for, or asks, another site before it draws (30 Dec 2026).
import { readFileSync, existsSync, readdirSync } from 'node:fs';
let bad = 0; const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8'), check = (n, ok, x = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : '  ' + x}`); if (!ok) bad++; };
for (const f of ['index.html', 'coach.html', 'privacy.html']) {
  const h = read(f).replace(/<!--[\s\S]*?-->/g, '');
  check(`${f}: nothing from another site in the head, and Google is not asked for fonts`, !/<(link|script)\b[^>]*(href|src)="https?:/.test(h) && !/fonts\.(googleapis|gstatic)/.test(h));
  if (f !== 'privacy.html') check(`${f}: uses the app's own fonts`, h.includes('href="css/fonts.css"'));
}
const css = read('css/fonts.css'), faces = css.match(/@font-face \{[^}]*\}/g) || [], urls = [...new Set(faces.map(x => /url\("([^"]+)"\)/.exec(x)?.[1]))];
check('every typeface shows the text at once and comes from the app', faces.length > 10 && faces.every(x => /font-display: swap/.test(x)) && urls.every(u => /^\.\.\/fonts\/[\w/-]+\.woff2$/.test(u || '')), urls.join());
const file = u => new URL('css/' + u, root), broken = urls.filter(u => { if (!existsSync(file(u))) return true; const b = readFileSync(file(u)); return b.toString('latin1', 0, 4) !== 'wOF2' || b.readUInt32BE(8) !== b.length; });
check('every font file is there and whole', !broken.length, broken.join());
const named = new Set(faces.map(x => /font-family: '([^']+)'/.exec(x)[1]));
check('the six families the styles name', ['Archivo', 'Figtree', 'IBM Plex Mono', 'Noto Nastaliq Urdu', 'Amiri Quran', 'Instrument Serif'].every(n => named.has(n)), [...named].join());
const dirs = readdirSync(new URL('fonts/', root), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
check('each folder carries its licence', dirs.length === 7 && dirs.every(d => existsSync(new URL(`fonts/${d}/OFL.txt`, root)) && /SIL OPEN FONT LICENSE Version 1\.1/i.test(read(`fonts/${d}/OFL.txt`))), dirs.join());
check('the offline copy has the list', /'css\/fonts\.css'/.test(read('sw.js')));
process.exit(bad ? 1 : 0);
