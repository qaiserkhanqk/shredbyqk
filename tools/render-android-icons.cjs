// Renders the app icon into android/app/src/main/res (launcher icons for every screen density). Re-run after the logo
// changes (e.g. the rename): node tools/build-icons.py && node tools/render-icons.cjs && node tools/render-android-icons.cjs
// Android 8+ uses the adaptive icon: the mark alone (foreground, inside the 66% safe zone that every phone's mask keeps)
// on the logo's green (background colour in values/ic_launcher_background.xml). Older phones use the square/round PNGs.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..'), res = path.join(root, 'android/app/src/main/res') + '/';
const tile = fs.readFileSync(path.join(root, 'icons/icon-maskable.svg'), 'utf8');
// The maskable icon without its full-bleed square, the mark shrunk into the adaptive safe zone.
const fg = tile.replace(/<rect width="512" height="512" fill="url\(#bg\)"\/>/, '').replace(/scale\([\d.]+\)/, 'scale(0.66)');
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
(async () => {
  const b = await chromium.launch();
  const shot = async (svg, out, n, round = false) => {
    const p = await b.newPage({ viewport: { width: n, height: n } });
    const clip = round ? 'border-radius:50%;overflow:hidden;' : '';
    await p.setContent(`<html><body style="margin:0;background:transparent"><div style="width:${n}px;height:${n}px;${clip}">${svg.replace('<svg ', `<svg width="${n}" height="${n}" `)}</div></body></html>`);
    await p.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: n, height: n } }); await p.close();
  };
  for (const [d, k] of Object.entries(DENS)) {
    const dir = `${res}mipmap-${d}/`;
    await shot(tile, dir + 'ic_launcher.png', 48 * k);
    await shot(tile, dir + 'ic_launcher_round.png', 48 * k, true);
    await shot(fg, dir + 'ic_launcher_foreground.png', 108 * k);
  }
  fs.writeFileSync(`${res}values/ic_launcher_background.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#2A6A5E</color>\n</resources>\n');
  await b.close(); console.log('android icons ok');
})();
