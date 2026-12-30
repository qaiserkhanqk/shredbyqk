// Barcode scanning for packaged food (Shan masala, Nestlé, biscuits, drinks, protein bars).
// Product data comes from Open Food Facts: free, open (ODbL, so we may keep a copy), and it covers many
// Pakistani brands. Scanning uses the browser's BarcodeDetector where available (Chrome on Android);
// everywhere else the user types the number under the bars.
import { timed } from './fetch-timeout.js';
import { registerProduct } from './nutrition.js';

export const OFF_URL = 'https://world.openfoodfacts.org/api/v2/product/';
const KEY = 'shred_barcodes_v1';

const num = v => (v === undefined || v === null || v === '' || Number.isNaN(+v) ? null : +v);

/** Open Food Facts product JSON → our product, or null when it has no usable nutrition. */
export function fromOFF(code, j) {
  const p = j?.product; if (!p || j.status === 0) return null;
  const n = p.nutriments || {};
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === null && num(n.energy_100g) !== null) kcal = n.energy_100g / 4.184; // only kJ given
  if (kcal === null) return null;
  const name = [p.brands?.split(',')[0]?.trim(), p.product_name || p.generic_name].filter(Boolean).join(' · ') || `Product ${code}`;
  // A nutrient the label doesn't give stays unknown (null), never 0 (13 Dec 2026 review, food.md F4). `missing` lists them.
  const per100 = { kcal, protein: num(n.proteins_100g), carbs: num(n.carbohydrates_100g), fat: num(n.fat_100g), fibre: num(n.fiber_100g), sugar: num(n.sugars_100g), salt: num(n.salt_100g) };
  const missing = ['protein', 'carbs', 'fat', 'fibre'].filter(k => per100[k] === null);
  return {
    code: String(code), name, source: 'Open Food Facts', per100, ...(missing.length ? { missing } : {}),
    servingG: servingGrams(p), servingLabel: p.serving_size || null,
    // The label's allergens and "may contain" traces, as Open Food Facts tags them ('en:milk'); null when not given.
    allergens: Array.isArray(p.allergens_tags) ? p.allergens_tags.map(String) : null,
    traces: Array.isArray(p.traces_tags) ? p.traces_tags.map(String) : null,
  };
}
/** Grams in one serving, only when the label really gives a mass: "2 bars" is a count, not 2 g. A serving in grams or
 *  millilitres, or a weight in brackets ("1 pack (25 g)"), counts; anything else leaves the serving unknown. */
function servingGrams(p) {
  const q = num(p.serving_quantity), unit = String(p.serving_quantity_unit || '').trim().toLowerCase();
  if (q && q > 0 && (!unit || ['g', 'gr', 'gram', 'grams', 'ml', 'millilitre', 'milliliter'].includes(unit))) {
    // No unit: Open Food Facts gives grams, unless the label itself only counts pieces ("2 bars").
    if (unit || !p.serving_size || /\d\s*(?:g|gr|grams?|ml)\b/i.test(p.serving_size)) return q;
  }
  const m = String(p.serving_size || '').match(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|grams?|ml)\b/i);
  return m ? +m[1].replace(',', '.') : null;
}
/** Plan tags ('dairy', 'peanut'…) from a product's allergen and trace tags; null when the label gave none. */
export const OFF_ALLERGEN = { milk: 'dairy', gluten: 'gluten', eggs: 'egg', nuts: 'nuts', peanuts: 'peanut', fish: 'fish', crustaceans: 'shellfish', molluscs: 'shellfish', 'sesame-seeds': 'sesame', soybeans: 'soy' };
export function productTags(p) {
  if (!p || (!Array.isArray(p.allergens) && !Array.isArray(p.traces))) return null;
  const all = [...(p.allergens || []), ...(p.traces || [])];
  if (!all.length) return null; // an empty list on Open Food Facts usually means nobody filled it in: unknown, not "none"
  const tags = all.map(t => OFF_ALLERGEN[String(t).replace(/^[a-z]{2}:/, '')]).filter(Boolean);
  if (tags.includes('peanut') && !tags.includes('nuts')) tags.push('nuts'); // the nuts rule keeps peanuts out too
  return [...new Set(tags)];
}

const readCache = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
/** Restore products the user scanned before, so old log entries still resolve offline. */
export function loadSaved() { const c = readCache(); Object.values(c).forEach(registerProduct); return c; }

export async function lookupBarcode(code, fetcher = timed()) { // 22 Dec 2026: gives up after 15 s instead of waiting for ever (js/fetch-timeout.js)
  code = String(code).replace(/\D/g, '');
  if (code.length < 6) throw new Error('short');
  const c = readCache(); if (c[code]) return registerProduct(c[code]);
  const r = await fetcher(`${OFF_URL}${code}.json?fields=product_name,generic_name,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,allergens_tags,traces_tags`);
  if (!r.ok && r.status !== 404) throw new Error('network');
  const p = fromOFF(code, await r.json());
  if (!p) return null;
  c[code] = p; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {}
  return registerProduct(p);
}

// Skin products not in the app's own list (29 Dec 2026): only the barcode number is sent. Read by fromOBF in js/skinproducts.js.
export const OBF_URL = 'https://world.openbeautyfacts.org/api/v2/product/';
export async function lookupBeauty(code, fetcher = timed()) {
  code = String(code).replace(/\D/g, ''); if (code.length < 8) throw new Error('short');
  const r = await fetcher(`${OBF_URL}${code}.json?fields=product_name,product_name_en,brands,ingredients_text,ingredients_text_en,image_front_small_url`);
  if (r.status === 404) return null; if (!r.ok) throw new Error('network');
  return r.json();
}

/** Live camera scanning; resolves with the first code seen. Needs BarcodeDetector support. */
export const canScan = () => 'BarcodeDetector' in globalThis;
// iPhone app: its own scanner (native/ios/BarcodePlugin.swift), full screen, with "Photo" to read one from a picture.
const NATIVE = () => (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.Barcode) || null;
export const canScanNative = () => !!NATIVE();
/** Opens the iPhone's scanner; resolves with the code, or null if they cancelled. Throws 'camera-denied'. */
export async function scanNative() {
  try { return (await NATIVE().scan())?.code || null; }
  catch (e) { const m = String(e?.message || e); if (/cancel/.test(m)) return null; throw new Error(m); }
}
export async function scanFrom(video, { signal } = {}) {
  const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
  while (!signal?.aborted) {
    try { const codes = await det.detect(video); if (codes[0]?.rawValue) return codes[0].rawValue; } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  return null;
}
