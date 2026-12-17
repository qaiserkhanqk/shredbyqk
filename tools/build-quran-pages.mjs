// Builds data/quran/pages.json from the bundled surahs in data/quran/: where each of the 604 Madani mushaf pages starts
// (surah, ayah) and the 30 juz start pages. The page and juz numbers come from the same Tanzil / alquran.cloud data as the
// reader (each ayah carries its page and juz). Run: node tools/build-quran-pages.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const at = p => new URL(`../data/quran/${p}`, import.meta.url);
const pages = [], juz = [];
for (let s = 1; s <= 114; s++) {
  const d = JSON.parse(readFileSync(at(`${String(s).padStart(3, '0')}.json`), 'utf8'));
  for (const v of d.ayahs) {
    if (!pages[v.page - 1]) pages[v.page - 1] = [s, v.a];
    if (!juz[v.juz - 1]) juz[v.juz - 1] = v.page;
  }
}
if (pages.length !== 604 || pages.some(p => !p) || juz.length !== 30) throw new Error('unexpected page or juz data');
writeFileSync(at('pages.json'), JSON.stringify({ source: 'Page and juz numbers of the Madani mushaf, from the Tanzil data bundled in data/quran/.', pages, juz }) + '\n');
console.log('wrote data/quran/pages.json: 604 pages, 30 juz');
